import { Bot } from '../shared/bot.ts';
import { DT, KMH, TICK_RATE } from '../shared/config.ts';
import { PLAY_TRACKS, type CarId, type RaceEvent, type ServerMsg, type Standing } from '../shared/protocol.ts';
import { RACE, redLights } from '../shared/race.ts';
import { copyCar, MODE, newCar, Sim, type Car } from '../shared/sim.ts';
import { getTrack, TRACK_DEFS } from '../shared/track/defs.ts';
import { createAudio } from './audio/index.ts';
import type { GameAudio, Quality, Ui } from './contracts.ts';
import { Input } from './input/input.ts';
import { Connection, NetError } from './net/connection.ts';
import { RaceClient } from './net/raceclient.ts';
import { Playback } from './render/playback.ts';
import { View, type CarLook } from './render/view.ts';
import { load, save } from './store.ts';
import { eineTiefer, stufeAus, Tempo } from './tempo.ts';
import { createUi } from './ui/index.ts';

const MSG: Record<string, string> = {
  offline: 'Keine Verbindung zum Server.', version: 'Bitte lade die Seite neu, es gibt eine neue Version.', notfound: 'Diesen Raum gibt es nicht.', full: 'Der Raum ist schon voll.',
  running: 'Dort läuft gerade ein Rennen. Versuch es gleich noch einmal.', name: 'Gib zuerst einen Namen ein.', busy: 'Gerade sind zu viele Räume offen.', kicked: 'Der Raum wurde geschlossen.', replaced: 'Du spielst schon in einem anderen Fenster.',
};
const DEMO: CarLook[] = [{ car: 'sport', color: '#c8372d' }, { car: 'muscle', color: '#2c5fa8' }, { car: 'rallye', color: '#e8e4da' }, { car: 'formel', color: '#d99a2b' }];
type State = 'menu' | 'lobby' | 'race' | 'results' | 'stage';
/** Standbild für Tests und Bildvergleiche (tools/look.mjs). */
export interface Stage { track?: string; s?: number; v?: number; mode?: 'chase' | 'cockpit' | 'sky'; pos?: [number, number, number]; target?: [number, number, number]; rel?: [number, number, number]; fov?: number; cars?: CarLook[]; frames?: number; crash?: number; lookX?: number; lookY?: number }

/** Leitet den Ablauf: Menü, Lobby, Rennen, Siegerehrung. */
export class Game {
  readonly saved = load();
  readonly conn = new Connection();
  readonly view: View; readonly input: Input; readonly ui: Ui; readonly audio: GameAudio;
  state: State = 'menu';
  rc: RaceClient | null = null;
  private demo!: { sim: Sim; prev: Car[]; bots: Bot[]; acc: number };
  private play = new Playback();
  private standings: Standing[] = [];
  private finishAt = -1; private podiumT = 0; private hudT = 0; private lightsShown = -1; private introDone = false; private lastLap = 0; private test = new URLSearchParams(location.search);
  private garageT = 0; private garageTurn = 0;
  private loadToken = 0; private camT = 0;
  autopilot: Bot | null = null;
  readonly tempo = new Tempo();
  private dots: { at: number; color: string; me: boolean }[] = [];

  constructor(canvas: HTMLCanvasElement, root: HTMLElement) {
    const { saved } = this;
    this.view = new View(canvas, saved.settings.quality); this.input = new Input(canvas); this.audio = createAudio();
    this.ui = createUi(root, {
      create: () => void this.connect(() => this.conn.create(saved, this.test.has('test') ? { bots: Number(this.test.get('bots') ?? 3), track: this.test.get('track') ?? undefined } : undefined)),
      join: code => void this.connect(() => this.conn.join(code, saved)),
      leave: () => this.toMenu(),
      profile: p => { Object.assign(saved, p); save(saved); this.conn.send({ t: 'set', ...p }); if (this.state === 'menu') this.demoLooks(); if (this.view.inGarage) void this.view.showGarage({ car: saved.car, color: saved.color }); },
      ready: on => this.conn.send({ t: 'set', ready: on }), host: o => this.conn.send({ t: 'host', ...o }), start: () => this.conn.send({ t: 'start' }),
      again: on => this.conn.send({ t: 'again', on }), toLobby: () => this.conn.send({ t: 'lobby' }),
      garage: on => { this.garageT = this.garageTurn = 0; void this.view.showGarage(on ? { car: saved.car, color: saved.color } : null); },
      settings: s => { if (s.quality !== saved.settings.quality) { saved.tuned = true; this.tempo.scale = this.view.scale = 1; } saved.settings = s; save(saved); this.applySettings(); },
      sound: s => this.audio.ui(s),
      touch: o => { Object.assign(this.input.touch, o); this.input.lastDevice = 'touch'; }, lane: d => this.input.lane(d), camera: () => this.view.rig.next(),
    }, saved);
    this.applySettings();
    this.conn.onMessage = m => this.message(m);
    this.conn.onStatus = s => { this.ui.connection(s); if (s === 'lost') { this.toMenu(); this.ui.error('Die Verbindung ist abgerissen.'); } };
    this.input.onCamera = () => this.view.rig.next();
    this.input.onMenu = () => { if (this.state === 'race') this.ui.toggleMenu(); };
    const unlock = () => { this.audio.unlock(); this.audio.scene(this.state === 'race' ? this.view.trackId : 'menu'); removeEventListener('pointerdown', unlock); removeEventListener('keydown', unlock); };
    addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);
    // In der Garage dreht Ziehen auf der freien Fläche das Auto.
    canvas.addEventListener('pointermove', e => { if (this.view.inGarage && e.buttons) this.garageTurn += e.movementX * 0.009; });
    addEventListener('beforeunload', () => save(saved));
  }
  private applySettings(): void {
    const s = this.saved.settings; this.view.rig.shakeAmount = s.shake; this.input.sensitivity = s.sensitivity; this.audio.volumes(s.music, s.effects); void this.view.setQuality(s.quality);
  }

  async start(): Promise<void> {
    const first = PLAY_TRACKS.find(t => TRACK_DEFS[t]) ?? 'test';
    await this.view.load(this.test.has('test') ? this.test.get('track') ?? first : first);
    this.startDemo(); await this.view.setCars(this.looksForDemo());
    if (!this.saved.tuned && !this.saved.measured && (!this.test.has('test') || this.test.has('messen'))) await this.firstRun();
    this.ui.show('menu');
    const code = location.hash.match(/^#([A-Za-z0-9]{4})$/)?.[1]?.toUpperCase(), seat = Connection.savedSeat();
    // Nach versehentlichem Neuladen direkt zurück auf den eigenen Platz.
    if (code && seat?.code === code) void this.connect(() => this.conn.join(code, this.saved), true);
  }
  /** Erster Start: Grafikkarte kurz messen und die passende Stufe wählen, noch bevor das Menü erscheint. */
  private async firstRun(): Promise<void> {
    const v = this.view, d = this.demo;
    const ms = v.messen(() => { v.place(d.prev, d.sim.cars, 1, DT, 0); v.rig.update(DT, v.poses[0], d.sim.cars[0], 0, 0); v.render(DT, { focus: v.poses[0].pos }); });
    this.saved.measured = true; await this.autoQuality(stufeAus(ms, matchMedia('(pointer: coarse)').matches)); console.info(`Grafik: ${ms.toFixed(1)} ms je Bild, Stufe ${this.saved.settings.quality}`);
  }
  private async autoQuality(q: Quality): Promise<void> { this.saved.settings = { ...this.saved.settings, quality: q }; this.ui.quality(q); save(this.saved); await this.view.setQuality(q); }
  /** War das letzte Rennen selbst mit kleiner Auflösung zu schwer, geht es eine Stufe tiefer weiter. Nie gegen die eigene Wahl. */
  private async easeOff(): Promise<void> {
    if (!this.tempo.zuSchwer) return; this.tempo.zuSchwer = false; const q = this.saved.settings.quality; if (this.saved.tuned || q === 'niedrig') return;
    this.tempo.scale = this.view.scale = 1; this.ui.toast('Grafik angepasst, damit es flüssig läuft.'); await this.autoQuality(eineTiefer(q));
  }
  private looksForDemo(): CarLook[] { return [{ car: this.saved.car, color: this.saved.color }, ...DEMO.slice(1)]; }
  private demoLooks(): void { void this.view.setCars(this.looksForDemo()); }
  private startDemo(): void {
    const sim = new Sim(getTrack(this.view.trackId), 4); sim.cars.forEach((c, i) => { c.s = 150 - i * 26; c.v = 30; });
    this.demo = { sim, prev: sim.cars.map((c, i) => copyCar(c, newCar(i))), bots: sim.cars.map((_, i) => new Bot(sim, i, 0.74 + i * 0.015)), acc: 0 };
  }
  private async connect(f: () => Promise<void>, quiet = false): Promise<void> {
    this.ui.busy(true);
    try { await f(); } catch (e) { if (!quiet) { this.ui.error(MSG[e instanceof NetError ? e.code : 'offline'] ?? MSG.offline); this.audio.ui('error'); } else history.replaceState(null, '', location.pathname + location.search); }
    this.ui.busy(false);
  }
  private toMenu(): void {
    if (this.conn.room) this.conn.leave();
    void this.view.showGarage(null);
    this.rc = null; this.input.enabled = false; this.state = 'menu'; this.view.hidePodium(); this.play.reset();
    history.replaceState(null, '', location.pathname + location.search);
    this.startDemo(); this.demoLooks(); this.ui.show('menu'); this.audio.scene('menu');
  }
  private toLobby(): void {
    this.rc = null; this.input.enabled = false; this.state = 'lobby'; this.view.hidePodium(); this.play.reset();
    this.startDemo(); this.demoLooks(); this.ui.show('lobby'); this.audio.scene('menu');
  }

  private message(m: ServerMsg): void {
    switch (m.t) {
      case 'welcome':
        history.replaceState(null, '', `${location.pathname}${location.search}#${m.room.code}`);
        this.ui.room(m.room, m.you);
        if (m.room.phase === 'lobby') { if (this.state !== 'lobby') this.toLobby(); } break;
      case 'room':
        this.ui.room(m.room, this.conn.you);
        if (m.room.phase === 'lobby') { if (this.state !== 'lobby') this.toLobby(); void this.preload(m.room.track); }
        break;
      case 'race': void this.startRace(m); break;
      case 's': this.rc?.handle(m); break;
      case 'results': this.showResults(m.standings); break;
      case 'info': this.ui.toast(m.text); break;
      case 'error': if (m.code === 'kicked' || m.code === 'replaced') { this.toMenu(); this.ui.error(MSG[m.code]); } break;
    }
  }
  /** Gewählte Strecke schon in der Lobby laden, dann beginnt das Rennen ohne Ladepause. */
  private async preload(id: string): Promise<void> {
    if (id === this.view.trackId) return;
    const n = ++this.loadToken; await this.view.load(id);
    if (n === this.loadToken && (this.state === 'lobby' || this.state === 'menu')) this.startDemo();
  }

  private async startRace(m: Extract<ServerMsg, { t: 'race' }>): Promise<void> {
    const rc = new RaceClient(this.conn, m.race, m.tick, m.state), room = this.conn.room!;
    void this.view.showGarage(null);
    this.rc = rc; this.play.reset(); this.finishAt = -1; this.lightsShown = -1; this.lastLap = 0; this.autopilot = null;
    this.introDone = m.tick > RACE.intro;
    rc.onEvent = e => this.raceEvent(e);
    rc.onAdvance = t => this.play.push(t, rc.cur);
    this.state = 'results'; // hält das Bild an, bis alles geladen ist
    await this.easeOff();
    await this.view.load(m.race.track);
    const looks: (CarLook | null)[] = [null, null, null, null]; for (const p of room.players) looks[p.slot] = { car: p.car, color: p.color };
    await this.view.setCars(looks);
    if (this.rc !== rc) return;
    this.view.hidePodium(); this.view.rig.snap(); this.state = 'race'; this.input.enabled = true; this.tempo.start();
    this.ui.map(rc.sim.track);
    const name = TRACK_DEFS[m.race.track].name;
    if (this.introDone) this.ui.show('race'); else { this.ui.intro(name, m.race.laps, room.players); this.ui.show('intro'); }
    this.audio.scene(m.race.track);
  }

  private raceEvent(e: RaceEvent): void {
    const rc = this.rc; if (!rc || this.state !== 'race') return;
    const mine = e.car === rc.me || (e.type === 'bump' && e.other === rc.me), rig = this.view.rig;
    if (e.type === 'lap' || e.type === 'finish' || e.type === 'falsestart') {
      if (mine && e.type === 'lap' && e.lap === rc.race.laps - 1) this.ui.banner('Letzte Runde', 'good');
      if (mine && e.type === 'falsestart') this.ui.banner('Frühstart!', 'bad');
      if (mine && e.type === 'finish') { this.finishAt = 0; this.play.start(e.tick); this.ui.banner(e.place === 1 ? 'Sieg!' : `Platz ${e.place}`, 'good'); }
    } else {
      this.view.event(e);
      if (mine && e.type === 'crash') rig.kick(0.85);
      if (mine && e.type === 'bump') rig.kick(0.2 + e.power * 0.35);
      if (mine && e.type === 'land') rig.kick(0.1 + e.power * 0.5);
      if (mine && e.type === 'respawn') rig.snap();
    }
    this.audio.event(e, mine, this.view.poses[e.car], e.type === 'lap' && e.lap === rc.race.laps - 1);
  }

  private showResults(st: Standing[]): void {
    this.standings = st; const room = this.conn.room; if (!room) return;
    const rows = st.flatMap(s => { const p = room.players.find(q => q.slot === s.slot); return p ? [{ ...s, name: p.name, color: p.color, car: p.car as CarId, me: s.slot === this.conn.you }] : []; });
    this.rc = null; this.input.enabled = false; this.state = 'results'; this.podiumT = 0; this.play.reset();
    void this.view.setCars([null, null, null, null]); void this.view.load(room.track).then(() => this.view.showPodium(rows.map(r => ({ car: r.car, color: r.color }))));
    this.ui.results(rows); this.ui.show('results'); this.audio.scene('menu');
  }

  async stage(o: Stage): Promise<void> {
    this.state = 'stage'; document.querySelector<HTMLElement>('#ui')!.style.display = 'none';
    const v = this.view; if (o.track) await v.load(o.track);
    await v.setCars(o.cars ?? this.looksForDemo());
    const sim = new Sim(v.track, 4), bots = sim.cars.map((_, i) => new Bot(sim, i, 0.9, false)); sim.cars.forEach((c, i) => { c.s = (o.s ?? 20) + (i === 0 ? 0 : [0, 7, -1, 8][i]) + 1000 * v.track.length; c.v = o.v ?? 40; c.lane = c.from = [1, 2, 0, 3][i]; });
    const prev = sim.cars.map((c, i) => copyCar(c, newCar(i))); v.rig.mode = o.mode ?? 'chase'; v.rig.snap();
    for (let k = 0; k < (o.frames ?? 30); k++) {
      sim.cars.forEach((c, i) => copyCar(c, prev[i])); if (o.crash === k) sim.crash(0, 1);
      if (o.v !== 0) sim.step(bots.map(b => b.drive())); for (const e of sim.events) v.event(e); sim.events.length = 0;
      v.place(prev, sim.cars, 1, DT, o.mode === 'cockpit' ? 0 : -1); const p = v.poses[0], cam = v.camera;
      if (o.pos) { cam.position.set(...o.pos); cam.up.set(0, 1, 0); cam.lookAt(...(o.target ?? [0, 0, 0])); cam.fov = o.fov ?? 50; cam.updateProjectionMatrix(); }
      else if (o.rel) { cam.position.copy(p.pos).addScaledVector(p.fwd, o.rel[0]).addScaledVector(p.up, o.rel[1]).addScaledVector(p.right, o.rel[2]); cam.up.set(0, 1, 0); cam.lookAt(p.pos.x, p.pos.y + 0.6, p.pos.z); cam.fov = o.fov ?? 35; cam.updateProjectionMatrix(); }
      else v.rig.update(DT, p, sim.cars[0], o.lookX ?? 0, o.lookY ?? 0);
      v.render(DT, { focus: o.pos ? cam.position.clone().set(...(o.target ?? [0, 0, 0])) : p.pos, speed: (o.v ?? 40) / 64 });
    }
  }

  frame(dt: number): void {
    if (this.state === 'stage') return;
    if (!this.view.ready || !this.demo) return;
    this.input.menu = this.ui.menuOpen; this.input.update(dt);
    if (this.state === 'race' && this.rc) this.raceFrame(dt, this.rc);
    else if (this.state === 'results') { this.podiumT += dt; if (!this.rc && this.standings.length) this.view.podiumCam(this.podiumT, dt); this.view.render(dt, { focus: this.view.env.podium.pos }); this.audio.update(dt, [], this.view.camera, 1); }
    else this.demoFrame(dt);
  }

  private demoFrame(dt: number): void {
    const d = this.demo, v = this.view;
    if (v.inGarage) { this.garageT += dt; v.place(d.prev, d.sim.cars, 1, dt, -1); v.garageCam(this.garageT, dt, this.garageTurn); v.render(dt, { focus: v.env.podium.pos }); this.audio.update(dt, [], v.camera, 1); return; }
    if (d.sim.track !== v.track) return;
    d.acc = Math.min(0.2, d.acc + dt);
    while (d.acc >= DT) { d.acc -= DT; d.sim.cars.forEach((c, i) => copyCar(c, d.prev[i])); d.sim.step(d.bots.map(b => b.drive())); for (const e of d.sim.events) v.event(e); d.sim.events.length = 0; }
    this.camT += dt;
    v.place(d.prev, d.sim.cars, d.acc / DT, dt, -1); v.cinematic(this.camT, dt, v.poses[Math.floor(this.camT / 14) % 4]);
    v.render(dt, { blur: 1, focus: v.poses[0].pos }); this.audio.update(dt, [], v.camera, 1);
  }

  private raceFrame(dt: number, rc: RaceClient): void {
    const v = this.view;
    if (this.tempo.bild(dt)) { v.scale = this.tempo.scale; v.resize(); }
    rc.update(dt, () => (this.autopilot && rc.tick > rc.race.green ? this.autopilot.drive() : this.input.sample()));
    const slow = this.play.update(dt, rc.tick), me = rc.me;
    if (slow) v.place(slow.prev, slow.cur, slow.alpha, dt, -1); else v.place(rc.prev, rc.cur, rc.alpha, dt, me);
    const car = rc.cur[me], pose = v.poses[me], u = (rc.tick + rc.alpha) / RACE.intro;
    if (this.finishAt >= 0) this.finishAt += dt;
    if (u < 1) v.introFlight(u, dt, me, car);
    else if (slow && this.finishAt < 2.9) v.finishCam(me, this.finishAt);
    else v.rig.update(dt, pose, car, this.input.look.x, this.input.look.y);
    if (u >= 1 && !this.introDone) { this.introDone = true; this.ui.show('race'); v.rig.snap(); }
    if (u >= 1) this.lights(rc);
    v.render(dt, { focus: pose.pos, speed: v.rig.mode === 'sky' ? 0 : Math.min(1, pose.speed / 64) });
    this.audio.update(dt, rc.race.slots.map(i => ({ car: rc.cur[i], pose: v.poses[i], me: i === me, active: rc.cur[i].active })), v.camera, slow ? this.play.speed : 1);
    if ((this.hudT += dt) > 1 / 30) { this.hudT = 0; this.hud(rc); }
  }
  private lights(rc: RaceClient): void {
    const n = rc.tick > rc.race.green + 1.2 * TICK_RATE ? -1 : rc.tick > rc.race.green ? 4 : redLights(rc.tick);
    if (n === this.lightsShown) return;
    if (n === 4) this.audio.light('go'); else if (n > 0) this.audio.light(n);
    this.lightsShown = n; this.ui.lights(n);
  }
  private hud(rc: RaceClient): void {
    const me = rc.me, c = rc.cur[me], laps = rc.lapTimes[me].filter(x => x > 0), L = rc.sim.track.length, f = rc.finished[me];
    const dots = this.dots; let n = 0;
    for (const i of rc.race.slots) if (rc.cur[i].active) { const d = dots[n] ??= { at: 0, color: '#fff', me: false }; n++; d.at = ((rc.cur[i].s / L) % 1 + 1) % 1; d.me = i === me; d.color = this.conn.room?.players.find(p => p.slot === i)?.color ?? '#fff'; }
    dots.length = n;
    this.ui.hud({
      place: rc.order().indexOf(me) + 1, count: rc.race.slots.filter(i => rc.cur[i].active).length, lap: Math.min(rc.race.laps, laps.length + 1), laps: rc.race.laps,
      time: f ? f.time : Math.max(0, rc.time), best: laps.length ? Math.min(...laps) : null, kmh: Math.round(c.v * KMH), danger: c.mode === MODE.crash ? 0 : Math.min(1, Math.max(0, (c.load - 0.7) * 0.9) + c.risk),
      crashed: c.mode === MODE.crash, finished: !!f, stalled: rc.stalled, camera: this.view.rig.mode,
      dots,
    });
  }
}

import { Bot } from '../shared/bot.ts';
import { DAUER, type Welt } from '../shared/chaos.ts';
import { neuFrei } from '../shared/freischalten.ts';
import { DT, KMH, TICK_RATE } from '../shared/config.ts';
import { PLAY_TRACKS, type CarId, type RaceEvent, type RoomInfo, type ServerMsg, type Standing } from '../shared/protocol.ts';
import { RACE, redLights } from '../shared/race.ts';
import { copyCar, MODE, newCar, Sim, type Car } from '../shared/sim.ts';
import { getTrack, TRACK_DEFS } from '../shared/track/defs.ts';
import { createAudio } from './audio/index.ts';
import type { GameAudio, Quality, Ui } from './contracts.ts';
import { vorladen } from './env/index.ts';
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
/** In diesem Zimmer stehen die Menüs. */
const MENUE = 'kinderzimmer';
type State = 'menu' | 'lobby' | 'race' | 'results' | 'stage';
/** Standbild für Tests und Bildvergleiche (tools/look.mjs). */
export interface Stage {
  /** Chaos-Modus zeigen: Ticks seit Grün, Werte für das eigene Auto (z. B. {"schild":300}), Kisten und Dinge. */
  chaos?: { uhr?: number; auto?: Partial<Car>; welt?: Welt }; track?: string; s?: number; v?: number; mode?: 'chase' | 'cockpit' | 'sky'; pos?: [number, number, number]; target?: [number, number, number]; rel?: [number, number, number]; fov?: number; cars?: CarLook[]; frames?: number; crash?: number; lookX?: number; lookY?: number }

/** Leitet den Ablauf: Menü, Lobby, Rennen, Siegerehrung. */
export class Game {
  readonly saved = load();
  readonly conn = new Connection();
  readonly view: View; readonly input: Input; ui!: Ui; readonly audio: GameAudio;
  state: State = 'menu';
  rc: RaceClient | null = null;
  private demo!: { sim: Sim; prev: Car[]; bots: Bot[]; acc: number };
  private play = new Playback();
  private standings: Standing[] = [];
  private finishAt = -1; private hudT = 0; private lightsShown = -1; private introDone = false; private lastLap = 0; private test = new URLSearchParams(location.search);
  private root: HTMLElement; private loadToken = 0; private crashNews = 0;
  private bereit = false;
  /** Gegner, die man in diesem Rennen mit Items getroffen hat. */
  private treffer = 0;
  autopilot: Bot | null = null;
  readonly tempo = new Tempo();
  private dots: { at: number; color: string; me: boolean }[] = [];

  constructor(canvas: HTMLCanvasElement, root: HTMLElement) {
    const { saved } = this;
    this.view = new View(canvas, saved.settings.quality); this.input = new Input(canvas); this.audio = createAudio();
    this.root = root;
    this.conn.onMessage = m => this.message(m);
    this.conn.onStatus = s => { this.ui.connection(s); if (s === 'lost') { this.toMenu(); this.ui.error('Die Verbindung ist abgerissen.'); } };
    this.input.onCamera = () => this.view.rig.next();
    this.input.onMenu = () => { if (this.state === 'race') this.ui.toggleMenu(); };
    const unlock = () => { this.audio.unlock(); this.audio.scene(this.state === 'race' ? this.view.trackId : 'menu'); removeEventListener('pointerdown', unlock); removeEventListener('keydown', unlock); };
    addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);
    addEventListener('beforeunload', () => save(saved));
    this.applySettings();
  }
  private async baueUi(): Promise<void> {
    const { saved } = this;
    this.ui = await createUi(this.root, {
      create: () => void this.connect(() => this.conn.create(saved, this.test.has('test') ? { bots: Number(this.test.get('bots') ?? 3), track: this.test.get('track') ?? undefined } : undefined)),
      join: code => void this.connect(() => this.conn.join(code, saved)),
      leave: () => this.toMenu(),
      profile: p => { Object.assign(saved, p); save(saved); this.conn.send({ t: 'set', ...p }); },
      ready: on => this.conn.send({ t: 'set', ready: on }), host: o => this.conn.send({ t: 'host', ...o }), bot: (slot, staerke) => this.conn.send({ t: 'bot', slot, staerke }), start: () => this.conn.send({ t: 'start' }),
      again: on => this.conn.send({ t: 'again', on }), toLobby: () => this.conn.send({ t: 'lobby' }),
      settings: s => { if (s.quality !== saved.settings.quality) { saved.tuned = true; this.tempo.scale = this.view.scale = 1; } saved.settings = s; save(saved); this.applySettings(); },
      sound: s => this.audio.ui(s),
      touch: o => { Object.assign(this.input.touch, o); this.input.lastDevice = 'touch'; }, lane: d => this.input.lane(d), item: () => this.input.item(), camera: () => this.view.rig.next(),
    }, saved, this.view);
  }
  private applySettings(): void {
    const s = this.saved.settings; this.view.rig.shakeAmount = s.shake; this.input.sensitivity = s.sensitivity; this.audio.volumes(s.music, s.effects); void this.view.setQuality(s.quality);
  }

  async start(): Promise<void> {
    await this.view.load(MENUE);
    if (!this.saved.tuned && !this.saved.measured && (!this.test.has('test') || this.test.has('messen'))) { this.startDemo(); await this.view.setCars(this.looksForDemo()); await this.firstRun(); }
    await this.view.empty(); await this.baueUi(); this.ui.stand(this.saved.stand, []); this.ui.show('menu');
    // Zwei Bilder hinter dem Ladebild zeichnen, dann sind alle Shader übersetzt und der erste Blick ruckelt nicht.
    this.frame(1 / 60); this.frame(1 / 60); this.bereit = true; this.ui.cover(false);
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
  private async autoQuality(q: Quality): Promise<void> { this.saved.settings = { ...this.saved.settings, quality: q }; this.ui?.quality(q); save(this.saved); await this.view.setQuality(q); }
  /** War das letzte Rennen selbst mit kleiner Auflösung zu schwer, geht es eine Stufe tiefer weiter. Nie gegen die eigene Wahl. */
  private async easeOff(): Promise<void> {
    if (!this.tempo.zuSchwer) return; this.tempo.zuSchwer = false; const q = this.saved.settings.quality; if (this.saved.tuned || q === 'niedrig') return;
    this.tempo.scale = this.view.scale = 1; this.ui.toast('Grafik angepasst, damit es flüssig läuft.'); await this.autoQuality(eineTiefer(q));
  }
  private looksForDemo(): CarLook[] { return [{ car: this.saved.car, color: this.saved.color, deko: this.saved.deko }, ...DEMO.slice(1)]; }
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
    history.replaceState(null, '', location.pathname + location.search); void this.insZimmer('menu');
  }
  /** Zurück ins Kinderzimmer, dort stehen alle Menüs. Liegt gerade eine andere Strecke, deckt das Ladebild den Umbau zu. */
  private async insZimmer(wohin: 'menu' | 'lobby'): Promise<void> {
    this.rc = null; this.input.enabled = false; this.state = wohin; this.view.hidePodium(); this.play.reset(); void this.view.empty(); this.audio.scene('menu');
    const n = ++this.loadToken; if (this.view.trackId !== MENUE) { this.ui.cover(true); this.bereit = false; await this.view.load(MENUE); if (n !== this.loadToken) return; this.bereit = true; }
    this.view.rig.mode = 'chase'; this.ui.show(wohin); this.ui.cover(false);
  }
  private message(m: ServerMsg): void {
    switch (m.t) {
      case 'welcome':
        history.replaceState(null, '', `${location.pathname}${location.search}#${m.room.code}`);
        this.ui.room(m.room, m.you);
        if (m.room.phase === 'lobby' && this.state !== 'lobby') void this.insZimmer('lobby'); break;
      case 'room':
        this.ui.room(m.room, this.conn.you);
        if (m.room.phase === 'lobby') { if (this.state !== 'lobby') void this.insZimmer('lobby'); vorladen(m.room.track, this.view.quality); }
        break;
      case 'race': void this.startRace(m); break;
      case 's': this.rc?.handle(m); break;
      case 'results': this.showResults(m.standings); break;
      case 'info': this.ui.toast(m.text); break;
      case 'error': if (m.code === 'kicked' || m.code === 'replaced') { this.toMenu(); this.ui.error(MSG[m.code]); } break;
    }
  }
  private async startRace(m: Extract<ServerMsg, { t: 'race' }>): Promise<void> {
    const rc = new RaceClient(this.conn, m.race, m.tick, m.state), room = this.conn.room!;
    this.loadToken++; this.rc = rc; this.play.reset(); this.finishAt = -1; this.lightsShown = -1; this.lastLap = 0; this.treffer = 0; this.autopilot = null;
    this.introDone = m.tick > RACE.intro;
    rc.onEvent = e => this.raceEvent(e);
    rc.onAdvance = t => this.play.push(t, rc.cur);
    this.state = 'results'; // hält das Bild an, bis alles geladen ist
    await this.easeOff();
    if (this.view.trackId !== m.race.track) this.ui.cover(true);
    await this.view.load(m.race.track);
    const looks: (CarLook | null)[] = [null, null, null, null]; for (const p of room.players) looks[p.slot] = { car: p.car, color: p.color, deko: p.deko };
    await this.view.setCars(looks); await this.view.setChaos(m.race.modus === 'chaos');
    if (this.rc !== rc) return;
    this.bereit = true; this.view.hidePodium(); this.view.rig.snap(); this.state = 'race'; this.input.enabled = true; this.tempo.start();
    this.ui.map(rc.sim.track);
    const name = TRACK_DEFS[m.race.track].name;
    if (this.introDone) this.ui.show('race'); else { this.ui.intro(name, m.race.laps, room.players); this.ui.show('intro'); }
    this.view.aufwaermen(() => this.frame(1 / 60)); this.ui.cover(false); this.audio.scene(m.race.track);
  }

  private raceEvent(e: RaceEvent): void {
    const rc = this.rc; if (!rc || this.state !== 'race') return;
    const mine = e.car === rc.me || (e.type === 'bump' && e.other === rc.me), rig = this.view.rig;
    if (e.type === 'lap' || e.type === 'finish' || e.type === 'falsestart') {
      if (mine && e.type === 'lap' && e.lap === rc.race.laps - 1) this.ui.banner('Letzte Runde', 'good');
      if (mine && e.type === 'falsestart') this.ui.banner('Frühstart!', 'bad');
      if (mine && e.type === 'finish') { this.finishAt = 0; this.play.start(e.tick); this.ui.finish(e.place, e.time); }
    } else {
      this.view.event(e);
      if (e.type === 'treffer' && e.von === rc.me && !e.schild) this.treffer++;
      // Wenn ein anderer rausfliegt, soll man sich freuen dürfen. Höchstens alle acht Sekunden.
      if (!mine && e.type === 'crash' && !rc.finished[rc.me] && performance.now() - this.crashNews > 8000) { this.crashNews = performance.now(); const p = this.conn.room?.players.find(q => q.slot === e.car); if (p) this.ui.banner(`${p.name} fliegt aus der Kurve!`); }
      if (mine && e.type === 'crash') rig.kick(0.85);
      if (mine && e.type === 'bump') rig.kick(0.2 + e.power * 0.35);
      if (mine && e.type === 'land') rig.kick(0.1 + e.power * 0.5);
      if (mine && e.type === 'respawn') rig.snap();
    }
    this.audio.event(e, mine, this.view.poses[e.car], e.type === 'lap' && e.lap === rc.race.laps - 1);
  }

  private showResults(st: Standing[]): void {
    this.standings = st; const room = this.conn.room; if (!room) return;
    const rows = st.flatMap(s => { const p = room.players.find(q => q.slot === s.slot); return p ? [{ ...s, name: p.name, color: p.color, car: p.car as CarId, deko: p.deko, me: s.slot === this.conn.you }] : []; });
    this.rc = null; this.input.enabled = false; this.state = 'results'; this.play.reset();
    // Nach dem letzten Rennen eines Grand Prix steht die Gesamtwertung auf dem Podest, sonst das Rennen.
    const cup = room.cup?.ende ? room.cup.punkte : null, oben = cup ? [...rows].sort((a, b) => (cup[b.slot] ?? 0) - (cup[a.slot] ?? 0) || a.place - b.place) : rows;
    void this.view.empty(); void this.view.load(room.track).then(() => this.view.showPodium(oben.map(r => ({ car: r.car, color: r.color, deko: r.deko }))));
    this.ui.results(rows); this.zaehle(st, room); this.ui.show('results'); this.audio.scene('menu');
  }

  /** Garage: Rennen, Siege und Bestzeiten mitzählen und melden, was neu frei ist. */
  private zaehle(st: Standing[], room: RoomInfo): void {
    const ich = st.find(s => s.slot === this.conn.you), alt = this.saved.stand; if (!ich) return;
    const s = { ...alt, beste: { ...alt.beste }, treffer: alt.treffer + this.treffer }; this.treffer = 0;
    if (ich.finished) {
      s.rennen++; if (ich.place === 1) { s.siege++; if (room.modus === 'chaos') s.chaosSiege++; } if (ich.place <= 3) s.podest++;
      // Bei Gleichstand zählt der Platz im letzten Rennen nicht, beide haben gewonnen.
      const c = room.cup; if (c?.ende && (c.punkte[ich.slot] ?? 0) >= Math.max(...Object.values(c.punkte))) s.cups++;
    }
    if (ich.best !== null) s.beste[room.track] = Math.min(ich.best, s.beste[room.track] ?? Infinity);
    this.saved.stand = s; save(this.saved); this.ui.stand(s, neuFrei(alt, s).map(n => n.teil.name));
  }

  async stage(o: Stage): Promise<void> {
    this.state = 'stage'; document.querySelector<HTMLElement>('#ui')!.style.display = 'none';
    const v = this.view; if (o.track) await v.load(o.track);
    await v.setCars(o.cars ?? this.looksForDemo());
    await v.setChaos(!!o.chaos);
    const sim = new Sim(v.track, 4), bots = sim.cars.map((_, i) => new Bot(sim, i, 0.9, false)); sim.cars.forEach((c, i) => { c.s = (o.s ?? 20) + (i === 0 ? 0 : [0, 7, -1, 8][i]) + 1000 * v.track.length; c.v = o.v ?? 40; c.lane = c.from = [1, 2, 0, 3][i]; });
    const prev = sim.cars.map((c, i) => copyCar(c, newCar(i))); v.rig.mode = o.mode ?? 'chase'; v.rig.snap();
    for (let k = 0; k < (o.frames ?? 30); k++) {
      sim.cars.forEach((c, i) => copyCar(c, prev[i])); if (o.crash === k) sim.crash(0, 1);
      if (o.chaos?.auto) Object.assign(sim.cars[0], o.chaos.auto);
      if (o.v !== 0) sim.step(bots.map(b => b.drive())); for (const e of sim.events) v.event(e); sim.events.length = 0;
      v.place(prev, sim.cars, 1, DT, o.mode === 'cockpit' ? 0 : -1); if (o.chaos) v.chaosBild(DT, (o.chaos.uhr ?? 600) + k, o.chaos.welt ?? null, 0); const p = v.poses[0], cam = v.camera;
      if (o.pos) { cam.position.set(...o.pos); cam.up.set(0, 1, 0); cam.lookAt(...(o.target ?? [0, 0, 0])); cam.fov = o.fov ?? 50; cam.updateProjectionMatrix(); }
      else if (o.rel) { cam.position.copy(p.pos).addScaledVector(p.fwd, o.rel[0]).addScaledVector(p.up, o.rel[1]).addScaledVector(p.right, o.rel[2]); cam.up.set(0, 1, 0); cam.lookAt(p.pos.x, p.pos.y + 0.6, p.pos.z); cam.fov = o.fov ?? 35; cam.updateProjectionMatrix(); }
      else v.rig.update(DT, p, sim.cars[0], o.lookX ?? 0, o.lookY ?? 0);
      v.render(DT, { focus: o.pos ? cam.position.clone().set(...(o.target ?? [0, 0, 0])) : p.pos, speed: (o.v ?? 40) / 64 });
    }
  }

  frame(dt: number): void {
    if (this.state === 'stage') return;
    if (!this.bereit && this.state !== 'menu' || !this.ui) return;
    this.input.menu = this.ui.menuOpen; this.input.update(dt);
    if (this.tempo.bild(dt)) { this.view.scale = this.tempo.scale; this.view.resize(); }
    if (this.state === 'race' && this.rc) this.raceFrame(dt, this.rc);
    else {
      if (this.state === 'results') this.view.podiumTick(dt);
      this.view.render(dt, { focus: this.ui.frame(dt) }); this.audio.update(dt, [], this.view.camera, 1);
    }
  }

  private raceFrame(dt: number, rc: RaceClient): void {
    const v = this.view;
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
    if (rc.race.modus === 'chaos') v.chaosBild(dt, rc.tick + rc.alpha - rc.race.green, rc.welt, (rc.tick + rc.alpha - rc.weltTick) / TICK_RATE);
    this.ui.frame(dt); v.render(dt, { focus: pose.pos, speed: v.rig.mode === 'sky' ? 0 : Math.min(1, pose.speed / 64) }); this.ui.overlay();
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
      dots, order: rc.order(),
      chaos: rc.race.modus !== 'chaos' ? null : { item: c.item, menge: c.menge, wurf: c.wurf > 0, turbo: Math.min(1, c.turbo / DAUER.turbo), schild: c.schild / DAUER.schild, haftung: c.haftung / DAUER.haftung, blitz: c.blitz / DAUER.blitz, oel: c.oel / DAUER.oel, geist: c.geist / DAUER.geist },
    });
  }
}

import { Bot } from '../shared/bot.ts';
import { Chaos } from '../shared/chaos.ts';
import { DRIVE, TICK_RATE } from '../shared/config.ts';
import {
  CAR_IDS, cleanCar, cleanColor, cleanDeko, cleanName, decodeBrake, decodeLane, decodeThrottle, decodeUse, gueltigeEingabe, MODI, packCar, PLAY_TRACKS, PUNKTE, STAERKEN, streckenVon,
  type CarId, type ClientMsg, type Cup, type Deko, type Modus, type Phase, type Staerke, type RaceEvent, type RoomInfo, type ServerMsg, type Standing,
} from '../shared/protocol.ts';
import { allRedTick, LAP_CHOICES, MAX_PLAYERS, RACE } from '../shared/race.ts';
import { MODE, Sim, type CarInput } from '../shared/sim.ts';
import { getTrack, TRACK_DEFS } from '../shared/track/defs.ts';

/** Leitung zu einem Spieler: WebSocket am Server, WebRTC oder direkter Draht im Browser des Gastgebers. */
export interface Leitung { readonly readyState: number; send(s: string): void; close(code?: number): void }
const zufall = (): string => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');

/** Fahrkönnen der Bots: Anteil der Haftgrenze, den sie ausfahren. */
const KOENNEN: Record<Staerke, number> = { leicht: 0.68, mittel: 0.82, schwer: 0.94 };
const BOT_NAMEN = ['Schraube', 'Turbina', 'Kurbel', 'Zündkerze', 'Kolbi', 'Ritzel', 'Auspuffi', 'Bremsine'];
const BOT_FARBEN = ['#2f6fd0', '#e0a526', '#3a9a62', '#6b4bb3'];
interface Player {
  slot: number; name: string; car: CarId; color: string; token: string;
  ready: boolean; again: boolean; bot: boolean; staerke: Staerke | null; deko: Deko; ws: Leitung | null; lostAt: number;
  inputs: Map<number, number>; newest: number; last: CarInput; silent: number; lateLane: number; lateUse: boolean;
}
interface RaceRun {
  id: number; chaos: Chaos | null; sim: Sim; tick: number; green: number; laps: number; trackLen: number;
  slots: number[]; bots: (Bot | null)[]; drivers: (Bot | null)[];
  lapTicks: number[]; lapTimes: number[][]; finish: ({ place: number; time: number } | null)[]; crashes: number[];
  falseStart: boolean[]; places: number; firstFinish: number; endAt: number; inputs: CarInput[]; events: RaceEvent[];
}

export class Room {
  readonly code: string;
  readonly test: boolean;
  players: Player[] = [];
  host = 0;
  phase: Phase = 'lobby';
  track: string = PLAY_TRACKS[0];
  laps = 3;
  modus: Modus = 'rennen';
  cup: Cup | null = null;
  emptySince = 0;
  private race: RaceRun | null = null;
  private results: Standing[] = [];
  private raceId = 0;

  constructor(code: string, test: boolean) { this.code = code; this.test = test; if (!TRACK_DEFS[this.track]) this.track = Object.keys(TRACK_DEFS)[0]; }

  // ---------- Spieler ----------
  /** Wer mit einer schon vergebenen Farbe dazukommt, erhält eine freie, sonst sind zwei Autos nicht zu unterscheiden. */
  private freeColor(c: string): string {
    const weg = (x: string) => this.players.some(p => [1, 3, 5].reduce((d, i) => d + Math.abs(parseInt(p.color.slice(i, i + 2), 16) - parseInt(x.slice(i, i + 2), 16)), 0) < 60);
    return weg(c) ? ['#c8372d', '#2f6fd0', '#e0a526', '#3a9a62', '#e8e6e0', '#6b4bb3'].find(x => !weg(x)) ?? c : c;
  }
  add(ws: Leitung | null, o: { name: string; car: string; color: string; deko?: unknown }, wunsch?: number): Player | null {
    const slot = (wunsch === undefined ? [0, 1, 2, 3] : [wunsch]).find(s => !this.players.some(p => p.slot === s));
    if (slot === undefined || this.players.length >= MAX_PLAYERS) return null;
    const p: Player = {
      slot, name: cleanName(o.name) || `Fahrer ${slot + 1}`, car: cleanCar(o.car), color: this.freeColor(cleanColor(o.color)), token: zufall(),
      ready: !ws, again: false, bot: !ws, staerke: ws ? null : 'mittel', deko: cleanDeko(o.deko), ws, lostAt: 0, inputs: new Map(), newest: 0, last: { throttle: 0, brake: 0, lane: 0 }, silent: 0, lateLane: 0, lateUse: false,
    };
    // Gleiche Namen unterscheidbar machen
    const base = p.name; let n = 2;
    while (this.players.some(q => q.name === p.name)) p.name = `${[...base].slice(0, 12).join('')} ${n++}`;
    this.players.push(p); this.players.sort((a, b) => a.slot - b.slot);
    return p;
  }
  addBots(n: number): void {
    for (let i = 0; i < n; i++) this.setzeBot([0, 1, 2, 3].find(s => !this.players.some(p => p.slot === s)) ?? -1, 'mittel');
  }
  /** Bot setzen, umstellen oder (null) wegnehmen. Plätze mit Menschen bleiben unberührt. */
  private setzeBot(slot: number, staerke: Staerke | null): void {
    if (!Number.isInteger(slot) || slot < 0 || slot >= MAX_PLAYERS || (staerke !== null && !STAERKEN.includes(staerke))) return;
    const da = this.players.find(p => p.slot === slot);
    if (da && !da.bot) return;
    if (staerke === null) { this.players = this.players.filter(p => p !== da); return; }
    const p = da ?? this.add(null, { name: BOT_NAMEN.filter(n => !this.players.some(q => q.name === n))[Math.floor(Math.random() * 4)], car: CAR_IDS[Math.floor(Math.random() * CAR_IDS.length)], color: BOT_FARBEN[slot] }, slot);
    if (p) p.staerke = staerke;
  }
  /** Voller Raum, aber ein Bot sitzt drin: Der macht einem Menschen Platz. */
  platzMachen(): void {
    if (this.players.length < MAX_PLAYERS || this.phase === 'race') return;
    const b = this.players.filter(p => p.bot).at(-1); if (b) this.players = this.players.filter(p => p !== b);
  }
  attach(p: Player, ws: Leitung): void {
    if (p.ws && p.ws !== ws) { this.send(p, { t: 'error', code: 'replaced' }); p.ws.close(4001); }
    p.ws = ws; p.lostAt = 0; p.inputs.clear(); p.silent = 0; p.newest = 0;
    this.fixHost();
  }
  welcome(p: Player): void {
    this.send(p, { t: 'welcome', token: p.token, you: p.slot, room: this.info() });
    const r = this.race;
    if (this.phase === 'race' && r) {
      const laps: Record<number, number[]> = {}, finished: Record<number, { place: number; time: number }> = {};
      for (const s of r.slots) { laps[s] = r.lapTimes[s]; const f = r.finish[s]; if (f) finished[s] = f; }
      this.send(p, { t: 'race', race: this.raceInit(r), tick: r.tick, state: { laps, finished } });
    } else if (this.phase === 'results') this.send(p, { t: 'results', standings: this.results });
    this.broadcast({ t: 'room', room: this.info() });
  }
  lost(p: Player, now: number): void {
    p.ws = null; p.lostAt = now; p.ready = false; p.again = false;
    this.fixHost(); this.changed();
    this.broadcast({ t: 'info', text: `${p.name} hat die Verbindung verloren.` });
  }
  remove(p: Player, left = true): void {
    this.players = this.players.filter(q => q !== p);
    if (this.race) { const c = this.race.sim.cars[p.slot]; if (this.phase === 'race') c.active = false; }
    p.ws = null;
    this.fixHost();
    if (left) this.broadcast({ t: 'info', text: `${p.name} hat den Raum verlassen.` });
    if (this.phase === 'results' && this.players.length < 2) this.toLobby(); else this.changed();
  }
  private fixHost(): void {
    const h = this.players.find(p => p.slot === this.host);
    if (h?.ws) return;
    const next = this.players.find(p => p.ws);
    if (next && next.slot !== this.host) { this.host = next.slot; this.broadcast({ t: 'info', text: `${next.name} ist jetzt Gastgeber.` }); }
  }
  get connected(): number { return this.players.filter(p => p.ws).length; }

  // ---------- Nachrichten ----------
  info(): RoomInfo {
    return { code: this.code, phase: this.phase, host: this.host, track: this.track, laps: this.laps, modus: this.modus, cup: this.cup,
      players: this.players.map(p => ({ slot: p.slot, name: p.name, car: p.car, color: p.color, ready: p.ready, connected: p.bot || !!p.ws, bot: p.bot, staerke: p.staerke, deko: p.deko, again: p.again })) };
  }
  private changed(): void { this.broadcast({ t: 'room', room: this.info() }); }
  send(p: Player, m: ServerMsg): void { if (p.ws?.readyState === 1) p.ws.send(JSON.stringify(m)); }
  broadcast(m: ServerMsg): void { const s = JSON.stringify(m); for (const p of this.players) if (p.ws?.readyState === 1) p.ws.send(s); }

  handle(p: Player, m: ClientMsg): void {
    switch (m.t) {
      case 'set': {
        if (this.phase === 'race') return;
        if (m.name !== undefined) { const n = cleanName(m.name); if (n && !this.players.some(q => q !== p && q.name === n)) p.name = n; }
        if (m.car !== undefined) p.car = cleanCar(m.car);
        if (m.color !== undefined) p.color = cleanColor(m.color);
        if (m.deko !== undefined) p.deko = cleanDeko(m.deko);
        if (typeof m.ready === 'boolean' && this.phase === 'lobby') p.ready = m.ready;
        this.changed(); break;
      }
      case 'host':
        if (p.slot !== this.host || this.phase !== 'lobby') return;
        if (MODI.includes(m.modus as Modus) && m.modus !== this.modus) { this.modus = m.modus!; this.track = streckenVon(this.modus)[0]; this.cup &&= this.neuerCup(); }
        if (typeof m.cup === 'boolean') this.cup = m.cup ? this.neuerCup() : null;
        if (typeof m.track === 'string' && Object.hasOwn(TRACK_DEFS, m.track) && (this.test || streckenVon(this.modus).includes(m.track))) this.track = m.track;
        if ((LAP_CHOICES as readonly number[]).includes(m.laps as number)) this.laps = m.laps!;
        this.changed(); break;
      case 'start':
        if (p.slot !== this.host || this.phase !== 'lobby') return;
        if (this.players.length < 2) { this.send(p, { t: 'info', text: 'Es fehlt noch ein Gegner. Lade jemanden ein oder setz einen Bot dazu.' }); return; }
        if (this.players.some(q => q !== p && !q.ready)) { this.send(p, { t: 'info', text: 'Noch sind nicht alle bereit.' }); return; }
        this.startRace(); break;
      case 'again':
        if (this.phase !== 'results') return;
        p.again = m.on === true; this.changed(); this.checkAgain(); break;
      case 'bot':
        if (p.slot !== this.host || this.phase !== 'lobby') return;
        this.setzeBot(m.slot, m.staerke); this.changed(); break;
      case 'lobby':
        if (this.phase === 'results' && p.slot === this.host) this.toLobby();
        break;
      case 'i': {
        const r = this.race;
        if (!r || this.phase !== 'race' || m.r !== r.id || !Number.isInteger(m.k) || !Array.isArray(m.a) || m.a.length > 64) return;
        p.silent = 0;
        for (let i = 0; i < m.a.length; i++) {
          const k = m.k + i, v = m.a[i];
          if (!gueltigeEingabe(v) || k > r.tick + 240) continue;
          if (k <= r.tick) { const l = decodeLane(v); if (k > r.tick - 20) { if (l) p.lateLane = l; if (decodeUse(v)) p.lateUse = true; } if (k > p.newest) p.newest = k; continue; }
          p.inputs.set(k, v); if (k > p.newest) p.newest = k;
        }
        break;
      }
      default: break;
    }
  }

  private checkAgain(): void {
    const here = this.players.filter(p => p.ws);
    if (this.phase === 'results' && this.players.length >= 2 && here.length && here.every(p => p.again) && this.players.every(p => p.bot || p.ws)) this.weiter();
  }
  private neuerCup(): Cup { return { runde: 1, von: streckenVon(this.modus).length, punkte: {}, ende: false }; }
  /** Nächstes Rennen: im Grand Prix die nächste Strecke, nach der Gesamtwertung ein neuer. */
  private weiter(): void {
    if (this.cup) { if (this.cup.ende) this.cup = this.neuerCup(); else this.cup = { ...this.cup, runde: this.cup.runde + 1 }; }
    this.startRace();
  }
  private toLobby(): void {
    if (this.cup) this.cup = this.neuerCup();
    this.phase = 'lobby'; this.race = null;
    for (const p of this.players) { p.ready = p.bot; p.again = false; }
    this.changed();
  }

  // ---------- Rennen ----------
  private raceInit(r: RaceRun) { return { id: r.id, track: this.track, laps: r.laps, green: r.green, slots: r.slots, autos: Array.from({ length: MAX_PLAYERS }, (_, i) => this.players.find(p => p.slot === i)?.car ?? null), modus: this.modus }; }
  private startRace(): void {
    if (this.cup) this.track = streckenVon(this.modus)[this.cup.runde - 1];
    const track = getTrack(this.track), sim = new Sim(track, MAX_PLAYERS, Array.from({ length: MAX_PLAYERS }, (_, i) => this.players.find(p => p.slot === i)?.car ?? null));
    const slots = this.players.map(p => p.slot);
    sim.cars.forEach((c, i) => { c.active = slots.includes(i); });
    const N = MAX_PLAYERS, arr = <T>(f: (i: number) => T) => Array.from({ length: N }, (_, i) => f(i));
    this.race = {
      id: ++this.raceId, chaos: this.modus === 'chaos' ? new Chaos(sim) : null, sim, tick: 0, green: Math.round(allRedTick() + RACE.holdMin + Math.random() * (RACE.holdMax - RACE.holdMin)),
      laps: this.laps, trackLen: track.length, slots,
      bots: arr(i => { const s = this.players.find(p => p.slot === i)?.staerke; return s ? new Bot(sim, i, KOENNEN[s] + i * 0.008) : null; }), drivers: arr(() => null),
      lapTicks: arr(() => 0), lapTimes: arr(() => []), finish: arr(() => null), crashes: arr(() => 0), falseStart: arr(() => false),
      places: 0, firstFinish: 0, endAt: 0, inputs: arr(() => ({ throttle: 0, brake: 0, lane: 0 })), events: [],
    };
    for (const p of this.players) { p.inputs.clear(); p.newest = 0; p.silent = 0; p.lateLane = 0; p.lateUse = false; p.again = false; p.last = { throttle: 0, brake: 0, lane: 0 }; }
    this.phase = 'race';
    this.changed();
    this.broadcast({ t: 'race', race: this.raceInit(this.race), tick: 0 });
  }

  private inputFor(p: Player, r: RaceRun, o: CarInput): void {
    const v = p.inputs.get(r.tick);
    if (v !== undefined) {
      p.inputs.delete(r.tick);
      p.last.throttle = decodeThrottle(v); p.last.brake = decodeBrake(v); p.last.lane = decodeLane(v); p.last.use = decodeUse(v);
    } else { p.last.lane = 0; p.last.use = false; if (++p.silent > 30) { p.last.throttle = 0; p.last.brake = p.ws ? 0 : 0.25; } }
    if (p.lateLane) { p.last.lane ||= p.lateLane; p.lateLane = 0; }
    if (p.lateUse) { p.last.use = true; p.lateUse = false; }
    o.throttle = p.last.throttle; o.brake = p.last.brake; o.lane = p.last.lane; o.use = p.last.use;
  }

  /** Ein Schritt, 60 Mal pro Sekunde. */
  step(now: number): void {
    for (const p of [...this.players]) if (!p.bot && !p.ws && now - p.lostAt > RACE.rejoin / TICK_RATE * 1000) { this.remove(p, false); this.broadcast({ t: 'info', text: `${p.name} ist nicht zurückgekommen.` }); this.checkAgain(); }
    const r = this.race;
    if (this.phase !== 'race' || !r) return;
    r.tick++;
    const { sim } = r;
    for (const p of this.players) {
      const i = p.slot, o = r.inputs[i];
      if (!r.slots.includes(i)) continue;
      if (p.bot) { const b = r.tick > r.green ? r.bots[i]!.drive() : null; o.throttle = b?.throttle ?? 0; o.brake = b?.brake ?? 0; o.lane = b?.lane ?? 0; o.use = !!b && !!r.chaos?.botNutzt(i); }
      else this.inputFor(p, r, o);
      if (!p.bot && r.tick >= allRedTick() && r.tick < r.green && o.throttle > 0.2 && !r.falseStart[i]) {
        r.falseStart[i] = true; sim.cars[i].hold = Math.round(DRIVE.falseStartPenalty * TICK_RATE);
        r.events.push({ type: 'falsestart', car: i, tick: r.tick });
      }
      if (r.finish[i]) { const d = r.drivers[i]!.drive(); o.throttle = d.throttle; o.brake = d.brake; o.lane = 0; o.use = false; sim.cars[i].ghost = 60; }
      else if (!p.bot && !p.ws) sim.cars[i].ghost = Math.max(sim.cars[i].ghost, 30); // Verbindungsverlust: kein Hindernis
    }
    sim.uhr = r.chaos ? r.tick - r.green : -1;
    sim.step(r.inputs, r.tick <= r.green);
    if (r.tick > r.green) r.chaos?.step(r.inputs, i => !!r.finish[i]);
    for (const e of sim.events) { if (e.type === 'crash') r.crashes[e.car]++; r.events.push({ ...e, tick: r.tick }); }
    sim.events.length = 0;
    this.laps_(r);
    if (r.tick % 3 === 0) {
      const c = sim.cars.map(packCar), e = r.events; r.events = [];
      for (const p of this.players) if (p.ws) this.send(p, { t: 's', k: r.tick, m: p.newest ? p.newest - r.tick : -999, c, e, w: r.chaos?.welt() });
    }
    if (r.endAt && r.tick >= r.endAt) this.finishRace(r);
  }

  private laps_(r: RaceRun): void {
    const done: { i: number; time: number }[] = [];
    for (const i of r.slots) {
      const c = r.sim.cars[i];
      if (!c.active || r.finish[i]) continue;
      const lap = r.lapTimes[i].length;
      if (c.mode !== MODE.crash && c.s >= (lap + 1) * r.trackLen) {
        // Auf Bruchteile eines Ticks genau
        const at = r.tick - Math.min(1, (c.s - (lap + 1) * r.trackLen) / Math.max(0.01, c.v / TICK_RATE));
        const total = (at - r.green) / TICK_RATE, time = total - r.lapTicks[i];
        r.lapTicks[i] = total; r.lapTimes[i].push(time);
        r.events.push({ type: 'lap', car: i, lap: lap + 1, time, tick: r.tick });
        if (lap + 1 >= r.laps) done.push({ i, time: total });
      }
    }
    done.sort((a, b) => a.time - b.time);
    for (const d of done) {
      const place = ++r.places;
      r.finish[d.i] = { place, time: d.time }; r.drivers[d.i] = new Bot(r.sim, d.i, 0.72, false);
      r.events.push({ type: 'finish', car: d.i, place, time: d.time, tick: r.tick });
      if (!r.firstFinish) r.firstFinish = r.tick;
    }
    if (r.endAt) return;
    const open = this.players.filter(p => r.slots.includes(p.slot) && !r.finish[p.slot] && (p.bot || p.ws));
    // Sind alle Menschen im Ziel, müssen sie nicht lange auf langsame Bots warten.
    if (open.length && r.firstFinish && open.every(p => p.bot) && this.players.every(p => p.bot || p.ws)) { r.endAt = r.tick + RACE.botsNoch; return; }
    if (!open.length && !this.players.some(p => !p.bot && !p.ws && r.slots.includes(p.slot) && !r.finish[p.slot] && !r.firstFinish)) r.endAt = r.tick + RACE.outro;
    else if (r.firstFinish && r.tick > r.firstFinish + RACE.finishWindow) r.endAt = r.tick + 30;
  }

  private finishRace(r: RaceRun): void {
    const list = r.slots.filter(i => this.players.some(p => p.slot === i)).map(i => ({ i, f: r.finish[i], s: r.sim.cars[i].s }));
    list.sort((a, b) => (a.f && b.f ? a.f.place - b.f.place : a.f ? -1 : b.f ? 1 : b.s - a.s));
    this.results = list.map((x, k) => ({ slot: x.i, place: k + 1, time: x.f?.time ?? null, best: r.lapTimes[x.i].length ? Math.min(...r.lapTimes[x.i]) : null, laps: r.lapTimes[x.i], crashes: r.crashes[x.i], finished: !!x.f }));
    if (this.cup) {
      const punkte = { ...this.cup.punkte };
      for (const s of this.results) punkte[s.slot] = (punkte[s.slot] ?? 0) + (s.finished || this.players.find(p => p.slot === s.slot)?.bot ? PUNKTE[s.place - 1] : 0);
      this.cup = { ...this.cup, punkte, ende: this.cup.runde >= this.cup.von };
    }
    this.phase = 'results'; this.race = null;
    for (const p of this.players) { p.again = p.bot; p.ready = p.bot; }
    // Erst der Raum mit dem neuen Punktestand: Podest und Garage lesen ihn beim Ergebnis.
    this.changed();
    this.broadcast({ t: 'results', standings: this.results });
    if (this.players.length < 2) this.toLobby();
  }
}
export type { Player };

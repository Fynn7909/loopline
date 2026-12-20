import { Bot } from '../../shared/bot.ts';
import type { Welt } from '../../shared/chaos.ts';
import { DT, TICK_RATE } from '../../shared/config.ts';
import { encodeInput, unpackCar, type RaceEvent, type RaceInit, type RaceState, type ServerMsg } from '../../shared/protocol.ts';
import { carOffset, copyCar, MODE, newCar, Sim, type Car, type CarInput } from '../../shared/sim.ts';
import { getTrack } from '../../shared/track/defs.ts';
import type { Connection } from './connection.ts';

/**
 * Rennen aus Sicht eines Browsers.
 * Das eigene Auto wird sofort gerechnet. Kommt der Stand des Servers, wird er übernommen und alles seitdem
 * mit den eigenen Eingaben nachgerechnet. Kleine Unterschiede werden über Bruchteile einer Sekunde ausgeglichen.
 * Fremde Autos laufen mit ihrer letzten bekannten Eingabe weiter; auf Schienen ist das sehr genau.
 */
export class RaceClient {
  readonly race: RaceInit;
  readonly me: number;
  readonly sim: Sim;
  tick = 0;
  alpha = 0;
  /** Zustände zum Zeichnen, bereits geglättet. */
  readonly prev: Car[]; readonly cur: Car[];
  readonly lapTimes: number[][] = [[], [], [], []];
  readonly finished: ({ place: number; time: number; tick: number } | null)[] = [null, null, null, null];
  /** Kisten und Dinge auf der Bahn, Stand `weltTick`. Nur im Chaos-Modus. */
  welt: Welt | null = null; weltTick = 0;
  onEvent: (e: RaceEvent) => void = () => {};
  /** Nach jedem Physikschritt, zum Mitschneiden für die Zeitlupe. */
  onAdvance: (tick: number) => void = () => {};

  private conn: Pick<Connection, 'send' | 'rtt' | 'you'>;
  private history = new Map<number, CarInput>();
  private pending: number[] = []; private pendingFrom = 0;
  private acc = 0; private rate = 1; private lastSnap = 0; private lastSnapTick = 0; private synced = false;
  private err = [0, 0, 0, 0]; private errLane = [0, 0, 0, 0];
  private bots: (Bot | null)[] = [null, null, null, null];
  private inputs: CarInput[] = Array.from({ length: 4 }, () => ({ throttle: 0, brake: 0, lane: 0 }));
  private ownCrash = -999;
  stats = { corrections: 0, maxError: 0, snaps: 0, resets: 0 };

  constructor(conn: Pick<Connection, 'send' | 'rtt' | 'you'>, race: RaceInit, tick: number, state?: RaceState) {
    this.conn = conn; this.race = race; this.me = conn.you;
    this.sim = new Sim(getTrack(race.track), 4, race.autos);
    this.sim.cars.forEach((c, i) => { c.active = race.slots.includes(i); });
    this.sim.canCrash = i => i === this.me && !this.finished[i];
    this.prev = this.sim.cars.map((c, i) => copyCar(c, newCar(i))); this.cur = this.sim.cars.map((c, i) => copyCar(c, newCar(i)));
    if (state) for (const s of race.slots) { this.lapTimes[s] = state.laps[s] ?? []; const f = state.finished[s]; if (f) this.finished[s] = { ...f, tick }; }
    this.tick = tick + Math.round(conn.rtt / 1000 * TICK_RATE) + 3;
    this.lastSnap = performance.now();
  }
  /** Sekunden seit Grün, negativ davor. */
  get time(): number { return (this.tick + this.alpha - this.race.green) / TICK_RATE; }
  /** Verbindung hakt gerade. */
  get stalled(): boolean { return performance.now() - this.lastSnap > 1200; }

  update(dt: number, sample: () => CarInput): void {
    this.acc += Math.min(dt, 0.25) * this.rate;
    let n = 0;
    while (this.acc >= DT) {
      this.acc -= DT;
      if (++n > 20) { this.acc = 0; break; }
      // Ohne Nachrichten vom Server nicht endlos weiterraten.
      if (this.synced && this.tick - this.lastSnapTick > 90) { sample(); continue; }
      this.advance(sample());
    }
    this.alpha = this.acc / DT;
    this.flush();
  }

  private advance(inp: CarInput): void {
    this.tick++;
    const own = { throttle: inp.throttle, brake: inp.brake, lane: inp.lane, use: !!inp.use };
    this.history.set(this.tick, own); this.history.delete(this.tick - 240);
    if (!this.pending.length) this.pendingFrom = this.tick;
    this.pending.push(encodeInput(own.throttle, own.brake, own.lane, own.use));
    for (let i = 0; i < 4; i++) copyCar(this.cur[i], this.prev[i]);
    this.simulate(this.tick, true);
    const k = Math.exp(-DT * 9);
    for (let i = 0; i < 4; i++) { this.err[i] *= k; this.errLane[i] *= k; this.present(i); }
    this.onAdvance(this.tick);
  }
  private present(i: number): void {
    const c = copyCar(this.sim.cars[i], this.cur[i]);
    if (c.mode !== MODE.crash) c.s += this.err[i];
    c.slip += this.errLane[i] * 0.02;
  }

  private simulate(tick: number, live: boolean): void {
    const { sim, inputs } = this;
    for (const i of this.race.slots) {
      const o = inputs[i];
      if (this.finished[i]) { this.bots[i] ??= new Bot(sim, i, 0.72, false); const d = this.bots[i].drive(); o.throttle = d.throttle; o.brake = d.brake; o.lane = 0; sim.cars[i].ghost = 60; }
      else if (i === this.me) { const h = this.history.get(tick); o.throttle = h?.throttle ?? 0; o.brake = h?.brake ?? 0; o.lane = h?.lane ?? 0; }
      else { o.throttle = sim.cars[i].throttle; o.brake = sim.cars[i].brake; o.lane = 0; }
    }
    sim.uhr = this.race.modus === 'chaos' ? tick - this.race.green : -1;
    sim.step(inputs, tick <= this.race.green);
    if (live) for (const e of sim.events) if (e.car === this.me && e.type !== 'bump' && e.type !== 'treffer') this.emit({ ...e, tick });
    sim.events.length = 0;
  }
  /** Den eigenen Abflug zeigt der Browser sofort, die Bestätigung des Servers soll ihn nicht doppeln. */
  private emit(e: RaceEvent): void {
    if (e.type === 'crash' && e.car === this.me) { if (e.tick - this.ownCrash < 100) return; this.ownCrash = e.tick; }
    this.onEvent(e);
  }

  handle(m: ServerMsg): void {
    if (m.t !== 's') return;
    const now = performance.now();
    this.lastSnap = now; this.lastSnapTick = m.k; this.stats.snaps++;
    if (m.w) { this.welt = m.w; this.weltTick = m.k; }
    // Uhr nachführen: Eingaben sollen 2 bis 4 Ticks vor Gebrauch beim Server sein.
    const ahead = this.tick - m.k;
    if (!this.synced || ahead < -2 || ahead > 75) {
      const want = m.k + Math.round(this.conn.rtt / 1000 * TICK_RATE) + 3;
      if (!this.synced || Math.abs(want - this.tick) > 4) { this.tick = Math.max(want, m.k); this.history.clear(); this.pending.length = 0; this.stats.resets++; }
      this.synced = true; this.rate = 1;
    } else if (m.m > -900) {
      const e = m.m - 3;
      this.rate = e < -1 ? 1 + Math.min(0.12, -e * 0.02) : e > 2 ? 1 - Math.min(0.08, (e - 2) * 0.01) : 1;
    }

    const { sim } = this, before = this.race.slots.map(i => ({ i, s: sim.cars[i].s + this.err[i], off: carOffset(sim.cars[i]), mode: sim.cars[i].mode }));
    for (const e of m.e) {
      if (e.type === 'lap') this.lapTimes[e.car][e.lap - 1] = e.time;
      if (e.type === 'finish') this.finished[e.car] = { place: e.place, time: e.time, tick: e.tick };
    }
    m.c.forEach((a, i) => unpackCar(a, sim.cars[i]));
    for (let t = m.k + 1; t <= this.tick; t++) this.simulate(t, false);
    for (const b of before) {
      const c = sim.cars[b.i], d = b.s - c.s;
      if (b.mode === c.mode && Math.abs(d) < 14) { this.err[b.i] = d; if (b.i === this.me && Math.abs(d) > 0.05) { this.stats.corrections++; this.stats.maxError = Math.max(this.stats.maxError, Math.abs(d)); } }
      else this.err[b.i] = 0;
      this.present(b.i);
    }
    for (const e of m.e) if (e.car !== this.me || e.type === 'bump' || e.type === 'lap' || e.type === 'finish' || e.type === 'falsestart' || e.type === 'crash' || e.type === 'item' || e.type === 'kiste' || e.type === 'treffer') this.emit(e);
  }

  private flush(): void {
    if (this.pending.length < 2) return;
    this.conn.send({ t: 'i', r: this.race.id, k: this.pendingFrom, a: this.pending.slice(-64) });
    this.pending.length = 0;
  }

  /** Reihenfolge im Rennen, Führender zuerst. */
  order(): number[] {
    return [...this.race.slots].sort((a, b) => {
      const fa = this.finished[a], fb = this.finished[b];
      return fa && fb ? fa.place - fb.place : fa ? -1 : fb ? 1 : this.cur[b].s - this.cur[a].s;
    });
  }
}

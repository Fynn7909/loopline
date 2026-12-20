import { DRIVE as D, DT, TICK_RATE, TRACK, laneOffset, wesen, type Wesen } from './config.ts';
import { gefahrAt, TREFFER } from './gefahr.ts';
import { KIND } from './track/pieces.ts';
import { newFrame, type Track } from './track/track.ts';

/**
 * Fahrphysik. Läuft identisch auf dem Server und in jedem Browser, immer in Schritten von 1/60 s.
 * Ein Auto ist nur Position auf der Strecke, Spur, Tempo und Zustand; 3D entsteht erst beim Zeichnen.
 */
export const MODE = { drive: 0, air: 1, crash: 2 } as const;

export interface CarInput { throttle: number; brake: number; /** -1 links, 1 rechts, nur im Moment des Drückens */ lane: number; /** Item einsetzen, nur im Moment des Drückens */ use?: boolean }
export const NO_INPUT: CarInput = { throttle: 0, brake: 0, lane: 0 };

export interface Car {
  active: boolean;
  /** Gesamtweg seit der Startlinie (Runde × Länge + Position). */
  s: number;
  v: number;
  /** Zielspur; während des Wechsels fährt das Auto von `from` nach `lane`. */
  lane: number; from: number; laneT: number;
  /** Heckwinkel, positiv = Heck bricht nach rechts aus. */
  slip: number;
  /** 0…1, bei 1 fliegt das Auto ab. */
  risk: number;
  mode: number;
  /** Ticks im aktuellen Zustand. */
  modeT: number;
  /** Höhe über der Bahn und Steiggeschwindigkeit im Sprung. */
  h: number; vy: number;
  /** Wie der Abflug begann: -1 links, 1 rechts, 0 heruntergefallen. */
  crashSide: number;
  crashV: number;
  ghost: number;
  guard: number;
  bufDir: number; bufT: number;
  /** Motor gesperrt (Frühstart), in Ticks. */
  hold: number;
  // Chaos-Modus, Zeiten in Ticks (0 = aus). `item` 0 = leer, sonst Nummer aus ITEMS; `wurf` = Auslosung läuft noch.
  item: number; menge: number; wurf: number;
  turbo: number; schild: number; haftung: number; blitz: number; oel: number; geist: number;
  // Nur zur Anzeige und für den Ton:
  load: number; throttle: number; brake: number; draft: number;
}

export type SimEvent =
  | { type: 'item'; car: number; item: number }
  | { type: 'kiste'; car: number }
  | { type: 'treffer'; car: number; von: number; item: number; /** Schild hat gehalten */ schild: boolean }
  | { type: 'crash'; car: number; side: number; v: number }
  | { type: 'respawn'; car: number }
  | { type: 'lane'; car: number; dir: number }
  | { type: 'bump'; car: number; other: number; power: number }
  | { type: 'takeoff'; car: number }
  | { type: 'land'; car: number; power: number };

export function newCar(lane: number): Car {
  return {
    active: true, s: 0, v: 0, lane, from: lane, laneT: 1, slip: 0, risk: 0, mode: MODE.drive, modeT: 0, h: 0, vy: 0,
    crashSide: 0, crashV: 0, ghost: 0, guard: 0, bufDir: 0, bufT: 0, hold: 0, load: 0, throttle: 0, brake: 0, draft: 0,
    item: 0, menge: 0, wurf: 0, turbo: 0, schild: 0, haftung: 0, blitz: 0, oel: 0, geist: 0,
  };
}
export function copyCar(a: Car, o: Car): Car { return Object.assign(o, a); }

const ease = (x: number) => x * x * (3 - 2 * x);
export function carOffset(c: Car): number {
  const a = laneOffset(c.from), b = laneOffset(c.lane);
  return a + (b - a) * ease(c.laneT);
}
export const isCrashed = (c: Car): boolean => c.mode === MODE.crash;
const solid = (c: Car): boolean => c.active && c.mode !== MODE.crash && c.ghost <= 0 && c.geist <= 0;

const F = newFrame();

export interface Forces { load: number; side: number; normal: number; slope: number; metric: number; kr: number }
const OUT: Forces = { load: 0, side: 0, normal: 0, slope: 0, metric: 1, kr: 0 };

/** Belastung der Reifen an einer Stelle: 1 = Haftgrenze. */
export function forces(track: Track, s: number, offset: number, v: number, throttle: number, grip = 1): Forces {
  track.frame(s, F);
  const metric = Math.max(0.3, 1 - offset * F.kr);
  const kr = F.kr / metric;
  const lateral = kr * v * v + D.gravity * F.ry;
  const normal = F.ku * v * v + D.gravity * F.uy;
  const hold = (D.grip * Math.max(0, normal) + D.magnet) * (track.def.grip ?? 1) * grip;
  OUT.load = Math.abs(lateral) / hold * (1 + D.throttleLoad * throttle);
  OUT.side = -Math.sign(lateral);
  OUT.normal = normal; OUT.slope = F.ty; OUT.metric = metric; OUT.kr = kr;
  return OUT;
}

export class Sim {
  readonly track: Track;
  readonly cars: Car[];
  events: SimEvent[] = [];
  /** Eigenschaften je Auto, siehe AUTOS in config.ts. */
  readonly art: readonly Wesen[];
  /** Ticks seit Grün, für die Gefahren. Vor jedem Schritt setzen. */
  uhr = -1;
  /** Im Browser dürfen fremde Autos nicht auf Verdacht abfliegen, das entscheidet der Server. */
  canCrash: (i: number) => boolean = () => true;

  constructor(track: Track, count: number, autos: readonly (string | null)[] = []) {
    this.track = track;
    this.cars = Array.from({ length: count }, (_, i) => newCar(i));
    this.art = this.cars.map((_, i) => wesen(autos[i]));
  }

  /** Ist Platz auf `lane` neben dem Auto? */
  laneFree(i: number, lane: number, ahead: number = D.laneBlockAhead, behind: number = D.laneBlockBehind): boolean {
    const me = this.cars[i];
    for (let k = 0; k < this.cars.length; k++) {
      const o = this.cars[k];
      if (k === i || !solid(o)) continue;
      if (o.lane !== lane && !(o.laneT < 0.7 && o.from === lane)) continue;
      const d = this.gap(me, o);
      if (d > -behind && d < ahead) return false;
    }
    return true;
  }

  /** Abstand von a nach b entlang der Runde, zwischen -L/2 und L/2. */
  gap(a: Car, b: Car): number {
    const L = this.track.length;
    let d = (b.s - a.s) % L;
    if (d > L / 2) d -= L; else if (d < -L / 2) d += L;
    return d;
  }

  step(inputs: readonly CarInput[], frozen = false): void {
    const { cars } = this;
    for (let i = 0; i < cars.length; i++) if (cars[i].active) this.stepCar(i, inputs[i] ?? NO_INPUT, frozen);
    this.contacts();
  }

  private stepCar(i: number, inp: CarInput, frozen: boolean): void {
    const c = this.cars[i], track = this.track;
    c.modeT++;
    if (c.ghost > 0) c.ghost--;
    if (c.guard > 0) c.guard--;
    if (c.turbo > 0) c.turbo--;
    if (c.schild > 0) c.schild--;
    if (c.haftung > 0) c.haftung--;
    if (c.blitz > 0) c.blitz--;
    if (c.oel > 0) c.oel--;
    if (c.geist > 0) c.geist--;
    const w = this.art[i];

    if (c.mode === MODE.crash) {
      c.throttle = 0; c.brake = 0; c.load = 0; c.draft = 0;
      if (c.modeT >= D.respawnTime * TICK_RATE && this.canCrash(i)) this.respawn(i);
      return;
    }
    const thr = c.hold > 0 ? 0 : inp.throttle, brk = inp.brake;
    c.throttle = thr; c.brake = brk;
    if (frozen) { c.v = 0; return; }
    if (c.hold > 0) c.hold--;

    // Spurwechsel
    if (inp.lane !== 0) { c.bufDir = inp.lane; c.bufT = Math.round(D.laneBuffer * TICK_RATE); }
    if (c.laneT < 1) c.laneT = Math.min(1, c.laneT + DT / D.laneChangeTime);
    if (c.bufT > 0) {
      c.bufT--;
      const to = c.lane + c.bufDir;
      if (to < 0 || to >= TRACK.lanes) c.bufT = 0;
      else if (c.laneT >= 1 && c.mode === MODE.drive && c.v >= D.laneChangeMinSpeed && track.laneChangeAt(c.s) && this.laneFree(i, to)) {
        c.from = c.lane; c.lane = to; c.laneT = 0; c.bufT = 0;
        this.events.push({ type: 'lane', car: i, dir: c.bufDir });
      }
    }

    // Windschatten
    let draft = 0;
    for (let k = 0; k < this.cars.length; k++) {
      const o = this.cars[k];
      if (k === i || !solid(o) || o.lane !== c.lane || o.mode !== MODE.drive) continue;
      const d = this.gap(c, o);
      if (d > 0 && d < D.draftRange) draft = Math.max(draft, 1 - d / D.draftRange);
    }
    draft *= Math.min(1, c.v / 30);
    c.draft += (draft - c.draft) * 0.12;

    const off = carOffset(c);
    if (c.mode === MODE.air) { this.stepAir(i, off); return; }

    const fo = forces(track, c.s, off, c.v, thr, w.haftung * (c.haftung > 0 ? D.superHaftung : c.oel > 0 ? D.oelHaftung : c.turbo > 0 ? D.turboHaftung : 1));
    const { side, normal, slope, metric } = fo;
    // Kopfüber drückt der Schwung das Auto in die Bahn: Dort fällt man nur herunter, wenn man zu langsam ist.
    const load = track.kindAt(c.s) === KIND.loop ? Math.min(0.6, fo.load) : fo.load;
    c.load = load;

    // Längs: Motor, Bremse, Rollen, Hangabtrieb
    const turbo = c.turbo > 0, top = (D.topSpeed * w.tempo + D.draftTopSpeed * c.draft + (turbo ? D.turboTempo : 0)) * (c.blitz > 0 ? D.blitzTempo : 1);
    let a = -D.gravity * slope;
    if (thr > 0) {
      const x = Math.min(1.2, c.v / top);
      a += thr * (D.engineAccel * w.anzug * (track.kindAt(c.s) === KIND.loop ? D.loopEngine : 1) * (1 - x * x) + D.draftAccel * c.draft * (1 - x));
    }
    if (turbo && c.v < top) a += D.turboSchub;
    if (c.blitz > 0 && c.v > top) a -= D.blitzBremse;
    a -= (1 - thr) * (D.coastDecel + D.coastDrag * c.v) * Math.min(1, c.v);
    a -= brk * D.brakeDecel * w.bremse;
    if (load > 1) a -= D.slideScrub * Math.min(1.5, load - 0.6);
    c.v = Math.max(0, c.v + a * DT);

    const kind = track.kindAt(c.s);

    // Looping: zu langsam heißt herunterfallen
    if (kind === KIND.loop && (normal < D.loopMinNormal || (c.v < D.loopStallSpeed && slope > 0.1))) {
      if (this.canCrash(i)) { this.crash(i, 0); return; }
    }

    // Haftung
    if (load > 1) c.risk += (D.riskBase + (load - 1) * D.riskGain) * DT;
    else c.risk -= D.riskRecover * (1.2 - load) * DT * 2;
    const guarded = c.guard > 0 && load < D.bumpGuardMaxLoad;
    if (c.risk < 0) c.risk = 0;
    if (c.risk >= 1) {
      if (guarded || !this.canCrash(i)) c.risk = 0.98;
      else { this.crash(i, side || 1); return; }
    }
    const x = Math.max(0, (load - 0.45) / 0.55);
    const want = side * Math.min(1, 0.45 * Math.min(1, x * x) + 0.75 * c.risk) * D.maxSlipAngle;
    c.slip += (want - c.slip) * Math.min(1, D.slipResponse * DT);

    const before = kind;
    c.s += c.v / metric * DT;
    if (this.gefahr(i)) return;
    if (before !== KIND.gap && track.kindAt(c.s) === KIND.gap) {
      track.frame(c.s, F);
      c.mode = MODE.air; c.modeT = 0; c.h = 0; c.vy = c.v * slope;
      this.events.push({ type: 'takeoff', car: i });
    }
  }

  private stepAir(i: number, off: number): void {
    const c = this.cars[i], track = this.track;
    track.frame(c.s, F);
    const y0 = F.py, flat = Math.max(0.3, Math.hypot(F.tx, F.tz));
    c.load = 0; c.risk = Math.max(0, c.risk - DT);
    c.slip *= 0.94;
    void off;
    c.s += c.v / flat * DT;
    track.frame(c.s, F);
    c.vy -= D.gravity * DT;
    c.h += c.vy * DT - (F.py - y0);
    const over = track.kindAt(c.s) !== KIND.gap;
    if (over && c.h <= 0) {
      if (c.h < -D.landTolerance && this.canCrash(i)) { this.crash(i, 0); return; }
      const slopeV = c.v * F.ty / flat, hit = Math.max(0, slopeV - c.vy);
      c.mode = MODE.drive; c.modeT = 0; c.h = 0; c.vy = 0; c.v *= D.landSpeedKeep;
      this.events.push({ type: 'land', car: i, power: Math.min(1, hit / 18) });
    }
  }

  /** Trifft gerade ein Brocken die Spur, auf der das Auto fährt? */
  private gefahr(i: number): boolean {
    const g = this.track.def.gefahren, c = this.cars[i];
    if (!g || this.uhr < 0 || c.ghost > 0 || c.geist > 0 || !this.canCrash(i)) return false;
    const L = this.track.length, s = this.track.wrap(c.s);
    for (let k = 0; k < g.length; k++) {
      let d = Math.abs(s - g[k].at * L); if (d > L / 2) d = L - d;
      if (d > TREFFER) continue;
      const z = gefahrAt(g[k], k, this.uhr);
      if (z.phase !== 'liegt' || !(z.spuren & (1 << (c.laneT < 0.5 ? c.from : c.lane)))) continue;
      if (c.schild > 0) { c.schild = 0; c.ghost = 60; this.events.push({ type: 'treffer', car: i, von: -1, item: 0, schild: true }); return false; }
      this.crash(i, i % 2 ? 1 : -1); return true;
    }
    return false;
  }

  crash(i: number, side: number): void {
    const c = this.cars[i];
    c.mode = MODE.crash; c.modeT = 0; c.crashSide = side; c.crashV = c.v; c.v = 0; c.risk = 0;
    c.turbo = c.schild = c.haftung = c.blitz = c.oel = c.geist = 0;
    this.events.push({ type: 'crash', car: i, side, v: c.crashV });
  }

  private respawn(i: number): void {
    const c = this.cars[i];
    c.s = this.track.respawnPoint(c.s);
    // Freie Spur suchen, möglichst die eigene.
    const order = [0, -1, 1, -2, 2, -3, 3].map(d => c.lane + d).filter(l => l >= 0 && l < TRACK.lanes);
    c.lane = order.find(l => this.laneFree(i, l, 14, 14)) ?? c.lane;
    c.from = c.lane; c.laneT = 1; c.mode = MODE.drive; c.modeT = 0; c.v = 0; c.h = 0; c.vy = 0; c.slip = 0; c.risk = 0; c.load = 0;
    c.crashSide = 0; c.bufT = 0; c.ghost = Math.round(D.ghostTime * TICK_RATE);
    this.events.push({ type: 'respawn', car: i });
  }

  private contacts(): void {
    const { cars } = this;
    for (let i = 0; i < cars.length; i++) {
      const a = cars[i];
      if (!solid(a) || a.mode !== MODE.drive) continue;
      for (let k = 0; k < cars.length; k++) {
        const b = cars[k];
        if (k === i || !solid(b) || b.mode !== MODE.drive || a.lane !== b.lane) continue;
        const d = this.gap(a, b);
        if (d < 0 || d >= D.carLength || (d === 0 && i < k)) continue;
        // a fährt hinten auf b auf
        const rel = a.v - b.v;
        if (rel > 0) {
          // Schwere Autos schieben mehr und lassen sich weniger schieben.
          const push = Math.min(D.bumpMaxPush, rel * 0.5 * (1 + D.bumpRestitution)) * this.art[i].gewicht / this.art[k].gewicht;
          b.v += push;
          a.v = Math.max(0, Math.min(a.v, b.v - rel * D.bumpRestitution * 0.5));
          b.guard = Math.round(D.bumpGuard * TICK_RATE);
          if (rel > 1) this.events.push({ type: 'bump', car: i, other: k, power: Math.min(1, rel / 25) });
        }
        a.s -= (D.carLength - d) * 0.5;
      }
    }
  }
}

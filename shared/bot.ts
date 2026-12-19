import { DRIVE as D, TRACK, laneOffset } from './config.ts';
import { forces, MODE, type CarInput, type Sim } from './sim.ts';
import type { Track } from './track/track.ts';

/** Höchsttempo je Streckenpunkt, inklusive rechtzeitigem Bremsen. Für Testfahrer und für die Fairness-Prüfung. */
export function speedProfile(track: Track, lane: number, limit: number): Float64Array {
  const n = track.n, off = laneOffset(lane), v = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let lo = 4, hi = 90;
    for (let k = 0; k < 18; k++) {
      const m = (lo + hi) / 2;
      if (forces(track, i * track.ds, off, m, 0.6).load < limit) lo = m; else hi = m;
    }
    v[i] = lo;
  }
  for (let pass = 0; pass < 2; pass++) for (let i = n - 1; i >= 0; i--) {
    const nx = v[(i + 1) % n];
    v[i] = Math.min(v[i], Math.sqrt(nx * nx + 2 * D.brakeDecel * 0.75 * track.ds));
  }
  return v;
}

export class Bot {
  private profiles: Float64Array[];
  private sim: Sim; private i: number; private changeLanes: boolean;
  private cool = 120;
  private out: CarInput = { throttle: 0, brake: 0, lane: 0 };
  constructor(sim: Sim, i: number, limit = 0.93, changeLanes = true) {
    this.sim = sim; this.i = i; this.changeLanes = changeLanes;
    this.profiles = Array.from({ length: TRACK.lanes }, (_, l) => speedProfile(sim.track, l, limit));
  }
  drive(): CarInput {
    const c = this.sim.cars[this.i], t = this.sim.track, o = this.out;
    o.lane = 0;
    if (c.mode === MODE.crash) { o.throttle = 0; o.brake = 0; return o; }
    const want = this.profiles[c.lane][t.index(c.s + c.v * 0.06)];
    const e = want - c.v;
    o.throttle = e > 0.5 ? 1 : e > -0.6 ? 0.45 : 0;
    o.brake = e < -2.5 ? 1 : 0;
    if (this.changeLanes && --this.cool <= 0) {
      for (const b of this.sim.cars) {
        if (b === c || !b.active || b.lane !== c.lane) continue;
        const d = this.sim.gap(c, b);
        if (d > 0 && d < 16 && b.v <= c.v + 1) {
          const dir = c.lane === 0 ? 1 : c.lane === TRACK.lanes - 1 ? -1 : (this.i % 2 ? 1 : -1);
          o.lane = this.sim.laneFree(this.i, c.lane + dir) ? dir : -dir;
          this.cool = 60; break;
        }
      }
    }
    return o;
  }
}

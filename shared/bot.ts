import { DRIVE as D, TRACK, laneOffset, wesen, type Wesen } from './config.ts';
import { gefahrAt, WARNUNG } from './gefahr.ts';
import { forces, MODE, type CarInput, type Sim } from './sim.ts';
import { KIND } from './track/pieces.ts';
import type { Track } from './track/track.ts';

/** Höchsttempo je Streckenpunkt, inklusive rechtzeitigem Bremsen. Für Testfahrer und für die Fairness-Prüfung. */
export function speedProfile(track: Track, lane: number, limit: number, art: Wesen = wesen()): Float64Array {
  const n = track.n, off = laneOffset(lane), v = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    // Kopfüber hält gerade das Tempo die Haftung, dort also nie bremsen.
    if (track.kind[i] === KIND.loop) { v[i] = 90; continue; }
    let lo = 4, hi = 90;
    for (let k = 0; k < 18; k++) {
      const m = (lo + hi) / 2;
      if (forces(track, i * track.ds, off, m, 0.6, art.haftung).load < limit) lo = m; else hi = m;
    }
    v[i] = lo;
  }
  for (let pass = 0; pass < 2; pass++) for (let i = n - 1; i >= 0; i--) {
    const nx = v[(i + 1) % n];
    v[i] = Math.min(v[i], Math.sqrt(nx * nx + 2 * D.brakeDecel * art.bremse * 0.75 * track.ds));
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
    this.profiles = Array.from({ length: TRACK.lanes }, (_, l) => speedProfile(sim.track, l, limit, sim.art[i]));
  }
  drive(): CarInput {
    const c = this.sim.cars[this.i], t = this.sim.track, o = this.out;
    o.lane = 0;
    if (c.mode === MODE.crash) { o.throttle = 0; o.brake = 0; return o; }
    const want = this.profiles[c.lane][t.index(c.s + c.v * 0.06)];
    const e = want - c.v;
    o.throttle = e > 0.5 ? 1 : e > -0.6 ? 0.45 : 0;
    o.brake = e < -2.5 ? 1 : 0;
    const weg = this.changeLanes ? this.gefahr() : null;
    if (weg === 'bremsen') { o.throttle = 0; o.brake = 1; }
    else if (weg) { if (this.cool < 40) { o.lane = weg; this.cool = 60; } }
    else if (this.changeLanes && --this.cool <= 0) {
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
  /** Liegt voraus gleich etwas auf der eigenen Spur? Dann ausweichen, notfalls bremsen. */
  private gefahr(): -1 | 1 | 'bremsen' | null {
    const g = this.sim.track.def.gefahren; if (!g || this.sim.uhr < 0) return null;
    const { sim, i } = this, c = sim.cars[i], L = sim.track.length, s = sim.track.wrap(c.s);
    if (this.cool > 0) this.cool--;
    for (let k = 0; k < g.length; k++) {
      const d = (g[k].at * L - s + L) % L; if (d > 70 || d < 4) continue;
      const z = gefahrAt(g[k], k, sim.uhr), da = d / Math.max(8, c.v);
      if (z.phase === 'ruhe' || !(z.spuren & (1 << c.lane)) || (z.phase === 'warnt' && da < (1 - z.u) * WARNUNG - 0.15)) continue;
      for (const dir of [1, -1] as const) { const l = c.lane + dir; if (l >= 0 && l < TRACK.lanes && !(z.spuren & (1 << l)) && sim.track.laneChangeAt(c.s) && sim.laneFree(i, l)) return dir; }
      if (d < c.v * c.v / (2 * D.brakeDecel) + 10) return 'bremsen';
    }
    return null;
  }
}

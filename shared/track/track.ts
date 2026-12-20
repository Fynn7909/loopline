import { DRIVE, TRACK } from '../config.ts';
import { KIND, type Piece, type TrackDef } from './pieces.ts';

const DEG = Math.PI / 180;
const smooth = (u: number) => { const x = u < 0 ? 0 : u > 1 ? 1 : u; return x * x * x * (x * (x * 6 - 15) + 10); };

interface Raw { x: number[]; y: number[]; z: number[]; ux: number[]; uy: number[]; uz: number[]; lift: number[]; bank: number[]; kind: number[]; piece: number[]; lc: number[] }

/** Bereich, in dem man nicht aufgestellt wird (Looping, Sprung). `respawn` liegt mit Anlauf davor. */
export interface Zone { kind: 'loop' | 'jump'; start: number; end: number; gapStart: number; gapEnd: number; respawn: number }

export interface Frame {
  px: number; py: number; pz: number;
  tx: number; ty: number; tz: number;
  ux: number; uy: number; uz: number;
  rx: number; ry: number; rz: number;
  /** Krümmung entlang rechts und oben. */
  kr: number; ku: number;
}
export const newFrame = (): Frame => ({ px: 0, py: 0, pz: 0, tx: 1, ty: 0, tz: 0, ux: 0, uy: 1, uz: 0, rx: 0, ry: 0, rz: 1, kr: 0, ku: 0 });

const STEP = 0.2;

function trace(def: TrackDef, flexLen: number[]): { raw: Raw; end: [number, number, number, number] } {
  const raw: Raw = { x: [], y: [], z: [], ux: [], uy: [], uz: [], lift: [], bank: [], kind: [], piece: [], lc: [] };
  let [x, y, z] = def.origin;
  let yaw = def.heading * DEG;
  let fi = 0;
  const push = (px: number, py: number, pz: number, ux: number, uy: number, uz: number, bank: number, kind: number, piece: number, lc: boolean) => {
    const lift = Math.abs(Math.sin(bank)) * TRACK.halfWidth;
    raw.x.push(px); raw.y.push(py + lift); raw.lift.push(lift); raw.z.push(pz);
    raw.ux.push(ux); raw.uy.push(uy); raw.uz.push(uz);
    raw.bank.push(bank); raw.kind.push(kind); raw.piece.push(piece); raw.lc.push(lc ? 1 : 0);
  };

  def.pieces.forEach((p: Piece, pi) => {
    if (p.t === 'straight') {
      const len = p.flex ? p.len + flexLen[fi++] : p.len;
      const n = Math.max(1, Math.round(Math.abs(len) / STEP));
      const c = Math.cos(yaw), s = Math.sin(yaw);
      for (let i = 0; i < n; i++) {
        const u = i / n;
        push(x + c * len * u, y + (p.rise ?? 0) * smooth(u), z + s * len * u, 0, 1, 0, 0, KIND.road, pi, true);
      }
      x += c * len; z += s * len; y += p.rise ?? 0;
    } else if (p.t === 'curve') {
      const ang = p.angle * DEG;
      const e = p.ease ?? 0.22;
      const len = Math.abs(ang) * p.r / (1 - e);
      const n = Math.max(2, Math.round(len / STEP));
      const h = len / n;
      const sign = Math.sign(ang);
      const ramp = (u: number) => Math.min(smooth(u / e), smooth((1 - u) / e));
      let total = 0;
      for (let i = 0; i < n; i++) total += ramp((i + 0.5) / n) * h;
      const kmax = Math.abs(ang) / total;
      const y0 = y;
      for (let i = 0; i < n; i++) {
        const u = i / n;
        push(x, y0 + (p.rise ?? 0) * smooth(u), z, 0, 1, 0, sign * (p.bank ?? 0) * DEG * ramp(u), KIND.road, pi, 1 / p.r <= DRIVE.laneMaxCurvature);
        const dy = sign * kmax * ramp((i + 0.5) / n) * h;
        const mid = yaw + dy / 2;
        x += Math.cos(mid) * h; z += Math.sin(mid) * h;
        yaw += dy;
      }
      y = y0 + (p.rise ?? 0);
    } else if (p.t === 'loop' && p.vor) {
      // Korkenzieher: Die Bahn wickelt sich einmal um eine gerade Achse, die `r` über der Fahrbahn liegt.
      const n = Math.round(Math.hypot(p.vor, 2 * Math.PI * p.r) / STEP), c = Math.cos(yaw), s = Math.sin(yaw);
      for (let i = 0; i < n; i++) {
        const u = i / n, a = 2 * Math.PI * smooth(u), fw = p.vor * u, q = p.r * Math.sin(a) + p.shift * smooth(u), uq = -Math.sin(a);
        push(x + c * fw - s * q, y + p.r * (1 - Math.cos(a)), z + s * fw + c * q, -s * uq, Math.cos(a), c * uq, 0, KIND.loop, pi, false);
      }
      x += c * p.vor - s * p.shift; z += s * p.vor + c * p.shift;
    } else if (p.t === 'loop') {
      const len = 2 * Math.PI * p.r;
      const n = Math.round(len / STEP);
      const h = len / n;
      const c = Math.cos(yaw), s = Math.sin(yaw);
      const T = 0.4; // Tropfenform: oben enger, unten weiter
      const phi = (u: number) => 2 * Math.PI * u - T * Math.sin(2 * Math.PI * u);
      let fx = 0, fy = 0;
      for (let i = 0; i < n; i++) {
        const u = i / n, a = phi(u), sh = p.shift * smooth(u);
        push(x + c * fx - s * sh, y + fy, z + s * fx + c * sh, -c * Math.sin(a), Math.cos(a), -s * Math.sin(a), 0, KIND.loop, pi, false);
        const m = phi((i + 0.5) / n);
        fx += Math.cos(m) * h; fy += Math.sin(m) * h;
      }
      x += c * fx - s * p.shift; z += s * fx + c * p.shift;
    } else {
      const c = Math.cos(yaw), s = Math.sin(yaw);
      const drop = p.drop ?? 0;
      const slope = p.height * 2 / p.up;      // Steigung an der Kante (Parabel)
      const line = (len: number, kind: number, yf: (u: number) => number) => {
        const n = Math.max(1, Math.round(len / STEP));
        for (let i = 0; i < n; i++) { const u = i / n; push(x + c * len * u, yf(u), z + s * len * u, 0, 1, 0, 0, kind, pi, false); }
        x += c * len; z += s * len;
      };
      const base = y, lip = y + p.height, land = lip - drop;
      line(p.up, KIND.ramp, u => base + p.height * u * u);
      const b = slope * p.gap, a = -drop - b;
      line(p.gap, KIND.gap, u => lip + b * u + a * u * u);
      // Landung: Anfangsgefälle passt zur Flugbahn, unten läuft sie flach aus.
      const g0 = (b + 2 * a) / p.gap * p.down, H = base - land;
      line(p.down, KIND.landing, u => land + g0 * u + (3 * H - 2 * g0) * u * u + (g0 - 2 * H) * u * u * u);
      y = base;
    }
  });
  return { raw, end: [x, y, z, yaw] };
}

export class Track {
  readonly def: TrackDef;
  readonly n: number;
  readonly ds: number;
  readonly length: number;
  readonly p: Float64Array; readonly tan: Float64Array; readonly up: Float64Array; readonly rgt: Float64Array;
  readonly kr: Float64Array; readonly ku: Float64Array;
  readonly kind: Uint8Array; readonly piece: Uint16Array; readonly laneChange: Uint8Array;
  readonly zones: Zone[] = [];
  readonly flexLengths: number[];

  constructor(def: TrackDef) {
    this.def = def;
    // Die beiden flexiblen Geraden so lösen, dass sich die Runde exakt schließt.
    const flexN = def.pieces.filter(p => p.t === 'straight' && p.flex).length;
    if (flexN !== 2) throw new Error(`${def.id}: genau zwei flexible Geraden nötig, gefunden: ${flexN}`);
    const e0 = trace(def, [0, 0]).end, ea = trace(def, [10, 0]).end, eb = trace(def, [0, 10]).end;
    const turn = (e0[3] / DEG - def.heading) / 360;
    if (Math.abs(turn - Math.round(turn)) > 1e-4) throw new Error(`${def.id}: Kurven ergeben keine volle Runde (${turn * 360}°)`);
    if (Math.abs(e0[1] - def.origin[1]) > 1e-6) throw new Error(`${def.id}: Höhe geht nicht auf (${e0[1] - def.origin[1]})`);
    const ax = (ea[0] - e0[0]) / 10, az = (ea[2] - e0[2]) / 10, bx = (eb[0] - e0[0]) / 10, bz = (eb[2] - e0[2]) / 10;
    const dx = def.origin[0] - e0[0], dz = def.origin[2] - e0[2], det = ax * bz - az * bx;
    if (Math.abs(det) < 1e-3) throw new Error(`${def.id}: flexible Geraden sind parallel`);
    const fl = [(dx * bz - dz * bx) / det, (ax * dz - az * dx) / det];
    this.flexLengths = fl;
    const { raw } = trace(def, fl);
    const m = raw.x.length;

    // Gleichmäßig nach Bogenlänge abtasten, Anfang an die Startlinie legen.
    const cum = new Float64Array(m + 1);
    for (let i = 0; i < m; i++) {
      const j = (i + 1) % m;
      cum[i + 1] = cum[i] + Math.hypot(raw.x[j] - raw.x[i], raw.y[j] - raw.y[i], raw.z[j] - raw.z[i]);
    }
    const L = cum[m];
    const n = this.n = Math.round(L / TRACK.ds);
    this.length = L; this.ds = L / n;
    this.p = new Float64Array(n * 3); this.tan = new Float64Array(n * 3); this.up = new Float64Array(n * 3); this.rgt = new Float64Array(n * 3);
    this.kr = new Float64Array(n); this.ku = new Float64Array(n);
    this.kind = new Uint8Array(n); this.piece = new Uint16Array(n); this.laneChange = new Uint8Array(n);
    const bank = new Float64Array(n), lift = new Float64Array(n), flat = new Float64Array(n * 3), ru = new Float64Array(n * 3);
    const start = def.startAt;
    let k = 0;
    for (let i = 0; i < n; i++) {
      const d = (start + i * this.ds) % L;
      if (d < cum[k]) k = 0;
      while (k < m - 1 && cum[k + 1] <= d) k++;
      const j = (k + 1) % m, f = (d - cum[k]) / Math.max(1e-9, cum[k + 1] - cum[k]);
      const mix = (a: number[]) => a[k] + (a[j] - a[k]) * f;
      this.p[i * 3] = mix(raw.x); this.p[i * 3 + 1] = mix(raw.y); this.p[i * 3 + 2] = mix(raw.z);
      ru[i * 3] = mix(raw.ux); ru[i * 3 + 1] = mix(raw.uy); ru[i * 3 + 2] = mix(raw.uz);
      bank[i] = mix(raw.bank); lift[i] = mix(raw.lift);
      this.kind[i] = raw.kind[k]; this.piece[i] = raw.piece[k]; this.laneChange[i] = raw.lc[k];
    }
    const w = (i: number) => ((i % n) + n) % n;
    for (let i = 0; i < n; i++) {
      const a = w(i - 2) * 3, b = w(i + 2) * 3;
      let tx = this.p[b] - this.p[a], ty = this.p[b + 1] - this.p[a + 1], tz = this.p[b + 2] - this.p[a + 2];
      const tl = Math.hypot(tx, ty, tz); tx /= tl; ty /= tl; tz /= tl;
      let ux = ru[i * 3], uy = ru[i * 3 + 1], uz = ru[i * 3 + 2];
      const d = ux * tx + uy * ty + uz * tz;
      ux -= d * tx; uy -= d * ty; uz -= d * tz;
      const ul = Math.hypot(ux, uy, uz); ux /= ul; uy /= ul; uz /= ul;
      const rx = ty * uz - tz * uy, ry = tz * ux - tx * uz, rz = tx * uy - ty * ux;
      const cb = Math.cos(bank[i]), sb = Math.sin(bank[i]);
      const o = i * 3;
      this.tan[o] = tx; this.tan[o + 1] = ty; this.tan[o + 2] = tz;
      this.up[o] = ux * cb + rx * sb; this.up[o + 1] = uy * cb + ry * sb; this.up[o + 2] = uz * cb + rz * sb;
      this.rgt[o] = rx * cb - ux * sb; this.rgt[o + 1] = ry * cb - uy * sb; this.rgt[o + 2] = rz * cb - uz * sb;
    }
    // Krümmung ohne die Anhebung durch Überhöhung, sonst wirkt der Kurveneingang wie eine Bodenwelle.
    for (let i = 0; i < n; i++) {
      const a = w(i - 2), b = w(i + 2);
      const x = this.p[b * 3] - this.p[a * 3], y = this.p[b * 3 + 1] - lift[b] - this.p[a * 3 + 1] + lift[a], z = this.p[b * 3 + 2] - this.p[a * 3 + 2], l = Math.hypot(x, y, z);
      flat[i * 3] = x / l; flat[i * 3 + 1] = y / l; flat[i * 3 + 2] = z / l;
    }
    const W = Math.max(1, Math.round(2.5 / this.ds));
    for (let i = 0; i < n; i++) {
      const a = w(i - W) * 3, b = w(i + W) * 3, o = i * 3, q = 1 / (2 * W * this.ds);
      const kx = (flat[b] - flat[a]) * q, ky = (flat[b + 1] - flat[a + 1]) * q, kz = (flat[b + 2] - flat[a + 2]) * q;
      this.kr[i] = kx * this.rgt[o] + ky * this.rgt[o + 1] + kz * this.rgt[o + 2];
      this.ku[i] = kx * this.up[o] + ky * this.up[o + 1] + kz * this.up[o + 2];
    }
    this.findZones();
  }

  private findZones(): void {
    const n = this.n, special = (i: number) => this.kind[i] !== KIND.road;
    for (let i = 0; i < n; i++) {
      if (!special(i) || special((i + n - 1) % n)) continue;
      let j = i, gs = -1, ge = -1, top = -1e9;
      while (special(j % n) && j < i + n) {
        if (this.kind[j % n] === KIND.gap) { if (gs < 0) gs = j; ge = j + 1; }
        top = Math.max(top, this.p[(j % n) * 3 + 1]);
        j++;
      }
      const isLoop = this.kind[i] === KIND.loop;
      const climb = top - this.p[i * 3 + 1];
      // Anlauf aus dem Stand: Energie für die Höhe plus Reserve.
      const g = DRIVE.gravity;
      const need = isLoop ? Math.sqrt(2 * g * climb + g * climb * 0.4) * 1.1 : 46;
      const run = need * need / (2 * DRIVE.engineAccel * 0.62) + 8;
      this.zones.push({ kind: isLoop ? 'loop' : 'jump', start: i * this.ds, end: j * this.ds, gapStart: gs * this.ds, gapEnd: ge * this.ds, respawn: i * this.ds - run });
      for (let q = Math.floor(i - 12 / this.ds); q < i; q++) this.laneChange[(q + n) % n] = 0;
    }
    // Liegt der Aufstellpunkt noch in einem Looping oder Sprung davor, geht es vor diesem los.
    const L = this.length;
    for (let mal = 0; mal < this.zones.length; mal++) for (const z of this.zones) for (const v of this.zones) {
      if (v === z) continue;
      for (const k of [0, L]) if (z.respawn > v.start - k - 1 && z.respawn < v.end - k + 1) z.respawn = v.respawn - k;
    }
  }

  wrap(s: number): number { const L = this.length; return ((s % L) + L) % L; }
  index(s: number): number { return Math.floor(this.wrap(s) / this.ds) % this.n; }
  kindAt(s: number): number { return this.kind[this.index(s)]; }
  laneChangeAt(s: number): boolean { return this.laneChange[this.index(s)] === 1; }

  frame(s: number, o: Frame): Frame {
    const f = this.wrap(s) / this.ds, i0 = Math.floor(f), t = f - i0;
    const i = i0 % this.n, j = (i + 1) % this.n, a = i * 3, b = j * 3, q = 1 - t;
    const { p, tan, up, rgt } = this;
    o.px = p[a] * q + p[b] * t; o.py = p[a + 1] * q + p[b + 1] * t; o.pz = p[a + 2] * q + p[b + 2] * t;
    o.tx = tan[a] * q + tan[b] * t; o.ty = tan[a + 1] * q + tan[b + 1] * t; o.tz = tan[a + 2] * q + tan[b + 2] * t;
    o.ux = up[a] * q + up[b] * t; o.uy = up[a + 1] * q + up[b + 1] * t; o.uz = up[a + 2] * q + up[b + 2] * t;
    o.rx = rgt[a] * q + rgt[b] * t; o.ry = rgt[a + 1] * q + rgt[b + 1] * t; o.rz = rgt[a + 2] * q + rgt[b + 2] * t;
    o.kr = this.kr[i] * q + this.kr[j] * t; o.ku = this.ku[i] * q + this.ku[j] * t;
    return o;
  }

  /** Wo ein Auto nach einem Abflug bei `s` wieder steht (mit Anlauf vor Looping und Sprung). */
  respawnPoint(s: number): number {
    const L = this.length, base = Math.floor(s / L) * L, w = s - base;
    for (const z of this.zones) {
      for (const k of [0, L]) if (w + k >= z.respawn && w + k < z.end) return base - k + z.respawn;
    }
    return s;
  }
}

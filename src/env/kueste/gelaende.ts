import * as THREE from 'three';
import type { Track } from '../../../shared/track/track.ts';
import { KIND } from '../../../shared/track/pieces.ts';

/**
 * Gelände des Küstenrings. Grundform: Höhen der Bahn und ein paar feste Punkte, weich verbunden, dazu Felsrücken, Hügel und Rauschen.
 * Danach zwingt die Bahn das Gelände in Dämme und Einschnitte. Das Gitter ist in der Mitte fein und wird nach außen gröber.
 */
export type Stufe = 0 | 1 | 2;
export const klemm = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const sanft = (a: number, b: number, x: number) => { const t = klemm((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const streu = (i: number, j: number) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Glattes Rauschen −1…1. */
export function rausch(x: number, z: number): number { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return mix(mix(streu(i, j), streu(i + 1, j), a), mix(streu(i, j + 1), streu(i + 1, j + 1), a), b) * 2 - 1; }
export const fraktal = (x: number, z: number, n = 4) => { let s = 0, a = 0.5; for (let k = 0; k < n; k++) { s += a * rausch(x, z); const t = x * 1.6 - z * 1.2 + 17.3; z = x * 1.2 + z * 1.6 - 5.7; x = t; a *= 0.5; } return s; };

/** Küstenlinie im Uhrzeigersinn, Land liegt rechts davon innen. */
const KUESTE: [number, number][] = [
  [2100, -2500], [1350, -1700], [900, -1150], [640, -760], [500, -520], [415, -380], [380, -285], [392, -205], [436, -150], [474, -100], [476, -52], [458, -12], [446, 22], [430, 52], [429, 84], [440, 118], [439, 150], [432, 180], [414, 207], [397, 226], [379, 243], [361, 260], [350, 276], [345, 294], [344, 316], [339, 345], [323, 375], [298, 397], [266, 409], [230, 411], [195, 408], [160, 411], [126, 410], [100, 407], [72, 396], [50, 384], [22, 374], [-30, 360], [-100, 356], [-190, 372], [-300, 410], [-430, 478], [-700, 590], [-1300, 760], [-2700, 1000],
];
/** Feste Höhen abseits der Bahn: x, z, Höhe. */
const PUNKTE: [number, number, number][] = [
  [150, 100, 11.5], [210, 60, 11.5], [20, 80, 12], [-60, 70, 12], [20, 150, 13], [260, 120, 12], [-100, 130, 14], [150, 60, 11.5], [100, 150, 12], [200, 160, 13],
  [420, 0, 12], [440, -75, 14], [330, -60, 13], [330, -150, 22], [380, -160, 16], [250, -90, 17], [180, -45, 12.5], [200, -190, 40], [170, -120, 31], [240, -330, 58], [80, -420, 62], [-150, -430, 52], [-330, -300, 60], [-390, -110, 44], [-330, 60, 26],
  [0, -170, 36], [-90, -190, 25], [-40, -100, 24], [40, -90, 25], [-130, -70, 15], [-60, -55, 13], [20, -250, 27], [-150, -170, 24], [-250, 180, 18], [-60, 250, 24], [-200, 280, 12],
  [-700, -300, 75], [-600, 250, 34], [-300, -800, 85], [500, -900, 60], [-1500, 0, 120], [0, -1800, 130], [1200, -2200, 70], [-2400, -2000, 190], [-1600, -1500, 160], [-1600, 500, 60],
];
/** Ebene Plätze: Mitte, halbe Breite, Höhe, Böschung beginnt danach. */
export interface Platz { x: number; z: number; w: number; d: number; y: number }
export const PLAETZE = {
  boxen: { x: -78, z: 40, w: 92, d: 27, y: 11.9 }, podium: { x: 428, z: 4, w: 15, d: 15, y: 12 }, turm: { x: 452, z: -74, w: 11, d: 11, y: 14.5 }, tribuene: { x: -42, z: -25, w: 92, d: 11, y: 11.9 },
} satisfies Record<string, Platz>;
/** Tunnel: gerade Röhre entlang z. `halb` = halbe Öffnung im Gelände. */
export const TUNNEL = { x: 71.7, z0: 206, z1: 318, halb: 10.6, hoch: 12.6 };
/** Brücke bis vor den Looping und Stück danach (Streckenmeter). */
export const BRUECKE = { von: 1226, bis: 1624 };
/** Korkenzieher auf der Startgeraden: Der Boden bleibt darunter frei. */
export const KORKEN = { von: 188, bis: 300 };

interface Probe { x: number; y: number; z: number; tx: number; tz: number; rx: number; rz: number; c: number; ry: number; frei: boolean; i: number }
interface Segment { x: number; z: number; tx: number; tz: number; l: number }

export class Gelaende {
  readonly xs: Float64Array; readonly zs: Float64Array; readonly h: Float32Array; readonly nor: Float32Array; readonly sd: Float32Array;
  readonly track: Track; readonly s: Stufe; readonly kueste: Segment[] = []; private grob: Segment[] = [];
  private felder = new Map<number, Probe[]>(); private stuetz: number[] = []; private xi: Uint16Array; private zi: Uint16Array; private x0: number; private z0: number;
  private tunnelY: Float64Array;

  constructor(track: Track, s: Stufe) {
    this.track = track; this.s = s;
    const roh = new THREE.CatmullRomCurve3(KUESTE.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'), L = roh.getLength(); roh.arcLengthDivisions = 1200;
    const pts: THREE.Vector3[] = []; for (let u = 0; u <= 1; ) { const p = roh.getPoint(u); pts.push(p); const nah = Math.max(1, (Math.hypot(p.x - 150, p.z - 50) - 450) / 60), n = 3 * nah; u += n / L * (nah > 1 ? 0.35 : 0.16); }
    const gl: THREE.Vector3[] = [pts[0]]; for (const p of pts) if (p.distanceTo(gl[gl.length - 1]) > Math.max(3.2, (Math.hypot(p.x - 150, p.z - 50) - 450) / 25)) gl.push(p);
    for (let i = 0; i < gl.length - 1; i++) { const a = gl[i], b = gl[i + 1], l = a.distanceTo(b); this.kueste.push({ x: a.x, z: a.z, tx: (b.x - a.x) / l, tz: (b.z - a.z) / l, l }); }
    for (let i = 0; i < gl.length - 1; i += 9) { const a = gl[i], b = gl[Math.min(gl.length - 1, i + 9)], l = a.distanceTo(b); this.grob.push({ x: a.x, z: a.z, tx: (b.x - a.x) / l, tz: (b.z - a.z) / l, l }); }

    // Stützpunkte der Bahn, einmal je Meter, nach Feldern sortiert
    const n = track.n, step = Math.round(1 / track.ds);
    for (let i = 0; i < n; i += step) {
      const a = i * 3, sM = i * track.ds, imTunnel = track.p[a + 2] > TUNNEL.z0 - 0.3 && track.p[a + 2] < TUNNEL.z1 + 0.3 && Math.abs(track.p[a] - TUNNEL.x) < 3 && sM > 1078 && sM < 1233; if (imTunnel) continue;
      const frei = sM > BRUECKE.von && sM < BRUECKE.bis || sM > KORKEN.von && sM < KORKEN.bis; if (frei && (track.up[a + 1] < 0.3 || track.p[a + 1] > 48)) continue;
      const q = Math.hypot(track.rgt[a], track.rgt[a + 2]), t = Math.hypot(track.tan[a], track.tan[a + 2]);
      const p: Probe = { x: track.p[a], y: track.p[a + 1], z: track.p[a + 2], tx: track.tan[a] / t, tz: track.tan[a + 2] / t, rx: track.rgt[a] / q, rz: track.rgt[a + 2] / q, c: q, ry: track.rgt[a + 1], frei, i };
      const k = this.key(p.x, p.z), f = this.felder.get(k); if (f) f.push(p); else this.felder.set(k, [p]);
      if (i % (step * 18) === 0 && !frei) this.stuetz.push(p.x, p.z, p.y - Math.abs(p.ry) * 7 * 0.6 - 0.6, 1);
    }
    for (const [x, z, y] of PUNKTE) this.stuetz.push(x, z, y, 1.6);
    this.tunnelY = new Float64Array(Math.ceil(TUNNEL.z1 - TUNNEL.z0) + 3); for (let i = track.index(1068); i < track.index(1248); i++) { const k = Math.round(track.p[i * 3 + 2] - TUNNEL.z0) + 1; if (k >= 0 && k < this.tunnelY.length) this.tunnelY[k] = track.p[i * 3 + 1]; }

    // Gitterlinien: innen gleichmäßig, außen wachsend, dazu feste Linien an Geraden und Tunnel
    const weite = [10, 6.4, 4][s], linien = (a: number, b: number, bisA: number, bisB: number, fest: number[]) => {
      const l: number[] = []; for (let x = a; x <= b; x += weite) l.push(x); let d = weite * 1.35, x = a; while (x > bisA) { x -= d; d *= [1.55, 1.36, 1.26][s]; l.push(x); } d = weite * 1.35; x = l[Math.floor((b - a) / weite)]; while (x < bisB) { x += d; d *= [1.55, 1.36, 1.26][s]; l.push(x); }
      return Float64Array.from([...l.filter(q => fest.every(w => Math.abs(q - w) > weite * 0.42)), ...fest].sort((p, q) => p - q));
    };
    const T = TUNNEL;
    this.xs = linien(-290, 486, -2650, 2100, [T.x - T.halb - 1.9, T.x - T.halb, T.x + T.halb, T.x + T.halb + 1.9, 85.4, 110]);
    this.zs = linien(-390, 428, -2650, 1000, [-19.5, -12.3, -7.4, 7.4, 12.3, 370.8, 396, T.z0 - 0.5, T.z0, T.z1, T.z1 + 0.5]);
    const W = this.xs.length, H = this.zs.length; this.h = new Float32Array(W * H); this.sd = new Float32Array(W * H); this.nor = new Float32Array(W * H * 3);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = this.xs[i], z = this.zs[j], d = this.kuestenabstand(x, z); this.sd[j * W + i] = d; this.h[j * W + i] = this.form(x, z, d); }
    // Nachschlagetabelle: ganzzahliger Ort → Gitterspalte
    const tab = (a: Float64Array) => { const n = Math.ceil(a[a.length - 1] - a[0]) + 2, t = new Uint16Array(n); for (let i = 0, k = 0; i < n; i++) { while (k < a.length - 2 && a[k + 1] <= a[0] + i) k++; t[i] = k; } return t; };
    this.xi = tab(this.xs); this.zi = tab(this.zs); this.x0 = this.xs[0]; this.z0 = this.zs[0];
    this.druecken(); this.normalen();
  }
  private key(x: number, z: number): number { return (Math.floor(x / 16) + 512) * 1024 + Math.floor(z / 16) + 512; }

  /** Abstand zur Küste: positiv an Land. */
  kuestenabstand(x: number, z: number): number {
    const such = (l: Segment[], nahe: number, um: number): [number, number] => {
      let best = 1e18, vz = 1, idx = 0; const a = um < 0 ? 0 : Math.max(0, um - 14), b = um < 0 ? l.length : Math.min(l.length, um + 24);
      for (let i = a; i < b; i++) { const s = l[i], dx = x - s.x, dz = z - s.z, t = klemm(dx * s.tx + dz * s.tz, 0, s.l), ex = dx - s.tx * t, ez = dz - s.tz * t, d = ex * ex + ez * ez; if (d < best - 1e-9) { best = d; idx = i; vz = s.tx * dz - s.tz * dx >= 0 ? 1 : -1; } }
      return [Math.sqrt(best) * vz, idx + nahe * 0];
    };
    const [d, i] = such(this.grob, 0, -1); return Math.abs(d) > 170 ? d : such(this.kueste, 0, i * 9)[0];
  }
  /** 1 = Strand statt Klippe. */
  strand(x: number, z: number): number { return sanft(46, 6, x) * sanft(250, 320, z); }

  /** Natürliche Höhe ohne Bahn und Küstenkante. */
  private natur(x: number, z: number): number {
    const q = this.stuetz; let s = 0, g = 0; for (let k = 0; k < q.length; k += 4) { const a = q[k] - x, b = q[k + 1] - z, d = a * a + b * b + 700, w = q[k + 3] / (d * Math.sqrt(d)); s += w * q[k + 2]; g += w; }
    let h = s / g; const fern = Math.hypot(x - 80, z + 20), f = sanft(330, 1500, fern);
    h += f * (1 - Math.abs(fraktal(x / 620 + 3, z / 620, 5)) * 2.4) * 150 * sanft(700, -600, x * 0.8 + z * 0.35);
    h += fraktal(x / 85, z / 85, 4) * mix(3.5, 9, sanft(200, 480, fern)) * this.ruhe(x, z) + fraktal(x / 21, z / 21, 3) * 1.1 * this.ruhe(x, z);
    // Felsrücken mit dem Tunnel: steile Flanken, unruhige Oberkante
    const wx = x + fraktal(x / 60 + 31, z / 60, 3) * 60 * sanft(20, 70, Math.abs(x - 72)), dz = Math.abs(z + fraktal(x / 52 + 11, z / 52 + 4, 3) * 34 * sanft(20, 60, Math.abs(x - 72)) - 262), kopf = sanft(-200, 10, wx) * sanft(315, 150, wx); if (kopf > 0 && dz < 130) {
      const zack = fraktal(x / 34 + 9, z / 34, 4), oben = 49 + zack * 11 + 4 * Math.exp(-(((x - 72) / 60) ** 2)), flanke = sanft(98 + zack * 16, 57, dz); h = mix(h, Math.max(h, mix(20, oben, kopf)), flanke * sanft(0, 0.12, kopf));
    }
    return h;
  }
  private ruhe(x: number, z: number): number { return sanft(150, 260, Math.hypot(x * 0.5 - 60, z - 60)) * 0.75 + 0.25; }

  form(x: number, z: number, sd: number): number {
    let h = this.natur(x, z); const strand = this.strand(x, z), tu = TUNNEL, imT = z >= tu.z0 - 0.01 && z <= tu.z1 + 0.01 && Math.abs(x - tu.x) < 40;
    if (strand > 0) { const d = sd + fraktal(x / 30, z / 30, 3) * 8, duene = Math.max(0, fraktal(x / 26 + 5, z / 17, 3)) * 7 * sanft(25, 60, d), u = Math.min(h, -0.6 + d * 0.052 + duene + Math.max(0, d - 70) * 0.28); h = mix(h, u, strand); }
    // Bahn: Dämme und Einschnitte
    let lo = -1e9, hi = 1e9; const gx = Math.floor(x / 16), gz = Math.floor(z / 16);
    for (let a = gx - 3; a <= gx + 3; a++) for (let b = gz - 3; b <= gz + 3; b++) {
      const f = this.felder.get((a + 512) * 1024 + b + 512); if (!f) continue;
      for (const p of f) {
        const dx = x - p.x, dz = z - p.z; if (Math.abs(dx * p.tx + dz * p.tz) > 1.25) continue; if (imT && Math.abs(p.x - tu.x) < 4 && (p.z > tu.z1 || p.z < tu.z0)) continue;
        const lat = dx * p.rx + dz * p.rz, hw = 7.28 * p.c, sg = Math.sign(lat), e = Math.abs(lat) - hw;
        if (p.frei) { if (e < 5) hi = Math.min(hi, p.y - 2.6 - Math.abs(p.ry) * 7 - Math.min(9, Math.max(0, (p.i * this.track.ds - BRUECKE.von) * 0.9)) * (p.i * this.track.ds < 1418 ? 1 : 0)); continue; }
        if (e <= 0) { const y = p.y + lat / p.c * p.ry - 0.7; lo = Math.max(lo, y); hi = Math.min(hi, y); continue; }
        const y = p.y + sg * p.ry * 7.28 - 0.62 - Math.min(e, 5) * 0.06, w = Math.max(0, e - 5.2), steil = p.x < 110 && p.x > 40 && p.z > 316 ? 2.1 : 0.8;
        lo = Math.max(lo, y - w * 0.72); hi = Math.min(hi, y + w * steil);
      }
    }
    h = Math.min(Math.max(h, lo), hi);
    if (imT && Math.abs(x - tu.x) < 19) h = Math.max(h, this.tunnelHoehe(z) + tu.hoch + 4.5);
    for (const p of Object.values(PLAETZE)) { const e = Math.max(Math.abs(x - p.x) - p.w, Math.abs(z - p.z) - p.d, 0); if (e < 30) h = klemm(h, p.y - Math.max(0, e - 1) * 0.6, p.y + Math.max(0, e - 1) * 0.6); }
    // Küste: Klippenkante, dahinter Meeresboden
    if (sd < 9) { const k = sanft(0.5, 7.5, sd), tief = -9 + 2 * fraktal(x / 40, z / 40, 2); h = mix(mix(tief, h, k), Math.max(-9, Math.min(h, -0.6 + sd * 0.052)), strand); }
    return h;
  }
  /** Senkt das Gitter dort, wo eine Dreiecksfläche in Bahn oder Bankett ragen würde. */
  private druecken(): void {
    const { track: t } = this;
    for (let runde = 0; runde < 4; runde++) for (let i = 0; i < t.n; i += 2) {
      const a = i * 3; if (t.up[a + 1] < 0.3) continue; for (let l = -9; l <= 9; l += 1.5) {
        const x = t.p[a] + t.rgt[a] * l, z = t.p[a + 2] + t.rgt[a + 2] * l; if (z > TUNNEL.z0 - 0.6 && z < TUNNEL.z1 + 0.6 && Math.abs(x - TUNNEL.x) < TUNNEL.halb) continue;
        const zu = this.hoehe(x, z) - (t.p[a + 1] + t.rgt[a + 1] * l - 0.5); if (zu > 0) this.ecken(x, z, zu);
      }
    }
  }
  private ecken(x: number, z: number, um: number): void { const i = this.spalte(x), j = this.zeile(z), W = this.xs.length; for (const k of [j * W + i, j * W + i + 1, j * W + W + i, j * W + W + i + 1]) this.h[k] -= um; }
  private spalte(x: number): number { let i = this.xi[klemm(Math.floor(x - this.x0), 0, this.xi.length - 1)]; while (i < this.xs.length - 2 && this.xs[i + 1] <= x) i++; return i; }
  private zeile(z: number): number { let i = this.zi[klemm(Math.floor(z - this.z0), 0, this.zi.length - 1)]; while (i < this.zs.length - 2 && this.zs[i + 1] <= z) i++; return i; }
  /** Höhe der Dreiecksfläche, genau wie gezeichnet. */
  hoehe(x: number, z: number): number {
    const i = this.spalte(x), j = this.zeile(z), W = this.xs.length, h = this.h, u = klemm((x - this.xs[i]) / (this.xs[i + 1] - this.xs[i])), v = klemm((z - this.zs[j]) / (this.zs[j + 1] - this.zs[j])), k = j * W + i;
    return u + v <= 1 ? h[k] + (h[k + 1] - h[k]) * u + (h[k + W] - h[k]) * v : h[k + W + 1] + (h[k + W] - h[k + W + 1]) * (1 - u) + (h[k + 1] - h[k + W + 1]) * (1 - v);
  }
  tunnelHoehe(z: number): number { const f = klemm(z - TUNNEL.z0 + 1, 0, this.tunnelY.length - 1.001), i = Math.floor(f); return mix(this.tunnelY[i], this.tunnelY[i + 1], f - i); }
  imTunnel(x: number, z: number): boolean { return Math.abs(x - TUNNEL.x) < TUNNEL.halb && z > TUNNEL.z0 - 0.5 && z < TUNNEL.z1 + 0.5; }
  /** Neigung: y-Anteil der Normale. */
  flach(x: number, z: number): number { const i = this.spalte(x), j = this.zeile(z); return this.nor[(j * this.xs.length + i) * 3 + 1]; }
  private normalen(): void {
    const { xs, zs, h, nor } = this, W = xs.length, H = zs.length;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const a = Math.max(0, i - 1), b = Math.min(W - 1, i + 1), c = Math.max(0, j - 1), d = Math.min(H - 1, j + 1), x = -(h[j * W + b] - h[j * W + a]) / (xs[b] - xs[a]), z = -(h[d * W + i] - h[c * W + i]) / (zs[d] - zs[c]), l = Math.hypot(x, 1, z), k = (j * W + i) * 3; nor[k] = x / l; nor[k + 1] = 1 / l; nor[k + 2] = z / l;
    }
  }
  /** Abstand zur nächsten Bahnmitte (höchstens `bis`), für Bewuchs und Aufbauten. */
  abstandBahn(x: number, z: number, bis = 48): number {
    const r = Math.ceil(bis / 16), gx = Math.floor(x / 16), gz = Math.floor(z / 16); let d = bis * bis; for (let a = gx - r; a <= gx + r; a++) for (let b = gz - r; b <= gz + r; b++) for (const p of this.felder.get((a + 512) * 1024 + b + 512) ?? []) d = Math.min(d, (p.x - x) ** 2 + (p.z - z) ** 2); return Math.sqrt(d);
  }

  /** Anteile der Oberflächen: Fels, Sand, Erde/Kies, Asphalt; der Rest ist Gras. */
  art(x: number, z: number, y: number, ny: number, sd: number): [number, number, number, number] {
    const n = fraktal(x / 19, z / 19, 3), ruecken = sanft(130, 70, Math.abs(z - 262)) * sanft(-150, -40, x) * sanft(280, 190, x);
    let fels = sanft(0.14, 0.3, 1 - ny + n * 0.09 + ruecken * 0.06 - (this.abstandBahn(x, z, 32) < 30 && !ruecken ? 0.12 : 0)); if (sd < 9) fels = Math.max(fels, sanft(8, 2, sd + n * 3) * (1 - this.strand(x, z)));
    const st = this.strand(x, z), duene = sanft(-70, -150, x) * sanft(-40, -110, z) * sanft(0.02, 0.2, n) * 0.95;
    let sand = Math.max(st * sanft(9, 4.5, y + n * 3), duene, y < 1.2 ? 1 : 0); sand *= 1 - fels * 0.8;
    const erde = klemm(sanft(0.12, 0.3, fraktal(x / 33 + 40, z / 33, 4)) * 0.75) * (1 - fels) * (1 - sand), p = PLAETZE.boxen, e = Math.max(Math.abs(x - p.x) - p.w, Math.abs(z - p.z) - p.d), as = e < 0 ? 1 : 0;
    return as ? [0, 0, 0, 1] : [fels, sand, erde, 0];
  }

  /** Netze in Kacheln. Unter Wasser und in der Tunnelöffnung fehlen die Dreiecke. */
  netze(mat: THREE.Material): THREE.Mesh[] {
    const { xs, zs, h, nor, sd } = this, W = xs.length, H = zs.length, K = [2, 3, 5][this.s], out: THREE.Mesh[] = [], T = TUNNEL;
    // Kacheln der Mitte gleich groß in Metern, nicht in Gitterzellen
    const grenze = (a: Float64Array, lo: number, hi: number) => { const o = [0]; for (let k = 0; k <= K; k++) { let i = a.findIndex(q => q >= lo + (hi - lo) * k / K); if (i < 0) i = a.length - 1; if (i > o[o.length - 1]) o.push(i); } if (o[o.length - 1] < a.length - 1) o.push(a.length - 1); return o; };
    const bx = grenze(xs, -290, 486), bz = grenze(zs, -390, 428);
    for (let cj = 0; cj < bz.length - 1; cj++) for (let ci = 0; ci < bx.length - 1; ci++) {
      const i0 = bx[ci], i1 = bx[ci + 1], j0 = bz[cj], j1 = bz[cj + 1], w = i1 - i0 + 1, idx: number[] = [];
      for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
        const k = j * W + i; if (Math.max(h[k], h[k + 1], h[k + W], h[k + W + 1]) < -5) continue;
        if (xs[i] > T.x - T.halb - 0.1 && xs[i + 1] < T.x + T.halb + 0.1 && (Math.abs(zs[j] - T.z0 + 0.5) < 0.1 || Math.abs(zs[j] - T.z1) < 0.1)) continue;
        const a = (j - j0) * w + i - i0; idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
      }
      if (!idx.length) continue; const n = w * (j1 - j0 + 1), pos = new Float32Array(n * 3), no = new Float32Array(n * 3), art = new Uint8Array(n * 4);
      for (let j = j0, q = 0; j <= j1; j++) for (let i = i0; i <= i1; i++, q++) { const k = j * W + i; pos.set([xs[i], h[k], zs[j]], q * 3); no.set([nor[k * 3], nor[k * 3 + 1], nor[k * 3 + 2]], q * 3); this.art(xs[i], zs[j], h[k], nor[k * 3 + 1], sd[k]).forEach((v, m) => { art[q * 4 + m] = Math.round(klemm(v) * 255); }); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(no, 3)); g.setAttribute('art', new THREE.BufferAttribute(art, 4, true)); g.setIndex(idx); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mat); m.name = 'gelaende'; m.receiveShadow = true; m.castShadow = true; m.matrixAutoUpdate = false; out.push(m);
    }
    return out;
  }
}

/** Ragt Gelände in die Bahn oder ihren Lichtraum? Prüft jeden Meter über 9 m beidseits gegen die gezeichnete Fläche. */
export function pruefeGelaende(g: Gelaende): { s: number; seite: number; zuHoch: number }[] {
  const t = g.track, out: { s: number; seite: number; zuHoch: number }[] = [];
  for (let i = 0; i < t.n; i++) { const a = i * 3; for (let l = -9; l <= 9; l += 0.75) {
    const x = t.p[a] + t.rgt[a] * l, z = t.p[a + 2] + t.rgt[a + 2] * l, y = t.p[a + 1] + t.rgt[a + 1] * l, h = g.hoehe(x, z);
    if (g.imTunnel(x, z)) { if (z > TUNNEL.z0 && z < TUNNEL.z1 && h < y + TUNNEL.hoch) out.push({ s: i * t.ds, seite: l, zuHoch: h - y - TUNNEL.hoch }); } else if (h > y - (Math.abs(l) < 7.3 ? 0.3 : 0.1)) out.push({ s: i * t.ds, seite: l, zuHoch: h - y });
  } }
  return out;
}

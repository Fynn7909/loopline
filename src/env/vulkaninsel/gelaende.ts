import * as THREE from 'three';
import type { Track } from '../../../shared/track/track.ts';
import { bahnAbstand } from '../comic/streuer.ts';
import { geo, type Stufe } from '../kit.ts';
import { BECKEN, FALL, GRUND, KUESTE, LAGUNE, LAVA, MEER, PODIUM, STROEME, STRUDEL, VULKAN } from './masse.ts';

export const glatt = (a: number, b: number, x: number): number => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const zahl = (x: number, z: number) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
export const rausch = (x: number, z: number): number => { const i = Math.floor(x), j = Math.floor(z), f = glatt(0, 1, x - i), g = glatt(0, 1, z - j); return (zahl(i, j) * (1 - f) + zahl(i + 1, j) * f) * (1 - g) + (zahl(i, j + 1) * (1 - f) + zahl(i + 1, j + 1) * f) * g; };
const GRAD = 180 / Math.PI;
/** Quer zum Lavastrom in Metern, `r` = Abstand von der Vulkanmitte. Dieselbe Formel steht im Stoff des Vulkans. */
const stromAbstand = (nr: number, w: number, r: number): number => { let d = w - STROEME[nr].w / GRAD - 0.1 * Math.sin(r * 0.085 + nr * 2); d = Math.atan2(Math.sin(d), Math.cos(d)); return Math.abs(d) * r; };

/** Insel, Meer, Vulkan, Strudel: Höhen und Netze. */
export class Gelaende {
  readonly frei: ReturnType<typeof bahnAbstand>; readonly s: Stufe;
  /** Abstand nur zur flachen Bahn am Boden; unter Brücken darf etwas wachsen. */
  readonly unten = (x: number, z: number): number => this.frei(x, z, 0, 5.5);
  private ufer: THREE.Vector3[]; private sims = new Float32Array(361); private kipp = new Float32Array(361); private anfahrt: number[] = [];
  constructor(track: Track, s: Stufe) {
    this.frei = bahnAbstand(track); this.s = s; this.ufer = new THREE.CatmullRomCurve3(KUESTE.map(([x, z]) => new THREE.Vector3(x, 0, z)), true).getPoints(110).slice(0, -1);
    // Höhe und Neigung des Straßensimses je Grad rund um den Vulkan
    const V = VULKAN, winkel: number[] = [], y: number[] = [], k: number[] = [];
    for (let q = V.s0; q <= V.s1; q += 2) { const a = track.index(q) * 3; let w = Math.atan2(track.p[a + 2] - V.z, track.p[a] - V.x) * GRAD; while (winkel.length && w < winkel[winkel.length - 1]) w += 360; winkel.push(w); y.push(track.p[a + 1] - 1); k.push(Math.abs(track.rgt[a + 1]) / Math.hypot(track.rgt[a], track.rgt[a + 2])); }
    const w0 = winkel[0], w1 = winkel[winkel.length - 1]; for (let g = 0; g < 360; g++) { let w = g; while (w < w0 - 14) w += 360; let Y: number, K: number;
      if (w < w0) { Y = -6 + (y[0] + 6) * glatt(w0 - 14, w0, w); K = k[0]; } else if (w > w1) { const f = 1 - glatt(w1, w1 + 13, w); Y = -6 + (y[y.length - 1] + 6) * f; K = k[k.length - 1] * f; } else { let i = 0; while (i < winkel.length - 2 && winkel[i + 1] < w) i++; const f = (w - winkel[i]) / (winkel[i + 1] - winkel[i]); Y = y[i] + (y[i + 1] - y[i]) * f; K = k[i] + (k[i + 1] - k[i]) * f; }
      this.sims[g] = Y; this.kipp[g] = K; } this.sims[360] = this.sims[0]; this.kipp[360] = this.kipp[0];
    for (let q = 420; q < 905; q += 5) { const a = track.index(q) * 3; this.anfahrt.push(track.p[a], track.p[a + 2]); }
  }
  /** Abstand zur Küste, an Land positiv. */
  kueste(x: number, z: number): number {
    const u = this.ufer; let d = 1e9, innen = false; for (let i = 0, j = u.length - 1; i < u.length; j = i++) { const a = u[j], b = u[i], vx = b.x - a.x, vz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * vx + (z - a.z) * vz) / (vx * vx + vz * vz))); d = Math.min(d, (x - a.x - vx * t) ** 2 + (z - a.z - vz * t) ** 2); if (a.z > z !== b.z > z && x < vx * (z - a.z) / vz + a.x) innen = !innen; }
    return innen ? Math.sqrt(d) : -Math.sqrt(d);
  }
  /** 1 = Mitte des Lavabetts am Sprung, 0,5 = Ufer. */
  lava(x: number, z: number): number { const { see, breit } = LAVA, e = (Math.hypot((x - LAVA.x) / see.a, (z - see.z) / see.b) - 1) * see.b, f = z > see.z && z < LAVA.fall.z + 4 ? Math.abs(x - LAVA.x + Math.sin(z * 0.11) * 2) - breit : 99; return 1 - glatt(-7, 7, Math.min(e, f)); }
  lagune(x: number, z: number): number { const e = Math.hypot((x - LAGUNE.x) / LAGUNE.a, (z - LAGUNE.z) / LAGUNE.b) - 1 + (rausch(x * 0.03, z * 0.03) - 0.5) * 0.3; return 1 - glatt(-9, 9, e * 42); }
  /** Nah an einem Lavastrom des Vulkans, 0…1. */
  strom(x: number, z: number, rand = 4): number { const r = Math.hypot(x - VULKAN.x, z - VULKAN.z), w = Math.atan2(z - VULKAN.z, x - VULKAN.x); let m = 0; STROEME.forEach((s, i) => { if (r < s.bis + 10) m = Math.max(m, 1 - glatt(s.b, s.b + rand, stromAbstand(i, w, r))); }); return m; }
  /** Höhe des Vulkans samt Straßensims und Außenhang, −99 außerhalb. */
  vulkan(x: number, z: number): number {
    const V = VULKAN, dx = x - V.x, dz = z - V.z, r = Math.hypot(dx, dz); if (r > 136) return -99;
    const w = Math.atan2(dz, dx), g = (w * GRAD + 360) % 360, i = Math.floor(g), f = g - i, Y = this.sims[i] * (1 - f) + this.sims[i + 1] * f, K = this.kipp[i] * (1 - f) + this.kipp[i + 1] * f, sims = (q: number) => Y + K * (q - 60);
    let kerbe = 0, bett = 0; STROEME.forEach((s, n) => { const e = stromAbstand(n, w, r); if (s.kerbe) kerbe = Math.max(kerbe, 1 - glatt(s.b + 1.5, s.b + 6, e)); const k = e / s.b, aus = 1 - glatt(s.bis - 8, s.bis, r); bett += aus * (-1.7 * (1 - glatt(0.6, 1.1, k)) + 1.7 * Math.exp(-(((k - 1.35) / 0.3) ** 2))); });
    const tief = kerbe * Math.min(6.5, Math.max(0, Y - 1)); let h: number;
    if (r < V.innen) {
      const base = Math.max(sims(V.innen), GRUND - 0.4), t = (V.innen - r) / (V.innen - V.rand), zack = 5 * Math.sin(w * 3 + 1) + 3 * Math.sin(w * 7);
      if (r >= V.rand) { h = base + (V.hoch - base) * (0.52 * t + 0.48 * t * t) + zack * t ** 4 - (1 - Math.abs(Math.sin(w * 5.5 + Math.sin(r * 0.08)))) * 5 * glatt(0, 0.22, t) * (1 - glatt(0.8, 1, t)) + bett * glatt(0, 0.12, t); }
      else h = V.hoch - 11 + (11 + zack) * glatt(V.see - 0.5, V.rand, r);
      h -= tief * glatt(V.innen - 9, V.innen, r);
    } else if (r <= V.aussen) h = sims(r) - tief;
    else {
      const top = sims(V.aussen) - tief, L = 14 + Math.max(0, top + tief) * 1.45, t = Math.min(1, (r - V.aussen) / L); h = top + (-4 - top) * (1 - (1 - t) ** 1.5); const roh = Math.min(1, (r - V.aussen) / 8) * (1 - t) * Math.min(1, Math.max(0, top) / 8);
      h += ((rausch(x * 0.07, z * 0.07) - 0.4) * 7 - Math.abs(Math.sin(w * 9)) * 2.4) * roh * (1 - kerbe) + bett * roh; let d = 1e9; for (let q = 0; q < this.anfahrt.length; q += 2) d = Math.min(d, (this.anfahrt[q] - x) ** 2 + (this.anfahrt[q + 1] - z) ** 2); h = Math.min(h, GRUND - 2 + Math.max(0, Math.sqrt(d) - 13) * 0.75);
    }
    return h;
  }
  /** Boden ohne den Vulkan. */
  land(x: number, z: number): number {
    const d = this.frei(x, z), k = this.kueste(x, z), p = Math.hypot(x - PODIUM.x, z - PODIUM.z);
    const huegel = rausch(x * 0.019 + 5, z * 0.019) * 13 + rausch(x * 0.008 + 2, z * 0.008 + 7) * 17 - 8, eben = glatt(17, 62, d) * glatt(12, 60, k);
    let h = GRUND + eben * Math.max(0, huegel) * (1 - glatt(60, 100, 170 - Math.hypot(x - LAGUNE.x, z - LAGUNE.z)));
    h += (MEER - 1.2 - Math.min(9, Math.max(0, -k - 8) * 0.1) - h) * (1 - glatt(-11, 5, k + (rausch(x * 0.05, z * 0.05) - 0.5) * 5));
    h += (GRUND - 5.6 - h) * glatt(0.32, 0.72, this.lagune(x, z)); h += (GRUND - 6 - h) * glatt(0.36, 0.68, this.lava(x, z));
    // Sanddamm unter der flachen Bahn, Sandbank für das Siegerpodest
    h += (GRUND - h) * Math.max(1 - glatt(9.8, 15, this.frei(x, z, 0, 2.6)), 1 - glatt(15, 24, p));
    const { x: b, innen, aussen, tief } = BECKEN, m = glatt(b[0], b[1], x) * (1 - glatt(b[2], b[3], x)) * (1 - glatt(innen, aussen, z)); if (m > 0 && z > -40) h += (tief - h) * m;
    return h;
  }
  hoehe(x: number, z: number): number { return Math.max(this.land(x, z), this.vulkan(x, z)); }

  private gitter(X: number[], Z: number[], h: (x: number, z: number) => [number, number, number], weg: (a: number[]) => boolean, mat: THREE.Material, name: string): THREE.Mesh {
    const pos: number[] = [], uv: number[] = [], idx: number[] = [], H: number[] = []; for (const z of Z) for (const x of X) { const [y, u, v] = h(x, z); pos.push(x, y, z); H.push(v === undefined ? y : y); uv.push(u, v); }
    for (let j = 0; j < Z.length - 1; j++) for (let i = 0; i < X.length - 1; i++) { const a = j * X.length + i, c = a + X.length; if (weg([a, a + 1, c, c + 1])) continue; if ((i + j) & 1) idx.push(a, c, a + 1, a + 1, c, c + 1); else idx.push(a, c, c + 1, a, c + 1, a + 1); }
    const m = new THREE.Mesh(geo(pos, null, uv, idx), mat); m.name = name; m.receiveShadow = true; m.matrixAutoUpdate = false; return m;
  }
  boden(mat: THREE.Material): THREE.Mesh {
    const w = [19, 12, 8][this.s], linie = (a: number, b: number, dazu: number[]) => { const l: number[] = []; for (let x = a; x <= b; x += w) l.push(x); return [...l.filter(x => dazu.every(c => Math.abs(c - x) > w * 0.22)), ...dazu].sort((p, q) => p - q); };
    const X = linie(-190, 680, [-72, -66, -46.6, -41, ...BECKEN.x]), Z = linie(-200, 540, [-24, -15, -9.8, BECKEN.innen, BECKEN.aussen]), H: number[] = [];
    return this.gitter(X, Z, (x, z) => { const y = this.land(x, z); H.push(y); return [y, Math.min(60, this.unten(x, z)) / 64, Math.max(0, Math.min(1, this.kueste(x, z) / 80 + 0.25 - 0.2 * glatt(0.02, 0.4, this.lagune(x, z))))]; }, a => a.every(i => H[i] < MEER - 1), mat, 'boden');
  }
  /** Meer, Lagune und Strudel in einem Netz. uv = (Wassertiefe 0…1, Gischt am Fall). */
  meer(mat: THREE.Material): THREE.Mesh {
    const w = [34, 22, 15][this.s], linie = (a: number, b: number) => { const l: number[] = []; for (let x = a; x <= b; x += w) l.push(x); let q = w; for (let k = 0; k < [6, 8, 11][this.s]; k++) { q *= [2.05, 1.75, 1.5][this.s]; l.unshift(l[0] - q); l.push(l[l.length - 1] + q); } return l; }, H: number[] = [], S = STRUDEL;
    const m = this.gitter(linie(-240, 690), linie(-290, 560), (x, z) => { const drin = x > -200 && x < 690 && z > -210 && z < 550, y = drin ? this.land(x, z) : MEER - 9; H.push(y); return [Math.hypot(x - S.x, z - S.z) < S.r + 3 ? -32 : MEER, Math.max(0, Math.min(1, (MEER - y) / 9)), 1 - glatt(4, 26, Math.hypot(x - FALL.x, z - FALL.z))]; }, a => a.every(i => H[i] > MEER + 1), mat, 'meer');
    // Trichter: Ringe, nach innen immer steiler
    const n = [26, 44, 72][this.s], ringe = [2.5, 4, 6, 9, 13, 18, 24, 29, 33, 40, 58], g = m.geometry, p = Array.from(g.attributes.position.array), uv = Array.from(g.attributes.uv.array), ix = Array.from(g.index!.array), o = p.length / 3;
    ringe.forEach((r, i) => { const y = MEER + 0.04 - 17 * Math.pow(Math.max(0, 1 - r / S.r), 1.9); for (let k = 0; k <= n; k++) { const a = k / n * Math.PI * 2; p.push(S.x + Math.cos(a) * r, y, S.z + Math.sin(a) * r); uv.push(0.75, 0); if (i && k < n) { const c = o + i * (n + 1) + k, b = c - n - 1; ix.push(b, b + 1, c, b + 1, c + 1, c); } } });
    g.dispose(); m.geometry = geo(p, null, uv, ix); m.geometry.computeBoundingSphere(); return m;
  }
  berg(mat: THREE.Material): THREE.Mesh {
    const V = VULKAN, n = [52, 96, 150][this.s], grob = [0.01, V.see - 0.6, V.rand, 19, 24, 30, 36, 42, 47, V.innen, 60, 67.6, V.aussen, 73, 79, 87, 97, 110, 128], R = this.s === 2 ? grob.flatMap((r, i) => (i && i !== 10 ? [(grob[i - 1] + r) / 2, r] : [r])) : grob, pos: number[] = [], uv: number[] = [], idx: number[] = [];
    R.forEach((r, i) => { for (let k = 0; k <= n; k++) { const a = k % n / n * Math.PI * 2, x = V.x + Math.cos(a) * r, z = V.z + Math.sin(a) * r; pos.push(x, Math.max(-9, this.vulkan(x, z)), z); uv.push(r / 128, k / n); if (i && k < n) { const c = i * (n + 1) + k, b = c - n - 1; idx.push(b, b + 1, c, b + 1, c + 1, c); } } });
    const m = new THREE.Mesh(geo(pos, null, uv, idx), mat); m.name = 'vulkan'; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; return m;
  }
}

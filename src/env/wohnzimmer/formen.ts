import * as THREE from 'three';
import { dreh as drehKit, geo, schlauch, zufall, type Bau, type Mat, type Ort, type Stufe } from '../kit.ts';

/** Weiche Formen, die der Baukasten nicht kennt: Polster, Stoffbahnen, Blätter, Streben. */
export const W = {
  wand: 0xb7a893, akzent: 0x5b665a, weiss: 0xece6da, schwarz: 0x1b1c1f, stahl: 0x2a2c30, messing: 0xc99a52, nuss: 0x9a7253, nussdunkel: 0x6b4d39, eiche: 0xc79a66, sofa: 0xc9b497, rost: 0xa9502c, petrol: 0x2f5a66, senf: 0xc48a30, oliv: 0x5c6340, creme: 0xe8dcc6, ton: 0xb56a45, stein: 0x4a4b4d, blatt: 0x3f6b41,
} as const;
/** Aktuelle Stufe für Formen ohne eigenen Bezug zum Baukasten; setzt `einrichten`. */
export const form: { s: Stufe } = { s: 2 };
/** Wie im Baukasten, aber mit weniger Ringen an den Ecken, wenn die Stufe kleiner ist. */
export const dreh = (p: [number, number][], seg: number, rund?: number): THREE.BufferGeometry => drehKit(p, seg, rund, form.s === 2 ? [0, 0.5, 1] : form.s ? [0, 1] : []);
export const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** Glättet Normalen über gleiche Orte hinweg (Nähte zwischen den Seiten eines Polsters verschwinden). */
function glatt(pos: number[], idx: number[]): number[] {
  const n = new Float64Array(pos.length), sum = new Map<string, [number, number, number]>(), key = (i: number) => `${Math.round(pos[i * 3] * 500)},${Math.round(pos[i * 3 + 1] * 500)},${Math.round(pos[i * 3 + 2] * 500)}`;
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3], ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [a, b, c]) { n[q] += x; n[q + 1] += y; n[q + 2] += z; }
  }
  for (let i = 0; i < pos.length / 3; i++) { const k = key(i), s = sum.get(k); if (s) { s[0] += n[i * 3]; s[1] += n[i * 3 + 1]; s[2] += n[i * 3 + 2]; } else sum.set(k, [n[i * 3], n[i * 3 + 1], n[i * 3 + 2]]); }
  const o: number[] = []; for (let i = 0; i < pos.length / 3; i++) { const s = sum.get(key(i))!, l = Math.hypot(...s) || 1; o.push(s[0] / l, s[1] / l, s[2] / l); } return o;
}
/**
 * Polster: Quader mit dicken runden Kanten, dessen Flächen sich wölben (`bauch` oben/unten, `seite` ringsum) und leicht knittern.
 * Die Oberseite bleibt unter h/2 + bauch.
 */
export function polster(w: number, h: number, d: number, r: number, s: number, o: { bauch?: number; seite?: number; falten?: number; seed?: number } = {}): THREE.BufferGeometry {
  const H = [w / 2, h / 2, d / 2], q = Math.min(r, H[0] * 0.95, H[1] * 0.95, H[2] * 0.95), klein = Math.max(w, h, d) < 24, ecke = klein ? [1, 2, 3][s] : [2, 2, 4][s], mitte = klein ? [1, 2, 4][s] : [1, 4, 8][s], bauch = o.bauch ?? 0, seite = o.seite ?? 0, falten = s ? o.falten ?? 0 : 0, ph = (o.seed ?? 1) * 1.7;
  const liste = (a: number) => { const l: number[] = []; for (let k = 0; k <= ecke; k++) l.push(-(a - q) - q * Math.tan(Math.PI / 4 * (1 - k / ecke))); for (let k = 1; k < mitte; k++) l.push(-(a - q) + 2 * (a - q) * k / mitte); for (let k = 0; k <= ecke; k++) l.push(a - q + q * Math.tan(Math.PI / 4 * k / ecke)); return l; };
  const L = H.map(liste), pos: number[] = [], uv: number[] = [], idx: number[] = [], p = [0, 0, 0], n = [0, 0, 0];
  for (const [ax, ua, va, sg] of [[0, 2, 1, 1], [0, 2, 1, -1], [1, 0, 2, 1], [1, 0, 2, -1], [2, 0, 1, 1], [2, 0, 1, -1]]) {
    const base = pos.length / 3, A = L[ua], B = L[va];
    for (const b of B) for (const a of A) {
      p[ax] = sg * H[ax]; p[ua] = a; p[va] = b; let l = 0; for (let i = 0; i < 3; i++) { const c = Math.max(-H[i] + q, Math.min(H[i] - q, p[i])); n[i] = p[i] - c; l += n[i] * n[i]; p[i] = c; } l = Math.sqrt(l) || 1; for (let i = 0; i < 3; i++) p[i] += n[i] / l * q;
      const u = p[0] / H[0], v = p[1] / H[1], t = p[2] / H[2], f = (x: number) => Math.max(0, 1 - x * x), kn = falten * (Math.sin(p[0] * 0.9 + p[2] * 0.35 + ph) + Math.sin(p[2] * 1.1 - p[0] * 0.5 + ph * 2) + 0.6 * Math.sin(p[0] * 1.9 + ph * 3)) / 2.6;
      const y = p[1] + Math.sign(v) * Math.abs(v) ** 2 * (bauch * f(u) ** 0.7 * f(t) ** 0.7) - (v > 0 ? Math.abs(kn) * v : 0);
      pos.push(p[0] + u * Math.abs(u) * seite * f(v) ** 0.6 * (0.4 + 0.6 * f(t)), y, p[2] + t * Math.abs(t) * seite * f(v) ** 0.6 * (0.4 + 0.6 * f(u))); uv.push(a / 64, b / 32);
    }
    const N = A.length, flip = (sg > 0) !== (ax === 2); for (let j = 0; j < B.length - 1; j++) for (let i = 0; i < N - 1; i++) { const a = base + j * N + i, b = a + 1, c = a + N, e = c + 1; if (flip) idx.push(a, c, b, b, c, e); else idx.push(a, b, c, b, e, c); }
  }
  return geo(pos, glatt(pos, idx), uv, idx);
}
/** Stoffbahn: folgt dem Profil [z, y], Breite w entlang x, mit Falten, Dicke und Fransen-losem Rand. */
export function tuch(profil: [number, number][], w: number, s: number, o: { falten?: number; seed?: number; schief?: number; dick?: number } = {}): THREE.BufferGeometry {
  const nx = [8, 20, 40][s], nl = [10, 22, 44][s], kurve = new THREE.CatmullRomCurve3(profil.map(([z, y]) => V(0, y, z)), false, 'centripetal'), R = zufall(o.seed ?? 3), a = R() * 6, b = R() * 6, amp = o.falten ?? 0.5, dick = o.dick ?? 0.35, pos: number[] = [], uv: number[] = [], idx: number[] = [], len = kurve.getLength();
  const P = kurve.getSpacedPoints(nl), T = P.map((_, i) => kurve.getTangentAt(i / nl));
  for (const seite of [1, -1]) { const base = pos.length / 3; for (let j = 0; j <= nl; j++) for (let i = 0; i <= nx; i++) {
    const u = i / nx - 0.5, t = j / nl, frei = Math.abs(T[j].y), f = amp * (0.25 + frei) * (Math.sin(u * 17 + a + t * 2) + 0.6 * Math.sin(u * 31 + b - t * 3)) * 0.6 + amp * 0.2 * Math.sin(t * 24 + u * 9), ny = T[j].z, nz = -T[j].y, d = f + seite * dick / 2, x = u * w * (1 - 0.05 * frei * Math.sin(t * 3)) + (o.schief ?? 0) * (t - 0.5);
    pos.push(x, P[j].y + ny * d, P[j].z + nz * d); uv.push(u * w / 64, t * len / 32);
  } for (let j = 0; j < nl; j++) for (let i = 0; i < nx; i++) { const p = base + j * (nx + 1) + i, q = p + nx + 1; if (seite > 0) idx.push(p, q, p + 1, p + 1, q, q + 1); else idx.push(p, p + 1, q, p + 1, q + 1, q); } }
  const n = (nx + 1) * (nl + 1), rand = (p: number, q: number) => idx.push(p, q, p + n, q, q + n, p + n); for (let i = 0; i < nx; i++) { rand(i, i + 1); rand(nl * (nx + 1) + i + 1, nl * (nx + 1) + i); } for (let j = 0; j < nl; j++) { rand((j + 1) * (nx + 1), j * (nx + 1)); rand(j * (nx + 1) + nx, (j + 1) * (nx + 1) + nx); }
  return geo(pos, glatt(pos, idx), uv, idx);
}
/** Vorhang, hängt von y = h nach 0, Breite w entlang x, mit tiefen Wellenfalten. */
export function vorhang(w: number, h: number, s: number, seed: number): THREE.BufferGeometry {
  const fal = Math.round(w / 4.6), nx = fal * [5, 8, 12][s], ny = [4, 9, 16][s], pos: number[] = [], uv: number[] = [], idx: number[] = [], R = zufall(seed), ph = Array.from({ length: fal + 2 }, () => R());
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = i / nx, v = j / ny, k = u * fal, n = Math.floor(k), e = ph[n] * (1 - (k - n)) + ph[n + 1] * (k - n), amp = (1.5 + 1.3 * e) * (0.75 + 0.35 * (1 - v)), q = Math.sin(k * Math.PI * 2 + Math.sin(v * 2.1 + e * 5) * 0.45); pos.push((u - 0.5) * w + Math.sin(k * Math.PI * 4) * 0.35 + (u - 0.5) * (1 - v) ** 2 * 2, v * h, q * amp); uv.push(u * w * 2 / 64, v * h / 32); }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, c = a + nx + 1; idx.push(a, a + 1, c, a + 1, c + 1, c); } return geo(pos, null, uv, idx);
}
/** Blatt: liegt entlang +z ab Ursprung, Spitze hängt um `bogen`; beidseitig, mit Mittelrippe. */
export function blatt(l: number, b: number, bogen: number, s: number, art: 'oval' | 'lang' = 'oval'): THREE.BufferGeometry {
  const n = [3, 5, 8][s], pos: number[] = [], idx: number[] = []; for (const q of [0, 1]) { const base = pos.length / 3; for (let i = 0; i <= n; i++) { const t = i / n, a = t * bogen, z = bogen ? Math.sin(a) / bogen * l : t * l, y = bogen ? -(1 - Math.cos(a)) / bogen * l : 0, w = b / 2 * (art === 'oval' ? Math.sin(Math.PI * Math.min(1, t ** 0.75 * 0.97 + 0.03)) ** 0.8 : Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.2)) ** 0.9) + 0.02; pos.push(-w, y + w * 0.28, z, 0, y, z, w, y + w * 0.28, z); }
    for (let i = 0; i < n; i++) for (const k of [0, 1]) { const a = base + i * 3 + k, c = a + 3; if (q) idx.push(a, a + 1, c, a + 1, c + 1, c); else idx.push(a, c, a + 1, a + 1, c, c + 1); } }
  return geo(pos, null, null, idx);
}
/** Stab zwischen zwei Punkten (im Koordinatensystem von `o`). */
export function strebe(o: Ort, a: THREE.Vector3, c: THREE.Vector3, r: number, f: number, mat: Mat = 'metall', eckig = false): void {
  const d = c.clone().sub(a), l = d.length(), m = new THREE.Matrix4().compose(a.clone().add(c).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1)), q = new (o.constructor as new (b: Bau, n: string, m: THREE.Matrix4) => Ort)(o.bau, o.name, o.m.clone().multiply(m));
  if (eckig) q.box(mat, r * 2, l, r * 2, r * 0.3, 0, 0, 0, f, { kante: o.bau.s === 2 || (o.bau.s && r > 0.65) ? 1 : 0 }); else q.stab(mat, r, l, 0, 0, 0, f, { seg: [r < 0.5 ? 3 : 5, r < 0.5 ? 5 : 8, r < 0.4 ? 7 : 10][o.bau.s] });
}
/** Drehkörper mit Wandung: Außenprofil von unten nach oben, innen `t` dünner. */
export const gefaess = (profil: [number, number][], t: number, seg: number, rund = 0.3): THREE.BufferGeometry => dreh([[0, profil[0][1]], ...profil, ...profil.slice().reverse().map(([r, y], i): [number, number] => [Math.max(0, r - t), i === profil.length - 1 ? y + t : y]), [0, profil[0][1] + t]], seg, rund);
export { schlauch };

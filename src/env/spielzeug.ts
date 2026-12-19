import * as THREE from 'three';
import { dreh, geo, platte, px, rbox, schlauch, zufall, type Ort, type Seiten } from './kit.ts';
import { FARBE } from './moebel.ts';

/** Spielzeug. Ursprung jeweils unten in der Mitte. 1 Einheit ≈ 1,6 cm. */
const V2 = (x: number, y: number) => new THREE.Vector2(x, y);
const BUNT = [FARBE.terra, FARBE.senf, FARBE.petrol, FARBE.salbei, FARBE.rosa, 0x5d88a8, 0xd9c26a];
const zelle = (i: number) => px((i % 8) * 256 + 3, 1536 + Math.floor(i / 8) * 256 + 3, 250, 250);

/** Buchstabenwürfel; `t` = Nummer der Vorderseite, die anderen Seiten folgen. */
export function wuerfel(o: Ort, g: number, t: number): void {
  const f = (k: number) => zelle((t + k * 5) % 16), s: Seiten = { pz: zelle(t), nz: f(1), px: f(2), nx: f(3), py: f(4), ny: f(5) };
  o.geo('bild', o.bau.cache(`w${g},${t}`, () => rbox(g, g, g, g * 0.09, o.bau.kante, s)), 0, g / 2, 0);
}
export const BUCHSTABEN = 'ABCDEFGHKLMRSTZ*';
/** Wort aus Würfeln, zeigt nach +z, leicht unordentlich. */
export function wort(o: Ort, text: string, g: number, seed: number): void { const R = zufall(seed); [...text].forEach((c, i) => wuerfel(o.at((i - (text.length - 1) / 2) * (g + 0.35), 0, (R() - 0.5) * 0.7, (R() - 0.5) * 0.22), g, BUCHSTABEN.indexOf(c))); }

export const bloecke = {
  quader: (o: Ort, w: number, h: number, d: number, f: number) => { o.box('lack', w, h, d, 0.28, 0, h / 2, 0, f); },
  holz: (o: Ort, w: number, h: number, d: number) => { o.box('holz', w, h, d, 0.28, 0, h / 2, 0); },
  saeule: (o: Ort, r: number, h: number, f: number) => { o.stab('lack', r, h, 0, h / 2, 0, f); },
  dach: (o: Ort, w: number, h: number, d: number, f: number) => { o.geo('lack', o.bau.cache(`da${w},${h},${d}`, () => platte(new THREE.Shape([V2(-w / 2, 0), V2(w / 2, 0), V2(0, h)]), d, 0.22, 1, o.bau.kante)), 0, 0, 0, f); },
  /** Torbogen: Block mit halbrundem Ausschnitt. */
  bogen: (o: Ort, w: number, h: number, d: number, f: number) => {
    o.geo('lack', o.bau.cache(`bo${w},${h},${d}`, () => { const r = w * 0.3, s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(-r, 0); s.absarc(0, 0, r, Math.PI, 0, true); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath(); return platte(s, d, 0.2, o.bau.rund >> 1, o.bau.kante); }), 0, 0, 0, f);
  },
  kegel: (o: Ort, r: number, h: number, f: number) => { o.geo('lack', o.bau.cache(`ke${r},${h}`, () => dreh([[0, 0], [r, 0], [0.12, h], [0, h]], o.bau.rund, 0.25)), 0, 0, 0, f); },
};

/** Burg aus Bauklötzen, etwa 44 × 30, 30 hoch, Vorderseite +z. */
export function burg(o: Ort): void {
  const { quader, holz, saeule, dach, bogen, kegel } = bloecke;
  for (const x of [-18, 18]) for (const z of [-9, 9]) {
    const hoch = z < 0 ? 4 : 3; for (let i = 0; i < hoch; i++) (i % 2 ? (q: Ort) => holz(q, 6, 5, 6) : (q: Ort) => quader(q, 6, 5, 6, BUNT[(i + (x > 0 ? 1 : 0)) % 4]))(o.at(x, i * 5, z, (i * 0.7 % 0.14) - 0.06));
    if (z < 0) kegel(o.at(x, hoch * 5, z), 3.7, 8, FARBE.terra); else for (const a of [-1.9, 1.9]) for (const c of [-1.9, 1.9]) quader(o.at(x + a, hoch * 5, z + c), 1.7, 1.8, 1.7, FARBE.senf);
  }
  bogen(o.at(0, 0, 9), 12, 9, 5, FARBE.petrol); holz(o.at(0, 9, 9, 0.03), 14, 3, 5); for (const x of [-5, 0, 5]) quader(o.at(x, 12, 9), 2.4, 2.4, 4, FARBE.salbei);
  for (const s of [-1, 1]) { holz(o.at(s * 10.5, 0, 9), 8.6, 5, 4); quader(o.at(s * 10.5, 5, 9, 0.02 * s), 8.6, 3, 4, FARBE.rosa); holz(o.at(s * 18, 0, 0), 4, 5, 11.6); quader(o.at(s * 18, 5, 0), 4, 3, 11.4, FARBE.senf); }
  holz(o.at(0, 0, -9), 29.4, 5, 4.4); quader(o.at(-7, 5, -9), 14, 4, 4.4, FARBE.salbei); quader(o.at(7.6, 5, -9), 14, 4, 4.4, FARBE.senf);
  quader(o.at(0, 0, -1), 12, 9, 9, FARBE.creme); saeule(o.at(-3.6, 9, 1), 1.3, 7, FARBE.terra); saeule(o.at(3.6, 9, 1), 1.3, 7, FARBE.terra); saeule(o.at(-3.6, 9, -3), 1.3, 7, FARBE.terra); saeule(o.at(3.6, 9, -3), 1.3, 7, FARBE.terra); holz(o.at(0, 16, -1), 11, 2, 8); dach(o.at(0, 18, -1), 11.6, 7, 8, FARBE.petrol);
  const m = o.at(0, 25, -1); m.stab('holz', 0.2, 7, 0, 3, 0); m.geo('stoff', o.bau.cache('fahne', () => platte(new THREE.Shape([V2(0, 0), V2(5, 1.6), V2(0, 3.2)]), 0.2, 0.06, 1, 1)), 0.1, 3.2, 0, FARBE.terra, { ry: 0.3 });
}
/** Wackliger Turm aus Klötzen. */
export function turm(o: Ort, n: number, seed: number, g = 5): void {
  const R = zufall(seed); let y = 0; for (let i = 0; i < n; i++) { const q = o.at((R() - 0.5) * 0.8, y, (R() - 0.5) * 0.8, (R() - 0.5) * 0.7), k = Math.floor(R() * 4); if (k === 0) wuerfel(q, g, Math.floor(R() * 16)); else if (k === 1) bloecke.holz(q, g * 1.15, g * 0.8, g); else if (k === 2) bloecke.saeule(q, g * 0.48, g, BUNT[Math.floor(R() * 7)]); else bloecke.quader(q, g, g * 0.6, g, BUNT[Math.floor(R() * 7)]); y += [g, g * 0.8, g, g * 0.6][k]; }
}

export function regenbogen(o: Ort, R: number): void {
  const f = [0x3d6f8c, FARBE.salbei, FARBE.senf, 0xdd7f45, FARBE.terra, FARBE.rosa], t = R * 0.13, n = [8, 14, 24][o.bau.s];
  f.forEach((c, i) => { const a = R - i * t * 1.04, b = a - t, s = new THREE.Shape(); s.moveTo(-a, 0); s.absarc(0, 0, a, Math.PI, 0, true); s.lineTo(b, 0); s.absarc(0, 0, b, 0, Math.PI, false); s.closePath(); o.geo('lack', platte(s, R * 0.42, 0.2, n, o.bau.kante), 0, 0.02, (i % 2) * 0.5 - 0.2, c); });
}
export function stapelturm(o: Ort): void {
  const f = [FARBE.petrol, 0x5d88a8, FARBE.salbei, FARBE.senf, FARBE.terra], k = o.bau.rund; o.stab('holz', 5.2, 1.4, 0, 0.7, 0); o.stab('holz', 0.9, 15, 0, 8, 0);
  f.forEach((c, i) => { const R = 4.1 - i * 0.55; o.geo('lack', o.bau.cache('st' + i, () => new THREE.TorusGeometry(R - 1.1, 1.3, [6, 10, 16][o.bau.s], k + [2, 4, 6][o.bau.s])), Math.sin(i * 2) * 0.12, 2.7 + i * 2.5, 0, c, { rx: Math.PI / 2 }); }); o.kugel('lack', 1.8, 0, 16, 0, FARBE.terra);
}
/** Wasserball mit Segmenten. */
export function ball(o: Ort, r: number, farben: number[], rz = 0.5): void {
  o.geo('plastik', o.bau.cache(`ball${r},${farben.join()}`, () => {
    const n = farben.length, per = [3, 5, 8][o.bau.s], rr = [8, 14, 24][o.bau.s], pos: number[] = [], col: number[] = [], idx: number[] = [], c = new THREE.Color();
    for (let k = 0; k < n; k++) { c.set(farben[k]); for (let i = 0; i <= per; i++) for (let j = 0; j <= rr; j++) { const a = (k + i / per) / n * Math.PI * 2, b = j / rr * Math.PI; pos.push(Math.sin(b) * Math.cos(a) * r, Math.cos(b) * r, Math.sin(b) * Math.sin(a) * r); col.push(c.r, c.g, c.b); } }
    for (let k = 0; k < n; k++) for (let i = 0; i < per; i++) for (let j = 0; j < rr; j++) { const a = k * (per + 1) * (rr + 1) + i * (rr + 1) + j, b = a + rr + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = geo(pos, pos.map(x => x / r), null, idx); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
  }), 0, r, 0, 0xffffff, { rz, ry: 0.4 });
  const k = o.at(0, r, 0, 0.4, 0, rz); for (const s of [-1, 1]) k.stab('plastik', r * 0.16, 0.16, 0, s * r * 0.992, 0, 0xfdf8ec);
}
export function murmel(o: Ort, r: number, f: number): void {
  o.kugel('glas', r, 0, r, 0, new THREE.Color(f).lerp(new THREE.Color(0xffffff), 0.2), { seg: [10, 16, 26][o.bau.s], schatten: true });
  for (let k = 0; k < 2; k++) o.geo('plastik', o.bau.cache(`mu${r}`, () => schlauch(Array.from({ length: 7 }, (_, i) => { const t = i / 6 - 0.5; return [Math.cos(t * 5) * r * 0.42 * Math.cos(t * 2.6), t * r * 1.5, Math.sin(t * 5) * r * 0.42 * Math.cos(t * 2.6)] as [number, number, number]; }), r * 0.17, [6, 10, 16][o.bau.s], 6)), 0, r, 0, k ? 0xfdf6e6 : f, { ry: k * Math.PI, rz: 0.6 });
}
export function stift(o: Ort, len: number, f: number, r = 0.5): void {   // liegt entlang x, Spitze bei +x
  const q = o.at(0, r * 0.88, 0, 0, 0.5); q.geo('lack', o.bau.cache(`sk${len},${r}`, () => new THREE.CylinderGeometry(r, r, len, 6).toNonIndexed() as THREE.BufferGeometry), 0, 0, 0, f, { rz: -Math.PI / 2 });
  q.geo('holz', o.bau.cache(`sp${r}`, () => new THREE.CylinderGeometry(r * 0.34, r * 0.98, r * 2.6, 12)), len / 2 + r * 1.3, 0, 0, 0xffffff, { rz: -Math.PI / 2 }); q.geo('lack', o.bau.cache(`sm${r}`, () => new THREE.CylinderGeometry(0.02, r * 0.34, r * 1.1, 10)), len / 2 + r * 3.1, 0, 0, f, { rz: -Math.PI / 2 }); q.stab('lack', r * 0.94, 0.3, -len / 2 - 0.1, 0, 0, FARBE.creme, { rz: Math.PI / 2, seg: 10 });
}
/** Kegelfigur aus Holz mit bemaltem Kleid. `hut`: 0 Haar, 1 Spitzhut, 2 Helm. */
export function figur(o: Ort, f: number, hut: number, s = 1): void {
  const q = o.at(0, 0, 0, 0, 0, 0, s), k = [8, 12, 22][o.bau.s], fein = o.bau.s > 0; q.geo('lack', o.bau.cache('fi', () => dreh([[0, 0], [1.45, 0], [1.5, 0.5], [1.15, 2.4], [0.72, 3.5], [0, 3.5]], k, fein ? 0.4 : 0)), 0, 0, 0, f); q.kugel('matt', 1.15, 0, 4.25, 0, 0xeac39a, { seg: k });
  q.geo('lack', o.bau.cache('fg', () => new THREE.TorusGeometry(1.16, 0.16, [3, 5, 6][o.bau.s], [8, 14, 20][o.bau.s])), 0, 2.1, 0, FARBE.creme, { rx: Math.PI / 2 });
  for (const x of [-1, 1]) { q.kugel('lack', 0.14, x * 0.38, 4.35, 1.05, 0x1d1c1e, { seg: 8 }); if (fein) q.kugel('matt', 0.18, x * 0.68, 4.02, 0.88, 0xdf8d74, { seg: 8, s: [1, 0.8, 0.5] }); } if (fein) q.geo('lack', o.bau.cache('mund', () => new THREE.TorusGeometry(0.26, 0.045, 5, 8, Math.PI)), 0, 4.06, 1.1, 0x8a3b2c, { rz: Math.PI });
  if (hut === 1) q.geo('lack', o.bau.cache('fh', () => dreh([[0, 0], [1.5, 0], [0.9, 0.7], [0.1, 3], [0, 3]], k, 0.25)), 0, 4.75, -0.1, f, { rx: -0.1 }); else if (hut === 2) { q.geo('lack', o.bau.cache('fhe', () => new THREE.SphereGeometry(1.28, k, [5, 7, 10][o.bau.s], 0, 6.2832, 0, 1.5)), 0, 4.45, -0.05, FARBE.senf); q.stab('lack', 1.55, 0.22, 0, 4.6, -0.05, FARBE.senf); } else q.geo('matt', o.bau.cache('fha', () => new THREE.SphereGeometry(1.24, k, [5, 7, 10][o.bau.s], 0, 6.2832, 0, 1.35)), 0, 4.3, -0.16, [0x5a3a22, 0x8a5a2c, 0x2e2420, 0xc98d42][Math.floor(f % 4)], { rx: -0.3 });
}
export function baum(o: Ort, h: number, f: number): void { o.stab('holz', h * 0.07, h * 0.3, 0, h * 0.15, 0, FARBE.nuss); for (let i = 0; i < 3; i++) o.geo('lack', o.bau.cache('ba' + i, () => dreh([[0, 0], [3.2 - i * 0.65, 0], [0.5 - i * 0.18, 4], [0, 4]], [8, 12, 20][o.bau.s], o.bau.s ? 0.35 : 0)), 0, h * (0.24 + i * 0.22), 0, new THREE.Color(f).multiplyScalar(0.9 + i * 0.1), { s: h / 11 }); o.stab('holz', h * 0.16, h * 0.045, 0, h * 0.022, 0); }
export function haus(o: Ort, w: number, h: number, d: number, wand: number, dach: number): void {
  o.box('lack', w, h, d, 0.25, 0, h / 2, 0, wand); bloecke.dach(o.at(0, h, 0), w + 1, w * 0.5, d + 0.8, dach); o.box('lack', w * 0.24, h * 0.55, 0.3, 0.1, 0, h * 0.3, d / 2, FARBE.nuss); for (const x of [-1, 1]) { o.box('lack', w * 0.2, h * 0.26, 0.24, 0.08, x * w * 0.3, h * 0.6, d / 2, 0xa9cfe0); o.box('lack', w * 0.2, h * 0.26, d + 0.2, 0.08, x * w * 0.3, h * 0.6, 0, 0xa9cfe0, { fest: false }); } o.box('lack', 1, 2.4, 1, 0.2, w * 0.25, h + w * 0.36, 0, dach);
}
/** Hölzerne Tiere als dicke Laubsägefiguren. */
export function tier(o: Ort, art: 'elefant' | 'dino' | 'giraffe', h: number, f: number): void {
  const g = o.bau.cache('tier' + art, () => {
    const s = new THREE.Shape(), c = (p: number[][]) => { s.moveTo(p[0][0], p[0][1]); s.splineThru(p.slice(1).map(q => V2(q[0], q[1]))); };
    if (art === 'elefant') { s.moveTo(-4, 0); s.lineTo(-2.4, 0); s.lineTo(-2.2, 2.4); s.lineTo(0.6, 2.4); s.lineTo(0.8, 0); s.lineTo(2.4, 0); s.splineThru([V2(2.6, 3), V2(3.4, 4), V2(4.2, 2.6), V2(4.7, 0.9), V2(5.5, 1), V2(5.3, 3.4), V2(5, 6), V2(3.6, 7.9), V2(1.6, 7.6), V2(-1.6, 7.9), V2(-4, 6.8), V2(-4.8, 4)]); s.lineTo(-4, 0); }
    else if (art === 'dino') { s.moveTo(-2.6, 0); s.lineTo(-1.2, 0); s.lineTo(-0.9, 2); s.lineTo(0.9, 2); s.lineTo(1.1, 0); s.lineTo(2.5, 0); s.splineThru([V2(2.9, 3.4), V2(3.7, 6.2), V2(4.4, 8.3), V2(5.9, 8.2), V2(6.2, 9.2), V2(5, 10), V2(3.4, 9.7), V2(2.3, 7), V2(0.6, 5.6), V2(-2, 5.6), V2(-4, 3.8), V2(-7.4, 1.8), V2(-4.6, 2)]); s.lineTo(-2.6, 0); }
    else c([[-2.4, 0], [-1.4, 0], [-1.2, 3.6], [0.9, 3.6], [1.1, 0], [2.1, 0], [2.3, 4.6], [2.9, 8.6], [4.2, 8.6], [4.4, 9.4], [2.9, 10.6], [2.2, 10.4], [1.2, 6.4], [-1.8, 6], [-2.7, 4.6], [-2.4, 0]]);
    return platte(s, 2.4, 0.4, [3, 5, 8][o.bau.s], o.bau.kante + 1);
  });
  const k = h / (art === 'elefant' ? 8 : 10.4), q = o.at(0, 0, 0, 0, 0, 0, k); q.geo('lack', g, 0, 0, 0, f); const [ex, ey] = art === 'elefant' ? [4, 6] : art === 'dino' ? [4.7, 9.2] : [3.1, 9.6]; for (const s of [-1, 1]) q.kugel('lack', 0.24, ex, ey, s * 1.18, 0x1d1c1e, { seg: 8 });
  if (art === 'elefant') for (const s of [-1, 1]) q.box('lack', 2.4, 3.2, 0.5, 0.24, 2, 5.2, s * 1.4, new THREE.Color(f).multiplyScalar(0.8), { ry: s * 0.2, rz: 0.2 });
}

// ---------------------------------------------------------------- Holzeisenbahn
/** Ovaler Schienenkreis: zwei Halbkreise mit Radius r, dazwischen Geraden der Länge l (entlang x). */
export function schienen(o: Ort, r: number, l: number): void {
  const prof: [number, number][] = [[-2.1, 0], [-2.1, 0.62], [-1.95, 0.78], [-1.5, 0.78], [-1.45, 0.45], [-0.95, 0.45], [-0.9, 0.78], [0.9, 0.78], [0.95, 0.45], [1.45, 0.45], [1.5, 0.78], [1.95, 0.78], [2.1, 0.62], [2.1, 0]];
  const stk = (n: number, at: (t: number) => [number, number, number], len: number) => {   // t → x, z, Winkel der Querachse
    const pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = []; for (let i = 0; i <= n; i++) { const [x, z, a] = at(i / n); for (let k = 0; k < prof.length - 1; k++) { const [u0, y0] = prof[k], [u1, y1] = prof[k + 1], q = Math.hypot(u1 - u0, y1 - y0); for (const [u, y] of [[u0, y0], [u1, y1]]) { pos.push(x + Math.cos(a) * u, y, z + Math.sin(a) * u); uv.push(i / n * len / 64, u / 32); nor.push(-(y1 - y0) / q * Math.cos(a), (u1 - u0) / q, -(y1 - y0) / q * Math.sin(a)); } } }
    const w = (prof.length - 1) * 2; for (let i = 0; i < n; i++) for (let k = 0; k < w; k += 2) { const a = i * w + k; idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); } return geo(pos, nor, uv, idx);
  };
  const N = [5, 8, 12][o.bau.s], G = 0.012;
  for (const s of [0, 1]) for (let k = 0; k < 4; k++) o.geo('holz', stk(N, t => { const a = -Math.PI / 2 + s * Math.PI + (k + G + t * (1 - 2 * G)) * Math.PI / 4; return [(s ? -1 : 1) * l / 2 + Math.cos(a) * r, Math.sin(a) * r, a]; }, r * Math.PI / 4), 0, 0, 0, 0xf0c890, { fest: true });
  const n = Math.max(1, Math.round(l / 14)), d = l / n; for (const s of [0, 1]) for (let k = 0; k < n; k++) o.geo('holz', stk(1, t => { const u = -l / 2 + (k + G + t * (1 - 2 * G)) * d; return [s ? -u : u, s ? r : -r, -Math.PI / 2 + s * Math.PI]; }, d), 0, 0, 0, 0xf0c890);
}
const raeder = (o: Ort, w: number, f: number) => { for (const x of [-w, w]) for (const z of [-1.2, 1.2]) { o.stab('lack', 0.75, 0.45, x, 0.75, z, f, { rx: Math.PI / 2, seg: 16 }); o.stab('metall', 0.2, 0.6, x, 0.75, z, FARBE.stahl, { rx: Math.PI / 2, seg: 8 }); } };
export function lok(o: Ort, f: number): void {
  o.box('holz', 7.4, 0.9, 2.8, 0.3, 0, 1.5, 0); raeder(o, 2.2, FARBE.dunkel); o.stab('lack', 1.15, 4.2, 1.2, 3, 0, f, { rz: Math.PI / 2 }); o.box('lack', 2.6, 3.4, 2.7, 0.3, -2.1, 3.5, 0, f); o.box('lack', 3.4, 0.5, 3.3, 0.22, -2.1, 5.4, 0, FARBE.senf); o.stab('lack', 0.42, 1.6, 2.4, 4.6, 0, FARBE.dunkel, { r2: 0.6 }); o.kugel('metall', 0.5, 0.8, 4.2, 0, FARBE.messing); o.stab('metall', 0.95, 0.2, 3.35, 3, 0, FARBE.messing, { rz: Math.PI / 2 });
  for (const s of [-1, 1]) o.box('papier', 1.3, 1.2, 0.1, 0.04, -2.1, 4.1, s * 1.36, 0xbfe0ea); o.stab('metall', 0.45, 0.3, 3.9, 1.5, 0, FARBE.stahl, { rz: Math.PI / 2 });
}
export function wagen(o: Ort, f: number, art: number): void {
  o.box('holz', 6.4, 0.9, 2.8, 0.3, 0, 1.5, 0); raeder(o, 1.9, FARBE.dunkel); for (const s of [-1, 1]) o.stab('metall', 0.45, 0.3, s * 3.4, 1.5, 0, FARBE.stahl, { rz: Math.PI / 2 });
  if (art === 0) { for (const s of [-1, 1]) { o.box('lack', 6, 1.5, 0.4, 0.15, 0, 2.6, s * 1.2, f); o.box('lack', 0.4, 1.5, 2.4, 0.15, s * 2.8, 2.6, 0, f); } [0xf2c94c, 0xd0492f, 0x5d88a8, 0x8ba592].forEach((c, i) => o.kugel('plastik', 0.78, -1.9 + i * 1.25, 3.1 + (i % 2) * 0.25, (i % 2 - 0.5) * 0.6, c)); }
  else if (art === 1) { for (let i = 0; i < 5; i++) o.stab('holz', 0.5, 5.6, 0, 2.45 + (i > 2 ? 0.85 : 0), i > 2 ? (i - 3.5) * 1 : (i - 1) * 1, FARBE.nuss, { rz: Math.PI / 2, seg: 10 }); }
  else { o.box('lack', 5.6, 2.8, 2.6, 0.3, 0, 3.3, 0, f); o.box('lack', 6.2, 0.5, 3, 0.22, 0, 4.9, 0, FARBE.creme); for (const s of [-1, 1]) for (const x of [-1.6, 0, 1.6]) o.box('papier', 1, 1, 0.1, 0.04, x, 3.7, s * 1.31, 0xbfe0ea); }
}

// ---------------------------------------------------------------- Einzelstücke
export function roboter(o: Ort, f: number): void {
  for (const s of [-1, 1]) { o.box('metall', 2.2, 1.2, 3.4, 0.4, s * 1.7, 0.6, 0.4, 0x8f979e); o.box('metall', 1.5, 2.4, 1.6, 0.35, s * 1.7, 2.2, 0, FARBE.stahl); o.stab('metall', 0.6, 3.6, s * 4.1, 7, 0, FARBE.stahl, { rz: s * 0.25 }); o.kugel('lack', 0.95, s * 3.6, 8.7, 0, f); o.geo('lack', o.bau.cache('greif', () => new THREE.TorusGeometry(0.75, 0.28, 8, 14, 4.4)), s * 4.6, 4.9, 0, f, { rz: 2.5 }); o.stab('lack', 0.62, 0.5, s * 1, 12.6, 1.95, 0xfdf6d8, { rx: Math.PI / 2 }); o.stab('lack', 0.3, 0.56, s * 1, 12.6, 2, 0x1d1c1e, { rx: Math.PI / 2 }); o.stab('metall', 0.6, 0.7, s * 2.6, 12.3, 0, FARBE.stahl, { rz: Math.PI / 2 }); }
  o.box('metall', 6, 5.8, 4, 0.6, 0, 6.4, 0, f === FARBE.petrol ? 0x6b94a8 : 0xc77b58); o.box('lack', 4, 2.4, 0.3, 0.14, 0, 7.2, 2, FARBE.creme); [FARBE.terra, FARBE.senf, FARBE.salbei].forEach((c, i) => o.kugel('plastik', 0.42, -1.2 + i * 1.2, 7.2, 2.2, c)); o.box('metall', 4.8, 4, 3.8, 0.6, 0, 11.9, 0, FARBE.stahl); for (let i = 0; i < 4; i++) o.box('lack', 0.4, 0.8, 0.2, 0.08, -0.9 + i * 0.6, 10.9, 1.92, FARBE.dunkel); o.stab('metall', 0.14, 2, 0, 14.6, 0, FARBE.stahl, { seg: 6 }); o.kugel('plastik', 0.6, 0, 15.8, 0, FARBE.terra);
}
export function xylophon(o: Ort): void {
  const f = [0xc9473a, 0xdd7f45, 0xe2a23c, 0xc6bb4e, 0x6f9c62, 0x4c97a0, 0x3f6f9c, 0x7a5c94]; for (const s of [-1, 1]) o.box('holz', 25, 1.4, 1.4, 0.35, 0, 0.9, s * 3.4, 0xffffff, { ry: s * 0.07 });
  f.forEach((c, i) => { const l = 11.5 - i * 0.62, x = -10.4 + i * 3; o.box('metall', 2.5, 0.45, l, 0.2, x, 1.95, 0, new THREE.Color(c).lerp(new THREE.Color(0xffffff), 0.08)); for (const s of [-1, 1]) o.kugel('metall', 0.28, x, 2.25, s * (l / 2 - 1.2), FARBE.stahl, { seg: 8 }); });
  const k = o.at(2, 2.4, 0.5, 0.5, 0, 0.03); k.stab('holz', 0.26, 13, 0, 0.5, 0, 0xffffff, { rz: Math.PI / 2 }); k.kugel('lack', 0.95, 6.8, 0.7, 0, FARBE.terra);
}
export function kreisel(o: Ort, f: number, g: number): void { const k = o.bau.rund, q = o.at(0, 0.1, 0, 0.6, 0, 0.5); q.geo('lack', dreh([[0, 0], [0.25, 0.3], [3.1, 2.6], [3.3, 3.2], [0.8, 4], [0.45, 5.4], [0.5, 6], [0, 6]], k, 0.3), 0, 0, 0, f); q.geo('lack', new THREE.TorusGeometry(3.18, 0.22, 8, k + 6), 0, 2.9, 0, g, { rx: Math.PI / 2 }); }
export function globus(o: Ort, r: number): void {
  const k = o.bau.rund; o.geo('holz', dreh([[0, 0], [r * 0.62, 0], [r * 0.62, 0.8], [0.8, 1.8], [0.6, 4], [0, 4]], k, 0.3), 0, 0, 0, FARBE.nuss); const q = o.at(0, r + 3.6, 0, 0.5, 0, 0.4); q.geo('metall', new THREE.TorusGeometry(r + 0.9, 0.28, 8, k + 10, Math.PI), 0, 0, 0, FARBE.messing, { rz: -Math.PI / 2 }); q.stab('metall', 0.2, r * 2 + 2, 0, 0, 0, FARBE.messing, { seg: 6 });
  const g = new THREE.SphereGeometry(r, [18, 36, 64][o.bau.s], [12, 24, 40][o.bau.s]), p = g.attributes.position, c = new Float32Array(p.count * 3), m = new THREE.Color(0x3f7f9e), l = new THREE.Color(0xb9a75e), w = new THREE.Color(0xf2efe4);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r, n = Math.sin(x * 3.1 + 1) * Math.cos(z * 2.7) + 0.6 * Math.sin(y * 5 + x * 4) + 0.35 * Math.sin(z * 9 + y * 6), q2 = Math.abs(y) > 0.9 ? w : n > 0.35 ? l : m; c.set([q2.r, q2.g, q2.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); q.geo('plastik', g, 0, 0, 0);
}
/** Aufgeschlagenes Malbuch. */
export function malbuch(o: Ort, w: number): void {
  const h = w * 0.667, n = [8, 14, 24][o.bau.s], pos: number[] = [], uv: number[] = [], idx: number[] = [], r = px(2, 742, 764, 508);
  for (let i = 0; i <= n; i++) { const u = i / n, d = Math.abs(u - 0.5) * 2, y = 0.35 + 1.1 * Math.pow(Math.sin(Math.min(1, d * 1.12) * Math.PI * 0.86), 0.7) * (1 - d * 0.35); pos.push((u - 0.5) * w, y, -h / 2, (u - 0.5) * w, y, h / 2); uv.push(r[0] + u * (r[2] - r[0]), r[3], r[0] + u * (r[2] - r[0]), r[1]); } for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  o.geo('bild', geo(pos, null, uv, idx), 0, 0, 0); for (const s of [-1, 1]) o.box('papier', w / 2 - 0.2, 0.7, h - 0.2, 0.15, s * w / 4, 0.4, 0, 0xece3cf); o.box('lack', w + 1, 0.24, h + 0.8, 0.1, 0, 0.12, 0, FARBE.salbei);
}
export function stiftebecher(o: Ort, f: number): void { const k = o.bau.rund; o.geo('lack', o.bau.cache('becher', () => dreh([[0, 0], [2.6, 0], [2.7, 7], [2.4, 7], [2.3, 0.6], [0, 0.6]], k, 0.2)), 0, 0, 0, f); const R = zufall(f); for (let i = 0; i < 7; i++) { const a = i * 0.9; stift(o.at(Math.cos(a) * 1.1, 5.4, Math.sin(a) * 1.1, a, 0, 1.36 + R() * 0.1), 9 + R() * 3, BUNT[i], 0.42); } }
export function tafelbild(o: Ort, w: number, h: number, x: number, y: number, pw: number, ph: number, ry = 0): void { o.geo('bild', rbox(w, h, 0.18, 0.06, 1, { pz: px(x + 2, y + 2, pw - 4, ph - 4), rest: px(1540, 4, 8, 8) }), 0, 0, 0.1, 0xffffff, { rz: ry }); }

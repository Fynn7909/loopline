import * as THREE from 'three';
import { Bau, dreh, fbox, geo, Ort, platte, px, rbox, schlauch, zufall, type Mat, type Seiten } from './kit.ts';

/** Möbel und Raumteile. Jedes Möbel: Ursprung am Boden in der Mitte, Vorderseite zeigt nach +z. */
export const FARBE = { creme: 0xf4eee3, weiss: 0xf7f4ee, salbei: 0x8ba592, petrol: 0x33566b, terra: 0xc9603a, senf: 0xe2a23c, rosa: 0xd98f7a, nuss: 0xb9794a, dunkel: 0x2b2f35, messing: 0xd9a95a, stahl: 0xc9ced4, papier: 0xf3ead6 } as const;

// ---------------------------------------------------------------- Bücher
/** Buch liegend: Breite in x (Rücken bei -x), Höhe des Buchs in z, Dicke in y, Unterkante y = 0. */
export function buch(o: Ort, nr: number, w: number, h: number, d: number): void {
  const cx = (nr % 4) * 512, cy = Math.floor(nr / 4) * 682, deckel = px(cx + 80, cy + 2, 430, 676), grund = px(cx + 84, cy + 300, 12, 60), ruecken = px(cx + 2, cy + 2, 68, 676), k = Math.max(0.16, Math.min(0.32, d * 0.12)), b = o.bau;
  if (b.sparsam) {
    const c = (n: string, f: () => THREE.BufferGeometry) => b.cache(`buch${nr},${w},${h},${d.toFixed(2)},${n}`, f), q = (sn: Seiten) => (b.s === 2 ? fbox(w, k, h, k * 0.45, sn) : rbox(w, k, h, 0, 0, sn));
    o.geo('buch', c('o', () => q({ py: deckel, rest: grund })), 0, d - k / 2, 0); o.geo('buch', c('u', () => q({ ny: deckel, rest: grund })), 0, k / 2, 0); o.geo('buch', c('r', () => ruecken3d(k * 1.2, d, h, ruecken, b.s ? 1 : 0)), -w / 2, d / 2, 0);
    o.geo('bild', c('s', () => rbox(w - k * 3, d - k * 2, h - k * 3, 0, 0, { px: px(4, 1270, 760, 60), pz: px(4, 1340, 760, 60), nz: px(4, 1400, 760, 60), rest: px(4, 1270, 60, 60) })), -k * 0.2, d / 2, 0); return;
  }
  const s = b.s ? b.kante : 0, c = (n: string, f: () => THREE.BufferGeometry) => b.cache(`buch${nr},${w},${h},${d.toFixed(2)},${n}`, f);
  o.geo('buch', c('o', () => rbox(w, k, h, k * 0.45, s, { py: deckel, rest: grund })), 0, d - k / 2, 0);
  o.geo('buch', c('u', () => rbox(w, k, h, k * 0.45, s, { ny: deckel, rest: grund })), 0, k / 2, 0);
  // Rücken: Das Bild steht hochkant, der Titel läuft in Buchhöhe (z).
  o.geo('buch', c('r', () => ruecken3d(k * 1.2, d, h, ruecken, b.s)), -w / 2, d / 2, 0);
  o.geo('bild', c('s', () => rbox(w - k * 3, d - k * 2, h - k * 3, 0.04, b.s === 2 ? 1 : 0, { px: px(4, 1270, 760, 60), pz: px(4, 1340, 760, 60), nz: px(4, 1400, 760, 60), rest: px(4, 1270, 60, 60) })), -k * 0.2, d / 2, 0);
}
/** Leicht gewölbter Buchrücken, Titel entlang z. */
function ruecken3d(t: number, d: number, h: number, r: [number, number, number, number], s: number): THREE.BufferGeometry {
  const n = [3, 5, 8][s], pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= n; i++) { const a = (i / n - 0.5) * Math.PI, x = -Math.cos(a) * t, y = Math.sin(a) * d / 2, u = r[0] + (r[2] - r[0]) * (i / n); pos.push(x, y, -h / 2, x, y, h / 2); uv.push(u, r[3], u, r[1]); }
  for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  return geo(pos, null, uv, idx);
}
/** Buch stehend im Regal, Rücken nach +z, linke Kante bei x. Gibt die Dicke zurück. */
export function buchStehend(o: Ort, nr: number, x: number, y: number, z: number, w: number, h: number, d: number, kipp = 0): void {
  // Buchachsen: Rücken (-x) zeigt nach vorn (+z), Buchhöhe (z) nach unten, damit der Titel richtig herum steht, Dicke (y) nach rechts.
  const r = o.at(x, y, z, 0, 0, kipp), m = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, -1, 0)).setPosition(0, h / 2, 0);
  buch(new Ort(o.bau, o.name, r.m.clone().multiply(m)), nr, w, h, d);
}

// ---------------------------------------------------------------- Raum
export interface Raum { x0: number; x1: number; z0: number; z1: number; y0: number; y1: number; fenster: { z: number; b: number; y0: number; y1: number } }
/** Rechteck aus Eckpunkt und zwei Kanten; Normale = u × v. */
function viereck(p: THREE.Vector3, u: THREE.Vector3, v: THREE.Vector3, uv: (a: number, b: number) => [number, number]): THREE.BufferGeometry {
  const lu = u.length(), lv = v.length(), q = [p, p.clone().add(u), p.clone().add(u).add(v), p.clone().add(v)];
  return geo(q.flatMap(a => [a.x, a.y, a.z]), null, [uv(0, 0), uv(lu, 0), uv(lu, lv), uv(0, lv)].flat(), [0, 1, 2, 0, 2, 3]);
}
export function huelle(b: Bau, r: Raum, f: { tapete: number; paneel: number; leiste: number; decke: number }): void {
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), id = new THREE.Matrix4(), KAC = 46, M = 46;
  const waende: [string, THREE.Vector3, THREE.Vector3][] = [['Nord', V(r.x0, 0, r.z0), V(1, 0, 0)], ['Ost', V(r.x1, 0, r.z0), V(0, 0, 1)], ['Süd', V(r.x1, 0, r.z1), V(-1, 0, 0)], ['West', V(r.x0, 0, r.z1), V(0, 0, -1)]];
  waende.forEach(([n, p, u], i) => {
    const L = i % 2 ? r.z1 - r.z0 : r.x1 - r.x0, wand = (a0: number, a1: number, y0: number, y1: number) => b.add('Wand ' + n, 'wand', viereck(p.clone().addScaledVector(u, a0).setY(y0), u.clone().multiplyScalar(a1 - a0), V(0, y1 - y0, 0), (a, c) => [(a0 + a) / M, (y0 + c) / M]), id, f.tapete, { ao: false });
    const top = r.y0 + KAC;
    if (n === 'West') {
      const w = r.fenster, a = r.z1 - (w.z + w.b / 2), c = r.z1 - (w.z - w.b / 2); wand(0, a, top, r.y1); wand(c, L, top, r.y1); wand(a, c, top, w.y0); wand(a, c, w.y1, r.y1);
      const X = r.x0, t = 9, z0 = w.z - w.b / 2, z1 = w.z + w.b / 2, uv = (): [number, number] => [0.02, 0.02];   // Laibung
      for (const g of [viereck(V(X, w.y0, z0), V(-t, 0, 0), V(0, 0, w.b), uv), viereck(V(X, w.y1, z1), V(-t, 0, 0), V(0, 0, -w.b), uv), viereck(V(X - t, w.y0, z0), V(t, 0, 0), V(0, w.y1 - w.y0, 0), uv), viereck(V(X, w.y0, z1), V(-t, 0, 0), V(0, w.y1 - w.y0, 0), uv)]) b.add('Laibung', 'matt', g, id, f.decke, { ao: false });
    } else wand(0, L, top, r.y1);
    // Holzpaneel: Bretter mit Nut
    const N = Math.round(L / 9.2), bw = L / N, pos: number[] = [], nor: number[] = [], idx: number[] = [], inn = u.clone().cross(V(0, 1, 0));
    const pts: [number, number][] = [[0, -0.1], [0.35, 0.35], [bw - 0.35, 0.35], [bw, -0.1]];
    for (let k = 0; k < N; k++) for (let g = 0; g < 3; g++) {
      const [a0, d0] = pts[g], [a1, d1] = pts[g + 1], l = Math.hypot(a1 - a0, d1 - d0), nv = inn.clone().multiplyScalar((a1 - a0) / l).addScaledVector(u, -(d1 - d0) / l), base = pos.length / 3;
      for (const [a, d, y] of [[a0, d0, r.y0], [a1, d1, r.y0], [a1, d1, top], [a0, d0, top]]) { const q = p.clone().addScaledVector(u, k * bw + a).addScaledVector(inn, d); pos.push(q.x, y, q.z); nor.push(nv.x, nv.y, nv.z); }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    b.add('Paneel ' + n, 'lack', geo(pos, nor, null, idx), id, f.paneel, { ao: false });
    const o = b.at('Leisten ' + n, p.x + u.x * L / 2, 0, p.z + u.z * L / 2, Math.atan2(inn.x, inn.z));
    // Fußleiste an der Tür aussparen
    const tuer = n === 'Ost' ? [-TUER.z - TUER.b / 2 - 5, -TUER.z + TUER.b / 2 + 5] : null;
    for (const [a, c] of tuer ? [[-L / 2, -tuer[1]], [-tuer[0], L / 2]] : [[-L / 2, L / 2]]) {
      const m = (a + c) / 2, w = c - a;
      o.box('lack', w, 5.6, 1.1, 0.35, m, r.y0 + 2.8, 0.9, f.leiste); o.stab('lack', 0.45, w, m, r.y0 + 0.4, 1.6, f.leiste, { rz: Math.PI / 2, seg: 8 });
    }
    o.box('lack', L, 1.5, 1.8, 0.4, 0, top + 0.4, 0.9, f.leiste); o.box('lack', L, 3.2, 3.2, 0.9, 0, r.y1 - 1.6, 1.4, f.decke);
  });
  b.add('Decke', 'matt', viereck(V(r.x0, r.y1, r.z0), V(r.x1 - r.x0, 0, 0), V(0, 0, r.z1 - r.z0), () => [0, 0]), id, f.decke, { ao: false });
}

export function fenster(b: Bau, r: Raum): void {
  const w = r.fenster, H = w.y1 - w.y0, o = b.at('Fenster', r.x0, w.y0, w.z, Math.PI / 2), c = FARBE.weiss;
  // Bekleidung und Fensterbank
  for (const s of [-1, 1]) o.box('lack', 5, H + 6, 1.4, 0.45, s * (w.b / 2 + 2.2), H / 2, 0.7, c);
  o.box('lack', w.b + 12, 6, 1.8, 0.5, 0, H + 2.6, 0.9, c); o.box('lack', w.b + 14, 1.8, 15, 0.6, 0, -0.7, 2.5, c); o.box('lack', w.b + 6, 3, 1.2, 0.4, 0, -3, 0.7, c);
  for (const s of [-1, 1]) {   // zwei Flügel mit Sprossen
    const fl = o.at(s * w.b / 4, H / 2, -5), bw = w.b / 2 - 0.6;
    for (const t of [-1, 1]) { fl.box('lack', 3.6, H - 1, 3, 0.5, t * (bw / 2 - 1.8), 0, 0, c); fl.box('lack', bw - 7, 3.6, 3, 0.5, 0, t * (H / 2 - 2.3), 0, c); }
    fl.box('lack', bw - 7, 1.3, 1.8, 0.4, 0, H * 0.17, 0, c); fl.box('lack', 1.3, H - 8, 1.8, 0.4, 0, 0, 0, c);
    fl.box('glas', bw - 6, H - 7, 0.25, 0.05, 0, 0, -0.3, 0xcfe0e6, { fest: false, kante: 1 });
  }
  const g = o.at(1.4, H * 0.46, -2.6); g.box('metall', 1.3, 4, 0.5, 0.2, 0, 0, 0, FARBE.stahl); g.stab('metall', 0.42, 6, 0, -2.6, 0.9, FARBE.stahl, { seg: 10 });
  // Vorhangstange mit Ringen
  const st = b.at('Vorhangstange', r.x0 + 7, w.y1 + 10, w.z); const L = w.b + 62; st.stab('metall', 0.75, L, 0, 0, 0, FARBE.messing, { rx: Math.PI / 2, seg: 14 });
  for (const s of [-1, 1]) { st.kugel('metall', 1.8, 0, 0, s * (L / 2 + 1), FARBE.messing); st.box('metall', 8, 0.8, 1, 0.3, -3.4, 0, s * (L / 2 - 6), FARBE.messing); }
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) st.geo('metall', b.cache('ring', () => new THREE.TorusGeometry(1.25, 0.2, [3, 5, 6][b.s], [8, 12, 14][b.s])), 0, -0.4, s * (w.b / 2 + 4 + i * 2.9), FARBE.messing, { schatten: false });
}
/** Gerafftes Tuch, hängt von y1 nach y0; in der yz-Ebene bei x = 0. */
export function vorhang(b: Bau, name: string, x: number, z0: number, z1: number, y0: number, y1: number, farbe: number, seed: number): void {
  const fal = 8, nx = fal * [5, 8, 12][b.s], ny = [4, 10, 18][b.s], pos: number[] = [], uv: number[] = [], idx: number[] = [], R = zufall(seed), ph = Array.from({ length: fal + 1 }, () => R());
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const u = i / nx, v = j / ny, k = u * fal, n = Math.floor(k), a = ph[n % 9] * 0.6 + 0.7, amp = (0.9 + 1.5 * Math.min(1, (1 - v) * 1.6)) * a, w = Math.sin(k * Math.PI * 2 + Math.sin(v * 2.4 + ph[n % 9] * 5) * 0.5);
    pos.push(x + w * amp + Math.sin(v * 3 + u * 4) * 0.35, y0 + (y1 - y0) * v, z0 + (z1 - z0) * (u + 0.018 * Math.sin(k * Math.PI * 4) * (1 - v * 0.5)) + (u - 0.5) * (1 - v) * (1 - v) * 3); uv.push(u * 70 / 64, v * (y1 - y0) / 32);
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, c = a + nx + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
  b.add(name, 'vorhang', geo(pos, null, uv, idx), new THREE.Matrix4(), farbe, { ao: false });
}

export const TUER = { z: -53, b: 54, h: 128 };
export function tuer(o: Ort): void {
  const { b, h } = TUER, c = FARBE.weiss;
  for (const s of [-1, 1]) o.box('lack', 5.5, h + 5, 1.8, 0.5, s * (b / 2 + 2.4), (h + 5) / 2, 0.9, c);
  o.box('lack', b + 13, 6.5, 2.2, 0.6, 0, h + 3.2, 1.1, c); o.box('lack', b, h, 1.6, 0.3, 0, h / 2, 0.5, 0xefe8da);
  for (const [y, H] of [[34, 52], [94, 54]]) {   // Füllungen: Rahmen und erhabene Tafel
    const w = b - 16; for (const s of [-1, 1]) { o.box('lack', 1.6, H, 1.2, 0.5, s * w / 2, y, 1.4, c); o.box('lack', w + 1.6, 1.6, 1.2, 0.5, 0, y + s * H / 2, 1.4, c); }
    o.box('lack', w - 8, H - 8, 1.2, 0.5, 0, y, 1.2, 0xf3ecdf);
  }
  const g = o.at(-b / 2 + 5, 66, 1.4); g.box('metall', 2.8, 13, 0.5, 0.25, 0, -1.5, 0.2, FARBE.stahl); g.stab('metall', 0.55, 3.2, 0, 2, 1.6, FARBE.stahl, { rx: Math.PI / 2, seg: 10 });
  g.geo('metall', schlauch([[0, 2, 3], [1.2, 2, 3.4], [5, 2, 3.4], [8, 1.7, 3.2]], 0.62, [8, 12, 18][o.bau.s], 10), 0, 0, 0, FARBE.stahl); g.kugel('metall', 0.64, 8, 1.7, 3.2, FARBE.stahl); g.stab('gummi', 0.5, 0.2, 0, -4.6, 0.5, 0x15171a, { rx: Math.PI / 2, seg: 10 });
  for (const y of [18, 108]) o.stab('metall', 0.7, 6, b / 2 - 0.3, y, 1.8, FARBE.stahl, { seg: 8 });
  o.box('holz', b + 2, 0.5, 5, 0.2, 0, 0.25, 1, FARBE.nuss);
}
export function steckdose(o: Ort): void { o.box('plastik', 5.2, 5.2, 0.7, 0.35, 0, 0, 0.3, FARBE.weiss); o.geo('plastik', o.bau.cache('dose', () => dreh([[0, 0.1], [1.6, 0.1], [1.75, 0.8], [2.05, 0.8], [2.05, 0]], 20)), 0, 0, 0.35, FARBE.weiss, { rx: Math.PI / 2 }); for (const s of [-1, 1]) o.stab('gummi', 0.2, 0.1, s * 0.75, 0, 0.5, 0x202226, { rx: Math.PI / 2, seg: 8 }); }
export function schalter(o: Ort): void { o.box('plastik', 5.2, 5.2, 0.7, 0.35, 0, 0, 0.3, FARBE.weiss); o.box('plastik', 3.8, 3.8, 0.6, 0.25, 0, 0, 0.75, 0xfffcf4, { rx: 0.06 }); }

// ---------------------------------------------------------------- Möbel
/** Vierkantbein, unten schmaler. */
const bein = (o: Ort, mat: Mat, x: number, z: number, h: number, r: number, f: number) => o.stab(mat, r * 0.68, h, x, h / 2, z, f, { r2: r, seg: 14 });

/** Bett 148 × 72. Unterkante der Seiten bei `frei`; Kopfende bei -x, Wand bei +z. Gibt die Höhe der Matratze zurück. */
export function bett(o: Ort, frei: number): number {
  const L = 148, B = 72, h = 12, k = 0xffffff, y = frei + h / 2, top = frei + 22;
  for (const s of [-1, 1]) o.box('holz', L - 6, h, 2.6, 0.7, 0, y, s * (B / 2 - 1.6), k);
  for (const [s, H, n] of [[-1, 82, 7], [1, 52, 4]]) {   // Kopf- und Fußteil mit gerundeten Pfosten
    const x = s * (L / 2 - 2.6);
    for (const t of [-1, 1]) { o.box('holz', 5, H, 5, 1.4, x, H / 2, t * (B / 2 - 2.6), k); o.kugel('lack', 2.6, x, H + 1.6, t * (B / 2 - 2.6), FARBE.senf); }
    o.box('holz', 2.6, 8, B - 9, 1.1, x, H - 6, 0, k); o.box('holz', 2.8, 9, B - 9, 1, x, frei + 4.5, 0, k);
    const y0 = frei + 8, y1 = H - 9; for (let i = 0; i < n + 2; i++) o.box('holz', 1.5, y1 - y0, 4.2, 0.6, x, (y0 + y1) / 2, (i - (n + 1) / 2) * (B - 16) / (n + 1), k);
  }
  // Lattenrost: von unten gut zu sehen
  for (let i = 0; i < 17; i++) o.box('holz', 4.6, 1, B - 8, 0.35, -L / 2 + 11 + i * 7.9, frei + 8.6, 0, 0xfff1dc, { schatten: i % 2 === 0 });
  for (const s of [-1, 1]) o.box('holz', L - 8, 2.2, 2, 0.4, 0, frei + 7, s * (B / 2 - 4), 0xf0d8b4); o.box('holz', L - 8, 4, 2.6, 0.5, 0, frei + 6, 0, 0xf0d8b4);
  o.box('papier', L - 10, 13, B - 10, 3.2, 0, top - 6.5, 0, 0xf1eadc, { kante: [2, 3, 5][o.bau.s] });
  for (const s of [-1, 1]) o.geo('stoff', schlauch([[-L / 2 + 8, 0, 0], [0, 0, 0], [L / 2 - 8, 0, 0]], 0.4, 4, 6), 0, top - 2.6, s * (B / 2 - 5.1), FARBE.rosa);
  return top;
}

export function schreibtisch(o: Ort, w: number, h: number, d: number): void {
  o.box('holz', w, 2.4, d, 0.8, 0, h - 1.2, 0); o.box('lack', w - 8, 4, 1.4, 0.4, 0, h - 4.4, -d / 2 + 4, FARBE.creme); o.box('lack', w - 34, 3.6, 1.4, 0.4, -12, h - 4.2, d / 2 - 3, FARBE.creme);
  for (const z of [-1, 1]) bein(o, 'lack', -w / 2 + 4.5, z * (d / 2 - 4.5), h - 2.4, 2, FARBE.creme);
  const c = o.at(w / 2 - 14.5, 0, 0), H = h - 2.4;   // Schubladenblock
  c.box('lack', 25, H - 3.5, d - 5, 0.6, 0, (H + 3.5) / 2, 0, FARBE.creme); c.box('lack', 22, 4, d - 9, 0.4, 0, 2, 0, 0xcfc6b5);
  const f = [FARBE.salbei, FARBE.creme, FARBE.senf]; for (let i = 0; i < 3; i++) { const y = H - 7 - i * 12.6; c.box('lack', 22.4, 11.6, 1.4, 0.45, 0, y, d / 2 - 2.2, f[i]); c.kugel('lack', 1.15, 0, y, d / 2 - 0.4, FARBE.nuss); c.stab('metall', 0.5, 1.4, 0, y, d / 2 - 1.4, FARBE.stahl, { rx: Math.PI / 2, seg: 8 }); }
}
export function stuhl(o: Ort): void {
  const k = 0xffffff, h = 28, w = 25; o.box('holz', w, 2, w - 1, 0.95, 0, h, 0, k); o.box('stoff', w - 4, 1.8, w - 5, 0.9, 0, h + 1.6, 0.3, FARBE.terra, { kante: 3 });
  for (const x of [-1, 1]) { o.stab('holz', 0.95, h, x * (w / 2 - 2), h / 2, w / 2 - 2.4, k, { r2: 1.45, seg: 14, rz: x * 0.05 }); o.stab('holz', 0.95, 60, x * (w / 2 - 2), 29, -w / 2 + 1.6, k, { r2: 1.25, seg: 14, rx: -0.07 }); o.stab('holz', 0.6, w - 5, x * (w / 2 - 1.5), 12, -0.4, k, { rx: Math.PI / 2, seg: 10 }); }
  o.stab('holz', 0.6, w - 4, 0, 14.5, 0, k, { rz: Math.PI / 2, seg: 10 }); for (const [y, H] of [[54, 7], [43, 4.5]]) o.box('holz', w - 2, H, 1.5, 0.65, 0, y, -w / 2 - 0.2 - (y - 30) * 0.07, k);
}
export function schrank(o: Ort, w: number, h: number, d: number): void {
  const c = FARBE.creme; o.box('lack', w, h - 6, d, 0.8, 0, h / 2 + 2, 0, c); o.box('lack', w + 4, 3.6, d + 3, 1.3, 0, h + 0.6, 0.6, FARBE.weiss); o.box('lack', w + 1.5, 3, d + 1.5, 0.7, 0, 6, 0.4, FARBE.weiss);
  for (const x of [-1, 1]) for (const z of [-1, 1]) o.kugel('holz', 2.6, x * (w / 2 - 4), 2.4, z * (d / 2 - 4), FARBE.nuss);
  for (const s of [-1, 1]) {
    const t = o.at(s * (w / 4 - 0.3), 0, d / 2 + 0.6), W = w / 2 - 2.4; t.box('lack', W, h - 16, 1.4, 0.45, 0, h / 2 + 3, 0, FARBE.salbei);
    for (const [y, H] of [[h * 0.3, h * 0.34], [h * 0.74, h * 0.36]]) { t.box('lack', W - 8, H, 1, 0.45, 0, y, 0.8, 0x9ab3a0); for (const q of [-1, 1]) { t.box('lack', 1.1, H + 1, 1.2, 0.5, q * (W / 2 - 3.6), y, 0.9, FARBE.salbei); t.box('lack', W - 6.4, 1.1, 1.2, 0.5, 0, y + q * H / 2, 0.9, FARBE.salbei); } }
    t.kugel('metall', 1.3, -s * (W / 2 - 1.9), h * 0.51, 2, FARBE.messing);
  }
}
export function kommode(o: Ort, w: number, h: number, d: number, farbe: number = FARBE.weiss): void {
  o.box('lack', w, h - 7, d, 0.7, 0, h / 2 + 1.6, 0, farbe); o.box('holz', w + 2.5, 2, d + 2, 0.8, 0, h - 1, 0.4);
  for (const x of [-1, 1]) for (const z of [-1, 1]) bein(o, 'holz', x * (w / 2 - 3), z * (d / 2 - 3), 6, 1.5, FARBE.nuss);
  const H = (h - 11) / 3; for (let i = 0; i < 3; i++) { const y = 7 + H * (i + 0.5); o.box('lack', w - 4, H - 1.2, 1.4, 0.5, 0, y, d / 2 + 0.4, [FARBE.petrol, 0x54798a, 0x86a5ad][i]); for (const s of [-1, 1]) o.kugel('metall', 1.1, s * w * 0.24, y, d / 2 + 2, FARBE.messing); }
}
export function regal(o: Ort, w: number, h: number, d: number, fuellen: (fach: Ort, i: number, j: number, breite: number, hoehe: number) => void): void {
  const t = 1.8, reihen = 4, sp = 2, fh = (h - 6 - t) / reihen, fw = (w - t) / sp;
  for (const x of [-w / 2 + t / 2, 0, w / 2 - t / 2]) o.box('holz', t, h - 1.5, d, 0.4, x, h / 2 - 0.7, 0); for (let j = 0; j <= reihen; j++) o.box('holz', w + (j === reihen ? 2.4 : -t * 1.2), t, d + (j === reihen ? 1.2 : -0.3), 0.4, 0, 5.1 + j * fh, 0);
  o.box('lack', w - 1, h - 5, 0.8, 0.2, 0, h / 2 + 1.5, -d / 2 + 0.7, 0xd9e0d6); o.box('holz', w - 2, 4, 1.4, 0.3, 0, 2, d / 2 - 2.4);
  for (let j = 0; j < reihen; j++) for (let i = 0; i < sp; i++) fuellen(o.at(-w / 2 + t + i * fw, 5.1 + t / 2 + j * fh, 0), i, j, fw - t, fh - t);
}
/** Spielzeugkiste mit offenem Deckel. */
export function truhe(o: Ort, w: number, h: number, d: number): void {
  const f = FARBE.terra; for (const s of [-1, 1]) { o.box('lack', w, h, 1.6, 0.5, 0, h / 2 + 1, s * (d / 2 - 0.8), f); o.box('lack', 1.6, h, d - 2, 0.5, s * (w / 2 - 0.8), h / 2 + 1, 0, f); o.box('holz', 3.6, h + 1.4, d + 1, 0.6, s * (w / 2 - 5), h / 2 + 1, 0); }
  o.box('lack', w - 2, 1.4, d - 2, 0.3, 0, 2, 0, 0x7d3a24); o.box('holz', w + 2, 1.8, d + 1, 0.7, 0, h + d * 0.42, -d / 2 - 2.6, 0xffffff, { rx: -1.28 });
  o.geo('bild', o.bau.cache('truhenstern', () => rbox(9, 9, 0.5, 0.2, 1, { pz: px(1792, 1792, 256, 256), rest: px(1800, 1796, 6, 6) })), 0, h / 2 + 1, d / 2 + 0.1);
}
export function tischlampe(o: Ort, farbe: number): void {
  const k = o.bau.rund; o.geo('lack', o.bau.cache('lfuss', () => dreh([[0, 0], [5, 0], [5, 0.9], [1.2, 1.8], [0, 1.8]], k, 0.5)), 0, 0, 0, farbe);
  o.geo('metall', schlauch([[0, 1.6, 0], [0, 9, 0], [-2.5, 18, 0], [2, 25, 0], [8, 28, 0]], 0.45, [10, 20, 30][o.bau.s], 8), 0, 0, 0, FARBE.messing);
  const s = o.at(9.5, 27, 0, 0, 0, 0.5); s.geo('lack', o.bau.cache('lschirm', () => dreh([[1.2, 2.6], [1.6, 2.4], [5.4, -4], [5.1, -4], [1.3, 2.1], [0, 2.1]], k, 0.15)), 0, 0, 0, farbe); s.kugel('leucht', 1.7, 0, -1.6, 0, 0xffe2b0, { fest: false });
}
export function deckenlampe(o: Ort, hoch: number): void {
  // Reispapierkugel: `hoch` = Abstand der Kugelmitte zur Decke
  const R = 15, k = o.bau.rund; o.stab('papier', 0.28, hoch - R + 2, 0, hoch / 2 + R / 2, 0, 0xe6e0d4, { seg: 6 }); o.stab('lack', 2.6, 1.6, 0, hoch - 1, 0, FARBE.weiss);
  const pts: [number, number][] = []; const n = [12, 22, 40][o.bau.s]; for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + 0.16 + (Math.PI - 0.32) * i / n; pts.push([Math.cos(a) * (R + (i % 2 ? 0.16 : -0.1)), Math.sin(a) * R]); }
  o.geo('papier', dreh(pts, k, 0), 0, 0, 0, 0xfff6e4);
}
export function bilderrahmen(o: Ort, w: number, h: number, rect: [number, number, number, number], farbe: number, mat: Mat = 'holz'): void {
  for (const s of [-1, 1]) { o.box(mat, 1.5, h + 3, 1.4, 0.4, s * (w / 2 + 0.7), 0, 0.7, farbe); o.box(mat, w + 0.4, 1.5, 1.4, 0.4, 0, s * (h / 2 + 0.7), 0.7, farbe); }
  o.geo('bild', rbox(w + 0.4, h + 0.4, 0.4, 0.05, 1, { pz: rect, rest: px(1540, 4, 8, 8) }), 0, 0, 0.5);
}
export function wanduhr(o: Ort): void { o.geo('lack', o.bau.cache('uhr', () => dreh([[0, 0], [11.4, 0], [11.4, 1.8], [10.2, 2], [10, 1.2], [0, 1.2]], o.bau.rund + 8, 0.3)), 0, 0, 0, FARBE.petrol, { rx: Math.PI / 2 }); const g = new THREE.CircleGeometry(10.1, o.bau.rund + 8), u = g.attributes.uv, r = px(1612, 0, 360, 360); for (let i = 0; i < u.count; i++) u.setXY(i, r[0] + u.getX(i) * (r[2] - r[0]), r[1] + u.getY(i) * (r[3] - r[1])); o.geo('bild', g, 0, 0, 1.32); }
/** Wimpelkette zwischen zwei Punkten an einer Wand (Ebene z = 0). */
export function wimpel(o: Ort, w: number, durch: number): void {
  const y = (u: number) => -4 * durch * u * (1 - u), P: [number, number, number][] = Array.from({ length: 13 }, (_, i) => [(i / 12 - 0.5) * w, y(i / 12), 0]); o.geo('stoff', schlauch(P, 0.28, 24, 5), 0, 0, 0, 0xe9ddc6);
  const n = Math.round(w / 11), f = [FARBE.terra, FARBE.senf, FARBE.salbei, FARBE.petrol, FARBE.rosa]; const sh = new THREE.Shape([new THREE.Vector2(-4, 0), new THREE.Vector2(0, -11), new THREE.Vector2(4, 0)]);
  for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; o.geo('stoff', o.bau.cache('wimpel', () => platte(sh, 0.3, 0.08, 1, 1)), (u - 0.5) * w, y(u) - 0.1, 0.1, f[i % 5], { rz: Math.atan(-4 * durch * (1 - 2 * u) / w), ry: 0.12 * Math.sin(i * 2.1), rx: 0.05 }); }
}

import * as THREE from 'three';
import { geo, px, type Bau, type Ort } from '../kit.ts';
import * as M from '../moebel.ts';
import { V, vorhang, W } from './formen.ts';
import { FENSTER, KAMIN, RAUM as R } from './masse.ts';

const H = Math.PI / 2;
const eck = (p: THREE.Vector3, u: THREE.Vector3, v: THREE.Vector3, m = 110): THREE.BufferGeometry => { const q = [p, p.clone().add(u), p.clone().add(u).add(v), p.clone().add(v)], n = u.clone().cross(v).normalize(), uv = q.flatMap(a => Math.abs(n.y) > 0.5 ? [a.x / m, a.z / m] : Math.abs(n.x) > 0.5 ? [a.z / m, a.y / m] : [a.x / m, a.y / m]); return geo(q.flatMap(a => [a.x, a.y, a.z]), q.flatMap(() => [n.x, n.y, n.z]), uv, [0, 1, 2, 0, 2, 3]); };
export const TUER_Z = 176;

export function raum(b: Bau): void {
  const id = new THREE.Matrix4(), hoch = R.y1 - R.y0, lx = R.x1 - R.x0, lz = R.z1 - R.z0, wand = (n: string, g: THREE.BufferGeometry, f: number) => b.add('Wand ' + n, 'wand', g, id, f, { ao: false });
  wand('Nord', eck(V(R.x0, R.y0, R.z0), V(lx, 0, 0), V(0, hoch, 0)), W.akzent); wand('Ost', eck(V(R.x1, R.y0, R.z0), V(0, 0, lz), V(0, hoch, 0)), W.wand); wand('West', eck(V(R.x0, R.y0, R.z1), V(0, 0, -lz), V(0, hoch, 0)), W.wand);
  // Südwand mit Fensteröffnung und tiefer Laibung
  const x0 = FENSTER.x - FENSTER.b / 2, x1 = FENSTER.x + FENSTER.b / 2, z = R.z1, { y0, y1 } = FENSTER, T = 13, sued = (a: number, c: number, u: number, o: number) => wand('Süd', eck(V(c, u, z), V(a - c, 0, 0), V(0, o - u, 0)), W.wand);
  sued(R.x0, x0, R.y0, R.y1); sued(x1, R.x1, R.y0, R.y1); sued(x0, x1, y1, R.y1); sued(x0, x1, R.y0, y0);
  for (const g of [eck(V(x0, y0, z), V(x1 - x0, 0, 0), V(0, 0, T)), eck(V(x1, y1, z), V(x0 - x1, 0, 0), V(0, 0, T)), eck(V(x0, y0, z + T), V(0, 0, -T), V(0, y1 - y0, 0)), eck(V(x1, y0, z), V(0, 0, T), V(0, y1 - y0, 0))]) b.add('Laibung', 'matt', g, id, W.weiss, { ao: false });
  b.add('Decke', 'matt', eck(V(R.x0, R.y1, R.z0), V(lx, 0, 0), V(0, 0, lz)), id, 0xe9e2d4, { ao: false });
  // Hohe Fußleisten und Stuckleiste
  const seiten: [string, number, number, number, number, [number, number][]][] = [['Nord', 0, R.z0, 0, lx, [[0, 1]]], ['Ost', R.x1, 0, -H, lz, [[0, (R.z1 - TUER_Z - 33) / lz], [(R.z1 - TUER_Z + 33) / lz, (R.z1 - KAMIN.z - 45) / lz], [(R.z1 - KAMIN.z + 45) / lz, 1]]], ['Süd', 0, R.z1, Math.PI, lx, [[0, (R.x1 - x1 - 3) / lx], [(R.x1 - x0 + 3) / lx, 1]]], ['West', R.x0, 0, H, lz, [[0, 1]]]];
  for (const [n, x, zz, ry, L, stuecke] of seiten) {
    const o = b.at('Leisten ' + n, x, 0, zz, ry);
    for (let [a, c] of stuecke) { if (n === 'Ost') [a, c] = [1 - c, 1 - a]; const w = (c - a) * L, m = ((a + c) / 2 - 0.5) * L * (n === 'Ost' ? 1 : 1); o.box('lack', w, 7.4, 1.2, 0.4, m, R.y0 + 3.7, 0.6, W.weiss); o.box('lack', w, 1.4, 0.8, 0.35, m, R.y0 + 6.2, 1.4, W.weiss, { schatten: false }); }
    o.box('matt', L, 4, 2, 0.8, 0, R.y1 - 2, 1, 0xe9e2d4); o.box('matt', L, 1.6, 4.6, 0.7, 0, R.y1 - 0.8, 2.3, 0xe9e2d4);
  }
  M.tuer(b.at('Tür', R.x1, R.y0, TUER_Z, -H)); M.schalter(b.at('Schalter', R.x1, 66, TUER_Z - 38, -H)); M.steckdose(b.at('Steckdose', R.x0, 13, 24, H)); M.steckdose(b.at('Steckdose', 120, 13, R.z1, Math.PI));
  fenster(b.at('Fenster', FENSTER.x, y0, z, Math.PI)); kamin(b);
}

/** Vier schmale Stahlflügel mit Sprossen, Stange und schwere Vorhänge. Vorderseite +z (zeigt ins Zimmer). */
function fenster(o: Ort): void {
  const w = FENSTER.b, h = FENSTER.y1 - FENSTER.y0, f = W.schwarz, t = -7.5; o.box('holz', w + 4, 1.6, 17, 0.5, 0, -0.5, -4, W.nuss);
  for (const s of [-1, 1]) { o.box('lack', 2.4, h, 3.4, 0.4, s * (w / 2 - 1.2), h / 2, t, f); o.box('lack', w - 4, 2.4, 3.4, 0.4, 0, s < 0 ? 1.8 : h - 1.2, t, f); }
  for (let i = 0; i < 4; i++) { const q = o.at((i - 1.5) * w / 4, 0, t), b = w / 4; if (i) o.box('lack', 3.2, h - 2, 3, 0.4, (i - 2) * b, h / 2, t, f); for (const y of [0.3, 0.68]) q.box('lack', b - 2, 1.1, 1.6, 0.3, 0, h * y, 0, f); q.box('glas', b - 2, h - 4, 0.2, 0.05, 0, h / 2, 0, 0x8ea4b8, { fest: false, kante: 0, schatten: false }); }
  for (const s of [-1, 1]) { o.box('metall', 1.2, 9, 1.2, 0.4, s * 3.4, h * 0.47, t + 2.6, W.messing); o.stab('metall', 0.45, 2, s * 3.4, h * 0.47, t + 1.8, W.messing, { rx: H, seg: 8 }); }
  const st = o.at(0, h + 9, 8), L = w + 92; st.stab('metall', 0.85, L, 0, 0, 0, W.schwarz, { rz: H, seg: 12 }); for (const s of [-1, 1]) { st.kugel('metall', 1.9, s * (L / 2 + 1), 0, 0, W.messing); st.box('metall', 1, 1, 8, 0.3, s * (L / 2 - 5), 0, -4, W.schwarz); }
  for (const s of [-1, 1]) { const V2 = 42; o.at(s * (w / 2 + V2 / 2 - 4), -FENSTER.y0 + 0.4, 8).geo('vorhang', vorhang(V2, h + 13, o.bau.s, 5 + s), 0, 0, 0, W.petrol, { ao: false }); for (let i = 0; i < 9; i++) st.geo('metall', o.bau.cache('vring', () => new THREE.TorusGeometry(1.5, 0.22, [3, 5, 6][o.bau.s], [8, 12, 16][o.bau.s])), s * (w / 2 - 2 + i * 4.6), -0.3, 0, W.messing, { ry: H, schatten: false }); }
}

/** Kaminvorbau aus Schieferplatten mit breiter, hoch sitzender Öffnung und Balkensims. */
function kamin(b: Bau): void {
  const K = KAMIN, o = b.at('Kamin', R.x1, R.y0, K.z, -H), T = R.x1 - K.x, B = 86, y0 = K.y0 - R.y0, y1 = K.y1 - R.y0, oben = R.y1 - R.y0, f = W.stein, s = (B - K.b) / 2;
  const platte = (w: number, h: number, x: number, y: number, d = T) => o.box('matt', w - 0.25, h - 0.25, d, 0.35, x, y, d / 2, new THREE.Color(f).multiplyScalar(0.86 + 0.3 * Math.abs(Math.sin(x * 1.7 + y * 2.3))), { ao: false });
  for (const x of [-1, 0, 1]) platte(B / 3, y0 / 2, x * B / 3, y0 * 0.75); for (const x of [-0.75, -0.25, 0.25, 0.75]) platte(B / 4, y0 / 2, x * B / 2, y0 * 0.25);
  for (const x of [-1, 1]) platte(s, y1 - y0, x * (B / 2 - s / 2), (y0 + y1) / 2); const h = (oben - y1) / 4; for (let k = 0; k < 4; k++) for (const x of k % 2 ? [-0.75, -0.25, 0.25, 0.75] : [-0.6667, 0, 0.6667]) platte(k % 2 ? B / 4 : B / 3, h, x * B / 2, y1 + h * (k + 0.5));
  // Rahmen, Feuerraum, Scheite, Glut
  for (const x of [-1, 1]) o.box('metall', 1.2, y1 - y0 + 1.2, 1.4, 0.3, x * K.b / 2, (y0 + y1) / 2, T + 0.2, W.schwarz); for (const y of [y0, y1]) o.box('metall', K.b + 1.2, 1.2, 1.4, 0.3, 0, y, T + 0.2, W.schwarz);
  const innen = 0x2a211c; o.box('matt', K.b, y1 - y0, 1, 0.1, 0, (y0 + y1) / 2, 1, innen); o.box('matt', K.b, 1, T, 0.1, 0, y0 + 0.2, T / 2, innen); for (let k = 0; k < 9; k++) o.box('matt', 6.6, 2.6, 0.5, 0.2, (k - 4) * 7.1, y0 + 14 + (k % 2) * 3, 1.5, 0x3a2c24, { fest: false });
  for (const [x, z, ry, r, y] of [[-20, 8, 0.12, 1.9, 1.9], [-6, 6, -0.2, 2.1, 2.1], [9, 8.4, 0.1, 1.8, 1.8], [22, 6.6, -0.14, 2, 2], [-13, 7, 0.5, 1.6, 4.9], [2, 7.6, -0.42, 1.7, 5], [16, 7, 0.36, 1.6, 4.7]]) { const q = o.at(x, y0 + y + 0.6, z, ry); q.stab('matt', r, 19, 0, 0, 0, 0x3b2a20, { rz: H, seg: [7, 10, 14][o.bau.s], fest: false }); for (const e of [-1, 1]) q.stab('matt', r * 0.86, 0.2, e * 9.5, 0, 0, 0x8c6a48, { rz: H, seg: 10, fest: false }); }
  for (let k = 0; k < [10, 24, 44][o.bau.s]; k++) { const x = Math.sin(k * 12.9) * 29, z = 7 + Math.sin(k * 7.3) * 3.6, g = 0.5 + Math.abs(Math.sin(k * 4.1)) * 0.9; o.box('leucht', g * 2, g, g * 1.6, 0.3, x, y0 + 1 + g * 0.3, z, new THREE.Color(2.4, 0.42 + 0.3 * Math.abs(Math.sin(k * 3.3)), 0.05), { ry: k, fest: false, kante: 1 }); }
  o.box('holz', B + 10, 5, T + 8, 0.9, 0, y1 + 16, (T + 8) / 2, W.nuss);
}

/** Rahmen mit Passepartout; Bild aus dem eigenen Atlas. */
export function wandbild(o: Ort, w: number, h: number, r: [number, number, number, number], rahmen: number = W.schwarz, innen = 3): void {
  for (const s of [-1, 1]) { o.box('lack', 1.4, h + 2.8, 2, 0.35, s * (w / 2 + 0.7), 0, 1, rahmen); o.box('lack', w + 0.2, 1.4, 2, 0.35, 0, s * (h / 2 + 0.7), 1, rahmen); }
  o.box('papier', w, h, 0.5, 0.05, 0, 0, 0.6, W.creme, { kante: 0 }); const g = new THREE.PlaneGeometry(w - innen * 2, h - innen * 2), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, r[0] + u.getX(i) * (r[2] - r[0]), r[1] + u.getY(i) * (r[3] - r[1])); o.geo('bild', g, 0, 0, 0.95, 0xffffff, { ao: false, fest: false });
}
export const DRUCK = { horizont: px(4, 4, 504, 716), huegel: px(516, 4, 504, 716), linie: px(1028, 4, 504, 716), bogen: px(1538, 364, 252, 358), zweig: px(1794, 364, 250, 358) };

import * as THREE from 'three';
import { schlauch, zufall, type Bau, type Ort } from '../kit.ts';
import { buchStehend } from '../moebel.ts';
import { dreh, polster, strebe, tuch, V, W } from './formen.ts';
import { BOGEN, KUGEL, RAUM, TV } from './masse.ts';

const H = Math.PI / 2;
/** Höhen der Flächen, auf denen die Bahn liegt. */
export const SITZ = 27.4, TISCH = 27.45, BORD = 25.45;
export const SOFA = { x0: 73, x1: 222, z0: -254, z1: -145, tiefe: 72 };
export const TISCHPLATTE = { x: -24, z: -211.5, w: 146, d: 47 };
export const BORDPLATTE = { x: 43.5, z: -147, w: 125, d: 50 };

/** Großes Ecksofa aus Modulen. Beide Enden sind offen (Ottomanen), dort läuft die Bahn auf und wieder herunter. */
export function sofa(b: Bau, kissen: THREE.BufferGeometry): void {
  const { x0, x1, z0, z1, tiefe: T } = SOFA, o = b.at('Sofa', 0, RAUM.y0, 0), s = b.s, y = -RAUM.y0, f = W.sofa, P = (w: number, h: number, d: number, r: number, q: object = {}) => polster(w, h, d, r, s, q);
  // Gestell und Füße
  for (const [x, z, w, d] of [[(x0 + x1) / 2, z0 + T / 2, x1 - x0, T], [x1 - T / 2, (z0 + T + z1) / 2, T, z1 - z0 - T]]) { o.box('holz', w - 7, 2.4, d - 7, 0.5, x, 5.8, z, W.nussdunkel); }
  for (const [x, z] of [[x0 + 8, z0 + 8], [x0 + 8, z0 + T - 8], [145, z0 + T - 8], [x1 - T + 8, z1 - 8], [x1 - 8, z1 - 8], [x1 - 8, z0 + 8]]) o.stab('metall', 1.1, 5.2, x, 2.6, z, W.messing, { r2: 1.6, seg: 12 });
  // Korpus in Modulen, damit die Fugen stimmen
  const kz = z0 + T, xr = x1 - 18; for (const [a, c] of [[x0, 111.5], [111.5, 150]]) o.geo('stoff', P(c - a - 0.3, 11.5, T, 2.2), (a + c) / 2, 12.6, z0 + T / 2, f); o.geo('stoff', P(T, 11.5, T, 2.2), x1 - T / 2, 12.6, z0 + T / 2, f); o.geo('stoff', P(T, 11.5, z1 - kz - 0.3, 2.2), x1 - T / 2, 12.6, (kz + z1) / 2, f);
  // Sitzkissen: oben plan, weil die Schienen darauf liegen; vorn bauchig
  const h = 9.4, ky = y + SITZ - h / 2; const sitz = (xa: number, xb: number, za: number, zb: number, n: number) => o.geo('stoff', P(xb - xa - 0.5, h, zb - za - 0.5, 3.2, { seite: 0.9, falten: 0.16, seed: n }), (xa + xb) / 2, ky, (za + zb) / 2, f, { ao: false });
  sitz(x0, 111.5, z0 + 18, kz + 1.6, 1); sitz(111.5, 150, z0 + 18, kz + 1.6, 2); sitz(150, xr, z0 + 18, kz, 3); sitz(148.6, xr, kz, z1 + 1.2, 4);
  // Keder an den Sitzkanten
  for (const p of [[[x0 + 3, 0, kz + 2.3], [148, 0, kz + 2.3]], [[147.8, 0, kz + 3], [147.8, 0, z1 - 2]]] as [number, number, number][][]) o.geo('stoff', schlauch(p, 0.3, 2, 6), 0, y + SITZ - 3, 0, 0x8f7c62, { ao: false, fest: false });
  // Lehnen
  const lh = 34, ly = 36; for (const [a, c] of [[x0, 111.5], [111.5, 150], [150, x1]]) o.geo('stoff', P(c - a - 0.4, lh, 17.4, 5, { seite: 1, bauch: 0.5, falten: 0.12, seed: a }), (a + c) / 2, ly, z0 + 9, f, { ao: false });
  for (const [a, c] of [[z0 + 18.4, kz + 2], [kz + 2, z1]]) o.geo('stoff', P(17.4, lh, c - a - 0.4, 5, { seite: 1, bauch: 0.5, falten: 0.12, seed: c }), x1 - 9, ly, (a + c) / 2, f, { ao: false });
  // Wurfkissen lehnen an, Höhe 27, weit genug von den Schienen weg
  const k = (x: number, z: number, ry: number, kipp: number, farbe: number, g = 0.8, dreh = 0) => { const q = o.at(x, y + SITZ - 0.4, z, ry).at(0, 13.6 * g, 0, 0, H - kipp, 0).at(0, 0, 0, H + dreh); q.geo('stoff', kissen, 0, -3 * g, 0, farbe, { s: [g, g, g], ao: false }); };
  k(90, -230, 0.04, 0.2, W.rost, 0.8); k(110, -231, -0.06, 0.16, W.creme, 0.74, 0.05); k(196.5, -226, -0.78, 0.22, W.petrol, 0.82); k(199, -157, -H, 0.18, W.senf, 0.74, 0.06); k(199.5, -176, -H - 0.05, 0.2, W.petrol, 0.8);
  // Wolldecke über der Nordlehne
  b.at('Decke', 160, RAUM.y0, z0 + 9).geo('stoff', tuch([[-9.8, 34], [-9.6, 47], [-7, 54], [0, 55], [7.5, 54], [10.2, 47], [10.8, 38], [12, 30], [17, 28.9], [20, 28.7]], 34, s, { falten: 0.9, seed: 5, schief: 5 }), 0, 0, 0, W.oliv, { ao: false, fest: false });
}

/** Niedriger Couchtisch: dicke Nussplatte mit gerundeten Ecken auf schwarzen Kufen, darunter eine Ablage. */
export function couchtisch(o: Ort, w: number, d: number, h: number): void {
  o.box('holz', w, 3, d, 1.2, 0, h - 1.5, 0, W.nuss, { kante: [1, 2, 4][o.bau.s] }); o.box('holz', w - 34, 1.6, d - 12, 0.6, 0, 9, 0, W.nussdunkel);
  for (const x of [-1, 1]) { const X = x * (w / 2 - 15); for (const z of [-1, 1]) strebe(o, V(X, h - 3, z * (d / 2 - 5)), V(X + x * 4, 0.9, z * (d / 2 - 3)), 0.9, W.schwarz, 'metall', true); strebe(o, V(X + x * 4, 0.9, 3 - d / 2), V(X + x * 4, 0.9, d / 2 - 3), 0.9, W.schwarz, 'metall', true); strebe(o, V(X + x * 2.9, 8.1, 4.4 - d / 2), V(X + x * 2.9, 8.1, d / 2 - 4.4), 0.6, W.schwarz, 'metall', true); }
}

const reihe = (f: Ort, x: number, bis: number, h: number, R: () => number, tief = 14): number => { let nr = Math.floor(R() * 12); while (true) { const d = 1.6 + R() * 2.2; if (x + d > bis) return x; buchStehend(f, nr = (nr + 5) % 12, x, 0, 0.4 + R() * 1.6, tief, h * (0.7 + R() * 0.24), d, R() < 0.1 ? 0.045 : 0); x += d + 0.05; } };

/** Offenes Sideboard als Raumteiler: Nuss mit schwarzen Wangen, vorn Lamellentüren und Fächer. */
export function sideboard(o: Ort, w: number, d: number, h: number): void {
  const t = 1.8, f = 5, fw = (w - t) / f, u = 4.4, hh = h - u, R = zufall(23); o.box('holz', w, 2.2, d, 0.5, 0, h - 1.1, 0, W.nuss); o.box('holz', w - 1.4, t, d - 1, 0.4, 0, u + t / 2, 0, W.nuss); o.box('lack', w - 2, hh - 3, 1, 0.2, 0, u + hh / 2, -1.5, 0x2b2522);
  for (let i = 0; i <= f; i++) o.box('holz', t, hh - 2, d - 0.6, 0.3, -w / 2 + t / 2 + i * fw + (i === 0 ? 0.3 : i === f ? -0.3 : 0), u + hh / 2 - 0.6, 0, W.nuss);
  for (const x of [-1, 1]) for (const z of [-1, 1]) strebe(o, V(x * (w / 2 - 9), u, z * (d / 2 - 6)), V(x * (w / 2 - 6), 0, z * (d / 2 - 4)), 0.75, W.schwarz);
  for (const z of [-1, 1]) for (let i = 0; i < f; i++) {
    const q = o.at(0, u + t, 0, z > 0 ? 0 : Math.PI).at(-w / 2 + t + i * fw, 0, 0), b = fw - t, H2 = hh - 2.2 - t;
    if (i % 4 === 0) { const n = Math.round(b / 1.7); q.box('holz', b - 0.4, H2 - 0.4, 0.9, 0.2, b / 2, H2 / 2, d / 2 - 2, W.nussdunkel); for (let k = 0; k < n; k++) q.box('holz', 1.05, H2 - 0.5, 1, 0.3, (k + 0.5) * b / n, H2 / 2, d / 2 - 1.2, W.nuss, { kante: o.bau.s === 2 ? 1 : 0, schatten: false }); q.kugel('metall', 0.7, i ? 2.4 : b - 2.4, H2 * 0.55, d / 2 - 0.1, W.messing); }
    else { const p = q.at(0, 0, d / 2 - 12); if ((i + (z > 0 ? 0 : 1)) % 3 === 2) { const x = reihe(p, 0.5, b * 0.5, H2, R); for (let k = 0; k < 4; k++) p.box('lack', 13, 1.2 + (k % 2) * 0.5, 12, 0.3, x + 7.4, 0.8 + k * 1.75, 1 - (k % 2), [W.creme, W.rost, W.petrol, W.senf][k], { ry: 0.06 * (k - 1.5) }); } else reihe(p, 0.5, b - 0.6, H2, R); }
  }
}

/** Hohes Bücherregal: schwarzer Stahlrahmen, Nussböden, Bücher und ein paar Dinge. */
export function buecherregal(o: Ort, w: number, h: number, d: number, dinge: (fach: Ort, nr: number, b: number, h: number) => boolean): void {
  const sp = 4, rn = 5, fw = w / sp, fh = (h - 6) / rn, R = zufall(41); for (let i = 0; i <= sp; i++) for (const z of [-1, 1]) o.box('metall', 1.2, h, 1.2, 0.2, -w / 2 + i * fw, h / 2, z * (d / 2 - 0.6), W.schwarz, { kante: o.bau.s === 2 ? 1 : 0 });
  for (let j = 0; j <= rn; j++) { o.box('holz', w + 2, 1.6, d, 0.4, 0, 5 + j * fh, 0, W.nuss); for (let i = 0; i <= sp; i++) o.box('metall', 1, 1, d - 2, 0.2, -w / 2 + i * fw, 4 + j * fh, 0, W.schwarz, { kante: 0 }); }
  for (let j = 0; j < rn; j++) for (let i = 0; i < sp; i++) { const q = o.at(-w / 2 + i * fw + 0.8, 5.8 + j * fh, 0); if (dinge(q, j * sp + i, fw - 1.6, fh - 1.6)) continue; const voll = R() < 0.55; reihe(q, 0.4, (fw - 1.6) * (voll ? 1 : 0.5 + R() * 0.2), fh - 2, R, 13); }
}

/** Sessel mit Schale aus Formholz und dicken Kissen. Vorderseite +z. */
export function sessel(o: Ort, kissen: THREE.BufferGeometry): void {
  const s = o.bau.s, f = W.rost, p = (w: number, h: number, d: number, r: number, q: object) => polster(w, h, d, r, s, q);
  for (const x of [-1, 1]) { strebe(o, V(x * 15, 13, 12), V(x * 19, 0, 17), 0.9, W.nuss, 'holz'); strebe(o, V(x * 14, 13, -11), V(x * 17, 0, -18), 0.9, W.nuss, 'holz'); }
  o.box('holz', 34, 2, 31, 0.9, 0, 13.4, 0, W.nuss); o.geo('stoff', p(34, 9, 33, 3.4, { bauch: 1.6, seite: 1, falten: 0.25, seed: 4 }), 0, 18.6, 1, f, { ao: false });
  const l = o.at(0, 19, -14, 0, -0.24); l.geo('stoff', p(36, 34, 8.6, 4, { seite: 1.6, falten: 0.2, seed: 7 }), 0, 16, 0, f, { ao: false }); l.box('holz', 33, 30, 1.6, 0.8, 0, 14, -5, W.nuss); l.geo('stoff', p(24, 10, 6, 2.8, { seite: 0.8, seed: 9 }), 0, 30, 4.4, f, { ao: false });
  for (const x of [-1, 1]) { const a = o.at(x * 20, 0, 0); a.geo('stoff', p(6.4, 13, 31, 3, { seite: 0.8, seed: 11 }), 0, 22.4, -0.5, f, { ao: false }); a.box('holz', 5, 1.2, 30, 0.6, 0, 29.4, -0.4, W.nuss); }
  o.at(3, 24.4, -7.4, 0.1, H - 0.42).geo('stoff', kissen, 0, -1, -10, W.creme, { s: [0.62, 0.7, 0.5], ry: H, ao: false });
}
/** Runder Beistelltisch auf drei Beinen. */
export function beistelltisch(o: Ort, r: number, h: number): void { o.geo('holz', o.bau.cache(`bt${r}`, () => dreh([[0, 0], [r - 0.8, 0], [r, 0.8], [r, 1.6], [0, 1.6]], o.bau.rund + 12, 0.4)), 0, h - 1.6, 0, W.nuss); for (let k = 0; k < 3; k++) { const a = k * 2.0944 + 0.4; strebe(o, V(Math.cos(a) * r * 0.45, h - 1.6, Math.sin(a) * r * 0.45), V(Math.cos(a) * r * 0.86, 0, Math.sin(a) * r * 0.86), 0.7, W.schwarz); } }
/** Gestrickter Sitzpouf. */
export function pouf(o: Ort, r: number, h: number, f: number): void {
  const n = [10, 22, 34][o.bau.s], p: [number, number][] = [[0, 0], [r * 0.7, 0]]; const st = [4, 8, 10][o.bau.s]; for (let i = 0; i <= st * 2; i++) { const a = -0.5 * Math.PI + Math.PI * i / st / 2; p.push([r * (0.72 + 0.28 * Math.cos(a) ** 0.7) + (i % 2 ? 0.45 : -0.2), h / 2 + Math.sin(a) * h * 0.46]); } p.push([r * 0.5, h * 0.985], [r * 0.12, h * 0.95], [0, h * 0.94]);
  const g = dreh(p, n, 0.2), q = g.attributes.position; if (o.bau.s) for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i), a = Math.atan2(z, x), k = 1 + 0.022 * Math.cos(a * 17); q.setXYZ(i, x * k, q.getY(i), z * k); } g.computeVertexNormals(); o.geo('stoff', g, 0, 0, 0, f); o.stab('stoff', 1.3, 0.8, 0, h * 0.95, 0, f);
}

// ---------------------------------------------------------------- Fernseher
export function fernseher(b: Bau): void {
  const o = b.at('Fernseher', RAUM.x0, TV.y, TV.z, H); o.box('plastik', TV.b + 2.6, TV.h + 2.6, 1.8, 0.5, 0, 0, 3.2, 0x111214); o.box('plastik', 44, 24, 2.4, 0.5, 0, -2, 1.2, 0x18191b); o.box('metall', 9, 0.7, 0.5, 0.2, 0, -TV.h / 2 - 1.7, 4, W.stahl);
  const l = b.at('Lowboard', RAUM.x0, RAUM.y0, TV.z + 4, H), w = 124; l.box('holz', w, 13, 15, 0.7, 0, 15.5, 7.5, W.nussdunkel); for (let i = 0; i < 4; i++) l.box('holz', w / 4 - 0.5, 11.6, 0.8, 0.3, (i - 1.5) * w / 4, 15.4, 15.2, W.nuss);
  l.box('stoff', 58, 4.4, 5.6, 1.4, 0, 24.3, 8, 0x2b2d31, { kante: 2 }); l.box('plastik', 13, 2.6, 10, 0.6, 46, 23.3, 8, 0x202226); l.stab('leucht', 0.2, 0.12, 51, 23.3, 13.02, new THREE.Color(0.2, 1.2, 0.5), { rx: H, seg: 8, fest: false });
}

// ---------------------------------------------------------------- Lampen
const warm = (k: number) => new THREE.Color(1.0 * k, 0.6 * k, 0.28 * k);
/** Große Bogenlampe: Marmorfuß, Edelstahlbogen quer über den Raum, Metallhaube. */
export function bogenlampe(b: Bau): void {
  const [fx, fz] = BOGEN.fuss, [x, y, z] = BOGEN.kopf, o = b.at('Bogenlampe', 0, 0, 0), y0 = RAUM.y0, s = b.s, r = BOGEN.r;
  const f = b.rund + 12; o.geo('lack', dreh([[0, 0], [8.6, 0], [8.6, 9.6], [0, 9.6]], f, 1.1), fx, y0 + 0.6, fz, 0xe4ded4); o.stab('metall', 8.8, 0.8, fx, y0 + 0.4, fz, W.messing, { seg: f }); o.stab('metall', 3.4, 0.6, fx, y0 + 10.4, fz, W.messing, { seg: 20 }); o.stab('metall', 1.9, 5, fx, y0 + 13, fz, W.messing, { seg: 14 });
  const top = y + r + 5, P: [number, number, number][] = [[fx, y0 + 11, fz], [fx - 1, 60, fz], [fx - 12, 108, fz + (z - fz) * 0.07], [fx - 45, 143, fz + (z - fz) * 0.33], [(fx + x) / 2 - 8, 152, (fz + z) / 2 + 2], [x + 22, 144, z - 5], [x + 3, top + 4, z], [x, top, z]];
  // Der Bogen besteht aus Abschnitten, damit Hindernisse und Freiraum genau stimmen
  const k = new THREE.CatmullRomCurve3(P.map(p => V(...p)), false, 'centripetal'), n = [12, 22, 30][s]; for (let i = 0; i < n; i++) { const a = k.getPointAt(i / n), c = k.getPointAt((i + 1) / n); strebe(o, a, c, i < n * 0.45 ? 1.15 : 0.85, W.messing); if (s) o.kugel('metall', i < n * 0.45 ? 1.15 : 0.85, c.x, c.y, c.z, W.messing, { seg: 10, fest: false }); }
  const g = b.cache('haube', () => dreh([[0, r + 4.6], [2.4, r + 4.6], [2.8, r + 2], ...Array.from({ length: 13 }, (_, i): [number, number] => { const a = H * (1 - i / 12 * 0.96) * 0.97; return [Math.max(2.8, Math.cos(a) * r), Math.sin(a) * r + 1.2]; }), [r + 0.4, 0.4], [r - 0.2, 0.4], ...Array.from({ length: 12 }, (_, i): [number, number] => { const a = H * (i + 0.5) / 12; return [Math.cos(a) * (r - 0.8), Math.sin(a) * (r - 0.8) + 0.8]; }), [0, r]].reverse() as [number, number][], b.rund + 14, 0.1));
  o.geo('metall', g, x, y, z, W.messing); o.geo('leucht', b.cache('haubelicht', () => { const c = new THREE.CircleGeometry(r - 1.6, 32); c.rotateX(H); return c; }), x, y + 2.4, z, warm(4.6), { fest: false });
}
/** Stehlampe mit Opalglaskugel. */
export function kugellampe(b: Bau): void { const [x, y, z] = KUGEL, o = b.at('Kugellampe', x, RAUM.y0, z), h = y - RAUM.y0; o.geo('metall', dreh([[0, 0], [11, 0], [11, 1], [1.6, 2], [0, 2]], b.rund + 8, 0.5), 0, 0, 0, W.messing); o.stab('metall', 0.7, h - 14, 0, (h - 14) / 2 + 1, 0, W.messing, { seg: 10 }); o.geo('metall', dreh([[0, 0], [2, 0], [4.6, 3], [4.2, 3.4], [0, 2]], b.rund, 0.2), 0, h - 15, 0, W.messing); o.kugel('leucht', 13.5, 0, h, 0, warm(2.3), { seg: [16, 24, 40][b.s] }); }
/** Tischlampe mit Stoffschirm. */
export function schirmlampe(o: Ort, h: number): void {
  const k = o.bau.rund + 6; o.geo('lack', dreh([[0, 0], [4, 0], [4.6, 2], [5.4, 6], [4.4, 10.5], [1.6, 13], [1.4, 14.5], [0, 14.5]], k, 0.8), 0, 0, 0, W.petrol); o.stab('metall', 0.5, h - 12, 0, 13 + (h - 13) / 2 - 2, 0, W.messing, { seg: 8 });
  o.geo('leucht', dreh([[8.6, -5.4], [6.2, 5.4]], k, 0), 0, h, 0, new THREE.Color(1.75, 0.95, 0.4), { fest: true }); o.geo('leucht', dreh([[8.3, -5.3], [0, -4.6]], k, 0), 0, h, 0, warm(3.2), { fest: false }); for (const [r, y] of [[8.6, -5.4], [6.2, 5.4]]) o.geo('lack', new THREE.TorusGeometry(r, 0.16, 5, k), 0, h + y, 0, W.messing, { rx: H, fest: false });
}
/** Kleine Pilzlampe aus Opalglas. */
export function pilzlampe(o: Ort, h: number): void { const k = o.bau.rund + 6; o.geo('leucht', dreh([[0, 0], [4.2, 0], [4, 0.8], [2, 2.4], [1.7, h - 2], [0, h - 2]], k, 0.4), 0, 0, 0, warm(0.9)); o.geo('leucht', dreh([[0, -0.6], [5.6, -0.8], [6.6, 0.2], [6, 2.6], [3.4, 4.8], [0, 5.4]], k, 0.7), 0, h - 2, 0, warm(1.7)); }
/** Wandleuchte: Messingteller mit Opalglaszylinder. Hängt an z = 0, zeigt nach +z. */
export function wandleuchte(o: Ort): void { o.stab('metall', 4, 1, 0, 0, 0.5, W.messing, { rx: H }); o.stab('metall', 0.5, 6, 0, 0, 3.4, W.messing, { rx: H, seg: 8 }); for (const s of [-1, 1]) o.stab('metall', 3.1, 0.9, 0, s * 8, 8, W.messing); o.stab('leucht', 2.8, 15.4, 0, 0, 8, warm(1.9), { seg: o.bau.rund }); }

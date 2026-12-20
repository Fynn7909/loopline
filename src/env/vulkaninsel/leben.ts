import * as THREE from 'three';
import type { Track } from '../../../shared/track/track.ts';
import { biege, fuege, guss, kugelhaufen, weich, wolkeGlatt } from '../comic/formen.ts';
import { instanzen, nahFern, saeen, type Platz } from '../comic/streuer.ts';
import { dreh, geo, zufall, type Bau, type Ort } from '../kit.ts';
import { lage, punkt, rund } from '../zuckerland/bahn.ts';
import { glatt, type Gelaende } from './gelaende.ts';
import { BUNT, F, FALL, GRUND, LAGUNE, LAVA, MEER, PODIUM, VULKAN, WRACK } from './masse.ts';
import type { Stoffe } from './stoffe.ts';

/** Was auf der Insel steht und lebt: Lavafluss, Wasserfall, Palmen, Pilze, Tikis, Wrack, Papageien, Rauch, Nachbarinseln. */
const OHNE = { fest: false, ao: false } as const, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), M = (x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s: [number, number, number] = [1, 1, 1]) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(...s));
const netz = (name: string, g: THREE.BufferGeometry, m: THREE.Material, schatten = false): THREE.Mesh => { const o = new THREE.Mesh(g, m); o.name = name; o.castShadow = schatten; o.receiveShadow = true; o.matrixAutoUpdate = false; return o; };

/** Runder Comic-Fels, etwa Radius 1, unten flach. */
const fels = (saat: number, fein: number): THREE.BufferGeometry => { const g = new THREE.SphereGeometry(1, 6 + fein * 5, 5 + fein * 3); return biege(g, v => { const n = Math.sin(v.x * 3.2 + saat) * Math.sin(v.y * 2.8 + saat * 2) * Math.sin(v.z * 3.1 + saat * 3); v.multiplyScalar(1 + n * 0.3); v.y = Math.max(-0.35, v.y); const s = Math.round(v.y * 3) / 3; v.y += (s - v.y) * 0.45; }); };
/** Klippe aus gestapelten Felsen entlang einer Linie, Oberkante `hoch`. `grün`: bewachsener Kopf. */
function klippe(b: Bau, name: string, l: [number, number, number, number][], boden: number): void {
  l.forEach(([x, z, r, hoch], i) => {
    const o = b.at(name, x, boden, z, i * 1.7), h = hoch - boden; rund(b, name, x, z, r * 0.95, boden, hoch);
    o.geo('lack', b.cache(`klippe${i % 4}`, () => biege(dreh(weich([[1.12, 0], [1.02, 0.16], [1.06, 0.3], [0.9, 0.5], [0.95, 0.66], [0.8, 0.86], [0.72, 1], [0.001, 1.02]], [1, 2, 3][b.s]), [10, 18, 28][b.s], 0.02, []), v => { const w = Math.atan2(v.z, v.x), k = 1 + 0.13 * Math.sin(w * 5 + i * 2) + 0.06 * Math.sin(w * 11 + v.y * 5); v.x *= k; v.z *= k; })), 0, 0, 0, [F.fels, F.felsHell, 0x7d5570][i % 3], { ...OHNE, s: [r, h, r] });
    o.geo('lack', b.cache(`kappe${i % 4}`, () => guss(1, 0.5, 9 + i % 4, [18, 30, 46][b.s], i + 3, 0.1)), 0, h * 0.995, 0, i % 2 ? F.gras : F.blatt, { ...OHNE, s: [r * 0.8, h * 0.22, r * 0.8] });
  });
}

/** Lavafall, Fluss und See unter dem Sprung, dahinter die Klippe. */
export function lavafluss(b: Bau, st: Stoffe): THREE.Mesh {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], n = [8, 12, 18][b.s], { x, y, fall, see } = LAVA, reihe: [number, number, number, number][] = [];
  for (let i = 0; i <= 10; i++) { const t = i / 10; reihe.push([fall.z - 1 - 6 * t ** 1.6 + 5 * (1 - t) ** 3, fall.hoch + (y - fall.hoch) * t, fall.breit * (0.9 + 0.25 * t), t < 0.95 ? 1 : 0.4]); }
  for (let z = fall.z - 10; z > see.z + 6; z -= 6) reihe.push([z, y, 14 + 10 * glatt(see.z + 26, see.z + 6, z), 0]); for (let k = 0; k <= 5; k++) { const z = see.z + 6 - k / 5 * (see.b + 8); reihe.push([z, y, see.a * Math.sqrt(Math.max(0.02, 1 - ((z - see.z) / (see.b + 5)) ** 2)) + 3, 0]); }
  let l = 0; const farbe: number[] = []; reihe.forEach(([z, h, w, steil], j) => { if (j) l += Math.hypot(z - reihe[j - 1][0], h - reihe[j - 1][1]); for (let i = 0; i <= n; i++) { const q = (i / n * 2 - 1) * w; pos.push(x + q - (steil ? 0 : Math.sin(z * 0.11) * 2), h - (steil ? (q / w) ** 2 * 2 : 0), z - (steil ? Math.cos(q / w * 1.5) * 1.8 : 0)); uv.push(q, l); farbe.push(steil, 0, 0); if (j && i < n) { const a = j * (n + 1) + i, c = a - n - 1; idx.push(c, c + 1, a, c + 1, a + 1, a); } } });
  const g = geo(pos, null, uv, idx); g.setAttribute('color', new THREE.Float32BufferAttribute(farbe, 3));
  klippe(b, 'Lavaklippe', [[x - 22, fall.z + 14, 15, 48], [x + 23, fall.z + 13, 16, 52], [x, fall.z + 17, 17, 58], [x - 44, fall.z + 22, 17, 34], [x + 45, fall.z + 24, 15, 30]], GRUND - 5);
  return netz('lavafluss', g, st.lava);
}
/** Wasserfall in die Lagune, links und rechts bewachsene Klippen. */
export function wasserfall(b: Bau, st: Stoffe): THREE.Mesh {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], n = [6, 10, 16][b.s], m = 12; let l = 0, vor = V();
  for (let j = 0; j <= m; j++) { const t = j / m, x = FALL.x + 6 - 9 * Math.sin(Math.min(1, t * 2.2) * Math.PI / 2), y = FALL.hoch + (MEER - 0.5 - FALL.hoch) * t ** 1.5; if (j) l += Math.hypot(x - vor.x, y - vor.y); vor = V(x, y); for (let i = 0; i <= n; i++) { const q = (i / n * 2 - 1), w = FALL.breit * (0.85 + 0.25 * t); pos.push(x - Math.cos(q * 1.4) * 2, y, FALL.z + q * w); uv.push(q * w, l); if (j && i < n) { const a = j * (n + 1) + i, c = a - n - 1; idx.push(c, c + 1, a, c + 1, a + 1, a); } } }
  klippe(b, 'Wasserklippe', [[FALL.x + 17, FALL.z, 16, FALL.hoch - 1], [FALL.x + 10, FALL.z - 23, 14, 40], [FALL.x + 11, FALL.z + 23, 15, 36], [FALL.x + 26, FALL.z - 38, 13, 26], [FALL.x + 28, FALL.z + 40, 14, 24]], MEER - 3);
  return netz('wasserfall', geo(pos, null, uv, idx), st.fall);
}

/** Palme, etwa 17 hoch: gebogener Stamm mit Ringen, dicke gefaltete Wedel, Kokosnüsse. */
function palme(saat: number, fein: 0 | 1 | 2): THREE.BufferGeometry {
  const z = zufall(saat), biegung = 3 + z() * 3, teile: Parameters<typeof fuege>[0] = [], n = [5, 8, 14][fein], k = new THREE.CatmullRomCurve3([V(), V(biegung * 0.15, 5), V(biegung * 0.5, 10.5), V(biegung, 15.5)]), rad = [5, 7, 10][fein];
  const g = new THREE.TubeGeometry(k, n * 2, 1, rad), p = g.attributes.position; for (let i = 0; i <= n * 2; i++) { const t = i / (n * 2), m = k.getPointAt(t), r = (1.15 - 0.6 * t + 0.5 * Math.max(0, 1 - t * 7)) * (i % 2 ? 1.08 : 0.9); for (let j = 0; j <= rad; j++) { const q = i * (rad + 1) + j; p.setXYZ(q, m.x + (p.getX(q) - m.x) * r, m.y + (p.getY(q) - m.y) * r, m.z + (p.getZ(q) - m.z) * r); } } g.computeVertexNormals(); teile.push({ g, farbe: 0xb9794a });
  const wedel = [7, 8, 10][fein], q = [4, 6, 10][fein], kopf = V(biegung, 15.4);
  for (let w = 0; w < wedel; w++) { const pos: number[] = [], uv: number[] = [], ix: number[] = [], lang = 8.5 + z() * 2, hoch = 2.2 + (w % 3) * 1.4; for (let i = 0; i <= q; i++) { const t = i / q, x = lang * (t - 0.12 * t * t), y = hoch * Math.sin(t * 2.2) - 6.4 * t ** 2.3, b = 1.9 * Math.sin(Math.min(1, t * 1.25 + 0.12) * Math.PI) ** 0.7 * (i % 2 ? 0.78 : 1.12) + 0.05; pos.push(x, y - b * 0.42, -b, x, y + 0.14, 0, x, y - b * 0.42, b); uv.push(t, 0, t, 0.5, t, 1); if (i) { const a = i * 3, c = a - 3; ix.push(c, c + 1, a, c + 1, a + 1, a, c + 1, c + 2, a + 1, c + 2, a + 2, a + 1); } } const h = geo(pos, null, uv, ix); teile.push({ g: h, farbe: w % 2 ? F.blatt : 0x53c84a, m: M(kopf.x, kopf.y, 0, w / wedel * Math.PI * 2 + z() * 0.3) }); }
  if (fein) for (let i = 0; i < 4; i++) teile.push({ g: new THREE.SphereGeometry(0.72, [5, 6, 8][fein], [4, 4, 6][fein]), farbe: 0x7a4426, m: M(kopf.x + Math.cos(i * 1.7) * 0.9, kopf.y - 0.8, Math.sin(i * 1.7) * 0.9) });
  return fuege(teile);
}
/** Riesenpilz, Höhe etwa 7, Hut in Instanzfarbe. */
const pilz = (fein: number): THREE.BufferGeometry => fuege([{ g: dreh(weich([[1.5, 0], [0.95, 1.2], [0.8, 3.6], [1.1, 5]], 1 + fein), 8 + fein * 4, 0.1, []), farbe: 0xfff0d6 }, { g: dreh(weich([[0.001, 4.3], [2.8, 4], [4.2, 4.3], [3.9, 5.5], [2.2, 6.9], [0.001, 7.3]], 2 + fein), 12 + fein * 7, 0.1, []) }, ...[[0.3, 1.9], [1.9, 2.7], [3.4, 2.2], [4.7, 2.9], [5.6, 1.2]].map(([w, r]) => ({ g: new THREE.SphereGeometry(0.62, 6 + fein * 2, 4 + fein), farbe: 0xffffff, m: M(Math.cos(w) * r, 7.35 - r * r * 0.17, Math.sin(w) * r, 0, 0, 0, [1, 0.5, 1]) }))]);
/** Busch aus großen, gebogenen Blättern. */
function busch(saat: number, fein: number): THREE.BufferGeometry {
  const z = zufall(saat), l: Parameters<typeof fuege>[0] = [], q = 3 + fein * 2; for (let w = 0; w < 7; w++) { const pos: number[] = [], uv: number[] = [], ix: number[] = [], L = 2.6 + z() * 1.4, H = 2 + z() * 1.8; for (let i = 0; i <= q; i++) { const t = i / q, x = L * t, y = H * Math.sin(t * 2.4), b = 0.95 * Math.sin(Math.min(1, t + 0.06) * Math.PI) ** 0.75 + 0.02; pos.push(x, y + b * 0.28, -b, x, y, 0, x, y + b * 0.28, b); uv.push(t, 0, t, 0.5, t, 1); if (i) { const a = i * 3, c = a - 3; ix.push(c, c + 1, a, c + 1, a + 1, a, c + 1, c + 2, a + 1, c + 2, a + 2, a + 1); } } l.push({ g: geo(pos, null, uv, ix), farbe: [F.blatt, F.dschungel, F.limette][w % 3], m: M(0, 0, 0, w / 7 * Math.PI * 2 + z()) }); } return fuege(l);
}
const blume = (fein: number): THREE.BufferGeometry => fuege([{ g: new THREE.CylinderGeometry(0.09, 0.13, 1.7, 5).translate(0, 0.85, 0), farbe: F.blatt }, ...Array.from({ length: 5 }, (_, i) => ({ g: new THREE.SphereGeometry(0.55, 5 + fein * 2, 4 + fein), m: M(Math.cos(i * 1.2566) * 0.55, 1.85, Math.sin(i * 1.2566) * 0.55, -i * 1.2566, 0, 0.35, [1, 0.28, 0.7] as [number, number, number]) })), { g: new THREE.SphereGeometry(0.32, 6 + fein, 4 + fein), farbe: F.gelb, m: M(0, 2, 0) }]);

/** Pflanzen und Steine rund um die Bahn. */
export function pflanzen(b: Bau, track: Track, g: Gelaende, st: Stoffe): THREE.Object3D[] {
  const s = b.s, boden = (x: number, z: number) => g.hoehe(x, z), wind = (k: number) => `float a = sin( uZeit * 1.3 + cI.x * 0.05 + cI.z * 0.07 ) * ${k.toFixed(4)}; transformed.x += a * position.y * position.y; transformed.z += a * 0.6 * position.y * position.y; transformed.y += sin( uZeit * 2.1 + cI.x + position.x ) * 0.02 * length( position.xz );`;
  const grün = st.s({ bunt: true, seite: THREE.DoubleSide, rand: 0.35, glanz: 0.25, gummi: 0.25, bewegung: wind(0.0022) }), fest = st.s({ bunt: true, glanz: 0.45, rand: 0.5 }), klein = st.s({ bunt: true, seite: THREE.DoubleSide, rand: 0.3, gummi: 0.3, bewegung: wind(0.012) });
  const steil = (x: number, z: number) => Math.abs(g.hoehe(x + 2, z) - g.hoehe(x - 2, z)) + Math.abs(g.hoehe(x, z + 2) - g.hoehe(x, z - 2)), land = (x: number, z: number) => { const k = g.kueste(x, z); return k > 3 && g.lagune(x, z) < 0.12 && g.lava(x, z) < 0.06 && g.strom(x, z, 9) < 0.05 && steil(x, z) < 7 && g.hoehe(x, z) < 44 && Math.hypot(x - PODIUM.x, z - PODIUM.z) > 25 && Math.hypot(x - WRACK.x, z - WRACK.z) > 34 && ![[LAVA.x, LAVA.fall.z + 16, 64], [FALL.x + 18, FALL.z, 52]].some(([a, c, r]) => Math.hypot(x - a, z - c) < r); };
  const gebiet = (dicht: number, strand: number) => (x: number, z: number) => (land(x, z) ? (g.kueste(x, z) < 30 ? strand : dicht) : 0), streu = (o: Omit<Parameters<typeof saeen>[2], 'bereich'>) => saeen(track, g.frei, { ...o, bereich: [-120, -60, 615, 470] });
  const out: THREE.Object3D[] = [], add = (name: string, orte: Platz[], form: (f: 0 | 1 | 2) => THREE.BufferGeometry, m: THREE.Material, radius: number, o: { fest?: boolean; schatten?: boolean } = {}) => { const [nah, fern] = s ? nahFern(orte, g.frei, radius, 0.13) : [[], orte]; if (nah.length) out.push(instanzen(b, name, form(s as 1 | 2), m, nah, { boden, ...o })); if (fern.length) out.push(instanzen(b, name, form(s === 2 ? 1 : 0), m, fern, { boden, ...o })); };
  const palmen = streu({ zahl: [60, 110, 170][s], saat: 11, abstand: 17.5, luft: 11, gebiet: (x, z) => (g.frei(x, z, g.hoehe(x, z) + 17, 16) > 30 ? gebiet(0.6, 1)(x, z) : 0), groesse: [0.85, 1.5] }); for (let i = 0; i < 2; i++) add('Palme', palmen.filter((_, k) => k % 2 === i), f => palme(i * 7 + 2, f), grün, 9);
  add('Pilz', streu({ zahl: [16, 30, 46][s], saat: 23, abstand: 16, luft: 12, gebiet: gebiet(1, 0), groesse: [0.6, 2], farben: [F.rot, F.lila, F.orange, F.tuerkis, F.pink] }), pilz, fest, 4.5);
  add('Busch', streu({ zahl: [60, 150, 260][s], saat: 31, abstand: 12.5, luft: 5, gebiet: gebiet(1, 0.25), groesse: [0.8, 1.7] }), f => busch(3, f), klein, 3.6, { fest: false, schatten: s === 2 });
  add('Blume', streu({ zahl: [0, 120, 240][s], saat: 47, abstand: 10.8, bis: 46, luft: 2.5, gebiet: gebiet(1, 0.2), groesse: [0.8, 1.4], farben: [...BUNT, 0xffffff] }), f => blume(Math.max(0, f - 1)), fest, 1.4, { fest: false, schatten: false });
  add('Stein', streu({ zahl: [36, 70, 110][s], saat: 59, abstand: 12.5, luft: 8, gebiet: (x, z) => (g.kueste(x, z) > -14 && g.lava(x, z) < 0.1 && g.lagune(x, z) < 0.3 ? 0.7 : 0), groesse: [0.8, 3], farben: [F.fels, F.felsHell, F.stein] }), f => fels(5, f), fest, 1.2);
  return out;
}

/** Tiki-Steinkopf, 1 = 20 hoch, schaut nach +x. */
export function tiki(o: Ort, f: number, zunge = true): void {
  const b = o.bau, k = [0, 1, 2][b.s]; o.box('lack', 8, 17, 9.5, 2.2, 0, 8.5, 0, f, { kante: k }); o.box('lack', 9.6, 2.6, 11, 1.1, 0.4, 13.6, 0, F.felsHell, OHNE); o.box('lack', 2.6, 6.2, 2.6, 1, 4.6, 10.4, 0, F.felsHell, OHNE); o.box('lack', 3, 2.2, 4, 0.9, 4.7, 7.9, 0, F.felsHell, OHNE);
  for (const q of [-1, 1]) { o.kugel('lack', 1.5, 3.7, 11.6, q * 2.7, 0x2a1b36, OHNE); o.kugel('leucht', 0.72, 4.85, 11.6, q * 2.7, F.lavaHell, OHNE); o.box('lack', 3, 5.4, 1.4, 0.6, 0, 10.4, q * 5.2, F.felsHell, OHNE); o.kugel('lack', 1, 0.4, 7.2, q * 5.4, F.gelb, OHNE); o.box('lack', 0.5, 1, 2.6, 0.2, 4.1, 9.3, q * 3.3, F.rot, { ...OHNE, rx: q * 0.3 }); }
  o.box('lack', 1.4, 3, 7, 0.9, 3.8, 4.4, 0, 0x2a1b36, OHNE); for (let i = 0; i < 5; i++) o.box('lack', 0.7, 1.1, 1, 0.25, 4.5, 5.4, (i - 2) * 1.25, F.creme, OHNE); if (zunge) o.box('lack', 1.2, 0.7, 2.8, 0.3, 4.7, 3.5, 0, F.koralle, OHNE);
  for (let i = 0; i < 7; i++) { const q = (i - 3) / 3; o.at(0, 16.4, q * 3.4, 0, q * 0.55).geo('lack', b.cache('feder', () => biege(new THREE.SphereGeometry(1, [5, 8, 12][b.s], [5, 8, 12][b.s]), v => { v.set(v.x * 0.35, v.y * 3.6 + 3, v.z * 0.95 * (1 - v.y * 0.25)); })), 0, 0, 0, BUNT[i % 6], { ...OHNE, s: 1.15 - Math.abs(q) * 0.3 }); }
}
export function fackel(o: Ort): void { o.stab('wand', 0.34, 7.5, 0, 3.75, 0, F.bambus, OHNE); o.geo('bett', o.bau.cache('fkorb', () => dreh([[0.4, 0], [1, 1.4], [1.1, 1.6], [0.7, 1.5]], [7, 10, 14][o.bau.s], 0.1, [])), 0, 7, 0, F.holzHell, OHNE); }
/** Alle Flammen als Instanzen, sie züngeln. */
export function flammen(b: Bau, st: Stoffe, orte: Platz[]): THREE.InstancedMesh {
  const g = fuege([{ g: dreh(weich([[0.001, 0], [0.95, 0.7], [0.75, 1.8], [0.001, 3.6]], 1 + b.s), 7 + b.s * 3, 0.1, []), farbe: F.lava }, { g: dreh(weich([[0.001, 0], [0.72, 0.5], [0.5, 1.3], [0.001, 2.5]], 1 + b.s), 7 + b.s * 3, 0.1, []).translate(0.4, 0.05, 0), farbe: F.lavaHell }]);
  return instanzen(b, 'Flamme', g, st.s({ bunt: true, leucht: 1.4, rand: 0, bewegung: 'float h = position.y * position.y * 0.07; transformed.x += sin( uZeit * 9.0 + cI.x + position.y * 1.6 ) * h; transformed.z += cos( uZeit * 7.3 + cI.z + position.y * 1.9 ) * h; transformed.y *= 1.0 + 0.16 * sin( uZeit * 11.0 + cI.x * 3.0 );' }), orte, { fest: false, schatten: false });
}

/** Piratenwrack am Nordstrand: gekippter Rumpf, gebrochener Mast, Totenkopfsegel, Schatzkiste. */
export function wrack(b: Bau, g: Gelaende): void {
  const { x, z, ry } = WRACK, o = b.at('Wrack', x, g.hoehe(x, z) + 0.5, z, ry, 0.16, 0.1), n = [10, 16, 24][b.s], q = [5, 8, 12][b.s], pos: number[] = [], uv: number[] = [], ix: number[] = [];
  for (let i = 0; i <= n; i++) { const t = i / n, X = -19 + 38 * t, br = 7.4 * Math.pow(Math.sin(Math.min(1, 0.18 + t * 0.82) * Math.PI), 0.55) + 0.1, ho = 8 + 5.5 * Math.pow(Math.abs(t * 2 - 1), 2.4); for (let j = 0; j <= q; j++) { const a = (j / q * 2 - 1), w = Math.sign(a) * Math.pow(Math.abs(a), 0.7); pos.push(X, ho * Math.pow(Math.abs(a), 1.9) - 1.5, br * w); uv.push(X, a * 6 + 6); if (i && j < q) { const c = i * (q + 1) + j, d = c - q - 1; ix.push(d, d + 1, c, d + 1, c + 1, c); } } }
  const rumpf = geo(pos, null, uv, ix), innen = geo(pos.map((v, i) => (i % 3 === 1 ? v + 0.1 : v * 0.97)), null, uv, ix.slice().reverse()); o.geo('holz', rumpf, 0, 0, 0, F.holz, { ao: false }); o.geo('holz', innen, 0, 0, 0, F.holzDunkel, OHNE);
  const deck: number[] = [], du: number[] = [], di: number[] = []; for (let i = 0; i <= 8; i++) { const X = -15 + i * 3.5, t = (X + 19) / 38, br = 6.4 * Math.pow(Math.sin(Math.min(1, 0.18 + t * 0.82) * Math.PI), 0.55); deck.push(X, 4.6, -br, X, 4.6, br); du.push(X, -br, X, br); if (i) di.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); } o.geo('holz', geo(deck, null, du, di), 0, 0, 0, F.holzHell, OHNE);
  o.box('holz', 7, 5, 11, 0.4, -14.5, 7.6, 0, F.holz, OHNE); for (const k of [-3, 0, 3]) o.box('leucht', 0.3, 1.8, 1.6, 0.2, -18.1, 8, k, F.lavaHell, OHNE); o.box('holz', 8, 0.6, 12, 0.2, -14.5, 10.3, 0, F.holzHell, OHNE);
  o.stab('holz', 0.75, 21, 1, 14, 0, F.holzDunkel, { ...OHNE, r2: 0.5 }); o.stab('holz', 0.4, 15, 1, 19, 0, F.holzDunkel, { ...OHNE, rx: Math.PI / 2 }); o.stab('holz', 0.6, 13, 22, 11.5, 0, F.holzDunkel, { ...OHNE, rz: -1.15 }); o.stab('holz', 0.7, 8, -9, 8, 0, F.holzDunkel, { ...OHNE, rz: 0.25 });
  const sg = new THREE.PlaneGeometry(13, 11, 10, 8), su = sg.attributes.uv; biege(sg, v => { v.z = 2.2 * Math.cos(v.x / 13 * Math.PI) * Math.cos((v.y - 2) / 13 * Math.PI) + 0.3; }); for (let i = 0; i < su.count; i++) su.setXY(i, (su.getX(i) - 0.5) * 9, (su.getY(i) - 0.5) * 8 + 0.6); o.geo('bild', sg, 1.6, 13.4, 0, 0x3a2d52, { ...OHNE, ry: Math.PI / 2 });
  const k = b.at('Schatz', x - 4, g.hoehe(x - 4, z - 20), z - 20, 1.9); k.box('holz', 3.4, 2.4, 5, 0.3, 0, 1.2, 0, F.holz, { ao: false }); for (const r of [-1.6, 0, 1.6]) k.box('lack', 3.7, 2.7, 0.5, 0.15, 0, 1.25, r, F.gelb, OHNE); k.at(-1.6, 2.5, 0, 0, 0, 0.9).box('holz', 3.4, 1, 5, 0.4, 1.7, 0.3, 0, F.holzHell, OHNE); for (let i = 0; i < 9; i++) k.kugel('lack', 0.75, Math.cos(i * 2.4) * 0.9, 2.5 + (i % 3) * 0.2, Math.sin(i * 1.7) * 1.7, i % 4 ? F.gelb : F.pink, OHNE);
}

/** Papagei mit großem Schnabel, etwa 4 hoch, schaut nach +x. */
function papagei(o: Ort, f: number, g: number): void {
  const b = o.bau; o.geo('lack', b.cache('pkoerper', () => dreh(weich([[0.001, 0], [1, 0.5], [1.15, 1.7], [0.8, 2.8], [0.001, 3.1]], 1 + b.s), 8 + b.s * 5, 0.1, [])), 0, 0, 0, f, { ...OHNE, rz: 0.2 }); o.kugel('lack', 1, 0, 3.2, 0, f, OHNE); o.geo('lack', b.cache('schnabel', () => biege(new THREE.SphereGeometry(0.62, 6 + b.s * 3, 5 + b.s * 2), v => { v.x = v.x * 1.5 + 0.2; v.y -= v.x > 0 ? v.x * v.x * 0.5 : 0; })), 0.95, 3.15, 0, F.gelb, OHNE);
  for (const q of [-1, 1]) { o.kugel('lack', 0.38, 0.6, 3.5, q * 0.62, 0xffffff, OHNE); o.kugel('lack', 0.19, 0.83, 3.52, q * 0.78, 0x1a1030, OHNE); o.kugel('lack', 1, -0.25, 1.7, q * 1, g, { ...OHNE, s: [0.75, 1.15, 0.35] }); } o.box('lack', 0.5, 3, 1, 0.2, -1, -0.9, 0, g, { ...OHNE, rz: -0.35 }); o.kugel('lack', 0.5, -0.4, 4.3, 0, g, { ...OHNE, s: [0.9, 1.2, 0.5] });
}
/** Hütte auf Stelzen mit Strohdach. */
function huette(b: Bau, g: Gelaende, x: number, z: number, ry: number, s: number): void {
  const o = b.at('Hütte', x, g.hoehe(x, z), z, ry, 0, 0, s); for (const p of [-4, 4]) for (const q of [-4, 4]) o.stab('wand', 0.5, 6, p, 2, q, F.bambus, { ao: false }); o.box('holz', 11, 0.7, 11, 0.2, 0, 4.6, 0, F.holzHell, { ao: false }); o.box('wand', 8, 6, 8, 0.4, 0, 8, 0, F.bambus, { ao: false }); o.box('lack', 0.5, 4.4, 2.8, 0.2, 4, 7.2, 0, 0x4a2a3a, OHNE); for (const q of [-1, 1]) o.box('leucht', 0.4, 1.6, 1.5, 0.2, 4.02, 8.4, q * 2.7, F.lavaHell, OHNE);
  o.geo('bett', b.cache('dach', () => dreh(weich([[8, 0], [7.8, 0.5], [4.6, 3.4], [1.4, 6.8], [0.001, 7.4]], 1 + b.s), [10, 16, 26][b.s], 0.1, [])), 0, 10.4, 0, F.stroh, OHNE); o.kugel('lack', 0.8, 0, 18, 0, F.rot, OHNE); for (let i = 0; i < 4; i++) o.box('holz', 2.4, 0.4, 3, 0.1, 6 + i * 0.9, 3.8 - i, 0, F.holz, OHNE);
}

/** Alles Feste: Tikis, Hütten, Startportal, Fackeln, Papageien, Podiumsplatz. Liefert die Flammenplätze. */
export function bauten(b: Bau, track: Track, g: Gelaende): Platz[] {
  const feuer: Platz[] = [], L = track.length, seit = (at: number, l: number, ein: number): [number, number, number] => { const a = lage(track, at * L), p = punkt(track, at * L, l, 0); return [p.x, p.z, a.ry + ein]; };
  for (const [at, l, s, f] of [[0.035, -24, 1.3, 0x86618a], [0.035, 24, 1.3, 0x6f6a96], [0.25, -27, 1.5, 0x7d7f9a], [0.292, 27, 1.2, 0x8a6688], [0.965, -25, 1.1, 0x6f6a96]] as const) { const [x, z, ry] = seit(at, l, Math.PI + (l > 0 ? 0.5 : -0.5)); tiki(b.at('Tiki', x, g.hoehe(x, z) - 0.4, z, ry, 0, 0, s), f); }
  // Startportal: zwei Tikisäulen mit Querbalken aus Bambus
  { const a = lage(track, 2); for (const q of [-1, 1]) { const p = punkt(track, 2, q * 13.4, 0), o = b.at('Portal', p.x, GRUND, p.z, a.ry + Math.PI); o.stab('holz', 2, 19, 0, 9.5, 0, F.holz, { ao: false }); for (const [h, f] of [[4, F.rot], [9, F.gelb], [14, F.tuerkis]] as const) { o.kugel('lack', 2.5, 0, h, 0, f, { ...OHNE, s: [1, 0.75, 1] }); for (const e of [-1, 1]) { o.kugel('lack', 0.6, 2, h + 0.5, e * 0.95, 0xffffff, OHNE); o.kugel('lack', 0.3, 2.48, h + 0.5, e * 1, 0x1a1030, OHNE); } o.box('lack', 0.6, 0.6, 1.9, 0.2, 2.3, h - 0.8, 0, 0x3a1530, OHNE); } feuer.push({ x: p.x, z: p.z, y: 19.4, s: 1.5 }); }
    const m = punkt(track, 2, 0, 0), o = b.at('Portalbalken', m.x, 17, m.z, a.ry); for (const h of [0, 1.7]) o.stab('wand', 0.8, 32, 0, h, 0, F.bambus, { ...OHNE, rx: Math.PI / 2 }); o.box('holz', 1.4, 5.4, 15, 0.5, 0, 1, 0, F.holz, { ao: false }); for (let i = 0; i < 9; i++) o.box('lack', 1.9, 1.5, 1.5, 0.2, 0, 1 + (i % 2 ? 0.8 : -0.8), (i - 4) * 1.55, i % 2 ? F.creme : 0x2a2038, OHNE); for (const q of [-1, 1]) papagei(o.at(0, 3.8, q * 5, Math.PI, 0, 0, 0.9), q > 0 ? F.rot : F.blau, F.gelb); }
  for (const [x, z, ry, s] of [[-6, 52, 1.2, 1.1], [34, 64, 1.8, 1.3], [80, 50, 2, 1], [196, 48, 1.4, 1.2], [470, 78, 2.6, 1.2]] as const) if (g.frei(x, z) > 20) huette(b, g, x, z, ry, s);
  const reihe = [0.012, 0.05, 0.075, 0.15, 0.2, 0.235, 0.262, 0.285, 0.94, 0.985]; for (const at of reihe) for (const q of [-1, 1]) { const [x, z, ry] = seit(at, q * 13.2, 0), y = g.hoehe(x, z); if (g.kueste(x, z) < 1 || y < -1.5) continue; fackel(b.at('Fackel', x, y, z, ry)); feuer.push({ x, z, y: y + 8.3, s: 0.8 }); }
  // Papageien auf der Hängebrücke und am Krater
  for (const [at, q, f, h] of [[0.575, 1, F.rot, F.blau], [0.6, -1, F.blau, F.gelb], [0.645, 1, F.gelb, F.rot], [0.685, -1, F.limette, F.koralle], [0.48, -1, F.pink, F.tuerkis]] as const) { const p = punkt(track, at * L, q * 10.6, 0); papagei(b.at('Papagei', p.x, p.y + 1.6, p.z, lage(track, at * L).ry + Math.PI * (q > 0 ? 0.65 : -0.65)), f, h); }
  // Platz fürs Podest: Steinscheibe, Tikis und Fackeln dahinter
  { const c = Math.cos(PODIUM.yaw), q = Math.sin(PODIUM.yaw), o = b.at('Podiumsplatz', PODIUM.x, GRUND, PODIUM.z, -PODIUM.yaw); o.geo('lack', dreh([[0.001, 0.4], [12.6, 0.4], [13, 0], [13, -2]].reverse() as [number, number][], [24, 40, 64][b.s], 0.2), 0, 0, 0, F.stein, OHNE); tiki(o.at(-14, 0, -11, 0.35, 0, 0, 1.05), 0x86618a); tiki(o.at(-14, 0, 11, -0.35, 0, 0, 1.05), 0x6f6a96); for (const w of [-15, 15]) { fackel(o.at(-4, 0, w)); feuer.push({ x: PODIUM.x - 4 * c - w * q, z: PODIUM.z - 4 * q + w * c, y: GRUND + 8.3, s: 1 }); } }
  return feuer;
}

/** Rauch über dem Krater, Papageienschwarm, Boote, Nachbarinseln. */
export function ferne(b: Bau, st: Stoffe): THREE.Object3D[] {
  const r = zufall(77), s = b.s, rauch: Platz[] = []; for (let i = 0; i < [9, 14, 18][s]; i++) rauch.push({ x: VULKAN.x + i * 0.001, z: VULKAN.z, y: VULKAN.hoch - 4, s: 1, ry: i * 2.4, farbe: i % 3 ? 0xffd9c8 : 0xf7b7b4 });
  const n = rauch.length, wolke = instanzen(b, 'Rauch', wolkeGlatt(4, 6, [7, 10, 14][s]), st.s({ bunt: true, rand: 0.8, bewegung: `float i = fract( ( cI.x - ${VULKAN.x.toFixed(1)} ) * 1000.0 / ${n}.0 + uZeit * 0.035 ), g = ( 5.0 + 44.0 * pow( i, 0.8 ) ) * smoothstep( 0.0, 0.08, i ) * smoothstep( 1.0, 0.82, i ); transformed *= g; transformed.y += i * 120.0; transformed.x += i * i * 90.0 + sin( i * 9.0 + uZeit * 0.2 ) * 5.0;` }), rauch, { fest: false, schatten: false }); wolke.frustumCulled = false;
  const vogel = fuege([{ g: new THREE.SphereGeometry(1, 8, 6), m: M(0, 0, 0, 0, 0, 0, [1.7, 0.6, 0.6]) }, { g: new THREE.ConeGeometry(0.4, 1.1, 6), farbe: F.gelb, m: M(2, 0, 0, 0, 0, -Math.PI / 2) }, ...[-1, 1].map(q => ({ g: geo([-0.8, 0, 0, 0.8, 0, 0, -0.9, 0.1, q * 3.4], null, null, q > 0 ? [0, 2, 1] : [0, 1, 2]), farbe: 0xffffff }))]);
  const schwarm = instanzen(b, 'Vogel', vogel, st.s({ bunt: true, seite: THREE.DoubleSide, bewegung: 'transformed.y += abs( position.z ) * 0.55 * sin( uZeit * 9.0 + cI.x ); float w = uZeit * 0.22 + cI.y, R = 26.0 + fract( cI.x * 0.13 ) * 22.0, c = cos( w ), s = sin( w ); transformed = vec3( transformed.x * -s - transformed.z * c + c * R, transformed.y + sin( uZeit * 0.7 + cI.x ) * 2.0, transformed.x * c - transformed.z * s + s * R );' }), Array.from({ length: [8, 14, 22][s] }, (_, i) => ({ x: [130, 250, 420][i % 3] + r() * 24, y: 46 + r() * 22, z: [90, 130, 120][i % 3] + r() * 24, farbe: BUNT[i % 6] })), { fest: false, schatten: false }); schwarm.frustumCulled = false;
  const insel = (saat: number) => fuege([{ g: biege(dreh(weich([[1, -0.06], [0.92, 0.03], [0.6, 0.2], [0.34, 0.62], [0.12, 0.92], [0.001, 0.96]], 2 + s), [16, 26, 40][s], 0.02, []), v => { const w = Math.atan2(v.z, v.x), k = 1 + 0.16 * Math.sin(w * 3 + saat) + 0.08 * Math.sin(w * 8 + v.y * 6); v.x *= k; v.z *= k; }), farbe: 0x3fb277 }, { g: dreh([[1.12, -0.06], [1.04, 0.015], [0.001, 0.02]], [16, 26, 40][s], 0.02, []), farbe: F.sandHell }]);
  const orte: Platz[] = [[-520, -420, 130], [-700, 260, 190], [160, -720, 170], [780, -560, 210], [1020, 180, 180], [700, 900, 220], [-60, 980, 170], [-420, 820, 130], [470, -900, 120]].map(([x, z, g], i) => ({ x, z, y: MEER, s: [g, g * (0.7 + (i % 3) * 0.25), g] as [number, number, number], ry: i * 1.3 }));
  return [wolke, schwarm, instanzen(b, 'Nachbarinsel', insel(2), st.s({ bunt: true, rand: 0.5 }), orte, { fest: false, schatten: false })];
}
/** Boot und Schwimmtiere auf der Lagune. */
export function lagune(b: Bau): void {
  const o = b.at('Kanu', LAGUNE.x - 14, MEER + 0.2, LAGUNE.z + 8, 0.7); o.geo('holz', b.cache('kanu', () => biege(new THREE.SphereGeometry(1, 10 + b.s * 6, 6 + b.s * 3, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), v => { v.set(v.x * 8, v.y * 1.7 + 1.3 + Math.abs(v.x) ** 3 * 1.4, v.z * 1.9); })), 0, 0, 0, F.rot, OHNE); o.box('holz', 1, 0.3, 3.2, 0.1, 0, 1.2, 0, F.holzHell, OHNE); papagei(o.at(2.5, 1.2, 0), F.tuerkis, F.pink);
  for (const [x, z, f, r] of [[16, -12, F.pink, 3], [30, 10, F.gelb, 2.4], [-34, -10, F.orange, 2.6]] as const) { const q = b.at('Schwimmring', LAGUNE.x + x, MEER + 0.5, LAGUNE.z + z); q.geo('lack', b.cache(`ring${r}`, () => new THREE.TorusGeometry(r, r * 0.36, 6 + b.s * 4, 14 + b.s * 10).rotateX(Math.PI / 2)), 0, 0, 0, f, OHNE); }
  const k = b.at('Krake', LAGUNE.x + 22, MEER - 0.4, LAGUNE.z + 20, 2.4); k.geo('lack', kugelhaufen([{ m: M(0, 3.6, 0, 0, 0, 0, [3.4, 4, 3.4]), seg: 12 + b.s * 8 }, { m: M(0, 1, 0, 0, 0, 0, [2.6, 2.4, 2.6]), seg: 10 + b.s * 6 }]), 0, 0, 0, F.lila, OHNE); for (const q of [-1, 1]) { k.kugel('lack', 0.95, 2.8, 3.4, q * 1.35, 0xffffff, OHNE); k.kugel('lack', 0.5, 3.55, 3.45, q * 1.35, 0x1a1030, OHNE); } for (let i = 0; i < 6; i++) { const w = i / 6 * Math.PI * 2 + 0.5; k.at(Math.cos(w) * 5.4, 0, Math.sin(w) * 5.4, -w).geo('lack', b.cache('arm', () => new THREE.TorusGeometry(1.9, 0.6, 5 + b.s * 2, 10 + b.s * 6, Math.PI * 1.15)), 0, 0, 0, F.lila, OHNE); }
}

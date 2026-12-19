import * as THREE from 'three';
import type { Track } from '../../../shared/track/track.ts';
import { dreh, px, rbox, zufall, type Bau, type Ort } from '../kit.ts';
import { KIES, meter, PLANKEN, punkt, schnitt, zug } from './bahn.ts';
import { BETON, DUNKEL, ROT, rohr, STAHL, traeger, WEISS } from './bauwerke.ts';
import { PLAETZE, type Gelaende } from './gelaende.ts';

/** Alles, was eine Rennstrecke bewohnt: Tribünen, Boxen, Startbrücke, Licht, Fahnen, Leuchtturm, Fahrerlager. */
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), E4 = new THREE.Matrix4(), TEAL = 0x0f6a72, GELB = 0xe9ad2c, NACHT = 0x17212c, HOLZ = 0x9a6f45;
export interface Orte { sitze: THREE.Matrix4[]; steher: THREE.Matrix4[]; fahnen: { m: THREE.Matrix4; bild: number }[]; reifen: { m: THREE.Matrix4; rot: boolean }[]; lichter: THREE.Matrix4[]; laster: THREE.Matrix4[] }

/** Kleinteil mit einfachen Kanten in jeder Stufe: spart auf hoch drei Viertel der Dreiecke. */
function klein(o: Ort, mat: Parameters<Ort['box']>[0], w: number, h: number, d: number, r: number, x: number, y: number, z: number, f: number, opt: Parameters<Ort['box']>[9] = {}): void { o.geo(mat, rbox(w, h, d, r, 0), x, y, z, f, opt); }

/** Tribüne: Ursprung vorn unten in der Mitte, Blick der Zuschauer nach +z. */
function tribuene(b: Bau, o: Ort, w: number, reihen: number, dach: boolean, orte: Orte, seed: number, voll: number): void {
  const R = zufall(seed), T = 0.88, S = 0.46, y0 = 1.9, tief = reihen * T, oben = y0 + reihen * S, p: THREE.Vector3[] = [V(0, -2.5, 0), V(0, y0 + 0.9, 0), V(0, y0 + 0.9, -0.16), V(0, y0, -0.16)];
  for (let r = 0; r < reihen; r++) { p.push(V(0, y0 + r * S, -1.1 - r * T), V(0, y0 + (r + 1) * S, -1.1 - r * T)); } p.push(V(0, oben, -2.2 - tief), V(0, oben + 1.1, -2.2 - tief), V(0, oben + 1.1, -2.4 - tief), V(0, -2.5, -2.4 - tief));
  const links = p.map(q => V(-w / 2, q.y, q.z)), rechts = p.map(q => V(w / 2, q.y, q.z)); o.geo('wand', zug([links, rechts]), 0, 0, 0, 0xc4beb2, { ao: false });
  for (const s of [-1, 1]) { const sh = new THREE.Shape(); p.forEach((q, i) => { if (i) sh.lineTo(q.z * -s, q.y); else sh.moveTo(q.z * -s, q.y); }); const g = new THREE.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: false }), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0, 0); o.at(s * w / 2, 0, 0, s * Math.PI / 2).geo('wand', g, 0, 0, s > 0 ? -0.02 : -0.02, 0xaea89c, { ao: false }); }
  // Sitzreihen als farbige Bänke, dazwischen Treppen
  const bloecke = Math.max(2, Math.round(w / 11)), bw = w / bloecke, farben = [ROT, 0xd9d4c8, TEAL, 0xd9d4c8];
  for (let k = 0; k < bloecke; k++) { const x = -w / 2 + (k + 0.5) * bw; for (let r = 0; r < reihen; r++) { const y = y0 + r * S, z = -1.1 - r * T + 0.42; klein(o, 'plastik', bw - 1.5, 0.09, 0.4, 0.03, x, y + 0.42, z, farben[(k + (r > reihen * 0.6 ? 1 : 0)) % 4], { ao: false, fest: false, schatten: false }); if (b.s) klein(o, 'plastik', bw - 1.5, 0.36, 0.07, 0.03, x, y + 0.64, z - 0.2, farben[(k + (r > reihen * 0.6 ? 1 : 0)) % 4], { ao: false, fest: false, schatten: false });
      const n = Math.floor((bw - 1.7) / 0.56); for (let i = 0; i < n; i++) if (R() < voll) { const q = o.at(x - (n - 1) * 0.28 + i * 0.56 + (R() - 0.5) * 0.08, y + (R() < 0.16 ? 0.28 : 0), z, (R() - 0.5) * 0.5, 0, 0, 0.93 + R() * 0.14); orte.sitze.push(q.m); } }
    if (b.s === 2 && k) for (let r = 0; r < reihen; r++) klein(o, 'wand', 1.1, S / 2, 0.4, 0.02, x - bw / 2, y0 + r * S + S / 4, -1.1 - r * T + 0.24, 0xd8d2c4, { ao: false, fest: false, schatten: false }); }
  for (const [y, z] of [[y0 + 1.55, -0.08], [y0 + 1.95, -0.08]]) for (let k = 0; k < Math.ceil(w / 22); k++) { const l = w / Math.ceil(w / 22); klein(o, 'metall', l, 0.05, 0.05, 0.01, -w / 2 + (k + 0.5) * l, y, z, STAHL, { ao: false, fest: false, schatten: false }); }
  // Banden an der Brüstung
  const bn = Math.max(1, Math.round(w / 14)); for (let k = 0; k < bn; k++) { const i = (k * 5 + seed) % 12; o.geo('bild', rbox(w / bn - 0.3, 1.5, 0.06, 0.01, 0, { pz: px((i % 2) * 1024 + 2, Math.floor(i / 2) * 128 + 2, 1020, 124), rest: px(600, 780, 8, 8) }), -w / 2 + (k + 0.5) * w / bn, y0 - 0.4, 0.05, 0xffffff, { ao: false, fest: false, schatten: false }); }
  if (!dach) return;
  // Kragdach: geschwungene Binder hinten gehalten, helle Platte, Lichtkante
  const n = Math.max(2, Math.round(w / 15)), yd = oben + 5.4, zh = -2.2 - tief, zv = 2.2, linie = (t: number) => V(0, yd + 2.4 * Math.sin(t * 1.9) - 0.4 * t, zh - 2 + (zv - zh + 2) * t), M = [4, 7, 10][b.s];
  for (let k = 0; k <= n; k++) { const x = -w / 2 + 0.6 + (w - 1.2) * k / n, q: THREE.Vector3[][] = []; for (let i = 0; i <= M; i++) { const t = i / M, c = linie(t), h = 1.35 * (1 - t) + 0.22; q.push([V(x - 0.16, c.y - 0.06 - h, c.z), V(x + 0.16, c.y - 0.06 - h, c.z), V(x + 0.16, c.y - 0.06, c.z), V(x - 0.16, c.y - 0.06, c.z)]); } o.geo('lack', zug(q, true, true), 0, 0, 0, WEISS, { ao: false, fest: false });
    traeger2(o, V(x, -2, zh - 0.6), V(x, yd - 0.5, zh - 1.2), 0.5, 0.8, WEISS); rohrO(o, V(x, oben + 0.6, zh + 0.3), V(x, linie(0.42).y - 0.9, linie(0.42).z), 0.14, ROT); }
  const ob: THREE.Vector3[][] = []; for (const x of [-w / 2 - 0.8, w / 2 + 0.8]) { const q: THREE.Vector3[] = []; for (let i = 0; i <= M; i++) { const c = linie(i / M); q.push(V(x, c.y + 0.24, c.z)); } for (let i = M; i >= 0; i--) { const c = linie(i / M); q.push(V(x, c.y, c.z)); } ob.push(q); } o.geo('lack', zug([ob[1], ob[0]], true, true), 0, 0, 0, 0xe8e4da, { ao: false });
  const vk = linie(1); klein(o, 'lack', w + 1.7, 0.75, 0.2, 0.05, 0, vk.y - 0.05, vk.z + 0.1, ROT, { ao: false, fest: false }); klein(o, 'leucht', w, 0.07, 0.12, 0.02, 0, vk.y - 0.44, vk.z - 0.1, 0xffd9a0, { ao: false, fest: false });
}
function traeger2(o: Ort, a: THREE.Vector3, c: THREE.Vector3, br: number, ho: number, f: number): void { traeger(o.bau, o.name, a.applyMatrix4(o.m), c.applyMatrix4(o.m), br, ho, f, 'lack', V(0, 0, 1).transformDirection(o.m)); }
function rohrO(o: Ort, a: THREE.Vector3, c: THREE.Vector3, r: number, f: number): void { rohr(o.bau, o.name, a.applyMatrix4(o.m), c.applyMatrix4(o.m), r, f, { fest: false }); }

/** Boxengebäude mit zwölf Garagen, verglastem Obergeschoss, Dachterrasse und Rennleitungsturm. Blick zur Bahn (−z). */
function boxen(b: Bau, orte: Orte): void {
  const y = PLAETZE.boxen.y, X0 = -150, W = 10.5, N = 12, L = W * N, o = b.at('Boxen', X0 + L / 2, y, 23, Math.PI), T = 12;
  o.box('wand', L + 1, 0.3, T + 8, 0.05, 0, 0.0, -T / 2 + 2, 0xa39d92, { ao: false });
  for (let k = 0; k <= N; k++) o.box('wand', 0.6, 4.6, T, 0.05, -L / 2 + k * W, 2.3, -T / 2, 0xd6d0c3);
  o.box('wand', L + 0.6, 4.6, 0.4, 0.05, 0, 2.3, -T + 0.2, 0xb9b3a7); o.box('lack', L + 2.4, 0.7, T + 3.6, 0.08, 0, 4.95, -T / 2 + 1.6, WEISS, { ao: false }); klein(o, 'lack', L + 2.4, 0.16, 0.2, 0.04, 0, 4.95, 3.45, ROT, { ao: false, fest: false });
  const R = zufall(4); for (let k = 0; k < N; k++) { const x = -L / 2 + (N - 1 - k + 0.5) * W, auf = [0.2, 0.75, 1, 0.45, 1, 0, 0.9, 1, 0.3, 1, 0.65, 1][k], h = 3.6 * (1 - auf); if (h > 0.1) o.box('metall', W - 1, h, 0.12, 0.03, x, 3.6 - h / 2, -0.5, 0xb6bcc0, { ao: false });
    o.geo('bild', rbox(3.6, 0.95, 0.1, 0.02, 0, { pz: px((k % 8) * 256 + 1, 1024 + Math.floor(k / 8) * 128 + 1, 254, 126), rest: px(300, 780, 8, 8) }), x, 4.08, 0.06, 0xffffff, { ao: false, fest: false });
    klein(o, 'leucht', W - 3, 0.1, 0.3, 0.02, x, 4.3, -5, 0xfff0d6, { ao: false, fest: false }); if (auf > 0.4) { o.box('lack', W - 1.4, 1.2, 0.8, 0.08, x, 0.75, -T + 1.2, [ROT, TEAL, GELB, NACHT][k % 4]); o.box('lack', 1.1, 1.5, 0.6, 0.06, x + 3, 0.9, -7, [NACHT, ROT, TEAL, GELB][k % 4]); for (let i = 0; i < 2; i++) orte.steher.push(o.at(x - 2 + R() * 4, 0.15, -1.5 + R() * 3.4, R() * 6).m); } }
  // Obergeschoss
  o.box('glas', L - 8, 3.2, T - 3, 0.05, 0, 6.9, -T / 2, 0x6f8894, { ao: false }); klein(o, 'matt', L - 9, 0.2, T - 4, 0.05, 0, 5.4, -T / 2, 0x6c5a48, { ao: false, fest: false }); klein(o, 'wand', L - 9, 3.1, 0.3, 0.05, 0, 6.9, -T + 3, 0xb9ab97, { ao: false, fest: false });
  for (let k = 0; k <= N * 2; k++) klein(o, 'lack', 0.14, 3.2, 0.2, 0.02, -L / 2 + 4 + k * (L - 8) / (N * 2), 6.9, -1.45, NACHT, { ao: false, fest: false }); for (let k = 0; k < N; k++) klein(o, 'leucht', 4, 0.08, 0.3, 0.02, -L / 2 + (k + 0.5) * W, 8.2, -6, 0xffdfb0, { ao: false, fest: false });
  o.box('lack', L - 4, 0.5, T + 1.4, 0.08, 0, 8.75, -T / 2 + 0.3, WEISS, { ao: false }); for (const z of [0.8, 3.2]) for (const h of [0.55, 1.05]) klein(o, 'metall', L, 0.05, 0.05, 0.01, 0, (z > 2 ? 5.3 : 9) + h, z, STAHL, { ao: false, fest: false });
  for (let k = 0; k <= N * 2; k++) for (const z of [0.8, 3.2]) klein(o, 'metall', 0.05, 1.05, 0.05, 0.01, -L / 2 + k * L / (N * 2), (z > 2 ? 5.3 : 9) + 0.52, z, STAHL, { ao: false, fest: false, schatten: false }); for (let k = 0; k < 70; k++) orte.steher.push(o.at((R() - 0.5) * (L - 8), k % 3 ? 5.3 : 9, k % 3 ? 2.1 + R() * 0.7 : -R() * 3, (R() - 0.5) * 1.2).m);
  // Rennleitung: Turm am Ostende
  const t = b.at('Rennleitung', X0 + L + 8, y, 28, Math.PI); t.box('wand', 11, 10.4, 11, 0.15, 0, 5.2, 0, 0xd6d0c3); t.box('glas', 12.4, 3.1, 12.4, 0.1, 0, 12, 0, 0x5d7683, { ao: false }); t.box('wand', 5, 3, 5, 0.1, 0, 12, 0, 0x8d8678, { ao: false }); t.box('lack', 13.6, 0.6, 13.6, 0.1, 0, 10.4, 0, WEISS, { ao: false }); t.box('lack', 13.6, 0.7, 13.6, 0.1, 0, 13.8, 0, WEISS, { ao: false }); t.box('lack', 13.7, 0.2, 13.7, 0.05, 0, 13.8, 0, ROT, { ao: false });
  for (const x of [-6, -2, 2, 6]) for (const z of [-6.1, 6.1]) klein(t, 'lack', 0.16, 3, 0.16, 0.02, x, 12, z, NACHT, { ao: false, fest: false }); t.stab('metall', 0.12, 7, 2, 17.4, 0, STAHL, { ao: false }); t.geo('bild', rbox(9, 2.25, 0.16, 0.03, 0, { pz: px(2, 2, 1020, 124), rest: px(10, 10, 4, 4) }), 0, 7.6, 5.6, 0xffffff, { ao: false, fest: false });
  klein(t, 'glas', 4, 5, 0.1, 0.02, -2.6, 3.2, 5.56, 0x6f8894, { ao: false, fest: false });
}

/** Startbrücke: Fachwerk über der Linie mit Schriftzug zu beiden Seiten und Ampel. */
function startbruecke(b: Bau, g: Gelaende): void {
  const x = -60, y = 12 + 11.5; for (const z of [-11.6, 11.6]) { const f = g.hoehe(x, z) - 0.5; for (const dx of [-1.3, 1.3]) rohr(b, 'Startbrücke', V(x + dx, f, z), V(x + dx, y + 3.4, z), 0.24, WEISS); for (let k = 0; k < 6; k++) rohr(b, 'Startbrücke', V(x + (k % 2 ? 1.3 : -1.3), f + 0.6 + k * 2.3, z), V(x + (k % 2 ? -1.3 : 1.3), f + 2.9 + k * 2.3, z), 0.1, WEISS); b.at('Startbrücke', x, f + 0.5, z).box('wand', 4.4, 1.1, 1.9, 0.1, 0, 0, 0, BETON); }
  for (const dx of [-1.3, 1.3]) for (const h of [0.3, 3.4]) rohr(b, 'Startbrücke', V(x + dx, y + h, -11.6), V(x + dx, y + h, 11.6), 0.2, WEISS);
  for (let k = 0; k < 10; k++) { const z = -11.6 + k * 2.32; for (const dx of [-1.3, 1.3]) rohr(b, 'Startbrücke', V(x + dx, y + (k % 2 ? 0.3 : 3.4), z), V(x + dx, y + (k % 2 ? 3.4 : 0.3), z + 2.32), 0.09, WEISS); }
  for (const r of [-1, 1]) b.at('Startbrücke', x + r * 1.55, y + 1.85, 0, r * Math.PI / 2).geo('bild', rbox(21, 2.65, 0.14, 0.03, 0, { pz: px(2, 770, 2044, 252), rest: px(300, 780, 8, 8) }), 0, 0, 0, 0xffffff, { ao: false });
  const a = b.at('Ampel', x - 1.7, y - 0.15, 0, -Math.PI / 2); a.box('matt', 5.2, 0.3, 0.3, 0.05, 0, 0.3, 0, NACHT, { ao: false, fest: false }); for (let k = 0; k < 4; k++) a.box('leucht', 0.5, 0.08, 0.3, 0.02, -1.8 + k * 1.2, 0.12, 0.02, 0x4a0a06, { ao: false, fest: false });
}

function leuchtturm(b: Bau): void {
  const p = PLAETZE.turm, o = b.at('Leuchtturm', p.x, p.y, p.z), seg = [14, 24, 40][b.s], r = (h: number) => 3.5 - 1.35 * Math.sqrt(h / 24), st = 6;
  o.geo('wand', dreh([[0, -2], [5, -2], [5, 0.6], [4.2, 0.9]], seg), 0, 0, 0, 0x9c9488, { ao: false });
  for (let k = 0; k < st; k++) { const a = k * 4, e = a + 4; o.geo('wand', new THREE.LatheGeometry([0, 0.5, 1].map(t => new THREE.Vector2(r(a + t * 4), a + t * 4)), seg), 0, 0.6, 0, k % 2 ? 0xb83420 : 0xece7db, { ao: false }); for (const w of [0.4, 2.5, 4.6]) klein(o, 'matt', 0.7, 1.1, 0.3, 0.05, Math.sin(w + k) * (r(a + 2) - 0.02), e - 1.4, Math.cos(w + k) * (r(a + 2) - 0.02), 0x1d2226, { ao: false, fest: false, ry: w + k }); }
  o.geo('lack', dreh([[0, 24.4], [2.2, 24.4], [3.5, 25.1], [3.5, 25.4], [0, 25.4]], seg), 0, 0, 0, NACHT, { ao: false }); for (let k = 0; k < [8, 14, 22][b.s]; k++) { const a = k / [8, 14, 22][b.s] * Math.PI * 2; o.stab('metall', 0.04, 1.1, Math.cos(a) * 3.35, 25.95, Math.sin(a) * 3.35, 0x3a4046, { ao: false, fest: false, seg: 5 }); }
  const ring = new THREE.TorusGeometry(3.35, 0.05, 5, seg).rotateX(Math.PI / 2); for (const h of [25.95, 26.5]) o.geo('metall', ring, 0, h, 0, 0x3a4046, { ao: false, fest: false });
  o.stab('glas', 1.55, 2.6, 0, 26.7, 0, 0x9fb4bd, { ao: false, fest: false }); o.kugel('leucht', 0.62, 0, 26.7, 0, 0xffd08a, { ao: false, fest: false }); for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; o.stab('lack', 0.06, 2.6, Math.cos(a) * 1.58, 26.7, Math.sin(a) * 1.58, NACHT, { ao: false, fest: false, seg: 5 }); }
  o.geo('lack', dreh([[0, 30.2], [0.25, 29.6], [1.2, 28.9], [2.05, 28], [0, 28]].reverse() as [number, number][], seg), 0, 0, 0, 0xb83420, { ao: false }); o.stab('metall', 0.05, 1.8, 0, 31, 0, STAHL, { ao: false, fest: false, seg: 5 });
  haus(b.at('Wärterhaus', p.x - 13, p.y - 0.4, p.z + 5, 0.5), 10, 6.5, 0xe4dccb, 0x8f3d28);
}
/** Kleines Haus mit Satteldach. */
function haus(o: Ort, w: number, d: number, wand: number, dach: number): void {
  o.box('wand', w, 4, d, 0.05, 0, 1.6, 0, wand); const g = new THREE.Shape(); g.moveTo(-d / 2, 0); g.lineTo(d / 2, 0); g.lineTo(0, d * 0.42); g.closePath(); const e = new THREE.ExtrudeGeometry(g, { depth: w, bevelEnabled: false }), uv = e.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0, 0); o.geo('wand', e, -w / 2, 3.6, 0, wand, { ry: Math.PI / 2, ao: false });
  const l = Math.hypot(d / 2, d * 0.42) + 0.5, a = Math.atan2(d * 0.42, d / 2); for (const s of [-1, 1]) o.box('matt', w + 0.8, 0.22, l, 0.04, 0, 3.6 + d * 0.21 + 0.08, s * (d / 4 + 0.1), dach, { rx: s * a, ao: false });
  o.box('wand', 0.9, 2, 0.9, 0.05, w * 0.3, 3.8 + d * 0.42, 0, 0x8a5240, { ao: false }); o.box('lack', 1.1, 2.1, 0.12, 0.03, -w * 0.1, 1.2, d / 2 + 0.02, TEAL, { ao: false }); for (const x of [-0.34, 0.2, 0.38]) { klein(o, 'lack', 1.3, 1.2, 0.1, 0.03, x * w, 2, d / 2 + 0.02, WEISS, { ao: false, fest: false }); klein(o, 'leucht', 1.05, 0.95, 0.1, 0.02, x * w, 2, d / 2 + 0.05, 0x8a5a24, { ao: false, fest: false }); }
}

function mast(b: Bau, x: number, z: number, zu: THREE.Vector3, g: Gelaende, orte: Orte): void {
  const y = g.hoehe(x, z) - 0.5, H = 27, ry = Math.atan2(zu.x - x, zu.z - z), o = b.at('Flutlicht', x, y, z, ry); o.box('wand', 2, 1.6, 2, 0.1, 0, 0.6, 0, BETON); o.stab('lack', 0.42, H, 0, H / 2 + 1, 0, 0xc9ccca, { r2: 0.2, ao: false });
  for (let r = 0; r < 3; r++) { klein(o, 'lack', 5.4, 0.16, 0.2, 0.03, 0, H - 0.6 + r * 1.25, 0.2, STAHL, { ao: false, fest: false }); for (let k = 0; k < 5; k++) orte.lichter.push(o.at(-2.2 + k * 1.1, H - 0.6 + r * 1.25, 0.45, 0, 0.5).m); }
  klein(o, 'metall', 5.6, 0.06, 1.1, 0.02, 0, H - 1.5, -0.2, STAHL, { ao: false, fest: false });
}

/** Sendewagen und Auflieger im Fahrerlager. */
function laster(o: Ort, f: number, bande: number): void {
  o.box('lack', 13, 2.9, 2.5, 0.12, 0, 2.75, 0, f); klein(o, 'matt', 13, 0.35, 2.2, 0.05, 0, 1.1, 0, NACHT, { ao: false, fest: false }); o.box('lack', 2.3, 2.6, 2.4, 0.35, 8.1, 2, 0, WEISS); klein(o, 'glas', 0.4, 1, 2.1, 0.08, 9.12, 2.55, 0, 0x2b3a44, { ao: false, fest: false });
  for (const x of [-5, -3.7, -2.4, 5.6, 8.2]) for (const z of [-1.05, 1.05]) o.stab('gummi', 0.52, 0.34, x, 0.52, z, 0x15161a, { rx: Math.PI / 2, ao: false, fest: false, seg: 12 });
  for (const r of [0, Math.PI]) o.at(0, 2.9, 0, r).geo('bild', rbox(12.4, 1.55, 0.04, 0.01, 0, { pz: px((bande % 2) * 1024 + 2, Math.floor(bande / 2) * 128 + 2, 1020, 124), rest: px(10, 10, 4, 4) }), 0, 0, 1.27, 0xffffff, { ao: false, fest: false });
}
function zelt(o: Ort, w: number, f: number): void {
  for (const x of [-1, 1]) for (const z of [-1, 1]) o.stab('metall', 0.06, 2.6, x * (w / 2 - 0.2), 1.3, z * (w / 2 - 0.2), STAHL, { ao: false, fest: false, seg: 5 });
  const g = new THREE.ConeGeometry(w * 0.72, w * 0.36, 4, 1, true).rotateY(Math.PI / 4); o.geo('papier', g, 0, 2.55 + w * 0.18, 0, f, { ao: false }); for (let k = 0; k < 4; k++) o.at(0, 0, 0, k * Math.PI / 2).box('papier', w, 0.5, 0.04, 0.01, 0, 2.4, w / 2, f, { ao: false, fest: false });
}

export function anlage(b: Bau, track: Track, g: Gelaende): Orte {
  const R = zufall(12), orte: Orte = { sitze: [], steher: [], fahnen: [], reifen: [], lichter: [], laster: [] }, voll = [0.12, 0.18, 0.6][b.s], fahne = (x: number, z: number, h: number, bild: number, y = g.hoehe(x, z)) => { rohr(b, 'Fahnenmast', V(x, y - 0.4, z), V(x, y + h, z), 0.07, 0xd9dbd8, { mat: 'metall', seg: 6, fest: false }); orte.fahnen.push({ m: new THREE.Matrix4().makeTranslation(x, y + h - 0.1, z), bild }); };
  // Haupttribüne in drei Teilen, Kurven- und Loopingtribüne
  const y = 11.8; for (const [x, w, k] of [[-101, 50, 3], [-46, 52, 8], [8, 48, 5]]) tribuene(b, b.at('Haupttribüne', x, y, -15.2), w, 15, true, orte, k, voll);
  { const c = schnitt(track, 378), p = punkt(c, -24, 0), h = g.hoehe(p.x, p.z); tribuene(b, b.at('Osttribüne', p.x, h + 2.6, p.z, Math.atan2(c.aus.x, c.aus.z)), 36, 11, false, orte, 21, voll); }
  { const x = 136, z = -48; tribuene(b, b.at('Loopingtribüne', x, g.hoehe(x + 5, z) - 0.6, z, -Math.PI / 2), 38, 12, true, orte, 33, voll); }
  { const c = schnitt(track, 2238), p = punkt(c, 22, 0); tribuene(b, b.at('Westtribüne', p.x, g.hoehe(p.x - 4, p.z) + 1.4, p.z, Math.atan2(-c.aus.x, -c.aus.z)), 36, 11, false, orte, 45, voll); }
  boxen(b, orte); startbruecke(b, g); leuchtturm(b);
  // Videowand im Innenfeld, Blick zur Haupttribüne
  { const o = b.at('Videowand', 22, g.hoehe(22, 30), 30, Math.PI); for (const x of [-6, 6]) o.box('lack', 0.7, 8, 0.7, 0.06, x, 3, -0.6, NACHT); o.box('matt', 17, 9, 0.9, 0.12, 0, 9.4, 0, NACHT); o.geo('bild', rbox(16, 8, 0.08, 0.02, 0, { pz: px(2, 1282, 1020, 508), rest: px(10, 1300, 4, 4) }), 0, 9.4, 0.5, 0xffffff, { ao: false, fest: false }); }
  // Flutlicht an Start, Kurven und Looping
  for (const [s, l] of [[2470, 43], [30, -42], [118, 28], [232, -24], [330, 30], [470, -20], [640, 26], [1640, -24], [1795, 30], [1990, 30], [2120, -24], [2290, -28], [2400, 30]]) { const c = schnitt(track, s), p = punkt(c, l, 0); mast(b, p.x, p.z, c.p, g, orte); }
  // Fahnen: Einfahrt, Tribünenkrone, Podium, Leuchtturm
  for (let k = 0; k < 9; k++) fahne(-128 + k * 19.5, -39.5, 25, k % 4, 11.8); for (let k = 0; k < 7; k++) fahne(150 + k * 14, -17, 9, (k + 1) % 4); for (const a of [-1, 0, 1]) fahne(PLAETZE.podium.x + 10 + a * 1.5, PLAETZE.podium.z - 14 + a * 1 + 1, 11, a + 1); for (let k = 0; k < 4; k++) { const c = punkt(schnitt(track, 2180 + k * 36), 18.5, 0); fahne(c.x, c.z, 9, k % 4); }
  // Aussichtsplatz fürs Podest: helles Pflaster, Sitzmauer, niedrige Brüstung zum Meer
  { const p = PLAETZE.podium, o = b.at('Aussichtsplatz', p.x, p.y, p.z), seg = [24, 40, 72][b.s]; o.geo('wand', dreh([[0, -1.5], [14.4, -1.5], [14.4, 0.02], [0, 0.02]], seg, 0.05), 0, 0, 0, 0xcabfac, { ao: false, fest: false }); o.geo('wand', dreh([[12.6, 0.02], [12.6, 0.05], [11.9, 0.05], [11.9, 0.02]].reverse() as [number, number][], seg, 0.005), 0, 0, 0, 0x8e4a35, { ao: false, fest: false });
    for (let k = 0; k < [14, 22, 30][b.s]; k++) { const a = -0.75 + k / [13, 21, 29][b.s] * 2.35; klein(o, 'lack', 0.09, 1, 0.09, 0.02, Math.cos(a) * 14.1, 0.5, Math.sin(a) * 14.1, 0xe2ded4, { ao: false, fest: false }); } for (const h of [0.5, 1]) o.geo('lack', new THREE.TorusGeometry(14.1, 0.05, 5, 40, 2.35).rotateX(Math.PI / 2).rotateY(0.75 - 0), 0, h, 0, 0xe2ded4, { ao: false, fest: false }); }
  // Fahrerlager
  for (let k = 0; k < 8; k++) laster(b.at('Lastzug', -152 + k * 18, PLAETZE.boxen.y - 0.1, 60, (R() - 0.5) * 0.04), [ROT, NACHT, TEAL, WEISS, GELB, WEISS, NACHT, ROT][k], (k * 7) % 12); for (let k = 0; k < 9; k++) zelt(b.at('Zelt', -150 + k * 15.5, PLAETZE.boxen.y - 0.05, 46 + (k % 2) * 3, R() * 0.1), 5, [WEISS, ROT, WEISS, GELB][k % 4]);
  // Streckenposten: Hütte, Posten mit Flagge
  for (const [s, l] of [[462, -16], [618, -15], [745, 16], [905, 17], [1630, 14.5], [1770, -16], [1948, 14.5], [2058, -15.5], [2140, 16], [2320, -13.5]]) { const c = schnitt(track, s), p = punkt(c, l, 0), yy = g.hoehe(p.x, p.z), o = b.at('Streckenposten', p.x, yy, p.z, Math.atan2(c.aus.x, c.aus.z) + (l > 0 ? Math.PI : 0)); o.box('wand', 3, 0.5, 2.6, 0.04, 0, 0.05, 0, BETON); o.box('lack', 2.6, 2.2, 0.12, 0.04, 0, 1.4, -1.1, GELB); for (const x of [-1.3, 1.3]) o.box('lack', 0.12, 2.2, 2.2, 0.04, x, 1.4, 0, GELB, { ao: false }); o.box('lack', 3.2, 0.14, 2.9, 0.04, 0, 2.56, 0, WEISS, { ao: false }); o.box('lack', 2.6, 1, 0.1, 0.03, 0, 0.8, 1.1, GELB); orte.steher.push(o.at(-0.5, 0.3, 0.2).m, o.at(1.8, 0, 1.1).m); }
  // Pfeiltafeln und Bremsschilder
  for (const [s, l] of [[392, -12.4], [415, -12.4], [548, -12.4], [572, -12.4], [800, -12.4], [826, -12.4], [1010, -12.4], [1034, -12.4], [1812, 12.4], [1840, 12.4], [1984, 12.4], [2010, 12.4], [2190, 12.4], [2220, 12.4], [2420, 12.4]]) { const c = schnitt(track, s), p = punkt(c, l, 0), t = c.t, o = b.at('Pfeiltafel', p.x, g.hoehe(p.x, p.z), p.z, Math.atan2(-t.x * 0.85 - c.aus.x * Math.sign(l) * 0.5, -t.z * 0.85 - c.aus.z * Math.sign(l) * 0.5)), rechtsrum = l < 0; const u = px(1026, 1154, 508, 124), q: [number, number, number, number] = rechtsrum ? u : [u[2], u[1], u[0], u[3]]; for (const x of [-1.6, 1.6]) o.stab('metall', 0.07, 4.4, x, 2, -0.1, STAHL, { ao: false, fest: false, seg: 6 }); o.geo('bild', rbox(4.8, 1.2, 0.1, 0.02, 0, { pz: q, rest: px(1030, 1156, 4, 4) }), 0, 3.6, 0, 0xffffff, { ao: false }); }
  for (const [s, l, k] of [[230, -11.6, 2], [262, -11.6, 0], [294, -11.6, 1], [1700, 11.6, 2], [1735, 11.6, 0], [1765, 11.6, 1], [2120, 13.4, 0], [2138, 13.4, 1]]) { const c = schnitt(track, s), p = punkt(c, l, 0), o = b.at('Bremsschild', p.x, g.hoehe(p.x, p.z), p.z, Math.atan2(-c.t.x, -c.t.z)); for (const x of [-0.5, 0.5]) o.stab('metall', 0.05, 3.2, x, 1.6, -0.08, STAHL, { ao: false, fest: false, seg: 5 }); o.geo('bild', rbox(1.5, 1.5, 0.08, 0.02, 0, { pz: px(1537 + k * 128, 1153, 126, 126), rest: px(1540, 1156, 4, 4) }), 0, 2.9, 0, 0xffffff, { ao: false, fest: false }); }
  // Reifenstapel vor den Leitplanken der Kiesbetten
  for (const w of PLANKEN) if (w.e > 5 && KIES.some(k => k.seite === w.seite && k.von < w.bis && k.bis > w.von)) meter(track, w.von, w.bis, 1.25).forEach((s, i) => { const c = schnitt(track, s), p = punkt(c, w.seite * 7.27, 0).addScaledVector(c.aus, w.seite * (w.e - 0.85)); p.y = Math.max(g.hoehe(p.x, p.z), p.y - 0.45); orte.reifen.push({ m: new THREE.Matrix4().makeRotationY(R() * 6).setPosition(p), rot: i % 4 < 2 }); });
  void DUNKEL; void HOLZ; void E4; return orte;
}

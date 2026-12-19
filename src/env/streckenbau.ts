import * as THREE from 'three';
import { newFrame, type Track } from '../../shared/track/track.ts';
import { KIND } from '../../shared/track/pieces.ts';
import { Ort, px, rbox, zufall, type Bau } from './kit.ts';
import { bloecke } from './spielzeug.ts';
import { buch, FARBE } from './moebel.ts';

/** Aufbauten, die sich nach der Bahn richten: Bücherstapel, Brückenpfeiler, Startbogen, Looping-Gerüst, Schilder. */
export interface Flaeche { x: number; z: number; w: number; d: number; ry: number; y: number }
type Boden = (x: number, z: number) => number;
const DICKE = 0.45, HALB = 7.6, F = newFrame();

/** Achsen der Bahn bei s: x = Fahrtrichtung, y = oben, z = rechts. */
export function achsen(track: Track, s: number): THREE.Matrix4 {
  const f = track.frame(((s % track.length) + track.length) % track.length, F);
  return new THREE.Matrix4().makeBasis(new THREE.Vector3(f.tx, f.ty, f.tz), new THREE.Vector3(f.ux, f.uy, f.uz), new THREE.Vector3(f.rx, f.ry, f.rz)).setPosition(f.px, f.py, f.pz);
}
const flach = (track: Track, s: number) => { const f = track.frame(s, F); return { x: f.px, y: f.py, z: f.pz, ry: Math.atan2(-f.tz, f.tx) }; };
/** Tiefste Stelle der Bahnunterseite über einem Stück, gemessen im Koordinatensystem `inv`. */
function unterkante(track: Track, s: number, len: number, inv: THREE.Matrix4, breit = HALB): number {
  let y = Infinity; const v = new THREE.Vector3(), e = new THREE.Matrix4();
  for (let d = -len / 2 - 0.5; d <= len / 2 + 0.5; d += 0.75) { e.copy(achsen(track, s + d)).premultiply(inv); for (const l of [-breit, 0, breit]) y = Math.min(y, v.set(0, -DICKE, l).applyMatrix4(e).y); }
  return y;
}

/** Bücherstapel unter der Bahn. An Steigungen liegt das oberste Buch schräg unter der Schiene, ein Klotz stützt es ab. */
export function stapelUnter(b: Bau, track: Track, s: number, len: number, seed: number, boden: Boden): Flaeche | null {
  const R = zufall(seed), p = flach(track, s), y0 = boden(p.x, p.z), m = achsen(track, s), schraeg = Math.abs(m.elements[1]) > 0.02 || m.elements[5] < 0.998, name = `Bücher s${s}`;
  let nr = Math.floor(R() * 12), oben: number, spalt: { x: number; y: number } | null = null; const naechstes = () => (nr = (nr + 1 + Math.floor(R() * 4) * 2) % 12);
  const q = new THREE.Matrix4();
  if (schraeg) {
    const d = 1.7 + R() * 0.5, h = 20.5 + R() * 2, top = unterkante(track, s, len, q.copy(m).invert()) - 0.03, o = new Ort(b, name, m).at(0, top - d, 0);
    let lo = Infinity; const v = new THREE.Vector3(), ecke: { x: number; y: number }[] = [];
    for (const x of [-len / 2, len / 2]) for (const z of [-h / 2, h / 2]) { v.set(x, 0, z).applyMatrix4(o.m); lo = Math.min(lo, v.y); ecke.push({ x, y: v.y }); }
    if (lo - y0 < 0.1) return null;
    buch(o, naechstes(), len, h, d); oben = lo - 0.02;
    const hi = ecke[0].y + ecke[1].y > ecke[2].y + ecke[3].y ? ecke.slice(0, 2) : ecke.slice(2), sg = Math.sign(hi[0].x); v.set(sg * (len / 2 - 3.4), 0, 0).applyMatrix4(o.m);
    const steil = Math.abs(m.elements[1]); if (steil > 0.06) spalt = { x: sg * (len / 2 - 1.8) * Math.cos(Math.asin(steil)), y: v.y - 0.12 };
  } else oben = unterkante(track, s, len, q.makeTranslation(0, 0, 0)) - 0.03;
  const H = oben - y0; const o = b.at(name, p.x, y0, p.z, p.ry);
  if (H > 1.5) {
    const n = Math.max(1, Math.round(H / 3)), t = Array.from({ length: n }, () => 0.8 + R() * 0.5), sum = t.reduce((a, c) => a + c, 0); let y = 0;
    for (const k of t) { const d = k / sum * H; buch(o.at((R() - 0.5) * 0.8, y, (R() - 0.5) * 1.8, (R() - 0.5) * 0.13 + (R() < 0.35 ? Math.PI : 0)), naechstes(), len - 0.4 + R() * 1.2, 21 + R() * 3, d - 0.01); y += d; }
  } else if (H > 0.3) bloecke.holz(o, len - 4, H, 12);
  if (spalt && H > 0.3) { const h = spalt.y - oben; if (h > 0.5) { bloecke.quader(o.at(spalt.x, H, -5.6), 3.2, h, 5, FARBE.terra); bloecke.quader(o.at(spalt.x, H, 5.6), 3.2, h, 5, FARBE.senf); } }
  return { x: p.x, z: p.z, w: len, d: 21, ry: p.ry, y: oben };
}

/** Brückenpfeiler aus Torbogen und Brett. */
export function pfeiler(b: Bau, track: Track, s: number, farbe: number, boden: Boden): void {
  const p = flach(track, s), y0 = boden(p.x, p.z), H = unterkante(track, s, 6, new THREE.Matrix4()) - 0.03 - y0, o = b.at(`Pfeiler s${s}`, p.x, y0, p.z, p.ry + Math.PI / 2);
  const brett = 1.5, k = H - brett; bloecke.bogen(o, 13.5, k, 5, farbe); for (const x of [-1, 1]) { bloecke.saeule(o.at(x * 8.9, 0, 0), 1.7, k - 1.1, FARBE.creme); bloecke.quader(o.at(x * 8.9, k - 1.1, 0), 4, 1.1, 4.4, FARBE.senf); }
  bloecke.holz(o.at(0, k, 0), 22, brett, 6.2);
}

/** Start-/Zielbogen aus Bauklötzen mit Banner auf beiden Seiten. */
export function startbogen(b: Bau, track: Track, s: number, boden: Boden): void {
  const p = flach(track, s), y0 = boden(p.x, p.z), o = b.at('Startbogen', p.x, y0, p.z, p.ry - Math.PI / 2), { quader, holz, saeule, dach, kegel } = bloecke;
  for (const x of [-12.4, 12.4]) {
    holz(o.at(x, 0, 0, x > 0 ? 0.03 : -0.04), 5.6, 2, 6.4); quader(o.at(x, 2, 0), 4.4, 4.4, 4.4, x < 0 ? FARBE.petrol : FARBE.terra);
    for (const a of [-1.35, 1.35]) saeule(o.at(x, 6.4, a), 1.15, 4.4, FARBE.creme); holz(o.at(x, 10.8, 0, 0.02), 5, 1.6, 5.4);
    quader(o.at(x, 18.6, 0), 4, 1.6, 4, FARBE.senf); kegel(o.at(x, 20.2, 0), 2, 4.6, x < 0 ? FARBE.terra : FARBE.petrol);
  }
  const y = 12.4; holz(o.at(0, y, 0), 30.5, 1.4, 4.6); quader(o.at(0, y + 1.4, 0), 29.6, 4.8, 2.6, FARBE.petrol);
  const bild = px(770, 742, 1276, 196), rand = px(1540, 4, 8, 8); for (const r of [0, Math.PI]) o.at(0, y + 3.8, 0, r).geo('bild', b.cache('banner', () => rbox(27, 4.15, 0.3, 0.1, 1, { pz: bild, rest: rand })), 0, 0, 1.38);
  dach(o.at(0, 18.6, 0), 13, 4, 3, FARBE.terra); for (const x of [-9.2, 9.2]) { saeule(o.at(x, 18.6, 0), 0.9, 1.8, FARBE.creme); o.kugel('lack', 1.25, x, 21.4, 0, FARBE.senf); }
  // Zielflaggen außen
  for (const x of [-1, 1]) { const f = o.at(x * 16.6, 0, 1, 0, 0, -x * 0.1); f.stab('holz', 0.26, 17, 0, 8.5, 0); f.kugel('lack', 0.45, 0, 17.1, 0, FARBE.terra); f.geo('bild', b.cache('zielflagge', () => rbox(6.4, 4.4, 0.16, 0.05, 1, { pz: px(1568, 960, 256, 176), nz: px(1568, 960, 256, 176), rest: rand })), x * 3.5, 14.4, 0, 0xffffff, { ry: x * 0.16 }); }
}

/** Stab zwischen zwei Punkten. */
function strebe(o: Ort, a: THREE.Vector3, c: THREE.Vector3, r: number, f: number): void {
  const d = c.clone().sub(a), l = d.length(), m = new THREE.Matrix4().compose(a.clone().add(c).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1));
  new Ort(o.bau, o.name, o.m.clone().multiply(m)).stab('lack', r, l, 0, 0, 0, f, { seg: [6, 8, 12][o.bau.s] });
}
/** Gerüst aus Stäben und Kugeln, außen um den Looping: zwei Türme und ein Träger darüber. */
export function loopingGeruest(b: Bau, track: Track, boden: Boden): void {
  const z = track.zones.find(q => q.kind === 'loop'); if (!z) return;
  // Stellen, an denen die Bahn senkrecht steht, und der höchste Punkt
  let auf = 0, ab = 0, hoch = 0, bu = 9, bd = 9, my = -1; for (let i = track.index(z.start); i < track.index(z.end); i++) { if (track.kind[i] !== KIND.loop) continue; const t = track.tan[i * 3 + 1]; if (1 - t < bu) { bu = 1 - t; auf = i; } if (1 + t < bd) { bd = 1 + t; ab = i; } if (track.p[i * 3 + 1] > my) { my = track.p[i * 3 + 1]; hoch = i; } }
  const V = (x: number, y: number, zz: number) => new THREE.Vector3(x, y, zz), P = (i: number) => V(track.p[i * 3], track.p[i * 3 + 1], track.p[i * 3 + 2]), N = (i: number) => V(track.up[i * 3], track.up[i * 3 + 1], track.up[i * 3 + 2]);
  const TOP = my + 4.6, B = 5, T = 11, o = b.at('Looping-Gerüst', 0, 0, 0), knoten = (p: THREE.Vector3) => o.kugel('lack', 0.85, p.x, p.y, p.z, FARBE.senf), st = (a: THREE.Vector3, c: THREE.Vector3, r = 0.36, f: number = FARBE.petrol) => strebe(o, a, c, r, f);
  const koepfe: THREE.Vector3[][] = [];
  for (const i of [auf, ab]) {
    const n = N(i).setY(0).normalize(), q = V(-n.z, 0, n.x), c = P(i).addScaledVector(n, -(DICKE + 1.3 + B / 2 + 0.4)), y0 = boden(c.x, c.z), E = 4, h = (TOP - y0 - 0.6) / E;
    const e = (k: number, u: number, v: number) => c.clone().addScaledVector(n, u * B / 2).addScaledVector(q, v * T / 2).setY(y0 + 0.6 + k * h);
    for (let k = 0; k <= E; k++) { const r = [e(k, 1, -1), e(k, 1, 1), e(k, -1, 1), e(k, -1, -1)]; r.forEach((p, j) => { knoten(p); if (k) st(r[j], r[(j + 1) % 4]); if (k < E) st(p, p.clone().setY(p.y + h), 0.46, FARBE.terra); else if (k === E) return; }); if (k < E) { const w = [e(k + 1, 1, -1), e(k + 1, 1, 1), e(k + 1, -1, 1), e(k + 1, -1, -1)]; st(r[2], w[3], 0.28, FARBE.creme); st(r[3], w[2], 0.28, FARBE.creme); if (k % 2) { st(r[0], w[3], 0.28, FARBE.creme); st(r[1], w[2], 0.28, FARBE.creme); } else { st(r[3], w[0], 0.28, FARBE.creme); st(r[2], w[1], 0.28, FARBE.creme); } } if (k === E) koepfe.push(r); }
    for (const [u, v] of [[1, -1], [1, 1], [-1, 1], [-1, -1]]) { const f = e(0, u, v); o.stab('lack', 1.2, 0.6, f.x, y0 + 0.3, f.z, FARBE.petrol); }
    // Anker zur Schiene auf halber Höhe
    const w = P(i).addScaledVector(N(i), -(DICKE + 0.9)); for (const v of [-0.5, 0.5]) { const a = w.clone().addScaledVector(q, v * T * 0.7), d = e(2, 1, v * 2 * 0.7).setY(w.y); st(a, d, 0.4, FARBE.senf); }
  }
  // Träger: die inneren Kopfpunkte beider Türme verbinden (über Kreuz sortiert)
  const [A, C] = koepfe, a = [A[0], A[1]], c = A[0].distanceTo(C[0]) + A[1].distanceTo(C[1]) < A[0].distanceTo(C[1]) + A[1].distanceTo(C[0]) ? [C[0], C[1]] : [C[1], C[0]], S = 5; let alt: THREE.Vector3[] | null = null;
  for (let k = 0; k <= S; k++) { const r = [0, 1].map(j => a[j].clone().lerp(c[j], k / S)), u = r[0].clone().add(r[1]).multiplyScalar(0.5); u.y += 3.6 * Math.sin(Math.PI * k / S); if (k && k < S) { r.forEach(knoten); knoten(u); st(r[0], r[1]); st(r[0], u, 0.28, FARBE.creme); st(r[1], u, 0.28, FARBE.creme); } const neu = [r[0], r[1], u]; if (alt) { st(alt[0], neu[0], 0.42, FARBE.terra); st(alt[1], neu[1], 0.42, FARBE.terra); st(alt[2], neu[2], 0.36); st(k % 2 ? alt[0] : alt[1], k % 2 ? neu[1] : neu[0], 0.28, FARBE.creme); } alt = neu; }
  // Aufhängung am höchsten Punkt
  const top = P(hoch).addScaledVector(N(hoch), -(DICKE + 0.9)); for (const l of [-4.5, 4.5]) { const t = top.clone().add(V(track.rgt[hoch * 3], track.rgt[hoch * 3 + 1], track.rgt[hoch * 3 + 2]).multiplyScalar(l)); st(t, t.clone().setY(TOP), 0.4, FARBE.senf); knoten(t.clone().setY(TOP)); }
}

/** Gelbes Pfeilschild neben der Bahn, zeigt den Fahrern entgegen. */
export function pfeilschild(b: Bau, track: Track, s: number, seite: number, boden: Boden): void {
  const p = flach(track, s), f = track.frame(s, F), x = p.x + f.rx * seite * 11.6, z = p.z + f.rz * seite * 11.6, o = b.at(`Pfeil s${s}`, x, boden(x, z), z, p.ry - Math.PI / 2 - seite * 0.22);
  o.stab('lack', 1.7, 0.7, 0, 0.35, 0, FARBE.terra); o.stab('holz', 0.36, 5, 0, 2.8, 0); o.box('lack', 5, 5, 0.6, 0.28, 0, 6.6, 0, FARBE.creme);
  o.geo('bild', b.cache('pfeil', () => rbox(4.3, 4.3, 0.24, 0.1, 1, { pz: px(1300, 964, 248, 248), rest: px(1300, 964, 8, 8) })), 0, 6.6, 0.3);
}
/** Pappschild an zwei Schnüren; Aufhängung bei y = 0. */
export function pappschild(o: Ort, w: number): void {
  const h = w / 2; for (const s of [-1, 1]) o.stab('stoff', 0.14, 3, s * w * 0.36, -1.4, 0, 0xe9ddc6, { seg: 6 });
  o.geo('bild', rbox(w, h, 0.4, 0.14, 1, { pz: px(772, 964, 504, 248), rest: px(780, 1180, 20, 12) }), 0, -2.7 - h / 2, 0, 0xffffff, { rz: 0.025 });
}
/** Tribüne aus Brettern; gibt die Sitzplätze zurück. */
export function tribuene(o: Ort, w: number, reihen: number): Ort[] {
  const p: Ort[] = []; for (let r = 0; r < reihen; r++) { const h = 1.6 + r * 2.4; for (const x of [-w / 2 + 2, 0, w / 2 - 2]) bloecke.quader(o.at(x, 0, -r * 4.4), 3, h - 1.1, 3.4, [FARBE.petrol, FARBE.terra, FARBE.senf][r % 3]); bloecke.holz(o.at(0, h - 1.1, -r * 4.4), w, 1.1, 4.3); for (let k = 0; k < Math.floor(w / 3.7); k++) p.push(o.at(-w / 2 + 2 + k * 3.7, h, -r * 4.4 - 0.2)); }
  return p;
}

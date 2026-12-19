import * as THREE from 'three';
import { KIND } from '../../../shared/track/pieces.ts';
import { newFrame, type Track, type Zone } from '../../../shared/track/track.ts';
import { geo, px, rbox, type Bau, type Ort } from '../kit.ts';
import { lichterkette } from './deko.ts';
import { strebe, V, W } from './formen.ts';

/** Aufbauten an der Bahn: schwarzer Stahl, Nussholz und Messing statt bunter Klötze. */
type Boden = (x: number, z: number) => number;
const DICKE = 0.45, F = newFrame(), H = Math.PI / 2, LED = new THREE.Color(4.6, 2.5, 0.95);
const lage = (t: Track, s: number) => { const f = t.frame(((s % t.length) + t.length) % t.length, F); return { x: f.px, y: f.py, z: f.pz, ry: Math.atan2(-f.tz, f.tx), p: V(f.px, f.py, f.pz), r: V(f.rx, f.ry, f.rz), u: V(f.ux, f.uy, f.uz), t: V(f.tx, f.ty, f.tz) }; };
/** Punkt an der Bahn: quer `l`, senkrecht zur Fahrbahn `h`. */
const punkt = (t: Track, s: number, l: number, h: number): THREE.Vector3 => { const a = lage(t, s); return a.p.addScaledVector(a.r, l).addScaledVector(a.u, h); };

/** Portal über Start und Ziel: Stahlstützen auf Nussholzsockeln, Fachwerkträger, beleuchtetes Banner. */
export function startportal(b: Bau, track: Track, s: number, boden: Boden): void {
  const p = lage(track, s), y0 = boden(p.x, p.z), o = b.at('Startportal', p.x, y0, p.z, p.ry - H), y1 = 13.2, y2 = 19.4, hell = W.stahl;
  for (const x of [-1, 1]) {
    const X = x * 12.6; o.box('holz', 7, 1.6, 8, 0.4, X, 0.8, 0, W.nuss); o.box('metall', 5.4, 0.5, 6.4, 0.15, X, 1.85, 0, W.messing);
    for (const u of [-1, 1]) for (const v of [-1, 1]) o.box('metall', 0.7, y2 - 2, 0.7, 0.14, X + u * 1.5, 2 + (y2 - 2) / 2, v * 1.9, hell);
    for (let k = 0; k < 5; k++) { const a = 2.4 + k * 3.4, c = a + 3.4, w = k % 2 ? 1 : -1; for (const v of [-1, 1]) strebe(o, V(X - 1.5 * w, a, v * 1.9), V(X + 1.5 * w, c, v * 1.9), 0.2, W.messing); for (const u of [-1, 1]) strebe(o, V(X + u * 1.5, a, -1.9 * w), V(X + u * 1.5, c, 1.9 * w), 0.2, W.messing); }
    o.box('leucht', 0.26, 10.6, 0.26, 0.06, X - x * 1.96, 7.6, 1.9, LED, { fest: false }); o.box('leucht', 0.26, 10.6, 0.26, 0.06, X - x * 1.96, 7.6, -1.9, LED, { fest: false });
  }
  for (const y of [y1, y2]) for (const z of [-1.9, 1.9]) o.box('metall', 29.6, 0.75, 0.75, 0.15, 0, y, z, hell); for (let k = 0; k <= 8; k++) for (const y of [y1, y2]) o.box('metall', 0.4, 0.4, 3.8, 0.1, (k - 4) * 3.5, y, 0, hell, { kante: 0 });
  o.box('lack', 27.4, 5, 1.8, 0.25, 0, (y1 + y2) / 2, 0, 0x141517); const bild = px(774, 746, 1268, 188), rand = px(1200, 748, 4, 4);
  for (const r of [0, Math.PI]) { o.at(0, (y1 + y2) / 2, 0, r).geo('bild', b.cache('wzbanner', () => rbox(26.6, 3.95, 0.3, 0.08, 1, { pz: bild, rest: rand })), 0, 0, 0.95); o.at(0, 0, 0, r).box('leucht', 26, 0.2, 0.2, 0.05, 0, y1 + 0.48, 1.6, LED, { fest: false, kante: 0 }); }
  for (const x of [-9.6, -3.2, 3.2, 9.6]) for (const z of [-1, 1]) { const l = o.at(x, y2 + 0.5, z * 3.1); l.stab('metall', 0.16, 2.2, 0, 0.1, -z * 0.8, W.messing, { rx: z * 1.1, seg: 6 }); l.geo('metall', b.cache('strahler', () => new THREE.CylinderGeometry(0.3, 0.75, 1.3, [8, 12, 18][b.s])), 0, 0.2, 0.3 * z, W.schwarz, { rx: -z * 0.7 }); l.kugel('leucht', 0.34, 0, -0.3, -z * 0.1, LED, { fest: false, seg: 8 }); }
}

/** Turmgerüst um einen Looping: zwei Fachwerktürme, Bogenträger darüber, Messingknoten und kleine Lampen. */
export function loopingTurm(b: Bau, track: Track, z: Zone, boden: Boden, breite = 11): void {
  let auf = 0, ab = 0, hoch = 0, bu = 9, bd = 9, my = -1; for (let i = track.index(z.start); i < track.index(z.end); i++) { if (track.kind[i] !== KIND.loop) continue; const t = track.tan[i * 3 + 1]; if (1 - t < bu) { bu = 1 - t; auf = i; } if (1 + t < bd) { bd = 1 + t; ab = i; } if (track.p[i * 3 + 1] > my) { my = track.p[i * 3 + 1]; hoch = i; } }
  const P = (i: number) => V(track.p[i * 3], track.p[i * 3 + 1], track.p[i * 3 + 2]), N = (i: number) => V(track.up[i * 3], track.up[i * 3 + 1], track.up[i * 3 + 2]), TOP = my + 5, B = 5.4, T = breite, o = b.at('Looping-Turm', 0, 0, 0);
  const kn = (p: THREE.Vector3) => o.kugel('metall', 0.72, p.x, p.y, p.z, W.messing, { seg: [6, 7, 10][b.s] }), st = (a: THREE.Vector3, c: THREE.Vector3, r = 0.3, f: number = W.messing) => strebe(o, a, c, r, f), koepfe: THREE.Vector3[][] = [];
  for (const i of [auf, ab]) {
    const n = N(i).setY(0).normalize(), q = V(-n.z, 0, n.x), c = P(i).addScaledVector(n, -(DICKE + 1.3 + B / 2 + 0.4)), y0 = boden(c.x, c.z), E = my > 24 ? 5 : 4, h = (TOP - y0 - 1.4) / E, e = (k: number, u: number, v: number) => c.clone().addScaledVector(n, u * B / 2).addScaledVector(q, v * T / 2).setY(y0 + 1.4 + k * h);
    b.at('Looping-Turm', c.x, y0, c.z, Math.atan2(-n.z, n.x)).box('holz', B + 4, 1.4, T + 4, 0.4, 0, 0.7, 0, W.nuss);
    for (let k = 0; k <= E; k++) {
      const r = [e(k, 1, -1), e(k, 1, 1), e(k, -1, 1), e(k, -1, -1)], w = k < E ? [e(k + 1, 1, -1), e(k + 1, 1, 1), e(k + 1, -1, 1), e(k + 1, -1, -1)] : null;
      r.forEach((p, j) => { if (b.s || k === E) kn(p); if (k) strebe(o, r[j], r[(j + 1) % 4], 0.34, W.stahl, 'metall', true); if (w) strebe(o, p, w[j], 0.5, W.stahl, 'metall', true); });
      if (w) { st(r[2], w[3], 0.2); st(r[3], w[2], 0.2); if (k % 2) { st(r[0], w[3], 0.2); st(r[1], w[2], 0.2); } else { st(r[3], w[0], 0.2); st(r[2], w[1], 0.2); } } else koepfe.push(r);
    }
    const w = P(i).addScaledVector(N(i), -(DICKE + 0.9)); for (const v of [-1, 1]) st(w.clone().addScaledVector(q, v * T * 0.35), e(2, 1, v * 0.7).setY(w.y), 0.36);
    // Lampen außen an den Ecken, strahlen das Gerüst nicht an, sondern markieren es nur
    for (const v of [-1, 1]) for (let k = 1; k <= E; k++) { const p = e(k, -1, v).addScaledVector(n, -0.8); o.kugel('leucht', 0.36, p.x, p.y, p.z, LED, { fest: false, seg: [5, 8, 10][b.s] }); }
  }
  const [A, C] = koepfe, a = [A[0], A[1]], c = A[0].distanceTo(C[0]) + A[1].distanceTo(C[1]) < A[0].distanceTo(C[1]) + A[1].distanceTo(C[0]) ? [C[0], C[1]] : [C[1], C[0]], S = 6; let alt: THREE.Vector3[] | null = null; const kette: THREE.Vector3[] = [];
  for (let k = 0; k <= S; k++) { const r = [0, 1].map(j => a[j].clone().lerp(c[j], k / S)), u = r[0].clone().add(r[1]).multiplyScalar(0.5); u.y += 4.4 * Math.sin(Math.PI * k / S); kette.push(u.clone().add(V(0, 0.7, 0))); if (k && k < S) { if (b.s) r.forEach(kn); kn(u); strebe(o, r[0], r[1], 0.28, W.stahl, 'metall', true); st(r[0], u, 0.2); st(r[1], u, 0.2); } const neu = [r[0], r[1], u]; if (alt) { for (const j of [0, 1]) strebe(o, alt[j], neu[j], 0.4, W.stahl, 'metall', true); strebe(o, alt[2], neu[2], 0.4, W.stahl, 'metall', true); st(k % 2 ? alt[0] : alt[1], k % 2 ? neu[1] : neu[0], 0.2); } alt = neu; }
  lichterkette(o, kette, 12);
  const top = P(hoch).addScaledVector(N(hoch), -(DICKE + 0.9)); for (const l of [-4.5, 4.5]) { const t = top.clone().add(V(track.rgt[hoch * 3], track.rgt[hoch * 3 + 1], track.rgt[hoch * 3 + 2]).multiplyScalar(l)); st(t, t.clone().setY(TOP), 0.34); }
}

/** Stützbock unter der Hochbahn: gespreizte Stahlbeine, Nussholm, Messingfüße. */
export function bock(b: Bau, track: Track, s: number, boden: Boden, quer = 8.4): void {
  const p = lage(track, s), o = b.at(`Bock s${Math.round(s)}`, p.x, 0, p.z, p.ry), steil = Math.abs(lage(track, s).t.y), u = (l: number) => punkt(track, s, l, -DICKE).add(V(0, -steil * 1.75, 0)).sub(V(p.x, 0, p.z)).applyAxisAngle(V(0, 1, 0), -p.ry), a = u(-quer), c = u(quer), k = 1.7;
  const A = a.clone().setY(a.y - k / 2), C = c.clone().setY(c.y - k / 2), m = A.clone().add(C).multiplyScalar(0.5), d = C.clone().sub(A), l = d.length();
  o.at(m.x, Math.min(m.y, u(0).y - k / 2), m.z, 0, Math.atan2(A.y - C.y, Math.abs(d.z) || l) * Math.sign(d.z || 1)).box('holz', 3, k, l + 2, 0.4, 0, -0.06, 0, W.nuss);
  for (const [q, z] of [[A, -1], [C, 1]] as const) {
    const gl = (x: number) => { const wx = p.x + Math.cos(p.ry) * x + Math.sin(p.ry) * (q.z + z * 1.6), wz = p.z - Math.sin(p.ry) * x + Math.cos(p.ry) * (q.z + z * 1.6); return boden(wx, wz); }, hh = q.y, sp = Math.min(4.6, 1.5 + hh * 0.14);
    for (const x of [-1, 1]) { const y0 = gl(x * sp), f = V(x * sp, y0 + 0.35, q.z + z * 1.6); strebe(o, V(x * 0.9, hh - k / 2, q.z - z * 1.2), f, 0.42, W.stahl, 'metall', true); o.stab('metall', 1.15, 0.5, f.x, y0 + 0.25, f.z, W.messing, { seg: 12 }); }
    if (hh > 9) { const t = 0.42, x = 0.9 + (sp - 0.9) * (1 - t), y = boden(p.x, p.z) + (hh) * t, zz = q.z + z * (1.6 * (1 - t) - 1.2 * t); strebe(o, V(-x, y, zz), V(x, y, zz), 0.3, W.messing); }
  }
  if (A.y > 12) { const t = 0.45, y = A.y * t; strebe(o, V(0, y, A.z - 0.4), V(0, C.y * t + 8, C.z), 0.22, W.messing); strebe(o, V(0, y + 8, A.z), V(0, C.y * t, C.z + 0.4), 0.22, W.messing); strebe(o, V(0, y, A.z - 0.4), V(0, C.y * t, C.z + 0.4), 0.3, W.stahl, 'metall', true); }
}

/** Bogenbrücke über der unteren Bahn: zwei Stahlbögen neben der Fahrbahn, Hänger, Querträger und eine Lichterkette. */
export function bogenbruecke(b: Bau, track: Track, s0: number, s1: number, hoch: number): void {
  const o = b.at('Bogenbrücke', 0, 0, 0), n = b.s ? 14 : 8, q = 10.2, unten = -DICKE - 1.5, y = (u: number) => unten + (hoch - unten) * 4 * u * (1 - u);
  for (const l of [-q, q]) { let alt: THREE.Vector3 | null = null, au: THREE.Vector3 | null = null; const ket: THREE.Vector3[] = [];
    for (let k = 0; k <= n; k++) { const u = k / n, s = s0 + (s1 - s0) * u, a = punkt(track, s, l, y(u)), c = punkt(track, s, l, unten); ket.push(a.clone().add(V(0, 0.95, 0))); if (alt) { strebe(o, alt, a, 0.62, W.stahl, 'metall', true); strebe(o, au!, c, 0.5, W.stahl, 'metall', true); } if (k && k < n) { strebe(o, c, a, 0.16, W.messing); if (b.s) o.kugel('metall', 0.6, a.x, a.y, a.z, W.messing, { seg: [6, 7, 10][b.s] }); } alt = a; au = c; }
    lichterkette(o, ket, 16); }
  for (let k = 0; k <= n; k++) { const s = s0 + (s1 - s0) * k / n; strebe(o, punkt(track, s, -q, unten), punkt(track, s, q, unten), 0.36, W.stahl, 'metall', true); if (k < n && b.s) { const e = s0 + (s1 - s0) * (k + 1) / n; strebe(o, punkt(track, s, k % 2 ? -q : q, unten), punkt(track, e, k % 2 ? q : -q, unten), 0.18, W.messing); } }
}

/** Keil unter ansteigenden Stücken (Sprungrampe, Landung): Seiten mit Warnstreifen, Stirn offen schwarz. */
export function keil(b: Bau, track: Track, s0: number, s1: number, y0: number): void {
  const n = [10, 18, 30][b.s], w = 8, pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [], r = px(0, 1902, 2048, 68), id = new THREE.Matrix4();
  const quad = (a: THREE.Vector3[], t: [number, number][]) => { const k = pos.length / 3, m = a[1].clone().sub(a[0]).cross(a[3].clone().sub(a[0])).normalize(); a.forEach((q, i) => { pos.push(q.x, q.y, q.z); nor.push(m.x, m.y, m.z); uv.push(...t[i]); }); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  const u = (s: number) => r[0] + (s - s0) / 70 * (r[2] - r[0]), v = (y: number) => r[1] + Math.min(1, Math.max(0, (y - y0) / 2.2)) * (r[3] - r[1]);
  for (const l of [-w, w]) for (let k = 0; k < n; k++) { const a = s0 + (s1 - s0) * k / n, c = s0 + (s1 - s0) * (k + 1) / n, A = punkt(track, a, l, -DICKE), C = punkt(track, c, l, -DICKE), q = [A.clone().setY(y0), C.clone().setY(y0), C, A], t: [number, number][] = [[u(a), v(y0)], [u(c), v(y0)], [u(c), v(C.y)], [u(a), v(A.y)]]; if (l > 0) quad(q, t); else quad([q[1], q[0], q[3], q[2]], [t[1], t[0], t[3], t[2]]); }
  for (const [s, sg] of [[s0, -1], [s1, 1]]) { const A = punkt(track, s, -w * sg, -DICKE), C = punkt(track, s, w * sg, -DICKE); quad([C.clone().setY(y0), A.clone().setY(y0), A, C], [[u(s0), r[1]], [u(s0 + 16), r[1]], [u(s0 + 16), r[3]], [u(s0), r[3]]]); }
  // Teile für Abpraller liegen unter der Bahn, deshalb nicht in die Freiraumprüfung
  b.add('Keil', 'bild', geo(pos, nor, uv, idx), id, 0xffffff, { fest: false, ao: false });
}
/** Kante am Absprung und an der Landung: Messingleiste und eine Reihe bernsteinfarbener Lämpchen unter der Fahrbahn. */
export function kante(b: Bau, track: Track, s: number, richtung: 1 | -1): void {
  const o = b.at('Kante', 0, 0, 0); strebe(o, punkt(track, s + richtung * 0.3, -7.9, -0.75), punkt(track, s + richtung * 0.3, 7.9, -0.75), 0.3, W.messing, 'metall', true);
  for (let k = 0; k < 9; k++) { const a = punkt(track, s + richtung * 0.75, (k - 4) * 1.75, -0.75); o.kugel('leucht', 0.32, a.x, a.y, a.z, new THREE.Color(6, 2.4, 0.4), { fest: false, seg: [6, 8, 10][b.s] }); }
}
/** Leuchtpfosten neben der Bahn (Anflug auf den Sprung). */
export function leuchtpfosten(b: Bau, track: Track, s: number, seite: number, boden: Boden, f = new THREE.Color(6, 2.4, 0.4)): void { const a = lage(track, s), x = a.x + a.r.x * seite * 9.7, z = a.z + a.r.z * seite * 9.7, o = b.at(`Pfosten s${s}`, x, boden(x, z), z, a.ry); o.stab('metall', 0.7, 0.4, 0, 0.2, 0, W.messing, { seg: 10 }); o.stab('metall', 0.26, 2.6, 0, 1.5, 0, W.schwarz, { seg: 8 }); o.kugel('leucht', 0.42, 0, 3, 0, f, { seg: [6, 8, 12][b.s] }); }
/** Schild auf schlankem Fuß, zeigt den Fahrern entgegen. `art`: Pfeil oder „SPRUNG“. */
export function schild(b: Bau, track: Track, s: number, seite: number, boden: Boden, art: 'pfeil' | 'sprung'): void {
  const a = lage(track, s), l = art === 'sprung' ? 14 : 11.8, x = a.x + a.r.x * seite * l, z = a.z + a.r.z * seite * l, w = art === 'sprung' ? 9 : 3.9, h = art === 'sprung' ? 4.43 : 3.9, o = b.at(`Schild s${s}`, x, boden(x, z), z, a.ry - H - seite * 0.2), r = art === 'sprung' ? px(774, 966, 500, 244) : px(1302, 966, 244, 244);
  o.stab('metall', 1.7, 0.45, 0, 0.22, 0, W.messing, { seg: 16 }); o.stab('metall', 0.28, 5, 0, 2.7, 0, W.schwarz, { seg: 8 }); o.box('lack', w + 0.7, h + 0.7, 0.6, 0.2, 0, 5 + h / 2, 0, W.schwarz); o.geo('bild', b.cache('schild' + art, () => rbox(w, h, 0.2, 0.06, 1, { pz: r, rest: px(1200, 748, 4, 4) })), 0, 5 + h / 2, 0.3); o.box('leucht', w, 0.18, 0.18, 0.05, 0, 5.4 + h, 0.5, LED, { fest: false, kante: 0 });
}
export function punktAn(track: Track, s: number, l: number): { x: number; z: number; ry: number; y: number } { const a = lage(track, s); return { x: a.x + a.r.x * l, z: a.z + a.r.z * l, ry: a.ry, y: a.y }; }
export type { Ort };

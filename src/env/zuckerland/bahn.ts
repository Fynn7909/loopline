import * as THREE from 'three';
import { KIND } from '../../../shared/track/pieces.ts';
import type { Track } from '../../../shared/track/track.ts';
import type { TrackLook } from '../../render/trackmesh.ts';
import { geo, type Bau } from '../kit.ts';
import { BOGEN, DONUTS, F, GRUND, TORTE } from './masse.ts';
import type { Stoffe } from './stoffe.ts';

/** Fahrbahn aus Lakritz mit Zuckerguss und alles, was der Bahn folgt: Gerüste, Ringe, Regenbogenbrücke, Donuts. */
export type P3 = [number, number, number];
const ID = new THREE.Matrix4(), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export interface Lage { p: THREE.Vector3; t: THREE.Vector3; r: THREE.Vector3; u: THREE.Vector3; ry: number; i: number }
export function lage(track: Track, s: number): Lage { const i = track.index(s), a = i * 3, v = (q: Float64Array) => V(q[a], q[a + 1], q[a + 2]), t = v(track.tan); return { p: v(track.p), t, r: v(track.rgt), u: v(track.up), ry: Math.atan2(-t.z, t.x), i }; }
export const punkt = (track: Track, s: number, l: number, h: number): THREE.Vector3 => { const a = lage(track, s); return a.p.addScaledVector(a.r, l).addScaledVector(a.u, h); };

/** Gestreifte Zuckerstange entlang einer Linie, mit runden Enden. uv in Metern, damit die Streifen überall gleich breit sind. */
export function stange(b: Bau, name: string, pts: THREE.Vector3[], r: number, farbe: number = F.rot, o: { schritte?: number; seg?: number; enden?: boolean; fest?: boolean } = {}): void {
  const k = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), L = k.getLength(), gerade = pts.length < 3, n = gerade ? 1 : o.schritte ?? Math.max(6, Math.round(L / r / [2.6, 1.8, 1.1][b.s])), seg = o.seg ?? [6, 8, 12][b.s], g = new THREE.TubeGeometry(k, n, r, seg), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * L / Math.max(0.7, r));
  b.add(name, 'wand', g, ID, farbe, { fest: false, ao: false });
  if (o.enden !== false) for (const p of [pts[0], pts[pts.length - 1]]) b.at(name, p.x, p.y, p.z).kugel('plastik', r * 1.02, 0, 0, 0, F.weiss, { seg, fest: false, ao: false });
  // Für Abpraller und Freiraum: gerade Stücke
  if (o.fest !== false) { const m = gerade ? 1 : Math.max(2, Math.min(16, Math.round(L / 7))); for (let i = 0; i < m; i++) balken(b, name, k.getPointAt(i / m), k.getPointAt((i + 1) / m), r); }
}
/** Unsichtbarer Quader zwischen zwei Punkten (nur Abpraller und Freiraumprüfung). */
export function balken(b: Bau, name: string, a: THREE.Vector3, c: THREE.Vector3, r: number): void { const d = c.clone().sub(a), l = d.length(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()); b.teile.push({ name, box: new THREE.Box3(V(-r, -l / 2, -r), V(r, l / 2, r)), m: new THREE.Matrix4().compose(a.clone().add(c).multiplyScalar(0.5), q, V(1, 1, 1)) }); }
/** Runder Sockel als vier gedrehte Quader angemeldet, statt als ein zu großer. */
export function rund(b: Bau, name: string, x: number, z: number, r: number, y0: number, y1: number): void { for (let k = 0; k < 4; k++) b.teile.push({ name, box: new THREE.Box3(V(-r * 0.92, y0, -r * 0.38), V(r * 0.92, y1, r * 0.38)), m: new THREE.Matrix4().makeRotationY(k * Math.PI / 4).setPosition(x, 0, z) }); }

export function bahnLook(st: Stoffe, fein: number, grob: boolean, floorAt: TrackLook['floorAt']): TrackLook {
  const { s: stoff } = st, dez = (h: number) => { const c = new THREE.Color(h); return `vec3( ${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)} )`; };
  // Lakritz: dunkles Violett, zur Spurmitte hin heller, Stöße als Zuckernaht, einzelne Kristalle in der Nähe
  const belag = (a: number, h: number) => stoff({ glanz: 0, rand: 0.1, muster: /* glsl */ `float cE = length( P - cameraPosition ), x = U.x * 14.0 - 7.0, l = fract( ( x + 7.0 ) / 3.5 ) - 0.5;
f = mix( ${dez(a)}, ${dez(h)}, 0.35 + 0.5 * smoothstep( 0.46, 0.1, abs( l ) ) ); f *= 0.95 + 0.1 * cRausch( vec2( x * 0.5, U.y * 8.0 ) );
float w = 0.004 + cE * 0.00005, n = abs( fract( U.y * 2.0 + 0.5 ) - 0.5 ); f = mix( f, ${dez(0xe9b7ff)}, ( 1.0 - smoothstep( w, w * 2.0, n ) ) * 0.5 * smoothstep( 150.0, 60.0, cE ) );` });
  const planke = stoff({ glanz: 0.8, muster: `float cE = length( P - cameraPosition ); f = mix( ${dez(F.weiss)}, ${dez(F.pink)}, zStreifen( U.y * 0.2 + P.y * 0.0, 0.5, cE * 0.0012 ) );` });
  const pfeiler = stoff({ glanz: 0.8, muster: `float cE = length( P - cameraPosition ); f = mix( ${dez(F.weiss)}, ${dez(F.tuerkis)}, zStreifen( P.y * 0.14 + atan( O.z, O.x ) / 6.28318, 0.5, cE * 0.0011 ) );` });
  return {
    surface: belag(0x2f1b42, 0x4b2f63), loop: belag(0x5b1846, 0x86286a), side: stoff({ glanz: 0.5, muster: `float cE = length( P - cameraPosition ); f = mix( ${dez(F.sahne)}, ${dez(0xffb9d6)}, zStreifen( U.y * 0.11 + 0.25, 0.5, cE * 0.0008 ) );` }), rail: stoff({ farbe: 0xc9b6ff, glanz: 0.9, rand: 0.2 }), line: stoff({ farbe: 0xffffff, rand: 0, leucht: 0.12 }), curbA: stoff({ farbe: F.pink, glanz: 0.4, leucht: 0.1 }),
    support: pfeiler, accent: stoff({ farbe: F.rosa, glanz: 0.8 }), guard: planke, post: stoff({ farbe: F.weiss, glanz: 0.6 }), thickness: 0.45, detail: fein, section: grob ? 36 : 18, supports: true, floorAt,
  };
}

/** Achterbahngerüst unter einem Looping oder Korkenzieher: zwei Zuckerrohre laufen außen mit, Querstangen, dazu Beine zum Boden, wo Platz ist. */
export function geruest(b: Bau, track: Track, s0: number, s1: number, frei: (x: number, z: number, y?: number, hoch?: number) => number, farbe: number): void {
  const n = [16, 26, 40][b.s], aus = 2.9, zeile: THREE.Vector3[][] = [[], []];
  for (let k = 0; k <= n; k++) { const s = s0 + (s1 - s0) * k / n, m = punkt(track, s, 0, -aus); if (m.y < 1.4) { if (zeile[0].length > 2) break; continue; } for (const q of [0, 1]) zeile[q].push(punkt(track, s, q ? 4.6 : -4.6, -aus)); if (k % 2 === 0) stange(b, 'Gerüst', [punkt(track, s, -4.6, -aus), punkt(track, s, 4.6, -aus)], 0.32, F.gelb, { enden: false, seg: 6, fest: false }); }
  for (const z of zeile) if (z.length > 2) { stange(b, 'Gerüst', z, 0.7, farbe, { seg: [6, 8, 12][b.s] }); for (const e of [z[0], z[z.length - 1]]) if (e.y < 6) stange(b, 'Gerüst', [e, V(e.x, GRUND, e.z)], 0.7, farbe, { fest: false }); }
  // Beine dort, wo das Rohr senkrecht steht und darunter nichts fährt
  for (const z of zeile) for (let k = 2; k < z.length - 2; k += 3) { const p = z[k]; if (p.y > 5 && frei(p.x, p.z, 0, 5) > 10.6) stange(b, 'Gerüstbein', [p, V(p.x, GRUND, p.z)], 0.75, F.weiss, { enden: false }); }
}

/** Zuckerringe um den Korkenzieher: Die Achse liegt `r` über der Bahn, jeder Ring hängt an einer Strebe hinter der Fahrbahn. */
export function ringe(b: Bau, track: Track, s0: number, s1: number): void {
  const a = lage(track, s0).p, e = lage(track, s1).p, d = e.clone().sub(a), n = 8, seg = [14, 22, 36][b.s], farben = [F.rot, F.pink, F.orange, F.gelb, F.gruen, F.tuerkis, F.blau, F.lila];
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5) / n, m = a.clone().addScaledVector(d, t).add(V(0, 7, 0)), R = 15.4; let s = s0, best = 1e9; // Bahnpunkt genau in der Ringebene
    const ax = d.clone().normalize(); for (let q = 0; q <= 240; q++) { const x = s0 + (s1 - s0) * q / 240, w = Math.abs(lage(track, x).p.sub(a).dot(ax) - d.length() * t); if (w < best) { best = w; s = x; } }
    const quer = V(-ax.z, 0, ax.x), pts: THREE.Vector3[] = [], w0 = -0.52; for (let q = 0; q <= seg; q++) { const w = w0 + (Math.PI - 2 * w0) * q / seg; pts.push(m.clone().addScaledVector(quer, Math.cos(w) * R).add(V(0, Math.sin(w) * R, 0))); }
    stange(b, 'Zuckerring', pts, 1.25, farben[k], { schritte: seg });
    const f = lage(track, s), von = f.p.clone().addScaledVector(f.u, -0.8), bis = m.clone().sub(f.p).setY(m.y - f.p.y); const weit = R - bis.length(); if (weit > 1) stange(b, 'Ringstrebe', [von, f.p.clone().addScaledVector(bis.normalize(), -weit)], 0.55, F.sahne, { fest: false, enden: false });
    for (const q of [-1, 1]) { const p = m.clone().addScaledVector(quer, q * Math.cos(w0) * R); b.at('Ringfuß', p.x, GRUND, p.z).geo('stoff', b.cache('ringfuss', () => new THREE.SphereGeometry(2.6, [8, 12, 16][b.s], [5, 6, 7][b.s], 0, Math.PI * 2, 0, Math.PI / 2)), 0, 0, 0, farben[(k + 3) % 8], { ao: false }); }
  }
}

/** Band aus mehreren Farben; `u` 0…1 quer über die sechs Regenbogenfarben. */
function bogenBand(rand: (t: number, q: number) => THREE.Vector3, n: number, quer: number): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = []; for (let k = 0; k <= n; k++) for (let j = 0; j <= quer; j++) { const p = rand(k / n, j / quer); pos.push(p.x, p.y, p.z); uv.push(Math.min(0.9999, j / quer), k); if (k < n && j < quer) { const a = k * (quer + 1) + j, c = a + quer + 1; idx.push(a, a + 1, c, a + 1, c + 1, c); } } return geo(pos, null, uv, idx);
}
/** Regenbogen mit Dicke: Halbellipse um (x, y, z), `a`/`h` außen, `da`/`dh` Bandbreite, quer zur Fahrt oder längs. */
export function regenbogen(b: Bau, x: number, y: number, z: number, o: { a: number; h: number; band: number; tief: number; laengs?: boolean }): void {
  const n = [12, 20, 36][b.s], P = (w: number, k: number, t: number) => { const c = Math.cos(w) * (o.a - k * o.band), s = Math.sin(w) * (o.h - k * o.band * Math.min(1, o.h / o.a * 1.1)); return o.laengs ? V(x + t, y + s, z + c) : V(x + c, y + s, z + t); };
  for (const t of [-1, 1]) { const g = bogenBand((w, k) => P(w * Math.PI, k, t * o.tief / 2 * (1 + 0.25 * Math.sin(k * Math.PI))), n, b.s ? 6 : 6); if ((t > 0) === !!o.laengs) g.index!.array.reverse(); g.computeVertexNormals(); b.add('Regenbogen', 'vorhang', g, ID, 0xffffff, { fest: false, ao: false }); }
  for (const k of [0, 1]) { const g = bogenBand((w, q) => P(w * Math.PI, k, (q - 0.5) * o.tief), n, 1); if ((k === 0) === !!o.laengs) g.index!.array.reverse(); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, k ? 0.95 : 0.05); g.computeVertexNormals(); b.add('Regenbogen', 'vorhang', g, ID, 0xffffff, { fest: false, ao: false }); }
  const m = 10; for (let i = 0; i < m; i++) balken(b, 'Regenbogen', P(i / m * Math.PI, 0.5, 0), P((i + 1) / m * Math.PI, 0.5, 0), Math.min(o.band, o.tief) / 2);
}
/** Brücke: Farbbänder wölben sich beiderseits unter der Fahrbahn hervor, darunter stehen Regenbögen als Träger, darüber einzelne Tore. */
export function regenbogenbruecke(b: Bau): void {
  const { x, y, z0, z1 } = BOGEN, n = [12, 30, 54][b.s];
  for (const q of [-1, 1]) {
    const pr = (k: number): [number, number] => { const w = k * Math.PI * 0.62; return [7.3 + Math.sin(w) * 3.1, -0.46 - (1 - Math.cos(w)) * 2.3]; }, g = bogenBand((t, k) => { const [l, h] = pr(k); return V(x + q * l, y + h, z0 + (z1 - z0) * t); }, n, [6, 12, 18][b.s]); if (q > 0) g.index!.array.reverse(); g.computeVertexNormals(); b.add('Regenbogenband', 'vorhang', g, ID, 0xffffff, { fest: false, ao: false });
  }
  b.at('Brückenbauch', x, y - 3.1, (z0 + z1) / 2).box('lack', 17, 1.4, z1 - z0, 0.6, 0, 0, 0, F.flieder, { fest: false });
  for (let z = -180; z <= 120; z += 60) regenbogen(b, x, GRUND - 0.3, z, { a: 30, h: 17.4, band: 4.4, tief: 7, laengs: true });
  for (const z of [-205, -60, 60]) regenbogen(b, x, y - 4, z, { a: 25, h: 24, band: 7.2, tief: 3.4 });
}

/** Riesendonuts, durch die man hindurchfährt: zu einem Viertel im Boden, mit Guss und Streuseln. */
export function donuts(b: Bau, track: Track): void {
  const guss = [F.pink, F.tuerkis, F.gelb, F.lila];
  DONUTS.forEach((s, k) => {
    const vorn = 1, a = lage(track, s), R = 18.8, r = 5.4, n = [16, 26, 44][b.s], m = [7, 9, 15][b.s], o = b.at('Donut', a.p.x, a.p.y + 4.6, a.p.z, a.ry + Math.PI / 2), teig = new THREE.TorusGeometry(R, r, m, n), decke = new THREE.TorusGeometry(R, r * 1.06, m, n), p = decke.attributes.position;
    // Guss liegt auf der Seite, auf die man zufährt; der Rand läuft in Nasen aus, dahinter schaut Teig hervor
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), w = Math.atan2(y, x), q = Math.hypot(x, y), kante = 0.1 + 0.15 * Math.sin(w * 9 + k) + 0.08 * Math.sin(w * 17 + k * 2), d = 1 - Math.min(0.14, Math.max(0, kante + z * vorn / r) * 0.7), cx = x / q * R, cy = y / q * R; p.setXYZ(i, cx + (x - cx) * d, cy + (y - cy) * d, z * d); } decke.computeVertexNormals();
    o.geo('matt', teig, 0, 0, 0, 0xe9a44f, { fest: false, ao: false }); o.geo('plastik', decke, 0, 0, 0, guss[k % 4], { fest: false, ao: false });
    const st = b.cache('streusel', () => new THREE.CapsuleGeometry(0.42, 1.8, 1, [4, 5, 6][b.s])), zahl = [16, 44, 90][b.s], bunt = [F.weiss, F.gelb, F.tuerkis, F.rot, F.gruen, F.lila];
    for (let i = 0; i < zahl; i++) { const w = i * 2.399963, q = (0.25 + 0.5 * ((i * 0.7548) % 1)) * Math.PI, seite = -vorn, l = R + Math.cos(q) * r * 1.07; o.geo('plastik', st, Math.cos(w) * l, Math.sin(w) * l, seite * Math.sin(q) * r * 1.07, bunt[i % 6], { rz: i * 1.7, rx: 0.2, fest: false, ao: false, schatten: false }); }
    const u = V(-a.t.z, 0, a.t.x); for (let i = 0; i < 14; i++) { const q = (w: number) => a.p.clone().add(V(0, 4.6 + Math.sin(w) * R, 0)).addScaledVector(u, Math.cos(w) * R); balken(b, 'Donut', q(i / 14 * Math.PI * 2), q((i + 1) / 14 * Math.PI * 2), r * 0.94); }
  });
}
/** Abstand der Tortenmitte zur Bahn, damit die unterste Torte den Lichtraum genau ausfüllt. */
export function tortenRadius(track: Track): number { let d = 1e9; for (let i = 0; i < track.n; i++) if (track.kind[i] === KIND.road) d = Math.min(d, Math.hypot(track.p[i * 3] - TORTE.x, track.p[i * 3 + 2] - TORTE.z)); return d - 9.6; }

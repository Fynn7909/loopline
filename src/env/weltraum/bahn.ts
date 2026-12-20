import * as THREE from 'three';
import type { Track } from '../../../shared/track/track.ts';
import type { TrackLook } from '../../render/trackmesh.ts';
import { weich } from '../comic/formen.ts';
import { dreh, geo, type Bau, type Mat } from '../kit.ts';
import { balken, lage, punkt } from '../zuckerland/bahn.ts';
import { F, RAD } from './masse.ts';
import { v3, type Stoffe } from './stoffe.ts';

/** Fahrbahn aus dunklem Glas mit Neonkanten und alles, was ihr folgt: Energieringe, Sternentunnel, Radstation, Milchstraße, Lichttore. */
const ID = new THREE.Matrix4(), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), OHNE = { fest: false, ao: false } as const;

export function bahnLook(st: Stoffe, fein: number, grob: boolean): TrackLook {
  const { s } = st, fern = 'float cE = length( P - cameraPosition );';
  // Dunkles Glas: Unter der Oberfläche liegen Nebel und Sterne tiefer als die Bahn und verschieben sich beim Fahren. Zum Rand hin leuchtet es, Fugen sind Lichtstreifen.
  const glas = (a: number, b: number, rand: number) => s({ rand: 0.1, muster: /* glsl */ `${fern} float x = U.x * 14.0 - 7.0, l = fract( ( x + 7.0 ) / 3.5 ) - 0.5, nah = smoothstep( 130.0, 40.0, cE ); vec3 V = ( P - cameraPosition ) / cE; vec2 t = P.xz + V.xz / max( abs( V.y ), 0.12 ) * 2.2;
f = mix( ${v3(a)}, ${v3(b)}, 0.25 + 0.6 * smoothstep( 0.48, 0.1, abs( l ) ) ); f = mix( f, f * vec3( 1.45, 0.95, 1.35 ), smoothstep( 0.45, 0.65, cRausch( t * 0.11 ) ) * 0.7 * nah );
cLeucht += vec3( 0.45, 0.6, 1.0 ) * cPunkte( t * 0.5, 0.12, 0.05 ) * 0.4 * nah;
float w = 0.004 + cE * 0.00005, n = abs( fract( U.y * 2.0 + 0.5 ) - 0.5 ); cLeucht += ${v3(rand)} * ( 1.0 - smoothstep( w, w * 2.4, n ) ) * 0.42 * smoothstep( 170.0, 60.0, cE ); cLeucht += ${v3(rand)} * smoothstep( 5.5, 7.0, abs( x ) ) * 0.34;` });
  // Seitenkante: Neonrohr mit laufendem Puls, die breite Unterseite dunkel mit Leuchtrippen
  const seite = (a: number) => s({ rand: 0.15, muster: /* glsl */ `${fern} float unten = step( 0.96, U.x ), p = smoothstep( 0.6, 1.0, sin( U.y * 0.16 - uZeit * 6.0 ) ); f = mix( mix( ${v3(a)}, vec3( 1.0 ), 0.45 * p ), ${v3(0x3b2a92)}, unten ); cLeucht += f * ( 1.0 - unten ) * ( 0.5 + 0.5 * p );
float q = wStreifen( U.y / 9.0, 0.06, cE * 0.0004 ), m = smoothstep( 6.6, 7.2, abs( U.x - 7.23 ) ); cLeucht += ${v3(a)} * unten * max( q * 0.5, m * 0.8 );` });
  const planke = s({ glanz: 0.6, muster: `${fern} float p = wStreifen( U.y / 7.0 - uZeit * 1.1, 0.22, cE * 0.0008 ); f = mix( ${v3(F.violett)}, ${v3(F.tuerkis)}, p ); cLeucht += f * ( 0.25 + 0.6 * p );` });
  return {
    surface: glas(0x191450, 0x2d2688, F.tuerkis), loop: glas(0x3a1068, 0x6a1d94, F.pink), side: seite(F.tuerkis), accent: seite(F.pink), rail: s({ farbe: 0xb9d8ff, glanz: 0.8, leucht: 0.12, rand: 0.2 }), line: s({ farbe: 0xffffff, rand: 0, leucht: 0.3 }), curbA: s({ farbe: F.pink, leucht: 0.5, rand: 0 }),
    support: seite(F.lila), guard: planke, post: s({ farbe: F.flieder, glanz: 0.6 }), thickness: 0.45, detail: fein, section: grob ? 36 : 18, supports: false, floorAt: () => -999,
    // Planken nur außen in Kurven; Geraden bleiben offen, dann sieht man das All
    guardAt: (i, seite) => track.kind[i] === 0 && Math.abs(track.kr[i]) > 1 / 75 && Math.sign(track.kr[i]) === -seite,
  };
}
/** Bahn, für die gerade gebaut wird (läuft ohne Unterbrechung durch). */
let track: Track;
export const bahnFuer = (t: Track): void => { track = t; };

/** Rohr entlang einer Linie, uv.x in Metern (Lichtpulse). `zu`: geschlossen. */
export function rohr(b: Bau, name: string, mat: Mat, pts: THREE.Vector3[], r: number, farbe: number, o: { schritte?: number; seg?: number; zu?: boolean; fest?: boolean } = {}): void {
  const k = new THREE.CatmullRomCurve3(pts, !!o.zu, 'centripetal'), L = k.getLength(), n = pts.length < 3 ? 1 : o.schritte ?? Math.max(6, Math.round(L / r / [4, 2.4, 1.4][b.s])), g = new THREE.TubeGeometry(k, n, r, o.seg ?? [5, 8, 11][b.s], !!o.zu), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * L); b.add(name, mat, g, ID, farbe, OHNE);
  if (o.fest) { const m = pts.length < 3 ? 1 : Math.max(3, Math.min(20, Math.round(L / 7))); for (let i = 0; i < m; i++) balken(b, name, k.getPointAt(i / m), k.getPointAt((i + 1) / m), r); }
}
/** Achse eines Korkenziehers: Anfang, Richtung, Länge. Sie liegt 8 über der Bahn. */
const achse = (z: { start: number; end: number }) => { const a = lage(track, z.start).p, e = lage(track, z.end).p, d = e.sub(a), l = d.length(); return { a: a.add(V(0, 8, 0)), d: d.normalize(), l }; };

/** Korkenzieher 1: dicke Ringmaschinen mit Neonband innen und drei Spulen, Farbverlauf von Türkis nach Pink. */
export function energieringe(b: Bau, z: { start: number; end: number }): void {
  const { a, d, l } = achse(z), n = 7, seg = [20, 32, 52][b.s], farben = [F.tuerkis, 0x3fb6ff, F.blau, F.lila, 0xc04fff, F.pink, F.rot], ry = Math.atan2(-d.z, d.x);
  for (let k = 0; k < n; k++) {
    const m = a.clone().addScaledVector(d, l * (k + 0.5) / n), o = b.at('Energiering', m.x, m.y, m.z, ry), R = 15.2;
    o.geo('lack', b.cache('ringkoerper', () => dreh([[R - 0.2, -1.5], [R + 1.5, -1.5], [R + 2.1, -0.7], [R + 2.1, 0.7], [R + 1.5, 1.5], [R - 0.2, 1.5]], seg, 0.3, b.s ? [0, 0.5, 1] : []).rotateZ(Math.PI / 2)), 0, 0, 0, k % 2 ? F.weiss : F.flieder, OHNE);
    for (const q of [-1, 1]) o.geo('leucht', b.cache('ringkante', () => new THREE.TorusGeometry(R + 2.05, 0.22, [4, 6, 8][b.s], seg).rotateY(Math.PI / 2)), q * 0.9, 0, 0, farben[k], OHNE);
    o.geo('leucht', b.cache('ringband', () => new THREE.CylinderGeometry(R - 0.25, R - 0.25, 1.9, seg, 1, true).scale(-1, 1, 1).rotateZ(Math.PI / 2)), 0, 0, 0, farben[k], OHNE);
    for (let i = 0; i < 3; i++) { const w = i / 3 * Math.PI * 2 + k * 0.45 + 0.5, p = o.at(0, Math.sin(w) * (R + 2.4), Math.cos(w) * (R + 2.4), 0, -w + Math.PI / 2); p.box('lack', 4.4, 2.2, 4, 0.8, 0, 0.5, 0, F.violett, OHNE); p.stab('leucht', 0.9, 4.9, 0, 0.7, 0, farben[(k + 2) % n], { ...OHNE, rz: Math.PI / 2 }); p.kugel('lack', 1, 0, 2, 0, F.gelb, OHNE); }
    const quer = V(-d.z, 0, d.x), q = (w: number) => m.clone().addScaledVector(quer, Math.cos(w) * (R + 1)).add(V(0, Math.sin(w) * (R + 1), 0)); for (let i = 0; i < 16; i++) balken(b, 'Energiering', q(i / 8 * Math.PI), q((i + 1) / 8 * Math.PI), 1.5);
  }
}
/** Korkenzieher 2: Tunnel aus leuchtenden Comic-Sternen, jeder ein Stück weitergedreht. */
export function sternentunnel(b: Bau, z: { start: number; end: number }): void {
  const { a, d, l } = achse(z), n = 8, quer = V(-d.z, 0, d.x), farben = [F.gelb, F.orange, F.pink, F.lila, F.blau, F.tuerkis, F.minze, F.gelb];
  for (let k = 0; k < n; k++) {
    const m = a.clone().addScaledVector(d, l * (k + 0.5) / n), pkt = (R0: number, R1: number) => Array.from({ length: 10 }, (_, i) => { const w = i / 10 * Math.PI * 2 + k * 0.16 + Math.PI / 2, R = i % 2 ? R0 : R1; return m.clone().addScaledVector(quer, Math.cos(w) * R).add(V(0, Math.sin(w) * R, 0)); });
    const seg = [40, 80, 130][b.s]; rohr(b, 'Sternring', 'lack', pkt(16.4, 23), 1.15, farben[k], { zu: true, schritte: seg, fest: true }); for (const q of [-0.95, 0.95]) rohr(b, 'Sternring', 'buch', pkt(16, 22.4).map(p => p.addScaledVector(d, q)), 0.34, farben[k], { zu: true, schritte: seg, seg: [4, 6, 7][b.s] });
    if (b.s) for (const [i, p] of pkt(16.4, 24.4).entries()) if (i % 2 === 0) b.at('Sternspitze', p.x, p.y, p.z).kugel('leucht', 1.25, 0, 0, 0, F.weiss, OHNE);
  }
}

/** Rad um die Zielgerade: Nabe = Lichtraum, acht Speichen, Reifen mit Bullaugen. Eigener `Bau`, weil es sich dreht; Mitte im Ursprung, Achse x. */
export function radstation(b: Bau): void {
  const { r } = RAD, seg = [28, 44, 72][b.s], o = b.at('Rad', 0, 0, 0), reif = (R: number, t: number, m: number) => new THREE.TorusGeometry(R, t, m, seg).rotateY(Math.PI / 2);
  o.geo('lack', reif(r, 4, [8, 12, 18][b.s]), 0, 0, 0, F.weiss, OHNE); for (const q of [-1, 1]) { o.geo('lack', reif(r, 1.1, [5, 7, 10][b.s]), q * 3.6, 0, 0, F.orange, OHNE); o.geo('leucht', reif(r + 3.4, 0.4, [4, 5, 7][b.s]), q * 2.3, 0, 0, F.tuerkis, OHNE); }
  o.geo('lack', reif(14.6, 1, [5, 8, 12][b.s]), 0, 0, 0, F.lila, OHNE); for (const q of [-1, 1]) o.geo('leucht', reif(14.3, 0.32, 5), q * 1.1, 0, 0, F.pink, OHNE);
  for (let i = 0; i < 8; i++) { const w = i / 8 * Math.PI * 2, p = o.at(0, 0, 0, 0, w); p.stab('lack', 1.1, 6.4, 0, 18, 0, i % 2 ? F.flieder : F.gelb, { ...OHNE, r2: 1.6 }); const g = o.at(0, 0, 0, 0, w + Math.PI / 8); g.box('lack', 6, 3.2, 8, 1.2, 0, r + 4, 0, i % 2 ? F.tuerkis : F.pink, OHNE); g.stab('lack', 0.3, 5, 0, r + 8, 0, F.weiss, OHNE); g.kugel('leucht', 0.8, 0, r + 10.6, 0, F.gelb, OHNE); }
  const zahl = [16, 24, 32][b.s]; for (let i = 0; i < zahl; i++) for (const q of [-1, 1]) { const p = o.at(0, 0, 0, 0, i / zahl * Math.PI * 2); p.geo('leucht', b.cache('bullauge', () => new THREE.SphereGeometry(0.85, [6, 9, 12][b.s], [4, 5, 6][b.s])), q * 2.95, r - 2.6, 0, i % 4 ? 0xffe9a0 : F.tuerkis, { ...OHNE, s: [0.6, 1, 1] }); }
}
export function radMelden(b: Bau): void { const m = V(RAD.x, RAD.y, RAD.z); for (const R of [RAD.r, 14.6]) { const q = (w: number) => m.clone().add(V(0, Math.sin(w) * R, Math.cos(w) * R)); for (let i = 0; i < 18; i++) balken(b, 'Radstation', q(i / 9 * Math.PI), q((i + 1) / 9 * Math.PI), R > 20 ? 4 : 1.2); } }

/** Milchstraße: Zwei Schwingen aus Sternenstaub steigen neben der Hochgeraden auf. uv = (Meter längs, 0 innen … 1 außen). */
export function milchstrasse(b: Bau, st: Stoffe): THREE.Mesh {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], n = [50, 110, 190][b.s], q = [5, 9, 14][b.s], s0 = 1188, s1 = 1655;
  for (const seite of [-1, 1]) for (let k = 0; k <= n; k++) for (let j = 0; j <= q; j++) {
    const s = s0 + (s1 - s0) * k / n, t = j / q, wo = Math.sin(s * 0.035 + seite) * 0.5 + Math.sin(s * 0.013) * 0.5, p = punkt(track, s, seite * (9.2 + t * (25 + 7 * wo)), -2.5 + t * t * (11 + 7 * wo) + Math.sin(t * 7 + s * 0.05) * 1.2 * t);
    pos.push(p.x, p.y, p.z); uv.push(s, t); if (k < n && j < q) { const a = pos.length / 3 - 1; idx.push(a, a + 1, a + q + 1, a + 1, a + q + 2, a + q + 1); }
  }
  const m = st.s({ deckung: 1, tiefe: false, seite: THREE.DoubleSide, rand: 0, muster: /* glsl */ `float cE = length( P - cameraPosition ), l = U.x * 0.05 - uZeit * 0.35, n = cWolkig( vec2( l, U.y * 3.0 + 0.4 * sin( U.x * 0.02 ) ) ), m = cWolkig( vec2( l * 2.6 + 9.0, U.y * 7.0 ) );
f = mix( ${v3(F.tuerkis)}, ${v3(0x8f7bff)}, smoothstep( 0.0, 0.4, U.y + ( n - 0.5 ) * 0.5 ) ); f = mix( f, ${v3(F.pink)}, smoothstep( 0.4, 0.8, U.y + ( n - 0.5 ) * 0.6 ) ); f = mix( f, ${v3(0xfff0d8)}, smoothstep( 0.58, 0.64, n * 0.6 + m * 0.4 ) * 0.8 );
float st = ( cPunkte( vec2( U.x * 0.7 - uZeit * 1.2, U.y * 26.0 ), 0.12, 0.1 ) + cPunkte( vec2( U.x * 0.28 - uZeit * 0.6, U.y * 10.0 ), 0.12, 0.08 ) ) * smoothstep( 20.0, 60.0, cE ); cLeucht += f * 0.4 + vec3( 1.0, 0.95, 0.8 ) * st;
diffuseColor.a = clamp( smoothstep( 0.0, 0.1, U.y ) * smoothstep( 1.0, 0.5 + 0.3 * n, U.y ) * ( 0.3 + 0.6 * smoothstep( 0.36, 0.66, n ) ) + st * 0.8, 0.0, 0.92 ) * smoothstep( 1188.0, 1230.0, U.x ) * smoothstep( 1655.0, 1600.0, U.x ) * smoothstep( 4.0, 22.0, cE );` });
  const g = geo(pos, null, uv, idx), e = new THREE.Mesh(g, m); e.name = 'milchstrasse'; e.matrixAutoUpdate = false; e.renderOrder = 6; return e;
}

/** Lichttore: zwei Pylonen mit Schubdüse, oben ein Bogen; geben auf langen Geraden den Takt. [Strecke, Farbe] */
export function tore(b: Bau, liste: [number, number][]): void {
  for (const [s, f] of liste) {
    const P = (l: number, h: number) => punkt(track, s, l, h), a = lage(track, s);
    for (const q of [-1, 1]) { const p = P(q * 11.6, 0), o = b.at('Lichttor', p.x, p.y, p.z, a.ry); o.geo('lack', b.cache('pylon', () => dreh(weich([[0.001, -5], [1.1, -4.4], [1.9, -2], [1.7, 1.5], [1, 5.5], [0.8, 8]], [1, 2, 4][b.s]), [8, 14, 20][b.s], 0.1, [])), 0, 0, 0, F.weiss, { ao: false }); o.geo('leucht', b.cache('pylonring', () => new THREE.TorusGeometry(1.85, 0.3, [4, 6, 8][b.s], [8, 14, 20][b.s]).rotateX(Math.PI / 2)), 0, -0.6, 0, f, OHNE); o.kugel('lack', 1.5, 0, 8.4, 0, f, OHNE); }
    rohr(b, 'Torbogen', 'buch', Array.from({ length: 9 }, (_, i) => { const w = i / 8 * Math.PI; return P(Math.cos(w) * 11.6, 8.4 + Math.sin(w) * 7.6); }), 0.6, f, { schritte: [12, 22, 36][b.s], fest: true });
    const o = P(0, 16.6), k = b.at('Torstern', o.x, o.y, o.z, a.ry); k.kugel('lack', 1.9, 0, 0, 0, F.gelb, OHNE); k.geo('leucht', b.cache('torring', () => new THREE.TorusGeometry(2.9, 0.3, [4, 5, 7][b.s], [12, 18, 28][b.s]).rotateX(1.25)), 0, 0, 0, f, OHNE);
  }
}

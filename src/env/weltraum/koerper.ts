import * as THREE from 'three';
import type { Track } from '../../../shared/track/track.ts';
import { fuege, weich } from '../comic/formen.ts';
import { instanzen, type Platz } from '../comic/streuer.ts';
import { dreh, geo, zufall, type Bau, type Ort } from '../kit.ts';
import { punkt } from '../zuckerland/bahn.ts';
import { F, KRATER, LOCH, MOND, MUTTERSCHIFF, PLANETEN, PODIUM, SATURN, STATION } from './masse.ts';
import { v3, type Stoffe } from './stoffe.ts';

/** Alles, was im All schwebt: Planeten mit Gesichtern, Ringplanet, Schwarzes Loch, Station, Mondbasis, Asteroiden, UFOs und Raketen. */
const OHNE = { fest: false, ao: false } as const, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** Planeten als Instanzen. Die Art steckt in der Nachkommastelle der Höhe, siehe Stoff `planet`. */
export function planeten(b: Bau, st: Stoffe): THREE.InstancedMesh {
  const g = new THREE.SphereGeometry(1, [28, 48, 80][b.s], [18, 32, 52][b.s]), im = new THREE.InstancedMesh(g, st.planet, PLANETEN.length), c = new THREE.Color(), o = new THREE.Object3D(); g.computeBoundingBox();
  PLANETEN.forEach((p, i) => {
    o.position.set(p.p[0], Math.floor(p.p[1]) + p.art / 10 + 0.05, p.p[2]); o.scale.setScalar(p.r); o.lookAt(...p.auf); o.updateMatrix();
    im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.set(p.f)); b.teile.push({ name: 'Planet', box: new THREE.Box3(V(-0.6, -0.6, -0.6), V(0.6, 0.6, 0.6)), m: o.matrix.clone() });
  });
  im.name = 'planeten'; im.castShadow = false; im.receiveShadow = false; im.matrixAutoUpdate = false; im.frustumCulled = false; return im;
}

/** Flache Scheibe mit Loch, uv = (Winkel 0…1, 0 innen … 1 außen). */
function scheibe(innen: number, aussen: number, seg: number, ringe: number, kipp: number, ort: THREE.Vector3): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], m = new THREE.Matrix4().makeRotationX(kipp).setPosition(ort), v = V();
  for (let i = 0; i <= seg; i++) for (let j = 0; j <= ringe; j++) { const w = i / seg * Math.PI * 2, r = innen + (aussen - innen) * j / ringe; v.set(Math.cos(w) * r, 0, Math.sin(w) * r).applyMatrix4(m); pos.push(v.x, v.y, v.z); uv.push(i / seg, j / ringe); if (i < seg && j < ringe) { const a = pos.length / 3 - 1; idx.push(a, a + 1, a + ringe + 1, a + 1, a + ringe + 2, a + ringe + 1); } }
  return geo(pos, null, uv, idx);
}
const netz = (name: string, g: THREE.BufferGeometry, m: THREE.Material, ordnung = 0): THREE.Mesh => { const o = new THREE.Mesh(g, m); o.name = name; o.matrixAutoUpdate = false; o.renderOrder = ordnung; return o; };

/** Ringe des Gasriesen: klare Comic-Bänder mit Lücken, darin laufen Glitzerpunkte. */
export function saturnring(b: Bau, st: Stoffe): THREE.Mesh {
  const m = st.s({ seite: THREE.DoubleSide, deckung: 1, rand: 0, muster: /* glsl */ `float w = fwidth( U.y ) + 0.004, y = U.y; vec3 a = mix( ${v3(0xffe2a0)}, ${v3(F.pink)}, smoothstep( 0.3 - w, 0.3 + w, y ) ); a = mix( a, ${v3(0xffc27a)}, smoothstep( 0.52 - w, 0.52 + w, y ) ); a = mix( a, ${v3(F.lila)}, smoothstep( 0.8 - w, 0.8 + w, y ) );
f = a * ( 0.9 + 0.16 * sin( y * 90.0 ) * smoothstep( 0.03, 0.005, w ) ); cLeucht += f * 0.3 + vec3( 1.0, 0.95, 0.8 ) * cPunkte( vec2( U.x * 240.0 - uZeit * 0.8, y * 16.0 ), 0.3, 0.12 ) * 0.8;
float l = ( 1.0 - smoothstep( 0.018, 0.018 + w, abs( y - 0.52 ) ) ) + ( 1.0 - smoothstep( 0.01, 0.01 + w, abs( y - 0.8 ) ) ); diffuseColor.a = ( 1.0 - min( l, 1.0 ) ) * 0.9 * smoothstep( 0.0, w * 2.0, y ) * smoothstep( 1.0, 1.0 - w * 2.0, y );` });
  return netz('saturnring', scheibe(SATURN.innen, SATURN.aussen, [48, 90, 150][b.s], 3, SATURN.kipp, V(SATURN.x, SATURN.y, SATURN.z)), m, 5);
}

/** Schwarzes Loch: dunkle Kugel mit Leuchtsaum, um sie wirbelt die Scheibe, obendrauf der aufgebogene Lichtbogen. */
export function schwarzesLoch(b: Bau, st: Stoffe): THREE.Object3D[] {
  const ort = V(LOCH.x, LOCH.y, LOCH.z), seg = [48, 90, 140][b.s], wirbel = /* glsl */ `float a = U.x * 6.2832, r = U.y, t = a * 2.0 + r * 9.0 - uZeit * ( 1.6 - r * 0.6 ); float n = cWolkig( vec2( cos( t * 0.5 ), sin( t * 0.5 ) ) * ( 2.0 + r * 4.0 ) + r * 3.0 ), s = 0.5 + 0.5 * sin( t * 2.0 + n * 5.0 );
f = mix( ${v3(0xfff3c4)}, ${v3(F.orange)}, smoothstep( 0.05, 0.3, r + n * 0.12 ) ); f = mix( f, ${v3(F.pink)}, smoothstep( 0.3, 0.52, r + n * 0.14 ) ); f = mix( f, ${v3(F.lila)}, smoothstep( 0.55, 0.85, r + n * 0.12 ) ); cLeucht += f * ( 0.5 + 0.7 * smoothstep( 0.45, 0.75, s ) ) * ( 1.25 - r ) ;
diffuseColor.a = clamp( smoothstep( 0.0, 0.05, r ) * smoothstep( 1.0, 0.55, r + 0.3 * ( 1.0 - s ) ) * ( 0.55 + 0.5 * smoothstep( 0.3, 0.6, s ) ), 0.0, 0.95 );`;
  const glut = st.s({ seite: THREE.DoubleSide, deckung: 1, tiefe: false, rand: 0, muster: wirbel });
  const kern = st.s({ farbe: 0x0a0418, rand: 0, muster: 'float k = 1.0 - saturate( dot( normalize( vNormal ), normalize( vViewPosition ) ) ); f = vec3( 0.012, 0.004, 0.03 ); cLeucht += vec3( 1.0, 0.62, 0.4 ) * smoothstep( 0.72, 0.95, k ) * 1.1;' });
  // Der Bogen steht zur Bahn hin aufrecht, so sieht man die Scheibe auch hinter dem Loch.
  const bogen = scheibe(LOCH.r * 1.08, LOCH.r * 1.75, seg, 3, 0, V()).rotateX(Math.PI / 2).translate(ort.x, ort.y, ort.z);
  b.teile.push({ name: 'Schwarzes Loch', box: new THREE.Box3(V(-18, -18, -18), V(18, 18, 18)), m: new THREE.Matrix4().setPosition(ort) });
  return [netz('loch', new THREE.SphereGeometry(LOCH.r, [24, 40, 64][b.s], [16, 26, 40][b.s]).translate(ort.x, ort.y, ort.z), kern), netz('lochbogen', bogen, glut, 4), netz('lochscheibe', scheibe(LOCH.innen, LOCH.aussen, seg, 8, LOCH.kipp, ort), glut, 5)];
}

/** Kugelige Raumstation mit Cockpitkuppel, Bauchbinde aus Fenstern und vier Solarflügeln. */
export function station(b: Bau): void {
  const { x, y, z } = STATION, o = b.at('Station', x, y, z), seg = [20, 36, 60][b.s], R = 19;
  o.geo('wand', b.cache('stk', () => new THREE.SphereGeometry(R, seg, seg >> 1)), 0, 0, 0, F.weiss, { ao: false });
  for (const [h, f] of [[0, F.orange], [8.5, F.tuerkis], [-8.5, F.tuerkis]] as const) { const r = Math.sqrt(R * R - h * h); o.geo('lack', new THREE.TorusGeometry(r, h ? 0.9 : 2.4, [6, 10, 14][b.s], seg).rotateX(Math.PI / 2), 0, h, 0, f, OHNE); }
  const n = [10, 14, 18][b.s]; for (let i = 0; i < n; i++) { const w = i / n * Math.PI * 2, p = o.at(0, 0, 0, w); p.kugel('lack', 1.9, R - 0.9, 4.4, 0, F.violett, OHNE); p.kugel('leucht', 1.45, R - 0.15, 4.5, 0, i % 3 ? 0xffe9a0 : F.pink, OHNE); }
  o.geo('lack', dreh(weich([[8.5, 0], [9, 1.4], [7.8, 3]], 3), seg, 0.2), 0, R - 3, 0, F.pink, OHNE); o.geo('glas', new THREE.SphereGeometry(7.6, seg, seg >> 2, 0, Math.PI * 2, 0, Math.PI / 2), 0, R - 0.5, 0, 0x9fefff, { ...OHNE, schatten: false });
  alien(o.at(0, R - 0.4, 0, -0.6, 0, 0, 1.5), F.gruen); o.stab('lack', 0.4, 11, 0, R + 11, 0, F.weiss, OHNE); o.kugel('leucht', 1.1, 0, R + 17, 0, F.rot, OHNE);
  for (let i = 0; i < 2; i++) { const q = i ? -1 : 1, a = o.at(q * (R + 1), 0, 0); a.stab('lack', 1, 10, q * 4, 0, 0, F.flieder, { ...OHNE, rz: Math.PI / 2 }); for (const k of [-1, 1]) { a.box('lack', 15, 1, 9.6, 0.4, q * 14, k * 0.1, k * 5.4, F.flieder, OHNE); a.box('bild', 14, 1.3, 8.6, 0.2, q * 14, k * 0.1, k * 5.4, F.blau, OHNE); } }
  for (let i = 0; i < 3; i++) { const p = o.at(0, -R + 2, 0, i / 3 * Math.PI * 2); p.stab('lack', 2.1, 5, 6, -3, 0, F.violett, { ...OHNE, r2: 1.4 }); p.geo('leucht', b.cache('stflamme', () => new THREE.ConeGeometry(1.7, 8, [8, 12, 18][b.s]).rotateX(Math.PI)), 6, -9.5, 0, F.tuerkis, OHNE); }
}

/** Kleiner Comic-Alien: Kugelkopf, großes Auge, Fühler, winkender Arm. Steht auf y = 0, etwa 4 hoch. */
export function alien(o: Ort, f: number, gruss = 1): void {
  o.geo('lack', o.bau.cache('alienk', () => dreh(weich([[0.001, 0], [1.1, 0.1], [1.25, 1], [0.8, 2], [0.001, 2.3]], [1, 2, 4][o.bau.s]), [8, 14, 22][o.bau.s], 0.1, [])), 0, 0, 0, f, OHNE); o.kugel('lack', 1.35, 0, 3, 0, f, { ...OHNE, s: [1.15, 0.95, 1.05] });
  o.kugel('lack', 0.72, 0.95, 3.2, 0, 0xffffff, OHNE); o.kugel('lack', 0.36, 1.48, 3.25, 0, 0x1a0f3a, OHNE); o.box('lack', 0.2, 0.16, 0.9, 0.06, 1.35, 2.35, 0, 0x5a1440, OHNE);
  for (const q of [-1, 1]) { o.stab('lack', 0.1, 1.2, 0, 4.6, q * 0.55, f, { ...OHNE, rx: q * 0.35 }); o.kugel('leucht', 0.26, 0, 5.2, q * 0.76, F.gelb, OHNE); }
  o.stab('lack', 0.22, 1.9, 0.2, 2.5, gruss * 1.55, f, { ...OHNE, rx: gruss * 0.75 }); o.kugel('lack', 0.38, 0.2, 3.25, gruss * 2.25, f, OHNE);
}
/** Untertasse, `r` = halbe Breite 5. */
export function ufo(o: Ort, f: number, g: number): void {
  const b = o.bau, seg = [14, 24, 40][b.s]; o.geo('lack', b.cache('ufo', () => dreh(weich([[0.001, -1.7], [2, -1.6], [4.4, -0.5], [5.2, 0.1], [4.4, 0.7], [2.2, 1.3], [0.001, 1.4]], [1, 2, 4][b.s]), seg, 0.1, [])), 0, 0, 0, f, { ao: false }); o.geo('lack', b.cache('uring', () => new THREE.TorusGeometry(5.05, 0.34, [5, 7, 10][b.s], seg).rotateX(Math.PI / 2)), 0, 0.1, 0, F.weiss, OHNE);
  o.geo('glas', b.cache('ukuppel', () => new THREE.SphereGeometry(2.5, seg, seg >> 2, 0, Math.PI * 2, 0, Math.PI / 2)), 0, 1, 0, 0xaff5ff, { ...OHNE, schatten: false }); alien(o.at(0, 0.9, 0, 0, 0, 0, 0.5), g);
  for (let i = 0; i < 8; i++) { const w = i / 8 * Math.PI * 2; o.kugel('leucht', 0.42, Math.cos(w) * 3.9, -0.95, Math.sin(w) * 3.9, i % 2 ? F.gelb : F.tuerkis, OHNE); }
}
/** Dicke Comic-Rakete, fliegt nach +y, etwa 20 lang. */
export function rakete(o: Ort, f: number, g: number): void {
  const b = o.bau, seg = [12, 20, 32][b.s]; o.geo('lack', b.cache('rrumpf', () => dreh(weich([[2, 0], [3.1, 3], [3.4, 7], [2.5, 11.5]], [2, 3, 5][b.s]), seg, 0.1, [])), 0, 0, 0, F.weiss, { ao: false }); o.geo('lack', b.cache('rspitze', () => dreh(weich([[2.55, 0], [1.5, 2.8], [0.001, 4.8]], [2, 3, 5][b.s]), seg, 0.1, [])), 0, 11.4, 0, f, OHNE);
  o.stab('lack', 2.15, 1.3, 0, -0.5, 0, F.violett, OHNE); for (let i = 0; i < 3; i++) o.at(0, 0, 0, i / 3 * Math.PI * 2 + 0.5).geo('lack', b.cache('rflosse', () => { const s = new THREE.Shape(); s.moveTo(2, 5); s.quadraticCurveTo(5.6, 3, 5.4, -2.4); s.quadraticCurveTo(4, 0, 2, 0.4); return new THREE.ExtrudeGeometry(s, { depth: 0.4, bevelSize: 0.2, bevelThickness: 0.2, bevelSegments: [1, 2, 3][b.s], curveSegments: [4, 7, 12][b.s] }).translate(0, 0, -0.2); }), 0, 0, 0, f, OHNE);
  o.at(0, 7.6, 0, -0.4).kugel('lack', 1.5, 2.6, 0, 0, g, OHNE).kugel('leucht', 1.05, 3.25, 0.05, 0, 0xbff4ff, OHNE);
  o.geo('leucht', b.cache('rfl1', () => dreh(weich([[0.001, -8], [1.3, -3.5], [1.9, -1], [0.001, 0]], [2, 3, 4][b.s]), seg, 0.1, [])), 0, -1, 0, F.orange, OHNE); o.geo('leucht', b.cache('rfl2', () => dreh(weich([[0.001, -5.2], [0.8, -2.4], [1.1, -0.6], [0.001, 0.4]], [2, 3, 4][b.s]), seg, 0.1, [])), 0, -0.9, 0, F.gelb, { ...OHNE, s: [1.9, 0.9, 1.9] });
}
export function satellit(o: Ort, f: number): void {
  o.box('lack', 3.4, 3.4, 3.4, 0.6, 0, 0, 0, f, { ao: false }); for (const q of [-1, 1]) { o.stab('lack', 0.25, 2, 0, 0, q * 2.6, F.weiss, { ...OHNE, rx: Math.PI / 2 }); o.box('bild', 3.2, 0.3, 8, 0.1, 0, 0, q * 7.4, F.blau, { ...OHNE, rz: 0.5 }); }
  o.geo('lack', o.bau.cache('schuessel', () => dreh([[0.001, 0], [1.4, 0.3], [2.5, 1.2], [2.6, 1.4], [1.4, 0.55], [0.001, 0.25]], [12, 18, 28][o.bau.s], 0.05, [])), 0, 1.8, 0, F.weiss, { ...OHNE, rz: -0.4 }); o.kugel('leucht', 0.4, 0.9, 3.8, 0, F.rot, OHNE);
}
/** Astronaut an der Leine, etwa 5 hoch, schaut nach +x. */
export function astronaut(o: Ort, f: number): void {
  o.box('lack', 1.9, 2.4, 2.4, 0.8, 0, 2.6, 0, F.weiss, { ao: false }); o.kugel('lack', 1.5, 0, 4.8, 0, F.weiss, OHNE); o.kugel('lack', 1.16, 0.52, 4.8, 0, 0xffb63a, { ...OHNE, s: [1, 0.85, 1] }); o.box('lack', 1.1, 2.3, 2.1, 0.4, -1.4, 2.8, 0, f, OHNE);
  for (const q of [-1, 1]) { o.stab('lack', 0.55, 2, 0.1, 0.8, q * 0.75, F.weiss, { ...OHNE, rx: q * -0.2 }); o.box('lack', 1.5, 0.7, 1, 0.3, 0.3, -0.3, q * 0.95, f, OHNE); o.stab('lack', 0.45, 2, 0.1, q > 0 ? 4.2 : 2.7, q * 1.9, F.weiss, { ...OHNE, rx: q > 0 ? 0.9 : 0.7 }); o.kugel('lack', 0.55, 0.1, q > 0 ? 4.9 : 2, q * 2.7, f, OHNE); }
}

/** Schwebende Mondinsel mit Kuppeln, Kratern und Landeplatz fürs Podest. Liefert die Höhe der Fläche. */
export function mondinsel(b: Bau, st: Stoffe): THREE.Mesh {
  const ringe = [7, 12, 18][b.s], seg = [40, 72, 120][b.s], pos: number[] = [], uv: number[] = [], idx: number[] = [], z = zufall(5), wellen = Array.from({ length: 9 }, () => z());
  const tief = [[0.75, 0], [0.9, 0], [1, -0.6], [1.02, -2.2], [0.95, -5], [0.78, -11], [0.52, -19], [0.24, -27], [0.001, -31]], profil = [...Array.from({ length: ringe }, (_, i) => [i / ringe * 0.75 + 0.0001, 0]), ...tief];
  for (let i = 0; i <= seg; i++) for (let j = 0; j < profil.length; j++) {
    const w = i / seg * Math.PI * 2, [k, h] = profil[j], zack = h < -3 ? 1 + 0.1 * Math.sin(w * 7 + wellen[j % 9] * 6) + 0.07 * Math.sin(w * 13 + j) : 1, r = MOND.rand(w) * k * zack, x = Math.cos(w) * r, q = Math.sin(w) * r;
    pos.push(MOND.x + x, MOND.y + (j < ringe + 2 ? mondhoehe(x, q) : h + 0.2), MOND.z + q); uv.push(x, q); if (i < seg && j < profil.length - 1) { const a = pos.length / 3 - 1, n = profil.length; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
  }
  const m = st.s({ rand: 0.4, muster: /* glsl */ `float e = clamp( length( P - cameraPosition ) * 0.0012, 0.02, 0.2 ); f = mix( ${v3(0xe9dcff)}, ${v3(0xc9b4ff)}, smoothstep( 0.45, 0.52, cWolkig( U * 0.07 ) ) ); float u = step( P.y, ${(MOND.y - 1.2).toFixed(1)} ); f = mix( f, mix( ${v3(0x8a5ee0)}, ${v3(0x5a35b8)}, smoothstep( 0.4, 0.6, fract( P.y * 0.16 + 0.12 * sin( atan( U.y, U.x ) * 9.0 ) ) ) ), u );
${KRATER.map(([x, q, r]) => `f = wKrater( f, ( U - vec2( ${x.toFixed(1)}, ${q.toFixed(1)} ) ) / ${r.toFixed(1)} * vec2( 1.0, -1.0 ), e );`).join('\n')} float s = ( 1.0 - smoothstep( 0.06, 0.06 + e * 0.3, abs( length( U - vec2( ${(PODIUM.x - MOND.x).toFixed(1)}, ${(PODIUM.z - MOND.z).toFixed(1)} ) ) / 12.6 - 1.0 ) ) ); f = mix( f, ${v3(F.gelb)}, s ); cLeucht += ${v3(F.gelb)} * s * 0.4;` });
  const kuppel = (x: number, q: number, r: number, f: number, g: number) => {
    const o = b.at('Kuppel', MOND.x + x, MOND.y + 0.1, MOND.z + q), s = [14, 24, 40][b.s]; o.geo('lack', dreh([[r * 0.8, 0], [r + 0.9, 0], [r + 0.8, 1.5], [r - 0.2, 2]], s, 0.3), 0, 0, 0, f, OHNE); o.geo('glas', new THREE.SphereGeometry(r, s, s >> 2, 0, Math.PI * 2, 0, Math.PI / 2), 0, 1.6, 0, g, { ao: false, schatten: false });
    for (let i = 0; i < 4; i++) o.at(0, 1.6, 0, i / 4 * Math.PI).geo('lack', b.cache(`kbogen${r}`, () => new THREE.TorusGeometry(r, 0.22, [4, 5, 7][b.s], s, Math.PI)), 0, 0, 0, F.weiss, OHNE); o.kugel('leucht', 0.8, 0, r + 2, 0, F.pink, OHNE); return o;
  };
  const a = kuppel(-15, 14, 9, F.orange, 0x9ff3ff); for (let i = 0; i < 5; i++) { const w = i * 1.3, k = a.at(Math.cos(w) * 4.6, 1.2, Math.sin(w) * 4.6); k.stab('lack', 0.4, 2, 0, 1, 0, 0x9a5a30, OHNE); k.kugel('lack', 1.7, 0, 3.2, 0, i % 2 ? F.gruen : F.minze, OHNE); }
  const c = kuppel(-32, -4, 6, F.tuerkis, 0xffc4ee); alien(c.at(0, 1.2, 0, 0.6), F.pink); kuppel(16, 47, 6.5, F.pink, 0xfff0a8); for (const [x, q, f] of [[-9, -6, F.gruen], [-20, -2, F.pink], [30, 18, F.gelb], [-2, 36, F.orange]] as const) alien(b.at('Mondalien', MOND.x + x, MOND.y + 0.1, MOND.z + q, 0.6 + x * 0.04, 0, 0, 1.25), f, x < 0 ? 1 : -1);
  const r = b.at('Startrampe', MOND.x + 32, MOND.y + 4, MOND.z + 2); rakete(r, F.rot, F.gelb); r.stab('lack', 4.4, 1.4, 0, -3.4, 0, F.violett, OHNE); astronaut(b.at('Mondfahrer', MOND.x + 18, MOND.y + 0.8, MOND.z - 14, -0.8), F.orange);
  const fl = b.at('Fahne', MOND.x + 14, MOND.y, MOND.z - 20); fl.stab('lack', 0.25, 10, 0, 5, 0, F.weiss, OHNE); fl.box('lack', 5.6, 3.4, 0.3, 0.1, 2.9, 8, 0, F.pink, OHNE); fl.kugel('lack', 0.9, 2.9, 8, 0, F.gelb, { ...OHNE, s: [1, 1, 0.35] });
  return netz('mondinsel', geo(pos, null, uv, idx), m);
}
function mondhoehe(x: number, z: number): number { const p = Math.hypot(x - PODIUM.x + MOND.x, z - PODIUM.z + MOND.z); return p < 15 ? 0.2 : 0.2 + 0.5 * Math.sin(x * 0.16) * Math.sin(z * 0.19) * Math.min(1, (p - 15) / 8); }
export const aufMond = (x: number, z: number): boolean => { const a = x - MOND.x, b = z - MOND.z; return Math.hypot(a, b) < MOND.rand(Math.atan2(b, a)) * 0.98; };

/** Riesiges Mutterschiff in der Westkurve, die Bahn führt über seinen Rand. */
export function mutterschiff(b: Bau): void {
  const { x, y, z } = MUTTERSCHIFF, o = b.at('Mutterschiff', x, y, z), seg = [24, 44, 72][b.s];
  o.geo('lack', dreh(weich([[0.001, -15], [9, -14], [23, -7], [27, -4.4], [23, -2.4], [12, 0.5], [0.001, 1]], [2, 3, 5][b.s]), seg, 0.1, []), 0, 0, 0, F.lila, OHNE); o.geo('lack', new THREE.TorusGeometry(26.4, 1.2, [6, 9, 12][b.s], seg).rotateX(Math.PI / 2), 0, -4.4, 0, F.weiss, OHNE);
  o.geo('lack', new THREE.TorusGeometry(12, 1, [6, 9, 12][b.s], seg).rotateX(Math.PI / 2), 0, 0.6, 0, F.gelb, OHNE); o.geo('glas', new THREE.SphereGeometry(11.5, seg, seg >> 2, 0, Math.PI * 2, 0, Math.PI / 2), 0, 0.6, 0, 0x9fffd8, { ...OHNE, schatten: false });
  for (let i = 0; i < 5; i++) { const w = i / 5 * Math.PI * 2; alien(o.at(Math.cos(w) * 6, 0.8, Math.sin(w) * 6, -w, 0, 0, i ? 1.1 : 1.6), [F.gruen, F.orange, F.tuerkis, F.pink, F.gelb][i], i % 2 ? 1 : -1); }
  const n = [12, 18, 24][b.s]; for (let i = 0; i < n; i++) { const w = i / n * Math.PI * 2; o.kugel('leucht', 1.1, Math.cos(w) * 19.5, -0.9, Math.sin(w) * 19.5, i % 2 ? F.gelb : F.tuerkis, OHNE); }
}

/** Asteroiden: ein Gürtel neben den Bodenwellen, dazu verstreute Brocken. Zwei Formen, zwei Draw Calls. */
export function asteroiden(b: Bau, track: Track, frei: (x: number, z: number, y?: number, hoch?: number) => number, st: Stoffe): THREE.InstancedMesh[] {
  const r = zufall(21), L = track.length, stoff = st.s({ bunt: true, rand: 0.7, bewegung: 'float w = uZeit * ( 0.1 + 0.15 * fract( cI.x * 0.37 ) ) + cI.z; float c = cos( w ), s = sin( w ); transformed.xz = mat2( c, -s, s, c ) * transformed.xz; transformed.y += sin( uZeit * 0.6 + cI.x ) * 0.12;' });
  const form = (saat: number) => { const g = new THREE.IcosahedronGeometry(1, [1, 2, 4][b.s]), p = g.attributes.position, v = V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = Math.sin(v.x * 3.1 + saat) * Math.sin(v.y * 2.7 + saat * 2) * Math.sin(v.z * 3.3 + saat * 3); let k = 1 + 0.28 * n; for (let q = 0; q < 5; q++) { const w = q * 2.4 + saat, y = Math.sin(q * 1.9 + saat), h = Math.sqrt(1 - y * y), d = Math.hypot(v.x - Math.cos(w) * h, v.y - y, v.z - Math.sin(w) * h); k -= 0.2 * Math.max(0, 1 - (d / 0.48) ** 2); } p.setXYZ(i, v.x * k, v.y * k * 0.86, v.z * k); } const f = fuege([{ g }]); return glaette(f); };
  const orte: Platz[][] = [[], []], farben = [0x9a7bff, 0xff8fc0, 0x6f8cff, 0xffa66a, 0xb98cff]; const zahl = [60, 130, 230][b.s];
  for (let k = 0; k < zahl * 12 && orte[0].length + orte[1].length < zahl; k++) {
    const gurt = r() < 0.55, s = gurt ? L * (0.7 + 0.14 * r()) : L * r(), seite = r() < 0.5 ? -1 : 1, gr = (gurt ? 1.2 : 1.6) + r() ** 3 * 7, p = punkt(track, s, seite * (12 + gr * 1.4 + r() * (gurt ? 26 : 70)), -16 + r() * 34);
    if (frei(p.x, p.z) < 10.5 + gr * 1.3 || PLANETEN.some(q => p.distanceTo(V(...q.p)) < q.r * 1.15 + gr) || p.distanceTo(V(STATION.x, STATION.y, STATION.z)) < 44 || aufMond(p.x, p.z) || Math.hypot(p.x - MUTTERSCHIFF.x, p.z - MUTTERSCHIFF.z) < 32) continue;
    orte[k % 2].push({ x: p.x, y: p.y, z: p.z, s: gr, rx: r() * 3, ry: r() * 6, farbe: farben[Math.floor(r() * 5)] });
  }
  return orte.map((o, i) => instanzen(b, 'Asteroid', form(i * 3 + 1), stoff, o, { schatten: false }));
}
/** Gemeinsame Normalen an gleichen Orten: Die Icosaeder-Netze haben keine geteilten Ecken. */
function glaette(g: THREE.BufferGeometry): THREE.BufferGeometry {
  g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, m = new Map<string, THREE.Vector3>(), key = (i: number) => `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i), v = m.get(k) ?? V(); v.x += n.getX(i); v.y += n.getY(i); v.z += n.getZ(i); m.set(k, v); } for (let i = 0; i < p.count; i++) { const v = m.get(key(i))!.clone().normalize(); n.setXYZ(i, v.x, v.y, v.z); } return g;
}

/** Verkehr am Streckenrand: UFOs, Raketen, Satelliten, Astronauten. [Anteil der Runde, seitlich, hoch] */
export function verkehr(b: Bau, track: Track): void {
  const L = track.length, setze = (name: string, at: number, l: number, h: number, s: number, f: (o: Ort) => void, rz = 0) => { const p = punkt(track, at * L, l, 0), z = punkt(track, at * L - 45, 0, 0); f(b.at(name, p.x, p.y + h, p.z, Math.atan2(-(z.z - p.z), z.x - p.x), 0, rz, s)); };
  for (const [at, l, h, s, f, g] of [[0.235, 24, 9, 1.8, F.tuerkis, F.orange], [0.37, 24, 13, 2, F.gelb, F.lila], [0.52, 26, 8, 2.2, F.orange, F.tuerkis], [0.9, -24, 8, 1.8, F.rot, F.minze]] as const) setze('UFO', at, l, h, s, o => ufo(o, f, g), 0.12);
  for (const [at, l, h, f, rz] of [[0.04, 27, -8, F.rot, -0.5], [0.31, -28, -6, F.blau, 0.3], [0.49, -30, -10, F.pink, -0.4], [0.73, 30, -6, F.orange, 0.5]] as const) setze('Rakete', at, l, h, 1.3, o => rakete(o, f, F.gelb), rz);
  for (const [at, l, h, f] of [[0.17, 26, 6, F.gelb], [0.46, 24, 7, F.pink], [0.77, -24, 9, F.orange]] as const) setze('Satellit', at, l, h, 1.4, o => satellit(o, f), 0.3);
  for (const [at, l, h, f] of [[0.02, -17, 3, F.orange], [0.3, 17, 4, F.tuerkis], [0.56, -18, 4, F.pink], [0.7, -18, 3, F.gelb], [0.88, 18, 4, F.lila]] as const) setze('Astronaut', at, l, h, 1.1, o => astronaut(o, f), 0.35);
}

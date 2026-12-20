import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { patch } from '../materialien.ts';
import { geo, px, zufall } from '../kit.ts';
import type { Orte } from './anlage.ts';
import { heil, KIES } from './bahn.ts';
import { fraktal, klemm, sanft, TUNNEL, type Gelaende } from './gelaende.ts';
import type { Vorrat } from './stoffe.ts';

/** Alles in großer Zahl: Publikum, Bäume, Büsche, Gras, Fahnen, Reifen, Boote, Möwen, ferne Inseln. Bewegung steckt in den Shadern. */
export interface Leben { netze: THREE.Object3D[]; zeit: { value: number }; nah: { o: THREE.Object3D; x: number; z: number; r: number }[] }
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
function viele(name: string, g: THREE.BufferGeometry, m: THREE.Material, orte: THREE.Matrix4[], farben?: THREE.Color[], schatten = true): THREE.InstancedMesh {
  const im = new THREE.InstancedMesh(g, m, orte.length); orte.forEach((x, i) => im.setMatrixAt(i, x)); farben?.forEach((c, i) => im.setColorAt(i, c)); im.name = name; im.castShadow = schatten; im.receiveShadow = true; im.matrixAutoUpdate = false; im.computeBoundingSphere(); return im;
}
/** Füllt ein Merkmal je Ecke mit einem festen Wert, damit sich Teile zusammenfassen lassen. */
const mit = (g: THREE.BufferGeometry, name: string, w: number): THREE.BufferGeometry => { g = g.index ? g.toNonIndexed() : g; g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(w), 1)); return g; };
const fuege = (l: THREE.BufferGeometry[]) => { const g = mergeGeometries(l)!; l.forEach(x => x.dispose()); return g; };

// ---------- Publikum ----------
function person(s: number, sitzt: boolean): THREE.BufferGeometry {
  const seg = [3, 4, 5][s], l: THREE.BufferGeometry[] = [], h = sitzt ? 0.45 : 0.86, T = [0, 2, 1, 2, 3, 1];
  /** Offener Quader: nur die genannten Flächen (oben, vorn, links, rechts). */
  const bein = (w: number, y0: number, y1: number, z0: number, z1: number, fl: string) => { const pos: number[] = [], idx: number[] = [], x = w / 2, F: Record<string, number[][]> = { o: [[-x, y1, z0], [x, y1, z0], [-x, y1, z1], [x, y1, z1]], v: [[-x, y1, z1], [x, y1, z1], [-x, y0, z1], [x, y0, z1]], l: [[-x, y1, z0], [-x, y1, z1], [-x, y0, z0], [-x, y0, z1]], r: [[x, y1, z1], [x, y1, z0], [x, y0, z1], [x, y0, z0]] }; for (const f of fl) { const a = pos.length / 3; F[f].forEach(q => pos.push(...q)); idx.push(...T.map(i => a + i)); } l.push(mit(geo(pos, null, null, idx), 'art', 3)); };
  const kopf = (r: number, y: number, z: number, art: number) => { const g = s === 2 ? new THREE.IcosahedronGeometry(r, 0) : new THREE.OctahedronGeometry(r * 1.1, 0), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) n.setXYZ(i, p.getX(i) / r, p.getY(i) / r, p.getZ(i) / r); l.push(mit(g.translate(0, y, z), 'art', art)); };
  l.push(mit(new THREE.CylinderGeometry(0.2, 0.15, 0.58, seg, 1, true).translate(0, h + 0.29, 0), 'art', 0)); kopf(0.125, h + 0.72, 0.01, 1); if (s === 2) l.push(mit(new THREE.SphereGeometry(0.135, 5, 2, 0, Math.PI * 2, 0, 1.5).translate(0, h + 0.745, -0.02), 'art', 2));
  if (sitzt) { bein(0.36, h - 0.04, h + 0.13, -0.05, 0.44, s === 2 ? 'ovlr' : 'ov'); if (s) bein(0.32, h - 0.42, h - 0.02, 0.34, 0.42, 'v'); } else l.push(mit(new THREE.CylinderGeometry(0.16, 0.1, 0.88, seg, 1, true).translate(0, 0.44, 0), 'art', 3));
  if (s === 2) for (const x of [-1, 1]) l.push(mit(new THREE.CylinderGeometry(0.05, 0.06, 0.42, 3, 1, true).rotateX(sitzt ? -0.9 : -0.25).rotateZ(x * 0.2).translate(x * 0.23, h + 0.36, sitzt ? 0.16 : 0.06), 'art', 4));
  return fuege(l);
}
function leute(v: Vorrat, zeit: { value: number }): THREE.MeshStandardMaterial {
  const m = v.std({ roughness: 0.9 }); patch(m, 'kueste-leute', s => {
    s.uniforms.uZeit = zeit; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float art; uniform float uZeit; varying vec3 vHaut;').replace('#include <begin_vertex>', `#include <begin_vertex>
float ph = fract( sin( dot( instanceMatrix[ 3 ].xz, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ), p2 = fract( ph * 91.7 ), froh = step( 0.80, fract( ph * 7.0 + uZeit * 0.06 ) ); transformed.x += sin( uZeit * ( 0.8 + ph ) + ph * 40.0 ) * 0.025 * transformed.y;
transformed.y += max( 0.0, sin( uZeit * 7.0 + ph * 6.3 ) ) * 0.13 * froh; if ( art > 3.5 ) { transformed.y += froh * max( 0.0, position.y - 0.5 ) * 0.9; transformed.z *= 1.0 - froh * 0.6; }
vec3 haut = mix( vec3( 0.62, 0.37, 0.25 ), vec3( 0.20, 0.10, 0.06 ), p2 * p2 ), haar = mix( vec3( 0.03, 0.02, 0.015 ), vec3( 0.36, 0.22, 0.09 ), fract( ph * 37.0 ) ), hose = mix( vec3( 0.03, 0.045, 0.08 ), vec3( 0.22, 0.19, 0.14 ), fract( ph * 53.0 ) ), hemd = instanceColor;
vHaut = art < 0.5 ? hemd : art < 1.5 ? haut : art < 2.5 ? ( p2 > 0.7 ? hemd : haar ) : art < 3.5 ? hose : mix( hemd, haut, step( 0.4, p2 ) );`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHaut;').replace('#include <color_fragment>', 'diffuseColor.rgb = vHaut;');
  }); return m;
}

// ---------- Pflanzen ----------
/** Laub mit Deckung aus der Textur. `art` 1 = Holz ohne Textur. Wind bewegt, was hoch sitzt; gegen die Sonne leuchtet das Laub durch. */
function laubStoff(v: Vorrat, name: 'nadeln' | 'laub', zeit: { value: number }, wind: number): THREE.MeshStandardMaterial {
  const m = v.std({ map: v.bild(name, true, { einmal: true }), alphaTest: 0.36, side: THREE.DoubleSide, roughness: 0.92 }), gr = v.s ? 1024 : 512; m.shadowSide = THREE.DoubleSide;
  patch(m, 'kueste-laub-' + name, s => {
    s.uniforms.uZeit = zeit; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float art; uniform float uZeit; varying float vHolz; varying vec3 vOrt;').replace('#include <begin_vertex>', `#include <begin_vertex>
vHolz = art; vec3 io = instanceMatrix[ 3 ].xyz; float bo = sin( uZeit * 1.1 + io.x * 0.07 + io.z * 0.05 ) * 0.6 + sin( uZeit * 2.7 + io.x + position.x * 0.8 + position.z ) * 0.4; transformed.xz += vec2( 0.8, 0.35 ) * bo * ${wind.toFixed(4)} * position.y * ( 1.0 - art ); vOrt = ( modelMatrix * instanceMatrix * vec4( transformed, 1.0 ) ).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHolz; varying vec3 vOrt;').replace('#include <map_fragment>', `vec4 tx = texture2D( map, vMapUv ); vec2 gx = dFdx( vMapUv ) * ${gr}.0, gy = dFdy( vMapUv ) * ${gr}.0; float lod = max( 0.0, 0.5 * log2( max( dot( gx, gx ), dot( gy, gy ) ) ) ); tx.a *= 1.0 + lod * 0.28;
if ( vHolz > 0.5 ) tx = vec4( mix( vec3( 0.16, 0.085, 0.05 ), vec3( 0.34, 0.20, 0.13 ), fract( sin( floor( vOrt.y * 5.0 ) * 3.7 + floor( vOrt.x * 9.0 ) ) * 91.0 ) * 0.6 ), 1.0 ); diffuseColor *= tx;`)
      .replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;', 'float faceDirection = 1.0;').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;')
      .replace('#include <emissivemap_fragment>', 'vec3 kv = normalize( vOrt - cameraPosition ); totalEmissiveRadiance += diffuseColor.rgb * vec3( 1.5, 1.15, 0.45 ) * pow( max( dot( kv, vec3( 0.825, 0.182, 0.535 ) ), 0.0 ), 5.0 ) * 0.75 * ( 1.0 - vHolz );');
  }); return m;
}
interface Karte { p: THREE.Vector3; b: number; h: number; q: THREE.Quaternion; n: THREE.Vector3 }
function karten(l: Karte[], r: [number, number, number, number], unten = false): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [], v = V(0, 0, 0); for (const k of l) { const a = pos.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.set(x * k.b / 2, unten ? (y + 1) / 2 * k.h : y * k.h / 2, 0).applyQuaternion(k.q).add(k.p); pos.push(v.x, v.y, v.z); nor.push(k.n.x, k.n.y, k.n.z); uv.push(x < 0 ? r[0] : r[2], y < 0 ? r[1] : r[3]); } idx.push(a, a + 1, a + 2, a, a + 2, a + 3); }
  return geo(pos, nor, uv, idx);
}
/** Schirmpinie: gebogener Stamm, aufgefächerte Äste, flacher Schirm aus Nadelbüscheln. */
function pinie(seed: number, s: number, nah: boolean): THREE.BufferGeometry {
  const R = zufall(seed), H = 7.6, RAD = 4.7, knick = V((R() - 0.5) * 1.6, H * 0.5, (R() - 0.5) * 1.6), kopf = V((R() - 0.5) * 1.2, H, (R() - 0.5) * 1.2), teile: THREE.BufferGeometry[] = [], seg = nah ? [5, 6, 8][s] : 4;
  const ast = (a: THREE.Vector3, m: THREE.Vector3, e: THREE.Vector3, r0: number, r1: number, n: number, sg: number) => { const c = new THREE.QuadraticBezierCurve3(a, m, e), g = new THREE.TubeGeometry(c, n, 1, sg, false), p = g.attributes.position; for (let i = 0; i <= n; i++) { const o = c.getPoint(i / n), r = r0 + (r1 - r0) * i / n; for (let k = 0; k <= sg; k++) { const j = i * (sg + 1) + k; p.setXYZ(j, o.x + (p.getX(j) - o.x) * r, o.y + (p.getY(j) - o.y) * r, o.z + (p.getZ(j) - o.z) * r); } } teile.push(mit(g, 'art', 1)); };
  ast(V(0, -0.6, 0), knick, kopf, 0.42, 0.22, nah ? 5 : 2, seg); const aeste = nah ? [3, 5, 8][s] : 0; for (let k = 0; k < aeste; k++) { const a = k / aeste * 6.28 + R(), t = 0.62 + R() * 0.3, o = knick.clone().lerp(kopf, t); ast(o, o.clone().add(V(Math.cos(a) * 1.4, 0.5, Math.sin(a) * 1.4)), V(kopf.x + Math.cos(a) * RAD * 0.66, H + 0.75 + R() * 0.4, kopf.z + Math.sin(a) * RAD * 0.66), 0.13, 0.05, 3, 4); }
  const l: Karte[] = [], n = nah ? [34, 64, 118][s] : [14, 22, 36][s], gross = nah ? [3.5, 3, 2.5][s] : [4.6, 4.2, 3.7][s]; for (let k = 0; k < n; k++) { const a = k * 2.39996, r = Math.sqrt((k + 0.5) / n) * RAD * (0.94 + R() * 0.14), w = r / RAD, kuppel = 2.3 * Math.sqrt(Math.max(0, 1.04 - w * w)), innen = R() < 0.3, y = H + 0.55 + kuppel * (innen ? 0.35 : 1) + (R() - 0.5) * 0.7, p = V(kopf.x + Math.cos(a) * r, y, kopf.z + Math.sin(a) * r), nn = V(Math.cos(a) * w * 0.85, 0.35 + kuppel * 0.3, Math.sin(a) * w * 0.85).normalize(), blick = nn.clone().add(V(R() - 0.5, R() * 0.5 - 0.1, R() - 0.5).multiplyScalar(1.6)).normalize(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), blick).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), R() * 6.3)), g = gross * (0.8 + R() * 0.4); l.push({ p, b: g * 1.15, h: g * 0.95, q, n: nn }); }
  teile.push(mit(karten(l, [0.06, 0.1, 0.94, 0.94]), 'art', 0)); for (const t of teile) for (const k of Object.keys(t.attributes)) if (!['position', 'normal', 'uv', 'art'].includes(k)) t.deleteAttribute(k); return fuege(teile);
}
/** Gekreuzte Karten für Büsche und Gräser. */
function stande(seed: number, n: number, b: number, h: number, feld: [number, number, number, number], flach: boolean): THREE.BufferGeometry {
  const R = zufall(seed), l: Karte[] = []; for (let k = 0; k < n; k++) { const a = k / n * Math.PI + R() * 0.5, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(flach ? 0 : (R() - 0.5) * 0.7, a, 0)), d = flach ? 0.12 : 0.28; l.push({ p: V((R() - 0.5) * d * b, flach ? 0 : h * 0.42, (R() - 0.5) * d * b), b: b * (0.85 + R() * 0.3), h: h * (0.85 + R() * 0.3), q, n: V(Math.sin(a) * 0.25, 1, Math.cos(a) * 0.25).normalize() }); } return mit(karten(l, feld, flach), 'art', 0);
}

function pflanzen(v: Vorrat, g: Gelaende, zeit: { value: number }, o: Leben): void {
  const s = v.s, R = zufall(31), M = (x: number, y: number, z: number, g0: number, ry = R() * 6.28, hoch = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((R() - 0.5) * 0.12, ry, (R() - 0.5) * 0.12)), V(g0, g0 * hoch, g0)), ton = (a: number, b: number) => { const k = a + R() * (b - a); return new THREE.Color(k * (0.9 + R() * 0.25), k, k * (0.8 + R() * 0.2)); };
  const frei = (x: number, z: number, d: number) => { if (g.kuestenabstand(x, z) < 11 || g.abstandBahn(x, z, 48) < d) return false; if (x > -175 && x < 66 && z > -48 && z < 78) return false; if (x > 44 && x < 165 && z > -82 && z < -16) return false; if (Math.abs(x - 72) < 24 && (z > 185 && z < 212 || z > 310 && z < 345)) return false; if (Math.hypot(x - 428, z - 4) < 32 || Math.hypot(x - 446, z + 72) < 17 || Math.abs(x + 256) < 24 && Math.abs(z + 178) < 26) return false; return Math.hypot(x - 322, z + 18) > 34 && g.flach(x, z) > 0.74; };
  // Pinien in Gruppen; nahe an der Bahn die feine Fassung
  const nadel = laubStoff(v, 'nadeln', zeit, 0.011), felder = new Map<string, { m: THREE.Matrix4[]; c: THREE.Color[]; n: boolean; a: number }>(), ziel = [150, 300, 540][s]; let da = 0;
  for (let k = 0; k < 14000 && da < ziel; k++) { const x = -420 + R() * 830, z = -470 + R() * 840, d = fraktal(x / 70 + 13, z / 70, 3), west = sanft(40, -160, x) * sanft(0, -120, z) * 0.22, berg = z > 190 ? 0.14 : 0; if (d + west + berg < 0.1 + R() * 0.22 || !frei(x, z, 17)) continue; const y = g.hoehe(x, z); if (y < 5) continue; const nah = g.abstandBahn(x, z, 64) < 62, art = nah && s ? da % 2 : 0, key = `${x < 60 ? 'w' : 'o'}${z < -150 ? 'n' : z > 150 ? 's' : 'm'}${nah ? 1 : 0}${art}`; let f = felder.get(key); if (!f) felder.set(key, f = { m: [], c: [], n: nah, a: art }); f.m.push(M(x, y - 0.15, z, 0.72 + R() * 0.62, undefined, 0.85 + R() * 0.35)); f.c.push(ton(0.72, 1.12)); da++; }
  const form = new Map<string, THREE.BufferGeometry>(); for (const [key, f] of felder) { const fk = `${f.n}${f.a}`; let ge = form.get(fk); if (!ge) form.set(fk, ge = pinie(7 + f.a * 6, s, f.n)); o.netze.push(viele('pinien-' + key, ge, nadel, f.m, f.c)); }
  // Macchia und Ginster
  const laub = laubStoff(v, 'laub', zeit, 0.02), bu: [THREE.Matrix4[], THREE.Color[]][] = [[[], []], [[], []]], zb = [260, 650, 1700][s]; for (let k = 0, n = 0; k < 20000 && n < zb; k++) { const x = -330 + R() * 780, z = -400 + R() * 800; if (fraktal(x / 24 + 3, z / 24, 3) < 0.04 + R() * 0.2 || !frei(x, z, 13.5) || g.hoehe(x, z) < 3.5) continue; const a = R() < 0.24 ? 1 : 0; bu[a][0].push(M(x, g.hoehe(x, z) - 0.1, z, 0.6 + R() * 1.1)); bu[a][1].push(ton(0.7, 1.15)); n++; }
  bu.forEach(([m, c], a) => { if (m.length) o.netze.push(viele(a ? 'ginster' : 'macchia', stande(3 + a, [3, 5, 8][s], 2.3, 1.9, a ? [0.5, 0, 1, 0.5] : [0, 0.5, 0.5, 1], false), laub, m, c)); });
  if (!s) return;
  // Gräser neben der Bahn, in Kacheln; weit weg werden sie nicht gezeichnet
  const t = g.track, gr = new Map<string, { m: THREE.Matrix4[]; c: THREE.Color[]; x: number; z: number; d: boolean }>(), je = s === 2 ? 3 : 1; for (let i = 0; i < t.n; i += 1) for (const se of [-1, 1]) for (let k = 0; k < je; k++) {
    const sM = i * t.ds, a = i * 3, l = se * (9.1 + R() * R() * 17), q = Math.hypot(t.rgt[a], t.rgt[a + 2]), x = t.p[a] + t.rgt[a] / q * l, z = t.p[a + 2] + t.rgt[a + 2] / q * l; if (sM > 1218 && sM < 1633 || sM > 180 && sM < 306 || Math.abs(x - TUNNEL.x) < 12 && z > 203 && z < 321 || Math.abs(z) < 13 && x > -150 && x < 285 && Math.abs(l) < 10.6 || z > 8 && z < 70 && x > -175 && x < 18) continue; if (KIES.some(w => w.seite === se && sM > w.von - 2 && sM < w.bis + 2) && Math.abs(l) < 14.5 || g.abstandBahn(x, z, 32) < 9) continue; if (R() > 0.55 + fraktal(x / 9, z / 9, 2) * 1.6) continue;
    const y = Math.max(g.hoehe(x, z), Math.abs(l) < 12 ? t.p[a + 1] + t.rgt[a + 1] * 7.3 * se - 0.1 - (Math.abs(l) - 7.3) * 0.07 : -1e9), duene = x < -100 && z < -60 || x < 60 && z > 320 ? 1 : 0, key = `${Math.floor(x / 130)},${Math.floor(z / 130)},${duene}`; let f = gr.get(key); if (!f) gr.set(key, f = { m: [], c: [], x: (Math.floor(x / 130) + 0.5) * 130, z: (Math.floor(z / 130) + 0.5) * 130, d: !!duene }); f.m.push(M(x, y - 0.04, z, 0.55 + R() * 0.75)); f.c.push(ton(0.75, 1.2)); }
  const gg = [stande(9, 3, 0.95, 0.62, [0.5, 0.5, 1, 1], true), stande(10, 3, 1.1, 0.95, [0, 0, 0.5, 0.5], true)]; for (const f of gr.values()) { if (f.m.length < 8) continue; const im = viele('gras', gg[f.d ? 1 : 0], laub, f.m, f.c, false); o.netze.push(im); o.nah.push({ o: im, x: f.x, z: f.z, r: s === 2 ? 260 : 190 }); }
}

// ---------- Kleinteile ----------
function fahnen(v: Vorrat, orte: Orte['fahnen'], zeit: { value: number }): THREE.InstancedMesh {
  const g = new THREE.PlaneGeometry(1.5, 3.4, [3, 5, 8][v.s], [4, 8, 12][v.s]).translate(0.85, -1.75, 0), m = v.std({ map: v.bild('tafeln', true), side: THREE.DoubleSide, roughness: 0.85 }), r = px(1026, 1282, 252, 508); g.setAttribute('bild', new THREE.InstancedBufferAttribute(Float32Array.from(orte.map(f => f.bild)), 1));
  patch(m, 'kueste-fahne', s => { s.uniforms.uZeit = zeit; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float bild; uniform float uZeit;').replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = vec2( mix( ${r[0]}, ${r[2]}, uv.x ) + bild * 0.125, mix( ${r[1]}, ${r[3]}, uv.y ) );`)
    .replace('#include <beginnormal_vertex>', 'float fp = uZeit * 4.2 + instanceMatrix[ 3 ].x * 0.7 + instanceMatrix[ 3 ].z, fw = position.x * 2.6 - position.y * 0.9 - fp, fa = position.x * 0.17; vec3 objectNormal = normalize( vec3( -cos( fw ) * 2.6 * fa - sin( fw ) * 0.17, 0.0, 1.0 ) );').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.z += sin( fw ) * fa; transformed.y -= position.x * position.x * 0.07;'); });
  return viele('fahnen', g, m, orte.map(f => f.m.clone().multiply(new THREE.Matrix4().makeRotationY(-0.6))));
}
function reifen(v: Vorrat, l: Orte['reifen']): THREE.InstancedMesh {
  const p: THREE.Vector2[] = [], n = [1, 2, 4][v.s]; for (let k = 0; k < n; k++) { const h = 1 / n; p.push(new THREE.Vector2(0.49, (k + 0.02) * h), new THREE.Vector2(0.585, (k + (v.s === 2 ? 0.3 : 0.5)) * h)); if (v.s === 2) p.push(new THREE.Vector2(0.585, (k + 0.7) * h)); } p.push(new THREE.Vector2(0.49, 1), new THREE.Vector2(0.25, 1)); if (v.s) p.push(new THREE.Vector2(0.22, 0.75)); const g = new THREE.LatheGeometry(p, [6, 7, 10][v.s]); heil(g);
  return viele('reifen', g, v.std({ roughness: 0.75 }), l.map(x => x.m), l.map(x => new THREE.Color(x.rot ? 0xb52a1c : 0xd8d4ca)));
}
function boote(v: Vorrat): THREE.InstancedMesh {
  const teil = (g: THREE.BufferGeometry, f: number) => { const q = g.index ? g.toNonIndexed() : g, c = new THREE.Color(f), n = q.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); if (!q.attributes.uv) q.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); return q; };
  const rumpf = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2); rumpf.scale(5.6, 1.5, 1.6); { const p = rumpf.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); if (x > 0) p.setZ(i, p.getZ(i) * (1 - x / 14)); p.setY(i, p.getY(i) + 1.1 + Math.max(0, x) * 0.06); } rumpf.computeVertexNormals(); } const deck = new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2).scale(5.5, 1, 1.5).translate(0, 1.12, 0);
  const segel = (p: [number, number][], bauch: number) => { const N = v.s ? 8 : 4, pos: number[] = [], idx: number[] = []; const [a, b, c] = p; for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const u = i / N, w = j / N, x0 = a[0] + (c[0] - a[0]) * u, y0 = a[1] + (c[1] - a[1]) * u, x1 = b[0] + (c[0] - b[0]) * u, y1 = b[1] + (c[1] - b[1]) * u; pos.push(x0 + (x1 - x0) * w, y0 + (y1 - y0) * w, Math.sin(w * Math.PI) * Math.sin(u * 2.6) * bauch); if (i < N && j < N) { const k = i * (N + 1) + j; idx.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  const g = fuege([teil(rumpf, 0xe8e6df), teil(deck, 0xa27a4c), teil(new THREE.BoxGeometry(3, 0.6, 1.5).translate(-0.6, 1.4, 0), 0xf0eee8), teil(new THREE.CylinderGeometry(0.06, 0.09, 14, 6).translate(0.6, 8, 0), 0xc8c8c4), teil(segel([[0.5, 2.4], [-4.8, 2.5], [0.55, 14.6]], 0.7), 0xf2ead8), teil(segel([[0.8, 12.6], [1.1, 2.2], [5.3, 1.8]], 0.5), 0xd2502f)]); heil(g);
  const im = viele('boote', g, v.std({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.7 }), BOOTE.map(b => new THREE.Matrix4().makeTranslation(b[0], 0, b[1])), undefined, false); im.frustumCulled = false; return im;
}
const BOOTE: [number, number, number, number][] = [[640, 190, 0.5, 1.1], [760, 420, 2.4, 1], [590, 330, 1.2, 0.9], [980, 260, 2.9, 1.3], [420, 560, 0.2, 1], [1150, 640, 1.9, 1.5], [700, -60, 2.2, 1.1], [260, 640, 2.8, 1.2]];
function moewen(v: Vorrat, zeit: { value: number }): THREE.InstancedMesh {
  const g = geo([0, 0, 0.35, 0, 0, -0.3, 0.75, 0.16, 0.05, 1.5, 0.05, -0.15, -0.75, 0.16, 0.05, -1.5, 0.05, -0.15, 0, -0.04, 0.5, 0, 0.02, -0.55], null, null, [0, 2, 1, 2, 3, 1, 0, 1, 4, 4, 1, 5, 6, 0, 1, 6, 1, 7]), m = v.std({ color: 0xe9e7e2, side: THREE.DoubleSide, roughness: 0.8 }), R = zufall(3); heil(g);
  patch(m, 'kueste-moewe', s => { s.uniforms.uZeit = zeit; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uZeit;').replace('#include <begin_vertex>', `vec3 transformed = position; { vec4 q = instanceMatrix[ 3 ]; float p = q.x * 1.7 + q.z, w = uZeit * ( 0.22 + fract( p ) * 0.1 ) + p, r = 26.0 + fract( p * 3.1 ) * 34.0, sch = sin( uZeit * 7.0 + p ) * smoothstep( -0.2, 0.5, sin( uZeit * 0.6 + p ) ); transformed.y += abs( position.x ) * sch * 0.5; transformed *= 1.15; float c = cos( w ), n = sin( w ); transformed = vec3( transformed.x * c + transformed.z * -n, transformed.y, transformed.x * n + transformed.z * c ); transformed += vec3( c * r, sin( uZeit * 0.4 + p ) * 3.0, n * r ); }`); });
  const im = viele('moewen', g, m, Array.from({ length: 16 }, (_, i) => { const o = [[470, 40], [380, 330], [455, -90], [200, 430]][i % 4]; return new THREE.Matrix4().makeTranslation(o[0] + R() * 30, 24 + R() * 16, o[1] + R() * 30); }), undefined, false); im.frustumCulled = false; return im;
}
/** Ferne Inseln und Küste am Horizont; der Dunst macht den Rest. */
function inseln(v: Vorrat, boden: THREE.Material): THREE.Mesh {
  const pos: number[] = [], art: number[] = [], idx: number[] = [], N = [12, 18, 28][v.s]; for (const [x, z, a, b, h, ry] of [[1750, 300, 420, 150, 125, 0.5], [1900, -650, 520, 170, 170, -0.3], [1350, 1500, 480, 160, 150, 0.9], [1500, 900, 130, 60, 48, 0.3], [400, 2000, 560, 180, 165, 0.1], [1180, -260, 70, 44, 30, 1]]) { const base = pos.length / 3, c = Math.cos(ry), s = Math.sin(ry); for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const u = i / N * 2 - 1, w = j / N * 2 - 1, r = Math.hypot(u, w) + fraktal(u * 2.3 + x, w * 2.3, 3) * 0.35, y = h * sanft(1, 0.05, r) * (0.62 + 0.9 * Math.abs(fraktal(u * 2 + x, w * 2 + z, 4))) - 5 * sanft(0.8, 1.05, r), X = u * a, Z = w * b; pos.push(x + X * c - Z * s, y, z + X * s + Z * c); art.push(Math.round(255 * klemm(0.35 + fraktal(u * 5, w * 5, 2))), 0, 0, 0); if (i < N && j < N) { const k = base + j * (N + 1) + i; idx.push(k, k + N + 1, k + 1, k + 1, k + N + 1, k + N + 2); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('art', new THREE.BufferAttribute(Uint8Array.from(art), 4, true)); g.setIndex(idx); g.computeVertexNormals(); heil(g); const m = new THREE.Mesh(g, boden); m.name = 'inseln'; m.matrixAutoUpdate = false; m.frustumCulled = false; return m;
}

export function leben(v: Vorrat, g: Gelaende, orte: Orte, boden: THREE.Material): Leben & { schaukeln(t: number): void } {
  const zeit = { value: 0 }, o: Leben = { netze: [], zeit, nah: [] }, R = zufall(99), hemd = [0xe8e4da, 0xb8321f, 0x1b5f72, 0xe2a52a, 0x25303c, 0xcfd6da, 0x8a9a5b, 0xd96f3a, 0x6f8fb5, 0xf2efe8], leut = leute(v, zeit), farben = (n: number) => Array.from({ length: n }, () => new THREE.Color(hemd[Math.floor(R() * hemd.length)]).multiplyScalar(0.75 + R() * 0.35));
  // Publikum je Tribüne ein Netz, damit unsichtbare Tribünen nichts kosten
  const gruppen = new Map<string, THREE.Matrix4[]>(); for (const m of orte.sitze) { const x = m.elements[12], k = x > 250 ? 'ost' : x > 60 ? 'loop' : x < -200 ? 'west' : 'haupt'; const l = gruppen.get(k); if (l) l.push(m); else gruppen.set(k, [m]); } const sitz = person(v.s, true); for (const [k, l] of gruppen) o.netze.push(viele('publikum-' + k, sitz, leut, l, farben(l.length), false)); o.netze.push(viele('steher', person(v.s, false), leut, orte.steher, farben(orte.steher.length)));
  pflanzen(v, g, zeit, o); o.netze.push(fahnen(v, orte.fahnen, zeit), reifen(v, orte.reifen), moewen(v, zeit), inseln(v, boden));
  o.netze.push(viele('flutlicht', new THREE.BoxGeometry(0.95, 0.95, 0.22), v.merke(new THREE.MeshBasicMaterial({ color: new THREE.Color(5.2, 4.6, 3.6) })), orte.lichter, undefined, false));
  const bo = boote(v), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(); o.netze.push(bo);
  return { ...o, schaukeln(t) { BOOTE.forEach(([x, z, ry, gr], i) => { q.setFromEuler(e.set(0.13 + Math.sin(t * 0.7 + i * 2) * 0.035, ry, Math.sin(t * 0.9 + i) * 0.03, 'YXZ')); m.compose(V(x + Math.cos(ry) * t * 0.5, -0.1 + Math.sin(t * 0.8 + i) * 0.18, z - Math.sin(ry) * t * 0.5), q, V(gr * 1.5, gr * 1.5, gr * 1.5)); bo.setMatrixAt(i, m); }); bo.instanceMatrix.needsUpdate = true; } };
}

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Track } from '../../../shared/track/track.ts';
import type { Environment, Quality } from '../../contracts.ts';
import type { TrackLook } from '../../render/trackmesh.ts';
import { pruefeFreiraum } from '../freiraum.ts';
import { hindernisse } from '../hindernisse.ts';
import { Bau, geo, schlauch } from '../kit.ts';
import { bodenAo, flor, Lager } from '../materialien.ts';
import type { Flaeche } from '../streckenbau.ts';
import { BODEN, einrichten, FLOR, GRUND, imTeppich, PODIUM, standHoehe, TEPPICH } from './einrichten.ts';
import { bildschirm, flammen, programmStellen, wandschein } from './fernsehen.ts';
import { W } from './formen.ts';
import { KAMIN, RAUM, TV } from './masse.ts';
import { bogenlampe } from './moebel.ts';
import { ausstattung, bild, parkett } from './stoffe.ts';

let weiches: Promise<Map<string, THREE.BufferGeometry>> | null = null;
/** Kissenformen aus Blender, dieselbe Datei wie im Kinderzimmer; einmal laden, bleibt im Speicher. */
const ladeWeiches = (): Promise<Map<string, THREE.BufferGeometry>> => weiches ??= new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}models/env/weiches.glb`).then(g => { const o = new Map<string, THREE.BufferGeometry>(); g.scene.traverse(n => { if (n instanceof THREE.Mesh) { o.set(n.name, n.geometry); (n.material as THREE.Material).dispose(); } }); return o; }).catch(e => { weiches = null; throw e; });

export async function wohnzimmer(track: Track, quality: Quality): Promise<Environment> {
  const l = new Lager(quality), mats = ausstattung(l), s = l.s, weich = await ladeWeiches();
  // Was an einer Wand steht oder hängt, bekommt eigene Netze: von außen betrachtet stünde es sonst vor der Bahn.
  const anWand = (x: number, z: number) => (x > 203 ? 'w0' : x < -216 ? 'w1' : z > 243 ? 'w2' : z < -250 ? 'w3' : '');
  const b = new Bau(s, (x, z) => anWand(x, z) || (s ? (x < 20 ? 'W' : 'O') + (z < 0 ? 'N' : 'S') : '')), oben = new Bau(s); b.sparsam = oben.sparsam = true; b.boden = standHoehe; oben.boden = () => 1e3;
  const group = new THREE.Group(); group.name = 'wohnzimmer';
  const flaechen = einrichten(b, track, n => weich.get(`${n}_${s === 2 ? 'hi' : 'lo'}`)!); bogenlampe(oben);

  // ---------- Boden, Teppich, Nacht draußen ----------
  const { x0, x1, z0, z1 } = RAUM, ao = bodenAo(l, { x0, z0, w: x1 - x0, d: z1 - z0 }, schattenFlaechen(b, track)), boden = new THREE.Mesh(geo([x0, BODEN, z0, x1, BODEN, z0, x1, BODEN, z1, x0, BODEN, z1], [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], [0, 0, 1, 0, 1, 1, 0, 1], [0, 2, 1, 0, 3, 2]), parkett(l, ao));
  boden.name = 'boden'; boden.receiveShadow = true; group.add(boden); teppich(group, l);
  const draussen = new THREE.Mesh(new THREE.PlaneGeometry(1100, 825), l.merke(new THREE.MeshBasicMaterial({ map: bild(l, 'aussicht_col'), color: new THREE.Color(1.15, 1.2, 1.35), fog: false }))); draussen.name = 'aussicht'; draussen.position.set(30, 190, z1 + 280); draussen.rotation.y = Math.PI;

  // ---------- Fernsehbild, Schein, Feuer ----------
  const schirm = bildschirm(); schirm.scale.set(TV.b, TV.h, 1); schirm.rotation.y = Math.PI / 2; schirm.position.set(TV.x + 0.1, TV.y, TV.z);
  const schein = wandschein(); schein.scale.set(TV.b * 2, TV.h * 2, 1); schein.rotation.y = Math.PI / 2; schein.position.set(x0 + 0.15, TV.y, TV.z);
  const feuer = flammen(); feuer.scale.set(KAMIN.b - 8, 17, 7); feuer.rotation.y = -Math.PI / 2; feuer.position.set(KAMIN.x + 8.6, KAMIN.y0 + 2, KAMIN.z); group.add(schirm, schein, feuer); const eigene = [schirm, schein, feuer];

  const netze = b.fertig(mats), lampe = oben.fertig(mats); group.add(...netze, ...lampe, draussen); programmStellen(0);
  if (import.meta.env.DEV) { const t = performance.now(), h = pruefeFreiraum(track, [...b.teile, ...oben.teile]); if (h.length) console.error('Freiraum verletzt: ' + JSON.stringify(h)); else console.info(`Freiraum frei: ${b.teile.length} Teile in ${Math.round(performance.now() - t)} ms`); }
  const floorAt = hoehen(flaechen), wand = [0, 1, 2, 3].map(i => netze.filter(m => m.name.split('|')[1] === `w${i}`)); wand[0].push(feuer); wand[1].push(schirm, schein);
  const look = bahnLook(l, floorAt); // vor dem Warten, damit auch die Bilder der Bahn da sind
  await l.bereit();
  return {
    group, look, floorAt, blocked: hindernisse([...b.teile, ...oben.teile]), podium: { pos: new THREE.Vector3(PODIUM.x, GRUND + FLOR * 0.7, PODIUM.z), yaw: PODIUM.yaw }, night: true, toy: true,
    update(_dt, zeit, camera) { programmStellen(zeit); const { x, y, z } = camera.position, an = y < RAUM.y1 - 6; for (const m of lampe) m.visible = an; draussen.visible = an; [x < x1, x > x0, z < z1, z > z0].forEach((zeigen, i) => { for (const m of wand[i]) m.visible = zeigen; }); },
    dispose() { group.traverse(o => { if (o instanceof THREE.InstancedMesh) o.dispose(); if (o instanceof THREE.Mesh) o.geometry.dispose(); }); for (const m of eigene) (m.material as THREE.Material).dispose(); l.dispose(); },
  };
}

/** Grundrisse aller Dinge, die unten aufstehen, dazu die Bahn: daraus entsteht der Kontaktschatten des Bodens. */
function schattenFlaechen(b: Bau, track: Track): { p: [number, number][]; nah: number; weit: number }[] {
  const out: { p: [number, number][]; nah: number; weit: number }[] = [], v = new THREE.Vector3();
  for (const t of b.teile) {
    if (/^(Wand|Laibung|Decke|Leisten|Bogenbr)/.test(t.name)) continue; const { min, max } = t.box, e = t.m.elements; let lo = Infinity, hi = -Infinity; for (let i = 0; i < 8; i++) { const y = e[1] * (i & 1 ? max.x : min.x) + e[5] * (i & 2 ? max.y : min.y) + e[9] * (i & 4 ? max.z : min.z) + e[13]; lo = Math.min(lo, y); hi = Math.max(hi, y); } if (lo > 24) continue;
    const ay = Math.abs(e[5]), ax = Math.abs(e[1]), az = Math.abs(e[9]), dick = ay > Math.max(ax, az) ? 'y' : ax > az ? 'x' : 'z', p: [number, number][] = [];
    for (const [a, c] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const A = a ? max : min, C = c ? max : min; v.set(dick === 'x' ? min.x : A.x, dick === 'y' ? min.y : dick === 'x' ? A.y : C.y, dick === 'z' ? min.z : C.z).applyMatrix4(t.m); p.push([v.x, v.z]); }
    out.push({ p, nah: Math.max(0, 1 - Math.max(0, lo - BODEN - 0.3) / 3) * 0.9, weit: Math.min(1, 0.3 + (hi - lo) / 26) * Math.max(0, 1 - (lo - BODEN) / 26) });
  }
  const q = (i: number, l: number): [number, number] => { i = (i % track.n) * 3; return [track.p[i] + track.rgt[i] * l, track.p[i + 2] + track.rgt[i + 2] * l]; };
  for (let i = 0; i < track.n; i += 6) { const y = track.p[i * 3 + 1]; if (y > 14) continue; out.push({ p: [q(i, -7.5), q(i + 7, -7.5), q(i + 7, 7.5), q(i, 7.5)], nah: Math.max(0, 0.95 - y * 0.5), weit: 0.5 * Math.max(0.25, 1 - y / 14) }); }
  return out;
}

/** Gewebter Wollteppich mit kurzem Flor und Fransen an den Schmalseiten. */
function teppich(group: THREE.Group, l: Lager): void {
  const s = l.s, { w, d } = TEPPICH, farbe = bild(l, 'teppich_col'), lagen = [0, 6, 10][s], m = new THREE.Matrix4().makeRotationY(TEPPICH.ry).setPosition(TEPPICH.x, GRUND, TEPPICH.z), rand = (l: number) => (s ? [0, 1.2 / l, 1 - 1.2 / l, 1] : [0, 1]), gu = rand(w), gv = rand(d), n = gu.length - 1, nz = gv.length - 1, pos: number[] = [], nor: number[] = [], uv: number[] = [], ho: number[] = [], idx: number[] = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= n; i++) { const u = gu[i], v = gv[j]; pos.push((u - 0.5) * w, 0, (v - 0.5) * d); nor.push(0, 1, 0); uv.push(u, 1 - v); ho.push(FLOR * Math.min(1, Math.min(Math.min(u, 1 - u) * w, Math.min(v, 1 - v) * d) / 1.2 + 0.3)); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, c = a + n + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); } const g = geo(pos, nor, uv, idx); g.setAttribute('hoch', new THREE.Float32BufferAttribute(ho, 1));
  const grund = l.merke(new THREE.MeshStandardMaterial({ map: farbe, roughness: 1, color: s ? 0x8f8a84 : 0xffffff })); if (!s) { const t = l.bild('flor_nrm', false); t.repeat.set(w / 10, d / 10); grund.normalMap = t; } const a = new THREE.Mesh(g, grund); a.name = 'teppich'; a.applyMatrix4(m); a.receiveShadow = true; group.add(a);
  if (s) { const f = new THREE.InstancedMesh(g, flor(l, 'wz-teppich', farbe, { lagen, fein: 0.13, uv: 'position.xz', farbcode: 'diffuseColor.rgb *= (.42 + .62 * vL) * (.86 + .28 * mix(ff.g, .5, fern));' }), lagen), id = new THREE.Matrix4(); for (let i = 0; i < lagen; i++) f.setMatrixAt(i, id); f.name = 'teppich-flor'; f.applyMatrix4(m); f.receiveShadow = true; group.add(f); }
  const fr = new THREE.InstancedMesh(schlauch([[0, 0.3, 0], [1.2, 0.34, 0.05], [2.6, 0.12, -0.05], [4, 0.06, 0.1]], 0.17, [2, 3, 4][s], 3), l.merke(new THREE.MeshStandardMaterial({ color: W.creme, roughness: 1 })), [50, 100, 150][s] * 2), q = new THREE.Matrix4(), e = new THREE.Euler(), k = fr.count / 2;
  for (let i = 0; i < fr.count; i++) { const sd = i < k ? 1 : -1, t = (i % k + 0.5) / k - 0.5; q.makeRotationFromEuler(e.set(0, (sd > 0 ? 0 : Math.PI) + Math.sin(i * 12.9) * 0.22, 0)).setPosition(sd * w / 2 - sd * 0.2, 0, t * (d - 0.6)); fr.setMatrixAt(i, q); } fr.name = 'fransen'; fr.applyMatrix4(m); fr.receiveShadow = true; group.add(fr);
}

/** Höhe der obersten Fläche unter (x, y, z): Liste gedrehter Rechtecke, ohne Strahltest. */
function hoehen(liste: Flaeche[]): (x: number, z: number, y: number) => number {
  const f = liste.map(a => ({ ...a, c: Math.cos(a.ry), s: Math.sin(a.ry), w: a.w / 2, d: a.d / 2, r: Math.hypot(a.w, a.d) / 2 }));
  return (x, z, y) => { let h = imTeppich(x, z) ? GRUND + FLOR * 0.5 : BODEN; for (const a of f) { if (a.y <= h || a.y > y + 0.8) continue; const u = x - a.x, v = z - a.z; if (Math.abs(u) > a.r || Math.abs(v) > a.r) continue; if (Math.abs(u * a.c - v * a.s) < a.w && Math.abs(u * a.s + v * a.c) < a.d) h = a.y; } return h; };
}

function bahnLook(l: Lager, floorAt: Environment['floorAt']): TrackLook {
  const s = l.s, std = (o: THREE.MeshStandardMaterialParameters) => l.merke(new THREE.MeshStandardMaterial(o)), belag = { normalMap: l.bild('strasse_nrm', false), normalScale: new THREE.Vector2(0.7, 0.7), roughnessMap: l.bild('strasse_rau', false), roughness: 0.9 };
  return {
    surface: std({ map: l.bild('strasse_col', true), ...belag, color: 0xfff1e0 }), loop: std({ map: bild(l, 'looping_col', true, false), ...belag, roughness: 0.8 }), side: std({ color: 0x24262b, roughness: 0.45 }), rail: std({ color: 0xd5d8dc, metalness: 1, roughness: 0.3 }), line: std({ color: 0xf1ede2, roughness: 0.5 }), curbA: std({ color: 0xb4431f, roughness: 0.45 }),
    support: std({ color: 0x2a2c30, roughness: 0.4 }), accent: std({ color: 0xd08a34, roughness: 0.34, metalness: 0.55 }), guard: std({ color: 0xe9e2d4, roughness: 0.4 }), thickness: 0.45, detail: s, supports: true,
    // Hohe Abschnitte liegen auf Möbeln, Büchern und Böcken, dort braucht es keine Stützen.
    floorAt: (x, z, y) => y > 6.5 ? y : floorAt(x, z, y),
  };
}

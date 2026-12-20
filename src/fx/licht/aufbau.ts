import * as THREE from 'three';
import type { CreateLighting, Quality } from '../../contracts.ts';
import { luft } from '../gemeinsam.ts';
import { bahnMerken } from '../untergrund.ts';
import { kern, LL, raumlicht } from './kern.ts';
import { Staub } from './staub.ts';
import { lichtPlan } from './strecken/index.ts';
import { kulissenBild, raumBild } from './umgebung.ts';
import { EBENE_FEST, ohneHuelle, raumlichtRechnen } from './volumen.ts';

interface Stufe { nah: number; fern: number; proben: number; staub: number; bild: number }
const STUFEN: Record<Quality, Stufe> = {
  niedrig: { nah: 0, fern: 1024, proben: 3, staub: 0, bild: 256 },
  mittel: { nah: 1024, fern: 2048, proben: 5, staub: 120, bild: 256 },
  hoch: { nah: 2048, fern: 4096, proben: 8, staub: 260, bild: 256 },
  ultra: { nah: 4096, fern: 4096, proben: 14, staub: 420, bild: 512 },
};
/** Halbe Kantenlänge der nahen Schattenkarte, je nach Abstand der Kamera. Feste Stufen, damit nichts pumpt. */
const WEITEN = [42, 68, 110, 190];

export const createLighting: CreateLighting = (id, scene, renderer, quality, track) => {
  bahnMerken(track);
  const plan = lichtPlan(id), st = STUFEN[quality], gruppe = new THREE.Group(); gruppe.name = 'licht'; scene.add(gruppe);
  const { min, max } = plan.bereich, S = new THREE.Vector3(...plan.sonne.richtung).normalize();
  const mitte = new THREE.Vector3((min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2), R = Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]) / 2;
  scene.background = new THREE.Color(...plan.hintergrund);
  renderer.shadowMap.type = THREE.PCFShadowMap;
  kern.reset(); kern.sonne([S.x, S.y, S.z], plan.fenster); kern.proben(st.proben); kern.himmel(plan.himmel); kern.abglanz(plan.abglanz); kern.lampe(plan.lampenfarbe); kern.spiegelraum(plan.umgebung.mitte, plan.raum);
  const hv = new THREE.Vector3(); if (plan.fenster.length) { for (const f of plan.fenster) hv.add(new THREE.Vector3(...f.mitte)); hv.divideScalar(plan.fenster.length); } else hv.set(mitte.x, max[1] * 4, mitte.z);
  { const [r, g, b] = plan.umgebung.waende, m = (r + g + b) / 3; luft.grund.setRGB((r + m * 2) / 3, (g + m * 2) / 3, (b + m * 2) / 3).multiplyScalar(0.95); } luft.sonne.setRGB(...plan.sonne.farbe).multiplyScalar(0.22);
  kern.himmelVon([hv.x, hv.y, hv.z]);

  // ---------- Was steht fest? Wände und Decke werfen keinen Schatten, das Fenster wird exakt gerechnet. ----------
  const fest = new Set<THREE.Object3D>([gruppe]), bahn = scene.children.findIndex(o => o.name === 'track');
  if (bahn >= 0) { fest.add(scene.children[bahn]); if (bahn > 0) fest.add(scene.children[bahn - 1]); }
  const huelle = plan.raum ? ohneHuelle(plan.raum) : null, umgestellt: THREE.Mesh[] = [];
  for (const wurzel of fest) wurzel.traverse(o => {
    const m = o as THREE.Mesh; if (!m.isMesh || !m.castShadow) return;
    m.layers.enable(EBENE_FEST);
    const mat = m.material as THREE.Material;
    if (huelle && !Array.isArray(m.material) && !m.customDepthMaterial && !mat.alphaTest && wurzel.name !== 'track') { m.customDepthMaterial = huelle; umgestellt.push(m); }
  });

  // ---------- Sonne: nah (folgt dem Auto) und fern (ganzer Raum, ruht) ----------
  const licht = (karte: number, farbe: THREE.Color | null) => {
    const l = new THREE.DirectionalLight(farbe ?? 0x000000, farbe ? 1 : 0); l.castShadow = true; l.shadow.mapSize.set(karte, karte); gruppe.add(l, l.target); return l;
  };
  const sonnenfarbe = new THREE.Color(...plan.sonne.farbe), nah = st.nah && !plan.ruhig ? licht(st.nah, sonnenfarbe) : null, fern = licht(st.fern, nah ? null : sonnenfarbe);
  if (plan.ruhig && quality === 'niedrig') fern.castShadow = false;
  // Nur das Stück der Karte nutzen, in dem wirklich etwas steht.
  {
    const c = fern.shadow.camera; fern.position.copy(mitte).addScaledVector(S, R + 5); fern.target.position.copy(mitte);
    c.position.copy(fern.position); c.lookAt(mitte); c.updateMatrixWorld();
    const b = new THREE.Box3(), p = new THREE.Vector3(); for (let i = 0; i < 8; i++) b.expandByPoint(p.set(i & 1 ? max[0] : min[0], i & 2 ? Math.min(max[1], plan.raum ? 110 : max[1]) : min[1], i & 4 ? max[2] : min[2]).applyMatrix4(c.matrixWorldInverse));
    c.left = b.min.x; c.right = b.max.x; c.bottom = b.min.y; c.top = b.max.y; c.near = 0; c.far = 2 * R + 10; c.updateProjectionMatrix();
    const texel = Math.max(b.max.x - b.min.x, b.max.y - b.min.y) / st.fern; fern.shadow.normalBias = texel * 1.4; fern.shadow.bias = -0.0003; fern.shadow.radius = Math.max(1, 0.32 / texel);
    c.layers.set(EBENE_FEST); fern.shadow.autoUpdate = false; fern.shadow.needsUpdate = true;
  }
  const sx = new THREE.Vector3(), sy = new THREE.Vector3(), ziel = new THREE.Vector3(), g = new THREE.Vector3(); let stufe = -1;
  if (nah) { const m = new THREE.Matrix4().lookAt(S, ziel, new THREE.Vector3(0, 1, 0)); m.extractBasis(sx, sy, g); nah.shadow.camera.near = 0; }
  const nahStellen = (focus: THREE.Vector3, cam: THREE.Camera) => {
    if (!nah) return; const c = nah.shadow.camera, d = cam.position.distanceTo(focus) * 0.75 + 22;
    let w = WEITEN.findIndex(x => x >= d); if (w < 0) w = WEITEN.length - 1;
    if (stufe > w && d > WEITEN[w] * 0.88) w = stufe; // etwas Trägheit gegen Hin und Her
    if (w !== stufe) {
      stufe = w; const h = WEITEN[w], t = 2 * h / st.nah; c.left = c.bottom = -h; c.right = c.top = h; c.far = 2 * R + 10; c.updateProjectionMatrix();
      nah.shadow.normalBias = 0.02 + t * 0.9; nah.shadow.bias = -0.00012 - t * 0.0006; nah.shadow.radius = Math.max(1.1, 0.085 / t);
    }
    // Auf ganze Schattenpixel rasten, dann steht die Kante still, während das Auto fährt.
    const t = 2 * WEITEN[stufe] / st.nah, a = Math.round(focus.dot(sx) / t) * t, b = Math.round(focus.dot(sy) / t) * t, e = focus.dot(S);
    ziel.copy(sx).multiplyScalar(a).addScaledVector(sy, b).addScaledVector(S, e);
    nah.target.position.copy(ziel); nah.position.copy(ziel).addScaledVector(S, R + 5);
  };

  // ---------- Umgebungslicht ----------
  let bild = kulissenBild(renderer, plan); scene.environment = bild.texture; scene.environmentIntensity = plan.umgebung.staerke;
  scene.updateMatrixWorld(true);
  raumlichtRechnen(renderer, scene, plan);
  const fotografieren = () => { const neu = raumBild(renderer, scene, plan, fest, st.bild); bild.dispose(); bild = neu; scene.environment = neu.texture; };

  const staub = plan.staub && st.staub ? new Staub(Math.round(st.staub * plan.staub), new THREE.Color(...plan.sonne.farbe).multiplyScalar(0.12)) : null;
  if (staub) gruppe.add(staub.punkte);
  const extra = plan.extra?.(gruppe, quality);
  let bilder = 0; const px = new THREE.Vector2();

  return {
    update(dt, zeit, focus, camera, ruhig) {
      // Die nahe Schattenkarte zeichnet fast das ganze Zimmer noch einmal, im Menü reicht jedes dritte Bild.
      if (nah) { nah.shadow.autoUpdate = !ruhig || bilder % 3 === 0; if (nah.shadow.autoUpdate) nahStellen(focus, camera); }
      // Erst im zweiten Bild fotografieren: dann sind Schattenkarten und Texturen sicher da.
      if (++bilder === 2 && plan.umgebung.echt) fotografieren();
      if (bilder === 90) fern.shadow.needsUpdate = true;
      staub?.update(zeit, renderer.getDrawingBufferSize(px).y, camera); extra?.update(dt, zeit);
    },
    dispose() {
      scene.remove(gruppe); umgestellt.forEach(m => { m.customDepthMaterial = undefined; }); huelle?.dispose(); extra?.dispose(); staub?.dispose(); nah?.dispose(); fern.dispose();
      if (scene.environment === bild.texture) scene.environment = null; bild.dispose();
      raumlicht.dispose(); raumlicht.image = { data: new Uint8Array([255, 0, 0, 0]), width: 1, height: 1, depth: 1 }; raumlicht.needsUpdate = true; LL.fill(0);
    },
  };
};

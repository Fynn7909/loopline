import * as THREE from 'three';
import { programm, programmStellen, tvFarbe } from '../../../env/wohnzimmer/fernsehen.ts';
import { BODENLAMPE, BOGEN, FENSTER, KAMIN, KUGEL, LESE, MOND, PILZ, RAUM, TV, WANDLEUCHTEN } from '../../../env/wohnzimmer/masse.ts';
import type { Quality } from '../../../contracts.ts';
import { kern } from '../kern.ts';
import type { LichtPlan } from '../typen.ts';
import { EBENE_FEST } from '../volumen.ts';

/**
 * Später Abend: Die Bogenlampe legt eine große warme Insel über Sofa, Tisch, Sideboard und Start, der Fernseher flackert kühl von Westen,
 * der Kamin glüht an der Hochkurve, und durchs Südfenster fällt blaues Mondlicht auf Teppich und zweiten Looping.
 * Schatten werfen nur Mond und Bogenlampe, beide aus ruhenden Karten (das Zimmer bewegt sich nicht); Autoschatten rechnet der Kern.
 */
const KARTE: Record<Quality, number> = { niedrig: 1024, mittel: 2048, hoch: 4096, ultra: 4096 };
function extra(gruppe: THREE.Group, q: Quality): { update(dt: number, zeit: number): void; dispose(): void } {
  const [x, y, z] = BOGEN.kopf, haupt = new THREE.SpotLight(new THREE.Color(1, 0.69, 0.42), 36000, 0, 1.28, 0.42, 1.9); haupt.position.set(x, y + 1, z); haupt.target.position.set(x, 0, z); haupt.castShadow = true;
  const s = haupt.shadow, g = KARTE[q]; s.mapSize.set(g, g); s.camera.near = 12; s.camera.far = 420; s.camera.layers.set(EBENE_FEST); s.bias = -0.00045; s.normalBias = 0.12 + 260 / g; s.radius = Math.max(1, 3.4 * g / 4096); s.autoUpdate = false; s.needsUpdate = true;
  const tv = new THREE.SpotLight(0xffffff, 5200, 0, 1.42, 1, 1.75); tv.position.set(TV.x + 2, TV.y + 4, TV.z); tv.target.position.set(TV.x + 60, TV.y - 36, TV.z + 6);
  const feuer = new THREE.PointLight(new THREE.Color(1, 0.4, 0.1), 900, 190, 1.7); feuer.position.set(KAMIN.x - 5, (KAMIN.y0 + KAMIN.y1) / 2 - 2, KAMIN.z);
  gruppe.add(haupt, haupt.target, tv, tv.target, feuer); kern.hauptlampe(BOGEN.kopf); let bilder = 0; programmStellen(0); tvFarbe(tv.color);
  return {
    update(_dt, zeit) { programmStellen(zeit); tvFarbe(tv.color); feuer.intensity = 900 * programm.uFeuer.value; if (++bilder === 3 || bilder === 90) s.needsUpdate = true; },
    dispose() { kern.hauptlampe(null); haupt.dispose(); tv.dispose(); feuer.dispose(); },
  };
}
export const wohnzimmer: LichtPlan = {
  bereich: { min: [RAUM.x0 - 4, -2, RAUM.z0 - 4], max: [RAUM.x1 + 4, RAUM.y1 + 2, RAUM.z1 + 4] }, raum: { min: [RAUM.x0 + 0.4, -5, RAUM.z0 + 0.4], max: [RAUM.x1 - 0.4, RAUM.y1 - 1, RAUM.z1 - 0.4] },
  hintergrund: [0.004, 0.007, 0.016],
  sonne: { richtung: MOND, farbe: [0.85, 1.25, 2.3] },
  fenster: [{ mitte: [FENSTER.x, (FENSTER.y0 + FENSTER.y1) / 2, RAUM.z1], breite: FENSTER.b, hoehe: FENSTER.y1 - FENSTER.y0, normale: [0, 0, -1], scheiben: [4, 3], sprosse: 2.4 }],
  himmel: [0.4, 0.58, 1.05], abglanz: [0.35, 0.5, 0.9],
  lampen: [...WANDLEUCHTEN.map(([x, y, z]) => ({ pos: [x, y - 10, z + 12] as [number, number, number], staerke: 1.4 })), { pos: [KUGEL[0], KUGEL[1] + 16, KUGEL[2]], staerke: 1.5 }, { pos: [LESE[0], LESE[1] + 8, LESE[2]], staerke: 1.5 }, { pos: [PILZ[0], PILZ[1] + 5, PILZ[2]], staerke: 0.7 }, { pos: [-8, 42, -226], staerke: 0.35 }, { pos: [-40, 20, 148], staerke: 0.35 }, { pos: [BODENLAMPE[0] + 4, BODENLAMPE[1] + 5, BODENLAMPE[2] + 2], staerke: 0.9 }, { pos: [KAMIN.x - 12, 50, KAMIN.z], staerke: 0.8 }], lampenfarbe: [1.9, 1.12, 0.52],
  umgebung: { staerke: 1.0, nischen: 0.4, mitte: [10, 36, 10], waende: [0.16, 0.12, 0.09], boden: [0.1, 0.06, 0.035], decke: [0.14, 0.115, 0.09], draussen: [0.12, 0.2, 0.46], echt: true },
  bild: { belichtung: 1.4, leuchten: 0.085, schwelle: 1.5, vignette: 0.24, saettigung: 0.92, kontrast: 1.03, schatten: [0.96, 1.0, 1.07], lichter: [1.015, 1.0, 0.975] },
  dunst: 0.0002, staub: 0.5, ruhig: true, extra,
};

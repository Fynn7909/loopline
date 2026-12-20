import { SONNE } from '../../../env/vulkaninsel/masse.ts';
import type { LichtPlan } from '../typen.ts';

/** Später Nachmittag am Meer: warme Sonne von hinten links, blaugrüne Schatten. Stärke und Umgebung gelten vor allem für die Autos. */
export const vulkaninsel: LichtPlan = {
  bereich: { min: [-150, -12, -240], max: [640, 130, 470] }, raum: null,
  hintergrund: [0.95, 0.72, 0.45],
  sonne: { richtung: SONNE, farbe: [4.9, 3.9, 2.8] }, fenster: [],
  himmel: [0, 0, 0], abglanz: [0.16, 0.14, 0.1], lampen: [], lampenfarbe: [0, 0, 0],
  umgebung: { staerke: 1, nischen: 0.5, mitte: [200, 30, 100], waende: [1, 0.78, 0.5], boden: [0.3, 0.45, 0.3], decke: [0.25, 0.65, 0.8], draussen: [1, 1, 1], echt: true },
  bild: { belichtung: 1, leuchten: 0.1, schwelle: 1.6, vignette: 0.12, saettigung: 1.1, kontrast: 1.05, schatten: [0.98, 1, 1.02], lichter: [1.02, 1, 0.97] },
  dunst: 0, staub: 0,
};

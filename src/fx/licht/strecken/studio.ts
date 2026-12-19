import type { LichtPlan } from '../typen.ts';

/** Neutrales Licht für unbekannte Strecken. */
export const studio: LichtPlan = {
  bereich: { min: [-260, -10, -260], max: [260, 90, 260] }, raum: null,
  hintergrund: [0.5, 0.56, 0.62],
  sonne: { richtung: [0.47, 0.83, 0.3], farbe: [3.1, 2.85, 2.5] }, fenster: [],
  himmel: [0, 0, 0], abglanz: [0.4, 0.35, 0.3], lampen: [], lampenfarbe: [0, 0, 0],
  umgebung: { staerke: 0.72, nischen: 0.5, mitte: [0, 30, 0], waende: [0.75, 0.8, 0.86], boden: [0.35, 0.32, 0.3], decke: [1.1, 1.15, 1.2], draussen: [4, 4, 4], echt: false },
  bild: { belichtung: 1, leuchten: 0.04, schwelle: 1.6, vignette: 0.18, saettigung: 1.08, kontrast: 1.04, schatten: [1, 1, 1], lichter: [1, 1, 1] },
  dunst: 0, staub: 0,
};

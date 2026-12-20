import { SONNE } from '../../../env/zuckerland/masse.ts';
import type { LichtPlan } from '../typen.ts';

/** Heller Comic-Vormittag: klare Sonne von hinten links, Himmel Pfirsich bis Türkis. Die Comic-Stoffe rechnen ihre Farben selbst, Stärke und Umgebung gelten für die Autos. */
export const zuckerland: LichtPlan = {
  bereich: { min: [-250, -6, -430], max: [520, 100, 420] }, raum: null,
  hintergrund: [0.9, 0.75, 0.65],
  sonne: { richtung: SONNE, farbe: [4.4, 4.0, 3.5] }, fenster: [],
  himmel: [0, 0, 0], abglanz: [0.2, 0.12, 0.16], lampen: [], lampenfarbe: [0, 0, 0],
  umgebung: { staerke: 0.95, nischen: 0.5, mitte: [60, 30, 60], waende: [0.95, 0.75, 0.65], boden: [0.4, 0.5, 0.42], decke: [0.35, 0.75, 0.8], draussen: [1, 1, 1], echt: true },
  bild: { belichtung: 1, leuchten: 0.05, schwelle: 1.8, vignette: 0.1, saettigung: 1.12, kontrast: 1.05, schatten: [1, 0.99, 1.02], lichter: [1.01, 1, 0.99] },
  dunst: 0, staub: 0,
};

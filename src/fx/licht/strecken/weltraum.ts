import { SONNE } from '../../../env/weltraum/masse.ts';
import type { LichtPlan } from '../typen.ts';

/** Warme Sonne gegen violettes Streulicht. Die Comic-Stoffe rechnen ihre Farben selbst, Stärke und Umgebung gelten vor allem für die Autos: kräftig, damit sie im Dunkeln der Schleifen lesbar bleiben. */
export const weltraum: LichtPlan = {
  bereich: { min: [-160, -40, -480], max: [470, 110, 280] }, raum: null,
  hintergrund: [0.12, 0.07, 0.36],
  sonne: { richtung: SONNE, farbe: [4.6, 4.2, 3.8] }, fenster: [],
  himmel: [0, 0, 0], abglanz: [0.14, 0.12, 0.26], lampen: [], lampenfarbe: [0, 0, 0],
  umgebung: { staerke: 1.5, nischen: 0.35, mitte: [200, 60, 40], waende: [0.62, 0.5, 1.0], boden: [0.4, 0.35, 0.85], decke: [0.75, 0.8, 1.1], draussen: [1, 1, 1], echt: false },
  bild: { belichtung: 1, leuchten: 0.12, schwelle: 1.5, vignette: 0.14, saettigung: 1.1, kontrast: 1.05, schatten: [0.99, 0.98, 1.05], lichter: [1.01, 1, 1] },
  dunst: 0, staub: 0,
};

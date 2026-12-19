import { KINDERZIMMER_LICHT as M } from '../../../env/kinderzimmer.ts';
import type { LichtPlan } from '../typen.ts';

/** Warmer Nachmittag: tiefe Sonne durchs Westfenster, kühler Himmelsanteil, warme Wände. */
export const kinderzimmer: LichtPlan = {
  bereich: { min: [-186, -2, -218], max: [186, 156, 218] }, raum: { min: [-179.4, -5, -211.4], max: [179.4, 153, 211.4] },
  hintergrund: [0.75, 0.85, 1.0],
  sonne: { richtung: M.sonne, farbe: [6.2, 5.05, 3.8] },
  fenster: [{ mitte: M.fenster.center, breite: M.fenster.breite, hoehe: M.fenster.hoehe, normale: M.fenster.normale, scheiben: [2, 1], sprosse: 5 }],
  himmel: [2.2, 2.6, 3.1], abglanz: [2.4, 1.8, 1.25],
  lampen: [{ pos: M.lampen[1].pos, staerke: 1 }], lampenfarbe: [1.6, 0.95, 0.45],
  umgebung: { staerke: 0.74, nischen: 0.34, mitte: [0, 34, 0], waende: [0.5, 0.42, 0.33], boden: [0.3, 0.2, 0.12], decke: [0.62, 0.56, 0.48], draussen: [14, 14.5, 15], echt: true },
  bild: { belichtung: 1.1, leuchten: 0.05, schwelle: 1.6, vignette: 0.22, saettigung: 1.03, kontrast: 1.06, schatten: [0.97, 0.995, 1.05], lichter: [1.01, 1.0, 0.985] },
  dunst: 0.00015, staub: 1,
};

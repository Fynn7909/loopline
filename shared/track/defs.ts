import { flex, jump, korken, left, loop, right, straight, wellen, type TrackDef } from './pieces.ts';
import { Track } from './track.ts';

/*
 * Alle Strecken sind verschlungene Achten: genauso viel Rechts wie Links, damit keine Spur kürzer ist.
 * Prüfen mit: node tools/trackinfo.ts, node tools/fairness.ts
 */
export const TRACK_DEFS: Record<string, TrackDef> = {
  // Zimmer etwa 352 × 416 (5,5 × 6,5 m im Maßstab 1:64)
  kinderzimmer: {
    id: 'kinderzimmer', name: 'Kinderzimmer', origin: [-45, 0, -10], heading: 0, startAt: 78,
    pieces: [
      flex(150), right(90, 46, { bank: 14, tag: 'ost' }), ...wellen(60, 2.2, 2, { tag: 'kissen' }), right(90, 46, { bank: 14 }),
      straight(22), left(24, 80), right(48, 70), left(24, 80), straight(22, { tag: 'bett' }),
      right(90, 42, { bank: 12 }), straight(10), right(90, 34, { bank: 10 }),
      straight(62, { rise: 10, tag: 'buecher' }), left(90, 34, { bank: 8 }), flex(20, { tag: 'bruecke' }), right(90, 34, { bank: 8 }),
      straight(66, { rise: -10, tag: 'buecher' }), left(90, 36, { bank: 12 }), straight(12), left(90, 46, { bank: 14 }),
      straight(22), loop(10, -19), straight(16), jump(30, 2.4, 14, 34, { tag: 'lineal' }), straight(4), left(90, 46, { bank: 14 }), straight(42), left(90, 46, { bank: 14 }),
    ],
  },
  // Zimmer etwa 448 × 512 (7 × 8 m im Maßstab 1:64)
  wohnzimmer: {
    id: 'wohnzimmer', name: 'Wohnzimmer bei Nacht', origin: [-56, 0, 40], heading: 0, startAt: 26,
    pieces: [
      straight(104), loop(11, -20), flex(20), left(90, 44, { bank: 16 }),
      straight(118, { rise: 28, tag: 'sofa-auf' }), left(90, 46, { bank: 10, tag: 'sofa' }), straight(14, { tag: 'sofa' }),
      jump(34, 2.6, 17, 36, { tag: 'sprung' }), straight(64, { tag: 'tisch' }), left(45, 60, { bank: 8, tag: 'tisch' }), straight(104, { rise: -28, tag: 'tisch-ab' }), left(45, 60, { bank: 10 }),
      left(90, 34, { bank: 14 }),
      straight(20), left(50, 46, { bank: 8 }), straight(112, { rise: 26, tag: 'regal-auf' }), right(50, 50, { bank: 8, tag: 'regal' }), straight(24, { tag: 'regal' }),
      right(60, 46, { bank: 10, tag: 'regal' }), flex(20, { tag: 'bruecke' }), right(60, 46, { bank: 12 }), straight(112, { rise: -26 }), right(60, 46, { bank: 18 }),
      straight(30, { rise: 3.2 }), korken(7, 72, 21, { tag: 'korken' }), straight(26, { rise: -3.2 }), right(90, 46, { bank: 16 }), ...wellen(40, 1.6, 1, { tag: 'kabel' }), right(90, 40, { bank: 18 }),
    ],
  },
  // Echte Größe am Meer. Osten = Klippe und Meer.
  kuestenring: {
    id: 'kuestenring', name: 'Küstenring', grip: 0.58, origin: [-120, 12, 0], heading: 0, startAt: 60,
    pieces: [
      straight(210, { tag: 'tribuene' }), straight(40, { rise: 2.8, tag: 'tribuene' }), korken(8, 90, 0, { tag: 'korken' }), straight(50, { rise: -2.8, tag: 'tribuene' }), right(60, 90, { bank: 30 }), straight(60), right(75, 60, { bank: 26 }), straight(50, { rise: 10, tag: 'klippe' }), left(40, 90, { bank: 10 }), right(85, 70, { bank: 28 }),
      flex(40, { tag: 'meer' }), right(90, 50, { bank: 34 }), straight(130, { rise: 8, tag: 'tunnel' }),
      straight(66, { tag: 'bruecke' }), jump(44, 3.6, 26, 48, { tag: 'zugbruecke' }), straight(41, { tag: 'bruecke' }), loop(24, 26), flex(80), left(80, 70, { bank: 24 }), straight(60, { rise: -10 }), left(70, 50, { bank: 22 }), right(30, 80), straight(50), left(90, 85, { bank: 34 }), straight(80, { rise: -8 }), left(60, 52, { bank: 24 }),
    ],
  },
  // ---------- Chaos-Modus ----------
  zuckerland: {
    id: 'zuckerland', name: 'Zuckerland', kisten: [0.06, 0.145, 0.39, 0.55, 0.745, 0.875], gefahren: [
      { art: 'bonbon', at: 0.085, takt: 6, versatz: 0, spuren: 1 },
      { art: 'bonbon', at: 0.205, takt: 7, versatz: 2, spuren: 2 },
      { art: 'bonbon', at: 0.52, takt: 6, versatz: 3, spuren: 2 },
      { art: 'bonbon', at: 0.6, takt: 6.5, versatz: 1, spuren: 1 },
      { art: 'bonbon', at: 0.833, takt: 7, versatz: 4, spuren: 2 },
    ],
    origin: [-60, 0, 0], heading: 0, startAt: 50,
    pieces: [
      flex(150, { tag: 'start' }), loop(12, -20, { tag: 'lolli' }), straight(70), left(90, 46, { bank: 16 }), ...wellen(72, 3, 2, { tag: 'pudding' }),
      left(360, 50, { bank: 16, rise: 20, tag: 'torte' }), straight(12), left(90, 48, { bank: 14 }),
      straight(70, { tag: 'wolken' }), jump(34, 2.8, 20, 38, { tag: 'schoko' }), straight(24, { tag: 'wolken' }), left(90, 48, { bank: 14 }),
      flex(150, { tag: 'regenbogen' }), right(360, 46, { bank: 16, rise: -20, tag: 'rutsche' }), straight(20), right(90, 48, { bank: 16 }),
      straight(36), korken(7, 70, 0, { tag: 'zuckerstange' }), straight(30), right(90, 46, { bank: 16 }), straight(40), left(40, 60), right(80, 56, { bank: 8 }), left(40, 60), right(90, 46, { bank: 14 }),
    ],
  },
  vulkaninsel: {
    id: 'vulkaninsel', name: 'Vulkaninsel', kisten: [0.05, 0.14, 0.245, 0.475, 0.6, 0.765], gefahren: [
      { art: 'lava', at: 0.085, takt: 6.5, versatz: 1, spuren: 1 },
      { art: 'lava', at: 0.266, takt: 7, versatz: 3, spuren: 2 },
      { art: 'lava', at: 0.31, takt: 6, versatz: 0, spuren: 1 },
      { art: 'lava', at: 0.64, takt: 6, versatz: 2, spuren: 2 },
      { art: 'lava', at: 0.7, takt: 6.5, versatz: 4.5, spuren: 2 },
      { art: 'lava', at: 0.755, takt: 7, versatz: 1, spuren: 1 },
    ],
    origin: [0, 0, 0], heading: 0, startAt: 60,
    pieces: [
      flex(150, { tag: 'strand' }), korken(7, 74, 0, { tag: 'knochen' }), straight(30), right(90, 50, { bank: 18 }), left(35, 56, { bank: 10 }), right(70, 52, { bank: 12 }), left(35, 56, { bank: 10 }),
      ...wellen(72, 3.4, 2, { tag: 'wurzeln' }), right(90, 48, { bank: 16 }),
      right(360, 60, { bank: 18, rise: 26, tag: 'vulkan' }), straight(46, { tag: 'krater' }), jump(36, 3, 22, 40, { tag: 'lava' }), right(90, 50, { bank: 16 }),
      flex(120, { tag: 'haengebruecke' }), left(90, 50, { bank: 18 }), straight(76, { rise: -14, tag: 'abfahrt' }), left(90, 46, { bank: 20 }),
      left(360, 46, { bank: 18, rise: -12, tag: 'strudel' }), left(90, 46, { bank: 18 }),
    ],
  },
  weltraum: {
    id: 'weltraum', name: 'Weltraum', kisten: [0.07, 0.165, 0.31, 0.5, 0.72, 0.885], gefahren: [
      { art: 'meteor', at: 0.25, takt: 6, versatz: 1, spuren: 2 },
      { art: 'meteor', at: 0.36, takt: 7, versatz: 3, spuren: 1 },
      { art: 'meteor', at: 0.55, takt: 5.5, versatz: 0, spuren: 2 },
      { art: 'meteor', at: 0.61, takt: 6, versatz: 2.5, spuren: 2 },
      { art: 'meteor', at: 0.79, takt: 6.5, versatz: 4, spuren: 1 },
      { art: 'meteor', at: 0.905, takt: 6, versatz: 2, spuren: 2 },
    ],
    grip: 0.92, origin: [0, 40, 0], heading: 0, startAt: 60,
    pieces: [
      flex(120, { tag: 'station' }), korken(8, 80, 0, { tag: 'roehre1' }), straight(40), left(180, 56, { bank: 40, tag: 'ring' }),
      straight(60), loop(16, 22, { tag: 'saturn' }), straight(110, { tag: 'station2' }), right(90, 46, { bank: 24 }), straight(60, { rise: 16, tag: 'aufstieg' }), right(90, 46, { bank: 24 }),
      straight(50), jump(38, 3.6, 30, 44, { tag: 'schwarzes-loch' }), straight(16), right(90, 46, { bank: 24 }),
      flex(120, { tag: 'milchstrasse' }), straight(70, { rise: -16, tag: 'abstieg' }), left(90, 46, { bank: 24 }), straight(16), left(90, 46, { bank: 24 }), straight(60), left(90, 46, { bank: 24 }),
      ...wellen(90, 3.2, 2, { tag: 'asteroiden' }), straight(60), korken(8, 80, 0, { tag: 'roehre2' }), straight(130), right(180, 42, { bank: 36, tag: 'ring2' }),
    ],
  },
  test: {
    id: 'test', name: 'Teststrecke', origin: [-90, 0, 0], heading: 0, startAt: 12,
    pieces: [
      straight(112), loop(9, 18), flex(0),
      right(90, 44, { bank: 14 }), straight(50), right(60, 70), right(120, 36, { bank: 22 }),
      straight(30), straight(60, { rise: 9 }), flex(0), straight(60, { rise: -9 }),
      left(110, 48, { bank: 18 }), straight(6), jump(34, 2.6, 16, 34), straight(40), left(70, 32), left(90, 46, { bank: 10 }),
    ],
  },
};

const cache = new Map<string, Track>();
export function getTrack(id: string): Track {
  let t = cache.get(id);
  if (!t) {
    const def = TRACK_DEFS[id];
    if (!def) throw new Error(`Unbekannte Strecke: ${id}`);
    cache.set(id, t = new Track(def));
  }
  return t;
}

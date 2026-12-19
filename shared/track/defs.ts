import { flex, jump, left, loop, right, straight, type TrackDef } from './pieces.ts';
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
      flex(150), right(90, 46, { bank: 14, tag: 'ost' }), straight(60), right(90, 46, { bank: 14 }),
      straight(22), left(24, 80), right(48, 70), left(24, 80), straight(22, { tag: 'bett' }),
      right(90, 42, { bank: 12 }), straight(10), right(90, 34, { bank: 10 }),
      straight(62, { rise: 10, tag: 'buecher' }), left(90, 34, { bank: 8 }), flex(20, { tag: 'bruecke' }), right(90, 34, { bank: 8 }),
      straight(66, { rise: -10, tag: 'buecher' }), left(90, 36, { bank: 12 }), straight(12), left(90, 46, { bank: 14 }),
      straight(70), loop(10, -19), straight(50), left(90, 46, { bank: 14 }), straight(42), left(90, 46, { bank: 14 }),
    ],
  },
  // Zimmer etwa 448 × 512 (7 × 8 m im Maßstab 1:64)
  wohnzimmer: {
    id: 'wohnzimmer', name: 'Wohnzimmer bei Nacht', origin: [-72, 0, 40], heading: 0, startAt: 26,
    pieces: [
      straight(104), loop(11, -20), flex(20), left(90, 44, { bank: 16 }),
      straight(118, { rise: 28, tag: 'sofa-auf' }), left(90, 46, { bank: 10, tag: 'sofa' }), straight(14, { tag: 'sofa' }),
      jump(34, 2.6, 17, 36, { tag: 'sprung' }), straight(64, { tag: 'tisch' }), left(45, 60, { bank: 8, tag: 'tisch' }), straight(104, { rise: -28, tag: 'tisch-ab' }), left(45, 60, { bank: 10 }),
      left(90, 34, { bank: 14 }),
      straight(20), left(50, 46, { bank: 8 }), straight(112, { rise: 26, tag: 'regal-auf' }), right(50, 50, { bank: 8, tag: 'regal' }), straight(24, { tag: 'regal' }),
      right(60, 46, { bank: 10, tag: 'regal' }), flex(20, { tag: 'bruecke' }), right(60, 46, { bank: 12 }), straight(112, { rise: -26 }), right(60, 46, { bank: 18 }),
      straight(64), loop(13, 21), straight(64), right(90, 46, { bank: 16 }), straight(40), right(90, 40, { bank: 18 }),
    ],
  },
  // Echte Größe am Meer. Osten = Klippe und Meer.
  kuestenring: {
    id: 'kuestenring', name: 'Küstenring', grip: 0.58, origin: [-120, 12, 0], heading: 0, startAt: 60,
    pieces: [
      straight(390, { tag: 'tribuene' }), right(60, 90, { bank: 30 }), straight(60), right(75, 60, { bank: 26 }), straight(50, { rise: 10, tag: 'klippe' }), left(40, 90, { bank: 10 }), right(85, 70, { bank: 28 }),
      flex(40, { tag: 'meer' }), right(90, 50, { bank: 34 }), straight(130, { rise: 8, tag: 'tunnel' }),
      straight(225, { tag: 'bruecke' }), loop(24, 26), flex(80), left(80, 70, { bank: 24 }), straight(60, { rise: -10 }), left(70, 50, { bank: 22 }), right(30, 80), straight(50), left(90, 85, { bank: 34 }), straight(80, { rise: -8 }), left(60, 52, { bank: 24 }),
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

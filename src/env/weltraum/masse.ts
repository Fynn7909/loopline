import type { V3 } from '../../fx/licht/typen.ts';

/** Feste Orte und Farben im All. Die Bahn liegt zwischen y = 40 und 70, einen Boden gibt es nicht. */
export const SONNE: V3 = [-0.5, 0.68, 0.54];
/** So tief fallen Autos beim Abflug. */
export const TIEFE = -260;
/** Ringplanet neben dem Looping. Der Ring kippt: im Norden läuft er unter dem Looping durch, im Süden hoch über der Startgeraden. */
export const SATURN = { x: 168, y: 56, z: -62, r: 33, innen: 42, aussen: 70, kipp: -0.4 };
/** Schwarzes Loch links vom Sprung, die Scheibe reicht unter die Lücke. */
export const LOCH = { x: 172, y: 50, z: -382, r: 25, innen: 33, aussen: 88, kipp: 0.36 };
export const STATION = { x: 105, y: 46, z: 43 };
/** Rad am Zielbogen: Die Bahn läuft durch die Nabe. */
export const RAD = { x: 10, y: 44.5, z: 0, r: 24 };
/** Mondbasis in der Südostschleife. `rand(w)` = halbe Breite der Insel in Richtung w. */
export const MOND = { x: 345, y: 33, z: 172, rand: (w: number): number => 44 + 16 * Math.sin(w) ** 2 };
export const PODIUM = { x: 347, z: 178, yaw: 0.98 };
/** Krater der Mondinsel: [x, z, Radius] von der Mitte aus. */
export const KRATER: [number, number, number][] = [[-27, -13, 7], [25, 31, 8.5], [-20, 33, 6], [30, -17, 6], [4, -36, 8], [-34, 10, 4], [-4, 47, 5], [20, -41, 4], [37, 8, 4]];
export const MUTTERSCHIFF = { x: -19, y: 34, z: 42 };

/** Gesichter im All: Ort, Radius, Farbe, Art (0 fröhlich, 1 Gasriese mit Streifen, 2 schläfrig, 3 staunend, 4 nur Krater), Blickpunkt. */
export const PLANETEN: { p: V3; r: number; f: number; art: number; auf: V3 }[] = [
  { p: [SATURN.x, SATURN.y, SATURN.z], r: SATURN.r, f: 0xffb03f, art: 1, auf: [40, 62, 10] },
  { p: [264, 2, -57], r: 35, f: 0x35d6c4, art: 0, auf: [330, 120, 10] },
  { p: [396, 68, -330], r: 42, f: 0xff6fae, art: 3, auf: [200, 60, -306] },
  { p: [-104, 60, -226], r: 42, f: 0x7cc4ff, art: 2, auf: [0, 48, -150] },
  { p: [86, 30, 204], r: 45, f: 0xff8a4a, art: 0, auf: [170, 46, 85] },
  { p: [412, 36, -128], r: 31, f: 0xb9f05a, art: 3, auf: [285, 58, -190] },
  { p: [590, 96, -10], r: 66, f: 0xff5f8f, art: 1, auf: [100, 50, 0] },
  { p: [-230, 66, 70], r: 58, f: 0xffd24a, art: 0, auf: [0, 46, 60] },
  { p: [128, 30, -226], r: 23, f: 0xc79bff, art: 2, auf: [60, 60, -308] },
  { p: [150, -130, 70], r: 62, f: 0x5f7bff, art: 4, auf: [150, 200, 100] },
  { p: [640, -60, 420], r: 100, f: 0x40c9e8, art: 2, auf: [300, 60, 150] },
  { p: [-420, -10, -420], r: 95, f: 0xff9a5c, art: 4, auf: [0, 50, 0] },
  { p: [300, 120, 640], r: 78, f: 0xd27bff, art: 1, auf: [288, 50, 100] },
  { p: [30, 190, -760], r: 70, f: 0x58e0b0, art: 4, auf: [0, 50, 0] },
];

export const F = {
  weiss: 0xfbf7ff, flieder: 0xcdb9ff, lila: 0x8a5cff, violett: 0x4a2bb0, nacht: 0x221a5e, blau: 0x3f7bff, tuerkis: 0x27e0e0, minze: 0x6cf5c4, gruen: 0x6fe04a, gelb: 0xffd23a, orange: 0xff8a32, rot: 0xff3f55, pink: 0xff4fa8, rosa: 0xffa6d8,
} as const;

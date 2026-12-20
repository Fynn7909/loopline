import type { V3 } from '../../fx/licht/typen.ts';

/** Feste Orte und Farben der Vulkaninsel. Höhe 0 = Fahrbahn am Start, festes Land liegt bei `GRUND`, der Meeresspiegel bei `MEER`. */
export const GRUND = -0.45, MEER = -4;
/** Tiefe Nachmittagssonne über dem Meer: von hinten links am Start, von vorn beim Sprung. */
export const SONNE: V3 = [-0.62, 0.56, -0.5];

/** Der Vulkan füllt die Aufwärtsspirale. Innen Kegel, dann das Sims mit der Straße (`innen`…`aussen`), außen der Hang. */
export const VULKAN = { x: 395, z: 287, hoch: 106, rand: 15, see: 12, innen: 51, aussen: 69, s0: 940, s1: 1222 } as const;
/** Lavaströme: Richtung in Grad, halbe Breite, Ende (Abstand von der Mitte). `kerbe`: fließt unter der Straße durch. */
export const STROEME = [
  { w: 226, b: 5.2, bis: 100, kerbe: true }, { w: 310, b: 4.6, bis: 92, kerbe: true }, { w: 163, b: 3.6, bis: 40, kerbe: false }, { w: 268, b: 3.2, bis: 35, kerbe: false }, { w: 12, b: 3, bis: 33, kerbe: false },
] as const;
/** Seitenkrater am Sprung: Fall, kurzer Fluss unter der Lücke hindurch, See. */
export const LAVA = { x: 249, y: -2.1, fall: { z: 379, hoch: 56, breit: 9.5 }, breit: 11.5, see: { z: 305, a: 35, b: 25 } } as const;
export const LAGUNE = { x: 238, z: 112, a: 62, b: 41 } as const;
/** Wasserfall am Ostufer der Lagune, stürzt nach Westen. */
export const FALL = { x: 303, z: 106, hoch: 45, breit: 11 } as const;
/** Wasserstrudel in der Abwärtsspirale. */
export const STRUDEL = { x: -9.8, z: -97, r: 33 } as const;
/** Becken unter dem Korkenzieher, zum Meer hin offen. `x` = innere und äußere Kanten. */
export const BECKEN = { x: [340, 345, 412.5, 417], innen: 10.8, aussen: 13.5, tief: MEER - 1.6 } as const;
/** Skelett um den Korkenzieher; dessen Achse liegt bei y = 7, z = 0. */
export const KNOCHEN = { x0: 342, x1: 417, y: 7, r: 15.6 } as const;
export const BRUECKE = { x: 137.2, y: 26, tuerme: [238, 112, -30, -128], z0: 270, z1: -146 } as const;
export const WRACK = { x: 214, z: -76, ry: 0.42 } as const;
export const RIESE = { x: 540, z: 236 } as const;
export const PODIUM = { x: 300, z: -78, yaw: Math.atan2(-0.96, -0.28) };
/** Küstenlinie im Uhrzeigersinn. Im Nordwesten fährt die Bahn über dem Meer. */
export const KUESTE: readonly (readonly [number, number])[] = [[-118, 70], [-84, 22], [-30, 17], [20, -15], [70, -20], [150, -25], [235, -25], [290, -24], [345, -26], [415, -27], [455, -42], [510, -56], [572, -28], [604, 50], [612, 140], [598, 240], [592, 340], [545, 420], [450, 452], [340, 470], [220, 466], [120, 432], [40, 388], [-30, 318], [-84, 230], [-116, 150]];

export const F = {
  basalt: 0x2c2a3e, basalt2: 0x3d3a52, fels: 0x6b4a63, felsDunkel: 0x432f4c, felsHell: 0x9c6a72, lava: 0xff6a12, lavaHell: 0xffd23c, lavaDunkel: 0xc9211c,
  sand: 0xffdf9c, sandHell: 0xfff0c4, gras: 0x35b558, wiese: 0x7bd65a, dschungel: 0x148a5a, blatt: 0x27b04f, limette: 0xa6e03e, tanne: 0x0f7a5e,
  tuerkis: 0x17c9c0, meer: 0x0c93b5, rot: 0xf0324a, koralle: 0xff5f6d, pink: 0xff4fa0, gelb: 0xffc928, orange: 0xff8a2b, lila: 0x8d4be0, blau: 0x2c7fe8,
  holz: 0xa5653a, holzDunkel: 0x6e3f2c, holzHell: 0xd59a58, bambus: 0xd8c24a, bambusGruen: 0x8cc63f, seil: 0xe9c98a, stroh: 0xe8b857, knochen: 0xfff0d2, creme: 0xfff4dc, stein: 0xb9b3a0,
} as const;
export const BUNT = [F.rot, F.gelb, F.blau, F.pink, F.limette, F.tuerkis] as const;

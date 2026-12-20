import type { V3 } from '../../fx/licht/typen.ts';

/** Feste Orte und Farben der Zuckerwelt. Höhe 0 = Fahrbahn am Start, der Boden liegt bei `GRUND`. */
export const GRUND = -0.45;
export const SONNE: V3 = [-0.52, 0.72, 0.46];
export const TORTE = { x: 387, z: -192.3 }, BECHER = { x: 87.5, z: 220.6 }, PODIUM = { x: 270, z: -78, yaw: Math.PI / 2 };
/** Schokolade: Fall, Fluss und See. `y` = Spiegel. Der Fluss läuft durch die Lücke des Sprungs. */
export const SCHOKO = { y: -2.6, fall: { x: 265, z: -372, hoch: 66, breit: 30 }, see: { x: 232, z: -160, a: 58, b: 46 }, lauf: [[265, -372], [257, -312], [253, -270], [242, -232], [232, -190]] as [number, number][], breit: 15 };
/** Regenbogenbrücke: gerade Strecke bei x = 135, Höhe 20. */
export const BOGEN = { x: 135, y: 20, z0: -246, z1: 174 };
/** Becken unter dem Korkenzieher: Dessen Außenkante taucht bis 2,9 unter die Fahrbahnhöhe. `x`/`z` = innere und äußere Kante. */
export const BECKEN = { x: [-31.5, -27, 37, 41.5], z: 340, innen: 10.8, aussen: 12.9, tief: 4.9, y: -4 };
export const DONUTS = [2596, 2686, 2766, 2842];

export const F = {
  rosa: 0xff7db4, pink: 0xff3d88, rot: 0xf52a48, himbeer: 0xd4145e, orange: 0xff8a2b, gelb: 0xffcf33, zitrone: 0xfff07a, minze: 0x7fe8bd, gruen: 0x3ecb62, tuerkis: 0x22c6cf, blau: 0x3f8cff, lila: 0x9a5cff, flieder: 0xd1a8ff,
  sahne: 0xfff4e6, weiss: 0xfffaf5, vanille: 0xffe6a8, keks: 0xf0b262, lebkuchen: 0xc06a2c, waffel: 0xf2ab4e, schoko: 0x6b3018, dunkel: 0x41190f, lakritz: 0x38234a,
} as const;
export const BUNT = [F.pink, F.orange, F.gelb, F.gruen, F.tuerkis, F.blau, F.lila] as const;

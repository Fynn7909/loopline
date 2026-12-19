/** Maße, die Umgebung und Licht gemeinsam brauchen. 1 Einheit ≈ 1,6 cm, x nach Osten, z nach Süden. */
type V3 = [number, number, number];
export const RAUM = { x0: -224, x1: 224, z0: -256, z1: 256, y0: -0.45, y1: 165 };
/** Großes Fenster in der Südwand, vier Flügel. */
export const FENSTER = { x: -5, b: 152, y0: 5, y1: 138 };
/** Richtung zum Mond. */
export const MOND: V3 = [0.2, 0.55, 0.81];
/** Bogenlampe: Lichtaustritt der Haube, Haubenradius, Standfuß. */
export const BOGEN = { kopf: [72, 112, -62] as V3, r: 17, fuss: [207, -96] as [number, number] };
/** Fernseher an der Westwand, Bildmitte und Größe. */
export const TV = { x: -219.6, y: 63, z: -62, b: 102, h: 58 };
/** Kaminöffnung in der Ostwand, hinter der Hochkurve. */
export const KAMIN = { x: 208, z: 54, b: 66, y0: 35, y1: 61 };
/** Kugellampe im Nordwesten, Tischlampe neben dem Sessel, kleine Lampe auf dem Sideboard (Mitte des Schirms). */
export const KUGEL: V3 = [-192, 82, -214], LESE: V3 = [-176, 50, 66], PILZ: V3 = [-7, 44, -164];
/** Kleine Pilzlampe auf dem Teppich: warmes Seitenlicht für das Siegerpodest. */
export const BODENLAMPE: V3 = [-46, 14, 96];
/** Wandleuchten über dem Sofa (Nordwand). */
export const WANDLEUCHTEN: V3[] = [[112, 80, -248], [204, 80, -248]];

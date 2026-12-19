/**
 * Kinderzimmer am Nachmittag. Das Licht selbst setzt src/fx, hier stehen nur die Maße dafür.
 * Das Fenster sitzt in der Westwand, die Sonne steht draußen im Westen: Der Lichtfleck fällt auf Teppich, Brücke und Startlinie
 * (etwa x -95 … 35, z -70 … 50). Wände und Decke werfen Schatten (mit echtem Fensterloch) – die Schattenkamera der Sonne muss
 * also bis hinter die Westwand (x < -190) reichen, dann entsteht der Fleck von selbst.
 */
export const KINDERZIMMER_LICHT = {
  fenster: { center: [-180, 97, 0] as [number, number, number], breite: 120, hoehe: 84, normale: [1, 0, 0] as [number, number, number] },
  /** Richtung ZUR Sonne (normiert). */
  sonne: [-0.834, 0.542, 0.104] as [number, number, number],
  lampen: [
    { pos: [20, 128, 40] as [number, number, number], farbe: 0xffd9a8 },     // Deckenlampe
    { pos: [-158, 78, -34] as [number, number, number], farbe: 0xffc98a },   // Schreibtischlampe
  ],
};

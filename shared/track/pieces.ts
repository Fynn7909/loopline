/** Streckenteile. Eine Strecke ist eine Liste davon, der Rest entsteht automatisch. */
export type Piece =
  /** Gerade. `flex`: Länge wird so berechnet, dass sich die Runde schließt (genau zwei pro Strecke). */
  | { t: 'straight'; len: number; rise?: number; flex?: boolean; tag?: string }
  /** Kurve, Winkel in Grad, positiv = rechts. `bank` in Grad. */
  | { t: 'curve'; angle: number; r: number; bank?: number; rise?: number; ease?: number; tag?: string }
  /** Looping. `shift` = seitlicher Versatz, positiv = rechts. */
  | { t: 'loop'; r: number; shift: number; /** Zusätzlicher Weg nach vorn: macht aus dem Looping einen Korkenzieher. */ vor?: number; tag?: string }
  /** Sprung: Rampe, Lücke, Landung. */
  | { t: 'jump'; up: number; height: number; gap: number; drop?: number; down: number; tag?: string };

export const straight = (len: number, o: { rise?: number; tag?: string } = {}): Piece => ({ t: 'straight', len, ...o });
export const flex = (min = 0, o: { rise?: number; tag?: string } = {}): Piece => ({ t: 'straight', len: min, flex: true, ...o });
export const right = (angle: number, r: number, o: { bank?: number; rise?: number; ease?: number; tag?: string } = {}): Piece => ({ t: 'curve', angle, r, ...o });
export const left = (angle: number, r: number, o: { bank?: number; rise?: number; ease?: number; tag?: string } = {}): Piece => ({ t: 'curve', angle: -angle, r, ...o });
export const loop = (r: number, shift: number, o: { vor?: number; tag?: string } = {}): Piece => ({ t: 'loop', r, shift, ...o });
export const jump = (up: number, height: number, gap: number, down: number, o: { drop?: number; tag?: string } = {}): Piece => ({ t: 'jump', up, height, gap, down, ...o });

/** Bodenwellen: `n` Hügel hintereinander, zusammen `len` lang. */
export const wellen = (len: number, hoehe: number, n: number, o: { tag?: string } = {}): Piece[] => Array.from({ length: n * 2 }, (_, i) => straight(len / n / 2, { rise: i % 2 ? -hoehe : hoehe, ...o }));
/** Korkenzieher: dreht sich beim Vorwärtsfahren einmal um sich selbst. */
export const korken = (r: number, vor: number, shift = 0, o: { tag?: string } = {}): Piece => loop(r, shift, { vor, ...o });

export interface TrackDef {
  id: string;
  name: string;
  /** Startpunkt der Zeichnung, Blickrichtung in Grad (0 = +x, 90 = +z). */
  origin: [number, number, number];
  heading: number;
  /** Abstand der Startlinie vom Anfang des ersten Teils. */
  startAt: number;
  /** Haftung im Vergleich zur Zimmerbahn, 1 = gleich. */
  grip?: number;
  pieces: Piece[];
  /** Nur Chaos-Strecken: Reihen mit Item-Kisten und Gefahren, jeweils als Anteil der Runde 0…1. */
  kisten?: number[];
  gefahren?: Gefahr[];
}
/** Etwas Festes trifft regelmäßig eine oder zwei Spuren. Läuft allein nach der Rennuhr, siehe gefahrAt in chaos.ts. */
export interface Gefahr { art: 'bonbon' | 'lava' | 'meteor'; at: number; /** Sekunden von Einschlag zu Einschlag. */ takt: number; versatz?: number; spuren?: 1 | 2 }

export const KIND = { road: 0, loop: 1, ramp: 2, gap: 3, landing: 4 } as const;

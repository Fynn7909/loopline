/** Streckenteile. Eine Strecke ist eine Liste davon, der Rest entsteht automatisch. */
export type Piece =
  /** Gerade. `flex`: Länge wird so berechnet, dass sich die Runde schließt (genau zwei pro Strecke). */
  | { t: 'straight'; len: number; rise?: number; flex?: boolean; tag?: string }
  /** Kurve, Winkel in Grad, positiv = rechts. `bank` in Grad. */
  | { t: 'curve'; angle: number; r: number; bank?: number; rise?: number; ease?: number; tag?: string }
  /** Looping. `shift` = seitlicher Versatz, positiv = rechts. */
  | { t: 'loop'; r: number; shift: number; tag?: string }
  /** Sprung: Rampe, Lücke, Landung. */
  | { t: 'jump'; up: number; height: number; gap: number; drop?: number; down: number; tag?: string };

export const straight = (len: number, o: { rise?: number; tag?: string } = {}): Piece => ({ t: 'straight', len, ...o });
export const flex = (min = 0, o: { rise?: number; tag?: string } = {}): Piece => ({ t: 'straight', len: min, flex: true, ...o });
export const right = (angle: number, r: number, o: { bank?: number; rise?: number; ease?: number; tag?: string } = {}): Piece => ({ t: 'curve', angle, r, ...o });
export const left = (angle: number, r: number, o: { bank?: number; rise?: number; ease?: number; tag?: string } = {}): Piece => ({ t: 'curve', angle: -angle, r, ...o });
export const loop = (r: number, shift: number, o: { tag?: string } = {}): Piece => ({ t: 'loop', r, shift, ...o });
export const jump = (up: number, height: number, gap: number, down: number, o: { drop?: number; tag?: string } = {}): Piece => ({ t: 'jump', up, height, gap, down, ...o });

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
}

export const KIND = { road: 0, loop: 1, ramp: 2, gap: 3, landing: 4 } as const;

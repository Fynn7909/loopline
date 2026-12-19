import type { Quality } from '../../contracts.ts';

export type V3 = [number, number, number];

/** Öffnung, durch die Sonne und Himmel in einen Raum fallen. Senkrechte Wand, `normale` zeigt in den Raum. */
export interface Fenster {
  mitte: V3; breite: number; hoehe: number; normale: V3;
  /** Scheiben nebeneinander und übereinander, Breite der Sprossen. */
  scheiben: [number, number]; sprosse: number;
}

/**
 * Alles, was eine Strecke über ihr Licht wissen muss. Eine neue Strecke braucht nur eine Datei mit so einem Objekt
 * in `strecken/`, benannt nach der Strecken-ID; sie wird von selbst gefunden.
 * Farben sind lineare RGB-Werte, Helligkeit darf über 1 liegen.
 */
export interface LichtPlan {
  /** Abgedeckter Bereich der großen Schattenkarte und des Raumlichts. */
  bereich: { min: V3; max: V3 };
  /**
   * Geschlossener Raum: lichte Innenmaße. Was außerhalb liegt (Wände, Decke, Fensterlaibung), wirft keinen Schatten,
   * weil das Fenster exakt gerechnet wird. `null` = im Freien.
   */
  raum: { min: V3; max: V3 } | null;
  hintergrund: V3;
  sonne: { richtung: V3; farbe: V3 };
  fenster: Fenster[];
  /** Weiches Himmelslicht, das vom Fenster her in den Raum fällt. */
  himmel: V3;
  /** Streulicht aus der Nähe von Sonnenflecken. */
  abglanz: V3;
  /** Kleine Lampen, ins Raumlicht eingerechnet. */
  lampen: { pos: V3; staerke: number }[]; lampenfarbe: V3;
  /** Umgebungslicht (Spiegelungen und Grundhelligkeit) und wie stark Nischen abdunkeln. */
  umgebung: { staerke: number; nischen: number; mitte: V3; waende: V3; boden: V3; decke: V3; draussen: V3; /** Echten Raum fotografieren statt nur der Ersatzkulisse. */ echt: boolean };
  bild: Bildlook;
  /** Sichtbare Luft in den Lichtstrahlen, 0 = klar. */
  dunst: number; staub: number;
  /**
   * Sonne/Mond ist hier Nebensache: nur die ruhende große Schattenkarte, keine nahe, die jedes Bild neu gezeichnet wird.
   * Auf „niedrig“ bekommt sie gar keinen Schatten, damit die Hauptlampe aus `extra` ihn haben kann.
   */
  ruhig?: boolean;
  /** Bewegte Lampen (flackernder Fernseher …): darf eigene Lichter in `gruppe` hängen. */
  extra?(gruppe: import('three').Group, quality: Quality): { update(dt: number, zeit: number): void; dispose(): void };
}

export interface Bildlook {
  belichtung: number;
  leuchten: number; schwelle: number;
  vignette: number;
  saettigung: number; kontrast: number;
  /** Farbstich in Schatten und Lichtern (um 1). */
  schatten: V3; lichter: V3;
}

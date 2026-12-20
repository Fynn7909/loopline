import { QUALITIES, type Quality } from './contracts.ts';

/** Erster Start: aus der gemessenen Bildzeit in „Mittel“ die passende Grafikstufe. Ultra bleibt eine bewusste Wahl. */
export function stufeAus(ms: number, touch: boolean): Quality { return ms > 15 ? 'niedrig' : ms < 5 && !touch ? 'hoch' : 'mittel'; }
export const eineTiefer = (q: Quality): Quality => QUALITIES[Math.max(0, QUALITIES.indexOf(q) - 1)];

const FENSTER = 1, LANGSAM = 1 / 52, GUT = 1 / 57, SCHRITT = 0.85, MIN = 0.6;
/**
 * Hält Rennen und Menüs flüssig: Bleiben die Bilder zu lange aus, sinkt die Auflösung passend zum Rückstand, und sie kommt zurück, sobald wieder
 * Luft ist. Bringt weniger Auflösung nichts (Prozessor am Limit oder Energiesparmodus mit 30 Bildern), bleibt das Bild scharf.
 */
export class Tempo {
  scale = 1;
  /** Selbst die kleinste Auflösung reicht nicht: nächstes Rennen eine Stufe tiefer. */
  zuSchwer = false;
  private t = 0; private n = 0; private schlecht = 0; private gut = 0; private vorher = 0; private umsonst = 0; private seitHoch = 99; private warte = 12; private ruhe = 2; private fest = false;

  start(): void { this.t = this.n = this.schlecht = this.gut = this.vorher = this.umsonst = 0; this.seitHoch = 99; this.warte = 12; this.ruhe = 2; this.fest = false; this.zuSchwer = false; }
  /** Einmal pro Bild. Liefert true, wenn sich `scale` geändert hat. */
  bild(dt: number): boolean {
    if (dt > 0.2) { this.t = this.n = 0; return false; } // Tab war weg oder etwas wurde geladen
    if (this.ruhe > 0) { this.ruhe -= dt; return false; }
    this.t += dt; this.n++; if (this.t < FENSTER) return false;
    const m = this.t / this.n; this.t = this.n = 0; this.seitHoch++;
    if (this.fest) return false;
    if (this.vorher) { if (m > this.vorher * 0.95 && m > LANGSAM) this.umsonst++; else this.umsonst = 0; this.vorher = 0; if (this.umsonst >= 2) { this.fest = true; this.zuSchwer = Math.abs(m - 1 / 30) > 0.0008; return this.setze(1); } }
    if (m > LANGSAM) {
      this.gut = 0; if (++this.schlecht < 2) return false; this.schlecht = 0;
      if (this.seitHoch < 6) this.warte *= 2;
      if (this.scale <= MIN) { this.zuSchwer = true; return false; }
      this.vorher = m; return this.setze(Math.max(MIN, this.scale * Math.min(SCHRITT, Math.sqrt(GUT / m))));
    }
    this.schlecht = 0;
    if (m < GUT && this.scale < 1 && ++this.gut >= this.warte) { this.gut = 0; this.seitHoch = 0; return this.setze(Math.min(1, this.scale / SCHRITT)); }
    return false;
  }
  private setze(s: number): boolean { if (s > 0.97) s = 1; if (s === this.scale) return false; this.scale = s; this.ruhe = 0.4; return true; }
}

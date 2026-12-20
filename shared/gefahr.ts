import { TICK_RATE, TRACK } from './config.ts';
import type { Gefahr } from './track/pieces.ts';

/** Halbe Länge der Trefferfläche entlang der Bahn. */
export const TREFFER = 3.6;
/** So lange vorher warnt der Schatten, so lange fällt der Brocken davon sichtbar, so lange liegt er auf der Bahn (Sekunden). */
export const WARNUNG = 1.8, FALL = 0.7, LIEGT = 1.1;
/** `u` läuft in jeder Phase von 0 bis 1. `spuren` ist eine Bitmaske, Bit 0 = Spur 0. */
export interface GefahrStand { phase: 'ruhe' | 'warnt' | 'liegt'; u: number; spuren: number; runde: number }

const misch = (a: number, b: number): number => { let h = Math.imul(a + 1, 0x9e3779b1) ^ Math.imul(b + 7, 0x85ebca6b); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); return (h ^ (h >>> 13)) >>> 0; };
/** Zustand einer Gefahr `uhr` Ticks nach Grün. Nur von der Uhr abhängig, darum überall gleich und ohne Netzverkehr. */
export function gefahrAt(g: Gefahr, nr: number, uhr: number): GefahrStand {
  const t = uhr / TICK_RATE + (g.versatz ?? 0), runde = Math.floor(t / g.takt), x = t - runde * g.takt, ab = g.takt - WARNUNG - LIEGT;
  const spur = misch(nr, runde) % TRACK.lanes, spuren = (1 << spur) | (g.spuren === 2 ? 1 << ((spur + 1) % TRACK.lanes) : 0);
  if (uhr < 0 || x < ab) return { phase: 'ruhe', u: uhr < 0 ? 0 : x / ab, spuren, runde };
  return x < ab + WARNUNG ? { phase: 'warnt', u: (x - ab) / WARNUNG, spuren, runde } : { phase: 'liegt', u: (x - ab - WARNUNG) / LIEGT, spuren, runde };
}

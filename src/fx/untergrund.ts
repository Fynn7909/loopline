import type { Environment } from '../contracts.ts';
import type { Track } from '../../shared/track/track.ts';
import { TRACK } from '../../shared/config.ts';

/** Kantenlänge der Suchfelder und Abstand der Stützpunkte (in Streckenpunkten). */
const FELD = 5, SCHRITT = 4;
let bahn: { t: Track; felder: Map<number, number[]> } | null = null;
const feld = (x: number, z: number) => Math.floor(x / FELD) * 65536 + Math.floor(z / FELD);

/** Merkt sich die Fahrbahn, damit Splitter und Funken auf ihr liegen bleiben; `floorAt` kennt nur Boden, Möbel und Teppich. */
export function bahnMerken(t: Track): void {
  if (bahn?.t === t) return; const felder = new Map<number, number[]>(), h = TRACK.halfWidth;
  for (let i = 0; i < t.n; i += SCHRITT) {
    if (t.up[i * 3 + 1] < 0.4) continue; const a = i * 3, schon = new Set<number>();
    for (let q = -h; q <= h; q += 2) { const k = feld(t.p[a] + t.rgt[a] * q, t.p[a + 2] + t.rgt[a + 2] * q); if (schon.has(k)) continue; schon.add(k); const l = felder.get(k); if (l) l.push(a); else felder.set(k, [a]); }
  }
  bahn = { t, felder };
}

/** Höhe der obersten Fläche unter (x, y, z), Fahrbahn eingeschlossen. Gleiche Regel wie `floorAt`: bis 0,8 über dem Punkt zählt noch. */
export function untergrund(env: Environment, x: number, z: number, y: number): number {
  let h = env.floorAt(x, z, y); if (!bahn) return h;
  const { p, rgt, tan } = bahn.t;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const l = bahn.felder.get(feld(x + i * FELD, z + j * FELD)); if (!l) continue;
    for (const a of l) {
      const dx = x - p[a], dz = z - p[a + 2], laengs = dx * tan[a] + dz * tan[a + 2]; if (Math.abs(laengs) > 1.3) continue;
      const quer = dx * rgt[a] + dz * rgt[a + 2]; if (Math.abs(quer) > TRACK.halfWidth) continue;
      const c = p[a + 1] + rgt[a + 1] * quer + tan[a + 1] * laengs; if (c > h && c <= y + 0.8) h = c;
    }
  }
  return h;
}

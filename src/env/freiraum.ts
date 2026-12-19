import type * as THREE from 'three';
import { Matrix4 } from 'three';
import type { Track } from '../../shared/track/track.ts';
import type { Teil } from './kit.ts';

/**
 * Prüft alle gebauten Teile gegen den Lichtraum der Bahn: 9 seitlich von der Mitte, 11 nach oben, dazu die Fahrbahn selbst.
 * Jedes Teil wird als gedrehter Quader geprüft (etwas strenger als die echte Form).
 */
export interface Treffer { name: string; s: number; seite: number; hoehe: number; anzahl: number }
export const LICHTRAUM = { seite: 9, hoch: 11 };

export function pruefeFreiraum(track: Track, teile: readonly Teil[], o = LICHTRAUM): Treffer[] {
  const Z = 12, grid = new Map<string, number[]>(), pts: number[] = [];
  const step = Math.max(1, Math.round(1.5 / track.ds));
  for (let i = 0; i < track.n; i += step) {
    const a = i * 3, { p, rgt, up } = track;
    for (let l = -o.seite; l <= o.seite + 1e-6; l += 1.5) for (let h = -0.4; h <= o.hoch; h += h < 1 ? 0.7 : 1.5) {
      if (h < 0 && Math.abs(l) > 7.5) continue;
      const x = p[a] + rgt[a] * l + up[a] * h, y = p[a + 1] + rgt[a + 1] * l + up[a + 1] * h, z = p[a + 2] + rgt[a + 2] * l + up[a + 2] * h;
      const k = `${Math.floor(x / Z)},${Math.floor(z / Z)}`; let g = grid.get(k); if (!g) grid.set(k, g = []); g.push(pts.length); pts.push(x, y, z, i * track.ds, l, h);
    }
  }
  const out = new Map<string, Treffer>(), inv = new Matrix4();
  for (const t of teile) {
    const w: THREE.Box3 = t.box.clone().applyMatrix4(t.m), { min, max } = t.box, e = inv.copy(t.m).invert().elements;
    for (let gx = Math.floor(w.min.x / Z); gx <= Math.floor(w.max.x / Z); gx++) for (let gz = Math.floor(w.min.z / Z); gz <= Math.floor(w.max.z / Z); gz++) {
      for (const q of grid.get(`${gx},${gz}`) ?? []) {
        const x = pts[q], y = pts[q + 1], z = pts[q + 2];
        if (y < w.min.y || y > w.max.y) continue;
        const lx = e[0] * x + e[4] * y + e[8] * z + e[12], ly = e[1] * x + e[5] * y + e[9] * z + e[13], lz = e[2] * x + e[6] * y + e[10] * z + e[14];
        if (lx < min.x || lx > max.x || ly < min.y || ly > max.y || lz < min.z || lz > max.z) continue;
        const h = out.get(t.name); if (h) h.anzahl++; else out.set(t.name, { name: t.name, s: Math.round(pts[q + 3]), seite: pts[q + 4], hoehe: pts[q + 5], anzahl: 1 });
      }
    }
  }
  return [...out.values()];
}

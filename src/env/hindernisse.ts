import { Matrix4 } from 'three';
import type { Teil } from './kit.ts';

/**
 * Feste Dinge, an denen ein fliegendes Auto abprallt. Jedes Teil zählt als gedrehter Quader, um `rand` vergrößert.
 * Flaches (unter 1,2 hoch) bleibt außen vor, darüber rollt das Auto. Rein fürs Bild, die Physik kennt nur die Bahn.
 */
export function hindernisse(teile: readonly Teil[], rand = 0.9): (x: number, y: number, z: number) => boolean {
  const Z = 16, felder = new Map<number, number[]>(), inv: Float64Array[] = [], lo: number[][] = [], hi: number[][] = [], m = new Matrix4();
  const key = (gx: number, gz: number) => (gx + 512) * 1024 + gz + 512;
  for (const t of teile) {
    const w = t.box.clone().applyMatrix4(t.m); if (w.max.y - w.min.y < 1.2) continue;
    const e = m.copy(t.m).invert().elements, n = inv.length; if (!e.every(Number.isFinite)) continue;
    // Rand in die Maße des Teils umrechnen, falls es vergrößert wurde
    const r = [0, 1, 2].map(a => rand * Math.hypot(e[a], e[a + 4], e[a + 8]));
    inv.push(Float64Array.from(e)); lo.push([t.box.min.x - r[0], t.box.min.y - r[1], t.box.min.z - r[2]]); hi.push([t.box.max.x + r[0], t.box.max.y + r[1], t.box.max.z + r[2]]);
    for (let gx = Math.floor((w.min.x - rand) / Z); gx <= Math.floor((w.max.x + rand) / Z); gx++) for (let gz = Math.floor((w.min.z - rand) / Z); gz <= Math.floor((w.max.z + rand) / Z); gz++) {
      const k = key(gx, gz), f = felder.get(k); if (f) f.push(n); else felder.set(k, [n]);
    }
  }
  return (x, y, z) => {
    const f = felder.get(key(Math.floor(x / Z), Math.floor(z / Z))); if (!f) return false;
    for (const i of f) {
      const e = inv[i], a = lo[i], b = hi[i], X = e[0] * x + e[4] * y + e[8] * z + e[12]; if (X < a[0] || X > b[0]) continue;
      const Y = e[1] * x + e[5] * y + e[9] * z + e[13]; if (Y < a[1] || Y > b[1]) continue;
      const W = e[2] * x + e[6] * y + e[10] * z + e[14]; if (W >= a[2] && W <= b[2]) return true;
    }
    return false;
  };
}

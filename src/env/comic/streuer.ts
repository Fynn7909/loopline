import * as THREE from 'three';
import type { Track } from '../../../shared/track/track.ts';
import type { Bau } from '../kit.ts';
import { zufall } from '../kit.ts';

/**
 * Vieles auf einmal hinstellen: `saeen` sucht freie Plätze neben der Bahn, `instanzen` macht daraus EIN Netz (ein Draw Call) und meldet
 * die Teile beim `Bau` an, damit Freiraumprüfung und Abpraller sie kennen.
 *   const frei = bahnAbstand(track);
 *   group.add(instanzen(bau, 'Lolli', form, stoff, saeen(track, frei, { zahl: 80, saat: 3, abstand: 16, luft: 9, gebiet: (x, z) => x > 0 }), { boden }));
 */
export interface Platz { x: number; z: number; y?: number; ry?: number; s?: number | [number, number, number]; farbe?: THREE.ColorRepresentation; rx?: number; rz?: number }

/** Waagerechter Abstand zur Bahnmitte, bis höchstens `weit`. Mit `y` zählen nur Bahnstücke, die weniger als `hoch` über oder unter dem Punkt liegen. */
export function bahnAbstand(track: Track, weit = 120): (x: number, z: number, y?: number, hoch?: number) => number {
  const Z = 30, f = new Map<number, number[]>(), key = (a: number, b: number) => (a + 512) * 1024 + b + 512, n = Math.max(1, Math.round(2.5 / track.ds)), { p } = track;
  for (let i = 0; i < track.n; i += n) { const k = key(Math.floor(p[i * 3] / Z), Math.floor(p[i * 3 + 2] / Z)), l = f.get(k); if (l) l.push(i * 3); else f.set(k, [i * 3]); }
  return (x, z, y, hoch = 14) => {
    const gx = Math.floor(x / Z), gz = Math.floor(z / Z), r = Math.ceil(weit / Z); let best = weit;
    for (let k = 0; k <= r && best > (k - 1) * Z; k++) for (let a = -k; a <= k; a++) for (let b = -k; b <= k; b++) { if (Math.max(Math.abs(a), Math.abs(b)) !== k) continue; for (const i of f.get(key(gx + a, gz + b)) ?? []) if (y === undefined || Math.abs(p[i + 1] - y) < hoch) best = Math.min(best, Math.hypot(p[i] - x, p[i + 2] - z)); }
    return best;
  };
}

export interface SaatOpt {
  zahl: number; saat: number; /** Mindestabstand zur Bahnmitte. */ abstand: number; bis?: number; /** Mindestabstand untereinander. */ luft: number;
  /** Erlaubte Fläche, auch als Wahrscheinlichkeit 0…1. */ gebiet?: (x: number, z: number) => boolean | number;
  bereich?: [number, number, number, number]; groesse?: [number, number]; farben?: THREE.ColorRepresentation[];
}
export function saeen(track: Track, frei: ReturnType<typeof bahnAbstand>, o: SaatOpt): Platz[] {
  const r = zufall(o.saat), b = o.bereich ?? grenzen(track, 90), out: Platz[] = [], [g0, g1] = o.groesse ?? [0.85, 1.2];
  for (let k = 0; k < o.zahl * 30 && out.length < o.zahl; k++) {
    const x = b[0] + r() * (b[2] - b[0]), z = b[1] + r() * (b[3] - b[1]), w = r(), s = g0 + (g1 - g0) * r() ** 1.5, ry = r() * Math.PI * 2, c = r(), e = o.gebiet ? +o.gebiet(x, z) : 1; if (w >= e) continue;
    const d = frei(x, z); if (d < o.abstand + (s - g0) * 2 || (o.bis !== undefined && d > o.bis) || out.some(q => Math.hypot(q.x - x, q.z - z) < o.luft)) continue;
    out.push({ x, z, ry, s, farbe: o.farben?.[Math.floor(c * o.farben.length)] });
  }
  return out;
}
/** x0, z0, x1, z1 der Bahn plus Rand. */
export function grenzen(track: Track, rand: number): [number, number, number, number] { const b: [number, number, number, number] = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < track.n; i += 4) { const x = track.p[i * 3], z = track.p[i * 3 + 2]; b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], z); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], z); } return [b[0] - rand, b[1] - rand, b[2] + rand, b[3] + rand]; }

const E = new THREE.Euler(0, 0, 0, 'YXZ'), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3();
export function instanzen(b: Bau, name: string, g: THREE.BufferGeometry, m: THREE.Material, orte: readonly Platz[], o: { boden?: (x: number, z: number) => number; schatten?: boolean; /** Beim Bau anmelden (Abpraller, Freiraum). */ fest?: boolean } = {}): THREE.InstancedMesh {
  const im = new THREE.InstancedMesh(g, m, orte.length), c = new THREE.Color(); if (!g.boundingBox) g.computeBoundingBox();
  orte.forEach((p, i) => {
    const s = p.s ?? 1, x = new THREE.Matrix4().compose(V.set(p.x, p.y ?? o.boden?.(p.x, p.z) ?? 0, p.z), Q.setFromEuler(E.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0)), typeof s === 'number' ? S.setScalar(s) : S.set(...s));
    im.setMatrixAt(i, x); if (p.farbe !== undefined) im.setColorAt(i, c.set(p.farbe)); if (o.fest !== false) b.teile.push({ name, box: g.boundingBox!, m: x });
  });
  im.name = name; im.castShadow = o.schatten !== false; im.receiveShadow = true; im.matrixAutoUpdate = false; im.computeBoundingSphere(); return im;
}

/** Plätze nach Größe im Bild trennen: [nah, fern]. `radius` = Radius des Teils bei s = 1, `grenze` = Radius durch Abstand zur Bahn, ab der ein Teil als nah zählt. */
export function nahFern(orte: readonly Platz[], frei: ReturnType<typeof bahnAbstand>, radius: number, grenze: number): [Platz[], Platz[]] {
  const nah: Platz[] = [], fern: Platz[] = []; for (const p of orte) { const s = p.s ?? 1, r = radius * (typeof s === 'number' ? s : Math.max(...s)); (r / Math.max(1, frei(p.x, p.z) - r) > grenze ? nah : fern).push(p); } return [nah, fern];
}
/**
 * Genauer aussortieren: Ein Netz mit vielen verstreuten Teilen wird nur gezeichnet, wenn wirklich eins davon im Blick (oder in der nahen Schattenkarte) liegt,
 * nicht schon, wenn die Hülle um alle hineinragt. Spart Draw Calls, vor allem im Schatten. Nach dem Befüllen einmal aufrufen; Teile dürfen nicht wandern.
 */
export function genauSehen<T extends THREE.Mesh>(m: T, spiel = 1.15): T {
  const g = m.geometry, p = g.attributes.position, l: THREE.Sphere[] = [], v = new THREE.Vector3();
  if (m instanceof THREE.InstancedMesh) { if (!g.boundingSphere) g.computeBoundingSphere(); for (let i = 0; i < m.count; i++) { const x = new THREE.Matrix4(); m.getMatrixAt(i, x); l.push(g.boundingSphere!.clone().applyMatrix4(x)); } }
  else { const ix = g.index!, n = Math.max(600, Math.ceil(ix.count / 150 / 3) * 3); for (let a = 0; a < ix.count; a += n) { const b = new THREE.Box3(), e = Math.min(ix.count, a + n); for (let i = a; i < e; i++) b.expandByPoint(v.fromBufferAttribute(p, ix.getX(i))); l.push(b.getBoundingSphere(new THREE.Sphere())); } }
  for (const k of l) k.radius = k.radius * spiel + 0.5; m.intersectsFrustum = f => l.some(k => f.intersectsSphere(k)); return m;
}

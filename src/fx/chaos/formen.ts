import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Gefahr } from '../../../shared/track/pieces.ts';

/** Wie der Comic-Stoff eine Fläche malt. */
export const ART = { ton: 0, rand: 1, glut: 2, lava: 3, meteor: 4, bonbon: 5, flamme: 6, bunt: 7, eigen: 8 } as const;
interface Teil { g: THREE.BufferGeometry; farbe: number; art?: number; /** Dicke der Umrisslinie, 0 = keine. */ rand?: number; /** Nur die Umrisslinie zeichnen. */ leer?: boolean }

/** Teile zu einem Netz verschmelzen. Die Umrisslinie steckt als umgestülpte zweite Hülle mit drin und kostet deshalb keinen eigenen Zeichenaufruf. */
function form(teile: Teil[]): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], far: number[] = [], art: number[] = [], c = new THREE.Color(), a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), key = (p: THREE.BufferAttribute, i: number) => `${Math.round(p.getX(i) * 500)},${Math.round(p.getY(i) * 500)},${Math.round(p.getZ(i) * 500)}`;
  for (const t of teile) {
    const g = t.g.index ? t.g.toNonIndexed() : t.g, p = g.attributes.position as THREE.BufferAttribute, n = g.attributes.normal as THREE.BufferAttribute, rand = t.rand ?? 1; c.set(t.farbe);
    if (!t.leer) for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); far.push(c.r, c.g, c.b); art.push(t.art ?? ART.ton, 0); }
    if (rand) {
      const glatt = new Map<string, THREE.Vector3>();
      for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); d.fromBufferAttribute(p, i + 2).sub(a); b.cross(d).normalize(); for (let k = 0; k < 3; k++) { const q = key(p, i + k), v = glatt.get(q); if (v) v.add(b); else glatt.set(q, b.clone()); } }
      for (let i = 0; i < p.count; i += 3) for (const k of [0, 2, 1]) { const v = glatt.get(key(p, i + k))!; a.copy(v).normalize(); pos.push(p.getX(i + k), p.getY(i + k), p.getZ(i + k)); nor.push(a.x, a.y, a.z); far.push(0, 0, 0); art.push(ART.rand, rand); }
    }
    g.dispose(); t.g.dispose();
  }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  o.setAttribute('aFarbe', new THREE.Float32BufferAttribute(far, 3)); o.setAttribute('aArt', new THREE.Float32BufferAttribute(art, 2)); return o;
}
const platte = (s: THREE.Shape, dick: number, fase = 0.04, kurven = 5) => { const g = new THREE.ExtrudeGeometry(s, { depth: dick - fase * 2, bevelThickness: fase, bevelSize: fase, bevelSegments: 1, curveSegments: kurven }); g.translate(0, 0, -dick / 2 + fase); return g; };
const zug = (l: [number, number][]) => new THREE.Shape(l.map(([x, y]) => new THREE.Vector2(x, y)));

/** Fragezeichen aus einem dicken Strich, oben rund, dazu der Punkt. */
function frage(): THREE.BufferGeometry[] {
  const mitte: [number, number][] = []; for (let i = 0; i <= 9; i++) { const w = Math.PI * (1.05 - i / 9 * 1.35); mitte.push([Math.cos(w) * 0.25, 0.2 + Math.sin(w) * 0.25]); }
  mitte.push([0.06, -0.06], [0, -0.16], [0, -0.26]); const B = 0.095, l: [number, number][] = [], r: [number, number][] = [];
  mitte.forEach(([x, y], i) => { const [ax, ay] = mitte[Math.max(0, i - 1)], [bx, by] = mitte[Math.min(mitte.length - 1, i + 1)], q = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / q * B, ny = (bx - ax) / q * B; l.push([x + nx, y + ny]); r.unshift([x - nx, y - ny]); });
  const p = new THREE.Shape(); p.absarc(0, -0.46, 0.115, 0, Math.PI * 2, false); return [zug([...l, ...r].reverse()), p].map(s => { const g = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false, curveSegments: 4 }); g.translate(0, 0, -0.06); return g; });
}
/** Überraschungskiste, 1,7 groß: bunter Körper, weiße gerundete Kanten, auf jeder Seite ein erhabenes Fragezeichen. */
export function kiste(): THREE.BufferGeometry {
  const K = 0.85, t: Teil[] = [{ g: new RoundedBoxGeometry(K * 2 - 0.1, K * 2 - 0.1, K * 2 - 0.1, 1, 0.16), farbe: 0xffffff, art: ART.bunt, rand: 0 }, { g: new RoundedBoxGeometry(K * 2, K * 2, K * 2, 2, 0.13), farbe: 0, leer: true }];
  // Zwölf Kantenleisten als ein Rahmen, acht runde Ecken
  for (const ax of [0, 1, 2]) for (const u of [-1, 1]) for (const v of [-1, 1]) { const g = new THREE.CapsuleGeometry(0.13, K * 2 - 0.26, 2, 5); if (ax === 0) g.rotateZ(Math.PI / 2); if (ax === 2) g.rotateX(Math.PI / 2); const q = [u * (K - 0.13), v * (K - 0.13)]; g.translate(ax === 0 ? 0 : q[0], ax === 1 ? 0 : ax === 0 ? q[0] : q[1], ax === 2 ? 0 : q[1]); t.push({ g, farbe: 0xfff6df, rand: 0 }); }
  for (let s = 0; s < 4; s++) for (const g of frage()) { g.scale(1.12, 1.12, 1); g.translate(0, 0.03, K - 0.01); g.rotateY(s * Math.PI / 2); t.push({ g, farbe: 0xffffff, rand: 0.8 }); }
  return form(t);
}
/** Dicke Comic-Rakete, Nase nach +X, 2,7 lang. */
export function rakete(): THREE.BufferGeometry {
  const drehe = (p: [number, number][], n = 14) => { const g = new THREE.LatheGeometry(p.map(([x, r]) => new THREE.Vector2(Math.max(r, 0.001), x)), n); g.rotateZ(-Math.PI / 2); return g; };
  const t: Teil[] = [
    { g: drehe([[-1.0, 0.3], [-0.95, 0.4], [-0.4, 0.56], [0.1, 0.58], [0.42, 0.52]]), farbe: 0xf4f7ff }, { g: drehe([[0.42, 0.53], [0.55, 0.53], [0.9, 0.4], [1.18, 0.2], [1.32, 0]]), farbe: 0xff2b3d },
    { g: drehe([[-0.5, 0.56], [-0.42, 0.62], [-0.28, 0.62], [-0.2, 0.585]]), farbe: 0xffc21a, rand: 0 }, { g: drehe([[-1.34, 0.4], [-1.3, 0.42], [-1.0, 0.27], [-1.02, 0.2], [-1.2, 0]]), farbe: 0x343a66 },
  ];
  for (let i = 0; i < 4; i++) { const f = new THREE.Shape(); f.moveTo(-0.35, 0.45); f.quadraticCurveTo(-0.75, 1.05, -1.4, 1.12); f.quadraticCurveTo(-1.28, 0.7, -1.05, 0.3); f.closePath(); const g = platte(f, 0.16, 0.04, 4); g.rotateX(Math.PI / 4 + i * Math.PI / 2); t.push({ g, farbe: 0xff2b3d }); }
  for (const s of [-1, 1]) { const g = new THREE.SphereGeometry(0.2, 8, 6); g.scale(1, 1, 0.5); g.translate(0.12, 0.12, s * 0.54); t.push({ g, farbe: 0x35c8ff, rand: 0.8 }); }
  return form(t);
}
/** Flamme entlang −X, Länge 1. Den heißen Kern malt der Stoff. */
export function flamme(): THREE.BufferGeometry {
  const p: THREE.Vector2[] = []; for (let i = 0; i <= 10; i++) { const u = i / 10; p.push(new THREE.Vector2(Math.max(0.002, 0.87 * Math.sqrt(u + 0.16) * Math.pow(1 - u, 0.8)), u)); }
  const g = new THREE.LatheGeometry(p, 12); g.rotateZ(Math.PI / 2); return form([{ g, farbe: 0xff5a00, art: ART.flamme, rand: 0 }]);
}
const rausch = (x: number, y: number, z: number) => Math.sin(x * 2.3 + 1.7) * Math.sin(y * 2.9 + 0.4) * Math.sin(z * 2.6 + 2.1);
/** Was auf die Bahn fällt. Halbe Länge um 1,4: Stößt ein Auto mit der Nase daran, ist seine Mitte genau 3,6 entfernt, also am Rand der Trefferfläche. */
export function brocken(art: Gefahr['art']): THREE.BufferGeometry {
  if (art === 'bonbon') {
    const t: Teil[] = [{ g: new THREE.SphereGeometry(1.28, 22, 14), farbe: 0xffffff, art: ART.bonbon }];
    for (const s of [-1, 1]) {
      const n = 14, g = new THREE.CylinderGeometry(1.08, 0.2, 0.85, n * 2, 2, true), p = g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 0.85 + 0.5, w = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + (Math.cos(w * n / 2) * 0.16) * y; p.setXYZ(i, p.getX(i) * k, p.getY(i) + Math.cos(w * n / 2) * 0.13 * y, p.getZ(i) * k); }
      g.computeVertexNormals(); const innen = g.toNonIndexed(), q = innen.attributes.position as THREE.BufferAttribute; for (let i = 0; i < q.count; i += 3) { const x = q.getX(i + 1), y = q.getY(i + 1), z = q.getZ(i + 1); q.setXYZ(i + 1, q.getX(i + 2), q.getY(i + 2), q.getZ(i + 2)); q.setXYZ(i + 2, x, y, z); } innen.computeVertexNormals();
      const k = new THREE.TorusGeometry(0.24, 0.11, 6, 12); k.rotateY(Math.PI / 2); k.translate(s * 1.3, 0, 0);
      for (const h of [g, innen]) { h.rotateZ(-s * Math.PI / 2); h.translate(s * 1.68, 0, 0); } t.push({ g, farbe: 0xff3f8e, rand: 1 }, { g: innen, farbe: 0xff8fbf, rand: 0 }, { g: k, farbe: 0xffe14d });
    }
    return form(t);
  }
  const g = new THREE.IcosahedronGeometry(1, 5), p = g.attributes.position as THREE.BufferAttribute, v = new THREE.Vector3(), L = art === 'lava', mulden = [[0.7, 0.5, 0.5, 0.5], [-0.8, 0.4, 0.3, 0.6], [0.1, 0.9, -0.5, 0.45], [-0.3, 0.3, -0.9, 0.5], [0.6, -0.2, -0.75, 0.4], [-0.2, 0.75, 0.65, 0.36]];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize(); let r = 1.36 + rausch(v.x * 1.4, v.y * 1.4, v.z * 1.4) * 0.3 + rausch(v.x * 3.4 + 2, v.y * 3.1, v.z * 3.3) * (L ? 0.2 : 0.08);
    if (!L) for (const [x, y, z, R] of mulden) { const d = Math.hypot(v.x - x / Math.hypot(x, y, z), v.y - y / Math.hypot(x, y, z), v.z - z / Math.hypot(x, y, z)) / R; if (d < 1.25) r += d < 1 ? -0.2 * (1 - d * d) : 0.07 * (1 - Math.abs(d - 1.1) / 0.15); }
    p.setXYZ(i, v.x * r * 1.06, v.y * r * 0.94, v.z * r);
  }
  if (L) g.computeVertexNormals(); else { const w = new Map<string, THREE.Vector3>(), key = (i: number) => `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`; g.computeVertexNormals(); const n = g.attributes.normal as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const k = key(i), q = w.get(k); v.fromBufferAttribute(n, i); if (q) q.add(v); else w.set(k, v.clone()); } for (let i = 0; i < p.count; i++) { v.copy(w.get(key(i))!).normalize(); n.setXYZ(i, v.x, v.y, v.z); } }
  return form([{ g, farbe: L ? 0x5a2a38 : 0x7d6bd0, art: L ? ART.lava : ART.meteor }]);
}
/** Warnschild: Dreieck mit Ausrufezeichen, schaut nach ±Z, 2,8 breit. */
export function schild(): THREE.BufferGeometry {
  const dreieck = (r: number, rund: number) => { const s = new THREE.Shape(), e = [0, 1, 2].map(i => { const w = Math.PI / 2 + i * Math.PI * 2 / 3; return new THREE.Vector2(Math.cos(w) * r, Math.sin(w) * r); }); e.forEach((p, i) => { const vor = e[(i + 2) % 3], nach = e[(i + 1) % 3], a = p.clone().lerp(vor, rund), b = p.clone().lerp(nach, rund); if (i) s.lineTo(a.x, a.y); else s.moveTo(a.x, a.y); s.quadraticCurveTo(p.x, p.y, b.x, b.y); }); s.closePath(); return s; };
  const ruf = new THREE.Shape(); ruf.moveTo(-0.2, 0.72); ruf.quadraticCurveTo(0, 0.86, 0.2, 0.72); ruf.lineTo(0.11, -0.12); ruf.lineTo(-0.11, -0.12); ruf.closePath(); const punkt = new THREE.Shape(); punkt.absarc(0, -0.42, 0.18, 0, Math.PI * 2, false);
  return form([{ g: platte(dreieck(1.72, 0.18), 0.22), farbe: 0xffffff, art: ART.glut, rand: 1.6 }, { g: platte(dreieck(1.5, 0.17), 0.3), farbe: 0x14101f, rand: 0 }, { g: platte(dreieck(1.26, 0.15), 0.38), farbe: 0xffc800, art: ART.glut, rand: 0 }, { g: platte(ruf, 0.5, 0.04, 3), farbe: 0x14101f, rand: 0 }, { g: platte(punkt, 0.5, 0.04, 4), farbe: 0x14101f, rand: 0 }]);
}
/** Gezackter Blitz, 1 hoch, Spitze bei y = 0. */
export const blitz = (): THREE.BufferGeometry => form([{ g: platte(zug([[0, 0], [0.2, 0.4], [0.06, 0.4], [0.26, 0.74], [0.1, 0.74], [0.28, 1], [-0.08, 1], [-0.2, 0.62], [-0.05, 0.62], [-0.18, 0.3], [-0.03, 0.3]]), 0.08, 0.012), farbe: 0xffe640, art: ART.glut, rand: 1 }]);
/** Kantiger Splitter. */
export const splitter = (): THREE.BufferGeometry => { const g = new THREE.IcosahedronGeometry(0.62, 0), p = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (p.getY(i) > 0 ? 0.75 : 1.1), p.getY(i) * 0.8, p.getZ(i) * (p.getX(i) > 0 ? 0.7 : 1)); g.computeVertexNormals(); return form([{ g, farbe: 0xffffff, art: ART.eigen }]); };
/** Feines Gitter für alles, was flach auf der Bahn liegt und sich mit ihr biegt. Kanten bei ±1. */
export const flach = (): THREE.BufferGeometry => { const g = new THREE.PlaneGeometry(2, 2, 14, 4); g.rotateX(-Math.PI / 2); return g; };
/** Vier Wände ohne Deckel, Grundfläche ±1, Höhe 1. */
export const saeule = (): THREE.BufferGeometry => { const p: number[] = [], i: number[] = [], e = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; e.forEach((a, k) => { const b = e[(k + 1) % 4], n = p.length / 3; p.push(a[0], 0, a[1], b[0], 0, b[1], b[0], 1, b[1], a[0], 1, a[1]); i.push(n, n + 1, n + 2, n, n + 2, n + 3); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(i); return g; };

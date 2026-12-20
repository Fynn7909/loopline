/** Die zehn Items als Spielzeugteile, jedes auf einer farbigen Kachel (2 × 2). Schauen nach +Z. */
import * as THREE from 'three';
import type { ItemId } from '../../shared/chaos.ts';
import * as K from './kit.ts';
const { C } = K;
type P = [number, number];
const HELLBLAU = '#8fd0ee', VIOLETT = '#6b4bb3', GUMMI = '#20232b';
const form = (p: P[], s = 1) => new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x * s, y * s)));
/** Ausgestanzte Form mit weicher Kante. */
const stanze = (s: THREE.Shape, d: number, farbe: string, x = 0, y = 0, z = 0, o: THREE.MeshPhysicalMaterialParameters = {}) => { const m = K.platte(0, 0, d, 0, K.plastik(farbe, o), s); m.position.set(x, y, z); return m; };
const netz = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; };
const kugel = (r: number, farbe: string, x: number, y: number, z: number, o: THREE.MeshPhysicalMaterialParameters = {}) => netz(new THREE.SphereGeometry(r, 24, 16), K.plastik(farbe, o), x, y, z);
const dreh = (p: P[], farbe: string, o: THREE.MeshPhysicalMaterialParameters = {}) => new THREE.Mesh(new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), 28), K.plastik(farbe, o));
const PFEIL: P[] = [[-0.27, -0.6], [0.27, -0.6], [0.27, 0], [0.62, 0], [0, 0.7], [-0.62, 0], [-0.27, 0]];
const turbopfeil = (s: number) => { const g = new THREE.Group(); g.add(stanze(form(PFEIL, s), 0.16 * s + 0.06, C.orange, 0, -0.22 * s, 0), stanze(form(PFEIL, s * 0.86), 0.34 * s, C.rot, 0, 0.16 * s, 0.1)); return g; };

const BAU: Record<ItemId, [kachel: string, f: (g: THREE.Group) => void]> = {
  turbo: [C.creme, g => g.add(turbopfeil(1.12))],
  // Je Schub ein Pfeil, verbrauchte verschwinden (siehe itemfach.ts).
  turbo3: [HELLBLAU, g => { for (const i of [0, 1, 2]) { const p = turbopfeil(0.62); p.position.set((i - 1) * 0.6, i === 1 ? 0.2 : -0.12, 0); p.name = 'schub'; g.add(p); } }],
  schubser: ['#f7b8c8', g => {
    const faust = new THREE.Group(), ball = kugel(0.46, C.rot, 0, 0, 0), daumen = kugel(0.2, C.rot, -0.08, 0.36, 0.22), bund = netz(new THREE.CylinderGeometry(0.31, 0.35, 0.26, 28), K.plastik(C.weiss), -0.46, 0, 0); ball.scale.set(1.05, 0.95, 0.85); daumen.scale.set(1.5, 0.9, 0.9); bund.rotation.z = Math.PI / 2; faust.add(ball, daumen, bund); faust.position.set(0.36, 0, 0.42); g.add(faust);
    for (let i = 0; i < 4; i++) { const r = netz(new THREE.TorusGeometry(0.24, 0.05, 10, 28), K.metall(), -0.78 + i * 0.16, 0, 0.42); r.rotation.y = Math.PI / 2 - 0.35; g.add(r); }
    g.rotation.z = 0.18;
  }],
  rakete: [C.blau, g => {
    const r = new THREE.Group(); r.add(dreh([[0, 0.5], [0.24, 0.4], [0.3, 0.1], [0.28, -0.3], [0.2, -0.5], [0, -0.5]], C.weiss), dreh([[0, 0.92], [0.1, 0.8], [0.2, 0.58], [0.25, 0.36], [0, 0.36]], C.rot));
    const fl: P[] = [[0.22, -0.02], [0.6, -0.42], [0.6, -0.66], [0.2, -0.46]]; for (const s of [-1, 1]) r.add(stanze(form(s > 0 ? fl : fl.map(([x, y]) => [-x, y] as P).reverse()), 0.1, C.rot, 0, 0, -0.05));
    const luke = kugel(0.13, HELLBLAU, 0, 0.1, 0.24, { roughness: 0.1 }); luke.scale.z = 0.6; const ring = netz(new THREE.TorusGeometry(0.14, 0.035, 10, 28), K.plastik(C.tinte), 0, 0.1, 0.28), f1 = netz(new THREE.ConeGeometry(0.2, 0.5, 20), K.plastik(C.orange), 0, -0.74, 0), f2 = netz(new THREE.ConeGeometry(0.11, 0.3, 16), K.plastik(C.gelb), 0, -0.65, 0.12); f1.rotation.z = f2.rotation.z = Math.PI; r.add(luke, ring, f1, f2);
    r.rotation.z = -0.7; r.position.set(-0.04, -0.02, 0.4); g.add(r);
  }],
  oel: [C.papier, g => {
    const s = new THREE.Shape(); for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2, r = 0.72 + 0.08 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 5); s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r * 0.5); }
    const schwarz = { roughness: 0.06, clearcoat: 1 }, t = dreh([[0, 0.5], [0.05, 0.36], [0.17, 0.12], [0.24, -0.06], [0.2, -0.22], [0.1, -0.3], [0, -0.32]], '#0b0c12', schwarz); t.position.set(0.04, 0.36, 0.3); g.add(stanze(s, 0.2, '#0b0c12', 0, -0.38, 0, schwarz), t, kugel(0.1, '#0b0c12', 0.62, 0.02, 0.1, schwarz), kugel(0.07, '#0b0c12', -0.56, 0.12, 0.08, schwarz));
  }],
  schild: [C.gruen, g => {
    const s = (k: number) => { const q = new THREE.Shape(); q.moveTo(0, 0.78 * k); q.quadraticCurveTo(0.3 * k, 0.6 * k, 0.62 * k, 0.6 * k); q.lineTo(0.62 * k, 0.05 * k); q.bezierCurveTo(0.6 * k, -0.4 * k, 0.3 * k, -0.66 * k, 0, -0.82 * k); q.bezierCurveTo(-0.3 * k, -0.66 * k, -0.6 * k, -0.4 * k, -0.62 * k, 0.05 * k); q.lineTo(-0.62 * k, 0.6 * k); q.quadraticCurveTo(-0.3 * k, 0.6 * k, 0, 0.78 * k); return q; };
    g.add(stanze(s(1), 0.26, C.weiss), stanze(s(0.74), 0.16, C.blau, 0, 0, 0.18), stanze(K.zackenform(0.3, 5, 0.45), 0.14, C.gelb, 0, 0.04, 0.3));
  }],
  magnet: [C.papier, g => {
    const s = new THREE.Shape(); s.moveTo(-0.66, 0.36); s.lineTo(-0.66, -0.06); s.absarc(0, -0.06, 0.66, Math.PI, Math.PI * 2, false); s.lineTo(0.66, 0.36); s.lineTo(0.28, 0.36); s.lineTo(0.28, -0.06); s.absarc(0, -0.06, 0.28, 0, Math.PI, true); s.lineTo(-0.28, 0.36);
    const m = new THREE.Group(); m.add(stanze(s, 0.36, C.rot)); for (const x of [-0.47, 0.47]) { const p = K.platte(0.42, 0.32, 0.38, 0.05, K.metall()); p.position.set(x, 0.54, 0); m.add(p); } m.rotation.z = -0.35; m.position.y = -0.06; g.add(m);
  }],
  blitz: [C.tinte, g => { const b: P[] = [[0.22, 0.86], [-0.5, -0.1], [-0.05, -0.1], [-0.24, -0.86], [0.5, 0.16], [0.06, 0.16]]; g.add(stanze(form(b.slice().reverse(), 1.04), 0.36, C.gelb)); }],
  geist: [VIOLETT, g => {
    const s = new THREE.Shape(); s.moveTo(-0.56, -0.72); s.lineTo(-0.56, 0.18); s.absarc(0, 0.18, 0.56, Math.PI, 0, true); s.lineTo(0.56, -0.72); s.lineTo(0.28, -0.48); s.lineTo(0, -0.72); s.lineTo(-0.28, -0.48); s.closePath(); g.add(stanze(s, 0.34, C.weiss));
    for (const x of [-0.2, 0.2]) { const a = kugel(0.11, C.tinte, x, 0.2, 0.34); a.scale.set(1, 1.45, 0.5); g.add(a); } const m = kugel(0.1, C.tinte, 0, -0.12, 0.34); m.scale.set(1.1, 0.8, 0.5); g.add(m);
  }],
  haftung: [C.orange, g => {
    const nabe = netz(new THREE.CylinderGeometry(0.46, 0.46, 0.3, 32), K.plastik(C.weiss), 0, 0, 0.26); nabe.rotation.x = Math.PI / 2; g.add(stanze(K.zackenform(0.82, 20, 0.9), 0.38, GUMMI, 0, 0, 0, { roughness: 0.65, clearcoat: 0.1 }), nabe, stanze(K.zackenform(0.36, 5, 0.42), 0.1, C.rot, 0, 0, 0.38));
  }],
};
export function symbol(id: ItemId): THREE.Group {
  const [farbe, bau] = BAU[id], o = new THREE.Group(), g = new THREE.Group(); o.add(K.platte(2, 2, 0.14, 0.2, K.plastik(farbe)), g); bau(g); g.position.z = 0.14; return o;
}

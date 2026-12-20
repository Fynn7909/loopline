import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { zufall } from '../kit.ts';

/**
 * Runde Comic-Formen, die der Baukasten (src/env/kit.ts: rbox, dreh, platte, schlauch, stab) nicht hat.
 * Alle stehen auf y = 0, wenn nichts anderes dabeisteht, und haben uv (passen also in denselben `Bau`).
 */
type P2 = [number, number];

/** Glatte Kurve durch [Radius, Höhe]-Punkte, `n` Punkte je Stück. */
export function weich(p: P2[], n = 4): P2[] { return new THREE.SplineCurve(p.map(a => new THREE.Vector2(...a))).getPoints((p.length - 1) * n).map(v => [Math.max(0, v.x), v.y]); }

/**
 * Drehkörper mit Lappen und Drall: Sahnetupfer, Baiser, Softeis, Kakteen, Felsnadeln.
 * `lappen` Rippen rundherum, `tiefe` 0…1, `drall` Umdrehungen von unten bis oben, `neigung` biegt die Spitze zur Seite.
 * `windungen`: gespritzter Strang, der sich wie Softeis so oft nach oben wickelt (dann glattes Profil nehmen und genug Höhenpunkte).
 */
export function wirbel(profil: P2[], seg: number, o: { lappen?: number; tiefe?: number; drall?: number; neigung?: number; windungen?: number; wulst?: number } = {}): THREE.BufferGeometry {
  const { lappen = 6, tiefe = 0.18, drall = 0.4, neigung = 0, windungen = 0, wulst = 0.16 } = o, g = new THREE.LatheGeometry(profil.map(a => new THREE.Vector2(...a)), seg), p = g.attributes.position; let h = 0; for (const a of profil) h = Math.max(h, a[1]);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z), t = y / h, a = Math.atan2(z, x) + drall * Math.PI * 2 * t, k = 1 + tiefe * (Math.abs(Math.cos(a * lappen / 2)) - 0.6) * Math.min(1, r * 4 / h + 0.2); const w = Math.atan2(z, x), q = ((t * windungen - w / Math.PI / 2) % 1 + 1) % 1, f = windungen ? k * (1 - wulst + wulst * 2.1 * Math.sqrt(Math.max(0, 1 - (2 * q - 1) ** 2)) * Math.min(1, (1 - t) * 5)) : k; p.setXYZ(i, Math.cos(w) * r * f + neigung * t * t * h, y, Math.sin(w) * r * f); }
  naht(g, seg); return g;
}
/** Normalen neu rechnen und an der Naht des Drehkörpers angleichen. */
function naht(g: THREE.BufferGeometry, seg: number): void {
  g.computeVertexNormals(); const n = g.attributes.normal, w = n.count / (seg + 1), v = new THREE.Vector3();
  for (let j = 0; j < w; j++) { const a = j, b = seg * w + j; v.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); if (!(v.lengthSq() > 0.5)) v.set(0, 1, 0); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); }
}

/** Guss mit herablaufenden Nasen: liegt auf einer runden Platte vom Radius `r`, Oberkante y = 0, Nasen bis −`lang`. Auch für Lava, Schnee, Schleim. */
export function guss(r: number, lang: number, nasen: number, seg: number, saat = 1, dick = 0.9): THREE.BufferGeometry {
  const z = zufall(saat), l = Array.from({ length: nasen }, () => 0.3 + 0.7 * z()), pr = [[0, 0.35], [0.5, 0.42], [0.86, 0.3], [0.97, 0], [1, -0.12], [1, -0.4], [1, -0.7], [0.995, -0.92], [0.96, -1]] as P2[];
  const g = new THREE.LatheGeometry(pr.map(a => new THREE.Vector2(...a)).reverse(), seg), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), q = p.getZ(i), d = Math.hypot(x, q), a = (Math.atan2(q, x) / Math.PI / 2 + 1) % 1 * nasen, k = Math.floor(a), f = a - k, n = 0.5 - 0.5 * Math.cos(f * Math.PI * 2), tropf = 0.18 + l[k % nasen] * Math.pow(n, 0.8) * 0.82;
    // Nasen werden unten dicker, dazwischen liegt der Guss flach an.
    const s = d > 1e-4 ? (d * r + (y < 0 ? dick * (0.35 + 0.65 * n) : dick * 0.35 * d)) / d : 0; p.setXYZ(i, x * s, y < 0 ? y * lang * tropf : y * dick * 2.4, q * s);
  }
  naht(g, seg); return g;
}

/** Bauschige Wolke aus Kugeln mit flachem Bauch, etwa 2 × 1 × 1 groß, Mitte unten im Ursprung. Auch für Rauch und Büsche. */
export function wolke(saat: number, baelle = 7, fein = 2): THREE.BufferGeometry {
  const z = zufall(saat), l: THREE.BufferGeometry[] = [];
  for (let i = 0; i < baelle; i++) { const t = baelle > 1 ? i / (baelle - 1) * 2 - 1 : 0, r = (0.34 + 0.13 * z()) * (1.16 - 0.5 * Math.abs(t)), g = new THREE.SphereGeometry(r, Math.round(5 + fein * 3), Math.round(4 + fein * 2)); g.translate(t * 0.74, r * 0.55 + (1 - t * t) * (i % 2 ? 0.34 : 0.06), (i % 2 ? -0.12 : 0.14) + (z() - 0.5) * 0.3); l.push(g); }
  const g = mergeGeometries(l)!, p = g.attributes.position, n = g.attributes.normal; l.forEach(x => x.dispose());
  for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) { p.setY(i, p.getY(i) * 0.18); n.setXYZ(i, n.getX(i) * 0.4, -0.9, n.getZ(i) * 0.4); } g.normalizeNormals(); return g;
}

/** Mehrere Formen mit je einer Farbe zu einer zusammenfassen (Eckpunktfarben), damit sie als Instanzen in einem Aufruf gezeichnet werden. Wirft die Teile weg. */
export function fuege(teile: { g: THREE.BufferGeometry; farbe?: THREE.ColorRepresentation; m?: THREE.Matrix4 }[]): THREE.BufferGeometry {
  const c = new THREE.Color(), l = teile.map(({ g, farbe = 0xffffff, m }) => {
    const q = g.index ? g.toNonIndexed() : g.clone(); g.dispose(); if (m) q.applyMatrix4(m); for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) q.deleteAttribute(k);
    const n = q.attributes.position.count, alt = q.attributes.color, a = new Float32Array(n * 3); c.set(farbe); for (let i = 0; i < n; i++) { a[i * 3] = c.r * (alt ? alt.getX(i) : 1); a[i * 3 + 1] = c.g * (alt ? alt.getY(i) : 1); a[i * 3 + 2] = c.b * (alt ? alt.getZ(i) : 1); }
    q.setAttribute('color', new THREE.BufferAttribute(a, 3)); return q;
  });
  const g = mergeGeometries(l)!; l.forEach(x => x.dispose()); g.computeBoundingBox(); return g;
}
/** Form durch eine Funktion verbiegen; danach stimmen die Normalen wieder. */
export function biege(g: THREE.BufferGeometry, f: (v: THREE.Vector3) => void): THREE.BufferGeometry { const p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); f(v); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); g.boundingBox = null; g.boundingSphere = null; return g; }

/**
 * Haufen aus verformten Kugeln (Wolken, Figuren): `m` macht aus der Einheitskugel das Teil, `seg` Ecken rundherum.
 * Dreiecke, die ganz in einer anderen Kugel stecken, fallen weg; dafür können die sichtbaren Umrisse rund sein.
 */
export function kugelhaufen(l: { m: THREE.Matrix4; seg: number; farbe?: THREE.ColorRepresentation }[]): THREE.BufferGeometry {
  const inv = l.map(k => k.m.clone().invert()), v = new THREE.Vector3();
  return fuege(l.map((k, i) => {
    const g = new THREE.SphereGeometry(1, k.seg, Math.max(3, Math.round(k.seg * 0.6))), p = g.attributes.position, ix = g.index!, neu: number[] = [];
    const drin = Array.from({ length: p.count }, (_, e) => inv.map((q, j) => j !== i && v.fromBufferAttribute(p, e).applyMatrix4(k.m).applyMatrix4(q).length() < 0.97));
    for (let t = 0; t < ix.count; t += 3) { const [a, b, c] = [ix.getX(t), ix.getX(t + 1), ix.getX(t + 2)]; if (!drin[a].some((x, j) => x && drin[b][j] && drin[c][j])) neu.push(a, b, c); }
    g.setIndex(neu); return { g, farbe: k.farbe, m: k.m };
  }));
}
/** Wie `wolke`, aber mit glatten Umrissen aus der Nähe (`seg` Ecken je Kugel). Hat Eckpunktfarben. */
export function wolkeGlatt(saat: number, baelle: number, seg: number): THREE.BufferGeometry {
  const z = zufall(saat), g = kugelhaufen(Array.from({ length: baelle }, (_, i) => { const t = baelle > 1 ? i / (baelle - 1) * 2 - 1 : 0, r = (0.34 + 0.13 * z()) * (1.16 - 0.5 * Math.abs(t)); return { seg, m: new THREE.Matrix4().makeScale(r, r, r).setPosition(t * 0.74, r * 0.55 + (1 - t * t) * (i % 2 ? 0.34 : 0.06), (i % 2 ? -0.12 : 0.14) + (z() - 0.5) * 0.3) }; })), p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) { p.setY(i, p.getY(i) * 0.18); n.setXYZ(i, n.getX(i) * 0.4, -0.9, n.getZ(i) * 0.4); } g.normalizeNormals(); g.computeBoundingBox(); return g;
}

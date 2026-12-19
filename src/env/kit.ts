import * as THREE from 'three';
import type { Quality } from '../contracts.ts';

/**
 * Baukasten für Innenräume: sammelt viele kleine Teile, färbt sie über Eckpunktfarben ein und
 * fasst sie je Material und Raumviertel zu wenigen Netzen zusammen.
 */
export type Stufe = 0 | 1 | 2;
export const stufeVon = (q: Quality): Stufe => (q === 'niedrig' ? 0 : q === 'mittel' ? 1 : 2);

/** Einfarbige Oberflächen teilen sich ein Material; Rauheit und Metall stecken in den Eckpunkten. */
export const FINISH = {
  lack: [0.4, 0], plastik: [0.26, 0], matt: [0.72, 0], papier: [0.92, 0], metall: [0.3, 1], gummi: [0.85, 0],
} as const;
export type Finish = keyof typeof FINISH;
export type Tex = 'holz' | 'stoff' | 'buch' | 'bild' | 'glas' | 'leucht' | 'wand' | 'bett' | 'vorhang';
export type Mat = Finish | Tex;
export type Mats = Record<'farbe' | Tex, THREE.Material>;

export const T = (x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s: number | [number, number, number] = 1): THREE.Matrix4 => {
  const v = typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s);
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), v);
};
export const zufall = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

export type Rect = [number, number, number, number]; // u0, v0, u1, v1
/** Ausschnitt aus einem 2048er-Bild, Pixel von links oben. */
export const px = (x: number, y: number, w: number, h: number): Rect => [x / 2048, 1 - (y + h) / 2048, (x + w) / 2048, 1 - y / 2048];
export type Seiten = Partial<Record<'px' | 'nx' | 'py' | 'ny' | 'pz' | 'nz' | 'rest', Rect>>;

/** Quader mit runden Kanten (`s` Unterteilungen je Ecke, 0 = einfache Kanten für Kleinteile auf niedrig). UV in Einheiten, u entlang der längeren Seite (Maserung); mit `seiten` aus einem Bildatlas. */
export function rbox(w: number, h: number, d: number, r: number, s: number, seiten?: Seiten): THREE.BufferGeometry {
  const H = [w / 2, h / 2, d / 2]; r = Math.min(r, H[0] * 0.98, H[1] * 0.98, H[2] * 0.98);
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  const list = (a: number) => { if (!s) return [-a, a]; const o: number[] = []; for (let k = 0; k <= s; k++) o.push(-(a - r) - r * Math.tan(Math.PI / 4 * (1 - k / s))); for (let k = 0; k <= s; k++) o.push(a - r + r * Math.tan(Math.PI / 4 * k / s)); return o; };
  const L = H.map(list), F: [keyof Seiten, number, number, number, number][] = [['px', 0, 2, 1, 1], ['nx', 0, 2, 1, -1], ['py', 1, 0, 2, 1], ['ny', 1, 0, 2, -1], ['pz', 2, 0, 1, 1], ['nz', 2, 0, 1, -1]];
  const p = [0, 0, 0], n = [0, 0, 0];
  for (const [name, ax, ua, va, sg] of F) {
    const base = pos.length / 3, A = L[ua], B = L[va], rect = seiten && (seiten[name] ?? seiten.rest);
    // Blickrichtung von außen: u läuft nach rechts, v nach oben.
    const us = name === 'px' || name === 'nz' ? -1 : 1, vs = name === 'py' ? -1 : 1;
    for (const b of B) for (const a of A) {
      p[ax] = sg * H[ax]; p[ua] = a; p[va] = b; let l = 0; if (!s) { pos.push(...p); nor.push(ax === 0 ? sg : 0, ax === 1 ? sg : 0, ax === 2 ? sg : 0); }
      else { for (let i = 0; i < 3; i++) { const c = Math.max(-H[i] + r, Math.min(H[i] - r, p[i])); n[i] = p[i] - c; l += n[i] * n[i]; p[i] = c; }
      l = Math.sqrt(l) || 1; pos.push(p[0] + n[0] / l * r, p[1] + n[1] / l * r, p[2] + n[2] / l * r); nor.push(n[0] / l, n[1] / l, n[2] / l); }
      if (rect) uv.push(rect[0] + (us * a / H[ua] * 0.5 + 0.5) * (rect[2] - rect[0]), rect[1] + (vs * b / H[va] * 0.5 + 0.5) * (rect[3] - rect[1]));
      else if (H[ua] >= H[va]) uv.push(a / 64, b / 32); else uv.push(b / 64, a / 32);
    }
    const W = A.length, flip = (sg > 0) !== (ax === 2);
    for (let j = 0; j < B.length - 1; j++) for (let i = 0; i < W - 1; i++) { const a = base + j * W + i, b = a + 1, c = a + W, e = c + 1; if (flip) idx.push(a, c, b, b, c, e); else idx.push(a, b, c, b, e, c); }
  }
  return geo(pos, nor, uv, idx);
}
/** Quader mit einer einzigen, weich schattierten Fase (44 Dreiecke): wirkt bei kleinen Radien wie `rbox`, kostet weniger als die Hälfte. */
export function fbox(w: number, h: number, d: number, r: number, seiten?: Seiten): THREE.BufferGeometry {
  const H = [w / 2, h / 2, d / 2]; r = Math.min(r, H[0] * 0.98, H[1] * 0.98, H[2] * 0.98) * 0.8;
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [], NAMEN = [['px', 'nx'], ['py', 'ny'], ['pz', 'nz']] as const;
  // Ecke der Fläche `ax` in Richtung der Vorzeichen `v`; die Bildkoordinate läuft um `raus` über die Fase weiter.
  const ecke = (ax: number, v: number[], nax = ax): number => {
    const p = H.map((a, i) => v[i] * (i === nax ? a : a - r)), [ua, va] = ax === 0 ? [2, 1] : ax === 1 ? [0, 2] : [0, 1], name = NAMEN[ax][v[ax] > 0 ? 0 : 1], rect = seiten && (seiten[name] ?? seiten.rest), a = p[ua], b = p[va];
    pos.push(...p); for (let i = 0; i < 3; i++) nor.push(i === nax ? v[i] : 0);
    if (rect) uv.push(rect[0] + ((name === 'px' || name === 'nz' ? -1 : 1) * a / H[ua] * 0.5 + 0.5) * (rect[2] - rect[0]), rect[1] + ((name === 'py' ? -1 : 1) * b / H[va] * 0.5 + 0.5) * (rect[3] - rect[1]));
    else if (H[ua] >= H[va]) uv.push(a / 64, b / 32); else uv.push(b / 64, a / 32);
    return pos.length / 3 - 1;
  };
  const tri = (a: number, b: number, c: number, v: number[]) => { const [A, B, C] = [a, b, c].map(i => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]), x = B.map((q, i) => q - A[i]), y = C.map((q, i) => q - A[i]), s = (x[1] * y[2] - x[2] * y[1]) * v[0] + (x[2] * y[0] - x[0] * y[2]) * v[1] + (x[0] * y[1] - x[1] * y[0]) * v[2]; if (s > 0) idx.push(a, b, c); else idx.push(a, c, b); };
  const E = [[-1, -1], [1, -1], [1, 1], [-1, 1]], vz = (ax: number, sg: number, a: number, b: number) => { const v = [0, 0, 0]; v[ax] = sg; v[(ax + 1) % 3] = a; v[(ax + 2) % 3] = b; return v; };
  for (let ax = 0; ax < 3; ax++) for (const sg of [1, -1]) { const q = E.map(([a, b]) => ecke(ax, vz(ax, sg, a, b))), n = vz(ax, sg, 0, 0); tri(q[0], q[1], q[2], n); tri(q[0], q[2], q[3], n); }
  for (let k = 0; k < 3; k++) for (const [a, b] of E) { const i = (k + 1) % 3, j = (k + 2) % 3, L = H[i] >= H[j] ? i : j, q = [-1, 1].flatMap(c => { const v = vz(k, c, a, b); return [ecke(L, v, i), ecke(L, v, j)]; }), n = vz(k, 0, a, b); tri(q[0], q[1], q[2], n); tri(q[1], q[3], q[2], n); }
  for (const a of [-1, 1]) for (const [b, c] of E) { const v = [a, b, c]; tri(ecke(0, v, 0), ecke(0, v, 1), ecke(0, v, 2), v); }
  return geo(pos, nor, uv, idx);
}
export function geo(pos: number[], nor: number[] | null, uv: number[] | null, idx: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); else g.computeVertexNormals();
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv ?? new Array(pos.length / 3 * 2).fill(0), 2)); return g;
}
/** Drehkörper aus [Radius, Höhe]-Punkten; scharfe Ecken werden leicht gerundet. */
export function dreh(profil: [number, number][], seg: number, rund = 0.12, stufen: readonly number[] = [0, 0.5, 1]): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  profil.forEach(([r, y], i) => {
    const a = profil[i - 1], b = profil[i + 1];
    if (!a || !b) { pts.push(new THREE.Vector2(r, y)); return; }
    const da = Math.hypot(a[0] - r, a[1] - y), db = Math.hypot(b[0] - r, b[1] - y), k = Math.min(rund, da * 0.45, db * 0.45);
    if (k < 0.004 || !stufen.length) { pts.push(new THREE.Vector2(r, y)); return; }
    const A = [r + (a[0] - r) / da * k, y + (a[1] - y) / da * k], B = [r + (b[0] - r) / db * k, y + (b[1] - y) / db * k];
    for (const t of stufen) pts.push(new THREE.Vector2((1 - t) ** 2 * A[0] + 2 * t * (1 - t) * r + t * t * B[0], (1 - t) ** 2 * A[1] + 2 * t * (1 - t) * y + t * t * B[1]));
  });
  const g = new THREE.LatheGeometry(pts, seg), uv = g.attributes.uv, p = g.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getY(i) / 64, uv.getX(i) * 0.25);
  return g;
}
/** Runder Stab mit gefasten Enden, Achse y, Mitte im Ursprung. */
export const stab = (r: number, len: number, seg: number, r2 = r) => dreh([[0, -len / 2], [r, -len / 2], [r2, len / 2], [0, len / 2]], seg, Math.min(0.25, r * 0.35));
/** Fläche mit Dicke und runder Fase, steht in der xy-Ebene, Mitte bei z = 0. */
export function platte(shape: THREE.Shape, dick: number, fase: number, kurven = 10, stufen = 2): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.01, dick - fase * 2), bevelEnabled: true, bevelSize: fase, bevelThickness: fase, bevelOffset: -fase, bevelSegments: stufen, curveSegments: kurven });
  g.translate(0, 0, -dick / 2 + fase); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 64, (p.getY(i) + p.getZ(i)) / 32); return g;
}
/** Schlauch entlang einer Kurve. */
export const schlauch = (pts: [number, number, number][], r: number, seg: number, rad: number, zu = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), zu), seg, r, rad, zu);

export interface Teil { name: string; box: THREE.Box3; m: THREE.Matrix4 }
interface Eimer { pos: Float32Array[]; nor: Float32Array[]; uv: Float32Array[]; col: Float32Array[]; rm: Float32Array[]; idx: Uint32Array[]; n: number }
export interface Opt { ry?: number; rx?: number; rz?: number; s?: number | [number, number, number]; ao?: boolean; schatten?: boolean; fest?: boolean }
type Farbe = number | THREE.Color;
const linear = new Map<number, [number, number, number]>();
const lin = (c: Farbe): [number, number, number] => { if (typeof c !== 'number') return [c.r, c.g, c.b]; let a = linear.get(c); if (!a) { const k = new THREE.Color(c); linear.set(c, a = [k.r, k.g, k.b]); } return a; };

export class Bau {
  readonly teile: Teil[] = []; readonly s: Stufe;
  /** Kantenrundung: Unterteilungen je Ecke, Segmente für Rundes. */
  readonly kante: number; readonly rund: number;
  /** Spart Dreiecke bei kleinen Teilen (weiche Fase statt Rundung, einfache Enden dünner Stäbe); für Räume mit sehr vielen Dingen. */
  sparsam = false;
  private eimer = new Map<string, Eimer>(); private geos = new Map<string, THREE.BufferGeometry>(); private n = 0;
  /** Höhe der Fläche, auf der etwas steht; für die Abdunklung am Boden. */
  boden: (x: number, z: number) => number = () => 0;
  private grob: (x: number, z: number) => string;
  constructor(s: Stufe, grob: (x: number, z: number) => string = () => '') { this.s = s; this.kante = [1, 1, 2][s]; this.rund = [10, 18, 28][s]; this.grob = grob; }
  cache(key: string, f: () => THREE.BufferGeometry): THREE.BufferGeometry { let g = this.geos.get(key); if (!g) this.geos.set(key, g = f()); return g; }
  at(name: string, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0, s = 1): Ort { return new Ort(this, name, T(x, y, z, ry, rx, rz, s)); }

  add(name: string, mat: Mat, g: THREE.BufferGeometry, m: THREE.Matrix4, farbe: Farbe = 0xffffff, o: Opt = {}): void {
    if (!g.boundingBox) g.computeBoundingBox();
    const e = m.elements, rm = (FINISH as Record<string, readonly [number, number]>)[mat], key = `${rm ? 'farbe' : mat}|${this.grob(e[12], e[14])}|${o.schatten === false ? 0 : 1}`;
    let b = this.eimer.get(key); if (!b) this.eimer.set(key, b = { pos: [], nor: [], uv: [], col: [], rm: [], idx: [], n: 0 });
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, C = g.attributes.color, n = P.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3);
    const nm = new THREE.Matrix3().getNormalMatrix(m).elements, c = lin(farbe), wb = g.boundingBox!.clone().applyMatrix4(m);
    const off = mat === 'holz' ? (++this.n * 0.381966) % 1 : 0, hoch = wb.max.y - wb.min.y, unten = this.boden(e[12], e[14]), ao = o.ao ?? (hoch < 14 && wb.min.y < unten + 1);
    const tl = mat === 'holz' ? 0.9 + 0.2 * ((this.n * 0.7548) % 1) : 1;
    for (let i = 0; i < n; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = N.getX(i), d = N.getY(i), f = N.getZ(i);
      const wy = e[1] * x + e[5] * y + e[9] * z + e[13];
      pos[i * 3] = e[0] * x + e[4] * y + e[8] * z + e[12]; pos[i * 3 + 1] = wy; pos[i * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      const nx = nm[0] * a + nm[3] * d + nm[6] * f, ny = nm[1] * a + nm[4] * d + nm[7] * f, nz = nm[2] * a + nm[5] * d + nm[8] * f, l = Math.hypot(nx, ny, nz) || 1;
      nor[i * 3] = nx / l; nor[i * 3 + 1] = ny / l; nor[i * 3 + 2] = nz / l;
      if (U) { uv[i * 2] = U.getX(i) + off; uv[i * 2 + 1] = U.getY(i) + Math.floor(off * 16) * 0.0625; }
      const k = tl * (ao ? 0.6 + 0.4 * Math.min(1, Math.max(0, (wy - unten) / Math.min(3, hoch))) : 1) * (ny < -0.5 * l ? 0.8 : 1);
      col[i * 3] = c[0] * k * (C ? C.getX(i) : 1); col[i * 3 + 1] = c[1] * k * (C ? C.getY(i) : 1); col[i * 3 + 2] = c[2] * k * (C ? C.getZ(i) : 1);
    }
    const ix = new Uint32Array(g.index ? g.index.count : n); for (let i = 0; i < ix.length; i++) ix[i] = (g.index ? g.index.getX(i) : i) + b.n;
    b.pos.push(pos); b.nor.push(nor); b.uv.push(uv); b.col.push(col); b.idx.push(ix); b.n += n;
    if (rm) { const r = new Float32Array(n * 2); for (let i = 0; i < n; i++) { r[i * 2] = rm[0]; r[i * 2 + 1] = rm[1]; } b.rm.push(r); }
    if (o.fest !== false) this.teile.push({ name, box: g.boundingBox!, m });
  }

  fertig(mats: Mats): THREE.Mesh[] {
    const join = (l: Float32Array[]) => { let n = 0; for (const a of l) n += a.length; const o = new Float32Array(n); n = 0; for (const a of l) { o.set(a, n); n += a.length; } return o; };
    const out: THREE.Mesh[] = [];
    for (const [key, b] of this.eimer) {
      const [mat, , sh] = key.split('|'), g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(join(b.pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(join(b.nor), 3)); g.setAttribute('uv', new THREE.BufferAttribute(join(b.uv), 2)); g.setAttribute('color', new THREE.BufferAttribute(join(b.col), 3));
      if (b.rm.length) g.setAttribute('rm', new THREE.BufferAttribute(join(b.rm), 2));
      let n = 0; for (const a of b.idx) n += a.length; const ix = new Uint32Array(n); n = 0; for (const a of b.idx) { ix.set(a, n); n += a.length; }
      g.setIndex(new THREE.BufferAttribute(ix, 1)); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mats[mat as keyof Mats]); m.name = key; m.castShadow = sh === '1' && mat !== 'glas' && mat !== 'leucht'; m.receiveShadow = mat !== 'leucht'; m.matrixAutoUpdate = false; out.push(m);
    }
    this.eimer.clear(); for (const g of this.geos.values()) g.dispose(); this.geos.clear(); return out;
  }
}

/** Ein Gegenstand mit eigenem Koordinatensystem. */
export class Ort {
  readonly bau: Bau; readonly name: string; readonly m: THREE.Matrix4;
  constructor(bau: Bau, name: string, m: THREE.Matrix4) { this.bau = bau; this.name = name; this.m = m; }
  at(x: number, y: number, z: number, ry = 0, rx = 0, rz = 0, s: number | [number, number, number] = 1, name = this.name): Ort { return new Ort(this.bau, name, this.m.clone().multiply(T(x, y, z, ry, rx, rz, s))); }
  geo(mat: Mat, g: THREE.BufferGeometry, x: number, y: number, z: number, farbe: Farbe = 0xffffff, o: Opt = {}): this { this.bau.add(this.name, mat, g, this.m.clone().multiply(T(x, y, z, o.ry, o.rx, o.rz, o.s)), farbe, o); return this; }
  /** Runder Quader, Mitte bei x, y, z. */
  box(mat: Mat, w: number, h: number, d: number, r: number, x: number, y: number, z: number, farbe: Farbe = 0xffffff, o: Opt & { seiten?: Seiten; kante?: number } = {}): this {
    if (this.bau.sparsam) {
      const gr = Math.max(w, h, d), kl = Math.min(w, h, d), s = this.bau.s, k = o.kante === 0 || (s === 0 ? gr < 14 || kl < 3 || r < 0.5 : s === 1 ? gr < 4 || kl < 0.8 : gr < 1.6 || kl < 0.35) ? 0 : r <= [9, 0.8, 0.5][s] || (s === 2 && gr < 5) ? -1 : Math.min(o.kante ?? this.bau.kante, [1, 2, 9][s]), bauen = () => (k < 0 ? fbox(w, h, d, r, o.seiten) : rbox(w, h, d, r, k, o.seiten));
      return this.geo(mat, o.seiten ? bauen() : this.bau.cache(`b${w.toFixed(3)},${h.toFixed(3)},${d.toFixed(3)},${r},${k}`, bauen), x, y, z, farbe, o);
    }
    const k = o.kante ?? (this.bau.s === 0 && (Math.max(w, h, d) < 9 || Math.min(w, h, d) < 2.2) ? 0 : this.bau.s === 1 && (Math.max(w, h, d) < 2.6 || Math.min(w, h, d) < 0.9) ? 0 : this.bau.kante), key = `b${w.toFixed(3)},${h.toFixed(3)},${d.toFixed(3)},${r},${k}`;
    return this.geo(mat, o.seiten ? rbox(w, h, d, r, k, o.seiten) : this.bau.cache(key, () => rbox(w, h, d, r, k)), x, y, z, farbe, o);
  }
  stab(mat: Mat, r: number, len: number, x: number, y: number, z: number, farbe: Farbe = 0xffffff, o: Opt & { r2?: number; seg?: number } = {}): this {
    const seg = o.seg ?? Math.max(this.bau.sparsam ? 6 : 8, Math.min(this.bau.rund, Math.round(this.bau.rund * (this.bau.sparsam ? 0.75 : 1) * Math.sqrt(Math.max(0.3, r) / 2)))), r2 = o.r2 ?? r;
    return this.geo(mat, this.bau.cache(`s${r},${r2},${len.toFixed(3)},${seg}`, () => this.bau.s === 0 || (this.bau.s === 1 && r < 0.6) || (this.bau.sparsam && r < [9, 1.2, 0.6][this.bau.s]) ? new THREE.CylinderGeometry(r2, r, len, seg, 1, r < 0.5 && len > 2) : stab(r, len, seg, r2)), x, y, z, farbe, o);
  }
  kugel(mat: Mat, r: number, x: number, y: number, z: number, farbe: Farbe = 0xffffff, o: Opt & { seg?: number } = {}): this {
    const seg = Math.max(6, Math.min(o.seg ?? Math.max(8, Math.min(this.bau.rund, Math.round(this.bau.rund * Math.sqrt(Math.max(0.3, r) / 2)))), [r < 0.6 ? 6 : 12, 20, 64][this.bau.s]));
    return this.geo(mat, this.bau.cache(`k${r},${seg}`, () => new THREE.SphereGeometry(r, seg, Math.max([4, 5, 6][this.bau.s], seg >> 1))), x, y, z, farbe, o);
  }
}

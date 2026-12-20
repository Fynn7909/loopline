import * as THREE from 'three';
import type { Track } from '../../../shared/track/track.ts';
import { bahnAbstand } from '../comic/streuer.ts';
import { geo, type Stufe } from '../kit.ts';
import { BECHER, BECKEN, GRUND, PODIUM, SCHOKO, TORTE } from './masse.ts';

const glatt = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const zahl = (x: number, z: number) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const rausch = (x: number, z: number) => { const i = Math.floor(x), j = Math.floor(z), f = glatt(0, 1, x - i), g = glatt(0, 1, z - j); return (zahl(i, j) * (1 - f) + zahl(i + 1, j) * f) * (1 - g) + (zahl(i, j + 1) * (1 - f) + zahl(i + 1, j + 1) * f) * g; };

/** Hügelland aus Zuckerguss. Neben der Bahn eben, zum Rand hin immer höhere runde Kuppen; Fluss und See sind eingegraben. */
export class Gelaende {
  readonly frei: ReturnType<typeof bahnAbstand>; readonly s: Stufe;
  constructor(track: Track, s: Stufe) { this.frei = bahnAbstand(track); this.s = s; }
  /** Wie tief im Schokoladenbett: 1 = Mitte, 0,5 = Uferlinie, 0 = weit weg. */
  ufer(x: number, z: number): number {
    const { see, lauf, breit } = SCHOKO, e = Math.hypot((x - see.x) / see.a, (z - see.z) / see.b); let d = (e - 1) * Math.min(see.a, see.b);
    for (let i = 0; i < lauf.length - 1; i++) { const [ax, az] = lauf[i], [bx, bz] = lauf[i + 1], vx = bx - ax, vz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz))); d = Math.min(d, Math.hypot(x - ax - vx * t, z - az - vz * t) - breit); }
    return 1 - glatt(-9, 9, d);
  }
  /** 1 = Grund des Beckens unter dem Korkenzieher. */
  becken(x: number, z: number): number { const b = BECKEN; return glatt(b.x[0], b.x[1], x) * (1 - glatt(b.x[2], b.x[3], x)) * (1 - glatt(b.innen, b.aussen, Math.abs(z - b.z))); }
  hoehe(x: number, z: number): number {
    const d = this.frei(x, z), eben = Math.min(glatt(17, 70, d), glatt(24, 60, Math.hypot((x - PODIUM.x) * 0.8, z - PODIUM.z)), glatt(0, 40, Math.abs(x - PODIUM.x) - 25 + Math.max(0, z - PODIUM.z - 10) + Math.max(0, PODIUM.z - 70 - z))), u = this.ufer(x, z);
    const mitte = Math.hypot(x - 140, z - 20), k = rausch(x * 0.021 + 3, z * 0.021) * 15 + rausch(x * 0.009 + 9, z * 0.009 + 2) * 20 - 7;
    // Innen sanfte Kuppen, außen Hügelketten
    let h = GRUND + eben * (Math.max(0, k) * (0.35 + 0.9 * glatt(60, 120, d)) + glatt(360, 760, mitte) * (14 + 60 * rausch(x * 0.006, z * 0.006 + 4)));
    if (Math.hypot(x - TORTE.x, z - TORTE.z) < 60 || Math.hypot(x - BECHER.x, z - BECHER.z) < 56) h = GRUND;
    h -= BECKEN.tief * this.becken(x, z);
    return u > 0 ? h * (1 - glatt(0.2, 0.5, u)) + (GRUND - 5.4 * glatt(0.3, 0.75, u)) * glatt(0.2, 0.5, u) : h;
  }
  netz(mat: THREE.Material): THREE.Mesh {
    // Innen gleichmäßig fein, nach außen immer gröber, alles ein Netz bis weit hinter die Baiserberge
    const fein = [20, 15, 10][this.s], linie = (a: number, b: number) => { const l: number[] = []; for (let x = a; x <= b; x += fein) l.push(x); let w = fein; const li: number[] = [], re: number[] = []; for (let x = a, y = l[l.length - 1]; x > a - 1250;) { w *= [1.6, 1.45, 1.32][this.s]; x -= w; y += w; li.unshift(x); re.push(y); } return [...li, ...l, ...re]; };
    const { x: bx, z: bz, innen, aussen } = BECKEN, mit = (l: number[], dazu: number[]) => [...l.filter(a => dazu.every(c => Math.abs(a - c) > 1)), ...dazu].sort((a, c) => a - c);
    const X = mit(linie(-270, 560), bx), Z = mit(linie(-450, 470), [bz - aussen, bz - innen, bz + innen, bz + aussen]), pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (const z of Z) for (const x of X) { pos.push(x, this.hoehe(x, z), z); uv.push(Math.min(60, this.frei(x, z, 0, 7)) / 64, this.ufer(x, z)); }
    for (let j = 0; j < Z.length - 1; j++) for (let i = 0; i < X.length - 1; i++) { const a = j * X.length + i, c = a + X.length; if ((i + j) & 1) idx.push(a, c, a + 1, a + 1, c, c + 1); else idx.push(a, c, c + 1, a, c + 1, a + 1); }
    const m = new THREE.Mesh(geo(pos, null, uv, idx), mat); m.name = 'boden'; m.receiveShadow = true; m.castShadow = false; m.matrixAutoUpdate = false; return m;
  }
  /** Erdbeermilch im Becken. */
  milch(mat: THREE.Material): THREE.Mesh { const { x, z, aussen, y } = BECKEN, a = x[0], b = x[3], m = new THREE.Mesh(geo([a, y, z - aussen, b, y, z - aussen, a, y, z + aussen, b, y, z + aussen], [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], [0, 0, 0, b - a, 1, 0, 1, b - a], [0, 2, 1, 1, 2, 3]), mat); m.name = 'milch'; m.receiveShadow = true; m.matrixAutoUpdate = false; return m; }
  /** Spiegel von Fluss und See, uv = (quer 0…1, Meter längs). */
  schokolade(mat: THREE.Material): THREE.Mesh {
    const { lauf, see, breit, y } = SCHOKO, kurve = new THREE.CatmullRomCurve3(lauf.map(([x, z]) => new THREE.Vector3(x, y, z))), n = [16, 30, 44][this.s], pos: number[] = [], uv: number[] = [], idx: number[] = [], q = [4, 6, 8][this.s], L = kurve.getLength();
    for (let k = 0; k <= n; k++) { const t = k / n, p = kurve.getPointAt(t), v = kurve.getTangentAt(t); for (let j = 0; j <= q; j++) { const w = (j / q - 0.5) * 2 * (breit + 4); pos.push(p.x + v.z * w, y, p.z - v.x * w); uv.push(j / q, t * L); if (k < n && j < q) { const a = k * (q + 1) + j, c = a + q + 1; idx.push(a, a + 1, c, a + 1, c + 1, c); } } }
    // See: Ringe, die Strömung dreht sich langsam um die Mitte
    const b = pos.length / 3, seg = [24, 40, 60][this.s], ringe = 5; for (let r = 0; r <= ringe; r++) for (let k = 0; k <= seg; k++) { const a = k / seg * Math.PI * 2, e = r / ringe * 1.08; pos.push(see.x + Math.cos(a) * see.a * e, y - 0.03, see.z + Math.sin(a) * see.b * e); uv.push(0.5 - 0.42 * r / ringe, k / seg * 300); if (r < ringe && k < seg) { const i = b + r * (seg + 1) + k, c = i + seg + 1; idx.push(i, i + 1, c, i + 1, c + 1, c); } }
    const g = geo(pos, new Array(pos.length).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), uv, idx), ix = g.index!, P = g.attributes.position;
    for (let i = 0; i < ix.count; i += 3) { const [a, c, d] = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)], k = (P.getZ(c) - P.getZ(a)) * (P.getX(d) - P.getX(a)) - (P.getX(c) - P.getX(a)) * (P.getZ(d) - P.getZ(a)); if (k < 0) { ix.setX(i + 1, d); ix.setX(i + 2, c); } }
    const m = new THREE.Mesh(g, mat); m.name = 'schokolade'; m.receiveShadow = true; m.matrixAutoUpdate = false; return m;
  }
}

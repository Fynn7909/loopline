import * as THREE from 'three';
import type { Environment } from '../../contracts.ts';
import { zufall } from '../gemeinsam.ts';
import { untergrund } from '../untergrund.ts';
import type { Schar } from './schar.ts';
import { teilchenStoff } from './stoffe.ts';

export const TEIL = { wolke: 0, stern: 1, strich: 2, glut: 3, tropfen: 4 } as const;
/** Wölkchen, Sterne und Tropfen (fest) oder Striche und Glut (Licht), je ein Zeichenaufruf. */
export class Teilchen {
  readonly mesh: THREE.Mesh; private max: number; private n = 0; private geo = new THREE.InstancedBufferGeometry(); private mat: THREE.ShaderMaterial;
  private v: Float32Array; private e: Float32Array; private a: THREE.InstancedBufferAttribute[]; // e: Alter, Dauer, Größe, Wachstum, Bremse, Schwere
  constructor(max: number, fest: boolean, grob: boolean) {
    this.mat = teilchenStoff(fest, grob); this.max = max; this.v = new Float32Array(max * 3); this.e = new Float32Array(max * 6); const q = new THREE.PlaneGeometry(1, 1); this.geo.index = q.index; this.geo.setAttribute('position', q.attributes.position);
    this.a = ['aP', 'aV', 'aF'].map(k => { const b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); b.setUsage(THREE.DynamicDrawUsage); this.geo.setAttribute(k, b); return b; });
    this.geo.instanceCount = 0; this.mesh = new THREE.Mesh(this.geo, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = fest ? 1 : 16; this.mesh.name = 'chaos-teilchen';
  }
  add(art: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, gr: number, wuchs: number, dauer: number, f: THREE.Color, bremse = 2, schwere = 0): void {
    if (this.n >= this.max) return; const i = this.n++, P = this.a[0].array, F = this.a[2].array, c = i * 4, d = i * 6, { v, e } = this;
    P[c] = x; P[c + 1] = y; P[c + 2] = z; F[c] = f.r; F[c + 1] = f.g; F[c + 2] = f.b; F[c + 3] = art + zufall(0.02, 0.97); v[i * 3] = vx; v[i * 3 + 1] = vy; v[i * 3 + 2] = vz;
    e[d] = 0; e[d + 1] = dauer; e[d + 2] = gr; e[d + 3] = wuchs; e[d + 4] = bremse; e[d + 5] = schwere;
  }
  update(dt: number): void {
    const { v, e } = this, P = this.a[0].array, V = this.a[1].array, F = this.a[2].array;
    for (let i = 0; i < this.n; i++) {
      const c = i * 4, d = i * 6, a = i * 3;
      if ((e[d] += dt) >= e[d + 1]) { const l = --this.n; if (l !== i) { for (let q = 0; q < 4; q++) { P[c + q] = P[l * 4 + q]; F[c + q] = F[l * 4 + q]; } for (let q = 0; q < 3; q++) v[a + q] = v[l * 3 + q]; for (let q = 0; q < 6; q++) e[d + q] = e[l * 6 + q]; } i--; continue; }
      const t = e[d] / e[d + 1], k = Math.exp(-dt * e[d + 4]); v[a] *= k; v[a + 1] = v[a + 1] * k - e[d + 5] * dt; v[a + 2] *= k; P[c] += v[a] * dt; P[c + 1] += v[a + 1] * dt; P[c + 2] += v[a + 2] * dt;
      P[c + 3] = (e[d + 2] + e[d + 3] * Math.sqrt(t)) * Math.min(1, t * 9 + 0.3); V[c] = v[a]; V[c + 1] = v[a + 1]; V[c + 2] = v[a + 2]; V[c + 3] = t;
    }
    this.geo.instanceCount = this.n; if (this.n) for (const b of this.a) { b.clearUpdateRanges(); b.addUpdateRange(0, this.n * 4); b.needsUpdate = true; }
  }
  dispose(): void { this.geo.dispose(); this.mat.dispose(); }
}

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), A = new THREE.Vector3(), S = new THREE.Vector3();
/** Feste Bruchstücke: fliegen, prallen ab, schrumpfen weg. */
export class Bruch {
  private max: number; private i = 0; private d: Float32Array; private schar: Schar; // Ort, Tempo, Achse, Drehung, Drehtempo, Größe, Alter, Dauer, Farbe, Glut
  constructor(schar: Schar, max: number) { this.schar = schar; this.max = max; this.d = new Float32Array(max * 18).fill(-1); }
  add(x: number, y: number, z: number, vx: number, vy: number, vz: number, gr: number, dauer: number, f: THREE.Color, glut = 0): void {
    const o = (this.i = (this.i + 1) % this.max) * 18, { d } = this; A.set(zufall(-1, 1), zufall(-1, 1), zufall(-1, 1)).normalize();
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = vx; d[o + 4] = vy; d[o + 5] = vz; d[o + 6] = A.x; d[o + 7] = A.y; d[o + 8] = A.z; d[o + 9] = zufall(0, 6); d[o + 10] = zufall(5, 16); d[o + 11] = gr; d[o + 12] = 0; d[o + 13] = dauer; d[o + 14] = f.r; d[o + 15] = f.g; d[o + 16] = f.b; d[o + 17] = glut;
  }
  update(dt: number, env: Environment, cam: THREE.Vector3): void {
    const { d } = this; this.schar.leer();
    for (let i = 0; i < this.max; i++) {
      const o = i * 18; if (d[o + 13] <= 0) continue; if ((d[o + 12] += dt) > d[o + 13]) { d[o + 13] = -1; continue; }
      if (dt > 0) {
        d[o + 4] -= 24 * dt; for (let k = 0; k < 3; k++) d[o + k] += d[o + 3 + k] * dt; d[o + 9] += d[o + 10] * dt;
        if (d[o + 4] < 0) { const b = untergrund(env, d[o], d[o + 2], d[o + 1] + 0.5) + d[o + 11] * 0.4; if (d[o + 1] < b) { d[o + 1] = b; d[o + 4] *= -0.42; d[o + 3] *= 0.7; d[o + 5] *= 0.7; d[o + 10] *= 0.6; } }
      }
      // Nah an der Kamera schrumpfen, sonst verdeckt ein Splitter im Cockpit die Straße.
      const k = d[o + 11] * Math.min(1, (d[o + 13] - d[o + 12]) * 3.5) * Math.min(1, Math.max(0, (P.set(d[o], d[o + 1], d[o + 2]).distanceTo(cam) - 2.5) / 5)); if (k < 0.005) continue;
      this.schar.add(M.compose(P, Q.setFromAxisAngle(A.set(d[o + 6], d[o + 7], d[o + 8]), d[o + 9]), S.setScalar(k)), d[o + 14], d[o + 15], d[o + 16], d[o + 17]);
    }
    this.schar.fertig();
  }
}

/** Streifen aus je zwei gekreuzten Flächen, jedes Bild neu gelegt. */
export class Baender {
  readonly mesh: THREE.Mesh; static readonly PUNKTE = 26; private max: number; private n = 0; private p = 0; private art = 0; private lang = 0; private geo = new THREE.BufferGeometry(); private aP: THREE.BufferAttribute; private aU: THREE.BufferAttribute;
  constructor(max: number, mat: THREE.Material) {
    const N = Baender.PUNKTE; this.max = max; this.aP = new THREE.BufferAttribute(new Float32Array(max * N * 4 * 3), 3); this.aU = new THREE.BufferAttribute(new Float32Array(max * N * 4 * 4), 4); const ix: number[] = [];
    for (let b = 0; b < max; b++) for (let f = 0; f < 2; f++) for (let i = 0; i < N - 1; i++) { const a = (b * N + i) * 4 + f * 2; ix.push(a, a + 1, a + 4, a + 1, a + 5, a + 4); }
    this.aP.setUsage(THREE.DynamicDrawUsage); this.aU.setUsage(THREE.DynamicDrawUsage); this.geo.setAttribute('position', this.aP); this.geo.setAttribute('aU', this.aU); this.geo.setIndex(ix); this.geo.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(this.geo, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 14; this.mesh.name = 'chaos-baender';
  }
  leer(): void { this.n = 0; }
  /** Neues Band; danach genau PUNKTE mal `punkt` aufrufen. */
  neu(art: number, lang: number): boolean { if (this.n >= this.max) return false; this.n++; this.p = 0; this.art = art; this.lang = lang; return true; }
  punkt(x: THREE.Vector3, r: THREE.Vector3, o: THREE.Vector3, breit: number): void {
    const N = Baender.PUNKTE, k = ((this.n - 1) * N + this.p) * 4, u = this.p++ / (N - 1), P = this.aP.array, U = this.aU.array;
    for (let f = 0; f < 4; f++) { const q = f < 2 ? r : o, s = f & 1 ? breit : -breit, i = (k + f) * 3, j = (k + f) * 4; P[i] = x.x + q.x * s; P[i + 1] = x.y + q.y * s; P[i + 2] = x.z + q.z * s; U[j] = u; U[j + 1] = f & 1 ? 1 : -1; U[j + 2] = this.art; U[j + 3] = this.lang; }
  }
  fertig(): void { const N = Baender.PUNKTE; this.geo.setDrawRange(0, this.n * (N - 1) * 12); if (!this.n) return; const z = this.n * N * 4; this.aP.clearUpdateRanges(); this.aP.addUpdateRange(0, z * 3); this.aP.needsUpdate = true; this.aU.clearUpdateRanges(); this.aU.addUpdateRange(0, z * 4); this.aU.needsUpdate = true; }
  dispose(): void { this.geo.dispose(); }
}

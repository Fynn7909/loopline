import * as THREE from 'three';
import type { Environment } from '../../contracts.ts';
import { zufall } from '../gemeinsam.ts';
import { untergrund } from '../untergrund.ts';

const MAX = 80, WEG = new THREE.Matrix4().makeScale(0, 0, 0);
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), D = new THREE.Quaternion(), P = new THREE.Vector3(), A = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler();
/** Unregelmäßiger Splitter: kantige Platte mit abgebrochenen Ecken. */
function splitter(): THREE.BufferGeometry {
  const f = new THREE.Shape([[-0.5, -0.32], [-0.12, -0.5], [0.46, -0.3], [0.5, 0.16], [0.1, 0.5], [-0.38, 0.3]].map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(f, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -0.5); return g;
}
/** Lack- und Plastiksplitter mit einfacher Physik: fliegen, abprallen, liegen bleiben, verschwinden. */
export class Teile {
  readonly mesh: THREE.InstancedMesh; grenze = MAX;
  private i = 0; private p = new Float32Array(MAX * 3); private v = new Float32Array(MAX * 3); private w = new Float32Array(MAX * 4); private q = new Float32Array(MAX * 4); private s = new Float32Array(MAX * 3); private t = new Float32Array(MAX).fill(-1); private lebt = 0;
  private mat = new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0, side: THREE.DoubleSide });
  constructor() {
    this.mesh = new THREE.InstancedMesh(splitter(), this.mat, MAX); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.name = 'teile';
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < MAX; i++) { this.mesh.setMatrixAt(i, WEG); this.mesh.setColorAt(i, new THREE.Color(1, 1, 1)); } this.mesh.visible = false;
  }
  add(x: number, y: number, z: number, vx: number, vy: number, vz: number, gr: number, dick: number, farbe: THREE.Color): void {
    const i = this.i = (this.i + 1) % Math.max(1, this.grenze), a = i * 3, c = i * 4;
    this.p[a] = x; this.p[a + 1] = y; this.p[a + 2] = z; this.v[a] = vx; this.v[a + 1] = vy; this.v[a + 2] = vz; this.s[a] = gr * zufall(0.7, 1.4); this.s[a + 1] = gr * zufall(0.5, 1); this.s[a + 2] = dick;
    A.set(zufall(-1, 1), zufall(-1, 1), zufall(-1, 1)).normalize(); this.w[c] = A.x; this.w[c + 1] = A.y; this.w[c + 2] = A.z; this.w[c + 3] = zufall(8, 26);
    Q.setFromEuler(E.set(zufall(0, 6), zufall(0, 6), zufall(0, 6))); Q.toArray(this.q, c); if (this.t[i] < 0) this.lebt++; this.t[i] = 0; this.mesh.setColorAt(i, farbe); this.mesh.instanceColor!.needsUpdate = true;
  }
  update(dt: number, env: Environment): void {
    this.mesh.visible = this.lebt > 0; if (!this.lebt) return;
    const { p, v, w, t } = this;
    for (let i = 0; i < MAX; i++) {
      if (t[i] < 0) continue; const a = i * 3, c = i * 4;
      if ((t[i] += dt) > 7) { t[i] = -1; this.lebt--; this.mesh.setMatrixAt(i, WEG); continue; }
      if (w[c + 3] > 0.01 || v[a + 1] !== 0) {
        v[a + 1] -= 24 * dt; p[a] += v[a] * dt; p[a + 1] += v[a + 1] * dt; p[a + 2] += v[a + 2] * dt;
        const b = untergrund(env, p[a], p[a + 2], p[a + 1] + 0.6) + this.s[a + 2] * 0.5 + 0.01; Q.fromArray(this.q, c);
        if (p[a + 1] < b) {
          p[a + 1] = b; if (v[a + 1] < -2.2) { v[a + 1] *= -0.36; w[c + 3] *= 0.6; } else { v[a + 1] = 0; w[c + 3] = 0; }
          const r = v[a + 1] === 0 ? Math.exp(-dt * 7) : 0.66; v[a] *= r; v[a + 2] *= r;
        }
        if (w[c + 3] > 0) Q.premultiply(D.setFromAxisAngle(A.fromArray(w, c), w[c + 3] * dt));
        else if (v[a + 1] === 0) { // Am Boden flach hinlegen
          A.set(0, 0, 1).applyQuaternion(Q); Q.premultiply(D.setFromUnitVectors(A, P.set(0, A.y < 0 ? -1 : 1, 0)));
          if (v[a] * v[a] + v[a + 2] * v[a + 2] > 0.01) { p[a] += v[a] * dt; p[a + 2] += v[a + 2] * dt; w[c + 3] = 0.011; }
        }
        Q.toArray(this.q, c);
      }
      const k = Math.min(1, (7 - t[i]) * 1.6); this.mesh.setMatrixAt(i, M.compose(P.fromArray(p, a), Q.fromArray(this.q, c), S.fromArray(this.s, a).multiplyScalar(k)));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  leeren(): void { for (let i = 0; i < MAX; i++) { this.t[i] = -1; this.mesh.setMatrixAt(i, WEG); } this.lebt = 0; this.mesh.instanceMatrix.needsUpdate = true; }
  dispose(): void { this.mesh.geometry.dispose(); this.mat.dispose(); this.mesh.dispose(); }
}

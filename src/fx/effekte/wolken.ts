import * as THREE from 'three';
import { fensterMaske } from '../licht/kern.ts';
import { luft, zufall } from '../gemeinsam.ts';

/** Vier Rauchballen in einer Textur: R = Dichte, G = Aufhellung von oben. Einmal beim Start gerechnet. */
function ballen(): THREE.DataTexture {
  const N = 256, h = N / 2, d = new Uint8Array(N * N * 4), P = 32, g = new Float32Array(P * P * P); for (let i = 0; i < g.length; i++) g[i] = zufall();
  const w = (i: number) => ((i % P) + P) % P, s = (t: number) => t * t * (3 - 2 * t);
  const n3 = (x: number, y: number, z: number) => {
    const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z), u = s(x - a), v = s(y - b), t = s(z - c), G = (i: number, j: number, k: number) => g[w(a + i) + w(b + j) * P + w(c + k) * P * P];
    const l = (p: number, q: number, m: number) => p + (q - p) * m;
    return l(l(l(G(0, 0, 0), G(1, 0, 0), u), l(G(0, 1, 0), G(1, 1, 0), u), v), l(l(G(0, 0, 1), G(1, 0, 1), u), l(G(0, 1, 1), G(1, 1, 1), u), v), t);
  };
  const fbm = (x: number, y: number, z: number) => { let a = 0.5, r = 0; for (let i = 0; i < 5; i++) { r += a * n3(x, y, z); x *= 2.03; y *= 2.03; z *= 2.03; a *= 0.5; } return r; };
  const dicht = (x: number, y: number, k: number) => { const r = Math.hypot(x, y), q = fbm(x * 2.2 + k * 9, y * 2.2 + 5, k * 3.7); return Math.max(0, Math.min(1, (1 - r * 1.08) * 1.15 + (q - 0.5) * 1.25 * Math.min(1, r * 1.5 + 0.3))) * Math.min(1, Math.max(0, (1 - r) * 3)); };
  for (let k = 0; k < 4; k++) for (let j = 0; j < h; j++) for (let i = 0; i < h; i++) {
    const x = (i + 0.5) / h * 2 - 1, y = (j + 0.5) / h * 2 - 1, a = dicht(x, y, k), o = dicht(x + 0.05, y + 0.14, k), e = ((k >> 1) * h + j) * N * 4 + ((k & 1) * h + i) * 4;
    d[e] = a * a * (3 - 2 * a) * 255; d[e + 1] = Math.max(0, Math.min(255, (0.55 + (a - o) * 1.5 + y * 0.18) * 255)); d[e + 3] = 255;
  }
  const t = new THREE.DataTexture(d, N, N); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

const MAX = 420;
/** Rauch und Staub: weiche, beleuchtete Ballen, die am Untergrund sanft auslaufen. */
export class Wolken {
  readonly mesh: THREE.Mesh; grenze = MAX;
  private n = 0; private geo = new THREE.InstancedBufferGeometry(); private tex = ballen(); private mat: THREE.ShaderMaterial;
  private p = new Float32Array(MAX * 3); private v = new Float32Array(MAX * 3); private e = new Float32Array(MAX * 4); // Größe, Wachstum, Alter, Dauer
  private w = new Float32Array(MAX * 4); // Drehung, Drehtempo, Deckkraft, Auftrieb
  private f = new Float32Array(MAX * 4); // Farbe, Sorte
  private o = new Float32Array(MAX * 4); // Ebene des Untergrunds
  private aA = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); private aB = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); private aC = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); private aD = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  constructor() {
    const q = new THREE.PlaneGeometry(1, 1); this.geo.index = q.index; this.geo.setAttribute('position', q.attributes.position); this.geo.setAttribute('uv', q.attributes.uv);
    for (const [k, a] of [['aA', this.aA], ['aB', this.aB], ['aC', this.aC], ['aD', this.aD]] as const) { a.setUsage(THREE.DynamicDrawUsage); this.geo.setAttribute(k, a); }
    this.geo.instanceCount = 0;
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.NormalBlending, uniforms: { tBallen: { value: this.tex }, uGrund: { value: luft.grund }, uSonne: { value: luft.sonne } },
      vertexShader: /* glsl */ `
        attribute vec4 aA, aB, aC, aD; varying vec2 vUv; varying vec4 vF; varying float vH, vA, vS, vW;
        void main() {
          float c = cos( aB.x ), s = sin( aB.x ); vec2 k = mat2( c, s, -s, c ) * position.xy * aA.w;
          vec4 m = viewMatrix * vec4( aA.xyz, 1.0 ); m.xy += k; m.z += aA.w * 0.12;
          vec3 W = aA.xyz + vec3( viewMatrix[ 0 ][ 0 ], viewMatrix[ 1 ][ 0 ], viewMatrix[ 2 ][ 0 ] ) * k.x + vec3( viewMatrix[ 0 ][ 1 ], viewMatrix[ 1 ][ 1 ], viewMatrix[ 2 ][ 1 ] ) * k.y;
          vH = ( dot( aD.xyz, W ) + aD.w ) / ( aA.w * 0.28 + 0.1 ); vA = aB.y * smoothstep( 0.6, 3.0, -m.z ); vS = aB.z; vF = aC; vW = k.y / aA.w;
          vUv = ( uv * 0.97 + 0.015 + vec2( mod( aB.w, 2.0 ), floor( aB.w * 0.5 ) ) ) * 0.5; gl_Position = projectionMatrix * m;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D tBallen; uniform vec3 uGrund, uSonne; varying vec2 vUv; varying vec4 vF; varying float vH, vA, vS, vW;
        void main() {
          vec4 t = texture( tBallen, vUv ); float a = t.r * vA * smoothstep( 0.0, 1.0, vH ); if ( a < 0.003 ) discard;
          vec3 l = uGrund * ( 0.7 + 0.6 * t.g + vW * 0.4 ) + uSonne * vS * ( 0.25 + t.g );
          gl_FragColor = vec4( vF.rgb * l, a );
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 12; this.mesh.name = 'wolken';
  }
  add(x: number, y: number, z: number, vx: number, vy: number, vz: number, groesse: number, wuchs: number, dauer: number, deck: number, r: number, g: number, b: number, up: THREE.Vector3, ebene: number, auftrieb: number): void {
    if (this.n >= this.grenze) return; const i = this.n++, a = i * 3, c = i * 4;
    this.p[a] = x; this.p[a + 1] = y; this.p[a + 2] = z; this.v[a] = vx; this.v[a + 1] = vy; this.v[a + 2] = vz;
    this.e[c] = groesse; this.e[c + 1] = wuchs; this.e[c + 2] = 0; this.e[c + 3] = dauer; this.w[c] = zufall(0, 6.28); this.w[c + 1] = zufall(-0.8, 0.8); this.w[c + 2] = deck; this.w[c + 3] = auftrieb;
    this.f[c] = r; this.f[c + 1] = g; this.f[c + 2] = b; this.f[c + 3] = Math.floor(zufall(0, 4)); this.o[c] = up.x; this.o[c + 1] = up.y; this.o[c + 2] = up.z; this.o[c + 3] = ebene;
  }
  update(dt: number): void {
    const { p, v, e, w, f, o } = this, A = this.aA.array as Float32Array, B = this.aB.array as Float32Array, C = this.aC.array as Float32Array, D = this.aD.array as Float32Array, k = Math.exp(-dt * 2.6);
    for (let i = 0; i < this.n; i++) {
      let c = i * 4;
      if ((e[c + 2] += dt) >= e[c + 3]) {
        const l = --this.n, d = l * 4; if (l !== i) { for (let q = 0; q < 3; q++) { p[i * 3 + q] = p[l * 3 + q]; v[i * 3 + q] = v[l * 3 + q]; } for (let q = 0; q < 4; q++) { e[c + q] = e[d + q]; w[c + q] = w[d + q]; f[c + q] = f[d + q]; o[c + q] = o[d + q]; } i--; } continue;
      }
      const a = i * 3, t = e[c + 2] / e[c + 3]; v[a] *= k; v[a + 1] = v[a + 1] * k + w[c + 3] * dt; v[a + 2] *= k;
      p[a] += v[a] * dt; p[a + 1] += v[a + 1] * dt; p[a + 2] += v[a + 2] * dt; w[c] += w[c + 1] * dt * (1 - t);
      A[c] = p[a]; A[c + 1] = p[a + 1]; A[c + 2] = p[a + 2]; A[c + 3] = e[c] + e[c + 1] * Math.sqrt(t);
      B[c] = w[c]; B[c + 1] = w[c + 2] * Math.min(1, t * 12) * (1 - t) * Math.sqrt(1 - t); B[c + 2] = fensterMaske(p[a], p[a + 1], p[a + 2]); B[c + 3] = f[c + 3];
      for (let q = 0; q < 4; q++) { C[c + q] = f[c + q]; D[c + q] = o[c + q]; }
    }
    this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0;
    if (this.n) for (const a of [this.aA, this.aB, this.aC, this.aD]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true; }
  }
  leeren(): void { this.n = 0; }
  dispose(): void { this.geo.dispose(); this.mat.dispose(); this.tex.dispose(); }
}

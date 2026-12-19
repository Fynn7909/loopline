import * as THREE from 'three';
import type { Environment } from '../../contracts.ts';
import { zufall } from '../gemeinsam.ts';
import { untergrund } from '../untergrund.ts';

const MAX = 400;
/** Glühende Funken als dünne Striche in Flugrichtung, prallen vom Boden ab und verglühen von Weiß nach Rot. */
export class Funken {
  readonly mesh: THREE.Mesh; grenze = MAX;
  private n = 0; private geo = new THREE.InstancedBufferGeometry(); private mat: THREE.ShaderMaterial;
  private v = new Float32Array(MAX * 3); private e = new Float32Array(MAX * 4); // Alter, Dauer, Boden, Kühle
  private aP = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); private aV = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  constructor() {
    const q = new THREE.PlaneGeometry(1, 1); this.geo.index = q.index; this.geo.setAttribute('position', q.attributes.position);
    this.aP.setUsage(THREE.DynamicDrawUsage); this.aV.setUsage(THREE.DynamicDrawUsage); this.geo.setAttribute('aP', this.aP); this.geo.setAttribute('aV', this.aV); this.geo.instanceCount = 0;
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uPx: { value: 1080 } },
      vertexShader: /* glsl */ `
        attribute vec4 aP, aV; uniform float uPx; varying vec2 vQ; varying float vT, vK, vD;
        void main() {
          vec4 m = viewMatrix * vec4( aP.xyz, 1.0 ); vec3 w = ( viewMatrix * vec4( aV.xyz, 0.0 ) ).xyz; float v = length( w ), l = clamp( v * 0.016, 0.02, 0.5 );
          vec2 r = w.xy / max( length( w.xy ), 1e-4 ); float px = -m.z * 2.0 / ( uPx * projectionMatrix[ 1 ][ 1 ] ), b = max( 0.014, px * 1.2 );
          vD = 0.014 / b * smoothstep( 1.5, 7.0, v ); m.xyz -= w / max( length( w ), 1e-4 ) * l * ( 0.5 - position.x ); m.xy += vec2( -r.y, r.x ) * position.y * b + r * position.x * b;
          vQ = position.xy * 2.0; vT = aP.w; vK = aV.w; gl_Position = projectionMatrix * m;
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vQ; varying float vT, vK, vD;
        void main() {
          float a = ( 1.0 - vQ.y * vQ.y ) * smoothstep( -1.0, 0.9, vQ.x ) * smoothstep( 1.0, 0.85, vQ.x );
          vec3 c = mix( mix( vec3( 16.0, 10.0, 4.5 ), vec3( 9.0, 2.2, 0.35 ), smoothstep( 0.1, 0.8, vT ) ), vec3( 7.0, 9.0, 14.0 ), vK );
          gl_FragColor = vec4( c * a * ( 1.0 - vT * vT ) * min( 1.0, vD * 2.4 ), 1.0 );
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 14; this.mesh.name = 'funken';
  }
  add(x: number, y: number, z: number, vx: number, vy: number, vz: number, dauer: number, boden: number, kuehl = 0): void {
    if (this.n >= this.grenze) return; const i = this.n++, P = this.aP.array, c = i * 4; P[c] = x; P[c + 1] = y; P[c + 2] = z; P[c + 3] = 0;
    this.v[i * 3] = vx; this.v[i * 3 + 1] = vy; this.v[i * 3 + 2] = vz; this.e[c] = 0; this.e[c + 1] = dauer; this.e[c + 2] = boden; this.e[c + 3] = kuehl;
  }
  update(dt: number, env: Environment, hoehePx: number): void {
    this.mat.uniforms.uPx.value = hoehePx;
    const { v, e } = this, P = this.aP.array as Float32Array, V = this.aV.array as Float32Array, k = Math.exp(-dt * 1.1);
    for (let i = 0; i < this.n; i++) {
      const c = i * 4, a = i * 3;
      if ((e[c] += dt) >= e[c + 1]) { const l = --this.n; if (l !== i) { for (let q = 0; q < 4; q++) { P[c + q] = P[l * 4 + q]; e[c + q] = e[l * 4 + q]; } for (let q = 0; q < 3; q++) v[a + q] = v[l * 3 + q]; i--; } continue; }
      v[a] *= k; v[a + 1] = v[a + 1] * k - 24 * dt; v[a + 2] *= k; P[c] += v[a] * dt; P[c + 1] += v[a + 1] * dt; P[c + 2] += v[a + 2] * dt;
      if (P[c + 1] < e[c + 2] + 0.02 && v[a + 1] < 0) { const b = untergrund(env, P[c], P[c + 2], P[c + 1] + 0.5); e[c + 2] = b; if (P[c + 1] < b + 0.02) { P[c + 1] = b + 0.02; e[c] += 0.16; v[a + 1] *= -zufall(0.2, 0.4); v[a] *= 0.7; v[a + 2] *= 0.7; } }
      P[c + 3] = e[c] / e[c + 1]; V[c] = v[a]; V[c + 1] = v[a + 1]; V[c + 2] = v[a + 2]; V[c + 3] = e[c + 3];
    }
    this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0;
    if (this.n) for (const a of [this.aP, this.aV]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true; }
  }
  leeren(): void { this.n = 0; }
  dispose(): void { this.geo.dispose(); this.mat.dispose(); }
}

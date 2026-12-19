import * as THREE from 'three';

const MAX = 2400;
/** Dunkle Reifenspuren als Band auf der Bahn. Ringspeicher: die ältesten Stücke werden überschrieben. */
export class Spuren {
  readonly mesh: THREE.Mesh; grenze = MAX;
  private geo = new THREE.BufferGeometry(); private i = 0; private voll = 0; private zeit = 0; private mat: THREE.ShaderMaterial;
  private p = new THREE.BufferAttribute(new Float32Array(MAX * 12), 3); private d = new THREE.BufferAttribute(new Float32Array(MAX * 12), 3); // Stärke, Geburt, quer
  /** Letzte Kante je Rad: links, rechts (je xyz), Stärke, gültig. */
  private rand = new Float32Array(8 * 8);
  constructor() {
    const ix = new Uint16Array(MAX * 6); for (let i = 0; i < MAX; i++) ix.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6);
    this.geo.setIndex(new THREE.BufferAttribute(ix, 1)); this.p.setUsage(THREE.DynamicDrawUsage); this.d.setUsage(THREE.DynamicDrawUsage); this.geo.setAttribute('position', this.p); this.geo.setAttribute('aD', this.d); this.geo.setDrawRange(0, 0);
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, uniforms: { uZeit: { value: 0 } },
      vertexShader: 'attribute vec3 aD; uniform float uZeit; varying vec2 vA; varying vec3 vW; void main() { vA = vec2( aD.x * smoothstep( 26.0, 8.0, uZeit - aD.y ), aD.z ); vW = position; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1.0 ); }',
      fragmentShader: /* glsl */ `varying vec2 vA; varying vec3 vW; float h( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
        void main() { float r = smoothstep( 1.0, 0.55, abs( vA.y ) ) * ( 0.93 + 0.07 * cos( vA.y * 12.0 ) ), k = 0.8 + 0.2 * h( floor( vW.xz * 16.0 ) ); gl_FragColor = vec4( vec3( 0.006 ), vA.x * r * k ); 
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; this.mesh.name = 'spuren'; this.mesh.visible = false;
  }
  /** Rad `k` (0…7) steht bei (x,y,z) und rutscht mit `staerke`; `r` zeigt quer zur Spur. */
  rad(k: number, x: number, y: number, z: number, r: THREE.Vector3, staerke: number): void {
    const a = this.rand, o = k * 8, b = 0.15;
    if (staerke < 0.02) { a[o + 7] = 0; return; }
    const lx = x - r.x * b, ly = y - r.y * b, lz = z - r.z * b, rx = x + r.x * b, ry = y + r.y * b, rz = z + r.z * b;
    if (a[o + 7]) {
      const dx = lx - a[o], dy = ly - a[o + 1], dz = lz - a[o + 2], q = dx * dx + dy * dy + dz * dz;
      if (q < 0.12) return;
      if (q < 9) {
        const i = this.i, P = this.p.array as Float32Array, D = this.d.array as Float32Array, c = i * 12;
        for (let n = 0; n < 6; n++) P[c + n] = a[o + n];
        P[c + 6] = lx; P[c + 7] = ly; P[c + 8] = lz; P[c + 9] = rx; P[c + 10] = ry; P[c + 11] = rz;
        for (let n = 0; n < 4; n++) { D[c + n * 3] = n < 2 ? a[o + 6] : staerke; D[c + n * 3 + 1] = this.zeit; D[c + n * 3 + 2] = n & 1 ? 1 : -1; }
        this.p.addUpdateRange(c, 12); this.d.addUpdateRange(c, 12); this.p.needsUpdate = this.d.needsUpdate = true;
        this.i = (i + 1) % this.grenze; this.voll = Math.min(this.grenze, Math.max(this.voll, i + 1)); this.geo.setDrawRange(0, this.voll * 6); this.mesh.visible = true;
      } else staerke = 0.02;
    } else staerke = 0.02; // weich beginnen
    a[o] = lx; a[o + 1] = ly; a[o + 2] = lz; a[o + 3] = rx; a[o + 4] = ry; a[o + 5] = rz; a[o + 6] = staerke; a[o + 7] = 1;
  }
  vorher(): void { this.p.clearUpdateRanges(); this.d.clearUpdateRanges(); }
  update(dt: number): void { this.zeit += dt; this.mat.uniforms.uZeit.value = this.zeit; }
  leeren(): void { this.i = this.voll = 0; this.rand.fill(0); this.geo.setDrawRange(0, 0); this.mesh.visible = false; }
  dispose(): void { this.geo.dispose(); this.mat.dispose(); }
}

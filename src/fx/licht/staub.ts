import * as THREE from 'three';
import { GLSL_FENSTER, LL } from './kern.ts';

/** Feine Staubkörnchen, die nur im Sonnenstrahl aufleuchten. Läuft ganz auf der Grafikkarte, in einem Würfel um die Kamera. */
export class Staub {
  readonly punkte: THREE.Points;
  private mat: THREE.ShaderMaterial;
  constructor(n: number, farbe: THREE.Color) {
    const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), a = new Float32Array(n);
    let s = 7; const z = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) { p[i * 3] = z(); p[i * 3 + 1] = z(); p[i * 3 + 2] = z(); a[i] = z(); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aZ', new THREE.BufferAttribute(a, 1));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uLL: { value: LL }, uZeit: { value: 0 }, uFarbe: { value: farbe }, uPx: { value: 500 } },
      vertexShader: /* glsl */ `
        ${GLSL_FENSTER}
        attribute float aZ; uniform float uZeit, uPx; varying float vA;
        void main() {
          const float W = 90.0;
          vec3 p = position * W + vec3( sin( uZeit * 0.11 + aZ * 40.0 ) * 2.5, -uZeit * ( 0.25 + aZ * 0.35 ) + sin( uZeit * 0.2 + aZ * 90.0 ), cos( uZeit * 0.13 + aZ * 70.0 ) * 2.5 );
          p = mod( p - cameraPosition, W ) - W * 0.5 + cameraPosition;
          vec4 v = viewMatrix * vec4( p, 1.0 ); float d = length( v.xyz );
          vA = llFenster( p ) * smoothstep( 45.0, 25.0, d ) * smoothstep( 1.5, 5.0, d ) * ( 0.35 + 0.65 * abs( sin( uZeit * ( 0.5 + aZ ) + aZ * 50.0 ) ) );
          gl_Position = projectionMatrix * v;
          float g = uPx * ( 0.02 + aZ * 0.035 ) / d; gl_PointSize = max( 1.5, g ); vA *= min( 1.0, g * g / 2.25 );
          if ( vA < 0.004 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uFarbe; varying float vA;
        void main() { float r = length( gl_PointCoord - 0.5 ) * 2.0; gl_FragColor = vec4( uFarbe * vA * smoothstep( 1.0, 0.1, r ), 1.0 );
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.punkte = new THREE.Points(g, this.mat); this.punkte.frustumCulled = false; this.punkte.renderOrder = 20; this.punkte.name = 'staub';
  }
  update(zeit: number, hoehePx: number, cam: THREE.Camera): void { const u = this.mat.uniforms; u.uZeit.value = zeit; u.uPx.value = hoehePx * cam.projectionMatrix.elements[5] * 0.5; }
  dispose(): void { this.punkte.geometry.dispose(); this.mat.dispose(); }
}

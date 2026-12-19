import * as THREE from 'three';

/**
 * Das Fernsehprogramm: fünf gemalte Nachtprogramm-Szenen, die weich ineinander übergehen. Alles hängt nur von der Zeit ab, deshalb
 * zeigen Bildschirm, Lichtschein und Spiegelungen immer dasselbe. Helligkeit schwankt höchstens mit gut 1 Hz und wenigen Prozent,
 * es gibt keine harten Schnitte (Fotosensibilität).
 */
type C = [number, number, number];
/** Himmel oben, Horizont, unten, Sonne/Akzent (linear), Art der Szene. */
const SZENEN: { o: C; m: C; u: C; s: C; art: number }[] = [
  { o: [0.06, 0.2, 0.62], m: [0.55, 0.8, 1.15], u: [0.05, 0.13, 0.24], s: [1.6, 1.5, 1.2], art: 0 },
  { o: [0.03, 0.22, 0.5], m: [0.1, 0.62, 0.9], u: [0.02, 0.2, 0.42], s: [0.7, 1.4, 1.6], art: 1 },
  { o: [0.1, 0.12, 0.42], m: [0.95, 0.5, 0.62], u: [0.1, 0.1, 0.3], s: [1.8, 1.0, 0.6], art: 2 },
  { o: [0.05, 0.1, 0.34], m: [0.3, 0.55, 1.05], u: [0.04, 0.07, 0.18], s: [1.5, 1.25, 0.7], art: 3 },
  { o: [0.12, 0.34, 0.6], m: [0.75, 0.95, 1.0], u: [0.08, 0.26, 0.2], s: [1.5, 1.5, 1.3], art: 0 },
];
const DAUER = 9, BLENDE = 1.6, weich = (t: number) => t * t * (3 - 2 * t);
const a3 = () => new THREE.Vector3();
/** Gemeinsame Uniforms: Farben des Programms und Schein des Kaminfeuers. */
export const programm = {
  uTvO: { value: a3() }, uTvM: { value: a3() }, uTvU: { value: a3() }, uTvS: { value: a3() }, uTvArt: { value: new THREE.Vector3() }, uTvZeit: { value: 0 }, uFeuer: { value: 1 },
};
export function programmStellen(zeit: number): void {
  const n = SZENEN.length, k = Math.floor(zeit / DAUER), t = zeit - k * DAUER, m = t > DAUER - BLENDE ? weich((t - DAUER + BLENDE) / BLENDE) : 0, A = SZENEN[((k % n) + n) % n], B = SZENEN[(((k + 1) % n) + n) % n];
  const h = 1 + 0.09 * Math.sin(zeit * 2.3) + 0.07 * Math.sin(zeit * 5.1 + 1.3) + 0.05 * Math.sin(zeit * 7.3 + 0.4), f = (z: THREE.Vector3, x: C, y: C, q = h) => z.set(x[0] + (y[0] - x[0]) * m, x[1] + (y[1] - x[1]) * m, x[2] + (y[2] - x[2]) * m).multiplyScalar(q);
  f(programm.uTvO.value, A.o, B.o); f(programm.uTvM.value, A.m, B.m); f(programm.uTvU.value, A.u, B.u); f(programm.uTvS.value, A.s, B.s); programm.uTvArt.value.set(A.art, B.art, m); programm.uTvZeit.value = zeit;
  programm.uFeuer.value = 1 + 0.13 * Math.sin(zeit * 3.1) + 0.09 * Math.sin(zeit * 6.7 + 2) + 0.06 * Math.sin(zeit * 8.9 + 0.7);
}
/** Mittlere Farbe des Bildes, für das Licht im Raum. */
export function tvFarbe(z: THREE.Color): THREE.Color { const { uTvO: o, uTvM: m, uTvU: u } = programm; return z.setRGB((o.value.x + 1.3 * m.value.x + u.value.x) / 3.3, (o.value.y + 1.3 * m.value.y + u.value.y) / 3.3, (o.value.z + 1.3 * m.value.z + u.value.z) / 3.3); }

const RAUSCHEN = /* glsl */ `
float h2( vec2 p ) { p = fract( p * vec2( 123.34, 345.45 ) ); p += dot( p, p + 34.345 ); return fract( p.x * p.y ); }
float n2( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h2( i ), h2( i + vec2( 1, 0 ) ), f.x ), mix( h2( i + vec2( 0, 1 ) ), h2( i + vec2( 1, 1 ) ), f.x ), f.y ); }
float f2( vec2 p ) { return n2( p ) * 0.55 + n2( p * 2.03 + 7.1 ) * 0.28 + n2( p * 4.1 + 3.7 ) * 0.17; }
`;
/** Beim Fotografieren der Umgebung (quadratische Aufnahme mit 90°) dunkler: der Boden spiegelt das laufende Bild selbst. */
const fotoDunkel = (m: THREE.ShaderMaterial, wert: number): THREE.Object3D['onBeforeRender'] => (_r, _s, c) => { const p = c as THREE.PerspectiveCamera; m.uniforms.uFoto.value = p.isPerspectiveCamera && p.aspect === 1 && p.fov === 90 ? wert : 1; m.uniformsNeedUpdate = true; };

export function bildschirm(): THREE.Mesh {
  const m = new THREE.ShaderMaterial({
    uniforms: { ...programm, uFoto: { value: 1 } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: /* glsl */ `varying vec2 vUv; uniform vec3 uTvO, uTvM, uTvU, uTvS, uTvArt; uniform float uTvZeit, uFoto; ${RAUSCHEN}
vec3 himmel( vec2 p, float h ) { return mix( uTvM, uTvO, smoothstep( h, 1.0, p.y ) ); }
vec3 szene( float art, vec2 p ) {
  float t = uTvZeit; vec3 c;
  if ( art < 0.5 ) {
    c = himmel( p, 0.35 ); float d = length( ( p - vec2( 0.68, 0.7 ) ) * vec2( 1.77, 1.0 ) ); c += uTvS * ( smoothstep( 0.075, 0.06, d ) + 0.25 * exp( -d * 7.0 ) ); c = mix( c, uTvM * 1.2, 0.35 * smoothstep( 0.5, 0.75, f2( p * vec2( 3.0, 9.0 ) + t * 0.05 ) ) );
    for ( int i = 0; i < 4; i ++ ) { float k = float( i ), y = 0.56 - k * 0.13 + ( f2( vec2( p.x * ( 2.2 + k ) + k * 9.3 + t * 0.012 * ( k + 1.0 ), k ) ) - 0.5 ) * ( 0.42 - k * 0.06 ); c = mix( c, mix( uTvM * 0.75, uTvU, ( k + 1.0 ) / 4.0 ) * ( 0.75 + 0.5 * p.y ), smoothstep( y + 0.004, y - 0.004, p.y ) ); }
  } else if ( art < 1.5 ) {
    c = mix( uTvU, uTvM, pow( p.y, 1.4 ) ); for ( int i = 0; i < 3; i ++ ) { float k = float( i ); c += uTvS * 0.16 * p.y * pow( n2( vec2( ( p.x + p.y * 0.35 ) * ( 9.0 + k * 5.0 ) + t * 0.2 * ( k - 1.0 ), k * 4.0 ) ), 3.0 ); }
    for ( int i = 0; i < 7; i ++ ) { float k = float( i ), x = fract( h2( vec2( k, 3.0 ) ) + t * ( 0.02 + 0.015 * h2( vec2( k, 9.0 ) ) ) ) * 1.3 - 0.15, g = 0.02 + 0.03 * h2( vec2( k, 5.0 ) ); vec2 q = ( p - vec2( x, 0.25 + 0.55 * h2( vec2( k, 1.0 ) ) + 0.02 * sin( t + k ) ) ) / g * vec2( 1.77, 2.6 ); float f = length( q ) - 1.0; float s = max( abs( q.y ) * 0.9 - ( -q.x - 0.75 ) * 0.8, -q.x - 1.75 ); if ( q.x < -0.7 ) f = min( f, s ); c = mix( c, uTvU * 0.4 + uTvS * 0.25 * step( 0.15, q.y ), smoothstep( 0.12, 0.0, f ) ); }
    float y = 0.14 + 0.08 * f2( vec2( p.x * 5.0, 2.0 ) ); c = mix( c, uTvU * 0.3, smoothstep( y + 0.01, y - 0.01, p.y ) );
  } else if ( art < 2.5 ) {
    c = himmel( p, 0.42 ); float d = length( ( p - vec2( 0.4, 0.5 ) ) * vec2( 1.77, 1.0 ) ); c += uTvS * ( smoothstep( 0.12, 0.11, d ) + 0.3 * exp( -d * 5.0 ) );
    if ( p.y < 0.42 ) { float w = n2( vec2( p.x * 18.0 / ( 0.5 - p.y ), p.y * 90.0 / ( 0.6 - p.y ) + t * 0.8 ) ); c = mix( uTvM * 0.7, uTvU, smoothstep( 0.42, 0.0, p.y ) ); c += uTvS * smoothstep( 0.62, 0.8, w ) * exp( -abs( p.x - 0.4 ) * ( 7.0 - p.y * 5.0 ) ); }
    vec2 q = p - vec2( 0.2 + 0.5 * fract( t * 0.006 + 0.3 ), 0.425 ); c = mix( c, uTvU * 0.25, step( abs( q.y ), 0.012 ) * step( abs( q.x ), 0.05 - q.y ) + step( 0.0, q.y ) * step( q.y, 0.16 ) * step( abs( q.x + 0.012 ), ( 0.16 - q.y ) * 0.22 ) );
  } else {
    c = himmel( p, 0.2 ); for ( int i = 0; i < 3; i ++ ) { float k = float( i ), x = p.x * ( 11.0 + k * 5.0 ) + t * 0.05 * ( k + 1.0 ) + k * 13.0, b = floor( x ), y = 0.62 - k * 0.15 - 0.3 * h2( vec2( b, k ) ) * ( 1.0 - k * 0.2 ); if ( p.y < y ) { c = mix( uTvM * 0.35, uTvU * 0.6, ( k + 1.0 ) / 3.0 ); vec2 q = vec2( fract( x ) * 5.0, p.y * ( 46.0 - k * 8.0 ) ); c += uTvS * step( 0.62, h2( floor( q ) + b * 7.0 + k ) ) * step( 0.25, fract( q.x ) ) * step( 0.35, fract( q.y ) ) * ( 0.35 + 0.2 * k ); } }
  }
  return c;
}
void main() {
  vec2 p = vUv; vec3 c = szene( uTvArt.x, p ); if ( uTvArt.z > 0.0 ) c = mix( c, szene( uTvArt.y, p ), uTvArt.z );
  vec2 r = abs( p - 0.5 ) * 2.0; c *= 1.0 - 0.25 * pow( max( r.x, r.y ), 6.0 );
  gl_FragColor = vec4( c * 1.75 * uFoto, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
  const s = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); s.name = 'bildschirm'; s.onBeforeRender = fotoDunkel(m, 0.3); return s;
}
/** Weicher Schein des Fernsehers auf der Wand dahinter; Fläche ist doppelt so groß wie das Bild. */
export function wandschein(): THREE.Mesh {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...programm }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: /* glsl */ `varying vec2 vUv; uniform vec3 uTvO, uTvM, uTvU;
void main() { vec2 p = ( vUv - 0.5 ) * vec2( 2.0, 2.0 ), d = max( abs( p ) - vec2( 0.5 ), 0.0 ) * vec2( 1.0, 0.75 ); float f = exp( -length( d ) * 6.5 ) * smoothstep( 1.0, 0.7, max( abs( p.x ), abs( p.y ) ) );
  gl_FragColor = vec4( mix( uTvU * 1.5 + uTvM * 0.3, uTvO + uTvM * 0.4, smoothstep( -0.6, 0.6, p.y ) ) * f * 0.5, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
  const s = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); s.name = 'wandschein'; s.renderOrder = 2; return s;
}
/** Flammen im Kamin: drei hintereinander stehende Flächen. */
export function flammen(): THREE.Mesh {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { ...programm }, vertexShader: 'attribute float lage; varying vec2 vUv; varying float vL; void main() { vUv = uv; vL = lage; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: /* glsl */ `varying vec2 vUv; varying float vL; uniform float uTvZeit, uFeuer; ${RAUSCHEN}
void main() {
  float t = uTvZeit, x = vUv.x, y = vUv.y; vec2 q = vec2( x * 15.0 + vL * 17.0, y * 2.2 - t * 1.15 ); float w = f2( q + vec2( 0.0, f2( q * 1.7 + t * 0.3 ) ) );
  float rand = smoothstep( 0.0, 0.14, x ) * smoothstep( 1.0, 0.86, x ), hoch = ( 0.16 + 0.95 * f2( vec2( x * 8.0 + vL * 5.0, t * 0.55 + vL * 9.0 ) ) ) * rand, a = smoothstep( hoch, hoch * 0.25, y + ( w - 0.5 ) * 0.55 * ( 0.3 + y ) );
  vec3 c = mix( vec3( 1.0, 0.16, 0.015 ), vec3( 1.0, 0.62, 0.2 ), smoothstep( 0.25, 0.95, a * ( 1.15 - y ) ) ); a *= smoothstep( 0.0, 0.1, y ) * ( 0.55 + 0.45 * w );
  gl_FragColor = vec4( c * a * a * 1.2 * uFeuer, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
  const g = new THREE.BufferGeometry(), pos: number[] = [], uv: number[] = [], la: number[] = [], ix: number[] = []; for (let k = 0; k < 3; k++) { const z = (k - 1) * 0.5, b = pos.length / 3, w = 0.5 - Math.abs(k - 1) * 0.06; pos.push(-w, 0, z, w, 0, z, w, 1, z, -w, 1, z); uv.push(0, 0, 1, 0, 1, 1, 0, 1); for (let i = 0; i < 4; i++) la.push(k / 3); ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('lage', new THREE.Float32BufferAttribute(la, 1)); g.setIndex(ix); const s = new THREE.Mesh(g, m); s.name = 'flammen'; s.renderOrder = 3; return s;
}

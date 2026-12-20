import * as THREE from 'three';
import { GLSL_COMIC, type Comic } from '../comic/stoff.ts';

/** Sternenhimmel ohne Horizont: Violett bis Blau, zwei Nebelbänder in Pink und Türkis mit weichen Comic-Stufen, Funkelsterne und eine Spiralgalaxie. */
export function weltall(c: Comic, fein: boolean): THREE.Mesh {
  const m = c.merke(new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: c.uniforms,
    vertexShader: 'varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * vec4( mat3( viewMatrix ) * position, 1.0 ); gl_Position = p.xyww; }',
    fragmentShader: /* glsl */ `varying vec3 vD; uniform float uZeit; ${GLSL_COMIC}
/** Runder Stern mit Strahlenkreuz je Feld. */
float stern( vec2 p, float dichte, float r, float strahl, float saat ) {
  vec2 i = floor( p ), g = fract( p ) - 0.5 - ( vec2( cZufall( i + 1.3 + saat ), cZufall( i + 2.9 ) ) - 0.5 ) * 0.5; float z = cZufall( i + saat ); if ( z > dichte ) return 0.0;
  z = cZufall( i + 7.7 ); float t = 0.7 + 0.3 * sin( uZeit * ( 1.0 + 2.0 * z ) + z * 40.0 ), k = r * ( 0.5 + 0.8 * z ) * t, d = length( g ); g = abs( g );
  return max( 1.0 - smoothstep( k * 0.7, k, d ), strahl * ( 1.0 - smoothstep( 0.0, 1.0, ( g.x * g.y * 260.0 + max( g.x, g.y ) * 2.6 ) / ( k * 13.0 ) ) ) );
}
void main() {
  vec3 d = normalize( vD ); float y = d.y;
  vec3 f = mix( vec3( 0.16, 0.05, 0.42 ), vec3( 0.035, 0.05, 0.36 ), smoothstep( -0.1, 0.75, y ) ); f = mix( f, vec3( 0.02, 0.10, 0.40 ), smoothstep( 0.0, -0.8, y ) );
  // Nebelband schräg um den ganzen Himmel
  vec3 ax = normalize( vec3( 0.38, 0.86, -0.34 ) ); float b = dot( d, ax ), hof = exp( -b * b * 7.0 );
  vec2 q = d.xz * 2.1 + d.y * vec2( 1.3, -0.9 ) + vec2( uZeit * 0.002, 0.0 ); float n = cWolkig( q * 1.6 + 1.4 * cRausch( q * 1.1 + 4.0 ) ), n2 = cWolkig( q.yx * 1.9 + 11.0 + cRausch( q * 1.5 ) );
  float a = n * 0.75 + hof * 0.42, t = n2 * 0.8 + exp( -( b - 0.24 ) * ( b - 0.24 ) * 9.0 ) * 0.3;
  f = mix( f, vec3( 0.34, 0.08, 0.62 ), smoothstep( 0.5, 0.62, a ) * 0.75 ); f = mix( f, vec3( 0.78, 0.13, 0.62 ), smoothstep( 0.64, 0.74, a ) * 0.75 ); f = mix( f, vec3( 1.0, 0.42, 0.62 ), smoothstep( 0.79, 0.86, a ) * 0.7 );
  f = mix( f, vec3( 0.03, 0.34, 0.72 ), smoothstep( 0.56, 0.66, t ) * 0.62 ); f = mix( f, vec3( 0.08, 0.70, 0.80 ), smoothstep( 0.69, 0.76, t ) * 0.55 );
  // Spiralgalaxie
  { vec3 z = normalize( vec3( 0.55, 0.42, 0.72 ) ), u = normalize( cross( vec3( 0.2, 1.0, 0.0 ), z ) ), v = cross( z, u ); if ( dot( d, z ) > 0.8 ) { vec2 p = vec2( dot( d, u ), dot( d, v ) * 2.1 ); p = mat2( 0.88, -0.48, 0.48, 0.88 ) * p; float r = length( p ), w = atan( p.y, p.x ), arm = sin( w * 2.0 - log( r + 0.01 ) * 5.0 - uZeit * 0.05 );
    f = mix( f, mix( vec3( 0.35, 0.5, 1.0 ), vec3( 1.0, 0.62, 0.9 ), smoothstep( 0.26, 0.05, r ) ), smoothstep( 0.0, 0.35, arm ) * smoothstep( 0.3, 0.16, r ) * 0.85 ); f = mix( f, vec3( 1.0, 0.93, 0.75 ), 1.0 - smoothstep( 0.035, 0.07, r ) ); } }
  // Sterne auf den sechs Würfelseiten, so gibt es keine Naht und keine Pole
  vec3 k = abs( d ); vec2 s = k.x > k.y && k.x > k.z ? d.yz / d.x : k.y > k.z ? d.xz / d.y : d.xy / d.z; float seite = k.x > k.y && k.x > k.z ? sign( d.x ) : k.y > k.z ? 3.0 + sign( d.y ) : 6.0 + sign( d.z );
  float st = stern( s * 9.0 + seite * 17.0, 0.34, 0.075, 1.0, 0.0 ); f += mix( vec3( 1.0, 0.9, 0.6 ), vec3( 0.7, 0.95, 1.0 ), cZufall( floor( s * 9.0 + seite * 17.0 ) ) ) * st;
  f += vec3( 0.85, 0.85, 1.0 ) * stern( s * 26.0 + seite * 31.0, 0.5, 0.1, 0.0, 3.0 ) * 0.9;${fein ? ' f += vec3( 0.75, 0.7, 1.0 ) * stern( s * 58.0 + seite * 13.0, 0.4 + 0.4 * hof, 0.14, 0.0, 5.0 ) * 0.55;' : ''}
  // Sonne: kleine Scheibe mit Höfen
  float so = dot( d, uSonnenort ); f += uSonne * ( smoothstep( 0.9945, 0.9952, so ) * 1.2 + smoothstep( 0.986, 0.9875, so ) * 0.16 + smoothstep( 0.968, 0.97, so ) * 0.09 + pow( max( so, 0.0 ), 24.0 ) * 0.12 );
  gl_FragColor = vec4( f * 1.25, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  }));
  const k = new THREE.Mesh(new THREE.IcosahedronGeometry(10, 3), m); k.name = 'himmel'; k.frustumCulled = false; k.renderOrder = 4; k.matrixAutoUpdate = false; return k;
}

import * as THREE from 'three';
import { GLSL_HIMMEL } from './sonne.ts';

/** Wolken auf zwei gedachten Ebenen: hohe Schleier und flache Bänke überm Horizont, von der Sonne angeschienen. Alpha = Deckung. */
export const GLSL_WOLKEN = /* glsl */ `
uniform sampler2D tRausch;
float kBank( vec2 q ) { return texture2D( tRausch, q ).r * 0.6 + texture2D( tRausch, q * 3.1 + 0.37 ).g * 0.28 + texture2D( tRausch, q * 8.7 + 0.11 ).g * 0.12; }
vec4 kWolken( vec3 d, float zeit ) {
  if ( d.y < 0.004 ) return vec4( 0.0 );
  float a = kSeite( d ), c = max( dot( d, kSonne ), 0.0 );
  vec2 p = d.xz / ( d.y + 0.13 ); vec2 q = vec2( p.x * 0.83 - p.y * 0.56, p.x * 0.56 + p.y * 0.83 ) * vec2( 0.052, 0.12 ) + zeit * 0.00035;
  float n = texture2D( tRausch, q ).b * 0.62 + texture2D( tRausch, q * 2.9 + 0.2 ).b * 0.26 + texture2D( tRausch, q * 7.3 ).g * 0.12;
  float s = smoothstep( 0.44, 0.86, n ) * 0.62 * smoothstep( 0.03, 0.2, d.y );
  vec3 sf = mix( mix( vec3( 0.72, 0.66, 0.78 ), vec3( 1.35, 0.92, 0.74 ), a ), vec3( 2.3, 1.35, 0.72 ), pow( c, 5.0 ) );
  p = d.xz / ( d.y + 0.055 ) * 0.041 + zeit * 0.0002 + vec2( 0.31, 0.64 );
  float m = kBank( p ), hin = kBank( p + normalize( kSonne.xz ) * 0.014 ), b = smoothstep( 0.515, 0.64, m ) * smoothstep( 0.012, 0.05, d.y ) * ( 1.0 - smoothstep( 0.2, 0.55, d.y ) );
  float licht = clamp( ( m - hin ) * 7.0 + 0.45, 0.0, 1.0 ); licht = licht * 0.75 + 0.25 * ( 1.0 - smoothstep( 0.6, 0.78, m ) );
  vec3 bf = mix( mix( vec3( 0.36, 0.36, 0.50 ), vec3( 0.52, 0.37, 0.40 ), a ), mix( vec3( 1.05, 0.72, 0.62 ), vec3( 2.9, 1.5, 0.68 ), pow( a, 3.0 ) ), licht ) + vec3( 2.2, 1.1, 0.4 ) * pow( c, 22.0 ) * ( 1.0 - b * 0.7 );
  return vec4( mix( sf, bf, b ), 1.0 - ( 1.0 - s ) * ( 1.0 - b * 0.94 ) );
}
`;

/** Himmelskugel: immer hinter allem, dreht und bewegt sich nicht mit. Für das Umgebungsbild bleibt die Sonnenscheibe weg, sie kommt schon als Licht. */
export function himmel(rauschen: THREE.Texture): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { tRausch: { value: rauschen }, uZeit: { value: 0 }, uFoto: { value: 0 } },
    vertexShader: 'varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * vec4( mat3( viewMatrix ) * position, 1.0 ); gl_Position = p.xyww; }',
    fragmentShader: /* glsl */ `varying vec3 vD; uniform float uZeit, uFoto; ${GLSL_HIMMEL} ${GLSL_WOLKEN}
void main() {
  vec3 d = normalize( vD ), f = kLuft( d ); vec4 w = kWolken( d, uZeit ); float c = dot( d, kSonne );
  f = mix( f, w.rgb, w.a ); f += ( 1.0 - uFoto ) * ( 1.0 - w.a * 0.75 ) * vec3( 42.0, 23.0, 9.0 ) * smoothstep( 0.999855, 0.999895, c );
  f = mix( f, kDunst( d ), exp( -max( d.y, 0.0 ) * 34.0 ) * 0.85 );
  if ( d.y < 0.0 ) f = mix( kDunst( d ), vec3( 0.09, 0.13, 0.16 ), smoothstep( 0.0, -0.5, d.y ) );
  gl_FragColor = vec4( f, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
  const k = new THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>(new THREE.IcosahedronGeometry(10, 3), m); k.name = 'himmel'; k.frustumCulled = false; k.renderOrder = 4; k.matrixAutoUpdate = false;
  k.onBeforeRender = (_r, _s, cam) => { const c = cam as THREE.PerspectiveCamera; m.uniforms.uFoto.value = c.fov === 90 && c.aspect === 1 ? 1 : 0; m.uniformsNeedUpdate = true; };
  return k;
}

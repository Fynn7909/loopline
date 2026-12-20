import * as THREE from 'three';
import { GLSL_COMIC, type Comic } from './stoff.ts';

/**
 * Himmelskugel mit Farbverlauf (Farben aus dem `Comic`), großer Sonnenscheibe und Reihen runder Comic-Wolken über dem Horizont.
 *   const h = himmel(comic, { wolken: 0xfff0f4, wolkenschatten: 0xd6a8dc });  group.add(h);
 * `extra` ist GLSL und darf `vec3 f` in Richtung `vec3 d` ändern (Sterne, Planeten, Asche …). Steht fest, bewegt sich nicht mit der Kamera.
 */
export interface HimmelOpt { wolken?: THREE.ColorRepresentation; wolkenschatten?: THREE.ColorRepresentation; /** 0 = keine, 1 = normal. */ menge?: number; /** Sonnenscheibe, 0 = keine. */ sonne?: number; extra?: string; kopf?: string; uniforms?: Record<string, THREE.IUniform> }
export function himmel(c: Comic, o: HimmelOpt = {}): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const m = c.merke(new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { ...c.uniforms, uWolke: { value: new THREE.Color(o.wolken ?? 0xffffff) }, uWolkeS: { value: new THREE.Color(o.wolkenschatten ?? 0xb9a4e0) }, uMenge: { value: o.menge ?? 1 }, uScheibe: { value: o.sonne ?? 1 }, ...o.uniforms },
    vertexShader: 'varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * vec4( mat3( viewMatrix ) * position, 1.0 ); gl_Position = p.xyww; }',
    fragmentShader: /* glsl */ `varying vec3 vD; uniform float uZeit, uMenge, uScheibe; uniform vec3 uWolke, uWolkeS; ${GLSL_COMIC} ${o.kopf ?? ''}
/** Eine Reihe Haufenwolken: Kreise im Raster, der vorderste bestimmt Licht und Kante. w = Winkel × Anzahl. */
vec4 cReihe( float w, float y, float hoch, float saat ) {
  vec4 r = vec4( 0.0 ); float n = floor( w ), vorn = -1.0;
  for ( float k = -2.0; k <= 2.0; k ++ ) for ( float j = 0.0; j < 3.0; j ++ ) {
    float i = n + k, z = cZufall( vec2( i, saat + j ) ), da = cRausch( vec2( i * 0.31, saat ) ); if ( da < 0.36 ) continue;
    vec2 m = vec2( i + 0.5 + ( z - 0.5 ) * 0.9, ( j * 0.44 + ( z - 0.5 ) * 0.4 ) * smoothstep( 0.36, 0.7, da ) ); float ra = ( 0.95 - j * 0.2 ) * ( 0.6 + 0.6 * cZufall( vec2( i + 9.0, saat + j ) ) );
    vec2 q = vec2( w, y / hoch ) - m; float e = length( q ) / ra, v = 3.0 - j + z * 0.8;
    if ( e < 1.0 && v > vorn ) { vorn = v; float h = q.y / ra * 0.75 + q.x / ra * 0.3; r = vec4( smoothstep( -0.15, 0.2, h ) * 0.6 + smoothstep( 0.35, 0.6, h ) * 0.4, smoothstep( 0.8, 1.0, e ) * smoothstep( -0.1, 0.6, q.y / ra ), 0.0, 1.0 - smoothstep( 0.965, 1.0, e ) * step( v, 3.2 ) ); }
  }
  return r;
}
void main() {
  vec3 d = normalize( vD ), f = cHimmel( d ); float w = atan( d.z, d.x ) / 6.28318 + 0.5, s = dot( d, uSonnenort );
  f += uSonne * uScheibe * ( smoothstep( 0.9945, 0.9952, s ) * 1.1 + smoothstep( 0.987, 0.9885, s ) * 0.12 + smoothstep( 0.972, 0.974, s ) * 0.07 );
  ${o.extra ?? ''}
  if ( uMenge > 0.0 && d.y < 0.5 && d.y > -0.05 ) for ( float i = 0.0; i < 2.0; i ++ ) {
    float n = i < 0.5 ? 46.0 : 30.0, hoch = ( i < 0.5 ? 0.05 : 0.07 ) * uMenge; vec4 r = cReihe( fract( w + uZeit * ( 0.00012 + i * 0.0001 ) ) * n, d.y - ( i < 0.5 ? 0.085 : 0.005 ), hoch, 11.0 + i * 20.0 );
    vec3 g = mix( uWolkeS, uWolke, r.x ) + uSonne * r.y * 0.12; f = mix( f, mix( g, cHimmel( d ), i < 0.5 ? 0.5 : 0.28 ), r.w );
  }
  if ( d.y < 0.0 ) f = mix( f, uUnten, smoothstep( 0.0, -0.06, d.y ) );
  gl_FragColor = vec4( f, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  }));
  const k = new THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>(new THREE.IcosahedronGeometry(10, 3), m); k.name = 'himmel'; k.frustumCulled = false; k.renderOrder = 4; k.matrixAutoUpdate = false; return k;
}

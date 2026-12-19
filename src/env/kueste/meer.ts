import * as THREE from 'three';
import type { Gelaende, Stufe } from './gelaende.ts';
import { GLSL_WOLKEN } from './himmel.ts';
import { DUNST, GLSL_HIMMEL } from './sonne.ts';

const KARTE = { x: -700, z: -700, w: 1500 };
/** Abstand zur Küste und Strandanteil als kleine Karte; daraus entstehen Gischt und flaches Wasser. */
function kuestenkarte(g: Gelaende): THREE.DataTexture {
  const n = [128, 256, 384][g.s], d = new Uint16Array(n * n * 4), H = THREE.DataUtils.toHalfFloat;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = KARTE.x + (i + 0.5) / n * KARTE.w, z = KARTE.z + (j + 0.5) / n * KARTE.w, o = (j * n + i) * 4; d[o] = H(Math.max(-300, Math.min(60, g.kuestenabstand(x, z)))); d[o + 1] = H(g.strand(x, z)); d[o + 3] = H(1); }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

/** Meer bis zum Horizont: Windwellen und Dünung als Steigungen, Himmel als Spiegelbild, Glitzerbahn der Sonne, Gischt an der Küste. */
export function meer(g: Gelaende, wellen: THREE.Texture, rauschen: THREE.Texture): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const s: Stufe = g.s, ringe = [0, 60, 140, 260, 420, 600, 800, 1050, 1400, 1900, 2500, 3600, 6000, 14000], seg = [32, 48, 72][s], pos: number[] = [], idx: number[] = [];
  ringe.forEach((r, j) => { for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); if (j && i < seg) { const p = (j - 1) * (seg + 1) + i, q = j * (seg + 1) + i; idx.push(p, p + 1, q, p + 1, q + 1, q); } } });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    defines: s ? { FEIN: s } : {}, uniforms: { tRausch: { value: rauschen }, tWellen: { value: wellen }, tKueste: { value: kuestenkarte(g) }, uZeit: { value: 0 }, uFoto: { value: 0 } },
    // Was hinter der Sichtweite liegt, wird auf die letzte Tiefe geklemmt statt abgeschnitten.
    vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4( position, 1.0 ); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; gl_Position.z = min( gl_Position.z, gl_Position.w * 0.999996 ); }',
    fragmentShader: /* glsl */ `varying vec3 vW; uniform float uZeit; uniform sampler2D tWellen, tKueste; ${GLSL_HIMMEL} ${GLSL_WOLKEN}
void main() {
  vec3 V = cameraPosition - vW; float t = length( V ); V /= t; vec2 p = vW.xz; float z = uZeit;
  vec2 k = ( p - vec2( ${KARTE.x}.0, ${KARTE.z}.0 ) ) / ${KARTE.w}.0; vec4 ku = texture2D( tKueste, clamp( k, 0.0, 1.0 ) ); float d = max( -ku.r, 0.0 ), str = ku.g;
  d = mix( 300.0, d, step( abs( k.x - 0.5 ), 0.5 ) * step( abs( k.y - 0.5 ), 0.5 ) );
  float ruhig = smoothstep( 0.0, 26.0, d ) * 0.65 + 0.35;
  vec2 n = ( texture2D( tWellen, p / 130.0 + vec2( z * 0.010, z * 0.004 ) ).ba - 0.5 ) * 0.85;
  #ifdef FEIN
    n += ( texture2D( tWellen, p.yx / 83.0 + vec2( -z * 0.007, z * 0.013 ) ).ba - 0.5 ) * 0.7;
    n += ( texture2D( tWellen, p / 23.0 + vec2( z * 0.032, -z * 0.018 ) ).rg - 0.5 ) * 0.62;
    n += ( texture2D( tWellen, p.yx / 7.3 + vec2( -z * 0.07, -z * 0.05 ) ).rg - 0.5 ) * 0.42;
  #else
    n += ( texture2D( tWellen, p / 23.0 + vec2( z * 0.032, -z * 0.018 ) ).rg - 0.5 ) * 0.8;
  #endif
  n *= ruhig * 0.62; float weit = smoothstep( 60.0, 1500.0, t ); n *= mix( 1.0, 0.45, weit );
  vec3 N = normalize( vec3( n.x, 1.0, n.y ) ); float mu = max( dot( N, V ), 0.0 );
  float F = 0.02 + 0.98 * pow( 1.0 - mu, 5.0 ) * mix( 1.0, 0.62, weit );
  vec3 R = reflect( -V, N ); R.y = abs( R.y ) + 0.015; R = normalize( R );
  vec3 spiegel = kLuft( R ); 
  #ifdef FEIN
    vec4 w = kWolken( R, z ); spiegel = mix( spiegel, w.rgb, w.a * 0.45 );
  #endif
  // Wasserkörper: tief blaugrün, an der Küste heller, über Sand türkis
  float flach = exp( -d / mix( 13.0, 42.0, str ) ); vec3 tief = mix( vec3( 0.010, 0.040, 0.058 ), vec3( 0.035, 0.150, 0.150 ), flach ); tief = mix( tief, vec3( 0.34, 0.33, 0.24 ), str * smoothstep( 22.0, 0.0, d ) * 0.8 );
  float gegen = pow( max( dot( -V, kSonne ), 0.0 ), 3.0 ); tief += vec3( 0.02, 0.085, 0.07 ) * gegen * max( 0.0, 0.5 + n.x * 2.0 );
  vec3 f = tief * 0.95 * ( 1.0 - F ) + spiegel * F;
  // Glitzerbahn
  vec3 Hh = normalize( V + kSonne ); float nh = max( dot( N, Hh ), 0.0 ), a2 = mix( 0.006, 0.020, weit ), q = nh * nh * ( a2 - 1.0 ) + 1.0, D = a2 / ( 3.14159 * q * q ), Fs = 0.02 + 0.98 * pow( 1.0 - max( dot( V, Hh ), 0.0 ), 5.0 );
  f += min( vec3( 11.0, 6.2, 2.7 ) * D * Fs * 0.42 / max( 0.22, mu + kSonne.y ) * 0.5, vec3( 16.0, 9.0, 4.0 ) );
  // Gischt: Brandungssaum, auslaufende Wellen, einzelne Schaumkronen
  float g1 = texture2D( tRausch, p / 34.0 + vec2( z * 0.006, 0.0 ) ).g;
  #ifdef FEIN
    float s1 = ( texture2D( tRausch, p / 27.0 + vec2( z * 0.010, z * 0.004 ) ).a - 0.2 ) * 1.25, s2 = ( texture2D( tRausch, p.yx / 11.0 - vec2( z * 0.013, z * 0.008 ) ).a - 0.2 ) * 1.25, netz = max( s1 * 0.8, s2 );
    float reihe = 0.5 + 0.5 * sin( d * 0.42 + z * 0.75 + g1 * 9.0 ), saum = exp( -d / mix( 4.5, 9.0, str ) ) * 1.35 + exp( -d / 15.0 ) * smoothstep( 0.72, 1.0, reihe ) * 0.9;
    float gi = smoothstep( 1.0 - saum, 1.35 - saum * 0.8, netz * 0.75 + g1 * 0.55 ) + smoothstep( 0.86, 1.0, g1 + n.x * 0.5 ) * s2 * 0.5 * ( 1.0 - weit );
  #else
    float gi = smoothstep( 0.35, 0.9, exp( -d / 5.0 ) + g1 * 0.45 - 0.1 );
  #endif
  f = mix( f, vec3( 0.95, 0.80, 0.70 ) * 0.95, clamp( gi, 0.0, 0.94 ) );
  f = mix( f, kDunst( -V ), kMenge( ${DUNST.toFixed(6)}, cameraPosition.y, 0.0, t ) );
  gl_FragColor = vec4( f, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
  const o = new THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>(geo, m); o.name = 'meer'; o.position.set(160, 0, 60); o.frustumCulled = false; o.renderOrder = 3; o.updateMatrix(); o.matrixAutoUpdate = false;
  return o;
}

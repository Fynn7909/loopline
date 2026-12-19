import * as THREE from 'three';
import type { Fenster, V3 } from './typen.ts';

/**
 * Licht-Kern: ergänzt die eingebauten three-Materialien (Lambert, Phong, Standard, Physical) um
 *  - Sonne mit naher + ferner Schattenkarte, weich überblendet,
 *  - die Fensteröffnung als exakt gerechnete Maske mit wachsendem Halbschatten,
 *  - Raumlicht aus einer kleinen 3D-Textur (Nischen, Himmelslicht vom Fenster, Abglanz, Lampen),
 *  - weiche Kontaktschatten unter den Autos, die jeder Fläche folgen (auch im Looping).
 * Die Materialien der anderen Bereiche müssen dafür nichts wissen.
 *
 * Alle Werte liegen in einem gemeinsamen Float32Array: three kopiert beim Anlegen eines Materials nur den Verweis,
 * deshalb reicht es, das Feld einmal pro Bild zu beschreiben.
 */
export const MAX_FENSTER = 2, MAX_AUTOS = 4;
const KOPF = 7, AUTO0 = KOPF + MAX_FENSTER * 3, ORT = AUTO0 + MAX_AUTOS * 4, LAMPE = ORT + 3, ANZAHL = LAMPE + 1;
export const LL = new Float32Array(ANZAHL * 4);

/** Raumlicht: R Nischen, G Abglanz der Sonnenflecken, B Himmelslicht vom Fenster, A Lampen. */
export const raumlicht = new THREE.Data3DTexture(new Uint8Array([255, 0, 0, 0]), 1, 1, 1);
raumlicht.format = THREE.RGBAFormat; raumlicht.type = THREE.UnsignedByteType;
raumlicht.minFilter = raumlicht.magFilter = THREE.LinearFilter; raumlicht.unpackAlignment = 1; raumlicht.needsUpdate = true;
// Alle Materialien sollen dieselbe Textur benutzen, nicht je eine Kopie.
raumlicht.clone = () => raumlicht;

const set = (i: number, x: number, y: number, z: number, w: number) => { LL[i * 4] = x; LL[i * 4 + 1] = y; LL[i * 4 + 2] = z; LL[i * 4 + 3] = w; };

export const kern = {
  raum(min: V3, max: V3, nischen: number): void { set(0, ...min, nischen); set(1, 1 / (max[0] - min[0]), 1 / (max[1] - min[1]), 1 / (max[2] - min[2]), LL[7]); },
  proben(n: number): void { LL[7] = n; },
  himmel(c: V3): void { set(2, ...c, LL[11]); },
  abglanz(c: V3): void { set(3, ...c, LL[15]); },
  lampe(c: V3): void { set(4, ...c, LL[19]); },
  /** Spiegelungen auf die Raumwände rechnen: `mitte` ist der Aufnahmeort des Umgebungsbilds. Ohne Raum bleiben sie unendlich fern. */
  spiegelraum(mitte: V3, raum: { min: V3; max: V3 } | null): void { set(ORT, ...mitte, raum ? 1 : 0); if (raum) { set(ORT + 1, ...raum.min, 0); set(ORT + 2, ...raum.max, 0); } },
  /** Ort der Hauptlampe (erster Strahler): Autos werfen dann einen gerechneten Schatten von ihr weg. `null` = keine. */
  hauptlampe(p: V3 | null): void { if (p) set(LAMPE, ...p, 1); else set(LAMPE, 0, 0, 0, 0); },
  /** Punkt, von dem das Himmelslicht kommt. */
  himmelVon(p: V3): void { set(5, ...p, 1); },
  sonne(r: V3, fenster: Fenster[]): void {
    set(6, ...r, Math.min(MAX_FENSTER, fenster.length));
    fenster.slice(0, MAX_FENSTER).forEach((f, i) => {
      const o = KOPF + i * 3;
      set(o, ...f.mitte, f.breite / 2); set(o + 1, ...f.normale, f.hoehe / 2); set(o + 2, f.scheiben[0], f.scheiben[1], f.sprosse / 2, 0);
    });
  },
  /** Standfläche eines Autos: Ursprung am Boden, Achsen der Fläche, Höhe des Autos darüber. */
  auto(i: number, o: THREE.Vector3, fwd: THREE.Vector3, up: THREE.Vector3, right: THREE.Vector3, hoehe: number, staerke: number): void {
    const k = AUTO0 + i * 4;
    set(k, fwd.x, fwd.y, fwd.z, -fwd.dot(o)); set(k + 1, up.x, up.y, up.z, -up.dot(o)); set(k + 2, right.x, right.y, right.z, -right.dot(o)); set(k + 3, hoehe, staerke, 0, 0);
  },
  autoAus(i: number): void { LL[(AUTO0 + i * 4 + 3) * 4 + 1] = 0; },
  reset(): void { LL.fill(0); },
};

/** Fensteröffnung auch für eigene Shader (Lichtstrahlen, Staub). */
export const GLSL_FENSTER = /* glsl */ `
#ifndef LL_FENSTER
#define LL_FENSTER
uniform highp vec4 uLL[ ${ANZAHL} ];
float llSprossen( float x, float halb, float teile, float b, float s ) {
  if ( teile < 1.5 ) return 1.0;
  float w = 2.0 * halb / teile, q = x + halb, d = abs( mod( q + 0.5 * w, w ) - 0.5 * w );
  if ( q < 0.5 * w || q > 2.0 * halb - 0.5 * w ) return 1.0;
  float a = clamp( ( b + s - d ) / ( 2.0 * s ), 0.0, 1.0 );
  return 1.0 - a * min( 1.0, b / s );
}
/** Anteil der Sonnenscheibe, den man von P aus durch die Fenster sieht. */
float llFenster( vec3 P ) {
  int n = int( uLL[ 6 ].w );
  if ( n == 0 ) return 1.0;
  vec3 S = uLL[ 6 ].xyz; float r = 0.0;
  for ( int i = 0; i < n; i ++ ) {
    vec4 c = uLL[ ${KOPF} + i * 3 ], m = uLL[ ${KOPF + 1} + i * 3 ], g = uLL[ ${KOPF + 2} + i * 3 ];
    float t = dot( c.xyz - P, m.xyz ) / min( dot( S, m.xyz ), -1e-3 );
    if ( t <= 0.0 ) return 1.0;
    vec3 q = P + S * t - c.xyz; float u = q.x * m.z - q.z * m.x, s = 0.12 + t * 0.0065;
    vec2 k = clamp( ( vec2( c.w, m.w ) - abs( vec2( u, q.y ) ) + s ) / ( 2.0 * s ), 0.0, 1.0 );
    k = k * k * ( 3.0 - 2.0 * k );
    r += k.x * k.y * llSprossen( u, c.w, g.x, g.z, s ) * llSprossen( q.y, m.w, g.y, g.z, s );
  }
  return min( r, 1.0 );
}
#endif
`;

/**
 * Spiegelungen: Der Blickstrahl wird bis zur Zimmerwand verfolgt und von dort aus im Umgebungsbild nachgeschlagen. So steht das
 * Fenster in Lack und Bahn da, wo es wirklich ist. `llFrei` fragt das Raumlicht ein Stück weit in Spiegelrichtung, ob dort
 * überhaupt offener Raum liegt (unter dem Bett nicht).
 */
const SPIEGEL = /* glsl */ `
${GLSL_FENSTER}
#ifndef LL_RAUM
#define LL_RAUM
uniform highp sampler3D uRaumlicht;
vec3 llOrt( vec3 p ) { return ( ( vec4( p, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz; }
#endif
vec3 llWand( vec3 r ) {
  if ( uLL[ ${ORT} ].w < 0.5 ) return r;
  vec3 a = uLL[ ${ORT + 1} ].xyz, b = uLL[ ${ORT + 2} ].xyz, P = clamp( llOrt( -vViewPosition ), a + 1.0, b - 1.0 );
  vec3 d = mix( r, vec3( 1e-4 ), lessThan( abs( r ), vec3( 1e-4 ) ) ), t = max( ( a - P ) / d, ( b - P ) / d );
  return P + r * min( t.x, min( t.y, t.z ) ) - uLL[ ${ORT} ].xyz;
}
/** Anteil der Spiegelung, der nicht verdeckt ist. N: Normale ohne Feinstruktur (Blickraum). */
float llFrei( vec3 V, vec3 N ) {
  if ( uLL[ 0 ].w <= 0.0 ) return 1.0;
  vec3 R = reflect( -V, N ), w = normalize( ( vec4( R, 0.0 ) * viewMatrix ).xyz ), q = llOrt( -vViewPosition ) + w * 17.0;
  return mix( 1.0, 0.22 + 0.78 * smoothstep( 0.02, 0.7, texture( uRaumlicht, clamp( ( q - uLL[ 0 ].xyz ) * uLL[ 1 ].xyz, 0.0, 1.0 ) ).r ), min( 1.0, uLL[ 0 ].w * 1.35 ) );
}
`;

const PARS = /* glsl */ `
${GLSL_FENSTER}
#ifndef LL_RAUM
#define LL_RAUM
uniform highp sampler3D uRaumlicht;
vec3 llOrt( vec3 p ) { return ( ( vec4( p, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz; }
#endif
float llKasten( vec2 p, vec2 b, float r ) { vec2 d = abs( p ) - b + r; return length( max( d, 0.0 ) ) + min( max( d.x, d.y ), 0.0 ) - r; }
/** x: Verdeckung für Umgebungslicht, y: für die Sonne (nur ohne nahe Schattenkarte). */
vec2 llAutos( vec3 P, vec3 N ) {
  vec2 a = vec2( 1.0 );
  for ( int i = 0; i < ${MAX_AUTOS}; i ++ ) {
    vec4 w = uLL[ ${AUTO0 + 3} + i * 4 ];
    if ( w.y <= 0.0 ) continue;
    vec4 Q = vec4( P, 1.0 ), f = uLL[ ${AUTO0} + i * 4 ], u = uLL[ ${AUTO0 + 1} + i * 4 ], g = uLL[ ${AUTO0 + 2} + i * 4 ];
    vec3 p = vec3( dot( f, Q ), dot( u, Q ), dot( g, Q ) );
    if ( abs( p.x ) > 7.0 || abs( p.z ) > 6.0 || abs( p.y ) > 0.75 ) continue;
    float flach = smoothstep( 0.15, 0.7, dot( N, u.xyz ) ) * ( 1.0 - smoothstep( 0.07, 0.34, p.y ) ) * smoothstep( -0.75, -0.4, p.y );
    float h = w.x, s = 0.62 + h * 0.75;
    float d = llKasten( p.xz, vec2( 2.1, 0.94 ), 0.35 );
    float o = 1.0 - smoothstep( -s * 0.95, s, d ); o *= o * 0.35 + 0.65;
    a.x *= 1.0 - flach * w.y * 0.9 / ( 1.0 + h * 1.5 ) * o;
    #if NUM_DIR_LIGHT_SHADOWS == 1
      vec3 S = uLL[ 6 ].xyz; float sy = max( 0.25, dot( S, u.xyz ) ); vec2 v = vec2( dot( S, f.xyz ), dot( S, g.xyz ) ) / sy;
      float e = llKasten( p.xz + v * ( h + 0.5 ), vec2( 2.0, 0.9 ) + abs( v ) * 0.4, 0.4 );
      a.y *= 1.0 - flach * w.y * ( 1.0 - smoothstep( -0.22 - h * 0.2, 0.22 + h * 0.2, e ) );
    #endif
  }
  return a;
}
#if NUM_SPOT_LIGHTS > 0
/** Schatten der Autos von der Hauptlampe, auf jeder Fläche, auf der sie stehen. */
float llAutoLampe( vec3 P, vec3 N ) {
  float a = 1.0;
  if ( uLL[ ${LAMPE} ].w <= 0.0 ) return a;
  vec3 S = normalize( uLL[ ${LAMPE} ].xyz - P );
  for ( int i = 0; i < ${MAX_AUTOS}; i ++ ) {
    vec4 w = uLL[ ${AUTO0 + 3} + i * 4 ];
    if ( w.y <= 0.0 ) continue;
    vec4 Q = vec4( P, 1.0 ), f = uLL[ ${AUTO0} + i * 4 ], u = uLL[ ${AUTO0 + 1} + i * 4 ], g = uLL[ ${AUTO0 + 2} + i * 4 ];
    vec3 p = vec3( dot( f, Q ), dot( u, Q ), dot( g, Q ) );
    if ( abs( p.x ) > 8.0 || abs( p.z ) > 7.0 || abs( p.y ) > 0.75 ) continue;
    float flach = smoothstep( 0.15, 0.7, dot( N, u.xyz ) ) * ( 1.0 - smoothstep( 0.07, 0.34, p.y ) ) * smoothstep( -0.75, -0.4, p.y );
    float h = w.x, sy = max( 0.28, dot( S, u.xyz ) ); vec2 v = vec2( dot( S, f.xyz ), dot( S, g.xyz ) ) / sy;
    float e = llKasten( p.xz + v * ( h + 0.5 ), vec2( 2.0, 0.9 ) + abs( v ) * 0.4, 0.4 ), s = 0.26 + h * 0.2;
    a *= 1.0 - flach * w.y * 0.94 * ( 1.0 - smoothstep( -s, s, e ) );
  }
  return a;
}
#endif
`;

const SCHATTEN = /* glsl */ `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0 && defined( SHADOWMAP_TYPE_PCF )
float llKarte( sampler2DShadow karte, vec3 c, float bias, vec2 groesse, float radius, int n ) {
  if ( c.z >= 1.0 || any( lessThan( c.xy, vec2( 0.0 ) ) ) || any( greaterThan( c.xy, vec2( 1.0 ) ) ) ) return 1.0;
  float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2, s = 0.0; vec2 r = radius / groesse;
  for ( int k = 0; k < n; k ++ ) s += texture( karte, vec3( c.xy + vogelDiskSample( k, n, phi ) * r, c.z + bias ) );
  return s / float( n );
}
float llSonne( vec3 P ) {
  float f = llFenster( P );
  if ( f <= 0.001 ) return 0.0;
  int n = max( 1, int( uLL[ 1 ].w ) );
  #if NUM_DIR_LIGHT_SHADOWS == 1
    return f * llKarte( directionalShadowMap[ 0 ], vDirectionalShadowCoord[ 0 ].xyz, directionalLightShadows[ 0 ].shadowBias, directionalLightShadows[ 0 ].shadowMapSize, directionalLightShadows[ 0 ].shadowRadius, n );
  #else
    vec3 a = vDirectionalShadowCoord[ 0 ].xyz; vec2 q = abs( a.xy - 0.5 ); float w = smoothstep( 0.41, 0.49, max( q.x, q.y ) ), s = 0.0;
    if ( w < 1.0 ) s += ( 1.0 - w ) * llKarte( directionalShadowMap[ 0 ], a, directionalLightShadows[ 0 ].shadowBias, directionalLightShadows[ 0 ].shadowMapSize, directionalLightShadows[ 0 ].shadowRadius, n );
    if ( w > 0.0 ) s += w * llKarte( directionalShadowMap[ 1 ], vDirectionalShadowCoord[ 1 ].xyz, directionalLightShadows[ 1 ].shadowBias, directionalLightShadows[ 1 ].shadowMapSize, directionalLightShadows[ 1 ].shadowRadius, n );
    return f * s;
  #endif
}
#else
float llSonne( vec3 P ) { return llFenster( P ); }
#endif
`;

const ANFANG = /* glsl */ `
vec3 llP = llOrt( geometryPosition ), llN = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
vec2 llA = llAutos( llP, llN );
`;
const RICHTUNG = /* glsl */ `
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
  DirectionalLight directionalLight;
  // Licht 0 ist die Sonne; weitere Lichter mit Schatten liefern nur ihre Karte.
  directionalLight = directionalLights[ 0 ];
  getDirectionalLightInfo( directionalLight, directLight );
  if ( dot( geometryNormal, directLight.direction ) > -0.2 ) {
    directLight.color *= ( receiveShadow ? llSonne( llP ) : llFenster( llP ) ) * llA.y;
    RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
  }
  #pragma unroll_loop_start
  for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
    #if ( UNROLLED_LOOP_INDEX > 0 ) && ( UNROLLED_LOOP_INDEX >= NUM_DIR_LIGHT_SHADOWS )
      directionalLight = directionalLights[ i ];
      getDirectionalLightInfo( directionalLight, directLight );
      RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
    #endif
  }
  #pragma unroll_loop_end
#endif
`;
const INDIREKT = /* glsl */ `
#if defined( RE_IndirectDiffuse )
{
  vec3 llE = vec3( 0.0 ); float llV = 1.0;
  if ( uLL[ 0 ].w > 0.0 ) {
    vec4 llR = texture( uRaumlicht, clamp( ( llP + llN * 3.5 - uLL[ 0 ].xyz ) * uLL[ 1 ].xyz, 0.0, 1.0 ) );
    llV = mix( 1.0, llR.r, uLL[ 0 ].w );
    float llW = dot( llN, normalize( uLL[ 5 ].xyz - llP ) );
    llE = uLL[ 2 ].xyz * llR.b * max( 0.0, llW * 0.72 + 0.28 ) + uLL[ 3 ].xyz * llR.g * ( 0.75 - 0.35 * llN.y ) + uLL[ 4 ].xyz * llR.a;
  }
  llV *= llA.x;
  irradiance = irradiance * llV + llE * llA.x;
  iblIrradiance *= llV;
  #if defined( RE_IndirectSpecular )
    #if defined( STANDARD ) && defined( USE_ENVMAP )
      // Rauhe Flächen streuen flach einfallendes Licht in ihre eigenen Unebenheiten; sonst wird die Bahn bei flachem Blick weiß und fleckig.
      float llC = saturate( dot( nonPerturbedNormal, geometryViewDir ) ), llH = mix( 1.0, smoothstep( -0.05, 0.42, llC ) * llV * llV, smoothstep( 0.2, 0.45, material.roughness ) );
      radiance *= llFrei( geometryViewDir, nonPerturbedNormal ) * llH * llA.x;
      #ifdef USE_CLEARCOAT
        clearcoatRadiance *= llFrei( geometryViewDir, geometryClearcoatNormal );
      #endif
    #else
      radiance *= mix( llV, 1.0, 0.25 );
    #endif
  #endif
}
#endif
`;

let fertig = false;
/** Einmal beim Laden des Moduls, bevor das erste Material übersetzt wird. */
export function kernEinbauen(): void {
  if (fertig) return; fertig = true;
  const C = THREE.ShaderChunk as Record<string, string>;
  C.lights_pars_begin += PARS;
  C.shadowmap_pars_fragment += SCHATTEN;
  const a = C.lights_fragment_begin, start = a.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )'), ende = a.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )');
  if (start < 0 || ende < 0) throw new Error('Licht-Kern passt nicht zu dieser three-Version');
  const strahler = 'getSpotLightInfo( spotLight, geometryPosition, directLight );', kopf = a.slice(0, start);
  if (!kopf.includes(strahler)) throw new Error('Licht-Kern passt nicht zu dieser three-Version');
  C.lights_fragment_begin = kopf.replace('IncidentLight directLight;', 'IncidentLight directLight;\n' + ANFANG).replace(strahler, strahler + '\n#if UNROLLED_LOOP_INDEX == 0\n  directLight.color *= llAutoLampe( llP, llN );\n#endif\n') + RICHTUNG + a.slice(ende);
  C.lights_fragment_maps += INDIREKT;
  const e = C.envmap_physical_pars_fragment, zeile = 'envMapRotation * reflectVec, roughnessToMip( roughness )';
  if (!e.includes(zeile)) throw new Error('Licht-Kern passt nicht zu dieser three-Version');
  C.envmap_physical_pars_fragment = '#ifdef USE_ENVMAP\n' + SPIEGEL + '\n#endif\n' + e.replace(zeile, 'envMapRotation * llWand( reflectVec ), roughnessToMip( roughness )');
  const dazu = { uLL: { value: LL }, uRaumlicht: { value: raumlicht } };
  Object.assign(THREE.UniformsLib.lights, dazu);
  for (const k of ['lambert', 'phong', 'standard', 'physical', 'toon'] as const) Object.assign(THREE.ShaderLib[k].uniforms, dazu);
}

/** Dieselbe Rechnung wie `llFenster`, für Effekte auf der CPU (ohne Sprossen). */
export function fensterMaske(x: number, y: number, z: number): number {
  const n = LL[27]; if (!n) return 1;
  const sx = LL[24], sy = LL[25], sz = LL[26];
  for (let i = 0; i < n; i++) {
    const o = (KOPF + i * 3) * 4, nx = LL[o + 4], ny = LL[o + 5], nz = LL[o + 6];
    const t = ((LL[o] - x) * nx + (LL[o + 1] - y) * ny + (LL[o + 2] - z) * nz) / Math.min(-1e-3, sx * nx + sy * ny + sz * nz);
    if (t <= 0) return 1;
    const qx = x + sx * t - LL[o], qy = y + sy * t - LL[o + 1], qz = z + sz * t - LL[o + 2];
    if (Math.abs(qx * nz - qz * nx) < LL[o + 3] && Math.abs(qy) < LL[o + 7]) return 1;
  }
  return 0;
}

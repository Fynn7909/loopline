import { GLSL_FENSTER } from '../licht/kern.ts';
import { GLSL_FILM } from './farbe.ts';

export const VS = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 1.0, 1.0 ); }`;
const IGN = /* glsl */ `float ign( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }`;
const TIEFE = /* glsl */ `
uniform highp sampler2D tTiefe; uniform vec2 uNF; uniform mat4 uProjInv;
float linear( float z ) { return uNF.x * uNF.y / ( uNF.y - z * ( uNF.y - uNF.x ) ); }
/** Punkt vor der Kamera; z negativ. */
vec3 punkt( vec2 uv, float t ) { vec4 r = uProjInv * vec4( uv * 2.0 - 1.0, 1.0, 1.0 ); return r.xyz / -r.z * t; }
`;

const AUTO = /* glsl */ `
uniform mat4 uInnen[ 4 ]; uniform float uAn[ 4 ];
/** Nummer des Autos, in dessen Hülle der Punkt liegt, sonst -1. */
int autoBei( vec4 W, out vec3 l ) { for ( int i = 0; i < 4; i ++ ) if ( uAn[ i ] > 0.5 ) { l = ( uInnen[ i ] * W ).xyz; if ( abs( l.x ) < 2.75 && abs( l.z ) < 1.35 && l.y > 0.035 && l.y < 2.2 ) return i; } return -1; }
`;

/** Umgebungsverdeckung (GTAO) und Lichtstrahlen in einem Durchgang. R = Verdeckung, G = Strahlen, B = Abstand, A = Auto. */
export const RAUM_FS = /* glsl */ `
varying vec2 vUv; ${IGN} ${TIEFE} ${AUTO}
uniform vec2 uPx; uniform float uRadius, uDunst; uniform mat4 uWelt; uniform mat4 uProj;
#if STRAHLEN > 0
${GLSL_FENSTER}
#endif
float T( vec2 uv ) { return linear( textureLod( tTiefe, uv, 0.0 ).r ); }
void main() {
  float z = textureLod( tTiefe, vUv, 0.0 ).r, t = linear( z ); vec3 P = punkt( vUv, t );
  float laerm = ign( gl_FragCoord.xy ), ao = 1.0, strahl = 0.0;
  if ( z < 0.99999 ) {
    vec2 dx = vec2( uPx.x, 0.0 ), dy = vec2( 0.0, uPx.y );
    vec3 r = punkt( vUv + dx, T( vUv + dx ) ) - P, l = P - punkt( vUv - dx, T( vUv - dx ) ), o = punkt( vUv + dy, T( vUv + dy ) ) - P, u = P - punkt( vUv - dy, T( vUv - dy ) );
    vec3 N = normalize( cross( abs( r.z ) < abs( l.z ) ? r : l, abs( o.z ) < abs( u.z ) ? o : u ) + 1e-9 ), V = normalize( -P );
    float rad = min( uRadius * ( 1.0 + t * 0.012 ), t * 0.35 ), px = rad * uProj[ 1 ][ 1 ] * 0.5 / t;
    vec2 seite = vec2( uPx.x / uPx.y, 1.0 );
    float sicht = 0.0; float l2 = fract( laerm * 7.13 + 0.37 );
    if ( px > uPx.y * 1.5 ) {
      for ( int s = 0; s < SCHEIBEN; s ++ ) {
        float phi = 3.14159265 / float( SCHEIBEN ) * ( float( s ) + laerm ); vec2 w = vec2( cos( phi ), sin( phi ) );
        vec3 D = vec3( w, 0.0 ), O = D - dot( D, V ) * V, A = normalize( cross( D, V ) ), pN = N - A * dot( N, A );
        float lN = length( pN ), n = sign( dot( O, pN ) ) * acos( clamp( dot( pN, V ) / max( lN, 1e-4 ), 0.0, 1.0 ) );
        vec2 h = vec2( -1.0 );
        for ( int k = 0; k < SCHRITTE; k ++ ) {
          float q = ( float( k ) + l2 ) / float( SCHRITTE ); q = q * q; vec2 d = w * seite * max( q * px, uPx.y * 1.2 );
          vec3 a = punkt( vUv + d, T( vUv + d ) ) - P, b = punkt( vUv - d, T( vUv - d ) ) - P;
          float la = length( a ), lb = length( b );
          h.x = max( h.x, mix( -1.0, dot( a, V ) / max( la, 1e-4 ), clamp( 1.6 - 1.6 * la / rad, 0.0, 1.0 ) ) );
          h.y = max( h.y, mix( -1.0, dot( b, V ) / max( lb, 1e-4 ), clamp( 1.6 - 1.6 * lb / rad, 0.0, 1.0 ) ) );
        }
        float h1 = n + min( acos( h.x ) - n, 1.5707963 ), h0 = n + max( -acos( h.y ) - n, -1.5707963 );
        sicht += lN * ( 2.0 * cos( n ) + 2.0 * ( h0 + h1 ) * sin( n ) - cos( 2.0 * h0 - n ) - cos( 2.0 * h1 - n ) ) * 0.25;
      }
      ao = clamp( sicht / float( SCHEIBEN ), 0.0, 1.0 );
    }
  }
  #if STRAHLEN > 0
    vec3 C = uWelt[ 3 ].xyz, W = ( uWelt * vec4( P, 1.0 ) ).xyz - C; float L = min( length( W ), 420.0 ); W = normalize( W );
    float ds = L / float( STRAHLEN );
    for ( int k = 0; k < STRAHLEN; k ++ ) { vec3 q = C + W * ds * ( float( k ) + laerm ); if ( dot( uLL[ 7 ].xyz - q, uLL[ 8 ].xyz ) < 0.0 ) strahl += llFenster( q ); }
    float c = dot( W, uLL[ 6 ].xyz ); strahl *= ds * uDunst * ( 0.45 + 1.4 * pow( max( 0.0, c * 0.5 + 0.5 ), 4.0 ) );
  #endif
  vec3 l; gl_FragColor = vec4( ao, strahl, t, autoBei( uWelt * vec4( P, 1.0 ), l ) >= 0 ? 1.0 : 0.0 );
}`;

/** Tiefenbewusstes Glätten, einmal quer und einmal hoch. */
export const GLATT_FS = /* glsl */ `
varying vec2 vUv; uniform sampler2D tBild; uniform vec2 uWeg;
void main() {
  vec4 m = textureLod( tBild, vUv, 0.0 ); vec2 s = m.rg; float g = 1.0, f = 1.0 / ( 0.15 + m.b * 0.02 );
  for ( int i = 1; i <= 3; i ++ ) for ( int k = -1; k <= 1; k += 2 ) {
    vec3 a = textureLod( tBild, vUv + uWeg * float( i * k ), 0.0 ).rgb; float w = ( 1.0 - float( i ) * 0.2 ) * exp( -abs( a.b - m.b ) * f );
    s += a.rg * w; g += w;
  }
  gl_FragColor = vec4( s / g, m.b, m.a );
}`;

/** Setzt Verdeckung, Strahlen und Bewegungsunschärfe ins Bild; Alpha = Unschärfekreis (negativ = zu nah). */
export const MISCHEN_FS = /* glsl */ `
varying vec2 vUv; ${IGN} ${TIEFE} ${AUTO}
uniform sampler2D tSzene, tRaum; uniform vec2 uPx, uRaumPx; uniform vec3 uStrahl;
uniform mat4 uWelt, uVorher, uAlt[ 4 ]; uniform float uWisch; uniform vec4 uFokus;
void main() {
  float z = textureLod( tTiefe, vUv, 0.0 ).r, t = linear( z ); vec3 P = punkt( vUv, t );
  vec3 c = textureLod( tSzene, vUv, 0.0 ).rgb;
  // Halbe Auflösung kantengenau hochrechnen
  vec2 q = vUv / uRaumPx - 0.5, f = fract( q ), b = ( floor( q ) + 0.5 ) * uRaumPx; vec2 s = vec2( 0.0 ); float g = 1e-5;
  for ( int i = 0; i < 4; i ++ ) {
    vec2 o = vec2( i & 1, i >> 1 ); vec3 a = textureLod( tRaum, b + o * uRaumPx, 0.0 ).rgb;
    vec2 m = mix( 1.0 - f, f, o ); float w = ( m.x * m.y + 0.01 ) / ( 0.02 + abs( a.b - t ) / ( 0.02 * t + 0.05 ) ); s += a.rg * w; g += w;
  }
  s /= g;
  vec4 W = uWelt * vec4( P, 1.0 );
  #if WISCHEN > 0
    vec3 l; int nr = autoBei( W, l ); vec4 A = nr == 0 ? uAlt[ 0 ] * vec4( l, 1.0 ) : nr == 1 ? uAlt[ 1 ] * vec4( l, 1.0 ) : nr == 2 ? uAlt[ 2 ] * vec4( l, 1.0 ) : nr == 3 ? uAlt[ 3 ] * vec4( l, 1.0 ) : W;
    vec4 v = uVorher * A; vec2 weg = ( vUv - ( v.xy / max( v.w, 1e-3 ) * 0.5 + 0.5 ) ) * uWisch;
    float lang = length( weg / uPx ), maxL = 0.022 / uPx.y; if ( lang > maxL ) weg *= maxL / lang;
    if ( lang > 1.0 && z < 0.99999 ) {
      float r = ign( gl_FragCoord.xy ) - 0.5, n = 1.0;
      for ( int k = 0; k < WISCHEN; k ++ ) {
        vec2 u = vUv + weg * ( ( float( k ) + 0.5 + r ) / float( WISCHEN ) - 0.5 );
        float tt = linear( textureLod( tTiefe, u, 0.0 ).r ), w = smoothstep( -0.12, -0.04, ( tt - t ) / t ); if ( nr < 0 ) w *= 1.0 - textureLod( tRaum, u, 0.0 ).a; // Autos nicht in den Hintergrund ziehen
        c += min( textureLod( tSzene, u, 0.0 ).rgb, vec3( 20.0 ) ) * w; n += w;
      }
      c /= n;
    }
  #endif
  float hell = dot( c, vec3( 0.3, 0.55, 0.15 ) ), ao = s.x;
  // Sonnenflächen brauchen weniger Verdeckung; helle Farben bekommen das gestreute Licht zurück.
  ao = mix( ao, 1.0, smoothstep( 0.5, 2.5, hell ) * 0.6 );
  vec3 k = clamp( c, 0.0, 0.8 ) * 0.6; c *= mix( vec3( ao ), vec3( 1.0 ), k * ( 1.0 - ao ) );
  c += uStrahl * s.y;
  float coc = t > uFokus.z ? smoothstep( uFokus.z, uFokus.w, t ) : t < uFokus.y ? -smoothstep( uFokus.y, uFokus.x, t ) : 0.0;
  gl_FragColor = vec4( min( c, vec3( 60.0 ) ), coc );
}`;

/** Tiefenunschärfe und Menü-Unschärfe in halber Auflösung. Alpha = wie stark das weiche Bild gilt. */
export const WEICH_FS = /* glsl */ `
varying vec2 vUv; ${IGN} uniform sampler2D tBild; uniform vec2 uPx; uniform float uMenue, uMax;
float kreis( float a ) { 
  #ifdef OHNE_TIEFE
    a = 0.0;
  #endif
  return sign( a + 1e-5 ) * max( abs( a ), uMenue ); }
void main() {
  vec4 m = textureLod( tBild, vUv, 0.0 ); float cm = kreis( m.a ), r0 = ign( gl_FragCoord.xy ) * 6.2831853;
  vec3 s = min( m.rgb, vec3( 8.0 ) ); float g = 1.0, nah = max( 0.0, -cm ), n = 1.0; s *= 1.0;
  for ( int i = 1; i < PROBEN; i ++ ) {
    float r = sqrt( float( i ) / float( PROBEN ) ), a = float( i ) * 2.3999632 + r0; vec2 d = vec2( cos( a ), sin( a ) ) * r * uMax;
    vec4 p = textureLod( tBild, vUv + d * uPx, 0.0 ); float c = kreis( p.a ), w;
    if ( c < -0.02 ) { w = smoothstep( 0.0, 1.5, -c * uMax - r * uMax + 1.5 ); nah += w * -c; n += 1.0; }
    else { w = smoothstep( 0.0, 1.5, min( c, abs( cm ) ) * uMax - r * uMax + 1.5 ) * smoothstep( 0.0, 0.08, c + step( uMenue, 0.001 ) * 0.0 ); n += 1.0; }
    s += min( p.rgb, vec3( 8.0 ) ) * w; g += w;
  }
  float weich = max( smoothstep( 0.03, 0.22, abs( cm ) ), clamp( nah / n * 3.0, 0.0, 1.0 ) );
  gl_FragColor = vec4( s / g, weich );
}`;

/** Leuchten: Auszug der hellsten Stellen, dann sanftes Verkleinern und Vergrößern. */
export const HELL_FS = /* glsl */ `
varying vec2 vUv; uniform sampler2D tBild; uniform vec2 uPx; uniform float uSchwelle, uBelichtung;
void main() {
  vec3 s = vec3( 0.0 ); float g = 0.0;
  for ( int i = 0; i < 4; i ++ ) { vec2 o = vec2( i & 1, i >> 1 ) * 2.0 - 1.0; vec3 c = min( textureLod( tBild, vUv + o * uPx, 0.0 ).rgb * uBelichtung, vec3( 24.0 ) ); float w = 1.0 / ( 1.0 + max( c.r, max( c.g, c.b ) ) ); s += c * w; g += w; }
  s /= g; float h = max( s.r, max( s.g, s.b ) ), k = clamp( h - uSchwelle * 0.7, 0.0, uSchwelle * 0.6 ); k = k * k / ( uSchwelle * 1.2 );
  gl_FragColor = vec4( s * max( k, h - uSchwelle ) / max( h, 1e-4 ), 1.0 );
}`;
export const RUNTER_FS = /* glsl */ `
varying vec2 vUv; uniform sampler2D tBild; uniform vec2 uPx;
void main() { vec4 s = textureLod( tBild, vUv, 0.0 ) * 4.0; for ( int i = 0; i < 4; i ++ ) s += textureLod( tBild, vUv + ( vec2( i & 1, i >> 1 ) * 2.0 - 1.0 ) * uPx, 0.0 ); gl_FragColor = s / 8.0; }`;
export const RAUF_FS = /* glsl */ `
varying vec2 vUv; uniform sampler2D tBild, tGross; uniform vec2 uPx; uniform float uAnteil;
void main() {
  vec4 s = vec4( 0.0 ); vec2 h = uPx;
  s += textureLod( tBild, vUv + vec2( -h.x * 2.0, 0.0 ), 0.0 ) + textureLod( tBild, vUv + vec2( h.x * 2.0, 0.0 ), 0.0 ) + textureLod( tBild, vUv + vec2( 0.0, h.y * 2.0 ), 0.0 ) + textureLod( tBild, vUv + vec2( 0.0, -h.y * 2.0 ), 0.0 );
  s += 2.0 * ( textureLod( tBild, vUv + h, 0.0 ) + textureLod( tBild, vUv - h, 0.0 ) + textureLod( tBild, vUv + vec2( h.x, -h.y ), 0.0 ) + textureLod( tBild, vUv + vec2( -h.x, h.y ), 0.0 ) );
  gl_FragColor = textureLod( tGross, vUv, 0.0 ) + s / 12.0 * uAnteil;
}`;

/** Belichten, Film, Vignette; schreibt fertige sRGB-Werte. */
export const FERTIG_FS = /* glsl */ `
varying vec2 vUv; ${IGN} ${GLSL_FILM}
uniform sampler2D tBild, tWeich, tLeuchten; uniform float uBelichtung, uLeuchten, uVignette, uWeichAn, uSeite; uniform vec2 uLook; uniform vec3 uSchatten, uLichter;
void main() {
  vec3 c = textureLod( tBild, vUv, 0.0 ).rgb;
  if ( uWeichAn > 0.5 ) { vec4 w = textureLod( tWeich, vUv, 0.0 ); c = mix( c, w.rgb, w.a ); }
  c *= uBelichtung;
  #ifdef LEUCHTEN
    c += textureLod( tLeuchten, vUv, 0.0 ).rgb * uLeuchten;
  #endif
  vec2 d = ( vUv - 0.5 ) * vec2( mix( 1.0, uSeite, 0.5 ), 1.0 ); c *= 1.0 - uVignette * smoothstep( 0.25, 1.0, dot( d, d ) * 2.0 );
  c = llFilm( c, uLook.x, uLook.y, uSchatten, uLichter );
  c = mix( c * 12.92, 1.055 * pow( max( c, vec3( 1e-5 ) ), vec3( 0.41666 ) ) - 0.055, step( 0.0031308, c ) );
  gl_FragColor = vec4( c + ( ign( gl_FragCoord.xy ) - 0.5 ) / 255.0, 1.0 );
}`;

/** Stufe niedrig: weiches Menübild direkt aus dem fertigen Bild. */
export const EINFACH_WEICH_FS = /* glsl */ `
varying vec2 vUv; ${IGN} uniform sampler2D tBild; uniform vec2 uPx; uniform float uMenue;
void main() { vec3 s = vec3( 0.0 ); float r0 = ign( gl_FragCoord.xy ) * 6.2831853;
  for ( int i = 0; i < 20; i ++ ) { float r = sqrt( ( float( i ) + 0.5 ) / 20.0 ) * uMenue, a = float( i ) * 2.3999632 + r0; s += textureLod( tBild, vUv + vec2( cos( a ), sin( a ) ) * r * uPx, 0.0 ).rgb; }
  gl_FragColor = vec4( s / 20.0, 1.0 ); }`;

import type { V3 } from '../../fx/licht/typen.ts';

/** Gemeinsame Werte für Himmel, Dunst, Wasser und Lichtplan, damit alles zur selben Sonne passt. Osten = +x, Süden = +z. */
const AZIMUT = 33 * Math.PI / 180, HOEHE = 10.5 * Math.PI / 180;
/** Richtung ZUR Sonne. */
export const SONNE: V3 = [Math.cos(HOEHE) * Math.cos(AZIMUT), Math.sin(HOEHE), Math.cos(HOEHE) * Math.sin(AZIMUT)];
/** Dichte des Dunstes auf Meereshöhe (je Meter). */
export const DUNST = 0.00040;
const f = (x: number) => x.toFixed(5), AZ = Math.hypot(SONNE[0], SONNE[2]);

/** Himmelsfarbe ohne Wolken, Farbe des Dunstes und Menge des Dunstes zwischen zwei Punkten. Alles linear. */
export const GLSL_HIMMEL = /* glsl */ `
#ifndef K_HIMMEL
#define K_HIMMEL
const vec3 kSonne = vec3( ${SONNE.map(f).join(', ')} );
/** 1 = zur Sonne hin, 0 = von ihr weg (nur die Himmelsrichtung). */
float kSeite( vec3 d ) { return clamp( 0.5 + 0.5 * dot( d.xz, kSonne.xz ) / ( ${f(AZ)} * max( length( d.xz ), 1e-4 ) ), 0.0, 1.0 ); }
vec3 kRand( float a ) { return mix( mix( vec3( 0.50, 0.47, 0.60 ), vec3( 0.86, 0.62, 0.52 ), smoothstep( 0.1, 0.72, a ) ), vec3( 1.75, 0.92, 0.42 ), pow( a, 7.0 ) ); }
vec3 kLuft( vec3 d ) {
  float a = kSeite( d ), h = max( d.y, 0.0 ), c = max( dot( d, kSonne ), 0.0 );
  vec3 mitte = mix( vec3( 0.34, 0.43, 0.66 ), vec3( 0.80, 0.66, 0.60 ), a * a ), oben = vec3( 0.135, 0.235, 0.47 );
  vec3 f = mix( kRand( a ), mitte, 1.0 - exp( -h * 7.5 ) ); f = mix( f, oben, 1.0 - exp( -h * 2.3 ) );
  return f + vec3( 1.0, 0.56, 0.24 ) * ( 0.55 * pow( c, 14.0 ) + 1.5 * pow( c, 160.0 ) );
}
vec3 kDunst( vec3 d ) { float a = kSeite( d ), c = max( dot( d, kSonne ), 0.0 ); return kRand( a ) * 0.86 + vec3( 0.75, 0.40, 0.16 ) * pow( c, 12.0 ) * 0.6; }
/** Anteil des Dunstes auf der Strecke von der Kamera (Höhe a) zu einem Punkt (Höhe b) in Entfernung t; oben dünner. */
float kMenge( float dichte, float a, float b, float t ) { float u = ( b - a ) / 170.0, e = exp( -max( a, 0.0 ) / 170.0 ); return 1.0 - exp( -dichte * t * e * ( abs( u ) < 1e-3 ? 1.0 : ( 1.0 - exp( -u ) ) / u ) ); }
#endif
`;

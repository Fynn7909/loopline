import * as THREE from 'three';
import { Comic, type StoffOpt } from '../comic/stoff.ts';
import type { Mats } from '../kit.ts';
import { F, SONNE } from './masse.ts';

/** Farben, Muster und Materialien im All. Alles gerechnet, keine Bilder. */
export const welt = (): Comic => new Comic({ oben: 0x2a1c8c, mitte: 0x5530b8, unten: 0x8a3cc4, schatten: 0x8b78e6, abglanz: 0x3a1f78, sonne: 0xfff1dc, rand: 0xa8e8ff, sicht: 1900, kraft: 1.36 }, SONNE);

export const v3 = (h: number): string => { const c = new THREE.Color(h); return `vec3( ${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)} )`; };
/** Auch im Vertexteil gültig: keine Ableitungen, keine Funktionen aus GLSL_COMIC. */
export const KOPF = /* glsl */ `
/** Streifen mit gleich weichem Rand, x zählt Streifenpaare; verschwimmt in der Ferne statt zu flimmern. */
float wStreifen( float x, float anteil, float fein ) { float d = abs( fract( x ) - 0.5 ) * 2.0, w = 0.05 + fein; return mix( 1.0 - smoothstep( anteil - w, anteil + w, d ), anteil, smoothstep( 0.4, 1.4, fein ) ); }
float wZufall( float n ) { return fract( sin( n * 127.1 ) * 43758.5453 ); }
/** Gemalter Krater: q = Abstand zur Mitte in Radien, dunkler Boden, Schatten an der oberen Wand, Licht an der unteren, heller Wulst. */
vec3 wKrater( vec3 f, vec2 q, float e ) {
  float d = length( q ), s = q.y / max( d, 0.05 ), innen = 1.0 - smoothstep( 0.9 - e, 0.9 + e, d ), wand = smoothstep( 0.62 - e, 0.7 + e, d ) * innen, wulst = ( 1.0 - smoothstep( 1.1 - e, 1.16 + e, d ) ) * ( 1.0 - innen );
  f = mix( f, f * vec3( 0.66, 0.6, 0.8 ), innen ); f *= 1.0 - wand * s * 0.34; return f * ( 1.0 + wulst * ( 0.16 + 0.2 * s ) );
}
`;
/** Planeten: Art steckt in der Nachkommastelle der Höhe (siehe PLANETEN), Zufall im Ort. Das Gesicht schaut nach +z. */
const PLANET_KOPF = `${KOPF}varying vec3 vI;`;
const PLANET = /* glsl */ `
float art = floor( fract( vI.y ) * 10.0 ), saat = floor( vI.x * 0.37 + vI.z * 0.11 ), e = clamp( length( P - cameraPosition ) * 0.00012, 0.02, 0.2 ); vec3 n = normalize( N ), g = f;
if ( art == 1.0 ) { // Gasriese: wellige Bänder
  float y = n.y * 4.2 + 0.16 * sin( atan( n.z, n.x ) * 5.0 + n.y * 9.0 + uZeit * 0.25 ) + 0.1 * sin( atan( n.z, n.x ) * 11.0 - uZeit * 0.3 ), b = fract( y ), i = floor( y );
  vec3 a = mix( f * vec3( 1.0, 0.72, 0.66 ), min( f * 1.18 + 0.1, 1.0 ), step( 0.5, wZufall( i + saat ) ) ); g = mix( a, i > 0.0 || i < -2.0 ? f : mix( f, vec3( 1.0, 0.95, 0.85 ), 0.45 ), smoothstep( 0.46, 0.52, b ) * ( 1.0 - smoothstep( 0.94, 1.0, b ) ) );
} else { // Flecken wie Landkarten, dazu Krater
  float h = sin( n.x * 4.1 + saat ) * sin( n.y * 3.7 + saat * 1.7 ) * sin( n.z * 4.3 + saat * 0.6 ) + 0.4 * sin( n.x * 9.0 + n.y * 7.0 + saat ) * sin( n.z * 8.0 - n.y * 5.0 );
  g = mix( g, g * vec3( 0.74, 0.8, 1.0 ) + vec3( 0.06, 0.0, 0.08 ), smoothstep( 0.12, 0.12 + e * 2.0, h ) ); g = mix( g, min( g * 1.15 + 0.07, 1.0 ), smoothstep( 0.12, 0.12 + e * 2.0, -h ) );
  if ( art == 2.0 ) g = mix( g, vec3( 0.95, 0.98, 1.0 ), smoothstep( 0.7 - e, 0.7 + e, n.y + 0.05 * sin( atan( n.z, n.x ) * 9.0 ) ) );
  for ( float i = 0.0; i < 11.0; i ++ ) {
    vec3 c = normalize( vec3( wZufall( saat + i ), wZufall( saat + i + 40.0 ), wZufall( saat + i + 80.0 ) ) * 2.0 - 1.0 ); if ( art < 4.0 && c.z > 0.35 && abs( c.x ) < 0.75 ) continue;
    float r = 0.09 + 0.2 * wZufall( saat + i + 120.0 ) * wZufall( saat + i + 7.0 ); vec3 t = n - c; if ( dot( t, t ) > r * r * 1.5 ) continue;
    vec3 ost = normalize( vec3( c.z, 0.001, -c.x ) ); g = wKrater( g, vec2( dot( t, ost ), dot( t, cross( c, ost ) ) ) / r * vec2( 1.0, 1.0 ), e / r * 0.2 );
  }
}
if ( art < 4.0 && n.z > 0.0 ) { // Gesicht: zwei Kraterseen als Augen, ein Graben als Mund
  vec2 q = n.xy, a = vec2( abs( q.x ) - 0.29, q.y - 0.2 ); float zu = art == 2.0 ? 0.62 : 1.0 - step( 0.965, fract( uZeit * 0.21 + wZufall( saat ) ) ), l = length( a ) / 0.185, w = e * 0.5 + 0.02;
  g = mix( g, g * vec3( 1.12, 0.72, 0.8 ), 0.75 * ( 1.0 - smoothstep( 0.9, 1.0, length( vec2( abs( q.x ) - 0.56, ( q.y + 0.06 ) * 1.35 ) ) / 0.13 ) ) );
  g = wKrater( g, a / 0.2, w );
  if ( l < 1.1 ) { vec2 pu = vec2( q.x - sign( q.x ) * 0.29, a.y ) - vec2( 0.03 * sin( uZeit * 0.5 + saat ), 0.0 ); vec3 au = mix( vec3( 0.97, 0.96, 1.0 ), vec3( 0.07, 0.04, 0.2 ), 1.0 - smoothstep( 0.112, 0.12 + w * 0.1, length( pu ) ) ); au = mix( au, vec3( 1.0 ), 1.0 - smoothstep( 0.034, 0.042, length( pu - vec2( -0.04, 0.045 ) ) ) );
    float lid = art == 2.0 ? step( -0.05, a.y ) : 1.0 - zu; g = mix( g, mix( au, f * 0.82, lid ), 1.0 - smoothstep( 0.8 - w, 0.8 + w, l ) ); }
  if ( art == 3.0 ) { float m = length( ( q - vec2( 0.0, -0.3 ) ) / vec2( 0.12, 0.15 ) ); g = mix( wKrater( g, ( q - vec2( 0.0, -0.3 ) ) / vec2( 0.14, 0.17 ), w ), vec3( 0.2, 0.05, 0.25 ), 1.0 - smoothstep( 0.75 - w, 0.75 + w, m ) ); }
  else if ( art == 2.0 ) { vec2 m = q - vec2( 0.0, -0.17 ); float d = abs( length( m ) - 0.16 ) / 0.028; g = mix( g, g * vec3( 0.34, 0.24, 0.5 ), ( 1.0 - smoothstep( 0.8, 1.0, d ) ) * step( m.y, -0.06 ) ); }
  else { vec2 m = ( q - vec2( 0.0, -0.13 ) ) / vec2( 0.34, 0.33 ); float d = length( m ), auf = 1.0 - smoothstep( 0.97 - w, 0.97 + w, d ); auf *= 1.0 - smoothstep( -0.02 - w, -0.02 + w, m.y + 0.16 * ( 1.0 - m.x * m.x ) ); vec3 mu = mix( vec3( 0.25, 0.05, 0.22 ), vec3( 1.0, 0.36, 0.45 ), 1.0 - smoothstep( 0.5, 0.54, length( ( m - vec2( 0.0, -1.0 ) ) / vec2( 1.0, 0.9 ) ) ) ); mu = mix( mu, vec3( 1.0 ), step( -0.3, m.y ) * step( abs( m.x ), 0.72 ) ); g = mix( g, mu, auf ); }
}
f = g; float rand = pow( 1.0 - saturate( dot( normalize( vNormal ), normalize( vViewPosition ) ) ), 3.0 ); cLeucht += mix( f, vec3( 0.5, 0.8, 1.0 ), 0.5 ) * rand * 0.45;`;

export interface Stoffe { mats: Mats; c: Comic; planet: THREE.Material; s(o: StoffOpt): THREE.MeshLambertMaterial }
export function stoffe(c: Comic): Stoffe {
  const s = (o: StoffOpt) => c.stoff({ kopf: KOPF, ...o }), fern = 'float cE = length( P - cameraPosition );';
  const planet = s({ kopf: PLANET_KOPF, bewegung: 'vI = cI;', glanz: 0.35, rand: 0.6, muster: PLANET });
  const farbe = s({ bunt: true, rm: true }), leucht = s({ bunt: true, leucht: 0.75, rand: 0.1 });
  // Neonröhre, Lichtpulse laufen mit. uv.x = Meter längs
  const neon = s({ bunt: true, leucht: 0.55, rand: 0.3, glanz: 0.6, muster: 'float p = smoothstep( 0.55, 1.0, sin( U.x * 0.28 - uZeit * 5.0 ) ); f = mix( f, vec3( 1.0 ), 0.22 + 0.5 * p ); cLeucht += f * p * 0.5;' });
  // Solarzellen: uv aus dem Quader, in Metern gerechnet über den Ort
  const zellen = s({ bunt: true, glanz: 0.9, rand: 0.2, muster: `${fern} vec2 q = vec2( P.x + P.z * 0.2, P.y * 1.02 + P.z * 0.9 ) * 0.42; vec2 g = abs( fract( q ) - 0.5 ); f *= 0.9 + 0.35 * fract( q.x * 0.5 + q.y * 0.25 ); f = mix( f, ${v3(0xbfe9ff)}, smoothstep( 0.43, 0.46, max( g.x, g.y ) ) * smoothstep( 260.0, 90.0, cE ) );` });
  // Außenhaut mit Plattenfugen und Nieten
  const huelle = s({ bunt: true, glanz: 0.7, rand: 0.6, muster: `${fern} vec2 q = vec2( atan( O.z - 43.0, O.x - 105.0 ) * 7.0, O.y * 0.3 ); float h = floor( q.y ); q.x += 0.5 * mod( h, 2.0 ); vec2 g = abs( fract( q ) - 0.5 ); float w = 0.012 + cE * 0.0002; f *= 1.0 - 0.28 * smoothstep( 0.5 - w * 2.0, 0.5 - w, max( g.x, g.y ) ) * smoothstep( 200.0, 70.0, cE ); f *= 0.97 + 0.06 * wZufall( floor( q.x ) + h * 7.0 );` });
  const glas = s({ bunt: true, deckung: 0.34, tiefe: false, glanz: 1, rand: 1, muster: 'float k = pow( 1.0 - saturate( abs( dot( normalize( vNormal ), normalize( vViewPosition ) ) ) ), 2.0 ); diffuseColor.a = 0.16 + 0.6 * k; cLeucht += f * 0.35 * k;' });
  return { c, s, planet, mats: { farbe, leucht, buch: neon, bild: zellen, wand: huelle, glas, stoff: farbe, bett: farbe, vorhang: farbe, holz: farbe } };
}
export const HIMMELSFARBEN = [F.tuerkis, F.pink, F.gelb] as const;

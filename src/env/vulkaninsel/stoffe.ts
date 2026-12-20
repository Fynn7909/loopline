import * as THREE from 'three';
import { Comic, type StoffOpt } from '../comic/stoff.ts';
import type { Mats } from '../kit.ts';
import { F, FALL, LAVA, MEER, SONNE, STROEME, STRUDEL, VULKAN } from './masse.ts';

/** Farben und Muster der Vulkaninsel, alles gerechnet. Später Nachmittag: Türkis oben, Gold am Horizont, blaugrüne Schatten. */
export const welt = (): Comic => new Comic({ oben: 0x0a7fa6, mitte: 0xffe08a, unten: 0xff9d58, schatten: 0x8c97bd, abglanz: 0x2a3a1c, sonne: 0xffe2ac, rand: 0xffe9b4, sicht: 1750, kraft: 1.4 }, SONNE);

export const v3 = (h: number): string => { const c = new THREE.Color(h); return `vec3( ${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)} )`; };
const f1 = (x: number) => x.toFixed(3);
// Nur für den Fragment-Teil: Im Vertex-Teil (dort ist `attribute` definiert) fehlen cRausch und cZufall.
export const KOPF = /* glsl */ `
#ifndef attribute
float vStreifen( float x, float anteil, float fein ) { float d = abs( fract( x ) - 0.5 ) * 2.0, w = 0.05 + fein; return mix( 1.0 - smoothstep( anteil - w, anteil + w, d ), anteil, smoothstep( 0.4, 1.4, fein ) ); }
/** Sechsecke wie Basaltsäulen von oben: x = Abstand zur Kante 0…1, y = Zufall je Stein. */
vec2 vSechseck( vec2 p ) { vec2 s = vec2( 1.0, 1.7320508 ), a = mod( p, s ) - s * 0.5, b = mod( p - s * 0.5, s ) - s * 0.5, g = dot( a, a ) < dot( b, b ) ? a : b, i = floor( ( p - g ) * 2.0 + 0.5 ); g = abs( g ); return vec2( 1.0 - 2.0 * max( dot( g, s * 0.5 ), g.x ), cZufall( i * 0.37 + 2.0 ) ); }
/** Fließende Lava: gelbe Adern, orange Glut, dunkle Krustenschollen. q = (quer, längs) in Metern, rand = 0 am Ufer. */
vec3 vLava( vec2 q, float rand, float steil ) {
  q.x += ( cRausch( q * vec2( 0.14, 0.05 ) ) - 0.5 ) * 5.0; float a = cRausch( q * vec2( 0.24, mix( 0.16, 0.06, steil ) ) ), b = cRausch( q * vec2( 0.6, mix( 0.4, 0.13, steil ) ) + 7.0 ), k = a * 0.7 + b * 0.3;
  vec3 f = mix( ${v3(0xe0301a)}, ${v3(F.lava)}, smoothstep( 0.3, 0.42, k ) ); f = mix( f, ${v3(0xffa81f)}, smoothstep( 0.5, 0.56, k ) ); f = mix( f, ${v3(0xffe66a)}, smoothstep( 0.64, 0.69, k ) );
  f = mix( f, ${v3(0x6d1526)}, ( 1.0 - steil * 0.75 ) * ( 1.0 - smoothstep( 0.25, 0.3, k ) ) ); return mix( ${v3(0xffb52e)}, f, smoothstep( 0.04, 0.22, rand ) );
}
#endif
`;

export interface Stoffe { mats: Mats; c: Comic; boden: THREE.Material; meer: THREE.Material; berg: THREE.Material; lava: THREE.Material; fall: THREE.Material; s(o: StoffOpt): THREE.MeshLambertMaterial }
export const FERN = 'float cE = length( P - cameraPosition );';
export function stoffe(c: Comic): Stoffe {
  const s = (o: StoffOpt) => c.stoff({ kopf: KOPF, ...o });
  // Bambus: uv.x = Meter längs, alle 2,4 m ein Knoten mit hellem Reif
  const bambus = s({ bunt: true, glanz: 0.6, muster: `${FERN} float q = fract( U.x / 2.4 ), w = 0.02 + cE * 0.0004; f *= 0.86 + 0.2 * smoothstep( 0.0, 0.7, q ); f = mix( f, f * vec3( 0.42, 0.36, 0.3 ), 1.0 - smoothstep( 0.035, 0.035 + w, min( q, 1.0 - q ) ) ); f = mix( f, f * 1.25 + 0.08, smoothstep( 0.05, 0.07, q ) * ( 1.0 - smoothstep( 0.1, 0.13, q ) ) ); f *= 0.95 + 0.1 * cRausch( vec2( U.x * 0.3, U.y * 14.0 ) );` });
  // Planken: uv.x längs, uv.y quer, eine Planke je Einheit
  const planken = s({ bunt: true, glanz: 0.12, muster: `${FERN} float i = floor( U.y ), q = fract( U.y ), z = cZufall( vec2( i, floor( U.x * 0.11 + cZufall( vec2( i, 3.0 ) ) ) ) ), w = 0.03 + cE * 0.0012; f *= 0.82 + 0.34 * z; f = mix( f, f * vec3( 0.36, 0.3, 0.34 ), ( 1.0 - smoothstep( 0.05, 0.05 + w, min( q, 1.0 - q ) ) ) * ( 1.0 - smoothstep( 160.0, 420.0, cE ) * 0.7 ) ); f *= 0.94 + 0.12 * step( 0.55, cRausch( vec2( U.x * 0.35, U.y * 5.0 ) ) );` });
  const knochen = s({ bunt: true, glanz: 0.35, rand: 0.8, muster: `float q = cWolkig( P.xy * 0.16 + P.z * 0.11 ); f = mix( f, f * vec3( 0.9, 0.78, 0.62 ), smoothstep( 0.52, 0.6, q ) * 0.7 ); f = mix( f, f * vec3( 0.72, 0.78, 0.5 ), smoothstep( 2.0, -3.5, P.y + q * 3.0 ) * 0.7 );` });
  const segel = s({ bunt: true, rand: 0.3, seite: THREE.DoubleSide, bewegung: 'transformed.z += 0.0;', muster: /* glsl */ `f = mix( f, f * 0.82, vStreifen( U.x * 0.5, 0.06, 0.02 ) );
vec2 q = U; float k = length( q * vec2( 1.0, 1.0 ) ) - 2.6; k = min( k, max( abs( q.x ) - 1.5, abs( q.y + 2.5 ) - 1.1 ) ); float a = min( length( q - vec2( -1.0, -0.2 ) ), length( q - vec2( 1.0, -0.2 ) ) ) - 0.72; a = min( a, length( ( q - vec2( 0.0, -1.35 ) ) * vec2( 1.4, 1.0 ) ) - 0.34 ); a = min( a, max( abs( fract( q.x * 1.3 + 0.5 ) - 0.5 ) - 0.07, abs( q.y + 3.1 ) - 0.5 ) );
k = max( k, -a ); f = mix( f, ${v3(F.creme)}, 1.0 - smoothstep( 0.0, 0.06, k ) );` });
  const stroh = s({ bunt: true, rand: 0.6, muster: `float q = cRausch( vec2( U.x * 3.4, U.y * 0.7 ) ), w = fract( U.y * 0.42 ); f *= 0.8 + 0.32 * q; f = mix( f, f * vec3( 0.6, 0.45, 0.4 ), smoothstep( 0.82, 0.97, w + ( q - 0.5 ) * 0.2 ) );` });
  const farbe = s({ bunt: true, rm: true }), leucht = s({ bunt: true, leucht: 1.3, rand: 0 });

  const boden = s({ rand: 0, muster: /* glsl */ `${FERN}
float g = cWolkig( P.xz * 0.018 ), h = cWolkig( P.xz * 0.06 + 4.0 ), nah = smoothstep( 240.0, 50.0, cE ), m = g + ( h - 0.5 ) * 0.2;
f = mix( ${v3(0x1f9a5c)}, ${v3(F.gras)}, smoothstep( 0.4, 0.46, m ) ); f = mix( f, ${v3(F.wiese)}, smoothstep( 0.55, 0.6, m ) * 0.85 ); f = mix( f, ${v3(0xb4e858)}, smoothstep( 0.68, 0.72, m ) * 0.7 );
// Grasbüschel als kleine Striche
float b = cStreusel( P.xz * 0.55, 0.5 ).x; f = mix( f, f * vec3( 0.66, 0.84, 0.66 ), b * nah );
// Strand: hell mit Wellenrippeln, Muscheln; zum Wasser hin nass und dunkler
float r = sin( P.x * 0.55 + P.z * 0.9 + cRausch( P.xz * 0.12 ) * 9.0 ); vec3 sand = mix( ${v3(F.sand)}, ${v3(F.sandHell)}, smoothstep( -0.1, 0.5, r ) * 0.55 * nah + 0.2 ); sand = mix( sand, ${v3(0xffb48c)}, cPunkte( P.xz * 0.35, 0.16, 0.12 ) * nah );
float k = U.y + ( h - 0.5 ) * 0.2, d = U.x * 64.0 + ( cRausch( P.xz * 0.2 ) - 0.5 ) * 4.0; float w = 1.0 - smoothstep( 0.49, 0.52, k ); w = max( w, 1.0 - smoothstep( 13.6, 14.4, d ) ); f = mix( f, mix( f, ${v3(F.sand)}, 0.55 ), max( 1.0 - smoothstep( 0.54, 0.57, k ), 1.0 - smoothstep( 15.2, 16.0, d ) ) ); f = mix( f, sand, w );
float n = P.y - ( ${f1(MEER)} ) - ( sin( uZeit * 0.8 + P.x * 0.07 + P.z * 0.05 ) * 0.25 + h * 0.9 ); f = mix( f, ${v3(0xd9a868)}, 1.0 - smoothstep( 0.9, 1.1, n ) ); f = mix( f, vec3( 1.0 ), 1.0 - smoothstep( 0.22, 0.34, n ) );
// Ränder des Lavasees: verbrannter Stein mit Glut
vec2 l = P.xz - vec2( ${f1(LAVA.x)}, ${f1(LAVA.see.z + 24)} ); float la = max( abs( l.x ) - ${f1(LAVA.see.a + 5)}, abs( l.y ) - 58.0 ) + ( h - 0.5 ) * 22.0; if ( la < 12.0 ) { vec2 x6 = vSechseck( P.xz * 0.28 ); vec3 stein = mix( ${v3(F.felsDunkel)}, ${v3(F.fels)}, x6.y * 0.7 ) * ( 0.72 + 0.28 * smoothstep( 0.04, 0.12, x6.x ) ); stein = mix( stein, ${v3(F.lava)}, ( 1.0 - smoothstep( -2.1, -0.9, P.y ) ) ); f = mix( f, stein, 1.0 - smoothstep( 2.0, 4.0, la ) ); cLeucht += f * ( 1.0 - smoothstep( -2.2, -0.9, P.y ) ) * 0.5 * ( 1.0 - smoothstep( 2.0, 4.0, la ) ); }
f *= 0.94 + 0.12 * smoothstep( 0.0, 16.0, P.y );` });

  const meer = s({ rand: 0, glanz: 0, bewegung: 'transformed.y += sin( uZeit * 1.1 + position.x * 0.06 + position.z * 0.045 ) * 0.16 * step( -4.5, position.y );', muster: /* glsl */ `${FERN}
vec2 p = P.xz; float h = cRausch( p * 0.05 + uZeit * 0.05 ), t = U.x + ( h - 0.5 ) * 0.12, nah = smoothstep( 620.0, 60.0, cE );
f = mix( ${v3(0x8df5dc)}, ${v3(0x2fdcc9)}, smoothstep( 0.1, 0.2, t ) ); f = mix( f, ${v3(F.tuerkis)}, smoothstep( 0.3, 0.42, t ) ); f = mix( f, ${v3(0x12a9bd)}, smoothstep( 0.6, 0.72, t ) ); f = mix( f, ${v3(F.meer)}, smoothstep( 0.9, 1.02, t + smoothstep( 300.0, 900.0, cE ) * 0.2 ) );
// Lichtnetz und Wellenkämme
vec2 q = p * 0.09 + vec2( uZeit * 0.12, -uZeit * 0.07 ); q += 1.5 * vec2( cRausch( q * 0.8 + 3.0 ), cRausch( q * 0.8 + 9.0 ) ); float a = abs( cRausch( q * 1.3 ) - 0.5 ), b = abs( cRausch( q * 1.3 + vec2( 17.0 - uZeit * 0.15, 5.0 ) ) - 0.5 ); f = mix( f, f * 1.12 + 0.13, ( 1.0 - smoothstep( 0.02, 0.05, min( a, b ) ) ) * nah * 0.75 );
// Schaum am Ufer und unter dem Wasserfall
float s1 = fract( t * 9.0 + uZeit * 0.16 ); f = mix( f, vec3( 1.0 ), ( 1.0 - smoothstep( 0.18, 0.24, t ) ) * ( 1.0 - smoothstep( 0.1, 0.16, abs( s1 - 0.5 ) + ( cRausch( p * 0.3 ) - 0.5 ) * 0.3 ) ) * 0.7 );
if ( U.y > 0.0 ) { float e = length( p - vec2( ${f1(FALL.x)}, ${f1(FALL.z)} ) ); f = mix( f, vec3( 1.0 ), vStreifen( e * 0.16 - uZeit * 0.7 + cRausch( p * 0.4 ) * 0.5, 0.34, 0.06 ) * U.y ); }
// Wasserstrudel
vec2 z = p - vec2( ${f1(STRUDEL.x)}, ${f1(STRUDEL.z)} ); float r = length( z ); if ( r < 56.0 ) {
  float w = atan( z.y, z.x ), l = log( r + 2.0 ), x = w / 6.28318 * 3.0 + l * 2.1 + uZeit * 0.42, n = cRausch( vec2( cos( w ) * 3.0 + l * 5.0, sin( w ) * 3.0 + uZeit * 0.2 ) ), an = 1.0 - smoothstep( 30.0, 54.0, r );
  vec3 tief = mix( ${v3(0x064a78)}, ${v3(0x12b7c4)}, smoothstep( 3.0, 34.0, r ) ); tief = mix( tief, ${v3(0x6af0e0)}, vStreifen( x + n * 0.35, 0.36, 0.08 ) * 0.75 ); tief = mix( tief, vec3( 1.0 ), vStreifen( x * 2.0 + n * 0.6 + 0.2, 0.13, 0.04 ) * smoothstep( 3.0, 12.0, r ) ); f = mix( f, tief, an );
}
// Glitzern zur Sonne hin
vec3 v = normalize( P - cameraPosition ), o = normalize( vec3( ( cRausch( p * 0.35 + uZeit * 0.5 ) - 0.5 ) * 0.5, 1.0, ( cRausch( p * 0.35 + 40.0 - uZeit * 0.4 ) - 0.5 ) * 0.5 ) ); float gl = max( dot( reflect( v, o ), uSonnenort ), 0.0 ); cLeucht += uSonne * ( smoothstep( 0.965, 0.985, gl ) * 0.55 + pow( gl, 14.0 ) * 0.16 );
f *= 1.05;` });

  const strom = STROEME.map((q, i) => `{ float d = w - ${f1(q.w * Math.PI / 180)} - 0.1 * sin( r * 0.085 + ${f1(i * 2)} ); d = atan( sin( d ), cos( d ) ) * r; float b = ${f1(q.b)} * ( 0.82 + 0.26 * cRausch( vec2( r * 0.16, ${f1(i * 9)} ) ) ) * ( 1.0 - smoothstep( ${f1(q.bis - 14)}, ${f1(q.bis)}, r ) ), e = 1.0 - abs( d ) / max( b, 0.01 ); if ( e > m ) { m = e; quer = d; nr = ${f1(i)}; } }`).join('\n');
  const berg = s({ rand: 0.35, muster: /* glsl */ `${FERN}
vec2 z = P.xz - vec2( ${f1(VULKAN.x)}, ${f1(VULKAN.z)} ); float r = length( z ), w = atan( z.y, z.x ), m = -9.0, quer = 0.0, nr = 0.0;
${strom}
float g = cWolkig( vec2( w * 9.0, r * 0.05 ) ), h = cWolkig( P.xz * 0.09 + P.y * 0.06 ), y = P.y + ( g - 0.5 ) * 26.0;
f = mix( ${v3(F.fels)}, ${v3(F.felsHell)}, smoothstep( 0.5, 0.56, h ) * 0.6 ); f = mix( f, ${v3(F.felsDunkel)}, smoothstep( 0.5, 0.45, g ) * 0.55 ); f = mix( f, ${v3(F.felsDunkel)}, smoothstep( 62.0, 74.0, y ) * 0.75 );
// Bänder im Gestein
f = mix( f, f * 1.28, vStreifen( y * 0.075 + g, 0.22, 0.08 + cE * 0.0006 ) * 0.7 );
// Dschungel klettert die Hänge hinauf, steile Stellen bleiben Fels
float gr = ( 1.0 - smoothstep( 34.0, 40.0, y + ( h - 0.5 ) * 20.0 ) ) * smoothstep( 0.3, 0.42, N.y + ( h - 0.5 ) * 0.3 ) * step( ${f1(VULKAN.innen - 0.5)}, r ); gr = max( gr, ( 1.0 - smoothstep( 26.0, 30.0, y + ( h - 0.5 ) * 24.0 ) ) * step( r, ${f1(VULKAN.innen)} ) ); vec3 gruen = mix( ${v3(0x1c8f58)}, ${v3(F.gras)}, smoothstep( 0.42, 0.5, h ) ); gruen = mix( gruen, ${v3(F.wiese)}, smoothstep( 0.58, 0.64, h ) ); f = mix( f, gruen, gr );
// Straßensims: heller Sand
f = mix( f, mix( ${v3(F.sand)}, ${v3(0xe2b27a)}, h ), smoothstep( ${f1(VULKAN.innen - 0.6)}, ${f1(VULKAN.innen + 0.4)}, r ) * ( 1.0 - smoothstep( ${f1(VULKAN.aussen + 0.6)}, ${f1(VULKAN.aussen + 1.6)}, r + ( h - 0.5 ) * 3.0 ) ) * ( 1.0 - smoothstep( -1.2, -0.6, m ) ) );
// Lava: Kratersee und Ströme, daneben verbrannter Rand mit Glutschein
if ( r < ${f1(VULKAN.see + 1.6)} ) { m = 1.0; f = vLava( z * 1.4 + uZeit * 1.2, 1.0, 0.0 ); cLeucht += f * 1.1; }
else { f = mix( f, ${v3(0x35203a)}, smoothstep( -0.75, -0.35, m ) ); cLeucht += ${v3(F.lava)} * smoothstep( -1.6, 0.0, m ) * 0.22; if ( m > 0.0 ) { f = vLava( vec2( quer, r - uZeit * 7.0 + nr * 40.0 ), m, 0.5 ); cLeucht += f * 0.75; } cLeucht += ${v3(F.lava)} * smoothstep( 88.0, 112.0, P.y ) * 0.35; }` });
  // uv = (quer in Metern, längs in Metern); die Farbe rot sagt, wie steil es fließt
  const lava = s({ bunt: true, rand: 0, muster: `float st = f.r; f = vLava( vec2( U.x, U.y - uZeit * 5.0 ), 1.0, st ); cLeucht += f * 0.7;` });
  const fall = s({ bunt: false, rand: 0.3, muster: /* glsl */ `float l = U.y - uZeit * 26.0, a = cRausch( vec2( U.x * 0.8, l * 0.05 ) ), b = cRausch( vec2( U.x * 2.1 + 4.0, l * 0.11 ) ), k = a * 0.6 + b * 0.4; f = mix( ${v3(0x35cfd6)}, ${v3(0x8df0ea)}, smoothstep( 0.36, 0.42, k ) ); f = mix( f, vec3( 1.0 ), smoothstep( 0.55, 0.6, k ) ); f = mix( f, vec3( 1.0 ), smoothstep( 0.0, 9.0, 8.0 - P.y + a * 5.0 ) * 0.8 ); cLeucht += f * 0.12;` });
  return { c, s, boden, meer, berg, lava, fall, mats: { farbe, leucht, wand: bambus, holz: planken, stoff: knochen, bild: segel, bett: stroh, buch: farbe, vorhang: farbe, glas: farbe } };
}

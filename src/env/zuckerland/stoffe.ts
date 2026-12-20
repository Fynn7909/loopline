import * as THREE from 'three';
import { Comic, type StoffOpt } from '../comic/stoff.ts';
import type { Mats } from '../kit.ts';
import { F, SONNE, TORTE } from './masse.ts';

/** Farben, Muster und Materialien der Zuckerwelt. Alle Muster sind gerechnet, es gibt keine Bilder. */
export const welt = (): Comic => new Comic({ oben: 0x16b2da, mitte: 0xffe6d2, unten: 0xffb184, schatten: 0xbf9fe2, abglanz: 0x4a1f3c, sonne: 0xfff3e0, rand: 0xfff2e4, sicht: 1900, kraft: 1.36 }, SONNE);

const v3 = (h: number) => { const c = new THREE.Color(h); return `vec3( ${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)} )`; };
export const KOPF = /* glsl */ `
vec3 zBunt( float z ) { z *= 6.0; return z < 1.0 ? ${v3(F.pink)} : z < 2.0 ? ${v3(F.gelb)} : z < 3.0 ? ${v3(F.tuerkis)} : z < 4.0 ? ${v3(F.gruen)} : z < 5.0 ? ${v3(F.lila)} : ${v3(F.orange)}; }
/** Streifen mit gleich weichem Rand: 0 oder 1, x zählt Streifenpaare. Verschwimmt in der Ferne statt zu flimmern. */
float zStreifen( float x, float anteil, float fein ) { float d = abs( fract( x ) - 0.5 ) * 2.0, w = 0.05 + fein; return mix( 1.0 - smoothstep( anteil - w, anteil + w, d ), anteil, smoothstep( 0.4, 1.4, fein ) ); }
`;
/** Höhen der Tortenstockwerke: [Radius, unten, oben]. Der unterste Radius wird beim Bauen an die Bahn angepasst. */
export const STOCK = [[38.5, 1, 25], [28.5, 25, 43], [19, 43, 59], [10.5, 59, 72]] as const;

export interface Stoffe { mats: Mats; c: Comic; boden: THREE.Material; schoko: THREE.Material; fall: THREE.Material; milch: THREE.Material; s(o: StoffOpt): THREE.MeshLambertMaterial }
export function stoffe(c: Comic): Stoffe {
  const s = (o: StoffOpt) => c.stoff({ kopf: KOPF, ...o }), fern = 'float cE = length( P - cameraPosition );';
  // Zuckerstange und alles Gestreifte: uv = (Meter längs, einmal rundherum); Eckpunktfarbe wechselt mit Sahneweiß.
  const stange = s({ bunt: true, glanz: 0.95, muster: `${fern} f = mix( f, ${v3(F.weiss)}, zStreifen( U.x * 0.16 + U.y, 0.5, cE * 0.0011 ) );` });
  // Waffel: Rauten mit vertieften Feldern. uv in Metern.
  const waffel = s({ bunt: true, glanz: 0.25, muster: `${fern} vec2 q = vec2( U.x + U.y, U.x - U.y ) * 0.32; vec2 g = abs( fract( q ) - 0.5 ); float w = 0.05 + cE * 0.0012, r = smoothstep( 0.34 - w, 0.34 + w, max( g.x, g.y ) ); vec2 h = fract( q ) - 0.5; f = mix( f * vec3( 0.83, 0.68, 0.5 ), f * 1.08, mix( r, 0.45, smoothstep( 160.0, 420.0, cE ) ) ); f *= 1.0 + 0.1 * ( 1.0 - r ) * sign( h.x + h.y ) * smoothstep( 160.0, 60.0, cE );` });
  // Zuckerbestreut: feine helle Kristalle
  const zucker = s({ bunt: true, glanz: 0.3, gummi: 0.55, rand: 0.9, muster: `${fern} f = mix( f, vec3( 1.0 ), cPunkte( ( abs( N.y ) > 0.65 ? P.xz : vec2( P.x + P.z, P.y * 1.3 ) ) * 2.0, 0.6, 0.2 ) * 0.6 + 0.06 );` });
  const schokolade = s({ bunt: true, glanz: 0.7, rand: 0.7, muster: 'f *= 0.94 + 0.12 * cRausch( P.xz * 0.12 + P.y * 0.2 );' });
  const bogen = s({ glanz: 0.5, leucht: 0.14, rand: 0.35, bunt: true, muster: `${fern} float k = U.x * 6.0, i = floor( k ), q = fract( k ); vec3 a = i < 1.0 ? ${v3(F.rot)} : i < 2.0 ? ${v3(F.orange)} : i < 3.0 ? ${v3(F.gelb)} : i < 4.0 ? ${v3(F.gruen)} : i < 5.0 ? ${v3(F.blau)} : ${v3(F.lila)}; f *= a * ( 0.9 + 0.22 * smoothstep( 0.0, 0.5, q ) * smoothstep( 1.0, 0.6, q ) );` });
  const [a, b2, c3] = STOCK, torte = s({ bunt: true, glanz: 0.25, muster: /* glsl */ `${fern}
vec2 q = P.xz - vec2( ${TORTE.x.toFixed(1)}, ${TORTE.z.toFixed(1)} ); float w = atan( q.y, q.x ), r = length( q );
if ( P.y < ${a[2].toFixed(1)} ) { // Biskuit, Marmelade, Sahne
  float y = ( P.y - ${a[1].toFixed(1)} ) / 6.0 + ( cRausch( vec2( w * 14.0, floor( ( P.y - 1.0 ) / 6.0 ) ) ) - 0.5 ) * 0.09, i = floor( y ), t = fract( y ), e = 0.015 + cE * 0.0004;
  f = mod( i, 2.0 ) < 0.5 ? ${v3(0xffd98a)} : ${v3(0xff9fbe)}; float pore = cStreusel( vec2( w * r, P.y ) * 0.85, 0.45 ).x; f *= 1.0 - pore * 0.16; f *= 0.93 + 0.1 * cRausch( vec2( w * r, P.y ) * 0.5 );
  f = mix( f, ${v3(F.weiss)}, smoothstep( 0.72 - e, 0.72 + e, t ) ); f = mix( f, i < 1.5 ? ${v3(F.himbeer)} : ${v3(F.rot)}, smoothstep( 0.85 - e, 0.85 + e, t ) * ( 1.0 - smoothstep( 0.97, 1.0, t ) ) );
} else if ( P.y < ${b2[2].toFixed(1)} ) { f = ${v3(F.weiss)}; vec2 k = cStreusel( vec2( w * r, P.y ) * 0.62, 0.62 ); f = mix( f, zBunt( k.y ), k.x ); }
else if ( P.y < ${c3[2].toFixed(1)} ) f = mix( ${v3(F.rosa)}, ${v3(0xffc4dc)}, zStreifen( w / 6.2832 * 22.0, 0.5, cE * 0.0006 ) );
else { vec2 k = vec2( w / 6.2832 * 14.0, P.y * 0.22 ); k.x += 0.5 * mod( floor( k.y ), 2.0 ); vec2 g = fract( k ) - 0.5; f = mix( ${v3(F.minze)}, ${v3(F.weiss)}, 1.0 - smoothstep( 0.22, 0.26 + cE * 0.0004, length( g ) ) ); }` });
  const farbe = s({ bunt: true, rm: true }), leucht = s({ bunt: true, leucht: 1.2, rand: 0 });
  const boden = s({
    rand: 0, kopf: KOPF, muster: /* glsl */ `${fern}
float g = cWolkig( P.xz * 0.016 ), h = cWolkig( P.xz * 0.05 + 4.0 ), nah = smoothstep( 260.0, 60.0, cE );
f = mix( ${v3(0x7fe0a8)}, ${v3(0xb4f2c4)}, smoothstep( 0.42, 0.5, g + ( h - 0.5 ) * 0.16 ) * 0.6 + smoothstep( 0.56, 0.62, g + ( h - 0.5 ) * 0.16 ) * 0.4 );
// rosa Zuckerguss in Pfützen, mit hellem Rand
float p = cWolkig( P.xz * 0.012 + 31.0 ) + ( h - 0.5 ) * 0.1; f = mix( f, ${v3(0xffe3ee)}, smoothstep( 0.585, 0.593, p ) ); f = mix( f, ${v3(0xffaccd)}, smoothstep( 0.6, 0.608, p ) ); f = mix( f, ${v3(0xff97c0)}, smoothstep( 0.66, 0.67, p ) );
// Streusel auf dem Guss
vec2 k = cStreusel( P.xz * 0.5, 0.5 ); f = mix( f, zBunt( k.y ), k.x * nah * smoothstep( 0.6, 0.61, p ) );
// Keksrand neben der Bahn, Schokolade am Ufer
float d = U.x * 64.0 + ( cRausch( P.xz * 0.22 ) - 0.5 ) * 2.6; vec3 keks = mix( ${v3(0xffd590)}, ${v3(0xffe6b4)}, smoothstep( 0.4, 0.6, cRausch( P.xz * 0.7 ) ) ); keks = mix( keks, ${v3(0xc98a48)}, cStreusel( P.xz * 0.8 + 9.0, 0.3 ).x * nah );
f = mix( f, ${v3(F.weiss)}, 1.0 - smoothstep( 14.2, 14.6, d ) ); f = mix( f, keks, 1.0 - smoothstep( 13.0, 13.4, d ) );
float u = U.y + ( cRausch( P.xz * 0.25 ) - 0.5 ) * 0.12; f = mix( f, ${v3(F.sahne)}, smoothstep( 0.42, 0.45, u ) ); f = mix( f, ${v3(0x9a5430)}, smoothstep( 0.55, 0.58, u ) );
f *= 0.94 + 0.1 * smoothstep( 0.0, 22.0, P.y );`,
  });
  // Fließende Schokolade: helle Schlieren ziehen mit, am Ufer ein Saum. uv = (Meter quer 0…1, Meter längs)
  const fluss = (tempo: number, steil: boolean) => s({
    rand: steil ? 0.4 : 0.15, glanz: 0.9, farbe: 0x7a3a1c, muster: /* glsl */ `
float l = U.y - uZeit * ${tempo.toFixed(1)}, q = U.x * 11.0 + ( cRausch( vec2( U.x * 5.0, l * 0.05 ) ) - 0.5 ) * 2.4; float a = cRausch( vec2( q, l * ${steil ? '0.07' : '0.1'} ) ), b = cRausch( vec2( q * 2.3 + 5.0, l * 0.16 ) );
f = mix( ${v3(0x54230f)}, ${v3(0x8a4420)}, smoothstep( 0.38, 0.5, a ) ); f = mix( f, ${v3(0xb9693a)}, smoothstep( 0.62, 0.7, a * 0.7 + b * 0.3 ) ); f = mix( f, ${v3(0xf0b888)}, smoothstep( 0.74, 0.78, a * 0.6 + b * 0.4 ) * 0.8 );
${steil ? '' : `float s = min( U.x, 1.0 - U.x ) * 2.0; f = mix( f, ${v3(0xf3cfa6)}, ( 1.0 - smoothstep( 0.05, 0.1, s + ( b - 0.5 ) * 0.1 ) ) * 0.7 );`}`,
  });
  const milch = s({ rand: 0.1, glanz: 0.8, muster: `vec2 q = P.xz * 0.16; float a = cWolkig( q + vec2( uZeit * 0.1, 0.0 ) + 1.6 * cRausch( q * 0.7 - uZeit * 0.06 ) ); f = mix( ${v3(0xff8fbd)}, ${v3(0xffb6d4)}, smoothstep( 0.4, 0.46, a ) ); f = mix( f, ${v3(0xffe9f1)}, smoothstep( 0.56, 0.6, a ) );` });
  return { c, s, boden, schoko: fluss(9, false), fall: fluss(34, true), milch, mats: { farbe, leucht, wand: stange, bild: waffel, stoff: zucker, buch: schokolade, bett: torte, vorhang: bogen, holz: farbe, glas: farbe } };
}

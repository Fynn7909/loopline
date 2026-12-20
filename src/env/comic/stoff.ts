import * as THREE from 'three';

/**
 * Comic-Material für die Chaos-Welten. Je Welt ein `Comic` mit ihren Farben anlegen, daraus alle Stoffe ziehen:
 *   const c = new Comic({ oben: 0x3cc8d8, … });
 *   const lack = c.stoff({ farbe: 0xff5588, glanz: 0.8 });                      // Eckpunkt- und Instanzfarben zählen immer mit
 *   const boden = c.stoff({ muster: 'f = mix(f, uA, cRausch(P.xz * 0.1));' });  // eigene Farbe je Bildpunkt
 *   pro Bild: c.zeit.value = zeit;   am Ende: c.dispose();
 * Schattierung: zwei weiche Stufen, farbiger Schatten, helle Kante, rundes Glanzlicht, Ferne verschwimmt in Himmelsfarbe.
 * Baut auf MeshLambertMaterial auf, darum gelten Schattenkarten, Raumlicht und Autoschatten aus src/fx/licht von selbst.
 *
 * In `muster` (Fragment) gibt es: `vec3 f` (Farbe, ändern!), `vec3 P` (Weltort), `vec3 O` (Ort im Teil), `vec3 N` (Normale im Teil),
 *   `vec2 U` (uv), `float uZeit`, `vec3 cLeucht` (Eigenleuchten, darauf addieren), `float cGlanz` (0…1), cZufall, cRausch, cWolkig, cStreusel, cPunkte.
 * In `bewegung` (Vertex) gibt es: `vec3 transformed` (ändern!), `vec3 cI` (Ort der Instanz), `float uZeit`.
 */
export interface ComicFarben {
  /** Himmel: Scheitel, Mitte, Horizont. Der Horizont ist auch der Dunst. */
  oben: THREE.ColorRepresentation; mitte: THREE.ColorRepresentation; unten: THREE.ColorRepresentation;
  /** Womit die Farbe im Schatten malgenommen wird (kräftig farbig, nie grau), und was der Boden von unten zurückwirft. */
  schatten: THREE.ColorRepresentation; abglanz: THREE.ColorRepresentation;
  sonne: THREE.ColorRepresentation; /** Kantenlicht. */ rand: THREE.ColorRepresentation;
  /** Entfernung, ab der die Ferne deutlich im Dunst liegt. */
  sicht: number; /** Allgemeine Helligkeit, 1 = normal. */ kraft?: number;
}
export interface StoffOpt {
  farbe?: THREE.ColorRepresentation; /** Eckpunktfarben benutzen. */ bunt?: boolean;
  /** Glanzlicht 0…1. Teile aus dem `Bau` bringen ihren Glanz je Eckpunkt mit (`rm: true`). */
  glanz?: number; rm?: boolean;
  /** Kantenlicht 0…1, Vorgabe 0,5. Auf großen flachen Böden 0. */ rand?: number;
  /** Durchscheinend wie Gummibärchen, 0…1. */ gummi?: number;
  /** Eigenleuchten als Anteil der Farbe. */ leucht?: number;
  muster?: string; bewegung?: string; /** Zusätzliche GLSL-Funktionen und Uniforms für `muster` und `bewegung`. */ kopf?: string; uniforms?: Record<string, THREE.IUniform>;
  seite?: THREE.Side; deckung?: number; tiefe?: boolean;
}

export const GLSL_COMIC = /* glsl */ `
float cZufall( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
float cRausch( vec2 p ) { vec2 i = floor( p ), g = fract( p ); g = g * g * ( 3.0 - 2.0 * g ); return mix( mix( cZufall( i ), cZufall( i + vec2( 1.0, 0.0 ) ), g.x ), mix( cZufall( i + vec2( 0.0, 1.0 ) ), cZufall( i + 1.0 ), g.x ), g.y ); }
float cWolkig( vec2 p ) { return cRausch( p ) * 0.55 + cRausch( p * 2.1 + 7.3 ) * 0.3 + cRausch( p * 4.3 + 3.1 ) * 0.15; }
/** Streusel: kleine runde Stäbchen in einem Raster. x = Deckung, y = Zufallszahl des Stäbchens. */
vec2 cStreusel( vec2 p, float dichte ) {
  vec2 i = floor( p ), g = fract( p ) - 0.5; float z = cZufall( i ), w = z * 6.2832; if ( cZufall( i + 3.7 ) > dichte ) return vec2( 0.0 );
  g += ( vec2( cZufall( i + 1.3 ), cZufall( i + 2.9 ) ) - 0.5 ) * 0.34; g = mat2( cos( w ), -sin( w ), sin( w ), cos( w ) ) * g; g.x -= clamp( g.x, -0.17, 0.17 );
  float d = length( g ), b = fwidth( p.x ) + fwidth( p.y ); return vec2( ( 1.0 - smoothstep( 0.075, 0.095 + b, d ) ) * ( 1.0 - smoothstep( 0.35, 0.9, b ) ), cZufall( i + 5.1 ) );
}
/** Zuckerkristalle, Sterne, Poren: ein runder Punkt je Feld, 0…1. */
float cPunkte( vec2 p, float dichte, float r ) { vec2 i = floor( p ), g = fract( p ) - 0.5 - ( vec2( cZufall( i + 1.3 ), cZufall( i + 2.9 ) ) - 0.5 ) * 0.5; float b = fwidth( p.x ) + fwidth( p.y ); return step( cZufall( i ), dichte ) * ( 1.0 - smoothstep( r, r + 0.06 + b, length( g ) ) ) * ( 1.0 - smoothstep( 0.3, 1.0, b ) ); }
/** Himmelsverlauf in Blickrichtung, ohne Wolken. */
uniform vec3 uOben, uMitte, uUnten, uSonne, uSonnenort;
vec3 cHimmel( vec3 d ) {
  float y = max( d.y, 0.0 ), s = max( dot( d, uSonnenort ), 0.0 ); vec3 f = mix( uUnten, uMitte, smoothstep( 0.0, 0.16, y ) ); f = mix( f, uOben, smoothstep( 0.1, 0.5, y ) );
  return f * 1.7 + uSonne * ( pow( s, 6.0 ) * 0.1 + pow( s, 40.0 ) * 0.14 );
}
`;

const VP = /* glsl */ `varying vec3 vCP, vCO, vCN; varying vec2 vCU; uniform float uZeit;
#ifdef COMIC_RM
attribute vec2 rm; varying float vCG;
#endif
`;
const FP = /* glsl */ `varying vec3 vCP, vCO, vCN; varying vec2 vCU; uniform float uZeit, uGlanz, uRand, uGummi, uLeucht, uSicht, uKraft; uniform vec3 uSchatten, uAbglanz, uRandfarbe;
#ifdef COMIC_RM
varying float vCG;
#endif
vec3 cLeucht = vec3( 0.0 ); float cGlanz = 0.0, cHell = 0.0, cPunkt = 0.0;
${GLSL_COMIC}`;
/** Ersetzt die Lambert-Rechnung: sammelt nur, wie hell und wie nah am Glanzpunkt der Bildpunkt ist. */
const LICHT = /* glsl */ `
void RE_Direct_Comic( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
  #if NUM_DIR_LIGHTS > 0
    float s = directLight.color.g / max( directionalLights[ 0 ].color.g, 1e-4 ), n = dot( geometryNormal, directLight.direction );
    cHell += s * ( smoothstep( -0.04, 0.14, n ) * 0.68 + smoothstep( 0.38, 0.62, n ) * 0.32 );
    cPunkt += s * smoothstep( 0.0, 0.1, n ) * max( dot( geometryNormal, normalize( directLight.direction + geometryViewDir ) ), 0.0 );
  #endif
}
#undef RE_Direct
#define RE_Direct RE_Direct_Comic
`;
const ENDE = /* glsl */ `
  float cNV = saturate( dot( geometryNormal, geometryViewDir ) ), cAo = llA.x; cHell = min( cHell, 1.0 );
  if ( uLL[ 0 ].w > 0.0 ) cAo *= mix( 1.0, texture( uRaumlicht, clamp( ( llP + llN * 3.5 - uLL[ 0 ].xyz ) * uLL[ 1 ].xyz, 0.0, 1.0 ) ).r, uLL[ 0 ].w );
  vec3 cF = diffuseColor.rgb, cDunkel = uSchatten * ( 0.86 + 0.28 * max( llN.y, 0.0 ) ) + uAbglanz * max( -llN.y * 0.7 + 0.3, 0.0 );
  cDunkel = mix( cDunkel, vec3( 0.95 ), uGummi * 0.6 );
  vec3 outgoingLight = cF * mix( cDunkel * mix( uSchatten * 0.55 + 0.2, vec3( 1.0 ), cAo ), uSonne * mix( 0.8, 1.0, cAo ), cHell );
  outgoingLight += cF * cF * uGummi * ( 0.35 + 0.5 * pow( 1.0 - cNV, 2.0 ) );
  // Kantenlicht nur, wo der Himmel hinkommt: oben und seitlich stark, unten kaum.
  outgoingLight += uRandfarbe * uRand * smoothstep( 0.3, 0.75, pow( 1.0 - cNV, 2.2 ) ) * ( 0.35 + 0.45 * max( llN.y, 0.0 ) + 0.3 * cHell ) * cAo * ( 0.35 + 0.65 * cF );
  outgoingLight += uSonne * cGlanz * ( smoothstep( 0.965, 0.985, cPunkt ) * 0.75 + smoothstep( 0.82, 0.97, cPunkt ) * 0.14 );
  outgoingLight = ( outgoingLight + cLeucht + cF * uLeucht ) * uKraft;
  { vec3 cD = vCP - cameraPosition; float cT = length( cD ); cD /= max( cT, 1e-3 ); outgoingLight = mix( outgoingLight, cHimmel( normalize( vec3( cD.x, max( cD.y, 0.03 ), cD.z ) ) ), 0.88 * ( 1.0 - exp( -pow( cT / uSicht, 2.0 ) ) ) ); }
`;

const lin = (c: THREE.ColorRepresentation): THREE.Color => new THREE.Color(c);
export class Comic {
  readonly zeit = { value: 0 };
  /** Für alle Stoffe und den Himmel gemeinsam; Änderungen wirken sofort überall. */
  readonly uniforms: Record<string, THREE.IUniform>;
  private stoffe: THREE.Material[] = [];
  constructor(f: ComicFarben, sonne: readonly [number, number, number]) {
    this.uniforms = {
      uZeit: this.zeit, uOben: { value: lin(f.oben) }, uMitte: { value: lin(f.mitte) }, uUnten: { value: lin(f.unten) }, uSchatten: { value: lin(f.schatten) }, uAbglanz: { value: lin(f.abglanz) },
      uSonne: { value: lin(f.sonne) }, uRandfarbe: { value: lin(f.rand) }, uSonnenort: { value: new THREE.Vector3(...sonne).normalize() }, uSicht: { value: f.sicht }, uKraft: { value: f.kraft ?? 1 },
    };
  }
  stoff(o: StoffOpt = {}): THREE.MeshLambertMaterial {
    const m = new THREE.MeshLambertMaterial({ color: o.farbe ?? 0xffffff, vertexColors: !!o.bunt, side: o.seite ?? THREE.FrontSide, transparent: o.deckung !== undefined, opacity: o.deckung ?? 1, depthWrite: o.tiefe ?? true });
    const eigene = { uGlanz: { value: o.glanz ?? 0 }, uRand: { value: o.rand ?? 0.5 }, uGummi: { value: o.gummi ?? 0 }, uLeucht: { value: o.leucht ?? 0 } };
    if (o.rm) m.defines = { ...m.defines, COMIC_RM: 1 };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.uniforms, eigene, o.uniforms);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VP}${o.bewegung ? o.kopf ?? '' : ''}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvCO = position; vCN = normal; vCU = uv;
#ifdef COMIC_RM
vCG = 1.0 - smoothstep( 0.2, 0.7, rm.x );
#endif
${o.bewegung ? `{ vec3 cI = vec3( 0.0 );\n#ifdef USE_INSTANCING\ncI = instanceMatrix[ 3 ].xyz;\n#endif\n${o.bewegung} }` : ''}`)
        .replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 cW = vec4( transformed, 1.0 );\n#ifdef USE_INSTANCING\ncW = instanceMatrix * cW;\n#endif\nvCP = ( modelMatrix * cW ).xyz; }');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vViewPosition;\n${FP}${o.kopf ?? ''}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\ncGlanz = uGlanz;\n#ifdef COMIC_RM\ncGlanz = vCG;\n#endif\n${o.muster ? `{ vec3 f = diffuseColor.rgb, P = vCP, O = vCO, N = vCN; vec2 U = vCU;\n${o.muster}\ndiffuseColor.rgb = f; }` : ''}`)
        .replace('#include <lights_lambert_pars_fragment>', `${THREE.ShaderChunk.lights_lambert_pars_fragment.replace('varying vec3 vViewPosition;', '')}\n${LICHT}`)
        .replace('vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;', ENDE);
    };
    const key = `comic|${o.rm ? 1 : 0}|${o.kopf ?? ''}|${o.muster ?? ''}|${o.bewegung ?? ''}`; m.customProgramCacheKey = () => key;
    this.stoffe.push(m); return m;
  }
  /** Fremdes Material beim Aufräumen mitnehmen. */
  merke<T extends THREE.Material>(m: T): T { this.stoffe.push(m); return m; }
  dispose(): void { this.stoffe.forEach(m => m.dispose()); this.stoffe.length = 0; }
}

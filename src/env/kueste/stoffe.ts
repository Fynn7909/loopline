import * as THREE from 'three';
import { patch } from '../materialien.ts';
import { TUNNEL, type Stufe } from './gelaende.ts';

/** Texturen (tools/blender/env/kueste_texturen.py) und Materialien der Küste; merkt sich alles zum Wegwerfen. */
export class Vorrat {
  readonly s: Stufe; private tex: THREE.Texture[] = []; private mat: THREE.Material[] = []; private laden: Promise<unknown>[] = []; private da = new Map<string, THREE.Texture>(); private loader = new THREE.TextureLoader();
  constructor(s: Stufe) { this.s = s; }
  bild(name: string, farbe = false, o: { einmal?: boolean; groesse?: number } = {}): THREE.Texture {
    const alt = this.da.get(name); if (alt) return alt; const gr = o.groesse ?? (this.s ? 1024 : 512);
    const t = new THREE.Texture(), p = this.loader.loadAsync(`${import.meta.env.BASE_URL}textures/env/kueste/${gr}/${name}.webp`).then(q => { t.image = q.image; t.needsUpdate = true; }, () => console.error('Textur fehlt:', name));
    this.laden.push(p); if (farbe) t.colorSpace = THREE.SRGBColorSpace; if (!o.einmal) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = [2, 6, 12][this.s]; this.tex.push(t); this.da.set(name, t); return t;
  }
  eigene<T extends THREE.Texture>(t: T): T { this.tex.push(t); return t; }
  merke<M extends THREE.Material>(m: M): M { this.mat.push(m); return m; }
  std(o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial { return this.merke(new THREE.MeshStandardMaterial(o)); }
  async bereit(): Promise<void> { await Promise.all(this.laden); }
  dispose(): void { this.tex.forEach(t => t.dispose()); this.mat.forEach(m => m.dispose()); }
}

const WELT_V = (s: THREE.WebGLProgramParametersWithUniforms, pars = '', code = '') => {
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vOrt; varying vec3 vWn; ${pars}`).replace('#include <begin_vertex>', `#include <begin_vertex>
vec4 kO = vec4( transformed, 1.0 ); vec3 kN = objectNormal;
#ifdef USE_INSTANCING
kO = instanceMatrix * kO; kN = mat3( instanceMatrix ) * kN;
#endif
vOrt = ( modelMatrix * kO ).xyz; vWn = mat3( modelMatrix ) * kN; ${code}`);
};

/**
 * Boden und Fels in einem Material. Attribut `art` (Fels, Sand, Erde, Asphalt) mischt die Oberflächen, Rauschen löst die Übergänge auf.
 * Felsbänke folgen der Höhe und laufen so durch Klippe, Tunnelberg und Einschnitte durch.
 */
export function bodenStoff(v: Vorrat): THREE.MeshStandardMaterial {
  const m = v.std({ roughness: 1 }), fein = v.s > 0, T = { tRausch: v.bild('rauschen'), tGras: v.bild('gras_col', true), tFels: v.bild('fels'), ...(fein ? { tGrasN: v.bild('gras_nrm'), tKies: v.bild('kies'), tSand: v.bild('sand'), tAsph: v.bild('asphalt') } : {}) };
  patch(m, 'kueste-boden' + v.s, s => {
    for (const [k, t] of Object.entries(T)) s.uniforms[k] = { value: t }; if (fein) s.defines = { ...s.defines, FEIN: 1 };
    WELT_V(s, 'attribute vec4 art; varying vec4 vArt;', 'vArt = art;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vOrt; varying vec3 vWn; varying vec4 vArt; uniform sampler2D tRausch, tGras, tFels;
#ifdef FEIN
uniform sampler2D tGrasN, tKies, tSand, tAsph;
#endif`).replace('#include <map_fragment>', `
vec3 P = vOrt, Nw = normalize( vWn ); float dW = length( cameraPosition - P );
vec4 gross = texture2D( tRausch, P.xz * 0.0031 ), mittel = texture2D( tRausch, P.xz * 0.023 ), klein = texture2D( tRausch, P.xz * 0.17 );
vec4 A = clamp( vArt + ( vec4( mittel.g, mittel.r, klein.g, 0.5 ) - 0.5 ) * 0.9 * smoothstep( 0.0, 0.25, vArt ) * ( 1.0 - smoothstep( 0.8, 1.0, vArt ) ), 0.0, 1.0 ); A = smoothstep( 0.32, 0.68, A );
// Gras: zwei Kachelgrößen gegen sichtbare Wiederholung, Sommerwiese mit trockenen Stellen
vec3 g1 = texture2D( tGras, P.xz / 3.4 ).rgb, g2 = texture2D( tGras, P.zx / 14.7 + 0.31 ).rgb; vec3 gr = mix( g1, g2, 0.42 ) * 1.22;
float trock = smoothstep( 0.35, 0.75, gross.r * 0.6 + mittel.r * 0.4 ); gr *= mix( vec3( 0.92, 1.0, 0.80 ), vec3( 1.50, 1.18, 0.78 ), trock ) * ( 0.74 + 0.52 * mittel.g );
// Fels: Schichten aus warmem Kalk und Ocker, Feuchte unten, Flechten oben
float lage = P.y + ( gross.g - 0.5 ) * 7.0 + ( mittel.r - 0.5 ) * 1.8, b1 = texture2D( tRausch, vec2( 0.37, lage * 0.021 ) ).g, b2 = texture2D( tRausch, vec2( 0.71, lage * 0.083 ) ).g; vec3 an = abs( Nw ); an = pow( an, vec3( 4.0 ) ); an /= an.x + an.y + an.z;
vec3 fx = texture2D( tFels, P.zy / vec2( 11.0, 9.0 ) ).rgb, fz = texture2D( tFels, P.xy / vec2( 11.0, 9.0 ) ).rgb, fy = texture2D( tFels, P.xz / 12.0 ).rgb; float fh = fx.b * an.x + fz.b * an.z + fy.b * an.y;
vec3 fe = mix( vec3( 0.245, 0.185, 0.135 ), vec3( 0.46, 0.375, 0.28 ), smoothstep( 0.25, 0.75, b1 ) ); fe = mix( fe, vec3( 0.42, 0.25, 0.14 ), smoothstep( 0.62, 0.8, b2 ) * 0.6 ); fe *= 0.45 + 0.85 * fh; fe *= mix( vec3( 1.0 ), vec3( 0.36, 0.37, 0.36 ), smoothstep( 2.6 + mittel.r * 1.5, 0.6, P.y ) );
fe = mix( fe, gr * 0.9, smoothstep( 0.72, 0.92, Nw.y + ( mittel.g - 0.5 ) * 0.3 ) * 0.75 );
vec3 sa = vec3( 0.52, 0.415, 0.275 ) * ( 0.82 + 0.3 * mittel.g ), er = vec3( 0.235, 0.17, 0.11 ) * ( 0.7 + 0.6 * klein.g ), as = vec3( 0.083, 0.085, 0.09 ) * ( 0.8 + 0.4 * mittel.r ); sa *= mix( 1.0, 0.55, smoothstep( 1.3, 0.25, P.y ) );
#ifdef FEIN
vec4 kn = texture2D( tKies, P.xz / 1.9 ), sn = texture2D( tSand, P.xz / 5.2 ), gn = texture2D( tGrasN, P.xz / 3.4 ), na = texture2D( tAsph, P.xz / 2.6 ); er *= 0.55 + 0.9 * kn.b; sa *= 0.86 + 0.24 * sn.b; as *= 0.7 + 0.6 * na.b;
#endif
er = mix( er, gr, 0.45 * klein.r );
vec3 bf = mix( gr, er, A.z ); bf = mix( bf, sa, A.y ); bf = mix( bf, fe, A.x ); bf = mix( bf, as, A.w ); diffuseColor.rgb *= bf;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( 0.96, 0.82, A.x ); roughnessFactor = mix( roughnessFactor, 0.5, smoothstep( 1.6, 0.4, P.y ) * max( A.x, A.y ) );')
      .replace('#include <normal_fragment_maps>', fein ? `
vec2 nf = ( gn.xy - 0.5 ) * 1.5 * ( 1.0 - smoothstep( 20.0, 120.0, dW ) * 0.6 ); nf = mix( nf, ( kn.xy - 0.5 ) * 1.4, A.z ); nf = mix( nf, ( sn.xy - 0.5 ) * 1.1, A.y ); nf = mix( nf, ( na.xy - 0.5 ) * 0.5, A.w );
vec3 nb = normalize( Nw + vec3( nf.x, 0.0, -nf.y ) );
vec3 rf = vec3( 0.0, fx.y - 0.5, fx.x - 0.5 ) * an.x + vec3( fz.x - 0.5, fz.y - 0.5, 0.0 ) * an.z + vec3( fy.x - 0.5, 0.0, 0.5 - fy.y ) * an.y; vec3 nr = normalize( Nw + rf * 1.7 );
normal = normalize( ( viewMatrix * vec4( mix( nb, nr, A.x ), 0.0 ) ).xyz );` : '');
  });
  return m;
}

/** Lampenreihen im Tunnel, gerechnet statt gesetzt: zwei Reihen alle 9 m. Nur Bahn und Tunnelwand fragen sie ab. */
export const LAMPEN = { abstand: 9, seite: 7.2, hoch: 11.5 };
const GLSL_TUNNEL = /* glsl */ `
uniform sampler2D tTunnel;
vec3 kTunnel( vec3 P, vec3 N ) {
  if ( abs( P.x - ${TUNNEL.x.toFixed(2)} ) > 11.0 || P.z < ${(TUNNEL.z0 - 14).toFixed(1)} || P.z > ${(TUNNEL.z1 + 14).toFixed(1)} ) return vec3( 0.0 );
  float y0 = texture2D( tTunnel, vec2( ( P.z - ${TUNNEL.z0.toFixed(1)} ) / ${(TUNNEL.z1 - TUNNEL.z0).toFixed(1)}, 0.5 ) ).r; if ( P.y > y0 + 13.6 || P.y < y0 - 1.0 ) return vec3( 0.0 );
  float k = floor( ( P.z - ${TUNNEL.z0.toFixed(1)} ) / ${LAMPEN.abstand.toFixed(1)} ), e = 0.0;
  for ( int i = -1; i <= 1; i ++ ) { float z = ${TUNNEL.z0.toFixed(1)} + ( k + 0.5 + float( i ) ) * ${LAMPEN.abstand.toFixed(1)}; if ( z < ${TUNNEL.z0.toFixed(1)} || z > ${TUNNEL.z1.toFixed(1)} ) continue;
    for ( int s = -1; s <= 1; s += 2 ) { vec3 L = vec3( ${TUNNEL.x.toFixed(2)} + float( s ) * ${LAMPEN.seite.toFixed(1)}, y0 + ${LAMPEN.hoch.toFixed(1)}, z ) - P; float q = dot( L, L ); L /= sqrt( q ); e += ( max( dot( N, L ), 0.0 ) * 0.9 + 0.1 ) * ( 0.25 + 0.75 * L.y * L.y ) / ( q + 2.0 ); } }
  return vec3( 1.0, 0.80, 0.56 ) * e * 15.0;
}
`;

/** Sichtbeton und Putz: Farbe aus den Eckpunkten, Struktur aus der Weltlage. Im Tunnel kommt das Lampenlicht dazu. */
export function betonStoff(v: Vorrat, tunnel: THREE.Texture): THREE.MeshStandardMaterial {
  const m = v.std({ roughness: 0.88, vertexColors: true }), tB = v.bild('beton'), tR = v.bild('rauschen'), fein = v.s > 0;
  patch(m, 'kueste-beton' + v.s, s => {
    s.uniforms.tB = { value: tB }; s.uniforms.tR = { value: tR }; s.uniforms.tTunnel = { value: tunnel }; WELT_V(s);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vOrt; varying vec3 vWn; uniform sampler2D tB, tR; ${GLSL_TUNNEL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
vec3 Nw = normalize( vWn ), an = pow( abs( Nw ), vec3( 4.0 ) ); an /= an.x + an.y + an.z; vec3 bx = texture2D( tB, vOrt.zy / 5.0 ).rgb, bz = texture2D( tB, vOrt.xy / 5.0 ).rgb, by = texture2D( tB, vOrt.xz / 5.0 ).rgb; float bh = bx.b * an.x + bz.b * an.z + by.b * an.y;
float strom = texture2D( tR, vec2( ( vOrt.x + vOrt.z ) * 0.11, vOrt.y * 0.006 ) ).g; diffuseColor.rgb *= ( 0.72 + 0.42 * bh ) * mix( 1.0, 0.66 + 0.5 * strom, 1.0 - an.y );`)
      .replace('#include <normal_fragment_maps>', fein ? 'vec3 rf = vec3( 0.0, bx.y - 0.5, bx.x - 0.5 ) * an.x + vec3( bz.x - 0.5, bz.y - 0.5, 0.0 ) * an.z + vec3( by.x - 0.5, 0.0, 0.5 - by.y ) * an.y; normal = normalize( ( viewMatrix * vec4( normalize( Nw + rf * 0.7 ), 0.0 ) ).xyz );' : '')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * kTunnel( vOrt, Nw );');
  });
  return m;
}

/** Lackierte und metallische Flächen: Rauheit und Metall aus den Eckpunkten (Attribut `rm` aus dem Baukasten), leichte Verwitterung. */
export function lackStoff(v: Vorrat): THREE.MeshStandardMaterial {
  const m = v.std({ roughness: 1, metalness: 1, vertexColors: true }), tR = v.bild('rauschen');
  patch(m, 'kueste-lack' + v.s, s => {
    s.uniforms.tR = { value: tR }; WELT_V(s, 'attribute vec2 rm; varying vec2 vRm;', 'vRm = rm;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOrt; varying vec3 vWn; varying vec2 vRm; uniform sampler2D tR;')
      .replace('#include <color_fragment>', '#include <color_fragment>\nvec3 kn = abs( normalize( vWn ) ); vec4 wt = texture2D( tR, ( kn.y > 0.7 ? vOrt.xz : vec2( vOrt.x + vOrt.z, vOrt.y * 0.35 ) ) * 0.13 ); diffuseColor.rgb *= 0.82 + 0.34 * wt.g;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp( vRm.x + ( wt.r - 0.5 ) * 0.22, 0.06, 1.0 );').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vRm.y;');
  });
  return m;
}

/**
 * Asphalt in Bahnkoordinaten: u quer (0…1 über 14 m), v längs (Texturlängen zu je zwei Teilen). `last` enthält je Streckenmeter, wie stark dort
 * gebremst oder gerutscht wird; danach richten sich Gummiabrieb und Glanz der Fahrspuren.
 */
export function asphaltStoff(v: Vorrat, last: THREE.Texture, tunnel: THREE.Texture, laenge: number, vMeter: number, stahl: boolean): THREE.MeshStandardMaterial {
  const m = v.std({ roughness: 1 }), tA = v.bild('asphalt'), tR = v.bild('rauschen'), fein = v.s > 0;
  patch(m, `kueste-asphalt${v.s}${stahl ? 's' : ''}`, s => {
    Object.assign(s.uniforms, { tA: { value: tA }, tR: { value: tR }, tLast: { value: last }, tTunnel: { value: tunnel } }); WELT_V(s, 'varying vec2 vBahn;', `vBahn = vec2( ( uv.x - 0.5 ) * 14.0, -uv.y * ${vMeter.toFixed(5)} );`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vOrt; varying vec3 vWn; varying vec2 vBahn; uniform sampler2D tA, tR, tLast; ${GLSL_TUNNEL}\nfloat kStrich( float x, float b ) { float w = fwidth( x ) * 0.75 + 0.004; return 1.0 - smoothstep( b - w, b + w, abs( x ) ); }`)
      .replace('#include <map_fragment>', `
float q = vBahn.x, l = vBahn.y; vec4 k1 = texture2D( tA, vec2( q, l ) / 1.7 ), r1 = texture2D( tR, vec2( q * 0.021, l * 0.0047 ) ), r2 = texture2D( tR, vec2( q * 0.23, l * 0.05 ) ); float stark = texture2D( tLast, vec2( l / ${laenge.toFixed(3)}, 0.5 ) ).r;
float spur = abs( abs( abs( q ) - 3.0 ) - 1.5 ), reif = exp( -pow( ( spur - 0.80 ) / 0.21, 2.0 ) ), gummi = clamp( reif * ( 0.34 + 0.85 * stark ) * ( 0.55 + 0.75 * r2.r ) + stark * 0.22 * r1.g, 0.0, 1.0 );
vec3 as = ${stahl ? 'vec3( 0.150, 0.152, 0.158 )' : 'mix( vec3( 0.118, 0.117, 0.118 ), vec3( 0.185, 0.178, 0.168 ), r1.r )'}; as *= 0.62 + 0.62 * k1.b; as *= 0.86 + 0.28 * r2.g;
${stahl ? `float fuge = kStrich( mod( l, 6.0 ) - 3.0, 0.02 ); as *= 1.0 - 0.75 * fuge; vec2 bz = vec2( abs( mod( l, 6.0 ) - 3.0 ) - 0.16, mod( q, 0.5 ) - 0.25 ); as *= 1.0 - 0.45 * ( 1.0 - smoothstep( 0.025, 0.045, length( bz ) ) );`
    : `// Ausbesserungen, Fertigernähte und feine Risse
float fl = floor( l / 43.0 ), fz = fract( sin( fl * 91.7 ) * 437.5 ), fa = step( 0.55, fz ) * step( fl * 43.0 + 6.0 + fz * 9.0, l ) * step( l, fl * 43.0 + 20.0 + fz * 17.0 ) * step( -3.0 + 3.0 * floor( fz * 6.99 - 3.0 ) , q ) * step( q, 3.0 * floor( fz * 6.99 - 3.0 ) ); as *= mix( 1.0, 0.66, fa );
float naht = max( kStrich( q, 0.012 ), max( kStrich( abs( q ) - 3.0, 0.010 ), kStrich( mod( l + 7.0, 61.0 ) - 30.0, 0.016 ) ) ); as *= 1.0 - 0.55 * naht * smoothstep( 0.2, 0.6, r2.g );`}
as = mix( as, vec3( 0.020, 0.020, 0.022 ), gummi * 0.82 );
// Startplätze: weiße Winkel vor der Linie, versetzt
float vor = ${laenge.toFixed(3)} - l; if ( vor < 60.0 && abs( q ) < 6.2 ) { float nr = floor( ( q + 6.0 ) / 3.0 ), m0 = vor - 3.4 - mod( nr, 2.0 ) * 0.0, mq = q + 4.5 - nr * 3.0, w = kStrich( m0, 0.07 ) * kStrich( mq, 1.22 ) + kStrich( m0 - 1.0, 1.0 ) * kStrich( abs( mq ) - 1.16, 0.06 ); as = mix( as, vec3( 0.72 ) * ( 0.6 + 0.5 * k1.b ), clamp( w, 0.0, 1.0 ) * step( 0.38, abs( mq ) ) * 0.9 ); }
diffuseColor.rgb = as;`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = ${stahl ? '0.62' : '0.86'} + ( k1.b - 0.5 ) * 0.18 - gummi * 0.26 + ( r1.r - 0.5 ) * 0.1;`)
      .replace('#include <normal_fragment_maps>', fein ? 'vec2 an = ( k1.xy - 0.5 ) * ( 0.85 - gummi * 0.4 ); vec3 Nw = normalize( vWn ), Tq = dFdx( vOrt ) * dFdy( vBahn.y ) - dFdy( vOrt ) * dFdx( vBahn.y ); Tq /= max( length( Tq ), 1e-9 ); Tq -= Nw * dot( Tq, Nw ); Tq /= max( length( Tq ), 1e-3 ); Nw = normalize( Nw + Tq * an.x + cross( Nw, Tq ) * an.y ); normal = normalize( ( viewMatrix * vec4( Nw, 0.0 ) ).xyz );' : '')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * kTunnel( vOrt, normalize( vWn ) );');
  });
  return m;
}

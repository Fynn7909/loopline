import * as THREE from 'three';
import type { Mats } from '../kit.ts';
import { innenraum, patch, type Lager } from '../materialien.ts';
import { programm } from './fernsehen.ts';
import { BOGEN, FENSTER, KAMIN, KUGEL, LESE, PILZ, RAUM, TV } from './masse.ts';

/** Bild aus public/textures/env/wohnzimmer/. */
export const bild = (l: Lager, name: string, farbe = true, einmal = true): THREE.Texture => l.bild(`wohnzimmer/${name}`, farbe, einmal);
const v = (a: readonly number[]) => `vec3( ${a.map(x => x.toFixed(3)).join(', ')} )`, n = (x: number) => x.toFixed(3);

/**
 * Spiegelbilder der leuchtenden Dinge, exakt am richtigen Ort gerechnet (Blickstrahl gegen Bildschirm, Lampen, Feuer, Fenster).
 * Das Umgebungsbild allein steht still; so läuft das Fernsehbild im Parkett wirklich mit. `w` = Streuung (Tangens).
 */
const SPIEGELBILD = /* glsl */ `
uniform vec3 uTvO, uTvM, uTvU; uniform float uFeuer;
float wzBox( vec2 p, vec2 b, vec2 s ) { vec2 d = clamp( ( b + s - abs( p ) ) / ( 2.0 * s ), 0.0, 1.0 ); d = d * d * ( 3.0 - 2.0 * d ); return d.x * d.y * min( 1.0, b.x / s.x ) * min( 1.0, b.y / s.y ); }
float wzKugel( vec3 P, vec3 R, vec3 c, float r, float w ) { vec3 b = c - P; float t = dot( b, R ); if ( t <= 0.0 ) return 0.0; float s = r * 0.25 + w * t, d = length( b - R * t ); float k = clamp( ( r + s - d ) / ( 2.0 * s ), 0.0, 1.0 ); return k * k * ( 3.0 - 2.0 * k ) * r * r / ( ( r + s ) * ( r + s ) ) * 1.6; }
vec3 wzSpiegel( vec3 P, vec3 R, float w ) {
  vec3 c = vec3( 0.0 );
  if ( R.x < -1e-3 && P.x > ${n(TV.x + 1)} ) { float t = ( ${n(TV.x)} - P.x ) / R.x; vec3 q = P + R * t; vec2 p = vec2( q.z - ${n(TV.z)}, q.y - ${n(TV.y)} ); c += mix( mix( uTvU, uTvM, smoothstep( -0.8, 0.0, p.y / ${n(TV.h / 2)} ) ), uTvO, smoothstep( 0.0, 1.0, p.y / ${n(TV.h / 2)} ) ) * 1.9 * wzBox( p, vec2( ${n(TV.b / 2)}, ${n(TV.h / 2)} ), vec2( 1.0 + w * t, 1.0 + w * t * 1.6 ) ); }
  else if ( R.x > 1e-3 && P.x < ${n(KAMIN.x - 1)} ) { float t = ( ${n(KAMIN.x + 5)} - P.x ) / R.x; vec3 q = P + R * t; c += vec3( 2.6, 0.95, 0.25 ) * uFeuer * wzBox( vec2( q.z - ${n(KAMIN.z)}, q.y - ${n(KAMIN.y0 + 8)} ), vec2( ${n(KAMIN.b / 2 - 4)}, 8.0 ), vec2( 2.0 + w * t, 3.0 + w * t * 1.6 ) ); }
  if ( R.y > 1e-3 ) { float t = ( ${n(BOGEN.kopf[1])} - P.y ) / R.y; if ( t > 0.0 ) { float s = 1.5 + w * t * 1.2, d = length( P.xz + R.xz * t - vec2( ${n(BOGEN.kopf[0])}, ${n(BOGEN.kopf[2])} ) ), k = clamp( ( ${n(BOGEN.r - 2)} + s - d ) / ( 2.0 * s ), 0.0, 1.0 ); c += vec3( 9.0, 5.6, 2.6 ) * k * k * ( 3.0 - 2.0 * k ) * min( 1.0, ${n(BOGEN.r * BOGEN.r)} / ( s * s ) ); } }
  if ( R.z > 1e-3 && P.z < ${n(RAUM.z1 - 1)} ) { float t = ( ${n(RAUM.z1)} - P.z ) / R.z; vec3 q = P + R * t; c += mix( vec3( 0.1, 0.16, 0.3 ), vec3( 0.14, 0.26, 0.6 ), smoothstep( 10.0, 90.0, q.y ) ) * wzBox( vec2( q.x - ${n(FENSTER.x)}, q.y - ${n((FENSTER.y0 + FENSTER.y1) / 2)} ), vec2( ${n(FENSTER.b / 2)}, ${n((FENSTER.y1 - FENSTER.y0) / 2)} ), vec2( 1.0 + w * t ) ); }
  c += vec3( 3.4, 2.0, 0.85 ) * ( wzKugel( P, R, ${v(KUGEL)}, 14.0, w ) + wzKugel( P, R, ${v(LESE)}, 8.0, w ) + wzKugel( P, R, ${v(PILZ)}, 6.0, w ) );
  return c;
}
`;
/** Hängt die Spiegelbilder an ein Standardmaterial; `rau` streut sie zusätzlich. */
const spiegelnd = (s: THREE.WebGLProgramParametersWithUniforms, o: { staerke?: number; nur?: string } = {}): void => {
  Object.assign(s.uniforms, { uTvO: programm.uTvO, uTvM: programm.uTvM, uTvU: programm.uTvU, uFeuer: programm.uFeuer });
  if (!s.fragmentShader.includes('#include <aomap_fragment>')) return;
  s.fragmentShader = s.fragmentShader.replace('#include <lights_pars_begin>', `#include <lights_pars_begin>\n${SPIEGELBILD}`).replace('#include <aomap_fragment>', `#include <aomap_fragment>
{
  vec3 wV = normalize( vViewPosition ), wP = llOrt( -vViewPosition ), wR = normalize( ( vec4( reflect( -wV, normal ), 0.0 ) * viewMatrix ).xyz ); float wc = saturate( dot( normal, wV ) ), wr = material.roughness;
  if ( ${o.nur ?? 'true'} ) {
    float wF = ( 0.04 + ( max( 1.0 - wr, 0.04 ) - 0.04 ) * pow( 1.0 - wc, 5.0 ) ) * ${(o.staerke ?? 1).toFixed(2)}, wA = 1.0;
    #ifdef USE_AOMAP
      wA = ambientOcclusion * ambientOcclusion;
    #endif
    reflectedLight.directSpecular += wzSpiegel( wP, wR, wr * wr * 1.5 + 0.012 ) * wF * wA * llFrei( wV, nonPerturbedNormal );
  }
}`);
};

/** Grundausstattung: wie im Kinderzimmer, aber mit eigenen Bildern, Putzwänden und lackiertem Holz, das die Lampen spiegelt. */
export function ausstattung(l: Lager): Mats {
  const m = innenraum(l), std = (o: THREE.MeshStandardMaterialParameters) => l.merke(new THREE.MeshStandardMaterial({ vertexColors: true, ...o })), korn = l.s ? l.bild('korn_nrm', false) : null;
  const holz = std({ map: l.bild('holz_col', true), normalMap: l.s ? l.bild('holz_nrm', false) : null, roughnessMap: l.s ? l.bild('holz_rau', false) : null, roughness: l.s ? 0.8 : 0.5 }); holz.normalScale.set(0.35, 0.35);
  if (l.s) patch(holz, 'wz-holz', s => spiegelnd(s, { nur: 'dot( normal, normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) ) > 0.6' }));
  const vorhang = l.merke(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.95, map: m.stoff instanceof THREE.MeshStandardMaterial ? m.stoff.map : null, normalMap: m.stoff instanceof THREE.MeshStandardMaterial ? m.stoff.normalMap : null }));
  // Dünnes, klares Glas: nachts tragen die Glanzlichter, nicht die Fläche
  const glas = l.merke(m.glas.clone()) as THREE.MeshPhysicalMaterial; glas.opacity = 0.16; glas.roughness = 0.03;
  return {
    ...m, glas, holz, vorhang, buch: std({ map: bild(l, 'buecher_col'), roughness: 0.46, normalMap: korn, normalScale: new THREE.Vector2(0.4, 0.4) }), bild: std({ map: bild(l, 'bilder_col'), roughness: 0.5 }),
    wand: std({ map: bild(l, 'putz_col', true, false), roughness: 0.92, normalMap: korn, normalScale: new THREE.Vector2(0.35, 0.35) }),
  };
}

/** Fischgrätparkett, geölt und glatt: Stäbe, Fugen, Farbe und eine winzige Neigung je Stab entstehen im Shader. Die Neigung bricht Spiegelungen wie bei echtem Parkett. */
export function parkett(l: Lager, ao: THREE.Texture): THREE.MeshStandardMaterial {
  const m = l.merke(new THREE.MeshStandardMaterial({ roughness: 1, aoMap: ao })), hc = l.bild('holz_col', true), hn = l.bild('holz_nrm', false), hr = l.bild('holz_rau', false);
  patch(m, 'wz-parkett', s => {
    Object.assign(s.uniforms, { hc: { value: hc }, hn: { value: hn }, hr: { value: hr } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.)).xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vW; uniform sampler2D hc, hn, hr;
float h1(float n){ return fract(sin(n * 91.3458) * 47453.5453); }`)
      .replace('#include <map_fragment>', `
const float B = 7.6, N = 6.0; vec2 pp = vec2(vW.x + vW.y, vW.y - vW.x) * .70710678 / B, cc = floor(pp); float kk = mod(cc.x - cc.y, 2. * N); bool laengs = kk < N - .5;
float anf = laengs ? cc.x - kk : cc.y + (kk - N) - (N - 1.); vec2 ll = laengs ? vec2(pp.x - anf, pp.y - cc.y) : vec2(pp.y - anf, pp.x - cc.x);
float id = h1(anf * 3.17 + (laengs ? cc.y * 7.13 : cc.x * 5.71 + 41.)), id2 = h1(id * 913.), id3 = h1(id * 377.);
vec2 dx = dFdx(pp), dy = dFdy(pp); if (!laengs) { dx = dx.yx; dy = dy.yx; }
vec2 uvh = vec2(ll.x * B / 64. + id * 5.3, (floor(id * 3.999) + mix(.02, .98, ll.y)) / 4.), gx = vec2(dx.x * B / 64., dx.y / 4.), gy = vec2(dy.x * B / 64., dy.y / 4.);
vec3 hcol = textureGrad(hc, uvh, gx, gy).rgb; float ab = min(ll.y, 1. - ll.y) * B, al = min(ll.x, N - ll.x) * B, fw = (abs(dx.y) + abs(dy.y)) * B + .0001, fu = (abs(dx.x) + abs(dy.x)) * B + .0001;
float fuge = max(1. - smoothstep(.03, .03 + max(.03, fw), ab), 1. - smoothstep(.03, .03 + max(.03, fu), al)); fuge *= min(1., .08 / max(min(fw, fu), .02) + .2);
float kante = max(exp(-ab * 7.), exp(-al * 7.)) / (1. + fw * 14.);
hcol = mix(vec3(dot(hcol, vec3(.33))), hcol, .9 + .3 * id2) * vec3(.62, .43, .29) * (.74 + .5 * id); hcol = mix(hcol, hcol * vec3(1.1, .95, .82), id3); hcol *= 1. - .25 * kante; hcol = mix(hcol, hcol * .12, fuge);
diffuseColor.rgb *= hcol;`)
      .replace('#include <roughnessmap_fragment>', 'float hrau = textureGrad(hr, uvh, gx, gy).g; float roughnessFactor = clamp(hrau * .34 + .10 + id2 * .07 + fuge * .4 + kante * .08, .12, 1.);')
      .replace('#include <normal_fragment_maps>', `
vec3 hnn = textureGrad(hn, uvh, gx, gy).xyz * 2. - 1.; vec2 nk = vec2(hnn.x * .16 + (id3 - .5) * .016, -hnn.y * .16 + (id2 - .5) * .022 + (ll.y - .5) * .012);
nk.y += (ll.y < .5 ? -1. : 1.) * exp(-ab * 9.) * .3 / (1. + fw * 10.); nk.x += (ll.x < N * .5 ? -1. : 1.) * exp(-al * 9.) * .3 / (1. + fu * 10.);
vec2 nw = laengs ? nk.x * vec2(.7071, .7071) + nk.y * vec2(-.7071, .7071) : nk.x * vec2(-.7071, .7071) + nk.y * vec2(.7071, .7071);
normal = normalize((viewMatrix * vec4(nw.x, 1., nw.y, 0.)).xyz);`);
    spiegelnd(s);
  });
  return m;
}

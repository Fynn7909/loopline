import * as THREE from 'three';

/**
 * Materialien der Autos. Die Netze tragen alles in den Punktdaten: Farbe + Verdeckung (color, rgba) und
 * Rauheit/Metall/Leuchtart/Stärke (_mr). So reicht EIN Material für alle festen Teile eines Autos.
 * Leuchtart: 1 Scheinwerfer, 2 Rücklicht, 3 Anzeige, 4 nur Bremse, 5 Tagfahrlicht, 6 Wabengitter, 7 Kohlefaser, 8 Reifenprofil, 9 Fugengrund, 10/11 Fugengrund unter Kontrast- oder fester Farbe.
 * Beim Lack steht in der Farbe statt einer Farbe die Normale der glatten Fläche (siehe FERN). Bemalung (Streifen, Zahlen)
 * steht in _dekor: rgb + 1 = feste Farbe, a = 0,5 = Kontrastfarbe zum Lack, 0 = Lack.
 */
export interface Lampen { kopf: { value: number }; heck: { value: number }; tag: { value: number } }
/**
 * Fugen sind 13 mm breit und würden ab etwa 6 m schmaler als ein Bildpunkt, dann flimmern sie. Deshalb laufen sie aus:
 * Je gröber das Bild an dieser Stelle (Meter je Bildpunkt), desto weiter hebt sich der dunkle Fugengrund bis knapp unter
 * den Lack, nimmt dessen Farbe an, und die gerundeten Kanten bekommen die Normale der Fläche.
 */
const bild = { value: 1080 }, V2 = new THREE.Vector2();
export function merkeBildhoehe(r: THREE.WebGLRenderer): void { bild.value = r.getRenderTarget()?.height ?? r.getDrawingBufferSize(V2).y; }
const FERN = /* glsl */`
  { float mpp = -(modelViewMatrix * vec4(position, 1.0)).z * 2.0 / (projectionMatrix[1][1] * uBild); vFern = smoothstep(0.0035, 0.0115, mpp); }`;
export const lampen = (): Lampen => ({ kopf: { value: 0 }, heck: { value: 0.7 }, tag: { value: 2 } });

const VERT_PARS = /* glsl */`
attribute vec4 color; varying vec4 vFarbe; varying vec3 vOrt; varying vec3 vNorm; varying float vFern; uniform float uBild;
#ifdef TEILE
attribute vec4 _mr; varying vec4 vMr;
#endif
#ifdef DEKOR
attribute vec4 _dekor; varying vec4 vDekor;
#endif
void main() {
  vFarbe = color; vOrt = position; vNorm = normal;${FERN}
  #ifdef TEILE
  vMr = _mr;
  #endif
  #ifdef DEKOR
  vDekor = _dekor;
  #endif`;
const FRAG_PARS = /* glsl */`
varying vec4 vFarbe; varying vec3 vOrt; varying vec3 vNorm; varying float vFern; uniform vec3 uLack; uniform vec3 uKontrast;
#ifdef DEKOR
varying vec4 vDekor;
#endif
#ifdef TEILE
varying vec4 vMr; uniform float uKopf; uniform float uHeck; uniform float uTag; float art;
float wabe(vec2 p) { // Abstand zur Wabenkante, 0 am Steg
  const vec2 s = vec2(1.0, 1.7320508); vec4 h = vec4(p, p - vec2(0.5, 1.0)) / s.xyxy; vec4 c = floor(h) + 0.5; vec4 d = vec4(p - c.xy * s, p - (c.zw + 0.5) * s);
  vec2 q = abs(dot(d.xy, d.xy) < dot(d.zw, d.zw) ? d.xy : d.zw); return 0.5 - max(dot(q, s * 0.5), q.x);
}
#endif
float hash31(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
void main() {`;
/** Verdeckung wirkt auf Umgebungslicht und Spiegelung, wie bei einer aoMap. */
const AO = /* glsl */`
#ifndef GLAS
{
  float ao = vFarbe.a;
  #ifdef TEILE
  if (art >= 9.0) ao = mix(ao, 1.0, vFern);
  #endif
  float nv = saturate(dot(geometryNormal, geometryViewDir));
  reflectedLight.indirectDiffuse *= ao;
  reflectedLight.indirectSpecular *= saturate(pow(nv + ao, exp2(-16.0 * material.roughness - 1.0)) - 1.0 + ao);
  #ifdef USE_CLEARCOAT
  clearcoatSpecularIndirect *= saturate(0.12 + 1.15 * ao);
  #endif
}
#endif`;

/** Sitzt jemand in diesem Auto (innen = 1) und wo ist sein Auge. */
export interface Blick { innen: { value: number }; auge: { value: THREE.Vector3 } }
/** Freigeschaltete Optik eines Autos. Nummern wie in TEILE (shared/freischalten.ts). */
export interface Schmuck { lack: { value: number }; felge: { value: number }; aufkleber: { value: number }; farbe: { value: THREE.Color } }
export const schmuck = (): Schmuck => ({ lack: { value: 0 }, felge: { value: 0 }, aufkleber: { value: 0 }, farbe: { value: new THREE.Color() } });
/** Aufkleber liegen von oben und von der Seite auf; `p` in Metern, x nach vorn. Liefert, wie stark die Kontrastfarbe deckt. */
const AUFKLEBER = /* glsl */`
uniform float uPerle; uniform float uAufkleber; uniform vec3 uKleber;
float kKante(float d) { return clamp(0.5 - d / (fwidth(d) + 1e-4), 0.0, 1.0); }
float kStern(vec2 p, float r) { float w = atan(p.x, p.y), s = 1.2566371; w = abs(mod(w + s * 0.5, s) - s * 0.5); return length(p) * (cos(w) + sin(w) * 0.95) - r; }
float kleber(vec3 o, vec3 n) {
  bool oben = abs(n.y) > 0.62; vec2 p = oben ? vec2(o.x, abs(o.z)) : vec2(o.x, o.y);
  if (uAufkleber < 1.5) return oben ? max(kKante(abs(p.y - 0.2) - 0.1), kKante(abs(p.y - 0.36) - 0.02)) : 0.0;
  if (uAufkleber < 2.5) { vec2 q = p * 5.0; float a = fract(q.x) - 0.5, b = fract(q.y) - 0.5, d = min(0.5 - abs(a), 0.5 - abs(b)), v = step(0.5, fract((floor(q.x) + floor(q.y)) * 0.5)), w = clamp(d / (fwidth(q.x) + fwidth(q.y) + 1e-4) + 0.5, 0.5, 1.0); v = mix(1.0 - v, v, w); return v * (oben ? kKante(p.y - 0.4) * kKante(abs(abs(p.x) - 1.3) - 0.8) : kKante(p.x + 0.9)); }
  if (uAufkleber < 3.5) { float l = oben ? p.y : (p.y - 0.62) * 1.5, z = 0.5 * abs(fract(l * 2.6 + 0.25) - 0.5) * 2.0, y = 0.28 * abs(fract(l * 5.7) - 0.5) * 2.0; return kKante(1.35 - z * 1.7 - y - p.x); }
  if (uAufkleber < 4.5) { vec2 q = oben ? vec2(p.x, p.y - 0.45) : vec2(p.x, p.y - 0.62); float m = abs(fract(q.x * 1.1) - 0.5) * 2.0; return kKante(abs(q.y - (m - 0.5) * 0.34) - 0.05) * kKante(abs(q.x) - 1.75); }
  vec2 q = p * 2.4, i = floor(q); float z = fract(sin(dot(i, vec2(12.99, 78.23))) * 43758.5); return step(0.35, z) * kKante(kStern(fract(q) - 0.5, 0.16 + 0.16 * z) / 2.4);
}`;
function einbauen(m: THREE.MeshStandardMaterial, art: 'lack' | 'teile' | 'glas', l?: Lampen, flocken = false, lackfarbe = new THREE.Color(0), blick?: Blick, kontrast = new THREE.Color(1, 1, 1), dekor = false, deko?: Schmuck): void {
  m.defines = { ...m.defines, ...(art === 'teile' ? { TEILE: 1 } : art === 'glas' ? { GLAS: 1 } : {}), ...(flocken ? { FLOCKEN: 1 } : {}), ...(dekor ? { DEKOR: 1 } : {}), ...(deko && art === 'teile' ? { FELGE: 1 } : {}) };
  const aus = l ?? { kopf: { value: 0 }, heck: { value: 0 }, tag: { value: 0 } };
  m.onBeforeCompile = s => {
    s.uniforms.uKopf = aus.kopf; s.uniforms.uHeck = aus.heck; s.uniforms.uTag = aus.tag; s.uniforms.uBild = bild; if (blick) { s.uniforms.uInnen = blick.innen; s.uniforms.uAuge = blick.auge; } s.uniforms.uLack = { value: lackfarbe }; s.uniforms.uKontrast = { value: kontrast };
    if (deko) { s.uniforms.uPerle = deko.lack; s.uniforms.uAufkleber = deko.aufkleber; s.uniforms.uKleber = deko.farbe; s.uniforms.uFelge = deko.felge; }
    s.vertexShader = s.vertexShader.replace('void main() {', VERT_PARS);
    if (art === 'lack') s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', /* glsl */`#include <beginnormal_vertex>
      { vec3 flach = normalize(color.rgb * 2.0 - 1.0); float kante = clamp((1.0 - dot(objectNormal, flach)) * 8.0, 0.0, 1.0); objectNormal = normalize(mix(objectNormal, flach, vFern)); vFarbe.a = mix(vFarbe.a * (1.0 - 0.75 * clamp(1.2 - 1.6 * dot(normal, flach), 0.0, 1.0)), max(vFarbe.a, 0.85), vFern * kante);
        vHinten = dot(flach, position - uAuge); }`).replace('void main() {', `uniform vec3 uAuge; varying float vHinten;
      void main() {`);
    if (art === 'teile') s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', /* glsl */`#include <begin_vertex>
      if (floor(_mr.z * 16.0 + 0.5) >= 9.0) transformed += normal * 0.0150 * smoothstep(0.0, 0.3, vFern);`);
    let f = s.fragmentShader.replace('void main() {', FRAG_PARS).replace('#include <aomap_fragment>', AO);
    // Aus dem Cockpit sähe man sonst die Fugenwände von innen: Die Haut davor zeigt vom Auge weg und wird nicht gezeichnet.
    if (art === 'lack') f = f.replace('void main() {', 'uniform float uInnen; varying float vHinten;\nvoid main() { if (uInnen > 0.5 && vHinten > 0.0) discard;').replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
      #ifdef FLOCKEN
      { // feine Metallflocken im Basislack; der Klarlack darüber bleibt spiegelglatt
        vec3 z = vOrt * 520.0; float w = max(length(dFdx(z)), length(dFdy(z))); float k = 1.0 - smoothstep(0.35, 1.3, w);
        if (k > 0.0) { vec3 c = floor(z); normal = normalize(normal + k * 0.13 * (vec3(hash31(c), hash31(c + 17.0), hash31(c + 43.0)) - 0.5)); }
      }
      #endif`);
    // Bemalung liegt unter dem Klarlack und ist nicht metallisch.
    if (dekor) f = f.replace('#include <color_fragment>', /* glsl */`float bemalt = step(0.25, vDekor.a); diffuseColor.rgb = mix(diffuseColor.rgb, vDekor.a > 0.75 ? vDekor.rgb : uKontrast, bemalt);`).replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(metalness, 0.05, bemalt);');
    if (art === 'lack' && deko) f = f.replace('void main() {', `${AUFKLEBER}\nvoid main() {`).replace(dekor ? 'float metalnessFactor = mix(metalness, 0.05, bemalt);' : '#include <metalnessmap_fragment>', `${dekor ? 'float metalnessFactor = mix(metalness, 0.05, bemalt);' : '#include <metalnessmap_fragment>'}
      if (uAufkleber > 0.5) { float k = kleber(vOrt, normalize(vNorm)); ${dekor ? 'k *= 1.0 - bemalt;' : ''} diffuseColor.rgb = mix(diffuseColor.rgb, uKleber, k); metalnessFactor = mix(metalnessFactor, 0.05, k); }
      if (uPerle > 2.5 && uPerle < 3.5) { float k = 1.0 - saturate(dot(normalize(vNormal), normalize(vViewPosition))); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.gbr * 0.8 + vec3(0.06, 0.03, 0.16), smoothstep(0.12, 0.75, k)); }`);
    if (art === 'glas') f = f.replace('#include <color_fragment>', 'diffuseColor = vec4(vFarbe.rgb, vFarbe.a);')
      // Tönung dunkelt ab, die Spiegelung liegt in voller Stärke darüber (vormultipliziert).
      .replace('#include <opaque_fragment>', /* glsl */`float da = diffuseColor.a; float sp = saturate(max(totalSpecular.r, max(totalSpecular.g, totalSpecular.b)));
        gl_FragColor = vec4(totalDiffuse * da + totalSpecular, saturate(da + (1.0 - da) * min(sp, 0.6)));`).replace('#include <premultiplied_alpha_fragment>', '');
    if (art === 'teile') f = f.replace('#include <color_fragment>', /* glsl */`
      art = floor(vMr.z * 16.0 + 0.5); diffuseColor.rgb = vFarbe.rgb; float rauPlus = 0.0;
      if (art == 6.0) {
        vec3 n = abs(vNorm); vec2 p = (n.x > 0.55 ? vOrt.zy : vOrt.xy) * 62.0; float d = wabe(p), w = fwidth(d) + 0.02, g = 1.0 - smoothstep(0.09, 0.09 + w, d); g = mix(g, 0.35, smoothstep(0.25, 0.9, fwidth(p.x) + fwidth(p.y)));
        diffuseColor.rgb = mix(vec3(0.0015), vFarbe.rgb * 2.2, g); rauPlus = (1.0 - g) * 0.6;
      } else if (art == 7.0) {
        vec3 n = abs(vNorm); vec2 p = (n.y > 0.6 ? vOrt.xz : n.x > 0.6 ? vOrt.zy : vOrt.xy) * 70.0; float k = 1.0 - smoothstep(0.2, 0.7, max(fwidth(p.x), fwidth(p.y)));
        float t = mod(floor(p.x) + floor(p.y), 4.0); float a = t < 2.0 ? abs(fract(p.x) - 0.5) : abs(fract(p.y) - 0.5); diffuseColor.rgb *= mix(1.0, (t < 2.0 ? 1.5 : 0.55) * (1.25 - a), k); rauPlus = k * (t < 2.0 ? 0.0 : 0.12);
      } else if (art == 8.0 && vNorm.z * vNorm.z < 0.35) {
        float a = atan(vOrt.y, vOrt.x) * 22.0; float s = vOrt.z * 26.0; float q = abs(fract(a + abs(s) * 0.6) - 0.5); float w = fwidth(a) ; float g = smoothstep(0.40, 0.46, q) * (1.0 - smoothstep(0.15, 0.6, w)); diffuseColor.rgb *= 1.0 - 0.75 * g * step(0.018, abs(vOrt.z));
      } else if (art >= 9.0) { diffuseColor.rgb = mix(vec3(0.0015), art > 10.5 ? vFarbe.rgb : art > 9.5 ? uKontrast : uLack, vFern); rauPlus = -0.80 * vFern; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vMr.x + rauPlus, 0.03, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMr.y;')
      .replace('#include <emissivemap_fragment>', /* glsl */`
      { float an = art == 1.0 ? uKopf : art == 2.0 ? uHeck : art == 3.0 ? 12.0 : art == 4.0 ? max(uHeck - 1.5, 0.0) : art == 5.0 ? uTag : 0.0; totalEmissiveRadiance += vFarbe.rgb * an * vMr.w; if (art > 0.5 && art < 5.5) diffuseColor.rgb *= 0.5; }
      #ifdef FELGE
      if (uFelge > 3.5 && vMr.x < 0.29 && length(vOrt.xy) > 0.2) totalEmissiveRadiance += (uLack + 0.04) * 2.6;
      #endif`);
    if (deko && art === 'teile') f = f.replace('void main() {', 'uniform float uFelge;\nvoid main() {').replace('float metalnessFactor = vMr.y;', /* glsl */`float metalnessFactor = vMr.y;
      if (uFelge > 0.5 && vMr.x < 0.29 && art != 8.0) { diffuseColor.rgb = uFelge < 1.5 ? vec3(0.012) : uFelge < 2.5 ? uLack : uFelge < 3.5 ? vec3(0.78, 0.30, 0.13) : vec3(0.03); metalnessFactor = uFelge < 2.5 ? 0.35 : 0.95; }`);
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => `auto-${art}-${flocken}-${dekor}-${!!deko}`;
}

/** Lack gehört dem einzelnen Auto. */
export function lackMaterial(farbe: string, einfach: boolean, blick: Blick, kontrast?: THREE.Color, deko?: Schmuck): THREE.MeshStandardMaterial {
  const m = einfach ? new THREE.MeshStandardMaterial({ roughness: 0.22, metalness: 0.15 })
    : new THREE.MeshPhysicalMaterial({ roughness: 0.42, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.025 });
  einbauen(m, 'lack', undefined, !einfach, undefined, blick, kontrast, !!kontrast, deko); lackFarbe(m, farbe); if (kontrast) kontrastFarbe(kontrast, farbe); return m;
}
/** Helle Lacke sind deckend (kein Metall), kräftige und dunkle leicht metallisch. */
export function lackFarbe(m: THREE.MeshStandardMaterial, farbe: string, art = 0): void {
  m.color.set(farbe); const h = { h: 0, s: 0, l: 0 }; m.color.getHSL(h, THREE.SRGBColorSpace);
  if (m instanceof THREE.MeshPhysicalMaterial) { const weiss = h.s < 0.25 && h.l > 0.75 || h.l > 0.9; m.metalness = weiss ? 0.05 : 0.38; m.roughness = weiss ? 0.5 : 0.40; m.clearcoat = 1; }
  else { m.metalness = 0.15; m.roughness = 0.22; }
  // Reihenfolge wie TEILE.lack: 1 matt, 2 metallic, 3 perle (rechnet der Shader), 4 chrom, 5 gold
  if (art === 1) { m.metalness = 0; m.roughness = 0.72; } else if (art === 2) { m.metalness = 0.75; m.roughness = 0.3; } else if (art === 4) { m.color.lerp(WEISS, 0.35); m.metalness = 1; m.roughness = 0.06; } else if (art === 5) { m.color.setRGB(0.95, 0.56, 0.13); m.metalness = 1; m.roughness = 0.2; }
  if (art === 1 && m instanceof THREE.MeshPhysicalMaterial) m.clearcoat = 0.02; // nicht 0, sonst übersetzt WebGL den Shader neu
}
const WEISS = new THREE.Color(0.92, 0.94, 0.97);
/** Streifen: Weiß, auf hellem Lack Anthrazit. */
export function kontrastFarbe(k: THREE.Color, farbe: string): void { k.set(farbe); const hell = 0.2126 * k.r + 0.7152 * k.g + 0.0722 * k.b; k.set(hell > 0.42 ? 0x15171a : 0xeceae4); }
/** `lackfarbe` ist dasselbe Farbobjekt wie im Lack, damit auslaufende Fugen jede Umfärbung mitmachen. */
export function teileMaterial(l?: Lampen, lackfarbe?: THREE.Color, kontrast?: THREE.Color, deko?: Schmuck): THREE.MeshStandardMaterial { const m = new THREE.MeshStandardMaterial(); einbauen(m, 'teile', l, false, lackfarbe, undefined, kontrast, false, deko); return m; }
export function glasMaterial(): THREE.MeshStandardMaterial { const m = new THREE.MeshStandardMaterial({ roughness: 0.02, metalness: 0, transparent: true, premultipliedAlpha: true, depthWrite: false }); einbauen(m, 'glas'); return m; }

/** Lichtkegel auf der Fahrbahn: zwei weiche Flecken, additiv. */
export function kegelMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`varying vec2 vP;
      float k(float z) { float x = vP.x - 2.0; float b = 0.28 + x * 0.17; float q = (vP.y - z * (1.0 + x * 0.05)) / b; return exp(-q * q * 1.6) * smoothstep(0.1, 1.9, x) * exp(-x * 0.27) * (1.0 - smoothstep(7.5, 11.0, x)); }
      void main() { gl_FragColor = vec4(vec3(1.0, 0.95, 0.86) * (k(0.66) + k(-0.66)) * 0.6, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
  });
}

/**
 * Innenspiegel ohne zweite Szenenaufnahme: Je Bildpunkt wird der gespiegelte Blickstrahl verfolgt. Er trifft entweder den Rand
 * der Heckscheibe (nicht bei offenen Autos), eine gerechnete Bahn hinter dem Auto (Spurlinien, Randsteine, Stöße; sie läuft mit und biegt sich mit der
 * Lenkung) oder das Umgebungsbild des Raums. Andere Autos sind darin nicht zu sehen.
 */
export interface SpiegelWerte { auge: { value: THREE.Vector3 }; weg: { value: number }; bogen: { value: number }; fenster: { value: number }; offen: { value: number } }
export function spiegelMaterial(u: SpiegelWerte): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, color: 0 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uAuge: u.auge, uWeg: u.weg, uBogen: u.bogen, uFenster: u.fenster, uOffen: u.offen });
    s.vertexShader = s.vertexShader.replace('void main() {', /* glsl */`uniform vec3 uAuge; varying vec3 vStrahl; varying vec3 vWelt; varying vec3 vOrt;
      void main() { vOrt = position; vStrahl = reflect(position - uAuge, normal); vWelt = mat3(modelMatrix) * vStrahl;`);
    s.fragmentShader = s.fragmentShader.replace('void main() {', /* glsl */`uniform float uWeg; uniform float uBogen; uniform float uFenster; uniform float uOffen; varying vec3 vStrahl; varying vec3 vWelt; varying vec3 vOrt;
      vec3 raum(vec3 d, float lod) {
        #ifdef ENVMAP_TYPE_PMREM
        return textureLod(envMap, envMapRotation * d, lod).rgb * envMapIntensity;
        #else
        return vec3(0.35);
        #endif
      }
      float strich(float x, float halb, float w) { return clamp((halb - abs(x)) / w + 0.5, 0.0, 1.0) * min(1.0, 2.0 * halb / w); }
      void main() {`).replace('#include <opaque_fragment>', /* glsl */`
      { vec3 d = normalize(vStrahl), dw = normalize(vWelt); vec3 oben = raum(normalize(dw + vec3(0.0, 0.6, 0.0)), 5.0), c = raum(dw, 1.0);
        c = mix(raum(normalize(vec3(dw.x, abs(dw.y) + 0.10, dw.z)), 2.0), c, 0.35);
        if (d.y < -0.004) {
          float t = vOrt.y / -d.y; vec2 p = vec2(vOrt.x + d.x * t, vOrt.z + d.z * t); float weit = max(-p.x, 0.0), z = p.y - uBogen * weit * weit * 0.5, wz = fwidth(z) + 1e-4, wx = fwidth(p.x) + 1e-4;
          float q = mod(z + 1.5, 3.0) - 1.5, s = p.x + uWeg, rand = abs(z + 1.5) - 7.0; // vier Spuren zu 3 m, das Auto fährt auf einer der mittleren
          vec3 bahn = vec3(0.060, 0.068, 0.080); bahn *= 1.0 - 0.5 * strich(mod(s, 18.0) - 9.0, 0.10, wx);
          float linie = strich(abs(q) - 0.26, 0.085, wz); bahn = mix(bahn, vec3(0.62), linie); bahn = mix(bahn, vec3(0.01), strich(q, 0.09, wz));
          float rot = clamp((abs(mod(s, 4.0) - 2.0) - 1.0) / wx + 0.5, 0.0, 1.0); rot = mix(rot, 0.5, smoothstep(0.6, 2.4, wx)); bahn = mix(bahn, mix(vec3(0.70), vec3(0.55, 0.03, 0.02), rot), strich(rand + 0.3, 0.3, wz));
          bahn *= oben * 1.1; float a = clamp(0.5 - rand / wz, 0.0, 1.0) * (1.0 - smoothstep(60.0, 170.0, weit)); c = mix(c, bahn, a);
        }
        // Innenraum rund um die Heckscheibe, 1,3 m hinter dem Spiegel
        vec2 h = vOrt.yz + d.yz / -d.x * 1.3; h.x -= uFenster; vec2 k = abs(h) - vec2(0.066, 0.30) + 0.03; float r = length(max(k, 0.0)) + min(max(k.x, k.y), 0.0) - 0.03, w = fwidth(r);
        c = mix(c * vec3(0.80, 0.84, 0.88), oben * 0.012, clamp(r / w + 0.5, 0.0, 1.0) * (1.0 - uOffen)); outgoingLight = c; }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'auto-spiegel'; return m;
}

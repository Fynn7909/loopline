import * as THREE from 'three';
import type { Quality } from '../contracts.ts';
import { stufeVon, type Mats, type Stufe } from './kit.ts';

const bitmaps = new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
/** Textur aus public/textures/env/. Der Browser entpackt sie nebenher; ein normales Bild würde beim ersten Zeichnen das Spiel anhalten. */
export function textur(ort: string, name: string): { t: THREE.Texture<ImageBitmap | null>; da: Promise<void> } {
  const t = new THREE.Texture<ImageBitmap | null>(null); t.flipY = false;
  return { t, da: bitmaps.loadAsync(`${import.meta.env.BASE_URL}textures/env/${ort}.webp`).then(b => { t.image = b; t.needsUpdate = true; }, () => console.error('Textur fehlt:', name)) };
}

/** Texturen und Materialien für Innenräume. Dateien: tools/blender/env/texturen.py. */
export class Lager {
  readonly s: Stufe; readonly groesse: number; private tex: THREE.Texture[] = []; private mat: THREE.Material[] = []; private laden: Promise<unknown>[] = [];
  constructor(q: Quality) { this.s = stufeVon(q); this.groesse = [512, 1024, 2048][this.s]; }
  /** Farbtextur (sRGB) oder Datentextur; wiederholt, außer `einmal`. `ordner/name` liegt in einem eigenen Unterordner der Strecke. */
  bild(name: string, farbe: boolean, einmal = false): THREE.Texture {
    const ort = name.includes('/') ? name.replace('/', `/${this.groesse}/`) : `${this.groesse}/${name}`;
    const { t, da } = textur(ort, name); this.laden.push(da);
    if (farbe) t.colorSpace = THREE.SRGBColorSpace; if (!einmal) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = [2, 6, 12][this.s]; this.tex.push(t); return t;
  }
  eigene<X extends THREE.Texture>(t: X): X { this.tex.push(t); return t; }
  merke<M extends THREE.Material>(m: M): M { this.mat.push(m); return m; }
  /** Höchstens acht Sekunden, dann lieber mit fehlenden Bildern ins Rennen. */
  async bereit(): Promise<void> { await Promise.race([Promise.all(this.laden), new Promise(ok => setTimeout(ok, 8000))]); }
  dispose(): void { for (const t of this.tex) t.dispose(); for (const m of this.mat) m.dispose(); }
}

/** Baut Code in ein Standardmaterial ein. `key` trennt die übersetzten Programme. */
export function patch(m: THREE.Material, key: string, f: (s: THREE.WebGLProgramParametersWithUniforms) => void): void { m.onBeforeCompile = f; m.customProgramCacheKey = () => key; }

/** Grundausstattung für alles, was der Baukasten (kit.ts) zusammenfasst. */
export function innenraum(l: Lager): Mats {
  const std = (o: THREE.MeshStandardMaterialParameters) => l.merke(new THREE.MeshStandardMaterial({ vertexColors: true, ...o }));
  const korn = l.s ? l.bild('korn_nrm', false) : null, stoffN = l.bild('stoff_nrm', false), holzC = l.bild('holz_col', true);
  const farbe = std({ roughness: 1, metalness: 1 });
  patch(farbe, 'env-farbe', s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 rm; varying vec2 vRm; varying vec3 vOp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRm = rm; vOp = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vRm; varying vec3 vOp;
float eH(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float eN(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(eH(i),eH(i+vec3(1,0,0)),f.x),mix(eH(i+vec3(0,1,0)),eH(i+vec3(1,1,0)),f.x),f.y),mix(mix(eH(i+vec3(0,0,1)),eH(i+vec3(1,0,1)),f.x),mix(eH(i+vec3(0,1,1)),eH(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace('#include <roughnessmap_fragment>', l.s ? 'float eA = eN(vOp * .9), eB = eN(vOp * 5.3); float roughnessFactor = clamp(vRm.x + (eA - .5) * .16 + (eB - .5) * .08, .06, 1.);' : 'float roughnessFactor = vRm.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vRm.y;');
  });
  const holz = std({ map: holzC, normalMap: l.s ? l.bild('holz_nrm', false) : null, roughnessMap: l.s ? l.bild('holz_rau', false) : null, roughness: l.s ? 1 : 0.55 }); holz.normalScale.set(0.5, 0.5);
  const stoff = l.merke(l.s === 2 ? new THREE.MeshPhysicalMaterial({ vertexColors: true, sheen: 0.6, sheenRoughness: 0.6, sheenColor: new THREE.Color(0x8a7a6a) }) : new THREE.MeshStandardMaterial({ vertexColors: true }));
  stoff.roughness = 0.95; stoff.map = l.bild('stoff_col', true); stoff.normalMap = stoffN; stoff.normalScale.set(0.7, 0.7);
  // UV kommt in Einheiten / (64, 32); Gewebe alle 9 Einheiten wiederholen.
  for (const t of [stoff.map, stoffN]) t.repeat.set(64 / 9, 32 / 9);
  const bettN = l.s ? l.bild('stoff_nrm', false) : null; bettN?.repeat.set(4.4, 4.4);
  const bett = l.merke(stoff.clone()); bett.map = l.bild('bettwaesche_col', true); bett.normalMap = bettN; bett.normalScale.set(0.5, 0.5);
  const buch = std({ map: l.bild('buecher_col', true), roughness: 0.5, normalMap: korn, normalScale: new THREE.Vector2(0.5, 0.5) }), bild = std({ map: l.bild('bilder_col', true), roughness: 0.62 });
  const glas = l.merke(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.42, clearcoat: l.s ? 1 : 0, clearcoatRoughness: 0.03, specularIntensity: 1, depthWrite: false }));
  const leucht = l.merke(new THREE.MeshBasicMaterial({ vertexColors: true }));
  const wand = std({ roughness: 0.88, map: l.bild('tapete_col', true) });
  const vorhang = l.merke(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.95, map: stoff.map, normalMap: stoffN, emissive: 0xffffff, emissiveIntensity: 1 }));
  // Sonne scheint durch den Stoff: etwas Eigenleuchten in Stofffarbe.
  patch(vorhang, 'env-vorhang', s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = diffuseColor.rgb * vec3(1., .86, .66) * .42;'); });
  return { farbe, holz, stoff, buch, bild, glas, leucht, wand, bett, vorhang };
}

/** Holzdielen: Fugen, Brettlängen, Farbe und Rauheit je Brett entstehen im Shader aus der Weltlage, daher keine Wiederholung. */
export function dielen(l: Lager, o: { breite?: number; ton?: number; rauheit?: number } = {}): THREE.MeshStandardMaterial {
  const m = l.merke(new THREE.MeshStandardMaterial({ roughness: 1 })), hc = l.bild('holz_col', true), hn = l.bild('holz_nrm', false), hr = l.bild('holz_rau', false), ton = new THREE.Color(o.ton ?? 0xe0a468);
  patch(m, 'env-dielen', s => {
    Object.assign(s.uniforms, { hc: { value: hc }, hn: { value: hn }, hr: { value: hr }, ton: { value: ton }, bb: { value: o.breite ?? 8.4 }, rb: { value: o.rauheit ?? 0 } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.)).xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vW; uniform sampler2D hc, hn, hr; uniform vec3 ton; uniform float bb, rb;
float h1(float n){ return fract(sin(n * 91.3458) * 47453.5453); }`)
      .replace('#include <map_fragment>', `
float reihe = floor(vW.y / bb), q1 = h1(reihe + 3.), lang = 92. + 46. * h1(reihe + 17.), xs = vW.x + q1 * 317., brett = floor(xs / lang), id = h1(reihe * 7.13 + brett * 3.71), id2 = h1(id * 913.);
float fv = fract(vW.y / bb), fl = fract(xs / lang), vv = id2 > .5 ? fv : 1. - fv;
vec2 uvh = vec2(vW.x / 64. + id * 5.3, (floor(id * 3.999) + mix(.015, .985, vv)) / 4.);
vec2 gx = dFdx(vW), gy = dFdy(vW); gx = vec2(gx.x / 64., gx.y / bb / 4.); gy = vec2(gy.x / 64., gy.y / bb / 4.);
vec3 hcol = textureGrad(hc, uvh, gx, gy).rgb;
float ab = min(fv, 1. - fv) * bb, al = min(fl, 1. - fl) * lang, fw = fwidth(vW.y) + .0001, fu = fwidth(vW.x) + .0001;
float fuge = max(1. - smoothstep(.035, .035 + max(.03, fw), ab), 1. - smoothstep(.03, .03 + max(.03, fu), al)); fuge *= min(1., .09 / max(fw, .02) + .25);
float kante = max(exp(-ab * 7.), exp(-al * 7.)) / (1. + fw * 14.);
hcol = mix(vec3(dot(hcol, vec3(.33))), hcol, .85 + .3 * id2) * ton * (.80 + .34 * id); hcol = mix(hcol, hcol * vec3(1.06, .95, .86), h1(id * 77.));
hcol *= 1. - .22 * kante; hcol = mix(hcol, hcol * .10, fuge);
diffuseColor.rgb *= hcol;`)
      .replace('#include <roughnessmap_fragment>', 'float hrau = textureGrad(hr, uvh, gx, gy).g; float roughnessFactor = clamp(hrau * .62 + .10 + id2 * .10 + rb + fuge * .4 + kante * .08, .12, 1.);')
      .replace('#include <normal_fragment_maps>', `
vec3 hnn = textureGrad(hn, uvh, gx, gy).xyz * 2. - 1.; float sv = (fv < .5 ? -1. : 1.) * exp(-ab * 9.) * .35 / (1. + fw * 10.), su = (fl < .5 ? -1. : 1.) * exp(-al * 9.) * .35 / (1. + fu * 10.);
normal = normalize((viewMatrix * vec4(hnn.x * .45 + su, 1., -hnn.y * .45 * (id2 > .5 ? 1. : -1.) + sv, 0.)).xyz);`);
  });
  return m;
}

/** Flor aus übereinanderliegenden Schichten. Attribut `hoch` = Florhöhe je Ecke; Schicht über gl_InstanceID, oberste zuerst: Verdecktes darunter wird dann nicht mehr gerechnet. */
export function flor(l: Lager, key: string, farbe: THREE.Texture | null, o: { lagen: number; fein: number; neigung?: number; uv: string; farbcode: string; normale?: boolean }): THREE.MeshStandardMaterial {
  const m = l.merke(new THREE.MeshStandardMaterial({ roughness: 1, map: farbe, vertexColors: !farbe })), t = l.bild('flor', false);
  patch(m, 'env-flor-' + key, s => {
    s.uniforms.fl = { value: t };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float hoch; varying float vL; varying vec2 vF; varying float vH;').replace('#include <begin_vertex>', `#include <begin_vertex>
vL = 1. - float(gl_InstanceID) / ${o.lagen.toFixed(1)}; vH = hoch; transformed += normal * hoch * vL; ${o.normale ? 'transformed.y -= hoch * vL * vL * .35;' : ''} vF = (${o.uv}) * ${o.fein.toFixed(3)};`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vL; varying vec2 vF; varying float vH; uniform sampler2D fl;')
      .replace('#include <map_fragment>', `#include <map_fragment>
vec2 lean = vec2(sin(vF.x * 1.7 + vF.y * .9), cos(vF.y * 1.3 - vF.x * .7)) * ${(o.neigung ?? 0.035).toFixed(3)} * vL * vL;
vec4 ff = texture2D(fl, vF + lean); float fern = smoothstep(.02, .10, length(fwidth(vF)) * 4.);
if (mix(ff.r, .62 + (ff.g - .5) * .5, fern) < vL * .86 || vH < .01) discard;
${o.farbcode}`);
  });
  return m;
}

/** Weicher Kontaktschatten des ganzen Bodens als AO-Karte (liest `uv`, 0…1 über den Raum). */
export function bodenAo(l: Lager, raum: { x0: number; z0: number; w: number; d: number }, flaechen: { p: [number, number][]; nah: number; weit: number }[]): THREE.DataTexture {
  const W = 512, H = Math.round(W * raum.d / raum.w), k = W / raum.w, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  const lage = (key: 'nah' | 'weit', r: number) => {
    c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'lighten';
    for (const f of flaechen) { if (f[key] <= 0) continue; const g = Math.round(255 * f[key]); c.fillStyle = `rgb(${g},${g},${g})`; c.beginPath(); f.p.forEach(([x, z], i) => i ? c.lineTo((x - raum.x0) * k, (z - raum.z0) * k) : c.moveTo((x - raum.x0) * k, (z - raum.z0) * k)); c.fill(); }
    const d = c.getImageData(0, 0, W, H).data; let a = new Float32Array(W * H), b = new Float32Array(W * H); for (let i = 0; i < a.length; i++) a[i] = d[i * 4] / 255;
    const R = Math.max(1, Math.round(r * k));
    const pass = (n: number, m: number, st: number, ln: number) => { for (let j = 0; j < m; j++) { const o = j * ln; let sum = 0; for (let i = -R; i <= R; i++) sum += a[o + Math.max(0, Math.min(n - 1, i)) * st]; for (let i = 0; i < n; i++) { b[o + i * st] = sum / (2 * R + 1); sum += a[o + Math.min(n - 1, i + R + 1) * st] - a[o + Math.max(0, i - R) * st]; } } [a, b] = [b, a]; };
    for (let i = 0; i < 3; i++) { pass(W, H, 1, W); pass(H, W, W, 1); } return a;
  };
  const n = lage('nah', 1.0), w = lage('weit', 7), o = new Uint8Array(W * H * 4);
  for (let i = 0; i < n.length; i++) { const v = Math.round(255 * (1 - n[i] * 0.85) * (1 - w[i] * 0.75)); o[i * 4] = o[i * 4 + 1] = o[i * 4 + 2] = v; o[i * 4 + 3] = 255; }
  const t = l.eigene(new THREE.DataTexture(o, W, H, THREE.RGBAFormat)); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

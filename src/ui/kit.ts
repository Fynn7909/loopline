/** Baukasten für die 3D-Oberfläche: Pappe, Plastik, Holzklötze, Klebestreifen, Blisterverpackung. Alle Teile schauen nach +Z. */
import * as THREE from 'three';
import { TTFLoader } from 'three/addons/loaders/TTFLoader.js';
import { Font } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { CarModel } from '../contracts.ts';
import PFADE from './logo.json';

export const C = { rot: '#e2401b', gelb: '#ffc629', blau: '#0f6fb5', tinte: '#1c2440', creme: '#fff8e8', gruen: '#2c8a4f', orange: '#f4712c', papier: '#f3ead2', weiss: '#ffffff', senf: '#d18a00' };
export const KLOTZFARBEN = [C.rot, C.blau, C.gruen, C.senf];
export const BASIS = import.meta.env.BASE_URL;
export const FLACH = -Math.PI / 2;
export type Male = (x: CanvasRenderingContext2D, w: number, h: number) => void;
type FontName = 'bowlby' | 'gothic';
const fonts = {} as Record<FontName, Font>, tl = new THREE.TextureLoader();

export async function laden(): Promise<void> {
  const L = new TTFLoader();
  await Promise.all([
    ...(['bowlby', 'gothic'] as const).map(async n => { fonts[n] = new Font(await L.loadAsync(`${BASIS}fonts/${n}.ttf`) as never); }),
    ...['20px Bowlby', '20px Gochi', '20px Gothic', '700 20px Rubik'].map(f => document.fonts.load(f)),
  ]);
}
/** Hat die Plastikschrift alle Zeichen? Namen dürfen alles Mögliche enthalten. */
export const kann = (t: string, f: FontName = 'bowlby'): boolean => { const g = (fonts[f] as unknown as { data: { glyphs: Record<string, unknown> } }).data.glyphs; return [...t].every(z => z === ' ' || g[z]); };
export const helleFarbe = (f: string): boolean => parseInt(f.slice(1, 3), 16) * 0.3 + parseInt(f.slice(3, 5), 16) * 0.59 + parseInt(f.slice(5, 7), 16) * 0.11 > 140;
export const schatten = <T extends THREE.Object3D>(o: T): T => { o.traverse(x => { if (x instanceof THREE.Mesh && !x.userData.ohne) { x.castShadow = true; x.receiveShadow = true; } }); return o; };
export const plastik = (color: THREE.ColorRepresentation, o: THREE.MeshPhysicalMaterialParameters = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.34, clearcoat: 0.7, clearcoatRoughness: 0.12, ...o });
export const matt = (color: THREE.ColorRepresentation, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.72, ...o });
export const metall = () => new THREE.MeshStandardMaterial({ color: '#c9ced6', metalness: 1, roughness: 0.3 });
export const bild = (url: string) => { const t = tl.load(BASIS + url); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
export const ladeBild = (url: string) => new Promise<HTMLImageElement>((ok, fehler) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fehler; i.src = BASIS + url; });
export const setz = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): T => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz, 'YXZ'); return o; };
/** Geometrien, Stoffe und Bilder eines Teils freigeben. */
export function weg(o: THREE.Object3D | null | undefined): void {
  if (!o) return; o.removeFromParent();
  o.traverse(x => { if (!(x instanceof THREE.Mesh)) return; if (!x.geometry.userData.bleibt) x.geometry.dispose(); for (const m of [x.material].flat() as (THREE.Material & { map?: THREE.Texture | null })[]) { if (m.map instanceof THREE.CanvasTexture) m.map.dispose(); m.dispose(); } });
}

/** Gemalte Fläche, die sich jederzeit neu bemalen lässt. */
export function leinwand(w: number, h: number, f: Male, dichte = 110): { t: THREE.CanvasTexture; male(f: Male): void } {
  const c = document.createElement('canvas'); c.width = Math.round(w * dichte); c.height = Math.round(h * dichte); const x = c.getContext('2d', { willReadFrequently: true })!, t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const male = (g: Male) => { c.width = c.width; x.scale(dichte, dichte); x.textBaseline = 'middle'; g(x, w, h); t.needsUpdate = true; };
  male(f); return { t, male };
}
export type Schrift = 'Bowlby' | 'Gochi' | 'Gothic' | 'Rubik';
const ersatz = { Bowlby: 'system-ui', Gochi: 'cursive,system-ui', Gothic: 'Impact,system-ui', Rubik: 'system-ui' };
export const font = (g: number, f: Schrift) => `${f === 'Rubik' ? '700 ' : ''}${g}px ${f},${ersatz[f]}`;
/** `max`: höchstens so breit, sonst wird die Schrift kleiner. */
export const schrift = (x: CanvasRenderingContext2D, t: string, px: number, py: number, g: number, f: Schrift = 'Bowlby', farbe = C.tinte, a: CanvasTextAlign = 'left', max = 0): void => {
  x.font = font(g, f); if (max) { const b = x.measureText(t).width; if (b > max) x.font = font(g * max / b, f); } x.fillStyle = farbe; x.textAlign = a; x.fillText(t, px, py);
};
/** Text mit Zeilenumbruch, liefert die Höhe der letzten Zeile. */
export const absatz = (x: CanvasRenderingContext2D, t: string, px: number, py: number, g: number, f: Schrift, max: number, farbe = C.tinte): number => {
  x.font = font(g, f); let zeile = ''; const raus = () => { schrift(x, zeile, px, py, g, f, farbe, 'left', max); };
  for (const w of t.split(' ')) { const neu = zeile ? `${zeile} ${w}` : w; if (zeile && x.measureText(neu).width > max) { raus(); py += g * 1.35; zeile = w; x.font = font(g, f); } else zeile = neu; } raus(); return py;
};
export const punktlinie = (x: CanvasRenderingContext2D, x0: number, x1: number, y: number, d = 0.1): void => { x.setLineDash([0.02, d * 2.6]); x.lineWidth = d; x.lineCap = 'round'; x.strokeStyle = C.tinte; x.beginPath(); x.moveTo(x0, y); x.lineTo(x1, y); x.stroke(); x.setLineDash([]); };
export const strahlen = (x: CanvasRenderingContext2D, w: number, h: number, cx: number, cy: number, a: string, b: string, n = 26): void => {
  x.fillStyle = a; x.fillRect(0, 0, w, h); x.fillStyle = b; const r = w + h;
  for (let i = 0; i < n; i++) { const q = i / n * Math.PI * 2; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(q) * r, cy + Math.sin(q) * r); x.lineTo(cx + Math.cos(q + Math.PI / n) * r, cy + Math.sin(q + Math.PI / n) * r); x.fill(); }
};

export function rund(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape(), a = w / 2, b = h / 2; r = Math.min(r, a, b);
  s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.absarc(a - r, -b + r, r, -Math.PI / 2, 0); s.lineTo(a, b - r); s.absarc(a - r, b - r, r, 0, Math.PI / 2);
  s.lineTo(-a + r, b); s.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI); s.lineTo(-a, -b + r); s.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5); return s;
}
export const zackenform = (r: number, n = 16, k = 0.84) => { const s = new THREE.Shape(); for (let i = 0; i <= n * 2; i++) { const a = i / n * Math.PI, q = i % 2 ? r * k : r; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * q, Math.cos(a) * q); } return s; };
/** Platte mit weicher Kante; die Vorderseite liegt bei z = d. */
export function platte(w: number, h: number, d: number, r: number, mat: THREE.Material, form?: THREE.Shape): THREE.Mesh<THREE.BufferGeometry, THREE.Material> {
  const f = Math.min(0.09, d * 0.3), g = new THREE.ExtrudeGeometry(form ?? rund(w - 2 * f, h - 2 * f, r), { depth: d - 2 * f, bevelThickness: f, bevelSize: f, bevelSegments: 3, curveSegments: 14 });
  g.translate(0, 0, f); return new THREE.Mesh(g, mat);
}
export interface Pappe extends THREE.Group { male(f: Male): void }
/** Bedruckte Pappe: Körper plus Druckbild vorn. */
export function pappe(w: number, h: number, d: number, r: number, seite: string, zeichne: Male, o: { form?: (w: number, h: number) => THREE.Shape; dichte?: number; rau?: number; lack?: number } = {}): Pappe {
  const f = Math.min(0.09, d * 0.3), form = o.form?.(w - 2 * f, h - 2 * f) ?? rund(w - 2 * f, h - 2 * f, r), l = leinwand(w, h, zeichne, o.dichte);
  const sg = new THREE.ShapeGeometry(form, 14), p = sg.attributes.position, uv = sg.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  const m = new THREE.Mesh(sg, new THREE.MeshPhysicalMaterial({ map: l.t, roughness: o.rau ?? 0.5, clearcoat: o.lack ?? 0.35, clearcoatRoughness: 0.25 })); m.position.z = d + 0.012;
  const g = Object.assign(new THREE.Group(), { male: l.male }); g.add(platte(w, h, d, r, matt(seite), form), m); return g;
}
/** Flach bedruckte Fläche ohne Dicke, z. B. ein Name auf einer Plastikleiste. */
export function aufdruck(w: number, h: number, zeichne: Male, dichte = 110): THREE.Mesh & { male(f: Male): void } {
  const l = leinwand(w, h, zeichne, dichte); return Object.assign(new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: l.t, transparent: true, roughness: 0.5, depthWrite: false })), { male: l.male });
}

export interface TextOpt { font?: FontName; g?: number; d?: number; farbe?: string; seite?: string | null; a?: 'mitte' | 'links' | 'rechts'; fase?: number }
const buchstaben = new Map<string, THREE.BufferGeometry>();
export interface Text3 extends THREE.Mesh { breite: number }
/** Buchstaben aus Plastik. Gleiche Texte teilen sich die Form. */
export function text(t: string, { font = 'bowlby', g = 1, d = 0.2, farbe = C.weiss, seite = null, a = 'mitte', fase = 0.03 }: TextOpt = {}): Text3 {
  const key = `${font}|${g}|${d}|${a}|${fase}|${t}`; let geo = buchstaben.get(key);
  if (!geo) {
    geo = new TextGeometry(t, { font: fonts[font], size: g, depth: d, curveSegments: 5, bevelEnabled: fase > 0, bevelThickness: fase * 0.6, bevelSize: Math.min(fase * 0.5, g * 0.012), bevelSegments: 1 });
    geo.computeBoundingBox(); const b = geo.boundingBox!; const breite = b.max.x - b.min.x;
    geo.translate(a === 'mitte' ? -(b.max.x + b.min.x) / 2 : a === 'rechts' ? -b.max.x : -b.min.x, -g * (font === 'gothic' ? 0.36 : 0.37), fase);
    geo.userData = { bleibt: true, breite }; if (buchstaben.size > 400) buchstaben.clear(); buchstaben.set(key, geo);
  }
  return Object.assign(new THREE.Mesh(geo, seite ? [plastik(farbe), plastik(seite)] : plastik(farbe)), { breite: geo.userData.breite as number });
}

/** Wortmarke aus Plastik: dunkler Sockel, helle Buchstaben darauf. */
export function logo(breite: number, hell = C.creme, dunkel = C.tinte, punkt = C.gelb): THREE.Group {
  const L = PFADE.logo, g = new THREE.Group();
  const zug = (d: string, b: number, t: number, z: number, rundEnde: boolean) => {
    const teile: THREE.BufferGeometry[] = [];
    for (const sub of d.split('M').filter(Boolean)) {
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', 'M' + sub); const len = p.getTotalLength(), n = Math.max(2, Math.ceil(len / 3.5)), pts: [number, number][] = [];
      for (let i = 0; i <= n; i++) { const q = p.getPointAtLength(len * i / n); pts.push([q.x, -q.y]); }
      for (let i = 0; i <= n; i++) {
        const [x, y] = pts[i]; if (rundEnde || (i && i < n)) { const c = new THREE.CylinderGeometry(b / 2, b / 2, t, 18); c.rotateX(Math.PI / 2); c.translate(x, y, z + t / 2); teile.push(c); }
        if (i < n) { const [u, v] = pts[i + 1], l = Math.hypot(u - x, v - y); if (l < 0.01) continue; const q = new THREE.BoxGeometry(l, b, t); q.rotateZ(Math.atan2(v - y, u - x)); q.translate((x + u) / 2, (y + v) / 2, z + t / 2); teile.push(q); }
      }
    }
    const m = mergeGeometries(teile); teile.forEach(x => x.dispose()); return m;
  };
  const scheibe = (r: number, t: number, z: number) => { const c = new THREE.CylinderGeometry(r, r, t, 32); c.rotateX(Math.PI / 2); c.translate(L.cx, -L.cy, z + t / 2); return c; };
  const inn = new THREE.Group();
  inn.add(new THREE.Mesh(mergeGeometries([zug(L.B, 60, 16, 0, true), zug(L.RE, 60, 16, 0, true), scheibe(33, 16, 0)]), plastik(dunkel)), new THREE.Mesh(mergeGeometries([zug(L.B, 24, 15, 16, false), zug(L.RE, 24, 15, 16, false)]), plastik(hell)), new THREE.Mesh(scheibe(15, 16, 16), plastik(punkt)), new THREE.Mesh(zug(L.B, 3.6, 0.8, 30.6, false), matt(dunkel)));
  const m = new THREE.Box3().setFromObject(inn).getCenter(new THREE.Vector3()); inn.position.set(-m.x, -m.y, 0); g.add(inn); g.scale.setScalar(breite / 640); return g;
}

let holz: THREE.Texture | null = null;
export const holzbild = () => (holz ??= bild('textures/env/1024/holz_col.webp'));
export function klotz(b: string, farbe: string, g = 3): THREE.Group {
  const o = new THREE.Group(), k = new THREE.Mesh(new RoundedBoxGeometry(g, g, g, 4, g * 0.09), new THREE.MeshPhysicalMaterial({ map: holzbild(), color: '#ffe6bd', roughness: 0.55, clearcoat: 0.25 })); k.position.z = -g / 2; o.add(k);
  const a = rund(g * 0.8, g * 0.8, g * 0.1); a.holes.push(rund(g * 0.67, g * 0.67, g * 0.06)); o.add(new THREE.Mesh(new THREE.ExtrudeGeometry(a, { depth: g * 0.03, bevelThickness: g * 0.008, bevelSize: g * 0.008, curveSegments: 8 }), plastik(farbe)));
  if (b) o.add(text(b, { g: g * 0.42, d: g * 0.04, farbe, fase: g * 0.012 })); return o;
}

const messer = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
/** Breite eines handgeschriebenen Textes bei Schriftgröße `g`. */
export const textbreite = (t: string, g: number, f: Schrift = 'Gochi') => { messer.font = font(100, f); return messer.measureText(t).width / 100 * g; };
export interface Streifen extends THREE.Mesh { schreibe(t: string, farbe?: string): void }
/** Klebestreifen mit Handschrift. */
export function streifen(t: string, w: number, h = 1.1, g = 0.62, farbe = C.papier): Streifen {
  const geo = new THREE.PlaneGeometry(w, h, 40, 1), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / w * 2; p.setZ(i, 0.05 + Math.pow(Math.abs(u), 7) * h * 0.22 + Math.sin(u * 5) * 0.015); } geo.computeVertexNormals();
  const zeichne = (s: string, f: string): Male => x => { x.beginPath(); const n = 7, z = h * 0.09; x.moveTo(0, 0); for (let i = 1; i <= n; i++) x.lineTo(i % 2 ? z : 0, h * i / n); for (let i = n; i >= 0; i--) x.lineTo(w - (i % 2 ? z : 0), h * i / n); x.closePath(); x.fillStyle = f; x.fill(); schrift(x, s, w / 2, h * 0.54, g, 'Gochi', f === C.rot ? C.weiss : C.tinte, 'center', w - h * 0.5); };
  const l = leinwand(w, h, zeichne(t, farbe), 120); let alt = t + farbe;
  return Object.assign(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: l.t, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85 })), { schreibe(s: string, f = farbe) { if (alt !== s + f) { alt = s + f; l.male(zeichne(s, f)); } } });
}

/** Etwas, das man drücken kann: `inn` fährt beim Zeigen und Drücken um `weg` nach hinten. `w`, `h` um (`cx`, `cy`) ist die Trefferfläche auf Höhe `z`. */
export interface Druck { o: THREE.Object3D; inn: THREE.Object3D; weg: number; w: number; h: number; cx: number; cy: number; z: number }
export const druck = (o: THREE.Object3D, inn: THREE.Object3D, w: number, h: number, weg = 0.2, z = 0.3, cx = 0, cy = 0): Druck => ({ o, inn, weg, w, h, cx, cy, z });
export interface Knopf extends Druck { text(t: string): void; farbe(f: string, schrift?: string): void }
export interface KnopfOpt { d?: number; r?: number; g?: number; sockel?: string; schrift?: string }
/** Plastikknopf zum Drücken. */
export function knopf(t: string, w: number, h: number, farbe: string, o: KnopfOpt = {}): Knopf {
  const g = new THREE.Group(), inn = new THREE.Group(), d = o.d ?? 0.55, r = o.r ?? 0.18, gr = o.g ?? h * 0.4; g.add(inn); let schriftfarbe = o.schrift ?? C.weiss, jetzt = '', s: Text3 | null = null;
  if (o.sockel) g.add(platte(w + 0.5, h + 0.5, 0.22, r + 0.25, plastik(o.sockel)));
  const m = plastik(farbe); inn.add(platte(w, h, d, r, m));
  const schreibe = (x: string) => {
    if (x === jetzt) return; jetzt = x; s?.removeFromParent(); (s?.material as THREE.Material | undefined)?.dispose();
    s = text(x, { g: gr, d: Math.min(0.1, gr * 0.07), farbe: schriftfarbe, fase: gr > 0.65 ? 0.015 : 0 }); const max = w - Math.min(0.5, w * 0.2); if (s.breite > max) s.scale.setScalar(max / s.breite); s.position.z = d; s.castShadow = s.receiveShadow = true; inn.add(s);
  };
  schreibe(t);
  return { ...druck(g, inn, w, h, d * 0.5, d), text: schreibe, farbe(f, sf) { m.color.set(f); if (sf) { schriftfarbe = sf; (s!.material as THREE.MeshPhysicalMaterial).color.set(sf); } } };
}

/** Klares, geformtes Plastik: Man sieht fast nur Spiegelungen und Kanten. */
function klarplastik(st = 1): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({ color: '#0a0a0a', roughness: 0.06, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.7 * st, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float ll_f = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 1.7);
    float ll_a = clamp(max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)) * 0.9 + ll_f * 0.6 + 0.05, 0.0, 0.95);
    outgoingLight = mix(vec3(0.92, 0.97, 1.0) * 0.8, outgoingLight / max(ll_a, 0.05), clamp(ll_a * 1.2, 0.0, 1.0)); diffuseColor.a = ll_a;
    #include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'll-klarplastik'; return m;
}
/** Blisterverpackung: gestanzte Pappkarte, Plastikhaube mit Falz, Auto darin. */
export function blister(name: string, auto: CarModel): THREE.Group {
  const w = 7.6, h = 9.4, g = new THREE.Group();
  const form = (W: number, H: number) => { const s = rund(W, H, 0.55), k = new THREE.Path(); k.absellipse(0, H / 2 - 0.62, 0.85, 0.2, 0, Math.PI * 2); s.holes.push(k); return s; };
  g.add(pappe(w, h, 0.16, 0.5, '#fff3cf', x => {
    strahlen(x, w, h, w / 2, h * 0.68, C.gelb, '#ffda66'); x.fillStyle = C.rot; x.fillRect(0, h - 1.35, w, 1.35); x.fillStyle = C.tinte; x.fillRect(0, h - 1.5, w, 0.15);
    schrift(x, name, w / 2, 3.6, 0.76, 'Bowlby', C.rot, 'center', w - 0.8); schrift(x, 'Maßstab: genau richtig', w / 2, h - 0.92, 0.4, 'Rubik', C.weiss, 'center');
  }, { form, dichte: 120, lack: 0.7, rau: 0.35 }));
  const lg = logo(w * 0.74); lg.position.set(0, h / 2 - 2, 0.16); g.add(lg);
  const bw = w - 1.1, bh = 3.5, by = -h / 2 + 1.75 + bh / 2, tief = 2.75, fase = 0.75;
  const e = new THREE.ExtrudeGeometry(rund(bw - 2 * fase, bh - 2 * fase, 0.55), { depth: tief - fase, bevelThickness: fase, bevelSize: fase, bevelSegments: 8, curveSegments: 14, steps: 1 }); e.translate(0, 0, -0.02);
  const hm = new THREE.Mesh(e, klarplastik()); hm.position.set(0, by, 0.17); hm.renderOrder = 5; hm.userData.ohne = true;
  const falz = rund(bw + 0.5, bh + 0.5, 0.95); falz.holes.push(rund(bw - 0.1, bh - 0.1, 0.8)); const fm = new THREE.Mesh(new THREE.ExtrudeGeometry(falz, { depth: 0.05, bevelThickness: 0.03, bevelSize: 0.03, curveSegments: 12 }), klarplastik(1.4)); fm.position.set(0, by, 0.19); fm.renderOrder = 4; fm.userData.ohne = true;
  const sch = platte(bw - 1, 0.28, 1.9, 0.12, plastik(C.tinte)); sch.position.set(0, by - bh / 2 + 0.5, 0.2); g.add(sch, hm, fm);
  auto.root.position.set(0, by - bh / 2 + 0.66, 1.3); auto.root.scale.setScalar(1.18); g.add(auto.root); return g;
}
/** Spielkarton mit Deckel, liegt flach (Druck nach +Z). */
export function karton(w: number, h: number, d: number, zeichne: Male, seite = C.rot): Pappe {
  const deckel = pappe(w, h, d * 0.82, 0.16, seite, zeichne, { dichte: 80, lack: 0.6, rau: 0.38 }), g = Object.assign(new THREE.Group(), { male: deckel.male }); deckel.position.z = d * 0.18; g.add(platte(w - 0.35, h - 0.35, d * 0.5, 0.12, matt(C.gelb)), deckel); return g;
}
/** Gelber Stern mit Aufschrift. */
export function stern(t: string, r: number, farbe = C.gelb, hell = C.tinte): THREE.Group {
  const g = new THREE.Group(), s = text(t, { g: r * 0.85, d: 0.1, farbe: hell, fase: 0.01 }); if (s.breite > r * 1.35) s.scale.setScalar(r * 1.35 / s.breite); s.position.z = 0.25; g.add(platte(0, 0, 0.25, 0, plastik(farbe), zackenform(r)), s); return g;
}
/** Fallendes Konfetti, 24 breit und 13 hoch. `lauf(t)` mit den Sekunden seit dem Wurf. */
export function konfetti(n = 220): THREE.InstancedMesh & { lauf(t: number): void } {
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.26, 0.02), new THREE.MeshStandardMaterial({ roughness: 0.5 }), n), o = new THREE.Object3D(), farben = [C.rot, C.gelb, C.blau, C.creme, C.gruen, C.orange];
  const stueck = Array.from({ length: n }, (_, i) => ({ x: (i * 0.6180339 % 1 - 0.5) * 24, y: (i * 0.7548776 % 1) * 13, z: (i * 0.5698402 % 1) * 8 - 3, w: i * 1.7, v: 1.1 + (i * 0.37 % 1) }));
  for (let k = 0; k < n; k++) m.setColorAt(k, new THREE.Color(farben[k % 6])); m.frustumCulled = false;
  return Object.assign(m, { lauf(t: number) { stueck.forEach((k, i) => { o.position.set(k.x + Math.sin(t * 1.4 + k.w) * 0.5, ((k.y - t * k.v) % 13 + 13) % 13 - 6, k.z); o.rotation.set(t * 2.2 + k.w, t * 1.6 + k.w, k.w); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.instanceMatrix.needsUpdate = true; } });
}

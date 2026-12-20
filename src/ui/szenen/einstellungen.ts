import * as THREE from 'three';
import { QUALITIES, type Quality, type Settings } from '../../contracts.ts';
import { taste, type Szene, type Taste } from '../buehne.ts';
import { h } from '../dom.ts';
import * as K from '../kit.ts';
import type { Zeug } from './zeug.ts';
const { C, setz } = K;
const GRAFIK: Record<Quality, string> = { niedrig: 'Niedrig', mittel: 'Mittel', hoch: 'Hoch', ultra: 'Ultra' };
type Geraet = 'tasten' | 'pad' | 'touch';
const STEUERUNG: Record<Geraet, [string, string[]][]> = {
  tasten: [['Gas', ['W']], ['Bremse', ['S']], ['Spur wechseln', ['A', 'D']], ['Item einsetzen', ['Leertaste', 'E']], ['Kamera wechseln', ['C']], ['Umsehen', ['Maus']], ['Menü', ['Esc']]],
  pad: [['Gas', ['RT']], ['Bremse', ['LT']], ['Spur wechseln', ['Stick links']], ['Item einsetzen', ['A', 'RB']], ['Kamera wechseln', ['Y']], ['Umsehen', ['Stick rechts']], ['Menü', ['Start']]],
  touch: [['Gas', ['Großer Knopf']], ['Bremse', ['Knopf daneben']], ['Spur wechseln', ['Pfeile']], ['Item einsetzen', ['Aufs Item tippen']], ['Umsehen', ['Wischen']], ['Kamera, Menü', ['Oben rechts']]],
};
/** Einstellungen: aufgeklappte Spielanleitung. Die Regler sind Autos auf kleinen Bahnen. */
export async function bauEinstellungen(z: Zeug, start: Settings) {
  const { b, teile, act } = z, s = { ...start }, g = new THREE.Group(), L = new THREE.Group(), el = h('section', 'ansicht'), tasten: Taste[] = []; g.position.set(31, b.boden(31, 33), 33); L.rotation.x = K.FLACH; L.position.y = 1.1; g.add(L);
  const halb = (f: K.Male) => { const p = new THREE.Group(), x = K.pappe(15, 19, 0.35, 0.2, '#e0a400', f, { dichte: 70 }); p.add(x); L.add(p); return { p, x }; };
  const dazu = (k: HTMLElement, d: K.Druck) => { el.append(k); tasten.push(taste(k, d)); };
  let uhr = 0; const sende = () => act.settings({ ...s }), bald = () => { if (!uhr) uhr = window.setTimeout(() => { uhr = 0; sende(); }, 60); }, prozent = (x: number) => `${Math.round(x * 100)} %`;
  const links = halb((x, w) => { x.fillStyle = C.gelb; x.fillRect(0, 0, w, 20); ['Musik', 'Effekte', 'Kamerawackeln', 'Maus'].forEach((n, i) => K.schrift(x, n, 1.1, 6.6 + i * 3.2, 0.72, 'Rubik')); });
  const rechtsMale = (ge: Geraet): K.Male => (x, w) => { x.fillStyle = '#ffd04a'; x.fillRect(0, 0, w, 20); STEUERUNG[ge].forEach(([n], i) => { const y = 4.75 + i * 1.65; K.schrift(x, n, 1.1, y, 0.72, 'Rubik'); K.punktlinie(x, 1.1, w - 1.1, y + 0.83, 0.09); }); }, rechts = halb(rechtsMale('tasten'));
  const t = K.text('Spielanleitung', { g: 1.2, d: 0.5, farbe: C.weiss, seite: C.rot, a: 'links', fase: 0.05 }); t.position.set(-6.4, 7.9, 0.35); links.x.add(t);
  // ---------- Grafik ----------
  const stufen = QUALITIES.map((q, i) => { const d = K.knopf(GRAFIK[q], 3, 1.4, C.weiss, { g: 0.55, schrift: C.tinte }); d.o.position.set(-4.95 + i * 3.3, 5.2, 0.35); links.x.add(d.o); const k = teile.knopf(`Grafik ${GRAFIK[q]}`, () => { if (s.quality === q) return; s.quality = q; zeigeGrafik(); sende(); }, { sound: 'toggle' }); dazu(k, d); return { q, d, k }; });
  const waehle = (d: K.Knopf, k: HTMLElement, an: boolean) => { d.farbe(an ? C.tinte : C.weiss, an ? C.weiss : C.tinte); k.setAttribute('aria-pressed', String(an)); }, zeigeGrafik = () => stufen.forEach(x => waehle(x.d, x.k, x.q === s.quality));
  // ---------- Regler: Autos auf kleinen Bahnen ----------
  const regler = [
    { i: teile.regler('Musik', 0, 1, 0.05, s.music, prozent, x => { s.music = x; bald(); }), car: 'sport', f: C.rot },
    { i: teile.regler('Effekte', 0, 1, 0.05, s.effects, prozent, x => { s.effects = x; bald(); }, () => teile.ton('tap')), car: 'muscle', f: '#2f6fd0' },
    { i: teile.regler('Kamerawackeln', 0, 1, 0.05, s.shake, x => (x === 0 ? 'Aus' : prozent(x)), x => { s.shake = x; bald(); }), car: 'formel', f: '#f4b92c' },
    { i: teile.regler('Maus-Empfindlichkeit', 0.2, 3, 0.1, s.sensitivity, x => `${x.toFixed(1).replace('.', ',')}-fach`, x => { s.sensitivity = x; bald(); }), car: 'rallye', f: '#3a9a62' },
  ] as const;
  const wagen = await Promise.all(regler.map(async (r, i) => {
    const o = new THREE.Group(), bahn = K.platte(12.9, 1.75, 0.35, 0.2, K.matt('#2a3346', { roughness: 0.6 })), rille = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.16, 0.03), K.matt('#050608')), m = K.metall(); rille.position.z = 0.36; o.add(bahn, rille); for (const q of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.07, 0.05), m); e.position.set(0, q * 0.17, 0.36); o.add(e); }
    const a = await b.auto(r.car, r.f), p = new THREE.Group(); a.root.rotation.x = Math.PI / 2; a.root.scale.setScalar(0.86); p.add(a.root); p.position.z = 0.38; o.add(p); o.position.set(0, 1.25 - i * 3.2, 0.35); links.x.add(o); dazu(r.i, K.druck(o, new THREE.Object3D(), 12.6, 1.9, 0, 0.6)); return { p, i: r.i, x: -1, v: 0 };
  }));
  // ---------- Steuerung ----------
  const geraete = (['tasten', 'pad', 'touch'] as const).map((w, i) => {
    const d = K.knopf(['Tastatur', 'Controller', 'Touch'][i], 4, 1.4, C.weiss, { g: 0.55, schrift: C.tinte }); d.o.position.set(-4.5 + i * 4.4, 7.5, 0.35); rechts.x.add(d.o); const k = teile.knopf(`Steuerung ${['Tastatur', 'Controller', 'Touch'][i]}`, () => geraet(w), { sound: 'toggle' }); dazu(k, d);
    const kappen = new THREE.Group(); rechts.x.add(kappen); STEUERUNG[w].forEach(([, ks], j) => { let x = 6.5; for (const t of [...ks].reverse()) { const br = Math.max(1.35, t.length * 0.5 + 0.6), o = K.knopf(t, br, 1.25, C.weiss, { g: 0.55, schrift: C.tinte, d: 0.5 }).o; o.position.set(x - br / 2, 4.75 - j * 1.65, 0.35); kappen.add(o); x -= br + 0.22; } }); return { w, d, k, kappen };
  });
  const geraet = (w: Geraet) => { for (const x of geraete) { waehle(x.d, x.k, x.w === w); x.kappen.visible = x.w === w; } rechts.x.male(rechtsMale(w)); };
  const kF = K.knopf('Fertig', 6.5, 2.3, C.rot, { g: 1, r: 1.1, d: 0.9, sockel: C.tinte }); kF.o.position.set(3.2, -7.8, 0.35); rechts.x.add(kF.o); dazu(teile.knopf('Fertig', () => z.zu(), { sound: 'back' }), kF);
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Einstellungen'); K.schatten(g); zeigeGrafik(); geraet('tasten');
  const szene: Szene = {
    el, gruppe: g, ort: 'teppich', tasten,
    blick: hoch => (hoch ? { von: [31, 54, 45], ziel: [31, 0.5, 33], fov: 43, schwenk: 0.08, hub: 2, format: 0.5 } : { von: [31, 38, 56], ziel: [31, 0.5, 33.4], fov: 27, schwenk: 0.16, hub: 3, format: 1.72 }),
    lage(hoch) { for (const [q, p] of [[-1, links], [1, rechts]] as const) { p.p.rotation.y = hoch ? 0 : -q * 0.07; setz(p.x, hoch ? 0 : q * 7.5, hoch ? -q * 9.6 : 0, 0); } },
    lauf(dt) { for (const w of wagen) { const ziel = (Number(w.i.value) - Number(w.i.min)) / (Number(w.i.max) - Number(w.i.min)); w.x = w.x < 0 ? ziel : w.x + (ziel - w.x) * Math.min(1, dt * 12); w.p.position.x = -4.4 + w.x * 8.8; } },
  };
  return Object.assign(szene, {
    buch: L, erstes: () => stufen.find(x => x.q === s.quality)!.k,
    grafik(q: Quality): void { s.quality = q; zeigeGrafik(); },
    vorbereiten(): void { geraet(document.documentElement.classList.contains('touch') ? 'touch' : navigator.getGamepads?.().some(p => p?.connected) ? 'pad' : 'tasten'); },
  });
}

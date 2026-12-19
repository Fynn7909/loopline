import * as THREE from 'three';
import { cleanCode } from '../../../shared/protocol.ts';
import { taste, type Szene } from '../buehne.ts';
import { h } from '../dom.ts';
import * as K from '../kit.ts';
import { sperre } from '../teile.ts';
import { namensfeld, type Zeug } from './zeug.ts';
const { C, setz } = K;
export const adressCode = () => { const c = location.hash.match(/^#([A-Za-z0-9]{4})$/); return c ? c[1].toUpperCase() : ''; };

/** Beitreten: Jeder getippte Buchstabe fällt als Holzklotz in den Kasten. */
export function bauMitspielen(z: Zeug) {
  const { b, teile, act } = z, g = new THREE.Group(), L = new THREE.Group(); g.position.set(31, b.boden(31, 33), 33); L.rotation.x = K.FLACH; L.position.y = 0.4; g.add(L);
  const male: K.Male = (x, w) => { x.fillStyle = C.gelb; x.fillRect(0, 0, w, 20); K.schrift(x, 'Leg den Code deiner Freunde in den Kasten.', 1.6, 3.75, 0.8, 'Rubik'); K.schrift(x, 'Du bist', 18.2, 1.15, 0.6, 'Rubik'); name.male(x, 20.8, 1.5, 1.6, 5.2); };
  const name = namensfeld(z, () => brett.male(male)), brett = K.pappe(27, 16.5, 0.6, 0.3, '#e0a400', male, { dichte: 70 }); brett.rotation.z = 0.02; L.add(brett);
  const titel = K.text('Mitspielen', { g: 1.8, d: 0.6, farbe: C.weiss, seite: C.rot, a: 'links', fase: 0.06 }); titel.position.set(-12, 6.75, 0.6); brett.add(titel);
  const holz = new THREE.MeshPhysicalMaterial({ map: K.holzbild(), color: '#d08a4e', roughness: 0.5, clearcoat: 0.3 }), kasten = new THREE.Group(); kasten.position.set(0, -1.1, 0.6); brett.add(kasten);
  const grund = new THREE.Mesh(new THREE.BoxGeometry(23, 5.3, 0.3), holz); grund.position.z = 0.15; kasten.add(grund); for (const [w, t, x, y] of [[23.8, 0.7, 0, 2.9], [23.8, 0.7, 0, -2.9], [0.7, 5.3, 11.55, 0], [0.7, 5.3, -11.55, 0]]) { const l = K.platte(w, t, 1.7, 0.15, holz); l.position.set(x, y, 0); kasten.add(l); }
  // Strich, wo der nächste Klotz hinkommt
  const marke = K.platte(4.1, 0.3, 0.12, 0.1, K.plastik(C.creme)); marke.position.set(0, -2, 0.31); kasten.add(marke);
  for (const [c, f, x, y, r] of [['K', C.blau, -17.5, 4.5, 0.5], ['R', C.rot, -17.8, -4, -0.3], ['4', C.gruen, 16.8, 5, -0.5], ['8', C.senf, 16.6, -4.6, 0.4]] as const) { const o = K.klotz(c, f, 3.6); setz(o, x, y, 3.6, 0, 0, r); L.add(o); }
  const kDabei = K.knopf('Dabei sein', 9.5, 2.6, C.rot, { g: 1.1, r: 1.25, d: 0.9, sockel: C.tinte }), kZur = K.knopf('Zurück', 5.4, 2, C.weiss, { g: 0.8, schrift: C.tinte }); kDabei.o.position.set(6.6, -6.3, 0.6); kZur.o.position.set(-9, -6.3, 0.6); brett.add(kDabei.o, kZur.o);

  const klotze: ({ z: string; o: THREE.Group; t: number } | null)[] = [null, null, null, null];
  const code = teile.feld('code', 'Raumcode mit 4 Zeichen'); code.autocapitalize = 'characters'; code.enterKeyHint = 'go'; let verzug = 0;
  const zeige = () => { [0, 1, 2, 3].forEach(i => { const c = code.value[i] ?? '', alt = klotze[i]; if (alt?.z === c) return; K.weg(alt?.o); klotze[i] = null; if (!c) return; const o = K.klotz(c, K.KLOTZFARBEN[i], 4.5); o.scale.z = 0.5; o.position.x = -8.2 + i * 5.45; o.rotation.z = [-0.05, 0.03, -0.04, 0.05][i]; o.visible = false; K.schatten(o); kasten.add(o); klotze[i] = { z: c, o, t: -i * verzug }; }); sperre(dabei, arbeit); };
  const nimm = (roh: string) => { const url = roh.match(/#([A-Za-z0-9]{4})\b/); code.value = url ? url[1].toUpperCase() : cleanCode(roh); zeige(); };
  code.addEventListener('input', () => { const vor = klotze.filter(Boolean).length; nimm(code.value); if (code.value.length > vor) teile.ton('toggle'); if (code.value.length === 4) dabei.focus(); });
  code.addEventListener('paste', e => { const t = e.clipboardData?.getData('text'); if (t) { e.preventDefault(); verzug = 0.2; nimm(t); verzug = 0; } });
  code.addEventListener('pointerup', () => code.setSelectionRange(4, 4)); code.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); dabei.click(); } });
  let arbeit = false;
  const dabei = teile.knopf('Dabei sein', () => { const c = cleanCode(code.value); if (c.length < 4) { z.hinweis('Der Code hat 4 Zeichen. Er liegt oben in der Lobby deiner Freunde.', true); code.focus(); return; } name.mitName(() => act.join(c)); }, { id: 'join' }), zurueck = teile.knopf('Zurück', () => z.zu(), { sound: 'back' });
  const el = h('section', 'ansicht', code, name.el, dabei, zurueck); el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Mitspielen'); K.schatten(g);
  const szene: Szene = {
    el, gruppe: g, ort: 'teppich',
    blick: hoch => hoch ? { von: [31, 75, 50], ziel: [31, 0.5, 33], fov: 40, schwenk: 0.1, hub: 2, format: 0.5 } : { von: [31, 34, 57], ziel: [31, 0.5, 33.2], fov: 29, schwenk: 0.16, hub: 3, format: 1.72 },
    lauf(dt, t) {
      for (const k of klotze) if (k) { k.t += dt; const u = Math.min(1, Math.max(0, k.t / 0.5)), f = u < 0.7 ? 1 - (u / 0.7) ** 2 : Math.sin((u - 0.7) / 0.3 * Math.PI) * 0.07; k.o.visible = u > 0; k.o.position.z = 2.6 + f * 16; }
      const n = code.value.length; marke.visible = n < 4 && (document.activeElement !== code || t % 1 < 0.6); marke.position.x = -8.2 + n * 5.45;
    },
    tasten: [taste(code, K.druck(kasten, new THREE.Object3D(), 23, 5.3, 0, 1)), taste(name.el, K.druck(brett, new THREE.Object3D(), 9.6, 2.2, 0, 0.6, 8.2, 6.8)), taste(dabei, kDabei), taste(zurueck, kZur)],
  };
  return {
    ...szene, erstes: () => (code.value.length === 4 ? (z.profil.name ? dabei : name.el) : code), profil: () => name.profil(),
    fuelle(c: string) { verzug = 0.25; nimm(c); verzug = 0; },
    arbeitet(an: boolean) { arbeit = an; sperre(dabei, an); kDabei.text(an ? 'Moment' : 'Dabei sein'); },
  };
}

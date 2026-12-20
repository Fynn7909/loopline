import * as THREE from 'three';
import { MAX_PLAYERS } from '../../../shared/race.ts';
import { taste, type Szene } from '../buehne.ts';
import { h } from '../dom.ts';
import * as K from '../kit.ts';
import { sperre } from '../teile.ts';
import { namensfeld, type Zeug } from './zeug.ts';
const { C, setz } = K;
const UNTER = 'Allein oder mit Freunden';

interface Gross extends K.Druck { unter(t: string): void }
/** Großer Knopf mit Überschrift und kurzer Erklärung, wahlweise mit Holzklötzen. `oben`: Höhe der Überschrift. */
function gross(titel: string, unter: string, w: number, hh: number, farbe: string, g: number, oben: number, kloetze = 0): Gross {
  const o = new THREE.Group(), inn = new THREE.Group(), d = 0.8; o.add(K.platte(w + 0.5, hh + 0.5, 0.25, 0.5, K.plastik(C.tinte)), inn); inn.add(K.platte(w, hh, d, 0.35, K.plastik(farbe)));
  const passt = (t: K.Text3) => { if (t.breite > w - 0.9) t.scale.setScalar((w - 0.9) / t.breite); inn.add(t); return t; };
  passt(K.text(titel, { g, d: 0.14, fase: 0.015 })).position.set(0, oben, d); let u: K.Text3 | null = null, jetzt = '';
  const schreibe = (t: string) => { if (t === jetzt) return; jetzt = t; K.weg(u); u = passt(K.text(t, { g: 0.72, d: 0.05, fase: 0 })); u.position.set(0, oben - g * 0.5 - 0.8, d); }; schreibe(unter);
  if (kloetze) K.KLOTZFARBEN.forEach((f, i) => { const k = K.klotz('', f, kloetze); k.position.set((i - 1.5) * kloetze * 1.17, oben - g * 0.5 - 1.75 - kloetze * 0.5, d + kloetze * 0.6); inn.add(k); });
  return { ...K.druck(o, inn, w, hh, 0.35, d), unter: schreibe };
}
/** Tafel mit allen Knöpfen. Quer und hochkant gibt es je eine eigene. */
interface Tafel { karte: K.Pappe; male: K.Male; auf: Gross; tasten: K.Druck[] }

/** Startseite: Der Spielkarton steht aufrecht im Kinderzimmer, davor lehnt die Tafel mit Name und Knöpfen. */
export async function bauStart(z: Zeug) {
  const { b, teile, act } = z, g = new THREE.Group(), L = new THREE.Group(); g.position.set(31, b.boden(31, 33), 33); L.rotation.x = K.FLACH; L.position.y = 0.35; g.add(L);
  const [foto, sport, muscle] = await Promise.all([K.ladeBild('ui/karton.webp'), b.auto('sport', C.rot), b.auto('muscle', '#1f6fc4')]);
  // ---------- Karton ----------
  const box = K.karton(24, 17.5, 3.4, (x, w, hh) => {
    K.strahlen(x, w, hh, w * 0.5, hh * 0.62, C.rot, '#f4612c', 24); x.save(); x.beginPath(); x.moveTo(0, hh * 0.62); x.lineTo(w, hh * 0.46); x.lineTo(w, hh); x.lineTo(0, hh); x.clip(); x.drawImage(foto, 0, hh * 0.42, w, w * 9 / 16); x.restore();
  }); L.add(box);
  const lg = K.logo(20.5); lg.position.set(-0.4, 4.6, 3.4); box.add(lg);
  for (const [a, x, y, rz, s] of [[sport, 3.6, -3.1, -0.42, 2.15], [muscle, -6.6, -2.2, -0.2, 1.75]] as const) { a.root.scale.setScalar(s); a.root.rotation.set(Math.PI / 2, 0, 0); const p = new THREE.Group(); p.position.set(x, y, 3.42); p.rotation.z = rz; p.add(a.root); box.add(p); }
  const st = new THREE.Group(), n = K.text(`1–${MAX_PLAYERS}`, { g: 1.15, d: 0.2, farbe: C.tinte }), sp = K.text('Spieler', { g: 0.5, d: 0.12, farbe: C.tinte, fase: 0.015 }); n.position.set(0, 0.35, 0.4); sp.position.set(0, -0.95, 0.4); st.add(K.platte(0, 0, 0.4, 0, K.plastik(C.gelb), K.zackenform(2.5)), n, sp); setz(st, 10.4, 0.6, 3.5, 0, 0, -0.16); box.add(st);
  // ---------- Tafel ----------
  const tafeln: { quer?: Tafel; hoch?: Tafel } = {}; let arbeit = false;
  const name = namensfeld(z, () => { for (const t of Object.values(tafeln)) t.karte.male(t.male); });
  const bauTafel = (hoch: boolean): Tafel => {
    const [w, hh, nw] = hoch ? [14.5, 19.4, 12.5] : [31.6, 10.4, 12.7], nx = 1, ny = 0.8;
    const male: K.Male = x => { x.fillStyle = C.gelb; x.fillRect(0, 0, w, hh); x.fillStyle = C.creme; x.beginPath(); x.roundRect(nx, ny + 0.75, nw, 2, 0.3); x.fill(); K.schrift(x, 'Dein Name', nx, ny + 0.2, 0.68, 'Rubik'); name.male(x, nx + 0.4, ny + 1.65, 1.45, nw - 0.8); };
    const karte = K.pappe(w, hh, 0.5, 0.4, '#e0a400', male); L.add(karte); const hin = <T extends K.Druck>(d: T, x: number, y: number): T => { d.o.position.set(x, y, 0.5); karte.add(d.o); return d; };
    const feld = K.druck(karte, new THREE.Object3D(), nw, 2.4, 0, 0.5, nx + nw / 2 - w / 2, hh / 2 - ny - 1.6), weiss = { schrift: C.tinte }, frei = UNTER, code = 'Code eingeben';
    const auf = hoch ? hin(gross('Neues Rennen', frei, 12.4, 4.2, C.rot, 1.35, 0.7), 0, 2.9) : hin(gross('Neues Rennen', frei, 12.2, 4.6, C.rot, 1.4, 0.7), -8.45, -2.1);
    const mit = hoch ? hin(gross('Mitspielen', code, 12.4, 5.6, C.blau, 1.25, 1.6, 1.6), 0, -2.8) : hin(gross('Mitspielen', code, 9, 8.4, C.blau, 1.35, 2, 1.75), 3, -0.2);
    const gar = hoch ? hin(K.knopf('Garage', 6, 2, C.weiss, { g: 0.85, ...weiss }), -3.2, -7.9) : hin(K.knopf('Garage', 6.6, 3.8, C.weiss, { g: 1.05, ...weiss }), 11.5, 2.1), ein = hoch ? hin(K.knopf('Einstellungen', 6, 2, C.weiss, { g: 0.72, ...weiss }), 3.2, -7.9) : hin(K.knopf('Einstellungen', 6.6, 3.8, C.weiss, { g: 0.85, ...weiss }), 11.5, -2.5);
    K.schatten(karte); return { karte, male, auf, tasten: [feld, auf, mit, gar, ein] };
  };
  const zustand = () => { for (const t of Object.values(tafeln)) t.auf.unter(arbeit ? 'Moment noch' : UNTER); };

  const auf = teile.knopf('Neues Rennen: mit Freunden oder allein gegen Bots', () => name.mitName(() => act.create()), { id: 'create' }), mit = teile.knopf('Mitspielen: mit Code beitreten', () => z.oeffne('mitspielen'), { id: 'mitspielen' });
  const gar = teile.knopf('Garage', () => z.oeffne('garage')), ein = teile.knopf('Einstellungen', () => z.oeffne('einstellungen'));
  const el = h('section', 'ansicht', name.el, auf, mit, gar, ein); el.setAttribute('aria-label', 'Startseite'); K.schatten(g);
  const anfang = innerWidth / innerHeight < 0.95, erste = (tafeln[anfang ? 'hoch' : 'quer'] = bauTafel(anfang)), tasten = [name.el, auf, mit, gar, ein].map((e, i) => taste(e, erste.tasten[i]));
  const szene: Szene = {
    el, gruppe: g, ort: 'teppich', tasten,
    blick: hoch => hoch ? { von: [31, 38.8, 62.1], ziel: [31, 0.5, 30], fov: 43, schwenk: 0.08, hub: 2, format: 0.47 } : { von: [30, 25, 70], ziel: [30, 5.6, 34], fov: 40, schwenk: 0.1, hub: 2, format: 1.72 },
    lage(hoch) {
      const t = (tafeln[hoch ? 'hoch' : 'quer'] ??= bauTafel(hoch)); for (const x of Object.values(tafeln)) x.karte.visible = x === t; tasten.forEach((x, i) => { x.d = t.tasten[i]; }); zustand();
      if (hoch) { setz(t.karte, 0, -6.6, 5, 0.5); setz(box, 0, 9.3, 6.6, 1, 0, 0.02); box.scale.setScalar(0.64); }
      else { setz(t.karte, -1, -8.6, 4, 0.85); setz(box, -1, 4.5, 9.4, 1.42, 0, 0.02); box.scale.setScalar(1); }
    },
  };
  return { ...szene, profil: () => name.profil(), arbeitet(an: boolean) { sperre(auf, an); arbeit = an; zustand(); } };
}

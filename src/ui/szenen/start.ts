import * as THREE from 'three';
import { MAX_PLAYERS } from '../../../shared/race.ts';
import { taste, type Szene } from '../buehne.ts';
import { h } from '../dom.ts';
import * as K from '../kit.ts';
import { sperre } from '../teile.ts';
import { namensfeld, type Zeug } from './zeug.ts';
const { C, setz } = K;

/** Startseite: Der Spielkarton liegt auf dem Teppich, daneben die Karte mit Name und Knöpfen. */
export async function bauStart(z: Zeug) {
  const { b, teile, act } = z, g = new THREE.Group(), L = new THREE.Group(); g.position.set(31, b.boden(31, 33), 33); L.rotation.x = K.FLACH; L.position.y = 0.35; g.add(L);
  const [foto, sport, muscle, formel] = await Promise.all([K.ladeBild('ui/karton.webp'), b.auto('sport', C.rot), b.auto('muscle', '#1f6fc4'), b.auto('formel', C.gelb)]);
  // ---------- Karton ----------
  const box = K.karton(24, 17.5, 3.4, (x, w, h) => {
    K.strahlen(x, w, h, w * 0.5, h * 0.62, C.rot, '#f4612c', 24); x.save(); x.beginPath(); x.moveTo(0, h * 0.62); x.lineTo(w, h * 0.46); x.lineTo(w, h); x.lineTo(0, h); x.clip(); x.drawImage(foto, 0, h * 0.42, w, w * 9 / 16); x.restore();
    x.fillStyle = C.tinte; x.fillRect(0.9, h - 1.9, 9.6, 1.1); K.schrift(x, '4 Autos, 3 Strecken und 1 Teppich', 1.3, h - 1.33, 0.52, 'Rubik', C.weiss);
  }); L.add(box);
  const lg = K.logo(20.5); lg.position.set(-0.4, 4.6, 3.4); box.add(lg);
  for (const [a, x, y, rz, s] of [[sport, 3.6, -3.1, -0.42, 2.15], [muscle, -6.6, -2.2, -0.2, 1.75]] as const) { a.root.scale.setScalar(s); a.root.rotation.set(Math.PI / 2, 0, 0); const p = new THREE.Group(); p.position.set(x, y, 3.42); p.rotation.z = rz; p.add(a.root); box.add(p); }
  const st = new THREE.Group(), n = K.text(`2–${MAX_PLAYERS}`, { g: 1.15, d: 0.2, farbe: C.tinte }), sp = K.text('Spieler', { g: 0.5, d: 0.12, farbe: C.tinte, fase: 0.015 }); n.position.set(0, 0.35, 0.4); sp.position.set(0, -0.95, 0.4); st.add(K.platte(0, 0, 0.4, 0, K.plastik(C.gelb), K.zackenform(2.5)), n, sp); setz(st, 10.4, 0.6, 3.5, 0, 0, -0.16); box.add(st);
  // ---------- Karte ----------
  const male: K.Male = (x, w) => { x.fillStyle = C.gelb; x.fillRect(0, 0, w, 20); K.schrift(x, 'Dieses Spiel gehört', 1, 1.25, 0.62, 'Rubik'); name.male(x, 1, 2.75, 1.9, w - 2); x.fillStyle = '#c98a00'; x.fillRect(0.7, 7.55, w - 1.4, 4.2); K.schrift(x, 'Mitspielen', 1.1, 8.3, 0.75); };
  const name = namensfeld(z, () => karte.male(male)), karte = K.pappe(10.4, 17, 0.5, 0.25, '#e0a400', male); L.add(karte);
  const hin = <T extends K.Druck>(d: T, x: number, y: number): T => { d.o.position.set(x, y, 0.5); karte.add(d.o); return d; };
  const kAuf = hin(K.knopf('Aufbauen', 8.6, 2.5, C.rot, { g: 1 }), 0, 2.7), kGar = hin(K.knopf('Garage', 8.6, 2.1, C.blau, { g: 0.85 }), 0, -4.75), kEin = hin(K.knopf('Einstellungen', 8.6, 1.5, C.weiss, { g: 0.6, schrift: C.tinte }), 0, -7);
  const fach = new THREE.Group(); K.KLOTZFARBEN.forEach((f, i) => { const k = K.klotz('', f, 1.7); k.position.set(-3.1 + i * 2.06, -0.5, 0.9); k.scale.setScalar(0.92); fach.add(k); }); const kMit = hin(K.druck(new THREE.Group(), fach, 9, 4.2, 0.25, 0.2, 0, 0.5), 0, -1.75); kMit.o.add(fach);
  const schatt = new THREE.Group(); formel.root.scale.setScalar(1.25); schatt.add(formel.root); g.add(schatt);

  const auf = teile.knopf('Aufbauen: eigenen Raum erstellen', () => name.mitName(() => act.create()), { id: 'create' }), mit = teile.knopf('Mitspielen: mit Code beitreten', () => z.oeffne('mitspielen'), { id: 'mitspielen' });
  const gar = teile.knopf('Garage', () => z.oeffne('garage')), ein = teile.knopf('Einstellungen', () => z.oeffne('einstellungen'));
  const el = h('section', 'ansicht', name.el, auf, mit, gar, ein); el.setAttribute('aria-label', 'Startseite'); K.schatten(g);
  const szene: Szene = {
    el, gruppe: g, ort: 'teppich',
    blick: hoch => hoch ? { von: [31, 55, 49], ziel: [31, 0.5, 34.4], fov: 42, schwenk: 0.1, hub: 2, format: 0.5 } : { von: [29, 35, 59], ziel: [28.9, 0.5, 33.2], fov: 32, schwenk: 0.16, hub: 3, format: 1.72 },
    lage(hoch) { if (hoch) { setz(box, 0, 10.2, 0, 0, 0, 0.03); box.scale.setScalar(0.72); setz(karte, 0, -8.6, 0.1, 0, 0, -0.02); karte.scale.setScalar(1.42); setz(schatt, 7.6, 0.55, -1.6, 0, 0.5); } else { setz(box, -7.4, 0.2, 0, 0, 0, 0.045); box.scale.setScalar(1); setz(karte, 11.4, 0.1, 0.1, 0, 0, -0.05); karte.scale.setScalar(1); setz(schatt, 5.8, 0.55, 8.6, 0, 0.5); } },
    tasten: [taste(name.el, K.druck(karte, new THREE.Object3D(), 8.8, 2.5, 0, 0.5, 0, 5.7)), taste(auf, kAuf), taste(mit, kMit), taste(gar, kGar), taste(ein, kEin)],
  };
  return { ...szene, profil: () => name.profil(), arbeitet(an: boolean) { sperre(auf, an); kAuf.text(an ? 'Moment' : 'Aufbauen'); } };
}

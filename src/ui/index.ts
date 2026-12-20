import type { RoomInfo } from '../../shared/protocol.ts';
import type { Screen, Ui, UiActions, UiSound } from '../contracts.ts';
import type { View } from '../render/view.ts';
import type { Saved } from '../store.ts';
import { Buehne, type Szene } from './buehne.ts';
import { h, icon, setze, sichtbar } from './dom.ts';
import { Ebenen } from './fokus.ts';
import { FLACH, laden } from './kit.ts';
import { bauRennen } from './rennen.ts';
import { bauEinstellungen } from './szenen/einstellungen.ts';
import { bauGarage } from './szenen/garage.ts';
import { bauLobby } from './szenen/lobby.ts';
import { adressCode, bauMitspielen } from './szenen/mitspielen.ts';
import { bauPodium } from './szenen/podium.ts';
import { bauStart } from './szenen/start.ts';
import type { Zeug } from './szenen/zeug.ts';
import { Teile } from './teile.ts';
import { bauTouch } from './touch.ts';
import './stil.css';

/**
 * Komplette Oberfläche. Alles Sichtbare sind 3D-Teile: Menüs stehen im Kinderzimmer (szenen/), die Rennanzeige liegt als eigene
 * Szene über dem Bild (rennen.ts). Im Dokument liegen darüber nur durchsichtige echte Knöpfe und Textfelder (buehne.ts).
 * Braucht beim Bauen das geladene Kinderzimmer. Kennt weder Netz noch Physik, siehe „Oberfläche“ in contracts.ts.
 */
export async function createUi(root: HTMLElement, act: UiActions, saved: Saved, view: View): Promise<Ui> {
  const html = document.documentElement, ebenen = new Ebenen(), teile = new Teile((s: UiSound) => act.sound(s)), b = new Buehne(view);
  let screen: Screen | null = null, raum: RoomInfo | null = null, netzstand: 'online' | 'reconnecting' | 'lost' = 'online', toastUhr = 0, gedreht = false, drehUhr = 0;
  await laden();
  const offen = { mitspielen: () => ebenen.oeffne(mitspielen.el, () => {}, mitspielen.erstes()), garage: () => { garage.vorbereiten(); ebenen.oeffne(garage.el, () => {}, garage.erstes()); }, einstellungen: () => { einstellungen.vorbereiten(); ebenen.oeffne(einstellungen.el, () => {}, einstellungen.erstes()); } };
  const z: Zeug = {
    b, act, teile, profil: { name: saved.name, car: saved.car, color: saved.color, deko: saved.deko },
    aendere(p) { Object.assign(z.profil, p); act.profile(p); zeigeProfil(); },
    oeffne: was => offen[was](), zu: () => { ebenen.schliesse(); }, hinweis: (t, schlecht) => zeigeToast(t, 4600, schlecht),
  };
  const [start, garage, lobby, einstellungen] = await Promise.all([bauStart(z), bauGarage(z), bauLobby(z), bauEinstellungen(z, saved.settings)]);
  const touch = bauTouch(act, () => ui.toggleMenu()), mitspielen = bauMitspielen(z), podium = bauPodium(z), rennen = bauRennen(z, () => { ebenen.schliesse(); }, () => z.oeffne('einstellungen'), touch.item);
  const szenen: Szene[] = [start, mitspielen, lobby, garage, einstellungen, podium]; for (const s of szenen) b.dazu(s); rennen.qualitaet(view.quality);

  // ---------- über allem ----------
  const toast = h('div', 'zettel toast'); toast.setAttribute('role', 'alert'); const trennung = h('div', 'zettel trennung', 'Verbinde neu …'); trennung.setAttribute('role', 'status');
  const hochkant = h('button', 'zettel hochkant', 'Dreh dein Handy quer, dann siehst du mehr.'); hochkant.type = 'button'; hochkant.addEventListener('click', () => hochkant.classList.remove('an'));
  // Oben links in jedem Untermenü: schließt die oberste Ebene, ohne offene Ebene geht es ins Hauptmenü.
  const zurueckText = h('span'), zurueck = h('button', 'rundknopf zurueck', icon('links'), zurueckText); zurueck.type = 'button'; zurueck.hidden = true;
  zurueck.addEventListener('click', () => { act.sound('back'); if (!ebenen.schliesse()) act.leave(); });
  const intro = h('section', 'ansicht'); intro.setAttribute('aria-label', 'Streckenvorstellung');
  root.append(zurueck, start.el, lobby.el, intro, rennen.el, podium.el, touch.el, rennen.pauseEl, mitspielen.el, garage.el, einstellungen.el, hochkant, trennung, toast); for (const e of root.querySelectorAll<HTMLElement>('.ansicht')) sichtbar(e, false); touch.el.inert = true;
  const zeigeProfil = () => { start.profil(); mitspielen.profil(); garage.profil(); };
  const zeigeToast = (t: string, ms = 3400, schlecht = false) => { toast.textContent = t; toast.classList.toggle('schlecht', schlecht); toast.classList.remove('an'); void toast.offsetWidth; toast.classList.add('an'); clearTimeout(toastUhr); toastUhr = window.setTimeout(() => toast.classList.remove('an'), ms); };
  const geraet = (an: boolean) => { if (html.classList.contains('touch') !== an) html.classList.toggle('touch', an); };
  geraet(matchMedia('(pointer: coarse)').matches); addEventListener('pointerdown', e => { geraet(e.pointerType !== 'mouse'); html.classList.remove('mit-pad'); }, true); addEventListener('keydown', e => { if (!(e.target instanceof HTMLInputElement)) geraet(false); }, true);

  // ---------- Welche Szene gehört zur obersten Ebene? ----------
  const buch = einstellungen.buch, buchOrt = { p: buch.position.clone(), g: einstellungen.gruppe };
  ebenen.wechsel = oben => {
    const imRennen = screen === 'race' || screen === 'intro'; root.classList.toggle('menue-offen', ebenen.offen); rennen.pause(imRennen && oben === rennen.pauseEl);
    zurueck.hidden = imRennen || !oben || oben === start.el; setze(zurueckText, ebenen.offen ? 'Zurück' : 'Hauptmenü');
    // Im Rennen liegt die Spielanleitung vor der Kamera statt auf dem Teppich.
    const imBild = imRennen && oben === einstellungen.el; if (imBild !== (buch.parent === rennen.halter)) { if (imBild) { rennen.halter.add(buch); buch.position.set(0, 0, 0); buch.rotation.x = 0; einstellungen.lage!(b.hochkant); } else { buchOrt.g.add(buch); buch.position.copy(buchOrt.p); buch.rotation.x = FLACH; } } rennen.buch(imBild ? einstellungen.tasten : null); if (imBild) rennen.pause(false);
    if (imRennen) { b.gehe(null); return; } b.gehe(szenen.find(s => s.el === oben) ?? null, !b.jetzt);
  };
  ebenen.zurueck = () => { if (screen === 'lobby') lobby.el.querySelector<HTMLElement>('#leave')?.focus(); };
  const einladung = () => { const c = adressCode(); if (c && screen === 'menu') { mitspielen.fuelle(c); offen.mitspielen(); } }; addEventListener('hashchange', einladung);

  const ui: Ui = {
    show(s) {
      const vorher = screen; screen = s; ebenen.imRennen = s === 'race' || s === 'intro'; root.dataset.ansicht = s; if (vorher === 'menu' && s === 'lobby') toast.classList.remove('an'); if (vorher !== s && !(vorher === 'intro' && s === 'race' && ebenen.offen)) ebenen.alleZu();
      touch.loslassen(); touch.el.inert = s !== 'race'; if (vorher !== s || s === 'intro') { const offenePause = ebenen.offen; rennen.zeige(s === 'race' ? 'rennen' : s === 'intro' ? 'intro' : 'aus'); if (offenePause) rennen.pause(true); } if (s !== 'race') rennen.lichter(-1);
      if (s === 'race' && !gedreht && html.classList.contains('touch') && innerHeight > innerWidth) { gedreht = true; hochkant.classList.add('an'); clearTimeout(drehUhr); drehUhr = window.setTimeout(() => hochkant.classList.remove('an'), 6000); } if (s !== 'race') hochkant.classList.remove('an');
      ebenen.setzeAnsicht({ menu: start.el, lobby: lobby.el, intro, race: rennen.el, results: podium.el }[s]); if (s === 'menu') { raum = null; einladung(); }
    },
    busy(an) { start.arbeitet(an); mitspielen.arbeitet(an); }, error: t => zeigeToast(t, 5200, true), toast: t => zeigeToast(t),
    connection(s) { if (s === 'online' && netzstand === 'reconnecting') zeigeToast('Du bist wieder verbunden.'); netzstand = s; trennung.classList.toggle('an', s === 'reconnecting'); },
    room(r, you) {
      // Jemand kommt dazu oder geht: kurz hörbar, aber nicht beim eigenen Eintritt.
      if (raum && raum.code === r.code && screen === 'lobby') { const n = r.players.length - raum.players.length; if (n > 0) act.sound('join'); else if (n < 0) act.sound('leave'); }
      raum = r; lobby.raum(r, you); podium.raum(r, you); rennen.fahrer(r.players, you);
      const ich = r.players.find(p => p.slot === you); if (ich && b.jetzt !== garage && (ich.car !== z.profil.car || ich.color !== z.profil.color)) { z.profil.car = ich.car; z.profil.color = ich.color; zeigeProfil(); }
    },
    intro: (t, n, sp) => rennen.vorstellen(t, [raum?.cup && `Grand Prix ${raum.cup.runde} von ${raum.cup.von}`, raum?.modus === 'chaos' && 'Chaos mit Items', `${n} Runden`].filter(Boolean).join(', '), sp), lights: n => rennen.lichter(n), map: t => rennen.karte(t), hud: d => rennen.hud(d),
    results: rows => podium.zeige(rows), stand(s, neu) { garage.stand(s); lobby.stand(s); podium.neu(neu); }, banner: (t, ton = 'plain') => rennen.melde(t, ton), finish: (p, t) => rennen.ziel(p, t),
    get menuOpen() { return ebenen.offen; }, quality(q) { einstellungen.grafik(q); rennen.qualitaet(q); },
    toggleMenu() { if (ebenen.offen) { ebenen.alleZu(); return; } if (screen !== 'race' && screen !== 'intro') return; touch.loslassen(); act.sound('tap'); ebenen.oeffne(rennen.pauseEl, () => {}); },
    frame(dt) { const p = b.bild(dt); rennen.bild(dt); return p; }, overlay: () => rennen.male(),
    cover(an) { document.querySelector('#lade')?.classList.toggle('weg', !an); },
  };
  return ui;
}

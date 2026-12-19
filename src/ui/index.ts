import type { CarId, RoomInfo } from '../../shared/protocol.ts';
import type { Screen, Ui, UiActions, UiSound } from '../contracts.ts';
import type { Saved } from '../store.ts';
import { bauAnzeige } from './anzeige.ts';
import { h, icon, setze, sichtbar } from './dom.ts';
import { bauEinstellungen } from './einstellungen.ts';
import { bauErgebnis } from './ergebnis.ts';
import { Ebenen } from './fokus.ts';
import { bauGarage } from './garage.ts';
import { bauLobby } from './lobby.ts';
import { bauMenue } from './menue.ts';
import { Teile } from './teile.ts';
import { bauTouch } from './touch.ts';
import './stil/grund.css';
import './stil/menue.css';
import './stil/rennen.css';

export interface Profil { name: string; car: CarId; color: string }
/** Was alle Ansichten gemeinsam haben. */
export interface Kontext {
  act: UiActions; teile: Teile; profil: Profil;
  aendere(p: Partial<Profil>): void; garage(): void; einstellungen(): void; hinweis(t: string): void;
}

/** Komplette Oberfläche. Kennt weder Netz noch Physik, siehe Abschnitt „Oberfläche“ in contracts.ts. */
export function createUi(root: HTMLElement, act: UiActions, saved: Saved): Ui {
  const html = document.documentElement, ebenen = new Ebenen(), teile = new Teile((s: UiSound) => act.sound(s));
  let screen: Screen | null = null, raum: RoomInfo | null = null, du = -1, netzstand: 'online' | 'reconnecting' | 'lost' = 'online', toastUhr = 0, wegUhr = 0, drehUhr = 0, gedreht = false;
  const k: Kontext = {
    act, teile, profil: { name: saved.name, car: saved.car, color: saved.color },
    aendere(p) { Object.assign(k.profil, p); act.profile(p); zeigeProfil(); },
    garage() { act.garage(true); garage.zeige(); root.classList.add('in-garage'); ebenen.oeffne(garage.el, () => { root.classList.remove('in-garage'); act.garage(false); }, garage.erstes()); },
    einstellungen() { einstellungen.vorbereiten(screen === 'race'); ebenen.oeffne(einstellungen.el, () => {}); },
    hinweis: t => zeigeToast(t, 5200),
  };
  const zu = () => { ebenen.schliesse(); };
  const menue = bauMenue(k), lobby = bauLobby(k), garage = bauGarage(k, zu), einstellungen = bauEinstellungen(k, saved.settings, zu), anzeige = bauAnzeige(), ergebnis = bauErgebnis(k), touch = bauTouch(act, () => ui.toggleMenu());

  // ---------- Esc-Menü im Rennen ----------
  const weiter = teile.haupt('Weiterfahren', zu, { id: 'resume', sound: 'back' });
  const raus = teile.knopf('Rennen verlassen', () => { if (!raus.classList.contains('sicher')) { raus.classList.add('sicher'); setze(raus.querySelector('.kt')!, 'Wirklich verlassen?'); wegUhr = window.setTimeout(harmlos, 4000); return; } harmlos(); ebenen.alleZu(); act.leave(); }, { id: 'leave', cls: 'neben', icon: 'raus', sound: 'back' });
  const harmlos = () => { clearTimeout(wegUhr); raus.classList.remove('sicher'); setze(raus.querySelector('.kt')!, 'Rennen verlassen'); };
  const pause = h('section', 'ansicht pause', h('div', 'feld', h('header', '', h('h2', '', 'Menü'), h('p', '', 'Das Rennen läuft weiter.')), weiter, teile.knopf('Einstellungen', () => k.einstellungen(), { cls: 'neben', icon: 'regler' }), raus)); pause.setAttribute('role', 'dialog'); pause.setAttribute('aria-label', 'Menü im Rennen');

  // ---------- über allem ----------
  const toast = h('div', 'toast'); toast.setAttribute('role', 'status');
  const trennung = h('div', 'trennung', h('i', 'kringel'), h('span', '', 'Verbinde neu …')); trennung.setAttribute('role', 'status');
  const hochkant = h('div', 'hochkant', icon('drehen'), h('span', '', 'Quer siehst du mehr von der Strecke.')), hochWeg = teile.knopf('', () => hochkant.classList.remove('zeig'), { icon: 'zu', label: 'Hinweis schließen', cls: 'rund' }); hochkant.append(hochWeg);
  root.append(h('div', 'schleier'), menue.el, lobby.el, anzeige.intro, anzeige.el, ergebnis.el, touch.el, anzeige.ampel, anzeige.band, anzeige.netz, hochkant, pause, garage.el, einstellungen.el, trennung, toast);
  for (const e of [lobby.el, anzeige.intro, anzeige.el, ergebnis.el, pause, garage.el, einstellungen.el]) sichtbar(e, false);
  // Bis die erste Strecke geladen ist, steht nur die Wortmarke da.
  root.classList.add('laden'); menue.el.classList.add('an'); menue.el.inert = true; touch.el.inert = true;

  const zeigeProfil = () => { menue.profil(); garage.zeige(); };
  const zeigeToast = (t: string, ms = 3400) => { setze(toast, t); toast.classList.add('an'); clearTimeout(toastUhr); toastUhr = window.setTimeout(() => toast.classList.remove('an'), ms); };
  const geraet = (an: boolean) => { if (html.classList.contains('touch') !== an) html.classList.toggle('touch', an); };
  geraet(matchMedia('(pointer: coarse)').matches);
  addEventListener('pointerdown', e => geraet(e.pointerType !== 'mouse'), true); addEventListener('keydown', e => { if (!(e.target instanceof HTMLInputElement)) geraet(false); }, true);
  ebenen.zurueck = () => { if (screen === 'lobby') lobby.el.querySelector<HTMLElement>('#leave')?.focus(); };

  const ui: Ui = {
    show(s) {
      const vorher = screen; screen = s; ebenen.imRennen = s === 'race' || s === 'intro'; root.dataset.ansicht = s; root.classList.remove('laden');
      if (vorher !== s) { harmlos(); ebenen.alleZu(); lobby.schliessen(); }
      touch.loslassen(); touch.el.inert = s !== 'race';
      if (s !== 'race') { anzeige.lichter(-1); anzeige.band.classList.remove('an'); anzeige.netz.classList.remove('an'); }
      if (s === 'race') { anzeige.neu(); if (!gedreht) { gedreht = true; hochkant.classList.add('zeig'); clearTimeout(drehUhr); drehUhr = window.setTimeout(() => hochkant.classList.remove('zeig'), 8000); } } if (s === 'menu') { menue.zeigen(); raum = null; }
      ebenen.setzeAnsicht({ menu: menue.el, lobby: lobby.el, intro: anzeige.intro, race: anzeige.el, results: ergebnis.el }[s]);
    },
    busy: an => menue.arbeitet(an), error: t => menue.melde(t), toast: t => zeigeToast(t),
    connection(s) { if (s === 'online' && netzstand === 'reconnecting') zeigeToast('Du bist wieder verbunden.'); netzstand = s; trennung.classList.toggle('an', s === 'reconnecting'); },
    room(r, you) {
      // Jemand kommt dazu oder geht: kurz hörbar, aber nicht beim eigenen Eintritt.
      if (raum && raum.code === r.code && screen === 'lobby') { const n = r.players.length - raum.players.length; if (n > 0) act.sound('join'); else if (n < 0) act.sound('leave'); }
      raum = r; du = you; lobby.raum(r, you); ergebnis.raum(r, you);
      const ich = r.players.find(p => p.slot === du); if (ich && !root.classList.contains('in-garage') && (ich.car !== k.profil.car || ich.color !== k.profil.color)) { k.profil.car = ich.car; k.profil.color = ich.color; zeigeProfil(); }
    },
    profile(p) { Object.assign(k.profil, p); zeigeProfil(); },
    intro: (t, n, sp) => anzeige.vorstellen(t, n, sp), lights: n => anzeige.lichter(n), map: t => anzeige.karte(t), hud: d => anzeige.hud(d),
    results: rows => ergebnis.zeige(rows), banner: (t, ton = 'plain') => anzeige.melde(t, ton),
    get menuOpen() { return ebenen.offen; }, quality: q => einstellungen.grafik(q),
    toggleMenu() { if (ebenen.offen) { ebenen.alleZu(); return; } if (screen !== 'race' && screen !== 'intro') return; harmlos(); touch.loslassen(); act.sound('tap'); ebenen.oeffne(pause, harmlos); },
  };
  return ui;
}

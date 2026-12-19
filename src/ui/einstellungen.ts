import { QUALITIES, type Quality, type Settings } from '../contracts.ts';
import { h } from './dom.ts';
import type { Kontext } from './index.ts';
const GRAFIK: Record<Quality, string> = { niedrig: 'Niedrig', mittel: 'Mittel', hoch: 'Hoch', ultra: 'Ultra' };
type Geraet = 'tasten' | 'pad' | 'touch';
/** [Text auf der Taste …, Bedeutung]. Einträge mit „/“ werden als einzelne Tasten gezeichnet. */
const STEUERUNG: Record<Geraet, [string[], string][]> = {
  tasten: [[['W', '↑'], 'Gas'], [['S', '↓'], 'Bremse'], [['A', 'D', '←', '→'], 'Spur wechseln'], [['C'], 'Kamera wechseln'], [['Maus'], 'Umsehen'], [['Esc'], 'Menü']],
  pad: [[['RT'], 'Gas'], [['LT'], 'Bremse'], [['Linker Stick', 'Steuerkreuz'], 'Spur wechseln'], [['Y'], 'Kamera wechseln'], [['Rechter Stick'], 'Umsehen'], [['Start'], 'Menü']],
  touch: [[['Großer Knopf rechts'], 'Gas'], [['Knopf daneben'], 'Bremse'], [['Pfeile', 'Wischen links'], 'Spur wechseln'], [['Ziehen auf freier Fläche'], 'Umsehen']],
};
export function bauEinstellungen(k: Kontext, start: Settings, schliessen: () => void) {
  const { teile, act } = k, s = { ...start };
  let uhr = 0;
  const sende = () => act.settings({ ...s }), bald = () => { if (!uhr) uhr = window.setTimeout(() => { uhr = 0; sende(); }, 60); };
  const prozent = (x: number) => `${Math.round(x * 100)} %`;
  const grafik = teile.wahl<Quality>('Grafik', QUALITIES.map(q => ({ w: q, t: GRAFIK[q] })), s.quality, q => { s.quality = q; sende(); });
  const regler = [
    teile.regler('Musik', 0, 1, 0.05, s.music, prozent, x => { s.music = x; bald(); }),
    teile.regler('Effekte', 0, 1, 0.05, s.effects, prozent, x => { s.effects = x; bald(); }, () => teile.ton('tap')),
    teile.regler('Kamerawackeln', 0, 1, 0.05, s.shake, x => (x === 0 ? 'Aus' : prozent(x)), x => { s.shake = x; bald(); }),
    teile.regler('Maus-Empfindlichkeit', 0.2, 3, 0.1, s.sensitivity, x => `${x.toFixed(1).replace('.', ',')}×`, x => { s.sensitivity = x; bald(); }),
  ];
  const liste = h('dl', 'steuerung');
  const zeigeSteuerung = (g: Geraet) => liste.replaceChildren(...STEUERUNG[g].map(([t, b]) => h('div', '', h('dt', '', ...t.map(x => h('kbd', '', x))), h('dd', '', b))));
  const geraet = teile.wahl<Geraet>('Steuerung', [{ w: 'tasten', t: 'Tastatur' }, { w: 'pad', t: 'Controller' }, { w: 'touch', t: 'Touch' }], 'tasten', zeigeSteuerung);
  const rennhinweis = h('p', 'rennhinweis', 'Das Rennen läuft weiter.');
  const feld = h('div', 'feld', h('header', '', h('h2', '', 'Einstellungen'), rennhinweis, teile.knopf('', schliessen, { icon: 'zu', label: 'Schließen', cls: 'rund', sound: 'back' })),
    h('div', 'rollt zwei', h('div', 'block', h('h3', '', 'Grafik'), grafik.el, h('p', 'klein', 'Beim Wechsel lädt die Szene kurz neu.'), ...regler.map(r => r.el)), h('div', 'block', h('h3', '', 'Steuerung'), geraet.el, liste)));
  const el = h('section', 'ansicht einstellungen', feld); el.setAttribute('aria-label', 'Einstellungen'); el.setAttribute('role', 'dialog');
  return { el, grafik(q: Quality): void { s.quality = q; grafik.setze(q); }, vorbereiten(imRennen: boolean): void { el.classList.toggle('rennen', imRennen); const g: Geraet = document.documentElement.classList.contains('touch') ? 'touch' : navigator.getGamepads?.().some(p => p?.connected) ? 'pad' : 'tasten'; geraet.setze(g); zeigeSteuerung(g); } };
}

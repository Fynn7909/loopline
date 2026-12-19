import { CAR_IDS, cleanColor } from '../../shared/protocol.ts';
import { AUTO_NAMEN, autoBild } from './autos.ts';
import { h, icon, setze } from './dom.ts';
import type { Kontext } from './index.ts';
const FARBEN: [string, string][] = [['#c8372d', 'Rot'], ['#e0662b', 'Orange'], ['#e0a526', 'Gelb'], ['#3a9a62', 'Grün'], ['#1f9aa8', 'Petrol'], ['#2f6fd0', 'Blau'], ['#1d3461', 'Nachtblau'], ['#6b4bb3', 'Violett'], ['#c9547f', 'Himbeere'], ['#e8e6e0', 'Weiß'], ['#8f969e', 'Silber'], ['#1b1d20', 'Schwarz']];
/** Garage: Das Auto steht scharf in der Szene, hier ist nur das Bedienfeld daneben. */
export function bauGarage(k: Kontext, schliessen: () => void) {
  const { teile, profil } = k;
  const autos = CAR_IDS.map(id => { const b = h('button', 'autowahl'), bild = autoBild(); b.type = 'button'; b.setAttribute('role', 'radio'); b.append(bild.el, h('span', '', AUTO_NAMEN[id])); b.addEventListener('click', () => { if (profil.car === id) return; teile.ton('toggle'); k.aendere({ car: id }); }); return { id, b, bild }; });
  const autoreihe = h('div', 'autos', ...autos.map(a => a.b)); autoreihe.setAttribute('role', 'radiogroup'); autoreihe.setAttribute('aria-label', 'Auto');
  const tupfer = FARBEN.map(([f, n]) => { const b = h('button', 'tupfer', icon('haken')); b.type = 'button'; b.style.setProperty('--f', f); b.setAttribute('role', 'radio'); b.setAttribute('aria-label', n); b.title = n; b.classList.toggle('hell', hell(f)); b.addEventListener('click', () => { if (profil.color === f) return; teile.ton('toggle'); farbe(f); }); return { f, b }; });
  const frei = h('input'); frei.type = 'color'; frei.setAttribute('aria-label', 'Eigene Farbe'); const freiText = h('span', '', 'Eigene Farbe'), freiFeld = h('label', 'frei', frei, h('i'), freiText);
  const palette = h('div', 'palette', ...tupfer.map(t => t.b)); palette.setAttribute('role', 'radiogroup'); palette.setAttribute('aria-label', 'Farbe');
  // Der Farbwähler meldet jede kleine Bewegung. Höchstens acht Änderungen pro Sekunde weitergeben, die letzte immer.
  let uhr = 0, wartet = '';
  const farbe = (f: string) => { clearTimeout(uhr); uhr = 0; wartet = ''; k.aendere({ color: cleanColor(f) }); };
  frei.addEventListener('input', () => { if (uhr) { wartet = frei.value; return; } farbe(frei.value); uhr = window.setTimeout(() => { uhr = 0; if (wartet) farbe(wartet); }, 125); });
  frei.addEventListener('change', () => farbe(frei.value));
  const fertig = teile.haupt('Fertig', schliessen, { icon: 'haken', sound: 'back' }), titel = h('h2', '', 'Garage');
  const feld = h('div', 'feld', h('header', '', titel, h('p', '', 'Alle Autos fahren gleich schnell.')), h('div', 'rollt', autoreihe, palette, freiFeld), fertig);
  const el = h('section', 'ansicht garage', h('p', 'drehhinweis', icon('drehen'), 'Ziehen dreht das Auto'), feld); el.setAttribute('aria-label', 'Garage'); el.setAttribute('role', 'dialog');
  function zeige(): void {
    for (const a of autos) { a.b.setAttribute('aria-checked', String(a.id === profil.car)); a.bild.zeige(a.id, profil.color); }
    let eigen = true; for (const t of tupfer) { const an = t.f === profil.color; if (an) eigen = false; t.b.setAttribute('aria-checked', String(an)); }
    freiFeld.classList.toggle('gewaehlt', eigen); freiFeld.style.setProperty('--f', profil.color); if (document.activeElement !== frei) frei.value = profil.color; setze(freiText, 'Eigene Farbe');
  }
  return { el, zeige, erstes: () => autos.find(a => a.id === profil.car)!.b };
}
const hell = (f: string) => parseInt(f.slice(1, 3), 16) * 0.3 + parseInt(f.slice(3, 5), 16) * 0.59 + parseInt(f.slice(5, 7), 16) * 0.11 > 140;

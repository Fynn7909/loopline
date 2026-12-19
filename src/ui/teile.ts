import { h, icon, type IconName } from './dom.ts';
import type { UiSound } from '../contracts.ts';
export interface KnopfOpt { id?: string; cls?: string; icon?: IconName; sound?: UiSound | null; label?: string }
/** Bedienteile, die mehrere Ansichten teilen. */
export class Teile {
  readonly ton: (s: UiSound) => void;
  constructor(ton: (s: UiSound) => void) { this.ton = ton; }
  knopf(text: string, klick: () => void, o: KnopfOpt = {}): HTMLButtonElement {
    const b = h('button', `knopf ${o.cls ?? ''}`, o.icon && icon(o.icon), text && h('span', 'kt', text)); b.type = 'button';
    if (o.id) b.dataset.id = o.id; if (o.label) { b.setAttribute('aria-label', o.label); b.title = o.label; }
    b.addEventListener('click', () => { if (b.getAttribute('aria-disabled') === 'true') return; if (o.sound !== null) this.ton(o.sound ?? 'tap'); klick(); }); return b;
  }
  /** Hauptknopf: gelb, mit schräg angeschnittenem Ende wie die Banden an der Strecke. */
  haupt(text: string, klick: () => void, o: KnopfOpt = {}): HTMLButtonElement { const b = this.knopf(text, klick, { ...o, icon: undefined, cls: `haupt ${o.cls ?? ''}` }); b.append(h('span', 'ende', icon(o.icon ?? 'pfeil'))); return b; }
  /** Auswahl mit wenigen Möglichkeiten: Die Wahl sitzt als Stift im Schlitz und gleitet mit. */
  wahl<T extends string | number>(name: string, werte: readonly { w: T; t: string }[], start: T, f: (w: T) => void): { el: HTMLElement; setze(w: T): void; sperre(an: boolean): void } {
    const stift = h('i', 'stift'), el = h('div', 'wahl', stift); el.setAttribute('role', 'radiogroup'); el.setAttribute('aria-label', name); el.style.setProperty('--n', String(werte.length));
    const k = werte.map(x => { const b = h('button', '', x.t); b.type = 'button'; b.setAttribute('role', 'radio'); b.addEventListener('click', () => { if (b.getAttribute('aria-checked') === 'true') return; this.ton('toggle'); zeige(x.w); f(x.w); }); return b; });
    const zeige = (w: T) => werte.forEach((x, i) => { const an = x.w === w; k[i].setAttribute('aria-checked', String(an)); if (an) stift.style.transform = `translateX(${i * 100}%)`; });
    el.append(...k); zeige(start); return { el, setze: zeige, sperre: an => k.forEach(b => { b.disabled = an; }) };
  }
  /** Regler als Schlitz mit Stift. `wert` schreibt den angezeigten Text. */
  regler(name: string, von: number, bis: number, schritt: number, start: number, wert: (x: number) => string, f: (x: number) => void, ende?: () => void): { el: HTMLElement; setze(x: number): void } {
    const i = h('input'); i.type = 'range'; i.min = String(von); i.max = String(bis); i.step = String(schritt); const aus = h('output', 'zahl');
    const zeige = () => { const x = Number(i.value), t = wert(x); aus.textContent = t; i.setAttribute('aria-valuetext', t); i.style.setProperty('--p', `${((x - von) / (bis - von)) * 100}%`); };
    i.addEventListener('input', () => { zeige(); f(Number(i.value)); }); if (ende) i.addEventListener('change', ende);
    i.value = String(start); zeige(); return { el: h('label', 'regler', h('span', '', name), aus, i), setze: x => { i.value = String(x); zeige(); } };
  }
}

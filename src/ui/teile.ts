import type { UiSound } from '../contracts.ts';
import { h } from './dom.ts';
export interface KnopfOpt { id?: string; sound?: UiSound | null }
/** Durchsichtige Bedienelemente. Das Aussehen kommt von den 3D-Teilen darunter (siehe buehne.ts). */
export class Teile {
  readonly ton: (s: UiSound) => void;
  constructor(ton: (s: UiSound) => void) { this.ton = ton; }
  /** `text` wird vorgelesen. `aria-disabled` statt `disabled`: Der Klick kann dann noch erklären, warum es nicht geht. */
  knopf(text: string, klick: () => void, o: KnopfOpt = {}): HTMLButtonElement {
    const b = h('button'); b.type = 'button'; b.setAttribute('aria-label', text); if (o.id) b.dataset.id = o.id;
    b.addEventListener('click', () => { if (b.getAttribute('aria-disabled') === 'true') return; if (o.sound !== null) this.ton(o.sound ?? 'tap'); klick(); }); return b;
  }
  feld(id: string, label: string): HTMLInputElement { const i = h('input'); i.type = 'text'; i.dataset.id = id; i.autocomplete = 'off'; i.spellcheck = false; i.setAttribute('aria-label', label); return i; }
  regler(label: string, von: number, bis: number, schritt: number, wert: number, sag: (x: number) => string, f: (x: number) => void, ende?: () => void): HTMLInputElement {
    const i = h('input'); i.type = 'range'; i.min = String(von); i.max = String(bis); i.step = String(schritt); i.value = String(wert); i.setAttribute('aria-label', label);
    const sage = () => i.setAttribute('aria-valuetext', sag(Number(i.value))); sage(); i.addEventListener('input', () => { sage(); f(Number(i.value)); }); if (ende) i.addEventListener('change', ende); return i;
  }
}
export const sperre = (b: HTMLElement, an: boolean): void => b.setAttribute('aria-disabled', String(an));

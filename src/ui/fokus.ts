import { sichtbar } from './dom.ts';
interface Ebene { el: HTMLElement; zu(): void; vorher: HTMLElement | null }
const ZIELE = 'button:not(:disabled),input:not(:disabled),a[href]';
/**
 * Ebenen (Garage, Einstellungen, Esc-Menü) liegen übereinander. Esc schließt die oberste, alles darunter ist so lange nicht
 * bedienbar. Pfeiltasten und Controller springen zum nächsten Knopf in dieser Richtung.
 */
export class Ebenen {
  private stapel: Ebene[] = [];
  private ansicht: HTMLElement | null = null;
  private lauf = 0; private tasten = 0; private wieder = 0;
  /** Läuft gerade ein Rennen? Dann gehören Pfeiltasten und Controller dem Auto, außer ein Menü ist offen. */
  imRennen = false;
  zurueck: () => void = () => {};
  /** Meldet nach jeder Änderung, welche Ansicht jetzt oben liegt. */
  wechsel: (oben: HTMLElement | null) => void = () => {};

  constructor() {
    addEventListener('keydown', e => {
      if (e.key === 'Escape') { if (this.schliesse()) { e.preventDefault(); e.stopPropagation(); } else if (!this.imRennen && e.target instanceof HTMLElement) e.target.blur(); return; }
      const r = ({ ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] } as Record<string, [number, number]>)[e.key];
      if (!r || !this.aktiv) return;
      const t = e.target; if (t instanceof HTMLInputElement && r[0]) return; // Cursor im Textfeld, Regler
      e.preventDefault(); e.stopPropagation(); this.springe(r[0], r[1]);
    }, true);
    const start = () => { if (!this.lauf && navigator.getGamepads().some(p => p)) this.lauf = requestAnimationFrame(this.pad); };
    addEventListener('gamepadconnected', start); start();
  }
  get offen(): boolean { return this.stapel.length > 0; }
  private get aktiv(): boolean { return this.offen || !this.imRennen; }
  private get oben(): HTMLElement | null { return this.stapel.at(-1)?.el ?? this.ansicht; }

  /** Grundansicht wechseln. Offene Ebenen schließt der Aufrufer vorher selbst. */
  setzeAnsicht(el: HTMLElement | null): void { const alt = this.ansicht; if (alt && alt !== el) sichtbar(alt, false); this.ansicht = el; this.ordne(); }
  oeffne(el: HTMLElement, zu: () => void, erstes?: HTMLElement): void {
    if (this.stapel.some(e => e.el === el)) return;
    this.stapel.push({ el, zu, vorher: document.activeElement as HTMLElement | null }); this.ordne(); (erstes ?? el.querySelector<HTMLElement>(ZIELE))?.focus({ preventScroll: true });
  }
  schliesse(el?: HTMLElement): boolean {
    const e = this.stapel.at(-1); if (!e || (el && e.el !== el)) return false;
    this.stapel.pop(); sichtbar(e.el, false); this.ordne(); e.zu(); if (e.vorher?.isConnected && !e.vorher.closest('[inert]')) e.vorher.focus({ preventScroll: true }); return true;
  }
  alleZu(): void { while (this.schliesse()) { /* bis keine mehr offen ist */ } }
  private ordne(): void {
    const oben = this.oben;
    if (this.ansicht) { sichtbar(this.ansicht, this.ansicht === oben); this.ansicht.classList.toggle('drunter', this.ansicht !== oben); this.ansicht.classList.add('an'); }
    for (const e of this.stapel) { sichtbar(e.el, e.el === oben); e.el.classList.toggle('drunter', e.el !== oben); e.el.classList.add('an'); }
    this.wechsel(oben);
  }

  springe(dx: number, dy: number): void {
    const oben = this.oben; if (!oben) return;
    const alle = [...oben.querySelectorAll<HTMLElement>(ZIELE)].filter(x => x.tabIndex >= 0 && x.offsetParent !== null && x.getClientRects().length > 0), jetzt = document.activeElement as HTMLElement;
    if (!alle.includes(jetzt)) { alle[0]?.focus(); return; }
    const a = jetzt.getBoundingClientRect(); let best: HTMLElement | null = null, bw = Infinity;
    for (const x of alle) {
      if (x === jetzt) continue; const b = x.getBoundingClientRect();
      const weg = dx ? (dx > 0 ? b.left - a.right : a.left - b.right) : dy > 0 ? b.top - a.bottom : a.top - b.bottom; if (weg < -Math.min(dx ? a.width : a.height, dx ? b.width : b.height) * 0.5) continue;
      const mitte = dx ? (b.left + b.right - a.left - a.right) * dx : (b.top + b.bottom - a.top - a.bottom) * dy; if (mitte <= 2) continue;
      const quer = dx ? Math.max(0, Math.max(a.top, b.top) - Math.min(a.bottom, b.bottom)) : Math.max(0, Math.max(a.left, b.left) - Math.min(a.right, b.right));
      const wert = Math.max(0, weg) + quer * 2.5 + (dx ? Math.abs(b.top + b.bottom - a.top - a.bottom) : Math.abs(b.left + b.right - a.left - a.right)) * 0.06; if (wert < bw) { bw = wert; best = x; }
    }
    best?.focus(); best?.scrollIntoView({ block: 'nearest' });
  }
  /** Controller in den Menüs: Steuerkreuz oder Stick wählt, A bestätigt, B geht zurück. */
  private pad = (): void => {
    const p = navigator.getGamepads().find(x => x?.connected); if (!p) { this.lauf = 0; return; }
    this.lauf = requestAnimationFrame(this.pad);
    const b = (i: number) => (p.buttons[i]?.pressed ? 1 : 0), x = p.axes[0] ?? 0, y = p.axes[1] ?? 0;
    const t = (b(12) || y < -0.6 ? 1 : 0) | (b(13) || y > 0.6 ? 2 : 0) | (b(14) || x < -0.6 ? 4 : 0) | (b(15) || x > 0.6 ? 8 : 0) | (b(0) << 4) | (b(1) << 5), neu = t & ~this.tasten, jetzt = performance.now(); this.tasten = t;
    if (!this.aktiv) return;
    let r = neu & 15; if (r) this.wieder = jetzt + 380; else if (t & 15 && jetzt > this.wieder) { r = t & 15; this.wieder = jetzt + 110; }
    const f = document.activeElement;
    if (r & 12 && f instanceof HTMLInputElement && f.type === 'range') { if (r & 4) f.stepDown(); else f.stepUp(); f.dispatchEvent(new Event('input', { bubbles: true })); }
    else if (r) { document.documentElement.classList.add('mit-pad'); this.springe(r & 4 ? -1 : r & 8 ? 1 : 0, r & 12 ? 0 : r & 1 ? -1 : 1); }
    if (neu & 16 && f instanceof HTMLElement && f !== document.body) f.click();
    if (neu & 32 && !this.schliesse()) this.zurueck();
  };
}

/** Kleine DOM-Helfer. Fremde Texte (Namen, Codes) kommen nur als Textknoten ins Dokument. */
export type Kind = Node | string | null | undefined | false;
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', ...kinder: Kind[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag); if (cls) e.className = cls;
  for (const k of kinder) if (k) e.append(k);
  return e;
}
/** Nur für feste, hier im Quelltext stehende SVG-Texte. */
export function svg(text: string, cls = ''): SVGSVGElement {
  const t = document.createElement('template'); t.innerHTML = text; const s = t.content.firstElementChild as SVGSVGElement;
  if (cls) s.setAttribute('class', cls); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false'); return s;
}
const ICONS = {
  pfeil: '<path d="M4 12h15M13 6l6 6-6 6"/>', links: '<path d="M14.5 5l-7 7 7 7"/>', rechts: '<path d="M9.5 5l7 7-7 7"/>', zu: '<path d="M6 6l12 12M18 6L6 18"/>',
  haken: '<path d="M5 12.5l4.6 4.6L19 7.5"/>', kreis: '<circle cx="12" cy="12" r="7.2"/>',
  regler: '<path d="M4 8h16M4 16h16"/><circle cx="9" cy="8" r="2.6" class="voll"/><circle cx="15.5" cy="16" r="2.6" class="voll"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1"/>',
  teilen: '<path d="M12 15V4M8 7.5L12 3.6l4 3.9M6.5 11H5v9h14v-9h-1.500"/>', raus: '<path d="M14 5H6v14h8M11 12h9M16.500 8l4 4-4 4"/>',
  kamera: '<path d="M4 8h3.200L9 5.500h6L16.800 8H20v10.500H4z"/><circle cx="12" cy="13" r="3.300"/>', menue: '<path d="M5 7.500h14M5 12h14M5 16.500h14"/>', drehen: '<rect x="3.500" y="8" width="10" height="13" rx="1.500"/><path d="M12 3.500c4.700 0 8.200 3 8.500 7.500M17.800 9l2.700 2.500L23 8.800"/>',
} as const;
export type IconName = keyof typeof ICONS;
export const icon = (n: IconName): SVGSVGElement => svg(`<svg viewBox="0 0 24 24">${ICONS[n]}</svg>`, 'ic');

/**
 * Pflicht-IDs (#leave usw.) gibt es in mehreren Ansichten. Die ID trägt immer nur das Element der sichtbaren Ansicht,
 * das andere merkt sie sich in data-id.
 */
export function sichtbar(e: HTMLElement, an: boolean): void {
  e.classList.toggle('an', an); e.inert = !an;
  e.querySelectorAll<HTMLElement>('[data-id]').forEach(x => { if (an) x.id = x.dataset.id!; else x.removeAttribute('id'); });
}
/** Text nur schreiben, wenn er sich geändert hat. */
export function setze(e: HTMLElement, t: string): void { if (e.textContent !== t) e.textContent = t; }
export const RUHIG = matchMedia('(prefers-reduced-motion: reduce)');

export const zeit = (x: number | null | undefined, stellen = 2): string => {
  if (x === null || x === undefined || !Number.isFinite(x)) return '–';
  const k = 10 ** stellen, n = Math.max(0, Math.floor(x * k + 1e-6)), m = Math.floor(n / k / 60), s = (n - m * 60 * k) / k;
  return `${m}:${s.toFixed(stellen).padStart(stellen + (stellen ? 3 : 2), '0').replace('.', ',')}`;
};

/** In die Zwischenablage, auch ohne Clipboard-Recht (http im Heimnetz). */
export async function kopiere(text: string): Promise<boolean> {
  try { if (navigator.clipboard && isSecureContext) { await navigator.clipboard.writeText(text); return true; } } catch { /* unten weiter */ }
  const vorher = document.activeElement as HTMLElement | null, t = h('textarea', 'hilfsfeld'); t.value = text; t.readOnly = true; document.body.append(t); t.focus({ preventScroll: true }); t.setSelectionRange(0, text.length);
  let ok = false; try { ok = document.execCommand('copy'); } catch { /* gesperrt */ } t.remove(); vorher?.focus({ preventScroll: true }); return ok;
}

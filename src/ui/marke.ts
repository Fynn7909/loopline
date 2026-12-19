import { svg } from './dom.ts';
/*
 * Die Wortmarke ist aus einer einzigen Strichstärke gebaut: Das L läuft wie eine Bahn in die Grundlinie aus, auf ihr stehen
 * die beiden o als Loopings, am Ende biegt sie ins p. In der großen Fassung sieht man den Schlitz der Bahn. Der i-Punkt ist rot.
 */
const W = 24, R = 38, A = 128, C = 32, LUECKE = 10, NR = 31;
const o1 = R + W + 10, o2 = o1 + 2 * R + W + LUECKE, p = o2 + R + W + LUECKE, l = p + 2 * R + W + LUECKE, i = l + W + LUECKE + 6, n = i + W + LUECKE + 6, e = n + 2 * NR + W + LUECKE + R, oben = -2 * R - W / 2;
const ring = (x: number) => `M${x} 0a${R} ${R} 0 1 0-.01 0z`, w = (38 * Math.PI) / 180;
const BAHN = `M0 ${-A}V${-C}A${C} ${C} 0 0 0 ${C} 0H${p + W / 2}${ring(o1)}${ring(o2)}`;
const REST = `M${p} ${oben}V${46}M${p} ${-R}a${R} ${R} 0 1 1 0 .01M${l} ${-A}V${W / 2}M${i} ${oben}V${W / 2}M${n} ${oben}V${W / 2}M${n} ${-2 * R + NR}a${NR} ${NR} 0 0 1 ${2 * NR} 0V${W / 2}M${e - R} ${-R}H${e + R}A${R} ${R} 0 1 0 ${(e + R * Math.cos(w)).toFixed(1)} ${(-R + R * Math.sin(w)).toFixed(1)}`;
const X0 = -W / 2, BREIT = e + R + W / 2 - X0, HOCH = A + 46;
export function marke(gross: boolean): SVGSVGElement {
  const kern = `<g fill="none" stroke="currentColor" stroke-width="${W}"${gross ? ' mask="url(#ll-schlitz)"' : ''}><path d="${BAHN}"/></g><path d="${REST}" fill="none" stroke="currentColor" stroke-width="${W}"/><circle cx="${i}" cy="${oben - 21}" r="14.5" class="punkt"/>`;
  const maske = gross ? `<mask id="ll-schlitz" maskUnits="userSpaceOnUse" x="-60" y="-160" width="800" height="260"><rect x="-60" y="-160" width="800" height="260" fill="#fff"/><path d="${BAHN}" fill="none" stroke="#000" stroke-width="3.6"/></mask>` : '';
  const s = svg(`<svg viewBox="${X0} ${-A} ${BREIT.toFixed(1)} ${HOCH}">${maske}${kern}</svg>`, gross ? 'marke' : 'marke klein');
  s.removeAttribute('aria-hidden'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', 'Loopline'); return s;
}

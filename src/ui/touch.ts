import type { UiActions } from '../contracts.ts';
import { h, icon } from './dom.ts';
/**
 * Touch-Bedienung. Jeder Finger wird einzeln verfolgt. Gas und Bremse: Der Finger darf von einem Knopf auf den anderen
 * rutschen. Das Item-Feld ist unsichtbar, darüber zeichnet rennen.ts das Fach. Links: Pfeile schalten sofort beim Auflegen, Wischen geht auf der ganzen Fläche darum herum.
 */
export function bauTouch(act: UiActions, menue: () => void) {
  const gas = h('div', 'pedal gas', h('span', '', 'Gas')), bremse = h('div', 'pedal bremse', h('span', '', 'Bremse')), pedale = h('div', 'pedale', bremse, gas);
  const l = h('div', 'spurpfeil', icon('links')), r = h('div', 'spurpfeil', icon('rechts')), lenk = h('div', 'lenkflaeche', h('div', 'pfeile', l, r));
  const oben = (n: 'kamera' | 'menue', t: string, f: () => void) => { const b = h('button', 'rundknopf', icon(n)); b.type = 'button'; b.setAttribute('aria-label', t); b.addEventListener('click', f); return b; };
  const item = h('div', 'itemfeld'); item.hidden = true; item.addEventListener('pointerdown', e => { e.preventDefault(); act.item(); });
  const el = h('div', 'touchfeld', lenk, item, pedale, h('div', 'obenrechts', oben('kamera', 'Kamera wechseln', () => act.camera()), oben('menue', 'Menü', menue)));

  const finger = new Map<number, 'gas' | 'bremse' | ''>(); let g = -1, b = -1;
  const sende = () => { let a = 0, c = 0; for (const w of finger.values()) { if (w === 'gas') a = 1; if (w === 'bremse') c = 1; } if (a === g && c === b) return; g = a; b = c; act.touch({ throttle: a, brake: c }); gas.classList.toggle('an', a === 1); bremse.classList.toggle('an', c === 1); };
  const wo = (x: number, y: number) => { for (const [k, e] of [['gas', gas], ['bremse', bremse]] as const) { const q = e.getBoundingClientRect(); if (x > q.left - 12 && x < q.right + 12 && y > q.top - 16 && y < q.bottom + 40) return k; } return '' as const; };
  pedale.addEventListener('pointerdown', e => { e.preventDefault(); pedale.setPointerCapture(e.pointerId); finger.set(e.pointerId, wo(e.clientX, e.clientY)); sende(); });
  pedale.addEventListener('pointermove', e => { if (finger.has(e.pointerId)) { finger.set(e.pointerId, wo(e.clientX, e.clientY)); sende(); } });
  const weg = (e: PointerEvent) => { if (finger.delete(e.pointerId)) sende(); }; for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) pedale.addEventListener(t, weg);

  const wisch = new Map<number, number>(), blink = (e: HTMLElement) => { e.classList.add('an'); setTimeout(() => e.classList.remove('an'), 130); };
  const spur = (d: number) => { act.lane(d); blink(d < 0 ? l : r); };
  lenk.addEventListener('pointerdown', e => {
    e.preventDefault(); lenk.setPointerCapture(e.pointerId); const ziel = e.target as Element;
    if (l.contains(ziel)) spur(-1); else if (r.contains(ziel)) spur(1); else wisch.set(e.pointerId, e.clientX);
  });
  lenk.addEventListener('pointermove', e => { const x = wisch.get(e.pointerId); if (x === undefined) return; const d = e.clientX - x; if (Math.abs(d) > 34) { spur(Math.sign(d)); wisch.set(e.pointerId, e.clientX + Math.sign(d) * 26); } });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) lenk.addEventListener(t, e => wisch.delete(e.pointerId));

  const loslassen = () => { finger.clear(); wisch.clear(); sende(); };
  addEventListener('blur', loslassen); document.addEventListener('visibilitychange', loslassen);
  for (const t of ['touchstart', 'touchmove', 'contextmenu'] as const) el.addEventListener(t, e => { if (!(e.target as Element).closest('button')) e.preventDefault(); }, { passive: false });
  return { el, item, loslassen };
}

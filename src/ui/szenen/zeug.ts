import { cleanName } from '../../../shared/protocol.ts';
import type { UiActions } from '../../contracts.ts';
import type { CarId, Deko } from '../../../shared/protocol.ts';
import type { Buehne } from '../buehne.ts';
import * as K from '../kit.ts';
import type { Teile } from '../teile.ts';

export interface Profil { name: string; car: CarId; color: string; deko: Deko }
/** Was alle Szenen gemeinsam haben. */
export interface Zeug {
  b: Buehne; act: UiActions; teile: Teile; profil: Profil;
  aendere(p: Partial<Profil>): void;
  oeffne(was: 'mitspielen' | 'garage' | 'einstellungen'): void; zu(): void;
  hinweis(t: string, schlecht?: boolean): void;
}
/** Namensfeld: unsichtbares Textfeld, der Text steht handgeschrieben auf der Pappe. `neu` malt sie neu. */
export function namensfeld(z: Zeug, neu: () => void) {
  const i = z.teile.feld('name', 'Dein Name'); i.maxLength = 40; i.setAttribute('autocomplete', 'nickname'); i.enterKeyHint = 'done'; i.value = z.profil.name; let fehlt = false, danach: (() => void) | null = null;
  const merke = () => { const n = cleanName(i.value); if (n !== z.profil.name) z.aendere({ name: n }); return n; };
  i.addEventListener('input', () => { fehlt = false; neu(); }); for (const e of ['focus', 'blur', 'keyup', 'pointerup'] as const) i.addEventListener(e, neu);
  i.addEventListener('change', () => { const n = merke(); if (n) i.value = n; neu(); });
  i.addEventListener('keydown', e => { if (e.key !== 'Enter') return; e.preventDefault(); const f = danach; if (f && merke()) { danach = null; z.teile.ton('tap'); f(); } else i.blur(); });
  return {
    el: i,
    /** Ohne Namen geht es nicht weiter: freundlich nachfragen und nach Enter von selbst fortsetzen. */
    mitName(weiter: () => void): void { if (merke()) { danach = null; weiter(); return; } danach = weiter; fehlt = true; neu(); z.hinweis('Verrätst du uns noch deinen Namen?'); i.focus(); },
    profil(): void { if (document.activeElement !== i) i.value = z.profil.name; neu(); },
    male(x: CanvasRenderingContext2D, px: number, py: number, g: number, max: number): void {
      const da = document.activeElement === i, t = i.value; if (!t && !da) { K.schrift(x, 'Wie heißt du?', px, py, g * 0.8, 'Gochi', fehlt ? C.rot : '#9a7400', 'left', max); }
      else K.schrift(x, t, px, py, g, 'Gochi', C.tinte, 'left', max);
      if (da) { x.font = K.font(g, 'Gochi'); const ganz = x.measureText(t).width, f = Math.min(1, max / Math.max(ganz, 0.01)), c = x.measureText(t.slice(0, i.selectionStart ?? t.length)).width * f; x.fillStyle = C.rot; x.fillRect(px + c + 0.06, py - g * 0.42, 0.1, g * 0.84); }
      K.punktlinie(x, px, px + max, py + g * 0.62, 0.13);
    },
  };
}
const { C } = K;

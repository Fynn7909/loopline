import { cleanCode, cleanName } from '../../shared/protocol.ts';
import { autoBild } from './autos.ts';
import { h, setze } from './dom.ts';
import { marke } from './marke.ts';
import type { Kontext } from './index.ts';

const adressCode = () => { const c = location.hash.match(/^#([A-Za-z0-9]{4})$/); return c ? c[1].toUpperCase() : ''; };
/** Startmenü: Name, Raum erstellen, Raum beitreten, Garage, Einstellungen. */
export function bauMenue(k: Kontext) {
  const { act, teile, profil } = k;
  const name = h('input'); name.dataset.id = 'name'; name.type = 'text'; name.maxLength = 40; name.setAttribute('autocomplete', 'nickname'); name.spellcheck = false; name.placeholder = 'Wie heißt du?'; name.value = profil.name; name.enterKeyHint = 'done'; name.setAttribute('aria-describedby', 'll-hinweis');
  const namensfeld = h('label', 'namensfeld', h('span', '', 'Name'), name);
  const code = h('input', 'codefeld'); code.dataset.id = 'code'; code.type = 'text'; code.autocomplete = 'off'; code.autocapitalize = 'characters'; code.spellcheck = false; code.enterKeyHint = 'go'; code.setAttribute('aria-label', 'Raumcode mit 4 Zeichen');
  const zellen = [0, 1, 2, 3].map(() => h('i')), felder = h('span', 'zellen', ...zellen, code);
  const hinweis = h('p', 'hinweis'); hinweis.id = 'll-hinweis'; hinweis.setAttribute('role', 'alert');
  let einladung = adressCode(), danach: (() => void) | null = null, beschaeftigt = false, knopfInArbeit: HTMLButtonElement | null = null;

  const merke = () => { const n = cleanName(name.value); if (n !== profil.name) k.aendere({ name: n }); return n; };
  /** Ohne Namen geht es nicht weiter: freundlich nachfragen und danach von selbst fortsetzen. */
  const mitName = (b: HTMLButtonElement, weiter: () => void) => {
    if (beschaeftigt) return;
    if (!merke()) { danach = () => mitName(b, weiter); melde('Verrätst du uns noch deinen Namen?'); namensfeld.classList.add('fehlt'); name.focus(); return; }
    danach = null; melde(''); knopfInArbeit = b; weiter();
  };
  const melde = (t: string) => { setze(hinweis, t); };
  const zeigeCode = () => { const t = code.value; zellen.forEach((z, i) => { setze(z, t[i] ?? ''); z.classList.toggle('dran', i === Math.min(3, t.length)); z.classList.toggle('voll', i < t.length); }); reihe.classList.toggle('fertig', t.length === 4); };
  const nimmCode = (roh: string, springen: boolean) => { const url = roh.match(/#([A-Za-z0-9]{4})\b/); code.value = url ? url[1].toUpperCase() : cleanCode(roh); zeigeCode(); if (springen && code.value.length === 4) beitreten.focus(); };

  const erstellen = teile.haupt('Raum erstellen', () => mitName(erstellen, () => act.create()), { id: 'create' });
  const beitreten = teile.haupt('Beitreten', () => {
    const c = einladung || cleanCode(code.value);
    if (c.length < 4) { melde('Der Code hat 4 Zeichen. Er steht groß in der Lobby deiner Freunde.'); code.focus(); return; }
    mitName(beitreten, () => act.join(c));
  }, { id: 'join' });
  const reihe = h('div', 'beitritt', h('span', 'rt', 'Raum beitreten'), felder, beitreten);
  const anderer = teile.knopf('Anderen Code eingeben', () => { einladung = ''; richte(); code.focus(); }, { cls: 'leise' });
  const bild = autoBild(); bild.zeige(profil.car, profil.color);
  const garage = teile.knopf('Garage', () => k.garage(), { cls: 'neben' }); garage.append(bild.el);
  const einstellungen = teile.knopf('Einstellungen', () => k.einstellungen(), { cls: 'neben', icon: 'regler' });

  code.addEventListener('input', () => nimmCode(code.value, true)); code.addEventListener('focus', () => { danach = null; namensfeld.classList.remove('fehlt'); felder.classList.add('da'); melde(''); }); code.addEventListener('blur', () => felder.classList.remove('da'));
  code.addEventListener('paste', e => { const t = e.clipboardData?.getData('text'); if (t) { e.preventDefault(); nimmCode(t, true); } });
  // Der Cursor bleibt immer am Ende, die Felder zeigen ihn als Strich.
  code.addEventListener('pointerup', () => code.setSelectionRange(4, 4)); code.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); beitreten.click(); } });
  reihe.addEventListener('click', e => { if (!(e.target as Element).closest('button')) code.focus(); });
  name.addEventListener('input', () => { if (name.value) { namensfeld.classList.remove('fehlt'); melde(''); } }); name.addEventListener('change', () => { const n = merke(); if (n) name.value = n; });
  name.addEventListener('keydown', e => { if (e.key !== 'Enter') return; e.preventDefault(); const f = danach; if (f && cleanName(name.value)) { teile.ton('tap'); f(); } else name.blur(); });

  const el = h('section', 'ansicht menue', marke(true), h('div', 'spalte', namensfeld, erstellen, reihe, anderer, h('div', 'paar', garage, einstellungen), hinweis));
  el.setAttribute('aria-label', 'Startmenü');
  function richte(): void {
    el.classList.toggle('einladung', !!einladung); beitreten.querySelector('.kt')!.textContent = einladung ? `Raum ${einladung} beitreten` : 'Beitreten'; erstellen.querySelector('.kt')!.textContent = einladung ? 'Eigenen Raum erstellen' : 'Raum erstellen';
    // Reihenfolge im Dokument = Reihenfolge für Tab
    if (einladung) erstellen.before(reihe); else erstellen.after(reihe);
    code.tabIndex = einladung ? -1 : 0; if (einladung) code.value = einladung; zeigeCode();
  }
  richte(); addEventListener('hashchange', () => { const c = adressCode(); if (c && el.classList.contains('an')) { einladung = c; richte(); } });
  return {
    el,
    zeigen(): void { const c = adressCode(); if (c) einladung = c; else if (einladung) { einladung = ''; code.value = ''; } danach = null; namensfeld.classList.remove('fehlt'); melde(''); richte(); },
    melde(t: string): void { if (t.includes('gibt es nicht') && einladung) { einladung = ''; richte(); } melde(t); },
    profil(): void { if (document.activeElement !== name) name.value = profil.name; bild.zeige(profil.car, profil.color); },
    arbeitet(an: boolean): void {
      beschaeftigt = an; el.classList.toggle('arbeitet', an); for (const b of [erstellen, beitreten]) { b.classList.toggle('laeuft', an && b === knopfInArbeit); b.setAttribute('aria-busy', String(an && b === knopfInArbeit)); }
      if (an && !knopfInArbeit) melde('Verbindung zum Raum …'); else if (!an) { knopfInArbeit = null; if (hinweis.textContent === 'Verbindung zum Raum …') melde(''); }
    },
  };
}

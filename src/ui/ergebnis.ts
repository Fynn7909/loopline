import type { RoomInfo } from '../../shared/protocol.ts';
import { TRACK_DEFS } from '../../shared/track/defs.ts';
import type { ResultRow } from '../contracts.ts';
import { h, icon, setze, zeit } from './dom.ts';
import type { Kontext } from './index.ts';
/** Ergebnis: Das Podest bleibt in der Bildmitte frei, die Tabelle steht darunter. */
export function bauErgebnis(k: Kontext) {
  const { act, teile } = k; let raum: RoomInfo | null = null, du = -1;
  const gross = h('h2'), strecke = h('p'), kopf = h('header', 'ergebniskopf', gross, strecke);
  const koerper = h('tbody'), spalte = (t: string, c = '') => { const x = h('th', c, t); x.scope = 'col'; return x; }, tabelle = h('table', '', h('thead', '', h('tr', '', spalte('Platz', 'p'), spalte('Fahrer'), spalte('Gesamtzeit', 'z'), spalte('Beste Runde', 'z b'), spalte('Abflüge', 'z a'), spalte('Revanche', 'r'))), koerper);
  const nochmal = teile.haupt('Revanche', () => { const an = !raum?.players.find(p => p.slot === du)?.again; act.again(an); }, { id: 'again', sound: 'ready', icon: 'haken' });
  const lobby = teile.knopf('Zur Lobby', () => act.toLobby(), { id: 'tolobby', cls: 'neben' }), verlassen = teile.knopf('Verlassen', () => act.leave(), { id: 'leave', cls: 'neben', icon: 'raus', sound: 'back' });
  const stand = h('p', 'status'); stand.setAttribute('role', 'status'); stand.id = 'll-lobby'; lobby.setAttribute('aria-describedby', 'll-lobby');
  const el = h('section', 'ansicht ergebnis', kopf, h('div', 'unten', h('div', 'tabelle', tabelle), h('div', 'tun', stand, nochmal, h('div', 'paar', lobby, verlassen)))); el.setAttribute('aria-label', 'Ergebnis');
  const wollen = new Map<number, HTMLElement>(); let reihen: ResultRow[] = [];
  function zeigeRaum(): void {
    const r = raum; if (!r) return; const ich = r.players.find(p => p.slot === du), gast = r.players.find(p => p.slot === r.host), bin = r.host === du;
    for (const [slot, e] of wollen) { const p = r.players.find(q => q.slot === slot); e.className = `will${p?.again ? ' ja' : ''}${p ? '' : ' weg'}`; e.title = p ? (p.again ? 'Will Revanche' : 'Überlegt noch') : 'Hat den Raum verlassen'; e.setAttribute('aria-label', e.title); e.parentElement!.parentElement!.classList.toggle('fort', !p); }
    nochmal.setAttribute('aria-pressed', String(!!ich?.again)); nochmal.classList.toggle('gesetzt', !!ich?.again); setze(nochmal.querySelector('.kt')!, ich?.again ? 'Revanche gewünscht' : 'Revanche');
    lobby.setAttribute('aria-disabled', String(!bin)); lobby.hidden = !bin;
    const ja = r.players.filter(p => p.again).length, n = r.players.length;
    setze(stand, r.phase === 'race' ? 'Das Rennen wird geladen …' : ja ? `${ja} von ${n} wollen Revanche.` : bin ? 'Noch eine Runde?' : `${gast?.name ?? 'Der Gastgeber'} kann euch zur Lobby bringen.`);
    nochmal.classList.toggle('laeuft', r.phase === 'race');
  }
  return {
    el,
    raum(r: RoomInfo, you: number): void { raum = r; du = you; zeigeRaum(); },
    zeige(rows: ResultRow[]): void {
      reihen = rows; wollen.clear(); const ich = rows.find(r => r.me);
      gross.textContent = !ich ? 'Ergebnis' : !ich.finished ? 'Nicht im Ziel' : ich.place === 1 ? 'Sieg!' : `Platz ${ich.place}`; strecke.textContent = raum ? `${TRACK_DEFS[raum.track]?.name ?? ''} · ${raum.laps} Runden` : '';
      const bestzeit = Math.min(...rows.map(r => r.best ?? Infinity)), erster = rows[0]?.time ?? null;
      koerper.replaceChildren(...rows.map((r, i) => {
        const f = h('i', 'farbe'); f.style.background = r.color; const w = h('span', 'will', icon('haken')); w.setAttribute('role', 'img'); wollen.set(r.slot, w);
        const z = r.finished && r.time !== null ? h('span', '', zeit(r.time)) : h('span', 'nicht', 'nicht im Ziel'), ab = r.finished && r.time !== null && i && erster !== null ? h('small', '', `+${(r.time - erster).toFixed(2).replace('.', ',')}`) : null;
        return h('tr', r.me ? 'ich' : '', h('td', 'p', r.finished ? String(r.place) : '–'), h('td', 'n', h('span', 'fahrer', f, h('b', '', r.name), h('small', 'kurz', `${r.crashes} ${r.crashes === 1 ? 'Abflug' : 'Abflüge'}`))), h('td', 'z', z, ab), h('td', `z b${r.best !== null && r.best === bestzeit ? ' schnell' : ''}`, zeit(r.best)), h('td', 'z a', String(r.crashes)), h('td', 'r', w));
      }));
      zeigeRaum();
    },
    get leer() { return !reihen.length; },
  };
}

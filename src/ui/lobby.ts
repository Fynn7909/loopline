import { PLAY_TRACKS, type RoomInfo } from '../../shared/protocol.ts';
import { LAP_CHOICES, MAX_PLAYERS } from '../../shared/race.ts';
import { TRACK_DEFS } from '../../shared/track/defs.ts';
import { AUTO_NAMEN, autoBild } from './autos.ts';
import { h, icon, kopiere, setze } from './dom.ts';
import type { Kontext } from './index.ts';

const SCHWER: Record<string, [number, string]> = { kinderzimmer: [1, 'Leicht'], wohnzimmer: [2, 'Mittel'], kuestenring: [3, 'Schwer'] };
const ZAHL = ['Kein', 'Ein', 'Zwei', 'Drei', 'Vier'];
/** Lobby: Raumcode, vier Spuren mit den Fahrern, Strecke, Runden, bereit, Start. */
export function bauLobby(k: Kontext) {
  const { act, teile } = k; let raum: RoomInfo | null = null, du = -1, ich = false;
  // ---------- Kopf ----------
  const code = h('strong', 'raumcode'), linkfeld = h('input', 'linkfeld'); linkfeld.readOnly = true; linkfeld.hidden = true; linkfeld.setAttribute('aria-label', 'Link zum Raum'); linkfeld.addEventListener('focus', () => linkfeld.select());
  const adresse = () => `${location.origin}${location.pathname}#${raum?.code ?? ''}`;
  let uhr = 0;
  const kopieren = teile.knopf('Link kopieren', () => void kopiere(adresse()).then(ok => {
    if (!ok) { linkfeld.hidden = false; linkfeld.value = adresse(); linkfeld.focus(); linkfeld.select(); k.hinweis('Der Browser erlaubt kein Kopieren. Der Link ist markiert, kopiere ihn von Hand.'); return; }
    setze(kopieren.querySelector('.kt')!, 'Link kopiert'); kopieren.classList.add('erledigt'); clearTimeout(uhr); uhr = window.setTimeout(() => { setze(kopieren.querySelector('.kt')!, 'Link kopieren'); kopieren.classList.remove('erledigt'); }, 2200);
  }), { cls: 'neben kopieren', icon: 'link' }); kopieren.prepend(icon('haken')); kopieren.setAttribute('aria-live', 'polite');
  const teilen = teile.knopf('Teilen', () => void navigator.share?.({ title: 'Loopline', text: `Fahr mit mir Loopline! Raum ${raum?.code}`, url: adresse() }).catch(() => {}), { cls: 'neben', icon: 'teilen' }); teilen.hidden = !('share' in navigator);
  const verlassen = teile.knopf('Verlassen', () => act.leave(), { id: 'leave', cls: 'neben', icon: 'raus', sound: 'back' }), einstellungen = teile.knopf('', () => k.einstellungen(), { cls: 'neben rund', icon: 'regler', label: 'Einstellungen' }), garage = teile.knopf('Garage', () => k.garage(), { cls: 'neben garagenknopf' }), gBild = autoBild(); garage.append(gBild.el);
  const codeBlock = h('div', 'codeblock', h('span', 'klein', 'Raumcode'), code);
  const kopf = h('header', 'lobbykopf', codeBlock, h('div', 'knoepfe', kopieren, teilen, linkfeld), h('div', 'knoepfe rechts', garage, einstellungen, verlassen));
  // ---------- Startaufstellung ----------
  const spuren = Array.from({ length: MAX_PLAYERS }, () => {
    const bild = autoBild(), name = h('b', 'name'), auto = h('span', 'auto'), marken = h('span', 'marken'), stand = h('span', 'stand'), lampe = h('i', 'lampe');
    const li = h('li', 'spur', h('i', 'streifen'), h('span', 'bildplatz', bild.el), h('span', 'wer', name, h('span', 'wz', auto, marken)), h('span', 'zustand', stand, lampe)); return { li, bild, name, auto, marken, stand };
  });
  const anzahl = h('span', 'klein'), aufstellung = h('div', 'aufstellung', h('div', 'titelzeile', h('h2', '', 'Startaufstellung'), anzahl), h('ul', 'spuren', ...spuren.map(s => s.li)));
  // ---------- Strecke ----------
  const strecken = PLAY_TRACKS.filter(t => TRACK_DEFS[t]).map(id => {
    const b = h('button', 'strecke'); b.type = 'button'; b.setAttribute('role', 'radio'); const bild = h('img'); bild.src = `${import.meta.env.BASE_URL}ui/strecke-${id}.webp`; bild.alt = ''; bild.draggable = false; bild.width = 640; bild.height = 360;
    const [stufe, wort] = SCHWER[id] ?? [1, '']; const n = TRACK_DEFS[id].pieces.filter(p => p.t === 'loop').length, sprung = TRACK_DEFS[id].pieces.some(p => p.t === 'jump');
    const balken = h('span', 'stufe', ...[1, 2, 3].map(i => h('i', i <= stufe ? 'an' : '')));
    b.append(bild, h('span', 'st', h('b', '', TRACK_DEFS[id].name), h('span', 'details', balken, h('span', '', wort), h('span', '', `${ZAHL[n] ?? n} Looping${n > 1 ? 's' : ''}${sprung ? ', ein Sprung' : ''}`))));
    b.addEventListener('click', () => { if (!ich || raum?.track === id) return; teile.ton('toggle'); act.host({ track: id }); }); return { id, b };
  });
  const werWaehlt = h('span', 'klein'), runden = teile.wahl<number>('Runden', LAP_CHOICES.map(n => ({ w: n, t: `${n} Runden` })), 3, n => act.host({ laps: n }));
  const reihe = h('div', 'strecken', ...strecken.map(s => s.b)); reihe.setAttribute('role', 'radiogroup'); reihe.setAttribute('aria-label', 'Strecke');
  const wahl = h('div', 'streckenwahl', h('div', 'titelzeile', h('h2', '', 'Strecke'), werWaehlt), reihe, runden.el);
  // ---------- Fuß ----------
  const status = h('p', 'status'); status.setAttribute('role', 'status'); status.id = 'll-grund';
  const bereit = teile.knopf('Bereit', () => { const an = !raum?.players.find(p => p.slot === du)?.ready; teile.ton(an ? 'ready' : 'toggle'); act.ready(an); }, { id: 'ready', cls: 'neben bereit', icon: 'haken', sound: null });
  const los = teile.haupt('Rennen starten', () => act.start(), { id: 'start', sound: 'start' }); los.setAttribute('aria-describedby', 'll-grund');
  const el = h('section', 'ansicht lobby', h('div', 'rahmen', kopf, h('div', 'mitte', aufstellung, wahl), h('footer', 'fuss', status, bereit, los))); el.setAttribute('aria-label', 'Lobby');

  function grund(r: RoomInfo): string {
    if (r.phase === 'race') return 'Das Rennen wird geladen …';
    if (r.players.length < 2) return 'Es fehlt noch jemand. Schick den Link oder den Code an deine Freunde.';
    const weg = r.players.filter(p => !p.connected), fehlt = r.players.filter(p => p.slot !== r.host && !p.ready && p.connected);
    if (weg.length) return `${liste(weg.map(p => p.name))} ${weg.length > 1 ? 'sind' : 'ist'} gerade getrennt.`;
    if (fehlt.length) return fehlt.length === 1 && fehlt[0].slot === du ? 'Alle warten auf dich.' : `Noch nicht bereit: ${liste(fehlt.map(p => (p.slot === du ? 'du' : p.name)))}`;
    return '';
  }
  return {
    el,
    raum(r: RoomInfo, you: number): void {
      raum = r; du = you; ich = r.host === you; const mein = r.players.find(p => p.slot === you), gast = r.players.find(p => p.slot === r.host);
      setze(code, r.code); code.setAttribute('aria-label', [...r.code].join(' ')); if (!linkfeld.hidden) linkfeld.value = adresse();
      setze(anzahl, `${r.players.length} von ${MAX_PLAYERS}`);
      spuren.forEach((s, i) => {
        const p = r.players.find(q => q.slot === i); s.li.classList.toggle('frei', !p); s.li.classList.toggle('du', i === you && !!p); s.li.classList.toggle('bereit', !!p?.ready && p.connected); s.li.classList.toggle('getrennt', !!p && !p.connected);
        if (!p) { setze(s.name, 'Freier Platz'); setze(s.auto, ''); s.marken.replaceChildren(); setze(s.stand, ''); return; }
        s.li.style.setProperty('--f', p.color); setze(s.name, p.name); s.name.classList.toggle('lang', p.name.length > 11); setze(s.auto, AUTO_NAMEN[p.car]); s.bild.zeige(p.car, p.color);
        const m = [i === you ? 'Du' : '', i === r.host ? 'Gastgeber' : ''].filter(Boolean).join('|'); if (s.marken.dataset.m !== m || !s.marken.childElementCount) { s.marken.dataset.m = m; s.marken.replaceChildren(...m.split('|').filter(Boolean).map(t => h('em', '', t))); }
        setze(s.stand, !p.connected ? 'Getrennt' : p.ready ? 'Bereit' : 'Nicht bereit');
      });
      if (mein) gBild.zeige(mein.car, mein.color);
      for (const s of strecken) { const an = s.id === r.track; s.b.setAttribute('aria-checked', String(an)); s.b.setAttribute('aria-disabled', String(!ich && !an)); s.b.tabIndex = ich ? 0 : -1; }
      wahl.classList.toggle('nurzusehen', !ich); setze(werWaehlt, ich ? '' : `${gast?.name ?? 'Der Gastgeber'} wählt`); runden.setze(r.laps); runden.sperre(!ich);
      const g = grund(r), frei = !g; setze(status, g || (ich ? (mein?.ready ? 'Alle sind bereit.' : 'Deine Mitfahrer sind bereit.') : `Alle sind bereit. ${gast?.name ?? 'Der Gastgeber'} startet das Rennen.`)); status.classList.toggle('gut', frei);
      los.hidden = !ich; los.setAttribute('aria-disabled', String(!frei));
      bereit.setAttribute('aria-pressed', String(!!mein?.ready)); bereit.classList.toggle('haupt2', !ich && !mein?.ready);
      el.classList.toggle('laedt', r.phase === 'race');
    },
    schliessen(): void { linkfeld.hidden = true; },
  };
}
const liste = (n: string[]) => (n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} und ${n.at(-1)}`);

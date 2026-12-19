import type { PlayerInfo } from '../../shared/protocol.ts';
import { newFrame, type Track } from '../../shared/track/track.ts';
import type { Hud } from '../contracts.ts';
import { h, RUHIG, svg } from './dom.ts';
import { AUTO_NAMEN } from './autos.ts';

const N = 1024, textfeld = (cls: string, start = '') => { const t = document.createTextNode(start); return { t, el: h('span', cls, t) }; };
/**
 * Rennanzeige. hud() kommt 30-mal pro Sekunde: Alle Werte werden als ganze Zahlen gemerkt, ins Dokument geht nur, was sich
 * geändert hat. Die Punkte der Karte holen ihre Position aus einer fertigen Tabelle, pro Aufruf entsteht kein Objekt.
 */
export function bauAnzeige() {
  // ---------- oben links: Platz und Runde ----------
  const platz = textfeld('platzzahl', '1'), von = textfeld('von', '/4'), runde = textfeld('wert', '1'), runden = textfeld('von', '/3');
  const links = h('div', 'ecke ol', h('div', 'platz', platz.el, von.el), h('div', 'rundenzeile', h('span', 'was', 'Runde'), h('span', '', runde.el, runden.el)));
  // ---------- oben rechts: Zeiten ----------
  const zeit = textfeld('zeit', '0:00,0'), beste = textfeld('wert', '–'), rechts = h('div', 'ecke or', zeit.el, h('div', 'beste', h('span', 'was', 'Beste'), beste.el));
  // ---------- unten links: Karte ----------
  const punkte = [0, 1, 2, 3].map(() => { const e = h('div', 'punkt', h('i')); e.hidden = true; return e; });
  const form = svg('<svg viewBox="0 0 100 100"><path class="rand"/><path class="bahn"/><path class="ziel"/></svg>'), karte = h('div', 'karte'); karte.append(form, ...punkte); karte.setAttribute('aria-hidden', 'true');
  // ---------- unten rechts: Tempo ----------
  const tempo = textfeld('tempozahl', '0'), grenze = h('i'), grenztext = h('span', 'was grenztext', 'Zu schnell'), unten = h('div', 'ecke ur', h('div', 'tempo', tempo.el, h('span', 'was', 'km/h')), h('div', 'grenze', grenze), grenztext);
  const rand = h('div', 'gefahrenrand');
  // ---------- Ampel, Meldungen ----------
  const lampen = [0, 1, 2].map(() => h('i')), ampel = h('div', 'ampel', ...lampen); ampel.setAttribute('role', 'img');
  const bandText = h('span'), band = h('div', 'band', bandText); band.setAttribute('role', 'status');
  const abflug = h('div', 'abflug', h('b', '', 'Abflug!'), h('span', '', 'Gleich stehst du wieder auf der Bahn.'), h('div', 'frist', h('i')));
  const netz = h('div', 'netz', h('i', 'kringel'), h('span', '', 'Die Verbindung stockt')); netz.setAttribute('role', 'status');
  const ins = h('div', 'ziel', 'Im Ziel'); ins.setAttribute('role', 'status');
  const el = h('section', 'ansicht rennen', h('div', 'schatten'), rand, links, rechts, karte, unten, abflug, ins); el.setAttribute('aria-label', 'Rennen');
  // ---------- Vorstellung vor dem Start ----------
  const iName = h('h2'), iRunden = h('p'), iFahrer = h('ul'), intro = h('section', 'ansicht intro', h('div', 'tafel', iRunden, iName, iFahrer)); intro.setAttribute('aria-label', 'Streckenvorstellung');

  let vPlatz = -1, vAnzahl = -1, vRunde = -1, vRunden = -1, vZeit = -1, vBeste = -2, vTempo = -1, vGefahr = -1, vFlug = false, vZiel = false, vStockt = false, vPunkte = 0, bandUhr = 0;
  const vOrt = [-1, -1, -1, -1], vFarbe = ['', '', '', ''], vIch = [false, false, false, false];
  let orte: string[] = [];
  const zwei = (n: number) => (n < 10 ? '0' : '') + n;
  return {
    el, intro, ampel, band, netz,
    hud(d: Hud): void {
      if (d.place !== vPlatz) { const neu = vPlatz > 0, hoch = d.place < vPlatz; vPlatz = d.place; platz.t.data = String(d.place); if (neu && !RUHIG.matches) platz.el.animate([{ transform: `translateY(${hoch ? 18 : -18}%)`, opacity: 0.2 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
      if (d.count !== vAnzahl) { vAnzahl = d.count; von.t.data = '/' + d.count; }
      if (d.lap !== vRunde) { vRunde = d.lap; runde.t.data = String(d.lap); }
      if (d.laps !== vRunden) { vRunden = d.laps; runden.t.data = '/' + d.laps; }
      const z = Math.floor(d.time * 10 + 1e-6); if (z !== vZeit) { vZeit = z; const s = Math.floor(z / 10); zeit.t.data = Math.floor(s / 60) + ':' + zwei(s % 60) + ',' + (z % 10); }
      const b = d.best === null ? -1 : Math.floor(d.best * 100 + 1e-6); if (b !== vBeste) { vBeste = b; if (b < 0) beste.t.data = '–'; else { const s = Math.floor(b / 100); beste.t.data = Math.floor(s / 60) + ':' + zwei(s % 60) + ',' + zwei(b % 100); } }
      if (d.kmh !== vTempo) { vTempo = d.kmh; tempo.t.data = String(d.kmh); }
      const g = Math.round(Math.min(1, d.danger) * 20); if (g !== vGefahr) { if (g >= 10 !== vGefahr >= 10) unten.classList.toggle('heiss', g >= 10); vGefahr = g; grenze.style.transform = `scaleX(${g / 20})`; rand.style.opacity = String(g <= 6 ? 0 : (g - 6) / 14); }
      if (d.crashed !== vFlug) { vFlug = d.crashed; abflug.classList.toggle('an', vFlug); }
      if (d.finished !== vZiel) { vZiel = d.finished; ins.classList.toggle('an', vZiel); }
      if (d.stalled !== vStockt) { vStockt = d.stalled; netz.classList.toggle('an', vStockt); }
      const n = Math.min(4, d.dots.length); if (n !== vPunkte) { for (let i = 0; i < 4; i++) punkte[i].hidden = i >= n; vPunkte = n; }
      if (orte.length) for (let i = 0; i < n; i++) {
        const p = d.dots[i], o = Math.floor(p.at * N) % N, e = punkte[i];
        if (o !== vOrt[i]) { vOrt[i] = o; e.style.transform = orte[o]; }
        if (p.color !== vFarbe[i]) { vFarbe[i] = p.color; e.style.setProperty('--f', p.color); }
        if (p.me !== vIch[i]) { vIch[i] = p.me; e.classList.toggle('ich', p.me); }
      }
    },
    neu(): void { vPlatz = vRunde = vZeit = vTempo = vGefahr = -1; vBeste = -2; vFlug = vZiel = false; abflug.classList.remove('an'); ins.classList.remove('an'); netz.classList.remove('an'); vStockt = false; rand.style.opacity = '0'; },
    karte(t: Track): void {
      const f = newFrame(), x: number[] = [], y: number[] = []; let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (let i = 0; i < N; i++) { t.frame((i / N) * t.length, f); x.push(f.px); y.push(f.pz); x0 = Math.min(x0, f.px); x1 = Math.max(x1, f.px); y0 = Math.min(y0, f.pz); y1 = Math.max(y1, f.pz); }
      const m = 86 / Math.max(x1 - x0, y1 - y0), ax = 50 - ((x0 + x1) / 2) * m, ay = 50 - ((y0 + y1) / 2) * m;
      orte = x.map((v, i) => `translate(${(v * m + ax).toFixed(2)}%,${(y[i] * m + ay).toFixed(2)}%)`); vOrt.fill(-1);
      const weg = `M${x.filter((_, i) => i % 4 === 0).map((v, i) => `${(v * m + ax).toFixed(1)} ${(y[i * 4] * m + ay).toFixed(1)}`).join('L')}Z`;
      form.querySelector('.rand')!.setAttribute('d', weg); form.querySelector('.bahn')!.setAttribute('d', weg);
      t.frame(0, f); const zx = f.px * m + ax, zy = f.pz * m + ay; form.querySelector('.ziel')!.setAttribute('d', `M${zx - f.rx * 4.2} ${zy - f.rz * 4.2}L${zx + f.rx * 4.2} ${zy + f.rz * 4.2}`);
    },
    lichter(n: number): void { ampel.classList.toggle('an', n >= 0); ampel.classList.toggle('los', n === 4); lampen.forEach((l, i) => l.classList.toggle('an', n === 4 || i < n)); ampel.setAttribute('aria-label', n === 4 ? 'Grün' : n > 0 ? `${n} rote Lampen` : 'Ampel'); },
    melde(text: string, ton: 'good' | 'bad' | 'plain'): void { clearTimeout(bandUhr); bandText.textContent = text; band.className = `band an ${ton}`; bandUhr = window.setTimeout(() => band.classList.remove('an'), 2200); },
    vorstellen(strecke: string, n: number, spieler: PlayerInfo[]): void {
      iName.textContent = strecke; iRunden.textContent = `${n} Runden`;
      iFahrer.replaceChildren(...spieler.map(p => { const s = h('i'); s.style.background = p.color; return h('li', '', s, h('b', '', p.name), h('span', '', AUTO_NAMEN[p.car])); }));
    },
  };
}

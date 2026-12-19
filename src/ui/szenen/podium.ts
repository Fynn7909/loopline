import * as THREE from 'three';
import type { RoomInfo } from '../../../shared/protocol.ts';
import { TRACK_DEFS } from '../../../shared/track/defs.ts';
import type { ResultRow } from '../../contracts.ts';
import { taste, type Blick, type Szene } from '../buehne.ts';
import { h, zeit } from '../dom.ts';
import * as K from '../kit.ts';
import { sperre } from '../teile.ts';
import type { Zeug } from './zeug.ts';
const { C, setz } = K;

/** Siegerehrung: Podest mit den echten Autos (baut view.showPodium), daneben die Ergebnistafel. Steht auf jeder Strecke am Podestplatz. */
export function bauPodium(z: Zeug) {
  const { b, teile, act } = z, g = new THREE.Group(), tafel = new THREE.Group(), Y = new THREE.Vector3(0, 1, 0); g.add(tafel); let raum: RoomInfo | null = null, du = -1, reihen: ResultRow[] = [];
  const male: K.Male = (x, w) => {
    x.fillStyle = C.gelb; x.fillRect(0, 0, w, 20); if (!raum) return; K.schrift(x, `${TRACK_DEFS[raum.track]?.name ?? ''}, ${raum.laps} Runden`, 0.9, 2.7, 0.5, 'Rubik');
    reihen.forEach((r, i) => {
      const y = 3.85 + i * 1.06, p = raum!.players.find(q => q.slot === r.slot); x.globalAlpha = p ? 1 : 0.45; if (r.me) { x.fillStyle = '#fff'; x.fillRect(0.5, y - 0.51, w - 1, 1.02); } x.fillStyle = r.color; x.fillRect(1.6, y - 0.32, 0.32, 0.64); x.lineWidth = 0.04; x.strokeStyle = C.tinte; x.strokeRect(1.6, y - 0.32, 0.32, 0.64);
      K.schrift(x, r.finished ? String(r.place) : '–', 0.85, y + 0.03, 0.95, 'Gothic'); K.schrift(x, r.name, 2.2, y, 0.9, 'Gochi', C.tinte, 'left', 2.75); K.schrift(x, r.finished ? zeit(r.time) : 'nicht im Ziel', 7.15, y, 0.5, 'Rubik', C.tinte, 'right', 2.1); K.schrift(x, `${r.crashes} ${r.crashes === 1 ? 'Abflug' : 'Abflüge'}`, w - 1.25, y, 0.36, 'Rubik', C.tinte, 'right');
      x.beginPath(); x.arc(w - 0.85, y, 0.24, 0, 7); x.lineWidth = 0.07; x.strokeStyle = C.tinte; x.stroke(); if (p?.again) { x.fillStyle = C.gruen; x.fill(); x.beginPath(); x.moveTo(w - 0.96, y); x.lineTo(w - 0.87, y + 0.1); x.lineTo(w - 0.73, y - 0.11); x.strokeStyle = '#fff'; x.stroke(); } x.globalAlpha = 1;
    });
    const schnell = reihen.filter(r => r.best !== null).sort((a, c) => a.best! - c.best!)[0]; if (schnell) K.schrift(x, `Schnellste Runde: ${schnell.name}, ${zeit(schnell.best)}`, 0.9, 8.1, 0.4, 'Rubik', C.tinte, 'left', w - 1.8);
    const ja = raum.players.filter(p => p.again).length, gast = raum.players.find(p => p.slot === raum!.host); K.schrift(x, raum.phase === 'race' ? 'Die Strecke wird aufgebaut …' : ja ? `${ja} von ${raum.players.length} wollen Revanche.` : raum.host === du ? 'Noch eine Runde?' : `${gast?.name ?? 'Der Gastgeber'} kann euch zur Lobby bringen.`, 0.9, 8.68, 0.4, 'Rubik', C.tinte, 'left', w - 1.8);
  };
  const brett = K.pappe(10.4, 13.4, 0.5, 0.3, '#e0a400', male); brett.position.y = 7; tafel.add(brett); let titel: K.Text3 | null = null;
  const hin = (d: K.Knopf, x: number, y: number) => { d.o.position.set(x, y, 0.5); brett.add(d.o); return d; };
  const kRev = hin(K.knopf('Revanche!', 9, 2, C.rot, { g: 1, r: 0.95, d: 0.8, sockel: C.tinte }), 0, -3.6), kLob = hin(K.knopf('Zur Lobby', 4.4, 1.3, C.blau, { g: 0.56 }), -2.4, -5.75), kEin = hin(K.knopf('Einpacken', 4.4, 1.3, C.weiss, { g: 0.56, schrift: C.tinte }), 2.4, -5.75);
  const nochmal = teile.knopf('Revanche', () => act.again(!raum?.players.find(p => p.slot === du)?.again), { id: 'again', sound: 'ready' }), lobby = teile.knopf('Zur Lobby', () => act.toLobby(), { id: 'tolobby' }), raus = teile.knopf('Einpacken: Raum verlassen', () => act.leave(), { id: 'leave', sound: 'back' });
  const tape = K.streifen('Eine Runde Applaus!', 8.6, 1.4, 0.95); g.add(tape); const el = h('section', 'ansicht', nochmal, lobby, raus); el.setAttribute('aria-label', 'Ergebnis'); K.schatten(g);
  const w = (x: number, y: number, t: number) => new THREE.Vector3(x, y, t).applyAxisAngle(Y, g.rotation.y).add(g.position).toArray(); let quer: Blick, hochB: Blick;
  const ort = () => { const { pos, yaw } = b.v.env.podium; g.position.copy(pos); g.rotation.y = Math.PI / 2 - yaw; quer = { von: w(3.6, 7.5, 29), ziel: w(5.4, 5.9, 0), fov: 37, schwenk: 0.12, hub: 1.5, format: 1.72 }; hochB = { von: w(0, 13, 30), ziel: w(0, 9.2, 0), fov: 55, schwenk: 0.08, hub: 1, format: 0.5 }; };
  ort();
  const szene: Szene = {
    el, gruppe: g, ort: 'podest', blick: hoch => (hoch ? hochB : quer), an: ort,
    lage(hoch) { if (hoch) { setz(tafel, 0, 5.6, -4.2); setz(tape, 0, 4.9, 2, -0.1, 0, 0.04); } else { setz(tafel, 13.6, 0, 2, 0, -0.35); setz(tape, -3.4, 9.8, 1, 0, 0, 0.05); } },
    tasten: [taste(nochmal, kRev), taste(lobby, kLob), taste(raus, kEin)],
  };
  const neu = () => { brett.male(male); const r = raum; if (!r) return; const an = !!r.players.find(p => p.slot === du)?.again, bin = r.host === du; kRev.text(an ? 'Warte kurz' : 'Revanche!'); kRev.farbe(an ? C.gruen : C.rot); nochmal.setAttribute('aria-pressed', String(an)); sperre(nochmal, r.phase === 'race'); lobby.hidden = !bin; kLob.o.visible = bin; kEin.o.position.x = bin ? 2.4 : 0; };
  return Object.assign(szene, {
    erstes: () => nochmal,
    raum(r: RoomInfo, you: number): void { raum = r; du = you; if (reihen.length) neu(); },
    zeige(rows: ResultRow[]): void {
      reihen = rows; const ich = rows.find(r => r.me), s = rows[0]; titel?.removeFromParent(); const satz = ich && !ich.finished ? 'Nicht im Ziel' : s?.me ? 'Du gewinnst!' : s && K.kann(s.name) ? `${s.name} gewinnt!` : 'Siegerehrung';
      titel = K.text(satz, { g: 1, d: 0.35, farbe: C.weiss, seite: C.rot, fase: 0.04 }); titel.scale.setScalar(Math.min(1, 9.6 / titel.breite)); titel.position.set(0, 5.35, 0.5); titel.castShadow = true; brett.add(titel);
      tape.schreibe(ich?.place === 1 && ich.finished ? 'Eine Runde Applaus!' : ich?.finished ? `Platz ${ich.place} für dich!` : 'Nächstes Mal klappt es!'); neu();
    },
  });
}

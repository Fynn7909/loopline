import * as THREE from 'three';
import { PUNKTE, streckenVon, type RoomInfo } from '../../../shared/protocol.ts';
import { TRACK_DEFS } from '../../../shared/track/defs.ts';
import type { ResultRow } from '../../contracts.ts';
import { taste, type Blick, type Szene } from '../buehne.ts';
import { h, RUHIG, zeit } from '../dom.ts';
import * as K from '../kit.ts';
import { sperre } from '../teile.ts';
import type { Zeug } from './zeug.ts';
const { C, setz } = K;

/** Siegerehrung: Podest mit den echten Autos (baut view.showPodium), daneben die Ergebnistafel. Steht auf jeder Strecke am Podestplatz. */
export function bauPodium(z: Zeug) {
  const { b, teile, act } = z, g = new THREE.Group(), tafel = new THREE.Group(), Y = new THREE.Vector3(0, 1, 0); g.add(tafel); let raum: RoomInfo | null = null, du = -1, reihen: ResultRow[] = [];
  // Sobald das nächste Rennen lädt, steht im Raum schon dessen Strecke. Die Tafel bleibt beim gefahrenen Rennen (`war`).
  let war: RoomInfo | null = null; const gesamt = (r: ResultRow) => war?.cup?.punkte[r.slot] ?? 0, dazu = (r: ResultRow) => (r.finished || raum?.players.find(p => p.slot === r.slot)?.bot ? PUNKTE[r.place - 1] ?? 0 : 0);
  /** Im Grand Prix nach Gesamtpunkten, sonst nach Zieleinlauf. */
  const folge = () => (war?.cup ? [...reihen].sort((a, c) => gesamt(c) - gesamt(a) || a.place - c.place) : reihen);
  const male: K.Male = (x, w) => {
    x.fillStyle = C.gelb; x.fillRect(0, 0, w, 20); if (!raum || !war) return; const cup = war.cup, rang = folge(); K.schrift(x, cup ? `${cup.ende ? 'Endstand' : 'Gesamtstand'} nach Rennen ${cup.runde} von ${cup.von}: ${TRACK_DEFS[war.track]?.name ?? ''}` : `${TRACK_DEFS[war.track]?.name ?? ''}, ${war.laps} Runden`, 0.9, 2.7, 0.5, 'Rubik', C.tinte, 'left', w - 1.8);
    rang.forEach((r, i) => {
      const y = 3.85 + i * 1.06, p = raum!.players.find(q => q.slot === r.slot); x.globalAlpha = p ? 1 : 0.45; if (r.me) { x.fillStyle = '#fff'; x.fillRect(0.5, y - 0.51, w - 1, 1.02); } x.fillStyle = r.color; x.fillRect(1.6, y - 0.32, 0.32, 0.64); x.lineWidth = 0.04; x.strokeStyle = C.tinte; x.strokeRect(1.6, y - 0.32, 0.32, 0.64);
      K.schrift(x, r.name, 2.2, y, 0.9, 'Gochi', C.tinte, 'left', cup ? 4.2 : 3.7);
      if (cup) { const platz = 1 + rang.filter(q => gesamt(q) > gesamt(r)).length; K.schrift(x, String(platz), 0.85, y + 0.03, 0.95, 'Gothic'); K.schrift(x, `+${dazu(r)}`, 7.4, y, 0.5, 'Rubik', dazu(r) ? '#1f6e3c' : C.tinte, 'right'); K.schrift(x, `${gesamt(r)} Punkte`, w - 1.3, y, 0.54, 'Rubik', C.tinte, 'right', 2.8); }
      else { K.schrift(x, r.finished ? String(r.place) : '–', 0.85, y + 0.03, 0.95, 'Gothic'); K.schrift(x, r.finished ? zeit(r.time) : 'nicht im Ziel', 8.3, y, 0.5, 'Rubik', C.tinte, 'right', 2.1); K.schrift(x, `${r.crashes} ${r.crashes === 1 ? 'Abflug' : 'Abflüge'}`, w - 1.25, y, 0.36, 'Rubik', C.tinte, 'right'); }
      x.globalAlpha = 1; if (p?.bot) return; x.beginPath(); x.arc(w - 0.85, y, 0.24, 0, 7); x.lineWidth = 0.07; x.strokeStyle = C.tinte; x.stroke(); if (p?.again) { x.fillStyle = C.gruen; x.fill(); x.beginPath(); x.moveTo(w - 0.96, y); x.lineTo(w - 0.87, y + 0.1); x.lineTo(w - 0.73, y - 0.11); x.strokeStyle = '#fff'; x.stroke(); } x.globalAlpha = 1;
    });
    const schnell = reihen.filter(r => r.best !== null).sort((a, c) => a.best! - c.best!)[0]; if (schnell) K.schrift(x, `Schnellste Runde: ${schnell.name}, ${zeit(schnell.best)}`, 0.9, 8.1, 0.4, 'Rubik', C.tinte, 'left', w - 1.8);
    const menschen = raum.players.filter(p => !p.bot), ja = menschen.filter(p => p.again).length, gast = raum.players.find(p => p.slot === raum!.host); K.schrift(x, raum.phase === 'race' ? 'Die Strecke wird aufgebaut …' : ja ? `${ja} von ${menschen.length} ${cup ? 'sind startklar.' : 'wollen Revanche.'}` : cup && !cup.ende ? `Als Nächstes: ${TRACK_DEFS[streckenVon(war.modus)[cup.runde]]?.name ?? ''}` : raum.host === du ? (cup ? 'Noch ein Grand Prix?' : 'Noch eine Runde?') : `${gast?.name ?? 'Der Gastgeber'} kann euch zur Lobby bringen.`, 0.9, 8.68, 0.4, 'Rubik', C.tinte, 'left', w - 1.8);
  };
  const brett = K.pappe(11.8, 13.4, 0.5, 0.3, '#e0a400', male); brett.position.y = 7; tafel.add(brett); let titel: K.Text3 | null = null, titelText = '';
  const hin = (d: K.Knopf, x: number, y: number) => { d.o.position.set(x, y, 0.5); brett.add(d.o); return d; };
  const kRev = hin(K.knopf('Revanche!', 9, 2, C.rot, { g: 1, r: 0.95, d: 0.8, sockel: C.tinte }), 0, -3.6), kLob = hin(K.knopf('Zur Lobby', 4.4, 1.3, C.blau, { g: 0.56 }), -2.4, -5.75), kEin = hin(K.knopf('Einpacken', 4.4, 1.3, C.weiss, { g: 0.56, schrift: C.tinte }), 2.4, -5.75);
  const nochmal = teile.knopf('Revanche', () => act.again(!raum?.players.find(p => p.slot === du)?.again), { id: 'again', sound: 'ready' }), lobby = teile.knopf('Zur Lobby', () => act.toLobby(), { id: 'tolobby' }), raus = teile.knopf('Einpacken: Raum verlassen', () => act.leave(), { id: 'leave', sound: 'back' });
  const tape = K.streifen('Eine Runde Applaus!', 8.6, 1.4, 0.95); g.add(tape);
  // Gesamtsieg: Pokal und Konfetti. Frisch Freigeschaltetes klebt als eigener Streifen darunter.
  const pokal = new THREE.Group(), gold = new THREE.MeshStandardMaterial({ color: '#f0b429', metalness: 1, roughness: 0.2 }), kelch = new THREE.Mesh(new THREE.LatheGeometry(([[0, 1.35], [0.35, 1.4], [0.95, 2], [1.2, 2.9], [1.28, 3.7], [1.36, 3.72], [1.36, 3.6], [1.2, 3.5], [0.9, 2.3], [0, 1.9]] as const).map(([a, c]) => new THREE.Vector2(a, c)), 48), gold), stiel = new THREE.Mesh(new THREE.LatheGeometry(([[0, 0.6], [0.72, 0.6], [0.62, 0.78], [0.22, 0.95], [0.18, 1.2], [0.4, 1.42], [0, 1.42]] as const).map(([a, c]) => new THREE.Vector2(a, c)), 40), gold), fuss = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.95, 0.6, 40), K.plastik(C.tinte)); fuss.position.y = 0.3; gold.side = THREE.DoubleSide;
  for (const s of [-1, 1]) { const henkel = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.11, 14, 32, Math.PI * 1.15), gold); setz(henkel, s * 1.22, 2.85, 0, 0, 0, s > 0 ? -Math.PI * 0.62 : Math.PI * 0.47); pokal.add(henkel); } pokal.add(kelch, stiel, fuss); pokal.scale.setScalar(0.62); pokal.position.z = 4.8; g.add(pokal);
  const konf = K.konfetti(); g.add(konf); const neuG = new THREE.Group(), neuBand = K.streifen('', 9, 1.15, 0.74, C.gelb), neuStern = K.stern('Neu!', 1.05, C.rot, C.weiss); setz(neuStern, -5.4, 0.2, 0.2, 0, 0, 0.2); neuG.add(neuBand, neuStern); g.add(neuG); let neues: string[] = [], feier = false, t0 = 0;
  const el = h('section', 'ansicht', nochmal, lobby, raus); el.setAttribute('aria-label', 'Ergebnis'); K.schatten(g);
  const w = (x: number, y: number, t: number) => new THREE.Vector3(x, y, t).applyAxisAngle(Y, g.rotation.y).add(g.position).toArray(); let quer: Blick, hochB: Blick;
  const ort = () => { const { pos, yaw } = b.v.env.podium; g.position.copy(pos); g.rotation.y = Math.PI / 2 - yaw; quer = { von: w(3.6, 7.5, 29), ziel: w(5.4, 5.9, 0), fov: 37, schwenk: 0.12, hub: 1.5, format: 1.72 }; hochB = { von: w(0, 13, 30), ziel: w(0, 9.2, 0), fov: 55, schwenk: 0.08, hub: 1, format: 0.5 }; };
  ort();
  const szene: Szene = {
    el, gruppe: g, ort: 'podest', blick: hoch => (hoch ? hochB : quer), an: ort,
    lage(hoch) { if (hoch) { setz(tafel, 0, 5.7, -4.2); tafel.scale.setScalar(1.3); setz(tape, 0, 4.9, 2, -0.1, 0, 0.04); setz(neuG, 0.6, 0.3, 7, -0.1, 0, -0.03); konf.position.set(0, 10, 2); } else { setz(tafel, 14, 0, 2, 0, -0.35); tafel.scale.setScalar(1); setz(tape, -3.4, 9.8, 1, 0, 0, 0.05); setz(neuG, -3.2, 8.2, 1.4, 0, 0, -0.02); konf.position.set(2, 8, 1); } },
    lauf(dt, t) { t0 += dt; neuG.visible = neues.length > 0 && t0 > 0.8; if (neuG.visible) neuG.scale.setScalar(RUHIG.matches ? 1 : Math.min(1, (t0 - 0.8) / 0.25)); if (feier) { pokal.rotation.y = Math.sin(t * 0.8) * 0.5; if (!RUHIG.matches) konf.lauf(t0); } },
    tasten: [taste(nochmal, kRev), taste(lobby, kLob), taste(raus, kEin)],
  };
  const neu = () => {
    const r = raum; if (!r || !war) return; brett.male(male); ueberschrift(); const cup = war.cup, an = !!r.players.find(p => p.slot === du)?.again, bin = r.host === du, wort = cup ? (cup.ende ? 'Neuer Grand Prix' : 'Nächstes Rennen') : 'Revanche!'; kRev.text(an ? 'Warte kurz' : wort); nochmal.setAttribute('aria-label', wort); kRev.farbe(an ? C.gruen : C.rot); nochmal.setAttribute('aria-pressed', String(an)); sperre(nochmal, r.phase === 'race'); lobby.hidden = !bin; kLob.o.visible = bin; kEin.o.position.x = bin ? 2.4 : 0;
  };
  return Object.assign(szene, {
    erstes: () => nochmal,
    raum(r: RoomInfo, you: number): void { raum = r; du = you; if (r.phase === 'results') war = r; if (reihen.length) neu(); },
    /** Was durch dieses Rennen in der Garage frei geworden ist. */
    neu(n: string[]): void { neues = n; if (n.length) neuBand.schreibe(`Für die Garage: ${n.join(', ')}`); },
    zeige(rows: ResultRow[]): void { reihen = rows; war = raum; t0 = 0; neues = []; titelText = ''; neu(); },
  });
  function ueberschrift(): void {
    const rows = reihen, ich = rows.find(r => r.me), s = rows[0], cup = war?.cup, erste = cup?.ende ? folge().filter((r, _, a) => gesamt(r) === gesamt(a[0])) : []; feier = erste.length > 0; pokal.visible = feier; konf.visible = feier && !RUHIG.matches;
    const satz = erste.length > 1 ? 'Gleichstand!' : erste.length ? (erste[0].me ? 'Du holst den Pokal!' : K.kann(erste[0].name) ? `${erste[0].name} holt den Pokal!` : 'Grand Prix vorbei!') : ich && !ich.finished ? 'Nicht im Ziel' : s?.me ? 'Du gewinnst!' : s && K.kann(s.name) ? `${s.name} gewinnt!` : 'Siegerehrung';
    const gp = ich ? 1 + folge().filter(r => gesamt(r) > gesamt(ich)).length : 0; tape.schreibe(feier && ich ? (gp > 1 ? `Platz ${gp} im Grand Prix!` : erste.length > 1 ? 'Geteilter Gesamtsieg!' : 'Gesamtsieg! Applaus!') : ich?.place === 1 && ich.finished ? 'Eine Runde Applaus!' : ich?.finished ? `Platz ${ich.place} für dich!` : 'Nächstes Mal klappt es!');
    if (satz === titelText) return; titelText = satz; titel?.removeFromParent(); titel = K.text(satz, { g: 1, d: 0.35, farbe: C.weiss, seite: C.rot, fase: 0.04 }); titel.scale.setScalar(Math.min(1, 11 / titel.breite)); titel.position.set(0, 5.35, 0.5); titel.castShadow = true; brett.add(titel);
  }
}

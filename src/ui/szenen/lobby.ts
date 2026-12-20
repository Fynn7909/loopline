import * as THREE from 'three';
import type { Stand } from '../../../shared/freischalten.ts';
import { MODI, STAERKEN, streckenVon, type PlayerInfo, type RoomInfo } from '../../../shared/protocol.ts';
import { LAP_CHOICES, MAX_PLAYERS } from '../../../shared/race.ts';
import { TRACK_DEFS } from '../../../shared/track/defs.ts';
import type { CarModel } from '../../contracts.ts';
import { taste, type Szene, type Taste } from '../buehne.ts';
import { h, kopiere, zeit } from '../dom.ts';
import * as K from '../kit.ts';
import { motiv } from '../motive.ts';
import { sperre } from '../teile.ts';
import type { Zeug } from './zeug.ts';
const { C, setz } = K;
const SCHWER: Record<string, string> = { kinderzimmer: 'leicht', wohnzimmer: 'mittel', kuestenring: 'schwer', zuckerland: 'leicht', vulkaninsel: 'mittel', weltraum: 'schwer' };
const mal = (n: number, eins: string, viele: string) => (n ? `${n} ${n > 1 ? viele : eins}` : '');
const SPUREN = [-14.5, -11.5, -8.5, -5.5], GRAU = '#a9a08c';
const liste = (n: string[]) => (n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} und ${n.at(-1)}`);

/** Lobby: Die Autos stehen schon auf der echten Bahn, davor liegen Streckenkartons, Rundenzahl und der große Startknopf. */
export async function bauLobby(z: Zeug) {
  const { b, teile, act } = z, g = new THREE.Group(), el = h('section', 'ansicht'), tasten: Taste[] = []; el.setAttribute('aria-label', 'Lobby');
  let raum: RoomInfo | null = null, du = -1, ich = false;
  const dazu = (k: HTMLElement, d: K.Druck) => { el.append(k); tasten.push(taste(k, d)); };
  // ---------- Raumcode aus Holzklötzen ----------
  const codeG = new THREE.Group(), klotzG = new THREE.Group(); codeG.add(klotzG); g.add(codeG); let codeJetzt = '';
  const zettel = K.streifen('', 15, 1.5, 0.95); g.add(zettel); const kLink = K.knopf('Link kopieren', 6.4, 1.6, C.blau, { g: 0.62 }); g.add(kLink.o);
  const adresse = () => `${location.origin}${location.pathname}#${raum?.code ?? ''}`; let uhr = 0;
  const handy = matchMedia('(pointer: coarse)').matches && 'share' in navigator; if (handy) kLink.text('Link teilen');
  const link = teile.knopf('Link zum Raum kopieren', () => {
    if (handy) { void navigator.share({ title: 'Loopline', text: `Fahr mit mir Loopline! Raum ${raum?.code}`, url: adresse() }).catch(() => {}); return; }
    void kopiere(adresse()).then(ok => { if (!ok) { z.hinweis(`Kopieren geht hier nicht. Der Link: ${adresse()}`); return; } kLink.text('Link kopiert!'); kLink.farbe(C.gruen); clearTimeout(uhr); uhr = window.setTimeout(() => { kLink.text('Link kopieren'); kLink.farbe(C.blau); }, 2200); });
  }); dazu(link, kLink);
  // ---------- Startaufstellung ----------
  const strahl = new THREE.MeshBasicMaterial({ map: K.leinwand(4, 2, (x, w, h) => { const a = x.createLinearGradient(0, 0, w, 0); a.addColorStop(0, '#fff2c8cc'); a.addColorStop(1, '#fff2c800'); x.fillStyle = a; x.beginPath(); x.moveTo(0, h * 0.32); x.lineTo(w, 0); x.lineTo(w, h); x.lineTo(0, h * 0.68); x.fill(); }).t, transparent: true, depthWrite: false, opacity: 0.75, blending: THREE.AdditiveBlending });
  const plaetze = Array.from({ length: MAX_PLAYERS }, (_, i) => {
    const x = 73 - Math.floor(i / 4) * 13, zz = SPUREN[i % 4], halt = new THREE.Group(), schild = K.pappe(7.2, 2.1, 0.12, 0.14, '#e9ddba', () => {}, { dichte: 90 }), licht = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.3), strahl), parkt = new THREE.Group(); parkt.position.set(x, 0.02, zz);
    halt.add(schild); setz(licht, x + 4.3, 0.09, zz, K.FLACH); licht.userData.ohne = true; g.add(halt, licht, parkt);
    // Gastgeber: freier Platz oder Bot. Jeder Druck schaltet weiter: leicht, mittel, schwer, raus.
    const k = teile.knopf('Bot dazu', () => { const q = raum?.players.find(p => p.slot === i); act.bot(i, q ? STAERKEN[STAERKEN.indexOf(q.staerke ?? 'schwer') + 1] ?? null : STAERKEN[0]); }, { sound: 'toggle' }); dazu(k, K.druck(halt, schild, 7.2, 2.1, 0.25, 0.15));
    return { k, halt, ort: [x - 6.6, 0.75, zz + 0.2] as const, schild, licht, parkt, auto: null as CarModel | null, car: '', n: 0, da: 0, bild: '' };
  });
  const faerbe = (a: CarModel, q?: PlayerInfo) => { if (q) { a.setColor(q.color); a.setDeko(q.deko); } };
  const parke = (i: number, q?: PlayerInfo) => {
    const p = plaetze[i], car = q?.car; if (p.car === (car ?? '')) { if (p.auto) faerbe(p.auto, q); return; } p.car = car ?? ''; const n = ++p.n;
    if (!car) { p.auto?.root.removeFromParent(); p.auto?.dispose(); p.auto = null; return; }
    void b.auto(car, q!.color).then(a => { if (p.n !== n) { a.dispose(); return; } p.auto?.root.removeFromParent(); p.auto?.dispose(); faerbe(a, raum?.players.find(q => q.slot === i)); K.schatten(a.root); p.parkt.add(a.root); p.auto = a; p.da = 0; });
  };
  // ---------- Spielart: zwei Schalter mit je zwei Tasten, quer auf eigener Tafel, hochkant auf dem großen Brett ----------
  const artG = new THREE.Group(), artTafel = K.pappe(11.6, 10, 0.4, 0.35, '#e0a400', (x, w, hh) => { x.fillStyle = C.gelb; x.fillRect(0, 0, w, hh); K.schrift(x, 'Was fahrt ihr?', 0.55, 0.95, 0.78, 'Bowlby', C.tinte, 'left', w - 1); }); artTafel.position.z = -0.4; artG.add(artTafel); g.add(artG);
  const arten = ([['Rennen', -2.7, 1.7, () => act.host({ modus: 'rennen' }), r => r.modus === 'rennen'], ['Chaos', 2.7, 1.7, () => act.host({ modus: 'chaos' }), r => r.modus === 'chaos'], ['Einzeln', -2.7, -0.95, () => act.host({ cup: false }), r => !r.cup], ['Grand Prix', 2.7, -0.95, () => act.host({ cup: true }), r => !!r.cup]] as [string, number, number, () => void, (r: RoomInfo) => boolean][]).map(([t, x, y, klick, an], i) => {
    const d = K.knopf(t, 5.1, 2.2, C.papier, { g: 0.74, schrift: C.tinte }); d.o.position.set(x, y, 0); artG.add(d.o); const k = teile.knopf(t, klick, { sound: 'toggle' }); dazu(k, d); return { d, k, an, f: i === 1 ? C.rot : C.tinte };
  });
  const artSatz = (r: RoomInfo) => [r.modus === 'chaos' ? 'Mit Items und fiesen Fallen.' : 'Ohne Items, nur Können zählt.', r.cup ? `Alle ${r.cup.von} Strecken, es gibt Punkte.` : 'Eine Strecke, ein Sieger.'];
  const satzQuer = K.aufdruck(10.6, 2.2, () => {}), satzHoch = K.aufdruck(7.4, 4.8, () => {}); setz(satzQuer, 0, -3.5, 0.03); setz(satzHoch, 9.6, 0.35, 0.03); artG.add(satzQuer, satzHoch);
  // ---------- Strecken, Runden ----------
  let beste: Stand['beste'] = {}; const ids = MODI.flatMap(m => streckenVon(m).filter(t => TRACK_DEFS[t]).map((id, i, alle) => ({ id, m, i, n: alle.length }))), bilder = await Promise.all(ids.map(({ id }) => K.ladeBild(`ui/strecke-${id}.webp`).catch(() => null)));
  const kartons = ids.map(({ id, m, i, n }, nr) => {
    const def = TRACK_DEFS[id], zahl = (f: (p: (typeof def.pieces)[number]) => boolean) => def.pieces.filter(f).length;
    const info = [mal(zahl(p => p.t === 'loop' && !p.vor), 'Looping', 'Loopings'), mal(zahl(p => p.t === 'loop' && !!p.vor), 'Korkenzieher', 'Korkenzieher'), mal(zahl(p => p.t === 'jump'), 'Sprung', 'Sprünge')].filter(Boolean), schwer = SCHWER[id] ?? '';
    const male = (f: string): K.Male => (x, w, h) => {
      const b = bilder[nr], hb = h * 0.56; x.fillStyle = f; x.fillRect(0, 0, w, h); if (b) x.drawImage(b, 0, 0, b.width, b.width * hb / w, 0, 0, w, hb); else motiv(id, x, w, hb);
      if (beste[id]) { x.fillStyle = C.papier; x.fillRect(0, hb - 0.7, 5.2, 0.7); K.schrift(x, `Beste Runde ${zeit(beste[id])}`, 0.35, hb - 0.32, 0.46, 'Rubik', C.tinte, 'left', 4.7); }
      if (schwer) { x.fillStyle = { leicht: C.gruen, mittel: C.gelb, schwer: C.rot }[schwer]!; x.beginPath(); x.roundRect(w - 2.5, 0.3, 2.2, 0.78, 0.2); x.fill(); K.schrift(x, schwer, w - 1.4, 0.72, 0.5, 'Rubik', schwer === 'mittel' ? C.tinte : C.weiss, 'center'); }
      K.schrift(x, def.name, 0.35, h * 0.675, 0.72, 'Bowlby', C.weiss, 'left', w - 0.7); K.schrift(x, info.slice(0, 2).join(', '), 0.35, h * 0.81, 0.44, 'Rubik', C.weiss, 'left', w - 0.6); K.schrift(x, info.slice(2).join(', '), 0.35, h * 0.915, 0.44, 'Rubik', C.weiss, 'left', w - 0.6);
    };
    const o = new THREE.Group(), inn = new THREE.Group(), hub = new THREE.Group(), rot = K.karton(7, 4.7, 1.3, male(C.rot), '#c8300f'), blau = K.karton(7, 4.7, 1.3, male(C.blau), '#0b5a94'); inn.add(rot, blau); hub.add(inn); o.add(hub); g.add(o); const nummer = K.stern(`${i + 1}.`, 1.05); setz(nummer, -2.9, 1.75, 1.4, 0, 0, 0.12); inn.add(nummer);
    const k = teile.knopf(`Strecke ${def.name}, ${[...info, schwer].join(', ')}`, () => act.host({ track: id }), { sound: 'toggle' }); dazu(k, K.druck(o, inn, 7, 4.7, 0, 1.3));
    k.addEventListener('click', () => { if (ich && raum?.cup) { teile.ton('error'); z.hinweis('Im Grand Prix fahrt ihr alle Strecken, eine nach der anderen.'); } });
    // shortcut: mehr als drei Strecken je Modus werden kleiner nebeneinander gelegt, ab sechs braucht es eine zweite Reihe.
    return { id, m, o, hub, rot, blau, k, nummer, platz: 22.8 / n * (i + 0.5), mass: Math.min(1, 3 / n), neu: () => { rot.male(male(C.rot)); blau.male(male(C.blau)); } };
  });
  const runden = LAP_CHOICES.map(n => { const d = K.knopf(String(n), 2.1, 2.1, C.papier, { g: 0.95, schrift: C.tinte, sockel: C.gelb }); g.add(d.o); const k = teile.knopf(`${n} Runden`, () => act.host({ laps: n }), { sound: 'toggle' }); dazu(k, d); return { n, d, k }; });
  const rundenZ = K.streifen('Runden', 4, 0.95, 0.66); g.add(rundenZ);
  // ---------- großer Knopf: Gastgeber startet, Gäste melden sich bereit ----------
  const losG = new THREE.Group(), losI = new THREE.Group(), sockel = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.4, 1, 64), K.plastik(C.gelb)), losM = K.plastik(C.rot, { roughness: 0.2 }), kappe = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.5, 1.3, 64), losM), flach = new THREE.Group(); sockel.position.y = 0.5; kappe.rotation.x = Math.PI / 2; kappe.position.z = 0.65;
  const worte = Object.fromEntries((['Los!', 'Bereit?', 'Bereit!'] as const).map((t, i) => { const m = K.text(t, { g: i ? 0.7 : 1.25, d: 0.22 }); m.position.z = 1.3; losI.add(m); return [t, m]; })); losI.add(kappe); flach.rotation.x = K.FLACH; flach.position.y = 1; flach.add(losI); losG.add(sockel, flach); g.add(losG);
  const dLos = K.druck(flach, losI, 4.8, 4.8, 0.6, 1.2), los = teile.knopf('Rennen starten', () => act.start(), { id: 'start', sound: 'start' }), bereit = teile.knopf('Bereit', () => { const an = !raum?.players.find(p => p.slot === du)?.ready; teile.ton(an ? 'ready' : 'toggle'); act.ready(an); }, { id: 'ready', sound: null });
  los.addEventListener('click', () => { if (los.getAttribute('aria-disabled') === 'true') { teile.ton('error'); z.hinweis(zettelText || 'Gleich geht es los.'); } }); dazu(los, dLos); dazu(bereit, dLos);
  // ---------- Garage, Einstellungen, raus ----------
  const seite = ([['Garage', C.blau, C.weiss, () => z.oeffne('garage'), ''], ['Einstellungen', C.weiss, C.tinte, () => z.oeffne('einstellungen'), ''], ['Verlassen', C.weiss, C.tinte, () => act.leave(), 'leave']] as const).map(([t, f, s, klick, id]) => { const d = K.knopf(t, 7.4, 2, f, { g: 0.72, schrift: s }); g.add(d.o); dazu(teile.knopf(t, klick, { id: id || undefined, sound: id ? 'back' : 'tap' }), d); return d; });
  const brett = K.platte(25, 31, 0.6, 0.6, K.plastik(C.gelb)); g.add(brett);
  K.schatten(g); let zettelText = '';

  function grund(r: RoomInfo): string {
    if (r.phase === 'race') return 'Die Strecke wird aufgebaut …';
    if (r.players.length < 2) return 'Lade Freunde ein oder setz Bots dazu!';
    const weg = r.players.filter(p => !p.connected), fehlt = r.players.filter(p => p.slot !== r.host && !p.ready && p.connected);
    if (weg.length) return `${liste(weg.map(p => p.name))} ${weg.length > 1 ? 'sind' : 'ist'} gerade getrennt.`;
    if (fehlt.length) return fehlt.length === 1 && fehlt[0].slot === du ? 'Alle warten auf dich!' : `Es schrauben noch: ${liste(fehlt.map(p => (p.slot === du ? 'du' : p.name)))}`;
    return '';
  }
  let bodenL = 0.7, satzAlt = '';
  const szene: Szene = {
    el, gruppe: g, ort: 'bahn', tasten,
    blick: hoch => (hoch ? { von: [67.5, 80, 17], ziel: [67.5, 0, 2.8], fov: 43, schwenk: 0.05, hub: 1, format: 0.5 } : { von: [67.3, 38, 13.5], ziel: [67, 0, -8.4], fov: 36, schwenk: 0.03, hub: 2, format: 1.88 }),
    lage(hoch) {
      brett.visible = hoch; bodenL = hoch ? 0 : 0.7; seite.forEach((d, i) => (hoch ? setz(d.o, 59.6 + i * 7.9, 12, 31.4, K.FLACH) : setz(d.o, 53.2, 0.5, -14 + i * 3.6, -1.05)));
      artTafel.visible = satzQuer.visible = !hoch; satzHoch.visible = hoch; for (const p of plaetze) { const [x, y, zz] = p.ort; if (hoch) setz(p.halt, x - 1.5, y, zz, -1.35); else setz(p.halt, x, y, zz, -0.95); p.halt.scale.setScalar(hoch ? 1.36 : 1); }
      if (hoch) {
        setz(brett, 67.5, 11.2, 18.5, K.FLACH); setz(artG, 62.8, 11.9, 9, K.FLACH); artG.scale.setScalar(1.3); setz(codeG, 61, b.boden(64, -21.6) + 2.2, -21.6, -0.75); setz(zettel, 67.5, 1.25, -17.6, -1.2); setz(kLink.o, 67.5, 1.4, -0.4, -1.2); kLink.o.scale.setScalar(1.5);
        kartons.forEach(k => { setz(k.o, 55.6 + k.platz * 1.044, 12, 16.6, K.FLACH); k.o.scale.setScalar(k.mass * 1.06); }); runden.forEach((r, i) => { setz(r.d.o, 58 + i * 3.8, 12, 23, K.FLACH); r.d.o.scale.setScalar(1.3); }); setz(rundenZ, 61.8, 12, 26.4, K.FLACH); rundenZ.scale.setScalar(1.3); setz(losG, 74, 12, 24.4); losG.scale.setScalar(1.3);
      } else {
        setz(codeG, 50, b.boden(54, -21.6) + 2.2, -21.6, -0.75); setz(zettel, 57.6, 1.25, -17.9, -1.1, 0, 0.015); setz(kLink.o, 69.6, 1.1, -18, -1.1); kLink.o.scale.setScalar(1); setz(artG, 85, 2.9, -10, -1.05); artG.scale.setScalar(0.96);
        kartons.forEach(k => { setz(k.o, 46.7 + k.platz, b.boden(46.7 + k.platz, 1) + 2, 0.7, -1.05); k.o.scale.setScalar(k.mass); }); runden.forEach((r, i) => { setz(r.d.o, 73 + i * 2.75, 1.4, -0.3, -1.05); r.d.o.scale.setScalar(1); }); setz(rundenZ, 75.7, 1, 2.1, -1.1); rundenZ.scale.setScalar(1); setz(losG, 84.2, b.boden(84, 0.8) + 0.35, 0.6, 0.2); losG.scale.setScalar(1);
      }
    },
    lauf(dt, t) {
      for (const k of kartons) { const ziel = k.id === raum?.track && !raum.cup ? bodenL + 0.9 + Math.sin(t * 2.2) * 0.12 : 0; k.hub.position.z += (ziel - k.hub.position.z) * Math.min(1, dt * 8); }
      for (const p of plaetze) if (p.auto) { p.da = Math.min(1, p.da + dt * 1.6); const e = 1 - (1 - p.da) ** 3; p.auto.root.position.set(-9 * (1 - e), 0, 0); }
      strahl.opacity = 0.65 + Math.sin(t * 3) * 0.08;
    },
  };
  return Object.assign(szene, {
    erstes: () => (ich ? los : bereit),
    /** Bestzeiten auf den Kartons. */
    stand(s: Stand): void { beste = s.beste; for (const k of kartons) k.neu(); },
    raum(r: RoomInfo, you: number): void {
      raum = r; du = you; ich = r.host === you;
      if (codeJetzt !== r.code) { codeJetzt = r.code; for (const o of [...klotzG.children]) K.weg(o); [...r.code].forEach((c, i) => { const o = K.klotz(c, K.KLOTZFARBEN[i % 4], 3.7); o.position.set(i * 4.3, 0, 0); o.rotation.y = [0.1, -0.08, 0.05, -0.12][i]; K.schatten(o); klotzG.add(o); }); el.dataset.code = r.code; }
      plaetze.forEach((p, i) => {
        const q = r.players.find(x => x.slot === i); parke(i, q); p.k.hidden = !ich || !!q && !q.bot; p.k.setAttribute('aria-label', q ? `${q.name}, Bot, ${q.staerke}. Drücken zum Umstellen.` : `Platz ${i + 1}: Bot dazusetzen`); const an = !!q && q.connected && (q.ready || q.slot === r.host); p.licht.visible = an;
        const stand = !q ? '' : !q.connected ? 'getrennt' : q.bot ? `Bot, ${q.staerke}` : q.slot === r.host ? 'Gastgeber' : q.ready ? 'bereit' : 'schraubt noch', s = `${q?.name}|${stand}|${i === du}|${ich}`; if (p.bild === s) return; p.bild = s;
        p.schild.male((x, w, h) => { x.fillStyle = !q ? (ich ? C.creme : '#d9cfb4') : i === du ? C.gelb : C.papier; x.fillRect(0, 0, w, h); if (!q && ich) { x.setLineDash([0.28, 0.2]); x.lineWidth = 0.09; x.strokeStyle = C.blau; x.strokeRect(0.2, 0.2, w - 0.4, h - 0.4); x.setLineDash([]); K.schrift(x, '+ Bot dazu', w / 2, h * 0.53, 0.82, 'Bowlby', C.blau, 'center', w - 1); return; } if (!q) { K.schrift(x, 'Hier ist noch frei', w / 2, h * 0.54, 0.85, 'Gochi', '#6b634d', 'center'); return; } K.schrift(x, q.name, 0.35, h * 0.38, 1.25, 'Gochi', C.tinte, 'left', w - 0.7); if (q.bot) { const k = STAERKEN.indexOf(q.staerke!); STAERKEN.forEach((_, j) => { x.fillStyle = j > k ? '#cbbf9c' : [C.gruen, C.senf, C.rot][k]; x.fillRect(w - 1.75 + j * 0.46, h * 0.92 - 0.3 - j * 0.16, 0.34, 0.3 + j * 0.16); }); }
          x.fillStyle = an ? C.gruen : C.rot; x.beginPath(); x.arc(0.62, h * 0.8, 0.2, 0, 7); x.fill(); K.schrift(x, stand + (i === du && q.slot !== r.host ? ' (du)' : ''), 1, h * 0.81, 0.56, 'Rubik'); });
      });
      const spielart = artSatz(r).join('|'); if (spielart !== satzAlt) { satzAlt = spielart; satzQuer.male((x, w) => artSatz(r).forEach((t, i) => K.schrift(x, t, 0.2, 0.55 + i * 0.9, 0.6, 'Rubik', C.tinte, 'left', w - 0.4))); satzHoch.male((x, w) => { let y = 0.5; for (const t of artSatz(r)) y = K.absatz(x, t, 0.1, y, 0.66, 'Rubik', w - 0.2) + 1.1; }); }
      for (const a of arten) { const an = a.an(r); a.d.farbe(an ? a.f : C.papier, an ? C.weiss : C.tinte); sperre(a.k, !ich || an); a.k.setAttribute('aria-pressed', String(an)); a.k.tabIndex = ich ? 0 : -1; }
      for (const k of kartons) { const da = k.m === r.modus, an = !!r.cup || k.id === r.track; k.o.visible = da; k.k.hidden = !da; k.nummer.visible = !!r.cup; k.rot.visible = an; k.blau.visible = !an; sperre(k.k, !ich || an); k.k.setAttribute('aria-pressed', String(an)); k.k.tabIndex = ich ? 0 : -1; }
      for (const x of runden) { const an = x.n === r.laps; x.d.farbe(an ? C.tinte : C.papier, an ? C.weiss : C.tinte); sperre(x.k, !ich || an); x.k.setAttribute('aria-pressed', String(an)); x.k.tabIndex = ich ? 0 : -1; }
      const warum = grund(r), mein = r.players.find(p => p.slot === du), gast = r.players.find(p => p.slot === r.host); zettelText = warum;
      const satz = warum || (ich ? 'Alle sind bereit. Drück auf Los!' : `Alle bereit. ${gast?.name ?? 'Der Gastgeber'} startet gleich.`); zettel.schreibe(satz); el.dataset.status = satz;
      los.hidden = !ich; bereit.hidden = ich; sperre(los, !!warum); bereit.setAttribute('aria-pressed', String(!!mein?.ready)); const wort = ich ? 'Los!' : mein?.ready ? 'Bereit!' : 'Bereit?'; for (const [t, m] of Object.entries(worte)) m.visible = t === wort;
      losM.color.set(ich ? (warum ? GRAU : C.rot) : mein?.ready ? C.gruen : C.rot);
    },
  });
}

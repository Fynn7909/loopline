import * as THREE from 'three';
import { AUTOS } from '../../../shared/config.ts';
import { bedingung, frei, leererStand, TEILE, wert, type Art, type Stand } from '../../../shared/freischalten.ts';
import { CAR_IDS, cleanColor } from '../../../shared/protocol.ts';
import { taste, type Szene, type Taste } from '../buehne.ts';
import { h } from '../dom.ts';
import * as K from '../kit.ts';
import { AUTO_NAMEN, AUTO_SATZ } from '../namen.ts';
import type { Zeug } from './zeug.ts';
const { C, setz } = K, W = 13.4, H = 11.6, RAUM = '#8f8b80';
const FARBEN: [string, string][] = [['#c8372d', 'Rot'], ['#e0662b', 'Orange'], ['#e0a526', 'Gelb'], ['#3a9a62', 'Grün'], ['#1f9aa8', 'Petrol'], ['#2f6fd0', 'Blau'], ['#1d3461', 'Nachtblau'], ['#6b4bb3', 'Violett'], ['#c9547f', 'Himbeere'], ['#e8e6e0', 'Weiß'], ['#8f969e', 'Silber'], ['#1b1d20', 'Schwarz']];
type Seite = 'auto' | Art;
const SEITEN: [Seite, string, number][] = [['auto', 'Auto', 2.5], ['lack', 'Lack', 2.5], ['felge', 'Felgen', 3.2], ['aufkleber', 'Aufkleber', 4.3]];
const WERTE = [['tempo', 'Tempo'], ['anzug', 'Anzug'], ['haftung', 'Haftung'], ['bremse', 'Bremse']] as const;
/** 0 = schwächstes, 1 = stärkstes Auto. Die echten Unterschiede sind klein, im Balken sollen sie auffallen. */
const spreiz = (id: string, was: (typeof WERTE)[number][0]): number => { const alle = CAR_IDS.map(c => AUTOS[c][was]), lo = Math.min(...alle); return (AUTOS[id][was] - lo) / (Math.max(...alle) - lo || 1); };

// ---------- Musterstücke auf den Kacheln. Unbekannte Nummern sehen aus wie Standard. ----------
const LACK: Record<string, THREE.MeshPhysicalMaterialParameters> = {
  glanz: {}, matt: { roughness: 0.95, clearcoat: 0 }, metallic: { metalness: 0.65, roughness: 0.3, clearcoat: 1 }, perle: { metalness: 0.25, roughness: 0.25, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.9 },
  chrom: { color: '#eef2f6', metalness: 1, roughness: 0.04 }, gold: { color: '#e9ac2c', metalness: 1, roughness: 0.16 },
};
interface Muster { o: THREE.Object3D; farbe(f: string): void }
function lackprobe(id: string): Muster { const w = LACK[id] ?? {}, m = K.plastik('#ffffff', w), o = new THREE.Mesh(new THREE.SphereGeometry(0.56, 36, 24), m); o.scale.z = 0.7; o.position.z = 0.25; return { o, farbe(f) { if (!w.color) m.color.set(f); } }; }
function felgenprobe(id: string): Muster {
  const o = new THREE.Group(), leucht = id === 'leucht', eigen = id === 'farbig', m = id === 'schwarz' ? K.plastik('#15171d') : id === 'kupfer' ? new THREE.MeshStandardMaterial({ color: '#c9733f', metalness: 1, roughness: 0.25 }) : eigen ? K.plastik('#ffffff') : K.metall();
  const reifen = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.2, 18, 48), K.matt('#1a1c22')), bett = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.1, 40).rotateX(Math.PI / 2), K.matt('#34373f')), kranz = new THREE.Mesh(new THREE.TorusGeometry(0.57, 0.06, 12, 48), leucht ? new THREE.MeshStandardMaterial({ color: '#0c5a66', emissive: '#27e0ff', emissiveIntensity: 1.6 }) : m), nabe = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.26, 24).rotateX(Math.PI / 2), m); kranz.position.z = 0.12; o.add(reifen, bett, kranz, nabe);
  for (let i = 0; i < 5; i++) { const s = K.platte(0.15, 0.56, 0.12, 0.05, m), a = i / 5 * Math.PI * 2; setz(s, Math.sin(a) * 0.32, Math.cos(a) * 0.32, 0.06, 0, 0, -a); o.add(s); } o.position.z = 0.25; o.rotation.y = 0.3; return { o, farbe(f) { if (eigen) (m as THREE.MeshPhysicalMaterial).color.set(f); } };
}
const zug = (x: CanvasRenderingContext2D, f: string, ...p: number[]) => { x.fillStyle = f; x.beginPath(); for (let i = 0; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); x.fill(); };
/** Motive auf einem Stück Motorhaube, 2,6 × 1,5. */
const AUFKLEBER: Record<string, (x: CanvasRenderingContext2D, hell: string, dunkel: string) => void> = {
  streifen(x, hell) { x.fillStyle = hell; x.fillRect(0, 0.44, 2.6, 0.24); x.fillRect(0, 0.82, 2.6, 0.24); },
  karo(x) { for (let i = 0; i < 10; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#14161c' : '#f6f4ee'; x.fillRect(i * 0.26, 0.23 + j * 0.26, 0.26, 0.26); } },
  flammen(x) { for (const [k, f] of [[1, '#ff7a1c'], [0.66, '#ffd23e']] as const) zug(x, f, 0, 0.75 - 0.62 * k, 0.9 * k, 0.75 - 0.5 * k, 2.3 * k, 0.75 - 0.6 * k, 1.5 * k, 0.75 - 0.26 * k, 2.55 * k, 0.75 - 0.08 * k, 1.5 * k, 0.75 + 0.14 * k, 2.2 * k, 0.75 + 0.5 * k, 0.9 * k, 0.75 + 0.44 * k, 0, 0.75 + 0.62 * k); },
  blitz(x) { for (const o of [0, 1.2]) zug(x, '#ffd23e', 0.95 + o, 0.12, 0.2 + o, 0.86, 0.62 + o, 0.86, 0.42 + o, 1.4, 1.2 + o, 0.62, 0.78 + o, 0.62); },
  sterne(x, hell) { for (const [a, c, r] of [[0.55, 0.85, 0.42], [1.4, 0.5, 0.3], [2.05, 0.95, 0.36], [1.35, 1.15, 0.18], [2.2, 0.35, 0.16]]) zug(x, hell, ...Array.from({ length: 10 }, (_, i) => { const w = i / 5 * Math.PI, q = i % 2 ? r * 0.42 : r; return [a + Math.sin(w) * q, c - Math.cos(w) * q]; }).flat()); },
};
function klebeprobe(id: string): Muster {
  let alt = ''; const o = K.pappe(2.6, 1.5, 0.16, 0.3, '#444444', () => {}, { dichte: 90, lack: 0.8, rau: 0.3 }); o.rotation.x = -0.1; o.position.z = 0.06;
  return { o, farbe(f) { if (f === alt) return; alt = f; const hell = K.helleFarbe(f) ? C.tinte : '#ffffff'; o.male((x, w, hh) => { x.fillStyle = f; x.fillRect(0, 0, w, hh); AUFKLEBER[id]?.(x, hell, C.tinte); }); } };
}
const PROBE: Record<Art, (id: string) => Muster> = { lack: lackprobe, felge: felgenprobe, aufkleber: klebeprobe };
/** Kachelraster je Art: Breite, Höhe, Spalten, erste Reihe von oben. */
const RASTER: Record<Art, [w: number, h: number, spalten: number, oben: number]> = { lack: [1.94, 2.1, 6, 4.1], felge: [4.0, 2.9, 3, 0.55], aufkleber: [4.0, 2.9, 3, 0.55] };
function schloss(): THREE.Group { const g = new THREE.Group(), b = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.07, 10, 24, Math.PI), K.plastik(C.tinte)), loch = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 16).rotateX(Math.PI / 2), K.matt(C.tinte)); b.position.set(0, 0.14, 0.1); loch.position.set(0, -0.1, 0.21); g.add(b, loch, setz(K.platte(0.62, 0.48, 0.2, 0.1, K.plastik(C.gelb)), 0, -0.1, 0)); return g; }

/**
 * Garage: Das Auto steckt in einer Blisterverpackung, die man mit Maus oder Finger dreht. Daneben eine Tafel mit vier Registern:
 * Auto mit Charakter, Lack, Felgen, Aufkleber. Unten auf der Tafel steht, was gewählt ist oder was zum Freischalten noch fehlt.
 */
export async function bauGarage(z: Zeug) {
  const { b, teile, profil } = z, { pos, yaw } = b.v.env.podium, g = new THREE.Group(); g.position.copy(pos); g.rotation.y = Math.PI / 2 - yaw;
  const steh = new THREE.Group(); g.add(steh); const fuss = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.8, 0.7, 64), K.plastik(C.tinte)), ring = new THREE.Mesh(new THREE.TorusGeometry(3.5, 0.13, 14, 80), K.plastik(C.rot)); fuss.position.y = 0.35; ring.rotation.x = Math.PI / 2; ring.position.y = 0.7; steh.add(fuss, ring);
  const dreher = new THREE.Group(); dreher.position.y = 0.72; steh.add(dreher);
  const [gross, klein] = await Promise.all([Promise.all(CAR_IDS.map(id => b.auto(id, profil.color))), Promise.all(CAR_IDS.map(id => b.auto(id, profil.color)))]);
  const packs = CAR_IDS.map((id, i) => { const p = K.blister(AUTO_NAMEN[id], gross[i]), halt = K.platte(5, 0.7, 1.1, 0.2, K.plastik(C.rot)); p.position.y = 4.7; halt.position.set(0, -4.5, -0.45); p.add(halt); dreher.add(p); return p; });
  const tasten: Taste[] = [], el = h('section', 'ansicht'), tafel = new THREE.Group(); g.add(tafel);
  let stand: Stand = leererStand(), seite: Seite = 'auto'; /** Kachel, über die unten gerade etwas steht. */ let blick: Record<Art, number> = { ...profil.deko };

  // ---------- Tafel: Register oben, Auskunft unten ----------
  const male: K.Male = (x, w, hh) => {
    x.fillStyle = C.gelb; x.fillRect(0, 0, w, hh); const y = 7.15; x.fillStyle = C.creme; x.beginPath(); x.roundRect(0.45, y - 0.55, w - 0.9, hh - y + 0.1, 0.3); x.fill();
    if (seite === 'auto') { K.schrift(x, AUTO_SATZ[profil.car], 0.9, y + 0.12, 0.54, 'Rubik', C.tinte, 'left', w - 1.8); WERTE.forEach(([, n], i) => K.schrift(x, n, 0.9, y + 0.98 + i * 0.78, 0.5, 'Rubik')); return; }
    const t = TEILE[seite][blick[seite]] ?? TEILE[seite][0], auf = frei(stand, t); K.schrift(x, t.name, 0.9, y + 0.25, 0.78, 'Bowlby', C.tinte, 'left', 7.6);
    if (auf) { K.schrift(x, 'Ist am Auto.', 0.9, y + 1.2, 0.54, 'Rubik'); const zu = TEILE[seite].filter(q => !frei(stand, q)).length; K.schrift(x, zu ? `Noch ${zu} zum Freischalten. Tipp sie an!` : 'Hier hast du alles freigeschaltet.', 0.9, y + 2.1, 0.46, 'Rubik', C.tinte, 'left', 7.8); return; }
    K.absatz(x, bedingung(stand, t), 0.9, y + 1.15, 0.5, 'Rubik', 7.9); const u = Math.min(1, wert(stand, t.braucht!.was) / t.braucht!.n); x.fillStyle = '#d8cba6'; x.beginPath(); x.roundRect(0.9, y + 2.75, 7.6, 0.55, 0.16); x.fill(); if (u > 0) { x.fillStyle = C.gruen; x.beginPath(); x.roundRect(0.9, y + 2.75, Math.max(0.4, 7.6 * u), 0.55, 0.16); x.fill(); }
  };
  const brett = K.pappe(W, H, 0.5, 0.5, '#e0a400', male, { dichte: 92 }); brett.position.y = H / 2 + 0.1; tafel.add(brett);
  /** Ort auf der Tafel, von oben links gemessen wie beim Malen. */
  const hin = <T extends THREE.Object3D>(o: T, x: number, y: number, wo: THREE.Object3D = brett): T => { o.position.set(x - W / 2, H / 2 - y, 0.5); wo.add(o); return o; };
  const blatt = Object.fromEntries(SEITEN.map(([s]) => { const o = new THREE.Group(); brett.add(o); return [s, { o, k: [] as HTMLElement[] }]; })) as Record<Seite, { o: THREE.Group; k: HTMLElement[] }>;
  const dazu = (s: Seite, k: HTMLElement, d: K.Druck) => { el.append(k); blatt[s].k.push(k); tasten.push(taste(k, d)); };
  let rx = 0.12; const register = SEITEN.map(([s, t, w]) => {
    const d = K.knopf(t, w, 1.35, C.weiss, { g: 0.56, schrift: C.tinte, d: 0.42 }); d.o.position.set(rx + w / 2 - W / 2, H / 2 + 0.8, 0.05); rx += w + 0.22; brett.add(d.o);
    const k = teile.knopf(t, () => zeige(s), { sound: 'toggle' }); el.append(k); tasten.push(taste(k, d)); return { s, d, k };
  });

  // ---------- Blatt „Auto“ ----------
  const rahmen = CAR_IDS.map((id, i) => {
    const o = new THREE.Group(), inn = new THREE.Group(), m = K.plastik(C.blau), a = klein[i]; inn.add(K.platte(6, 2.75, 0.35, 0.3, m)); a.root.scale.setScalar(0.86); a.root.position.set(0, -0.95, 1.2); a.root.rotation.y = -0.45; inn.add(a.root); o.add(inn); hin(o, i % 2 ? W - 3.5 : 3.5, i < 2 ? 1.85 : 4.8, blatt.auto.o);
    const k = teile.knopf(`${AUTO_NAMEN[id]}: ${AUTO_SATZ[id]}`, () => { if (profil.car !== id) z.aendere({ car: id }); }, { sound: 'toggle' }); dazu('auto', k, K.druck(o, inn, 6, 2.75, 0.2, 0.4)); return { m, k };
  });
  const BL = 5.1, balken = WERTE.map(([was], i) => {
    const y = 8.13 + i * 0.78, schiene = K.platte(BL + 0.2, 0.5, 0.12, 0.14, K.matt('#cfc29c')), m = K.platte(1, 0.36, 0.3, 0.1, K.plastik([C.rot, C.orange, C.gruen, C.blau][i])); m.geometry.translate(0.5, 0, 0); hin(schiene, 3.3 + BL / 2, y, blatt.auto.o); hin(m, 3.3, y, blatt.auto.o); m.position.z += 0.06; return { was, m, v: 0 };
  });

  // ---------- Blatt „Lack“: Farbdosen, dazu die Lackarten ----------
  const dosen = FARBEN.map(([f, n], i) => {
    const o = new THREE.Group(), inn = new THREE.Group(), dose = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.7, 32), K.metall()), farb = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 10, 0, Math.PI * 2, 0, 0.52), K.plastik(f, { roughness: 0.12, clearcoat: 1 })), kranz = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.09, 10, 36), K.plastik(C.rot)); dose.rotation.x = farb.rotation.x = Math.PI / 2; dose.position.z = 0.35; farb.position.z = -0.17; kranz.position.z = 0.66; inn.add(dose, farb, kranz); o.add(inn); hin(o, 1.5 + (i % 6) * 1.72, i < 6 ? 1.05 : 2.75, blatt.lack.o);
    const k = teile.knopf(`Farbe ${n}`, () => { if (profil.color !== f) farbe(f); }, { sound: 'toggle' }); dazu('lack', k, K.druck(o, inn, 1.5, 1.55, 0.25, 0.7)); return { f, k, kranz };
  });
  // Mischdose: eigene Farbe
  const mo = new THREE.Group(), mi = new THREE.Group(), md = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.9, 36), K.metall()), mf = new THREE.Mesh(new THREE.CircleGeometry(0.64, 40), new THREE.MeshPhysicalMaterial({ roughness: 0.2, clearcoat: 1, map: K.leinwand(1.28, 1.28, (x, w) => { const v = x.createConicGradient(0, w / 2, w / 2); ['#e2401b', '#ffc629', '#3a9a62', '#1f9aa8', '#2f6fd0', '#6b4bb3', '#c9547f', '#e2401b'].forEach((f, i) => v.addColorStop(i / 7, f)); x.fillStyle = v; x.fillRect(0, 0, w, w); }).t })), mk = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.09, 10, 36), K.plastik(C.rot)); md.rotation.x = Math.PI / 2; md.position.z = 0.45; mf.position.z = 0.92; mk.position.z = 0.82; mi.add(md, mf, mk); mo.add(mi); hin(mo, 12, 1.9, blatt.lack.o);
  const misch = h('input'); misch.type = 'color'; misch.setAttribute('aria-label', 'Eigene Farbe mischen'); dazu('lack', misch, K.druck(mo, mi, 1.7, 1.7, 0.25, 0.9));
  // Der Farbwähler meldet jede kleine Bewegung. Höchstens acht Änderungen pro Sekunde weitergeben, die letzte immer.
  let uhr = 0, wartet = ''; const farbe = (f: string) => { clearTimeout(uhr); uhr = 0; wartet = ''; z.aendere({ color: cleanColor(f) }); };
  misch.addEventListener('input', () => { if (uhr) { wartet = misch.value; return; } farbe(misch.value); uhr = window.setTimeout(() => { uhr = 0; if (wartet) farbe(wartet); }, 125); }); misch.addEventListener('change', () => farbe(misch.value));

  // ---------- Kacheln für Lackart, Felgen und Aufkleber ----------
  const kacheln = (Object.keys(TEILE) as Art[]).flatMap(art => TEILE[art].map((t, nr) => {
    const [w, hh, sp, oben] = RASTER[art], o = new THREE.Group(), inn = new THREE.Group(), m = K.plastik(C.blau), probe = PROBE[art](t.id), eng = art === 'lack', luecke = (W - 0.9 - sp * w) / (sp - 1 || 1); inn.add(K.platte(w, hh, 0.35, 0.28, m)); o.add(inn); hin(o, 0.45 + w / 2 + (nr % sp) * (w + luecke), oben + hh / 2 + Math.floor(nr / sp) * (hh + 0.12), blatt[art].o);
    const halter = new THREE.Group(); halter.add(probe.o); halter.position.set(0, eng ? 0.28 : 0.4, 0.35); if (eng) halter.scale.setScalar(1.08); inn.add(halter); const zu = schloss(); zu.position.set(w / 2 - (eng ? 0.38 : 0.55), hh / 2 - (eng ? 0.42 : 0.58), eng ? 0.5 : 0.4); zu.scale.setScalar(eng ? 0.85 : 1.3); inn.add(zu);
    const schrift = K.aufdruck(w, 0.8, () => {}); schrift.position.set(0, -hh / 2 + 0.42, 0.365); inn.add(schrift);
    const k = teile.knopf(t.name, () => { blick[art] = nr; if (!frei(stand, t)) { teile.ton('error'); neu(); return; } teile.ton('toggle'); z.aendere({ deko: { ...profil.deko, [art]: nr } }); }, { sound: null }); dazu(art, k, K.druck(o, inn, w, hh, 0.2, 0.35));
    return { art, nr, t, m, k, zu, probe, w, schrift, bild: '' };
  }));
  const kF = K.knopf('Fertig', 3.4, 1.35, C.rot, { g: 0.62, r: 0.5, d: 0.6, sockel: C.tinte }); hin(kF.o, W - 2.6, H - 1.25); const fertig = teile.knopf('Fertig', () => z.zu(), { sound: 'back' }); el.append(fertig); tasten.push(taste(fertig, kF));
  const tape = K.streifen('Alle sind gleich stark!', 6.4, 1, 0.62); g.add(tape); el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Garage'); K.schatten(g);

  let wahl = '', wechsel = 1, extra = 0, zugX: number | null = null; const canvas = b.v.renderer.domElement, Y = new THREE.Vector3(0, 1, 0);
  canvas.addEventListener('pointerdown', e => { if (b.jetzt === szene) zugX = e.clientX; }); addEventListener('pointermove', e => { if (zugX !== null) { extra += (e.clientX - zugX) / 160; zugX = e.clientX; } }); for (const n of ['pointerup', 'pointercancel'] as const) addEventListener(n, () => { zugX = null; });
  const w = (x: number, y: number, t: number) => new THREE.Vector3(x, y, t).applyAxisAngle(Y, g.rotation.y).add(g.position).toArray(), quer = { von: w(0.7, 9, 27.3), ziel: w(1, 5.9, 0), fov: 32, schwenk: 0.1, hub: 1.5, format: 1.72 }, hochB = { von: w(0, 14.5, 31), ziel: w(0, 10.6, 0), fov: 47, schwenk: 0.08, hub: 1, format: 0.5 };
  const szene: Szene = {
    el, gruppe: g, ort: 'podest', tasten, blick: hoch => (hoch ? hochB : quer),
    lage(hoch) { if (hoch) { setz(steh, 0, 13.2, -1); setz(tafel, 0, 1.1, 1.4); tafel.scale.setScalar(0.83); setz(tape, 0, 13.3, 3.4, -0.2, 0, 0.04); } else { setz(steh, -4.9, 0, 1.5); setz(tafel, 6.6, 0, 1.2, 0, -0.16); tafel.scale.setScalar(0.94); setz(tape, -4.9, 0.95, 5.6, -0.45, 0.1, 0.04); } },
    an() { extra = 0; },
    lauf(dt, t) {
      wechsel = Math.min(1, wechsel + dt * 2.2); const e = 1 - Math.pow(1 - wechsel, 3); dreher.rotation.y = 0.72 + Math.sin(t * 0.55) * 0.28 + extra - (1 - e) * 3.2; dreher.position.y = 0.72 + Math.sin(e * Math.PI) * 0.8;
      for (const x of balken) { x.v += (0.22 + 0.78 * spreiz(profil.car, x.was) - x.v) * Math.min(1, dt * 9); x.m.scale.x = x.v * BL; }
    },
  };
  function zeige(s: Seite): void {
    seite = s; blick = { ...profil.deko }; for (const [n] of SEITEN) { blatt[n].o.visible = n === s; for (const k of blatt[n].k) k.hidden = n !== s; }
    for (const r of register) { const an = r.s === s; r.d.farbe(an ? C.rot : C.weiss, an ? C.weiss : C.tinte); r.k.setAttribute('aria-pressed', String(an)); } tape.visible = s === 'auto'; neu();
  }
  /** Kacheln und Auskunft neu malen. */
  function neu(): void {
    for (const c of kacheln) {
      const auf = frei(stand, c.t), an = auf && (TEILE[c.art][profil.deko[c.art]] ? profil.deko[c.art] : 0) === c.nr, gemeint = !auf && blick[c.art] === c.nr; c.m.color.set(an ? C.rot : auf ? C.blau : gemeint ? '#6d6a62' : RAUM); c.zu.visible = !auf; c.probe.farbe(profil.color);
      c.k.setAttribute('aria-pressed', String(an)); c.k.setAttribute('aria-label', auf ? c.t.name : `${c.t.name}, gesperrt. ${bedingung(stand, c.t)}`); const u = auf ? -1 : Math.min(1, wert(stand, c.t.braucht!.was) / c.t.braucht!.n), b = `${auf}|${u}`; if (b === c.bild) continue; c.bild = b;
      c.schrift.male((x, w) => { const eng = c.art === 'lack'; K.schrift(x, c.t.name, w / 2, auf ? 0.4 : 0.26, eng ? 0.36 : 0.5, 'Rubik', C.weiss, 'center', w - 0.3); if (auf) return; x.fillStyle = '#4a4841'; x.fillRect(0.25, 0.55, w - 0.5, 0.15); x.fillStyle = C.gelb; x.fillRect(0.25, 0.55, (w - 0.5) * u, 0.15); });
    }
    brett.male(male);
  }
  function profilNeu(): void {
    if (wahl !== profil.car) { if (wahl) wechsel = 0; wahl = profil.car; packs.forEach((p, i) => { p.visible = CAR_IDS[i] === wahl; }); }
    rahmen.forEach((r, i) => { const an = CAR_IDS[i] === wahl; r.m.color.set(an ? C.rot : C.blau); r.k.setAttribute('aria-pressed', String(an)); });
    let eigen = true; for (const d of dosen) { const an = d.f === profil.color; if (an) eigen = false; d.kranz.visible = an; d.k.setAttribute('aria-pressed', String(an)); } mk.visible = eigen; if (document.activeElement !== misch) misch.value = profil.color;
    for (const a of [...gross, ...klein]) { a.setColor(profil.color); a.setDeko(profil.deko); } neu();
  }
  zeige('auto'); profilNeu();
  return Object.assign(szene, { profil: profilNeu, vorbereiten: () => zeige('auto'), stand(s: Stand): void { stand = s; neu(); }, erstes: () => rahmen[CAR_IDS.indexOf(profil.car)].k });
}

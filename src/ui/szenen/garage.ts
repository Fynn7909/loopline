import * as THREE from 'three';
import { CAR_IDS, cleanColor } from '../../../shared/protocol.ts';
import { taste, type Szene, type Taste } from '../buehne.ts';
import { h } from '../dom.ts';
import * as K from '../kit.ts';
import { AUTO_NAMEN } from '../namen.ts';
import type { Zeug } from './zeug.ts';
const { C, setz } = K;
const FARBEN: [string, string][] = [['#c8372d', 'Rot'], ['#e0662b', 'Orange'], ['#e0a526', 'Gelb'], ['#3a9a62', 'Grün'], ['#1f9aa8', 'Petrol'], ['#2f6fd0', 'Blau'], ['#1d3461', 'Nachtblau'], ['#6b4bb3', 'Violett'], ['#c9547f', 'Himbeere'], ['#e8e6e0', 'Weiß'], ['#8f969e', 'Silber'], ['#1b1d20', 'Schwarz']];

/** Garage: Das Auto steckt in einer Blisterverpackung, die man mit Maus oder Finger dreht. Farbdosen mischen den Lack. */
export async function bauGarage(z: Zeug) {
  const { b, teile, profil } = z, { pos, yaw } = b.v.env.podium, g = new THREE.Group(); g.position.copy(pos); g.rotation.y = Math.PI / 2 - yaw;
  const steh = new THREE.Group(); g.add(steh); const fuss = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.8, 0.7, 64), K.plastik(C.tinte)), ring = new THREE.Mesh(new THREE.TorusGeometry(3.5, 0.13, 14, 80), K.plastik(C.rot)); fuss.position.y = 0.35; ring.rotation.x = Math.PI / 2; ring.position.y = 0.7; steh.add(fuss, ring);
  const dreher = new THREE.Group(); dreher.position.y = 0.72; steh.add(dreher);
  const [gross, klein] = await Promise.all([Promise.all(CAR_IDS.map(id => b.auto(id, profil.color))), Promise.all(CAR_IDS.map(id => b.auto(id, profil.color)))]);
  const packs = CAR_IDS.map((id, i) => { const p = K.blister(AUTO_NAMEN[id], gross[i]), halt = K.platte(5, 0.7, 1.1, 0.2, K.plastik(C.rot)); p.position.y = 4.7; halt.position.set(0, -4.5, -0.45); p.add(halt); dreher.add(p); return p; });
  const tafel = new THREE.Group(); g.add(tafel); const brett = K.platte(10.6, 9.8, 0.5, 0.5, K.plastik(C.gelb)); brett.position.set(0, 5.1, 0); const tit = K.text('Garage', { g: 1.3, d: 0.5, farbe: C.rot, seite: C.tinte, fase: 0.05 }); tit.position.set(0, 10.75, 0.1); tafel.add(brett, tit);
  const tasten: Taste[] = [], el = h('section', 'ansicht');
  const rahmen = CAR_IDS.map((id, i) => {
    const o = new THREE.Group(), inn = new THREE.Group(), m = K.plastik(C.blau), a = klein[i]; inn.add(K.platte(4.6, 2.5, 0.35, 0.3, m)); a.root.scale.setScalar(0.78); a.root.position.set(0, -0.85, 1.15); a.root.rotation.y = -0.45; inn.add(a.root); o.add(inn); o.position.set(i % 2 ? 2.5 : -2.5, i < 2 ? 8.25 : 5.45, 0.5); tafel.add(o);
    const k = teile.knopf(AUTO_NAMEN[id], () => { if (profil.car !== id) z.aendere({ car: id }); }, { sound: 'toggle' }); el.append(k); tasten.push(taste(k, K.druck(o, inn, 4.6, 2.5, 0.2, 0.4))); return { m, k };
  });
  const dosen = FARBEN.map(([f, n], i) => {
    const o = new THREE.Group(), inn = new THREE.Group(), dose = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.7, 32), K.metall()), farb = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 10, 0, Math.PI * 2, 0, 0.52), K.plastik(f, { roughness: 0.12, clearcoat: 1 })), kranz = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.09, 10, 36), K.plastik(C.rot)); dose.rotation.x = farb.rotation.x = Math.PI / 2; dose.position.z = 0.35; farb.position.z = -0.17; kranz.position.z = 0.66; inn.add(dose, farb, kranz); o.add(inn); o.position.set(-4.3 + (i % 6) * 1.44, i < 6 ? 3.3 : 1.7, 0.5); tafel.add(o);
    const k = teile.knopf(`Farbe ${n}`, () => { if (profil.color !== f) farbe(f); }, { sound: 'toggle' }); el.append(k); tasten.push(taste(k, K.druck(o, inn, 1.4, 1.5, 0.25, 0.7))); return { f, k, kranz };
  });
  // Mischdose: eigene Farbe
  const mo = new THREE.Group(), mi = new THREE.Group(), md = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.9, 36), K.metall()), mf = new THREE.Mesh(new THREE.CircleGeometry(0.64, 40), new THREE.MeshPhysicalMaterial({ roughness: 0.2, clearcoat: 1, map: K.leinwand(1.28, 1.28, (x, w) => { const v = x.createConicGradient(0, w / 2, w / 2); ['#e2401b', '#ffc629', '#3a9a62', '#1f9aa8', '#2f6fd0', '#6b4bb3', '#c9547f', '#e2401b'].forEach((f, i) => v.addColorStop(i / 7, f)); x.fillStyle = v; x.fillRect(0, 0, w, w); }).t })), mk = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.09, 10, 36), K.plastik(C.rot)); md.rotation.x = Math.PI / 2; md.position.z = 0.45; mf.position.z = 0.92; mk.position.z = 0.82; mi.add(md, mf, mk); mo.add(mi); mo.position.set(4.35, 2.5, 0.5); tafel.add(mo);
  const frei = h('input'); frei.type = 'color'; frei.setAttribute('aria-label', 'Eigene Farbe mischen'); el.append(frei); tasten.push(taste(frei, K.druck(mo, mi, 1.6, 1.6, 0.25, 0.9)));
  // Der Farbwähler meldet jede kleine Bewegung. Höchstens acht Änderungen pro Sekunde weitergeben, die letzte immer.
  let uhr = 0, wartet = ''; const farbe = (f: string) => { clearTimeout(uhr); uhr = 0; wartet = ''; z.aendere({ color: cleanColor(f) }); };
  frei.addEventListener('input', () => { if (uhr) { wartet = frei.value; return; } farbe(frei.value); uhr = window.setTimeout(() => { uhr = 0; if (wartet) farbe(wartet); }, 125); }); frei.addEventListener('change', () => farbe(frei.value));
  const kF = K.knopf('Fertig', 5, 1.5, C.rot, { g: 0.72, r: 0.75, d: 0.7, sockel: C.tinte }); tafel.add(kF.o); const fertig = teile.knopf('Fertig', () => z.zu(), { sound: 'back' }); el.append(fertig); tasten.push(taste(fertig, kF));
  const tape = K.streifen('Alle fahren gleich schnell!', 7, 1, 0.62); g.add(tape); el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Garage'); K.schatten(g);

  let wahl = '', wechsel = 1, extra = 0, zug: number | null = null; const canvas = b.v.renderer.domElement, Y = new THREE.Vector3(0, 1, 0);
  canvas.addEventListener('pointerdown', e => { if (b.jetzt === szene) zug = e.clientX; }); addEventListener('pointermove', e => { if (zug !== null) { extra += (e.clientX - zug) / 160; zug = e.clientX; } }); for (const n of ['pointerup', 'pointercancel'] as const) addEventListener(n, () => { zug = null; });
  const w = (x: number, y: number, t: number) => new THREE.Vector3(x, y, t).applyAxisAngle(Y, g.rotation.y).add(g.position).toArray(), quer = { von: w(0.4, 9, 27), ziel: w(0.7, 5.1, 0), fov: 32, schwenk: 0.12, hub: 1.5, format: 1.72 }, hochB = { von: w(0, 14.5, 31), ziel: w(0, 10.6, 0), fov: 47, schwenk: 0.08, hub: 1, format: 0.5 };
  const szene: Szene = {
    el, gruppe: g, ort: 'podest', tasten, blick: hoch => (hoch ? hochB : quer),
    lage(hoch) { if (hoch) { setz(steh, 0, 13, -1); setz(tafel, 0, 1.9, 1.4); setz(kF.o, 0, -0.35, 1.6, -0.3); setz(tape, 0, 13.6, 3.4, -0.2, 0, 0.04); } else { setz(steh, -4.2, 0, 1.5); setz(tafel, 5.6, 0, 1.2, 0, -0.2); setz(kF.o, 2.6, 0.75, 4.2, -0.45); setz(tape, -4.3, 0.95, 5.6, -0.45, 0.1, 0.04); } tit.visible = !hoch; fuss.visible = true; },
    an() { extra = 0; },
    lauf(dt, t) { wechsel = Math.min(1, wechsel + dt * 2.2); const e = 1 - Math.pow(1 - wechsel, 3); dreher.rotation.y = 0.72 + Math.sin(t * 0.55) * 0.28 + extra - (1 - e) * 3.2; dreher.position.y = 0.72 + Math.sin(e * Math.PI) * 0.8; },
  };
  function profilNeu(): void {
    if (wahl !== profil.car) { if (wahl) wechsel = 0; wahl = profil.car; packs.forEach((p, i) => { p.visible = CAR_IDS[i] === wahl; }); }
    rahmen.forEach((r, i) => { const an = CAR_IDS[i] === wahl; r.m.color.set(an ? C.rot : C.blau); r.k.setAttribute('aria-pressed', String(an)); });
    let eigen = true; for (const d of dosen) { const an = d.f === profil.color; if (an) eigen = false; d.kranz.visible = an; d.k.setAttribute('aria-pressed', String(an)); } mk.visible = eigen; if (document.activeElement !== frei) frei.value = profil.color;
    for (const a of [...gross, ...klein]) a.setColor(profil.color);
  }
  profilNeu(); return Object.assign(szene, { profil: profilNeu, erstes: () => rahmen[CAR_IDS.indexOf(profil.car)].k });
}

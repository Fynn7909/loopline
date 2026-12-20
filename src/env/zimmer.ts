import { hindernisse } from './hindernisse.ts';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Environment, Quality } from '../contracts.ts';
import type { Track } from '../../shared/track/track.ts';
import type { TrackLook } from '../render/trackmesh.ts';
import { pruefeFreiraum } from './freiraum.ts';
import { KINDERZIMMER_LICHT } from './kinderzimmer.ts';
import { Bau, geo, px, schlauch, zufall, type Ort } from './kit.ts';
import { bodenAo, dielen, flor, innenraum, Lager } from './materialien.ts';
import * as M from './moebel.ts';
import * as S from './spielzeug.ts';
import { loopingGeruest, pappschild, pfeiler, pfeilschild, stapelUnter, startbogen, tribuene, type Flaeche } from './streckenbau.ts';

const { FARBE } = M, BODEN = -0.45, GRUND = -0.4, FLOR = 0.6;
const FE = KINDERZIMMER_LICHT.fenster;
const RAUM: M.Raum = { x0: -180, x1: 180, z0: -212, z1: 212, y0: BODEN, y1: 155, fenster: { z: FE.center[2], b: FE.breite, y0: FE.center[1] - FE.hoehe / 2, y1: FE.center[1] + FE.hoehe / 2 } };
/** Großer Teppich unter Startgerade und Brücke, leicht schräg. */
const TEPPICH = { x: 2, z: -5, w: 160, d: 106, ry: 0.035 };
/** Runder Teppich unter der Burg. */
const RUND = { x: 92, z: 92, r: 33 };

const imTeppich = (x: number, z: number): boolean => { const c = Math.cos(TEPPICH.ry), s = Math.sin(TEPPICH.ry), a = x - TEPPICH.x, b = z - TEPPICH.z; return Math.abs(a * c - b * s) < TEPPICH.w / 2 && Math.abs(a * s + b * c) < TEPPICH.d / 2 || Math.hypot(x - RUND.x, z - RUND.z) < RUND.r; };
/** Höhe, auf der Dinge stehen: auf dem Teppich sinken sie etwas ein. */
const standHoehe = (x: number, z: number): number => imTeppich(x, z) ? GRUND + FLOR * 0.45 : BODEN;

let weiches: Promise<Map<string, THREE.BufferGeometry>> | null = null;
/** Bettdecke, Kissen und Teddy aus Blender (tools/blender/env/weiches.py); einmal laden, bleibt im Speicher. */
function ladeWeiches(): Promise<Map<string, THREE.BufferGeometry>> {
  return weiches ??= new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}models/env/weiches.glb`).then(g => {
    const o = new Map<string, THREE.BufferGeometry>(); g.scene.traverse(n => { if (n instanceof THREE.Mesh) { o.set(n.name, n.geometry); (n.material as THREE.Material).dispose(); } }); return o;
  }).catch(e => { weiches = null; throw e; });
}

/** Abstand eines Punkts zur Mitte der Bahn, nur dort, wo sie tief liegt. */
function abstandBahn(track: Track): (x: number, z: number) => number {
  const p: number[] = []; for (let i = 0; i < track.n; i += 3) if (track.p[i * 3 + 1] < 2.5) p.push(track.p[i * 3], track.p[i * 3 + 2]);
  return (x, z) => { let d = 1e9; for (let i = 0; i < p.length; i += 2) { const a = p[i] - x, b = p[i + 1] - z, q = a * a + b * b; if (q < d) d = q; } return Math.sqrt(d); };
}

export async function kinderzimmer(track: Track, quality: Quality): Promise<Environment> {
  const l = new Lager(quality), mats = innenraum(l), s = l.s, weich = await ladeWeiches(), W = (n: string) => weich.get(`${n}_${s === 2 ? 'hi' : 'lo'}`)!;
  // Was an einer Wand hängt (Tür, Bilder, Uhr, Leisten), kommt in eigene Netze: von außen betrachtet stünde es sonst vor der Bahn.
  const anWand = (x: number, z: number) => (x > 175 ? 'w0' : x < -175 ? 'w1' : z > 207 ? 'w2' : z < -207 ? 'w3' : '');
  const b = new Bau(s, (x, z) => anWand(x, z) || (s ? (x < 0 ? 'W' : 'O') + (z < 0 ? 'N' : 'S') : '')), oben = new Bau(s);
  b.boden = standHoehe; oben.boden = () => 1e3;
  const group = new THREE.Group(); group.name = 'kinderzimmer';
  const flaechen: Flaeche[] = [], auf = (name: string, x: number, z: number, ry = 0, g = 1): Ort => b.at(name, x, standHoehe(x, z), z, ry, 0, 0, g);
  const fl = (x: number, z: number, w: number, d: number, ry: number, y: number) => { flaechen.push({ x, z, w, d, ry, y }); };

  raum(b); moebel(b, auf, fl, W); strecke(b, track, flaechen); spielzeug(b, auf, fl);
  // Deckenlampe: eigenes Netz, damit die Übersichtskamera sie ausblenden kann
  const L = KINDERZIMMER_LICHT.lampen[0].pos; M.deckenlampe(oben.at('Deckenlampe', L[0], L[1], L[2]), RAUM.y1 - L[1]);

  // ---------- Boden, Teppiche, Aussicht ----------
  const ao = bodenAo(l, { x0: RAUM.x0, z0: RAUM.z0, w: 360, d: 424 }, schattenFlaechen(b, track));
  const bodenM = dielen(l, { ton: 0xd9cab8 }); bodenM.aoMap = ao; bodenM.aoMapIntensity = 1;
  const bodenG = geo([-180, BODEN, -212, 180, BODEN, -212, 180, BODEN, 212, -180, BODEN, 212], [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], [0, 0, 1, 0, 1, 1, 0, 1], [0, 2, 1, 0, 3, 2]);
  const boden = new THREE.Mesh(bodenG, bodenM); boden.name = 'boden'; boden.receiveShadow = true; group.add(boden);
  const nah = abstandBahn(track); teppiche(group, l, nah);
  const aussicht = l.bild('aussicht_col', true, true), draussen = new THREE.Mesh(new THREE.PlaneGeometry(520, 420), l.merke(new THREE.MeshBasicMaterial({ map: aussicht, color: new THREE.Color(2.4, 2.35, 2.2), fog: false })));
  draussen.name = 'aussicht'; draussen.position.set(-340, 92, 10); draussen.rotation.y = Math.PI / 2;

  const netze = b.fertig(mats), lampe = oben.fertig(mats); group.add(...netze, ...lampe, draussen);
  if (s === 2) group.add(baerenfell(l, weich.get('baer_lo')!));
  if (import.meta.env.DEV) { const t = performance.now(), h = pruefeFreiraum(track, b.teile); if (h.length) console.error('Freiraum verletzt: ' + JSON.stringify(h)); else console.info(`Freiraum frei: ${b.teile.length} Teile in ${Math.round(performance.now() - t)} ms`); }

  const floorAt = hoehen(flaechen);
  const look = bahnLook(l, floorAt); // vor dem Warten, damit auch die Bilder der Bahn da sind
  await l.bereit();
  const nurInnen = [...lampe, draussen], wand = [0, 1, 2, 3].map(i => netze.filter(m => m.name.split('|')[1] === `w${i}`));
  return {
    group, look, floorAt, blocked: hindernisse(b.teile),
    podium: { pos: new THREE.Vector3(PODIUM.x, GRUND + FLOR * 0.7, PODIUM.z), yaw: PODIUM.yaw }, night: false, toy: true,
    update(_dt, _t, camera) { const an = camera.position.y < RAUM.y1; for (const m of nurInnen) m.visible = an;
      const { x, z } = camera.position; [x < 180, x > -180, z < 212, z > -212].forEach((zeigen, i) => { for (const m of wand[i]) m.visible = zeigen; }); },
    dispose() { group.traverse(o => { if (o instanceof THREE.InstancedMesh) o.dispose(); if (o instanceof THREE.Mesh) o.geometry.dispose(); }); l.dispose(); },
  };
}

/** Holzeisenbahn: Oval aus zwei Halbkreisen (r) und Geraden (l). */
const GLEIS = { x: 70, z: -122, ry: 0.06, r: 20, l: 46 };
const PODIUM = { x: -50, z: 24, yaw: -Math.PI / 2 };

// ---------------------------------------------------------------- Raum und Möbel
function raum(b: Bau): void {
  M.huelle(b, RAUM, { tapete: 0xffffff, paneel: 0xa9bdae, leiste: FARBE.weiss, decke: 0xf6f1e6 });
  M.fenster(b, RAUM); const w = RAUM.fenster;
  M.vorhang(b, 'Vorhang Süd', -172.5, w.z + w.b / 2 + 1, w.z + w.b / 2 + 27, 2, w.y1 + 9, 0xe3b27c, 4); M.vorhang(b, 'Vorhang Nord', -172.5, w.z - w.b / 2 - 27, w.z - w.b / 2 - 1, 2, w.y1 + 9, 0xe3b27c, 9);
  M.tuer(b.at('Tür', 180, BODEN, M.TUER.z, -Math.PI / 2)); M.schalter(b.at('Schalter', 180, 66, -93, -Math.PI / 2));
  for (const [x, z, ry] of [[180, 34, -1], [-180, 132, 1]]) M.steckdose(b.at('Steckdose', x, 14, z, ry * Math.PI / 2));
}

function moebel(b: Bau, auf: (n: string, x: number, z: number, ry?: number, g?: number) => Ort, fl: (x: number, z: number, w: number, d: number, ry: number, y: number) => void, W: (n: string) => THREE.BufferGeometry): void {
  const H = Math.PI / 2;
  // Bett an der Südwand: Die Bahn läuft darunter durch
  const bett = auf('Bett', 0, 174.5), top = M.bett(bett, 20.5);
  bett.geo('bett', W('decke'), 0, top, 0); bett.geo('bett', W('kissen'), -54, top - 0.6, 3, 0xffffff, { ry: 0.08 }); bett.geo('stoff', W('kissen'), -46, top + 2.4, -6, FARBE.senf, { ry: -0.25, rz: 0.22, s: 0.72 });
  fl(0, 174.5, 138, 62, 0, top - 0.5);
  pappschild(bett.at(75.6, 22.6, -11.7, H), 26);   // hängt am Fußteil, den Fahrern entgegen

  // Schreibtisch am Fenster mit Lampe, Büchern und Stiften
  const tisch = auf('Schreibtisch', -157, -19, H), T = 51; M.schreibtisch(tisch, 74, T, 38); fl(-157, -19, 74, 38, H, T + BODEN);
  const pl = tisch.at(0, T, 0); M.tischlampe(pl.at(5.6, 0, -1, 0), FARBE.terra);
  S.stiftebecher(pl.at(-22, 0, -8), FARBE.petrol); M.buch(pl.at(-10, 0, 4, 0.3), 8, 15, 21, 2.2); M.buch(pl.at(-10.5, 2.2, 3.6, 0.12), 1, 14, 20, 1.8); S.globus(pl.at(-31, 0, 2, 0.6), 6.2);
  pl.box('papier', 13, 0.12, 18, 0.05, 23, 0.08, 4, 0xfdf8ec, { ry: -0.2 }); S.stift(pl.at(27, 0.1, 6, 1.1), 10, FARBE.salbei);
  M.stuhl(auf('Stuhl', -121, -13, H + 0.45)); fl(-121, -13, 24, 24, H + 0.45, 29);

  // Regal an der Westwand: Blickfang nach dem Looping
  const reg = auf('Regal', -168.2, -152, H), R = zufall(11); let nr = 3;
  const reihe = (f: Ort, x: number, bis: number, h: number) => { while (true) { const d = 1.9 + R() * 2.1; if (x + d > bis) break; M.buchStehend(f, nr = (nr + 5) % 12, x, 0, 0.5 + R() * 1.4, 15, h * (0.72 + R() * 0.2), d, R() < 0.12 ? 0.05 : 0); x += d + 0.06; } return x; };
  M.regal(reg, 88, 126, 21, (f, i, j, w, h) => {
    const k = j * 2 + i;
    if (k === 0) { S.bloecke.quader(f.at(11, 0, 0), 17, 13, 15, FARBE.senf); S.bloecke.quader(f.at(30.5, 0, 0), 17, 13, 15, FARBE.salbei); S.ball(f.at(11, 13, 0), 5, [FARBE.terra, FARBE.creme], 0.2); S.figur(f.at(29, 13, 2, 0.1), FARBE.petrol, 1, 1.6); }
    else if (k === 1) { const x = reihe(f, 0.8, w * 0.62, h); S.tier(f.at(Math.max(x + 6, w - 8), 0, 2, 0.1), 'elefant', 10, 0x6f93a8); }
    else if (k === 2) reihe(f, 0.8, w - 1, h);
    else if (k === 3) { S.roboter(f.at(9, 0, 1, 0.2, ), FARBE.terra); S.stapelturm(f.at(22, 0, 2)); S.wuerfel(f.at(34, 0, 1, 0.3), 7, 0); S.wuerfel(f.at(34.4, 7, 0.6, -0.2), 7, 1); }
    else if (k === 4) { S.globus(f.at(10, 0, 0, 0.5), 8.4); reihe(f, 21, w - 1, h); }
    else if (k === 5) { reihe(f, 0.8, w * 0.5, h); S.haus(f.at(w * 0.5 + 11, 0, 2, -0.1), 11, 10, 9, FARBE.creme, FARBE.terra); }
    else if (k === 6) { reihe(f, 0.8, w * 0.4, h); for (let q = 0; q < 4; q++) S.figur(f.at(w * 0.4 + 5 + q * 5, 0, 3 - (q % 2) * 3, (q - 1.5) * 0.15), [FARBE.salbei, FARBE.terra, FARBE.senf, FARBE.petrol][q], q % 3, 1.7); }
    else { S.regenbogen(f.at(13, 0, 0), 11); reihe(f, 26, w - 1, h); }
  }); fl(-168.2, -152, 88, 21, H, 126);
  S.turm(reg.at(-28, 126, 0), 3, 5, 6); M.buch(reg.at(12, 126, 0, 0.2), 6, 15, 22, 3); M.buch(reg.at(12.4, 129, 0, 0.05), 11, 14, 20, 2.4); S.tier(reg.at(12, 131.4, 1, 0.1), 'dino', 13, FARBE.salbei);

  // Kommode an der Nordwand, darüber Kinderzeichnungen
  const kom = auf('Kommode', -42, -199, 0); M.kommode(kom, 52, 48, 22); fl(-42, -199, 52, 22, 0, 47.5);
  S.roboter(kom.at(-16, 48, 1, 0.25, 0, 0, 1.1), FARBE.petrol); M.buch(kom.at(4, 48, 0, 0.15), 0, 15, 20, 2.6); M.buch(kom.at(4.4, 50.6, 0.2, -0.1), 4, 14, 19, 2.2); S.kreisel(kom.at(5, 52.8, 0), FARBE.terra, FARBE.senf); S.stapelturm(kom.at(19, 48, 1));

  // Kleiderschrank in der Südostecke
  const sch = auf('Schrank', 140, 193.2, Math.PI); M.schrank(sch, 72, 132, 33); fl(140, 193.2, 72, 33, 0, 133);
  for (const [x, w, h, f] of [[-18, 26, 14, 0xc99a6b], [14, 30, 11, FARBE.petrol]]) { sch.box('lack', w, h, 22, 0.6, x, 133.6 + h / 2, 0, f); sch.box('lack', w + 1.4, 3, 23.2, 0.6, x, 133.6 + h, 0, f); }

  // Spielzeugkiste an der Ostwand
  const kis = auf('Spielzeugkiste', 163.6, -122, -H); M.truhe(kis, 44, 21, 17); fl(163.6, -122, 44, 17, H, 18);
  for (const [x, y, z, r, f] of [[-15, 15, 0, 5.2, 0], [-5, 16, 2, 4, 1], [13, 14, -1, 5.6, 2]]) S.ball(kis.at(x, y, z, x), r, [[FARBE.terra, FARBE.creme], [FARBE.petrol, FARBE.senf, FARBE.creme], [FARBE.salbei, FARBE.creme, FARBE.rosa]][f], 0.6);
  S.wuerfel(kis.at(4, 18, 0, 0.5, 0.3), 6.5, 9); S.stift(kis.at(3, 20, 4, 0.9, 0, 0.5), 15, FARBE.senf, 0.8);

  // Leseecke mit Teddy im Südwesten: Er schaut den Fahrern entgegen, die unter dem Bett hervorkommen
  const lese = auf('Leseecke', -124, 194, 0); lese.geo('bett', W('sitzkissen'), 0, -0.4, 0); lese.geo('stoff', W('sitzkissen'), 12.5, 1, 11.6, FARBE.senf, { rx: -1.15, ry: 0.15, s: 0.82 });
  const t = BAER.m.copy(lese.at(-2.5, 8.6, 2.6, 0.93).m), baer = b.at('Teddy', 0, 0, 0); for (const [n, mat, f] of [['baer', 'stoff', 0xffffff], ['baer_gesicht', 'lack', 0xffffff], ['baer_schal', 'stoff', FARBE.terra]] as const) b.add(baer.name, mat, W(n), t, f, { ao: false });
  M.buch(lese.at(-29, 0, 2, 0.2), 5, 16, 22, 3); M.buch(lese.at(-28.6, 3, 2.2, -0.12), 7, 15, 21, 2.6); M.buch(lese.at(-29, 5.6, 1.8, 0.3), 2, 14, 20, 2.2); S.ball(lese.at(-28.8, 7.8, 2), 3.4, [FARBE.petrol, FARBE.creme], 0.4); fl(-153, 196, 16, 22, 0.2, 7.4);

  // Wände: Bilder, Uhr, Wimpel
  const bild = (name: string, x: number, y: number, z: number, ry: number) => b.at(name, x, y, z, ry);
  M.bilderrahmen(bild('Bild Rakete', 46, 92, -212, 0), 42, 59, px(2, 2, 508, 720), 0xffffff); M.bilderrahmen(bild('Bild Langhals', 100, 86, -212, 0), 32, 45, px(1026, 2, 508, 720), FARBE.creme, 'lack');
  M.bilderrahmen(bild('Bild Berge', 0, 112, 212, Math.PI), 40, 56, px(514, 2, 508, 720), 0xffffff); M.wanduhr(bild('Uhr', 180, 112, 30, -H)); M.wimpel(bild('Wimpel Nord', -42, 138, -211.4, 0), 120, 3); M.wimpel(bild('Wimpel Ost', 179.4, 128, 110, -H), 100, 2.6);
  S.tafelbild(bild('Zeichnung Haus', -56, 78, -212, 0), 18, 25, 1536, 362, 256, 362, 0.05); S.tafelbild(bild('Zeichnung Auto', -30, 80, -212, 0), 18, 25, 1792, 362, 256, 362, -0.04);
  S.tafelbild(bild('Zeichnung Ost', 180, 78, 104, -H), 18, 25, 1792, 362, 256, 362, 0.04); S.tafelbild(bild('Zeichnung Ost 2', 180, 80, 80, -H), 18, 25, 1536, 362, 256, 362, -0.05);
}
const BAER = { m: new THREE.Matrix4() };

// ---------------------------------------------------------------- Aufbauten an der Strecke
function strecke(b: Bau, track: Track, flaechen: Flaeche[]): void {
  startbogen(b, track, 0, standHoehe); loopingGeruest(b, track, standHoehe);
  [701, 718.5, 736, 753.5, 771, 788.5, 876, 893.5, 911, 928.5, 946, 963.5, 981].forEach((s, i) => { const f = stapelUnter(b, track, s, 16.6, 31 + i * 7, standHoehe); if (f) flaechen.push(f); });
  for (const [s, f] of [[806, FARBE.terra], [823.5, FARBE.petrol], [853.5, FARBE.salbei]]) pfeiler(b, track, s, f, standHoehe);
  const z = track.zones[0]; if (z) for (const [d, q] of [[20, 1], [20, -1], [44, 1], [44, -1], [68, 1]].filter(([d, q]) => d !== 44 || q > 0)) pfeilschild(b, track, z.start - d, q, standHoehe);
}

// ---------------------------------------------------------------- Spielzeug, in Szenen geordnet
function spielzeug(b: Bau, auf: (n: string, x: number, z: number, ry?: number, g?: number) => Ort, fl: (x: number, z: number, w: number, d: number, ry: number, y: number) => void): void {
  const H = Math.PI / 2, F5 = [FARBE.terra, FARBE.senf, FARBE.petrol, FARBE.salbei, FARBE.rosa];
  // Startgerade: Tribüne mit Zuschauern, Wort „START“
  const tr = auf('Tribüne', 66, 5.5, Math.PI); tribuene(tr, 34, 3).forEach((p, i) => { if ((i * 7) % 10 < 8) S.figur(p.at(0, 0, 0, Math.sin(i * 3.1) * 0.3), F5[(i * 3) % 5], (i * 5) % 3, 0.86); });
  S.wort(auf('Wort START', 72, -27, -0.22), 'START', 7.4, 3);
  // Podium: Publikum am Rand, Würfel im Hintergrund
  [[-67, 33], [-64, 37], [-35, 35], [-32, 31], [-69, 28]].forEach(([x, z], i) => S.figur(auf('Publikum', x, z, Math.atan2(PODIUM.x - x, PODIUM.z - 4 - z)), F5[(i * 2 + 1) % 5], i % 3, 1.05));
  S.wort(auf('Wort STARK', -50, 43.2, Math.PI), 'STARK', 5.6, 8);

  // Burg auf dem runden Teppich: Landmarke an der Ostgeraden
  S.burg(auf('Burg', 92, 92, H - 0.25, 1.15)); fl(92, 92, 38, 22, H - 0.25, 12);
  [[121, 78, 1.2], [118, 106, 1.9], [123, 92, 1.5]].forEach(([x, z, r], i) => S.figur(auf('Ritter', x, z, r), [FARBE.petrol, FARBE.terra, FARBE.senf][i], 2, 1.5));
  S.tier(auf('Dino', 70, 124, -0.5), 'dino', 21, 0x6d9a78);
  // Erste Kurve: Roboter innen, großer Ball geradeaus
  S.roboter(auf('Roboter', 116, 32, -2.2, 1.5), FARBE.petrol); S.ball(auf('Wasserball', 167.5, -6, 0.6), 10.5, [FARBE.terra, FARBE.creme, FARBE.petrol, FARBE.creme, FARBE.senf, FARBE.creme]);
  // Ostwand: Bücherreihe mit Stützen
  const br = auf('Bücherreihe', 171.5, 72, -H); let x = -21; [1, 6, 3, 10, 8, 5, 0, 7, 2, 11].forEach((n, i) => { const d = 3 + ((i * 7) % 5) * 0.42; M.buchStehend(br, n, x, 0, 0, 14, 20 + ((i * 5) % 4) * 1.6, d); x += d + 0.08; }); M.buchStehend(br, 4, x + 3.5, 0, 0, 14, 21, 3, 0.16); S.bloecke.quader(br.at(-24.4, 0, 0), 5, 9, 12, FARBE.terra); S.bloecke.dach(br.at(-24.4, 9, 0), 5, 4, 12, FARBE.senf);
  // Südostkurve innen: Würfelturm
  const tu = auf('Würfelturm', 116, 137, -0.9); S.wuerfel(tu.at(-4, 0, 0, 0.1), 7.4, 7); S.wuerfel(tu.at(4, 0, 0.4, -0.12), 7.4, 1); S.wuerfel(tu.at(0.3, 7.4, 0.2, 0.2), 7.4, 15); S.bloecke.kegel(tu.at(0.2, 14.8, 0.2), 3.4, 7, FARBE.terra);

  // Unter dem Bett und davor: Verlorenes
  S.murmel(auf('Murmel Bett', 22, 150), 2.2, FARBE.petrol); S.murmel(auf('Murmel Bett', 27, 147.5), 1.6, FARBE.terra); S.stift(auf('Stift Bett', -24, 149, 0.5), 22, FARBE.senf, 0.85);
  const ki = auf('Bettkasten', 50, 195, 0); ki.box('holz', 34, 11, 22, 0.8, 0, 6.4, 0, 0xffffff); ki.box('stoff', 30, 4, 18, 1.8, 0, 12, 0, FARBE.rosa, { kante: 2 }); for (const q of [-13, 13]) ki.stab('gummi', 1.2, 2, q, 1.2, -8, FARBE.dunkel, { rx: H, seg: 12 });
  S.tier(auf('Elefant', -55, 141, 0.25), 'elefant', 15, 0x7f9fb2);

  // Südwesten: Murmeln und Kreisel im Kurveninneren, Xylophon vor der Rampe
  [[-116, 121, 4.4, FARBE.petrol], [-108, 117, 3.2, FARBE.terra], [-111, 127, 2.7, FARBE.senf], [-104.5, 123, 2.1, FARBE.salbei], [-121, 113, 2.1, 0x7a5c94], [-101, 115, 1.6, FARBE.rosa]].forEach(([a, c, r, f]) => S.murmel(auf('Murmel', a, c), r, f));
  S.kreisel(auf('Kreisel', -124, 95, 0.4, 1.7), FARBE.terra, FARBE.senf); S.xylophon(auf('Xylophon', -72, 92, 0.35, 1.3)); S.ball(auf('Ball Süd', -38, 100, 1), 6.4, [FARBE.salbei, FARBE.creme, FARBE.senf, FARBE.creme]);
  const st2 = auf('Säulentor', 22, 92, 0.5); S.bloecke.saeule(st2.at(-7, 0, 0), 2, 12, FARBE.terra); S.bloecke.saeule(st2.at(7, 0, 0), 2, 12, FARBE.petrol); S.bloecke.holz(st2.at(0, 12, 0, 0.03), 20, 2.4, 5); S.bloecke.bogen(st2.at(0, 14.4, 0), 12, 7, 4, FARBE.senf); S.bloecke.quader(st2.at(13, 0, 5, 0.6), 8, 3.2, 4, FARBE.salbei); S.bloecke.dach(st2.at(-14, 0, 6, -0.5), 8, 5, 4, FARBE.rosa);

  // Unter dem Fenster: Stapelturm und wackliger Klotzturm
  S.stapelturm(auf('Stapelturm', -146, 33, 0, 1.6)); S.turm(auf('Klotzturm', -125, 40, 0.3), 5, 21, 6.4); S.bloecke.bogen(auf('Klotz', -109, 30, 0.7), 11, 6, 5, FARBE.salbei);

  // Nordosten: Holzeisenbahn rund ums Dorf
  const ei = auf('Eisenbahn', GLEIS.x, GLEIS.z, GLEIS.ry), { r, l: g } = GLEIS; S.schienen(ei, r, g); S.lok(ei.at(6, 0.45, r), FARBE.terra); S.wagen(ei.at(-3, 0.45, r), FARBE.petrol, 0); S.wagen(ei.at(-11, 0.45, r), FARBE.senf, 1); S.wagen(ei.at(-19, 0.45, r), FARBE.salbei, 2);
  S.haus(ei.at(-14, 0, -3, 0.3), 9, 7, 7, FARBE.creme, FARBE.terra); S.haus(ei.at(2, 0, -6, -0.2), 8, 9, 7, 0xe9c48d, FARBE.petrol); S.haus(ei.at(16, 0, -1, -0.5), 10, 6, 7, FARBE.creme, FARBE.salbei);
  [[-26, 4, 9], [-23, -9, 11], [-5, 6, 8], [8, 5, 9], [26, 7, 11], [29, -6, 8.5], [10, -11, 10]].forEach(([a, c, h], i) => S.baum(ei.at(a, 0, c), h, [0x5f8f63, 0x7aa36a, 0x4d7f6b][i % 3])); for (const [a, c, k] of [[-8, 1, 0], [-5.5, 0, 1], [9, -1, 2]]) S.figur(ei.at(a, 0, c, k), F5[k + 1], k, 0.62);
  // Looping: Regenbogen im Inneren, Giraffe neben dem Gerüst
  S.regenbogen(auf('Regenbogen', -22, -133, 0.35), 17); S.tier(auf('Giraffe', 43, -206.5, 0.12), 'giraffe', 30, 0xe0a544);

  // Nordwesten: Tierparade an der Westgeraden, Malecke vor dem Teppich
  S.tier(auf('Parade Giraffe', -66, -121, Math.PI - 0.5), 'giraffe', 33, 0xe0a544); S.tier(auf('Parade Elefant', -69, -100, Math.PI - 0.45), 'elefant', 20, 0x7f9fb2); S.tier(auf('Parade Dino', -71, -79, Math.PI - 0.5), 'dino', 17, FARBE.terra);
  S.malbuch(auf('Malbuch', -35, -84, 0.2), 34); [0, 1, 2, 3, 4, 5].forEach(i => S.stift(auf('Stifte', -8.5 + Math.cos(i * 0.16) * 3 + (i % 2) * 1.2, -92 + i * 3.1 - Math.sin(i * 0.1), -0.25 + i * 0.1), 17 - (i % 3) * 2.4, [...F5, 0x5d88a8][i], 0.85));
  // Zwischen Regal und Westgerader: große Klötze
  const ec = auf('Klotzecke', -134, -186, 0.5); S.turm(ec, 7, 13, 7.5); S.bloecke.quader(ec.at(12, 0, 4, 0.3), 12, 6, 7, FARBE.petrol); S.bloecke.dach(ec.at(12, 6, 4, 0.32), 12, 6, 7, FARBE.terra); S.bloecke.saeule(ec.at(-10, 0, 7), 3, 11, FARBE.senf);
  S.ball(auf('Ball West', -133, -92, 0.4), 8, [FARBE.petrol, FARBE.creme, FARBE.terra, FARBE.creme]); S.wort(auf('Wort GAS', -120, -66, 1.1), 'GAS', 8, 5);
}

// ---------------------------------------------------------------- Boden
/** Grundrisse aller Dinge, die unten aufstehen, dazu die Bahn: daraus entsteht der Kontaktschatten. */
function schattenFlaechen(b: Bau, track: Track): { p: [number, number][]; nah: number; weit: number }[] {
  const out: { p: [number, number][]; nah: number; weit: number }[] = [], v = new THREE.Vector3();
  for (const t of b.teile) {
    const { min, max } = t.box, e = t.m.elements; let lo = Infinity, hi = -Infinity; for (let i = 0; i < 8; i++) { const y = e[1] * (i & 1 ? max.x : min.x) + e[5] * (i & 2 ? max.y : min.y) + e[9] * (i & 4 ? max.z : min.z) + e[13]; lo = Math.min(lo, y); hi = Math.max(hi, y); }
    if (t.name === 'Eisenbahn' && hi - lo < 1) continue;   // Schienenbögen: der umschließende Quader wäre viel zu groß
    if (lo > 24 || t.name.startsWith('Wand') || t.name.startsWith('Paneel')) continue;
    const p: [number, number][] = []; const dick = Math.abs(e[5]) > Math.max(Math.abs(e[1]), Math.abs(e[9])) ? 'y' : Math.abs(e[1]) > Math.abs(e[9]) ? 'x' : 'z';   // Achse, die nach oben zeigt
    for (const [a, c] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const A = a ? max : min, C = c ? max : min; v.set(dick === 'x' ? min.x : A.x, dick === 'y' ? min.y : dick === 'x' ? A.y : C.y, dick === 'z' ? min.z : C.z).applyMatrix4(t.m); p.push([v.x, v.z]); }
    const nahe = Math.max(0, 1 - Math.max(0, lo - BODEN - 0.3) / 3); out.push({ p, nah: nahe * 0.9, weit: Math.min(1, 0.3 + (hi - lo) / 26) * Math.max(0, 1 - (lo - BODEN) / 26) });
  }
  const q = (i: number, l: number): [number, number] => { i = (i % track.n) * 3; return [track.p[i] + track.rgt[i] * l, track.p[i + 2] + track.rgt[i + 2] * l]; };
  const oval = (a: number, d: number): [number, number] => { const x = Math.cos(a) * (GLEIS.r + d) + Math.sign(Math.cos(a)) * GLEIS.l / 2, z = Math.sin(a) * (GLEIS.r + d), c = Math.cos(GLEIS.ry), s = Math.sin(GLEIS.ry); return [GLEIS.x + x * c + z * s, GLEIS.z - x * s + z * c]; };
  for (let i = 0; i < 40; i++) { const a = (i + 0.5) * Math.PI / 20, b2 = (i + 1.5) * Math.PI / 20; out.push({ p: [oval(a, -2.2), oval(b2, -2.2), oval(b2, 2.2), oval(a, 2.2)], nah: 0.9, weit: 0.35 }); }
  for (let i = 0; i < track.n; i += 6) { const y = track.p[i * 3 + 1]; if (y > 14) continue; out.push({ p: [q(i, -7.5), q(i + 7, -7.5), q(i + 7, 7.5), q(i, 7.5)], nah: Math.max(0, 0.95 - y * 0.5), weit: 0.55 * Math.max(0.25, 1 - y / 14) }); }
  return out;
}

function teppiche(group: THREE.Group, l: Lager, nah: (x: number, z: number) => number): void {
  const s = l.s, { w, d } = TEPPICH, bild = l.bild('teppich_col', true, true), lagen = [0, 8, 14][s], weich = (d: number) => { const t = Math.min(1, Math.max(0, (d - 7.5) / 1.7)); return t * t * (3 - 2 * t); };
  const gitter = (punkt: (u: number, v: number) => [number, number], nu: number, nv: number, rand: (u: number, v: number) => number, m: THREE.Matrix4, farbe?: (x: number, z: number) => THREE.Color) => {
    const pos: number[] = [], nor: number[] = [], uv: number[] = [], ho: number[] = [], col: number[] = [], idx: number[] = [], p = new THREE.Vector3();
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, [x, z] = punkt(u, v); pos.push(x, 0, z); nor.push(0, 1, 0); uv.push(u, 1 - v); p.set(x, 0, z).applyMatrix4(m); ho.push(FLOR * weich(nah(p.x, p.z)) * Math.min(1, rand(u, v) / 0.9 + 0.25)); if (farbe) { const c = farbe(x, z); col.push(c.r, c.g, c.b); } }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, c = a + nu + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
    const g = geo(pos, nor, uv, idx); g.setAttribute('hoch', new THREE.Float32BufferAttribute(ho, 1)); if (farbe) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
  };
  // Flor wird zur Tiefe hin dunkler; ganz unten bleibt das Grundgewebe.
  const code = 'diffuseColor.rgb *= (.42 + .62 * vL) * (.86 + .28 * mix(ff.g, .5, fern));';
  const lege = (g: THREE.BufferGeometry, m: THREE.Matrix4, name: string, farbe: THREE.Texture | null) => {
    const grund = l.merke(new THREE.MeshStandardMaterial({ map: farbe, vertexColors: !farbe, roughness: 1, color: s ? 0x8f8a84 : 0xffffff }));
    if (!s) { const n = l.bild('flor_nrm', false); n.repeat.set(farbe ? w / 10 : 6, farbe ? d / 10 : 6); grund.normalMap = n; }
    const a = new THREE.Mesh(g, grund); a.name = name; a.applyMatrix4(m); a.receiveShadow = true; group.add(a); if (!s) return;
    const f = new THREE.InstancedMesh(g, flor(l, name, farbe, { lagen, fein: 0.1, uv: 'position.xz', farbcode: code }), lagen), id = new THREE.Matrix4(); for (let i = 0; i < lagen; i++) f.setMatrixAt(i, id);
    f.name = name + '-flor'; f.applyMatrix4(m); f.receiveShadow = true; f.frustumCulled = true; group.add(f);
  };
  const m1 = new THREE.Matrix4().makeRotationY(TEPPICH.ry).setPosition(TEPPICH.x, GRUND, TEPPICH.z), n = [1, 44, 64][s], nz = [1, 30, 42][s];
  lege(gitter((u, v) => [(u - 0.5) * w, (v - 0.5) * d], n, nz, (u, v) => Math.min(Math.min(u, 1 - u) * w, Math.min(v, 1 - v) * d), m1), m1, 'teppich', bild);
  const m2 = new THREE.Matrix4().setPosition(RUND.x, GRUND + 0.01, RUND.z), R = RUND.r, aus = new THREE.Color(0xd98f7a), inn = new THREE.Color(0xefe0c4), ring = new THREE.Color(0x33566b);
  lege(gitter((u, v) => [Math.cos(-u * Math.PI * 2) * v * R, Math.sin(-u * Math.PI * 2) * v * R], [40, 44, 64][s], [12, 10, 14][s], (_u, v) => (1 - v) * R, m2, (x, z) => { const q = Math.hypot(x, z) / R; return q > 0.86 ? ring : q > 0.6 ? aus : inn; }), m2, 'teppich-rund', null);
  // Eingefasster Rand
  const rand = (p: [number, number, number][], m: THREE.Matrix4, f: number) => { const g = schlauch(p, 0.34, [60, 120, 200][s], 6, true), e = new THREE.Mesh(g, l.merke(new THREE.MeshStandardMaterial({ color: f, roughness: 0.95 }))); e.applyMatrix4(m); e.name = 'teppichrand'; e.castShadow = e.receiveShadow = true; group.add(e); };
  rand(Array.from({ length: 48 }, (_, i) => { const a = i / 48 * Math.PI * 2; return [Math.cos(a) * R, 0.16, Math.sin(a) * R] as [number, number, number]; }), m2, 0x33566b);
}

/** Feines Fell in Schichten für den Teddy (nur hohe Stufen). */
function baerenfell(l: Lager, g: THREE.BufferGeometry): THREE.InstancedMesh {
  const n = 9, q = g.clone(); q.setAttribute('hoch', new THREE.Float32BufferAttribute(new Float32Array(q.attributes.position.count).fill(0.62), 1));
  const f = new THREE.InstancedMesh(q, flor(l, 'baer', null, { lagen: n, fein: 0.16, uv: 'uv * 10.', farbcode: 'diffuseColor.rgb *= (.5 + .62 * vL) * (.84 + .32 * mix(ff.g, .5, fern));', normale: true }), n), id = new THREE.Matrix4();
  for (let i = 0; i < n; i++) f.setMatrixAt(i, id); f.applyMatrix4(BAER.m); f.name = 'teddyfell'; f.receiveShadow = true; return f;
}

/** Höhe der obersten Fläche unter (x, y, z): Liste gedrehter Rechtecke, ohne Strahltest. */
function hoehen(liste: Flaeche[]): (x: number, z: number, y: number) => number {
  const f = liste.map(a => ({ ...a, c: Math.cos(a.ry), s: Math.sin(a.ry), w: a.w / 2, d: a.d / 2, r: Math.hypot(a.w, a.d) / 2 }));
  return (x, z, y) => {
    let h = imTeppich(x, z) ? GRUND + FLOR * 0.5 : BODEN;
    for (const a of f) { if (a.y <= h || a.y > y + 0.8) continue; const u = x - a.x, v = z - a.z; if (Math.abs(u) > a.r || Math.abs(v) > a.r) continue; if (Math.abs(u * a.c - v * a.s) < a.w && Math.abs(u * a.s + v * a.c) < a.d) h = a.y; }
    return h;
  };
}

// ---------------------------------------------------------------- Fahrbahn
function bahnLook(l: Lager, floorAt: Environment['floorAt']): TrackLook {
  const s = l.s, std = (o: THREE.MeshStandardMaterialParameters) => l.merke(new THREE.MeshStandardMaterial(o)), nrm = l.bild('strasse_nrm', false), rau = l.bild('strasse_rau', false), v = new THREE.Vector2(0.7, 0.7);
  const belag = { normalMap: nrm, normalScale: v, roughnessMap: rau, roughness: 1 };
  return {
    surface: std({ map: l.bild('strasse_col', true), ...belag }), loop: std({ map: l.bild('looping_col', true), ...belag, roughness: 0.85 }),
    side: std({ color: 0x2c2e34, roughness: 0.5 }), rail: std({ color: 0xd5d8dc, metalness: 1, roughness: 0.3 }), line: std({ color: 0xf1ede2, roughness: 0.5 }), curbA: std({ color: 0xcf4527, roughness: 0.45 }),
    support: std({ color: FARBE.creme, roughness: 0.42 }), accent: std({ color: 0xf0641c, roughness: 0.38 }), guard: std({ color: 0xf3eee2, roughness: 0.4 }),
    thickness: 0.45, detail: s, supports: true,
    // Hohe Abschnitte tragen Bücher und Pfeiler, dort braucht es keine Stützen.
    floorAt: (x, z, y) => y > 6.5 ? y : floorAt(x, z, y),
  };
}

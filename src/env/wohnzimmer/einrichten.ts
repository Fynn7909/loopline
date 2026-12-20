import * as THREE from 'three';
import type { Track } from '../../../shared/track/track.ts';
import { px, type Bau, type Ort } from '../kit.ts';
import { buchStehend } from '../moebel.ts';
import { stapelUnter, type Flaeche } from '../streckenbau.ts';
import * as A from './bahn.ts';
import * as D from './deko.ts';
import { form, W } from './formen.ts';
import { BODENLAMPE, KAMIN, LESE, PILZ, RAUM, TV, WANDLEUCHTEN } from './masse.ts';
import * as M from './moebel.ts';
import { DRUCK, raum, wandbild } from './raum.ts';

/** Stellt das ganze Zimmer hin. Läuft ohne Browser, damit der Freiraum auch außerhalb des Spiels geprüft werden kann. */
export const TEPPICH = { x: 4, z: 113, w: 176, d: 100, ry: -0.03 }, FLOR = 0.5, BODEN = RAUM.y0, GRUND = BODEN + 0.04;
export const PODIUM = { x: -22, z: 113, yaw: -Math.PI / 2 };
export const imTeppich = (x: number, z: number): boolean => { const c = Math.cos(TEPPICH.ry), s = Math.sin(TEPPICH.ry), a = x - TEPPICH.x, b = z - TEPPICH.z; return Math.abs(a * c - b * s) < TEPPICH.w / 2 && Math.abs(a * s + b * c) < TEPPICH.d / 2; };
export const standHoehe = (x: number, z: number): number => imTeppich(x, z) ? GRUND + FLOR * 0.5 : BODEN;
const H = Math.PI / 2;

export function einrichten(b: Bau, track: Track, weich: (n: string) => THREE.BufferGeometry): Flaeche[] {
  form.s = b.s;
  const fl: Flaeche[] = [], f = (x: number, z: number, w: number, d: number, ry: number, y: number) => { fl.push({ x, z, w, d, ry, y }); }, auf = (n: string, x: number, z: number, ry = 0, g = 1): Ort => b.at(n, x, standHoehe(x, z), z, ry, 0, 0, g), kissen = weich('kissen');
  raum(b); f(212, KAMIN.z, 24, 96, 0, KAMIN.y1 + 18);

  // ---------- Tragende Möbel ----------
  M.sofa(b, kissen); const S = M.SOFA, kz = S.z0 + S.tiefe; f((S.x0 + S.x1 - 18) / 2, (S.z0 + 18 + kz) / 2, S.x1 - 18 - S.x0, kz - S.z0 - 18, 0, M.SITZ); f((S.x1 - S.tiefe + S.x1 - 18) / 2, (kz + S.z1) / 2, S.tiefe - 18, S.z1 - kz, 0, M.SITZ); f((S.x0 + S.x1) / 2, S.z0 + 9, S.x1 - S.x0, 18, 0, 53); f(S.x1 - 9, (S.z0 + S.z1) / 2, 18, S.z1 - S.z0, 0, 53);
  const T = M.TISCHPLATTE; const tisch = b.at('Couchtisch', T.x, BODEN, T.z); M.couchtisch(tisch, T.w, T.d, M.TISCH - BODEN); f(T.x, T.z, T.w, T.d, 0, M.TISCH);
  const B = M.BORDPLATTE; const bord = b.at('Sideboard', B.x, BODEN, B.z); M.sideboard(bord, B.w, B.d, M.BORD - BODEN); f(B.x, B.z, B.w, B.d, 0, M.BORD);

  // ---------- Aufbauten ----------
  A.startportal(b, track, 0, standHoehe); for (const z of track.zones) if (z.kind === 'loop') A.loopingTurm(b, track, z, standHoehe, 11.4);
  [328, 345.5, 363, 380.5, 398].forEach((s, i) => { const q = stapelUnter(b, track, s, 16.8, 51 + i * 9, standHoehe); if (q) fl.push(q); });
  [1082, 1099.5, 1117, 1134.5].forEach((s, i) => { const q = stapelUnter(b, track, s, 16.8, 17 + i * 5, standHoehe); if (q) fl.push(q); });
  for (const s of [760, 776, 792, 807]) A.bock(b, track, s, standHoehe); for (const s of [1329, 1352, 1375, 1398, 1474, 1496, 1518, 1540, 1561, 1581, 1599]) A.bock(b, track, s, standHoehe);
  A.bogenbruecke(b, track, 1400, 1472, 13);
  const sprung = track.zones.find(z => z.kind === 'jump'); if (sprung) {
    const a = sprung.gapStart, e = sprung.gapEnd; A.keil(b, track, sprung.start + 1, a, M.SITZ); A.keil(b, track, e, Math.min(sprung.end, e + 34), M.TISCH); A.kante(b, track, a - 0.2, 1); A.kante(b, track, e + 0.2, -1);
    for (const d of [6, 16, 26]) for (const q of [-1, 1]) A.leuchtpfosten(b, track, sprung.start - d, q, () => M.SITZ); A.schild(b, track, sprung.start - 4, -1, () => M.SITZ, 'sprung');
  }
  for (const z of track.zones) if (z.kind === 'loop') for (const [d, q] of [[24, 1], [24, -1]]) A.schild(b, track, z.start - d, q, standHoehe, 'pfeil');

  // ---------- Couchtisch: Kaffee, Bücher, Kerzen ----------
  const tp = (x: number, z: number, ry = 0): Ort => b.at('Tisch-Deko', x, M.TISCH, z, ry); D.untersetzer(tp(26, -192.2)); D.tasse(tp(26, -192.2, 0.7).at(0, 0.4, 0), W.creme); D.fernbedienung(tp(4, -192, 0.08)); D.windlicht(tp(-18, -193.4), 3.4, 8); D.untersetzer(tp(-40, -193)); D.tasse(tp(-40, -193, 2.6).at(0, 0.4, 0), W.ton);
  D.buecher(tp(24, -227.4, H + 0.06), [3, 7, 0], 15, 22, 5); D.kerze(tp(-4, -227), 2, 9); D.kerze(tp(-10, -229), 1.7, 6.4); D.kerze(tp(-9, -223), 2.1, 4.6); D.schale(tp(-34, -226), 8, W.petrol, 'obst'); D.flasche(tp(-58, -228)); D.weinglas(tp(-66, -226)); D.weinglas(tp(-52, -222.8)); D.buecher(tp(-82, -226, -0.15), [9, 5], 15, 20, 9); D.kopfhoerer(tp(-82, -226, 0.5).at(0, 4.6, 0));

  // ---------- Sideboard ----------
  const bp = (x: number, z: number, ry = 0): Ort => b.at('Bord-Deko', x, M.BORD, z, ry); M.pilzlampe(bp(PILZ[0], PILZ[2]), PILZ[1] - M.BORD); D.vase(bp(12, -164.5), 17, W.ton, 0, 'matt'); D.graeser(bp(12, -164.5).at(0, 15, 0), 20, [4, 9, 13][b.s], 0xc9a873, 8);
  let x = 24; [1, 6, 10, 4, 8, 2, 11, 5].forEach((n, i) => { const d = 2 + (i * 7 % 5) * 0.42; buchStehend(bp(0, -164.5), n, x, 0, 0, 13, 17 + (i * 5 % 4) * 1.5, d, i === 7 ? -0.2 : 0); x += d + 0.07; }); D.vase(bp(54, -165), 11, W.schwarz, 1, 'matt'); D.vase(bp(62, -163.4), 7.4, W.creme, 2, 'matt');
  D.pflanze(bp(82, -164), 'haenge', 17, W.creme, 6, 12); D.schale(bp(44, -129), 4.8, W.messing); D.buecher(bp(26, -129, 1.45), [8, 2], 11.5, 16, 4); D.vase(bp(60, -129.6), 6.5, W.ton, 1, 'matt');

  // ---------- Westen: Fernseher, Kugellampe, Pflanze ----------
  M.fernseher(b); M.kugellampe(b); D.pflanze(b.at('Konsole-Deko', -213.5, 21.6, TV.z - 46), 'haenge', 8, W.ton, 4.4, 3); D.buecher(b.at('Konsole-Deko', -214.5, 21.6, TV.z + 52, 0.1), [0, 9, 3], 10, 15, 6);
  D.pflanze(auf('Gummibaum', -198, 18), 'baum', 92, W.creme, 13, 21); D.pflanze(auf('Palme', -150, -222, 0.4), 'busch', 52, W.schwarz, 11, 33);
  const sn = auf('Pouf', -148, -62, 0.4); M.pouf(sn, 15, 15, W.senf); f(-148, -62, 24, 24, 0, 14); D.magazin(auf('Magazin', -150, -88, 0.5), 1); D.magazin(auf('Magazin', -146, -87, 0.1).at(0, 0.42, 0), 2); D.schale(auf('Popcorn', -128, -50), 8, W.rost, 'popcorn');

  // ---------- Unter der Bogenlampe: Karton der Bahn, Regler, Schallplatten ----------
  D.bahnkarton(auf('Bahnkarton', 60, -66, 0.22)); D.handregler(auf('Regler', 15, -30, 0.5), W.rost); D.handregler(auf('Regler', 24, -26, 0.1), W.petrol);
  D.plattenhuelle(auf('Platten', 4, -84, 0.3), 0); D.plattenhuelle(auf('Platten', 16, -78, -0.35).at(0, 0.36, 0), 1); D.plattenhuelle(auf('Platten', -2, -66, 0.9), 2); D.schallplatte(auf('Platten', 21, -62)); M.pouf(auf('Pouf rund', -14, -46), 13, 13, W.petrol); f(-14, -46, 20, 20, 0, 12);
  D.buecher(auf('Bücherstapel', 94, -42, 0.5), [9, 1, 6, 11, 3], 18, 24, 8); D.tasse(auf('Bücherstapel', 94, -42, 0.5).at(1, 11.6, 0), W.creme); f(94, -42, 18, 24, 0.5, 11); D.hausschuh(auf('Hausschuhe', 132, -118, -0.5), W.petrol); D.hausschuh(auf('Hausschuhe', 143, -113, -0.2), W.petrol);

  // ---------- Südwesten: Bücherregal, Sessel, Plattenspieler ----------
  const rg = auf('Bücherregal', -213.4, 128, H); M.buecherregal(rg, 118, 128, 20, (q, nr, w, h) => {
    if (nr === 1) { D.vase(q.at(8, 0, 0), 16, W.petrol, 0, 'matt'); D.vase(q.at(19, 0, 1), 10, W.creme, 1, 'matt'); return true; } if (nr === 6) { D.pflanze(q.at(w / 2, 0, 0), 'haenge', 14, W.ton, 5, 5); return true; }
    if (nr === 8) { D.buecher(q.at(8, 0, 0, 0.1), [2, 5, 8], 13, 13, 2); D.schale(q.at(8, 7.4, 0), 4.6, W.messing); D.vase(q.at(21, 0, 0), 15, W.schwarz, 2, 'matt'); return true; } if (nr === 11) { for (let k = 0; k < 9; k++) q.box('bild', 0.5, 19.6, 18.6, 0.05, 3 + k * 0.72, 9.8, 0, [W.petrol, W.creme, W.rost, W.senf, W.schwarz][k % 5], { rz: -0.05, kante: 0 }); D.kerze(q.at(20, 0, 0), 2, 8); return true; }
    if (nr === 15) { D.vase(q.at(w / 2, 0, 0), h * 0.8, W.ton, 0, 'matt'); return true; } return false;
  }); f(-213.4, 128, 118, 20, H, 128);
  M.sessel(auf('Sessel', -168, 122, 2.0), kissen); f(-168, 122, 40, 36, 2, 24); const bt = auf('Beistelltisch', LESE[0], LESE[2]); M.beistelltisch(bt, 12, 27); f(LESE[0], LESE[2], 18, 18, 0, 26.5); M.schirmlampe(bt.at(0, 27, 0), LESE[1] - BODEN - 27); D.tasse(bt.at(7.6, 27, 4, 1), W.creme); D.buecher(bt.at(-5, 27, 7, 0.4).at(0, 0, 0, 0, 0, 0, 0.6), [10], 12, 16, 2);
  D.buecher(auf('Lesestapel', -148, 154, 0.3), [4, 0, 7, 2], 16, 22, 12); const pk = auf('Plattenschrank', -206, 218, H + 0.5); pk.box('holz', 40, 22, 26, 0.8, 0, 14, 0, W.nuss); for (const a of [-1, 1]) { for (const c of [-1, 1]) pk.stab('metall', 0.8, 3.4, a * 17, 1.7, c * 10, W.schwarz, { seg: 8 }); pk.box('holz', 19, 19, 0.9, 0.3, a * 9.8, 14, 13, W.nussdunkel); pk.kugel('metall', 0.8, a * 2.4, 14, 14, W.messing); } D.plattenspieler(pk.at(0, 25, 0)); f(-206, 218, 40, 26, H + 0.5, 24.6); D.plattenhuelle(auf('Plattenschrank', -168, 226, 0.4).at(0, 9, 0, 0, 1.2), 1);

  // ---------- Auf dem großen Teppich ----------
  M.pilzlampe(auf('Bodenlampe', BODENLAMPE[0], BODENLAMPE[2]), BODENLAMPE[1]);
  const kw = auf('Bodenkissen', 62, 130, 0.35); kw.geo('stoff', weich('sitzkissen'), 0, -0.4, 0, W.oliv, { s: [1.05, 0.95, 1.05] }); f(62, 130, 34, 34, 0.35, 8); D.magazin(auf('Magazin Süd', 32, 138, -0.4), 0); D.magazin(auf('Magazin Süd', 36, 136, 0.3).at(0, 0.42, 0), 3); D.schale(auf('Popcorn Süd', 46, 92), 7, W.petrol, 'popcorn'); D.windlicht(auf('Windlicht', -60, 146), 5, 13); D.windlicht(auf('Windlicht', -50, 150), 4, 9); D.windlicht(auf('Windlicht', 14, 150), 4.4, 10);
  D.buecher(auf('Stapel Süd', -70, 82, 0.5), [6, 11, 9], 17, 23, 21); f(-70, 82, 17, 23, 0.5, 7);

  // ---------- Osten und Süden: Kamin, Pflanzen, Kleines ----------
  const sims = b.at('Kaminsims', KAMIN.x - 2, KAMIN.y1 + 18.6, KAMIN.z, -H); D.vase(sims.at(-36, 0, 0), 19, W.creme, 0, 'matt'); D.graeser(sims.at(-36, 17, 0), 18, [3, 6, 9][b.s], 0xb98f5a, 17); D.kerze(sims.at(-18, 0, 0), 2, 11); D.kerze(sims.at(-12, 0, 2), 1.8, 7); D.vase(sims.at(34, 0, 0), 12, W.petrol, 1, 'matt'); for (const [a, n] of [[18, 4], [21, 8], [24, 1]]) buchStehend(sims, n, a, 0, 0, 12, 16, 2.6);
  D.pflanze(auf('Geigenfeige', 196, 226), 'baum', 104, W.schwarz, 14, 44); D.pflanze(auf('Farn', 150, 232), 'busch', 40, W.ton, 10, 8); D.pflanze(auf('Farn West', -108, 232), 'busch', 44, W.creme, 10, 14);
  const korb = auf('Holzkorb', 206, 120); for (let k = 0; k < 7; k++) korb.stab('holz', 2, 20, (k % 3 - 1) * 4.6, 3 + Math.floor(k / 3) * 3.8, 0, 0x8c6a48, { rx: H, seg: [7, 10, 14][b.s] }); for (const a of [-1, 1]) korb.box('metall', 1, 14, 1, 0.2, a * 8.6, 7, 8, W.schwarz).box('metall', 1, 14, 1, 0.2, a * 8.6, 7, -8, W.schwarz).box('metall', 1, 1, 17, 0.2, a * 8.6, 13.4, 0, W.schwarz); korb.box('metall', 18, 1, 1, 0.2, 0, 0.6, 8, W.schwarz).box('metall', 18, 1, 1, 0.2, 0, 0.6, -8, W.schwarz);
  D.buecher(auf('Stapel Ost', 112, 60, 0.2), [3, 10, 5], 17, 22, 31); f(112, 60, 17, 22, 0.2, 7); D.pflanze(auf('Farn Mitte', 122, 100), 'busch', 30, W.petrol, 8, 27);

  // ---------- Wände ----------
  for (const [a, c] of WANDLEUCHTEN) M.wandleuchte(b.at('Wandleuchte', a, c, RAUM.z0));
  const n = (x: number, y: number, w: number, h: number, r: [number, number, number, number], q: number = W.schwarz) => wandbild(b.at('Bild Nord', x, y, RAUM.z0), w, h, r, q); n(-86, 92, 44, 60, DRUCK.horizont); n(-30, 92, 44, 60, DRUCK.huegel); n(26, 92, 44, 60, DRUCK.linie); n(140, 92, 34, 46, DRUCK.bogen, W.messing); n(178, 92, 34, 46, DRUCK.zweig, W.messing);
  wandbild(b.at('Bild Ost', RAUM.x1, 92, -50, -H), 60, 78, DRUCK.huegel, W.nuss, 5); wandbild(b.at('Bild West', RAUM.x0, 100, 30, H), 34, 46, DRUCK.linie, W.nuss);
  const uhr = b.at('Uhr', RAUM.x1, 108, KAMIN.z, -H).at(0, 0, 14.4); uhr.stab('lack', 12.4, 1.6, 0, 0, 1, W.schwarz, { rx: H, seg: b.rund + 12 }); const g = new THREE.CircleGeometry(11.6, b.rund + 12), u = g.attributes.uv, r = px(1616, 4, 352, 352); for (let i = 0; i < u.count; i++) u.setXY(i, r[0] + u.getX(i) * (r[2] - r[0]), r[1] + u.getY(i) * (r[3] - r[1])); uhr.geo('bild', g, 0, 0, 1.9, 0xffffff, { fest: false, ao: false });
  return fl;
}

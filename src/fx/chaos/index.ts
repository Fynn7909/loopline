import * as THREE from 'three';
import { DAUER, ITEMS } from '../../../shared/chaos.ts';
import { TICK_RATE, TRACK, laneOffset } from '../../../shared/config.ts';
import { FALL, gefahrAt, TREFFER, WARNUNG } from '../../../shared/gefahr.ts';
import { carOffset } from '../../../shared/sim.ts';
import { newFrame } from '../../../shared/track/track.ts';
import type { CreateChaosFx, FxCar, Quality } from '../../contracts.ts';
import { zufall as z } from '../gemeinsam.ts';
import { lichtPlan } from '../licht/strecken/index.ts';
import { bahnMerken } from '../untergrund.ts';
import { blitz, brocken, flach, flamme, kiste, rakete, saeule, schild, splitter } from './formen.ts';
import { Schar } from './schar.ts';
import { BLASE, FLACH, bandStoff, blasenStoff, comicStoff, flachStoff, saeulenStoff, uBel, uZeit } from './stoffe.ts';
import { Baender, Bruch, TEIL, Teilchen } from './teilchen.ts';

const MENGE: Record<Quality, { dichte: number; teilchen: number; bruch: number; /** So weit sieht man Kisten. */ weit: number }> = { niedrig: { dichte: 0.35, teilchen: 110, bruch: 24, weit: 150 }, mittel: { dichte: 0.65, teilchen: 280, bruch: 50, weit: 200 }, hoch: { dichte: 1, teilchen: 480, bruch: 80, weit: 240 }, ultra: { dichte: 1.2, teilchen: 600, bruch: 100, weit: 260 } };
const lin = (h: number, k = 1) => new THREE.Color(h).multiplyScalar(k);
const WEISS = lin(0xffffff), GELB = lin(0xffc91a), ORANGE = lin(0xff6a10), ROT = lin(0xff1f3a), PINK = lin(0xff4f9a), BLAU = lin(0x1fa8ff), HELLBLAU = lin(0x9fe8ff), GRUEN = lin(0x3cff4a), LILA = lin(0x8a5cff), OEL = lin(0x1a0f33), RAUCH = lin(0xf3ecff), RUSS = lin(0x5b4a78), KRUSTE = lin(0x5a2a38), STEIN = lin(0x7d6bd0), FLAMME = lin(0xff4a00), BUNT = [GELB, PINK, BLAU, GRUEN, LILA, WEISS];
/** Höhe und Vorlauf, aus denen ein Brocken anfliegt: Er kommt von vorn oben, so sieht man ihn auch aus dem Cockpit. */
const HOCH = 28, VOR = 34, PLAETZE = 32;
const stufe = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Fester Zufall 0…1 aus zwei Nummern. */
const streu = (a: number, b: number) => { const y = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return y - Math.floor(y); };
/** Kurz vor dem Ende flackern; `n` = Restzeit in Ticks. */
const ende = (n: number) => n < 90 ? 0.55 + 0.45 * Math.sign(Math.sin(n * 0.42)) : 1;
/** Federnd aufwachsen, 0…1. */
const feder = (k: number) => k * (1 + Math.sin(k * Math.PI) * 0.28);

interface Platz { id: number; art: number; s: number; v: number; lane: number; alter: number; da: boolean; p: THREE.Vector3; up: THREE.Vector3 }

/** Alles, was im Chaos-Modus auf der Bahn liegt, fliegt oder am Auto klebt. Jede Sorte ist ein Zeichenaufruf. */
export const createChaosFx: CreateChaosFx = async (track, quality) => {
  bahnMerken(track); uBel.value = 1 / lichtPlan(track.def.id).bild.belichtung;
  const menge = MENGE[quality], gef = track.def.gefahren ?? [], reihen = track.def.kisten ?? [], L = track.length, N = TRACK.lanes, group = new THREE.Group(); group.name = 'chaos';
  const mComic = comicStoff(), mFlach = flachStoff(), mSaeule = saeulenStoff(), mBlase = blasenStoff(), mBand = bandStoff();
  const boden = new Schar(flach(), mFlach, 80, 5, 'chaos-boden'), kisten = new Schar(kiste(), mComic, reihen.length * N, 0, 'chaos-kisten'), raketen = new Schar(rakete(), mComic, PLAETZE, 0, 'chaos-raketen'), flammen = new Schar(flamme(), mComic, PLAETZE + 8, 0, 'chaos-flammen');
  const schilder = new Schar(schild(), mComic, gef.length * 2, 0, 'chaos-schilder'), saeulen = new Schar(saeule(), mSaeule, gef.length * 2, 8, 'chaos-saeulen'), blitze = new Schar(blitz(), mComic, 24, 0, 'chaos-blitze'), blasen = new Schar(new THREE.SphereGeometry(1, 30, 20), mBlase, 12, 12, 'chaos-blasen');
  const arten = [...new Set(gef.map(g => g.art))], fels = arten.map(a => new Schar(brocken(a), mComic, gef.length * 2, 0, `chaos-${a}`)), stueck = new Schar(splitter(), mComic, menge.bruch, 0, 'chaos-splitter');
  const scharen = [boden, kisten, raketen, flammen, schilder, saeulen, blitze, blasen, ...fels, stueck], fest = new Teilchen(Math.round(menge.teilchen * 0.6), true, quality === 'niedrig'), licht = new Teilchen(Math.round(menge.teilchen * 0.4), false, false), bruch = new Bruch(stueck, menge.bruch), baender = new Baender(24, mBand);
  for (const s of scharen) group.add(s.mesh); group.add(fest.mesh, baender.mesh, licht.mesh);

  const F = newFrame(), M = new THREE.Matrix4(), B = new THREE.Matrix4(), T = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), p = new THREE.Vector3(), q = new THREE.Vector3(), r = new THREE.Vector3(), u = new THREE.Vector3(), t = new THREE.Vector3(), w = new THREE.Vector3(), blick = new THREE.Vector3(), sc = new THREE.Vector3(), NULL = new THREE.Vector3();
  /** Lage auf der Bahn: x = Fahrtrichtung, y = hoch, z = rechts. Die Krümmung steht danach in F. */
  const lage = (s: number, quer: number, hoch: number, o: THREE.Matrix4) => { track.frame(s, F); t.set(F.tx, F.ty, F.tz); u.set(F.ux, F.uy, F.uz); r.set(F.rx, F.ry, F.rz); return o.makeBasis(t, u, r).setPosition(F.px + F.rx * quer + F.ux * hoch, F.py + F.ry * quer + F.uy * hoch, F.pz + F.rz * quer + F.uz * hoch); };
  /** Örtliche Verschiebung, Drehung und Größe an eine Lage hängen. */
  const dazu = (basis: THREE.Matrix4, x: number, y: number, zz: number, rx: number, ry: number, rz: number, sx: number, sy = sx, sz = sx) => M.multiplyMatrices(basis, T.compose(w.set(x, y, zz), Q.setFromEuler(E.set(rx, ry, rz)), sc.set(sx, sy, sz)));

  const K = reihen.flatMap((a, i) => Array.from({ length: N }, (_, l) => { const b = lage(a * L, laneOffset(l), 0, new THREE.Matrix4()); return { s: a * L, lane: l, b, p: new THREE.Vector3().setFromMatrixPosition(b), up: u.clone(), kr: F.kr, ku: F.ku, k: i * N + l, gross: 1, sperre: 0, weg: false }; }));
  const G = gef.map(g => Array.from({ length: N }, (_, l) => { const b = lage(g.at * L, laneOffset(l), 0.05, new THREE.Matrix4()); return { b, p: new THREE.Vector3().setFromMatrixPosition(b), up: u.clone(), vor: t.clone(), quer: r.clone(), kr: F.kr, ku: F.ku }; })), gPhase = gef.map(() => -1), gSpuren = gef.map(() => 0);
  /** Flugbahn eines Brockens, `c` = 0 Auftauchen, 1 Einschlag. */
  const flug = (o: (typeof G)[number][number], l: number, c: number, h: THREE.Vector3) => h.copy(o.p).addScaledVector(o.up, 1.2 + HOCH * (1 - Math.pow(Math.max(0, c), 1.7))).addScaledVector(o.vor, VOR * (1 - c)).addScaledVector(o.quer, (l < 2 ? -7 : 7) * (1 - c));
  const plaetze: Platz[] = Array.from({ length: PLAETZE }, () => ({ id: 0, art: 0, s: 0, v: 0, lane: 0, alter: 0, da: false, p: new THREE.Vector3(), up: new THREE.Vector3() }));
  const alt = [0, 1, 2, 3].map(() => ({ turbo: 0, schild: 0, blitz: 0, oel: 0, geist: 0, haftung: 0 })), A = [0, 1, 2, 3].map(() => new THREE.Matrix4()), drin = [false, false, false, false], rest = new Float32Array(4 * 4), zug = [0, 0, 0, 0], zugZiel = [0, 0, 0, 0], stoss = [1, 1, 1, 1], schlag = [1, 1, 1, 1], blau = [0, 0, 0, 0], huelle = new Float32Array(8);
  let frisch = true, raketeTraf = 0, zeit = 0, gRest = 0;

  // ---------- Ausbrüche ----------
  const zahl = (n: number) => Math.max(1, Math.round(n * menge.dichte)), kugel = (o: THREE.Vector3) => { const a = z(0, 6.2832), y = z(-1, 1), k = Math.sqrt(1 - y * y); return o.set(Math.cos(a) * k, y, Math.sin(a) * k); };
  /** Wölkchen im Ring nach außen, flach über der Fläche mit Normale `up`. */
  const wolken = (o: THREE.Vector3, up: THREE.Vector3, n: number, kraft: number, gr: number, f: THREE.Color, mit: THREE.Vector3 = NULL) => { for (let i = zahl(n); i > 0; i--) { kugel(q); q.addScaledVector(up, -q.dot(up)).normalize(); const k = kraft * z(0.5, 1); fest.add(TEIL.wolke, o.x + q.x * 0.5 + up.x * 0.4, o.y + q.y * 0.5 + up.y * 0.4, o.z + q.z * 0.5 + up.z * 0.4, q.x * k + up.x * z(0.5, 3) + mit.x, q.y * k + up.y * z(0.5, 3) + mit.y, q.z * k + up.z * z(0.5, 3) + mit.z, gr * z(0.5, 1), gr * z(0.6, 1.2), z(0.45, 0.85), f, 3.5); } };
  const sterne = (o: THREE.Vector3, n: number, kraft: number, gr: number, f: THREE.Color | null, mit: THREE.Vector3 = NULL) => { for (let i = zahl(n); i > 0; i--) { kugel(q).multiplyScalar(kraft * z(0.5, 1)); fest.add(TEIL.stern, o.x, o.y, o.z, q.x + mit.x, q.y + mit.y + 2, q.z + mit.z, gr * z(0.5, 1.1), 0, z(0.35, 0.75), f ?? BUNT[Math.floor(z(0, 5.99))], 2.5, 9); } };
  const glut = (o: THREE.Vector3, gr: number, f: THREE.Color, dauer = 0.22, mit: THREE.Vector3 = NULL) => licht.add(TEIL.glut, o.x, o.y, o.z, mit.x, mit.y, mit.z, gr * 0.5, gr, dauer, f, 0);
  const stuecke = (o: THREE.Vector3, n: number, kraft: number, gr: number, f: THREE.Color | null, heiss = 0, mit: THREE.Vector3 = NULL) => { for (let i = zahl(n); i > 0; i--) { kugel(q).multiplyScalar(kraft * z(0.4, 1)); bruch.add(o.x + q.x * 0.06, o.y + q.y * 0.06, o.z + q.z * 0.06, q.x + mit.x, Math.abs(q.y) + z(1, 5) + mit.y, q.z + mit.z, gr * z(0.5, 1.15), z(0.7, 1.3), f ?? BUNT[Math.floor(z(0, 5.99))], heiss && z() < 0.45 ? heiss : 0); } };
  const tropfen = (o: THREE.Vector3, n: number, kraft: number, mit: THREE.Vector3 = NULL) => { for (let i = zahl(n); i > 0; i--) { kugel(q).multiplyScalar(kraft * z(0.4, 1)); fest.add(TEIL.tropfen, o.x, o.y, o.z, q.x + mit.x, Math.abs(q.y) + 3 + mit.y, q.z + mit.z, z(0.14, 0.34), 0, z(0.4, 0.7), OEL, 0.6, 22); } };
  const knall = (o: THREE.Vector3, up: THREE.Vector3) => { glut(o, 7, ORANGE, 0.26); wolken(o, up, 8, 11, 1.2, ORANGE); wolken(o, up, 6, 6, 1.1, RUSS); sterne(o, 12, 15, 1, GELB); stuecke(o, 10, 11, 0.4, ROT, 2); };
  const ort = (x: FxCar, hoch: number, o: THREE.Vector3) => o.copy(x.pose.pos).addScaledVector(x.pose.up, hoch), tempo = (x: FxCar, k: number, o: THREE.Vector3) => o.copy(x.pose.fwd).multiplyScalar(x.pose.speed * k);
  const platzt = (k: (typeof K)[number]) => { k.weg = true; k.gross = 0; p.copy(k.p).addScaledVector(k.up, 1.25); glut(p, 2.6, WEISS, 0.14); stuecke(p, 11, 9, 0.42, null, 0.4); sterne(p, 9, 11, 0.95, null); wolken(p, k.up, 5, 9, 0.55, RAUCH); };
  const mitte = new THREE.Vector3(), schub = new THREE.Vector3();

  return {
    group,
    event(e, cars) {
      const x = cars[e.car]; if (!x?.active) return;
      if (e.type === 'kiste') { if (!x.pose.crashed) sterne(ort(x, 1, mitte), 8, 7, 0.7, null, tempo(x, 0.9, schub)); }
      else if (e.type === 'item') {
        const name = ITEMS[e.item]; ort(x, 0.7, mitte);
        if (name === 'schubser') { stoss[e.car] = blau[e.car] = 0; wolken(mitte, x.pose.up, 5, 19, 0.42, GELB, tempo(x, 1, schub)); }
        else if (name === 'rakete') { mitte.addScaledVector(x.pose.fwd, 2.6); wolken(mitte, x.pose.up, 5, 9, 0.4, RAUCH, tempo(x, 0.9, schub)); }
        else if (name === 'oel') { mitte.addScaledVector(x.pose.fwd, -2.6); tropfen(mitte, 12, 5, tempo(x, 0.4, schub)); }
        else if (name === 'blitz') { mitte.addScaledVector(x.pose.up, 1); glut(mitte, 3, GELB, 0.22, tempo(x, 1, schub)); sterne(mitte, 10, 12, 0.9, GELB, tempo(x, 0.9, schub)); }
      } else if (e.type === 'treffer') {
        const name = ITEMS[e.item]; ort(x, 0.7, mitte);
        if (name === 'rakete') { raketeTraf = 0.25; knall(mitte, x.pose.up); }
        else if (name === 'schubser' && !e.schild) { glut(mitte, 4, GELB, 0.15, tempo(x, 0.8, schub)); sterne(mitte, 10, 13, 1, GELB, tempo(x, 0.6, schub)); }
        else if (name === 'magnet' && e.von >= 0 && e.von < 4) { zug[e.von] = DAUER.magnet / TICK_RATE; zugZiel[e.von] = e.car; sterne(mitte, 8, 8, 0.8, ROT, tempo(x, 0.8, schub)); }
      }
    },

    update(dt, b, cars, camera, env) {
      zeit += dt; uZeit.value = zeit; raketeTraf -= dt; const lebt = dt > 0, cam = camera.position, takt = Math.floor(zeit * 15); camera.getWorldDirection(blick);
      for (const s of scharen) if (s !== stueck) s.leer(); baender.leer();
      for (let i = 0; i < 4; i++) { const x = cars[i]; drin[i] = !!x?.active && !x.pose.crashed && cam.distanceToSquared(x.pose.pos) < 4; if (x?.active) A[i].makeBasis(x.pose.fwd, x.pose.up, x.pose.right).setPosition(x.pose.trackPos); }

      // ---------- Kisten ----------
      for (const k of K) {
        const fehlt = !!b.welt?.k.includes(k.k); k.sperre -= dt;
        if (fehlt && !k.weg) { if (frisch) { k.weg = true; k.gross = 0; } else platzt(k); }
        else if (!fehlt && k.weg && k.sperre <= 0) k.weg = false;
        let duck = 1;
        for (const x of cars) {
          if (!x?.active || x.pose.crashed || k.weg || Math.abs(carOffset(x.car) - laneOffset(k.lane)) > 1.5) continue; let d = Math.abs(x.car.s - k.s) % L; d = Math.min(d, L - d);
          // Wer schon etwas hat, fährt durch: Die Kiste duckt sich weg, damit sie nicht durchs Cockpit ragt.
          if (x.car.item || x.car.wurf) duck = Math.min(duck, stufe(2.4, 6.5, d));
          // Sofort platzen, die Bestätigung vom Server kommt etwas später. Bleibt sie aus, wächst die Kiste nach.
          else if (d < 2.6 && lebt && !frisch) { platzt(k); k.sperre = 0.8; }
        }
        if (!k.weg) k.gross = frisch ? 1 : Math.min(1, k.gross + dt * 1.6);
        const weit = p.copy(k.p).sub(cam).length(); if (weit > menge.weit || k.weg) continue; const vorn = p.dot(blick) > -6; if (!vorn) continue;
        const g = k.gross, f = g * g * (3 - 2 * g) * (1 + Math.sin(g * Math.PI) * 0.35) * duck * (1 + stufe(25, 110, weit) * 0.35); if (f < 0.01) continue;
        kisten.add(dazu(k.b, 0, 1.32 + Math.sin(zeit * 2.6 + k.lane * 0.9) * 0.16, 0, 0, zeit * 1.5 + k.lane * 0.5, Math.sin(zeit * 1.9 + k.lane) * 0.09, f), zeit * 0.12 + k.lane * 0.21);
        boden.add(dazu(k.b, 0, 0.045, 0, 0, 0, 0, 1), FLACH.kiste, f, k.lane, zeit * 0.12 + k.lane * 0.21, 1.35, 1.35, k.kr, k.ku);
      }

      // ---------- Gefahren ----------
      gRest += lebt ? dt * 60 * menge.dichte : 0; const stoesse = Math.min(4, Math.floor(gRest)); gRest -= stoesse;
      for (let i = 0; i < gef.length; i++) {
        const g = gef[i], st = gefahrAt(g, i, b.uhr), F0 = st.phase === 'ruhe' ? 0 : st.phase === 'warnt' ? 1 : 2, vorher = gPhase[i], sorte = g.art === 'bonbon' ? 0 : g.art === 'lava' ? 1 : 2, S = fels[arten.indexOf(g.art)], nah = cam.distanceToSquared(G[i][0].p) < 62500;
        const f1 = sorte === 0 ? PINK : sorte === 1 ? KRUSTE : STEIN, f2 = sorte === 0 ? WEISS : sorte === 1 ? ORANGE : BLAU; let zweite = 0;
        for (let l = 0; l < N; l++) {
          const o = G[i][l], bit = 1 << l;
          if (nah && !frisch && vorher === 2 && F0 !== 2 && gSpuren[i] & bit) { p.copy(o.p).addScaledVector(o.up, 1.1); stuecke(p, 14, 9, 0.62, f1, sorte ? 2.2 : 0); if (!sorte) stuecke(p, 8, 9, 0.55, WEISS); wolken(p, o.up, 7, 8, 0.9, sorte === 1 ? RUSS : sorte ? LILA : RAUCH); sterne(p, 6, 10, 0.8, f2); }
          if (!F0 || !(st.spuren & bit)) continue; const hoeher = zweite++ * 3.1;
          if (F0 === 1) {
            const ab = st.u * WARNUNG, bis = WARNUNG - ab, an = Math.min(1, ab / 0.16), blink = Math.pow(0.5 + 0.5 * Math.sin(ab * (7 + ab * 5) * 2), 3) * 0.8, weit = cam.distanceTo(o.p);
            boden.add(dazu(o.b, 0, 0, 0, 0, 0, 0, an), FLACH.warnung, st.u, 0, blink, TREFFER, 1.46, o.kr, o.ku);
            saeulen.add(dazu(o.b, 0, 0, 0, 0, 0, 0, 1), an, blink, 0, 0, TREFFER, 1.46, 11 * an);
            // Schild dreht sich um die Hochachse zur Kamera und wird in der Ferne größer.
            const k = (1 + stufe(25, 110, weit) * 1.1) * (an + Math.sin(an * Math.PI) * 0.4) * (1 + blink * 0.12); q.copy(cam).sub(o.p); q.addScaledVector(o.up, -q.dot(o.up)).normalize(); p.crossVectors(o.up, q);
            M.makeBasis(p, o.up, q).scale(sc.setScalar(k)).setPosition(w.copy(o.p).addScaledVector(q, 4.3).addScaledVector(o.up, 5.4 + k * 1.3 + hoeher * k * 0.9 + Math.sin(zeit * 5) * 0.2)); schilder.add(M);
            if (bis < FALL) {
              const a = 1 - bis / FALL; flug(o, l, a, p); M.copy(o.b).setPosition(p); S.add(dazu(M, 0, 0, 0, a * 5, a * 2, a * 4, 1.06), 1);
              if (baender.neu(sorte === 0 ? 4 : sorte === 1 ? 1 : 2, 12)) for (let n = 0; n < Baender.PUNKTE; n++) { const c = n / (Baender.PUNKTE - 1); flug(o, l, a - c * 0.36, p); u.copy(o.quer); baender.punkt(p, u, o.vor, 1.75); }
              if (nah) for (let n = 0; n < stoesse; n++) { flug(o, l, a - z(0, 0.05), p); kugel(q); if (sorte === 0) fest.add(TEIL.stern, p.x + q.x, p.y + q.y, p.z + q.z, q.x * 2, q.y * 2, q.z * 2, z(0.5, 1), 0, 0.5, n & 1 ? GELB : PINK); else if (n & 1) fest.add(TEIL.wolke, p.x + q.x, p.y + q.y, p.z + q.z, q.x * 2, q.y * 2 + 2, q.z * 2, 0.9, 1.6, z(0.4, 0.7), sorte === 1 ? RUSS : LILA); else licht.add(TEIL.strich, p.x + q.x, p.y + q.y, p.z + q.z, q.x * 12, q.y * 12 + 9, q.z * 12, z(0.4, 0.9), 0, 0.4, f2, 1, 14); }
            }
          } else {
            const ab = st.u * 1.1, weg = stufe(0.86, 1, st.u), fd = Math.exp(-ab * 7) * Math.cos(ab * 26), an = Math.min(1, ab / 0.12);
            boden.add(dazu(o.b, 0, 0, 0, 0, 0, 0, 1), FLACH.warnung, 1, 0, 0, TREFFER, 1.46, o.kr, o.ku);
            boden.add(dazu(o.b, 0, 0.03, 0, 0, 0, 0, 1), FLACH.pfuetze, an * (1 + fd * 0.2), sorte, i * 2.1 + l, TREFFER, 1.46, o.kr, o.ku);
            const wackel = weg * Math.sin(zeit * 60) * 0.08; // Bonbon kippelt hin und her, Steine stecken schräg im Boden
            if (sorte === 0) S.add(dazu(o.b, 0, 1.22 * (1 - fd * 0.3) + wackel, Math.sin(ab * 9) * 0.14 * Math.exp(-ab * 2), Math.sin(ab * 9) * 0.5 * Math.exp(-ab * 2), 0.28, 0, 1 + fd * 0.16, 1 - fd * 0.3, 1 + fd * 0.12));
            else S.add(dazu(o.b, wackel, 0.98 * (1 - fd * 0.12), 0, 5, 2, 4, 1.06 + weg * 0.05), 1 - ab * 0.6 + weg * 2);
            if (nah && vorher !== 2 && !frisch) { p.copy(o.p).addScaledVector(o.up, 0.2); glut(p, 5, f2, 0.2); wolken(p, o.up, 10, 18, 0.8, RAUCH); stuecke(p, 9, 11, 0.4, f1, sorte ? 2.2 : 0); sterne(p, 8, 14, 1, f2); }
            else if (nah && sorte && stoesse && z() < 0.5) { kugel(q); p.copy(o.p).addScaledVector(o.up, 1.4); licht.add(TEIL.strich, p.x + q.x, p.y, p.z + q.z, q.x * 5, 7 + z(0, 5), q.z * 5, z(0.3, 0.6), 0, 0.6, f2, 0.5, 16); }
          }
        }
        gPhase[i] = F0; if (F0) gSpuren[i] = st.spuren;
      }

      // ---------- Raketen und Ölflecken ----------
      for (const d of plaetze) d.da = false;
      const D = b.welt?.d; if (D) for (let n = 0; n < D.length; n++) {
        const d = D[n]; let o: Platz | null = null, frei: Platz | null = null; for (const x of plaetze) { if (x.id === d[0]) { o = x; break; } if (!x.id && !frei) frei = x; }
        const soll = d[2] + d[4] * b.nach;
        if (!o) { if (!frei) continue; o = frei; o.id = d[0]; o.art = d[1]; o.lane = d[3]; o.s = soll; o.alter = frisch ? 9 : 0; }
        o.v = d[4]; o.da = true; o.s += o.v * dt; const f = soll - o.s; o.s = Math.abs(f) > 25 ? soll : o.s + f * (1 - Math.exp(-dt * 10));
      }
      for (const d of plaetze) {
        if (!d.id) continue;
        if (!d.da) { if (!frisch && b.welt) { if (d.art === 0) { if (raketeTraf <= 0) knall(d.p, d.up); } else { p.copy(d.p).addScaledVector(d.up, 0.3); tropfen(p, 12, 6); } } d.id = 0; continue; }
        d.alter += dt; const basis = lage(d.s, laneOffset(d.lane), 0, B); d.up.copy(u); d.p.setFromMatrixPosition(basis);
        if (d.art) { const a = Math.min(1, d.alter / 0.35); boden.add(dazu(basis, 0, 0.055, 0, 0, 0, 0, 1), FLACH.oel, 1 - Math.pow(1 - a, 3) + Math.sin(a * Math.PI) * 0.12, d.id * 2.4, 0, 3.2, 1.42, F.kr, F.ku); continue; }
        const an = Math.min(1, d.alter / 0.12); d.p.addScaledVector(u, 1.05);
        boden.add(dazu(basis, 0, 0.05, 0, 0, 0, 0, 1), FLACH.schatten, 0.55, 0, 0, 1.9, 1, F.kr, F.ku);
        raketen.add(dazu(basis, 0, 1.05, Math.sin(zeit * 9 + d.id) * 0.07, zeit * 5, 0, 0, 1.12 * an)); flammen.add(dazu(basis, -1.35, 1.05, 0, 0, 0, 0, 1.9, 0.62, 0.62), FLAMME.r, FLAMME.g, FLAMME.b, d.id);
        const lang = Math.min(12, 0.4 + d.alter * 26); if (baender.neu(1, lang)) for (let n = 0; n < Baender.PUNKTE; n++) { track.frame(d.s - 1.5 - n / (Baender.PUNKTE - 1) * lang, F); const h = laneOffset(d.lane); u.set(F.ux, F.uy, F.uz); r.set(F.rx, F.ry, F.rz); p.set(F.px, F.py, F.pz).addScaledVector(r, h).addScaledVector(u, 1.05); baender.punkt(p, r, u, 0.62); }
        for (let n = 0; n < stoesse; n++) { track.frame(d.s - z(3, 5), F); const h = laneOffset(d.lane) + z(-0.3, 0.3); if (n & 1) continue; fest.add(TEIL.wolke, F.px + F.rx * h + F.ux * 1.05, F.py + F.ry * h + F.uy * 1.05, F.pz + F.rz * h + F.uz * 1.05, F.tx * 55 + F.ux * 2 + F.rx * z(-4, 4), F.ty * 55 + F.uy * 2 + F.ry * z(-4, 4), F.tz * 55 + F.uz * 2 + F.rz * z(-4, 4), 0.3, 0.55, z(0.2, 0.36), RAUCH, 1.5); }
      }

      // ---------- Am Auto ----------
      for (let i = 0; i < 4; i++) {
        const x = cars[i], v = alt[i], a = A[i], s4 = i * 4; if (!x?.active) { v.turbo = v.schild = v.blitz = v.oel = v.geist = v.haftung = 0; huelle[i] = huelle[i + 4] = 0; continue; }
        const c = x.car, ps = x.pose, innen = drin[i], nah = cam.distanceToSquared(ps.pos) < 40000, heil = !ps.crashed; ort(x, 0.62, mitte);
        // Auslöser am Zustand ablesen, nicht am Ereignis: gilt dann auch, wenn man mitten ins Rennen kommt oder eine Nachricht fehlt.
        if (!frisch && heil) {
          if (c.turbo > v.turbo + 5) { tempo(x, 0.85, schub); p.copy(ps.trackPos).addScaledVector(ps.fwd, -2.2); wolken(p, ps.up, 6, 9, 0.5, RAUCH, schub); glut(mitte.addScaledVector(ps.fwd, -2.3), 1.8, ORANGE, 0.22, schub); }
          if (v.schild > 20 && !c.schild) { tempo(x, 0.75, schub); stuecke(mitte, 18, 11, 0.4, HELLBLAU, 0.9, schub); sterne(mitte, 8, 12, 0.8, WEISS, schub); if (!innen) glut(mitte, 5, BLAU, 0.22, schub); stoss[i] = 0; blau[i] = 1; }
          if (!v.blitz && c.blitz) { schlag[i] = 0; tempo(x, 0.8, schub); sterne(mitte, 10, 11, 0.9, GELB, schub); }
          if (!v.oel && c.oel) { tempo(x, 0.7, schub); tropfen(p.copy(ps.trackPos).addScaledVector(ps.up, 0.4), 16, 7, schub); }
          if (c.geist > v.geist + 5 || v.geist > 5 && !c.geist) wolken(mitte, ps.up, 6, 9, 0.5, HELLBLAU, tempo(x, 0.9, schub));
          if (c.haftung > v.haftung + 5) sterne(p.copy(ps.trackPos).addScaledVector(ps.up, 0.3), 9, 8, 0.8, GRUEN, tempo(x, 0.9, schub));
        }
        v.turbo = c.turbo; v.schild = c.schild; v.blitz = c.blitz; v.oel = c.oel; v.geist = c.geist; v.haftung = c.haftung;

        stoss[i] += dt / 0.42; schlag[i] += dt / 0.4; zug[i] -= dt;
        if (heil) {
          if (c.turbo > 0) {
            const k = Math.min(1, c.turbo / 14), gr = 1.5 + 0.9 * Math.min(1, c.turbo / 60);
            for (const s of [0, 1]) flammen.add(dazu(a, -2.05, 0.42, s ? 0.46 : -0.46, 0, 0, 0.05, gr * 1.35 * k, 0.5 * k + 0.05, 0.5 * k + 0.05), FLAMME.r, FLAMME.g, FLAMME.b, i * 2 + s);
            if (lebt && nah) for (rest[s4] += dt * 46 * menge.dichte; rest[s4] >= 1; rest[s4]--) { // Striche fliegen nur außen vorbei, nie vor die Scheibe
              const w0 = z(0, Math.PI), rr = z(2.3, 4.6), vor = z(2, 16); p.copy(ps.trackPos).addScaledVector(ps.fwd, vor).addScaledVector(ps.right, Math.cos(w0) * rr).addScaledVector(ps.up, 0.25 + Math.sin(w0) * rr * 0.8); licht.add(TEIL.strich, p.x, p.y, p.z, ps.fwd.x * -8, ps.fwd.y * -8, ps.fwd.z * -8, z(1.2, 2.4), 0, z(0.16, 0.3), z() < 0.7 ? WEISS : GELB, 0);
            }
          }
          if (c.haftung > 0) boden.add(dazu(a, 0.35, 0.04, 0, 0, 0, 0, 1), FLACH.haftung, Math.min(1, c.haftung / 20) * (c.haftung < 60 ? 0.6 + 0.4 * Math.sin(c.haftung * 0.5) : 1), (c.s * 0.9) % 1, 0, 3.9, 1.35);
          if (c.haftung > 0 && lebt && nah) for (rest[s4 + 1] += dt * 14 * menge.dichte; rest[s4 + 1] >= 1; rest[s4 + 1]--) { p.set(z() < 0.5 ? 1.35 : -1.35, 0.15, z() < 0.5 ? 1 : -1).applyMatrix4(a); fest.add(TEIL.stern, p.x, p.y, p.z, ps.fwd.x * ps.speed * 0.7 + ps.up.x * 3, ps.fwd.y * ps.speed * 0.7 + ps.up.y * 3, ps.fwd.z * ps.speed * 0.7 + ps.up.z * 3, 0.5, 0, 0.35, GRUEN, 2); }
          if (c.oel > 0 && lebt && nah) for (rest[s4 + 2] += dt * 34 * menge.dichte; rest[s4 + 2] >= 1; rest[s4 + 2]--) { p.set(z(-1.8, 1.4), 0.2, z() < 0.5 ? 1 : -1).applyMatrix4(a); kugel(q); fest.add(TEIL.tropfen, p.x, p.y, p.z, ps.fwd.x * ps.speed * 0.6 + q.x * 3 + ps.up.x * 4, ps.fwd.y * ps.speed * 0.6 + q.y * 3 + ps.up.y * 4, ps.fwd.z * ps.speed * 0.6 + q.z * 3 + ps.up.z * 4, z(0.12, 0.28), 0, 0.45, OEL, 0.6, 20); }
          if (c.oel > 0) boden.add(dazu(a, 0, 0.05, 0, 0, 0, 0, 1), FLACH.oel, Math.min(1, c.oel / 18), i + 1, 0, 2.9, 1.4);
          if (c.blitz > 0) for (let n = 0; n < 4; n++) { // Kleine Blitze springen im Takt um das Auto
            const m = takt + n * 7 + i * 31, se = n & 1 ? 1 : -1; if (streu(m, 9) < 0.2) continue;
            blitze.add(dazu(a, innen ? 2.6 + streu(m, 1) * 0.8 : streu(m, 1) * 4 - 2, 0.25 + streu(m, 2) * (innen ? 0.2 : 0.8), se * (1.05 + streu(m, 3) * (innen ? 0.6 : 0.25)), se * streu(m, 4) * 0.5, streu(m, 5) < 0.5 ? 0 : Math.PI, (streu(m, 6) - 0.5) * 2.4, (0.95 + streu(m, 7) * 0.5) * (innen ? 0.42 : 1)));
          }
        }
        if (schlag[i] < 0.8 && !innen) { p.copy(ps.pos).addScaledVector(ps.up, 0.5); q.copy(cam).sub(p); q.addScaledVector(ps.up, -q.dot(ps.up)).normalize(); r.crossVectors(ps.up, q); const k = 1 - stufe(0.5, 0.85, schlag[i]); M.makeBasis(r, ps.up, q).scale(sc.set((takt & 1 ? -5 : 5) * k, 10, 5)).setPosition(p); if (takt & 1) M.scale(sc.set(1, 1, -1)); blitze.add(M); if (schlag[i] < 0.12 && lebt) glut(p, 3, GELB, 0.15, tempo(x, 1, schub)); }
        if (stoss[i] < 1) { const rot = blau[i]; boden.add(dazu(a, 1, 0.07, 0, 0, 0, 0, 1), FLACH.ring, stoss[i], rot, 0, rot ? 4.5 : 11, 4.5); if (!innen && !rot) blasen.add(dazu(a, 1, 0, 0, 0, 0, 0, 11 * (1 - Math.pow(1 - stoss[i], 2.6)), 3.4 * (0.4 + stoss[i] * 0.6), 4.5 * (1 - Math.pow(1 - stoss[i], 2.6))), BLASE.stoss, stoss[i], 1); }
        // Schild und Geist wachsen federnd auf und flackern kurz vor dem Ende.
        const so = heil && c.schild > 0 ? 1 : 0, ge = heil && c.geist > 0 ? 1 : 0; huelle[i] = so ? Math.min(1, huelle[i] + dt * 4) : 0; huelle[i + 4] = Math.min(1, Math.max(0, huelle[i + 4] + (ge ? dt * 4 : -dt * 5)));
        // Im Cockpit keine Hülle vor den Augen, nur ein blauer Bogen auf der Straße vor der Haube.
        if (so && innen) boden.add(dazu(a, 0, 0.06, 0, 0, 0, 0, 1), FLACH.ring, 0.6 * huelle[i], 1, 0, 6.4, 1.6);
        else if (so) { const k = feder(huelle[i]); blasen.add(dazu(a, 0, 0.72, 0, 0, 0, 0, 3.05 * k, 1.6 * k, 1.62 * k), BLASE.schild, 0, ende(c.schild)); }
        if (huelle[i + 4] > 0 && !innen) { const k = feder(huelle[i + 4]); blasen.add(dazu(a, 0, 0.95 + Math.sin(zeit * 4) * 0.08, 0, 0, 0, 0, 2.7 * k, 1.5 * k, 1.35 * k), BLASE.geist, 0, huelle[i + 4] * ende(c.geist || 99)); }
      }
      // ---------- Magnetstrahl ----------
      for (let i = 0; i < 4; i++) {
        const x = cars[i], y = cars[zugZiel[i]]; if (zug[i] <= 0 || !x?.active || !y?.active || x.pose.crashed || y.pose.crashed) continue; let weit = (y.car.s - x.car.s) % L; if (weit > L / 2) weit -= L; if (weit < -L / 2) weit += L; if (weit < 5) continue;
        // Der Strahl folgt der Bahn; die Enden werden genau an die gezeichneten Autos gezogen.
        const s0 = x.car.s + 2.2, s1 = s0 + weit - 4.4, q0 = carOffset(x.car), q1 = carOffset(y.car), k = Math.min(1, zug[i] * 5) * Math.min(1, (DAUER.magnet / TICK_RATE - zug[i]) * 8) * 0.75;
        track.frame(s0, F); mitte.copy(x.pose.trackPos).addScaledVector(x.pose.fwd, 2.2); mitte.x -= F.px + F.rx * q0; mitte.y -= F.py + F.ry * q0; mitte.z -= F.pz + F.rz * q0; track.frame(s1, F); schub.copy(y.pose.trackPos).addScaledVector(y.pose.fwd, -2.2); schub.x -= F.px + F.rx * q1; schub.y -= F.py + F.ry * q1; schub.z -= F.pz + F.rz * q1;
        if (baender.neu(3, s1 - s0)) for (let n = 0; n < Baender.PUNKTE; n++) { const c = n / (Baender.PUNKTE - 1), h = q0 + (q1 - q0) * c * c * (3 - 2 * c); track.frame(s0 + (s1 - s0) * c, F); u.set(F.ux, F.uy, F.uz); r.set(F.rx, F.ry, F.rz); p.set(F.px, F.py, F.pz).addScaledVector(r, h).addScaledVector(u, 0.55).addScaledVector(mitte, 1 - c).addScaledVector(schub, c); baender.punkt(p, r, u, k); }
        boden.add(dazu(A[zugZiel[i]], 0, 0.06, 0, 0, 0, 0, 1), FLACH.ring, (zeit * 1.8) % 1, 0, 0, 3, 1.6);
      }

      bruch.update(dt, env, cam); if (lebt) { fest.update(dt); licht.update(dt); } for (const s of scharen) if (s !== stueck) s.fertig(); baender.fertig(); frisch = false;
    },
    dispose() { group.removeFromParent(); for (const s of scharen) s.dispose(); fest.dispose(); licht.dispose(); baender.dispose(); for (const m of [mComic, mFlach, mSaeule, mBlase, mBand]) m.dispose(); },
  };
};

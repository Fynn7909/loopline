import * as THREE from 'three';
import { KIND } from '../../../shared/track/pieces.ts';
import type { Track } from '../../../shared/track/track.ts';
import { Ort, px, rbox, type Bau, type Mat } from '../kit.ts';
import { punkt, schnitt, zug, type Schnitt } from './bahn.ts';
import { TUNNEL, type Gelaende } from './gelaende.ts';
import { LAMPEN } from './stoffe.ts';

/** Große Bauwerke: Bogenbrücke, Tunnel mit Portalen, Stahltragwerk des Riesenloopings. */
export const ROT = 0xc93a1e, WEISS = 0xe6e2d8, BETON = 0xbdb6a9, DUNKEL = 0x2c3136, STAHL = 0x8f969b;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), E4 = new THREE.Matrix4();

/** Rohr zwischen zwei Punkten. */
export function rohr(b: Bau, name: string, a: THREE.Vector3, c: THREE.Vector3, r: number, farbe: number, o: { mat?: Mat; seg?: number; r2?: number; fest?: boolean; schatten?: boolean } = {}): void {
  const d = c.clone().sub(a), l = d.length(); if (l < 0.01) return; const m = new THREE.Matrix4().compose(a.clone().add(c).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.divideScalar(l)), V(1, l, 1)), seg = o.seg ?? (r > 0.5 ? [8, 12, 18] : [5, 6, 9])[b.s];
  b.add(name, o.mat ?? 'lack', b.cache(`rohr${r},${o.r2 ?? r},${seg}`, () => { const g = new THREE.CylinderGeometry(o.r2 ?? r, r, 1, seg, 1, true); return g; }), m, farbe, { ao: false, fest: o.fest, schatten: o.schatten });
}
/** Kastenträger zwischen zwei Punkten, hochkant entlang `oben`. */
export function traeger(b: Bau, name: string, a: THREE.Vector3, c: THREE.Vector3, breit: number, hoch: number, farbe: number, mat: Mat = 'lack', oben = V(0, 1, 0), fest = true): void {
  const d = c.clone().sub(a), l = d.length(); d.divideScalar(l); const q = new THREE.Vector3().crossVectors(d, oben).normalize(), u = new THREE.Vector3().crossVectors(q, d).normalize(), m = new THREE.Matrix4().makeBasis(d, u, q).setPosition(a.clone().add(c).multiplyScalar(0.5));
  b.add(name, mat, b.cache(`tr${l.toFixed(2)},${hoch},${breit}`, () => rbox(l, hoch, breit, Math.min(0.06, breit * 0.2), b.s ? 1 : 0)), m, farbe, { ao: false, fest });
}

// ---------------------------------------------------------------- Brücke
export function bruecke(b: Bau, track: Track, g: Gelaende): void {
  const von = 1224, bis = 1452, x = TUNNEL.x, dk = (s: number, l: number, h: number) => punkt(schnitt(track, s), l, h);
  // Überbau: Kragplatte auf Stahlkasten, außen Gesims und Gehweg
  const ueber = (a: number, e: number, tief: number) => {
    const n = Math.ceil((e - a) / [12, 8, 5][b.s]), r = Array.from({ length: n + 1 }, (_, k) => { const c = schnitt(track, a + (e - a) * k / n), P = (l: number, h: number) => punkt(c, l, h); return [P(7.28, -0.06), P(9.7, -0.1), P(9.7, -0.85), P(9.2, -0.95), P(5.2, -1.45), P(4.1, -tief), P(-4.1, -tief), P(-5.2, -1.45), P(-9.2, -0.95), P(-9.7, -0.85), P(-9.7, -0.1), P(-7.28, -0.06)]; });
    b.add('Überbau', 'wand', zug(r.map(q => q.slice().reverse())), E4, 0xc9c2b4, { fest: false, ao: false });
  };
  const luke = track.zones.find(z => z.kind === 'jump')!; ueber(von, luke.gapStart, 3.3); ueber(luke.gapEnd, bis, 3.3); ueber(1607, 1625, 2.6);
  // Geländer
  for (const [a, e] of [[von, luke.gapStart], [luke.gapEnd, bis - 4], [1612, 1625]]) for (const l of [-9.5, 9.5]) {
    const n = Math.round((e - a) / [8, 4, 2.4][b.s]); for (const h of b.s ? [0.35, 0.7, 1.12] : [1.1]) for (let k = 0; k < Math.ceil((e - a) / 12); k++) rohr(b, 'Geländer', dk(a + (e - a) * k / Math.ceil((e - a) / 12), l, h), dk(a + (e - a) * (k + 1) / Math.ceil((e - a) / 12), l, h), h > 1 ? 0.06 : 0.035, STAHL, { mat: 'metall', seg: 5 });
    for (let k = 0; k <= n; k++) { const s = a + (e - a) * k / n; rohr(b, 'Geländer', dk(s, l, -0.1), dk(s, l, 1.12), 0.045, STAHL, { mat: 'metall', seg: 4, schatten: false }); }
  }
  // Bogen über der Startgeraden: zwei Stahlbögen mit Hängern, oben ausgesteift
  const z0 = 66, z1 = -24, s0 = 1354.2, hoch = 21, B = 10.5, sZ = (z: number) => s0 + (z0 - z), bogen = (t: number) => -1.2 + 4 * hoch * t * (1 - t), N = [12, 20, 34][b.s];
  for (const l of [-B, B]) {
    const r = Array.from({ length: N + 1 }, (_, k) => { const t = k / N, z = z0 + (z1 - z0) * t, y = 30 + bogen(t), ab = 4 * hoch * (1 - 2 * t) / (z1 - z0), q = 1 / Math.hypot(1, ab), h = 1.15 - 0.35 * Math.sin(Math.PI * t), w = 0.55; return [[-w, -h], [w, -h], [w, h], [-w, h]].map(([u, v]) => V(x + l + u, y + v * q, z - v * q * ab)); });
    b.add('Brückenbogen', 'lack', zug(r, true, true), E4, WEISS, { ao: false, fest: false });
    for (let k = 1; k < 13; k++) { const t = k / 13, y = bogen(t); if (y < 2) continue; const z = z0 + (z1 - z0) * t; rohr(b, 'Hänger', V(x + l, 29.4, z), V(x + l, 30 + y, z), 0.075, 0xd8d5cc, { seg: 5, mat: 'metall' }); traeger(b, 'Hängeranker', V(x + l, 28.9, z - 0.35), V(x + l, 28.9, z + 0.35), 0.7, 0.8, WEISS); }
  }
  for (const t of [0.3, 0.4, 0.5, 0.6, 0.7]) { const z = z0 + (z1 - z0) * t, y = 30 + bogen(t); traeger(b, 'Bogenriegel', V(x - B, y, z), V(x + B, y, z), 0.7, 0.9, WEISS); if (t < 0.65) { const t2 = t + 0.1, zz = z0 + (z1 - z0) * t2, y2 = 30 + bogen(t2); rohr(b, 'Bogenverband', V(x - B, y, z), V(x + B, y2, zz), 0.2, WEISS); rohr(b, 'Bogenverband', V(x + B, y, z), V(x - B, y2, zz), 0.2, WEISS); } }
  // Pfeiler: unter den Kämpfern kräftig, dahinter schlanke Scheiben
  const pfeiler = (z: number, kraeftig: boolean, px0 = x) => {
    const oben = 30 - (kraeftig ? 3.3 : 3.3), y = Math.min(g.hoehe(px0 - 5, z), g.hoehe(px0 + 5, z)) - 1.5, name = `Pfeiler z${z}`;
    if (kraeftig) { for (const l of [-1, 1]) { const r = [[0, 1.5, 2.1], [0.5, 1.15, 1.55], [1, 1.5, 1.9]].map(([t, w, d]) => { const yy = y + (28.6 - y) * t, cx = px0 + l * (6.6 + (B - 6.6) * t * t); return [V(cx - w, yy, z - d), V(cx + w, yy, z - d), V(cx + w, yy, z + d), V(cx - w, yy, z + d)]; }); b.add(name, 'wand', zug(r, true, true), E4, BETON, { ao: false }); } b.at(name, px0, 0, z).box('wand', 23.4, 2.2, 3.6, 0.2, 0, 27.7, 0, BETON, { ao: false }); b.at(name, px0, 0, z).box('wand', 15.5, 1.6, 2.2, 0.15, 0, y + (27 - y) * 0.46, 0, BETON, { ao: false }); }
    else { const r = [[0, 3.1, 1.1], [0.72, 2.5, 0.9], [1, 4.4, 1.1]].map(([t, w, d]) => { const yy = y + (oben - y) * t; return [V(px0 - w, yy, z - d), V(px0 + w, yy, z - d), V(px0 + w, yy, z + d), V(px0 - w, yy, z + d)]; }); b.add(name, 'wand', zug(r, true, true), E4, BETON, { ao: false }); }
    b.at(name, px0, y + 1.2, z).box('wand', kraeftig ? 22 : 9, 1.6, kraeftig ? 6 : 4.4, 0.2, 0, 0, 0, 0x9d968a, { ao: false });
  };
  pfeiler(z0, true); pfeiler(z1, true); for (const z of [100, 134, 168]) pfeiler(z, false);
  // Widerlager nach dem Looping
  b.at('Widerlager', 97.7, 0, -80).box('wand', 20.4, 12, 3, 0.2, 0, 23.4, 0, BETON, { ao: false });
}

// ---------------------------------------------------------------- Tunnel
/** Innenseite: gerade Wände, gewölbte Decke; überall außerhalb von 9 × 11. */
const ROEHRE: [number, number][] = [[7.28, -0.06], [9.15, -0.04], [9.75, -0.04], [9.78, 1.1], [9.8, 3.3], [9.8, 10.4], [9.45, 11.45], [8.1, 12.15], [5.2, 12.75], [0, 13]];
export function tunnel(b: Bau, track: Track, g: Gelaende): THREE.Matrix4[] {
  const T = TUNNEL, n = [10, 18, 26][b.s], sz = (z: number) => { let s = 1118; for (let k = 0; k < 4; k++) s += (track.frame(s, F()).pz - z); return s; }, y = (z: number) => g.tunnelHoehe(z), ende = [T.z0 - 1.2, T.z1 + 1.2];
  const P = (z: number, l: number, h: number) => V(T.x + l, y(Math.min(T.z1, Math.max(T.z0, z))) + h, z), reihe = (a: number, e: number) => Array.from({ length: n + 1 }, (_, k) => ende[0] + (ende[1] - ende[0]) * k / n).map(z => [...ROEHRE.slice(a, e)].map(([l, h]) => P(z, l, h)));
  // Sockel hell gestrichen, dunkler Streifen, Beton darüber
  for (const [a, e, f] of [[0, 3, 0x77736b], [2, 4, 0x8f3021], [3, 5, 0xd8d2c4], [4, 10, 0x9c958a]] as const) { const r = reihe(a, e), l = r.map(q => q.map(p => V(2 * T.x - p.x, p.y, p.z))); b.add('Tunnelwand', 'wand', zug(r.map(q => q.slice().reverse()), e - a < 4), E4, f, { fest: false, ao: false, schatten: false }); b.add('Tunnelwand', 'wand', zug(l, e - a < 4), E4, f, { fest: false, ao: false, schatten: false }); }
  // Lampen, Kabelbühnen, Lüfter
  const lampen: THREE.Matrix4[] = [], anz = Math.floor((T.z1 - T.z0) / LAMPEN.abstand);
  for (let k = 0; k < anz; k++) for (const l of [-1, 1]) lampen.push(new THREE.Matrix4().makeRotationZ(l * 0.42).setPosition(P(T.z0 + (k + 0.5) * LAMPEN.abstand, l * (LAMPEN.seite + 1.05), LAMPEN.hoch + 0.15)));
  for (const z of b.s ? [226, 262, 298] : [262]) for (const l of [-2.1, 2.1]) { const o = b.at('Lüfter', T.x + l, y(z) + 12.05, z, 0, Math.PI / 2); o.stab('lack', 0.72, 3.2, 0, 0, 0, 0x5d666c, { ao: false }); o.stab('gummi', 0.6, 3.24, 0, 0, 0, 0x101214, { ao: false }); }
  if (b.s) for (const l of [-1, 1]) for (let k = 0; k < 4; k++) { const z = 218 + k * 29; const o = b.at('Notnische', T.x + l * 9.79, y(z), z, -l * Math.PI / 2); o.box('lack', 1.5, 2.3, 0.14, 0.04, 0, 1.2, 0, 0x1e6b45, { ao: false }); o.box('leucht', 1.0, 0.42, 0.1, 0.03, 0, 2.95, 0.05, 0x2fb070, { ao: false }); }
  // Portale: Stirnwand mit Öffnung, Kranz und Flügelmauern
  for (const [z, r, name] of [[T.z1 + 0.25, 1, 'Portal Süd'], [T.z0 - 0.25, -1, 'Portal Nord']] as const) {
    const y0 = y(z), W = 15.5, H = 19, sh = new THREE.Shape(); sh.moveTo(-W, -3); sh.lineTo(W, -3); sh.lineTo(W, H - 4.5); sh.lineTo(W - 4.5, H); sh.lineTo(-W + 4.5, H); sh.lineTo(-W, H - 4.5); sh.closePath();
    const loch = new THREE.Path(), pr = ROEHRE.slice(2), li = [...pr.map(([l, h]) => [l, h]), ...pr.slice(0, -1).reverse().map(([l, h]) => [-l, h])]; li.forEach(([l, h], i) => { if (i) loch.lineTo(l, h); else loch.moveTo(l, -2.9); if (!i) loch.lineTo(l, h); }); loch.lineTo(-9.75, -2.9); loch.closePath(); sh.holes.push(loch);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 1.6, bevelEnabled: false, curveSegments: 1 }); geo.translate(0, 0, r > 0 ? 0 : -1.6); const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0, 0); b.add(name, 'wand', geo, new THREE.Matrix4().makeTranslation(T.x, y0, z), BETON, { ao: false, fest: false });
    // vorspringender Kranz um die Öffnung
    const kr = [0, 1.1].map(d => li.map(([l, h]) => V(T.x + l * 1.0, y0 + h, z + r * (1.6 + d)))), au = [1.1, 0].map(d => li.map(([l, h]) => V(T.x + l * 1.075 + Math.sign(l) * 0.1, y0 + h * 1.055 + 0.1, z + r * (1.6 + d))));
    const ring = [kr[0], kr[1], au[0], au[1]]; const q = zug(li.map((_, i) => ring.map(a => a[i])), true); b.add(name, 'wand', q, E4, 0xd9d2c3, { ao: false, fest: false }); { const q2 = q.clone(), ix = q2.index!.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } q2.computeVertexNormals(); b.add(name, 'wand', q2, E4, 0xd9d2c3, { ao: false, fest: false }); }
    const o = b.at(name, T.x, y0, z + r * 1.62, r > 0 ? 0 : Math.PI); o.box('wand', 20, 0.8, 1.4, 0.1, 0, H - 0.1, -0.4, 0xd9d2c3, { ao: false }); if (r > 0) o.geo('bild', rbox(15, 1.9, 0.2, 0.04, 1, { pz: px(0, 256, 1024, 128), rest: px(1500, 780, 8, 8) }), 0, 16, 0.05, 0xffffff, { ao: false });
    for (const l of [-1, 1]) { const fl = new THREE.Shape(); fl.moveTo(0, -3); fl.lineTo(16, -3); fl.lineTo(16, 2.2); fl.lineTo(0, 13); fl.closePath(); const fg = new THREE.ExtrudeGeometry(fl, { depth: 1, bevelEnabled: false }), u2 = fg.attributes.uv; for (let i = 0; i < u2.count; i++) u2.setXY(i, 0, 0); o.at(l * 14.6, 0, -0.6, -Math.PI / 2 + l * 0.2).geo('wand', fg, 0, 0, -0.5, BETON, { ao: false }); }
  }
  void sz; return lampen;
}
const F = () => ({ px: 0, py: 0, pz: 0, tx: 1, ty: 0, tz: 0, ux: 0, uy: 1, uz: 0, rx: 0, ry: 0, rz: 1, kr: 0, ku: 0 });

// ---------------------------------------------------------------- Looping
/** Fachwerk außen um eine Looping-Zone. Mit Gelände bekommt es dort Stützen, wo die Fahrbahn senkrecht steht (Korkenzieher). */
function ring(b: Bau, track: Track, z: { start: number; end: number }, h0: number, g?: Gelaende) {
  const rand = g ? 0 : 10, a0 = z.start - rand, a1 = z.end + rand, N = [22, 36, 48][b.s], name = 'Loopingträger', q: Schnitt[] = Array.from({ length: N + 1 }, (_, k) => schnitt(track, a0 + (a1 - a0) * k / N));
  const tief = (k: number) => h0 + 0.5 * (1 - q[k].u.y), I = (k: number, l: number) => punkt(q[k], l * 5.6, -0.85), A = (k: number, l: number) => punkt(q[k], l * 3.1, -tief(k));
  const rund = (w: (k: number) => THREE.Vector3, r: number, f: number) => { const c = new THREE.CatmullRomCurve3(q.map((_, k) => w(k))); b.add(name, 'lack', new THREE.TubeGeometry(c, N * [1, 2, 3][b.s], r, [5, 8, 10][b.s], false), E4, f, { ao: false, fest: false }); };
  for (const l of [-1, 1]) { rund(k => I(k, l), 0.3, ROT); rund(k => A(k, l), 0.42, ROT); }
  q.forEach((_, k) => {
    traeger(b, name, punkt(q[k], -7.5, -0.72), punkt(q[k], 7.5, -0.72), 0.32, 0.5, WEISS, 'lack', q[k].u); rohr(b, name, A(k, -1), A(k, 1), 0.2, WEISS); for (const l of [-1, 1]) rohr(b, name, I(k, l), A(k, l), 0.2, WEISS);
    if (k < N) { const u = k % 2 ? 1 : -1; for (const l of [-1, 1]) rohr(b, name, u > 0 ? I(k, l) : A(k, l), u > 0 ? A(k + 1, l) : I(k + 1, l), 0.16, WEISS); if (b.s) rohr(b, name, A(k, u), A(k + 1, -u), 0.13, WEISS); }
  });
  if (g) for (const k of [0.25, 0.35, 0.65, 0.75].map(t => Math.round(t * N))) for (const l of [-1, 1]) { const o = A(k, l), y = g.hoehe(o.x, o.z) - 0.6, fz = -Math.sign(q[k].u.z) * 12.5; rohr(b, 'Korkenstütze', V(o.x, y, fz), o, 0.45, WEISS); b.at('Korkenstütze', o.x, y, fz).box('wand', 2.4, 1.6, 2.4, 0.15, 0, 0.6, 0, BETON, { ao: false }); }
  return { q, A, N };
}
/** Fachwerkring außen um die Fahrbahn, zwei Pylone, Querträger mit Schriftzug, Seile. */
export function looping(b: Bau, track: Track, g: Gelaende): void {
  const [kork, z] = track.zones.filter(q => q.kind === 'loop'); ring(b, track, kork, 2, g); const { q, A, N } = ring(b, track, z, 3.7);
  // Scheitel und Mitte
  let top = 0; q.forEach((c, k) => { if (c.p.y > q[top].p.y) top = k; }); const mitte = V(84.7, 0, -47), TY = q[top].p.y + 9.5, pyl: THREE.Vector3[] = [];
  for (const sei of [-1, 1]) {
    const x = mitte.x + sei * 31.5, kopf = V(x - sei * 3.4, TY, mitte.z), n = sei < 0 ? 'Pylon West' : 'Pylon Ost'; pyl.push(kopf);
    for (const d of [-1, 1]) {
      const fz = mitte.z + d * 15, fy = g.hoehe(x, fz) - 0.6, fuss = V(x, fy, fz), knie = V(x - sei * 2.6, fy + (TY - fy) * 0.74, mitte.z + d * 2.4);
      for (const [p0, p1, w0, w1] of [[fuss, knie, 1.35, 0.95], [knie, V(kopf.x, TY + 5, mitte.z + d * 1.15), 0.95, 0.6]] as const) { const t = p1.clone().sub(p0).normalize(), qx = V(1, 0, 0).addScaledVector(t, -t.x).normalize(), qz = new THREE.Vector3().crossVectors(t, qx), e = (p: THREE.Vector3, w: number) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => p.clone().addScaledVector(qx, u * w).addScaledVector(qz, v * w * 0.8)); b.add(n, 'lack', zug([e(p0, w0), e(p1, w1)], true, true), E4, WEISS, { ao: false }); }
      b.at(n, x, fy, fz).box('wand', 5.4, 2.4, 5.4, 0.25, 0, 0.8, 0, BETON, { ao: false });
    }
    for (const t of [0.3, 0.54, 0.74]) { const yy = 15 + (TY - 15) * t, d = 15 - (15 - 2.4) * Math.min(1, t / 0.74); traeger(b, n, V(x - sei * 2.6 * t / 0.74, yy, mitte.z - d), V(x - sei * 2.6 * t / 0.74, yy, mitte.z + d), 1, 1.3, WEISS); }
    b.at(n, kopf.x, TY + 5.6, mitte.z).box('lack', 2.2, 1.4, 4.2, 0.2, 0, 0, 0, ROT, { ao: false });
  }
  // Querträger als Fachwerk mit Schriftzug auf beiden Seiten
  const [W, O] = pyl, M = [6, 10, 12][b.s]; for (const [dy, dz] of [[0, -1.6], [0, 1.6], [4, 0]]) traeger(b, 'Querträger', V(W.x, TY + dy, W.z + dz), V(O.x, TY + dy, O.z + dz), 0.6, 0.6, ROT);
  for (let k = 0; k <= M; k++) { const x = W.x + (O.x - W.x) * k / M, xn = W.x + (O.x - W.x) * (k + 1) / M; for (const dz of [-1.6, 1.6]) { rohr(b, 'Querträger', V(x, TY, W.z + dz), V(x, TY + 4, W.z), 0.17, WEISS); if (k < M) rohr(b, 'Querträger', V(x, TY + 4, W.z), V(xn, TY, W.z + dz), 0.14, WEISS); } rohr(b, 'Querträger', V(x, TY, W.z - 1.6), V(x, TY, W.z + 1.6), 0.16, WEISS); }
  for (const r of [0, Math.PI]) b.at('Schriftzug', mitte.x, TY + 2, mitte.z, r).geo('bild', b.cache('loopschild', () => rbox(34, 5.4, 0.3, 0.05, 1, { pz: px(236, 768, 1576, 236), rest: px(300, 780, 8, 8) })), 0, 0, 2.1, 0xffffff, { ao: false });
  // Aufhängung des Scheitels und Seilfächer
  for (const l of [-1, 1]) { rohr(b, 'Aufhängung', A(top, l), V(A(top, l).x, TY, W.z - 1.6), 0.3, ROT); rohr(b, 'Aufhängung', A(top, l), V(A(top, l).x, TY, W.z + 1.6), 0.3, ROT); }
  pyl.forEach((p, i) => { for (const s of [0.37, 0.42, 0.47, 0.53, 0.58, 0.63]) { const k = Math.round(N * s); if (s < 0.5 === (i === 0)) rohr(b, 'Seil', p.clone().setY(TY + 3), A(k, i ? 1 : -1).distanceTo(p) < A(k, i ? -1 : 1).distanceTo(p) ? A(k, i ? 1 : -1) : A(k, i ? -1 : 1), 0.08, 0xc9c9c4, { mat: 'metall', seg: 4, schatten: false }); } });
  // Stützen unter Ein- und Ausfahrt
  for (const s of [z.start + 1, z.end - 2]) { const c = schnitt(track, s), y = g.hoehe(c.p.x, c.p.z); for (const l of [-1, 1]) { rohr(b, 'Loopingstütze', V(c.p.x + l * 5.6, y - 1, c.p.z), V(c.p.x + l * 3.2, c.p.y - 3.9, c.p.z), 0.6, WEISS); b.at('Loopingstütze', c.p.x + l * 5.6, y, c.p.z).box('wand', 2.6, 1.4, 2.6, 0.15, 0, 0, 0, BETON, { ao: false }); } traeger(b, 'Loopingstütze', V(c.p.x - 4.4, (y + c.p.y) / 2, c.p.z), V(c.p.x + 4.4, (y + c.p.y) / 2, c.p.z), 0.6, 0.8, WEISS); }
  void KIND; void Ort;
}

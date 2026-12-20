import * as THREE from 'three';
import type { Track } from '../../../shared/track/track.ts';
import { guss, weich, wirbel } from '../comic/formen.ts';
import { dreh, fbox, rbox, zufall, type Bau, type Ort } from '../kit.ts';
import { balken, lage, rund, stange, tortenRadius } from './bahn.ts';
import { BECHER, BUNT, F, GRUND, PODIUM, SCHOKO, TORTE } from './masse.ts';
import { STOCK } from './stoffe.ts';

/** Große Bauten: Riesentorte, Eisbecher, Schokoladenfall, Lebkuchendorf, Startportal. */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), OHNE = { fest: false, ao: false } as const;
const seg = (b: Bau, a: number, c: number, e: number) => [a, c, e][b.s];

/** Sahnetupfer, 1 hoch. */
const tupfer = (b: Bau) => b.cache('tupfer', () => wirbel(weich([[0.02, 0], [0.5, 0.02], [0.62, 0.2], [0.5, 0.42], [0.3, 0.66], [0.1, 0.88], [0.001, 1]], seg(b, 1, 1, 2)), seg(b, 7, 14, 14), { lappen: 7, tiefe: 0.3, drall: 0.35 }));
const kirsche = (o: Ort, r: number, y: number) => {
  const b = o.bau; o.geo('plastik', b.cache('kirsche', () => dreh(weich([[0.001, -0.92], [0.5, -0.86], [0.96, -0.2], [0.94, 0.34], [0.5, 0.84], [0.14, 0.78], [0.001, 0.7]], seg(b, 2, 3, 4)), seg(b, 12, 20, 28))), 0, y + r * 0.9, 0, F.rot, { ...OHNE, s: r });
  o.geo('lack', b.cache('stiel', () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, 0.7, 0), V(0.1, 1.5, 0.05), V(0.5, 2.3, 0.1), V(0.95, 2.6, 0.1)]), 10, 0.07, seg(b, 5, 6, 8))), 0, y + r * 0.9, 0, 0x4f9a35, { ...OHNE, s: r });
};
const erdbeere = (o: Ort, r: number, x: number, y: number, z: number, ry: number) => {
  const b = o.bau, q = o.at(x, y, z, ry, 0.12, 0.1); q.geo('plastik', b.cache('erdbeere', () => dreh(weich([[0.001, 0], [0.34, 0.16], [0.78, 0.86], [0.8, 1.32], [0.42, 1.6], [0.001, 1.62]], seg(b, 1, 2, 3)), seg(b, 8, 12, 18))), 0, 0, 0, 0xff2f4c, { ...OHNE, s: r });
  q.geo('lack', b.cache('kelch', () => wirbel([[0.62, 0.02], [0.4, 0.16], [0.12, 0.22], [0.001, 0.26]], seg(b, 10, 20, 30), { lappen: 10, tiefe: 0.7, drall: 0 })), 0, r * 1.52, 0, 0x55c24a, { ...OHNE, s: r });
};

export function torte(b: Bau, track: Track): { flammen: THREE.Matrix4[] } {
  const { x, z } = TORTE, o = b.at('Torte', x, 0, z), r0 = tortenRadius(track), n = seg(b, 28, 44, 80), fl: THREE.Matrix4[] = [];
  // Tortenplatte mit gewelltem Rand
  o.geo('plastik', wirbel([[0.001, 0.6], [r0 - 4, 0.6], [r0 - 2, 1], [r0 - 0.4, 1.5], [r0 - 0.2, 1], [r0 - 2, GRUND - 0.4], [r0 - 4, GRUND - 1]].reverse() as [number, number][], n, { lappen: 40, tiefe: 0.02, drall: 0 }), 0, 0, 0, F.flieder, OHNE);
  const R = STOCK.map(([r], i) => (i ? r : r0 - 2.6));
  STOCK.forEach(([, y0, y1], i) => {
    const r = R[i], h = y1 - y0; o.geo('bett', b.cache(`stock${i}`, () => dreh([[r, y0], [r, y0 + h * 0.33], [r, y0 + h * 0.66], [r, y1 - 0.4], [r * 0.5, y1]], n, 0.5)), 0, 0, 0, 0xffffff, OHNE);
    o.geo('plastik', guss(r, [11, 8, 7, 5][i], [22, 18, 14, 9][i], seg(b, 44, 66, 120), 5 + i, [1.1, 0.95, 0.8, 0.7][i]), 0, y1, 0, [F.pink, F.minze, F.schoko, F.rosa][i], OHNE);
    rund(b, 'Torte', x, z, r, i ? y0 : GRUND, y1);
  });
  const kranz = (r: number, y: number, zahl: number, f: (q: Ort, k: number) => void) => { for (let k = 0; k < zahl; k++) { const a = k / zahl * Math.PI * 2; f(o.at(Math.cos(a) * r, y, Math.sin(a) * r, -a), k); } };
  kranz((R[0] + R[1]) / 2 + 1, STOCK[0][2] + 0.4, seg(b, 14, 24, 24), (q, k) => { if (k % 2) erdbeere(q, 2.6, 0, 0.2, 0, k); else q.geo('matt', tupfer(b), 0, 0, 0, F.weiss, { ...OHNE, s: [5.2, 5.4, 5.2] }); });
  kranz((R[1] + R[2]) / 2, STOCK[1][2] + 0.4, 18, (q, k) => { // Macarons stehen hochkant zwischen Sahne
    if (k % 2) { q.geo('matt', tupfer(b), 0, 0, 0, F.vanille, { ...OHNE, s: [4.4, 4.6, 4.4] }); return; } const c = [F.minze, F.rosa, F.flieder, F.zitrone][(k / 2) % 4], halb = b.cache('macaron', () => dreh(weich([[2.9, 0], [3.05, 0.35], [2.9, 0.7], [2.2, 1.35], [0.001, 1.6]], seg(b, 1, 1, 2)), seg(b, 12, 16, 20)));
    const m = q.at(0, 3, 0, 0, 0, Math.PI / 2 - 0.25); m.geo('matt', halb, 0, 0.5, 0, c, OHNE); m.geo('matt', halb, 0, -0.5, 0, c, { ...OHNE, rx: Math.PI }); m.stab('lack', 2.7, 1.1, 0, 0, 0, F.sahne, OHNE);
  });
  kranz((R[2] + R[3]) / 2 + 0.3, STOCK[2][2] + 0.3, 10, (q, k) => { // Kerzen mit Flammen
    const h = 8 + (k % 2) * 2.5, p = new THREE.Vector3(0, 0, 0).applyMatrix4(q.m); stange(b, 'Kerze', [p, p.clone().add(V(0, h, 0))], 0.85, BUNT[k % 7], { fest: false, enden: false }); q.stab('lack', 0.16, 1.2, 0, h + 0.5, 0, F.dunkel, { ...OHNE, seg: 5 }); fl.push(new THREE.Matrix4().makeTranslation(p.x, p.y + h + 0.7, p.z));
  });
  kranz(R[3] - 3, STOCK[3][2] + 0.4, 9, q => q.geo('matt', tupfer(b), 0, 0, 0, F.weiss, { ...OHNE, s: [4.6, 4.4, 4.6] })); o.geo('matt', tupfer(b), 0, STOCK[3][2] + 0.4, 0, F.weiss, { ...OHNE, s: [9, 6, 9] }); kirsche(o, 5.6, STOCK[3][2] + 4);
  // Perlenschnüre in Bögen auf dem zweiten und dritten Stock, Perlenreihe am Fuß
  const perle = b.cache('perle', () => new THREE.SphereGeometry(1, seg(b, 4, 5, 6), seg(b, 3, 3, 4)));
  for (const [i, boegen, je] of [[1, 12, seg(b, 4, 7, 11)], [2, 9, seg(b, 3, 6, 10)]] as const) for (let k = 0; k < boegen * je; k++) { const t = k % je / je, a = (Math.floor(k / je) + t) / boegen * Math.PI * 2, y = STOCK[i][2] - 8.5 - 4 * t * (1 - t) * 4.5, g = t === 0 ? 1.15 : 0.62; o.geo('plastik', perle, Math.cos(a) * (R[i] + 0.5), y, Math.sin(a) * (R[i] + 0.5), t === 0 ? F.gelb : F.weiss, { ...OHNE, s: g }); }
  for (let k = 0, m = seg(b, 26, 52, 78); k < m; k++) { const a = k / m * Math.PI * 2; o.geo('plastik', b.cache('fussperle', () => new THREE.SphereGeometry(1.25, seg(b, 6, 7, 10), seg(b, 4, 4, 6))), Math.cos(a) * (R[0] + 0.5), 2, Math.sin(a) * (R[0] + 0.5), k % 2 ? F.weiss : F.gelb, OHNE); }
  return { flammen: fl };
}

/** Rieseneisbecher in der Mitte der Abfahrtsspirale: Waffelbecher, drei Kugeln, Softeis, Waffelröllchen, Kirsche. */
export function eisbecher(b: Bau): void {
  const { x, z } = BECHER, o = b.at('Eisbecher', x, GRUND, z), n = seg(b, 24, 44, 72), g = dreh([[0.001, 0], [19, 0], [20, 1.5], [18, 3.5], [27, 27], [29, 27.5], [29.4, 31], [26.5, 31.4], [25, 28]], n, 0.8), uv = g.attributes.uv, p = g.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, Math.round(Math.atan2(p.getZ(i), p.getX(i)) / Math.PI * 1e4) / 1e4 * 50, p.getY(i) * 0.5); // Rauten schließen sich rundherum
  o.geo('bild', g, 0, 0, 0, F.waffel, OHNE); rund(b, 'Eisbecher', x, z, 28.5, GRUND, 40); rund(b, 'Eisbecher', x, z, 14, 40, 70);
  const kugel = (r: number, X: number, Y: number, Z: number, c: number, saat: number) => { const k = new THREE.SphereGeometry(r, seg(b, 18, 26, 48), seg(b, 10, 14, 28)), q = k.attributes.position; for (let i = 0; i < q.count; i++) { const a = Math.atan2(q.getZ(i), q.getX(i)), y = q.getY(i) / r, f = 1 + 0.035 * Math.sin(a * 5 + saat + y * 6) + (y < -0.1 && y > -0.75 ? 0.1 + 0.06 * Math.sin(a * 9 + saat * 3) : 0); q.setXYZ(i, q.getX(i) * f, q.getY(i), q.getZ(i) * f); } k.computeVertexNormals(); o.geo('matt', k, X, Y, Z, c, OHNE); };
  kugel(15.5, -11, 38, -8, 0xff8fc0, 1); kugel(15.5, 13, 38, -6, 0xfff0b8, 2); kugel(15.5, 0, 38, 13, 0x8fecc4, 3);
  o.geo('plastik', guss(13.5, 14, 11, seg(b, 33, 55, 99), 9, 1.2), 0, 51, 0, F.schoko, OHNE);
  o.geo('matt', wirbel(weich([[11, 0], [12.5, 3], [9.5, 8], [9.8, 10], [6.8, 15], [6.9, 17], [3.4, 22], [0.4, 27], [0.001, 27.4]], seg(b, 2, 4, 6)), seg(b, 18, 32, 48), { lappen: 8, tiefe: 0.06, drall: 1, windungen: 4 }), 0, 50, 0, F.weiss, OHNE); kirsche(o, 4.4, 72);
  for (const [a, r, l, c] of [[2.67, 25, 36, F.waffel], [3.0, 26, 30, F.waffel], [4.82, 25, 34, F.waffel]] as const) { const q = o.at(Math.cos(a) * r * 0.8, 30, Math.sin(a) * r * 0.8, -a, 0, -0.3); q.stab('matt', 2.2, l, 0, 10, 0, c, { ...OHNE, seg: n >> 1 }); for (let k = 0; k < 5; k++) q.geo('matt', b.cache('wafring', () => new THREE.TorusGeometry(2.2, 0.28, 5, seg(b, 8, 14, 20))), 0, k * 5 - 1, 0, F.schoko, { ...OHNE, rx: Math.PI / 2 + 0.35 }); }
  const st = o.at(18, 26, 13, 0, 0.3, -0.3), m = st.m, P = (y: number, dx = 0) => V(dx, y, 0).applyMatrix4(m); stange(b, 'Strohhalm', [P(0), P(40)], 1.5, F.tuerkis, { fest: false }); stange(b, 'Strohhalm', [P(40), P(47, 9)], 1.5, F.tuerkis, { fest: false });
}

/** Schokoladenberg mit Wasserfall: gestapelte Tafelstücke, oben Sahne, vorn der Fall als gebogenes Tuch. */
export function schokofall(b: Bau, mat: THREE.Material): THREE.Mesh {
  const { fall, y } = SCHOKO, r = zufall(41), H = fall.hoch, B = fall.breit / 2, tafel = (w: number, h: number, d: number) => b.cache(`tafel${w},${h},${d}`, () => (Math.min(w, h, d) < 3 ? b.s > 1 ? fbox(w, h, d, 0.8) : new THREE.BoxGeometry(w, h, d) : rbox(w, h, d, 1.6, Math.min(1, b.s)))), o = b.at('Schokoberg', fall.x, 0, fall.z - 8);
  const block = (x: number, y0: number, z: number, w: number, h: number, d: number, c: number, ry: number) => {
    const q = o.at(x, y0 + h / 2, z, ry); q.geo('buch', tafel(w, h, d), 0, 0, 0, c, { ao: false });
    // Rippen wie bei einer Tafel: vorstehende Felder auf der Vorderseite und oben
    const nx = Math.max(1, Math.round(w / 9)), ny = Math.max(1, Math.round(h / 9)); for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) q.geo('buch', tafel(w / nx - 1.6, h / ny - 1.6, 2.4), (i + 0.5) * w / nx - w / 2, (j + 0.5) * h / ny - h / 2, d / 2, c, { ...OHNE });
  };
  const K = [0x7b3a1d, 0x5d2813, 0x8d4a26, 0xf3ddb8];
  for (const q of [-1, 1]) { // links und rechts in Stufen abfallend
    block(q * (B + 11), GRUND - 2, -4, 22, 78, 26, K[0], q * -0.06); block(q * (B + 31), GRUND - 2, -8, 20, 56, 26, K[1], q * -0.12); block(q * (B + 22), GRUND - 2, 12, 18, 30, 16, K[2], q * -0.1); block(q * (B + 49), GRUND - 2, -10, 18, 36, 24, K[2], q * -0.2); block(q * (B + 40), GRUND - 2, 10, 16, 18, 15, K[3], q * -0.16); block(q * (B + 65), GRUND - 2, -10, 15, 19, 18, K[0], q * -0.3);
    for (const [x, yy, z, s, c] of [[11, 76, -4, 15, F.weiss], [31, 54, -8, 13, F.rosa], [22, 28, 12, 10, F.weiss], [49, 34, -10, 12, F.weiss], [40, 16, 10, 9, F.rosa], [65, 17, -10, 10, F.weiss]]) o.geo('matt', tupfer(b), q * (B + x), yy + GRUND, z, c, { ...OHNE, s: [s, s * 0.9, s], ry: x });
  }
  block(0, GRUND - 2, -16, fall.breit + 8, H + 1, 14, K[1], 0);
  // Profil des Falls von der Quelle über die Kante nach unten
  const pr = weich([[-18, H - 0.5], [-8, H], [-1, H - 1.6], [5, H - 9], [8, H - 24], [9.5, H * 0.35], [10.5, y - 1]], [3, 5, 8][b.s]), n = [8, 14, 24][b.s], pos: number[] = [], uv: number[] = [], idx: number[] = []; let l = 0;
  pr.forEach(([dz, h], k) => { if (k) l += Math.hypot(dz - pr[k - 1][0], h - pr[k - 1][1]); for (let i = 0; i <= n; i++) { const t = i / n * 2 - 1, w = 0.8 + 0.2 * Math.min(1, l / 60); pos.push(fall.x + t * B * w, h, fall.z - 8 + dz + (1 - t * t) * 2.2 + Math.sin(t * 9) * 0.5); uv.push(i / n, l); if (k < pr.length - 1 && i < n) { const a = k * (n + 1) + i, c = a + n + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.name = 'schokofall'; m.receiveShadow = true; m.matrixAutoUpdate = false; void r; return m;
}

/** Lebkuchenhaus, Vorderseite +z, etwa 18 breit. `art` verändert Farben und Schmuck. */
export function haus(b: Bau, x: number, y: number, z: number, ry: number, s: number, art: number): void {
  const o = b.at('Lebkuchenhaus', x, y, z, ry, 0, 0, s), w = 16, d = 14, h = 10, dach = [F.weiss, F.rosa, F.minze, F.weiss][art % 4], zier = BUNT[(art * 3) % 7], fein = b.s > 0;
  o.box('matt', w, h, d, 0.8, 0, h / 2, 0, F.lebkuchen); o.box('matt', w + 2.4, 1.2, d + 2.4, 0.5, 0, 0.4, 0, F.keks);
  const gi = new THREE.Shape(); gi.moveTo(-w / 2, 0); gi.lineTo(w / 2, 0); gi.lineTo(0, 9.4); gi.closePath(); const giebel = b.cache('giebel', () => new THREE.ExtrudeGeometry(gi, { depth: d - 1, bevelEnabled: true, bevelSize: 0.4, bevelThickness: 0.4, bevelSegments: 1 }).translate(0, 0, -(d - 1) / 2)); o.geo('matt', giebel, 0, h - 0.2, 0, F.lebkuchen);
  const a = Math.atan2(9.4, w / 2), l = 13.6; for (const q of [-1, 1]) {
    const f = o.at(q * 4.5, h + 5.05, 0, 0, 0, q * -a); f.box('matt', l, 1.3, d + 3, 0.6, 0, 0, 0, dach, { ao: false });
    // Dachziegel aus Gummidrops in Reihen, Guss hängt am Rand herunter
    const tropfen = b.cache('drop', () => dreh(weich([[1.1, 0], [1.05, 0.5], [0.6, 1.2], [0.001, 1.36]], 1), seg(b, 4, 5, 6), 0.1, [])); for (let i = 0; i < 4; i++) for (let j = 0; j < [2, 3, 5][b.s]; j++) f.geo('stoff', tropfen, q * (-4.6 + i * 3.1), 0.6, (j - [1, 1, 2][b.s]) * [5, 4.8, 3][b.s] + (i % 2 ? 0.8 : -0.8), BUNT[(i * 2 + j + art) % 7], { ...OHNE, s: 0.9 });
    if (fein) for (let i = 0; i < 9; i++) o.geo('matt', b.cache('zapfen', () => new THREE.CapsuleGeometry(0.55, 1, 1, seg(b, 4, 4, 5))), q * 9, h - 0.5 - (i % 3) * 0.5, (i - 4) * 1.9, dach, OHNE);
  }
  // Zuckerguss an Ecken und Giebel, Tür, Fenster, Stangen
  for (const q of [-1, 1]) for (const v of [-1, 1]) o.box('matt', 0.7, h, 0.7, 0.3, q * w / 2, h / 2, v * d / 2, F.weiss, b.s > 1 ? OHNE : { ...OHNE, kante: 0 });
  const vorn = d / 2 + 0.15; o.box('lack', 4.4, 6.4, 0.7, 0.35, 0, 3.4, vorn, zier, OHNE); o.geo('lack', b.cache('tuerbogen', () => new THREE.CylinderGeometry(2.2, 2.2, 0.7, seg(b, 10, 18, 26)).rotateX(Math.PI / 2)), 0, 6.5, vorn, zier, OHNE); o.kugel('plastik', 0.4, 1.3, 3.4, vorn + 0.5, F.gelb, OHNE);
  for (const q of [-1, 1]) { o.box('leucht', 3, 3.4, 0.3, 0.2, q * 5.2, 5.2, vorn, 0xffd25a, OHNE); for (const [bw, bh, bx, by] of [[3.8, 0.5, 0, 1.9], [3.8, 0.5, 0, -1.9], [0.5, 3.8, 1.7, 0], [0.5, 3.8, -1.7, 0], [0.35, 3.4, 0, 0], [3, 0.35, 0, 0]]) o.box('matt', bw, bh, 0.6, 0.2, q * 5.2 + bx, 5.2 + by, vorn + 0.15, F.weiss, { ...OHNE, kante: 0 }); }
  o.geo('leucht', b.cache('rundfenster', () => new THREE.CylinderGeometry(1.5, 1.5, 0.4, seg(b, 10, 16, 24)).rotateX(Math.PI / 2)), 0, h + 3.4, d / 2, 0xffd25a, OHNE); o.geo('matt', b.cache('kranz', () => new THREE.TorusGeometry(1.7, 0.4, seg(b, 4, 6, 8), seg(b, 10, 14, 20))), 0, h + 3.4, d / 2 + 0.2, F.weiss, OHNE);
  const W = (X: number, Y: number, Z: number) => V(X, Y, Z).applyMatrix4(o.m); for (const q of [-1, 1]) stange(b, 'Lebkuchenhaus', [W(q * 3.6, 0, vorn + 1.6), W(q * 3.6, 7.4, vorn + 1.6), W(q * 2.6, 9, vorn + 1.6), W(q * 1.2, 8.4, vorn + 1.6)], 0.45 * s, art % 2 ? F.gruen : F.rot, { fest: false, schritte: seg(b, 6, 7, 9), seg: seg(b, 5, 6, 8) });
  o.box('matt', 3, 8, 3, 0.4, 4.6, h + 8, -2.6, F.keks, OHNE); o.geo('matt', tupfer(b), 4.6, h + 11.6, -2.6, F.weiss, { ...OHNE, s: [3.6, 2.4, 3.6] }); o.geo('matt', tupfer(b), 0, h + 9.6, d / 2 + 0.4, F.weiss, { ...OHNE, s: [2.6, 2.6, 2.6] });
}

/** Start und Ziel: zwei riesige Zuckerstangen neigen sich zueinander, dazwischen ein Keksschild mit Schachbrett. */
export function startportal(b: Bau, track: Track, s: number): void {
  const a = lage(track, s), P = (l: number, h: number, v = 0) => a.p.clone().addScaledVector(a.r, l).addScaledVector(a.t, v).add(V(0, h, 0)), o = b.at('Startportal', a.p.x, 0, a.p.z, a.ry - Math.PI / 2);
  for (const q of [-1, 1]) { stange(b, 'Startportal', [P(q * 14, GRUND), P(q * 14, 15), P(q * 13, 22), P(q * 8.6, 26), P(q * 4, 24.4), P(q * 3, 21.5)], 1.7, q < 0 ? F.rot : F.pink); o.geo('stoff', b.cache('gross', () => dreh(weich([[4.4, 0], [4.5, 1], [3.7, 3.4], [2, 4.6], [0.001, 4.8]], seg(b, 1, 2, 4)), seg(b, 10, 18, 30))), q * 14, GRUND, 0, q < 0 ? F.gelb : F.tuerkis, { ao: false, s: 0.55 }); }
  o.box('matt', 22, 6.4, 1.6, 0.8, 0, 16.6, 0, F.keks); for (const q of [-1, 1]) { const v = o.at(0, 16.6, 0, q < 0 ? Math.PI : 0); v.box('lack', 20.4, 4.8, 0.5, 0.25, 0, 0, 0.8, F.weiss, OHNE); for (let i = 0; i < 12; i++) for (let j = 0; j < 3; j++) if ((i + j) % 2) v.box('lack', 1.6, 1.45, 0.4, 0.15, (i - 5.5) * 1.66, (j - 1) * 1.5, 1.05, F.lakritz, { ...OHNE, kante: 0 }); for (let i = 0; i < 12; i++) for (const y of [-2.8, 2.8]) v.kugel('plastik', 0.5, (i - 5.5) * 1.8, y, 0.8, BUNT[i % 7], { ...OHNE, seg: seg(b, 6, 6, 8) }); }
  for (const q of [-1, 1]) balken(b, 'Startportal', P(q * 9, 20), P(q * 9, 25), 0.2);
  o.geo('matt', tupfer(b), 0, 19.6, 0, F.weiss, { ...OHNE, s: [7, 5, 4] }); kirsche(o.at(0, 0, 0), 2, 23.2);
}

/** Platz für die Siegerehrung: großer Keks mit Schokostücken, dahinter ein Herz aus zwei Zuckerstangen. Gibt die Höhe der Fläche zurück. */
export function podiumsplatz(b: Bau): number {
  const { x, z } = PODIUM, h = 1.1, o = b.at('Podiumskeks', x, GRUND, z), n = seg(b, 24, 40, 64), r = zufall(5), chip = b.cache('chip', () => new THREE.SphereGeometry(1, seg(b, 6, 8, 10), seg(b, 4, 4, 5)));
  o.geo('matt', wirbel(([[0.001, h], [12, h], [13.4, h - 0.25], [14, 0.4], [13.6, -0.4]] as [number, number][]).reverse(), n, { lappen: 18, tiefe: 0.03, drall: 0 }), 0, 0, 0, F.keks, { ...OHNE });
  for (let k = 0; k < 34; k++) { const a = k * 2.399963, d = 12 * Math.sqrt((k + 1.5) / 35); o.geo('buch', chip, Math.cos(a) * d, h - 0.14, Math.sin(a) * d, k % 5 ? F.schoko : F.pink, { ...OHNE, s: [0.5 + r() * 0.5, 0.2, 0.5 + r() * 0.4], ry: r() * 6 }); }
  for (const q of [-1, 1]) { const P = (X: number, Y: number) => V(x + q * X, GRUND + Y, z - 8.5); stange(b, 'Podiumsherz', [P(0.4, 0.4), P(7, 7), P(9.8, 12.4), P(8, 16.8), P(4, 17.4), P(0.9, 14)], 0.85, q < 0 ? F.rot : F.pink); }
  return GRUND + h;
}

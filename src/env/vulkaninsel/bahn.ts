import * as THREE from 'three';
import type { Track } from '../../../shared/track/track.ts';
import type { TrackLook } from '../../render/trackmesh.ts';
import { weich } from '../comic/formen.ts';
import { dreh, geo, platte, type Bau, type Mat } from '../kit.ts';
import { balken, lage, rund } from '../zuckerland/bahn.ts';
import { BRUECKE, F, GRUND, KNOCHEN, MEER, RIESE } from './masse.ts';
import { FERN, v3, type Stoffe } from './stoffe.ts';

/** Basaltfahrbahn mit Bambusplanken und alles, was der Bahn folgt: Hängebrücke, Dinosaurierskelett, Riesenwurzeln. */
const ID = new THREE.Matrix4(), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), OHNE = { fest: false, ao: false } as const;
const seg = (b: Bau, a: number, c: number, e: number) => [a, c, e][b.s];

export function bahnLook(st: Stoffe, fein: number, grob: boolean, floorAt: TrackLook['floorAt']): TrackLook {
  const { s } = st;
  // Sechseckige Basaltplatten; die Spurmitten sind glatter und etwas heller, damit die Spuren klar bleiben
  const belag = (a: number, h: number, fuge: number) => s({ rand: 0.06, muster: /* glsl */ `${FERN} float x = U.x * 14.0 - 7.0, l = abs( fract( ( x + 7.0 ) / 3.5 ) - 0.5 ), nah = 1.0 - smoothstep( 45.0, 130.0, cE ); vec2 k = vSechseck( vec2( x, U.y * 36.0 ) * 0.62 );
f = mix( ${v3(a)}, ${v3(h)}, 0.3 + 0.35 * smoothstep( 0.44, 0.14, l ) + ( k.y - 0.5 ) * 0.5 * nah ); f = mix( f, ${v3(fuge)}, ( 1.0 - smoothstep( 0.05, 0.1 + cE * 0.002, k.x ) ) * nah * 0.55 );` });
  const planke = s({ glanz: 0.6, muster: `${FERN} float q = fract( U.y / 4.5 + 0.5 ), w = 0.012 + cE * 0.0003; f = mix( ${v3(0xe8c93f)}, ${v3(0xfff0a0)}, smoothstep( 0.6, 1.02, N.y * 0.5 + fract( P.y ) * 0.4 + 0.35 ) * 0.5 ); f = mix( f, ${v3(0x9a5a1e)}, 1.0 - smoothstep( 0.022, 0.022 + w, min( q, 1.0 - q ) ) ); f = mix( f, ${v3(F.rot)}, ( 1.0 - smoothstep( 0.1, 0.1 + w, abs( q - 0.5 ) ) ) );` });
  const stamm = s({ glanz: 0.2, muster: `${FERN} float q = fract( P.y * 0.3 ), w = 0.04 + cE * 0.0005; f = mix( ${v3(F.holz)}, ${v3(F.holzHell)}, cRausch( vec2( atan( O.z, O.x ) * 4.0, P.y * 0.3 ) ) ); float n = fract( P.y / 7.0 ); f = mix( f, ${v3(F.seil)} * ( 0.75 + 0.4 * vStreifen( P.y * 2.2, 0.6, cE * 0.006 ) ), 1.0 - smoothstep( 0.14, 0.14 + w * 0.2, n ) ); f = mix( f, ${v3(0x2f8f6a)}, 1.0 - smoothstep( ${(MEER + 0.6).toFixed(1)}, ${(MEER + 1.4).toFixed(1)}, P.y ) );` });
  return {
    surface: belag(0x23213a, 0x413e63, 0x100e20), loop: belag(0x0d3a4a, 0x1b6470, 0x06202c),
    side: s({ glanz: 0.15, muster: `${FERN} float i = floor( U.y * 0.5 ); f = mix( ${v3(F.holzDunkel)}, ${v3(F.holz)}, cZufall( vec2( i, 2.0 ) ) ); f *= 1.0 - 0.5 * ( 1.0 - smoothstep( 0.03, 0.06 + cE * 0.001, abs( fract( U.y * 0.5 + 0.5 ) - 0.5 ) ) ) * smoothstep( 200.0, 60.0, cE );` }),
    rail: s({ farbe: 0x8ff5e2, glanz: 0.9, rand: 0.2, leucht: 0.06 }), line: s({ farbe: 0xfff6dd, rand: 0, leucht: 0.14 }), curbA: s({ farbe: 0x0fb9b4, glanz: 0.3, leucht: 0.08 }),
    support: stamm, accent: s({ farbe: 0x13a7a0, glanz: 0.5 }), guard: planke, post: s({ farbe: F.holz, glanz: 0.2 }), thickness: 0.45, detail: fein, section: grob ? 36 : 18, supports: true, floorAt,
  };
}

/** Schlauch, dessen Dicke sich entlang der Linie ändert (`t` 0…1). uv.x = Meter längs, uv.y = einmal rundherum. */
export function rohr(pts: THREE.Vector3[], r: (t: number) => number, n: number, rad: number): THREE.BufferGeometry {
  const k = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), g = new THREE.TubeGeometry(k, n, 1, rad), p = g.attributes.position, m = g.attributes.normal, uv = g.attributes.uv, L = k.getLength();
  for (let i = 0; i < p.count; i++) { const t = uv.getX(i), f = r(t) - 1; p.setXYZ(i, p.getX(i) + m.getX(i) * f, p.getY(i) + m.getY(i) * f, p.getZ(i) + m.getZ(i) * f); uv.setX(i, t * L); } return g;
}
/** `rohr` in den Bau legen und in Stücken für Abpraller und Freiraum anmelden. */
export function legen(b: Bau, name: string, mat: Mat, pts: THREE.Vector3[], r: (t: number) => number, farbe: number, o: { n?: number; rad?: number; stuecke?: number } = {}): void {
  b.add(name, mat, rohr(pts, r, o.n ?? seg(b, 6, 12, 22), o.rad ?? seg(b, 5, 8, 12)), ID, farbe, OHNE); const k = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), m = o.stuecke ?? 6;
  for (let i = 0; i < m; i++) balken(b, name, k.getPointAt(i / m), k.getPointAt((i + 1) / m), r((i + 0.5) / m));
}

// ---------- Hängebrücke ----------
export function haengebruecke(b: Bau, hoehe: (x: number, z: number) => number): void {
  const { x, y, tuerme, z0, z1 } = BRUECKE, a = 11.4, oben = y + 21, H = (z: number, p: number, q: number, hp: number, hq: number) => { const t = (z - p) / (q - p); return hp + (hq - hp) * t - 4 * (t * (1 - t)) * (p - q > 60 ? 16.5 : 3); };
  tuerme.forEach((z, i) => {
    for (const q of [-1, 1]) { const X = x + q * a, fuss = hoehe(X + q * 4, z) - 1.5, r = 1.5;
      // Bündel aus drei Stämmen, unten gespreizt, mit Seilringen
      for (const [dx, dz] of [[0, 0.9], [-0.9, -0.6], [0.9, -0.6]]) legen(b, 'Brückenturm', 'wand', [V(X + q * 4 + dx * 2, fuss, z + dz * 2), V(X + q * 1.6 + dx * 1.3, y - 8, z + dz * 1.3), V(X + dx, y + 4, z + dz), V(X + dx, oben + 2 + dz, z + dz)], t => r * (1 - 0.25 * t), F.bambus, { n: seg(b, 3, 8, 14), rad: seg(b, 5, 7, 10), stuecke: 3 });
      for (const h of [4, 12, 19.5]) b.at('Seilring', X, y + h, z).geo('wand', b.cache('seilring', () => new THREE.TorusGeometry(2.2, 0.55, seg(b, 4, 6, 8), seg(b, 8, 14, 20))), 0, 0, 0, F.seil, { ...OHNE, rx: Math.PI / 2 });
      b.at('Turmspitze', X, oben + 2, z).geo('lack', b.cache('spitze', () => dreh(weich([[2.6, 0], [2.7, 0.8], [1.5, 2.4], [0.9, 4.4], [0.001, 6]], seg(b, 1, 2, 3)), seg(b, 7, 12, 18))), 0, 0, 0, [F.tuerkis, F.koralle, F.gelb, F.lila][i], OHNE);
    }
    const o = b.at('Querbalken', x, 0, z); o.box('holz', 27, 2.2, 2.6, 0.5, 0, y - 3, 0, F.holz, { ao: false }); o.box('holz', 27, 2.2, 2.4, 0.5, 0, oben - 2.4, 0, F.holz, { ao: false });
    // Holzmaske in der Mitte des oberen Balkens, zu beiden Seiten
    for (const q of [0, Math.PI]) { const m = o.at(0, oben - 2.6, 0, q); m.box('lack', 6.4, 7, 1.2, 0.6, 0, 0, 1.6, [F.koralle, F.tuerkis, F.gelb, F.koralle][i], OHNE); m.box('lack', 5.2, 1.2, 1, 0.35, 0, 1.9, 2.3, F.creme, OHNE); m.box('lack', 1.2, 2.6, 1.3, 0.4, 0, 0.1, 2.5, F.creme, OHNE); m.box('lack', 4.2, 1.5, 0.8, 0.35, 0, -2.2, 2.2, 0x3a1f35, OHNE); for (let k = -1; k <= 1; k++) m.box('lack', 0.8, 0.8, 0.5, 0.15, k * 1.2, -1.9, 2.6, F.creme, OHNE); for (const e of [-1, 1]) m.kugel('leucht', 0.62, e * 1.55, 0.7, 2.2, 0x6ffff0, OHNE); }
  });
  // Tragseile in Bögen, dazu senkrechte Seile und ein Handlauf
  const P = [z0, ...tuerme, z1], hs = P.map((_, i) => (i && i < P.length - 1 ? oben : y + 1));
  const alle = seg(b, 14, 7, 4.5); for (const q of [-1, 1]) {
    const X = x + q * (a - 0.4); for (let i = 0; i < P.length - 1; i++) {
      const n = seg(b, 7, 14, 26), pts = Array.from({ length: n + 1 }, (_, k) => { const z = P[i] + (P[i + 1] - P[i]) * k / n; return V(X, H(z, P[i], P[i + 1], hs[i], hs[i + 1]), z); });
      b.add('Tragseil', 'matt', rohr(pts, () => 0.42, n, seg(b, 4, 6, 8)), ID, F.seil, OHNE);
      for (let z = P[i] - alle; z > P[i + 1] + 2; z -= alle) { const h = H(z, P[i], P[i + 1], hs[i], hs[i + 1]) - y + 1.2; if (h > 1.5) b.at('Hängeseil', X, y - 1.2 + h / 2, z).stab('matt', 0.14, h, 0, 0, 0, F.seil, { ...OHNE, seg: seg(b, 3, 4, 6), schatten: b.s > 1 }); }
    }
    b.add('Bodenseil', 'matt', rohr([V(X, y - 1.2, z0), V(X, y - 1.2, z1)], () => 0.32, 1, seg(b, 4, 5, 8)), ID, F.seil, OHNE);
  }
  // Querbohlen schauen unter der Fahrbahn hervor, leicht unregelmäßig
  const je = seg(b, 9, 4.5, 2.6); for (let z = z0 - 4, i = 0; z > z1 + 4; z -= je, i++) b.at('Bohle', x + Math.sin(i * 7) * 0.35, y - 1.05, z, Math.sin(i * 3.7) * 0.05).box('holz', 22.6, 0.5, Math.min(1.9, je * 0.7), 0.12, 0, 0, 0, i % 3 ? F.holz : F.holzHell, OHNE);
}

// ---------- Skelett ----------
export function skelett(b: Bau): void {
  const { x0, x1, y, r } = KNOCHEN, K = F.knochen, oben = y + r + 1.2, n = 9;
  const wirbel = b.cache('wirbel', () => dreh(weich([[0.001, -1.5], [1.7, -1.5], [1.35, -0.6], [1.2, 0], [1.35, 0.6], [1.7, 1.5], [0.001, 1.5]], seg(b, 1, 2, 3)), seg(b, 7, 10, 16)).rotateZ(Math.PI / 2)), dorn = b.cache('dorn', () => dreh(weich([[0.9, 0], [0.75, 1.6], [0.5, 3], [0.62, 3.6], [0.001, 4]], seg(b, 1, 2, 2)), seg(b, 5, 7, 10)).scale(1, 1, 0.45));
  const glied = (p: THREE.Vector3, t: THREE.Vector3, s: number) => { const o = b.at('Wirbel', p.x, p.y, p.z, Math.atan2(-t.z, t.x), 0, Math.asin(Math.max(-1, Math.min(1, t.y)))); o.geo('stoff', wirbel, 0, 0, 0, K, { ...OHNE, s }); o.geo('stoff', dorn, -0.3 * s, 0.9 * s, 0, K, { ...OHNE, s, rz: 0.25 }); if (s > 0.6) for (const q of [-1, 1]) o.geo('stoff', dorn, 0, 0.2 * s, q * 0.9 * s, K, { ...OHNE, s: s * 0.5, rx: q * 1.5 }); };
  // Wirbelsäule: Schwanz im Sand, über den Rippen entlang, Hals hinauf zum Schädel
  const linie = new THREE.CatmullRomCurve3([V(262, -0.2, 58), V(284, 1.4, 50), V(304, 5.5, 38), V(322, 13, 21), V(338, 21, 6), V(352, oben, 0), V(380, oben + 1.6, 0), V(406, oben, 0), V(418, oben + 0.6, 0), V(427, oben + 4, 0)]), L = linie.getLength();
  for (let d = 0; d < L; ) { const t = d / L, s = 0.5 + 0.95 * Math.min(1, t * 1.9); glied(linie.getPointAt(t), linie.getTangentAt(t), s); d += 3.35 * s * (b.s ? 1 : 1.35); }
  for (let i = 0; i < 8; i++) balken(b, 'Wirbel', linie.getPointAt(i / 8), linie.getPointAt((i + 1) / 8), 1.8);
  // Rippen: oben dick, außen herum, unten spitz im Sand
  for (let i = 0; i < n; i++) { const x = x0 + 5 + (x1 - x0 - 10) * i / (n - 1), R = r + 1.6 * Math.sin((i + 0.5) / n * Math.PI), neig = 2.5 - i * 0.2;
    for (const q of [-1, 1]) { const pts = [0, 0.18, 0.36, 0.54, 0.72, 0.86, 1].map(t => { const w = Math.PI / 2 - t * (Math.PI / 2 + 0.62); return V(x - neig * t * t * 1.6, y + Math.sin(w) * (R + 0.6) * (t < 0.1 ? 1.02 : 1), q * Math.cos(w) * R * (1 + 0.04 * Math.sin(t * 3))); }); legen(b, 'Rippe', 'stoff', pts, t => 1.25 * (1 - 0.1 * Math.sin(t * 9)) * (1 - 0.62 * t * t), K, { n: seg(b, 9, 14, 20), rad: seg(b, 5, 7, 9), stuecke: 8 }); } }
  // Becken, Beine und Arme
  const bein = (x: number, z: number, p: [number, number, number][], d: number) => { for (const q of [-1, 1]) for (let k = 0; k < p.length - 1; k++) { const a = V(x + p[k][0], p[k][1], q * (z + p[k][2])), c = V(x + p[k + 1][0], p[k + 1][1], q * (z + p[k + 1][2])); legen(b, 'Beinknochen', 'stoff', [a, a.clone().lerp(c, 0.5).add(V(0.5, 0, q * 0.6)), c], t => d * (0.62 + 0.55 * Math.abs(2 * t - 1) ** 2.5) * (1 - k * 0.14), K, { n: seg(b, 5, 9, 14), stuecke: 2 }); for (const e of [a, c]) b.at('Gelenk', e.x, e.y, e.z).kugel('stoff', d * 1.22 * (1 - k * 0.14), 0, 0, 0, K, { ...OHNE, seg: seg(b, 7, 12, 18) }); } };
  bein(350, 17.5, [[0, 18, 0], [10, 9.5, 5], [1, 1.5, 7], [8, 0, 8.5]], 1.9); bein(410, 18.4, [[0, 14, 0], [-5, 7.5, 3.5], [2, 1.6, 5]], 1.15);
  // Schädel: Man fährt zwischen den Kiefern hinaus
  const sh = new THREE.Shape(), prof = [[0, 6], [1.5, 12.5], [7, 16.6], [14, 16.4], [20, 13.4], [27, 12], [32.5, 8.5], [34, 3.5], [32, 0.6], [25, 1.6], [17, 0.4], [10, 1.6], [6, -0.6], [2.5, 0.5]].map(a => new THREE.Vector2(a[0], a[1])); sh.moveTo(prof[0].x, prof[0].y); sh.splineThru([...prof.slice(1), prof[0]]);
  for (const [cx, cy, rx, ry, ro] of [[11.5, 10.6, 3, 3.4, 0.3], [19.6, 7.2, 3.4, 2.4, -0.4], [29, 7.4, 1.8, 1.3, -0.5], [4.8, 7.6, 1.6, 3, 0.2]]) { const h = new THREE.Path(); h.absellipse(cx, cy, rx, ry, 0, Math.PI * 2, true, ro); sh.holes.push(h); }
  const X = 422, Y = 14.6, wange = platte(sh, 2.4, 0.8, seg(b, 2, 4, 7), seg(b, 1, 2, 3)); for (const q of [-1, 1]) b.at('Schädel', X, Y, q * 9.6, 0, q * -0.2).geo('stoff', wange, 0, 0, 0, K, OHNE); balken(b, 'Schädel', V(X + 2, Y + 8, 0), V(X + 32, Y + 5, 0), 5);
  // Dach: Wölbung von Wange zu Wange
  const top = (u: number): [number, number] => { const k = [[0, 6.4], [2, 12.6], [7, 16.4], [14, 16.2], [20, 13.2], [27, 11.8], [32.3, 8.4], [33.6, 4]], t = u * (k.length - 1), i = Math.min(k.length - 2, Math.floor(t)), f = t - i; return [k[i][0] + (k[i + 1][0] - k[i][0]) * f, k[i][1] + (k[i + 1][1] - k[i][1]) * f]; }, m = seg(b, 7, 14, 21), w = seg(b, 4, 8, 12), pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (const unten of [0, 1]) for (let i = 0; i <= m; i++) for (let k = 0; k <= w; k++) { const [px, py] = top(i / m), q = k / w * 2 - 1, breit = 9.9 - py * 0.2; pos.push(X + px, Y + py + 1.9 * Math.cos(q * Math.PI / 2) * (unten ? 0.5 : 1) - unten * 1.2 + 0.5 * Math.cos(q * 9) * (1 - unten), q * breit); uv.push(px, k); if (i < m && k < w) { const a = unten * (m + 1) * (w + 1) + i * (w + 1) + k, c = a + w + 1; if (unten) idx.push(a, c, a + 1, a + 1, c, c + 1); else idx.push(a, a + 1, c, a + 1, c + 1, c); } }
  b.add('Schädeldach', 'stoff', geo(pos, null, uv, idx), ID, K, OHNE);
  const zahn = b.cache('zahn', () => new THREE.ConeGeometry(0.85, 3.4, seg(b, 5, 7, 12), 1).rotateX(Math.PI)); for (const q of [-1, 1]) for (let i = 0; i < 9; i++) { const l = i % 2 ? 0.85 : 1.05; b.at('Zahn', X + 9.5 + i * 2.7, Y - 0.1, q * 9.9, 0, 0, -0.12).geo('stoff', zahn, 0, 0, 0, 0xffffff, { ...OHNE, s: l }); }
  for (const q of [-1, 1]) { legen(b, 'Unterkiefer', 'stoff', [V(X + 2, 7, q * 13.6), V(X + 5, 2.6, q * 14.2), V(X + 14, 1.2, q * 14.4), V(X + 26, 1, q * 13.8), V(X + 35, 2.2, q * 13.2)], t => 1.7 - 0.6 * t, K, { stuecke: 4 }); for (let i = 0; i < 8; i++) b.at('Zahn', X + 12 + i * 2.8, 3.1, q * 14.1).geo('stoff', zahn, 0, 0, 0, 0xffffff, { ...OHNE, rx: Math.PI, s: i % 2 ? 0.75 : 0.95 }); }
}

/** Urwaldriese neben den Bodenwellen: Brettwurzeln, zwei Wurzeln wölben sich über die Bahn. Die Krone kommt aus leben.ts. */
export function urwaldriese(b: Bau, hoehe: (x: number, z: number) => number): void {
  const { x, z } = RIESE, g = hoehe(x, z), H = 50, st = dreh(weich([[13, -1], [8, 3], [5.4, 11], [4.6, 24], [4.8, 38], [6.4, H]], seg(b, 2, 3, 5)), seg(b, 10, 18, 30)), p = st.attributes.position, uv = st.attributes.uv; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), y = p.getY(i), f = 1 + (0.24 * Math.abs(Math.cos(a * 3)) - 0.1) * Math.max(0.25, 1 - y / 18); p.setXYZ(i, p.getX(i) * f, y, p.getZ(i) * f); uv.setXY(i, y, Math.round(Math.abs(a) / Math.PI * 9 * 4) / 4); } st.computeVertexNormals();
  b.at('Urwaldriese', x, g, z).geo('holz', st, 0, 0, 0, F.holz, OHNE); rund(b, 'Urwaldriese', x, z, 7, g - 1, g + H);
  for (const [dz, e, h, d] of [[-22, 484, 18.5, 2.5], [14, 486, 19.5, 2.1]] as const) legen(b, 'Wurzelbogen', 'holz', [V(x - 2, g + 12, z + dz * 0.25), V(x - 13, h + 1.5, z + dz * 0.8), V(507, h + 1.6, z + dz), V(e + 6, h - 6, z + dz * 1.06), V(e, GRUND - 2, z + dz * 1.1)], t => d * (1.25 - 0.5 * t), F.holz, { n: seg(b, 9, 18, 30), rad: seg(b, 6, 9, 14), stuecke: 10 });
  for (let i = 0; i < seg(b, 5, 9, 11); i++) { const a = i * 2.4 + 0.3, R = 15 + i % 3 * 5, c = V(x + Math.cos(a) * R, 0, z + Math.sin(a) * R); if (c.x < 521) continue; legen(b, 'Wurzel', 'holz', [V(x + Math.cos(a) * 5, g + 6, z + Math.sin(a) * 5), V(x + Math.cos(a) * R * 0.6, g + 2.4, z + Math.sin(a) * R * 0.6), V(c.x, hoehe(c.x, c.z) - 1.5, c.z)], t => 1.9 - 1.2 * t, F.holz, { n: seg(b, 3, 6, 10), rad: seg(b, 5, 7, 9), stuecke: 2 }); }
}
export { lage };

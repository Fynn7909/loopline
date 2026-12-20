import * as THREE from 'three';
import type { Track } from '../../../shared/track/track.ts';
import { fuege, kugelhaufen, weich, wirbel, wolke, wolkeGlatt } from '../comic/formen.ts';
import { genauSehen, instanzen, nahFern, saeen, type Platz } from '../comic/streuer.ts';
import { dreh, T, zufall, type Bau } from '../kit.ts';
import { lage, punkt, rund } from './bahn.ts';
import type { Gelaende } from './gelaende.ts';
import { BECHER, BOGEN, BUNT, F, GRUND, PODIUM, SCHOKO, TORTE } from './masse.ts';
import type { Stoffe } from './stoffe.ts';

/** Alles, was es oft gibt und sich bewegt: Lollis, Gummibärchen, Puddinge, Wolken, Eis, Streusel, Baiserberge. Je Sorte ein Netz. */
const WIND = 'transformed.x += sin( uZeit * 1.1 + cI.x * 0.07 ) * transformed.y * transformed.y * 0.0022; transformed.z += cos( uZeit * 0.9 + cI.z * 0.09 ) * transformed.y * transformed.y * 0.0016;';
const PASTELL = [0xffb3d4, 0xfff0b0, 0xaef0d0, 0xd9bcff, 0xffd0a8];

export function leben(b: Bau, track: Track, g: Gelaende, st: Stoffe, flammen: THREE.Matrix4[]): THREE.Object3D[] {
  const s = b.s, k3 = (a: number, c: number, e: number) => [a, c, e][s], out: THREE.Object3D[] = [], { frei } = g, boden = (x: number, z: number) => g.hoehe(x, z), rnd = zufall(77);
  const weg = (x: number, z: number, r: number) => Math.hypot(x - TORTE.x, z - TORTE.z) > 44 + r && Math.hypot(x - BECHER.x, z - BECHER.z) > 36 + r && Math.hypot(x - PODIUM.x, z - PODIUM.z) > 26 + r && !(Math.abs(x - PODIUM.x) < 34 + r && z < PODIUM.z && z > PODIUM.z - 50) && g.ufer(x, z) < 0.15 && !(x > SCHOKO.fall.x - 95 && x < SCHOKO.fall.x + 95 && z < SCHOKO.fall.z + 22);
  const dorf = (x: number, z: number) => x > -75 && x < 112 && Math.abs(z) < 70, inst = (n: string, geo: THREE.BufferGeometry, m: THREE.Material, l: Platz[], o: Parameters<typeof instanzen>[5] = {}) => { if (l.length) out.push(genauSehen(instanzen(b, n, geo, m, l, { boden, ...o }))); else geo.dispose(); };
  // Große und nahe Teile bekommen eine runde Form, der Rest eine sparsame. Auf niedrig bleibt es bei einer.
  const zwei = (n: string, form: (nah: boolean) => THREE.BufferGeometry, m: THREE.Material, l: Platz[], radius: number, grenze: number, o: Parameters<typeof instanzen>[5] = {}) => { const [nah, fern] = s ? nahFern(l, frei, radius, grenze) : [[], l]; if (nah.length) inst(n, form(true), m, nah, o); inst(n, form(false), m, fern, o); };

  // ---------- Lollis: Scheibe mit Spirale, Kugel mit Wirbelstreifen. Stiel 10 hoch, Kopf bei y = 12 ----------
  const stiel = (nah: boolean) => new THREE.CylinderGeometry(0.3, 0.34, 10, nah ? 10 : k3(5, 5, 6), 1, true).translate(0, 5, 0);
  const scheibe = (nah: boolean) => fuege([{ g: stiel(nah) }, { g: dreh([[0.001, -0.85], [3.7, -0.85], [4.4, 0], [3.7, 0.85], [0.001, 0.85]], nah ? k3(0, 28, 48) : k3(12, 14, 20), 0.7, nah ? [0, 0.3, 0.7, 1] : [0, 1]).rotateX(Math.PI / 2).translate(0, 12.4, 0) }]);
  const ball = (nah: boolean) => fuege([{ g: stiel(nah) }, { g: new THREE.SphereGeometry(3.5, nah ? k3(0, 20, 28) : k3(8, 11, 14), nah ? k3(0, 13, 18) : k3(5, 7, 9)).translate(0, 12.2, 0) }]);
  const stielMuster = `float cE = length( P - cameraPosition ); if ( O.y < 8.8 || length( O.xz ) < 0.4 && O.y < 10.1 ) f = mix( ${'vec3( 1.0, 0.97, 0.94 )'}, vec3( 1.0, 0.75, 0.84 ), zStreifen( O.y * 0.35 + atan( O.z, O.x ) / 6.28318, 0.5, cE * 0.002 ) ); else`;
  const mS = st.s({ bunt: true, glanz: 0.95, rand: 0.6, bewegung: WIND, muster: `${stielMuster} { vec2 q = O.xy - vec2( 0.0, 12.4 ); float r = length( q ); f = mix( f, vec3( 1.0, 0.97, 0.94 ), zStreifen( atan( q.y, q.x ) / 6.28318 + r * 0.42, 0.46, cE * 0.0011 ) * step( r, 4.1 ) ); }` });
  const mB = st.s({ bunt: true, glanz: 0.95, rand: 0.6, bewegung: WIND, muster: `${stielMuster} f = mix( f, vec3( 1.0, 0.97, 0.94 ), zStreifen( atan( O.z, O.x ) / 6.28318 * 4.0 + O.y * 0.16, 0.42, cE * 0.0014 ) );` });
  const wald = (x: number, z: number) => (!weg(x, z, 8) || dorf(x, z) || (x > 408 && z < -60 && z > -165) ? 0 : x > 180 && x < 480 && z > -70 && z < 130 ? 1 : x < -60 && z > 60 && z < 320 ? 0.3 : 0.14);
  const lolli = (zahl: number, saat: number, gr: [number, number]) => saeen(track, frei, { zahl, saat, abstand: 19, bis: 118, luft: 13, gebiet: wald, groesse: gr, farben: [...BUNT] }).map(p => ({ ...p, ry: -Math.PI / 2 + (rnd() - 0.5) * 1.5 }));
  // Die Großen rahmen den Looping
  const riesen: Platz[] = [{ x: 334, z: 32, s: 3.5, farbe: F.pink, ry: -1.35 }, { x: 330, z: -58, s: 3.1, farbe: F.tuerkis, ry: -1.75 }, { x: 268, z: 34, s: 2.2, farbe: F.gelb, ry: -1.2 }, { x: 318, z: -78, s: 2.3, farbe: F.lila, ry: -1.9 }, { x: 396, z: 10, s: 3, farbe: F.orange, ry: -1.5 }];
  zwei('Lolli', scheibe, mS, [...riesen, ...lolli(k3(22, 44, 68), 5, [1, 2.1])], 4.4, 0.25); zwei('Kugellolli', ball, mB, lolli(k3(14, 30, 46), 12, [0.9, 1.9]), 3.5, 0.2);

  // ---------- Gummibärchen: Tribünen am Start, dazu Gruppen im Westen ----------
  const baer = (nah: boolean) => {
    const ku = (r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, farbe = 0xffffff) => ({ seg: r < 0.3 ? 5 : r > 1 ? (nah ? k3(0, 10, 14) : k3(5, 6, 8)) : nah ? k3(0, 6, 8) : k3(4, 4, 5), farbe, m: T(x, y, z, 0, 0, 0, [r * sx, r * sy, r * sz]) });
    return kugelhaufen([ku(1.5, 0, 1.9, 0, 1, 1.25, 0.85), ku(1.18, 0, 4.2, 0.05, 1, 0.95, 0.92), ...[-1, 1].flatMap(q => [ku(0.5, q * 0.86, 5.05, 0, 1, 1, 0.7), ku(0.62, q * 1.15, 2.9, 0.75, 0.8, 0.8, 1.3), ku(0.75, q * 0.95, 0.65, 0.75, 0.9, 0.85, 1.35), ...(s ? [ku(0.17, q * 0.42, 4.5, 1.02, 1, 1.2, 0.6, 0x553344)] : [])]), ...(s ? [ku(0.5, 0, 3.95, 1, 1.1, 0.8, 0.7), ku(0.17, 0, 4.15, 1.36, 1.2, 0.8, 0.6, 0x553344)] : [])]);
  };
  const mG = st.s({ bunt: true, glanz: 1, gummi: 1, rand: 0.8, bewegung: 'float h = abs( sin( uZeit * 3.4 + cI.x * 1.9 + cI.z * 1.3 ) ); transformed.y = transformed.y * ( 0.9 + 0.14 * h ) + h * h * 1.1; transformed.x *= 1.06 - 0.1 * h;' });
  const G = [0xff2a3c, 0xff8a1e, 0xffd21f, 0x35c94e, 0xff4f9c, 0x2fb4ff], baeren: Platz[] = [];
  for (const [s0, n, q] of [[18, 13, 1], [70, 11, -1], [196, 12, 1]] as const) for (let r = 0; r < 3; r++) for (let i = 0; i < n; i++) { if (s < 2 && (i + r) % (3 - s)) continue; const a = punkt(track, s0 + (i + (r % 2) * 0.5) * 3.6, q * (17.5 + r * 4.4), 0); baeren.push({ x: a.x, z: a.z, y: GRUND + 1.6 + r * 2.5, ry: q > 0 ? Math.PI : 0, s: 0.72, farbe: G[Math.floor(rnd() * 6)] }); }
  for (const p of saeen(track, frei, { zahl: k3(8, 18, 28), saat: 31, abstand: 20, bis: 60, luft: 12, gebiet: (x, z) => weg(x, z, 6) && !dorf(x, z) && (x < -60 || z > 270), groesse: [1.3, 3.4], farben: G })) { const d = 4; let wi = 0, best = 1e9; for (let a = 0; a < 16; a++) { const w = a / 8 * Math.PI, e = frei(p.x + Math.sin(w) * d, p.z + Math.cos(w) * d); if (e < best) { best = e; wi = w; } } baeren.push({ ...p, ry: wi }); }
  for (let i = 0; i < 10; i++) { const q = i % 2 ? 1 : -1, r = Math.floor(i / 2); baeren.push({ x: PODIUM.x + q * (14.5 + r * 3.2), z: PODIUM.z - 2 - r * 2.4 + (q > 0 ? -6 : 0), ry: -q * 0.5, s: 0.95 + r * 0.16, farbe: G[(i * 5) % 6] }); }
  zwei('Gummibär', baer, mG, baeren, 2.5, 0.12);

  // ---------- Puddinge wackeln neben den Bodenwellen ----------
  const pudding = dreh(weich([[0.001, 0], [9.6, 0], [10, 0.8], [9.5, 2.4], [7.4, 8.6], [6.8, 9.8], [5.4, 10.3], [0.001, 10]], k3(1, 2, 2)), k3(12, 18, 36), 0.1, []);
  const mP = st.s({ bunt: false, glanz: 0.95, gummi: 0.35, rand: 0.8, bewegung: 'float h = transformed.y * 0.1; transformed.xz += vec2( sin( uZeit * 3.2 + cI.z ), cos( uZeit * 2.7 + cI.x ) ) * h * h * 0.75; transformed.y *= 1.0 + 0.03 * sin( uZeit * 3.2 + cI.z * 2.0 );', muster: 'float w = atan( O.z, O.x ), k = 7.4 - 2.1 * pow( 0.5 + 0.5 * sin( w * 7.0 + P.y * 0.1 ), 1.5 ) - sin( w * 3.0 ) * 0.6; f *= 0.97 + 0.06 * step( 0.0, sin( w * 18.0 ) ) * step( O.y, 8.5 ); f = mix( f, vec3( 0.50, 0.15, 0.03 ), smoothstep( k - 0.12, k + 0.12, O.y ) );' });
  const pl: Platz[] = [], pf = [0xffd98a, 0xff9fc4, 0xffc9a0, 0xa9edc8]; for (let i = 0; i < 6; i++) for (const q of [-1, 1]) { if (q < 0 && i === 5) continue; const a = punkt(track, 528 + i * 20, q * (23 + (i % 2) * 5), 0); if (frei(a.x, a.z) < 19) continue; pl.push({ x: a.x, z: a.z, s: 0.95 + ((i * 7 + q) % 3) * 0.22, farbe: pf[(i + (q > 0 ? 1 : 3)) % 4] }); }
  pl.push({ x: 470, z: -40, s: 2, farbe: pf[0] }, { x: 486, z: -108, s: 2.3, farbe: pf[1] }, { x: 398, z: -96, s: 1.3, farbe: pf[3] }); const pz = pl.filter(p => frei(p.x, p.z) > 9.8 + 10 * (p.s as number)); inst('Pudding', pudding, mP, pz, { fest: false }); for (const p of pz) rund(b, 'Pudding', p.x, p.z, 10 * (p.s as number), GRUND, 9 * (p.s as number));

  // ---------- Zuckerwatte: unter und neben der Wolkenstrecke, an den Regenbogenfüßen, hoch am Himmel ----------
  const mW = st.s({ rand: 0.9, gummi: 0.25, bewegung: 'transformed.y += sin( uZeit * 0.5 + cI.x * 0.05 + cI.z * 0.03 ) * 0.04;', muster: 'f *= 0.97 + 0.06 * cRausch( P.xz * 0.35 + P.y * 0.3 );' }), wk: Platz[] = [], wf = [0xffc2dd, 0xffffff, 0xbfeef2, 0xffd9ea, 0xe3d0ff];
  const luecke = (x: number, r: number) => Math.abs(x - 257) < 23 + r;
  for (let x = 186, i = 0; x <= 402; x += k3(22, 17, 13), i++) for (const q of [-1, 0, 1]) { const r = q ? 14 + 8 * rnd() : 13, z = -307 + q * (26 + 8 * rnd()), h = q ? 5 + rnd() * 7 : 2 + rnd() * 2; if (luecke(x, r)) continue; wk.push({ x: x + rnd() * 5, z, y: h, ry: rnd() * 0.8 - 0.4, s: [r, r * (q ? 0.95 : 0.8), r * 0.8], farbe: wf[Math.floor(rnd() * 5)] }); }
  for (let i = 0; i < k3(4, 14, 18); i++) { const a = i / k3(4, 14, 18) * Math.PI * 0.5, q = i % 2 ? 1 : -1; for (const [cx, cz, w0] of [[390, -259, -Math.PI / 2], [183, -259, Math.PI]] as const) { const w = w0 + a, R = 48 + q * 27, r = 11 + rnd() * 6; wk.push({ x: cx + Math.cos(w) * R, z: cz + Math.sin(w) * R, y: 4 + rnd() * 8, ry: -w + Math.PI / 2, s: [r, r * 0.9, r * 0.75], farbe: wf[Math.floor(rnd() * 5)] }); } }
  for (let z = -210; z <= 150; z += 60) for (const q of [-1, 1]) wk.push({ x: BOGEN.x + q * 3, z: z + q * 2, y: GRUND - 0.5, ry: rnd() * 3, s: [8, 6.5, 8], farbe: wf[(z + 600) / 30 % 5] });
  for (const z of [-205, -60, 60]) for (const q of [-1, 1]) wk.push({ x: BOGEN.x + q * 21.6, z, y: BOGEN.y - 8, ry: 0.4 * q, s: [8.5, 7.5, 6], farbe: 0xffffff });
  const hoch: Platz[] = []; for (let i = 0; i < k3(8, 18, 28); i++) { const a = i * 2.399963, R = 150 + 560 * Math.sqrt(i / 34), x = 140 + Math.cos(a) * R, z = 10 + Math.sin(a) * R, r = 24 + rnd() * 34; hoch.push({ x, z, y: 120 + rnd() * 90, ry: rnd() * 6, s: [r * 1.4, r * 0.7, r * 0.8], farbe: wf[i % 5] }); }
  zwei('Wolke', nah => wolkeGlatt(4, k3(5, 6, 6), nah ? k3(0, 12, 18) : k3(5, 7, 10)), mW, wk.filter(p => { const [a, h, t] = p.s as number[], d = frei(p.x, p.z, (p.y ?? 0) + h * 0.6, 14 + h * 0.5); return d > Math.max(a, t) * 1.05 + 10 || (p.y ?? 0) + h * 1.05 < BOGEN.y - 1 && frei(p.x, p.z, 0, 8) > a + 9; }), 0.5, k3(1, 0.6, 0.48));
  inst('Himmelswolke', s ? wolkeGlatt(9, 6, k3(0, 7, 11)) : wolke(9, 4, 0), mW, hoch, { schatten: false, fest: false });

  // ---------- Eis: Softeisberge im See und im Hügelland, umgefallene Eistüten ----------
  const eis = (nah: boolean) => wirbel(weich([[10, -1], [10.6, 1.5], [9, 5.4], [6.8, 9.6], [4.4, 14], [1.6, 18.4], [0.001, 19.8]], k3(1, nah ? 3 : 2, nah ? 4 : 3)), nah ? k3(0, 16, 22) : k3(9, 12, 14), { lappen: 6, tiefe: 0.05, drall: 1, neigung: 0.06, windungen: k3(2.4, 3.6, 3.6), wulst: 0.17 });
  const { see } = SCHOKO, berge: Platz[] = [{ x: see.x - 28, z: see.z - 12, y: SCHOKO.y, s: 1, farbe: 0xffffff }, { x: see.x + 3, z: see.z + 12, y: SCHOKO.y, s: 1.35, farbe: 0xffb3d4, ry: 1 }, { x: see.x + 34, z: see.z - 6, y: SCHOKO.y, s: 0.6, farbe: 0xaef0d0, ry: 2 }, { x: see.x + 8, z: see.z - 24, y: SCHOKO.y, s: 0.85, farbe: 0xfff0b0, ry: 3 }];
  berge.push(...saeen(track, frei, { zahl: k3(8, 18, 27), saat: 8, abstand: 42, luft: 40, gebiet: (x, z) => weg(x, z, 22) && !dorf(x, z), bereich: [-330, -400, 620, 520], groesse: [1.2, 3.4], farben: PASTELL })); zwei('Softeis', eis, st.s({ rand: 0.7, glanz: 0.3 }), berge, 10, 0.4);
  const kugelForm = new THREE.SphereGeometry(4.6, k3(9, 12, 18), k3(5, 7, 9)), kp = kugelForm.attributes.position; for (let i = 0; i < kp.count; i++) { const x = kp.getX(i), y = kp.getY(i), z = kp.getZ(i), a = Math.atan2(z, x), f = y < -1 ? 1.1 + 0.12 * Math.sin(a * 7) + 0.05 * Math.sin(a * 16) : 1; kp.setXYZ(i, x * f, Math.max(y, -2.6), z * f); } kugelForm.computeVertexNormals();
  const tuete = fuege([{ g: kugelForm.translate(0, 2.4, 0) }, { g: new THREE.ConeGeometry(4, 11, k3(12, 16, 24), 1).translate(0, 11, 0), farbe: 0xffffff }]);
  const mT = st.s({ bunt: true, rand: 0.6, muster: 'if ( O.y > 5.55 ) { float w = atan( O.z, O.x ) / 6.28318 * 10.0; vec2 g = abs( fract( vec2( w + O.y * 0.5, w - O.y * 0.5 ) ) - 0.5 ); f = mix( vec3( 0.72, 0.36, 0.1 ), vec3( 0.96, 0.6, 0.22 ), smoothstep( 0.32, 0.38, max( g.x, g.y ) ) ); }' });
  inst('Eistüte', tuete, mT, saeen(track, frei, { zahl: k3(8, 18, 30), saat: 19, abstand: 18, bis: 70, luft: 26, gebiet: (x, z) => weg(x, z, 8) && !dorf(x, z), groesse: [0.9, 1.7], farben: [0xff8fc0, 0xfff0b8, 0x8fecc4, 0xff9a6b, 0xcfa6ff] }).map(p => ({ ...p, rx: 0.16 })));

  // ---------- Kleines am Wegesrand ----------
  const drop = dreh(weich([[2.25, -0.1], [2.3, 0.5], [1.9, 2], [1, 2.9], [0.001, 3.1]], 1), k3(6, 8, 10), 0.1, []), nah = (zahl: number, saat: number, luft: number, gr: [number, number], abstand = 15, bis = 44) => saeen(track, frei, { zahl, saat, abstand, bis, luft, gebiet: (x, z) => weg(x, z, 3), groesse: gr, farben: [...BUNT] });
  inst('Gummidrop', drop, st.s({ glanz: 0.3, gummi: 0.8, rand: 1, muster: 'f = mix( f, vec3( 1.0 ), cPunkte( vec2( atan( O.z, O.x ) * 6.0, O.y * 3.2 ), 0.65, 0.2 ) * 0.6 );' }), nah(k3(26, 70, 130), 23, 7, [0.8, 2]));
  inst('Streusel', new THREE.CapsuleGeometry(0.42, 2.4, k3(1, 1, 1), k3(4, 4, 6)).rotateZ(Math.PI / 2).translate(0, 0.3, 0), st.s({ glanz: 0.8 }), nah(k3(24, 150, 340), 51, 2.6, [0.8, 1.6], 13.5, 34), { fest: false, schatten: s > 0 });
  // Marshmallows als Randsteine auf den unteren Stücken; geben Tempogefühl
  const mm = dreh([[1.1, 0], [1.1, 1.5], [0.001, 1.5]], k3(5, 6, 8), 0.5, s > 1 ? [0, 0.5, 1] : [0, 1]), rs: Platz[] = [];
  for (let m = 0, i = 0; m < track.length; m += k3(24, 12, 8), i++) { const a = lage(track, m); if (a.p.y > 2.4 || a.u.y < 0.96 || track.kind[a.i] !== 0) continue; for (const q of [-1, 1]) { const x = a.p.x + a.r.x * q * 10.9, z = a.p.z + a.r.z * q * 10.9; if (frei(x, z, 0, 9) > 10.7 && g.ufer(x, z) < 0.2) rs.push({ x, z, y: GRUND, farbe: i % 2 ? 0xffffff : 0xff9cc6 }); } } inst('Marshmallow', mm, st.s({ rand: 0.5 }), rs);

  // ---------- Ferne: Baiserberge rundherum, Sahnehauben näher dran ----------
  const baiser = wirbel(weich([[1, -0.1], [1.04, 0.1], [0.9, 0.3], [0.66, 0.54], [0.36, 0.78], [0.1, 0.95], [0.001, 1]], k3(1, 2, 3)), k3(9, 11, 16), { lappen: 10, tiefe: 0.06, drall: 1.2, neigung: 0.08, windungen: k3(2.2, 3.2, 3.2), wulst: 0.18 }), fern: Platz[] = [], zb = k3(26, 34, 40);
  for (let i = 0; i < zb; i++) { const a = i / zb * Math.PI * 2 + rnd() * 0.08, R = 620 + (i % 3) * 130 + rnd() * 60, h = 70 + (i % 3) * 38 + rnd() * 60, r = h * (0.72 + rnd() * 0.3); fern.push({ x: 140 + Math.cos(a) * R, z: 20 + Math.sin(a) * R, y: 4, ry: rnd() * 6, s: [r, h, r], farbe: [0xffffff, 0xffd6e6, 0xfff3d0, 0xffffff][i % 4] }); }
  inst('Baiserberg', baiser, st.s({ rand: 0.5, muster: 'f = mix( f, vec3( 0.86, 0.58, 0.36 ), 0.4 * smoothstep( 0.8, 1.0, O.y ) );' }), fern, { schatten: false, fest: false });

  // Kerzenflammen flackern
  const fl = new THREE.InstancedMesh(dreh(weich([[0.001, 0], [0.55, 0.5], [0.6, 1], [0.25, 2], [0.001, 2.8]], k3(1, 1, 2)), k3(5, 7, 10), 0.1, []), st.s({ rand: 0, leucht: 1.6, bewegung: 'float h = transformed.y; transformed.x += sin( uZeit * 9.0 + cI.x * 3.0 + h ) * h * 0.07; transformed.z += cos( uZeit * 7.0 + cI.z * 2.0 + h ) * h * 0.06; transformed.y *= 1.0 + 0.1 * sin( uZeit * 13.0 + cI.x );', muster: 'f = mix( vec3( 1.0, 0.85, 0.35 ), vec3( 1.0, 0.36, 0.06 ), smoothstep( 0.4, 2.4, O.y ) );' }), flammen.length);
  flammen.forEach((m, i) => fl.setMatrixAt(i, m)); fl.name = 'flammen'; fl.matrixAutoUpdate = false; fl.computeBoundingSphere(); out.push(fl);
  // Schaum, wo der Fall in den Fluss stürzt
  const sch: Platz[] = []; for (let i = 0; i < k3(9, 14, 18); i++) { const t = i / (k3(9, 14, 18) - 1) * 2 - 1; sch.push({ x: SCHOKO.fall.x + t * 15, z: SCHOKO.fall.z + 4 + (1 - t * t) * 4 + rnd() * 2, y: SCHOKO.y - 0.6, ry: rnd() * 3, s: 3.4 + rnd() * 2, farbe: i % 3 ? 0xf6dcbc : 0xfff4e6 }); }
  inst('Schaum', wolke(2, 4, 0), st.s({ rand: 0.7, bewegung: 'transformed.y += abs( sin( uZeit * 3.0 + cI.x * 2.0 ) ) * 0.25; transformed.xz *= 1.0 + 0.08 * sin( uZeit * 4.0 + cI.x * 3.0 );' }), sch, { fest: false, schatten: false });
  return out;
}
/** Waffelstufen unter den Gummibärchen. */
export function tribuenen(b: Bau, track: Track): void { for (const [s0, n, q] of [[18, 13, 1], [70, 11, -1], [196, 12, 1]] as const) { const l = n * 3.6 + 3, m = lage(track, s0 + l / 2 - 2); for (let r = 0; r < 3; r++) { const h = 1.6 + r * 2.5, p = punkt(track, s0 + l / 2 - 2, q * (17.5 + r * 4.4), 0); b.at('Tribüne', p.x, GRUND + h / 2, p.z, m.ry).box('bild', l, h, 4.4, 0.4, 0, 0, 0, r % 2 ? F.waffel : 0xffc069, { ao: false }).box('plastik', l, 0.5, 4.5, 0.25, 0, h / 2, 0, [F.rosa, F.sahne, F.minze][r], { ao: false }); } } }

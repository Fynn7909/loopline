import * as THREE from 'three';
import type { Track } from '../../../shared/track/track.ts';
import type { TrackLook } from '../../render/trackmesh.ts';
import { sections } from '../../render/trackmesh.ts';
import type { Bau } from '../kit.ts';
import { BRUECKE, KORKEN, TUNNEL, type Gelaende } from './gelaende.ts';
import { asphaltStoff, type Vorrat } from './stoffe.ts';

/** Alles, was der Bahn folgt: Belag, Bankette, Mauern und Leitplanken. */
export type P3 = [number, number, number];
export interface Schnitt { p: THREE.Vector3; t: THREE.Vector3; r: THREE.Vector3; u: THREE.Vector3; aus: THREE.Vector3; i: number }
/** Achsen der Bahn bei Streckenmeter s; `aus` zeigt waagerecht nach rechts. */
export function schnitt(track: Track, s: number): Schnitt {
  const i = ((Math.round(s / track.ds) % track.n) + track.n) % track.n, a = i * 3, V = (q: Float64Array) => new THREE.Vector3(q[a], q[a + 1], q[a + 2]), r = V(track.rgt);
  return { p: V(track.p), t: V(track.tan), r, u: V(track.up), aus: new THREE.Vector3(r.x, 0, r.z).normalize(), i };
}
export const punkt = (q: Schnitt, seitlich: number, hoch: number): THREE.Vector3 => q.p.clone().addScaledVector(q.r, seitlich).addScaledVector(q.u, hoch);

/** Zieht ein Profil durch viele Querschnitte. `hart` = Kanten zwischen den Profilstücken, sonst rund. UV: u quer in m, v längs in m. */
export function zug(reihen: THREE.Vector3[][], hart = true, zu = false): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], m = reihen[0].length, st = hart ? m - 1 + (zu ? 1 : 0) : 1, lang: number[] = [0];
  for (let k = 1; k < reihen.length; k++) lang.push(lang[k - 1] + reihen[k][0].distanceTo(reihen[k - 1][0]));
  for (let q = 0; q < st; q++) {
    const ids = hart ? [q, (q + 1) % m] : reihen[0].map((_, j) => j).concat(zu ? [0] : []), base = pos.length / 3, w = ids.length;
    reihen.forEach((r, k) => { let b = 0; ids.forEach((j, n) => { const p = r[j]; if (n) b += p.distanceTo(r[ids[n - 1]]); pos.push(p.x, p.y, p.z); uv.push(b, lang[k]); }); });
    for (let k = 0; k < reihen.length - 1; k++) for (let n = 0; n < w - 1; n++) { const a = base + k * w + n, c = a + w; idx.push(a, a + 1, c, a + 1, c + 1, c); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); heil(g); return g;
}
/** Entartete Dreiecke hinterlassen Normalen der Länge null; die würden im Bild zu ungültigen Werten. */
export function heil(g: THREE.BufferGeometry): void { const n = g.attributes.normal; for (let i = 0; i < n.count; i++) if (Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) < 0.5) n.setXYZ(i, 0, 1, 0); }
const EINHEIT = new THREE.Matrix4();
export interface Stueck { von: number; bis: number; seite: -1 | 1 }
/** Laufmeter eines Stücks; `von` darf größer als `bis` sein (über die Startlinie). */
export function meter(track: Track, von: number, bis: number, schritt: number): number[] { const l = (bis - von + track.length) % track.length, n = Math.max(1, Math.ceil(l / schritt)); return Array.from({ length: n + 1 }, (_, k) => (von + l * k / n) % track.length); }

// ---------- Was steht wo? (Streckenmeter, Seite −1 = links = außen/Meer, 1 = rechts) ----------
export const MAUERN: Stueck[] = [
  { von: 2480, bis: 188, seite: -1 }, { von: 300, bis: 336, seite: -1 }, { von: 2480, bis: 188, seite: 1 }, { von: 300, bis: 324, seite: 1 }, { von: 336, bis: 470, seite: -1 }, { von: 530, bis: 630, seite: -1 }, { von: 782, bis: 902, seite: -1 }, { von: 1004, bis: 1084, seite: -1 },
  { von: 1796, bis: 1908, seite: 1 }, { von: 1976, bis: 2060, seite: 1 }, { von: 2168, bis: 2324, seite: 1 }, { von: 2410, bis: 2480, seite: 1 },
];
export const PLANKEN: (Stueck & { e: number })[] = [
  { von: 470, bis: 530, seite: -1, e: 5.2 }, { von: 630, bis: 782, seite: -1, e: 2.4 }, { von: 902, bis: 1004, seite: -1, e: 2.4 }, { von: 324, bis: 488, seite: 1, e: 5.4 }, { von: 618, bis: 738, seite: 1, e: 3.6 }, { von: 888, bis: 1018, seite: 1, e: 3.6 },
  { von: 1630, bis: 1796, seite: 1, e: 2.4 }, { von: 1630, bis: 1808, seite: -1, e: 2.4 }, { von: 1908, bis: 1976, seite: 1, e: 3.2 }, { von: 1908, bis: 1978, seite: -1, e: 3.2 }, { von: 2060, bis: 2168, seite: 1, e: 5.2 }, { von: 2068, bis: 2128, seite: -1, e: 5.2 }, { von: 2324, bis: 2410, seite: 1, e: 2.6 }, { von: 2318, bis: 2413, seite: -1, e: 2.6 },
];
/** Kiesbetten: außen nach schnellen Stücken. */
export const KIES: Stueck[] = [{ von: 464, bis: 538, seite: -1 }, { von: 624, bis: 658, seite: -1 }, { von: 2054, bis: 2138, seite: 1 }, { von: 2124, bis: 2168, seite: 1 }, { von: 358, bis: 458, seite: 1 }, { von: 553, bis: 618, seite: 1 }, { von: 808, bis: 878, seite: 1 }, { von: 1998, bis: 2042, seite: -1 }, { von: 2208, bis: 2298, seite: -1 }];
const drin = (s: number, a: Stueck, seite: number) => a.seite === seite && (a.von <= a.bis ? s >= a.von && s <= a.bis : s >= a.von || s <= a.bis);
/** Gibt es hier freies Gelände neben der Bahn (keine Brücke, kein Looping, kein Tunnel)? */
export const aufLand = (track: Track, s: number): boolean => { const i = track.index(((s % track.length) + track.length) % track.length) * 3, z = track.p[i + 2]; return !(s > BRUECKE.von - 1 && s < BRUECKE.bis + 1) && !(s > KORKEN.von && s < KORKEN.bis) && !(s > 1078 && s < 1233 && z > TUNNEL.z0 - 0.2 && z < TUNNEL.z1 + 0.2); };

/** Belastung je Streckenmeter: Kurven und Bremszonen davor. */
function lastBild(track: Track): THREE.DataTexture {
  const n = 1024, a = new Float32Array(n), d = new Uint8Array(n * 4); for (let k = 0; k < n; k++) { const i = Math.floor(k / n * track.n); a[k] = Math.min(1, Math.abs(track.kr[i]) * 62); }
  const b = a.slice(); for (let r = 0; r < 2; r++) for (let k = n * 2 - 1; k >= 0; k--) { const i = k % n, j = (i + 1) % n; b[i] = Math.max(b[i], b[j] * 0.955); } // Bremsen baut sich vor der Kurve auf
  for (let k = 0; k < n; k++) { d[k * 4] = Math.round(255 * Math.min(1, a[k] * 0.45 + b[k] * 0.55)); d[k * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, n, 1); t.wrapS = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
/** Fahrbahnhöhe im Tunnel als Textur, für das gerechnete Lampenlicht. */
export function tunnelBild(v: Vorrat, g: Gelaende): THREE.DataTexture {
  const n = 64, d = new Float32Array(n * 4), h = new Uint16Array(n * 4); for (let k = 0; k < n; k++) d[k * 4] = g.tunnelHoehe(TUNNEL.z0 + (k + 0.5) / n * (TUNNEL.z1 - TUNNEL.z0)); for (let k = 0; k < n * 4; k++) h[k] = THREE.DataUtils.toHalfFloat(d[k]);
  const t = v.eigene(new THREE.DataTexture(h, n, 1, THREE.RGBAFormat, THREE.HalfFloatType)); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

export function bahnLook(v: Vorrat, track: Track, tunnel: THREE.Texture, floorAt: TrackLook['floorAt']): TrackLook {
  const vM = sections(track, 18).len * 2, last = v.eigene(lastBild(track)), std = (o: THREE.MeshStandardMaterialParameters) => v.std(o);
  return {
    surface: asphaltStoff(v, last, tunnel, track.length, vM, false), loop: asphaltStoff(v, last, tunnel, track.length, vM, true), side: std({ color: 0x6d6a64, roughness: 0.9 }), rail: std({ color: 0x8f9296, metalness: 1, roughness: 0.42 }),
    line: std({ color: 0xd9d6cc, roughness: 0.72 }), curbA: std({ color: 0xb3261b, roughness: 0.62 }), support: std({ color: 0x8d8a84, roughness: 0.9 }), accent: std({ color: 0xd2381f, roughness: 0.42 }), guard: std({ color: 0xa9adb0, metalness: 1, roughness: 0.46 }), post: std({ color: 0x74787c, metalness: 0.8, roughness: 0.6 }),
    thickness: 0.5, detail: v.s, supports: false, section: 0, floorAt, guardAt: i => { const s = i * track.ds; return (s > 1221 && s < 1451) || (s > 1608 && s < 1630); },
  };
}

/** Bankett: schließt bündig an die Fahrbahn an und taucht weiter außen ins Gelände. Benutzt das Bodenmaterial. */
export function bankette(track: Track, mat: THREE.Material, s: number, gel: Gelaende): THREE.Mesh[] {
  const out: THREE.Mesh[] = [], schritt = [6, 4, 2.5][s], teile = [1, 2, 4][s], e = s ? [0, 0.7, 1.5, 3.2, 5.3, 7.6, 10] : [0, 1.5, 5.3, 10];
  const ab = s ? [0.05, 0.07, 0.11, 0.2, 0.36, 1.15, 3.6] : [0.05, 0.11, 0.36, 4.5];
  for (let q = 0; q < teile; q++) {
    const pos: number[] = [], nor: number[] = [], art: number[] = [], idx: number[] = [], L = track.length / teile, n = Math.ceil(L / schritt);
    for (const seite of [-1, 1] as const) {
      let vor = -1;
      for (let k = 0; k <= n; k++) {
        const m = q * L + L * k / n, c = schnitt(track, m), land = aufLand(track, m % track.length); if (!land) { vor = -1; continue; }
        const kante = punkt(c, seite * 7.27, 0), aus = c.aus.clone().multiplyScalar(seite), kies = KIES.some(a => drin(m % track.length, a, seite)), base = pos.length / 3;
        // In Innenkurven die Breite so begrenzen, dass sich das Band nicht überschlägt.
        const kr = track.kr[c.i] * seite, eng = kr > 0 ? Math.min(1, (1 / Math.max(kr, 1e-4) - 9) / 12) : 1;
        e.forEach((d, j) => { const x = kante.x + aus.x * d * eng, z = kante.z + aus.z * d * eng; pos.push(x, kante.y - ab[j], z); const nj = seite * c.r.y * Math.max(0, 1 - d / 2) + (j > 4 ? 0.4 : 0.05); nor.push(aus.x * nj, 1, aus.z * nj); const asph = d < 0.8 ? 255 : 0, ki = kies && d > 1 && d < 7 ? 255 : 0; art.push(0, 0, ki || (d > 1 && d < 2 ? 90 : 0), asph); });
        if (vor >= 0) for (let j = 0; j < e.length - 1; j++) { const a = vor + j, b = base + j; if (seite > 0) idx.push(a, a + 1, b, a + 1, b + 1, b); else idx.push(a, b, a + 1, a + 1, b, b + 1); }
        vor = base;
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('art', new THREE.BufferAttribute(Uint8Array.from(art), 4, true)); g.setIndex(idx); g.normalizeNormals(); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.name = 'bankett'; m.receiveShadow = true; m.castShadow = false; m.matrixAutoUpdate = false; out.push(m);
  }
  void gel; return out;
}

const BANDE = (k: number): [number, number, number, number] => { const x = (k % 2) * 1024, y = Math.floor(k / 2) * 128; return [x / 2048, 1 - (y + 127) / 2048, (x + 1024) / 2048, 1 - (y + 1) / 2048]; };
/** Betonmauer mit Werbebanden zur Bahn hin. Je Stück auch grobe Quader für Aufprall und Freiraumprüfung. */
export function mauern(b: Bau, track: Track): void {
  let nr = 0; const H = 1.15, fein = [8, 5, 3][b.s];
  for (const w of MAUERN) {
    const m = meter(track, w.von, w.bis, fein), sei = w.seite, q = m.map(s => { const c = schnitt(track, s), f = punkt(c, sei * 9.35, 0), aus = c.aus.clone().multiplyScalar(sei), y = new THREE.Vector3(0, 1, 0), P = (d: number, h: number) => f.clone().addScaledVector(aus, d).addScaledVector(y, h); return [P(-0.1, -1.6), P(0.02, 0.12), P(0.08, H), P(0.42, H), P(0.5, -1.9)]; });
    if (sei < 0) q.forEach(r => r.reverse()); b.add('Mauer', 'wand', zug(q), EINHEIT, 0xcfcac0, { fest: false, ao: false });
    // Banden: je 9 m ein Feld
    const bm = meter(track, w.von, w.bis, 9), pos: number[] = [], uv: number[] = [], idx: number[] = [], sub = [1, 2, 3][b.s];
    for (let k = 0; k < bm.length - 1; k++) { const r = BANDE((nr = (nr + 5) % 12)), a = bm[k], l = (bm[k + 1] - a + track.length) % track.length;
      for (let j = 0; j <= sub; j++) { const c = schnitt(track, a + l * (0.01 + 0.98 * j / sub)), f = punkt(c, sei * 9.33, 0), aus = c.aus, t = sei < 0 ? j / sub : 1 - j / sub, u = r[0] + (r[2] - r[0]) * t; for (const [h, vv, d] of [[0.16, r[1], 0], [H - 0.06, r[3], 0.05]]) { pos.push(f.x + aus.x * sei * d, f.y + h, f.z + aus.z * sei * d); uv.push(u, vv); } if (j) { const n = pos.length / 3 - 4; if (sei < 0) idx.push(n, n + 2, n + 1, n + 1, n + 2, n + 3); else idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); b.add('Banden', 'bild', g, EINHEIT, 0xffffff, { fest: false, ao: false, schatten: false });
    klotz(b, track, w, 9.75, 0.3, H);
  }
}
/** Unsichtbare Quader entlang der Bahn für `blocked` und die Freiraumprüfung. */
function klotz(b: Bau, track: Track, w: Stueck, lat: number, dick: number, hoch: number): void {
  const m = meter(track, w.von, w.bis, 6); for (let k = 0; k < m.length - 1; k++) { const c0 = schnitt(track, m[k]), c1 = schnitt(track, m[k + 1]), a = punkt(c0, w.seite * lat, 0), e = punkt(c1, w.seite * lat, 0), d = e.clone().sub(a), l = d.length(), mt = new THREE.Matrix4().makeBasis(d.clone().normalize(), new THREE.Vector3(0, 1, 0), new THREE.Vector3().crossVectors(d.clone().normalize(), new THREE.Vector3(0, 1, 0)).normalize()).setPosition(a.add(e).multiplyScalar(0.5)); b.teile.push({ name: 'Mauer', box: new THREE.Box3(new THREE.Vector3(-l / 2, 0, -dick), new THREE.Vector3(l / 2, hoch, dick)), m: mt }); }
}
/** Leitplanken aus Stahl mit Pfosten, etwas abseits der Fahrbahn. Gibt die Orte der Pfosten zurück (Instanzen). */
export function planken(b: Bau, track: Track, g: Gelaende): THREE.Matrix4[] {
  const pf: THREE.Matrix4[] = [], fein = [8, 5, 3][b.s];
  for (const w of PLANKEN) {
    const m = meter(track, w.von, w.bis, fein), sei = w.seite, fuss = (s: number) => { const c = schnitt(track, s), k = punkt(c, sei * 7.27, 0).addScaledVector(c.aus, sei * w.e); k.y = Math.max(g.hoehe(k.x, k.z), k.y - 0.05 - w.e * 0.06); return { k, aus: c.aus.clone().multiplyScalar(sei) }; };
    const pr: [number, number][] = b.s ? [[0, 0.42], [-0.1, 0.5], [-0.1, 0.62], [0, 0.7], [0, 0.76], [-0.1, 0.84], [-0.1, 0.96], [0, 1.04], [0.06, 1.04], [0.06, 0.42], [0, 0.42]] : [[0, 0.42], [-0.1, 0.73], [0, 1.04], [0.06, 0.73], [0, 0.42]];
    const q = m.map(s => { const { k, aus } = fuss(s); return pr.map(([d, h]) => k.clone().addScaledVector(aus, d).setY(k.y + h)); }); if (sei < 0) q.forEach(r => r.reverse()); b.add('Leitplanke', 'metall', zug(q), EINHEIT, 0xa4a8ab, { fest: false, ao: false });
    for (const s of meter(track, w.von, w.bis, b.s ? 4 : 8)) { const { k, aus } = fuss(s); pf.push(new THREE.Matrix4().makeRotationY(Math.atan2(aus.x, aus.z)).setPosition(k.x + aus.x * 0.12, k.y + 0.3, k.z + aus.z * 0.12)); }
    klotz(b, track, w, 7.27 + w.e, 0.2, 1);
  }
  return pf;
}

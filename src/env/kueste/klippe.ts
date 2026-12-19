import * as THREE from 'three';
import { zufall } from '../kit.ts';
import { heil } from './bahn.ts';
import { fraktal, klemm, rausch, sanft, type Gelaende } from './gelaende.ts';

/** Felswand entlang der Küste: ein Band, das über die Kante ins Meer fällt, mit Bänken, Pfeilern und Rissen. Dazu Blöcke und Felsnadeln im Wasser. */
export function klippe(g: Gelaende, mat: THREE.Material): THREE.Mesh[] {
  const s = g.s, schritt = [9, 4.5, 2.6][s], reihen = [9, 16, 26][s], sp: { x: number; z: number; nx: number; nz: number; h: number; w: number }[] = [];
  let rest = 0; for (const k of g.kueste) { if (k.z < -420 && k.x > 380 || k.x < 8 && k.z > 330 || k.x > 900 || k.x < -200) { if (sp.length && k.x < 8) break; continue; } for (; rest < k.l; rest += schritt) { const x = k.x + k.tx * rest, z = k.z + k.tz * rest; sp.push({ x, z, nx: 0, nz: 0, h: 0, w: 0 }); } rest -= k.l; }
  const n = sp.length; sp.forEach((p, i) => { const a = sp[Math.max(0, i - 2)], b = sp[Math.min(n - 1, i + 2)], l = Math.hypot(b.x - a.x, b.z - a.z); p.nx = (b.z - a.z) / l; p.nz = -(b.x - a.x) / l; p.h = Math.max(g.hoehe(p.x - p.nx * 9.5, p.z - p.nz * 9.5), 1.5); p.w = i * schritt; });
  const teile = [2, 4, 6][s], out: THREE.Mesh[] = [];
  const ecke = (i: number, j: number): [number, number, number, number] => {
    const p = sp[i], oben = p.h, v = j / (reihen - 1);
    if (j === 0) { const x = p.x - p.nx * 13, z = p.z - p.nz * 13; return [x, g.hoehe(x, z) - 0.6, z, 0]; }
    if (j === 1) { const x = p.x - p.nx * 9.6, z = p.z - p.nz * 9.6; return [x, Math.max(g.hoehe(x, z), oben - 1.5) + 0.06, z, 0.1]; }
    const lippe = fraktal(p.w / 17, 3.1, 3) * 3.4, f = (j - 2) / (reihen - 3), y = oben + 0.1 - (oben + 3.4) * f ** 1.12 - (j === 2 ? 0 : 0.25);
    // Felsbänke: jede Schicht springt anders weit vor; senkrechte Kluft zieht das Band stellenweise zurück
    const schicht = (y + p.w * 0.012 + rausch(p.w / 60, 8) * 2.2) / 2.5, b0 = Math.floor(schicht), bu = schicht - b0, bank = rausch(b0 * 7.31, Math.floor(p.w / 46) + b0 * 0.37) * 1.25 + rausch(b0 * 3.1 + 5, p.w / 13) * 0.8, sims = sanft(0.72, 1, bu) * 0.7 - sanft(0, 0.2, 1 - bu) * 0.1;
    const pf = fraktal(p.w / 27 + 20, 1.7, 2) * 5.5 + Math.abs(rausch(p.w / 9, y / 14)) * 2.2 - 1, kluft = sanft(0.72, 0.95, Math.abs(rausch(p.w / 11.3 + 50, 4))) * 3.2 * sanft(0, 0.2, f);
    const fuss = 1.2 + f * 4.6 + sanft(0.72, 1, f) * (2.5 + 3 * Math.abs(rausch(p.w / 7, 11))), d = (j === 2 ? -5.4 + lippe * 0.4 : -2.6 + lippe * (1 - f * 0.4) + (bank + sims + pf * sanft(0, 0.35, f)) * sanft(0, 0.12, f) - kluft + fuss * sanft(0, 0.25, f)), q = fraktal(p.w / 3.1, y / 2.6, 3) * 1.1 * sanft(0, 0.1, f);
    return [p.x + p.nx * (Math.max(d, -5.5) + q), j === 2 ? Math.max(y, g.hoehe(p.x - p.nx * 6, p.z - p.nz * 6) + 0.05) : y, p.z + p.nz * (Math.max(d, -5.5) + q), j === 2 ? 0.35 + v * 0 : 1];
  };
  const P = new Float32Array(n * reihen * 3), A = new Uint8Array(n * reihen * 4); for (let i = 0; i < n; i++) for (let j = 0; j < reihen; j++) { const [x, y, z, a] = ecke(i, j), k = i * reihen + j; P.set([x, y, z], k * 3); A[k * 4] = Math.round(klemm(a) * 255); }
  const alle: number[] = []; for (let i = 0; i < n - 1; i++) for (let j = 0; j < reihen - 1; j++) { const a = i * reihen + j, b = a + 1, c = a + reihen, d = c + 1; alle.push(a, c, b, b, c, d); }
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(P, 3)); gg.setIndex(alle); gg.computeVertexNormals(); heil(gg); const N = gg.attributes.normal.array as Float32Array; gg.dispose();
  for (let q = 0; q < teile; q++) {
    const a = Math.floor(q * (n - 1) / teile), b = Math.floor((q + 1) * (n - 1) / teile), k = (b - a + 1) * reihen, h = new THREE.BufferGeometry(), ix: number[] = []; for (let i = 0; i < b - a; i++) for (let j = 0; j < reihen - 1; j++) { const m = i * reihen + j, o = m + 1, c = m + reihen; ix.push(m, c, o, o, c, c + 1); }
    h.setAttribute('position', new THREE.BufferAttribute(P.slice(a * reihen * 3, a * reihen * 3 + k * 3), 3)); h.setAttribute('normal', new THREE.BufferAttribute(N.slice(a * reihen * 3, a * reihen * 3 + k * 3), 3)); h.setAttribute('art', new THREE.BufferAttribute(A.slice(a * reihen * 4, a * reihen * 4 + k * 4), 4, true)); h.setIndex(ix); h.computeBoundingSphere();
    const m = new THREE.Mesh(h, mat); m.name = 'klippe'; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; out.push(m);
  }
  out.push(...felsen(g, mat, sp)); return out;
}

/** Ein Felsblock: eingedrückte Kugel mit flachen Bruchflächen. */
function block(seed: number, fein: number, hoch: number): THREE.BufferGeometry {
  const R = zufall(seed), g = new THREE.IcosahedronGeometry(1, fein), p = g.attributes.position, e = Array.from({ length: 11 }, () => { const n = new THREE.Vector3(R() * 2 - 1, (R() * 2 - 1) * 0.7, R() * 2 - 1).normalize(); return { n, d: 0.62 + R() * 0.3 }; }), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); for (const f of e) { const t = v.dot(f.n); if (t > f.d) v.addScaledVector(f.n, f.d - t); } const l = Math.floor((v.y * hoch + 5) * 3) / 3; v.multiplyScalar(1 + rausch(l * 5 + seed, 2) * 0.06); p.setXYZ(i, v.x, v.y * hoch, v.z); }
  g.deleteAttribute('uv'); g.computeVertexNormals(); heil(g); g.setAttribute('art', new THREE.BufferAttribute(new Uint8Array(p.count * 4).map((_, i) => i % 4 ? 0 : 255), 4, true)); return g;
}
function felsen(g: Gelaende, mat: THREE.Material, sp: { x: number; z: number; nx: number; nz: number; h: number }[]): THREE.Mesh[] {
  const R = zufall(77), l: THREE.Matrix4[][] = [[], []], q = new THREE.Quaternion(), E = new THREE.Euler(), nimm = (art: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, ry: number, k = 0.25) => { q.setFromEuler(E.set((R() - 0.5) * k, ry, (R() - 0.5) * k)); l[art].push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz))); };
  const dicht = [0.08, 0.16, 0.4][g.s] * [9, 4.5, 2.6][g.s] / 2.6; for (const p of sp) { for (let k = 0; k < 2; k++) { if (R() > dicht) continue; const d = 4 + R() * R() * 17, r = 0.7 + R() * R() * 3.2; nimm(0, p.x + p.nx * d, -0.4 + R() * 0.5, p.z + p.nz * d, r * (1 + R() * 0.5), r * (0.6 + R() * 0.4), r, R() * 6.3); } }
  // Felsnadeln vor den Landspitzen
  for (const [x, z, r, h] of [[492, 60, 6.5, 13], [503, 78, 4, 7], [478, 205, 5, 9], [380, 305, 4.5, 7], [345, 428, 7.5, 16], [362, 441, 4, 8], [60, 428, 5.5, 10], [520, -120, 8, 15], [536, -104, 4.5, 8], [470, -235, 6, 12]]) { nimm(1, x, h * 0.28, z, r, h * 0.5, r * 0.85, R() * 6, 0.12); for (let k = 0; k < 4; k++) { const a = R() * 6.3; nimm(0, x + Math.cos(a) * r * 1.3, 0, z + Math.sin(a) * r * 1.3, r * 0.4, r * 0.35, r * 0.4, a); } }
  // Findlinge an Hängen und auf dem Tunnelberg
  for (let k = 0; k < [40, 70, 230][g.s]; k++) { const x = -260 + R() * 660, z = -380 + R() * 720; if (g.abstandBahn(x, z, 40) < 21 || g.kuestenabstand(x, z) < 12 || Math.abs(x - 72) < 26 && z > 195 && z < 330) continue; const y = g.hoehe(x, z), berg = z > 190 && z < 340; if (!berg && R() > 0.45 || g.flach(x, z) > 0.97 && R() > 0.25 || Math.hypot(x + 60, z - 10) < 130) continue; const r = 0.5 + R() * R() * 2.6; nimm(0, x, y - r * 0.15, z, r * 1.2, r * 0.8, r, R() * 6); }
  return l.map((m, i) => { const im = new THREE.InstancedMesh(block(5 + i * 8, [0, 1, 1][g.s] + (i && g.s ? 1 : 0), 1), mat, m.length); m.forEach((x, k) => im.setMatrixAt(k, x)); im.name = i ? 'felsnadeln' : 'bloecke'; im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); im.matrixAutoUpdate = false; return im; });
}

import * as THREE from 'three';
import { TRACK, laneOffset } from '../../shared/config.ts';
import { KIND } from '../../shared/track/pieces.ts';
import type { Track } from '../../shared/track/track.ts';

export interface TrackLook {
  /** Fahrbahn. UV: u 0…1 quer über 14 Einheiten, v zählt Schienenteile (zwei je Texturlänge), Stoßfuge bei v = 0 und 0,5. */
  surface: THREE.Material;
  /** Körper der Schienenteile. UV in Einheiten. */
  side: THREE.Material;
  rail: THREE.Material; line: THREE.Material; curbA: THREE.Material; support: THREE.Material;
  thickness: number;
  /** Höhe des Bodens unter einem Punkt; dort enden die Stützen. */
  floorAt: (x: number, z: number, y: number) => number;
  /** Leitplanken in Kurven und an hohen Stellen. */
  guard?: THREE.Material;
  /** Stützen unter hohen Stellen. */
  supports: boolean;
  /** Fahrbahn im Looping und kurz davor (gleiche UV wie `surface`). Ohne Angabe wie überall. */
  loop?: THREE.Material;
  /** Farbige Kleinteile: Verbindungsclips, Spanten und Wangen am Looping. */
  accent?: THREE.Material;
  /** 0 grob, 1 mittel, 2 fein. */
  detail?: number;
  /** Länge eines Schienenteils, Vorgabe 18. 0 = keine Stöße (echte Straße). */
  section?: number;
  /** Wo die Leitplanken direkt am Fahrbahnrand stehen (Streckenpunkt, Seite −1 links / 1 rechts). Ohne Angabe: Kurven und hohe Stellen. */
  guardAt?: (i: number, side: number) => boolean;
  /** Pfosten der Leitplanken, Vorgabe `accent`. */
  post?: THREE.Material;
}

type Pt = [number, number]; // [seitlich, hoch]
interface Strip { mat: THREE.Material; a: Pt; b: Pt; uv?: 'bahn' | 'fuge'; on: (i: number) => boolean; name: string }
interface Bin { pos: number[]; nor: number[]; uv: number[]; idx: number[]; name: string; shadow: boolean }

/** Aufteilung der Runde in Schienenteile. Die Anzahl ist gerade, damit die Textur aufgeht. */
export function sections(track: Track, len = 18): { n: number; len: number; at: (k: number) => number } {
  const n = Math.max(2, Math.round(track.length / len / 2) * 2); return { n, len: track.length / n, at: k => ((Math.round(k * track.n / n) % track.n) + track.n) % track.n };
}

/** Stützstellen entlang der Bahn: dicht in Kurven und im Looping, weit auf Geraden. Letzter Wert = track.n. */
function stations(track: Track, detail: number, force: number[]): number[] {
  const err = [0.05, 0.02, 0.006][detail], tilt = Math.cos([0.09, 0.05, 0.025][detail]), far = 9 / track.ds, must = new Set(force.map(i => i % track.n));
  for (let i = 0; i < track.n; i++) if (track.kind[i] !== track.kind[(i + track.n - 1) % track.n]) must.add(i);
  const out = [0]; let last = 0;
  for (let i = 1; i < track.n; i++) {
    const a = last * 3, b = i * 3, k = Math.max(Math.abs(track.kr[i]), Math.abs(track.ku[i]), Math.abs(track.kr[last]), Math.abs(track.ku[last]), 1e-5), dot = track.up[a] * track.up[b] + track.up[a + 1] * track.up[b + 1] + track.up[a + 2] * track.up[b + 2];
    if (must.has(i) || (i - last) * track.ds >= Math.sqrt(8 * err / k) || i - last >= far || dot < tilt) { out.push(i); last = i; }
  }
  out.push(track.n); return out;
}

/** Fahrbahn mit vier Schlitzen, Stromleitern, Rand, Stößen, Leitplanken und Stützen. Je Material ein Netz. */
export function buildTrackMesh(track: Track, look: TrackLook): THREE.Group {
  const g = new THREE.Group(); g.name = 'track';
  const W = TRACK.halfWidth, th = look.thickness, detail = look.detail ?? 2, len = look.section ?? 18, sec = sections(track, len || 18), n = track.n;
  const { p, rgt, up } = track, kind = (i: number) => track.kind[i % n], gap = (i: number) => kind(i) === KIND.gap, isLoop = (i: number) => kind(i) === KIND.loop;
  const step = n / sec.n, accent = look.accent ?? look.side;
  // Looping-Belag beginnt ein Schienenteil vorher und endet an der nächsten Fuge.
  const loopSec = new Set<number>(); for (let i = 0; i < n; i++) if (isLoop(i)) { const k = Math.floor(i / step); loopSec.add(k); if (!isLoop((i + n - 1) % n)) loopSec.add((k + sec.n - 1) % sec.n); }
  const inLoop = (i: number) => !!look.loop && loopSec.has(Math.floor((i + 0.01) / step) % sec.n);
  const curbOn = new Uint8Array(n); for (let i = 0; i < n; i++) curbOn[i] = kind(i) === KIND.road && Math.abs(track.kr[i]) > 1 / 90 ? 1 : 0;
  const CURB = 8, curb = (i: number) => curbOn[i % n] === 1, red = (i: number) => Math.floor((i + 0.01) / (step / CURB)) % 2 === 0;

  // Startlinie: fünf Reihen Schachbrett zu je einer Einheit
  const R = Math.max(1, Math.round(1 / track.ds)), START = 5 * R, start = (i: number) => i % n < START;
  const force: number[] = []; for (let k = 0; k < sec.n; k++) for (let q = 0; q < CURB; q++) { const i = Math.round((k + q / CURB) * step) % n; if (q === 0 || curb(i)) force.push(i); } for (let k = 0; k <= 5; k++) force.push(k * R);
  const st = stations(track, detail, force);

  const strips: Strip[] = [], not = (f: (i: number) => boolean) => (i: number) => !gap(i) && !f(i), yes = (f: (i: number) => boolean) => (i: number) => !gap(i) && f(i);
  const face = (a: Pt, b: Pt) => {
    strips.push({ mat: look.surface, a, b, uv: 'bahn', on: i => !gap(i) && !inLoop(i) && !start(i), name: 'surface' });
    if (look.loop) strips.push({ mat: look.loop, a, b, uv: 'bahn', on: yes(inLoop), name: 'loop' });
    const c = Math.max(1, Math.round((b[0] - a[0]) / 0.95)); for (let k = 0; k < c; k++) for (const white of [true, false]) { const q = (t: number): Pt => [a[0] + (b[0] - a[0]) * t / c, 0], col = Math.round((a[0] + 7) / 0.95) + k; strips.push({ mat: white ? look.line : look.side, a: q(k), b: q(k + 1), on: i => start(i) && ((Math.floor(i / R) + col) % 2 === 0) === white, name: 'start' }); }
  };
  const E = W - 0.46, L0 = E - 0.24; let x = -L0;
  for (let l = 0; l < TRACK.lanes; l++) {
    const c = laneOffset(l), s = 0.09, r0 = 0.15, r1 = 0.31, h = 0.02;
    face([x, 0], [c - r1, 0]);
    // Außenkanten enden auf der Fahrbahn, sonst sieht man durch einen Spalt nach unten.
    for (const [a, b, ya, yb] of [[c - r1, c - r0, 0, h], [c + r0, c + r1, h, 0]]) strips.push({ mat: look.rail, a: [a, ya], b: [b, yb], on: i => !gap(i), name: 'conductor' });
    const f = (a: Pt, b: Pt) => strips.push({ mat: look.surface, a, b, uv: 'fuge', on: i => !gap(i), name: 'surface' });
    if (detail) { f([c - r0, h], [c - s, 0]); f([c - s, 0], [c - s, -0.17]); } else f([c - r0, h], [c - s, -0.17]); f([c - s, -0.17], [c + s, -0.17]); if (detail) { f([c + s, -0.17], [c + s, 0]); f([c + s, 0], [c + r0, h]); } else f([c + s, -0.17], [c + r0, h]);
    x = c + r1;
  }
  face([x, 0], [L0, 0]);
  for (const s of [-1, 1]) {
    const e = (a: number, b: number, ya = 0, yb = 0): [Pt, Pt] => (s < 0 ? [[-b, yb], [-a, ya]] : [[a, ya], [b, yb]]);
    let q = e(L0, E); strips.push({ mat: look.line, a: q[0], b: q[1], on: i => !gap(i), name: 'line' });
    q = e(E, W); strips.push({ mat: look.surface, a: q[0], b: q[1], uv: 'bahn', on: i => !gap(i) && !curb(i) && !inLoop(i), name: 'surface' });
    if (look.loop) strips.push({ mat: look.loop, a: q[0], b: q[1], uv: 'bahn', on: i => !gap(i) && !curb(i) && inLoop(i), name: 'loop' });
    q = e(E, W, 0, 0.07); for (const r of [true, false]) strips.push({ mat: r ? look.curbA : look.line, a: q[0], b: q[1], on: i => !gap(i) && curb(i) && red(i) === r, name: 'curb' });
    // Randwulst, im Looping als höhere farbige Wange
    const lip = (m: THREE.Material, h: number, on: (i: number) => boolean, name: string) => { const pr: Pt[] = detail ? [[W, 0], [W + 0.03, h - 0.04], [W + 0.07, h], [W + 0.21, h], [W + 0.28, h - 0.07], [W + 0.28, -th + 0.05], [W + 0.23, -th]] : [[W, 0], [W + 0.04, h], [W + 0.25, h], [W + 0.28, -th]]; for (let k = 0; k < pr.length - 1; k++) { const a = pr[k], b = pr[k + 1]; strips.push(s > 0 ? { mat: m, a, b, on, name } : { mat: m, a: [-b[0], b[1]], b: [-a[0], a[1]], on, name }); } };
    lip(look.side, 0.1, look.loop ? not(isLoop) : i => !gap(i), 'body'); if (look.loop) lip(accent, 0.42, yes(isLoop), 'accent');
    if (look.loop) { const c = s * 4.6, b = -th; for (const [a, d] of [[[c + 0.4, b], [c + 0.4, b - 0.7]], [[c + 0.4, b - 0.7], [c - 0.4, b - 0.7]], [[c - 0.4, b - 0.7], [c - 0.4, b]]] as [Pt, Pt][]) strips.push({ mat: accent, a, b: d, on: yes(isLoop), name: 'accent' }); }
    if (look.guard) {
      const need = guardOn(track, look, s), o = W + 0.5, pr: Pt[] = !detail ? [[o - 0.02, 0.52], [o - 0.13, 0.66], [o - 0.02, 0.81], [o - 0.13, 0.97], [o - 0.02, 1.1], [o + 0.08, 1.1], [o + 0.08, 0.52], [o - 0.02, 0.52]] : [[o - 0.02, 0.52], [o - 0.13, 0.6], [o - 0.13, 0.7], [o - 0.02, 0.78], [o - 0.02, 0.84], [o - 0.13, 0.92], [o - 0.13, 1.02], [o - 0.02, 1.1], [o + 0.08, 1.1], [o + 0.08, 0.52], [o - 0.02, 0.52]];
      for (let k = 0; k < pr.length - 1; k++) { const a = pr[k], b = pr[k + 1]; strips.push(s > 0 ? { mat: look.guard, a, b, on: i => need[i % n] === 1, name: 'guard' } : { mat: look.guard, a: [-b[0], b[1]], b: [-a[0], a[1]], on: i => need[i % n] === 1, name: 'guard' }); }
      posts(track, look, s, need, g);
    }
  }
  strips.push({ mat: look.side, a: [W + 0.23, -th], b: [-W - 0.23, -th], on: i => !gap(i), name: 'body' });

  const bins = new Map<THREE.Material, Bin>();
  for (const s of strips) {
    let b = bins.get(s.mat); if (!b) bins.set(s.mat, b = { pos: [], nor: [], uv: [], idx: [], name: s.name, shadow: s.mat !== look.rail && s.mat !== look.line });
    const [x0, y0] = s.a, [x1, y1] = s.b, l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l, ny = (x1 - x0) / l; let prev = -1;
    for (let k = 0; k < st.length - 1; k++) {
      if (!s.on(st[k])) { prev = -1; continue; }
      for (const e of prev < 0 ? [0, 1] : [1]) {
        const j = st[k + e], i = (j % n) * 3, v = -j / step / 2;
        for (const [a, y, t] of [[x0, y0, 0], [x1, y1, 1]]) {
          b.pos.push(p[i] + rgt[i] * a + up[i] * y, p[i + 1] + rgt[i + 1] * a + up[i + 1] * y, p[i + 2] + rgt[i + 2] * a + up[i + 2] * y);
          b.nor.push(rgt[i] * nx + up[i] * ny, rgt[i + 1] * nx + up[i + 1] * ny, rgt[i + 2] * nx + up[i + 2] * ny);
          if (s.uv === 'bahn') b.uv.push((a + W) / (2 * W), v); else if (s.uv === 'fuge') b.uv.push(0.02, 0); else b.uv.push(t * l, j * track.ds);
        }
        if (e === 0) prev = b.pos.length / 3 - 2;
      }
      const c = b.pos.length / 3 - 2; b.idx.push(prev, prev + 1, c, prev + 1, c + 1, c); prev = c;
    }
  }
  for (const [mat, b] of bins) {
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2)); geo.setIndex(b.idx); fixWinding(geo);
    const m = new THREE.Mesh(geo, mat); m.name = b.name; m.castShadow = b.shadow; m.receiveShadow = true; m.matrixAutoUpdate = false; g.add(m);
  }
  if (len) clips(track, look, sec, g, accent, gap, isLoop);
  if (look.supports) addSupports(track, look, g);
  return g;
}

/** Dreht Dreiecke so, dass sie zur Normalen passen. */
function fixWinding(geo: THREE.BufferGeometry): void {
  const ix = geo.index!.array as Uint16Array | Uint32Array, p = geo.attributes.position.array, q = geo.attributes.normal.array;
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    if ((uy * vz - uz * vy) * q[a] + (uz * vx - ux * vz) * q[a + 1] + (ux * vy - uy * vx) * q[a + 2] < 0) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
  }
}

/** Wo Leitplanken stehen: außen in engen Kurven und auf beiden Seiten hoher Abschnitte. Kurze Stücke entfallen. */
function guardOn(track: Track, look: TrackLook, s: number): Uint8Array {
  const n = track.n, o = new Uint8Array(n), half = TRACK.halfWidth;
  if (look.guardAt) { for (let i = 0; i < n; i++) o[i] = look.guardAt(i, s) ? 1 : 0; return o; }
  for (let i = 0; i < n; i++) {
    if (track.kind[i] !== KIND.road) continue; const a = i * 3, y = track.p[a + 1], out = Math.sign(track.kr[i]) === -s && Math.abs(track.kr[i]) > 1 / 75;
    const x = track.p[a] + track.rgt[a] * half * s, z = track.p[a + 2] + track.rgt[a + 2] * half * s; o[i] = out || (i % 4 === 0 ? y - look.floorAt(x, z, y - look.thickness) > 5.5 || y > 6 : i > 0 && o[i - 1] && y > 5.5) ? 1 : 0;
  }
  const min = Math.round(14 / track.ds); for (let i = 0; i < n; i++) { if (!o[i] || o[(i + n - 1) % n]) continue; let k = 0; while (o[(i + k) % n] && k < n) k++; if (k < min) for (let q = 0; q < k; q++) o[(i + q) % n] = 0; }
  return o;
}
const basis = (track: Track, i: number, x: number, y: number, side = 1): THREE.Matrix4 => {
  const a = i * 3, { p, rgt, up, tan } = track, m = new THREE.Matrix4();
  m.set(tan[a] * side, up[a], rgt[a] * side, p[a] + rgt[a] * x + up[a] * y, tan[a + 1] * side, up[a + 1], rgt[a + 1] * side, p[a + 1] + rgt[a + 1] * x + up[a + 1] * y, tan[a + 2] * side, up[a + 2], rgt[a + 2] * side, p[a + 2] + rgt[a + 2] * x + up[a + 2] * y, 0, 0, 0, 1); return m;
};
function instanced(g: THREE.Group, geo: THREE.BufferGeometry, mat: THREE.Material, list: THREE.Matrix4[], name: string, shadow = true): void {
  if (!list.length) { geo.dispose(); return; } const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((x, i) => im.setMatrixAt(i, x)); im.castShadow = shadow; im.receiveShadow = true; im.name = name; im.computeBoundingSphere(); g.add(im);
}
/** Kasten mit gebrochenen Kanten (oben und unten), klein genug für viele Instanzen. */
function chamferBox(w: number, h: number, d: number, c: number, detail = 2): THREE.BufferGeometry {
  if (!detail) return new THREE.BoxGeometry(w, h, d);
  const s = new THREE.Shape(), a = w / 2, b = h / 2; s.moveTo(-a + c, -b); s.lineTo(a - c, -b); s.lineTo(a, -b + c); s.lineTo(a, b - c); s.lineTo(a - c, b); s.lineTo(-a + c, b); s.lineTo(-a, b - c); s.lineTo(-a, -b + c); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: d - c * 2, bevelEnabled: true, bevelSize: c * 0.6, bevelOffset: -c * 0.6, bevelThickness: c, bevelSegments: 1 }); g.translate(0, 0, -d / 2 + c); return g;
}
function posts(track: Track, look: TrackLook, s: number, need: Uint8Array, g: THREE.Group): void {
  const list: THREE.Matrix4[] = [], every = Math.round(4.5 / track.ds), n = track.n; let since = 1e9;
  for (let i = 0; i < n; i++) { if (!need[i]) { since = 1e9; continue; } const last = !need[(i + 1) % n]; if (++since >= every && !(i && !last && !need[(i + 3) % n]) || last) { list.push(basis(track, i, s * (TRACK.halfWidth + 0.46), 0.46, s)); since = 0; } }
  instanced(g, chamferBox(0.34, 1.3, 0.3, 0.06, look.detail), look.post ?? look.accent ?? look.side, list, 'posts');
}
/** Verbindungsclips an jedem Stoß, Spanten rund um den Looping. */
function clips(track: Track, look: TrackLook, sec: ReturnType<typeof sections>, g: THREE.Group, mat: THREE.Material, gap: (i: number) => boolean, isLoop: (i: number) => boolean): void {
  const c: THREE.Matrix4[] = [], r: THREE.Matrix4[] = [], W = TRACK.halfWidth, th = look.thickness;
  for (let k = 0; k < sec.n; k++) { const i = sec.at(k); if (gap(i)) continue; for (const s of [-1, 1]) c.push(basis(track, i, s * (W + 0.36), -th * 0.4, s)); }
  if (look.loop) { const st = Math.round(3.4 / track.ds); for (let i = 0; i < track.n; i++) if (isLoop(i) && i % st === 0) r.push(basis(track, i, 0, -th - 0.42)); }
  instanced(g, chamferBox(1.7, 0.4, 0.34, 0.08, look.detail), mat, c, 'clips'); instanced(g, chamferBox(0.6, 0.85, W * 2 + 0.9, 0.14, look.detail), mat, r, 'ribs');
}

function addSupports(track: Track, look: TrackLook, g: THREE.Group): void {
  const every = Math.round(18 / track.ds), shaft: THREE.Matrix4[] = [], feet: THREE.Matrix4[] = [], head: THREE.Matrix4[] = [], q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
  for (let i = Math.round(every / 2); i < track.n; i += every) {
    const a = i * 3; if (track.up[a + 1] < 0.72 || track.kind[i] === KIND.gap || track.kind[i] === KIND.loop) continue;
    for (const s of [-1, 1]) {
      const off = s * (TRACK.halfWidth - 1.2), x = track.p[a] + track.rgt[a] * off, z = track.p[a + 2] + track.rgt[a + 2] * off, y = track.p[a + 1] + track.rgt[a + 1] * off - look.thickness, f = look.floorAt(x, z, y);
      if (y - f < 1.1) continue;
      let hit = false; // keine Stütze durch eine darunterliegende Fahrbahn
      for (let j = 0; j < track.n && !hit; j += 4) { const b = j * 3; if (track.p[b + 1] < y - 2 && track.p[b + 1] > f - 1 && Math.hypot(track.p[b] - x, track.p[b + 2] - z) < TRACK.halfWidth + 2.4) hit = true; }
      if (hit) continue;
      shaft.push(new THREE.Matrix4().compose(new THREE.Vector3(x, f, z), q, new THREE.Vector3(1, y - f, 1))); feet.push(new THREE.Matrix4().compose(new THREE.Vector3(x, f, z), q, one)); head.push(basis(track, i, off, -look.thickness));
    }
  }
  const seg = [8, 12, 22][look.detail ?? 2], V = (r: number, y: number) => new THREE.Vector2(r, y);
  instanced(g, new THREE.LatheGeometry([V(0.62, 0), V(0.44, 0.2), V(0.4, 0.8), V(0.5, 1)], seg), look.support, shaft, 'supports');
  instanced(g, new THREE.LatheGeometry([V(1.5, 0), V(1.5, 0.22), V(1.38, 0.34), V(0.9, 0.42), V(0.62, 0.8), V(0.5, 0.82)], seg), look.accent ?? look.support, feet, 'feet');
  instanced(g, chamferBox(2.2, 0.36, 1.7, 0.1, look.detail).translate(0, -0.18, 0), look.accent ?? look.support, head, 'heads');
}

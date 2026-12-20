import * as THREE from 'three';
import type { Track } from '../../../shared/track/track.ts';
import type { Environment, Quality } from '../../contracts.ts';
import { himmel } from '../comic/himmel.ts';
import { genauSehen } from '../comic/streuer.ts';
import { pruefeFreiraum } from '../freiraum.ts';
import { hindernisse } from '../hindernisse.ts';
import { Bau, stufeVon } from '../kit.ts';
import { bahnLook, haengebruecke, skelett, urwaldriese } from './bahn.ts';
import { Gelaende } from './gelaende.ts';
import { bauten, ferne, flammen, lagune, lavafluss, pflanzen, wasserfall, wrack } from './leben.ts';
import { GRUND, MEER, PODIUM } from './masse.ts';
import { stoffe, welt } from './stoffe.ts';

/** Vulkaninsel: rauchender Vulkan, Dino-Skelett, Lavasprung und Hängebrücke im späten Nachmittagslicht. */
export async function vulkaninsel(track: Track, quality: Quality): Promise<Environment> {
  const s = stufeVon(quality), c = welt(), st = stoffe(c), g = new Gelaende(track, s), group = new THREE.Group(); group.name = 'vulkaninsel';
  const b = new Bau(s, (x, z) => (s ? `${x > 270 ? 'O' : 'W'}${z > 130 ? 'S' : 'N'}` : x > 270 ? 'O' : 'W')), hoehe = (x: number, z: number) => g.hoehe(x, z); b.boden = hoehe; b.sparsam = true;
  haengebruecke(b, hoehe); skelett(b); urwaldriese(b, hoehe); wrack(b, g); lagune(b); const feuer = bauten(b, track, g);
  group.add(himmel(c, { wolken: 0xfff0dc, wolkenschatten: 0xf0a79a }), g.boden(st.boden), g.meer(st.meer), g.berg(st.berg), lavafluss(b, st), wasserfall(b, st), flammen(b, st, feuer), ...pflanzen(b, track, g, st).map(m => genauSehen(m as THREE.Mesh)), ...ferne(b, st));
  if (import.meta.env.DEV) { const f = pruefeFreiraum(track, b.teile); if (f.length) console.error('Freiraum verletzt: ' + JSON.stringify(f)); else console.info(`Freiraum frei: ${b.teile.length} Teile`); }
  group.add(...b.fertig(st.mats).map(m => genauSehen(m, 1)));
  // Höhen auf ein Raster legen: floorAt wird pro Bild sehr oft gefragt, die Formel ist dafür zu teuer.
  const R = 3, x0 = -130, z0 = -210, nx = 260, nz = 250, H = new Float32Array(nx * nz).fill(NaN), feld = (i: number, j: number) => { const k = j * nx + i; if (Number.isNaN(H[k])) H[k] = Math.max(MEER, g.hoehe(x0 + i * R, z0 + j * R)); return H[k]; };
  const floorAt = (x: number, z: number): number => { if (Math.hypot(x - PODIUM.x, z - PODIUM.z) < 12.8) return GRUND + 0.4; const a = (x - x0) / R, d = (z - z0) / R, i = Math.floor(a), j = Math.floor(d); if (!(i >= 0 && j >= 0 && i < nx - 1 && j < nz - 1)) return MEER; const u = a - i, v = d - j; return (feld(i, j) * (1 - u) + feld(i + 1, j) * u) * (1 - v) + (feld(i, j + 1) * (1 - u) + feld(i + 1, j + 1) * u) * v; };
  return {
    group, look: bahnLook(st, quality === 'ultra' ? 2 : +(s === 2), s === 0, floorAt), floorAt, blocked: hindernisse(b.teile),
    podium: { pos: new THREE.Vector3(PODIUM.x, GRUND + 0.4, PODIUM.z), yaw: PODIUM.yaw }, night: false, toy: false,
    update(_dt, zeit) { c.zeit.value = zeit; },
    dispose() { group.traverse(o => { if (o instanceof THREE.InstancedMesh) o.dispose(); if (o instanceof THREE.Mesh) o.geometry.dispose(); }); c.dispose(); },
  };
}

import * as THREE from 'three';
import type { Track } from '../../../shared/track/track.ts';
import type { Environment, Quality } from '../../contracts.ts';
import { himmel } from '../comic/himmel.ts';
import { genauSehen } from '../comic/streuer.ts';
import { pruefeFreiraum } from '../freiraum.ts';
import { hindernisse } from '../hindernisse.ts';
import { Bau, stufeVon } from '../kit.ts';
import { bahnLook, donuts, geruest, regenbogenbruecke, ringe } from './bahn.ts';
import { eisbecher, haus, podiumsplatz, schokofall, startportal, torte } from './bauten.ts';
import { Gelaende } from './gelaende.ts';
import { leben, tribuenen } from './leben.ts';
import { BECKEN, BOGEN, F, PODIUM, SCHOKO } from './masse.ts';
import { stoffe, welt } from './stoffe.ts';

/** Häuser beiderseits der Startgeraden: [x, z, Drehung, Größe]. */
const DORF: [number, number, number, number][] = [[-52, 34, Math.PI, 1.25], [76, 32, Math.PI + 0.1, 1.2], [104, 42, Math.PI + 0.25, 1.5], [-46, -34, 0, 1.35], [-14, -40, 0.1, 1.6], [22, -34, -0.08, 1.15], [104, -38, -0.2, 1.4], [40, 62, Math.PI - 0.2, 1.7], [-20, 66, Math.PI + 0.15, 1.5], [60, -70, 0.15, 1.9]];

/** Zuckerland: Torte, Lolliwald und Schokoladenfall unter einem Himmel von Pfirsich bis Türkis. */
export async function zuckerland(track: Track, quality: Quality): Promise<Environment> {
  const s = stufeVon(quality), c = welt(), st = stoffe(c), g = new Gelaende(track, s), group = new THREE.Group(); group.name = 'zuckerland';
  const b = new Bau(s, (x, z) => (s ? `${x > 230 ? 'O' : 'W'}${z < -120 ? 'N' : z > 130 ? 'S' : 'M'}` : x > 230 ? 'O' : 'W')); b.boden = (x, z) => g.hoehe(x, z); b.sparsam = true;
  const { flammen } = torte(b, track); eisbecher(b); const fall = schokofall(b, st.fall); startportal(b, track, 0); tribuenen(b, track); regenbogenbruecke(b); donuts(b, track); const platz = podiumsplatz(b);
  DORF.slice(0, [7, 9, 10][s]).forEach(([x, z, ry, k], i) => haus(b, x, g.hoehe(x, z) - 0.2, z, ry, k, i));
  const [loop, , korken] = track.zones; geruest(b, track, loop.start + 4, loop.end - 4, g.frei, F.tuerkis); ringe(b, track, korken.start, korken.end);
  group.add(himmel(c, { wolken: 0xfff2f0, wolkenschatten: 0xe6a8cc }), g.netz(st.boden), g.schokolade(st.schoko), g.milch(st.milch), fall, ...leben(b, track, g, st, flammen));
  if (import.meta.env.DEV) { const f = pruefeFreiraum(track, b.teile); if (f.length) console.error('Freiraum verletzt: ' + JSON.stringify(f)); else console.info(`Freiraum frei: ${b.teile.length} Teile`); }
  group.add(...b.fertig(st.mats).map(m => genauSehen(m, 1)));
  const floorAt = (x: number, z: number): number => (Math.hypot(x - PODIUM.x, z - PODIUM.z) < 13.4 ? platz : Math.max(g.hoehe(x, z), g.ufer(x, z) > 0.5 ? SCHOKO.y : g.becken(x, z) > 0.4 ? BECKEN.y : -99));
  // Wo die Regenbögen tragen, stehen keine Pfeiler: Der Boden gilt dort als direkt unter der Bahn.
  const stuetze = (x: number, z: number, y: number): number => (Math.abs(x - BOGEN.x) < 9 && z > BOGEN.z0 + 20 && z < BOGEN.z1 - 14 && y > 15 ? y : floorAt(x, z));
  return {
    group, look: bahnLook(st, quality === 'ultra' ? 2 : +(s === 2), s === 0, stuetze), floorAt, blocked: hindernisse(b.teile.filter(t => t.name !== 'Wolke')),
    podium: { pos: new THREE.Vector3(PODIUM.x, platz, PODIUM.z), yaw: PODIUM.yaw }, night: false, toy: false,
    update(_dt, zeit) { c.zeit.value = zeit; },
    dispose() { group.traverse(o => { if (o instanceof THREE.InstancedMesh) o.dispose(); if (o instanceof THREE.Mesh) o.geometry.dispose(); }); c.dispose(); },
  };
}

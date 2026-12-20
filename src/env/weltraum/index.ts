import * as THREE from 'three';
import type { Track } from '../../../shared/track/track.ts';
import type { Environment, Quality } from '../../contracts.ts';
import { bahnAbstand, genauSehen } from '../comic/streuer.ts';
import { pruefeFreiraum } from '../freiraum.ts';
import { hindernisse } from '../hindernisse.ts';
import { Bau, stufeVon } from '../kit.ts';
import { bahnFuer, bahnLook, energieringe, milchstrasse, radMelden, radstation, sternentunnel, tore } from './bahn.ts';
import { weltall } from './himmel.ts';
import { asteroiden, aufMond, mondinsel, mutterschiff, planeten, saturnring, schwarzesLoch, station, verkehr } from './koerper.ts';
import { F, MOND, PODIUM, RAD, TIEFE } from './masse.ts';
import { stoffe, welt } from './stoffe.ts';

/** Weltraum: schwebende Glasbahn zwischen Planeten mit Gesichtern, Ringplanet, Schwarzem Loch und Raumstation. */
export async function weltraum(track: Track, quality: Quality): Promise<Environment> {
  const s = stufeVon(quality), c = welt(), st = stoffe(c), group = new THREE.Group(), b = new Bau(s, x => (x > 200 ? 'O' : 'W')), rad = new Bau(s); group.name = 'weltraum'; b.boden = rad.boden = () => -999; b.sparsam = rad.sparsam = true;
  bahnFuer(track); const korken = track.zones.filter(z => z.kind === 'loop' && track.def.pieces[track.piece[track.index(z.start + 5)]].tag?.startsWith('roehre')), frei = bahnAbstand(track), L = track.length;
  energieringe(b, korken[0]); sternentunnel(b, korken[1]); station(b); mutterschiff(b); verkehr(b, track); tore(b, [[L * 0.49, F.tuerkis], [L * 0.53, F.pink], [L * 0.565, F.gelb], [L * 0.245, F.pink]]); radMelden(b); radstation(rad);
  const drehrad = new THREE.Group(); drehrad.position.set(RAD.x, RAD.y, RAD.z); drehrad.add(...rad.fertig(st.mats));
  group.add(weltall(c, s > 0), planeten(b, st), saturnring(b, st), ...schwarzesLoch(b, st), mondinsel(b, st), milchstrasse(b, st), ...asteroiden(b, track, frei, st), drehrad);
  if (import.meta.env.DEV) { const f = pruefeFreiraum(track, b.teile); if (f.length) console.error('Freiraum verletzt: ' + JSON.stringify(f)); else console.info(`Freiraum frei: ${b.teile.length} Teile`); }
  const platz = MOND.y + 0.2, fest = hindernisse(b.teile); group.add(...b.fertig(st.mats).map(m => genauSehen(m, 1)));
  return {
    group, look: bahnLook(st, quality === 'ultra' ? 2 : +(s === 2), s === 0), floorAt: (x, z, y) => (y > MOND.y - 6 && aufMond(x, z) ? platz : TIEFE), blocked: fest,
    podium: { pos: new THREE.Vector3(PODIUM.x, platz, PODIUM.z), yaw: PODIUM.yaw }, night: false, toy: false,
    update(_dt, zeit) { c.zeit.value = zeit; drehrad.rotation.x = zeit * 0.12; },
    dispose() { group.traverse(o => { if (o instanceof THREE.InstancedMesh) o.dispose(); if (o instanceof THREE.Mesh) o.geometry.dispose(); }); c.dispose(); },
  };
}

import * as THREE from 'three';
import type { Track } from '../../../shared/track/track.ts';
import type { Environment, Quality } from '../../contracts.ts';
import { pruefeFreiraum } from '../freiraum.ts';
import { hindernisse } from '../hindernisse.ts';
import { Bau, stufeVon, type Mats } from '../kit.ts';
import { anlage } from './anlage.ts';
import { bahnLook, bankette, mauern, planken, tunnelBild } from './bahn.ts';
import { bruecke, looping, tunnel } from './bauwerke.ts';
import { Gelaende, PLAETZE, pruefeGelaende, TUNNEL } from './gelaende.ts';
import { himmel } from './himmel.ts';
import { klippe } from './klippe.ts';
import { leben } from './leben.ts';
import { meer } from './meer.ts';
import { SONNE } from './sonne.ts';
import { betonStoff, bodenStoff, lackStoff, LAMPEN, Vorrat } from './stoffe.ts';

/** Instanzen eines Teils, fertig eingestellt. */
export function viele(name: string, g: THREE.BufferGeometry, m: THREE.Material, orte: THREE.Matrix4[], farben?: THREE.Color[], schatten = true): THREE.InstancedMesh {
  const im = new THREE.InstancedMesh(g, m, orte.length); orte.forEach((x, i) => im.setMatrixAt(i, x)); farben?.forEach((c, i) => im.setColorAt(i, c)); im.name = name; im.castShadow = schatten; im.receiveShadow = true; im.matrixAutoUpdate = false; im.computeBoundingSphere(); return im;
}

/** Küstenring: Rennstrecke in echter Größe über dem Meer, kurz vor Sonnenuntergang. */
export async function kuestenring(track: Track, quality: Quality): Promise<Environment> {
  const s = stufeVon(quality), v = new Vorrat(s), g = new Gelaende(track, s), group = new THREE.Group(); group.name = 'kuestenring';
  const boden = bodenStoff(v), rauschen = v.bild('rauschen'), kuppel = himmel(rauschen), see = meer(g, v.bild('wasser'), rauschen), tb = tunnelBild(v, g);
  const farbe = lackStoff(v), wand = betonStoff(v, tb), bild = v.std({ map: v.bild('tafeln', true, { einmal: true, groesse: s ? 2048 : 1024 }), vertexColors: true, roughness: 0.55 });
  const glas = v.merke(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.5, depthWrite: false })), leucht = v.merke(new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(3.2, 3.2, 3.2) }));
  const mats: Mats = { farbe, wand, bild, glas, leucht, holz: farbe, stoff: farbe, buch: bild, bett: farbe, vorhang: farbe };
  const b = new Bau(s, (x, z) => (z > 190 ? 'S' : x > 190 ? 'O' : !s ? 'W' : z < -100 ? 'N' : x > 40 ? 'M' : 'W')); b.boden = (x, z) => g.hoehe(x, z); b.sparsam = true;

  group.add(...g.netze(boden), ...klippe(g, boden), ...bankette(track, boden, s, g), see, kuppel);
  mauern(b, track); const pfosten = planken(b, track, g); bruecke(b, track, g); const lampen = tunnel(b, track, g); looping(b, track, g); const orte = anlage(b, track, g), le = leben(v, g, orte, boden);
  group.add(...le.netze);
  if (import.meta.env.DEV) { const h = pruefeGelaende(g), f = pruefeFreiraum(track, b.teile); if (h.length) console.error('Gelände ragt in die Bahn: ' + JSON.stringify(h.slice(0, 8))); if (f.length) console.error('Freiraum verletzt: ' + JSON.stringify(f)); else console.info(`Freiraum frei: ${b.teile.length} Teile`); }
  const netze = b.fertig(mats); group.add(...netze);
  group.add(viele('pfosten', new THREE.BoxGeometry(0.12, 1.4, 0.16), v.std({ color: 0x6f7478, metalness: 0.7, roughness: 0.6 }), pfosten));
  group.add(viele('tunnellampen', new THREE.BoxGeometry(0.5, 0.14, 3.4), v.merke(new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 6.4, 3.7) })), lampen, undefined, false));
  // Der Berg lässt Licht durch, weil nur abgewandte Flächen Schatten werfen; ein unsichtbarer Klotz über der Röhre hält die Sonne draußen.
  const deckel = new THREE.Mesh(new THREE.BoxGeometry(23, 22, TUNNEL.z1 - TUNNEL.z0 - 1).translate(TUNNEL.x, 0, (TUNNEL.z0 + TUNNEL.z1) / 2), v.merke(new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, shadowSide: THREE.DoubleSide })));
  { const p = deckel.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, g.tunnelHoehe(p.getZ(i)) + (p.getY(i) > 0 ? 16 : -2)); } deckel.name = 'tunneldeckel'; deckel.castShadow = true; group.add(deckel);
  // Lampenschein auf den Autos im Tunnel: ein Licht, das von Lampe zu Lampe mitwandert. Bleibt immer an, damit sich keine Shader ändern.
  const schein = new THREE.PointLight(0xffc98c, 0, 34, 1.4); schein.position.set(TUNNEL.x, 40, 262); group.add(schein);

  const floorAt = (x: number, z: number, y: number): number => g.imTunnel(x, z) && y < g.tunnelHoehe(z) + 14 ? g.tunnelHoehe(z) - 0.1 : Math.max(g.hoehe(x, z), -0.35);
  const fest = hindernisse(b.teile), blocked = (x: number, y: number, z: number): boolean => {
    if (z > TUNNEL.z0 - 0.5 && z < TUNNEL.z1 + 0.5 && Math.abs(x - TUNNEL.x) < 14 && y < g.tunnelHoehe(z) + 15) return Math.abs(x - TUNNEL.x) > 9.2 || y > g.tunnelHoehe(z) + 12.4;
    return fest(x, y, z);
  };
  const look = bahnLook(v, track, tb, floorAt); // vor dem Warten, damit auch die Bilder der Bahn da sind
  await v.bereit();
  return {
    group, look, floorAt, blocked, podium: { pos: new THREE.Vector3(PLAETZE.podium.x, 12, PLAETZE.podium.z), yaw: Math.atan2(-SONNE[2], -SONNE[0]) + 0.2 }, night: false, toy: false,
    update(_dt, zeit, camera) {
      see.material.uniforms.uZeit.value = kuppel.material.uniforms.uZeit.value = zeit;
      const p = camera.position, drin = g.imTunnel(p.x, p.z) && p.y < g.tunnelHoehe(p.z) + 13; schein.intensity = drin ? 80 : 0; le.zeit.value = zeit; le.schaukeln(zeit); for (const n of le.nah) n.o.visible = (n.x - p.x) ** 2 + (n.z - p.z) ** 2 < n.r * n.r && p.y < 130;
      if (drin) { const e = camera.matrixWorld.elements, z = p.z - e[10] * 8, k = (z - TUNNEL.z0) / LAMPEN.abstand; schein.position.set(TUNNEL.x, g.tunnelHoehe(z) + 10.5, TUNNEL.z0 + (Math.floor(k) + 0.5) * LAMPEN.abstand + ((k % 1) - 0.5) * 3); }
    },
    dispose() { group.traverse(o => { if (o instanceof THREE.InstancedMesh) o.dispose(); if (o instanceof THREE.Mesh) o.geometry.dispose(); }); see.material.uniforms.tKueste.value.dispose(); see.material.dispose(); kuppel.material.dispose(); v.dispose(); },
  };
}

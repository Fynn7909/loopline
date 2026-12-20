import * as THREE from 'three';
import type { Track } from '../../shared/track/track.ts';
import type { CreateEnvironment, Environment, Quality } from '../contracts.ts';
import type { TrackLook } from '../render/trackmesh.ts';
import { stufeVon } from './kit.ts';

/** Einfache Fläche für Strecken, die noch keine eigene Umgebung haben. */
function flaeche(): Environment {
  const group = new THREE.Group(), std = (color: number, roughness = 0.6, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness }), grund = std(0xa89a88, 0.9);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), grund); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.45; floor.receiveShadow = true; group.add(floor);
  const look: TrackLook = { surface: std(0x2b2c30, 0.7), side: std(0x3a3b40), rail: std(0xc8ccd2, 0.3, 1), line: std(0xf2f0ea), curbA: std(0xd8402f), support: std(0x55585f), guard: std(0xe6e3dc), thickness: 0.45, floorAt: () => -0.45, supports: true };
  return {
    group, look, floorAt: () => -0.45, podium: { pos: new THREE.Vector3(0, -0.45, -60), yaw: Math.PI / 2 }, night: false, toy: true, update() {},
    dispose() { floor.geometry.dispose(); grund.dispose(); for (const m of [look.surface, look.side, look.rail, look.line, look.curbA, look.support, look.guard!]) m.dispose(); },
  };
}

/**
 * Neue Strecke: Datei `strecken/<strecken-id>.ts` mit `export const umgebung = (track, quality) => Promise<Environment>` anlegen.
 * Sie wird von selbst gefunden und erst geladen, wenn die Strecke gebraucht wird.
 */
type Bauen = (track: Track, quality: Quality) => Promise<Environment>;
const DATEIEN = import.meta.glob<{ umgebung: Bauen }>('./strecken/*.ts');
export const createEnvironment: CreateEnvironment = async (id, track, quality) => {
  const lade = DATEIEN[`./strecken/${id}.ts`]; return lade ? (await lade()).umgebung(track, quality) : flaeche();
};

/** Bilder, die nur diese Strecke braucht; alles andere liegt vom Menüzimmer schon im Cache. Fehlt hier eins, lädt es erst beim Rennstart. */
const EIGENE: Record<string, string[]> = {
  wohnzimmer: ['aussicht_col', 'bilder_col', 'buecher_col', 'looping_col', 'putz_col', 'teppich_col'],
  kuestenring: ['asphalt', 'beton', 'fels', 'gras_col', 'gras_nrm', 'kies', 'laub', 'nadeln', 'rauschen', 'sand', 'wasser'],
};
/** Dateien einer Strecke im Hintergrund holen, ohne etwas zu bauen: Das Bauen hält das Bild an und gehört hinter das Ladebild. */
export function vorladen(id: string, quality: Quality): void {
  void DATEIEN[`./strecken/${id}.ts`]?.().catch(() => {});
  const s = stufeVon(quality), kueste = id === 'kuestenring', hole = (pfad: string) => { new Image().src = `${import.meta.env.BASE_URL}textures/env/${pfad}.webp`; };
  for (const n of EIGENE[id] ?? []) hole(`${kueste ? 'kueste' : id}/${(kueste ? [512, 1024, 1024] : [512, 1024, 2048])[s]}/${n}`);
  if (kueste) hole(`kueste/${s ? 2048 : 1024}/tafeln`);
}

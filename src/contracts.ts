/**
 * Verbindungen zwischen den Bereichen. Wer Autos, Umgebungen, Effekte, Ton oder Menü baut,
 * hält sich an diese Schnittstellen und ändert sie nicht ohne Absprache.
 */
import type * as THREE from 'three';
import type { Car, SimEvent } from '../shared/sim.ts';
import type { Welt } from '../shared/chaos.ts';
import type { Stand } from '../shared/freischalten.ts';
import type { CarId, Deko, Modus, PlayerInfo, RaceEvent, RoomInfo, Staerke, Standing } from '../shared/protocol.ts';
import type { Track } from '../shared/track/track.ts';
import type { CarPose } from './render/pose.ts';
import type { TrackLook } from './render/trackmesh.ts';

export type Quality = 'niedrig' | 'mittel' | 'hoch' | 'ultra';
export const QUALITIES: Quality[] = ['niedrig', 'mittel', 'hoch', 'ultra'];
export interface Settings { quality: Quality; music: number; effects: number; shake: number; sensitivity: number }

// ---------- Autos (src/cars/) ----------
export interface CarFrame {
  /** Gefahrene Strecke in diesem Bild (für die Räder), Lenkwinkel in rad. */
  roll: number; steer: number;
  brake: number; throttle: number; speed: number;
  headlights: boolean;
  /** Man sitzt gerade im Auto. */
  cockpit: boolean;
  dt: number;
}
/** vorn = +X, oben = +Y, rechts = +Z. Ursprung auf der Fahrbahn, Autmitte. Etwa 4,4 lang, höchstens 2,0 breit. */
export interface CarModel {
  root: THREE.Object3D;
  /** Fahrerauge relativ zum Ursprung. */
  eye: THREE.Vector3;
  setColor(hex: string): void;
  /** Lack, Felgen und Aufkleber aus der Garage (Nummern aus TEILE in shared/freischalten.ts). Unbekannte Nummer = Standard. */
  setDeko(d: Deko): void;
  update(f: CarFrame): void;
  dispose(): void;
}
export type CreateCar = (id: CarId, color: string, quality: Quality) => Promise<CarModel>;

// ---------- Umgebungen (src/env/) ----------
export interface Environment {
  group: THREE.Group;
  look: TrackLook;
  /** Höhe der obersten Fläche unter (x, y, z): Boden, Tischplatte, Teppich … */
  floorAt(x: number, z: number, y: number): number;
  /** Steht an diesem Punkt etwas Festes (Möbel, Spielzeug, Wand)? Daran prallen Autos beim Abflug ab. */
  blocked?(x: number, y: number, z: number): boolean;
  /** Ort für das Siegerpodest, ebene Fläche mit etwa 16 × 16 Platz. `yaw`: Richtung, in die das Podest schaut. */
  podium: { pos: THREE.Vector3; yaw: number };
  /** Scheinwerfer an? */
  night: boolean;
  /** Spielzeugstrecke (Tiefenunschärfe) oder echte Größe. */
  toy: boolean;
  /** Pro Bild: Fernseher flackern, Wasser, Vorhänge … */
  update(dt: number, time: number, camera: THREE.Camera): void;
  dispose(): void;
}
export type CreateEnvironment = (id: string, track: Track, quality: Quality) => Promise<Environment>;

// ---------- Licht und Bild (src/fx/) ----------
export interface Lighting { update(dt: number, time: number, focus: THREE.Vector3, camera: THREE.Camera, /** Menü: es bewegt sich kaum etwas. */ ruhig: boolean): void; dispose(): void }
/** Setzt Himmel, Umgebungslicht, Lampen und Schatten für eine Umgebung in die Szene. */
export type CreateLighting = (id: string, scene: THREE.Scene, renderer: THREE.WebGLRenderer, quality: Quality, track: Track) => Lighting;
export interface FrameInfo {
  dt: number; time: number;
  /** Abstand, auf den scharf gestellt wird. */
  focus: number; toy: boolean;
  /** 0…1, für dezente Bewegungsunschärfe. */
  speed: number;
  /** 0 = scharf, 1 = Menü-Hintergrund, weich verwischt. */
  blur: number;
}
export interface Pipeline { setScene(id: string): void; setQuality(q: Quality): void; resize(w: number, h: number, ratio: number): void; render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, f: FrameInfo): void; dispose(): void }

export interface FxCar { car: Car; pose: CarPose; color: string; active: boolean }
/** Zustand der Chaos-Strecke für das Zeichnen. `uhr` = Ticks seit Grün mit Bruchteil, `nach` = Sekunden seit dem letzten Stand der `welt` (Raketen so weit vorausrechnen). */
export interface ChaosBild { track: Track; uhr: number; welt: Welt | null; nach: number }
/** Kisten, Raketen, Ölflecken, fallende Brocken und Zeichen am Auto (Schild, Turbo, Geist …). src/fx/chaos/ */
export interface ChaosFx { group: THREE.Object3D; event(e: SimEvent, cars: FxCar[]): void; update(dt: number, b: ChaosBild, cars: FxCar[], camera: THREE.Camera, env: Environment): void; dispose(): void }
export type CreateChaosFx = (track: Track, quality: Quality) => Promise<ChaosFx>;
export interface Fx { event(e: SimEvent, cars: FxCar[]): void; update(dt: number, cars: FxCar[], camera: THREE.Camera, env: Environment): void; setQuality(q: Quality): void; dispose(): void }

// ---------- Ton (src/audio/) ----------
export type UiSound = 'tap' | 'back' | 'ready' | 'join' | 'leave' | 'start' | 'error' | 'toggle';
export interface AudioCar { car: Car; pose: CarPose; me: boolean; active: boolean }
export interface GameAudio {
  /** Erst nach dem ersten Klick oder Tippen aufrufen. */
  unlock(): void;
  volumes(music: number, effects: number): void;
  /** 'menu' oder eine Strecken-ID; null = still. */
  scene(id: string | null): void;
  ui(s: UiSound): void;
  /** Rote Lampe n (1…3), 'go' = Grün. */
  light(n: number | 'go'): void;
  /** `last`: Mit diesem `lap`-Ereignis beginnt die letzte Runde. */
  event(e: RaceEvent, me: boolean, pose: CarPose, last?: boolean): void;
  /** `slow` 1 = normal, kleiner = Zeitlupe. */
  update(dt: number, cars: AudioCar[], camera: THREE.Camera, slow: number): void;
}

// ---------- Oberfläche (src/ui/) ----------
export interface UiActions {
  create(): void; join(code: string): void; leave(): void;
  profile(p: { name?: string; car?: CarId; color?: string; deko?: Deko }): void;
  ready(on: boolean): void; host(o: { track?: string; laps?: number; modus?: Modus; cup?: boolean }): void; bot(slot: number, staerke: Staerke | null): void; start(): void;
  again(on: boolean): void; toLobby(): void;
  settings(s: Settings): void;
  sound(s: UiSound): void;
  /** Touch-Knöpfe. */
  touch(o: { throttle?: number; brake?: number }): void; lane(dir: number): void; item(): void; camera(): void;
}
export interface Hud {
  place: number; count: number; lap: number; laps: number; time: number; best: number | null; kmh: number;
  /** 0…1 Nähe zum Abflug. */
  danger: number;
  crashed: boolean; finished: boolean; stalled: boolean; camera: string;
  /** Karte: Anteil der Runde 0…1 je Spieler. */
  dots: { at: number; color: string; me: boolean }[];
  /** Startplätze in der Reihenfolge des Rennens, Führender zuerst. */
  order: number[];
  /** Nur im Chaos-Modus, sonst null: `item` 0 = leer, `wurf` = Auslosung läuft noch. Wirkungen mit Restzeit 0…1. */
  chaos: { item: number; menge: number; wurf: boolean; turbo: number; schild: number; haftung: number; blitz: number; oel: number; geist: number } | null;
}
export interface ResultRow extends Standing { name: string; color: string; car: CarId; deko: Deko; me: boolean }
export type Screen = 'menu' | 'lobby' | 'intro' | 'race' | 'results';
export interface Ui {
  show(s: Screen): void;
  /** Verbindungsaufbau läuft / fehlgeschlagen. */
  busy(on: boolean): void; error(text: string): void; toast(text: string): void;
  connection(s: 'online' | 'reconnecting' | 'lost'): void;
  room(r: RoomInfo, you: number): void;
  intro(track: string, laps: number, players: PlayerInfo[]): void;
  /** -1 = Ampel aus, 0…3 rote Lampen, 4 = Grün. */
  lights(n: number): void;
  map(track: Track): void;
  hud(h: Hud): void;
  results(rows: ResultRow[]): void;
  /** Stand der Garage, beim Start und nach jedem Rennen. `neu` = gerade freigeschaltet, z. B. „Metallic-Lack“. */
  stand(s: Stand, neu: string[]): void;
  /** Große kurze Meldung: „Frühstart!“, „Letzte Runde“. */
  banner(text: string, tone?: 'good' | 'bad' | 'plain'): void;
  /** Eigener Zieleinlauf: Platz und Gesamtzeit. */
  finish(place: number, time: number): void;
  /** Pro Bild vor dem Zeichnen: bewegt Menüs und Rennanzeige, stellt in den Menüs die Kamera. Liefert den Punkt, auf den scharf gestellt wird. */
  frame(dt: number): THREE.Vector3;
  /** Pro Bild nach dem Zeichnen: legt die Rennanzeige über das Bild. */
  overlay(): void;
  /** Ladebild zeigen oder wegnehmen. */
  cover(on: boolean): void;
  /** Esc im Rennen. */
  toggleMenu(): void;
  /** Liegt gerade ein Menü über dem Spiel? Dann fährt das Auto nicht mit. */
  readonly menuOpen: boolean;
  /** Grafikstufe wurde automatisch gewählt. */
  quality(q: Quality): void;
}

import { untergrund } from '../fx/untergrund.ts';
import * as THREE from 'three';
import { createCar } from '../cars/index.ts';
import type { CarModel, ChaosFx, Environment, Fx, FxCar, Lighting, Pipeline, Quality } from '../contracts.ts';
import type { Welt } from '../../shared/chaos.ts';
import type { CarId, Deko } from '../../shared/protocol.ts';
import { DRIVE } from '../../shared/config.ts';
import type { Car, SimEvent } from '../../shared/sim.ts';
import { getTrack } from '../../shared/track/defs.ts';
import { newFrame, type Track } from '../../shared/track/track.ts';
import { createEnvironment } from '../env/index.ts';
import { createChaosFx } from '../fx/chaos/index.ts';
import { createFx, createLighting, createPipeline } from '../fx/index.ts';
import { CameraRig } from './camera.ts';
import { CarMarks } from './marks.ts';
import { carPose, newPose, type CarPose } from './pose.ts';
import { buildTrackMesh } from './trackmesh.ts';

export interface CarLook { car: CarId; color: string; deko?: Deko }
const SERIE: Deko = { lack: 0, felge: 0, aufkleber: 0 }, gleich = (a: Deko = SERIE, b: Deko = SERIE): boolean => a.lack === b.lack && a.felge === b.felge && a.aufkleber === b.aufkleber;
const RATIO: Record<Quality, number> = { niedrig: 0.75, mittel: 1.25, hoch: 1.5, ultra: 2 };
const F = newFrame();

/** Hält Szene, Strecke, Autos und Kamera zusammen. Kennt weder Netz noch Menü. */
export class View {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(60, 1, 0.12, 3000);
  readonly rig = new CameraRig(this.camera);
  readonly poses: CarPose[] = [0, 1, 2, 3].map(newPose);
  track!: Track; env!: Environment;
  trackId = '';
  quality: Quality;
  time = 0;
  /** Zusätzliche Auflösungsskala, regelt Ruckler aus. */
  scale = 1;
  private models: (CarModel | null)[] = [null, null, null, null];
  private looks: (CarLook | null)[] = [null, null, null, null];
  private lighting: Lighting | null = null; private pipeline: Pipeline; private fx: Fx; private trackMesh: THREE.Group | null = null;
  private fxCars: FxCar[] = []; private podium: THREE.Group | null = null; private podiumCars: CarModel[] = [];
  private marks = new CarMarks();
  private loading: Promise<void> = Promise.resolve();
  private lastS = [0, 0, 0, 0];
  private v = new THREE.Vector3(); private w = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement, quality: Quality) {
    this.quality = quality;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    this.renderer.shadowMap.enabled = true; this.renderer.debug.checkShaderErrors = import.meta.env.DEV; // Das Nachfragen kostet beim Rennstart fast eine halbe Sekunde.
    this.pipeline = createPipeline(this.renderer); this.pipeline.setQuality(quality);
    this.fx = createFx(this.scene); this.fx.setQuality(quality);
    this.scene.add(this.camera, this.marks.group);
    addEventListener('resize', () => this.resize()); this.resize();
  }
  resize(): void {
    const w = innerWidth, h = innerHeight;
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.pipeline.resize(w, h, Math.min(devicePixelRatio, RATIO[this.quality]) * this.scale);
  }
  /** Zwei Bilder hinter dem Ladebild, auch mit allem außerhalb des Blickfelds: Shader und Texturen sind dann da und die Kamerafahrt ruckelt nicht. */
  aufwaermen(bild: () => void): void {
    const l: THREE.Object3D[] = []; this.scene.traverse(o => { if (o.frustumCulled) { o.frustumCulled = false; l.push(o); } });
    try { bild(); bild(); } finally { for (const o of l) o.frustumCulled = true; }
  }
  /** Reine Rechenzeit eines Bildes in Millisekunden, unabhängig von der Bildrate des Monitors. */
  messen(bild: () => void): number {
    const gl = this.renderer.getContext(), p = new Uint8Array(4), z: number[] = [];
    for (let i = 0; i < 18; i++) { const a = performance.now(); bild(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); if (i >= 6) z.push(performance.now() - a); if (z.reduce((x, y) => x + y, 0) > 1500) break; }
    return z.sort((a, b) => a - b)[z.length >> 1];
  }
  async setQuality(q: Quality): Promise<void> {
    if (q === this.quality) return;
    this.quality = q; this.pipeline.setQuality(q); this.fx.setQuality(q); this.resize();
    const id = this.trackId, looks = [...this.looks]; this.trackId = ''; this.looks = [null, null, null, null];
    if (id) await this.load(id);
    await this.setCars(looks); if (this.chaos) await this.setChaos(true);
  }

  load(id: string): Promise<void> { return this.loading = this.loading.then(() => this.loadNow(id), () => this.loadNow(id)); }
  private async loadNow(id: string): Promise<void> {
    if (id === this.trackId) return;
    const track = getTrack(id), env = await createEnvironment(id, track, this.quality);
    this.hidePodium();
    if (this.trackMesh) { this.scene.remove(this.trackMesh, this.env.group); this.trackMesh.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); if (o instanceof THREE.InstancedMesh) o.dispose(); }); this.env.dispose(); this.lighting?.dispose(); }
    this.track = track; this.env = env; this.trackId = id;
    this.trackMesh = buildTrackMesh(track, env.look);
    this.scene.add(env.group, this.trackMesh);
    this.lighting = createLighting(id, this.scene, this.renderer, this.quality, track);
    this.pipeline.setScene(id);
    this.rig.blocked = env.blocked; this.rig.overview.points = Array.from({ length: 90 }, (_, k) => { const i = Math.floor(k / 90 * track.n) * 3; return new THREE.Vector3(track.p[i], track.p[i + 1], track.p[i + 2]); });
    const box = new THREE.Box3(); for (let i = 0; i < track.n; i += 8) box.expandByPoint(this.v.set(track.p[i * 3], track.p[i * 3 + 1], track.p[i * 3 + 2]));
    box.getCenter(this.rig.overview.center); this.rig.overview.radius = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2;
    this.rig.overview.yaw = box.max.z - box.min.z > box.max.x - box.min.x ? 0.22 : Math.PI / 2 - 0.22;
    this.rig.snap();
  }

  async setCars(looks: (CarLook | null)[]): Promise<void> {
    await Promise.all(looks.map(async (l, i) => {
      const old = this.looks[i];
      if (l && old && l.car === old.car) { if (l.color !== old.color) this.models[i]?.setColor(l.color); if (!gleich(l.deko, old.deko)) this.models[i]?.setDeko(l.deko ?? SERIE); this.looks[i] = { ...l }; return; }
      this.looks[i] = l ? { ...l } : null;
      const want = this.looks[i], m = l ? await createCar(l.car, l.color, this.quality) : null;
      if (this.looks[i] !== want) { m?.dispose(); return; }
      const was = this.models[i]; if (was) { this.scene.remove(was.root); was.dispose(); }
      this.models[i] = m; if (m) { m.setColor(want!.color); m.setDeko(want!.deko ?? SERIE); m.root.visible = false; this.scene.add(m.root); }
    }));
  }

  /** Keine Autos, keine Spuren: Menü. */
  async empty(): Promise<void> { this.chaosWeg(); this.fxCars = []; this.marks.hide(); await this.setCars([null, null, null, null]); this.fxCars = []; }
  event(e: SimEvent): void { this.fx.event(e, this.fxCars); this.chaos?.event(e, this.fxCars); }
  private chaos: ChaosFx | null = null; private chaosNr = 0;
  private chaosWeg(): void { this.chaosNr++; this.chaos?.dispose(); this.chaos = null; }
  /** Kisten, Gefahren und Geschosse für das nächste Rennen aufbauen oder wegräumen. */
  async setChaos(an: boolean): Promise<void> {
    this.chaosWeg(); if (!an) return;
    const n = this.chaosNr, c = await createChaosFx(this.track, this.quality);
    if (n !== this.chaosNr) { c.dispose(); return; } this.chaos = c; this.scene.add(c.group);
  }
  chaosBild(dt: number, uhr: number, welt: Welt | null, nach: number): void { this.chaos?.update(dt, { track: this.track, uhr, welt, nach }, this.fxCars, this.camera, this.env); }

  /** Boden samt Fahrbahn, damit Autos beim Abflug nicht in die Bahn einsinken. */
  private ground = (x: number, z: number, y: number): number => untergrund(this.env, x, z, y);
  /** Autos hinstellen. `me` = -1, wenn man nur zuschaut. */
  place(prev: readonly Car[], cur: readonly Car[], alpha: number, dt: number, me: number): void {
    for (let i = 0; i < 4; i++) {
      const m = this.models[i], c = cur[i], p = carPose(this.track, prev[i], c, alpha, this.ground, this.poses[i], this.env.blocked);
      this.fxCars[i] = { car: c, pose: p, color: this.looks[i]?.color ?? '#888888', active: !!m && c.active };
      if (!m) continue;
      m.root.visible = c.active && (!p.ghost || c.geist > 0 || me === i || Math.floor(this.time * 12) % 2 === 0 || c.ghost > 50);
      m.root.position.copy(p.pos); m.root.quaternion.copy(p.quat);
      const s = prev[i].s + (c.s - prev[i].s) * alpha, d = s - this.lastS[i]; this.lastS[i] = s;
      m.update({ roll: Math.abs(d) < 10 ? d : 0, steer: -c.slip * 0.8 + p.steer * 0.35, brake: c.brake, throttle: c.throttle, speed: p.speed, headlights: this.env.night, cockpit: me === i && this.rig.mode === 'cockpit' && !p.crashed, dt });
    }
    if (me >= 0 && this.models[me]) this.rig.eye.copy(this.models[me].eye);
    this.marks.update(this.fxCars, me, me >= 0 && this.rig.mode === 'sky', this.camera);
  }

  render(dt: number, o: { blur?: number; focus?: THREE.Vector3; speed?: number; time?: number } = {}): void {
    this.time += dt;
    const focus = o.focus ?? this.v.copy(this.camera.position).addScaledVector(this.camera.getWorldDirection(this.w), 25);
    this.camera.updateMatrixWorld();
    if (o.blur) this.marks.hide();
    this.env.update(dt, this.time, this.camera); this.lighting?.update(dt, this.time, focus, this.camera, o.speed === undefined);
    this.fx.update(dt, this.fxCars, this.camera, this.env);
    this.pipeline.render(this.scene, this.camera, { dt, time: this.time, focus: Math.max(0.6, this.camera.position.distanceTo(focus)), toy: this.env.toy, speed: o.speed ?? 0, blur: o.blur ?? 0 });
  }

  // ---------- Kamerafahrten ----------
  /** Kamerafahrt vor dem Start, `u` 0…1. Endet weich hinter dem eigenen Auto. */
  introFlight(u: number, dt: number, me: number, car: Car): void {
    const L = this.track.length, cam = this.camera; cam.up.set(0, 1, 0);
    if (u < 0.72) {
      const k = u / 0.72, part = k < 0.5 ? 0 : 1, x = part ? (k - 0.5) * 2 : k * 2, o = this.rig.overview;
      if (part === 0) {
        // Im Zimmer über der Decke bleiben (von außen unsichtbar), sonst steckt die Kamera in Wand oder Schrank.
        const a = 0.4 + x * 0.9, innen = this.env.toy, r = o.radius * (innen ? 1.05 - x * 0.2 : 1.5 - x * 0.25), h = o.radius * (innen ? 1.25 - x * 0.2 : 0.85 - x * 0.25);
        cam.position.set(o.center.x + Math.cos(a) * r, o.center.y + h, o.center.z + Math.sin(a) * r); cam.lookAt(o.center); this.fov(46);
      } else {
        const z = this.track.zones[0], s = z ? z.start - 80 + x * 55 : L * 0.4 + x * 90, f = this.track.frame(s, F);
        cam.position.set(f.px - f.rx * 34, f.py + 17 - x * 4, f.pz - f.rz * 34); const g = this.track.frame(z ? (z.start + z.end) / 2 : s + 40, F);
        cam.lookAt(g.px, g.py * 0.6, g.pz); this.fov(50);
      }
      return;
    }
    const k = (u - 0.72) / 0.28, e = k * k * (3 - 2 * k), p = this.poses[me];
    this.rig.snap(); this.rig.update(dt, p, car, 0, 0);
    const a = (1 - e) * 2.4;
    this.v.copy(cam.position).sub(p.pos).applyAxisAngle(p.up, a).multiplyScalar(1 + (1 - e) * 0.5).add(p.pos); cam.position.copy(this.v);
    cam.lookAt(this.w.copy(p.pos).addScaledVector(p.fwd, 5.5 * e).addScaledVector(p.up, 1.2));
  }
  /** Zieleinlauf: seitlich an der Linie, schwenkt mit dem Auto. */
  finishCam(me: number, t: number): void {
    const p = this.poses[me], f = this.track.frame(4, F), cam = this.camera;
    cam.position.set(f.px + f.rx * -9.2 + f.tx * (8 + t * 2), f.py + 1.5 + t * 0.5, f.pz + f.rz * -9.2 + f.tz * (8 + t * 2)); cam.up.set(0, 1, 0);
    cam.lookAt(this.w.copy(p.pos).addScaledVector(p.up, 0.6)); this.fov(34);
  }
  private fov(x: number): void { if (Math.abs(this.camera.fov - x) > 0.01) { this.camera.fov = x; this.camera.updateProjectionMatrix(); } }

  // ---------- Siegerpodest ----------
  async showPodium(top: CarLook[]): Promise<void> {
    this.hidePodium();
    const g = this.podium = new THREE.Group(), { pos, yaw } = this.env.podium; g.position.copy(pos); g.rotation.y = -yaw; this.scene.add(g);
    const heights = [2.2, 1.45, 0.9], xs = [0, -6.2, 6.2];
    const base = new THREE.MeshPhysicalMaterial({ color: 0x1d1c1f, roughness: 0.35, clearcoat: 0.6 }), tops = [0xd8a43a, 0xb9bec6, 0xb0713f].map(c => new THREE.MeshStandardMaterial({ color: c, metalness: 1, roughness: 0.28 }));
    for (let i = 0; i < Math.min(3, top.length); i++) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(3.05, 3.2, heights[i], 64), base); b.position.set(0, heights[i] / 2, xs[i]); b.castShadow = b.receiveShadow = true;
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(3.08, 3.08, 0.1, 64, 1, true), tops[i]); ring.position.set(0, heights[i] - 0.1, xs[i]); g.add(b, ring);
    }
    const cars = await Promise.all(top.slice(0, 3).map(l => createCar(l.car, l.color, this.quality)));
    if (this.podium !== g) { cars.forEach(c => c.dispose()); return; }
    cars.forEach((c, i) => { c.setColor(top[i].color); c.setDeko(top[i].deko ?? SERIE); c.root.position.set(0, heights[i], xs[i]); c.root.rotation.y = i === 0 ? 0.35 : i === 1 ? 0.6 : 0.1; g.add(c.root); }); this.podiumCars = cars;
  }
  /** Autos auf dem Podest: Räder leicht eingeschlagen. */
  podiumTick(dt: number): void { this.podiumCars.forEach(c => c.update({ roll: 0, steer: 0.25, brake: 0, throttle: 0, speed: 0, headlights: false, cockpit: false, dt })); }
  hidePodium(): void { const alt = this.podium; this.podium = null; if (alt) { this.scene.remove(alt); for (const o of alt.children) if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } } this.podiumCars.forEach(c => c.dispose()); this.podiumCars = []; }
  get ready(): boolean { return !!this.trackId; }
  static readonly gravity = DRIVE.gravity;
}

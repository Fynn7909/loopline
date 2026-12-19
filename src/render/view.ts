import { untergrund } from '../fx/untergrund.ts';
import * as THREE from 'three';
import { createCar } from '../cars/index.ts';
import type { CarModel, Environment, Fx, FxCar, Lighting, Pipeline, Quality } from '../contracts.ts';
import type { CarId } from '../../shared/protocol.ts';
import { DRIVE } from '../../shared/config.ts';
import type { Car, SimEvent } from '../../shared/sim.ts';
import { getTrack } from '../../shared/track/defs.ts';
import { newFrame, type Track } from '../../shared/track/track.ts';
import { createEnvironment } from '../env/index.ts';
import { createFx, createLighting, createPipeline } from '../fx/index.ts';
import { CameraRig } from './camera.ts';
import { CarMarks } from './marks.ts';
import { carPose, newPose, type CarPose } from './pose.ts';
import { buildTrackMesh } from './trackmesh.ts';

export interface CarLook { car: CarId; color: string }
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
    this.renderer.shadowMap.enabled = true;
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
    await this.setCars(looks);
  }

  load(id: string): Promise<void> { return this.loading = this.loading.then(() => this.loadNow(id), () => this.loadNow(id)); }
  private async loadNow(id: string): Promise<void> {
    if (id === this.trackId) return;
    const track = getTrack(id), env = await createEnvironment(id, track, this.quality);
    this.hidePodium(); const stand = this.stand?.look; void this.showGarage(null);
    if (this.trackMesh) { this.scene.remove(this.trackMesh, this.env.group); this.trackMesh.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); if (o instanceof THREE.InstancedMesh) o.dispose(); }); this.env.dispose(); this.lighting?.dispose(); }
    this.track = track; this.env = env; this.trackId = id;
    this.trackMesh = buildTrackMesh(track, env.look);
    this.scene.add(env.group, this.trackMesh);
    this.lighting = createLighting(id, this.scene, this.renderer, this.quality, track);
    this.pipeline.setScene(id);
    this.rig.blocked = env.blocked; this.rig.overview.points = Array.from({ length: 90 }, (_, k) => { const i = Math.floor(k / 90 * track.n) * 3; return new THREE.Vector3(track.p[i], track.p[i + 1], track.p[i + 2]); });
    const box = new THREE.Box3(); for (let i = 0; i < track.n; i += 8) box.expandByPoint(this.v.set(track.p[i * 3], track.p[i * 3 + 1], track.p[i * 3 + 2]));
    box.getCenter(this.rig.overview.center); this.rig.overview.radius = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2;
    if (stand) void this.showGarage(stand);
    this.rig.overview.yaw = box.max.z - box.min.z > box.max.x - box.min.x ? 0.22 : Math.PI / 2 - 0.22;
    this.rig.snap();
  }

  async setCars(looks: (CarLook | null)[]): Promise<void> {
    await Promise.all(looks.map(async (l, i) => {
      const old = this.looks[i];
      if (l && old && l.car === old.car) { if (l.color !== old.color) { this.models[i]?.setColor(l.color); this.looks[i] = { ...l }; } return; }
      this.looks[i] = l ? { ...l } : null;
      const want = this.looks[i], m = l ? await createCar(l.car, l.color, this.quality) : null;
      if (this.looks[i] !== want) { m?.dispose(); return; }
      const was = this.models[i]; if (was) { this.scene.remove(was.root); was.dispose(); }
      this.models[i] = m; if (m) { m.setColor(want!.color); this.scene.add(m.root); }
    }));
  }

  event(e: SimEvent): void { this.fx.event(e, this.fxCars); }

  /** Boden samt Fahrbahn, damit Autos beim Abflug nicht in die Bahn einsinken. */
  private ground = (x: number, z: number, y: number): number => untergrund(this.env, x, z, y);
  /** Autos hinstellen. `me` = -1, wenn man nur zuschaut. */
  place(prev: readonly Car[], cur: readonly Car[], alpha: number, dt: number, me: number): void {
    for (let i = 0; i < 4; i++) {
      const m = this.models[i], c = cur[i], p = carPose(this.track, prev[i], c, alpha, this.ground, this.poses[i], this.env.blocked);
      this.fxCars[i] = { car: c, pose: p, color: this.looks[i]?.color ?? '#888888', active: !!m && c.active };
      if (!m) continue;
      m.root.visible = c.active && (!p.ghost || me === i || Math.floor(this.time * 12) % 2 === 0 || c.ghost > 50);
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
    this.env.update(dt, this.time, this.camera); this.lighting?.update(dt, this.time, focus, this.camera);
    this.fx.update(dt, this.fxCars, this.camera, this.env);
    this.pipeline.render(this.scene, this.camera, { dt, time: this.time, focus: Math.max(0.6, this.camera.position.distanceTo(focus)), toy: this.env.toy, speed: o.speed ?? 0, blur: o.blur ?? 0 });
  }

  // ---------- Kamerafahrten ----------
  /** Ruhige Fahrt neben und über der Strecke; `t` in Sekunden. */
  cinematic(t: number, dt: number, target?: CarPose): void {
    const L = this.track.length, shot = Math.floor(t / 7), u = (t % 7) / 7;
    const cam = this.camera; cam.up.set(0, 1, 0);
    const i = shot % 4, tp = target ?? this.poses[0];
    if (i === 0 || i === 2) {
      // Mitfahrt schräg davor oder dahinter
      const side = i === 0 ? 1 : -1;
      const want = this.v.copy(tp.trackPos).addScaledVector(tp.fwd, i === 0 ? 9 + u * 3 : -10).addScaledVector(tp.right, side * (6.5 - u * 2)).add(this.w.set(0, 2.3 + u, 0));
      want.y = Math.max(want.y, this.env.floorAt(want.x, want.z, want.y + 3) + 1);
      if (u < 0.02) cam.position.copy(want); else cam.position.lerp(want, 1 - Math.exp(-dt * 6));
      cam.lookAt(this.w.copy(tp.pos).addScaledVector(tp.fwd, 1)); this.fov(38);
    } else {
      const seite = shot % 2 ? 1 : -1, hier = cam.position; let f = this.track.frame(this.spot(shot, L), F);
      // Steht an der Stelle etwas im Weg (Tunnel, Möbel), näher an die Bahn, sonst zur nächsten Stelle.
      for (let k = 0; k < 8; k++) {
        f = this.track.frame(this.spot(shot + (k >> 1) * 7, L), F); this.w.set(f.rx, 0, f.rz).normalize(); const ab = k % 2 ? 9 : 17; let frei = true;
        for (const x of [0, 0.5, 1]) { hier.set(f.px, f.py, f.pz).addScaledVector(this.w, seite * (ab - x * 4)); hier.y = Math.max(f.py + 5 + x * 3, this.env.floorAt(hier.x, hier.z, f.py + 12) + 2); if (this.env.blocked?.(hier.x, hier.y, hier.z)) { frei = false; break; } }
        if (!frei) continue;
        hier.set(f.px, f.py, f.pz).addScaledVector(this.w, seite * (ab - u * 4)); hier.y = Math.max(f.py + 5 + u * 3, this.env.floorAt(hier.x, hier.z, f.py + 12) + 2); break;
      }
      cam.lookAt(this.w.copy(tp.pos).lerp(this.v.set(f.px, f.py, f.pz), 0.55)); this.fov(44);
    }
  }
  private spot(k: number, L: number): number { return (k * 0.381966 % 1) * L; }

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
    cars.forEach((c, i) => { c.setColor(top[i].color); c.root.position.set(0, heights[i], xs[i]); c.root.rotation.y = i === 0 ? 0.35 : i === 1 ? 0.6 : 0.1; g.add(c.root); }); this.podiumCars = cars;
  }
  podiumCam(t: number, dt: number): void {
    const { pos, yaw } = this.env.podium, a = yaw + Math.sin(t * 0.16) * 0.45, d = 19 * Math.max(1, 1.62 / this.camera.aspect);
    this.camera.up.set(0, 1, 0); this.camera.position.set(pos.x + Math.cos(a) * d, pos.y + 5.2, pos.z + Math.sin(a) * d); this.camera.lookAt(pos.x, pos.y + 2.1, pos.z); this.fov(34);
    this.podiumCars.forEach(c => c.update({ roll: 0, steer: 0.25, brake: 0, throttle: 0, speed: 0, headlights: false, cockpit: false, dt }));
  }
  hidePodium(): void { const alt = this.podium; this.podium = null; if (alt) { this.scene.remove(alt); for (const o of alt.children) if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } } this.podiumCars.forEach(c => c.dispose()); this.podiumCars = []; }
  // ---------- Garage ----------
  private stand: { g: THREE.Group; car: CarModel | null; look: CarLook; n: number } | null = null;
  /** Ein Auto auf der Drehscheibe am Platz des Podests. `null` schließt die Garage. Gleiches Auto mit neuer Farbe lädt nicht neu. */
  async showGarage(look: CarLook | null): Promise<void> {
    if (!look) { const s = this.stand; this.stand = null; if (s) { s.n++; this.scene.remove(s.g); s.car?.dispose(); for (const o of s.g.children) if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } } return; }
    let s = this.stand;
    if (!s) {
      const g = new THREE.Group(), p = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.65, 0.5, 72), new THREE.MeshPhysicalMaterial({ color: 0x1d1c1f, roughness: 0.35, clearcoat: 0.6 })); p.position.y = 0.25; p.castShadow = p.receiveShadow = true; g.add(p);
      g.position.copy(this.env.podium.pos); this.scene.add(g); s = this.stand = { g, car: null, look: { car: look.car, color: '' }, n: 0 };
    }
    if (s.car && s.look.car === look.car) { s.look = { ...look }; s.car.setColor(look.color); return; }
    s.look = { ...look }; const n = ++s.n, car = await createCar(look.car, look.color, this.quality);
    if (this.stand !== s || s.n !== n) { car.dispose(); return; }
    if (s.car) { s.g.remove(s.car.root); s.car.dispose(); }
    car.setColor(s.look.color); car.root.position.y = 0.5; s.car = car; s.g.add(car.root);
  }
  get inGarage(): boolean { return !!this.stand; }
  /** `drehen`: Winkel aus Ziehen mit Maus oder Finger. Quer steht das Auto links der Mitte, hochkant oben, dort ist Platz neben dem Bedienfeld. */
  garageCam(t: number, dt: number, drehen: number): void {
    const s = this.stand; if (!s) return; const { pos, yaw } = this.env.podium, cam = this.camera, quer = cam.aspect > 1, d = quer ? 10.5 : 10.5 * Math.min(2.2, 1.15 / cam.aspect);
    s.g.rotation.y = -yaw - 0.6 + t * 0.22 + drehen; cam.up.set(0, 1, 0);
    const c = Math.cos(yaw), q = Math.sin(yaw); cam.position.set(pos.x + c * d, pos.y + 2.7, pos.z + q * d);
    const seite = quer ? 1.9 : 0, tief = quer ? 1.05 : -1.2; cam.position.x += q * seite; cam.position.z -= c * seite; cam.lookAt(pos.x + q * seite, pos.y + tief, pos.z - c * seite); this.fov(36);
    s.car?.update({ roll: 0, steer: 0.25, brake: 0, throttle: 0, speed: 0, headlights: false, cockpit: false, dt });
  }
  get ready(): boolean { return !!this.trackId; }
  static readonly gravity = DRIVE.gravity;
}

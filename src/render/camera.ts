import * as THREE from 'three';
import type { Car } from '../../shared/sim.ts';
import type { CarPose } from './pose.ts';

export type CameraMode = 'chase' | 'cockpit' | 'sky';
export const CAMERA_MODES: CameraMode[] = ['chase', 'cockpit', 'sky'];

const damp = (k: number, dt: number) => 1 - Math.exp(-k * dt);

export class CameraRig {
  mode: CameraMode = 'chase';
  shakeAmount = 1;
  /** Fahrerauge relativ zum Auto; kommt vom Automodell. */
  eye = new THREE.Vector3(-0.25, 0.98, -0.36);
  /** Blickwinkel der Übersicht. */
  overview = { center: new THREE.Vector3(), radius: 150, yaw: 0.7, points: [] as THREE.Vector3[] };
  /** Feste Dinge, in die die Abflug-Kamera nicht hineinfährt. */
  blocked?: (x: number, y: number, z: number) => boolean;
  readonly cam: THREE.PerspectiveCamera;

  private up = new THREE.Vector3(0, 1, 0); private fwd = new THREE.Vector3(1, 0, 0); private pos = new THREE.Vector3();
  private fresh = true; private t = 0; private trauma = 0; private fov = 62;
  private tmp = new THREE.Vector3(); private look = new THREE.Vector3(); private q = new THREE.Quaternion(); private r = new THREE.Vector3(); private m = new THREE.Matrix4();

  constructor(cam: THREE.PerspectiveCamera) { this.cam = cam; }
  snap(): void { this.fresh = true; }
  kick(x: number): void { this.trauma = Math.min(1, this.trauma + x); }
  next(): CameraMode { this.mode = CAMERA_MODES[(CAMERA_MODES.indexOf(this.mode) + 1) % 3]; this.fresh = true; return this.mode; }

  update(dt: number, p: CarPose, car: Car, lookX: number, lookY: number): void {
    const { cam } = this; this.t += dt;
    const fast = Math.min(1, p.speed / 64);
    let wantFov = 62;

    if (this.mode === 'sky') {
      const o = this.overview, yaw = o.yaw - lookX, pitch = Math.max(0.25, Math.min(1.45, 0.92 + lookY * 0.6));
      // Abstand und Mitte so wählen, dass die ganze Bahn bei jedem Bildformat gerade hineinpasst.
      const back = this.tmp.set(Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), Math.sin(yaw) * Math.cos(pitch));
      const right = this.r.set(Math.sin(yaw), 0, -Math.cos(yaw)), up = this.look.crossVectors(back, right);
      const ty = Math.tan(21 * Math.PI / 180) * 0.9, tx = ty * cam.aspect; let a = -1e9, b = -1e9, c = -1e9, d = -1e9;
      for (const q of o.points) {
        const x = q.x - o.center.x, y = q.y - o.center.y, z = q.z - o.center.z, f = -(x * back.x + y * back.y + z * back.z), h = x * right.x + z * right.z, v = x * up.x + y * up.y + z * up.z;
        a = Math.max(a, h - tx * f); b = Math.max(b, -h - tx * f); c = Math.max(c, v - ty * f); d = Math.max(d, -v - ty * f);
      }
      const dist = o.points.length ? Math.max((a + b) / (2 * tx), (c + d) / (2 * ty)) : o.radius * 2;
      cam.position.copy(o.center); if (o.points.length) cam.position.addScaledVector(right, (a - b) / 2).addScaledVector(up, (c - d) / 2);
      this.fwd.copy(cam.position); cam.position.addScaledVector(back, dist); cam.up.set(0, 1, 0); cam.lookAt(this.fwd);
      wantFov = 42;
    } else if (this.mode === 'cockpit' && !p.crashed) {
      cam.position.copy(this.eye).applyQuaternion(p.quat).add(p.pos);
      // Blick folgt der Bahn etwas weicher als das Auto.
      this.q.copy(p.quat);
      this.m.makeRotationY(-Math.PI / 2); cam.quaternion.setFromRotationMatrix(this.m).premultiply(this.q);
      this.q.setFromAxisAngle(this.tmp.set(0, 1, 0), -lookX - car.slip * 0.45 - p.steer * 0.25); cam.quaternion.multiply(this.q);
      this.q.setFromAxisAngle(this.tmp.set(1, 0, 0), -lookY * 0.8 - 0.03); cam.quaternion.multiply(this.q);
      wantFov = 74 + fast * 6;
    } else {
      if (p.crashed) {
        // Beim Abflug stehen bleiben und hinterherschauen.
        if (this.fresh) { this.pos.copy(p.pos).addScaledVector(p.fwd, -9).addScaledVector(p.up, 4); this.fresh = false; }
        this.up.lerp(this.tmp.set(0, 1, 0), damp(5, dt)).normalize();
        this.tmp.copy(p.pos).sub(this.pos); const d = this.tmp.length();
        if (d > 11) {
          const n = this.r.copy(this.pos).addScaledVector(this.tmp.normalize(), (d - 11) * damp(3, dt));
          if (!this.blocked?.(n.x, n.y, n.z) || this.blocked(this.pos.x, this.pos.y, this.pos.z)) this.pos.copy(n);
        }
        const want = p.pos.y + 3.5; this.pos.y += (want - this.pos.y) * damp(2, dt);
        cam.position.copy(this.pos); cam.up.copy(this.up); cam.lookAt(p.pos);
        this.fwd.copy(p.pos).sub(this.pos).normalize();
      } else {
        // Oben/vorn laufen der Bahn gedämpft nach: im Looping dreht sich das Bild ruhig mit.
        if (this.fresh) { this.up.copy(p.up); this.fwd.copy(p.fwd); }
        else { this.up.lerp(p.up, damp(7, dt)).normalize(); this.fwd.lerp(p.fwd, damp(8.5, dt)).normalize(); }
        this.r.crossVectors(this.fwd, this.up).normalize(); this.up.crossVectors(this.r, this.fwd).normalize();
        const narrow = cam.aspect < 1 ? 1.35 : 1;
        const back = (7.6 + fast * 1.5) * narrow, high = (2.75 + fast * 0.15) * narrow;
        const cy = Math.cos(lookX), sy = Math.sin(lookX), cp = Math.cos(lookY), sp = Math.sin(lookY);
        this.tmp.copy(this.fwd).multiplyScalar(-back * cy * cp).addScaledVector(this.r, -back * sy * cp * -1).addScaledVector(this.up, high + back * sp * 0.9);
        this.look.copy(p.pos).addScaledVector(this.up, 1.25).addScaledVector(this.fwd, 5.5 * Math.max(0, cy) * cp);
        const want = this.r.copy(p.pos).add(this.tmp);
        this.pos.copy(want);
        cam.position.copy(this.pos); cam.up.copy(this.up); cam.lookAt(this.look);
      }
      wantFov = 60 + fast * fast * 13;
    }
    this.fresh = false;

    // Wackeln: Warnung vor dem Abflug, Stöße, Landungen.
    this.trauma = Math.max(0, this.trauma - dt * 1.7);
    const warn = p.crashed ? 0 : Math.max(0, car.load - 0.85) * 0.22 + car.risk * 0.5;
    const tr = Math.min(1, this.trauma + warn), k = tr * tr * this.shakeAmount * (this.mode === 'sky' ? 0.1 : this.mode === 'cockpit' ? 0.55 : 1);
    if (k > 0.0005) {
      const n = (f: number, o: number) => Math.sin(this.t * f + o) * 0.6 + Math.sin(this.t * f * 1.73 + o * 2.1) * 0.4;
      cam.rotateZ(n(37, 1) * 0.035 * k); cam.rotateX(n(43, 4) * 0.022 * k); cam.rotateY(n(39, 8) * 0.022 * k);
    }
    this.fov += (wantFov - this.fov) * (dt > 0.5 ? 1 : damp(this.mode === 'chase' ? 4 : 9, dt));
    if (Math.abs(cam.fov - this.fov) > 0.01) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
  }
}

import * as THREE from 'three';
import { DRIVE, DT } from '../../shared/config.ts';
import { carOffset, MODE, type Car } from '../../shared/sim.ts';
import { newFrame, type Track } from '../../shared/track/track.ts';

/** Alles, was zum Zeichnen eines Autos nötig ist. Abgeleitet aus dem schlanken Physikzustand. */
export interface CarPose {
  pos: THREE.Vector3; quat: THREE.Quaternion;
  /** Lage der Bahn unter dem Auto, für Kamera und Effekte. */
  up: THREE.Vector3; fwd: THREE.Vector3; right: THREE.Vector3; trackPos: THREE.Vector3;
  steer: number; speed: number; crashed: boolean; visible: boolean; ghost: boolean;
}
export const newPose = (): CarPose => ({
  pos: new THREE.Vector3(), quat: new THREE.Quaternion(), up: new THREE.Vector3(0, 1, 0), fwd: new THREE.Vector3(1, 0, 0), right: new THREE.Vector3(0, 0, 1),
  trackPos: new THREE.Vector3(), steer: 0, speed: 0, crashed: false, visible: true, ghost: false,
});

const F = newFrame(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), a = new THREE.Vector3(), b = new THREE.Vector3(), c3 = new THREE.Vector3();
const Y = new THREE.Vector3(0, 1, 0);
const lerp = (x: number, y: number, t: number) => x + (y - x) * t;
const hash = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };

/**
 * Auto-Modelle: vorn = +X, oben = +Y, rechts = +Z, Ursprung auf der Fahrbahn in der Autmitte.
 * `alpha` mischt zwischen zwei Physikschritten.
 */
export function carPose(track: Track, p: Car, c: Car, alpha: number, floorAt: (x: number, z: number, y: number) => number, o: CarPose, blocked?: (x: number, y: number, z: number) => boolean): CarPose {
  const jump = Math.abs(c.s - p.s) > 8 || p.mode !== c.mode && (c.mode === MODE.crash || p.mode === MODE.crash);
  const t = jump ? 1 : alpha;
  const s = lerp(p.s, c.s, t), off = lerp(carOffset(p), carOffset(c), t), h = lerp(p.h, c.h, t);
  track.frame(s, F);
  o.fwd.set(F.tx, F.ty, F.tz); o.up.set(F.ux, F.uy, F.uz); o.right.set(F.rx, F.ry, F.rz);
  o.trackPos.set(F.px, F.py, F.pz).addScaledVector(o.right, off);
  o.speed = lerp(p.v, c.v, t); o.crashed = c.mode === MODE.crash; o.ghost = c.ghost > 0; o.visible = c.active;
  o.steer = F.kr * 2.6 * 3;

  if (c.mode === MODE.crash) {
    // Abflug: Flugbahn und Überschlag folgen fest aus dem Startzustand, deshalb sehen alle dasselbe.
    const T = Math.max(0, (c.modeT - 1 + alpha) * DT);
    const seed = Math.round(c.s * 7) + c.lane * 13;
    const spin = 5 + hash(seed) * 5 + c.crashV * 0.07, yawS = (hash(seed + 1) - 0.5) * 7;
    const v = c.crashV;
    a.copy(o.fwd).multiplyScalar(v * 0.72).addScaledVector(o.right, c.crashSide * (3 + v * 0.22)).addScaledVector(o.up, c.crashSide === 0 ? 0 : 4.5 + v * 0.08);
    let x = o.trackPos.x, y = o.trackPos.y + 0.6, z = o.trackPos.z, vx = a.x, vy = a.y, vz = a.z, rot = 0, yaw = 0, sp = spin;
    // Kleine feste Schritte, damit Aufprall und Rollen stabil bleiben.
    const dt = 1 / 120, n = Math.min(400, Math.floor(T / dt));
    let frei = !blocked?.(x, y, z);
    for (let i = 0; i < n; i++) {
      vy -= DRIVE.gravity * dt;
      const x0 = x, z0 = z; x += vx * dt; y += vy * dt; z += vz * dt;
      // An Möbeln und Spielzeug abprallen; welche Richtung versperrt ist, zeigt die Probe je Achse.
      if (blocked) {
        const zu = blocked(x, y, z);
        if (zu && frei) {
          const bx = blocked(x, y, z0), bz = blocked(x0, y, z); x = x0; z = z0;
          if (bx || !bz) vx *= -0.35; else vx *= 0.8;
          if (bz || !bx) vz *= -0.35; else vz *= 0.8;
          sp *= 0.7;
        } else frei = !zu;
      }
      const fl = floorAt(x, z, y) + 0.62;
      if (y < fl) { y = fl; if (vy < -3) vy = -vy * 0.38; else vy = 0; const k = Math.exp(-dt * 3.2); vx *= k; vz *= k; sp *= Math.exp(-dt * 2.6); }
      rot += sp * dt; yaw += yawS * dt * Math.min(1, sp / spin);
    }
    o.pos.set(x, y, z);
    m.makeBasis(o.fwd, o.up, o.right); o.quat.setFromRotationMatrix(m);
    const roll = q.setFromAxisAngle(a.copy(o.fwd), (c.crashSide || 1) * rot);
    o.quat.premultiply(roll);
    o.quat.premultiply(q.setFromAxisAngle(Y, yaw));
    o.pos.addScaledVector(b.set(0, 1, 0).applyQuaternion(o.quat), -0.62);
    return o;
  }

  // Heck bricht aus: um die Vorderachse drehen, dort steckt der Führungsstift.
  const slip = lerp(p.slip, c.slip, t);
  const lcDir = c.laneT < 1 ? Math.sign(c.lane - c.from) * Math.sin(Math.PI * lerp(p.laneT < c.laneT ? p.laneT : 0, c.laneT, t)) : 0;
  const yaw = slip - lcDir * 0.13;
  a.copy(o.fwd); b.copy(o.up); c3.copy(o.right);
  if (c.mode === MODE.air) {
    const flat = Math.hypot(F.tx, F.tz) || 1, pitch = Math.atan2(lerp(p.vy, c.vy, t), Math.max(5, o.speed)) * 0.75;
    a.set(F.tx / flat * Math.cos(pitch), Math.sin(pitch), F.tz / flat * Math.cos(pitch));
    c3.crossVectors(a, Y).normalize(); b.crossVectors(c3, a);
  }
  m.makeBasis(a, b, c3); o.quat.setFromRotationMatrix(m);
  const front = 1.35;
  o.pos.copy(o.trackPos).addScaledVector(Y, c.mode === MODE.air ? h : 0).addScaledVector(a, front);
  o.quat.multiply(q.setFromAxisAngle(Y, yaw));
  o.pos.addScaledVector(a.set(1, 0, 0).applyQuaternion(o.quat), -front);
  // leichtes Wanken in Kurven
  o.quat.multiply(q.setFromAxisAngle(a.set(1, 0, 0), Math.sign(slip) * Math.min(0.06, c.load * 0.04) * (Math.abs(slip) > 0.01 ? 1 : 0)));
  return o;
}

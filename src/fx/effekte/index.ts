import * as THREE from 'three';
import type { Environment, Fx, FxCar, Quality } from '../../contracts.ts';
import { MODE } from '../../../shared/sim.ts';
import { bewegung, zufall as z } from '../gemeinsam.ts';
import { kern } from '../licht/kern.ts';
import { untergrund } from '../untergrund.ts';
import { Funken } from './funken.ts';
import { Spuren } from './spuren.ts';
import { Teile } from './teile.ts';
import { Wolken } from './wolken.ts';

const MENGE: Record<Quality, { dichte: number; wolken: number; funken: number; teile: number; spuren: number }> = {
  niedrig: { dichte: 0.3, wolken: 36, funken: 40, teile: 10, spuren: 260 },
  mittel: { dichte: 0.6, wolken: 130, funken: 130, teile: 28, spuren: 900 },
  hoch: { dichte: 1, wolken: 280, funken: 280, teile: 60, spuren: 1800 },
  ultra: { dichte: 1.3, wolken: 420, funken: 400, teile: 80, spuren: 2400 },
};
const Y = new THREE.Vector3(0, 1, 0);

export function createFx(scene: THREE.Scene): Fx {
  const gruppe = new THREE.Group(); gruppe.name = 'effekte'; scene.add(gruppe);
  const wolken = new Wolken(), funken = new Funken(), teile = new Teile(), spuren = new Spuren();
  gruppe.add(spuren.mesh, teile.mesh, wolken.mesh, funken.mesh);
  let menge = MENGE.hoch, umwelt: Environment | null = null, hoehe = innerHeight, warm = 0;

  // Ring beim Wiederaufstellen
  const ringGeo = new THREE.PlaneGeometry(2, 2), ringe = [0, 1, 2, 3].map(() => {
    const m = new THREE.Mesh(ringGeo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 1 }, uF: { value: new THREE.Color() } },
      vertexShader: 'varying vec2 vU; void main() { vU = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
      fragmentShader: /* glsl */ `varying vec2 vU; uniform float uT; uniform vec3 uF;
        void main() { float e = 1.0 - pow( 1.0 - uT, 3.0 ), r = length( vU ), d = ( r - mix( 0.42, 0.86, e ) ) / mix( 0.06, 0.018, e ); float a = ( exp( -d * d ) + 0.08 * smoothstep( mix( 0.42, 0.86, e ), 0.0, r ) ) * ( 1.0 - uT ) * smoothstep( 0.0, 0.08, uT );
          gl_FragColor = vec4( ( uF * 0.8 + 0.5 ) * a * 0.75, 1.0 );
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    m.visible = false; m.renderOrder = 10; m.frustumCulled = false; m.scale.setScalar(3.2); m.name = 'ring'; gruppe.add(m); return m;
  });

  const farbe = [0, 1, 2, 3].map(() => new THREE.Color()), farbtext = ['', '', '', ''], dunkel = new THREE.Color(0.02, 0.02, 0.022), klar = new THREE.Color(0.55, 0.58, 0.6);
  const alt = [0, 1, 2, 3].map(() => new THREE.Vector3()), fall = [0, 0, 0, 0], rauchRest = [0, 0, 0, 0], war = [false, false, false, false], jetzt = [0, 1, 2, 3].map(() => new THREE.Matrix4());
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), v = new THREE.Vector3(), o = new THREE.Vector3(), EINS = new THREE.Vector3(1, 1, 1);
  const boden = (x: number, y: number, zz: number) => umwelt ? untergrund(umwelt, x, zz, y + 0.5) : 0;

  const funkenStoss = (p: THREE.Vector3, r: THREE.Vector3, n: number, tempo: number, streu: number, up: THREE.Vector3, kuehl = 0) => {
    const f = boden(p.x, p.y, p.z);
    for (let i = Math.round(n * menge.dichte); i > 0; i--) { const s = tempo * z(0.35, 1.1); funken.add(p.x + z(-0.3, 0.3), p.y + z(0, 0.15), p.z + z(-0.3, 0.3), r.x * s + z(-streu, streu) + up.x * z(1, 6), r.y * s + z(0, streu) + up.y * z(1, 6), r.z * s + z(-streu, streu) + up.z * z(1, 6), z(0.25, 0.85), f, kuehl); }
  };
  const staubStoss = (p: THREE.Vector3, n: number, kraft: number, up: THREE.Vector3) => {
    const e = -up.dot(p);
    for (let i = Math.max(1, Math.round(n * menge.dichte)); i > 0; i--) {
      const w = z(0, 6.283), s = kraft * z(0.4, 1); a.set(Math.cos(w), 0, Math.sin(w)).addScaledVector(up, -a.dot(up)).normalize();
      wolken.add(p.x + a.x * 0.6 + up.x * 0.25, p.y + a.y * 0.6 + up.y * 0.25, p.z + a.z * 0.6 + up.z * 0.25, a.x * s + up.x * kraft * 0.25, a.y * s + up.y * kraft * 0.25, a.z * s + up.z * kraft * 0.25, z(0.5, 0.9), z(1.6, 3), z(0.7, 1.6), z(0.28, 0.46), 0.72, 0.66, 0.57, up, e, 0.15);
    }
  };
  const splittern = (p: THREE.Vector3, k: number, n: number, tempo: number) => {
    for (let i = Math.round(n * menge.dichte); i > 0; i--) { const r = z(), f = r < 0.66 ? farbe[k] : r < 0.9 ? dunkel : klar; teile.add(p.x + z(-0.9, 0.9), p.y + z(0.2, 0.9), p.z + z(-0.9, 0.9), v.x * z(0.3, 0.9) + z(-tempo, tempo), z(2, 5 + tempo * 0.8), v.z * z(0.3, 0.9) + z(-tempo, tempo), z(0.07, 0.24), z(0.018, 0.05), f); }
  };

  return {
    event(e, cars) {
      const x = cars[e.car]; if (!x?.active) return; const p = x.pose;
      if (farbtext[e.car] !== x.color) { farbtext[e.car] = x.color; farbe[e.car].set(x.color); }
      if (e.type === 'crash') {
        v.copy(p.fwd).multiplyScalar(e.v * 0.6).addScaledVector(p.right, e.side * (3 + e.v * 0.2)); b.copy(p.trackPos).addScaledVector(p.up, 0.15); c.copy(v).normalize();
        funkenStoss(b, c, 70, 8 + e.v * 0.45, 6, p.up); splittern(p.pos, e.car, 22, 5 + e.v * 0.05);
        const d = -p.up.dot(p.trackPos);
        for (let i = Math.round(13 * menge.dichte); i > 0; i--) wolken.add(b.x + z(-0.8, 0.8), b.y + 0.2, b.z + z(-0.8, 0.8), v.x * z(0.1, 0.35), v.y * 0.2 + z(0.5, 2), v.z * z(0.1, 0.35), z(0.7, 1.1), z(1.8, 3.2), z(0.8, 1.7), z(0.4, 0.62), 0.74, 0.75, 0.78, p.up, d, 0.8);
        fall[e.car] = 0; alt[e.car].copy(p.pos);
      } else if (e.type === 'respawn') { ringe[e.car].material.uniforms.uT.value = 0; ringe[e.car].material.uniforms.uF.value.copy(farbe[e.car]); ringe[e.car].visible = true; }
      else if (e.type === 'land') { b.copy(p.trackPos); staubStoss(b, 3 + e.power * 10, 2 + e.power * 4, p.up); if (e.power > 0.25) { c.copy(p.fwd); funkenStoss(b, c, 6 + e.power * 22, p.speed * 0.5, 3, p.up); } }
      else if (e.type === 'bump') { b.copy(p.pos).addScaledVector(p.fwd, 2.1).addScaledVector(p.up, 0.45); c.copy(p.fwd); funkenStoss(b, c, 3 + e.power * 20, p.speed * 0.4, 4, p.up); if (e.power > 0.4) { v.copy(p.fwd).multiplyScalar(p.speed * 0.6); splittern(b, e.car, 4 * e.power, 3); } }
    },

    update(dt, cars, camera, env) {
      if (env !== umwelt) { umwelt = env; wolken.leeren(); funken.leeren(); teile.leeren(); spuren.leeren(); ringe.forEach(r => { r.visible = false; }); warm = 3; }
      const still = dt <= 0; hoehe = innerHeight * Math.min(2, devicePixelRatio); spuren.vorher();
      for (let i = 0; i < 4; i++) {
        const x = cars[i];
        if (!x?.active) { kern.autoAus(i); bewegung.an[i] = 0; war[i] = false; spuren.rad(i * 2, 0, 0, 0, Y, 0); spuren.rad(i * 2 + 1, 0, 0, 0, Y, 0); continue; }
        const p = x.pose, car = x.car;
        if (farbtext[i] !== x.color) { farbtext[i] = x.color; farbe[i].set(x.color); }

        // Bewegung fürs Nachziehen: Lage jetzt und im Bild davor
        bewegung.vorher[i].copy(jetzt[i]); jetzt[i].compose(p.pos, p.quat, EINS); if (!war[i] || p.pos.distanceToSquared(alt[i]) > 64) { bewegung.vorher[i].copy(jetzt[i]); alt[i].copy(p.pos); fall[i] = 0; }
        bewegung.innen[i].copy(jetzt[i]).invert(); bewegung.an[i] = 1; war[i] = true;

        // ---------- Kontaktschatten ----------
        if (p.crashed) {
          const f = untergrund(env, p.pos.x, p.pos.z, p.pos.y + 0.6); o.set(p.pos.x, f, p.pos.z); a.set(1, 0, 0).applyQuaternion(p.quat).setY(0); if (a.lengthSq() < 0.05) a.set(0, 0, 1).applyQuaternion(p.quat).setY(0); a.normalize(); b.crossVectors(a, Y);
          b.copy(a).cross(Y); c.set(0, 0.62, 0).applyQuaternion(p.quat).add(p.pos); kern.auto(i, o, a, Y, b, Math.max(0, c.y - f - 0.62), 0.9);
        } else {
          const h = Math.max(0, a.copy(p.pos).sub(p.trackPos).dot(p.up)); a.set(1, 0, 0).applyQuaternion(p.quat); a.addScaledVector(p.up, -a.dot(p.up)).normalize(); b.crossVectors(a, p.up);
          o.copy(p.pos).addScaledVector(p.up, -h); kern.auto(i, o, a, p.up, b, h, 1);
        }
        if (still) continue;

        // ---------- Rauch, Spuren, Schleifer ----------
        const faehrt = !p.crashed && car.mode === MODE.drive, last = car.load, rutsch = faehrt && p.speed > 8 ? Math.min(1, Math.max(0, (last - 0.82) * 2.2) + car.risk * 0.8 + Math.max(0, Math.abs(car.slip) - 0.16) * 1.6) : 0;
        const brems = faehrt && car.brake > 0.6 && p.speed > 18 ? 0.35 * Math.min(1, p.speed / 45) : 0, spur = Math.max(rutsch * 0.55, brems);
        for (let s = 0; s < 2; s++) {
          a.set(-1.35, 0, s ? 0.78 : -0.78).applyQuaternion(p.quat).add(p.pos); const d = a.dot(p.up) - p.trackPos.dot(p.up); a.addScaledVector(p.up, 0.017 - d); spuren.rad(i * 2 + s, a.x, a.y, a.z, p.right, spur);
        }
        if (faehrt && last > 0.8 && p.speed > 10) {
          rauchRest[i] += dt * (26 + 110 * rutsch) * menge.dichte * Math.min(1, p.speed / 30);
          const e = -p.up.dot(p.trackPos);
          while (rauchRest[i] >= 1) {
            rauchRest[i]--; a.set(-1.5, 0.12, z() < 0.5 ? -0.78 : 0.78).applyQuaternion(p.quat).add(p.pos); const u = z(0, p.speed * dt), k = p.speed * z(0.3, 0.55);
            wolken.add(a.x - p.fwd.x * u, a.y - p.fwd.y * u, a.z - p.fwd.z * u, p.fwd.x * k + z(-0.8, 0.8) + p.up.x, p.fwd.y * k + p.up.y * z(0.2, 1), p.fwd.z * k + z(-0.8, 0.8) + p.up.z, z(0.45, 0.7), z(1.5, 2.6) * (0.6 + rutsch * 0.7), z(0.45, 0.95), (0.05 + 0.19 * rutsch) * z(0.7, 1), 0.8, 0.8, 0.82, p.up, e, 0.7);
          }
          if (last > 0.92 && z() < dt * 26 * Math.min(1.5, last) * menge.dichte) {
            a.set(1.35, 0, 0).applyQuaternion(p.quat).add(p.pos); const f = boden(a.x, a.y, a.z);
            for (let n = 1 + Math.floor(z(0, 3)); n > 0; n--) funken.add(a.x, a.y + 0.04, a.z, p.fwd.x * p.speed * z(0.2, 0.6) + z(-3, 3) + p.up.x * 2, p.fwd.y * p.speed * 0.4 + p.up.y * z(1, 4), p.fwd.z * p.speed * z(0.2, 0.6) + z(-3, 3) + p.up.z * 2, z(0.12, 0.35), f, z() < 0.6 ? 1 : 0);
          }
        }

        // ---------- Aufprall und Rutschen nach dem Abflug ----------
        if (p.crashed) {
          const vy = (p.pos.y - alt[i].y) / dt, f = untergrund(env, p.pos.x, p.pos.z, p.pos.y + 0.6); v.copy(p.pos).sub(alt[i]).divideScalar(dt); const flach = Math.hypot(v.x, v.z); b.set(p.pos.x, f, p.pos.z);
          if (fall[i] < -5 && vy > fall[i] * 0.35 && p.pos.y - f < 2.2) { const k = Math.min(1, -fall[i] / 18); staubStoss(b, 10 + k * 20, 2.5 + k * 5, Y); splittern(p.pos, i, 3 + k * 5, 3 + k * 3); c.copy(v).setY(0).normalize(); funkenStoss(b, c, 4 + k * 12, flach * 0.6, 3, Y); }
          else if (flach > 7 && p.pos.y - f < 1.5 && z() < dt * 34 * menge.dichte) wolken.add(b.x + z(-0.8, 0.8), b.y + 0.2, b.z + z(-0.8, 0.8), v.x * 0.2, z(0.4, 1.2), v.z * 0.2, z(0.4, 0.7), z(1.2, 2.2), z(0.6, 1.1), z(0.18, 0.32), 0.72, 0.66, 0.57, Y, -f, 0.2);
          fall[i] = vy;
        }
        alt[i].copy(p.pos);

        const r = ringe[i]; if (r.visible) { const t = r.material.uniforms.uT.value += dt / 0.75; if (t >= 1) r.visible = false; else { r.position.copy(p.trackPos).addScaledVector(p.up, 0.06); r.quaternion.setFromUnitVectors(a.set(0, 0, 1), p.up); } }
      }
      void camera; if (still) return;
      wolken.update(dt); funken.update(dt, env, hoehe); teile.update(dt, env); spuren.update(dt);
      // Nach dem Laden ein paar Bilder lang alles leer mitzeichnen: Dann sind Shader und Texturen fertig, bevor es beim ersten Abflug darauf ankommt.
      if (warm > 0) { warm--; for (const m of [wolken.mesh, funken.mesh, teile.mesh, spuren.mesh, ...ringe]) m.visible = true; if (!warm) for (const r of ringe) r.visible = r.material.uniforms.uT.value < 1; }
    },
    setQuality(q) {
      menge = MENGE[q]; warm = 3; wolken.leeren(); funken.leeren(); teile.leeren(); spuren.leeren();
      wolken.grenze = menge.wolken; funken.grenze = menge.funken; teile.grenze = menge.teile; spuren.grenze = menge.spuren;
    },
    dispose() { scene.remove(gruppe); wolken.dispose(); funken.dispose(); teile.dispose(); spuren.dispose(); ringGeo.dispose(); ringe.forEach(r => r.material.dispose()); for (let i = 0; i < 4; i++) kern.autoAus(i); },
  };
}

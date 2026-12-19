import * as THREE from 'three';
import type { LichtPlan } from './typen.ts';

/** Kleine Ersatzkulisse nur für Spiegelungen: warmes Zimmer mit hellem Sprossenfenster, oder offener Himmel. */
function kulisse(plan: LichtPlan): THREE.Scene {
  const s = new THREE.Scene(), u = plan.umgebung, { min, max } = plan.bereich;
  const farbe = (c: readonly number[], k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c[0] * k, c[1] * k, c[2] * k), side: THREE.DoubleSide });
  const g = [max[0] - min[0], max[1] - min[1], max[2] - min[2]], m = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
  const wand = farbe(u.waende), box = new THREE.Mesh(new THREE.BoxGeometry(g[0], g[1], g[2]), [wand, wand, farbe(u.decke), farbe(u.boden), wand, wand]);
  box.position.set(m[0], m[1], m[2]); s.add(box);
  return s;
}

/** Leuchtende Fensterscheiben, die nur beim Fotografieren der Umgebung da sind. */
export function scheiben(plan: LichtPlan): THREE.Group {
  const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(...plan.umgebung.draussen), side: THREE.DoubleSide });
  for (const f of plan.fenster) {
    const [nx, ny] = f.scheiben, w = f.breite / nx, h = f.hoehe / ny, geo = new THREE.PlaneGeometry(w - f.sprosse, h - f.sprosse);
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const q = new THREE.Mesh(geo, mat), a = (i + 0.5) * w - f.breite / 2, b = (j + 0.5) * h - f.hoehe / 2;
      q.position.set(f.mitte[0] + f.normale[2] * a + f.normale[0] * 1.5, f.mitte[1] + b, f.mitte[2] - f.normale[0] * a + f.normale[2] * 1.5); q.rotation.y = Math.atan2(f.normale[0], f.normale[2]); g.add(q);
    }
  }
  return g;
}

export function wegwerfen(o: THREE.Object3D): void {
  o.traverse(x => { const m = x as THREE.Mesh; if (!m.isMesh) return; m.geometry.dispose(); for (const k of Array.isArray(m.material) ? m.material : [m.material]) k.dispose(); });
}

export function kulissenBild(r: THREE.WebGLRenderer, plan: LichtPlan): THREE.WebGLRenderTarget {
  const p = new THREE.PMREMGenerator(r), s = kulisse(plan); s.add(scheiben(plan));
  const t = p.fromScene(s, 0.015, 1, 2000, { position: new THREE.Vector3(...plan.umgebung.mitte) });
  wegwerfen(s); p.dispose(); return t as unknown as THREE.WebGLRenderTarget;
}
/** Fotografiert den echten Raum; Autos und Effekte sind dabei ausgeblendet. */
export function raumBild(r: THREE.WebGLRenderer, scene: THREE.Scene, plan: LichtPlan, fest: ReadonlySet<THREE.Object3D>, groesse: number): THREE.WebGLRenderTarget {
  const weg = scene.children.filter(o => o.visible && !fest.has(o)); weg.forEach(o => { o.visible = false; });
  const f = scheiben(plan); scene.add(f);
  const p = new THREE.PMREMGenerator(r), t = p.fromScene(scene, 0, 1, 3000, { position: new THREE.Vector3(...plan.umgebung.mitte), size: groesse });
  scene.remove(f); wegwerfen(f); p.dispose(); weg.forEach(o => { o.visible = true; });
  return t as unknown as THREE.WebGLRenderTarget;
}

import * as THREE from 'three';
import type { FxCar } from '../contracts.ts';

/** Farbige Markierungen über den Autos, damit man sie in der Übersicht findet. Immer gleich groß auf dem Bildschirm, nie verdeckt. */
export class CarMarks {
  readonly group = new THREE.Group();
  private rund: THREE.CanvasTexture; private ich: THREE.CanvasTexture; private s: THREE.Sprite[];
  constructor() {
    this.rund = this.bild(false); this.ich = this.bild(true); this.group.visible = false;
    this.s = [0, 1, 2, 3].map(() => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.rund, depthTest: false, depthWrite: false, transparent: true, sizeAttenuation: false, fog: false }));
      s.center.set(0.5, 0); s.renderOrder = 50; this.group.add(s); return s;
    });
  }
  /** Weißer Rand bleibt weiß genug, weil die Autofarbe nur die Mitte trifft: Die Mitte wird über die Farbe des Sprites getönt, der Rand ist dunkel. */
  private bild(me: boolean): THREE.CanvasTexture {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d', { willReadFrequently: true })!;
    const form = (r: number) => { g.beginPath(); g.arc(64, 50, r, Math.PI * 0.85, Math.PI * 0.15); g.lineTo(64, 64 + r * 1.35); g.closePath(); };
    form(44); g.fillStyle = '#16181c'; g.fill(); form(35); g.fillStyle = '#ffffff'; g.fill();
    if (me) { g.beginPath(); g.arc(64, 50, 13, 0, 7); g.fillStyle = '#16181c'; g.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  hide(): void { this.group.visible = false; }
  update(cars: readonly FxCar[], me: number, on: boolean, cam: THREE.PerspectiveCamera): void {
    this.group.visible = on; if (!on) return;
    const k = 2 * Math.tan(cam.fov * Math.PI / 360);
    this.s.forEach((s, i) => {
      const c = cars[i]; s.visible = !!c?.active; if (!s.visible) return;
      const map = i === me ? this.ich : this.rund; if (s.material.map !== map) s.material.map = map;
      s.material.color.set(c.color); s.position.copy(c.pose.pos); s.position.y += 1.5; s.scale.setScalar(k * (i === me ? 0.075 : 0.055)); s.renderOrder = i === me ? 51 : 50;
    });
  }
}

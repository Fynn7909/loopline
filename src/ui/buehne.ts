import * as THREE from 'three';
import { createCar } from '../cars/index.ts';
import type { CarModel } from '../contracts.ts';
import type { CarId } from '../../shared/protocol.ts';
import type { View } from '../render/view.ts';
import { RUHIG } from './dom.ts';
import type { Druck } from './kit.ts';

/** `format`: Seitenverhältnis, für das der Ausschnitt gedacht ist. Schmalere Bilder rücken die Kamera nach hinten. */
export interface Blick { von: [number, number, number]; ziel: [number, number, number]; fov: number; schwenk: number; hub: number; format: number }
export interface Szene {
  el: HTMLElement; gruppe: THREE.Object3D;
  /** Ort im Zimmer: Szenen am gleichen Ort lösen sich ohne Überblendung ab. */
  ort: 'teppich' | 'podest' | 'bahn';
  blick(hoch: boolean): Blick;
  /** Teile für quer oder hochkant anordnen. */
  lage?(hoch: boolean): void;
  an?(): void; aus?(): void; lauf?(dt: number, t: number, seit: number): void;
  tasten: Taste[];
}
/** Echter, durchsichtiger Knopf im Dokument, der genau über einem 3D-Teil liegt. So gehen Tastatur, Controller, Touch und Vorlesen von selbst. */
export interface Taste { el: HTMLElement; d: Druck; v: number; hell: boolean; tief: boolean; alt: string }

const weich = (x: number) => x * x * (3 - 2 * x), V = new THREE.Vector3();

export function taste(el: HTMLElement, d: Druck): Taste {
  const t: Taste = { el, d, v: 0, hell: false, tief: false, alt: '' };
  el.classList.add('griff');
  el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') t.hell = true; }); el.addEventListener('pointerleave', () => { t.hell = t.tief = false; });
  el.addEventListener('pointerdown', () => { t.tief = true; }); for (const n of ['pointerup', 'pointercancel'] as const) el.addEventListener(n, () => { t.tief = false; });
  el.addEventListener('click', () => { if (el.getAttribute('aria-disabled') !== 'true') t.v = 1; }); return t;
}
/** 3D-Teile eindrücken und die Knöpfe im Dokument darüberlegen. */
export function lege(tasten: readonly Taste[], cam: THREE.PerspectiveCamera, dt: number): void {
  const min = document.documentElement.classList.contains('touch') ? 38 : 0;
  for (const t of tasten) {
    const { d, el } = t, aus = el.hidden; if (aus) continue;
    const ziel = el.getAttribute('aria-disabled') === 'true' ? 0 : t.tief ? 1 : t.hell || el === document.activeElement && document.documentElement.classList.contains('mit-pad') ? 0.45 : 0;
    t.v += (ziel - t.v) * Math.min(1, dt * 14); d.inn.position.z = -d.weg * t.v;
    d.o.updateWorldMatrix(true, false); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let i = 0; i < 4; i++) { V.set(d.cx + (i & 1 ? 0.5 : -0.5) * d.w, d.cy + (i & 2 ? 0.5 : -0.5) * d.h, d.z).applyMatrix4(d.o.matrixWorld).project(cam); const x = (V.x + 1) / 2 * innerWidth, y = (1 - V.y) / 2 * innerHeight; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    let w = x1 - x0, h = y1 - y0; if (w < min) { x0 -= (min - w) / 2; w = min; } if (h < min) { y0 -= (min - h) / 2; h = min; }
    const s = `${Math.round(x0)},${Math.round(y0)},${Math.round(w)},${Math.round(h)}`; if (s === t.alt) continue; t.alt = s;
    el.style.transform = `translate(${Math.round(x0)}px,${Math.round(y0)}px)`; el.style.width = `${Math.round(w)}px`; el.style.height = `${Math.round(h)}px`;
  }
}

/** Kamera und Auftritt der Menü-Szenen im Kinderzimmer. */
export class Buehne {
  readonly v: View;
  jetzt: Szene | null = null;
  private szenen: Szene[] = [];
  private vorher: Szene | null = null; private fahrt = 1; private seit = 0; private t = 0; private hoch: boolean | null = null;
  private maus = { x: 0, y: 0, zx: 0, zy: 0 };
  private von = new THREE.Vector3(); private nach = new THREE.Vector3(); private ziel = new THREE.Vector3(); private zielAlt = new THREE.Vector3(); private zielNeu = new THREE.Vector3(); private fovAlt = 40;
  constructor(v: View) {
    this.v = v; addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; this.maus.x = e.clientX / innerWidth * 2 - 1; this.maus.y = -(e.clientY / innerHeight * 2 - 1); });
  }
  dazu<T extends Szene>(s: T): T { s.gruppe.visible = false; this.szenen.push(s); this.v.scene.add(s.gruppe); if (this.hoch !== null) s.lage?.(this.hoch); return s; }
  /** Höhe der obersten Fläche im Zimmer. */
  boden(x: number, z: number): number { return this.v.env.floorAt(x, z, 12); }
  async auto(id: CarId, farbe: string, licht = false): Promise<CarModel> {
    const a = await createCar(id, farbe, this.v.quality); a.setColor(farbe); a.update({ roll: 0, steer: 0, brake: 0, throttle: 0, speed: 0, headlights: licht, cockpit: false, dt: 0.016 }); return a;
  }
  /** Szene wechseln. `hart`: ohne Kameraflug. null = Rennen, alle Menüteile weg. */
  gehe(s: Szene | null, hart = false): void {
    const alt = this.jetzt; if (s === alt) return;
    alt?.aus?.(); if (this.vorher && this.vorher !== s) this.vorher.gruppe.visible = false;
    this.jetzt = s; this.seit = 0; this.vorher = null;
    if (!s) { if (alt) alt.gruppe.visible = false; return; }
    const flug = !!alt && !hart && !RUHIG.matches; this.fahrt = flug ? 0 : 1;
    if (alt) { if (flug && alt.ort !== s.ort) this.vorher = alt; else alt.gruppe.visible = false; }
    this.von.copy(this.v.camera.position); this.zielAlt.copy(this.ziel); this.fovAlt = this.v.camera.fov; s.gruppe.visible = true; s.an?.();
  }
  get hochkant(): boolean { return this.v.camera.aspect < 0.95; }
  bild(dt: number): THREE.Vector3 {
    const s = this.jetzt, cam = this.v.camera, m = this.maus; this.t += dt;
    if (this.hoch !== this.hochkant) { this.hoch = this.hochkant; for (const x of this.szenen) x.lage?.(this.hoch); }
    if (!s) return this.ziel;
    this.seit += dt; const k = RUHIG.matches ? 0 : 1; m.zx += (m.x * k - m.zx) * Math.min(1, dt * 5); m.zy += (m.y * k - m.zy) * Math.min(1, dt * 5);
    s.lauf?.(dt, this.t, this.seit);
    const b = s.blick(this.hoch!), z = this.zielNeu.set(...b.ziel), a = this.nach.set(...b.von).sub(z);
    a.applyAxisAngle(cam.up.set(0, 1, 0), -m.zx * b.schwenk); a.y += m.zy * b.hub; a.multiplyScalar(Math.max(1, b.format / cam.aspect)).add(z);
    if (this.fahrt < 1) {
      this.fahrt = Math.min(1, this.fahrt + dt / 1.25); const e = weich(this.fahrt); a.lerpVectors(this.von, V.copy(a), e); a.y += Math.sin(e * Math.PI) * 7; this.ziel.lerpVectors(this.zielAlt, z, e); cam.fov = this.fovAlt + (b.fov - this.fovAlt) * e;
      if (this.fahrt === 1 && this.vorher) { this.vorher.gruppe.visible = false; this.vorher = null; }
    } else { this.ziel.copy(z); cam.fov = b.fov; }
    cam.position.copy(a); cam.lookAt(this.ziel); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); lege(s.tasten, cam, dt); return this.ziel;
  }
}

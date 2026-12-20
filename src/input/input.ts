import type { CarInput } from '../../shared/sim.ts';

/** Tastatur, Controller und Touch werden hier zu einer gemeinsamen Eingabe. */
export class Input {
  readonly look = { x: 0, y: 0, active: false };
  onCamera: () => void = () => {};
  onMenu: () => void = () => {};
  enabled = false;
  /** Ein Menü liegt über dem Rennen: Tasten, Stick und Finger gehören dem Menü. */
  menu = false;
  sensitivity = 1;
  /** Von den Touch-Knöpfen gesetzt. */
  touch = { throttle: 0, brake: 0 };
  lastDevice: 'keys' | 'touch' | 'pad' = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys';

  private keys = new Set<string>();
  private laneQueue: number[] = [];
  private einsatz = false;
  private padLane = 0; private padBtns = 0;
  private idle = 0;
  private drag = new Map<number, { x: number; y: number }>();
  private out: CarInput = { throttle: 0, brake: 0, lane: 0 };

  constructor(surface: HTMLElement) {
    addEventListener('keydown', e => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.repeat) return;
      this.keys.add(e.code); this.lastDevice = 'keys';
      if (e.code === 'Escape') this.onMenu();
      if (!this.enabled) return;
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') this.lane(-1);
      if (e.code === 'KeyD' || e.code === 'ArrowRight') this.lane(1);
      if (e.code === 'Space' || e.code === 'KeyE') this.item();
      if (e.code === 'KeyC' && !this.menu) this.onCamera();
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.touch.throttle = this.touch.brake = 0; this.drag.clear(); });
    surface.addEventListener('pointerdown', e => { if (this.enabled) this.drag.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
    addEventListener('pointermove', e => {
      if (!this.enabled) return;
      const k = 0.0042 * this.sensitivity;
      const d = this.drag.get(e.pointerId);
      if (d) { this.addLook((e.clientX - d.x) * k, (e.clientY - d.y) * k); d.x = e.clientX; d.y = e.clientY; }
      else if (e.pointerType === 'mouse' && e.target === surface) this.addLook(e.movementX * k * 0.55, e.movementY * k * 0.55);
    });
    const up = (e: PointerEvent) => this.drag.delete(e.pointerId);
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }

  lane(dir: number): void { if (this.enabled && !this.menu && this.laneQueue.length < 2) this.laneQueue.push(dir); }

  /** Item einsetzen (Chaos-Modus). */
  item(): void { if (this.enabled && !this.menu) this.einsatz = true; }

  private addLook(dx: number, dy: number): void {
    this.look.x = wrapPi(this.look.x + dx);
    this.look.y = Math.max(-0.55, Math.min(1.15, this.look.y + dy));
    this.idle = 0;
  }

  /** Einmal pro Bild: Controller lesen und die Umsehen-Richtung weich zurückführen. */
  update(dt: number): void {
    const pad = navigator.getGamepads?.().find(p => p && p.connected);
    if (pad) {
      const b = (i: number) => pad.buttons[i]?.value ?? 0;
      const btn = (b(14) > 0.5 ? 1 : 0) | (b(15) > 0.5 ? 2 : 0) | (b(3) > 0.5 ? 4 : 0) | (b(9) > 0.5 ? 8 : 0) | (b(0) > 0.5 || b(5) > 0.5 ? 16 : 0);
      const pressed = btn & ~this.padBtns; this.padBtns = btn;
      const x = pad.axes[0] ?? 0, dir = x < -0.6 ? -1 : x > 0.6 ? 1 : Math.abs(x) < 0.35 ? 0 : this.padLane;
      if (dir !== this.padLane) { if (dir) this.lane(dir); this.padLane = dir; }
      if (pressed & 1) this.lane(-1);
      if (pressed & 2) this.lane(1);
      if (pressed & 4 && this.enabled && !this.menu) this.onCamera();
      if (pressed & 8) this.onMenu();
      if (pressed & 16) this.item();
      if (pressed || b(6) > 0.1 || b(7) > 0.1 || Math.abs(x) > 0.6) this.lastDevice = 'pad';
      const rx = pad.axes[2] ?? 0, ry = pad.axes[3] ?? 0;
      if (this.enabled && !this.menu && Math.hypot(rx, ry) > 0.18) this.addLook(rx * dt * 3 * this.sensitivity, ry * dt * 2 * this.sensitivity);
    }
    this.idle += dt;
    this.look.active = this.drag.size > 0 || this.idle < 0.9;
    if (!this.look.active) {
      const k = 1 - Math.exp(-dt * 4.5);
      this.look.x -= this.look.x * k; this.look.y -= this.look.y * k;
    }
  }

  /** Einmal pro Physikschritt. */
  sample(): CarInput {
    const o = this.out, k = this.keys;
    if (!this.enabled || this.menu) { o.throttle = 0; o.brake = 0; o.lane = 0; o.use = false; this.einsatz = false; this.laneQueue.length = 0; return o; }
    const pad = navigator.getGamepads?.().find(p => p && p.connected);
    const q = (x: number) => Math.round(Math.min(1, Math.max(0, x)) * 15) / 15;
    const rt = pad?.buttons[7]?.value ?? 0, lt = pad?.buttons[6]?.value ?? 0;
    o.throttle = q(Math.max(k.has('KeyW') || k.has('ArrowUp') ? 1 : 0, this.touch.throttle, rt < 0.06 ? 0 : rt));
    o.brake = q(Math.max(k.has('KeyS') || k.has('ArrowDown') ? 1 : 0, this.touch.brake, lt < 0.06 ? 0 : lt));
    o.lane = this.laneQueue.shift() ?? 0;
    o.use = this.einsatz; this.einsatz = false;
    return o;
  }
}
const wrapPi = (a: number) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

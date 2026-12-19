import { copyCar, newCar, type Car } from '../../shared/sim.ts';
/** Mitschnitt der letzten Sekunden; daraus entsteht die Zeitlupe beim Zieleinlauf. */
export class Playback {
  private ring: { tick: number; cars: Car[] }[] = Array.from({ length: 360 }, () => ({ tick: -1, cars: [0, 1, 2, 3].map(newCar) }));
  private from = -1; private at = 0; private real = 0;
  /** Aktuelle Abspielgeschwindigkeit. */
  speed = 1;
  push(tick: number, cars: readonly Car[]): void { const r = this.ring[tick % 360]; r.tick = tick; cars.forEach((c, i) => copyCar(c, r.cars[i])); }
  start(tick: number): void { this.from = tick; this.at = tick - 14; this.real = 0; }
  get active(): boolean { return this.from >= 0; }
  update(dt: number, live: number): { prev: Car[]; cur: Car[]; alpha: number } | null {
    if (this.from < 0) return null;
    this.real += dt;
    this.speed = this.real < 2.6 ? 0.28 : Math.min(2.2, 0.28 + (this.real - 2.6) * 2.2);
    this.at += dt * 60 * this.speed;
    if (this.at >= live - 1) { this.from = -1; this.speed = 1; return null; }
    const k = Math.floor(this.at), a = this.ring[k % 360], b = this.ring[(k + 1) % 360];
    if (a.tick !== k || b.tick !== k + 1) { this.from = -1; this.speed = 1; return null; }
    return { prev: a.cars, cur: b.cars, alpha: this.at - k };
  }
  reset(): void { this.from = -1; this.speed = 1; for (const r of this.ring) r.tick = -1; }
}

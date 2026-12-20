import type { Bus } from './bus.ts';
import type { Shots } from './shots.ts';

export interface AmbSamples { fire: AudioBuffer; clock: AudioBuffer; murmur: AudioBuffer; waves: AudioBuffer; wind: AudioBuffer; robin: AudioBuffer[]; crow: AudioBuffer | null; cheer: AudioBuffer | null }
type Layer = 'fire' | 'clock' | 'murmur' | 'waves' | 'wind';
interface Mix { fire: number; clock: number; murmur: number; waves: number; wind: number; windLp: number; murmurLp: number }

/** Pegel je Strecke (die Aufnahmen sind leise, deshalb Werte über 1). */
const MIX: Record<string, Mix> = {
  kinderzimmer: { fire: 0, clock: 0, murmur: 0, waves: 0, wind: 0.6, windLp: 600, murmurLp: 800 },
  wohnzimmer: { fire: 0.5, clock: 0.3, murmur: 0.8, waves: 0, wind: 0, windLp: 500, murmurLp: 700 },
  kuestenring: { fire: 0, clock: 0, murmur: 0, waves: 1.2, wind: 1.0, windLp: 3200, murmurLp: 1800 },
  zuckerland: { fire: 0, clock: 0, murmur: 0, waves: 0, wind: 0.6, windLp: 900, murmurLp: 800 },
  vulkaninsel: { fire: 0.6, clock: 0, murmur: 0, waves: 1.0, wind: 0.4, windLp: 1500, murmurLp: 800 },
  weltraum: { fire: 0, clock: 0, murmur: 0, waves: 0, wind: 1.6, windLp: 240, murmurLp: 800 },
};
const OFF: Mix = { fire: 0, clock: 0, murmur: 0, waves: 0, wind: 0, windLp: 500, murmurLp: 800 };

/** Umgebung je Strecke: Schleifen mit ruhigem Pegel, dazu zufällige Einzelklänge (Vögel, Möwen, Jubel). */
export class Ambience {
  private readonly layers: Record<Layer, { g: GainNode; src: AudioBufferSourceNode; level: number }>;
  private readonly windLp: BiquadFilterNode; private readonly murLp: BiquadFilterNode;
  private mix: Mix = OFF; private id = ''; private t = 0; private nextBird = 4; private nextGull = 6; private nextCheer = 10; private crowd = 0;
  private readonly gCrowd: GainNode;

  private readonly shots: Shots; private readonly s: AmbSamples;

  constructor(bus: Bus, shots: Shots, s: AmbSamples) {
    this.shots = shots; this.s = s;
    const c = bus.ctx;
    const mk = (buf: AudioBuffer, name: Layer, filter?: AudioNode): { g: GainNode; src: AudioBufferSourceNode; level: number } => {
      const src = c.createBufferSource(); src.buffer = buf; src.loop = true; const g = c.createGain(); g.gain.value = 0;
      if (filter) src.connect(filter).connect(g); else src.connect(g);
      g.connect(bus.sfx); src.start(0, name.length * 0.7); return { g, src, level: 0 };
    };
    this.windLp = c.createBiquadFilter(); this.windLp.type = 'lowpass'; this.windLp.frequency.value = 500;
    this.murLp = c.createBiquadFilter(); this.murLp.type = 'lowpass'; this.murLp.frequency.value = 800;
    this.layers = { fire: mk(s.fire, 'fire'), clock: mk(s.clock, 'clock'), murmur: mk(s.murmur, 'murmur', this.murLp), waves: mk(s.waves, 'waves'), wind: mk(s.wind, 'wind', this.windLp) };
    this.gCrowd = c.createGain(); this.gCrowd.gain.value = 0;
  }

  set(id: string | null): void {
    this.id = id ?? ''; this.mix = (id && MIX[id]) || OFF;
    this.windLp.frequency.value = this.mix.windLp; this.murLp.frequency.value = this.mix.murmurLp;
    this.nextBird = this.t + 2.5; this.nextGull = this.t + 4; this.nextCheer = this.t + 8;
  }

  /** `d`: Abstand zur Startlinie (für das Publikum), < 0 = unbekannt. */
  update(dt: number, d: number, rate: number, quiet: number): void {
    this.t += dt;
    const k = 1 - Math.exp(-dt / 0.9), m = this.mix;
    const wob = 1 + 0.25 * Math.sin(this.t * 0.31) + 0.15 * Math.sin(this.t * 0.83 + 1);
    const L = this.layers;
    for (const n of ['fire', 'clock', 'murmur', 'waves', 'wind'] as Layer[]) {
      const l = L[n]; let target = m[n];
      if (n === 'wind' || n === 'waves') target *= wob;
      if (n === 'murmur' && this.id === 'kuestenring') { this.crowd += ((d >= 0 ? Math.max(0, 1 - d / 90) : 0) - this.crowd) * k; target = 1.4 * this.crowd; }
      l.level += (target - l.level) * k;
      l.g.gain.value = l.level * quiet; l.src.playbackRate.value = rate;
    }
    if (!this.id) return;
    if (['kinderzimmer', 'zuckerland', 'vulkaninsel'].includes(this.id) && this.t > this.nextBird) {
      this.nextBird = this.t + 2.5 + Math.random() * 5.5;
      const b = this.s.robin[Math.floor(Math.random() * this.s.robin.length)];
      this.shots.play(b, 0.42 * quiet, 0.92 + Math.random() * 0.28, false, 0, 0, 0, Math.random() * 1.2 - 0.6, 4200);
    }
    if (this.id === 'kuestenring') {
      if (this.t > this.nextGull) {
        this.nextGull = this.t + 6 + Math.random() * 10;
        this.shots.play(this.s.crow, 0.1 * quiet, 1.5 + Math.random() * 0.5, false, 0, 0, 0, Math.random() * 1.4 - 0.7, 5200);
      }
      if (d >= 0 && d < 70 && this.t > this.nextCheer) {
        this.nextCheer = this.t + 14 + Math.random() * 10;
        this.shots.play(this.s.cheer, 0.1 * (1 - d / 70) * quiet, 1);
      }
    }
  }

  mute(): void { for (const l of Object.values(this.layers)) { l.g.gain.value = 0; l.level = 0; } }
}

import type { Bus } from './bus.ts';

/** Einzelklänge: Aufnahmen und Pieptöne, wahlweise im Raum verortet. Knoten leben nur kurz und werden von selbst frei. */
export class Shots {
  /** Gerade klingende Einzelklänge (für die Leckprüfung). */
  live = 0;
  /** Zeitlupe: Tonhöhe und Tempo aller neuen Einzelklänge. */
  rate = 1;
  private readonly bus: Bus;
  constructor(bus: Bus) { this.bus = bus; }

  private out(g: GainNode, spatial: boolean, x: number, y: number, z: number, pan: number): AudioNode {
    const c = this.bus.ctx;
    if (spatial) {
      const p = c.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = 9; p.rolloffFactor = 1.15; p.maxDistance = 900;
      p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; g.connect(p); return p;
    }
    if (pan !== 0 && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); return p; }
    return g;
  }

  play(buf: AudioBuffer | null, gain: number, rate = 1, spatial = false, x = 0, y = 0, z = 0, pan = 0, lowpass = 0): void {
    if (!buf || gain <= 0.001) return;
    const c = this.bus.ctx, s = c.createBufferSource(), g = c.createGain();
    s.buffer = buf; s.playbackRate.value = rate * this.rate; g.gain.value = gain;
    let node: AudioNode = s;
    if (lowpass > 0) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lowpass; s.connect(f); node = f; }
    node.connect(g); this.out(g, spatial, x, y, z, pan).connect(this.bus.sfx);
    this.live++; s.onended = () => { this.live--; g.disconnect(); };
    s.start();
  }

  /** Weicher Ton mit Hüllkurve. */
  tone(freq: number, dur: number, gain: number, type: OscillatorType = 'sine', delay = 0, attack = 0.01): void {
    const c = this.bus.ctx, o = c.createOscillator(), g = c.createGain(), t = c.currentTime + delay;
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.bus.sfx);
    this.live++; o.onended = () => { this.live--; g.disconnect(); };
    o.start(t); o.stop(t + dur + 0.05);
  }
}

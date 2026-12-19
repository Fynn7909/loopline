import type { Car } from '../../shared/sim.ts';
import { MODE } from '../../shared/sim.ts';
import type { Bus } from './bus.ts';

/** Kleine Unterschiede je Platz im Feld: Grundton, Schärfe, Heulen. */
const VARIANT = [
  { f: 1, bright: 1, whine: 1 },
  { f: 0.92, bright: 0.8, whine: 1.25 },
  { f: 1.09, bright: 1.15, whine: 0.8 },
  { f: 0.85, bright: 0.9, whine: 1.1 },
];
const TOP = 64;
const DIST = { ref: 9, rolloff: 1.15, max: 900 };

/**
 * Eine Motorstimme: singender Elektromotor aus Sinus, gefilterter Säge, zwei hohen Heultönen und etwas Getriebesausen.
 * Alle Knoten entstehen einmal; pro Bild werden nur Werte gesetzt.
 */
export class EngineVoice {
  private readonly oSaw: OscillatorNode; private readonly oSin: OscillatorNode; private readonly oW1: OscillatorNode; private readonly oW2: OscillatorNode;
  private readonly lp: BiquadFilterNode; private readonly gSaw: GainNode; private readonly gW1: GainNode; private readonly gW2: GainNode;
  private readonly bp: BiquadFilterNode; private readonly gWhir: GainNode; private readonly gain: GainNode;
  private readonly direct: GainNode; private readonly spatial: GainNode; readonly panner: PannerNode;
  private v = 0; private thr = 0; private on = 0; private dop = 1; private brake = 0; private lastDist = -1; private pitchFall = 1;
  private readonly k: (typeof VARIANT)[number];

  constructor(bus: Bus, idx: number, noise: AudioBuffer) {
    const c = bus.ctx; this.k = VARIANT[idx % VARIANT.length];
    const osc = (type: OscillatorType): OscillatorNode => { const o = c.createOscillator(); o.type = type; return o; };
    this.oSin = osc('sine'); this.oSaw = osc('sawtooth'); this.oW1 = osc('sine'); this.oW2 = osc('triangle');
    const gSin = c.createGain(); gSin.gain.value = 0.5;
    this.gSaw = c.createGain(); this.gW1 = c.createGain(); this.gW2 = c.createGain();
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.Q.value = 0.9;
    const src = c.createBufferSource(); src.buffer = noise; src.loop = true; src.loopStart = 0; src.start(0, (idx * 0.77) % 3);
    this.bp = c.createBiquadFilter(); this.bp.type = 'bandpass'; this.bp.Q.value = 6;
    this.gWhir = c.createGain();
    this.gain = c.createGain(); this.gain.gain.value = 0;
    this.oSin.connect(gSin).connect(this.gain);
    this.oSaw.connect(this.gSaw).connect(this.lp).connect(this.gain);
    this.oW1.connect(this.gW1).connect(this.gain);
    this.oW2.connect(this.gW2).connect(this.gain);
    src.connect(this.bp).connect(this.gWhir).connect(this.gain);
    this.direct = c.createGain(); this.spatial = c.createGain();
    this.panner = c.createPanner(); this.panner.panningModel = 'equalpower'; this.panner.distanceModel = 'inverse';
    this.panner.refDistance = DIST.ref; this.panner.rolloffFactor = DIST.rolloff; this.panner.maxDistance = DIST.max;
    this.gain.connect(this.direct).connect(bus.sfx);
    this.gain.connect(this.panner).connect(this.spatial).connect(bus.sfx);
    this.direct.gain.value = 0; this.spatial.gain.value = 0;
    for (const o of [this.oSin, this.oSaw, this.oW1, this.oW2]) o.start();
  }

  /** `rate`: Zeitlupe (1 = normal). `listen`: Hörerposition für Doppler. */
  update(dt: number, car: Car, me: boolean, active: boolean, px: number, py: number, pz: number, lx: number, ly: number, lz: number, rate: number, quiet: number): void {
    const crashed = car.mode === MODE.crash, air = car.mode === MODE.air;
    const aT = 1 - Math.exp(-dt / 0.05), tT = 1 - Math.exp(-dt / 0.09);
    this.v += ((crashed ? this.v * 0.5 : car.v) - this.v) * aT;
    this.thr += ((air ? 0.2 : car.throttle) - this.thr) * tT;
    this.brake += (car.brake - this.brake) * tT;
    const onT = active && !crashed ? 1 : 0;
    this.on += (onT - this.on) * (1 - Math.exp(-dt / (onT ? 0.25 : 0.06)));
    this.pitchFall += ((crashed ? 0.55 : 1) - this.pitchFall) * (1 - Math.exp(-dt / 0.3));

    // Doppler, dezent: nur fremde Autos, aus dem Abstandswechsel zum Hörer
    let dop = 1;
    if (!me) {
      const dx = px - lx, dy = py - ly, dz = pz - lz, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (this.lastDist >= 0 && dt > 0) {
        const vr = (d - this.lastDist) / dt; // > 0: entfernt sich
        dop = Math.abs(vr) > 220 ? 1 : Math.min(1.12, Math.max(0.88, 1 - vr / 780));
      }
      this.lastDist = d;
    } else this.lastDist = -1;
    this.dop += (dop - this.dop) * (1 - Math.exp(-dt / 0.08));

    const x = Math.min(1.15, this.v / TOP), f = (88 + x * TOP * 6.6 + (air ? 25 : 0)) * this.k.f * this.dop * rate * this.pitchFall;
    this.oSin.frequency.value = f; this.oSaw.frequency.value = f * 1.004; this.oW1.frequency.value = f * 3; this.oW2.frequency.value = f * 5.02;
    const t = this.thr, br = this.k.bright;
    this.lp.frequency.value = Math.min(9000, f * (1.3 + 1.5 * t * br) + 160 - this.brake * 120);
    this.gSaw.gain.value = (0.12 + 0.26 * t) * br;
    this.gW1.gain.value = (0.03 + 0.10 * x + 0.05 * t) * this.k.whine;
    this.gW2.gain.value = 0.028 * x * (0.4 + t) * this.k.whine;
    this.bp.frequency.value = Math.min(7000, f * 7);
    this.gWhir.gain.value = 0.05 * x * (0.5 + t);
    const level = 0.5 * (0.07 + 0.2 * x + 0.12 * t * (0.4 + x)) * this.on * quiet;
    this.gain.gain.value = level;
    this.direct.gain.value = me ? 1 : 0; this.spatial.gain.value = me ? 0 : 1.45;
    if (!me) { const p = this.panner; p.positionX.value = px; p.positionY.value = py; p.positionZ.value = pz; }
  }

  mute(): void { this.gain.gain.value = 0; this.on = 0; this.lastDist = -1; }
}

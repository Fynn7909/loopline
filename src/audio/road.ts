import type { Car } from '../../shared/sim.ts';
import { MODE } from '../../shared/sim.ts';
import type { Bus } from './bus.ts';
import type { Shots } from './shots.ts';

export interface RoadSamples { noise: AudioBuffer; crackle: AudioBuffer; squeal: AudioBuffer | null; clack: AudioBuffer[]; thud: AudioBuffer | null }

const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Geräusche der Bahn unter dem eigenen Auto: Rollen, Schienenstöße, Quietschen, Schleiferfunken. */
export class Road {
  private readonly bp: BiquadFilterNode; private readonly gRoll: GainNode;
  private readonly gSq: GainNode; private readonly sq: AudioBufferSourceNode | null; private readonly sqLp: BiquadFilterNode;
  private readonly gSpark: GainNode;
  private readonly oSq1: OscillatorNode; private readonly oSq2: OscillatorNode; private readonly oVib: OscillatorNode; private readonly gTone: GainNode;
  private roll = 0; private squeal = 0; private spark = 0; private dist = 0; private flip = 0;
  plastic = true;
  private readonly shots: Shots; private readonly s: RoadSamples;

  constructor(bus: Bus, shots: Shots, s: RoadSamples) {
    this.shots = shots; this.s = s;
    const c = bus.ctx;
    const noise = c.createBufferSource(); noise.buffer = s.noise; noise.loop = true; noise.start(0, 1.1);
    this.bp = c.createBiquadFilter(); this.bp.type = 'bandpass'; this.bp.Q.value = 0.8;
    this.gRoll = c.createGain(); this.gRoll.gain.value = 0;
    noise.connect(this.bp).connect(this.gRoll).connect(bus.sfx);

    this.gSq = c.createGain(); this.gSq.gain.value = 0;
    this.sqLp = c.createBiquadFilter(); this.sqLp.type = 'lowpass'; this.sqLp.frequency.value = 4800; this.sqLp.Q.value = 0.5;
    if (s.squeal) { this.sq = c.createBufferSource(); this.sq.buffer = s.squeal; this.sq.loop = true; this.sq.connect(this.sqLp).connect(this.gSq).connect(bus.sfx); this.sq.start(); } else this.sq = null;

    // Tonanteil des Quietschens: zwei leicht verstimmte Töne mit Zittern, damit es als Warnung erkennbar bleibt
    this.oSq1 = c.createOscillator(); this.oSq1.type = 'sawtooth'; this.oSq2 = c.createOscillator(); this.oSq2.type = 'triangle'; this.oVib = c.createOscillator(); this.oVib.frequency.value = 7.3;
    const vib = c.createGain(); vib.gain.value = 26; this.oVib.connect(vib); vib.connect(this.oSq1.detune); vib.connect(this.oSq2.detune);
    const tlp = c.createBiquadFilter(); tlp.type = 'lowpass'; tlp.frequency.value = 2600; tlp.Q.value = 2; this.gTone = c.createGain(); this.gTone.gain.value = 0;
    this.oSq1.connect(tlp); this.oSq2.connect(tlp); tlp.connect(this.gTone).connect(bus.sfx);
    this.oSq1.start(); this.oSq2.start(); this.oVib.start();
    const sp = c.createBufferSource(); sp.buffer = s.crackle; sp.loop = true; sp.start(0, 0.3);
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2600; const sl = c.createBiquadFilter(); sl.type = 'lowpass'; sl.frequency.value = 9000;
    this.gSpark = c.createGain(); this.gSpark.gain.value = 0;
    sp.connect(hp).connect(sl).connect(this.gSpark).connect(bus.sfx);
  }

  update(dt: number, car: Car, active: boolean, rate: number, quiet: number): void {
    const drive = active && car.mode === MODE.drive, x = Math.min(1.1, car.v / 64);
    const k = 1 - Math.exp(-dt / 0.07);
    this.roll += ((drive ? x : 0) - this.roll) * k;
    const plastic = this.plastic;
    this.bp.frequency.value = (plastic ? 650 + car.v * 42 : 240 + car.v * 15) * rate;
    this.bp.Q.value = plastic ? 0.9 : 0.45;
    this.gRoll.gain.value = (plastic ? 0.08 : 0.14) * Math.pow(this.roll, 1.25) * quiet;

    // Quietschen: ab load 0,78 ansteigend, mit der Abflugnähe lauter und höher
    const load = drive ? car.load : 0, w = smooth(0.78, 1.25, load), want = Math.min(1, w * 0.75 + car.risk * 0.55) * (drive ? 1 : 0);
    this.squeal += (want - this.squeal) * (1 - Math.exp(-dt / (want > this.squeal ? 0.05 : 0.14)));
    const loud = quiet * Math.min(1, 0.3 + x * 1.5);
    this.gSq.gain.value = this.squeal * 0.3 * loud;
    const tf = (780 + 520 * w + 260 * car.risk) * rate; this.oSq1.frequency.value = tf; this.oSq2.frequency.value = tf * 1.5 * 1.004;
    this.gTone.gain.value = this.squeal * this.squeal * 0.09 * loud;
    if (this.sq) this.sq.playbackRate.value = (0.82 + 0.4 * w + 0.22 * car.risk) * rate;

    // Schleifer: Funken in schnellen Kurven
    const sparkWant = drive ? smooth(0.6, 1.1, car.load) * Math.min(1, x * 1.4) : 0;
    this.spark += (sparkWant - this.spark) * (1 - Math.exp(-dt / 0.1));
    this.gSpark.gain.value = this.spark * 0.35 * quiet;

    // Stöße der Schiene
    if (drive && car.v > 3) {
      this.dist += car.v * dt;
      const spacing = plastic ? 6.5 : 15;
      if (this.dist >= spacing) {
        this.dist -= spacing * Math.floor(this.dist / spacing);
        const s = this.s;
        if (plastic) {
          this.flip = (this.flip + 1 + Math.floor(Math.random() * 2)) % s.clack.length;
          this.shots.play(s.clack[this.flip], (0.12 + 0.28 * x) * quiet, 0.85 + Math.random() * 0.3 + x * 0.1);
          if (s.thud) this.shots.play(s.thud, 0.05 * x * quiet, 1.7 + Math.random() * 0.3);
        } else if (s.thud) this.shots.play(s.thud, (0.05 + 0.12 * x) * quiet, 1.1 + Math.random() * 0.25, false, 0, 0, 0, 0, 900);
      }
    } else this.dist = 0;
  }

  mute(): void { this.gRoll.gain.value = 0; this.gSq.gain.value = 0; this.gTone.gain.value = 0; this.gSpark.gain.value = 0; this.roll = this.squeal = this.spark = 0; }
}

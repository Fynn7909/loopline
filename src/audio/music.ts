/**
 * Menümusik: eigene kleine Komposition (C-Dur, 84 BPM, acht Takte), beim Laden einmal offline gerechnet
 * und als nahtlose Schleife abgespielt. Der Hall-Ausklang wird auf den Anfang gefaltet, deshalb gibt es keine Naht.
 */
export interface NoteSet { c2: AudioBuffer; c3: AudioBuffer; c4: AudioBuffer; c5: AudioBuffer }

const BPM = 84, BEAT = 60 / BPM, BARS = 8, LOOP = BARS * 4 * BEAT, TAIL = 3.2;
/** Akkorde als Halbtöne über C3, Wurzel unter C2. */
const CHORDS: { root: number; tones: number[] }[] = [
  { root: 0, tones: [0, 4, 7, 11] },    // Cmaj7
  { root: -7, tones: [0, 4, 7, 14] },   // Fmaj9
  { root: 0, tones: [0, 4, 7, 14] },    // Cmaj9
  { root: -5, tones: [0, 4, 7, 9] },    // G6
  { root: 0, tones: [0, 4, 7, 11] },    // Cmaj7
  { root: -7, tones: [0, 4, 7, 11] },   // Fmaj7
  { root: -3, tones: [0, 3, 7, 10] },   // Am7
  { root: -5, tones: [0, 5, 7, 12] },   // Gsus4
];
/** Wurzel des Akkords in Halbtönen über C3 (für die Lage der Pad-Töne). */
const PAD_BASE = [0, -7, 0, -5, 0, -7, -3, -5];
const MELODY: [number, number, number][] = [ // Takt, Schlag, Halbton über C3
  [0, 0, 28], [0, 2.5, 26], [1, 0, 24], [1, 1.5, 28], [1, 3, 26], [2, 0, 29], [2, 2, 28], [3, 0, 26], [3, 2, 23],
  [4, 0, 28], [4, 1.5, 31], [4, 3, 28], [5, 0, 31], [5, 2, 28], [6, 0, 29], [6, 1.5, 28], [6, 3, 24], [7, 0, 26], [7, 2.5, 23],
];

const rate = (semi: number): number => Math.pow(2, semi / 12);

export async function renderMenuMusic(sr: number, n: NoteSet): Promise<AudioBuffer> {
  const total = Math.ceil((LOOP + TAIL) * sr), oc = new OfflineAudioContext(2, total, sr);
  const dry = oc.createGain(); dry.gain.value = 1; dry.connect(oc.destination);
  const conv = oc.createConvolver(), wet = oc.createGain(); wet.gain.value = 0.42;
  const irLen = Math.floor(2.6 * sr), ir = oc.createBuffer(2, irLen, sr);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0, s = 7 + c * 13; for (let i = 0; i < irLen; i++) { s = (s * 1664525 + 1013904223) >>> 0; lp += ((s / 4294967296) * 2 - 1 - lp) * 0.35; d[i] = lp * Math.pow(1 - i / irLen, 3.2) * 0.9; } }
  conv.buffer = ir; conv.connect(wet).connect(oc.destination);
  const bus = oc.createGain(); bus.connect(dry); bus.connect(conv);

  const note = (buf: AudioBuffer, t: number, r: number, g: number, pan: number): void => {
    const s = oc.createBufferSource(), gg = oc.createGain(), p = oc.createStereoPanner();
    s.buffer = buf; s.playbackRate.value = r; gg.gain.value = g; p.pan.value = pan; s.connect(gg).connect(p).connect(bus); s.start(t);
  };
  const piano = (semi: number, t: number, g: number, pan: number): void => {
    if (semi < 9) note(n.c3, t, rate(semi), g, pan); else if (semi < 21) note(n.c4, t, rate(semi - 12), g, pan); else note(n.c5, t, rate(semi - 24), g, pan);
  };
  const hz = (semi: number): number => 130.81 * rate(semi);
  const pad = (semi: number, t: number, dur: number, g: number): void => {
    const lp = oc.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1000; lp.Q.value = 0.4;
    const e = oc.createGain(); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + 0.9); e.gain.setValueAtTime(g, t + dur - 0.6); e.gain.linearRampToValueAtTime(0, t + dur + 1.1);
    lp.connect(e).connect(bus);
    for (const det of [-6, 6]) { const o = oc.createOscillator(); o.type = 'triangle'; o.frequency.value = hz(semi); o.detune.value = det; o.connect(lp); o.start(t); o.stop(t + dur + 1.2); }
  };
  for (let b = 0; b < BARS; b++) {
    const t0 = b * 4 * BEAT, ch = CHORDS[b];
    // Bass: lange Wurzel, leiser Nachschlag
    note(n.c2, t0, rate(ch.root), 0.55, 0); note(n.c2, t0 + 2 * BEAT, rate(ch.root), 0.28, 0);
    // Pad: Akkord
    for (const tone of ch.tones) pad(PAD_BASE[b] + tone - (tone > 11 ? 12 : 0) + 12, t0, 4 * BEAT, 0.022);
    // Arpeggio in Achteln
    const tones = ch.tones.map(x => PAD_BASE[b] + x + 12), seq = [0, 1, 2, 3, 2, 1, 2, 1];
    for (let i = 0; i < 8; i++) piano(tones[seq[i]], t0 + i * BEAT / 2, i % 2 ? 0.11 : 0.17, (i % 4 - 1.5) * 0.18);
  }
  for (const [bar, beat, semi] of MELODY) piano(semi, (bar * 4 + beat) * BEAT, 0.32, 0.1);
  const r = await oc.startRendering();

  // Ausklang auf den Anfang falten, danach auf feste Lautheit bringen
  const L = Math.floor(LOOP * sr), out = new AudioBuffer({ length: L, numberOfChannels: 2, sampleRate: sr });
  let ss = 0, cnt = 0;
  for (let c = 0; c < 2; c++) {
    const i = r.getChannelData(c), d = out.getChannelData(c);
    for (let k = 0; k < L; k++) d[k] = i[k];
    for (let k = 0; k < i.length - L && k < L; k++) d[k] += i[L + k];
    for (let k = 0; k < L; k++) { ss += d[k] * d[k]; cnt++; }
  }
  const g = 0.075 / Math.max(1e-6, Math.sqrt(ss / cnt));
  for (let c = 0; c < 2; c++) { const d = out.getChannelData(c); for (let k = 0; k < L; k++) d[k] *= g; }
  return out;
}

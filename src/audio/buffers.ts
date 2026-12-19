/** Laden, Schleifen nahtlos machen, Rauschen und Knistern erzeugen. */
const BASE = import.meta.env.BASE_URL;

export async function loadBuffer(ctx: BaseAudioContext, name: string): Promise<AudioBuffer | null> {
  try {
    const r = await fetch(`${BASE}audio/${name}.mp3`);
    if (!r.ok) return null;
    const data = await r.arrayBuffer();
    // Rückruf-Form, weil ältere Safari-Versionen kein Versprechen liefern.
    return await new Promise<AudioBuffer>((res, rej) => { void ctx.decodeAudioData(data, res, rej); });
  } catch { return null; }
}

/** Schleifennaht verstecken: das Ende wird sanft in den Anfang eingeblendet (gleiche Leistung). */
export function loopable(ctx: BaseAudioContext, b: AudioBuffer, fade: number): AudioBuffer {
  const F = Math.min(Math.floor(fade * b.sampleRate), Math.floor(b.length / 3)), L = b.length - F;
  const o = ctx.createBuffer(b.numberOfChannels, L, b.sampleRate);
  for (let c = 0; c < b.numberOfChannels; c++) {
    const i = b.getChannelData(c), d = o.getChannelData(c);
    for (let k = 0; k < L; k++) d[k] = i[k];
    for (let k = 0; k < F; k++) { const a = (k / F) * Math.PI / 2; d[k] = i[k] * Math.sin(a) + i[L + k] * Math.cos(a); }
  }
  return o;
}

let seed = 12345;
const rnd = (): number => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

/** Weißes Rauschen, nahtlos. */
export function makeNoise(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const n = Math.floor(ctx.sampleRate * (seconds + 0.25)), raw = ctx.createBuffer(1, n, ctx.sampleRate), d = raw.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = rnd() * 2 - 1;
  return loopable(ctx, raw, 0.25);
}

/** Spärliche, kurze Knackser (Schleifer auf der Schiene), nahtlos weil Anfang und Ende leer bleiben. */
export function makeCrackle(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const sr = ctx.sampleRate, n = Math.floor(sr * seconds), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
  const pops = Math.floor(seconds * 70);
  for (let p = 0; p < pops; p++) {
    const at = Math.floor((0.05 + rnd() * (seconds - 0.1)) * sr), amp = (0.2 + rnd() * rnd() * 0.8) * (rnd() < 0.5 ? -1 : 1), len = Math.floor(sr * (0.0006 + rnd() * 0.0016));
    for (let k = 0; k < len && at + k < n; k++) d[at + k] += amp * Math.exp(-k / (len * 0.35)) * (k % 2 ? 0.7 : 1);
  }
  return b;
}

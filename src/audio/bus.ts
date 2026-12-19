/** Ausgangskette: Effekte und Musik getrennt regelbar, danach Begrenzer, damit nichts übersteuert. */
export interface Bus {
  ctx: AudioContext;
  /** Alles außer Musik. */
  sfx: GainNode;
  music: GainNode;
  /** Letzter Knoten vor den Lautsprechern (für Aufnahmen im Test). */
  out: AudioNode;
}

const softClip = (): Float32Array<ArrayBuffer> => {
  const n = 2048, c = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(x * 1.1) / Math.tanh(1.1); }
  return c;
};

export function makeBus(ctx: AudioContext): Bus {
  const sfx = ctx.createGain(), music = ctx.createGain(), master = ctx.createGain();
  master.gain.value = 0.9;
  const lim = ctx.createDynamicsCompressor();
  lim.threshold.value = -6; lim.knee.value = 3; lim.ratio.value = 14; lim.attack.value = 0.003; lim.release.value = 0.14;
  const clip = ctx.createWaveShaper(); clip.curve = softClip(); clip.oversample = '2x';
  sfx.connect(master); music.connect(master); master.connect(lim); lim.connect(clip); clip.connect(ctx.destination);
  return { ctx, sfx, music, out: clip };
}

/** Lautstärke 0…1 wahrnehmungsnah (quadratisch); 0 ist wirklich stumm. */
export function setLevel(bus: Bus, node: GainNode, v: number): void {
  const t = bus.ctx.currentTime, g = v <= 0 ? 0 : v * v;
  node.gain.cancelScheduledValues(t);
  node.gain.setTargetAtTime(g, t, 0.04);
  if (g === 0) node.gain.setValueAtTime(0, t + 0.3);
}

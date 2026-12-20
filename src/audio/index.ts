import type * as THREE from 'three';
import type { AudioCar, GameAudio, UiSound } from '../contracts.ts';
import { ITEMS, type ItemId } from '../../shared/chaos.ts';
import type { RaceEvent } from '../../shared/protocol.ts';
import type { CarPose } from '../render/pose.ts';
import { MODE } from '../../shared/sim.ts';
import { makeBus, setLevel, type Bus } from './bus.ts';
import { loadBuffer, loopable, makeCrackle, makeNoise } from './buffers.ts';
import { EngineVoice } from './engine.ts';
import { Road } from './road.ts';
import { Shots } from './shots.ts';
import { Ambience } from './ambience.ts';
import { renderMenuMusic } from './music.ts';

const UI: Record<UiSound, { file: string; gain: number }> = {
  tap: { file: 'ui_tap', gain: 0.36 }, back: { file: 'ui_back', gain: 0.5 }, ready: { file: 'ui_ready', gain: 0.29 }, join: { file: 'ui_join', gain: 0.37 },
  leave: { file: 'ui_leave', gain: 0.4 }, start: { file: 'ui_start', gain: 0.55 }, error: { file: 'ui_error', gain: 0.4 }, toggle: { file: 'ui_toggle', gain: 0.28 },
};
/** Klang beim Benutzen eines Items: Datei, Pegel, Tonhöhe. */
const ITEM: Record<ItemId, [string, number, number]> = {
  turbo: ['i_turbo', 0.6, 1], turbo3: ['i_turbo', 0.6, 1.12], schubser: ['i_schubs', 0.6, 1], rakete: ['i_rakete', 0.7, 1.1], oel: ['i_oel', 0.6, 0.8],
  schild: ['i_schild', 0.5, 1], magnet: ['i_magnet', 0.5, 1], blitz: ['i_blitz', 0.7, 1], geist: ['i_geist', 0.6, 0.85], haftung: ['i_haft', 0.4, 1],
};
const PLASTIC = new Set(['kinderzimmer', 'wohnzimmer']);

/** Zustand, den Tests von außen lesen können (nur mit ?test). */
export interface AudioDebug { ctx: AudioContext; bus: Bus; shots: Shots; music: AudioBuffer | null; ready: boolean; updateMs: number }
let debug: AudioDebug | null = null;
export const audioDebug = (): AudioDebug | null => debug;

export function createAudio(): GameAudio {
  let bus: Bus | null = null, shots: Shots | null = null, road: Road | null = null, amb: Ambience | null = null;
  const engines: EngineVoice[] = [], active: boolean[] = [false, false, false, false];
  const bufs: Record<string, AudioBuffer> = {};
  let vMusic = 0.7, vFx = 0.8, scene: string | null = null, ready = false, hidden = false;
  let musicGain: GainNode | null = null, musicBuf: AudioBuffer | null = null;
  let rate = 1, quiet = 1, startX = 0, startY = 0, startZ = 0, haveStart = false, lastSceneId = '';
  let ms = 0;

  const applyVolumes = (): void => { if (bus) { setLevel(bus, bus.sfx, vFx); setLevel(bus, bus.music, vMusic); } };
  const applyScene = (): void => {
    if (!bus) return;
    const menu = scene === 'menu';
    if (musicGain) { const t = bus.ctx.currentTime; musicGain.gain.cancelScheduledValues(t); musicGain.gain.setTargetAtTime(menu ? 1 : 0, t, menu ? 0.8 : 0.5); }
    if (amb) amb.set(scene && scene !== 'menu' ? scene : null);
    if (road) road.plastic = scene ? PLASTIC.has(scene) : true;
    if (scene !== lastSceneId) { haveStart = false; lastSceneId = scene ?? ''; }
  };

  const load = async (c: AudioContext): Promise<void> => {
    const names = [
      ...Object.values(UI).map(u => u.file), 'lap', 'bump', 'land', 'respawn', 'lane', 'takeoff', 'crash', 'fanfare', 'squeal', 'clack_1', 'clack_2', 'clack_3', 'clack_4',
      'note_c2', 'note_c3', 'note_c4', 'note_c5', 'amb_fire', 'amb_clock', 'amb_murmur', 'amb_waves', 'amb_wind', 'robin_1', 'robin_2', 'robin_3', 'crow', 'cheer',
      ...Object.values(ITEM).map(q => q[0]), 'i_kiste', 'i_block', 'i_bumm',
    ];
    // Menütöne zuerst, der Rest danach; alles im Hintergrund.
    for (const n of names) { const b = await loadBuffer(c, n); if (b) bufs[n] = b; }
    if (!bus) return;
    const noise = makeNoise(c, 4), sq = bufs.squeal ? loopable(c, bufs.squeal, 0.35) : null;
    road = new Road(bus, shots!, { noise, crackle: makeCrackle(c, 3), squeal: sq, clack: [1, 2, 3, 4].map(i => bufs[`clack_${i}`]).filter(Boolean), thud: bufs.land ?? null });
    road.plastic = scene ? PLASTIC.has(scene) : true;
    const L = (n: string, f = 1.2): AudioBuffer | null => (bufs[n] ? loopable(c, bufs[n], f) : null);
    const [fire, clock, murmur, waves, wind] = [L('amb_fire'), L('amb_clock', 0.2), L('amb_murmur'), L('amb_waves', 1.5), L('amb_wind')];
    if (fire && clock && murmur && waves && wind) amb = new Ambience(bus, shots!, { fire, clock, murmur, waves, wind, robin: [1, 2, 3].map(i => bufs[`robin_${i}`]).filter(Boolean), crow: bufs.crow ?? null, cheer: bufs.cheer ?? null });
    ready = true; if (debug) debug.ready = true;
    applyScene();
    if (bufs.note_c2 && bufs.note_c3 && bufs.note_c4 && bufs.note_c5) {
      try {
        musicBuf = await renderMenuMusic(c.sampleRate, { c2: bufs.note_c2, c3: bufs.note_c3, c4: bufs.note_c4, c5: bufs.note_c5 });
        if (debug) debug.music = musicBuf;
        if (!bus) return;
        const s = c.createBufferSource(); s.buffer = musicBuf; s.loop = true; musicGain = c.createGain(); musicGain.gain.value = 0;
        s.connect(musicGain).connect(bus.music); s.start(); applyScene();
      } catch { /* Musik bleibt dann aus */ }
    }
  };

  const suspendResume = (): void => {
    if (!bus) return; const c = bus.ctx;
    if (document.hidden) { hidden = true; for (const e of engines) e.mute(); road?.mute(); amb?.mute(); void c.suspend(); }
    else { hidden = false; void c.resume(); }
  };

  const spatialAt = (p: CarPose): [number, number, number] => [p.pos.x, p.pos.y, p.pos.z];
  const buf = (n: string): AudioBuffer | null => bufs[n] ?? null;

  return {
    unlock() {
      if (bus) { void bus.ctx.resume(); return; }
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      let c: AudioContext;
      try { c = new AC({ latencyHint: 'interactive' }); } catch { return; }
      bus = makeBus(c); shots = new Shots(bus);
      const noise = makeNoise(c, 3);
      for (let i = 0; i < 4; i++) engines.push(new EngineVoice(bus, i, noise));
      // Safari/iPad: nach Unterbrechung (Anruf, Sperre) wieder aufnehmen
      c.addEventListener('statechange', () => { if (!hidden && (c.state as string) === 'interrupted') void c.resume(); });
      document.addEventListener('visibilitychange', suspendResume);
      const again = (): void => { if (!hidden && c.state !== 'running') void c.resume(); };
      addEventListener('pointerdown', again); addEventListener('keydown', again);
      void c.resume();
      applyVolumes();
      if (new URLSearchParams(location.search).has('test')) { debug = { ctx: c, bus, shots, music: null, ready: false, updateMs: 0 }; Object.assign(window, { __llAudio: debug }); }
      void load(c);
      applyScene();
    },

    volumes(music, effects) { vMusic = Math.min(1, Math.max(0, music)); vFx = Math.min(1, Math.max(0, effects)); applyVolumes(); },

    scene(id) { if (id === scene) return; scene = id; applyScene(); },

    ui(s) {
      if (!bus || !shots) return;
      const u = UI[s]; shots.play(buf(u.file), u.gain, s === 'tap' ? 0.97 + Math.random() * 0.06 : 1);
    },

    light(n) {
      if (!shots) return;
      if (n === 'go') { shots.tone(880, 0.75, 0.32, 'sine'); shots.tone(1318.5, 0.7, 0.22, 'sine', 0.06); shots.tone(1760, 0.55, 0.1, 'triangle', 0.12); shots.tone(440, 0.8, 0.12, 'triangle'); }
      else { shots.tone(392, 0.32, 0.3, 'sine', 0, 0.012); shots.tone(784, 0.2, 0.05, 'triangle', 0, 0.012); }
    },

    event(e: RaceEvent, me: boolean, pose: CarPose, last) {
      if (!shots || !bus || hidden) return;
      const [x, y, z] = spatialAt(pose), sp = !me;
      switch (e.type) {
        case 'lane': shots.play(buf('lane'), me ? 0.38 : 0.25, 0.95 + Math.random() * 0.1, sp, x, y, z, me ? -e.dir * 0.25 : 0); break;
        case 'bump': shots.play(buf('bump'), (me ? 0.55 : 0.4) * (0.4 + 0.6 * e.power), 0.85 + Math.random() * 0.2 - e.power * 0.15, sp, x, y, z); shots.play(buf('land'), 0.25 * e.power, 1.2, sp, x, y, z); break;
        case 'takeoff': shots.play(buf('takeoff'), me ? 0.45 : 0.28, 0.9, sp, x, y, z); break;
        case 'land': shots.play(buf('land'), (me ? 0.9 : 0.55) * (0.35 + 0.65 * e.power), 0.9 + Math.random() * 0.15, sp, x, y, z); shots.play(buf('bump'), 0.2 * e.power, 0.8, sp, x, y, z); break;
        case 'crash': { const p = Math.min(1, 0.4 + e.v / 60); shots.play(buf('crash'), (me ? 0.85 : 0.6) * p, 0.95 + Math.random() * 0.1, sp, x, y, z); shots.play(buf('land'), (me ? 0.8 : 0.5) * p, 0.7, sp, x, y, z, 0, 700); break; }
        case 'respawn': shots.play(buf('respawn'), me ? 0.5 : 0.3, 0.7, sp, x, y, z); shots.play(buf('land'), me ? 0.3 : 0.15, 1.3, sp, x, y, z); break;
        case 'lap': if (me) { shots.play(buf('lap'), last ? 0.5 : 0.4, last ? 1.26 : 1); if (last) shots.play(buf('ui_start'), 0.45, 1.26); } break;
        case 'finish': if (me) { if (e.place === 1) { shots.play(buf('fanfare'), 0.5); shots.play(buf('cheer'), 0.3, 1); } else shots.play(buf('ui_start'), 0.5); } break;
        case 'kiste': if (me) shots.play(buf('i_kiste'), 0.35); break;
        case 'item': { const q = ITEM[ITEMS[e.item] as ItemId]; if (q) shots.play(buf(q[0]), me ? q[1] : q[1] * 0.7, q[2] * (0.97 + Math.random() * 0.06), sp, x, y, z); break; }
        case 'treffer': if (e.schild) shots.play(buf('i_block'), me ? 0.7 : 0.4, 1, sp, x, y, z); else if (ITEMS[e.item] === 'rakete') shots.play(buf('i_bumm'), me ? 0.8 : 0.5, 1, sp, x, y, z); else if (ITEMS[e.item] === 'oel') shots.play(buf('squeal'), me ? 0.5 : 0.3, 1.1, sp, x, y, z); else shots.play(buf('bump'), me ? 0.6 : 0.4, 0.8, sp, x, y, z); break;
        case 'falsestart': if (me) shots.play(buf('ui_error'), 0.6); break;
      }
    },

    update(dt: number, cars: AudioCar[], camera: THREE.Camera, slow: number) {
      if (!bus || !shots || hidden || dt <= 0) return;
      const t0 = performance.now(), c = bus.ctx;
      rate = Math.max(0.25, Math.pow(Math.min(1, Math.max(0, slow)), 0.7)); shots.rate = rate;
      // Hörer folgt der Kamera
      const e = camera.matrixWorld.elements, lx = e[12], ly = e[13], lz = e[14], L = c.listener;
      if (L.positionX) {
        L.positionX.value = lx; L.positionY.value = ly; L.positionZ.value = lz;
        L.forwardX.value = -e[8]; L.forwardY.value = -e[9]; L.forwardZ.value = -e[10]; L.upX.value = e[4]; L.upY.value = e[5]; L.upZ.value = e[6];
      } else { L.setPosition(lx, ly, lz); L.setOrientation(-e[8], -e[9], -e[10], e[4], e[5], e[6]); }

      let meCar: AudioCar | null = null;
      for (let i = 0; i < cars.length; i++) if (cars[i].me) meCar = cars[i];
      // Draufsicht: Kamera hoch über dem eigenen Auto, schaut steil nach unten, insgesamt leiser
      let quietT = 1;
      if (meCar) { const dx = lx - meCar.pose.pos.x, dy = ly - meCar.pose.pos.y, dz = lz - meCar.pose.pos.z; if (-e[9] < -0.7 && dx * dx + dy * dy + dz * dz > 400) quietT = 0.5; }
      quiet += (quietT - quiet) * (1 - Math.exp(-dt / 0.4));

      for (let i = 0; i < 4; i++) {
        const a = i < cars.length ? cars[i] : null;
        if (!a) { if (active[i]) { engines[i].mute(); active[i] = false; } continue; }
        active[i] = true;
        const p = a.pose.pos;
        engines[i].update(dt, a.car, a.me, a.active, p.x, p.y, p.z, lx, ly, lz, rate, quiet);
      }
      if (road) {
        if (meCar) road.update(dt, meCar.car, meCar.active, rate, quiet); else road.mute();
      }
      if (amb) {
        let d = -1;
        if (meCar && meCar.active) {
          const p = meCar.pose.pos;
          if (!haveStart && meCar.car.s < 80 && meCar.car.mode !== MODE.crash) { startX = p.x; startY = p.y; startZ = p.z; haveStart = true; }
          if (haveStart) d = Math.hypot(p.x - startX, p.y - startY, p.z - startZ);
        }
        amb.update(dt, d, rate, quiet);
      }
      ms += (performance.now() - t0 - ms) * 0.05; if (debug) debug.updateMs = ms;
    },
  };
}

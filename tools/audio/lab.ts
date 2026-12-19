// Prüfstand für den Ton: spielt gestellte Szenen mit echter createAudio() und nimmt den Ausgang auf.
import * as THREE from 'three';
import { createAudio, audioDebug } from '../../src/audio/index.ts';
import { newCar, MODE, type Car } from '../../shared/sim.ts';
import { newPose, type CarPose } from '../../src/render/pose.ts';
import type { AudioCar } from '../../src/contracts.ts';

const audio = createAudio();
const cam = new THREE.PerspectiveCamera(60, 1.7, 0.1, 1000);
const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
let rec: { l: Float32Array[]; r: Float32Array[]; node: ScriptProcessorNode } | null = null;
const created = { n: 0 };
{ // Knoten zählen
  const P = BaseAudioContext.prototype as unknown as Record<string, (...a: unknown[]) => unknown>;
  for (const k of Object.keys(P)) if (k.startsWith('create')) { const f = P[k]; P[k] = function (this: unknown, ...a: unknown[]) { created.n++; return f.apply(this, a); }; }
}

function mkCar(i: number, s: number, v: number, lane = i): AudioCar {
  const car = newCar(lane); car.s = s; car.v = v; car.throttle = 1;
  return { car, pose: newPose(), me: i === 0, active: true };
}
function place(a: AudioCar, x: number, y: number, z: number) { a.pose.pos.set(x, y, z); }

const api = {
  async start(track: string | null, music = 0.7, fx = 0.8) {
    audio.unlock(); audio.volumes(music, fx); audio.scene(track);
    const d = audioDebug()!; await d.ctx.resume();
    while (!d.ready) await sleep(100);
    await sleep(300);
  },
  setScene: (s: string | null) => audio.scene(s),
  ui: (s: string) => audio.ui(s as never),
  light: (n: number | 'go') => audio.light(n),
  event: (e: unknown, me: boolean, x = 0, y = 0, z = 0) => { const p = newPose(); p.pos.set(x, y, z); audio.event(e as never, me, p); },
  volumes: (m: number, f: number) => audio.volumes(m, f),
  info() { const d = audioDebug()!; return { state: d.ctx.state, sr: d.ctx.sampleRate, live: d.shots.live, updateMs: d.updateMs, created: created.n, music: d.music ? d.music.length / d.music.sampleRate : 0 }; },
  startRec() {
    const d = audioDebug()!; const node = d.ctx.createScriptProcessor(4096, 2, 2); rec = { l: [], r: [], node };
    node.onaudioprocess = e => { rec!.l.push(e.inputBuffer.getChannelData(0).slice()); rec!.r.push(e.inputBuffer.getChannelData(1).slice()); };
    d.bus.out.connect(node); node.connect(d.ctx.destination);
  },
  stopRec(): string {
    const d = audioDebug()!; const r = rec!; d.bus.out.disconnect(r.node); r.node.disconnect(); rec = null;
    const n = r.l.reduce((a, b) => a + b.length, 0), out = new Int16Array(n * 2); let k = 0;
    for (let c = 0; c < r.l.length; c++) for (let i = 0; i < r.l[c].length; i++) { out[k++] = Math.max(-1, Math.min(1, r.l[c][i])) * 32767; out[k++] = Math.max(-1, Math.min(1, r.r[c][i])) * 32767; }
    let s = ''; const u = new Uint8Array(out.buffer); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
    return btoa(s);
  },
  /** Menümusik als Aufnahme: `loops` mal hintereinander (zum Prüfen der Naht), als Base64. */
  musicWav(loops: number): string {
    const m = audioDebug()!.music!, n = m.length, out = new Int16Array(n * loops * 2); let k = 0;
    const a = m.getChannelData(0), b = m.getChannelData(1);
    for (let l = 0; l < loops; l++) for (let i = 0; i < n; i++) { out[k++] = a[i] * 32767; out[k++] = b[i] * 32767; }
    let s = ''; const u = new Uint8Array(out.buffer); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
    return btoa(s);
  },
  /** Szene im Echtzeitlauf: `f(t, cars, dt)` setzt Zustände, Dauer in Sekunden. */
  async play(name: string, secs: number, slowAt = -1) {
    cam.position.set(0, 3, 12); cam.lookAt(0, 1, 0); cam.updateMatrixWorld(true);
    const cars: AudioCar[] = [mkCar(0, 10, 0), mkCar(1, 25, 0), mkCar(2, 40, 0), mkCar(3, 55, 0)];
    const t0 = performance.now(); let last = t0, worst = 0, sum = 0, cnt = 0;
    const evts: { t: number; f: () => void }[] = [];
    scenes[name](cars, evts, cam);
    let ei = 0; evts.sort((a, b) => a.t - b.t);
    while (true) {
      const now = performance.now(), t = (now - t0) / 1000, dt = Math.min(0.1, (now - last) / 1000); last = now;
      if (t > secs) break;
      while (ei < evts.length && evts[ei].t <= t) evts[ei++].f();
      for (const c of cars) frames[name]?.(c, t, cars, cam);
      cam.updateMatrixWorld(true);
      const u0 = performance.now(); audio.update(dt, cars, cam, slowAt >= 0 && t > slowAt ? 0.4 : 1); const u = performance.now() - u0; worst = Math.max(worst, u); sum += u; cnt++;
      await sleep(16);
    }
    return { worstUpdateMs: +worst.toFixed(3), meanUpdateMs: +(sum / cnt).toFixed(3), frames: cnt };
  },
};
type Evt = { t: number; f: () => void }[];
const scenes: Record<string, (cars: AudioCar[], ev: Evt, cam: THREE.PerspectiveCamera) => void> = {};
const frames: Record<string, (c: AudioCar, t: number, cars: AudioCar[], cam: THREE.PerspectiveCamera) => void> = {};

// 1 Motor: Anfahren 12 s, Gas weg 4 s, Bremsen 3 s; nur ein Auto
scenes.engine = (cars, ev) => { cars.slice(1).forEach(c => (c.active = false)); void ev; };
frames.engine = (c, t, cars) => {
  if (c !== cars[0]) return;
  c.car.v = t < 12 ? 64 * (t / 12) ** 0.8 : t < 16 ? Math.max(12, 64 - (t - 12) * 11) : Math.max(0, 20 - (t - 16) * 7);
  c.car.throttle = t < 12 ? 1 : 0; c.car.brake = t > 16 ? 1 : 0; c.car.s += c.car.v / 60; place(c, 0, 0, 0);
};
// 2 Kurve mit Quietschen bis Abflug und Wiederaufstellen
scenes.corner = (cars, ev) => {
  cars.slice(1).forEach(c => (c.active = false));
  ev.push({ t: 9.0, f: () => { cars[0].car.mode = MODE.crash; api.event({ type: 'crash', car: 0, side: 1, v: 45, tick: 0 }, true); } });
  ev.push({ t: 12.5, f: () => { cars[0].car.mode = MODE.drive; cars[0].car.risk = 0; cars[0].car.load = 0; api.event({ type: 'respawn', car: 0, tick: 0 }, true); } });
  ev.push({ t: 2, f: () => api.event({ type: 'lane', car: 0, dir: 1, tick: 0 }, true) });
  ev.push({ t: 3, f: () => api.event({ type: 'lane', car: 0, dir: -1, tick: 0 }, true) });
};
frames.corner = (c, t, cars) => {
  if (c !== cars[0] || c.car.mode === MODE.crash) return;
  const k = c.car; k.v = 45; k.throttle = 1; k.brake = 0; k.s = 10; place(c, 0, 0, 0);
  k.load = t < 4 ? 0.4 : Math.min(1.35, 0.4 + (t - 4) * 0.19); k.risk = t < 6.5 ? 0 : Math.min(0.99, (t - 6.5) * 0.4);
  if (t > 12.5) { k.load = 0.3; k.risk = 0; k.v = 15 + (t - 12.5) * 8; }
};
// 3 Start mit Ampel, vier Autos
scenes.start = (cars, ev) => {
  ev.push({ t: 1, f: () => api.light(1) }, { t: 2, f: () => api.light(2) }, { t: 3, f: () => api.light(3) }, { t: 4.2, f: () => api.light('go') });
  ev.push({ t: 6, f: () => api.event({ type: 'bump', car: 1, other: 0, power: 0.6, tick: 0 }, true) });
  ev.push({ t: 8.5, f: () => api.event({ type: 'takeoff', car: 0, tick: 0 }, true) }, { t: 9.1, f: () => api.event({ type: 'land', car: 0, power: 0.8, tick: 0 }, true) });
  ev.push({ t: 11, f: () => api.event({ type: 'lap', car: 0, lap: 1, time: 20, tick: 0 }, true) });
  ev.push({ t: 14, f: () => api.event({ type: 'finish', car: 0, place: 1, time: 60, tick: 0 }, true) });
  cars.forEach((c, i) => { c.car.lane = i; place(c, -i * 6, 0, (i - 1.5) * 3); });
};
frames.start = (c, t, cars) => {
  const i = cars.indexOf(c), k = c.car; const on = t > 4.2 - (i === 2 ? 0.3 : 0);
  k.throttle = on ? 1 : (t > 3.3 && i === 0 ? 0.6 : 0); k.v = on ? Math.min(60, (t - 4.2 + (i === 2 ? 0.3 : 0)) * 14) : 0;
  place(c, -i * 6 + (on ? (t - 4.2) * (t - 4.2) * 7 : 0), 0, (i - 1.5) * 3); k.s = 10 + k.v * 0.1;
};
// 4 Vorbeifahrt: ein Auto fährt von links nach rechts (v=50), danach eines von rechts nach links; Hörer steht
scenes.pass = (cars) => { cars[0].me = false; cars[0].active = false; cars.slice(2).forEach(c => (c.active = false)); cars[1].me = false; };
frames.pass = (c, t, cars, cam) => {
  cam.position.set(0, 2, 0); cam.lookAt(10, 1, 0); cam.updateMatrixWorld(true);
  if (c !== cars[1]) return; const k = c.car; k.v = 50; k.throttle = 1; k.s = 20;
  if (t < 4) place(c, -100 + t * 50, 0, 5); else if (t < 5) place(c, 1000, 0, 0); else place(c, 100 - (t - 5) * 50, 0, -5);
};
// 5 Fahrt für Umgebung: eigenes Auto gleichmäßig
scenes.cruise = (cars) => { cars.slice(1).forEach(c => (c.active = false)); };
frames.cruise = (c, t, cars) => { if (c !== cars[0]) return; const k = c.car; k.v = 30; k.throttle = 0.5; k.s = 40 + t * 20; place(c, t * 30, 0, 0); k.load = 0.3; };
// 6 Dicht an Start: Auto steht an der Linie
scenes.grid = (cars) => { cars.slice(1).forEach(c => (c.active = false)); };
frames.grid = (c, t, cars) => { if (c !== cars[0]) return; const k = c.car; k.v = t > 8 ? 30 : 0; k.throttle = t > 8 ? 0.5 : 0; k.s = t > 8 ? 10 + (t - 8) * 30 : 10; place(c, t > 8 ? (t - 8) * 30 : 0, 0, 0); };
// Umgebung allein, kein Auto
scenes.amb = (cars) => { cars.forEach(c => (c.active = false)); };
// 7 Zeitlupe beim Zieleinlauf
scenes.slow = (cars) => { cars.slice(1).forEach(c => (c.active = false)); };
frames.slow = frames.cruise;

Object.assign(window, { lab: api, labReady: true });

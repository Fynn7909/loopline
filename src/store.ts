import { cleanCar, cleanColor, cleanName, type CarId } from '../shared/protocol.ts';
import { QUALITIES, type Quality, type Settings } from './contracts.ts';
const KEY = 'loopline.v1';
/** Erster Start: zufällige Farbe, damit nicht alle im gleichen Rot stehen. */
const ANFANG = ['#c8372d', '#2f6fd0', '#e0a526', '#3a9a62', '#e8e6e0', '#e0662b', '#6b4bb3', '#1f9aa8'];
export interface Saved { name: string; car: CarId; color: string; settings: Settings; /** Grafikstufe selbst gewählt */ tuned: boolean; /** Grafikkarte schon gemessen */ measured: boolean }
const num = (x: unknown, d: number, lo: number, hi: number) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d);
export function load(): Saved {
  let r: Record<string, any> = {};
  try { r = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}; } catch { /* erster Start */ }
  const s = r.settings ?? {};
  return { name: cleanName(r.name), car: cleanCar(r.car), color: cleanColor(r.color ?? ANFANG[Math.floor(Math.random() * ANFANG.length)]), tuned: r.tuned === true, measured: r.measured === true,
    settings: { quality: QUALITIES.includes(s.quality as Quality) ? s.quality : 'mittel', music: num(s.music, 0.5, 0, 1), effects: num(s.effects, 0.8, 0, 1), shake: num(s.shake, 1, 0, 1), sensitivity: num(s.sensitivity, 1, 0.2, 3) } };
}
export function save(s: Saved): void { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* privat */ } }

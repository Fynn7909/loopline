import type { Car, SimEvent } from './sim.ts';

export const PROTOCOL = 1;
export const CAR_IDS = ['sport', 'muscle', 'rallye', 'formel'] as const;
export type CarId = (typeof CAR_IDS)[number];
export const PLAY_TRACKS = ['kinderzimmer', 'wohnzimmer', 'kuestenring'] as const;

export interface PlayerInfo {
  slot: number; name: string; car: CarId; color: string;
  ready: boolean; connected: boolean; bot: boolean; again: boolean;
}
export type Phase = 'lobby' | 'race' | 'results';
export interface RoomInfo { code: string; phase: Phase; host: number; track: string; laps: number; players: PlayerInfo[] }
export interface RaceInit { id: number; track: string; laps: number; green: number; slots: number[] }
export interface Standing { slot: number; place: number; time: number | null; best: number | null; laps: number[]; crashes: number; finished: boolean }

export type RaceEvent =
  | (SimEvent & { tick: number })
  | { type: 'lap'; car: number; lap: number; time: number; tick: number }
  | { type: 'finish'; car: number; place: number; time: number; tick: number }
  | { type: 'falsestart'; car: number; tick: number };

export type ClientMsg =
  | { t: 'create'; v: number; name: string; car: string; color: string; test?: boolean; bots?: number; track?: string }
  | { t: 'join'; v: number; code: string; name: string; car: string; color: string; token?: string }
  | { t: 'set'; name?: string; car?: string; color?: string; ready?: boolean }
  | { t: 'host'; track?: string; laps?: number }
  | { t: 'start' } | { t: 'again'; on: boolean } | { t: 'lobby' } | { t: 'leave' }
  /** Eingaben ab Tick `k`: je Tick eine Zahl. */
  | { t: 'i'; r: number; k: number; a: number[] }
  | { t: 'ping'; n: number };

export type ErrorCode = 'version' | 'notfound' | 'full' | 'running' | 'name' | 'busy' | 'kicked' | 'replaced';
export type ServerMsg =
  | { t: 'welcome'; token: string; you: number; room: RoomInfo }
  | { t: 'room'; room: RoomInfo }
  | { t: 'race'; race: RaceInit; tick: number; state?: RaceState }
  /** Zustand bei Tick `k`. `m` = wie weit die eigenen Eingaben vorausliegen. */
  | { t: 's'; k: number; m: number; c: (number[] | 0)[]; e: RaceEvent[] }
  | { t: 'results'; standings: Standing[] }
  | { t: 'info'; text: string }
  | { t: 'error'; code: ErrorCode }
  | { t: 'pong'; n: number };
/** Für Rückkehrer mitten im Rennen. */
export interface RaceState { laps: Record<number, number[]>; finished: Record<number, { place: number; time: number }> }

export const encodeInput = (throttle: number, brake: number, lane: number): number => Math.round(throttle * 15) | (Math.round(brake * 15) << 4) | ((lane + 1) << 8);
export const decodeThrottle = (n: number): number => (n & 15) / 15;
export const decodeBrake = (n: number): number => ((n >> 4) & 15) / 15;
export const decodeLane = (n: number): number => ((n >> 8) & 3) - 1;

const FIELDS = ['s', 'v', 'lane', 'from', 'laneT', 'slip', 'risk', 'mode', 'modeT', 'h', 'vy', 'crashSide', 'crashV', 'ghost', 'guard', 'bufDir', 'bufT', 'hold', 'load', 'throttle', 'brake', 'draft'] as const;
export const packCar = (c: Car): number[] | 0 => (c.active ? FIELDS.map(f => Math.round(c[f] * 1e4) / 1e4) : 0);
export function unpackCar(a: number[] | 0, o: Car): void {
  o.active = a !== 0;
  if (a) for (let i = 0; i < FIELDS.length; i++) o[FIELDS[i]] = a[i];
}

/** Namen: sichtbare Zeichen, höchstens 14. Steuer- und Richtungszeichen fliegen raus. */
export const cleanName = (x: unknown): string =>
  typeof x === 'string' ? [...x.normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 14).join('').trim() : '';
export const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const cleanCode = (x: unknown): string => (typeof x === 'string' ? x.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4) : '');
export const cleanColor = (x: unknown): string => (typeof x === 'string' && /^#[0-9a-f]{6}$/i.test(x) ? x.toLowerCase() : '#c8372d');
export const cleanCar = (x: unknown): CarId => (CAR_IDS.includes(x as CarId) ? (x as CarId) : 'sport');

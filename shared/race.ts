import { TICK_RATE } from './config.ts';
/** Zeitplan eines Rennens in Ticks ab Rennbeginn. Server und Browser rechnen damit gleich. */
export const RACE = {
  intro: 6.5 * TICK_RATE,
  lights: 3,
  lightEvery: 0.8 * TICK_RATE,
  holdMin: 0.6 * TICK_RATE,
  holdMax: 1.8 * TICK_RATE,
  /** So lange nach dem ersten Zieleinlauf dürfen die anderen noch fertig fahren. */
  finishWindow: 45 * TICK_RATE,
  /** Pause zwischen letztem Zieleinlauf und Siegerehrung. */
  outro: 3.5 * TICK_RATE,
  /** Nach dem letzten Menschen fahren Bots höchstens noch so lange. */
  botsNoch: 6 * TICK_RATE,
  rejoin: 30 * TICK_RATE,
} as const;
export const LAP_CHOICES = [3, 5, 10] as const;
export const MAX_PLAYERS = 4;
/** Tick, ab dem alle Lampen rot sind; ab hier gilt Gas als Frühstart. */
export const allRedTick = (): number => RACE.intro + RACE.lights * RACE.lightEvery;
/** Wie viele rote Lampen bei `tick` leuchten. */
export const redLights = (tick: number): number => Math.max(0, Math.min(RACE.lights, Math.floor((tick - RACE.intro) / RACE.lightEvery) ));

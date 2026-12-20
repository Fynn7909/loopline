import { TICK_RATE, TRACK } from './config.ts';
import { MODE, type Car, type CarInput, type Sim } from './sim.ts';

/** Nummer = Stelle in der Liste, 0 heißt leer. Reihenfolge nie ändern, sie steht im Netzprotokoll. */
export const ITEMS = ['', 'turbo', 'turbo3', 'schubser', 'rakete', 'oel', 'schild', 'magnet', 'blitz', 'geist', 'haftung'] as const;
export type ItemId = Exclude<(typeof ITEMS)[number], ''>;
export const ITEM_NAMEN: Record<ItemId, string> = {
  turbo: 'Turbo', turbo3: 'Dreifach-Turbo', schubser: 'Schubser', rakete: 'Rakete', oel: 'Ölfleck',
  schild: 'Schild', magnet: 'Magnet', blitz: 'Blitz', geist: 'Geist', haftung: 'Superhaftung',
};
const NR = Object.fromEntries(ITEMS.map((x, i) => [x, i])) as Record<ItemId, number>;
/** Gewichte: ganz vorn → ganz hinten. Dazwischen wird gemischt. */
const CHANCE: Record<ItemId, [number, number]> = {
  turbo: [14, 14], turbo3: [2, 16], schubser: [14, 10], rakete: [4, 18], oel: [24, 3],
  schild: [24, 5], magnet: [0, 16], blitz: [0, 8], geist: [8, 10], haftung: [10, 10],
};
const sek = (s: number): number => Math.round(s * TICK_RATE);
export const DAUER = { wurf: sek(1.1), turbo: sek(1.5), turbo3: sek(0.95), schild: sek(8), haftung: sek(5), geist: sek(4), blitz: sek(1.7), oel: sek(1.1), magnet: sek(1.6) } as const;
const KISTE_WEG = sek(4), KISTE_TIEFE = 2.6, RAKETE_LEBT = sek(5), RAKETE_V = 92, OEL_LEBT = sek(25), OEL_TIEFE = 3.2;
export const SCHUBS = { vor: 11, hinter: 9 }, MAGNET_WEITE = 130;

/** Was auf der Bahn liegt oder fliegt. `s` ist der Weg des Besitzers, also über die Runde hinaus gezählt. */
export interface Ding { id: number; art: 'rakete' | 'oel'; s: number; lane: number; v: number; von: number; alter: number }
/** Für den Netzverkehr: `k` = fehlende Kisten als Reihe·4+Spur, `d` = Dinge als [id, art, s, lane, v, von]. */
export interface Welt { k: number[]; d: number[][] }

/** Items verteilen und wirken lassen. Läuft nur beim Server; die Browser bekommen Autozustand und `welt()`. */
export class Chaos {
  readonly dinge: Ding[] = [];
  private sim: Sim; private zufall: () => number; private weg = new Map<number, number>(); private nr = 0; private plan: number[];
  constructor(sim: Sim, zufall: () => number = Math.random) { this.sim = sim; this.zufall = zufall; this.plan = sim.cars.map(() => 0); }

  welt(): Welt { return { k: [...this.weg.keys()], d: this.dinge.map(d => [d.id, d.art === 'rakete' ? 0 : 1, Math.round(d.s * 100) / 100, d.lane, d.v, d.von]) }; }

  /** Nach `sim.step` aufrufen. `raus[i]`: fährt nicht mehr mit (im Ziel oder getrennt). */
  step(inputs: readonly CarInput[], raus: (i: number) => boolean): void {
    const { sim, weg } = this, L = sim.track.length, reihen = sim.track.def.kisten ?? [];
    for (const [k, t] of weg) if (t <= 1) weg.delete(k); else weg.set(k, t - 1);
    const im = sim.cars.map((c, i) => i).filter(i => sim.cars[i].active && !raus(i));
    const vorn = [...im].sort((a, b) => sim.cars[b].s - sim.cars[a].s);
    for (const i of im) {
      const c = sim.cars[i];
      if (c.wurf > 0 && --c.wurf === 0) { c.item = this.ziehe(vorn.indexOf(i), vorn.length); c.menge = c.item === NR.turbo3 ? 3 : 1; this.plan[i] = sek(0.6 + this.zufall() * 2.5); }
      if (c.mode === MODE.crash) continue;
      if (!c.item && !c.wurf) for (let r = 0; r < reihen.length; r++) {
        const lane = c.laneT < 0.5 ? c.from : c.lane, k = r * TRACK.lanes + lane;
        if (weg.has(k) || this.abstand(c.s, reihen[r] * L) > KISTE_TIEFE) continue;
        weg.set(k, KISTE_WEG); c.wurf = DAUER.wurf; sim.events.push({ type: 'kiste', car: i }); break;
      }
      if (inputs[i]?.use && c.item) this.nutze(i, vorn);
    }
    this.bewege(im);
  }
  private abstand(a: number, b: number): number { const L = this.sim.track.length, d = Math.abs(a - b) % L; return Math.min(d, L - d); }

  private ziehe(platz: number, n: number): number {
    const u = n > 1 ? platz / (n - 1) : 0.5, namen = Object.keys(CHANCE) as ItemId[], g = namen.map(x => CHANCE[x][0] + (CHANCE[x][1] - CHANCE[x][0]) * u);
    let z = this.zufall() * g.reduce((a, b) => a + b, 0);
    for (let i = 0; i < g.length; i++) if ((z -= g[i]) < 0) return NR[namen[i]];
    return NR.turbo;
  }

  private nutze(i: number, vorn: number[]): void {
    const { sim } = this, c = sim.cars[i], item = c.item, name = ITEMS[item] as ItemId;
    if (--c.menge <= 0) { c.item = 0; c.menge = 0; }
    sim.events.push({ type: 'item', car: i, item });
    const vor = vorn.slice(0, vorn.indexOf(i));
    switch (name) {
      case 'turbo': c.turbo = DAUER.turbo; break;
      case 'turbo3': c.turbo = DAUER.turbo3; break;
      case 'schild': c.schild = DAUER.schild; break;
      case 'haftung': c.haftung = DAUER.haftung; break;
      case 'geist': c.geist = DAUER.geist; break;
      case 'rakete': this.dinge.push({ id: ++this.nr, art: 'rakete', s: c.s + 4, lane: c.lane, v: Math.max(RAKETE_V, c.v + 25), von: i, alter: 0 }); break;
      case 'oel': this.dinge.push({ id: ++this.nr, art: 'oel', s: c.s - 6, lane: c.lane, v: 0, von: i, alter: 0 }); break;
      case 'blitz': for (const k of vor) if (this.trifft(k, i, item)) { sim.cars[k].blitz = DAUER.blitz; sim.cars[k].turbo = 0; } break;
      case 'magnet': {
        c.turbo = DAUER.magnet;
        // Auch Überrundete zählen: Es zieht das nächste Auto, das auf der Bahn vor einem fährt.
        const ziel = vorn.filter(k => k !== i && sim.gap(c, sim.cars[k]) > 0 && sim.gap(c, sim.cars[k]) < MAGNET_WEITE).sort((a, b) => sim.gap(c, sim.cars[a]) - sim.gap(c, sim.cars[b]))[0];
        if (ziel !== undefined && this.trifft(ziel, i, item)) sim.cars[ziel].v *= 0.72;
        break;
      }
      case 'schubser': for (const k of vorn) {
        const o = sim.cars[k], d = sim.gap(c, o), quer = o.lane - c.lane;
        if (k === i || Math.abs(quer) > 1 || d > SCHUBS.vor || d < -SCHUBS.hinter) continue;
        if (this.trifft(k, i, item)) sim.crash(k, Math.sign(quer) || (o.lane < 2 ? -1 : 1));
      }
    }
  }
  /** Meldet den Treffer. Falsch, wenn das Ziel gerade geschützt ist. */
  private trifft(k: number, von: number, item: number): boolean {
    const o = this.sim.cars[k];
    if (o.mode === MODE.crash || o.ghost > 0 || o.geist > 0) return false;
    const schild = o.schild > 0; if (schild) o.schild = 0;
    this.sim.events.push({ type: 'treffer', car: k, von, item, schild });
    return !schild;
  }

  private bewege(im: number[]): void {
    const { sim, dinge } = this;
    for (let n = dinge.length - 1; n >= 0; n--) {
      const d = dinge[n]; d.alter++; d.s += d.v / TICK_RATE;
      let fertig = d.alter > (d.art === 'rakete' ? RAKETE_LEBT : OEL_LEBT);
      for (const i of im) {
        if (fertig) break;
        const c = sim.cars[i], lane = c.laneT < 0.5 ? c.from : c.lane;
        // Der eigene Ölfleck zählt erst, wenn man nach einer Runde wieder vorbeikommt.
        if (lane !== d.lane || (i === d.von && (d.art === 'rakete' || d.alter < sek(3))) || this.abstand(c.s, d.s) > OEL_TIEFE) continue;
        if (c.mode === MODE.crash || c.ghost > 0 || c.geist > 0 || (d.art === 'oel' && c.mode === MODE.air)) continue;
        fertig = true;
        if (d.art === 'rakete') { if (this.trifft(i, d.von, NR.rakete)) sim.crash(i, lane < 2 ? -1 : 1); }
        else if (this.trifft(i, d.von, NR.oel)) { c.oel = DAUER.oel; c.v *= 0.62; c.turbo = 0; }
      }
      if (fertig) dinge.splice(n, 1);
    }
  }

  /** Setzt ein Bot sein Item jetzt ein? */
  botNutzt(i: number): boolean {
    const { sim } = this, c = sim.cars[i];
    if (!c.item || c.mode !== MODE.drive || --this.plan[i] > 0) return false;
    const nah = (vor: number, hinter: number, spuren: number) => sim.cars.some((o: Car, k) => k !== i && o.active && o.mode !== MODE.crash && Math.abs(o.lane - c.lane) <= spuren && sim.gap(c, o) < vor && sim.gap(c, o) > -hinter);
    // Nach sechs Sekunden Warten wird es trotzdem eingesetzt, damit niemand ewig darauf sitzt.
    const egal = this.plan[i] < -sek(6);
    let ja = true;
    switch (ITEMS[c.item]) {
      case 'turbo': case 'turbo3': case 'magnet': ja = c.load < 0.45 && c.turbo === 0; break;
      case 'schubser': ja = nah(SCHUBS.vor, SCHUBS.hinter, 1); break;
      case 'rakete': ja = nah(90, -4, 0); break;
      case 'oel': ja = nah(0, 60, 0); break;
      case 'haftung': ja = c.load > 0.6; break;
    }
    if (ja || egal) { this.plan[i] = sek(0.8); return true; }
    return false;
  }
}

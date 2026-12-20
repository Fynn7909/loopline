import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Bot } from '../shared/bot.ts';
import { Chaos, ITEMS } from '../shared/chaos.ts';
import { TICK_RATE } from '../shared/config.ts';
import { bedingung, frei, leererStand, neuFrei, TEILE } from '../shared/freischalten.ts';
import { gefahrAt } from '../shared/gefahr.ts';
import { CHAOS_TRACKS, decodeLane, decodeUse, encodeInput, gueltigeEingabe, packCar, unpackCar } from '../shared/protocol.ts';
import { MODE, newCar, NO_INPUT, Sim } from '../shared/sim.ts';
import { getTrack } from '../shared/track/defs.ts';
import { KIND } from '../shared/track/pieces.ts';

const T = getTrack('zuckerland'), NR = (x: string) => ITEMS.indexOf(x as (typeof ITEMS)[number]), GAS = { throttle: 1, brake: 0, lane: 0 }, USE = { ...GAS, use: true };
function zwei(item: string, vorn = 8, laneB = 1) {
  const sim = new Sim(T, 2), [a, b] = sim.cars, ch = new Chaos(sim, () => 0.5); a.lane = a.from = 1; b.lane = b.from = laneB; a.s = 30; b.s = 30 + vorn; a.v = b.v = 40; a.item = NR(item); a.menge = item === 'turbo3' ? 3 : 1;
  const ev: string[] = []; const lauf = (n: number, erst = USE) => { for (let i = 0; i < n; i++) { const inp = [i ? GAS : erst, GAS]; sim.step(inp); ch.step(inp, () => false); ev.push(...sim.events.map(e => e.type)); sim.events.length = 0; } };
  return { sim, a, b, ch, ev, lauf };
}

test('Items: jedes tut, was es soll, und ist danach weg', () => {
  for (const [item, lane] of [['schubser', 2], ['rakete', 1]] as const) { const x = zwei(item, 8, lane); x.lauf(40); assert.equal(x.b.mode, MODE.crash, item); assert.equal(x.a.item, 0); assert.notEqual(x.a.mode, MODE.crash); }
  const s = zwei('rakete'); s.b.schild = 300; s.lauf(40); assert.notEqual(s.b.mode, MODE.crash, 'Schild hält'); assert.equal(s.b.schild, 0);
  const g = zwei('schubser', 4, 2); g.b.geist = 200; g.lauf(10); assert.notEqual(g.b.mode, MODE.crash, 'Geist ist unverwundbar');
  const t = zwei('turbo', 40, 3), ohne = zwei('schild', 40, 3); t.lauf(60); ohne.lauf(60); assert.ok(t.a.v > ohne.a.v + 8, `Turbo ${t.a.v} gegen ${ohne.a.v}`); assert.ok(ohne.a.schild > 0);
  const d = zwei('turbo3'); d.lauf(1); assert.equal(d.a.menge, 2); assert.equal(d.a.item, NR('turbo3'));
  const oel = zwei('oel', -30); oel.b.v = 50; oel.lauf(90); assert.ok(oel.ev.includes('treffer')); assert.equal(oel.ch.dinge.length, 0);
  const bl = zwei('blitz'); bl.lauf(50); assert.ok(bl.b.v < 36, `Blitz ${bl.b.v}`); assert.equal(bl.a.blitz, 0);
  const m = zwei('magnet', 60); m.lauf(1); assert.ok(m.b.v < 32); assert.ok(m.a.turbo > 0);
  for (const x of ['geist', 'haftung'] as const) { const y = zwei(x); y.lauf(1); assert.ok(y.a[x] > 0); }
});

test('Kiste: aufsammeln, auslosen, kommt wieder; wer ein Item hat, lässt sie stehen', () => {
  const sim = new Sim(T, 1), c = sim.cars[0], ch = new Chaos(sim, () => 0.3), k = T.def.kisten![0] * T.length; c.s = k - 2; c.v = 30;
  for (let i = 0; i < 20; i++) { sim.step([GAS]); ch.step([GAS], () => false); } assert.ok(c.wurf > 0); assert.equal(ch.welt().k.length, 1);
  for (let i = 0; i < 70; i++) ch.step([NO_INPUT], () => false); assert.ok(c.item > 0);
  for (let i = 0; i < 300; i++) ch.step([NO_INPUT], () => false); assert.equal(ch.welt().k.length, 0);
  c.s = k; ch.step([NO_INPUT], () => false); assert.equal(ch.welt().k.length, 0);
});

test('Gefahr: erst Warnung, dann Treffer; Schild und freie Spur helfen', () => {
  const g = T.def.gefahren![0]; let warn = 0, liegt = -1; for (let t = 0; t < 2000 && liegt < 0; t++) { const z = gefahrAt(g, 0, t); if (z.phase === 'warnt') warn++; if (z.phase === 'liegt') liegt = t; }
  assert.ok(warn >= TICK_RATE * 1.5, `Warnung nur ${warn} Ticks`);
  const z = gefahrAt(g, 0, liegt), spur = [0, 1, 2, 3].find(l => z.spuren & (1 << l))!, frei = [0, 1, 2, 3].find(l => !(z.spuren & (1 << l)))!;
  const auf = (lane: number, schild = 0) => { const sim = new Sim(T, 1), c = sim.cars[0]; c.s = g.at * T.length; c.v = 1; c.lane = c.from = lane; c.schild = schild; sim.uhr = liegt; sim.step([NO_INPUT]); return c.mode; };
  assert.equal(auf(spur), MODE.crash); assert.equal(auf(frei), MODE.drive); assert.equal(auf(spur, 99), MODE.drive);
});

for (const id of CHAOS_TRACKS) test(`${id}: Kisten und Gefahren liegen auf freier Bahn, vier Bots fahren ein Chaos-Rennen zu Ende`, () => {
  const t = getTrack(id); for (const at of [...t.def.kisten!, ...t.def.gefahren!.map(g => g.at)]) { const i = t.index(at * t.length); assert.equal(t.kind[i], KIND.road, `${at}`); assert.ok(t.laneChange[i], `Spurwechsel bei ${at}`); }
  let z = 7; const zufall = () => (z = (z * 16807) % 2147483647) / 2147483647;
  const sim = new Sim(t, 4, ['sport', 'muscle', 'rallye', 'formel']), bots = sim.cars.map((_, i) => new Bot(sim, i, 0.84 + i * 0.03)), ch = new Chaos(sim, zufall), n: Record<string, number> = {}; let k = 0;
  for (; k < TICK_RATE * 400 && sim.cars.some(c => c.s < t.length * 3); k++) {
    sim.uhr = k; const inp = bots.map((b, i) => ({ ...b.drive(), use: ch.botNutzt(i) })); sim.step(inp); ch.step(inp, i => sim.cars[i].s >= t.length * 3);
    for (const e of sim.events) n[e.type] = (n[e.type] ?? 0) + 1; sim.events.length = 0;
    for (const c of sim.cars) assert.ok(Number.isFinite(c.s) && Number.isFinite(c.v));
  }
  console.log('  ', (k / TICK_RATE).toFixed(0), 's', JSON.stringify(n)); assert.ok(sim.cars.every(c => c.s >= t.length * 3)); assert.ok(n.item > 20 && n.treffer > 4); assert.ok(n.crash < 60, `${n.crash} Abflüge`);
});

test('Netz: Eingabe und Autozustand kommen unverändert an', () => {
  const v = encodeInput(1, 0.4, -1, true); assert.ok(gueltigeEingabe(v)); assert.equal(decodeLane(v), -1); assert.equal(decodeUse(v), true); assert.equal(decodeUse(encodeInput(1, 1, 1)), false);
  for (const x of [768, 2048, -1, 1.5, '3']) assert.ok(!gueltigeEingabe(x));
  const a = newCar(2), b = newCar(0); a.item = 4; a.schild = 77; a.oel = 3; a.menge = 2; unpackCar(packCar(a), b); assert.deepEqual(b, a);
});

test('Freischalten: erst gesperrt, dann gemeldet, nur einmal', () => {
  const alt = leererStand(), neu = { ...alt, rennen: 1, siege: 1 }, gold = TEILE.lack.find(t => t.id === 'gold')!;
  assert.ok(!frei(neu, gold)); assert.equal(bedingung(neu, gold), 'Gewinne 20 Rennen (1 von 20)');
  assert.deepEqual(neuFrei(alt, neu).map(n => n.teil.id), ['matt', 'metallic']); assert.deepEqual(neuFrei(neu, neu), []);
  for (const l of Object.values(TEILE)) assert.ok(frei(alt, l[0]));
});

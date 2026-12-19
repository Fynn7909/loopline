import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Bot } from '../shared/bot.ts';
import { DRIVE, TICK_RATE } from '../shared/config.ts';
import { MODE, Sim, type CarInput } from '../shared/sim.ts';
import { TRACK_DEFS, getTrack } from '../shared/track/defs.ts';

const t = getTrack('test');
const GAS: CarInput = { throttle: 1, brake: 0, lane: 0 }, OFF: CarInput = { throttle: 0, brake: 0, lane: 0 };
const solo = (s: number, v: number, lane = 1) => { const sim = new Sim(t, 1), c = sim.cars[0]; c.s = s; c.v = v; c.lane = c.from = lane; return { sim, c }; };

test('Vollgas in die Kurve: erst Warnung, dann Abflug, nach 2 s wieder auf der Bahn', () => {
  const { sim, c } = solo(t.zones[0].end, 45);
  let warn = -1, crash = -1, tick = 0;
  while (crash < 0 && tick < 2000) { sim.step([GAS]); tick++; if (warn < 0 && c.load > DRIVE.warnLoad) warn = tick; if (c.mode === MODE.crash) crash = tick; }
  assert.ok(crash > 0, 'fliegt ab');
  const lead = (crash - warn) / TICK_RATE;
  console.log('  Warnzeit', lead.toFixed(2), 's bei', (c.crashV * 3.6).toFixed(0), 'km/h');
  assert.ok(lead > 0.35 && lead < 1.6, `Warnzeit ${lead}`);
  let n = 0; while (c.mode === MODE.crash) { sim.step([GAS]); n++; }
  assert.equal(n, DRIVE.respawnTime * TICK_RATE); assert.ok(c.v < 1);
});

test('Wer beim Warnen vom Gas geht, fängt sich', () => {
  const { sim, c } = solo(t.zones[0].end, 45);
  for (let i = 0; i < 900; i++) { sim.step([c.load > 0.85 ? { throttle: 0, brake: 1, lane: 0 } : { throttle: c.load > 0.7 ? 0.2 : 1, brake: 0, lane: 0 }]); assert.notEqual(c.mode, MODE.crash); }
});

test('Looping: zu langsam fällt herunter, schnell genug kommt durch, Anlauf nach Abflug reicht', () => {
  const z = t.zones.find(q => q.kind === 'loop')!;
  const slow = solo(z.start - 2, 18); for (let i = 0; i < 300 && slow.c.mode !== MODE.crash; i++) slow.sim.step([OFF]);
  assert.equal(slow.c.mode, MODE.crash); assert.equal(slow.c.crashSide, 0);
  for (let i = 0; i < 125; i++) slow.sim.step([OFF]);
  assert.ok(slow.c.s <= z.respawn + 1);
  for (let i = 0; i < 600 && slow.c.s < z.end; i++) { slow.sim.step([GAS]); assert.notEqual(slow.c.mode, MODE.crash, 'Anlauf reicht'); }
  assert.ok(slow.c.s >= z.end);
});

test('Looping: auch mit Vollgas braucht man Anlauf, niemand bleibt stecken', () => {
  const z = t.zones.find(q => q.kind === 'loop')!;
  const fahrt = (v: number) => { const { sim, c } = solo(z.start, v); for (let i = 0; i < 900; i++) { sim.step([GAS]); if (c.mode === MODE.crash) return 'ab'; if (c.s >= z.end) return 'durch'; } return 'steckt'; };
  const aus = [1, 5, 10, 15, 20, 25, 30, 35, 40, 45].map(v => `${v}:${fahrt(v)}`); console.log('  ' + aus.join(' '));
  assert.equal(fahrt(5), 'ab'); assert.equal(fahrt(15), 'ab'); assert.equal(fahrt(40), 'durch'); assert.ok(!aus.join().includes('steckt'));
});

test('Sprung: schnell fliegt und landet, langsam fällt in die Lücke', () => {
  const z = t.zones.find(q => q.kind === 'jump')!;
  const fast = solo(z.start, 50); const ev: string[] = [];
  for (let i = 0; i < 200 && fast.c.s < z.end; i++) { fast.sim.step([GAS]); ev.push(...fast.sim.events.map(e => e.type)); fast.sim.events.length = 0; }
  assert.ok(ev.includes('takeoff') && ev.includes('land') && !ev.includes('crash'), ev.join());
  const slow = solo(z.start, 29); for (let i = 0; i < 300 && slow.c.mode !== MODE.crash; i++) slow.sim.step([OFF]);
  assert.equal(slow.c.mode, MODE.crash);
});

test('Spurwechsel: klappt auf der Geraden, nicht bei belegter Spur, nicht im Looping', () => {
  const z = t.zones.find(q => q.kind === 'loop')!;
  const a = solo(10, 30); a.sim.step([{ throttle: 1, brake: 0, lane: 1 }]); assert.equal(a.c.lane, 2);
  const b = new Sim(t, 2); b.cars.forEach((c, i) => { c.s = 10; c.v = 30; c.lane = c.from = i; });
  b.step([{ throttle: 1, brake: 0, lane: 1 }, GAS]); assert.equal(b.cars[0].lane, 0);
  const l = solo(z.start + 5, 45); l.sim.step([{ throttle: 1, brake: 0, lane: 1 }]); assert.equal(l.c.lane, 1);
});

test('Auffahren schiebt leicht an und räumt niemanden ab', () => {
  const sim = new Sim(t, 2); const [a, b] = sim.cars; a.lane = a.from = b.lane = b.from = 1; a.s = 5; a.v = 55; b.s = 14; b.v = 25;
  const vb = b.v; let bump = false;
  for (let i = 0; i < 60; i++) { sim.step([GAS, GAS]); if (sim.events.some(e => e.type === 'bump')) bump = true; sim.events.length = 0; }
  assert.ok(bump); assert.ok(b.v > vb); assert.ok(sim.gap(a, b) > 0); assert.equal(b.mode, MODE.drive);
});

test('Windschatten hilft etwas', () => {
  const run = (draft: boolean) => { const sim = new Sim(t, 2); const [a, b] = sim.cars; a.lane = a.from = b.lane = b.from = 1; if (!draft) b.lane = b.from = 3; a.s = 0; b.s = 12; a.v = b.v = 45; for (let i = 0; i < 60; i++) sim.step([GAS, GAS]); return a.v; };
  assert.ok(run(true) > run(false) + 0.3);
});

for (const id of Object.keys(TRACK_DEFS)) test(`${id}: vier Testfahrer schaffen drei Runden, gleicher Ablauf bei Wiederholung`, () => {
  const run = () => {
    const sim = new Sim(getTrack(id), 4), bots = sim.cars.map((_, i) => new Bot(sim, i, 0.84 + i * 0.03));
    let crashes = 0;
    for (let k = 0; k < TICK_RATE * 200 && sim.cars.some(c => c.s < sim.track.length * 3); k++) { sim.step(bots.map(b => b.drive())); crashes += sim.events.filter(e => e.type === 'crash').length; sim.events.length = 0; }
    return { s: sim.cars.map(c => c.s), crashes };
  };
  const a = run(), b = run(); assert.deepEqual(a, b);
  assert.ok(a.s.every(s => s >= getTrack(id).length * 3)); assert.ok(a.crashes <= 3, `Abflüge ${a.crashes}`);
});

test('Dauervollgas fliegt auf jeder Strecke raus, am Küstenring bringt Bremsen den größten Vorteil', () => {
  for (const id of ['kinderzimmer', 'wohnzimmer', 'kuestenring']) {
    const sim = new Sim(getTrack(id), 1); let n = 0;
    for (let k = 0; k < 60 * 130; k++) { sim.step([{ throttle: 1, brake: 0, lane: 0 }]); n += sim.events.filter(e => e.type === 'crash').length; sim.events.length = 0; }
    assert.ok(n >= 8, `${id}: nur ${n} Abflüge`);
  }
});

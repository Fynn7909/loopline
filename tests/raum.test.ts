import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Room } from '../server/room.ts';
import { Halle } from '../server/halle.ts';
import { Bot } from '../shared/bot.ts';
import { CHAOS_TRACKS, encodeInput, PLAY_TRACKS, PROTOCOL, type ClientMsg, type ServerMsg } from '../shared/protocol.ts';

const leitung = () => { const post: ServerMsg[] = []; return { post, readyState: 1, send: (s: string) => { post.push(JSON.parse(s)); }, close() {} }; };
const mensch = (r: Room, name: string) => { const ws = leitung(), p = r.add(ws, { name, car: 'sport', color: '#ff0000' })!; return { ws, p, tu: (m: ClientMsg) => r.handle(p, m) }; };
/** Fährt das laufende Rennen zu Ende; der Mensch fährt wie ein guter Bot. */
function fahre(r: Room, p: ReturnType<typeof mensch>): number {
  const rr = (r as any).race, bot = new Bot(rr.sim, p.p.slot, 0.97); let n = 0;
  for (; r.phase === 'race' && n < 60 * 600; n++) { const d = rr.tick > rr.green ? bot.drive() : { throttle: 0, brake: 0, lane: 0 }; p.tu({ t: 'i', r: rr.id, k: rr.tick + 1, a: [encodeInput(d.throttle, d.brake, d.lane, rr.tick % 120 === 0)] }); r.step(0); }
  assert.equal(r.phase, 'results'); return n;
}

test('Bots: nur der Gastgeber setzt sie, sie sind sofort bereit und machen Menschen Platz', () => {
  const r = new Room('AAAA', false), a = mensch(r, 'Ada'), b = mensch(r, 'Ben'); r.host = a.p.slot;
  b.tu({ t: 'bot', slot: 2, staerke: 'leicht' }); assert.equal(r.players.length, 2);
  a.tu({ t: 'bot', slot: 2, staerke: 'leicht' }); a.tu({ t: 'bot', slot: 3, staerke: 'schwer' }); assert.deepEqual(r.info().players.map(p => p.staerke), [null, null, 'leicht', 'schwer']);
  a.tu({ t: 'bot', slot: 1, staerke: null }); assert.equal(r.players.length, 4, 'Menschen kann man so nicht rauswerfen');
  a.tu({ t: 'bot', slot: 3, staerke: 'mittel' }); assert.equal(r.players[3].staerke, 'mittel');
  for (const s of [-1, 4, 1.5, '__proto__'] as any[]) a.tu({ t: 'bot', slot: s, staerke: 'leicht' }); a.tu({ t: 'bot', slot: 2, staerke: 'toString' as any }); assert.equal(r.players[2].staerke, 'leicht');
  r.platzMachen(); assert.ok(mensch(r, 'Cem').p); assert.equal(r.players.filter(p => p.bot).length, 1);
  a.tu({ t: 'bot', slot: 2, staerke: null }); assert.equal(r.players.length, 3);
});

for (const [modus, strecken] of [['rennen', PLAY_TRACKS], ['chaos', CHAOS_TRACKS]] as const) test(`Grand Prix allein gegen Bots, Modus ${modus}`, () => {
  const r = new Room('BBBB', false), a = mensch(r, 'Ada'); r.host = a.p.slot;
  a.tu({ t: 'host', modus, cup: true }); for (const s of [1, 2, 3]) a.tu({ t: 'bot', slot: s, staerke: 'leicht' });
  a.tu({ t: 'start' });
  for (let k = 0; k < strecken.length; k++) {
    assert.equal(r.phase, 'race'); assert.equal(r.track, strecken[k]); assert.equal(r.cup!.runde, k + 1);
    fahre(r, a); const summe = Object.values(r.cup!.punkte).reduce((x, y) => x + y, 0); assert.equal(summe, 25 * (k + 1)); assert.equal(r.cup!.ende, k === strecken.length - 1);
    const i = a.ws.post.findIndex(m => m.t === 'results'), vor = a.ws.post.slice(0, i).filter(m => m.t === 'room').at(-1); assert.deepEqual(vor!.t === 'room' && vor!.room.cup, r.cup, 'Punktestand kommt vor dem Ergebnis');
    if (modus === 'chaos') { const s = a.ws.post.flatMap(m => (m.t === 's' ? [m] : [])); assert.ok(s.some(m => m.w && (m.w.k.length || m.w.d.length))); assert.ok(s.some(m => m.e.some(e => e.type === 'item' && e.car === 0)), 'Mensch setzt Items ein'); }
    a.ws.post.length = 0; if (!r.cup!.ende) a.tu({ t: 'again', on: true });
  }
  console.log('  ', JSON.stringify(r.cup)); a.tu({ t: 'again', on: true }); assert.equal(r.cup!.runde, 1); assert.deepEqual(r.cup!.punkte, {}); assert.equal(r.track, strecken[0]);
});

test('Modus und Strecke passen immer zusammen, altes Spiel wird abgewiesen', () => {
  const r = new Room('CCCC', false), a = mensch(r, 'Ada'); r.host = a.p.slot;
  a.tu({ t: 'host', track: 'weltraum' }); assert.equal(r.track, 'kinderzimmer'); a.tu({ t: 'host', modus: 'chaos' }); assert.equal(r.track, 'zuckerland');
  a.tu({ t: 'host', track: 'kuestenring' }); assert.equal(r.track, 'zuckerland'); a.tu({ t: 'host', modus: 'x' as any }); assert.equal(r.modus, 'chaos');
  const ws = leitung(), g = new Halle().gast(ws); g.nachricht(JSON.stringify({ t: 'create', v: PROTOCOL - 1, name: 'Alt', car: 'sport', color: '#ffffff' })); assert.deepEqual(ws.post, [{ t: 'error', code: 'version' }]); g.weg();
});

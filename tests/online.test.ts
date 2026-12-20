import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { after, before, test } from 'node:test';
import { WebSocket } from 'ws';
import { Bot } from '../shared/bot.ts';
import { PROTOCOL, type ClientMsg, type RoomInfo, type ServerMsg, type Standing } from '../shared/protocol.ts';
import { RaceClient } from '../src/net/raceclient.ts';

const PORT = 8899, URL_ = `ws://127.0.0.1:${PORT}/ws`;
const LAG = 40, JITTER = 15; // je Richtung, in ms
let server: ReturnType<typeof spawn>;
before(async () => { server = spawn('node', ['server/index.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] }); await new Promise(r => server.stdout!.once('data', r)); });
after(() => { server.kill(); });
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
async function until(f: () => unknown, ms = 8000, what = ''): Promise<void> { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error(`Zeit abgelaufen: ${what}`); await wait(10); } }

/** Leitung mit Verzögerung, die wie TCP die Reihenfolge einhält. */
function delayed(f: (d: string) => void): (d: string) => void {
  const q: string[] = []; let last = 0;
  return d => { const now = performance.now(); last = Math.max(last, now + LAG + Math.random() * JITTER); q.push(d); setTimeout(() => f(q.shift()!), last - now); };
}

class Client {
  ws!: WebSocket; you = -1; rtt = 80; room: RoomInfo | null = null; token = ''; rc: RaceClient | null = null; bot: Bot | null = null; results: Standing[] | null = null; errors: string[] = []; events: string[] = [];
  jumps = 0; private timer: NodeJS.Timeout | null = null; private lastS = [0, 0, 0, 0]; races = 0; early = false;
  name: string; constructor(name: string) { this.name = name; }
  async open(first: ClientMsg): Promise<void> {
    this.ws = new WebSocket(URL_); const ws = this.ws;
const inbox = delayed((d: string) => { if (ws === this.ws) this.got(JSON.parse(d)); }); ws.on('message', d => inbox(d.toString()));
    const out = delayed((d: string) => { if (ws.readyState === 1) ws.send(d); }); this.out = out;
    await new Promise((r, f) => { ws.once('open', r); ws.once('error', f); }); this.send(first);
  }
  private out: (d: string) => void = () => {};
  send = (m: ClientMsg): void => this.out(JSON.stringify(m));
  got(m: ServerMsg): void {
    if (m.t === 'welcome') { this.you = m.you; this.token = m.token; this.room = m.room; }
    if (m.t === 'room') this.room = m.room;
    if (m.t === 'error') this.errors.push(m.code);
    if (m.t === 'results') this.results = m.standings;
    if (m.t === 'race') {
      this.races++; this.results = null; this.rc = new RaceClient(this, m.race, m.tick, m.state); this.rc.onEvent = e => this.events.push(`${e.type}:${e.car}`);
      this.bot = new Bot(this.rc.sim, this.you, 0.8 + this.you * 0.04); this.lastS = [0, 0, 0, 0];
      let last = performance.now(); if (this.timer) clearInterval(this.timer);
      this.timer = setInterval(() => {
        const rc = this.rc!, now = performance.now();
        rc.update((now - last) / 1000, () => (rc.tick >= rc.race.green || this.early ? this.early && rc.tick < rc.race.green ? { throttle: 1, brake: 0, lane: 0 } : this.bot!.drive() : { throttle: 0, brake: 0, lane: 0 })); last = now;
        for (const i of rc.race.slots) { const s = rc.cur[i].s; if (rc.cur[i].mode === 0 && rc.prev[i].mode === 0 && Math.abs(s - this.lastS[i]) > 6 && this.lastS[i] > 0) this.jumps++; this.lastS[i] = s; }
      }, 1000 / 60);
    }
    this.rc?.handle(m);
  }
  stop(): void { if (this.timer) clearInterval(this.timer); this.timer = null; this.ws.close(); }
}
const me = (name: string) => ({ v: PROTOCOL, name, car: 'sport', color: '#ff0000' });

test('vier Spieler: Rennen, Abbruch und Rückkehr, gleiches Ergebnis, Revanche, Gastgeber geht', { timeout: 240000 }, async () => {
  const cs = ['Ada', 'Ben', '<b>Cem</b>', 'Ada'].map(n => new Client(n));
  await cs[0].open({ t: 'create', ...me('Ada'), test: true, track: 'test' }); await until(() => cs[0].room, 3000, 'Raum');
  const code = cs[0].room!.code; assert.match(code, /^[A-Z0-9]{4}$/);
  for (const c of cs.slice(1)) { await c.open({ t: 'join', code: code.toLowerCase(), ...me(c.name) }); await until(() => c.room, 3000, 'Beitritt'); }
  await until(() => cs[0].room!.players.length === 4);
  assert.deepEqual(cs[0].room!.players.map(p => p.name), ['Ada', 'Ben', '<b>Cem</b>', 'Ada 2']);
  const fifth = new Client('Eve'); await fifth.open({ t: 'join', code, ...me('Eve') }); await until(() => fifth.errors.length); assert.deepEqual(fifth.errors, ['full']);
  cs[1].send({ t: 'start' }); cs[0].send({ t: 'start' }); await wait(300); assert.equal(cs[0].room!.phase, 'lobby', 'Start erst, wenn alle bereit sind');
  for (const c of cs) c.send({ t: 'set', ready: true });
  await until(() => cs[0].room!.players.every(p => p.ready), 8000, 'alle bereit'); cs[3].early = true; cs[0].send({ t: 'start' });
  await until(() => cs.every(c => c.rc), 4000, 'Rennstart');
  await until(() => cs[0].rc!.time > 12, 40000);
  // Ben fliegt aus der Leitung und kommt nach 4 s zurück
  const tok = cs[1].token; cs[1].ws.terminate(); await wait(4000); assert.equal(cs[0].room!.players[1].connected, false); assert.equal(cs[0].room!.phase, 'race');
  await cs[1].open({ t: 'join', code, ...me('Ben'), token: tok }); await until(() => cs[0].room!.players[1].connected, 3000, 'Rückkehr');
  await until(() => cs.every(c => c.results), 170000, 'Ergebnis');
  for (const c of cs) { assert.deepEqual(c.results, cs[0].results); console.log('  ', c.name, 'Korrekturen', c.rc!.stats, 'Sprünge', c.jumps); }
  console.log('  ', cs[0].results!.map(s => `${s.place}. ${s.slot} ${s.time?.toFixed(3)} (beste ${s.best?.toFixed(2)}, Abflüge ${s.crashes})`).join(' | '));
  assert.ok(cs[0].results!.every(s => s.finished && s.laps.length === 3));
  assert.ok(cs[0].events.includes('falsestart:3'));
  assert.ok(cs[0].jumps + cs[2].jumps <= 4, 'fremde und eigene Autos springen nicht');
  for (const c of cs) c.send({ t: 'again', on: true });
  await until(() => cs.every(c => c.races >= 2), 5000, 'Revanche');
  cs[0].send({ t: 'leave' }); await until(() => cs[2].room!.host === 1, 3000, 'neuer Gastgeber'); assert.equal(cs[2].room!.phase, 'race');
  await until(() => cs[2].rc!.time > 3, 20000); const k = cs[2].rc!.tick; await wait(500); assert.ok(cs[2].rc!.tick > k + 20, 'läuft weiter');
  [...cs, fifth].forEach(c => c.stop());
});

test('kaputte und freche Nachrichten bringen den Server nicht um', async () => {
  const a = new Client('X'); await a.open({ t: 'join', code: 'ZZZZ', ...me('X') }); await until(() => a.errors.length); assert.deepEqual(a.errors, ['notfound']);
  for (const bad of ['{', 'null', '[]', '{"t":"create"}', '{"t":"create","v":2,"name":"   "}', '{"t":"i","k":"x"}', '{"t":"join","code":{"a":1}}', '"x"']) a.ws.send(bad);
  await wait(200); a.ws.send(JSON.stringify({ t: 'create', v: PROTOCOL, name: 'Zoë\u202e\u0000 '.repeat(9), car: '__proto__', color: 'red;' }));
  await until(() => a.room, 3000); const p = a.room!.players[0]; assert.ok([...p.name].length <= 14 && !/[\u202e\u0000]/.test(p.name)); assert.equal(p.car, 'sport'); assert.equal(p.color, '#c8372d');
  a.ws.send(JSON.stringify({ t: 'host', track: '__proto__', laps: 1e9 })); a.ws.send(JSON.stringify({ t: 'start' })); await wait(200); assert.equal(a.room!.phase, 'lobby'); a.stop();
});

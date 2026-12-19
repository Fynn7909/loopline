// Zwei bis vier Fenster fahren ein ganzes Rennen. node tools/multi.mjs <bildordner> [spieler] [strecke]
import { open } from './browser.mjs';
const [S, N = '2', track = 'test'] = process.argv.slice(2), n = Number(N), URL_ = process.env.URL_ ?? 'http://127.0.0.1:5190';
const b = await open(), ps = [];
for (let i = 0; i < n; i++) { const c = await b.newContext({ viewport: { width: 800, height: 450 } }); const p = await c.newPage(); p.on('pageerror', e => console.log(`FEHLER ${i}:`, e.message)); p.on('console', m => m.type() === 'error' && console.log(`KONSOLE ${i}:`, m.text())); ps.push(p); }
const shot = (p, f) => p.screenshot({ path: `${S}/${f}.png` });
await ps[0].goto(`${URL_}/?test&bots=0&track=${track}`); await ps[0].fill('#name', 'Ada'); await shot(ps[0], 'm0'); await ps[0].click('#create'); await ps[0].waitForSelector('#start'); const code = new URL(ps[0].url()).hash; console.log('Raum', code);
for (const [i, p] of ps.slice(1).entries()) { await p.goto(`${URL_}/?test${code}`); await p.fill('#name', ['Ben', 'Cem', 'Dia'][i]); await p.click('#join'); await p.waitForSelector('#ready'); }
for (const p of ps.slice(1)) await p.click('#ready'); await ps[0].waitForTimeout(400); await shot(ps[0], 'm1'); await ps[0].click('#start');
for (const p of ps) await p.waitForFunction(() => __ll.game.state === 'race' && __ll.game.rc);
await ps[0].waitForTimeout(1500); await shot(ps[0], 'm2'); await ps[0].waitForTimeout(6200); await shot(ps[0], 'm3');
for (const [i, p] of ps.entries()) await p.evaluate(l => __ll.auto(l), 0.82 + i * 0.04);
await ps[0].waitForFunction(() => __ll.game.rc.time > 6, null, { timeout: 30000 });
const snap = await Promise.all(ps.map(p => p.evaluate(() => ({ t: __ll.game.rc.tick, s: __ll.game.rc.cur.map(c => +c.s.toFixed(1)) })))); console.log('Positionen', JSON.stringify(snap)); await shot(ps[0], 'm4'); await shot(ps[1], 'm5');
await ps[0].waitForFunction(() => __ll.game.finishAt > 0.8, null, { timeout: 200000, polling: 50 }); await shot(ps[0], 'm6');
for (const p of ps) await p.waitForFunction(() => __ll.game.state === 'results' && !__ll.game.rc, null, { timeout: 90000 });
await ps[0].waitForTimeout(800); await shot(ps[0], 'm7');
const res = await Promise.all(ps.map(p => p.evaluate(() => JSON.stringify(__ll.game.standings)))); console.log('Gleiches Ergebnis:', res.every(r => r === res[0]), res[0]);
for (const p of ps) await p.click('#again'); await ps[0].waitForFunction(() => __ll.game.state === 'race' && __ll.game.rc.race.id === 2, null, { timeout: 8000 }); console.log('Revanche läuft');
await ps[0].close(); await ps[1].waitForTimeout(1500); console.log('Gastgeber weg, neuer:', await ps[1].evaluate(() => __ll.game.conn.room?.host ?? 'keiner, Raum zu (so gewollt bei GitHub Pages)'), 'Zustand', await ps[1].evaluate(() => __ll.game.state));
await b.close();

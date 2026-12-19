// Kurzer Durchlauf mit drei Testfahrern: node tools/smoke.mjs <bild.png>
import { open } from './browser.mjs';
const b = await open(), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on('pageerror', e => console.log('FEHLER', e.message)); p.on('console', m => m.type() === 'error' && console.log('KONSOLE', m.text()));
await p.goto('http://127.0.0.1:5190/?test'); await p.fill('#name', 'Ada'); await p.click('#create'); await p.waitForSelector('#start'); await p.click('#start');
await p.waitForFunction(() => __ll.game.state === 'race' && __ll.game.rc); await p.evaluate(() => __ll.auto(0.85));
await p.waitForFunction(() => __ll.game.rc.time > 9, null, { timeout: 60000 });
const fps = await p.evaluate(() => new Promise(r => { let k = 0, t = performance.now(); const g = () => ++k < 180 ? requestAnimationFrame(g) : r(180000 / (performance.now() - t)); g(); }));
console.log(await p.evaluate(() => JSON.stringify({ strecke: __ll.game.view.trackId, stufe: __ll.game.view.quality, positionen: __ll.game.rc.cur.map(c => Math.round(c.s)) })), 'Bilder/s', fps.toFixed(0)); await p.screenshot({ path: process.argv[2] }); await b.close();

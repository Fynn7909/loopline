// Bilder der Kamerafahrt vor dem Start, alle 0,6 s: node tools/intro.mjs <ordner> [strecke]
import { open } from './browser.mjs';
const [out, track = 'kinderzimmer'] = process.argv.slice(2), b = await open(), p = await b.newPage({ viewport: { width: 640, height: 360 } });
p.on('pageerror', e => console.log('FEHLER', e.message));
await p.goto(`http://127.0.0.1:5190/?test&track=${track}`); await p.fill('#name', 'Test'); await p.click('#create'); await p.waitForSelector('#start'); await p.click('#start');
await p.waitForFunction(() => __ll.game.state === 'race');
for (let i = 0; i < 12; i++) { await p.screenshot({ path: `${out}/${String(i).padStart(2, '0')}.png` }); await p.waitForTimeout(500); }
await b.close();

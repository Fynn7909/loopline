// Chaos-Rennen mit Bots über die echte Oberfläche: node tools/chaos.mjs <ordner> <strecke> [cup] [breite] [höhe]
import { open } from './browser.mjs';
const [out, track = 'zuckerland', cup = '', w = '1280', h = '720'] = process.argv.slice(2), b = await open(), p = await b.newPage({ viewport: { width: +w, height: +h } });
let n = 0; const bild = async t => p.screenshot({ path: `${out}/${String(n++).padStart(2, '0')}-${t}.jpg`, type: 'jpeg', quality: 85 }), druck = t => p.evaluate(t => { const k = [...document.querySelectorAll('button')].find(k => !k.hidden && (k.getAttribute('aria-label') ?? k.textContent).trim().startsWith(t)); if (!k) throw Error('kein Knopf ' + t); k.click(); }, t);
p.on('pageerror', e => console.log('FEHLER', e.message)); p.on('console', m => m.type() === 'error' && console.log('KONSOLE', m.text().slice(0, 300)));
try {
  await p.goto('http://127.0.0.1:5190/?test'); await p.fill('#name', 'Test'); await p.click('#create'); await p.waitForSelector('#start'); await p.waitForTimeout(1500); await bild('lobby-rennen');
  await druck('Chaos');
  const name = { zuckerland: 'Zucker', vulkaninsel: 'Vulkan', weltraum: 'Welt' }[track]; await p.waitForTimeout(500); if (cup) await druck('Grand Prix'); else if (track !== 'zuckerland') await druck('Strecke ' + name); await druck('3 Runden').catch(() => {});
  await p.waitForTimeout(2500); await bild('lobby-chaos'); await p.click('#start'); await p.waitForFunction(() => __ll.game.state === 'race', null, { timeout: 60000 });
  for (let i = 0; i < 5; i++) { await bild('intro'); await p.waitForTimeout(1300); }
  await p.keyboard.down('ArrowUp'); const t0 = Date.now(); let sah = new Set(), runde = 0;
  while (Date.now() - t0 < (cup ? 840000 : 260000)) { await p.waitForTimeout(1500); await p.keyboard.press('Space'); const z = await p.evaluate(() => { const g = __ll.game; return { state: g.state, text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 160) }; }); if (n < 22 || !sah.has(z.state)) await bild(z.state); if (!sah.has(z.state)) console.log(Math.round((Date.now() - t0) / 1000) + 's', z.state, z.text); sah.add(z.state); if (cup && z.state === 'results') { runde = (globalThis.runde = (globalThis.runde ?? 0) + 1); await p.waitForTimeout(3500); await bild('stand' + runde); console.log(Math.round((Date.now() - t0) / 1000) + 's Wertung', runde); if (runde === 3) break; await druck('Nächste').catch(e => console.log(e.message.slice(0, 400))); await p.waitForFunction(() => __ll.game.state === 'race', null, { timeout: 60000 }); await p.keyboard.up('ArrowUp'); await p.waitForTimeout(7000); await p.keyboard.down('ArrowUp'); }
    if (z.state !== 'race' && !cup) { await p.waitForTimeout(3500); await bild('ende'); break; } }
} catch (e) { console.log('ABBRUCH', e.message.slice(0, 300)); await bild('abbruch'); } finally { await b.close(); }

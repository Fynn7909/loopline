// node vorschau.mjs <ausgabe.png> '<query>' '<json-liste von Bildern>'  -> setzt alle Bilder zu einem Bogen zusammen
import { open } from '../../browser.mjs'; import { writeFileSync } from 'node:fs';
const [out, query, json, W = 900, H = 520, sp = 2] = process.argv.slice(2), l = JSON.parse(json), b = await open();
try { const p = await b.newPage({ viewport: { width: +W, height: +H } }); p.on('pageerror', e => console.log('FEHLER', e.message)); p.on('console', m => ['error', 'warning'].includes(m.type()) && console.log(m.text().slice(0, 900)));
  await p.goto(`http://127.0.0.1:5190/tools/blender/cars/vorschau.html?${query}`); await p.waitForFunction(() => window.fertig, null, { timeout: 40000 }); const s = [];
  for (const o of l) { const i = await p.evaluate(o => new Promise(r => { bild(o); requestAnimationFrame(() => { r(bild(o)); }); }), o); await p.waitForTimeout(80); await p.evaluate(o => bild(o), o); s.push((await p.screenshot()).toString('base64')); console.log(JSON.stringify(i)); }
  const z = Math.ceil(l.length / sp); await p.setViewportSize({ width: W * sp, height: H * z }); await p.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(${sp},${W}px)">${s.map(x => `<img width=${W} height=${H} src="data:image/png;base64,${x}">`).join('')}`); await p.waitForTimeout(200); writeFileSync(out, await p.screenshot());
} finally { await b.close(); }

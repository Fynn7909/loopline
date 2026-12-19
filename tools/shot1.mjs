import { open } from './browser.mjs';
const S = process.argv[2]; const b = await open(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on('console', m => m.type() === 'error' && console.log('ERR', m.text())); p.on('pageerror', e => console.log('PAGEERR', e.message));
await p.goto('http://127.0.0.1:5190/'); await p.waitForFunction(() => window.__ll);
console.log(await p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'); const e = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(e.UNMASKED_RENDERER_WEBGL); }));
await p.evaluate(() => { __ll.pause(true); __ll.auto(0.95); });
let n = 0; for (const [adv, mode] of [[60, 'chase'], [130, 'chase'], [25, 'chase'], [25, 'chase'], [25,'chase'], [150, 'chase'], [1, 'cockpit'], [1, 'sky']]) {
  await p.evaluate(([a, m]) => { __ll.rig.mode = m; __ll.rig.snap(); __ll.advance(a); }, [adv, mode]); await p.screenshot({ path: `${S}/s${n++}.png` });
}
await b.close();

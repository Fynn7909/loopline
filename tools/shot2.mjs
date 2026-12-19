import { open } from './browser.mjs';
const S = process.argv[2]; const b = await open(); const p = await b.newPage({ viewport: { width: 960, height: 540 } });
p.on('pageerror', e => console.log('PAGEERR', e.message));
await p.goto('http://127.0.0.1:5190/'); await p.waitForFunction(() => window.__ll);
let n = 0; const shot = () => p.screenshot({ path: `${S}/c${n++}.png` });
await p.keyboard.down('KeyW'); await p.waitForTimeout(1300); await p.keyboard.press('KeyD'); await p.waitForTimeout(200); await shot();
console.log('Spur nach D', await p.evaluate(() => __ll.sim.cars[0].lane));
await p.waitForFunction(() => __ll.sim.cars[0].load > 1.15, null, { polling: 16, timeout: 20000 }); await shot();
await p.waitForFunction(() => __ll.sim.cars[0].mode === 2, null, { polling: 16, timeout: 20000 });
await p.evaluate(() => __ll.pause(true));
for (const a of [4, 14, 25, 35]) { await p.evaluate(a => __ll.advance(a), a); await shot(); }
await p.evaluate(() => { const z = __ll.track.zones[1], c = __ll.sim.cars[0]; Object.assign(c, { mode: 0, s: z.start, v: 48, risk: 0, ghost: 0 }); __ll.rig.snap(); __ll.auto(0.9); __ll.advance(48); }); await shot();
await p.evaluate(() => { const z = __ll.track.zones[0], c = __ll.sim.cars[0]; Object.assign(c, { mode: 0, s: z.start + 5, v: 22, risk: 0 }); __ll.auto(0); __ll.rig.snap(); __ll.advance(60); }); await shot();
console.log(await p.evaluate(() => __ll.log.slice(0, 12).join(' ')));
await p.evaluate(() => __ll.pause(false)); const f = await p.evaluate(() => new Promise(r => { let k = 0, t0 = performance.now(); const g = () => ++k < 120 ? requestAnimationFrame(g) : r(120000 / (performance.now() - t0)); g(); })); console.log('fps', f.toFixed(0));
await b.close();

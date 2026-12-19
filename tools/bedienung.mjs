// Prüft ersten Start, Tastatur, Controller, Touch, Menüsperre, Stufenwechsel im Rennen und die Auflösungsregelung.
// node tools/bedienung.mjs <bildordner>   (URL_ = Server)
import { open } from './browser.mjs';
const S = process.argv[2], URL_ = process.env.URL_ ?? 'http://127.0.0.1:5190'; let fehler = 0;
const ok = (n, b, x = '') => { console.log(b ? 'ok    ' : 'FEHLER', n, x); if (!b) fehler++; };
const b = await open();
const seite = async (o, q = '') => { const c = await b.newContext(o), p = await c.newPage(); p.on('pageerror', e => ok('Seite', false, e.message)); p.on('console', m => { if (m.type() === 'error') ok('Konsole', false, m.text()); if (m.text().startsWith('Grafik:')) console.log('      ', m.text()); }); await p.goto(`${URL_}/?test${q}`); await p.waitForFunction(() => document.querySelector('#ui')?.dataset.ansicht === 'menu', null, { timeout: 60000 }); return p; };
const los = async (p, tippen) => { const k = s => tippen ? p.tap(s) : p.click(s); await p.fill('#name', 'Ada'); await k('#create'); await p.waitForSelector('#start'); await p.waitForTimeout(500); if (await p.evaluate(() => !document.querySelector('#start').disabled)) await k('#start'); else { await k('#ready'); await p.waitForTimeout(300); await k('#start'); } await p.waitForFunction(() => __ll.game.rc && __ll.game.rc.tick > __ll.game.rc.race.green + 5, null, { timeout: 60000 }); };
const car = p => p.evaluate(() => { const r = __ll.game.rc, c = r.cur[r.me]; return { v: c.v, lane: c.lane, thr: c.throttle, brk: c.brake, cam: __ll.game.view.rig.mode, q: __ll.game.view.quality, scale: __ll.game.view.scale, menu: __ll.game.ui.menuOpen }; });

{ // ---------- PC ----------
  const p = await seite({ viewport: { width: 1280, height: 720 } }, '&messen&bots=3&track=kinderzimmer');
  ok('erster Start misst', await p.evaluate(() => __ll.game.saved.measured && !__ll.game.saved.tuned), await p.evaluate(() => __ll.game.saved.settings.quality));
  await los(p); await p.keyboard.down('KeyW'); await p.waitForTimeout(900); let c = await car(p); ok('Tastatur: Gas', c.thr === 1 && c.v > 3, c.v.toFixed(1));
  await p.keyboard.press('Escape'); await p.waitForTimeout(300); c = await car(p); ok('Menü offen: kein Gas', c.menu && c.thr === 0, JSON.stringify(c));
  const l0 = c.lane; await p.keyboard.press('KeyD'); await p.keyboard.press('KeyC'); await p.waitForTimeout(300); c = await car(p); ok('Menü offen: keine Spur, keine Kamera', c.lane === l0 && c.cam === 'chase'); await p.screenshot({ path: `${S}/pc_menue.png` });
  await p.keyboard.press('Escape'); await p.waitForTimeout(300); c = await car(p); ok('Menü zu: Gas geht wieder', !c.menu && c.thr === 1); await p.keyboard.up('KeyW');
  for (const q of ['niedrig', 'ultra', 'mittel']) { await p.evaluate(x => { const g = __ll.game; g.saved.settings = { ...g.saved.settings, quality: x }; return g.view.setQuality(x); }, q); await p.waitForTimeout(700); c = await car(p); ok(`Stufe ${q} im Rennen`, c.q === q); await p.screenshot({ path: `${S}/pc_${q}.png` }); }
  // Controller nachgebildet
  await p.evaluate(() => { const pad = window.pad = { connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ value: 0, pressed: false })) }; navigator.getGamepads = () => [pad]; window.dr = (i, v) => { pad.buttons[i] = { value: v, pressed: v > 0.3 }; }; dispatchEvent(new Event('gamepadconnected')); dr(7, 0.5); });
  await p.waitForTimeout(400); c = await car(p); ok('Controller: halbes Gas', c.thr > 0.4 && c.thr < 0.6, c.thr.toFixed(2));
  await p.evaluate(() => { dr(7, 0); dr(6, 1); }); await p.waitForTimeout(200); c = await car(p); ok('Controller: Bremse', c.brk === 1);
  await p.evaluate(() => { dr(6, 0); dr(3, 1); }); await p.waitForTimeout(150); await p.evaluate(() => dr(3, 0)); c = await car(p); ok('Controller: Kamera', c.cam !== 'chase', c.cam);
  await p.evaluate(() => dr(9, 1)); await p.waitForTimeout(150); await p.evaluate(() => { dr(9, 0); dr(7, 1); pad.axes[0] = 1; }); await p.waitForTimeout(250); const l1 = c.lane; c = await car(p); ok('Controller: Menü sperrt Auto', c.menu && c.thr === 0 && c.lane === l1);
  await p.evaluate(() => { pad.axes[0] = 0; dr(1, 1); }); await p.waitForTimeout(150); await p.evaluate(() => dr(1, 0)); await p.waitForTimeout(150); c = await car(p); ok('Controller: B schließt', !c.menu && c.thr === 1);
  await p.evaluate(() => { dr(7, 0); }); await p.close();
}
{ // ---------- Auflösungsregelung: Bildzeit hängt künstlich an der Auflösung ----------
  const p = await seite({ viewport: { width: 1280, height: 720 } }, '&bots=3&track=kinderzimmer'); await los(p);
  await p.evaluate(() => { const v = __ll.game.view, r = v.render.bind(v); window.last = 27; v.render = (...a) => { const t = performance.now(); r(...a); while (performance.now() - t < last * v.scale * v.scale) { /* bremsen */ } }; });
  await p.waitForTimeout(12000); let c = await car(p); ok('Last: Auflösung sinkt', c.scale < 1, c.scale.toFixed(2)); await p.screenshot({ path: `${S}/pc_scale.png` });
  await p.evaluate(() => { last = 0; }); await p.waitForTimeout(40000); c = await car(p); ok('Last weg: Auflösung kommt zurück', c.scale === 1, c.scale.toFixed(2)); await p.close();
}
for (const [name, vp] of [['ipad', { width: 1180, height: 820 }], ['handy', { width: 390, height: 844 }]]) { // ---------- Touch ----------
  const p = await seite({ viewport: vp, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, '&messen&bots=3&track=kuestenring');
  ok(`${name}: höchstens mittel`, ['mittel', 'niedrig'].includes(await p.evaluate(() => __ll.game.view.quality))); await p.screenshot({ path: `${S}/${name}_menue.png` });
  await los(p, true); const cdp = await p.context().newCDPSession(p), mitte = async s => { const q = await p.locator(s).boundingBox(); return { x: q.x + q.width / 2, y: q.y + q.height / 2 }; };
  const gas = await mitte('.pedal.gas'), br = await mitte('.pedal.bremse'), [l, r] = [await mitte('.spurpfeil >> nth=0'), await mitte('.spurpfeil >> nth=1')], T = (type, ...f) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: f });
  await p.evaluate(() => { const i = __ll.game.input, f = i.lane.bind(i); window.spuren = []; i.lane = d => { spuren.push(d); f(d); }; /* Nachbarn aus dem Weg */ __ll.frei = () => { const r = __ll.game.rc; return r.cur.every((c, k) => k === r.me || Math.abs(c.s - r.cur[r.me].s) > 12); }; });
  await T('touchStart', { ...gas, id: 1 }); await p.waitForTimeout(1200); let c = await car(p); ok(`${name}: Gas`, c.thr === 1 && c.v > 5, c.v.toFixed(1)); const a = c.lane, z = a > 1 ? l : r;
  await T('touchStart', { ...gas, id: 1 }, { ...z, id: 2 }); await p.waitForTimeout(120); await T('touchEnd', { ...gas, id: 1 }); c = await car(p); ok(`${name}: zweiter Finger schaltet Spur`, await p.evaluate(() => spuren.length === 1) && c.thr === 1, `frei: ${await p.evaluate(() => __ll.frei())}`); await p.screenshot({ path: `${S}/${name}_rennen.png` });
  await T('touchMove', { ...br, id: 1 }); await p.waitForTimeout(200); c = await car(p); ok(`${name}: auf Bremse rutschen`, c.brk === 1 && c.thr === 0); await T('touchEnd'); await p.waitForTimeout(200); c = await car(p); ok(`${name}: loslassen`, c.brk === 0 && c.thr === 0);
  await p.evaluate(() => { const g = __ll.game, n = g.rc.race.slots; g.rc = null; g.standings = n.map(s => ({ slot: s, place: s + 1, time: 100 + s, best: 33, laps: [], crashes: 0, finished: true })); g.showResults(g.standings); }); await p.waitForTimeout(2500); await p.screenshot({ path: `${S}/${name}_podest.png` }); await p.close();
}
await b.close(); console.log(fehler ? `${fehler} Fehler` : 'alles ok'); process.exit(fehler ? 1 : 0);

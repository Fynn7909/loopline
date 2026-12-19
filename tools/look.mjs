// Fotografiert das laufende Spiel (Dev-Server auf 5190). Aufruf:
//   node tools/look.mjs <ausgabeordner> '<json>'
// json: Liste oder einzelnes Objekt, siehe Stage in src/game.ts, zusätzlich name, quality, w, h.
//   {"name":"a","track":"kinderzimmer","s":100,"mode":"chase"}            Verfolger / "cockpit" / "sky"
//   {"name":"b","s":100,"rel":[5,1.4,4],"fov":30,"v":0}                   Kamera relativ zum Auto (vor, hoch, rechts)
//   {"name":"c","pos":[0,160,200],"target":[0,0,0],"fov":60}              freie Kamera in Weltkoordinaten
// Gibt Fehler, Draw Calls und Dreiecke aus.
import { open } from './browser.mjs';
const [out, json] = process.argv.slice(2), list = [].concat(JSON.parse(json));
const b = await open();
try {
  const q = list[0].quality ?? 'hoch', p = await b.newPage({ viewport: { width: list[0].w ?? 1280, height: list[0].h ?? 720 } });
  p.on('pageerror', e => console.log('FEHLER', e.message)); p.on('console', m => ['error', 'warning'].includes(m.type()) && console.log(m.type().toUpperCase(), m.text().slice(0, 600)));
  await p.addInitScript(q => localStorage.setItem('loopline.v1', JSON.stringify({ tuned: true, settings: { quality: q } })), q);
  await p.goto(`http://127.0.0.1:5190/?test&track=${list[0].track ?? 'kinderzimmer'}`); await p.waitForFunction(() => window.__ll?.game?.view.ready, null, { timeout: 60000 });
  await p.waitForTimeout(600);
  for (const [i, o] of list.entries()) {
    const t = Date.now(); await p.evaluate(o => __ll.game.stage(o), o); await p.waitForTimeout(60); await p.evaluate(o => __ll.game.stage(o), o);
    await p.screenshot({ path: `${out}/${o.name ?? i}.png` });
    const info = await p.evaluate(() => { const r = __ll.game.view.renderer.info; return { geometrien: r.memory.geometries, texturen: r.memory.textures, szenenobjekte: (() => { let n = 0, t = 0; __ll.game.view.scene.traverse(o => { if (o.isMesh && o.visible) { n++; const g = o.geometry; t += (g.index ? g.index.count : g.attributes.position?.count ?? 0) / 3 * (o.count ?? 1); } }); return `${n} Meshes, ${Math.round(t / 1000)}k Dreiecke`; })() }; });
    console.log(o.name ?? i, JSON.stringify(info), `${Date.now() - t} ms`);
  }
} finally { await b.close(); }

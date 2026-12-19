// Prüfstand-Lauf: node tools/audio/run.mjs <ordner> <aufgabe>
//   aufgaben: engine corner start pass cruise:<strecke> ui music leak slow
// Nimmt den Ausgang des echten Tonsystems im Browser auf (ohne Lautsprecher) und schreibt WAV-Dateien.
import { writeFileSync } from 'node:fs';
import { open } from '../browser.mjs';
const [out, task] = process.argv.slice(2);
const wav = (b64, name) => {
  const pcm = Buffer.from(b64, 'base64'), sr = 48000, h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22);
  h.writeUInt32LE(sr, 24); h.writeUInt32LE(sr * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  writeFileSync(`${out}/${name}.wav`, Buffer.concat([h, pcm]));
};
const b = await open({ args: ['--headless=new', '--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream'] }).catch(() => open());
try {
  const p = await b.newPage();
  p.on('pageerror', e => console.log('FEHLER', e.message)); p.on('response', r => r.status() >= 400 && console.log('HTTP', r.status(), r.url())); p.on('framenavigated', f => f === p.mainFrame() && console.log('NAV', f.url())); p.on('console', m => ['error', 'warning'].includes(m.type()) && console.log(m.type().toUpperCase(), m.text().slice(0, 400)));
  await p.goto('http://127.0.0.1:5190/tools/audio/lab.html?test'); await p.waitForFunction(() => window.labReady, null, { timeout: 30000 });
  const [scene, arg] = task.split(':');
  const secs = { engine: 21, corner: 16, start: 17, pass: 9, cruise: 14, grid: 14, slow: 12, amb: 30 };
  if (scene === 'ui') {
    await p.evaluate(() => lab.start('menu'));
    for (const s of ['tap', 'back', 'ready', 'join', 'leave', 'start', 'error', 'toggle']) { await p.evaluate(() => lab.startRec()); await p.evaluate(s => lab.ui(s), s); await p.waitForTimeout(1900); wav(await p.evaluate(() => lab.stopRec()), 'ui_' + s); }
  } else if (scene === 'music') {
    await p.evaluate(() => lab.start('menu')); await p.waitForFunction(() => lab.info().music > 0, null, { timeout: 60000 });
    console.log(JSON.stringify(await p.evaluate(() => lab.info()))); wav(await p.evaluate(() => lab.musicWav(3)), 'music3');
  } else if (scene === 'leak') {
    await p.evaluate(() => lab.start('kinderzimmer'));
    for (let r = 0; r < 3; r++) {
      const before = await p.evaluate(() => lab.info());
      await p.evaluate(() => lab.setScene('kuestenring')); const res = await p.evaluate(() => lab.play('start', 17));
      await p.evaluate(() => lab.setScene('menu')); await p.waitForTimeout(2500);
      console.log('Rennen', r + 1, 'Knoten neu:', (await p.evaluate(() => lab.info())).created - before.created, JSON.stringify(res), JSON.stringify(await p.evaluate(() => lab.info())));
    }
  } else {
    const vol = process.env.VOL ? process.env.VOL.split(',').map(Number) : [0.7, 0.8]; await p.evaluate(([a, m, f]) => lab.start(a, m, f), [scene === 'cruise' || scene === 'grid' || scene === 'amb' ? arg : 'kinderzimmer', ...vol]);
    await p.evaluate(() => lab.startRec());
    const res = await p.evaluate(([s, n, slow]) => lab.play(s, n, slow), [scene === 'slow' ? 'slow' : scene, secs[scene], scene === 'slow' ? 4 : -1]);
    wav(await p.evaluate(() => lab.stopRec()), task.replace(':', '_')); console.log(JSON.stringify(res), JSON.stringify(await p.evaluate(() => lab.info())));
  }
} finally { await b.close(); }

// Prüft den Ton im echten Spiel: Name eintragen, Raum mit Testfahrern, Rennen mit Autopilot, Ausgang aufnehmen.
//   node tools/audio/game.mjs <ordner> [strecke] [sekunden]
import { writeFileSync } from 'node:fs';
import { open } from '../browser.mjs';
const [out, track = 'kinderzimmer', secs = '40'] = process.argv.slice(2);
const b = await open(), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const log = [];
p.on('pageerror', e => log.push('FEHLER ' + e.message)); p.on('console', m => ['error', 'warning'].includes(m.type()) && log.push(m.type() + ' ' + m.text().slice(0, 300)));
p.on('response', r => r.status() >= 400 && log.push('HTTP ' + r.status() + ' ' + r.url()));
await p.goto(`http://127.0.0.1:5190/?test&track=${track}`); await p.fill('#name', 'Tester'); await p.click('#create'); await p.waitForSelector('#start');
await p.evaluate(async () => { const d = await new Promise(r => { const t = setInterval(() => window.__llAudio && (clearInterval(t), r(window.__llAudio)), 50); }); window.__rec = { l: [], r: [] }; const n = d.ctx.createScriptProcessor(4096, 2, 2); n.onaudioprocess = e => { __rec.l.push(e.inputBuffer.getChannelData(0).slice()); __rec.r.push(e.inputBuffer.getChannelData(1).slice()); }; d.bus.out.connect(n); n.connect(d.ctx.destination); window.__ad = d; });
await p.waitForFunction(() => __ad.ready, null, { timeout: 30000 });
await p.click('#start'); await p.waitForFunction(() => __ll.game.state === 'race' && __ll.game.rc); await p.evaluate(() => __ll.auto(0.85));
await p.waitForTimeout(Number(secs) * 1000);
const info = await p.evaluate(() => ({ state: __ad.ctx.state, live: __ad.shots.live, updateMs: __ad.updateMs, scene: __ll.game.view.trackId, time: __ll.game.rc?.time }));
const b64 = await p.evaluate(() => { const r = __rec, n = r.l.reduce((a, c) => a + c.length, 0), o = new Int16Array(n * 2); let k = 0; for (let c = 0; c < r.l.length; c++) for (let i = 0; i < r.l[c].length; i++) { o[k++] = r.l[c][i] * 32767; o[k++] = r.r[c][i] * 32767; } let s = ''; const u = new Uint8Array(o.buffer); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); });
const pcm = Buffer.from(b64, 'base64'), h = Buffer.alloc(44);
h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(48000, 24); h.writeUInt32LE(192000, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
writeFileSync(`${out}/spiel_${track}.wav`, Buffer.concat([h, pcm]));
console.log(JSON.stringify(info)); console.log(log.length ? log.join('\n') : 'Konsole leer');
await b.close();

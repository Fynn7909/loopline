// Vergleicht die vier Autos: Jedes fährt allein mit gleichem Können, dazu die Zeiten je Strecke. Zum Ausgleichen von AUTOS in config.ts.
import { Bot } from '../shared/bot.ts';
import { CAR_IDS } from '../shared/protocol.ts';
import { Sim } from '../shared/sim.ts';
import { TRACK_DEFS, getTrack } from '../shared/track/defs.ts';
const summe: Record<string, number[]> = {};
for (const id of Object.keys(TRACK_DEFS)) {
  const t = getTrack(id), z = CAR_IDS.map(auto => {
    let ges = 0; for (const k of [0.75, 0.94]) { const sim = new Sim(t, 1, [auto]), b = new Bot(sim, 0, k, false); let n = 0; while (sim.cars[0].s < t.length * 3 && n < 18000) { sim.step([b.drive()]); n++; } ges += n / 60 / 6; } return ges;
  }), m = z.reduce((a, b) => a + b) / 4;
  console.log(id.padEnd(14), CAR_IDS.map((a, i) => `${a} ${z[i].toFixed(2)} (${((z[i] / m - 1) * 100).toFixed(1)}%)`).join('  '));
  if (id !== 'test') CAR_IDS.forEach((a, i) => (summe[a] ??= []).push((z[i] / m - 1) * 100));
}
for (const a of CAR_IDS) console.log(a, 'im Schnitt', (summe[a].reduce((x, y) => x + y) / summe[a].length).toFixed(2) + '%');

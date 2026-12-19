// Fährt jede Spur mit demselben Testfahrer allein und vergleicht die Rundenzeiten.
import { Bot } from '../shared/bot.ts';
import { MODE, Sim } from '../shared/sim.ts';
import { TRACK_DEFS, getTrack } from '../shared/track/defs.ts';
for (const id of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(TRACK_DEFS)) {
  const track = getTrack(id);
  for (const lim of [0.75, 0.97]) {
    const res: number[] = []; let crashes = 0, minAir = 99, vmaxs = 0, where = new Set<string>();
    for (let lane = 0; lane < 4; lane++) {
      const sim = new Sim(track, 1); const c = sim.cars[0]; c.lane = c.from = lane;
      const bot = new Bot(sim, 0, lim, false);
      let t = 0, lap2 = 0;
      while (c.s < track.length * 3 && t < 60 * 300) {
        sim.step([bot.drive()]); t++; vmaxs = Math.max(vmaxs, c.v);
        if (c.s < track.length) lap2 = t;
        for (const e of sim.events) if (e.type === 'crash') { crashes++; where.add(`${(c.s % track.length).toFixed(0)}/v${e.v.toFixed(0)}/${e.side}`); }
        sim.events.length = 0;
      }
      res.push((t - lap2) / 2 / 60);
    }
    const mn = Math.min(...res), mx = Math.max(...res);
    console.log(id, 'Limit', lim, 'Runden', res.map(x => x.toFixed(2)).join(' '), `Spanne ${((mx / mn - 1) * 100).toFixed(2)}%`, 'Abflüge', crashes, [...where].slice(0, 4).join(' '), 'vmax', vmaxs.toFixed(0));
  }
}
void MODE;

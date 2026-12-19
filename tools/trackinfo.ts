import { TRACK_DEFS, getTrack } from '../shared/track/defs.ts';
for (const id of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(TRACK_DEFS)) {
  const t = getTrack(id);
  let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9];
  for (let i = 0; i < t.n; i++) for (let k = 0; k < 3; k++) { a[k] = Math.min(a[k], t.p[i * 3 + k]); b[k] = Math.max(b[k], t.p[i * 3 + k]); }
  // Engste Stelle zwischen Streckenteilen, die nicht direkt aufeinander folgen.
  let worst: { d: number; i: number; j: number }[] = [];
  for (let i = 0; i < t.n; i += 4) for (let j = i + Math.round(30 / t.ds); j < t.n; j += 4) {
    if (t.n - j + i < 30 / t.ds) continue;
    const dx = t.p[i * 3] - t.p[j * 3], dy = t.p[i * 3 + 1] - t.p[j * 3 + 1], dz = t.p[i * 3 + 2] - t.p[j * 3 + 2];
    const h = Math.hypot(dx, dz);
    if (h < 15.5 && Math.abs(dy) < 6.5 && !(t.kind[i] === 1 && t.kind[j] === 1)) worst.push({ d: Math.hypot(h, dy), i, j });
  }
  console.log(id, 'Länge', t.length.toFixed(0), 'flex', t.flexLengths.map(x => x.toFixed(1)), 'min', a.map(Math.round), 'max', b.map(Math.round));
  console.log('  Zonen', t.zones.map(z => `${z.kind} ${z.start.toFixed(0)}-${z.end.toFixed(0)} r@${z.respawn.toFixed(0)}`).join(' | '));
  worst.sort((x, y) => x.d - y.d);
  if (worst.length) console.log('  ZU NAH:', worst.length, worst.slice(0, 3).map(w => `${(w.i * t.ds).toFixed(0)}<->${(w.j * t.ds).toFixed(0)} d=${w.d.toFixed(1)} (${[0,1,2].map(k=>t.p[w.i*3+k].toFixed(0))}) Teile ${t.piece[w.i]}/${t.piece[w.j]}`).join(' ; '));
}

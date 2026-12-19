// Zeichnet die Strecke von oben als SVG. Aufruf: node tools/trackmap.ts <id> <datei.svg>
import { writeFileSync } from 'node:fs';
import { getTrack } from '../shared/track/defs.ts';
const [id, out] = process.argv.slice(2);
const t = getTrack(id);
let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, ym = 1;
for (let i = 0; i < t.n; i++) { x0 = Math.min(x0, t.p[i * 3]); x1 = Math.max(x1, t.p[i * 3]); z0 = Math.min(z0, t.p[i * 3 + 2]); z1 = Math.max(z1, t.p[i * 3 + 2]); ym = Math.max(ym, t.p[i * 3 + 1]); }
const m = 20, parts: string[] = [];
const ord = [...Array(Math.floor(t.n / 4)).keys()].map(i => i * 4).sort((a, b) => t.p[a * 3 + 1] - t.p[b * 3 + 1]);
for (const i of ord) {
  const j = (i + 5) % t.n, h = t.p[i * 3 + 1] / ym;
  const col = ['', '#d33', '#e90', '#fff0', '#2a2'][t.kind[i]] || `hsl(${220 - 180 * h} 70% ${45 + 10 * h}%)`;
  parts.push(`<line x1="${t.p[i * 3].toFixed(1)}" y1="${t.p[i * 3 + 2].toFixed(1)}" x2="${t.p[j * 3].toFixed(1)}" y2="${t.p[j * 3 + 2].toFixed(1)}" stroke="${col}" stroke-width="14"/>`);
}
for (let s = 0; s < t.length; s += 50) { const i = t.index(s); parts.push(`<text x="${t.p[i * 3].toFixed(0)}" y="${t.p[i * 3 + 2].toFixed(0)}" font-size="9" fill="#000">${s}·h${t.p[i * 3 + 1].toFixed(0)}</text>`); }
parts.push(`<circle cx="${t.p[0]}" cy="${t.p[2]}" r="6" fill="lime" stroke="#000"/>`);
let grid = '';
for (let x = Math.ceil((x0 - m) / 50) * 50; x < x1 + m; x += 50) grid += `<line x1="${x}" x2="${x}" y1="${z0 - m}" y2="${z1 + m}" stroke="#ccc" stroke-width=".5"/><text x="${x}" y="${z0 - m + 8}" font-size="7" fill="#888">x${x}</text>`;
for (let z = Math.ceil((z0 - m) / 50) * 50; z < z1 + m; z += 50) grid += `<line y1="${z}" y2="${z}" x1="${x0 - m}" x2="${x1 + m}" stroke="#ccc" stroke-width=".5"/><text x="${x0 - m}" y="${z}" font-size="7" fill="#888">z${z}</text>`;
const W = x1 - x0 + 2 * m, H = z1 - z0 + 2 * m, k = 1100 / Math.max(W, H);
writeFileSync(out, `<svg xmlns="http://www.w3.org/2000/svg" width="${W * k}" height="${H * k}" viewBox="${x0 - m} ${z0 - m} ${W} ${H}"><rect x="${x0 - m}" y="${z0 - m}" width="100%" height="100%" fill="#fff"/>${grid}${parts.join('')}</svg>`);

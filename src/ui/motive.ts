/** Gemalte Deckelbilder für Strecken, zu denen es (noch) kein Foto ui/strecke-<id>.webp gibt. */
import * as K from './kit.ts';
type X = CanvasRenderingContext2D;
const kreis = (x: X, cx: number, cy: number, r: number, f: string, ry = r) => { x.fillStyle = f; x.beginPath(); x.ellipse(cx, cy, r, ry, 0, 0, 7); x.fill(); };
const verlauf = (x: X, w: number, h: number, ...f: string[]) => { const v = x.createLinearGradient(0, 0, 0, h); f.forEach((c, i) => v.addColorStop(i / (f.length - 1), c)); x.fillStyle = v; x.fillRect(0, 0, w, h); };
const flaeche = (x: X, f: string, ...p: [number, number][]) => { x.fillStyle = f; x.beginPath(); p.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a, b)); x.fill(); };
/** Bahn, die vorn breit ins Bild läuft und hinten einen Looping dreht. */
const bahn = (x: X, w: number, h: number, rand: string, mitte = '#2a2f45') => {
  for (const [d, f] of [[0.34, rand], [0.24, mitte]] as const) { x.strokeStyle = f; x.lineWidth = d; x.beginPath(); x.ellipse(w * 0.52, h * 0.5, 0.62, 0.78, 0, 0, 7); x.stroke(); }
  flaeche(x, rand, [w * 0.14, h], [w * 0.47, h * 0.72], [w * 0.6, h * 0.72], [w * 0.8, h]); flaeche(x, mitte, [w * 0.2, h], [w * 0.485, h * 0.72], [w * 0.585, h * 0.72], [w * 0.74, h]);
  for (const u of [0.25, 0.5, 0.75]) flaeche(x, '#fff8e8', [w * (0.2 + 0.54 * u) - 0.05, h], [w * (0.485 + 0.1 * u), h * 0.72], [w * (0.2 + 0.54 * u) + 0.05, h]);
};
const lolli = (x: X, cx: number, cy: number, r: number, a: string, b: string) => {
  x.strokeStyle = '#fff'; x.lineWidth = r * 0.22; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx, cy + r * 3); x.stroke(); kreis(x, cx, cy, r, a);
  x.strokeStyle = b; x.lineWidth = r * 0.24; x.lineCap = 'round'; x.beginPath(); for (let i = 0; i <= 60; i++) { const t = i / 60 * Math.PI * 4.4, q = r * 0.84 * i / 60; x.lineTo(cx + Math.cos(t) * q, cy + Math.sin(t) * q); } x.stroke(); x.lineCap = 'butt';
};
const MOTIVE: Record<string, (x: X, w: number, h: number) => void> = {
  zuckerland(x, w, h) {
    verlauf(x, w, h, '#58c6f2', '#ffc2dd'); for (const [a, b, r] of [[0.16, 0.2, 0.34], [0.22, 0.17, 0.42], [0.3, 0.21, 0.32], [0.76, 0.14, 0.26], [0.82, 0.12, 0.34], [0.89, 0.15, 0.26]]) kreis(x, w * a, h * b, r, '#fff', r * 0.7);
    kreis(x, w * 0.12, h * 1.02, w * 0.32, '#ff7fb2', h * 0.5); kreis(x, w * 0.92, h * 1.05, w * 0.36, '#8ee0b5', h * 0.55); kreis(x, w * 0.5, h * 1.1, w * 0.4, '#ffd25e', h * 0.45);
    lolli(x, w * 0.15, h * 0.42, 0.52, '#ff4f7a', '#fff'); lolli(x, w * 0.88, h * 0.36, 0.44, '#ffb52e', '#fff'); lolli(x, w * 0.74, h * 0.52, 0.28, '#7b5be0', '#fff'); bahn(x, w, h, '#ff5d8f', '#6b3a2a');
  },
  vulkaninsel(x, w, h) {
    verlauf(x, w, h, '#ff9d4d', '#ffd98a', '#33c3cf'); kreis(x, w * 0.5, h * 0.74, w * 0.7, '#1fa3b8', h * 0.14); kreis(x, w * 0.5, h * 1.02, w * 0.62, '#f3d58d', h * 0.32); kreis(x, w * 0.16, h * 1.02, w * 0.3, '#3aa657', h * 0.3);
    for (const [a, b, r] of [[0.66, 0.06, 0.4], [0.75, 0.0, 0.5], [0.83, 0.08, 0.36]]) kreis(x, w * a, h * b, r, '#7d4a55', r * 0.7);
    flaeche(x, '#7a3b34', [w * 0.46, h * 0.8], [w * 0.64, h * 0.2], [w * 0.8, h * 0.2], [w, h * 0.8]); flaeche(x, '#ff5a1f', [w * 0.64, h * 0.2], [w * 0.8, h * 0.2], [w * 0.77, h * 0.38], [w * 0.745, h * 0.3], [w * 0.725, h * 0.62], [w * 0.695, h * 0.32], [w * 0.665, h * 0.4]); kreis(x, w * 0.72, h * 0.2, w * 0.08, '#ffc629', h * 0.035);
    x.strokeStyle = '#8a5a35'; x.lineWidth = 0.16; x.beginPath(); x.moveTo(w * 0.13, h); x.quadraticCurveTo(w * 0.13, h * 0.6, w * 0.18, h * 0.36); x.stroke(); x.strokeStyle = '#1f8a4a'; x.lineWidth = 0.2; x.lineCap = 'round'; for (const [a, b] of [[-0.13, 0.12], [-0.1, -0.08], [0.02, -0.2], [0.12, -0.06], [0.13, 0.14]]) { x.beginPath(); x.moveTo(w * 0.18, h * 0.36); x.quadraticCurveTo(w * (0.18 + a * 0.6), h * (0.3 + b * 0.5 - 0.1), w * (0.18 + a), h * (0.36 + b)); x.stroke(); } x.lineCap = 'butt';
    bahn(x, w, h, '#ffc629');
  },
  weltraum(x, w, h) {
    verlauf(x, w, h, '#1b1450', '#4a2a94', '#c2479a'); for (let i = 0; i < 46; i++) kreis(x, i * 0.618 % 1 * w, i * 0.755 % 1 * h * 0.8, 0.02 + i * 0.37 % 1 * 0.04, '#fff');
    const px = w * 0.8, py = h * 0.32; kreis(x, px, py, 0.62, '#ffb84d'); x.fillStyle = '#ff8f3f'; x.fillRect(px - 0.58, py - 0.06, 1.16, 0.16); x.strokeStyle = '#ffe7b0'; x.lineWidth = 0.13; x.beginPath(); x.ellipse(px, py, 1.12, 0.26, -0.3, 0.15, Math.PI - 0.15); x.stroke();
    kreis(x, w * 0.17, h * 0.3, 0.42, '#46d6c8'); kreis(x, w * 0.15, h * 0.27, 0.11, '#2aa99e'); kreis(x, w * 0.2, h * 0.36, 0.08, '#2aa99e'); for (const [a, b, r] of [[0.07, 0.72, 0.26], [0.93, 0.74, 0.32], [0.32, 0.12, 0.13]]) { kreis(x, w * a, h * b, r, '#8d7bb8', r * 0.8); kreis(x, w * a - r * 0.3, h * b - r * 0.1, r * 0.25, '#6c5a9a'); } bahn(x, w, h, '#36d1ff', '#171338');
  },
};
export const motiv = (id: string, x: X, w: number, h: number): void => { const m = MOTIVE[id]; if (!m) { K.strahlen(x, w, h, w / 2, h * 0.7, K.C.orange, K.C.gelb); bahn(x, w, h, K.C.weiss); return; } x.save(); x.beginPath(); x.rect(0, 0, w, h); x.clip(); m(x, w, h); x.restore(); };

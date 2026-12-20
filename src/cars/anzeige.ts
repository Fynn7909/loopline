import * as THREE from 'three';

/** Kombiinstrumente und Bildschirme. Nur ein Spieler sitzt im Cockpit, deshalb gibt es je Stil genau eine Leinwand (1024 × 320) für alle. */
export type Stil = 'digital' | 'rund' | 'rallye' | 'formel';
interface Werte { kmh: number; dreh: number; gang: string; gas: number; bremse: number }
interface Tafel { tex: THREE.CanvasTexture; mat: THREE.MeshBasicMaterial; zeichne(tempo: number, gas: number, bremse: number): void }
type G = CanvasRenderingContext2D;
const tafeln = new Map<Stil, Tafel>();
const font = (g: G, px: number, w = 600) => { g.font = `${w} ${px}px Inter, "Segoe UI", system-ui, sans-serif`; };

export function anzeige(stil: Stil = 'digital'): Tafel {
  const da = tafeln.get(stil); if (da) return da;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 320; const g = c.getContext('2d', { willReadFrequently: true })!;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  let alt = ''; const t: Tafel = { tex, mat: new THREE.MeshBasicMaterial({ map: tex }), zeichne(tempo, gas, bremse) {
    const kmh = Math.round(tempo * 3.6), dreh = Math.min(1, 0.12 + (tempo % 17) / 17 * 0.7 + gas * 0.16), key = `${kmh}|${Math.round(dreh * 40)}|${gas > 0.5}|${bremse > 0.1}`;
    if (key === alt) return; alt = key; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    MALER[stil](g, { kmh, dreh, gang: kmh < 2 ? 'N' : String(1 + Math.min(6, Math.floor(tempo / 10))), gas, bremse }); tex.needsUpdate = true;
  } };
  t.zeichne(0, 0, 0); tafeln.set(stil, t); return t;
}

const MALER: Record<Stil, (g: G, w: Werte) => void> = {
  digital(g, { kmh, dreh, gang, gas, bremse }) {
    g.fillStyle = '#07090c'; g.fillRect(0, 0, 1024, 320);
    // links (0…640): Drehzahlband, Tempo, Gang
    for (let i = 0; i < 40; i++) { const t = i / 39; g.fillStyle = t <= dreh ? (t > 0.82 ? '#ff3b2e' : '#e9eef4') : '#1d232b'; const h = 26 + 22 * t; g.fillRect(34 + i * 14.4, 74 - h + 20, 9, h); }
    g.fillStyle = '#ffffff'; font(g, 150, 700); g.fillText(String(kmh), 320, 238); g.fillStyle = '#8b96a5'; font(g, 30); g.fillText('km/h', 320, 282);
    g.fillStyle = '#ffffff'; font(g, 88, 700); g.fillText(gang, 96, 226); g.fillStyle = '#8b96a5'; font(g, 24); g.fillText('GANG', 96, 268);
    g.fillStyle = '#1d232b'; g.fillRect(490, 150, 16, 110); g.fillRect(530, 150, 16, 110); g.fillStyle = '#4fd18b'; g.fillRect(490, 260 - 110 * gas, 16, 110 * gas); g.fillStyle = '#ff5a4a'; g.fillRect(530, 260 - 110 * bremse, 16, 110 * bremse);
    // rechts (660…1010): ruhiges Streckenbild
    g.fillStyle = '#0e1319'; g.fillRect(650, 0, 374, 320); g.strokeStyle = '#2b3542'; g.lineWidth = 22; g.lineCap = g.lineJoin = 'round'; const b = new Path2D('M710 230 C700 120 770 70 840 90 S 900 170 950 130 S 985 240 900 250 S 720 300 710 230 Z'); g.stroke(b); g.strokeStyle = '#e9eef4'; g.lineWidth = 5; g.stroke(b); g.fillStyle = '#ff8a1f'; g.beginPath(); g.arc(840, 90, 13, 0, 7); g.fill();
  },
  /** Zwei große Uhren (je 320 breit: Tempo, Drehzahl) und drei kleine ab x = 655, Durchmesser 113, Mitte auf halber Höhe. */
  rund(g, { kmh, dreh, gas }) {
    g.fillStyle = '#0a0a0b'; g.fillRect(0, 0, 1024, 320);
    uhr(g, 160, 160, 160, Math.min(1, kmh / 280), 14, i => String(i * 20), 'km/h', 2); uhr(g, 480, 160, 160, dreh, 8, i => String(i), 'U/min × 1000', 1, 0.8);
    const k = 1024 * 0.12; uhr(g, 711.5, 167.7, 56, 0.55, 4, () => '', 'ÖL'); uhr(g, 711.5 + k, 167.7, 56, 0.45 + gas * 0.12, 4, () => '', '°C'); uhr(g, 711.5 + 2 * k, 167.7, 56, 0.72, 4, () => '', 'TANK');
  },
  /** Links Schaltblitz, Gang groß, Tempo; rechts der Wegzähler des Beifahrers (fester Text). */
  rallye(g, { kmh, dreh, gang, gas, bremse }) {
    g.fillStyle = '#050607'; g.fillRect(0, 0, 1024, 320);
    for (let i = 0; i < 12; i++) { g.fillStyle = (i + 0.5) / 12 < (dreh - 0.3) / 0.62 ? i < 6 ? '#4fd18b' : i < 10 ? '#f0b429' : '#ff3b2e' : '#1a1e22'; g.beginPath(); g.arc(46 + i * 49.8, 42, 17, 0, 7); g.fill(); }
    g.fillStyle = '#f0b429'; font(g, 230, 800); g.fillText(gang, 320, 284); g.fillStyle = '#ffffff'; font(g, 104, 700); g.fillText(String(kmh), 128, 236); g.fillStyle = '#8b96a5'; font(g, 28); g.fillText('km/h', 128, 280);
    g.fillStyle = '#1a1e22'; g.fillRect(452, 112, 150, 26); g.fillRect(452, 192, 150, 26); g.fillStyle = '#4fd18b'; g.fillRect(452, 112, 150 * gas, 26); g.fillStyle = '#ff5a4a'; g.fillRect(452, 192, 150 * bremse, 26); g.fillStyle = '#8b96a5'; font(g, 24); g.fillText('GAS', 527, 168); g.fillText('BREMSE', 527, 248);
    g.fillStyle = '#10160f'; g.fillRect(650, 0, 374, 320); g.fillStyle = '#b9e36a'; font(g, 34, 700); g.fillText('WP 4', 722, 60); g.fillText('REST', 950, 60); font(g, 120, 700); g.fillText('12.80', 838, 200); font(g, 40, 700); g.fillText('R4  >  L2', 838, 280);
  },
  /** Anzeige im Lenkrad: Schaltblitz in drei Farben, Gang in der Mitte, Tempo links, Pedale rechts. Nutzt 0…640. */
  formel(g, { kmh, dreh, gang, gas, bremse }) {
    g.fillStyle = '#040506'; g.fillRect(0, 0, 1024, 320);
    for (let i = 0; i < 15; i++) { g.fillStyle = (i + 0.5) / 15 < (dreh - 0.25) / 0.68 ? i < 5 ? '#4fd18b' : i < 10 ? '#ff3b2e' : '#4a7dff' : '#1a1e22'; g.fillRect(24 + i * 39.8, 18, 32, 36); }
    g.fillStyle = '#ffffff'; font(g, 220, 800); g.fillText(gang, 320, 280); g.strokeStyle = '#2b3542'; g.lineWidth = 4; g.strokeRect(226, 82, 188, 222);
    font(g, 92, 700); g.fillText(String(kmh), 116, 186); g.fillStyle = '#8b96a5'; font(g, 28); g.fillText('km/h', 116, 228);
    g.fillStyle = '#1a1e22'; g.fillRect(470, 96, 44, 200); g.fillRect(546, 96, 44, 200); g.fillStyle = '#4fd18b'; g.fillRect(470, 296 - 200 * gas, 44, 200 * gas); g.fillStyle = '#ff5a4a'; g.fillRect(546, 296 - 200 * bremse, 44, 200 * bremse);
  },
};
/** Rundinstrument: Skala über 270 Grad, roter Zeiger. */
function uhr(g: G, x: number, y: number, r: number, wert: number, teile: number, text: (i: number) => string, name: string, schritt = 1, rotAb = 2): void {
  const w = (t: number) => Math.PI * (0.75 + 1.5 * t); g.save(); g.translate(x, y); g.fillStyle = '#101113'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.lineCap = 'butt';
  for (let i = 0; i <= teile * 2; i++) { const t = i / teile / 2, c = Math.cos(w(t)), s = Math.sin(w(t)), gross = i % 2 === 0; g.strokeStyle = t >= rotAb ? '#ff4030' : '#f1ead9'; g.lineWidth = r * (gross ? 0.035 : 0.018); g.beginPath(); g.moveTo(c * r * 0.93, s * r * 0.93); g.lineTo(c * r * (gross ? 0.80 : 0.86), s * r * (gross ? 0.80 : 0.86)); g.stroke(); }
  g.fillStyle = '#f1ead9'; g.textBaseline = 'middle'; font(g, r * 0.17, 600); for (let i = 0; i <= teile; i += schritt) { const a = w(i / teile); g.fillText(text(i), Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62); }
  g.fillStyle = '#a89f8c'; font(g, r * (r < 80 ? 0.24 : 0.10), 600); g.fillText(name, 0, r * 0.62);
  const a = w(wert); g.strokeStyle = '#ff4a26'; g.lineWidth = r * 0.045; g.lineCap = 'round'; g.beginPath(); g.moveTo(-Math.cos(a) * r * 0.16, -Math.sin(a) * r * 0.16); g.lineTo(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82); g.stroke();
  g.fillStyle = '#2a2b2e'; g.beginPath(); g.arc(0, 0, r * 0.11, 0, 7); g.fill(); g.restore();
}
/** Rechteck (oder Scheibe, wenn `rund`) quer zur Fahrt, zum Fahrer gewandt; u0…u1, v0…v1 ist der Ausschnitt der Leinwand. */
export function schirm(x: number, y: number, z: number, b: number, h: number, u0: number, u1: number, kipp = 0, v0 = 0, v1 = 1, rund = 0): THREE.BufferGeometry {
  const g = rund ? new THREE.CircleGeometry(0.5, 32).scale(b, h, 1) : new THREE.PlaneGeometry(b, h), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + (u1 - u0) * uv.getX(i), v0 + (v1 - v0) * uv.getY(i));
  return g.rotateY(-Math.PI / 2).rotateZ(-kipp).translate(x, y, z);
}

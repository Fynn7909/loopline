import type { CarId } from '../../shared/protocol.ts';
import { h } from './dom.ts';
export const AUTO_NAMEN: Record<CarId, string> = { sport: 'Sportwagen', muscle: 'Muscle-Car', rallye: 'Rallye-Auto', formel: 'Formel-Rennwagen' };
/*
 * Kleine Autobilder in jeder Lackfarbe. Je Auto liegt ein Streifen mit vier Aufnahmen bereit (public/ui/auto-*.webp):
 * Lack weiß und schwarz, beides mit dunklen und mit hellen Streifen. Dazwischen wird je Bildpunkt gemischt.
 */
const B = 480, H = 224, lager = new Map<CarId, Promise<ImageData>>();
function streifen(id: CarId): Promise<ImageData> {
  let p = lager.get(id);
  if (!p) {
    p = new Promise((ok, fehler) => { const i = new Image(); i.onload = () => { const c = h('canvas'); c.width = B; c.height = H * 4; const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(i, 0, 0); ok(x.getImageData(0, 0, B, H * 4)); }; i.onerror = fehler; i.src = `${import.meta.env.BASE_URL}ui/auto-${id}.webp`; });
    p.catch(() => lager.delete(id)); lager.set(id, p);
  }
  return p;
}
const linear = (x: number) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
export function autoBild(): { el: HTMLCanvasElement; zeige(id: CarId, farbe: string): void } {
  const el = h('canvas', 'autobild'); el.width = B; el.height = H; el.setAttribute('aria-hidden', 'true'); let jetzt = '', n = 0;
  return { el, zeige(id, farbe) {
    if (jetzt === id + farbe) return; jetzt = id + farbe; const k = ++n;
    void streifen(id).then(s => {
      if (k !== n) return;
      const f = [1, 3, 5].map(i => parseInt(farbe.slice(i, i + 2), 16) / 255), hell = 0.2126 * linear(f[0]) + 0.7152 * linear(f[1]) + 0.0722 * linear(f[2]);
      const weiss = hell > 0.42 ? 0 : B * H * 8, schwarz = weiss + B * H * 4, d = s.data, o = new ImageData(B, H), z = o.data;
      for (let i = 0; i < z.length; i += 4) { for (let c = 0; c < 3; c++) { const a = d[schwarz + i + c]; z[i + c] = a + (d[weiss + i + c] - a) * f[c]; } z[i + 3] = d[weiss + i + 3]; }
      el.getContext('2d')!.putImageData(o, 0, 0);
    }, () => { jetzt = ''; });
  } };
}

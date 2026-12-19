"""Texturen für den Küstenring. Aufruf: python3 tools/blender/env/kueste_texturen.py   (numpy + Pillow, keine Downloads)
Alles ist kachelbar, weil die Muster im Frequenzraum entstehen. Ausgabe: public/textures/env/kueste/<größe>/*.webp"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ZIEL = os.path.join(os.path.dirname(__file__), '../../../public/textures/env/kueste')
INTER = os.path.expanduser('~/.local/share/fonts/Inter-VariableFont_opsz,wght.ttf')
N = 1024


def rausch(seed, lo, hi, steil=1.0, ax=1.0, ay=1.0, n=N):
    """Kachelbares Rauschen: Wellenzahlen lo…hi, Abfall `steil`; ax/ay strecken die Struktur."""
    r = np.random.default_rng(seed); f = np.fft.fft2(r.standard_normal((n, n)))
    k = np.fft.fftfreq(n) * n; kx, ky = np.meshgrid(k * ax, k * ay); q = np.hypot(kx, ky); q[0, 0] = 1e9
    g = q ** -steil * (1 / (1 + (lo / q) ** 8)) * (1 / (1 + (q / hi) ** 8)); o = np.fft.ifft2(f * g).real
    return (o - o.mean()) / o.std()


def eins(a, p=0.5):
    lo, hi = np.percentile(a, p), np.percentile(a, 100 - p); return np.clip((a - lo) / (hi - lo), 0, 1)


def weich(a, s):
    k = np.fft.fftfreq(a.shape[0]); kx, ky = np.meshgrid(k, k); return np.fft.ifft2(np.fft.fft2(a) * np.exp(-2 * (np.pi * s) ** 2 * (kx ** 2 + ky ** 2))).real


def zellen(seed, anzahl, n=N, nr=False):
    """Abstand zum nächsten und zweitnächsten Punkt, kachelbar; für Steine und Kies."""
    r = np.random.default_rng(seed); g = int(round(anzahl ** 0.5)); c = n / g; px = (np.arange(g)[None, :] + r.random((g, g))) * c; py = (np.arange(g)[:, None] + r.random((g, g))) * c; w = r.random((g, g))
    y, x = np.mgrid[0:n, 0:n]; gx, gy = (x // c).astype(int), (y // c).astype(int); a = np.full((n, n), 1e9); b = a.copy(); t = np.zeros((n, n))
    for dy in range(-2, 3):
        for dx in range(-2, 3):
            i, j = (gx + dx) % g, (gy + dy) % g; X = px[j, i] + ((gx + dx) // g) * n; Y = py[j, i] + ((gy + dy) // g) * n; d = np.hypot(X - x, Y - y); m = d < a
            b = np.where(m, a, np.minimum(b, d)); t = np.where(m, w[j, i], t); a = np.where(m, d, a)
    return a / c, b / c, t


def normal(h, kraft):
    """RG einer Normalenkarte (+Y nach oben im Bild) aus einer Höhe."""
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * kraft; dy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * kraft; l = np.sqrt(dx * dx + dy * dy + 1)
    return -dx / l * 0.5 + 0.5, -dy / l * 0.5 + 0.5


def speichern(name, kan, groessen=(512, 1024), q=90):
    a = np.stack([np.clip(k, 0, 1) for k in kan], -1); im = Image.fromarray((a * 255 + 0.5).astype(np.uint8), 'RGBA' if len(kan) == 4 else 'RGB')
    for g in groessen:
        os.makedirs(f'{ZIEL}/{g}', exist_ok=True); (im if im.width == g else Image.merge(im.mode, [c.resize((g, g * im.height // im.width), Image.LANCZOS) for c in im.split()])).save(f'{ZIEL}/{g}/{name}.webp', quality=q, method=6, exact=True)


def misch(a, b, t): return a[None] * (1 - t[..., None]) + b[None] * t[..., None] if False else np.array(a) * (1 - t[..., None]) + np.array(b) * t[..., None]


def asphalt():
    d1, d2, t = zellen(3, 130 * 130); stein = np.clip((d2 - d1) * 2.4, 0, 1) ** 0.7 * (0.55 + 0.45 * t); h = weich(stein, 0.7) + rausch(4, 8, 60, 0.8) * 0.06
    nx, ny = normal(h, 1.6); hell = eins(0.45 + (t - 0.5) * 0.9 * (stein > 0.35) + rausch(5, 2, 30, 1) * 0.1 - (stein < 0.2) * 0.35, 0.2)
    speichern('asphalt', [nx, ny, hell])


def gras():
    r = np.random.default_rng(8); im = Image.new('RGB', (N, N), (38, 46, 20)); z = ImageDraw.Draw(im)
    fleck = eins(rausch(9, 2, 14, 1.2)); hoehe = Image.new('L', (N, N), 0); zh = ImageDraw.Draw(hoehe)
    for i in range(52000):
        x, y = r.random(2) * N; f = fleck[int(y), int(x)]; w = r.normal(0, 1) * 1.6 + f * 3; l = 9 + r.random() * 20; k = i / 52000; v = 0.45 + 0.55 * k + r.normal(0, 0.08)
        trocken = np.clip(f * 1.1 - 0.35 + r.normal(0, 0.28), 0, 1); c = (np.array([88, 112, 40]) * (1 - trocken) + np.array([172, 150, 84]) * trocken) * v
        dx, dy = np.cos(w) * l, np.sin(w) * l; col = tuple(int(max(0, min(255, q))) for q in c)
        for ox in (-N, 0, N):
            for oy in (-N, 0, N):
                if -40 < x + ox < N + 40 and -40 < y + oy < N + 40:
                    z.line([x + ox, y + oy, x + ox + dx, y + oy + dy], fill=col, width=2); zh.line([x + ox, y + oy, x + ox + dx, y + oy + dy], fill=int(60 + 190 * k), width=2)
    a = np.asarray(im.filter(ImageFilter.GaussianBlur(0.6))).astype(float) / 255; h = np.asarray(hoehe.filter(ImageFilter.GaussianBlur(1))).astype(float) / 255
    speichern('gras_col', [a[..., 0], a[..., 1], a[..., 2]], q=84); nx, ny = normal(h, 2.2); speichern('gras_nrm', [nx, ny, h], q=84)


def fels():
    """Geschichteter Fels: waagerechte Bänke, senkrechte Risse, raue Bruchflächen."""
    y = np.arange(N)[:, None] / N * np.ones((1, N)); versatz = rausch(20, 1, 6, 1.4) * 0.012 + rausch(21, 6, 40, 1.2) * 0.003; r = np.random.default_rng(22)
    kanten = np.sort(r.random(17)); bank = np.zeros((N, N)); fuge = np.ones((N, N)); yy = (y + versatz) % 1
    for i, k in enumerate(kanten):
        n = kanten[(i + 1) % 17]; d = (yy - k) % 1; b = (n - k) % 1; m = d < b; bank[m] = r.random(); rand = np.minimum(d, b - d); fuge = np.where(m, np.clip(rand / 0.006, 0, 1), fuge)
    d1, d2, t = zellen(23, 15 * 15); risse = np.clip((d2 - d1) * 9, 0, 1); grob = eins(rausch(24, 3, 200, 1.35, 1, 0.55)); fein = eins(rausch(25, 30, 400, 0.9, 0.5, 1.6))
    h = 0.42 * bank + 0.16 * t + 0.42 * grob + 0.12 * fein; h *= 0.55 + 0.45 * fuge; h *= 0.7 + 0.3 * risse; h = eins(h, 0.1); nx, ny = normal(weich(h, 0.8), 7)
    speichern('fels', [nx, ny, h])


def kies():
    d1, d2, t = zellen(31, 46 * 46); k = np.clip((d2 - d1) * 1.7, 0, 1); h = np.sqrt(k) * (0.6 + 0.4 * t); nx, ny = normal(weich(h, 1.2), 5.5)
    speichern('kies', [nx, ny, eins(h * (0.55 + 0.9 * t) + rausch(33, 60, 400, 0.6) * 0.03)])


def sand():
    y, x = np.mgrid[0:N, 0:N] / N; v = rausch(41, 1, 8, 1.5); w = 0.5 + 0.5 * np.sin(2 * np.pi * (y * 26 + x * 3 + v * 0.75)); h = w ** 1.6 * eins(rausch(42, 1, 5, 1)) * 0.5 + rausch(43, 60, 500, 0.3) * 0.05; nx, ny = normal(weich(h, 1.5), 8); speichern('sand', [nx, ny, eins(h)])


def wasser():
    """Zwei Wellenmuster: RG kurze Windwellen, BA lange Dünung (beides Steigungen)."""
    def spitz(a): return 1 - np.abs(a) ** 0.8
    h1 = spitz(rausch(51, 5, 90, 1.9, 1, 0.62)) * 0.8 + rausch(52, 30, 260, 1.5) * 0.25; h2 = rausch(53, 2, 22, 2.2, 1, 0.5)
    a, b = normal(weich(h1, 1.2), 7); c, d = normal(weich(h2, 2), 11); speichern('wasser', [a, b, c, d], q=92)


def rauschen():
    """Vier Muster zum Mischen: R grob, G mittel, B Wolkenfasern, A Gischt."""
    d1, d2, t = zellen(64, 15 * 15); sch = 1 - np.clip((d2 - d1) * 2.6, 0, 1); d1, d2, t = zellen(65, 40 * 40); sch = np.maximum(sch, (1 - np.clip((d2 - d1) * 2.4, 0, 1)) * 0.75)
    speichern('rauschen', [eins(rausch(61, 1, 200, 1.7)), eins(rausch(62, 5, 400, 1.5)), eins(rausch(63, 2, 300, 1.45, 0.4, 1.5)), 0.2 + 0.8 * np.clip(sch * (0.55 + 0.6 * eins(rausch(66, 2, 40, 1.2))), 0, 1)], groessen=(512, 1024), q=88)


def beton():
    h = rausch(71, 3, 500, 1.1) * 0.5; r = np.random.default_rng(72); lo = np.zeros((N, N)); d1, _, t = zellen(73, 34 * 34); lo = np.clip((0.16 * t - d1) * 12, 0, 1); nx, ny = normal(weich(h * 0.25 - lo, 0.8), 1.8)
    streif = eins(rausch(74, 2, 120, 1.2, 1, 0.12)); speichern('beton', [nx, ny, eins(eins(rausch(75, 1, 120, 1.3)) * 0.6 + streif * 0.6 - lo * 0.5)])


def nadeln():
    """Büschel von Kiefernnadeln als Karte mit Deckung."""
    n = 1024; r = np.random.default_rng(81); im = Image.new('RGBA', (n, n), (70, 84, 38, 0)); z = ImageDraw.Draw(im)
    for lage in range(3):
        for _ in range(58):
            a = r.random() * 6.283; d = r.random() ** 0.6 * n * 0.33; cx, cy = n / 2 + np.cos(a) * d, n / 2 + np.sin(a) * d * 0.9; hell = 0.42 + 0.2 * lage + 0.28 * (1 - cy / n) + r.normal(0, 0.06)
            z.line([cx, cy, cx - np.cos(a) * 40, cy - np.sin(a) * 40], fill=(74, 56, 38, 255), width=5)
            for _ in range(46):
                w = r.random() * 6.283; l = 46 + r.random() * 62; v = hell + r.normal(0, 0.08); c = np.array([104, 126, 58]) * v + np.array([18, 14, 0]) * r.random(); e = (cx + np.cos(w) * l, cy + np.sin(w) * l)
                z.line([cx, cy, *e], fill=(*[int(np.clip(q, 0, 255)) for q in c], 255), width=4 if lage < 2 else 3)
    karte('nadeln', im)


def karte(name, im, groessen=(512, 1024)):
    """Farbe unter den durchsichtigen Rand ziehen, damit kein dunkler Saum entsteht."""
    a = np.asarray(im).astype(float) / 255; m = a[..., 3:] > 0.5; rgb = a[..., :3] * m; g = m.astype(float)
    for s in (2, 6, 20, 60):
        w = np.stack([weich(rgb[..., i], s) for i in range(3)], -1); q = weich(g[..., 0], s)[..., None]; f = np.where(q > 1e-3, w / np.maximum(q, 1e-3), 0); neu = (g < 0.5) & (q > 1e-2); rgb = np.where(neu, f, rgb); g = np.where(neu, 1, g)
    speichern(name, [rgb[..., 0], rgb[..., 1], rgb[..., 2], a[..., 3]], groessen=groessen, q=88)


def laub():
    """Vier Felder: Macchia-Busch, Grasbüschel grün, Dünengras, Ginsterblüten."""
    n = 1024; h = n // 2; r = np.random.default_rng(91); im = Image.new('RGBA', (n, n), (80, 90, 40, 0))
    for nr, (ox, oy) in enumerate([(0, 0), (h, 0), (0, h), (h, h)]):
        t = Image.new('RGBA', (h, h), (80, 90, 40, 0)); z = ImageDraw.Draw(t)
        if nr in (0, 3):
            for i in range(1500):
                a = r.random() * 6.283; d = r.random() ** 0.55 * h * 0.42; x, y = h / 2 + np.cos(a) * d, h * 0.54 + np.sin(a) * d * 0.95; k = i / 1500; v = 0.4 + 0.6 * k * (1.15 - y / h * 0.6) + r.normal(0, 0.07); l = 7 + r.random() * 8; w = r.random() * 6.283
                c = np.array([96, 112, 54]) * v
                if nr == 3 and r.random() < 0.3 and k > 0.4: c = np.array([226, 178, 40]) * (0.7 + 0.3 * k)
                p = [(x + np.cos(w) * l, y + np.sin(w) * l), (x + np.cos(w + 1.57) * l * 0.42, y + np.sin(w + 1.57) * l * 0.42), (x - np.cos(w) * l, y - np.sin(w) * l), (x - np.cos(w + 1.57) * l * 0.42, y - np.sin(w + 1.57) * l * 0.42)]; z.polygon(p, fill=(*[int(np.clip(q, 0, 255)) for q in c], 255))
        else:
            for i in range(120 if nr == 1 else 95):
                x = h / 2 + r.normal(0, 0.13) * h; nei = (x - h / 2) / h * 1.5 + r.normal(0, 0.22); l = h * (0.45 + r.random() * 0.48); f = np.array([112, 132, 50]) if nr == 1 else np.array([186, 168, 104]); f = f * (0.55 + 0.5 * i / 100) + r.normal(0, 6, 3)
                p = [(x + nei * l * s ** 1.8, h - l * s) for s in np.linspace(0, 1, 9)]; b = 4.5 if nr == 1 else 3.4; li = [(q[0] - b * (1 - s), q[1]) for q, s in zip(p, np.linspace(0, 1, 9))]; re = [(q[0] + b * (1 - s), q[1]) for q, s in zip(p, np.linspace(0, 1, 9))]
                z.polygon(li + re[::-1], fill=(*[int(np.clip(q, 0, 255)) for q in f], 255))
        im.paste(t, (ox, oy))
    karte('laub', im)


# ---------- Schilder und Banden ----------
def schrift(g, stark=800):
    f = ImageFont.truetype(INTER, g); f.set_variation_by_axes([min(32, max(14, g)), stark]); return f


def tafeln():
    """Atlas 2048 × 2048: 12 Banden zu 1024 × 128, darunter große Schilder. Alle Namen sind erfunden."""
    im = Image.new('RGB', (2048, 2048), (240, 238, 232)); z = ImageDraw.Draw(im)
    def text(x, y, w, h, s, farbe, stark=800, g=None, sperr=0):
        g = g or int(h * 0.62)
        while True:
            f = schrift(g, stark); b = sum(z.textlength(c, font=f) + sperr for c in s) - sperr
            if b <= w * 0.9 or g < 10: break
            g -= 2
        a, d = f.getmetrics(); X = x + (w - b) / 2; c = z.textbbox((0, 0), 'H', font=f); Y = y + (h - (c[3] - c[1])) / 2 - c[1]
        if sperr:
            for q in s: z.text((X, Y), q, font=f, fill=farbe); X += z.textlength(q, font=f) + sperr
        else: z.text((X, Y), s, font=f, fill=farbe)
    def ring(x, y, r, farbe, b): z.ellipse([x - r, y - r, x + r, y + r], outline=farbe, width=b)
    weiss, nacht, rot, teal, gelb, creme = (246, 244, 238), (18, 32, 46), (206, 52, 34), (10, 104, 112), (244, 184, 44), (236, 224, 200)
    banden = [('Loopline', nacht, weiss), ('Möwenfels Limonade', gelb, nacht), ('Nordstern Reifen', rot, weiss), ('Brandung & Söhne', teal, weiss), ('Loopline Küstenring', weiss, nacht), ('Klippenbräu alkoholfrei', creme, rot),
              ('Salzwind Segel', (28, 70, 130), weiss), ('Funkelstrom', (24, 24, 28), gelb), ('Pinienhof Hotel', (44, 84, 52), creme), ('Kolbenkraft Öle', (226, 108, 28), nacht), ('Lotse Uhren', nacht, gelb), ('Loopline', rot, weiss)]
    for i, (s, g, f) in enumerate(banden):
        x, y = (i % 2) * 1024, (i // 2) * 128; z.rectangle([x, y, x + 1023, y + 127], fill=g); r = np.random.default_rng(i)
        if s.startswith('Loopline'):
            b = z.textlength(s, font=schrift(80, 850)); text(x + 60, y, 964, 128, s, f, 850, 80); X = x + 60 + (964 - b) / 2 - 62; ring(X, y + 64, 32, f, 11); z.line([X - 52, y + 94, X + 52, y + 94], fill=f, width=11)
        else:
            text(x + 70, y, 954, 128, s, f, 750, 72); z.polygon([(x, y), (x + 76, y), (x + 40, y + 128), (x, y + 128)], fill=f if i % 3 else creme)
    Y = 768
    # Startbrücke (2048 × 256)
    z.rectangle([0, Y, 2047, Y + 255], fill=nacht); z.rectangle([0, Y + 236, 2047, Y + 255], fill=rot); text(260, Y, 1528, 236, 'LOOPLINE  KÜSTENRING', weiss, 880, 138)
    for k in (0, 1):
        for a in range(8):
            for b in range(8):
                if (a + b) % 2 == 0: z.rectangle([(0 if k == 0 else 1816) + a * 29, Y + b * 29.5, (0 if k == 0 else 1816) + a * 29 + 28, Y + b * 29.5 + 28.5], fill=weiss)
    Y += 256  # 1024
    # Boxentafeln 1…12, je 256 × 128
    for i in range(12):
        x, y = (i % 8) * 256, Y + (i // 8) * 128; z.rectangle([x, y, x + 255, y + 127], fill=weiss if i % 2 else (222, 220, 212)); z.rectangle([x, y + 112, x + 255, y + 127], fill=[rot, teal, gelb, nacht][i % 4]); text(x, y, 256, 112, f'BOX {i + 1}', nacht, 800, 62)
    # Pfeiltafel 256 × 256 (Feld x 1024…1280, y 1152) und Bremsschilder
    z.rectangle([1024, Y + 128, 1535, Y + 255], fill=rot)
    for k in range(5): q = 1040 + k * 100; z.polygon([(q, Y + 138), (q + 40, Y + 138), (q + 84, Y + 192), (q + 40, Y + 246), (q, Y + 246), (q + 44, Y + 192)], fill=weiss)
    for k, s in enumerate(['100', '50', '200', 'KM']): x = 1536 + k * 128; z.rectangle([x, Y + 128, x + 127, Y + 255], fill=weiss); z.rectangle([x, Y + 128, x + 127, Y + 140], fill=rot); text(x, Y + 136, 128, 120, s, nacht, 850, 60)
    Y += 256  # 1280
    # Anzeigetafel 1024 × 512
    z.rectangle([0, Y, 1023, Y + 511], fill=(10, 13, 18)); text(0, Y + 10, 1024, 90, 'KÜSTENRING  ·  2520 m', gelb, 700, 46)
    for k, (a, b, c) in enumerate([('1', 'MÖWE', '43.218'), ('2', 'LOTSE', '+0.164'), ('3', 'PINIE', '+0.391'), ('4', 'FUNKEL', '+0.877')]):
        y = Y + 110 + k * 94; z.rectangle([40, y, 984, y + 80], fill=(24, 30, 40)); z.rectangle([40, y, 120, y + 80], fill=[rot, teal, gelb, (90, 100, 112)][k]); text(40, y, 80, 80, a, weiss, 850, 48); z.text((150, y + 12), b, font=schrift(46, 700), fill=weiss); z.text((740, y + 12), c, font=schrift(46, 600), fill=(150, 226, 170))
    # Fahnen 4 × 256 × 512
    for k, (g, f) in enumerate([(rot, weiss), (nacht, gelb), (teal, creme), (gelb, nacht)]):
        x = 1024 + k * 256; z.rectangle([x, Y, x + 255, Y + 511], fill=g); ring(x + 128, Y + 110, 58, f, 18); z.line([x + 30, Y + 166, x + 226, Y + 166], fill=f, width=18); t = Image.new('RGBA', (300, 90), (0, 0, 0, 0)); ImageDraw.Draw(t).text((0, 0), 'Loopline', font=schrift(66, 850), fill=f); t = t.rotate(90, expand=True); im.paste(t, (x + 84, Y + 200), t)
    Y += 512  # 1792
    # Zielflagge, Fenster des Turms, Segelzeichen
    for a in range(8):
        for b in range(8): z.rectangle([a * 32, Y + b * 32, a * 32 + 31, Y + b * 32 + 31], fill=(20, 20, 22) if (a + b) % 2 else weiss)
    z.rectangle([256, Y, 1279, Y + 255], fill=(226, 108, 28)); text(256, Y, 1024, 256, 'Willkommen am Meer', weiss, 850, 92)
    z.rectangle([1280, Y, 2047, Y + 255], fill=teal); text(1280, Y, 768, 256, 'Fahrerlager', weiss, 800, 96)
    for g in (1024, 2048): os.makedirs(f'{ZIEL}/{g}', exist_ok=True); im.resize((g, g), Image.LANCZOS).save(f'{ZIEL}/{g}/tafeln.webp', quality=88, method=6)


if __name__ == '__main__':
    import sys
    for f in sys.argv[1:] or ['asphalt', 'gras', 'fels', 'kies', 'sand', 'wasser', 'rauschen', 'beton', 'nadeln', 'laub', 'tafeln']: globals()[f](); print(f)

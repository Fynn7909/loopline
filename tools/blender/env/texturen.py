"""Erzeugt alle Texturen für die Innenräume. Nur numpy und Pillow, keine Downloads.
Aufruf: python3 tools/blender/env/texturen.py [name …]   (ohne Namen: alle)
Ergebnis: public/textures/env/{2048,1024,512}/<name>.webp
"""
import math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT = os.path.join(os.path.dirname(__file__), '../../../public/textures/env')
ONLY = sys.argv[1:]

def save(name, a, top=2048, q=86):
    if isinstance(a, np.ndarray):
        a = Image.fromarray(np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8))
    a = a.convert('RGB')
    for s in (2048, 1024, 512):
        k = min(1, s / 2048 if top == 2048 else min(1, s * 2 / 2048) * 1.0)
        if top == 2048: w, h = int(a.width * s / 2048), int(a.height * s / 2048)
        else:
            f = min(1.0, s / 1024); w, h = int(a.width * f), int(a.height * f)
        d = os.path.join(OUT, str(s)); os.makedirs(d, exist_ok=True)
        (a if (w, h) == a.size else a.resize((w, h), Image.LANCZOS)).save(os.path.join(d, name + '.webp'), quality=q, method=5)
    print(name, a.size)

def noise(h, w, fy, fx, seed, low=0.0):
    """Kachelbares Rauschen: fy/fx = Grenzfrequenz in Schwingungen je Bild."""
    r = np.random.default_rng(seed).standard_normal((h, w)).astype(np.float32)
    ky = np.fft.fftfreq(h, 1 / h)[:, None]; kx = np.fft.rfftfreq(w, 1 / w)[None, :]
    k = (ky / fy) ** 2 + (kx / fx) ** 2
    f = np.exp(-k)
    if low: f = f - np.exp(-k / low ** 2)
    n = np.fft.irfft2(np.fft.rfft2(r) * f, s=(h, w)).astype(np.float32)
    return (n - n.mean()) / (n.std() + 1e-9)

def blur(a, sy, sx=None):
    sx = sy if sx is None else sx
    h, w = a.shape[:2]
    ky = np.fft.fftfreq(h)[:, None]; kx = np.fft.rfftfreq(w)[None, :]
    g = np.exp(-2 * np.pi ** 2 * ((ky * sy) ** 2 + (kx * sx) ** 2))
    if a.ndim == 2: return np.fft.irfft2(np.fft.rfft2(a) * g, s=(h, w)).astype(np.float32)
    return np.stack([blur(a[..., i], sy, sx) for i in range(a.shape[2])], -1)

def normal(hgt, strength):
    dx = (np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)) * strength; dy = (np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)) * strength
    n = np.stack([-dx, dy, np.ones_like(hgt)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return n * 0.5 + 0.5

def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t): return a + (b - a) * (t[..., None] if isinstance(t, np.ndarray) and t.ndim == 2 else t)
def rgb(h): return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32) / 255
def want(*n): return not ONLY or any(x in ONLY for x in n)

# ---------------------------------------------------------------- Holz: 4 Bretter übereinander, 64 × 32 Einheiten
def holz():
    S = 2048; R = S // 4; col = np.zeros((S, S, 3), np.float32); hgt = np.zeros((S, S), np.float32); rau = np.zeros((S, S), np.float32)
    cfg = [(0.15, 5.5, 2.2, 1), (2.6, 3.2, 1.0, 2), (-0.35, 4.6, 2.8, 3), (-3.4, 2.6, 0.8, 4)]
    for r, (c, k, wob, seed) in enumerate(cfg):
        y = np.linspace(-1, 1, R, dtype=np.float32)[:, None]
        xw = noise(1, S, 1, 2.2, seed)[0][None, :]; xd = noise(1, S, 1, 5, seed + 20)[0][None, :]
        warp = noise(R, S, 2.0, 3, seed + 40) * 0.05 + noise(R, S, 7, 10, seed + 60) * 0.012
        yy = y - c - xd * 0.06
        H = k * yy ** 2 + wob * (xw * 0.35 + 0.5) + warp * k
        knot = np.zeros((R, S), np.float32)
        if seed in (1, 3):
            kx, ky = (620, 0.42) if seed == 1 else (1500, -0.5)
            xx = (np.arange(S)[None, :] - kx) / 512.0; d = np.sqrt((xx * 1.0) ** 2 + ((y - ky) * 1.1) ** 2)
            H = H + 1.5 * np.exp(-(d / 0.23) ** 2); knot = np.exp(-(d / 0.055) ** 4)
        f = (H * 3.1) % 1.0
        ring = ss(0.25, 0.9, f) * (1 - ss(0.93, 1.0, f))
        fib = noise(R, S, 190, 9, seed + 80); fib2 = noise(R, S, 400, 26, seed + 90); big = noise(R, S, 3, 3, seed + 100)
        pore = ss(1.5, 2.6, noise(R, S, 300, 34, seed + 110)) * (0.35 + 0.65 * ring)
        t = np.clip(0.30 + ring * 0.38 + fib * 0.075 + fib2 * 0.05 + big * 0.06, 0, 1)
        a = mix(rgb('eed3a8'), rgb('b88654'), t); a = mix(a, rgb('6d4526'), pore * 0.45); a = mix(a, rgb('5a3519'), knot * 0.8)
        col[r * R:(r + 1) * R] = a
        hgt[r * R:(r + 1) * R] = -ring * 0.35 - pore * 1.0 + fib * 0.10 + fib2 * 0.08 - knot * 0.6
        rau[r * R:(r + 1) * R] = np.clip(0.47 + ring * 0.10 + pore * 0.28 + fib2 * 0.03 + big * 0.035, 0, 1)
    save('holz_col', col, q=88); save('holz_nrm', normal(hgt, 1.1), q=88); save('holz_rau', np.repeat(rau[..., None], 3, -1), q=80)

# ---------------------------------------------------------------- Fahrbahn: 14 Einheiten quer (x), zwei Schienenteile längs (y)
LANES = [2.5, 5.5, 8.5, 11.5]
def strasse():
    S = 2048; x = (np.arange(S, dtype=np.float32)[None, :] + 0.5) / S * 14; y = (np.arange(S, dtype=np.float32)[:, None] + 0.5) / S * 2
    sec = np.floor(y); fy = y - sec; ln = 18.0
    dj = np.minimum(fy, 1 - fy) * ln                             # Abstand zur Stoßfuge in Einheiten
    grain = noise(S, S, 700, 700, 1); mid = noise(S, S, 60, 60, 2); big = noise(S, S, 5, 5, 3)
    base = mix(rgb('36393f'), rgb('3b3c41'), np.broadcast_to(sec % 2, (S, S)).astype(np.float32))
    a = base * (1 + 0.055 * grain + 0.035 * mid + 0.05 * big)[..., None]
    dl = np.min(np.stack([np.abs(x - l) for l in LANES]), 0)
    rub = np.exp(-((dl - 0.82) / 0.34) ** 2)                     # Reifenspuren beidseits des Schlitzes
    rubn = np.clip(0.55 + 0.35 * noise(S, S, 3, 18, 4) + 0.15 * noise(S, S, 12, 90, 5), 0, 1)
    a = mix(a, rgb('1d1e21'), rub * rubn * 0.62)
    scr = ss(2.1, 3.2, noise(S, S, 9, 620, 6)) * np.clip(0.5 + 0.6 * noise(S, S, 4, 8, 7), 0, 1)
    a = mix(a, rgb('74777d'), scr * 0.35)
    dust = np.clip(ss(5.2, 7.0, np.abs(x - 7)) * (0.5 + 0.3 * big), 0, 1); a = mix(a, rgb('6f675c'), dust * 0.16)
    seam = 1 - ss(0.05, 0.11, dj + 0.012 * noise(S, S, 200, 200, 8)); edge = np.exp(-((dj - 0.2) / 0.10) ** 2)
    a = mix(a, rgb('6b6e74'), edge * (0.25 + 0.15 * np.clip(mid, -1, 1))); a = mix(a, rgb('08080a'), seam * 0.95)
    # kleine Auswerfermarken im Kunststoff
    h = grain * 0.10 + mid * 0.06 - scr * 0.18
    pin = np.zeros((S, S), np.float32)
    for sx in (1.0, 4.0, 7.0, 10.0, 13.0):
        for s0 in (0, 1):
            for o in (0.045, 0.955):
                d = np.sqrt((x - sx) ** 2 + (((y - s0) - o) * ln) ** 2); pin += np.exp(-((d - 0.2) / 0.035) ** 2)
    a = mix(a, rgb('202125'), np.clip(pin, 0, 1) * 0.6)
    h += -seam * 3.0 - pin * 0.8 + np.exp(-((dj - 0.14) / 0.05) ** 2) * 0.8
    rau = np.clip(0.58 + 0.05 * grain + 0.04 * mid - rub * rubn * 0.14 + scr * 0.12 + dust * 0.12 + seam * 0.3, 0, 1)
    save('strasse_col', a, q=86); save('strasse_nrm', normal(h, 0.9), q=86); save('strasse_rau', np.repeat(rau[..., None], 3, -1), q=78)
    # Looping: kräftiges Orange mit hellen Winkeln, Fahrtrichtung = nach unten im Bild (+y)
    v = fy * 18; o = np.broadcast_to(rgb('f0641c'), (S, S, 3)) * (1 + 0.02 * grain + 0.03 * big)[..., None]
    ch = np.zeros((S, S), np.float32)
    for c in (1.0, 4.0, 7.0, 10.0, 13.0):
        dx = np.abs(x - c); w = 0.62
        p = (v + dx * 0.9) % 4.5; m = ss(0.0, 0.05, p - 1.0) * (1 - ss(0.0, 0.05, p - 2.0)) * (1 - ss(w, w + 0.04, dx)); ch = np.maximum(ch, m)
    o = mix(o, rgb('fff1d2'), ch * 0.96)
    lane = 1 - ss(1.02, 1.06, dl); o2 = mix(rgb('32353d'), rgb('3a3d45'), np.clip(0.5 + mid * 0.2, 0, 1)) * (1 + 0.05 * grain)[..., None]; o2 = mix(o2, rgb('191a1d'), rub * rubn * 0.5)
    o = mix(o, o2, np.broadcast_to(lane, (S, S)).astype(np.float32))
    o = mix(o, o * 0.75, rub * rubn * 0.25); o = mix(o, rgb('1a0d06'), seam * 0.9); o = mix(o, rgb('ffb27a'), edge * 0.35)
    save('looping_col', o, q=88)

# ---------------------------------------------------------------- Feine Strukturen
def korn():
    S = 512; h = noise(S, S, 110, 110, 1) * 0.5 + noise(S, S, 35, 35, 2) * 0.5
    save('korn_nrm', normal(h, 0.35), top=1024, q=88)

def stoff():
    S = 1024; n = 64
    x = np.arange(S)[None, :] / S * n; y = np.arange(S)[:, None] / S * n
    u = np.sin(np.pi * x) ** 2; v = np.sin(np.pi * y) ** 2; over = ((np.floor(x) + np.floor(y)) % 2)
    h = np.where(over > 0, np.sqrt(u) * (0.65 + 0.35 * v), np.sqrt(v) * (0.65 + 0.35 * u)).astype(np.float32)
    f = noise(S, S, 260, 260, 1); h = h + 0.09 * f + 0.10 * noise(S, S, 20, 20, 2)
    save('stoff_nrm', normal(h, 2.0), top=1024, q=86)
    g = np.clip(0.80 + 0.20 * (h - h.mean()) / h.std() * 0.5 + 0.03 * noise(S, S, 8, 8, 3), 0, 1); save('stoff_col', np.repeat(g[..., None], 3, -1), top=1024, q=80)

def flor():
    """Teppichgarn: R = Höhe je Faden, G = Farbstreuung, B = Abstand zur Fadenmitte. 10 × 10 Einheiten."""
    S = 1024; N = 62; rng = np.random.default_rng(5); cx = (np.arange(N)[None, :] + 0.5 + rng.uniform(-.38, .38, (N, N))); cy = (np.arange(N)[:, None] + 0.5 + rng.uniform(-.38, .38, (N, N)))
    ht = rng.uniform(0.45, 1, (N, N)).astype(np.float32); tn = rng.uniform(0, 1, (N, N)).astype(np.float32)
    px = (np.arange(S) + .5) / S * N; X, Y = np.meshgrid(px, px); best = np.full((S, S), 9, np.float32); hh = np.zeros((S, S), np.float32); tt = np.zeros((S, S), np.float32)
    ix = X.astype(int); iy = Y.astype(int)
    for oy in (-1, 0, 1):
        for ox in (-1, 0, 1):
            jx = (ix + ox); jy = (iy + oy); mx = jx % N; my = jy % N
            d = np.hypot(X - (cx[my, mx] + jx - mx), Y - (cy[my, mx] + jy - my)); m = d < best
            best = np.where(m, d, best); hh = np.where(m, ht[my, mx], hh); tt = np.where(m, tn[my, mx], tt)
    d = np.clip(best / 0.75, 0, 1); hgt = hh * (1 - d * d)
    save('flor', np.stack([hgt, tt, d], -1), top=1024, q=92); save('flor_nrm', normal(blur(hgt, 1.5), 3.0), top=1024, q=86)

def teppich():
    """Muster des Teppichs, 160 × 110 Einheiten: ruhige Bögen in Erdfarben."""
    W, H = 2048, 1408; s = W / 160; im = Image.new('RGB', (W, H), '#ead9bd'); d = ImageDraw.Draw(im)
    pal = ['#c9603a', '#e2a23c', '#6f8f7a', '#33566b', '#d98f7a']
    def bogen(cx, cy, r, cols, a0, a1, w):
        for i, c in enumerate(cols):
            q = (r - i * w * 1.28) * s
            if q > 4: d.arc([cx * s - q, cy * s - q, cx * s + q, cy * s + q], a0, a1, fill=c, width=int(w * s))
    bogen(30, 110, 46, ['#c9603a', '#e2a23c', '#d98f7a', '#6f8f7a', '#33566b'], 180, 360, 5.6)
    bogen(130, 0, 46, ['#33566b', '#6f8f7a', '#e2a23c', '#c9603a', '#d98f7a'], 0, 180, 5.6)
    for x, y, r, c in [(22, 24, 11, pal[1]), (22, 24, 5.5, '#ead9bd'), (138, 88, 12, pal[0]), (138, 88, 6, '#ead9bd'), (74, 20, 5, pal[2]), (90, 94, 5.5, pal[3]), (60, 40, 3, pal[4]), (102, 66, 3, pal[1]), (84, 32, 2.2, pal[0]), (76, 80, 2.4, pal[2])]:
        d.ellipse([(x - r) * s, (y - r) * s, (x + r) * s, (y + r) * s], fill=c)
    m = int(3.0 * s); d.rectangle([m, m, W - m, H - m], outline='#33566b', width=int(1.1 * s))
    a = np.asarray(im.filter(ImageFilter.GaussianBlur(2.5)), np.float32) / 255
    a = a * (1 + 0.035 * noise(H, W, 90, 90, 1) + 0.03 * noise(H, W, 6, 8, 2))[..., None]
    save('teppich_col', a, q=86)

F = os.path.expanduser('~/.local/share/fonts/')
def font(sz, kind='rund'):
    for f in (['/usr/share/fonts/aajohan-comfortaa-fonts/Comfortaa-Bold.ttf', '/usr/share/fonts/aajohan-comfortaa-fonts/Comfortaa-Bold.otf'] if kind == 'rund' else [F + 'Inter-VariableFont_opsz,wght.ttf']):
        if os.path.exists(f):
            t = ImageFont.truetype(f, sz)
            if kind != 'rund': t.set_variation_by_axes([32, 850])
            return t
    raise SystemExit('Schrift fehlt: ' + kind)

def tapete():
    S = 1024; im = Image.new('RGB', (S * 2, S * 2), '#efe4cf'); d = ImageDraw.Draw(im); rng = np.random.default_rng(3)
    def stern(x, y, r, c, a=0):
        d.polygon([(x + math.cos(a + i * math.pi / 5) * (r if i % 2 == 0 else r * .45), y + math.sin(a + i * math.pi / 5) * (r if i % 2 == 0 else r * .45)) for i in range(10)], fill=c)
    def wolke(x, y, r, c):
        for dx, dy, q in [(-1.1, .15, .62), (0, -.2, .95), (1.05, .1, .7)]: d.ellipse([x + (dx - q) * r, y + (dy - q) * r, x + (dx + q) * r, y + (dy + q) * r], fill=c)
        d.rounded_rectangle([x - 1.7 * r, y + .1 * r, x + 1.75 * r, y + .78 * r], r * .34, fill=c)
    C = ['#dcc9a6', '#d5bfa0', '#c9cdb6', '#dfc1a4']
    for j in range(4):
        for i in range(4):
            x = (i + .5 + (.5 if j % 2 else 0)) * 512 % 2048; y = (j + .5) * 512; k = (i + j * 2) % 3
            for ox in (0, -2048):
                if k == 0: wolke(x + ox, y, 74, C[(i + j) % 4])
                elif k == 1: stern(x + ox, y, 60, C[(i + j) % 4], .3 * i)
                else:
                    for q, e in ((62, C[(i + j) % 4]), (40, '#efe4cf'), (20, C[(i + j + 1) % 4])): d.ellipse([x + ox - q, y - q, x + ox + q, y + q], fill=e)
    a = np.asarray(im.resize((S, S), Image.LANCZOS), np.float32) / 255
    a = a * (1 + 0.012 * noise(S, S, 250, 250, 1) + 0.012 * noise(S, S, 4, 4, 2))[..., None]; save('tapete_col', a, top=1024, q=86)

def aussicht():
    W = H = 1024; y = np.linspace(0, 1, H, dtype=np.float32)[:, None] * np.ones((1, W), np.float32); x = np.linspace(0, 1, W, dtype=np.float32)[None, :] * np.ones((H, 1), np.float32)
    a = mix(rgb('8fbbe0'), rgb('ffe6bd'), ss(0.0, 0.62, y))
    c = ss(0.2, 1.6, noise(H, W, 7, 4, 4) + 0.4 * noise(H, W, 20, 12, 5)) * (1 - ss(.35, .6, y)); a = mix(a, rgb('fff6e6'), c * .8)
    g = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)); d = ImageDraw.Draw(g); rng = np.random.default_rng(8)
    d.polygon([(560, 640), (560, 470), (700, 360), (850, 470), (850, 640)], fill='#d8b596'); d.polygon([(535, 480), (700, 345), (875, 480), (845, 480), (700, 372), (565, 480)], fill='#a4553f'); d.polygon([(565, 480), (700, 372), (845, 480)], fill='#c8a183')
    for bx, by in ((610, 510), (740, 510)): d.rectangle([bx, by, bx + 60, by + 80], fill='#f6ecd8'); d.rectangle([bx + 5, by + 5, bx + 55, by + 75], fill='#7fa0b5')
    for i in range(900):
        k = rng.random(); X = rng.normal(230, 130) if k < .6 else rng.normal(960, 90); Y = rng.normal(430, 110) if k < .6 else rng.normal(520, 90); r = rng.uniform(12, 34); t = rng.random()
        col = tuple(int(v * 255) for v in mix(rgb('4e7a34'), rgb('d7cf6a'), t * (0.4 + 0.6 * (1 - min(1, max(0, (Y - 250) / 380)))))); d.ellipse([X - r, Y - r, X + r, Y + r], fill=col)
    d.rectangle([0, 640, W, H], fill='#7f9c45')
    for i in range(700):
        X, Y, r = rng.uniform(0, W), 620 + rng.random() ** 2 * 400, rng.uniform(14, 40); t = rng.random(); d.ellipse([X - r, Y - r * .5, X + r, Y + r * .5], fill=tuple(int(v * 255) for v in mix(rgb('5c8238'), rgb('b9bf58'), t)))
    save('aussicht_col', g.filter(ImageFilter.GaussianBlur(7)), top=1024, q=84)

BOOKS = [  # Titel, Untertitel, Farbe, Zierfarbe, Motiv
    ('Nebelwald', 'Eine Nachtgeschichte', '#23413f', '#e9c46a', 'baum'), ('Sterne zählen', 'Der Himmel für Kinder', '#22305a', '#f4d58d', 'stern'),
    ('Der kleine Kutter', 'Sturm vor Norderhever', '#c8553d', '#fbe9cf', 'boot'), ('Dampf & Schiene', 'Das große Eisenbahnbuch', '#7d2e2e', '#e6b566', 'rad'),
    ('Tierlexikon', 'Von Ameise bis Zebra', '#5f8a5b', '#fdf3d8', 'kreis'), ('Das Drachenei', 'Band 1', '#5b3a6b', '#f0a95b', 'ei'),
    ('Weltraum', 'Reise zu den Planeten', '#16202f', '#ef7f4d', 'planet'), ('Kapitän Krümel', 'und die Kekspiraten', '#e7a533', '#2d3f55', 'keks'),
    ('Werkstatt', 'Bauen, Sägen, Leimen', '#2f6f8f', '#f6e3bd', 'zahn'), ('Gute Nacht, Igel', 'Zum Vorlesen', '#8c9f7d', '#4a3527', 'mond'),
    ('Märchen', 'Hausbuch', '#8e2f3f', '#e8c987', 'krone'), ('Zahlenzauber', 'Rechnen mit Rätseln', '#f1ead9', '#c9523a', 'zahl')]

def motiv(d, k, cx, cy, r, c, bg):
    e = lambda x, y, q, f: d.ellipse([x - q, y - q, x + q, y + q], fill=f)
    if k == 'baum':
        for dx, h in ((-1.1, 1.2), (0, 1.8), (1.1, 1.35)):
            x = cx + dx * r * .7
            for j in range(3): y = cy + r * .8 - j * h * r * .36; w = r * (.55 - j * .13); d.polygon([(x - w, y), (x + w, y), (x, y - h * r * .55)], fill=c)
        e(cx + r * .8, cy - r * .95, r * .26, c)
    elif k == 'stern':
        for x, y, q in ((0, 0, .8), (-.9, -.75, .3), (.95, -.6, .4), (.8, .8, .26), (-.85, .7, .36)):
            d.polygon([(cx + x * r + math.sin(i * math.pi / 5) * q * r * (1 if i % 2 == 0 else .42), cy + y * r - math.cos(i * math.pi / 5) * q * r * (1 if i % 2 == 0 else .42)) for i in range(10)], fill=c)
    elif k == 'boot':
        d.polygon([(cx - r, cy + r * .25), (cx + r, cy + r * .25), (cx + r * .7, cy + r * .75), (cx - r * .7, cy + r * .75)], fill=c); d.polygon([(cx - .05 * r, cy + .12 * r), (cx - .05 * r, cy - r), (cx - r * .8, cy + .12 * r)], fill=c); d.polygon([(cx + .08 * r, cy + .12 * r), (cx + .08 * r, cy - r * .8), (cx + r * .6, cy + .12 * r)], fill=c)
        d.line([(cx - 1.2 * r + i * r * .1, cy + r * (.95 + .07 * math.sin(i * 1.2))) for i in range(25)], fill=c, width=max(3, int(r * .07)))
    elif k in ('rad', 'zahn'):
        if k == 'zahn':
            for i in range(10): a = i * math.pi / 5; x, y = cx + math.cos(a) * r * .9, cy + math.sin(a) * r * .9; e(x, y, r * .17, c)
        e(cx, cy, r * .9, c); e(cx, cy, r * .68, bg)
        for i in range(8): a = i * math.pi / 4; d.line([(cx, cy), (cx + math.cos(a) * r * .75, cy + math.sin(a) * r * .75)], fill=c, width=int(r * .09))
        e(cx, cy, r * .22, c)
    elif k == 'planet': e(cx, cy, r * .7, c); d.arc([cx - r * 1.25, cy - r * .4, cx + r * 1.25, cy + r * .4], -20, 200, fill='#f6e3bd', width=int(r * .1)); e(cx + r, cy - r * .9, r * .12, '#f6e3bd'); e(cx - r, cy - r * .7, r * .08, '#f6e3bd')
    elif k == 'ei': d.ellipse([cx - r * .7, cy - r, cx + r * .7, cy + r * .9], fill=c); [e(cx + x * r, cy + y * r, q * r, bg) for x, y, q in ((-.25, -.3, .12), (.2, .1, .16), (-.2, .45, .1), (.25, -.5, .08))]
    elif k == 'keks': e(cx, cy, r * .9, c); [e(cx + x * r, cy + y * r, .13 * r, bg) for x, y in ((-.4, -.3), (.3, -.45), (.45, .2), (-.1, .15), (-.35, .5), (.15, .6))]; e(cx + r * .8, cy - r * .7, r * .35, bg)
    elif k == 'mond': e(cx, cy, r * .9, c); e(cx + r * .4, cy - r * .2, r * .75, bg)
    elif k == 'krone': d.polygon([(cx - r, cy + r * .6), (cx - r, cy - r * .5), (cx - r * .45, cy), (cx, cy - r * .85), (cx + r * .45, cy), (cx + r, cy - r * .5), (cx + r, cy + r * .6)], fill=c)
    elif k == 'zahl': t = font(int(r * 1.7)); d.text((cx, cy), '3+4', font=t, fill=c, anchor='mm')
    else: [e(cx + x * r, cy + y * r, q * r, c) for x, y, q in ((0, .3, .5), (-.6, -.25, .22), (-.2, -.6, .22), (.25, -.6, .22), (.62, -.25, .22))]

def buecher():
    """4 × 3 Bücher; je Zelle 512 × 682: Rücken x 0…72, Deckel x 80…512."""
    im = Image.new('RGB', (2048, 2048), '#888888'); d = ImageDraw.Draw(im)
    for i, (t, u, bg, fg, m) in enumerate(BOOKS):
        X, Y = (i % 4) * 512, (i // 4) * 682; d.rectangle([X, Y, X + 511, Y + 681], fill=bg); cx = X + 296
        d.rounded_rectangle([X + 104, Y + 26, X + 488, Y + 656], 16, outline=fg, width=5)
        sz = 62
        while font(sz).getlength(t) > 340: sz -= 2
        d.text((cx, Y + 110), t, font=font(sz), fill=fg, anchor='mm'); d.text((cx, Y + 172), u, font=font(24), fill=fg, anchor='mm')
        motiv(d, m, cx, Y + 400, 128, fg, bg)
        s = Image.new('RGB', (682, 72), bg); e = ImageDraw.Draw(s); sz = 46
        while font(sz).getlength(t) > 470: sz -= 2
        e.rectangle([0, 6, 682, 10], fill=bg); [e.rectangle([q, 0, q + 6, 72], fill=fg) for q in (26, 40, 636, 650)]
        e.text((341, 36), t, font=font(sz), fill=fg, anchor='mm'); im.paste(s.rotate(-90, expand=True), (X, Y))
    a = np.asarray(im, np.float32) / 255; a = a * (1 + 0.02 * noise(2048, 2048, 300, 300, 1) + 0.025 * noise(2048, 2048, 10, 10, 2))[..., None]
    save('buecher_col', a, q=88)

def bilder():
    im = Image.new('RGB', (2048, 2048), '#f5efe2'); d = ImageDraw.Draw(im); rng = np.random.default_rng(2)
    # Poster 1: Rakete, 2: Berge, 3: Dino – je 512 × 724
    d.rectangle([0, 0, 511, 723], fill='#1e2f4d')
    for _ in range(90): x, y, r = rng.uniform(0, 510), rng.uniform(0, 600), rng.uniform(1, 4); d.ellipse([x - r, y - r, x + r, y + r], fill='#f7e7bf')
    d.ellipse([330, 70, 450, 190], fill='#f0c466'); d.ellipse([350, 60, 470, 180], fill='#1e2f4d')
    d.polygon([(256, 120), (330, 270), (330, 470), (182, 470), (182, 270)], fill='#f4ead4'); d.pieslice([182, 120, 330, 420], 180, 360, fill='#d9573a'); d.ellipse([214, 290, 298, 374], fill='#d9573a'); d.ellipse([226, 302, 286, 362], fill='#8fc1d4')
    d.polygon([(182, 380), (120, 500), (182, 470)], fill='#d9573a'); d.polygon([(330, 380), (392, 500), (330, 470)], fill='#d9573a'); d.polygon([(206, 470), (306, 470), (256, 610)], fill='#f0a53a'); d.polygon([(228, 470), (284, 470), (256, 550)], fill='#fbe7a8'); d.text((256, 668), 'ABFLUG', font=font(58), fill='#f7e7bf', anchor='mm')
    d.rectangle([512, 0, 1023, 723], fill='#f2d3a4'); d.ellipse([700, 110, 860, 270], fill='#e8743c')
    for c, y0, amp, s in (('#d9a07a', 330, 70, 1), ('#a7766a', 430, 80, 2), ('#5e5566', 520, 70, 3), ('#2f3a4a', 610, 50, 4)):
        d.polygon([(512, 724)] + [(512 + i * 8, y0 - amp * (math.sin(i * .11 + s * 2) + .5 * math.sin(i * .27 + s))) for i in range(65)] + [(1024, 724)], fill=c)
    d.rectangle([1024, 0, 1535, 723], fill='#8fb59a'); d.ellipse([1110, 330, 1400, 560], fill='#e9744a'); d.polygon([(1330, 400), (1390, 140), (1450, 160), (1400, 480)], fill='#e9744a'); d.ellipse([1372, 100, 1490, 190], fill='#e9744a'); d.ellipse([1430, 125, 1446, 141], fill='#22303a'); d.polygon([(1130, 420), (1040, 560), (1170, 520)], fill='#e9744a')
    for x in (1150, 1200, 1300, 1350): d.rounded_rectangle([x, 500, x + 36, 620], 14, fill='#e9744a')
    for i in range(6): d.polygon([(1140 + i * 42, 350 - 22 * math.sin(i * .6)), (1160 + i * 42, 300 - 22 * math.sin(i * .6)), (1180 + i * 42, 350 - 22 * math.sin(i * .6))], fill='#2f5a54')
    d.text((1280, 672), 'LANGHALS', font=font(52), fill='#22403c', anchor='mm')
    # Uhr
    d.rectangle([1536, 0, 2047, 360], fill='#f5efe2'); d.ellipse([1612, 0, 1972, 360], fill='#fbf7ec')
    for h in range(12): a = h * math.pi / 6; d.text((1792 + math.sin(a) * 138, 180 - math.cos(a) * 138), str(h or 12), font=font(38), fill='#33404a', anchor='mm')
    for a, l, w in ((math.radians(128), 78, 15), (math.radians(96), 122, 9)): d.line([(1792, 180), (1792 + math.sin(a) * l, 180 - math.cos(a) * l)], fill='#d9573a', width=w)
    d.ellipse([1778, 166, 1806, 194], fill='#d9573a')
    # Kinderzeichnungen 256 × 362 (Haus, Auto)
    def strich(p, c, w=7): d.line([(x + rng.uniform(-3, 3), y + rng.uniform(-3, 3)) for x, y in p], fill=c, width=w, joint='curve')
    for i in range(16): strich([(1560 + i * 5, 620 + i * 2), (1640 + i * 5, 560)], '#f2c230', 4)
    strich([(1580, 680), (1580, 540), (1740, 540), (1740, 680), (1580, 680)], '#c0392b'); strich([(1565, 545), (1660, 450), (1755, 545)], '#8e5a2b'); strich([(1640, 680), (1640, 610), (1680, 610), (1680, 680)], '#2c6fa8'); strich([(1545, 690), (1780, 688)], '#4d8f3a', 12)
    [strich([(1580 + 30 * math.cos(a) * 1.0, 420 + 30 * math.sin(a)), (1580 + 46 * math.cos(a), 420 + 46 * math.sin(a))], '#f2a81d', 6) for a in np.linspace(0, 6.28, 10)]; d.ellipse([1556, 396, 1604, 444], fill='#f2c230')
    strich([(1820, 600), (1830, 550), (1880, 545), (1900, 500), (1975, 500), (2000, 548), (2025, 555), (2025, 605), (1820, 600)], '#2c6fa8', 9); [d.ellipse([x - 24, 580, x + 24, 628], outline='#222222', width=9) for x in (1870, 1980)]; strich([(1800, 640), (2040, 636)], '#777777', 8); strich([(1850, 420), (1870, 400), (1895, 415), (1920, 398), (1945, 420)], '#7fb2d9', 8)
    # Malbuch-Doppelseite 768 × 512 bei (0, 740)
    X, Y = 0, 740; d.rectangle([X, Y, X + 767, Y + 511], fill='#fdfaf2'); k = '#2b2b2b'
    for i in range(34): x = X + 60 + i * 8; d.line([(x, Y + 380 + rng.uniform(-14, 14)), (x + 22, Y + 250 + rng.uniform(-12, 12))], fill='#69a6d8', width=6)
    for i in range(22): x = X + 120 + i * 8; d.line([(x, Y + 240 + rng.uniform(-10, 10)), (x + 16, Y + 150 + rng.uniform(-10, 10))], fill='#e6584a', width=6)
    d.line([(X + 50, Y + 250), (X + 340, Y + 250), (X + 300, Y + 400), (X + 90, Y + 400), (X + 50, Y + 250)], fill=k, width=6); d.line([(X + 190, Y + 250), (X + 190, Y + 60), (X + 320, Y + 235), (X + 190, Y + 235)], fill=k, width=6); d.line([(X + 180, Y + 110), (X + 100, Y + 235), (X + 180, Y + 235)], fill=k, width=6)
    d.line([(X + 384, Y), (X + 384, Y + 511)], fill='#d8d2c2', width=10)
    d.ellipse([X + 460, Y + 160, X + 690, Y + 400], outline=k, width=6); [d.ellipse([X + a, Y + b, X + a + 34, Y + b + 34], outline=k, width=5) for a, b in ((530, 220), (600, 220))]; d.arc([X + 520, Y + 250, X + 640, Y + 350], 20, 160, fill=k, width=6)
    for a, b in ((470, 130), (620, 130)): d.ellipse([X + a, Y + b, X + a + 70, Y + b + 70], outline=k, width=6)
    for i in range(26): x = X + 480 + i * 7; d.line([(x, Y + 385 + rng.uniform(-10, 0)), (x + 8, Y + 330 + rng.uniform(-10, 10))], fill='#f0b23a', width=6)
    # Bogen-Banner 1280 × 200 bei (768, 740)
    X, Y = 768, 740; d.rectangle([X, Y, X + 1279, Y + 199], fill='#f6efe0')
    for side in (0, 1):
        for i in range(5):
            for j in range(4):
                if (i + j) % 2 == 0: x = X + (i * 50 if side == 0 else 1030 + i * 50); d.rectangle([x, Y + j * 50, x + 49, Y + j * 50 + 49], fill='#1d2126')
    d.text((X + 640, Y + 104), 'START · ZIEL', font=font(104), fill='#d4502e', anchor='mm')
    # Pappschild „Tunnel“ 512 × 256 bei (768, 960)
    X, Y = 768, 960; d.rectangle([X, Y, X + 511, Y + 255], fill='#d9b27c'); d.text((X + 256, Y + 108), 'TUNNEL', font=font(104), fill='#2b4a78', anchor='mm'); strich([(X + 60, Y + 190), (X + 200, Y + 200), (X + 330, Y + 188), (X + 440, Y + 196)], '#d4502e', 12)
    # Pfeilschild 256 × 256 bei (1296, 960), Schachbrett 256 × 256 bei (1568, 960)
    d.rectangle([1296, 960, 1551, 1215], fill='#f2b632'); d.polygon([(1340, 1080), (1424, 990), (1508, 1080), (1455, 1080), (1455, 1190), (1393, 1190), (1393, 1080)], fill='#22262b')
    for i in range(8):
        for j in range(8): d.rectangle([1568 + i * 32, 960 + j * 32, 1599 + i * 32, 991 + j * 32], fill='#1d2024' if (i + j) % 2 else '#f4f1ea')
    # Buchschnitt (Seitenkanten) 768 × 256 bei (0, 1264)
    for i in range(256):
        g = int(232 + rng.normal(0, 13)); d.line([(0, 1264 + i), (768, 1264 + i)], fill=(min(255, g + 6), g, max(0, g - 18)))
    # Bauklotzflächen 16 × 256 bei y 1536
    cols = ['#d0492f', '#2c6f9e', '#e2a12e', '#4f8a58']
    for i, t in enumerate('ABCDEFGHKLMRSTZ') : 
        X, Y = (i % 8) * 256, 1536 + (i // 8) * 256; c = cols[i % 4]; d.rectangle([X, Y, X + 255, Y + 255], fill='#e8cfa4'); d.rounded_rectangle([X + 22, Y + 22, X + 233, Y + 233], 26, outline=c, width=15); d.text((X + 128, Y + 128), t, font=font(150), fill=c, anchor='mm')
    X, Y = 7 * 256, 1792; d.rectangle([X, Y, X + 255, Y + 255], fill='#e8cfa4'); d.rounded_rectangle([X + 22, Y + 22, X + 233, Y + 233], 26, outline='#d0492f', width=15); motiv(d, 'stern', X + 128, Y + 132, 70, '#e2a12e', '#e8cfa4')
    a = np.asarray(im, np.float32) / 255; n = noise(2048, 2048, 60, 260, 4); m = np.zeros((2048, 2048), np.float32); m[1536:] = 1
    a = a * (1 + 0.012 * noise(2048, 2048, 400, 400, 3) + 0.03 * n * m)[..., None]; save('bilder_col', a, q=88)

def bettwaesche():
    """Bettwäsche, 40 × 40 Einheiten: breite Streifen mit kleinen Monden und Punkten."""
    S = 2048; im = Image.new('RGB', (S, S), '#f3e9d6'); d = ImageDraw.Draw(im)
    for i in range(4):
        x = i * 512; d.rectangle([x, 0, x + 255, S], fill='#3f6a80' if i % 2 == 0 else '#54818f'); d.rectangle([x + 268, 0, x + 276, S], fill='#d98a4a'); d.rectangle([x + 491, 0, x + 499, S], fill='#d98a4a')
        for j in range(8):
            y = j * 256 + (128 if i % 2 else 0); q = 40
            if (i + j) % 2: d.ellipse([x + 128 - q, y + 128 - q, x + 128 + q, y + 128 + q], fill='#f0c368'); d.ellipse([x + 128 - q * .4, y + 128 - q * 1.15, x + 128 + q * 1.35, y + 128 + q * .6], fill='#3f6a80' if i % 2 == 0 else '#54818f')
            else: d.ellipse([x + 114, y + 114, x + 142, y + 142], fill='#f3e9d6')
            d.ellipse([x + 372, y + 116, x + 396, y + 140], fill='#8fae9f')
    a = np.asarray(im.filter(ImageFilter.GaussianBlur(1.2)), np.float32) / 255; a = a * (1 + 0.03 * noise(S, S, 500, 500, 1) + 0.02 * noise(S, S, 6, 6, 2))[..., None]; save('bettwaesche_col', a, q=84)

for f in (bettwaesche, holz, strasse, korn, stoff, flor, teppich, tapete, aussicht, buecher, bilder):
    if want(f.__name__): f()

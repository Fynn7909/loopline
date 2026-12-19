"""Werkzeugkasten für die Autos: glatte Kurven, Freiform-Feld, Netz, Schnitte, Fugen, Vereinfachung, AO, GLB.

Idee: Die Karosserie ist EINE glatte Funktion F(x,y,z) (innen < 0). Das Netz wird daraus gezogen, die Normalen
kommen immer aus dem Gradienten von F und nie aus den Dreiecken. Deshalb laufen Spiegelungen glatt, egal wie grob
das Netz nach dem Vereinfachen ist. Öffnungen und Fugen sind Schnitte mit weiteren Funktionen.
Achsen wie im Spiel: vorn +X, oben +Y, rechts +Z. Gebaut wird die rechte Hälfte (z >= 0), dann gespiegelt.
"""
import json, struct
import numpy as np
from scipy.interpolate import PchipInterpolator, CubicSpline
from scipy.ndimage import gaussian_filter1d
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes
import ctypes
import meshoptimizer as mo
from meshoptimizer import simplifier as _si
_p = ctypes.c_void_p; _z = ctypes.c_size_t  # dem Python-Paket fehlt diese Signatur
_si.lib.meshopt_simplifyWithAttributes.argtypes = [_p, _p, _z, _p, _z, _z, _p, _z, _p, _z, _p, _z, ctypes.c_float, ctypes.c_uint, _p]
_si.lib.meshopt_simplifyWithAttributes.restype = _z

# ---------- Kurven ----------
def kurve(punkte, weich=0.06):
    """Glatte Kurve durch (fast) alle Stützpunkte; `weich` = Glättung in Metern. Außerhalb linear weiter."""
    p = np.array(sorted(punkte), float); h = 0.01; rand = 4 * weich + 0.05
    f = PchipInterpolator(p[:, 0], p[:, 1], extrapolate=False)
    a, b = p[0, 0] - rand, p[-1, 0] + rand; x = np.arange(a, b + h, h); y = f(np.clip(x, p[0, 0], p[-1, 0]))
    ma = (p[1, 1] - p[0, 1]) / (p[1, 0] - p[0, 0]); mb = (p[-1, 1] - p[-2, 1]) / (p[-1, 0] - p[-2, 0])
    y = y + np.where(x < p[0, 0], (x - p[0, 0]) * ma, 0) + np.where(x > p[-1, 0], (x - p[-1, 0]) * mb, 0)
    if weich > 0: y = gaussian_filter1d(y, weich / h, mode='nearest')
    s = CubicSpline(x, y); lo, hi = x[2], x[-3]
    return lambda t: s(np.clip(t, lo, hi))

def smax(a, b, k):
    """Weiches Maximum, dritte Ordnung (krümmungsstetig): Schnitt zweier Körper mit Rundung."""
    k = np.maximum(k, 1e-6); h = np.maximum(k - np.abs(a - b), 0) / k
    return np.maximum(a, b) + h * h * h * k / 6
def smin(a, b, k): return -smax(-a, -b, k)
def stufe(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * t * (t * (6 * t - 15) + 10)
def glocke(t): return np.exp(-t * t)

def vieleck(ecken, rund=0.03):
    """Geschlossene Form aus Ecken (u, v[, radius]) -> Funktion mit vorzeichenbehaftetem Abstand (innen < 0)."""
    e = [(*q, rund) if len(q) == 2 else q for q in ecken]; n = len(e); pts = []
    for i in range(n):
        p = np.array(e[i][:2], float); a = np.array(e[i - 1][:2], float) - p; b = np.array(e[(i + 1) % n][:2], float) - p
        la, lb = np.linalg.norm(a), np.linalg.norm(b); a /= la; b /= lb
        w = np.arccos(np.clip(a @ b, -1, 1)); d = min(e[i][2] / max(np.tan(w / 2), 1e-3), la * 0.49, lb * 0.49)
        if d < 1e-4: pts.append(p); continue
        A, B = p + a * d, p + b * d
        for t in np.linspace(0, 1, 9):  # rationale Bezierkurve = Kreisbogen
            g = np.sin(w / 2); k = (1 - t) ** 2 + 2 * t * (1 - t) * g + t * t; pts.append(((1 - t) ** 2 * A + 2 * t * (1 - t) * g * p + t * t * B) / k)
    P = np.array(pts); Q = np.roll(P, -1, 0); D = Q - P; L = np.maximum((D * D).sum(1), 1e-12)
    def f(u, v):
        u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float)); s = u.shape; u, v = u.ravel(), v.ravel()
        best = np.full(u.size, 1e9); inn = np.zeros(u.size, bool)
        for (px, py), (dx, dy), l, (qx, qy) in zip(P, D, L, Q):
            t = np.clip(((u - px) * dx + (v - py) * dy) / l, 0, 1); best = np.minimum(best, (u - px - t * dx) ** 2 + (v - py - t * dy) ** 2)
            c = (py > v) != (qy > v)
            if c.any(): inn[c] ^= u[c] < (qx - px) * (v[c] - py) / (qy - py) + px
        return (np.sqrt(best) * np.where(inn, -1, 1)).reshape(s)
    return f

# ---------- Netz ----------
def linear(farbe): c = np.array([(farbe >> 16 & 255), (farbe >> 8 & 255), farbe & 255]) / 255; return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
class Netz:
    """Dreiecksnetz mit beliebigen Punktdaten (n = Normale, farbe, mr = Rauheit/Metall/Leuchtart/Stärke, ao)."""
    def __init__(s, v, t, **d): s.v = np.asarray(v, float).reshape(-1, 3); s.t = np.asarray(t, int).reshape(-1, 3); s.d = {k: np.asarray(a, float) for k, a in d.items()}
    def kopie(s): return Netz(s.v.copy(), s.t.copy(), **{k: a.copy() for k, a in s.d.items()})
    def packen(s):
        u, inv = np.unique(s.t, return_inverse=True); return Netz(s.v[u], inv.reshape(-1, 3), **{k: a[u] for k, a in s.d.items()})
    @staticmethod
    def summe(l):
        l = [m for m in l if m is not None and len(m.t)]
        if not l: return Netz(np.zeros((0, 3)), np.zeros((0, 3)))
        ks = set.intersection(*[set(m.d) for m in l]); o = np.cumsum([0] + [len(m.v) for m in l])
        return Netz(np.concatenate([m.v for m in l]), np.concatenate([m.t + a for m, a in zip(l, o)]), **{k: np.concatenate([m.d[k] for m in l]) for k in ks})
    def spiegel(s):
        m = s.kopie(); m.v[:, 2] *= -1; m.t = m.t[:, ::-1].copy()
        for k in ('n', 'flach'):
            if k in m.d: m.d[k][:, 2] *= -1
        return m
    def doppelt(s): return Netz.summe([s, s.spiegel()])
    def schieb(s, x=0, y=0, z=0): m = s.kopie(); m.v += [x, y, z]; return m
    def skal(s, x=1, y=1, z=1):
        m = s.kopie(); m.v *= [x, y, z]
        if 'n' in m.d: n = m.d['n'] / [x, y, z]; m.d['n'] = n / np.linalg.norm(n, axis=1, keepdims=True)
        if x * y * z < 0: m.t = m.t[:, ::-1].copy()
        return m
    def dreh(s, achse, grad, um=(0, 0, 0)):
        a = np.radians(grad); c, q = np.cos(a), np.sin(a); R = {'x': [[1, 0, 0], [0, c, -q], [0, q, c]], 'y': [[c, 0, q], [0, 1, 0], [-q, 0, c]], 'z': [[c, -q, 0], [q, c, 0], [0, 0, 1]]}[achse]
        R = np.array(R); m = s.kopie(); m.v = (m.v - um) @ R.T + um
        if 'n' in m.d: m.d['n'] = m.d['n'] @ R.T
        return m
    def wende(s): m = s.kopie(); m.t = m.t[:, ::-1].copy(); m.d['n'] = -m.d['n']; return m
    def mat(s, farbe, rau=0.6, metall=0.0, art=0, staerke=0.0):
        """Farbe sRGB 0xRRGGBB. `art`: 0 nichts, 1 Scheinwerfer, 2 Rück-/Bremslicht, 3 dauernd an (Anzeigen), 4 nur Bremse, 5 Tagfahrlicht, 6 Wabe, 7 Kohlefaser, 8 Reifen, 9 Fugengrund, 10 Fugengrund unter Kontrastfarbe, 11 Fugengrund unter fester Farbe."""
        n = len(s.v); s.d['farbe'] = np.tile(linear(farbe), (n, 1)); s.d['mr'] = np.tile([rau, metall, art / 16, staerke], (n, 1)); return s

def schnitt(m, g):
    """Schneidet das Netz entlang g = 0. Gibt (g < 0, g > 0) zurück; Schnittpunkte liegen genau auf der Linie."""
    if not len(m.t): return m, m
    a = g(m.v); a = np.where(np.abs(a) < 1e-7, 1e-7, a); neg = a < 0; c = neg[m.t].sum(1)
    leer = Netz(m.v[:0], m.t[:0], **{k: x[:0] for k, x in m.d.items()})
    if (c == 0).all(): return leer, m
    if (c == 3).all(): return m, leer
    mix = m.t[(c > 0) & (c < 3)]; e = np.concatenate([mix[:, [0, 1]], mix[:, [1, 2]], mix[:, [2, 0]]]); e = np.sort(e[neg[e[:, 0]] != neg[e[:, 1]]], 1); e = np.unique(e, axis=0)
    p, q = m.v[e[:, 0]], m.v[e[:, 1]]; lo, hi = np.zeros(len(e)), np.ones(len(e)); ga, gb = a[e[:, 0]].copy(), a[e[:, 1]].copy(); t = ga / (ga - gb)
    for _ in range(12):  # Regula falsi mit Halbierung
        gm = g(p + (q - p) * t[:, None]); li = (gm < 0) == (ga < 0); lo = np.where(li, t, lo); ga = np.where(li, gm, ga); hi = np.where(li, hi, t); gb = np.where(li, gb, gm)
        w = np.clip(ga / np.where(np.abs(ga - gb) < 1e-15, 1e-15, ga - gb), 0.1, 0.9); t = lo + (hi - lo) * w
    D = {k: np.concatenate([x, x[e[:, 0]] + (x[e[:, 1]] - x[e[:, 0]]) * t[:, None]]) for k, x in m.d.items()}
    if 'n' in D: D['n'] /= np.maximum(np.linalg.norm(D['n'], axis=1, keepdims=True), 1e-9)
    n0 = len(m.v); V = np.concatenate([m.v, p + (q - p) * t[:, None]]); key = {(int(i), int(j)): n0 + k for k, (i, j) in enumerate(e)}
    out = [[], []]
    for tri in mix:
        s = neg[tri]; k = [i for i in range(3) if s[i] != s[(i + 1) % 3] and s[i] != s[(i + 2) % 3]][0]
        A, B, C = int(tri[k]), int(tri[(k + 1) % 3]), int(tri[(k + 2) % 3]); ab = key[(min(A, B), max(A, B))]; ac = key[(min(A, C), max(A, C))]
        solo = 0 if neg[A] else 1; out[solo].append((A, ab, ac)); out[1 - solo] += [(ab, B, C), (ab, C, ac)]
    r = []
    for side, full in ((0, 3), (1, 0)):
        T = np.concatenate([m.t[c == full], np.array(out[side], int).reshape(-1, 3)]); r.append(Netz(V, T, **D).packen())
    return r[0], r[1]

def verfeinert(m, g, fein=1., runden=14):
    """Teilt Kanten, über die g öfter als einmal das Vorzeichen wechselt (oder nahe am Rand von g länger als `fein`), ohne Lücken.
    Danach trifft schnitt(m, g) auch schmale Streifen, die mitten durch große Dreiecke laufen."""
    for _ in range(runden):
        e = np.unique(np.sort(np.concatenate([m.t[:, [0, 1]], m.t[:, [1, 2]], m.t[:, [2, 0]]]), 1), axis=0); p, q = m.v[e[:, 0]], m.v[e[:, 1]]; l = np.linalg.norm(q - p, axis=1)
        ts = np.linspace(0, 1, 17); w = np.stack([g(p + (q - p) * t) for t in ts], 1); neg = w < 0; wechsel = (neg[:, 1:] != neg[:, :-1]).sum(1); nah = np.abs(w).min(1) < 1e-3 + (l * .5 if fein < 1 else 0)
        mark = (wechsel > 1) & (l > (.004 if fein >= 1 else fein * .35)) | nah & (l > fein)
        if not mark.any(): break
        # Teilungspunkt: mitten im ersten inneren Abschnitt, sonst halbe Kante
        erst = np.argmax(neg[:, 1:] != neg[:, :-1], 1); anders = np.array([(np.argmax(n[a + 1:] == n[a]) if (n[a + 1:] == n[a]).any() else 2) for n, a in zip(neg[mark], erst[mark])]); t = np.where(wechsel[mark] > 1, ts[np.clip(erst[mark] + 1 + anders // 2, 1, 15)], .5)
        E = e[mark]; n0 = len(m.v); key = {(int(a), int(b)): n0 + k for k, (a, b) in enumerate(E)}; D = {k: np.concatenate([x, x[E[:, 0]] + (x[E[:, 1]] - x[E[:, 0]]) * t[:, None]]) for k, x in m.d.items()}; V = np.concatenate([m.v, p[mark] + (q - p)[mark] * t[:, None]])
        for k in ('n', 'flach'):
            if k in D: D[k] = D[k] / np.maximum(np.linalg.norm(D[k], axis=1, keepdims=True), 1e-9)
        hat = np.zeros(n0, bool); hat[E.ravel()] = True; T = []; ruhig = ~(hat[m.t].sum(1) > 1)
        for tri in m.t[~ruhig]:
            a, b, c = map(int, tri); k = [key.get((min(u, v), max(u, v))) for u, v in ((a, b), (b, c), (c, a))]; z = sum(x is not None for x in k)
            if z == 0: T.append((a, b, c)); continue
            while k[0] is None or (z == 2 and k[1] is None): a, b, c = b, c, a; k = [k[1], k[2], k[0]]
            T += [(a, k[0], c), (k[0], b, c)] if z == 1 else [(k[0], b, k[1]), (a, k[0], k[1]), (a, k[1], c)] if z == 2 else [(a, k[0], k[2]), (k[0], b, k[1]), (k[2], k[1], c), (k[0], k[1], k[2])]
        m = Netz(V, np.concatenate([m.t[ruhig], np.array(T, int).reshape(-1, 3)]), **D)
    return m

class Form:
    """Die Karosserie-Funktion samt Netzherstellung."""
    def __init__(s, F): s.F = F
    def f(s, v): return s.F(v[:, 0], v[:, 1], v[:, 2])
    def grad(s, v, e=0.0015):
        g = np.empty_like(v)
        for i in range(3):
            d = np.zeros(3); d[i] = e; g[:, i] = (s.f(v + d) - s.f(v - d)) / (2 * e)
        return g
    def normal(s, v): g = s.grad(v); return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
    def ran(s, v, n=3):
        v = v.copy()
        for _ in range(n):
            g = s.grad(v); st = s.f(v) / np.maximum((g * g).sum(1), 1e-3); st = np.clip(st, -0.02, 0.02); v -= g * st[:, None]
        return v
    def netz(s, lo, hi, h, halb=True):
        z0 = -2 * h if halb else lo[2]; ax = [np.arange(lo[i] if i < 2 else z0, hi[i] + h, h) for i in range(3)]; B = []
        for i in range(0, len(ax[0]), 32): B.append(np.broadcast_to(s.F(ax[0][i:i + 32, None, None], ax[1][None, :, None], ax[2][None, None, :]), (len(ax[0][i:i + 32]), len(ax[1]), len(ax[2]))).astype(np.float32))
        v, t, _, _ = marching_cubes(np.concatenate(B), 0.0, spacing=(h, h, h)); v = v.astype(float) + [lo[0], lo[1], z0]
        m = Netz(v, t.astype(int)); m.v = s.ran(m.v)
        if halb: m = schnitt(m, lambda p: -p[:, 2] - 1e-9)[0]; m.v[np.abs(m.v[:, 2]) < 1e-4, 2] = 0
        a = m.v[m.t]; nn = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]); 
        if (nn * s.normal(a.mean(1))).sum(1).mean() < 0: m.t = m.t[:, ::-1].copy()
        return m

def verschweiss(m, eps=1e-5):
    q = np.round(m.v / eps).astype(np.int64); _, idx, inv = np.unique(q, axis=0, return_index=True, return_inverse=True); t = inv.ravel()[m.t]
    t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 2] != t[:, 0])]; return Netz(m.v[idx], t, **{k: a[idx] for k, a in m.d.items()})

def einfach(m, fehler, form=None, gewicht=10, ziel=0):
    """Vereinfacht normalentreu (meshoptimizer). `fehler` in Metern (grob), Normalen bleiben exakt."""
    if not len(m.t): return m
    m = verschweiss(m)
    if form is not None: m.d['n'] = form.normal(m.v)
    dst = np.zeros(m.t.size, np.uint32); V = m.v.astype(np.float32).copy(); N = m.d['n'].astype(np.float32).copy()
    ext = float((V.max(0) - V.min(0)).max()); lock = None
    n = mo.simplify_with_attributes(dst, m.t.astype(np.uint32).ravel().copy(), V, N, np.array([gewicht * 1.0 / ext * 0.1] * 3, np.float32), target_index_count=int(ziel) * 3, target_error=fehler / ext, options=0)
    return Netz(m.v, dst[:n].reshape(-1, 3).astype(int), **m.d).packen()

def nachziehen(m, fehler, gewicht=10):
    """Vereinfacht ein fertig ausgeschnittenes Stück noch einmal. Ränder bleiben Punkt für Punkt stehen, damit Nachbarstücke dicht anschließen."""
    if len(m.t) < 30: return m
    dst = np.zeros(m.t.size, np.uint32); V = m.v.astype(np.float32).copy(); N = m.d['n'].astype(np.float32).copy(); ext = float((V.max(0) - V.min(0)).max())
    n = mo.simplify_with_attributes(dst, m.t.astype(np.uint32).ravel().copy(), V, N, np.array([gewicht / ext * .1] * 3, np.float32), target_index_count=0, target_error=fehler / ext, options=1)
    return Netz(m.v, dst[:n].reshape(-1, 3).astype(int), **m.d).packen()

def raender(m):
    """Randkanten (gerichtet wie im Dreieck), ohne die Mittelebene z = 0."""
    e = np.concatenate([m.t[:, [0, 1]], m.t[:, [1, 2]], m.t[:, [2, 0]]]); s = np.sort(e, 1); _, i, c = np.unique(s, axis=0, return_index=True, return_counts=True); e = e[i[c == 1]]
    return e[~((np.abs(m.v[e[:, 0], 2]) < 2e-4) & (np.abs(m.v[e[:, 1], 2]) < 2e-4))]

def kante(m, r=0.003, tiefe=0.012, stufen=2, richtung=None, wahl=None):
    """Rundet alle offenen Ränder um und zieht eine Wand nach innen. `richtung(v, n, b)` ändert die Wandrichtung."""
    e = raender(m)
    if wahl is not None and len(e): e = e[wahl((m.v[e[:, 0]] + m.v[e[:, 1]]) / 2)]
    if not len(e): return Netz(np.zeros((0, 3)), np.zeros((0, 3)), n=np.zeros((0, 3)))
    V, N = m.v, m.d['n']; b = np.zeros_like(V); d = V[e[:, 1]] - V[e[:, 0]]; l = np.linalg.norm(d, axis=1, keepdims=True); d = d / np.maximum(l, 1e-9)
    for k in (0, 1): np.add.at(b, e[:, k], np.cross(d, N[e[:, k]]))
    u, inv = np.unique(e, return_inverse=True); inv = inv.reshape(-1, 2); p, n, b = V[u], N[u], b[u]; b -= n * (b * n).sum(1, keepdims=True); b /= np.maximum(np.linalg.norm(b, axis=1, keepdims=True), 1e-6); b[np.abs(p[:, 2]) < 2e-4, 2] = 0
    vs, ns = [], []
    for a in np.linspace(0, np.pi / 2, stufen + 1): vs.append(p + b * r * np.sin(a) - n * r * (1 - np.cos(a))); ns.append(n * np.cos(a) + b * np.sin(a))
    w = -n if richtung is None else richtung(p, n, b); vs.append(vs[-1] + w * (tiefe - r)); ns.append(b)
    c = len(u); T = []
    for k in range(len(vs) - 1): i, j = inv[:, 0] + k * c, inv[:, 1] + k * c; T += [np.stack([j, i, i + c], 1), np.stack([j, i + c, j + c], 1)]
    return Netz(np.concatenate(vs), np.concatenate(T), n=np.concatenate(ns), flach=np.tile(n, (len(vs), 1)))   # flach = Normale der Fläche, auf die sich die Kante von Weitem glättet

# ---------- Einfache Bauteile ----------
def auto_normalen(v, t, winkel=40):
    """Normalen mit harten Kanten ab `winkel` Grad; Punkte werden dafür aufgetrennt."""
    v = np.asarray(v, float); t = np.asarray(t, int).reshape(-1, 3); m = verschweiss(Netz(v, t)); a = m.v[m.t]; fn = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]); fl = np.linalg.norm(fn, axis=1); ok = fl > 1e-12; m.t, fn, fl = m.t[ok], fn[ok], fl[ok]; fu = fn / fl[:, None]
    nach = [[] for _ in m.v]
    for i, tri in enumerate(m.t):
        for q in tri: nach[q].append(i)
    co = np.cos(np.radians(winkel)); V, N, T, key = [], [], [], {}
    for i, tri in enumerate(m.t):
        r = []
        for q in tri:
            f = [j for j in nach[q] if fu[j] @ fu[i] > co]; n = fn[f].sum(0); n /= max(np.linalg.norm(n), 1e-12); k = (int(q), *np.round(n, 3))
            if k not in key: key[k] = len(V); V.append(m.v[q]); N.append(n)
            r.append(key[k])
        T.append(r)
    return Netz(V, T, n=N)

def gitter(P, zu_u=False, zu_v=False, winkel=40, wende=False):
    """Fläche aus Punktgitter P[u][v]."""
    P = np.asarray(P, float); nu, nv = P.shape[:2]; I = np.arange(nu * nv).reshape(nu, nv)
    if zu_u: I = np.concatenate([I, I[:1]])
    if zu_v: I = np.concatenate([I, I[:, :1]], 1)
    a, b, c, d = I[:-1, :-1].ravel(), I[1:, :-1].ravel(), I[1:, 1:].ravel(), I[:-1, 1:].ravel(); T = np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)])
    if wende: T = T[:, ::-1]
    return auto_normalen(P.reshape(-1, 3), T, winkel)

def dreher(profil, n=48, winkel=35, achse='z'):
    """Drehkörper um die Z-Achse; profil = [(radius, z)…], außen liegt rechts der Laufrichtung (Radius wächst -> zeigt nach +Z)."""
    a = np.linspace(0, 2 * np.pi, n, endpoint=False); p = np.array(profil, float)
    P = np.stack([np.stack([r * np.cos(a), r * np.sin(a), np.full(n, z)], 1) for r, z in p]); return gitter(P, zu_v=True, winkel=winkel)

def rohr(pfad, r, n=10, zu=False, deckel=True, flach=1.0):
    p = np.array(pfad, float); k = len(p); R = np.broadcast_to(r, (k,)); t = (np.roll(p, -1, 0) - np.roll(p, 1, 0)) if zu else np.gradient(p, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True)
    u = np.cross(t[0], [0, 1, 0]); u = np.cross(t[0], [1, 0, 0]) if np.linalg.norm(u) < 0.1 else u; P = []; a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    for i in range(k): u = u - t[i] * (u @ t[i]); u /= np.linalg.norm(u); w = np.cross(t[i], u); P.append(p[i] + R[i] * (np.cos(a)[:, None] * u * flach + np.sin(a)[:, None] * w))
    P = np.array(P)
    if deckel and not zu: P = np.concatenate([np.repeat(p[:1, None], n, 1), P, np.repeat(p[-1:, None], n, 1)])
    return gitter(P, zu_u=zu, zu_v=True, winkel=50, wende=True)

GROB = [False]   # niedrige Stufe: Kästen ohne Rundung
def kasten(x0, x1, y0, y1, z0, z1, r=0.01, n=2):
    """Quader mit runden Kanten."""
    if GROB[0]:
        e = np.array([[x, y, z] for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]); return auto_normalen(e, [[0, 1, 3], [0, 3, 2], [4, 6, 7], [4, 7, 5], [0, 4, 5], [0, 5, 1], [2, 3, 7], [2, 7, 6], [0, 2, 6], [0, 6, 4], [1, 5, 7], [1, 7, 3]])
    r = min(r, (x1 - x0) / 2.01, (y1 - y0) / 2.01, (z1 - z0) / 2.01); c = np.array([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]); h = np.array([x1 - x0, y1 - y0, z1 - z0]) / 2 - r
    V, N, T = [], [], []; o = 0
    for ax in range(3):
        for s in (-1, 1):
            # je Seite ein Gitter: Innenfläche plus Rundung
            a = np.concatenate([-np.tan(np.linspace(np.pi / 4, 0, n + 1)), np.tan(np.linspace(0, np.pi / 4, n + 1))]); sg = np.concatenate([-np.ones(n + 1), np.ones(n + 1)]); A, B = np.meshgrid(a, a, indexing='ij'); SA, SB = np.meshgrid(sg, sg, indexing='ij')
            nn = np.zeros((*A.shape, 3)); i, j = (ax + 1) % 3, (ax + 2) % 3; nn[..., ax] = s; nn[..., i] = A; nn[..., j] = B; nn /= np.linalg.norm(nn, axis=2, keepdims=True); pp = nn * r; pp[..., ax] += s * h[ax]; pp[..., i] += SA * h[i]; pp[..., j] += SB * h[j]
            k = A.shape[0]; I = np.arange(k * k).reshape(k, k) + o; o += k * k; q = [I[:-1, :-1].ravel(), I[1:, :-1].ravel(), I[1:, 1:].ravel(), I[:-1, 1:].ravel()]; t = np.concatenate([np.stack([q[0], q[1], q[2]], 1), np.stack([q[0], q[2], q[3]], 1)])
            V.append(pp.reshape(-1, 3) + c); N.append(nn.reshape(-1, 3)); T.append(t if s > 0 else t[:, ::-1])
    return Netz(np.concatenate(V), np.concatenate(T), n=np.concatenate(N))

def umriss(ecken, rund=.03):
    """Eckpunkte (u, v[, radius]) als Linienzug mit runden Ecken, z. B. für platte()."""
    e = [(*q, rund) if len(q) == 2 else q for q in ecken]; n = len(e); pts = []
    for i in range(n):
        p, a, b = (np.array(e[k % n][:2], float) for k in (i, i - 1, i + 1)); la, lb = np.linalg.norm(a - p), np.linalg.norm(b - p); d = min(e[i][2], la * .48, lb * .48); A, B = p + (a - p) / la * d, p + (b - p) / lb * d
        pts += [tuple((1 - t) ** 2 * A + 2 * t * (1 - t) * p + t * t * B) for t in np.linspace(0, 1, 3 if GROB[0] else 5)]
    return pts
def platte(umriss, dicke, ebene='xy', fase=0.004):
    """Ausgeschnittene Platte (konvexer oder sternförmiger Umriss [(u, v)]) mit Fase, Mitte bei 0."""
    u = np.array(umriss, float); c = u.mean(0); d = u - c; l = np.linalg.norm(d, axis=1, keepdims=True); inn = c + d * (1 - fase / np.maximum(l, fase * 2)); h = dicke / 2; R = [(np.repeat(c[None], len(u), 0), h), (inn, h), (u, h - fase), (u, -h + fase), (inn, -h), (np.repeat(c[None], len(u), 0), -h)]
    P = np.array([[(*q, w) for q in r] for r, w in R]); m = gitter(P, zu_v=True, winkel=30); a = m.v[m.t[:]]; 
    if (np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]) * (a.mean(1) - [*c, 0])).sum() < 0: m = m.wende()
    if ebene == 'zy': m = Netz(m.v[:, [2, 1, 0]], m.t[:, ::-1].copy(), n=m.d['n'][:, [2, 1, 0]])
    if ebene == 'xz': m = Netz(m.v[:, [0, 2, 1]], m.t[:, ::-1].copy(), n=m.d['n'][:, [0, 2, 1]])
    return m

# ---------- Umgebungsverdeckung ----------
def ao(teile, strahlen=96, weit=0.7, boden=True, staerke=1.0, extra=()):
    """Verdeckung je Punkt, gegen alle Teile zusammen gerechnet. Schreibt d['ao']."""
    import trimesh
    from trimesh.ray.ray_pyembree import RayMeshIntersector
    alle = Netz.summe([Netz(m.v, m.t) for m in (*teile, *extra)]); V, T = alle.v, alle.t
    if boden: k = len(V); V = np.concatenate([V, [[-6, 0, -6], [6, 0, -6], [6, 0, 6], [-6, 0, 6]]]); T = np.concatenate([T, [[k, k + 2, k + 1], [k, k + 3, k + 2]]])
    R = RayMeshIntersector(trimesh.Trimesh(V, T, process=False)); rng = np.random.default_rng(1); i = np.arange(strahlen) + 0.5; ph = np.pi * (1 + 5 ** 0.5) * i; co = np.sqrt(1 - i / strahlen); si = np.sqrt(i / strahlen); L = np.stack([np.cos(ph) * si, np.sin(ph) * si, co], 1)
    for m in teile:
        n = m.d['n']; h = np.where(np.abs(n[:, :1]) > 0.8, [[0., 1, 0]], [[1., 0, 0]]); u = np.cross(n, h); u /= np.linalg.norm(u, axis=1, keepdims=True); w = np.cross(n, u); acc = np.zeros(len(m.v))
        for l in L:
            D = u * l[0] + w * l[1] + n * l[2]; O = m.v + n * 0.0025; loc, ri, _ = R.intersects_location(O, D, multiple_hits=False); dist = np.full(len(m.v), 1e9); dist[ri] = np.linalg.norm(loc - O[ri], axis=1); acc += np.clip(dist / weit, 0, 1) ** 0.6
        m.d['ao'] = 1 - staerke * (1 - acc / strahlen)

# ---------- GLB ----------
def glb(pfad, netze, extras=None):
    """Schreibt benannte Netze, verlustfrei gepackt (KHR_meshopt_compression, spart mehr als die Hälfte). POSITION float32 auf 1/16384 m gerundet, NORMAL int16, COLOR_0 = Farbe + AO (rgba8), _MR = Rauheit/Metall/Leuchtart/Stärke (rgba8)."""
    B = bytearray(); views, acc, meshes, nodes = [], [], [], []; roh = [0]; mo.encode_vertex_version(1); mo.encode_index_version(1)
    def add(a, ct, ty, norm=False, ziel=34962, mm=False):
        while len(B) % 4: B.append(0)
        ecken = ziel == 34962; gr = a.strides[0]; k = mo.encode_vertex_buffer(a, len(a), gr) if ecken else mo.encode_index_buffer(a.astype(np.uint32), len(a)); o = len(B); B.extend(k); ro = roh[0]; roh[0] += a.nbytes + -a.nbytes % 4
        views.append({'buffer': 1, 'byteOffset': ro, 'byteLength': a.nbytes, 'target': ziel, **({'byteStride': gr} if ecken else {}), 'extensions': {'KHR_meshopt_compression': {'buffer': 0, 'byteOffset': o, 'byteLength': len(k), 'byteStride': gr, 'count': len(a), 'mode': 'ATTRIBUTES' if ecken else 'TRIANGLES'}}}); d = {'bufferView': len(views) - 1, 'componentType': ct, 'count': len(a), 'type': ty}
        if norm: d['normalized'] = True
        if mm: d['min'] = a.min(0).tolist(); d['max'] = a.max(0).tolist()
        acc.append(d); return len(acc) - 1
    for name, m in netze.items():
        n = len(m.v); t = m.t.astype(np.uint32).ravel().copy(); o = np.zeros_like(t); mo.optimize_vertex_cache(o, t.copy(), len(t), n)
        u, erst = np.unique(o, return_index=True); folge = u[np.argsort(erst)]; neu = np.empty(n, np.uint32); neu[folge] = np.arange(len(folge)); m = Netz(m.v[folge], neu[o].reshape(-1, 3), **{k: x[folge] for k, x in m.d.items()}); n = len(m.v); m.v = np.round(m.v * 16384) / 16384   # Punkte in Zeichenreihenfolge
        N = np.zeros((n, 4), np.int16); N[:, :3] = np.round(np.clip(m.d['n'], -1, 1) * 32767); at = {'POSITION': add(m.v.astype(np.float32), 5126, 'VEC3', mm=True), 'NORMAL': add(N, 5122, 'VEC3', True)}
        aoo = m.d.get('ao', np.ones(n)); f = m.d.get('farbe', np.ones((n, 3))); at['COLOR_0'] = add(np.round(np.clip(np.concatenate([f, aoo[:, None]], 1), 0, 1) * 65535).astype(np.uint16), 5123, 'VEC4', True)
        if 'mr' in m.d: at['_MR'] = add(np.round(np.clip(m.d['mr'], 0, 1) * 255).astype(np.uint8), 5121, 'VEC4', True)
        if 'dekor' in m.d: at['_DEKOR'] = add(np.round(np.clip(m.d['dekor'], 0, 1) * 255).astype(np.uint8), 5121, 'VEC4', True)
        idx = m.t.ravel().astype(np.uint16 if n < 65536 else np.uint32); meshes.append({'name': name, 'primitives': [{'attributes': at, 'indices': add(idx, 5123 if n < 65536 else 5125, 'SCALAR', ziel=34963)}]}); nodes.append({'mesh': len(meshes) - 1, 'name': name})
    while len(B) % 4: B.append(0)
    J = {'asset': {'version': '2.0', 'generator': 'Loopline kern.py'}, 'extensionsUsed': ['KHR_mesh_quantization', 'KHR_meshopt_compression'], 'extensionsRequired': ['KHR_mesh_quantization', 'KHR_meshopt_compression'], 'scene': 0, 'scenes': [{'nodes': list(range(len(nodes))), 'extras': extras or {}}], 'nodes': nodes, 'meshes': meshes, 'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': len(B)}, {'byteLength': roh[0], 'extensions': {'KHR_meshopt_compression': {'fallback': True}}}]}
    j = json.dumps(J, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    with open(pfad, 'wb') as f: f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(B)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(B), 0x004E4942) + bytes(B))
    return {k: len(m.t) for k, m in netze.items()}

def fluegel(zs, x, y, tiefe, dick=.12, winkel=0., woelb=.05, n=9, deckel=True):
    """Tragflächenprofil entlang z, Nase bei (x, y) nach vorn, `tiefe` nach hinten; winkel in Grad, positiv = Hinterkante hoch.
    x, y, tiefe, winkel dürfen Listen passend zu zs sein."""
    zs = np.asarray(zs, float); k = len(zs); x, y, tiefe, winkel = (np.broadcast_to(a, (k,)).astype(float) for a in (x, y, tiefe, winkel)); t = (1 - np.cos(np.linspace(0, np.pi, n))) / 2
    d = dick * (1.48 * np.sqrt(t) - .63 * t - 1.76 * t ** 2 + 1.42 * t ** 3 - .46 * t ** 4); m = -woelb * 4 * t * (1 - t); u = np.concatenate([t[::-1], t[1:]]); v = np.concatenate([(m + d / 2 + .004)[::-1], (m - d / 2 - .004)[1:]]); P = []
    for i in range(k): a = np.radians(winkel[i]); P.append(np.stack([x[i] - tiefe[i] * (u * np.cos(a) + v * np.sin(a)), y[i] + tiefe[i] * (u * np.sin(a) + v * np.cos(a)), 0 * u + zs[i]], 1))
    if deckel: P.append(np.repeat(P[-1].mean(0)[None], len(u), 0))
    m = gitter(P, zu_v=True, winkel=40); o = m.v[m.t[:, 1]] - m.v[m.t[:, 0]]; f = np.cross(o, m.v[m.t[:, 2]] - m.v[m.t[:, 0]]); oben = m.v[m.t].mean(1)[:, 1] > y.mean() + (m.v[:, 1].max() - m.v[:, 1].min()) * .8; return m if f[oben, 1].sum() > 0 else m.wende()
def strich(punkte, breite):
    """Linienzug als Ausschnitt (innen < 0), für Zahlen und Schwünge."""
    q = np.array(punkte, float)
    def f(u, v):
        best = np.full(np.shape(u), 1e9)
        for a, b in zip(q[:-1], q[1:]): d = b - a; t = np.clip(((u - a[0]) * d[0] + (v - a[1]) * d[1]) / max(d @ d, 1e-12), 0, 1); best = np.minimum(best, np.hypot(u - a[0] - t * d[0], v - a[1] - t * d[1]))
        return best - breite / 2
    return f
def ziffern(text, hoehe):
    """Startnummer um (0, 0), eigene einfache Ziffernform."""
    b = lambda cx, cy, r, a0, a1, n=9: [(cx + r * np.cos(np.radians(a)), cy + r * np.sin(np.radians(a))) for a in np.linspace(a0, a1, n)]
    Z = {'2': [b(0, .24, .22, 170, -35, 10) + [(-.22, -.46), (.24, -.46)]], '7': [[(-.23, .46), (.23, .46), (-.06, -.46)]], '1': [[(-.14, .30), (.04, .46), (.04, -.46)]], '3': [b(0, .23, .22, 150, -80, 9) + b(0, -.22, .24, 80, -150, 9)], '4': [[(.12, -.46), (.12, .46), (-.24, -.18), (.26, -.18)]], '8': [b(0, .24, .20, 0, 360, 13), b(0, -.22, .23, 0, 360, 13)]}
    l = []; s = hoehe
    for i, c in enumerate(text): l += [strich([((x + (i - (len(text) - 1) / 2) * .66) * s, y * s) for x, y in z], .155 * s) for z in Z[c]]
    return lambda u, v: np.minimum.reduce([f(u, v) for f in l])

def feldteil(F, lo, hi, h, fehler, halb=False):
    """Kleines Freiformteil (Sitz, Spiegel …) direkt als fertiges, vereinfachtes Netz."""
    f = Form(F); return einfach(f.netz(lo, hi, h, halb), fehler, f, 4)
def rbox(x, y, z, m, g, r):
    """Feld eines runden Quaders: Mitte m, halbe Größe g, Radius r."""
    q = [np.abs(a - c) - (b - r) for a, c, b in zip((x, y, z), m, g)]; return np.sqrt(sum(np.maximum(a, 0) ** 2 for a in q) + 1e-12) + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - r
def kapsel(x, y, z, a, b, r):
    a, b = np.array(a, float), np.array(b, float); d = b - a; t = np.clip(((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / (d @ d), 0, 1); return np.sqrt((x - a[0] - t * d[0]) ** 2 + (y - a[1] - t * d[1]) ** 2 + (z - a[2] - t * d[2]) ** 2 + 1e-12) - r
def versatz(m, d): k = m.kopie(); k.v = k.v + k.d['n'] * d; return k

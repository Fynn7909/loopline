"""Rallye-Auto: die Freiform. Kurzer, hoher Kompaktwagen mit steiler Heckklappe, kurzen Überhängen und kastig ausgestellten Kotflügeln."""
import numpy as np
from kern import kurve, smax, smin, stufe, glocke, Form

XV, XH, RV, RH = 1.27, -1.25, 0.348, 0.348
BV, BH = 0.400, 0.400

mitte = kurve([(2.1, .70), (1.9, .790), (1.6, .865), (1.2, .920), (.9, .950), (.3, .955), (-.6, .965), (-1.4, .970), (-1.75, .955), (-2.1, .89)], .07)
kamm = kurve([(2.1, .72), (1.9, .815), (1.6, .905), (1.25, .955), (.9, .958), (.3, .955), (-.6, .965), (-1.25, 1.0), (-1.7, .985), (-2.1, .91)], .09)
kamm_z = kurve([(2.1, .60), (1.6, .70), (1.2, .74), (0, .74), (-1.2, .74), (-2.1, .70)], .12)
breit = kurve([(2.1, .80), (1.7, .842), (1.2, .855), (.4, .850), (-.4, .852), (-1.2, .868), (-1.7, .860), (-2.1, .82)], .10)
linie = kurve([(2.1, .70), (1.2, .765), (.4, .800), (-.6, .835), (-1.4, .870), (-2.1, .89)], .10)
dachlinie = kurve([(1.5, .66), (1.25, .815), (1.0, .975), (.75, 1.140), (.48, 1.305), (.25, 1.405), (0, 1.452), (-.4, 1.470), (-.9, 1.458), (-1.35, 1.425), (-1.8, 1.375), (-2.2, 1.33)], .06)
kabine_z = kurve([(1.4, .58), (1.0, .695), (.5, .755), (0, .770), (-.6, .768), (-1.2, .745), (-1.7, .700), (-2.1, .65)], .10)
vorn_prof = kurve([(.10, -.16), (.20, -.045), (.28, .0), (.42, .020), (.54, .014), (.60, -.010), (.68, -.032), (.76, -.062), (.84, -.125), (.95, -.25)], .018)
heck_prof = kurve([(1.10, .02), (1.0, .0), (.92, .010), (.80, .022), (.70, .016), (.62, -.018), (.50, -.036), (.36, -.028), (.28, .01), (.18, .10), (.05, .24)], .016)

def oben(x, z): k = glocke((z - kamm_z(x)) / .20); return mitte(x) + (kamm(x) - mitte(x)) * k - .045 * z * z
def breiter(x, y):
    """Kotflügelverbreiterung: kastig aufgesetzt, mit klarer Kante rund um das Rad, nach unten in Stoßfänger und Schweller auslaufend."""
    s = 0
    for ax, ay, r, w in ((XV, RV, BV, .084), (XH, RH, BH, .088)): d = np.sqrt((x - ax) ** 2 + ((y - ay) * 1.02) ** 2 + 1e-6); s = s + w * (1 - stufe(r + .040, r + .105, d)) + .018 * (1 - stufe(r, r + .30, d))
    return s
def seite(x, y):
    u = y - linie(x); s = breit(x) - 1.1 * np.where(u > 0, u * u, 0) - .10 * np.where(u < 0, u * u, 0)
    s = s - .026 * stufe(.003, .045, -u) * (1 - stufe(.08, .34, -u)) * stufe(1.1, .7, np.abs(x))
    return s + breiter(x, y) + .035 * stufe(.06, .13, .34 - y) * stufe(1.05, .85, np.abs(x)) + .055 * stufe(1.55, 1.85, x) * stufe(.66, .52, y) + .050 * stufe(-1.55, -1.8, x) * stufe(.74, .60, y)
def vorn(y, z): return 2.005 + vorn_prof(y) - .10 * z * z - .17 * (z / .9) ** 4
def hinten(y, z): return -1.93 + heck_prof(y) + .06 * z * z + .10 * (z / .9) ** 4
def hutze(x, y, z):
    """Dachhutze: vorn offen."""
    h = dachlinie(x) + .082 * stufe(-.78, -.30, x); return smax(smax(y - h + .4 * z * z, z - .170 - .05 * (x + .2), .030), np.maximum(x + .10 + .35 * (y - 1.50), np.maximum(-.80 - x, 1.38 - y)), .012)
def rumpf(x, y, z):
    z = np.abs(z); a = smax((y - oben(x, z)) * .95, z - seite(x, y), .12)
    a = smax(a, x - vorn(y, z), .085); a = smax(a, hinten(y, z) - x, .07); return smax(a, .150 + .08 * stufe(-1.5, -1.95, x) + .05 * stufe(1.7, 2.0, x) - y, .04)
def dach_f(x, y, z): return (y - dachlinie(x + .20 * z * z) + .075 * z * z + .18 * z ** 4) * .90
def klappe_f(x, y, z): return -.80 * (x + 1.585) + .60 * (y - 1.38) + .055 * z * z
def kab_seite_f(x, y, z): u = y - .95; return (z - kabine_z(x) + .26 * u + .22 * u * u) * .95
def kabine(x, y, z): z = np.abs(z); return smax(smax(smax(dach_f(x, y, z), klappe_f(x, y, z), .075), kab_seite_f(x, y, z), .10), np.maximum(x - 1.4, .82 - y), .02)
def ohne_hutze(x, y, z): return smin(rumpf(x, y, z), kabine(x, y, z), .020)
def F(x, y, z): return smin(ohne_hutze(x, y, z), hutze(x, y, np.abs(z)), .025)
form = Form(F)

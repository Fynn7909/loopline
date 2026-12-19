"""Muscle-Car: die Freiform. Lange, fast ebene Haube, aufrechte Front, Hüftschwung über der Hinterachse, kurzes Heck mit Abrisskante."""
import numpy as np
from kern import kurve, smax, smin, stufe, glocke, Form

XV, XH, RV, RH = 1.40, -1.30, 0.350, 0.370
BV, BH = 0.396, 0.416

# --- Oberseite ---
mitte = kurve([(2.3, .765), (2.1, .795), (1.7, .835), (1.2, .865), (.6, .89), (0, .91), (-.8, .93), (-1.4, .94), (-1.8, .945), (-2.05, .965), (-2.3, 1.0)], .06)
kamm = kurve([(2.3, .790), (2.1, .825), (1.7, .865), (1.3, .885), (.8, .890), (.2, .893), (-.4, .91), (-.85, .955), (-1.25, .99), (-1.65, .985), (-2.0, .98), (-2.3, 1.0)], .09)
kamm_z = kurve([(2.2, .76), (1.3, .80), (.4, .80), (-.5, .79), (-1.25, .80), (-2.2, .76)], .12)
# --- Seite ---
breit = kurve([(2.3, .875), (1.9, .905), (1.4, .920), (.9, .900), (.3, .878), (-.25, .880), (-.75, .920), (-1.3, .958), (-1.8, .945), (-2.3, .90)], .10)
linie = kurve([(2.3, .655), (1.2, .675), (.3, .690), (-.4, .720), (-.9, .775), (-1.3, .80), (-2.3, .79)], .10)   # Kante: läuft vorn gerade, schwingt über das Hinterrad
mulde = kurve([(2.3, .012), (1.4, .014), (.7, .026), (0, .034), (-.45, .034), (-.85, .016), (-1.3, .006), (-2.3, .006)], .08)
# --- Kabine: weit hinten ---
dachlinie = kurve([(1.1, .60), (.60, .90), (.30, 1.075), (.02, 1.235), (-.18, 1.30), (-.45, 1.322), (-.75, 1.305), (-1.02, 1.235), (-1.35, 1.105), (-1.66, .965), (-2.0, .80)], .05)
kabine_z = kurve([(.9, .70), (.5, .765), (0, .785), (-.5, .785), (-.95, .755), (-1.4, .69), (-2.0, .58)], .10)
vorn_prof = kurve([(.05, -.22), (.18, -.12), (.28, -.055), (.36, -.005), (.41, .028), (.47, .030), (.52, -.002), (.60, -.004), (.70, .016), (.77, .030), (.84, .0), (.95, -.10)], .014)
heck_prof = kurve([(1.10, .02), (.985, -.045), (.955, -.040), (.90, .012), (.84, .030), (.70, .030), (.58, .022), (.53, -.012), (.46, -.018), (.40, .0), (.30, .05), (.18, .16), (.05, .30)], .012)

def oben(x, z):
    k = glocke((z - kamm_z(x)) / .20); y = mitte(x) + (kamm(x) - mitte(x)) * k - .030 * z * z
    return y + .020 * stufe(.46, .34, z + .05 * (x - 1.2)) * stufe(.50, .75, x) * stufe(2.25, 1.9, x)                # breite Wölbung auf der Haube
def seite(x, y):
    l = linie(x); u = y - l; s = breit(x) - .9 * np.where(u > 0, u * u, 0) - .16 * np.where(u < 0, u * u, 0)
    s = s - mulde(x) * stufe(.004, .052, l - y) * (1 - stufe(.10, .40, l - y))                                        # Kehle unter der Kante
    for ax, r in ((XV, BV), (XH, BH)):                                                                               # kantige Lippe um die Radhäuser
        ay = RV if ax > 0 else RH; d = np.sqrt((x - ax) ** 2 + (y - ay) ** 2 + 1e-6); s = s + .018 * glocke((d - r + .004) / .038)
    return s + .020 * stufe(.04, .12, .30 - y) * stufe(1.0, .8, np.abs(x - .05))
def vorn(y, z): return 2.215 + vorn_prof(y) - .045 * z * z - .10 * (z / .9) ** 6
def hinten(y, z): return -2.185 + heck_prof(y) + .035 * z * z + .09 * (z / .92) ** 6
def hutze(x, y, z):
    """Lufthutze: vorn offen, läuft nach hinten in die Haube."""
    h = .885 + .055 * stufe(.62, 1.05, x); return smax(smax(y - h - .012 * (1 - (z / .25) ** 2), z - .235 - .02 * (x - 1.0), .035), np.maximum(x - 1.46 + .25 * (y - .9), np.maximum(.62 - x, .80 - y)), .012)
def rumpf(x, y, z):
    z = np.abs(z); a = smax((y - oben(x, z)) * .97, z - seite(x, y), .095)
    a = smax(a, x - vorn(y, z), .060); a = smax(a, hinten(y, z) - x, .040); return smax(a, .150 + .06 * stufe(-1.75, -2.2, x) - y, .04)
def dach_f(x, y, z): return (y - dachlinie(x + .16 * z * z) + .10 * z * z + .25 * z ** 4) * .92
def kab_seite_f(x, y, z): u = y - .92; return (z - kabine_z(x) + .40 * u + .25 * u * u) * .92
def kabine(x, y, z): z = np.abs(z); return smax(smax(dach_f(x, y, z), kab_seite_f(x, y, z), .085), np.maximum(x - 1.0, np.maximum(-2.0 - x, .80 - y)), .02)
def unterbau(x, y, z): return smin(rumpf(x, y, z), hutze(x, y, np.abs(z)), .030)
def F(x, y, z): return smin(unterbau(x, y, z), kabine(x, y, z), .016 + .10 * stufe(-.8, -1.3, x))
form = Form(F)

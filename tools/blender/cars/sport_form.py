"""Sportwagen: die Freiform (Maße in Metern). Alles, was die Silhouette und die Flächen bestimmt, steht hier."""
import numpy as np
from kern import kurve, smax, smin, stufe, glocke, Form

XV, XH, RV, RH = 1.30, -1.28, 0.342, 0.358      # Achsen, Radradien
BV, BH = 0.388, 0.404                            # Radien der Radhausausschnitte

# --- Oberseite: Mittellinie, Kotflügelkamm ---
mitte = kurve([(2.25, .40), (2.0, .515), (1.6, .635), (1.3, .70), (.95, .765), (.6, .80), (0, .83), (-.6, .86), (-1.2, .885), (-1.7, .885), (-1.95, .895), (-2.12, .925), (-2.3, .95)], .07)
kamm = kurve([(2.25, .42), (2.0, .57), (1.65, .735), (1.3, .815), (.95, .815), (.5, .81), (0, .83), (-.5, .875), (-.9, .93), (-1.25, .95), (-1.6, .935), (-1.95, .91), (-2.15, .925), (-2.3, .945)], .09)
kamm_z = kurve([(2.2, .64), (1.3, .72), (.4, .74), (-.5, .74), (-1.25, .73), (-2.2, .66)], .12)
# --- Seite: halbe Breite auf Höhe der breitesten Stelle ---
breit = kurve([(2.25, .86), (1.75, .905), (1.3, .925), (.85, .905), (.35, .872), (-.2, .868), (-.65, .905), (-1.2, .945), (-1.7, .935), (-2.25, .88)], .10)
breit_y = kurve([(2.2, .48), (1.3, .56), (0, .58), (-1.2, .62), (-2.2, .62)], .12)
linie = kurve([(1.1, .50), (.6, .565), (0, .635), (-.5, .69), (-1.0, .73)], .10)     # Charakterlinie der Tür
mulde = kurve([(1.2, 0), (.85, 0), (.4, .022), (-.1, .042), (-.5, .052), (-.8, .03), (-1.0, 0), (-1.3, 0)], .08)
# --- Kabine ---
dachlinie = kurve([(1.5, .60), (1.15, .755), (.75, .925), (.35, 1.09), (.08, 1.155), (-.2, 1.168), (-.5, 1.145), (-.9, 1.075), (-1.3, .985), (-1.7, .905), (-2.1, .84)], .07)
kabine_z = kurve([(1.5, .50), (1.1, .66), (.7, .755), (.2, .79), (-.3, .785), (-.8, .715), (-1.3, .60), (-1.8, .46), (-2.2, .33)], .10)
heck_prof = kurve([(1.05, .03), (.93, .0), (.87, .005), (.80, .055), (.70, .085), (.60, .07), (.50, .03), (.42, .02), (.33, .05), (.2, .17), (.05, .30)], .012)

def oben(x, z):
    k = glocke((z - kamm_z(x)) / .23); return mitte(x) + .03 * stufe(.0, .3, .3 - z) * 0 + (kamm(x) - mitte(x)) * k - .035 * z * z
def seite(x, y):
    u = y - breit_y(x); s = breit(x) - .55 * u * u - .5 * u ** 3
    l = linie(x); m = mulde(x); s = s - m * stufe(0, .075, l - y) * (1 - .9 * stufe(.12, .42, l - y))      # Mulde unter der Linie
    for ax, r in ((XV, BV), (XH, BH)):                                                                           # feiner Wulst um die Radhäuser
        ay = RV if ax > 0 else RH; d = np.sqrt((x - ax) ** 2 + (y - ay) ** 2 + 1e-6); s = s + .012 * glocke((d - r - .005) / .045)
    return s + .03 * stufe(0, .16, .30 - y) * glocke((x - .05) / .62)                                        # Schweller nach außen
def vorn(y, z):
    u = y - .33; return 2.20 - .05 * z * z - .42 * (z / .92) ** 4 - 1.5 * np.where(u > 0, u * u, 0) - .25 * np.where(u < 0, u * u, 0)
def hinten(y, z): return -2.175 + .05 * z * z + .20 * (z / .92) ** 4 + heck_prof(y)

def rumpf(x, y, z):
    z = np.abs(z); a = smax((y - oben(x, z)) * .97, z - seite(x, y), .19)
    a = smax(a, x - vorn(y, z), .17); a = smax(a, hinten(y, z) - x, .045 + .10 * stufe(.55, .9, z)); return smax(a, .105 + .085 * stufe(-1.65, -2.15, x) - y, .04)
def dach_f(x, y, z): return (y - dachlinie(x + .30 * z * z) + .13 * z * z) * .95
def kab_seite_f(x, y, z): u = y - .84; return (z - kabine_z(x) + .46 * u + .35 * u * u) * .9
def kabine(x, y, z): z = np.abs(z); return smax(smax(dach_f(x, y, z), kab_seite_f(x, y, z), .11), np.maximum(x - 1.5, np.maximum(-2.0 - x, .73 - y)), .02)
def F(x, y, z): return smin(rumpf(x, y, z), kabine(x, y, z), .014 + .20 * stufe(-.55, -1.25, x))
form = Form(F)

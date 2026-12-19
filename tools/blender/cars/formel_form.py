"""Formel-Rennwagen: die Freiform des Rumpfs (Nase und Wanne, Seitenkästen, Motorhaube mit Airbox). Flügel, Räder und Aufhängung sind Anbauteile."""
import numpy as np
from kern import kurve, smax, smin, stufe, glocke, Form

XV, XH, RV, RH = 1.55, -1.48, 0.345, 0.358
# --- Nase und Wanne ---
deckel = kurve([(2.35, .255), (2.2, .290), (1.9, .375), (1.5, .480), (1.1, .560), (.75, .612), (.4, .632), (0, .640), (-.5, .660), (-1.0, .60), (-2.1, .36)], .08)
kiel = kurve([(2.35, .195), (2.1, .200), (1.7, .215), (1.2, .190), (.7, .150), (-2.1, .150)], .10)
halb = kurve([(2.35, .078), (2.1, .098), (1.7, .134), (1.2, .200), (.75, .280), (.3, .335), (-.2, .350), (-.6, .330), (-1.0, .26), (-1.6, .16), (-2.1, .11)], .10)
# --- Seitenkästen ---
kasten_z = kurve([(.5, .60), (.25, .655), (-.15, .675), (-.55, .640), (-.95, .500), (-1.35, .310), (-1.8, .18)], .10)
kasten_y = kurve([(.5, .585), (.2, .590), (-.2, .575), (-.6, .520), (-1.0, .420), (-1.4, .310), (-1.8, .25)], .10)
# --- Motorhaube ---
haube_y = kurve([(-.3, .985), (-.6, .990), (-.80, .965), (-1.1, .860), (-1.45, .680), (-1.75, .520), (-2.1, .40)], .07)

def wanne(x, y, z): return smax(smax(smax(y - deckel(x) + .30 * z * z, kiel(x) - y, .05), z - halb(x) + .35 * np.maximum(.30 - y, 0) ** 1.5, .10), np.maximum(x - 2.27 + 3 * (y - .24) ** 2 + 4 * z * z, -1.93 - x), .05)
def seitenkasten(x, y, z):
    u = stufe(.40, .18, y); return smax(smax(smax(y - kasten_y(x) + .22 * (z - .35) ** 2, z - kasten_z(x) + .15 * u * stufe(-1.1, -.2, x), .10), x - .37 + .30 * (z - .34) - .25 * (y - .45), .045), np.maximum(-1.75 - x, .135 - y), .04)
def haube(x, y, z):
    t = np.maximum(haube_y(x) - y, 0); return smax(smax(z - .068 - .28 * t - .25 * t * t, y - haube_y(x) + .6 * z * z, .07), np.maximum(x + .515 + .22 * (y - .70), np.maximum(-1.95 - x, .25 - y)), .025)
def F(x, y, z): z = np.abs(z); return smin(smin(wanne(x, y, z), seitenkasten(x, y, z), .10), haube(x, y, z), .09)
form = Form(F)

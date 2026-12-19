"""Baut den Sportwagen: sh lauf.sh sport.py [hoch mittel niedrig]. Hier stehen nur Ausschnitte und Anbauteile dieses Autos, der Rest ist bau.py."""
import sys
from sport_form import *
from kern import *
from bau import *

AUGE = (0.05, 1.065, -0.36); LENK = (.42, .685, -.36)
RAEDER = [[XV, RV, .785, 1, 1], [XH, RH, .79, RH / RV, 1.16]]; RADHAUS = [(XV, RV, BV, .915), (XH, RH, BH, .93)]

# ---------- Ausschnitte (u = Abstand zur Kante, innen < 0) ----------
def g_frontscheibe(p): x, y, z = p.T; return smax(smax(kab_seite_f(x, y, z) + .038, .245 - (x + .30 * z * z), .05), .010 - rumpf(x, y, z), .02)
def g_seite(p): x, y, z = p.T; return smax(smax(smax(dach_f(x, y, z) + .050 - .020 * stufe(0, .5, x), (-.80 + .75 * (y - .84)) - x, .05), .012 - rumpf(x, y, z), .02), .3 - z, .01)
def g_heck(p): x, y, z = p.T; return smax(smax(x + .50 + .25 * z * z, z - (.50 + .16 * (x + .5)), .07), np.maximum(-1.02 - x, .7 - y), .05)
def g_lamellen(p): x, y, z = p.T; return smax(smax(x + 1.06, z - (.475 + .16 * (x + .5)), .05), np.maximum(-1.70 - x, .7 - y), .06)
_li = vieleck([(2.30, .47, .01), (2.30, .95, .05), (1.90, .835, .05), (1.50, .845, .010), (1.68, .765, .10), (1.90, .63, .10)]); g_licht = lambda p: smax(_li(vx(p), vz(p)), .515 + .10 * (1.95 - vx(p)) - vy(p), .03)
_gm = vieleck([(-.5, .315), (.40, .315, .03), (.47, .18, .03), (-.5, .18)]); _ga = vieleck([(.55, .375, .03), (.80, .425, .05), (.83, .20, .04), (.60, .18, .03)])
g_grill = lambda p: np.maximum(_gm(vz(p), vy(p)), 1.5 - vx(p)); g_luft = lambda p: np.maximum(_ga(vz(p), vy(p)), 1.66 - vx(p))
_se = vieleck([(-.50, .685, .015), (-.655, .35, .035), (-.80, .34, .03), (-.855, .50, .06), (-.905, .695, .03)]); g_einlass = lambda p: np.maximum(_se(vx(p), vy(p)), .5 - vz(p))
_rl = vieleck([(-.5, .795), (.60, .795, .2), (.95, .815, .01), (.95, .745, .01), (.60, .715, .2), (-.5, .715)]); g_rueck = lambda p: np.maximum(_rl(vz(p), vy(p)), vx(p) + 1.80)
_hp = vieleck([(-.5, .655), (.56, .655, .04), (.66, .50, .05), (.60, .40, .04), (-.5, .40)]); g_heckfeld = lambda p: np.maximum(_hp(vz(p), vy(p)), vx(p) + 1.7)
unten = kurve([(2.25, .155), (1.7, .165), (.95, .205), (.2, .205), (-.5, .215), (-.9, .24), (-1.7, .315), (-2.25, .345)], .06); g_unten = lambda p: vy(p) - unten(vx(p))
_tu = vieleck([(.80, .848), (.80, .80, .04), (.70, .70, .10), (.60, .255, .05), (-.40, .262, .07), (-.47, .60, .2), (-.36, .93)]); g_tuer = lambda p: np.maximum(_tu(vx(p), vy(p)), .5 - vz(p))
_ha = vieleck([(2.6, -.4), (2.6, .46), (1.75, .50, .2), (1.2, .58, .2), (.5, .70), (.5, -.4)]); g_haube = lambda p: np.maximum(_ha(vx(p), vz(p)), .5 - vy(p))
g_stoss = lambda p: np.maximum(vy(p) - (.60 - .10 * (vx(p) - 1.62)), 1.45 - vx(p))
g_stossh = lambda p: np.maximum(vy(p) - (.64 - .17 * (vx(p) + 1.66)), vx(p) + 1.5)
_mo = vieleck([(-.7, -.4), (-.7, .60), (-1.0, .535, .1), (-1.82, .42, .07), (-1.82, -.4)]); g_motor = lambda p: np.maximum(_mo(vx(p), vz(p)), .7 - vy(p))

def bau(st):
    a = Auto('sport', form, st, auge=AUGE, lenkrad=LENK, raeder=RAEDER, radhaus=RADHAUS); niedrig = a.niedrig
    haut = form.netz((-2.3, .07, 0), (2.3, 1.22, 1.0), a.fein)
    # 1. Öffnungen aus der Haut nehmen
    schwarz, P = schnitt(schnitt(haut, a.g_rad)[1], g_unten); raus = {}
    for g in (g_frontscheibe, g_seite, g_heck, g_lamellen, g_licht, g_grill, g_luft, g_einlass, g_rueck, g_heckfeld): raus[g], P = schnitt(P, g)
    # 2. Lackteile mit Fugen
    a.lackteile(haut, P, (g_tuer, g_stoss, g_haube, g_motor, g_stossh), (g_frontscheibe, g_seite, g_heck), list(raus))
    # 3. Scheiben, dazwischen der schwarze Steg der B-Säule
    a.scheibe(raus[g_frontscheibe], g_frontscheibe, .022, .30); a.scheibe(raus[g_heck], g_heck, .022, .45)
    bs = lambda p: np.abs(vx(p) + .335 - .18 * (vy(p) - .84)) - .022; steg, seit = schnitt(raus[g_seite], bs); a.scheibe(seit, lambda p: np.maximum(g_seite(p), -bs(p)), .014, .38); a.teile.append(a.S(steg).mat(SCHWARZ, .18))
    # 4. Motorabdeckung: Lamellen über dunklem Schacht
    lam = raus[g_lamellen]; a.mulde(lam, .012 if niedrig else .085, (0x0a0a0b, .6), (0x101113, .7))
    for i in range(0 if niedrig else 6):
        x0 = -1.085 - i * .100; q = schnitt(lam, lambda p: np.maximum(np.maximum(vx(p) - x0, x0 - .066 - vx(p)), g_lamellen(p) + .006))[0]
        if not len(q.t): continue
        q = a.S(q, 2); q.v[:, 1] += -.042 * (x0 - q.v[:, 0]) / .066 + .006; a.teile += [q.mat(0x15171a, .35), kante(q, .002, .012, 1).mat(0x15171a, .35)]   # Lamellen kippen: hinten tiefer
    # 5. Scheinwerfer
    licht = raus[g_licht]; q = a.mulde(licht, .060, (0x08090a, .35), (0x15171b, .3, .3), 2); a.deckglas(q, 0xffffff, .02, .07)
    sig = lambda p: np.maximum(np.maximum(g_licht(p) + .010, -(g_licht(p) + .020)), vy(p) - (.545 + .13 * (1.95 - vx(p)) + .06 * stufe(.6, .8, vz(p)))); a.leuchtband(schnitt(licht, sig)[0], .016, 0xe8eef5, 5)
    for i, l in enumerate(((1.925, .680, .033), (1.845, .745, .030), (1.755, .785, .025))): a.strahler(*l, -14 - 9 * i)
    # 6. Lufteinlässe
    luft, ein = raus[g_luft], raus[g_einlass]; a.schacht(raus[g_grill], .12, (-1, 0, 0), .045); a.schacht(luft, .12, (-1, 0, -.05), .05); a.schacht(ein, .13, (-.75, 0, -.66), .055); a.schacht(raus[g_heckfeld], .07, (1, 0, 0), .03)
    if not niedrig:
        for yy in (.265, .335): a.leitblech(luft, lambda p: np.maximum(np.abs(vy(p) - yy - .10 * (vz(p) - .7)) - .006, g_luft(p)), (-.010, 0, 0), (-1, 0, 0))
        a.leitblech(ein, lambda p: np.maximum(np.abs(vx(p) + .70 - .30 * (vy(p) - .5)) - .007, g_einlass(p)), (0, 0, -.012), (-.6, 0, -.8))
    # 7. Rückleuchte: durchgehendes Band
    q = a.mulde(raus[g_rueck], .045, (0x160203, .4), (0x120203, .4)); a.deckglas(q, 0x5a0508, .04, .55); a.leuchtband(schnitt(raus[g_rueck], lambda p: g_rueck(p) + .017)[0], .012, 0xff1408, 2)
    # 8. Schwarzer Unterbau in Sichtkohlefaser
    q = a.S(schwarz, 2.5); a.teile += [q.mat(0x17181b, .32, 0, 7), kante(q, .003, .015, 1, wahl=lambda p: np.abs(g_unten(p)) < .004).mat(SCHWARZ, .4), kante(q, .006, .03, 1, wahl=lambda p: np.abs(a.g_rad(p)) < .004, richtung=richtung((0, 0, -1))).mat(SCHWARZ, .5)]
    anbau(a); a.innenraum(P, kabine_z, lambda p: np.maximum(.004 - rumpf(*p.T), np.maximum(-.60 - vx(p), .72 - vy(p)))); a.rahmen(g_frontscheibe, g_seite); a.fertig()

def anbau(a):
    e = a.je(.0005, .0020, .010); a.radhaeuser()
    z = np.linspace(0, .86, a.je(18, 8, 8)); x = vorn(.12, z) + .030 - .05 * stufe(.7, .9, z); a.schwert([[(u - d, y, v) for u, v in zip(x, z)] for d, y in ((.30, .122), (.0, .115), (-.004, .110), (0, .103), (.30, .100))])                        # Frontlippe
    x = np.linspace(.86, -.84, a.je(14, 6, 6)); zo = seite(x, .16 * np.ones_like(x)) + .018 * np.sin(np.pi * np.linspace(0, 1, len(x))) ** .5; a.schwert([[(u, y, v - d) for u, v in zip(x, zo)] for d, y in ((.16, .124), (.004, .118), (0, .112), (.004, .105), (.16, .102))])   # Schweller
    for zf in (.12, .30, .48) if not a.niedrig else (): a.teile.append(platte([(-1.98, .26), (-2.03, .15), (-2.00, .118), (-1.64, .096), (-1.62, .13)], .010).schieb(z=zf).mat(SCHWARZ, .35))   # Diffusor
    a.endrohr(-2.135, .500, .105); a.fuehrungsstift(XV); a.mitte.append(kasten(-2.155, -2.12, .345, .372, -.05, .05, .006, 1).mat(0xff1408, .35, 0, 2, .7)); a.wischer(((1.03, -.10), (.80, .50)), ((.985, -.52), (1.005, .02)))
    # Außenspiegel
    def sp(X, Y, Z): return smax((np.abs((X - .505) / .125) ** 2.2 + np.abs((Y - .935 - .10 * (Z - .88)) / (.060 - .10 * (.88 - Z))) ** 2.6 + np.abs((Z - .868) / .100) ** 2.8 + 1e-9) ** .42 * .065 - .065, .465 + .10 * (Z - .87) - X, .012)
    glasrand = lambda p: np.sqrt(np.abs((vy(p) - .935 - .10 * (vz(p) - .88)) / (.050 - .10 * (.88 - vz(p)))) ** 2.6 + np.abs((vz(p) - .868) / .088) ** 2.8) - 1
    m = feldteil(sp, (.42, .84, .74), (.68, 1.03, 1.0), .006, e * .6); gl, m = schnitt(m, lambda p: np.maximum(vx(p) - (.476 + .10 * (vz(p) - .87)), glasrand(p))); o, u = schnitt(m, lambda p: -(vy(p) - .915 - .10 * (vz(p) - .87))); a.lack.append(o); a.teile.append(u.mat(SCHWARZ, .25))
    if len(gl.t): a.teile.append(versatz(gl, -.002).mat(0xc8d2da, .03, 1))
    a.teile.append(rohr([(.56, .835, .775), (.545, .875, .815), (.53, .905, .85)], [.020, .014, .016], a.je(10, 6, 6), flach=1.5).mat(SCHWARZ, .25))

if __name__ == '__main__':
    for s in sys.argv[1:] or ('hoch', 'mittel', 'niedrig'): bau(s)

"""Baut das Muscle-Car: sh lauf.sh muscle.py [hoch mittel niedrig]. Form in muscle_form.py, Baukasten in bau.py."""
import sys
from muscle_form import *
from kern import *
from bau import *

AB = (-.50, .12); AUGE = (-.44, 1.195, -.36); LENK = (-.08, .805, -.36)
RAD = dict(R=.350, felge=.226, b=.25, speichen=5, art='klassik', farbe=0x3a3c40, farbe2=0xc6c9cd, ring=0xa81e18)
RAEDER = [[XV, RV, .785, 1, 1], [XH, RH, .790, RH / RV, 1.18]]; RADHAUS = [(XV, RV, BV, .91), (XH, RH, BH, .94)]
CHROM = (0xc9ccd0, .09, 1); HOLZ = 0x5c341a; LEDER = 0x4a2d1c

# ---------- Ausschnitte (g < 0 in der Öffnung) ----------
def g_frontscheibe(p): x, y, z = p.T; return smax(smax(kab_seite_f(x, y, z) + .040, -.085 - (x + .16 * z * z), .05), .010 - unterbau(x, y, z), .02)
def g_seite(p): x, y, z = p.T; return smax(smax(smax(dach_f(x, y, z) + .050, np.maximum((-.82 - .55 * (y - .92)) - x, x - .42), .04), .012 - rumpf(x, y, z), .02), .3 - z, .01)
def g_heck(p): x, y, z = p.T; return smax(smax(x + .94 + .10 * z * z, z - (.56 + .10 * (x + .9)), .06), np.maximum(-1.56 - x, .016 - rumpf(x, y, z)), .05)
_gr = vieleck([(-.5, .745), (.800, .738, .06), (.805, .530, .06), (-.5, .530)]); g_grill = lambda p: np.maximum(_gr(vz(p), vy(p)), 1.9 - vx(p))
_rl = vieleck([(-.5, .840), (.80, .840, .03), (.80, .700, .03), (-.5, .700)]); g_rueck = lambda p: np.maximum(_rl(vz(p), vy(p)), vx(p) + 1.90)
_hu = vieleck([(-.5, .937), (.205, .932, .02), (.210, .893, .015), (-.5, .888)]); g_hutze = lambda p: np.maximum(_hu(vz(p), vy(p)), np.maximum(1.40 - vx(p), vx(p) - 1.55))
_kh = vieleck([(-.5, .330), (.52, .330, .03), (.60, .215, .03), (-.5, .215)]); g_kuehl = lambda p: np.maximum(_kh(vz(p), vy(p)), 1.6 - vx(p))
g_stossv = lambda p: smax(np.abs(vy(p) - .437) - .055, 1.865 - vx(p), .07); g_stossh = lambda p: smax(np.abs(vy(p) - .490) - .062, vx(p) + 1.80, .07)
_ki = [vieleck([(a + .020, .665, .01), (a + .050, .665, .01), (a + .015, .525, .01), (a - .015, .525, .01)]) for a in (.90, .825, .75)]; g_kiemen = lambda p: np.maximum(np.minimum.reduce([k(vx(p), vy(p)) for k in _ki]), .5 - vz(p))
unten = kurve([(2.3, .175), (1.7, .19), (.95, .235), (-.9, .235), (-1.7, .27), (-2.3, .30)], .06); g_unten = lambda p: vy(p) - unten(vx(p))
_tu = vieleck([(.43, 1.02), (.43, .86, .03), (.40, .70, .2), (.40, .275, .06), (-.58, .275, .07), (-.66, .60, .25), (-.66, 1.02)]); g_tuer = lambda p: np.maximum(_tu(vx(p), vy(p)), .5 - vz(p))
_ha = vieleck([(2.115, -.4), (2.115, .725, .03), (1.2, .735, .2), (.66, .715, .03), (.70, -.4)]); g_haube = lambda p: np.maximum(_ha(vx(p), vz(p)), .6 - vy(p))
_kl = vieleck([(-1.70, -.4), (-1.70, .70, .04), (-2.085, .70, .02), (-2.085, -.4)]); g_klappe = lambda p: np.maximum(_kl(vx(p), vz(p)), .6 - vy(p))
VORSCHAU = dict(glas=[g_frontscheibe, g_seite, g_heck], dunkel=[g_grill, g_rueck, g_hutze, g_kuehl, g_kiemen])
def g_streifen(p): return np.maximum(np.abs(np.abs(p[:, 2]) - .150) - .088, .60 + .25 * (p[:, 0] < 0) - p[:, 1])

def bau(st):
    a = Auto('muscle', form, st, auge=AUGE, lenkrad=LENK, raeder=RAEDER, radhaus=RADHAUS, fehler=dict(hoch=.0010, mittel=.0034, niedrig=.0072)); niedrig = a.niedrig; a.extras = dict(anzeige='rund')
    haut = form.netz((-2.36, .07, 0), (2.36, 1.40, 1.0), a.fein)
    schwarz, P = schnitt(schnitt(haut, a.g_rad)[1], g_unten); raus = {}
    for g in (g_frontscheibe, g_seite, g_heck, g_grill, g_rueck, g_hutze, g_kuehl, g_stossv, g_stossh, *([] if niedrig else [g_kiemen])): raus[g], P = schnitt(P, g)
    a.lackteile(haut, P, (g_tuer, g_haube, g_klappe), (g_frontscheibe, g_seite, g_heck), list(raus))
    a.dekor(g_streifen)
    # Scheiben mit schmalen Chromleisten
    for g, r, al in ((g_frontscheibe, .020, .28), (g_heck, .020, .42)): a.scheibe(raus[g], g, r, al)
    bs = lambda p: np.abs(vx(p) + .405 - .10 * (vy(p) - .92)) - .014; steg, seit = schnitt(raus[g_seite], bs); a.scheibe(seit, lambda p: np.maximum(g_seite(p), -bs(p)), .012, .36); a.teile.append(a.S(steg).mat(*CHROM))
    if not niedrig:
        for g, k in ((g_seite, seit), (g_frontscheibe, raus[g_frontscheibe])): l = schnitt(k, lambda p: -(g(p) + .0075))[0]; a.huelle.append(versatz(a.S(l, 2), .0022).mat(*CHROM))
    # Stoßstangen: verchromte Bänder
    for g in (g_stossv, g_stossh): q = a.S(raus[g], 1.2); a.teile += [q.mat(*CHROM), kante(q, .004, .022, 1).mat(*CHROM)]
    front(a, raus); heck(a, raus)
    if not niedrig: a.schacht(raus[g_kiemen], .05, (-.35, 0, -.9), .05)
    q = a.S(schwarz, 2.5); a.teile += [q.mat(0x121315, .55), kante(q, .003, .015, 1, wahl=lambda p: np.abs(g_unten(p)) < .004).mat(SCHWARZ, .5), kante(q, .006, .03, 1, wahl=lambda p: np.abs(a.g_rad(p)) < .004, richtung=richtung((0, 0, -1))).mat(SCHWARZ, .5)]
    anbau(a)
    a.innen.append(R.richte(gitter([[(-1.10, .945, z) for z in (-.74, .74)], [(-1.64, .925, z) for z in (-.66, .66)]]), (0, 1, 0)).mat(0x1c1512, .95))   # Hutablage
    a.innenraum(P, lambda x: kabine_z(x) - .012, lambda p: np.maximum(.004 - unterbau(*p.T), np.maximum(-1.12 - vx(p), .84 - vy(p))), ab=AB, armatur=armatur_rund, LEDER=0x2b211b, STOFF=0x3a2619, EINSATZ=LEDER, AKZENT=0xb9bcc0, sitz=dict(farbe=LEDER, mitte=0x5d3a24), fahrer=dict(helm=0x1b1c1f, anzug=0x3a3f47))
    a.rahmen(g_frontscheibe, g_seite, oben=(-.13, 1.422), ecke=(-.19, 1.380, .60), hinten=-1.0, spiegel=(.03, 1.365, -.02), ab=AB)
    a.fertig(rad=RAD, sattel=dict(farbe=0x9a9da2, felge=.226), lenkrad=dict(art='klassik', kranz=0x6b3a1a))

def front(a, raus):
    gr = raus[g_grill]; a.schacht(gr, .10, (-1, 0, 0), .075)
    for y in (.565, .600, .635, .670, .705) if not a.niedrig else (.60, .67): a.leitblech(gr, lambda p: np.maximum(np.maximum(np.abs(vy(p) - y) - .0055, vz(p) - .455), g_grill(p)), (-.030, 0, 0), (-1, 0, 0))
    x0 = float(vorn(.64, .0)); a.teile.append(kasten(x0 - .075, x0 - .022, .545, .730, .448, .458, .003, 1).mat(0x9a9da2, .25, 1))
    for z, r in ((.700, .082), (.545, .070)): a.rundlicht(float(vorn(.637, z)) - .036, .637, z, r)
    a.schacht(raus[g_kuehl], .09, (-1, 0, 0), .04); a.schacht(raus[g_hutze], .12, (-1, 0, 0), .05)
    q = schnitt(a.S(raus[g_stossv], 1.2), lambda p: np.maximum(np.abs(vy(p) - .437) - .020, np.abs(vz(p) - .62) - .085))[0]; a.teile.append(versatz(q, .0025).mat(0xff8a1f, .3, 0, 5, .30))   # Blinker in der Stoßstange

def heck(a, raus):
    rl = raus[g_rueck]; q = a.mulde(rl, .040, (0x160203, .4), (0x120203, .4)); a.deckglas(q, 0x5a0508, .04, .50)
    rippen = lambda p: np.where(vz(p) < .20, 1, np.abs((vz(p) - .20) % .10 - .05) - .042)   # senkrecht geteilte Kammern
    band = lambda p: np.maximum(g_rueck(p) + .018, rippen(p) if not a.niedrig else .2 - vz(p)); a.leuchtband(schnitt(rl, band)[0], .012, 0xff1408, 2)
    a.leuchtband(schnitt(rl, lambda p: np.maximum(np.abs(vy(p) - .770) - .009, vz(p) - .205))[0], .012, 0xff1408, 2)                                                  # Mitte: schmale Verbindung
    for z in (.40, .52): a.endrohr(-2.135, .262, z, .043)
    a.mitte.append(kasten(-2.152, -2.135, .570, .665, -.17, .17, .006, 1).mat(0x1a1b1d, .5))

def anbau(a):
    e = a.je(.0005, .0020, .010); a.radhaeuser(); a.fuehrungsstift(XV)
    a.wischer(((.60, -.10), (.28, .42)), ((.60, -.58), (.36, -.06)))
    z = np.linspace(0, .80, a.je(16, 8, 6)); x = vorn(.20, z) + .03 - .05 * stufe(.6, .85, z); a.schwert([[(u - d, y, v) for u, v in zip(x, z)] for d, y in ((.20, .176), (.0, .160), (-.004, .152), (0, .146), (.20, .150))], (0x121315, .5))   # Spoilerlippe
    if not a.niedrig:
        # Türgriff, Seitenleuchten, Tankdeckel, Haubenhalter
        for q in (1,): a.teile += [rohr([(-.60, .790, seite(-.60, .79) + .004), (-.585, .792, seite(-.585, .79) + .020), (-.505, .796, seite(-.505, .796) + .020), (-.49, .796, seite(-.49, .796) + .004)], [.007, .008, .008, .007], 8).mat(*CHROM)]
        for x, f, art in ((2.02, 0xff8a1f, 5), (-1.98, 0xff1408, 2)): s = float(seite(x, .60)); a.teile.append(kasten(x - .050, x + .050, .588, .618, s - .030, s + .002, .004, 1).mat(f, .3, 0, art, .22))
        for z in (.44,): a.teile.append(dreher([(0, .010), (.012, .010), (.016, .006), (.017, -.01)], 18, 40).dreh('x', -90).schieb(2.06, float(a.hoehe(2.06, z)), z).mat(*CHROM))
        a.mitte += [m.dreh('y', -90).schieb(-2.152, .770, 0).mat(*c) for m, c in ((dreher([(.034, .008), (.040, .012), (.046, .008), (.047, -.02)], 36, 40), CHROM), (dreher([(0, .008), (.034, .008)], 36), (0x17181a, .3)))]   # Tankdeckel in der Mitte des Leuchtenbands
    # Außenspiegel: verchromtes, rundes Gehäuse auf kurzem Fuß
    X, Y, Z = .300, 1.005, .895; n = a.je(32, 18, 10); m = dreher([(.0, .075), (.030, .070), (.052, .050), (.062, .020), (.064, -.004), (.060, -.010), (.056, -.006)], n, 60); m.v *= [1.35, 1, 1]; m = m.dreh('y', 90).dreh('y', -8)
    g = dreher([(0, .006), (.056, .006)], n); g.v *= [1.35, 1, 1]; g = g.dreh('y', -90).dreh('y', -8)
    m2 = m.schieb(X, Y, Z); a.teile += [m2.mat(*CHROM), g.schieb(X, Y, Z).mat(0xc8d2da, .03, 1), rohr([(X + .02, .925, .80), (X + .03, .955, .845), (X + .03, .985, .88)], [.016, .011, .010], a.je(10, 6, 5), flach=1.6).mat(*CHROM)]

def armatur_rund(s, loft, bogen, hut, farben, e):
    """Aufrechtes Holzbrett mit zwei großen und drei kleinen Rundinstrumenten, Konsole mit Kugelknauf."""
    I, (LED, STOFF, EINSATZ, AKZENT) = s.innen, farben; lx, ly, lz = s.lenk0; hoch = not s.niedrig
    I.append(loft([(1.30, .680), (1.12, .690), (1.0, .708), (.80, .738), (.72, .7535), (.66, .765), (.60, .768), (.574, .762), (.568, .752), (.578, .744), (.634, .742)], bogen, hut).mat(LED, .85))
    I.append(loft([(.634, .742), (.646, .628)], bogen).mat(HOLZ, .28)); I.append(loft([(.643, .632), (.634, .629), (.634, .619), (.644, .616)], bogen).mat(*CHROM))
    I.append(loft([(.644, .616), (.618, .606), (.612, .590), (.64, .56), (.66, .48), (.80, .30), (.98, .18)], bogen).mat(STOFF, .85))
    s.schirme = []
    def uhr(z, y, r, u0, u1, v0, v1):
        x = .622 + bogen(z); n = s.je(36, 22, 10); s.schirme.append([x, y, z, 2 * r, 2 * r, u0, u1, 0, v0, v1, 1])
        I.append(dreher([(r * .97, -.004), (r * 1.0, .008), (r * 1.06, .012), (r * 1.13, .008), (r * 1.15, -.03)], n, 40).dreh('y', -90).schieb(x, y, z).mat(*CHROM))
    uhr(lz - .068, .684, .054, 0, .3125, 0, 1); uhr(lz + .068, .684, .054, .3125, .625, 0, 1)
    for i, z in enumerate((-.06, .025, .11)): uhr(z, .684, .031, .64 + .12 * i, .75 + .12 * i, .3, .652)
    if hoch:
        I += [kasten(.612, .640, .640, .730, .24, .60, .006, 1).schieb(-.030).mat(HOLZ, .26), kasten(.573, .583, .680, .690, .40, .44, .003, 1).mat(*CHROM)]
        for z in (-.06, .025, .11): I.append(dreher([(0, .014), (.010, .013), (.011, 0)], 16, 40).dreh('y', -90).schieb(.632, .637, z).mat(*CHROM))
    def ko(X, Y, Z): return smax(rbox(X, Y, Z, (.15, .33, 0), (.60, .15, .105), .04), Y - (.430 + .20 * stufe(.35, .70, X)), .03)
    n = s.je(20, 12, 8); kugel = lambda x, y, z, r: dreher([(r * np.sin(w), r * np.cos(w)) for w in np.linspace(0, np.pi, s.je(12, 8, 5))], n, 80).schieb(x, y, z)
    I += [feldteil(ko, (-.55, .14, -.16), (.82, .70, .16), .016, e * 1.5).mat(STOFF, .7), kasten(-.02, .28, .430, .440, -.070, .070, .004, 1).mat(HOLZ, .28), rohr([(.16, .43, 0), (.155, .50, 0), (.12, .585, 0)], [.009, .007, .007], 8).mat(*CHROM), kugel(.115, .605, 0, .026).mat(0xe8e6df, .12), dreher([(.030, .012), (.045, .002), (.048, 0)], n, 60).dreh('x', -90).schieb(.16, .440, 0).mat(0x141414, .8)]
    I.append(rohr([(lx, ly, lz), (lx + .24, ly - .065, lz)], .028, 10).mat(0x141517, .6))

if __name__ == '__main__':
    for s in sys.argv[1:] or ('hoch', 'mittel', 'niedrig'): bau(s)

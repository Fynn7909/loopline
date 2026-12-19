"""Baut das Rallye-Auto: sh lauf.sh rallye.py [hoch mittel niedrig]. Form in rallye_form.py, Baukasten in bau.py."""
import sys
from rallye_form import *
from kern import *
from bau import *

AB = (.0, .13); AUGE = (.05, 1.195, -.36); LENK = (.42, .815, -.36); NUMMER = '27'
RAD = dict(R=.348, felge=.236, b=.23, speichen=12, art='viele', farbe=0xe4e2dc, metall=.1)
RAEDER = [[XV, RV, .815, 1, 1], [XH, RH, .820, 1, 1]]; RADHAUS = [(XV, RV, BV, .925), (XH, RH, BH, .935)]
KUNST = (0x141517, .62); WEISS, TINTE, ROT = 0xf0efea, 0x121316, 0xc0261c

# ---------- Ausschnitte ----------
def g_frontscheibe(p): x, y, z = p.T; return smax(smax(kab_seite_f(x, y, z) + .045, .330 - (x + .20 * z * z), .06), .010 - rumpf(x, y, z), .02)
def g_seite(p): x, y, z = p.T; return smax(smax(smax(dach_f(x, y, z) + .060, klappe_f(x, y, z) + .115, .05), .014 - rumpf(x, y, z), .02), .3 - z, .01)
def g_heck(p): x, y, z = p.T; return smax(smax(dach_f(x, y, z) + .085, z - .575, .06), np.maximum(x + 1.55, np.maximum(1.03 - y, .012 - rumpf(x, y, z))), .06)
_li = vieleck([(.50, .735, .02), (.60, .772, .03), (.95, .800, .02), (.95, .640, .02), (.62, .622, .03)]); g_licht = lambda p: np.maximum(_li(vz(p), vy(p)), 1.62 - vx(p))
_gr = vieleck([(-.5, .715), (.44, .712, .02), (.49, .660, .02), (.44, .618, .02), (-.5, .618)]); g_grill = lambda p: np.maximum(_gr(vz(p), vy(p)), 1.7 - vx(p))
_gm = vieleck([(-.5, .540), (.50, .540, .03), (.43, .290, .04), (-.5, .290)]); g_kuehl = lambda p: np.maximum(_gm(vz(p), vy(p)), 1.6 - vx(p))
_ga = vieleck([(.60, .545, .03), (.80, .550, .04), (.80, .330, .04), (.53, .290, .04)]); g_luft = lambda p: np.maximum(_ga(vz(p), vy(p)), 1.6 - vx(p))
_rl = vieleck([(.62, .945, .02), (.95, .965, .02), (.95, .720, .02), (.68, .740, .03)]); g_rueck = lambda p: np.maximum(_rl(vz(p), vy(p)), vx(p) + 1.69)
_hu = vieleck([(-.5, 1.525), (.135, 1.515, .015), (.140, 1.478, .012), (-.5, 1.484)]); g_hutze = lambda p: np.maximum(_hu(vz(p), vy(p)), np.abs(vx(p) + .12) - .06)
_hl = vieleck([(1.50, .15, .015), (1.50, .40, .02), (1.28, .47, .02), (1.28, .19, .015)]); g_haubenluft = lambda p: np.maximum(_hl(vx(p), vz(p)), .7 - vy(p))
unten = kurve([(2.1, .235), (1.6, .25), (.8, .255), (-.8, .255), (-1.6, .33), (-2.1, .40)], .06); g_unten = lambda p: vy(p) - unten(vx(p))
_tu = vieleck([(.60, 1.1), (.60, .85, .03), (.56, .70, .2), (.52, .300, .07), (-.46, .300, .07), (-.56, .62, .25), (-.56, 1.1)]); g_tuer = lambda p: np.maximum(_tu(vx(p), vy(p)), .5 - vz(p))
_ha = vieleck([(1.885, -.4), (1.86, .42, .2), (1.66, .66, .12), (1.2, .70, .2), (.86, .68, .03), (1.06, -.4)]); g_haube = lambda p: np.maximum(_ha(vx(p), vz(p)), .7 - vy(p))
_kl = vieleck([(-.5, 1.9), (.60, 1.9), (.60, .70, .06), (-.5, .70)]); g_klappe = lambda p: np.maximum(_kl(vz(p), vy(p)), np.maximum(vx(p) + 1.5, vy(p) - 1.34))
VORSCHAU = dict(glas=[g_frontscheibe, g_seite, g_heck], dunkel=[g_licht, g_grill, g_kuehl, g_luft, g_rueck, g_hutze, g_haubenluft])

# ---------- Bemalung ----------
def seitlich(f, unter=1.32): return lambda p: np.maximum(f(p[:, 0], p[:, 1]), np.maximum(p[:, 1] - unter, .45 - np.abs(p[:, 2])))
_keil = vieleck([(.98, .10, .01), (.30, .10, .01), (-.72, .80, .35), (-1.10, 1.6, .01), (-2.4, 1.6, .01), (-2.4, .10, .01), (-1.2, .10, .01)], .01)
_schwung = vieleck([(1.10, .10, .01), (1.02, .10, .01), (.34, .10, .01), (-.70, .83, .40), (-1.08, 1.6, .01), (-1.00, 1.6, .01), (-.62, .86, .40), (.42, .10, .01)], .0)
_tafel = vieleck([(-.21, -.185, .04), (.21, -.185, .04), (.21, .185, .04), (-.21, .185, .04)]); _zahl = ziffern(NUMMER, .235); _zahlD = ziffern(NUMMER, .46); _tafelD = vieleck([(-.36, -.36, .06), (.36, -.36, .06), (.36, .36, .06), (-.36, .36, .06)])
TX, TY, DX = .03, .590, -1.02
def an_tuer(f): return lambda p: np.maximum(f((p[:, 0] - TX) * np.sign(p[:, 2] + 1e-9), p[:, 1] - TY), .45 - np.abs(p[:, 2]))
def am_dach(f): return lambda p: np.maximum(f(p[:, 2], p[:, 0] - DX), 1.36 - p[:, 1])

def bau(st):
    a = Auto('rallye', form, st, auge=AUGE, lenkrad=LENK, raeder=RAEDER, radhaus=RADHAUS, fehler=dict(hoch=.0018, mittel=.0052, niedrig=.0140)); niedrig = a.niedrig; a.extras = dict(anzeige='rallye')
    haut = form.netz((-2.12, .07, 0), (2.12, 1.62, 1.04), a.fein)
    schwarz, P = schnitt(schnitt(haut, a.g_rad)[1], g_unten); raus = {}
    for g in (g_frontscheibe, g_seite, g_heck, g_licht, g_grill, g_kuehl, g_luft, g_rueck, g_hutze, g_haubenluft): raus[g], P = schnitt(P, g)
    a.lackteile(haut, P, (g_tuer, g_haube, g_klappe), (g_frontscheibe, g_seite, g_heck), list(raus))
    # Grafik: großer Keil nach hinten in Kontrastfarbe, Begleitlinie, Nummerntafeln
    haube = lambda p: np.maximum(np.abs(p[:, 2]) - .10 - .16 * (p[:, 0] - .9), np.maximum(.95 - p[:, 0], .74 - p[:, 1]))
    a.dekor(seitlich(_keil)); a.dekor(seitlich(_schwung), TINTE); a.dekor(haube)
    f = a.je(.06, .10, .16)
    a.dekor(an_tuer(_tafel), WEISS, .3); a.dekor(am_dach(_tafelD), WEISS, .3); a.dekor(an_tuer(_zahl), TINTE, f); a.dekor(am_dach(_zahlD), TINTE, f * 1.6)
    for g, r, al in ((g_frontscheibe, .024, .26), (g_heck, .024, .50)): a.scheibe(raus[g], g, r, al)
    bs = lambda p: np.abs(vx(p) + .42 - .12 * (vy(p) - .95)) - .030; steg, seit = schnitt(raus[g_seite], bs); a.scheibe(seit, lambda p: np.maximum(g_seite(p), -bs(p)), .016, .40); a.teile.append(a.S(steg).mat(SCHWARZ, .3))
    front(a, raus); heck(a, raus); a.schacht(raus[g_hutze], .10, (-1, 0, 0), .03); a.schacht(raus[g_haubenluft], .05, (-.5, -.8, 0), .022)
    q = a.S(schwarz, 2.5); a.teile += [q.mat(*KUNST), kante(q, .003, .015, 1, wahl=lambda p: np.abs(g_unten(p)) < .004).mat(*KUNST), kante(q, .006, .03, 1, wahl=lambda p: np.abs(a.g_rad(p)) < .004, richtung=richtung((0, 0, -1))).mat(*KUNST)]
    anbau(a); innen(a)
    a.innenraum(P, lambda x: kabine_z(x) - .012, lambda p: np.maximum(.004 - rumpf(*p.T), np.maximum(-1.80 - vx(p), .90 - vy(p))), ab=AB, armatur=armatur_rallye, LEDER=0x202226, STOFF=0x2a2c31, EINSATZ=0x3a3d44, AKZENT=0xd8d5cc, sitz=dict(farbe=0x17181b, mitte=0x8c1f18), fahrer=dict(helm=0xeceae4, anzug=0x9a2018), spiegel=False)
    a.rahmen(g_frontscheibe, g_seite, oben=(.36, 1.418), ecke=(.30, 1.378, .60), spiegel=(.52, 1.362, -.02), ab=AB, saeule_b=.024, kaefig=0xd8d6cf)
    a.fertig(rad=RAD, sattel=dict(farbe=ROT, felge=.236), lenkrad=dict(art='rallye'))

def front(a, raus):
    li = raus[g_licht]; q = a.mulde(li, .055, (0x0a0b0d, .35), (0x15171b, .3, .3), 2); a.deckglas(q, 0xffffff, .02, .07)
    a.leuchtband(schnitt(li, lambda p: np.maximum(np.maximum(g_licht(p) + .010, -(g_licht(p) + .022)), vy(p) - .690 + .10 * (vz(p) - .7)))[0], .014, 0xe8eef5, 5)
    for z, r in ((.660, .044), (.755, .038)) if not a.niedrig else ((.700, .050),): X = np.linspace(2.1, 1.4, 700); x = X[np.argmax(form.F(X, np.full(700, .708), np.full(700, z)) < 0)]; a.rundlicht(float(x) - .026 - .25 * r, .708, z, r, tag=False, n=a.je(22, 12, 7))
    a.schacht(raus[g_grill], .09, (-1, 0, 0), .035); a.schacht(raus[g_kuehl], .14, (-1, 0, 0), .05); a.schacht(raus[g_luft], .10, (-1, 0, -.05), .045)
    if not a.niedrig: a.leitblech(raus[g_kuehl], lambda p: np.maximum(np.abs(vy(p) - .415) - .009, g_kuehl(p)), (-.012, 0, 0), (-1, 0, 0))
    # vier Zusatzscheinwerfer auf einem Träger über dem Grill
    n = a.je(24, 12, 7)
    for z, r, x in ((.155, .088, 1.955), (.365, .088, 1.925)):
        y = .822; a.rundlicht(x, y, z, r, tag=False, n=n, glas=0xffe9b0); a.teile.append(dreher([(0, -.115), (r * .55, -.110), (r * .95, -.060), (r * 1.07, -.010), (r * 1.07, .004)][::-1], n, 50).dreh('y', 90).schieb(x, y, z).mat(0x111214, .35))
        if a.hoch: a.teile.append(kasten(x - .055, x - .025, .700, y - .075, z - .020, z + .020, .004, 1).mat(0x2a2c30, .4, .8))
    a.teile.append(rohr([(1.905, .728, 0), (1.895, .728, .20), (1.865, .728, .42)], .012, a.je(8, 6, 4)).mat(0x2a2c30, .4, .8))

def heck(a, raus):
    rl = raus[g_rueck]; q = a.mulde(rl, .045, (0x160203, .4), (0x120203, .4)); a.niedrig or a.deckglas(q, 0x5a0508, .04, .35)
    a.leuchtband(schnitt(rl, lambda p: np.maximum(g_rueck(p) + .014, -(g_rueck(p) + .046)))[0], .014, 0xff1408, 2); a.leuchtband(schnitt(rl, lambda p: g_rueck(p) + .078)[0], .020, 0xff8a1f, 5)
    a.endrohr(-1.985, .300, .062, .050); a.mitte.append(kasten(-1.985, -1.950, .430, .470, -.06, .06, .006, 1).mat(0xff1408, .35, 0, 2, .6))
    # Heckflügel: zwei Ebenen, Endplatten, Stützen
    nz = a.je(12, 7, 4); zs = np.linspace(0, .735, nz); g = a.je(10, 7, 5)
    haupt = fluegel(zs, -1.515 - .05 * (zs / .735) ** 2, 1.478 - .030 * (zs / .735) ** 3, .300, .10, 9, .06, g, False); oben_ = fluegel(zs, -1.745 - .05 * (zs / .735) ** 2, 1.575 - .030 * (zs / .735) ** 3, .165, .11, 22, .06, g, False)
    haupt.d['flach'] = haupt.d['n'].copy(); a.lack.append(haupt); a.teile.append(oben_.mat(0x17181b, .32, 0, 7))
    ep = platte(umriss([(-1.490, 1.350), (-1.500, 1.500), (-1.680, 1.600), (-1.940, 1.640), (-1.950, 1.440), (-1.840, 1.320)], .05), .014, fase=.004).schieb(z=.738); ep.d['flach'] = ep.d['n'].copy(); a.lack.append(ep)
    a.dekor(lambda p: np.maximum(1.20 - p[:, 1], np.maximum(.725 - np.abs(p[:, 2]), p[:, 0] + 1.46)))
    a.teile += [platte([(-1.30, 1.415), (-1.56, 1.470), (-1.72, 1.480), (-1.62, 1.33)], .012).schieb(z=z).mat(0x17181b, .4) for z in (.34,)]

def anbau(a):
    e = a.je(.0006, .0022, .010); a.radhaeuser(); a.fuehrungsstift(XV - .02)
    a.wischer(((1.015, -.08), (.78, .48)), ((1.005, -.54), (.98, -.02)))
    z = np.linspace(0, .84, a.je(16, 8, 6)); x = vorn(.2, z) + .050 - .07 * stufe(.6, .9, z); a.schwert([[(u - d, y, v) for u, v in zip(x, z)] for d, y in ((.25, .168), (.0, .150), (-.004, .142), (0, .136), (.25, .140))], (0x17181b, .4, 0, 7))
    # Schmutzfänger, Abschleppösen, Haubenhalter, Antenne, Türgriff
    for x, zi, zo in ((XV - .435, .705, .935), (XH - .435, .710, .945)):
        m = kasten(x - .005, x + .005, .055, .400, zi, zo, .004, 1); m.v[:, 0] -= .10 * (.40 - m.v[:, 1]); a.teile.append(m.mat(ROT, .6))
    if not a.niedrig:
        w = np.linspace(0, 2 * np.pi, 16, endpoint=False); ring = lambda x, y, z: rohr(np.stack([x + .030 * np.cos(w), y + .030 * np.sin(w), z + 0 * w], 1), .0075, 6, zu=True).mat(0xe03a1c, .45)
        if a.hoch: a.teile += [ring(1.985, .575, .50), ring(-1.930, .56, .46)]
        for x, zz in ((1.76, .40), (1.02, .58)) if a.hoch else (): a.teile.append(dreher([(0, .010), (.013, .010), (.018, .006), (.019, -.01)], 16, 40).dreh('x', -90).schieb(x, float(a.hoehe(x, zz)), zz).mat(0xc9ccd0, .2, 1))
        a.mitte.append(rohr([(-1.10, 1.45, .0), (-1.16, 1.54, .0), (-1.26, 1.70, .0)], [.006, .004, .002], 6).mat(0x0c0d0e, .5)); s = lambda x: float(seite(np.array(x), np.array(.80)))
        a.teile.append(rohr([(-.47, .865, s(-.47) - .012), (-.455, .866, s(-.455) + .010), (-.36, .868, s(-.36) + .010), (-.345, .868, s(-.345) - .012)], .010, 8).mat(SCHWARZ, .4))
    # Außenspiegel, kantig
    def sp(X, Y, Z): return smax(rbox(X, Y, Z, (.600, 1.030, .895), (.085, .062, .082), .035), (X - .600) * .9 + np.abs(Y - 1.03) * .7 - .062, .03)
    m = feldteil(sp, (.49, .94, .79), (.72, 1.12, 1.0), .007, e); gl, m = schnitt(m, lambda p: vx(p) - .526); o, u = schnitt(m, lambda p: 1.012 - vy(p)); o.d['flach'] = o.d['n'].copy(); a.lack.append(o); a.teile += [u.mat(SCHWARZ, .35), gl.mat(0xc8d2da, .03, 1), rohr([(.625, .955, .775), (.615, .975, .815), (.605, .995, .85)], [.022, .016, .018], a.je(8, 6, 5), flach=1.5).mat(SCHWARZ, .35)]

def innen(a):
    """Laderaum mit Ersatzrad und Überrollkäfig. Rohre vor dem Fahrer gibt es nur von außen, im Cockpit zeichnet rahmen() sie."""
    I = a.innen; n = a.je(8, 6, 4); W = (0xd8d6cf, .38); r = .019
    I.append(R.richte(gitter([[(x, .80, z) for z in (-.72, .72)] for x in (-.76, -1.86)]), (0, 1, 0)).mat(0x17181b, .9)); I.append(R.richte(gitter([[(-1.84, y, z) for z in (-.72, .72)] for y in (.7, 1.02)]), (1, 0, 0)).mat(0x17181b, .9))
    if a.hoch: w = R.rad('niedrig', R=.34, felge=.232, b=.2, speichen=8, art='viele', farbe=0xe4e2dc, metall=.1); w = Netz(w.v, w.t, **w.d).dreh('x', -90).schieb(-1.28, .90, 0); I.append(w)
    buegel = weg([(-.62, .30, -.66), (-.62, .98, -.675), (-.62, 1.300, -.585), (-.62, 1.385, -.46), (-.62, 1.405, 0), (-.62, 1.385, .46), (-.62, 1.300, .585), (-.62, .98, .675), (-.62, .30, .66)], a.je(30, 18, 11), .6); I.append(rohr(buegel, r, n).mat(*W))
    for q in (-1, 1) if not a.niedrig else ():
        I += [rohr([(-.62, 1.375, q * .48), (-1.15, 1.10, q * .58), (-1.55, .82, q * .60)], r, n).mat(*W), rohr([(-.63, 1.36, q * .50), (-.64, .84, -q * .60)], r, n).mat(*W)]
        I += [rohr([(-.60, .86, q * .665), (.60, .50, q * .70)], r, n).mat(*W), rohr([(-.60, .50, q * .70), (.60, .80, q * .69)], r, n).mat(*W)]
        a.aussen.append(rohr(weg([(-.62, 1.375, q * .50), (-.10, 1.390, q * .50), (.22, 1.345, q * .53), (.52, 1.180, q * .585), (.88, .965, q * .655)], a.je(16, 10, 6), .8), r, n).mat(*W))

def armatur_rallye(s, loft, bogen, hut, farben, e):
    """Flaches, entspiegeltes Brett mit Schalterfeld, Anzeige auf der Lenksäule, Wegzähler beim Beifahrer, hohe Handbremse und Schalthebel."""
    I, (LED, STOFF, EINSATZ, AKZENT) = s.innen, farben; lx, ly, lz = s.lenk0; nix = lambda z: 0 * z; fl = lambda a: -.05 * (a / .76) ** 2
    I.append(loft([(1.30, .680), (1.12, .690), (1.0, .708), (.80, .735), (.70, .748), (.645, .752), (.625, .746), (.622, .734)], fl, nix).mat(0x1b1c1f, .95))
    I.append(loft([(.622, .734), (.600, .610), (.590, .600)], fl, nix).mat(0x17181b, .45, 0, 7)); I.append(loft([(.590, .600), (.60, .585), (.66, .50), (.80, .30), (.98, .18)], fl, nix).mat(STOFF, .9))
    # Anzeigen: Fahrer (Lenksäule) und Wegzähler
    I += [kasten(lx + .170, lx + .192, ly - .013, ly + .075, lz - .14, lz + .14, .008, 1).mat(0x0a0b0c, .5), kasten(.560, .600, .640, .765, .215, .430, .010, 1).mat(0x0a0b0c, .5), rohr([(lx, ly, lz), (lx + .24, ly - .065, lz)], .026, 10).mat(0x141517, .8)]
    s.schirme = [[lx + .169, ly + .031, lz, .262, .080, 0, .625, 0], [.5595, .7025, .3225, .190, .105, .64, 1, 0]]
    # Schalterfeld in der Mitte
    I.append(kasten(.572, .612, .612, .738, -.125, .155, .008, 1).mat(0x24262a, .55))
    F = (0xe03a1c, 0xf0b429, 0x4fd18b, 0xe9eef4, 0x3f8fe0, 0xe9eef4)
    if not s.niedrig:
        for i in range(6):
            z = -.095 + i * .042; I += ([kasten(.566, .573, .690, .716, z - .013, z + .013, .003, 1).mat(0x0c0d0e, .4)] if s.hoch else []) + [kasten(.563, .567, .699, .707, z - .006, z + .006, .0015, 1).mat(F[i], .4, 0, 3, .06)]
            I.append(rohr([(.573, .650, z), (.548, .657, z)], [.0055, .004], 6).mat(0xc9ccd0, .25, 1))
        I.append(dreher([(0, .016), (.017, .015), (.021, .010), (.021, 0)], 18, 40).dreh('y', -90).schieb(.574, .672, .168).mat(0xd02a1c, .4))
    # Konsole, Handbremse (hoch neben dem Lenkrad), Schalthebel
    def ko(X, Y, Z): return smax(rbox(X, Y, Z, (.15, .30, 0), (.60, .12, .100), .04), Y - (.375 + .17 * stufe(.38, .62, X)), .03)
    n = s.je(12, 8, 5); I.append(feldteil(ko, (-.55, .14, -.16), (.82, .70, .16), .016, e * 1.5).mat(0x24262a, .6))
    for z, oben_, f, rr in ((-.085, .800, 0xc0261c, .0165), (.030, .765, 0x1a1b1e, .0195)):
        I += [rohr([(.40, .40, z), (.465, .60, z), (.485, oben_ - .12, z)], .0095, n).mat(0xb9bcc0, .3, 1), rohr([(.484, oben_ - .125, z), (.486, oben_ - .115, z), (.490, oben_ - .05, z), (.493, oben_ - .006, z), (.493, oben_, z)], [rr * .8, rr, rr * .92, rr, rr * .7], n + 2).mat(f, .7)]

if __name__ == '__main__':
    for s in sys.argv[1:] or ('hoch', 'mittel', 'niedrig'): bau(s)

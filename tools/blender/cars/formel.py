"""Baut den Formel-Rennwagen: sh lauf.sh formel.py [hoch mittel niedrig]. Rumpf in formel_form.py, Baukasten in bau.py.

Kein Dach: Statt innenraum() und rahmen() gibt es hier eine eigene Wanne (wanne_innen) und einen offenen Cockpit-Rahmen
(cockpit_offen). Den Kopfschutzbügel gibt es zweimal: von außen in echter Lage mit Mittelstrebe, im Cockpit höher und ohne
Strebe, damit er keine Sicht kostet."""
import sys
from formel_form import *
from kern import *
from bau import *

AUGE = (-.10, .835, 0.); LENK = (.36, .610, 0.); NUMMER = '8'
RAD = dict(R=.345, felge=.236, b=.30, speichen=9, art='einfach', farbe=0x2a2c30, farbe2=0x4a4d53, ring=0xf2b705)
RAEDER = [[XV, RV, .800, 1, 1], [XH, RH, .790, RH / RV, 1.25]]; RADHAUS = [(9, 9, .1, 1)]; GRENZEN = ((-2.1, .07, 0), (2.4, 1.1, .75))
CARBON = (0x17181b, .34, 0, 7); TINTE = 0x121316

_co = vieleck([(.63, -.4), (.63, .10, .08), (.40, .215, .15), (-.40, .240, .07), (-.40, -.4)]); g_cockpit = lambda p: np.maximum(_co(vx(p), vz(p)), .52 - vy(p))
_ab = vieleck([(-.5, .955), (.060, .945, .035), (.095, .825, .03), (-.5, .812)]); g_airbox = lambda p: np.maximum(np.maximum(_ab(vz(p), vy(p)), -.66 - vx(p)), vx(p) + .46)
_se = vieleck([(.385, .535, .03), (.600, .520, .05), (.560, .300, .05), (.390, .290, .03)]); g_kuehl = lambda p: np.maximum(_se(vz(p), vy(p)), .22 - vx(p))
g_unten = lambda p: vy(p) - .205 - .05 * stufe(-.9, -1.7, vx(p)) + .3 * stufe(.6, 1.1, vx(p))
g_nase = lambda p: 1.18 - vx(p) - .25 * (vy(p) - .4); g_motor = lambda p: np.maximum(vx(p) + .70, .47 - .10 * (vx(p) + .7) - vy(p))
_ki = [vieleck([(x, .30, .01), (x - .10, .36, .02), (x - .115, .345, .01), (x - .03, .28, .01)]) for x in (-.62, -.70, -.78)]; g_kiemen = lambda p: np.maximum(np.minimum.reduce([k(vx(p), vz(p) + .06) for k in _ki]), .45 - vy(p))
VORSCHAU = dict(dunkel=[g_cockpit, g_airbox, g_kuehl])
# ---------- Bemalung ----------
_pf = vieleck([(2.5, -.5), (2.5, .5), (1.86, .5, .01), (1.62, 0, .02), (1.86, -.5, .01)]); d_nase = lambda p: np.maximum(_pf(p[:, 0], p[:, 2]), np.maximum(.18 - p[:, 1], np.abs(p[:, 2]) - .155))
_sw = vieleck([(.30, .10, .01), (-.05, .10, .01), (-.62, .46, .2), (-1.0, 1.2, .01), (-2.4, 1.2, .01), (-2.4, .10, .01)]); d_seite = lambda p: np.maximum(_sw(p[:, 0], p[:, 1]), .030 - np.abs(p[:, 2]))
_z = ziffern(NUMMER, .26); d_zahl = lambda p: np.maximum(_z(p[:, 2], (p[:, 0] - 1.36)), np.maximum(.40 - p[:, 1], np.abs(p[:, 0] - 1.36) - .3))

def bau(st):
    a = Auto('formel', form, st, auge=AUGE, lenkrad=LENK, raeder=RAEDER, radhaus=RADHAUS, fehler=dict(hoch=.0008, mittel=.0026, niedrig=.0090)); niedrig = a.niedrig
    a.extras = dict(anzeige='formel', schirmAmLenkrad=True, offen=True, kegelBreite=.55)
    haut = form.netz(*GRENZEN, a.fein); schwarz, P = schnitt(haut, g_unten); raus = {}
    for g in (g_cockpit, g_airbox, g_kuehl, *([g_kiemen] if a.hoch else [])): raus[g], P = schnitt(P, g)
    a.lackteile(haut, P, (g_nase, g_motor), (lambda p: 1 + 0 * p[:, 0],), list(raus))
    a.dekor(d_seite); a.dekor(d_nase); a.dekor(d_zahl, None, a.je(.07, .12, .2))
    a.schacht(raus[g_airbox], .12, (-1, 0, 0), .05); a.schacht(raus[g_kuehl], .16, (-1, 0, -.15), .07)
    if a.hoch: a.schacht(raus[g_kiemen], .05, (-.5, -.8, 0), .04)
    a.teile.append(a.S(schwarz, 2.5).mat(*CARBON))
    boden(a); fluegelwerk(a); fahrwerk(a); wanne_innen(a, raus[g_cockpit]); cockpit_offen(a); buegel(a)
    a.fertig(rad=RAD, sattel=dict(farbe=0x8a1c16, felge=.236, b=.30), lenkrad=dict(bau=volant), offen=True)

def boden(a):
    """Unterboden mit hochgezogener Außenkante, Diffusor, Endrohr, Regenlicht, kleine Positionsleuchten."""
    x = np.linspace(.62, -1.72, a.je(26, 14, 8)); rand = kurve([(.7, .40), (.5, .62), (.1, .715), (-.6, .720), (-1.05, .60), (-1.3, .52), (-1.75, .46)], .08)(x)
    a.schwert([[(u, y, v - d) for u, v in zip(x, rand)] for d, y in ((.45, .115), (.03, .105), (.004, .135), (0, .132), (.006, .085), (.45, .075))], CARBON)
    if not a.niedrig:
        for zf in (.14, .30, .44): a.teile.append(platte([(-1.50, .10), (-1.95, .30), (-1.98, .18), (-1.80, .075), (-1.52, .065)], .008).schieb(z=zf).mat(*CARBON))
    a.schwert([[(u, y + d, z) for u, y in ((-1.45, .085), (-1.70, .13), (-1.96, .29))] for z, d in ((0, 0), (.46, 0), (.465, -.006), (0, -.006))], CARBON)
    k = len(a.teile); a.endrohr(-1.975, .375, 0, .050); a.mitte += a.teile[k:]; del a.teile[k:]
    a.mitte += [kasten(-2.02, -1.99, .245, .300, -.030, .030, .005, 1).mat(0xff1408, .35, 0, 2, .9), kasten(-1.99, -1.93, .255, .290, -.012, .012, .004, 1).mat(0x111214, .5)]
    a.fuehrungsstift(XV)
    a.schirme = [[-.0115, .016, 0, .118, .058, 0, .625, 0]]   # liegt im Lenkrad, siehe schirmAmLenkrad
    # Leuchten: schmale Stäbe neben den Kühleröffnungen (Scheinwerfer) und an der Nase
    a.teile += [kasten(.345, .375, .555, .572, .40, .58, .004, 1).mat(0xf4f8ff, .2, 0, 1, .9), kasten(.330, .365, .550, .577, .39, .59, .006, 1).mat(0x111214, .5)]
    s = schnitt(a.form.netz((1.90, .24, 0), (2.16, .36, .2), .012), lambda p: np.maximum(np.abs(vy(p) - .288) - .011, np.maximum(1.97 - vx(p), vx(p) - 2.10)))[0]
    s = schnitt(s, lambda p: .03 - vz(p))[0]; a.teile.append(versatz(a.S(s, 2), .002).mat(0xe8eef5, .3, 0, 5, 1))

def fluegelwerk(a):
    nz, g = a.je(14, 8, 5), a.je(10, 7, 5)
    def lackiert(m): m.d['flach'] = m.d['n'].copy(); a.lack.append(m)
    # Frontflügel: Hauptebene im Lack, drei Klappen in Sichtkohlefaser, Endplatten
    z = np.linspace(0, .925, nz); t = z / .925; lackiert(fluegel(z, 2.315 - .16 * t ** 2, .118 + .020 * glocke(t / .3) + .015 * t ** 4, .250, .085, 4, .05, g, False))
    for i, (x, y, c, w) in enumerate(((2.145, .160, .120, 16), (2.060, .202, .115, 25), (1.985, .252, .105, 35))):
        if a.niedrig and i == 1: continue
        z = np.linspace(.17 + .03 * i, .925, nz); t = (z - z[0]) / (z[-1] - z[0]); k = stufe(0, .25, t); m = fluegel(z, x - .10 * t ** 2 + .02 * (1 - k), y - .035 * (1 - k) - .012 * t ** 3, c * (.65 + .35 * k), .07, w * (.35 + .65 * k), .05, g, False)
        a.teile.append(m.mat(*CARBON)) if i != 1 else lackiert(m)
    ep = platte(umriss([(2.190, .055), (2.200, .165), (2.060, .300), (1.905, .320), (1.895, .060)], .025), .012, fase=.003).schieb(z=.930); lackiert(ep); a.dekor(lambda p: np.maximum(1.85 - p[:, 0], .915 - np.abs(p[:, 2])))
    a.teile.append(platte([(2.24, .235), (2.10, .235), (2.10, .125), (2.23, .125)], .010).schieb(z=.065).mat(*CARBON))
    # Heckflügel
    z = np.linspace(0, .500, a.je(8, 6, 4)); t = z / .5; lackiert(fluegel(z, -1.880, .865 + .012 * t ** 2, .270, .095, 8, .07, g, False)); lackiert(fluegel(z, -2.115, .955 + .012 * t ** 2, .150, .09, 32, .06, g, False)); a.teile.append(fluegel(z[z < .45], -1.95, .500, .13, .10, 10, .05, g, False).mat(*CARBON))
    ep = platte(umriss([(-1.830, .900), (-1.850, 1.020), (-2.255, 1.055), (-2.265, .760), (-2.130, .440), (-1.960, .420)], .04), .012, fase=.003).schieb(z=.505); lackiert(ep); a.dekor(lambda p: np.maximum(p[:, 0] + 1.80, .495 - np.abs(p[:, 2])))
    a.teile += [kasten(-2.272, -2.258, .790, 1.030, .498, .512, .003, 1).mat(0xff1408, .35, 0, 2, .8)]
    a.mitte.append(platte([(-1.72, .500), (-1.90, .865), (-2.04, .870), (-1.98, .640), (-1.90, .380)], .016).mat(*CARBON))

def fahrwerk(a):
    """Doppelquerlenker, Druckstreben, Antriebswellen, Bremsbelüftung. Arme enden an der Radinnenseite."""
    n = a.je(8, 6, 4); arm = lambda p, q, r=.0115, f=2.3: a.teile.append(rohr([p, q], r, n, flach=f).mat(0x1c1d20, .4, .2))
    for s, ax, ay, zi, p in ((1, XV, RV, .655, ((1.83, .395, .085), (1.36, .455, .140), (1.83, .235, .085), (1.30, .225, .150), (1.46, .470, .120))), (-1, XH, RH, .610, ((-1.10, .470, .170), (-1.72, .430, .110), (-1.12, .210, .200), (-1.74, .210, .120), (-1.28, .560, .105)))):
        o, u = (ax - .01, ay + .135, zi), (ax + .01, ay - .130, zi); arm(p[0], o); arm(p[1], o); arm(p[2], u); arm(p[3], u); arm((ax, ay - .10, zi - .01), p[4], .0095, 1.4); arm((ax + s * .13, ay + .02, zi), (p[0][0] - s * .10 if s > 0 else -1.80, .33, .10), .009, 1.6)
        a.teile.append(dreher([(0, .012), (.150, .012), (.168, .004), (.172, -.020), (.172, -.16)], a.je(32, 18, 10), 40).dreh('y', 180).schieb(ax, ay, zi - .005).mat(*CARBON))   # Trommel der Bremsbelüftung
        if a.hoch: a.teile.append(kasten(ax + .13 * s - .03, ax + .13 * s + .03, ay - .05, ay + .07, zi - .065, zi + .005, .010, 1).mat(*CARBON))
    a.teile.append(rohr([(XH, RH, .10), (XH, RH, .62)], .017, a.je(10, 6, 4)).mat(0x5b5f66, .3, 1))

def wanne_innen(a, loch):
    """Offene Wanne: Rand, Wände, Boden, Kopfschutzpolster, Fahrer mit Helm."""
    q = a.S(loch, 2); e = a.je(.0006, .0022, .010)
    # Rand der Öffnung: dunkles Polster; Wände senkrecht nach unten
    a.teile.append(kante(q, .002, .30, 1, richtung=richtung((0, -1, 0))).wende().mat(0x1a1b1e, .85)); a.innen.append(R.richte(gitter([[(x, .30, z) for z in (-.25, .25)] for x in (-.42, .66)]), (0, 1, 0)).mat(0x0e0f10, .95))
    r = raender(q); r = r[np.abs(q.v[r].mean(1)[:, 2]) > 1e-3]; pts = q.v[np.unique(r)]; pts = pts[np.argsort(-pts[:, 0])]   # Öffnungsrand von vorn nach hinten
    pts = pts[pts[:, 0] > -.395]; pf = np.concatenate([pts[::-1] * [1, 1, -1], pts]); pf = weg(pf[np.abs(np.diff(pf[:, 0], prepend=9)) + np.abs(np.diff(pf[:, 2], prepend=9)) > 1e-4], a.je(48, 28, 16), .8); a.innen.append(rohr(pf, .0125, a.je(8, 6, 4)).mat(0x17181b, .7))
    # Polster seitlich und hinter dem Kopf
    def po(X, Y, Z): A = np.abs(Z); return smax(smin(rbox(X, Y, A, (-.300, .665, .205), (.170, .062, .030), .024), rbox(X, Y, Z, (-.430, .690, 0), (.050, .090, .215), .030), .05), .40 - Y, .02)
    a.aussen.append(feldteil(po, (-.52, .58, -.26), (-.08, .80, .26), .012, e).mat(0x2c2e33, .85))
    f = R.fahrer(0, e * 3.5, x=.02, lenk=(LENK[0], LENK[1] + .115), helm=0xf0b429, anzug=0xe6e4de).schieb(y=-.115); a.aussen.append(f)
    a.aussen += [rohr([(-.245 + d, .80 - .20 * d, 0), (-.33 + d, .72, 0)], .01, 4).mat(0x111214, .7) for d in ((0,) if a.hoch else ())]
    g = [rohr(weg([(-.29, .655, q * .075), (-.135, .600, q * .080), (-.07, .48, q * .075), (-.05, .36, q * .05)], a.je(10, 6, 4), .6), .020, a.je(8, 6, 4), flach=1).mat(0xb0241b, .8) for q in (-1, 1)]; a.aussen += g

def buegel(a):
    """Kopfschutzbügel in echter Lage, nur von außen."""
    n = a.je(12, 8, 5); pf = [(-.50, .800, -.235), (-.20, .865, -.275), (.10, .925, -.245), (.34, .960, -.135), (.40, .967, 0), (.34, .960, .135), (.10, .925, .245), (-.20, .865, .275), (-.50, .800, .235)]
    a.aussen += [rohr(weg(pf, a.je(40, 24, 13), .9), .0235, n).mat(*CARBON), rohr(weg([(.395, .962, 0), (.50, .900, 0), (.62, .770, 0), (.70, .600, 0)], a.je(10, 6, 4), .6), [.021] * 1, n, flach=.55).mat(*CARBON)]
    a.aussen += [rohr([(-.48, .805, q * .232), (-.58, .72, q * .16)], .020, n).mat(*CARBON) for q in (-1, 1)]

def cockpit_offen(a):
    """Was nur der Fahrer sieht: hoher Bügel ohne Strebe, Armaturenträger, Spiegel. Der Rest (Rand, Nase, Räder) ist das echte Auto."""
    A = np.array(AUGE); C = a.cockpit; n = a.je(14, 10, 8)
    pf = [(-.60, 1.02, -.42), (-.20, 1.075, -.40), (.12, 1.110, -.335), (.33, 1.128, -.19), (.38, 1.132, 0), (.33, 1.128, .19), (.12, 1.110, .335), (-.20, 1.075, .40), (-.60, 1.02, .42)]; C.append(rohr(weg(pf, a.je(48, 30, 18), .9), .019, n).mat(0x1b1c1f, .45))
    z = np.linspace(-.20, .20, a.je(14, 8, 6)); C.append(R.richte(gitter([[(x - .35 * v * v, y - .6 * v * v, v) for v in z] for x, y in ((.60, .628), (.56, .622), (.545, .600), (.56, .50), (.58, .36))], winkel=50), (-1, .5, 0)).mat(0x1d1e22, .85))
    # Spiegel: Gehäuse gehören zum Auto, das Glas mit echtem Rückblick sitzt 3 mm davor
    e = a.je(.0005, .0020, .009); Mx, My, Mz = .560, .735, .500
    def sp(X, Y, Z): return smax(rbox(X, Y, Z, (Mx + .03, My, Mz), (.055, .036, .082), .026), (X - Mx - .02) + np.abs(Y - My) * .9 - .050, .02)
    m = feldteil(sp, (Mx - .05, My - .06, Mz - .11), (Mx + .12, My + .06, Mz + .11), .006, e); gl, m = schnitt(m, lambda p: vx(p) - Mx - .011); m.d['flach'] = m.d['n'].copy(); a.lack.append(m); a.huelle.append(gl.mat(0xc8d2da, .03, 1)); a.teile += [rohr([(Mx + .05, My - .02, Mz - .05), (Mx + .02, .62, .40), (Mx - .03, .58, .30)], .0085, a.je(8, 6, 4), flach=2.2).mat(*CARBON)]
    w = np.linspace(0, 2 * np.pi, a.je(32, 20, 12), endpoint=False); s = []
    for q in (-1, 1):
        mi = np.array([Mx - .020, My, q * Mz]); r = A - mi; r /= np.linalg.norm(r); nr = r + [-1, -.045, 0]; nr /= np.linalg.norm(nr); u = np.cross([0, 1, 0], nr); u /= np.linalg.norm(u); h = np.cross(nr, u); ce = lambda v: np.sign(v) * np.abs(v) ** .5
        ring = mi + (.068 * ce(np.cos(w)))[:, None] * u + (.027 * ce(np.sin(w)))[:, None] * h; g = gitter([np.repeat(mi[None], len(w), 0), ring], zu_v=True, winkel=80); g.d['n'] = np.tile(nr, (len(g.v), 1)); s.append(R.richte(g, nr))
    a.spiegel = [Netz.summe(s)]
    # kleine Windabweiser-Scheibe vor dem Cockpit
    z = np.linspace(0, .13, a.je(10, 6, 4)); x = .70 - 1.6 * z * z; y = a.hoehe(x, z); gl = gitter([[(u, v - .004, c) for u, v, c in zip(x, y, z)], [(u - .035, v + .030, c) for u, v, c in zip(x, y, z)], [(u - .060, v + .046 - 1.2 * c * c, c) for u, v, c in zip(x, y, z)]], winkel=80).mat(0x0b0f12, .03); gl = R.richte(gl, (.5, 1, 0)); gl.d['ao'] = np.full(len(gl.v), .62); a.glas += [gl, gl.wende()]

def volant(stufe_):
    """Rechteckiges Formel-Lenkrad mit Anzeige, Griffen, Knöpfen und Drehreglern; Fahrer schaut nach +X."""
    n = {'hoch': 10, 'mittel': 7, 'niedrig': 5}[stufe_]; e = {'hoch': .0005, 'mittel': .0018, 'niedrig': .006}[stufe_]; T = []
    T.append(feldteil(lambda x, y, z: smin(rbox(x, y, z, (.006, .004, 0), (.016, .062, .100), .014), rbox(x, y, z, (.004, -.040, 0), (.014, .030, .060), .012), .02), (-.04, -.10, -.13), (.05, .10, .13), .007, e).mat(0x1a1b1e, .45, 0, 7))
    for q in (-1, 1): T.append(rohr(weg([(.0, .072, q * .085), (-.004, .076, q * .125), (-.006, .040, q * .150), (-.006, -.025, q * .150), (-.002, -.066, q * .122), (.002, -.062, q * .080)], {'hoch': 18, 'mittel': 11, 'niedrig': 7}[stufe_], .7), [.0155], n, flach=1.15).mat(0x26272b, .85)); T.append(platte([(-.050, -.030), (.0, -.045), (.045, -.030), (.045, .030), (-.050, .030)], .003, 'zy', .001).schieb(.040, .02, q * .105).mat(0x9a9da2, .35, 1))
    s = 0xc0261c, 0x3f8fe0, 0x4fd18b, 0xf0b429
    if stufe_ != 'niedrig':
        for i, (y, z) in enumerate(((.044, -.086), (.044, .086), (.012, -.088), (.012, .088), (-.022, -.084), (-.022, .084))): T.append(dreher([(0, .006), (.007, .0055), (.0085, .003), (.0085, 0)], 12, 40).dreh('y', -90).schieb(-.010, y, z).mat(s[i % 4], .4, 0, 3, .03))
        for z in (-.034, 0, .034): T.append(dreher([(0, .009), (.009, .008), (.0115, 0)], 12, 30).dreh('y', -90).schieb(-.010, -.046, z).mat(0x3a3d44, .5, .4))
    T.append(rohr([(.02, 0, 0), (.20, -.015, 0)], .022, n + 2).mat(0x141517, .6)); return Netz.summe(T)

if __name__ == '__main__':
    for s in sys.argv[1:] or ('hoch', 'mittel', 'niedrig'): bau(s)

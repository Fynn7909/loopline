"""Räder, Bremsen, Lenkrad, Sitze, Fahrer: wiederverwendbar für alle Autos."""
from kern import *

def rad(stufe_, R=.342, felge=.260, b=.25, speichen=5, farbe=0x8d9096, art='doppel', farbe2=None, ring=None, metall=1):
    """Rad um die Z-Achse, Außenseite +Z, Mitte der Lauffläche bei z = 0. Ein Netz, das für alle vier Räder reicht.
    art: doppel, einfach, klassik (breite Speichen, poliertes Horn in farbe2), viele (dünne Speichen). ring = Farbstreifen auf der Flanke."""
    farbe2 = farbe if farbe2 is None else farbe2
    n = {'hoch': 52, 'mittel': 28, 'niedrig': 20}[stufe_]; h = b / 2; T = []
    # Reifen: Flanke gewölbt, drei Längsrillen
    g = [] if stufe_ != 'hoch' else [q for c in (-.06, 0, .06) for q in ((R, c - .007), (R - .008, c - .005), (R - .008, c + .005), (R, c + .007))]
    p = [(felge - .004, -h + .02), (felge + .012, -h + .003), ((felge + R) / 2, -h - .004), (R - .022, -h + .006), (R - .006, -h + .022), (R, -h + .045), *g, (R, h - .045), (R - .006, h - .022), (R - .022, h - .006), ((felge + R) / 2 + .02, h + .003), ((felge + R) / 2 - .005, h + .004), (felge + .012, h - .003), (felge - .004, h - .02)]
    if stufe_ == 'niedrig' and art != 'doppel': p = [p[i] for i in (0, 2, 4, 6, 7, 9, 11, 12)]
    T.append(dreher(p[::-1], n, 28).mat(0x17181a, .82, 0, 8))
    if ring is not None: c = (felge + R) / 2 - .005; T.append(dreher([(c - .006, h + .0052), (c + .006, h + .0052)], n, 60).mat(ring, .7))
    # Felgenbett und Horn
    a = h - .012; q = [(felge + .006, a), (felge - .010, a - .002), (felge - .030, a - .06), (felge - .01, -h + .02)] if stufe_ == 'niedrig' else [(felge + .006, a - .012), (felge + .006, a), (felge - .001, a + .003), (felge - .010, a - .004), (felge - .020, a - .03), (felge - .030, a - .07), (felge - .030, -h + .05), (felge - .01, -h + .02)]
    T.append(dreher(q, n, 35).wende().mat(farbe2, .20 if farbe2 != farbe else .26 if metall else .4, metall)); m = T[-1]
    fz = (np.cross(m.v[m.t[:, 1]] - m.v[m.t[:, 0]], m.v[m.t[:, 2]] - m.v[m.t[:, 0]])[:, :2] * m.v[m.t].mean(1)[:, :2]).sum(1)
    if fz.sum() > 0: T[-1] = m.wende().mat(farbe2, .20 if farbe2 != farbe else .26 if metall else .4, metall)
    # Speichen: zur Nabe hin nach innen gezogen (konkav), mit Fase
    nr = {'hoch': 8, 'mittel': 4, 'niedrig': 2}[stufe_]; rr = np.linspace(.035, felge - .018, nr); rows = []
    def speiche(dw0, dw1, b0, b1):
        P = []
        for r in rr:
            t = (r - .035) / (felge - .053); w = dw0 + (dw1 - dw0) * t; c = np.array([np.cos(w), np.sin(w)]); s = np.array([-c[1], c[0]]); br = b0 + (b1 - b0) * t + .010 * max(0, t - .82) / .18; z = a - .052 + .046 * t ** 1.7; d = .032 - .010 * t; f = min(.005, br * .3)
            if art == 'klassik': br = b0 + (b1 - b0) * t - .010 * np.sin(np.pi * min(1, t * 1.15)); z = a - .030 - .004 * t - .020 * max(0, t - .72) / .28; f = min(.009, br * .4); d = .045
            P.append([(*(c * r + s * u), z + v) for u, v in ((-br, -d), (-br, -f), (-br + f, 0), (br - f, 0), (br, -f), (br, -d))])
        return gitter(P, winkel=32)
    if art == 'viele' and stufe_ == 'mittel': rr = rr[[0, 2, 3]]
    sp = [speiche(-.085, -.20, .017, .0125), speiche(.085, .20, .017, .0125)] if art == 'doppel' else [speiche(0, 0, .036, .040)] if art == 'klassik' else [speiche(0, 0, .011, .008)] if art == 'viele' else [speiche(0, 0, .030, .020)]
    for k in range(speichen):
        for s in sp: rows.append(s.dreh('z', 360 / speichen * k))
    T.append(Netz.summe(rows).mat(farbe, .24 if metall else .4, metall))
    # Nabe, Mutter, Deckel
    if art == 'klassik': T.append(dreher([(0, a + .010), (.024, a + .008), (.030, a), (.032, a - .022), (.062, a - .026), (.068, a - .034), (.068, a - .10)], max(16, n // 2) if stufe_ != 'niedrig' else 8, 30).mat(farbe, .24, 1)); T.append(dreher([(0, a + .0115), (.019, a + .0105)], max(12, n // 3), 30).mat(farbe2, .15, 1))
    else: T.append(dreher([(0, a - .030), (.020, a - .031), (.026, a - .036), (.028, a - .044), (.052, a - .050), (.058, a - .058), (.058, a - .10)], max(16, n // 2), 30).mat(farbe, .24 if metall else .4, metall))
    if stufe_ == 'hoch': T += [dreher([(0, .012), (.006, .012), (.0075, .010), (.0075, 0)], 6, 25).schieb((.041 if art != 'klassik' else .049) * np.cos(w), (.041 if art != 'klassik' else .049) * np.sin(w), a - .048 + (.024 if art == 'klassik' else 0)).mat(0x2a2c30 if art != 'klassik' else farbe2, .4 if art != 'klassik' else .2, 1) for w in np.arange(5) * 2 * np.pi / 5 + .63]
    # Bremsscheibe mit Topf, Schlitze als feine Rillen
    q = min(1, (felge - .030) / .205); s = a - .115; ri = [(.185, s - .022), (.185, s)] + ([(.160, s), (.158, s - .0015), (.150, s - .0015), (.148, s)] if stufe_ == 'hoch' else []) + [(.112, s), (.110, s + .012), (.05, s + .014)]
    T.append(dreher([(r * q, z) for r, z in ri[::-1]], n, 30).mat(0xb4b6b9, .33, 1)); T.append(dreher([(.0, s - .03), (felge - .02, s - .03)], n, 30).mat(0x0c0d0e, .9, 0))
    return Netz.summe(T)
def richte(m, aussen=(0, 0, 1)):
    """Dreht Netz und Normalen gemeinsam so, dass die Fläche im Mittel nach `aussen` zeigt."""
    f = np.cross(m.v[m.t[:, 1]] - m.v[m.t[:, 0]], m.v[m.t[:, 2]] - m.v[m.t[:, 0]]).sum(0); return m.wende() if f @ np.array(aussen) < 0 else m

def sattel(farbe=0x8f6a1e, b=.25, felge=.260):
    """Bremssattel, lenkt mit, dreht nicht. Bleibt 18 mm hinter den Speichen."""
    s = b / 2 - .012 - .115; P = []
    for w in np.radians(np.linspace(-31, 31, 9)):
        e = 1 - .25 * (abs(w) / .54) ** 4; P.append([(r * np.cos(w), r * np.sin(w), z) for r, z in ((.205, s - .045), (.205 , s + .02), (.196, s + .030), (.150 - .02 * e + .012, s + .030 * e), (.130, s + .016), (.130, s - .045))])
    m = gitter(P, winkel=35); f = np.cross(m.v[m.t[:, 1]] - m.v[m.t[:, 0]], m.v[m.t[:, 2]] - m.v[m.t[:, 0]])
    if (f * (m.v[m.t].mean(1) - [.165, 0, s - .02])).sum() < 0: m = m.wende()
    q = min(1, (felge - .030) / .205); return m.skal(q, q, 1).mat(farbe, .38, .35)

def lenkrad(stufe_, art='sport', kranz=0x141416):
    """Um den Ursprung in der Ebene YZ, Fahrer schaut nach +X. Unten abgeflacht."""
    n, k = {'hoch': (44, 10), 'mittel': (28, 7), 'niedrig': (20, 4)}[stufe_]; w = np.linspace(0, 2 * np.pi, n, endpoint=False); y = .165 * np.sin(w); y = np.where(y < -.118, -.118 + (y + .118) * .15, y) if art == 'sport' else y * 1.03; z = .172 * np.cos(w); T = []
    griff = .0145 + .003 * np.exp(-((np.abs(np.cos(w)) - .97) / .12) ** 2); T.append(rohr(np.stack([0 * w, y, z], 1), griff, k, zu=True).mat(kranz, .75 if art == 'sport' else .4))
    if art == 'klassik':   # dünner Holzkranz, drei Metallspeichen mit Löchern, runde Nabe
        g = stufe_ == 'niedrig'; T.append(dreher([(.034, -.030), (.034, .012), (.030, .017), (0, .019)][::-1], 10 if g else 28, 30).dreh('y', -90).mat(0x1a1b1e, .35)); T.append(dreher([(.019, .0195), (0, .0205)][::-1], 10 if g else 24, 30).dreh('y', -90).mat(0xc9ccd0, .15, 1))
        for w in (0, 90, 180):
            p = platte([(.026, -.019), (.100, -.013), (.162, -.011), (.162, .011), (.100, .013), (.026, .019)], .005, 'xy', .0015).dreh('y', -90).dreh('x', 90); p = Netz(p.v, p.t, n=p.d['n']); T.append(p.dreh('x', w).mat(0xc9ccd0, .22, 1))
            if not g: T += [dreher([(0, 0), (r, 0)], 14).dreh('y', -90).schieb(-.0030, 0, c).dreh('x', w).mat(0x060607, .8) for c, r in ((.062, .0085), (.092, .0075), (.120, .0065))]
        return Netz.summe(T)
    T.append(feldteil(lambda x, y, z: smax(rbox(x, y, z, (.008, -.005, 0), (.022, .052, .062), .02), -x - .016, .01), (-.04, -.08, -.09), (.06, .08, .09), .006, {'hoch': .0006, 'mittel': .0015, 'niedrig': .006}[stufe_]).mat(0x1b1c1f, .55))
    for s in (-1, 1): T.append(rohr([(0.004, .004, s * .05), (-.002, .008, s * .11), (0, .012, s * .165)], [.016, .012, .010], 8 if stufe_ != 'niedrig' else 4).mat(0x2b2d31, .35, .8)); T.append(kasten(-.020, -.012, .010, .018, s * .042 - .009, s * .042 + .009, .003, 1 if stufe_ == 'hoch' else 0).mat(0xb02020 if s < 0 else 0xc9ccd0, .4, 0, 3, .02))
    T.append(rohr([(0.004, -.04, 0), (0, -.085, 0), (0, -.122, 0)], [.016, .012, .010], 8 if stufe_ != 'niedrig' else 4).mat(0x2b2d31, .35, .8))
    if stufe_ != 'niedrig': T.append(kasten(-.017, -.013, .160, .168, -.016, .016, .002, 1).mat(0xc8372d, .6)); T.append(dreher([(0, .003), (.012, .003), (.014, 0)], 20).dreh('y', -90).schieb(-.016, 0, 0).mat(0x8d9096, .3, 1))
    r = Netz.summe(T); return r

def sitz(z, fehler, x=0., farbe=0x1d1e21, mitte=0x2b2c30):
    """Schalensitz; Sitzfläche vorn +X."""
    def F(X, Y, Z):
        Z = Z - z; X = X - x; s = .36 * (Y - .30); Xr = X + s * .95
        a = rbox(X, Y - .06 * (X + .05), Z, (-.04, .235, 0), (.25, .055, .205), .05); w = rbox(X, Y, np.abs(Z), (-.03, .285, .205), (.24, .055, .042), .035)
        b = rbox(Xr, Y, Z, (-.32, .56, 0), (.055, .33, .20), .05); c = rbox(Xr, Y, np.abs(Z), (-.265, .58, .205), (.075, .21 , .038), .035); k = rbox(Xr, Y, Z, (-.315, .90, 0), (.05, .105, .125), .05)
        return smin(smin(smin(a, w, .05), smin(b, c, .05), .06), k, .07)
    m = feldteil(F, (x - .75, .14, z - .28), (x + .25, 1.05, z + .28), .016, fehler)
    i, o = schnitt(m, lambda p: np.maximum(np.abs(p[:, 2] - z) - .145, .24 - p[:, 1])); return Netz.summe([i.mat(mitte, .9), o.mat(farbe, .6)])

def fahrer(z, fehler, x=0., lenk=(.36, .73), anzug=0x24272d, helm=0xe9e9e6):
    """Fahrer mit Helm, Hände am Lenkrad."""
    lx, ly = lenk
    def K(X, Y, Z):
        Z = Z - z; A = np.abs(Z); X = X - x; r = kapsel(X, Y, Z, (-.17, .33, 0), (-.30, .70, 0), .145); sch = kapsel(X, Y, A, (-.29, .735, .0), (-.28, .72, .155), .07); o = kapsel(X, Y, A, (-.26, .70, .19), (-.02, .555, .245), .05); u = kapsel(X, Y, A, (-.02, .555, .245), (lx - x - .02, ly + .01, .175), .038); hd = kapsel(X, Y, A, (lx - x - .03, ly - .01, .172), (lx - x - .01, ly + .05, .168), .034); be = kapsel(X, Y, A, (-.12, .31, .10), (.30, .40, .12), .075); hals = kapsel(X, Y, Z, (-.28, .74, 0), (-.25, .84, 0), .062)
        return smin(smin(smin(smin(smin(r, sch, .08), o, .05), u, .03), hd, .03), smin(be, hals, .02), .06)
    def H(X, Y, Z): X = X - x + .235; Y = Y - .925; Z = Z - z; return smax(np.sqrt((X / 1.10) ** 2 + (Y / 1.04) ** 2 + (Z / .95) ** 2 + 1e-9) - .128, -Y - .095 - .12 * (X + .05), .03)
    k = feldteil(K, (x - .5, .15, z - .34), (x + .42, .95, z + .34), .014, fehler); a, b = schnitt(k, lambda p: np.maximum(p[:, 0] - lx + .075, .5 - p[:, 1])); h = feldteil(H, (x - .42, .78, z - .16), (x - .05, 1.09, z + .16), .010, fehler)
    vis = vieleck([(-.02, .03), (.25, .045), (.25, -.045), (.01, -.04)], .02); i, o = schnitt(h, lambda p: np.maximum(vis(p[:, 0] - x + .235, p[:, 1] - .925), 0 * p[:, 0] - 1))
    st, rest = schnitt(o, lambda p: np.abs(p[:, 2] - z) - .018)
    return Netz.summe([a.mat(anzug, .85), b.mat(0x101113, .8), versatz(i, -.002).mat(0x0a0c10, .06, .2), st.mat(0xc8372d, .25), rest.mat(helm, .22)])

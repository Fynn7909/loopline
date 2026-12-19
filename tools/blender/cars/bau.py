"""Baukasten für ein ganzes Auto: Lackteile mit Fugen, Scheiben, Schächte, Leuchten, Innenraum, Cockpit-Rahmen, Ausgabe.

Alles hier ist für jedes Auto gleich; Form und Ausschnitte stehen in <auto>_form.py und <auto>.py (siehe LIESMICH.md).
Ein Ausschnitt ist immer eine Funktion g(punkte) mit g < 0 in der Öffnung.
"""
import time
from kern import *
import kern, rad as R

SCHWARZ = 0x0d0e10
ZIEL = '../../../public/models/cars/'
vx = lambda p: p[:, 0]; vy = lambda p: p[:, 1]; vz = lambda p: p[:, 2]
def richtung(r): r = np.asarray(r, float); r = r / np.linalg.norm(r); return lambda v, n, b: np.tile(r, (len(v), 1))
nach_innen = lambda v, n, b: -n

def leiste(pfad, breite, dicke, auge, n=10):
    """Gepolsterte Leiste entlang eines Pfads, die Breitseite zeigt überall zum Auge."""
    p = np.array(pfad, float); k = len(p); t = np.gradient(p, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); e = np.asarray(auge) - p; e -= t * (e * t).sum(1, keepdims=True); e /= np.linalg.norm(e, axis=1, keepdims=True); q = np.cross(t, e)
    w = np.linspace(0, 2 * np.pi, n, endpoint=False); c, s = np.cos(w), np.sin(w); u = np.sign(c) * np.abs(c) ** .6; v = np.sign(s) * np.abs(s) ** .6; B = np.broadcast_to(breite, (k,)) / 2; D = np.broadcast_to(dicke, (k,)) / 2
    P = np.array([p[i] + B[i] * u[:, None] * q[i] + D[i] * v[:, None] * e[i] for i in range(k)]); m = gitter(P, zu_v=True, winkel=80)
    f = np.cross(m.v[m.t[:, 1]] - m.v[m.t[:, 0]], m.v[m.t[:, 2]] - m.v[m.t[:, 0]]); mi = p[np.argmin(((m.v[m.t].mean(1)[:, None] - p[None]) ** 2).sum(2), 1)]
    return m if (f * (m.v[m.t].mean(1) - mi)).sum() > 0 else m.wende()

def weg(punkte, n, weich=1.2):
    """Glatter, gleichmäßig verteilter Pfad durch die Punkte."""
    p = np.array(punkte, float); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]); f = np.linspace(0, s[-1], 200); q = np.stack([np.interp(f, s, p[:, i]) for i in range(3)], 1)
    g = gaussian_filter1d(q, weich * 200 / n, axis=0, mode='nearest'); rand = np.minimum(np.arange(200), np.arange(200)[::-1]) / (3 * weich * 200 / n); rand = np.clip(rand, 0, 1)[:, None]; q = q * (1 - rand) + g * rand
    return q[np.round(np.linspace(0, 199, n)).astype(int)]

def armatur_modern(s, loft, bogen, hut, farben, e):
    """Armaturenbrett, Mittelkonsole und Bildschirme des Sportwagens."""
    I, (LEDER, STOFF, EINSATZ, AKZENT) = s.innen, farben; lx, ly, lz = s.lenk0
    I.append(loft([(1.30, .680), (1.12, .690), (1.0, .708), (.80, .738), (.72, .7535), (.70, .7573), (.66, .765), (.60, .764), (.578, .750)], bogen, hut).mat(LEDER, .82))
    I.append(loft([(.578, .750), (.585, .743), (.625, .735), (.635, .67)], bogen, hut).mat(0x0c0d0e, .8)); I.append(loft([(.635, .67), (.590, .662), (.575, .645), (.585, .625), (.63, .595), (.66, .48), (.80, .30), (.98, .18)], bogen).mat(STOFF, .85)); I.append(loft([(.632, .692), (.628, .692), (.626, .676), (.634, .674)], bogen).mat(AKZENT, .5))
    if not s.niedrig:
        for a in (-.64, -.11, .13, .64): I.append(dreher([(.040, 0), (.040, .010), (.035, .013), (.031, .008), (.031, -.01), (0, -.01)], s.je(24, 14, 0), 30).dreh('y', -90).schieb(.618 + bogen(a), .712, a).mat(0x55585e, .3, .9).wende()); I.append(kasten(.612 + bogen(a), .622 + bogen(a), .709, .715, a - .030, a + .030, .002, 1).mat(0x16171a, .5))
        for d in (.0, .009): s.cockpit.append(loft([(.702 + d, .7586 - d * .19), (.7055 + d, .7579 - d * .19)], bogen, hut, winkel=80).mat(AKZENT, .7))   # Doppelnaht auf der Hutze
    # Mittelkonsole mit Wählhebel
    def ko(X, Y, Z): return smax(rbox(X, Y, Z, (.15, .36, 0), (.60, .16, .115), .04), Y - (.455 + .26 * stufe(.30, .66, X)), .03)
    I += [feldteil(ko, (-.55, .14, -.16), (.82, .72, .16), .016, e * 1.5).mat(0x2a2b30, .6), kasten(-.10, .30, .458, .466, -.075, .075, .004, 1).mat(0x111214, .25, 0, 7), kasten(.10, .15, .46, .525, -.016, .016, .010, 2).mat(0x9a9da2, .25, 1), kasten(-.02, .03, .466, .474, -.05, .05, .004, 1).mat(0x9a9da2, .3, 1)]
    # Bildschirmgehäuse; die Anzeigen selbst zeichnet das Spiel
    I += [kasten(lx + .170, lx + .186, ly - .013, ly + .075, lz - .14, lz + .14, .006, 1).mat(0x08090a, .4), kasten(.520, .536, .615, .753, -.085, .115, .006, 1).mat(0x08090a, .4), rohr([(lx, ly, lz), (lx + .24, ly - .065, lz)], .028, 10).mat(0x141517, .8)]
    s.schirme = [[lx + .169, ly + .031, lz, .262, .080, 0, .625, 0], [.5195, .684, .015, .180, .122, .64, 1, 0]]

class Auto:
    """Sammelt die Teile eines Autos in einer Stufe.

    raeder   [[x, y, z, Größe, Breite], …] der rechten Seite, vorn zuerst (Größe/Breite gegenüber rad.rad)
    auge     Augpunkt des Fahrers, lenkrad = (x, y, z) der Lenkradmitte
    fehler   zulässige Abweichung der Haut je Stufe, fein = Schrittweite des Rohnetzes
    """
    def __init__(s, name, form, stufe_, *, auge, lenkrad, raeder, radhaus, fehler=dict(hoch=.00085, mittel=.0034, niedrig=.0072), fein=dict(hoch=.008, mittel=.010, niedrig=.010)):
        s.t0 = time.time(); s.name, s.form, s.st, s.auge, s.lenkrad, s.raeder, s.radhaus = name, form, stufe_, auge, lenkrad, raeder, radhaus
        s.hoch, s.niedrig = stufe_ == 'hoch', stufe_ == 'niedrig'; kern.GROB[0] = s.niedrig; s.E, s.fein = fehler[stufe_], fein[stufe_]
        s.fugengrund = None; s.lack, s.teile, s.glas = [], [], []              # rechte Hälfte, wird gespiegelt
        s.mitte, s.innen = [], []                         # ganze Breite
        s.aussen = []                                     # im Cockpit ausgeblendet: Fahrer, eigener Sitz, Himmel, Scheibenränder
        s.huelle = []                                     # Anbauteile der rechten Hälfte, die im Cockpit verschwinden (Scheibenleisten, Bügel)
        s.cockpit, s.spiegel = [], []                     # nur im Cockpit zu sehen
        s.deko = []                                       # (g, farbe) aufgemalte Flächen im Lack, siehe dekor()
        s.extras = {}                                     # zusätzliche Angaben für src/cars/modell.ts
        s.schirme = []                                    # [x, y, z, Breite, Höhe, u0, u1, kipp] für src/cars/anzeige.ts
    def je(s, hoch, mittel, niedrig): return hoch if s.hoch else niedrig if s.niedrig else mittel
    def S(s, m, f=1.0): return einfach(m, s.E * min(f, 1.8 if s.niedrig else 3), s.form)
    def g_rad(s, p):
        """Radausschnitte; radhaus = [(x, y, Radius, z außen), …]."""
        x, y, z = p.T; return np.maximum(np.minimum.reduce([np.hypot(x - ax, y - ay) - r for ax, ay, r, _ in s.radhaus]), .52 - z)
    def hoehe(s, x, z):
        """Höhe der Außenhaut an (x, z), von oben gesucht."""
        x, z = np.broadcast_arrays(np.asarray(x, float), np.asarray(z, float)); y = np.linspace(1.6, .2, 1100).reshape(-1, *[1] * x.ndim); f = s.form.F(x[None], y, z[None]) < 0; return y.reshape(-1)[np.argmax(f, 0)]

    # ---------- Außenhaut ----------
    def lackteile(s, haut, P, fugen, scheiben, oeffnungen, breite=.0072, r=.0028):
        """Teilt P entlang der Fugen in Lackteile mit gerundeten Kanten. Der dunkle Fugengrund liegt dahinter (Leuchtart 9);
        von Weitem hebt ihn das Spiel an und gleicht ihn dem Lack an, damit die Fuge ausläuft statt zu flimmern."""
        teile = []
        if s.niedrig: teile = [P]
        else:
            for g in fugen: a, rest = schnitt(P, lambda p: g(p) + breite / 2); _, P = schnitt(rest, lambda p: g(p) - breite / 2); teile.append(a)
            teile.append(P)
        am_rad = lambda p: np.abs(s.g_rad(p)) < .004; dicht = lambda p: (np.min([np.abs(g(p)) for g in scheiben], 0) < .014) & (np.min([np.abs(g(p)) for g in fugen], 0) > breite)   # an den Scheiben schließt die Dichtung bündig an
        for m in teile:
            q = s.S(m, .8 if s.niedrig else 1); q.d['flach'] = q.d['n'].copy(); s.lack.append(q)
            if s.niedrig: continue
            s.lack += [kante(q, r, .018, 1, wahl=lambda p: ~am_rad(p) & ~dicht(p)), kante(q, .007, .03, 1, wahl=am_rad, richtung=richtung((0, 0, -1)))]
        if s.niedrig: return
        u = schnitt(schnitt(haut, s.g_rad)[1], lambda p: np.min([np.abs(g(p)) for g in fugen], 0) - .040)[0]
        for g in oeffnungen: u = schnitt(u, lambda p: g(p) + .004)[1]
        u = einfach(u, s.je(.0012, .003, 0), s.form); s.fugengrund = versatz(u, -.017).mat(0x050506, .95, 0, 9)
    def scheibe(s, m, g, rand, alpha, farbe=0x0b0f12):
        """Scheibe bündig in der Form: schwarzer Rand, dann Glas."""
        r, innen = schnitt(m, lambda p: -(g(p) + rand)); q = s.S(r, 2.5); s.huelle.append(q.mat(SCHWARZ, .18)); s.aussen.append(versatz(q, -.004).wende().doppelt().mat(0x0a0a0b, .9))
        gl = s.S(innen, 2).mat(farbe, .03); gl.d['ao'] = np.full(len(gl.v), alpha); s.glas.append(gl)
    def mulde(s, m, tiefe, boden, wand, f=3):
        """Vertiefte Öffnung (Leuchtengehäuse, Motorschacht): Boden und Wände."""
        q = s.S(m, f); s.teile += [versatz(q, -tiefe).mat(*boden), kante(q, .001, tiefe, 1, richtung=nach_innen).wende().mat(*wand)]; return q
    def deckglas(s, q, farbe, rau, alpha): g = q.kopie().mat(farbe, rau); g.d['ao'] = np.full(len(g.v), alpha); s.glas.append(versatz(g, -.002))
    def leuchtband(s, m, tiefe, farbe, art, f=2, seite=None): q = versatz(s.S(m, f), -tiefe); s.teile += [q.mat(farbe, .35, 0, art, 1), kante(q, .001, .013, 1).mat(farbe, .4, 0, art, .55)]
    def strahler(s, x, z, r, gier, farbe=0xf4f8ff):
        """Runde Scheinwerferlinse mit Metallring, 34 mm unter der Haut."""
        y = float(s.hoehe(x, z)) - .034; n = s.je(24, 14, 8); a = dreher([(0, .012), (r * .45, .009), (r * .78, 0), (r * .82, 0)], n, 50).mat(farbe, .08, 0, 1, 1); b = dreher([(r * .82, -.002), (r * .88, .010), (r, .012), (r * 1.06, .004), (r * 1.06, -.05)], n, 30).mat(0x5b5f66, .2, 1)
        s.teile += [m.dreh('y', 90).dreh('y', gier).dreh('z', 12).schieb(x, y, z) for m in (a, b)]
    def schacht(s, m, tiefe, r, gitter_tief, wand=0x0b0c0d):
        """Lufteinlass: Wände in Richtung r, hinten ein Wabengitter."""
        q = s.S(m, 3); r = np.asarray(r, float); r /= np.linalg.norm(r); s.teile.append(kante(q, .001, tiefe, 1, richtung=richtung(r)).wende().mat(wand, .75))
        for d, w in ((gitter_tief, (0x1a1b1e, .5, .3, 6)), (tiefe, (0x030303, 1))): k = q.kopie(); k.v = k.v + r * d; s.teile.append(k.mat(*w))
    def leitblech(s, m, g, versetzt, r):
        """Schmales Blech quer durch eine Öffnung: g < 0 ist das Blech."""
        q = s.S(schnitt(m, g)[0], 2); q.v = q.v + versetzt; s.teile += [q.mat(SCHWARZ, .3), kante(q, .002, .04, 1, richtung=richtung(r)).mat(SCHWARZ, .3)]
    def dekor(s, g, farbe=None, fein=1.):
        """Bemalung im Lack (Streifen, Zahlen), unter dem Klarlack. g bekommt Punkte des GANZEN Autos (z mit Vorzeichen).
        farbe None = Kontrastfarbe, die das Spiel passend zum Lack wählt (Weiß, auf hellem Lack Anthrazit).
        fein = größte Dreieckskante nahe am Rand der Bemalung; für Zahlen klein wählen."""
        s.deko.append((g, farbe, fein))
    def rundlicht(s, x, y, z, r, tag=True, n=None, glas=0xffffff):
        """Klassischer Rundscheinwerfer nach vorn (+X): Chromring, Spiegel, Lampe, gewölbtes Glas."""
        n = n or s.je(40, 22, 12); setz = lambda m: m.dreh('y', 90).schieb(x, y, z); T = [dreher([(r * .90, .004), (r * .95, .012), (r, .010), (r * 1.06, -.002), (r * 1.06, -.06)], n, 35).mat(0xc9ccd0, .10, 1), dreher([(r * .34, -.034), (r * .62, -.022), (r * .90, .002)], n, 50).mat(0xd4d8dd, .16, 1), dreher([(0, -.018), (r * .30, -.022), (r * .36, -.034)], s.je(24, 14, 8), 50).mat(0xfff6e6, .2, 0, 1, 1)]
        if tag: T.append(dreher([(r * .72, -.012), (r * .76, -.006), (r * .86, -.004), (r * .90, -.008)], n, 50).mat(0xeaf0f8, .3, 0, 5, .55))
        s.teile += [setz(m) for m in T]
        if s.hoch or not s.niedrig and glas == 0xffffff: g = setz(dreher([(0, .020), (r * .35, .018), (r * .7, .011), (r * .91, .003)], n, 70).mat(glas, .02)); g.d['ao'] = np.full(len(g.v), .06 if glas == 0xffffff else .30); s.glas.append(g)
    def radhaeuser(s):
        n = s.je(22, 14, 8)
        for ax, ay, r, zz in s.radhaus:
            w = np.linspace(-.62, np.pi + .62, n); m = gitter([[(ax + r * np.cos(a), ay + r * np.sin(a), z) for a in w] for z in (zz - .03, .52)], winkel=60); f = np.cross(m.v[m.t[:, 1]] - m.v[m.t[:, 0]], m.v[m.t[:, 2]] - m.v[m.t[:, 0]])
            if (f * (m.v[m.t].mean(1) - [ax, ay, .7])).sum() > 0: m = m.wende()
            s.teile += [m.mat(0x070708, .95), R.richte(gitter([[(ax + q * r * np.cos(a), ay + q * r * np.sin(a), .525) for a in w] for q in (0.02, 1)])).mat(0x070708, .95)]
    def schwert(s, kanten, mat=(0x17181b, .3, 0, 7)): m = gitter(kanten, winkel=35); s.teile.append((m if np.cross(m.v[m.t[0, 1]] - m.v[m.t[0, 0]], m.v[m.t[0, 2]] - m.v[m.t[0, 0]])[1] > 0 else m.wende()).mat(*mat))
    def endrohr(s, x, y, z, r=.060):
        n = s.je(36, 20, 12); s.teile += [dreher([(r - .014, -.10), (r - .014, 0), (r - .010, .006), (r - .003, .005), (r, -.002), (r, -.14)], n, 30).dreh('y', -90).schieb(x, y, z).mat(0xb4b6ba, .22, 1), dreher([(0, -.08), (r - .013, -.08)], n).dreh('y', -90).schieb(x, y, z).mat(0x020202, 1)]
    def fuehrungsstift(s, x):
        """Greift vorn in den Schlitz der Bahn."""
        s.mitte += [kasten(x + .30, x + .46, -.030, .10, -.006, .006, .005, 1).mat(0x2a2c30, .45, .8), kasten(x + .26, x + .50, .085, .10, -.04, .04, .006, 1).mat(0x0c0d0f, .6)]
    def wischer(s, *paare):
        if s.niedrig: return
        for a, b in paare:
            X, Z = np.linspace(a[0], b[0], 8), np.linspace(a[1], b[1], 8); s.mitte.append(rohr(np.stack([X, s.hoehe(X, np.abs(Z)) + .010, Z], 1), [.008, .008, .007, .006, .006, .005, .005, .004], 6).mat(0x0a0a0b, .5))

    # ---------- Innenraum ----------
    def innenraum(s, P, breit, frei, LEDER=0x303136, STOFF=0x36383e, EINSATZ=0x4a4c53, AKZENT=0xa6281f, ab=(0, 0), armatur=None, sitz={}, fahrer={}, beifahrer=True, spiegel=True):
        """Armaturenbrett, Türen, Konsole, Sitze, Fahrer. `P` = Haut ohne Öffnungen (für den Himmel), `breit(x)` = halbe
        Kabinenbreite auf Gürtelhöhe, `frei(p)` < 0 dort, wo Kabine über dem Rumpf liegt. `ab` = (dx, dy) schiebt die ganze
        Einrichtung gegenüber dem Sportwagen; alle Zahlen unten gelten vor diesem Schub. `armatur(s, loft, bogen, hut, farben)`
        ersetzt Armaturenbrett, Konsole und Anzeigen."""
        form, I = s.form, s.innen; e = s.je(.0006, .0026, .012); nz = s.je(28, 14, 6); dx, dy = ab; AB = np.array([dx, dy, 0.]); lx, ly, lz = s.lenk0 = np.array(s.lenkrad) - AB; breit0 = breit; breit = lambda x: breit0(x + dx); ff = lambda p: form.f(p + AB)
        k = einfach(schnitt(P, frei)[0], min(e * 3, .012), form); s.aussen += [versatz(k, -.018).wende().doppelt().mat(0x3c3d41, .95), kante(k, .002, .018, 1, richtung=nach_innen).doppelt().mat(0x101113, .6)]
        ab0 = [(l, len(l)) for l in (I, s.cockpit, s.aussen)]
        z = np.linspace(-.76, .76, nz)
        def loft(profil, wo=lambda z: 0 * z, hebe=lambda z: 0 * z, winkel=38): m = gitter([[(x + wo(a), y + hebe(a) * stufe(.80, .66, x), a) for x, y in profil] for a in z], winkel=winkel); f = np.cross(m.v[m.t[:, 1]] - m.v[m.t[:, 0]], m.v[m.t[:, 2]] - m.v[m.t[:, 0]]).sum(0); return m if f @ [-1, .6, 0] > 0 else m.wende()
        bogen = lambda a: -.10 * (a / .76) ** 2; hut = lambda a: .022 * glocke((a - lz) / .15)
        (armatur or armatur_modern)(s, loft, bogen, hut, (LEDER, STOFF, EINSATZ, AKZENT), e)
        # Wanne: Boden, Rückwand, Türen
        I.append(R.richte(gitter([[(x, .15, a) for a in (-.74, .74)] for x in (-.70, 1.0)]), (0, 1, 0)).mat(0x141517, .95))
        I.append(R.richte(gitter([[(-.63 - .10 * (y - .15), y, a) for a in np.linspace(-.76, .76, 4)] for y in (.15, .5, .88, 1.0)]), (1, 0, 0)).mat(STOFF, .95))
        xt = np.linspace(-.66, .86, s.je(18, 8, 5)); zt = lambda x, y: np.minimum(breit(x) - .035, .76) - .05 * glocke((y - .62) / .05) - .03 * stufe(.40, .30, y)
        for q in (-1, 1):
            Q = [[(x, y, q * zt(x, y)) for x in xt] for y in (.15, .30, .42, .50, .56, .60, .635, .67, .72, .80, .835, .845)]; Q.append([(x, .850, q * (zt(x, .85) + .05)) for x in xt]); m = schnitt(R.richte(gitter(Q, winkel=60), (0, 0, -q)), lambda p: ff(p) + .014)[0]; a, b = schnitt(m, lambda p: np.abs(p[:, 1] - .52) - .06); b, o = schnitt(b, lambda p: p[:, 1] - .735)
            I += [auto_normalen(a.v, a.t, 60).mat(EINSATZ, .9), auto_normalen(b.v, b.t, 60).mat(STOFF, .8), auto_normalen(o.v, o.t, 60).mat(LEDER, .75)]
            if s.niedrig: continue
            x0 = .12; I.append(rohr([(x0 + .28, .655, q * (zt(x0 + .28, .655) - .004)), (x0 + .20, .672, q * (zt(x0 + .2, .672) - .030)), (x0 + .08, .672, q * (zt(x0 + .08, .672) - .030)), (x0, .655, q * (zt(x0, .655) - .004))], .010, 8).mat(0x8d9096, .3, 1))
            s.cockpit.append(schnitt(R.richte(gitter([[(x, y, q * (zt(x, y) - .003)) for x in xt] for y in (.732, .738)]), (0, 0, -q)), lambda p: ff(p) + .006)[0].mat(AKZENT, .5, 0, 3, .12))
            I.append(dreher([(0, .004), (.052, .006), (.060, .010), (.066, .006), (.068, -.02)], s.je(28, 16, 0), 30).dreh('y', 180 if q > 0 else 0).schieb(.60, .40, q * (zt(.60, .40) - .004)).mat(0x17181b, .5, .4))
        if beifahrer: I.append(R.sitz(-lz, e * 5, x=-.10, **sitz))
        s.aussen += [R.sitz(lz, e * 5, x=-.10, **sitz), R.fahrer(lz, e * 5, x=-.08, lenk=(lx, ly), **fahrer)]
        if not s.niedrig and spiegel: s.aussen += [kasten(.300, .318, 1.018, 1.066, -.105, .105, .009, 1).mat(0x0c0d0e, .5), rohr([(.318, 1.045, 0), (.36, 1.07, 0)], .008, 6).mat(0x0c0d0e, .5)]
        for l, n in ab0: l[n:] = [m.schieb(dx, dy) for m in l[n:]]
        for t in s.schirme: t[0] += dx; t[1] += dy

    def rahmen(s, g_front, g_seite, oben=(.36, 1.275), ecke=(.30, 1.235, .60), hinten=-.50, spiegel=(.52, 1.225, -.02), ab=(0, 0), saeule_b=.034, kaefig=None):
        """Cockpit-Rahmen, nur vom Fahrerauge aus zu sehen: Scheibenrahmen aus einem Guss (A-Säulen, Dachkante), Brüstung der Türen,
        Dachhimmel, B-Säulen und Innenspiegel. Unten folgt er der echten Scheibe, oben liegt er absichtlich höher als das echte Dach:
        Sonst läge die Dachkante 12 cm vor dem Auge und deckte das obere Viertel des Bildes zu. Von außen ist er ausgeblendet."""
        A, C = np.array(s.auge), s.cockpit; dx, dy = ab; n = s.je(1.0, .7, .36); DUNKEL, HIMMEL = 0x3b3c41, 0x5a5b60
        # Rand der Scheibe auf der echten Haut suchen: je x das äußerste z, je z das vorderste x
        X = np.linspace(1.6, .1, 301) + dx; Z = np.linspace(0, .9, 181); XX, ZZ = np.meshgrid(X, Z, indexing='ij'); Y = s.hoehe(XX, ZZ); offen = g_front(np.stack([XX, Y, ZZ], 2).reshape(-1, 3)).reshape(XX.shape) < 0
        vorn_x = np.where(offen.any(0), X[np.argmax(offen, 0)], np.nan); seit_z = np.where(offen.any(1), Z[offen.shape[1] - 1 - np.argmax(offen[:, ::-1], 1)], np.nan)
        zb = Z[~np.isnan(vorn_x)]; zm = zb[-1]; i0 = np.argmax(seit_z > zm - .02); x0 = X[i0]; xs = np.linspace(x0, ecke[0] + .02, 12); h = lambda x: stufe(x0 - .1, ecke[0], x); ze = np.interp(xs, X[::-1], np.nan_to_num(seit_z, nan=zm)[::-1]); ye = np.array([s.hoehe(a, b) for a, b in zip(xs, ze)])
        saeule = [(a, b + (ecke[1] - ye[-1]) * h(a), c + (ecke[2] - ze[-1]) * h(a)) for a, b, c in zip(xs, ye, ze)]; d = np.array(saeule[0]) - saeule[1]; saeule = [tuple(np.array(saeule[0]) + d / np.linalg.norm(d) * .14), *saeule]
        kopf = [(oben[0] - (oben[0] - ecke[0]) * (a / ecke[2]) ** 2, oben[1] - (oben[1] - ecke[1]) * (a / ecke[2]) ** 2, a) for a in np.linspace(ecke[2] - .06, 0, 6)]; sp = lambda l: [(a, b, -c) for a, b, c in l]
        pf = weg([*sp(saeule), *sp(kopf), *kopf[::-1][1:], *saeule[::-1]], int(90 * n), 1.6); br = saeule_b + (.062 - saeule_b) * stufe(ecke[2] - .02, ecke[2] - .16, np.abs(pf[:, 2])); C.append(leiste(pf, br, .032, A, s.je(14, 10, 8)).mat(DUNKEL, .9))
        rohre = [pf] if kaefig is not None else []   # Überrollkäfig: Rohre liegen vom Auge aus genau vor dem Rahmen und kosten keine Sicht
        # Unterkante der Scheibe: dunkler Keramikrand und Ablage bis zum Armaturenbrett
        zz = np.linspace(-zm, zm, int(40 * n)); bx = np.interp(np.abs(zz), zb, vorn_x[~np.isnan(vorn_x)]); by = s.hoehe(bx, np.abs(zz)); C.append(leiste(np.stack([bx, by - .004, zz], 1), .014, .012, A, 6).mat(0x0b0c0d, .6))
        C.append(R.richte(gitter([[(a, b - .006, c) for a, b, c in zip(bx, by, zz)], [(a - .05, .700 + dy, c) for a, c in zip(bx, zz)], [(.86 + dx + 0 * a, .705 + dy, c) for a, c in zip(bx, zz)]]), (-.3, 1, 0)).mat(0x2c2d32, .9))
        # Türbrüstung: von der Unterkante der Seitenscheibe nach innen, dazu Dachholm, Himmel, B-Säule
        xt = np.linspace(hinten - .10, x0 + .10, int(22 * n) + 2); yy = np.linspace(.74, 1.05, 160) + dy; zg = np.linspace(.45, .99, 271); ka = []
        for x in xt:
            f = s.form.F(np.full((160, 1), x), yy[:, None], zg[None]) < 0; za = zg[np.maximum(f.shape[1] - 1 - np.argmax(f[:, ::-1], 1), 0)]; o = g_seite(np.stack([np.full(160, x), yy, za], 1)) < 0; ka.append((yy[np.argmax(o)], za[np.argmax(o)]) if o.any() else None)
        gut = [i for i, q in enumerate(ka) if q]; ky = np.interp(xt, xt[gut], [ka[i][0] for i in gut]); kz = np.interp(xt, xt[gut], [ka[i][1] for i in gut]); xf = xt[gut[-1]] - .08   # vorderer Fensterzwickel: dort steht die Brüstung höher
        for q in (-1, 1):
            P = [[(x, b + dy + .034 * glocke((x - xf) / .15), q * (c + dz + .02 * (dz > 0) * glocke((x - xf) / .15))) for x, b, c in zip(xt, ky, kz)] for dz, dy in ((.022, -.02), (.016, .012), (.004, .020), (-.030, .017), (-.050, .004), (-.062, -.018), (-.066, -.06), (-.060, -.13))]; C.append(R.richte(gitter(P, winkel=50), (0, .4, -q)).mat(0x3a3b41, .85))
            h0 = [(ecke[0] + .05, ecke[1] + .010, q * (ecke[2] + s.je(.012, .008, -.02))), (ecke[0] - .02, ecke[1] + .012, q * (ecke[2] + .030)), (.05 + dx, ecke[1] + .012, q * (ecke[2] + .02)), (hinten, ecke[1] - .01, q * (ecke[2] + .02))]; k = max(int(14 * n) + 3, 9); rohre += [weg(h0, k, .8)] if kaefig is not None else []; C.append(leiste(weg(h0, k, .8), s.je(.02, .02, .05) + s.je(.045, .045, .015) * stufe(0, .45, np.linspace(0, 1, k)), .03, A, 8).mat(DUNKEL, .9))
            C.append(leiste(weg([(hinten + .03, ecke[1], q * (ecke[2] + .02)), (hinten - .04, 1.05 + dy, q * .70), (hinten - .10, .80 + dy, q * .77)], int(10 * n) + 3, .8), .15, .03, A, 8).mat(DUNKEL, .9))
        for p in rohre: p = p[::2] if not s.hoch else p; C.append(rohr(p + (A - p) * .10, .0105, s.je(10, 8, 5)).mat(kaefig, .35))
        xd = np.linspace(hinten - .2, 1, 8); zd = np.linspace(-1, 1, int(14 * n) + 2); P = [[((hinten - .2) + (oben[0] - (oben[0] - ecke[0]) * b * b - hinten + .2) * a, oben[1] - (oben[1] - ecke[1]) * b * b + .012 + .02 * np.sin(np.pi * a), b * (ecke[2] + .02)) for b in zd] for a in np.linspace(0, 1, 7)]; C.append(R.richte(gitter(P), (0, -1, 0)).mat(HIMMEL, .95))
        C.append(R.richte(gitter([[(hinten - .2, y, a) for a in (-.8, .8)] for y in (.9 + dy, 1.3 + dy)]), (1, 0, 0)).mat(0x232428, .95))
        # Innenspiegel: Gehäuse und Fuß, die Glasfläche ist ein eigenes Netz (rechnet src/cars/material.ts)
        m = np.array(spiegel); e = A - m; e /= np.linalg.norm(e); nr = e + [-1, -.020, 0]; nr /= np.linalg.norm(nr); qu = np.cross([0, 1, 0], nr); qu /= np.linalg.norm(qu); ho = np.cross(nr, qu)
        w = np.linspace(0, 2 * np.pi, s.je(48, 32, 20), endpoint=False); um = np.stack([.112 * np.sign(np.cos(w)) * np.abs(np.cos(w)) ** .45, .027 * np.sign(np.sin(w)) * np.abs(np.sin(w)) ** .45], 1)
        ring = lambda k, t: m + um[:, :1] * k * qu + (um[:, 1:] + np.sign(um[:, 1:]) * (k - 1) * .10) * ho + nr * t
        geh = gitter([np.repeat((m - nr * .030)[None], len(w), 0), ring(.75, -.028), ring(.98, -.018), ring(1.045, -.004), ring(1.045, .002), ring(1.0, .003), ring(.985, .0005)], zu_v=True, winkel=45); f = np.cross(geh.v[geh.t[:, 1]] - geh.v[geh.t[:, 0]], geh.v[geh.t[:, 2]] - geh.v[geh.t[:, 0]]); geh = geh if (f * (geh.v[geh.t].mean(1) - m)).sum() > 0 else geh.wende(); C.append(geh.mat(0x0f1012, .45))
        C.append(rohr([m - nr * .02, m + [.025, .045, 0], (oben[0] + .07, oben[1] + .035, m[2])], [.010, .010, .014], 8).mat(0x0f1012, .5))
        gl = gitter([np.repeat(m[None], len(w), 0), ring(1.0, 0)], zu_v=True, winkel=80); gl.d['n'] = np.tile(nr, (len(gl.v), 1)); s.spiegel = [R.richte(gl, nr)]

    # ---------- Ausgabe ----------
    def bemalt(s, lack):
        """Trennt die aufgemalten Flächen scharf aus dem Lack; Form und Normalen bleiben gleich. Späteres liegt oben."""
        if not s.deko: return lack
        lack.d['dekor'] = np.zeros((len(lack.v), 4))
        for g, farbe, fein in s.deko:
            i, o = schnitt(verfeinert(lack, g, fein), g)
            if fein < 1: i, o = nachziehen(i, s.E * .5), nachziehen(o, s.E * .5)
            if not len(i.t): continue
            i.d['dekor'] = np.tile([0, 0, 0, .5] if farbe is None else [*linear(farbe), 1], (len(i.v), 1)); lack = Netz.summe([o, i])
        return lack
    def fertig(s, rad={}, sattel={}, lenkrad={}, offen=False):
        """Innenteile beschneiden, Verdeckung rechnen, GLB schreiben, Dreiecke melden."""
        ks = ('n', 'farbe', 'mr'); nur = lambda l: Netz.summe([Netz(m.v, m.t, **{k: m.d[k] for k in ks}) for m in l if len(m.t)]); drin = lambda m: m if offen else schnitt(m, lambda p: s.form.f(p) + .006)[0]   # nichts darf durch die Außenhaut stechen
        if s.fugengrund is not None:   # unter der Bemalung nimmt der Fugengrund von Weitem deren Farbe an
            u = s.fugengrund
            for g, farbe, fein in s.deko:
                if fein < 1: continue
                i, o = schnitt(verfeinert(u, g), g)
                if len(i.t): i.mat(farbe or 0x050506, .95, 0, 10 if farbe is None else 11); u = Netz.summe([o, i])
            s.teile.append(u)
        for m in s.lack:
            if 'flach' not in m.d: m.d['flach'] = m.d['n'].copy()
        lack = Netz.summe([Netz(m.v, m.t, n=m.d['n'], flach=m.d['flach']) for m in s.lack if len(m.t)]).doppelt(); lack = s.bemalt(lack); teile = Netz.summe([nur(s.teile).doppelt(), nur(s.mitte)]); innen = nur([drin(m) for m in s.innen]); aussen = Netz.summe([nur([drin(m) for m in s.aussen]), nur(s.huelle).doppelt()]); glas = Netz.summe(s.glas).doppelt()
        r, sa, lr = R.rad(s.st, **rad), R.sattel(**sattel), (lenkrad.pop('bau', None) or R.lenkrad)(s.st, **lenkrad); cock = nur(s.cockpit); sg = Netz.summe(s.spiegel)
        rd = []
        for ax, ay, z, sk, sb in s.raeder: q = Netz(r.v, r.t).skal(sk, sk, sb).schieb(ax, ay, z); rd += [q, q.spiegel()]
        li = Netz(lr.v, lr.t).dreh('z', -20).schieb(*s.lenkrad); n = 48 if s.niedrig else 128
        ao([lack, teile, innen, aussen], n, .55, extra=[*rd, li]); ao([r], n, .12, boden=False); ao([sa], n, .12, boden=False, extra=[Netz(r.v, r.t)]); ao([lr], n, .12, boden=False); ao([cock], n, .45, boden=False, extra=[innen])
        for m, a, b in ((lack, 1.12, 0), (teile, 1.12, 0), (innen, 1.3, .16), (cock, .95, .10)): m.d['ao'] = np.clip(m.d['ao'] * a + b, 0, 1)
        lack.d['farbe'] = lack.d.pop('flach') * .5 + .5   # der Lack braucht keine Punktfarbe, dort steht die Flächennormale
        z = glb(f'{ZIEL}{s.name}_{s.st}.glb', dict(lack=lack, teile=teile, innen=innen, fahrer=aussen, glas=glas, rad=r, sattel=sa, lenkrad=lr, cockpit=cock, spiegel=sg), dict(auge=list(s.auge), lenkrad=list(s.lenkrad), raeder=s.raeder, schirme=s.schirme, **s.extras))
        fest = z['lack'] + z['teile'] + z['innen'] + z['lenkrad'] + 4 * (z['rad'] + z['sattel']); print(s.st, z, f"| von außen {fest + z['fahrer'] + z['glas']}, im Cockpit {fest + z['cockpit'] + z['spiegel']}, {time.time() - s.t0:.0f} s"); return z

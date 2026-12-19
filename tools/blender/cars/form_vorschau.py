"""Schnelle Formprüfung ohne Details: sh lauf.sh form_vorschau.py <auto>  (etwa 5 s)
Schreibt public/models/cars/_form.glb; ansehen mit: node vorschau.mjs bogen.png "datei=/models/cars/_form.glb" '[…]'.
Liest VORSCHAU = dict(glas=[g…], dunkel=[g…]) aus <auto>.py. Nach dem Prüfen _form.glb wieder löschen."""
import sys, importlib
import numpy as np
from kern import *
import rad as R, bau
M = importlib.import_module(sys.argv[1]); h = float(sys.argv[2]) if len(sys.argv) > 2 else .012
m = M.form.netz(*getattr(M, 'GRENZEN', ((-2.4, .07, 0), (2.45, 1.7, 1.05))), h); m.d['n'] = M.form.normal(m.v); out = {}
if M.RADHAUS[0][0] < 9: _, m = schnitt(m, lambda p: np.maximum(np.minimum.reduce([np.hypot(p[:, 0] - ax, p[:, 1] - ay) - r for ax, ay, r, _ in M.RADHAUS]), .52 - p[:, 2]))
for k, gs in M.VORSCHAU.items():
    l = []
    for g in gs: a, m = schnitt(m, g); l.append(a)
    out[k] = Netz.summe([a for a in l if len(a.t)]).doppelt()
out['haut'] = m.doppelt(); r = R.rad('mittel', **getattr(M, 'RAD', {})); l = []
for x, y, z, k, b in M.RAEDER: q = r.skal(k, k, b).schieb(x, y, z); l += [q, q.spiegel()]
out['rad'] = Netz.summe(l); v = np.concatenate([a.v for a in out.values()]); print('Maße', np.round(v.min(0), 3), np.round(v.max(0), 3)); glb(bau.ZIEL + '_form.glb', out)

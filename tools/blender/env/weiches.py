"""Weiche Dinge fürs Kinderzimmer: Bettdecke (Stoffsimulation), Kopfkissen, Sitzkissen, Teddy.
Aufruf: flatpak run org.blender.Blender -b -P tools/blender/env/weiches.py
Gerechnet wird in Metern, exportiert in Spieleinheiten (× 64). Spiel: x = Blender x, y = Blender z, z = -Blender y.
"""
import bpy, bmesh, math, os, random
from mathutils import Vector, noise, Matrix
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../..')); OUT = os.path.join(ROOT, 'public/models/env/weiches.glb')
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; col = sc.collection

def obj(name, me): o = bpy.data.objects.new(name, me); col.objects.link(o); return o
def act(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o

def tasche(name, w, l, nx, ny, dick, f=None):
    """Zwei Stofflagen, am Rand vernäht. UV in Spieleinheiten."""
    bm = bmesh.new(); uv = bm.loops.layers.uv.new('UVMap'); V = {}
    def p(i, j, s):
        rand = i in (0, nx) or j in (0, ny); k = (i, j, 0 if rand else s)
        if k not in V:
            u, v = i / nx, j / ny; h = 0 if rand else s * dick * min(1, 6 * min(u, 1 - u, v, 1 - v) + .3); c = Vector(((u - .5) * l, (v - .5) * w, h)); V[k] = bm.verts.new(f(c, u, v) if f else c)
        return V[k]
    for s in (1, -1):
        for i in range(nx):
            for j in range(ny):
                q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
                if s < 0: q.reverse()
                fa = bm.faces.new([p(a, b, s) for a, b in q]); fa.smooth = True
                for lo, (a, b) in zip(fa.loops, q): lo[uv].uv = (a / nx * l * 64 / 40, b / ny * w * 64 / 40)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); return obj(name, me)

def kasten(name, a, b, bev=0.0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); 
    for v in bm.verts: v.co = Vector([(a[i] + b[i]) / 2 + v.co[i] * (b[i] - a[i]) for i in range(3)])
    if bev: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, segments=4, profile=.5, affect='EDGES')
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = obj(name, me); o.modifiers.new('c', 'COLLISION'); o.collision.thickness_outer = .004; o.collision.cloth_friction = 18; return o

def stoff(o, druck, shrink, frames, masse=.25, biege=.4, selbst=True, qual=8, pin=''):
    m = o.modifiers.new('t', 'CLOTH'); s = m.settings; s.vertex_group_mass = pin; m.collision_settings.friction = 40; s.quality = qual; s.mass = masse; s.tension_stiffness = s.compression_stiffness = 12; s.shear_stiffness = 4; s.bending_stiffness = biege; s.air_damping = 2
    s.use_pressure = True; s.uniform_pressure_force = druck; s.shrink_min = shrink; m.collision_settings.use_self_collision = selbst; m.collision_settings.self_distance_min = .004; m.collision_settings.distance_min = .004; m.collision_settings.collision_quality = 3
    m.point_cache.frame_start = 1; m.point_cache.frame_end = frames; sc.frame_start = 1; sc.frame_end = frames
    for k in range(1, frames + 1): sc.frame_set(k)
    act(o); bpy.ops.object.modifier_apply(modifier='t'); s2 = o.modifiers.new('s', 'SMOOTH'); s2.factor = .5; s2.iterations = 2; bpy.ops.object.modifier_apply(modifier='s')
    o.data.update(); P = [v.co for v in o.data.vertices]; print(o.name, 'fertig', [(round(min(p[i] for p in P), 2), round(max(p[i] for p in P), 2)) for i in range(3)])

# ---------- Decke: Ursprung = Mitte der Matratzenoberseite; Matratze 2,16 × 0,97 m
boden = [kasten('m', (-1.08, -.485, -.2), (1.08, .485, 0), .05), kasten('r', (-1.12, -.53, -.36), (1.12, .53, -.17), .012), kasten('wand', (-1.6, -.62, -.6), (1.6, -.555, .6)), kasten('fuss', (1.125, -.53, -.4), (1.17, .53, .2))]
def lage(c, u, v):
    # am Kopfende zurückgeschlagen, dazu Falten als Startstörung
    x = c.x + .30; y = c.y + .115; z = c.z + .10
    n = noise.noise(Vector((u * 5, v * 4, 1))) * .05 + noise.noise(Vector((u * 12, v * 9, 4))) * .02
    d = .26 - u
    if d > 0: x += 2 * d * 1.55 * .94; z += .075 + .10 * math.sin(min(1, d / .07) * math.pi / 2) * 1 + c.z * -2
    return Vector((x, y + n * .3, z + n))
de = tasche('decke', 1.26, 1.55, 120, 100, .022, lage); g = de.vertex_groups.new(name='fest'); g.add([v.index for v in de.data.vertices if v.co.y < -.49 and v.co.x > .05], 1, 'REPLACE'); stoff(de, 2.5, -.06, 60, pin='fest')
for o in boden: bpy.data.objects.remove(o)

# ---------- Kissen
b = kasten('b', (-2, -2, -.1), (2, 2, 0))
ki = tasche('kissen', .62, .42, 44, 60, .05, lambda c, u, v: c + Vector((0, 0, .12 + .015 * noise.noise(Vector((u * 4, v * 4, 2)))))); stoff(ki, 28, -.02, 50, biege=.5)
si = tasche('sitzkissen', .62, .62, 60, 60, .07, lambda c, u, v: Vector((c.x, c.y, c.z + .14 + .01 * noise.noise(Vector((u * 5, v * 5, 7)))))); stoff(si, 40, .0, 50, biege=.8)
bpy.data.objects.remove(b)

# ---------- Teddy, sitzend, schaut nach +x; Höhe etwa 0,58 m
FELL, HELL, DUNKEL = (.55, .33, .17), (.86, .70, .50), (.02, .018, .016)
T = [  # Mitte, Halbachsen, Drehung (y-Achse)
    ((0, 0, .17), (.135, .15, .17), 0), ((.01, 0, .27), (.11, .12, .10), 0), ((.02, 0, .43), (.125, .14, .12), 0), ((.115, 0, .40), (.065, .07, .052), 0),
    ((-.01, .115, .535), (.032, .055, .055), 0), ((-.01, -.115, .535), (.032, .055, .055), 0),
    ((.17, .125, .07), (.15, .066, .066), 0), ((.17, -.125, .07), (.15, .066, .066), 0), ((.305, .135, .095), (.042, .064, .088), 0), ((.305, -.135, .095), (.042, .064, .088), 0),
    ((.05, .165, .25), (.055, .055, .10), -.5), ((.05, -.165, .25), (.055, .055, .10), -.5), ((.12, .175, .165), (.05, .05, .055), -.4), ((.12, -.175, .165), (.05, .05, .055), -.4)]
bm = bmesh.new()
for c, r, a in T: bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1, matrix=Matrix.Translation(c) @ Matrix.Rotation(a, 4, 'Y') @ Matrix.Diagonal((*r, 1)))
me = bpy.data.meshes.new('baer'); bm.to_mesh(me); bm.free(); ba = obj('baer', me); act(ba)
m = ba.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = .007; bpy.ops.object.modifier_apply(modifier='r'); m = ba.modifiers.new('s', 'SMOOTH'); m.factor = .5; m.iterations = 9; bpy.ops.object.modifier_apply(modifier='s')
bm = bmesh.new(); bm.from_mesh(ba.data); uv = bm.loops.layers.uv.new('UVMap'); cl = bm.loops.layers.float_color.new('Color')
for f in bm.faces:
    f.smooth = True
    for l in f.loops:
        p = l.vert.co; n = l.vert.normal; y = abs(p.y)
        bauch = ((p.y / .10) ** 2 + ((p.z - .19) / .125) ** 2 < 1) and n.x > .25 and p.x < .2 and p.x > .05; schn = (p.x - .13) / .075; maul = ((p.x - .135) / .075) ** 2 + (p.y / .075) ** 2 + ((p.z - .395) / .058) ** 2 < 1
        sohle = p.x > .325 and ((y - .135) / .045) ** 2 + ((p.z - .095) / .062) ** 2 < 1; ohr = p.x > .005 and ((y - .12) / .034) ** 2 + ((p.z - .54) / .034) ** 2 < 1
        c = HELL if (bauch or maul or sohle or ohr) else FELL; l[cl] = (*c, 1); a = abs(n.x) > max(abs(n.y), abs(n.z)); b = abs(n.y) > abs(n.z)
        l[uv].uv = ((p.y, p.z) if a else (p.x, p.z) if b else (p.x, p.y)); l[uv].uv = l[uv].uv * 6.4
bm.to_mesh(ba.data); bm.free()
bm = bmesh.new(); cl = bm.loops.layers.float_color.new('Color')
def kugel(c, r, q=16): return bmesh.ops.create_uvsphere(bm, u_segments=q, v_segments=q // 2 + 2, radius=1, matrix=Matrix.Translation(c) @ Matrix.Diagonal((*r, 1)))
for s in (1, -1): kugel((.133, s * .052, .462), (.011, .013, .014))
kugel((.181, 0, .418), (.013, .022, .015), 18)
for k in range(13):  # genähter Mund
    t = (k / 12 - .5) * 2; kugel((.178 - .018 * t * t, t * .034, .378 + .012 * t * t), (.0035, .0042, .0035), 8)
for k in range(4): kugel((.181, 0, .404 - k * .008), (.0035, .0035, .0045), 8)
for f in bm.faces:
    f.smooth = True
    for l in f.loops: l[cl] = (*DUNKEL, 1)
me = bpy.data.meshes.new('baer_gesicht'); bm.to_mesh(me); bm.free(); ge = obj('baer_gesicht', me)
# Schal: zwei Lagen um den Hals, ein Ende hängt nach vorn
bm = bmesh.new(); uv = bm.loops.layers.uv.new('UVMap')
def band(pfad, w, d, zu=False):
    n = len(pfad); ringe = []
    for i, p in enumerate(pfad):
        t = (pfad[(i + 1) % n if zu else min(n - 1, i + 1)] - pfad[(i - 1) % n if zu else max(0, i - 1)]).normalized(); aus = (Vector((p.x, p.y, 0)) if zu else Vector((1, 0, 0))).normalized(); q = t.cross(aus).normalized(); r = []
        for k in range(12): a = k * math.pi / 6; r.append(bm.verts.new(p + q * math.copysign(abs(math.cos(a)) ** .6, math.cos(a)) * w + aus * math.sin(a) * d * (1 + .25 * math.sin(i * 1.3))))
        ringe.append(r)
    for i in range(n if zu else n - 1):
        for k in range(12):
            f = bm.faces.new([ringe[i][k], ringe[i][(k + 1) % 12], ringe[(i + 1) % n][(k + 1) % 12], ringe[(i + 1) % n][k]]); f.smooth = True
            for l, (a, b) in zip(f.loops, ((i, k), (i, k + 1), (i + 1, k + 1), (i + 1, k))): l[uv].uv = (a * .12, b * .05)
    if not zu: bm.faces.new(ringe[0][::-1]); bm.faces.new(ringe[-1])
band([Vector((.012 + .125 * math.cos(a), .128 * math.sin(a), .325 + .008 * math.sin(2 * a))) for a in [i * math.tau / 48 for i in range(48)]], .026, .016, True)
band([Vector((.145 + .02 * math.sin(t * 2.6), .045 + .02 * t, .33 - .15 * t)) for t in [i / 14 for i in range(15)]], .027, .010)
kn = bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1, matrix=Matrix.Translation((.142, .045, .325)) @ Matrix.Diagonal((.022, .03, .03, 1)))
for f in bm.faces: f.smooth = True
bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); me = bpy.data.meshes.new('baer_schal'); bm.to_mesh(me); bm.free(); sh = obj('baer_schal', me)

# ---------- Zwei Detailstufen, Export
def stufe(o, ziel, name):
    n = o.copy(); n.data = o.data.copy(); n.name = name; col.objects.link(n); act(n); tris = sum(len(p.vertices) - 2 for p in n.data.polygons)
    if tris > ziel: m = n.modifiers.new('d', 'DECIMATE'); m.ratio = ziel / tris; bpy.ops.object.modifier_apply(modifier='d')
    n.data.transform(Matrix.Scale(64, 4)); n.data.name = name
    for p in n.data.polygons: p.use_smooth = True
    print(name, sum(len(p.vertices) - 2 for p in n.data.polygons)); return n
aus = []
for o, hi, lo in ((de, 26000, 5000), (ki, 5000, 1200), (si, 5000, 1200), (ba, 12000, 3000), (ge, 3000, 1200), (sh, 2000, 900)): aus += [stufe(o, hi, o.name + '_hi'), stufe(o, lo, o.name + '_lo')]
bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in aus]
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_yup=True, export_materials='NONE', export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_animations=False)
print('OK', os.path.getsize(OUT))

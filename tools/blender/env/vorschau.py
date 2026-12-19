"""Schnelle Vorschau einer GLB-Datei: … -P vorschau.py -- datei.glb ziel.png [namensende]"""
import bpy, sys, math
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]; bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=a[0]); sc = bpy.context.scene
x = 0; teil = lambda n: n.startswith(('baer_ge', 'baer_sc')); baer = 0
for o in list(sc.objects):
    if o.type != 'MESH' or len(a) > 2 and not o.name.endswith(a[2]): bpy.data.objects.remove(o)
for o in sc.objects:
    if teil(o.name): continue
    o.location.x = x + o.dimensions.x / 2; x += o.dimensions.x + 10
    if o.name.startswith('baer'): baer = o.location.x
for o in sc.objects:
    if teil(o.name): o.location.x = baer
c = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', c); sc.collection.objects.link(co); sc.camera = co; c.type = 'ORTHO'; c.ortho_scale = x * 1.02; c.clip_end = 2000
t = Vector((x / 2, 0, 10)); co.location = t + Vector((x * .35, -x, x * .6)); co.rotation_euler = (t - co.location).to_track_quat('-Z', 'Y').to_euler()
sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.light = 'STUDIO'; sc.display.shading.show_cavity = True; sc.display.shading.color_type = 'VERTEX'; sc.display.shading.show_shadows = True
sc.render.resolution_x = 1800; sc.render.resolution_y = 900; sc.render.filepath = a[1]; bpy.ops.render.render(write_still=True)

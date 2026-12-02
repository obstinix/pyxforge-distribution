# Builds the home page's 3D assets in Blender and exports them as one glTF binary.
#
#   blender -b --factory-startup --python scripts/blender/workbench.py -- public/models/workbench.glb [preview.png]
#
# Everything is modelled from code so it can be rebuilt and reviewed:
#   Anvil   PyxForge's mark (internal/ui/brand) as a forged anvil: the mark's side profile,
#           a conical horn, a narrowed waist, splayed feet, chamfered edges and the hardy and
#           pritchel holes. Face centred on the origin, face plane at y = 0.
#   Hammer  a cross-peen forging hammer for the strike.
#   Floppy  a 3.5-inch disk: the boot sector is sector 0 of a disk, and QEMU boots the
#           example's 512 bytes as one.
# Low-poly on purpose: flat-shaded facets read as forged metal and stay a few kilobytes.
# Materials are named, not finished: the page sets its own (Smoked Kraft palette).
import math
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else 'workbench.glb'
PREVIEW = argv[1] if len(argv) > 1 else None

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def material(name, rgb, metal=0.0, rough=0.7):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    return m


M_STEEL = material('steel', (0.31, 0.28, 0.25), 0.55, 0.55)
M_FACE = material('face', (0.62, 0.6, 0.56), 0.8, 0.32)
M_WOOD = material('handle', (0.36, 0.25, 0.16), 0.0, 0.8)
M_DISK = material('disk', (0.09, 0.085, 0.08), 0.0, 0.6)
M_SHUTTER = material('shutter', (0.7, 0.7, 0.68), 0.9, 0.3)
M_LABEL = material('label', (0.82, 0.28, 0.35), 0.0, 0.75)


def obj_from_bm(name, bm, mats):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    return o


def cubic(p0, p1, p2, p3, n):
    pts = []
    for i in range(1, n + 1):
        t = i / n
        a = (1 - t) ** 3
        b = 3 * (1 - t) ** 2 * t
        c = 3 * (1 - t) * t ** 2
        d = t ** 3
        pts.append((a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]))
    return pts


# ---- anvil -----------------------------------------------------------------------------------
# The mark's anvil path in SVG units (y down). Same scale as the page's byte ingot: 0.028 per unit,
# so the flat face (x 98..216) is 3.3 long; 1.5 deep, about a third of the length, as anvils are.
SC = 0.028
CX, CY = 157, 104
DEPTH = 1.5


def P(x, y):
    return ((x - CX) * SC, -(y - CY) * SC)


# The body is the mark's profile without its horn; the horn is turned as a real cone below and
# fused on, so it reads round from every side instead of as a squashed extrusion.
prof = [(98, 104), (216, 104), (216, 132), (178, 132)]
prof += cubic((178, 132), (164, 132), (154, 142), (154, 156), 5)
prof += [(154, 166), (188, 180), (188, 204), (68, 204), (68, 180), (102, 166), (102, 156)]
prof += cubic((102, 156), (102, 147), (100, 141), (98, 137), 2)

bm = bmesh.new()
front = [bm.verts.new((*P(x, y), DEPTH / 2)) for x, y in prof]
back = [bm.verts.new((*P(x, y), -DEPTH / 2)) for x, y in prof]
bm.faces.new(front)
bm.faces.new(list(reversed(back)))
n = len(prof)
for i in range(n):
    j = (i + 1) % n
    bm.faces.new((front[i], front[j], back[j], back[i]))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

# Cross-section loops so the horn can taper and the waist can narrow.
for sx in (104, 205):
    x, _ = P(sx, 0)
    geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
    bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(x, 0, 0), plane_no=(1, 0, 0))
for sy in (150, 172, 188):
    _, y = P(0, sy)
    geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
    bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, y, 0), plane_no=(0, 1, 0))

x_horn0, _ = P(40, 0)
x_face0, _ = P(98, 0)
x_heel, _ = P(205, 0)
_, y_waist_top = P(0, 147)
_, y_waist_bot = P(0, 178)
_, y_feet = P(0, 186)
for v in bm.verts:
    x, y, z = v.co
    k = 1.0
    if x > x_heel:  # the heel narrows a little
        k *= 0.9
    if y_waist_bot < y < y_waist_top:  # the waist
        k *= 0.66
    if y <= y_feet:  # splayed feet
        k *= 1.12
    v.co.z = z * k
bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
anvil = obj_from_bm('Anvil', bm, [M_STEEL, M_FACE])

# The horn: a 12-sided cone from inside the body's front out to the mark's horn tip, flattened a
# little top to bottom as forged horns are, its top line just under the face.
tip_x, tip_y = P(40, 118)
base_x = x_face0 + 0.7
L = base_x - tip_x
bm = bmesh.new()
cone = bmesh.ops.create_cone(bm, cap_ends=True, segments=14, radius1=1.0, radius2=0.035, depth=L)['verts']
bmesh.ops.rotate(bm, verts=cone, cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(-90), 3, 'Y'))
for v in cone:
    v.co.y *= 0.56
    v.co.z *= 0.66
    # the horn droops a touch toward its tip
    t = (base_x - (v.co.x + (base_x + tip_x) / 2)) / L
    v.co.y += -0.61 + 0.13 * t
bmesh.ops.translate(bm, verts=cone, vec=((base_x + tip_x) / 2, 0, 0))
horn = obj_from_bm('Horn', bm, [])
fuse = anvil.modifiers.new('horn', 'BOOLEAN')
fuse.operation = 'UNION'
fuse.solver = 'EXACT'
fuse.object = horn
bpy.context.view_layer.objects.active = anvil
bpy.ops.object.modifier_apply(modifier='horn')
bpy.data.objects.remove(horn)

# The working face gets its own material: a polished strip on the forged body.
for poly in anvil.data.polygons:
    c = poly.center
    if poly.normal.y > 0.95 and c.y > -0.01 and c.x > x_face0 - 0.01:
        poly.material_index = 1

# Chamfer the hard edges so the facets catch light like forged metal.
bev = anvil.modifiers.new('chamfer', 'BEVEL')
bev.width = 0.05
bev.segments = 2
bev.profile = 0.7
bev.limit_method = 'ANGLE'
bev.angle_limit = math.radians(35)


def cutter(name, verts_xy, depth, at):
    bm2 = bmesh.new()
    top = [bm2.verts.new((x + at[0], at[1] + depth / 2, z + at[2])) for x, z in verts_xy]
    bot = [bm2.verts.new((x + at[0], at[1] - depth / 2, z + at[2])) for x, z in verts_xy]
    bm2.faces.new(top)
    bm2.faces.new(list(reversed(bot)))
    for i in range(len(top)):
        j = (i + 1) % len(top)
        bm2.faces.new((top[i], top[j], bot[j], bot[i]))
    bmesh.ops.recalc_face_normals(bm2, faces=bm2.faces)
    o = obj_from_bm(name, bm2, [])
    return o


hx, _ = P(209, 0)
hardy = cutter('hardy', [(-0.11, -0.11), (0.11, -0.11), (0.11, 0.11), (-0.11, 0.11)], 0.9, (hx, 0, 0))
px, _ = P(96, 0)
pritchel = cutter('pritchel', [(math.cos(a) * 0.07, math.sin(a) * 0.07) for a in [i * math.tau / 8 for i in range(8)]], 0.9, (px + 0.12, 0, 0.0))
for c in (hardy, pritchel):
    mod = anvil.modifiers.new('hole_' + c.name, 'BOOLEAN')
    mod.operation = 'DIFFERENCE'
    mod.solver = 'EXACT'
    mod.object = c
bpy.context.view_layer.objects.active = anvil
for m in list(anvil.modifiers):
    if m.type == 'BOOLEAN':
        bpy.ops.object.modifier_apply(modifier=m.name)
bpy.ops.object.modifier_apply(modifier='chamfer')
for c in (hardy, pritchel):
    bpy.data.objects.remove(c)

# ---- hammer ----------------------------------------------------------------------------------
# Cross-peen forging hammer. Head along x, handle down -y from the eye; pivot at the handle's end
# so the page can swing it from the wrist. An octagonal head (a striking face on +x, a wedge peen
# on -x) on an eight-sided handle that swells a little toward the eye.
bm = bmesh.new()
head = bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=0.19, radius2=0.19, depth=0.98)['verts']
bmesh.ops.rotate(bm, verts=head, cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(90), 3, 'Y'))
for v in head:
    if v.co.x < -0.2:  # the peen: the head narrows to a blunt wedge across the handle
        k = min(1.0, (-v.co.x - 0.2) / 0.29)
        v.co.y *= 1.0 - 0.72 * k
        v.co.x -= 0.06 * k
    if v.co.x > 0.38:  # the striking face, slightly crowned
        v.co.x += 0.02 * (1 - abs(v.co.y) / 0.19)
bmesh.ops.translate(bm, verts=head, vec=(0, 2.0, 0))
handle = bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=0.062, radius2=0.09, depth=2.0)['verts']
bmesh.ops.translate(bm, verts=handle, vec=(0, 0, 1.0))
bmesh.ops.rotate(bm, verts=handle, cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(-90), 3, 'X'))
hammer = obj_from_bm('Hammer', bm, [M_STEEL, M_WOOD])
for poly in hammer.data.polygons:
    if poly.center.y < 1.8:
        poly.material_index = 1
hb = hammer.modifiers.new('chamfer', 'BEVEL')
hb.width = 0.022
hb.segments = 2
hb.limit_method = 'ANGLE'
bpy.context.view_layer.objects.active = hammer
bpy.ops.object.modifier_apply(modifier='chamfer')

# ---- floppy ----------------------------------------------------------------------------------
# A 3.5-inch disk, 90 x 94 x 3.3 mm, scaled to 1.6 wide. Lies flat (y up); shutter at +z.
S = 1.6 / 90.0
W, Hh, T = 90 * S, 94 * S, 3.3 * S
bm = bmesh.new()
# outline with the write-protect corner cut (top-left in the disk's own view)
cut = 4 * S
outline = [(-W / 2, -Hh / 2), (W / 2, -Hh / 2), (W / 2, Hh / 2), (-W / 2 + cut, Hh / 2), (-W / 2, Hh / 2 - cut)]
top = [bm.verts.new((x, T / 2, -z)) for x, z in outline]
bot = [bm.verts.new((x, -T / 2, -z)) for x, z in outline]
bm.faces.new(top)
bm.faces.new(list(reversed(bot)))
for i in range(len(top)):
    j = (i + 1) % len(top)
    bm.faces.new((top[i], top[j], bot[j], bot[i]))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
body = obj_from_bm('Floppy', bm, [M_DISK, M_SHUTTER, M_LABEL])

# the sliding metal shutter over the head window, wrapping the top edge
bm = bmesh.new()
sv = bmesh.ops.create_cube(bm, size=1)['verts']
for v in sv:
    v.co = Vector((v.co.x * 48 * S, v.co.y * (T + 0.012), v.co.z * 28 * S))
bmesh.ops.translate(bm, verts=sv, vec=(6 * S, 0, -Hh / 2 + 14 * S - 0.001))
shutter = obj_from_bm('Shutter', bm, [M_SHUTTER])
# the label, raised a hair on the face
bm = bmesh.new()
lv = bmesh.ops.create_cube(bm, size=1)['verts']
for v in lv:
    v.co = Vector((v.co.x * 72 * S, v.co.y * 0.004, v.co.z * 46 * S))
bmesh.ops.translate(bm, verts=lv, vec=(0, T / 2 + 0.002, 18 * S))
label = obj_from_bm('Label', bm, [M_LABEL])
for o in (shutter, label):
    o.parent = body

# ---- tidy and export -------------------------------------------------------------------------
# Modelled with y up (as the page sees it); Blender is z-up, and the glTF exporter turns z-up back
# into y-up. Rotate the mesh data once so both agree.
for o in [ob for ob in scene.objects if ob.type == 'MESH']:
    o.data.transform(Matrix.Rotation(math.radians(90), 4, 'X'))
for o in (anvil, hammer, body):
    o.data.update()
    for p in o.data.polygons:
        p.use_smooth = False
anvil.location = (0, 0, 0)
hammer.location = (3.6, 2.4, 0)
body.location = (-4.2, -1.2, 0)

if PREVIEW:
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    scene.collection.objects.link(cam)
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = 12
    cam.location = (9, -9, 7)
    cam.rotation_euler = (Vector((0, 0, -0.6)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    scene.camera = cam
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy = 3.5
    sun.rotation_euler = (math.radians(50), math.radians(10), math.radians(30))
    scene.collection.objects.link(sun)
    scene.world = bpy.data.worlds.new('w')
    scene.world.color = (0.08, 0.07, 0.06)
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.display.shading.light = 'STUDIO'
    scene.display.shading.color_type = 'MATERIAL'
    scene.display.shading.show_cavity = True
    scene.render.resolution_x, scene.render.resolution_y = 1400, 900
    scene.render.filepath = PREVIEW
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam)
    bpy.data.objects.remove(sun)

for o in (anvil, hammer, body):
    o.location = (0, 0, 0)

bpy.ops.export_scene.gltf(
    filepath=OUT,
    export_format='GLB',
    export_apply=True,
    export_normals=True,
    export_texcoords=False,
    export_materials='EXPORT',
    export_yup=True,
)
print('EXPORTED', OUT)

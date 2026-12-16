# Builds the home page's 3D model in Blender and exports it as one glTF binary.
#
#   blender -b --factory-startup --python scripts/blender/forge.py -- public/models/forge.glb [preview.png]
#
# Two objects, both modelled from code so they can be rebuilt and reviewed:
#   Anvil   PyxForge's mark (internal/ui/brand) as a forged London-pattern anvil: the mark's side
#           profile with a step (table) before the horn, an arch between the feet, a waist that
#           narrows smoothly, a turned horn fused on, the hardy and pritchel holes, and every edge
#           rounded by a three-step bevel so the steel catches light along it. The face is centred
#           on the origin with its plane at y = 0, 3.3 units long.
#   Hammer  a cross-peen forging hammer; its origin is the end of the handle, the head along x.
# Smooth shading with sharp edges only where faces meet at more than 32 degrees. Materials are
# named; the page sets its own.
import math
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else 'forge.glb'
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


M_BODY = material('body', (0.2, 0.2, 0.21), 1.0, 0.5)
M_FACE = material('face', (0.7, 0.7, 0.7), 1.0, 0.22)
M_HEAD = material('head', (0.3, 0.3, 0.31), 1.0, 0.35)
M_WOOD = material('handle', (0.36, 0.25, 0.16), 0.0, 0.7)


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
        a, b, c, d = (1 - t) ** 3, 3 * (1 - t) ** 2 * t, 3 * (1 - t) * t ** 2, t ** 3
        pts.append((a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]))
    return pts


def smoothstep(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def apply_mods(o):
    bpy.context.view_layer.objects.active = o
    for m in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)


def finish(o, bevel, segments=3, angle=32):
    b = o.modifiers.new('round', 'BEVEL')
    b.width = bevel
    b.segments = segments
    b.profile = 0.5
    b.limit_method = 'ANGLE'
    b.angle_limit = math.radians(30)
    b.miter_outer = 'MITER_ARC'
    apply_mods(o)
    o.data.shade_smooth()
    o.data.set_sharp_from_angle(angle=math.radians(angle))


# ---- anvil -----------------------------------------------------------------------------------
SC = 0.028
CX, CY = 157, 104
DEPTH = 1.5


def P(x, y):
    return ((x - CX) * SC, -(y - CY) * SC)


# Side profile, SVG units, y down: the face from the step to the heel, the heel's underside, the
# waist, the feet with an arch between them, back up to the table and the face.
prof = [(110, 104), (216, 104), (216, 131), (182, 132)]
prof += cubic((182, 132), (165, 133), (156, 142), (155, 158), 8)
prof += cubic((155, 158), (156, 170), (172, 176), (190, 182), 6)
prof += [(190, 204), (146, 204)]
prof += cubic((146, 204), (140, 196), (116, 196), (110, 204), 8)
prof += [(66, 204), (66, 182)]
prof += cubic((66, 182), (84, 176), (100, 170), (101, 158), 6)
prof += cubic((101, 158), (102, 148), (100, 140), (98, 134), 6)
prof += [(98, 112), (110, 112)]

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

# A grid of cuts so the caps become quads and the width can change smoothly.
for sx in range(64, 220, 6):
    x, _ = P(sx + 0.5, 0)
    g = bm.verts[:] + bm.edges[:] + bm.faces[:]
    bmesh.ops.bisect_plane(bm, geom=g, plane_co=(x, 0, 0), plane_no=(1, 0, 0))
for sy in range(106, 204, 4):
    _, y = P(0, sy + 0.5)
    g = bm.verts[:] + bm.edges[:] + bm.faces[:]
    bmesh.ops.bisect_plane(bm, geom=g, plane_co=(0, y, 0), plane_no=(0, 1, 0))
for sz in (-0.5, -0.25, 0, 0.25, 0.5):
    g = bm.verts[:] + bm.edges[:] + bm.faces[:]
    bmesh.ops.bisect_plane(bm, geom=g, plane_co=(0, 0, sz * DEPTH * 0.9), plane_no=(0, 0, 1))

_, y_face = P(0, 104)
_, y_neck = P(0, 134)
_, y_waist = P(0, 160)
_, y_flare = P(0, 182)
x_heel, _ = P(200, 0)
for v in bm.verts:
    x, y, z = v.co
    # half-width as a smooth function of height: full under the face, 0.62 at the waist,
    # 1.16 at the feet; the heel tapers toward its end.
    if y >= y_waist:
        k = 1.0 - 0.38 * smoothstep(y_neck, y_waist, y)
    else:
        k = 0.62 + 0.54 * smoothstep(y_waist, y_flare, y)
    if x > x_heel:
        k *= 1.0 - 0.12 * smoothstep(x_heel, P(216, 0)[0], x)
    v.co.z = z * k
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
anvil = obj_from_bm('Anvil', bm, [M_BODY, M_FACE])

# The horn: a 40-sided cone from inside the table out to the mark's horn tip, flattened top to
# bottom as forged horns are, drooping a little toward the tip.
tip_x, tip_y = P(34, 119)
base_x = P(98, 0)[0] + 0.5
L = base_x - tip_x
bm = bmesh.new()
cone = bmesh.ops.create_cone(bm, cap_ends=True, segments=40, radius1=1.0, radius2=0.03, depth=L)['verts']
bmesh.ops.rotate(bm, verts=cone, cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(-90), 3, 'Y'))
for v in cone:
    t = (base_x - (v.co.x + (base_x + tip_x) / 2)) / L  # 0 at the base, 1 at the tip
    v.co.y *= 0.56 - 0.14 * t  # flatter toward the tip
    v.co.z *= 0.66
    v.co.y += -0.8 + 0.42 * t - 0.12 * t * t  # top line runs from the table down to the tip
bmesh.ops.translate(bm, verts=cone, vec=((base_x + tip_x) / 2, 0, 0))
horn = obj_from_bm('Horn', bm, [])
fuse = anvil.modifiers.new('horn', 'BOOLEAN')
fuse.operation = 'UNION'
fuse.solver = 'EXACT'
fuse.object = horn


def prism(name, pts, at, depth=1.0):
    bm2 = bmesh.new()
    top = [bm2.verts.new((x + at[0], at[1] + depth / 2, z + at[2])) for x, z in pts]
    bot = [bm2.verts.new((x + at[0], at[1] - depth / 2, z + at[2])) for x, z in pts]
    bm2.faces.new(top)
    bm2.faces.new(list(reversed(bot)))
    for i in range(len(top)):
        j = (i + 1) % len(top)
        bm2.faces.new((top[i], top[j], bot[j], bot[i]))
    bmesh.ops.recalc_face_normals(bm2, faces=bm2.faces)
    return obj_from_bm(name, bm2, [])


hx, _ = P(204, 0)
hardy = prism('hardy', [(-0.12, -0.12), (0.12, -0.12), (0.12, 0.12), (-0.12, 0.12)], (hx, 0, 0))
px, _ = P(118, 0)
pritchel = prism('pritchel', [(math.cos(a) * 0.075, math.sin(a) * 0.075) for a in [i * math.tau / 24 for i in range(24)]], (px, 0, 0))
for c in (hardy, pritchel):
    mod = anvil.modifiers.new('hole_' + c.name, 'BOOLEAN')
    mod.operation = 'DIFFERENCE'
    mod.solver = 'EXACT'
    mod.object = c
apply_mods(anvil)
for c in (horn, hardy, pritchel):
    bpy.data.objects.remove(c)

x_step = P(110, 0)[0]
finish(anvil, 0.035)
# the working face: the flat top from the step to the heel
for poly in anvil.data.polygons:
    c = poly.center
    if poly.normal.y > 0.985 and c.y > -0.02 and c.x > x_step:
        poly.material_index = 1

# ---- hammer ----------------------------------------------------------------------------------
bm = bmesh.new()
head = bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=0.19, radius2=0.19, depth=0.98)['verts']
bmesh.ops.rotate(bm, verts=head, cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(90), 3, 'Y'))
bmesh.ops.rotate(bm, verts=head, cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(22.5), 3, 'X'))
bmesh.ops.translate(bm, verts=head, vec=(0, 2.0, 0))
headobj = obj_from_bm('Head', bm, [M_HEAD])
bm = bmesh.new()
bmesh.ops.create_cone(bm, cap_ends=True, segments=24, radius1=0.06, radius2=0.085, depth=2.06)
bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, 1.03))
bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(-90), 3, 'X'))
handle = obj_from_bm('Handle', bm, [M_WOOD])
# peen: taper the head's -x end into a blunt wedge, crown the striking face
for v in headobj.data.vertices:
    if v.co.x < -0.2:
        k = min(1.0, (-v.co.x - 0.2) / 0.29)
        v.co.y = 2.0 + (v.co.y - 2.0) * (1.0 - 0.7 * k)
        v.co.x -= 0.05 * k
finish(headobj, 0.03, 3, 30)
finish(handle, 0.02, 2, 50)
headobj.parent = handle

# ---- export ----------------------------------------------------------------------------------
for o in [ob for ob in scene.objects if ob.type == 'MESH']:
    o.data.transform(Matrix.Rotation(math.radians(90), 4, 'X'))
    o.data.update()
print('TRIS anvil', sum(len(p.vertices) - 2 for p in anvil.data.polygons))

if PREVIEW:
    handle.location = (3.2, 0, 0)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    scene.collection.objects.link(cam)
    cam.data.lens = 60
    cam.location = (7.5, -9, 5)
    cam.rotation_euler = (Vector((0.4, 0, -0.8)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    scene.camera = cam
    scene.world = bpy.data.worlds.new('w')
    scene.world.color = (0.03, 0.03, 0.035)
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.display.shading.light = 'MATCAP'
    scene.display.shading.color_type = 'SINGLE'
    scene.display.shading.show_cavity = False
    scene.render.resolution_x, scene.render.resolution_y = 1200, 800
    scene.render.filepath = PREVIEW
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam)
    handle.location = (0, 0, 0)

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

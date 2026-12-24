# The picture behind every page: a ship's compass in its gimbal rings, half sunk in a heavy sea, under the
# stars. Pyxis is the mariner's compass. Everything in it is made here; nothing is loaded.
#
#   blender --factory-startup -b -P scripts/art/compass.py -- <wide|tall> <out.png> [samples] [share of full size]
#
# Made with Blender 5.3 and Cycles. scripts/art/finish.py turns the result into the files in src/assets/art.
import json
import math
import random
import sys

import bpy
import numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Euler, Vector

shape, out, *rest = sys.argv[sys.argv.index('--') + 1:]
samples = int(rest[0]) if rest else 200
share = float(rest[1]) if len(rest) > 1 else 1.0
TALL = shape == 'tall'
rand = random.Random(8)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


# ---- materials: the picture is grey, so a material is how light, how rough and how metal it is
def material(name, value, rough=0.5, metal=0.0, coat=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (value, value, value, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat
    return m


BRASS = material('brass', 0.86, 0.27, 1.0)
WORN = material('worn brass', 0.5, 0.42, 1.0)
CARD = material('card', 0.055, 0.8)
LIGHT = material('light half', 0.95, 0.55)
DARK = material('dark half', 0.012, 0.6)


def mesh(name, verts, faces, mats, which=None, smooth=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    for m in mats:
        me.materials.append(m)
    for i, p in enumerate(me.polygons):
        p.material_index = which[i] if which else 0
        p.use_smooth = smooth
    me.update()
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    return o


def lathe(name, profile, mat, segs=192, closed=False, smooth=True):
    """A profile of (radius, height) turned around the axis."""
    n = len(profile)
    verts = [(r * math.cos(a), r * math.sin(a), z) for k in range(segs) for a in [2 * math.pi * k / segs] for r, z in profile]
    faces = []
    for k in range(segs):
        for i in range(n if closed else n - 1):
            a, b = k * n + i, k * n + (i + 1) % n
            c, d = ((k + 1) % segs) * n + (i + 1) % n, ((k + 1) % segs) * n + i
            faces.append((a, d, c, b))
    return mesh(name, verts, faces, [mat], smooth=smooth)


def band(name, radius, thick, high, mat):
    """A flat ring with softened edges, as a gimbal ring is: high along the axis, thin across it."""
    e = min(thick, high) * 0.28
    r0, r1, z = radius - thick / 2, radius + thick / 2, high / 2
    o = lathe(name, [(r0 + e, -z), (r1 - e, -z), (r1, -z + e), (r1, z - e), (r1 - e, z), (r0 + e, z), (r0, z - e), (r0, -z + e)], mat, closed=True, smooth=False)
    return o


def rod(name, a, b, radius, mat):
    a, b = Vector(a), Vector(b)
    bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=radius, depth=(b - a).length, location=(a + b) / 2)
    o = bpy.context.object
    o.name = name
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = (b - a).to_track_quat('Z', 'Y')
    o.data.materials.append(mat)
    for p in o.data.polygons:
        p.use_smooth = len(p.vertices) == 4
    return o


def knob(name, at, radius, mat):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=24, radius=radius, location=at)
    o = bpy.context.object
    o.name = name
    o.data.materials.append(mat)
    bpy.ops.object.shade_smooth()
    return o


def empty(name, parent=None, rot=(0, 0, 0), loc=(0, 0, 0)):
    o = bpy.data.objects.new(name, None)
    scene.collection.objects.link(o)
    o.rotation_euler, o.location, o.parent = Euler(rot), loc, parent
    return o


def under(parent, *objects):
    for o in objects:
        o.parent = parent


# ---- the compass. North is +y of its card, up out of the card is +z.
D = math.radians
whole = empty('compass')
outer = empty('outer ring', whole)
inner = empty('inner ring', outer)
bowl = empty('bowl', inner)

# The card: a rose of thirty-two points, each folded along its middle, with one light and one dark side.
card = lathe('card', [(0, 0.0), (1.0, 0.0), (1.0, -0.03), (0, -0.03)], CARD, segs=256)
verts, faces, which = [], [], []
for turn, step, long, base, wide, lift in ((22.5, 45, 0.52, 0.22, 0.13, 0.016), (45, 90, 0.62, 0.17, 0.23, 0.034), (0, 90, 0.70, 0.14, 0.27, 0.055)):
    k = turn
    while k < 360 + turn:
        a = D(90 - k)
        along, side = Vector((math.cos(a), math.sin(a), 0)), Vector((math.sin(a), -math.cos(a), 0))
        n = len(verts)
        up = Vector((0, 0, 1))
        z0 = up * 0.004
        # tip, both shoulders, and the raised middle line down to the centre
        verts += [tuple(along * long + z0), tuple(along * base + side * wide * 0.62 + z0), tuple(along * base - side * wide * 0.62 + z0), tuple(along * base + up * lift * 1.9), tuple(up * lift * 1.9)]
        faces += [(n, n + 3, n + 1), (n, n + 2, n + 3), (n + 3, n + 4, n + 1), (n + 3, n + 2, n + 4)]
        which += [1, 0, 1, 0]
        k += step
rose = mesh('rose', verts, faces, [LIGHT, DARK], which)
boss = knob('boss', (0, 0, 0.09), 0.085, BRASS)
letters = []
for k, ch in enumerate('NESW'):
    c = bpy.data.curves.new(ch, 'FONT')
    c.body, c.size, c.extrude, c.offset, c.align_x, c.align_y = ch, 0.27, 0.012, 0.012, 'CENTER', 'CENTER'
    o = bpy.data.objects.new(ch, c)
    scene.collection.objects.link(o)
    a = D(-90 * k)
    o.location, o.rotation_euler = (0.80 * -math.sin(a), 0.80 * math.cos(a), 0.012), Euler((0, 0, a))
    c.materials.append(LIGHT)
    letters.append(o)
# The degrees: a light scale around the card, with longer marks at every fifteen.
marks = []
for i in range(72):
    long = 0.085 if i % 3 == 0 else 0.045
    a = D(i * 5)
    wide = 0.013 if i % 3 == 0 else 0.008
    c, s = math.cos(a), math.sin(a)
    q = [(0.985 - long, -wide), (0.985, -wide), (0.985, wide), (0.985 - long, wide)]
    marks.append([(c * x - s * y, s * x + c * y, 0.006) for x, y in q])
scale = mesh('degrees', [p for m in marks for p in m], [tuple(range(i * 4, i * 4 + 4)) for i in range(72)], [LIGHT])
line = lathe('scale line', [(0.885, 0.006), (0.895, 0.006)], LIGHT)
under(bowl, card, rose, boss, scale, line, *letters)
rim = lathe('rim', [(1.0, -0.05), (1.0, 0.07), (1.02, 0.105), (1.06, 0.12), (1.10, 0.105), (1.12, 0.07), (1.12, -0.05), (1.1, -0.09)], BRASS)
body = lathe('body', [(1.09, -0.06), (1.07, -0.25), (0.98, -0.5), (0.78, -0.75), (0.45, -0.92), (0.0, -0.98)], WORN)
under(bowl, rim, body)
for i in range(16):
    a = D(i * 22.5 + 11.25)
    under(bowl, knob('screw', (1.06 * math.cos(a), 1.06 * math.sin(a), 0.115), 0.017, WORN))
# The gimbal: the bowl hangs in the inner ring east and west, that ring in the outer one north and south.
under(inner, band('inner band', 1.235, 0.05, 0.15, BRASS))
under(outer, band('outer band', 1.42, 0.06, 0.19, BRASS))
for s in (-1, 1):
    under(inner, rod('pivot', (s * 1.10, 0, -0.02), (s * 1.22, 0, -0.02), 0.04, WORN), knob('pivot nut', (s * 1.275, 0, -0.02), 0.055, BRASS))
    under(outer, rod('pivot', (0, s * 1.24, 0), (0, s * 1.40, 0), 0.046, WORN), knob('pivot nut', (0, s * 1.475, 0), 0.07, BRASS))
    under(whole, rod('arm pivot', (s * 1.42, 0, 0), (s * 1.66, 0, 0), 0.055, WORN), knob('arm nut', (s * 1.68, 0, 0), 0.10, BRASS))
# The yoke that carries it all, going down into the water.
yoke_v, yoke_f = [], []
N = 72
for i in range(N + 1):
    a = math.pi + math.pi * i / N
    for r, z in ((1.58, -0.11), (1.71, -0.11), (1.71, 0.11), (1.58, 0.11)):
        yoke_v.append((r * math.cos(a), r * math.sin(a), z))
    if i:
        for j in range(4):
            p, q = (i - 1) * 4, i * 4
            yoke_f.append((p + j, q + j, q + (j + 1) % 4, p + (j + 1) % 4))
under(whole, mesh('yoke', yoke_v, yoke_f, [WORN]))

# How it lies: nearly upright, its card to the eye, every ring at an angle of its own.
whole.rotation_euler = Euler((D(79), D(0), D(-7)))
outer.rotation_euler = Euler((D(-15), 0, 0))
inner.rotation_euler = Euler((0, D(17), 0))
bowl.rotation_euler = Euler((D(8), D(-6), D(-14)))
whole.location = (0, 0, 0.5)

# ---- the sea: trains of steep waves, each point moved in a circle, so that crests are sharp and troughs
# are wide. The grid is as fine as the eye can see: narrow near the eye, wide far away.
AWAY = 5.6
rows = cols = 1100
near, far = AWAY - 1.1, AWAY + 60
dist = near * 0.15 * (far / (near * 0.15)) ** np.linspace(0, 1, rows)
Y0 = (dist - AWAY)[:, None] * np.ones((1, cols))
X0 = np.linspace(-1, 1, cols)[None, :] * (dist[:, None] * 0.62 + 1.2)
X, Y, Z = X0.copy(), Y0.copy(), np.zeros_like(X0)
fold = np.zeros_like(X0)
waves = random.Random(21 if TALL else 4)
wind = D(160 if TALL else 200)
trains = []
# On the tall picture the eye is higher and the waves are smaller, so that there are several of them.
size = 0.55 if TALL else 1.0
for long, high, many in ((3.4, 0.125, 2), (2.0, 0.090, 3), (1.15, 0.090, 4), (0.66, 0.050, 5), (0.38, 0.022, 6), (0.20, 0.0055, 7), (0.11, 0.0021, 7)):
    for _ in range(many):
        spread = 0.28 + 0.5 * min(1, 0.6 / long)
        trains.append((long * waves.uniform(0.82, 1.2) * size, high * waves.uniform(0.7, 1.15) / many ** 0.5 * 1.6 * size, wind + waves.gauss(0, spread), waves.uniform(0, 6.283)))
# The picture that closes the pages is cut from the same sea: src/engraving/scene.ts has these numbers.
print('waves', [[round(x, 4) for x in t] for t in trains])
steep = 0.6
# Quieter right before the eye, or it would look into a wall of water.
calm = 1.0 if TALL else 0.30 + 0.70 * np.clip((dist[:, None] - 1.2) / 2.2, 0, 1)
for long, high, way, phase in trains:
    k = 2 * math.pi / long
    dx, dy = math.cos(way), math.sin(way)
    # What is finer than the grid can carry would only be noise.
    keep = np.clip(long / (dist[:, None] * 0.06) - 0.6, 0, 1)
    a = high * calm * keep
    th = k * (dx * X0 + dy * Y0) + phase
    s, c = np.sin(th), np.cos(th)
    q = steep
    X += q * a * dx * c
    Y += q * a * dy * c
    Z += a * s
    fold += q * k * a * s


def noise(x, y, seed):
    """Smooth noise between 0 and 1."""
    lattice = np.random.default_rng(seed).random((256, 256))
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = x - i, y - j
    fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    at = lambda a, b: lattice[a & 255, b & 255]
    return (at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fy) + (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fy


# Foam: caps where the crests fold, and streaks that the wind draws down their backs.
along, across = X0 * math.cos(wind) + Y0 * math.sin(wind), -X0 * math.sin(wind) + Y0 * math.cos(wind)
warp = noise(X0 * 1.3 + 40, Y0 * 1.3 + 40, 1) * 1.2
lo, hi = np.percentile(fold, 82), np.percentile(fold, 97.5)
caps = np.clip((fold - lo) / (hi - lo), 0, 1) * (0.55 + 0.75 * noise(X0 * 5 + 9, Y0 * 5 + 9, 2))
veins = 1 - np.abs(2 * noise(across * 3.6 + warp * 2 + 60, along * 1.15 + warp + 60, 3) - 1)
foamy = np.clip(caps + 0.55 * np.clip((veins - 0.80) / 0.2, 0, 1) * np.clip((fold - np.percentile(fold, 35)) / (hi - lo) * 0.5, 0, 1), 0, 1)
# One crest that stands before the card.
bump = np.exp(-(((X0 - 0.25) * 0.55 + (Y0 + 1.25) * 1.0) / 0.42) ** 2 - ((X0 - 0.1) / 1.9) ** 2)
Z += 0.05 * bump
me = bpy.data.meshes.new('sea')
me.vertices.add(rows * cols)
me.vertices.foreach_set('co', np.stack([X, Y, Z], -1).astype(np.float32).ravel())
r, c = np.meshgrid(np.arange(rows - 1), np.arange(cols - 1), indexing='ij')
a = (r * cols + c).ravel()
quads = np.stack([a, a + 1, a + cols + 1, a + cols], -1).astype(np.int32)
me.loops.add(quads.size)
me.loops.foreach_set('vertex_index', quads.ravel())
me.polygons.add(len(quads))
me.polygons.foreach_set('loop_start', np.arange(0, quads.size, 4, dtype=np.int32))
me.polygons.foreach_set('loop_total', np.full(len(quads), 4, dtype=np.int32))
me.update()
me.validate()
me.shade_smooth()
white = me.attributes.new('foam', 'FLOAT', 'POINT')
white.data.foreach_set('value', foamy.astype(np.float32).ravel())
sea = bpy.data.objects.new('sea', me)
scene.collection.objects.link(sea)
water = bpy.data.materials.new('water')
water.use_nodes = True
nt = water.node_tree
p = nt.nodes['Principled BSDF']
p.inputs['Base Color'].default_value = (0.11, 0.11, 0.11, 1)
p.inputs['Roughness'].default_value = 0.42
p.inputs['IOR'].default_value = 1.36
p.inputs['Specular IOR Level'].default_value = 0.75
foam = nt.nodes.new('ShaderNodeBsdfPrincipled')
foam.inputs['Base Color'].default_value = (0.8, 0.8, 0.8, 1)
foam.inputs['Roughness'].default_value = 0.9
foam.inputs['Emission Color'].default_value = (1, 1, 1, 1)
foam.inputs['Emission Strength'].default_value = 0.22
attr = nt.nodes.new('ShaderNodeAttribute')
attr.attribute_name = 'foam'
ramp = nt.nodes.new('ShaderNodeValToRGB')
ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = 0.05, 0.9
mix = nt.nodes.new('ShaderNodeMixShader')
nt.links.new(attr.outputs['Fac'], ramp.inputs['Fac'])
nt.links.new(ramp.outputs['Color'], mix.inputs[0])
nt.links.new(p.outputs[0], mix.inputs[1])
nt.links.new(foam.outputs[0], mix.inputs[2])
nt.links.new(mix.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
sea.data.materials.append(water)

# ---- the sky: black above, a last light along the horizon
world = bpy.data.worlds.new('night')
scene.world = world
world.use_nodes = True
w = world.node_tree
bg = w.nodes['Background']
tc = w.nodes.new('ShaderNodeTexCoord')
sep = w.nodes.new('ShaderNodeSeparateXYZ')
sky = w.nodes.new('ShaderNodeValToRGB')
sky.color_ramp.interpolation = 'EASE'
el = sky.color_ramp.elements
el[0].position, el[0].color = 0.0, (0.030, 0.030, 0.030, 1)
el[1].position, el[1].color = 0.42, (0.0002, 0.0002, 0.0002, 1)
m1 = el.new(0.07)
m1.color = (0.008, 0.008, 0.008, 1)
w.links.new(tc.outputs['Generated'], sep.inputs[0])
w.links.new(sep.outputs['Z'], sky.inputs['Fac'])
w.links.new(sky.outputs['Color'], bg.inputs['Color'])
bg.inputs['Strength'].default_value = 0.8


# ---- light: the moon behind the left shoulder of the eye, a rim from behind, a little from the right
def area(name, at, to, size, power):
    l = bpy.data.lights.new(name, 'AREA')
    l.size, l.energy = size, power
    ob = bpy.data.objects.new(name, l)
    scene.collection.objects.link(ob)
    ob.location = at
    ob.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    return ob


C = Vector((0, 0, 0.5))
metal, wet = bpy.data.collections.new('metal'), bpy.data.collections.new('wet')
wet.objects.link(sea)
for ob in list(scene.collection.objects):
    if ob is not sea and ob.type in ('MESH', 'FONT'):
        metal.objects.link(ob)
for lamp in (area('moon', (-6.5, -5.5, 6.5), C, 1.6, 900), area('rim', (3.5, 7.5, 5.0), C, 2.4, 1500), area('edge', (-7.0, 4.5, 2.4), C, 1.6, 700), area('fill', (6.0, -6.5, 1.6), C, 4.0, 120)):
    lamp.light_linking.receiver_collection = metal
# Low over the water from behind, so that every wave has a lit back and a dark face.
low = bpy.data.lights.new('low', 'SUN')
low.energy, low.angle = 5.0, D(4)
ob = bpy.data.objects.new('low', low)
scene.collection.objects.link(ob)
ob.rotation_euler = Vector((0.95, -0.12, -0.34)).to_track_quat('-Z', 'Y').to_euler()
ob.light_linking.receiver_collection = wet
soft = bpy.data.lights.new('soft', 'SUN')
soft.energy, soft.angle = 1.1, D(20)
ob = bpy.data.objects.new('soft', soft)
scene.collection.objects.link(ob)
ob.rotation_euler = Vector((0.55, 0.75, -0.5)).to_track_quat('-Z', 'Y').to_euler()
ob.light_linking.receiver_collection = wet

# ---- the eye, low between the waves
cam = bpy.data.cameras.new('eye')
eye = bpy.data.objects.new('eye', cam)
scene.collection.objects.link(eye)
scene.camera = eye
W, H = (900, 1600) if TALL else (2000, 1250)
eye.location = (0, -AWAY, 0.9 if TALL else 0.42)
eye.rotation_euler = Euler((D(86 if TALL else 90), 0, 0))
cam.sensor_fit = 'VERTICAL'
cam.sensor_height = 24
SHOWN = 5.0 if TALL else 2.62  # how many units of height the picture shows at the compass
cam.lens = 24 * AWAY / SHOWN
if TALL:
    cam.shift_x, cam.shift_y = 0.0, -0.25
else:
    cam.shift_x, cam.shift_y = -0.17 * W / H, 0.0
cam.clip_end = 400

scene.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
for kind in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI', 'METAL', 'NONE'):
    try:
        prefs.compute_device_type = kind
        prefs.refresh_devices()
    except Exception:
        continue
    on = [d for d in prefs.devices if d.type == kind]
    if on:
        for d in prefs.devices:
            d.use = d.type == kind
        scene.cycles.device = 'GPU'
        break
scene.cycles.samples = samples
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 6
scene.render.resolution_x, scene.render.resolution_y = round(W * share), round(H * share)
scene.render.resolution_percentage = 100
scene.view_settings.view_transform = 'Standard'
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'BW'
scene.render.image_settings.color_depth = '16'
scene.render.filepath = out
bpy.ops.render.render(write_still=True)

# The card without the water: it turns by itself, so the site needs the part of it that is under water too.
sea.hide_render = True
scene.render.filepath = out.replace('.png', '-card.png')
bpy.ops.render.render(write_still=True)
sea.hide_render = False
bpy.context.view_layer.update()
where = [world_to_camera_view(scene, eye, bowl.matrix_world @ Vector(p)) for p in ((0, 0, 0), (1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0))]
open(out.replace('.png', '.json'), 'w').write(json.dumps([[p.x, 1 - p.y] for p in where]))

# The same view again, flat: the sky black, the compass grey, the sea white. finish.py treats them apart.
scene.render.filepath = out.replace('.png', '-parts.png')
scene.render.image_settings.color_depth = '8'
scene.cycles.samples = 8
scene.cycles.use_denoising = False
for c in world.node_tree.nodes:
    if c.type == 'BACKGROUND':
        world.node_tree.links.clear()
        c.inputs['Color'].default_value = (0, 0, 0, 1)
flat = {}
for name, value in (('grey', 0.214), ('white', 1.0)):
    m = flat[name] = bpy.data.materials.new(name)
    m.use_nodes = True
    m.node_tree.nodes.clear()
    e, s = m.node_tree.nodes.new('ShaderNodeEmission'), m.node_tree.nodes.new('ShaderNodeOutputMaterial')
    e.inputs['Color'].default_value = (value, value, value, 1)
    m.node_tree.links.new(e.outputs[0], s.inputs[0])
for ob in scene.objects:
    if ob.type in ('MESH', 'FONT'):
        for slot in ob.material_slots:
            slot.material = flat['white' if ob is sea else 'grey']
bpy.ops.render.render(write_still=True)
print('rendered', shape, scene.render.resolution_x, scene.render.resolution_y, 'on', scene.cycles.device)

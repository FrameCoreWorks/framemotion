"""FrameMotion layered photoreal scene for Blender: a rainy alley built in layers.

Every layer is its own function behind a switch, in the order of
references/workshop/blender-photoreal-layers.md. `--upto N` builds layers 1..N,
`--off 7,8` turns single layers off, so any render shows the layer below
without the effects above it. Nothing is downloaded: geometry, materials,
light, fog and rain are all generated here, deterministically from `--seed`.

Layers built by this script (sound and file QC happen outside Blender):
  1 model       grey blocking at real scale, bevels, composition camera
  2 camera      slow push-in and a small, seeded handheld drift
  3 base        one flat, physically plausible colour per object
  4 texture     grime, streaks, cracks and wear from procedural masks
  5 shading     wet asphalt and walls, puddles with a water coat
  6 light       warm practical lamp, cool window, backlight; work light off
  7 fog         a volume box with forward scattering (light shafts)
  8 rain        streaks from geometry nodes, ripples in the puddles
  9 lens        depth of field and motion blur
 10 post        AgX look, exposure, compositor bloom and lens dispersion
                (vignette and grain are added after the render with FFmpeg)

Blender 5.x (tested with the bpy 5.0.1 module) with fallbacks for 4.2+.
Run:
  blender -b --factory-startup --python layered_scene.py -- \
      --upto 10 --preset preview --frames 1-48 --out //render/alley_
  python layered_scene.py -- --upto 4 --still 24 --out /tmp/alley_
"""
import argparse
import json
import math
import os
import random
import sys

import bpy

LAYERS = {1: 'model', 2: 'camera', 3: 'base', 4: 'texture', 5: 'shading',
          6: 'light', 7: 'fog', 8: 'rain', 9: 'lens', 10: 'post'}

# Base colours (linear, never pure black or white), roughness, metallic.
SURFACES = {
    'asphalt': ((0.045, 0.045, 0.048), 0.85, 0.0),
    'brick': ((0.30, 0.16, 0.11), 0.80, 0.0),
    'plaster': ((0.42, 0.40, 0.36), 0.75, 0.0),
    'wood': ((0.24, 0.15, 0.08), 0.70, 0.0),
    'paint_metal': ((0.06, 0.11, 0.08), 0.45, 0.0),
    'steel': ((0.56, 0.57, 0.58), 0.40, 1.0),
    'frame': ((0.03, 0.03, 0.035), 0.50, 0.0),
}


def parse_args():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument('--upto', type=int, default=10, help='build layers 1..N (default 10)')
    p.add_argument('--off', default='', help='comma list of layers to switch off, e.g. 7,8')
    p.add_argument('--seed', type=int, default=7)
    p.add_argument('--aspect', default='9:16', choices=['9:16', '16:9', '1:1', '4:5'])
    p.add_argument('--preset', default='preview', choices=['check', 'preview', 'final'])
    p.add_argument('--engine', default='cycles', choices=['cycles', 'eevee'])
    p.add_argument('--fps', type=int, default=24)
    p.add_argument('--frames', default='1-120', help='frame range of the shot, e.g. 1-120')
    p.add_argument('--still', type=int, help='render one frame instead of the range')
    p.add_argument('--day-to-night', action='store_true', help='animate dusk to night over the shot')
    p.add_argument('--out', default='//render/alley_', help='output path prefix')
    p.add_argument('--save', help='also save the .blend here')
    p.add_argument('--no-render', action='store_true', help='build only (for tests)')
    a = p.parse_args(argv)
    off = {int(x) for x in a.off.split(',') if x.strip()}
    a.on = {n for n in LAYERS if n <= a.upto and n not in off}
    a.start, a.end = (int(x) for x in a.frames.split('-'))
    return a


# ---------------------------------------------------------------- helpers

def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return bpy.context.scene


def link(obj, coll=None):
    (coll or bpy.context.scene.collection).objects.link(obj)
    return obj


def box(name, size, loc, rot_z=0.0, bevel=0.012):
    """A cube mesh at real size (metres) with a bevel modifier: no razor edges."""
    import bmesh
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    bm.to_mesh(me)
    bm.free()
    ob = link(bpy.data.objects.new(name, me))
    ob.location, ob.rotation_euler.z = loc, rot_z
    if bevel:
        mod = ob.modifiers.new('Bevel', 'BEVEL')
        mod.width, mod.segments, mod.limit_method = bevel, 2, 'ANGLE'
    return ob


def cylinder(name, radius, depth, loc, rot=(0, 0, 0), verts=24):
    import bmesh
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=verts, radius1=radius, radius2=radius, depth=depth)
    bm.to_mesh(me)
    bm.free()
    for poly in me.polygons:
        poly.use_smooth = True
    ob = link(bpy.data.objects.new(name, me))
    ob.location, ob.rotation_euler = loc, rot
    return ob


def fcurves_of(obj):
    """F-curves of an object's action on 4.2-4.x (legacy) and 5.x (slotted actions)."""
    action = obj.animation_data.action
    if hasattr(action, 'fcurves') and not hasattr(action, 'layers'):
        return list(action.fcurves)
    from bpy_extras import anim_utils
    cb = anim_utils.action_get_channelbag_for_slot(action, obj.animation_data.action_slot)
    return list(cb.fcurves) if cb else []


def principled(mat):
    if mat.node_tree is None:        # 4.x needs use_nodes; 5.x materials come with nodes
        mat.use_nodes = True
    nt = mat.node_tree
    bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if bsdf is None:
        bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
        out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')
        nt.links.new(bsdf.outputs[0], out.inputs['Surface'])
    return nt, bsdf


def node(nt, kind, x=0, y=0, **props):
    n = nt.nodes.new(kind)
    n.location = (x, y)
    for k, v in props.items():
        setattr(n, k, v)
    return n


def socket(sockets, name, kind=None):
    """Find a socket by name (and type when names repeat); identifiers change between versions."""
    return next(s for s in sockets if s.name == name and (kind is None or s.type == kind))


def world_rgb(world, rgb, strength):
    if world.node_tree is None:
        world.use_nodes = True
    bg = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs['Color'].default_value = (*rgb, 1.0)
    bg.inputs['Strength'].default_value = strength
    return bg


# ---------------------------------------------------------------- layers

class Scene:
    """Shared state the layers read and extend; no globals."""

    def __init__(self, args):
        self.a = args
        self.rng = random.Random(args.seed)
        self.sc = bpy.context.scene
        self.objects = {}      # name -> (object, surface kind)
        self.mats = {}         # surface kind -> material
        self.wet = {}          # surface kind -> wetness 0..1 (layer 5)
        self.puddle_bump = None


def layer1_model(s):
    """Blocking: real scale, bevels, asymmetry, composition. One grey clay material."""
    r = s.rng
    add = lambda ob, kind: s.objects.__setitem__(ob.name, (ob, kind))
    add(box('Ground', (5.0, 18.0, 0.1), (0, 6.5, -0.05), bevel=0), 'asphalt')
    # Building faces: segments of different height, depth and lean, never a mirror image.
    for side, x in (('L', -2.2), ('R', 2.2)):
        y = -2.5
        while y < 15:
            w = r.uniform(3.0, 5.0)
            h = r.uniform(5.5, 10.0)
            dx = r.uniform(-0.12, 0.12)
            kind = 'brick' if r.random() < 0.6 else 'plaster'
            ob = box(f'Wall{side}_{y:.1f}', (0.4, w, h), (x + dx, y + w / 2, h / 2), rot_z=math.radians(r.uniform(-0.6, 0.6)))
            add(ob, kind)
            y += w + r.uniform(0.0, 0.25)
    add(box('WindowFrame', (0.08, 1.3, 1.6), (2.0 - 0.02, 5.4, 2.6), bevel=0.006), 'frame')
    add(box('LampArm', (0.5, 0.06, 0.06), (-1.8, 7.2, 3.3), bevel=0.004), 'steel')
    add(cylinder('LampHood', 0.16, 0.12, (-1.55, 7.2, 3.24)), 'frame')
    add(cylinder('Downpipe', 0.055, 7.5, (-1.95, 3.1, 3.75)), 'steel')
    add(box('Dumpster', (1.1, 1.8, 1.15), (1.45, 8.6, 0.58), rot_z=math.radians(-4), bevel=0.02), 'paint_metal')
    for i, (x, y, z, sz) in enumerate([(-1.4, 4.2, 0.22, 0.44), (-1.35, 4.75, 0.2, 0.40), (-1.42, 4.45, 0.62, 0.38)]):
        add(box(f'Crate{i}', (sz, sz, sz), (x, y, z), rot_z=math.radians(r.uniform(-12, 12)), bevel=0.01), 'wood')
    add(box('Kerb', (0.25, 16.0, 0.12), (1.85, 6.5, 0.06), bevel=0.01), 'plaster')
    clay = bpy.data.materials.new('Clay')
    _, bsdf = principled(clay)
    bsdf.inputs['Base Color'].default_value = (0.18, 0.18, 0.18, 1)
    bsdf.inputs['Roughness'].default_value = 0.6
    for ob, _kind in s.objects.values():
        ob.data.materials.append(clay)
    # Composition: eye height 1.55 m, 28 mm on a vertical frame, the lamp on a third line.
    cam_data = bpy.data.cameras.new('Cam')
    cam_data.lens, cam_data.sensor_fit, cam_data.sensor_width = 28, 'HORIZONTAL', 36
    cam = link(bpy.data.objects.new('Cam', cam_data))
    cam.location = (0.45, -1.6, 1.55)
    aim = link(bpy.data.objects.new('CamAim', None))
    aim.location = (-0.35, 10.0, 2.4)
    con = cam.constraints.new('TRACK_TO')
    con.target, con.track_axis, con.up_axis = aim, 'TRACK_NEGATIVE_Z', 'UP_Y'
    s.sc.camera, s.cam, s.aim = cam, cam, aim
    # Neutral work light for layers 1-5, replaced in layer 6: judge form and colour, not mood.
    world = bpy.data.worlds.new('World')
    s.sc.world = world
    world_rgb(world, (0.5, 0.5, 0.5), 0.6)
    sun = link(bpy.data.objects.new('WorkSun', bpy.data.lights.new('WorkSun', 'SUN')))
    sun.data.energy, sun.data.angle = 2.5, math.radians(8)
    sun.rotation_euler = (math.radians(50), math.radians(10), math.radians(30))
    s.work_light = sun


def layer2_camera(s):
    """Base motion on grey: a slow push of 0.9 m over the shot and a seeded drift of the aim."""
    a = s.a
    s.cam.location.y = -1.6
    s.cam.keyframe_insert('location', index=1, frame=a.start)
    s.cam.location.y = -0.7
    s.cam.keyframe_insert('location', index=1, frame=a.end)
    s.aim.keyframe_insert('location', frame=a.start)
    for fc in fcurves_of(s.cam):
        for kp in fc.keyframe_points:
            kp.interpolation, kp.easing = 'SINE', 'EASE_IN_OUT'
    for i, fc in enumerate(fcurves_of(s.aim)):
        m = fc.modifiers.new('NOISE')
        m.scale, m.strength, m.phase = 40.0, 0.05, s.a.seed * 13.0 + i * 7.0


def layer3_base(s):
    """One flat material per surface kind: plausible albedo, roughness, metallic."""
    for kind, (rgb, rough, metal) in SURFACES.items():
        mat = bpy.data.materials.new(f'M_{kind}')
        _, bsdf = principled(mat)
        bsdf.inputs['Base Color'].default_value = (*rgb, 1)
        bsdf.inputs['Roughness'].default_value = rough
        bsdf.inputs['Metallic'].default_value = metal
        s.mats[kind] = mat
    for ob, kind in s.objects.values():
        ob.data.materials[0] = s.mats[kind]


def layer4_texture(s):
    """Surface story with physical causes: grime low and in streaks, cracks, colour variation."""
    for kind, mat in s.mats.items():
        if kind in ('frame',):
            continue
        nt, bsdf = principled(mat)
        rgb = bsdf.inputs['Base Color'].default_value[:3]
        rough = bsdf.inputs['Roughness'].default_value
        coord = node(nt, 'ShaderNodeTexCoord', -1400, 0)
        # Large-scale colour variation: no surface is one even colour.
        var = node(nt, 'ShaderNodeTexNoise', -1100, 300)
        var.inputs['Scale'].default_value, var.inputs['Detail'].default_value = 0.8, 4.0
        nt.links.new(coord.outputs['Object'], var.inputs['Vector'])
        # Rain streaks run down walls: noise stretched along Z.
        mapping = node(nt, 'ShaderNodeMapping', -1100, 0)
        mapping.inputs['Scale'].default_value = (6.0, 6.0, 0.35)
        nt.links.new(coord.outputs['Object'], mapping.inputs['Vector'])
        streak = node(nt, 'ShaderNodeTexNoise', -900, 0)
        streak.inputs['Scale'].default_value, streak.inputs['Detail'].default_value = 3.0, 6.0
        nt.links.new(mapping.outputs['Vector'], streak.inputs['Vector'])
        # Dirt collects near the ground: a gradient from world Z.
        sep = node(nt, 'ShaderNodeSeparateXYZ', -1100, -300)
        nt.links.new(coord.outputs['Generated'] if kind == 'asphalt' else node(nt, 'ShaderNodeNewGeometry', -1300, -300).outputs['Position'], sep.inputs[0])
        low = node(nt, 'ShaderNodeMapRange', -900, -300)
        low.inputs['From Min'].default_value, low.inputs['From Max'].default_value = 0.0, 1.4
        low.inputs['To Min'].default_value, low.inputs['To Max'].default_value = 1.0, 0.0
        nt.links.new(sep.outputs['Z'], low.inputs['Value'])
        # Cracks: thin Voronoi cell edges.
        cracks = node(nt, 'ShaderNodeTexVoronoi', -900, -600, feature='DISTANCE_TO_EDGE')
        cracks.inputs['Scale'].default_value = 2.5
        nt.links.new(coord.outputs['Object'], cracks.inputs['Vector'])
        crack_mask = node(nt, 'ShaderNodeMapRange', -700, -600)
        crack_mask.inputs['From Min'].default_value, crack_mask.inputs['From Max'].default_value = 0.0, 0.018
        crack_mask.inputs['To Min'].default_value, crack_mask.inputs['To Max'].default_value = 1.0, 0.0
        nt.links.new(cracks.outputs['Distance'], crack_mask.inputs['Value'])
        # grime = max(streaks above 0.55, low gradient) ; darken by up to 55 %, add roughness.
        st = node(nt, 'ShaderNodeMapRange', -700, 0)
        st.inputs['From Min'].default_value, st.inputs['From Max'].default_value = 0.5, 0.7
        nt.links.new(streak.outputs['Fac'], st.inputs['Value'])
        grime = node(nt, 'ShaderNodeMath', -500, -100, operation='MAXIMUM')
        nt.links.new(st.outputs['Result'], grime.inputs[0])
        nt.links.new(low.outputs['Result'], grime.inputs[1])
        dirt = node(nt, 'ShaderNodeMath', -350, -200, operation='MAXIMUM')
        nt.links.new(grime.outputs[0], dirt.inputs[0])
        nt.links.new(crack_mask.outputs['Result'], dirt.inputs[1])
        base = node(nt, 'ShaderNodeMix', -500, 300, data_type='RGBA', blend_type='MULTIPLY')
        base.inputs['Factor'].default_value = 0.25
        socket(base.inputs, 'A', 'RGBA').default_value = (*rgb, 1)
        nt.links.new(var.outputs['Color'], socket(base.inputs, 'B', 'RGBA'))
        dark = node(nt, 'ShaderNodeMix', -200, 200, data_type='RGBA', blend_type='MULTIPLY')
        socket(dark.inputs, 'B', 'RGBA').default_value = (0.45, 0.43, 0.40, 1)
        nt.links.new(dirt.outputs[0], dark.inputs['Factor'])
        nt.links.new(socket(base.outputs, 'Result', 'RGBA'), socket(dark.inputs, 'A', 'RGBA'))
        nt.links.new(socket(dark.outputs, 'Result', 'RGBA'), bsdf.inputs['Base Color'])
        rmix = node(nt, 'ShaderNodeMapRange', -200, -200)
        rmix.inputs['To Min'].default_value, rmix.inputs['To Max'].default_value = rough, min(1.0, rough + 0.12)
        nt.links.new(dirt.outputs[0], rmix.inputs['Value'])
        nt.links.new(rmix.outputs['Result'], bsdf.inputs['Roughness'])
        s.rough_out = getattr(s, 'rough_out', {})
        s.rough_out[kind] = rmix.outputs['Result']
        s.base_out = getattr(s, 'base_out', {})
        s.base_out[kind] = socket(dark.outputs, 'Result', 'RGBA')


def layer5_shading(s):
    """Wet look: porous albedo darker, roughness lower, a water film as Coat; puddles on the ground."""
    porosity = {'asphalt': 0.85, 'brick': 0.7, 'plaster': 0.8, 'wood': 0.75, 'paint_metal': 0.15, 'steel': 0.1, 'frame': 0.1}
    for kind, mat in s.mats.items():
        nt, bsdf = principled(mat)
        wet = 1.0 if kind in ('asphalt', 'steel', 'paint_metal', 'frame') else 0.6
        p = porosity[kind]
        coat_w = socket(bsdf.inputs, 'Coat Weight')
        coat_w.default_value = 0.8 * wet
        socket(bsdf.inputs, 'Coat Roughness').default_value = 0.06
        socket(bsdf.inputs, 'Coat IOR').default_value = 1.33
        # Darken porous albedo (up to 55 % x porosity) and drop roughness.
        darken = node(nt, 'ShaderNodeMix', 50, 300, data_type='RGBA', blend_type='MULTIPLY')
        darken.inputs['Factor'].default_value = 1.0
        g = 1.0 - 0.55 * p * wet
        socket(darken.inputs, 'B', 'RGBA').default_value = (g, g, g, 1)
        src = getattr(s, 'base_out', {}).get(kind)
        if src is not None:
            nt.links.new(src, socket(darken.inputs, 'A', 'RGBA'))
        else:
            socket(darken.inputs, 'A', 'RGBA').default_value = bsdf.inputs['Base Color'].default_value[:]
        nt.links.new(socket(darken.outputs, 'Result', 'RGBA'), bsdf.inputs['Base Color'])
        rough = node(nt, 'ShaderNodeMath', 50, -100, operation='MULTIPLY')
        rough.inputs[1].default_value = 1.0 - 0.6 * wet
        rsrc = getattr(s, 'rough_out', {}).get(kind)
        if rsrc is not None:
            nt.links.new(rsrc, rough.inputs[0])
        else:
            rough.inputs[0].default_value = bsdf.inputs['Roughness'].default_value
        nt.links.new(rough.outputs[0], bsdf.inputs['Roughness'])
        if kind != 'asphalt':
            continue
        # Puddles: domain-warped noise on the ground; inside, mirror coat and a flat normal.
        coord = node(nt, 'ShaderNodeTexCoord', -400, -700)
        pn = node(nt, 'ShaderNodeTexNoise', -200, -700)
        pn.inputs['Scale'].default_value, pn.inputs['Detail'].default_value = 0.9, 3.0
        pn.inputs['Distortion'].default_value = 1.5
        nt.links.new(coord.outputs['Object'], pn.inputs['Vector'])
        mask = node(nt, 'ShaderNodeMapRange', 0, -700)
        mask.inputs['From Min'].default_value, mask.inputs['From Max'].default_value = 0.52, 0.56
        nt.links.new(pn.outputs['Fac'], mask.inputs['Value'])
        pr = node(nt, 'ShaderNodeMix', 250, -300, data_type='FLOAT')
        nt.links.new(mask.outputs['Result'], pr.inputs['Factor'])
        nt.links.new(rough.outputs[0], socket(pr.inputs, 'A', 'VALUE'))
        socket(pr.inputs, 'B', 'VALUE').default_value = 0.02
        nt.links.new(socket(pr.outputs, 'Result', 'VALUE'), bsdf.inputs['Roughness'])
        cw = node(nt, 'ShaderNodeMapRange', 250, -500)
        cw.inputs['To Min'].default_value, cw.inputs['To Max'].default_value = 0.8, 1.0
        nt.links.new(mask.outputs['Result'], cw.inputs['Value'])
        nt.links.new(cw.outputs['Result'], coat_w)
        # Asphalt grain bump outside puddles, none inside (water fills the cracks).
        grain = node(nt, 'ShaderNodeTexNoise', -200, -1000)
        grain.inputs['Scale'].default_value, grain.inputs['Detail'].default_value = 180.0, 2.0
        nt.links.new(coord.outputs['Object'], grain.inputs['Vector'])
        bump = node(nt, 'ShaderNodeBump', 250, -800)
        bump.inputs['Distance'].default_value = 0.002
        inv = node(nt, 'ShaderNodeMath', 50, -900, operation='SUBTRACT')
        inv.inputs[0].default_value = 0.3
        nt.links.new(mask.outputs['Result'], inv.inputs[1])
        clamp = node(nt, 'ShaderNodeClamp', 120, -900)
        nt.links.new(inv.outputs[0], clamp.inputs['Value'])
        nt.links.new(clamp.outputs[0], bump.inputs['Strength'])
        nt.links.new(grain.outputs['Fac'], bump.inputs['Height'])
        nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
        s.puddle = dict(nt=nt, mask=mask, coord=coord, bump=bump, bsdf=bsdf, coat_w=coat_w)


def layer6_light(s):
    """Motivated light: warm sodium-ish lamp (2700 K), cool window (7500 K), backlight at the alley end."""
    s.work_light.hide_render = True
    s.work_light.hide_viewport = True
    bg = world_rgb(s.sc.world, (0.010, 0.016, 0.035), 1.0)
    if s.a.day_to_night:
        bg.inputs['Strength'].default_value = 6.0
        bg.inputs['Strength'].keyframe_insert('default_value', frame=s.a.start)
        bg.inputs['Strength'].default_value = 1.0
        bg.inputs['Strength'].keyframe_insert('default_value', frame=s.a.end)
    lamp = link(bpy.data.objects.new('Lamp', bpy.data.lights.new('Lamp', 'SPOT')))
    lamp.data.color = (1.0, 0.62, 0.32)       # about 2700 K
    lamp.data.energy = 1500.0
    lamp.data.spot_size, lamp.data.spot_blend = math.radians(80), 0.35
    lamp.data.shadow_soft_size = 0.06
    lamp.location = (-1.55, 7.2, 3.07)        # below the bulb mesh, or the bulb blocks it
    lamp.rotation_euler = (math.radians(12), 0, 0)
    bulb = bpy.data.materials.new('M_Bulb')
    nt, bsdf = principled(bulb)
    socket(bsdf.inputs, 'Emission Color').default_value = (1.0, 0.62, 0.32, 1)
    socket(bsdf.inputs, 'Emission Strength').default_value = 40.0
    glass = cylinder('Bulb', 0.05, 0.05, (-1.55, 7.2, 3.16))
    glass.data.materials.append(bulb)
    win = bpy.data.materials.new('M_Window')
    nt, bsdf = principled(win)
    bsdf.inputs['Base Color'].default_value = (0.02, 0.02, 0.025, 1)
    socket(bsdf.inputs, 'Emission Color').default_value = (0.45, 0.62, 1.0, 1)   # about 7500 K
    socket(bsdf.inputs, 'Emission Strength').default_value = 6.0
    pane = box('WindowPane', (0.02, 1.15, 1.45), (1.93, 5.4, 2.6), bevel=0)
    pane.data.materials.append(win)
    area = link(bpy.data.objects.new('WindowSpill', bpy.data.lights.new('WindowSpill', 'AREA')))
    area.data.shape, area.data.size, area.data.size_y = 'RECTANGLE', 1.15, 1.45
    area.data.color, area.data.energy = (0.45, 0.62, 1.0), 120.0
    area.location, area.rotation_euler = (1.85, 5.4, 2.6), (0, math.radians(-90), 0)
    back = link(bpy.data.objects.new('BackLight', bpy.data.lights.new('BackLight', 'SPOT')))
    back.data.color, back.data.energy = (0.6, 0.72, 1.0), 700.0
    back.data.spot_size, back.data.spot_blend = math.radians(55), 0.5
    back.location = (0.3, 16.0, 6.0)
    con = back.constraints.new('TRACK_TO')
    con.target, con.track_axis, con.up_axis = s.cam, 'TRACK_NEGATIVE_Z', 'UP_Y'
    s.lamp = lamp


def layer7_fog(s):
    """Fog box: density from visibility (3.912 / metres), forward scattering for visible shafts."""
    visibility = 90.0
    fog = box('Fog', (6.0, 22.0, 9.0), (0, 7.0, 4.5), bevel=0)
    mat = bpy.data.materials.new('M_Fog')
    if mat.node_tree is None:
        mat.use_nodes = True
    nt = mat.node_tree
    for n in list(nt.nodes):
        if n.type == 'BSDF_PRINCIPLED':
            nt.nodes.remove(n)
    out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')
    vol = node(nt, 'ShaderNodeVolumePrincipled', -200, 0)
    vol.inputs['Density'].default_value = 3.912 / visibility
    vol.inputs['Anisotropy'].default_value = 0.6
    vol.inputs['Color'].default_value = (0.8, 0.85, 0.9, 1)
    nt.links.new(vol.outputs[0], out.inputs['Volume'])
    fog.data.materials.append(mat)
    ee = getattr(s.sc, 'eevee', None)
    if ee is not None:
        for attr, val in (('use_volumetric_shadows', True), ('volumetric_tile_size', '4'), ('volumetric_end', 40.0)):
            if hasattr(ee, attr):
                setattr(ee, attr, val)


def layer8_rain(s):
    """Rain from geometry nodes (world-fixed box, seeded, a pure function of time) and puddle ripples."""
    fps, speed = s.a.fps, 7.0                     # real rain falls at about 7 m/s
    shutter = 0.5                                  # 180 degrees; streak length = speed x exposure time
    length = speed * shutter / fps
    ng = bpy.data.node_groups.new('FM_Rain', 'GeometryNodeTree')
    ng.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    N = lambda kind, x, y: node(ng, kind, x, y)
    out = N('NodeGroupOutput', 900, 0)
    pts = N('GeometryNodePoints', 300, 0)
    pts.inputs['Count'].default_value = 9000
    rnd = N('FunctionNodeRandomValue', -500, 0)
    rnd.data_type = 'FLOAT_VECTOR'
    socket(rnd.inputs, 'Min', 'VECTOR').default_value = (-2.0, -1.5, 0.0)
    socket(rnd.inputs, 'Max', 'VECTOR').default_value = (2.0, 16.0, 8.0)
    socket(rnd.inputs, 'Seed').default_value = s.a.seed
    sep = N('ShaderNodeSeparateXYZ', -300, 0)
    ng.links.new(socket(rnd.outputs, 'Value', 'VECTOR'), sep.inputs[0])
    t = N('GeometryNodeInputSceneTime', -500, -300)
    fall = N('ShaderNodeMath', -300, -300)
    fall.operation = 'MULTIPLY'
    fall.inputs[1].default_value = speed
    ng.links.new(t.outputs['Seconds'], fall.inputs[0])
    z = N('ShaderNodeMath', -100, -200)
    z.operation = 'SUBTRACT'
    ng.links.new(sep.outputs['Z'], z.inputs[0])
    ng.links.new(fall.outputs[0], z.inputs[1])
    wrap = N('ShaderNodeMath', 50, -200)
    wrap.operation = 'FLOORED_MODULO'
    wrap.inputs[1].default_value = 8.0
    ng.links.new(z.outputs[0], wrap.inputs[0])
    comb = N('ShaderNodeCombineXYZ', 150, 0)
    ng.links.new(sep.outputs['X'], comb.inputs['X'])
    ng.links.new(sep.outputs['Y'], comb.inputs['Y'])
    ng.links.new(wrap.outputs[0], comb.inputs['Z'])
    ng.links.new(comb.outputs[0], pts.inputs['Position'])
    cyl = N('GeometryNodeMeshCylinder', 300, -300)
    cyl.inputs['Vertices'].default_value = 5
    cyl.inputs['Radius'].default_value = 0.0012
    cyl.inputs['Depth'].default_value = length
    inst = N('GeometryNodeInstanceOnPoints', 500, 0)
    ng.links.new(pts.outputs['Points'], inst.inputs['Points'])
    ng.links.new(cyl.outputs['Mesh'], inst.inputs['Instance'])
    setm = N('GeometryNodeSetMaterial', 700, 0)
    ng.links.new(inst.outputs['Instances'], setm.inputs['Geometry'])
    ng.links.new(setm.outputs['Geometry'], out.inputs[0])
    drop = bpy.data.materials.new('M_Rain')
    _, bsdf = principled(drop)
    socket(bsdf.inputs, 'Transmission Weight').default_value = 1.0
    bsdf.inputs['Roughness'].default_value = 0.05
    bsdf.inputs['IOR'].default_value = 1.33
    setm.inputs['Material'].default_value = drop
    rain = link(bpy.data.objects.new('Rain', bpy.data.meshes.new('Rain')))
    mod = rain.modifiers.new('FM_Rain', 'NODES')
    mod.node_group = ng
    if hasattr(rain, 'cycles') and hasattr(rain.cycles, 'use_motion_blur'):
        rain.cycles.use_motion_blur = False        # the streak already carries the blur
    p = getattr(s, 'puddle', None)
    if p:   # ripples: expanding rings from 4D Voronoi whose W is driven by the frame
        nt = p['nt']
        vor = node(nt, 'ShaderNodeTexVoronoi', -200, -1300)
        vor.voronoi_dimensions = '4D'
        vor.inputs['Scale'].default_value = 14.0
        nt.links.new(p['coord'].outputs['Object'], vor.inputs['Vector'])
        drv = vor.inputs['W'].driver_add('default_value').driver
        drv.type, drv.expression = 'SCRIPTED', f'frame / {fps} * 2.5'
        ring = node(nt, 'ShaderNodeMath', 0, -1300, operation='PINGPONG')
        ring.inputs[1].default_value = 0.08
        nt.links.new(vor.outputs['Distance'], ring.inputs[0])
        rb = node(nt, 'ShaderNodeBump', 400, -1100)
        rb.inputs['Distance'].default_value = 0.004
        nt.links.new(p['mask'].outputs['Result'], rb.inputs['Strength'])
        nt.links.new(ring.outputs[0], rb.inputs['Height'])
        nt.links.new(p['bump'].outputs['Normal'], rb.inputs['Normal'])
        nt.links.new(rb.outputs['Normal'], p['bsdf'].inputs['Normal'])
        nt.links.new(rb.outputs['Normal'], socket(p['bsdf'].inputs, 'Coat Normal'))


def layer9_lens(s):
    """Lens: focus on the lamp and crates zone at f/2.8, 180-degree shutter motion blur."""
    dof = s.cam.data.dof
    dof.use_dof, dof.aperture_fstop = True, 2.8
    dof.focus_distance = 6.5
    s.sc.render.use_motion_blur = True
    s.sc.render.motion_blur_shutter = 0.5


def layer10_post(s):
    """Look: AgX with a contrast look, exposure; compositor bloom and slight lens dispersion."""
    vs = s.sc.view_settings
    vs.view_transform = 'AgX'
    for look in ('AgX - Medium High Contrast', 'AgX - Base Contrast', 'None'):
        try:
            vs.look = look
            break
        except TypeError:
            continue
    vs.exposure = 0.3
    if hasattr(s.sc, 'compositing_node_group'):        # 5.0+: a node group is the compositor
        ng = bpy.data.node_groups.new('FM_Post', 'CompositorNodeTree')
        ng.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
        s.sc.compositing_node_group = ng
        rl = ng.nodes.new('CompositorNodeRLayers')
        out = ng.nodes.new('NodeGroupOutput')
    else:                                               # 4.2-4.5: scene.node_tree
        s.sc.use_nodes = True
        ng = s.sc.node_tree
        rl = next(n for n in ng.nodes if n.type == 'R_LAYERS')
        out = next(n for n in ng.nodes if n.type == 'COMPOSITE')
    glare = ng.nodes.new('CompositorNodeGlare')
    settings = {'Type': 'Bloom', 'Threshold': 1.0, 'Strength': 0.35, 'Size': 0.6}
    for name, val in settings.items():
        if name in glare.inputs:
            try:
                glare.inputs[name].default_value = val
            except (TypeError, ValueError):
                pass
        elif hasattr(glare, name.lower()):
            try:
                setattr(glare, 'glare_type' if name == 'Type' else name.lower(), val.upper() if name == 'Type' else val)
            except (TypeError, ValueError):
                pass
    lens = ng.nodes.new('CompositorNodeLensdist')
    if 'Dispersion' in lens.inputs:
        lens.inputs['Dispersion'].default_value = 0.012
    ng.links.new(rl.outputs['Image'], glare.inputs['Image'])
    ng.links.new(glare.outputs['Image'], lens.inputs['Image'])
    ng.links.new(lens.outputs['Image'], out.inputs[0])


BUILD = {1: layer1_model, 2: layer2_camera, 3: layer3_base, 4: layer4_texture, 5: layer5_shading,
         6: layer6_light, 7: layer7_fog, 8: layer8_rain, 9: layer9_lens, 10: layer10_post}


def render_settings(s):
    a, r = s.a, s.sc.render
    w, h = {'9:16': (1080, 1920), '16:9': (1920, 1080), '1:1': (1080, 1080), '4:5': (1080, 1350)}[a.aspect]
    r.resolution_x, r.resolution_y = w, h
    r.resolution_percentage = {'check': 20, 'preview': 50, 'final': 100}[a.preset]
    r.fps = a.fps
    s.sc.frame_start, s.sc.frame_end = a.start, a.end
    if a.engine == 'eevee':
        r.engine = 'BLENDER_EEVEE' if 'BLENDER_EEVEE' in {e.identifier for e in type(r).bl_rna.properties['engine'].enum_items} else 'BLENDER_EEVEE_NEXT'
    else:
        r.engine = 'CYCLES'
        c = s.sc.cycles
        c.samples = {'check': 8, 'preview': 48, 'final': 384}[a.preset]
        c.use_adaptive_sampling, c.adaptive_threshold = True, {'check': 0.1, 'preview': 0.05, 'final': 0.01}[a.preset]
        c.use_denoising = True
        c.seed, c.use_animated_seed = a.seed, True
        if hasattr(c, 'denoiser'):
            c.denoiser = 'OPENIMAGEDENOISE'
    if 10 not in a.on:   # below the post layer, judge plain AgX without a look or effects
        s.sc.view_settings.view_transform = 'AgX'
    r.image_settings.file_format = 'PNG'
    r.image_settings.color_depth = '16'


def main():
    a = parse_args()
    reset_scene()
    s = Scene(a)
    if 1 not in a.on:
        raise SystemExit('Layer 1 (model) is the base of every other layer and cannot be off')
    for n in sorted(a.on):
        BUILD[n](s)
    render_settings(s)
    tag = f'L{max(a.on):02d}' + (f'_off{a.off.replace(",", "-")}' if a.off else '')
    out = bpy.path.abspath(a.out) if a.out.startswith('//') else a.out
    os.makedirs(os.path.dirname(out) or '.', exist_ok=True)
    notes = {'layers_on': sorted(a.on), 'layer_names': {n: LAYERS[n] for n in sorted(a.on)},
             'seed': a.seed, 'aspect': a.aspect, 'preset': a.preset, 'engine': s.sc.render.engine,
             'frames': [a.start, a.end], 'fps': a.fps, 'blender': bpy.app.version_string}
    with open(f'{out}{tag}.json', 'w') as fh:
        json.dump(notes, fh, indent=1)
    if a.save:
        bpy.ops.wm.save_as_mainfile(filepath=a.save)
    if a.no_render:
        print(json.dumps(notes))
        return
    if a.still is not None:
        s.sc.frame_set(a.still)
        s.sc.render.filepath = f'{out}{tag}_f{a.still:04d}.png'
        bpy.ops.render.render(write_still=True)
    else:
        s.sc.render.filepath = f'{out}{tag}_'
        bpy.ops.render.render(animation=True)
    print(json.dumps(notes))


if __name__ == '__main__':
    main()

"""Example and test scene: eleven surfaces on balls, a ball that falls and bounces, a sign that swings to rest.

    blender -b --factory-startup --python material_board.py -- --still 20 --out board.png
    blender -b --factory-startup --python material_board.py -- --frames 1-72 --out frames/
    blender -b --factory-startup --python material_board.py -- --save board.blend      (then render_plan.py on it)

Also runs with the bpy module (python material_board.py -- ...). FrameMotion's own script. No network requests.
"""
import argparse
import math
import os
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import physics  # noqa: E402
import surfaces  # noqa: E402

FPS, R = 24, 0.05
NAMES = ['oak', 'stoneware', 'enamel', 'brass', 'alloy', 'stone', 'plaster', 'linoleum', 'cloth', 'paper', 'weave']


def material(name):
    make = getattr(surfaces, name)
    if name == 'cloth':
        return make(name, '#33506b', '#c9bfa9', 0.0022)
    if name == 'paper':
        return make(name, leaf=0.0012)
    return make(name, world=False) if name == 'plaster' else make(name)


def ball(name, loc, mat):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, radius=R, location=loc)
    ob = bpy.context.object
    ob.name = name
    bpy.ops.object.shade_smooth()
    ob.data.materials.append(mat)
    return ob


def bake(ob, path, index, fn, last):
    """One key a frame, straight between: any frame can be drawn alone."""
    for f in range(0, last + 2):
        value = getattr(ob, path)
        value[index] = fn(max(0.0, f / FPS))
        ob.keyframe_insert(path, index=index, frame=f)


def build(width, height, samples, last=72):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
    scene = bpy.context.scene
    scene.render.fps, scene.frame_start, scene.frame_end = FPS, 1, last
    scene.render.engine = 'CYCLES'
    scene.cycles.samples, scene.cycles.use_denoising, scene.cycles.seed = samples, True, 0
    scene.render.resolution_x, scene.render.resolution_y = width, height
    scene.render.image_settings.file_format = 'PNG'
    scene.view_settings.view_transform, scene.view_settings.look = 'AgX', 'AgX - Medium High Contrast'
    for i, name in enumerate(NAMES):
        ball(name, ((i % 4 - 1.5) * 0.125, 0.13 - (i // 4) * 0.13, R), material(name))
    drop = ball('drop', (1.5 * 0.125, -0.13, R), surfaces.enamel('red', '#b8322a', '#8e241e'))
    bake(drop, 'location', 2, lambda t: R + physics.fall(t - 0.25, 0.22, 0.55), last)
    bpy.ops.mesh.primitive_plane_add(size=3)
    bpy.context.object.data.materials.append(surfaces.plaster('table', '#d9d2c6', '#c3b8a6'))
    sign = bpy.data.objects.new('hinge', None)
    scene.collection.objects.link(sign)
    sign.location = (0, 0.3, 0.27)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, -0.08))
    board = bpy.context.object
    board.scale, board.parent = (0.2, 0.008, 0.07), sign
    board.data.materials.append(surfaces.oak('board', '#8c5f37', '#53341c'))
    for x in (-0.08, 0.08):
        bpy.ops.mesh.primitive_cylinder_add(radius=0.0015, depth=0.05, location=(x, 0, -0.024))
        bpy.context.object.parent = sign
        bpy.context.object.data.materials.append(surfaces.brass('rod'))
    bpy.ops.mesh.primitive_cylinder_add(radius=0.004, depth=0.5, location=(0, 0.3, 0.27), rotation=(0, math.pi / 2, 0))
    bpy.context.object.data.materials.append(surfaces.brass('rail'))
    bake(sign, 'rotation_euler', 0, lambda t: physics.swing(t, 0.6, 0.08), last)

    def lamp(loc, size, watts, color):
        light = bpy.data.lights.new('lamp', 'AREA')
        light.size, light.energy, light.color = size, watts, color
        ob = bpy.data.objects.new('lamp', light)
        ob.location = loc
        ob.rotation_euler = (Vector((0, 0, 0.05)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        scene.collection.objects.link(ob)
    lamp((-0.7, -0.5, 0.8), 0.25, 14, (1, 0.9, 0.78))
    lamp((0.8, 0.3, 0.6), 0.9, 5, (0.72, 0.84, 1))
    scene.world = bpy.data.worlds.new('sky')
    scene.world.use_nodes = True
    scene.world.node_tree.nodes['Background'].inputs[0].default_value = (0.35, 0.4, 0.5, 1)
    scene.world.node_tree.nodes['Background'].inputs[1].default_value = 0.35
    camera = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
    camera.data.lens, camera.location = 45, (0, -0.86, 0.5)
    camera.rotation_euler = (Vector((0, 0.06, 0.105)) - camera.location).to_track_quat('-Z', 'Y').to_euler()
    scene.collection.objects.link(camera)
    scene.camera = camera
    return scene


def main(argv):
    p = argparse.ArgumentParser(prog='material_board.py')
    p.add_argument('--still', type=int)
    p.add_argument('--frames')
    p.add_argument('--size', default='960x720')
    p.add_argument('--samples', type=int, default=48)
    p.add_argument('--out', default='board.png')
    p.add_argument('--save')
    a = p.parse_args(argv)
    scene = build(*map(int, a.size.split('x')), a.samples)
    if a.save:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(a.save))
    if a.still:
        scene.frame_set(a.still)
        scene.render.filepath = os.path.abspath(a.out)
        bpy.ops.render.render(write_still=True)
    if a.frames:
        scene.frame_start, scene.frame_end = map(int, a.frames.split('-'))
        scene.render.filepath = os.path.join(os.path.abspath(a.out), '')
        bpy.ops.render.render(animation=True)


if __name__ == '__main__':
    main(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])

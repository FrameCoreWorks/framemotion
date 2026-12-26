# Copyright (c) 2026 Seif Hashish. MIT License. Changed for FrameMotion (see README.md): stands alone, without the rest of its kit.
"""Surfaces with a history: what they are made of, how they were worked, and how they have been used.

A flat color with even shine is what makes a picture look computed. Each surface here varies its
color, its shine and its relief together, at three sizes at once: what you see across a room, at
arm's length and with your nose to it. Sizes are true (meters), so build objects at their true size.

  plaster linoleum oak paper cloth stoneware enamel brass alloy stone weave glassy     ready made
  Surface(name)                                                                       make your own

Numbers from the picture are N objects and take ordinary sums: (s.noise(40) * 0.3 + s.z * 2).sin().
"""
import bpy, math

def lin(h):
    """'#rrggbb' as linear light, the way Blender's color inputs expect it."""
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)

class N:
    def __init__(s, t, sock): s.t, s.sock = t, sock
    def _m(s, op, *o, a=None):
        m = s.t.nodes.new('ShaderNodeMath'); m.operation = op
        for i, v in enumerate(([a] if a is not None else [s]) + list(o)):
            if isinstance(v, N): s.t.links.new(v.sock, m.inputs[i])
            else: m.inputs[i].default_value = v
        return N(s.t, m.outputs[0])
    def __add__(s, o): return s._m('ADD', o)
    def __sub__(s, o): return s._m('SUBTRACT', o)
    def __mul__(s, o): return s._m('MULTIPLY', o)
    def __truediv__(s, o): return s._m('DIVIDE', o)
    def __rsub__(s, o): return s._m('SUBTRACT', s, a=o)
    __radd__, __rmul__ = __add__, __mul__
    def __pow__(s, o): return s._m('POWER', o)
    def __neg__(s): return s * -1
    def sin(s): return s._m('SINE')
    def cos(s): return s._m('COSINE')
    def exp(s): return s._m('EXPONENT')
    def abs(s): return s._m('ABSOLUTE')
    def frac(s): return s._m('FRACT')
    def floor(s): return s._m('FLOOR')
    def min(s, o): return s._m('MINIMUM', o)
    def max(s, o): return s._m('MAXIMUM', o)
    def step(s, a, b, lo=0.0, hi=1.0):
        """lo below a, hi above b, a soft slope between."""
        r = s.t.nodes.new('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP'; s.t.links.new(s.sock, r.inputs[0])
        for i, v in zip((1, 2, 3, 4), (a, b, lo, hi)): r.inputs[i].default_value = v
        return N(s.t, r.outputs[0])

class Surface:
    def __init__(s, name, world=False):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.n, s.l = s.t.nodes, s.t.links; s.b = s.n['Principled BSDF']; s.I = s.b.inputs
        g = s.n.new('ShaderNodeNewGeometry'); c = s.n.new('ShaderNodeTexCoord'); s.p = g.outputs['Position'] if world else c.outputs['Object']; s.geo = g
        q = s.n.new('ShaderNodeSeparateXYZ'); s.l.new(s.p, q.inputs[0]); s.x, s.y, s.z = (N(s.t, o) for o in q.outputs)
        q = s.n.new('ShaderNodeSeparateXYZ'); s.l.new(g.outputs['Normal'], q.inputs[0]); s.up = N(s.t, q.outputs[2])
    def value(s, v=0.0): n = s.n.new('ShaderNodeValue'); n.outputs[0].default_value = v; return N(s.t, n.outputs[0]), n.outputs[0]
    def at(s, x, y, z):
        """A place to read a pattern at, from three numbers."""
        q = s.n.new('ShaderNodeCombineXYZ')
        for i, v in enumerate((x, y, z)):
            if isinstance(v, N): s.l.new(v.sock, q.inputs[i])
            else: q.inputs[i].default_value = v
        return q.outputs[0]
    def _tex(s, kind, scale, stretch, where):
        x = s.n.new(kind); src = where or s.p
        if stretch: m = s.n.new('ShaderNodeMapping'); m.inputs['Scale'].default_value = stretch; s.l.new(src, m.inputs[0]); src = m.outputs[0]
        s.l.new(src, x.inputs['Vector']); x.inputs['Scale'].default_value = scale; return x
    def noise(s, scale, detail=5, rough=0.55, warp=0.0, stretch=None, where=None):
        x = s._tex('ShaderNodeTexNoise', scale, stretch, where); x.inputs['Detail'].default_value = detail; x.inputs['Roughness'].default_value = rough; x.inputs['Distortion'].default_value = warp; return N(s.t, x.outputs[0])
    def cells(s, scale, edge=False, stretch=None, where=None):
        """Distance to the nearest scattered point, or to the border between two."""
        x = s._tex('ShaderNodeTexVoronoi', scale, stretch, where); x.feature = 'DISTANCE_TO_EDGE' if edge else 'F1'; return N(s.t, x.outputs['Distance'])
    def scratches(s, scale=9, keep=0.02):
        """Fine hair scratches lying every way, few and uneven."""
        out = None
        for k, (sx, sy) in enumerate(((1, 26), (24, 1.4), (9, 11))):
            v = s.noise(scale * (1 + k * 0.3), 1, 0.4, 0.12, (sx, sy, 1 + k)); line = (v - 0.5).abs().step(0, keep, 1, 0) * s.noise(scale * 0.5 + k, 2).step(0.52, 0.66); out = line if out is None else out.max(line)
        return out
    def crevice(s, size=0.01):
        """1 where two surfaces meet and dirt gathers, 0 in the open."""
        a = s.n.new('ShaderNodeAmbientOcclusion'); a.inputs['Distance'].default_value = size; a.samples = 4; return 1 - N(s.t, a.outputs['AO'])
    def color(s, *stops):
        """color(base, (amount N, color), ...): each laid over the last."""
        out = None
        for i, c in enumerate(stops):
            if i == 0: out = c; continue
            f, c = c; x = s.n.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.clamp_factor = True; s.l.new(f.sock, x.inputs[0])
            for k, v in ((6, out), (7, c)):
                if isinstance(v, str): x.inputs[k].default_value = (*lin(v), 1)
                else: s.l.new(v, x.inputs[k])
            out = x.outputs[2]
        return out
    def done(s, color, rough=0.5, relief=(), metal=0.0, coat=0.0, sheen=0.0, spec=0.5, brushed=0.0, glow=None):
        """relief: [(N from 0 to 1, height in meters), ...], the largest shapes first."""
        if isinstance(color, str): s.I['Base Color'].default_value = (*lin(color), 1)
        else: s.l.new(color, s.I['Base Color'])
        if isinstance(rough, N): s.l.new(rough.max(0.02).min(1.0).sock, s.I['Roughness'])
        else: s.I['Roughness'].default_value = rough
        for k, v in (('Metallic', metal), ('Coat Weight', coat), ('Coat Roughness', 0.05), ('Sheen Weight', sheen), ('Specular IOR Level', spec), ('Anisotropic', brushed)): s.I[k].default_value = v
        prev = None
        for v, h in relief:
            u = s.n.new('ShaderNodeBump'); u.inputs['Distance'].default_value = h; s.l.new(v.sock, u.inputs['Height'])
            if prev: s.l.new(prev, u.inputs['Normal'])
            prev = u.outputs[0]
        if prev: s.l.new(prev, s.I['Normal'])
        if glow: s.l.new(s.I['Base Color'].links[0].from_socket, s.I['Emission Color']) if s.I['Base Color'].links else None; s.l.new(glow.sock, s.I['Emission Strength'])
        return s.m

def plaster(name, a='#e9dfd0', b='#cbb99f', stain='#a8937a', world=True, damp=None, glow=None):
    """Lime put on by hand: trowel sweeps, soft clouds, hairlines, streaks below; damp = height where it meets water."""
    s = Surface(name, world); sweep = s.noise(2.6, 3, 0.5, 0.5, (1, 1, 2.2)); cloud = s.noise(0.55, 5, 0.6); grain = s.noise(130, 4, 0.7); pits = s.cells(34).step(0.02, 0.13, 1, 0) * s.noise(3).step(0.5, 0.62)
    jog = (s.noise(5, 6, 0.7) - 0.5) * 0.55; crack = s.cells(0.55, True, None, s.at(s.x + jog, s.y, s.z - jog)).step(0.0, 0.0035, 1, 0) * s.noise(0.8, 3).step(0.56, 0.64); run = s.noise(7, 4, 0.6, 0.2, (1, 1, 0.05)).step(0.56, 0.80) * s.noise(0.9, 2).step(0.45, 0.65)
    stops = [a, (cloud.step(0.34, 0.68) * 0.75, b), (sweep.step(0.50, 0.70) * 0.35, b), (grain.step(0.35, 0.75) * 0.22, stain), (run * 0.35, stain), (pits * 0.5 + crack * 0.6, stain)]; rough = 0.90 - sweep.step(0.5, 0.7) * 0.10
    if damp is not None: wet = (s.z + (s.noise(3.5, 4) - 0.5) * 0.22).step(damp, damp + 0.16, 1, 0); stops += [(wet * 0.42, '#7d705e')]; rough = rough - wet * 0.35
    return s.done(s.color(*stops), rough, [(sweep, 0.010), (grain, 0.0011), (1 - pits - crack, 0.0020)], spec=0.3, glow=glow(s) if glow else None)

def linoleum(name, a='#4d5b4a', b='#2f3a30', c='#7d8b70'):
    s = Surface(name); flow = s.noise(16, 9, 0.62, 2.2, (1, 3.2, 1)); fleck = s.noise(90, 5, 0.7, 1.0, (1, 2.5, 1)); worn = s.noise(5, 4); hair = s.scratches(7, 0.012); dust = s.cells(620).step(0.05, 0.16, 1, 0) * s.noise(23, 3).step(0.55, 0.70)
    return s.done(s.color(a, (flow.step(0.50, 0.66) * 0.75, b), (flow.step(0.47, 0.33) * 0.55, c), (fleck.step(0.58, 0.70) * 0.45, c), (hair * 0.35, c), (dust * 0.5, '#cfc8b8')), 0.44 + worn.step(0.35, 0.65) * 0.16 + hair * 0.18 + dust * 0.3, [(fleck, 0.00018), (1 - hair, 0.00006)], spec=0.42)

def oak(name, a='#b98a58', b='#74502c'):
    s = Surface(name); bend = (s.noise(1.4, 3, 0.5, 0, (0.35, 6, 6)) - 0.5) * 0.05; ring = (((s.y + s.z * 0.7 + bend) * 260).sin() * 0.5 + 0.5) ** 3; pore = s.noise(60, 3, 0.6, 0, (0.4, 22, 22)).step(0.60, 0.74)
    return s.done(s.color(a, (ring * 0.45, b), (s.noise(3, 4).step(0.4, 0.7) * 0.4, b), (pore * 0.8, '#4a3017')), 0.46 + pore * 0.25 + s.noise(20).step(0.4, 0.7) * 0.08, [(1 - pore, 0.00025), (ring, 0.00008)], spec=0.4)

def paper(name, a='#ebe2cf', b='#b8aa8c', leaf=0.00014):
    """The cut edge of a block of pages lying flat."""
    s = Surface(name); wave = (s.noise(9, 2, 0.5, 0, (1, 1, 0.2)) - 0.5) * 0.0006; line = (((s.z + wave) * (2 * math.pi / leaf / 4)).sin() * 0.5 + 0.5); gap = s.noise(3, 3, 0.7, 0, (2, 2, 260)).step(0.52, 0.66)
    return s.done(s.color(a, (line * 0.35, b), (gap * 0.7, '#7d6f58'), (s.noise(14, 4).step(0.45, 0.75) * 0.25, b)), 0.9, [(1 - gap, 0.0003), (1 - line, 0.00008)], spec=0.25)

def cloth(name, a, b, thread=0.0007):
    s = Surface(name); k = 2 * math.pi / thread; u, v = (s.x * k).sin() * 0.5 + 0.5, (s.y * k).sin() * 0.5 + 0.5; w = (u * v).max((1 - u) * (1 - v)); rub = s.noise(24, 4).step(0.5, 0.72) * 0.5 + s.crevice(0.004) * 0
    return s.done(s.color(a, (w * 0.45, b), (rub * 0.35, '#d9cbb8'), (s.noise(300, 2).step(0.6, 0.75) * 0.3, b)), 0.84 - w * 0.08, [(w, 0.00012)], sheen=0.25, spec=0.3)

def stoneware(name, a='#d8d0c2', b='#a9987f', c='#5b4636'):
    """Thrown on a wheel: rings from the fingers, iron specks in the glaze, thinner at the edges."""
    s = Surface(name); ring = ((s.z + (s.noise(18, 2) - 0.5) * 0.004) * 900).sin() * 0.5 + 0.5; speck = s.cells(260).step(0.04, 0.15, 1, 0) * s.noise(70, 2).step(0.50, 0.60); low = s.z.step(0.008, 0.016, 1, 0)
    return s.done(s.color(a, (s.noise(40, 5, 0.6, 0.8).step(0.4, 0.7) * 0.5, b), (speck * 0.85, c), (low * 0.7, b)), 0.26 + low * 0.5 + s.noise(60).step(0.4, 0.7) * 0.1, [(ring, 0.00012), (1 - speck, 0.00008)], coat=0.35)

def enamel(name, a='#f1ead9', b='#d8ccb0', each=None):
    """Glass fired on metal: a faint skin like an orange, thin at the edges, handled."""
    s = Surface(name); hands = s.noise(34, 5, 0.6, 0.5).step(0.50, 0.68) * s.noise(9, 2).step(0.45, 0.6); pin = s.cells(420).step(0.02, 0.09, 1, 0) * s.noise(40, 2).step(0.60, 0.68)
    return s.done(s.color(a, (s.noise(12, 4).step(0.4, 0.75) * 0.35, b), (pin * 0.7, '#3a2f28')), 0.13 + hands * 0.16 + s.scratches(12, 0.010) * 0.12, [(s.noise(260, 2), 0.00005), (1 - pin, 0.00010)], coat=0.5)

def brass(name, a='#d2a045', b='#8a5a1f', dark='#3d2a14', brushed=0.45, grain=(1, 60, 1)):
    """Cut, brushed by hand and left outdoors a while: brighter where rubbed, brown where it never is."""
    s = Surface(name); line = s.noise(42, 4, 0.7, 0.1, grain); age = s.noise(5.5, 6, 0.62, 0.7).step(0.42, 0.72); hole = s.crevice(0.03).step(0.15, 0.7); drip = s.noise(30, 3, 0.6, 0, (1, 0.06, 1)).step(0.58, 0.74); hair = s.scratches(14, 0.012)
    return s.done(s.color(a, (age * 0.55, b), (drip * 0.35, b), (hole * 0.8, dark), (hair * 0.5, '#f3d488')), 0.20 + line * 0.14 + age * 0.13 + hole * 0.25, [(s.noise(9, 3), 0.0010), (line, 0.00008), (1 - hair, 0.00006)], metal=1.0, brushed=brushed)

def alloy(name, a='#c4c5c9', b='#9b9da3'):
    s = Surface(name); blast = s.noise(1500, 2, 0.6); hands = s.noise(26, 5, 0.6, 0.6).step(0.52, 0.68)
    return s.done(s.color(a, (s.noise(4, 3).step(0.4, 0.7) * 0.25, b)), 0.30 + hands * 0.10 + s.scratches(10, 0.010) * 0.1, [(blast, 0.00002)], metal=1.0)

def stone(name, a='#cdbfa9', b='#a08e75', c='#7d6c56', damp=None, glow=None):
    s = Surface(name, True); vein = s.noise(1.6, 8, 0.65, 1.4, (1, 1, 3)); hole = s.cells(26, False, (1, 1, 2.4)).step(0.05, 0.22, 1, 0) * s.noise(5, 4).step(0.52, 0.64); g = s.noise(110, 4, 0.7)
    stops = [a, (vein.step(0.45, 0.68) * 0.7, b), (g.step(0.4, 0.75) * 0.3, b), (hole * 0.8, c)]; rough = 0.72 + g * 0.1
    if damp is not None: wet = (s.z + (s.noise(5, 4) - 0.5) * 0.12).step(damp, damp + 0.07, 1, 0); stops += [(wet * 0.62, '#55493a')]; rough = rough - wet * 0.5
    return s.done(s.color(*stops), rough, [(vein, 0.004), (1 - hole, 0.006), (g, 0.0008)], spec=0.4, glow=glow(s) if glow else None)

def weave(name, a='#7a2f22', b='#d8c7a6', turn=0.010):
    """The braided cover of an old flex. Needs a curve or mesh with its length along the U direction."""
    s = Surface(name); c = s.n.new('ShaderNodeUVMap'); q = s.n.new('ShaderNodeSeparateXYZ'); s.l.new(s.n['Texture Coordinate'].outputs['UV'], q.inputs[0]); s.n.remove(c); u, v = N(s.t, q.outputs[0]), N(s.t, q.outputs[1])
    p, r = (u * (1 / turn) + v * 6) * math.pi, (u * (1 / turn) - v * 6) * math.pi; k = p.sin().abs().max(r.sin().abs())
    return s.done(s.color(a, ((p * 0.5).sin().step(0.80, 0.95) * 0.9, b)), 0.8, [(k, 0.0003)], sheen=0.3, spec=0.3)

def glassy(mat_, touch=0.018):
    """Fingerprints and dust on any smooth material built on a Principled BSDF (a screen, a glass)."""
    s = Surface.__new__(Surface); s.m = mat_; s.t = mat_.node_tree; s.n, s.l = s.t.nodes, s.t.links; s.b = s.n['Principled BSDF']; s.I = s.b.inputs; s.p = s.n.new('ShaderNodeTexCoord').outputs['Object']
    hands = s.noise(17, 5, 0.62, 0.7).step(0.52, 0.70); s.l.new((0.03 + hands * touch).sock, s.I['Roughness']); return mat_

"""Anar device studio.

Builds every device in the catalogue from its published millimetre dimensions,
then exports a GLB for the website and/or renders Cycles stills.

    blender -b --factory-startup -P blender/build_devices.py -- glb    [device ...]
    blender -b --factory-startup -P blender/build_devices.py -- render [device ...]
    blender -b --factory-startup -P blender/build_devices.py -- scene  [exploded lineup macro surface]

1 Blender unit = 1 cm. Fronts face -Y, which becomes +Z in glTF.
"""
import bpy, bmesh, math, os, random, sys
import numpy as np
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_GLB = os.path.join(ROOT, "public", "models")
OUT_PNG = os.path.join(ROOT, "blender", "out")

# linear RGB: one family of cobalt, ice and black, with red kept for the smallest accents
INK = (0.0035, 0.004, 0.010)
COBALT = (0.010, 0.060, 0.80)
DEEP = (0.004, 0.012, 0.16)
ICE = (0.42, 0.58, 1.0)
FROST = (0.72, 0.80, 0.98)
RED = (0.90, 0.006, 0.020)
SILVER = (0.62, 0.68, 0.82)


# ---------------------------------------------------------------- materials
def mat(name, color=(0.5, 0.5, 0.5), metal=0.0, rough=0.4, coat=0.0, emit=None,
        strength=0.0, image=None, coat_rough=0.03):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = coat_rough
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1)
        b.inputs["Emission Strength"].default_value = strength
    if image:
        t = m.node_tree.nodes.new("ShaderNodeTexImage")
        t.image = image
        slot = "Emission Color" if strength else "Base Color"
        m.node_tree.links.new(t.outputs["Color"], b.inputs[slot])
        if strength:
            b.inputs["Emission Strength"].default_value = strength
    return m


def add_wear(m, bare=(.80, .78, .76)):
    """Polish a coloured metal back to bare steel along its most handled edges."""
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    at = nt.nodes.new("ShaderNodeAttribute"); at.attribute_name = "_WEAR"
    no = nt.nodes.new("ShaderNodeTexNoise"); no.inputs["Scale"].default_value = 1.7; no.inputs["Detail"].default_value = 9
    co = nt.nodes.new("ShaderNodeTexCoord"); nt.links.new(co.outputs["Object"], no.inputs["Vector"])
    ma = nt.nodes.new("ShaderNodeMath"); ma.operation = "MULTIPLY"
    nt.links.new(at.outputs["Fac"], ma.inputs[0]); nt.links.new(no.outputs["Fac"], ma.inputs[1])
    ra = nt.nodes.new("ShaderNodeMapRange"); ra.inputs["From Min"].default_value = .46; ra.inputs["From Max"].default_value = .62; ra.inputs["To Max"].default_value = .7
    nt.links.new(ma.outputs[0], ra.inputs["Value"])
    mx = nt.nodes.new("ShaderNodeMix"); mx.data_type = "RGBA"
    mx.inputs[6].default_value = b.inputs["Base Color"].default_value; mx.inputs[7].default_value = (*bare, 1)
    nt.links.new(ra.outputs[0], mx.inputs[0]); nt.links.new(mx.outputs[2], b.inputs["Base Color"])


def image(name, rgb):
    """rgb: HxWx3 float array in sRGB, row 0 at the top."""
    h, w, _ = rgb.shape
    px = np.ones((h, w, 4), np.float32)
    px[..., :3] = np.clip(rgb[::-1], 0, 1)
    img = bpy.data.images.new(name, w, h)
    img.pixels.foreach_set(px.ravel())
    img.pack()
    return img


# ---------------------------------------------------------------- wallpapers
def grid(w=460, h=1000):
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    return (x / w - 0.5) * (w / h), y / h  # x centred in units of height, y 0..1 downwards


def mix(a, b, t):
    t = np.clip(t, 0, 1)[..., None]
    return np.array(a, np.float32) * (1 - t) + np.array(b, np.float32) * t


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# sRGB wallpaper inks
W_DEEP, W_BLUE, W_AQUA, W_PALE, W_SUN, W_CORAL, W_PINK, W_LILAC, W_MINT = (
    (.01, .02, .10), (.06, .16, .82), (.30, .48, 1.0), (.84, .90, 1.0), (.66, .77, 1.0), (.92, .06, .11), (.40, .52, .98), (.36, .34, .92), (.10, .24, .92))


def wall_horizon():
    """A sun coming up over blue."""
    x, y = grid()
    img = mix((.01, .01, .05), W_BLUE, smooth(0.0, 0.62, y))
    d = np.hypot(x, y - 0.60)
    for r, a in ((.40, .22), (.31, .30), (.23, .42)):
        img = img * (1 - (smooth(r, r - .004, d) * a)[..., None]) + np.array(W_PALE) * (smooth(r, r - .004, d) * a)[..., None]
    m = smooth(.155, .151, d)[..., None]
    img = img * (1 - m) + mix(W_PALE, W_AQUA, smooth(.45, .75, y)) * m
    for k, c in enumerate(((.05, .13, .66), (.025, .06, .36), W_DEEP)):
        edge = .66 + k * .085 + .028 * np.sin(x * (9 + k * 3) + k * 1.9 + .6)
        m = smooth(edge, edge + .003, y)[..., None]
        img = img * (1 - m) + np.array(c) * m
    return img


def wall_sphere():
    x, y = grid()
    img = mix(W_DEEP, W_BLUE, smooth(0.05, 0.95, y))
    d = np.hypot(x, y - 0.62)
    img = np.where((d < 0.2)[..., None], mix(W_PALE, W_AQUA, smooth(0.42, 0.86, y + x * 0.4)), img)
    return img * (1 - 0.10 * np.exp(-((d - 0.2) / 0.015) ** 2)[..., None])


def wall_ribbon():
    x, y = grid()
    img = mix((.02, .03, .12), (.01, .012, .05), y)
    for k, (off, lo, hi) in enumerate(((-0.36, W_BLUE, W_AQUA), (0.0, (.40, .52, .95), W_PALE), (0.36, (.03, .08, .50), W_BLUE))):
        c = 0.5 + off + 0.13 * np.sin(x * 11 + k * 2.1)
        t = (y - c) / 0.085
        inside = np.abs(t) < 1
        shade = np.sqrt(np.clip(1 - t ** 2, 0, 1))
        col = mix(lo, hi, 0.15 + 0.65 * shade + 0.25 * t)
        col += (np.exp(-((t + 0.55) / 0.10) ** 2) * 0.35)[..., None]
        img = np.where(inside[..., None], col, img * (1 - 0.10 * np.exp(-np.clip(t - 1, 0, 9) * 3) * (t > 0))[..., None])
    return img


def wall_circles():
    x, y = grid()
    img = mix((.02, .03, .14), (.01, .01, .05), y)
    for cx, cy, r, a, c in ((-0.08, 0.33, 0.21, .92, W_SUN), (0.10, 0.62, 0.17, .88, W_MINT), (0.16, 0.12, 0.10, .9, W_CORAL), (0.0, 0.97, 0.16, .9, W_BLUE)):
        d = np.hypot(x - cx, y - cy)
        m = smooth(r, r - 0.004, d) * a
        col = mix(c, W_PALE, smooth(-r, r * 1.4, (y - cy) * -1 + (x - cx) * 0.4) * 0.45)
        img = img * (1 - m[..., None]) + col * m[..., None]
    return img


def wall_folds():
    x, y = grid()
    img = mix((.78, .85, 1.0), (.42, .54, .98), y)
    for cx, cy, r, c in ((0.03, 0.33, 0.20, W_LILAC), (-0.03, 0.66, 0.20, W_BLUE)):
        d = np.hypot(x - cx, y - cy)
        t = np.arctan2(y - cy, x - cx)
        band = (np.exp(-(np.clip(r - d, 0, 9) / 0.09)) * (d < r) * (0.55 + 0.45 * np.cos(t - cy * 7)))[..., None]
        img = img * (1 - band) + np.array(c) * band
    return img


def wall_beams():
    x, y = grid()
    img = mix((.015, .02, .10), (.03, .08, .50), y)
    for s, col, w in ((1, W_SUN, 0.055), (-1, W_BLUE, 0.030)):
        d = (x * 1.6 * s + (y - 0.5)) / 1.9
        m = smooth(w, w - 0.004, np.abs(d))[..., None]
        img = img * (1 - m) + np.array(col) * m
    return img


WALLS = dict(horizon=wall_horizon, sphere=wall_sphere, ribbon=wall_ribbon,
             circles=wall_circles, folds=wall_folds, beams=wall_beams)


# ---------------------------------------------------------------- geometry
def outline(w, h, r, seg=14):
    """Continuous-curvature-ish rounded rectangle, counter-clockwise in XZ."""
    r = min(r, w / 2 - 1e-4, h / 2 - 1e-4)
    pts, n = [], 2.25                       # superellipse exponent softens the corner entry
    for cx, cz, a0 in ((w/2 - r, h/2 - r, 0), (-w/2 + r, h/2 - r, 90), (-w/2 + r, -h/2 + r, 180), (w/2 - r, -h/2 + r, 270)):
        for i in range(seg + 1):
            a = math.radians(a0 + 90 * i / seg)
            c, s = math.cos(a), math.sin(a)
            pts.append((cx + r * math.copysign(abs(c) ** (2 / n), c), cz + r * math.copysign(abs(s) ** (2 / n), s)))
    return pts


def finish(bm, name, material, parent=None, at=(0, 0, 0), recalc=True):
    if recalc:
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    o.location = at
    bpy.context.collection.objects.link(o)
    me.materials.append(material)
    if parent:
        o.parent = parent
    return o


def slab(name, w, h, r, y0, y1, material, edge=0.03, eseg=5, parent=None, x=0, z=0, inner=None, seg=14):
    """Rounded slab between y0 (front) and y1 (back) with a quarter-round edge.
    inner=(w,h,r) cuts a through-opening, giving a hollow frame."""
    e = min(edge, abs(y1 - y0) / 2)
    prof = [(e * (1 - math.sin(math.pi/2 * i/eseg)), y0 + e * (1 - math.cos(math.pi/2 * i/eseg))) for i in range(eseg + 1)]
    prof += [(e * (1 - math.cos(math.pi/2 * i/eseg)), y1 - e * (1 - math.sin(math.pi/2 * i/eseg))) for i in range(eseg + 1)]
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    wear = bm.verts.layers.float.new("_WEAR")  # 1 on the crest of a bevel, 0 on flats: drives edge wear
    rings = [[bm.verts.new((px, y, pz)) for px, pz in outline(w - 2*i, h - 2*i, max(r - i, 0.004), seg)] for i, y in prof]
    for k, ring in enumerate(rings):
        for v in ring: v[wear] = math.sin(math.pi * (k % (eseg + 1)) / eseg)
    n = len(rings[0])
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            f = bm.faces.new((a[i], a[(i+1) % n], b[(i+1) % n], b[i]))
            f.smooth = True
    if inner:
        iw, ih, ir = inner
        pts = outline(iw, ih, ir, seg)
        fa = [bm.verts.new((px, y0, pz)) for px, pz in pts]
        fb = [bm.verts.new((px, y1, pz)) for px, pz in pts]
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((rings[0][i], rings[0][j], fa[j], fa[i]))
            bm.faces.new((rings[-1][i], rings[-1][j], fb[j], fb[i]))
            bm.faces.new((fa[i], fa[j], fb[j], fb[i])).smooth = True
    else:
        bm.faces.new(rings[0])
        bm.faces.new(rings[-1])
    for f in bm.faces:
        for l in f.loops:
            l[uv].uv = (l.vert.co.x / w + 0.5, l.vert.co.z / h + 0.5)
    return finish(bm, name, material, parent, (x, 0, z))


def panel(name, w, h, r, y, material, parent=None, x=0, z=0, back=False):
    """Single flat face carrying a texture."""
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    f = bm.faces.new([bm.verts.new((px, y, pz)) for px, pz in outline(w, h, r)])
    f.normal_update()
    if (f.normal.y > 0) != back:
        f.normal_flip()
    for l in f.loops:
        u = l.vert.co.x / w + 0.5
        l[uv].uv = (1 - u if back else u, l.vert.co.z / h + 0.5)
    return finish(bm, name, material, parent, (x, 0, z), recalc=False)


def lathe(name, prof, material, parent=None, x=0, z=0, y=0, seg=56, axis="Y"):
    """Closed solid of revolution. prof = [(radius, y)], starting and ending at radius 0."""
    bm = bmesh.new()
    rings = []
    for r, yy in prof:
        rings.append([bm.verts.new((0, yy, 0))] if r < 1e-6 else
                     [bm.verts.new((r * math.cos(2*math.pi*i/seg), yy, r * math.sin(2*math.pi*i/seg))) for i in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for i in range(seg):
            j = (i + 1) % seg
            vs = [a[0] if len(a) == 1 else a[i], b[0] if len(b) == 1 else b[i]]
            if len(b) > 1: vs.append(b[j])
            if len(a) > 1: vs.append(a[j])
            if len(set(vs)) > 2:
                bm.faces.new(vs)
    o = finish(bm, name, material, parent, (x, y, z))
    if axis == "X":
        o.rotation_euler = (0, 0, math.radians(-90))
    # sharp creases stay crisp, curved profiles stay smooth
    for p in o.data.polygons: p.use_smooth = True
    o.data.set_sharp_from_angle(angle=math.radians(32))
    return o


def disc(name, r, y0, y1, material, parent=None, x=0, z=0, edge=0.03, seg=72):
    s = 1 if y1 > y0 else -1
    e = edge * s
    prof = [(0, y0), (r, y0)] + [(r - edge * (1 - math.cos(math.pi/2*i/5)), y1 - e * (1 - math.sin(math.pi/2*i/5))) for i in range(6)] + [(0, y1)]
    return lathe(name, prof, material, parent, x, z, seg=seg)


def text(name, body, size, material, parent=None, x=0, z=0, y=0, back=False, bold=True):
    c = bpy.data.curves.new(name, "FONT")
    c.body, c.size, c.align_x, c.align_y = body, size, "CENTER", "CENTER"
    c.resolution_u = 3
    if bold: c.offset = size * 0.018
    o = bpy.data.objects.new(name, c)
    bpy.context.collection.objects.link(o)
    o.rotation_euler = (math.radians(90), 0, math.radians(180) if back else 0)
    o.location = (x, y, z)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    m = bpy.data.objects.new(name, me)
    m.matrix_world = o.matrix_world
    bpy.data.objects.remove(o)
    bpy.context.collection.objects.link(m)
    me.materials.clear(); me.materials.append(material)
    if parent: m.parent = parent
    return m


def empty(name, parent=None):
    o = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(o)
    if parent: o.parent = parent
    return o


# ---------------------------------------------------------------- shared parts
def palette():
    return dict(
        glass=mat("BlackGlass", (0.004, 0.004, 0.005), 0, 0.05, 1.0),
        lens=mat("LensGlass", (0.002, 0.006, 0.014), 0.35, 0.04, 1.0),
        lens_in=mat("LensInner", (0.02, 0.02, 0.022), 0.6, 0.35),
        pupil=mat("LensPupil", (0.01, 0.07, 0.22), 0.9, 0.08, 1.0),
        steel=mat("Steel", SILVER, 1, 0.18),
        dark=mat("DarkMetal", (0.03, 0.03, 0.032), 1, 0.28),
        bluemetal=mat("BlueMetal", (0.02, 0.14, 1.0), 1, 0.20),
        flash=mat("Flash", (0.9, 0.88, 0.84), 0, 0.3, 1.0),
        void=mat("Void", (0.0, 0.0, 0.0), 0, 0.9),
    )


def lens(P, parent, x, z, y, r, h=0.16, ring="steel", tag=""):
    """Camera lens: machined ring, recessed barrel, curved coated glass."""
    n = f"Lens{tag}_{x:.1f}_{z:.1f}"
    lathe(n + "_ring", [(0, 0), (r, 0), (r, h - .03), (r - .012, h - .008), (r - .035, h), (r * .86, h), (r * .83, h - .03), (r * .83, h * .45), (0, h * .45)],
          P[ring], parent, x, z, y)
    lathe(n + "_barrel", [(0, .02), (r * .83, .02), (r * .83, h * .62), (r * .66, h * .56), (r * .64, h * .50), (r * .48, h * .48), (r * .46, h * .46), (0, h * .46)],
          P["lens_in"], parent, x, z, y)
    lathe(n + "_pupil", [(0, h * .3), (r * .40, h * .3), (r * .40, h * .47), (r * .30, h * .54), (r * .15, h * .58), (0, h * .59)], P["pupil"], parent, x, z, y, seg=40)
    lathe(n + "_iris", [(0, h * .5), (r * .17, h * .5), (r * .17, h * .592), (0, h * .60)], P["glass"], parent, x, z, y, seg=32)


def buttons(P, parent, w, h, t, m, y=0):
    for z, l in ((h * .235, 1.75), (h * .10, .95)):
        slab("Button", .07, l, .03, y - .10, y + .10, m, .02, 3, parent, x=w/2 + .012, z=z, seg=4)


def port(P, parent, h, y=0):
    slab("Port", .86, .02, .009, y - .13, y + .13, P["void"], .005, 2, parent, z=-h/2 + .003, seg=4)
    for i in range(6):
        for s in (-1, 1):
            lathe("Hole", [(0, -.045), (.045, -.045), (.045, .0), (0, .0)], P["void"], parent, x=s * (.95 + .18 * i), z=-h/2 - .002, y=y, seg=12).rotation_euler = (math.radians(-90), 0, 0)


def screen(name, wall):
    return mat("Screen_" + name, (0, 0, 0), 0, 0.12, 1.0, emit=(1, 1, 1), strength=1.0, image=image("wall_" + name, WALLS[wall]()))


def phone(P, name, w, h, t, r, back, frame, wall, bezel=.16, edge=.16):
    """Solid phone body. Returns (root, y of back surface)."""
    root = empty(name)
    slab("Frame", w, h, r, -t/2 + .03, t/2 - .03, frame, edge, 6, root)
    slab("FrontGlass", w - .05, h - .05, r - .025, -t/2, -t/2 + .10, P["glass"], .045, 5, root)
    panel("Display", w - 2*bezel, h - 2*bezel, r - bezel, -t/2 - .002, screen(name, wall), root)
    lathe("Punch", [(0, 0), (.17, 0), (.17, -.0015), (0, -.0015)], P["void"], root, z=h/2 - .55, y=-t/2 - .003, seg=32)
    slab("BackGlass", w - .05, h - .05, r - .025, t/2 - .10, t/2, back, .07, 6, root)
    buttons(P, root, w, h, t, frame)
    port(P, root, h)
    return root, t / 2


# ---------------------------------------------------------------- the devices
def mate(P):
    """Huawei Mate 90 Air, 165 x 81.4 x 6.6 mm, modelled in layers for the exploded view."""
    w, h, t, r = 8.14, 16.5, .66, 1.25
    lacquer = mat("BlackLacquer", INK, .1, .16, 1.0)
    root = empty("mate")
    L = {k: empty("L_" + k, root) for k in ("glass", "display", "mid", "board", "battery", "camera", "back")}

    slab("CoverGlass", w - .05, h - .05, r - .025, -t/2, -t/2 + .06, P["glass"], .045, 6, L["glass"])
    panel("Display", w - .30, h - .30, r - .15, -t/2 - .002, screen("mate", "horizon"), L["glass"])
    lathe("Punch", [(0, 0), (.17, 0), (.17, -.0015), (0, -.0015)], P["void"], L["glass"], z=h/2 - .55, y=-t/2 - .003, seg=32)

    slab("Oled", w - .34, h - .34, r - .17, -t/2 + .062, -t/2 + .085, mat("OledBack", (.05, .08, .22), 1, .34), .01, 2, L["display"])
    panel("OledFace", w - .36, h - .36, r - .18, -t/2 + .0605, bpy.data.materials["Screen_mate"], L["display"])
    slab("OledDriver", 4.6, .75, .12, -t/2 + .085, -t/2 + .115, P["dark"], .01, 2, L["display"], z=-6.9)
    slab("OledFlex", 1.9, 1.5, .10, -t/2 + .085, -t/2 + .10, mat("Flex", RED, .2, .42), .004, 2, L["display"], z=-5.9)

    slab("Frame", w, h, r, -t/2 + .045, t/2 - .045, P["bluemetal"], .17, 7, L["mid"], inner=(w - .36, h - .36, r - .18))
    slab("MidPlate", w - .34, h - .34, r - .17, -t/2 + .12, -t/2 + .15, mat("Plate", (.42, .41, .41), 1, .36), .004, 2, L["mid"])
    slab("VapourChamber", 5.9, 9.4, .5, -t/2 + .15, -t/2 + .165, P["steel"], .01, 2, L["mid"], z=1.6)
    buttons(P, L["mid"], w, h, t, P["bluemetal"])
    port(P, L["mid"], h)

    # logic board: an L wrapped around the camera, with shields and passives
    pcb = mat("PCB", (.004, .012, .070), .1, .38, .5)
    B = L["board"]
    b0, b1 = -.16, -.12
    slab("Pcb", 7.2, 2.3, .25, b0, b1, pcb, .006, 2, B, z=2.4)
    slab("PcbArm", 1.7, 5.6, .2, b0, b1, pcb, .006, 2, B, x=2.75, z=4.6)
    slab("PcbLow", 6.6, 1.35, .22, b0, b1, pcb, .006, 2, B, z=-6.95)
    slab("Shield", 2.5, 1.75, .12, b1, b1 + .11, P["steel"], .03, 3, B, x=-2.0, z=2.4)
    slab("SoC", 1.75, 1.75, .08, b1, b1 + .10, mat("SoC", (.015, .10, .95), .35, .30, 1.0), .015, 3, B, x=.45, z=2.4)
    slab("SoCRim", 1.95, 1.95, .10, b1, b1 + .05, P["steel"], .01, 2, B, x=.45, z=2.4)
    text("SoCText", "SoC", .46, P["flash"], B, x=.45, z=2.4, y=b1 + .1015, back=True)
    slab("Memory", 1.25, 1.55, .06, b1, b1 + .08, P["dark"], .01, 2, B, x=2.55, z=2.4)
    slab("Modem", 1.15, 1.15, .06, b1, b1 + .08, P["dark"], .01, 2, B, x=2.75, z=4.35)
    slab("Shield2", 1.3, 1.5, .10, b1, b1 + .09, P["steel"], .03, 3, B, x=2.75, z=6.1)
    slab("Speaker", 2.7, 1.05, .2, b1, b1 + .20, P["dark"], .05, 3, B, x=-1.75, z=-6.95)
    slab("Haptic", 1.5, .9, .1, b1, b1 + .18, P["steel"], .03, 3, B, x=2.2, z=-6.95)
    rnd, gold = random.Random(90), mat("Gold", (.75, .50, .22), 1, .25)
    for x0, x1, z0, z1, k in ((-3.4, 3.4, 1.33, 1.46, 30), (-3.4, 3.4, 3.36, 3.48, 30), (1.98, 3.5, 5.0, 5.3, 16), (1.98, 3.5, 3.5, 3.72, 14), (-3.1, 3.1, -6.38, -6.3, 18)):
        for _ in range(k):
            a, b = rnd.choice(((.10, .05), (.05, .10), (.14, .08)))
            slab("Smd", a, b, .008, b1, b1 + .045, rnd.choice((P["dark"], gold, P["steel"])), .004, 1, B, x=rnd.uniform(x0, x1), z=rnd.uniform(z0, z1), seg=1)

    K = L["battery"]
    cell = mat("Cell", (.006, .035, .42), .0, .42)
    slab("Battery", 6.7, 6.9, .28, -.16, .13, cell, .06, 4, K, z=-2.45)
    slab("BatteryTab", 6.7, .32, .04, -.10, .06, gold, .01, 2, K, z=1.12)
    ink = mat("Ink", (.85, .84, .83), 0, .5)
    text("BatText", "6500", 1.75, ink, K, z=-1.9, y=.1315, back=True)
    text("BatText2", "mAh   Si-C", .52, ink, K, z=-3.35, y=.1315, back=True, bold=False)
    slab("BatLine", 5.4, .035, .012, .13, .1325, mat("InkRed", RED, 0, .4), .0005, 1, K, z=-4.2, seg=2)

    # camera stack: three sensors behind the ring
    C = L["camera"]
    cx, cz = 0.0, h/2 - 3.4
    spots = ((-1.62, .95, .60), (1.62, .95, .60), (0, -1.82, .60))
    for i, (dx, dz, rr) in enumerate(spots):
        slab("Sensor", 1.35, 1.35, .12, -.13, .02, P["dark"], .03, 3, C, x=cx + dx, z=cz + dz)
        lathe("Barrel", [(0, 0), (.58, 0), (.58, .13), (.54, .16), (.54, .24), (.47, .26), (.36, .24), (0, .24)], P["steel"] if i else P["bluemetal"], C, cx + dx, cz + dz, .02)
        lathe("BarrelGlass", [(0, 0), (.36, 0), (.32, .03), (.18, .06), (0, .07)], P["pupil"], C, cx + dx, cz + dz, .26, seg=40)

    K = L["back"]
    slab("BackGlass", w - .05, h - .05, r - .025, t/2 - .07, t/2, lacquer, .06, 6, K)
    y = t/2
    R = 2.62
    lathe("RingOuter", [(0, 0), (R, 0), (R, .05), (R - .03, .10), (R - .10, .125), (R - .19, .11), (R - .20, .07), (0, .07)], P["bluemetal"], K, cx, cz, y, seg=128)
    lathe("RingKnurl", [(0, .05), (R - .20, .05), (R - .20, .15), (R - .24, .175), (R - .30, .175), (R - .31, .10), (0, .10)], P["steel"], K, cx, cz, y, seg=128)
    lathe("IslandGlass", [(0, .05), (R - .30, .05), (R - .30, .150), (R - .36, .172), (0, .19)], P["glass"], K, cx, cz, y, seg=128)
    disc("Core", 1.02, y + .1, y + .235, lacquer, K, cx, cz, .035, 96)
    lathe("CoreRing", [(0, .1), (1.09, .1), (1.09, .205), (1.07, .215), (1.02, .215), (0, .215)], P["steel"], K, cx, cz, y, seg=96)
    for i, (dx, dz, rr) in enumerate(spots):
        lens(P, K, cx + dx, cz + dz, y + .13, rr, .10, "dark", str(i))
    slab("Flash", .62, .20, .10, y + .17, y + .197, P["flash"], .01, 2, K, x=cx, z=cz + 1.78)
    return root


def honor(P):
    """Honor 700, 156 x 74.7 x 7.96 mm, rear display."""
    w, h, t = 7.47, 15.6, .796
    mint = mat("FrostGlass", FROST, .1, .22, 1.0)
    root, y = phone(P, "honor", w, h, t, 1.2, mint, P["steel"], "sphere")
    B = lambda bx, by: (w/2 - bx, h/2 - by)
    slab("Deck", w - .42, 4.55, .95, y - .02, y + .13, mint, .10, 6, root, z=h/2 - .21 - 2.275)
    for by in (1.65, 3.40): lens(P, root, *B(1.55, by), y + .11, .78)
    x, z = B(3.0, 1.45); lens(P, root, x, z, y + .11, .33, .09, tag="s")
    x, z = B(3.0, 3.40); slab("Flash", .26, .72, .13, y + .12, y + .16, P["flash"], .015, 3, root, x=x, z=z)
    x, z = B(5.35, 2.48)
    slab("RearGlass", 2.75, 3.25, .62, y + .10, y + .155, P["glass"], .03, 4, root, x=x, z=z)
    hot, pale = mat("DigitsRed", (0, 0, 0), emit=RED, strength=2.2), mat("DigitsWhite", (0, 0, 0), emit=(1, .95, .93), strength=1.2)
    text("H", "20", 1.75, pale, root, x=x, z=z + .72, y=y + .157, back=True)
    text("M", "08", 1.75, hot, root, x=x, z=z - .72, y=y + .157, back=True)
    return root


def osta(P):
    """Huawei Osta O1 Pro, 144.1 x 87 x 6.7 mm, mirror gradient."""
    w, h, t = 8.7, 14.41, .67
    _, yy = grid(64, 512)
    grad = np.where((yy < .42)[..., None], mix((.90, .94, 1.0), (.45, .60, 1.0), smooth(.12, .42, yy)), mix((.45, .60, 1.0), (.05, .12, .72), smooth(.42, .95, yy)))
    back = mat("OstaGradient", image=image("osta_gradient", grad), metal=.30, rough=.22, coat=1.0)
    root, y = phone(P, "osta", w, h, t, 1.12, back, P["steel"], "ribbon")
    slab("Plateau", w - .7, 2.75, 1.36, y - .02, y + .14, P["steel"], .11, 6, root, z=h/2 - 2.0)
    slab("Window", 4.75, 1.98, .98, y + .12, y + .185, P["glass"], .04, 4, root, x=w/2 - 3.15, z=h/2 - 2.0)
    for bx in (2.05, 4.22): lens(P, root, w/2 - bx, h/2 - 2.0, y + .16, .72, .08, "dark")
    lathe("Flash", [(0, 0), (.25, 0), (.24, .03), (0, .035)], P["flash"], root, w/2 - 6.5, h/2 - 2.0, y + .135, seg=40)
    return root


def choice(P):
    """Honor Choice T20, 168.3 x 78.3 x 8.8 mm. One 13 MP camera; the other rings are trim."""
    w, h, t = 7.83, 16.83, .88
    satin = mat("SatinCobalt", COBALT, .35, .32)
    root, y = phone(P, "choice", w, h, t, 1.05, satin, mat("CobaltMetal", COBALT, 1, .28), "circles", bezel=.24)
    slab("Deck", w - .12, 4.8, 1.0, y - .03, y + .09, mat("GlossDeep", DEEP, .2, .10, 1.0), .08, 6, root, z=h/2 - .06 - 2.4)
    B = lambda bx, by: (w/2 - bx, h/2 - by)
    lens(P, root, *B(1.6, 1.6), y + .07, .80, .2)
    lens(P, root, *B(1.6, 3.5), y + .07, .80, .2)
    x, z = B(3.35, 2.55)
    lens(P, root, x, z, y + .07, .66, .2, "bluemetal", "f")
    return root


def ultra(P):
    """Samsung Galaxy S25 Ultra, 162.8 x 77.6 x 8.2 mm."""
    w, h, t = 7.76, 16.28, .82
    root, y = phone(P, "ultra", w, h, t, .72, mat("SatinIce", (.30, .36, .56), .45, .34, .35), mat("Titanium", (.42, .48, .66), 1, .30), "folds", bezel=.13, edge=.10)
    B = lambda bx, by: (w/2 - bx, h/2 - by)
    for by in (1.62, 3.52, 5.42): lens(P, root, *B(1.62, by), y - .02, .80, .24, "dark")
    for by in (1.62, 3.52): lens(P, root, *B(3.45, by), y - .02, .47, .15, "dark", "s")
    lathe("Flash", [(0, 0), (.22, 0), (.21, .025), (0, .03)], P["flash"], root, *B(3.45, 5.0), y - .01, seg=40)
    return root


def poco(P):
    """Poco X7 Pro, 160.75 x 75.24 x 8.29 mm, two-tone back."""
    w, h, t = 7.524, 16.075, .829
    x, yy = grid(512, 1094)
    u = x / (512 / 1094) + .5
    img = mix((.07, .08, .14), (.02, .025, .06), yy)
    img = np.where(((u > .40) & (u < .72))[..., None], mix((.16, .34, 1.0), (.05, .14, .78), yy), img)
    root, y = phone(P, "poco", w, h, t, .98, mat("PocoBack", image=image("poco_back", img[:, ::-1]), metal=.3, rough=.30, coat=.8), P["dark"], "beams")
    B = lambda bx, by: (w/2 - bx, h/2 - by)
    for by in (1.75, 4.15): lens(P, root, *B(1.7, by), y - .02, .98, .22, "steel")
    x, z = B(3.35, 4.15); slab("Flash", .30, .95, .15, y - .01, y + .03, P["flash"], .015, 3, root, x=x, z=z)
    return root


def watch(P):
    """Apple Watch Series 10, 46 x 39 x 9.7 mm, on a solo loop."""
    w, h, t = 3.9, 4.6, .97
    root = empty("watch")
    alu = mat("Aluminium", (.70, .69, .68), 1, .28)
    slab("Case", w, h, 1.18, -t/2 + .05, t/2 - .16, alu, .34, 10, root, seg=22)
    slab("Crystal", w - .20, h - .20, 1.08, -t/2 - .05, -t/2 + .24, P["glass"], .19, 8, root, seg=22)
    slab("Sensor", 2.7, 2.7, 1.34, t/2 - .18, t/2, P["glass"], .10, 5, root, seg=22)
    pale, hot = mat("DigitsWhite", (0, 0, 0), emit=(1, .97, .95), strength=1.15), mat("DigitsRed", (0, 0, 0), emit=RED, strength=2.2)
    text("H", "10", 2.35, pale, root, z=.86, y=-t/2 - .053)
    text("M", "09", 2.35, hot, root, z=-.86, y=-t/2 - .053)
    lathe("Crown", [(0, 0), (.36, 0), (.36, .13), (.33, .17), (0, .17)], alu, root, w/2 - .03, .72, -.03, axis="X").rotation_euler = (0, 0, math.radians(-90))
    lathe("CrownRing", [(0, 0), (.24, 0), (.24, .01), (0, .012)], P["bluemetal"], root, w/2 + .14, .72, -.03, axis="X").rotation_euler = (0, 0, math.radians(-90))
    slab("SideButton", .05, 1.15, .02, -.14, .08, alu, .015, 3, root, x=w/2 + .005, z=-.72, seg=4)

    # band: a rounded strap swept round a wrist-shaped loop
    bm, N = bmesh.new(), 120
    a, b, cy = 3.05, 2.72, 2.60
    a0 = math.radians(41)
    rings = []
    for i in range(N + 1):
        th = -math.pi/2 + a0 + (2*math.pi - 2*a0) * i / N
        py, pz = cy + a * math.sin(th), b * math.cos(th)
        nrm = Vector((0, math.sin(th) / a, math.cos(th) / b)).normalized()
        k = min(i, N - i) / N
        hw = 1.42 - .22 * smooth(np.float32(0), np.float32(.16), np.float32(k))
        ring = []
        for px, d in outline(2 * float(hw), .25, .12, 5):
            ring.append(bm.verts.new((px, py + nrm.y * d, pz + nrm.z * d)))
        rings.append(ring)
    for p, q in zip(rings, rings[1:]):
        for i in range(len(p)):
            j = (i + 1) % len(p)
            bm.faces.new((p[i], p[j], q[j], q[i])).smooth = True
    bm.faces.new(rings[0]); bm.faces.new(rings[-1])
    finish(bm, "Band", mat("Fluoro", RED, 0, .42, .15), root)
    return root


def milad(P):
    """Milad Tower silhouette, 435 m at 1 unit = 10 m, for the skyline."""
    root = empty("milad")
    stone, lit = mat("Concrete", (.05, .07, .20), 0, .7), mat("PodLights", (0, 0, 0), emit=(.45, .62, 1.0), strength=2.6)
    lathe("Shaft", [(0, 0), (2.6, 0), (1.9, 1.2), (1.45, 3.5), (1.15, 9), (.95, 18), (.85, 25), (0, 25)], stone, root, seg=8)
    lathe("Pod", [(0, 24.2), (.9, 24.2), (1.5, 25.0), (2.7, 26.3), (3.0, 27.0), (3.0, 27.9), (2.75, 28.6), (2.3, 29.2), (1.3, 30.2), (.8, 31.5), (0, 31.5)], stone, root, seg=48)
    for y in (26.55, 27.25, 27.75): lathe("Band", [(0, y - .06), (3.03, y - .06), (3.03, y + .06), (0, y + .06)], lit, root, seg=48)
    lathe("Mast", [(0, 31.4), (.36, 31.4), (.30, 35), (.16, 38.5), (.07, 43.5), (0, 43.5)], stone, root, seg=10)
    lathe("Beacon", [(0, 43.4), (.14, 43.5), (0, 43.8)], lit, root, seg=10)
    root.rotation_euler = (math.radians(90), 0, 0)        # lathe axis Y -> up
    return root


EXTRA = dict(milad=milad, aril=lambda P: (lambda r: (aril("Seed", flesh(), r, 3), r)[1])(empty("aril")))
DEVICES = dict(mate=mate, honor=honor, osta=osta, choice=choice, ultra=ultra, poco=poco, watch=watch)


# ---------------------------------------------------------------- output
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def join_by_material(root):
    """One draw call per material per layer, so the browser stays fast."""
    groups = {}
    for o in list(root.children_recursive):
        if o.type == "MESH":
            groups.setdefault((o.parent.name, o.data.materials[0].name), []).append(o)
    for (parent, m), objs in groups.items():
        bpy.ops.object.select_all(action="DESELECT")
        for o in objs: o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        if len(objs) > 1: bpy.ops.object.join()
        objs[0].name = f"{parent}__{m}"


def export(name):
    root = {**DEVICES, **EXTRA}[name](palette())
    bpy.context.view_layer.update()
    join_by_material(root)
    bpy.ops.object.select_all(action="SELECT")
    os.makedirs(OUT_GLB, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT_GLB, name + ".glb"), export_format="GLB", use_selection=True,
                              export_yup=True, export_image_format="WEBP", export_image_quality=88, export_animations=False, export_attributes=True)


def aim(o, target):
    o.rotation_euler = (Vector(target) - o.location).to_track_quat("-Z", "Y").to_euler()


def area(loc, target, sx, sy, power, color=(1, 1, 1)):
    l = bpy.data.lights.new("Area", "AREA")
    l.shape, l.size, l.size_y, l.energy, l.color = "RECTANGLE", sx, sy, power, color
    o = bpy.data.objects.new("Area", l)
    o.location = loc
    bpy.context.collection.objects.link(o)
    aim(o, target)


def setup(samples, size, transparent=True, ambient=.16, sky=(.10, .20, 1.0)):
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA"):
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
            for d in prefs.devices: d.use = d.type == kind
            s.cycles.device = "GPU"
            break
        except TypeError:
            continue
    s.cycles.samples, s.cycles.use_denoising = samples, True
    s.render.film_transparent = transparent
    s.view_settings.view_transform = "Standard"
    s.render.image_settings.file_format, s.render.image_settings.color_mode = "PNG", "RGBA"
    s.render.resolution_x, s.render.resolution_y = size
    world = bpy.data.worlds.new("W"); s.world = world; world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (*sky, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = ambient
    return s


def camera(loc, target, lens_mm, focus=None, fstop=2.8):
    cam = bpy.data.cameras.new("C")
    cam.lens = lens_mm
    if focus is not None:
        cam.dof.use_dof, cam.dof.focus_distance, cam.dof.aperture_fstop = True, (Vector(loc) - Vector(focus)).length, fstop
    o = bpy.data.objects.new("C", cam)
    bpy.context.collection.objects.link(o)
    bpy.context.scene.camera = o
    o.location = loc
    aim(o, target)


def save(name):
    os.makedirs(OUT_PNG, exist_ok=True)
    bpy.context.scene.render.filepath = os.path.join(OUT_PNG, name + ".png")
    bpy.ops.render.render(write_still=True)


def render(name, view, samples=96):
    P = palette()
    add_wear(P["bluemetal"])
    root = DEVICES[name](P)
    setup(samples, (880, 1100))

    isw = name == "watch"
    turn = dict(back=180 - 27, front=24)[view]
    if isw: turn = dict(back=38, front=-24)[view]
    root.rotation_euler = (math.radians(4), math.radians(-5 if view == "back" else 4), math.radians(turn))
    dist = 40 if isw else 71
    camera((0, -dist, 3.2), (0, 1.2 if isw else 0, 0), 124)
    k = .5 if isw else 1.0
    area((-17*k, -20*k, 9*k), (0, 0, 0), 4.5*k, 26*k, 2100*k*k)
    area((19*k, -9*k, 3*k), (0, 0, 0), 3.5*k, 28*k, 5200*k*k, (.10, .24, 1))
    area((0, -6*k, 24*k), (0, 0, 0), 22*k, 9*k, 1500*k*k, (.72, .82, 1))
    area((-6*k, -34*k, -14*k), (0, 0, 0), 20*k, 8*k, 500*k*k, (.2, .35, 1))
    area((-20*k, 9*k, 4*k), (0, 0, 0), 3*k, 28*k, 6500*k*k, (.08, .22, 1))
    save(f"{name}-{view}")


EXPLODE = dict(glass=-9.5, display=-6.6, mid=-3.4, board=0, battery=0, camera=3.6, back=7.4)


def aril(name, material, parent=None, detail=4):
    """One pomegranate seed: a soft, slightly faceted teardrop."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=detail, radius=1)
    for v in bm.verts:
        x, y, z = v.co
        facet = 1 + .055 * math.cos(5 * math.atan2(y, x)) * (1 - z * z) + .03 * math.sin(3 * x + 2 * y)
        taper = 1 - .42 * max(0, z) ** 1.4
        v.co = (x * facet * taper * .74, y * facet * taper * .66, z * (1.06 if z > 0 else .88))
    for f in bm.faces: f.smooth = True
    return finish(bm, name, material, parent)


CANDY = dict(ruby=(.72, .004, .022))


def flesh(tint="ruby"):
    c = CANDY[tint]
    m = mat("Aril_" + tint, c, 0, .09, 1.0)
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Subsurface Weight"].default_value = 1
    b.inputs["Subsurface Radius"].default_value = tuple(max(v, .08) for v in c)
    b.inputs["Subsurface Scale"].default_value = .55
    b.inputs["Transmission Weight"].default_value = .28
    b.inputs["IOR"].default_value = 1.38
    return m


def scatter(spots, size, seed=3):
    rnd, tints = random.Random(seed), [flesh(k) for k in CANDY]
    for x, y, z in spots:
        o = aril("Aril", rnd.choice(tints))
        o.location, k = (x, y, z), size * rnd.uniform(.82, 1.12)
        o.scale = (k, k, k)
        o.rotation_euler = (rnd.uniform(1.0, 2.1), rnd.uniform(-.5, .5), rnd.uniform(0, 6.28))


def scene(name, samples=128):
    """Editorial stills for the journal and the static anatomy fallback."""
    P = palette()
    add_wear(P["bluemetal"])
    if name == "exploded":
        setup(samples, (1400, 1100))
        root = mate(P)
        for k, dy in EXPLODE.items(): bpy.data.objects["L_" + k].location.y = dy
        root.rotation_euler = (math.radians(12), 0, math.radians(180 - 52))
        camera((0, -78, 10), (0, 0, 0), 88)
        area((-22, -16, 12), (0, 0, 0), 5, 28, 3000); area((22, -12, 4), (0, 0, 0), 5, 28, 6000, (.10, .24, 1))
        area((0, -4, 26), (0, 0, 0), 26, 10, 2600, (.72, .82, 1))
    elif name == "lineup":
        setup(samples, (1600, 1120), False, .30, (.008, .035, .55))
        for i, k in enumerate(("choice", "ultra", "honor", "mate", "poco", "osta")):
            o = DEVICES[k](P)
            o.rotation_euler = (0, 0, math.radians(180 - 38))
            o.location = ((i - 2.5) * 6.3, (i - 2.5) * 1.2, {"choice": 8.415, "ultra": 8.14, "honor": 7.8, "mate": 8.25, "poco": 8.04, "osta": 7.205}[k])
        slab("Floor", 400, .2, .05, -200, 200, mat("Floor", (.003, .006, .035), 0, .12, 0), .001, 1, z=-.12)
        camera((-4, -74, 13), (0, 0, 7.2), 66)
        area((-26, -10, 26), (0, 0, 8), 6, 30, 4600); area((30, -12, 16), (0, 0, 8), 5, 30, 7000, (.10, .24, 1))
        area((0, 26, 14), (0, 0, 8), 60, 14, 9000, (.05, .16, 1))
    elif name == "macro":
        setup(samples, (1400, 1050), False, .30, (.008, .035, .55))
        root = mate(P)
        root.rotation_euler = (math.radians(90), 0, math.radians(200))   # lying on its screen
        root.location = (0, 0, .33)
        bpy.context.view_layer.update()
        slab("Floor", 400, .2, .05, -200, 200, mat("Floor", (.004, .010, .070), 0, .14, 0), .001, 1, z=-.12)
        rnd, spots = random.Random(11), []
        lo, hi = Vector((-7, -11, 0)), Vector((8, 9, 0))
        inv = root.matrix_world.inverted()
        while len(spots) < 54:
            q = Vector((rnd.uniform(lo.x, hi.x), rnd.uniform(lo.y, hi.y), 0))
            l = inv @ q
            on = abs(l.x) < 3.8 and abs(l.z) < 8
            if on and (l.x ** 2 + (l.z - 4.85) ** 2 < 9.5 or rnd.random() < .72): continue
            if abs(abs(l.x) - 4.07) < .5 and abs(l.z) < 8.7: continue
            if any((q.x - s[0]) ** 2 + (q.y - s[1]) ** 2 < .8 for s in spots): continue
            spots.append((q.x, q.y, (.66 if on else 0) + .33))
        scatter(spots, .50)
        c = root.matrix_world @ Vector((0, .45, 4.85))
        camera(c + Vector((4.5, -17, 8.5)), c + Vector((.3, .6, -.3)), 62, c + Vector((0, -1.2, 0)), 1.0)
        area((-13, 12, 9), c, 4, 20, 3600, (.12, .28, 1)); area((13, 7, 9), c, 3, 20, 1900); area((0, 2, 18), c, 14, 5, 900, (.8, .87, 1))
        area((3, 22, 3.0), c, 18, 3, 1500, (.06, .18, 1))
    elif name == "surface":
        setup(samples, (1400, 1050), False, .30, (.008, .035, .55))
        root = osta(P)
        root.rotation_euler = (math.radians(-58), math.radians(0), math.radians(24))
        camera((3, -24, 7), (0, 0, .2), 80, (0, -3, -1.0), 1.0)
        area((-18, 6, 14), (0, 0, 0), 5, 26, 1500); area((16, 10, 12), (0, 0, 0), 4, 26, 3000, (.12, .28, 1))
    save(name)


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1:]
    mode, names = args[0], args[1:] or (["exploded", "lineup", "macro", "surface"] if args[0] == "scene" else list(DEVICES) + (list(EXTRA) if args[0] == "glb" else []))
    for n in names:
        if mode == "glb":
            reset(); export(n)
        elif mode == "scene":
            reset(); scene(n, int(os.environ.get("SAMPLES", 128)))
        else:
            for v in ("back", "front"):
                reset(); render(n, v, int(os.environ.get("SAMPLES", 96)))
        print("DONE", mode, n, flush=True)

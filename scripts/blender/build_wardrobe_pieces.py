"""Build hero wardrobe meshes for the dress-up stage and export one GLB.

Blender is Z-up. glTF export (Y-up) turns that into Three.js Y-up.
Front of each piece faces Blender -Y, which becomes glTF +Z (toward the stage camera).
Root object names match wardrobe item ids. On the dollar spinner, a child named
"spin" is the medallion face the stage overlay rotates.

The stage centers each piece on its bounding box and scales it by width, so only
proportions matter here. Keep each piece's width-to-height ratio close to what the
stage expects, and keep the whole file light for phones (no textures, no
transmission, flat-shaded gems).

Run (Blender 4.2+ or the `bpy` Python module):
  blender -b -P scripts/blender/build_wardrobe_pieces.py -- public/assets/dressup-3d/pieces.glb
  python scripts/blender/build_wardrobe_pieces.py -- public/assets/dressup-3d/pieces.glb
Optional second path writes a preview contact sheet PNG.
"""

import math
import os
import sys

import bpy  # noqa: E402  (must load before bmesh when run as a module)
import bmesh
from mathutils import Matrix, Vector


# ---------------------------------------------------------------------------
# CLI


def cli_args():
    if "--" in sys.argv:
        return sys.argv[sys.argv.index("--") + 1 :]
    return []


def out_path() -> str:
    args = cli_args()
    if args:
        return os.path.abspath(args[0])
    return os.path.abspath("public/assets/dressup-3d/pieces.glb")


def preview_path() -> str:
    args = cli_args()
    if len(args) > 1:
        return os.path.abspath(args[1])
    return "/tmp/wardrobe-pieces-preview.png"


# ---------------------------------------------------------------------------
# Scene + materials


def reset_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)


def set_input(sock_list, names, value) -> None:
    for name in names:
        sock = sock_list.get(name)
        if sock is not None:
            sock.default_value = value
            return


def make_material(name, color, metallic, roughness, emission=0.0, coat=0.0, ior=1.5):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if bsdf is None:
        return mat
    set_input(bsdf.inputs, ("Base Color",), (*color, 1.0))
    set_input(bsdf.inputs, ("Metallic",), metallic)
    set_input(bsdf.inputs, ("Roughness",), roughness)
    set_input(bsdf.inputs, ("IOR",), ior)
    if emission > 0:
        set_input(bsdf.inputs, ("Emission Color", "Emission"), (*color, 1.0))
        set_input(bsdf.inputs, ("Emission Strength",), emission)
    if coat > 0:
        set_input(bsdf.inputs, ("Coat Weight", "Clearcoat"), coat)
        set_input(bsdf.inputs, ("Coat Roughness", "Clearcoat Roughness"), 0.06)
    return mat


M = {}


def boot_materials() -> None:
    # Metals read through the stage's RoomEnvironment reflections.
    M["gold"] = make_material("gold", (1.0, 0.74, 0.26), 1.0, 0.14)
    M["gold_dark"] = make_material("gold_satin", (0.86, 0.6, 0.2), 1.0, 0.32)
    M["platinum"] = make_material("platinum", (0.9, 0.91, 0.93), 1.0, 0.1)
    M["chrome"] = make_material("chrome", (0.86, 0.89, 0.93), 1.0, 0.05)
    # Ice: no transmission (that costs an extra render pass on phones). A bright,
    # glassy dielectric with a little glow plus faceted geometry sparkles instead.
    M["ice"] = make_material("ice", (0.9, 0.96, 1.0), 0.0, 0.0, emission=0.35, coat=1.0, ior=2.4)
    M["black"] = make_material("black", (0.018, 0.018, 0.022), 0.0, 0.62)
    M["nylon"] = make_material("matte_nylon", (0.022, 0.022, 0.026), 0.0, 0.5, coat=0.25)
    M["patent"] = make_material("patent_leather", (0.012, 0.012, 0.014), 0.0, 0.22, coat=1.0)
    M["rubber"] = make_material("rubber", (0.03, 0.03, 0.032), 0.0, 0.85)
    M["navy"] = make_material("navy", (0.035, 0.06, 0.13), 0.0, 0.7)
    M["leather"] = make_material("leather", (0.07, 0.045, 0.035), 0.0, 0.5)
    M["white"] = make_material("white", (0.92, 0.92, 0.94), 0.0, 0.55)
    M["ermine"] = make_material("ermine", (0.95, 0.94, 0.9), 0.0, 0.9)
    M["velvet"] = make_material("velvet", (0.28, 0.01, 0.045), 0.0, 0.9)
    M["lens"] = make_material("lens", (0.18, 0.32, 0.42), 0.6, 0.04, coat=1.0)
    M["dial"] = make_material("dial", (0.01, 0.012, 0.02), 0.3, 0.18, coat=1.0)
    M["mesh"] = make_material("cap_mesh", (0.05, 0.05, 0.06), 0.0, 0.8)


def P(x, up, front=0.0):
    """x right, up, front (toward the camera) -> Blender coords."""
    return Vector((x, -front, up))


# ---------------------------------------------------------------------------
# Object helpers


def activate(obj):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def set_mat(obj, mat):
    if mat is None or obj.type != "MESH":
        return
    obj.data.materials.clear()
    obj.data.materials.append(mat)


def apply_all(obj):
    activate(obj)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    for mod in list(obj.modifiers):
        bpy.ops.object.modifier_apply(modifier=mod.name)


def finish(obj, mat, smooth=True, bevel=0.0, bevel_segs=2, subsurf=0, auto=40):
    """Material, optional bevel + subdivision, smooth or flat shading, apply."""
    set_mat(obj, mat)
    activate(obj)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    if bevel > 0:
        mod = obj.modifiers.new("bevel", "BEVEL")
        mod.width = bevel
        mod.segments = bevel_segs
        mod.limit_method = "ANGLE"
        mod.angle_limit = math.radians(35)
        mod.harden_normals = False
    if subsurf > 0:
        mod = obj.modifiers.new("subsurf", "SUBSURF")
        mod.levels = subsurf
        mod.render_levels = subsurf
    for mod in list(obj.modifiers):
        bpy.ops.object.modifier_apply(modifier=mod.name)
    if smooth:
        try:
            bpy.ops.object.shade_auto_smooth(angle=math.radians(auto))
        except Exception:
            bpy.ops.object.shade_smooth()
    else:
        bpy.ops.object.shade_flat()
    return obj


def new_obj_from_bmesh(name, bm):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def add_cube(name, loc, scale, mat, rot=(0.0, 0.0, 0.0), bevel=0.0, subsurf=0, smooth=True, segs=2):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    return finish(obj, mat, smooth=smooth, bevel=bevel, subsurf=subsurf, bevel_segs=segs)


def add_cyl(name, loc, rot, radius, depth, mat, verts=24, bevel=0.0, subsurf=0, r2=None):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(
            vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot
        )
    else:
        bpy.ops.mesh.primitive_cone_add(
            vertices=verts, radius1=radius, radius2=r2, depth=depth, location=loc, rotation=rot
        )
    obj = bpy.context.active_object
    obj.name = name
    return finish(obj, mat, bevel=bevel, subsurf=subsurf)


def add_uv(name, loc, scale, mat, segments=24, ring=14, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(
        segments=segments, ring_count=ring, radius=1, location=loc, rotation=rot
    )
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    return finish(obj, mat)


def add_torus(name, loc, rot, major, minor, mat, major_seg=20, minor_seg=8, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=major,
        minor_radius=minor,
        major_segments=major_seg,
        minor_segments=minor_seg,
        location=loc,
        rotation=rot,
    )
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    return finish(obj, mat)


def chop(obj, co, no) -> None:
    """Cut the mesh with a plane and keep the side the normal points to."""
    activate(obj)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.bisect(plane_co=co, plane_no=no, clear_inner=True, use_fill=True)
    bpy.ops.object.mode_set(mode="OBJECT")


def join_named(name, objects):
    meshes = [o for o in objects if o is not None]
    bpy.ops.object.select_all(action="DESELECT")
    for obj in meshes:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.join()
    root = bpy.context.active_object
    root.name = name
    bpy.context.scene.cursor.location = (0, 0, 0)
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    return root


def curve_tube(name, points, radius, mat, closed=False, res=6, profile_res=3, scale_xy=(1, 1)):
    """A round tube along a smooth path (poly points, auto-smoothed bezier)."""
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.resolution_u = res
    cu.bevel_depth = radius
    cu.bevel_resolution = profile_res
    cu.use_fill_caps = True
    sp = cu.splines.new("BEZIER")
    sp.bezier_points.add(len(points) - 1)
    for bp, p in zip(sp.bezier_points, points):
        bp.co = p
        bp.handle_left_type = "AUTO"
        bp.handle_right_type = "AUTO"
    sp.use_cyclic_u = closed
    obj = bpy.data.objects.new(name, cu)
    bpy.context.scene.collection.objects.link(obj)
    obj.scale = (scale_xy[0], scale_xy[1], 1)
    activate(obj)
    bpy.ops.object.convert(target="MESH")
    obj = bpy.context.active_object
    return finish(obj, mat)


def ellipse_points(cx, cz, rx, ry, n, y_front=0.0, start=0.0, sweep=math.tau):
    """Points on a horizontal ellipse (x by front depth) at height cz."""
    pts = []
    for i in range(n):
        a = start + sweep * i / n
        pts.append(Vector((cx + math.cos(a) * rx, -(y_front + math.sin(a) * ry), cz)))
    return pts


# ---------------------------------------------------------------------------
# Gems


def brilliant(name, loc, size, mat, facing=Vector((0, -1, 0)), sides=8, depth=0.9):
    """Faceted round-brilliant stone: table, crown and pavilion. Flat shaded."""
    bm = bmesh.new()
    r = 1.0
    table_r = 0.56
    crown_h = 0.2
    girdle = []
    table = []
    for i in range(sides):
        a = math.tau * i / sides
        girdle.append(bm.verts.new((math.cos(a) * r, math.sin(a) * r, 0.0)))
        a2 = a + math.pi / sides
        table.append(bm.verts.new((math.cos(a2) * table_r, math.sin(a2) * table_r, crown_h)))
    culet = bm.verts.new((0.0, 0.0, -depth))
    bm.faces.new(table)
    for i in range(sides):
        j = (i + 1) % sides
        bm.faces.new((girdle[i], girdle[j], table[i]))
        bm.faces.new((table[i], girdle[j], table[j]))
        bm.faces.new((girdle[j], girdle[i], culet))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = new_obj_from_bmesh(name, bm)
    up = Vector((0, 0, 1))
    rot = up.rotation_difference(facing.normalized()).to_matrix().to_4x4()
    obj.matrix_world = Matrix.Translation(loc) @ rot @ Matrix.Scale(size, 4)
    # Tiny pave stones are a few pixels on a phone: share their vertices (smooth)
    # so they cost ~13 vertices instead of ~60. Bigger stones keep crisp facets.
    if size < 0.016:
        return finish(obj, mat, smooth=True, auto=180)
    return finish(obj, mat, smooth=False)


def prong_set(prefix, loc, size, metal, facing=Vector((0, -1, 0))):
    """Stone sitting proud of the metal. Bigger stones get a metal cup, the way real
    settings read from a distance; tiny pave stones skip it to keep the file light."""
    sides = 8 if size >= 0.016 else 6
    stone = brilliant(f"{prefix}_stone", loc + facing.normalized() * size * 0.15, size, M["ice"], facing, sides=sides)
    if size < 0.02:
        return [stone]
    cup = brilliant(f"{prefix}_cup", loc - facing.normalized() * size * 0.05, size * 1.12, metal, facing, sides=sides, depth=0.5)
    return [stone, cup]


# ---------------------------------------------------------------------------
# Chains


def catenary(t, span, drop, z0):
    x = -span / 2 + span * t
    z = z0 - math.sin(t * math.pi) * drop
    return x, z


def chain_path(n, span, drop, z0, front):
    pts = []
    for i in range(n):
        t = i / (n - 1)
        x, z = catenary(t, span, drop, z0)
        pts.append(P(x, z, front))
    return pts


def curb_chain(prefix, path, link_len, link_w, wire, mat, flat=0.55):
    """Interlocked curb (cuban) links: flattened ovals, alternating 90 degree roll,
    each one hooked through its neighbours."""
    links = []
    # resample the path into equal steps of half a link length
    dense = []
    for i in range(len(path) - 1):
        a, b = path[i], path[i + 1]
        steps = 12
        for s in range(steps):
            dense.append(a.lerp(b, s / steps))
    dense.append(path[-1])
    step = link_len * 0.62
    acc = 0.0
    picks = [dense[0]]
    for i in range(1, len(dense)):
        acc += (dense[i] - dense[i - 1]).length
        if acc >= step:
            picks.append(dense[i])
            acc = 0.0
    for i in range(len(picks) - 1):
        a, b = picks[i], picks[i + 1]
        mid = (a + b) / 2
        tangent = (b - a).normalized()
        bpy.ops.mesh.primitive_torus_add(
            major_radius=1.0, minor_radius=wire / (link_w / 2), major_segments=12, minor_segments=4
        )
        obj = bpy.context.active_object
        obj.name = f"{prefix}_{i}"
        # oval: long along local X, short along local Y, flattened along Z
        scale = Matrix.Diagonal((link_len / 2, link_w / 2, (link_w / 2) * flat, 1.0))
        roll = 0.0 if i % 2 == 0 else math.radians(78)
        # local X -> tangent; local Z (hole axis) -> camera (-Y) with alternating roll
        x_axis = tangent
        z_axis = Vector((0, -1, 0))
        z_axis = (z_axis - x_axis * z_axis.dot(x_axis)).normalized()
        y_axis = z_axis.cross(x_axis)
        basis = Matrix((x_axis, y_axis, z_axis)).transposed().to_4x4()
        obj.matrix_world = Matrix.Translation(mid) @ basis @ Matrix.Rotation(roll, 4, "X") @ scale
        links.append(finish(obj, mat, auto=60))
    return links


def rope_chain(prefix, path, radius, mat):
    return curve_tube(prefix, path, radius, mat, res=8, profile_res=2)


# ---------------------------------------------------------------------------
# Surfaces

def loft(name, rings, n=24, cap_start=True, cap_end=True):
    """Skin a list of rings into one smooth surface.
    Each ring: (center, x_axis, y_axis, rx, ry, k) where k is the superellipse
    exponent (1 = ellipse, <1 = boxier)."""
    bm = bmesh.new()
    loops = []
    for center, xa, ya, rx, ry, k in rings:
        ring = []
        for i in range(n):
            a = math.tau * i / n
            c, sn = math.cos(a), math.sin(a)
            cx = math.copysign(abs(c) ** k, c)
            sy = math.copysign(abs(sn) ** k, sn)
            ring.append(bm.verts.new(center + xa * (cx * rx) + ya * (sy * ry)))
        loops.append(ring)
    for r0, r1 in zip(loops, loops[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((r0[i], r0[j], r1[j], r1[i]))
    if cap_start:
        bm.faces.new(list(reversed(loops[0])))
    if cap_end:
        bm.faces.new(loops[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return new_obj_from_bmesh(name, bm)


def frame_for(direction, up_hint=Vector((0, 0, 1))):
    """Two axes perpendicular to a direction, for a ring facing along it."""
    d = direction.normalized()
    xa = up_hint.cross(d)
    if xa.length < 1e-4:
        xa = Vector((1, 0, 0)).cross(d)
    xa.normalize()
    ya = d.cross(xa).normalized()
    return xa, ya


def baffle(u, count, depth):
    """Quilt bulge along 0..1: pinched seams, full puffs between them."""
    f = (u * count) % 1.0
    return 1.0 + depth * (math.sin(math.pi * f) ** 0.55) - depth * 0.35


# ---------------------------------------------------------------------------
# Pieces


def build_cuban_stack():
    g, ice = M["gold"], M["ice"]
    # two strands; the lower one longer and thicker, both hung on a catenary
    a = curb_chain("cuban_a", chain_path(24, 0.98, 0.38, 0.22, 0.0), 0.085, 0.064, 0.014, g)
    b = curb_chain("cuban_b", chain_path(24, 0.86, 0.54, 0.2, 0.04), 0.1, 0.075, 0.017, g)
    # iced box clasp at the bottom of the long strand
    clasp = add_cube("clasp", P(0, -0.34 + 0.0, 0.06), (0.17, 0.05, 0.09), g, bevel=0.012)
    gems = []
    for ix in range(-3, 4):
        for iz in (-1, 0, 1):
            gems += prong_set(f"clasp_{ix}_{iz}", P(ix * 0.022, -0.34 + iz * 0.026, 0.087), 0.011, g)
    return join_named("cuban-stack", a + b + [clasp] + gems)


def build_iced_cross():
    pt = M["platinum"]
    chain = rope_chain("cross_chain", chain_path(16, 0.72, 0.22, 0.36, 0.0), 0.011, pt)
    bail = add_torus("bail", P(0, 0.17, 0.02), (math.pi / 2, 0, 0), 0.03, 0.009, pt, 16, 6)
    # cross: beveled bars with flared ends
    vert = add_cube("cross_v", P(0, -0.02, 0.03), (0.085, 0.04, 0.38), pt, bevel=0.012)
    horiz = add_cube("cross_h", P(0, 0.07, 0.03), (0.27, 0.04, 0.085), pt, bevel=0.012)
    tips = []
    for name, x, z, sx, sz in (
        ("top", 0.0, 0.17, 0.11, 0.03),
        ("bot", 0.0, -0.21, 0.11, 0.03),
        ("l", -0.135, 0.07, 0.03, 0.11),
        ("r", 0.135, 0.07, 0.03, 0.11),
    ):
        tips.append(add_cube(f"tip_{name}", P(x, z, 0.03), (sx, 0.044, sz), pt, bevel=0.01))
    # pave stones down the vertical and across the horizontal bar
    gems = []
    for i, z in enumerate((0.14, 0.105, 0.035, 0.0, -0.035, -0.07, -0.105, -0.14, -0.175)):
        gems += prong_set(f"v{i}", P(0, z, 0.054), 0.015, pt)
    for i, x in enumerate((-0.105, -0.07, -0.035, 0.035, 0.07, 0.105)):
        gems += prong_set(f"h{i}", P(x, 0.07, 0.054), 0.015, pt)
    gems += prong_set("center", P(0, 0.07, 0.058), 0.022, pt)
    return join_named("iced-cross", [chain, bail, vert, horiz] + tips + gems)


def dollar_glyph(name, loc, size, depth, mat):
    bpy.ops.object.text_add(location=(0, 0, 0))
    txt = bpy.context.active_object
    txt.name = name
    txt.data.body = "$"
    txt.data.align_x = "CENTER"
    txt.data.align_y = "CENTER"
    txt.data.extrude = depth
    txt.data.bevel_depth = depth * 0.35
    txt.data.bevel_resolution = 1
    txt.data.resolution_u = 4
    txt.rotation_euler = (math.pi / 2, 0, 0)
    txt.scale = (size, size, size)
    activate(txt)
    bpy.ops.object.convert(target="MESH")
    obj = bpy.context.active_object
    bpy.ops.object.origin_set(type="ORIGIN_GEOMETRY", center="BOUNDS")
    obj.location = loc
    return finish(obj, mat, auto=50)


def build_dollar_spinner():
    g = M["gold"]
    chain = join_named("dollar-spinner", curb_chain("spin_chain", chain_path(18, 0.8, 0.2, 0.3, 0.0), 0.07, 0.052, 0.012, g))
    center = P(0, -0.06, 0.06)
    # outer medallion: beveled disc + iced bezel ring
    disc = add_cyl("disc", center, (math.pi / 2, 0, 0), 0.17, 0.035, g, verts=48, bevel=0.01)
    rim = add_torus("rim", center + Vector((0, -0.018, 0)), (math.pi / 2, 0, 0), 0.168, 0.012, g, 48, 8)
    bezel = []
    for i in range(20):
        a = math.tau * i / 20
        bezel += prong_set(f"bz{i}", center + Vector((math.cos(a) * 0.145, -0.022, math.sin(a) * 0.145)), 0.012, g)
    hook = add_torus("hook", P(0, 0.13, 0.04), (math.pi / 2, 0, 0), 0.03, 0.01, g, 16, 6)
    medallion = join_named("medallion", [disc, rim, hook] + bezel)
    medallion.parent = chain
    # spinning face: chrome inner disc with an iced $ on it
    face = add_cyl("spin_face", center + Vector((0, -0.026, 0)), (math.pi / 2, 0, 0), 0.118, 0.012, M["chrome"], verts=40, bevel=0.004)
    glyph = dollar_glyph("spin_glyph", center + Vector((0, -0.04, 0)), 0.2, 0.06, g)
    stones = []
    for i, (x, z) in enumerate(((0, 0.055), (0, -0.055), (-0.03, 0.02), (0.03, -0.02))):
        stones.append(brilliant(f"glyph_gem_{i}", center + Vector((x, -0.052, z)), 0.012, M["ice"]))
    spin = join_named("spin", [face, glyph] + stones)
    activate(spin)
    bpy.context.scene.cursor.location = center
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    bpy.context.scene.cursor.location = (0, 0, 0)
    spin.parent = chain
    return chain


def build_crown():
    g, ice = M["gold"], M["ice"]
    parts = []
    # flared band (lathe profile), beveled
    bm = bmesh.new()
    prof = [(0.30, 0.0), (0.33, 0.02), (0.33, 0.13), (0.355, 0.16), (0.355, 0.18), (0.31, 0.18), (0.31, 0.02), (0.29, 0.0)]
    vs = [bm.verts.new((r, 0.0, z)) for r, z in prof]
    for i in range(len(vs)):
        bm.edges.new((vs[i], vs[(i + 1) % len(vs)]))
    bmesh.ops.spin(bm, geom=bm.verts[:] + bm.edges[:], cent=(0, 0, 0), axis=(0, 0, 1), angle=math.tau, steps=48, use_merge=True)
    band = new_obj_from_bmesh("band", bm)
    parts.append(finish(band, g, auto=50))
    # ermine trim
    parts.append(add_torus("ermine", (0, 0, -0.005), (0, 0, 0), 0.32, 0.04, M["ermine"], 40, 10))
    # velvet cap
    cap = add_uv("velvet", (0, 0, 0.12), (0.3, 0.3, 0.26), M["velvet"], 32, 16)
    chop(cap, (0, 0, 0.1), (0, 0, 1))
    parts.append(cap)
    # band jewels: alternating big stone / pair of small stones
    for i in range(12):
        a = math.tau * i / 12
        d = Vector((math.cos(a), math.sin(a), 0.0))
        if i % 2 == 0:
            parts += prong_set(f"band_gem_{i}", d * 0.335 + Vector((0, 0, 0.085)), 0.03, g, facing=d)
        else:
            for k, dz in enumerate((-0.03, 0.03)):
                parts += prong_set(f"band_small_{i}_{k}", d * 0.334 + Vector((0, 0, 0.085 + dz)), 0.014, g, facing=d)
    # 8 spires: tall points with pearl tips, alternating with low fleur points
    for i in range(16):
        a = math.tau * i / 16
        d = Vector((math.cos(a), math.sin(a), 0.0))
        base = d * 0.335 + Vector((0, 0, 0.18))
        tall = i % 2 == 0
        h = 0.3 if tall else 0.15
        bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=0.07 if tall else 0.055, radius2=0.004, depth=h)
        sp = bpy.context.active_object
        sp.name = f"spire_{i}"
        sp.scale = (1.0, 0.28, 1.0)
        sp.rotation_euler = (0, 0, a + math.pi / 2)
        sp.location = base + Vector((0, 0, h / 2)) + d * 0.004
        finish(sp, g, bevel=0.006, auto=50)
        parts.append(sp)
        tip = base + Vector((0, 0, h + 0.018))
        if tall:
            parts.append(add_uv(f"pearl_{i}", tip, (0.03, 0.03, 0.03), M["white"], 14, 8))
            parts += prong_set(f"spire_gem_{i}", base + Vector((0, 0, 0.09)) + d * 0.02, 0.018, g, facing=d)
        else:
            parts.append(brilliant(f"tip_{i}", tip, 0.016, ice, facing=d))
    # orb + cross on top
    parts.append(add_uv("orb", (0, 0, 0.42), (0.05, 0.05, 0.05), g, 20, 12))
    parts.append(add_cube("orb_cross_v", (0, 0, 0.5), (0.018, 0.018, 0.09), g, bevel=0.004))
    parts.append(add_cube("orb_cross_h", (0, 0, 0.51), (0.06, 0.018, 0.018), g, bevel=0.004))
    return join_named("iced-crown", parts)


def brim_mesh(name, width, depth, thick, curve):
    """D-shaped cap brim: flat at the back, rounded at the front, curved down at the sides."""
    bm = bmesh.new()
    n = 28
    outer, inner = [], []
    for i in range(n + 1):
        t = i / n
        a = math.pi * t
        x = -math.cos(a) * width / 2
        fy = math.sin(a) * depth
        dn = -curve * (x / (width / 2)) ** 2
        outer.append((x, -fy, dn))
        # inner edge follows the head line
        ix = -math.cos(a) * width * 0.42
        iy = math.sin(a) * depth * 0.18
        inner.append((ix, -iy, -curve * (ix / (width / 2)) ** 2 * 0.5))
    top = []
    for o, ii in zip(outer, inner):
        top.append((bm.verts.new(o), bm.verts.new(ii)))
    for i in range(n):
        (o0, i0), (o1, i1) = top[i], top[i + 1]
        bm.faces.new((i0, i1, o1, o0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = new_obj_from_bmesh(name, bm)
    mod = obj.modifiers.new("solid", "SOLIDIFY")
    mod.thickness = thick
    mod.offset = 0
    return obj


def build_trucker():
    navy, white, chrome = M["navy"], M["white"], M["chrome"]
    parts = []
    # six-panel crown: a dome, front panels in white foam, back in mesh
    crown = add_uv("crown", (0, 0.02, 0.0), (0.36, 0.34, 0.33), navy, 36, 18)
    chop(crown, (0, 0, 0.0), (0, 0, 1))
    activate(crown)
    mod = crown.modifiers.new("shell", "SOLIDIFY")
    mod.thickness = 0.018
    apply_all(crown)
    parts.append(crown)
    front = add_uv("front_panel", (0, 0.015, 0.0), (0.37, 0.35, 0.335), white, 36, 18)
    chop(front, (0, 0, 0.0), (0, 0, 1))
    chop(front, (0, -0.06, 0), (0, -1, 0.35))
    parts.append(front)
    # seams + top button
    for i in range(3):
        a = math.pi * i / 3 + math.pi / 6
        pts = []
        for k in range(9):
            t = k / 8 * (math.pi / 2)
            r = math.cos(t)
            pts.append(Vector((math.cos(a) * 0.372 * r, 0.02 + math.sin(a) * 0.352 * r, 0.34 * math.sin(t))))
        parts.append(curve_tube(f"seam_{i}", pts, 0.004, chrome, res=4, profile_res=1))
    parts.append(add_uv("button", (0, 0.02, 0.335), (0.04, 0.04, 0.022), chrome, 14, 8))
    # brim
    brim = brim_mesh("brim", 0.66, 0.4, 0.025, 0.06)
    brim.location = (0, -0.2, 0.02)
    brim.rotation_euler = (math.radians(-8), 0, 0)
    finish(brim, navy, auto=50)
    parts.append(brim)
    # chrome piping along the brim front edge
    edge = []
    for i in range(25):
        a = math.pi * i / 24
        x = -math.cos(a) * 0.33
        fy = math.sin(a) * 0.4
        dn = -0.06 * (x / 0.33) ** 2
        p = Vector((x, -fy, dn))
        p = Matrix.Rotation(math.radians(-8), 3, "X") @ p
        edge.append(p + Vector((0, -0.2, 0.02)))
    parts.append(curve_tube("brim_edge", edge, 0.013, chrome, res=4, profile_res=2))
    # chrome badge on the front panel
    badge = add_cyl("badge", P(0, 0.17, 0.31), (math.pi / 2 - 0.45, 0, 0), 0.085, 0.02, chrome, verts=6, bevel=0.006)
    parts.append(badge)
    parts += prong_set("badge_gem", P(0, 0.175, 0.326), 0.03, chrome, facing=Vector((0, -1, 0.5)))
    # snapback strap
    parts.append(add_cube("snap", P(0, 0.05, -0.33), (0.18, 0.02, 0.05), M["black"], bevel=0.008))
    return join_named("chrome-trucker", parts)


def lens_shape(name, w, h, round_k, thick, tilt):
    """Rounded-rectangle lens, slightly wrapped."""
    bm = bmesh.new()
    pts = []
    n = 40
    for i in range(n):
        a = math.tau * i / n
        c, s = math.cos(a), math.sin(a)
        x = math.copysign(abs(c) ** round_k, c) * w / 2
        z = math.copysign(abs(s) ** round_k, s) * h / 2
        # flatter top, slight cat-eye lift at the outer corner
        if z > 0:
            z *= 0.9
        pts.append(bm.verts.new((x, 0.0, z)))
    face = bm.faces.new(pts)
    obj = new_obj_from_bmesh(name, bm)
    mod = obj.modifiers.new("solid", "SOLIDIFY")
    mod.thickness = thick
    mod.offset = 0
    return obj


def build_shades():
    chrome, lens_m = M["chrome"], M["lens"]
    parts = []
    for side in (-1, 1):
        lens = lens_shape(f"lens_{side}", 0.27, 0.19, 0.55, 0.012, 0)
        lens.location = P(side * 0.165, 0.0, 0.02)
        lens.rotation_euler = (0.06, 0, -side * 0.12)
        finish(lens, lens_m, bevel=0.003, auto=60)
        parts.append(lens)
        # rimless: drilled mounts + a short chrome brow bar, three stones on the outer corner
        parts.append(add_cube(f"brow_{side}", P(side * 0.165, 0.098, 0.03), (0.22, 0.018, 0.016), chrome, bevel=0.006, rot=(0, -side * 0.06, -side * 0.12)))
        parts.append(add_cube(f"hinge_{side}", P(side * 0.31, 0.06, -0.01), (0.03, 0.04, 0.035), chrome, bevel=0.008))
        for k in range(3):
            parts.append(brilliant(f"stone_{side}_{k}", P(side * (0.255 - k * 0.025), 0.085 - k * 0.012, 0.045), 0.011, M["ice"]))
        # temple arm, gently curved back over the ear
        arm = [P(side * 0.32, 0.06, -0.01), P(side * 0.335, 0.06, -0.15), P(side * 0.335, 0.05, -0.3), P(side * 0.325, 0.0, -0.4)]
        parts.append(curve_tube(f"arm_{side}", arm, 0.011, chrome, res=6, profile_res=2, scale_xy=(1, 1)))
        # nose pad
        parts.append(add_uv(f"pad_{side}", P(side * 0.045, -0.035, -0.02), (0.016, 0.01, 0.024), M["white"], 10, 6))
    bridge = [P(-0.06, 0.06, 0.03), P(0, 0.085, 0.04), P(0.06, 0.06, 0.03)]
    parts.append(curve_tube("bridge", bridge, 0.012, chrome, res=6, profile_res=2))
    return join_named("ice-rimless", parts)


def build_grillz():
    g = M["gold"]
    parts = []
    n = 8
    widths = (0.05, 0.055, 0.06, 0.07, 0.07, 0.06, 0.055, 0.05)
    xs = []
    acc = -sum(widths) / 2
    for w in widths:
        xs.append(acc + w / 2)
        acc += w + 0.004
    for i, (x, w) in enumerate(zip(xs, widths)):
        t = x / 0.28
        front = 0.06 * (1 - t * t)
        yaw = math.atan(-2 * 0.06 * t / 0.28)
        canine = i in (1, 6)
        h = 0.11 if i in (3, 4) else (0.105 if canine else 0.095)
        tooth = add_cube(f"tooth_{i}", P(x, -h / 2 + 0.01, front), (w, 0.035, h), g, rot=(0, 0, yaw), bevel=0.014, segs=3)
        if canine:
            tip = add_cyl(f"fang_{i}", P(x, -h + 0.0, front), (math.pi, 0, 0), w * 0.45, 0.05, g, verts=12, r2=0.004)
            parts.append(tip)
        parts.append(tooth)
        # pave row
        for k, dz in enumerate((-0.022, -0.052, -0.082)):
            if dz < -h + 0.01:
                continue
            parts.append(brilliant(f"ice_{i}_{k}", P(x, dz + 0.01, front + 0.02), 0.012, M["ice"], facing=Vector((math.sin(yaw), -math.cos(yaw), 0))))
    return join_named("vvs-grillz", parts)


def build_watch():
    g, ice = M["gold"], M["ice"]
    parts = []
    c = P(0, 0, 0)
    parts.append(add_cyl("case", c, (math.pi / 2, 0, 0), 0.15, 0.06, g, verts=48, bevel=0.012))
    parts.append(add_torus("bezel", c + Vector((0, -0.035, 0)), (math.pi / 2, 0, 0), 0.138, 0.018, g, 48, 8))
    parts.append(add_cyl("dial", c + Vector((0, -0.032, 0)), (math.pi / 2, 0, 0), 0.118, 0.006, M["dial"], verts=40))
    # iced bezel (24 stones) and diamond hour markers
    for i in range(24):
        a = math.tau * i / 24
        parts += prong_set(f"bz{i}", c + Vector((math.cos(a) * 0.138, -0.05, math.sin(a) * 0.138)), 0.012, g)
    for i in range(12):
        a = math.tau * i / 12
        size = 0.012 if i % 3 else 0.016
        parts.append(brilliant(f"mk{i}", c + Vector((math.cos(a) * 0.092, -0.038, math.sin(a) * 0.092)), size, ice))
    # hands + crown + lugs
    parts.append(add_cube("hand_h", c + Vector((0.02, -0.042, 0.03)), (0.012, 0.004, 0.07), g, rot=(0, math.radians(-35), 0)))
    parts.append(add_cube("hand_m", c + Vector((-0.03, -0.044, 0.035)), (0.008, 0.004, 0.095), g, rot=(0, math.radians(40), 0)))
    parts.append(add_cyl("pin", c + Vector((0, -0.046, 0)), (math.pi / 2, 0, 0), 0.01, 0.01, g, verts=12))
    parts.append(add_cyl("crown_knob", c + Vector((0.165, 0, 0)), (0, math.pi / 2, 0), 0.022, 0.03, g, verts=16, bevel=0.004))
    for sx in (-1, 1):
        for sz in (-1, 1):
            parts.append(add_cube(f"lug_{sx}_{sz}", c + Vector((sx * 0.07, 0.0, sz * 0.15)), (0.04, 0.05, 0.06), g, bevel=0.01))
    # jubilee bracelet: rows of three links, curving back behind the wrist
    for side in (-1, 1):
        for r in range(8):
            t = r / 7
            z = side * (0.19 + r * 0.05)
            back = (t ** 1.6) * 0.22
            tilt = side * t * 0.9
            for k, (x, w) in enumerate(((-0.055, 0.04), (0.0, 0.05), (0.055, 0.04))):
                mat = M["gold_dark"] if k != 1 else g
                parts.append(add_cube(f"link_{side}_{r}_{k}", c + Vector((x, back, z)), (w, 0.03, 0.043), mat, rot=(tilt, 0, 0), bevel=0.01, segs=1))
    return join_named("bussdown-watch", parts)


def build_puffer():
    nylon, chrome, black = M["nylon"], M["chrome"], M["black"]
    parts = []
    # Torso: boxy-oval rings from hem to shoulders, quilted with 7 baffles,
    # rounded over the shoulders into the neck.
    rings = []
    z0, z1 = -0.44, 0.36
    steps = 48
    for i in range(steps + 1):
        t = i / steps
        z = z0 + (z1 - z0) * t
        w = 0.37 + 0.05 * math.sin(math.pi * min(t * 1.15, 1.0))
        d = 0.22 + 0.02 * math.sin(math.pi * t)
        q = baffle(t, 7, 0.09) if 0.03 < t < 0.97 else 0.97
        rings.append((P(0, z, 0.0), Vector((1, 0, 0)), Vector((0, -1, 0)), w * q, d * q, 0.8))
    # shoulder dome
    for i in range(1, 9):
        t = i / 8
        z = z1 + 0.11 * math.sin(t * math.pi / 2)
        sh = math.cos(t * math.pi / 2)
        w = 0.15 + (0.41 - 0.15) * sh
        d = 0.12 + (0.23 - 0.12) * sh
        rings.append((P(0, z, 0.0), Vector((1, 0, 0)), Vector((0, -1, 0)), w, d, 0.8 + 0.2 * t))
    torso = loft("torso", rings, n=30, cap_start=True, cap_end=True)
    parts.append(finish(torso, nylon, auto=70))

    # Sleeves: slight A-pose, quilted, tapering to a ribbed cuff.
    for side in (-1, 1):
        ang = math.radians(50)
        d = Vector((side * math.cos(ang), 0, -math.sin(ang)))
        root = P(side * 0.3, 0.36, 0.0)
        xa, ya = frame_for(d, Vector((0, -1, 0)))
        srings = []
        L = 0.62
        n = 28
        for i in range(n + 1):
            t = i / n
            r = 0.15 - 0.045 * t
            q = baffle(t, 5, 0.12) if 0.1 < t < 0.98 else 1.0
            srings.append((root + d * (L * t), xa, ya, r * q, r * q * 0.92, 1.0))
        sleeve = loft(f"sleeve_{side}", srings, n=14, cap_start=True, cap_end=True)
        parts.append(finish(sleeve, nylon, auto=70))
        cuff_c = root + d * (L + 0.03)
        cuff = loft(f"cuff_{side}", [(cuff_c - d * 0.035, xa, ya, 0.1, 0.095, 1.0), (cuff_c + d * 0.035, xa, ya, 0.095, 0.09, 1.0)], n=18)
        parts.append(finish(cuff, black, bevel=0.008, auto=60))

    # Ribbed hem band.
    hem = loft("hem", [(P(0, -0.49, 0), Vector((1, 0, 0)), Vector((0, -1, 0)), 0.355, 0.21, 0.8),
                       (P(0, -0.43, 0), Vector((1, 0, 0)), Vector((0, -1, 0)), 0.37, 0.22, 0.8)], n=36)
    parts.append(finish(hem, black, bevel=0.01, auto=60))

    # Stand-up puffed collar and a hood bunched behind the neck.
    collar_rings = []
    for i in range(9):
        t = i / 8
        z = 0.42 + 0.12 * t
        r = 1.0 + 0.12 * math.sin(math.pi * t)
        collar_rings.append((P(0, z, 0.0), Vector((1, 0, 0)), Vector((0, -1, 0)), 0.17 * r, 0.14 * r, 1.0))
    parts.append(finish(loft("collar", collar_rings, n=24), nylon, auto=70))
    hood = add_uv("hood", P(0, 0.47, -0.15), (0.27, 0.13, 0.11), nylon, 24, 12)
    parts.append(hood)

    # Chrome zip down the centre front, zip pull, small chest plate.
    zip_pts = []
    for i in range(13):
        t = i / 12
        z = -0.48 + (0.53 + 0.48) * t
        # follow the quilted surface depth
        if z < 0.36:
            tt = (z - z0) / (z1 - z0)
            dd = (0.22 + 0.02 * math.sin(math.pi * tt)) * (1.0 + 0.09 * 0.65)
        else:
            dd = 0.16
        zip_pts.append(P(0, z, dd + 0.01))
    parts.append(curve_tube("zip", zip_pts, 0.011, chrome, res=3, profile_res=1))
    parts.append(add_cube("zip_pull", P(0.0, 0.3, 0.27), (0.03, 0.012, 0.08), chrome, bevel=0.006))
    parts.append(add_cube("logo", P(-0.2, 0.2, 0.245), (0.09, 0.012, 0.045), chrome, rot=(0, 0, 0.2), bevel=0.005))
    return join_named("black-puffer-jacket", parts)


def boot(side, x):
    patent, chrome, rubber = M["patent"], M["chrome"], M["rubber"]
    parts = []
    # Upper: one lofted surface from the shaft top, round the ankle, out to the toe.
    path = [
        # (x, up, front), direction of travel, width, height, boxiness
        ((0.0, 0.38, -0.03), (0, -1, 0), 0.116, 0.126, 1.0),
        ((0.0, 0.3, -0.03), (0, -1, 0), 0.108, 0.116, 1.0),
        ((0.0, 0.2, -0.02), (0, -1, 0.1), 0.102, 0.118, 1.0),
        ((0.0, 0.12, 0.02), (0, -0.7, 0.7), 0.106, 0.14, 0.95),
        ((0.0, 0.085, 0.11), (0, -0.15, 1), 0.11, 0.085, 0.9),
        ((0.0, 0.07, 0.2), (0, -0.1, 1), 0.112, 0.07, 0.85),
        ((0.0, 0.06, 0.28), (0, -0.1, 1), 0.1, 0.06, 0.85),
        ((0.0, 0.052, 0.34), (0, -0.15, 1), 0.075, 0.048, 0.9),
        ((0.0, 0.048, 0.365), (0, -0.25, 1), 0.045, 0.034, 1.0),
        ((0.0, 0.046, 0.381), (0, -0.4, 1), 0.016, 0.014, 1.0),
    ]
    rings = []
    for (px, pu, pf), (dx, du, df), w, h, k in path:
        c = P(x + px, pu, pf)
        d = P(dx, du, df)
        xa = Vector((1, 0, 0))
        ya = d.normalized().cross(xa).normalized()
        if ya.z < 0 and abs(d.z) < 0.5:
            ya = -ya
        rings.append((c, xa, ya, w, h, k))
    upper = loft(f"upper_{side}", rings, n=28, cap_start=True, cap_end=True)
    chop(upper, P(0, 0.025, 0), (0, 0, 1))
    parts.append(finish(upper, patent, auto=60))

    # Chrome toe cap: the last rings, slightly inflated, cut behind the ball of the foot.
    cap_rings = [(c, xa, ya, w * 1.05 + 0.004, h * 1.06 + 0.004, k) for c, xa, ya, w, h, k in rings[6:]]
    toe = loft(f"toe_{side}", cap_rings, n=28, cap_start=False, cap_end=True)
    chop(toe, P(0, 0.025, 0), (0, 0, 1))
    chop(toe, P(0, 0, 0.235), (0, -1, 0))
    parts.append(finish(toe, chrome, auto=60))

    # Sole: footprint outline, extruded and beveled; chunky stage heel under the back.
    bm = bmesh.new()
    outline = []
    n = 32
    for i in range(n):
        a = math.tau * i / n
        f = math.sin(a)
        front = 0.135 + 0.255 * f
        half = 0.092 + 0.03 * max(f, 0) - 0.01 * max(-f, 0)
        outline.append(bm.verts.new(P(x + math.cos(a) * half, 0.0, front)))
    face = bm.faces.new(outline)
    ext = bmesh.ops.extrude_face_region(bm, geom=[face])
    for v in [e for e in ext["geom"] if isinstance(e, bmesh.types.BMVert)]:
        v.co.z += 0.032
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    sole = new_obj_from_bmesh(f"sole_{side}", bm)
    sole.location = (0, 0, -0.005)
    parts.append(finish(sole, rubber, bevel=0.01, bevel_segs=2, auto=50))
    parts.append(add_cube(f"heel_{side}", P(x, -0.045, -0.06), (0.17, 0.15, 0.075), rubber, bevel=0.012))
    parts.append(add_cube(f"heel_plate_{side}", P(x, -0.087, -0.06), (0.175, 0.155, 0.012), chrome, bevel=0.004))

    # Rolled chrome top edge, ankle strap with a square buckle, side zip.
    parts.append(add_torus(f"cuff_{side}", P(x, 0.38, -0.03), (0, 0, 0), 0.12, 0.012, chrome, 28, 6, scale=(1.0, 1.08, 1.0)))
    out = 1 if x > 0 else -1
    strap_pts = [P(x + math.cos(a) * 0.112, 0.17 + 0.03 * math.sin(a), -0.02 + math.sin(a) * 0.125) for a in [math.tau * k / 16 for k in range(16)]]
    parts.append(curve_tube(f"strap_{side}", strap_pts, 0.014, patent, closed=True, res=2, profile_res=1, scale_xy=(1, 1)))
    parts.append(add_cube(f"buckle_{side}", P(x + out * 0.118, 0.17, -0.02), (0.016, 0.05, 0.045), chrome, bevel=0.006))
    parts.append(add_cube(f"zip_{side}", P(x + out * 0.106, 0.28, -0.03), (0.008, 0.016, 0.16), chrome))
    return parts


def build_boots():
    parts = boot("l", -0.2) + boot("r", 0.2)
    return join_named("silver-toe-stage-boots", parts)


# ---------------------------------------------------------------------------
# Export + preview


def export_glb(path: str) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    kwargs = dict(
        filepath=path,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_texcoords=False,
        export_attributes=False,
    )
    try:
        bpy.ops.export_scene.gltf(**kwargs)
    except TypeError:
        bpy.ops.export_scene.gltf(filepath=path, export_format="GLB")


def quantize_glb(path: str) -> None:
    """Shrink the GLB with KHR_mesh_quantization, which Three.js GLTFLoader reads
    natively (no decoder to ship). Positions become 16-bit, normals 8-bit, about half
    the vertex data. Each mesh is scaled about its own origin (no offset), and that
    scale moves onto the node, so a child like "spin" still turns about its centre."""
    import json
    import struct

    data = open(path, "rb").read()
    jlen = struct.unpack_from("<I", data, 12)[0]
    gl = json.loads(data[20 : 20 + jlen])
    bin_off = 20 + jlen + 8
    blob = data[bin_off:]
    acc, views = gl["accessors"], gl["bufferViews"]

    def read_floats(ai):
        a = acc[ai]
        v = views[a["bufferView"]]
        start = v.get("byteOffset", 0) + a.get("byteOffset", 0)
        n = a["count"] * 3
        stride = v.get("byteStride", 12)
        if stride == 12:
            return list(struct.unpack_from(f"<{n}f", blob, start))
        out = []
        for i in range(a["count"]):
            out += struct.unpack_from("<3f", blob, start + i * stride)
        return out

    new_blob = bytearray()
    new_views = []

    def add_view(raw, stride=None, target=None):
        while len(new_blob) % 4:
            new_blob.append(0)
        view = {"buffer": 0, "byteOffset": len(new_blob), "byteLength": len(raw)}
        if stride:
            view["byteStride"] = stride
        if target:
            view["target"] = target
        new_blob.extend(raw)
        new_views.append(view)
        return len(new_views) - 1

    new_acc = []
    node_scale = {}
    for mi, mesh in enumerate(gl["meshes"]):
        pos_all = []
        for prim in mesh["primitives"]:
            pos_all += read_floats(prim["attributes"]["POSITION"])
        s = max(max(abs(x) for x in pos_all), 1e-6)
        for ni, node in enumerate(gl["nodes"]):
            if node.get("mesh") == mi:
                node_scale[ni] = s
        for prim in mesh["primitives"]:
            attrs = {}
            for key, ai in prim["attributes"].items():
                a = acc[ai]
                vals = read_floats(ai) if key in ("POSITION", "NORMAL") else None
                if key == "POSITION":
                    q = [max(-32767, min(32767, round(x / s * 32767))) for x in vals]
                    raw = bytearray()
                    for i in range(0, len(q), 3):
                        raw += struct.pack("<3hxx", *q[i : i + 3])
                    bv = add_view(bytes(raw), 8, 34962)
                    mins = [min(q[k::3]) for k in range(3)]
                    maxs = [max(q[k::3]) for k in range(3)]
                    new_acc.append({"bufferView": bv, "componentType": 5122, "normalized": True, "count": a["count"], "type": "VEC3", "min": mins, "max": maxs})
                elif key == "NORMAL":
                    raw = bytearray()
                    for i in range(0, len(vals), 3):
                        x, y, z = vals[i : i + 3]
                        raw += struct.pack("<3bx", *[max(-127, min(127, round(c * 127))) for c in (x, y, z)])
                    bv = add_view(bytes(raw), 4, 34962)
                    new_acc.append({"bufferView": bv, "componentType": 5120, "normalized": True, "count": a["count"], "type": "VEC3"})
                else:
                    raise RuntimeError(f"unexpected attribute {key}")
                attrs[key] = len(new_acc) - 1
            prim["attributes"] = attrs
            if "indices" in prim:
                a = acc[prim["indices"]]
                v = views[a["bufferView"]]
                start = v.get("byteOffset", 0) + a.get("byteOffset", 0)
                size = {5121: 1, 5123: 2, 5125: 4}[a["componentType"]] * a["count"]
                bv = add_view(blob[start : start + size], None, 34963)
                na = {k: val for k, val in a.items() if k not in ("bufferView", "byteOffset")}
                na["bufferView"] = bv
                new_acc.append(na)
                prim["indices"] = len(new_acc) - 1

    # Move each mesh's scale onto its node; undo it for that node's children.
    for ni, s in node_scale.items():
        node = gl["nodes"][ni]
        node["scale"] = [c * s for c in node.get("scale", [1, 1, 1])]
        for ci in node.get("children", []):
            child = gl["nodes"][ci]
            child["translation"] = [c / s for c in child.get("translation", [0, 0, 0])]
            child["scale"] = [c / s for c in child.get("scale", [1, 1, 1])]

    gl["accessors"], gl["bufferViews"] = new_acc, new_views
    while len(new_blob) % 4:
        new_blob.append(0)
    gl["buffers"] = [{"byteLength": len(new_blob)}]
    for key in ("extensionsUsed", "extensionsRequired"):
        used = set(gl.get(key, []))
        used.add("KHR_mesh_quantization")
        gl[key] = sorted(used)
    js = json.dumps(gl, separators=(",", ":")).encode()
    js += b" " * ((4 - len(js) % 4) % 4)
    total = 12 + 8 + len(js) + 8 + len(new_blob)
    out = struct.pack("<4sII", b"glTF", 2, total)
    out += struct.pack("<I4s", len(js), b"JSON") + js
    out += struct.pack("<I4s", len(new_blob), b"BIN\x00") + bytes(new_blob)
    open(path, "wb").write(out)


def render_contact(path: str, roots, cols=2, cell=1.3) -> None:
    """Grid of pieces, each scaled to fit its cell, turned three-quarter so depth reads."""
    rows = math.ceil(len(roots) / cols)
    for i, obj in enumerate(roots):
        obj.location = (0, 0, 0)
        obj.scale = (1, 1, 1)
        obj.rotation_euler = (math.radians(16), 0, math.radians(-26))
        bpy.context.view_layer.update()
        pts = []
        for o in [obj] + list(obj.children_recursive):
            for v in o.data.vertices:
                pts.append(o.matrix_world @ v.co)
        lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
        hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
        s = 0.86 / max(hi.x - lo.x, hi.z - lo.z, 0.01)
        ctr = (lo + hi) / 2
        r, c = divmod(i, cols)
        target = Vector(((c - (cols - 1) / 2) * cell, 0.0, ((rows - 1) / 2 - r) * cell))
        obj.scale = (s, s, s)
        obj.location = target - ctr * s
    bpy.context.view_layer.update()

    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 48
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 360 * cols
    scene.render.resolution_y = 360 * rows
    scene.view_settings.view_transform = "AgX"
    world = bpy.data.worlds.new("studio")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        set_input(bg.inputs, ("Color",), (0.05, 0.055, 0.07, 1))
        set_input(bg.inputs, ("Strength",), 0.7)

    cam_data = bpy.data.cameras.new("cam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = max(cols, rows) * cell
    cam = bpy.data.objects.new("cam", cam_data)
    scene.collection.objects.link(cam)
    cam.location = (0.0, -12.0, 0.0)
    cam.rotation_euler = (math.pi / 2, 0, 0)
    scene.camera = cam

    def area(name, energy, size, loc, color=(1, 1, 1)):
        l = bpy.data.lights.new(name, "AREA")
        l.energy = energy
        l.size = size
        l.color = color
        o = bpy.data.objects.new(name, l)
        scene.collection.objects.link(o)
        o.location = loc
        o.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()

    area("key", 2600, 5, (3.0, -6.0, 4.0), (1.0, 0.96, 0.9))
    area("fill", 900, 8, (-5.0, -5.0, 0.5), (0.85, 0.9, 1.0))
    area("rim", 1800, 4, (-1.5, 4.0, 3.5), (0.6, 0.8, 1.0))
    area("top", 700, 6, (0.0, -1.0, 6.0))

    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print("RENDERED", path)


def count_tris(roots):
    total = {}
    for obj in roots:
        n = 0
        for o in [obj] + list(obj.children):
            o.data.calc_loop_triangles()
            n += len(o.data.loop_triangles)
        total[obj.name] = n
    return total


def main() -> None:
    reset_scene()
    boot_materials()
    roots = [
        build_cuban_stack(),
        build_iced_cross(),
        build_dollar_spinner(),
        build_crown(),
        build_trucker(),
        build_shades(),
        build_grillz(),
        build_watch(),
        build_puffer(),
        build_boots(),
    ]
    # Pieces sit at the origin; the stage re-centers by bounding box anyway.
    path = out_path()
    export_glb(path)
    quantize_glb(path)
    tris = count_tris(roots)
    print("EXPORTED", path, os.path.getsize(path), "bytes")
    print("TRIS", tris, "total", sum(tris.values()))
    render_contact(preview_path(), roots)


if __name__ == "__main__":
    main()

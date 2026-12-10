"""Build hero wardrobe meshes for the dress-up stage and export one GLB.

Blender is Z-up. glTF export (Y-up) turns that into Three.js Y-up.
Front of each piece faces Blender -Y, which becomes glTF +Z (toward the stage camera).

Run:
  blender -b -P scripts/blender/build_wardrobe_pieces.py -- public/assets/dressup-3d/pieces.glb
"""

import math
import os
import sys

import bpy


def out_path() -> str:
    if "--" in sys.argv:
        args = sys.argv[sys.argv.index("--") + 1 :]
        if args:
            return os.path.abspath(args[0])
    return os.path.abspath("public/assets/dressup-3d/pieces.glb")


def preview_path(glb: str) -> str:
    return "/tmp/wardrobe-pieces-preview.png"


def reset_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)


def set_input(sock_list, names, value) -> None:
    for name in names:
        sock = sock_list.get(name)
        if sock is not None:
            sock.default_value = value
            return


def make_material(name, color, metallic, roughness, emission=0.0, transmission=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if bsdf is None:
        return mat
    set_input(bsdf.inputs, ("Base Color",), (*color, 1.0))
    set_input(bsdf.inputs, ("Metallic",), metallic)
    set_input(bsdf.inputs, ("Roughness",), roughness)
    if emission > 0:
        set_input(bsdf.inputs, ("Emission Color", "Emission"), (*color, 1.0))
        set_input(bsdf.inputs, ("Emission Strength",), emission)
    if transmission > 0:
        set_input(bsdf.inputs, ("Transmission Weight", "Transmission"), transmission)
        set_input(bsdf.inputs, ("IOR",), 1.45)
    return mat


GOLD = CHROME = ICE = BLACK = NAVY = LEATHER = WHITE = ROSE = LENS = None


def boot_materials() -> None:
    global GOLD, CHROME, ICE, BLACK, NAVY, LEATHER, WHITE, ROSE, LENS
    GOLD = make_material("gold", (1.0, 0.72, 0.22), 1.0, 0.16)
    CHROME = make_material("chrome", (0.82, 0.86, 0.9), 1.0, 0.06)
    ICE = make_material("ice", (0.86, 0.94, 1.0), 0.04, 0.05, emission=0.45, transmission=0.45)
    BLACK = make_material("black", (0.02, 0.02, 0.025), 0.12, 0.48)
    NAVY = make_material("navy", (0.04, 0.07, 0.14), 0.15, 0.42)
    LEATHER = make_material("leather", (0.08, 0.05, 0.04), 0.0, 0.58)
    WHITE = make_material("white", (0.94, 0.94, 0.96), 0.0, 0.32)
    ROSE = make_material("rose", (0.72, 0.08, 0.16), 0.1, 0.4)
    LENS = make_material("lens", (0.04, 0.06, 0.08), 0.25, 0.04, emission=0.0, transmission=0.62)


def P(x, up, front=0.0):
    """x right, up, front (toward the camera)."""
    return (x, -front, up)


def finish(obj, mat):
    if mat is not None and obj.type == "MESH":
        if obj.data.materials:
            obj.data.materials[0] = mat
        else:
            obj.data.materials.append(mat)
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.shade_smooth()
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return obj


def add_torus(name, loc, rot, major, minor, mat, major_seg=14, minor_seg=6, scale=(1.0, 1.0, 1.0)):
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


def add_cube(name, loc, scale, mat, rot=(0.0, 0.0, 0.0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    return finish(obj, mat)


def add_cyl(name, loc, rot, radius, depth, mat, verts=20):
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot
    )
    obj = bpy.context.active_object
    obj.name = name
    return finish(obj, mat)


def add_uv(name, loc, scale, mat, segments=16, ring=10):
    bpy.ops.mesh.primitive_uv_sphere_add(
        segments=segments, ring_count=ring, radius=1, location=loc
    )
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    return finish(obj, mat)


def add_ico(name, loc, scale, mat):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=1, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    return finish(obj, mat)


def add_cone(name, loc, r1, depth, mat):
    bpy.ops.mesh.primitive_cone_add(
        vertices=8, radius1=r1, radius2=0.01, depth=depth, location=loc
    )
    obj = bpy.context.active_object
    obj.name = name
    return finish(obj, mat)


def chop_below(obj, z_cut: float) -> None:
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.bisect(
        plane_co=(0.0, 0.0, z_cut),
        plane_no=(0.0, 0.0, 1.0),
        clear_inner=True,
        use_fill=True,
    )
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
    return root


def chain_links(prefix, n, span, drop, z0, front, major, minor, mat, twist=True):
    links = []
    for i in range(n):
        t = i / (n - 1)
        x = -span / 2 + span * t
        z = z0 - math.sin(t * math.pi) * drop
        slope = -math.cos(t * math.pi) * drop * math.pi / max(span, 0.001)
        tangent = math.atan2(slope, 1.0)
        # Face the camera (hole along Y). A small alternating roll reads as curb links
        # instead of edge-on beads. Local scale is wide, tall, and thin.
        cuban = 0.5 if (twist and i % 2) else -0.12
        rot = (math.pi / 2.0 + cuban, -tangent * 0.2, 0.0)
        links.append(
            add_torus(
                f"{prefix}_{i}",
                P(x, z, front),
                rot,
                major,
                minor,
                mat,
                scale=(1.28, 0.78, 0.38),
            )
        )
    return links


def build_cuban_stack():
    links = chain_links("cuban_a", 18, 0.96, 0.36, 0.22, 0.0, 0.05, 0.016, GOLD)
    links += chain_links("cuban_b", 15, 0.8, 0.5, 0.18, 0.03, 0.042, 0.013, GOLD)
    plate = add_cube("plate", P(0, -0.32, 0.05), (0.16, 0.035, 0.2), GOLD)
    gem = add_ico("plate_gem", P(0, -0.32, 0.08), (0.05, 0.03, 0.05), ICE)
    return join_named("cuban-stack", links + [plate, gem])


def build_iced_cross():
    links = chain_links("cross_chain", 13, 0.72, 0.2, 0.34, 0.0, 0.032, 0.01, GOLD, twist=False)
    vert = add_cube("cross_v", P(0, 0.02, 0.03), (0.07, 0.04, 0.42), GOLD)
    horiz = add_cube("cross_h", P(0, 0.1, 0.045), (0.3, 0.04, 0.07), GOLD)
    gems = []
    for i, (x, z) in enumerate(
        [(0, 0.18), (0, 0.08), (0, -0.04), (-0.09, 0.1), (0.09, 0.1), (0, -0.14)]
    ):
        gems.append(add_ico(f"cross_gem_{i}", P(x, z, 0.07), (0.03, 0.02, 0.03), ICE))
    return join_named("iced-cross", links + [vert, horiz] + gems)


def build_dollar_spinner():
    links = chain_links("spin_chain", 13, 0.8, 0.18, 0.28, 0.0, 0.036, 0.011, GOLD)
    chain = join_named("dollar-spinner", links)
    disc = add_cyl("disc", P(0, -0.02, 0.06), (math.pi / 2, 0, 0), 0.15, 0.03, GOLD, verts=32)
    bar = add_cube("bar", P(0, -0.02, 0.08), (0.025, 0.02, 0.18), CHROME)
    top = add_torus(
        "s_top", P(0.015, 0.05, 0.085), (math.pi / 2, 0, 0), 0.05, 0.012, CHROME, 12, 6
    )
    bot = add_torus(
        "s_bot", P(-0.015, -0.09, 0.085), (math.pi / 2, 0, 0), 0.05, 0.012, CHROME, 12, 6
    )
    face = join_named("spin", [disc, bar, top, bot])
    face.parent = chain
    return chain


def build_crown():
    parts = [
        add_torus("band", P(0, 0, 0.08), (0, 0, 0), 0.34, 0.045, GOLD, 28, 8),
        add_cyl("velvet", P(0, 0, 0.1), (0, 0, 0), 0.28, 0.1, ROSE, 24),
    ]
    for i in range(6):
        ang = i * math.tau / 6.0
        x = math.cos(ang) * 0.28
        front = math.sin(ang) * 0.28
        parts.append(add_cone(f"spire_{i}", P(x, 0.28, front), 0.055, 0.28, GOLD))
        parts.append(add_ico(f"gem_{i}", P(x, 0.44, front), (0.04, 0.04, 0.035), ICE))
    return join_named("iced-crown", parts)


def build_trucker():
    crown = add_uv("crown", P(0, 0.2, 0), (0.36, 0.34, 0.22), NAVY, 24, 14)
    chop_below(crown, 0.1)
    panel = add_cube("panel", P(0, 0.18, 0.2), (0.34, 0.05, 0.24), WHITE)
    brim = add_cube("brim", P(0, 0.1, 0.3), (0.5, 0.34, 0.045), NAVY)
    edge = add_cube("brim_edge", P(0, 0.105, 0.46), (0.52, 0.03, 0.028), CHROME)
    button = add_uv("button", P(0, 0.42, 0), (0.045, 0.045, 0.03), CHROME, 10, 6)
    logo = add_ico("logo", P(0, 0.2, 0.24), (0.06, 0.03, 0.06), GOLD)
    return join_named("chrome-trucker", [crown, panel, brim, edge, button, logo])


def build_shades():
    parts = []
    for side in (-1, 1):
        parts.append(
            add_cyl(
                f"lens_{side}",
                P(side * 0.17, 0.0, 0.02),
                (math.pi / 2, 0, 0),
                0.105,
                0.008,
                LENS,
                28,
            )
        )
        parts.append(
            add_torus(
                f"rim_{side}",
                P(side * 0.17, 0.0, 0.02),
                (math.pi / 2, 0, 0),
                0.108,
                0.013,
                CHROME,
                24,
                8,
            )
        )
        parts.append(
            add_cube(
                f"arm_{side}",
                P(side * 0.32, 0.02, -0.16),
                (0.016, 0.32, 0.014),
                CHROME,
                rot=(0.12, side * 0.22, 0.0),
            )
        )
    parts.append(add_cube("bridge", P(0, 0.02, 0.03), (0.1, 0.014, 0.016), CHROME))
    return join_named("ice-rimless", parts)


def build_grillz():
    parts = []
    n = 8
    for i in range(n):
        t = i / (n - 1)
        x = -0.26 + t * 0.52
        z = 0.045 * math.sin(t * math.pi)
        parts.append(add_uv(f"tooth_{i}", P(x, 0.0, z), (0.036, 0.03, 0.062), GOLD, 12, 8))
        parts.append(add_ico(f"ice_{i}", P(x, 0.016, z + 0.012), (0.014, 0.01, 0.014), ICE))
    parts.append(add_cube("gum", P(0, 0.055, 0.02), (0.6, 0.028, 0.03), GOLD))
    return join_named("vvs-grillz", parts)


def build_watch():
    parts = [
        add_cyl("case", P(0, 0, 0), (math.pi / 2, 0, 0), 0.15, 0.05, GOLD, 28),
        add_torus("bezel", P(0, 0.03, 0), (math.pi / 2, 0, 0), 0.145, 0.02, ICE, 24, 6),
        add_cyl("face", P(0, 0.02, 0), (math.pi / 2, 0, 0), 0.11, 0.02, BLACK, 24),
        add_cube("strap_t", P(0, 0.28, 0), (0.11, 0.045, 0.26), LEATHER),
        add_cube("strap_b", P(0, -0.28, 0), (0.11, 0.045, 0.26), LEATHER),
        add_cube("hand", P(0.02, 0.045, 0.03), (0.015, 0.01, 0.08), CHROME),
    ]
    for i in range(8):
        ang = i * math.tau / 8.0
        parts.append(
            add_ico(
                f"mk_{i}",
                P(math.cos(ang) * 0.08, 0.04, math.sin(ang) * 0.08),
                (0.016, 0.01, 0.016),
                ICE,
            )
        )
    return join_named("bussdown-watch", parts)


def build_puffer():
    parts = [add_cube("body", P(0, 0, 0), (0.78, 0.32, 0.84), BLACK)]
    for i, z in enumerate((-0.26, -0.08, 0.1, 0.28)):
        parts.append(add_cube(f"baffle_{i}", P(0, z, 0.04), (0.82, 0.36, 0.06), NAVY))
    parts.append(add_cyl("sleeve_l", P(-0.55, 0.12, 0), (0, math.pi / 2, 0), 0.14, 0.42, BLACK, 16))
    parts.append(add_cyl("sleeve_r", P(0.55, 0.12, 0), (0, math.pi / 2, 0), 0.14, 0.42, BLACK, 16))
    hood = add_uv("hood", P(0, 0.52, -0.06), (0.3, 0.26, 0.22), BLACK, 16, 10)
    chop_below(hood, 0.0)
    parts.append(hood)
    parts.append(add_cube("zip", P(0, 0.02, 0.18), (0.035, 0.02, 0.74), CHROME))
    return join_named("black-puffer-jacket", parts)


def build_boots():
    parts = []
    for side, x in (("l", -0.28), ("r", 0.28)):
        parts.append(add_cyl(f"shaft_{side}", P(x, 0.24, 0), (0, 0, 0), 0.13, 0.38, LEATHER, 16))
        parts.append(add_cube(f"foot_{side}", P(x, 0.06, 0.16), (0.2, 0.34, 0.12), LEATHER))
        parts.append(add_uv(f"toe_{side}", P(x, 0.07, 0.32), (0.11, 0.12, 0.09), CHROME, 12, 8))
        parts.append(add_cube(f"sole_{side}", P(x, -0.02, 0.14), (0.22, 0.4, 0.045), BLACK))
    return join_named("silver-toe-stage-boots", parts)


def export_glb(path: str) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    try:
        bpy.ops.export_scene.gltf(
            filepath=path, export_format="GLB", export_yup=True, export_apply=True
        )
    except TypeError:
        bpy.ops.export_scene.gltf(filepath=path, export_format="GLB")


def render_contact(path: str, roots) -> None:
    from mathutils import Vector

    for i, obj in enumerate(roots):
        obj.location.x += (i - (len(roots) - 1) / 2) * 1.45
    scene = bpy.context.scene
    # EEVEE needs libEGL, which this machine does not have. Cycles CPU is reliable.
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 16
    scene.render.resolution_x = 1600
    scene.render.resolution_y = 700
    scene.render.film_transparent = False
    world = bpy.data.worlds.new("studio")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        set_input(bg.inputs, ("Color",), (0.07, 0.08, 0.1, 1))
        set_input(bg.inputs, ("Strength",), 0.6)

    target = Vector((0.0, 0.0, 0.4))
    cam_data = bpy.data.cameras.new("cam")
    cam_data.lens = 28
    cam = bpy.data.objects.new("cam", cam_data)
    bpy.context.scene.collection.objects.link(cam)
    cam.location = (0.0, -18.5, 2.8)
    direction = target - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Z").to_euler()
    scene.camera = cam

    key_l = bpy.data.lights.new("key", "AREA")
    key_l.energy = 4000
    key_l.size = 4
    key = bpy.data.objects.new("key", key_l)
    bpy.context.scene.collection.objects.link(key)
    key.location = (2.2, -4.0, 4.5)

    rim_l = bpy.data.lights.new("rim", "AREA")
    rim_l.energy = 1500
    rim_l.color = (0.65, 0.82, 1.0)
    rim = bpy.data.objects.new("rim", rim_l)
    bpy.context.scene.collection.objects.link(rim)
    rim.location = (-3.0, 2.0, 2.5)

    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print("RENDERED", path)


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
    path = out_path()
    export_glb(path)
    print("EXPORTED", path, [r.name for r in roots])
    render_contact(preview_path(path), roots)


if __name__ == "__main__":
    main()

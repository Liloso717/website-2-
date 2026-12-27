"""
Packs one area of the villa (showroom, studio, outside or museum) into a small file for the site.

    python3 scripts/house/pack_rooms.py exported.json [more.json ...] public/assets/villa/showroom.glb

The pieces were modelled in Blender (Higgsfield 3D Jutsu project "W Club Villa - All Rooms"), already in their place in
the house, with soft shading baked into every point. Each export is a JSON result holding `<area>|<colour>` meshes.

Colours are stored in the points, so everything with the same finish (metal, wood, gloss...) is one thing to draw.
Needs numpy, scipy, opencv and Pillow.
"""
import json
import sys

import numpy as np

sys.path.insert(0, __file__.rsplit('/', 1)[0])
from house_glb import PICTURES, Glb, padded, srgb, surface_uv, tidy, unpack

*SOURCES, OUT = sys.argv[1:]
STEP = 0.00025  # Positions are kept to a quarter of a millimetre
UV_SPAN = 20.0  # Metres covered by the 0..1 of the stored texture coordinates

# roughness, metal, surface detail, colour picture, how many metres one picture covers
FINISH = {
    'matte': (0.86, 0, None, None, 1),
    'satin': (0.48, 0, None, None, 1),
    'gloss': (0.16, 0, None, None, 1),
    'metal': (0.27, 0.78, None, None, 1),
    'cloth': (0.90, 0, 'weave', None, 0.07),
    'plush': (0.85, 0, 'plush', None, 0.10),
    'leather': (0.58, 0, 'hide', None, 0.14),
    'wood': (0.46, 0, None, 'wood', 0.55),
    'stone': (0.24, 0, None, 'stone', 0.60),
    'leaf': (0.55, 0, None, None, 1),
    # The site swaps these for its own: car paint, lights that come on at night, dark glass, lit lamps
    'paint': (0.26, 0.45, None, None, 1),
    'head': (0.15, 0, None, None, 1),
    'tail': (0.18, 0, None, None, 1),
    'tint': (0.08, 0.1, None, None, 1),
    'lamp': (0.4, 0, None, None, 1),
}
COLOURS = {
    'gold': (0xD8AE5E, 'metal'), 'chrome': (0xC9CDD2, 'metal'), 'black': (0x1D2127, 'satin'), 'dark': (0x202226, 'satin'),
    'rubber': (0x1C1E22, 'matte'), 'walnut': (0x7A5033, 'wood'), 'maple': (0xD9A565, 'wood'), 'bark': (0x7A5F4A, 'matte'),
    'spruce': (0x0E4144, 'satin'), 'marble': (0x2B2F37, 'stone'), 'stone': (0xE9E1D3, 'matte'), 'white': (0xF6F3EC, 'satin'),
    'cream': (0xEFE6D6, 'cloth'), 'teal': (0x17938E, 'satin'), 'aqua': (0x37C3C4, 'satin'), 'rust': (0xC25D42, 'satin'),
    'velvet': (0x1B212B, 'plush'), 'form': (0xDCD0BB, 'cloth'), 'leaf': (0x4B8A47, 'leaf'), 'leafdark': (0x326A3A, 'leaf'),
    'grass': (0x7C9850, 'leaf'), 'drygrass': (0xBDA56D, 'leaf'), 'hedge': (0x4A7C3F, 'leaf'), 'soil': (0x3A2D23, 'matte'),
    'pot': (0xE6E1D8, 'matte'), 'paper': (0xF2ECDF, 'matte'), 'red': (0xC62F35, 'satin'), 'yellow': (0xF6CB48, 'satin'),
    'champagne': (0x8E7350, 'paint'), 'copper': (0x55270F, 'paint'), 'cyan': (0x03606B, 'paint'),
    'curtain': (0xEADBBD, 'satin'), 'curtaindark': (0xCDB792, 'satin'), 'silver': (0xB9BEC4, 'metal'), 'copperrim': (0x74402A, 'metal'), 'tint': (0x10151C, 'tint'),
    'head': (0xF4F8FF, 'head'), 'tail': (0xB5171F, 'tail'), 'dough': (0xDC9A50, 'matte'), 'doughlight': (0xF2CF93, 'matte'),
    'icing': (0xF686AD, 'gloss'), 'sprinklewhite': (0xFFFFFF, 'satin'), 'sprinkleteal': (0x17A6A0, 'satin'),
    'sprinklegold': (0xF4C84A, 'satin'), 'sprinklepurple': (0x7A4BD0, 'satin'), 'loop1': (0xFF8A5C, 'matte'),
    'loop2': (0xF4C84A, 'matte'), 'loop3': (0x62C7A0, 'matte'), 'loop4': (0xB08BE0, 'matte'), 'loop5': (0xF686AD, 'matte'),
    'leather': (0x5A3A29, 'leather'), 'leatherdark': (0x2B2623, 'leather'), 'pink': (0xF7B3C4, 'satin'), 'vinyl': (0xF8F5EE, 'satin'),
    'die': (0xFBF8F1, 'gloss'), 'pip': (0x0F6B66, 'gloss'), 'porcelain': (0xFCFAF5, 'gloss'), 'rope': (0x138A86, 'plush'),
    'gem': (0xCFF4F2, 'gloss'), 'lamp': (0xFFE9C4, 'lamp'),
}

made = {}
for path in SOURCES:
    for name, m in json.load(open(path))['operation']['result']['m'].items():
        colour = name.split('|')[1]
        value, finish = COLOURS[colour]
        p = unpack(m['p'], '<i2', 3) / 4000.0
        n = unpack(m['n'], 'i1', 3) / 90.0
        ao = unpack(m['a'], 'u1', 1)[:, 0] / 252.0
        t = unpack(m['i'], '<i4', 3)
        p, n, t = tidy(name, p, n, t)
        uv = np.zeros((len(p), 2))
        if FINISH[finish][2] or FINISH[finish][3]:
            pick, uv, t = surface_uv(p, t, finish == 'wood')
            p, n, ao = p[pick], n[pick], ao[pick]
        light = np.clip(0.30 + 0.75 * ao, 0, 1)[:, None]
        out = made.setdefault(finish, dict(p=[], n=[], c=[], uv=[], t=[], k=0))
        out['p'].append(p)
        out['n'].append(n)
        out['c'].append(light * np.array(srgb(value))[None])
        out['uv'].append(uv)
        out['t'].append(t + out['k'])
        out['k'] += len(p)

glb = Glb()
textures, materials, meshes, nodes, total = {}, [], [], [], 0
for finish, m in sorted(made.items()):
    rough, metal, bump, pic, covers = FINISH[finish]
    for name in (bump, pic):
        if name and name not in textures:
            textures[name] = glb.picture(PICTURES[name])
    repeat = {'extensions': {'KHR_texture_transform': {'scale': [round(UV_SPAN / covers, 3)] * 2}}}
    d = {'name': finish, 'pbrMetallicRoughness': {'metallicFactor': metal, 'roughnessFactor': rough}}
    if pic:
        d['pbrMetallicRoughness']['baseColorTexture'] = {'index': textures[pic], **repeat}
    if bump:
        d['normalTexture'] = {'index': textures[bump], 'scale': 0.55, **repeat}
    if finish == 'leaf':
        d['doubleSided'] = True
    materials.append(d)
    p, n, c, uv, t = (np.concatenate(m[k]) for k in ('p', 'n', 'c', 'uv', 't'))
    q = np.round(p / STEP)
    assert np.abs(q).max() < 32767, 'too far from the middle of the house'
    # 16 bits for colour: 8 would band in the dark ones
    attrs = {
        'POSITION': glb.acc(padded(q, '<i2'), 5122, 'VEC3', 34962, stride=8, box=(q.min(0).tolist(), q.max(0).tolist())),
        'NORMAL': glb.acc(padded(np.round(n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6) * 127), 'i1'), 5120, 'VEC3', 34962, True, 4),
        'COLOR_0': glb.acc(padded(np.round(np.clip(c, 0, 1) * 65535), '<u2') + np.array([0, 0, 0, 65535], '<u2'), 5123, 'VEC4', 34962, True),
    }
    if bump or pic:
        attrs['TEXCOORD_0'] = glb.acc(np.round((uv / UV_SPAN + 0.5) * 65535).astype('<u2'), 5123, 'VEC2', 34962, True)
    wide = len(p) > 65535
    index = glb.acc(t.astype('<u4' if wide else '<u2').ravel(), 5125 if wide else 5123, 'SCALAR', 34963)
    meshes.append({'name': finish, 'primitives': [{'attributes': attrs, 'indices': index, 'material': len(materials) - 1}]})
    nodes.append({'name': finish, 'mesh': len(meshes) - 1, 'scale': [STEP] * 3})
    total += len(t)
nodes.append({'name': OUT.rsplit('/', 1)[-1].split('.')[0], 'children': list(range(len(nodes)))})
size = glb.write(OUT, 'pack_rooms.py', nodes, meshes, materials)
print('wrote', OUT, size // 1024, 'KB', total, 'triangles', len(meshes), 'meshes')

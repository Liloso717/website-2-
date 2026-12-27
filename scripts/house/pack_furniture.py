"""
Packs the villa's furniture into one small file for the site.

    python3 scripts/house/pack_furniture.py exported.json [more.json ...] public/assets/villa/furniture.glb

The pieces were modelled in Blender (Higgsfield 3D Jutsu project "W Club Villa - Loft Furniture"), with cloth simulation
for the cushions, duvet and throws, and soft shading baked into every point. Each export is a JSON result holding
`<group>|<material>` meshes: positions, normals, shading and triangles, delta-coded, zipped and base85.

This puts each group in its place in the house, joins everything made of the same material, and adds the fabric weave,
wood grain and leather. Needs numpy, scipy, opencv and Pillow.
"""
import json
import sys

import numpy as np

sys.path.insert(0, __file__.rsplit('/', 1)[0])
from house_glb import PICTURES, Glb, padded, srgb, surface_uv, tidy, unpack

*SOURCES, OUT = sys.argv[1:]
# Where each group stands in the villa: x, y, z, and how far it is turned (matches buildArchitecture.ts)
PLACE = {'lounge': (2.05, 3.6, -1.68, 0), 'bed': (4.35, 3.6, -2.62, 0), 'desk': (4.15, 3.6, 0.32, 0), 'chair': (4.15, 3.6, -0.34, 0), 'velvet': (4.82, 0.06, 0.56, -2.35)}
STEP = 0.0002  # Positions are kept to a fifth of a millimetre
UV_SPAN = 16.0  # Metres covered by the 0..1 of the stored texture coordinates


# colour, roughness, metal, surface detail, colour picture, how many metres one picture covers
LOOK = {
    'linen': (0xEDE6DA, 0.92, 0, 'weave', None, 0.11),
    'headboard': (0xCFC5B4, 0.92, 0, 'weave', None, 0.10),
    'bedding': (0xF6F3ED, 0.94, 0, 'weave', None, 0.06),
    'throw': (0x1A7F86, 0.93, 0, 'weave', None, 0.15),
    'teal': (0x1EA99F, 0.88, 0, 'weave', None, 0.08),
    'rust': (0xC25D42, 0.88, 0, 'weave', None, 0.08),
    'rug': (0xDED5C5, 0.97, 0, 'plush', None, 0.16),
    'velvet': (0x2A3F61, 0.78, 0, 'plush', None, 0.10),
    'leather': (0x2F2723, 0.46, 0, 'hide', None, 0.12),
    'walnut': (0x7A5033, 0.48, 0, None, 'wood', 0.55),
    'stone': (0xE9E1D3, 0.70, 0, None, 'stone', 0.60),
    'dark': (0x202226, 0.46, 0.1, None, None, 1),
    'paper': (0xE8E2D4, 0.90, 0, None, None, 1),
    'gold': (0xD8AE5E, 0.30, 0.75, None, None, 1),
    'chrome': (0xC9CDD2, 0.24, 0.75, None, None, 1),
}


# ---------------------------------------------------------------- read the pieces
made = {}
for path in SOURCES:
    for name, m in json.load(open(path))['operation']['result']['m'].items():
        group, material = name.split('|')
        p = unpack(m['p'], '<i2', 3) / 4000.0
        n = unpack(m['n'], 'i1', 3) / 90.0
        ao = unpack(m['a'], 'u1', 1)[:, 0] / 252.0
        t = unpack(m['i'], '<i4', 3)
        p, n, t = tidy(name, p, n, t)
        pick, uv, t = surface_uv(p, t, material == 'walnut')
        p, n, ao = p[pick], n[pick], ao[pick]
        x, y, z, turned = PLACE[group]
        c, s = np.cos(turned), np.sin(turned)
        spin = lambda v: np.stack([v[:, 0] * c + v[:, 2] * s, v[:, 1], -v[:, 0] * s + v[:, 2] * c], 1)
        # Downstairs and the loft are drawn apart, so a floor that's out of sight costs nothing
        out = made.setdefault((material, 'down' if y < 3 else 'up'), dict(p=[], n=[], a=[], uv=[], t=[], k=0))
        out['p'].append(spin(p) + [x, y, z])
        out['n'].append(spin(n))
        out['a'].append(ao)
        out['uv'].append(uv)
        out['t'].append(t + out['k'])
        out['k'] += len(p)

# ---------------------------------------------------------------- write it out
glb = Glb()
acc = glb.acc
textures = {name: glb.picture(pic) for name, pic in PICTURES.items()}

materials, meshes, nodes, ids, total = [], [], [], {}, 0
for (material, floor), m in sorted(made.items()):
    hexed, rough, metal, bump, pic, covers = LOOK[material]
    if material not in ids:
        ids[material] = len(materials)
        repeat = {'extensions': {'KHR_texture_transform': {'scale': [round(UV_SPAN / covers, 3)] * 2}}}
        d = {'name': material, 'pbrMetallicRoughness': {'baseColorFactor': [*srgb(hexed), 1], 'metallicFactor': metal, 'roughnessFactor': rough}}
        if pic:
            d['pbrMetallicRoughness']['baseColorTexture'] = {'index': textures[pic], **repeat}
        if bump:
            d['normalTexture'] = {'index': textures[bump], 'scale': 0.55, **repeat}
        if material in ('bedding', 'throw'):
            d['doubleSided'] = True
        materials.append(d)
    p, n, ao, uv, t = (np.concatenate(m[k]) for k in ('p', 'n', 'a', 'uv', 't'))
    q = np.round(p / STEP)
    light = np.clip(0.30 + 0.75 * ao, 0, 1)
    attrs = {
        'POSITION': acc(padded(q, '<i2'), 5122, 'VEC3', 34962, stride=8, box=(q.min(0).tolist(), q.max(0).tolist())),
        'NORMAL': acc(padded(np.round(n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6) * 127), 'i1'), 5120, 'VEC3', 34962, True, 4),
        'COLOR_0': acc(np.concatenate([np.repeat(np.round(light * 255)[:, None], 3, 1), np.full((len(p), 1), 255)], 1).astype('u1'), 5121, 'VEC4', 34962, True),
    }
    if bump or pic:
        attrs['TEXCOORD_0'] = acc(np.round((uv / UV_SPAN + 0.5) * 65535).astype('<u2'), 5123, 'VEC2', 34962, True)
    wide = len(p) > 65535
    index = acc(t.astype('<u4' if wide else '<u2').ravel(), 5125 if wide else 5123, 'SCALAR', 34963)
    meshes.append({'name': f'{material}-{floor}', 'primitives': [{'attributes': attrs, 'indices': index, 'material': ids[material]}]})
    nodes.append({'name': f'Furniture-{material}-{floor}', 'mesh': len(meshes) - 1, 'scale': [STEP] * 3})
    total += len(t)

nodes.append({'name': 'Furniture', 'children': list(range(len(nodes)))})
size = glb.write(OUT, 'pack_furniture.py', nodes, meshes, materials)
print('wrote', OUT, size // 1024, 'KB', total, 'triangles', len(meshes), 'meshes')

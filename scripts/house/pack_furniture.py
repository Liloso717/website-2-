"""
Packs the villa's furniture into one small file for the site.

    python3 scripts/house/pack_furniture.py exported.json [more.json ...] public/assets/villa/furniture.glb

The pieces were modelled in Blender (Higgsfield 3D Jutsu project "W Club Villa - Loft Furniture"), with cloth simulation
for the cushions, duvet and throws, and soft shading baked into every point. Each export is a JSON result holding
`<group>|<material>` meshes: positions, normals, shading and triangles, delta-coded, zipped and base85.

This puts each group in its place in the house, joins everything made of the same material, and adds the fabric weave,
wood grain and leather. Needs numpy, scipy, opencv and Pillow.
"""
import base64
import io
import json
import struct
import sys
import zlib

import cv2
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

*SOURCES, OUT = sys.argv[1:]
# Where each group stands in the villa: x, y, z, and how far it is turned (matches buildArchitecture.ts)
PLACE = {'lounge': (2.05, 3.6, -1.68, 0), 'bed': (4.35, 3.6, -2.62, 0), 'desk': (4.15, 3.6, 0.32, 0), 'chair': (4.15, 3.6, -0.34, 0), 'velvet': (4.82, 0.06, 0.56, -2.35)}
STEP = 0.0002  # Positions are kept to a fifth of a millimetre
UV_SPAN = 16.0  # Metres covered by the 0..1 of the stored texture coordinates
SIZE = 256
rng = np.random.default_rng(5)


def srgb(h):
    c = np.array([(h >> 16) & 255, (h >> 8) & 255, h & 255]) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4).round(4).tolist()


# ---------------------------------------------------------------- surfaces (they repeat without a seam)
def wavy(size, across, along):
    n = gaussian_filter(rng.normal(size=(size, size)), (along, across), mode='wrap')
    return n / n.std()


def normals(h, strength):
    gx, gy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2 * strength, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2 * strength
    n = np.stack([-gx, gy, np.ones_like(h)], 2)
    return (n / np.linalg.norm(n, axis=2, keepdims=True) + 1) * 127.5


yy, xx = np.mgrid[0:SIZE, 0:SIZE] / SIZE * 2 * np.pi
weave = np.maximum(np.sin(xx * 16) * (np.sin(yy * 16 + np.pi * (np.sin(xx * 8) > 0)) * 0.35 + 0.65), 0) + np.maximum(np.sin(yy * 16) * (np.sin(xx * 16) * 0.35 + 0.65), 0)
weave = gaussian_filter(weave, 0.8, mode='wrap') + wavy(SIZE, 2, 2) * 0.10
plush = wavy(SIZE, 1.6, 1.6) * 0.5 + wavy(SIZE, 5, 5) * 0.35
hide = -np.abs(wavy(SIZE, 5, 5)) * 0.6 - np.abs(wavy(SIZE, 2.2, 2.2)) * 0.3
rings = wavy(SIZE, 5, 60) * 0.8 + wavy(SIZE, 1.2, 40) * 0.45
grain = np.clip(0.80 + 0.13 * np.tanh(rings) + 0.05 * wavy(SIZE, 0.7, 14), 0.4, 1)
wood = np.stack([grain ** 0.9, grain, grain ** 1.15], 2) * 255
mottled = 0.93 + 0.035 * wavy(SIZE, 14, 14) + 0.025 * wavy(SIZE, 3, 3)
stone = np.stack([mottled, mottled * 0.99, mottled * 0.965], 2) * 255
PICTURES = {'weave': normals(weave, 0.55), 'plush': normals(plush, 0.5), 'hide': normals(hide, 0.55), 'wood': wood, 'stone': stone}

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
def unpack(text, kind, rows):
    a = np.frombuffer(zlib.decompress(base64.b85decode(text)), kind).reshape(rows, -1)
    return np.cumsum(a, axis=1, dtype=kind).T


def tidy(name, p, n, t):
    """Turns any inside-out piece the right way round, and rests the sofa throw on the floor"""
    spot = np.unique(p.round(4), axis=0, return_inverse=True)[1].ravel()  # split edges still count as joined
    w = spot[t]
    m = coo_matrix((np.ones(w.size), (w.ravel(), np.roll(w, 1, 1).ravel())), (spot.max() + 1,) * 2)
    _, piece = connected_components(m, directed=False)
    piece = piece[w[:, 0]]
    edge = np.sort(np.concatenate([w[:, [0, 1]], w[:, [1, 2]], w[:, [2, 0]]]), 1)
    p, n, t = p.copy(), n.copy(), t.copy()
    for k in np.unique(piece):
        on = piece == k
        e = np.unique(edge[np.tile(on, 3)], axis=0, return_counts=True)[1]
        a, b, c = p[t[on, 0]], p[t[on, 1]], p[t[on, 2]]
        if (e == 1).mean() < 0.02 and np.einsum('ij,ij->i', a, np.cross(b, c)).sum() < 0:  # closed, and inside out
            t[on] = t[on][:, ::-1]
            n[np.unique(t[on])] *= -1
            print('turned', name, on.sum(), 'triangles')
    if name == 'lounge|throw':
        under = np.maximum(0.034 - p[:, 1], 0)
        p[:, 1] += under
        p[:, 0] += under * 0.7
    return p, n, t


made = {}
for path in SOURCES:
    for name, m in json.load(open(path))['operation']['result']['m'].items():
        group, material = name.split('|')
        p = unpack(m['p'], '<i2', 3) / 4000.0
        n = unpack(m['n'], 'i1', 3) / 90.0
        ao = unpack(m['a'], 'u1', 1)[:, 0] / 252.0
        t = unpack(m['i'], '<i4', 3)
        p, n, t = tidy(name, p, n, t)
        # Lay the surface pictures on from whichever way each triangle faces
        face = np.abs(np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])).argmax(1)
        key = np.stack([t.ravel(), np.repeat(face, 3)], 1)
        u, t2 = np.unique(key, axis=0, return_inverse=True)
        p, n, ao, way, t = p[u[:, 0]], n[u[:, 0]], ao[u[:, 0]], u[:, 1], t2.reshape(-1, 3)
        uv = np.where((way == 0)[:, None], p[:, [2, 1]], np.where((way == 1)[:, None], p[:, [0, 2]], p[:, [0, 1]]))
        if material == 'walnut':  # grain runs along the longer side
            uv = np.where((way == 1)[:, None], uv[:, ::-1], uv)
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
views, accs, chunks, size = [], [], [], 0


def view(data, target=None, stride=None):
    global size
    data += b'\0' * (-len(data) % 4)
    v = {'buffer': 0, 'byteOffset': size, 'byteLength': len(data)}
    if target:
        v['target'] = target
    if stride:
        v['byteStride'] = stride
    views.append(v)
    chunks.append(data)
    size += len(data)
    return len(views) - 1


def acc(a, comp, kind, target, norm=False, stride=None, box=None):
    d = {'bufferView': view(a.tobytes(), target, stride), 'componentType': comp, 'count': len(a), 'type': kind}
    if norm:
        d['normalized'] = True
    if box:
        d['min'], d['max'] = box
    accs.append(d)
    return len(accs) - 1


def padded(a, kind):
    return np.concatenate([a, np.zeros((len(a), 1))], 1).astype(kind)


images, textures = [], {}
for name, pic in PICTURES.items():
    f = io.BytesIO()
    Image.fromarray(pic.clip(0, 255).round().astype(np.uint8)).save(f, 'WEBP', quality=84, method=6)
    textures[name] = len(images)
    images.append({'bufferView': view(f.getvalue()), 'mimeType': 'image/webp'})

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
ext = ['KHR_mesh_quantization', 'EXT_texture_webp', 'KHR_texture_transform']
doc = {
    'asset': {'version': '2.0', 'generator': 'pack_furniture.py'}, 'extensionsUsed': ext, 'extensionsRequired': ext,
    'scene': 0, 'scenes': [{'nodes': [len(nodes) - 1]}], 'nodes': nodes, 'meshes': meshes, 'materials': materials,
    'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}],
    'textures': [{'sampler': 0, 'extensions': {'EXT_texture_webp': {'source': i}}} for i in range(len(images))],
    'images': images, 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': size}],
}
js = json.dumps(doc, separators=(',', ':')).encode()
js += b' ' * (-len(js) % 4)
binary = b''.join(chunks)
with open(OUT, 'wb') as f:
    f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(binary)))
    f.write(struct.pack('<I4s', len(js), b'JSON') + js)
    f.write(struct.pack('<I4s', len(binary), b'BIN\0') + binary)
print('wrote', OUT, (28 + len(js) + len(binary)) // 1024, 'KB', total, 'triangles', len(meshes), 'meshes')

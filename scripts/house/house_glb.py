"""Shared by pack_furniture.py and pack_rooms.py: repeating surfaces, reading Blender exports, and writing GLB files."""
import base64
import io
import json
import struct
import zlib

import cv2
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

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


class Glb:
    """Collects the pieces of a GLB file and writes it"""

    def __init__(self):
        self.views, self.accs, self.chunks, self.size, self.images = [], [], [], 0, []

    def view(self, data, target=None, stride=None):
        data += b'\0' * (-len(data) % 4)
        v = {'buffer': 0, 'byteOffset': self.size, 'byteLength': len(data)}
        if target:
            v['target'] = target
        if stride:
            v['byteStride'] = stride
        self.views.append(v)
        self.chunks.append(data)
        self.size += len(data)
        return len(self.views) - 1

    def acc(self, a, comp, kind, target, norm=False, stride=None, box=None):
        d = {'bufferView': self.view(a.tobytes(), target, stride), 'componentType': comp, 'count': len(a), 'type': kind}
        if norm:
            d['normalized'] = True
        if box:
            d['min'], d['max'] = box
        self.accs.append(d)
        return len(self.accs) - 1

    def picture(self, pic, quality=84):
        f = io.BytesIO()
        Image.fromarray(pic.clip(0, 255).round().astype(np.uint8)).save(f, 'WEBP', quality=quality, method=6)
        self.images.append({'bufferView': self.view(f.getvalue()), 'mimeType': 'image/webp'})
        return len(self.images) - 1

    def write(self, path, name, nodes, meshes, materials):
        ext = ['KHR_mesh_quantization'] + (['EXT_texture_webp', 'KHR_texture_transform'] if self.images else [])
        doc = {
            'asset': {'version': '2.0', 'generator': name}, 'extensionsUsed': ext, 'extensionsRequired': ext,
            'scene': 0, 'scenes': [{'nodes': [len(nodes) - 1]}], 'nodes': nodes, 'meshes': meshes, 'materials': materials,
            'accessors': self.accs, 'bufferViews': self.views, 'buffers': [{'byteLength': self.size}],
        }
        if self.images:
            doc['samplers'] = [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}]
            doc['textures'] = [{'sampler': 0, 'extensions': {'EXT_texture_webp': {'source': i}}} for i in range(len(self.images))]
            doc['images'] = self.images
        js = json.dumps(doc, separators=(',', ':')).encode()
        js += b' ' * (-len(js) % 4)
        binary = b''.join(self.chunks)
        total = 28 + len(js) + len(binary)
        with open(path, 'wb') as f:
            f.write(struct.pack('<4sII', b'glTF', 2, total))
            f.write(struct.pack('<I4s', len(js), b'JSON') + js)
            f.write(struct.pack('<I4s', len(binary), b'BIN\0') + binary)
        return total


def padded(a, kind):
    return np.concatenate([a, np.zeros((len(a), 1))], 1).astype(kind)


def surface_uv(p, t, along=None):
    """Lays repeating pictures on from whichever way each triangle faces. Returns which points to use, UVs and triangles"""
    face = np.abs(np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])).argmax(1)
    u, t2 = np.unique(np.stack([t.ravel(), np.repeat(face, 3)], 1), axis=0, return_inverse=True)
    q, way = p[u[:, 0]], u[:, 1]
    uv = np.where((way == 0)[:, None], q[:, [2, 1]], np.where((way == 1)[:, None], q[:, [0, 2]], q[:, [0, 1]]))
    if along:  # wood grain runs along the longer side
        uv = np.where((way == 1)[:, None], uv[:, ::-1], uv)
    return u[:, 0], uv, t2.reshape(-1, 3)

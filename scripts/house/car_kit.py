"""
Tools for modelling a car body as one smooth skin, then drawing windows, lights, doors and paint lines on it.

A body is a function that gives a point for (s, c): s runs from the tail to the nose in metres, c from the middle of the
floor, round the side, to the middle of the roof. Windows and the rest are shapes seen from the side, front, back or
above. The skin is cut exactly along their edges, so they stay crisp and flush at any size. Needs numpy and scipy.
"""
import base64
import json
import os
import subprocess
import tempfile
import zlib

import numpy as np
from scipy.interpolate import PchipInterpolator


def table(*points):
    """A smooth line through points, without overshooting"""
    a = np.array(sorted(points), float)
    line = PchipInterpolator(a[:, 0], a[:, 1])
    lo, hi = a[0, 0], a[-1, 0]
    return lambda v: line(np.clip(v, lo, hi))


def smooth(a, b, v):
    v = np.clip((v - a) / (b - a), 0, 1)
    return v * v * (3 - 2 * v)


def blob(points, soft=0, n=10):
    """Closed outline through points. `soft` 0 keeps the corners, up to 1 rounds them right off."""
    p = np.array(points, float)
    if not soft:
        return p
    out = []
    k = len(p)
    for i in range(k):
        a, b, c = p[i - 1], p[i], p[(i + 1) % k]
        s, e = b + (a - b) * soft / 2, b + (c - b) * soft / 2
        t = np.linspace(0, 1, n)[:, None]
        out.append((1 - t) ** 2 * s + 2 * t * (1 - t) * b + t * t * e)
    return np.concatenate(out)


def inside(outline, x, y):
    """How far (x, y) is inside a closed outline: above 0 inside, below 0 outside"""
    p = np.stack([x, y], -1)
    a = outline
    b = np.roll(outline, -1, 0)
    best = np.full(len(p), 1e9)
    odd = np.zeros(len(p), bool)
    for q, r in zip(a, b):
        d = r - q
        t = np.clip(((p - q) @ d) / max(d @ d, 1e-12), 0, 1)
        best = np.minimum(best, np.hypot(*(p - q - t[:, None] * d).T))
        cross = (q[1] > p[:, 1]) != (r[1] > p[:, 1])
        with np.errstate(divide='ignore', invalid='ignore'):
            odd ^= cross & (p[:, 0] < (r[0] - q[0]) * (p[:, 1] - q[1]) / (r[1] - q[1]) + q[0])
    return np.where(odd, best, -best)


def near(path, x, y, half):
    """Above 0 within `half` of an open line"""
    p = np.stack([x, y], -1)
    path = np.array(path, float)
    best = np.full(len(p), 1e9)
    for q, r in zip(path[:-1], path[1:]):
        d = r - q
        t = np.clip(((p - q) @ d) / max(d @ d, 1e-12), 0, 1)
        best = np.minimum(best, np.hypot(*(p - q - t[:, None] * d).T))
    return half - best


class Skin:
    """Points, normals and triangles, each triangle with a colour"""

    def __init__(self, p, n, t, colour):
        self.p, self.n, self.t = np.asarray(p, float), np.asarray(n, float), np.asarray(t, int)
        self.c = np.full(len(self.t), colour, dtype=object)

    def cut(self, field, colour, only=None):
        """Splits the skin where `field(p, n)` is 0 and colours what's above it. `only`: just these colours."""
        f = np.asarray(field(self.p, self.n), float)
        f = np.where(np.abs(f) < 1e-5, 1e-5, f)
        up = f[self.t] > 0
        count = up.sum(1)
        free = np.isin(self.c, only) if only else np.ones(len(self.t), bool)
        whole = (count == 3) & free
        self.c[whole] = colour
        crossing = np.where((count > 0) & (count < 3) & free)[0]
        if not len(crossing):
            return self
        keep = np.ones(len(self.t), bool)
        keep[crossing] = False
        P, N = [self.p], [self.n]
        made, base = {}, len(self.p)
        extra_p, extra_n, tris, cols = [], [], [], []

        def mid(a, b):
            key = (a, b) if a < b else (b, a)
            if key not in made:
                a, b = key
                w = f[a] / (f[a] - f[b])
                extra_p.append(self.p[a] * (1 - w) + self.p[b] * w)
                extra_n.append(self.n[a] * (1 - w) + self.n[b] * w)
                made[key] = base + len(extra_p) - 1
            return made[key]

        for i in crossing:
            a, b, c = self.t[i]
            while (f[a] > 0) == (f[b] > 0) or (f[a] > 0) == (f[c] > 0):
                a, b, c = b, c, a  # a is the odd one out
            ab, ac = mid(a, b), mid(a, c)
            one, two = (colour, self.c[i]) if f[a] > 0 else (self.c[i], colour)
            tris += [(a, ab, ac), (ab, b, c), (ab, c, ac)]
            cols += [one, two, two]
        self.p = np.concatenate(P + [np.array(extra_p)])
        self.n = np.concatenate(N + [np.array(extra_n)])
        self.t = np.concatenate([self.t[keep], np.array(tris)])
        self.c = np.concatenate([self.c[keep], np.array(cols, dtype=object)])
        return self

    def finer(self, low, high, step, only):
        """Slices a box of the skin into smaller pieces, so small shapes drawn there come out round"""
        low, high = np.array(low, float), np.array(high, float)
        for colour in only:
            for axis in range(3):
                if not step[axis]:
                    continue
                for v in np.arange(low[axis] + step[axis] / 2, high[axis], step[axis]):
                    mid = self.p[self.t].mean(1)
                    here = ((mid > low) & (mid < high)).all(1) & (self.c == colour)
                    self.c[here] = 'here'
                    self.cut(lambda p, n: p[:, axis] - v, 'there', ['here'])
                    self.c[(self.c == 'here') | (self.c == 'there')] = colour
        return self

    def line(self, path, x, y, keep, colour, only, half=0.0042):
        """A thin line along an open path. `x` and `y` flatten the skin to the drawing, `keep` limits where it goes."""
        path = np.array(path, float)

        def signed(p, n):
            q = np.stack([x(p), y(p)], -1)
            best, sign = np.full(len(q), 1e9), np.ones(len(q))
            for a, b in zip(path[:-1], path[1:]):
                d = b - a
                t = np.clip(((q - a) @ d) / max(d @ d, 1e-12), 0, 1)
                away = q - a - t[:, None] * d
                far = np.hypot(*away.T)
                closer = far < best
                best = np.where(closer, far, best)
                sign = np.where(closer, np.sign(d[0] * away[:, 1] - d[1] * away[:, 0]), sign)
            return np.where(keep(p) > -0.05, best * sign, 1)

        # Only what the line really touches gets cut
        for c in only:
            touch = near(path, x(self.p), y(self.p), 0)[self.t].max(1)
            mid = self.p[self.t]
            size = np.linalg.norm(mid - np.roll(mid, 1, 1), axis=2).max(1)
            close = (self.c == c) & (-touch < size + half)
            self.c[close] = '~a'
            self.cut(signed, '~b', ['~a'])
            self.cut(lambda p, n: np.minimum(near(path, x(p), y(p), half), keep(p)), colour, ['~a', '~b'])
            self.c[(self.c == '~a') | (self.c == '~b')] = c
        return self

    def drop(self, colour):
        """Takes a colour away and gives back the open edges it leaves, in the direction of the skin that stays"""
        gone = self.c == colour
        t = self.t[~gone]
        edge = lambda q: np.concatenate([q[:, [0, 1]], q[:, [1, 2]], q[:, [2, 0]]])
        left, out = edge(t), edge(self.t[gone])
        other = {(b, a) for a, b in out.tolist()}
        rim = np.array([e for e in left.tolist() if tuple(e) in other]).reshape(-1, 2)
        self.t, self.c = t, self.c[~gone]
        return rim


class Parts:
    """Everything a car is made of, by colour, in real metres"""

    def __init__(self):
        self.all = []

    def add(self, colour, p, t, n=None, turn=None):
        p, t = np.asarray(p, float), np.asarray(t, int)
        if n is None:
            p, n, t = shaded(p, t)
        self.all.append((colour, p, np.asarray(n, float), t))

    def skin(self, s):
        for colour in set(s.c):
            t = s.t[s.c == colour]
            used, back = np.unique(t, return_inverse=True)
            self.all.append((colour, s.p[used], s.n[used], back.reshape(-1, 3)))

    def slim(self, shift, shading):
        """Merges tiny triangles, moving nothing by more than `shift` metres. Colours keep fitting together."""
        p = np.concatenate([q[1] for q in self.all])
        n = np.concatenate([q[2] for q in self.all])
        names = [q[0] for q in self.all]
        owner = np.concatenate([np.full(len(q[1]), i) for i, q in enumerate(self.all)])
        base = np.cumsum([0] + [len(q[1]) for q in self.all])
        t = np.concatenate([q[3] + b for q, b in zip(self.all, base)])
        with tempfile.TemporaryDirectory() as d:
            a, b = os.path.join(d, 'a'), os.path.join(d, 'b')
            with open(a, 'wb') as f:
                f.write(np.concatenate([p, n], 1).astype('<f4').tobytes() + t.astype('<u4').tobytes())
            script = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'slim.mjs')
            subprocess.run(['node', script, a, b, str(len(p)), str(len(t)), str(shift), str(shading)], check=True)
            t = np.fromfile(b, '<u4').reshape(-1, 3).astype(int)
        self.all = []
        for i, colour in enumerate(names):
            mine = t[owner[t[:, 0]] == i]
            if len(mine):
                used, back = np.unique(mine, return_inverse=True)
                self.all.append((colour, p[used], n[used], back.reshape(-1, 3)))

    def both(self, colour, p, t, n=None):
        """The same on the other side"""
        self.add(colour, p, t, n)
        _, p, n, t = self.all[-1]
        m = np.array([-1, 1, 1])
        self.all.append((colour, p * m, n * m, t[:, ::-1]))

    def rim(self, colour, s, edges, deep, inward=None):
        """Folds an open edge inwards. `deep`: how far, towards the middle of the car unless `inward` says where."""
        a, b = s.p[edges[:, 0]], s.p[edges[:, 1]]
        step = inward if inward is not None else None
        shift = lambda q: (np.stack([-np.sign(q[:, 0]) * deep, 0 * q[:, 0], 0 * q[:, 0]], 1) if step is None else np.tile(np.array(step) * deep, (len(q), 1)))
        p = np.stack([a, b, b + shift(b), a + shift(a)], 1).reshape(-1, 3)
        k = np.arange(len(edges))[:, None] * 4
        t = np.concatenate([k + [1, 0, 3], k + [1, 3, 2]])
        n = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
        n = np.repeat(n[: len(edges)], 4, 0)
        n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        self.all.append((colour, p, n, t))

    def save(self, path, name, scale, at, yaw, area='outside'):
        """Puts the car in its place outside the house and writes what pack_rooms.py reads"""
        merged = {}
        c, s = np.cos(yaw), np.sin(yaw)
        for colour, p, n, t in self.all:
            light = shade(p, n)
            turn = lambda q: np.stack([q[:, 0] * c + q[:, 2] * s, q[:, 1], -q[:, 0] * s + q[:, 2] * c], 1)
            n = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
            m = merged.setdefault(colour, [[], [], [], [], 0])
            m[0].append(turn(p * scale) + np.array(at))
            m[1].append(turn(n))
            m[2].append(light)
            m[3].append(t + m[4])
            m[4] += len(p)
        pack = lambda q: base64.b85encode(zlib.compress(np.diff(q.reshape(len(q), -1).T, axis=1, prepend=0).astype(q.dtype).tobytes(), 9)).decode()
        out = {}
        for colour, (p, n, a, t, _) in merged.items():
            p, n, a, t = map(np.concatenate, (p, n, a, t))
            out[f'{area}|{colour}|{name}'] = {
                'v': len(p), 't': len(t), 'p': pack(np.round(p * 4000).astype('<i2')), 'n': pack(np.round(n * 90).astype('i1')),
                'a': pack((np.round(np.clip(a, 0, 1) * 63) * 4).astype('u1')), 'i': pack(t.astype('<i4')),
            }
        json.dump({'operation': {'result': {'m': out}}}, open(path, 'w'))
        return sum(m['t'] for m in out.values())


def shade(p, n):
    """Soft shading: darker near the ground and wherever a surface looks down"""
    up = n[:, 1] / np.maximum(np.linalg.norm(n, axis=1), 1e-9)
    low = smooth(0.0, 0.62, p[:, 1])
    return np.clip(0.55 + 0.45 * low + 0.22 * np.minimum(up, 0) * (1.35 - low), 0.12, 1)


def shaded(p, t, angle=40):
    """Smooth normals that keep edges sharper than `angle`"""
    face = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
    unit = face / np.maximum(np.linalg.norm(face, axis=1, keepdims=True), 1e-12)
    spot = np.unique(np.round(p, 5), axis=0, return_inverse=True)[1].ravel()
    corner = spot[t].ravel()
    owner = np.repeat(np.arange(len(t)), 3)
    order = np.argsort(corner, kind='stable')
    start = np.searchsorted(corner[order], np.arange(spot.max() + 2))
    n = np.zeros((len(corner), 3))
    limit = np.cos(np.radians(angle))
    for k in range(spot.max() + 1):
        at = order[start[k]:start[k + 1]]
        f = owner[at]
        close = unit[f] @ unit[f].T > limit
        n[at] = close @ face[f]
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    key = np.concatenate([p[t.ravel()], n], 1).round(4)
    _, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True)
    return p[t.ravel()][first], n[first], back.reshape(-1, 3)


def grid(P, close=False):
    """Triangles over rows of points"""
    r, c = P.shape[:2]
    i, j = np.meshgrid(np.arange(r - 1), np.arange(c if close else c - 1), indexing='ij')
    a, b = i * c + j, i * c + (j + 1) % c
    d, e = a + c, b + c
    return P.reshape(-1, 3), np.concatenate([np.stack([a, d, b], -1).reshape(-1, 3), np.stack([b, d, e], -1).reshape(-1, 3)])


def facing(p, t, way):
    """Turns triangles so they look along `way(centre)`"""
    c = p[t].mean(1)
    n = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
    return t[:, ::-1] if (n * way(c)).sum() < 0 else t


def tube(points, r, sides=8):
    pts = np.array(points, float)
    r = np.broadcast_to(r, len(pts))
    d = np.gradient(pts, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    ref = np.array([0, 1, 0]) if abs(d[0, 1]) < 0.8 else np.array([1, 0, 0])
    u = np.cross(d, ref)
    u /= np.linalg.norm(u, axis=1, keepdims=True)
    v = np.cross(u, d)
    a = np.linspace(0, 2 * np.pi, sides, endpoint=False)
    ring = pts[:, None] + r[:, None, None] * (np.cos(a)[None, :, None] * u[:, None] + np.sin(a)[None, :, None] * v[:, None])
    p, t = grid(ring, True)
    ends = [[0, k, k + 1] for k in range(1, sides - 1)]
    last = (len(pts) - 1) * sides
    t = np.concatenate([t, np.array(ends)[:, ::-1], np.array(ends) + last])
    return p, solid(p, t)


def solid(p, t):
    """Closed shapes: triangles looking out"""
    a, b, c = p[t[:, 0]], p[t[:, 1]], p[t[:, 2]]
    return t[:, ::-1] if np.einsum('ij,ij->', a - p.mean(0), np.cross(b - p.mean(0), c - p.mean(0))) < 0 else t


def egg(at, size, seg=14, rows=9, power=2.0):
    a = np.linspace(0, 2 * np.pi, seg, endpoint=False)
    b = np.linspace(0.02, np.pi - 0.02, rows)
    e = 2 / power
    w = lambda v: np.sign(v) * np.abs(v) ** e
    P = np.stack([np.outer(w(np.sin(b)), w(np.cos(a))), np.outer(w(np.cos(b)), np.ones(seg)), np.outer(w(np.sin(b)), w(np.sin(a)))], -1)
    p, t = grid(P * np.array(size) + np.array(at), True)
    return p, solid(p, t)


def wheel(parts, x, z, r, width, colour, hole, holes, dish=0.03, rim=0.74, lug='black', disc=True):
    """A tyre and a rim with shaped openings. `hole`: outline of one, as (along the radius, sideways), at rim size 1."""
    side = np.sign(x)
    seg = 36
    a = np.linspace(0, 2 * np.pi, seg, endpoint=False)
    hw = width / 2

    def spin(profile, colour, seg=seg):
        a = np.linspace(0, 2 * np.pi, seg, endpoint=False)
        prof = np.array(profile, float)
        P = np.stack([np.repeat(prof[:, 1:2], seg, 1), np.outer(prof[:, 0], np.sin(a)), np.outer(prof[:, 0], np.cos(a))], -1)
        p, t = grid(P, True)
        q, n, t = shaded(p, facing(p, t, lambda c: np.stack([c[:, 0] * 0 + 1, c[:, 1] * 0.02, c[:, 2] * 0.02], 1)), 34)
        put(colour, q, t, n)

    def put(colour, p, t, n):
        m = np.array([side, 1, 1])
        parts.all.append((colour, p * m + np.array([x, r, z]), n * m, t if side > 0 else t[:, ::-1]))

    R = r * rim
    spin([(r * 0.8, -hw), (r * 0.955, -hw), (r, -hw * 0.72), (r, hw * 0.72), (r * 0.985, hw * 0.9), (r * 0.94, hw), (r * 0.82, hw * 1.02), (R * 1.02, hw * 0.93)], 'rubber')
    spin([(R * 1.035, hw * 0.9), (R * 1.03, hw * 1.0), (R * 1.0, hw * 1.01), (R * 0.965, hw * 0.93)], colour)
    # The face, denser where the openings are, then cut
    rows = np.concatenate([np.linspace(0.0, 0.2, 3), np.linspace(0.30, 0.97, 8)])
    bow = lambda q: hw * 0.93 - dish * (1 - q ** 2) + dish * 0.7 * np.exp(-((q / 0.17) ** 4))
    face = 48
    a = np.linspace(0, 2 * np.pi, face, endpoint=False)
    P = np.stack([np.repeat(bow(rows)[:, None], face, 1), np.outer(rows * R, np.sin(a)), np.outer(rows * R, np.cos(a))], -1)
    p, t = grid(P, True)
    t = facing(p, t, lambda c: np.tile([1.0, 0, 0], (len(c), 1)))
    q, n, t = shaded(p, t, 60)
    s = Skin(q, n, t, colour)

    def openings(p, _):
        best = np.full(len(p), -1e9)
        for k in range(holes):
            b = 2 * np.pi * k / holes + np.pi / 2
            u, v = (p[:, 2] * np.cos(b) + p[:, 1] * np.sin(b)) / R, (-p[:, 2] * np.sin(b) + p[:, 1] * np.cos(b)) / R
            best = np.maximum(best, inside(hole, u, v))
        return best

    s.cut(openings, 'gone')
    edges = s.drop('gone')
    for c in set(s.c):
        put(c, s.p, s.t[s.c == c], s.n)
    e0, e1 = s.p[edges[:, 0]], s.p[edges[:, 1]]
    back = np.array([-width * 0.24, 0, 0])
    k = np.arange(len(edges))[:, None] * 4
    p = np.stack([e0, e1, e1 + back, e0 + back], 1).reshape(-1, 3)
    t = np.concatenate([k + [1, 0, 3], k + [1, 3, 2]])
    n = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])[: len(edges)]
    n = np.repeat(n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9), 4, 0)
    put(colour, p, t, n)
    # Brake disc and the dark behind it
    if disc:
        spin([(0.66 * R, hw * 0.05), (0.66 * R, hw * 0.16), (0.3 * R, hw * 0.16)], 'dark', 24)
    spin([(R * 0.99, hw * 0.9), (R * 0.97, -hw * 0.2), (0.001, -hw * 0.2)], 'black', 30)
    q = 0.072 * R
    for k in range(5):
        b = 2 * np.pi * k / 5 + 0.3
        e, t = egg((bow(0.2) + 0.001, np.sin(b) * R * 0.125, np.cos(b) * R * 0.125), (0.006, q * 0.36, q * 0.36), 6, 4)
        q2, n2, t2 = shaded(e, t)
        put(lug, q2, t2, n2)

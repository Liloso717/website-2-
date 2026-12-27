"""
Paints Biggs's own artwork onto his 3D model, for fit_biggs_body.py.

The model was made from a front picture of him, but its own texture is softer than that picture. This lines the
picture up with the model from the front and paints it back on at full quality. Hair the picture can't see (sides
and back) gets twisted-loc detail in the same colours. It also bakes the soft shading between his locs, under his
chin and so on.

Positions are in model space: 1 tall, feet at 0, facing +Z, his right at -X.
"""
import cv2
import numpy as np
from numba import njit
from scipy.interpolate import RBFInterpolator

VIEW = 2000  # The front view, in pixels. Covers x and y from -0.52 to 0.52 around his middle
SPAN = 1.04

# The same spots on the model (first pair, on a 1932 px view) and on his artwork (second pair, on a 1568 px wide copy)
SPOTS = '''966 45 795 132|893 180 715 270|1040 180 868 270|966 170 793 262|966 205 790 300|922 240 745 355|1008 240 838 355
966 245 792 357|966 268 792 388|966 285 792 404|966 320 795 456|900 285 720 400|1030 285 862 400|772 475 567 632
790 525 597 690|828 518 632 662|875 535 687 698|1050 518 880 680|1085 528 932 685|1140 500 993 660|1150 455 1010 605
966 440 795 595|895 492 723 665|1027 492 866 655|878 640 702 823|1050 648 886 823|905 385 715 520|1025 385 872 520
680 470 470 620|1252 470 1112 620|778 570 583 760|1155 565 1000 755|590 660 375 850|1340 660 1190 850|510 900 275 1125
1425 900 1305 1125|562 1025 330 1283|1370 1025 1250 1283|508 1097 275 1368|1425 1097 1310 1368|802 815 607 1040
1130 815 978 1040|970 880 812 1110|970 925 808 1168|745 1175 540 1465|1188 1170 1042 1465|966 1085 790 1350
948 1195 770 1490|985 1195 812 1485|850 1330 650 1640|1090 1330 925 1640|753 1610 555 1950|850 1610 664 1950
1082 1612 920 1948|1180 1612 1030 1948|750 1890 565 2300|1185 1890 1020 2300|700 1830 487 2240|1232 1830 1095 2240
860 1830 672 2180|1072 1830 905 2180|746 1480 545 1800|1187 1480 1037 1800|883 1500 695 1800|1050 1500 887 1800
828 210 640 300|1105 215 943 330'''


@njit(cache=False)
def raster(q, depth, tri, w, h, grow):
    """Which triangle covers each pixel, nearest first, and where in it. `grow` widens each triangle a hair"""
    who = np.full((h, w), -1, np.int32)
    bary = np.zeros((h, w, 3), np.float32)
    z = np.full((h, w), -1e9, np.float32)
    for t in range(len(tri)):
        a, b, c = tri[t]
        ax, ay, bx, by, cx, cy = q[a, 0], q[a, 1], q[b, 0], q[b, 1], q[c, 0], q[c, 1]
        d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(d) < 1e-9:
            continue
        x0, x1 = max(0, int(np.floor(min(ax, bx, cx))) - 1), min(w - 1, int(np.ceil(max(ax, bx, cx))) + 1)
        y0, y1 = max(0, int(np.floor(min(ay, by, cy))) - 1), min(h - 1, int(np.ceil(max(ay, by, cy))) + 1)
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                u = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / d
                v = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / d
                s = 1 - u - v
                if u < -grow or v < -grow or s < -grow:
                    continue
                zz = u * depth[a] + v * depth[b] + s * depth[c]
                if zz > z[y, x]:
                    z[y, x] = zz
                    who[y, x] = t
                    bary[y, x, 0], bary[y, x, 1], bary[y, x, 2] = u, v, s
    return who, bary, z


def front_px(p):
    return np.stack([(p[..., 0] + SPAN / 2) / SPAN * VIEW, (0.5 + SPAN / 2 - p[..., 1]) / SPAN * VIEW], -1)


def sample(img, xy):
    """Smooth lookup at pixel positions (n, 2)"""
    n = len(xy)
    wide = 4096
    pad = -n % wide
    m = np.concatenate([xy, np.zeros((pad, 2))]).astype(np.float32).reshape(-1, wide, 2)
    out = cv2.remap(img, m[:, :, 0], m[:, :, 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    return out.reshape(len(m) * wide, -1)[:n]


def line_up(art, look):
    """Bends the artwork (RGB) until it sits exactly on the model's front view. Returns where each view pixel looks"""
    s = np.array([[float(v) for v in r.split()] for r in SPOTS.replace('\n', '|').split('|')])
    fit = RBFInterpolator(s[:, :2] * VIEW / 1932, s[:, 2:] * art.shape[1] / 1568, kernel='thin_plate_spline', smoothing=3)
    g = np.stack(np.meshgrid(np.arange(0, VIEW + 1, 20), np.arange(0, VIEW + 1, 20)), -1).reshape(-1, 2).astype(float)
    k = VIEW // 20 + 1
    where = cv2.resize(fit(g).reshape(k, k, 2).astype(np.float32), (k * 20, k * 20), interpolation=cv2.INTER_CUBIC)[10:10 + VIEW, 10:10 + VIEW]
    warp = lambda m: cv2.remap(art, m[:, :, 0], m[:, :, 1], cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE)
    tone = lambda a: cv2.createCLAHE(2.0, (12, 12)).apply(cv2.cvtColor(a, cv2.COLOR_RGB2LAB)[:, :, 0])
    gx, gy = np.meshgrid(np.arange(VIEW, dtype=np.float32), np.arange(VIEW, dtype=np.float32))
    for _ in range(2):
        flow = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
        flow.setFinestScale(1)
        flow.setPatchSize(12)
        flow.setVariationalRefinementIterations(8)
        flow.setVariationalRefinementAlpha(40)
        flow.setVariationalRefinementGamma(20)
        f = cv2.GaussianBlur(flow.calc(tone(look), tone(warp(where)), None), (0, 0), 5)
        where = cv2.remap(where, gx + f[:, :, 0], gy + f[:, :, 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    return warp(where)


@njit(cache=False)
def _hash(i, j, k):
    n = (i * 73856093) ^ (j * 19349663) ^ (k * 83492791)
    n = (n ^ (n >> 13)) * 1274126177
    return ((n ^ (n >> 16)) & 0xFFFF) / 65535.0


@njit(cache=False)
def _noise(x, y, z):
    i, j, k = int(np.floor(x)), int(np.floor(y)), int(np.floor(z))
    a, b, c = x - i, y - j, z - k
    a, b, c = a * a * (3 - 2 * a), b * b * (3 - 2 * b), c * c * (3 - 2 * c)
    t = 0.0
    for di in range(2):
        for dj in range(2):
            for dk in range(2):
                w = (a if di else 1 - a) * (b if dj else 1 - b) * (c if dk else 1 - c)
                t += w * _hash(i + di, j + dj, k + dk)
    return t


@njit(cache=False)
def _loc(px, py, pz, mx, my, mz):
    # Down along the loc, across it, and straight out from his head
    tx, ty, tz = my * mx, my * my - 1, my * mz
    lt = np.sqrt(tx * tx + ty * ty + tz * tz)
    if lt < 0.15:
        k0 = px * mx - 0.3 * my + pz * mz
        tx, ty, tz = px - mx * k0, -0.3 - my * k0, pz - mz * k0
        lt = np.sqrt(tx * tx + ty * ty + tz * tz) + 1e-9
    tx, ty, tz = tx / lt, ty / lt, tz / lt
    bx, by, bz = my * tz - mz * ty, mz * tx - mx * tz, mx * ty - my * tx
    r = np.sqrt(px * px + pz * pz) + 1e-6
    ang = np.arctan2(px, pz)
    side = np.arctan2((mx * pz - mz * px) / r, max(0.05, (mx * px + mz * pz) / r))
    own = _noise(ang * 9 + 40, py * 5 + 9, 3.3) * 3.0
    turn = py / 0.0088 + side * 0.36 + own + 0.30 * _noise(px * 160, py * 160, pz * 160)
    k = int(np.floor(turn))
    f = turn - k
    high = np.sqrt(max(0.0, 1 - (2 * f - 1) ** 2))
    red = _hash(k, int(np.floor(ang * 7 + 50 + own)), 5)
    patch = _noise(px * 38 + 7, py * 30, pz * 38 + 3)
    tone = min(1.0, max(0.0, (0.75 if k % 2 == 0 else 0.0) * 0.55 + red * 0.40 + (patch - 0.62) * 1.5))
    # Fine hairs run along the twist
    dx, dy, dz = tx * 0.70 + bx * 0.71, ty * 0.70 + by * 0.71, tz * 0.70 + bz * 0.71
    s = 0.0
    for q in range(-4, 5):
        s += _noise((px + dx * q * 0.0006) * 1300, (py + dy * q * 0.0006) * 1300, (pz + dz * q * 0.0006) * 1300)
    return tone, high, (s / 9 - 0.5) * 4


@njit(cache=False)
def locs(P, N):
    """Twisted strands for every hair pixel: colour (0 dark .. 1 red), height of the twist, and fine hairs"""
    out = np.zeros((3, len(P)))
    for i in range(len(P)):
        out[0, i], out[1, i], out[2, i] = _loc(P[i, 0], P[i, 1], P[i, 2], N[i, 0], N[i, 1], N[i, 2])
    return out


def shade(P, N, verts, tri, turns=110, size=900):
    """How open to the sky each spot is, 0 to 1, from looking at him from many sides"""
    k = np.arange(turns) + 0.5
    el, az = np.arccos(1 - 1.86 * k / turns), np.pi * (1 + 5 ** 0.5) * k  # mostly from above
    total, seen = np.zeros(len(P), np.float32), np.zeros(len(P), np.float32)
    for e, a in zip(el, az):
        d = np.array([np.sin(e) * np.cos(a), np.cos(e), np.sin(e) * np.sin(a)])
        u = np.cross(d, [0, 1, 0.013])
        u /= np.linalg.norm(u)
        v = np.cross(d, u)
        mid = np.array([0, 0.5, 0])
        scale = size / 1.24
        flat = lambda p: np.stack([(p - mid) @ u * scale + size / 2, (p - mid) @ v * scale + size / 2], 1)
        _, _, z = raster(flat(verts), (verts - mid) @ d, tri, size, size, 0.0)
        cos = N @ d
        q = flat(P + N * 0.0025)
        i = np.clip(np.round(q).astype(int), 0, size - 1)
        free = (P - mid) @ d + 0.004 >= z[i[:, 1], i[:, 0]]
        w = np.clip(cos, 0, None)
        total += w
        seen += w * free
    return seen / np.maximum(total, 1e-6)


def pack(uv, tri, want, size):
    """
    Gives a set of triangles their own picture. Pieces keep their direction, so surface detail still lines up.
    `want` is how much bigger each vertex's piece should be. Returns new UVs (pixels) and how much each piece grew.
    """
    import scipy.sparse as sp
    from scipy.sparse.csgraph import connected_components
    n = len(uv)
    m = sp.coo_matrix((np.ones(tri.size), (tri.ravel(), np.roll(tri, 1, 1).ravel())), (n, n))
    _, piece = connected_components(m, directed=False)
    used = np.unique(piece[np.unique(tri)])
    boxes = []
    for c in used:
        v = np.where(piece == c)[0]
        boxes.append((v, uv[v].min(0), uv[v].max(0) - uv[v].min(0), np.median(want[v])))
    lo, hi = 0.05, 4.0
    best = None
    for _ in range(18):
        k = (lo + hi) / 2
        dims = np.array([np.ceil(b[2] * b[3] * k) + 6 for b in boxes]).astype(int)
        spots = _fit(dims, size)
        if spots is None:
            hi = k
        else:
            lo, best = k, (k, spots)
    k, spots = best
    out, grown = np.zeros((n, 2)), np.ones(n)
    for (v, base, _, w), s in zip(boxes, spots):
        out[v] = (uv[v] - base) * w * k + s + 3
        grown[v] = w * k
    return out, grown


def _fit(dims, size):
    """Places boxes against a skyline, tallest first"""
    if dims.max() > size:
        return None
    sky = np.zeros(size, int)
    spots = np.zeros((len(dims), 2), int)
    for i in np.argsort(-dims[:, 1] * 4096 - dims[:, 0]):
        w, h = dims[i]
        tops = np.lib.stride_tricks.sliding_window_view(sky, w).max(1)
        x = int(np.argmin(tops))
        if tops[x] + h > size:
            return None
        spots[i] = x, tops[x]
        sky[x:x + w] = tops[x] + h
    return spots


def fill(img, have):
    """Spreads the edge colours into the empty gaps, so seams never show"""
    _, idx = cv2.distanceTransformWithLabels((~have).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    ys, xs = np.nonzero(have)
    order = np.zeros(idx.max() + 1, int)
    order[idx[ys, xs]] = np.arange(len(ys))
    near = order[idx]
    return img[ys[near], xs[near]]

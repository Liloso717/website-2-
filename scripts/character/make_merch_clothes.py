"""
Makes 3D clothes that fit Biggs, one for each Printful blank sold in the shop.

    python3 scripts/character/fit_biggs_body.py model.glb public/assets/biggs-3d/body.glb fit.npz
    python3 scripts/character/make_merch_clothes.py fit.npz public/assets/biggs-3d/merch.glb

Each piece is shaped over his body with room to spare, then lined up with the shop photo of that blank, so the
site only has to put the product's own front and back photos on it. A new product on a blank listed in PHOTOS
fits with no extra work: the photo's file name says which blank and which side it shows.

Names in the file:  <piece>|<photo name>   e.g.  tee|unisex-classic-tee:front
Units are the model's own: 1 = his height. Needs numpy, scipy, numba, opencv and Pillow.
"""
import io
import json
import struct
import sys

import cv2
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.spatial import ConvexHull, cKDTree

sys.path.insert(0, __file__.rsplit('/', 1)[0])
import paint_art

fit = np.load(sys.argv[1])
OUT = sys.argv[2]
P, LAB, W, NAMES, BIND = fit['P'], fit['label'], fit['W'], list(fit['names']), fit['bind']
ID = {n: i for i, n in enumerate(NAMES)}
x, y, z = P.T
is_ = lambda *n: np.isin(LAB, [ID[k] for k in n])
smooth = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
lerp = lambda a, b, t: a + (b - a) * t

chain = ((np.abs(x) < 0.062) & (z > 0.082) & (y > 0.68)) | ((y > 0.772) & (np.abs(x) < 0.085) & (z > 0.0))
buckle = (np.abs(x) < 0.05) & (z > 0.08) & (y > 0.51) & (y < 0.605)
TORSO = is_('Torso', 'Pelvis', 'LegL', 'LegR') & ~chain & ~buckle & (np.abs(x) < 0.125)
ZC = 0.008


def hull_radius(pts, angles):
    """How far the outline of these points reaches in each direction, from the middle"""
    h = pts[ConvexHull(pts).vertices]
    d = np.stack([np.cos(angles), np.sin(angles)], 1)
    e = np.roll(h, -1, 0) - h
    n = np.stack([e[:, 1], -e[:, 0]], 1)
    k = (n * h).sum(1)
    dn = d @ n.T
    with np.errstate(divide='ignore', invalid='ignore'):
        t = np.where(dn > 1e-9, k / dn, np.inf)
    return t.min(1)


# ---------------------------------------------------------------- where things sit in each shop photo
# Photos are square. Numbers are out of 900. Rows run from the hem up: hem, armpit, shoulder tip, side of the neck.
# A row is (y, left, middle, right), or three (x, y) points when the shirt is turned.
# Sleeves run shoulder to cuff: (outer edge x, y, inner edge x, y).
def row(yy, a, b, c):
    return [(a, yy), (b, yy), (c, yy)]


def mirror(s):
    return [(900 - a, b, 900 - c, d) for a, b, c, d in s]


TOPS = {
    'unisex-classic-tee:front': dict(
        rows=[row(864, 236, 450, 673), row(425, 237, 450, 662), row(120, 205, 452, 690), row(40, 362, 453, 545)], dip=94,
        left=[(196, 135, 238, 402), (108, 376, 236, 417)], right=[(702, 140, 662, 402), (817, 378, 664, 424)]),
    'unisex-classic-tee:back': dict(
        rows=[row(868, 241, 446, 650), row(425, 239, 446, 645), row(125, 212, 450, 690), row(32, 372, 446, 522)], dip=40,
        left=[(196, 140, 240, 395), (131, 382, 236, 408)], right=[(702, 150, 648, 402), (787, 370, 650, 426)]),
    'mens-fitted-long-sleeve-shirt:front': dict(
        rows=[row(790, 226, 452, 680), row(345, 219, 452, 684), row(122, 242, 452, 658), row(76, 362, 452, 540)], dip=172,
        left=[(240, 122, 217, 335), (92, 250, 168, 392), (28, 515, 128, 442), (118, 722, 202, 706)],
        right=[(660, 122, 686, 335), (776, 236, 732, 395), (854, 514, 770, 445), (793, 746, 704, 730)]),
    'mens-fitted-long-sleeve-shirt:back': dict(
        rows=[row(790, 227, 452, 678), row(345, 222, 452, 680), row(120, 245, 452, 656), row(72, 380, 452, 522)], dip=80,
        left=[(243, 120, 220, 338), (80, 268, 160, 396), (17, 498, 112, 430), (124, 684, 204, 652)],
        right=[(658, 120, 682, 338), (822, 268, 742, 398), (882, 498, 786, 430), (770, 690, 696, 648)]),
    'unisex-knitted-quarter-zip-sweater:front': dict(
        rows=[row(786, 243, 450, 657), row(345, 240, 450, 664), row(165, 226, 450, 674), row(98, 342, 450, 558)], dip=172,
        left=[(216, 165, 240, 340), (134, 440, 232, 500), (84, 745, 215, 690), (80, 842, 154, 842)],
        right=[(684, 165, 660, 340), (766, 440, 668, 500), (818, 745, 690, 690), (820, 842, 746, 842)],
        collar=[[(392, 64), (450, 108), (508, 64)], [(345, 98), (450, 170), (556, 98)]]),
    'unisex-knitted-quarter-zip-sweater:back': dict(
        rows=[row(786, 243, 450, 657), row(345, 240, 450, 664), row(165, 226, 450, 674), row(98, 342, 450, 558)], dip=126,
        left=[(216, 165, 240, 340), (134, 440, 232, 500), (84, 745, 215, 690), (80, 842, 154, 842)],
        right=[(684, 165, 660, 340), (766, 440, 668, 500), (818, 745, 690, 690), (820, 842, 746, 842)],
        collar=[[(396, 56), (450, 58), (505, 56)], [(342, 92), (450, 124), (558, 92)]]),
    'all-over-print-boxy-football-jersey:front': dict(
        rows=[row(862, 179, 450, 721), row(500, 178, 450, 722), row(150, 165, 450, 750), row(42, 345, 450, 556)], dip=140,
        left=[(158, 146, 178, 470), (16, 392, 173, 502)], right=[(757, 146, 724, 470), (884, 390, 727, 502)]),
    'all-over-print-boxy-football-jersey:back': dict(
        rows=[row(862, 179, 450, 721), row(500, 178, 450, 722), row(150, 150, 450, 758), row(40, 350, 450, 560)], dip=62,
        left=[(145, 150, 178, 470), (18, 390, 174, 500)], right=[(765, 150, 724, 470), (882, 390, 728, 500)]),
    # The same blank, photographed flat
    'all-over-print-boxy-football-jersey-flat:front': dict(
        rows=[row(746, 160, 447, 734), row(428, 163, 447, 732), row(182, 220, 447, 682), row(146, 352, 447, 545)], dip=272,
        left=[(212, 182, 206, 395), (18, 244, 122, 442)], right=[(686, 182, 694, 395), (879, 244, 823, 442)]),
    'all-over-print-boxy-football-jersey-flat:back': dict(
        rows=[row(746, 160, 447, 734), row(428, 163, 447, 732), row(182, 220, 447, 682), row(146, 352, 447, 545)], dip=166,
        left=[(212, 182, 206, 395), (18, 244, 122, 442)], right=[(686, 182, 694, 395), (879, 244, 823, 442)]),
    'all-over-print-premium-basketball-jersey:front': dict(
        rows=[[(255, 852), (372, 855), (602, 855)], [(255, 345), (374, 350), (600, 368)],
              [(288, 160), (385, 125), (548, 95)], [(345, 98), (425, 70), (500, 40)]], dip=158),
    'all-over-print-premium-basketball-jersey:back': dict(
        rows=[[(256, 832), (393, 858), (603, 858)], [(256, 330), (400, 345), (600, 368)],
              [(290, 152), (415, 112), (556, 98)], [(366, 68), (440, 55), (520, 62)]], dip=62),
    'all-over-print-recycled-hockey-fan-jersey:right-front': dict(
        rows=[[(296, 790), (500, 838), (638, 782)], [(320, 420), (515, 420), (656, 412)],
              [(332, 172), (522, 175), (674, 175)], [(410, 62), (525, 90), (560, 100)]], dip=166,
        left=[(300, 105, 322, 335), (190, 330, 312, 440), (178, 520, 296, 590), (176, 850, 268, 842)],
        right=[(676, 140, 664, 330), (706, 330, 658, 430), (722, 500, 664, 560), (764, 735, 692, 712)]),
    'all-over-print-recycled-hockey-fan-jersey:left-back': dict(
        rows=[[(304, 785), (472, 852), (642, 825)], [(318, 420), (510, 410), (664, 415)],
              [(318, 155), (508, 145), (694, 180)], [(420, 58), (500, 50), (560, 75)]], dip=62,
        left=[(276, 112, 316, 330), (212, 300, 318, 440), (176, 480, 305, 560), (156, 768, 224, 782)],
        right=[(690, 175, 676, 340), (722, 340, 668, 440), (724, 500, 652, 560), (716, 722, 650, 690)]),
}

# Bottoms: waist, crotch and hem for the leg on the left of the photo and the one on the right: (outer x, y, inner x, y)
BOTTOMS = {
    'all-over-print-unisex-athletic-long-shorts:front': dict(
        left=[(255, 130, 450, 180), (100, 495, 446, 572), (56, 650, 413, 754)],
        right=[(645, 130, 450, 180), (800, 495, 450, 572), (846, 650, 487, 754)]),
    'all-over-print-unisex-athletic-long-shorts:back': dict(
        left=[(256, 130, 450, 168), (102, 490, 440, 585), (52, 638, 403, 755)],
        right=[(648, 130, 450, 168), (802, 490, 444, 585), (847, 640, 487, 755)]),
    'all-over-print-recycled-unisex-mesh-shorts:front': dict(
        left=[(243, 165, 444, 205), (95, 530, 440, 640), (56, 690, 430, 774)],
        right=[(652, 155, 446, 205), (808, 530, 443, 640), (853, 682, 469, 775)]),
    'all-over-print-recycled-unisex-mesh-shorts:back': dict(
        left=[(247, 148, 440, 162), (92, 530, 440, 620), (54, 686, 405, 776)],
        right=[(640, 148, 440, 162), (806, 530, 444, 620), (846, 686, 497, 776)]),
    'all-over-print-recycled-unisex-mesh-shorts:left-front': dict(
        left=[(212, 118, 338, 140), (184, 560, 352, 560), (182, 758, 392, 800)],
        right=[(664, 125, 338, 140), (696, 560, 352, 560), (690, 840, 408, 825)]),
    'all-over-print-recycled-unisex-mesh-shorts:right-back': dict(
        left=[(246, 82, 298, 95), (188, 560, 296, 600), (184, 764, 362, 795)],
        right=[(640, 108, 300, 95), (636, 560, 300, 600), (636, 835, 378, 852)]),
    'all-over-print-unisex-wide-leg-pants:front': dict(
        left=[(327, 24, 450, 46), (220, 455, 453, 458), (177, 834, 376, 871)],
        right=[(576, 24, 450, 46), (684, 455, 457, 458), (728, 834, 531, 868)]),
    'all-over-print-unisex-wide-leg-pants:back': dict(
        left=[(320, 22, 446, 30), (228, 455, 447, 458), (184, 838, 381, 868)],
        right=[(576, 22, 446, 30), (686, 455, 452, 458), (743, 828, 552, 872)]),
    'all-over-print-boxer-briefs:front': dict(
        left=[(150, 165, 450, 200), (106, 560, 446, 604), (96, 736, 412, 740)],
        right=[(738, 165, 450, 200), (795, 560, 452, 604), (799, 736, 492, 740)]),
    'all-over-print-boxer-briefs:back': dict(
        left=[(174, 180, 450, 158), (118, 560, 440, 604), (114, 738, 382, 741)],
        right=[(722, 180, 450, 158), (776, 560, 456, 604), (777, 738, 514, 735)]),
}

# How each blank is cut. ease = room between cloth and body, hang = how fast it may narrow below the chest
CUTS = {
    'tee': dict(ease=0.011, hang=0.07, hem=0.492, sleeve=0.150, cuff=0.013, xs=0.114, photos=['unisex-classic-tee:front', 'unisex-classic-tee:back']),
    'fitted-long': dict(ease=0.007, hang=0.30, hem=0.492, sleeve=0.283, cuff=0.007, xs=0.112,
                        photos=['mens-fitted-long-sleeve-shirt:front', 'mens-fitted-long-sleeve-shirt:back']),
    'quarter-zip': dict(ease=0.012, hang=0.12, hem=0.515, sleeve=0.280, cuff=0.008, xs=0.113, collar=0.030, rib=True,
                        photos=['unisex-knitted-quarter-zip-sweater:front', 'unisex-knitted-quarter-zip-sweater:back']),
    'football': dict(ease=0.016, hang=0.03, hem=0.505, sleeve=0.160, cuff=0.019, xs=0.116, photos=[
        'all-over-print-boxy-football-jersey:front', 'all-over-print-boxy-football-jersey:back',
        'all-over-print-boxy-football-jersey-flat:front', 'all-over-print-boxy-football-jersey-flat:back']),
    'basketball': dict(ease=0.010, hang=0.06, hem=0.490, xs=0.088, photos=[
        'all-over-print-premium-basketball-jersey:front', 'all-over-print-premium-basketball-jersey:back']),
    'hockey': dict(ease=0.018, hang=0.03, hem=0.485, sleeve=0.285, cuff=0.016, xs=0.115, photos=[
        'all-over-print-recycled-hockey-fan-jersey:right-front', 'all-over-print-recycled-hockey-fan-jersey:left-back']),
}
LEGS = {
    'athletic-shorts': dict(ease=0.010, hem=0.330, flare=0.080, photos=[
        'all-over-print-unisex-athletic-long-shorts:front', 'all-over-print-unisex-athletic-long-shorts:back']),
    'mesh-shorts': dict(ease=0.010, hem=0.318, flare=0.080, photos=[f'all-over-print-recycled-unisex-mesh-shorts:{s}' for s in ('front', 'back', 'left-front', 'right-back')]),
    'wide-pants': dict(ease=0.010, hem=0.050, flare=0.078, photos=['all-over-print-unisex-wide-leg-pants:front', 'all-over-print-unisex-wide-leg-pants:back']),
    'boxers': dict(ease=0.0045, hem=0.372, flare=0.0, photos=['all-over-print-boxer-briefs:front', 'all-over-print-boxer-briefs:back']),
}

SHOULDER, ELBOW, WRIST = (0.115, 0.775, -0.015), (0.172, 0.650, -0.028), (0.228, 0.543, 0.019)
Y_AP, Y_SH, Y_NK = 0.706, 0.800, 0.846
meshes = {}


def emit(name, grid, uv, weights, flip):
    """A sheet of points (rows, columns) as triangles"""
    r, c = grid.shape[:2]
    i = np.arange(r * c).reshape(r, c)
    a, b, d, e = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, :-1].ravel(), i[1:, 1:].ravel()
    t = np.concatenate([np.c_[a, b, e], np.c_[a, e, d]])
    if flip:
        t = t[:, ::-1]
    m = meshes.setdefault(name, dict(p=[], uv=[], w=[], t=[], n=0))
    m['p'].append(grid.reshape(-1, 3))
    m['uv'].append(np.clip(uv.reshape(-1, 2) / 900, 0.004, 0.996))
    m['w'].append(weights.reshape(r * c, -1))
    m['t'].append(t + m['n'])
    m['n'] += r * c


def weigh(grid, allow, leg_share=1.0, rounds=5):
    """Moves with the nearest skin, evened out so the cloth bends softly"""
    tree = cKDTree(P[allow])
    src = W[allow]
    d, j = tree.query(grid.reshape(-1, 3), k=8)
    k = 1 / (d + 0.004) ** 2
    w = (src[j] * k[:, :, None]).sum(1) / k.sum(1, keepdims=True)
    if leg_share < 1:
        legs = [ID[n] for n in ('LegL', 'LegR', 'ShinL', 'ShinR')]
        lost = w[:, legs].sum(1) * (1 - leg_share)
        w[:, legs] *= leg_share
        w[:, ID['Pelvis']] += lost
    w = w.reshape(*grid.shape[:2], -1)
    for _ in range(rounds):
        q = np.pad(w, ((1, 1), (1, 1), (0, 0)), 'edge')
        w = (q[:-2, 1:-1] + q[2:, 1:-1] + q[1:-1, :-2] + q[1:-1, 2:] + 2 * w) / 6
    return w


def across(u):
    """Position across a photo for a fraction around the body: between wrapped and seen from the front"""
    return 0.55 * u + 0.45 * np.sin(u * np.pi / 2)


def photo_row(rows, level):
    k = int(min(max(np.floor(level), 0), len(rows) - 2))
    f = level - k
    return [(lerp(np.array(a, float), np.array(b, float), f)) for a, b in zip(rows[k], rows[k + 1])]


def at_row(rows, level, s):
    L, C, R = photo_row(rows, level)
    return lerp(C, L, -s) if s < 0 else lerp(C, R, s)


def folds(shape, seed, size):
    rng = np.random.default_rng(seed)
    r, c = shape
    a = np.linspace(0, np.pi, c)
    out = np.zeros(shape)
    for n in (3, 5, 7):
        out += np.sin(a * n + rng.uniform(0, 6)) / n
    return out[:1].repeat(r, 0) * size


# ---------------------------------------------------------------- tops
NC, NL, NU, NS, NA = 27, 17, 13, 17, 13
ang = np.linspace(0, np.pi, NC)
ys_all = np.linspace(0.47, Y_AP, 48)


def body_ring(side):
    """Reach of his torso, for each height (low to high) and direction"""
    dirs = np.arctan2(np.sin(ang) * side, -np.cos(ang) * side)
    out = []
    for v in ys_all:
        m = TORSO & (np.abs(y - v) < 0.013)
        out.append(hull_radius(np.c_[x[m], z[m] - ZC], dirs))
    return dirs, np.array(out)


top_pts = P[(TORSO & (y > Y_AP - 0.03) & (y < 0.832)) | (is_('ArmL', 'ArmR') & (np.abs(x) < 0.130) & (y > 0.755))]

for piece, cut in CUTS.items():
    xs, ease = cut['xs'], cut['ease']
    sleeved = 'sleeve' in cut
    hull = ConvexHull(top_pts[np.abs(top_pts[:, 0]) < xs])
    eq = hull.equations
    O = np.array([0, Y_AP, ZC])

    def cast(d):
        dn = d @ eq[:, :3].T
        k = -(eq[:, :3] @ O + eq[:, 3])
        with np.errstate(divide='ignore', invalid='ignore'):
            return np.where(dn > 1e-9, k / dn, np.inf).min(-1)

    for photo in cut['photos']:
        spec = TOPS[photo]
        side = -1 if photo.endswith('back') else 1
        rows = spec['rows']
        dirs, reach = body_ring(side)
        ys = ys_all[ys_all >= cut['hem'] - 1e-6]
        reach = reach[ys_all >= cut['hem'] - 1e-6]
        reach = reach + 0.008 * smooth(0.625, 0.575, ys)[:, None]  # room for whatever he wears below
        G = np.zeros_like(reach)
        belly = 1 - 0.55 * np.sin(ang) ** 6  # cloth rests on the middle of the chest
        G[-1] = reach[-1] + ease * belly
        for i in range(len(ys) - 2, -1, -1):
            G[i] = np.maximum(reach[i] + ease * belly, G[i + 1] - cut['hang'] * (ys[1] - ys[0]))
        if cut.get('rib'):
            pull = smooth(cut['hem'] + 0.045, cut['hem'], ys)[:, None]
            G = lerp(G, reach + 0.006, pull * 0.8)
        G += folds(G.shape, 3 if side > 0 else 4, 0.0016)[:, :] * smooth(0.66, 0.52, ys)[:, None] * np.sin(ang)
        pick = np.linspace(0, len(ys) - 1, NL).round().astype(int)
        low_y, low = ys[pick], G[pick]
        hd = np.stack([np.cos(dirs), np.zeros(NC), np.sin(dirs)], 1)
        lower = O * [1, 0, 1] + hd[None] * low[:, :, None]
        lower[:, :, 1] = low_y[:, None]

        # Up over the shoulders to the neckline. Where the neckline sits comes from the photo
        level_y = lambda py: np.interp(-py, [-rows[2][1][1], -rows[3][1][1]], [Y_SH, Y_NK])
        half = abs(rows[3][2][0] - rows[3][0][0]) / abs(rows[2][2][0] - rows[2][0][0])
        wn = max(xs * half, 0.043)
        dip_y = float(np.clip(np.interp(-spec['dip'], [-rows[1][1][1], -rows[2][1][1], -rows[3][1][1]], [Y_AP, Y_SH, Y_NK]), 0.752, 0.836))
        phis = np.linspace(0, np.pi / 2, 240)
        mid = np.stack([np.zeros(240), np.sin(phis), np.cos(phis) * side], 1)
        surf = O + mid * (cast(mid)[:, None] + ease)
        zn = abs(surf[np.argmax(surf[:, 1] >= dip_y) if (surf[:, 1] >= dip_y).any() else 200, 2] - ZC)
        zn = max(zn, 0.030)
        upper = np.zeros((NU, NC, 3))
        for c in range(NC):
            dd = np.outer(np.cos(phis), hd[c]) + np.outer(np.sin(phis), [0, 1, 0])
            s0 = O + dd * (cast(dd)[:, None] + ease)
            start = lower[-1, c]
            mixv = smooth(0, 0.55, phis / (np.pi / 2))[:, None]
            s0 = lerp(s0 + (start - s0[0]), s0, mixv)
            plan = np.hypot(s0[:, 0] / wn, (s0[:, 2] - ZC) / zn)
            stop = np.argmax(plan <= 1) if (plan <= 1).any() else 239
            stop = max(stop, 12)
            path = s0[: stop + 1]
            ln = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]
            q = np.linspace(0, ln[-1], NU)
            upper[:, c] = np.stack([np.interp(q, ln, path[:, k]) for k in range(3)], 1)
        for _ in range(2):
            upper[1:-1, 1:-1] = (upper[1:-1, :-2] + 2 * upper[1:-1, 1:-1] + upper[1:-1, 2:]) / 4
        grid = np.concatenate([lower, upper[1:]])
        R = len(grid)

        arc = np.r_[0, np.cumsum(np.linalg.norm(np.diff(lower[-1], axis=0), axis=1))]
        mid_arc = arc[NC // 2]
        wrap = np.where(arc <= mid_arc, arc / mid_arc - 1, (arc - mid_arc) / (arc[-1] - mid_arc))
        uv = np.zeros((R, NC, 2))
        for i in range(NL):
            lv = np.interp(grid[i, 0, 1], [cut['hem'], Y_AP], [0, 1])
            for c in range(NC):
                uv[i, c] = at_row(rows, lv, across(wrap[c]) * 0.985)
        # Above the chest: follow the cloth up to the neckline, keeping below the shoulder seam in the photo
        for c in range(NC):
            line = grid[NL - 1:, c]
            ln = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]
            ln /= ln[-1]
            e = np.clip(line[-1, 0] * side / wn, -1, 1)
            for i, f in enumerate(ln):
                wide = np.interp(f, [0, 0.6, 1], [xs, xs, wn])
                k = smooth(0, 0.35, f)
                sx = lerp(across(wrap[c]), np.clip(line[i, 0] * side / wide, -1, 1), k) * 0.985
                px = at_row(rows, 1 + 1.0 * smooth(0, 0.75, f) + smooth(0.75, 1, f), sx)
                y0 = at_row(rows, 1, sx)[1]
                y1 = lerp(spec['dip'], at_row(rows, 3, e)[1], abs(e) ** 2.2)
                seam_y = np.interp(abs(sx), [0, 1], [at_row(rows, 3, np.sign(e) or 1)[1], at_row(rows, 2, np.sign(sx) or 1)[1]])
                yy = lerp(y0, y1, f)
                uv[NL - 1 + i, c] = (px[0], max(yy, seam_y + 3))
        allow = TORSO | is_('ArmL', 'ArmR')
        wts = weigh(grid, allow, 0.35)
        if sleeved:
            emit(f'{piece}|{photo}', grid, uv, wts, side < 0)
        else:
            # Sleeveless: the armhole is cut out of the sides
            hole = lambda g: ((np.abs(g[..., 0]) - 0.118) / 0.047) ** 2 + ((g[..., 1] - 0.765) / 0.062) ** 2
            for _ in range(3):
                h = hole(grid)
                near = (h < 1) & (h > 0.55)
                v = np.stack([(np.abs(grid[..., 0]) - 0.118) * np.sign(grid[..., 0]), grid[..., 1] - 0.765], -1)
                f = np.where(near, 1 / np.sqrt(np.maximum(h, 1e-6)), 1)
                grid[..., 0] = np.where(near, np.sign(grid[..., 0]) * 0.118 + v[..., 0] * f, grid[..., 0])
                grid[..., 1] = np.where(near, 0.765 + v[..., 1] * f, grid[..., 1])
            emit(f'{piece}|{photo}', grid, uv, wts, side < 0)
            m = meshes[f'{piece}|{photo}']
            t = m['t'][-1]
            inside = hole(m['p'][-1])[t - (m['n'] - R * NC)].min(1) < 0.93
            m['t'][-1] = t[~inside]

        # Collar standing up from the neckline
        if 'collar' in spec:
            base = grid[-1]
            NK = 5
            col = np.zeros((NK, NC, 3))
            for i, f in enumerate(np.linspace(0, 1, NK)):
                col[i] = base
                col[i, :, 0] *= 1 - 0.10 * f
                col[i, :, 2] = ZC + (base[:, 2] - ZC) * (1 - 0.16 * f)
                col[i, :, 1] += cut['collar'] * f * (1 if side < 0 else 0.92)
            top, bot = [np.array(v, float) for v in spec['collar']]
            cu = np.zeros((NK, NC, 2))
            for i, f in enumerate(np.linspace(0, 1, NK)):
                for c in range(NC):
                    s = np.clip(base[c, 0] * side / max(abs(base[:, 0]).max(), 1e-6), -1, 1) * 0.97
                    pt = lambda q: lerp(q[1], q[0], -s) if s < 0 else lerp(q[1], q[2], s)
                    cu[i, c] = lerp(pt(bot), pt(top), 0.04 + f * 0.9)
            emit(f'{piece}|{photo}', col, cu, weigh(col, TORSO | is_('Head') & ~is_('Locs'), rounds=2), side < 0)

        # Sleeves
        if sleeved:
            for s_arm, S in ((-1, 'L'), (1, 'R')):
                on_left = (s_arm < 0) == (side > 0)
                st = np.array(spec['left' if on_left else 'right'], float)
                to = lambda p: np.array([p[0] * s_arm, p[1], p[2]])
                line = np.array([to((0.086, 0.772, -0.010)), to((0.128, 0.748, -0.018)), to(ELBOW), to(WRIST), to((0.238, 0.505, 0.030))])
                ln = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]
                sl = np.linspace(0, cut['sleeve'], NS)
                fine = np.linspace(0, ln[-1], 200)
                cen = np.stack([np.interp(fine, ln, line[:, k]) for k in range(3)], 1)
                for _ in range(30):
                    cen[1:-1] = (cen[:-2] + 2 * cen[1:-1] + cen[2:]) / 4
                C = np.stack([np.interp(sl, fine, cen[:, k]) for k in range(3)], 1)
                Tn = np.gradient(cen, axis=0)
                Tn = np.stack([np.interp(sl, fine, Tn[:, k]) for k in range(3)], 1)
                Tn /= np.linalg.norm(Tn, axis=1, keepdims=True)
                first = to((1, -0.28, 0))
                first /= np.linalg.norm(first)
                arm_m = is_(f'Arm{S}', f'Forearm{S}', f'Palm{S}')
                psi = np.linspace(0, np.pi, NA)
                sheet, su = np.zeros((NS, NA, 3)), np.zeros((NS, NA, 2))
                prev = None
                for i in range(NS):
                    f = sl[i] / cut['sleeve']
                    t = lerp(first, Tn[i], smooth(0, 0.045, sl[i]))
                    t /= np.linalg.norm(t)
                    zf = np.array([0, 0, 1.0]) - t * t[2]
                    zf /= np.linalg.norm(zf)
                    up = np.cross(t, zf) * s_arm
                    up = up if up[1] > 0 or up[0] * s_arm > 0 else -up
                    m = arm_m & (np.abs((P - C[i]) @ t) < 0.012) & (np.linalg.norm(P - C[i], axis=1) < 0.085)
                    q = np.c_[(P[m] - C[i]) @ up, (P[m] - C[i]) @ zf]
                    dirs2 = np.arctan2(np.sin(psi) * side, np.cos(psi))
                    room = lerp(ease * 0.75, cut['cuff'], smooth(0.15, 1, f))
                    loose = 1 + 0.35 * smooth(0.3, 1, psi / np.pi)
                    rad = hull_radius(q, dirs2) if len(q) > 6 else prev
                    rad = np.where(np.isfinite(rad) & (rad > 0.01) & (rad < 0.09), rad, 0.036) + room * loose
                    cap = 1 / np.sqrt((np.cos(dirs2) / np.where(np.cos(dirs2) > 0, 0.047 + ease, 0.066 + ease * 0.4)) ** 2 + (np.sin(dirs2) / (0.054 + ease * 0.8)) ** 2)
                    rad = lerp(cap, rad, smooth(0.0, 0.075, sl[i]))
                    prev = rad - room * loose
                    sheet[i] = C[i] + np.outer(np.cos(dirs2) * rad, up) + np.outer(np.sin(dirs2) * rad, zf)
                    k = f * (len(st) - 1)
                    a = int(min(np.floor(k), len(st) - 2))
                    r4 = lerp(st[a], st[a + 1], k - a)
                    w = psi / np.pi
                    w = 0.5 * w + 0.5 * (1 - np.cos(psi)) / 2
                    w = 0.03 + w * 0.94
                    su[i] = np.outer(1 - w, r4[:2]) + np.outer(w, r4[2:])
                for _ in range(2):
                    sheet[1:-1] = (sheet[:-2] + 2 * sheet[1:-1] + sheet[2:]) / 4
                ws = weigh(sheet, arm_m | (is_('Torso') & (np.abs(x) > 0.07) & (y > 0.70)), rounds=3)
                # Cuffs follow his forearm, never his hand
                hand = [i for i, n in enumerate(NAMES) if n.endswith(S) and n.startswith(('Palm', 'Thumb', 'Index', 'Middle', 'Ring', 'Pinky'))]
                ws[..., ID[f'Forearm{S}']] += ws[..., hand].sum(-1)
                ws[..., hand] = 0
                emit(f'{piece}|{photo}', sheet, su, ws, (s_arm > 0) == (side > 0))

# ---------------------------------------------------------------- bottoms
Y_W, Y_CR = 0.594, 0.452
NCL, NRL = 17, 27
for piece, cut in LEGS.items():
    for photo in cut['photos']:
        spec = BOTTOMS[photo]
        side = -1 if photo.endswith('back') else 1
        for s_leg, S in ((-1, 'L'), (1, 'R')):
            on_left = (s_leg < 0) == (side > 0)
            st = np.array(spec['left' if on_left else 'right'], float)
            n_low = max(6, int(round((Y_CR - cut['hem']) / 0.017)))
            yy = np.r_[np.linspace(Y_W, Y_CR + 0.012, 13), np.linspace(Y_CR, cut['hem'], n_low)]
            u = np.linspace(0, 1, NCL)
            leg_m = is_(f'Leg{S}', f'Shin{S}') & (np.abs(x) < 0.14)
            body_m = is_('Pelvis', 'Torso', 'LegL', 'LegR') & ~buckle
            sheet, su = np.zeros((len(yy), NCL, 3)), np.zeros((len(yy), NCL, 2))
            hang = None
            for i, v in enumerate(yy):
                m = body_m & (np.abs(y - max(v, 0.46)) < 0.014)
                a = np.arctan2(np.sin(u * np.pi / 2) * side, np.cos(u * np.pi / 2) * s_leg)
                rp = hull_radius(np.c_[x[m], z[m] - ZC], a) + cut['ease'] * lerp(0.45, 1, smooth(Y_W, 0.55, v))
                pel = np.stack([np.cos(a) * rp, np.full(NCL, v), ZC + np.sin(a) * rp], 1)
                pel[-1, 0] = 0
                cx = np.interp(v, [0.0, 0.10, 0.296, 0.5], [0.092, 0.089, 0.069, 0.058])
                cz = np.interp(v, [0.0, 0.10, 0.296, 0.45, 0.5], [-0.026, -0.034, -0.009, 0.008, 0.010])
                if piece == 'wide-pants':
                    cz = np.interp(v, [0.0, 0.12, 0.45], [-0.012, -0.012, 0.008])
                    cx = np.interp(v, [0.0, 0.45], [0.092, 0.060])
                b = np.arctan2(np.sin(u * np.pi) * side, np.cos(u * np.pi) * s_leg)
                m = leg_m & (np.abs(y - min(max(v, 0.13), 0.475)) < 0.014)
                rl = hull_radius(np.c_[x[m] - cx * s_leg, z[m] - cz], b)
                rl = np.where(np.isfinite(rl) & (rl > 0.005) & (rl < 0.12), rl, 0.03) + cut['ease']
                if cut['flare']:
                    want = lerp(0.060, cut['flare'], (Y_CR - v) / max(Y_CR - cut['hem'], 1e-6)) if v < Y_CR else 0.05
                    shape = 1 - 0.10 * np.sin(u * np.pi) ** 2
                    rl = np.maximum(rl, want * shape)
                    if hang is not None and v < Y_CR:
                        rl = np.maximum(rl, hang - 0.0016)
                    rl = rl + (np.sin(u * np.pi * 4) * 0.0024 + np.sin(u * np.pi * 7) * 0.0012) * smooth(Y_CR, cut['hem'], v)
                hang = rl
                leg = np.stack([cx * s_leg + np.cos(b) * rl, np.full(NCL, v), cz + np.sin(b) * rl], 1)
                leg[:, 0] = np.maximum(leg[:, 0] * s_leg, 0.0025) * s_leg
                k = smooth(Y_CR + 0.055, Y_CR - 0.004, v)
                sheet[i] = lerp(pel, leg, k)
                lv = np.interp(-v, [-Y_W, -Y_CR, -cut['hem']], [0, 1, 2])
                r = int(min(np.floor(lv), 1))
                r4 = lerp(st[r], st[r + 1], lv - r)
                half = lerp(np.sin(u * np.pi / 2), (1 - np.cos(u * np.pi)) / 2, k)
                w = 0.02 + (0.55 * u + 0.45 * half) * 0.97
                su[i] = np.outer(1 - w, r4[:2]) + np.outer(w, r4[2:])
            for _ in range(2):
                sheet[1:-1] = (sheet[:-2] + 2 * sheet[1:-1] + sheet[2:]) / 4
            ws = weigh(sheet, body_m & (np.abs(x) < 0.13) & ((x * s_leg > -0.004) | is_('Pelvis')) | leg_m, rounds=4)
            other = [ID[f'{n}{"R" if S == "L" else "L"}'] for n in ('Leg', 'Shin', 'Foot')]
            ws[..., ID['Pelvis']] += ws[..., other].sum(-1)
            ws[..., other] = 0
            foot = ID[f'Foot{S}']
            ws[..., ID[f'Shin{S}']] += ws[..., foot]
            ws[..., foot] = 0
            mid_w = ws[:, -1].copy()  # both legs agree along the middle seam
            for i, v in enumerate(yy):
                if v >= Y_CR - 0.002:
                    keep = smooth(0.0, 0.35, 1 - u)[:, None]
                    shared = np.zeros(len(NAMES))
                    lg = ws[i, -1, ID[f'Leg{S}']]
                    shared[ID['Pelvis']] = 1 - lg * 0.6
                    shared[ID['LegL']] = shared[ID['LegR']] = lg * 0.3
                    ws[i] = lerp(shared, ws[i], keep)
            emit(f'{piece}|{photo}', sheet, su, ws, (s_leg > 0) != (side > 0))

# ---------------------------------------------------------------- headwear
hair = LAB == ID['Locs']
crown = P[(hair | is_('Head')) & (y > 0.935)]
chull = ConvexHull(crown)
for piece, photo_base, lo, hi in (('beanie', 'all-over-print-beanie', 0.0, 1.0), ('bandana', 'all-over-print-bandana', 0.0, 0.40)):
    for side, face in ((1, 'front'), (-1, 'back')):
        O = np.array([0, 0.945, 0.004])
        NR = 15 if piece == 'beanie' else 6
        el = np.linspace(lo, hi, NR) * np.pi / 2
        a = np.linspace(0, np.pi, NC)
        g, uvh = np.zeros((NR, NC, 3)), np.zeros((NR, NC, 2))
        for i, e in enumerate(el):
            for c, b in enumerate(a):
                d = np.array([-np.cos(b) * side * np.cos(e), np.sin(e), np.sin(b) * side * np.cos(e)])
                dn = chull.equations[:, :3] @ d
                k = -(chull.equations[:, :3] @ O + chull.equations[:, 3])
                t = (k[dn > 1e-9] / dn[dn > 1e-9]).min()
                g[i, c] = O + d * (t + (0.007 if piece == 'beanie' else 0.005) + 0.012 * smooth(0.6, 1.5, e) * (piece == 'beanie'))
                g[i, c, 1] += (0.004 * np.sin(b) * side - 0.002) * (1 - i / NR)
                s = across(b / np.pi * 2 - 1)
                f = i / (NR - 1)
                if piece == 'beanie':
                    py = lerp(785, 84, np.sin(e) * 0.55 + f * 0.45)
                    rx = 0.94 * np.interp(py, [60, 100, 150, 200, 300, 400, 800], [40, 150, 240, 285, 318, 330, 334])
                    uvh[i, c] = (450 + s * rx, py)
                else:
                    uvh[i, c] = (452 + s * 338, lerp(566, 372, f))
        ww = np.zeros((NR, NC, len(NAMES)))
        ww[..., ID['Head']] = 1
        emit(f'{piece}|{photo_base}:{face}', g, uvh, ww, side < 0)

# ---------------------------------------------------------------- folds in the cloth
FOLD_SIZE = 512
# How deep each cloth folds, and how wide its folds are
DRAPE = {'tee': (1.0, 1.0), 'fitted-long': (0.7, 0.8), 'quarter-zip': (0.9, 1.25), 'football': (1.1, 1.2), 'basketball': (0.95, 1.0), 'hockey': (1.15, 1.3),
         'athletic-shorts': (1.0, 1.0), 'mesh-shorts': (1.0, 1.05), 'wide-pants': (1.25, 1.35), 'boxers': (0.4, 0.7)}


def crease(across, along, seed, width):
    """Long soft ridges: they run along `along`, wander a little, and fade in and out"""
    rng = np.random.default_rng(seed)
    table = gaussian_filter(rng.normal(size=(256, 256)), 1.0, mode='wrap').astype(np.float32)
    table /= table.std()

    def look(u, v):
        m = np.stack([np.mod(u, 255), np.mod(v, 255)], 1).astype(np.float32)
        return paint_art.sample(table, m)[:, 0].astype(float)

    wander = look(along / width * 0.9 + 31, across / width * 0.5 + 77) * width * 0.55
    n = look((across + wander) / width * 2.1, along / width * 0.42 + 11)
    n2 = look((across + wander) / width * 4.4 + 50, along / width * 0.8 + 90)
    return np.tanh(n * 1.1) + 0.32 * np.tanh(n2)


def fold_height(piece, p, front):
    """How far the cloth stands out at each point, in body units"""
    deep, wide = DRAPE[piece]
    ax, h = np.abs(p[:, 0]), np.zeros(len(p))
    turn = np.arctan2(p[:, 0], (p[:, 2] - ZC) * front) * 0.095
    seed = 11 + (0 if front > 0 else 40)
    if piece in CUTS:
        cut = CUTS[piece]
        on_arm = smooth(0.128, 0.150, ax + 0.30 * np.maximum(0.72 - p[:, 1], 0) * (ax > 0.13)) if 'sleeve' in cut else np.zeros(len(p))
        body = 1 - on_arm
        lean = p[:, 1] + 0.35 * p[:, 0]
        h += body * smooth(0.72, 0.56, p[:, 1]) * crease(turn + 0.12 * lean, p[:, 1], seed, 0.026 * wide) * 0.0017
        # Pulled from under each arm toward the middle
        dx, dy = ax - 0.112, p[:, 1] - 0.728
        far = np.hypot(dx, dy)
        h += body * np.exp(-(far / 0.075) ** 2) * crease(np.arctan2(dy, -dx) * 0.055, far, seed + 5, 0.017 * wide) * 0.0022
        # Bunches a little above the hem
        low = np.exp(-((p[:, 1] - cut['hem'] - 0.045) / 0.035) ** 2)
        h += body * low * crease(p[:, 1] + 0.25 * ax, turn, seed + 9, 0.015 * wide) * 0.0015
        if on_arm.any():
            a, b2, c = np.array(SHOULDER), np.array(ELBOW), np.array(WRIST)
            q = np.stack([ax, p[:, 1], p[:, 2]], 1)
            down = np.where(p[:, 1] > ELBOW[1], (q - a) @ (b2 - a) / np.linalg.norm(b2 - a), np.linalg.norm(b2 - a) + (q - b2) @ (c - b2) / np.linalg.norm(c - b2))
            bend = np.linalg.norm(b2 - a)
            near = 0.45 + 0.75 * np.exp(-((down - bend) / 0.040) ** 2) + 0.5 * smooth(cut['sleeve'] - 0.05, cut['sleeve'], down)
            h += on_arm * near * crease(down + 0.45 * (q[:, 2] - ZC), q[:, 2] - ax * 0.3, seed + 21, 0.017 * wide) * 0.0019
    else:
        cut = LEGS[piece]
        cx = np.where(p[:, 0] < 0, -1, 1) * np.interp(p[:, 1], [0, 0.45], [0.092, 0.060])
        round_leg = np.arctan2(p[:, 0] - cx, (p[:, 2] - ZC) * front) * 0.07
        side = np.where(p[:, 0] < 0, 13, 0)
        for k in (0, 13):
            on = side == k
            fall = smooth(0.50, 0.36, p[on, 1])
            h[on] += fall * crease(round_leg[on] + 0.10 * p[on, 1], p[on, 1], seed + 60 + k, 0.024 * wide) * 0.0019
        far = np.hypot(p[:, 0], p[:, 1] - 0.462)
        h += np.exp(-(far / 0.075) ** 2) * crease(np.arctan2(p[:, 1] - 0.462, ax) * 0.06, far, seed + 70, 0.017 * wide) * 0.0020
        h += smooth(0.560, 0.592, p[:, 1]) * crease(turn, p[:, 1], seed + 75, 0.011) * 0.0011
        if piece == 'wide-pants':
            knee = np.exp(-((p[:, 1] - 0.29) / 0.05) ** 2) * 0.55 + smooth(0.20, 0.07, p[:, 1])
            h += knee * crease(p[:, 1] + 0.4 * (p[:, 0] - cx), round_leg, seed + 80, 0.020 * wide) * 0.0026
    return h * deep * 2.3


def fold_picture(name, p, uv, t):
    """Surface detail for one side of a garment, lined up with its shop photo"""
    piece = name.split('|')[0]
    if piece not in DRAPE:
        return None
    q = uv * FOLD_SIZE - 0.5
    who, bary, _ = paint_art.raster(q, np.zeros(len(p)), t, FOLD_SIZE, FOLD_SIZE, 0.03)
    have = who >= 0
    spot = np.zeros((FOLD_SIZE, FOLD_SIZE, 3), np.float32)
    spot[have] = (p[t[who[have]]] * bary[have][:, :, None]).sum(1)
    spot = paint_art.fill(spot, have)
    h = fold_height(piece, spot.reshape(-1, 3).astype(float), -1 if name.endswith('back') else 1).reshape(FOLD_SIZE, FOLD_SIZE).astype(np.float32)
    step = lambda a, x1, y1: cv2.Sobel(a, cv2.CV_32F, x1, y1, ksize=3) / 8
    sx = np.linalg.norm(np.stack([step(spot[:, :, k], 1, 0) for k in range(3)]), axis=0)
    sy = np.linalg.norm(np.stack([step(spot[:, :, k], 0, 1) for k in range(3)]), axis=0)
    usual = float(np.median(sx[have]))
    gx, gy = step(h, 1, 0) / np.clip(sx, usual * 0.6, usual * 3), step(h, 0, 1) / np.clip(sy, usual * 0.6, usual * 3)
    edge = cv2.erode(have.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    n = np.stack([np.clip(-gx, -1, 1), np.clip(gy, -1, 1), np.ones_like(gx)], 2)
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    n = cv2.GaussianBlur(paint_art.fill(n.astype(np.float32), edge), (0, 0), 0.8)
    # The bottoms of the folds sit in shade
    h = paint_art.fill(h, edge)
    dip = np.clip((cv2.GaussianBlur(h, (0, 0), 14) - h) / 0.0042, -0.25, 1)
    dark = cv2.resize((np.clip(0.94 - 0.62 * dip, 0, 1) * 255).astype(np.uint8), (FOLD_SIZE // 2, FOLD_SIZE // 2), interpolation=cv2.INTER_AREA)
    return webp(((n + 1) * 127.5).clip(0, 255).astype(np.uint8), 80), webp(cv2.merge([dark] * 3), 74)


def webp(a, quality):
    f = io.BytesIO()
    Image.fromarray(a).save(f, 'WEBP', quality=quality, method=6)
    data = f.getvalue()
    return data + b'\0' * (-len(data) % 4)


# ---------------------------------------------------------------- write it out
views, accs, chunks, size = [], [], [], 0


def add(a, comp, kind, target=None, norm=False, minmax=False, stride=None):
    global size
    data = a.tobytes()
    data += b'\0' * (-len(data) % 4)
    v = {'buffer': 0, 'byteOffset': size, 'byteLength': len(data)}
    if target:
        v['target'] = target
    if stride:
        v['byteStride'] = stride
    views.append(v)
    chunks.append(data)
    size += len(data)
    d = {'bufferView': len(views) - 1, 'componentType': comp, 'count': len(a), 'type': kind}
    if norm:
        d['normalized'] = True
    if minmax:
        d['min'], d['max'] = a.min(0).tolist(), a.max(0).tolist()
    accs.append(d)
    return len(accs) - 1


out_meshes, materials, images = [], [], []
for name, m in meshes.items():
    p, uv, w, t = np.concatenate(m['p']), np.concatenate(m['uv']), np.concatenate(m['w']), np.concatenate(m['t'])
    e1, e2 = p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]
    fn = np.cross(e1, e2)
    nrm = np.zeros_like(p)
    # Points in the same spot share a direction, so the photo's edges don't show as creases
    key = np.unique(p.round(4), axis=0, return_inverse=True)[1].ravel()
    acc = np.zeros((key.max() + 1, 3))
    for k in range(3):
        np.add.at(acc, key[t[:, k]], fn)
    nrm = acc[key]
    nrm /= np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-12)
    order = np.argsort(-w, 1)[:, :4]
    top = np.take_along_axis(w, order, 1)
    top /= top.sum(1, keepdims=True)
    q = np.floor(top * 255).astype(int)
    q[:, 0] += 255 - q.sum(1)
    order[q == 0] = 0
    nq = np.zeros((len(p), 4), np.int8)
    nq[:, :3] = np.round(nrm * 127)
    at = {
        'POSITION': add(p.astype('<f4'), 5126, 'VEC3', 34962, minmax=True),
        'NORMAL': add(nq, 5120, 'VEC3', 34962, True, stride=4),
        'TEXCOORD_0': add(np.round(uv * 65535).astype(np.uint16), 5123, 'VEC2', 34962, True),
        'JOINTS_0': add(order.astype(np.uint8), 5121, 'VEC4', 34962),
        'WEIGHTS_0': add(q.astype(np.uint8), 5121, 'VEC4', 34962, True),
    }
    out_meshes.append({'name': name, 'primitives': [{'attributes': at, 'indices': add(t.astype(np.uint16).ravel(), 5123, 'SCALAR', 34963)}]})
    for pic in fold_picture(name, p, uv, t) or ():
        views.append({'buffer': 0, 'byteOffset': size, 'byteLength': len(pic)})
        chunks.append(pic)
        size += len(pic)
        images.append({'bufferView': len(views) - 1, 'mimeType': 'image/webp'})
    if name.split('|')[0] in DRAPE:
        materials.append({'normalTexture': {'index': len(images) - 2}, 'occlusionTexture': {'index': len(images) - 1}})
        out_meshes[-1]['primitives'][0]['material'] = len(materials) - 1
    print(f'{name:75s} {len(p)} points {len(t)} triangles')
ib = add(BIND.reshape(-1, 16).astype('<f4'), 5126, 'MAT4')
nj = len(NAMES)
nodes = [{'name': n} for n in NAMES] + [{'name': m['name'], 'mesh': i, 'skin': 0} for i, m in enumerate(out_meshes)]
nodes.append({'name': 'MerchClothes', 'children': list(range(len(nodes)))})
doc = {
    'asset': {'version': '2.0', 'generator': 'make_merch_clothes.py'},
    'extensionsUsed': ['KHR_mesh_quantization', 'EXT_texture_webp'], 'extensionsRequired': ['KHR_mesh_quantization', 'EXT_texture_webp'],
    'materials': materials, 'images': images, 'samplers': [{'magFilter': 9729, 'minFilter': 9987}],
    'textures': [{'sampler': 0, 'extensions': {'EXT_texture_webp': {'source': i}}} for i in range(len(images))],
    'scene': 0, 'scenes': [{'nodes': [len(nodes) - 1]}], 'nodes': nodes, 'meshes': out_meshes,
    'skins': [{'joints': list(range(nj)), 'inverseBindMatrices': ib}],
    'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': size}],
}
js = json.dumps(doc, separators=(',', ':')).encode()
js += b' ' * (-len(js) % 4)
binary = b''.join(chunks)
with open(OUT, 'wb') as f:
    f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(binary)))
    f.write(struct.pack('<I4s', len(js), b'JSON') + js)
    f.write(struct.pack('<I4s', len(binary), b'BIN\0') + binary)
print('wrote', OUT, (28 + len(js) + len(binary)) // 1024, 'KB')

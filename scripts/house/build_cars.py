"""
Models the two cars on the driveway: a smooth teal nineties-style supercar and a long two-tone sedan, both after
Biggs's own pictures and without any maker's badges. Writes files for pack_rooms.py.

    python3 scripts/house/build_cars.py supercar.json sedan.json

Then pack them with the exported plants, lamps and planters: pack_rooms.py outside.json supercar.json sedan.json outside.glb
"""
import sys

import numpy as np
from scipy.interpolate import RectBivariateSpline

sys.path.insert(0, __file__.rsplit('/', 1)[0])
from car_kit import Parts, Skin, blob, egg, facing, grid, inside, near, shaded, smooth, solid, table, tube, wheel

FX = np.array([1, 0.985, 0.96, 0.93, 0.895, 0.86, 0.825, 0.79, 0.75, 0.70, 0.63, 0.53, 0.42, 0.28, 0.14, 0])


class Body:
    """A car's skin, right half only (x from 0 up). Everything is in real metres, wheels resting on y 0."""

    COLS = 13  # columns up to the foot of the cabin

    def __init__(self, spec):
        self.k = spec
        z0, z1 = spec['z']
        self.zs = np.linspace(z0 - 0.4, z1 + 0.4, 420)
        cs = np.linspace(0, self.COLS - 1, 121)
        S = np.array([self.section(z, cs) for z in self.zs])
        self.lx = RectBivariateSpline(self.zs, cs, S[..., 0], kx=1, ky=1)
        self.ly = RectBivariateSpline(self.zs, cs, S[..., 1], kx=1, ky=1)
        self.cs = cs
        self.us = np.linspace(0, 1, 61)
        self.deckmap = RectBivariateSpline(self.zs, self.us, np.array([self.decksection(z) for z in self.zs]), kx=1, ky=1)

    def controls(self, z):
        k = self.k
        W, yb, ys, yf, yc, xb = (float(k[q](z)) for q in ('W', 'yb', 'ys', 'yf', 'yc', 'xb'))
        flare = sum(0.018 * np.exp(-(((z - w) / 0.36) ** 2)) for w in k['axles'])
        W += flare
        h = ys - yb
        xf = W * k.get('crown', 0.80)
        xb = min(xb, xf - 0.05)
        side = k.get('side', (0.972, 0.992, 1.0, 0.988, 0.945))
        lower = [(0, yb), (0.5 * W, yb), (0.90 * W, yb), (side[0] * W, yb + 0.05), (side[1] * W, yb + 0.28 * h), (W, yb + 0.55 * h), (side[3] * W, yb + 0.82 * h), (side[4] * W, ys)]
        yd = yc + (yf - yc) * k.get('valley', 0.55)
        upper = [(xf, yf), (xb, yf + (yd - yf) * 0.55), (0.55 * xb, yd + (yc - yd) * 0.55), (0, yc)]
        return lower, upper

    def section(self, z, cs):
        from scipy.interpolate import PchipInterpolator

        lower, upper = self.controls(z)
        p = np.array(lower + upper[:2], float)
        d = np.concatenate([[0], np.cumsum(np.maximum(np.hypot(*np.diff(p, axis=0).T), 1e-4))])
        # columns land on: floor 0-2, sill to shoulder 2-9, shoulder to crown 9-10.5, crown to the cabin's foot 12
        at = np.interp(cs, [0, 1, 2, 3, 4.6, 6.2, 8, 9.4, 10.8, 12], d)
        x, y = PchipInterpolator(d, p[:, 0])(at), PchipInterpolator(d, p[:, 1])(at)
        x = x - self.k['dent'](z, y) * smooth(0.75, 0.93, x / p[:, 0].max())
        return np.stack([x, y], 1)

    def decksection(self, z):
        from scipy.interpolate import PchipInterpolator

        _, upper = self.controls(z)
        p = np.array(upper[::-1])
        return PchipInterpolator(p[:, 0], p[:, 1])(self.us * p[2, 0])

    def xb(self, z):
        return self.lx(z, np.full_like(z, self.COLS - 1), grid=False)

    def deck(self, z, x):
        return self.deckmap(z, np.clip(np.abs(x) / np.maximum(self.xb(z), 1e-3), 0, 1), grid=False)

    def point(self, s, c):
        """s along the car (runs past the ends to close them), c from 0 to 1 per column, cabin columns after COLS - 1"""
        k = self.k
        z0, z1 = k['z']
        over = np.maximum(s - z1, 0) - np.maximum(z0 - s, 0)
        s = np.clip(s, z0, z1)
        n = self.COLS - 1
        fx = np.interp(np.maximum(c - n, 0), np.arange(len(FX)), FX)
        z = s - k['bend'](s) * np.where(c <= n, 1, fx ** 2)
        x = np.where(c <= n, self.lx(z, np.minimum(c, n), grid=False), self.xb(z) * fx)
        y = np.where(c <= n, self.ly(z, np.minimum(c, n), grid=False), 0)
        deck = self.deck(z, x)
        foot = self.deck(z, self.xb(z))
        g = np.interp(fx, *k['cabin'])
        roof = foot + (k['yg'](s) - foot) * g
        e = 0.012
        top = 0.5 * (deck + roof + np.sqrt((deck - roof) ** 2 + e * e)) - e / 2 * np.exp(-(((deck - roof) / 0.05) ** 2))
        y = np.where(c <= n, y, np.where(fx >= 1, deck, top))
        W = np.maximum(k['W'](z), 0.1)
        # Closing the ends: rounded, not flat
        for sign, (deep, depth, mid) in ((1, k['capfront']), (-1, k['caprear'])):
            t = np.clip(sign * over, 0, 1)
            a = t * np.pi / 2
            grow = np.where(t > 0, 1, 0)
            shrink = np.where(t > 0, np.cos(a) ** 0.55, 1)
            x = x * (1 - (1 - shrink) * 0.9)
            y = mid + (y - mid) * shrink
            z = z + grow * sign * np.sin(a) * depth
        z = z - smooth(z1 - k['nose'][2], z1, s) * k['nose'][0] * (np.abs(x) / W) ** k['nose'][1]
        z = z + smooth(-z0 - k['tail'][2], -z0, -s) * k['tail'][0] * (np.abs(x) / W) ** k['tail'][1]
        return np.stack([x, y, z], -1)

    def skin(self, colour, rows, cols):
        s, c = np.meshgrid(rows, cols, indexing='ij')
        P = self.point(s, c)
        ds, dc = 0.006, 0.05
        top = self.COLS - 1 + len(FX) - 1
        lo, hi = np.clip(c - dc, 0, top), np.clip(c + dc, 0, top)
        # along the ends s counts 0 to 1 instead of metres
        a = self.point(s + ds, c) - self.point(s - ds, c)
        b = self.point(s, hi) - self.point(s, lo)
        n = np.cross(b, a)
        size = np.linalg.norm(n, axis=-1, keepdims=True)
        n = n / np.maximum(size, 1e-12)
        p, t = grid(P)
        n = n.reshape(-1, 3)
        # Middle line: straight up, down, forward or back
        n[np.abs(p[:, 0]) < 1e-6, 0] = 0
        flat = np.linalg.norm(n, axis=1) < 0.5
        n[flat] = [0, 1, 0]
        n /= np.linalg.norm(n, axis=1, keepdims=True)
        area = np.linalg.norm(np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]), axis=1)
        t = t[area > 1e-9]
        f = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
        if (f * n[t].sum(1)).sum() < 0:
            t = t[:, ::-1]
        return Skin(p, n, t, colour)


def side(outline):
    return lambda p, n: inside(outline, p[:, 2], p[:, 1])


def front(outline):
    """Seen from straight ahead: only what faces that way"""
    return lambda p, n: np.minimum(inside(outline, np.abs(p[:, 0]), p[:, 1]), np.where(p[:, 2] > 0, 1, -1) * 1.0)


def back(outline):
    return lambda p, n: np.minimum(inside(outline, np.abs(p[:, 0]), p[:, 1]), np.where(p[:, 2] < 0, 1, -1) * 1.0)


def above(outline, floor=0.3):
    return lambda p, n: np.minimum(inside(outline, np.abs(p[:, 0]), p[:, 2]), p[:, 1] - floor)


def seam(skin, path, only, half=0.0042, of='side', floor=0.0, colour='rubber'):
    if of == 'side':
        skin.line(path, lambda p: p[:, 2], lambda p: p[:, 1], lambda p: p[:, 0] - 0.45, colour, only, half)
    elif of == 'above':
        skin.line(path, lambda p: p[:, 0], lambda p: p[:, 2], lambda p: p[:, 1] - floor, colour, only, half)
    else:
        sign = 1 if of == 'front' else -1
        skin.line(path, lambda p: p[:, 0], lambda p: p[:, 1], lambda p: np.where(sign * p[:, 2] > floor, 1.0, -1.0), colour, only, half)


def curve(points, n=14):
    """A soft line through points"""
    from scipy.interpolate import CubicSpline

    p = np.array(points, float)
    d = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p, axis=0).T))])
    return CubicSpline(d, p)(np.linspace(0, d[-1], n * (len(p) - 1)))


def arches(parts, skin, axles, radius, height, paint, half):
    """Cuts the wheel openings, with a rolled edge and a dark well behind"""
    for z, r in zip(axles, radius):
        skin.cut(lambda p, n: np.minimum(r - np.hypot(p[:, 2] - z, p[:, 1] - height), p[:, 0] - 0.42), 'gone')
    edges = skin.drop('gone')
    outer = skin.p[edges].mean(1)[:, 0] > half * 0.75
    parts_rim = edges[outer]
    parts.rim(paint, skin, parts_rim, 0.055)
    for z, r in zip(axles, radius):
        a = np.linspace(-0.25, np.pi + 0.25, 22)
        P = np.stack([np.stack([np.full(len(a), x), height + np.sin(a) * r * 1.0, z + np.cos(a) * r * 1.0], -1) for x in (half - 0.05, 0.40)])
        p, t = grid(P)
        t = facing(p, t, lambda c: np.stack([0 * c[:, 0], height - c[:, 1], z - c[:, 2]], 1))
        parts.add('rubber', p, t)
        ring = np.stack([np.full(len(a), 0.41), height + np.sin(a) * r, z + np.cos(a) * r], -1)
        p = np.concatenate([[[0.41, height, z]], ring])
        t = np.array([[0, i + 1, i + 2] for i in range(len(a) - 1)])
        parts.add('rubber', p, facing(p, t, lambda c: np.tile([1.0, 0, 0], (len(c), 1))))


def mirrored(parts):
    m = np.array([-1, 1, 1])
    for colour, p, n, t in list(parts.all):
        parts.all.append((colour, p * m, n * m, t[:, ::-1]))


def rows_for(z0, z1, dense, n, caps=5):
    base = np.linspace(z0, z1, n)
    extra = np.concatenate([np.linspace(a, b, k) for a, b, k in dense]) if dense else []
    mid = np.unique(np.round(np.concatenate([base, extra]), 4))
    mid = mid[np.concatenate([[True], np.diff(mid) > 0.012])]
    ends = np.linspace(0, 1, caps + 1)[1:] ** 0.85
    return np.concatenate([z0 - ends[::-1], mid, z1 + ends])


def supercar():
    k = dict(
        z=(-2.42, 2.30), axles=(1.33, -1.33),
        W=table((-2.42, 0.90), (-2.1, 0.965), (-1.6, 1.005), (-1.2, 1.005), (-0.6, 0.975), (0.1, 0.955), (0.7, 0.965), (1.33, 0.985), (1.75, 0.975), (2.05, 0.945), (2.30, 0.90)),
        yb=table((-2.42, 0.29), (-2.0, 0.19), (-1.4, 0.15), (1.4, 0.15), (2.0, 0.155), (2.30, 0.175)),
        ys=table((-2.42, 0.70), (-2.0, 0.76), (-1.33, 0.80), (-0.6, 0.745), (0.2, 0.70), (0.9, 0.685), (1.33, 0.67), (1.75, 0.585), (2.05, 0.492), (2.30, 0.385)),
        yf=table((-2.42, 0.785), (-2.0, 0.862), (-1.45, 0.905), (-0.9, 0.862), (-0.3, 0.805), (0.3, 0.775), (0.9, 0.768), (1.33, 0.755), (1.75, 0.662), (2.05, 0.552), (2.30, 0.432)),
        yc=table((-2.42, 0.80), (-2.0, 0.85), (-1.5, 0.86), (-0.9, 0.84), (0.3, 0.80), (0.95, 0.752), (1.33, 0.70), (1.75, 0.632), (2.05, 0.553), (2.30, 0.445)),
        xb=table((-2.42, 0.60), (-1.9, 0.66), (-1.2, 0.755), (-0.5, 0.815), (0.2, 0.825), (0.8, 0.80), (1.3, 0.68), (2.3, 0.50)),
        yg=table((-2.42, 0.55), (-2.05, 0.74), (-1.75, 0.865), (-1.3, 0.985), (-0.8, 1.085), (-0.35, 1.137), (0.0, 1.148), (0.25, 1.115), (0.55, 0.985), (0.85, 0.845), (1.05, 0.745), (1.4, 0.55)),
        bend=table((-2.42, 0), (-1.9, -0.10), (-1.2, -0.10), (-0.5, 0), (0.0, 0.06), (0.4, 0.20), (1.0, 0.33), (1.5, 0.12), (2.3, 0)),
        cabin=([0, 0.42, 0.63, 0.71, 0.77, 0.85, 0.93, 1.0], [1, 0.985, 0.945, 0.895, 0.80, 0.555, 0.265, 0]),
        nose=(0.50, 2.7, 1.05), tail=(0.20, 2.6, 0.7), capfront=(0, 0.13, 0.345), caprear=(0, 0.085, 0.55),
        valley=0.62, crown=0.85, side=(0.968, 0.99, 1.0, 0.988, 0.945),
        # A long hollow in the door that runs back into the side scoop
        dent=lambda z, y: 0.052 * smooth(0.55, -0.62, z) * smooth(-1.02, -0.90, z) * np.exp(-(((y - (0.60 + 0.04 * z)) / 0.105) ** 2)),
    )
    b = Body(k)
    rows = rows_for(*k['z'], [(0.80, 1.2, 9), (-2.42, -2.1, 4), (1.95, 2.30, 6)], 52)
    cols = np.concatenate([[0, 2], np.array([2.5, 3, 3.6, 4.4, 5.2, 5.9, 6.6, 7.3, 8, 8.7, 9.4, 10, 10.6, 11.2, 12]), 12 + np.arange(1, len(FX))])
    s = b.skin('cyan', rows, cols)
    parts = Parts()
    off = lambda p: p[:, 1] - b.deck(p[:, 2], p[:, 0])

    # ---- glass, on a black surround so it reads as one dark band
    pillar = curve([(0.82, 0.70), (0.60, 0.85), (0.34, 0.99), (0.15, 1.075), (0.07, 1.25)])
    screen = np.concatenate([pillar, [(2.0, 1.25), (2.0, 0.70)]])
    s.cut(lambda p, n: np.minimum(inside(screen, p[:, 2], p[:, 1]), off(p) - 0.012), 'black')
    s.cut(lambda p, n: np.minimum(inside(screen, p[:, 2], p[:, 1]) - 0.020, off(p) - 0.034), 'tint', ['black'])
    window = np.concatenate([
        curve([(0.60, 0.812), (0.36, 0.945), (0.12, 1.035), (-0.14, 1.072), (-0.46, 1.063), (-0.86, 1.005), (-1.24, 0.925)]),
        curve([(-1.24, 0.915), (-0.9, 0.872), (-0.4, 0.836), (0.2, 0.814), (0.60, 0.806)]),
    ])
    on = lambda p: np.abs(p[:, 0]) - 0.36
    s.cut(lambda p, n: np.minimum(inside(window, p[:, 2], p[:, 1]) + 0.014, on(p)), 'black', ['cyan'])
    glass = lambda p, n: np.minimum(inside(window, p[:, 2], p[:, 1]) - 0.002, on(p))
    s.cut(glass, 'tint', ['black'])
    seam(s, [(-0.52, 1.09), (-0.68, 0.82)], ['tint'], 0.024, colour='black')
    # Glass over the engine
    hatch = blob([(-0.6, -0.62), (0.43, -0.66), (0.48, -1.2), (0.40, -1.72), (-0.6, -1.78)], 0.35)
    s.cut(above(hatch, 0.8), 'black', ['cyan'])
    s.cut(lambda p, n: above(hatch, 0.8)(p, n) - 0.022, 'tint', ['black'])

    # ---- nose
    s.finer((0.44, 0.27, 1.6), (0.86, 0.43, 2.5), (0.035, 0.022, 0.05), ['cyan'])
    s.finer((0.6, 0.43, 1.76), (1.1, 0.53, 1.94), (0, 0.02, 0.03), ['cyan'])
    mouth = blob([(-0.66, 0.315), (0.56, 0.315), (0.60, 0.350), (0.56, 0.385), (-0.66, 0.385)], 0.6)
    s.cut(front(mouth), 'black', ['cyan'])
    s.cut(front(blob([(0.655, 0.325), (0.775, 0.335), (0.785, 0.365), (0.765, 0.388), (0.655, 0.382)], 0.7)), 'black', ['cyan'])
    s.finer((0.46, 0.4, 1.64), (0.82, 0.9, 2.1), (0.045, 0, 0.05), ['cyan'])
    lamp = blob([(0.52, 1.99), (0.585, 2.045), (0.70, 1.965), (0.755, 1.81), (0.735, 1.70), (0.64, 1.69), (0.545, 1.82)], 0.9)
    s.cut(above(lamp, 0.4), 'black', ['cyan'])
    s.cut(lambda p, n: above(lamp, 0.4)(p, n) - 0.012, 'tint', ['black'])
    for x, z, r in ((0.655, 1.80, 0.062), (0.618, 1.925, 0.038)):
        a = np.linspace(0, 2 * np.pi, 24, endpoint=False)
        ring = np.stack([x + r * 0.85 * np.cos(a), z + r * 1.15 * np.sin(a)], 1)
        s.cut(above(ring, 0.4), 'chrome', ['tint', 'black'])
        s.cut(lambda p, n: above(ring, 0.4)(p, n) - 0.012, 'head', ['chrome'])
    s.cut(side(blob([(1.80, 0.475), (1.90, 0.468), (1.90, 0.495), (1.80, 0.50)], 0.3)), 'rust', ['cyan'])
    # Two creases down the bonnet, a lid line and a wiper-dark cowl
    seam(s, curve([(-0.2, 2.06), (0.22, 2.03), (0.44, 1.80), (0.56, 1.38), (0.66, 0.90)]), ['cyan'], of='above', floor=0.45)

    # ---- sides
    s.finer((0.6, 0.46, -1.04), (1.1, 0.78, -0.76), (0, 0.04, 0.035), ['cyan'])
    scoop = blob([(-0.80, 0.70), (-0.885, 0.735), (-1.0, 0.70), (-0.985, 0.60), (-0.93, 0.50), (-0.87, 0.515), (-0.86, 0.61)], 0.55)
    s.cut(lambda p, n: np.minimum(side(scoop)(p, n), p[:, 0] - 0.5), 'black', ['cyan'])
    door = curve([(0.62, 0.80), (0.70, 0.66), (0.70, 0.45), (0.62, 0.27), (0.45, 0.235), (-0.2, 0.235), (-0.50, 0.26), (-0.60, 0.42), (-0.62, 0.62), (-0.60, 0.80), (-0.62, 0.845)])
    seam(s, door, ['cyan'])
    s.finer((0.6, 0.71, -0.55), (1.1, 0.79, -0.33), (0, 0.016, 0.04), ['cyan'])
    s.cut(lambda p, n: np.minimum(inside(blob([(-0.36, 0.735), (-0.52, 0.745), (-0.52, 0.772), (-0.36, 0.762)], 0.5), p[:, 2], p[:, 1]), p[:, 0] - 0.5), 'black', ['cyan'])
    s.cut(lambda p, n: np.minimum(0.205 - p[:, 1], p[:, 0] - 0.4), 'dark', ['cyan'])

    # ---- tail
    band = blob([(-0.9, 0.60), (0.80, 0.60), (0.83, 0.665), (0.79, 0.735), (-0.9, 0.735)], 0.4)
    s.cut(back(band), 'black', ['cyan'])
    s.cut(back(blob([(0.40, 0.622), (0.775, 0.622), (0.795, 0.667), (0.765, 0.712), (0.40, 0.712)], 0.35)), 'tail', ['black'])
    for y in (0.644, 0.667, 0.690):
        seam(s, [(0.3, y), (0.9, y)], ['tail'], 0.0055, 'back', 2.0, 'black')
    s.cut(back(blob([(-0.6, 0.29), (0.52, 0.29), (0.58, 0.40), (-0.6, 0.40)], 0.3)), 'black', ['cyan'])
    s.cut(lambda p, n: np.minimum(0.26 - p[:, 1], -n[:, 1] - 0.6), 'rubber', ['cyan', 'dark'])

    arches(parts, s, k['axles'], (0.352, 0.375), 0.325, 'cyan', 0.985)
    parts.skin(s)
    # Exhausts
    p, t = tube([(0.17, 0.345, -2.42), (0.17, 0.345, -2.53)], 0.045, 14)
    parts.add('chrome', p, t)
    # Mirror
    parts.add('cyan', *egg((1.035, 0.90, 0.60), (0.105, 0.062, 0.062), 14, 9, 2.5))
    parts.add('cyan', *tube([(0.80, 0.80, 0.60), (0.90, 0.845, 0.60), (0.985, 0.875, 0.60)], [0.030, 0.022, 0.028], 8))
    # Three broad blades with big openings between them
    hole = blob([(0.27, 0.12), (0.34, -0.24), (0.60, -0.56), (0.80, -0.42), (0.90, 0.0), (0.80, 0.44), (0.52, 0.46)], 0.7)
    for z, r, w in ((1.33, 0.318, 0.255), (-1.33, 0.335, 0.33)):
        wheel(parts, 0.968 - w / 2, z, r, w, 'silver', hole, 3, 0.04, 0.785, 'black')
    parts.slim(0.0018, 0.03)
    mirrored(parts)
    return parts


def sedan():
    # Measured off the side picture: pixels to metres
    q = lambda *pts: [(2.735 - (948 - x) * 0.00627, (433 - y) * 0.00627) for x, y in pts]
    k = dict(
        z=(-2.66, 2.66), axles=(1.975, -1.63),
        W=table((-2.66, 0.885), (-2.3, 0.925), (-1.6, 0.94), (0, 0.935), (1.2, 0.935), (1.975, 0.945), (2.35, 0.925), (2.66, 0.885)),
        yb=table((-2.66, 0.33), (-2.4, 0.25), (-1.9, 0.20), (1.9, 0.20), (2.4, 0.20), (2.66, 0.215)),
        ys=table((-2.66, 0.93), (-2.3, 1.0), (-1.6, 1.03), (0, 1.0), (1.2, 0.965), (1.975, 0.90), (2.35, 0.835), (2.66, 0.755)),
        yf=table((-2.66, 1.02), (-2.3, 1.09), (-1.6, 1.108), (-0.8, 1.095), (0, 1.072), (1.2, 1.035), (1.975, 0.965), (2.35, 0.90), (2.66, 0.815)),
        yc=table((-2.66, 1.07), (-2.4, 1.145), (-2.0, 1.185), (-1.6, 1.19), (0, 1.12), (1.2, 1.09), (1.68, 1.055), (2.18, 0.99), (2.43, 0.94), (2.66, 0.865)),
        xb=table((-2.66, 0.62), (-2.0, 0.70), (-1.4, 0.785), (0, 0.80), (1.0, 0.785), (1.35, 0.72), (2.66, 0.6)),
        yg=table((-2.66, 0.85), (-2.3, 1.04), (-2.05, 1.175), (-1.7, 1.348), (-1.39, 1.478), (-1.08, 1.545), (-0.577, 1.572), (-0.07, 1.565), (0.365, 1.515), (0.80, 1.32), (1.21, 1.075), (1.6, 0.85)),
        bend=table((-2.66, 0), (-2.0, -0.17), (-1.4, -0.10), (-0.8, 0), (-0.1, 0.02), (0.4, 0.14), (1.2, 0.30), (1.7, 0.10), (2.66, 0)),
        cabin=([0, 0.42, 0.63, 0.72, 0.78, 0.86, 0.93, 1.0], [1, 0.985, 0.95, 0.90, 0.80, 0.55, 0.28, 0]),
        nose=(0.36, 3.6, 0.95), tail=(0.20, 3.6, 0.7), capfront=(0, 0.075, 0.55), caprear=(0, 0.075, 0.70),
        valley=0.55, crown=0.885, side=(0.985, 0.995, 1.0, 0.992, 0.958),
        # A long soft crease under the handles
        dent=lambda z, y: 0.012 * smooth(1.6, 0.9, z) * smooth(-2.1, -1.4, z) * np.exp(-(((y - 0.60) / 0.16) ** 2)),
    )
    b = Body(k)
    rows = rows_for(*k['z'], [(0.95, 1.35, 9), (-2.66, -2.35, 4), (2.3, 2.66, 6)], 56)
    cols = np.concatenate([[0, 2], np.array([2.5, 3, 3.6, 4.4, 5.2, 5.9, 6.6, 7.3, 8, 8.7, 9.4, 10, 10.6, 11.2, 12]), 12 + np.arange(1, len(FX))])
    s = b.skin('champagne', rows, cols)
    parts = Parts()
    off = lambda p: p[:, 1] - b.deck(p[:, 2], p[:, 0])

    # ---- two colours, split along the shoulder, with a fine dark line between them
    split = curve([(-2.85, 0.985), (-2.45, 1.03), (-1.6, 1.055), (0, 1.045), (1.2, 1.02), (1.85, 0.955), (2.3, 0.878), (2.62, 0.80), (2.8, 0.755)])
    high = lambda p, n: p[:, 1] - np.interp(p[:, 2], split[:, 0], split[:, 1])
    s.cut(high, 'copper')
    s.cut(lambda p, n: np.minimum(0.005 - high(p, n), p[:, 0] - 0.56), 'rust', ['copper'])
    s.c[s.c == 'rust'] = 'rubber'

    # ---- glass
    pillar = curve([(1.02, 1.02), (0.80, 1.22), (0.52, 1.385), (0.30, 1.475), (0.22, 1.65)])
    screen = np.concatenate([pillar, [(2.6, 1.65), (2.6, 1.02)]])
    s.cut(lambda p, n: np.minimum(inside(screen, p[:, 2], p[:, 1]), off(p) - 0.014), 'black', ['copper'])
    s.cut(lambda p, n: np.minimum(inside(screen, p[:, 2], p[:, 1]) - 0.016, off(p) - 0.036), 'tint', ['black'])
    rear = np.concatenate([curve([(-1.80, 1.10), (-1.62, 1.27), (-1.36, 1.41), (-1.20, 1.475), (-1.12, 1.65)]), [(-3, 1.65), (-3, 1.10)]])
    s.cut(lambda p, n: np.minimum(inside(rear, p[:, 2], p[:, 1]), off(p) - 0.014), 'black', ['copper'])
    s.cut(lambda p, n: np.minimum(inside(rear, p[:, 2], p[:, 1]) - 0.016, off(p) - 0.036), 'tint', ['black'])
    window = np.concatenate([
        curve(q((688, 257), (640, 229), (590, 206), (545, 197), (480, 193), (410, 193), (350, 200), (312, 216), (281, 246))),
        curve(q((284, 251), (330, 253), (420, 254), (520, 255), (620, 257), (688, 260))),
    ])
    on = lambda p: np.abs(p[:, 0]) - 0.45
    s.cut(lambda p, n: np.minimum(inside(window, p[:, 2], p[:, 1]) + 0.020, on(p)), 'chrome', ['copper'])
    s.cut(lambda p, n: np.minimum(inside(window, p[:, 2], p[:, 1]), on(p)), 'tint', ['chrome'])
    seam(s, q((325, 190), (327, 262)), ['tint'], 0.016, colour='black')
    # Drawn curtains in the back
    s.cut(lambda p, n: np.minimum(inside(window, p[:, 2], p[:, 1]) - 0.045, q((479, 0))[0][0] - p[:, 2]), 'curtain', ['tint'])
    for x in list(range(352, 478, 9)) + [302, 310]:
        seam(s, q((x, 200), (x + 1, 256)), ['curtain'], 0.0085, colour='curtaindark')
    seam(s, q((490, 180), (511, 262)), ['tint', 'curtain', 'curtaindark'], 0.055, colour='chrome')

    # ---- doors, handles, a bright strip along the sill
    paint = ['champagne', 'copper', 'rubber']
    seam(s, curve(q((703, 263), (708, 300), (706, 350), (697, 408))), paint)
    seam(s, q((513, 258), (515, 408)), paint)
    seam(s, curve(q((284, 262), (300, 290), (318, 330), (333, 372), (348, 408))), paint)
    for x in (328, 527):
        s.finer(*[(0.6, q((x, 292))[0][1], q((x - 6, 0))[0][0]), (1.2, q((x, 273))[0][1], q((x + 44, 0))[0][0])], (0, 0.02, 0.05), ['champagne'])
        s.cut(lambda p, n: np.minimum(inside(blob(q((x, 278), (x + 38, 280), (x + 38, 287), (x, 285)), 0.6), p[:, 2], p[:, 1]), p[:, 0] - 0.6), 'chrome', ['champagne'])
    seam(s, q((334, 381), (520, 386), (750, 390)), ['champagne', 'rubber'], 0.010, colour='chrome')
    seam(s, q((50, 352), (110, 366), (172, 372)), ['champagne'], 0.011, colour='chrome')
    s.cut(lambda p, n: np.minimum(0.235 - p[:, 1], p[:, 0] - 0.4), 'dark', ['champagne'])

    # ---- front: upright grille with fine bars, slim lights, wide lower intake
    s.finer((0, 0.36, 2.3), (0.48, 0.84, 3), (0.06, 0.06, 0), ['champagne', 'copper'])
    grille = blob([(-0.6, 0.405), (0.335, 0.405), (0.395, 0.50), (0.405, 0.70), (0.355, 0.775), (-0.6, 0.79)], 0.45)
    s.cut(front(grille), 'chrome', ['champagne', 'copper', 'rubber'])
    s.cut(lambda p, n: front(grille)(p, n) - 0.024, 'black', ['chrome'])
    for x in np.arange(0.0, 0.38, 0.042):
        seam(s, [(x, 0.38), (x, 0.82)], ['black'], 0.0075, 'front', 2.0, 'chrome')
    intake = blob([(-0.9, 0.245), (0.74, 0.245), (0.80, 0.30), (0.74, 0.345), (-0.9, 0.345)], 0.4)
    s.cut(front(intake), 'chrome', ['champagne'])
    s.cut(lambda p, n: front(intake)(p, n) - 0.013, 'black', ['chrome'])
    s.finer((0.48, 0.60, 2.0), (0.95, 0.90, 2.75), (0.05, 0.03, 0), ['champagne', 'copper', 'rubber'])
    lens = blob(q((872, 304), (900, 300), (935, 305), (975, 311), (975, 336), (935, 327), (905, 322)), 0.35)
    lit = lambda p, n: np.minimum(inside(lens, p[:, 2], p[:, 1]), p[:, 0] - 0.50)
    s.cut(lit, 'black', ['champagne', 'copper', 'rubber'])
    s.cut(lambda p, n: lit(p, n) - 0.012, 'head', ['black'])
    s.cut(lambda p, n: np.minimum(near(q((880, 311), (915, 312), (975, 322)), p[:, 2], p[:, 1], 0.012), lit(p, n) - 0.012), 'chrome', ['head'])
    seam(s, curve([(0.44, 2.62), (0.56, 2.3), (0.66, 1.7), (0.70, 1.15)]), ['copper'], of='above', floor=0.7)

    # ---- back
    red = blob(q((140, 286), (112, 277), (80, 274), (40, 274), (40, 300), (95, 299)), 0.3)
    s.finer((0.34, 0.80, -2.9), (1, 1.02, -2.2), (0.06, 0.03, 0), ['champagne', 'copper', 'rubber'])
    s.cut(lambda p, n: np.minimum(inside(red, p[:, 2], p[:, 1]), p[:, 0] - 0.36), 'tail', ['champagne', 'copper', 'rubber'])
    seam(s, [(0, 0.945), (0.36, 0.945)], ['champagne'], 0.012, 'back', 2.0, 'chrome')
    s.cut(back(blob([(-0.5, 0.60), (0.26, 0.60), (0.29, 0.78), (-0.5, 0.78)], 0.3)), 'dark', ['champagne'])
    pipes = blob([(0.42, 0.375), (0.74, 0.375), (0.78, 0.45), (0.42, 0.45)], 0.35)
    s.cut(back(pipes), 'chrome', ['champagne'])
    s.cut(lambda p, n: back(pipes)(p, n) - 0.014, 'black', ['chrome'])
    s.cut(lambda p, n: np.minimum(0.27 - p[:, 1], -n[:, 1] - 0.6), 'rubber', ['champagne', 'dark'])

    arches(parts, s, k['axles'], (0.408, 0.408), 0.392, 'champagne', 0.94)
    parts.skin(s)
    parts.add('copper', *egg((1.03, 1.145, 0.80), (0.115, 0.075, 0.085), 14, 9, 2.6))
    parts.add('black', *tube([(0.80, 1.06, 0.86), (0.90, 1.075, 0.84), (0.97, 1.09, 0.82)], [0.03, 0.025, 0.03], 8))
    # One smooth dish with five slots near its edge
    hole = blob([(0.60, 0), (0.67, -0.17), (0.80, -0.30), (0.90, -0.17), (0.915, 0), (0.90, 0.17), (0.80, 0.30), (0.67, 0.17)], 0.7)
    for z in k['axles']:
        wheel(parts, 0.935 - 0.125, z, 0.386, 0.25, 'copperrim', hole, 5, 0.03, 0.80, 'copperrim')
    parts.slim(0.0018, 0.03)
    mirrored(parts)
    return parts


if __name__ == '__main__':
    parts = supercar()
    print('supercar', parts.save(sys.argv[1], 'supercar', 0.66, (-0.72, 0.02, 4.65), 0.58), 'triangles')
    parts = sedan()
    print('sedan', parts.save(sys.argv[2], 'sedan', 0.62, (-6.12, 0.02, 4.32), 0.52), 'triangles')

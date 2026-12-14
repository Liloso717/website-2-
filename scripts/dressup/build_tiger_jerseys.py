"""
Build the 615 Tiger Jersey colorways for the dress-up game.

From one photo of the white/blue/red jersey this script:
  1. cuts the front jersey off its white background,
  2. recolors it into every colorway (base / stripe / accent),
  3. saves a product picture per colorway  -> src/assets/product-art/<id>.webp
  4. warps it onto base-1's front canvas   -> src/assets/fit-layers/base-1/<id>.webp

Usage: python3 scripts/dressup/build_tiger_jerseys.py <jersey-photo.png>
"""
import os
import sys

import cv2
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
ART_DIR = os.path.join(ROOT, 'src/assets/product-art')
FIT_DIR = os.path.join(ROOT, 'src/assets/fit-layers/base-1')
BASE_W, BASE_H = 848, 1264  # base-1 front image size

C = {
    'red': (200, 26, 38),
    'white': (246, 246, 244),
    'blue': (22, 62, 205),
    'black': (24, 24, 28),
    'silver': (190, 192, 198),
}

# (number from the colorway sheet, base, stripe, accent)
COLORWAYS = [
    ('00', 'white', 'blue', 'red'),
    ('01', 'red', 'white', 'blue'),
    ('02', 'red', 'blue', 'white'),
    ('06', 'red', 'blue', 'black'),
    ('07', 'white', 'red', 'blue'),
    ('11', 'white', 'blue', 'black'),
    ('12', 'white', 'black', 'blue'),
    ('13', 'blue', 'red', 'white'),
    ('14', 'blue', 'white', 'red'),
    ('15', 'blue', 'black', 'red'),
    ('16', 'blue', 'silver', 'red'),
    ('17', 'blue', 'red', 'black'),
    ('18', 'blue', 'white', 'black'),
    ('21', 'black', 'blue', 'red'),
    ('23', 'black', 'red', 'blue'),
    ('24', 'black', 'white', 'blue'),
    ('25', 'silver', 'red', 'blue'),
    ('26', 'silver', 'blue', 'red'),
    ('29', 'silver', 'blue', 'black'),
    ('30', 'silver', 'black', 'blue'),
]

# Patches that keep their own colors (tiger crest, STU, cashville, sleeve crests), in photo pixels
LOGO_BOXES = [(104, 244, 184, 342), (248, 298, 306, 356), (338, 298, 462, 342),
              (16, 436, 84, 490), (486, 402, 558, 498)]


def item_id(base, stripe, accent):
    return f'tiger-jersey-{base}-{stripe}-{accent}'


def cut_front(img):
    g = cv2.GaussianBlur(img.min(axis=2), (9, 9), 0)
    m = (g < 248).astype(np.uint8) * 255
    m[:195, :] = 0
    # The second jersey on the rack starts here; keep only the first one.
    cut = np.array([(522, 180), (524, 380), (558, 440), (558, 500), (548, 560), (548, 1086),
                    (1448, 1086), (1448, 0), (522, 0)], np.int32)
    cv2.fillPoly(m, [cut], 0)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    k = 1 + int(np.argmax(st[1:, 4]))
    m = np.where(lab == k, 255, 0).astype(np.uint8)
    cnts, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    full = np.zeros_like(m)
    cv2.drawContours(full, cnts, -1, 255, -1)
    full[975:, :] = 0  # floor shadow under the hem
    full = cv2.GaussianBlur(full, (3, 3), 0)
    return full


def recolor(img, base, stripe, accent):
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV).astype(np.float32)
    h, s, v = hsv[..., 0] * 2, hsv[..., 1] / 255, hsv[..., 2] / 255
    blue_w = np.clip((s - 0.25) / 0.35, 0, 1) * ((h > 195) & (h < 260))
    red_w = np.clip((s - 0.25) / 0.35, 0, 1) * ((h > 330) | (h < 20))
    base_w = np.clip(1 - blue_w - red_w, 0, 1)

    def shade(ref):
        return np.clip(v / ref, 0, 1.15)[..., None]

    def col(name):
        r, g, b = C[name]
        return np.array([b, g, r], np.float32)[None, None, :]

    out = (base_w[..., None] * col(base) * shade(0.95)
           + blue_w[..., None] * col(stripe) * shade(0.72)
           + red_w[..., None] * col(accent) * shade(0.72))
    # Dark ink (outlines, lettering) stays dark on any base.
    ink = np.clip((0.35 - v) / 0.2, 0, 1)[..., None] * (s < 0.3)[..., None]
    out = out * (1 - ink) + img.astype(np.float32) * ink
    out = np.clip(out, 0, 255).astype(np.uint8)
    # Inside the patches keep the original colors, except plain fabric and stripes,
    # so the patches sit on the new colorway without a white box around them.
    keep = ((blue_w < 0.4) & ~((v > 0.82) & (s < 0.18))).astype(np.uint8)
    keep = cv2.GaussianBlur(keep * 255, (3, 3), 0)[..., None] / 255.0
    for x0, y0, x1, y1 in LOGO_BOXES:
        k = keep[y0:y1, x0:x1]
        out[y0:y1, x0:x1] = (img[y0:y1, x0:x1] * k + out[y0:y1, x0:x1] * (1 - k)).astype(np.uint8)
    return out


# Jersey photo points -> base-1 body points (pixels on the 848x1264 base image)
PAIRS = [
    ((197, 173), (352, 244)), ((349, 173), (500, 244)),      # collar tips at the neck
    ((273, 313), (426, 300)),                                  # V-neck
    ((100, 240), (268, 280)), ((460, 240), (588, 280)),      # shoulders
    ((47, 300), (248, 330)), ((520, 307), (608, 330)),       # sleeve tops, outer
    ((96, 427), (304, 412)), ((464, 427), (552, 412)),       # armpits
    ((25, 600), (240, 500)), ((535, 600), (614, 500)),       # sleeve middles, outer
    ((85, 600), (300, 512)), ((475, 600), (554, 512)),       # sleeve middles, inner
    ((13, 927), (236, 636)), ((91, 920), (284, 640)),        # left cuff
    ((549, 920), (620, 636)), ((469, 920), (572, 640)),      # right cuff
    ((98, 700), (300, 540)), ((462, 700), (556, 540)),       # body sides
    ((100, 960), (296, 662)), ((460, 960), (560, 662)), ((280, 965), (428, 666)),  # hem
    ((280, 520), (426, 430)),                                  # chest
    ((0, 160), (226, 230)), ((565, 160), (630, 230)),        # outer frame
    ((0, 980), (222, 680)), ((565, 980), (634, 680)),
]


def warp_to_body(rgba, pairs=None):
    pairs = pairs or PAIRS
    src = np.array([p[0] for p in pairs], np.float32)
    dst = np.array([p[1] for p in pairs], np.float32)
    rect = (0, 0, int(src[:, 0].max()) + 2, int(src[:, 1].max()) + 2)
    sub = cv2.Subdiv2D(rect)
    for p in src:
        sub.insert((float(p[0]), float(p[1])))
    out = np.zeros((BASE_H, BASE_W, 4), np.uint8)
    lookup = {(round(float(x)), round(float(y))): i for i, (x, y) in enumerate(src)}
    for t in sub.getTriangleList():
        pts = [(t[0], t[1]), (t[2], t[3]), (t[4], t[5])]
        try:
            idx = [lookup[(round(x), round(y))] for x, y in pts]
        except KeyError:
            continue
        s_tri = src[idx]
        d_tri = dst[idx]
        x, y, w, h = cv2.boundingRect(d_tri)
        if w <= 0 or h <= 0:
            continue
        M = cv2.getAffineTransform(s_tri, d_tri - np.float32([x, y]))
        patch = cv2.warpAffine(rgba, M, (w, h), flags=cv2.INTER_LINEAR,
                               borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0, 0))
        mask = np.zeros((h, w), np.uint8)
        cv2.fillConvexPoly(mask, np.int32(d_tri - np.float32([x, y])), 255)
        cv2.polylines(mask, [np.int32(d_tri - np.float32([x, y]))], True, 255, 1)
        x0, y0 = max(x, 0), max(y, 0)
        x1, y1 = min(x + w, BASE_W), min(y + h, BASE_H)
        if x1 <= x0 or y1 <= y0:
            continue
        p = patch[y0 - y:y1 - y, x0 - x:x1 - x]
        mk = mask[y0 - y:y1 - y, x0 - x:x1 - x] > 0
        region = out[y0:y1, x0:x1]
        region[mk] = np.where(p[mk][:, 3:4] >= region[mk][:, 3:4], p[mk], region[mk])
    return out


def main(path):
    img = cv2.imread(path)
    mask = cut_front(img)
    ys, xs = np.nonzero(mask > 8)
    x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
    os.makedirs(ART_DIR, exist_ok=True)
    os.makedirs(FIT_DIR, exist_ok=True)
    for _num, base, stripe, accent in COLORWAYS:
        rec = recolor(img, base, stripe, accent)
        rgba = np.dstack([rec, mask])
        art = rgba[y0:y1, x0:x1]
        scale = 520 / art.shape[0]
        art = cv2.resize(art, (round(art.shape[1] * scale), 520), interpolation=cv2.INTER_AREA)
        iid = item_id(base, stripe, accent)
        cv2.imwrite(os.path.join(ART_DIR, f'{iid}.webp'), art, [cv2.IMWRITE_WEBP_QUALITY, 82])
        fit = warp_to_body(rgba)
        cv2.imwrite(os.path.join(FIT_DIR, f'{iid}.webp'), fit, [cv2.IMWRITE_WEBP_QUALITY, 82])
        print(iid)


if __name__ == '__main__':
    main(sys.argv[1])

"""
Build the 615 Titans Jersey for the dress-up game from its 3-view photo.

Writes src/assets/product-art/<id>.webp and src/assets/fit-layers/base-1/<id>.webp.
Usage: python3 scripts/dressup/build_titans_jersey.py <titans-photo.jpg>
"""
import os
import sys

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
from build_tiger_jerseys import ART_DIR, FIT_DIR, warp_to_body  # noqa: E402

ITEM_ID = 'titans-615-jersey'

# Front-jersey photo points -> base-1 body points (848x1264 base image)
PAIRS = [
    ((300, 262), (352, 244)), ((600, 262), (500, 244)),      # collar tips at the neck
    ((450, 587), (426, 352)),                                  # V-neck
    ((120, 367), (256, 266)), ((727, 367), (600, 266)),      # shoulders
    ((53, 440), (238, 320)), ((815, 447), (618, 320)),       # sleeve tops, outer
    ((147, 560), (304, 412)), ((720, 560), (552, 412)),      # armpits
    ((22, 1067), (240, 500)), ((838, 1067), (614, 500)),     # sleeve middles, outer
    ((135, 1067), (300, 512)), ((727, 1067), (554, 512)),    # sleeve middles, inner
    ((14, 1480), (236, 636)), ((133, 1473), (284, 640)),     # left cuff
    ((850, 1480), (620, 636)), ((733, 1473), (572, 640)),    # right cuff
    ((147, 1200), (300, 540)), ((727, 1200), (556, 540)),    # body sides
    ((147, 1533), (296, 662)), ((733, 1533), (560, 662)), ((440, 1547), (428, 666)),  # hem
    ((440, 800), (426, 430)),                                  # chest
    ((0, 240), (226, 230)), ((860, 240), (630, 230)),        # outer frame
    ((0, 1570), (222, 680)), ((860, 1570), (634, 680)),
]


def cut_front(img):
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    g = cv2.GaussianBlur(img.min(axis=2), (7, 7), 0)
    m = (g < 232).astype(np.uint8) * 255
    # Wooden hanger: orange-brown pixels near the collar.
    wood = ((hsv[..., 0] > 5) & (hsv[..., 0] < 25) & (hsv[..., 1] > 90)).astype(np.uint8)
    wood[430:, :] = 0
    m[wood > 0] = 0
    m[:250, :] = 0
    # The second jersey on the rack starts past this line.
    cut = np.array([(810, 0), (810, 560), (852, 610), (870, 1500), (870, 1750), (2336, 1750), (2336, 0)], np.int32)
    cv2.fillPoly(m, [cut], 0)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    k = 1 + int(np.argmax(st[1:, 4]))
    m = np.where(lab == k, 255, 0).astype(np.uint8)
    cnts, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    full = np.zeros_like(m)
    cv2.drawContours(full, cnts, -1, 255, -1)
    full[1542:, :] = 0  # floor shadow
    return cv2.GaussianBlur(full, (3, 3), 0)


def main(path):
    img = cv2.imread(path)
    mask = cut_front(img)
    rgba = np.dstack([img, mask])
    ys, xs = np.nonzero(mask > 8)
    art = rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    scale = 520 / art.shape[0]
    art = cv2.resize(art, (round(art.shape[1] * scale), 520), interpolation=cv2.INTER_AREA)
    os.makedirs(ART_DIR, exist_ok=True)
    cv2.imwrite(os.path.join(ART_DIR, f'{ITEM_ID}.webp'), art, [cv2.IMWRITE_WEBP_QUALITY, 85])
    fit = warp_to_body(rgba, PAIRS)
    cv2.imwrite(os.path.join(FIT_DIR, f'{ITEM_ID}.webp'), fit, [cv2.IMWRITE_WEBP_QUALITY, 85])
    print(ITEM_ID)


if __name__ == '__main__':
    main(sys.argv[1])

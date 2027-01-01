"""Hangs the art wall in the museum: fits the pictures into rows of the same width, packs them into one
picture (public/assets/villa/art-wall.webp) and writes their places into src/room3d/museumCatalog.ts.

Run from the top of the repo after adding a picture to ROWS:  python3 scripts/house/hang_art_wall.py
"""
import re
from PIL import Image

ART, LOOK, PIC = 'src/assets/images/art/', 'src/assets/images/lookbook/', 'src/assets/images/'
CATALOG = 'src/room3d/museumCatalog.ts'
G, NEW = 'Biggs Art Gallery', 'Biggs Museum'
# Top row first, left to right: item, name in the catalog, file, title, note
ROWS = [
    [
        ('art-peace-suit', 'peaceSuitUrl', ART + 'peace-suit', 'Peace Sign in Houndstooth', G),
        ('art-diamond-shades', 'diamondShadesUrl', ART + 'diamond-shades', 'Diamond Biggs Logo', G),
        ('art-money-dance', 'moneyDanceUrl', ART + 'money-dance', 'Money Dance', G),
        ('art-green-leather', 'greenLeatherUrl', ART + 'green-leather', 'Green Leather on the Stool', G),
        ('studio-photo-3', 'monochromeUrl', PIC + 'villa_photo_monochrome', 'After-Hours Monochrome', 'Photo Frame'),
        ('art-pink-point', 'pinkPointUrl', ART + 'pink-point', 'Color Pop Pose', G),
        ('art-twin-suits', 'twinSuitsUrl', ART + 'twin-suits', 'Two Biggs, Two Suits', G),
    ],
    [
        ('museum-crew', 'crewUrl', LOOK + 'crew', 'Seven Biggs on the Crosswalk', NEW),
        ('museum-flame-sheet', 'flameSheetUrl', LOOK + 'flame-turn', '717 Flame Set, All Around', NEW),
        ('museum-rooftop', 'rooftopUrl', ART + 'rooftop', 'Nashville Rooftop', NEW),
        ('art-casino-cash', 'casinoCashUrl', 'public/assets/aistudio/IMG_0740_9703559c.jpeg', 'High-Stakes Poker Table', G),
        ('museum-tsu-sheet', 'tsuSheetUrl', ART + 'tsu-sheet', 'Tennessee State 615 Set', NEW),
        ('museum-tiger-airport', 'tigerAirportUrl', LOOK + 'tiger-airport', 'Teal Tiger Travel Fit', NEW),
    ],
    [
        ('museum-flame-airport', 'flameAirportUrl', LOOK + 'flame-airport', '717 Flame Set at the Airport', NEW),
        ('museum-tsu-cap-sheet', 'tsuCapSheetUrl', ART + 'tsu-cap-sheet', 'Tennessee State 615, With the Cap', NEW),
        ('museum-black-white', 'blackWhiteUrl', LOOK + 'black-white', 'Black Long Sleeve, White Denim', NEW),
        ('art-executive-boardroom', 'boardroomUrl', 'public/assets/aistudio/temp_image_209A0C9C-96B0-4974-81B6-EB93BBDFBD7B_8da75d00.jpeg', 'TheWclubbiggs Executive Boardroom', G, (0, 160, 768, 1184)),
        ('art-blue-money', 'blueMoneyUrl', ART + 'blue-money', 'Blue Money', G),
        ('museum-figure', 'figureUrl', LOOK + 'figure', 'Biggs, the Figure', NEW),
        ('art-on-the-mic', 'onTheMicUrl', ART + 'on-the-mic', 'On the Mic', G),
    ],
    [
        ('art-cash-run', 'cashRunUrl', ART + 'cash-run', 'Cash Run', G),
        ('art-figure-set', 'figureSetUrl', ART + 'figure-set', 'Biggs Figure Set', G),
        ('studio-photo-6', 'turntableUrl', PIC + 'villa_photo_turntable', '360° Turntable Hero Still', 'Interactive Visual'),
        ('art-car-lift', 'carLiftUrl', ART + 'car-lift', 'Lifting the Whip', G),
        ('art-rock-on', 'rockOnUrl', ART + 'rock-on', 'Rock On in Houndstooth', G),
        ('art-diamond-smile', 'diamondSmileUrl', ART + 'diamond-smile', 'Diamond Biggs Logo, Smiling', G),
        ('studio-photo-5', 'markUrl', 'public/assets/aistudio/HUyqsQnXwAEdS4F_a06d8460', 'Thewclubbiggs Signature Mark', 'Official Artwork'),
    ],
]
WIDE, GAP, DOWN = 3.4, 0.08, 0.082  # metres
LEFT_Z, TOP_Y = 0.28, 6.2
PX, SEAM = 2048, 6

files = [spec[2] for row in ROWS for spec in row]
assert len(files) == len(set(files)), 'A picture is on the wall twice'


def load_art(spec):
    path = spec[2] if spec[2].endswith(('.webp', '.jpeg', '.jpg', '.png')) else spec[2] + '.webp'
    im = Image.open(path).convert('RGB')
    return im.crop(spec[5]) if len(spec) > 5 else im


rows = [[(spec[:5], load_art(spec)) for spec in row] for row in ROWS]
strips, places, top = [], [], TOP_Y
for row in rows:
    shapes = [im.width / im.height for _, im in row]
    high = (WIDE - GAP * (len(row) - 1)) / sum(shapes)
    tall = round((PX - SEAM * (len(row) - 1)) / sum(shapes))
    z, x, strip = LEFT_Z, 0, []
    for (spec, im), shape in zip(row, shapes):
        w = min(round(tall * shape), PX - x)
        strip.append((im.resize((w, tall), Image.LANCZOS), x))
        places.append((spec, shape * high, high, top - high / 2, z - shape * high / 2, x, w, len(strips)))
        z -= shape * high + GAP
        x += w + SEAM
    strips.append((strip, tall))
    top -= high + DOWN
print('lowest edge', round(top + DOWN, 3))

height = sum(t for _, t in strips) + SEAM * (len(strips) - 1)
sheet, tops, y = Image.new('RGB', (PX, height), (20, 20, 20)), [], 0
for strip, tall in strips:
    tops.append((y, tall))
    for im, x in strip:
        sheet.paste(im, (x, y))
    y += tall + SEAM
sheet.save('public/assets/villa/art-wall.webp', quality=84, method=6)
print('picture', sheet.size)

entries = ''
for (item, name, _, title, note), w, h, y, z, x, pw, r in places:
    # Half a pixel in, so the edges don't pick up the picture next door
    crop = [(x + 0.5) / PX, (tops[r][0] + 0.5) / height, (x + pw - 0.5) / PX, (sum(tops[r]) - 0.5) / height]
    entries += (
        f"  {{\n    item: '{item}',\n    url: {name},\n    title: '{title}',\n    note: '{note}',\n"
        f'    size: [{w:.3f}, {h:.3f}],\n    at: [LEFT_X, {y:.3f}, {z:.3f}],\n    turn: FACING_RIGHT,\n'
        f"    crop: [{', '.join(f'{c:.4f}' for c in crop)}],\n  }},\n"
    )
code = open(CATALOG).read()
code, n = re.subn(r"(  // The art wall[^\n]*\n).*?(\n\];)", lambda m: m[1] + entries.rstrip('\n') + m[2], code, count=1, flags=re.S)
assert n == 1, 'Marker not found in the catalog'
open(CATALOG, 'w').write(code)

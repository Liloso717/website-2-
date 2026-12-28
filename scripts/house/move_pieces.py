"""Moves furniture inside the packed room files, without going back to Blender.

    python3 scripts/house/move_pieces.py public/assets/villa

Each move picks the pieces whose middle is inside a box and turns and shifts them. A file remembers the moves it has
had, so running this again only does the new ones. Bump ?v= in detailedRooms.ts afterwards.
"""
import json, struct, sys
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

# file, name of the move, box (low corner, high corner), quarter turns about a point (x, z), and how far to shift
MOVES = [
    # The man cave: the sofa faces its TV, with the dice either side of the view
    ("studio.glb", "cave-sofa", (-2.36, 0.0, -0.75), (-0.9, 1.2, 0.05), 90, (-1.62, -0.38), (-0.32, 0, -0.38)),
    ("studio.glb", "cave-die-near", (-2.4, 0.0, -1.1), (-1.8, 0.6, -0.9), 0, (0, 0), (0.88, 0, 0.6)),
    # The house grew: the pit went into the tall hall, and the bowl got bigger, out in the open where the pit was
    ("studio.glb", "pit-gone", (-6.6, 0.0, -1.0), (-4.7, 0.7, 1.0), "drop", None, None),
    ("studio.glb", "ring-light", (-4.4, 0.0, 0.6), (-3.6, 2.3, 1.3), 0, (0, 0), (0.3, 0, 5.82)),
    ("studio.glb", "bowl", (-3.7, 0.0, -1.3), (-2.36, 1.4, 0.05), "grow", (-2.98, 0.06, -0.62, 1.5), (-2.27, 0, 0.67)),
    # The front door is one that opens now, a lamp makes way for the walkway, and so does the supercar
    ("outside.glb", "door-gone", (-2.5, 0.1, 0.34), (-1.3, 2.65, 0.46), "drop", None, None),
    ("outside.glb", "walk-lamp", (-1.1, 0.0, 3.75), (-0.8, 0.7, 4.1), 0, (0, 0), (-2.05, 0, 0)),
    ("outside.glb", "tuft-near", (-0.7, 0.0, 2.1), (0.2, 0.7, 2.9), 0, (0, 0), (0.65, 0, -0.25)),
    ("outside.glb", "tuft-mid", (0.7, 0.0, 2.6), (1.5, 0.7, 3.3), 0, (0, 0), (0.5, 0, 0)),
    ("outside.glb", "supercar", (-2.1, 0.0, 2.95), (0.5, 1.1, 6.2), 0, (0, 0), (1.32, 0, 0.1)),
    ("studio.glb", "cave-dice-far", (-1.3, 0.0, -1.1), (-0.85, 1.0, -0.9), 0, (0, 0), (-0.12, 0, -0.32)),
    # The bowl and the pit are one thing now, drawn in buildUgcStudio.ts
    ("studio.glb", "bowl-gone", (-6.3, -0.04, -0.95), (-4.2, 1.95, 1.05), "drop", None, None),
    # Wider ways through: the lights and pots stand back from a pair of front doors, and the donut leaves the back one
    ("outside.glb", "door-light-left", (-2.82, 1.88, 0.27), (-2.64, 2.3, 0.43), 0, (0, 0), (-0.2, 0, 0)),
    ("outside.glb", "door-light-right", (-1.16, 1.88, 0.27), (-0.98, 2.3, 0.43), 0, (0, 0), (0.2, 0, 0)),
    ("outside.glb", "pot-left", (-3.3, 0.1, 0.7), (-2.3, 1.2, 1.75), 0, (0, 0), (-0.4, -0.11, 0.9)),
    ("outside.glb", "pot-right", (-1.4, 0.1, 0.7), (-0.4, 1.2, 1.75), 0, (0, 0), (0.42, -0.11, 0.9)),
    ("studio.glb", "donut", (-1.45, 0.0, -2.95), (-0.8, 1.6, -1.4), 180, (-1.1, -2.155), (-5.21, 0, 2.405)),
    ("showroom.glb", "plant", (-0.2, 0.05, -2.05), (0.65, 1.62, -1.3), 0, (0, 0), (0, 0, 0.4)),
    # Space out furniture across the expanded depth of the showroom, loft, and studio
    ("furniture.glb", "space-velvet-chair", (4.2, 0.0, 0.0), (5.4, 1.0, 1.2), 0, (0, 0), (0.10, 0, 4.59)),
    ("furniture.glb", "space-loft-desk", (3.35, 3.5, -0.75), (5.0, 5.0, 0.8), 0, (0, 0), (0.25, 0, 1.40)),
    ("furniture.glb", "space-loft-lounge", (0.8, 3.5, -2.5), (3.34, 4.6, -0.2), 0, (0, 0), (0, 0, 0.70)),
    ("furniture.glb", "space-loft-bed", (3.36, 3.5, -3.7), (5.4, 4.8, -1.5), 0, (0, 0), (0.17, 0, 0)),
    ("furniture.glb", "space-loft-nightstand", (3.0, 3.5, -3.7), (3.355, 4.8, -2.6), 0, (0, 0), (0.17, 0, 0)),
    ("showroom.glb", "space-jewelry-case", (0.9, 0.0, 0.1), (2.2, 1.3, 0.85), 0, (0, 0), (0.60, 0, 1.87)),
    ("showroom.glb", "space-lookbook-shelf", (0.95, 0.0, -1.5), (2.0, 1.8, -0.85), 0, (0, 0), (-1.18, 0, 3.03)),
    ("showroom.glb", "space-work-table", (3.2, 0.0, -1.75), (5.05, 1.2, -0.75), 0, (0, 0), (0, 0, 0.70)),
    ("showroom.glb", "space-mannequin", (5.05, 0.0, -1.5), (5.55, 1.8, -0.85), 0, (0, 0), (-0.04, 0, 2.23)),
    ("studio.glb", "space-cave-furniture", (-2.35, 0.0, -1.60), (-0.90, 1.0, 0.0), 0, (0, 0), (0, 0, 1.25)),
    # The very first turn left the sofa's back to the TV. Now its seats face the screen
    ("studio.glb", "cave-sofa-about", (-2.36, 0.0, -0.35), (-1.53, 1.2, 1.3), 180, (-1.94, 0.49), (0, 0, 0)),
    # The Lookbook's shelf was at the foot of the stairs. It's flat on the wall by the front window now
    ("showroom.glb", "lookbook-shelf-window", (-0.4, 0.0, 1.35), (0.9, 1.9, 2.4), 76.25, (0.3, 1.85), (-0.64, 0, 4.1)),
    # Wider, gentler stairs are drawn in buildArchitecture.ts. These are the old ones, round the plant that stays under them
    ("showroom.glb", "stairs-gone-low", (-0.26, -0.3, -0.98), (0.8, 3.2, 1.0), "drop", None, None),
    ("showroom.glb", "stairs-gone-high", (-0.26, 1.62, -3.0), (0.8, 3.7, -0.9), "drop", None, None),
    # Room to walk between things: the case nearer the front, the loft's sofa at the foot of the bed
    ("showroom.glb", "case-forward", (1.5, 0.0, 1.9), (2.85, 1.3, 2.8), 0, (0, 0), (0.15, 0, 0.65)),
    ("furniture.glb", "lounge-by-bed", (0.8, 3.5, -1.8), (3.34, 4.6, 0.5), 0, (0, 0), (1.35, 0, 0.10)),
    ("furniture.glb", "velvet-chair-corner", (4.3, 0.0, 4.5), (5.55, 1.0, 5.8), 0, (0, 0), (0.10, 0, 0.20)),
    # The studio opens into a garage where its outside wall was, and the donut goes against the new one
    ("studio.glb", "donut-garage", (-6.75, 0.0, -0.6), (-5.95, 1.7, 1.1), 0, (0, 0), (-5.19, 0, 5.65)),
]
TYPES = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}


def load(path):
    data = open(path, "rb").read()
    n = struct.unpack("<I", data[12:16])[0]
    return json.loads(data[20 : 20 + n]), bytearray(data[28 + n :])


def save(path, doc, blob):
    text = json.dumps(doc, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    body = struct.pack("<II", len(text), 0x4E4F534A) + text + struct.pack("<II", len(blob), 0x004E4942) + bytes(blob)
    open(path, "wb").write(b"glTF" + struct.pack("<II", 2, 12 + len(body)) + body)


def view(doc, blob, i, width):
    acc = doc["accessors"][i]
    buf = doc["bufferViews"][acc["bufferView"]]
    kind = np.dtype(TYPES[acc["componentType"]])
    start = buf.get("byteOffset", 0) + acc.get("byteOffset", 0)
    return np.ndarray((acc["count"], width), kind, blob, start, (buf.get("byteStride", kind.itemsize * width), kind.itemsize))


def pieces(points, faces):
    """Which piece each point belongs to. Points in the same place count as joined."""
    _, same = np.unique(np.round(points / 0.0005).astype(np.int64), axis=0, return_inverse=True)
    same = same.ravel()
    a = np.concatenate([same[faces[:, 0]], same[faces[:, 1]]])
    b = np.concatenate([same[faces[:, 1]], same[faces[:, 2]]])
    size = same.max() + 1
    _, label = connected_components(coo_matrix((np.ones(len(a)), (a, b)), shape=(size, size)), directed=False)
    return label[same]


if __name__ == "__main__":
    folder = sys.argv[1]
    for name in sorted({m[0] for m in MOVES}):
        path = f"{folder}/{name}"
        doc, blob = load(path)
        extras = doc["asset"].setdefault("extras", {})
        done = extras.setdefault("moves", [])
        todo = [m for m in MOVES if m[0] == name and m[1] not in done]
        if not todo:
            continue
        for node in doc["nodes"]:
            if "mesh" not in node:
                continue
            part = doc["meshes"][node["mesh"]]["primitives"][0]
            stored = view(doc, blob, part["attributes"]["POSITION"], 3)
            normal = view(doc, blob, part["attributes"]["NORMAL"], 3)
            scale = np.array(node["scale"])
            points = stored * scale
            faces = view(doc, blob, part["indices"], 1).reshape(-1, 3).astype(int)
            label = pieces(points, faces)
            count = np.bincount(label)
            shifted, turned = points.copy(), normal.astype(float)
            for _, title, lo, hi, turn, pivot, shift in todo:
                # Where things are after the moves before this one
                points = shifted.copy()
                low = np.full((len(count), 3), np.inf)
                high = -low
                np.minimum.at(low, label, points)
                np.maximum.at(high, label, points)
                middle = (low + high) / 2
                px, pz = pivot if isinstance(pivot, tuple) and len(pivot) == 2 else (pivot, None)
                pick = ((middle >= lo) & (middle <= hi)).all(1)[label]
                if not pick.any():
                    continue
                if turn == "drop":
                    # Shrunk to nothing, under the floor
                    shifted[pick] = (np.array(lo) + np.array(hi)) / 2 * [1, 0, 1] + [0, -0.05, 0]
                    print(name, title, node["name"], int(pick.sum()), "points gone")
                    continue
                if turn == "grow":
                    shifted[pick] = (points[pick] - [px[0], px[1], px[2]]) * px[3] + [px[0], px[1], px[2]] + shift
                    print(name, title, node["name"], int(pick.sum()), "points grown")
                    continue
                c, s = np.cos(np.radians(turn)), np.sin(np.radians(turn))
                x, z = points[pick, 0] - px, points[pick, 2] - pz
                shifted[pick, 0] = c * x + s * z + px + shift[0]
                shifted[pick, 2] = -s * x + c * z + pz + shift[2]
                shifted[pick, 1] += shift[1]
                nx, nz = turned[pick, 0].copy(), turned[pick, 2].copy()
                turned[pick, 0], turned[pick, 2] = c * nx + s * nz, -s * nx + c * nz
                print(name, title, node["name"], int(pick.sum()), "points")
            # A house this long can need a coarser step to fit in 16 bits
            step = max(scale[0], np.abs(shifted).max() / 32000)
            node["scale"] = [step] * 3
            q = np.round(shifted / step)
            stored[:] = q
            normal[:] = np.round(turned)
            acc = doc["accessors"][part["attributes"]["POSITION"]]
            acc["min"], acc["max"] = q.min(0).tolist(), q.max(0).tolist()
        done.extend(m[1] for m in todo)
        save(path, doc, blob)

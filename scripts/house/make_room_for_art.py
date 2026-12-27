"""Takes the old picture frames off the left museum wall, and the placeholder necklaces out of the showroom
case, in the packed room files. Biggs's art wall (buildArtWall.ts) and jewelry (buildJewelry.ts) go there.

    python3 scripts/house/make_room_for_art.py public/assets/villa

Bump ?v= in detailedRooms.ts afterwards. Run it again whenever the rooms are repacked from Blender.
"""
import json, struct, sys
import numpy as np

# file, box to empty (low corner, high corner), and which materials
CLEAR = [
    ("museum.glb", (-6.75, 4.33, -2.95), (-6.38, 6.2, 0.62), {"lamp", "metal", "satin"}),
    ("showroom.glb", (1.0, 0.752, 0.22), (2.1, 1.172, 0.74), {"metal", "gloss", "plush"}),
]
TYPES = {5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}

for name, low, high, materials in CLEAR:
    path = f"{sys.argv[1]}/{name}"
    data = open(path, "rb").read()
    n = struct.unpack("<I", data[12:16])[0]
    doc = json.loads(data[20 : 20 + n])
    blob = bytearray(data[28 + n :])

    def view(i, width):
        acc = doc["accessors"][i]
        buf = doc["bufferViews"][acc["bufferView"]]
        kind = np.dtype(TYPES[acc["componentType"]])
        start = buf.get("byteOffset", 0) + acc.get("byteOffset", 0)
        stride = buf.get("byteStride", kind.itemsize * width)
        return np.ndarray((acc["count"], width), kind, blob, start, (stride, kind.itemsize))

    for node in doc["nodes"]:
        if node.get("name") not in materials or "mesh" not in node:
            continue
        part = doc["meshes"][node["mesh"]]["primitives"][0]
        points = view(part["attributes"]["POSITION"], 3) * np.array(node["scale"])
        index = view(part["indices"], 1)
        faces = index.reshape(-1, 3)
        at = points[faces.astype(int)]
        gone = ((at >= low) & (at <= high)).all(axis=(1, 2))
        kept = faces[~gone].copy()
        index[: kept.size, 0] = kept.ravel()
        doc["accessors"][part["indices"]]["count"] = int(kept.size)
        print(name, node["name"], "took out", int(gone.sum()), "of", len(gone))

    text = json.dumps(doc, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    body = struct.pack("<II", len(text), 0x4E4F534A) + text + struct.pack("<II", len(blob), 0x004E4942) + bytes(blob)
    open(path, "wb").write(b"glTF" + struct.pack("<II", 2, 12 + len(body)) + body)

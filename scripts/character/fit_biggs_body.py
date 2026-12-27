"""
Fits the 3D Biggs model (one solid mesh, arms held out) to the joints the villa's Biggs already moves with.

    python3 scripts/character/fit_biggs_body.py model.glb public/assets/biggs-3d/body.glb fit.npz art.png face.jpg

fit.npz gets his measurements, art.png is the front picture he was made from, and face.jpg is a sharp close-up
for the fine skin detail (src/assets/images/model_base1_zoom_detail_1796830263122.jpg).
Needs numpy, scipy, numba, opencv and Pillow. The original model is about 17 MB, so it isn't kept in the repo.

What it does:
  1. Marks which part of the body every point belongs to, and blends the marks around each joint.
  2. Works out, for every joint, how to bring the model's limb onto the game's limb (same place, same length).
  3. Takes the painted-in glare off his skin, and gives skin, cloth, hair and gold their own shine.
  4. Splits him into head, hands, neck and body, so his other outfits can keep his real head, hands and chain.
  5. Paints his artwork back on at full quality (paint_art.py). His head and chain get a picture of their own.
  6. Adds a relaxed mouth he can move to from his grin.

Joint names match the groups in src/room3d/buildCharacter.ts.
"""
import io
import json
import struct
import sys

import cv2
import numpy as np
import scipy.sparse as sp
from PIL import Image
from scipy.sparse.linalg import splu

sys.path.insert(0, __file__.rsplit('/', 1)[0])
import paint_art

SRC, OUT, MEASURES, ART, CLOSE = sys.argv[1:6]
DEBUG = sys.argv[6] if len(sys.argv) > 6 else None  # a folder to look at the pictures in
H = 1.68  # His height in the villa, in metres
COLOR_SIZE, DETAIL_SIZE, SHINE_SIZE, HEAD_SIZE = 2048, 1024, 512, 2048

# ---------------------------------------------------------------- read the model
raw = open(SRC, 'rb').read()
head_len = struct.unpack('<I', raw[12:16])[0]
doc = json.loads(raw[20:20 + head_len])
blob = raw[20 + head_len + 8:]


def accessor(i):
    a = doc['accessors'][i]
    v = doc['bufferViews'][a['bufferView']]
    n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
    t = {5125: '<u4', 5123: '<u2', 5126: '<f4'}[a['componentType']]
    at = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    return np.frombuffer(blob, t, n * a['count'], at).reshape(-1, n).copy()


def image(texture):
    v = doc['bufferViews'][doc['images'][doc['textures'][texture]['source']]['bufferView']]
    at = v.get('byteOffset', 0)
    return np.asarray(Image.open(io.BytesIO(blob[at:at + v['byteLength']])).convert('RGB'))


prim = doc['meshes'][0]['primitives'][0]
at = prim['attributes']
tri = accessor(prim['indices']).reshape(-1, 3).astype(np.int64)
P0, N0, UV = accessor(at['POSITION']), accessor(at['NORMAL']), accessor(at['TEXCOORD_0'])
mat = doc['materials'][0]
color = image(mat['pbrMetallicRoughness']['baseColorTexture']['index'])
shine = image(mat['pbrMetallicRoughness']['metallicRoughnessTexture']['index'])
bumps = image(mat['normalTexture']['index'])

# The model faces +X and is 1 tall. The villa faces +Z with the floor at 0.
P = np.stack([-P0[:, 2], P0[:, 1] + 0.5, P0[:, 0]], 1).astype(np.float64)
N = np.stack([-N0[:, 2], N0[:, 1], N0[:, 0]], 1).astype(np.float64)


def finer(near):
    """Splits every edge whose middle is `near`, so that area can bend smoothly. The surface stays where it is"""
    global P, N, UV, tri
    e = np.stack([tri, np.roll(tri, -1, 1)], 2)
    mid = near((P[e[:, :, 0]] + P[e[:, :, 1]]) / 2)
    pairs, inv = np.unique(np.sort(e[mid], 1), axis=0, return_inverse=True)
    new = np.full(tri.shape, -1)
    new[mid] = len(P) + inv.ravel()
    halves = lambda a: np.concatenate([a, (a[pairs[:, 0]] + a[pairs[:, 1]]) / 2])
    P, N, UV = halves(P), halves(N), halves(UV)
    out = []
    for (a, b, c), (ab, bc, ca) in zip(tri, new):
        k = int(ab >= 0) + int(bc >= 0) + int(ca >= 0)
        if k == 0:
            out.append((a, b, c))
        elif k == 3:
            out += [(a, ab, ca), (ab, b, bc), (ca, bc, c), (ab, bc, ca)]
        else:
            # Turn it until the split edges come first
            while not (ab >= 0 and (k == 1 or bc >= 0)):
                a, b, c, ab, bc, ca = b, c, a, bc, ca, ab
            out += [(a, ab, c), (ab, b, c)] if k == 1 else [(ab, b, bc), (a, ab, bc), (a, bc, c)]
    tri = np.array(out)


# His mouth: where the lips meet the teeth, and how it closes
MOUTH_X, LIP_TOP, LIP_LOW, CORNER = 0.0236, 0.8884, 0.8757, 0.8908
for size_m in (0.011, 0.007):
    finer(lambda m: (np.abs(m[..., 0]) < 0.034) & (np.abs(m[..., 1] - 0.8815) < size_m + 0.008) & (m[..., 2] > 0.035))

px = (UV[:, 0] % 1 * (color.shape[1] - 1)).astype(int)
py = (UV[:, 1] % 1 * (color.shape[0] - 1)).astype(int)
soft = cv2.blur(color, (9, 9))
C = soft[py, px].astype(float)
ROUGH = cv2.blur(shine, (9, 9))[py, px, 1].astype(float)

# Points that share a spot, so seams in the picture don't tear the body
_, weld = np.unique(P.round(5), axis=0, return_inverse=True)
weld = weld.ravel()
nw = weld.max() + 1
count = np.bincount(weld, minlength=nw)


# ---
def to_weld(v):
    return np.stack([np.bincount(weld, v[:, k], nw) for k in range(v.shape[1])], 1) / count[:, None]


WP = to_weld(P)
WC = to_weld(C)
WR = to_weld(ROUGH[:, None])[:, 0]
wt = weld[tri]
edges = np.unique(np.sort(np.concatenate([wt[:, [0, 1]], wt[:, [1, 2]], wt[:, [2, 0]]]), 1), axis=0)
edges = edges[edges[:, 0] != edges[:, 1]]

# ---------------------------------------------------------------- joints in the model (his right is -X)
def side(s, p):
    return np.array([p[0] * s, p[1], p[2]], float)


HIP, KNEE, ANKLE = (0.058, 0.500, 0.010), (0.069, 0.296, -0.010), (0.089, 0.100, -0.036)
SHOULDER, ELBOW, WRIST = (0.115, 0.775, -0.015), (0.172, 0.650, -0.028), (0.228, 0.543, 0.019)
TIP = (0.250, 0.447, 0.036)
HEAD_Y, HEAD_SCALE, HAND_SCALE, FOOT_SCALE = 0.834, 1.06, 0.87, 0.92


def unit(v):
    return v / np.linalg.norm(v)


def hand_frame(s):
    """Axes of the hand: thumb side forward (+Z), fingers down (-Y), palm toward the body."""
    w, k = side(s, WRIST), side(s, TIP)
    down = unit(k - w)
    z = np.array([0, 0, 1.0])
    z = unit(z - down * (z @ down))
    x = np.cross(-down, z)
    return w, np.stack([x, -down, z])


# ---------------------------------------------------------------- 1. which part is each point?
x, y, z = WP.T
r, g, b = WC.T
is_hair = (WR > 105) & (WC.max(1) < 165) & (g < 88) & (r > b * 0.95) & (y > 0.70) & (np.abs(x) < 0.155)
# On his chest: his locs are the dullest thing there, and redder than the silver
on_chest = (y < 0.872) & (z > 0.02) & (np.abs(x) < 0.125)
is_hair = np.where(on_chest, (WR > 165) & (r > g * 1.18) & (y > 0.72), is_hair)
is_hair &= ~((x > -0.0455) & (x < 0.026) & (y < 0.872) & (z > 0.0))  # throat, chain and pendant
is_hair |= (y > 0.965)
adj = sp.coo_matrix((np.ones(len(edges)), (edges[:, 0], edges[:, 1])), (nw, nw))
adj = (adj + adj.T).tocsr()
deg = np.maximum(np.asarray(adj.sum(1)).ravel(), 1)
for _ in range(4):  # drop stray specks
    share = adj @ is_hair.astype(float) / deg
    is_hair = np.where(share > 0.62, True, np.where(share < 0.38, False, is_hair)) & (y > 0.70)
# The sides of each loc on his chest: dark next to his white tank, or darker than his skin
throat = (x > -0.0455) & (x < 0.026) & (y < 0.872) & (z > 0.0)
shade_of = WC @ [0.299, 0.587, 0.114]
on_tank = (y < 0.765) & (np.abs(x) < 0.105)
for _ in range(2):
    touch = adj @ is_hair.astype(float) > 0
    is_hair |= touch & (y < 0.86) & (y > 0.70) & ~throat & (np.abs(x) < 0.155) & (shade_of < np.where(on_tank, 165, 62))

names = ['Pelvis', 'Torso', 'Head', 'Locs']
for S in 'LR':
    names += [f'Arm{S}', f'Forearm{S}', f'Leg{S}', f'Shin{S}', f'Foot{S}', f'Palm{S}', f'ThumbBase{S}', f'ThumbTip{S}']
    names += [f'{f}{j}{S}' for f in ('Index', 'Middle', 'Ring', 'Pinky') for j in ('Base', 'Mid')]
ID = {n: i for i, n in enumerate(names)}
label = np.full(nw, ID['Torso'])
label[y < 0.582] = ID['Pelvis']
label[(y > 0.852)] = ID['Head']

# Fingers, in hand axes (metres). Splits between fingers, and where each one bends
SPLITS = (-0.030, -0.001, 0.028)
KNUCKLE_Y, BEND_Y = -0.098, {'Pinky': -0.128, 'Ring': -0.141, 'Middle': -0.148, 'Index': -0.146}
hand_local = {}
for s, S in ((-1, 'L'), (1, 'R')):
    on = x * s > 0
    label[on & (y < 0.485)] = ID[f'Leg{S}']
    label[on & (y < KNEE[1])] = ID[f'Shin{S}']
    label[on & (y < ANKLE[1])] = ID[f'Foot{S}']
    # The arm hangs outside this line
    edge = np.interp(y, [0.40, 0.60, 0.70, 0.735, 0.80, 0.84], [0.150, 0.120, 0.104, 0.094, 0.090, 0.098])
    arm = on & (x * s > edge) & (y < 0.838) & (y > 0.40)
    a, e, w = side(s, SHOULDER), side(s, ELBOW), side(s, WRIST)
    label[arm] = ID[f'Arm{S}']
    mid = unit(unit(e - a) + unit(w - e))
    label[arm & ((WP - e) @ mid > 0)] = ID[f'Forearm{S}']
    origin, axes = hand_frame(s)
    L = ((WP - origin) * H) @ axes.T
    hand_local[s] = L
    hand = arm & (L[:, 1] < 0)
    label[hand] = ID[f'Palm{S}']
    inward = -s
    lx, ly, lz = L[:, 0] * inward, L[:, 1], L[:, 2]
    thumb = hand & (ly < -0.050) & (((lz > 0.046) & (lx > -0.012)) | ((lx > 0.022) & (lz > 0.028)))
    label[thumb] = ID[f'ThumbBase{S}']
    label[thumb & (ly < -0.094)] = ID[f'ThumbTip{S}']
    for f, lo, hi in (('Pinky', -9, SPLITS[0]), ('Ring', SPLITS[0], SPLITS[1]), ('Middle', SPLITS[1], SPLITS[2]), ('Index', SPLITS[2], 9)):
        fin = hand & ~thumb & (lz >= lo) & (lz < hi) & (ly < KNUCKLE_Y)
        label[fin] = ID[f'{f}Base{S}']
        label[fin & (ly < BEND_Y[f])] = ID[f'{f}Mid{S}']

# Blend around the joints, along the skin. Fingers bend sharply, hips and shoulders gently
ee = edges
gap = np.linalg.norm(WP[ee[:, 0]] - WP[ee[:, 1]], axis=1) * H
k = 1 / np.maximum(gap, 0.002) ** 2
K = sp.coo_matrix((k, (ee[:, 0], ee[:, 1])), (nw, nw))
K = (K + K.T).tocsr()
n_near = np.maximum(np.asarray((K > 0).sum(1)).ravel(), 1)
Lap = sp.diags(4 / n_near) @ (sp.diags(np.asarray(K.sum(1)).ravel()) - K)
onehot = np.zeros((nw, len(names)))
onehot[np.arange(nw), label] = 1
# His locs start on his head and drape over his shoulders: tops follow the head, ends rest on his chest.
# The middles swing a little.
ease = lambda v: v * v * (3 - 2 * v)
on_head = ease(np.clip((y - 0.785) / 0.105, 0, 1))[is_hair]
swing = 0.55 * np.clip((0.95 - y) / 0.08, 0, 1)[is_hair] * on_head
onehot[is_hair] = 0
onehot[is_hair, ID['Head']] = on_head - swing
onehot[is_hair, ID['Locs']] = swing
onehot[is_hair, ID['Torso']] = 1 - on_head
reach = np.full(nw, 0.020)
near = lambda p, d: np.linalg.norm(WP - p, axis=1) * H < d
for s in (-1, 1):
    reach[near(side(s, SHOULDER), 0.17)] = 0.026
    reach[near(side(s, HIP), 0.20)] = 0.034
    reach[(x * s > 0) & (hand_local[s][:, 1] < -0.035) & (label >= ID['ArmL']) & (y < 0.56) & (np.abs(x) > 0.15)] = 0.0055
reach[(np.abs(x) < 0.12) & (y > 0.54) & (y < 0.63)] = 0.030
W = splu((sp.identity(nw) + sp.diags(reach ** 2) @ Lap).tocsc()).solve(onehot)
W = np.clip(W, 0, None)


# ---------------------------------------------------------------- 2. bring each limb onto the game's limb
def T(v):
    m = np.eye(4)
    m[:3, 3] = v
    return m


def Sc(*v):
    return np.diag([*v, 1.0])


def turn(a, b):
    """The smallest turn that points a along b"""
    a, b = unit(a), unit(b)
    v, c = np.cross(a, b), a @ b
    K3 = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    m = np.eye(4)
    m[:3, :3] = np.eye(3) + K3 + K3 @ K3 / (1 + c)
    return m


DOWN = np.array([0, -1.0, 0])


def limb(start, end, length):
    """Model limb to the joint's own space: starts at 0, hangs straight down, `length` long"""
    d = (end - start) * H
    return Sc(1, length / np.linalg.norm(d), 1) @ turn(d, DOWN) @ Sc(H, H, H) @ T(-start)


bind = {
    # Pelvis group sits 0.02 above the hip joints
    'Pelvis': T([0, -0.02, 0]) @ Sc(H, H, H) @ T([0, -HIP[1], 0]),
    # Torso group is at his belt. Shoulders are 0.39 above it
    'Torso': Sc(1, 0.39 / ((SHOULDER[1] - 0.56) * H), 1) @ Sc(H, H, H) @ T([0, -0.56, 0]),
}
hs = H * HEAD_SCALE
bind['Head'] = Sc(hs, hs, hs) @ T([0, -HEAD_Y, 0])
bind['Locs'] = T([0, -0.18, 0]) @ bind['Head']
for s, S in ((-1, 'L'), (1, 'R')):
    hip, knee, ankle = side(s, HIP), side(s, KNEE), side(s, ANKLE)
    bind[f'Leg{S}'] = limb(hip, knee, 0.36)
    foot_y = ANKLE[1] * H * FOOT_SCALE
    bind[f'Shin{S}'] = limb(knee, ankle, 0.44 - foot_y)
    bind[f'Foot{S}'] = T([0, foot_y - 0.44, 0]) @ Sc(*[H * FOOT_SCALE] * 3) @ T(-ankle)
    bind[f'Arm{S}'] = limb(side(s, SHOULDER), side(s, ELBOW), 0.24)
    bind[f'Forearm{S}'] = limb(side(s, ELBOW), side(s, WRIST), 0.215)

    origin, axes = hand_frame(s)
    A = np.eye(4)
    A[:3, :3] = axes
    inward = -s
    to_hand = A @ Sc(H, H, H) @ T(-origin)  # hand axes, metres
    L = hand_local[s]

    def middle(sel):
        q = L[sel]
        return (q.min(0) + q.max(0)) / 2

    Sx = f'{S}'
    # Tip the hand so wrist to knuckles is straight down, then size it to the props he holds
    hand_pts = np.isin(label, [ID[n] for n in names if n.endswith(Sx) and n[:3] in ('Pal', 'Ind', 'Mid', 'Rin', 'Pin')])
    kn = middle(hand_pts & (np.abs(L[:, 1] - KNUCKLE_Y) < 0.012) & (L[:, 0] * inward < 0.012))
    kn = np.array([kn[0], KNUCKLE_Y, 0])
    palm = Sc(*[HAND_SCALE] * 3) @ turn(kn, DOWN) @ to_hand
    bind[f'Palm{S}'] = T([0, 0.024, 0]) @ palm
    P_hand = (np.c_[WP, np.ones(nw)] @ palm.T)[:, :3]
    for f, zoff, prox in (('Index', 0.024, 0.036), ('Middle', 0.008, 0.04), ('Ring', -0.009, 0.037), ('Pinky', -0.025, 0.029)):
        base_sel, mid_sel = label == ID[f'{f}Base{S}'], label == ID[f'{f}Mid{S}']
        top, low = P_hand[base_sel], P_hand[mid_sel]

        def slice_mid(q, at_y, d=0.006):
            m = np.abs(q[:, 1] - at_y) < d
            q = q[m] if m.sum() > 3 else q
            return (q.min(0) + q.max(0)) / 2

        p0, p1, p2 = slice_mid(top, top[:, 1].max() - 0.004), slice_mid(low, low[:, 1].max() - 0.003), slice_mid(low, low[:, 1].min() + 0.004)
        p0[1] = top[:, 1].max()
        p1[1] = low[:, 1].max()
        # Fingers bend around the hand's Z, so each keeps its own natural spread
        flat = np.array([1, 1, 0])
        t1, t2 = turn((p1 - p0) * flat, DOWN), turn((p2 - p1) * flat, DOWN)
        z_here = T([0, 0, -zoff])
        bind[f'{f}Base{S}'] = z_here @ T([0, 0, p0[2]]) @ t1 @ T(-p0) @ palm
        bind[f'{f}Mid{S}'] = z_here @ T([0, 0, p1[2]]) @ t2 @ T(-p1) @ palm
        # The finger's knuckle to bend is a little longer than the game's: meet in the middle
        stretch = prox / np.linalg.norm((p1 - p0) * flat)
        bind[f'{f}Base{S}'] = z_here @ T([0, 0, p0[2]]) @ Sc(1, stretch, 1) @ t1 @ T(-p0) @ palm
    th0, th1 = P_hand[label == ID[f'ThumbBase{S}']], P_hand[label == ID[f'ThumbTip{S}']]
    # The thumb turns where it already is
    bind[f'ThumbBase{S}'] = T(-np.array([inward * 0.014, -0.026, 0.034])) @ T([0, 0.024, 0]) @ palm
    bind[f'ThumbTip{S}'] = T([0, 0.03, -0.016]) @ bind[f'ThumbBase{S}']

# ---------------------------------------------------------------- 4. head, hands, neck and chain, body
hair_tri = is_hair[wt].sum(1) >= 2
hand_ids = [i for i, n in enumerate(names) if n[:-1] in ('Palm', 'ThumbBase', 'ThumbTip') or n[:-1].endswith(('Base', 'Mid'))]
is_hand = np.isin(label, hand_ids)
hand_tri = is_hand[wt].all(1)
head_tri = hair_tri | (WP[wt][:, :, 1].min(1) > 0.856) & (np.abs(WP[wt][:, :, 0]).max(1) < 0.12)
mid_t = WP[wt].mean(1)
# His pendant is whatever stands off his chest there
levels = np.linspace(0.655, 0.80, 30)
flat_z = [np.quantile(z[(np.abs(y - v) < 0.008) & (np.abs(x) > 0.064) & (np.abs(x) < 0.082) & (z > 0.03) & ~is_hair], 0.6) for v in levels]
off_chest = z - np.interp(y, levels, flat_z)
pendant = ~is_hair & (np.abs(x) < 0.066) & (y > 0.660) & (y < 0.80) & (off_chest > np.interp(np.abs(x), [0, 0.066], [0.020, 0.010]))
share_p = adj @ pendant.astype(float) / deg
pendant = np.where(share_p > 0.6, True, np.where(share_p < 0.25, False, pendant))
pendant_tri = pendant[wt].all(1)
neck_tri = pendant_tri | (mid_t[:, 1] > 0.782) & (np.abs(mid_t[:, 0]) < 0.082)
part = np.where(head_tri, 0, np.where(hand_tri, 1, np.where(neck_tri, 3, 2)))
part_names = ['Head', 'Hands', 'Body', 'Neck']

# Areas of the body that clothes can cover. Each is one run of triangles, so covered skin is simply not drawn
AREAS = ['Belly', 'Chest', 'Deltoid', 'Arm', 'Shorts', 'Leg', 'Shoe']
arm_set = [ID[f'{n}{S}'] for S in 'LR' for n in ('Arm', 'Forearm', 'Palm')]
on_arm = np.isin(label, arm_set)[wt].sum(1) >= 2
along = np.max([(mid_t - side(s, SHOULDER)) @ unit(side(s, ELBOW) - side(s, SHOULDER)) * (mid_t[:, 0] * s > 0) for s in (-1, 1)], 0)
area = np.select(
    [on_arm & (along < 0.075), on_arm, mid_t[:, 1] > 0.715, mid_t[:, 1] > 0.582, mid_t[:, 1] > 0.376, mid_t[:, 1] > 0.105],
    [2, 3, 1, 0, 4, 5], 6)

# With a shirt on, his locs, chain and pendant sit on top of the cloth instead of sinking into it
from scipy.spatial import cKDTree
WN = np.zeros((nw, 3))
fnorm = np.cross(WP[wt[:, 1]] - WP[wt[:, 0]], WP[wt[:, 2]] - WP[wt[:, 0]])
for k3 in range(3):
    np.add.at(WN, wt[:, k3], fnorm)
WN /= np.maximum(np.linalg.norm(WN, axis=1, keepdims=True), 1e-12)
gold = ~is_hair & (y > 0.772) & (y < 0.866) & (np.abs(x) < 0.082) & (z > 0.01) & (WC[:, 0] - WC[:, 2] > 40) & (WC[:, 0] > 105) & (WC[:, 1] > WC[:, 0] * 0.64)
for grow in (0.12, 0.2, 0.45, 0.5):  # links and the shadows between them
    gold = (adj @ gold.astype(float) / deg > grow) & ~is_hair & (y > 0.772) & (y < 0.866)
jewel = ~is_hair & (pendant | gold)
skin_pts = ~is_hair & ~jewel & np.isin(label, [ID[n] for n in ('Torso', 'ArmL', 'ArmR')]) & (y > 0.66)
_, nb = cKDTree(WP[skin_pts]).query(WP, k=24)
out = WN[skin_pts][nb].mean(1)
out /= np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-9)
from scipy.spatial import ConvexHull
ROOM, AXIS_Z = 0.013, 0.008  # a tee's thickness and room, and the middle of his chest
torso_pts = skin_pts & (np.abs(x) < 0.125)


def shirt_reach(px3, pz3, py3):
    """How far out a shirt sits in the direction of each point, at its height"""
    out_r = np.zeros(len(px3))
    a3 = np.arctan2(pz3 - AXIS_Z, px3)
    level = np.round(np.clip(py3, 0.69, 0.80) / 0.006).astype(int)
    for q in np.unique(level):
        ring_m = torso_pts & (np.abs(y - q * 0.006) < 0.012)
        pts = np.c_[x[ring_m], z[ring_m] - AXIS_Z]
        h = pts[ConvexHull(pts).vertices]
        e3 = np.roll(h, -1, 0) - h
        n3 = np.stack([e3[:, 1], -e3[:, 0]], 1)
        on = level == q
        dn = np.c_[np.cos(a3[on]), np.sin(a3[on])] @ n3.T
        with np.errstate(divide='ignore', invalid='ignore'):
            out_r[on] = np.where(dn > 1e-9, (n3 * h).sum(1) / dn, np.inf).min(1)
    return out_r


lift = np.zeros((nw, 3))
top = is_hair & (y < 0.872)
lift[top] = (out * ROOM * np.clip((0.865 - y) / 0.05, 0, 1)[:, None])[top]
over = (is_hair | (jewel & ~gold)) & (y < 0.83) & (np.abs(x) < 0.12)
rad = np.hypot(x, z - AXIS_Z)
under = np.array([np.hypot(WP[skin_pts][k, 0], WP[skin_pts][k, 2] - AXIS_Z).mean() for k in nb[over][:, :8]])
need = shirt_reach(x[over], z[over], y[over]) + ROOM - under  # cloth, minus the chest right below the loc
thick = np.maximum(rad[over] - under, 0.0)
need = np.clip(need + np.maximum(0.004 - thick, 0), ROOM, 0.045) * np.clip((0.83 - y[over]) / 0.03, 0, 1)
flat_dir = np.stack([x, np.zeros(nw), z - AXIS_Z], 1)
flat_dir /= np.maximum(np.linalg.norm(flat_dir, axis=1, keepdims=True), 1e-9)
fade = np.clip((0.83 - y[over]) / 0.03, 0, 1)[:, None]
lift[over] = lift[over] * (1 - fade) + flat_dir[over] * need[:, None]
pend = jewel & pendant & (y < 0.785)
gold &= ~pend
pend_lift = float(np.median(np.linalg.norm(lift[pend], axis=1)))
lift[pend] = np.array([0, 0, pend_lift])
lift[gold] = 0  # stays under the cloth. A clean chain is worn over it, below
for _ in range(6):
    near_lift = (adj @ lift) / deg[:, None]
    lift = np.where(is_hair[:, None], 0.5 * lift + 0.5 * np.where(np.linalg.norm(near_lift, axis=1, keepdims=True) > np.linalg.norm(lift, axis=1, keepdims=True), near_lift, lift), lift)

# Lips together: the teeth fold away, his jaw comes up a little and the corners relax
bend = np.clip(np.abs(x) / MOUTH_X, 0, 1) ** 2
lip_hi, lip_lo = LIP_TOP + (CORNER - LIP_TOP) * bend, LIP_LOW + (CORNER - LIP_LOW) * bend
meet = lip_hi - 0.42 * (lip_hi - lip_lo)
soft_end = lambda v: ease(np.clip(1 - v, 0, 1))
dy = np.where(y > lip_hi, (meet - lip_hi) * soft_end((y - lip_hi) / 0.013),
              np.where(y < lip_lo, (meet - lip_lo) * soft_end((lip_lo - y) / 0.0185), (meet - y) * 0.96))
inside = np.clip(np.minimum(lip_hi - y, y - lip_lo) / 0.003, 0, 1)
around = soft_end(np.maximum(np.abs(x) - 0.020, 0) / 0.014) * (z > 0.03) * ~is_hair * (y < 0.905) * (y > 0.855)
at_corner = np.exp(-((np.abs(x) - MOUTH_X) / 0.007) ** 2 - ((y - CORNER) / 0.008) ** 2)
hush = np.stack([-x * 0.13 * soft_end(np.abs(y - 0.883) / 0.016), dy - 0.0022 * at_corner, 0.0008 - 0.0035 * inside], 1) * around[:, None]

# ---------------------------------------------------------------- 3. his colours
def sheet(tris, uv_px, size):
    """Everything the painter needs to know about each pixel of a picture: where it sits on him"""
    who, bary, _ = paint_art.raster(uv_px, np.zeros(len(P)), tris, size, size, 0.02)
    have = who >= 0
    t, b3 = tris[who[have]], bary[have].astype(np.float64)
    mix = lambda a: (a[t] * b3.reshape(-1, 3, *[1] * (a.ndim - 1))).sum(1)
    n = mix(N)
    return have, mix, mix(P), n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)


# Gaps between his locs: where the surface folds in
fold = np.asarray(((adj @ WP) / deg[:, None] - WP) * WN).sum(1) * H / np.maximum(np.sqrt(np.bincount(edges.ravel(), np.repeat(gap, 2) ** 2, nw) / deg), 1e-4)
for _ in range(1):
    fold = 0.5 * fold + 0.5 * (adj @ fold) / deg
arm_ids = [ID[f'{n}{S}'] for S in 'LR' for n in ('Arm', 'Forearm')] + hand_ids
smooth = lambda a, lo, hi: ease(np.clip((a - lo) / (hi - lo), 0, 1))
art = cv2.cvtColor(cv2.imread(ART), cv2.COLOR_BGR2RGB)
close = cv2.cvtColor(cv2.imread(CLOSE), cv2.COLOR_BGR2RGB)

# His front view, as the model has it now
who, bary, near_z = paint_art.raster(paint_art.front_px(P), P[:, 2], tri, paint_art.VIEW, paint_art.VIEW, 0.0)
look = np.full((paint_art.VIEW, paint_art.VIEW, 3), 197, np.uint8)
hit = who >= 0
look[hit] = paint_art.sample(color, (UV[tri[who[hit]]] * bary[hit][:, :, None]).sum(1) * color.shape[0] - 0.5)
art_front = paint_art.line_up(art, look)
solid = cv2.erode(hit.astype(np.uint8), np.ones((7, 7), np.uint8))  # keeps the grey backdrop out
solid = cv2.GaussianBlur(solid.astype(np.float32), (0, 0), 2)
solid = np.clip(solid * 2 - 1, 0, 1)
near_z = cv2.dilate(near_z, np.ones((3, 3), np.uint8))

# The red glass of his shades, without the locs in front
f3 = cv2.GaussianBlur(art_front, (0, 0), 2).astype(float)
glass = ((f3[:, :, 0] > f3[:, :, 1] * 3.0) & (f3[:, :, 0] > 55)).astype(np.uint8)
glass = cv2.morphologyEx(glass, cv2.MORPH_OPEN, np.ones((9, 9), np.uint8))
band_y = (0.5 + paint_art.SPAN / 2 - np.array([0.955, 0.912])) / paint_art.SPAN * paint_art.VIEW
glass[:int(band_y[0])] = glass[int(band_y[1]):] = 0
glass = glass.astype(np.float32)

# Pores, beard hairs and tooth edges from his close-up, as light and dark only
spots = np.array([[550, 455, 525, 235], [432, 485, 370, 270], [660, 480, 622, 265], [543, 520, 500, 322], [540, 565, 500, 378], [385, 630, 318, 435],
                  [712, 632, 682, 432], [545, 612, 497, 432], [545, 705, 497, 545], [545, 770, 500, 610], [550, 875, 500, 805], [305, 745, 225, 650],
                  [805, 740, 785, 640], [300, 500, 200, 330], [830, 500, 830, 330], [400, 445, 330, 175], [710, 450, 680, 175], [440, 590, 390, 395],
                  [650, 585, 620, 395], [545, 790, 500, 640]], float)
face_fit = paint_art.RBFInterpolator(spots[:, :2], spots[:, 2:] / 2 + [200, 330], kernel='thin_plate_spline', smoothing=2)
close_l = close.astype(np.float32) @ np.array([0.299, 0.587, 0.114], np.float32) + 8
pores = np.clip(close_l / cv2.GaussianBlur(close_l, (0, 0), 5), 0.8, 1.2)


# The colour of his face and neck in the artwork, so his arms and legs match them
cheek = (P[:, 1] > 0.835) & (P[:, 1] < 0.908) & (np.abs(P[:, 0]) < 0.034) & (N[:, 2] > 0.45) & ~is_hair[weld]
cheek &= (np.abs(P[:, 1] - 0.881) > 0.018) | (np.abs(P[:, 0]) > 0.028)
face_px = np.round(paint_art.front_px(P[cheek])).astype(int)
face_c = cv2.blur(art_front, (5, 5))[face_px[:, 1], face_px[:, 0]].astype(float)
SKIN = np.median(face_c[(face_c[:, 0] - face_c[:, 2] > 35) & (face_c[:, 0] > 90)], 0) * [0.97, 1.10, 1.10]  # his arms catch less of the warm light


def coat(have, mix, p3, n3, uv0, head):
    """Colour for each pixel: his artwork where the front view sees it, his own texture and twisted locs elsewhere"""
    base = paint_art.sample(color, uv0 * color.shape[0] - 0.5).astype(np.float64)
    q = paint_art.front_px(p3)
    seen = smooth(n3[:, 2], 0.10, 0.45) * paint_art.sample(solid, q)[:, 0]
    seen *= smooth(p3[:, 2] - paint_art.sample(near_z, q)[:, 0], -0.010, -0.004)
    if not head:  # his skin is evened out below, so only cloth and belt come from the picture
        seen *= ~((base[:, 0] - base[:, 2] > 26) & (base[:, 0] > base[:, 1] * 1.12))
        seen *= 1 - smooth(mix(skin_v[weld].astype(float)), 0.0, 0.3)
    seen *= smooth(p3[:, 1], 0.150, 0.175)  # his shoes and socks are already sharp, and stand differently in the picture
    paint3 = paint_art.sample(art_front, q).astype(np.float64)
    hair = mix(is_hair[weld].astype(float))
    hair = np.where((p3[:, 1] > 0.915) & (p3[:, 1] < 0.953) & (np.abs(p3[:, 0]) < 0.045) & (p3[:, 2] > 0.05), 0, hair)
    hair = smooth(hair, 0.35, 0.65)
    tone, twist, hairs = np.zeros(len(p3)), np.zeros(len(p3)), np.zeros(len(p3))
    on = hair > 0
    tone[on], twist[on], hairs[on] = paint_art.locs(p3[on], n3[on])
    dark, red, lit = np.array([44, 27, 25.0]), np.array([128, 48, 39.0]), np.array([190, 96, 78.0])
    rope = dark + (red - dark) * tone[:, None]
    gap3 = smooth(mix(fold[weld]), 0.03, 0.20)
    twist *= 1 - gap3
    rope = rope * (0.42 + 0.66 * twist[:, None]) * (1 + 0.42 * hairs[:, None]) * (1 - 0.72 * gap3)[:, None]
    rope += (lit - rope) * (np.clip(twist - 0.8, 0, 1) * 1.3 * np.clip(hairs + 0.35, 0, 1) * (0.25 + tone))[:, None]
    base += (rope - base) * hair[:, None]
    out = base + (paint3 - base) * seen[:, None]
    return out, seen, hair, twist, hairs


def even_skin(col, skin, have):
    """Skin that is washed out toward white gets his own colour back, and only a hint of the glare"""
    hsv = cv2.cvtColor(col.clip(0, 255).astype(np.uint8), cv2.COLOR_RGB2HSV)
    lum = col @ np.array([0.299, 0.587, 0.114], np.float32)
    pure = have & (skin > 0.9) & (hsv[:, :, 1] > 105) & (lum > 60)
    tone = np.median(col[pure], 0)
    ratio = lum / float(tone @ [0.299, 0.587, 0.114])
    eased = np.where(ratio > 1.0, 1.0 + (ratio - 1.0) * 0.32, ratio ** 1.15)
    even = tone[None, None] * eased[:, :, None]
    sat_tone = float(np.median(hsv[:, :, 1][pure]))
    washed = np.clip((sat_tone - hsv[:, :, 1]) / sat_tone * 2.2, 0, 1)
    w = np.clip(np.maximum(washed, np.clip((ratio - 0.95) * 4, 0, 1)), 0, 1) * np.clip((skin - 0.35) * 2.5, 0, 1)
    w = cv2.GaussianBlur(w.astype(np.float32), (0, 0), 3)[:, :, None]
    print('skin tone', tone.round(), 'in the artwork', SKIN.round())
    out = col * (1 - w) + even * w
    return out * (1 + (SKIN / tone - 1) * np.clip((skin - 0.35) * 2.5, 0, 1)[:, :, None])


skin_v = np.isin(label, arm_ids) & ~is_hair
skin_v |= np.isin(label, [ID[f'{n}{S}'] for S in 'LR' for n in ('Leg', 'Shin')]) & (y > 0.175) & (y < 0.372)


def picture(tris, uv_px, size, orm_size, bump_size, head):
    have, mix, p3, n3 = sheet(tris, uv_px, size)
    col, seen, hair, twist, hairs = coat(have, mix, p3, n3, mix(UV), head)
    X, Y, Z = p3.T
    flat = lambda v, fill_v=0.0: _spread(v, have, size, fill_v)
    ao = paint_art.shade(p3, n3, P, tri)
    is_face = (Y > 0.846) & (hair < 0.5) & (Z > 0.0) if head else np.zeros(len(Y), bool)
    if head:
        px = np.stack([(X + 0.008 + 0.07) / 0.14 * 1000, (0.975 - Y) / 0.14 * 1000], 1)
        near_face = is_face & (np.abs(X) < 0.05) & (Y < 0.925)
        detail = np.ones(len(Y))
        detail[near_face] = paint_art.sample(pores, face_fit(px[near_face]))[:, 0]
        detail = 1 + (detail - 1) * 0.55 * seen * smooth(Y, 0.846, 0.858) * (1 - smooth(Y, 0.905, 0.915)) * (1 - smooth(np.abs(X), 0.032, 0.040))
        col = col * detail[:, None]
    # Shade the parts the artwork didn't already shade
    deep = (0.42 if head else 0.25) * (1 - 0.75 * seen)
    col = col * (1 - deep * (1 - np.clip(ao * 1.25, 0, 1)))[:, None]
    c3 = flat(col)
    bare = (Y > 0.70) & (col[:, 0] - col[:, 2] > 26) & (col[:, 0] > col[:, 1] * 1.12)  # his shoulders and chest
    skin = flat(np.maximum(mix(skin_v[weld].astype(float)), bare))
    if not head:
        # Filled first, so the edges of each piece are judged by his skin and not by the gaps
        c3 = even_skin(paint_art.fill(c3, have), paint_art.fill(skin, have), have)
    # The picture was lit for a studio. The villa's rooms are dimmer, so lift him a little
    c3 = 255 * (np.clip(c3, 0, 255) / 255) ** (0.86 if head else 0.93)

    vals = c3[have]
    hs2 = cv2.cvtColor(vals.clip(0, 255).astype(np.uint8)[:, None], cv2.COLOR_RGB2HSV)[:, 0].astype(float)
    rough, metal = np.full(len(Y), 0.88), np.zeros(len(Y))
    rough[mix(skin_v[weld].astype(float)) > 0.5] = 0.52
    rough[is_face] = 0.50
    rough = np.where(hair > 0.5, 0.72 - 0.14 * twist + 0.10 * hairs, rough)
    chain = (Z > 0.02) & (np.abs(X) < 0.085) & (Y > 0.695) & (Y < 0.862) & (hair < 0.5)
    gold = chain & (hs2[:, 0] > 14) & (hs2[:, 0] < 32) & (hs2[:, 1] > 105) & (hs2[:, 2] > 60)
    rough[gold], metal[gold] = 0.24, 0.85
    pend = chain & (np.abs(X) < 0.055) & (Y < 0.80) & (Z > 0.085)
    rough[pend & ~gold], metal[pend & ~gold] = 0.30, 0.55
    buckle = (Z > 0.082) & (np.abs(X) < 0.045) & (Y > 0.52) & (Y < 0.60)
    rough[buckle], metal[buckle] = 0.34, 0.45
    lens = is_face & (seen > 0.4) & (paint_art.sample(glass, paint_art.front_px(p3))[:, 0] > 0.6)
    rough[lens] = 0.07
    teeth = is_face & (np.abs(X) < 0.024) & (Y > 0.872) & (Y < 0.892) & (vals.min(1) > 135)
    rough[teeth] = 0.22
    rough[Y < 0.06] = 0.62
    k = size / 1024
    soft2 = lambda a, r: cv2.GaussianBlur(paint_art.fill(flat(a), have).astype(np.float32), (0, 0), r * k)
    orm = np.stack([soft2(np.clip(ao * 1.2, 0, 1), 0.8), soft2(rough, 0.7), soft2(metal, 0.6)], 2) * 255
    orm = cv2.resize(orm, (orm_size, orm_size), interpolation=cv2.INTER_AREA)

    # Surface detail: his own, plus the twist in his locs and the relief the artwork shows
    n0 = paint_art.sample(bumps, mix(UV) * bumps.shape[0] - 0.5).astype(np.float32) / 127.5 - 1
    lum = cv2.GaussianBlur(paint_art.fill(c3, have).astype(np.float32) @ np.array([0.299, 0.587, 0.114], np.float32), (0, 0), 1.2)
    band = (lum - cv2.GaussianBlur(lum, (0, 0), 9)) / 255
    rope = np.where(hair > 0.5, (twist * 2.6 + hairs * 0.55) * (1 - seen), 0)
    relief = np.where(hair > 0.5, 5.0, np.where(chain, 7.0, np.where(is_face & ~lens & ~teeth, 2.2, 1.2))) * seen
    h = paint_art.fill(flat(rope), have).astype(np.float32) + band * flat(relief)
    h = cv2.GaussianBlur(h.astype(np.float32), (0, 0), 0.8)
    gx, gy = cv2.Sobel(h, cv2.CV_32F, 1, 0, ksize=3) / 8, cv2.Sobel(h, cv2.CV_32F, 0, 1, ksize=3) / 8
    calm = np.where(hair > 0.5, 0.55, np.where(lens | teeth, 0.1, 0.9))
    nn = np.stack([n0[:, 0] * calm - gx[have], n0[:, 1] * calm + gy[have], np.maximum(n0[:, 2], 0.3)], 1)
    nn /= np.linalg.norm(nn, axis=1, keepdims=True)
    bump = paint_art.fill(flat(nn), have)
    bump = cv2.resize(bump.astype(np.float32), (bump_size, bump_size), interpolation=cv2.INTER_AREA)
    print('art covers', round(float((seen > 0.5).mean()), 2), 'of a picture', round(float(have.mean()), 2), 'full')
    return paint_art.fill(c3, have), orm, (bump + 1) * 127.5


def _spread(v, have, size, fill_v):
    out = np.full((size, size) + v.shape[1:], fill_v, np.float32)
    out[have] = v
    return out


def webp(a, q):
    f = io.BytesIO()
    Image.fromarray(a.clip(0, 255).round().astype(np.uint8)).save(f, 'WEBP', quality=q, method=6)
    return f.getvalue()


# His head, locs and chain get their own picture, with the most room for his face
on_top = np.isin(part, [0, 3])
want = np.where(is_hair, 1.0, np.where(y > 0.845, 2.6, 1.7))[weld]
HEAD_UV, _ = paint_art.pack(UV * color.shape[0], tri[on_top], want, HEAD_SIZE)
pics = []
for col3, orm3, bump3 in (
    picture(tri[~on_top], UV * COLOR_SIZE - 0.5, COLOR_SIZE, SHINE_SIZE, DETAIL_SIZE, False),
    picture(tri[on_top], HEAD_UV, HEAD_SIZE, 1024, 1536, True),
):
    pics += [webp(col3, 86), webp(orm3, 82), webp(bump3, 84)]
print('pictures KB', [len(p) // 1024 for p in pics])
if DEBUG:
    for i, p in enumerate(pics):
        open(f'{DEBUG}/pic{i}.webp', 'wb').write(p)
HEAD_UV = (HEAD_UV + 0.5) / HEAD_SIZE

# ---------------------------------------------------------------- write it out
views, accs, chunks, size = [], [], [], 0


def add_view(data, target=None):
    global size
    data += b'\0' * (-len(data) % 4)
    v = {'buffer': 0, 'byteOffset': size, 'byteLength': len(data)}
    if target:
        v['target'] = target
    views.append(v)
    chunks.append(data)
    size += len(data)
    return len(views) - 1


def add_acc(a, comp, kind, target=None, norm=False, minmax=False):
    v = add_view(a.tobytes(), target)
    d = {'bufferView': v, 'componentType': comp, 'count': len(a), 'type': kind}
    if norm:
        d['normalized'] = True
    if minmax:
        d['min'], d['max'] = a.min(0).tolist(), a.max(0).tolist()
    accs.append(d)
    return len(accs) - 1


# A hidden skirt under the edge of his locs and pendant. Bare-chested it lies just under his skin. Over a shirt, where
# they rest on the cloth, it reaches down through it, so the edge never looks torn
lift_v, hush_v = lift[weld], hush[weld]
raised = np.linalg.norm(lift_v, axis=1) > 0.002
skirts = {}
in_picture = np.unique(tri[on_top])
for mine in (is_hair[weld], pend[weld]):  # every raised point gets a colour, borrowed from the nearest one if need be
    there = in_picture[mine[in_picture]]
    lost = np.setdiff1d(np.where(mine)[0], in_picture)
    HEAD_UV[lost] = HEAD_UV[there[cKDTree(P[there]).query(P[lost])[1]]]
for name4, mine in (('Head', is_hair[weld]), ('Neck', pend[weld])):
    up4 = raised & mine
    t4 = tri[(part == 2) & up4[tri].any(1) & ~up4[tri].all(1)]
    own = up4[t4]
    rows4 = np.arange(len(t4))
    lead = t4[rows4, own.argmax(1)]  # the loc's own point lends its colour
    fresh = np.where(own, t4, 0)
    r4, c4 = np.nonzero(~own)
    fresh[r4, c4] = len(P) + np.arange(len(r4))
    src = t4[r4, c4]
    # Raised points of a neighbour that isn't part of his head picture keep the lead's colour too
    P, N = np.concatenate([P, P[src] - N[src] * 0.003]), np.concatenate([N, N[src]])
    UV, HEAD_UV = np.concatenate([UV, UV[src]]), np.concatenate([HEAD_UV, HEAD_UV[lead[r4]]])
    weld = np.concatenate([weld, weld[src]])
    lift_v, hush_v = np.concatenate([lift_v, np.zeros((len(src), 3))]), np.concatenate([hush_v, np.zeros((len(src), 3))])
    skirts[name4] = fresh

meshes = []
for pi, pn in enumerate(part_names):
    t = tri[part == pi]
    if pn in skirts:
        t = np.concatenate([t, skirts[pn]])
    extras = {}
    if pn == 'Body':
        order_a = np.argsort(area[part == pi], kind='stable')
        t = t[order_a]
        ends = np.cumsum(np.bincount(area[part == pi], minlength=len(AREAS))) * 3
        extras = {n: [int(e - c * 3), int(c * 3)] for n, e, c in zip(AREAS, ends, np.bincount(area[part == pi], minlength=len(AREAS)))}
    v, idx = np.unique(t, return_inverse=True)
    idx = idx.reshape(-1, 3)
    ww = W[weld[v]]
    order = np.argsort(-ww, 1)[:, :4]
    top4 = np.take_along_axis(ww, order, 1)
    top4[top4 < 0.02 * top4[:, :1]] = 0
    top4 /= top4.sum(1, keepdims=True)
    q = np.floor(top4 * 255).astype(int)
    q[:, 0] += 255 - q.sum(1)
    order[q == 0] = 0
    on_head = pn in ('Head', 'Neck')
    pos, nor, uv = P[v], N[v], (HEAD_UV if on_head else UV)[v]
    nq = np.zeros((len(nor), 4), np.int8)
    nq[:, :3] = np.round(nor / np.linalg.norm(nor, axis=1, keepdims=True) * 127)
    uvq = np.round(np.clip(uv, 0, 1) * 65535).astype(np.uint16)
    attrs = {
        'POSITION': add_acc(pos.astype('<f4'), 5126, 'VEC3', 34962, minmax=True),
        'NORMAL': add_acc(nq, 5120, 'VEC3', 34962, True),
        'TEXCOORD_0': add_acc(uvq, 5123, 'VEC2', 34962, True),
        'JOINTS_0': add_acc(order.astype(np.uint8), 5121, 'VEC4', 34962),
        'WEIGHTS_0': add_acc(q.astype(np.uint8), 5121, 'VEC4', 34962, True),
    }
    # Each normal is padded to 4 bytes
    views[accs[attrs['NORMAL']]['bufferView']]['byteStride'] = 4
    ia = add_acc(idx.astype(np.uint16).ravel(), 5123, 'SCALAR', 34963)
    prim_out = {'attributes': attrs, 'indices': ia, 'material': int(on_head)}
    mesh_out = {'name': pn, 'primitives': [prim_out]}
    if extras:
        mesh_out['extras'] = {'areas': extras}
    if pn in ('Head', 'Neck'):
        prim_out['targets'] = [{'POSITION': add_acc(lift_v[v].astype('<f4'), 5126, 'VEC3', 34962, minmax=True)}]
        if pn == 'Head':
            prim_out['targets'].append({'POSITION': add_acc(hush_v[v].astype('<f4'), 5126, 'VEC3', 34962, minmax=True)})
        mesh_out['weights'] = [0] * len(prim_out['targets'])
    meshes.append(mesh_out)
    print(pn, len(pos), 'points', len(idx), 'triangles')

# The Cuban link he wears over a shirt: from the sides of his neck down to the pendant
skin_tree = cKDTree(WP[~is_hair & ~jewel & (y > 0.70) & (y < 0.88) & (np.abs(x) < 0.12)])
skin_src = np.where(~is_hair & ~jewel & (y > 0.70) & (y < 0.88) & (np.abs(x) < 0.12))[0]
ts = np.linspace(-1, 1, 33)
cx3, cy3 = 0.0475 * np.sign(ts) * np.abs(ts) ** 0.8, 0.779 + 0.060 * np.abs(ts) ** 1.25
front_z = []
for a4, b4 in zip(cx3, cy3):
    m4 = ~is_hair & ~jewel & (np.hypot(x - a4, y - b4) < 0.022) & (WN[:, 2] > 0.0)
    front_z.append(np.quantile(z[m4], 0.8) if m4.any() else np.nan)
front_z = np.array(front_z)
ok4 = np.isfinite(front_z)
front_z = np.interp(ts, ts[ok4], front_z[ok4])
front_z = np.convolve(np.pad(front_z, 3, 'edge'), np.ones(7) / 7, 'valid') + 0.006 + 0.010 * (1 - np.abs(ts)) ** 2
path3 = np.stack([cx3, cy3, front_z], 1)
cp, cn, ct = [], [], []
RI, RO = 10, 6
for k4 in range(1, len(path3) - 1):
    along4 = unit(path3[k4 + 1] - path3[k4 - 1])
    face = unit(np.array([path3[k4][0] * 6, 0.15, 1.0]))
    face = unit(face - along4 * (face @ along4))
    acr = np.cross(face, along4)
    twist = 0.55 if k4 % 2 else -0.25
    f4, a4 = face * np.cos(twist) + acr * np.sin(twist), acr * np.cos(twist) - face * np.sin(twist)
    base4 = len(cp)
    for i4 in range(RI):
        u4 = i4 / RI * 2 * np.pi
        ring = along4 * np.cos(u4) * 0.0071 + a4 * np.sin(u4) * 0.0060
        rn = unit(along4 * np.cos(u4) / 0.0071 + a4 * np.sin(u4) / 0.0060)
        for j4 in range(RO):
            v4 = j4 / RO * 2 * np.pi
            nn = rn * np.cos(v4) + f4 * np.sin(v4)
            cp.append(path3[k4] + ring + nn * 0.0033)
            cn.append(nn)
            p4 = lambda i, j: base4 + (i % RI) * RO + j % RO
            ct += [[p4(i4, j4), p4(i4 + 1, j4), p4(i4 + 1, j4 + 1)], [p4(i4, j4), p4(i4 + 1, j4 + 1), p4(i4, j4 + 1)]]
cp, cn, ct = np.array(cp), np.array(cn), np.array(ct)
flip4 = (np.cross(cp[ct[0][1]] - cp[ct[0][0]], cp[ct[0][2]] - cp[ct[0][0]]) @ cn[ct[0][0]]) < 0
ct = ct[:, ::-1] if flip4 else ct
cw = np.zeros((len(cp), 4), np.uint8)
cw[:, 0] = 255
cj = np.zeros((len(cp), 4), np.uint8)
cj[:, 0] = ID['Torso']
cn4 = np.zeros((len(cp), 4), np.int8)
cn4[:, :3] = np.round(cn * 127)
reach4 = shirt_reach(path3[:, 0], path3[:, 2], path3[:, 1]) + ROOM + 0.0035
out_z = np.sqrt(np.maximum(reach4 ** 2 - path3[:, 0] ** 2, 0)) + AXIS_Z - path3[:, 2]
out_z = np.where(path3[:, 1] < 0.812, np.clip(out_z, 0.012, 0.034), 0.012)
out_z = np.convolve(np.pad(out_z, 2, 'edge'), np.ones(5) / 5, 'valid')
out_z = np.maximum(out_z, pend_lift * (1 - np.abs(ts)) ** 3)
per_link = np.repeat(out_z[1:-1], RI * RO)
cl = np.stack([cp[:, 0] * 0.12, np.full(len(cp), 0.004), per_link], 1)
c_at = {
    'POSITION': add_acc(cp.astype('<f4'), 5126, 'VEC3', 34962, minmax=True),
    'NORMAL': add_acc(cn4, 5120, 'VEC3', 34962, True),
    'JOINTS_0': add_acc(cj, 5121, 'VEC4', 34962),
    'WEIGHTS_0': add_acc(cw, 5121, 'VEC4', 34962, True),
}
views[accs[c_at['NORMAL']]['bufferView']]['byteStride'] = 4
meshes.append({'name': 'Chain', 'weights': [0], 'primitives': [{
    'attributes': c_at, 'indices': add_acc(ct.astype(np.uint16).ravel(), 5123, 'SCALAR', 34963), 'material': 2,
    'targets': [{'POSITION': add_acc(cl.astype('<f4'), 5126, 'VEC3', 34962, minmax=True)}]}]})
print('Chain', len(cp), 'points', len(ct), 'triangles')

ibm = np.stack([bind[n].T for n in names]).astype('<f4')
ib = add_acc(ibm.reshape(-1, 16), 5126, 'MAT4')
imgs = [{'bufferView': add_view(p), 'mimeType': 'image/webp'} for p in pics]
nj = len(names)
nodes = [{'name': n} for n in names]
nodes += [{'name': f'Biggs{m["name"]}', 'mesh': i, 'skin': 0} for i, m in enumerate(meshes)]
nodes.append({'name': 'BiggsModel', 'children': list(range(nj + len(meshes)))})
out = {
    'asset': {'version': '2.0', 'generator': 'fit_biggs_body.py'},
    'extensionsUsed': ['KHR_mesh_quantization', 'EXT_texture_webp'],
    'extensionsRequired': ['KHR_mesh_quantization', 'EXT_texture_webp'],
    'scene': 0,
    'scenes': [{'nodes': [len(nodes) - 1]}],
    'nodes': nodes,
    'meshes': meshes,
    'skins': [{'joints': list(range(nj)), 'inverseBindMatrices': ib}],
    'materials': [{
        'name': n,
        'pbrMetallicRoughness': {'baseColorTexture': {'index': i}, 'metallicRoughnessTexture': {'index': i + 1}},
        'occlusionTexture': {'index': i + 1},
        'normalTexture': {'index': i + 2, 'scale': 0.9},
    } for n, i in (('Biggs', 0), ('BiggsHead', 3))] + [{
        'name': 'BiggsGold',
        'pbrMetallicRoughness': {'baseColorFactor': [0.83, 0.55, 0.17, 1], 'metallicFactor': 1, 'roughnessFactor': 0.22},
    }],
    'samplers': [{'magFilter': 9729, 'minFilter': 9987}],
    'textures': [{'sampler': 0, 'extensions': {'EXT_texture_webp': {'source': i}}} for i in range(len(pics))],
    'images': imgs,
    'accessors': accs,
    'bufferViews': views,
    'buffers': [{'byteLength': size}],
}
js = json.dumps(out, separators=(',', ':')).encode()
js += b' ' * (-len(js) % 4)
binary = b''.join(chunks)
with open(OUT, 'wb') as f:
    f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(binary)))
    f.write(struct.pack('<I4s', len(js), b'JSON') + js)
    f.write(struct.pack('<I4s', len(binary), b'BIN\0') + binary)
print('wrote', OUT, round((28 + len(js) + len(binary)) / 1024), 'KB')

# His measurements, for make_merch_clothes.py
np.savez(MEASURES, P=WP, label=np.where(is_hair, ID['Locs'], label), W=W, names=np.array(names), bind=ibm, tri=wt)

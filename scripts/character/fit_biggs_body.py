"""
Fits the 3D Biggs model (one solid mesh, arms held out) to the joints the villa's Biggs already moves with.

    python3 scripts/character/fit_biggs_body.py model.glb public/assets/biggs-3d/body.glb

Needs numpy, scipy, opencv and Pillow. The original model is about 17 MB, so it isn't kept in the repo.

What it does:
  1. Marks which part of the body every point belongs to, and blends the marks around each joint.
  2. Works out, for every joint, how to bring the model's limb onto the game's limb (same place, same length).
  3. Takes the painted-in glare off his skin, and gives skin, cloth, hair and gold their own shine.
  4. Splits him into head, hands, neck and body, so his other outfits can keep his real head, hands and chain.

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

SRC, OUT = sys.argv[1], sys.argv[2]
H = 1.68  # His height in the villa, in metres
COLOR_SIZE, DETAIL_SIZE, SHINE_SIZE = 2048, 1024, 512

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
is_hair &= ~((np.abs(x) < 0.055) & (z > 0.03) & (y < 0.872))  # chain and pendant
is_hair |= (y > 0.965)
adj = sp.coo_matrix((np.ones(len(edges)), (edges[:, 0], edges[:, 1])), (nw, nw))
adj = (adj + adj.T).tocsr()
deg = np.asarray(adj.sum(1)).ravel()
for _ in range(4):  # drop stray specks
    share = adj @ is_hair.astype(float) / deg
    is_hair = np.where(share > 0.62, True, np.where(share < 0.38, False, is_hair)) & (y > 0.70)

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
pendant_tri = (np.abs(mid_t[:, 0]) < 0.060) & (mid_t[:, 1] > 0.685) & (mid_t[:, 2] > 0.084)
neck_tri = pendant_tri | (mid_t[:, 1] > 0.782) & (np.abs(mid_t[:, 0]) < 0.082)
part = np.where(head_tri, 0, np.where(hand_tri, 1, np.where(neck_tri, 3, 2)))
part_names = ['Head', 'Hands', 'Body', 'Neck']

# ---------------------------------------------------------------- 3. his colours
def paint(values, size):
    """Spreads a value per point over the picture"""
    out = np.zeros((size, size, values.shape[1]), np.float32)
    seen = np.zeros((size, size), np.uint8)
    uv = np.stack([UV[:, 0] * size - 0.5, UV[:, 1] * size - 0.5], 1)
    for t in tri:
        q = uv[t]
        lo = np.maximum(np.floor(q.min(0)).astype(int) - 1, 0)
        hi = np.minimum(np.ceil(q.max(0)).astype(int) + 2, size)
        if (hi <= lo).any():
            continue
        gx, gy = np.meshgrid(np.arange(lo[0], hi[0]), np.arange(lo[1], hi[1]))
        d = (q[1, 1] - q[2, 1]) * (q[0, 0] - q[2, 0]) + (q[2, 0] - q[1, 0]) * (q[0, 1] - q[2, 1])
        if abs(d) < 1e-9:
            continue
        a = ((q[1, 1] - q[2, 1]) * (gx - q[2, 0]) + (q[2, 0] - q[1, 0]) * (gy - q[2, 1])) / d
        bb = ((q[2, 1] - q[0, 1]) * (gx - q[2, 0]) + (q[0, 0] - q[2, 0]) * (gy - q[2, 1])) / d
        c = 1 - a - bb
        m = (a > -0.05) & (bb > -0.05) & (c > -0.05)
        out[gy[m], gx[m]] = a[m, None] * values[t[0]] + bb[m, None] * values[t[1]] + c[m, None] * values[t[2]]
        seen[gy[m], gx[m]] = 1
    # Fill the gaps from the nearest painted spot
    _, idx = cv2.distanceTransformWithLabels(1 - seen, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    ys, xs = np.nonzero(seen)
    order = np.zeros(idx.max() + 1, int)
    order[idx[ys, xs]] = np.arange(len(ys))
    near_px = order[idx]
    return out[ys[near_px], xs[near_px]]


arm_ids = [ID[f'{n}{S}'] for S in 'LR' for n in ('Arm', 'Forearm')] + hand_ids
skin_v = np.isin(label, arm_ids) & ~is_hair
leg_v = np.isin(label, [ID[f'{n}{S}'] for S in 'LR' for n in ('Leg', 'Shin')]) & (y > 0.175) & (y < 0.372)
skin_v = skin_v | leg_v
values = np.concatenate([P, skin_v[weld][:, None].astype(float), is_hair[weld][:, None].astype(float)], 1)
MAP = 1024
where = paint(values, MAP)
up = lambda a, n: cv2.resize(a, (n, n), interpolation=cv2.INTER_LINEAR)
col = cv2.resize(color, (COLOR_SIZE, COLOR_SIZE), interpolation=cv2.INTER_AREA).astype(np.float32)
skin = up(where[:, :, 3], COLOR_SIZE)
hsv = cv2.cvtColor(col.astype(np.uint8), cv2.COLOR_RGB2HSV)
lum = col @ np.array([0.299, 0.587, 0.114], np.float32)
pure = (skin > 0.9) & (hsv[:, :, 1] > 105) & (lum > 60)
tone = np.median(col[pure], 0)
tone_l = float(tone @ [0.299, 0.587, 0.114])
# Skin that is washed out toward white gets his own colour back, and only a hint of the glare
ratio = lum / tone_l
eased = np.where(ratio > 1.0, 1.0 + (ratio - 1.0) * 0.22, ratio)
even = tone[None, None] * eased[:, :, None]
sat_tone = float(np.median(hsv[:, :, 1][pure]))
washed = np.clip((sat_tone - hsv[:, :, 1]) / sat_tone * 2.2, 0, 1)
bright = np.clip((ratio - 0.95) * 4, 0, 1)
w = np.clip(np.maximum(washed, bright), 0, 1) * np.clip((skin - 0.35) * 2.5, 0, 1)
w = cv2.GaussianBlur(w.astype(np.float32), (0, 0), 3)[:, :, None]
col = col * (1 - w) + even * w
print('skin tone', tone.round(), 'share evened', float((w > 0.5).mean()))

# The picture was lit for a studio. The villa's rooms are dimmer, so lift him a little
col = 255 * (np.clip(col, 0, 255) / 255) ** 0.82

small = cv2.resize(col, (MAP, MAP), interpolation=cv2.INTER_AREA)
hs2 = cv2.cvtColor(small.clip(0, 255).astype(np.uint8), cv2.COLOR_RGB2HSV).astype(float)
X, Y, Z = where[:, :, 0], where[:, :, 1], where[:, :, 2]
front = Z > 0.02
rough = np.full((MAP, MAP), 0.88, np.float32)
metal = np.zeros((MAP, MAP), np.float32)
rough[where[:, :, 3] > 0.5] = 0.60
face = (Y > 0.85) & (where[:, :, 4] < 0.5)
rough[face] = 0.56
rough[where[:, :, 4] > 0.5] = 0.72
chain = front & (np.abs(X) < 0.085) & (Y > 0.695) & (Y < 0.862) & (where[:, :, 4] < 0.5)
gold = chain & (hs2[:, :, 0] > 14) & (hs2[:, :, 0] < 32) & (hs2[:, :, 1] > 105) & (hs2[:, :, 2] > 90)
rough[gold], metal[gold] = 0.30, 0.62
pend = chain & (np.abs(X) < 0.055) & (Y < 0.80) & (Z > 0.085)
rough[pend & ~gold], metal[pend & ~gold] = 0.36, 0.45
buckle = (Z > 0.082) & (np.abs(X) < 0.045) & (Y > 0.52) & (Y < 0.60)
rough[buckle], metal[buckle] = 0.38, 0.40
lens = face & (Y > 0.915) & (Y < 0.952) & (Z > 0.045) & (small[:, :, 0] > small[:, :, 1] * 2.1)
rough[lens] = 0.16
rough[(Y < 0.06)] = 0.62
rough, metal = cv2.GaussianBlur(rough, (0, 0), 1.6), cv2.GaussianBlur(metal, (0, 0), 1.2)
orm = np.stack([np.full_like(rough, 255), rough * 255, metal * 255], 2)
orm = cv2.resize(orm, (SHINE_SIZE, SHINE_SIZE), interpolation=cv2.INTER_AREA)
nrm = cv2.resize(bumps, (DETAIL_SIZE, DETAIL_SIZE), interpolation=cv2.INTER_AREA)


def webp(a, q):
    f = io.BytesIO()
    Image.fromarray(a.clip(0, 255).round().astype(np.uint8)).save(f, 'WEBP', quality=q, method=6)
    return f.getvalue()


pics = [webp(col, 84), webp(orm, 80), webp(nrm, 86)]
print('pictures KB', [len(p) // 1024 for p in pics])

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


meshes = []
for pi, pn in enumerate(part_names):
    t = tri[part == pi]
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
    pos, nor, uv = P[v], N[v], UV[v]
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
    meshes.append({'name': pn, 'primitives': [{'attributes': attrs, 'indices': ia, 'material': 0}]})
    print(pn, len(pos), 'points', len(idx), 'triangles')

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
        'name': 'Biggs',
        'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicRoughnessTexture': {'index': 1}},
        'normalTexture': {'index': 2, 'scale': 0.8},
    }],
    'samplers': [{'magFilter': 9729, 'minFilter': 9987}],
    'textures': [{'sampler': 0, 'extensions': {'EXT_texture_webp': {'source': i}}} for i in range(3)],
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

if len(sys.argv) > 3:  # a picture of the marks, for checking by eye
    np.savez(sys.argv[3], P=P, tri=tri, label=np.where(is_hair, ID['Locs'], label)[weld], part=part, names=np.array(names))

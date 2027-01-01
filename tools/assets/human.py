"""MakeHuman/MPFB2（CC0）の人体から、骨と重みのついた体を作る共通部品。
MPFB = PyPIの anny 0.6.2 に入っている anny/data/mpfb2 の場所を、環境変数 MPFB で渡す。"""
import gzip, json, os
import numpy as np
from PIL import Image
D = os.environ['MPFB']
BONES = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head'] + [b + s for s in ('_l', '_r') for b in ('clavicle', 'upperarm', 'lowerarm', 'hand', 'fing', 'thigh', 'calf', 'foot', 'ball')]

def _load():
    v, vt, groups, cur = [], [], {}, None
    for l in open(D + '/3dobjs/base.obj'):
        if l.startswith('v '): v.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('vt '): vt.append([float(x) for x in l.split()[1:3]])
        elif l.startswith('g '): cur = l.split()[1]
        elif l.startswith('f '): groups.setdefault(cur, []).append([tuple(int(q) - 1 for q in x.split('/')[:2]) for x in l.split()[1:]])
    return np.array(v), np.array(vt), groups
V0, VT, G = _load()
def gverts(name): return sorted({p[0] for f in G[name] for p in f})
JV = {k[6:]: gverts(k) for k in G if k.startswith('joint-')}

def target(path):
    out = np.zeros_like(V0)
    for l in gzip.open(f'{D}/targets/{path}.target.gz', 'rt'):
        if l.strip() and l[0] != '#': i, x, y, z = l.split(); out[int(i)] = float(x), float(y), float(z)
    return out

def weights():
    w = json.load(open(D + '/rigs/standard/weights.game_engine.json'))['weights']; W = np.zeros((len(V0), len(BONES)))
    for k, l in w.items():
        n = k if k in BONES else ('hand' if k.startswith('thumb') else 'fing') + k[-2:] if k[-2:] in ('_l', '_r') else 'pelvis'
        for i, x in l: W[i, BONES.index(n)] += x
    W[W.sum(1) == 0, 5] = 1
    return W / W.sum(1, keepdims=True)
W0 = weights()

def shape(mix, height):
    """mix = {目標の形: 強さ}。前が+x、上が+y、左が-z。足の裏が0"""
    v = V0.copy()
    for k, a in mix.items(): v += target(k) * a
    v = np.stack([v[:, 2], v[:, 1], -v[:, 0]], 1); b = v[:13380]
    s = height / (b[:, 1].max() - b[:, 1].min()); v[:, 1] -= b[:, 1].min(); v *= s; shape.scale = s
    J = {k: v[i].mean(0) for k, i in JV.items()}
    return v, J

def pivots(J):
    P = {'pelvis': J['pelvis'], 'spine_01': J['spine-4'], 'spine_02': J['spine-3'], 'spine_03': J['spine-2'], 'neck_01': J['neck'], 'head': J['head']}
    for s in 'lr':
        for b, j in dict(clavicle='clavicle', upperarm='shoulder', lowerarm='elbow', hand='hand', fing='finger-3-1', thigh='upper-leg', calf='knee', foot='ankle', ball='foot-1').items(): P[f'{b}_{s}'] = J[f'{s}-{j}']
    return np.array([P[b] for b in BONES])

def tris(name, uv=False):
    out = []
    for f in G[name]:
        for i in range(1, len(f) - 1): out.append([f[0], f[i], f[i + 1]])
    a = np.array(out); return a if uv else a[:, :, 0]

def vuv():
    u = np.zeros((len(V0), 2))
    for n in G:
        for f in G[n]:
            for a, b in f: u[a] = VT[b]
    return u
def mask(name, u):
    im = np.asarray(Image.open(f'{D}/textures/mpfb_{name}.jpg').convert('L')) / 255.; h, w = im.shape
    return im[np.clip(((1 - u[:, 1]) * h).astype(int), 0, h - 1), np.clip((u[:, 0] * w).astype(int), 0, w - 1)]
def normals(v, t):
    n = np.zeros_like(v); f = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    for i in range(3): np.add.at(n, t[:, i], f)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
def adjacency(n, t):
    e = np.unique(np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1), axis=0)
    e = np.concatenate([e, e[:, ::-1]]); return e, np.bincount(e[:, 0], minlength=n)
def smooth(x, m, e, deg, it):
    x = x.copy(); m = m[:, None] if x.ndim > 1 else m
    for _ in range(it):
        s = np.zeros_like(x); np.add.at(s, e[:, 0], x[e[:, 1]]); s /= np.maximum(deg, 1)[:, None] if x.ndim > 1 else np.maximum(deg, 1); x += (s - x) * m * .5
    return x
def hairmask(v, J, w_head, n):
    """髪の生える範囲"""
    eye = (J['l-eye'] + J['r-eye']) / 2; top = v[:13380, 1].max(); H = top - eye[1]; cx = eye[0] - .085 * H / .11
    f = (v[:, 0] - cx) / (.085 * H / .11)
    line = np.interp(f, [-1.3, -.55, -.25, .12, .3, .62, 1.], [-.8, -.76, -.55, -.02, .24, .54, .62]) * H + eye[1]
    ear = (np.abs(v[:, 2] - eye[2]) > .071 * H / .11) & (np.abs(f + .12) < .36) & (v[:, 1] < eye[1] + .1 * H)
    return np.where((w_head > .5) & ~ear, np.clip((v[:, 1] - line) / .012 + .5, 0, 1), 0)

"""選手を作り、data/diver.bin と data/diver.json に書き出す"""
import sys, json; sys.path.insert(0, sys.path[0])
from human import *
out, data, who = sys.argv[1], sys.argv[2], (sys.argv + ['a'])[3]   # 途中のファイルの置き場、data/、選手（a〜d）
M = 'macrodetails/'; U = M + 'universal-'
# 架空の選手4人。体の混ぜ方、身長、水着の形と色、肌と髪の色
WHO = dict(
  a=({M + 'caucasian-female-young': .45, M + 'asian-female-young': .55, U + 'female-young-averagemuscle-averageweight': .25, U + 'female-young-maxmuscle-averageweight': .6, U + 'female-young-averagemuscle-minweight': .15, M + 'proportions/female-young-averagemuscle-averageweight-idealproportions': .5}, 1.65, 0, ('#101d3c', '#8e1119', '#d9d9d6'), (1, 1, 1), ('#0b0706', '#3b2519')),
  b=({M + 'asian-male-young': .8, M + 'caucasian-male-young': .2, U + 'male-young-averagemuscle-averageweight': .35, U + 'male-young-maxmuscle-averageweight': .65}, 1.72, 1, ('#0c4a48', '#0a2b33', '#e0b13a'), (.90, .86, .80), ('#080606', '#2a1d16')),
  c=({M + 'african-female-young': .9, M + 'caucasian-female-young': .1, U + 'female-young-averagemuscle-averageweight': .3, U + 'female-young-maxmuscle-averageweight': .3, U + 'female-young-maxmuscle-maxweight': .4}, 1.69, 0, ('#5a1747', '#d08a1e', '#f0e6d8'), (.36, .27, .22), ('#050404', '#1a1210')),
  d=({M + 'caucasian-male-old': .55, M + 'caucasian-male-young': .45, U + 'male-old-averagemuscle-averageweight': .4, U + 'male-young-averagemuscle-minweight': .3, U + 'male-young-maxmuscle-averageweight': .3}, 1.75, 1, ('#7d1518', '#3a0c10', '#e4e0d6'), (1.06, .96, .92), ('#3c3a38', '#a8a49e')))
MIX, TALL, MAN, SUIT, TONE, HAIR = WHO[who]; tail = '' if who == 'a' else '-' + who
v, J = shape(MIX, TALL)
# 脚の長さをそろえる。台の上でも空中でも、同じ計算で動かせる
L_ = sum(np.linalg.norm(J[a] - J[b]) for a, b in (('l-upper-leg', 'l-knee'), ('l-knee', 'l-ankle'))); k_ = .788 / L_ if who != 'a' else 1
v = v * k_; J = {a: b * k_ for a, b in J.items()}; print(who, '身長', round(float(v[:13380, 1].max()), 3), '脚', L_)
P = pivots(J); u = vuv(); T = tris('body'); n = len(v)
hw = W0[:, 5] + W0[:, 4] * .0
e, deg = adjacency(n, T)
# 水着の下は布らしく、なめらかにする
crotch = J['l-upper-leg'][1] - .075; torso = W0[:, 0:4].sum(1) + .5 * (W0[:, 6] + W0[:, 15])
fab = np.clip(torso * 1.4 - .3, 0, 1) * np.clip((v[:, 1] - crotch + .02) / .03, 0, 1) * np.clip((J['neck'][1] - .06 - v[:, 1]) / .05, 0, 1)
if MAN: fab *= np.clip((crotch + .19 - v[:, 1]) / .02, 0, 1)
v2 = smooth(v, fab, e, deg, 14); nn = normals(v2, T); v2 += nn * (fab * .0035)[:, None]
# 髪
hm = smooth(hairmask(v2, J, hw, None), np.ones(n), e, deg, 3); hm[W0[:, 5] < .3] = 0
v2 += normals(v2, T) * (np.clip(hm * 1.6 - .5, 0, 1) * .007)[:, None]
# ── 肌・水着・髪の画像。体の表面の位置ごとに、立体のむらから色・凹凸・つやを決める ──
from scipy.ndimage import map_coordinates, distance_transform_edt, gaussian_filter
lin = lambda h: (np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255.) ** 2.2
SZ = 2048; rng = np.random.default_rng(3); vol = rng.random((48, 48, 48)).astype('f4')
TU = tris('body', True); tv, tt = TU[:, :, 0], TU[:, :, 1]
ids = np.full((SZ, SZ), -1, int); bar = np.zeros((SZ, SZ, 3), 'f4')
for i, q in enumerate(VT[tt] * [1, -1] + [0, 1]):
    q = q * SZ - .5; x0, y0 = np.maximum(np.floor(q.min(0)).astype(int) - 1, 0); x1, y1 = np.minimum(np.ceil(q.max(0)).astype(int) + 2, SZ); d = (q[1, 0] - q[0, 0]) * (q[2, 1] - q[0, 1]) - (q[2, 0] - q[0, 0]) * (q[1, 1] - q[0, 1])
    if abs(d) < 1e-9: continue
    X, Y = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1)); w1 = ((X - q[0, 0]) * (q[2, 1] - q[0, 1]) - (q[2, 0] - q[0, 0]) * (Y - q[0, 1])) / d; w2 = ((q[1, 0] - q[0, 0]) * (Y - q[0, 1]) - (X - q[0, 0]) * (q[1, 1] - q[0, 1])) / d; w0 = 1 - w1 - w2
    m = (w0 >= -.001) & (w1 >= -.001) & (w2 >= -.001); ids[Y[m], X[m]] = i; bar[Y[m], X[m]] = np.stack([w0[m], w1[m], w2[m]], 1)
on = ids >= 0; I, B3 = ids[on], bar[on]
at = lambda f: np.einsum('ij,ij...->i...', B3, f[tv[I]])
p = at(v2); nrm = at(normals(v2, T)); H = at(hm); HW = at(W0[:, 5]); hand = at(W0[:, [BONES.index(b) for b in BONES if b[:4] in ('hand', 'fing')]].sum(1)); footw = at(W0[:, [BONES.index(b) for b in BONES if b[:4] in ('foot', 'ball')]].sum(1))
def noise(q, f, o=1):
    f = np.broadcast_to(f, 3); s = 0; a = 1; t = 0
    for k in range(o): s = s + a * map_coordinates(vol, (q * f * 2 ** k + 7.3 * k).T, order=1, mode='grid-wrap'); t += a; a *= .5
    return s / t
S01 = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
C = np.tile(lin('#cf9a78'), (len(p), 1))
def mix(m, c, a=1): global C; C = C + (lin(c) - C) * np.clip(m * a, 0, 1)[:, None]
blob = lambda c, r: np.exp(-((p - c) ** 2).sum(1) / r ** 2)
mix(S01(.4, .7, noise(p, 7, 4)), '#dcae8f', .55); mix(S01(.5, .72, noise(p + 3, 16, 4)), '#b97a5c', .30); mix(S01(.53, .7, noise(p + 9, 60, 3)), '#b56f55', .26); mix(S01(.55, .7, noise(p + 5, 150, 2)), '#8f553e', .16)
mix(S01(.60, .74, noise(p + 1, 34, 2)), '#e6bfa6', .25)
# 静脉のうっすらした青み、ほくろ
vein = 1 - S01(0, .018, np.abs(noise(p + 4, [9, 5, 9], 3) - .5)); mix(vein * (1 - HW), '#8d8a7c', .10)
for c in v[:13380][rng.integers(0, 13380, 46)]: mix((np.linalg.norm(p - c, axis=1) < rng.uniform(.0008, .0019)) * 1., '#54301f', .75)
for s in 'lr':
    k = J[f'{s}-eye']; mix(blob(k + [.028, -.036, 0], .021), '#c46d57', .38); mix(blob(J[f'{s}-knee'] + [.05, 0, 0], .05), '#ae6a50', .45); mix(blob(J[f'{s}-elbow'], .042), '#ab684e', .42); mix(blob(J[f'{s}-ankle'], .05), '#b5745a', .25); mix(blob(J[f'{s}-shoulder'] + [0, .05, 0], .09), '#c0805f', .3)
mix(hand * S01(.4, .65, noise(p, 40, 3)), '#b96f57', .45); mix(footw * S01(.35, .7, noise(p, 30, 3)), '#b87058', .45)
face = p[HW > .9]; nose = np.array([v[:13380][hw[:13380] > .5, 0].max(), J['l-eye'][1] - .036, 0]); mix(blob(nose, .017), '#c0674f', .4)
UU = at(u); tx = lambda n: (lambda im: im[np.clip(((1 - UU[:, 1]) * im.shape[0]).astype(int), 0, im.shape[0] - 1), np.clip((UU[:, 0] * im.shape[1]).astype(int), 0, im.shape[1] - 1)])(gaussian_filter(np.asarray(Image.open(f'{D}/textures/mpfb_{n}.jpg').convert('L')) / 255., 2))
lips = tx('lips') * (HW > .5); mix(lips, '#a04f47', .78); mix(lips * (1 - S01(0, .0016, np.abs(p[:, 1] - (J['mouth'][1] + 0))) ), '#5d2420', .5); nails = np.maximum(tx('fingernails'), tx('toenails')); mix(nails, '#e0b3a0', .7); mix(tx('ears') * (HW > .5), '#bd6b53', .3)
height = .5 + .30 * (noise(p, 420, 2) - .5) + .22 * (noise(p + 2, 190, 2) - .5) + .10 * (noise(p, 60, 2) - .5); rough = .47 + .16 * (noise(p, 50, 3) - .5) - .10 * np.exp(-((p - nose) ** 2).sum(1) / .05 ** 2) - .14 * lips
# 眉は毛の線で、まつげは目のふちの影で描く
for s in 'lr':
    k = J[f'{s}-eye']; d = p - (k + [0, .0225, 0]); az = np.abs(p[:, 2]) - abs(k[2]); arch = d[:, 1] - .004 + 9 * (az - .006) ** 2 + .05 * az; side = (np.sign(p[:, 2]) == np.sign(k[2])) & (p[:, 0] > k[0]) & (HW > .5)
    hairs = noise(np.stack([d[:, 1] * 900 - az * 700, az * 130, p[:, 0] * 0], 1), 1, 1); mix(side * np.exp(-(arch / .0043) ** 2) * (az > -.019) * (az < .024) * S01(.25, .6, hairs), '#20130e', .95)
    d = p - k; r = np.sqrt((d[:, 1] / .60) ** 2 + d[:, 2] ** 2); mix(np.exp(-((r - .0133) / .0021) ** 2) * (d[:, 0] > .004), '#23130f', .9); mix(np.exp(-((r - .019) / .005) ** 2) * (d[:, 0] > .004) * (d[:, 1] > 0), '#a8674f', .35)
C *= np.array(TONE)   # 肌の色
# 髪：おだんごへ向かって、ぬれた髪の筋が流れる
head = v[:13380][hw[:13380] > .8]; htop, hback = head[:, 1].max(), head[:, 0].min(); knot = np.array([hback + .01, htop - .03, 0]) if not MAN else np.array([hback + .06, htop + .005, 0]); ax = np.array([.8, -.6, 0]); ax /= np.linalg.norm(ax); e1, e2 = np.array([.6, .8, 0]), np.array([0, 0, 1.]); q = p - knot; along = q @ ax; ang = np.arctan2(q @ e1, q @ e2)
st = noise(np.stack([ang * 46, along * 16, along * 0 + 2], 1), 1, 1) * .5 + noise(np.stack([ang * 130, along * 22, along * 0 + 5], 1), 1, 1) * .5
hl = S01(.30, .62, H + (noise(np.stack([ang * 150, along * 30, along * 0], 1), 1, 2) - .5) * .9); hc = lin(HAIR[0]) + (lin(HAIR[1]) - lin(HAIR[0])) * S01(.38, .8, st)[:, None]; C += (hc - C) * hl[:, None]
# 水着：体にぴったりした競技用。縫い目、縁のゴム、布の織り目、しわ
z = np.abs(p[:, 2]); y = p[:, 1]; front = p[:, 0] > 0; leg = y - (crotch + np.maximum(0, z - .02) * 1.05)
ys, zz_ = J['neck'][1] / 1.3941, abs(J['l-shoulder'][2]) / .1437; y = y / ys; z = z / zz_   # 基準の体に合わせて測る
neck = np.where(front, 1.255 - z * .2 + S01(.045, .075, z) * .16, 1.215 + z * .5 + S01(.05, .1, z) * .12); arm = .150 - S01(1.17, 1.29, y) * .052 - z; strap = np.minimum(np.minimum(.021 - np.abs(z - .083), y - 1.2), 1.375 - y)
sd = np.minimum(leg, np.maximum(np.minimum(neck - y, arm), strap)) if not MAN else np.minimum(p[:, 1] - (crotch + np.maximum(0, np.abs(p[:, 2]) - .02) * .72), crotch + .165 - .012 * front - p[:, 1]); sd = np.where(HW > .3, -1, sd); su = S01(-.0006, .0006, sd)
zs = np.abs(at(smooth(v2, np.ones(n), e, deg, 40))[:, 2]); pan = zs - .078 + .05 * S01(.9, 1.15, y); cl = np.where((pan > 0)[:, None], lin(SUIT[0]), lin(SUIT[1])); cl = cl + (lin(SUIT[2]) - cl) * (1 - S01(.0028, .0036, np.abs(pan)))[:, None]
wr = noise(p, [14, 46, 14], 3); cl = cl * (.80 + .4 * wr)[:, None] * (.93 + .14 * noise(p, 600))[:, None]; band = (1 - S01(.006, .0068, sd)); cl = cl * (1 - .35 * band)[:, None]
sh = np.exp(-np.maximum(-sd, 0) / .0035) * (sd < 0); C *= (1 - .5 * sh * (sd > -.02))[:, None]
C += (cl - C) * su[:, None]; height = height + (.5 + .35 * (wr - .5) + .12 * (noise(p, 700) - .5) + .22 * band - height) * su; height = height + (.35 + .5 * (st - .3) - height) * hl
rough = rough + (.42 + .1 * (wr - .5) - rough) * su; rough = rough + (.30 + .2 * (1 - st) - rough) * hl
kind = np.maximum(su, hl)   # 1なら肌ではない
def fill(a):                 # 画像の境目の外側へ色を延ばす
    o = np.zeros((SZ, SZ) + a.shape[1:], 'f4'); o[on] = a; ix = distance_transform_edt(~on, return_distances=False, return_indices=True); return o[ix[0], ix[1]]
Image.fromarray((np.clip(fill(C), 0, 1) ** (1 / 2.2) * 255).astype('u1')).save(out + '/skin.png')
np.savez_compressed(out + '/aux.npz', h=fill(height), r=fill(rough), k=fill(kind))
# 目
# 画像の継ぎ目では点を分ける
key = tv.ravel() * 100000 + tt.ravel(); uq, inv = np.unique(key, return_inverse=True); bi, ti = uq // 100000, uq % 100000; nb = normals(v2, T)
KI = fill(kind); px = lambda a: np.clip((a * SZ).astype(int), 0, SZ - 1); isk = 1 - KI[px(1 - VT[ti][:, 1]), px(VT[ti][:, 0])]   # 点の色の赤に、肌かどうかを入れる
parts = [(v2[bi], inv.reshape(-1, 3), np.c_[isk, isk, isk, np.zeros(len(bi))], W0[bi], VT[ti], nb[bi])]
for s in 'lr':
    ids = np.array(gverts(f'helper-{s}-eye')); re = {a: i for i, a in enumerate(ids)}; ev = v2[ids]; c = ev.mean(0); d = np.linalg.norm(ev[:, 1:] - c[1:], axis=1) * (ev[:, 0] > c[0]) + 9 * (ev[:, 0] <= c[0])
    ec = np.where((d < .0028)[:, None], lin('#0c0806'), np.where((d < .0066)[:, None], lin('#3d2416'), lin('#dcd6cf'))); w = np.zeros((len(ids), len(BONES))); w[:, 5] = 1
    parts.append((ev, np.vectorize(re.get)(tris(f'helper-{s}-eye')), np.c_[ec, np.ones(len(ids))], w, None, None))
# おだんご
a, b = np.meshgrid(np.linspace(0, 2 * np.pi, 19)[:-1], np.linspace(0, np.pi, 10)); head = v[:13380][hw[:13380] > .8]; top = head[:, 1].max(); back = head[:, 0].min()
sp = np.stack([np.cos(b), np.sin(b) * np.cos(a), np.sin(b) * np.sin(a)], -1).reshape(-1, 3); rr = .036 * (1 + .07 * np.sin(a * 3 + b * 5)).reshape(-1, 1)
d = np.array([-.72, .69, 0]); q = np.array([-d[1], d[0], 0]); bc = np.array([back + .028, top - .035, 0]) + d * .012
bv = bc + rr * (sp[:, :1] * d * .72 + sp[:, 1:2] * q + sp[:, 2:] * [0, 0, 1]); bt = []
for i in range(9):
    for k in range(18): p0, p1 = i * 18 + k, i * 18 + (k + 1) % 18; bt += [[p0, p0 + 18, p1], [p1, p0 + 18, p1 + 18]]
bt = np.array(bt); f = bv[bt]; 
if (np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0]) * (f.mean(1) - bc)).sum() < 0: bt = bt[:, ::-1]
w = np.zeros((len(bv), len(BONES))); w[:, 5] = 1
if not MAN: parts.append((bv, bt, np.c_[lin(HAIR[0]) * 4.5 * (1 + 1.6 * (np.sin(b * 9 + a * 2).reshape(-1, 1) > .2)), np.ones(len(bv))], w, None, None))
off = 0; VV, TT, CC, WW, NN, UV = [], [], [], [], [], []
for pv, pt, pc, pw, pu, pn in parts: VV.append(pv); TT.append(pt + off); CC.append(pc); WW.append(pw); NN.append(normals(pv, pt) if pn is None else pn); UV.append(np.zeros((len(pv), 2)) if pu is None else pu); off += len(pv)
VV, TT, CC, WW, NN, UV = map(np.concatenate, (VV, TT, CC, WW, NN, UV))
# 口の中など、外から見えない面を捨てる
mouth = (mask('inside-mouth', u) > .5)[bi]; keep = ~np.concatenate([mouth, np.zeros(off - len(bi), bool)])[TT].all(1); TT = TT[keep]
used = np.unique(TT); re = np.zeros(off, int); re[used] = range(len(used)); TT = re[TT]; VV, CC, WW, NN, UV = VV[used], CC[used], WW[used], NN[used], UV[used]
o = np.argsort(-WW, 1)[:, :4]; ww = np.take_along_axis(WW, o, 1); ww /= ww.sum(1, keepdims=True); wb = np.round(ww * 255).astype(int); wb[:, 0] += 255 - wb.sum(1)
lo, hi = VV.min(0), VV.max(0); size = float((hi - lo).max()); q = np.round((VV - lo) / size * 65535).astype('<u2')
pad = lambda b: b + b'\0' * (-len(b) % 4)
secs = [('position', q.tobytes()), ('normal', np.round(NN * 127).astype('i1').tobytes()), ('color', np.round(np.clip(CC, 0, 1) ** np.array([1 / 2.2] * 3 + [1]) * 255).astype('u1').tobytes()), ('uv', np.round(np.clip(UV, 0, 1) * 65535).astype('<u2').tobytes()), ('bone', o.astype('u1').tobytes()), ('weight', wb.astype('u1').tobytes()), ('index', TT.astype('<u2').tobytes())]
blob_, meta = b'', {}
for k, b in secs: meta[k] = [len(blob_), len(b)]; blob_ += pad(b)
open(data + f'/diver{tail}.bin', 'wb').write(blob_)
r = lambda x: [round(float(i), 4) for i in x]
json.dump({'n': len(VV), 'lo': r(lo), 'size': size, 'sections': meta, 'bones': BONES, 'pivots': [r(p) for p in P], 'tips': {'top': round(float(top), 4), 'finger': r(J['l-finger-3-4']), 'toe': r(J['l-foot-2']), 'eye': r((J['l-eye'] + J['r-eye']) / 2)}, 'crotch': round(float(crotch), 4)}, open(data + f'/diver{tail}.json', 'w'))
np.savez(out + '/mesh.npz', v=v2[bi], t=inv.reshape(-1, 3), uv=VT[ti], n=nb[bi]); print(len(VV), len(TT), len(blob_), {b: r(p) for b, p in zip(BONES, P)})

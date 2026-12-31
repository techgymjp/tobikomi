"""選手を作り、data/diver.bin と data/diver.json に書き出す"""
import sys, json; sys.path.insert(0, sys.path[0])
from human import *
out = sys.argv[1]
M = 'macrodetails/'
v, J = shape({M + 'caucasian-female-young': .45, M + 'asian-female-young': .55, M + 'universal-female-young-averagemuscle-averageweight': .45, M + 'universal-female-young-maxmuscle-averageweight': .4, M + 'universal-female-young-averagemuscle-minweight': .15,
  M + 'proportions/female-young-averagemuscle-averageweight-idealproportions': .5}, 1.65)
P = pivots(J); u = vuv(); T = tris('body'); n = len(v)
hw = W0[:, 5] + W0[:, 4] * .0
e, deg = adjacency(n, T)
# 水着の下は布らしく、なめらかにする
crotch = J['l-upper-leg'][1] - .075; torso = W0[:, 0:4].sum(1) + .5 * (W0[:, 6] + W0[:, 15])
fab = np.clip(torso * 1.4 - .3, 0, 1) * np.clip((v[:, 1] - crotch + .02) / .03, 0, 1) * np.clip((J['neck'][1] - .06 - v[:, 1]) / .05, 0, 1)
v2 = smooth(v, fab, e, deg, 14); nn = normals(v2, T); v2 += nn * (fab * .0035)[:, None]
# 髪
hm = smooth(hairmask(v2, J, hw, None), np.ones(n), e, deg, 3); hm[W0[:, 5] < .3] = 0
v2 += normals(v2, T) * (np.clip(hm * 1.6 - .5, 0, 1) * .007)[:, None]
# 色
lin = lambda h: (np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255.) ** 2.2
col = np.tile(lin('#d8a27f'), (n, 1)); rng = np.random.default_rng(3)
def mix(m, c, a): global col; col = col + (lin(c) - col) * (m * a)[:, None]
mix(mask('lips', u) * (hw > .5), '#b0635a', .75); mix(mask('fingernails', u), '#e6b9a4', .5); mix(mask('toenails', u), '#e6b9a4', .5); mix(mask('ears', u) * (hw > .5), '#cf8468', .3)
def blob(p, r, c, a): mix(np.exp(-((v - p) ** 2).sum(1) / r ** 2), c, a)
for s in 'lr':
    k = J[f'{s}-eye']; blob(k + [.03, -.035, 0], .02, '#cc7d68', .35); blob(J[f'{s}-knee'] + [.05, 0, 0], .045, '#c17f62', .3); blob(J[f'{s}-elbow'], .04, '#bd7b5e', .3)
    # 眉と、まつげの影
    d = v - (k + [.0, .0215, 0]); arch = d[:, 1] + .12 * np.abs(d[:, 2]) ; mix((np.abs(d[:, 2]) < .021) * np.exp(-(arch / .0038) ** 2) * (v[:, 0] > k[0]) * (hw > .5), '#3a271f', .85)
    d = v - k; r = np.sqrt((d[:, 1] / .62) ** 2 + d[:, 2] ** 2); mix(np.exp(-((r - .0135) / .0026) ** 2) * (d[:, 0] > .003), '#3b2822', .8)
blob(J['head-2'] * 0 + [v[:13380][hw[:13380] > .5, 0].max(), J['l-eye'][1] - .035, 0], .016, '#cf806a', .25)
# 目
parts = [(v2[:13380], T, np.c_[col[:13380], hm[:13380]], W0[:13380])]
for s in 'lr':
    ids = np.array(gverts(f'helper-{s}-eye')); re = {a: i for i, a in enumerate(ids)}; ev = v2[ids]; c = ev.mean(0); d = np.linalg.norm(ev[:, 1:] - c[1:], axis=1) * (ev[:, 0] > c[0]) + 9 * (ev[:, 0] <= c[0])
    ec = np.where((d < .0028)[:, None], lin('#0c0806'), np.where((d < .0066)[:, None], lin('#3d2416'), lin('#dcd6cf'))); w = np.zeros((len(ids), len(BONES))); w[:, 5] = 1
    parts.append((ev, np.vectorize(re.get)(tris(f'helper-{s}-eye')), np.c_[ec, np.zeros(len(ids))], w))
# おだんご
a, b = np.meshgrid(np.linspace(0, 2 * np.pi, 19)[:-1], np.linspace(0, np.pi, 10)); head = v[:13380][hw[:13380] > .8]; top = head[:, 1].max(); back = head[:, 0].min()
sp = np.stack([np.cos(b), np.sin(b) * np.cos(a), np.sin(b) * np.sin(a)], -1).reshape(-1, 3); rr = .036 * (1 + .07 * np.sin(a * 3 + b * 5)).reshape(-1, 1)
d = np.array([-.72, .69, 0]); q = np.array([-d[1], d[0], 0]); bc = np.array([back + .028, top - .035, 0]) + d * .012
bv = bc + rr * (sp[:, :1] * d * .72 + sp[:, 1:2] * q + sp[:, 2:] * [0, 0, 1]); bt = []
for i in range(9):
    for k in range(18): p0, p1 = i * 18 + k, i * 18 + (k + 1) % 18; bt += [[p0, p0 + 18, p1], [p1, p0 + 18, p1 + 18]]
bt = np.array(bt); f = bv[bt]; 
if (np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0]) * (f.mean(1) - bc)).sum() < 0: bt = bt[:, ::-1]
w = np.zeros((len(bv), len(BONES))); w[:, 5] = 1; parts.append((bv, bt, np.tile([.02, .012, .01, 1], (len(bv), 1)), w))
off = 0; VV, TT, CC, WW, NN = [], [], [], [], []
for pv, pt, pc, pw in parts: VV.append(pv); TT.append(pt + off); CC.append(pc); WW.append(pw); NN.append(normals(pv, pt)); off += len(pv)
VV, TT, CC, WW, NN = map(np.concatenate, (VV, TT, CC, WW, NN))
# 口の中など、外から見えない面を捨てる
mouth = mask('inside-mouth', u)[:13380] > .5; keep = ~np.concatenate([mouth, np.zeros(off - 13380, bool)])[TT].all(1); TT = TT[keep]
used = np.unique(TT); re = np.zeros(off, int); re[used] = range(len(used)); TT = re[TT]; VV, CC, WW, NN = VV[used], CC[used], WW[used], NN[used]
o = np.argsort(-WW, 1)[:, :4]; ww = np.take_along_axis(WW, o, 1); ww /= ww.sum(1, keepdims=True); wb = np.round(ww * 255).astype(int); wb[:, 0] += 255 - wb.sum(1)
lo, hi = VV.min(0), VV.max(0); size = float((hi - lo).max()); q = np.round((VV - lo) / size * 65535).astype('<u2')
pad = lambda b: b + b'\0' * (-len(b) % 4)
secs = [('position', q.tobytes()), ('normal', np.round(NN * 127).astype('i1').tobytes()), ('color', np.round(np.clip(CC, 0, 1) ** np.array([1 / 2.2] * 3 + [1]) * 255).astype('u1').tobytes()), ('bone', o.astype('u1').tobytes()), ('weight', wb.astype('u1').tobytes()), ('index', TT.astype('<u2').tobytes())]
blob_, meta = b'', {}
for k, b in secs: meta[k] = [len(blob_), len(b)]; blob_ += pad(b)
open(out + '/diver.bin', 'wb').write(blob_)
r = lambda x: [round(float(i), 4) for i in x]
json.dump({'n': len(VV), 'lo': r(lo), 'size': size, 'sections': meta, 'bones': BONES, 'pivots': [r(p) for p in P], 'tips': {'top': round(float(top), 4), 'finger': r(J['l-finger-3-4']), 'toe': r(J['l-foot-2'])}, 'crotch': round(float(crotch), 4)}, open(out + '/diver.json', 'w'))
print(len(VV), len(TT), len(blob_)); print({b: r(p) for b, p in zip(BONES, P)}); print(r(J['l-finger-3-4']), r(J['l-foot-2']), top)

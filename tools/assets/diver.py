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
  d=({M + 'caucasian-male-old': .55, M + 'caucasian-male-young': .45, U + 'male-old-averagemuscle-averageweight': .4, U + 'male-young-averagemuscle-minweight': .3, U + 'male-young-maxmuscle-averageweight': .3}, 1.75, 1, ('#7d1518', '#3a0c10', '#e4e0d6'), (1.06, .96, .92), ('#63605c', '#b3afa8')))
MIX, TALL, MAN, SUIT, TONE, HAIR = WHO[who]; tail = '' if who == 'a' else '-' + who
if who != 'd': MIX.update({'expression/units/' + dict(a='asian', b='asian', c='african')[who] + f'/eye-{i}-closure': dict(a=.16, b=.04, c=.10)[who] for i in ('left', 'right')})   # 力の抜けた目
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
# 口を軽く閉じる：上くちびるの下の面と、下くちびるの上の面のすき間を測り、寄せる
vl = (mask('lips', u) > .4) & (W0[:, 5] > .5) & (v2[:, 1] > J['mouth'][1] - (.045 if MAN else .034)) & (np.arange(n) < 13380); ny = normals(v2, T)[:, 1]; cz = np.abs(v2[:, 2]) < .012; yU, yL = np.median(v2[vl & cz & (ny < (-.4 if MAN else -.6)), 1]), np.median(v2[vl & cz & (ny > (.4 if MAN else .6)), 1]); ym = (yU + yL) / 2; h_ = max(yU - yL, 0) + .0006; print('口のすき間', round(h_ * 1000, 1), 'mm')
dy = v2[:, 1] - ym; fz = np.exp(-(v2[:, 2] / .024) ** 4) * (W0[:, 5] > .5) * (v2[:, 0] > J['l-eye'][0] - .03); v2[:, 1] += fz * h_ * np.where(dy < 0, .72 * np.exp(-(dy / .016) ** 2), -.34 * np.exp(-(dy / .008) ** 2))
# ── 肌・水着・髪の画像。体の表面の位置ごとに、立体のむらから色・凹凸・つやを決める ──
from scipy.ndimage import map_coordinates, distance_transform_edt, gaussian_filter
lin = lambda h: (np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255.) ** 2.2
# 顔に画素を多く回す。画像の中の顔の所だけを2.4倍に広げ、ほかを少し縮める
def stretch(x, a, b, k=2.4, r=.03):
    g = np.linspace(0, 1, 4001); d = 1 + (k - 1) * np.clip((g - a + r) / r, 0, 1) * np.clip((b + r - g) / r, 0, 1); c = np.r_[0, np.cumsum((d[1:] + d[:-1]) / 2)]; return np.interp(x, g, c / c[-1])
VT0, VT = VT, np.c_[stretch(VT[:, 0], .80, .93), 1 - stretch(1 - VT[:, 1], .445, .59)]
SZ = 2048; rng = np.random.default_rng(3); vol = rng.random((48, 48, 48)).astype('f4')
TU = tris('body', True); tv, tt = TU[:, :, 0], TU[:, :, 1]
ids = np.full((SZ, SZ), -1, int); bar = np.zeros((SZ, SZ, 3), 'f4')
for i, q in enumerate(VT[tt] * [1, -1] + [0, 1]):
    q = q * SZ - .5; x0, y0 = np.maximum(np.floor(q.min(0)).astype(int) - 1, 0); x1, y1 = np.minimum(np.ceil(q.max(0)).astype(int) + 2, SZ); d = (q[1, 0] - q[0, 0]) * (q[2, 1] - q[0, 1]) - (q[2, 0] - q[0, 0]) * (q[1, 1] - q[0, 1])
    if abs(d) < 1e-9: continue
    X, Y = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1)); w1 = ((X - q[0, 0]) * (q[2, 1] - q[0, 1]) - (q[2, 0] - q[0, 0]) * (Y - q[0, 1])) / d; w2 = ((q[1, 0] - q[0, 0]) * (Y - q[0, 1]) - (X - q[0, 0]) * (q[1, 1] - q[0, 1])) / d; w0 = 1 - w1 - w2
    m = (w0 >= -.001) & (w1 >= -.001) & (w2 >= -.001); ids[Y[m], X[m]] = i; bar[Y[m], X[m]] = np.stack([w0[m], w1[m], w2[m]], 1)
on = ids >= 0
def room(w, h):             # 画像の空いている所を探して取る（目とおだんごに使う）
    c = np.pad((ids != -1).astype(int).cumsum(0).cumsum(1), ((1, 0), (1, 0))); q = c[h:, w:] - c[:-h, w:] - c[h:, :-w] + c[:-h, :-w]; y, x = np.argwhere(q == 0)[0]; ids[y:y + h, x:x + w] = -2; return x, y, w, h
EYE, BUN = room(216, 216), room(480, 250)
I, B3 = ids[on], bar[on]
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
mix(S01(.4, .7, noise(p, 7, 4)), '#dcae8f', .40); mix(S01(.5, .72, noise(p + 3, 16, 4)), '#bd8062', .16); mix(S01(.53, .7, noise(p + 9, 60, 3)), '#b8755a', .17); mix(S01(.55, .7, noise(p + 5, 150, 2)), '#9a5f47', .12)
mix(S01(.60, .74, noise(p + 1, 34, 2)), '#e6bfa6', .14)
# 静脉のうっすらした青み、ほくろ
vein = 1 - S01(0, .018, np.abs(noise(p + 4, [9, 5, 9], 3) - .5)); mix(vein * (1 - HW), '#8d8a7c', .10)
for c in v[:13380][rng.integers(0, 13380, 46)]: mix((HW < .5) * (np.linalg.norm(p - c, axis=1) < rng.uniform(.0008, .0019)) * 1., '#54301f', .75)
for s in 'lr':
    k = J[f'{s}-eye']; mix(blob(k + [.028, -.036, 0], .021), '#c46d57', .38); mix(blob(J[f'{s}-knee'] + [.05, 0, 0], .05), '#ae6a50', .45); mix(blob(J[f'{s}-elbow'], .042), '#ab684e', .42); mix(blob(J[f'{s}-ankle'], .05), '#b5745a', .25); mix(blob(J[f'{s}-shoulder'] + [0, .05, 0], .09), '#c0805f', .3)
mix(hand * S01(.4, .65, noise(p, 40, 3)), '#b96f57', .45); mix(footw * S01(.35, .7, noise(p, 30, 3)), '#b87058', .45)
face = p[HW > .9]; nose = np.array([v[:13380][hw[:13380] > .5, 0].max(), J['l-eye'][1] - .036, 0]); mix(blob(nose, .017), '#c0674f', .4)
UU = at(u); tx = lambda n: (lambda im: im[np.clip(((1 - UU[:, 1]) * im.shape[0]).astype(int), 0, im.shape[0] - 1), np.clip((UU[:, 0] * im.shape[1]).astype(int), 0, im.shape[1] - 1)])(gaussian_filter(np.asarray(Image.open(f'{D}/textures/mpfb_{n}.jpg').convert('L')) / 255., 2))
fc = HW > .5; ey = (J['l-eye'] + J['r-eye']) / 2; my = J['mouth'][1]; az = np.abs(p[:, 2]); fy = (p[:, 1] - ey[1]) / (ey[1] - my)   # fy：目が0、口が-1
mix(fc * S01(.5, 1.1, fy), '#d3a37c', .35)                                   # 額は少し黄み
for s in 'lr':
    k = J[f'{s}-eye']; mix(blob(k + [.02, -.034, .004 * np.sign(k[2])], .019), '#cc7762', .26); mix(blob(k + [.012, -.0125, 0], .0075), '#a5705f', .30)   # 頬の赤みと、目の下の影
mix(fc * S01(.58, .78, noise(p + 6, 420, 2)) * np.exp(-(az / .05) ** 2) * (np.abs(fy + .45) < .6), '#a8654a', .16)   # 細かいそばかす
if MAN:                                                                      # ひげをそった跡
    jaw = fc * S01(-.45, -.95, fy + .25 * (noise(p, 40, 2) - .5)) * (p[:, 1] > my - .075) * S01(ey[0] - .085, ey[0] - .05, p[:, 0]); mix(jaw, '#8f7f74', .30 if who == 'b' else .36); mix(jaw * noise(p + 8, 1500, 2), '#4a3c36', .14)
lips = tx('lips') * fc * (p[:, 1] > my - (.046 if MAN else .040)); crease = noise(np.stack([p[:, 2] * 900, p[:, 1] * 120, p[:, 0] * 120], 1), 1, 2); mix(lips, '#a9594f' if not MAN else '#a8685a', .66); mix(lips * S01(.5, .75, crease), '#7f3a35', .35); inner = S01(.04, .30, tx('inside-mouth')) * fc; gap = lips * S01(.55, .85, np.abs(nrm[:, 1]));   # くちびるの合わせ目（上や下を向いた面）
inner = np.maximum(inner, gap * .9); mix(inner, '#2a0d0b', 1); nails = np.maximum(tx('fingernails'), tx('toenails')); mix(nails, '#e0b3a0', .7); mix(tx('ears') * (HW > .5), '#bd6b53', .3)
pore = S01(.56, .74, noise(p + 1, 1100, 1)) * fc * (1 - lips); mix(pore, '#9c6148', .12); fl = 1 - .62 * fc; height = .5 - .07 * pore - .30 * lips * (S01(.45, .75, crease) - .4) + fl * .30 * (noise(p, 420, 2) - .5) + fl * .22 * (noise(p + 2, 190, 2) - .5) + .10 * (noise(p, 60, 2) - .5); rough = .47 + .05 * fc + .16 * (noise(p, 50, 3) - .5) - .10 * np.exp(-((p - nose) ** 2).sum(1) / .05 ** 2) - .14 * lips
# 眉は1本ずつの毛で、目のふちは細い影で描く
for s in 'lr':
    k = J[f'{s}-eye']; d = p - k; near = fc & (np.sign(p[:, 2]) == np.sign(k[2])) & (p[:, 0] > k[0]); zb = az - abs(k[2]); top_ = lambda a: .0265 - 9 * (a - .006) ** 2 - .05 * a
    thick = lambda a: np.interp(a, [-.021, -.016, .004, .027], [.0016, .0034, .0030, .0006]) * (1.25 if MAN else .88); dens = np.zeros(len(p)); q = np.flatnonzero(near & (d[:, 1] > .008) & (d[:, 1] < .04) & (zb > -.03) & (zb < .034)); Q = np.c_[zb[q], d[q, 1]]
    soft = np.exp(-(((Q[:, 1] - top_(Q[:, 0])) / (thick(Q[:, 0]) * .9)) ** 2)) * S01(-.023, -.013, Q[:, 0]) * (1 - S01(.018, .028, Q[:, 0])); g = np.zeros(len(q))
    for _ in range(230 if MAN else 190):
        a = rng.uniform(-.020, .025); o_ = rng.uniform(-1, 1); b0 = np.array([a, top_(a) + o_ * thick(a)]); th = np.interp(a, [-.02, -.012, .004, .025], [1.35, .75, .25, -.45]) - o_ * .35 + rng.normal(0, .12); L = rng.uniform(.0045, .0075) * (1 - .3 * (a > .016)); e_ = np.array([np.cos(th), np.sin(th)]); r_ = Q - b0; t_ = np.clip(r_ @ e_ / L, 0, 1); dd = np.linalg.norm(r_ - t_[:, None] * L * e_, axis=1); g = np.maximum(g, (1 - S01(.00006, .00030, dd)) * (1 - .6 * t_))
    dens[q] = np.maximum(g * .88, soft * .38); mix(dens, '#140b08' if who != 'd' else '#6d655e', .95)
    r = np.sqrt((d[:, 1] / .60) ** 2 + d[:, 2] ** 2 * 0 + zb ** 2); mix(np.exp(-((r - .0133) / .0017) ** 2) * (d[:, 0] > .004), '#3a211a', .62 if not MAN else .45); mix(np.exp(-((r - .019) / .005) ** 2) * (d[:, 0] > .004) * (d[:, 1] > 0), '#a8674f', .3)
C *= np.array(TONE)   # 肌の色
# 髪：おだんごへ向かって、ぬれた髪の筋が流れる
head = v[:13380][hw[:13380] > .8]; htop, hback = head[:, 1].max(), head[:, 0].min(); knot = np.array([hback + .01, htop - .03, 0]) if not MAN else np.array([hback + .06, htop + .005, 0]); ax = np.array([.8, -.6, 0]); ax /= np.linalg.norm(ax); e1, e2 = np.array([.6, .8, 0]), np.array([0, 0, 1.]); q = p - knot; along = q @ ax; ang = np.arctan2(q @ e1, q @ e2)
st = noise(np.stack([ang * 46, along * 16, along * 0 + 2], 1), 1, 1) * .5 + noise(np.stack([ang * 130, along * 22, along * 0 + 5], 1), 1, 1) * .5
clump = noise(np.stack([ang * 14, along * 8, along * 0 + 9], 1), 1, 2)
if MAN: st = .5 * st + .5 * noise(np.stack([ang * 90, along * 70, along * 0 + 3], 1), 1, 2)          # 短い髪は筋が短く切れる
nf = noise(np.stack([ang * 300, along * 26, along * 0], 1), 1, 1); nm = noise(np.stack([ang * 60, along * 12, along * 0 + 4], 1), 1, 2); Hs = at(smooth(hm, np.ones(n), e, deg, 5)); C += (C * np.array([.50, .46, .46]) - C) * (S01(.05, .55, Hs) * .75)[:, None]   # 生え際は地肌がうっすら透ける
hl = S01(.42, .78, Hs * 1.05 + .10 + (nf - .5) * .75 + (nm - .5) * .35) * S01(.06, .22, Hs); st = np.clip(.5 + (st - .5) * (1.0 if who != 'd' else .62) + (clump - .5) * .28, 0, 1); hc = lin(HAIR[0]) + (lin(HAIR[1]) - lin(HAIR[0])) * S01(.36, .86, st)[:, None]; C += (hc - C) * hl[:, None]
# 水着：体にぴったりした競技用。縫い目、縁のゴム、布の織り目、しわ
z = np.abs(p[:, 2]); y = p[:, 1]; front = p[:, 0] > 0; leg = y - (crotch + np.maximum(0, z - .02) * 1.05)
ys, zz_ = J['neck'][1] / 1.3941, abs(J['l-shoulder'][2]) / .1437; y = y / ys; z = z / zz_   # 基準の体に合わせて測る
fb = S01(-.03, .03, p[:, 0]); neck = fb * (1.255 - z * .2 + S01(.045, .075, z) * .16) + (1 - fb) * (1.215 + z * .5 + S01(.05, .1, z) * .12); arm = .150 - S01(1.17, 1.29, y) * .046 - z; smax = lambda a, b, k=.012: (a + b + np.sqrt((a - b) ** 2 + k * k) - k * np.exp(-np.abs(a - b) / k)) / 2; strap = np.minimum(np.minimum(.021 - np.abs(z - .083), y - 1.2), 1.375 - y)
sd = np.minimum(leg, smax(np.minimum(neck - y, arm), strap) - .0015) if not MAN else np.minimum(p[:, 1] - (crotch + np.maximum(0, np.abs(p[:, 2]) - .02) * .72), crotch + .165 - .012 * front - p[:, 1]); sd = np.where(HW > .3, -1, sd); su = S01(-.0006, .0006, sd)
zs = np.abs(at(smooth(v2, np.ones(n), e, deg, 40))[:, 2]); pan = zs - .078 + .05 * S01(.9, 1.15, y); cl = np.where((pan > 0)[:, None], lin(SUIT[0]), lin(SUIT[1])); cl = cl + (lin(SUIT[2]) - cl) * (1 - S01(.0028, .0036, np.abs(pan)))[:, None]
wr = noise(p, [14, 46, 14], 3); cl = cl * (.80 + .4 * wr)[:, None] * (.93 + .14 * noise(p, 600))[:, None]; band = (1 - S01(.006, .0068, sd)); cl = cl * (1 - .35 * band)[:, None]
sh = np.exp(-np.maximum(-sd, 0) / .0035) * (sd < 0); C *= (1 - .5 * sh * (sd > -.02))[:, None]
C += (cl - C) * su[:, None]; height = height + (.5 + .35 * (wr - .5) + .12 * (noise(p, 700) - .5) + .22 * band - height) * su; height = height + (.35 + .5 * (st - .3) - height) * hl
rough = rough + (.42 + .1 * (wr - .5) - rough) * su; rough = rough + (.40 + .22 * (1 - st) - rough) * hl; height = height + (.08 - height) * inner; rough = rough + (.6 - rough) * inner
kind = np.maximum(su, hl)   # 1なら肌ではない
def fill(a):                 # 画像の境目の外側へ色を延ばす
    o = np.zeros((SZ, SZ) + a.shape[1:], 'f4'); o[on] = a; ix = distance_transform_edt(~on, return_distances=False, return_indices=True); return o[ix[0], ix[1]]
C_, H_, R_, K_, flat = fill(C), fill(height), fill(rough), fill(kind), np.zeros((SZ, SZ), 'f4')
def paint(box, c, h, r): x, y, w, h_ = box; q = np.s_[y:y + h_, x:x + w]; C_[q], H_[q], R_[q], K_[q], flat[q] = c, h, r, 1, 1
g1 = np.linspace(-1, 1, 216); X, Y = np.meshgrid(g1, -g1); X = X * 13.5; Y = Y * 13.5; r = np.hypot(X, Y); a = np.arctan2(Y, X); f3 = lambda *q: noise(np.stack([np.ravel(i * np.ones_like(X)) for i in q], 1), 1, 2).reshape(X.shape)   # ミリ
ray = f3(np.cos(a) * 16, np.sin(a) * 16, r * .7); iris = dict(a=('#2a160c', '#6b4224'), b=('#1d100a', '#4c2e1b'), c=('#170c07', '#3f2414'), d=('#31424d', '#8ba0a8'))[who]
vn = S01(.030, .0, np.abs(f3(np.cos(a) * 5, np.sin(a) * 5, r * .35) - .5)) * S01(6.5, 11, r); ec = lin('#d9d0c8') * np.ones(X.shape + (3,)); ec = ec + (lin('#b9635a') - ec) * (vn * .35 + S01(8, 12.5, np.abs(X)) * .45)[..., None]
ic = lin(iris[0]) + (lin(iris[1]) - lin(iris[0])) * (S01(.3, .75, ray) * S01(5.9, 3.0, r) + .15)[..., None]; ic *= (1 - .75 * S01(4.7, 5.8, r))[..., None]; ic = ic * (1 - S01(2.5, 2.1, r))[..., None] + .002; ec = ec + (ic - ec) * S01(6.05, 5.65, r)[..., None]
ec *= (1 - .55 * S01(1.0, 6.5, Y) - .12 * S01(-3, -7, Y))[..., None]; paint(EYE, ec, .5, .10)
ga, gb = np.meshgrid(np.linspace(0, 2 * np.pi, 480), np.linspace(0, np.pi, 250)); X = ga; tw = ga + gb * 2.4; bs = .5 * f3(np.cos(tw) * 11, np.sin(tw) * 11, gb * 2) + .5 * f3(np.cos(tw) * 34, np.sin(tw) * 34, gb * 3); gro = np.abs(np.sin(tw * 1.5 + .5 * np.sin(gb * 3)))
bc_ = lin(HAIR[0]) + (lin(HAIR[1]) - lin(HAIR[0])) * S01(.36, .86, bs)[..., None]; paint(BUN, bc_ * (.35 + .65 * S01(.0, .45, gro))[..., None], .35 + .5 * (bs - .3), .42 + .2 * (1 - bs))
C_ = np.array(C_); Image.fromarray((np.clip(C_, 0, 1) ** (1 / 2.2) * 255).astype('u1')).save(out + '/skin.png')
np.savez_compressed(out + '/aux.npz', h=H_, r=R_, f=flat, m=fill(inner))
# 目
# 画像の継ぎ目では点を分ける
key = tv.ravel() * 100000 + tt.ravel(); uq, inv = np.unique(key, return_inverse=True); bi, ti = uq // 100000, uq % 100000; nb = normals(v2, T)
KI, HI = fill(kind), fill(hl); px = lambda a: np.clip((a * SZ).astype(int), 0, SZ - 1); isk = 1 - KI[px(1 - VT[ti][:, 1]), px(VT[ti][:, 0])]   # 点の色の赤に、肌かどうかを入れる
ish = HI[px(1 - VT[ti][:, 1]), px(VT[ti][:, 0])]   # 緑には髪かどうか
def refine(v, t, c, w, u, n, sel):     # 髪の面を4つに割り、丸みを付ける。頭の輪郭の角ばりを消す
    ed = lambda q: np.sort(np.concatenate([q[:, [0, 1]], q[:, [1, 2]], q[:, [2, 0]]]), 1); m = len(v); E, iv = np.unique(ed(t[sel]), axis=0, return_inverse=True); iv = iv.ravel(); rest = set(map(tuple, np.sort(v[ed(t[~sel])].round(6), 1).reshape(-1, 6).tolist())); edge = np.array([tuple(x) in rest for x in np.sort(v[E].round(6), 1).reshape(-1, 6).tolist()])
    a, b = E.T; mid = (v[a] + v[b]) / 2; pr = lambda i: mid - n[i] * ((mid - v[i]) * n[i]).sum(1, keepdims=True); mp = np.where(edge[:, None], mid, mid + .7 * ((pr(a) + pr(b)) / 2 - mid)); nn = n[a] + n[b]; nn /= np.linalg.norm(nn, axis=1, keepdims=True); k = sel.sum(); x, y, z = iv[:k] + m, iv[k:2 * k] + m, iv[2 * k:] + m; q = t[sel]
    nt = np.concatenate([np.stack(i, 1) for i in ((q[:, 0], x, z), (x, q[:, 1], y), (z, y, q[:, 2]), (x, y, z))]); av = lambda f: np.concatenate([f, (f[a] + f[b]) / 2]); return np.concatenate([v, mp]), np.concatenate([t[~sel], nt]), av(c), av(w), av(u), np.concatenate([n, nn])
bt0 = inv.reshape(-1, 3); parts = [refine(v2[bi], bt0, np.c_[isk, ish, isk, np.zeros(len(bi))], W0[bi], VT[ti], nb[bi], (hm[bi][bt0] > .25).all(1))]
in_ = lambda box, a, b: np.stack([(box[0] + .5 + a * (box[2] - 1)) / SZ, 1 - (box[1] + .5 + b * (box[3] - 1)) / SZ], -1)
for s in 'lr':
    ids = np.array(gverts(f'helper-{s}-eye')); re = {a: i for i, a in enumerate(ids)}; ev = v2[ids]; c = ev.mean(0); d = np.linalg.norm(ev[:, 1:] - c[1:], axis=1) * (ev[:, 0] > c[0]) + 9 * (ev[:, 0] <= c[0])
    w = np.zeros((len(ids), len(BONES))); w[:, 5] = 1; fr = ev[:, 0] > c[0]; uu = in_(EYE, *(np.clip(np.stack([ev[:, 2] - c[2], c[1] - ev[:, 1]]) / .027 + .5, 0, 1)))
    parts.append((ev, np.vectorize(re.get)(tris(f'helper-{s}-eye')), np.zeros((len(ids), 4)), w, uu, None))
exec(open(os.path.dirname(os.path.abspath(__file__)) + '/hair.py').read())
# 表情：まばたき、笑顔、残念な顔。動く点だけを、動く量で持つ
race = dict(a='asian', b='asian', c='african', d='caucasian')[who]; ex = lambda **k: sum(target(f'expression/units/{race}/' + n.replace('_', '-')) * a for n, a in k.items()); LR = lambda n, a: {n.replace('#', s): a for s in ('left', 'right')}
MO = [ex(**LR('eye_#_closure', 1 - dict(a=.16, b=.04, c=.10, d=0)[who])), ex(mouth_corner_puller=.75, **LR('eye_#_closure', .14), **LR('eyebrows_#_up', .12)), ex(mouth_depression=.45, mouth_compression=.25, **LR('eyebrows_#_inner_up', .65), **LR('eye_#_closure', .18))]
MO = np.stack([np.stack([m[:, 2], m[:, 1], -m[:, 0]], 1) * shape.scale * k_ for m in MO], 1)      # 点×3×xyz
off = 0; VV, TT, CC, WW, NN, UV = [], [], [], [], [], []
for pv, pt, pc, pw, pu, pn in parts: VV.append(pv); TT.append(pt + off); CC.append(pc); WW.append(pw); NN.append(normals(pv, pt) if pn is None else pn); UV.append(np.zeros((len(pv), 2)) if pu is None else pu); off += len(pv)
VV, TT, CC, WW, NN, UV = map(np.concatenate, (VV, TT, CC, WW, NN, UV))
# 使わない点を捨てる

DM = np.zeros((off, 3, 3)); DM[:len(bi)] = MO[bi]; r0 = off - sum(len(i) for i in RV); near_ = np.flatnonzero(np.linalg.norm(MO[:13380, 0], axis=1) > .0004); lt = cKDTree(v2[near_])
for o0, root in LASH:                   # まつげは、近くのまぶたと一緒に動く
    d_, i_ = lt.query(root, 3); w_ = 1 / (d_ + 2e-4); DM[r0 + o0:r0 + o0 + len(root)] = (MO[near_[i_]] * (w_ / w_.sum(1, keepdims=True))[..., None, None]).sum(1)
used = np.unique(TT); re = np.zeros(off, int); re[used] = range(len(used)); TT = re[TT]; VV, CC, WW, NN, UV = VV[used], CC[used], WW[used], NN[used], UV[used]
DM = DM[used]; mi = np.flatnonzero(np.abs(DM).max((1, 2)) > .00012); ms = float(np.abs(DM).max()); print('表情で動く点', len(mi), ms)
o = np.argsort(-WW, 1)[:, :4]; ww = np.take_along_axis(WW, o, 1); ww /= ww.sum(1, keepdims=True); wb = np.round(ww * 255).astype(int); wb[:, 0] += 255 - wb.sum(1)
lo, hi = VV.min(0), VV.max(0); size = float((hi - lo).max()); q = np.round((VV - lo) / size * 65535).astype('<u2')
pad = lambda b: b + b'\0' * (-len(b) % 4)
secs = [('position', q.tobytes()), ('normal', np.round(NN * 127).astype('i1').tobytes()), ('color', np.round(np.clip(CC, 0, 1) ** np.array([1 / 2.2] * 3 + [1]) * 255).astype('u1').tobytes()), ('uv', np.round(np.clip(UV, 0, 1) * 65535).astype('<u2').tobytes()), ('bone', o.astype('u1').tobytes()), ('weight', wb.astype('u1').tobytes()), ('index', TT.astype('<u2').tobytes()), ('faceAt', mi.astype('<u2').tobytes()), ('face', np.round(DM[mi] / ms * 127).astype('i1').tobytes())]
blob_, meta = b'', {}
for k, b in secs: meta[k] = [len(blob_), len(b)]; blob_ += pad(b)
open(data + f'/diver{tail}.bin', 'wb').write(blob_)
r = lambda x: [round(float(i), 4) for i in x]
json.dump({'n': len(VV), 'faceSize': ms, 'lo': r(lo), 'size': size, 'sections': meta, 'bones': BONES, 'pivots': [r(p) for p in P], 'tips': {'top': round(float(top), 4), 'finger': r(J['l-finger-3-4']), 'toe': r(J['l-foot-2']), 'eye': r((J['l-eye'] + J['r-eye']) / 2)}, 'crotch': round(float(crotch), 4)}, open(data + f'/diver{tail}.json', 'w'))
np.savez(out + '/mesh.npz', v=v2[bi], t=inv.reshape(-1, 3), uv=VT[ti], n=nb[bi]); print(len(VV), len(TT), len(blob_), {b: r(p) for b, p in zip(BONES, P)})

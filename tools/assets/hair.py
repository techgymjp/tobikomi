"""髪の束、おくれ毛、まつげ、おだんごを、細い帯の形で作る。diver.py の途中で読み込まれる（単独では動かない）"""
from scipy.spatial import cKDTree
hr = np.random.default_rng(11); HC, HN = v2, normals(v2, T); unit = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)
def scatter(sel, m):        # 面の上に点をまく。位置・向き・画像の位置・重み・髪の濃さ
    t = TU[sel]; q = t[:, :, 0]; A = np.linalg.norm(np.cross(v2[q[:, 1]] - v2[q[:, 0]], v2[q[:, 2]] - v2[q[:, 0]]), axis=1); i = hr.choice(len(q), m, p=A / A.sum()); b = hr.dirichlet([1, 1, 1], m); f = lambda a, k: np.einsum('ij,ij...->i...', b, a[t[i, :, k]])
    return f(v2, 0), unit(f(HN, 0)), f(VT, 1), f(W0, 0), f(hm, 0)
hw3 = W0[:, 5][tv].min(1); AP, AN, AU, AW, AH = scatter(hw3 > .2, 90000); hs = AH > .85; HP, HU, HW_ = AP[hs], AU[hs], AW[hs]; tA, tH = cKDTree(AP), cKDTree(HP)
RV, RT, RC, RW, RU, RN = [], [], [], [], [], []; RO = 0; LASH = []      # LASH：まばたきで動かす毛（始まりの番号、生え際の位置）
def ribbon(c, nr, half, tilt, col=None, uvp=None):    # c=(束,点,3)、half=(束,点)の半分の幅。丸い毛束に見えるよう、左右のふちの向きを外へ傾ける
    global RO
    m, k = c.shape[:2]; tg = np.gradient(c, axis=1); sd = unit(np.cross(nr, tg)); L, R_ = c - sd * half[..., None], c + sd * half[..., None]; vv = np.stack([L, R_], 2).reshape(-1, 3); n_ = np.stack([unit(nr - sd * tilt), unit(nr + sd * tilt)], 2).reshape(-1, 3)
    b = (np.arange(m)[:, None] * k + np.arange(k - 1)[None]).ravel() * 2; t = np.concatenate([np.stack([b, b + 1, b + 2], 1), np.stack([b + 1, b + 3, b + 2], 1)]); f = vv[t]; bad = (np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0]) * n_[t].sum(1)).sum(1) < 0; t[bad] = t[bad][:, ::-1]
    _, i = tH.query(c.reshape(-1, 3)); w = np.repeat(HW_[i], 2, 0)
    if col is None:
        _, j = tH.query(vv); u_ = HU[j].reshape(m, k, 2, 2); far = np.abs(u_ - u_[:, :1, :1]).max((1, 2, 3)) > .12; u_[far] = u_[far][:, :1, :1]; u_ = u_.reshape(-1, 2); cc = np.tile([0., 1, 0, 0], (len(vv), 1))
    else: u_ = np.zeros((len(vv), 2)); cc = np.tile(np.r_[col, 1], (len(vv), 1))
    for a, x in zip((RV, RT, RC, RW, RU, RN), (vv, t + RO, cc, w, u_, n_)): a.append(x)
    RO += len(vv)
def march(p, step, k, flow):   # 頭の表面に沿って進む
    P_, N_ = [], []
    for i in range(k):
        _, j = tA.query(p, 6); nn_ = unit(AN[j].mean(1)); q = AP[j].mean(1); p = p - nn_ * ((p - q) * nn_).sum(1, keepdims=True); P_.append(p); N_.append(nn_); d = flow(p, i); p = p + unit(d - nn_ * (d * nn_).sum(1, keepdims=True)) * step[:, None]
    return np.stack(P_, 1), np.stack(N_, 1)
head = v[:13380][hw[:13380] > .8]; top = head[:, 1].max(); back = head[:, 0].min(); dark = lin(HAIR[0]) * .6 + lin(HAIR[1]) * .4
pick = lambda sel, m: hr.choice(np.flatnonzero(sel), m)
if not MAN:
    i = np.r_[pick(AH > .6, 330), pick((AH > .30) & (AH < .6), 380)]; s0 = AP[i]; far = np.linalg.norm(s0 - knot, axis=1); ok = far > .04; s0, far = s0[ok], far[ok]; L = np.minimum(hr.uniform(.05, .10, len(s0)), far - .022); k = 6; t = np.linspace(0, 1, k); jit = hr.normal(0, .012, (len(s0), 3))
    c, nn_ = march(s0, L / (k - 1), k, lambda p, i: knot + jit * (1 - i / k) - p); hgt = hr.uniform(.0004, .0019, (len(s0), 1)) * np.sin(np.pi * np.clip(t * .9 + .05, 0, 1)) + .0001; ribbon(c + nn_ * hgt[..., None], nn_, hr.uniform(.0007, .0015, (len(s0), 1)) * (.35 + .65 * S01(.5, .95, AH[i][ok]))[:, None] * np.sin(np.pi * np.clip(t, .06, .97)) ** .6, .32)
    # 生え際とうなじのおくれ毛
    i = np.r_[pick((AH > .25) & (AH < .6), 50), pick((AH > .25) & (AH < .6) & (AP[:, 0] < ey[0] - .09), 50)]; s0 = AP[i]; k = 5; t = np.linspace(0, 1, k); L = hr.uniform(.012, .035, len(s0)); jit = hr.normal(0, .025, (len(s0), 3))
    c, nn_ = march(s0, L / (k - 1), k, lambda p, i: knot + jit * (1 + i * .5) - p); ribbon(c + nn_ * (hr.uniform(.0006, .0045, (len(s0), 1)) * t ** 1.5)[..., None], nn_, .00022 * (1.05 - t) * np.ones((len(s0), 1)), .3, dark)
else:
    sg = lambda p: np.sign(p[:, 2:3] + 1e-6); i = pick(AH > .42, 1500); s0 = AP[i]; k = 4; t = np.linspace(0, 1, k); fr = S01(ey[0] - .07, ey[0] - .02, s0[:, 0]); side = S01(.05, .068, np.abs(s0[:, 2])) * (1 - fr); L = hr.uniform(.014, .024, len(s0)) * (1 + .15 * fr - .45 * side - .3 * S01(ey[1] + .02, ey[1] - .03, s0[:, 1])); jit = hr.normal(0, .30, (len(s0), 3))
    flow = lambda p, i: unit(p - knot) + jit + np.array([0, -.25, 0]) + unit(np.cross(p - knot, [0, 1, 0])) * .35 * (1 - S01(.03, .10, np.linalg.norm(p - knot, axis=1)))[:, None]
    c, nn_ = march(s0, L / (k - 1), k, flow); lift = hr.uniform(.0008, .0042, (len(s0), 1)) * (1 - .55 * side[:, None]); ribbon(c + nn_ * (lift * t ** .8 + .0001)[..., None], nn_, hr.uniform(.0007, .0015, (len(s0), 1)) * (.55 + .45 * S01(.5, .9, AH[i]))[:, None] * np.interp(t, [0, .35, 1], [.5, 1, .05]), .28)
# まつげ：正面から見て目玉が見える範囲のふちを探し、そこから生やす
for s in 'lr':
    k0 = J[f'{s}-eye']; gz, gy = np.meshgrid(np.arange(-17, 17.01, .25) / 1000, np.arange(-10, 10.01, .25) / 1000); zb = np.full(gz.shape, -9.); who_ = np.zeros(gz.shape, int)
    for lab, tr in ((1, T), (2, tris(f'helper-{s}-eye'))):
        q = v2[tr] - k0; q = q[(np.abs(q[:, :, 2]).min(1) < .018) & (np.abs(q[:, :, 1]).min(1) < .012) & (q[:, :, 0].max(1) > 0)]
        for a, b, c in q:
            dt = (b[2] - a[2]) * (c[1] - a[1]) - (c[2] - a[2]) * (b[1] - a[1])
            if abs(dt) < 1e-12: continue
            w1 = ((gz - a[2]) * (c[1] - a[1]) - (c[2] - a[2]) * (gy - a[1])) / dt; w2 = ((b[2] - a[2]) * (gy - a[1]) - (gz - a[2]) * (b[1] - a[1])) / dt; x = a[0] + w1 * (b[0] - a[0]) + w2 * (c[0] - a[0]); m = (w1 >= 0) & (w2 >= 0) & (w1 + w2 <= 1) & (x > zb); zb[m] = x[m]; who_[m] = lab
    eye_ = who_ == 2; cols = np.flatnonzero(eye_.sum(0) > 2); zs_ = gz[0, cols]; out_ = np.sign(k0[2])
    for up in (1, 0):
        rows = np.array([np.flatnonzero(eye_[:, c]).max() if up else np.flatnonzero(eye_[:, c]).min() for c in cols]); ye, xe = gy[rows, 0], zb[rows, cols]; fit = lambda y_: np.poly1d(np.polyfit(zs_, y_, 4)); fy_, fx_ = fit(ye), fit(xe); m = (78 if up else 40) if not MAN else (54 if up else 24); z0 = np.linspace(zs_.min(), zs_.max(), m) + hr.normal(0, .00012, m); o_ = np.clip((z0 * out_ - zs_.min()) / np.ptp(zs_) if out_ > 0 else (zs_.max() - z0) / np.ptp(zs_), 0, 1)   # 目尻で1
        ln = (.0068 if up else .0033) * (.62 if MAN else 1) * (.55 + .45 * np.sin(np.pi * np.clip(o_ * .8 + .15, 0, 1))) * hr.uniform(.8, 1.15, m); fan = (o_ - .42) * .95 * out_ + hr.normal(0, .08, m); t = np.linspace(0, 1, 4)[None]; g = 1 if up else -1
        c = np.stack([fx_(z0)[:, None] + .0006 + ln[:, None] * (.95 * t - .30 * t ** 2), fy_(z0)[:, None] + g * (.0002 + ln[:, None] * ((-.10 if up else .2) * t + (.62 if up else .35) * t ** 2)), z0[:, None] + ln[:, None] * fan[:, None] * t], -1) + k0
        if up: LASH.append((RO, np.repeat(c[:, 0], c.shape[1] * 2, 0)))
        ribbon(c, np.tile(unit(np.array([.45, .9 * g, 0])), c.shape[:2] + (1,)), .00016 * (1.1 - t) * np.ones((m, 1)), .2, lin('#0d0807') if who != 'd' else lin('#2e2622'))
        if up: lid = c[:, 0]; LASH.append((RO, np.repeat(lid, 2, 0))); ribbon(np.stack([lid], 0) + [.0002, .0001, 0], np.tile([.9, .43, 0], (1, m, 1)), np.full((1, m), .00032), .1, lin('#140b09'))   # 生え際の線
if MAN: parts.append(tuple(np.concatenate(i) for i in (RV, RT, RC, RW, RU, RN)))
else:
    # おだんご：ねじった髪を巻いた形
    na, nb_ = 42, 22; a, b = np.meshgrid(np.linspace(0, 2 * np.pi, na), np.linspace(0, np.pi, nb_)); tw = a + b * 2.4; gro = np.abs(np.sin(tw * 1.5 + .5 * np.sin(b * 3))); rr = .034 * (.90 + .16 * gro ** .7 * np.sin(b) ** .5 + .03 * np.sin(a * 2 + 1)).reshape(-1, 1); sp = np.stack([np.cos(b), np.sin(b) * np.cos(a), np.sin(b) * np.sin(a)], -1).reshape(-1, 3)
    d = np.array([-.72, .69, 0]); q = np.array([-d[1], d[0], 0]); bc = np.array([back + .028, top - .035, 0]) + d * .012; bv = bc + rr * (sp[:, :1] * d * .74 + sp[:, 1:2] * q * 1.04 + sp[:, 2:] * [0, 0, 1]); bt = []
    for i in range(nb_ - 1):
        for k in range(na - 1): p0 = i * na + k; bt += [[p0, p0 + na, p0 + 1], [p0 + 1, p0 + na, p0 + na + 1]]
    bt = np.array(bt); f = bv[bt]; bt = bt[:, ::-1] if (np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0]) * (f.mean(1) - bc)).sum() < 0 else bt; bn = normals(bv, bt).reshape(nb_, na, 3); bn[:, 0] = bn[:, -1] = bn[:, 0] + bn[:, -1]; bn[0] = d; bn[-1] = -d; bn = unit(bn).reshape(-1, 3); w = np.zeros((len(bv), len(BONES))); w[:, 5] = 1
    parts.append((bv, bt, np.tile([0., 1, 0, 0], (len(bv), 1)), w, in_(BUN, a.ravel() / (2 * np.pi), b.ravel() / np.pi), bn))
    # おだんごのまわりの、はみ出した毛
    m = 46; t = np.linspace(0, 1, 5); a0, b0 = hr.uniform(0, 2 * np.pi, m), hr.uniform(.5, 2.5, m); dl = hr.uniform(.5, 1.3, m) * hr.choice([-1, 1], m); aa, bb = a0[:, None] + dl[:, None] * t * 1.0, b0[:, None] - dl[:, None] * t * .42; r_ = .0355 * (1 + hr.uniform(.02, .22, (m, 1)) * t ** 1.6)[..., None]; nr = np.cos(bb)[..., None] * d + (np.sin(bb) * np.cos(aa))[..., None] * q + (np.sin(bb) * np.sin(aa))[..., None] * np.array([0, 0, 1.]); ribbon(bc + r_ * nr * 1.0, nr, .00022 * (1.05 - t) * np.ones((m, 1)), .3, dark)
    parts.append(tuple(np.concatenate(i) for i in (RV, RT, RC, RW, RU, RN)))

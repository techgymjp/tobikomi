"""水面のさざ波（傾き）と、底に映る光の網目を、つなぎ目のない1枚にする。赤=横の傾き、緑=奥の傾き、青=光の網目"""
import sys, numpy as np
from PIL import Image
N = 256; r = np.random.default_rng(5); k = np.fft.fftfreq(N, 1 / N); kx, ky = np.meshgrid(k, k); m = np.hypot(kx, ky)
def field(lo, hi, p):
    a = np.where((m >= lo) & (m <= hi), np.maximum(m, 1) ** -p, 0) * np.exp(2j * np.pi * r.random((N, N))); h = np.fft.ifft2(a).real; return h / h.std()
h = field(2, 26, 1.7); H = np.fft.fft2(h); gx, gy = np.fft.ifft2(1j * kx * H).real, np.fft.ifft2(1j * ky * H).real; s = 3.2 * np.hypot(gx, gy).std(); gx /= s; gy /= s
c = field(3, 12, 1.4); C = np.fft.fft2(c); cx, cy = np.fft.ifft2(1j * kx * C).real, np.fft.ifft2(1j * ky * C).real
M = 6; g = (np.arange(N * M) + .5) / M; X, Y = np.meshgrid(g, g); ix, iy = X.astype(int), Y.astype(int); d = 1.15
px = (X + d * cx[iy, ix]) % N; py = (Y + d * cy[iy, ix]) % N; ca = np.histogram2d(py.ravel(), px.ravel(), bins=N, range=[[0, N], [0, N]])[0] / M ** 2
f = np.fft.fft2(ca) * np.exp(-(m / 62) ** 2); ca = np.fft.ifft2(f).real; ca = np.clip((ca - .45) / 3.4, 0, 1) ** .8
im = np.stack([np.clip(gx * .5 + .5, 0, 1), np.clip(gy * .5 + .5, 0, 1), ca], -1); Image.fromarray((im * 255).astype('u1')).save(sys.argv[1], quality=90, subsampling=0)

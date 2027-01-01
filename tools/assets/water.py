"""水面のさざ波（傾き）と、底に映る光の網目を、つなぎ目のない1枚にする。赤=横の傾き、緑=奥の傾き、青=光の網目"""
import sys, numpy as np
from PIL import Image
N = 512; r = np.random.default_rng(5); k = np.fft.fftfreq(N, 1 / N); kx, ky = np.meshgrid(k, k); m = np.hypot(kx, ky)
def field(lo, hi, p):
    a = np.where((m >= lo) & (m <= hi), np.maximum(m, 1) ** -p, 0) * np.exp(2j * np.pi * r.random((N, N))); h = np.fft.ifft2(a).real; return h / h.std()
h = field(2, 40, 2.0); H = np.fft.fft2(h); gx, gy = np.fft.ifft2(1j * kx * H).real, np.fft.ifft2(1j * ky * H).real; s = 3.2 * np.hypot(gx, gy).std(); gx /= s; gy /= s
# 光の網目：波で曲がった光の線を、底で数える。大きな波と細かな波を重ねる
c = field(4, 9, .6) + .42 * field(10, 24, .8) + .12 * field(25, 48, .6); C = np.fft.fft2(c); cx, cy = np.fft.ifft2(1j * kx * C).real, np.fft.ifft2(1j * ky * C).real
M = 7; d = .95; g = (np.arange(N * M) + .5) / M; from scipy.ndimage import map_coordinates as mc
ca = np.zeros((N, N))
for part in np.array_split(g, 14):
    Y, X = np.meshgrid(part, g, indexing='ij'); q = [Y, X]; px = (X + d * mc(cx, q, order=1, mode='wrap') * .62) % N; py = (Y + d * mc(cy, q, order=1, mode='wrap') * .62) % N; ca += np.histogram2d(py.ravel(), px.ravel(), bins=N, range=[[0, N], [0, N]])[0]
ca /= M ** 2; f = np.fft.fft2(ca) * np.exp(-(m / 150) ** 2); ca = np.fft.ifft2(f).real; print('網目', ca.mean(), np.percentile(ca, [5, 50, 95, 99])); ca = np.clip(ca / 6, 0, 1) ** .6
im = np.stack([np.clip(gx * .5 + .5, 0, 1), np.clip(gy * .5 + .5, 0, 1), ca], -1); Image.fromarray((im * 255).astype('u1')).save(sys.argv[1], quality=90, subsampling=0)

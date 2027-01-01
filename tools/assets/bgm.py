"""BGMを作る。自作の曲なので、権利の表記は要らない。使い方：python bgm.py data/bgm.mp3
ニ短調・96拍・16小節のくり返し。低い鼓動、暗い和音、水滴のような音の粒で、飛び込む前の静かな緊張を出す"""
import sys, subprocess, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
SR = 44100; BEAT = 60 / 96; N = int(round(64 * BEAT * SR)); rng = np.random.default_rng(5)
mix = np.zeros((2, N)); wet = np.zeros((2, N)); hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def put(s, t, pan=0, g=1, w=.3):                     # 終わりからはみ出した音は、頭へ回す。だから継ぎ目がない
    i = (int(round(t * BEAT * SR)) + np.arange(len(s))) % N; L, R = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    for c, k in enumerate((L, R)): np.add.at(mix[c], i, s * g * k); np.add.at(wet[c], i, s * g * k * w)
def env(n, a, r): t = np.arange(n) / SR; return np.minimum(1, t / a) * np.minimum(1, (n / SR - t) / r)
def pad(m, beats, cut):
    n = int((beats * BEAT + 1.6) * SR); t = np.arange(n) / SR; out = []
    for side in (0, 1):
        s = sum(2 * ((hz(m) * (1 + d) * t + rng.random()) % 1) - 1 for d in rng.uniform(-.004, .004, 3)) / 3
        out.append(sosfilt(butter(2, cut, fs=SR, output='sos'), s) * np.sin(np.pi / 2 * np.clip(env(n, 1.3, 1.6), 0, 1)) ** 2)
    return out
def drop(m, dec=.9):                                  # 水滴：ガラスのような短い音
    t = np.arange(int(2.2 * SR)) / SR; f = hz(m); return (np.sin(2 * np.pi * f * t) + .35 * np.sin(2 * np.pi * f * 2.01 * t) * np.exp(-t * 5) + .16 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 22)) * np.exp(-t / dec * 2.6) * np.minimum(1, t / .003)
def beat(g):                                          # 鼓動
    t = np.arange(int(.45 * SR)) / SR; return g * np.sin(2 * np.pi * (46 * t + 42 * (1 - np.exp(-t * 32)) / 32)) * np.exp(-t * 9) * np.minimum(1, t / .004)
#        低音  和音                      粒
SONG = [(38, (50, 57, 64, 65), (74, 77, 81, 76)), (34, (53, 58, 62, 69), (74, 77, 81, 77)), (43, (55, 58, 62, 69), (74, 79, 82, 81)), (45, (52, 57, 62, 64), (76, 81, 79, 74)),
        (38, (53, 57, 64, 69), (77, 81, 86, 84)), (41, (53, 60, 64, 67), (76, 79, 84, 81)), (34, (53, 58, 65, 69), (77, 82, 86, 81)), (45, (52, 57, 61, 64), (76, 81, 85, 81))]
for i, (b, ch, ar) in enumerate(SONG):
    t0 = i * 8; late = i >= 4
    for m in ch:
        l, r = pad(m, 8, 900 if late else 620)
        put(l, t0, -.7, .085, .5); put(r, t0, .7, .085, .5)
    n = int((8 * BEAT + .3) * SR); t = np.arange(n) / SR; put((np.sin(2 * np.pi * hz(b) * t) + .25 * np.sin(4 * np.pi * hz(b) * t)) * env(n, .12, .35), t0, 0, .17, 0)
    for bar in (0, 4):
        put(beat(1), t0 + bar, 0, .42, .05); put(beat(1), t0 + bar + .5, 0, .24, .05)
        if late: put(beat(1), t0 + bar + 2.5, 0, .16, .05)
    for k in range(16):
        if not late and k % 4 == 3: continue
        if k % 8 in (1, 6) and i % 2 == 0: continue
        put(drop(ar[k % 4], .5 if k % 4 else .9), t0 + k * .5, .55 * np.sin(k * 1.9), (.075 if k % 4 else .11) * (1 if late else .75), .9)
for t0, m, d in [(32, 69, 3), (35, 67, 1), (36, 65, 4), (40, 64, 3), (43, 67, 1), (44, 72, 4), (48, 70, 3), (51, 69, 1), (52, 65, 4), (56, 64, 4), (60, 61, 4)]:   # 後半の、細い旋律
    n = int((d * BEAT + .7) * SR); t = np.arange(n) / SR; v = .0035 * np.sin(2 * np.pi * 4.6 * t) * np.clip(t - .4, 0, 1); ph = 2 * np.pi * np.cumsum(hz(m) * (1 + v)) / SR
    put((np.sin(ph) + .28 * np.sin(2 * ph) + .1 * np.sin(3 * ph)) * env(n, .22, .7), t0, -.12, .095, .8)
# 広い屋内プールの響き
t = np.arange(int(3.2 * SR)) / SR; out = mix.copy()
for c in (0, 1):
    ir = sosfilt(butter(2, [180, 4200], 'band', fs=SR, output='sos'), rng.standard_normal(len(t))) * np.exp(-t * 2.1) * np.minimum(1, t / .02); ir /= np.sqrt((ir ** 2).sum())
    x = fftconvolve(wet[c], ir); y = np.zeros(N); np.add.at(y, np.arange(len(x)) % N, x); out[c] += y * .55
out = np.tanh(out / np.abs(out).max() * 1.15); out *= .8 / np.abs(out).max()
print('長さ', N / SR, '音量rms', np.sqrt((out ** 2).mean()).round(3), '継ぎ目の段差', np.abs(out[:, 0] - out[:, -1]).max().round(4), '1秒ごとの音量', [round(float(np.sqrt((out[:, k * SR * 5:(k + 1) * SR * 5] ** 2).mean())), 3) for k in range(8)])
p = int(.25 * SR); w = np.concatenate([out[:, -p:], out, out[:, :p]], 1)                     # 前後に余白を足し、その内側をくり返す
subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-b:a', '64k', sys.argv[1]], input=w.T.astype('<f4').tobytes(), check=True)

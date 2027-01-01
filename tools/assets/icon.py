"""アイコンと起動画面を作る。python3 tools/assets/icon.py （リポジトリの直下で）
assets/icon-diver.png は、ゲームの選手cの入水を切り抜いた絵。"""
from PIL import Image, ImageDraw
import numpy as np, glob, os
RES = 'android/app/src/main/res/'

def icon(S, z=1):
    """S：一辺。z：絵の縮め方（アダプティブアイコンはまわりが切られるので小さめに置く）"""
    N = S * 2 if S < 2000 else S; q = lambda v: (.5 + (v - .5) * z) * N; L = .69
    y = np.mgrid[0:N, 0:N][0] / N; h = q(L) / N
    g = lambda a, b, t: np.array(a) * (1 - t[..., None]) + np.array(b) * t[..., None]
    im = Image.fromarray(np.where((y < h)[..., None], g((18, 138, 206), (158, 226, 248), np.clip(y / h, 0, 1)), g((14, 104, 172), (6, 46, 98), np.clip((y - h) / (1 - h), 0, 1))).astype('uint8')).convert('RGBA')
    c = (q(.60), q(L + .02))
    def ring(r, w, al, half=False):
        l = Image.new('RGBA', (N, N)); r *= N * z; w = int(w * N * z); b = [c[0] - r, c[1] - r * .27, c[0] + r, c[1] + r * .27]; d = ImageDraw.Draw(l)
        d.arc(b, 0, 180, fill=(255, 255, 255, al), width=w) if half else d.ellipse(b, outline=(255, 255, 255, al), width=w); im.alpha_composite(l)
    ring(.35, .018, 130); ring(.22, .026, 255)
    b = Image.open('assets/icon-diver.png'); H = int(N * 1.12 * z); b = b.resize((int(b.width * H / b.height), H), Image.LANCZOS).rotate(24, expand=True, resample=Image.BICUBIC)
    ys, xs = np.where(np.asarray(b)[..., 3] > 128); l = Image.new('RGBA', (N, N)); l.paste(b, (int(c[0] - xs[ys > ys.max() - 8].mean()), int(c[1] - ys.max())), b); im.alpha_composite(l)
    ring(.22, .026, 255, True)
    return im.resize((S, S), Image.LANCZOS).convert('RGB')

def mask(im, r):
    m = Image.new('L', (im.width * 4,) * 2); ImageDraw.Draw(m).rounded_rectangle([0, 0, m.width - 1, m.height - 1], int(m.width * r), fill=255); o = im.convert('RGBA'); o.putalpha(m.resize(im.size, Image.LANCZOS)); return o

def splash(w, h):
    s = Image.new('RGB', (w, h), '#0a1420'); k = int(min(w, h) * .3); i = mask(BIG.resize((k, k), Image.LANCZOS), .22); s.paste(i, ((w - k) // 2, (h - k) // 2), i); return s

if __name__ == '__main__':
    BIG, WIDE = icon(1024), icon(1024, .72)
    BIG.save('assets/icon-only.png'); WIDE.save('assets/icon-background.png'); Image.new('RGBA', (1024, 1024)).save('assets/icon-foreground.png')
    BIG.resize((512, 512), Image.LANCZOS).save('docs/store/play/icon-512.png')
    for f in glob.glob(RES + 'mipmap-*/*.png'):
        n = Image.open(f).width; r = (n, n)
        if 'foreground' in f: Image.new('RGBA', r).save(f)
        elif 'background' in f: WIDE.resize(r, Image.LANCZOS).save(f)
        else: mask(BIG.resize(r, Image.LANCZOS), .5 if 'round' in f else .18).save(f)
    for f in glob.glob(RES + 'drawable*/splash.png'): splash(*Image.open(f).size).save(f, optimize=True)

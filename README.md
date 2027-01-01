# 高飛び込み（試作・段階1）

10メートルの台から前へ1回転半。まっすぐ入り、手もそろうと、しぶきが消える縦画面の3Dゲーム。

遊ぶ：https://techgymjp.github.io/tobikomi/ （ほかの言語は `/en/` `/de/` など。全20言語）

- 数字はすべて `js/config.js`。時間の流れは `timeScale`。URLに `?speed=0.33` を付けると、ゆっくりで試せる
- `js/sim.js` 落ちる・回る・しぶきの計算／`js/scene.js` 見た目／`js/audio.js` 音（すべて計算で作る）／`js/main.js` 操作と画面
- 文章は `js/i18n.js`。変えたら `npm run build` で言語ごとのページを書き出す（各 `index.html` は直接直さない）
- 共有画像は `tools/og.mjs`、計算の確認は `npm test`
- 描画に three.js 0.180.0（MIT、`vendor/`）
- 公開は GitHub Pages、`main` ブランチの直下

## 見た目の素材

- 選手：MakeHuman / MPFB2 の人体（CC0。PyPIの `anny` 0.6.2 に入っているもの）から `tools/assets/diver.py` で作る → `data/diver.*`。肌・水着・髪の画像（`data/skin.jpg`）と、凹凸・つや・くぼみ（`data/body.jpg`）は、続けて `diver_ao.py` で作る
- 会場：`tools/assets/hall.py` がBlender（`bpy` 4.5）で室内プールを組み、光を計算して画像に焼き込む → `data/plate.jpg`（観客席側）`deck.jpg`（床）`big.jpg` `rest.jpg`（飛び込み台）`env.png`（映り込み）`env.jpg`（映り込み）
- BGM：`tools/assets/bgm.py` で作る自作の曲 → `data/bgm.mp3`
- 水面の波と光の網目：`tools/assets/water.py` → `data/water.jpg`
- 毎回計算しているのは、選手（骨と影）、水面と水中、しぶきだけ

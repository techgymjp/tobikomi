# 高飛び込み

10メートルの台から飛び、まっすぐ入り、手もそろうと、しぶきが消える縦画面の3Dゲーム。技7つ、審判7人、本人の目線、選手4人。

遊ぶ：https://techgymjp.github.io/tobikomi/ （ほかの言語は `/en/` `/de/` など。全20言語）

- 数字はすべて `js/config.js`。時間の流れは `timeScale`。URLに `?speed=0.33` を付けると、ゆっくりで試せる
- `js/sim.js` 落ちる・回る・しぶきの計算／`js/scene.js` 見た目／`js/audio.js` 音（すべて計算で作る）／`js/main.js` 操作と画面
- 技は `js/config.js` の `DIVES`。難しさの数字と採点（7人の上下2人ずつを除く。二人同時は11人）は、World Aquatics 競技規則 2026年2月18日版の第4部と付則の表に合わせた。点の付け方（`js/sim.js` の `form`）は、規則の考え方に沿ってこのゲーム用に決めた式
- 二人同時は、1本目の指の動きを `Dive.log` に残し、2本目の時に `echo()` でそのまま繰り返す
- 本人の目線の絵（`data/pano.jpg`）と、a以外の選手のデータは、選ばれた時に初めて読み込む
- 文章は `js/i18n.js`（技・審判・設定は `js/words.js`）。変えたら `npm run build` で言語ごとのページを書き出す（各 `index.html` は直接直さない）
- 共有画像は `tools/og.mjs`、計算の確認は `npm test`
- 描画に three.js 0.180.0（MIT、`vendor/`）
- 公開は GitHub Pages、`main` ブランチの直下

## 見た目の素材

- 選手：MakeHuman / MPFB2 の人体（CC0。PyPIの `anny` 0.6.2 に入っているもの）から `tools/assets/diver.py` で作る → `data/diver.*`。肌・水着・髪の画像（`data/skin.jpg`）と、凹凸・つや・くぼみ（`data/body.jpg`）は、続けて `diver_ao.py` で作る。髪の束・おくれ毛・まつげ・おだんごは `hair.py`（`diver.py` が読み込む）。最後に a〜d を付けると、4人それぞれになる。設定に出す顔は `tools/faces.mjs`
- 顔に寄るカメラ：構える前の `introTime` 秒と、結果の前の `outroTime` 秒（`js/config.js`）。ページを開いて最初の1本だけ見せ、触れれば飛ばせる。まばたき・笑顔・残念な顔は `diver.py` が `data/diver.*` に入れる（動く点と動く量だけ）
- 会場：`tools/assets/hall.py` がBlender（`bpy` 4.5）で室内プールを組み、光を計算して画像に焼き込む → `data/plate.jpg`（観客席側）`deck.jpg`（床）`big.jpg` `rest.jpg`（飛び込み台）`env.png`（映り込み）`env.jpg`（映り込み）
- 本人の目線の会場：`hall.py` の `pano` → `data/pano.jpg`（全方向を1枚にした絵。両端の壁の下にできる黒いすき間は、壁の色で塗ってからJPEGにする）
- BGM：`tools/assets/bgm.py` で作る自作の曲 → `data/bgm.mp3`
- 水面の波と光の網目：`tools/assets/water.py` → `data/water.jpg`
- 毎回計算しているのは、選手（骨と影）、水面と水中、しぶきだけ

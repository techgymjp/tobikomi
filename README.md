# 高飛び込み（試作・段階1）

10メートルの台から前へ1回転半。まっすぐ入り、手もそろうと、しぶきが消える縦画面の3Dゲーム。

遊ぶ：https://techgymjp.github.io/tobikomi/ （ほかの言語は `/en/` `/de/` など。全20言語）

- 数字はすべて `js/config.js`。時間の流れは `timeScale`。URLに `?speed=0.5` や `?speed=1` を付けても試せる
- `js/sim.js` 落ちる・回る・しぶきの計算／`js/scene.js` 見た目／`js/audio.js` 音（すべて計算で作る）／`js/main.js` 操作と画面
- 文章は `js/i18n.js`。変えたら `npm run build` で言語ごとのページを書き出す（各 `index.html` は直接直さない）
- 共有画像は `tools/og.mjs`、計算の確認は `npm test`
- 描画に three.js 0.180.0（MIT、`vendor/`）
- 公開は GitHub Pages、`main` ブランチの直下

# 高飛び込み

10メートルの台から飛び、まっすぐ入り、手もそろうと、しぶきが消える縦画面の3Dゲーム。技7つ、審判7人、本人の目線、選手4人。

遊ぶ：https://techgymjp.github.io/tobikomi/ （ほかの言語は `/en/` `/de/` など。全20言語）

- 数字はすべて `js/config.js`。時間の流れは `timeScale`。URLに `?speed=0.33` を付けると、ゆっくりで試せる
- `js/sim.js` 落ちる・回る・しぶきの計算／`js/scene.js` 見た目／`js/audio.js` 音（すべて計算で作る）／`js/main.js` 操作と画面
- 技は `js/config.js` の `DIVES`。難しさの数字と採点（7人の上下2人ずつを除く。二人同時は11人）は、World Aquatics 競技規則 2026年2月18日版の第4部と付則の表に合わせた。点の付け方（`js/sim.js` の `form`）は、規則の考え方に沿ってこのゲーム用に決めた式
- 実際の速さで3回続けてしぶきが消えないと、結果に「ゆっくりで練習する」を出す（`js/main.js` の `pace`）。ゆっくりで消えたら、実際の速さに戻すボタンを出す
- 二人同時は、1本目の指の動きを `Dive.log` に残し、2本目の時に `echo()` でそのまま繰り返す
- 本人の目線の絵（`data/pano.jpg`）と、a以外の選手のデータは、選ばれた時に初めて読み込む
- 文章は `js/i18n.js`（技・審判・設定は `js/words.js`）。変えたら `npm run build` で言語ごとのページを書き出す（各 `index.html` は直接直さない）
- 共有画像は `tools/og.mjs`、計算の確認は `npm test`
- 描画に three.js 0.180.0（MIT、`vendor/`）
- 公開は GitHub Pages、`main` ブランチの直下

## Android アプリ

Capacitor 8 でゲームのファイルを同梱し、アプリにしている（通信がなくても遊べる）。

- 動作確認用：https://github.com/techgymjp/tobikomi/releases/tag/android-latest （QRコード：`docs/apk-qr.png`）。APK直接：https://github.com/techgymjp/tobikomi/releases/latest/download/tobikomi.apk
- パッケージ名：`jp.techgym.tobikomi`。縦画面固定、全画面、遊んでいる間は画面を消さない
- アプリだけの部品は `js/app.js`（広告 `js/ads.js`、戻るボタン、共有メニュー、設定の下の項目）と `css/app.css`。Web版では読み込まない
- 戻るボタン：飛んでいる時と遊び方と技の一覧では題名へ、題名と結果では終わる。1本が約2秒なので、一時停止の画面はない。空中で別のアプリに切り替えたら、構えからやり直す
- 広告：バナーは題名・遊び方・結果の下だけ。全画面は、飛び始める時・題名に戻る時・もう一度の時に毎回。リワードは、しぶきが消えなかった1本を、踏み切った瞬間からやり直す時だけ（1本に1回。結果と共有の文に「やり直し1回」と出る）
- `npm run build:app` が `www/` を作る。共有用の見出しと、確認用の入口（`@web-only` の行）は、アプリには入れない
- `.github/workflows/android.yml` が、`main` に送るたびにAPKを作ってリリースに載せる（テスト広告）。Google Play用のAABは、署名鍵のSecrets 4つと、本番のAdMobのアプリIDがそろってから作られる
- 本番の広告ID：アプリIDは `android/app/src/main/res/values/strings.xml` の `admob_app_id`、広告ユニットは `js/ads.js` の `UNITS.android.production`
- アイコンと起動画面は `python3 tools/assets/icon.py`。ストアの掲載文と画像は `docs/store/`

## ライセンス

著作権はテックジム株式会社に帰属します。許可のない複製・改変・再配布・公開・販売はできません。受講生が学習のために使うことはできます。くわしくは `LICENSE`。

## 見た目の素材

- 選手：MakeHuman / MPFB2 の人体（CC0。PyPIの `anny` 0.6.2 に入っているもの）から `tools/assets/diver.py` で作る → `data/diver.*`。肌・水着・髪の画像（`data/skin.jpg`）と、凹凸・つや・くぼみ（`data/body.jpg`）は、続けて `diver_ao.py` で作る。髪の束・おくれ毛・まつげ・おだんごは `hair.py`（`diver.py` が読み込む）。最後に a〜d を付けると、4人それぞれになる。設定に出す顔は `tools/faces.mjs`
- 顔に寄るカメラ：構える前の `introTime` 秒と、結果の前の `outroTime` 秒（`js/config.js`）。ページを開いて最初の1本だけ見せ、触れれば飛ばせる。まばたき・笑顔・残念な顔は `diver.py` が `data/diver.*` に入れる（動く点と動く量だけ）
- 会場：`tools/assets/hall.py` がBlender（`bpy` 4.5）で室内プールを組み、光を計算して画像に焼き込む → `data/plate.jpg`（観客席側）`deck.jpg`（床）`big.jpg` `rest.jpg`（飛び込み台）`env.png`（映り込み）`env.jpg`（映り込み）
- 本人の目線の会場：`hall.py` の `pano` → `data/pano.jpg`（全方向を1枚にした絵。両端の壁の下にできる黒いすき間は、壁の色で塗ってからJPEGにする）
- BGM：`tools/assets/bgm.py` で作る自作の曲 → `data/bgm.mp3`
- 水面の波と光の網目：`tools/assets/water.py` → `data/water.jpg`
- 毎回計算しているのは、選手（骨と影）、水面と水中、しぶきだけ

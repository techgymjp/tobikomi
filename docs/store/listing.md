# Google Play ストア掲載情報

20言語ぶんを、`techgymjp/play-publisher` の「Upload store listing」「Release to Google Play」で登録・申請します。手で貼り付ける必要はありません。

- パッケージ名：`jp.techgym.tobikomi`
- カテゴリ：ゲーム ＞ スポーツ
- プライバシーポリシー：日本語 https://techgym.jp/privacy-policy/ ・英語 https://techgym.jp/privacy-policy-en/

| 中身 | 場所 | 直し方 |
| --- | --- | --- |
| 掲載文 | `listings/<言語>.txt`（1行目＝アプリ名、2行目＝簡単な説明、3行目から＝詳しい説明） | 直したら `python3 docs/store/listings/check.py`（字数を確かめ、`listings.json` を作る） |
| 画面写真（各言語7枚） | `play/<言語>/screenshots/` | 1つ上のフォルダを 8123 番で配信し、`node tools/shots.mjs 1 2 3 4 5 6 7` |
| フィーチャーグラフィック、アイコン | `play/<言語>/feature-graphic.png`、`play/icon-512.png` | `python3 tools/listing.py`（`og/` の絵から作る） |
| リリースノート | `release-notes.json` | `tools/listing.py` の中の文を直す |

詳しい説明は、各言語 3300〜4000字。順位、価格、大会名、絵文字は入れません。

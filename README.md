# 字霊（もじだま）Web版

漢字を集めて字霊を育て、熟語を研究して戦う和風ファンタジーRPGの公開用静的サイト。

## 起動方法（ローカル）
このフォルダで静的サーバーを起動する（`file://` では研究データ取得とService Workerが動かない）。

```sh
cd mojidama-web
python3 -m http.server 8000
# ブラウザで http://localhost:8000/ を開く
```

## GitHub Pages 公開
このフォルダの中身をリポジトリのルート（または `docs/`）に置き、
Settings → Pages → Branch を選ぶだけで公開できる。ビルド不要。
PWA対応（manifest + sw.js ルート配置）で、ホーム画面追加とオフライン起動に対応。

## 構成
- `index.html` / `style.css` / `app.js` … 本体
- `manifest.webmanifest` / `sw.js` … PWA
- `assets/` … 画像・音声（WebP / MP3）
- `data/` … 字霊90体・敵36体・研究データ（漢字2,136字／熟語94,697語、gzip圧縮TSV）

セーブデータはブラウザの localStorage に保存される。

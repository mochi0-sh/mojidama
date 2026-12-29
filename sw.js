/* 字霊（もじだま）Service Worker
   - ページ本体（navigation）は network-first: 更新がすぐ反映され、
     オフライン時はキャッシュから起動する。
   - assets/ は stale-while-revalidate: まずキャッシュで即表示し、
     裏で新しい版に差し替える。
   注意: Service Worker がページを制御できるのは、スクリプトの
   置き場所と同じ階層以下だけ（scope 制限）。このファイルは
   assets/pwa/ にあるため、現在の配布形式では登録が拒否される場合が
   ある。その場合はページ側のキャッシュ保存と更新チェックだけが働く。
   独自ホスティングへ移すときは、このファイルを index.html と同じ
   階層（ルート）に置き、登録パスを "sw.js" に変えるだけでよい。 */
"use strict";

var VERSION = "2026.12.29-19";
var CACHE = "mojidama-" + VERSION;
/* 素材キャッシュは版数をまたいで残す（2026-12-29）。
   版数更新のたびに全消しすると、初見の章の敵画像などが再取得待ちで
   空白に見える。assets は stale-while-revalidate で裏で差し替わる */
var ASSET_CACHE = "mojidama-assets-v1";

/* scope ルート基準のコアファイル（起動に必要な最小限） */
var CORE = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "icon-192.png",
  "icon-512.png",
  "icon-maskable-512.png",
  "apple-touch-icon.png",
  "assets/inline/25bbeac07f.webp",
  "assets/inline/4c72b9ab2c.webp",
  "assets/inline/b224e5b3db.webp",
  "assets/inline/51be2aefab.webp"
];

function scopeUrl(path) {
  return new URL(path, self.registration.scope).href;
}

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return Promise.all(
        CORE.map(function (path) {
          return cache.add(scopeUrl(path)).catch(function () {});
        })
      );
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k !== CACHE && k !== ASSET_CACHE; })
            .map(function (k) { return caches.delete(k); })
      );
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;
  if (req.headers.get("range")) return; /* 音声の部分取得は素通し */

  if (req.mode === "navigate") {
    /* network-first: 更新を即反映。失敗したらキャッシュで起動 */
    event.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (cache) {
          cache.put(scopeUrl("index.html"), copy);
        });
        return res;
      }).catch(function () {
        return caches.match(scopeUrl("index.html"), { ignoreSearch: true });
      })
    );
    return;
  }

  /* assets 等: stale-while-revalidate（素材キャッシュに残す） */
  event.respondWith(
    caches.open(ASSET_CACHE).then(function (cache) {
      return cache.match(req, { ignoreSearch: true }).then(function (hit) {
        var network = fetch(req).then(function (res) {
          if (res && res.status === 200) cache.put(req, res.clone());
          return res;
        }).catch(function () { return hit; });
        return hit || network;
      });
    })
  );
});

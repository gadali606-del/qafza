/* قفزة — service worker: offline-first app shell (bump VERSION on every deploy) */
var VERSION = 'qafza-v1.2.0';
var BASE = self.location.href.replace(/sw\.js.*$/, '');
var ASSETS = [
  '',
  'index.html',
  'manifest.webmanifest',
  'css/style.css',
  'assets/favicon.svg',
  'assets/icon-512.png',
  'assets/qr.png',
  'js/config.js',
  'js/rng.js',
  'js/storage.js',
  'js/logic.js',
  'js/missions.js',
  'js/shop.js',
  'js/leaderboard.js',
  'js/online-config.js',
  'js/online.js',
  'js/state.js',
  'js/art.js',
  'js/audio.js',
  'js/ads.js',
  'js/share.js',
  'js/game.js',
  'js/app.js'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(VERSION).then(function (cache) {
      return cache.addAll(ASSETS.map(function (p) { return BASE + p; }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (k.indexOf('qafza-') === 0 && k !== VERSION) return caches.delete(k);
        return null;
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('message', function (event) {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    // network-first for the shell so updates arrive, cache fallback for offline
    event.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(VERSION).then(function (c) { c.put(BASE + 'index.html', copy); });
        }
        return res;
      }).catch(function () {
        return caches.match(BASE + 'index.html').then(function (r) {
          return r || caches.match(BASE) || Response.error();
        });
      })
    );
    return;
  }

  // stale-while-revalidate for static assets
  event.respondWith(
    caches.match(req).then(function (cached) {
      var fetched = fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(VERSION).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () { return cached || Response.error(); });
      return cached || fetched;
    })
  );
});


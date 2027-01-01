/* قفزة — shared online leaderboard network layer.
 *
 * Works with any JSON bin that supports GET/PUT with open CORS (jsonstorage.com by default,
 * or a tiny Cloudflare Worker with the same contract — see docs/LEADERBOARD.md).
 * Settings live in js/online-config.js (window.QOnlineConfig = { provider, url, key }).
 * No accounts, only a nickname + score. Falls back to the local board whenever offline.
 */
(function (root) {
  'use strict';
  var C = root.QConfig || (typeof require === 'function' ? require('./config.js') : null);
  var O = (C && C.ONLINE) || {
    TOP_KEEP: 50, TOP_SHOW: 20, MAX_SCORE: 100000, MAX_SECONDS: 36000,
    SCORE_PER_SEC_CAP: 90, MIN_INTERVAL_MS: 15000, MAX_PER_10MIN: 6, TIMEOUT_MS: 6000
  };
  var CACHE_KEY = 'qafza_online_cache_v1';
  var RATE_KEY = 'qafza_online_rate_v1';
  var MODES = ['endless', 'world', 'timed'];

  function config() {
    var c = root.QOnlineConfig || {};
    return {
      provider: c.provider || 'jsonstorage',
      url: typeof c.url === 'string' ? c.url.trim() : '',
      key: typeof c.key === 'string' ? c.key.trim() : ''
    };
  }
  function isConfigured() {
    var c = config();
    return /^https:\/\/[^\s]+$/i.test(c.url);
  }
  function isEnabled() {
    var c = root.QOnlineConfig || {};
    return isConfigured() && c.enabled !== false;
  }

  function memStore() {
    var m = {};
    return {
      getItem: function (k) { return k in m ? m[k] : null; },
      setItem: function (k, v) { m[k] = String(v); },
      removeItem: function (k) { delete m[k]; }
    };
  }
  function pickStore(opts) {
    if (opts && opts.store) return opts.store;
    try {
      if (root.localStorage) {
        var t = root.localStorage.getItem(CACHE_KEY);
        return root.localStorage;
      }
    } catch (e) {}
    return (root.__qOnlineMem || (root.__qOnlineMem = memStore()));
  }
  function readJSON(store, key, fallback) {
    try {
      var raw = store && store.getItem(key);
      if (!raw) return fallback;
      var v = JSON.parse(raw);
      return v == null ? fallback : v;
    } catch (e) { return fallback; }
  }
  function writeJSON(store, key, val) {
    try { if (store) store.setItem(key, JSON.stringify(val)); return true; } catch (e) { return false; }
  }

  function cleanName(n) {
    var s = String(n == null ? '' : n).replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim();
    if (s.length > 16) s = s.slice(0, 16).trim();
    return s || 'لاعب';
  }
  function isDateKey(s) {
    return /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
  }
  function cleanId(s) {
    var id = String(s == null ? '' : s).replace(/[^A-Za-z0-9_.:-]/g, '').slice(0, 40);
    return id || '';
  }

  /* light anti-cheat: integer score inside physics-derived sanity bounds */
  function validateScore(score, seconds) {
    if (typeof score !== 'number' || !isFinite(score)) return false;
    var s = Math.floor(score);
    if (s < 0 || s > O.MAX_SCORE) return false;
    if (seconds != null) {
      if (typeof seconds !== 'number' || !isFinite(seconds)) return false;
      if (seconds < 0 || seconds > O.MAX_SECONDS) return false;
      if (s > 500 + O.SCORE_PER_SEC_CAP * seconds) return false;
    }
    return true;
  }

  function sanitizeEntry(e) {
    if (!e || typeof e !== 'object') return null;
    if (!validateScore(e.score, e.seconds == null ? null : e.seconds)) return null;
    var score = Math.floor(e.score);
    var name = cleanName(e.name);
    var mode = MODES.indexOf(e.mode) >= 0 ? e.mode : 'endless';
    var date = isDateKey(e.date) ? e.date : '';
    var id = cleanId(e.id);
    if (!id) id = (date || 'run') + ':' + Math.floor(Math.random() * 1e9).toString(36);
    return { id: id, name: name, score: score, mode: mode, date: date };
  }

  function sanitizeBoard(raw) {
    var arr = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.board) ? raw.board : []);
    var byId = {};
    var out = [];
    for (var i = 0; i < arr.length && i < 500; i++) {
      var e = sanitizeEntry(arr[i]);
      if (!e) continue;
      var prev = byId[e.id];
      if (prev) {
        if (e.score > prev.score) prev.score = e.score;
        continue;
      }
      byId[e.id] = e;
      out.push(e);
    }
    out.sort(compareEntries);
    return out.slice(0, O.TOP_KEEP);
  }

  function compareEntries(a, b) {
    if (b.score !== a.score) return b.score - a.score;
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return a.name < b.name ? -1 : (a.name > b.name ? 1 : 0);
  }

  function mergeEntry(board, entry) {
    var list = Array.isArray(board) ? board.slice() : sanitizeBoard(board);
    var found = -1;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === entry.id) { found = i; break; }
    }
    if (found >= 0) {
      if (entry.score > list[found].score) list[found] = entry;
    } else {
      list.push(entry);
    }
    list.sort(compareEntries);
    return list.slice(0, O.TOP_KEEP);
  }

  function rankOf(board, id) {
    if (!Array.isArray(board) || !id) return 0;
    for (var i = 0; i < board.length; i++) if (board[i].id === id) return i + 1;
    return 0;
  }

  /* ---------- rate limit (per device, stored locally) ---------- */
  function recentSubmits(now, store) {
    var arr = readJSON(store, RATE_KEY, []);
    if (!Array.isArray(arr)) arr = [];
    var cutoff = now - 10 * 60 * 1000;
    return arr.filter(function (t) { return typeof t === 'number' && t > cutoff && t <= now + 60000; });
  }
  function canSubmit(now, store) {
    if (typeof now !== 'number') now = Date.now();
    var arr = recentSubmits(now, store);
    if (arr.length >= O.MAX_PER_10MIN) return false;
    if (arr.length && now - Math.max.apply(null, arr) < O.MIN_INTERVAL_MS) return false;
    return true;
  }
  function recordSubmit(now, store) {
    if (typeof now !== 'number') now = Date.now();
    var arr = recentSubmits(now, store);
    arr.push(now);
    writeJSON(store || pickStore(), RATE_KEY, arr.slice(-20));
  }
  function resetRate(store) {
    try { (store || pickStore()).removeItem(RATE_KEY); } catch (e) {}
  }

  /* ---------- cache (last board seen, shown offline) ---------- */
  function getCache(store) {
    var c = readJSON(store || pickStore(), CACHE_KEY, null);
    if (!c || !Array.isArray(c.board)) return { board: [], at: 0 };
    return { board: sanitizeBoard(c.board), at: Number(c.at) || 0 };
  }
  function setCache(board, store, at) {
    writeJSON(store || pickStore(), CACHE_KEY, { board: sanitizeBoard(board), at: at || Date.now() });
  }

  /* ---------- network ---------- */
  function doFetch(url, init, opts) {
    var f = (opts && opts.fetchImpl) || root.fetch;
    if (typeof f !== 'function') {
      var err0 = new Error('no fetch');
      err0.reason = 'offline';
      return Promise.reject(err0);
    }
    var timeout = (opts && opts.timeoutMs) || O.TIMEOUT_MS;
    return new Promise(function (resolve, reject) {
      var done = false;
      var timer = setTimeout(function () {
        if (done) return;
        done = true;
        try { if (ctrl && ctrl.abort) ctrl.abort(); } catch (e) {}
        var err = new Error('timeout');
        err.reason = 'timeout';
        reject(err);
      }, timeout);
      var ctrl = null;
      try {
        if (typeof root.AbortController === 'function') {
          ctrl = new root.AbortController();
          init = Object.assign({}, init, { signal: ctrl.signal });
        }
      } catch (e) { ctrl = null; }
      var p;
      try { p = f(url, init); } catch (e) {
        clearTimeout(timer); done = true;
        var err1 = new Error('fetch threw');
        err1.reason = 'offline';
        reject(err1);
        return;
      }
      Promise.resolve(p).then(function (res) {
        if (done) return;
        clearTimeout(timer);
        if (!res || !res.ok) {
          done = true;
          var err2 = new Error('http ' + (res ? res.status : '?'));
          err2.reason = (res && res.status === 404) ? 'not_found' : 'http';
          err2.status = res ? res.status : 0;
          reject(err2);
          return;
        }
        Promise.resolve(typeof res.json === 'function' ? res.json() : res.text().then(function (t) { return JSON.parse(t); }))
          .then(function (data) { if (done) return; done = true; resolve(data); })
          .catch(function () {
            if (done) return; done = true;
            var err3 = new Error('bad json'); err3.reason = 'bad_format'; reject(err3);
          });
      }).catch(function (e) {
        if (done) return;
        clearTimeout(timer);
        done = true;
        if (!e.reason) e.reason = (e && e.name === 'AbortError') ? 'timeout' : 'offline';
        reject(e);
      });
    });
  }

  function loadRemoteBoard(opts) {
    var c = config();
    return doFetch(c.url, { method: 'GET', headers: { 'Accept': 'application/json' } }, opts).then(function (data) {
      if (Array.isArray(data)) return sanitizeBoard(data);
      if (data && Array.isArray(data.board)) return sanitizeBoard(data.board);
      // freshly created empty bin (null / {}) is a valid empty board
      if (data == null || (typeof data === 'object' && !Array.isArray(data) && Object.keys(data).length === 0)) return [];
      var err = new Error('unexpected board shape');
      err.reason = 'bad_format';
      throw err;
    });
  }

  function fetchTop(opts) {
    opts = opts || {};
    var store = pickStore(opts);
    if (!isEnabled()) {
      return Promise.resolve({ ok: false, reason: 'disabled', offline: true, board: getCache(store).board });
    }
    return loadRemoteBoard(opts).then(function (board) {
      setCache(board, store, opts.now || Date.now());
      return { ok: true, offline: false, board: board };
    }).catch(function (e) {
      return { ok: false, reason: (e && e.reason) || 'offline', offline: true, board: getCache(store).board };
    });
  }

  function submit(entry, opts) {
    opts = opts || {};
    var store = pickStore(opts);
    if (!isEnabled()) return Promise.resolve({ ok: false, reason: 'disabled', board: [] });
    var clean = sanitizeEntry(entry);
    if (!clean) return Promise.resolve({ ok: false, reason: 'invalid', board: [] });
    var now = typeof opts.now === 'number' ? opts.now : Date.now();
    if (!opts.skipRate && !canSubmit(now, store)) {
      return Promise.resolve({ ok: false, reason: 'rate', board: getCache(store).board });
    }
    return loadRemoteBoard(opts).then(function (remote) {
      var merged = mergeEntry(remote, clean);
      var c = config();
      var headers = { 'Content-Type': 'application/json' };
      if (c.key) headers['X-Bin-Key'] = c.key;
      return doFetch(c.url, {
        method: 'PUT',
        headers: headers,
        body: JSON.stringify({ v: 1, updated: new Date(now).toISOString(), board: merged })
      }, opts).then(function () {
        setCache(merged, store, now);
        if (!opts.skipRate) recordSubmit(now, store);
        return { ok: true, board: merged, rank: rankOf(merged, clean.id), entry: clean };
      });
    }).catch(function (e) {
      return { ok: false, reason: (e && e.reason) || 'offline', board: getCache(store).board };
    });
  }

  var QOnline = {
    CONFIG_KEYS: ['provider', 'url', 'key'],
    config: config,
    isConfigured: isConfigured,
    isEnabled: isEnabled,
    cleanName: cleanName,
    validateScore: validateScore,
    sanitizeEntry: sanitizeEntry,
    sanitizeBoard: sanitizeBoard,
    mergeEntry: mergeEntry,
    rankOf: rankOf,
    canSubmit: canSubmit,
    recordSubmit: recordSubmit,
    resetRate: resetRate,
    getCache: getCache,
    setCache: setCache,
    fetchTop: fetchTop,
    submit: submit,
    _doFetch: doFetch,
    _keys: { cache: CACHE_KEY, rate: RATE_KEY }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = QOnline;
  root.QOnline = QOnline;
})(typeof globalThis !== 'undefined' ? globalThis : this);

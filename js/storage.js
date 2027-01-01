/* قفزة — save data: defaults, migration, sanitising, localStorage wrapper */
(function (root) {
  'use strict';
  var C = root.QConfig || (typeof require === 'function' ? require('./config.js') : null);

  var WORLD_COUNT = C.WORLDS.length;

  function defaultSave() {
    var done = [];
    var wbest = [];
    for (var i = 0; i < WORLD_COUNT; i++) { done.push(false); wbest.push(0); }
    return {
      v: C.SAVE_VERSION,
      name: '',
      coins: 0,
      best: 0,
      timedBest: 0,
      totalRuns: 0,
      totalCoins: 0,
      totalJumps: 0,
      unlockedWorlds: 1,
      worldDone: done,
      worldBest: wbest,
      shop: { chars: ['najm'], themes: ['auto'], trails: ['none'] },
      equipped: { char: 'najm', theme: 'auto', trail: 'none' },
      missions: { date: '', items: [] },
      streak: { lastDay: '', count: 0, giftDay: '' },
      daily: { date: '', best: 0 },
      ranks: [],
      settings: { sound: true, haptics: true, theme: 'auto' },
      flags: { seenHowto: false, nameAsked: false },
      created: 0
    };
  }

  function isObj(x) { return x && typeof x === 'object' && !Array.isArray(x); }
  function num(x, fallback, min, max) {
    var n = typeof x === 'number' && isFinite(x) ? x : fallback;
    n = Math.floor(n);
    if (typeof min === 'number' && n < min) n = min;
    if (typeof max === 'number' && n > max) n = max;
    return n;
  }
  function str(x, fallback, maxLen) {
    if (typeof x !== 'string') return fallback;
    x = x.trim();
    if (maxLen && x.length > maxLen) x = x.slice(0, maxLen);
    return x;
  }

  function sanitize(raw) {
    var d = defaultSave();
    var s = isObj(raw) ? raw : {};
    d.v = C.SAVE_VERSION;
    d.name = str(s.name, '', 18);
    d.coins = num(s.coins, 0, 0, 1e9);
    d.best = num(s.best, 0, 0, 1e9);
    d.timedBest = num(s.timedBest, 0, 0, 1e9);
    d.totalRuns = num(s.totalRuns, 0, 0, 1e9);
    d.totalCoins = num(s.totalCoins, 0, 0, 1e9);
    d.totalJumps = num(s.totalJumps, 0, 0, 1e9);
    d.unlockedWorlds = num(s.unlockedWorlds, 1, 1, WORLD_COUNT);
    var i;
    if (Array.isArray(s.worldDone)) {
      for (i = 0; i < WORLD_COUNT; i++) d.worldDone[i] = !!s.worldDone[i];
    }
    if (Array.isArray(s.worldBest)) {
      for (i = 0; i < WORLD_COUNT; i++) d.worldBest[i] = num(s.worldBest[i], 0, 0, 1e9);
    }
    // shop ownership: only known ids, defaults always included
    var shopIn = isObj(s.shop) ? s.shop : {};
    d.shop.chars = ownedList(shopIn.chars, C.CHARS, d.shop.chars);
    d.shop.themes = ownedList(shopIn.themes, C.THEMES, d.shop.themes);
    d.shop.trails = ownedList(shopIn.trails, C.TRAILS, d.shop.trails);

    var eq = isObj(s.equipped) ? s.equipped : {};
    d.equipped.char = d.shop.chars.indexOf(eq.char) >= 0 ? eq.char : 'najm';
    d.equipped.theme = d.shop.themes.indexOf(eq.theme) >= 0 ? eq.theme : 'auto';
    d.equipped.trail = d.shop.trails.indexOf(eq.trail) >= 0 ? eq.trail : 'none';

    var ms = isObj(s.missions) ? s.missions : {};
    d.missions.date = str(ms.date, '', 10);
    if (Array.isArray(ms.items)) {
      d.missions.items = ms.items.slice(0, 3).map(function (it) {
        var o = isObj(it) ? it : {};
        return {
          id: str(o.id, 'coins', 20),
          goal: num(o.goal, 1, 1, 100000),
          reward: num(o.reward, 0, 0, 10000),
          progress: num(o.progress, 0, 0, 100000),
          claimed: !!o.claimed
        };
      }).filter(function (it) {
        return C.MISSION_POOL.some(function (p) { return p.id === it.id; });
      });
    }

    var st = isObj(s.streak) ? s.streak : {};
    d.streak.lastDay = str(st.lastDay, '', 10);
    d.streak.giftDay = str(st.giftDay, '', 10);
    d.streak.count = num(st.count, 0, 0, 100000);

    var dl = isObj(s.daily) ? s.daily : {};
    d.daily.date = str(dl.date, '', 10);
    d.daily.best = num(dl.best, 0, 0, 1e9);

    if (Array.isArray(s.ranks)) {
      d.ranks = s.ranks.filter(isObj).slice(0, 30).map(function (o) {
        return { id: str(o.id, 'x', 24), name: str(o.name, 'لاعب', 18), score: num(o.score, 0, 0, 1e9), date: str(o.date, '', 10) };
      });
      d.ranks.sort(function (a, b) { return b.score - a.score; });
      d.ranks = d.ranks.slice(0, 10);
    }

    var se = isObj(s.settings) ? s.settings : {};
    d.settings.sound = se.sound !== false;
    d.settings.haptics = se.haptics !== false;
    d.settings.theme = ['auto', 'light', 'dark'].indexOf(se.theme) >= 0 ? se.theme : 'auto';

    var fl = isObj(s.flags) ? s.flags : {};
    d.flags.seenHowto = !!fl.seenHowto;
    d.flags.nameAsked = !!fl.nameAsked;

    d.created = num(s.created, 0, 0, 9e15);
    return d;
  }

  function ownedList(input, items, fallback) {
    var valid = items.map(function (i) { return i.id; });
    var set = {};
    fallback.forEach(function (id) { set[id] = true; });
    if (Array.isArray(input)) {
      input.forEach(function (id) { if (valid.indexOf(id) >= 0) set[id] = true; });
    }
    // always keep the free defaults
    items.forEach(function (i) { if (i.cost === 0) set[i.id] = true; });
    return valid.filter(function (id) { return set[id]; });
  }

  /* storage adapter that never throws (private mode, quota, file://) */
  function makeStore(backing) {
    var mem = {};
    return {
      get: function (key) {
        try { var v = backing.getItem(key); return v == null ? (mem[key] == null ? null : mem[key]) : v; }
        catch (e) { return mem[key] == null ? null : mem[key]; }
      },
      set: function (key, val) {
        mem[key] = val;
        try { backing.setItem(key, val); return true; } catch (e) { return false; }
      },
      remove: function (key) {
        delete mem[key];
        try { backing.removeItem(key); } catch (e) {}
      }
    };
  }

  function load(store, key) {
    var raw = store ? store.get(key) : null;
    var parsed = null;
    if (raw) {
      try { parsed = JSON.parse(raw); } catch (e) { parsed = null; }
    }
    var s = sanitize(parsed);
    if (!s.created) s.created = Date.now();
    return s;
  }

  function persist(store, key, save) {
    if (!store) return false;
    return store.set(key, JSON.stringify(save));
  }

  var QStorage = { defaultSave: defaultSave, sanitize: sanitize, makeStore: makeStore, load: load, persist: persist };
  if (typeof module !== 'undefined' && module.exports) module.exports = QStorage;
  root.QStorage = QStorage;
})(typeof globalThis !== 'undefined' ? globalThis : this);

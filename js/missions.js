/* قفزة — daily missions, day streak and daily gift (pure, date-injected) */
(function (root) {
  'use strict';
  var C = root.QConfig || (typeof require === 'function' ? require('./config.js') : null);
  var RNG = root.QRng || (typeof require === 'function' ? require('./rng.js') : null);

  function pad2(n) { return n < 10 ? '0' + n : '' + n; }

  function dateKey(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function dayNum(key) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key || ''));
    if (!m) return null;
    return Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000);
  }

  function poolDef(id) {
    for (var i = 0; i < C.MISSION_POOL.length; i++) if (C.MISSION_POOL[i].id === id) return C.MISSION_POOL[i];
    return null;
  }

  function pickMissions(key) {
    var rng = RNG.mulberry32(RNG.hashString('missions:' + key));
    var order = RNG.shuffle(rng, C.MISSION_POOL);
    var out = [];
    for (var i = 0; i < 3 && i < order.length; i++) {
      var def = order[i];
      var gi = Math.floor(rng() * def.goals.length);
      var ri = Math.floor(rng() * def.rewards.length);
      out.push({
        id: def.id,
        goal: def.goals[gi],
        reward: def.rewards[ri],
        progress: 0,
        claimed: false
      });
    }
    return out;
  }

  function missionText(item) {
    var def = poolDef(item.id);
    if (!def) return '';
    return def.text.replace('{goal}', String(item.goal));
  }

  function ensureDay(save, key) {
    if (!save.missions) save.missions = { date: '', items: [] };
    var ms = save.missions;
    var valid = ms.date === key && Array.isArray(ms.items) && ms.items.length === 3 &&
      ms.items.every(function (it) { return poolDef(it.id) && typeof it.goal === 'number' && typeof it.progress === 'number'; });
    if (!valid) {
      save.missions = { date: key, items: pickMissions(key) };
    }
    return save.missions;
  }

  function addProgress(items, delta) {
    if (!Array.isArray(items)) return items;
    delta = delta || {};
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (it.claimed) continue;
      var v = 0;
      switch (it.id) {
        case 'coins': v = delta.coins || 0; it.progress += v; break;
        case 'runs': v = delta.runs || 0; it.progress += v; break;
        case 'jumps': v = delta.jumps || 0; it.progress += v; break;
        case 'obstacles': v = delta.obstacles || 0; it.progress += v; break;
        case 'seconds': v = delta.seconds || 0; it.progress += v; break;
        case 'bests': v = delta.bests || 0; it.progress += v; break;
        case 'bestRun': v = delta.bestRun || 0; if (v > it.progress) it.progress = v; break;
        case 'coinsRun': v = delta.coinsRun || 0; if (v > it.progress) it.progress = v; break;
      }
      if (it.progress < 0) it.progress = 0;
      if (it.progress > it.goal) it.progress = it.goal;
    }
    return items;
  }

  function isDone(item) { return !!item && item.progress >= item.goal; }
  function isClaimable(item) { return isDone(item) && !item.claimed; }

  function countClaimable(items) {
    var n = 0;
    if (Array.isArray(items)) for (var i = 0; i < items.length; i++) if (isClaimable(items[i])) n++;
    return n;
  }

  function countDoneToday(items) {
    var n = 0;
    if (Array.isArray(items)) for (var i = 0; i < items.length; i++) if (isDone(items[i])) n++;
    return n;
  }

  function claim(save, index) {
    if (!save.missions || !Array.isArray(save.missions.items)) return { ok: false, reason: 'none' };
    var it = save.missions.items[index];
    if (!it) return { ok: false, reason: 'none' };
    if (it.claimed) return { ok: false, reason: 'claimed' };
    if (!isDone(it)) return { ok: false, reason: 'not_done' };
    it.claimed = true;
    var reward = Math.max(0, Math.floor(it.reward || 0));
    save.coins = Math.max(0, (save.coins || 0) + reward);
    save.totalCoins = Math.max(0, (save.totalCoins || 0) + reward);
    return { ok: true, reward: reward };
  }

  function giftAmount(count) {
    var c = Math.max(1, Math.floor(count || 1));
    return 20 + Math.min(c, 7) * 5; // day 1: 25 ... day 7+: 55
  }

  function giftAvailable(save, key) {
    return !save.streak || save.streak.giftDay !== key;
  }

  function claimGift(save, key) {
    if (!save.streak) save.streak = { lastDay: '', count: 0, giftDay: '' };
    var st = save.streak;
    if (st.giftDay === key) return { ok: false, reason: 'already' };
    var today = dayNum(key);
    var last = dayNum(st.lastDay);
    var count = 1;
    if (last !== null && today !== null) {
      var diff = today - last;
      if (diff === 1) count = Math.max(1, st.count) + 1;
      else if (diff === 0) count = Math.max(1, st.count);
      else count = 1;
    }
    st.count = count;
    st.lastDay = key;
    st.giftDay = key;
    var amount = giftAmount(count);
    save.coins = Math.max(0, (save.coins || 0) + amount);
    save.totalCoins = Math.max(0, (save.totalCoins || 0) + amount);
    return { ok: true, coins: amount, count: count };
  }

  var QMissions = {
    dateKey: dateKey, dayNum: dayNum, pickMissions: pickMissions, missionText: missionText,
    ensureDay: ensureDay, addProgress: addProgress, isDone: isDone, isClaimable: isClaimable,
    countClaimable: countClaimable, countDoneToday: countDoneToday, claim: claim,
    giftAmount: giftAmount, giftAvailable: giftAvailable, claimGift: claimGift
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = QMissions;
  root.QMissions = QMissions;
})(typeof globalThis !== 'undefined' ? globalThis : this);

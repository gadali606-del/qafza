/* قفزة — UI controller: screens, modals, save, daily systems, shop, share, PWA */
(function () {
  'use strict';

  var C = window.QConfig;
  var L = window.QLogic;
  var S = window.QStorage;
  var M = window.QMissions;
  var Shop = window.QShop;
  var LB = window.QLeaderboard;
  var State = window.QState;
  var Art = window.QArt;
  var Audio = window.QAudio;
  var Ads = window.QAds;
  var Share = window.QShare;
  var Game = window.QGame;
  var Online = window.QOnline;

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmt(n) { try { return Math.max(0, Math.floor(n || 0)).toLocaleString('en-US'); } catch (e) { return String(Math.max(0, Math.floor(n || 0))); } }
  function dayWord(n) { return n === 1 ? 'يوم' : (n === 2 ? 'يومان' : (n <= 10 ? 'أيام' : 'يوماً')); }

  function safeLS() { try { return window.localStorage; } catch (e) { return null; } }
  var store;
  try { store = S.makeStore(window.localStorage); }
  catch (e) { store = S.makeStore({ getItem: function () { return null; }, setItem: function () {}, removeItem: function () {} }); }

  var save = null;
  var screenState = State.createState();
  var today = M.dateKey(new Date());
  var lastRun = null;
  var currentModal = null;
  var modalDismissible = false;
  var activeTab = 'chars';
  var shareState = null;
  var qrImg = null;
  var hintTimer = 0;
  var toastTimer = 0;
  var onlineBoard = null;
  var onlineStatus = '';
  var pendingOnlineStats = null;

  /* ---------- boot ---------- */
  function init() {
    save = S.load(store, C.STORAGE_KEY);
    if (!save.created) save.created = Date.now();
    today = M.dateKey(new Date());
    ensureTodayState();
    persist();
    applyTheme();
    Audio.setEnabled(save.settings.sound);

    // Pause/resume around a video ad (GameMonetize SDK_GAME_PAUSE / SDK_GAME_START); sound is muted by ads.js.
    window.__qAdsOnPause = function () {
      if (Game.state === 'playing') Game.pause();
    };
    window.__qAdsOnResume = function () {
      if (Game.state === 'paused' && screenState.name === 'play') {
        Game.resume();
      }
    };
    if (Ads && typeof Ads.preload === 'function') Ads.preload();

    qrImg = new Image();
    qrImg.src = 'assets/qr.png';

    Game.init($('game'), {
      onEvent: handleGameEvent,
      onHud: updateHud,
      onGameOver: handleRunEnd,
      onAutoPause: handleAutoPause,
      onPauseKey: handlePauseKey
    });
    Game.setIdle(idleOpts());

    bindGlobal();
    renderAll();
    showScreenDom('home');
    document.body.classList.remove('playing');
    $('hud').classList.add('hidden');

    var autoplay = false;
    try { autoplay = /[?&]play=1(?:&|$)/.test(location.search || ''); } catch (e) {}
    if (autoplay) {
      setTimeout(function () { if (screenState.name === 'home') startRun('endless', 0); }, 160);
    } else if (!save.flags.seenHowto) {
      setTimeout(function () { if (!currentModal) openHowto(); }, 350);
    }
    registerSW();
  }

  function persist() {
    S.persist(store, C.STORAGE_KEY, save);
  }

  function ensureTodayState() {
    today = M.dateKey(new Date());
    M.ensureDay(save, today);
    if (save.daily.date !== today) save.daily = { date: today, best: 0 };
  }

  function refreshDay() {
    var t = M.dateKey(new Date());
    if (t === today) return;
    today = t;
    ensureTodayState();
    persist();
    if (!document.body.classList.contains('playing')) {
      renderHome();
      renderMissions();
      renderRanks();
    }
  }

  /* ---------- theme ---------- */
  function applyTheme() {
    var setting = save.settings.theme;
    var prefersDark = !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    var dark = setting === 'dark' || (setting === 'auto' && prefersDark);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#110d24' : '#2a1a6b');
  }

  /* ---------- persistence helpers ---------- */
  function idleOpts() {
    var th = Shop.equippedDef(save, 'themes');
    return {
      charDef: Shop.equippedDef(save, 'chars'),
      trailDef: Shop.equippedDef(save, 'trails'),
      themeDef: th && th.palette ? th.palette : null,
      worldIdx: 0
    };
  }

  function runThemeDef(mode) {
    if (mode !== 'endless') return null;
    var th = Shop.equippedDef(save, 'themes');
    return th && th.palette ? th.palette : null;
  }

  /* ---------- toast ---------- */
  function toast(msg) {
    var el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2300);
  }

  function vibrate(ms) {
    if (!save.settings.haptics) return;
    try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {}
  }

  /* ---------- screens ---------- */
  function showScreenDom(name) {
    ['home', 'worlds', 'missions', 'shop', 'ranks', 'settings'].forEach(function (n) {
      var el = $('screen-' + n);
      if (el) el.classList.toggle('active', n === name);
    });
  }

  function showScreen(name) {
    if (screenState.name === name) { renderScreen(name); return; }
    if (!State.go(screenState, name)) {
      // fall back home if the transition is not allowed from here
      screenState = State.createState();
      screenState.name = name;
    }
    leavePlay();
    closeAllModals();
    showScreenDom(name);
    renderScreen(name);
    if (name === 'ranks') refreshOnline();
    Audio.play('click');
  }

  function renderScreen(name) {
    if (name === 'home') renderHome();
    else if (name === 'worlds') renderWorlds();
    else if (name === 'missions') renderMissions();
    else if (name === 'shop') renderShop();
    else if (name === 'ranks') renderRanks();
    else if (name === 'settings') renderSettings();
  }

  function renderAll() {
    renderHome(); renderWorlds(); renderMissions(); renderShop(); renderRanks(); renderSettings();
  }

  function leavePlay() {
    document.body.classList.remove('playing');
    $('hud').classList.add('hidden');
    $('tap-hint').classList.add('hidden');
    if (Game.state === 'playing' || Game.state === 'paused' || Game.state === 'dead') {
      Game.setIdle(idleOpts());
    }
  }

  function goHome() {
    closeAllModals();
    screenState = State.createState();
    leavePlay();
    showScreenDom('home');
    renderHome();
  }

  /* ---------- game ---------- */
  function startRun(mode, worldIdx) {
    closeAllModals();
    if (screenState.name === 'play') return;
    var ok = State.go(screenState, 'play');
    if (!ok) {
      screenState = State.createState();
      screenState.name = 'play';
    }
    lastRun = null;
    document.body.classList.add('playing');
    showScreenDom('');
    $('hud').classList.remove('hidden');
    $('tap-hint').classList.add('hidden');

    var w = mode === 'world' ? C.WORLDS[worldIdx] : null;
    Game.startRun({
      mode: mode,
      worldIdx: worldIdx || 0,
      seed: (Date.now() & 0x7fffffff),
      themeDef: runThemeDef(mode),
      charDef: Shop.equippedDef(save, 'chars'),
      trailDef: Shop.equippedDef(save, 'trails'),
      best: mode === 'timed' ? (save.timedBest || 0) : save.best
    });
    updateHud({
      score: 0, coins: 0, best: mode === 'timed' ? (save.timedBest || 0) : save.best,
      goal: w ? w.goal : 0, goalReached: false,
      timeLeft: mode === 'timed' ? (C.TUNING.TIMED_SECONDS || 60) : 0,
      timeLimit: C.TUNING.TIMED_SECONDS || 60,
      worldName: w ? w.name : (Shop.equippedDef(save, 'themes') || {}).name || 'قفزة',
      mode: mode
    });
    if (save.totalRuns < 3) {
      var hint = $('tap-hint');
      hint.classList.remove('hidden');
      clearTimeout(hintTimer);
      hintTimer = setTimeout(function () { hint.classList.add('hidden'); }, 1800);
    }
    Audio.unlock();
    Audio.play('start');
    vibrate(12);
  }

  function updateHud(h) {
    if (!h) return;
    var sc = $('hud-score'); if (sc) sc.textContent = fmt(h.score);
    var co = $('hud-coins'); if (co) co.textContent = fmt(h.coins);
    var be = $('hud-best'); if (be) be.textContent = fmt(h.best);
    var wrap = $('goal-wrap');
    if (wrap) {
      if (h.mode === 'timed') {
        wrap.classList.remove('hidden');
        var total = h.timeLimit || C.TUNING.TIMED_SECONDS || 60;
        var left = Math.max(0, h.timeLeft || 0);
        var tfill = $('goal-fill'); if (tfill) tfill.style.width = Math.max(0, Math.min(100, Math.round((left / total) * 100))) + '%';
        var tgt = $('goal-text');
        if (tgt) tgt.textContent = '⏱️ الوقت: ' + Math.ceil(left) + ' ث • سجلّك ' + fmt(save.timedBest || 0);
      } else if (h.goal > 0) {
        wrap.classList.remove('hidden');
        var pct = Math.min(100, Math.round((h.score / h.goal) * 100));
        var fill = $('goal-fill'); if (fill) fill.style.width = pct + '%';
        var gt = $('goal-text');
        if (gt) gt.textContent = h.goalReached ? 'اكتمل الهدف ✓' : ((h.worldName || '') + ' • الهدف ' + fmt(h.goal));
      } else {
        wrap.classList.add('hidden');
      }
    }
  }

  function handleGameEvent(type) {
    if (type === 'jump') { Audio.play('jump'); }
    else if (type === 'land') { Audio.play('land'); }
    else if (type === 'coin') { Audio.play('coin'); }
    else if (type === 'goal') {
      Audio.play('goal');
      vibrate([20, 40, 30]);
      onWorldGoal();
    } else if (type === 'timeup') {
      Audio.play('goal');
      vibrate([20, 40, 30]);
    } else if (type === 'hit') {
      Audio.play('hit');
      vibrate(65);
    }
  }

  function onWorldGoal() {
    var run = Game.run;
    if (!run || run.mode !== 'world') return;
    var wi = run.worldIdx;
    var changed = false;
    if (!save.worldDone[wi]) { save.worldDone[wi] = true; changed = true; }
    if (wi + 1 < C.WORLDS.length && save.unlockedWorlds < wi + 2) {
      save.unlockedWorlds = wi + 2;
      changed = true;
    }
    if (changed) {
      persist();
      renderWorlds();
      renderHome();
      if (wi + 1 < C.WORLDS.length) toast('أحسنت! أكملت «' + C.WORLDS[wi].name + '» وفتحت «' + C.WORLDS[wi + 1].name + '»');
      else toast('أسطوري! أنهيت كل العوالم 🏆');
    }
  }

  function handleRunEnd(stats) {
    // save the run
    var isTimed = stats.mode === 'timed';
    var prevBest = isTimed ? (save.timedBest || 0) : save.best;
    var newBest = stats.score > prevBest;
    if (isTimed) {
      if (newBest) save.timedBest = stats.score;
    } else if (newBest) {
      save.best = stats.score;
    }
    save.totalRuns = Math.max(0, save.totalRuns + 1);
    save.totalCoins = Math.max(0, save.totalCoins + stats.coins);
    save.totalJumps = Math.max(0, save.totalJumps + stats.jumps);

    if (stats.mode === 'world') {
      var wi = stats.worldIdx;
      if (stats.score > (save.worldBest[wi] || 0)) save.worldBest[wi] = stats.score;
      if (stats.goalReached) {
        save.worldDone[wi] = true;
        if (wi + 1 < C.WORLDS.length && save.unlockedWorlds < wi + 2) save.unlockedWorlds = wi + 2;
      }
    }

    ensureTodayState();
    if (stats.score > save.daily.best) save.daily.best = stats.score;

    M.addProgress(save.missions.items, {
      coins: stats.coins,
      runs: 1,
      jumps: stats.jumps,
      obstacles: stats.obstaclesCleared,
      bestRun: stats.score,
      seconds: Math.floor(stats.seconds),
      coinsRun: stats.coins,
      bests: newBest ? 1 : 0
    });

    save.coins = Math.max(0, save.coins + stats.coins);

    var entry = LB.addScore(save, save.name, stats.score, today, Date.now() + '-' + Math.floor(Math.random() * 1000));
    persist();

    lastRun = {
      mode: stats.mode,
      worldIdx: stats.worldIdx,
      timeUp: !!stats.timeUp,
      score: stats.score,
      coins: stats.coins,
      seconds: stats.seconds,
      goalReached: stats.goalReached,
      goal: stats.goal,
      newBest: newBest,
      doubled: false,
      rankId: entry.id
    };

    if (screenState.name === 'play' || screenState.name === 'paused') State.go(screenState, 'gameover');
    renderHome();
    renderMissions();
    renderRanks();
    openGameOverModal();
    submitOnlineScore(stats);
  }

  /* ---------- online leaderboard ---------- */
  function submitOnlineScore(stats) {
    if (!Online || !Online.isEnabled || !Online.isEnabled()) return;
    if (!stats || !(stats.score > 0)) return;
    if (!save.name) { pendingOnlineStats = stats; return; }
    var entry = {
      id: lastRun && lastRun.rankId ? lastRun.rankId : (today + ':' + stats.score + ':' + Math.floor(Math.random() * 1e9).toString(36)),
      name: save.name,
      score: stats.score,
      seconds: Math.floor(stats.seconds || 0),
      mode: stats.mode || 'endless',
      date: today
    };
    Online.submit(entry, { store: safeLS() }).then(function (res) {
      if (res && res.ok) {
        onlineBoard = res.board;
        onlineStatus = res.rank ? ('ترتيبك العالمي: #' + res.rank) : 'تم إرسال نتيجتك للترتيب العالمي';
        renderRanks();
      } else if (res && res.reason !== 'rate' && res.reason !== 'disabled') {
        onlineStatus = 'تعذّر إرسال النتيجة الآن — ستبقى في ترتيبك المحلي';
        renderRanks();
      }
    });
  }

  function refreshOnline() {
    if (!Online || !Online.isEnabled || !Online.isEnabled()) {
      onlineStatus = 'الترتيب العالمي غير مفعّل حالياً — نتيجتك محفوظة على جهازك';
      renderOnline();
      return;
    }
    var cached = Online.getCache(safeLS());
    if (cached && cached.board && cached.board.length && !onlineBoard) onlineBoard = cached.board;
    onlineStatus = 'جارٍ تحديث الترتيب العالمي…';
    renderOnline();
    Online.fetchTop({ store: safeLS() }).then(function (res) {
      if (res && res.ok) {
        onlineBoard = res.board;
        onlineStatus = res.board.length ? 'أفضل اللاعبين على كل الأجهزة 🌍' : 'لا نتائج عالمية بعد — كن الأول!';
      } else {
        onlineBoard = res && res.board ? res.board : onlineBoard;
        onlineStatus = (onlineBoard && onlineBoard.length)
          ? 'لا إنترنت — نعرض آخر ترتيب محفوظ'
          : 'لا إنترنت — العب وسيُرسل رقمك عند عودة الاتصال';
      }
      renderOnline();
    });
  }

  function renderOnline() {
    var listEl = $('online-list');
    var statusEl = $('online-status');
    if (statusEl) statusEl.textContent = onlineStatus || '';
    if (!listEl) return;
    listEl.innerHTML = '';
    if (!onlineBoard || !onlineBoard.length) return;
    var rows = onlineBoard.slice(0, (C.ONLINE && C.ONLINE.TOP_SHOW) || 20);
    rows.forEach(function (r, i) {
      var row = document.createElement('div');
      row.className = 'rank-row' + (save.name && r.name === save.name ? ' you' : '');
      var medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : String(i + 1);
      var modeTag = r.mode === 'timed' ? ' ⏱️' : '';
      row.innerHTML = '<span class="rank-num">' + medal + '</span>' +
        '<span class="rank-name">' + esc(r.name) + modeTag + '</span>' +
        '<span class="rank-score">' + fmt(r.score) + '</span>';
      listEl.appendChild(row);
    });
  }

  function handlePauseKey() {
    if (screenState.name === 'play') pauseGame();
    else if (screenState.name === 'paused') resumeGame();
  }

  function handleAutoPause() {
    if (screenState.name === 'play') {
      State.go(screenState, 'paused');
      openPauseModal();
    }
  }

  function pauseGame() {
    if (Game.state !== 'playing' || screenState.name !== 'play') return;
    Game.pause();
    if (State.go(screenState, 'paused')) openPauseModal();
  }

  function resumeGame() {
    closeAllModals();
    if (screenState.name === 'paused' && State.go(screenState, 'play')) {
      document.body.classList.add('playing');
      Game.resume();
    }
  }

  /* ---------- modals ---------- */
  function removeModal(immediate) {
    if (!currentModal) return;
    var el = currentModal;
    currentModal = null;
    el.classList.remove('show');
    if (immediate) {
      if (el.parentNode) el.parentNode.removeChild(el);
    } else {
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 190);
    }
    if (shareState) {
      if (shareState.url) { try { URL.revokeObjectURL(shareState.url); } catch (e) {} }
      shareState = null;
    }
  }

  function closeAllModals() {
    modalDismissible = false;
    removeModal();
  }

  function openModal(html, opts) {
    removeModal(true);
    // drop any fading-out backdrops so only one modal ever exists
    var mr = $('modal-root');
    if (mr) {
      var stale = mr.querySelectorAll('.modal-backdrop');
      for (var i = 0; i < stale.length; i++) mr.removeChild(stale[i]);
    }
    opts = opts || {};
    modalDismissible = opts.dismissible !== false;
    var backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.innerHTML = '<div class="modal">' + html + '</div>';
    $('modal-root').appendChild(backdrop);
    currentModal = backdrop;
    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop && modalDismissible) dismissModal();
    });
    requestAnimationFrame(function () {
      if (currentModal === backdrop) backdrop.classList.add('show');
    });
    return backdrop;
  }

  function dismissModal() {
    var wasShare = screenState.name === 'share';
    var wasPaused = screenState.name === 'paused';
    removeModal();
    if (wasShare) {
      if (State.go(screenState, 'gameover')) openGameOverModal();
    } else if (wasPaused) {
      // tapping outside the pause modal resumes
      resumeGame();
    }
  }

  /* ---------- game over modal ---------- */
  function openGameOverModal() {
    if (!lastRun) return;
    var lr = lastRun;
    var board = LB.boardToday(today, save.name, save.daily.date === today ? save.daily.best : 0);
    var h = LB.hint(board);
    var worldLine = '';
    if (lr.mode === 'world') {
      var w = C.WORLDS[lr.worldIdx];
      worldLine = '<p class="modal-sub">' + (lr.goalReached ? '✅ أكملت هدف عالم «' + esc(w.name) + '»' : 'هدف عالم «' + esc(w.name) + '»: ' + fmt(lr.goal) + ' نقطة — أعد المحاولة!') + '</p>';
    } else if (lr.mode === 'timed') {
      worldLine = '<p class="modal-sub">⏱️ تحدي 60 ثانية — سجلّك: ' + fmt(save.timedBest || 0) + ' نقطة</p>';
    }
    var canDouble = lr.coins > 0 && !lr.doubled;
    var title = lr.mode === 'timed' ? (lr.timeUp ? 'انتهى الوقت!' : 'انتهت الجولة!') : (lr.goalReached ? 'أحسنت!' : 'انتهت الجولة!');
    var bestShown = lr.mode === 'timed' ? (save.timedBest || 0) : save.best;
    var html = '' +
      '<h3>' + title + '</h3>' +
      '<div class="big-score">' + fmt(lr.score) + '<small>نقطة</small></div>' +
      (lr.newBest ? '<span class="new-best-badge">🏆 رقم قياسي جديد!</span>' : '') +
      '<div class="result-grid">' +
        '<div class="result-cell"><b>' + fmt(bestShown) + '</b><span>الأفضل</span></div>' +
        '<div class="result-cell"><b>' + fmt(lr.coins) + '</b><span>🪙 عملات الجولة</span></div>' +
        '<div class="result-cell"><b>' + fmt(Math.floor(lr.seconds)) + '</b><span>ثانية</span></div>' +
      '</div>' +
      worldLine +
      '<div class="rank-line">' + esc(h.text) + '</div>' +
      (!save.name ?
        '<div class="name-box" id="name-box">' +
          '<label for="name-input">سجّل اسمك واحفظ نتيجتك</label>' +
          '<input class="name-input" id="name-input" type="text" maxlength="16" placeholder="اكتب اسمك" autocomplete="nickname" enterkeyhint="done">' +
          '<button class="btn btn-mint btn-sm btn-full" data-action="save-name">حفظ الاسم</button>' +
        '</div>' : '') +
      '<div class="modal-actions">' +
        '<button class="btn btn-primary btn-full" data-action="restart">🔁 إعادة اللعب</button>' +
        '<div class="row-2">' +
          '<button class="btn btn-violet btn-sm" id="btn-double" data-action="double"' + (canDouble ? '' : ' disabled') + '>' + (lr.doubled ? '✓ تمت المضاعفة' : '🎬 ضاعف ×2') + '</button>' +
          '<button class="btn btn-mint btn-sm" data-action="share">📤 مشاركة</button>' +
        '</div>' +
        '<div class="row-2">' +
          '<button class="btn btn-ghost btn-sm" data-action="quit">🏠 القائمة</button>' +
          '<button class="btn btn-ghost btn-sm" data-action="open-worlds">🗺️ العوالم</button>' +
        '</div>' +
      '</div>';
    openModal(html, { dismissible: false });
    if (Ads && Ads.maybeInterstitial) Ads.maybeInterstitial(function () {});
  }

  function saveName() {
    var input = $('name-input');
    if (!input) return;
    var name = String(input.value || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
    if (!name) { toast('اكتب اسمك أولاً'); input.focus(); return; }
    save.name = name;
    save.flags.nameAsked = true;
    if (lastRun && lastRun.rankId) LB.renameEntry(save, lastRun.rankId, name);
    persist();
    var box = $('name-box');
    if (box && box.parentNode) box.parentNode.removeChild(box);
    // refresh the rank hint inside the open modal
    var board = LB.boardToday(today, save.name, save.daily.date === today ? save.daily.best : 0);
    var line = currentModal ? currentModal.querySelector('.rank-line') : null;
    if (line) line.textContent = LB.hint(board).text;
    Audio.play('coin');
    toast('أهلاً ' + name + '! نتيجتك محفوظة');
    renderRanks();
    renderHome();
    if (pendingOnlineStats) {
      var ps = pendingOnlineStats;
      pendingOnlineStats = null;
      submitOnlineScore(ps);
    }
  }

  function doubleCoins() {
    if (!lastRun || lastRun.doubled || lastRun.coins <= 0) return;
    var btn = $('btn-double');
    if (btn) btn.disabled = true;
    Ads.showRewarded(function (ok) {
      if (!ok) {
        if (btn) btn.disabled = false;
        toast('لم يكتمل الإعلان — حاول مجدداً');
        return;
      }
      if (!lastRun || lastRun.doubled) return;
      lastRun.doubled = true;
      save.coins = Math.max(0, save.coins + lastRun.coins);
      save.totalCoins = Math.max(0, save.totalCoins + lastRun.coins);
      persist();
      Audio.play('gift');
      vibrate(25);
      toast('+' + fmt(lastRun.coins) + ' عملة إضافية 🪙');
      var b = $('btn-double');
      if (b) { b.disabled = true; b.textContent = '✓ تمت المضاعفة'; }
      updateCoinsUI();
      renderHome();
    });
  }

  /* ---------- pause modal ---------- */
  function openPauseModal() {
    var score = Game.run ? Game.run.score : 0;
    var html = '' +
      '<h3>إيقاف مؤقت</h3>' +
      '<p class="modal-sub">النقاط الحالية: <b>' + fmt(score) + '</b></p>' +
      '<div class="modal-actions">' +
        '<button class="btn btn-primary btn-full" data-action="resume">▶ متابعة</button>' +
        '<div class="row-2">' +
          '<button class="btn btn-ghost btn-sm" data-action="restart">🔁 إعادة</button>' +
          '<button class="btn btn-ghost btn-sm" data-action="quit">🚪 خروج</button>' +
        '</div>' +
      '</div>';
    openModal(html, { dismissible: true });
  }

  /* ---------- share ---------- */
  function shareData() {
    var lr = lastRun || { score: save.best, coins: 0, newBest: false };
    var board = LB.boardToday(today, save.name, save.daily.date === today ? save.daily.best : 0);
    var h = LB.hint(board);
    var rankText = h.rank ? ('مركزي اليوم: ' + h.rank + ' من ' + h.total + ' — ' + h.text) : '';
    return {
      name: save.name || 'لاعب',
      score: lr.score,
      best: save.best,
      coins: lr.coins,
      isNewBest: !!lr.newBest,
      rankText: rankText,
      avatarDef: Shop.equippedDef(save, 'chars'),
      url: C.URL,
      qrImg: qrImg
    };
  }

  function openShareModal() {
    var data = shareData();
    var canvas;
    try { canvas = Share.buildCard(data); } catch (e) { toast('تعذر إنشاء بطاقة المشاركة'); return; }
    Share.canvasToBlob(canvas, function (blob) {
      if (!blob) { toast('تعذر إنشاء الصورة'); return; }
      var url = URL.createObjectURL(blob);
      shareState = { blob: blob, url: url, data: data, canvas: canvas };
      if (screenState.name !== 'share') {
        if (!State.go(screenState, 'share')) { screenState.prev = screenState.name; screenState.name = 'share'; }
      }
      var canNative = false;
      try {
        if (navigator.share && navigator.canShare && window.File) {
          canNative = navigator.canShare({ files: [new File([blob], 'qafza-result.png', { type: 'image/png' })] });
        }
      } catch (e) { canNative = false; }
      var html = '' +
        '<h3>نتيجتك جاهزة!</h3>' +
        '<p class="modal-sub">شاركها مع أصدقائك — اضغط مطولاً على الصورة لحفظها</p>' +
        '<img class="share-img" src="' + url + '" alt="بطاقة نتيجة قفزة">' +
        '<div class="modal-actions">' +
          (canNative ? '<button class="btn btn-primary btn-full" data-action="share-native">📤 مشاركة</button>' : '') +
          '<div class="row-2">' +
            '<button class="btn btn-mint btn-sm" data-action="share-download">⬇️ حفظ الصورة</button>' +
            '<button class="btn btn-violet btn-sm" data-action="share-copy">📋 نسخ النص</button>' +
          '</div>' +
          '<button class="btn btn-ghost btn-sm" data-action="share-back">رجوع</button>' +
        '</div>';
      openModal(html, { dismissible: true });
    });
  }

  function nativeShare() {
    if (!shareState) return;
    try {
      var file = new File([shareState.blob], 'qafza-result.png', { type: 'image/png' });
      navigator.share({ files: [file], title: 'نتيجتي في قفزة', text: Share.resultText(shareState.data) }).then(function () {
        toast('تم فتح المشاركة');
      }).catch(function (err) {
        if (err && err.name === 'AbortError') return;
        toast('المشاركة غير متاحة هنا — احفظ الصورة أو انسخ النص');
      });
    } catch (e) { toast('المشاركة غير متاحة هنا'); }
  }

  function downloadShare() {
    if (!shareState) return;
    try {
      var a = document.createElement('a');
      a.href = shareState.url;
      a.download = 'qafza-result.png';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { if (a.parentNode) a.parentNode.removeChild(a); }, 100);
      toast('إن لم يبدأ التنزيل، اضغط مطولاً على الصورة');
    } catch (e) { toast('اضغط مطولاً على الصورة لحفظها'); }
  }

  function copyShareText() {
    var text = Share.resultText((shareState && shareState.data) || shareData());
    var done = function () { toast('تم نسخ النص ✓'); };
    var fail = function () { toast('انسخ النص يدوياً: ' + text); };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(function () { legacyCopy(text) ? done() : fail(); });
      } else {
        legacyCopy(text) ? done() : fail();
      }
    } catch (e) { legacyCopy(text) ? done() : fail(); }
  }

  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }

  /* ---------- daily gift ---------- */
  function expectedStreakCount() {
    var st = save.streak || { lastDay: '', count: 0 };
    var todayNum = M.dayNum(today);
    var lastNum = M.dayNum(st.lastDay);
    if (lastNum !== null && todayNum - lastNum === 1) return Math.max(1, st.count) + 1;
    if (lastNum !== null && todayNum - lastNum === 0) return Math.max(1, st.count);
    return 1;
  }

  function openGiftModal() {
    var avail = M.giftAvailable(save, today);
    if (!avail) {
      toast('استلمت هدية اليوم — عُد غداً 🌙');
      return;
    }
    var res = M.claimGift(save, today);
    if (!res.ok) { toast('استلمت هدية اليوم — عُد غداً 🌙'); return; }
    persist();
    Audio.play('gift');
    vibrate([15, 30, 15]);
    updateCoinsUI();
    renderHome();
    renderMissions();
    var html = '' +
      '<h3>هدية اليوم 🎁</h3>' +
      '<div class="gift-big">🎁</div>' +
      '<div class="gift-amount">+' + fmt(res.coins) + ' عملة</div>' +
      '<p class="modal-sub">سلسلة ' + res.count + ' ' + dayWord(res.count) + ' — عُد غداً لتكمل السلسلة!</p>' +
      '<button class="btn btn-primary btn-full" data-action="close-modal">رائع!</button>';
    openModal(html, { dismissible: true });
  }

  function claimMission(idx) {
    var res = M.claim(save, idx);
    if (res.ok) {
      persist();
      Audio.play('gift');
      vibrate(20);
      toast('+' + res.reward + ' عملة 🪙');
      renderMissions();
      renderHome();
      updateCoinsUI();
    } else if (res.reason === 'not_done') {
      toast('المهمة لم تكتمل بعد');
    }
  }

  /* ---------- shop ---------- */
  function buyItem(kind, id) {
    var res = Shop.buy(save, kind, id);
    if (res.ok) {
      Shop.equip(save, kind, id);
      persist();
      Audio.play('buy');
      vibrate(20);
      toast('تم الشراء والتفعيل ✓');
      renderShop();
      renderHome();
      updateCoinsUI();
      if (!document.body.classList.contains('playing')) Game.setIdle(idleOpts());
    } else if (res.reason === 'poor') {
      Audio.play('error');
      toast('تحتاج ' + fmt(res.cost - res.coins) + ' عملة إضافية');
    } else if (res.reason === 'owned') {
      equipItem(kind, id);
    } else {
      Audio.play('error');
    }
  }

  function equipItem(kind, id) {
    var res = Shop.equip(save, kind, id);
    if (res.ok) {
      persist();
      Audio.play('click');
      toast('تم التفعيل ✓');
      renderShop();
      renderHome();
      if (!document.body.classList.contains('playing')) Game.setIdle(idleOpts());
    }
  }

  function paintPreview(canvas, kind, item) {
    var size = 92;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (kind === 'chars') {
      Art.drawCharacter(ctx, size / 2, size / 2 + 8, 25, item, { t: 0.5, running: false, smile: true, grounded: true });
    } else if (kind === 'trails') {
      if (item.id === 'none') {
        ctx.fillStyle = 'rgba(120,110,150,.5)';
        ctx.font = '700 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('بدون', size / 2, size / 2 + 4);
        return;
      }
      for (var i = 0; i < 7; i++) {
        var a = (i / 6) * Math.PI * 0.9 - 0.45 * Math.PI;
        var r = 22 + i * 4.5;
        var x = size / 2 + Math.cos(a) * r * 0.9;
        var y = size / 2 + 10 - Math.sin(a) * 16 - i * 3;
        ctx.globalAlpha = 0.25 + (i / 6) * 0.75;
        ctx.fillStyle = item.color === 'rainbow' ? 'hsl(' + (i * 50) + ',95%,60%)' : item.color;
        ctx.beginPath();
        ctx.arc(x, y, 2 + i * 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  /* ---------- rendering ---------- */
  function updateCoinsUI() {
    var els = document.querySelectorAll('[data-bind="coins"]');
    for (var i = 0; i < els.length; i++) els[i].textContent = fmt(save.coins);
    var hc = $('home-coins'); if (hc) hc.textContent = fmt(save.coins);
  }

  function renderHome() {
    updateCoinsUI();
    var hb = $('home-best'); if (hb) hb.textContent = fmt(save.best);
    var ht = $('home-timed'); if (ht) ht.textContent = fmt(save.timedBest || 0);
    var hs = $('home-streak'); if (hs) hs.textContent = fmt(save.streak.count || 0);
    var hw = $('home-worlds'); if (hw) hw.textContent = save.unlockedWorlds + '/' + C.WORLDS.length;
    var doneCount = M.countDoneToday(save.missions.items);
    var hm = $('home-missions'); if (hm) hm.textContent = doneCount + '/3';
    var hsh = $('home-shop'); if (hsh) hsh.textContent = Shop.equippedDef(save, 'chars').name;
    var gift = $('btn-gift');
    if (gift) gift.classList.toggle('hidden', !M.giftAvailable(save, today));
    var board = LB.boardToday(today, save.name, save.daily.date === today ? save.daily.best : 0);
    var hint = LB.hint(board);
    var hr = $('home-ranks'); if (hr) hr.textContent = hint.rank ? ('#' + hint.rank) : '—';
    var hrh = $('home-rank-hint'); if (hrh) hrh.textContent = hint.text;
    renderSettings();
    renderMissions();
  }

  function renderWorlds() {
    var grid = $('worlds-grid');
    if (!grid) return;
    grid.innerHTML = '';
    C.WORLDS.forEach(function (w, i) {
      var unlocked = i < save.unlockedWorlds;
      var done = !!save.worldDone[i];
      var best = save.worldBest[i] || 0;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'world-card' + (unlocked ? '' : ' locked') + (done ? ' done' : '');
      btn.setAttribute('data-action', 'select-world');
      btn.setAttribute('data-idx', String(i));
      btn.style.background = 'linear-gradient(160deg,' + w.sky[0] + ',' + w.sky[1] + ')';
      var badge = !unlocked ? '🔒' : (done ? '✓' : '▶');
      var meta = unlocked
        ? ('الهدف: ' + fmt(w.goal) + ' نقطة' + (best ? ' • أفضل: ' + fmt(best) : ''))
        : ('أكمل «' + C.WORLDS[i - 1].name + '» أولاً');
      btn.innerHTML = '<span class="w-badge">' + badge + '</span>' +
        '<span class="w-emoji">' + w.emoji + '</span>' +
        '<span><span class="w-name">' + esc(w.name) + '</span><br><span class="w-meta">' + esc(meta) + '</span></span>';
      btn.setAttribute('aria-label', w.name + (unlocked ? '' : ' (مقفل)'));
      grid.appendChild(btn);
    });
  }

  function renderMissions() {
    M.ensureDay(save, today);
    var sc = $('streak-card');
    if (sc) {
      var count = save.streak.count || 0;
      var avail = M.giftAvailable(save, today);
      var preview = M.giftAmount(expectedStreakCount());
      sc.innerHTML = '<div class="s-info">' +
        '<div class="s-big">🔥 سلسلة ' + count + ' ' + dayWord(count) + '</div>' +
        '<div class="s-sub">' + (avail ? 'هدية اليوم جاهزة: ' + preview + ' عملة' : 'استلمت هدية اليوم — عُد غداً') + '</div>' +
        '</div>' +
        (avail ? '<button class="btn" data-action="gift">🎁 استلم</button>' : '<span style="font-weight:900;font-size:20px">✓</span>');
    }
    var list = $('missions-list');
    if (!list) return;
    list.innerHTML = '';
    save.missions.items.forEach(function (it, idx) {
      var row = document.createElement('div');
      row.className = 'mission-row' + (M.isDone(it) ? ' done' : '') + (it.claimed ? ' claimed' : '');
      var pct = Math.min(100, Math.round((it.progress / it.goal) * 100));
      var action = it.claimed
        ? '<span class="owned-tag">✓ تم</span>'
        : (M.isDone(it)
          ? '<button class="btn btn-mint btn-sm" data-action="claim-mission" data-idx="' + idx + '">استلم</button>'
          : '<span class="pending-tag">جارٍ…</span>');
      row.innerHTML = '<div class="mission-info">' +
        '<div class="mission-name">' + esc(M.missionText(it)) + '</div>' +
        '<div class="mission-bar"><i style="width:' + pct + '%"></i></div>' +
        '<div class="mission-meta"><span>' + fmt(Math.min(it.progress, it.goal)) + ' / ' + fmt(it.goal) + '</span><span>🪙 ' + fmt(it.reward) + '</span></div>' +
        '</div>' + action;
      list.appendChild(row);
    });
  }

  function renderShop() {
    var tabs = $('shop-tabs');
    if (tabs) {
      var btns = tabs.querySelectorAll('.tab');
      for (var i = 0; i < btns.length; i++) btns[i].classList.toggle('active', btns[i].getAttribute('data-tab') === activeTab);
    }
    var grid = $('shop-grid');
    if (!grid) return;
    grid.innerHTML = '';
    var items = activeTab === 'chars' ? C.CHARS : activeTab === 'themes' ? C.THEMES : C.TRAILS;
    var equipped = Shop.equippedDef(save, activeTab);
    items.forEach(function (item) {
      var owned = Shop.owns(save, activeTab, item.id);
      var isEq = equipped && equipped.id === item.id;
      var card = document.createElement('div');
      card.className = 'shop-item' + (isEq ? ' selected' : '');
      var preview;
      if (activeTab === 'themes') {
        var pal = item.palette || C.WORLDS[0];
        preview = document.createElement('div');
        preview.className = 'theme-preview';
        preview.style.background = 'linear-gradient(180deg,' + pal.sky[0] + ',' + pal.sky[1] + ')';
        preview.innerHTML = '<span>' + (item.palette ? '🎨' : '🔄') + '</span>';
      } else {
        preview = document.createElement('canvas');
        preview.setAttribute('aria-hidden', 'true');
      }
      var btnHtml;
      if (!owned) {
        var poor = save.coins < item.cost;
        btnHtml = '<button class="btn ' + (poor ? 'btn-ghost' : 'btn-violet') + ' btn-sm btn-full" data-action="buy" data-kind="' + activeTab + '" data-id="' + item.id + '"' + (poor ? ' disabled' : '') + '>🪙 ' + fmt(item.cost) + '</button>';
      } else if (isEq) {
        btnHtml = '<span class="owned-tag">✓ مُستخدم</span>';
      } else {
        btnHtml = '<button class="btn btn-mint btn-sm btn-full" data-action="equip" data-kind="' + activeTab + '" data-id="' + item.id + '">استخدام</button>';
      }
      card.innerHTML = '<div class="shop-preview-slot"></div>' +
        '<div class="shop-name">' + esc(item.name) + '</div>' +
        '<div class="shop-desc">' + esc(item.desc || '') + '</div>' +
        btnHtml;
      var slot = card.querySelector('.shop-preview-slot');
      slot.parentNode.replaceChild(preview, slot);
      grid.appendChild(card);
      if (activeTab !== 'themes') paintPreview(preview, activeTab, item);
    });
  }

  function renderRanks() {
    var hintEl = $('ranks-hint');
    var listEl = $('ranks-list');
    var allEl = $('alltime-list');
    var board = LB.boardToday(today, save.name, save.daily.date === today ? save.daily.best : 0);
    if (hintEl) hintEl.textContent = LB.hint(board).text;
    renderOnline();
    if (listEl) {
      listEl.innerHTML = '';
      board.rows.forEach(function (r, i) {
        var row = document.createElement('div');
        row.className = 'rank-row' + (r.isYou ? ' you' : '');
        var medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : String(i + 1);
        row.innerHTML = '<span class="rank-num">' + medal + '</span>' +
          '<span class="rank-dot" style="background:' + esc(r.color || '#999') + '"></span>' +
          '<span class="rank-name">' + esc(r.name) + (r.isYou ? ' (أنت)' : '') + '</span>' +
          '<span class="rank-score">' + fmt(r.score) + '</span>';
        listEl.appendChild(row);
      });
    }
    if (allEl) {
      allEl.innerHTML = '';
      if (!save.ranks.length) {
        allEl.innerHTML = '<div class="empty-note">لا نتائج بعد — العب أول جولة!</div>';
      } else {
        save.ranks.forEach(function (r, i) {
          var row = document.createElement('div');
          row.className = 'rank-row';
          row.innerHTML = '<span class="rank-num">' + (i + 1) + '</span>' +
            '<span class="rank-name">' + esc(r.name) + '</span>' +
            '<span class="rank-score">' + fmt(r.score) + '</span>';
          allEl.appendChild(row);
        });
      }
    }
  }

  function renderSettings() {
    var soundBtn = $('toggle-sound');
    if (soundBtn) {
      soundBtn.classList.toggle('on', !!save.settings.sound);
      soundBtn.textContent = save.settings.sound ? 'مفعّل' : 'متوقف';
      soundBtn.setAttribute('aria-pressed', save.settings.sound ? 'true' : 'false');
    }
    var hapBtn = $('toggle-haptics');
    if (hapBtn) {
      hapBtn.classList.toggle('on', !!save.settings.haptics);
      hapBtn.textContent = save.settings.haptics ? 'مفعّل' : 'متوقف';
      hapBtn.setAttribute('aria-pressed', save.settings.haptics ? 'true' : 'false');
    }
    var seg = $('theme-seg');
    if (seg) {
      var bs = seg.querySelectorAll('.seg-btn');
      for (var i = 0; i < bs.length; i++) {
        bs[i].classList.toggle('active', bs[i].getAttribute('data-theme') === save.settings.theme);
      }
    }
  }

  /* ---------- howto / privacy / reset ---------- */
  function openPrivacy() {
    var html = '' +
      '<h3>🔒 الخصوصية</h3>' +
      '<p class="modal-sub">قفزة لا تجمع أي بيانات شخصية: لا حسابات، لا تتبّع، ولا أذونات خاصة.</p>' +
      '<ul class="howto-list">' +
        '<li><b>📱</b><span>كل تقدّمك (الاسم، النقاط، المشتريات) محفوظ في متصفحك فقط.</span></li>' +
        '<li><b>🌍</b><span>عند وجود اتصال فقط يُرسل اسمك المستعار ورقمك ووقت الجولة إلى لوحة الصدارة المشتركة — بلا أي معرّف شخصي.</span></li>' +
        '<li><b>🎬</b><span>الإعلانات تُعرض عبر شبكة GameMonetize: إعلان مكافئ اختياري فقط عند ضغطك على «ضاعف ×2»، وإعلان بيني عند نهاية الجولة. لا إعلان قبل أول تفاعل ولا أثناء اللعب، ولا تُعرض إعلانات إن تعذّر تحميل الشبكة (تعمل اللعبة كاملة بلا إنترنت).</span></li>' +
        '<li><b>🛡️</b><span>شبكة الإعلان قد تستعمل معرّفات جهازها وفق سياسة الخصوصية الخاصة بها؛ نحن لا نرسل لها اسمك ولا بياناتك.</span></li>' +
      '</ul>' +
      '<div class="modal-actions"><button class="btn btn-primary btn-full" data-action="close-modal">تمام</button></div>';
    openModal(html, { dismissible: true });
  }

  function openHowto() {
    markHowtoSeen();
    var html = '' +
      '<h3>كيف تلعب؟</h3>' +
      '<ul class="howto-list">' +
        '<li><b>👆</b><span>اضغط في أي مكان على الشاشة (أو زر المسافة) لتقفز فوق العقبات.</span></li>' +
        '<li><b>🪙</b><span>اجمع العملات أثناء القفز واستبدلها بشخصيات وثيمات وآثار من المتجر.</span></li>' +
        '<li><b>🐦</b><span>الطيور تطير عالياً — ابقَ على الأرض ولا تقفز تحتها.</span></li>' +
        '<li><b>🎯</b><span>أكمل هدف كل عالم لتفتح العالم التالي، أو العب بلا نهاية.</span></li>' +
        '<li><b>🎁</b><span>لكل يوم ٣ مهام وهدية وسلسلة أيام — لا تكسر السلسلة!</span></li>' +
      '</ul>' +
      '<div class="modal-actions"><button class="btn btn-primary btn-full" data-action="close-modal">يلا نبدأ!</button></div>';
    openModal(html, { dismissible: true });
  }

  function markHowtoSeen() {
    if (!save.flags.seenHowto) {
      save.flags.seenHowto = true;
      persist();
    }
  }

  function openResetConfirm() {
    var html = '' +
      '<h3>مسح كل التقدم؟</h3>' +
      '<p class="modal-sub">سيُحذف الاسم والعملات والعوالم والمهام وكل شيء. لا يمكن التراجع.</p>' +
      '<div class="modal-actions">' +
        '<button class="btn btn-danger btn-full" data-action="confirm-reset">نعم، امسح كل شيء</button>' +
        '<button class="btn btn-ghost btn-full" data-action="close-modal">إلغاء</button>' +
      '</div>';
    openModal(html, { dismissible: true });
  }

  function resetSave() {
    store.remove(C.STORAGE_KEY);
    save = S.defaultSave();
    save.created = Date.now();
    today = M.dateKey(new Date());
    ensureTodayState();
    persist();
    Game.setIdle(idleOpts());
    Game.time = 0;
    Audio.setEnabled(save.settings.sound);
    applyTheme();
    renderAll();
    goHome();
    Audio.play('click');
    toast('بدأنا من جديد — بالتوفيق!');
  }

  /* ---------- actions ---------- */
  function handleAction(act, el) {
    switch (act) {
      case 'play-endless': startRun('endless', 0); break;
      case 'play-timed': startRun('timed', 0); break;
      case 'refresh-online': Audio.play('click'); refreshOnline(); break;
      case 'open-privacy': openPrivacy(); break;
      case 'open-worlds':
        if (screenState.name === 'gameover') State.go(screenState, 'worlds');
        else if (screenState.name === 'home') State.go(screenState, 'worlds');
        closeAllModals(); leavePlay(); showScreenDom('worlds'); renderWorlds(); Audio.play('click');
        break;
      case 'open-missions': showScreen('missions'); Audio.play('click'); break;
      case 'open-shop':
        if (screenState.name === 'home') State.go(screenState, 'shop');
        else if (screenState.name === 'gameover') State.go(screenState, 'shop');
        closeAllModals(); leavePlay(); showScreenDom('shop'); renderShop(); Audio.play('click');
        break;
      case 'open-ranks':
        if (screenState.name === 'home') State.go(screenState, 'ranks');
        else if (screenState.name === 'gameover') State.go(screenState, 'ranks');
        closeAllModals(); leavePlay(); showScreenDom('ranks'); renderRanks(); refreshOnline(); Audio.play('click');
        break;
      case 'open-settings': showScreen('settings'); Audio.play('click'); break;
      case 'go-home': goHome(); Audio.play('click'); break;
      case 'pause': pauseGame(); break;
      case 'resume': resumeGame(); break;
      case 'restart': {
        var rr = Game.run;
        var rmode = lastRun ? lastRun.mode : (rr ? rr.mode : 'endless');
        var rworld = lastRun ? (lastRun.worldIdx || 0) : (rr ? rr.worldIdx : 0);
        startRun(rmode, rworld);
        break;
      }
      case 'quit': goHome(); break;
      case 'gift': openGiftModal(); break;
      case 'claim-mission': claimMission(parseInt(el.getAttribute('data-idx'), 10)); break;
      case 'shop-tab':
        activeTab = el.getAttribute('data-tab');
        Audio.play('click');
        renderShop();
        break;
      case 'buy': buyItem(el.getAttribute('data-kind'), el.getAttribute('data-id')); break;
      case 'equip': equipItem(el.getAttribute('data-kind'), el.getAttribute('data-id')); break;
      case 'select-world': {
        var idx = parseInt(el.getAttribute('data-idx'), 10);
        if (isNaN(idx) || idx < 0 || idx >= C.WORLDS.length) break;
        if (idx >= save.unlockedWorlds) {
          Audio.play('error');
          toast('أكمل «' + C.WORLDS[Math.max(0, idx - 1)].name + '» أولاً لفتح هذا العالم');
        } else {
          startRun('world', idx);
        }
        break;
      }
      case 'share': openShareModal(); break;
      case 'share-native': nativeShare(); break;
      case 'share-download': downloadShare(); break;
      case 'share-copy': copyShareText(); break;
      case 'share-back': dismissModal(); break;
      case 'double': doubleCoins(); break;
      case 'save-name': saveName(); break;
      case 'toggle-sound':
        save.settings.sound = !save.settings.sound;
        Audio.setEnabled(save.settings.sound);
        if (save.settings.sound) Audio.play('click');
        persist();
        renderSettings();
        break;
      case 'toggle-haptics':
        save.settings.haptics = !save.settings.haptics;
        persist();
        renderSettings();
        if (save.settings.haptics) vibrate(15);
        break;
      case 'set-theme':
        save.settings.theme = el.getAttribute('data-theme') || 'auto';
        persist();
        applyTheme();
        renderSettings();
        break;
      case 'open-howto': openHowto(); break;
      case 'reset-save': openResetConfirm(); break;
      case 'confirm-reset': resetSave(); break;
      case 'close-modal':
        markHowtoSeen();
        dismissModal();
        break;
      default: break;
    }
  }

  function bindGlobal() {
    document.addEventListener('click', function (e) {
      var el = e.target && e.target.closest ? e.target.closest('[data-action]') : null;
      if (!el) return;
      if (el.disabled) return;
      handleAction(el.getAttribute('data-action'), el);
    });

    var unlockOnce = function () {
      Audio.unlock();
      document.removeEventListener('pointerdown', unlockOnce);
      document.removeEventListener('touchstart', unlockOnce);
      document.removeEventListener('keydown', unlockOnce);
    };
    document.addEventListener('pointerdown', unlockOnce, { passive: true });
    document.addEventListener('touchstart', unlockOnce, { passive: true });
    document.addEventListener('keydown', unlockOnce);

    document.addEventListener('keydown', function (e) {
      var t = e.target;
      if (t && t.id === 'name-input' && e.key === 'Enter') {
        e.preventDefault();
        saveName();
      }
    });

    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) refreshDay();
    });
    window.addEventListener('focus', refreshDay);

    if (window.matchMedia) {
      try {
        var mq = window.matchMedia('(prefers-color-scheme: dark)');
        if (mq.addEventListener) mq.addEventListener('change', applyTheme);
        else if (mq.addListener) mq.addListener(applyTheme);
      } catch (e) {}
    }
  }

  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    var proto = location.protocol;
    if (proto !== 'https:' && proto !== 'http:') return;
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').then(function (reg) {
        reg.addEventListener('updatefound', function () {
          var nw = reg.installing;
          if (!nw) return;
          nw.addEventListener('statechange', function () {
            if (nw.state === 'installed' && navigator.serviceWorker.controller) {
              toast('يتوفر تحديث — أعد فتح اللعبة');
            }
          });
        });
      }).catch(function () {});
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

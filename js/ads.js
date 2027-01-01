/* قفزة — ad slots behind a flag.
 *
 * Everything is off by default: no network, no third-party script, game fully playable.
 * To turn real ads on, set window.QAdsConfig BEFORE this file loads (see index.html + docs/ADS-AND-PORTALS.md):
 *
 *   window.QAdsConfig = {
 *     enabled: true,
 *     provider: 'gamemonetize' | 'playgama' | 'gamedistribution',
 *     gameId: 'YOUR_GAME_ID',
 *     interstitial: true,          // optional interstitial on game over (off by default)
 *     interstitialEveryRuns: 3,    // optional, default 3
 *     minGapSeconds: 180           // optional, default 180s between interstitials
 *   };
 *
 * The matching SDK script is injected only when enabled + provider + gameId are all set.
 * It is preloaded at boot so a rewarded ad can be requested straight from the tap.
 * With no network configured (or when the SDK is blocked/offline), the rewarded
 * "double coins" button falls back to a local placeholder (no request) and the
 * interstitial is skipped, so the game behaves the same offline.
 */
(function (root) {
  'use strict';
  var C = root.QConfig || (typeof require === 'function' ? require('./config.js') : null);
  var PLACEHOLDER_MS = 1400;
  var REWARD_TIMEOUT_MS = 90000;
  var INTERSTITIAL_TIMEOUT_MS = 45000;

  var state = {
    loadingCbs: null,
    sdkLoadedFor: '',
    sdkFailedFor: '',
    sdkReady: false,
    adPlaying: false,
    rewardedFlag: false,
    interstitialRuns: 0,
    lastInterstitialAt: 0,
    lastRewardedResult: null
  };

  function cfg() {
    var c = root.QAdsConfig || {};
    var every = parseInt(c.interstitialEveryRuns, 10);
    var gap = parseFloat(c.minGapSeconds);
    var ph = parseFloat(c.placeholderMs);
    return {
      enabled: c.enabled === true,
      provider: typeof c.provider === 'string' ? c.provider : '',
      gameId: c.gameId ? String(c.gameId) : (c.siteId ? String(c.siteId) : (c.appId ? String(c.appId) : '')),
      interstitial: c.interstitial === true,
      every: (isFinite(every) && every > 0) ? Math.floor(every) : 3,
      minGapMs: (isFinite(gap) && gap >= 0) ? gap * 1000 : 180000,
      placeholderMs: (isFinite(ph) && ph >= 0) ? ph : PLACEHOLDER_MS
    };
  }
  function sdkUrlFor(provider) {
    var map = (C && C.AD_SDKS) || {};
    return map[provider] || '';
  }
  function isLive() {
    var c = cfg();
    return !!(c.enabled && c.provider && c.gameId && sdkUrlFor(c.provider));
  }
  function providerReady() {
    var c = cfg();
    if (!c.enabled) return false;
    if (c.provider === 'gamemonetize') return !!(root.sdk && (typeof root.sdk.showRewarded === 'function' || typeof root.sdk.showBanner === 'function'));
    if (c.provider === 'playgama') return !!(root.bridge && root.bridge.advertisement);
    if (c.provider === 'gamedistribution') return !!(root.gdsdk && typeof root.gdsdk.showAd === 'function');
    return false;
  }

  /* ---------- placeholder (no network) ---------- */
  function overlay() {
    if (typeof document === 'undefined') return null;
    var el = document.getElementById('ad-overlay');
    if (!el) {
      el = document.createElement('div');
      el.id = 'ad-overlay';
      el.className = 'ad-overlay hidden';
      el.innerHTML = '<div class="ad-box"><div class="ad-spinner"></div><b>مساحة إعلان مكافأة</b><small>نسخة تجريبية — سيُستبدل بإعلان حقيقي لاحقاً</small></div>';
      if (document.body) document.body.appendChild(el);
    }
    return el;
  }
  function showPlaceholder(done) {
    var el = overlay();
    if (!el) { done(true); return; }
    el.classList.remove('hidden');
    var finished = false;
    var finish = function () {
      if (finished) return;
      finished = true;
      if (el.classList) el.classList.add('hidden');
      done(true);
    };
    setTimeout(finish, cfg().placeholderMs);
  }

  /* ---------- SDK loading (only when enabled + provider + gameId) ---------- */
  /* Pause/mute hooks around an ad (GameMonetize docs: SDK_GAME_PAUSE / SDK_GAME_START). */
  function setAdPlaying(on) {
    state.adPlaying = !!on;
    var A = root.QAudio;
    if (A && typeof A.setAdMuted === 'function') { try { A.setAdMuted(state.adPlaying); } catch (e) {} }
    var hook = state.adPlaying ? root.__qAdsOnPause : root.__qAdsOnResume;
    if (typeof hook === 'function') { try { hook(); } catch (e) {} }
  }
  function onSdkEvent(ev) {
    var name = ev && ev.name;
    if (name === 'SDK_READY') state.sdkReady = true;
    if (name === 'SDK_ERROR') state.sdkReady = false;
    if (name === 'SDK_GAME_PAUSE') setAdPlaying(true);
    if (name === 'SDK_GAME_START') setAdPlaying(false);
    if (name === 'SDK_REWARDED_WATCH_COMPLETE' || name === 'SDK_REWARDED_GRANTED') state.rewardedFlag = true;
    if (name === 'SDK_REWARDED_SKIPPED') state.rewardedFlag = false;
  }
  function ensureSdk(cb) {
    var c = cfg();
    if (!isLive()) { cb(false); return; }
    if (state.sdkLoadedFor === c.provider) { cb(true); return; }
    if (state.sdkFailedFor === c.provider) { cb(false); return; }
    if (typeof document === 'undefined' || !document.createElement) { cb(false); return; }
    if (state.loadingCbs) { state.loadingCbs.push(cb); return; }
    state.loadingCbs = [cb];

    if (c.provider === 'gamemonetize') {
      root.SDK_OPTIONS = root.SDK_OPTIONS || {};
      root.SDK_OPTIONS.gameId = c.gameId;
      root.SDK_OPTIONS.onEvent = onSdkEvent;
    } else if (c.provider === 'gamedistribution') {
      root.GD_OPTIONS = root.GD_OPTIONS || {};
      root.GD_OPTIONS.gameId = c.gameId;
      root.GD_OPTIONS.onEvent = onSdkEvent;
    }

    var finish = function (ok) {
      var cbs = state.loadingCbs || [];
      state.loadingCbs = null;
      if (ok) {
        state.sdkLoadedFor = c.provider;
        if (c.provider === 'playgama' && root.bridge && typeof root.bridge.initialize === 'function' && !root.__qAdsBridgeInit) {
          root.__qAdsBridgeInit = true;
          try {
            var pr = root.bridge.initialize();
            if (pr && typeof pr.catch === 'function') pr.catch(function () {});
          } catch (e) {}
        }
      }
      for (var i = 0; i < cbs.length; i++) { try { cbs[i](ok); } catch (e) {} }
    };
    var s = document.createElement('script');
    s.src = sdkUrlFor(c.provider);
    s.async = true;
    s.id = (c.provider === 'gamemonetize') ? 'gamemonetize-sdk' : 'qads-sdk-' + c.provider;
    s.onload = function () { finish(true); };
    s.onerror = function () { state.sdkFailedFor = c.provider; state.sdkReady = false; finish(false); };
    (document.head || document.documentElement || document.body).appendChild(s);
  }

  /* ---------- rewarded ---------- */
  function once(cb) {
    var called = false;
    return function (v) { if (called) return; called = true; cb(v); };
  }
  function sdkRewarded(done) {
    var c = cfg();
    done = once(done);
    var guard = setTimeout(function () { done(false); }, REWARD_TIMEOUT_MS);
    var finish = function (v) { clearTimeout(guard); done(!!v); };

    if (c.provider === 'gamemonetize') {
      if (!root.sdk || typeof root.sdk.showRewarded !== 'function') { finish(false); return; }
      try {
        Promise.resolve(root.sdk.showRewarded()).then(function (res) {
          var ok = typeof res === 'boolean' ? res : !!(res && (res.rewarded || res.completed || res.reason === 'completed'));
          state.lastRewardedResult = res;
          finish(ok);
        }).catch(function () { finish(false); });
      } catch (e) { finish(false); }
      return;
    }
    if (c.provider === 'playgama') {
      var adv = root.bridge && root.bridge.advertisement;
      if (!adv || typeof adv.showRewarded !== 'function') { finish(false); return; }
      var settled = false;
      try {
        if (typeof adv.on === 'function' && root.bridge.EVENT_NAME) {
          var onState = function (st) {
            if (settled) return;
            if (st === 'rewarded') { settled = true; finish(true); }
            else if (st === 'closed' || st === 'failed') { settled = true; finish(false); }
          };
          adv.on(root.bridge.EVENT_NAME.REWARDED_STATE_CHANGED, onState);
        }
        var r = adv.showRewarded('double_coins');
        if (r && typeof r.then === 'function') {
          r.then(function (res) {
            if (settled) return;
            settled = true;
            var ok = res && (res.isRewarded === true || res.rewarded === true || res.state === 'rewarded');
            finish(!!ok);
          }).catch(function () { if (!settled) { settled = true; finish(false); } });
        }
      } catch (e) { finish(false); }
      return;
    }
    if (c.provider === 'gamedistribution') {
      if (!root.gdsdk || typeof root.gdsdk.showAd !== 'function') { finish(false); return; }
      state.rewardedFlag = false;
      try {
        var p = root.gdsdk.showAd('rewarded');
        if (p && typeof p.then === 'function') {
          p.then(function () { finish(state.rewardedFlag === true); }).catch(function () { finish(false); });
        } else {
          setTimeout(function () { finish(state.rewardedFlag === true); }, 500);
        }
      } catch (e) { finish(false); }
      return;
    }
    finish(false);
  }

  function showRewarded(cb) {
    cb = cb || function () {};
    if (!isLive()) { showPlaceholder(cb); return; }
    ensureSdk(function (loaded) {
      // SDK blocked or offline: keep the game playable with the local placeholder.
      if (!loaded || !providerReady()) { showPlaceholder(cb); return; }
      sdkRewarded(cb);
    });
  }

  /* true when the rewarded slot can be offered right now (or when ads are off: local placeholder). */
  function rewardedReady() {
    if (!isLive()) return true;
    var c = cfg();
    if (c.provider === 'gamemonetize') {
      if (!root.sdk) return false;
      if (typeof root.sdk.rewardedReady === 'function') {
        try { return !!root.sdk.rewardedReady(); } catch (e) { return false; }
      }
      return typeof root.sdk.showRewarded === 'function';
    }
    return providerReady();
  }

  /* Load the SDK early (called at boot) so the first rewarded tap stays inside the click handler. */
  function preload(cb) {
    cb = cb || function () {};
    if (!isLive()) { cb(false); return; }
    ensureSdk(cb);
  }

  /* ---------- interstitial (game over slot) ---------- */
  function sdkInterstitial(done) {
    var c = cfg();
    done = once(done);
    var guard = setTimeout(function () { done(false); }, INTERSTITIAL_TIMEOUT_MS);
    var finish = function (v) { clearTimeout(guard); done(!!v); };
    if (c.provider === 'gamemonetize') {
      if (!root.sdk) { finish(false); return; }
      try {
        // Official GameMonetize interstitial slot: showBanner() at a natural break (game over).
        if (typeof root.sdk.showBanner === 'function') { root.sdk.showBanner(); finish(true); }
        else if (typeof root.sdk.showAd === 'function') { Promise.resolve(root.sdk.showAd()).then(function () { finish(true); }).catch(function () { finish(false); }); }
        else finish(false);
      } catch (e) { finish(false); }
      return;
    }
    if (c.provider === 'playgama') {
      var adv = root.bridge && root.bridge.advertisement;
      if (!adv || typeof adv.showInterstitial !== 'function') { finish(false); return; }
      try {
        var r = adv.showInterstitial('game_over');
        if (r && typeof r.then === 'function') r.then(function () { finish(true); }).catch(function () { finish(false); });
        else finish(true);
      } catch (e) { finish(false); }
      return;
    }
    if (c.provider === 'gamedistribution') {
      if (!root.gdsdk || typeof root.gdsdk.showAd !== 'function') { finish(false); return; }
      try {
        var p = root.gdsdk.showAd();
        if (p && typeof p.then === 'function') p.then(function () { finish(true); }).catch(function () { finish(false); });
        else finish(true);
      } catch (e) { finish(false); }
      return;
    }
    finish(false);
  }

  function showInterstitial(cb) {
    cb = cb || function () {};
    if (!isLive()) { cb(false); return; }
    ensureSdk(function (loaded) {
      if (!loaded) { cb(false); return; }
      sdkInterstitial(cb);
    });
  }

  /* Call once per finished run. Shows an interstitial only when the flag is on, after N runs
     and after the minimum gap. Never called when ads are off. */
  function maybeInterstitial(cb, now) {
    cb = cb || function () {};
    var c = cfg();
    if (!isLive() || !c.interstitial) { cb(false); return; }
    state.interstitialRuns++;
    var t = typeof now === 'number' ? now : Date.now();
    if (state.interstitialRuns < c.every) { cb(false); return; }
    if (state.lastInterstitialAt && t - state.lastInterstitialAt < c.minGapMs) { cb(false); return; }
    state.interstitialRuns = 0;
    state.lastInterstitialAt = t;
    showInterstitial(cb);
  }

  var QAds = {
    config: cfg,
    sdkUrlFor: sdkUrlFor,
    isLive: isLive,
    providerReady: providerReady,
    preload: preload,
    rewardedReady: rewardedReady,
    adPlaying: function () { return state.adPlaying; },
    available: function () { return true; },
    showRewarded: showRewarded,
    showInterstitial: showInterstitial,
    maybeInterstitial: maybeInterstitial,
    _handleEvent: function (ev) { onSdkEvent(ev); },
    _reset: function () {
      state.loadingCbs = null; state.sdkLoadedFor = ''; state.sdkFailedFor = '';
      state.sdkReady = false; state.adPlaying = false; state.rewardedFlag = false;
      state.interstitialRuns = 0; state.lastInterstitialAt = 0; state.lastRewardedResult = null;
    }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = QAds;
  root.QAds = QAds;
})(typeof globalThis !== 'undefined' ? globalThis : this);

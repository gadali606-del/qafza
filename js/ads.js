/* قفزة — rewarded ad placeholder.
 *
 * A clean hook for Monetag / GameMonetize / Playgama later:
 *   1) add the network SDK <script> in index.html (see docs/ADS-AND-PORTALS.md)
 *   2) set window.QAdsConfig = { provider: 'gamemonetize' | 'playgama' | 'monetag' }
 *   3) implement the provider branch inside QAds.showRewarded below.
 * Until then, the placeholder shows a short "ad space" overlay and rewards the player.
 */
(function (root) {
  'use strict';

  var PLACEHOLDER_MS = 1400;

  function overlay() {
    if (typeof document === 'undefined') return null;
    var el = document.getElementById('ad-overlay');
    if (!el) {
      el = document.createElement('div');
      el.id = 'ad-overlay';
      el.className = 'ad-overlay hidden';
      el.innerHTML = '<div class="ad-box"><div class="ad-spinner"></div><b>مساحة إعلان مكافأة</b><small>نسخة تجريبية — سيُستبدل بإعلان حقيقي لاحقاً</small></div>';
      document.body.appendChild(el);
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
      el.classList.add('hidden');
      done(true);
    };
    setTimeout(finish, PLACEHOLDER_MS);
  }

  var QAds = {
    provider: null,
    available: function () { return true; },

    /* cb(ok:boolean) — called once */
    showRewarded: function (cb) {
      var cfg = root.QAdsConfig || {};
      var provider = cfg.provider || QAds.provider;

      // --- GameMonetize hook (enable after SDK is loaded and game approved) ---
      if (provider === 'gamemonetize' && root.sdk && typeof root.sdk.showBanner === 'function') {
        // GameMonetize SDK does not expose a direct rewarded callback in all builds;
        // map their rewarded API here when available, otherwise fall back below.
        if (typeof root.sdk.showRewarded === 'function') {
          try { root.sdk.showRewarded(function () { cb(true); }); return; } catch (e) {}
        }
      }

      // --- Playgama Bridge hook ---
      if (provider === 'playgama' && root.bridge && root.bridge.advertisement) {
        try {
          root.bridge.advertisement.showRewarded().then(function (res) {
            cb(!!(res && res.isRewarded));
          }).catch(function () { cb(false); });
          return;
        } catch (e) {}
      }

      showPlaceholder(cb);
    }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = QAds;
  root.QAds = QAds;
})(typeof globalThis !== 'undefined' ? globalThis : this);

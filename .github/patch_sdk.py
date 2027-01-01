import hashlib, os, sys

def read(p):
    return open(p, encoding='utf-8').read()

def write(p, s):
    open(p, 'w', encoding='utf-8').write(s)

def rep(s, old, new):
    n = s.count(old)
    assert n == 1, ('anchor count', old[:50], n)
    return s.replace(old, new)

# config: restore 'hilm' id
s = read('js/config.js')
s = rep(s, "id: 'hill'", "id: 'hilm'")
write('js/config.js', s)

# ads: restore dot
s = read('js/ads.js')
s = rep(s, 'root.sdk,showAd', 'root.sdk.showAd')
write('js/ads.js', s)

# app: ssdk hooks + preload
s = read('js/app.js')
old_hook = "    Audio.setEnabled(save.settings.sound);\n\n    qrImg = new Image();"
new_hook = """    Audio.setEnabled(save.settings.sound);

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

    qrImg = new Image();"""
s = rep(s, old_hook, new_hook)
s = rep(s, 'لا إعلانات طالما بقيت مطفأة، ', '')
old_li = "        '<li><b>🎬</b><span>إن فعّل صاحب الموقع إعلانات الشبكات، قد تستعمل الشبكة معرّفات جهازها وفق سياساتها؛ وعند إطفائها لا يُحمَّل أي سكربت خارجي.</span></li>' +"
new_li = "        '<li><b>🎬</b><span>الإعلانات تُعرض عبر شبكة GameMonetize: إعلان مكافئ اختياري فقط عند ضغطك على «ضاعف ×2»، وإعلان بيني عند نهاية الجولة. لا إعلان قبل أول تفاعل ولا أثناء اللعب، ولا تُعرض إعلانات إن تعذّر تحميل الشبكة (تعمل اللعبة كاملة بلا إنترنت).</span></li>' +\n        '<li><b>🛡️</b><span>شبكة الإعلان قد تستعمل معرّفات جهازها وفق سياسة الخصوصية الخاصة بها؛ نحن لا نرسل لها اسمك ولا بياناتك.</span></li>' +"
s = rep(s, old_li, new_li)
write('js/app.js', s)

# lint
s = read('tests/lint.js')
s = rep(s, "ok(cfgVersion === '1.1.0', 'config version bumped to 1.1.0');", "ok(cfgVersion === '1.2.0', 'config version bumped to 1.2.0');")
write('tests/lint.js', s)

# README
s = read('README.md')
s = rep(s, 'qafza-v1.1.0', 'qafza-v1.2.0')
lines = [ln for ln in s.splitlines() if ln.startswith('- إعلانات خلف راية واحدة')]
assert len(lines) == 1, lines
s = s.replace(lines[0], '- إعلانات خلف راية واحدة `window.QAdsConfig`: مفعّلة على GameMonetize (SDK الرسمي `sdk.js`): مكافئ «ضاعف ×2» عبر `sdk.showRewarded()` + بيني عند نهاية الجولة عبر `sdk.showBanner()`، مع رجوع آمن للبديل المحلي عند حجب الشبكة — `docs/ADS-AND-PORTALS.md`.')
write('README.md', s)

# tests/test.js ads block
NEW_BLOCK = r'''    section('ads (flag, placeholder, SDK branches)');
    // tiny document stub so ads.js can inject script tags
    const elStub = () => ({
      classList: { add() {}, remove() {}, contains() { return false; } },
      style: {},
      set innerHTML(v) { this._html = v; },
      get innerHTML() { return this._html || ''; },
      appendChild() {}
    });
    const appended = [];
    let appendMode = 'load'; // 'load' | 'error' (SDK blocked / offline)
    globalThis.document = {
      getElementById: () => null,
      createElement: () => { const el = elStub(); return el; },
      head: { appendChild: (el) => {
        appended.push(el);
        setTimeout(() => {
          if (appendMode === 'error') { if (el.onerror) el.onerror(); }
          else if (el.onload) el.onload();
        }, 0);
      } },
      body: { appendChild() {} },
      documentElement: { appendChild() {} }
    };

    delete globalThis.QAdsConfig;
    Ads._reset();
    eq(Ads.isLive(), false, 'ads off by default');
    let calledSync = false;
    Ads.maybeInterstitial(() => { calledSync = true; }, 1000);
    eq(calledSync, true, 'interstitial callback fires even when ads off');
    eq(appended.length, 0, 'no SDK script loaded with ads off');

    globalThis.QAdsConfig = { provider: 'gamemonetize', gameId: '', placeholderMs: 5 };
    let rewardPlaceholder = null;
    await new Promise((resolve) => { Ads.showRewarded((v) => { rewardPlaceholder = v; resolve(); }); });
    eq(rewardPlaceholder, true, 'placeholder rewarded still works with ads off');
    eq(appended.length, 0, 'placeholder makes no network request');
    delete globalThis.QAdsConfig;

    // --- GameMonetize: sdk present ---
    globalThis.QAdsConfig = { enabled: true, provider: 'gamemonetize', gameId: 'GAME_123', placeholderMs: 5 };
    Ads._reset();
    eq(Ads.isLive(), true, 'gamemonetize with id is live');
    eq(Ads.sdkUrlFor('gamemonetize'), C.AD_SDKS.gamemonetize, 'sdk url from config');
    eq(Ads.providerReady(), false, 'not ready before sdk exists');

    let muted = null, pausedHook = 0, resumedHook = 0;
    globalThis.QAudio = { setAdMuted: (v) => { muted = v; } };
    globalThis.__qAdsOnPause = () => { pausedHook++; };
    globalThis.__qAdsOnResume = () => { resumedHook++; };
    let preloadOk = null;
    await new Promise((resolve) => { Ads.preload((v) => { preloadOk = v; resolve(); }); });
    eq(preloadOk, true, 'preload resolves loaded');
    eq(appended.length, 1, 'sdk script injected once');
    eq(appended[0].src, C.AD_SDKS.gamemonetize, 'gamemonetize sdk src');
    eq(appended[0].id, 'gamemonetize-sdk', 'gamemonetize script id per docs');
    eq(globalThis.SDK_OPTIONS.gameId, 'GAME_123', 'SDK_OPTIONS game id set');
    ok(typeof globalThis.SDK_OPTIONS.onEvent === 'function', 'SDK_OPTIONS onEvent set');
    eq(Ads.rewardedReady(), false, 'rewarded not ready before global sdk appears');

    let bannerCalls = 0;
    globalThis.sdk = {
      showRewarded: () => Promise.resolve({ rewarded: true, reason: 'completed' }),
      rewardedReady: () => true,
      showBanner: () => { bannerCalls++; }
    };
    eq(Ads.providerReady(), true, 'ready with sdk present');
    eq(Ads.rewardedReady(), true, 'rewardedReady reflects sdk.rewardedReady()');

    globalThis.SDK_OPTIONS.onEvent({ name: 'SDK_READY' });
    globalThis.SDK_OPTIONS.onEvent({ name: 'SDK_GAME_PAUSE' });
    eq(muted, true, 'ad pause mutes audio');
    eq(pausedHook, 1, 'ad pause calls game pause hook');
    eq(Ads.adPlaying(), true, 'adPlaying true during ad');
    globalThis.SDK_OPTIONS.onEvent({ name: 'SDK_GAME_START' });
    eq(muted, false, 'ad end unmutes audio');
    eq(resumedHook, 1, 'ad end calls resume hook');
    eq(Ads.adPlaying(), false, 'adPlaying false after ad');

    let got = null;
    await new Promise((resolve) => { Ads.showRewarded((v) => { got = v; resolve(); }); });
    eq(got, true, 'gamemonetize rewarded granted');
    eq(appended.length, 1, 'preloaded sdk not injected again');
    globalThis.sdk.showRewarded = () => Promise.resolve({ rewarded: false, reason: 'skipped' });
    Ads._reset();
    await new Promise((resolve) => { Ads.showRewarded((v) => { got = v; resolve(); }); });
    eq(got, false, 'gamemonetize skipped gives no reward');

    // interstitial throttling (uses sdk.showBanner at game over)
    globalThis.QAdsConfig = { enabled: true, provider: 'gamemonetize', gameId: 'GAME_123', interstitial: true, interstitialEveryRuns: 2, minGapSeconds: 180, placeholderMs: 5 };
    Ads._reset();
    bannerCalls = 0;
    let r1 = null;
    await new Promise((resolve) => { Ads.maybeInterstitial((v) => { r1 = v; resolve(); }, 10000); });
    eq(r1, false, 'first run: no interstitial yet');
    let r2 = null;
    await new Promise((resolve) => { Ads.maybeInterstitial((v) => { r2 = v; resolve(); }, 20000); });
    eq(r2, true, 'second run: interstitial shown');
    eq(bannerCalls, 1, 'interstitial calls sdk.showBanner once');
    let r3 = null;
    await new Promise((resolve) => { Ads.maybeInterstitial((v) => { r3 = v; resolve(); }, 30000); });
    eq(r3, false, 'gap respected after interstitial');
    let r4 = null;
    await new Promise((resolve) => { Ads.maybeInterstitial((v) => { r4 = v; resolve(); }, 40000); });
    eq(r4, false, 'min gap blocks even after N runs');
    let r5 = null;
    await new Promise((resolve) => { Ads.maybeInterstitial((v) => { r5 = v; resolve(); }, 250000); });
    eq(r5, true, 'interstitial shows again after gap and runs');
    eq(bannerCalls, 2, 'showBanner called again after gap');

    // --- GameMonetize blocked / offline: graceful fallback ---
    delete globalThis.sdk;
    appendMode = 'error';
    globalThis.QAdsConfig = { enabled: true, provider: 'gamemonetize', gameId: 'GAME_BLOCKED', interstitial: true, interstitialEveryRuns: 1, minGapSeconds: 0, placeholderMs: 5 };
    Ads._reset();
    const beforeBlocked = appended.length;
    eq(Ads.providerReady(), false, 'blocked sdk not ready');
    let blockedReward = null;
    await new Promise((resolve) => { Ads.showRewarded((v) => { blockedReward = v; resolve(); }); });
    eq(blockedReward, true, 'blocked sdk falls back to local placeholder');
    eq(appended.length, beforeBlocked + 1, 'blocked sdk script attempted once');
    let blockedReward2 = null;
    await new Promise((resolve) => { Ads.showRewarded((v) => { blockedReward2 = v; resolve(); }); });
    eq(blockedReward2, true, 'blocked fallback keeps working');
    eq(appended.length, beforeBlocked + 1, 'blocked sdk not re-injected on every tap');
    let blockedInter = null;
    await new Promise((resolve) => { Ads.maybeInterstitial((v) => { blockedInter = v; resolve(); }, 5000); });
    eq(blockedInter, false, 'blocked sdk skips interstitial');
    appendMode = 'load';

    // playgama branch
    globalThis.QAdsConfig = { enabled: true, provider: 'playgama', gameId: 'PG', placeholderMs: 5 };
    Ads._reset();
    globalThis.__qAdsBridgeInit = false;
    globalThis.bridge = {
      EVENT_NAME: { REWARDED_STATE_CHANGED: 'rs' },
      initialize: () => Promise.resolve(),
      advertisement: {
        showRewarded: () => Promise.resolve({ isRewarded: true }),
        showInterstitial: () => Promise.resolve()
      }
    };
    await new Promise((resolve) => { Ads.showRewarded((v) => { got = v; resolve(); }); });
    eq(got, true, 'playgama rewarded granted');
    ok(appended.some(a => a.src === C.AD_SDKS.playgama), 'playgama sdk src used');

    // gamedistribution branch
    globalThis.QAdsConfig = { enabled: true, provider: 'gamedistribution', gameId: 'GD_1', placeholderMs: 5 };
    Ads._reset();
    globalThis.gdsdk = {
      showAd: (type) => {
        if (type === 'rewarded' && globalThis.GD_OPTIONS && globalThis.GD_OPTIONS.onEvent) {
          globalThis.GD_OPTIONS.onEvent({ name: 'SDK_REWARDED_WATCH_COMPLETE' });
        }
        return Promise.resolve();
      }
    };
    await new Promise((resolve) => { Ads.showRewarded((v) => { got = v; resolve(); }); });
    eq(got, true, 'gamedistribution rewarded granted via event');
    eq(globalThis.GD_OPTIONS.gameId, 'GD_1', 'GD_OPTIONS game id set');
    delete globalThis.QAudio; delete globalThis.__qAdsOnPause; delete globalThis.__qAdsOnResume;
    delete globalThis.sdk; delete globalThis.SDK_OPTIONS; delete globalThis.bridge; delete globalThis.gdsdk; delete globalThis.GD_OPTIONS;
    delete globalThis.QAdsConfig;
    Ads._reset();
'''
s = read('tests/test.js')
start = s.index("    section('ads (flag, placeholder, SDK branches)');")
endm = "  }\n  globalThis.__runOnlineAndAdsTests = onlineAndAdsTests;"
end = s.index(endm, start)
s = s[:start] + NEW_BLOCK + s[end:]
write('tests/test.js', s)

exp = {
    'js/config.js': 'a509891fc1a8882f468c1b01dbf90623c9fad872',
    'js/ads.js': '302402b384124ecfe1683be59990e9a888f832f7',
    'js/app.js': '269dead5af0dea0ab6131c6f8d30e7ca9067b607',
    'tests/lint.js': '0cdf24c4a7dfb115f3afdbf6b84330232bb244c6',
    'README.md': 'a1b075e51f60f6f443e76c4ec3a2bf78c47175b2',
    'tests/test.js': '19651d6a70602868aaf0d1bdd4bb0da89076582d'
}
bad = []
for p, e in exp.items():
    b = open(p, 'rb').read()
    h = hashlib.sha1(b'blob ' + str(len(b)).encode() + b'\0' + b).hexdigest()
    print(p, h, 'OK' if h == e else 'MISMATCH want ' + e)
    if h != e:
        bad.append(p)
if bad:
    sys.exit('hash mismatch: ' + ','.join(bad))
for p in ['.github/patch_sdk.py', '.github/workflows/_patch-sdk.yml']:
    if os.path.exists(p):
        os.remove(p)
print('ALL PATCHED OK')

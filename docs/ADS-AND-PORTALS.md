# قفزة — الإعلانات ودليل التقديم للبوابات

> آخر تحديث: 1 يناير 2027. الأرقام والشروط أدناه من صفحات البوابات الرسمية في هذا التاريخ — تأكّد منها وقت التقديم.

## 1) مواضع الإعلانات في اللعبة (كلها خلف راية واحدة، مطفأة افتراضياً)

| الموضع | النوع | مكانه في الكود | الحالة الافتراضية |
|---|---|---|---|
| زر «🎬 ضاعف ×2» في شاشة نهاية الجولة | Rewarded | `js/app.js → doubleCoins()` ← `QAds.showRewarded(cb)` | يعمل بطبقة محلية تجريبية بلا أي شبكة (1.4 ثانية) |
| إعلان بيني عند نهاية الجولة | Interstitial | `js/app.js → openGameOverModal()` ← `QAds.maybeInterstitial(cb)` | مطفأ تماماً (لا يُستدعى شيء) |

- مع الإعلانات مطفأة: **لا يُحمَّل أي سكربت خارجي ولا يُجرى أي طلب شبكة**، واللعبة كاملة وقابلة للعب بلا إنترنت.
- عند تفعيل راية الإعلانات: يحقن `js/ads.js` سكربت الشبكة المختارة تلقائياً فقط إذا كانت `enabled: true` و`provider` و`gameId` مضبوطة، ثم يستعمل واجهة الشبكة.
- الإعلان البيني لا يظهر أبداً قبل أول جولة كاملة، ولا أثناء اللعب، ولا يتجاوز مرة كل `minGapSeconds` (افتراضي 180 ثانية) ولا كل `interstitialEveryRuns` جولات (افتراضي 3) — ولا يظهر إطلاقاً إذا لم تُضبط `interstitial: true`.

### أين تلصق معرّف الموقع/اللعبة؟

في `index.html` توجد كتلة جاهزة معلّقة قبل السكربتات (أزل `<!--` و`-->` فقط):

```html
<script>
window.QAdsConfig = {
  enabled: true,                 // الراية الرئيسية: false = إعلانات مطفأة تماماً
  provider: 'gamemonetize',      // 'gamemonetize' | 'playgama' | 'gamedistribution'
  gameId: 'YOUR_GAME_ID',        // معرّف اللعبة من لوحة البوابة
  interstitial: true,            // تفعيل الإعلان البيني عند نهاية الجولة (اختياري)
  interstitialEveryRuns: 3,      // اختياري
  minGapSeconds: 180             // اختياري
};
</script>
```

روابط السكربتات لكل شبكة موجودة في `js/config.js → AD_SDKS`:

| الشبكة | رابط السكربت (يُحمَّل عند التفعيل فقط) | واجهة الإعلان المكافئ | واجهة الإعلان البيني |
|---|---|---|---|
| GameMonetize | `https://api.gamemonetize.com/sdk.js` | `sdk.showRewarded()` ← `{rewarded}` | `sdk.showAd()` ثم `sdk.showBanner()` |
| Playgama Bridge | `https://bridge.playgama.com/v2/stable/playgama-bridge.js` | `bridge.advertisement.showRewarded('double_coins')` | `bridge.advertisement.showInterstitial('game_over')` |
| GameDistribution | `https://html5.api.gamedistribution.com/main.min.js` | `gdsdk.showAd('rewarded')` + حدث `SDK_REWARDED_WATCH_COMPLETE` | `gdsdk.showAd()` |

> ملاحظة تقديم Playgama: تطلب البوابة ملف `playgama-bridge-config.json` بجانب `index.html` داخل حزمة الرفع، ووضع سكربت الجسر في `<head>` عادي (ليس async). إن اخترت Playgama فاتبع قائمة المتطلبات في لوحة المطوّر؛ الكود الحالي يحمّل الجسر تلقائياً ثم يستدعي `bridge.initialize()`.

## 2) البوابات التي تقدّم إليها (مجانية بالكامل، بلا حسابات مدفوعة)

| البوابة | التقديم | حد السحب | ملاحظات (بحسب صفحاتها الرسمية في يناير 2027) |
|---|---|---|---|
| **GameMonetize** | تسجيل مطوّر → My games → Add game → Game ID → Verify Game → إرسال للتفعيل | **30 دولاراً** (يُرحَّل الباقي للشهر التالي) | SDK: `api.gamemonetize.com/sdk.js`، تحقق من التكامل داخل اللوحة قبل الإرسال |
| **Playgama** | نشر مجاني عبر لوحة المطوّر + `playgama-bridge-config.json` | **100 دولار** | حصة 70% حتى 1000$ ثم 80% حتى 3000$ ثم 90% لما فوقها (شبكة الشركاء)، و50% ثابتة على playgama.com |
| **GameDistribution** | لوحة المطوّر + قائمة تحقق ثم Request Activation | **100 يورو** (50 يورو عبر PayPal) | SDK إلزامي، حصة 33% من صافي الإيراد، الدفع خلال 60 يوماً من تقرير الشهر |
| **CrazyGames** | برنامج المطوّرين (HTML5) | **100 يورو** (شهرياً) | مراجعة يدوية للجودة |
| **Yandex Games** | لوحة مطوّري الألعاب | حسب البرنامج | يتطلب SDK الخاص بها — أضف موزّعاً مستقلاً عند اختيارها |
| **Poki** | بدعوة/موافقة مسبقة | غير معلن | ابدأ بالبوابات الأربع أعلاه |
| **itch.io** | رفع فوري بلا مراجعة | حسب حساب itch | مفيد للنشر التجريبي وبناء الجمهور |

### الملفات المطلوبة للتقديم

- حزمة zip لمحتويات `game/` بحيث يكون `index.html` في الجذر، باستبعاد `tests/` و`scripts/` و`docs/` و`README.md` (يمكن إبقاء `docs/README`، لا يضر).
- الصورة المصغّرة: `assets/icon-512.png` (512×512 PNG — أيقونة المتجر والبوابة).
- لقطات شاشة (مستحسن): 2–3 صور 1280×720 أو 720×1280 (قائمة، لعب، متجر/ترتيب).
- الوصف العربي والإنجليزي (أدناه).
- التصنيف: **Arcade** (أو Hypercasual / Endless runner).
- التحكم: نقرة واحدة/لمس + Space/↑/W + Esc للإيقاف المؤقت.
- التقنية: HTML5 Canvas + JavaScript خالص بلا build، ملفات ثابتة، يعمل offline بعد أول تحميل.
- الخصوصية: بلا حسابات وبلا بيانات شخصية (انظر أدناه).

### وصف عربي قصير (≤ 300 حرف)

> قفزة: لعبة أركيد أصلية بنقرة واحدة! اقفز فوق العقبات، اجمع العملات، وتجنّب الطيور. 12 عالماً بأهداف قصيرة، وضع لا نهائي، تحدي 60 ثانية بسجلّ خاص، 14 شخصية و8 ثيمات للمتجر، 3 مهام يومية وهدية وسلسلة أيام، وترتيب عالمي مشترك. عربية بالكامل، مجانية، وتعمل دون إنترنت. كم تقدر تصمد؟

### وصف عربي طويل

> «قفزة» لعبة جري لا نهائية بسيطة وسريعة الإيقاع: اضغط في أي مكان لتقفز فوق الصخور والصناديق والطيور، واجمع العملات المعلّقة في الأقواس. السرعة تزيد تدريجياً بسلاسة كلما تقدمت، بلا شاشة نهاية تعترضك — جولة واحدة والثانية تبدأ فوراً.
> أكمل هدف كل عالم من العوالم الاثني عشر (من الواحة إلى البركان) لتفتح التالي، أو العب الوضع اللانهائي، أو جرّب «تحدي 60 ثانية» الذي يقيس أقصى نتيجة في دقيقة واحدة بسجلّ مستقل. اجمع العملات واشترِ بها 14 شخصية و8 ثيمات و4 آثار قفز من المتجر.
> لكل يوم 3 مهام وهدية وسلسلة أيام، وترتيب محلي يومي يوضح مركزك والضيف الذي سبقك بنقاطه، وترتيب عالمي مشترك يجمع نتائج اللاعبين من كل الأجهزة باسم مستعار فقط. بعد الجولة الأولى سجّل اسمك، وشارك بطاقة نتيجتك مع QR لتحدّي أصدقائك.
> صوت مُولَّد داخلياً بلا موسيقى، وضع فاتح وداكن، وعمل كامل دون إنترنت بعد أول تحميل. مناسبة للأطفال والكبار، ولا تجمع أي بيانات شخصية.

### English short description

> Qafza is a one-tap Arabic arcade runner: tap to jump over obstacles, grab coins, dodge birds. 12 worlds with short goals, an endless mode, a 60-second score-attack mode, 14 characters and 8 themes to unlock, 3 daily missions, daily streak & gift, and a shared global leaderboard. Fully RTL Arabic, free, and offline-ready.

### English long description

> Qafza (قفزة) is a fast, one-tap endless runner: tap anywhere to jump over rocks, blocks and wide hurdles, collect coins in arcs, and stay on the ground when birds fly overhead. Speed ramps up smoothly with progress and there is no end screen — one run ends and the next starts instantly.
> Complete the short score goal of each of 12 themed worlds (from the Oasis to the Volcano) to unlock the next, jump straight into Endless mode, or take the 60-second score attack with its own record. Collect coins to unlock 14 characters, 8 background themes and 4 jump trails in the shop.
> Every day brings 3 missions, a daily gift and a day streak, plus a daily local board showing your rank and the player just ahead of you, and a shared global board with nickname + score only. After your first run you can save your name and share a result card (image + QR + text) to challenge friends.
> All sound is synthesized in-app (no music files), light & dark themes are included, and the whole game works offline after first load. No accounts, no tracking, no personal data collected.

### خطوات التقديم لكل بوابة

1. جهّز الـ zip + الأيقونة 512 + لقطات الشاشة + الوصفين.
2. سجّل في لوحة مطوّري البوابة وقدّم لعبة جديدة (HTML5 / Web).
3. الاسم «قفزة / Qafza»، التصنيف Arcade، الوسوم: arcade, one-tap, endless, runner, arabic, casual, hypercasual, offline.
4. اذكر: بلا مشتريات داخلية، إعلان مكافئ اختياري فقط عبر SDK البوابة، بلا بيانات شخصية.
5. بعد الموافقة: ضع `gameId` في `window.QAdsConfig` داخل `index.html` وارفع `VERSION` في `sw.js` (و`VERSION` في `config.js`) ثم ادفع إلى `main` لينشر الـ workflow تلقائياً.

## 3) ملاحظة الخصوصية (بلا نافذة موافقة)

- اللعبة لا تجمع أي بيانات شخصية: لا حسابات، لا بريد، لا جهاز، لا موقع، لا جهات اتصال، لا كاميرا/ميكروفون، ولا تتبّع تحليلي.
- التخزين المحلي (`localStorage`) يحفظ على جهاز اللاعب فقط: الاسم، النقاط، العملات، المشتريات، المهام.
- لوحة الصدارة المشتركة تستقبل فقط: **اسم مستعار (≤16 حرفاً) + رقم النتيجة + نمط اللعبة + التاريخ** — بلا أي معرّف شخصي أو IP مخزَّن. (التفاصيل في `docs/LEADERBOARD.md`.)
- عند تفعيل الإعلانات من صاحب الموقع فقط، قد تستعمل شبكة الإعلان معرّفات جهازها وفق سياسات البوابة؛ عندما تكون `enabled: false` لا يُحمَّل أي سكربت إعلاني إطلاقاً.
- كل الأصول من نفس النطاق (باستثناء طلبات لوحة الصدارة الاختيارية وسكربت الإعلان عند تفعيله). تعمل داخل iframe بلا مشاكل (GitHub Pages لا يرسل X-Frame-Options؛ الـ Service Worker يفشل بصمت داخل بعض البوابات).

## 4) قواعد سلامة للمراجعة

- لا إعلان قبل أول تفاعل من اللاعب؛ زر المكافأة يظهر بعد جولة كاملة فقط.
- لا إعلان أثناء اللعب نفسه ولا يوقف تقدّم اللاعب.
- الإعلان المكافئ اختياري دائماً؛ اللعبة كاملة وقابلة للعب بلا أي إعلان.
- المحتوى مناسب لكل الأعمار، بلا مشتريات داخلية وبلا صناديق عشوائية.

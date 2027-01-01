# قفزة — خطة الإعلانات ودليل التقديم للبوابات

## 1) موضع الإعلان المكافئ (Rewarded) — جاهز الآن

- الموضع الوحيد حالياً: زر **«🎬 ضاعف ×2»** في شاشة نهاية الجولة (`js/app.js` → `doubleCoins()`).
  - يُضاعف عملات الجولة مرة واحدة لكل جولة، ولا يظهر مفعّلاً إذا كانت عملات الجولة صفراً.
  - بعد نجاح الإعلان: تُضاف عملات الجولة مرة ثانية إلى الرصيد ويُسجَّل الحفظ.
- الاستدعاء كله يمر عبر دالة واحدة: `QAds.showRewarded(function(ok) { ... })` في `js/ads.js`.
- النسخة الحالية تعرض طبقة «مساحة إعلان مكافأة — نسخة تجريبية» لمدة 1.4 ثانية ثم تعيد `ok = true`.
  هذا يسمح بتجربة التدفق كاملاً قبل أي شبكة إعلانات.

### تفعيل GameMonetize (أو أي SDK من نوعه)

1. قدّم اللعبة إلى GameMonetize (أو انسخها إلى حسابك) واحصل على معرّف اللعبة.
2. أضف سكربت الشبكة في `index.html` قبل `js/app.js` (مثال، استبدل `GAME_ID`):

```html
<!-- GameMonetize SDK (فعّل بعد قبول اللعبة) -->
<!-- <script src="https://html5.api.gamedistribution.com/main.min.js"></script> -->
<!-- <script>
  window.QAdsConfig = { provider: 'gamemonetize', gameId: 'GAME_ID' };
</script> -->
```

3. في `js/ads.js` يوجد فرع جاهز داخل `showRewarded` يفحص `window.sdk` (أضف استدعاء الإعلان المكافئ حسب توثيق الشبكة الذي يصل مع حسابك، مثل:
   `sdk.showAd('rewarded', { ... })` أو `sdk.showRewarded(...)`).
4. اختبر: شاشة النهاية → اضغط «ضاعف ×2» → يجب أن يعود `cb(true)` بعد مشاهدة الإعلان فقط.

### تفعيل Playgama Bridge

```html
<!-- Playgama Bridge SDK -->
<!-- <script src="https://bridge.playgama.com/v1/bridge.js"></script> -->
<!-- <script>window.QAdsConfig = { provider: 'playgama' };</script> -->
```
الفرع الموجود في `js/ads.js` يستدعي `bridge.advertisement.showRewarded()` ويعيد `res.isRewarded`.

### Monetag

Monetag يعمل عادة عبر Service Worker/سكربت Rewarded Interstitial أو Vignette:
- بعد إضافة كود Monetag الخاص بالموقع (ملف تحقق + سكربت)، اربط دالة `showRewarded` في `js/ads.js` باستدعاء `show_XXXX()` (Rewarded Interstitial) ثم `cb(true)`، مع `cb(false)` عند الإغلاق قبل المكافأة.
- لا تضف إعلاناً تلقائياً عند الموت — الموضع الحالي اختياري وبقرار اللاعب فقط.

### قواعد سلامة للمراجعة

- لا إعلان قبل أول تفاعل من اللاعب (الزر يظهر بعد جولة كاملة).
- لا إعلان أثناء اللعب نفسه، ولا يوقف الإعلان تقدّم اللاعب.
- الإعلان اختياري دائماً؛ اللعبة كاملة وقابلة للعب بلا أي إعلان.
- المحتوى مناسب لكل الأعمار، ولا توجد مشتريات داخل التطبيق ولا صناديق عشوائية.

## 2) إعلانات إضافية لاحقاً (اختيارية)

| الموضع | النوع | ملاحظة |
|---|---|---|
| مضاعفة عملات نهاية الجولة | Rewarded | جاهز (أعلاه) |
| هدية اليوم المضاعفة | Rewarded | يمكن إضافته في `openGiftModal()` بنفس النمط |
| إعلان بيني كل 3–4 جولات | Interstitial | لا تفعّله قبل موافقة البوابة، وبحد أقصى مرة كل 3 دقائق |

## 3) التقديم للبوابات — قائمة جاهزة

البوابات المجانية الشائعة: **CrazyGames** (برنامج Developer)، **GameMonetize**، **Playgama**، **Yandex Games**، **Poki** (بموافقة مسبقة)، **itch.io** (للرفع الفوري).

### الملفات المطلوبة للتقديم

- حزمة الموقع: zip لمحتويات `game/` بدون `tests/` و `docs/` و `README.md` (اختياري: ارفع الكل، لا يضر).
  - يجب أن يكون `index.html` في جذر الـ zip.
- الصورة المصغّرة: `assets/icon-512.png` (512×512، PNG) — تُستخدم كأيقونة وكصورة مصغّرة.
- لقطات شاشة (اختيارية لكن مفيدة): افتح اللعبة والتقط 2–3 صور (قائمة، لعب، متجر) بمقاس 1280×720 أو 720×1280.
- الوصف العربي والإنجليزي (أدناه).
- التصنيف: Arcade / Hypercasual / Casual / Endless runner.
- التحكم: نقرة واحدة (لمس/فأرة) + Space/↑/W + Esc للإيقاف المؤقت.
- التقنية: HTML5 Canvas، JavaScript خالص، يعمل من ملفات ثابتة (بدون build)، يعمل offline بعد أول تحميل.
- الخصوصية: **لا يجمع أي بيانات شخصية**، لا حسابات، لا شبكات اجتماعية، لا تتبّع، لا إعلانات مدمجة حالياً (الموضع المكافئ تجريبي).
  - التخزين الوحيد: `localStorage` محلي على جهاز اللاعب (الاسم، النقاط، المشتريات الافتراضية).
  - لا يستخدم الكاميرا/الميكروفون/الموقع/جهات الاتصال.
  - لا أذونات خاصة. يعمل داخل iframe (لا يحتاج فك الح-frame).
  - جميع الأصول من نفس النطاق؛ لا طلبات خارجية إطلاقاً.

### وصف عربي قصير (≤ 300 حرف)

> قفزة: لعبة أركيد أصلية بنقرة واحدة! اقفز فوق العقبات، اجمع العملات، وتجنّب الطيور. 10 عوالم بأهداف قصيرة، وضع لا نهائي، 8 شخصيات وثيمات للمتجر، 3 مهام يومية وهدية وسلسلة أيام، وترتيب يومي. عربية بالكامل، مجانية، وتعمل دون إنترنت. كم تقدر تصمد؟

### وصف عربي طويل

> «قفزة» لعبة جري لا نهائية بسيطة وسريعة الإيقاع: اضغط في أي مكان لتقفز فوق الصخور والصناديق والطيور، واجمع العملات المعلّقة في الأقواس. السرعة تزيد تدريجياً بسلاسة كلما تقدمت، بلا شاشة نهاية تعترضك — جولة واحدة والثانية تبدأ فوراً.
> أكمل هدف كل عالم من العوالم العشرة (من الواحة إلى القمر) لتفتح التالي، أو العب الوضع اللا نهائي. اجمع العملات واشترِ بها 8 شخصيات و5 ثيمات و4 آثار قفز من المتجر.
> لكل يوم 3 مهام وهدية وسلسلة أيام، وترتيب يومي يوضح مركزك والضيف الذي سبقك بنقاطه. بعد الجولة الأولى سجّل اسمك، وشارك بطاقة نتيجتك مع QR ليتحداك أصدقاؤك.
> صوت مُولَّد داخلياً بلا موسيقى، وضع فاتح وداكن، وعمل كامل دون إنترنت بعد أول تحميل. مناسبة للأطفال والكبار، ولا تجمع أي بيانات.

### English short description

> Qafza is a one-tap Arabic arcade runner: tap to jump over obstacles, grab coins, dodge birds. 10 worlds with short goals, an endless mode, 8 characters and themes to unlock, 3 daily missions, daily streak & gift, and a daily local leaderboard. Fully RTL Arabic, free, and offline-ready.

### English long description

> Qafza (قفزة) is a fast, one-tap endless runner: tap anywhere to jump over rocks, blocks and wide hurdles, collect coins in arcs, and stay on the ground when birds fly overhead. Speed ramps up smoothly with progress and there is no end screen — one run ends and the next starts instantly.
> Complete the short score goal of each of 10 themed worlds (from the Oasis to the Moon) to unlock the next, or jump straight into Endless mode. Collect coins to unlock 8 characters, 5 background themes and 4 jump trails in the shop.
> Every day brings 3 missions, a daily gift and a day streak, plus a daily local leaderboard showing your rank and the player just ahead of you. After your first run you can save your name and share a result card (image + QR + text) to challenge friends.
> All sound is synthesized in-app (no music files), light & dark themes are included, and the whole game works offline after first load. No accounts, no tracking, no personal data collected.

### خطوات التقديم (لكل بوابة)

1. انسخ رابط اللعبة + حمّل أيقونة 512 + (اختياري) لقطات شاشة.
2. سجّل في بوابة المطورين وقدّم لعبة جديدة (HTML5 / Web).
3. الصق الاسم «قفزة / Qafza»، الوصف، التصنيف، والوسوم: arcade, one-tap, endless, runner, arabic, casual, hypercasual, offline.
4. اذكر: بدون مشتريات، إعلان مكافئ اختياري فقط (عبر SDK البوابة)، بدون بيانات شخصية.
5. إن طلبت البوابة ملف zip: اضغط محتويات `game/` بحيث يكون `index.html` في الجذر، واستبعد مجلدات `tests/` و`docs/`.
6. بعد الموافقة: فعّل SDK الإعلان كما في القسم (1) وأعد الرفع مع رفع `VERSION` في `sw.js`.

### ملاحظة توافق داخل iframe

- لا توجد رؤوس أمان تمنع التأطير (GitHub Pages لا يرسل `X-Frame-Options`).
- الـ Service Worker قد لا يعمل داخل بعض iframe البوابات — اللعبة تعمل بدونه بشكل طبيعي (يفشل التسجيل بصمت).
- كل الروابط نسبية (`./js/...`, `./assets/...`) لذا تعمل في أي مسار أو نطاق.

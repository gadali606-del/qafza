# قفزة — لوحة الصدارة المشتركة (مجانية بلا تسجيل)

## الخلاصة

- كل النتائج تُحفظ محلياً دائماً (ترتيب اليوم + أفضل نتائجك) — اللعبة تعمل كاملة دون إنترنت.
- عند توفر اتصال تُرسل النتيجة (اسم مستعار + رقم + نمط + تاريخ) إلى صندوق JSON مشترك، وتُعرض «أفضل اللاعبين» في شاشة الترتيب.
- المزوّد الافتراضي: **jsonstorage.com** — مجاني، بلا تسجيل، CORS مفتوح (`Access-Control-Allow-Origin: *`)، حد 100KB للصندوق، تنتهي الصناديق الخاملة بعد 30 يوماً من آخر كتابة (كل نتيجة تُكتب تُجدّد المدة + workflow أسبوعي يجدّدها تلقائياً).

## الملفات

| الملف | الدور |
|---|---|
| `js/online-config.js` | عنوان الصندوق ومفتاح الكتابة (`window.QOnlineConfig`). يُملأ تلقائياً أول مرة بواسطة GitHub Action. `url: ''` = الوضع المحلي فقط. |
| `js/online.js` | طبقة الشبكة: تنقية، دمج، حد معدّل، كاش، محاولات GET/PUT مع مهلة، رجوع آمن عند الفشل. |
| `js/leaderboard.js` | الترتيب المحلي اليومي (منافسون وهميون حسب التاريخ) + أفضل نتائجك. |
| `scripts/online-provision.js` | ينشئ الصندوق أول مرة عبر `POST https://jsonstorage.com` ويكتب الناتج في `js/online-config.js`. |
| `scripts/online-keepalive.js` | يقرأ الصندوق ويكتبه مرة أسبوعياً لتمديد مدته (ويعيد إنشاءه لو انتهى). |
| `.github/workflows/deploy.yml` | يشغّل الإنشاء التلقائي قبل النشر. |
| `.github/workflows/keepalive.yml` | cron أسبوعي (اثنين 04:23 UTC). |

## عقد الشبكة

- `GET {url}` ← JSON: `{ "v": 1, "board": [ { "id", "name", "score", "mode", "date" } ] }` (أو مصفوفة مباشرة، أو `{}` فارغ).
- `PUT {url}` مع `X-Bin-Key: {key}` وجسم `{ v: 1, updated, board }` ← يخزّن اللوحة كاملة.

أي خدمة بهذا العقد تعمل فوراً بتغيير `url` فقط (مثلاً Cloudflare Worker أدناه).

## مكافحة الغش الخفيفة والحدود

- تنقية الاسم: إزالة محارف التحكم و`<>`، دمج الفراغات، قصّ إلى 16 حرفاً.
- فحص النتيجة: عدد صحيح 0..100000، و`score ≤ 500 + 90×seconds` (سقف مشتق من فيزياء اللعبة: أقصى سرعة 430px/s + عملات)، و`seconds ≤ 36000`.
- حد المعدّل لكل جهاز (في `localStorage`): 6 إرسالات لكل 10 دقائق وبفاصل 15 ثانية على الأقل؛ الإرسال الفاشل لا يُحتسب.
- دمج بدل استبدال: كل إرسال يقرأ اللوحة الحالية ويدمج نتيجته (بالمعرّف) ويقصّ لأفضل 50، ثم يكتب.
- الخصوصية: لا يُخزَّن أي معرّف شخصي — فقط `id` عشوائي للجولة، اسم مستعار، رقم، نمط، تاريخ. لا IP ولا جهاز ولا بريد.

## السلوك عند انقطاع الإنترنت

- `fetchTop`/`submit` لا يرفعان أخطاء أبداً؛ يعيدان `{ ok:false, reason }` ولوحة الكاش الأخيرة.
- شاشة الترتيب تعرض اللوحة المحلية دائماً، وتعرض تحت «أفضل اللاعبين» إما آخر لوحة محفوظة («لا إنترنت — نعرض آخر ترتيب محفوظ») أو رسالة انتظار.
- جولة بلا إنترنت تُحفظ محلياً فقط ولا تُرسل لاحقاً تلقائياً (لا طابور إعادة إرسال).

## استكشاف الأعطال

- شاشة الترتيب تقول «الترتيب العالمي غير مفعّل»: `js/online-config.js` بلا `url`. الحل: ادفع إلى `main` (الـ workflow ينشئ الصندوق) أو أنشئ يدوياً:
  ```bash
  curl -X POST https://jsonstorage.com -H 'Content-Type: application/json' -d '{"v":1,"board":[]}'
  ```
  ثم ضع `url` و`key` في `js/online-config.js`.
- الصندوق انتهى (30 يوماً بلا كتابة): الـ keepalive الأسبوعي يعيد إنشاءه تلقائياً؛ أو يدوياً شغّل `node scripts/online-keepalive.js`.

## بدائل مجانية (عند الحاجة)

### Cloudflare Worker + KV (نفس العقد، بلا مفتاح في العميل)

```js
export default {
  async fetch(req, env) {
    const cors = {
      'Access-Control-Allow-Origin': 'https://gadali606-del.github.io',
      'Access-Control-Allow-Methods': 'GET,PUT,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    };
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (req.method === 'GET') {
      const board = (await env.LB.get('board', 'json')) || [];
      return Response.json({ v: 1, board }, { headers: cors });
    }
    if (req.method === 'PUT') {
      const body = await req.json().catch(() => null);
      if (!body || !Array.isArray(body.board)) return Response.json({ error: 'bad body' }, { status: 400, headers: cors });
      const clean = body.board
        .filter(e => e && typeof e.score === 'number' && e.score >= 0 && e.score <= 100000 && typeof e.name === 'string')
        .map(e => ({ id: String(e.id || '').slice(0, 40), name: e.name.slice(0, 16), score: Math.floor(e.score), mode: String(e.mode || 'endless'), date: String(e.date || '') }))
        .sort((a, b) => b.score - a.score).slice(0, 50);
      await env.LB.put('board', JSON.stringify(clean));
      return Response.json({ ok: true, board: clean }, { headers: cors });
    }
    return new Response('method not allowed', { status: 405, headers: cors });
  }
};
```
ثم في `js/online-config.js`: `provider: 'worker', url: 'https://<worker>.workers.dev/', key: ''`.

### Supabase (طبقة SQL مجانية بلا بطاقة)

1. أنشئ مشروعاً مجانياً على supabase.com (يمكن الدخول بحساب GitHub).
2. في SQL Editor:
   ```sql
   create table lb_scores (
     id text primary key,
     name text not null check (char_length(name) between 1 and 16),
     score int not null check (score >= 0 and score <= 100000),
     mode text not null default 'endless',
     date text not null default '',
     created timestamptz not null default now()
   );
   alter table lb_scores enable row level security;
   create policy "read all" on lb_scores for select using (true);
   create policy "insert scores" on lb_scores for insert with check (true);
   create policy "update best" on lb_scores for update using (true) with check (true);
   ```
3. انسخ Project URL و anon key إلى إعداد جديد في `js/online.js` (تبديل `loadRemoteBoard`/`submit` إلى REST: `GET /rest/v1/lb_scores?select=id,name,score,mode,date&order=score.desc&limit=50` و`POST /rest/v1/lb_scores` مع `Prefer: resolution=merge-duplicates`).
4. المشاريع المجانية تتوقف بعد أسبوع خمول — أضف خطوة ping أسبوعية في `keepalive.yml`.

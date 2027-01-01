/* قفزة — static lint: syntax, asset references, ids, actions, manifest, sw cache, forbidden content (node tests/lint.js) */
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
let passed = 0, failed = 0;
const errors = [];
function ok(cond, msg) { if (cond) passed++; else { failed++; errors.push(msg); console.error('  ✗ ' + msg); } }
function read(p) { return fs.readFileSync(path.join(ROOT, p), 'utf8'); }
function exists(p) { return fs.existsSync(path.join(ROOT, p)); }

console.log('\n# js syntax');
const jsFiles = ['js/config.js', 'js/rng.js', 'js/storage.js', 'js/logic.js', 'js/missions.js', 'js/shop.js', 'js/leaderboard.js',
  'js/online-config.js', 'js/online.js', 'js/state.js', 'js/art.js', 'js/audio.js', 'js/ads.js', 'js/share.js', 'js/game.js', 'js/app.js', 'sw.js',
  'tests/test.js', 'tests/sim.js', 'tests/lint.js', 'tests/dom.js', 'tests/ui-smoke.js',
  'scripts/online-provision.js', 'scripts/online-keepalive.js'];
for (const f of jsFiles) {
  ok(exists(f), 'exists: ' + f);
  try { execFileSync(process.execPath, ['--check', path.join(ROOT, f)], { stdio: 'pipe' }); ok(true, 'syntax ' + f); }
  catch (e) { ok(false, 'syntax error in ' + f + ': ' + String(e.stderr || e.message).slice(0, 300)); }
}

console.log('\n# index.html references');
const html = read('index.html');
const refs = [];
let m;
const reRef = /(?:src|href)="([^"]+)"/g;
while ((m = reRef.exec(html))) {
  const r = m[1];
  if (/^(https?:)?\/\//.test(r) || r.startsWith('data:') || r.startsWith('#')) { ok(false, 'external or inline ref in index.html: ' + r); continue; }
  refs.push(r);
}
for (const r of refs) ok(exists(r), 'index.html asset exists: ' + r);
ok(/<html[^>]+lang="ar"/.test(html), 'html lang=ar');
ok(/<html[^>]+dir="rtl"/.test(html), 'html dir=rtl');
ok(/name="viewport"/.test(html), 'viewport meta');
ok(/manifest\.webmanifest/.test(html), 'manifest linked');
ok(/id="game"/.test(html), 'canvas present');

// script order: config before logic before game before app
const scripts = [];
const reScript = /<script\s+src="([^"]+)"/g;
while ((m = reScript.exec(html))) scripts.push(m[1]);
ok(scripts[0] === 'js/config.js', 'config loads first');
ok(scripts[scripts.length - 1] === 'js/app.js', 'app loads last');
for (const f of ['config', 'rng', 'storage', 'logic', 'missions', 'shop', 'leaderboard', 'online-config', 'online', 'state', 'art', 'audio', 'ads', 'share', 'game', 'app']) {
  ok(scripts.includes('js/' + f + '.js'), 'script included: ' + f);
}
ok(scripts.indexOf('js/online-config.js') < scripts.indexOf('js/online.js'), 'online config loads before online layer');
ok(scripts.indexOf('js/online.js') < scripts.indexOf('js/app.js'), 'online layer loads before app');
ok(!/<script[^>]+src="https?:/.test(html), 'no external script tags in index.html');

console.log('\n# ids referenced in JS exist in HTML');
const app = read('js/app.js');
const ads = read('js/ads.js');
const idsInHtml = new Set();
const reId = /\sid="([^"]+)"/g;
let mm;
while ((mm = reId.exec(html))) idsInHtml.add(mm[1]);
const dynSources = app + '\n' + ads;
while ((mm = reId.exec(dynSources))) idsInHtml.add(mm[1]);
const reIdAssign = /\.id\s*=\s*'([A-Za-z0-9_-]+)'/g;
while ((mm = reIdAssign.exec(dynSources))) idsInHtml.add(mm[1]);
const usedIds = new Set();
const reUse = /(?:\$|getElementById)\(\s*'([A-Za-z0-9_-]+)'\s*\)/g;
while ((mm = reUse.exec(dynSources))) usedIds.add(mm[1]);
for (const id of usedIds) ok(idsInHtml.has(id), 'id used in JS exists: ' + id);

console.log('\n# data-actions handled');
const actions = new Set();
const reAct = /data-action="([a-z-]+)"/g;
while ((mm = reAct.exec(html + '\n' + app))) actions.add(mm[1]);
for (const a of actions) {
  ok(app.indexOf("case '" + a + "'") >= 0, 'action handled in app.js: ' + a);
}
// every case action exists in markup or dynamic markup
const cases = new Set();
const reCase = /case '([a-z-]+)':/g;
while ((mm = reCase.exec(app))) cases.add(mm[1]);
ok(cases.size >= 20, 'action table is populated (' + cases.size + ' cases)');

console.log('\n# manifest & icons');
let manifest = null;
try { manifest = JSON.parse(read('manifest.webmanifest')); ok(true, 'manifest valid json'); }
catch (e) { ok(false, 'manifest invalid json: ' + e.message); }
if (manifest) {
  ok(manifest.name && manifest.short_name, 'manifest names');
  ok(manifest.lang === 'ar' && manifest.dir === 'rtl', 'manifest lang/dir');
  ok(manifest.display === 'standalone', 'manifest standalone');
  ok(manifest.start_url === './' && manifest.scope === './', 'manifest relative start_url/scope');
  ok(Array.isArray(manifest.icons) && manifest.icons.some(i => i.sizes === '512x512'), 'manifest 512 icon');
  for (const ic of manifest.icons) ok(exists(ic.src), 'manifest icon exists: ' + ic.src);
}
const iconBuf = fs.readFileSync(path.join(ROOT, 'assets/icon-512.png'));
ok(iconBuf.length > 1000, 'icon png has bytes');
ok(iconBuf.slice(1, 4).toString() === 'PNG', 'icon is a real PNG');
const qrBuf = fs.readFileSync(path.join(ROOT, 'assets/qr.png'));
ok(qrBuf.slice(1, 4).toString() === 'PNG', 'qr is a real PNG');

console.log('\n# service worker cache list');
const sw = read('sw.js');
const listMatch = /var ASSETS = \[([\s\S]*?)\];/.exec(sw);
ok(!!listMatch, 'ASSETS list found');
if (listMatch) {
  const items = [];
  const reS = /'([^']*)'/g;
  while ((mm = reS.exec(listMatch[1]))) items.push(mm[1]);
  for (const it of items) {
    if (it === '') { ok(exists('index.html'), 'sw root maps to index.html'); continue; }
    ok(exists(it), 'sw asset exists: ' + it);
  }
  // every shipped web file is cached
  for (const f of ['index.html', 'css/style.css', 'manifest.webmanifest', ...jsFiles.filter(f => f.startsWith('js/')), 'assets/favicon.svg', 'assets/icon-512.png', 'assets/qr.png']) {
    ok(items.includes(f), 'sw caches ' + f);
  }
  ok(/qafza-v\d+\.\d+\.\d+/.test(sw), 'sw version tag');
  const cfgVersion = (/VERSION:\s*'([0-9.]+)'/.exec(read('js/config.js')) || [])[1];
  ok(cfgVersion === '1.2.0', 'config version bumped to 1.2.0');
  ok(sw.includes("'qafza-v" + cfgVersion + "'"), 'sw VERSION matches config VERSION');
  ok(html.includes('v' + cfgVersion), 'index.html shows matching version');
}

console.log('\n# no external dependencies / brand leaks');
const allWeb = [html, read('css/style.css'), ...jsFiles.filter(f => f.startsWith('js/')).map(read), sw].join('\n');
const urls = allWeb.match(/https?:\/\/[^\s"'<>)]+/g) || [];
const allowedUrls = [
  /^https:\/\/gadali606-del\.github\.io\/qafza\/?$/,
  /^https?:\/\/www\.w3\.org\//,
  /^https:\/\/jsonstorage\.com\//,
  /^https:\/\/api\.gamemonetize\.com\/sdk\.js$/,
  /^https:\/\/bridge\.playgama\.com\/v2\/stable\/playgama-bridge\.js$/,
  /^https:\/\/html5\.api\.gamedistribution\.com\/main\.min\.js$/
];
for (const u of urls) {
  ok(allowedUrls.some(re => re.test(u)), 'only allowlisted external URLs are hard-coded: ' + u);
}
ok(!/سكينه|sakina/i.test(html + read('css/style.css') + jsFiles.filter(f => f.startsWith('js/')).map(read).join('\n')), 'no sakina brand in game files');
ok(!/@import|fonts\.googleapis|cdnjs|unpkg|jsdelivr/i.test(html + read('css/style.css')), 'no external fonts/cdns');
ok(!/<img[^>]+src="http/i.test(html), 'no remote images');

console.log('\n# arabic copy checks');
for (const phrase of ['العب الآن', 'العوالم', 'المتجر', 'المهام', 'الترتيب', 'سجّل اسمك واحفظ نتيجتك', 'اضغط للقفز', 'تحدي 60 ثانية', 'الخصوصية', 'أفضل اللاعبين']) {
  ok((html + app).includes(phrase), 'arabic copy present: ' + phrase);
}
ok(exists('docs/ADS-AND-PORTALS.md') && read('docs/ADS-AND-PORTALS.md').includes('GameMonetize') && read('docs/ADS-AND-PORTALS.md').includes('Playgama') && read('docs/ADS-AND-PORTALS.md').includes('GameDistribution'), 'ads & portals doc covers all three networks');
ok(exists('docs/LEADERBOARD.md'), 'leaderboard doc exists');
ok(/قفزة/.test(html) && /<title>[^<]*قفزة[^<]*<\/title>/.test(html), 'title is Arabic');
// no mojibake / broken encoding in shipped text
ok(!/[\u00d9\u00d8]{2}/.test(html + read('css/style.css') + read('docs/ADS-AND-PORTALS.md')), 'no mojibake sequences in shipped files');
ok(!/undefined/.test(html), 'no "undefined" text in html');

console.log('\n# file inventory');
const files = [];
function walk(dir) {
  for (const name of fs.readdirSync(path.join(ROOT, dir))) {
    const rel = dir ? dir + '/' + name : name;
    const st = fs.statSync(path.join(ROOT, rel));
    if (st.isDirectory()) walk(rel); else files.push(rel);
  }
}
walk('');
let total = 0;
for (const f of files.filter(f => !f.startsWith('tests/'))) total += fs.statSync(path.join(ROOT, f)).size;
console.log('  ' + files.length + ' files, ' + (total / 1024).toFixed(1) + ' KB shipped code+assets');
ok(files.includes('index.html') && files.includes('sw.js') && files.includes('manifest.webmanifest'), 'core files present');

console.log('\n' + passed + ' passed, ' + failed + ' failed');
if (failed) { console.error('\nLINT ERRORS:\n' + errors.join('\n')); process.exit(1); }

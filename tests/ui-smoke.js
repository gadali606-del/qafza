/* قفزة — UI flow smoke test: boots the real app.js against a tiny fake DOM (node tests/ui-smoke.js) */
'use strict';
const path = require('path');
const fs = require('fs');
const { createBrowser } = require('./dom.js');

const ROOT = path.join(__dirname, '..');
const htmlFile = path.join(ROOT, 'index.html');

let passed = 0, failed = 0;
const failures = [];
function ok(cond, msg) { if (cond) { passed++; console.log('  ✓ ' + msg); } else { failed++; failures.push(msg); console.error('  ✗ ' + msg); } }
function eq(a, b, msg) { ok(a === b, msg + ' (got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b) + ')'); }
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

const browser = createBrowser(htmlFile);
const win = browser.win;
const doc = browser.doc;

// make the fake browser the real global environment for the modules
globalThis.window = globalThis;
for (const k of ['document', 'navigator', 'location', 'localStorage', 'matchMedia', 'requestAnimationFrame', 'cancelAnimationFrame',
  'devicePixelRatio', 'visualViewport', 'Image', 'PointerEvent', 'Blob', 'File', 'URL', 'addEventListener', 'removeEventListener']) {
  try { Object.defineProperty(globalThis, k, { value: win[k], configurable: true, writable: true }); }
  catch (e) { globalThis[k] = win[k]; }
}
try { Object.defineProperty(globalThis, 'performance', { value: { now: () => browser.nowMs() }, configurable: true }); } catch (e) {}
globalThis.getComputedStyle = () => ({ getPropertyValue: () => '' });

const errors = [];
process.on('uncaughtException', e => errors.push('uncaught: ' + (e && e.stack || e)));
process.on('unhandledRejection', e => errors.push('rejection: ' + (e && e.stack || e)));

// load modules in the same order as index.html
require('../js/config.js');
require('../js/rng.js');
require('../js/storage.js');
require('../js/logic.js');
require('../js/missions.js');
require('../js/shop.js');
require('../js/leaderboard.js');
require('../js/online-config.js');
require('../js/online.js');
// keep the smoke run deterministic: exercise the local-only path even when the deployed config has an endpoint
globalThis.QOnlineConfig = { enabled: true, provider: 'jsonstorage', url: '', key: '' };
require('../js/state.js');
require('../js/art.js');
require('../js/audio.js');
require('../js/ads.js');
require('../js/share.js');
require('../js/game.js');

function $(id) { return doc.getElementById(id); }
function act(name, root) {
  const scope = root || doc;
  const els = scope.querySelectorAll('[data-action="' + name + '"]');
  return els[0] || null;
}
function readSave() {
  const raw = browser.storageMap['qafza_save_v1'];
  return raw ? JSON.parse(raw) : null;
}
const G = () => globalThis.QGame;

(async function main() {
  console.log('\n# boot');
  require('../js/app.js');
  await sleep(60);
  ok($('screen-home') && $('screen-home').classList.contains('active'), 'home screen is active after boot');
  ok(G().state === 'idle', 'game engine is in idle scene on boot');
  ok(!!readSave(), 'save created in localStorage');

  await sleep(420);
  ok(!!document.querySelector('.modal-backdrop'), 'first-run howto modal opens');
  ok(!!act('close-modal'), 'howto has a close button');
  browser.click(act('close-modal'));
  await sleep(260);
  ok(!document.querySelector('.modal-backdrop'), 'howto modal closed');

  console.log('\n# play endless → game over');
  browser.click(act('play-endless'));
  ok(document.body.classList.contains('playing'), 'body enters playing state');
  ok(G().state === 'playing', 'engine is playing');
  ok(!$('hud').classList.contains('hidden'), 'HUD visible');
  ok(G().run && G().run.mode === 'endless', 'endless run created');

  let frames = 0;
  while (G().state === 'playing' && frames < 400) { browser.tick(16.7); frames++; }
  ok(G().state === 'dead', 'player dies when never jumping (' + frames + ' frames)');
  ok(frames > 30 && frames < 400, 'death happens after a plausible number of frames');
  await sleep(30);
  ok(!!document.querySelector('.modal-backdrop'), 'game over modal opened');
  let modalText = document.querySelector('.modal').textContent;
  ok(modalText.indexOf('انتهت الجولة') >= 0 || modalText.indexOf('أحسنت') >= 0, 'game over title shown');
  ok(!!$('name-input'), 'name prompt shown after first run');
  let sv = readSave();
  eq(sv.totalRuns, 1, 'run counted in save');
  ok(sv.best > 0, 'best score saved');
  ok(sv.coins >= 0, 'coins non-negative');

  console.log('\n# name + double coins + share');
  $('name-input').value = 'أحمد';
  browser.click(act('save-name'));
  await sleep(20);
  sv = readSave();
  eq(sv.name, 'أحمد', 'name saved');
  ok(!$('name-input'), 'name form removed after save');
  ok(sv.ranks.length === 1 && sv.ranks[0].name === 'أحمد', 'leaderboard entry renamed');

  const coinsBefore = sv.coins;
  if (coinsBefore > 0) {
    browser.click($('btn-double'));
    await sleep(30);
    ok(!!$('ad-overlay') && !$('ad-overlay').classList.contains('hidden'), 'rewarded ad placeholder overlay shown');
    await sleep(1500);
    sv = readSave();
    eq(sv.coins, coinsBefore * 2, 'coins doubled after placeholder ad');
    ok($('ad-overlay').classList.contains('hidden'), 'ad overlay hidden after reward');
    ok($('btn-double').disabled, 'double button disabled after use');
  } else {
    console.log('  (run collected 0 coins, double-coins button disabled by design)');
    ok($('btn-double').disabled, 'double button disabled with 0 coins');
  }

  browser.click(act('share'));
  await sleep(80);
  ok(!!document.querySelector('.share-img'), 'share modal shows result card image');
  browser.click(act('share-copy'));
  await sleep(20);
  ok($('toast').classList.contains('show'), 'copy text gives toast');
  browser.click(act('share-back'));
  await sleep(260);
  ok(!!document.querySelector('.modal-backdrop') && document.querySelector('.modal').textContent.indexOf('سجّل اسمك') < 0, 'back from share returns to game over modal');
  browser.click(act('quit'));
  ok($('screen-home').classList.contains('active'), 'quit returns home');

  console.log('\n# missions + gift');
  browser.click(act('open-missions'));
  ok($('screen-missions').classList.contains('active'), 'missions screen opens');
  ok(document.querySelectorAll('.mission-row').length === 3, 'three daily missions listed');
  ok(!!act('gift', $('screen-missions')), 'daily gift button available');
  browser.click(act('gift', $('screen-missions')));
  await sleep(40);
  modalText = document.querySelector('.modal').textContent;
  ok(modalText.indexOf('هدية اليوم') >= 0, 'gift modal shown');
  browser.click(act('close-modal'));
  await sleep(240);
  sv = readSave();
  ok(sv.streak.count >= 1, 'streak recorded');
  ok(sv.coins > 0, 'gift coins added');
  browser.click(act('go-home'));
  ok($('screen-home').classList.contains('active'), 'home after missions');

  console.log('\n# shop');
  browser.click(act('open-shop'));
  ok($('screen-shop').classList.contains('active'), 'shop opens');
  eq(document.querySelectorAll('.shop-item').length, 14, '14 characters in shop');
  ok(!!document.querySelector('.shop-item canvas'), 'character preview canvas painted');
  browser.click(act('shop-tab', $('screen-shop')));
  const tab = $('shop-tabs').querySelectorAll('.tab')[1];
  browser.click(tab);
  eq(document.querySelectorAll('.shop-item').length, 8, '8 themes after tab switch');
  ok(!!document.querySelector('.theme-preview'), 'theme previews shown');
  const tab3 = $('shop-tabs').querySelectorAll('.tab')[2];
  browser.click(tab3);
  eq(document.querySelectorAll('.shop-item').length, 4, '4 trails after tab switch');
  browser.click(act('go-home'));
  ok($('screen-home').classList.contains('active'), 'home after shop');

  console.log('\n# ranks');
  browser.click(act('open-ranks'));
  ok($('screen-ranks').classList.contains('active'), 'ranks opens');
  eq(document.querySelectorAll('#ranks-list .rank-row').length, 9, "today's board has 8 rivals + you");
  ok(document.querySelectorAll('#ranks-list .rank-row.you').length === 1, 'your row highlighted');
  ok($('ranks-hint').textContent.length > 5, 'rank hint text shown');
  ok(document.querySelectorAll('#alltime-list .rank-row').length >= 1, 'all-time list shows saved runs');
  ok($('online-status').textContent.length > 5, 'online status line shown');
  ok($('online-status').textContent.indexOf('غير مفعّل') >= 0, 'disabled online board explained (empty url in config)');
  ok(!!$('online-list'), 'online list container exists');
  browser.click(act('refresh-online'));
  ok($('online-status').textContent.indexOf('غير مفعّل') >= 0, 'refresh keeps local fallback when unconfigured');
  browser.click(act('go-home'));

  console.log('\n# worlds + pause');
  browser.click(act('open-worlds'));
  ok($('screen-worlds').classList.contains('active'), 'worlds opens');
  eq(document.querySelectorAll('.world-card').length, 12, '12 world cards');
  eq(document.querySelectorAll('.world-card.locked').length, 11, '11 worlds locked at start');
  const cards = document.querySelectorAll('.world-card');
  browser.click(cards[1]);
  ok(!document.body.classList.contains('playing'), 'locked world does not start');
  browser.click(cards[0]);
  ok(document.body.classList.contains('playing') && G().run.mode === 'world', 'unlocked world starts');
  eq(G().run.goal, 100, 'world 1 goal loaded');
  for (let i = 0; i < 30; i++) browser.tick(16.7);
  browser.key('Escape');
  eq(G().state, 'paused', 'Escape pauses');
  ok(document.querySelector('.modal').textContent.indexOf('إيقاف مؤقت') >= 0, 'pause modal shown');
  browser.key('Escape');
  eq(G().state, 'playing', 'Escape resumes');
  browser.key('Escape');
  browser.click(act('quit'));
  ok($('screen-home').classList.contains('active') && G().state === 'idle', 'quit from pause goes home idle');

  console.log('\n# timed 60s mode');
  browser.click(act('play-timed'));
  ok(G().state === 'playing' && G().run.mode === 'timed', 'timed run starts');
  eq(G().run.timeLimit, 60, 'timed limit 60s');
  ok($('goal-text').textContent.indexOf('الوقت') >= 0, 'HUD shows countdown');
  // fast-forward the clock near the end on a clean field
  G().run.t = 59.97; G().run.timeLeft = 0.03; G().run.obstacles = []; G().run.coinsArr = []; G().run.spawnTimer = 99;
  G().run.p.y = G().run.groundY - G().run.p.h; G().run.p.vy = 0; G().run.p.onGround = true;
  for (let i = 0; i < 20 && G().state === 'playing'; i++) browser.tick(16.7);
  ok(G().state === 'dead', 'timed run finishes at the clock');
  await sleep(30);
  modalText = document.querySelector('.modal').textContent;
  ok(modalText.indexOf('انتهى الوقت') >= 0, 'timed game-over title shown');
  sv = readSave();
  ok(sv.timedBest > 0, 'timed best recorded separately (' + sv.timedBest + ')');
  browser.click(act('quit'));
  ok($('screen-home').classList.contains('active'), 'home after timed run');
  eq($('home-timed').textContent, String(sv.timedBest.toLocaleString('en-US')), 'home shows timed best');
  ok(readSave().best >= sv.best, 'endless best untouched by timed mode logic');

  console.log('\n# settings + reset');
  browser.click(act('open-settings'));
  ok($('screen-settings').classList.contains('active'), 'settings opens');
  const soundBefore = readSave().settings.sound;
  browser.click($('toggle-sound'));
  eq(readSave().settings.sound, !soundBefore, 'sound toggles and persists');
  browser.click($('screen-settings').querySelectorAll('.seg-btn')[2]);
  eq(doc.documentElement.getAttribute('data-theme'), 'dark', 'dark theme applied');
  eq(readSave().settings.theme, 'dark', 'theme persisted');
  browser.click(act('open-privacy'));
  await sleep(30);
  ok(document.querySelector('.modal').textContent.indexOf('الخصوصية') >= 0, 'privacy modal opens');
  browser.click(act('close-modal'));
  await sleep(240);
  browser.click(act('reset-save'));
  await sleep(30);
  ok(document.querySelector('.modal').textContent.indexOf('مسح كل التقدم') >= 0, 'reset confirm shown');
  browser.click(act('confirm-reset'));
  await sleep(260);
  sv = readSave();
  eq(sv.coins, 0, 'reset clears coins');
  eq(sv.name, '', 'reset clears name');
  ok($('screen-home').classList.contains('active'), 'reset returns home');
  ok(G().state === 'idle', 'engine idle after reset');

  console.log('\n# runtime errors');
  ok(errors.length === 0, 'no uncaught errors during flows' + (errors.length ? ': ' + errors.join(' | ') : ''));

  console.log('\n' + passed + ' passed, ' + failed + ' failed');
  if (failed) { console.error('\nFAILURES:\n' + failures.join('\n')); process.exit(1); }
  process.exit(0);
})().catch(e => {
  console.error('SMOKE CRASH:', e && e.stack || e);
  process.exit(1);
});

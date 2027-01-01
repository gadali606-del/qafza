/* قفزة — unit tests (node tests/test.js) */
'use strict';
const path = require('path');
const C = require('../js/config.js');
const RNG = require('../js/rng.js');
const Storage = require('../js/storage.js');
const Logic = require('../js/logic.js');
const Missions = require('../js/missions.js');
const Shop = require('../js/shop.js');
const LB = require('../js/leaderboard.js');
const State = require('../js/state.js');
const Share = require('../js/share.js');
const Art = require('../js/art.js');
const Online = require('../js/online.js');
const Ads = require('../js/ads.js');

let passed = 0, failed = 0;
const failures = [];
function ok(cond, msg) {
  if (cond) { passed++; } else { failed++; failures.push(msg); console.error('  ✗ ' + msg); }
}
function eq(a, b, msg) { ok(a === b, msg + ' (got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b) + ')'); }
function section(name) { console.log('\n# ' + name); }
function memStore() {
  const m = {};
  return {
    getItem: k => (k in m ? m[k] : null),
    setItem: (k, v) => { m[k] = String(v); },
    removeItem: k => { delete m[k]; }
  };
}

section('rng');
{
  const a = RNG.mulberry32(123), b = RNG.mulberry32(123);
  const seqA = [a(), a(), a()], seqB = [b(), b(), b()];
  ok(seqA.every((v, i) => v === seqB[i]), 'same seed gives same sequence');
  ok(seqA.every(v => v >= 0 && v < 1), 'values in [0,1)');
  eq(RNG.hashString('abc'), RNG.hashString('abc'), 'hash deterministic');
  ok(RNG.hashString('abc') !== RNG.hashString('abd'), 'hash differs');
  const sh = RNG.shuffle(RNG.mulberry32(4), [1, 2, 3, 4, 5]);
  eq(sh.length, 5, 'shuffle keeps length');
  eq(sh.slice().sort().join(','), '1,2,3,4,5', 'shuffle is a permutation');
}

section('config sanity');
{
  eq(C.WORLDS.length, 12, '12 worlds');
  ok(C.WORLDS.every((w, i) => w.goal > 0 && (i === 0 || w.goal > C.WORLDS[i - 1].goal)), 'goals increase');
  ok(C.WORLDS.every(w => w.sky.length === 2 && w.name), 'world palettes valid');
  eq(new Set(C.WORLDS.map(w => w.id)).size, 12, 'world ids unique');
  eq(C.CHARS.filter(c => c.cost === 0).length, 1, 'one free character');
  eq(C.THEMES.filter(t => t.cost === 0).length, 1, 'one free theme');
  eq(C.TRAILS.filter(t => t.cost === 0).length, 1, 'one free trail');
  eq(C.CHARS.length, 14, '14 characters (8 + 6 new)');
  eq(C.THEMES.length, 8, '8 themes (auto + 7)');
  eq(new Set(C.CHARS.map(c => c.id)).size, C.CHARS.length, 'character ids unique');
  eq(new Set(C.THEMES.map(t => t.id)).size, C.THEMES.length, 'theme ids unique');
  ok(C.CHARS.every(c => c.acc && Art.ACC_IDS.indexOf(c.acc) >= 0), 'every character accessory is drawn by art.js');
  ok(C.WORLDS.every(w => Art.DECORS.indexOf(w.decor) >= 0), 'every world decor is drawn by art.js');
  ok(C.THEMES.every(t => !t.decor || Art.DECORS.indexOf(t.decor) >= 0), 'every theme decor is drawn');
  ok(C.THEMES.every(t => !t.palette || (t.palette.sky && t.palette.sky.length === 2)), 'theme palettes valid');
  ok(C.MISSION_POOL.length >= 6, 'mission pool rich');
  ok(C.RIVAL_NAMES.length >= 8, 'rival names');
  eq(C.TUNING.TIMED_SECONDS, 60, 'timed mode is 60 seconds');
  ok(C.AD_SDKS.gamemonetize && C.AD_SDKS.playgama && C.AD_SDKS.gamedistribution, 'ad SDK entry points configured');
  ok(C.ONLINE.MAX_SCORE > 0 && C.ONLINE.TOP_KEEP >= C.ONLINE.TOP_SHOW, 'online limits sane');
}

section('storage');
{
  const d = Storage.defaultSave();
  eq(d.v, 1, 'save version');
  eq(d.coins, 0, 'default coins 0');
  eq(d.timedBest, 0, 'default timedBest 0');
  eq(d.unlockedWorlds, 1, 'one world unlocked');
  eq(d.worldDone.length, 12, 'worldDone length');
  eq(d.shop.chars.join(), 'najm', 'default char');
  ok(d.equipped.char === 'najm', 'default equipped');

  const bad = Storage.sanitize({
    v: 0, coins: -500, best: 'abc', unlockedWorlds: 99,
    shop: { chars: ['najm', 'hacker', 5, 'barq'], themes: 'x', trails: null },
    equipped: { char: 'hacker', theme: 'nope', trail: 'nope' },
    missions: { date: '2027-01-01', items: [{ id: 'coins', goal: 30, reward: 40, progress: 999, claimed: true }, { id: 'fake' }] },
    ranks: [{ id: 'a', name: 'x', score: -5 }, null, 'x', { name: 'y', score: 50 }],
    settings: { sound: 'yes', theme: 'weird' }
  });
  eq(bad.coins, 0, 'negative coins clamped');
  eq(bad.best, 0, 'bad best becomes 0');
  eq(bad.unlockedWorlds, 12, 'unlocked clamped to 12');
  eq(Storage.sanitize({ timedBest: -9 }).timedBest, 0, 'negative timedBest clamped');
  eq(Storage.sanitize({ timedBest: 1234.7 }).timedBest, 1234, 'timedBest floored');
  ok(bad.shop.chars.includes('barq') && !bad.shop.chars.includes('hacker'), 'unknown shop ids dropped');
  eq(bad.equipped.char, 'najm', 'invalid equipped reset');
  eq(bad.missions.items.length, 1, 'invalid missions filtered');
  eq(bad.missions.items[0].progress, 999, 'progress kept as number (clamped at runtime)');
  eq(bad.ranks.length, 2, 'invalid ranks filtered');
  eq(bad.settings.theme, 'auto', 'bad theme reset');
  eq(bad.settings.sound, true, 'sound default true');

  const store = Storage.makeStore(memStore());
  const fresh = Storage.load(store, 'k');
  ok(fresh.created > 0, 'created timestamp set');
  fresh.coins = 77;
  Storage.persist(store, 'k', fresh);
  eq(Storage.load(store, 'k').coins, 77, 'roundtrip persist');
  store.set('k', '{broken json');
  eq(Storage.load(store, 'k').coins, 0, 'corrupt json falls back to defaults');

  // throwing storage never crashes
  const hostile = Storage.makeStore({ getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); }, removeItem() { throw new Error('no'); } });
  const s2 = Storage.load(hostile, 'k');
  eq(s2.coins, 0, 'hostile storage loads defaults');
  ok(Storage.persist(hostile, 'k', s2) === false, 'hostile persist reports false');
}

section('missions');
{
  const m1 = Missions.pickMissions('2027-01-01');
  const m2 = Missions.pickMissions('2027-01-01');
  eq(m1.length, 3, 'three missions');
  eq(new Set(m1.map(m => m.id)).size, 3, 'distinct mission ids');
  eq(JSON.stringify(m1), JSON.stringify(m2), 'deterministic per date');
  ok(JSON.stringify(Missions.pickMissions('2027-01-02')) !== JSON.stringify(m1), 'differs next day');
  ok(m1.every(m => m.goal > 0 && m.reward > 0), 'goals/rewards positive');
  ok(m1.every(m => Missions.missionText(m).indexOf('{goal}') < 0), 'text placeholder replaced');

  const save = Storage.defaultSave();
  Missions.ensureDay(save, '2027-01-01');
  eq(save.missions.date, '2027-01-01', 'ensureDay sets date');
  Missions.ensureDay(save, '2027-01-02');
  eq(save.missions.date, '2027-01-02', 'ensureDay resets on new day');
  eq(save.missions.items.every(i => i.progress === 0 && !i.claimed), true, 'new day fresh progress');

  // force known mission set
  save.missions = { date: '2027-01-02', items: [
    { id: 'coins', goal: 30, reward: 40, progress: 0, claimed: false },
    { id: 'bestRun', goal: 250, reward: 50, progress: 0, claimed: false },
    { id: 'runs', goal: 3, reward: 30, progress: 0, claimed: false }
  ]};
  Missions.addProgress(save.missions.items, { coins: 12, bestRun: 180, runs: 1 });
  eq(save.missions.items[0].progress, 12, 'coins progress');
  eq(save.missions.items[1].progress, 180, 'bestRun takes max');
  Missions.addProgress(save.missions.items, { coins: 100, bestRun: 100, runs: 5 });
  eq(save.missions.items[0].progress, 30, 'progress clamped to goal');
  eq(save.missions.items[1].progress, 180, 'bestRun never decreases');
  eq(save.missions.items[2].progress, 3, 'runs progress');
  ok(Missions.isDone(save.missions.items[0]), 'done check');
  ok(Missions.countClaimable(save.missions.items) === 2, 'claimable count');

  const before = save.coins;
  const r1 = Missions.claim(save, 0);
  eq(r1.ok, true, 'claim ok');
  eq(save.coins, before + 40, 'coins added');
  const r2 = Missions.claim(save, 0);
  eq(r2.ok, false, 'double claim refused');
  eq(save.coins, before + 40, 'coins unchanged after refused claim');
  eq(Missions.claim(save, 9).ok, false, 'bad index refused');

  // streak & gift
  const s = Storage.defaultSave();
  eq(Missions.giftAmount(1), 25, 'gift day 1');
  eq(Missions.giftAmount(7), 55, 'gift day 7');
  eq(Missions.giftAmount(99), 55, 'gift capped');
  eq(Missions.claimGift(s, '2027-01-01').ok, true, 'gift day 1 ok');
  eq(s.coins, 25, 'gift coins added');
  eq(Missions.claimGift(s, '2027-01-01').ok, false, 'gift same day refused');
  eq(s.coins, 25, 'coins unchanged');
  eq(Missions.claimGift(s, '2027-01-02').count, 2, 'consecutive streak 2');
  eq(Missions.claimGift(s, '2027-01-04').count, 1, 'broken streak resets');
  eq(s.coins, 25 + 30 + 25, 'gift totals');
  eq(s.streak.giftDay, '2027-01-04', 'giftDay recorded');
  eq(Missions.dayNum('2027-01-02') - Missions.dayNum('2027-01-01'), 1, 'dayNum diff');
  eq(Missions.dayNum('bad'), null, 'dayNum rejects bad');
  eq(Missions.dateKey(new Date(2027, 0, 5)), '2027-01-05', 'dateKey local');
}

section('shop');
{
  const save = Storage.defaultSave();
  eq(Shop.buy(save, 'chars', 'barq').ok, false, 'cannot buy without coins');
  eq(Shop.buy(save, 'chars', 'nope').ok, false, 'unknown item refused');
  eq(Shop.buy(save, 'nope', 'najm').ok, false, 'unknown kind refused');
  eq(Shop.buy(save, 'chars', 'najm').ok, false, 'already owned refused');
  eq(Shop.equip(save, 'chars', 'barq').ok, false, 'cannot equip unowned');
  save.coins = 200;
  const r = Shop.buy(save, 'chars', 'barq');
  eq(r.ok, true, 'buy with enough coins');
  eq(save.coins, 80, 'coins deducted exactly');
  ok(Shop.owns(save, 'chars', 'barq'), 'owned after buy');
  eq(Shop.equip(save, 'chars', 'barq').ok, true, 'equip owned');
  eq(save.equipped.char, 'barq', 'equipped char updated');
  save.coins = 100000;
  for (const c of C.CHARS) if (!Shop.owns(save, 'chars', c.id)) Shop.buy(save, 'chars', c.id);
  ok(C.CHARS.every(c => Shop.owns(save, 'chars', c.id)), 'all chars buyable');
  ok(save.coins >= 0, 'coins never negative after buying all');
  for (const th of C.THEMES) if (!Shop.owns(save, 'themes', th.id)) Shop.buy(save, 'themes', th.id);
  for (const tr of C.TRAILS) if (!Shop.owns(save, 'trails', tr.id)) Shop.buy(save, 'trails', tr.id);
  ok(C.THEMES.every(t => Shop.owns(save, 'themes', t.id)), 'all themes buyable');
  ok(C.TRAILS.every(t => Shop.owns(save, 'trails', t.id)), 'all trails buyable');
}

section('leaderboard');
{
  const r1 = LB.rivalsFor('2027-01-01');
  const r2 = LB.rivalsFor('2027-01-01');
  eq(JSON.stringify(r1), JSON.stringify(r2), 'rivals deterministic per date');
  eq(r1.length, 8, '8 rivals');
  ok(r1.every(r => r.score > 0 && r.name && r.color), 'rivals valid');
  ok(JSON.stringify(LB.rivalsFor('2027-03-09')) !== JSON.stringify(r1), 'rivals differ by date');
  const b0 = LB.boardToday('2027-01-01', '', 0);
  eq(b0.rank, 0, 'no rank without a score');
  ok(LB.hint(b0).text.length > 3, 'hint without score');
  const b1 = LB.boardToday('2027-01-01', 'أحمد', 100000);
  eq(b1.rank, 1, 'huge score ranks first');
  ok(LB.hint(b1).text.includes('الأول'), 'first place hint');
  const b2 = LB.boardToday('2027-01-01', 'علي', 1);
  ok(b2.rank > 1, 'low score not first');
  ok(/سبقك بـ/.test(LB.hint(b2).text), 'behind hint mentions gap');
  ok(LB.hint(b2).text.includes('المرتبة ' + b2.rank), 'hint names rank');

  const save = Storage.defaultSave();
  for (let i = 0; i < 15; i++) LB.addScore(save, 'p' + i, i * 10, '2027-01-01', 'id' + i);
  eq(save.ranks.length, 10, 'top 10 kept');
  eq(save.ranks[0].score, 140, 'sorted desc');
  eq(save.ranks[9].score, 50, 'cut at 10');
  ok(LB.renameEntry(save, 'id10', 'الاسم'), 'rename works');
  eq(save.ranks.find(r => r.id === 'id10').name, 'الاسم', 'renamed entry');
  eq(LB.renameEntry(save, 'missing', 'x'), false, 'rename missing false');
}

section('state machine');
{
  const st = State.createState();
  eq(st.name, 'home', 'starts home');
  eq(State.go(st, 'worlds'), true, 'home → worlds');
  eq(State.go(st, 'play'), true, 'worlds → play');
  eq(State.go(st, 'shop'), false, 'play → shop illegal');
  eq(State.go(st, 'paused'), true, 'play → paused');
  eq(State.go(st, 'gameover'), false, 'paused → gameover illegal');
  eq(State.go(st, 'play'), true, 'paused → play');
  eq(State.go(st, 'gameover'), true, 'play → gameover');
  eq(State.go(st, 'share'), true, 'gameover → share');
  eq(State.go(st, 'share'), false, 'share → share illegal');
  eq(State.go(st, 'gameover'), true, 'share → gameover');
  eq(State.go(st, 'shop'), true, 'gameover → shop');
  eq(State.go(st, 'home'), true, 'shop → home');
  for (const s of State.SCREENS) {
    const s2 = State.createState();
    if (s === 'home') {
      eq(State.go(s2, 'home'), false, 'home → home is a no-op');
      continue;
    }
    eq(State.go(s2, s), true, 'home → ' + s);
    eq(State.back(s2), true, s + ' → home via back');
    eq(s2.name, 'home', 'back lands home from ' + s);
  }
  eq(State.go(null, 'home'), false, 'null state safe');
}

section('share text');
{
  const t = Share.resultText({ score: 1234, url: C.URL });
  ok(t.includes('1,234'), 'result text includes score');
  ok(t.includes(C.URL), 'result text includes URL');
  ok(t.length < 400, 'result text compact');
  ok(!/[<>]/.test(t), 'result text has no markup');
}

section('pure logic basics');
{
  ok(Logic.speedAt(0) === C.TUNING.START_SPEED, 'start speed');
  let prev = 0, mono = true;
  for (let t = 0; t < 400; t += 5) { const s = Logic.speedAt(t); if (s < prev) mono = false; prev = s; }
  ok(mono, 'speed monotonic');
  ok(Logic.speedAt(10000) <= C.TUNING.MAX_SPEED, 'speed capped');
  const run = Logic.createRun({ seed: 1, viewW: 360, viewH: 640 });
  ok(run.p.onGround && run.p.y === run.groundY - run.p.h, 'player starts on ground');
  eq(run.score, 0, 'score starts 0');
  const before = run.p.y;
  Logic.step(run, 1 / 120, { pressed: true });
  ok(run.p.vy < 0, 'jump gives upward velocity');
  ok(run.jumps === 1, 'jump counted');
  Logic.step(run, 1 / 120, { pressed: true });
  ok(run.p.vy < 0, 'double jump not allowed mid-air');
  eq(run.jumps, 1, 'only one jump');
  let landed = false;
  for (let i = 0; i < 200; i++) { Logic.step(run, 1 / 120, null); if (run.p.onGround) { landed = true; break; } }
  ok(landed, 'player lands again');
  ok(run.p.y <= before + 0.001, 'no sinking through ground');
}


section('timed mode logic');
{
  const run = Logic.createRun({ mode: 'timed', seed: 4, viewW: 360, viewH: 640 });
  eq(run.mode, 'timed', 'timed mode created');
  eq(run.timeLimit, 60, 'time limit 60s');
  eq(run.timeLeft, 60, 'timeLeft starts at limit');
  eq(run.goal, 0, 'timed mode has no world goal');
  eq(run.timeUp, false, 'not timeUp at start');
  // run the clock nearly out on a clean field
  run.t = 59.9; run.obstacles = []; run.coinsArr = []; run.spawnTimer = 99; run.p.y = run.groundY - run.p.h; run.p.vy = 0; run.p.onGround = true;
  Logic.step(run, 1 / 120, null);
  ok(!run.ended, 'still running just before 60s');
  ok(run.timeLeft > 0 && run.timeLeft < 0.2, 'timeLeft counts down');
  run.t = 59.999; run.spawnTimer = 99;
  let steps = 0;
  while (!run.ended && steps < 20) { Logic.step(run, 1 / 120, null); steps++; }
  ok(run.ended, 'timed run ends at the limit');
  ok(run.timeUp === true, 'ended by time, not by death');
  ok(run.dead === false, 'timeup is not a death');
  eq(Math.round(run.timeLeft), 0, 'timeLeft reaches 0');
  ok(Math.abs(run.t - 60) < 0.05, 'ends at 60 seconds (t=' + run.t.toFixed(3) + ')');
  const ev = Logic.drainEvents(run);
  eq(ev.filter(e => e.type === 'timeup').length, 1, 'timeup event emitted once');
  eq(ev.filter(e => e.type === 'dead').length, 0, 'no death event on timeup');
  const scoreAtEnd = run.score;
  Logic.step(run, 1 / 120, { pressed: true });
  eq(run.score, scoreAtEnd, 'ended timed run does not advance');
  // timed run with the same seed is deterministic
  const a = Logic.createRun({ mode: 'timed', seed: 77, viewW: 360, viewH: 640 });
  const b = Logic.createRun({ mode: 'timed', seed: 77, viewW: 360, viewH: 640 });
  for (let i = 0; i < 600; i++) { Logic.step(a, 1 / 120, null); Logic.step(b, 1 / 120, null); }
  eq(a.score, b.score, 'timed mode deterministic');
}

section('online leaderboard (sanitize & merge)');
{
  globalThis.QOnlineConfig = { provider: 'jsonstorage', url: '', key: '' };
  eq(Online.isEnabled(), false, 'empty config disables online');
  eq(Online.cleanName('  a\u0000b<c>  def  '), 'abc def', 'name strips control/html and collapses spaces');
  eq(Online.cleanName('x'.repeat(40)).length, 16, 'name capped at 16');
  eq(Online.cleanName('   '), 'لاعب', 'empty name falls back');
  eq(Online.validateScore(100, 10), true, 'plausible score ok');
  eq(Online.validateScore(-1, 10), false, 'negative score rejected');
  eq(Online.validateScore('100', 10), false, 'non-number score rejected');
  eq(Online.validateScore(1e9, 3600), false, 'absurd score rejected');
  eq(Online.validateScore(600, 1), false, 'score over physics cap rejected');
  eq(Online.validateScore(590, 1), true, 'score at physics cap accepted');
  eq(Online.validateScore(1000, 40000), false, 'absurd seconds rejected');
  const e = Online.sanitizeEntry({ name: ' أحمد ', score: 123.9, seconds: 30, mode: 'timed', date: '2027-01-01', id: 'run:1' });
  eq(e.score, 123, 'entry score floored');
  eq(e.name, 'أحمد', 'entry name cleaned');
  eq(e.mode, 'timed', 'entry mode kept');
  eq(e.id, 'run:1', 'entry id kept');
  eq(Online.sanitizeEntry({ name: 'x', score: 600, seconds: 1 }), null, 'cheating entry dropped');
  const weird = Online.sanitizeEntry({ name: 'x', score: 5, mode: 'hack', date: 'bad' });
  eq(weird.mode, 'endless', 'unknown mode falls back');
  eq(weird.date, '', 'bad date cleared');
  ok(weird.id.length > 0, 'id generated when missing');
  const board = Online.sanitizeBoard({ board: [
    { id: 'a', name: 'a', score: 10 },
    { id: 'b', name: 'b', score: 90 },
    { id: 'a', name: 'a', score: 40 },
    { id: 'c', name: 'c', score: -5 },
    { id: 'd', name: 'd', score: 999999 },
    null
  ] });
  eq(board.length, 2, 'invalid entries filtered and duplicates merged');
  eq(board[0].id, 'b', 'sorted by score desc');
  eq(board[1].score, 40, 'duplicate id keeps best score');
  eq(Online.sanitizeBoard({}).length, 0, 'empty object board is empty');
  eq(Online.sanitizeBoard([]).length, 0, 'empty array board is empty');
  const many = [];
  for (let i = 0; i < 80; i++) many.push({ id: 'p' + i, name: 'p' + i, score: i, date: '2027-01-01' });
  eq(Online.sanitizeBoard(many).length, C.ONLINE.TOP_KEEP, 'board capped to TOP_KEEP');
  const merged = Online.mergeEntry([{ id: 'a', name: 'a', score: 50, mode: 'endless', date: '2027-01-01' }], { id: 'a', name: 'a', score: 40, mode: 'endless', date: '2027-01-01' });
  eq(merged[0].score, 50, 'lower duplicate does not overwrite');
  const merged2 = Online.mergeEntry([{ id: 'a', name: 'a', score: 50, mode: 'endless', date: '2027-01-01' }], { id: 'a', name: 'a', score: 70, mode: 'endless', date: '2027-01-01' });
  eq(merged2[0].score, 70, 'higher duplicate replaces');
  eq(Online.rankOf(merged2, 'a'), 1, 'rankOf finds entry');
  eq(Online.rankOf(merged2, 'zz'), 0, 'rankOf missing is 0');
}

section('online leaderboard (rate limit)');
{
  const store = memStore();
  const t0 = 1000000;
  ok(Online.canSubmit(t0, store), 'first submit allowed');
  for (let i = 0; i < 6; i++) Online.recordSubmit(t0 + i * 20000, store);
  eq(Online.canSubmit(t0 + 6 * 20000, store), false, '7th submit inside 10 minutes blocked');
  eq(Online.canSubmit(t0 + 5 * 20000 + 3000, store), false, 'min interval enforced');
  eq(Online.canSubmit(t0 + 11 * 60 * 1000, store), true, 'window expires after 10 minutes');
  const s2 = memStore();
  Online.recordSubmit(t0, s2);
  eq(Online.canSubmit(t0 + 1000, s2), false, 'min interval after one submit');
  eq(Online.canSubmit(t0 + C.ONLINE.MIN_INTERVAL_MS + 1, s2), true, 'allowed after min interval');
  Online.resetRate(s2);
  eq(Online.canSubmit(t0 + 1000, s2), true, 'resetRate clears limiter');
}

section('online leaderboard (network, mock fetch)');
{
  const mockRes = (status, body) => ({
    ok: status >= 200 && status < 300,
    status: status,
    json: () => Promise.resolve(body),
    text: () => Promise.resolve(JSON.stringify(body))
  });
  const store = memStore();
  const cfg = { provider: 'jsonstorage', url: 'https://jsonstorage.com/testbin', key: 'k-123' };
  globalThis.QOnlineConfig = cfg;
  eq(Online.isEnabled(), true, 'configured url enables online');

  let server = { v: 1, board: [{ id: 'other', name: 'سارة', score: 300, mode: 'endless', date: '2027-01-01' }] };
  const calls = [];
  const fetchOk = (url, init) => {
    calls.push({ url: url, init: init });
    if (!init || init.method === 'GET') return Promise.resolve(mockRes(200, server));
    if (init.method === 'PUT') {
      server = JSON.parse(init.body);
      return Promise.resolve(mockRes(200, { ok: true }));
    }
    return Promise.resolve(mockRes(405, {}));
  };

  async function onlineAndAdsTests() {
    let res = await Online.fetchTop({ fetchImpl: fetchOk, store: store });
    eq(res.ok, true, 'fetchTop ok');
    eq(res.board.length, 1, 'fetchTop returns remote board');
    eq(res.offline, false, 'fetchTop online flag');
    eq(calls[0].url, cfg.url, 'fetchTop uses configured url');
    eq(Online.getCache(store).board.length, 1, 'fetchTop caches board');

    const entry = { id: 'mine', name: 'أحمد', score: 900, seconds: 60, mode: 'timed', date: '2027-01-01' };
    const sub = await Online.submit(entry, { fetchImpl: fetchOk, store: store, now: 500000 });
    eq(sub.ok, true, 'submit ok');
    eq(sub.rank, 1, 'submit returns rank');
    eq(server.board.length, 2, 'remote board merged');
    eq(server.board[0].name, 'أحمد', 'submitted entry is top');
    const put = calls.filter(c => c.init && c.init.method === 'PUT')[0];
    ok(!!put, 'PUT sent');
    eq(put.init.headers['X-Bin-Key'], 'k-123', 'write key header sent');
    ok(put.init.headers['Content-Type'].indexOf('application/json') >= 0, 'json content type');
    ok(Online.getCache(store).board.some(x => x.id === 'mine'), 'submit updates cache');

    const rateLimited = await Online.submit({ id: 'mine2', name: 'أحمد', score: 10, seconds: 60 }, { fetchImpl: fetchOk, store: store, now: 510000 });
    eq(rateLimited.reason, 'rate', 'second immediate submit rate limited');

    const before = calls.length;
    const bad = await Online.submit({ id: 'm', name: 'x', score: 9999999 }, { fetchImpl: fetchOk, store: store, skipRate: true });
    eq(bad.reason, 'invalid', 'cheating score rejected before network');
    eq(calls.length, before, 'invalid entry does not hit the network');

    // offline: fetch rejects
    const store2 = memStore();
    Online.setCache(server.board, store2, 123);
    const offlineFetch = () => Promise.reject(new Error('offline'));
    const off = await Online.fetchTop({ fetchImpl: offlineFetch, store: store2 });
    eq(off.ok, false, 'fetchTop reports failure offline');
    eq(off.offline, true, 'offline flag');
    eq(off.board.length, 2, 'offline falls back to cached board');
    const stOff = await Online.submit({ id: 'x', name: 'x', score: 10, seconds: 60 }, { fetchImpl: offlineFetch, store: store2, now: 900000 });
    eq(stOff.ok, false, 'submit fails gracefully offline');
    eq(stOff.reason, 'offline', 'submit reason offline');
    ok(Online.canSubmit(900000, store2), 'failed submit does not consume rate limit');

    // HTTP 500
    const errFetch = () => Promise.resolve(mockRes(500, {}));
    const e500 = await Online.fetchTop({ fetchImpl: errFetch, store: store2 });
    eq(e500.ok, false, 'HTTP 500 handled');
    eq(e500.reason, 'http', 'HTTP 500 reason');
    // 404
    const nfFetch = () => Promise.resolve(mockRes(404, {}));
    const e404 = await Online.fetchTop({ fetchImpl: nfFetch, store: store2 });
    eq(e404.reason, 'not_found', 'HTTP 404 reported as not_found');
    // bad JSON shape
    const badFetch = () => Promise.resolve(mockRes(200, { nope: true }));
    const eBad = await Online.fetchTop({ fetchImpl: badFetch, store: store2 });
    eq(eBad.ok, false, 'unexpected shape rejected');
    eq(eBad.reason, 'bad_format', 'bad format reason');
    // timeout
    const hangFetch = () => new Promise(() => {});
    const t0 = Date.now();
    const eTimeout = await Online.fetchTop({ fetchImpl: hangFetch, store: store2, timeoutMs: 40 });
    eq(eTimeout.ok, false, 'timeout handled');
    ok(eTimeout.reason === 'timeout' || eTimeout.reason === 'offline', 'timeout reason');
    ok(Date.now() - t0 < 800, 'timeout resolves promptly');

    // disabled config never touches fetch
    globalThis.QOnlineConfig = { provider: 'jsonstorage', url: '', key: '' };
    let touched = false;
    const spy = () => { touched = true; return Promise.resolve(mockRes(200, {})); };
    const dis = await Online.fetchTop({ fetchImpl: spy, store: store2 });
    eq(dis.ok, false, 'disabled fetchTop not ok');
    eq(dis.reason, 'disabled', 'disabled reason');
    eq(touched, false, 'disabled never calls fetch');

    section('ads (flag, placeholder, SDK branches)');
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
  }
  globalThis.__runOnlineAndAdsTests = onlineAndAdsTests;
}

section('art renders all content');
{
  const noop = () => {};
  const grad = { addColorStop: noop };
  let ops = 0;
  const ctx = new Proxy({}, {
    get: (t, p) => {
      if (p === 'createLinearGradient' || p === 'createRadialGradient') return () => { ops++; return grad; };
      if (p in t) return t[p];
      return () => { ops++; };
    },
    set: (t, p, v) => { t[p] = v; ops++; return true; }
  });
  let threw = 0;
  for (const c of C.CHARS) {
    try { Art.drawCharacter(ctx, 40, 40, 22, c, { t: 1, running: true, grounded: true }); } catch (e) { threw++; }
    try { Art.drawCharacter(ctx, 40, 40, 22, c, { t: 2, running: false, vy: -300, dead: true }); } catch (e) { threw++; }
  }
  eq(threw, 0, 'every character draws without throwing');
  for (const w of C.WORLDS) {
    try { Art.drawBackground(ctx, 360, 640, 520, w, 120, 1.5); } catch (e) { threw++; }
  }
  for (const th of C.THEMES) {
    if (!th.palette) continue;
    try { Art.drawBackground(ctx, 360, 640, 520, Object.assign({ decor: th.decor }, th.palette), 120, 1.5); } catch (e) { threw++; }
  }
  eq(threw, 0, 'every world and theme background draws without throwing');
  ok(ops > 500, 'art actually issued canvas operations (' + ops + ')');
}

globalThis.__runOnlineAndAdsTests().then(function () {
  console.log('\n' + passed + ' passed, ' + failed + ' failed');
  if (failed) { console.error('\nFAILURES:\n' + failures.join('\n')); process.exit(1); }
});

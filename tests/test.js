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
  eq(C.WORLDS.length, 10, '10 worlds');
  ok(C.WORLDS.every((w, i) => w.goal > 0 && (i === 0 || w.goal > C.WORLDS[i - 1].goal)), 'goals increase');
  ok(C.WORLDS.every(w => w.sky.length === 2 && w.name), 'world palettes valid');
  eq(C.CHARS.filter(c => c.cost === 0).length, 1, 'one free character');
  eq(C.THEMES.filter(t => t.cost === 0).length, 1, 'one free theme');
  eq(C.TRAILS.filter(t => t.cost === 0).length, 1, 'one free trail');
  ok(C.CHARS.length >= 6, 'at least 6 characters');
  ok(C.MISSION_POOL.length >= 6, 'mission pool rich');
  ok(C.RIVAL_NAMES.length >= 8, 'rival names');
}

section('storage');
{
  const d = Storage.defaultSave();
  eq(d.v, 1, 'save version');
  eq(d.coins, 0, 'default coins 0');
  eq(d.unlockedWorlds, 1, 'one world unlocked');
  eq(d.worldDone.length, 10, 'worldDone length');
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
  eq(bad.unlockedWorlds, 10, 'unlocked clamped to 10');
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

console.log('\n' + passed + ' passed, ' + failed + ' failed');
if (failed) { console.error('\nFAILURES:\n' + failures.join('\n')); process.exit(1); }

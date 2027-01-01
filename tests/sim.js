/* قفزة — headless simulation: 1000s of frames, autopilot fairness, fuzz invariants (node tests/sim.js) */
'use strict';
const C = require('../js/config.js');
const Logic = require('../js/logic.js');

const T = C.TUNING;
const STEP = 1 / 120;
let passed = 0, failed = 0;
function ok(cond, msg) { if (cond) passed++; else { failed++; console.error('  ✗ ' + msg); } }
function section(n) { console.log('\n# ' + n); }
function eqApprox(a, b, msg) { ok(Math.abs(a - b) < 1e-6, msg + ' (got ' + a + ')'); }

function jumpWindow(h) {
  const disc = T.JUMP_V * T.JUMP_V - 2 * T.GRAVITY * h;
  if (disc <= 0) return null;
  const sq = Math.sqrt(disc);
  return { t1: (T.JUMP_V - sq) / T.GRAVITY, t2: (T.JUMP_V + sq) / T.GRAVITY };
}

function autopilot(run) {
  const p = run.p;
  if (!p.onGround) return false;
  let next = null;
  for (const o of run.obstacles) {
    if (o.x + o.w < run.playerX + p.w) continue;
    if (!next || o.x < next.x) next = o;
  }
  if (!next || next.type === 'bird') return false;
  const d = next.x - (run.playerX + p.w);
  if (d < -2) return false;
  const tau = d / run.speed;
  const win = jumpWindow(next.h + 1);
  if (!win) return false;
  const L = (next.w + p.w + 10) / run.speed;
  let start = win.t2 - L - 0.015;
  if (start < win.t1) start = win.t1;
  return tau <= start;
}

function checkInvariants(run, label) {
  const bad = [];
  if (!Number.isFinite(run.score) || run.score < 0) bad.push('score');
  if (!Number.isFinite(run.coins) || run.coins < 0) bad.push('coins');
  if (!Number.isFinite(run.speed) || run.speed < T.START_SPEED - 1e-6 || run.speed > T.MAX_SPEED + 1e-6) bad.push('speed');
  if (!Number.isFinite(run.p.y) || !Number.isFinite(run.p.vy)) bad.push('player');
  if (run.spawnTimer > 50 || run.spawnTimer < -1) bad.push('spawnTimer');
  if (run.obstacles.some(o => !Number.isFinite(o.x) || !Number.isFinite(o.y))) bad.push('obstacle coords');
  if (run.coinsArr.some(c => !Number.isFinite(c.x) || !Number.isFinite(c.y))) bad.push('coin coords');
  if (bad.length) { failed++; console.error('  ✗ invariant ' + label + ': ' + bad.join(', ')); return false; }
  return true;
}

section('autopilot fairness (fixed seeds, 120s each)');
{
  const seeds = [1, 7, 42, 2027, 99991];
  let totalScore = 0;
  for (const seed of seeds) {
    const run = Logic.createRun({ mode: 'endless', seed, viewW: 360, viewH: 640 });
    let steps = 0, goals = 0, prevScore = 0, monotonic = true;
    const input = { pressed: false };
    while (!run.ended && steps < 120 * 120) {
      input.pressed = autopilot(run);
      Logic.step(run, STEP, input);
      if (run.score < prevScore) monotonic = false;
      prevScore = run.score;
      const ev = Logic.drainEvents(run);
      for (const e of ev) if (e.type === 'goal') goals++;
      if (steps % 240 === 0) checkInvariants(run, 'seed ' + seed + ' step ' + steps);
      steps++;
    }
    console.log('  seed ' + seed + ': survived ' + run.t.toFixed(1) + 's, score ' + run.score + ', coins ' + run.coins + ', obstacles ' + run.obstaclesCleared + ', speed ' + run.speed.toFixed(1) + (run.dead ? ' (died at x=' + run.obstacles.filter(o => o.x < run.playerX + 40 && o.x > run.playerX - 80).map(o => o.type).join(',') + ')' : ''));
    ok(!run.dead, 'autopilot survives 120s with seed ' + seed);
    ok(run.score > 600, 'score grows beyond 600 with seed ' + seed);
    ok(run.obstaclesCleared > 40, 'many obstacles cleared with seed ' + seed);
    ok(run.speed > T.START_SPEED + 100, 'speed ramps up with seed ' + seed);
    ok(monotonic, 'score never decreases with seed ' + seed);
    checkInvariants(run, 'final seed ' + seed);
    totalScore += run.score;
  }
  ok(totalScore > 5000, 'aggregate score healthy');
}

section('do-nothing run ends quickly');
{
  const run = Logic.createRun({ seed: 5, viewW: 360, viewH: 640 });
  let steps = 0;
  while (!run.ended && steps < 120 * 30) { Logic.step(run, STEP, { pressed: false }); steps++; }
  ok(run.ended && run.dead, 'idle player dies');
  ok(run.t < 15, 'idle player dies early (t=' + run.t.toFixed(2) + ')');
  ok(run.score >= 0 && run.coins === 0, 'idle run has no coins and valid score');
  const ev = Logic.drainEvents(run);
  ok(ev.filter(e => e.type === 'dead').length === 1, 'one death event');
  const scoreAtEnd = run.score;
  Logic.step(run, STEP, { pressed: true });
  ok(run.score === scoreAtEnd, 'ended run does not advance');
}

section('world mode goal triggers once');
{
  const run = Logic.createRun({ mode: 'world', worldIdx: 0, seed: 11, viewW: 360, viewH: 640 });
  ok(run.goal === C.WORLDS[0].goal, 'world goal from config');
  let goalEvents = 0, steps = 0;
  const input = { pressed: false };
  while (!run.ended && steps < 120 * 60) {
    input.pressed = autopilot(run);
    Logic.step(run, STEP, input);
    for (const e of Logic.drainEvents(run)) if (e.type === 'goal') goalEvents++;
    if (run.goalReached) {
      // keep playing 5 more seconds to make sure goal fires once and run continues
      for (let i = 0; i < 600; i++) {
        input.pressed = autopilot(run);
        Logic.step(run, STEP, input);
        for (const e of Logic.drainEvents(run)) if (e.type === 'goal') goalEvents++;
        if (run.ended) break;
      }
      break;
    }
    steps++;
  }
  ok(run.goalReached, 'world goal reached');
  ok(goalEvents === 1, 'goal event fired exactly once (got ' + goalEvents + ')');
  ok(run.score >= run.goal, 'score above goal');
}

section('difficulty curve & spawner sanity');
{
  for (let t = 0; t <= 240; t += 1) {
    const s0 = Logic.speedAt(t), s1 = Logic.speedAt(t + 1);
    ok(s1 >= s0 - 1e-9 && s1 <= T.MAX_SPEED + 1e-9, 'speed monotonic & capped at t=' + t);
    if (s1 < s0 - 1e-9) break;
  }
  const run = Logic.createRun({ seed: 123, viewW: 360, viewH: 640 });
  let minGap = Infinity, last = null, steps = 0;
  const input = { pressed: false };
  while (!run.ended && steps < 120 * 90) {
    input.pressed = autopilot(run);
    Logic.step(run, STEP, input);
    for (const o of run.obstacles) {
      if (o !== last && last && !o._seen && o.x > run.viewW - 10) {
        o._seen = true;
        if (last.x !== undefined) minGap = Math.min(minGap, o.x - last.x);
        last = o;
      } else if (o !== last && o._seen === undefined && o.x > run.viewW - 10) {
        o._seen = true;
        if (last) minGap = Math.min(minGap, o.x - last.x);
        last = o;
      }
    }
    steps++;
  }
  ok(minGap > 120, 'spawn spacing stays playable (min gap ' + Math.round(minGap) + ')');
  ok(run.obstacles.length < 20, 'obstacle list stays bounded');
  ok(run.coinsArr.length < 60, 'coin list stays bounded');
}

section('new worlds 11-12 reachable by autopilot');
{
  for (const wi of [10, 11]) {
    const run = Logic.createRun({ mode: 'world', worldIdx: wi, seed: 31 + wi, viewW: 360, viewH: 640 });
    const input = { pressed: false };
    let steps = 0;
    while (!run.ended && !run.goalReached && steps < 120 * 150) {
      input.pressed = autopilot(run);
      Logic.step(run, STEP, input);
      Logic.drainEvents(run);
      steps++;
    }
    console.log('  world ' + wi + ' (' + C.WORLDS[wi].name + ', goal ' + C.WORLDS[wi].goal + '): reached in ' + run.t.toFixed(1) + 's, score ' + run.score);
    ok(run.goalReached, 'world ' + (wi + 1) + ' goal reachable with autopilot');
    ok(run.score >= C.WORLDS[wi].goal, 'world ' + (wi + 1) + ' score passes goal');
    ok(!run.dead, 'autopilot survives world ' + (wi + 1));
  }
}

section('timed mode (60s score attack)');
{
  for (const seed of [3, 42]) {
    const run = Logic.createRun({ mode: 'timed', seed, viewW: 360, viewH: 640 });
    const input = { pressed: false };
    let steps = 0, timeups = 0;
    while (!run.ended && steps < 120 * 90) {
      input.pressed = autopilot(run);
      Logic.step(run, STEP, input);
      for (const e of Logic.drainEvents(run)) if (e.type === 'timeup') timeups++;
      if (steps % 600 === 0) checkInvariants(run, 'timed ' + seed);
      steps++;
    }
    console.log('  timed seed ' + seed + ': ended at ' + run.t.toFixed(2) + 's, score ' + run.score + ', coins ' + run.coins + ', timeUp ' + run.timeUp);
    ok(run.ended, 'timed run ends');
    ok(run.timeUp && !run.dead, 'timed run ends by clock, not death');
    ok(Math.abs(run.t - 60) < 0.03, 'timed run lasts 60s');
    eqApprox(run.timeLeft, 0, 'timeLeft is 0');
    ok(timeups === 1, 'one timeup event');
    ok(run.score > 1500, 'timed score healthy (got ' + run.score + ')');
    checkInvariants(run, 'timed final ' + seed);
  }
}

section('fuzz: random inputs, invariants hold');
{
  let deaths = 0, runs = 0;
  const rng = (function () { let a = 77; return function () { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })();
  for (let i = 0; i < 40; i++) {
    const run = Logic.createRun({ mode: i % 3 === 0 ? 'world' : 'endless', worldIdx: i % C.WORLDS.length, seed: 1000 + i, viewW: 320 + (i % 3) * 40, viewH: 560 + (i % 4) * 60 });
    const input = { pressed: false };
    let steps = 0;
    while (!run.ended && steps < 2400) {
      input.pressed = rng() < 0.06;
      Logic.step(run, STEP, input);
      if (steps % 300 === 0) checkInvariants(run, 'fuzz ' + i);
      steps++;
    }
    runs++;
    if (run.dead) deaths++;
    checkInvariants(run, 'fuzz end ' + i);
    ok(run.score >= 0 && Number.isFinite(run.score), 'fuzz score valid ' + i);
  }
  console.log('  fuzz runs: ' + runs + ', deaths: ' + deaths);
  ok(runs === 40, 'all fuzz runs completed');
}

section('resize while running');
{
  const run = Logic.createRun({ seed: 9, viewW: 360, viewH: 640 });
  for (let i = 0; i < 300; i++) { Logic.step(run, STEP, { pressed: i === 10 }); Logic.drainEvents(run); }
  Logic.resizeRun(run, 420, 800);
  ok(run.viewW === 420 && run.viewH === 800, 'view updated');
  ok(run.p.y <= run.groundY - run.p.h + 1, 'player clamped to new ground');
  for (let i = 0; i < 120; i++) { Logic.step(run, STEP, { pressed: false }); Logic.drainEvents(run); }
  checkInvariants(run, 'after resize');
}

section('performance (100k steps)');
{
  const run = Logic.createRun({ seed: 3, viewW: 360, viewH: 640 });
  const input = { pressed: false };
  let steps = 0, t0 = process.hrtime.bigint();
  while (steps < 100000) {
    if (run.ended) { const r2 = Logic.createRun({ seed: 3 + steps, viewW: 360, viewH: 640 }); Object.assign(run, r2); }
    input.pressed = autopilot(run);
    Logic.step(run, STEP, input);
    Logic.drainEvents(run);
    steps++;
  }
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  console.log('  100,000 steps in ' + ms.toFixed(1) + ' ms (' + (steps / ms * 1000 / 1000).toFixed(0) + 'k steps/s)');
  ok(ms < 3000, 'logic fast enough for 60fps budget');
}

console.log('\n' + passed + ' passed, ' + failed + ' failed');
if (failed) process.exit(1);

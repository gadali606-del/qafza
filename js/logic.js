/* قفزة — pure game logic: physics, spawner, collisions, scoring (Node-testable) */
(function (root) {
  'use strict';
  var C = root.QConfig || (typeof require === 'function' ? require('./config.js') : null);
  var RNG = root.QRng || (typeof require === 'function' ? require('./rng.js') : null);
  var T = C.TUNING;

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function speedAt(t) {
    var x = T.START_SPEED + (T.MAX_SPEED - T.START_SPEED) * (1 - Math.exp(-Math.max(0, t) / T.SPEED_RAMP_TAU));
    return Math.min(T.MAX_SPEED, x);
  }

  function groundFor(viewH) {
    return viewH - clamp(viewH * 0.18, 84, 140);
  }

  function playerXFor(viewW) {
    return clamp(viewW * 0.2, 52, 100);
  }

  function createRun(opts) {
    opts = opts || {};
    var viewW = opts.viewW || 360;
    var viewH = opts.viewH || 640;
    var mode = opts.mode === 'world' ? 'world' : (opts.mode === 'timed' ? 'timed' : 'endless');
    var worldIdx = clamp(Math.floor(opts.worldIdx || 0), 0, C.WORLDS.length - 1);
    var seed = (opts.seed == null ? Date.now() : opts.seed) >>> 0;
    var gy = groundFor(viewH);
    var timeLimit = mode === 'timed' ? T.TIMED_SECONDS : 0;
    var run = {
      mode: mode,
      worldIdx: worldIdx,
      goal: mode === 'world' ? C.WORLDS[worldIdx].goal : 0,
      goalReached: false,
      timeLimit: timeLimit,
      timeLeft: timeLimit,
      timeUp: false,
      dead: false,
      ended: false,
      seed: seed,
      rng: RNG.mulberry32(seed),
      t: 0,
      dist: 0,
      speed: T.START_SPEED,
      score: 0,
      coins: 0,
      jumps: 0,
      obstaclesCleared: 0,
      viewW: viewW,
      viewH: viewH,
      groundY: gy,
      playerX: playerXFor(viewW),
      p: { y: gy - T.PLAYER_H, vy: 0, onGround: true, coyote: 0, buffer: 0, w: T.PLAYER_W, h: T.PLAYER_H },
      obstacles: [],
      coinsArr: [],
      spawnTimer: T.FIRST_OBSTACLE_T,
      lastSpawn: '',
      events: []
    };
    return run;
  }

  function emit(run, type, data) {
    if (!run.events) run.events = [];
    run.events.push({ type: type, data: data || null });
  }

  function jump(run) {
    var p = run.p;
    p.vy = -T.JUMP_V;
    p.onGround = false;
    p.coyote = 0;
    p.buffer = 0;
    run.jumps++;
    emit(run, 'jump');
  }

  function spawnPattern(run) {
    var rng = run.rng;
    var x = run.viewW + 50;
    var roll = rng();
    var type = 'low';
    if (run.t > T.BIRD_FROM_T && roll < 0.22 && run.lastSpawn !== 'bird') {
      type = 'bird';
    } else if (run.t > T.WIDE_FROM_T && roll < 0.40) {
      type = 'wide';
    } else if (run.t > T.TALL_FROM_T && roll < 0.64) {
      type = 'tall';
    }
    var o;
    var i, k;
    if (type === 'bird') {
      o = {
        type: 'bird', x: x, y: run.groundY - 97 - rng() * 6, w: 30, h: 22,
        passed: false, phase: rng() * Math.PI * 2
      };
    } else if (type === 'wide') {
      var ww = 56 + rng() * 20;
      var wh = 20 + rng() * 4;
      o = { type: 'wide', x: x, y: run.groundY - wh, w: ww, h: wh, passed: false };
    } else if (type === 'tall') {
      var th = 46 + rng() * 12;
      o = { type: 'tall', x: x, y: run.groundY - th, w: 20, h: th, passed: false };
    } else {
      var lw = 24 + rng() * 8;
      var lh = 24 + rng() * 8;
      o = { type: 'low', x: x, y: run.groundY - lh, w: lw, h: lh, passed: false };
    }
    run.obstacles.push(o);
    run.lastSpawn = type;

    if (type === 'bird') {
      if (rng() < 0.55) {
        for (i = 0; i < 4; i++) {
          run.coinsArr.push({ x: o.x - 6 + i * 17, y: run.groundY - 30, r: T.COIN_R, taken: false });
        }
      }
    } else if (rng() < 0.72) {
      var base = o.h + 24;
      for (i = 0; i < 5; i++) {
        k = i - 2;
        run.coinsArr.push({
          x: o.x + o.w / 2 + k * 19,
          y: run.groundY - base - (2 - Math.abs(k)) * 11,
          r: T.COIN_R,
          taken: false
        });
      }
    }

    var gap = 0.95 + rng() * 0.65;
    if (type === 'bird') gap += 0.35;
    if (type === 'wide') gap += 0.12;
    run.spawnTimer = gap;
  }

  function hitsObstacle(run, o) {
    var p = run.p;
    var px1 = run.playerX + 5, px2 = run.playerX + p.w - 5;
    var py1 = p.y + 4, py2 = p.y + p.h - 1;
    var m = o.type === 'bird' ? 5 : 3;
    var ox1 = o.x + m, ox2 = o.x + o.w - m;
    var oy1 = o.y + (o.type === 'bird' ? 4 : m), oy2 = o.y + o.h;
    return px1 < ox2 && px2 > ox1 && py1 < oy2 && py2 > oy1;
  }

  function touchesCoin(run, c) {
    var p = run.p;
    var px1 = run.playerX + 2, px2 = run.playerX + p.w;
    var py1 = p.y + 2, py2 = p.y + p.h;
    var nx = clamp(c.x, px1, px2);
    var ny = clamp(c.y, py1, py2);
    var dx = c.x - nx, dy = c.y - ny;
    var rr = c.r + 3;
    return dx * dx + dy * dy <= rr * rr;
  }

  /* advance one fixed step. input: {pressed:boolean} (press consumed) */
  function step(run, dt, input) {
    if (!run || run.ended) return run;
    dt = clamp(dt || 0, 0, T.MAX_DT);
    if (dt <= 0) return run;

    run.t += dt;
    if (run.mode === 'timed') {
      run.timeLeft = Math.max(0, run.timeLimit - run.t);
    }
    run.speed = speedAt(run.t);
    var dx = run.speed * dt;
    run.dist += dx;

    var p = run.p;
    if (input && input.pressed) {
      p.buffer = T.BUFFER;
      input.pressed = false;
    }

    if (p.onGround) p.coyote = T.COYOTE;
    else p.coyote = Math.max(0, p.coyote - dt);

    if (p.buffer > 0 && p.coyote > 0) {
      jump(run);
    }
    if (p.buffer > 0) p.buffer = Math.max(0, p.buffer - dt);

    p.vy += T.GRAVITY * dt;
    if (p.vy > 1400) p.vy = 1400;
    p.y += p.vy * dt;

    var floorY = run.groundY - p.h;
    if (p.y >= floorY) {
      if (!p.onGround) emit(run, 'land');
      p.y = floorY;
      p.vy = 0;
      p.onGround = true;
    } else {
      p.onGround = false;
    }

    var i, o, c, n;

    // obstacles
    n = 0;
    for (i = 0; i < run.obstacles.length; i++) {
      o = run.obstacles[i];
      o.x -= dx;
      if (!o.passed && o.x + o.w < run.playerX) {
        o.passed = true;
        run.obstaclesCleared++;
        emit(run, 'clear');
      }
      if (o.x + o.w > -60) run.obstacles[n++] = o;
    }
    run.obstacles.length = n;

    // coins
    n = 0;
    for (i = 0; i < run.coinsArr.length; i++) {
      c = run.coinsArr[i];
      c.x -= dx;
      if (!c.taken && touchesCoin(run, c)) {
        c.taken = true;
        run.coins++;
        emit(run, 'coin', { x: c.x, y: c.y });
      }
      if (!c.taken && c.x + c.r > -20) run.coinsArr[n++] = c;
    }
    run.coinsArr.length = n;

    // spawner
    run.spawnTimer -= dt;
    if (run.spawnTimer <= 0) spawnPattern(run);

    run.score = Math.floor(run.dist * T.SCORE_PER_UNIT) + run.coins * T.COIN_SCORE;

    if (run.mode === 'world' && !run.goalReached && run.score >= run.goal) {
      run.goalReached = true;
      emit(run, 'goal');
    }

    // timed mode: the clock ends the run cleanly (not a death)
    if (run.mode === 'timed' && run.t >= run.timeLimit) {
      run.t = run.timeLimit;
      run.timeLeft = 0;
      run.timeUp = true;
      run.ended = true;
      emit(run, 'timeup');
      return run;
    }

    // collisions
    for (i = 0; i < run.obstacles.length; i++) {
      if (hitsObstacle(run, run.obstacles[i])) {
        run.dead = true;
        run.ended = true;
        emit(run, 'dead');
        break;
      }
    }
    return run;
  }

  function bgWorldIndex(run) {
    if (run.mode === 'world') return run.worldIdx;
    return Math.floor(run.score / 450) % C.WORLDS.length;
  }

  function resizeRun(run, viewW, viewH) {
    var oldGround = run.groundY;
    run.viewW = viewW;
    run.viewH = viewH;
    run.groundY = groundFor(viewH);
    run.playerX = playerXFor(viewW);
    var above = oldGround - run.p.y; // distance of player's top above old ground
    run.p.y = run.groundY - above;
    if (run.p.y > run.groundY - run.p.h) run.p.y = run.groundY - run.p.h;
    // keep obstacle bottoms on the new ground
    for (var i = 0; i < run.obstacles.length; i++) {
      var o = run.obstacles[i];
      if (o.type !== 'bird') o.y = run.groundY - o.h;
      else o.y = run.groundY - 97 - 3;
    }
    for (var j = 0; j < run.coinsArr.length; j++) {
      var c = run.coinsArr[j];
      if (c.y > oldGround - 45) c.y = run.groundY - 30;
    }
    return run;
  }

  function drainEvents(run) {
    var ev = run.events || [];
    run.events = [];
    return ev;
  }

  var QLogic = {
    TUNING: T,
    clamp: clamp,
    speedAt: speedAt,
    groundFor: groundFor,
    playerXFor: playerXFor,
    createRun: createRun,
    step: step,
    spawnPattern: spawnPattern,
    hitsObstacle: hitsObstacle,
    touchesCoin: touchesCoin,
    bgWorldIndex: bgWorldIndex,
    resizeRun: resizeRun,
    drainEvents: drainEvents
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = QLogic;
  root.QLogic = QLogic;
})(typeof globalThis !== 'undefined' ? globalThis : this);

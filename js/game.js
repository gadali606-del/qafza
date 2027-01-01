/* قفزة — canvas engine: fixed-step loop, rendering, particles, input, idle menu scene */
(function (root) {
  'use strict';
  var C = root.QConfig;
  var L = root.QLogic;
  var Art = root.QArt;
  var T = C.TUNING;
  var STEP = 1 / 120;

  var QGame = {
    canvas: null,
    ctx: null,
    cb: {},
    state: 'idle', // idle | playing | paused | dead
    dpr: 1,
    cssW: 360,
    cssH: 640,
    scale: 1,
    VW: 360,
    VH: 640,
    groundY: 520,
    playerX: 72,
    run: null,
    finished: false,
    input: { pressed: false },
    charDef: null,
    trailDef: null,
    themeDef: null,   // custom palette (endless shop theme) or null = auto/world
    best: 0,
    idleWorldIdx: 0,
    lastHudKey: '',
    lastHudAt: 0,
    acc: 0,
    lastNow: 0,
    raf: 0,
    time: 0,
    particles: [],
    squash: 0,
    shake: 0,
    flash: 0,
    trailTimer: 0,
    reduceMotion: false,
    bound: false,

    init: function (canvas, callbacks) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.cb = callbacks || {};
      this.charDef = C.CHARS[0];
      this.trailDef = C.TRAILS[0];
      this.reduceMotion = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
      this.resize();
      if (root.addEventListener) {
        root.addEventListener('resize', this._onResize.bind(this));
        root.addEventListener('orientationchange', this._onResize.bind(this));
        root.addEventListener('keydown', this._onKey.bind(this));
      }
      if (root.visualViewport && root.visualViewport.addEventListener) {
        root.visualViewport.addEventListener('resize', this._onResize.bind(this));
      }
      this._bindPointer();
      this._bindVisibility();
      this.lastNow = performance.now();
      var self = this;
      this.raf = root.requestAnimationFrame(function tick(now) {
        self.raf = root.requestAnimationFrame(tick);
        self._frame(now);
      });
      return this;
    },

    _bindPointer: function () {
      var self = this;
      var c = this.canvas;
      var down = function (e) {
        if (self.state !== 'playing') return;
        if (e && e.preventDefault) e.preventDefault();
        self.input.pressed = true;
      };
      if (root.PointerEvent) {
        c.addEventListener('pointerdown', down, { passive: false });
      } else {
        c.addEventListener('touchstart', down, { passive: false });
        c.addEventListener('mousedown', down, { passive: false });
      }
      c.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      // stop double-tap zoom / scroll gestures on the canvas
      c.addEventListener('touchmove', function (e) { e.preventDefault(); }, { passive: false });
    },

    _bindVisibility: function () {
      var self = this;
      if (typeof document === 'undefined') return;
      document.addEventListener('visibilitychange', function () {
        if (document.hidden && self.state === 'playing') {
          self.state = 'paused';
          if (self.cb.onAutoPause) self.cb.onAutoPause();
        }
      });
    },

    _onKey: function (e) {
      if (this.state === 'playing') {
        if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
          e.preventDefault();
          this.input.pressed = true;
        }
      }
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (this.cb.onPauseKey) this.cb.onPauseKey();
      }
    },

    _onResize: function () { this.resize(); },

    resize: function () {
      var c = this.canvas;
      if (!c) return;
      var rect = c.getBoundingClientRect();
      var cssW = Math.max(200, rect.width || c.clientWidth || 360);
      var cssH = Math.max(240, rect.height || c.clientHeight || 640);
      this.cssW = cssW;
      this.cssH = cssH;
      this.dpr = Math.min(2, root.devicePixelRatio || 1);
      var pw = Math.round(cssW * this.dpr), ph = Math.round(cssH * this.dpr);
      if (c.width !== pw || c.height !== ph) {
        c.width = pw;
        c.height = ph;
      }
      // choose zoom: world stays playable on phones and desktop, view width 320..440
      var scale = Math.min(2.0, Math.max(0.8, Math.min(cssW, cssH) / 360));
      if (cssW / scale > 440) scale = cssW / 440;
      if (cssH / scale < 320) scale = cssH / 320;
      this.scale = scale;
      this.VW = cssW / scale;
      this.VH = cssH / scale;
      this.groundY = L.groundFor(this.VH);
      this.playerX = L.playerXFor(this.VW);
      if (this.run) L.resizeRun(this.run, this.VW, this.VH);
    },

    setIdle: function (opts) {
      opts = opts || {};
      if (opts.charDef) this.charDef = opts.charDef;
      if (opts.trailDef) this.trailDef = opts.trailDef;
      if (opts.themeDef !== undefined) this.themeDef = opts.themeDef;
      if (opts.worldIdx != null) this.idleWorldIdx = opts.worldIdx;
      this.state = 'idle';
      this.run = null;
      this.particles = [];
      this.finished = true;
      this.idle = this.idle || { t: 0, dist: 0, y: 0, vy: 0, onGround: true, nextJump: 2.2, squash: 0 };
    },

    startRun: function (opts) {
      opts = opts || {};
      this.resize();
      if (opts.charDef) this.charDef = opts.charDef;
      if (opts.trailDef) this.trailDef = opts.trailDef;
      this.themeDef = opts.themeDef || null;
      this.best = Math.max(0, opts.best || 0);
      this.run = L.createRun({
        mode: opts.mode,
        worldIdx: opts.worldIdx || 0,
        seed: opts.seed == null ? (Date.now() & 0x7fffffff) : opts.seed,
        viewW: this.VW,
        viewH: this.VH
      });
      this.finished = false;
      this.particles = [];
      this.acc = 0;
      this.shake = 0;
      this.flash = 0;
      this.squash = 0;
      this.trailTimer = 0;
      this.input.pressed = false;
      this.lastHudKey = '';
      this.state = 'playing';
      this.lastNow = performance.now();
      return this.run;
    },

    pause: function () {
      if (this.state === 'playing') this.state = 'paused';
    },

    resume: function () {
      if (this.state === 'paused') {
        this.state = 'playing';
        this.lastNow = performance.now();
        this.acc = 0;
      }
    },

    currentWorld: function (run) {
      if (this.themeDef) {
        return Object.assign({ name: 'ثيم', emoji: '🎨' }, this.themeDef);
      }
      if (run) return C.WORLDS[L.bgWorldIndex(run)];
      return C.WORLDS[this.idleWorldIdx % C.WORLDS.length];
    },

    _frame: function (now) {
      var dt = Math.min(0.1, Math.max(0, (now - this.lastNow) / 1000));
      this.lastNow = now;
      this.time += dt;
      if (this.state === 'playing' && this.run) {
        this.acc += dt;
        var guard = 0;
        while (this.acc >= STEP && guard < 12 && this.state === 'playing') {
          L.step(this.run, STEP, this.input);
          this.acc -= STEP;
          guard++;
          this._drain(this.run);
          if (this.run.ended) break;
        }
        if (this.acc > STEP * 12) this.acc = 0;
        this._emitTrail(dt);
        if (this.run && this.run.mode === 'timed') this._hud();
      } else if (this.state === 'idle') {
        this._stepIdle(dt);
      }
      this._updateParticles(dt);
      if (this.squash < 0) this.squash = Math.min(0, this.squash + dt * 5);
      if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 14);
      if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 3);
      this._render();
    },

    _drain: function (run) {
      var ev = L.drainEvents(run);
      for (var i = 0; i < ev.length; i++) {
        var e = ev[i];
        if (e.type === 'jump') {
          this._dust(this.playerX + 10, this.groundY, 5);
          if (this.cb.onEvent) this.cb.onEvent('jump');
        } else if (e.type === 'land') {
          this.squash = -1;
          this._dust(this.playerX + 14, this.groundY, 4);
          if (this.cb.onEvent) this.cb.onEvent('land');
        } else if (e.type === 'coin') {
          this._sparkle(e.data.x, e.data.y);
          if (this.cb.onEvent) this.cb.onEvent('coin');
        } else if (e.type === 'goal') {
          this._confetti();
          if (this.cb.onEvent) this.cb.onEvent('goal');
        } else if (e.type === 'timeup') {
          this._confetti();
          if (this.cb.onEvent) this.cb.onEvent('timeup');
        } else if (e.type === 'dead') {
          this.shake = 1;
          this.flash = 1;
          this._burst(this.playerX + 14, run.p.y + run.p.h / 2);
          if (this.cb.onEvent) this.cb.onEvent('hit');
          this._finish();
        }
      }
      if (this.run && this.run.ended && !this.finished) this._finish();
      this._hud();
    },

    _finish: function () {
      if (this.finished || !this.run) return;
      this.finished = true;
      this.state = 'dead';
      var r = this.run;
      var stats = {
        mode: r.mode,
        worldIdx: r.worldIdx,
        score: r.score,
        coins: r.coins,
        jumps: r.jumps,
        obstaclesCleared: r.obstaclesCleared,
        seconds: r.t,
        timeUp: !!r.timeUp,
        timeLimit: r.timeLimit || 0,
        goalReached: r.goalReached,
        goal: r.goal,
        bestBefore: this.best,
        newBest: r.score > this.best,
        seed: r.seed,
        dist: r.dist
      };
      if (this.cb.onGameOver) this.cb.onGameOver(stats);
    },

    _hud: function () {
      if (!this.run || !this.cb.onHud) return;
      var r = this.run;
      var secs = r.mode === 'timed' ? Math.ceil(r.timeLeft) : 0;
      var key = r.score + '|' + r.coins + '|' + (r.goalReached ? 1 : 0) + '|' + secs;
      if (key === this.lastHudKey) return;
      this.lastHudKey = key;
      this.cb.onHud({
        score: r.score,
        coins: r.coins,
        best: Math.max(this.best, r.score),
        goal: r.goal,
        goalReached: r.goalReached,
        timeLeft: r.mode === 'timed' ? r.timeLeft : 0,
        timeLimit: r.timeLimit || 0,
        worldName: this.currentWorld(r).name,
        mode: r.mode
      });
    },

    _stepIdle: function (dt) {
      var s = this.idle;
      s.t += dt;
      s.dist += 120 * dt;
      s.nextJump -= dt;
      if (s.nextJump <= 0 && s.onGround) {
        s.vy = -T.JUMP_V * 0.82;
        s.onGround = false;
        s.nextJump = 2.1 + (Math.sin(s.t * 0.7) + 1) * 0.6;
        this._dust(this.playerX + 10, this.groundY, 3);
      }
      if (!s.onGround) {
        s.vy += T.GRAVITY * dt;
        s.y += s.vy * dt;
        if (s.y >= 0) { s.y = 0; s.vy = 0; s.onGround = true; s.squash = -1; }
      }
      if (s.squash < 0) s.squash = Math.min(0, s.squash + dt * 5);
    },

    /* ---------- particles ---------- */
    _addParticle: function (p) {
      if (this.particles.length > 220) return;
      p.max = p.life;
      p.rot = p.rot || 0;
      p.vr = p.vr || 0;
      this.particles.push(p);
    },

    _dust: function (x, y, n) {
      var count = this.reduceMotion ? Math.ceil(n / 2) : n;
      for (var i = 0; i < count; i++) {
        this._addParticle({
          x: x + (Math.random() - 0.5) * 12, y: y - Math.random() * 4,
          vx: -40 - Math.random() * 80, vy: -20 - Math.random() * 60,
          life: 0.35 + Math.random() * 0.25, size: 2 + Math.random() * 3,
          color: 'rgba(255,255,255,0.65)', kind: 'dot', grav: 60
        });
      }
    },

    _sparkle: function (x, y) {
      var n = this.reduceMotion ? 4 : 8;
      for (var i = 0; i < n; i++) {
        var a = Math.random() * Math.PI * 2;
        var sp = 40 + Math.random() * 90;
        this._addParticle({
          x: x, y: y, vx: Math.cos(a) * sp - 60, vy: Math.sin(a) * sp,
          life: 0.35 + Math.random() * 0.2, size: 3 + Math.random() * 2,
          color: i % 2 ? '#ffe066' : '#ffb020', kind: 'star', grav: 0, rot: Math.random() * 6, vr: 6
        });
      }
    },

    _burst: function (x, y) {
      var n = this.reduceMotion ? 8 : 18;
      for (var i = 0; i < n; i++) {
        var a = Math.random() * Math.PI * 2;
        var sp = 60 + Math.random() * 180;
        this._addParticle({
          x: x, y: y, vx: Math.cos(a) * sp - 60, vy: Math.sin(a) * sp - 80,
          life: 0.45 + Math.random() * 0.35, size: 3 + Math.random() * 3,
          color: i % 3 === 0 ? this.charDef.body : (i % 3 === 1 ? '#ff8a1f' : '#ffffff'),
          kind: 'dot', grav: 300
        });
      }
    },

    _confetti: function () {
      var n = this.reduceMotion ? 12 : 36;
      var colors = ['#ff8a1f', '#6c4cff', '#12b886', '#ffd23f', '#ff6b9d', '#38bdf8'];
      for (var i = 0; i < n; i++) {
        this._addParticle({
          x: Math.random() * this.VW, y: -10 - Math.random() * 40,
          vx: -30 + Math.random() * 60, vy: 60 + Math.random() * 140,
          life: 1.4 + Math.random() * 0.8, size: 4 + Math.random() * 4,
          color: colors[i % colors.length], kind: 'confetti', grav: 160,
          rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12
        });
      }
    },

    _emitTrail: function (dt) {
      if (!this.run || !this.trailDef || this.trailDef.id === 'none') return;
      this.trailTimer -= dt;
      if (this.trailTimer > 0) return;
      this.trailTimer = 0.03;
      var p = this.run.p;
      var color = this.trailDef.color;
      if (color === 'rainbow') color = 'hsl(' + Math.floor((this.time * 160) % 360) + ',95%,62%)';
      this._addParticle({
        x: this.playerX + 6, y: p.y + p.h * 0.6 + (Math.random() - 0.5) * 10,
        vx: -this.run.speed * 0.55, vy: (Math.random() - 0.5) * 30,
        life: 0.4 + Math.random() * 0.2, size: 2.5 + Math.random() * 2,
        color: color, kind: this.trailDef.id === 'nujum' ? 'star' : 'dot', grav: -20
      });
    },

    _updateParticles: function (dt) {
      var arr = this.particles;
      var n = 0;
      for (var i = 0; i < arr.length; i++) {
        var p = arr[i];
        p.life -= dt;
        if (p.life <= 0) continue;
        p.vy += (p.grav || 0) * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        arr[n++] = p;
      }
      arr.length = n;
    },

    /* ---------- rendering ---------- */
    _render: function () {
      var ctx = this.ctx;
      if (!ctx) return;
      var VW = this.VW, VH = this.VH, gy = this.groundY;
      var run = this.state === 'idle' ? null : this.run;
      var world = this.currentWorld(run);
      var dist = run ? run.dist : (this.idle ? this.idle.dist : 0);
      var t = run ? run.t : this.time;

      ctx.setTransform(this.dpr * this.scale, 0, 0, this.dpr * this.scale, 0, 0);
      ctx.clearRect(0, 0, VW, VH);

      Art.drawBackground(ctx, VW, VH, gy, world, dist, t);

      ctx.save();
      if (this.shake > 0) {
        var m = this.shake * 7;
        ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
      }

      if (run) {
        for (var i = 0; i < run.coinsArr.length; i++) {
          var c = run.coinsArr[i];
          Art.drawCoin(ctx, c.x, c.y, c.r, t);
        }
        for (var j = 0; j < run.obstacles.length; j++) {
          Art.drawObstacle(ctx, run.obstacles[j], world, t);
        }
        this._drawPlayer(ctx, run.p.y, run.p.h, {
          t: run.t, vy: run.p.vy, grounded: run.p.onGround, running: run.p.onGround, squash: this.squash, dead: run.dead
        });
      } else if (this.idle) {
        var s = this.idle;
        var p = this.charDef;
        this._drawPlayer(ctx, gy - T.PLAYER_H + s.y, T.PLAYER_H, {
          t: s.t, vy: s.vy, grounded: s.onGround, running: s.onGround, squash: s.squash, dead: false
        });
      }

      // particles
      for (var k = 0; k < this.particles.length; k++) {
        var q = this.particles[k];
        var alpha = Math.max(0, Math.min(1, q.life / q.max));
        ctx.globalAlpha = alpha;
        ctx.fillStyle = q.color;
        if (q.kind === 'confetti') {
          ctx.save();
          ctx.translate(q.x, q.y);
          ctx.rotate(q.rot);
          ctx.fillRect(-q.size, -q.size * 0.5, q.size * 2, q.size);
          ctx.restore();
        } else if (q.kind === 'star') {
          ctx.save();
          ctx.translate(q.x, q.y);
          ctx.rotate(q.rot);
          this._star(ctx, q.size * 1.3);
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(q.x, q.y, q.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      if (this.flash > 0) {
        ctx.fillStyle = 'rgba(255,255,255,' + (this.flash * 0.45).toFixed(3) + ')';
        ctx.fillRect(0, 0, VW, VH);
      }
    },

    _star: function (ctx, r) {
      ctx.beginPath();
      for (var i = 0; i < 10; i++) {
        var a = -Math.PI / 2 + (i * Math.PI) / 5;
        var rad = i % 2 === 0 ? r : r * 0.45;
        var x = Math.cos(a) * rad, y = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
    },

    _drawPlayer: function (ctx, topY, h, opts) {
      var cx = this.playerX + T.PLAYER_W / 2;
      var cy = topY + h / 2;
      // shadow
      var alt = Math.max(0, (this.groundY - h - topY));
      var sa = Math.max(0.12, 0.32 - alt / 420);
      ctx.fillStyle = 'rgba(0,0,0,' + sa.toFixed(2) + ')';
      ctx.beginPath();
      ctx.ellipse(this.playerX + T.PLAYER_W / 2, this.groundY + 6, 18 - Math.min(8, alt / 16), 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      Art.drawCharacter(ctx, cx, cy, h / 2 + 2, this.charDef, opts);
    }
  };

  root.QGame = QGame;
})(typeof globalThis !== 'undefined' ? globalThis : this);

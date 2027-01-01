/* قفزة — synthesized sound effects with WebAudio (no audio files, no music) */
(function (root) {
  'use strict';
  var ctx = null;
  var master = null;
  var enabled = true;
  var adMuted = false;
  var unlocked = false;

  function ensure() {
    if (ctx) return ctx;
    var AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.2;
      master.connect(ctx.destination);
    } catch (e) { ctx = null; }
    return ctx;
  }

  function unlock() {
    if (!enabled || adMuted) return;
    var c = ensure();
    if (!c) return;
    if (c.state === 'suspended') { try { c.resume(); } catch (e) {} }
    unlocked = true;
  }

  function tone(f0, f1, dur, type, gain, delay) {
    if (!enabled || adMuted) return;
    var c = ensure();
    if (!c || c.state === 'suspended') return;
    try {
      var t0 = c.currentTime + (delay || 0);
      var osc = c.createOscillator();
      var g = c.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(Math.max(20, f0), t0);
      if (f1 && f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain || 0.3), t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g); g.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch (e) {}
  }

  function noise(dur, gain) {
    if (!enabled || adMuted) return;
    var c = ensure();
    if (!c || c.state === 'suspended') return;
    try {
      var len = Math.floor(c.sampleRate * dur);
      var buf = c.createBuffer(1, len, c.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      var src = c.createBufferSource();
      src.buffer = buf;
      var g = c.createGain();
      g.gain.value = gain || 0.25;
      var f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 900;
      src.connect(f); f.connect(g); g.connect(master);
      src.start();
    } catch (e) {}
  }

  var sounds = {
    jump: function () { tone(300, 640, 0.13, 'sine', 0.32); },
    land: function () { tone(120, 80, 0.06, 'triangle', 0.15); },
    coin: function () { tone(980, 980, 0.055, 'square', 0.12); tone(1480, 1480, 0.09, 'square', 0.12, 0.055); },
    hit: function () { tone(230, 55, 0.32, 'sawtooth', 0.32); noise(0.18, 0.18); },
    click: function () { tone(560, 620, 0.045, 'triangle', 0.2); },
    start: function () { tone(392, 392, 0.08, 'triangle', 0.22); tone(523, 523, 0.12, 'triangle', 0.22, 0.08); },
    goal: function () {
      [523, 659, 784, 1047].forEach(function (f, i) { tone(f, f, 0.16, 'triangle', 0.24, i * 0.09); });
    },
    buy: function () { tone(660, 660, 0.09, 'triangle', 0.22); tone(880, 880, 0.14, 'triangle', 0.22, 0.09); },
    gift: function () {
      [523, 659, 784, 1047, 1319].forEach(function (f, i) { tone(f, f, 0.18, 'sine', 0.24, i * 0.08); });
    },
    error: function () { tone(220, 180, 0.14, 'triangle', 0.22); }
  };

  var QAudio = {
    unlock: unlock,
    setEnabled: function (v) { enabled = !!v; if ((!enabled || adMuted) && ctx && ctx.state === 'running') { try { ctx.suspend(); } catch (e) {} } else if (enabled && !adMuted) { unlock(); } },
    isEnabled: function () { return enabled; },
    /* temporarily silence everything while a video ad is playing (does not change the player's setting) */
    setAdMuted: function (v) {
      adMuted = !!v;
      if (adMuted) { if (ctx && ctx.state === 'running') { try { ctx.suspend(); } catch (e) {} } }
      else if (enabled) unlock();
    },
    isAdMuted: function () { return adMuted; },
    play: function (name) { var fn = sounds[name]; if (fn) fn(); }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = QAudio;
  root.QAudio = QAudio;
})(typeof globalThis !== 'undefined' ? globalThis : this);

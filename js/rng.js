/* قفزة — deterministic RNG helpers (seedable, testable) */
(function (root) {
  'use strict';

  function hashString(str) {
    var h = 2166136261 >>> 0;
    str = String(str);
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function mulberry32(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function randRange(rng, min, max) {
    return min + (max - min) * rng();
  }

  function randInt(rng, min, max) {
    return Math.floor(min + (max - min + 1) * rng());
  }

  function pick(rng, arr) {
    return arr[Math.min(arr.length - 1, Math.floor(rng() * arr.length))];
  }

  function shuffle(rng, arr) {
    var out = arr.slice();
    for (var i = out.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  var QRng = { hashString: hashString, mulberry32: mulberry32, randRange: randRange, randInt: randInt, pick: pick, shuffle: shuffle };
  if (typeof module !== 'undefined' && module.exports) module.exports = QRng;
  root.QRng = QRng;
})(typeof globalThis !== 'undefined' ? globalThis : this);

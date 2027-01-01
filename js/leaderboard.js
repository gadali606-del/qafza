/* قفزة — local daily rivals, rank hints and local all-time board (deterministic by date) */
(function (root) {
  'use strict';
  var C = root.QConfig || (typeof require === 'function' ? require('./config.js') : null);
  var RNG = root.QRng || (typeof require === 'function' ? require('./rng.js') : null);

  function rivalsFor(dateKey) {
    var rng = RNG.mulberry32(RNG.hashString('rivals:' + dateKey));
    var names = RNG.shuffle(rng, C.RIVAL_NAMES).slice(0, 8);
    var out = [];
    for (var i = 0; i < names.length; i++) {
      var base = 35 + Math.floor(rng() * 300);
      var boost = rng() < 0.25 ? Math.floor(rng() * 180) : 0;
      out.push({
        name: names[i],
        score: base + boost,
        color: C.RIVAL_COLORS[i % C.RIVAL_COLORS.length]
      });
    }
    out.sort(function (a, b) { return b.score - a.score; });
    return out;
  }

  function boardToday(dateKey, playerName, playerBest) {
    var arr = rivalsFor(dateKey);
    var you = null;
    if (playerBest > 0) {
      you = { name: (playerName && playerName.trim()) || 'أنت', score: Math.floor(playerBest), isYou: true, color: '#ff8a1f' };
      arr.push(you);
    }
    arr.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      if (a.isYou) return -1;
      if (b.isYou) return 1;
      return 0;
    });
    var rank = 0;
    for (var i = 0; i < arr.length; i++) if (arr[i].isYou) { rank = i + 1; break; }
    return { rows: arr, rank: rank, total: arr.length, you: you };
  }

  function hint(board) {
    if (!board || !board.you) {
      return { rank: 0, total: board ? board.total : 0, text: 'العب جولة لتدخل ترتيب اليوم' };
    }
    var rows = board.rows;
    var i = rows.indexOf(board.you);
    if (board.rank === 1) {
      var second = null;
      for (var j = 1; j < rows.length; j++) { second = rows[j]; break; }
      var s = 'أنت الأول اليوم 🏆';
      if (second) s += ' — وراك ' + second.name + ' بفارق ' + Math.max(1, board.you.score - second.score) + ' نقطة';
      return { rank: 1, total: board.total, text: s };
    }
    var above = rows[i - 1];
    var diff = Math.max(1, above.score - board.you.score);
    return {
      rank: board.rank,
      total: board.total,
      text: above.name + ' سبقك بـ ' + diff + ' نقطة — أنت في المرتبة ' + board.rank + ' اليوم',
      rival: above.name,
      behind: diff
    };
  }

  function addScore(save, name, score, dateKey, runId) {
    score = Math.max(0, Math.floor(score || 0));
    if (!Array.isArray(save.ranks)) save.ranks = [];
    var entry = {
      id: String(runId || Date.now()),
      name: (name && String(name).trim()) || 'لاعب',
      score: score,
      date: dateKey || ''
    };
    save.ranks.push(entry);
    save.ranks.sort(function (a, b) { return b.score - a.score; });
    save.ranks = save.ranks.slice(0, 10);
    return entry;
  }

  function renameEntry(save, id, name) {
    if (!Array.isArray(save.ranks)) return false;
    for (var i = 0; i < save.ranks.length; i++) {
      if (save.ranks[i].id === id) {
        save.ranks[i].name = name;
        return true;
      }
    }
    return false;
  }

  var QLeaderboard = { rivalsFor: rivalsFor, boardToday: boardToday, hint: hint, addScore: addScore, renameEntry: renameEntry };
  if (typeof module !== 'undefined' && module.exports) module.exports = QLeaderboard;
  root.QLeaderboard = QLeaderboard;
})(typeof globalThis !== 'undefined' ? globalThis : this);

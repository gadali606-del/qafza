/* قفزة — shop: buy / equip with validation (pure) */
(function (root) {
  'use strict';
  var C = root.QConfig || (typeof require === 'function' ? require('./config.js') : null);

  var KINDS = {
    chars: { list: C.CHARS, eq: 'char', owned: 'chars' },
    themes: { list: C.THEMES, eq: 'theme', owned: 'themes' },
    trails: { list: C.TRAILS, eq: 'trail', owned: 'trails' }
  };

  function itemOf(kind, id) {
    var k = KINDS[kind];
    if (!k) return null;
    for (var i = 0; i < k.list.length; i++) if (k.list[i].id === id) return k.list[i];
    return null;
  }

  function owns(save, kind, id) {
    var k = KINDS[kind];
    return !!(k && save.shop && Array.isArray(save.shop[k.owned]) && save.shop[k.owned].indexOf(id) >= 0);
  }

  function buy(save, kind, id) {
    var k = KINDS[kind];
    var item = itemOf(kind, id);
    if (!k || !item) return { ok: false, reason: 'unknown' };
    if (owns(save, kind, id)) return { ok: false, reason: 'owned' };
    var cost = Math.max(0, Math.floor(item.cost || 0));
    if ((save.coins || 0) < cost) return { ok: false, reason: 'poor', cost: cost, coins: save.coins || 0 };
    save.coins = Math.max(0, (save.coins || 0) - cost);
    save.shop[k.owned].push(id);
    return { ok: true, cost: cost, coins: save.coins };
  }

  function equip(save, kind, id) {
    var k = KINDS[kind];
    if (!k || !itemOf(kind, id)) return { ok: false, reason: 'unknown' };
    if (!owns(save, kind, id)) return { ok: false, reason: 'not_owned' };
    save.equipped[k.eq] = id;
    return { ok: true };
  }

  function equippedDef(save, kind) {
    var k = KINDS[kind];
    if (!k) return null;
    var id = save.equipped[k.eq];
    return itemOf(kind, id) || k.list[0];
  }

  var QShop = { KINDS: KINDS, itemOf: itemOf, owns: owns, buy: buy, equip: equip, equippedDef: equippedDef };
  if (typeof module !== 'undefined' && module.exports) module.exports = QShop;
  root.QShop = QShop;
})(typeof globalThis !== 'undefined' ? globalThis : this);

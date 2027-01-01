/* قفزة — screen state machine (pure; unit-tested) */
(function (root) {
  'use strict';

  var SCREENS = ['home', 'worlds', 'missions', 'shop', 'ranks', 'settings'];
  var STATES = ['home', 'play', 'paused', 'gameover', 'share', 'worlds', 'missions', 'shop', 'ranks', 'settings'];

  var ALLOWED = {
    home: ['play', 'worlds', 'missions', 'shop', 'ranks', 'settings'],
    worlds: ['home', 'play'],
    missions: ['home'],
    shop: ['home'],
    ranks: ['home'],
    settings: ['home'],
    play: ['paused', 'gameover', 'home'],
    paused: ['play', 'home'],
    gameover: ['play', 'home', 'worlds', 'missions', 'shop', 'ranks', 'share'],
    share: ['gameover']
  };

  function can(from, to) {
    return !!(ALLOWED[from] && ALLOWED[from].indexOf(to) >= 0);
  }

  function createState() { return { name: 'home', prev: 'home' }; }

  function go(state, to) {
    if (!state || !can(state.name, to)) return false;
    state.prev = state.name;
    state.name = to;
    return true;
  }

  function back(state) {
    if (!state) return false;
    var target = state.name === 'share' ? 'gameover' : 'home';
    return go(state, target);
  }

  var QState = { SCREENS: SCREENS, STATES: STATES, ALLOWED: ALLOWED, can: can, createState: createState, go: go, back: back };
  if (typeof module !== 'undefined' && module.exports) module.exports = QState;
  root.QState = QState;
})(typeof globalThis !== 'undefined' ? globalThis : this);

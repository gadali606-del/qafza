/* قفزة — tiny DOM/browser harness (no jsdom) to smoke-test app.js flows in Node */
'use strict';
const fs = require('fs');
const path = require('path');

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
const ENT = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ' };

function decode(s) {
  return String(s).replace(/&(?:amp|lt|gt|quot|#39|nbsp);/g, m => ENT[m] || m);
}

function makeCanvasStub(el) {
  const gradient = { addColorStop() {} };
  const ctx = new Proxy({}, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => gradient;
      if (prop === 'measureText') return (t) => ({ width: String(t || '').length * 10 });
      if (prop === 'getImageData') return () => ({ data: new Uint8ClampedArray(4) });
      return function () {};
    },
    set(target, prop, value) { target[prop] = value; return true; }
  });
  el.getContext = () => ctx;
  el.toBlob = (cb) => cb(new Blob([new Uint8Array(8)], { type: 'image/png' }));
  el.toDataURL = () => 'data:image/png;base64,AAAA';
  return el;
}

class ClassList {
  constructor(el) { this.el = el; this.set = new Set(); }
  _sync() { this.el._attrs.class = Array.from(this.set).join(' '); }
  add(...c) { c.forEach(x => x && this.set.add(x)); this._sync(); }
  remove(...c) { c.forEach(x => this.set.delete(x)); this._sync(); }
  toggle(c, force) {
    if (force === undefined) { if (this.set.has(c)) this.set.delete(c); else this.set.add(c); }
    else if (force) this.set.add(c); else this.set.delete(c);
    this._sync();
    return this.set.has(c);
  }
  contains(c) { return this.set.has(c); }
}

class Element {
  constructor(tag, doc) {
    this.tagName = String(tag).toUpperCase();
    this.nodeType = 1;
    this.ownerDocument = doc;
    this.parentNode = null;
    this.children = [];
    this._attrs = {};
    this._listeners = {};
    this._text = '';
    this.style = {};
    this.classList = new ClassList(this);
    this.value = '';
    this.disabled = false;
    this.checked = false;
    if (this.tagName === 'CANVAS') makeCanvasStub(this);
  }
  get id() { return this._attrs.id || ''; }
  set id(v) { this._attrs.id = String(v); }
  get className() { return this._attrs.class || ''; }
  set className(v) {
    this.classList.set = new Set(String(v).split(/\s+/).filter(Boolean));
    this._attrs.class = Array.from(this.classList.set).join(' ');
  }
  get textContent() {
    if (!this.children.length) return this._text;
    return this._text + this.children.map(c => c.textContent).join('');
  }
  set textContent(v) { this.children = []; this._text = String(v == null ? '' : v); }
  get innerHTML() { return this._html || ''; }
  set innerHTML(html) {
    this._html = String(html);
    this.children = [];
    this._text = '';
    parseInto(this, this._html, this.ownerDocument);
  }
  setAttribute(k, v) {
    this._attrs[k] = String(v);
    if (k === 'class') this.classList.set = new Set(String(v).split(/\s+/).filter(Boolean));
    if (k === 'disabled') this.disabled = true;
  }
  getAttribute(k) { return k in this._attrs ? this._attrs[k] : null; }
  hasAttribute(k) { return k in this._attrs; }
  removeAttribute(k) { delete this._attrs[k]; if (k === 'disabled') this.disabled = false; }
  appendChild(child) { child.parentNode = this; this.children.push(child); return child; }
  removeChild(child) {
    const i = this.children.indexOf(child);
    if (i >= 0) { this.children.splice(i, 1); child.parentNode = null; }
    return child;
  }
  insertBefore(child, ref) {
    child.parentNode = this;
    const i = this.children.indexOf(ref);
    if (i < 0) this.children.push(child); else this.children.splice(i, 0, child);
    return child;
  }
  replaceChild(newChild, oldChild) {
    const i = this.children.indexOf(oldChild);
    if (i >= 0) {
      oldChild.parentNode = null;
      newChild.parentNode = this;
      this.children[i] = newChild;
    }
    return oldChild;
  }
  addEventListener(type, fn) {
    if (!this._listeners[type]) this._listeners[type] = [];
    this._listeners[type].push(fn);
  }
  removeEventListener(type, fn) {
    const a = this._listeners[type];
    if (!a) return;
    const i = a.indexOf(fn);
    if (i >= 0) a.splice(i, 1);
  }
  matches(selector) {
    return selector.split(',').some(sel => matchSimple(this, sel.trim()));
  }
  closest(selector) {
    let cur = this;
    while (cur && cur.nodeType === 1) {
      if (cur.matches(selector)) return cur;
      cur = cur.parentNode;
    }
    return null;
  }
  querySelectorAll(selector) {
    const groups = selector.split(',').map(s => s.trim()).filter(Boolean);
    const out = [];
    const all = [];
    const walk = (el) => {
      for (const c of el.children) { all.push(c); walk(c); }
    };
    walk(this);
    const matchesChain = (el, parts) => {
      let idx = parts.length - 1;
      if (!matchSimple(el, parts[idx])) return false;
      idx--;
      let cur = el.parentNode;
      while (idx >= 0 && cur && cur.nodeType === 1) {
        if (matchSimple(cur, parts[idx])) idx--;
        cur = cur.parentNode;
      }
      return idx < 0;
    };
    for (const g of groups) {
      const parts = g.split(/\s+/).filter(Boolean);
      for (const el of all) {
        if (matchesChain(el, parts) && out.indexOf(el) < 0) out.push(el);
      }
    }
    return out;
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  getBoundingClientRect() { return { width: 390, height: 780, left: 0, top: 0, right: 390, bottom: 780 }; }
  focus() {}
  select() {}
  click() { dispatch(this, 'click'); }
  get clientWidth() { return 390; }
  get clientHeight() { return 780; }
  get naturalWidth() { return 1; }
  get complete() { return true; }
}

function matchSimple(el, sel) {
  let rest = sel;
  const tagM = /^([a-zA-Z][a-zA-Z0-9-]*)/.exec(rest);
  if (tagM) {
    if (el.tagName !== tagM[1].toUpperCase()) return false;
    rest = rest.slice(tagM[0].length);
  }
  const re = /#([a-zA-Z0-9_-]+)|\.([a-zA-Z0-9_-]+)|\[([a-zA-Z0-9_:-]+)(?:="([^"]*)")?\]/g;
  let m, matched = 0, consumed = '';
  while ((m = re.exec(rest))) {
    consumed += m[0];
    matched++;
    if (m[1]) { if (el.id !== m[1]) return false; }
    else if (m[2]) { if (!el.classList.contains(m[2])) return false; }
    else if (m[3]) {
      if (!(m[3] in el._attrs)) return false;
      if (m[4] !== undefined && el._attrs[m[3]] !== m[4]) return false;
    }
  }
  return consumed.length === rest.length;
}

function parseAttrs(str, el) {
  const re = /([a-zA-Z0-9_:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
  let m;
  while ((m = re.exec(str))) {
    const k = m[1];
    const v = m[2] !== undefined ? m[2] : m[3] !== undefined ? m[3] : m[4] !== undefined ? m[4] : '';
    el.setAttribute(k, decode(v));
  }
}

function parseInto(root, html, doc) {
  // strip script/style content
  html = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');
  const stack = [root];
  const re = /<!--[\s\S]*?-->|<\/\s*([a-zA-Z0-9-]+)\s*>|<([a-zA-Z0-9-]+)((?:\s+[^<>]*?)?)\s*(\/?)>|([^<]+)/g;
  let m;
  while ((m = re.exec(html))) {
    const parent = stack[stack.length - 1];
    if (m[1]) {
      const tag = m[1].toUpperCase();
      for (let i = stack.length - 1; i > 0; i--) {
        if (stack[i].tagName === tag) { stack.length = i; break; }
      }
    } else if (m[2]) {
      const tag = m[2].toLowerCase();
      const el = new Element(tag, doc);
      parseAttrs(m[3] || '', el);
      parent.appendChild(el);
      if (!VOID.has(tag) && !m[4]) stack.push(el);
    } else if (m[5]) {
      const txt = decode(m[5]);
      if (txt.trim()) parent._text += txt;
    }
  }
}

function createDocument(htmlFile) {
  const doc = {
    readyState: 'complete',
    hidden: false,
    _listeners: {},
    nodeType: 9,
    addEventListener(type, fn) { (this._listeners[type] = this._listeners[type] || []).push(fn); },
    removeEventListener(type, fn) { const a = this._listeners[type]; if (a) { const i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); } },
    createElement(tag) { const el = new Element(tag, doc); return el; },
    getElementById(id) {
      let found = null;
      const walk = (el) => {
        if (found) return;
        for (const c of el.children) {
          if (c.id === id) { found = c; return; }
          walk(c);
          if (found) return;
        }
      };
      walk(doc.documentElement);
      return found;
    },
    querySelectorAll(sel) { return doc.documentElement.querySelectorAll(sel); },
    querySelector(sel) { return doc.documentElement.querySelector(sel); },
    execCommand() { return true; }
  };
  doc.documentElement = new Element('html', doc);
  doc.documentElement.parentNode = doc;
  const html = fs.readFileSync(htmlFile, 'utf8');
  doc.documentElement.innerHTML = html;
  doc.head = doc.documentElement.querySelector('head') || new Element('head', doc);
  doc.body = doc.documentElement.querySelector('body') || doc.documentElement;
  return doc;
}

function dispatch(target, type, extra) {
  const ev = Object.assign({
    type, target,
    preventDefault() {},
    stopPropagation() { this._stopped = true; }
  }, extra || {});
  let cur = target;
  while (cur) {
    const ls = cur._listeners && cur._listeners[type];
    if (ls) for (const fn of ls.slice()) fn.call(cur, ev);
    if (ev._stopped) return ev;
    cur = cur.parentNode;
  }
  return ev;
}

function createBrowser(htmlFile) {
  const doc = createDocument(htmlFile);
  const rafQueue = [];
  let nowMs = 1000;
  const storageMap = {};
  const logs = {};
  const winListeners = {};
  const win = {
    document: doc,
    devicePixelRatio: 2,
    innerWidth: 390,
    innerHeight: 780,
    location: { protocol: 'https:', hostname: 'gadali606-del.github.io', href: 'https://gadali606-del.github.io/qafza/', search: '', pathname: '/qafza/' },
    localStorage: {
      getItem: k => (k in storageMap ? storageMap[k] : null),
      setItem: (k, v) => { storageMap[k] = String(v); },
      removeItem: k => { delete storageMap[k]; }
    },
    navigator: {
      vibrate() { return true; },
      share() { return Promise.resolve(); },
      canShare() { return false; },
      clipboard: { writeText() { return Promise.resolve(); } },
      userAgent: 'harness'
    },
    matchMedia() { return { matches: false, addEventListener() {}, removeListener() {}, addListener() {} }; },
    addEventListener(type, fn) { (winListeners[type] = winListeners[type] || []).push(fn); },
    removeEventListener(type, fn) { const a = winListeners[type]; if (a) { const i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); } },
    requestAnimationFrame(cb) { rafQueue.push(cb); return rafQueue.length; },
    cancelAnimationFrame() {},
    performance: { now: () => nowMs },
    setTimeout: (fn, ms) => setTimeout(fn, ms),
    clearTimeout: (id) => clearTimeout(id),
    setInterval,
    clearInterval,
    console,
    visualViewport: { addEventListener() {} },
    URL: {
      createObjectURL: () => 'blob:qafza-' + Math.random().toString(36).slice(2),
      revokeObjectURL: () => {}
    },
    Blob: class Blob { constructor(parts, opts) { this.parts = parts || []; this.size = 8; this.type = (opts && opts.type) || ''; } },
    File: class File { constructor(parts, name, opts) { this.parts = parts; this.name = name; this.size = 8; this.type = (opts && opts.type) || ''; } },
    Image: class Image {
      constructor() { this.complete = true; this.naturalWidth = 1; this._src = ''; }
      set src(v) { this._src = v; if (this.onload) this.onload(); }
      get src() { return this._src; }
    },
    PointerEvent: function () {},
    FileReader: function () {}
  };
  win.window = win;

  function tick(dtMs) {
    nowMs += (dtMs == null ? 16.7 : dtMs);
    const q = rafQueue.splice(0, rafQueue.length);
    for (const cb of q) cb(nowMs);
  }
  function fire(target, type, extra) {
    const ev = dispatch(target, type, extra);
    if (!ev._stopped) {
      const wl = winListeners[type];
      if (wl) for (const fn of wl.slice()) fn(ev);
    }
    return ev;
  }
  function click(el) { if (el) fire(el, 'click'); }
  function key(code, key) {
    const ev = { code, key: key || code, preventDefault() {}, target: doc.body };
    const dl = doc._listeners['keydown'];
    if (dl) for (const fn of dl.slice()) fn(ev);
    const wl = winListeners['keydown'];
    if (wl) for (const fn of wl.slice()) fn(ev);
  }

  return { win, doc, tick, fire, click, key, storageMap, nowMs: () => nowMs, rafQueue };
}

module.exports = { createBrowser };

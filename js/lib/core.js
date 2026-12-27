/* ==========================================================================
   CORE  -  the base that every other library builds on. Loaded first.

   What it gives you (all under the global `Shop`):
     Shop.config            your settings (config/store.config.js) with any changes
                            saved from Admin > Customizer laid on top
     Shop.configDefaults    the settings exactly as written in the file
     Shop.reloadConfig()    re-reads the saved changes into Shop.config  (extra)
     Shop.data              the sample data (window.SHOP_DATA)
     Shop.root              '' on root pages, '../' on pages inside a folder
     Shop.page              the page name from <script data-page="...">
     Shop.version
     Shop.ready(fn)         run fn when the page is built (runs at once if it already is)
     Shop.start()           called once by js/boot.js
     Shop.on(evt, fn)       listen for an event; returns a function that stops listening
     Shop.off(evt, fn)      stop listening
     Shop.emit(evt, detail) tell every listener; each listener gets (detail, evt)
     Shop.util              small helpers:
       esc  qs  qsa  el  debounce  throttle  uid  clamp  slugify  param  params
       url  setParams  formatDate  deepMerge  get  clone  sum  fill  download  hash

   Safe to change: nothing in here needs changing to set up a shop.
   Shop settings live in config/store.config.js.
   ========================================================================== */
(function () {
  'use strict';

  const boot = window.SHOP_BOOT || {};
  const Shop = window.Shop = window.Shop || {};

  /* ---- Small object helpers (used below and exposed in Shop.util) -------- */

  const typeOf = (o) => Object.prototype.toString.call(o);
  const isPlain = (o) => o !== null && typeof o === 'object' && typeOf(o) === '[object Object]';
  const unsafeKey = (k) => k === '__proto__' || k === 'constructor' || k === 'prototype';

  // A full copy of plain data (objects, lists, dates). Functions are kept as they are.
  function clone(o) {
    if (Array.isArray(o)) return o.map(clone);
    if (typeOf(o) === '[object Date]') return new Date(o.getTime());
    if (isPlain(o)) {
      const out = {};
      Object.keys(o).forEach((k) => { if (!unsafeKey(k)) out[k] = clone(o[k]); });
      return out;
    }
    return o;
  }

  // Returns a NEW object: b laid over a. Objects merge, lists and plain values in b replace.
  function deepMerge(a, b) {
    if (b === undefined) return clone(a);
    if (!isPlain(a) || !isPlain(b)) return clone(b);
    const out = clone(a);
    Object.keys(b).forEach((k) => {
      if (unsafeKey(k) || b[k] === undefined) return;
      out[k] = (isPlain(out[k]) && isPlain(b[k])) ? deepMerge(out[k], b[k]) : clone(b[k]);
    });
    return out;
  }

  // get(obj, 'a.b.c', fallback)  ->  obj.a.b.c, or the fallback when any step is missing
  function get(obj, path, fallback) {
    const parts = Array.isArray(path) ? path : String(path == null ? '' : path).split('.').filter(Boolean);
    let cur = obj;
    for (let i = 0; i < parts.length; i++) {
      if (cur == null) return fallback;
      cur = cur[parts[i]];
    }
    return cur === undefined ? fallback : cur;
  }

  /* ---- Settings: file + saved admin changes ------------------------------ */

  const defaults = window.SHOP_CONFIG || {};
  const prefix = defaults.storagePrefix || 'shop:';

  function readOverrides() {
    try {
      const raw = window.localStorage.getItem(prefix + 'config-overrides');
      const parsed = raw ? JSON.parse(raw) : null;
      return isPlain(parsed) ? parsed : {};
    } catch (e) {
      return {};                                  // storage blocked or broken JSON: use the file only
    }
  }

  function buildConfig() {
    const merged = deepMerge(defaults, readOverrides());
    merged.storagePrefix = prefix;                // the prefix itself can not be overridden
    return merged;
  }

  // Copies `source` into `target` while keeping the same objects, so code that
  // already holds Shop.config (or a part of it) sees the new values.
  function syncInto(target, source) {
    Object.keys(target).forEach((k) => { if (!(k in source)) delete target[k]; });
    Object.keys(source).forEach((k) => {
      if (isPlain(source[k]) && isPlain(target[k])) syncInto(target[k], source[k]);
      else target[k] = source[k];
    });
  }

  Shop.configDefaults = defaults;
  Shop.config = buildConfig();
  Shop.reloadConfig = function () {
    syncInto(Shop.config, buildConfig());
    Shop.emit('config:change', Shop.config);
    return Shop.config;
  };

  if (!window.SHOP_DATA) window.SHOP_DATA = {};
  Shop.data = window.SHOP_DATA;
  Shop.root = boot.root || '';
  Shop.page = boot.page || '';
  Shop.version = boot.version || '1.0.0';

  /* ---- Events ------------------------------------------------------------ */

  const listeners = {};

  Shop.on = function (evt, fn) {
    if (typeof fn !== 'function') return function () {};
    (listeners[evt] = listeners[evt] || []).push(fn);
    return function () { Shop.off(evt, fn); };
  };

  Shop.off = function (evt, fn) {
    const list = listeners[evt];
    if (!list) return;
    const i = list.indexOf(fn);
    if (i >= 0) list.splice(i, 1);
  };

  Shop.emit = function (evt, detail) {
    const list = (listeners[evt] || []).slice();   // copy: a listener may unsubscribe itself
    list.forEach((fn) => {
      try { fn(detail, evt); } catch (err) { console.error('[shop] listener for "' + evt + '" failed', err); }
    });
  };

  /* ---- Start-up ---------------------------------------------------------- */

  const readyQueue = [];
  let started = false;
  let isReady = false;

  function runSafe(fn, label) {
    try { fn(); } catch (err) { console.error('[shop] ' + label + ' failed', err); }
  }

  Shop.ready = function (fn) {
    if (typeof fn !== 'function') return;
    if (isReady) runSafe(fn, 'ready callback');
    else readyQueue.push(fn);
  };

  function step(lib, method, arg) {
    const obj = Shop[lib];
    if (!obj || typeof obj[method] !== 'function') return;      // that library is not loaded: skip
    runSafe(function () { obj[method](arg); }, 'Shop.' + lib + '.' + method + '()');
  }

  function run() {
    if (!Shop.page && document.body) Shop.page = document.body.getAttribute('data-page') || '';
    step('theme', 'init');
    step('layout', 'render');
    step('i18n', 'apply', document);
    step('ui', 'init', document);
    // The queue can grow while it runs (a callback may call Shop.ready again).
    for (let i = 0; i < readyQueue.length; i++) runSafe(readyQueue[i], 'ready callback');
    readyQueue.length = 0;
    isReady = true;
    Shop.isReady = true;
    Shop.emit('ready');
  }

  Shop.isReady = false;
  Shop.start = function () {
    if (started) return;
    started = true;
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
    else run();
  };

  /* ---- Helpers ----------------------------------------------------------- */

  const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

  // Makes any text safe to put inside HTML (also inside attributes).
  function esc(s) {
    if (s == null) return '';
    return String(s).replace(/[&<>"']/g, (c) => ESC_MAP[c]);
  }

  function qs(sel, root) { return (root || document).querySelector(sel); }
  function qsa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  // el('<div class="x">..</div>')  ->  the element
  function el(html) {
    const t = document.createElement('template');
    t.innerHTML = String(html == null ? '' : html).trim();
    return t.content ? t.content.firstElementChild : t.firstElementChild;
  }

  // Runs fn only after `ms` of quiet. The returned function has .cancel().
  function debounce(fn, ms) {
    let timer = null;
    function wrapped() {
      const ctx = this, args = arguments;
      clearTimeout(timer);
      timer = setTimeout(function () { timer = null; fn.apply(ctx, args); }, ms == null ? 200 : ms);
    }
    wrapped.cancel = function () { clearTimeout(timer); timer = null; };
    return wrapped;
  }

  // Runs fn at most once every `ms` (first call at once, last call is not lost).
  function throttle(fn, ms) {
    const wait = ms == null ? 200 : ms;
    let last = 0, timer = null, ctx = null, args = null;
    function fire() { last = Date.now(); timer = null; fn.apply(ctx, args); }
    return function () {
      ctx = this; args = arguments;
      const left = wait - (Date.now() - last);
      if (left <= 0) { clearTimeout(timer); fire(); }
      else if (!timer) timer = setTimeout(fire, left);
    };
  }

  let uidCount = 0;
  function uid(prefixText) {
    uidCount += 1;
    return (prefixText || 'id') + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) + uidCount.toString(36);
  }

  function clamp(n, min, max) {
    n = Number(n);
    if (isNaN(n)) n = min;
    return Math.min(Math.max(n, min), max);
  }

  // 'Oslo Lounge Chair!' -> 'oslo-lounge-chair'   (keeps letters of any alphabet)
  function slugify(s) {
    let text = String(s == null ? '' : s).toLowerCase();
    if (text.normalize) text = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return text.replace(/&/g, ' and ').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '');
  }

  /* -- Address bar -- */

  function parseQuery(search) {
    const pairs = [];
    String(search || '').replace(/^\?/, '').split('&').forEach((part) => {
      if (!part) return;
      const i = part.indexOf('=');
      const dec = (x) => { try { return decodeURIComponent(x.replace(/\+/g, ' ')); } catch (e) { return x; } };
      pairs.push([dec(i < 0 ? part : part.slice(0, i)), i < 0 ? '' : dec(part.slice(i + 1))]);
    });
    return pairs;
  }

  // Lays `obj` over a list of [key, value] pairs. null / undefined / '' removes the key.
  function applyParams(pairs, obj) {
    let out = pairs.slice();
    Object.keys(obj || {}).forEach((k) => {
      let v = obj[k];
      if (Array.isArray(v)) v = v.filter((x) => x != null && x !== '').join(',');
      const at = out.findIndex((p) => p[0] === k);
      const keep = !(v == null || v === '');
      // A key that is already there keeps its place; doubles of it are dropped.
      out = out.filter((p, i) => p[0] !== k || (keep && i === at));
      if (!keep) return;
      if (at >= 0) out[out.findIndex((p) => p[0] === k)] = [k, String(v)];
      else out.push([k, String(v)]);
    });
    return out;
  }

  function buildQuery(pairs) {
    return pairs.map((p) => encodeURIComponent(p[0]) + '=' + encodeURIComponent(p[1])).join('&');
  }

  function param(name) {
    const pairs = parseQuery(window.location.search);
    for (let i = 0; i < pairs.length; i++) if (pairs[i][0] === name) return pairs[i][1];
    return null;
  }

  function params() {
    const out = {};
    parseQuery(window.location.search).forEach((p) => { out[p[0]] = p[1]; });
    return out;
  }

  const ABSOLUTE = /^(?:[a-z][a-z0-9+.-]*:|\/|#|\?)/i;       // http: https: mailto: tel: data: // / # ?

  // url('product.html', {id: 'p001'}) -> '../product.html?id=p001' on a page inside a folder.
  // Keeps a query string or #hash that is already in `path`. A list value becomes 'a,b'.
  function url(path, paramsObj) {
    let rest = String(path == null ? '' : path);
    let hashPart = '', queryPart = '';
    const h = rest.indexOf('#');
    if (h >= 0) { hashPart = rest.slice(h); rest = rest.slice(0, h); }
    const q = rest.indexOf('?');
    if (q >= 0) { queryPart = rest.slice(q + 1); rest = rest.slice(0, q); }
    const full = String(path == null ? '' : path);
    const base = (ABSOLUTE.test(full) ? '' : (Shop.root || '')) + rest;
    const query = buildQuery(applyParams(parseQuery(queryPart), paramsObj));
    return base + (query ? '?' + query : '') + hashPart;
  }

  // Changes the query in the address bar without reloading the page.
  // setParams({page: 2})  adds/changes;  setParams({page: null})  removes.  {replace: true} = no new history step.
  function setParams(obj, opts) {
    const query = buildQuery(applyParams(parseQuery(window.location.search), obj));
    const target = (query ? '?' + query : window.location.pathname) + (window.location.hash || '');
    try {
      const h = window.history;
      if (opts && opts.replace) h.replaceState(h.state, '', target);
      else h.pushState(h.state, '', target);
      return true;
    } catch (e) {
      return false;                               // some browsers refuse this on file:// pages
    }
  }

  /* -- Dates -- */

  function toDate(value) {
    if (value == null || value === '') return null;
    if (typeOf(value) === '[object Date]') return isNaN(value.getTime()) ? null : value;
    if (typeof value === 'string') {
      // '2026-11-20' is a calendar day: read it as local time so it never shows as the day before.
      const m = /^\s*(\d{4})-(\d{1,2})-(\d{1,2})\s*$/.exec(value);
      if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    }
    const d = new Date(value);
    return isNaN(d.getTime()) ? null : d;
  }

  // formatDate('2026-11-20') -> 'Nov 20, 2026' (in the visitor's language)
  function formatDate(value, options) {
    const d = toDate(value);
    if (!d) return value == null ? '' : String(value);
    const fmt = options || { year: 'numeric', month: 'short', day: 'numeric' };
    let lang;
    try { lang = Shop.i18n && Shop.i18n.lang ? Shop.i18n.lang() : get(Shop.config, 'languages.default'); } catch (e) { lang = undefined; }
    try { return d.toLocaleDateString(lang || undefined, fmt); }
    catch (e) {
      try { return d.toLocaleDateString(undefined, fmt); } catch (e2) { return d.toDateString(); }
    }
  }

  /* -- Misc -- */

  function sum(arr, fn) {
    let total = 0;
    (arr || []).forEach((item, i) => {
      const n = Number(fn ? fn(item, i) : item);
      if (!isNaN(n)) total += n;
    });
    return total;
  }

  // fill('Only {n} left', {n: 3}) -> 'Only 3 left'.  Unknown {names} are left as they are.
  function fill(str, vars) {
    const text = String(str == null ? '' : str);
    if (!vars) return text;
    return text.replace(/\{(\w+)\}/g, (m, name) => (vars[name] == null ? m : String(vars[name])));
  }

  // Saves text as a file on the visitor's computer.
  function download(filename, text, mime) {
    const type = mime || 'text/plain';
    let body = String(text == null ? '' : text);
    if (/^text\/csv/i.test(type) && body.charAt(0) !== '\uFEFF') body = '\uFEFF' + body;   // so Excel reads accents
    const a = document.createElement('a');
    let href = '';
    let revoke = null;
    try {
      const blob = new Blob([body], { type: type + ';charset=utf-8' });
      href = URL.createObjectURL(blob);
      revoke = function () { URL.revokeObjectURL(href); };
    } catch (e) {
      href = 'data:' + type + ';charset=utf-8,' + encodeURIComponent(body);
    }
    a.href = href;
    a.download = filename || 'download.txt';
    a.style.display = 'none';
    (document.body || document.documentElement).appendChild(a);
    a.click();
    setTimeout(function () {
      if (a.parentNode) a.parentNode.removeChild(a);
      if (revoke) revoke();
    }, 500);
  }

  // Short text fingerprint. NOT secure: fine for ids and cache keys, never for secrets.
  function hash(str) {
    const s = String(str == null ? '' : str);
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < s.length; i++) {
      const ch = s.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  }

  Shop.util = {
    esc, qs, qsa, el, debounce, throttle, uid, clamp, slugify,
    param, params, url, setParams, formatDate,
    deepMerge, get, clone, sum, fill, download, hash
  };
})();

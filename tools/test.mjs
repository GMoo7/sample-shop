#!/usr/bin/env node
/* ==========================================================================
   TESTS  -  checks that the shop's libraries (js/lib/*.js) do what they promise.

   Run it from the shop folder:      node tools/test.mjs
   Useful extras:
     node tools/test.mjs --quiet           only show problems and the summary
     node tools/test.mjs --filter=cart     only run tests whose name contains "cart"
     node tools/test.mjs --list            list the test names without running them

   How it works (no browser needed, nothing to install):
     - It builds a small fake browser (storage, address bar, a simple page).
     - It loads the libraries in the same order js/boot.js does.
     - Most tests use their OWN small sample shop (8 products, fixed prices),
       so the tests keep passing after you replace the sample products with yours.
     - The group "Your real config and data" loads YOUR files and checks that
       the libraries are happy with them.

   The script ends with exit code 0 when everything passed, 1 when something failed.
   A test marked KNOWN BUG documents a problem that is already reported; it does
   not count as a failure.
   ========================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { webcrypto } from 'node:crypto';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ARGS = process.argv.slice(2);
const QUIET = ARGS.includes('--quiet');
const LIST = ARGS.includes('--list');
const FILTER = ((ARGS.find((a) => a.startsWith('--filter=')) || '').slice(9) || '').toLowerCase();

/* ==========================================================================
   1. The tiny test runner
   ========================================================================== */
const tests = [];
let groupName = '';
let assertions = 0;

function group(name) { groupName = name; }
function test(name, fn) { tests.push({ group: groupName, name, fn, known: null }); }
/* A test that documents a bug that is already reported. */
test.known = function (name, bug, fn) { tests.push({ group: groupName, name, fn, known: bug }); };
/* A test that can not run here (e.g. it needs a real page). */
class Skip extends Error {}
function skip(why) { throw new Skip(why); }

function show(value) {
  let text;
  try { text = JSON.stringify(value); } catch (e) { text = String(value); }
  if (text === undefined) text = String(value);
  return text.length > 400 ? text.slice(0, 400) + ' ...' : text;
}

/* Compares plain data from two different "worlds" (the test and the fake browser). */
function plain(value) { return value === undefined ? undefined : JSON.parse(JSON.stringify(value)); }
function same(a, b) {
  if (a === b) return true;
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) < 1e-9;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) return a.length === b.length && a.every((x, i) => same(x, b[i]));
  const ka = Object.keys(a).sort(), kb = Object.keys(b).sort();
  return ka.length === kb.length && ka.every((k, i) => k === kb[i] && same(a[k], b[k]));
}

function ok(condition, message) {
  assertions += 1;
  if (!condition) throw new Error(message || 'expected a true value');
}
function eq(actual, expected, message) {
  assertions += 1;
  if (!same(plain(actual), plain(expected))) {
    throw new Error((message ? message + ': ' : '') + 'got ' + show(actual) + ', expected ' + show(expected));
  }
}
function has(text, part, message) {
  assertions += 1;
  if (String(text).indexOf(part) < 0) throw new Error((message ? message + ': ' : '') + show(text) + ' does not contain ' + show(part));
}
function lacks(text, part, message) {
  assertions += 1;
  if (String(text).indexOf(part) >= 0) throw new Error((message ? message + ': ' : '') + show(text) + ' should not contain ' + show(part));
}
function match(text, regex, message) {
  assertions += 1;
  if (!regex.test(String(text))) throw new Error((message ? message + ': ' : '') + show(text) + ' does not match ' + regex);
}
/* Waits for a promise that must fail and hands back the error. */
async function rejects(promise, message) {
  assertions += 1;
  let value;
  try { value = await promise; } catch (err) { return err || {}; }
  throw new Error((message || 'expected a rejection') + ', but it resolved with ' + show(value));
}
const ids = (list) => Array.from(list, (p) => p.id);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/* ==========================================================================
   2. The fake browser
   ========================================================================== */
function fakeStorage(seed, mode) {
  const map = new Map(Object.entries(seed || {}));
  let writes = 0;
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      if (mode === 'blocked') throw new Error('storage is blocked');
      writes += 1;
      if (mode === 'full' && writes > 1 && !/__probe$/.test(k)) throw new Error('quota exceeded');
      map.set(k, String(v));
    },
    removeItem: (k) => { map.delete(k); },
    key: (i) => Array.from(map.keys())[i] || null,
    get length() { return map.size; },
    clear: () => map.clear(),
    _map: map
  };
}

/* Understands only very simple selectors: tag, #id, [attr], [attr="value"], and commas. */
function matchesSimple(el, selector) {
  return String(selector).split(',').some((raw) => {
    const sel = raw.trim();
    const m = /^([a-zA-Z0-9-]*)(#[\w-]+)?((?:\[[^\]]+\])*)$/.exec(sel);
    if (!m || !sel) return false;
    if (m[1] && el.tagName !== m[1].toUpperCase()) return false;
    if (m[2] && el.attrs.id !== m[2].slice(1)) return false;
    const parts = m[3] ? m[3].slice(1, -1).split('][') : [];
    return parts.every((part) => {
      const a = /^([\w-]+)(?:=["']?([^"']*)["']?)?$/.exec(part);
      if (!a) return false;
      if (!(a[1] in el.attrs)) return false;
      return a[2] === undefined || el.attrs[a[1]] === a[2];
    });
  });
}
function findAll(root, selector, out) {
  out = out || [];
  (root.children || []).forEach((child) => {
    if (child.attrs && matchesSimple(child, selector)) out.push(child);
    findAll(child, selector, out);
  });
  return out;
}

function makeElement(tag) {
  const classes = new Set();
  const el = {
    tagName: String(tag || 'div').toUpperCase(), nodeType: 1, parentNode: null,
    children: [], attrs: {}, style: {}, dataset: {}, listeners: {},
    textContent: '', innerHTML: '', value: '', selectionStart: null,
    classList: {
      add: (...c) => c.forEach((x) => classes.add(x)), remove: (...c) => c.forEach((x) => classes.delete(x)),
      toggle: (c, on) => { const want = on === undefined ? !classes.has(c) : !!on; if (want) classes.add(c); else classes.delete(c); return want; },
      contains: (c) => classes.has(c)
    },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; },
    hasAttribute(k) { return k in this.attrs; },
    removeAttribute(k) { delete this.attrs[k]; },
    appendChild(c) { if (c.parentNode && c.parentNode.removeChild) c.parentNode.removeChild(c); c.parentNode = this; this.children.push(c); return c; },
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); c.parentNode = null; return c; },
    insertBefore(c, ref) { if (c.parentNode && c.parentNode.removeChild) c.parentNode.removeChild(c); const i = this.children.indexOf(ref); c.parentNode = this; if (i < 0) this.children.push(c); else this.children.splice(i, 0, c); return c; },
    insertAdjacentElement(where, c) {
      const parent = this.parentNode;
      if (where === 'afterbegin') return this.insertBefore(c, this.children[0]);
      if (where === 'beforeend' || !parent) return this.appendChild(c);
      const i = parent.children.indexOf(this);
      return parent.insertBefore(c, where === 'beforebegin' ? this : parent.children[i + 1]);
    },
    insertAdjacentHTML(where, html) { this.innerHTML += String(html); },
    cloneNode() { return makeElement(this.tagName); },
    remove() { if (this.parentNode) this.parentNode.removeChild(this); },
    querySelector(sel) { return findAll(this, sel)[0] || null; },
    querySelectorAll(sel) { return findAll(this, sel); },
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
    removeEventListener() {}, dispatchEvent() { return true; },
    fire(type, detail) { (this.listeners[type] || []).forEach((fn) => fn(Object.assign({ type, target: this }, detail || {}))); },
    closest() { return null; }, matches(sel) { return matchesSimple(this, sel); }, contains() { return false; },
    focus() {}, blur() {}, click() { this.clicked = true; }, setSelectionRange() {},
    getBoundingClientRect: () => ({ top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 })
  };
  Object.defineProperty(el, 'id', { get() { return this.attrs.id || ''; }, set(v) { this.attrs.id = String(v); } });
  Object.defineProperty(el, 'className', { get() { return Array.from(classes).join(' '); }, set(v) { classes.clear(); String(v).split(/\s+/).filter(Boolean).forEach((c) => classes.add(c)); } });
  Object.defineProperty(el, 'childNodes', { get() { return this.children; } });
  Object.defineProperty(el, 'firstElementChild', { get() { return this.children[0] || null; } });
  Object.defineProperty(el, 'firstChild', { get() { return this.children[0] || null; } });
  Object.defineProperty(el, 'lastElementChild', { get() { return this.children[this.children.length - 1] || null; } });
  return el;
}

function fakeBrowser(opts) {
  const logs = { error: [], warn: [], log: [] };
  const windowListeners = {};
  const html = makeElement('html'), head = makeElement('head'), body = makeElement('body');
  html.appendChild(head); html.appendChild(body);
  if (opts.page) body.setAttribute('data-page', opts.page);

  const location = {
    pathname: opts.path || '/account.html', search: opts.search || '', hash: '', protocol: 'http:', host: '127.0.0.1',
    origin: 'http://127.0.0.1', reload() {}, assign(u) { this.href = u; }, replace(u) { this.href = u; }
  };
  location.href = location.origin + location.pathname + location.search;

  const historyCalls = [];
  const document = {
    nodeType: 9, documentElement: html, head, body, readyState: 'complete', title: opts.title || '', referrer: '', cookie: '',
    activeElement: null, currentScript: null,
    createElement: makeElement,
    createTextNode: (text) => ({ nodeType: 3, nodeValue: String(text) }),
    createDocumentFragment: () => makeElement('fragment'),
    getElementById: (id) => findAll(html, '#' + id)[0] || null,
    querySelector: (sel) => findAll(html, sel)[0] || null,
    querySelectorAll: (sel) => findAll(html, sel),
    getElementsByTagName: (tag) => findAll(html, tag),
    addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; }
  };

  class NoopObserver { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } }
  class FakeEvent { constructor(type, init) { this.type = type; Object.assign(this, init || {}); } preventDefault() {} stopPropagation() {} }

  const win = {
    document, location, navigator: { userAgent: 'node-test', language: 'en', languages: ['en'] },
    history: {
      state: null,
      pushState(state, title, target) { historyCalls.push(['push', target]); location.search = String(target).charAt(0) === '?' ? String(target).split('#')[0] : ''; },
      replaceState(state, title, target) { historyCalls.push(['replace', target]); location.search = String(target).charAt(0) === '?' ? String(target).split('#')[0] : ''; }
    },
    localStorage: fakeStorage(opts.rawStorage, opts.storageMode), sessionStorage: fakeStorage(),
    matchMedia: () => ({ matches: !!opts.dark, media: '', addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }),
    addEventListener(type, fn) { (windowListeners[type] = windowListeners[type] || []).push(fn); },
    removeEventListener() {}, dispatchEvent() { return true; },
    CustomEvent: FakeEvent, Event: FakeEvent,
    MutationObserver: NoopObserver, IntersectionObserver: NoopObserver, ResizeObserver: NoopObserver,
    setTimeout, clearTimeout, setInterval: () => 0, clearInterval: () => {},
    requestAnimationFrame: (fn) => setTimeout(fn, 0), cancelAnimationFrame: clearTimeout,
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    scrollTo() {}, innerWidth: 1200, innerHeight: 800, scrollY: 0, pageYOffset: 0,
    console: {
      error: (...a) => logs.error.push(a.map(String).join(' ')), warn: (...a) => logs.warn.push(a.map(String).join(' ')),
      log: (...a) => logs.log.push(a.map(String).join(' ')), info() {}, debug() {}
    },
    URL, URLSearchParams, Blob, AbortController, crypto: webcrypto
  };
  if (opts.fetch) win.fetch = opts.fetch;
  win.window = win; win.self = win; win.globalThis = win;

  return {
    window: win, document, location, logs, historyCalls, makeElement,
    fire(type, detail) { (windowListeners[type] || []).forEach((fn) => fn(Object.assign({ type }, detail || {}))); }
  };
}

/* ==========================================================================
   3. Loading the shop into the fake browser
   ========================================================================== */
const scripts = {};
function script(relative) {
  if (!scripts[relative]) {
    const file = path.join(ROOT, relative);
    scripts[relative] = new vm.Script(fs.readFileSync(file, 'utf8'), { filename: file });
  }
  return scripts[relative];
}

/* Asks js/boot.js itself which files it loads, and in which order. */
function bootFiles() {
  const files = [];
  const element = { classList: { add() {}, remove() {} }, setAttribute() {} };
  const sandbox = {
    console: { error() {}, warn() {}, log() {} }, setTimeout() {}, localStorage: { getItem: () => null },
    matchMedia: () => ({ matches: false }),
    document: {
      currentScript: { getAttribute: (n) => (n === 'src' ? 'js/boot.js' : null) }, documentElement: element,
      readyState: 'complete', addEventListener() {}, createElement: () => ({}), head: { appendChild: (s) => files.push(s.src) }
    }
  };
  sandbox.window = sandbox;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/boot.js'), 'utf8'), sandbox);
  return files;
}
const BOOT = bootFiles();
const BOOT_CONFIG = BOOT.filter((f) => f.startsWith('config/'));
const BOOT_DATA = BOOT.filter((f) => f.startsWith('data/'));
const BOOT_LIBS = BOOT.filter((f) => f.startsWith('js/lib/'));

const pad = (n) => (n < 10 ? '0' : '') + n;
function day(offset) {
  const d = new Date();
  d.setDate(d.getDate() + (offset || 0));
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}

/* ---- the test shop: fixed settings and 8 products ------------------------- */
function testConfig() {
  return {
    store: { name: 'Test Shop', tagline: 'Testing', logoText: 'Test Shop', logoImage: '', email: 'shop@test.example', phone: '+1 555 0100',
      address: '1 Test Road', hours: 'Always', foundedYear: 2020, orderPrefix: 'TS', demoNotice: true },
    theme: { preset: 'alpha', mode: 'auto', overrides: { colors: {}, darkColors: {}, radius: null, fontDisplay: null, fontBody: null } },
    currency: { base: 'USD', default: 'USD', list: [
      { code: 'USD', symbol: '$', rate: 1, decimals: 2, position: 'before' },
      { code: 'EUR', symbol: ' €', rate: 0.5, decimals: 2, position: 'after' },
      { code: 'PKR', symbol: 'Rs ', rate: 280, decimals: 0, position: 'before' }
    ] },
    tax: { rate: 0.1, label: 'VAT', included: false },
    shipping: { freeThreshold: 100, methods: [
      { id: 'standard', name: 'Standard', price: 10, eta: '3-5 days', freeOverThreshold: true },
      { id: 'express', name: 'Express', price: 25, eta: '1 day' },
      { id: 'pickup', name: 'Pickup', price: 0, eta: 'Today' }
    ], countries: ['Testland', 'Otherland'] },
    payments: [
      { id: 'card', name: 'Card', note: 'Visa, Mastercard' },
      { id: 'paypal', name: 'PayPal', note: 'Redirect' },
      { id: 'cod', name: 'Cash on delivery', note: 'Pay later', fee: 3 },
      { id: 'bank', name: 'Bank transfer', note: 'We email details' },
      { id: 'invoice', name: 'Invoice', note: 'Pay within 30 days' },
      { id: 'hidden', name: 'Hidden', note: 'Switched off', enabled: false }
    ],
    coupons: [
      { code: 'TEN', type: 'percent', value: 10, minSubtotal: 0, description: '10% off' },
      { code: 'FIVE', type: 'fixed', value: 5, minSubtotal: 0, description: '5 off' },
      { code: 'BIG', type: 'fixed', value: 500, minSubtotal: 0, description: '500 off' },
      { code: 'MIN50', type: 'percent', value: 20, minSubtotal: 50, description: '20% over 50' },
      { code: 'SHIPFREE', type: 'shipping', value: 0, minSubtotal: 0, description: 'Free delivery' },
      { code: 'OLD', type: 'percent', value: 50, minSubtotal: 0, description: 'Expired', expires: '2020-01-01' },
      { code: 'FUTURE', type: 'percent', value: 50, minSubtotal: 0, description: 'Half price', expires: '2999-12-31' },
      { code: 'OFF', type: 'percent', value: 50, minSubtotal: 0, description: 'Switched off', active: false }
    ],
    giftCards: [{ code: 'GC-20', balance: 20 }, { code: 'GC-1000', balance: 1000 }],
    nav: [{ label: 'Shop', href: 'shop.html', mega: true }],
    announcements: ['Free delivery over {freeThreshold}'],
    footer: { columns: [{ title: 'Help', links: [{ label: 'FAQ', href: 'faq.html' }] }], note: 'Test note' },
    social: [],
    languages: { default: 'en', list: [{ code: 'en', name: 'English' }, { code: 'es', name: 'Español' }, { code: 'ur', name: 'Urdu', rtl: true }] },
    features: { wishlist: true, compare: true, reviews: true, quickView: true, darkMode: true, multiCurrency: true, multiLanguage: true,
      announcementBar: true, cookieBanner: true, newsletterPopup: true, guestCheckout: true, recentlyViewed: true, stockBadges: true, backToTop: true },
    catalog: { perPage: 4, lowStockThreshold: 3, newWithinDays: 30, maxCompare: 3, defaultSort: 'featured' },
    seo: { titleTemplate: '%s | Test Shop', description: 'A shop used by the tests.', siteUrl: 'https://shop.test/' },
    backend: { mode: 'local', baseUrl: '', headers: {}, endpoints: { 'order.place': '/orders', 'auth.login': '/auth/login', 'newsletter.subscribe': '/newsletter' } },
    orderNotify: { whatsapp: '', email: '' },
    storagePrefix: 'test:', debug: false
  };
}

function testThemes() {
  return {
    alpha: { label: 'Alpha',
      colors: { bg: '#ffffff', surface: '#ffffff', ink: '#111111', primary: '#112233', 'primary-ink': '#ffffff', 'primary-hover': '#001122', 'primary-soft': '#ddeeff', accent: '#445566' },
      darkColors: { bg: '#000000', surface: '#101010', ink: '#eeeeee', primary: '#99aabb', accent: '#ccddee' },
      radius: '6px', fontDisplay: 'Georgia, serif', fontBody: 'Arial, sans-serif' },
    beta: { label: 'Beta', colors: { bg: '#fafafa', primary: '#aa0000' }, darkColors: { bg: '#050505', primary: '#ff8888' },
      radius: '0px', fontDisplay: 'Times, serif', fontBody: 'Verdana, sans-serif' }
  };
}

function testI18n() {
  return {
    es: { 'Add to cart': 'Añadir al carrito', 'Only {n} left': 'Solo quedan {n}', 'Sold out': 'Agotado', 'Search': 'Buscar', 'New': 'Nuevo' },
    ur: { 'Add to cart': 'ٹوکری میں ڈالیں' }
  };
}

function testData() {
  const base = { compareAt: null, featured: false, tags: [], colors: [], options: [], optionPrices: {}, images: [], description: 'First part.\n\nSecond part.', features: ['One', 'Two'], specs: { Material: 'Oak' } };
  const p = (o) => Object.assign({}, base, o);
  return {
    categories: [
      { slug: 'seating', name: 'Seating', description: 'Chairs and sofas', shape: 'chair', color: '#dddddd', featured: true },
      { slug: 'lighting', name: 'Lighting', description: 'Lamps', shape: 'lamp', color: '#eeeeee', featured: true },
      { slug: 'tables', name: 'Tables', description: 'Tables and shelves', shape: 'table', color: '#cccccc', featured: false },
      { slug: 'kitchen', name: 'Kitchen', description: 'Mugs and boards', shape: 'mug', color: '#bbbbbb', featured: false },
      { slug: 'garden', name: 'Garden', description: 'Nothing yet', shape: 'plant', color: '#aaaaaa', featured: false }
    ],
    products: [
      p({ id: 'p001', slug: 'alpha-chair', sku: 'TS-001', name: 'Alpha Chair', brand: 'Acme', category: 'seating', price: 100, compareAt: 150, stock: 10,
        rating: 4.5, reviewCount: 2, sold: 50, createdAt: day(-5), featured: true, tags: ['bestseller', 'eco'],
        colors: [{ name: 'Red', hex: '#ff0000' }, { name: 'Blue', hex: '#0000ff' }], options: [{ name: 'Size', values: ['Small', 'Large'] }],
        optionPrices: { 'Size:Large': 20 }, shape: 'chair', short: 'A sturdy oak chair' }),
      p({ id: 'p002', slug: 'beta-sofa', sku: 'TS-002', name: 'Beta Sofa', brand: 'Acme', category: 'seating', price: 400, stock: 2,
        rating: 4.0, reviewCount: 10, sold: 30, createdAt: '2020-01-01', tags: ['cosy'], colors: [{ name: 'Red', hex: '#ff0000' }],
        shape: 'sofa', images: ['assets/products/beta.jpg'], short: 'A deep sofa for long evenings' }),
      p({ id: 'p003', slug: 'gamma-lamp', sku: 'TS-003', name: 'Gamma Lamp', brand: 'Brightly', category: 'lighting', price: 40, stock: 0,
        rating: 3.5, reviewCount: 4, sold: 80, createdAt: '2021-03-01', featured: true, tags: ['eco'], shape: 'lamp', short: 'Warm light for a desk' }),
      p({ id: 'p004', slug: 'delta-table', sku: 'TS-004', name: 'Delta Table', brand: 'Woodworks', category: 'tables', price: 250.5, compareAt: 334, stock: 5,
        rating: 4.8, reviewCount: 0, sold: 10, createdAt: '2022-05-05', shape: 'table', short: 'Seats six' }),
      p({ id: 'p005', slug: 'cafe-mug', sku: 'MUG-005', name: 'Café Mug', brand: 'Brightly', category: 'kitchen', price: 12.99, stock: 100,
        rating: 4.2, reviewCount: 30, sold: 500, createdAt: '2023-01-01', tags: ['bestseller', 'gift'], shape: 'mug', short: 'Stoneware mug' }),
      p({ id: 'p006', slug: 'tall-bookshelf', sku: 'TS-006', name: 'Tall Bookshelf', brand: 'Woodworks', category: 'tables', price: 180, stock: 7,
        rating: 3.0, reviewCount: 1, sold: 5, createdAt: '2023-06-01', tags: ['storage'], shape: 'shelf', short: 'Five levels' }),
      p({ id: 'p007', slug: 'mini-desk-lamp', sku: 'TS-007', name: 'Mini Desk Lamp', brand: 'Brightly', category: 'lighting', price: 25, compareAt: 30, stock: 50,
        rating: 4.1, reviewCount: 8, sold: 60, createdAt: day(-10), tags: ['gift'], colors: [{ name: 'Blue', hex: '#0000ff' }], shape: 'lamp', short: 'Small lamp' }),
      p({ id: 'p008', slug: 'end-grain-board', sku: 'TS-008', name: 'End-grain Board', brand: 'Smith, Jones & Co', category: 'kitchen', price: 60, stock: 4,
        rating: 4.9, reviewCount: 12, sold: 70, createdAt: '2024-02-02', featured: true, tags: ['eco'], shape: 'board', short: 'Chopping block' })
    ],
    reviews: [
      { id: 'r1', productId: 'p001', name: 'Sam', rating: 5, title: 'Great', body: 'Really very good chair.', date: '2024-01-01', verified: true },
      { id: 'r2', productId: 'p001', name: 'Kim', rating: 3, title: 'Fine', body: 'It is fine, nothing more.', date: '2024-06-01', verified: false },
      { id: 'r3', productId: 'p002', name: 'Lee', rating: 4, title: 'Soft', body: 'Soft and deep, as promised.', date: '2024-03-01', verified: true }
    ],
    posts: [{ slug: 'hello', title: 'Hello', excerpt: 'First post', date: '2024-01-01', author: 'Ed', tags: [], readMinutes: 2, shape: 'lamp', color: '#eeeeee', body: ['Text'] }],
    faqs: [], stores: [], testimonials: [], team: [], jobs: []
  };
}

/* Builds a fresh shop. Every test gets its own, so tests never disturb each other.
   opts: real (use your real config and data), config(cfg), data(d), storage {key: value}, rawStorage {fullKey: text},
         storageMode 'blocked'|'full', path, search, root, page, dark, fetch, title, i18n(dict), themes(t) */
function makeShop(opts) {
  opts = opts || {};
  const prefix = opts.real ? null : 'test:';
  const raw = Object.assign({}, opts.rawStorage);
  Object.keys(opts.storage || {}).forEach((k) => { raw[(prefix || 'shop:') + k] = JSON.stringify(opts.storage[k]); });
  const env = fakeBrowser(Object.assign({}, opts, { rawStorage: raw }));
  const win = env.window;
  const context = vm.createContext(win);

  if (opts.real) {
    BOOT_CONFIG.concat(BOOT_DATA).forEach((f) => script(f).runInContext(context));
  } else {
    win.SHOP_CONFIG = testConfig();
    win.SHOP_THEMES = testThemes();
    win.SHOP_DATA = testData();
    win.SHOP_I18N = testI18n();
  }
  if (opts.config) opts.config(win.SHOP_CONFIG);
  if (opts.data) opts.data(win.SHOP_DATA);
  if (opts.i18n) opts.i18n(win.SHOP_I18N);
  if (opts.themes) opts.themes(win.SHOP_THEMES);
  win.SHOP_BOOT = { root: opts.root || '', page: opts.page || '', version: 'test' };

  env.loadErrors = {};
  BOOT_LIBS.forEach((f) => {
    try { script(f).runInContext(context); } catch (err) { env.loadErrors[path.basename(f)] = err; }
  });
  const Shop = win.Shop;
  if (Shop && Shop.payments) Shop.payments.sampleDelay = 0;      // no waiting in tests
  return { Shop, env, win, context };
}

/* A pretend card form for Shop.payments.mount('card', box). */
function cardBox(env) {
  const names = ['name', 'number', 'expiry', 'cvc', 'brand'];
  const inputs = {};
  names.forEach((n) => { inputs[n] = env.makeElement('input'); });
  return {
    innerHTML: '', inputs,
    querySelector(sel) { const m = /data-pay="(\w+)"/.exec(sel); return m && this.innerHTML.indexOf('data-pay-card') >= 0 ? inputs[m[1]] : null; }
  };
}
const FUTURE_EXPIRY = '12/' + String((new Date().getFullYear() + 2) % 100).padStart(2, '0');
function fillCard(box, number, o) {
  o = o || {};
  box.inputs.name.value = o.name === undefined ? 'Test Person' : o.name;
  box.inputs.number.value = number;
  box.inputs.expiry.value = o.expiry === undefined ? FUTURE_EXPIRY : o.expiry;
  box.inputs.cvc.value = o.cvc === undefined ? '123' : o.cvc;
}
function mountCard(s, number, o) {
  const box = cardBox(s.env);
  s.Shop.payments.mount('card', box);
  fillCard(box, number === undefined ? '4242 4242 4242 4242' : number, o);
  return box;
}

const ADDRESS = { name: 'Ann Lee', line1: '1 High Street', line2: '', city: 'Town', region: 'TS', postal: '12345', country: 'Testland', phone: '555 0101' };
function orderInput(over) {
  return Object.assign({ contact: { email: 'Ann@Example.com', name: 'Ann Lee', phone: '555 0101' }, shippingAddress: Object.assign({}, ADDRESS),
    shippingMethod: 'standard', paymentMethod: 'cod', notes: '' }, over || {});
}
const stockOf = (s, id) => s.Shop.catalog.get(id).stock;
function listen(Shop, name) {
  const seen = [];
  Shop.on(name, (detail) => seen.push(detail));
  return seen;
}

/* ==========================================================================
   4. The tests
   ========================================================================== */

/* ---------------------------------------------------------------- loading */
group('Loading');

test('boot.js lists the config, data and library files', () => {
  ok(BOOT_CONFIG.length >= 1, 'config files');
  ok(BOOT_DATA.length >= 1, 'data files');
  ok(BOOT_LIBS.length >= 20, 'at least 20 libraries, got ' + BOOT_LIBS.length);
  eq(BOOT_LIBS[0], 'js/lib/core.js', 'core is loaded first');
  ok(BOOT_LIBS.indexOf('js/lib/storage.js') < BOOT_LIBS.indexOf('js/lib/cart.js'), 'storage before cart');
});

test('every library loads in the fake browser without an error', () => {
  const s = makeShop();
  eq(Object.keys(s.env.loadErrors).map((k) => k + ': ' + s.env.loadErrors[k].message), [], 'load errors');
  eq(s.env.logs.error, [], 'console errors while loading');
  ['util', 'store', 'backend', 'i18n', 'money', 'catalog', 'search', 'reviews', 'cart', 'wishlist', 'compare', 'recent',
    'auth', 'payments', 'orders', 'newsletter', 'analytics', 'seo', 'theme'].forEach((name) => ok(s.Shop[name], 'Shop.' + name + ' exists'));
  eq(s.Shop.version, 'test');
});

test('Shop.start() builds the page, runs ready callbacks and emits "ready"', () => {
  const s = makeShop({ page: 'home', title: 'Welcome' });
  const order = [];
  s.Shop.ready(() => order.push('first'));
  s.Shop.on('ready', () => order.push('event'));
  eq(s.Shop.isReady, false);
  s.Shop.start();
  s.Shop.start();                                   // a second call does nothing
  s.Shop.ready(() => order.push('late'));           // after the start: runs at once
  eq(order, ['first', 'event', 'late']);
  eq(s.Shop.isReady, true);
  eq(s.Shop.page, 'home');
  eq(s.env.logs.error, [], 'console errors during start');
});

test('a failing ready callback does not stop the others', () => {
  const s = makeShop();
  let ran = false;
  s.Shop.ready(() => { throw new Error('boom'); });
  s.Shop.ready(() => { ran = true; });
  s.Shop.start();
  ok(ran, 'second callback ran');
  ok(s.env.logs.error.some((line) => line.indexOf('ready callback') >= 0), 'the error is logged');
});

/* ------------------------------------------------------------------- util */
group('Shop.util');

test('esc makes text safe for HTML', () => {
  const { esc } = makeShop().Shop.util;
  eq(esc('<a href="x">Tom & Jerry\'s</a>'), '&lt;a href=&quot;x&quot;&gt;Tom &amp; Jerry&#39;s&lt;/a&gt;');
  eq(esc(null), ''); eq(esc(undefined), ''); eq(esc(0), '0');
});

test('clamp, sum, fill', () => {
  const u = makeShop().Shop.util;
  eq(u.clamp(5, 1, 10), 5); eq(u.clamp(-3, 1, 10), 1); eq(u.clamp(99, 1, 10), 10); eq(u.clamp('abc', 2, 10), 2);
  eq(u.sum([1, 2, 3]), 6); eq(u.sum([{ n: 2 }, { n: 5 }], (x) => x.n), 7); eq(u.sum([1, 'x', 2]), 3); eq(u.sum(null), 0);
  eq(u.fill('Only {n} left', { n: 3 }), 'Only 3 left');
  eq(u.fill('{a} and {b}', { a: 1 }), '1 and {b}', 'unknown names stay');
  eq(u.fill(null), ''); eq(u.fill('plain'), 'plain');
});

test('slugify', () => {
  const { slugify } = makeShop().Shop.util;
  eq(slugify('Oslo Lounge Chair!'), 'oslo-lounge-chair');
  eq(slugify('Café & Bar'), 'cafe-and-bar');
  eq(slugify('  --Hello__World--  '), 'hello-world');
  eq(slugify(null), '');
  ok(slugify('کرسی نئی').length > 0, 'keeps letters of other alphabets');
});

test('uid is unique and uses the prefix', () => {
  const { uid } = makeShop().Shop.util;
  const seen = new Set();
  for (let i = 0; i < 500; i++) seen.add(uid('x'));
  eq(seen.size, 500);
  match(uid('addr'), /^addr-/);
  match(uid(), /^id-/);
});

test('deepMerge, get, clone', () => {
  const u = makeShop().Shop.util;
  const a = { x: 1, nested: { keep: true, list: [1, 2] } };
  const merged = u.deepMerge(a, { nested: { list: [9], extra: 'y' }, z: undefined });
  eq(merged, { x: 1, nested: { keep: true, list: [9], extra: 'y' } });
  eq(a.nested.list, [1, 2], 'the first object is not changed');
  eq(u.deepMerge({ a: 1 }, undefined), { a: 1 });
  const dirty = JSON.parse('{"__proto__": {"hacked": true}, "ok": 1}');
  eq(u.deepMerge({}, dirty).hacked, undefined, '__proto__ is ignored');
  eq(u.get({ a: { b: { c: 5 } } }, 'a.b.c'), 5);
  eq(u.get({ a: {} }, 'a.b.c', 'none'), 'none');
  eq(u.get({ a: [10, 20] }, ['a', 1]), 20);
  eq(u.get(null, 'a', 7), 7);
  const original = { list: [{ n: 1 }], when: new Date(2026, 0, 2) };
  const copy = u.clone(original);
  copy.list[0].n = 2;
  eq(original.list[0].n, 1, 'clone is deep');
  eq(copy.when.getTime(), original.when.getTime());
});

test('hash is stable and differs per text', () => {
  const { hash } = makeShop().Shop.util;
  eq(hash('hello'), hash('hello'));
  ok(hash('hello') !== hash('hellp'));
  eq(typeof hash(null), 'string');
});

test('formatDate', () => {
  const { formatDate } = makeShop().Shop.util;
  const text = formatDate('2026-11-20');
  has(text, '2026'); has(text, '20'); has(text, 'Nov');
  eq(formatDate('not a date'), 'not a date');
  eq(formatDate(null), '');
  has(formatDate(new Date(2025, 0, 5)), '2025');
});

test('url adds parameters and keeps what is already there', () => {
  const { url } = makeShop().Shop.util;
  eq(url('product.html', { id: 'p001' }), 'product.html?id=p001');
  eq(url('shop.html', { q: 'big lamp & more', page: null, sort: '' }), 'shop.html?q=big%20lamp%20%26%20more');
  eq(url('shop.html?filter=sale#top', { page: 2 }), 'shop.html?filter=sale&page=2#top');
  eq(url('shop.html?page=1', { page: 3 }), 'shop.html?page=3', 'an existing key is replaced');
  eq(url('shop.html', { brand: ['Acme', 'Brightly'] }), 'shop.html?brand=Acme%2CBrightly');
  eq(url('https://example.com/x', { a: 1 }), 'https://example.com/x?a=1');
  eq(url('#main'), '#main'); eq(url('mailto:a@b.co'), 'mailto:a@b.co');
});

test('url adds "../" on pages inside a folder', () => {
  const s = makeShop({ root: '../' });
  eq(s.Shop.root, '../');
  eq(s.Shop.util.url('product.html', { id: 1 }), '../product.html?id=1');
  eq(s.Shop.util.url('https://example.com/'), 'https://example.com/');
  eq(s.Shop.util.url('/absolute.html'), '/absolute.html');
});

test('param and params read the address bar', () => {
  const s = makeShop({ search: '?q=oak+chair&page=2&name=Caf%C3%A9&empty' });
  const u = s.Shop.util;
  eq(u.param('q'), 'oak chair'); eq(u.param('page'), '2'); eq(u.param('name'), 'Café');
  eq(u.param('empty'), ''); eq(u.param('missing'), null);
  eq(u.params(), { q: 'oak chair', page: '2', name: 'Café', empty: '' });
});

test('setParams changes the address without a reload', () => {
  const s = makeShop({ path: '/shop.html', search: '?page=1&sort=name' });
  eq(s.Shop.util.setParams({ page: 2, color: 'Red' }), true);
  eq(s.env.historyCalls[0], ['push', '?page=2&sort=name&color=Red']);
  s.Shop.util.setParams({ page: null, sort: null, color: null }, { replace: true });
  eq(s.env.historyCalls[1], ['replace', '/shop.html'], 'no parameters left: back to the plain page');
});

test('debounce waits for quiet; throttle fires at once and keeps the last call', async () => {
  const u = makeShop().Shop.util;
  let calls = [];
  const d = u.debounce((x) => calls.push(x), 20);
  d(1); d(2); d(3);
  eq(calls, []);
  await sleep(50);
  eq(calls, [3]);
  d(4); d.cancel();
  await sleep(40);
  eq(calls, [3], 'cancel stops it');

  calls = [];
  const t = u.throttle((x) => calls.push(x), 30);
  t('a'); t('b'); t('c');
  eq(calls, ['a']);
  await sleep(60);
  eq(calls, ['a', 'c']);
});

test('download makes a link with the file name and clicks it', () => {
  const s = makeShop();
  s.Shop.util.download('products.csv', 'a,b\n1,2', 'text/csv');
  const link = s.env.document.body.children[0];
  ok(link, 'a link was added to the page');
  eq(link.download, 'products.csv');
  ok(link.href && link.clicked, 'it has an address and was clicked');
});

/* ----------------------------------------------------------------- events */
group('Events');

test('on / off / emit', () => {
  const { Shop } = makeShop();
  const seen = [];
  const stop = Shop.on('thing', (detail, name) => seen.push([detail, name]));
  Shop.emit('thing', { n: 1 });
  eq(seen, [[{ n: 1 }, 'thing']]);
  stop();
  Shop.emit('thing', { n: 2 });
  eq(seen.length, 1, 'the returned function stops listening');
  const fn = () => seen.push('x');
  Shop.on('other', fn); Shop.off('other', fn); Shop.emit('other');
  eq(seen.length, 1);
  eq(typeof Shop.on('thing', 'not a function'), 'function');
});

test('one broken listener does not stop the next', () => {
  const s = makeShop();
  let reached = false;
  s.Shop.on('x', () => { throw new Error('bad listener'); });
  s.Shop.on('x', () => { reached = true; });
  s.Shop.emit('x');
  ok(reached);
  eq(s.env.logs.error.length, 1);
});

/* ----------------------------------------------------------------- config */
group('Settings (Shop.config)');

test('saved admin changes are laid over the file', () => {
  const s = makeShop({ storage: { 'config-overrides': { store: { name: 'Changed Name' }, storagePrefix: 'hack:' } } });
  eq(s.Shop.config.store.name, 'Changed Name');
  eq(s.Shop.config.store.email, 'shop@test.example', 'other values stay');
  eq(s.Shop.configDefaults.store.name, 'Test Shop', 'configDefaults is the file as written');
  eq(s.Shop.config.storagePrefix, 'test:', 'the prefix can not be overridden');
});

test('broken saved settings are ignored', () => {
  const s = makeShop({ rawStorage: { 'test:config-overrides': '{not json' } });
  eq(s.Shop.config.store.name, 'Test Shop');
});

test('reloadConfig re-reads saved changes into the same object', () => {
  const { Shop } = makeShop();
  const held = Shop.config.store;
  const events = listen(Shop, 'config:change');
  Shop.store.set('config-overrides', { store: { name: 'Later' }, tax: { rate: 0.2 } });
  Shop.reloadConfig();
  eq(held.name, 'Later', 'code that kept a part of the config sees the new value');
  eq(Shop.config.tax.rate, 0.2);
  eq(events.length, 1);
  Shop.store.remove('config-overrides');
  Shop.reloadConfig();
  eq(Shop.config.store.name, 'Test Shop');
});

/* ---------------------------------------------------------------- storage */
group('Shop.store');

test('get, set, remove, update', () => {
  const s = makeShop();
  const store = s.Shop.store;
  eq(store.get('nothing'), null); eq(store.get('nothing', 5), 5);
  store.set('thing', { a: [1, 2], b: 'x' });
  eq(store.get('thing'), { a: [1, 2], b: 'x' });
  eq(s.win.localStorage.getItem('test:thing'), '{"a":[1,2],"b":"x"}', 'saved as JSON under the prefix');
  store.set('thing', undefined);
  eq(store.get('thing', 'gone'), 'gone', 'undefined removes');
  eq(store.update('count', (n) => n + 1, 0), 1);
  eq(store.update('count', (n) => n + 1, 0), 2);
  eq(store.update('list', (list) => { list.push('a'); }, []), ['a'], 'a function that changes in place also works');
  store.remove('count');
  eq(store.get('count'), null);
  eq(store.isPersistent(), true);
});

test('keys, clearAll, exportAll, importAll only touch this shop', () => {
  const s = makeShop({ rawStorage: { 'other-app': 'keep me' } });
  const store = s.Shop.store;
  store.clearAll();
  store.set('b', 2); store.set('a', 1);
  eq(store.keys(), ['a', 'b']);
  eq(store.exportAll(), { a: 1, b: 2 });
  store.clearAll();
  eq(store.keys(), []);
  eq(s.win.localStorage.getItem('other-app'), 'keep me');
  eq(store.importAll({ x: [1], y: { z: true } }), 2);
  eq(store.get('y'), { z: true });
  eq(store.importAll(null), 0);
});

test('every change sends storage:<key>; a change in another tab says "remote"', () => {
  const s = makeShop();
  const seen = listen(s.Shop, 'storage:cart');
  s.Shop.store.set('cart', [1]);
  eq(seen[0], { key: 'cart', value: [1], source: 'local' });
  s.win.localStorage.setItem('test:cart', '[1,2]');
  s.env.fire('storage', { key: 'test:cart', newValue: '[1,2]', storageArea: s.win.localStorage });
  eq(seen[1], { key: 'cart', value: [1, 2], source: 'remote' });
  s.env.fire('storage', { key: 'elsewhere:cart', newValue: '[]', storageArea: s.win.localStorage });
  eq(seen.length, 2, 'keys of other apps are ignored');
});

test('works in memory when the browser blocks storage', () => {
  const s = makeShop({ storageMode: 'blocked' });
  const store = s.Shop.store;
  eq(store.isPersistent(), false);
  store.set('thing', [{ id: 'p001' }]);
  eq(store.get('thing'), [{ id: 'p001' }]);
  eq(store.keys().indexOf('thing') >= 0, true);
  ok(s.Shop.cart.add('p005', 1).ok, 'the cart still works');
  eq(s.Shop.cart.count(), 1);
});

test('keeps working when storage is full', () => {
  const s = makeShop({ storageMode: 'full' });
  s.Shop.store.set('big', 'value');
  eq(s.Shop.store.get('big'), 'value');
  ok(s.env.logs.warn.length >= 1, 'a warning is logged once');
});

/* ------------------------------------------------------------------ money */
group('Shop.money');

test('format in the base currency', () => {
  const { money } = makeShop().Shop;
  eq(money.format(1234.5), '$1,234.50');
  eq(money.format(0), '$0.00');
  eq(money.format(-12), '-$12.00');
  eq(money.format(1.005), '$1.01', 'half a cent rounds up');
  eq(money.format('abc'), '$0.00'); eq(money.format(undefined), '$0.00');
  eq(money.format(1234.5, { plain: true }), '1,234.50');
});

test('format in each other currency (rate, decimals, symbol position)', () => {
  const { money } = makeShop().Shop;
  eq(money.format(1234.5, { code: 'PKR' }), 'Rs 345,660');
  eq(money.format(1234.5, { code: 'EUR' }), '617.25 €');
  eq(money.format(10, { code: 'eur' }), '5.00 €', 'the code is not case sensitive');
  eq(money.format(10, { code: 'XXX' }), '$10.00', 'unknown code: the active currency');
});

test('set, current, convert, list', () => {
  const s = makeShop();
  const money = s.Shop.money;
  const events = listen(s.Shop, 'currency:change');
  eq(money.current(), { code: 'USD', symbol: '$', rate: 1, decimals: 2, position: 'before' });
  eq(money.set('pkr'), true);
  eq(money.current().code, 'PKR');
  eq(money.convert(2.5), 700);
  eq(money.format(2.5), 'Rs 700');
  eq(events.length, 1); eq(events[0].code, 'PKR');
  eq(money.set('PKR'), true); eq(events.length, 1, 'no event when nothing changed');
  eq(money.set('ZZZ'), false);
  eq(s.Shop.store.get('currency'), 'PKR');
  eq(money.list().map((c) => c.code), ['USD', 'EUR', 'PKR']);
});

test('the saved currency is used on the next visit; else the config default', () => {
  eq(makeShop({ storage: { currency: 'EUR' } }).Shop.money.current().code, 'EUR');
  eq(makeShop({ config: (c) => { c.currency.default = 'PKR'; } }).Shop.money.current().code, 'PKR');
  eq(makeShop({ storage: { currency: 'GONE' } }).Shop.money.current().code, 'USD');
});

test('a base currency whose rate is not 1 still converts correctly', () => {
  const s = makeShop({ config: (c) => { c.currency.base = 'EUR'; c.currency.default = 'EUR'; } });
  eq(s.Shop.money.format(10), '10.00 €');
  eq(s.Shop.money.format(10, { code: 'USD' }), '$20.00');
});

test('a currency without a symbol shows its code', () => {
  const s = makeShop({ config: (c) => { c.currency.list.push({ code: 'SEK', rate: 10, decimals: 0 }); } });
  eq(s.Shop.money.format(3, { code: 'SEK' }), 'SEK 30');
});

/* ------------------------------------------------------------------- i18n */
group('Shop.i18n');

test('t returns English when there is no translation', () => {
  const { i18n } = makeShop().Shop;
  eq(i18n.lang(), 'en');
  eq(i18n.t('Add to cart'), 'Add to cart');
  eq(i18n.t('Only {n} left', { n: 3 }), 'Only 3 left');
  eq(i18n.t('{a} {b}', { a: 'x' }), 'x {b}');
  eq(i18n.t(null), '');
});

test('setLang switches, saves, sets <html lang dir> and emits', () => {
  const s = makeShop();
  const { i18n } = s.Shop;
  const events = listen(s.Shop, 'lang:change');
  eq(i18n.setLang('es'), true);
  eq(i18n.lang(), 'es');
  eq(i18n.t('Add to cart'), 'Añadir al carrito');
  eq(i18n.t('Only {n} left', { n: 2 }), 'Solo quedan 2');
  eq(i18n.t('Not translated'), 'Not translated');
  eq(i18n.isRtl(), false);
  eq(s.env.document.documentElement.getAttribute('lang'), 'es');
  eq(s.env.document.documentElement.getAttribute('dir'), 'ltr');
  eq(s.Shop.store.get('lang'), 'es');
  eq(events, [{ lang: 'es', rtl: false }]);
  eq(i18n.setLang('xx'), false, 'unknown language');
  eq(i18n.lang(), 'es');
});

test('right-to-left languages', () => {
  const s = makeShop({ storage: { lang: 'ur' } });
  eq(s.Shop.i18n.lang(), 'ur', 'the saved language is used');
  eq(s.Shop.i18n.isRtl(), true);
  eq(s.env.document.documentElement.getAttribute('dir'), 'rtl');
  eq(s.Shop.i18n.list().map((l) => l.code), ['en', 'es', 'ur']);
});

test('an "en" block changes English wording', () => {
  const s = makeShop({ i18n: (d) => { d.en = { Cart: 'Basket' }; } });
  eq(s.Shop.i18n.t('Cart'), 'Basket');
});

test('apply translates data-i18n text and data-i18n-attr attributes', () => {
  const s = makeShop();
  const button = s.env.makeElement('button');
  button.setAttribute('data-i18n', ''); button.textContent = '  Add to cart ';
  const input = s.env.makeElement('input');
  input.setAttribute('data-i18n-attr', 'placeholder,aria-label');
  input.setAttribute('placeholder', 'Search'); input.setAttribute('aria-label', 'Search');
  s.env.document.body.appendChild(button); s.env.document.body.appendChild(input);
  s.Shop.i18n.setLang('es');
  eq(button.textContent, '  Añadir al carrito ', 'spaces around the text are kept');
  eq(input.getAttribute('placeholder'), 'Buscar'); eq(input.getAttribute('aria-label'), 'Buscar');
  s.Shop.i18n.setLang('en');
  eq(button.textContent, '  Add to cart ', 'switching back restores the English text');
});

/* ---------------------------------------------------------------- catalog */
group('Shop.catalog - reading');

test('all, get by id or slug', () => {
  const { catalog } = makeShop().Shop;
  eq(catalog.all().length, 8);
  eq(catalog.get('p001').name, 'Alpha Chair');
  eq(catalog.get('alpha-chair').id, 'p001');
  eq(catalog.get('nope'), null); eq(catalog.get(''), null); eq(catalog.get(null), null);
});

test('categories carry a product count', () => {
  const { catalog } = makeShop().Shop;
  eq(catalog.categories().map((c) => c.slug + ':' + c.count), ['seating:2', 'lighting:2', 'tables:2', 'kitchen:2', 'garden:0']);
  eq(catalog.category('lighting').name, 'Lighting');
  eq(catalog.category('nope'), null);
});

test('brands, colors, priceRange', () => {
  const { catalog } = makeShop().Shop;
  eq(catalog.brands(), [{ name: 'Acme', count: 2 }, { name: 'Brightly', count: 3 }, { name: 'Smith, Jones & Co', count: 1 }, { name: 'Woodworks', count: 2 }]);
  eq(catalog.colors(), [{ name: 'Blue', hex: '#0000ff', count: 2 }, { name: 'Red', hex: '#ff0000', count: 2 }]);
  eq(catalog.priceRange(), { min: 12, max: 400 });
});

test('a product with missing fields gets safe defaults', () => {
  const s = makeShop({ data: (d) => { d.products.push({ name: 'Bare Thing', price: '15' }); } });
  const p = s.Shop.catalog.get('p009');
  ok(p, 'it gets an id from its place in the list');
  eq([p.slug, p.price, p.stock, p.compareAt, p.tags, p.colors, p.images], ['bare-thing', 15, 0, null, [], [], []]);
});

group('Shop.catalog - query');

test('default order (featured first, then most sold) and pages', () => {
  const { catalog } = makeShop().Shop;
  const r = catalog.query();
  eq(ids(r.items), ['p003', 'p008', 'p001', 'p005']);
  eq([r.total, r.page, r.pages, r.perPage], [8, 1, 2, 4]);
  eq(ids(catalog.query({ page: 2 }).items), ['p007', 'p002', 'p004', 'p006']);
  eq(catalog.query({ page: 99 }).page, 2, 'a page that is too high becomes the last page');
  eq(catalog.query({ page: -1 }).page, 1);
  eq(catalog.query({ perPage: 'all' }).items.length, 8);
  eq(catalog.query({ perPage: 0 }).pages, 1);
  eq(catalog.query({ perPage: 3 }).pages, 3);
});

test('filter by category, brand, colour, tag', () => {
  const q = (o) => ids(makeShopOnce().catalog.query(Object.assign({ perPage: 'all', sort: 'name' }, o)).items);
  eq(q({ category: 'seating' }), ['p001', 'p002']);
  eq(q({ category: 'seating,lighting' }), ['p001', 'p002', 'p003', 'p007']);
  eq(q({ category: ['kitchen'] }), ['p005', 'p008']);
  eq(q({ brand: 'Acme' }), ['p001', 'p002']);
  eq(q({ brand: 'acme,brightly' }), ['p001', 'p002', 'p005', 'p003', 'p007']);
  eq(q({ brand: ['Acme', 'Woodworks'] }), ['p001', 'p002', 'p004', 'p006']);
  eq(q({ brand: 'Smith, Jones & Co' }), ['p008'], 'a brand name with a comma in it');
  eq(q({ color: 'blue' }), ['p001', 'p007']);
  eq(q({ color: ['Red', 'Blue'] }), ['p001', 'p002', 'p007']);
  eq(q({ tag: 'eco' }), ['p001', 'p008', 'p003']);
  eq(q({ category: 'nope' }), []);
});

test('filter by price, rating, stock and sale', () => {
  const q = (o) => ids(makeShopOnce().catalog.query(Object.assign({ perPage: 'all', sort: 'price-asc' }, o)).items);
  eq(q({ minPrice: 100 }), ['p001', 'p006', 'p004', 'p002']);
  eq(q({ maxPrice: 40 }), ['p005', 'p007', 'p003']);
  eq(q({ minPrice: 40, maxPrice: 100 }), ['p003', 'p008', 'p001']);
  eq(q({ minPrice: '', maxPrice: '' }).length, 8, 'empty values mean no limit');
  eq(q({ minRating: 4.5 }), ['p008', 'p001', 'p004']);
  eq(q({ inStock: true }).length, 7);
  eq(q({ inStock: 'true' }).length, 7, 'works with the text from a web address');
  eq(q({ inStock: 'false' }).length, 8);
  eq(q({ onSale: true }), ['p007', 'p001', 'p004']);
});

test('ready-made filters: sale, featured, new, bestsellers', () => {
  const q = (o) => ids(makeShopOnce().catalog.query(Object.assign({ perPage: 'all', sort: 'name' }, o)).items);
  eq(q({ filter: 'sale' }), ['p001', 'p004', 'p007']);
  eq(q({ filter: 'featured' }), ['p001', 'p008', 'p003']);
  eq(q({ filter: 'new' }), ['p001', 'p007']);
  eq(q({ filter: 'bestsellers' }), ['p001', 'p005']);
  eq(q({ filter: 'SALE', category: 'lighting' }), ['p007'], 'filters combine');
});

test('"new" and "bestsellers" never come back empty', () => {
  const s = makeShop({ data: (d) => { d.products.forEach((p) => { p.createdAt = '2019-01-01'; p.tags = []; }); } });
  eq(s.Shop.catalog.query({ filter: 'new', perPage: 'all' }).total, 4, 'the newest ones (one page worth)');
  eq(s.Shop.catalog.query({ filter: 'bestsellers', perPage: 'all' }).total, 4, 'the most sold ones');
});

test('every sort order', () => {
  const sorted = (sort) => ids(makeShopOnce().catalog.query({ sort, perPage: 'all' }).items);
  eq(sorted('price-asc'), ['p005', 'p007', 'p003', 'p008', 'p001', 'p006', 'p004', 'p002']);
  eq(sorted('price-desc'), ['p002', 'p004', 'p006', 'p001', 'p008', 'p003', 'p007', 'p005']);
  eq(sorted('newest'), ['p001', 'p007', 'p008', 'p006', 'p005', 'p004', 'p003', 'p002']);
  eq(sorted('rating'), ['p008', 'p004', 'p001', 'p005', 'p007', 'p002', 'p003', 'p006']);
  eq(sorted('bestselling'), ['p005', 'p003', 'p008', 'p007', 'p001', 'p002', 'p004', 'p006']);
  eq(sorted('name'), ['p001', 'p002', 'p005', 'p004', 'p008', 'p003', 'p007', 'p006']);
  eq(sorted('no-such-sort'), sorted('featured'), 'an unknown sort falls back to featured');
});

test('the default sort comes from the config', () => {
  const s = makeShop({ config: (c) => { c.catalog.defaultSort = 'price-asc'; } });
  eq(s.Shop.catalog.query({ perPage: 2 }).items[0].id, 'p005');
});

test('search words: name, brand, tags, sku, accents, word starts', () => {
  const q = (text, o) => ids(makeShopOnce().catalog.query(Object.assign({ q: text, perPage: 'all' }, o)).items);
  eq(q('lamp'), ['p007', 'p003'], 'best match first');
  eq(q('LAMP  '), ['p007', 'p003']);
  eq(q('cafe'), ['p005'], 'accents are ignored');
  eq(q('shelf'), ['p006'], 'found inside a longer word of the name');
  eq(q('eco').sort(), ['p001', 'p003', 'p008']);
  eq(q('acme chair'), ['p001'], 'every word must match');
  eq(q('MUG-005'), ['p005'], 'stock code');
  eq(q('end grain'), ['p008'], 'punctuation is ignored');
  eq(q('seating').sort(), ['p001', 'p002'], 'category name');
  eq(q('zzz'), []);
  eq(q('eco', { sort: 'price-desc' }), ['p001', 'p008', 'p003'], 'an explicit sort wins over relevance');
  const none = makeShopOnce().catalog.query({ q: 'zzz' });
  eq([none.total, none.pages, none.page], [0, 1, 1]);
});

group('Shop.catalog - prices, badges, lists');

test('price adds option prices and works out the saving', () => {
  const { catalog } = makeShop().Shop;
  eq(catalog.price('p001'), { price: 100, compareAt: 150, onSale: true, percentOff: 33 });
  eq(catalog.price(catalog.get('p001'), { Size: 'Large', Color: 'Red' }), { price: 120, compareAt: 170, onSale: true, percentOff: 29 });
  eq(catalog.price('p002'), { price: 400, compareAt: null, onSale: false, percentOff: 0 });
  eq(catalog.price('nope'), { price: 0, compareAt: null, onSale: false, percentOff: 0 });
});

test('a compareAt that is not higher than the price is not a sale', () => {
  const s = makeShop({ data: (d) => { d.products[1].compareAt = 400; } });
  eq(s.Shop.catalog.price('p002').onSale, false);
  eq(s.Shop.catalog.badges('p002').map((b) => b.type), ['low']);
});

test('isNew, inStock, isLowStock', () => {
  const { catalog } = makeShop().Shop;
  eq([catalog.isNew('p001'), catalog.isNew('p002'), catalog.isNew('nope')], [true, false, false]);
  eq([catalog.inStock('p001'), catalog.inStock('p003')], [true, false]);
  eq([catalog.isLowStock('p002'), catalog.isLowStock('p008'), catalog.isLowStock('p003')], [true, false, false]);
});

test('badges', () => {
  const { catalog } = makeShop().Shop;
  eq(catalog.badges('p001'), [{ type: 'sale', label: '-33%' }, { type: 'new', label: 'New' }, { type: 'bestseller', label: 'Bestseller' }, { type: 'eco', label: 'Eco' }]);
  eq(catalog.badges('p003').map((b) => b.type), ['out', 'eco']);
  eq(catalog.badges('p002'), [{ type: 'low', label: 'Only 2 left' }]);
  eq(catalog.badges('nope'), []);
  const off = makeShop({ config: (c) => { c.features.stockBadges = false; } });
  eq(off.Shop.catalog.badges('p002'), [], 'stockBadges: false hides the low-stock badge');
});

test('related, featured, bestsellers, newArrivals, onSale', () => {
  const { catalog } = makeShop().Shop;
  eq(ids(catalog.related('p001', 2)), ['p002', 'p005']);
  eq(catalog.related('p001').length, 4, 'default is 4');
  ok(ids(catalog.related('p001', 7)).indexOf('p001') < 0, 'never the product itself');
  eq(ids(catalog.related('nope', 3)), ['p005', 'p001', 'p003'], 'unknown product: bestsellers');
  eq(ids(catalog.featured(2)), ['p003', 'p008']);
  eq(ids(catalog.featured(5)), ['p003', 'p008', 'p001', 'p005', 'p007'], 'filled up with bestsellers');
  eq(ids(catalog.bestsellers(3)), ['p005', 'p001', 'p003']);
  eq(ids(catalog.newArrivals(2)), ['p001', 'p007']);
  eq(ids(catalog.onSale()), ['p001', 'p004', 'p007'], 'biggest saving first');
});

group('Shop.catalog - admin changes');

test('upsert adds a product with a new id, slug and date', () => {
  const s = makeShop();
  const events = listen(s.Shop, 'catalog:change');
  const saved = s.Shop.catalog.upsert({ name: 'New Thing', price: 5, category: 'kitchen' });
  eq([saved.id, saved.slug, saved.createdAt, saved.stock], ['p009', 'new-thing', day(0), 0]);
  eq(s.Shop.catalog.all().length, 9);
  eq(s.Shop.catalog.isCustom(), true);
  eq(events[0], { type: 'add', id: 'p009' });
  eq(s.Shop.catalog.upsert(null), null);
});

test('upsert changes a product and keeps what was not given', () => {
  const { catalog } = makeShop().Shop;
  const saved = catalog.upsert({ id: 'p001', price: 90, name: 'Renamed Chair' });
  eq([saved.price, saved.name, saved.slug, saved.brand, saved.stock], [90, 'Renamed Chair', 'alpha-chair', 'Acme', 10]);
  eq(catalog.get('alpha-chair').name, 'Renamed Chair', 'the web address stays the same after a rename');
  eq(catalog.all().length, 8);
});

test('upsert never gives two products the same slug', () => {
  const { catalog } = makeShop().Shop;
  eq(catalog.upsert({ name: 'Beta Sofa', price: 1 }).slug, 'beta-sofa-2');
  eq(catalog.upsert({ name: 'Beta Sofa', price: 1 }).slug, 'beta-sofa-3');
  eq(catalog.upsert({ id: 'p003', slug: 'Alpha Chair' }).slug, 'alpha-chair-2');
});

test('remove and reset', () => {
  const s = makeShop();
  const { catalog } = s.Shop;
  eq(catalog.remove('p002'), true);
  eq(catalog.get('p002'), null);
  eq(catalog.all().length, 7);
  eq(catalog.remove('nope'), false);
  const added = catalog.upsert({ name: 'Temp', price: 1 });
  eq(catalog.remove(added.id), true);
  eq(s.Shop.store.get('catalog'), { upserts: {}, removed: ['p002'], stock: {} });
  catalog.reset();
  eq(catalog.all().length, 8);
  eq(catalog.isCustom(), false);
  eq(s.Shop.store.get('catalog'), null, 'nothing is left in storage');
});

test('adjustStock is saved as a difference and never goes below zero', () => {
  const s = makeShop();
  const { catalog } = s.Shop;
  eq(catalog.adjustStock('p001', -3), 7);
  eq(catalog.get('p001').stock, 7);
  eq(s.Shop.store.get('catalog').stock, { p001: -3 });
  eq(catalog.adjustStock('p001', -100), 0);
  eq(catalog.adjustStock('p001', 5), 5);
  eq(catalog.adjustStock('p001', 5), 10);
  eq(catalog.isCustom(), false, 'back to the file value: nothing saved');
  eq(catalog.adjustStock('nope', 1), null);
  catalog.upsert({ id: 'p002', stock: 9 });
  eq(catalog.adjustStock('p002', -4), 5);
  eq(s.Shop.store.get('catalog').upserts.p002.stock, 5, 'an edited product keeps its own number');
});

test('changes made in another tab are picked up', () => {
  const s = makeShop();
  const events = listen(s.Shop, 'catalog:change');
  eq(s.Shop.catalog.all().length, 8);
  s.win.localStorage.setItem('test:catalog', JSON.stringify({ upserts: {}, removed: ['p001'], stock: {} }));
  s.env.fire('storage', { key: 'test:catalog', newValue: s.win.localStorage.getItem('test:catalog'), storageArea: s.win.localStorage });
  eq(s.Shop.catalog.all().length, 7);
  eq(events, [{ type: 'sync' }]);
});

group('Shop.catalog - export and import');

test('exportJS gives a products.js that loads back to the same products', () => {
  const s = makeShop();
  const { catalog } = s.Shop;
  catalog.upsert({ name: 'It\'s a "test" \\ thing', price: 9.5, description: 'Line one\nLine two\ttab', specs: { 'Seat height': '40 cm', Weight: '2 kg' },
    features: ['A long feature text that goes on for a while, number one', 'A long feature text that goes on for a while, number two', 'Three'] });
  catalog.remove('p004');
  catalog.adjustStock('p005', -10);
  const text = catalog.exportJS();
  has(text, 'window.SHOP_DATA.products = [');
  has(text, '(8 products)');
  const sandbox = { window: {} };
  vm.runInNewContext(text, sandbox);
  eq(sandbox.window.SHOP_DATA.products, catalog.all(), 'round trip');
  eq(sandbox.window.SHOP_DATA.products.find((p) => p.id === 'p005').stock, 90, 'stock changes are baked in');
});

test('exportCSV -> importCSV changes nothing', () => {
  const { catalog } = makeShop().Shop;
  const before = plain(catalog.all());
  const csv = catalog.exportCSV();
  eq(csv.split('\r\n')[0], 'id,name,brand,category,price,compareAt,stock,sku,short,description,tags,colors,shape,images');
  has(csv, '"Smith, Jones & Co"', 'a cell with a comma is quoted');
  eq(catalog.importCSV(csv), { added: 0, updated: 8, errors: [] });
  eq(catalog.all(), before);
});

test('importCSV adds and changes rows and reports bad ones', () => {
  const { catalog } = makeShop().Shop;
  const csv = [
    'id,name,brand,category,price,compareAt,stock,sku,short,description,tags,colors,shape,images',
    ',New Vase,Acme,Lighting,"1,299.50",0,3,V-1,"Short, with a comma","Line one',
    'Line two with ""quotes""",eco|gift,Oat:#d9c9b0|Moss:nonsense,vase,assets/a.jpg|assets/b.jpg',
    'p002,,,,350,,,,,,-,,,',
    ',No Price,,,,,,,,,,,,',
    'p003,,,,abc,,,,,,,,,',
    ',,,,,,,,,,,,,'
  ].join('\r\n');
  const result = catalog.importCSV('\uFEFF' + csv);
  eq([result.added, result.updated, result.errors.length], [1, 1, 2]);
  match(result.errors[0], /^Row 4: .*price is missing/);
  match(result.errors[1], /^Row 5: .*not a number/);
  const vase = catalog.get('new-vase');
  eq([vase.id, vase.price, vase.compareAt, vase.stock, vase.category, vase.sku, vase.short], ['p009', 1299.5, null, 3, 'lighting', 'V-1', 'Short, with a comma']);
  eq(vase.description, 'Line one\nLine two with "quotes"');
  eq(vase.tags, ['eco', 'gift']);
  eq(vase.colors, [{ name: 'Oat', hex: '#d9c9b0' }, { name: 'Moss', hex: '#cccccc' }], 'a bad colour code becomes grey');
  eq(vase.images, ['assets/a.jpg', 'assets/b.jpg']);
  const sofa = catalog.get('p002');
  eq([sofa.price, sofa.name, sofa.tags, sofa.stock], [350, 'Beta Sofa', [], 2], 'empty cells leave the product alone; "-" empties a list');
  eq(catalog.get('p003').price, 40, 'a bad row changes nothing');
});

test('importCSV accepts semicolons, other column names and decimal commas', () => {
  const { catalog } = makeShop().Shop;
  const result = catalog.importCSV('Title;Old price;Qty;Price;Colour\nSemi Thing;20;4;12,50;Sand:#c2b280\n');
  eq(result, { added: 1, updated: 0, errors: [] });
  const p = catalog.get('semi-thing');
  eq([p.price, p.compareAt, p.stock, p.colors[0].name], [12.5, 20, 4, 'Sand']);
});

test('importCSV explains an empty file and a missing header row', () => {
  const { catalog } = makeShop().Shop;
  eq(catalog.importCSV('   ').errors, ['The file is empty.']);
  const r = catalog.importCSV('Some Thing,12\nOther,13');
  eq(r.added, 0); match(r.errors[0], /^Row 1:/);
  eq(catalog.importCSV(null).errors.length, 1);
});

/* ----------------------------------------------------------------- search */
group('Shop.search');

test('suggest gives products, categories and words', () => {
  const { search } = makeShop().Shop;
  const r = search.suggest('lam');
  eq(ids(r.products), ['p007', 'p003']);
  ok(Array.from(r.terms).indexOf('lamp') >= 0, 'offers "lamp"');
  eq(search.suggest('li').categories.map((c) => c.slug), ['lighting']);
  eq(Array.from(search.suggest('ac').terms)[0], 'acme');
  eq(search.suggest('lamp', 1).products.length, 1);
  eq(search.suggest(''), { products: [], categories: [], terms: [] });
  eq(search.suggest('lamp', 0), { products: [], categories: [], terms: [] });
  ok(Array.from(search.suggest('mini de').terms).indexOf('mini desk') >= 0, 'completes the second word');
});

test('recent searches: newest first, no doubles, at most 8', () => {
  const s = makeShop();
  const { search } = s.Shop;
  eq(search.recent(), []);
  search.addRecent('  Oak   chair ');
  search.addRecent('lamp');
  search.addRecent('OAK CHAIR');
  eq(search.recent(), ['OAK CHAIR', 'lamp']);
  search.addRecent('');
  eq(search.recent().length, 2);
  for (let i = 0; i < 12; i++) search.addRecent('term ' + i);
  eq(search.recent().length, 8);
  eq(search.recent()[0], 'term 11');
  search.clearRecent();
  eq(search.recent(), []);
});

test('popular gives a few words that all find something', () => {
  const s = makeShop();
  const words = Array.from(s.Shop.search.popular());
  ok(words.length > 0 && words.length <= 6, 'between 1 and 6, got ' + words.length);
  ok(words.indexOf('bestseller') < 0, 'not the badge tag');
  words.forEach((w) => ok(s.Shop.catalog.query({ q: w }).total > 0, '"' + w + '" finds products'));
});

/* ------------------------------------------------------------------- cart */
group('Shop.cart - lines');

test('add: options are filled in and the same choice merges', () => {
  const s = makeShop();
  const { cart } = s.Shop;
  const events = listen(s.Shop, 'cart:change');
  const first = cart.add('p001');
  eq([first.ok, first.line.key, first.line.qty, first.line.unitPrice, first.line.lineTotal], [true, 'p001|Color=Red|Size=Small', 1, 100, 100]);
  eq(first.line.options, { Color: 'Red', Size: 'Small' });
  has(first.message, 'Alpha Chair');
  eq(events[0], { action: 'add', count: 1, id: 'p001', key: 'p001|Color=Red|Size=Small', qty: 1 });
  const large = cart.add('alpha-chair', 2, { size: 'Large', colour: 'blue' });
  eq([large.line.key, large.line.unitPrice, large.line.compareAt, large.line.lineTotal], ['p001|Color=Blue|Size=Large', 120, 170, 240]);
  eq(cart.add('p001', 1, { Size: 'Large', Color: 'Blue' }).line.qty, 3, 'same options: one line');
  eq(cart.add('p001', 1, { Size: 'Huge' }).line.options.Size, 'Small', 'an unknown choice becomes the first one');
  eq(cart.add('p005', 1, { Note: 'Gift' }).line.options, { Note: 'Gift' }, 'extra options are kept');
  eq(cart.items().length, 3);
  eq(cart.count(), 6);
  eq(cart.isEmpty(), false);
  eq(cart.items()[0].product.name, 'Alpha Chair');
});

test('add refuses sold-out and unknown products', () => {
  const { cart } = makeShop().Shop;
  const out = cart.add('p003');
  eq([out.ok, out.line], [false, null]); has(out.message, 'sold out');
  eq(cart.add('nope').ok, false);
  eq(cart.isEmpty(), true);
  eq(cart.add('p005', 'abc').line.qty, 1, 'a quantity that is not a number counts as 1');
});

test('stock limit: never more than the shop has', () => {
  const { cart } = makeShop().Shop;
  const r = cart.add('p002', 5);
  eq([r.ok, r.line.qty, r.limited, r.line.maxQty], [true, 2, true, 2]);
  has(r.message, 'Only 2');
  const again = cart.add('p002', 1);
  eq(again.ok, false); has(again.message, 'all 2');
  eq(cart.count(), 2);
});

test('stock is shared by all sizes and colours of one product', () => {
  const { cart } = makeShop().Shop;
  cart.add('p001', 7, { Size: 'Small' });
  const large = cart.add('p001', 7, { Size: 'Large' });
  eq([large.line.qty, large.limited], [3, true]);
  eq(cart.items().map((l) => l.maxQty), [7, 3]);
  eq(cart.count(), 10);
  eq(cart.add('p001', 1, { Size: 'Small' }).ok, false);
});

test('setQty and remove', () => {
  const s = makeShop();
  const { cart } = s.Shop;
  const key = cart.add('p005', 2).line.key;
  eq(cart.setQty(key, 5).line.qty, 5);
  eq(cart.setQty(key, 500).line.qty, 100, 'clamped to stock');
  eq(cart.setQty(key, 'abc').ok, false);
  eq(cart.setQty('nope', 2).ok, false);
  const events = listen(s.Shop, 'cart:change');
  eq(cart.setQty(key, 100).ok, true);
  eq(events.length, 0, 'no event when the quantity stays the same');
  eq(cart.setQty(key, 0).ok, true);
  eq(cart.isEmpty(), true, 'quantity 0 removes the line');
  eq(events[0].action, 'remove');
  eq(cart.remove('nope').ok, false);
});

test('a product that sells out or is deleted after being added', () => {
  const s = makeShop();
  const { cart, catalog } = s.Shop;
  cart.add('p008', 2); cart.add('p005', 1);
  catalog.adjustStock('p008', -4);
  const line = cart.items()[0];
  eq([line.available, line.lineTotal, line.qty], [false, 0, 2]);
  eq(cart.count(), 1, 'the sold-out line is not counted');
  eq(cart.totals().subtotal, 12.99);
  catalog.remove('p008');
  eq(cart.items().length, 1, 'a deleted product disappears from the cart');
});

test('saved for later', () => {
  const s = makeShop();
  const { cart } = s.Shop;
  const key = cart.add('p005', 3).line.key;
  eq(cart.saveForLater(key).ok, true);
  eq([cart.isEmpty(), cart.saved().length, cart.saved()[0].qty], [true, 1, 3]);
  eq(cart.saveForLater('nope').ok, false);
  const back = cart.moveToCart(key);
  eq([back.ok, back.line.qty, cart.saved().length, cart.count()], [true, 3, 0, 3]);
  cart.saveForLater(key);
  eq(cart.removeSaved(key).ok, true);
  eq(cart.removeSaved(key).ok, false);
  eq(cart.saved(), []);
  eq(cart.moveToCart('nope').ok, false);
});

test('clear empties the cart and forgets code, gift card and fee', () => {
  const s = makeShop();
  const { cart } = s.Shop;
  cart.add('p001'); cart.applyCoupon('TEN'); cart.applyGiftCard('GC-20'); cart.setPaymentFee(3); cart.setShipping('express');
  cart.clear();
  eq(cart.isEmpty(), true);
  cart.add('p005');
  const t = cart.totals();
  eq([t.discount, t.giftCard, t.fee, t.couponCode], [0, 0, 0, null]);
  eq(cart.shipping().id, 'express', 'the delivery choice is kept');
});

test('the cart is restored from storage and follows other tabs', () => {
  const saved = [{ key: 'p005', id: 'p005', options: {}, qty: 2 }, { id: 'gone', qty: 1 }, null, 'rubbish'];
  const s = makeShop({ storage: { cart: saved } });
  eq(s.Shop.cart.count(), 2);
  eq(s.Shop.cart.items().length, 1, 'unknown products and broken rows are dropped');
  const events = listen(s.Shop, 'cart:change');
  s.win.localStorage.setItem('test:cart', '[]');
  s.env.fire('storage', { key: 'test:cart', newValue: '[]', storageArea: s.win.localStorage });
  eq(events[0].action, 'sync');
  eq(s.Shop.cart.count(), 0);
});

group('Shop.cart - totals');

test('subtotal, delivery, tax, total', () => {
  const { cart } = makeShop().Shop;
  eq(cart.totals(), { subtotal: 0, discount: 0, shipping: 0, tax: 0, fee: 0, giftCard: 0, total: 0, itemCount: 0, freeShippingRemaining: 100,
    couponCode: null, taxIncluded: false, couponNote: '', giftCardCode: null }, 'an empty cart');
  cart.add('p005', 2);
  eq(cart.totals(), { subtotal: 25.98, discount: 0, shipping: 10, tax: 2.6, fee: 0, giftCard: 0, total: 38.58, itemCount: 2, freeShippingRemaining: 74.02,
    couponCode: null, taxIncluded: false, couponNote: '', giftCardCode: null });
});

test('percent code', () => {
  const { cart } = makeShop().Shop;
  cart.add('p001');
  const r = cart.applyCoupon(' ten ');
  eq(r.ok, true); has(r.message, 'TEN'); has(r.message, '10% off');
  const t = cart.totals();
  eq([t.subtotal, t.discount, t.shipping, t.tax, t.total, t.couponCode, t.freeShippingRemaining], [100, 10, 10, 9, 109, 'TEN', 10]);
  eq(cart.coupon().code, 'TEN'); eq(cart.coupon().type, 'percent');
});

test('fixed code, and a fixed code bigger than the cart', () => {
  const { cart } = makeShop().Shop;
  cart.add('p001');
  cart.applyCoupon('FIVE');
  eq([cart.totals().discount, cart.totals().tax, cart.totals().total], [5, 9.5, 114.5]);
  cart.applyCoupon('BIG');
  const t = cart.totals();
  eq([t.discount, t.tax, t.shipping, t.total, t.couponCode], [100, 0, 10, 10, 'BIG'], 'the discount is never more than the subtotal');
});

test('free-delivery code', () => {
  const { cart } = makeShop().Shop;
  cart.add('p005');
  eq(cart.applyCoupon('SHIPFREE').ok, true);
  const t = cart.totals();
  eq([t.discount, t.shipping, t.tax, t.total, t.freeShippingRemaining], [0, 0, 1.3, 14.29, 0]);
  const methods = cart.shippingMethods();
  eq(methods.map((m) => [m.id, m.price, m.free, m.basePrice, m.selected]),
    [['standard', 0, true, 10, true], ['express', 25, false, 25, false], ['pickup', 0, true, 0, false]]);
  cart.setShipping('express');
  eq(cart.totals().shipping, 25, 'the code only makes standard delivery free');
});

test('code problems: unknown, empty, expired, switched off, empty cart, minimum', () => {
  const { cart } = makeShop().Shop;
  eq(cart.applyCoupon('TEN').ok, false, 'empty cart');
  cart.add('p005');
  eq(cart.applyCoupon('').message, 'Enter a discount code.');
  eq(cart.applyCoupon('NOPE').message, 'That code is not valid.');
  eq(cart.applyCoupon('OLD').message, 'This code has expired.');
  eq(cart.applyCoupon('OFF').message, 'That code is not valid.');
  const min = cart.applyCoupon('MIN50');
  eq(min.ok, false); has(min.message, 'MIN50'); has(min.message, '$50.00'); has(min.message, '$37.01');
  eq(cart.applyCoupon('FUTURE').ok, true, 'a code that expires in the future works');
  eq(cart.totals().discount, 6.5);
  eq(cart.removeCoupon().ok, true);
  eq([cart.totals().discount, cart.coupon()], [0, null]);
});

test('a code is dropped (with a note) when the cart no longer qualifies, and comes back', () => {
  const { cart } = makeShop().Shop;
  const key = cart.add('p005', 4).line.key;
  eq(cart.applyCoupon('MIN50').ok, true);
  eq(cart.totals().discount, 10.39);
  cart.setQty(key, 1);
  const t = cart.totals();
  eq([t.discount, t.couponCode], [0, null]);
  ok(t.couponNote.length > 0, 'there is a note explaining why');
  eq(cart.coupon(), null);
  cart.setQty(key, 4);
  eq(cart.totals().discount, 10.39);
});

test('free delivery over the threshold (counted after the discount)', () => {
  const { cart } = makeShop().Shop;
  cart.add('p001');
  let t = cart.totals();
  eq([t.shipping, t.freeShippingRemaining, t.tax, t.total], [0, 0, 10, 110]);
  eq(cart.shippingMethods()[0].free, true);
  cart.applyCoupon('TEN');
  t = cart.totals();
  eq([t.shipping, t.freeShippingRemaining], [10, 10], 'the discount brought it under the threshold');
});

test('delivery choice', () => {
  const s = makeShop();
  const { cart } = s.Shop;
  cart.add('p005');
  eq(cart.shipping().id, 'standard', 'the first method is the default');
  const events = listen(s.Shop, 'cart:change');
  eq(cart.setShipping('express').ok, true);
  eq(cart.totals().shipping, 25);
  eq(cart.setShipping('express').ok, true);
  eq(events.length, 1, 'no second event for the same choice');
  eq(cart.setShipping('pickup').ok, true);
  eq(cart.totals().shipping, 0);
  eq(cart.setShipping('teleport').ok, false);
  eq(cart.shipping().id, 'pickup');
});

test('freeThreshold 0 means delivery is never free', () => {
  const s = makeShop({ config: (c) => { c.shipping.freeThreshold = 0; } });
  s.Shop.cart.add('p002');
  eq([s.Shop.cart.totals().shipping, s.Shop.cart.totals().freeShippingRemaining], [10, 0]);
});

test('tax that is already inside the prices is shown but not added', () => {
  const s = makeShop({ config: (c) => { c.tax.included = true; } });
  s.Shop.cart.add('p001', 1, { Size: 'Large' });
  const t = s.Shop.cart.totals();
  eq([t.subtotal, t.tax, t.shipping, t.total, t.taxIncluded], [120, 10.91, 0, 120, true]);
});

test('no tax when the rate is 0', () => {
  const s = makeShop({ config: (c) => { c.tax.rate = 0; } });
  s.Shop.cart.add('p005', 2);
  eq([s.Shop.cart.totals().tax, s.Shop.cart.totals().total], [0, 35.98]);
});

test('payment fee', () => {
  const { cart } = makeShop().Shop;
  cart.setPaymentFee(3);
  eq(cart.totals().fee, 0, 'no fee on an empty cart');
  cart.add('p005', 2);
  eq([cart.totals().fee, cart.totals().total], [3, 41.58]);
  cart.setPaymentFee(-5);
  eq(cart.totals().fee, 0, 'a negative fee counts as 0');
});

test('gift card: taken off last, never more than the total or the balance', () => {
  const s = makeShop();
  const { cart } = s.Shop;
  cart.add('p001');
  eq(cart.applyGiftCard('').ok, false);
  eq(cart.applyGiftCard('NOPE').message, 'That gift card code is not valid.');
  const r = cart.applyGiftCard('gc-20');
  eq(r.ok, true); has(r.message, '$20.00');
  let t = cart.totals();
  eq([t.giftCard, t.total, t.giftCardCode], [20, 90, 'GC-20']);
  eq(cart.giftCard(), { code: 'GC-20', balance: 20, applied: 20 });
  cart.applyGiftCard('GC-1000');
  t = cart.totals();
  eq([t.giftCard, t.total], [110, 0]);
  eq(cart.giftCard().balance, 1000);
  eq(cart.removeGiftCard().ok, true);
  eq([cart.totals().giftCard, cart.giftCard()], [0, null]);
});

test('gift card balance goes down by what earlier orders used', () => {
  const s = makeShop({ storage: { 'giftcards-used': { 'GC-20': 15 } } });
  s.Shop.cart.add('p001');
  eq(s.Shop.cart.applyGiftCard('GC-20').ok, true);
  eq(s.Shop.cart.totals().giftCard, 5);
  const empty = makeShop({ storage: { 'giftcards-used': { 'GC-20': 20 } } });
  empty.Shop.cart.add('p001');
  const r = empty.Shop.cart.applyGiftCard('GC-20');
  eq(r.ok, false); has(r.message, 'no balance');
});

test('everything together, in the right order', () => {
  const { cart } = makeShop().Shop;
  cart.add('p001', 2, { Size: 'Large' });
  cart.applyCoupon('TEN'); cart.setShipping('express'); cart.setPaymentFee(3); cart.applyGiftCard('GC-20');
  eq(cart.totals(), { subtotal: 240, discount: 24, shipping: 25, tax: 21.6, fee: 3, giftCard: 20, total: 245.6, itemCount: 2,
    freeShippingRemaining: 0, couponCode: 'TEN', taxIncluded: false, couponNote: '', giftCardCode: 'GC-20' });
});

test('sums are done in whole cents', () => {
  const { cart } = makeShop().Shop;
  cart.add('p005', 3);
  cart.applyCoupon('TEN');
  const t = cart.totals();
  eq([t.subtotal, t.discount, t.tax, t.shipping, t.total], [38.97, 3.9, 3.51, 10, 48.58]);
  Object.keys(t).forEach((k) => { if (typeof t[k] === 'number') ok(Math.abs(t[k] * 100 - Math.round(t[k] * 100)) < 1e-6, k + ' has at most 2 decimals'); });
});

/* ------------------------------------------------- wishlist, compare, recent */
group('Shop.wishlist / compare / recent');

test('wishlist', () => {
  const s = makeShop();
  const { wishlist } = s.Shop;
  const events = listen(s.Shop, 'wishlist:change');
  eq(wishlist.add('p001').ok, true);
  has(wishlist.add('alpha-chair').message, 'Already');
  wishlist.add('p002');
  eq(wishlist.ids(), ['p002', 'p001'], 'newest first');
  eq([wishlist.has('p001'), wishlist.has('beta-sofa'), wishlist.has('p003'), wishlist.count()], [true, true, false, 2]);
  eq(wishlist.toggle('p003'), true); eq(wishlist.toggle('p003'), false);
  eq(wishlist.remove('p001'), true); eq(wishlist.remove('p001'), false);
  eq(wishlist.add('nope').ok, false);
  eq(ids(wishlist.items()), ['p002']);
  s.Shop.catalog.remove('p002');
  eq([wishlist.items().length, wishlist.count()], [0, 0], 'deleted products are left out');
  wishlist.clear();
  eq(wishlist.ids(), []);
  eq(events[0], { action: 'add', id: 'p001', count: 1 });
  eq(events[events.length - 1].action, 'clear');
});

test('compare is limited to config.catalog.maxCompare', () => {
  const s = makeShop();
  const { compare } = s.Shop;
  const events = listen(s.Shop, 'compare:change');
  eq(compare.max(), 3);
  ['p001', 'p002', 'p003'].forEach((id) => eq(compare.add(id).ok, true));
  eq(compare.isFull(), true);
  const full = compare.add('p004');
  eq(full.ok, false); has(full.message, 'up to 3');
  eq(events[events.length - 1].action, 'full');
  eq(compare.toggle('p004'), false, 'toggle can not add to a full list');
  eq(compare.ids(), ['p001', 'p002', 'p003'], 'in the order they were added');
  eq(compare.remove('p002'), true);
  eq(compare.toggle('p004'), true);
  eq([compare.count(), compare.has('delta-table')], [3, true]);
  s.Shop.catalog.remove('p001');
  eq(compare.count(), 2, 'a deleted product no longer takes a place');
  compare.clear();
  eq(compare.items(), []);
});

test('recently viewed', () => {
  const s = makeShop();
  const { recent } = s.Shop;
  ['p001', 'p002', 'p003'].forEach((id) => recent.push(id));
  eq(recent.ids(), ['p003', 'p002', 'p001']);
  recent.push('alpha-chair');
  eq(recent.ids(), ['p001', 'p003', 'p002'], 'viewing again moves it to the front');
  eq(ids(recent.items(2)), ['p001', 'p003']);
  eq(ids(recent.items(8, 'p001')), ['p003', 'p002'], 'without the product being looked at');
  recent.push('nope');
  eq(recent.count(), 3);
  eq(recent.remove('p003'), true);
  eq(typeof recent.add, 'function');
  recent.clear();
  eq(recent.ids(), []);
  for (let i = 0; i < 3; i++) ['p001', 'p002', 'p003', 'p004', 'p005', 'p006', 'p007', 'p008'].forEach((id) => recent.push(id));
  ok(recent.ids().length <= 12);
});

test('recently viewed can be switched off', () => {
  const s = makeShop({ config: (c) => { c.features.recentlyViewed = false; } });
  s.Shop.recent.push('p001');
  eq([s.Shop.recent.ids(), s.Shop.recent.items()], [[], []]);
});

/* ------------------------------------------------------------------- auth */
group('Shop.auth');

test('sample accounts exist and no password is stored as text', () => {
  const s = makeShop();
  const users = s.Shop.store.get('users');
  eq(users.map((u) => u.email), ['demo@example.com', 'admin@example.com']);
  const raw = s.win.localStorage.getItem('test:users');
  lacks(raw, 'demo1234'); lacks(raw, 'admin1234');
  match(users[0].passHash, /^v1\$[0-9a-f]{16}$/);
  ok(users[0].salt !== users[1].salt, 'every account has its own salt');
  eq([s.Shop.auth.user(), s.Shop.auth.isLoggedIn(), s.Shop.auth.isAdmin(), s.Shop.auth.token()], [null, false, false, null]);
});

test('login: success, wrong details, bad input', async () => {
  const s = makeShop();
  const { auth } = s.Shop;
  const events = listen(s.Shop, 'auth:change');
  eq((await auth.login('bad', 'x')).error, 'Please enter a valid email address.');
  eq((await auth.login('demo@example.com', '')).error, 'Please enter your password.');
  const wrong = await auth.login('demo@example.com', 'wrong-password');
  eq([wrong.ok, wrong.error], [false, 'The email or password is not correct.']);
  eq((await auth.login('nobody@example.com', 'demo1234')).error, wrong.error, 'the same message for an unknown email');
  eq(auth.isLoggedIn(), false);
  const good = await auth.login('  DEMO@Example.com ', 'demo1234');
  eq([good.ok, good.user.email, good.user.name], [true, 'demo@example.com', 'Demo Customer']);
  eq(Object.keys(good.user).sort(), ['createdAt', 'email', 'id', 'name', 'phone'], 'no password data in the user object');
  eq([auth.isLoggedIn(), auth.isAdmin()], [true, false]);
  eq(events.map((e) => e.action), ['login']);
  eq((await auth.logout()).ok, true);
  eq(auth.user(), null);
  eq(events.map((e) => e.action), ['login', 'logout']);
});

test('the admin sample account is an admin', async () => {
  const { auth } = makeShop().Shop;
  await auth.login('admin@example.com', 'admin1234');
  eq(auth.isAdmin(), true);
});

test('register: checks, success, duplicate', async () => {
  const s = makeShop();
  const { auth } = s.Shop;
  eq((await auth.register({ name: '', email: 'a@b.co', password: 'longenough' })).error, 'Please enter your name.');
  eq((await auth.register({ name: 'A', email: 'nope', password: 'longenough' })).error, 'Please enter a valid email address.');
  has((await auth.register({ name: 'A', email: 'a@b.co', password: 'short' })).error, '8');
  const made = await auth.register({ name: ' New Person ', email: 'New@Person.co', password: 'secret-pass' });
  eq([made.ok, made.user.name, made.user.email], [true, 'New Person', 'new@person.co']);
  eq(auth.isLoggedIn(), true, 'a new account is logged in at once');
  lacks(s.win.localStorage.getItem('test:users'), 'secret-pass');
  await auth.logout();
  const twice = await auth.register({ name: 'Other', email: 'new@person.co', password: 'secret-pass' });
  eq(twice.ok, false); has(twice.error, 'already exists');
  eq((await auth.login('new@person.co', 'secret-pass')).ok, true);
  eq((await auth.register()).ok, false);
});

test('updateProfile', async () => {
  const { auth } = makeShop().Shop;
  eq((await auth.updateProfile({ name: 'X' })).error, 'Please log in first.');
  await auth.login('demo@example.com', 'demo1234');
  const r = await auth.updateProfile({ name: 'Dee Mo', phone: ' 555 ' });
  eq([r.ok, r.user.name, r.user.phone, r.user.email], [true, 'Dee Mo', '555', 'demo@example.com']);
  eq((await auth.updateProfile({ name: '' })).ok, false);
  eq((await auth.updateProfile({ email: 'broken' })).ok, false);
  has((await auth.updateProfile({ email: 'ADMIN@example.com' })).error, 'Another account');
  eq((await auth.updateProfile({ email: 'new@example.com' })).user.email, 'new@example.com');
  await auth.logout();
  eq((await auth.login('new@example.com', 'demo1234')).ok, true, 'log in with the new email');
});

test('changePassword', async () => {
  const { auth } = makeShop().Shop;
  eq((await auth.changePassword('a', 'bbbbbbbb')).error, 'Please log in first.');
  await auth.login('demo@example.com', 'demo1234');
  eq((await auth.changePassword('', 'newpassword')).ok, false);
  has((await auth.changePassword('demo1234', 'short')).error, '8');
  has((await auth.changePassword('demo1234', 'demo1234')).error, 'different');
  has((await auth.changePassword('wrong-one', 'newpassword')).error, 'not correct');
  eq((await auth.changePassword('demo1234', 'newpassword')).ok, true);
  await auth.logout();
  eq((await auth.login('demo@example.com', 'demo1234')).ok, false, 'the old password no longer works');
  eq((await auth.login('demo@example.com', 'newpassword')).ok, true);
});

test('requestReset gives the same answer whether or not the account exists', async () => {
  const { auth } = makeShop().Shop;
  eq((await auth.requestReset('nope')).ok, false);
  const a = await auth.requestReset('demo@example.com');
  const b = await auth.requestReset('nobody@example.com');
  eq([a.ok, a.sent, b.ok], [true, false, true]);
  has(a.message, 'demo@example.com');
  eq(a.message.replace('demo@example.com', 'X'), b.message.replace('nobody@example.com', 'X'));
});

test('address book: add, change, default, remove', () => {
  const { auth } = makeShop().Shop;
  eq(auth.addresses(), []); eq(auth.defaultAddress(), null);
  const home = auth.saveAddress({ label: 'Home', name: ' Ann ', line1: '1 High St', city: 'Town', country: 'Testland' });
  ok(home.id, 'gets an id');
  eq([home.name, home.isDefault, home.line2, home.postal], ['Ann', true, '', ''], 'the first address is the default; missing fields are empty');
  const work = auth.saveAddress({ label: 'Work', name: 'Ann', line1: '9 Office Rd', city: 'City', country: 'Testland' });
  eq(work.isDefault, false);
  eq(auth.addresses().length, 2);
  eq(auth.saveAddress({ id: home.id, city: 'New Town' }).line1, '1 High St', 'changing one field keeps the others');
  eq(auth.addresses().length, 2);
  eq(auth.setDefaultAddress(work.id), true);
  eq(auth.addresses().map((a) => a.isDefault), [false, true], 'exactly one default');
  eq(auth.defaultAddress().label, 'Work');
  eq(auth.setDefaultAddress('nope'), false);
  eq(auth.removeAddress(work.id), true);
  eq(auth.defaultAddress().label, 'Home', 'removing the default promotes another');
  eq(auth.removeAddress('nope'), false);
  const third = auth.saveAddress({ label: 'Third', line1: 'x', isDefault: true });
  eq(auth.addresses().filter((a) => a.isDefault).map((a) => a.id), [third.id]);
});

test('guest addresses move to a new account; each account has its own book', async () => {
  const { auth } = makeShop().Shop;
  auth.saveAddress({ label: 'Guest home', line1: '1 Road', city: 'Town', country: 'Testland' });
  await auth.register({ name: 'Mover', email: 'mover@example.com', password: 'password1' });
  eq(auth.addresses().map((a) => a.label), ['Guest home']);
  await auth.logout();
  eq(auth.addresses(), [], 'the guest book is empty again');
  await auth.login('demo@example.com', 'demo1234');
  eq(auth.addresses(), [], 'another account does not see them');
});

test('requireLogin sends a visitor to the login page and back', () => {
  const s = makeShop({ path: '/shop/account.html', search: '?tab=orders' });
  eq(s.Shop.auth.requireLogin(), false);
  eq(s.env.location.href, 'login.html?next=account.html%3Ftab%3Dorders');
  const admin = makeShop({ path: '/shop/admin/orders.html', root: '../' });
  admin.Shop.auth.requireLogin();
  eq(admin.env.location.href, '../login.html?next=admin%2Forders.html');
});

test('requireLogin lets a logged-in visitor through', async () => {
  const s = makeShop();
  const before = s.env.location.href;
  await s.Shop.auth.login('demo@example.com', 'demo1234');
  eq(s.Shop.auth.requireLogin(), true);
  eq(s.env.location.href, before);
});

test('nextUrl only accepts pages of this shop', () => {
  const s = makeShop({ path: '/login.html' });
  const next = (search, fallback) => { s.env.location.search = search; return s.Shop.auth.nextUrl(fallback); };
  eq(next('?next=account.html%3Ftab%3Dorders'), 'account.html?tab=orders');
  eq(next('?next=checkout.html'), 'checkout.html');
  eq(next('?next=admin/orders.html'), 'admin/orders.html');
  eq(next(''), 'account.html', 'default');
  eq(next('', 'checkout.html'), 'checkout.html', 'given fallback');
  ['https://evil.example/login.html', '//evil.example/a.html', 'javascript:alert(1)', '../secret.html', '/etc/passwd.html',
    'data:text/html,x.html', 'evil.example', 'a b.html', '\\\\evil\\x.html', 'a/../b.html',
    // with a #part: the page rules are the same, and the part itself may only hold letters, digits, _ and -
    'https://evil.example/login.html#orders', '//evil.example/a.html#x', 'javascript:alert(1)#a.html', '../secret.html#x',
    'account.html#a b', 'account.html#<script>', 'account.html#x/y', 'account.html#a#b', 'account.html#a?b'].forEach((bad) => {
    eq(next('?next=' + encodeURIComponent(bad)), 'account.html', 'refuses ' + bad);
  });
  eq(next('?next=' + encodeURIComponent('account.html#orders')), 'account.html#orders', 'a simple #part is kept');
  eq(next('?next=' + encodeURIComponent('account.html?tab=1#my_tab-2')), 'account.html?tab=1#my_tab-2', 'query and #part together');
  eq(next('?next=' + encodeURIComponent('admin/orders.html#new-1')), 'admin/orders.html#new-1');
  const inFolder = makeShop({ path: '/admin/login.html', search: '?next=admin%2Forders.html', root: '../' });
  eq(inFolder.Shop.auth.nextUrl(), '../admin/orders.html');
});

test('accounts on a server: Shop.backend.on("auth.login") decides', async () => {
  const s = makeShop();
  const { auth, backend } = s.Shop;
  backend.on('auth.login', (data) => {
    if (data.password !== 'server-pass') return { ok: false, error: 'Account locked' };
    return { user: { id: 'srv-1', name: 'Server User', email: data.email, role: 'admin' }, token: 'tok-123' };
  });
  eq((await auth.login('x@y.co', 'nope')).error, 'Account locked');
  const r = await auth.login('x@y.co', 'server-pass');
  eq([r.ok, r.user.id, r.user.role, auth.token(), auth.isAdmin()], [true, 'srv-1', 'admin', 'tok-123', true]);
  backend.on('auth.update', (next) => ({ user: { name: next.name + ' (saved)' } }));
  eq((await auth.updateProfile({ name: 'Renamed' })).user.name, 'Renamed (saved)');
  backend.on('auth.logout', () => { throw new Error('server is down'); });
  eq((await auth.logout()).ok, true, 'logging out always works in this browser');
  eq(auth.user(), null);
  backend.on('auth.login', () => { throw new Error('No connection'); });
  eq((await auth.login('x@y.co', 'server-pass')).error, 'No connection');
});

/* --------------------------------------------------------------- payments */
group('Shop.payments');

test('luhn and cardBrand', () => {
  const { payments } = makeShop().Shop;
  eq(payments.luhn('4242 4242 4242 4242'), true);
  eq(payments.luhn('4000-0000-0000-0002'), true);
  eq(payments.luhn('4242 4242 4242 4241'), false);
  eq(payments.luhn('1234'), false); eq(payments.luhn(''), false); eq(payments.luhn('42424242424242424242'), false);
  eq(['4242424242424242', '5555555555554444', '2221000000000009', '378282246310005', '6011111111111117', '3530111333300000', '6200000000000005', '9999']
    .map((n) => payments.cardBrand(n)), ['Visa', 'Mastercard', 'Mastercard', 'American Express', 'Discover', 'JCB', 'UnionPay', '']);
});

test('methods come from the config; enabled: false hides one', () => {
  const { payments } = makeShop().Shop;
  eq(payments.methods().map((m) => m.id), ['card', 'paypal', 'cod', 'bank', 'invoice']);
  eq(payments.get('cod').fee, 3); eq(payments.get('card').fee, 0);
  eq(payments.get('card').label, 'Card');
  ok(payments.get('card').provider, 'the card has a provider');
  eq(payments.get('invoice').provider, null, 'a method without a provider');
  eq(payments.get('hidden'), null); eq(payments.get('nope'), null);
});

test('the card form has no field names and shows the test-card hint', () => {
  const s = makeShop();
  const box = cardBox(s.env);
  s.Shop.payments.mount('card', box);
  has(box.innerHTML, 'data-pay="number"'); has(box.innerHTML, 'autocomplete="cc-number"');
  ok(!/<input[^>]*\sname=/.test(box.innerHTML), 'card inputs must not have a name attribute');
  has(box.innerHTML, '4242 4242 4242 4242');
  const live = makeShop({ config: (c) => { c.store.demoNotice = false; } });
  const liveBox = cardBox(live.env);
  live.Shop.payments.mount('card', liveBox);
  lacks(liveBox.innerHTML, 'demo-note', 'no sample hint when demoNotice is false');
});

test('typing in the card form tidies the number, date and code', () => {
  const s = makeShop();
  const box = cardBox(s.env);
  s.Shop.payments.mount('card', box);
  box.inputs.number.value = '4242424242424242'; box.inputs.number.fire('input');
  eq(box.inputs.number.value, '4242 4242 4242 4242'); eq(box.inputs.brand.textContent, 'Visa');
  box.inputs.number.value = '378282246310005'; box.inputs.number.fire('input');
  eq(box.inputs.number.value, '3782 822463 10005', 'American Express is grouped 4-6-5');
  box.inputs.expiry.value = '0829'; box.inputs.expiry.fire('input');
  eq(box.inputs.expiry.value, '08/29');
  box.inputs.expiry.value = '5'; box.inputs.expiry.fire('input');
  eq(box.inputs.expiry.value, '05/', 'typing 5 means month 05');
  box.inputs.expiry.value = '082031'; box.inputs.expiry.fire('input');
  eq(box.inputs.expiry.value, '08/31', 'a four-digit year is shortened');
  box.inputs.cvc.value = '12a34b5'; box.inputs.cvc.fire('input');
  eq(box.inputs.cvc.value, '1234');
});

test('card: the test card is accepted and its details are wiped', async () => {
  const s = makeShop();
  const box = mountCard(s);
  eq(s.Shop.payments.validate('card').ok, true);
  const r = await s.Shop.payments.pay('card', { id: 'TS-1' });
  eq([r.ok, r.last4, r.brand, r.paid], [true, '4242', 'Visa', true]);
  match(r.reference, /^PAY-[A-Z0-9]{6}$/);
  eq([box.inputs.number.value, box.inputs.expiry.value, box.inputs.cvc.value], ['', '', '']);
  lacks(JSON.stringify(s.Shop.store.exportAll()), '4242424242424242', 'nothing about the card is saved');
});

test('card: declined test card', async () => {
  const s = makeShop();
  mountCard(s, '4000 0000 0000 0002');
  const r = await s.Shop.payments.pay('card', {});
  eq(r.ok, false); has(r.message, 'declined');
});

test('card: each field is checked', async () => {
  const check = async (number, o) => { const s = makeShop(); mountCard(s, number, o); return s.Shop.payments.validate('card'); };
  eq((await check('4242 4242 4242 4241')).field, 'number');
  eq((await check('')).field, 'number');
  eq((await check('4242 4242 4242 4242', { name: '' })).field, 'name');
  const expired = await check('4242 4242 4242 4242', { expiry: '01/20' });
  eq(expired.field, 'expiry'); has(expired.message, 'expired');
  eq((await check('4242 4242 4242 4242', { expiry: '13/40' })).field, 'expiry');
  eq((await check('4242 4242 4242 4242', { expiry: '08/20' + String((new Date().getFullYear() + 3) % 100).padStart(2, '0') })).ok, true, 'MM/YYYY is fine too');
  eq((await check('4242 4242 4242 4242', { cvc: '12' })).field, 'cvc');
  eq((await check('378282246310005', { cvc: '123' })).field, 'cvc', 'American Express needs 4 digits');
  eq((await check('378282246310005', { cvc: '1234' })).ok, true);
  const s = makeShop();
  eq(s.Shop.payments.validate('card').ok, false, 'no card form on the page');
  eq((await s.Shop.payments.pay('card', {})).ok, false);
});

test('sample providers: PayPal is paid, cash and bank transfer wait as pending', async () => {
  const { payments } = makeShop().Shop;
  eq((await payments.pay('paypal', {})).paid, true);
  eq((await payments.pay('cod', {})).paid, false);
  eq((await payments.pay('bank', {})).paid, false);
  const invoice = await payments.pay('invoice', {});
  eq([invoice.ok, invoice.paid], [true, false], 'a method without a provider is accepted as "pay later"');
  eq((await payments.pay('nope', {})).ok, false);
  eq(payments.validate('paypal').ok, true); eq(payments.validate('nope').ok, false);
});

test('the notes under each method', () => {
  const s = makeShop();
  const box = { innerHTML: '' };
  s.Shop.payments.mount('cod', box);
  has(box.innerHTML, '$3.00', 'the cash-on-delivery fee is shown');
  s.Shop.payments.mount('invoice', box);
  has(box.innerHTML, 'Pay within 30 days', 'falls back to the note from the config');
  s.Shop.payments.mount('paypal', box);
  has(box.innerHTML, 'PayPal');
  s.Shop.payments.mount('card', null);                       // no element: nothing happens
});

test('register plugs in a real provider', async () => {
  const { payments } = makeShop().Shop;
  eq(payments.register('card', {}), false, 'a provider needs pay()');
  eq(payments.register('', { pay() {} }), false);
  let got = null;
  eq(payments.register('card', { label: 'Card (real)', validate: () => ({ ok: false, message: 'Card field is empty' }),
    pay: (order) => { got = order; return Promise.resolve({ ok: true, reference: 'ch_123', last4: '1111' }); } }), true);
  eq(payments.get('card').label, 'Card (real)');
  eq(payments.validate('card'), { ok: false, message: 'Card field is empty', field: undefined });
  const r = await payments.pay('card', { id: 'TS-9' });
  eq([r.ok, r.reference, r.last4, got.id], [true, 'ch_123', '1111', 'TS-9']);
  payments.register('paypal', { pay: () => ({ ok: false, message: 'Window closed' }) });
  eq(await payments.pay('paypal', {}), { ok: false, message: 'Window closed' });
  payments.register('bank', { pay: () => { throw new Error('exploded'); } });
  eq(await payments.pay('bank', {}), { ok: false, message: 'exploded' }, 'pay never rejects');
  payments.register('cod', { pay: () => Promise.reject(new Error('rejected')) });
  eq((await payments.pay('cod', {})).message, 'rejected');
  payments.register('invoice', { pay: () => ({ ok: true }) });
  match((await payments.pay('invoice', {})).reference, /^PAY-/, 'a missing reference is filled in');
});

/* ----------------------------------------------------------------- orders */
group('Shop.orders - placing');

test('place: a full order from cart to confirmation', async () => {
  const s = makeShop();
  const { cart, orders } = s.Shop;
  const events = listen(s.Shop, 'orders:change');
  cart.add('p001', 2, { Size: 'Large', Color: 'Blue' });
  cart.add('p005', 1);
  const order = await orders.place(orderInput({ notes: '  Ring the bell  ' }));
  eq([order.id, order.number, order.status, order.userId, order.notes], ['TS-10001', 10001, 'pending', null, 'Ring the bell']);
  eq(order.items[0], { id: 'p001', name: 'Alpha Chair', sku: 'TS-001', options: { Color: 'Blue', Size: 'Large' }, qty: 2, unitPrice: 120, lineTotal: 240,
    shape: 'chair', color: '#0000ff', image: null });
  eq([order.items[1].name, order.items[1].lineTotal], ['Café Mug', 12.99]);
  eq([order.totals.subtotal, order.totals.shipping, order.totals.tax, order.totals.fee, order.totals.total], [252.99, 0, 25.3, 3, 281.29]);
  eq(order.contact, { name: 'Ann Lee', email: 'ann@example.com', phone: '555 0101' });
  eq(order.shippingMethod, { id: 'standard', name: 'Standard', eta: '3-5 days' });
  eq([order.payment.method, order.payment.label, order.payment.last4], ['cod', 'Cash on delivery', null]);
  match(order.payment.reference, /^PAY-/);
  eq(order.billingAddress, order.shippingAddress, 'billing = delivery address when none is given');
  eq([order.currency, order.baseCurrency, order.currencyRate], ['USD', 'USD', 1]);
  eq(order.history.map((h) => h.status), ['pending']);
  ok(!isNaN(new Date(order.createdAt).getTime()), 'createdAt is a date');

  eq(cart.isEmpty(), true, 'the cart is emptied');
  eq([stockOf(s, 'p001'), stockOf(s, 'p005')], [8, 99], 'stock is lowered');
  eq(orders.list().length, 1);
  eq(orders.get('ts-10001').id, 'TS-10001'); eq(orders.get('#TS-10001').id, 'TS-10001');
  eq(orders.find('TS-10001', 'ANN@example.com').id, 'TS-10001');
  eq(orders.find('TS-10001', 'other@example.com'), null); eq(orders.find('TS-10001', ''), null); eq(orders.get('TS-999'), null);
  eq(events.map((e) => e.action), ['place']); eq(events[0].order.id, 'TS-10001');
});

test('place: a card order is "paid" and keeps only the last 4 digits', async () => {
  const s = makeShop();
  s.Shop.cart.add('p005', 2);
  mountCard(s);
  const order = await s.Shop.orders.place(orderInput({ paymentMethod: 'card' }));
  eq([order.status, order.payment.last4, order.payment.brand], ['paid', '4242', 'Visa']);
  eq(order.history.map((h) => h.status), ['pending', 'paid']);
  lacks(JSON.stringify(s.Shop.store.exportAll()), '4242424242424242');
  s.Shop.cart.add('p005', 1);
  const second = await s.Shop.orders.place(orderInput({ paymentMethod: 'bank' }));
  eq([second.id, second.status], ['TS-10002', 'pending'], 'numbers go up by one');
  eq(s.Shop.orders.all().map((o) => o.id), ['TS-10002', 'TS-10001'], 'newest first');
});

test('place: a declined card keeps the cart and saves nothing', async () => {
  const s = makeShop();
  s.Shop.cart.add('p005', 2);
  mountCard(s, '4000 0000 0000 0002');
  const err = await rejects(s.Shop.orders.place(orderInput({ paymentMethod: 'card' })));
  eq(err.code, 'payment'); has(err.message, 'declined');
  eq([s.Shop.cart.count(), s.Shop.orders.all().length, stockOf(s, 'p005')], [2, 0, 100]);
  mountCard(s);
  eq((await s.Shop.orders.place(orderInput({ paymentMethod: 'card' }))).status, 'paid', 'trying again with a good card works');
});

test('place: what is missing is named', async () => {
  const s = makeShop();
  const { cart, orders } = s.Shop;
  eq((await rejects(orders.place(orderInput()))).code, 'empty');
  cart.add('p005');
  const bad = async (over) => { const e = await rejects(orders.place(orderInput(over))); return [e.code, e.field]; };
  eq(await bad({ contact: { email: 'nope', name: 'A' } }), ['invalid', 'email']);
  eq(await bad({ contact: { email: 'a@b.co', name: '' }, shippingAddress: { line1: '1 St', city: 'T', country: 'C' } }), ['invalid', 'name']);
  eq(await bad({ shippingAddress: { name: 'A', city: 'T', country: 'C' } }), ['invalid', 'line1']);
  eq(await bad({ shippingAddress: { name: 'A', line1: '1 St', country: 'C' } }), ['invalid', 'city']);
  eq(await bad({ shippingAddress: { name: 'A', line1: '1 St', city: 'T' } }), ['invalid', 'country']);
  eq(await bad({ paymentMethod: 'nope' }), ['invalid', 'paymentMethod']);
  eq(await bad({ paymentMethod: 'hidden' }), ['invalid', 'paymentMethod']);
  eq(await bad({ shippingMethod: 'teleport' }), ['invalid', 'shippingMethod']);
  eq([cart.count(), orders.all().length], [1, 0], 'nothing changed');
  const pickup = await orders.place(orderInput({ shippingMethod: 'pickup', shippingAddress: null, paymentMethod: 'bank' }));
  eq([pickup.shippingMethod.id, pickup.shippingAddress], ['pickup', null], 'store pickup needs no address');
});

test('place: guest checkout can be switched off', async () => {
  const s = makeShop({ config: (c) => { c.features.guestCheckout = false; } });
  s.Shop.cart.add('p005');
  eq((await rejects(s.Shop.orders.place(orderInput()))).code, 'login');
  await s.Shop.auth.login('demo@example.com', 'demo1234');
  const order = await s.Shop.orders.place(orderInput({ contact: {} }));
  eq([order.contact.email, order.userId], ['demo@example.com', s.Shop.auth.user().id], 'the account email is used');
});

test('place: a second click while the first is still working is refused', async () => {
  const s = makeShop();
  s.Shop.cart.add('p005');
  const first = s.Shop.orders.place(orderInput());
  const second = await rejects(s.Shop.orders.place(orderInput()));
  eq(second.code, 'busy');
  eq((await first).id, 'TS-10001');
  eq(s.Shop.orders.all().length, 1);
});

test('place: sets the delivery choice and the payment fee itself', async () => {
  const s = makeShop();
  s.Shop.cart.add('p005');
  const order = await s.Shop.orders.place(orderInput({ shippingMethod: { id: 'express' }, paymentMethod: { id: 'cod' } }));
  eq([order.shippingMethod.id, order.totals.shipping, order.totals.fee, order.totals.total], ['express', 25, 3, 42.29]);
});

test('place: the order remembers the currency the customer saw', async () => {
  const s = makeShop();
  s.Shop.money.set('EUR');
  s.Shop.cart.add('p005');
  const order = await s.Shop.orders.place(orderInput({ paymentMethod: 'bank' }));
  eq([order.currency, order.currencyRate, order.baseCurrency, order.totals.subtotal], ['EUR', 0.5, 'USD', 12.99], 'amounts stay in the base currency');
  has(s.Shop.orders.summaryText(order), '6.50 €');
});

test('place: the order prefix comes from the shop name when none is set', async () => {
  const s = makeShop({ config: (c) => { delete c.store.orderPrefix; c.store.name = 'Nook & Co.'; } });
  s.Shop.cart.add('p005');
  eq((await s.Shop.orders.place(orderInput())).id, 'NC-10001');
});

test('place: a gift card that covers everything needs no payment', async () => {
  const s = makeShop();
  s.Shop.cart.add('p005');
  s.Shop.cart.applyGiftCard('GC-1000');
  const order = await s.Shop.orders.place(orderInput({ paymentMethod: 'card' }));       // no card form at all
  eq([order.status, order.totals.total, order.totals.giftCard, order.payment.reference], ['paid', 0, 24.29, 'GIFT-10001']);
  eq(s.Shop.store.get('giftcards-used'), { 'GC-1000': 24.29 });
  await s.Shop.orders.cancel(order.id);
  eq(s.Shop.store.get('giftcards-used'), { 'GC-1000': 0 }, 'cancelling gives the money back to the card');
});

test('place: a used-up gift card can not be used again', async () => {
  const s = makeShop();
  s.Shop.cart.add('p005');
  s.Shop.cart.applyGiftCard('GC-20');
  const order = await s.Shop.orders.place(orderInput({ paymentMethod: 'bank' }));
  eq([order.totals.giftCard, order.totals.total], [20, 4.29]);
  s.Shop.cart.add('p005');
  eq(s.Shop.cart.applyGiftCard('GC-20').ok, false);
});

test('place: orders belong to the logged-in customer', async () => {
  const s = makeShop();
  const { auth, cart, orders } = s.Shop;
  await auth.register({ name: 'Owner', email: 'owner@example.com', password: 'password1' });
  cart.add('p005');
  const order = await orders.place(orderInput({ contact: { email: 'owner@example.com' } }));
  eq(order.userId, auth.user().id);
  eq(orders.list().length, 1);
  await auth.logout();
  eq(orders.list().length, 0, 'a guest does not see account orders');
  await auth.login('demo@example.com', 'demo1234');
  eq(orders.list().length, 0, 'another customer does not see them');
  eq(orders.all().length, 1, 'the admin list has everything');
});

group('Shop.orders - after the order');

async function placed(s, items, over) {
  (items || [['p005', 1]]).forEach(([id, qty, options]) => s.Shop.cart.add(id, qty, options));
  return s.Shop.orders.place(orderInput(Object.assign({ paymentMethod: 'bank' }, over)));
}

test('cancel puts the stock back and can only be done once', async () => {
  const s = makeShop();
  const order = await placed(s, [['p001', 2], ['p005', 1]]);
  eq(stockOf(s, 'p001'), 8);
  const events = listen(s.Shop, 'orders:change');
  const cancelled = await s.Shop.orders.cancel(order.id);
  eq(cancelled.status, 'cancelled');
  eq(cancelled.history[cancelled.history.length - 1].status, 'cancelled');
  eq([stockOf(s, 'p001'), stockOf(s, 'p005')], [10, 100]);
  eq(events.map((e) => e.action), ['cancel']);
  has((await rejects(s.Shop.orders.cancel(order.id))).message, 'no longer');
  eq(stockOf(s, 'p001'), 10, 'stock is not given back twice');
  has((await rejects(s.Shop.orders.cancel('TS-999'))).message, 'could not find');
});

test('an order that was shipped can no longer be cancelled', async () => {
  const s = makeShop();
  const order = await placed(s);
  s.Shop.orders.setStatus(order.id, 'shipped');
  await rejects(s.Shop.orders.cancel(order.id));
  eq(s.Shop.orders.get(order.id).status, 'shipped');
});

test('setStatus keeps a history and moves stock for refunds', async () => {
  const s = makeShop();
  const { orders } = s.Shop;
  const order = await placed(s, [['p005', 4]]);
  eq(stockOf(s, 'p005'), 96);
  const shipped = orders.setStatus(order.id, 'shipped', ' On its way ');
  eq([shipped.status, shipped.history[shipped.history.length - 1].note], ['shipped', 'On its way']);
  eq(orders.setStatus(order.id, 'nonsense'), null);
  eq(orders.setStatus('TS-999', 'paid'), null);
  orders.setStatus(order.id, 'refunded');
  eq(stockOf(s, 'p005'), 100, 'a refund gives the pieces back');
  orders.setStatus(order.id, 'cancelled');
  eq(stockOf(s, 'p005'), 100, 'only once');
  orders.setStatus(order.id, 'paid');
  eq(stockOf(s, 'p005'), 96, 'un-cancelling takes them again');
  const before = orders.get(order.id).history.length;
  orders.setStatus(order.id, 'paid');
  eq(orders.get(order.id).history.length, before, 'the same status without a note changes nothing');
});

test('statuses', () => {
  const list = makeShop().Shop.orders.statuses();
  eq(list.map((x) => x.id), ['pending', 'paid', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded']);
  list.forEach((x) => ok(x.label && x.tone, x.id + ' has a label and a tone'));
});

test('reorder puts the items back in the cart and reports what is gone', async () => {
  const s = makeShop();
  const order = await placed(s, [['p001', 2, { Size: 'Large' }], ['p008', 4]]);
  eq(stockOf(s, 'p008'), 0, 'the board is now sold out');
  const r = s.Shop.orders.reorder(order.id);
  eq(r, {
    added: 1, missing: 1, addedItems: ['Alpha Chair'], missingItems: ['End-grain Board'], reduced: false,
    lines: [
      { id: 'p001', name: 'Alpha Chair', requested: 2, added: 2 },
      { id: 'p008', name: 'End-grain Board', requested: 4, added: 0, reason: 'soldout' }]
  });
  eq([s.Shop.cart.count(), s.Shop.cart.items()[0].options.Size], [2, 'Large']);
  eq(s.Shop.orders.reorder('TS-999'), { added: 0, missing: 0, addedItems: [], missingItems: [], lines: [], reduced: false });
});

test('summaryText writes the whole order as plain text', async () => {
  const s = makeShop();
  s.Shop.cart.add('p001', 1, { Size: 'Large' });
  s.Shop.cart.applyCoupon('TEN');
  const order = await s.Shop.orders.place(orderInput({ paymentMethod: 'cod', notes: 'Leave at the door' }));
  const text = s.Shop.orders.summaryText(order);
  ['Test Shop - Order TS-10001', '1 x Alpha Chair (Color: Red, Size: Large) - $120.00', 'Subtotal: $120.00', 'Discount (TEN): -$12.00',
    'Delivery (Standard): Free', 'VAT: $10.80', 'Payment fee: $3.00', 'TOTAL: $121.80', 'DELIVER TO', '1 High Street', 'ann@example.com',
    'Cash on delivery', 'Leave at the door'].forEach((part) => has(text, part));
  eq(s.Shop.orders.summaryText(null), '');
});

test('notifyLinks builds WhatsApp and email links from config.orderNotify', async () => {
  const s = makeShop();
  const order = await placed(s);
  eq(s.Shop.orders.notifyLinks(order), { whatsapp: null, email: null }, 'nothing filled in: no links');
  s.Shop.config.orderNotify = { whatsapp: '+92 300-1234567', email: 'orders@test.example' };
  const links = s.Shop.orders.notifyLinks(order);
  match(links.whatsapp, /^https:\/\/wa\.me\/923001234567\?text=/);
  has(decodeURIComponent(links.whatsapp.split('?text=')[1]), 'Order TS-10001');
  match(links.email, /^mailto:orders@test\.example\?subject=New%20order%20TS-10001/);
  has(decodeURIComponent(links.email), 'Café Mug');
  s.Shop.config.orderNotify = { whatsapp: 'abc', email: 'not-an-email' };
  eq(s.Shop.orders.notifyLinks(order), { whatsapp: null, email: null });
  eq(s.Shop.orders.notifyLinks(null), { whatsapp: null, email: null });
});

test('stats for the dashboard', async () => {
  const s = makeShop();
  const { orders } = s.Shop;
  const a = await placed(s, [['p001', 1]]);                    // 100 + 0 + 10 = 110
  const b = await placed(s, [['p005', 2]]);                    // 25.98 + 10 + 2.60 = 38.58
  const c = await placed(s, [['p002', 1]]);                    // 400 + 0 + 40 = 440
  eq([a.totals.total, b.totals.total, c.totals.total], [110, 38.58, 440]);
  await orders.cancel(c.id);
  const st = orders.stats();
  eq([st.revenue, st.count, st.average], [148.58, 2, 74.29], 'cancelled orders are not revenue and not counted as sold');
  eq(st.countAll, 3, 'countAll counts every order of the period');
  eq(st.period, { days: 30, from: day(-29), to: day(0), all: false });
  eq([st.byStatus.pending, st.byStatus.cancelled, st.byStatus.paid], [2, 1, 0]);
  eq(st.byDay.length, 30);
  eq(st.byDay[29], { date: day(0), total: 148.58, count: 2 });
  eq(st.byDay[28].total, 0);
  eq(st.topProducts, [{ id: 'p001', name: 'Alpha Chair', qty: 1, revenue: 100 }, { id: 'p005', name: 'Café Mug', qty: 2, revenue: 25.98 }]);
  eq(orders.stats(7).byDay.length, 7);
  const all = orders.stats('all');
  eq([all.revenue, all.count, all.countAll, all.period.all, all.byDay.length], [148.58, 2, 3, true, 1], 'all time starts on the day of the first order');
  eq(orders.stats(0), all, 'stats(0) = all time');
  eq(makeShop().Shop.orders.stats().average, 0, 'no orders: no division by zero');
});

test('sample orders for the admin panel', async () => {
  const s = makeShop();
  const { orders } = s.Shop;
  const real = await placed(s);
  const stock = stockOf(s, 'p001');
  eq(orders.seedSample(), 12);
  eq(orders.all().length, 13);
  eq(orders.list().map((o) => o.id), [real.id], 'customers never see sample orders');
  const samples = orders.all().filter((o) => o.sample);
  eq(samples.length, 12);
  ok(samples.every((o) => o.items.length > 0 && o.totals.total > 0 && /@example\.com$/.test(o.contact.email)), 'each sample is a complete order');
  eq(new Set(orders.all().map((o) => o.id)).size, 13, 'order numbers are unique');
  eq(stockOf(s, 'p001'), stock, 'sample orders do not touch the stock');
  eq(orders.seedSample(), 12); eq(orders.all().length, 13, 'seeding again replaces the old samples');
  eq(orders.clearSample(), 12);
  eq(orders.all().map((o) => o.id), [real.id]);
  eq(orders.clearSample(), 0);
});

group('Shop.orders - sending the order somewhere');

test('Shop.backend.on("order.place") gets the order and can still save it in the browser', async () => {
  const s = makeShop();
  let sent = null;
  s.Shop.backend.on('order.place', (order, saveInBrowser) => { const saved = saveInBrowser(order); sent = plain(saved); return saved; });
  const order = await placed(s);
  eq([sent.id, sent.totals.total, sent.items[0].name], ['TS-10001', order.totals.total, 'Café Mug']);
  eq(s.Shop.orders.get('TS-10001').id, 'TS-10001');
  eq(stockOf(s, 'p005'), 99);
});

test('your own code can send the order first and save it in the browser afterwards', async () => {
  const s = makeShop();
  const sent = [];
  s.Shop.backend.on('order.place', (order, saveInBrowser) => Promise.resolve().then(() => { sent.push(order.id); return saveInBrowser(order); }));
  const order = await placed(s);
  eq([sent, order.id, order.syncError, s.Shop.orders.all().length, s.Shop.cart.isEmpty(), stockOf(s, 'p005')], [['TS-10001'], 'TS-10001', undefined, 1, true, 99]);
});

test('your own code fails to send: the order is kept, marked "not sent", and the customer still gets a confirmation', async () => {
  const s = makeShop();
  s.Shop.backend.on('order.place', () => Promise.reject(new Error('The form service is offline')));
  const order = await placed(s);
  eq([order.id, order.syncError, s.Shop.orders.all().length, s.Shop.cart.isEmpty()], ['TS-10001', 'The form service is offline', 1, true]);
  eq(stockOf(s, 'p005'), 100, 'stock is only lowered for orders the shop really received');
});

test('your own code saves in the browser and THEN fails to send: the paid order goes through, marked "not sent"', async () => {
  const s = makeShop();
  s.Shop.backend.on('order.place', (order, saveInBrowser) => { saveInBrowser(order); return Promise.reject(new Error('The form service is offline')); });
  s.Shop.cart.add('p005', 1);
  mountCard(s);
  const events = listen(s.Shop, 'orders:change');
  const order = await s.Shop.orders.place(orderInput({ paymentMethod: 'card' }));
  eq([order.id, order.status, order.syncError], ['TS-10001', 'paid', 'The form service is offline'], 'a paid order is never lost or refused');
  eq(s.Shop.orders.all().length, 1, 'saved once');
  eq(s.Shop.orders.get(order.id).syncError, 'The form service is offline', 'the saved copy carries the mark too');
  eq([s.Shop.cart.isEmpty(), stockOf(s, 'p005')], [true, 99], 'the cart is emptied and the stock lowered once, so nobody orders twice');
  eq(events.map((e) => e.action), ['place']);
});

test('a server can answer with its own order number', async () => {
  const s = makeShop();
  s.Shop.backend.on('order.place', () => ({ order: { id: 'SRV-77', number: 77, status: 'processing' } }));
  const order = await placed(s);
  eq([order.id, order.number, order.status], ['SRV-77', 77, 'processing']);
  eq(s.Shop.orders.get('SRV-77').contact.email, 'ann@example.com', 'a copy is kept for the customer');
  eq(s.Shop.cart.isEmpty(), true);
});

test('a paid order is never lost when sending it fails', async () => {
  const s = makeShop();
  s.Shop.backend.on('order.place', () => { throw new Error('Server is down'); });
  s.Shop.cart.add('p005');
  mountCard(s);
  const order = await s.Shop.orders.place(orderInput({ paymentMethod: 'card' }));
  eq([order.status, order.syncError], ['paid', 'Server is down']);
  eq(s.Shop.orders.get(order.id).syncError, 'Server is down');
  eq(s.Shop.cart.isEmpty(), true);
});

/* ---------------------------------------------------------------- reviews */
group('Shop.reviews');

test('list and sort', () => {
  const { reviews } = makeShop().Shop;
  eq(reviews.list('p001').map((r) => r.id), ['r2', 'r1'], 'newest first');
  eq(reviews.list('alpha-chair', { sort: 'oldest' }).map((r) => r.id), ['r1', 'r2']);
  eq(reviews.list('p001', { sort: 'highest' }).map((r) => r.id), ['r1', 'r2']);
  eq(reviews.list('p001', { sort: 'lowest' }).map((r) => r.id), ['r2', 'r1']);
  eq(reviews.list('p008'), []);
});

test('summary: exact when all reviews are written out, estimated otherwise', () => {
  const { reviews } = makeShop().Shop;
  eq(reviews.summary('p001'), { avg: 4, count: 2, dist: { 5: 1, 4: 0, 3: 1, 2: 0, 1: 0 }, estimated: false, shown: 2 });
  const est = reviews.summary('p002');
  eq([est.avg, est.count, est.estimated, est.shown], [4, 10, true, 1]);
  eq(Object.values(est.dist).reduce((a, b) => a + b, 0), 10, 'the bars add up to the count');
  const none = reviews.summary('p004');
  eq([none.avg, none.count], [0, 0]);
  const big = reviews.summary('p005');
  eq([big.avg, big.count], [4.2, 30]);
  const mean = [1, 2, 3, 4, 5].reduce((sum, star) => sum + star * big.dist[star], 0) / 30;
  ok(Math.abs(mean - 4.2) < 0.15, 'the estimated bars keep the average (' + mean.toFixed(2) + ')');
});

test('add: checks the input', async () => {
  const { reviews } = makeShop().Shop;
  const bad = async (id, input) => { const r = await reviews.add(id, input); return r.ok ? 'ok' : r.message; };
  has(await bad('p001', { rating: 0, name: 'A', body: 'Long enough text' }), '1 to 5');
  has(await bad('p001', { rating: 2.5, name: 'A', body: 'Long enough text' }), '1 to 5');
  has(await bad('p001', { rating: 5, name: '', body: 'Long enough text' }), 'name');
  has(await bad('p001', { rating: 5, name: 'A', body: 'short' }), '10');
  has(await bad('nope', { rating: 5, name: 'A', body: 'Long enough text' }), 'no longer available');
  eq(reviews.list('p001').length, 2);
});

test('add: saves the review, once per product', async () => {
  const s = makeShop();
  const { reviews } = s.Shop;
  const events = listen(s.Shop, 'reviews:change');
  eq(reviews.canReview('p001'), true);
  const r = await reviews.add('alpha-chair', { rating: 4, title: ' Nice ', body: '  Does what it says.  ', name: ' Pat ' });
  eq([r.ok, r.review.productId, r.review.rating, r.review.title, r.review.body, r.review.name, r.review.date, r.review.verified],
    [true, 'p001', 4, 'Nice', 'Does what it says.', 'Pat', day(0), false]);
  const list = reviews.list('p001');
  eq([list.length, list[0].mine, list[0].name], [3, true, 'Pat']);
  eq(reviews.summary('p001').avg, 4);
  eq(reviews.canReview('p001'), false);
  has((await reviews.add('p001', { rating: 5, name: 'Pat', body: 'A second review.' })).message, 'already reviewed');
  eq(events.length, 1); eq(events[0].productId, 'p001');
});

test('add: "verified" when the visitor bought the product; uses the account name', async () => {
  const s = makeShop();
  await placed(s, [['p005', 1]]);
  await s.Shop.auth.login('demo@example.com', 'demo1234');
  eq((await s.Shop.reviews.add('p008', { rating: 5, body: 'Lovely board, very solid.' })).review.name, 'Demo Customer');
  await s.Shop.auth.logout();
  eq((await s.Shop.reviews.add('p005', { rating: 5, name: 'Ann', body: 'My favourite mug so far.' })).review.verified, true);
});

test('reviews can be switched off', () => {
  const s = makeShop({ config: (c) => { c.features.reviews = false; } });
  eq(s.Shop.reviews.canReview('p001'), false);
});

test('a server can refuse a review', async () => {
  const s = makeShop();
  s.Shop.backend.on('review.add', () => ({ ok: false, message: 'Reviews are closed' }));
  eq(await s.Shop.reviews.add('p001', { rating: 5, name: 'A', body: 'Long enough text' }), { ok: false, message: 'Reviews are closed' });
  s.Shop.backend.on('review.add', () => ({ review: { id: 'srv-9' } }));
  const r = await s.Shop.reviews.add('p001', { rating: 5, name: 'A', body: 'Long enough text' });
  eq([r.ok, r.review.id, s.Shop.reviews.list('p001')[0].id], [true, 'srv-9', 'srv-9']);
});

/* ------------------------------------------------------------- newsletter */
group('Shop.newsletter');

test('subscribe, repeat, unsubscribe', async () => {
  const s = makeShop();
  const { newsletter } = s.Shop;
  const events = listen(s.Shop, 'newsletter:change');
  eq((await newsletter.subscribe('nope')).ok, false);
  const r = await newsletter.subscribe('  New@Reader.co ');
  eq(r.ok, true); has(r.message, 'Thank you');
  eq(newsletter.list().map((x) => x.email), ['new@reader.co']);
  ok(newsletter.list()[0].at, 'the time is saved');
  eq([newsletter.isSubscribed('NEW@reader.co'), newsletter.isSubscribed('other@x.co'), newsletter.isSubscribed('')], [true, false, false]);
  const again = await newsletter.subscribe('new@reader.co');
  eq([again.ok, again.already], [true, true]);
  eq(newsletter.list().length, 1);
  eq(newsletter.unsubscribe('NEW@READER.CO'), true); eq(newsletter.unsubscribe('new@reader.co'), false);
  eq(events.map((e) => e.action), ['subscribe', 'unsubscribe']);
});

test('a mailing service can answer or fail', async () => {
  const s = makeShop();
  s.Shop.backend.on('newsletter.subscribe', (data) => ({ message: 'Check your inbox, ' + data.email }));
  eq(await s.Shop.newsletter.subscribe('a@b.co'), { ok: true, message: 'Check your inbox, a@b.co' });
  s.Shop.backend.on('newsletter.subscribe', () => ({ ok: false, message: 'List is full' }));
  eq(await s.Shop.newsletter.subscribe('c@d.co'), { ok: false, message: 'List is full' });
  s.Shop.backend.on('newsletter.subscribe', () => { throw new Error('Service offline'); });
  eq(await s.Shop.newsletter.subscribe('e@f.co'), { ok: false, message: 'Service offline' });
  eq(s.Shop.newsletter.list().map((x) => x.email), ['a@b.co']);
});

/* ---------------------------------------------------------------- backend */
group('Shop.backend');

test('local mode: the browser function answers', async () => {
  const { backend } = makeShop().Shop;
  eq([backend.mode(), backend.isLocal(), backend.isLocal('order.place')], ['local', true, true]);
  eq(await backend.call('anything', { n: 2 }, (p) => p.n + 1), 3);
  eq(await backend.call('nothing.handles.this', {}), { ok: true, local: true });
  const err = await rejects(backend.call('x', {}, () => { throw new Error('local problem'); }));
  eq(err.message, 'local problem');
});

test('your own handler: on, off, actions', async () => {
  const { backend } = makeShop().Shop;
  const seen = [];
  const stop = backend.on('contact.send', (data, local) => { seen.push(data); return { got: data.text, local: local(data) }; });
  eq([backend.isLocal('contact.send'), backend.actions()], [false, ['contact.send']]);
  eq(await backend.call('contact.send', { text: 'hi' }, () => 'saved here'), { got: 'hi', local: 'saved here' });
  eq(seen, [{ text: 'hi' }]);
  stop();
  eq(backend.isLocal('contact.send'), true, 'the function returned by on() removes the handler');
  backend.on('a', async () => 'async value');
  eq(await backend.call('a', {}), 'async value');
  backend.off('a');
  eq(backend.actions(), []);
  eq(typeof backend.on('a', 'not a function'), 'function');
});

test('a failing handler always gives an Error with a message', async () => {
  const { backend } = makeShop().Shop;
  backend.on('a', () => { throw new Error('thrown'); });
  eq((await rejects(backend.call('a'))).message, 'thrown');
  backend.on('a', () => Promise.reject('just text'));
  eq((await rejects(backend.call('a'))).message, 'just text');
  backend.on('a', () => Promise.reject({ message: 'object message', code: 42 }));
  const err = await rejects(backend.call('a'));
  eq([err.message, err.code], ['object message', 42]);
  backend.on('a', () => Promise.reject(null));
  ok((await rejects(backend.call('a'))).message.length > 0, 'a fallback message');
});

function restShop(respond, extra) {
  const calls = [];
  const fetch = (url, options) => { calls.push({ url, options }); return respond(url, options); };
  const s = makeShop(Object.assign({ fetch, config: (c) => {
    c.backend = { mode: 'rest', baseUrl: 'https://api.test/', headers: { 'X-Shop-Key': 'abc' }, credentials: 'include',
      endpoints: { 'newsletter.subscribe': '/newsletter', 'order.place': '/orders', 'auth.login': '/auth/login', 'contact.send': 'contact',
        'full.address': 'https://hooks.test/in', 'empty.path': '' } };
  } }, extra));
  s.calls = calls;
  return s;
}
const reply = (status, body) => Promise.resolve({ ok: status >= 200 && status < 300, status, text: () => Promise.resolve(body == null ? '' : (typeof body === 'string' ? body : JSON.stringify(body))) });

test('rest mode: POSTs JSON to baseUrl + path and returns the JSON answer', async () => {
  const s = restShop(() => reply(200, { id: 7, message: 'Welcome' }));
  const { backend } = s.Shop;
  eq([backend.mode(), backend.isLocal(), backend.isLocal('newsletter.subscribe'), backend.isLocal('review.add'), backend.isLocal('empty.path')],
    ['rest', false, false, true, true]);
  eq(await backend.call('newsletter.subscribe', { email: 'a@b.co' }, () => 'local'), { id: 7, message: 'Welcome' });
  const call = s.calls[0];
  eq(call.url, 'https://api.test/newsletter');
  eq([call.options.method, call.options.body, call.options.credentials], ['POST', '{"email":"a@b.co"}', 'include']);
  eq(call.options.headers, { 'Content-Type': 'application/json', Accept: 'application/json', 'X-Shop-Key': 'abc' });
  ok(call.options.signal, 'a timeout signal is passed');
  await backend.call('contact.send', undefined);
  eq([s.calls[1].url, s.calls[1].options.body], ['https://api.test/contact', '{}']);
  await backend.call('full.address', { a: 1 });
  eq(s.calls[2].url, 'https://hooks.test/in', 'a full address is used as it is');
});

test('rest mode: an action without a path stays in the browser', async () => {
  const s = restShop(() => reply(200, {}));
  eq(await s.Shop.backend.call('review.add', { n: 1 }, (p) => 'local ' + p.n), 'local 1');
  eq(await s.Shop.backend.call('empty.path', {}, () => 'local too'), 'local too');
  eq(s.calls.length, 0);
});

test('rest mode: your own handler still wins', async () => {
  const s = restShop(() => reply(200, {}));
  s.Shop.backend.on('order.place', () => 'handler');
  eq(await s.Shop.backend.call('order.place', {}), 'handler');
  eq(s.calls.length, 0);
});

test('rest mode: the server\'s error message is shown', async () => {
  const s = restShop((url) => (/newsletter/.test(url) ? reply(422, { message: 'Email already on the list' }) : /orders/.test(url) ? reply(400, { error: 'Out of stock' }) : reply(500, '<html>Oops</html>')));
  const a = await rejects(s.Shop.backend.call('newsletter.subscribe', {}));
  eq([a.message, a.status, a.data], ['Email already on the list', 422, { message: 'Email already on the list' }]);
  eq((await rejects(s.Shop.backend.call('order.place', {}))).message, 'Out of stock');
  const c = await rejects(s.Shop.backend.call('contact.send', {}));
  has(c.message, '500'); eq(c.status, 500);
});

test('rest mode: no connection', async () => {
  const s = restShop(() => Promise.reject(new TypeError('Failed to fetch')));
  const err = await rejects(s.Shop.backend.call('newsletter.subscribe', {}));
  eq(err.network, true); has(err.message, 'could not reach');
});

test('rest mode: empty and non-JSON answers', async () => {
  const s = restShop((url) => (/newsletter/.test(url) ? reply(204, null) : reply(200, 'OK thanks')));
  eq(await s.Shop.backend.call('newsletter.subscribe', {}), {});
  eq(await s.Shop.backend.call('contact.send', {}), { ok: true, text: 'OK thanks' });
});

test('rest mode: a browser without fetch gets a clear message', async () => {
  const s = makeShop({ config: (c) => { c.backend.mode = 'rest'; c.backend.baseUrl = 'https://api.test'; } });
  has((await rejects(s.Shop.backend.call('order.place', {}))).message, 'browser');
});

test('rest mode end to end: newsletter, login and an order go to the server', async () => {
  const s = restShop((url) => {
    if (/newsletter/.test(url)) return reply(200, { message: 'Please confirm by email' });
    if (/auth\/login/.test(url)) return reply(200, { user: { id: 'u-9', name: 'Remote', email: 'r@x.co' }, token: 'jwt' });
    return reply(201, { id: 'WEB-500', number: 500 });
  });
  eq(await s.Shop.newsletter.subscribe('a@b.co'), { ok: true, message: 'Please confirm by email' });
  eq(s.Shop.newsletter.isSubscribed('a@b.co'), true);
  eq(s.Shop.store.get('users'), null, 'no sample accounts when a server handles logins');
  const login = await s.Shop.auth.login('r@x.co', 'whatever');
  eq([login.ok, login.user.id, s.Shop.auth.token(), s.Shop.auth.isAdmin()], [true, 'u-9', 'jwt', false]);
  eq(JSON.parse(s.calls[1].options.body), { email: 'r@x.co', password: 'whatever' });
  const order = await placed(s);
  eq([order.id, order.userId], ['WEB-500', 'u-9']);
  const sent = JSON.parse(s.calls[2].options.body);
  eq([sent.items[0].id, sent.totals.total, sent.contact.email], ['p005', 24.29, 'ann@example.com']);
});

test('rest mode: a server error at login is shown, a refused newsletter too', async () => {
  const s = restShop((url) => (/login/.test(url) ? reply(401, { message: 'Wrong password' }) : reply(503, { message: 'Try later' })));
  eq(await s.Shop.auth.login('a@b.co', 'x'), { ok: false, error: 'Wrong password', code: 'failed' }, 'the server gave no code of its own');
  eq(await s.Shop.newsletter.subscribe('a@b.co'), { ok: false, message: 'Try later' });
  const own = restShop(() => reply(429, { message: 'Too many tries', code: 'rate_limited' }));
  eq(await own.Shop.auth.login('a@b.co', 'x'), { ok: false, error: 'Too many tries', code: 'rate_limited' }, "the server's own code is passed on");
  const down = restShop(() => Promise.reject(new TypeError('Failed to fetch')));
  const offline = await down.Shop.auth.login('a@b.co', 'x');
  eq([offline.ok, offline.code], [false, 'network']);
  eq(s.Shop.newsletter.isSubscribed('a@b.co'), false);
});

/* -------------------------------------------------------------------- seo */
group('Shop.seo');

test('set: title pattern, description, canonical and share tags', () => {
  const s = makeShop({ path: '/shop/product.html', search: '?id=alpha-chair&utm_source=news&fbclid=1' });
  const head = s.env.document.head;
  const meta = (attr, key) => { const el = head.querySelector('meta[' + attr + '="' + key + '"]'); return el ? el.getAttribute('content') : null; };
  s.Shop.seo.set({ title: 'Alpha Chair', description: '  A   sturdy\n chair. ' });
  eq(s.env.document.title, 'Alpha Chair | Test Shop');
  eq(meta('name', 'description'), 'A sturdy chair.');
  eq(head.querySelector('link[rel="canonical"]').getAttribute('href'), 'https://shop.test/product.html?id=alpha-chair', 'tracking parameters are left out');
  eq([meta('property', 'og:title'), meta('property', 'og:site_name'), meta('property', 'og:type'), meta('name', 'twitter:card')],
    ['Alpha Chair | Test Shop', 'Test Shop', 'website', 'summary']);
  s.Shop.seo.set({ title: 'About Test Shop' });
  eq(s.env.document.title, 'About Test Shop', 'the shop name is not added twice');
  eq(meta('name', 'description'), 'A sturdy chair.', 'only what is passed changes');
  s.Shop.seo.set({ description: 'x'.repeat(400) });
  ok(meta('name', 'description').length <= 300, 'long descriptions are shortened');
});

test('set: pictures and structured data', () => {
  const s = makeShop({ path: '/index.html' });
  const head = s.env.document.head;
  const meta = (key) => { const el = head.querySelector('meta[property="' + key + '"]'); return el ? el.getAttribute('content') : null; };
  s.Shop.seo.set({ title: 'Home', image: 'assets/hero.jpg', jsonLd: { '@type': 'Product', name: 'A </script> B' } });
  eq(head.querySelector('link[rel="canonical"]').getAttribute('href'), 'https://shop.test/', 'index.html is the site root');
  eq(meta('og:image'), 'https://shop.test/assets/hero.jpg');
  eq(meta('og:type'), 'product');
  const ld = head.querySelector('script#shop-jsonld');
  lacks(ld.textContent, '</script>', 'the data can not close the script tag');
  eq(JSON.parse(ld.textContent).name, 'A </script> B');
  s.Shop.seo.set({ image: 'data:image/svg+xml,abc' });
  eq(meta('og:image'), null, 'drawn pictures are not used as share images');
  s.Shop.seo.set({ jsonLd: null });
  eq(head.querySelector('script#shop-jsonld'), null);
  s.Shop.seo.set({ canonical: 'shop.html?category=seating' });
  eq(head.querySelector('link[rel="canonical"]').getAttribute('href'), 'https://shop.test/shop.html?category=seating');
});

test('productJsonLd, breadcrumbJsonLd, absolute', () => {
  const { seo, catalog } = makeShop().Shop;
  const data = seo.productJsonLd(catalog.get('p001'));
  eq([data['@type'], data.name, data.sku, data.url, data.brand.name, data.category, data.color],
    ['Product', 'Alpha Chair', 'TS-001', 'https://shop.test/product.html?id=alpha-chair', 'Acme', 'Seating', 'Red, Blue']);   // the readable address (slug), same as the product cards and sitemap.xml
  eq(data.offers.price, '100.00'); eq(data.offers.priceCurrency, 'USD'); has(data.offers.availability, 'InStock');
  eq([data.aggregateRating.ratingValue, data.aggregateRating.reviewCount], [4, 2]);
  has(seo.productJsonLd('p003').offers.availability, 'OutOfStock');
  eq(seo.productJsonLd('p002').image, ['https://shop.test/assets/products/beta.jpg']);
  eq(seo.productJsonLd('p004').aggregateRating, undefined, 'no reviews: no rating block');
  eq(seo.productJsonLd('nope'), null);
  const crumbs = seo.breadcrumbJsonLd([{ label: 'Home', href: 'index.html' }, { label: 'Seating', href: '../shop.html?category=seating' }, { label: 'Alpha Chair' }]);
  eq(crumbs.itemListElement.map((x) => [x.position, x.name, x.item]),
    [[1, 'Home', 'https://shop.test/index.html'], [2, 'Seating', 'https://shop.test/shop.html?category=seating'], [3, 'Alpha Chair', undefined]]);
  eq([seo.absolute('https://other.example/x'), seo.absolute(''), seo.absolute('/a/b.html')], ['https://other.example/x', '', 'https://shop.test/a/b.html']);
});

test('pages that never call set() still get a title and share tags', () => {
  const s = makeShop({ title: 'Contact', path: '/contact.html' });
  s.Shop.start();
  eq(s.env.document.title, 'Contact | Test Shop');
  ok(s.env.document.head.querySelector('meta[property="og:title"]'), 'og:title exists');
});

/* -------------------------------------------------------------- analytics */
group('Shop.analytics');

test('track, events, on, clear', () => {
  const s = makeShop({ page: 'home' });
  const { analytics } = s.Shop;
  const seen = [];
  const stop = analytics.on((e) => seen.push(e.name));
  const event = analytics.track('signup', { plan: 'free', fn: () => 1 });
  eq([event.name, event.props, event.page], ['signup', { plan: 'free' }, 'home']);
  ok(!isNaN(new Date(event.at).getTime()));
  eq(analytics.track(''), null);
  stop();
  analytics.track('second');
  eq(seen, ['signup']);
  eq(analytics.events().map((e) => e.name), ['signup', 'second']);
  for (let i = 0; i < 250; i++) analytics.track('bulk', { i });
  eq(analytics.events().length, 200, 'only the last 200 are kept');
  eq(analytics.events()[199].props.i, 249);
  analytics.clear();
  eq(analytics.events(), []);
});

test('events are pushed to window.dataLayer when it exists', () => {
  const s = makeShop();
  s.win.dataLayer = [];
  s.Shop.analytics.track('add_to_cart', { id: 'p001' });
  eq(s.win.dataLayer, [{ event: 'add_to_cart', id: 'p001' }]);
});

test('cart, search, purchase and page view are tracked by themselves', async () => {
  const s = makeShop({ path: '/shop.html', search: '?q=lamp', title: 'Shop', page: 'shop' });
  const { analytics, cart } = s.Shop;
  s.Shop.start();
  const names = () => analytics.events().map((e) => e.name);
  eq(names(), ['page_view', 'search']);
  const view = analytics.events()[0].props;
  eq([view.page, view.path, view.referrer], ['shop', 'shop.html?q=lamp', '']);
  has(view.title, 'Shop');
  eq(analytics.events()[1].props, { q: 'lamp', results: 2, source: 'address' });
  const key = cart.add('p005', 2).line.key;
  const added = analytics.events()[2];
  eq([added.name, added.props.id, added.props.qty, added.props.name, added.props.price, added.props.cartCount], ['add_to_cart', 'p005', 2, 'Café Mug', 12.99, 2]);
  cart.applyCoupon('TEN');
  eq([analytics.events()[3].name, analytics.events()[3].props.action], ['cart_change', 'coupon']);
  cart.add('p001'); cart.remove('p001|Color=Red|Size=Small');
  eq(names().slice(-1), ['remove_from_cart']);
  s.Shop.search.addRecent('Chair'); s.Shop.search.addRecent('chair'); s.Shop.search.addRecent('lamp');
  eq(names().filter((n) => n === 'search').length, 2, 'each search word once per page view');
  analytics.clear();
  const order = await s.Shop.orders.place(orderInput({ paymentMethod: 'bank' }));
  const purchase = analytics.events().find((e) => e.name === 'purchase');
  eq([purchase.props.id, purchase.props.total, purchase.props.currency, purchase.props.coupon, purchase.props.items.length],
    [order.id, order.totals.total, 'USD', 'TEN', 1]);
  s.Shop.orders.setStatus(order.id, 'shipped');
  eq(analytics.events().filter((e) => e.name === 'purchase').length, 1, 'a status change is not a second purchase');
  ok(key, 'line key');
});

/* ------------------------------------------------------------------ theme */
group('Shop.theme');

test('apply writes the preset as CSS variables', () => {
  const s = makeShop();
  const { theme } = s.Shop;
  eq(theme.presets().map((p) => p.id), ['alpha', 'beta']);
  eq(theme.presets()[0].label, 'Alpha');
  eq(theme.preset(), 'alpha');
  const css = theme.apply();
  ['--radius: 6px;', '--font-display: Georgia, serif;', '--font-body: Arial, sans-serif;', '--c-primary: #112233;', '--c-primary-soft: #ddeeff;',
    '[data-theme="dark"] {', '--c-primary: #99aabb;'].forEach((part) => has(css, part));
  const style = s.env.document.getElementById('shop-theme');
  eq(style.textContent, css);
  ok(s.env.document.head.lastElementChild === style, 'the block is last in <head> so it wins');
  eq(s.env.document.documentElement.getAttribute('data-theme-preset'), 'alpha');
});

test('light, dark and auto', () => {
  const s = makeShop();
  const { theme } = s.Shop;
  const events = listen(s.Shop, 'theme:change');
  theme.init();
  const html = s.env.document.documentElement;
  eq([theme.mode(), theme.isDark(), html.getAttribute('data-theme')], ['auto', false, 'light']);
  eq(theme.setMode('dark'), 'dark');
  eq([theme.isDark(), html.getAttribute('data-theme'), s.win.localStorage.getItem('shop-theme-mode'), s.Shop.store.get('theme-mode')], [true, 'dark', 'dark', 'dark']);
  eq(events, [{ mode: 'dark', dark: true, preset: 'alpha' }]);
  eq(theme.toggle(), 'light');
  eq(html.getAttribute('data-theme'), 'light');
  eq(theme.setMode('purple'), 'light', 'an unknown mode is ignored');
  eq(events.length, 2);
});

test('auto follows the device; darkMode: false keeps the shop light', () => {
  const dark = makeShop({ dark: true });
  dark.Shop.theme.init();
  eq([dark.Shop.theme.mode(), dark.Shop.theme.isDark(), dark.env.document.documentElement.getAttribute('data-theme')], ['auto', true, 'dark']);
  const off = makeShop({ dark: true, storage: { 'theme-mode': 'dark' }, config: (c) => { c.features.darkMode = false; } });
  eq([off.Shop.theme.mode(), off.Shop.theme.isDark()], ['light', false]);
  const fixed = makeShop({ config: (c) => { c.theme.mode = 'dark'; } });
  eq(fixed.Shop.theme.isDark(), true, 'theme.mode in the config is the starting point');
  // darkMode: false + theme.mode 'dark' = a shop that is always dark (the only way to be dark with the switch off)
  const alwaysDark = makeShop({ storage: { 'theme-mode': 'light' }, config: (c) => { c.features.darkMode = false; c.theme.mode = 'dark'; } });
  eq([alwaysDark.Shop.theme.mode(), alwaysDark.Shop.theme.isDark()], ['dark', true], 'the visitor\'s saved choice does not count while the switch is off');
  const autoOff = makeShop({ dark: true, config: (c) => { c.features.darkMode = false; c.theme.mode = 'auto'; } });
  eq([autoOff.Shop.theme.mode(), autoOff.Shop.theme.isDark()], ['light', false], '"auto" counts as light while the switch is off');
});

test('setPreset saves the choice as a config override', () => {
  const s = makeShop();
  const { theme } = s.Shop;
  theme.init();
  eq(theme.setPreset('nope'), false);
  eq(theme.setPreset('beta'), true);
  eq(theme.preset(), 'beta');
  eq(s.Shop.store.get('config-overrides'), { theme: { preset: 'beta' } });
  eq(s.Shop.config.theme.preset, 'beta');
  has(s.env.document.getElementById('shop-theme').textContent, '--c-primary: #aa0000;');
  const next = makeShop({ storage: { 'config-overrides': { theme: { preset: 'beta' } } } });
  eq(next.Shop.theme.preset(), 'beta', 'still chosen on the next page');
});

test('setOverride changes single colours and works out the matching ones', () => {
  const s = makeShop();
  const { theme } = s.Shop;
  theme.init();
  theme.setOverride('colors.primary', '#0a66c2');
  let css = s.env.document.getElementById('shop-theme').textContent;
  const light = css.split('\n[data-theme="dark"] {')[0], dark = css.split('\n[data-theme="dark"] {')[1];
  has(light, '--c-primary: #0a66c2;'); has(light, '--c-primary-ink: #ffffff;');
  lacks(light, '--c-primary-hover: #001122;', 'the hover colour is worked out again');
  lacks(dark, '--c-primary: #99aabb;', 'dark mode gets a lighter version of the new colour');
  theme.setOverride({ radius: '4px', fontBody: 'Verdana, sans-serif', 'darkColors.bg': '#101010' });
  css = theme.apply();
  has(css, '--radius: 4px;'); has(css, '--font-body: Verdana, sans-serif;'); has(css, '--c-bg: #101010;');
  eq(s.Shop.store.get('config-overrides').theme.overrides, { colors: { primary: '#0a66c2' }, radius: '4px', fontBody: 'Verdana, sans-serif', darkColors: { bg: '#101010' } });
  theme.setOverride('radius', '');
  has(theme.apply(), '--radius: 6px;', 'an empty value removes the change');
  theme.clearOverrides();
  css = theme.apply();
  has(css, '--c-primary: #112233;'); has(css, '--font-body: Arial, sans-serif;');
});

test('saved values can not break out of the style block', () => {
  const s = makeShop();
  s.Shop.theme.init();
  s.Shop.theme.setOverride('radius', '4px; } body { display: none } <script>');
  const css = s.Shop.theme.apply();
  lacks(css, 'body {'); lacks(css, '<script>');
  eq((css.match(/\{/g) || []).length, 3, 'still exactly three blocks');
});

/* ---------------------------------------------------- icons, art, HTML helpers */
group('Icons, drawings and HTML pieces');

test('icons', () => {
  const { Shop } = makeShop();
  if (typeof Shop.icon !== 'function') skip('icons.js did not load');
  const svg = Shop.icon('cart');
  match(svg, /^<svg[^>]*class="icon/); has(svg, 'aria-hidden="true"');
  has(Shop.icon('cart', 32), '32');
  match(Shop.icon('no-such-icon'), /^<svg/, 'an unknown name still gives a drawing');
  ok(Shop.icons.names().length >= 60, 'at least 60 icons');
  eq([Shop.icons.has('heart'), Shop.icons.has('no-such-icon')], [true, false]);
  ['cart', 'heart', 'user', 'search', 'menu', 'close', 'star', 'check', 'trash', 'truck', 'lock', 'credit-card', 'sun', 'moon'].forEach((n) => ok(Shop.icons.has(n), 'icon ' + n));
});

test('drawn product pictures', () => {
  const { Shop } = makeShop({ root: '../' });
  if (!Shop.art) skip('art.js did not load');
  const p = Shop.catalog.get('p001');
  const svg = Shop.art.product(p);
  match(svg, /^<svg/); has(svg, '0 0 400 400');
  ok(Shop.art.product(p, { view: 3 }) !== svg, 'view 3 is a different picture');
  match(Shop.art.uri(p), /^data:image\/svg\+xml/);
  eq(Shop.art.images(p).length, 4, 'four drawings when there are no photos');
  eq(Array.from(Shop.art.images(Shop.catalog.get('p002'))), ['../assets/products/beta.jpg'], 'real photos are used, with the folder prefix');
  ok(Shop.art.shapes().length >= 20 && Shop.art.shapes().indexOf('chair') >= 0);
  match(Shop.art.product({ name: 'Odd', shape: 'spaceship' }), /^<svg/, 'an unknown shape still draws something');
  match(Shop.art.avatar('Ann Lee'), /^data:image\/svg\+xml/);
  match(Shop.art.category(Shop.catalog.category('seating')), /^data:image/);
  match(Shop.art.banner('hero'), /^data:image/);
  match(Shop.art.post(Shop.data.posts[0]), /^data:image/);
});

test('every shape used by the test data can be drawn', () => {
  const { Shop } = makeShop();
  if (!Shop.art) skip('art.js did not load');
  const shapes = Array.from(Shop.art.shapes());
  Shop.catalog.all().forEach((p) => ok(shapes.indexOf(p.shape) >= 0, p.shape));
});

test('forms: card helpers', () => {
  const { Shop } = makeShop();
  if (!Shop.forms) skip('forms.js did not load in the fake browser');
  eq([Shop.forms.luhn('4242 4242 4242 4242'), Shop.forms.luhn('4242 4242 4242 4241')], [true, false]);
  eq([Shop.forms.cardBrand('4242424242424242'), Shop.forms.cardBrand('378282246310005')], ['visa', 'amex']);
  eq(Shop.forms.parseExpiry('08/29'), { month: 8, year: 2029 });
  eq(Shop.forms.parseExpiry('nonsense'), null);
});

test('components: prices, badges and cards escape product text', () => {
  const s = makeShop({ data: (d) => { d.products[0].name = 'Chair <img src=x onerror=alert(1)>'; } });
  const c = s.Shop.components;
  if (!c) skip('components.js did not load in the fake browser');
  const p = s.Shop.catalog.get('p001');
  const price = c.price(p);
  has(price, '$100.00'); has(price, '$150.00');
  const card = c.productCard(p);
  lacks(card, '<img src=x', 'the product name is escaped');
  has(card, 'Chair &lt;img');
  has(card, 'product.html?id=alpha-chair');
  has(card, 'Choose options', 'a product with sizes links to its page');
  has(c.productCard(s.Shop.catalog.get('p005')), 'data-add-to-cart="p005"');
  has(c.productCard(s.Shop.catalog.get('p003')), 'Sold out');
  eq(c.productUrl(p), 'product.html?id=alpha-chair');
  has(c.badges(p), '-33%');
  has(c.productGrid([], { empty: 'Nothing here' }), 'Nothing here');
  has(c.breadcrumbs([{ label: 'Home', href: 'index.html' }, { label: 'A & B' }]), 'A &amp; B');
  const pages = c.pagination({ page: 2, pages: 5, hrefFor: (n) => 'shop.html?page=' + n });
  has(pages, 'shop.html?page=3'); has(pages, 'data-page-link');
  has(c.orderStatus('shipped'), 'Shipped');
  has(c.rating(4.5, 12), '12');
});

test('components: cart line and order summary', () => {
  const s = makeShop();
  const c = s.Shop.components;
  if (!c) skip('components.js did not load in the fake browser');
  s.Shop.cart.add('p001', 2, { Size: 'Large' });
  s.Shop.cart.applyCoupon('TEN');
  const line = c.cartLine(s.Shop.cart.items()[0], { editable: true });
  has(line, 'Alpha Chair'); has(line, 'Large'); has(line, '$240.00'); has(line, 'data-cart-remove');
  const summary = c.summary(s.Shop.cart.totals(), { showCoupon: true });
  has(summary, '$240.00'); has(summary, 'TEN'); has(summary, '$237.60');
});

test('ui: stars and spinner are plain HTML', () => {
  const { Shop } = makeShop();
  if (!Shop.ui) skip('ui.js did not load in the fake browser');
  match(Shop.ui.stars(4.5), /</);
  match(Shop.ui.spinner(), /</);
});

/* --------------------------------------------------- your real config + data */
group('Your real config and data');

let realShop = null;
function real() { if (!realShop) realShop = makeShop({ real: true }); return realShop; }

test('config, data and every library load together', () => {
  const s = real();
  eq(Object.keys(s.env.loadErrors).map((k) => k + ': ' + s.env.loadErrors[k].message), []);
  eq(s.env.logs.error, []);
  ok(s.win.SHOP_CONFIG && s.win.SHOP_CONFIG.store && s.win.SHOP_CONFIG.store.name, 'store.name is set');
  ok(s.Shop.catalog.all().length > 0, 'there is at least one product');
  ok(s.Shop.catalog.categories().length > 0, 'there is at least one category');
});

test('every product has a usable price, slug and picture', () => {
  const { Shop } = real();
  Shop.catalog.all().forEach((p) => {
    const price = Shop.catalog.price(p);
    ok(price.price >= 0 && Shop.money.format(price.price).length > 0, p.id + ' price');
    ok(Shop.catalog.get(p.slug) === Shop.catalog.get(p.id), p.id + ' is found by its slug');
    if (Shop.art) ok(Shop.art.images(p).length >= 1, p.id + ' has a picture');
    Shop.catalog.badges(p).forEach((b) => ok(b.label, p.id + ' badge label'));
  });
});

test('search, filters and pages work on your catalogue', () => {
  const { Shop } = real();
  const total = Shop.catalog.all().length;
  eq(Shop.catalog.query({ perPage: 'all' }).total, total);
  let seen = 0;
  const pages = Shop.catalog.query().pages;
  for (let page = 1; page <= pages; page++) seen += Shop.catalog.query({ page }).items.length;
  eq(seen, total, 'walking through all pages shows every product once');
  eq(Shop.catalog.categories().reduce((n, c) => n + c.count, 0), total, 'every product is in a known category');
  ['featured', 'newest', 'price-asc', 'price-desc', 'rating', 'bestselling', 'name'].forEach((sort) => eq(Shop.catalog.query({ sort, perPage: 'all' }).total, total, sort));
  ['new', 'sale', 'bestsellers', 'featured'].forEach((filter) => ok(Shop.catalog.query({ filter }).total >= 0, filter));
  const first = Shop.catalog.all()[0];
  ok(ids(Shop.catalog.query({ q: first.name, perPage: 'all' }).items).indexOf(first.id) >= 0, 'a product is found by its own name');
});

test('export and import keep your products exactly as they are', () => {
  const { Shop } = real();
  const before = plain(Shop.catalog.all());
  const sandbox = { window: {} };
  vm.runInNewContext(Shop.catalog.exportJS(), sandbox);
  eq(sandbox.window.SHOP_DATA.products, before, 'exportJS round trip');
  const result = Shop.catalog.importCSV(Shop.catalog.exportCSV());
  eq([result.added, result.updated, result.errors], [0, before.length, []], 'CSV round trip');
  eq(Shop.catalog.all(), before);
  Shop.catalog.reset();
});

test('a product can be bought with every delivery and payment method', async () => {
  const s = real();
  const { Shop } = s;
  const product = Shop.catalog.all().find((p) => p.stock > 0);
  ok(product, 'at least one product is in stock');
  const country = (Shop.config.shipping.countries || ['Testland'])[0];
  for (const method of Shop.cart.shippingMethods()) {
    for (const pay of Shop.payments.methods()) {
      Shop.catalog.reset();
      eq(Shop.cart.add(product.id, 1).ok, true);
      if (pay.id === 'card') mountCard(s);
      const order = await Shop.orders.place(orderInput({ shippingMethod: method.id, paymentMethod: pay.id,
        shippingAddress: Object.assign({}, ADDRESS, { country }) }));
      ok(order.id && order.totals.total > 0, method.id + ' + ' + pay.id);
      const t = order.totals;
      const sum = t.subtotal - t.discount + t.shipping + (t.taxIncluded ? 0 : t.tax) + t.fee - t.giftCard;
      ok(Math.abs(sum - t.total) < 0.005, 'the total adds up for ' + method.id + ' + ' + pay.id);
    }
  }
  Shop.store.remove('orders'); Shop.catalog.reset();
});

test('every discount code in your config can be read by the cart', () => {
  const { Shop } = real();
  const product = Shop.catalog.all().slice().sort((a, b) => b.price - a.price).find((p) => p.stock > 0);
  Shop.cart.clear();
  Shop.cart.add(product.id, Math.min(product.stock, 5));
  (Shop.config.coupons || []).forEach((c) => {
    const r = Shop.cart.applyCoupon(c.code);
    ok(typeof r.ok === 'boolean' && r.message, c.code + ' gives a clear answer');
    const t = Shop.cart.totals();
    ok(t.total >= 0 && t.discount <= t.subtotal, c.code + ' gives sensible totals');
    Shop.cart.removeCoupon();
  });
  (Shop.config.giftCards || []).forEach((g) => ok(Shop.cart.applyGiftCard(g.code).ok, 'gift card ' + g.code));
  Shop.cart.clear();
});

test('every language in the config can be switched to', () => {
  const { Shop } = real();
  Shop.i18n.list().forEach((l) => {
    eq(Shop.i18n.setLang(l.code), true, l.code);
    ok(Shop.i18n.t('Add to cart').length > 0);
    ok(Shop.money.format(1234.5).length > 0, 'prices still format in ' + l.code);
  });
  Shop.i18n.setLang(Shop.config.languages.default);
});

test('every currency in the config formats a price', () => {
  const { Shop } = real();
  Shop.money.list().forEach((c) => {
    const text = Shop.money.format(1234.56, { code: c.code });
    ok(/\d/.test(text) && text.indexOf('NaN') < 0, c.code + ': ' + text);
  });
});

test('every colour theme builds', () => {
  const { Shop } = real();
  if (!Shop.theme) skip('theme.js did not load');
  Shop.theme.init();
  Shop.theme.presets().forEach((p) => {
    eq(Shop.theme.setPreset(p.id), true, p.id);
    const css = Shop.theme.apply();
    has(css, '--c-primary:'); has(css, '--c-bg:'); has(css, '[data-theme="dark"]');
  });
});

/* A shop that is only read from can be shared by many assertions. */
let sharedShop = null;
function makeShopOnce() { if (!sharedShop) sharedShop = makeShop().Shop; return sharedShop; }

/* ==========================================================================
   4b. The copy-and-paste examples in the guides (docs/*.md)
   The owner copies these into real files, so they have to work as printed.
   If one of these fails, a guide and a library no longer agree.
   ========================================================================== */
group('Examples in the guides');

/* The first code listing in a guide that contains "marker". */
function docExample(file, marker) {
  const full = path.join(ROOT, file);
  if (!fs.existsSync(full)) skip(file + ' is not written yet');
  const lines = fs.readFileSync(full, 'utf8').split(/\r?\n/);
  let block = null;
  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      if (block === null) { block = []; continue; }
      const text = block.join('\n');
      if (text.indexOf(marker) >= 0) return block.map((l) => l.replace(/^ {0,3}/, '')).join('\n');   // listings inside a list are indented
      block = null;
      continue;
    }
    if (block !== null) block.push(line);
  }
  skip('no code listing with "' + marker + '" in ' + file);
  return '';
}
const runIn = (s, code, name) => new vm.Script(code, { filename: name }).runInContext(s.context);
const valueIn = (s, code) => new vm.Script('(' + code.trim().replace(/,\s*$/, '') + ')').runInContext(s.context);

test('GOING-LIVE: my-backend.js sends a readable order, then saves the customer copy', async () => {
  const code = docExample('docs/GOING-LIVE.md', 'MY BACKEND');
  const calls = [];
  const s = makeShop({ fetch: (address, options) => { calls.push({ address, options }); return Promise.resolve({ ok: true }); } });
  runIn(s, code, 'my-backend.js');
  eq(s.Shop.backend.actions(), ['order.place'], 'only the order address is filled in, so only orders are sent');
  const order = await placed(s, [['p001', 2, { Size: 'Large' }], ['p005', 1]]);
  eq(calls.length, 1);
  eq(calls[0].address, 'https://something.example/your-order-address');
  eq([calls[0].options.method, calls[0].options.mode], ['POST', 'no-cors']);
  const row = JSON.parse(calls[0].options.body);
  eq([row.order, row.email, row.total, row.currency, row.payment], [order.id, 'ann@example.com', order.totals.total, order.baseCurrency, order.payment.label]);
  has(row.items, '2 x '); has(row.items, 'Size: Large'); has(row.address, '1 High Street'); has(row.text, order.id);
  eq([s.Shop.orders.all().length, order.syncError, s.Shop.cart.isEmpty()], [1, undefined, true]);
  lacks(calls[0].options.body.toLowerCase(), 'password');
});

test('GOING-LIVE: my-backend.js - when sending fails the customer keeps the order, marked "not sent"', async () => {
  const code = docExample('docs/GOING-LIVE.md', 'MY BACKEND');
  const s = makeShop({ fetch: () => Promise.reject(new Error('Failed to fetch')) });
  runIn(s, code, 'my-backend.js');
  const order = await placed(s);
  eq([s.Shop.orders.all().length, order.syncError, s.Shop.cart.isEmpty()], [1, 'Failed to fetch', true]);
});

test('GOING-LIVE: my-backend.js can also send contact messages and newsletter sign-ups', async () => {
  const code = docExample('docs/GOING-LIVE.md', 'MY BACKEND')
    .replace("var MESSAGE_ADDRESS = '';", "var MESSAGE_ADDRESS = 'https://something.example/messages';")
    .replace("var NEWSLETTER_ADDRESS = '';", "var NEWSLETTER_ADDRESS = 'https://something.example/news';");
  const calls = [];
  const s = makeShop({ fetch: (address, options) => { calls.push({ address, body: JSON.parse(options.body) }); return Promise.resolve({ ok: true }); } });
  runIn(s, code, 'my-backend.js');
  eq(s.Shop.backend.actions().slice().sort(), ['contact.send', 'newsletter.subscribe', 'order.place']);
  const result = await s.Shop.newsletter.subscribe('New@Example.com');
  eq(result.ok, true);
  eq(calls, [{ address: 'https://something.example/news', body: { email: 'new@example.com' } }]);
  eq(s.Shop.newsletter.isSubscribed('new@example.com'), true, 'and it is still saved in the browser');
  let kept = null;
  await s.Shop.backend.call('contact.send', { ref: 'M-1', message: 'Hello' }, (m) => { kept = m; return { ok: true }; });
  eq([calls[1].address, calls[1].body.ref, kept.ref], ['https://something.example/messages', 'M-1', 'M-1']);
});

test('GOING-LIVE: my-payments.js sends the customer to the payment page and never sees a card', async () => {
  const code = docExample('docs/GOING-LIVE.md', 'MY PAYMENTS');
  const calls = [];
  const fetch = (address, options) => { calls.push({ address, body: JSON.parse(options.body) });
    return Promise.resolve({ ok: true, json: () => Promise.resolve({ reference: 'PAY-77', url: 'https://pay.example/session/77' }) }); };
  const s = makeShop({ fetch, page: 'checkout' });
  runIn(s, code, 'my-payments.js');

  const box = { innerHTML: '' };
  s.Shop.payments.mount('card', box);
  lacks(box.innerHTML, '<input', 'no card fields are drawn');
  eq(s.Shop.payments.validate('card').ok, true);

  s.Shop.cart.add('p005', 2);
  const order = await s.Shop.orders.place(orderInput({ paymentMethod: 'card' }));
  eq([order.status, order.payment.reference, order.payment.last4], ['pending', 'PAY-77', null], 'saved as "not paid yet"');
  eq(calls.length, 1);
  eq(calls[0].address, 'https://api.yourshop.com/pay/start');
  eq(calls[0].body.orderId, order.id);
  eq(calls[0].body.items, [{ id: 'p005', qty: 2, options: {} }]);
  eq(Object.keys(calls[0].body).filter((k) => /total|price|amount|card|number|cvc/i.test(k)), [], 'no price and no card data is sent');
  eq(JSON.parse(s.win.sessionStorage.getItem('pay-redirect')), { id: order.id, url: 'https://pay.example/session/77' });
});

test('GOING-LIVE: my-payments.js - on the confirmation page the customer is sent on, once', () => {
  const code = docExample('docs/GOING-LIVE.md', 'MY PAYMENTS');
  const s = makeShop({ page: 'order-confirmation', path: '/order-confirmation.html', search: '?id=TS-10001' });
  s.win.sessionStorage.setItem('pay-redirect', JSON.stringify({ id: 'TS-10001', url: 'https://pay.example/session/77' }));
  runIn(s, code, 'my-payments.js');
  s.Shop.start();
  eq(s.env.location.href, 'https://pay.example/session/77');
  eq(s.win.sessionStorage.getItem('pay-redirect'), null, 'a refresh after coming back does not send them away again');

  const other = makeShop({ page: 'order-confirmation', path: '/order-confirmation.html', search: '?id=TS-10002' });
  other.win.sessionStorage.setItem('pay-redirect', JSON.stringify({ id: 'TS-10001', url: 'https://pay.example/session/77' }));
  runIn(other, code, 'my-payments.js');
  other.Shop.start();
  lacks(other.env.location.href, 'pay.example', 'another order number: stay on the page');
});

test('GOING-LIVE: my-payments.js - if the payment cannot be started, nothing is saved and the cart is kept', async () => {
  const code = docExample('docs/GOING-LIVE.md', 'MY PAYMENTS');
  const s = makeShop({ fetch: () => Promise.resolve({ ok: false, status: 500 }), page: 'checkout' });
  runIn(s, code, 'my-payments.js');
  s.Shop.cart.add('p005', 1);
  const error = await rejects(s.Shop.orders.place(orderInput({ paymentMethod: 'card' })));
  has(error.message, 'could not be started');
  eq([s.Shop.orders.all().length, s.Shop.cart.count(), s.win.sessionStorage.getItem('pay-redirect')], [0, 1, null]);
});

test('PAGES: the example library (points.js) loads and works', () => {
  const code = docExample('docs/PAGES.md', 'POINTS  -');
  const s = makeShop();
  runIn(s, code, 'points.js');
  eq([s.Shop.points.forAmount(49.9), s.Shop.points.forAmount(-5), s.Shop.points.forAmount('x')], [49, 0, 0]);
  eq(s.Shop.points.label(120), 'You earn 120 points');
  s.Shop.setConfig ? s.Shop.setConfig({ points: { perUnit: 2 } }) : (s.Shop.config.points = { perUnit: 2 });
  eq(s.Shop.points.forAmount(10), 20, 'reads its setting when asked, not when loaded');
});

test('PAGES: the example page script runs', () => {
  const code = docExample('docs/PAGES.md', 'SIZE GUIDE PAGE');
  const s = makeShop({ page: 'size-guide', title: 'Size guide' });
  const picks = s.env.makeElement('div');
  picks.setAttribute('id', 'picks');
  s.env.document.body.appendChild(picks);
  runIn(s, code, 'size-guide.js');
  s.Shop.start();
  eq(s.env.logs.error, [], 'console errors');
  has(picks.innerHTML, 'product-card');
  has(s.env.document.title, 'Size guide');
});

test('CUSTOMIZE: the example product is accepted by your real shop', () => {
  const product = docExample('docs/CUSTOMIZE.md', "id: 'p041'");
  const s = makeShop({ real: true });
  const row = valueIn(s, product);
  eq(s.Shop.catalog.get(row.id), null, 'the example id is still free');
  const saved = s.Shop.catalog.upsert(row);
  ok(saved && saved.id === 'p041', 'saved');
  const got = s.Shop.catalog.get('linen-table-runner');
  eq([got.name, got.price, got.stock, s.Shop.catalog.price(got).onSale, s.Shop.catalog.inStock(got)], ['Linen table runner', 34, 20, false, true]);
  ok(s.Shop.catalog.category(got.category), 'its category "' + got.category + '" exists in data/categories.js');
  has(s.Shop.components.productCard(got), 'Linen table runner');
});

test('CUSTOMIZE: the example spreadsheet (CSV) adds one product', () => {
  const csv = docExample('docs/CUSTOMIZE.md', 'id,name,brand,category,price');
  const s = makeShop({ real: true });
  const before = s.Shop.catalog.all().length;
  const result = s.Shop.catalog.importCSV(csv);
  eq([result.added, result.updated, result.errors], [1, 0, []]);
  eq(s.Shop.catalog.all().length, before + 1);
  const got = s.Shop.catalog.all().find((p) => p.name === 'Linen table runner');
  eq([got.price, got.stock, got.category, got.sku, got.tags, got.colors], [34, 20, 'dining', 'NK-0041', ['gift'], [{ name: 'Natural', hex: '#d8ccb4' }]]);
});

test('CUSTOMIZE: the header row of the example spreadsheet is what "Export CSV" writes', () => {
  const csv = docExample('docs/CUSTOMIZE.md', 'id,name,brand,category,price');
  const s = makeShop();
  eq(csv.split(/\r?\n/)[0], s.Shop.catalog.exportCSV().split(/\r?\n/)[0].replace(/^\uFEFF/, ''));
});

test('CUSTOMIZE: the example article has every part the journal needs', () => {
  const post = docExample('docs/CUSTOMIZE.md', "slug: 'choosing-a-rug'");
  const s = makeShop({ real: true });
  const row = valueIn(s, post);
  ['slug', 'title', 'excerpt', 'date', 'author'].forEach((k) => ok(typeof row[k] === 'string' && row[k], k));
  ok(/^\d{4}-\d{2}-\d{2}$/.test(row.date), 'date as YEAR-MONTH-DAY');
  ok(Array.isArray(row.body) && row.body.length >= 3, 'body is a list');
  row.body.forEach((part) => ok(typeof part === 'string' || part.h || part.list || part.quote || part.image, 'a known kind of body part: ' + JSON.stringify(part)));
  const real = s.win.SHOP_DATA.posts[0];
  eq(Object.keys(row).filter((k) => !(k in real)), [], 'no field the sample articles do not have');
});

test('CUSTOMIZE: every setting named in the features table exists in your config, and the other way round', () => {
  const full = path.join(ROOT, 'docs/CUSTOMIZE.md');
  if (!fs.existsSync(full)) skip('docs/CUSTOMIZE.md is not written yet');
  const text = fs.readFileSync(full, 'utf8');
  const start = text.indexOf('## Switch features on and off');
  const section = text.slice(start, text.indexOf('\n## ', start + 5));
  const documented = (section.match(/^\| `(\w+)` \|/gm) || []).map((l) => /(\w+)/.exec(l)[1]).sort();
  const s = makeShop({ real: true });
  eq(documented, Object.keys(s.Shop.config.features).sort());
});

test('GOING-LIVE: the list of server actions matches what the shop really sends', () => {
  const full = path.join(ROOT, 'docs/GOING-LIVE.md');
  if (!fs.existsSync(full)) skip('docs/GOING-LIVE.md is not written yet');
  const text = fs.readFileSync(full, 'utf8');
  const documented = Array.from(new Set((text.match(/^\| `([a-z]+\.[a-z]+)` \|/gm) || []).map((l) => /([a-z]+\.[a-z]+)/.exec(l)[1]))).sort();
  const used = new Set();
  const sources = fs.readdirSync(path.join(ROOT, 'js/lib')).map((f) => 'js/lib/' + f).concat(['js/pages/contact.js']);
  sources.forEach((f) => {
    const code = fs.existsSync(path.join(ROOT, f)) ? fs.readFileSync(path.join(ROOT, f), 'utf8') : '';
    (code.match(/(?:call|backendCall)\('([a-z]+\.[a-z]+)'/g) || []).forEach((m) => used.add(/'([^']+)'/.exec(m)[1]));
  });
  eq(documented, Array.from(used).sort());
});

test('GOING-LIVE: every server action in the guide has a path in your config (and the other way round)', () => {
  const full = path.join(ROOT, 'docs/GOING-LIVE.md');
  if (!fs.existsSync(full)) skip('docs/GOING-LIVE.md is not written yet');
  const text = fs.readFileSync(full, 'utf8');
  const documented = Array.from(new Set((text.match(/^\| `([a-z]+\.[a-z]+)` \|/gm) || []).map((l) => /([a-z]+\.[a-z]+)/.exec(l)[1]))).sort();
  const s = makeShop({ real: true });
  eq(Object.keys(s.Shop.configDefaults.backend.endpoints).sort(), documented);
  const listing = docExample('docs/GOING-LIVE.md', "mode: 'rest'");
  documented.forEach((action) => has(listing, "'" + action + "':", 'the example settings in the guide'));
});

/* ==========================================================================
   4c. Newer abilities of the libraries
   Deleting an account, error codes, gift-card-only and pickup orders, removing a
   review, gift card balance, prices of old orders, the cookie answer, backup rules.
   ========================================================================== */

const sameStorage = (s) => Object.fromEntries(s.win.localStorage._map);      // open a "second visit" on the same browser data
const orderRow = (id, daysAgo, status, total, item) => {
  const d = new Date(); d.setDate(d.getDate() - daysAgo); d.setHours(12, 0, 0, 0);
  return { id, number: Number(id.split('-')[1]), createdAt: d.toISOString(), status,
    items: [{ id: item[0], name: item[1], qty: item[2], unitPrice: total / item[2], lineTotal: total, options: {} }],
    totals: { subtotal: total, discount: 0, shipping: 0, tax: 0, fee: 0, giftCard: 0, total }, contact: { email: 'x@example.com', name: 'X' },
    history: [], userId: null };
};

/* ---------------------------------------------------------------- storage */
group('Shop.store - reset and backup');

test('clearAll also removes the raw shop-theme-mode key, and nothing of other apps', () => {
  const s = makeShop({ rawStorage: { 'shop-theme-mode': 'dark', 'other-app': 'keep me' } });
  s.Shop.store.set('a', 1);
  s.Shop.store.clearAll();
  eq(s.win.localStorage.getItem('shop-theme-mode'), null);
  eq(s.win.localStorage.getItem('other-app'), 'keep me');
  eq(s.Shop.store.keys(), []);
});

test('importAll skips session and values that are not plain data', () => {
  const s = makeShop();
  const store = s.Shop.store;
  store.clearAll();
  const n = store.importAll({
    cart: [{ id: 'p001', qty: 1 }], lang: 'es', count: 3, flag: false, nothing: null, nested: { a: [1, { b: 'c' }] },
    session: { userId: 'u-evil', token: 'stolen' },
    fn: () => 1, when: new Date(), bad: NaN, inf: Infinity, missing: undefined, deep: { ok: 1, no: { f() {} } }, list: [1, undefined]
  });
  eq(n, 6);
  eq(store.keys(), ['cart', 'count', 'flag', 'lang', 'nested', 'nothing'], 'only the plain values came in');
  eq(store.get('session'), null, 'a backup never logs anybody in');
  eq(store.get('nested'), { a: [1, { b: 'c' }] });
  eq(store.importAll([1, 2]), 0);
  eq(store.importAll('text'), 0);
});

/* ------------------------------------------------------------------ money */
group('Shop.money - trim, old rates, rows that add up');

test('format: trim drops only all-zero decimals', () => {
  const { money } = makeShop().Shop;
  eq(money.format(150, { trim: true }), '$150');
  eq(money.format(149.5, { trim: true }), '$149.50');
  eq(money.format(1500, { trim: true, plain: true }), '1,500');
  eq(money.format(-20, { trim: true }), '-$20');
  eq(money.format(150), '$150.00', 'unchanged without trim');
  eq(money.format(1, { code: 'PKR', trim: true }), 'Rs 280');
  eq(money.format(3, { code: 'EUR', trim: true }), '1.50 €');
  eq(money.format(4, { code: 'EUR', trim: true }), '2 €');
});

test('format: rate replaces the currency rate (old orders)', () => {
  const { money } = makeShop().Shop;
  eq(money.format(10, { code: 'EUR' }), '5.00 €');
  eq(money.format(10, { code: 'EUR', rate: 0.8 }), '8.00 €');
  eq(money.format(10, { rate: 2 }), '$20.00', 'no code: the active currency with that rate');
  eq(money.format(10, { code: 'XXX', rate: 99 }), '$10.00', 'a currency that no longer exists: code and rate are ignored');
  eq(money.format(10, { code: 'EUR', rate: 0 }), '5.00 €', 'a bad rate is ignored');
  eq(money.format(10, { code: 'EUR', rate: 'abc' }), '5.00 €');
  eq(money.current().rate, 1, 'the active currency is not changed');
  eq(money.format(10, { code: 'EUR' }), '5.00 €', 'the list is not changed either');
});

test('formatParts: rows add up to the shown total in a currency without decimals', () => {
  const { money } = makeShop().Shop;
  // each row alone rounds to 281 (843 together) but the total is 842
  eq(money.format(1.0018, { code: 'PKR' }), 'Rs 281');
  eq(money.format(3.0054, { code: 'PKR' }), 'Rs 842');
  const p = money.formatParts([1.0018, 1.0018, 1.0018], 3.0054, { code: 'PKR' });
  eq(p.total, 'Rs 842');
  eq(p.values.reduce((a, b) => a + b, 0), 842);
  eq(p.rows, ['Rs 281', 'Rs 281', 'Rs 280']);
  eq([p.exact, p.totalValue], [true, 842]);
  // total left out: the rows are added up
  eq(money.formatParts([1.0018, 1.0018, 1.0018], undefined, { code: 'PKR' }).total, 'Rs 842');
});

test('formatParts: normal currencies, negative rows, rows that do not add up', () => {
  const { money } = makeShop().Shop;
  const p = money.formatParts([120, -12, 0, 10.8, 3], 121.8);
  eq(p.rows, ['$120.00', '-$12.00', '$0.00', '$10.80', '$3.00']);
  eq([p.total, p.exact], ['$121.80', true]);
  const cart = money.formatParts([12.99, 10, 1.3], 24.29, { code: 'PKR' });
  eq(cart.values.reduce((a, b) => a + b, 0), cart.totalValue);
  const eur = money.formatParts([0.01, 0.01, 0.01], 0.03, { code: 'EUR' });      // 0.005 each -> 0.015 in all
  eq(Math.round(eur.values.reduce((a, b) => a + b, 0) * 100), Math.round(eur.totalValue * 100));
  const off = money.formatParts([10, 5], 16);
  eq([off.exact, off.rows, off.total], [false, ['$10.00', '$5.00'], '$16.00'], 'rows that do not add up are left alone');
  const off2 = money.formatParts([10, 5], 15.01);
  eq([off2.exact, off2.rows], [false, ['$10.00', '$5.00']], 'one cent off is not "fixed" either');
  eq(money.formatParts([150, 50], 200, { trim: true }).rows, ['$150', '$50']);
  eq(money.formatParts([], 0).rows, []);
  eq(money.formatParts(null).total, '$0.00');
  for (let i = 0; i < 300; i++) {                                                // random carts always add up
    const cents = [0, 1, 2, 3, 4].map(() => Math.floor(Math.random() * 200000) - 20000);
    const sum = cents.reduce((a, b) => a + b, 0);
    const r = money.formatParts(cents.map((c) => c / 100), sum / 100, { code: i % 2 ? 'PKR' : 'EUR' });
    const unit = i % 2 ? 1 : 100;
    ok(r.exact, 'exact for ' + cents);
    eq(Math.round(r.values.reduce((a, b) => a + b, 0) * unit), Math.round(r.totalValue * unit), 'sum for ' + cents);
  }
});

/* ------------------------------------------------------------------- cart */
group('Shop.cart - gift card balance, why an add failed');

test('giftCardBalance: what is left, any capitals, unknown codes', () => {
  const s = makeShop({ storage: { 'giftcards-used': { 'GC-20': 15 } } });
  const { cart } = s.Shop;
  eq(cart.giftCardBalance('gc-20'), { valid: true, balance: 5, total: 20, code: 'GC-20' });
  eq(cart.giftCardBalance('  GC-1000 '), { valid: true, balance: 1000, total: 1000, code: 'GC-1000' });
  eq(cart.giftCardBalance('nope'), { valid: false, balance: 0, total: 0, code: 'NOPE' });
  eq(cart.giftCardBalance(''), { valid: false, balance: 0, total: 0, code: '' });
  eq(cart.giftCard(), null, 'asking does not apply the card');
  const used = makeShop({ storage: { 'giftcards-used': { 'GC-20': 50 } } });
  eq(used.Shop.cart.giftCardBalance('GC-20').balance, 0, 'never below zero');
});

test('add: a failure says why (reason)', () => {
  const { cart } = makeShop().Shop;
  eq(cart.add('nope').reason, 'gone');
  eq(cart.add('p003').reason, 'soldout');
  const first = cart.add('p002', 2);
  eq([first.ok, first.added, first.limited, first.reason], [true, 2, false, undefined]);
  const again = cart.add('p002', 1);
  eq([again.ok, again.reason], [false, 'limit']);
});

test('setQty: a failure says why (reason)', () => {
  const s = makeShop();
  const { cart, catalog } = s.Shop;
  const large = cart.add('p001', 4, { Size: 'Large' }).line.key;
  const small = cart.add('p001', 6, { Size: 'Small' }).line.key;
  eq(cart.add('p001', 1, { Size: 'Small' }).reason, 'limit', 'the two lines together hold all 10');
  catalog.adjustStock('p001', -6);                                      // 4 left: the Large line alone takes them all
  const limit = cart.setQty(small, 3);
  eq([limit.ok, limit.reason], [false, 'limit']);
  catalog.adjustStock('p001', -4);                                      // sold out meanwhile
  const out = cart.setQty(large, 2);
  eq([out.ok, out.reason], [false, 'soldout']);
  const fine = makeShop().Shop.cart;
  const key = fine.add('p005', 1).line.key;
  const okay = fine.setQty(key, 3);
  eq([okay.ok, okay.reason, okay.line.qty], [true, undefined, 3], 'no reason on success');
});

/* ---------------------------------------------------------------- reviews */
group('Shop.reviews - removing your own review');

test('remove: only the visitor\'s own review', async () => {
  const s = makeShop();
  const { reviews } = s.Shop;
  const seen = listen(s.Shop, 'reviews:change');
  const made = await reviews.add('p001', { rating: 4, title: 'Nice', body: 'A very nice chair indeed.', name: 'Me' });
  eq(made.ok, true);
  eq(reviews.canReview('p001'), false);
  eq(reviews.remove('r1'), false, 'sample reviews can not be removed');
  eq(reviews.remove('nope'), false);
  eq(reviews.remove(), false);
  eq(reviews.list('p001').length, 3);
  eq(reviews.remove(made.review.id), true);
  eq(reviews.list('p001').map((r) => r.id), ['r2', 'r1']);
  eq(reviews.canReview('p001'), true, 'the product can be reviewed again');
  eq(seen.map((e) => [e.action, e.productId]), [['add', 'p001'], ['remove', 'p001']]);
  eq(seen[1].review.id, made.review.id);
  eq(reviews.remove(made.review.id), false, 'only once');
});

/* ------------------------------------------------------------------- auth */
group('Shop.auth - error codes, the admin email, sample accounts, deleting an account');

test('minPassword, adminEmail, sampleAccounts', () => {
  const { auth } = makeShop().Shop;
  eq([auth.minPassword, auth.adminEmail], [8, 'admin@example.com']);
  eq(auth.sampleAccounts, [
    { name: 'Demo Customer', email: 'demo@example.com', password: 'demo1234', role: 'customer' },
    { name: 'Store Admin', email: 'admin@example.com', password: 'admin1234', role: 'admin' }]);
  let threw = false;
  try { auth.minPassword = 2; } catch (e) { threw = true; }
  eq(auth.minPassword, 8, 'read only' + (threw ? '' : ''));
});

test('store.adminEmail in the config decides who the admin is', async () => {
  const s = makeShop({ config: (c) => { c.store.adminEmail = ' Boss@Shop.Test '; } });
  const { auth } = s.Shop;
  eq(auth.adminEmail, 'boss@shop.test');
  eq(s.Shop.store.get('users').map((u) => u.email), ['demo@example.com', 'boss@shop.test']);
  eq(auth.sampleAccounts.map((a) => [a.email, a.role]), [['demo@example.com', 'customer'], ['boss@shop.test', 'admin']]);
  eq((await auth.login('boss@shop.test', 'admin1234')).ok, true);
  eq(auth.isAdmin(), true);
  await auth.logout();
  eq((await auth.login('admin@example.com', 'admin1234')).ok, false, 'the default admin does not exist then');
  const bad = makeShop({ config: (c) => { c.store.adminEmail = 'not an email'; } });
  eq(bad.Shop.auth.adminEmail, 'admin@example.com', 'a broken setting falls back');
});

test('demoNotice false: no sample accounts; the owner registers with the admin email', async () => {
  const s = makeShop({ config: (c) => { c.store.demoNotice = false; c.store.adminEmail = 'owner@shop.test'; } });
  const { auth } = s.Shop;
  eq(s.Shop.store.get('users'), null);
  eq(auth.sampleAccounts, []);
  eq((await auth.login('demo@example.com', 'demo1234')).ok, false);
  eq(s.Shop.store.get('users'), null, 'a failed login does not make them either');
  const made = await auth.register({ name: 'Owner', email: 'owner@shop.test', password: 'a-real-password' });
  eq([made.ok, auth.isAdmin()], [true, true]);
  eq(s.Shop.store.get('users').map((u) => u.email), ['owner@shop.test']);
  await auth.logout();
  await auth.register({ name: 'Other', email: 'other@shop.test', password: 'a-real-password' });
  eq(auth.isAdmin(), false);
});

test('sample accounts are not made again after they were deleted, only after storage was cleared', async () => {
  const s = makeShop();
  const { auth } = s.Shop;
  await auth.login('demo@example.com', 'demo1234');
  eq((await auth.deleteAccount()).ok, true);
  await auth.login('admin@example.com', 'admin1234');
  eq((await auth.deleteAccount('admin1234')).ok, true);
  eq(s.Shop.store.get('users'), []);
  const second = makeShop({ rawStorage: sameStorage(s) });
  eq(second.Shop.store.get('users'), [], 'still deleted on the next visit');
  eq((await second.Shop.auth.login('demo@example.com', 'demo1234')).ok, false);
  second.Shop.store.clearAll();
  const third = makeShop({ rawStorage: sameStorage(second) });
  eq(third.Shop.store.get('users').length, 2, 'made again after everything was cleared');
});

test('deleteAccount: password check, addresses and session go, orders stay', async () => {
  const s = makeShop();
  const { auth, orders, cart } = s.Shop;
  eq(await auth.deleteAccount(), { ok: false, error: 'Please log in first.', code: 'not_logged_in' });
  await auth.login('demo@example.com', 'demo1234');
  const me = auth.user();
  auth.saveAddress({ label: 'Home', line1: '1 Road', city: 'Town', country: 'Testland' });
  cart.add('p005');
  const order = await orders.place(orderInput({ paymentMethod: 'bank', contact: { email: '', name: 'Demo' } }));
  eq(order.userId, me.id);
  const events = listen(s.Shop, 'auth:change');
  const wrong = await auth.deleteAccount('not-my-password');
  eq([wrong.ok, wrong.code, auth.isLoggedIn()], [false, 'wrong_password', true]);
  eq((await auth.deleteAccount('')).code, 'password_required');
  eq(s.Shop.store.get('users').length, 2);
  eq(await auth.deleteAccount('demo1234'), { ok: true });
  eq([auth.user(), auth.isLoggedIn(), s.Shop.store.get('session')], [null, false, null]);
  eq(s.Shop.store.get('users').map((u) => u.email), ['admin@example.com']);
  eq(s.Shop.store.get('addresses')[me.id], undefined, 'the address book is gone');
  eq(events.map((e) => [e.action, e.user]), [['delete', null]]);
  const kept = orders.get(order.id);
  eq([kept.contact.email, kept.userId], ['demo@example.com', me.id], 'the order stays, with the email');
  eq((await auth.login('demo@example.com', 'demo1234')).ok, false);
  eq((await auth.register({ name: 'Again', email: 'demo@example.com', password: 'another-pass' })).ok, true, 'the email is free again');
});

test('deleteAccount goes through Shop.backend ("auth.delete")', async () => {
  const s = makeShop();
  const { auth, backend } = s.Shop;
  backend.on('auth.login', () => ({ user: { id: 'srv-1', name: 'Server Sam', email: 'sam@example.com' }, token: 'tok-1' }));
  await auth.login('sam@example.com', 'whatever');
  auth.saveAddress({ label: 'Home', line1: '1 Road' });
  const none = await auth.deleteAccount();
  eq([none.ok, none.code, auth.isLoggedIn()], [false, 'not_available', true], 'a server account without a server action');
  let got = null;
  backend.on('auth.delete', (payload) => { got = payload; return { ok: false, error: 'Wrong password', code: 'wrong_password' }; });
  eq(await auth.deleteAccount('pw'), { ok: false, error: 'Wrong password', code: 'wrong_password' });
  eq(got, { id: 'srv-1', email: 'sam@example.com', password: 'pw', token: 'tok-1' });
  backend.on('auth.delete', () => { throw new Error('Server is down'); });
  eq(await auth.deleteAccount(), { ok: false, error: 'Server is down', code: 'failed' });
  eq(auth.isLoggedIn(), true);
  backend.on('auth.delete', () => ({}));
  eq(await auth.deleteAccount(), { ok: true });
  eq([auth.user(), auth.token(), s.Shop.store.get('addresses')['srv-1']], [null, null, undefined]);
});

test('every failed result has a code', async () => {
  const s = makeShop();
  const { auth } = s.Shop;
  const code = async (p) => { const r = await p; ok(r.ok === false && typeof r.error === 'string' && r.error, 'has an error text'); return r.code; };
  eq(await code(auth.register({ name: '', email: 'a@b.co', password: 'longenough' })), 'name_required');
  eq(await code(auth.register({ name: 'A', email: 'nope', password: 'longenough' })), 'invalid_email');
  eq(await code(auth.register({ name: 'A', email: 'a@b.co', password: 'short' })), 'weak_password');
  eq(await code(auth.register({ name: 'A', email: 'DEMO@example.com', password: 'longenough' })), 'email_taken');
  eq(await code(auth.login('bad', 'x')), 'invalid_email');
  eq(await code(auth.login('demo@example.com', '')), 'password_required');
  eq(await code(auth.login('demo@example.com', 'wrong')), 'invalid_credentials');
  eq(await code(auth.login('nobody@example.com', 'demo1234')), 'invalid_credentials');
  eq(await code(auth.requestReset('bad')), 'invalid_email');
  eq(await code(auth.updateProfile({ name: 'X' })), 'not_logged_in');
  eq(await code(auth.changePassword('a', 'bbbbbbbbb')), 'not_logged_in');
  await auth.login('demo@example.com', 'demo1234');
  eq(await code(auth.updateProfile({ name: '' })), 'name_required');
  eq(await code(auth.updateProfile({ email: 'x' })), 'invalid_email');
  eq(await code(auth.updateProfile({ email: 'admin@example.com' })), 'email_taken');
  eq(await code(auth.changePassword('', 'newpassword')), 'password_required');
  eq(await code(auth.changePassword('demo1234', 'short')), 'weak_password');
  eq(await code(auth.changePassword('demo1234', 'demo1234')), 'same_password');
  eq(await code(auth.changePassword('wrong-one', 'newpassword')), 'wrong_password');
  const good = await auth.changePassword('demo1234', 'newpassword');
  eq([good.ok, good.code], [true, undefined], 'no code on success');
});

test('codes from a server: its own code, a network problem, anything else', async () => {
  const s = makeShop();
  const { auth, backend } = s.Shop;
  backend.on('auth.login', () => ({ ok: false, error: 'Locked', code: 'locked' }));
  eq(await auth.login('a@b.co', 'x'), { ok: false, error: 'Locked', code: 'locked' });
  backend.on('auth.login', () => ({ ok: false, message: 'No' }));
  eq(await auth.login('a@b.co', 'x'), { ok: false, error: 'No', code: 'failed' });
  backend.on('auth.login', () => { const e = new Error('Offline'); e.network = true; throw e; });
  eq(await auth.login('a@b.co', 'x'), { ok: false, error: 'Offline', code: 'network' });
  backend.on('auth.login', () => { const e = new Error('Too many tries'); e.status = 429; e.data = { code: 'rate_limited' }; throw e; });
  eq(await auth.login('a@b.co', 'x'), { ok: false, error: 'Too many tries', code: 'rate_limited' });
  backend.on('auth.login', () => ({}));
  eq((await auth.login('a@b.co', 'x')).code, 'invalid_credentials');
});

test('nextUrl accepts a #part, and still nothing from outside', () => {
  const s = makeShop({ path: '/login.html' });
  const next = (value) => { s.env.location.search = '?next=' + encodeURIComponent(value); return s.Shop.auth.nextUrl(); };
  eq(next('account.html#orders'), 'account.html#orders');
  eq(next('account.html?tab=1#orders'), 'account.html?tab=1#orders');
  eq(next('admin/orders.html#new-1'), 'admin/orders.html#new-1');
  eq(next('account.html#'), 'account.html#');
  eq(next('account.html?tab=orders'), 'account.html?tab=orders', 'as before');
  ['https://evil.example/login.html#orders', '//evil.example/a.html#x', 'javascript:alert(1)#a.html', 'javascript:alert(1)//a.html#x',
    '../secret.html#x', 'a/../b.html#x', 'a/./b.html', '/etc/passwd.html#x', 'data:text/html,x.html#x', 'account.html#a b', 'account.html#<script>',
    'account.html#x/y', 'account.html#a#b', 'account.html#a?b', 'account.html?x=1 2', 'account.html?a=\\\\evil', '\\\\evil\\x.html#x',
    'account.html\n#x', 'account.html#x\n', ' account.html#x', 'account.htm#x', 'evil.example#a.html', 'account.html#' + 'a'.repeat(400)].forEach((bad) => {
    eq(next(bad), 'account.html', 'refuses ' + JSON.stringify(bad));
  });
  const inFolder = makeShop({ path: '/admin/login.html', search: '?next=account.html%23orders', root: '../' });
  eq(inFolder.Shop.auth.nextUrl(), '../account.html#orders');
});

test('requireLogin remembers a simple #part of the page', () => {
  const s = makeShop({ path: '/shop/account.html' });
  s.env.location.hash = '#orders';
  s.Shop.auth.requireLogin();
  eq(s.env.location.href, 'login.html?next=account.html%23orders');
  const odd = makeShop({ path: '/shop/account.html' });
  odd.env.location.hash = '#a/b c';
  odd.Shop.auth.requireLogin();
  eq(odd.env.location.href, 'login.html?next=account.html', 'an odd #part is dropped');
});

/* ----------------------------------------------------------------- orders */
group('Shop.orders - gift card orders, pickup, canCancel, reorder lines, stats periods');

test('canCancel: an order or its id', async () => {
  const s = makeShop();
  const { orders } = s.Shop;
  const order = await placed(s);
  eq([orders.canCancel(order), orders.canCancel(order.id), orders.canCancel(order.id.toLowerCase())], [true, true, true]);
  orders.setStatus(order.id, 'processing');
  eq(orders.canCancel(order.id), true);
  orders.setStatus(order.id, 'shipped');
  eq([orders.canCancel(order.id), orders.canCancel(orders.get(order.id))], [false, false]);
  eq([orders.canCancel('TS-999'), orders.canCancel(null), orders.canCancel(), orders.canCancel({})], [false, false, false, false]);
  const other = await placed(s);
  await orders.cancel(other.id);
  eq(orders.canCancel(other.id), false);
});

test('reorder: lines, reduced, and "limit" is not "missing"', async () => {
  const s = makeShop();
  const { orders, cart } = s.Shop;
  const order = await placed(s, [['p001', 2, { Size: 'Large' }], ['p008', 4], ['p006', 3]]);     // p008 is now sold out, p006 has 4 left
  const full = orders.reorder(order.id);
  eq(full, {
    added: 2, missing: 1, addedItems: ['Alpha Chair', 'Tall Bookshelf'], missingItems: ['End-grain Board'], reduced: false,
    lines: [
      { id: 'p001', name: 'Alpha Chair', requested: 2, added: 2 },
      { id: 'p008', name: 'End-grain Board', requested: 4, added: 0, reason: 'soldout' },
      { id: 'p006', name: 'Tall Bookshelf', requested: 3, added: 3 }]
  });
  // again: the shelf has 4, the cart holds 3 -> only 1 more fits
  const second = orders.reorder(order.id);
  eq(second.lines[2], { id: 'p006', name: 'Tall Bookshelf', requested: 3, added: 1, reason: 'stock' });
  eq([second.added, second.missing, second.reduced], [2, 1, true]);
  // again: the cart now holds all 4 shelves -> "limit", not missing
  const third = orders.reorder(order.id);
  eq(third.lines[2], { id: 'p006', name: 'Tall Bookshelf', requested: 3, added: 0, reason: 'limit' });
  eq([third.added, third.missing, third.missingItems, third.reduced], [1, 1, ['End-grain Board'], true]);
  eq(cart.items().find((l) => l.id === 'p006').qty, 4);
  // a product that was deleted
  s.Shop.catalog.remove('p001');
  const fourth = orders.reorder(order.id);
  eq(fourth.lines[0], { id: 'p001', name: 'Alpha Chair', requested: 2, added: 0, reason: 'gone' });
  eq([fourth.added, fourth.missing], [0, 2]);
  eq(orders.reorder('TS-999'), { added: 0, missing: 0, addedItems: [], missingItems: [], lines: [], reduced: false });
});

test('place: a gift card that covers everything needs no payment method and is saved as "giftcard"', async () => {
  const s = makeShop();
  s.Shop.cart.add('p005');
  s.Shop.cart.applyGiftCard('GC-1000');
  const order = await s.Shop.orders.place(orderInput({ paymentMethod: undefined }));
  eq([order.status, order.totals.total, order.totals.giftCard, order.totals.fee], ['paid', 0, 24.29, 0]);
  eq(order.payment, { method: 'giftcard', label: 'Gift card', last4: null, reference: 'GIFT-10001' });
  eq(s.Shop.store.get('giftcards-used'), { 'GC-1000': 24.29 });
  has(s.Shop.orders.summaryText(order), 'Gift card, reference GIFT-10001');
});

test('place: gift card + cash on delivery: no COD fee when the card pays for all of it', async () => {
  const s = makeShop();
  s.Shop.cart.add('p005');
  s.Shop.cart.applyGiftCard('GC-1000');
  const order = await s.Shop.orders.place(orderInput({ paymentMethod: 'cod' }));
  eq([order.payment.method, order.totals.fee, order.totals.total, order.totals.giftCard, order.status], ['giftcard', 0, 0, 24.29, 'paid']);
  // express delivery is counted with the method that was asked for, not the one on the cart
  const t = makeShop();
  t.Shop.cart.add('p005');
  t.Shop.cart.applyGiftCard('GC-1000');
  const express = await t.Shop.orders.place(orderInput({ paymentMethod: '', shippingMethod: 'express' }));
  eq([express.payment.method, express.totals.shipping, express.totals.giftCard, express.totals.total], ['giftcard', 25, 39.29, 0]);
});

test('place: a gift card that does not cover everything still needs a payment method', async () => {
  const s = makeShop();
  s.Shop.cart.add('p001');                                             // 100 + 10 tax, free delivery = 110
  s.Shop.cart.applyGiftCard('GC-20');
  const err = await rejects(s.Shop.orders.place(orderInput({ paymentMethod: '' })));
  eq([err.code, err.field], ['invalid', 'paymentMethod']);
  eq(s.Shop.cart.count(), 1, 'the cart is untouched');
  const order = await s.Shop.orders.place(orderInput({ paymentMethod: 'cod' }));
  eq([order.payment.method, order.payment.label, order.totals.fee, order.totals.giftCard, order.totals.total], ['cod', 'Cash on delivery', 3, 20, 93]);
  // no gift card at all: as before
  const plain = makeShop();
  plain.Shop.cart.add('p005');
  eq((await rejects(plain.Shop.orders.place(orderInput({ paymentMethod: '' })))).field, 'paymentMethod');
});

test('place: a pickup order has no delivery address, even when one was typed', async () => {
  const s = makeShop();
  s.Shop.cart.add('p005');
  const order = await s.Shop.orders.place(orderInput({ shippingMethod: 'pickup', paymentMethod: 'bank', contact: { email: 'ann@example.com' } }));
  eq([order.shippingMethod.id, order.shippingAddress, order.billingAddress], ['pickup', null, null]);
  eq([order.contact.name, order.contact.phone], ['Ann Lee', '555 0101'], 'name and phone still come from what was typed');
  lacks(s.Shop.orders.summaryText(order), 'DELIVER TO');
  s.Shop.cart.add('p005');
  const billed = await s.Shop.orders.place(orderInput({ shippingMethod: 'pickup', paymentMethod: 'bank', billingAddress: { name: 'Co', line1: '9 Bill St', city: 'B', country: 'Testland' } }));
  eq([billed.shippingAddress, billed.billingAddress.line1], [null, '9 Bill St']);
  s.Shop.cart.add('p005');
  const normal = await s.Shop.orders.place(orderInput({ paymentMethod: 'bank' }));
  eq([normal.shippingAddress.line1, normal.billingAddress.line1], ['1 High Street', '1 High Street'], 'delivery orders as before');
});

test('place: your own code saves and THEN fails: the order goes through, marked "not sent"', async () => {
  const s = makeShop();
  s.Shop.backend.on('order.place', (order, saveInBrowser) => { saveInBrowser(order); return Promise.reject(new Error('The form service is offline')); });
  s.Shop.cart.add('p005', 2);
  s.Shop.cart.applyGiftCard('GC-20');
  mountCard(s);
  const events = listen(s.Shop, 'orders:change');
  const order = await s.Shop.orders.place(orderInput({ paymentMethod: 'card' }));
  eq([order.id, order.status, order.syncError], ['TS-10001', 'paid', 'The form service is offline']);
  eq(order.history[order.history.length - 1].note, 'The order could not be sent to the shop automatically.');
  eq(s.Shop.orders.all().length, 1);
  eq(s.Shop.orders.get(order.id).syncError, 'The form service is offline', 'saved with the mark');
  eq([s.Shop.cart.isEmpty(), stockOf(s, 'p005')], [true, 98], 'cart emptied, stock lowered once');
  eq(s.Shop.store.get('giftcards-used'), { 'GC-20': 20 });
  eq(events.map((e) => e.action), ['place']);
  s.Shop.backend.off('order.place');
  s.Shop.cart.add('p005');
  const next = await s.Shop.orders.place(orderInput({ paymentMethod: 'bank' }));
  eq([next.id, next.syncError], ['TS-10002', undefined], 'the next order is not blocked');
});

test('place: your own code throws right after saving (not a promise)', async () => {
  const s = makeShop();
  s.Shop.backend.on('order.place', (order, saveInBrowser) => { saveInBrowser(order); throw new Error('boom'); });
  const order = await placed(s);
  eq([order.syncError, s.Shop.orders.all().length, s.Shop.cart.isEmpty(), stockOf(s, 'p005')], ['boom', 1, true, 99]);
});

test('stats: every number is about the same period', () => {
  const rows = [
    orderRow('TS-10004', 0, 'paid', 100, ['p001', 'Alpha Chair', 1]),
    orderRow('TS-10003', 5, 'cancelled', 70, ['p006', 'Tall Bookshelf', 1]),
    orderRow('TS-10002', 10, 'delivered', 50, ['p005', 'Café Mug', 4]),
    orderRow('TS-10001', 40, 'paid', 200, ['p002', 'Beta Sofa', 1])
  ];
  const { orders } = makeShop({ storage: { orders: rows } }).Shop;
  const month = orders.stats();
  eq([month.revenue, month.count, month.countAll, month.average], [150, 2, 3, 75]);
  eq([month.byStatus.paid, month.byStatus.delivered, month.byStatus.cancelled, month.byStatus.pending], [1, 1, 1, 0]);
  eq(month.topProducts, [{ id: 'p001', name: 'Alpha Chair', qty: 1, revenue: 100 }, { id: 'p005', name: 'Café Mug', qty: 4, revenue: 50 }]);
  eq(month.period, { days: 30, from: day(-29), to: day(0), all: false });
  eq([month.byDay.length, month.byDay[0].date, month.byDay[29].date], [30, day(-29), day(0)]);
  eq(month.byDay.reduce((n, d) => n + d.total, 0), month.revenue, 'the days add up to the revenue');
  eq(month.byDay.reduce((n, d) => n + d.count, 0), month.count, 'and to the count');
  eq(orders.stats(30), month, 'stats() = stats(30)');

  const week = orders.stats(7);
  eq([week.revenue, week.count, week.countAll, week.average, week.byStatus.cancelled, week.byStatus.delivered], [100, 1, 2, 100, 1, 0]);
  eq([week.topProducts.length, week.period.days, week.period.from], [1, 7, day(-6)]);

  const today = orders.stats(1);
  eq([today.revenue, today.countAll, today.byDay.length, today.period.from, today.period.to], [100, 1, 1, day(0), day(0)]);

  [orders.stats(0), orders.stats('all'), orders.stats('ALL'), orders.stats('0')].forEach((all) => {
    eq([all.revenue, all.count, all.countAll, all.average], [350, 3, 4, 116.67]);
    eq(all.period, { days: 41, from: day(-40), to: day(0), all: true });
    eq([all.byDay.length, all.byDay[0], all.byDay[40].total], [41, { date: day(-40), total: 200, count: 1 }, 100]);
    eq(all.topProducts.map((p) => p.id), ['p002', 'p001', 'p005']);
    eq(all.byStatus.cancelled, 1);
  });
  eq([orders.stats(-5).byDay.length, orders.stats('x').byDay.length, orders.stats(null).byDay.length], [1, 30, 30], 'odd input as before');
});

test('stats: no orders, and an order with a broken date', () => {
  const empty = makeShop().Shop.orders;
  const all = empty.stats('all');
  eq([all.revenue, all.count, all.countAll, all.average, all.byDay, all.topProducts], [0, 0, 0, 0, [{ date: day(0), total: 0, count: 0 }], []]);
  eq(all.period, { days: 1, from: day(0), to: day(0), all: true });
  eq(empty.stats().period, { days: 30, from: day(-29), to: day(0), all: false });
  const broken = orderRow('TS-10001', 0, 'paid', 30, ['p005', 'Café Mug', 1]);
  broken.createdAt = 'not a date';
  const { orders } = makeShop({ storage: { orders: [broken] } }).Shop;
  eq([orders.stats().countAll, orders.stats().revenue], [0, 0], 'no date: in no period');
  eq([orders.stats('all').countAll, orders.stats('all').revenue, orders.stats('all').byDay.length], [1, 30, 1], 'but in "all time"');
});

test('summaryText shows an old order at the rate it was placed with', async () => {
  const s = makeShop();
  s.Shop.money.set('EUR');
  s.Shop.cart.add('p005');
  const order = await s.Shop.orders.place(orderInput({ paymentMethod: 'bank' }));
  eq([order.currency, order.currencyRate], ['EUR', 0.5]);
  has(s.Shop.orders.summaryText(order), '6.50 €');
  s.Shop.config.currency.list[1].rate = 0.9;                            // the exchange rate changed later
  eq(s.Shop.money.format(12.99, { code: 'EUR' }), '11.69 €');
  has(s.Shop.orders.summaryText(order), '6.50 €');
  eq(s.Shop.money.format(order.totals.subtotal, { code: order.currency, rate: order.currencyRate }), '6.50 €');
});

/* -------------------------------------------------------------- analytics */
group('Shop.analytics - the cookie answer decides');

test('declined: nothing is written down, pushed or sent to listeners, and old events go', () => {
  const s = makeShop({ storage: { 'cookie-consent': 'declined', analytics: [{ name: 'old', props: {}, at: '2026-01-01', page: '' }] }, page: 'home' });
  const { analytics } = s.Shop;
  s.win.dataLayer = [];
  const seen = [];
  analytics.on((e) => seen.push(e.name));
  eq([analytics.enabled(), analytics.consent()], [false, 'declined']);
  eq(s.Shop.store.get('analytics'), null, 'what was kept before is thrown away');
  eq(analytics.track('signup', { a: 1 }), null);
  s.Shop.start();
  s.Shop.cart.add('p005');
  eq([analytics.events(), seen, s.win.dataLayer, s.Shop.store.get('analytics')], [[], [], [], null]);
  const off = makeShop({ storage: { 'cookie-consent': 'declined' }, config: (c) => { c.features.cookieBanner = false; } });
  eq([off.Shop.analytics.enabled(), off.Shop.analytics.track('x')], [false, null], 'a "no" still counts when the notice is switched off later');
});

test('no answer yet: kept in memory only; saved when the visitor accepts', () => {
  const s = makeShop({ page: 'home' });
  const { analytics, store } = s.Shop;
  s.win.dataLayer = [];
  eq([analytics.enabled(), analytics.consent()], [true, 'unanswered']);
  const e = analytics.track('signup', { a: 1 });
  eq(e.name, 'signup');
  eq([analytics.events().map((x) => x.name), store.get('analytics'), s.win.dataLayer.length], [['signup'], null, 1]);
  lacks(JSON.stringify(Object.fromEntries(s.win.localStorage._map)), 'signup', 'nothing about it in the browser storage');
  // the visitor presses "Accept" (what layout.js does)
  store.set('cookie-consent', 'accepted');
  s.Shop.emit('cookie:consent', { choice: 'accepted' });
  eq([analytics.consent(), store.get('analytics').map((x) => x.name)], ['accepted', ['signup']]);
  analytics.track('second');
  eq([store.get('analytics').map((x) => x.name), analytics.events().map((x) => x.name)], [['signup', 'second'], ['signup', 'second']]);
});

test('no answer yet, then "Decline": memory is emptied', () => {
  const s = makeShop();
  const { analytics, store } = s.Shop;
  analytics.track('one');
  store.set('cookie-consent', 'declined');
  s.Shop.emit('cookie:consent', { choice: 'declined' });
  eq([analytics.events(), analytics.enabled(), analytics.track('two'), store.get('analytics')], [[], false, null, null]);
});

test('the answer from another tab counts too', () => {
  const s = makeShop();
  const { analytics, store } = s.Shop;
  analytics.track('one');
  s.win.localStorage.setItem('test:cookie-consent', '"accepted"');
  s.env.fire('storage', { key: 'test:cookie-consent', newValue: '"accepted"', storageArea: s.win.localStorage });
  eq(store.get('analytics').map((x) => x.name), ['one']);
});

test('accepted, or the notice switched off: saved at once', () => {
  const yes = makeShop({ storage: { 'cookie-consent': 'accepted' } });
  yes.Shop.analytics.track('one');
  eq([yes.Shop.analytics.consent(), yes.Shop.store.get('analytics').length], ['accepted', 1]);
  const off = makeShop({ config: (c) => { c.features.cookieBanner = false; } });
  off.Shop.analytics.track('one'); off.Shop.analytics.track('two');
  eq([off.Shop.analytics.consent(), off.Shop.analytics.enabled(), off.Shop.store.get('analytics').length], ['off', true, 2]);
  for (let i = 0; i < 250; i++) off.Shop.analytics.track('bulk', { i });
  eq([off.Shop.store.get('analytics').length, off.Shop.analytics.events().length], [200, 200]);
  off.Shop.analytics.clear();
  eq([off.Shop.analytics.events(), off.Shop.store.get('analytics')], [[], null]);
});

test('no answer yet: at most 200 events are kept in memory', () => {
  const { analytics } = makeShop().Shop;
  for (let i = 0; i < 250; i++) analytics.track('bulk', { i });
  eq([analytics.events().length, analytics.events()[199].props.i], [200, 249]);
});

/* ==========================================================================
   4d. The last round before release: privacy, switches, free orders,
       safe spreadsheet files, tab titles, new options of the HTML pieces
   ========================================================================== */
group('Shop.analytics - private values stay out of the visit log');

test('page_view: the values of email, token, next and password in the address are masked', () => {
  const s = makeShop({ page: 'track-order', path: '/track-order.html', title: 'Track',
    search: '?id=TS-10001&email=ann%40example.com&token=abc123&next=account.html%23orders&password=hunter2&sort=name' });
  s.Shop.start();
  const view = s.Shop.analytics.events()[0];
  eq(view.name, 'page_view');
  eq(view.props.path, 'track-order.html?id=TS-10001&email=...&token=...&next=...&password=...&sort=name');
  const saved = JSON.stringify(s.Shop.analytics.events());
  ['ann%40example.com', 'ann@example.com', 'abc123', 'hunter2', 'account.html'].forEach((secret) => lacks(saved, secret, 'not in the log: ' + secret));
  // first in the address, and in capitals
  const first = makeShop({ page: 'login', path: '/login.html', search: '?EMAIL=bo%40example.com&Next=cart.html' });
  first.Shop.start();
  eq(first.Shop.analytics.events()[0].props.path, 'login.html?EMAIL=...&Next=...');
  // other values are kept as they are
  const plainAddress = makeShop({ page: 'shop', path: '/shop.html', search: '?category=seating&page=2' });
  plainAddress.Shop.start();
  eq(plainAddress.Shop.analytics.events()[0].props.path, 'shop.html?category=seating&page=2');
});

group('Switches: one currency, one language');

test('features.multiCurrency false: a currency saved earlier is ignored', () => {
  const on = makeShop({ storage: { currency: 'EUR' } });
  eq(on.Shop.money.current().code, 'EUR', 'switched on: the saved choice counts');
  eq(on.Shop.money.format(10), '5.00 €');
  const off = makeShop({ storage: { currency: 'EUR' }, config: (c) => { c.features.multiCurrency = false; } });
  eq(off.Shop.money.current().code, 'USD', 'switched off: the default currency is used');
  eq(off.Shop.money.format(10), '$10.00');
  off.Shop.cart.add('p005');
  eq(off.Shop.cart.totals().subtotal, 12.99);
  const other = makeShop({ storage: { currency: 'EUR' }, config: (c) => { c.features.multiCurrency = false; c.currency.default = 'PKR'; } });
  eq(other.Shop.money.current().code, 'PKR', 'the default from the config, not always the first one');
});

test('features.multiLanguage false: a language saved earlier is ignored', () => {
  const on = makeShop({ storage: { lang: 'ur' } });
  eq([on.Shop.i18n.lang(), on.Shop.i18n.isRtl()], ['ur', true], 'switched on: the saved choice counts');
  const off = makeShop({ storage: { lang: 'ur' }, config: (c) => { c.features.multiLanguage = false; } });
  eq([off.Shop.i18n.lang(), off.Shop.i18n.isRtl()], ['en', false], 'switched off: the default language is used');
  off.Shop.start();
  const html = off.env.document.documentElement;
  eq([html.getAttribute('lang'), html.getAttribute('dir')], ['en', 'ltr']);
  const spanish = makeShop({ storage: { lang: 'ur' }, config: (c) => { c.features.multiLanguage = false; c.languages.default = 'es'; } });
  eq(spanish.Shop.i18n.lang(), 'es', 'the default from the config');
});

group('Shop.cart - couponUsable');

test('couponUsable: switched on and not expired', () => {
  const s = makeShop();
  const { cart } = s.Shop;
  const rows = {};
  s.Shop.config.coupons.forEach((c) => { rows[c.code] = c; });
  eq([cart.couponUsable(rows.TEN), cart.couponUsable(rows.FUTURE)], [true, true]);
  eq([cart.couponUsable(rows.OFF), cart.couponUsable(rows.OLD)], [false, false], 'switched off, or expired');
  eq(cart.couponUsable({ code: 'TODAY', type: 'percent', value: 5, expires: day(0) }), true, 'a code still works on the whole last day');
  eq(cart.couponUsable({ code: 'YESTERDAY', type: 'percent', value: 5, expires: day(-1) }), false);
  eq(cart.couponUsable({ code: 'TOMORROW', type: 'percent', value: 5, expires: day(1) }), true);
  eq(cart.couponUsable({ code: 'ON', active: true }), true);
  eq(cart.couponUsable({ code: 'NODATE', expires: '' }), true, 'no date: never runs out');
  eq([cart.couponUsable(null), cart.couponUsable(undefined), cart.couponUsable({}), cart.couponUsable({ code: '' })], [false, false, false, false]);
  // it says the same as the cart itself
  [['TEN', true], ['FUTURE', true], ['OFF', false], ['OLD', false]].forEach(([code, usable]) => {
    const t = makeShop();
    t.Shop.cart.add('p001');
    eq(t.Shop.cart.applyCoupon(code).ok, usable, code);
    eq(t.Shop.cart.couponUsable(rows[code]), usable, code);
  });
});

group('Shop.orders - an order with nothing to pay');

test('place: a free order needs no payment method and is saved as "none"', async () => {
  const s = makeShop();
  s.Shop.cart.add('p005');
  eq(s.Shop.cart.applyCoupon('BIG').ok, true);
  const order = await s.Shop.orders.place(orderInput({ paymentMethod: undefined, shippingMethod: 'pickup' }));
  eq([order.status, order.totals.total, order.totals.giftCard, order.totals.fee, order.totals.discount], ['paid', 0, 0, 0, 12.99]);
  eq(order.payment, { method: 'none', label: 'No payment needed', last4: null, reference: 'FREE-10001' });
  eq(order.shippingAddress, null, 'collected in the shop');
  eq(s.Shop.cart.count(), 0, 'the cart is emptied as usual');
  eq(stockOf(s, 'p005'), 99, 'and the stock goes down as usual');
  eq(s.Shop.orders.get(order.id).payment.reference, 'FREE-10001', 'saved with the order');
  has(s.Shop.orders.summaryText(order), 'No payment needed');
});

test('place: a free order ignores the payment method that was picked (no cash-on-delivery fee)', async () => {
  const s = makeShop();
  s.Shop.cart.add('p005');
  s.Shop.cart.applyCoupon('BIG');
  const order = await s.Shop.orders.place(orderInput({ paymentMethod: 'cod', shippingMethod: 'pickup' }));
  eq([order.payment.method, order.payment.reference, order.totals.fee, order.totals.total, order.status], ['none', 'FREE-10001', 0, 0, 'paid']);
});

test('place: a 100% code with delivery to pay is not free, and still needs a payment method', async () => {
  const s = makeShop();
  s.Shop.cart.add('p005');
  s.Shop.cart.applyCoupon('BIG');
  const err = await rejects(s.Shop.orders.place(orderInput({ paymentMethod: undefined, shippingMethod: 'standard' })));
  eq([err.code, err.field], ['invalid', 'paymentMethod']);
  eq(s.Shop.cart.count(), 1, 'the cart is untouched');
  const order = await s.Shop.orders.place(orderInput({ paymentMethod: 'bank', shippingMethod: 'standard' }));
  eq([order.payment.method, order.totals.shipping, order.totals.total], ['bank', 10, 10]);
  ok(order.payment.reference == null || !/^FREE-/.test(order.payment.reference), 'no FREE- reference on an order that costs something');
});

test('place: a gift card that covers everything keeps GIFT-, not FREE-', async () => {
  const s = makeShop();
  s.Shop.cart.add('p005');
  s.Shop.cart.applyGiftCard('GC-1000');
  const order = await s.Shop.orders.place(orderInput({ paymentMethod: undefined, shippingMethod: 'pickup' }));
  eq([order.payment.method, order.payment.reference], ['giftcard', 'GIFT-10001']);
});

group('Shop.catalog - spreadsheet-safe export');

test('exportCSV marks cells that start with = + - @ and importCSV takes the mark off again', () => {
  const s = makeShop();
  const { catalog } = s.Shop;
  const saved = catalog.upsert({ name: '=SUM(A1:A9)', brand: '+Plus & Co', category: 'kitchen', price: 5, stock: 3, sku: '-SKU-1',
    short: '@home with us', description: 'A plain description, =1+1 in the middle is fine', tags: ['gift'] });
  const csv = catalog.exportCSV();
  has(csv, "'=SUM(A1:A9)", 'the name is defused');
  has(csv, "'+Plus & Co"); has(csv, "'-SKU-1"); has(csv, "'@home with us");
  lacks(csv, "'A plain", 'text that starts with a letter gets no mark');
  lacks(csv, ',=SUM', 'no cell starts with =');
  ok(!/(^|,|\n)"?[=+@]/.test(csv.replace(/^\uFEFF/, '')), 'no cell starts with = + or @');
  // numbers are left alone, so a spreadsheet still reads them as numbers
  has(csv, ',5,', 'the price is still a plain number');
  // into a shop that has never seen the product
  const other = makeShop();
  const result = other.Shop.catalog.importCSV(csv);
  eq([result.added, result.updated, result.errors], [1, 8, []]);
  const got = other.Shop.catalog.get(saved.id);
  eq([got.name, got.brand, got.sku, got.short, got.description],
    ['=SUM(A1:A9)', '+Plus & Co', '-SKU-1', '@home with us', 'A plain description, =1+1 in the middle is fine']);
  // and back into the shop it came from: nothing changes
  const before = plain(catalog.all());
  eq(catalog.importCSV(csv), { added: 0, updated: 9, errors: [] });
  eq(catalog.all(), before);
});

test('exportCSV -> importCSV: a description that starts with = + - @ comes back unchanged',
  () => {
    const s = makeShop();
    const saved = s.Shop.catalog.upsert({ name: 'Marked', category: 'kitchen', price: 5, description: '-10% feeling, =1+1' });
    const csv = s.Shop.catalog.exportCSV();
    has(csv, "'-10% feeling, =1+1", 'the export defuses it');
    const other = makeShop();
    other.Shop.catalog.importCSV(csv);
    eq(other.Shop.catalog.get(saved.id).description, '-10% feeling, =1+1');
  });

group('Shop.seo - the shop name in the tab title');

test('titleTemplate: {store} is the shop name, so a new name renames every tab title', () => {
  const s = makeShop({ title: 'Contact', path: '/contact.html', config: (c) => { c.seo.titleTemplate = '%s | {store}'; } });
  s.Shop.start();
  eq(s.env.document.title, 'Contact | Test Shop');
  s.Shop.seo.set({ title: 'Oak chair' });
  eq(s.env.document.title, 'Oak chair | Test Shop');
  const renamed = makeShop({ title: 'Contact', path: '/contact.html', config: (c) => { c.seo.titleTemplate = '%s | {store}'; c.store.name = 'Rug & Co'; } });
  renamed.Shop.start();
  eq(renamed.env.document.title, 'Contact | Rug & Co');
  const other = makeShop({ config: (c) => { c.seo.titleTemplate = '{store}: %s ({store})'; } });
  other.Shop.seo.set({ title: 'Oak chair' });
  eq(other.env.document.title, 'Test Shop: Oak chair (Test Shop)', 'anywhere in the pattern, more than once');
  const fixed = makeShop({ config: (c) => { c.seo.titleTemplate = '%s - Fixed words'; c.store.name = 'Rug & Co'; } });
  fixed.Shop.seo.set({ title: 'Oak chair' });
  eq(fixed.env.document.title, 'Oak chair - Fixed words', 'a pattern without {store} works as before');
});

test('titleTemplate: a $ in the shop name or the page title is printed as it is', () => {
  const s = makeShop({ config: (c) => { c.seo.titleTemplate = '%s | {store}'; c.store.name = 'Cash $& Carry $1'; } });
  s.Shop.seo.set({ title: 'Lamp for $5 $& more' });
  eq(s.env.document.title, 'Lamp for $5 $& more | Cash $& Carry $1');
});

test('your real config: the tab title follows the shop name', () => {
  const real = makeShop({ real: true });
  const template = String((real.Shop.config.seo || {}).titleTemplate || '');
  if (template.indexOf('{store}') < 0) skip('seo.titleTemplate has no {store}: the shop name is typed into it by hand');
  const s = makeShop({ real: true, title: 'Contact', path: '/contact.html', config: (c) => { c.store.name = 'My New Shop'; } });
  s.Shop.start();
  has(s.env.document.title, 'My New Shop');
  lacks(s.env.document.title, '{store}');
});

group('HTML pieces - newer options');

test('components.summary: freeShipping false hides the bar; giftCardRemove adds a remove button', () => {
  const s = makeShop();
  const c = s.Shop.components;
  if (!c) skip('components.js did not load in the fake browser');
  s.Shop.cart.add('p005');
  s.Shop.cart.applyGiftCard('GC-20');
  const totals = s.Shop.cart.totals();
  const bar = c.freeShipping(totals);
  ok(bar.length > 0, 'there is a free-delivery bar for this cart');
  has(c.summary(totals), bar, 'shown by default');
  lacks(c.summary(totals, { freeShipping: false }), bar, 'hidden with freeShipping: false');
  lacks(c.summary(totals), 'data-giftcard-remove', 'no remove button by default');
  const withRemove = c.summary(totals, { giftCardRemove: true });
  has(withRemove, 'data-giftcard-remove'); has(withRemove, 'GC-20'); has(withRemove, 'Remove gift card');
  lacks(c.summary(Object.assign({}, totals, { giftCard: 0 }), { giftCardRemove: true }), 'data-giftcard-remove', 'no gift card row, no button');
});

test('components.cartLine: money shows a placed order in its own currency; saved sold-out lines say only "Sold out"', async () => {
  const s = makeShop();
  const c = s.Shop.components;
  if (!c) skip('components.js did not load in the fake browser');
  const order = await placed(s, [['p001', 2, { Size: 'Large' }]]);
  const line = order.items[0];
  const plainLine = c.cartLine(line, { editable: false });
  has(plainLine, '$240.00');
  const own = c.cartLine(line, { editable: false, money: (n) => 'EUR <' + n + '>' });
  has(own, 'EUR &lt;240&gt;', 'your own text is used, and escaped');
  lacks(own, '$240.00');
  // sold out
  s.Shop.cart.add('p008', 1);
  const gone = Object.assign({}, s.Shop.cart.items()[0], { available: false });
  has(c.cartLine(gone, { editable: true }), 'Sold out - remove it to continue');
  const savedLine = c.cartLine(gone, { editable: true, saved: true });
  has(savedLine, 'Sold out'); lacks(savedLine, 'remove it to continue');
  const readOnly = c.cartLine(gone, { editable: false });
  has(readOnly, 'Sold out'); lacks(readOnly, 'remove it to continue');
});

test('components.price: inline writes <span> tags only', () => {
  const s = makeShop();
  const c = s.Shop.components;
  if (!c) skip('components.js did not load in the fake browser');
  const p = s.Shop.catalog.get('p001');
  const block = c.price(p);
  match(block, /^<div class="price/); has(block, '<del');
  const inline = c.price(p, null, { inline: true });
  match(inline, /^<span class="price price--inline/);
  lacks(inline, '<div'); lacks(inline, '<del');
  has(inline, '$100.00'); has(inline, '$150.00'); has(inline, 'Was');
});

test('components.optionsText and optionLabel: "Color" is shown as "Colour", names are translated', () => {
  const s = makeShop();
  const c = s.Shop.components;
  if (!c) skip('components.js did not load in the fake browser');
  eq(c.optionsText({ Color: 'Oat', Size: 'Large' }), 'Colour: Oat \u00b7 Size: Large');
  eq(c.optionsText({ Color: 'Oat', Size: 'Large' }, ', '), 'Colour: Oat, Size: Large');
  eq(c.optionsText({ Color: 'Oat', Size: '', Finish: null }), 'Colour: Oat', 'empty choices are left out');
  eq([c.optionsText({}), c.optionsText(null), c.optionsText()], ['', '', '']);
  eq([c.optionLabel('Color'), c.optionLabel('Size')], ['Colour', 'Size']);
  eq(c.optionsText({ Note: '<b>x</b>' }), 'Note: <b>x</b>', 'plain text: escape it yourself before printing');
});

group('Shop.layout - the footer follows the settings');

/* Builds the shared page parts in the fake browser and gives back the footer's HTML. */
function footerOf(s) {
  if (!s.Shop.layout || !s.Shop.layout.render) skip('layout.js did not load in the fake browser');
  const doc = s.env.document;
  ['site-header', 'site-footer'].forEach((id) => {
    if (!doc.getElementById(id)) { const el = doc.createElement('div'); el.id = id; doc.body.appendChild(el); }
  });
  try { s.Shop.layout.render(); } catch (err) { skip('layout.render needs a real browser: ' + err.message); }
  const footer = doc.getElementById('site-footer');
  if (!footer || !footer.innerHTML) skip('the footer cannot be built in the fake browser');
  return String(footer.innerHTML);
}

test('footer.showAdminLink false hides the "Admin" link from visitors, not from a signed-in admin', async () => {
  const shown = footerOf(makeShop({ path: '/index.html', page: 'home' }));
  has(shown, 'site-footer__admin', 'shown when the line is missing (the default)');
  const on = footerOf(makeShop({ path: '/index.html', page: 'home', config: (c) => { c.footer.showAdminLink = true; } }));
  has(on, 'site-footer__admin');
  const hidden = makeShop({ path: '/index.html', page: 'home', config: (c) => { c.footer.showAdminLink = false; } });
  lacks(footerOf(hidden), 'site-footer__admin', 'hidden from a visitor');
  const login = await hidden.Shop.auth.login('admin@example.com', 'admin1234');
  eq([login.ok, hidden.Shop.auth.isAdmin()], [true, true]);
  has(footerOf(hidden), 'site-footer__admin', 'an admin who is signed in still sees it');
});

test('footer.credit prints "Created by" with an email link, and nothing without the setting', () => {
  const on = footerOf(makeShop({ path: '/index.html', page: 'home', config: (c) => { c.footer.credit = { name: 'Ada <b>', email: 'ada@example.com' }; } }));
  has(on, 'site-footer__credit');
  has(on, 'Created by Ada &lt;b&gt;', 'the name is escaped');
  has(on, 'href="mailto:ada@example.com"');
  const off = footerOf(makeShop({ path: '/index.html', page: 'home', config: (c) => { delete c.footer.credit; } }));
  lacks(off, 'site-footer__credit', 'no setting, no line');
  const bad = footerOf(makeShop({ path: '/index.html', page: 'home', config: (c) => { c.footer.credit = { name: 'Ada', email: 'javascript:alert(1)' }; } }));
  lacks(bad, 'javascript:', 'something that is not an email address is not printed');
  has(bad, 'Created by Ada');
});

test('footer: links from the settings that would run code are printed as #', () => {
  const s = makeShop({ path: '/index.html', page: 'home', config: (c) => {
    c.footer.columns = [{ title: 'Help', links: [
      { label: 'FAQ', href: 'faq.html' },
      { label: 'Bad one', href: 'javascript:alert(1)' },
      { label: 'Bad two', href: '  JavaScript:alert(2)' },
      { label: 'Bad three', href: 'data:text/html,<script>alert(3)</script>' },
      { label: 'Bad four', href: 'vbscript:msgbox(4)' }
    ] }];
  } });
  const html = footerOf(s);
  has(html, 'faq.html'); has(html, 'Bad one'); has(html, 'Bad four');
  [/javascript:/i, /vbscript:/i, /href="\s*data:/i, /alert\(/].forEach((bad) => ok(!bad.test(html), 'not in the footer: ' + bad));
});

test('footer "We accept": a payment method with enabled: false is not listed', () => {
  const html = footerOf(makeShop({ path: '/index.html', page: 'home' }));
  has(html, 'We accept'); has(html, 'PayPal'); has(html, 'Bank transfer');
  lacks(html, 'Hidden', 'the method that is switched off');
});

/* ==========================================================================
   5. Run
   ========================================================================== */
const COLOR = process.stdout.isTTY && !process.env.NO_COLOR;
const paint = (code, text) => (COLOR ? '\u001b[' + code + 'm' + text + '\u001b[0m' : text);

async function main() {
  const chosen = tests.filter((t) => !FILTER || (t.group + ' ' + t.name).toLowerCase().indexOf(FILTER) >= 0);
  if (LIST) {
    let g = '';
    chosen.forEach((t) => { if (t.group !== g) { g = t.group; console.log('\n' + g); } console.log('  ' + t.name + (t.known ? '   [known bug]' : '')); });
    console.log('\n' + chosen.length + ' tests');
    return 0;
  }

  console.log('Shop library tests  (' + ROOT + ')');
  const started = Date.now();
  const failed = [], known = [], fixed = [], skipped = [];
  let passed = 0, lastGroup = '';

  for (const t of chosen) {
    if (t.group !== lastGroup && !QUIET) { lastGroup = t.group; console.log('\n' + paint('1', t.group)); }
    let error = null;
    try { await t.fn(); } catch (err) { error = err || new Error('unknown error'); }

    if (error instanceof Skip) {
      skipped.push(t);
      if (!QUIET) console.log('  ' + paint('33', 'skip') + '  ' + t.name + '  (' + error.message + ')');
    } else if (!error && !t.known) {
      passed += 1;
      if (!QUIET) console.log('  ' + paint('32', 'ok') + '    ' + t.name);
    } else if (!error && t.known) {
      passed += 1; fixed.push(t);
      console.log('  ' + paint('32', 'ok') + '    ' + t.name + '   (was marked as a known bug: the mark can be removed)');
    } else if (t.known) {
      known.push({ t, error });
      console.log('  ' + paint('33', 'KNOWN BUG') + '  ' + t.name + '\n        ' + t.known + '\n        ' + error.message);
    } else {
      failed.push({ t, error });
      console.log('  ' + paint('31', 'FAIL') + '  ' + (QUIET ? t.group + ' > ' : '') + t.name + '\n        ' + String(error.message).split('\n').join('\n        '));
      if (ARGS.includes('--stack') && error.stack) console.log(error.stack);
    }
  }

  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  console.log('\n' + '-'.repeat(60));
  console.log('Tests:      ' + passed + ' passed, ' + failed.length + ' failed' +
    (known.length ? ', ' + known.length + ' known bug' + (known.length > 1 ? 's' : '') : '') +
    (skipped.length ? ', ' + skipped.length + ' skipped' : '') + '   (' + chosen.length + ' in total)');
  console.log('Assertions: ' + assertions);
  console.log('Time:       ' + seconds + ' s');
  if (failed.length) {
    console.log('\n' + paint('31', 'FAILED:'));
    failed.forEach((f) => console.log('  - ' + f.t.group + ' > ' + f.t.name));
    console.log('\nRESULT: FAIL');
    return 1;
  }
  console.log('\nRESULT: ' + paint('32', 'PASS') + (known.length ? '  (with ' + known.length + ' known bug' + (known.length > 1 ? 's' : '') + ' listed above)' : ''));
  return 0;
}

main().then((code) => process.exit(code), (err) => { console.error(err); process.exit(1); });

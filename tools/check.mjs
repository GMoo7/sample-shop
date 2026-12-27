#!/usr/bin/env node
/* ==========================================================================
   HEALTH CHECK  -  looks through the whole shop folder for common mistakes.

   Run it from the shop folder:      node tools/check.mjs
   Useful extras:
     node tools/check.mjs --quiet     only show warnings, failures and the summary
     node tools/check.mjs --json      print the result as JSON (for other programs)

   What the words mean:
     PASS  this part is fine
     WARN  worth a look, but the shop still works
     FAIL  something is broken (a missing file, a typing mistake in a file ...)
     NOTE  a reminder of something to do before the shop goes live

   The script only READS files. It never changes anything.
   It ends with exit code 0 when nothing failed, and 1 when something failed.

   What it checks:
     1. Every .js file can be read by the browser (no typing mistakes).
     2. Every page: doctype, title, phone setting, the boot script, links and pictures.
     3. The list of libraries in js/boot.js matches the files in js/lib/.
     4. The style sheets: imports, { } pairs, colours written outside tokens.css.
     5. The settings and the data: products, categories, codes, menus, languages.
     6. Page names written inside the scripts point to pages that exist.
     7. Leftovers: console.log, debugger, TODO.
     8. Nothing that stops the shop from working when opened by double-click.
     9. Files a shop on the internet should have.
   ========================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ARGS = process.argv.slice(2);
const QUIET = ARGS.includes('--quiet');
const JSON_OUT = ARGS.includes('--json');

/* ---------------------------------------------------------------- results */
const results = [];
let section = '';
function begin(title) { section = title; }
function add(level, message, detail) { results.push({ level, section, message, detail: detail || null }); }
const pass = (m) => add('pass', m);
const warn = (m, d) => add('warn', m, d);
const fail = (m, d) => add('fail', m, d);
const note = (m) => add('note', m);

/* ------------------------------------------------------------------ files */
const SKIP_DIRS = new Set(['node_modules', '.git', '.claude', '.vscode', '.idea']);
function walk(dir, out) {
  out = out || [];
  let entries = [];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return out; }
  entries.forEach((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) { if (!SKIP_DIRS.has(entry.name)) walk(full, out); }
    else out.push(full);
  });
  return out;
}
const rel = (file) => path.relative(ROOT, file).split(path.sep).join('/');
const abs = (relative) => path.join(ROOT, relative);
const exists = (file) => { try { return fs.existsSync(file); } catch (e) { return false; } };
const isFile = (file) => { try { return fs.statSync(file).isFile(); } catch (e) { return false; } };
const isDir = (file) => { try { return fs.statSync(file).isDirectory(); } catch (e) { return false; } };
const read = (file) => { try { return fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''); } catch (e) { return ''; } };
const lineOf = (text, index) => text.slice(0, index).split('\n').length;
const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
function shortList(items, max) {
  const list = Array.from(new Set(items));
  max = max || 5;
  return list.slice(0, max).join(', ') + (list.length > max ? ' and ' + (list.length - max) + ' more' : '');
}

const ALL = walk(ROOT);
const inFolder = (file, folder) => rel(file).startsWith(folder + '/');
const HTML = ALL.filter((f) => /\.html?$/i.test(f) && !inFolder(f, 'docs') && !inFolder(f, 'tools'));
const CSS = ALL.filter((f) => /\.css$/i.test(f));
const JS = ALL.filter((f) => /\.js$/i.test(f));
const MJS = ALL.filter((f) => /\.mjs$/i.test(f));
const isEmail = (file) => inFolder(file, 'emails');
/* Files that run in the customer's browser (not the tools in tools/). */
const SHOP_JS = JS.filter((f) => !inFolder(f, 'tools') && !inFolder(f, 'docs'));
/* Your own glue code may talk to your server, so it is allowed to use fetch(). */
const isOwnerFile = (file) => /^my-/.test(path.basename(file));

/* Replaces comments by spaces (line numbers stay the same). Good enough for the checks below. */
function blankCssComments(text) { return text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')); }
function blankHtmlComments(text) { return text.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' ')); }
function blankJsComments(text) {
  let out = '';
  let i = 0;
  let quote = null;
  while (i < text.length) {
    const ch = text[i], next = text[i + 1];
    if (quote) {
      out += ch;
      if (ch === '\\') { out += next === undefined ? '' : next; i += 2; continue; }
      if (ch === quote || (ch === '\n' && quote !== '`')) quote = null;
      i += 1;
    } else if (ch === '"' || ch === "'" || ch === '`') { quote = ch; out += ch; i += 1; }
    else if (ch === '/' && next === '*') {
      const end = text.indexOf('*/', i + 2);
      const stop = end < 0 ? text.length : end + 2;
      out += text.slice(i, stop).replace(/[^\n]/g, ' ');
      i = stop;
    } else if (ch === '/' && next === '/') {
      const end = text.indexOf('\n', i);
      const stop = end < 0 ? text.length : end;
      out += ' '.repeat(stop - i);
      i = stop;
    } else { out += ch; i += 1; }
  }
  return out;
}

/* ==========================================================================
   1. JavaScript syntax
   ========================================================================== */
function checkSyntax() {
  begin('1. JavaScript files');
  let bad = 0;
  JS.forEach((file) => {
    try { new vm.Script(read(file), { filename: file }); } catch (err) {
      bad += 1;
      const first = String(err.stack || '').split('\n')[0];
      const m = /:(\d+)$/.exec(first);
      fail(rel(file) + (m ? ' line ' + m[1] : '') + ': ' + err.message,
        'A typing mistake in this file stops it from loading. Look for a missing comma, quote or bracket near that line.');
    }
  });
  MJS.forEach((file) => {
    const r = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
    if (r.status !== 0) {
      bad += 1;
      const lines = String(r.stderr || '').split('\n').filter((l) => l.trim());
      fail(rel(file) + ': ' + (lines.find((l) => /Error/.test(l)) || lines[0] || 'syntax error'));
    }
  });
  if (!bad) pass(plural(JS.length + MJS.length, 'JavaScript file') + ', no typing mistakes');
}

/* ==========================================================================
   The file list of js/boot.js (asked from boot.js itself)
   ========================================================================== */
function bootList() {
  const file = abs('js/boot.js');
  const files = [];
  if (!isFile(file)) return null;
  try {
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
    vm.runInNewContext(read(file), sandbox);
  } catch (err) { /* fall back to reading the text below */ }
  if (files.length < 3) {
    const text = read(file);
    files.length = 0;
    (text.match(/['"](?:config|data)\/[\w.\-]+\.js['"]/g) || []).forEach((m) => files.push(m.slice(1, -1)));
    const libs = /LIBS\s*=\s*\[([\s\S]*?)\]/.exec(text);
    if (libs) (libs[1].match(/['"][\w\-]+['"]/g) || []).forEach((m) => files.push('js/lib/' + m.slice(1, -1) + '.js'));
  }
  return files;
}
const BOOT = bootList();

/* ==========================================================================
   2. Pages
   ========================================================================== */
const IGNORE_LINK = /^(#|mailto:|tel:|sms:|https?:|\/\/|data:|javascript:|blob:|about:)/i;
const missingLinks = new Map();       // target -> [where it is linked from]
const usedPageScripts = new Set();

function resolveLocal(fromFile, link) {
  let target = String(link).split('#')[0].split('?')[0];
  if (!target) return null;
  try { target = decodeURIComponent(target); } catch (e) { /* keep as written */ }
  const full = target.charAt(0) === '/' ? path.join(ROOT, target) : path.resolve(path.dirname(fromFile), target);
  return full;
}
function linkExists(full) {
  if (isFile(full)) return true;
  if (isDir(full)) return isFile(path.join(full, 'index.html'));
  return false;
}

function checkPages() {
  begin('2. Pages (HTML files)');
  if (!HTML.length) { fail('No .html pages found in ' + ROOT); return; }
  let problems = 0;
  const bad = (m, d) => { problems += 1; fail(m, d); };
  const bootFile = abs('js/boot.js');

  HTML.forEach((file) => {
    const name = rel(file);
    const email = isEmail(file);
    const html = blankHtmlComments(read(file));

    if (!/^\s*<!doctype html/i.test(html)) bad(name + ': the first line must be <!doctype html>');
    const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
    if (!title || !title[1].trim()) bad(name + ': there is no <title> (the name shown on the browser tab)');
    if (!/<meta[^>]+name\s*=\s*["']?viewport/i.test(html)) {
      (email ? warn : bad)(name + ': the line <meta name="viewport" ...> is missing, so the page will look tiny on phones');
    }

    /* scripts */
    const scripts = [];
    html.replace(/<script\b([^>]*)>/gi, (whole, attrs) => { scripts.push(attrs); return whole; });
    const attr = (attrs, key) => { const m = new RegExp('(?:^|\\s)' + key + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s>]+))', 'i').exec(attrs); return m ? (m[1] !== undefined ? m[1] : m[2] !== undefined ? m[2] : m[3]) : null; };
    const boots = scripts.filter((attrs) => { const src = attr(attrs, 'src'); return src && !IGNORE_LINK.test(src) && resolveLocal(file, src) === bootFile; });

    if (email) {
      // emails/index.html is the preview page for the templates, not an email itself
      if (scripts.length && path.basename(file) !== 'index.html') warn(name + ': email programs ignore <script>; remove it from this email template');
    } else if (boots.length !== 1) {
      bad(name + ': needs exactly one <script src="' + (inFolder(file, 'admin') ? '../' : '') + 'js/boot.js" data-page="..."> line, found ' + boots.length,
        'Without it the page has no header, no products and no cart.');
    } else {
      const page = attr(boots[0], 'data-page');
      if (page) {
        usedPageScripts.add('js/pages/' + page + '.js');
        if (!isFile(abs('js/pages/' + page + '.js'))) bad(name + ': data-page="' + page + '" but the file js/pages/' + page + '.js does not exist');
      }
      (attr(boots[0], 'data-extra') || '').split(',').map((s) => s.trim()).filter(Boolean).forEach((extra) => {
        if (!isFile(abs(extra))) bad(name + ': data-extra names "' + extra + '" but that file does not exist');
      });
    }
    scripts.forEach((attrs) => {
      if (!email && /type\s*=\s*["']?module/i.test(attrs)) bad(name + ': <script type="module"> does not work when the page is opened by double-click', 'Use a plain <script src="..."> instead.');
    });

    /* links, pictures, style sheets */
    const withoutInline = html.replace(/(<script\b[^>]*>)([\s\S]*?)(<\/script>)/gi, (whole, open, code, close) => open + code.replace(/[^\n]/g, ' ') + close);
    const re = /\s(href|src|poster|action|data-src)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
    let m;
    while ((m = re.exec(withoutInline))) {
      const value = (m[2] !== undefined ? m[2] : m[3]).trim();
      if (!value || IGNORE_LINK.test(value) || /\{\{|\$\{|^\{/.test(value)) continue;
      const full = resolveLocal(file, value);
      if (!full || linkExists(full)) continue;
      const target = rel(full);
      if (!missingLinks.has(target)) missingLinks.set(target, []);
      missingLinks.get(target).push(name);
    }
    if (!email) {
      const external = /<(?:script|link)\b[^>]*\s(?:src|href)\s*=\s*["'](https?:)?\/\/[^"']+["'][^>]*>/gi;
      let e;
      while ((e = external.exec(withoutInline))) {
        if (/<link\b/i.test(e[0]) && !/rel\s*=\s*["']?(stylesheet|preload|modulepreload)/i.test(e[0])) continue;
        warn(name + ' line ' + lineOf(withoutInline, e.index) + ': loads a file from another website, so this page needs the internet to work');
      }
    }
  });

  missingLinks.forEach((sources, target) => {
    problems += 1;
    fail('"' + target + '" does not exist, but is linked from ' + shortList(sources),
      'Create the file, or correct the link (check the spelling and CAPITAL letters: on a web host "Photo.JPG" and "photo.jpg" are two different files).');
  });

  ['index.html', 'shop.html', 'product.html', 'cart.html', 'checkout.html'].forEach((page) => {
    if (!isFile(abs(page))) bad('The page ' + page + ' is missing. The shop can not work without it.');
  });

  if (!problems) pass(plural(HTML.length, 'page') + ' checked: doctype, title, phone setting, boot script, links and pictures are fine');
  else pass(plural(HTML.length, 'page') + ' checked');

  const unused = ALL.filter((f) => inFolder(f, 'js/pages') && /\.js$/.test(f)).map(rel).filter((f) => !usedPageScripts.has(f));
  if (unused.length) warn('Page scripts that no page uses: ' + shortList(unused, 8), 'A page uses js/pages/NAME.js when its boot script says data-page="NAME".');
}

/* ==========================================================================
   3. Libraries
   ========================================================================== */
function checkLibs() {
  begin('3. Libraries (js/boot.js and js/lib/)');
  if (!BOOT) { fail('js/boot.js is missing. Every page needs it.'); return; }
  if (!BOOT.length) { fail('Could not read the list of files in js/boot.js'); return; }
  let bad = 0;
  BOOT.forEach((file) => { if (!isFile(abs(file))) { bad += 1; fail('js/boot.js loads "' + file + '" but that file does not exist'); } });
  const listed = new Set(BOOT);
  const libs = ALL.filter((f) => inFolder(f, 'js/lib') && /\.js$/.test(f)).map(rel);
  libs.filter((f) => !listed.has(f)).forEach((f) => {
    warn(f + ' is not in the LIBS list of js/boot.js, so no page loads it', 'Open js/boot.js and add \'' + path.basename(f, '.js') + '\' to the LIBS list (see docs/PAGES.md, "How to add a new library").');
  });
  const twice = BOOT.filter((f, i) => BOOT.indexOf(f) !== i);
  if (twice.length) warn('js/boot.js lists these files twice: ' + shortList(twice));
  if (!bad) pass('js/boot.js loads ' + plural(BOOT.length, 'file') + ' (' + plural(BOOT.filter((f) => f.startsWith('js/lib/')).length, 'library') .replace('librarys', 'libraries') + '), all present');
}

/* ==========================================================================
   4. Style sheets
   ========================================================================== */
function checkCss() {
  begin('4. Style sheets (CSS)');
  if (!CSS.length) { fail('No .css files found'); return; }
  let bad = 0;

  const main = abs('css/shop.css');
  if (!isFile(main)) { bad += 1; fail('css/shop.css is missing. Every page uses it.'); }
  CSS.forEach((file) => {
    const text = blankCssComments(read(file));
    const re = /@import\s+(?:url\(\s*)?["']?([^"')\s;]+)["']?\s*\)?/gi;
    let m;
    while ((m = re.exec(text))) {
      if (IGNORE_LINK.test(m[1])) { warn(rel(file) + ' line ' + lineOf(text, m.index) + ': imports a style sheet from another website (needs the internet)'); continue; }
      if (!isFile(path.resolve(path.dirname(file), m[1].split('?')[0]))) { bad += 1; fail(rel(file) + ' line ' + lineOf(text, m.index) + ': imports "' + m[1] + '" but that file does not exist'); }
    }
  });

  CSS.forEach((file) => {
    const text = blankCssComments(read(file)).replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g, (s) => s.replace(/[{}]/g, ' '));
    let depth = 0, firstBad = 0;
    for (let i = 0; i < text.length; i++) {
      if (text[i] === '{') depth += 1;
      else if (text[i] === '}') { depth -= 1; if (depth < 0 && !firstBad) { firstBad = lineOf(text, i); depth = 0; } }
    }
    if (firstBad) { bad += 1; fail(rel(file) + ' line ' + firstBad + ': there is a } without a matching {'); }
    else if (depth !== 0) { bad += 1; fail(rel(file) + ': ' + plural(depth, '{') + ' never closed with a }', 'Everything after the unclosed { is ignored by the browser.'); }
  });

  /* colours written directly instead of var(--c-...) */
  let colourFiles = 0;
  CSS.filter((f) => path.basename(f) !== 'tokens.css' && !isEmail(f)).forEach((file) => {
    const text = blankCssComments(read(file));
    const lines = [];
    const re = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/g;
    let m;
    while ((m = re.exec(text))) {
      const before = text.slice(0, m.index);
      const start = Math.max(before.lastIndexOf('{'), before.lastIndexOf('}'), before.lastIndexOf(';'));
      if (before.slice(start + 1).indexOf(':') < 0) continue;                       // not inside "property: value"
      const rest = text.slice(m.index);
      const stop = rest.search(/[{};]/);
      if (stop >= 0 && rest[stop] === '{') continue;                                // part of a selector such as a:hover #box {
      lines.push(lineOf(text, m.index));
    }
    if (lines.length) {
      colourFiles += 1;
      const unique = Array.from(new Set(lines));
      warn(rel(file) + ': ' + plural(lines.length, 'colour') + ' written as #code (line ' + unique.slice(0, 10).join(', ') + (unique.length > 10 ? ', ...' : '') + ')',
        'Use var(--c-primary), var(--c-ink) ... from css/tokens.css instead, so the colour themes and dark mode can change them.');
    }
  });

  if (!bad) pass(plural(CSS.length, 'style sheet') + ': imports exist and every { has its }');
  if (!colourFiles) pass('No colours written outside css/tokens.css (themes and dark mode reach everything)');
}

/* ==========================================================================
   5. Settings and data
   ========================================================================== */
const FALLBACK_SHAPES = ['chair', 'sofa', 'table', 'desk', 'bed', 'shelf', 'lamp', 'pendant', 'vase', 'plant', 'rug', 'cushion', 'candle', 'mirror',
  'clock', 'basket', 'mug', 'bowl', 'pan', 'board', 'stool', 'bench', 'frame', 'throw'];

function loadData() {
  const store = new Map();
  const noop = () => {};
  const el = () => ({ setAttribute: noop, getAttribute: () => null, classList: { add: noop, remove: noop, toggle: noop, contains: () => false }, appendChild: noop, style: {}, addEventListener: noop });
  const win = {
    console: { log: noop, warn: noop, error: noop, info: noop, debug: noop }, setTimeout, clearTimeout, setInterval: () => 0, clearInterval: noop,
    localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k), key: (i) => Array.from(store.keys())[i] || null, get length() { return store.size; } },
    location: { pathname: '/index.html', search: '', hash: '', href: 'http://localhost/index.html', origin: 'http://localhost', protocol: 'http:' },
    navigator: { language: 'en', userAgent: 'check' }, history: { pushState: noop, replaceState: noop },
    matchMedia: () => ({ matches: false, addEventListener: noop, addListener: noop }), addEventListener: noop, removeEventListener: noop,
    document: { documentElement: el(), head: el(), body: el(), readyState: 'complete', title: '', createElement: el, getElementById: () => null,
      querySelector: () => null, querySelectorAll: () => [], addEventListener: noop, removeEventListener: noop },
    URL, URLSearchParams
  };
  win.window = win; win.self = win; win.globalThis = win;
  const context = vm.createContext(win);
  const errors = [];
  const run = (file) => {
    if (!isFile(abs(file))) return false;
    try { new vm.Script(read(abs(file)), { filename: abs(file) }).runInContext(context); return true; }
    catch (err) { errors.push({ file, message: err.message }); return false; }
  };
  const list = BOOT && BOOT.length ? BOOT : ['config/store.config.js', 'config/themes.js', 'data/categories.js', 'data/products.js', 'data/content.js', 'data/i18n.js'];
  list.filter((f) => /^(config|data)\//.test(f)).forEach(run);
  const dataErrors = errors.slice();

  /* The known product shapes: asked from js/lib/art.js when that works here. */
  let shapes = null;
  win.SHOP_BOOT = { root: '', page: '', version: 'check' };
  for (const f of list.filter((x) => x.startsWith('js/lib/'))) {
    run(f);
    if (path.basename(f) === 'art.js') break;
  }
  try { if (win.Shop && win.Shop.art && typeof win.Shop.art.shapes === 'function') shapes = Array.from(win.Shop.art.shapes()); } catch (e) { shapes = null; }

  const copy = (value) => { try { return value === undefined ? undefined : JSON.parse(JSON.stringify(value)); } catch (e) { return undefined; } };
  return { config: copy(win.SHOP_CONFIG), themes: copy(win.SHOP_THEMES), data: copy(win.SHOP_DATA), i18n: copy(win.SHOP_I18N), errors: dataErrors,
    shapes: shapes && shapes.length ? shapes : FALLBACK_SHAPES };
}

function duplicates(values) {
  const seen = new Set(), twice = new Set();
  values.forEach((v) => { if (v === undefined || v === null || v === '') return; const k = String(v).toLowerCase(); if (seen.has(k)) twice.add(String(v)); seen.add(k); });
  return Array.from(twice);
}
const isNum = (v) => typeof v === 'number' && isFinite(v);
const isHex = (v) => /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(String(v || ''));
function pageOfLink(href) {
  const clean = String(href || '').trim();
  if (!clean || IGNORE_LINK.test(clean)) return null;
  const file = clean.split('#')[0].split('?')[0];
  return file || null;
}
function collectLinks(value, trail, out) {
  if (!value || typeof value !== 'object') return out;
  if (Array.isArray(value)) { value.forEach((v, i) => collectLinks(v, trail + '[' + i + ']', out)); return out; }
  Object.keys(value).forEach((key) => {
    if ((key === 'href' || key === 'url' || key === 'link') && typeof value[key] === 'string') out.push({ href: value[key], label: value.label || value.title || value.name || trail });
    else collectLinks(value[key], trail + '.' + key, out);
  });
  return out;
}

function checkData() {
  begin('5. Settings and data');
  const loaded = loadData();
  loaded.errors.forEach((e) => fail(e.file + ' could not be loaded: ' + e.message, 'Usually a missing comma, quote or bracket. Section 1 above shows the line.'));
  const { config, themes, data, i18n } = loaded;
  let bad = loaded.errors.length;
  const no = (m, d) => { bad += 1; fail(m, d); };

  if (!config || typeof config !== 'object') { fail('config/store.config.js did not set window.SHOP_CONFIG'); return; }
  if (!data || typeof data !== 'object') { fail('The data files did not set window.SHOP_DATA'); return; }

  /* ---- products ---- */
  const products = Array.isArray(data.products) ? data.products : [];
  const categories = Array.isArray(data.categories) ? data.categories : [];
  const catSlugs = new Set(categories.map((c) => c && c.slug));
  if (!products.length) no('data/products.js has no products');
  if (!categories.length) no('data/categories.js has no categories');

  duplicates(products.map((p) => p && p.id)).forEach((v) => no('Two products have the same id "' + v + '"', 'Every product needs its own id.'));
  duplicates(products.map((p) => p && p.slug)).forEach((v) => no('Two products have the same slug "' + v + '"', 'The slug is the product\'s web address, so it must be unique.'));
  duplicates(products.map((p) => p && p.sku)).forEach((v) => no('Two products have the same sku "' + v + '"'));
  duplicates(categories.map((c) => c && c.slug)).forEach((v) => no('Two categories have the same slug "' + v + '"'));

  products.forEach((p, index) => {
    const who = 'Product ' + (p && (p.id || p.name) ? '"' + (p.id || p.name) + '"' : 'number ' + (index + 1));
    if (!p || typeof p !== 'object') { no(who + ' is not written as { ... }'); return; }
    if (!p.name) no(who + ' has no name');
    if (!p.id) warn(who + ' has no id (the shop makes one up from its place in the list; better to give it one)');
    if (!isNum(p.price) || p.price < 0) no(who + ': price must be a number without quotes, for example 49 or 49.5 (found ' + JSON.stringify(p.price) + ')');
    if (p.compareAt !== null && p.compareAt !== undefined) {
      if (!isNum(p.compareAt)) no(who + ': compareAt must be a number or null (found ' + JSON.stringify(p.compareAt) + ')');
      else if (isNum(p.price) && p.compareAt <= p.price) no(who + ': compareAt (' + p.compareAt + ') must be higher than price (' + p.price + ')', 'compareAt is the old, crossed-out price. Write null when the product is not on sale.');
    }
    if (p.stock !== undefined && (!isNum(p.stock) || p.stock < 0 || p.stock % 1 !== 0)) no(who + ': stock must be a whole number, 0 or more (found ' + JSON.stringify(p.stock) + ')');
    if (!p.category) no(who + ' has no category');
    else if (!catSlugs.has(p.category)) no(who + ': category "' + p.category + '" is not in data/categories.js', 'Use the slug of a category (the short lower-case name), or add the category first.');
    const images = Array.isArray(p.images) ? p.images : [];
    images.forEach((img) => {
      if (typeof img !== 'string' || !img || IGNORE_LINK.test(img)) return;
      if (!isFile(abs(img.split('?')[0]))) no(who + ': picture "' + img + '" does not exist', 'Write the path from the shop folder, for example assets/products/chair-1.jpg, with the same capital letters as the file.');
    });
    if (!images.length && p.shape && loaded.shapes.indexOf(p.shape) < 0) warn(who + ': shape "' + p.shape + '" is not one the shop can draw, so a simple placeholder is shown', 'Known shapes: ' + loaded.shapes.join(', ') + '. Or give the product real photos in "images".');
    if (!images.length && !p.shape) warn(who + ' has no pictures and no shape, so a simple placeholder is shown');
    (Array.isArray(p.colors) ? p.colors : []).forEach((c) => {
      if (!c || !c.name) warn(who + ': a colour has no name');
      else if (!isHex(c.hex)) warn(who + ': colour "' + c.name + '" needs a colour code such as #c8b08a (found ' + JSON.stringify(c.hex) + ')');
    });
    if (p.createdAt && isNaN(new Date(p.createdAt).getTime())) warn(who + ': createdAt "' + p.createdAt + '" is not a date (write it as YYYY-MM-DD)');
    if (p.rating !== undefined && (!isNum(p.rating) || p.rating < 0 || p.rating > 5)) warn(who + ': rating must be between 0 and 5');
    if (p.options !== undefined && !Array.isArray(p.options)) warn(who + ': options must be a list [ ... ]');
  });

  categories.forEach((c, index) => {
    if (!c || !c.slug) no('Category number ' + (index + 1) + ' has no slug');
    else if (!c.name) no('Category "' + c.slug + '" has no name');
  });

  /* ---- other content ---- */
  const productIds = new Set(products.map((p) => p && p.id));
  (Array.isArray(data.reviews) ? data.reviews : []).forEach((r, index) => {
    const who = 'Review ' + (r && r.id ? '"' + r.id + '"' : 'number ' + (index + 1));
    if (!r || !productIds.has(r.productId)) warn(who + ' belongs to product "' + (r && r.productId) + '", which does not exist');
    if (r && (!isNum(r.rating) || r.rating < 1 || r.rating > 5)) warn(who + ': rating must be a number from 1 to 5');
  });
  const posts = Array.isArray(data.posts) ? data.posts : [];
  duplicates(posts.map((p) => p && p.slug)).forEach((v) => no('Two blog posts have the same slug "' + v + '"'));
  posts.forEach((p, index) => {
    if (!p || !p.slug || !p.title) no('Blog post number ' + (index + 1) + ' needs a slug and a title');
    else if (p.date && isNaN(new Date(p.date).getTime())) warn('Blog post "' + p.slug + '": date "' + p.date + '" is not a date (write it as YYYY-MM-DD)');
  });

  /* ---- discount codes and gift cards ---- */
  const coupons = Array.isArray(config.coupons) ? config.coupons : [];
  duplicates(coupons.map((c) => c && c.code)).forEach((v) => no('Two discount codes are called "' + v + '"'));
  coupons.forEach((c, index) => {
    const who = 'Discount code ' + (c && c.code ? '"' + c.code + '"' : 'number ' + (index + 1));
    if (!c || !c.code) { no(who + ' has no code'); return; }
    if (['percent', 'fixed', 'shipping'].indexOf(c.type) < 0) no(who + ': type must be \'percent\', \'fixed\' or \'shipping\' (found ' + JSON.stringify(c.type) + ')');
    if (!isNum(c.value) || c.value < 0) no(who + ': value must be a number (found ' + JSON.stringify(c.value) + ')');
    else if (c.type === 'percent' && (c.value <= 0 || c.value > 100)) no(who + ': a percent code needs a value from 1 to 100');
    else if (c.type === 'fixed' && c.value <= 0) no(who + ': a fixed code needs a value above 0');
    if (c.expires && isNaN(new Date(c.expires).getTime())) warn(who + ': expires "' + c.expires + '" is not a date (write it as YYYY-MM-DD)');
    else if (c.expires && new Date(c.expires).getTime() < Date.now()) note(who + ' has expired (' + c.expires + '). Customers can no longer use it.');
  });
  const giftCards = Array.isArray(config.giftCards) ? config.giftCards : [];
  duplicates(giftCards.map((g) => g && g.code)).forEach((v) => no('Two gift cards have the code "' + v + '"'));
  giftCards.forEach((g, index) => { if (!g || !g.code || !isNum(g.balance) || g.balance <= 0) no('Gift card number ' + (index + 1) + ' needs a code and a balance above 0'); });

  /* ---- money, delivery, payment ---- */
  const currency = config.currency || {};
  const codes = (Array.isArray(currency.list) ? currency.list : []).map((c) => c && c.code);
  if (!codes.length) no('config: currency.list is empty');
  duplicates(codes).forEach((v) => no('config: the currency "' + v + '" is listed twice'));
  if (currency.base && codes.indexOf(currency.base) < 0) no('config: currency.base "' + currency.base + '" is not in currency.list');
  if (currency.default && codes.indexOf(currency.default) < 0) no('config: currency.default "' + currency.default + '" is not in currency.list');
  (currency.list || []).forEach((c) => {
    if (!c) return;
    if (!isNum(c.rate) || c.rate <= 0) no('config: currency ' + c.code + ' needs a rate above 0');
    else if (c.code === currency.base && c.rate !== 1) warn('config: the base currency ' + c.code + ' should have rate: 1 (your prices are written in it)');
  });
  const tax = config.tax || {};
  if (tax.rate !== undefined && (!isNum(tax.rate) || tax.rate < 0)) no('config: tax.rate must be a number such as 0.08');
  else if (isNum(tax.rate) && tax.rate >= 1) warn('config: tax.rate is ' + tax.rate + '. Write 8% as 0.08, not as 8.');
  const methods = config.shipping && Array.isArray(config.shipping.methods) ? config.shipping.methods : [];
  if (!methods.length) no('config: shipping.methods is empty, so nobody can check out');
  duplicates(methods.map((m) => m && m.id)).forEach((v) => no('config: two delivery methods have the id "' + v + '"'));
  methods.forEach((m, index) => { if (!m || !m.id || !m.name || !isNum(m.price) || m.price < 0) no('config: delivery method number ' + (index + 1) + ' needs an id, a name and a price (0 or more)'); });
  const payments = Array.isArray(config.payments) ? config.payments : [];
  if (!payments.filter((p) => p && p.enabled !== false).length) no('config: payments is empty, so nobody can check out');
  duplicates(payments.map((p) => p && p.id)).forEach((v) => no('config: two payment methods have the id "' + v + '"'));

  /* ---- look and languages ---- */
  const preset = config.theme && config.theme.preset;
  if (themes && preset && !themes[preset]) no('config: theme.preset is "' + preset + '" but config/themes.js only has: ' + Object.keys(themes).join(', '));
  const langs = config.languages && Array.isArray(config.languages.list) ? config.languages.list : [];
  const langCodes = langs.map((l) => l && l.code);
  if (config.languages && config.languages.default && langCodes.indexOf(config.languages.default) < 0) no('config: languages.default "' + config.languages.default + '" is not in languages.list');
  const dict = i18n || {};
  langCodes.filter((code) => code && code !== 'en').forEach((code) => {
    if (!dict[code] || !Object.keys(dict[code]).length) warn('Language "' + code + '" is in the config but has no translations in data/i18n.js, so it shows English');
  });
  Object.keys(dict).forEach((code) => {
    if (langCodes.length && langCodes.indexOf(code) < 0 && code !== 'en') warn('data/i18n.js has translations for "' + code + '" but that language is not in config languages.list');
    const wrong = [];
    Object.keys(dict[code] || {}).forEach((english) => {
      const want = (english.match(/\{\w+\}/g) || []).sort().join(' ');
      const got = (String(dict[code][english]).match(/\{\w+\}/g) || []).sort().join(' ');
      if (want !== got) wrong.push('"' + english + '"');
    });
    if (wrong.length) warn('data/i18n.js, language "' + code + '": ' + plural(wrong.length, 'translation') + ' lost or changed a {placeholder}: ' + shortList(wrong, 4),
      'Words in {curly brackets} are filled in by the shop (a number, a name). Keep them exactly as in the English text.');
  });

  /* ---- menus ---- */
  const links = collectLinks(config.nav, 'nav', []).concat(collectLinks(config.footer, 'footer', []));
  const missing = new Map();
  links.forEach((l) => {
    const page = pageOfLink(l.href);
    if (!page || linkExists(abs(page))) return;
    if (!missing.has(page)) missing.set(page, []);
    missing.get(page).push(String(l.label));
  });
  missing.forEach((labels, page) => no('The menu or footer links to "' + page + '" (' + shortList(labels, 4) + ') but that page does not exist',
    'Create the page, or change the link in config/store.config.js (nav / footer).'));

  if (!config.storagePrefix) no('config: storagePrefix is empty');

  if (!bad) {
    pass(plural(products.length, 'product') + ' in ' + plural(categories.length, 'category').replace('categorys', 'categories') + ': ids, slugs, prices, stock and pictures are fine');
    pass(plural(coupons.length, 'discount code') + ', ' + plural(giftCards.length, 'gift card') + ', ' + plural(methods.length, 'delivery method') + ', ' +
      plural(payments.length, 'payment method') + ', ' + plural(codes.length, 'currency').replace('currencys', 'currencies') + ' are fine');
    pass(plural(links.length, 'menu and footer link') + ' point to pages that exist');
  }

  /* ---- reminders before going live ---- */
  const store = config.store || {};
  if (store.demoNotice) note('store.demoNotice is true: the shop shows a "this is a sample shop" notice. Set it to false before going live.');
  if (/example\.(com|org|net)/i.test(String(config.seo && config.seo.siteUrl))) note('seo.siteUrl is still ' + config.seo.siteUrl + '. Put your real web address there, then run: node tools/make-sitemap.mjs');
  if (/example\.(com|org|net)/i.test(String(store.email))) note('store.email is still ' + store.email + '. Put your real email address there.');
  const notify = config.orderNotify || {};
  if ((!config.backend || config.backend.mode !== 'rest') && !notify.whatsapp && !notify.email) note('Orders are only saved in the customer\'s own browser. To receive them, read docs/GOING-LIVE.md, section 2.');
  return config;
}

/* ==========================================================================
   6. Page names inside the scripts
   ========================================================================== */
function checkPageNames() {
  begin('6. Page names inside the scripts');
  const unknown = new Map();
  let count = 0;
  SHOP_JS.forEach((file) => {
    const text = blankJsComments(read(file));
    const re = /(['"`])((?:\.\.?\/)*[A-Za-z0-9_\-\/]+\.html)(?:[?#][^'"`]*)?\1/g;
    let m;
    while ((m = re.exec(text))) {
      count += 1;
      const page = m[2].replace(/^(\.\.?\/)+/, '');
      if (isFile(abs(page)) || isFile(abs('admin/' + page)) || isFile(abs('emails/' + page))) continue;
      if (!unknown.has(page)) unknown.set(page, []);
      unknown.get(page).push(rel(file) + ':' + lineOf(text, m.index));
    }
  });
  unknown.forEach((where, page) => warn('"' + page + '" is named in ' + shortList(where, 4) + ' but that page does not exist', 'A button or link in the shop will lead to the "page not found" page.'));
  if (!unknown.size) pass(plural(count, 'page name') + ' in the scripts all point to pages that exist');
}

/* ==========================================================================
   7. Leftovers
   ========================================================================== */
function checkLeftovers() {
  begin('7. Leftovers');
  let found = 0;
  SHOP_JS.forEach((file) => {
    const raw = read(file).split('\n');
    const code = blankJsComments(read(file)).split('\n');
    code.forEach((line, i) => {
      if (/\bconsole\.log\s*\(/.test(line) && !/debug/i.test(line) && !/debug/i.test(code[i - 1] || '')) { found += 1; warn(rel(file) + ':' + (i + 1) + ': console.log left in the code'); }
      if (/(^|[\s;{}])debugger\s*(;|$)/.test(line)) { found += 1; warn(rel(file) + ':' + (i + 1) + ': "debugger" left in the code (it freezes the page when the browser tools are open)'); }
    });
    raw.forEach((line, i) => { if (/\b(TODO|FIXME)\b/.test(line)) { found += 1; warn(rel(file) + ':' + (i + 1) + ': unfinished note: ' + line.trim().slice(0, 90)); } });
  });
  HTML.concat(CSS).forEach((file) => {
    read(file).split('\n').forEach((line, i) => { if (/\b(TODO|FIXME)\b/.test(line)) { found += 1; warn(rel(file) + ':' + (i + 1) + ': unfinished note: ' + line.trim().slice(0, 90)); } });
  });
  if (!found) pass('No console.log, debugger or TODO left in the shop files');
}

/* ==========================================================================
   8. Works without a server (opened by double-click)
   ========================================================================== */
function checkFileProtocol() {
  begin('8. Works when opened by double-click');
  let bad = 0;
  SHOP_JS.forEach((file) => {
    const name = rel(file);
    if (name === 'js/lib/backend.js' || isOwnerFile(file)) return;
    const code = blankJsComments(read(file)).replace(/(['"`])(?:\\.|(?!\1)[^\\\n])*\1/g, (s) => s.replace(/[^\n]/g, ' '));   // also ignore text in quotes
    code.split('\n').forEach((line, i) => {
      if (/(^|[^.\w$])fetch\s*\(/.test(line)) { bad += 1; fail(name + ':' + (i + 1) + ': uses fetch(), which can not read the shop\'s own files when a page is opened by double-click', 'Only js/lib/backend.js (and your own my-*.js files) may talk to a server.'); }
      if (/^\s*import\s[\s\S]*from\s|^\s*import\s*['"({]|^\s*export\s+(default|const|let|var|function|class|\{)/.test(line) || /(^|[^.\w$])import\s*\(/.test(line)) {
        bad += 1; fail(name + ':' + (i + 1) + ': uses import/export, which does not work when a page is opened by double-click', 'Write the file like the others: (function () { ... })(); and attach what it offers to Shop.');
      }
      if (/\bXMLHttpRequest\b/.test(line)) { bad += 1; fail(name + ':' + (i + 1) + ': uses XMLHttpRequest, which can not read the shop\'s own files when a page is opened by double-click'); }
    });
  });
  if (!bad) pass('No fetch(), import or type="module" in the shop files (js/lib/backend.js and my-*.js files are allowed to call a server)');
}

/* ==========================================================================
   9. Files a shop on the internet should have
   ========================================================================== */
function checkExtras(config) {
  begin('9. Files for a shop on the internet');
  const want = [
    ['404.html', 'the "page not found" page', 'fail'],
    ['assets/favicon.svg', 'the small picture on the browser tab', 'warn'],
    ['robots.txt', 'tells search engines which pages to skip', 'warn'],
    ['sitemap.xml', 'the list of pages for search engines (make it with: node tools/make-sitemap.mjs)', 'warn'],
    ['manifest.webmanifest', 'name and icon when the shop is added to a phone\'s home screen', 'warn']
  ];
  let missing = 0;
  want.forEach(([file, what, level]) => {
    if (isFile(abs(file))) return;
    missing += 1;
    (level === 'fail' ? fail : warn)(file + ' is missing (' + what + ')');
  });
  if (!missing) pass(want.map((w) => w[0]).join(', ') + ' are present');

  const siteUrl = String((config && config.seo && config.seo.siteUrl) || '').replace(/\/+$/, '');
  if (siteUrl && isFile(abs('sitemap.xml'))) {
    const first = /<loc>([^<]+)<\/loc>/.exec(read(abs('sitemap.xml')));
    if (first && first[1].indexOf(siteUrl) !== 0) warn('sitemap.xml was made for another address (' + first[1].split('/').slice(0, 3).join('/') + ') than seo.siteUrl (' + siteUrl + ')', 'Run: node tools/make-sitemap.mjs');
  }
  if (siteUrl && isFile(abs('robots.txt')) && !/example\.(com|org|net)/i.test(siteUrl)) {
    const line = /^\s*Sitemap:\s*(\S+)/im.exec(read(abs('robots.txt')));
    if (line && line[1].indexOf(siteUrl) !== 0) warn('robots.txt: the "Sitemap:" line says ' + line[1] + ' but seo.siteUrl is ' + siteUrl, 'Open robots.txt and write your real web address in the last line.');
  }
}

/* ==========================================================================
   Run and report
   ========================================================================== */
function guard(fn, title) {
  try { return fn(); } catch (err) { begin(title); fail('The check itself stopped: ' + (err && err.message), 'This is a problem in tools/check.mjs, not in your shop. The other checks still ran.'); return null; }
}
guard(checkSyntax, '1. JavaScript files');
guard(checkPages, '2. Pages (HTML files)');
guard(checkLibs, '3. Libraries (js/boot.js and js/lib/)');
guard(checkCss, '4. Style sheets (CSS)');
const loadedConfig = guard(checkData, '5. Settings and data');
guard(checkPageNames, '6. Page names inside the scripts');
guard(checkLeftovers, '7. Leftovers');
guard(checkFileProtocol, '8. Works when opened by double-click');
guard(() => checkExtras(loadedConfig), '9. Files for a shop on the internet');

const counts = { pass: 0, warn: 0, fail: 0, note: 0 };
results.forEach((r) => { counts[r.level] += 1; });
const okAll = counts.fail === 0;

if (JSON_OUT) {
  console.log(JSON.stringify({ ok: okAll, root: ROOT, counts, results }, null, 2));
} else {
  const COLOR = process.stdout.isTTY && !process.env.NO_COLOR;
  const paint = (code, text) => (COLOR ? '\u001b[' + code + 'm' + text + '\u001b[0m' : text);
  const LABEL = { pass: paint('32', 'PASS'), warn: paint('33', 'WARN'), fail: paint('31', 'FAIL'), note: paint('36', 'NOTE') };
  console.log('Shop health check  (' + ROOT + ')');
  let last = '';
  results.forEach((r) => {
    if (QUIET && (r.level === 'pass' || r.level === 'note')) return;
    if (r.section !== last) { last = r.section; console.log('\n' + paint('1', r.section)); }
    console.log('  ' + LABEL[r.level] + '  ' + r.message);
    if (r.detail && r.level !== 'pass') console.log('        -> ' + r.detail);
  });
  console.log('\n' + '-'.repeat(60));
  console.log('Summary: ' + counts.pass + ' passed, ' + plural(counts.warn, 'warning') + ', ' + counts.fail + ' failed' + (counts.note ? ', ' + plural(counts.note, 'note') : ''));
  console.log('RESULT:  ' + (okAll ? paint('32', 'PASS') + (counts.warn ? '  (the shop works; the warnings are worth a look)' : '') : paint('31', 'FAIL') + '  (fix the lines marked FAIL, then run this check again)'));
}
process.exit(okAll ? 0 : 1);

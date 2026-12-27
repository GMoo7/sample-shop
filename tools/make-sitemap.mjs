#!/usr/bin/env node
/* ==========================================================================
   MAKE SITEMAP  -  writes sitemap.xml, the list of pages for search engines.

   Run it from the shop folder:      node tools/make-sitemap.mjs
   Only look, do not write:          node tools/make-sitemap.mjs --dry

   Run it again every time you add or remove products, blog posts or pages,
   and after you change your web address.

   Where the web address comes from:
     config/store.config.js  ->  seo: { siteUrl: 'https://www.your-shop.com' }

   What goes in:
     - every page in the shop folder (index.html, shop.html, about.html ...)
     - one address per category, per product and per blog post
   What stays out (private pages, or pages that mean nothing to a search engine):
     - the admin panel, the email templates, the docs and the tools
     - cart, checkout, account, login, register, password, wishlist, compare
     - single orders and invoices, order tracking, 404, maintenance, style guide
   ========================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DRY = process.argv.includes('--dry');

const SKIP_PAGES = new Set(['404.html', 'maintenance.html', 'invoice.html', 'order.html', 'order-confirmation.html', 'track-order.html',
  'cart.html', 'checkout.html', 'account.html', 'login.html', 'register.html', 'forgot-password.html', 'wishlist.html', 'compare.html', 'styleguide.html']);
/* These two only make sense with a product or an article named in the address.
   They are not listed on their own; one address per product and per article is added further down. */
const NEEDS_ITEM = new Set(['product.html', 'blog-post.html']);

/* ---- read the settings and the data the same way the browser does ------- */
function load() {
  const win = { console: { log() {}, warn() {}, error() {} } };
  win.window = win;
  const context = vm.createContext(win);
  ['config/store.config.js', 'data/categories.js', 'data/products.js', 'data/content.js'].forEach((file) => {
    const full = path.join(ROOT, file);
    if (!fs.existsSync(full)) return;
    try { new vm.Script(fs.readFileSync(full, 'utf8'), { filename: full }).runInContext(context); }
    catch (err) { console.error('Could not read ' + file + ': ' + err.message + '\nRun  node tools/check.mjs  to find the mistake.'); process.exit(1); }
  });
  return { config: win.SHOP_CONFIG || {}, data: win.SHOP_DATA || {} };
}

const { config, data } = load();
const siteUrl = String((config.seo && config.seo.siteUrl) || '').trim().replace(/\/+$/, '');
if (!/^https?:\/\//i.test(siteUrl)) {
  console.error('seo.siteUrl in config/store.config.js must be your full web address, for example https://www.your-shop.com');
  process.exit(1);
}

const pad = (n) => (n < 10 ? '0' : '') + n;
const ymd = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
function dateOf(value) {
  if (!value) return null;
  const s = String(value);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : ymd(d);
}
const modified = (file) => { try { return ymd(fs.statSync(path.join(ROOT, file)).mtime); } catch (e) { return null; } };
const today = ymd(new Date());

/* ---- the pages ---------------------------------------------------------- */
let pages = fs.readdirSync(ROOT).filter((f) => /\.html$/i.test(f) && !SKIP_PAGES.has(f.toLowerCase())).sort();
let fromNotes = false;
if (!pages.length) {
  /* No pages yet: take the page names from the notes, so the file is still useful. */
  const notes = path.join(ROOT, 'docs', 'NOTES-FOR-PAGES.md');
  const text = fs.existsSync(notes) ? fs.readFileSync(notes, 'utf8') : '';
  const found = new Set();
  (text.match(/(?<![\w\/\-*])[a-z0-9\-]+\.html/g) || []).forEach((name) => { if (!SKIP_PAGES.has(name)) found.add(name); });
  pages = Array.from(found).sort();
  fromNotes = true;
}

const urls = [];
const seen = new Set();
function add(address, lastmod, priority) {
  if (seen.has(address)) return;
  seen.add(address);
  urls.push({ loc: siteUrl + '/' + address, lastmod: lastmod || null, priority });
}

if (pages.indexOf('index.html') >= 0) add('', modified('index.html'), '1.0');
pages.filter((p) => p !== 'index.html' && !NEEDS_ITEM.has(p)).forEach((page) => add(page, modified(page), page === 'shop.html' ? '0.9' : '0.5'));

const hasPage = (name) => pages.indexOf(name) >= 0;
const dataDate = (file) => modified(file) || today;

if (hasPage('shop.html')) {
  (Array.isArray(data.categories) ? data.categories : []).forEach((c) => {
    if (c && c.slug) add('shop.html?category=' + encodeURIComponent(c.slug), dataDate('data/categories.js'), '0.7');
  });
}
let productCount = 0;
if (hasPage('product.html')) {
  (Array.isArray(data.products) ? data.products : []).forEach((p) => {
    if (!p) return;
    const id = p.slug || p.id;
    if (!id) return;
    productCount += 1;
    add('product.html?id=' + encodeURIComponent(id), dataDate('data/products.js'), '0.8');
  });
}
let postCount = 0;
if (hasPage('blog-post.html')) {
  (Array.isArray(data.posts) ? data.posts : []).forEach((post) => {
    if (!post || !post.slug) return;
    postCount += 1;
    add('blog-post.html?slug=' + encodeURIComponent(post.slug), dateOf(post.date) || dataDate('data/content.js'), '0.6');
  });
}

/* ---- write -------------------------------------------------------------- */
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
const xml = ['<?xml version="1.0" encoding="UTF-8"?>',
  '<!-- Made by tools/make-sitemap.mjs on ' + today + '. Do not edit by hand: run  node tools/make-sitemap.mjs  again instead. -->',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
  .concat(urls.map((u) => '  <url><loc>' + esc(u.loc) + '</loc>' + (u.lastmod ? '<lastmod>' + u.lastmod + '</lastmod>' : '') + '<priority>' + u.priority + '</priority></url>'))
  .concat(['</urlset>', ''])
  .join('\n');

if (DRY) {
  urls.forEach((u) => console.log(u.loc));
} else {
  fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), xml, 'utf8');
}

console.log('');
console.log((DRY ? 'Would write' : 'Wrote') + ' sitemap.xml with ' + urls.length + ' addresses:');
console.log('  ' + (urls.length - productCount - postCount) + ' pages and categories, ' + productCount + ' products, ' + postCount + ' blog posts');
console.log('  Web address used: ' + siteUrl);
if (fromNotes) console.log('  NOTE: no .html pages were found in the folder, so the page names were taken from docs/NOTES-FOR-PAGES.md.');
if (/example\.(com|org|net)/i.test(siteUrl)) {
  console.log('');
  console.log('  REMINDER: the web address is still the sample one.');
  console.log('  Open config/store.config.js, find  siteUrl  and write your real address, then run this again.');
  console.log('  Also write your real address in the last line of robots.txt.');
}
console.log('');

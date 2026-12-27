/* ==========================================================================
   SEARCH  -  the suggestions under the search box, plus "recent" and
   "popular" searches. The real searching is done by Shop.catalog.query().

   Shop.search
     suggest(q, n = 6)   -> { products: [...], categories: [...], terms: [...] }
                            products    up to n products that match
                            categories  categories whose name matches
                            terms       words to complete what is typed (brands, tags, product words)
     recent()            the visitor's last searches (newest first, at most 8)
     addRecent(q)        remember a search (also tells analytics: event 'search')
     clearRecent()       forget them
     popular()           6 search words taken from the bestsellers

   Safe to change: MAX_RECENT, MAX_POPULAR and SKIP_WORDS below.
   ========================================================================== */
(function () {
  'use strict';

  const Shop = window.Shop = window.Shop || {};

  const MAX_RECENT = 8;
  const MAX_POPULAR = 6;
  const MAX_CATEGORIES = 4;
  const STORE_KEY = 'search-recent';
  // Small words that are no use as a suggestion.
  const SKIP_WORDS = { the: 1, and: 1, for: 1, with: 1, of: 1, in: 1, a: 1, an: 1, to: 1, set: 1, by: 1, on: 1 };
  const BADGE_TAGS = { bestseller: 1 };          // tags that are not worth searching for

  function fold(s) {
    let text = String(s == null ? '' : s).toLowerCase();
    if (text.normalize) text = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return text.replace(/\s+/g, ' ').trim();
  }

  function products() {
    try { return Shop.catalog ? Shop.catalog.all() : []; } catch (e) { return []; }
  }

  function categories() {
    try { return Shop.catalog ? Shop.catalog.categories() : ((Shop.data && Shop.data.categories) || []); } catch (e) { return []; }
  }

  function hasResults(q) {
    try { return !!Shop.catalog && Shop.catalog.query({ q: q, perPage: 1 }).total > 0; } catch (e) { return false; }
  }

  // Every brand, tag and product-name word, with how often it is used.
  function vocabulary() {
    const map = {};
    const add = (text, weight) => {
      const key = fold(text);
      if (!key || key.length < 2 || SKIP_WORDS[key]) return;
      if (!map[key]) map[key] = { term: key, weight: 0 };
      map[key].weight += weight;
    };
    products().forEach((p) => {
      if (p.brand) add(p.brand, 3);
      (p.tags || []).forEach((tag) => add(tag, 3));
      fold(p.name).split(/[^\p{L}\p{N}]+/u).forEach((word) => { if (word.length >= 3) add(word, 1); });
    });
    return Object.keys(map).map((k) => map[k]);
  }

  function matchesPrefix(term, prefix) {
    if (term.indexOf(prefix) === 0) return true;
    return term.indexOf(' ' + prefix) >= 0;       // second word of a brand, e.g. "studio" in "fjord studio"
  }

  function terms(q, n) {
    const words = q.split(' ');
    const last = words[words.length - 1];
    const before = words.slice(0, -1).join(' ');
    if (!last) return [];
    const found = vocabulary()
      .filter((v) => matchesPrefix(v.term, last))
      .sort((a, b) => (b.term.indexOf(last) === 0 ? 1 : 0) - (a.term.indexOf(last) === 0 ? 1 : 0)
        || b.weight - a.weight || a.term.localeCompare(b.term));
    const out = [];
    for (let i = 0; i < found.length && out.length < n; i++) {
      const full = before ? before + ' ' + found[i].term : found[i].term;
      if (full === q || out.indexOf(full) >= 0) continue;
      if (before && !hasResults(full)) continue;  // only offer word pairs that really find something
      out.push(full);
    }
    return out;
  }

  function suggest(q, n) {
    const limit = n == null ? 6 : Math.max(0, Number(n) || 0);
    const text = fold(q);
    const empty = { products: [], categories: [], terms: [] };
    if (!text || !limit) return empty;
    let items = [];
    try { items = Shop.catalog ? Shop.catalog.query({ q: text, perPage: limit, page: 1 }).items : []; } catch (e) { items = []; }
    const cats = categories().filter((c) => c && c.name && matchesPrefix(fold(c.name), text)).slice(0, MAX_CATEGORIES);
    let words = [];
    try { words = terms(text, limit); } catch (e) { words = []; }
    return { products: items, categories: cats, terms: words };
  }

  /* ---- Recent searches --------------------------------------------------- */

  function recent() {
    let list = null;
    try { list = Shop.store ? Shop.store.get(STORE_KEY, []) : memory; } catch (e) { list = []; }
    return Array.isArray(list) ? list.filter((x) => typeof x === 'string' && x).slice(0, MAX_RECENT) : [];
  }

  let memory = [];            // only used when storage.js is not loaded

  function save(list) {
    if (Shop.store) Shop.store.set(STORE_KEY, list);
    else memory = list;
  }

  function addRecent(q) {
    const text = String(q == null ? '' : q).replace(/\s+/g, ' ').trim().slice(0, 80);
    if (!text) return recent();
    const key = fold(text);
    const list = [text].concat(recent().filter((x) => fold(x) !== key)).slice(0, MAX_RECENT);
    save(list);
    if (typeof Shop.emit === 'function') Shop.emit('search', { q: text });
    return list;
  }

  function clearRecent() {
    if (Shop.store) Shop.store.remove(STORE_KEY);
    memory = [];
  }

  /* ---- Popular searches -------------------------------------------------- */

  function popular() {
    const scores = {};
    const labels = {};
    const bump = (label, points) => {
      const key = fold(label);
      if (!key || BADGE_TAGS[key]) return;
      scores[key] = (scores[key] || 0) + points;
      if (!labels[key]) labels[key] = label;
    };
    let best = [];
    try { best = Shop.catalog ? Shop.catalog.bestsellers(12) : []; } catch (e) { best = []; }
    const catNames = {};
    categories().forEach((c) => { if (c && c.slug) catNames[c.slug] = c.name || c.slug; });
    best.forEach((p, i) => {
      const points = 12 - i;                      // the better it sells, the more it counts
      if (p.category) bump(catNames[p.category] || p.category, points + 2);
      (p.tags || []).forEach((tag) => bump(tag, points));
    });
    return Object.keys(scores)
      .sort((a, b) => scores[b] - scores[a] || a.localeCompare(b))
      .map((k) => labels[k])
      .filter((label) => hasResults(label))
      .slice(0, MAX_POPULAR);
  }

  Shop.search = { suggest, recent, addRecent, clearRecent, popular };
})();

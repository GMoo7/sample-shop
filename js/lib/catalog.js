/* ==========================================================================
   CATALOGUE  -  everything about products: listing, searching, filtering,
   prices, badges, and the changes made in the Admin panel.

   Shop.catalog
     all()                       every product
     get(idOrSlug)               one product, or null
     categories()                categories (each with `count` = number of products)
     category(slug)              one category, or null
     brands()                    [{name, count}]
     colors()                    [{name, hex, count}]
     priceRange()                {min, max}
     query({q, category, brand, color, minPrice, maxPrice, minRating, inStock,
            onSale, tag, filter, sort, page, perPage})
                                 -> {items, total, page, pages, perPage}
        q        words to search for. Every word must be found at the start of a word in
                 the name, brand, category, tags or short text (or in the sku); name
                 matches come first unless another sort is asked for
        category / brand / color / tag   one value, a list, or 'a,b'
        filter   'new' | 'sale' | 'bestsellers' | 'featured'
                 ('new' and 'bestsellers' never come back empty: when nothing qualifies
                 they show the newest / most sold products instead)
        sort     featured | newest | price-asc | price-desc | rating | bestselling | name
        perPage  number per page; 0 or 'all' = everything on one page
     related(id, n = 4)  featured(n)  bestsellers(n)  newArrivals(n)  onSale(n)
     price(product, options?)    {price, compareAt, onSale, percentOff}
                                 options like {Size: 'Large'} add the product's optionPrices
     isNew(p)  inStock(p)  isLowStock(p)
     badges(p)                   [{type: 'out'|'sale'|'new'|'bestseller'|'eco'|'low', label}]

   Admin (changes are saved in THIS browser only, on top of data/products.js):
     upsert(product)             add a product, or change one (same id); returns the saved product
     remove(id)                  hide/delete a product; returns true/false
     reset()                     throw away all browser changes
     isCustom()                  true when this browser has changes
     adjustStock(id, delta)      e.g. -2 after a sale; returns the new stock (saved as a
                                 difference, so a later change to data/products.js still counts)
     exportJS()                  text of a complete new data/products.js
     importCSV(text)             -> {added, updated, errors: ['Row 3: ...']}
     exportCSV()                 text of a CSV file with the same columns   (extra)
     refresh()                   forget the cached list                     (extra)

   CSV columns (first row = these names, any order, extra columns are ignored):
     id,name,brand,category,price,compareAt,stock,sku,short,description,tags,colors,shape,images
       tags    separated by |            e.g.  bestseller|eco
       colors  Name:#hex separated by |  e.g.  Oat:#d9c9b0|Moss:#6f7d5c
       images  separated by |            e.g.  assets/products/a.jpg|assets/products/b.jpg
     A row with an id that exists changes that product; a new or empty id adds one.
     When changing a product an EMPTY cell means "leave as it is". To end a sale
     write 0 in compareAt; to empty tags, colors or images write a single - .

   To make admin changes permanent for every visitor: Admin > Products > Export,
   then replace data/products.js with the downloaded file.

   Safe to change: the BADGE_TAGS list below (which tags get a badge).
   ========================================================================== */
(function () {
  'use strict';

  const Shop = window.Shop = window.Shop || {};

  const CSV_COLUMNS = ['id', 'name', 'brand', 'category', 'price', 'compareAt', 'stock', 'sku', 'short',
    'description', 'tags', 'colors', 'shape', 'images'];
  const BADGE_TAGS = ['bestseller', 'eco'];          // tags that get their own badge
  const STORE_KEY = 'catalog';

  /* ---- Small helpers ----------------------------------------------------- */

  const util = () => Shop.util || {};
  const conf = () => (Shop.config && Shop.config.catalog) || {};
  const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  function clone(o) { return util().clone ? util().clone(o) : JSON.parse(JSON.stringify(o)); }

  function slugify(s) {
    if (util().slugify) return util().slugify(s);
    return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }

  function t(text, vars) {
    if (Shop.i18n && typeof Shop.i18n.t === 'function') return Shop.i18n.t(text, vars);
    return String(text).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] != null ? String(vars[k]) : m));
  }

  function num(v, fallback) {
    if (typeof v === 'number') return isFinite(v) ? v : fallback;
    if (v == null || v === '') return fallback;
    const n = Number(v);
    return isFinite(n) ? n : fallback;
  }

  function money2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }

  // Lower case, accents removed: so "cafe" finds "Café".
  function fold(s) {
    let text = String(s == null ? '' : s).toLowerCase();
    if (text.normalize) text = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return text;
  }

  // Text ready for searching: folded, punctuation turned into spaces ("end-grain" -> "end grain").
  function words(s) { return fold(s).replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); }

  function truthy(v) {
    if (typeof v === 'string') return /^(1|true|yes|on)$/i.test(v.trim());
    return !!v;
  }

  // 'a,b' or ['a','b'] or 'a' -> ['a','b'] (folded). `known` lets a real name that contains a comma through.
  function toList(v, known) {
    if (v == null || v === '') return [];
    let items;
    if (Array.isArray(v)) items = v;
    else {
      const text = String(v);
      if (text.indexOf(',') >= 0 && !(known && known[fold(text.trim())])) items = text.split(',');
      else items = [text];
    }
    return items.map((x) => fold(String(x).trim())).filter(Boolean);
  }

  function dayStamp(value) {
    if (!value) return 0;
    const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(value).trim());
    const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(value);
    const time = d.getTime();
    return isNaN(time) ? 0 : time;
  }

  function today() {
    const d = new Date();
    const pad = (n) => (n < 10 ? '0' : '') + n;
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  /* ---- One clean shape for every product --------------------------------- */

  function normalise(raw, id) {
    const p = Object.assign({
      sku: '', brand: '', category: '', compareAt: null, stock: 0, rating: 0, reviewCount: 0, sold: 0,
      createdAt: '', featured: false, tags: [], colors: [], options: [], optionPrices: {}, shape: '',
      images: [], short: '', description: '', features: [], specs: {}
    }, raw);
    p.id = String(id);
    p.name = String(p.name == null ? '' : p.name);
    p.slug = p.slug ? String(p.slug) : (slugify(p.name) || p.id);
    p.price = Math.max(0, num(p.price, 0));
    const compare = num(p.compareAt, 0);
    p.compareAt = compare > 0 ? compare : null;
    p.stock = Math.max(0, Math.round(num(p.stock, 0)));
    p.rating = num(p.rating, 0);
    p.reviewCount = num(p.reviewCount, 0);
    p.sold = num(p.sold, 0);
    p.featured = !!p.featured;
    ['tags', 'colors', 'options', 'images', 'features'].forEach((k) => { if (!Array.isArray(p[k])) p[k] = []; });
    ['optionPrices', 'specs'].forEach((k) => { if (!p[k] || typeof p[k] !== 'object' || Array.isArray(p[k])) p[k] = {}; });
    return p;
  }

  /* ---- Saved admin changes ----------------------------------------------- */

  function readState() {
    let s = null;
    try { s = Shop.store ? Shop.store.get(STORE_KEY, null) : memoryState; } catch (e) { s = null; }
    if (!s || typeof s !== 'object') s = {};
    return {
      upserts: s.upserts && typeof s.upserts === 'object' && !Array.isArray(s.upserts) ? s.upserts : {},
      removed: Array.isArray(s.removed) ? s.removed.map(String) : [],
      stock: s.stock && typeof s.stock === 'object' && !Array.isArray(s.stock) ? s.stock : {}    // id -> stock change (extra)
    };
  }

  let memoryState = null;     // only used when storage.js is not loaded
  let cache = null;

  function writeState(s) {
    const empty = !Object.keys(s.upserts).length && !s.removed.length && !Object.keys(s.stock).length;
    cache = null;
    if (!Shop.store) { memoryState = empty ? null : s; return; }
    if (empty) Shop.store.remove(STORE_KEY);
    else Shop.store.set(STORE_KEY, s);
    cache = null;
  }

  function changed(detail) {
    cache = null;
    if (typeof Shop.emit === 'function') Shop.emit('catalog:change', detail || {});
  }

  /* ---- The merged list (file + browser changes), built once and kept ------ */

  function baseList() {
    const list = Shop.data && Shop.data.products;
    return Array.isArray(list) ? list : [];
  }

  function baseId(raw, i) {
    return raw.id != null && raw.id !== '' ? String(raw.id) : 'p' + String(i + 1).padStart(3, '0');
  }

  function build() {
    const src = baseList();
    if (cache && cache.src === src && cache.len === src.length) return cache;

    const state = readState();
    const removed = {};
    state.removed.forEach((id) => { removed[id] = true; });

    const list = [];
    const baseIds = {};
    const placed = {};
    src.forEach((raw, i) => {
      if (!raw || typeof raw !== 'object') return;
      const id = baseId(raw, i);
      baseIds[id] = true;
      if (removed[id] || placed[id]) return;
      placed[id] = true;
      list.push(normalise(hasOwn(state.upserts, id) ? state.upserts[id] : raw, id));
    });
    Object.keys(state.upserts).forEach((id) => {
      if (placed[id] || removed[id] || !state.upserts[id] || typeof state.upserts[id] !== 'object') return;
      placed[id] = true;
      list.push(normalise(state.upserts[id], id));
    });

    const cats = (Shop.data && Array.isArray(Shop.data.categories)) ? Shop.data.categories : [];
    const catName = {};
    cats.forEach((c) => { if (c && c.slug) catName[c.slug] = c.name || c.slug; });

    const byId = {}, bySlug = {}, text = {}, order = {};
    list.forEach((p, i) => {
      const delta = num(state.stock[p.id], 0);
      if (delta) p.stock = Math.max(0, p.stock + Math.round(delta));
      byId[p.id] = p;
      if (!hasOwn(bySlug, p.slug)) bySlug[p.slug] = p;
      order[p.id] = i;
      text[p.id] = {
        name: words(p.name), brand: words(p.brand), cat: words((catName[p.category] || '') + ' ' + p.category),
        tags: words(p.tags.join(' ')), short: words(p.short), sku: fold(p.sku)
      };
    });

    cache = { src, len: src.length, list, byId, bySlug, text, order, baseIds, catName, cats };
    return cache;
  }

  function all() { return build().list.slice(); }

  function get(idOrSlug) {
    if (idOrSlug == null || idOrSlug === '') return null;
    const c = build();
    const key = String(idOrSlug);
    if (hasOwn(c.byId, key)) return c.byId[key];
    if (hasOwn(c.bySlug, key)) return c.bySlug[key];
    return null;
  }

  function resolve(productOrId) {
    if (productOrId && typeof productOrId === 'object') return productOrId;
    return get(productOrId);
  }

  /* ---- Categories, brands, colours, price range --------------------------- */

  function categories() {
    const c = build();
    const counts = {};
    c.list.forEach((p) => { counts[p.category] = (counts[p.category] || 0) + 1; });
    return c.cats.filter((cat) => cat && cat.slug).map((cat) => Object.assign({}, cat, { count: counts[cat.slug] || 0 }));
  }

  function category(slug) {
    if (slug == null || slug === '') return null;
    const list = categories();
    for (let i = 0; i < list.length; i++) if (list[i].slug === String(slug)) return list[i];
    return null;
  }

  function brands() {
    const map = {};
    build().list.forEach((p) => {
      if (!p.brand) return;
      const key = fold(p.brand);
      if (!map[key]) map[key] = { name: p.brand, count: 0 };
      map[key].count += 1;
    });
    return Object.keys(map).map((k) => map[k]).sort((a, b) => a.name.localeCompare(b.name));
  }

  function colors() {
    const map = {};
    build().list.forEach((p) => {
      const seen = {};
      p.colors.forEach((col) => {
        if (!col || !col.name) return;
        const key = fold(col.name);
        if (seen[key]) return;
        seen[key] = true;
        if (!map[key]) map[key] = { name: col.name, hex: col.hex || '', count: 0 };
        map[key].count += 1;
      });
    });
    return Object.keys(map).map((k) => map[k]).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }

  function priceRange() {
    const list = build().list;
    if (!list.length) return { min: 0, max: 0 };
    let min = Infinity, max = 0;
    list.forEach((p) => { if (p.price < min) min = p.price; if (p.price > max) max = p.price; });
    return { min: Math.floor(min), max: Math.ceil(max) };
  }

  /* ---- Facts about one product ------------------------------------------- */

  function price(product, options) {
    const p = resolve(product);
    if (!p) return { price: 0, compareAt: null, onSale: false, percentOff: 0 };
    let extra = 0;
    const table = p.optionPrices || {};
    if (options && typeof options === 'object') {
      Object.keys(options).forEach((name) => {
        const key = name + ':' + options[name];
        if (hasOwn(table, key)) extra += num(table[key], 0);
      });
    }
    const base = num(p.price, 0);
    const compare = num(p.compareAt, 0);
    const onSale = compare > base;
    const now = money2(base + extra);
    const was = onSale ? money2(compare + extra) : null;
    return {
      price: now,
      compareAt: was,
      onSale: onSale,
      percentOff: onSale && was > 0 ? Math.round((1 - now / was) * 100) : 0
    };
  }

  function isOnSale(p) { return num(p.compareAt, 0) > num(p.price, 0); }

  function isNew(product) {
    const p = resolve(product);
    if (!p) return false;
    const made = dayStamp(p.createdAt);
    if (!made) return false;
    const days = num(conf().newWithinDays, 45);
    const age = (Date.now() - made) / 86400000;
    return age <= days && age > -1;
  }

  function inStock(product) {
    const p = resolve(product);
    return !!p && num(p.stock, 0) > 0;
  }

  function isLowStock(product) {
    const p = resolve(product);
    if (!p) return false;
    const stock = num(p.stock, 0);
    return stock > 0 && stock <= num(conf().lowStockThreshold, 5);
  }

  function hasTag(p, tag) { return Array.isArray(p.tags) && p.tags.some((x) => fold(x) === tag); }

  function badges(product) {
    const p = resolve(product);
    if (!p) return [];
    const out = [];
    const stockBadges = !(Shop.config && Shop.config.features && Shop.config.features.stockBadges === false);
    if (!inStock(p)) out.push({ type: 'out', label: t('Sold out') });
    if (isOnSale(p)) {
      const off = price(p).percentOff;
      // \u200E (an invisible mark) keeps "-24%" from turning into "24%-" in a right-to-left language
      const mark = Shop.i18n && Shop.i18n.isRtl && Shop.i18n.isRtl() ? '\u200E' : '';
      out.push({ type: 'sale', label: off > 0 ? mark + '-' + off + '%' : t('Sale') });
    }
    if (isNew(p)) out.push({ type: 'new', label: t('New') });
    if (hasTag(p, 'bestseller') && BADGE_TAGS.indexOf('bestseller') >= 0) out.push({ type: 'bestseller', label: t('Bestseller') });
    if (hasTag(p, 'eco') && BADGE_TAGS.indexOf('eco') >= 0) out.push({ type: 'eco', label: t('Eco') });
    if (stockBadges && isLowStock(p)) out.push({ type: 'low', label: t('Only {n} left', { n: p.stock }) });
    return out;
  }

  /* ---- Sorting ----------------------------------------------------------- */

  function sorter(name, order) {
    const tie = (a, b) => order[a.id] - order[b.id];
    const by = {
      featured: (a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || b.sold - a.sold,
      newest: (a, b) => dayStamp(b.createdAt) - dayStamp(a.createdAt),
      'price-asc': (a, b) => a.price - b.price,
      'price-desc': (a, b) => b.price - a.price,
      rating: (a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount,
      bestselling: (a, b) => b.sold - a.sold,
      name: (a, b) => a.name.localeCompare(b.name)
    };
    const fn = hasOwn(by, name) ? by[name] : by.featured;
    return (a, b) => fn(a, b) || tie(a, b);
  }

  function sortedBy(name) {
    const c = build();
    return c.list.slice().sort(sorter(name, c.order));
  }

  function take(list, n) {
    const count = num(n, 0);
    return count > 0 ? list.slice(0, count) : list;
  }

  /* ---- Search and filter ------------------------------------------------- */

  // True when a word in `text` begins with `word`  ("cha" finds "chair", but "eco" does not find "decor").
  function startsWord(text, word) { return text.indexOf(word) === 0 || text.indexOf(' ' + word) >= 0; }

  // 0 = not a match. Every search word must be found somewhere; matches in the name count most.
  function relevance(idx, list, phrase) {
    let total = 0;
    for (let i = 0; i < list.length; i++) {
      const w = list[i];
      let s = 0;
      if (startsWord(idx.name, w)) s += 15;
      else if (w.length >= 3 && idx.name.indexOf(w) >= 0) s += 8;      // inside a word: "shelf" in "bookshelf"
      if (startsWord(idx.brand, w)) s += 4;
      if (startsWord(idx.cat, w)) s += 3;
      if (startsWord(idx.tags, w)) s += 3;
      if (idx.sku && idx.sku.indexOf(w) >= 0) s += 2;
      if (startsWord(idx.short, w)) s += 1;
      if (!s) return 0;
      total += s;
    }
    if (idx.name === phrase) total += 30;
    else if (list.length > 1 && idx.name.indexOf(phrase) >= 0) total += 10;
    return total;
  }

  function bestsellerSet(c) {
    const tagged = c.list.filter((p) => hasTag(p, 'bestseller'));
    const pick = tagged.length ? tagged : c.list.slice().sort(sorter('bestselling', c.order)).slice(0, num(conf().perPage, 12));
    const set = {};
    pick.forEach((p) => { set[p.id] = true; });
    return set;
  }

  function newSet(c) {
    let pick = c.list.filter((p) => isNew(p));
    // Nothing was added lately: show the newest ones so a "New in" page is never empty.
    if (!pick.length) pick = c.list.slice().sort(sorter('newest', c.order)).slice(0, num(conf().perPage, 12));
    const set = {};
    pick.forEach((p) => { set[p.id] = true; });
    return set;
  }

  function query(opts) {
    const o = opts || {};
    const c = build();
    let items = c.list;

    const knownBrands = {};
    c.list.forEach((p) => { if (p.brand) knownBrands[fold(p.brand)] = true; });

    const cats = toList(o.category);
    if (cats.length) items = items.filter((p) => cats.indexOf(fold(p.category)) >= 0);

    const wantedBrands = toList(o.brand, knownBrands);
    if (wantedBrands.length) items = items.filter((p) => wantedBrands.indexOf(fold(p.brand)) >= 0);

    const wantedColors = toList(o.color);
    if (wantedColors.length) {
      items = items.filter((p) => p.colors.some((col) => col && wantedColors.indexOf(fold(col.name)) >= 0));
    }

    const wantedTags = toList(o.tag);
    if (wantedTags.length) items = items.filter((p) => p.tags.some((x) => wantedTags.indexOf(fold(x)) >= 0));

    const minPrice = num(o.minPrice, null);
    if (minPrice !== null) items = items.filter((p) => p.price >= minPrice);
    const maxPrice = num(o.maxPrice, null);
    if (maxPrice !== null) items = items.filter((p) => p.price <= maxPrice);

    const minRating = num(o.minRating, null);
    if (minRating !== null && minRating > 0) items = items.filter((p) => p.rating >= minRating);

    if (truthy(o.inStock)) items = items.filter((p) => p.stock > 0);
    if (truthy(o.onSale)) items = items.filter(isOnSale);

    const filter = String(o.filter || '').toLowerCase();
    if (filter === 'sale') items = items.filter(isOnSale);
    else if (filter === 'featured') items = items.filter((p) => p.featured);
    else if (filter === 'new') { const set = newSet(c); items = items.filter((p) => set[p.id]); }
    else if (filter === 'bestsellers' || filter === 'bestseller') { const set = bestsellerSet(c); items = items.filter((p) => set[p.id]); }

    const phrase = words(o.q);
    const terms = phrase ? phrase.split(' ') : [];
    const scores = {};
    if (terms.length) {
      items = items.filter((p) => {
        const s = relevance(c.text[p.id], terms, phrase);
        scores[p.id] = s;
        return s > 0;
      });
    }

    const defaultSort = conf().defaultSort || 'featured';
    const sortName = o.sort ? String(o.sort) : defaultSort;
    const compare = sorter(sortName === 'relevance' ? 'featured' : sortName, c.order);
    // With search words and no special order asked for: best match first.
    const byRelevance = terms.length && (sortName === 'relevance' || sortName === 'featured' || !o.sort);
    items = items.slice().sort(byRelevance ? ((a, b) => scores[b.id] - scores[a.id] || compare(a, b)) : compare);

    const total = items.length;
    let perPage;
    if (o.perPage === 'all' || o.perPage === 0 || o.perPage === '0') perPage = Math.max(total, 1);
    else {
      perPage = Math.floor(num(o.perPage, 0));
      if (!(perPage > 0)) perPage = Math.floor(num(conf().perPage, 12)) || 12;
    }
    const pages = Math.max(1, Math.ceil(total / perPage));
    const page = Math.min(Math.max(1, Math.floor(num(o.page, 1)) || 1), pages);
    const start = (page - 1) * perPage;

    return { items: items.slice(start, start + perPage), total, page, pages, perPage };
  }

  /* ---- Ready-made lists -------------------------------------------------- */

  function bestsellers(n) {
    const c = build();
    const compare = sorter('bestselling', c.order);
    const list = c.list.slice().sort((a, b) =>
      (hasTag(b, 'bestseller') ? 1 : 0) - (hasTag(a, 'bestseller') ? 1 : 0) || compare(a, b));
    return take(list, n);
  }

  function featured(n) {
    const c = build();
    const list = c.list.filter((p) => p.featured).sort(sorter('bestselling', c.order));
    const count = num(n, 0);
    if (count > 0 && list.length < count) {
      // Not enough products marked as featured: fill the row with bestsellers.
      const have = {};
      list.forEach((p) => { have[p.id] = true; });
      bestsellers().forEach((p) => { if (list.length < count && !have[p.id]) list.push(p); });
    }
    return take(list, n);
  }

  function newArrivals(n) { return take(sortedBy('newest'), n); }

  function onSale(n) {
    const c = build();
    const list = c.list.filter(isOnSale).sort((a, b) =>
      price(b).percentOff - price(a).percentOff || c.order[a.id] - c.order[b.id]);
    return take(list, n);
  }

  function related(id, n) {
    const p = resolve(id);
    const count = n == null ? 4 : Math.max(0, num(n, 4));
    const c = build();
    if (!p) return bestsellers(count);
    const tags = p.tags.map(fold).filter((x) => BADGE_TAGS.indexOf(x) < 0);
    const scored = c.list.filter((x) => x.id !== p.id).map((x) => {
      let s = 0;
      if (x.category && x.category === p.category) s += 10;
      if (x.brand && x.brand === p.brand) s += 3;
      x.tags.forEach((tag) => { if (tags.indexOf(fold(tag)) >= 0) s += 2; });
      if (x.shape && x.shape === p.shape) s += 1;
      if (x.stock > 0) s += 0.5;
      return { x, s };
    });
    scored.sort((a, b) => b.s - a.s || b.x.sold - a.x.sold || c.order[a.x.id] - c.order[b.x.id]);
    return scored.slice(0, count).map((r) => r.x);
  }

  /* ---- Admin: change, remove, reset, stock -------------------------------- */

  function knownIds(c, state) {
    const ids = {};
    Object.keys(c.baseIds).forEach((id) => { ids[id] = true; });
    Object.keys(c.byId).forEach((id) => { ids[id] = true; });
    Object.keys(state.upserts).forEach((id) => { ids[id] = true; });
    return ids;
  }

  function newId(ids) {
    let max = 0;
    Object.keys(ids).forEach((id) => {
      const m = /^p(\d+)$/.exec(id);
      if (m) max = Math.max(max, Number(m[1]));
    });
    let next;
    do {
      max += 1;
      next = 'p' + String(max).padStart(3, '0');
    } while (ids[next]);
    return next;
  }

  function uniqueSlug(wanted, id, slugs) {
    const base = wanted || id;
    let slug = base, i = 2;
    while (hasOwn(slugs, slug) && slugs[slug] !== id) { slug = base + '-' + i; i += 1; }
    return slug;
  }

  // Works on a state + lookup tables without saving, so importCSV can do many rows in one go.
  function applyUpsert(product, state, ids, current, slugs) {
    const hasId = product.id != null && String(product.id).trim() !== '';
    const id = hasId ? String(product.id).trim() : newId(ids);
    const existing = hasOwn(current, id) ? current[id] : null;
    const merged = Object.assign({}, existing || {}, clone(product), { id: id });
    if (!existing && !merged.createdAt) merged.createdAt = today();
    const oldSlug = existing ? existing.slug : null;
    // A product keeps its web address (slug) when it is renamed, unless a new slug is given.
    const wanted = product.slug ? slugify(product.slug) : (existing ? existing.slug : slugify(merged.name));
    merged.slug = uniqueSlug(wanted, id, slugs);
    const saved = normalise(merged, id);
    if (oldSlug && oldSlug !== saved.slug && slugs[oldSlug] === id) delete slugs[oldSlug];
    slugs[saved.slug] = id;
    ids[id] = true;
    current[id] = saved;
    state.upserts[id] = saved;
    state.removed = state.removed.filter((x) => x !== id);
    delete state.stock[id];                       // the saved product now carries the real stock number
    return { product: saved, isNew: !existing };
  }

  function workTables() {
    const c = build();
    const state = readState();
    const current = {}, slugs = {};
    c.list.forEach((p) => { current[p.id] = p; slugs[p.slug] = p.id; });
    return { c, state, current, slugs, ids: knownIds(c, state) };
  }

  function upsert(product) {
    if (!product || typeof product !== 'object') return null;
    const w = workTables();
    const result = applyUpsert(product, w.state, w.ids, w.current, w.slugs);
    writeState(w.state);
    changed({ type: result.isNew ? 'add' : 'update', id: result.product.id });
    return clone(result.product);
  }

  function remove(id) {
    const p = get(id);
    const c = build();
    const state = readState();
    const key = p ? p.id : String(id);
    if (!p && !hasOwn(state.upserts, key)) return false;
    delete state.upserts[key];
    delete state.stock[key];
    if (c.baseIds[key] && state.removed.indexOf(key) < 0) state.removed.push(key);
    writeState(state);
    changed({ type: 'remove', id: key });
    return true;
  }

  function reset() {
    writeState({ upserts: {}, removed: [], stock: {} });
    changed({ type: 'reset' });
  }

  function isCustom() {
    const s = readState();
    return Object.keys(s.upserts).length > 0 || s.removed.length > 0 || Object.keys(s.stock).length > 0;
  }

  function adjustStock(id, delta) {
    const p = get(id);
    if (!p) return null;
    const change = Math.round(num(delta, 0));
    const next = Math.max(0, p.stock + change);
    const applied = next - p.stock;
    if (!applied) return p.stock;
    const state = readState();
    if (hasOwn(state.upserts, p.id)) {
      state.upserts[p.id].stock = next;           // an admin-edited product keeps its own number
    } else {
      const total = num(state.stock[p.id], 0) + applied;
      if (total) state.stock[p.id] = total; else delete state.stock[p.id];
    }
    writeState(state);
    changed({ type: 'stock', id: p.id, stock: next });
    return next;
  }

  /* ---- Export as a new data/products.js ----------------------------------- */

  function jsString(s) {
    return "'" + String(s)
      .replace(/\\/g, '\\\\').replace(/'/g, "\\'")
      .replace(/\r\n|\r|\n/g, '\\n').replace(/\t/g, '\\t')
      .replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029') + "'";
  }

  function jsKey(k) { return /^[A-Za-z_$][\w$]*$/.test(k) ? k : jsString(k); }

  function jsInline(v) {
    if (v === null || v === undefined) return 'null';
    if (typeof v === 'string') return jsString(v);
    if (typeof v === 'number') return isFinite(v) ? String(v) : 'null';
    if (typeof v === 'boolean') return String(v);
    if (Array.isArray(v)) return '[' + v.map(jsInline).join(', ') + ']';
    if (typeof v === 'object') {
      const keys = Object.keys(v).filter((k) => v[k] !== undefined && typeof v[k] !== 'function');
      return keys.length ? '{ ' + keys.map((k) => jsKey(k) + ': ' + jsInline(v[k])).join(', ') + ' }' : '{}';
    }
    return 'null';
  }

  // Which fields share a line in the exported file (same look as the sample data).
  const EXPORT_LINES = [
    ['id', 'slug', 'sku'], ['name', 'brand', 'category'], ['price', 'compareAt'], ['stock'],
    ['rating', 'reviewCount', 'sold'], ['createdAt', 'featured'], ['tags'], ['colors'], ['options'],
    ['optionPrices'], ['shape'], ['images'], ['short'], ['description'], ['features'], ['specs']
  ];

  function jsProduct(p) {
    const used = {};
    const lines = [];
    EXPORT_LINES.forEach((group) => {
      const parts = group.filter((k) => hasOwn(p, k) && p[k] !== undefined).map((k) => {
        used[k] = true;
        const inline = jsInline(p[k]);
        // A long list of texts (features) reads better with one entry per line.
        if (Array.isArray(p[k]) && inline.length > 110 && p[k].every((x) => typeof x === 'string')) {
          return k + ': [\n      ' + p[k].map(jsInline).join(',\n      ') + '\n    ]';
        }
        return k + ': ' + inline;
      });
      if (parts.length) lines.push(parts.join(', '));
    });
    Object.keys(p).forEach((k) => {
      if (used[k] || p[k] === undefined || typeof p[k] === 'function') return;
      lines.push(jsKey(k) + ': ' + jsInline(p[k]));
    });
    return '  {\n    ' + lines.join(',\n    ') + '\n  }';
  }

  function exportJS() {
    const list = all();
    const base = (Shop.config && Shop.config.currency && Shop.config.currency.base) || '';
    return [
      '/* ==========================================================================',
      '   PRODUCTS  -  the list of everything the shop sells.',
      '   This file was made by Admin > Products > Export on ' + today() + ' (' + list.length + ' products).',
      '   Put it in the data folder as products.js (replace the old one).',
      '   Prices are plain numbers' + (base ? ' in ' + base : '') + '. stock: 0 means sold out.',
      '   ========================================================================== */',
      'window.SHOP_DATA = window.SHOP_DATA || {};',
      'window.SHOP_DATA.products = [',
      list.map(jsProduct).join(',\n'),
      '];',
      ''
    ].join('\n');
  }

  /* ---- CSV ---------------------------------------------------------------- */

  function csvCell(v) {
    let s = String(v == null ? '' : v);
    // Text that starts with = + - @ could run as a formula in a spreadsheet: defuse it with a leading '.
    if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s;
    return /[",;\r\n\t]|^\s|\s$/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function exportCSV() {
    const rows = [CSV_COLUMNS.join(',')];
    all().forEach((p) => {
      rows.push([
        p.id, p.name, p.brand, p.category, p.price, p.compareAt == null ? '' : p.compareAt, p.stock, p.sku,
        p.short, p.description, p.tags.join('|'),
        p.colors.map((c) => (c && c.name ? c.name + ':' + (c.hex || '') : '')).filter(Boolean).join('|'),
        p.shape, p.images.join('|')
      ].map(csvCell).join(','));
    });
    return rows.join('\r\n') + '\r\n';
  }

  // A real CSV reader: quoted cells, "" for a quote, commas and line breaks inside quotes, CRLF or LF.
  function parseCSV(text, delimiter) {
    const rows = [];
    let row = [], cell = '', inQuotes = false, started = false;
    const endCell = () => { row.push(cell); cell = ''; started = false; };
    const endRow = () => { endCell(); rows.push(row); row = []; };
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQuotes) {
        if (ch === '"') {
          if (text[i + 1] === '"') { cell += '"'; i += 1; }
          else inQuotes = false;
        } else cell += ch;
        continue;
      }
      if (ch === '"' && !started) { inQuotes = true; started = true; continue; }
      if (ch === delimiter) { endCell(); continue; }
      if (ch === '\r') { if (text[i + 1] === '\n') i += 1; endRow(); continue; }
      if (ch === '\n') { endRow(); continue; }
      cell += ch;
      started = true;
    }
    if (started || cell !== '' || row.length) endRow();
    return rows;
  }

  function guessDelimiter(text) {
    const first = text.split(/\r\n|\r|\n/)[0] || '';
    const count = (ch) => first.split(ch).length - 1;
    const options = [[',', count(',')], [';', count(';')], ['\t', count('\t')]];
    options.sort((a, b) => b[1] - a[1]);
    return options[0][1] > 0 ? options[0][0] : ',';
  }

  const HEADER_ALIASES = {
    id: 'id', name: 'name', title: 'name', productname: 'name', brand: 'brand', category: 'category',
    price: 'price', compareat: 'compareAt', compareatprice: 'compareAt', oldprice: 'compareAt',
    stock: 'stock', quantity: 'stock', qty: 'stock', sku: 'sku', short: 'short', shortdescription: 'short',
    summary: 'short', description: 'description', tags: 'tags', tag: 'tags', colors: 'colors', colours: 'colors',
    color: 'colors', colour: 'colors', shape: 'shape', images: 'images', image: 'images'
  };

  // '1,299.00' or '$ 1 299' or '12,50' -> number, or NaN
  function parseNumber(text) {
    let s = String(text).replace(/[^\d.,-]/g, '');
    if (!s) return NaN;
    if (s.indexOf(',') >= 0 && s.indexOf('.') >= 0) s = s.replace(/,/g, '');
    else if (/^-?\d+,\d{1,2}$/.test(s)) s = s.replace(',', '.');
    else s = s.replace(/,/g, '');
    return Number(s);
  }

  function parseColors(text) {
    return text.split('|').map((part) => part.trim()).filter(Boolean).map((part) => {
      const i = part.lastIndexOf(':');
      const name = (i < 0 ? part : part.slice(0, i)).trim();
      const hex = i < 0 ? '' : part.slice(i + 1).trim();
      return { name: name, hex: /^#[0-9a-f]{3,8}$/i.test(hex) ? hex : '#cccccc' };
    }).filter((c) => c.name);
  }

  function splitList(text) { return text.split('|').map((x) => x.trim()).filter(Boolean); }

  function importCSV(text) {
    const result = { added: 0, updated: 0, errors: [] };
    const source = String(text == null ? '' : text).replace(/^\uFEFF/, '');
    if (!source.trim()) { result.errors.push('The file is empty.'); return result; }

    const rows = parseCSV(source, guessDelimiter(source));
    const header = (rows[0] || []).map((h) => HEADER_ALIASES[String(h).toLowerCase().replace(/[^a-z]/g, '')] || null);
    const col = {};
    header.forEach((name, i) => { if (name && !hasOwn(col, name)) col[name] = i; });
    if (!hasOwn(col, 'name') && !hasOwn(col, 'id')) {
      result.errors.push('Row 1: the first row must hold the column names (' + CSV_COLUMNS.join(', ') + ').');
      return result;
    }

    const w = workTables();
    const catBySlugOrName = {};
    w.c.cats.forEach((cat) => {
      if (!cat || !cat.slug) return;
      catBySlugOrName[fold(cat.slug)] = cat.slug;
      if (cat.name) catBySlugOrName[fold(cat.name)] = cat.slug;
    });
    let touched = false;

    for (let r = 1; r < rows.length; r++) {
      const cells = rows[r];
      const rowNo = r + 1;                                   // row 1 is the header, like in a spreadsheet
      if (!cells.some((x) => String(x).trim() !== '')) continue;
      const cell = (name) => (hasOwn(col, name) && cells[col[name]] != null ? String(cells[col[name]]).trim().replace(/^'(?=[=+\-@])/, '') : '');   // drops the ' the export puts before = + - @
      const has = (name) => cell(name) !== '';

      const id = cell('id');
      const existing = id && hasOwn(w.current, id) ? w.current[id] : null;
      const patch = {};
      const problems = [];
      if (id) patch.id = id;

      ['name', 'brand', 'sku', 'short', 'shape'].forEach((k) => { if (has(k)) patch[k] = cell(k); });
      if (has('description')) patch.description = String(cells[col.description]).replace(/\r\n|\r/g, '\n').trim().replace(/^'(?=[=+\-@])/, '');
      if (has('category')) patch.category = catBySlugOrName[fold(cell('category'))] || slugify(cell('category'));

      if (has('price')) {
        const n = parseNumber(cell('price'));
        if (isNaN(n) || n < 0) problems.push('price "' + cell('price') + '" is not a number');
        else patch.price = n;
      }
      if (has('compareAt')) {
        const n = parseNumber(cell('compareAt'));
        if (isNaN(n) || n < 0) problems.push('compareAt "' + cell('compareAt') + '" is not a number');
        else patch.compareAt = n > 0 ? n : null;
      }
      if (has('stock')) {
        const n = parseNumber(cell('stock'));
        if (isNaN(n) || n < 0) problems.push('stock "' + cell('stock') + '" is not a number');
        else patch.stock = Math.round(n);
      }
      if (has('tags')) patch.tags = cell('tags') === '-' ? [] : splitList(cell('tags'));
      if (has('colors')) patch.colors = cell('colors') === '-' ? [] : parseColors(cell('colors'));
      if (has('images')) patch.images = cell('images') === '-' ? [] : splitList(cell('images'));

      if (!existing) {
        if (!patch.name) problems.push('name is missing');
        if (!hasOwn(patch, 'price') && !problems.some((m) => m.indexOf('price') === 0)) problems.push('price is missing');
      }
      if (problems.length) {
        result.errors.push('Row ' + rowNo + ': ' + problems.join('; ') + '.');
        continue;
      }

      const done = applyUpsert(patch, w.state, w.ids, w.current, w.slugs);
      touched = true;
      if (done.isNew) result.added += 1; else result.updated += 1;
    }

    if (touched) {
      writeState(w.state);
      changed({ type: 'import', added: result.added, updated: result.updated });
    }
    return result;
  }

  /* ---- Public ------------------------------------------------------------ */

  Shop.catalog = {
    all, get, categories, category, brands, colors, priceRange, query,
    related, featured, bestsellers, newArrivals, onSale,
    price, isNew, inStock, isLowStock, badges,
    upsert, remove, reset, isCustom, exportJS, importCSV, exportCSV, adjustStock,
    refresh: function () { cache = null; }
  };

  // The saved changes moved (this page or another tab): build the list again next time.
  if (typeof Shop.on === 'function') {
    Shop.on('storage:' + STORE_KEY, function (e) {
      cache = null;
      if (e && e.source === 'remote') Shop.emit('catalog:change', { type: 'sync' });
    });
  }
})();

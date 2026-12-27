/* ==========================================================================
   REVIEWS  -  Shop.reviews
   Star ratings and written reviews for products.

   Where reviews come from:
     - the sample reviews in data/content.js (Shop.data.reviews)
     - reviews written by the visitor in this browser (saved under "reviews")
   With a real server, register 'review.add' in config.backend.endpoints and
   the new review is sent there as well.

   Public API
     Shop.reviews.list(productId, {sort})   -> [{id, productId, name, rating, title, body, date, verified, mine?}]
                                               sort: 'newest' (default) | 'oldest' | 'highest' | 'lowest'
     Shop.reviews.summary(productId)        -> {avg, count, dist: {5:n,4:n,3:n,2:n,1:n}, estimated, shown}
                                               shown     = how many review rows list() gives for this product
                                               estimated = false: avg, count and dist are counted from those
                                                           rows (shown equals count).
                                                           true: the product says it has more reviews than
                                                           there are rows (the rows are only a sample), so avg
                                                           and count come from the product's own rating /
                                                           reviewCount (plus this visitor's reviews) and dist is
                                                           worked out from them. Then shown is less than count:
                                                           say "showing {shown} of {count}".
     Shop.reviews.add(productId, {rating, title, body, name})
                                            -> Promise<{ok, message, review?}>   (never rejects)
     Shop.reviews.canReview(productId)      -> true when this browser has not reviewed the product yet
     Shop.reviews.remove(reviewId)          -> true when the review was removed. Only reviews written in this
                                               browser (the ones with mine: true) can be removed, never the
                                               sample reviews from data/content.js. Nothing is sent to a server.
   Emits 'reviews:change' with {action: 'add' | 'remove', productId, review}.

   Safe to change: the limits in RULES below and the wording of the messages.
   ========================================================================== */
(function () {
  'use strict';
  const Shop = (window.Shop = window.Shop || {});

  const KEY = 'reviews';
  const RULES = { minBody: 10, maxBody: 2000, maxTitle: 120, maxName: 60 };

  /* ---- small helpers that still work if another library is missing ------ */
  const memory = {};
  const store = {
    get: (key, fallback) => (Shop.store ? Shop.store.get(key, fallback) : (key in memory ? memory[key] : fallback)),
    set: (key, value) => { if (Shop.store) Shop.store.set(key, value); else memory[key] = value; }
  };
  const cfg = () => Shop.config || window.SHOP_CONFIG || {};
  const fill = (text, vars) => String(text).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] != null ? vars[k] : m));
  const t = (text, vars) => (Shop.i18n && Shop.i18n.t ? Shop.i18n.t(text, vars) : fill(text, vars));
  const emit = (name, detail) => { if (Shop.emit) Shop.emit(name, detail); };

  function backendCall(action, payload, localFn) {
    if (Shop.backend && Shop.backend.call) return Shop.backend.call(action, payload, localFn);
    return new Promise((resolve) => resolve(localFn(payload)));
  }

  function today() {
    const d = new Date();
    const two = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
  }

  /* Reviews can be asked for by product id or slug: always work with the id. */
  function productOf(idOrSlug) {
    return Shop.catalog && Shop.catalog.get ? Shop.catalog.get(idOrSlug) || null : null;
  }
  function productId(idOrSlug) {
    const product = productOf(idOrSlug);
    return product ? product.id : String(idOrSlug == null ? '' : idOrSlug);
  }

  function seedRows() {
    const rows = Shop.data && Array.isArray(Shop.data.reviews) ? Shop.data.reviews : (window.SHOP_DATA && window.SHOP_DATA.reviews) || [];
    return Array.isArray(rows) ? rows : [];
  }
  function visitorRows() {
    const rows = store.get(KEY, []);
    return Array.isArray(rows) ? rows.filter((r) => r && r.productId) : [];
  }

  function rowsFor(idOrSlug) {
    const id = productId(idOrSlug);
    const seed = seedRows().filter((r) => r && r.productId === id);
    const mine = visitorRows().filter((r) => r.productId === id).map((r) => Object.assign({}, r, { mine: true }));
    return mine.concat(seed);
  }

  function list(idOrSlug, opts) {
    const sort = (opts && opts.sort) || 'newest';
    const rows = rowsFor(idOrSlug).map((r) => Object.assign({}, r, { rating: clampRating(r.rating) }));
    const byDate = (a, b) => String(b.date || '').localeCompare(String(a.date || ''));
    if (sort === 'oldest') rows.sort((a, b) => -byDate(a, b));
    else if (sort === 'highest') rows.sort((a, b) => b.rating - a.rating || byDate(a, b));
    else if (sort === 'lowest') rows.sort((a, b) => a.rating - b.rating || byDate(a, b));
    else rows.sort(byDate);
    return rows;
  }

  function clampRating(value) {
    const n = Math.round(Number(value) || 0);
    return Math.min(5, Math.max(1, n));
  }

  /* When a product only has "4.6 stars from 128 reviews" and no written
     reviews, spread the 128 over 5..1 stars so the average still comes out
     at 4.6. This is only for drawing the bars. */
  function estimateDist(avg, count) {
    const dist = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    count = Math.max(0, Math.round(Number(count) || 0));
    avg = Math.min(5, Math.max(1, Number(avg) || 0));
    if (!count) return dist;
    const stars = [1, 2, 3, 4, 5];
    const meanFor = (k) => {
      const w = stars.map((s) => Math.exp(k * s));
      const total = w.reduce((a, b) => a + b, 0);
      return stars.reduce((a, s, i) => a + s * w[i], 0) / total;
    };
    let lo = -8, hi = 8;
    for (let i = 0; i < 50; i++) {
      const mid = (lo + hi) / 2;
      if (meanFor(mid) < avg) lo = mid; else hi = mid;
    }
    const k = (lo + hi) / 2;
    const weights = stars.map((s) => Math.exp(k * s));
    const total = weights.reduce((a, b) => a + b, 0);
    const exact = weights.map((w) => (w / total) * count);
    const whole = exact.map(Math.floor);
    let left = count - whole.reduce((a, b) => a + b, 0);
    exact.map((x, i) => ({ i, rest: x - whole[i] }))
      .sort((a, b) => b.rest - a.rest)
      .forEach((x) => { if (left > 0) { whole[x.i]++; left--; } });
    stars.forEach((s, i) => { dist[s] = whole[i]; });
    return dist;
  }

  function summary(idOrSlug) {
    const rows = rowsFor(idOrSlug);
    const product = productOf(idOrSlug);
    const listed = product ? Math.max(0, Math.round(Number(product.reviewCount) || 0)) : 0;
    const rated = product ? Number(product.rating) || 0 : 0;

    // The review rows cover every review the product says it has: exact numbers.
    if (rows.length && rows.length >= listed) {
      const dist = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
      let total = 0;
      rows.forEach((r) => { const s = clampRating(r.rating); dist[s]++; total += s; });
      return { avg: Math.round((total / rows.length) * 10) / 10, count: rows.length, dist, estimated: false, shown: rows.length };
    }

    // The product lists more reviews than there are rows (the rows are a sample):
    // keep the product's own rating and count so cards and the product page agree,
    // and add this visitor's own reviews on top.
    const id = productId(idOrSlug);
    const mine = id ? visitorRows().filter((r) => r.productId === id) : [];
    const count = listed + mine.length;
    let sum = rated * listed;
    mine.forEach((r) => { sum += clampRating(r.rating); });
    const avg = count ? Math.round((sum / count) * 10) / 10 : 0;
    return { avg, count, dist: estimateDist(avg, count), estimated: true, shown: rows.length };
  }

  function canReview(idOrSlug) {
    const features = cfg().features || {};
    if (features.reviews === false) return false;
    const id = productId(idOrSlug);
    if (!id) return false;
    return !visitorRows().some((r) => r.productId === id);
  }

  /* "Verified" = this visitor has an order (not cancelled) with the product in it. */
  function hasBought(id) {
    try {
      if (!Shop.orders || !Shop.orders.list) return false;
      return Shop.orders.list().some((o) => o.status !== 'cancelled' && o.status !== 'refunded' &&
        (o.items || []).some((item) => item.id === id));
    } catch (err) { return false; }
  }

  function saveRow(review) {
    const rows = visitorRows();
    if (rows.some((r) => r.id === review.id)) return;
    store.set(KEY, [review].concat(rows));
  }

  function add(idOrSlug, input) {
    const fail = (message) => Promise.resolve({ ok: false, message });
    input = input || {};
    const id = productId(idOrSlug);
    const user = Shop.auth && Shop.auth.user ? Shop.auth.user() : null;

    const rating = Number(input.rating);
    const title = String(input.title || '').trim().slice(0, RULES.maxTitle);
    const body = String(input.body || '').trim().slice(0, RULES.maxBody);
    const name = String(input.name || (user && user.name) || '').trim().slice(0, RULES.maxName);

    if (!id || (Shop.catalog && !productOf(id))) return fail(t('This product is no longer available.'));
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return fail(t('Choose a star rating from 1 to 5.'));
    if (!name) return fail(t('Please tell us your name.'));
    if (body.length < RULES.minBody) return fail(t('Please write at least {n} characters in your review.', { n: RULES.minBody }));
    if (!canReview(id)) return fail(t('You have already reviewed this product.'));

    const draft = {
      id: Shop.util && Shop.util.uid ? Shop.util.uid('rv') : 'rv' + Date.now().toString(36),
      productId: id, name, rating, title, body, date: today(), verified: hasBought(id)
    };

    let savedHere = false;
    const localFn = () => { savedHere = true; saveRow(draft); return draft; };

    return backendCall('review.add', draft, localFn).then((result) => {
      if (result && result.ok === false) return { ok: false, message: result.message || result.error || t('Your review could not be saved. Please try again.') };
      // A server answered instead of the browser: keep a copy here so the visitor sees the review at once.
      const fromServer = result && result.review ? result.review : result;
      const review = savedHere ? draft : Object.assign({}, draft, fromServer && fromServer.id ? { id: fromServer.id } : {});
      if (!savedHere) saveRow(review);
      emit('reviews:change', { action: 'add', productId: id, review });
      return { ok: true, message: t('Thank you! Your review has been added.'), review };
    }).catch((err) => ({ ok: false, message: (err && err.message) || t('Your review could not be saved. Please try again.') }));
  }

  /* Takes back a review this visitor wrote. The product can then be reviewed again. */
  function remove(reviewId) {
    const wanted = String(reviewId == null ? '' : reviewId);
    if (!wanted) return false;
    const rows = visitorRows();
    const gone = rows.find((r) => String(r.id) === wanted);
    if (!gone) return false;
    store.set(KEY, rows.filter((r) => r !== gone));
    emit('reviews:change', { action: 'remove', productId: gone.productId, review: Object.assign({}, gone) });
    return true;
  }

  Shop.reviews = { list, summary, add, canReview, remove };
})();

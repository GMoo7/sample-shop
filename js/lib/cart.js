/* ==========================================================================
   CART  -  Shop.cart
   The shopping cart: lines, quantities, discount codes, gift cards, delivery
   choice and all the money sums. Kept in the visitor's browser.

   How the total is worked out (always in this order):
     1. subtotal        = price x quantity of every line
     2. discount        = the discount code (percent of subtotal, or a fixed amount, never more than the subtotal)
     3. delivery        = the chosen delivery method (free over config.shipping.freeThreshold, or with a "shipping" code)
     4. tax             = config.tax.rate on (subtotal - discount). If config.tax.included is true the tax is
                          already inside the prices: it is shown, but not added again.
     5. payment fee     = e.g. cash-on-delivery fee
     6. gift card       = taken off last, never more than what is left to pay
     total is never below 0.
   Sums are done in whole cents so there are no rounding surprises.

   Public API
     items()  -> [{key, id, options, qty, product, unitPrice, compareAt, lineTotal, maxQty, available}]
                 (lines whose product was deleted are left out; available = false when the product
                 has sold out since it was added: such a line costs 0 and is not counted)
     count()  -> number of pieces,  isEmpty()
     add(id, qty = 1, options = {})  -> {ok, message, line}   plus, when ok: added (pieces that went in), limited
                                        (true = fewer than asked, stock ran out); when not ok: reason =
                                        'gone' (no such product) | 'soldout' | 'limit' (the cart already holds all the stock)
     setQty(key, qty)                -> {ok, message, line}      (0 removes the line)
     remove(key), clear()
     saveForLater(key), saved(), moveToCart(key) -> {ok, message, line}, removeSaved(key)
     applyCoupon(code) -> {ok, message}, removeCoupon(),
     couponUsable(couponRow) -> true when a code from the config is switched on and not expired
                  (use it before you advertise a code on a page)
     coupon() -> the code in use as {code, type, value, minSubtotal, description}, or null
     applyGiftCard(code) -> {ok, message}, removeGiftCard(), giftCard() -> {code, balance, applied} or null
     giftCardBalance(code) -> {valid, balance, total, code}   what is left on any gift card (balance) and what it
                              started with (total). Capitals do not matter. Unknown code: {valid: false, balance: 0, total: 0}
     shippingMethods() -> [{id, name, eta, price, free, basePrice, selected}], setShipping(id), shipping()
     setPaymentFee(amount)
     totals() -> {subtotal, discount, shipping, tax, fee, giftCard, total, itemCount, freeShippingRemaining,
                  couponCode, taxIncluded, couponNote, giftCardCode}
   Emits 'cart:change' with {action, id, key, qty, count}. Actions: add, qty, remove, clear, save, restore,
   coupon, giftcard, shipping, fee, sync (changed in another tab).
   Saved under: cart, cart-saved, cart-meta. Gift card spending is read from giftcards-used.

   Safe to change: the wording of the messages. Prices, codes, delivery and tax all come from
   config/store.config.js - change them there, not here.
   ========================================================================== */
(function () {
  'use strict';
  const Shop = (window.Shop = window.Shop || {});

  const KEY_LINES = 'cart';
  const KEY_SAVED = 'cart-saved';
  const KEY_META = 'cart-meta';
  const KEY_GIFT_USED = 'giftcards-used';
  const COLOR = 'Color';          // the option name used for a product's colour
  const NO_LIMIT = 9999;          // used when a product has no stock number at all

  /* ---- small helpers that still work if another library is missing ------ */
  const memory = {};
  const store = {
    get: (key, fallback) => (Shop.store ? Shop.store.get(key, fallback) : (key in memory ? memory[key] : fallback)),
    set: (key, value) => { if (Shop.store) Shop.store.set(key, value); else memory[key] = value; }
  };
  const cfg = () => Shop.config || window.SHOP_CONFIG || {};
  const fill = (text, vars) => String(text).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] != null ? vars[k] : m));
  const t = (text, vars) => (Shop.i18n && Shop.i18n.t ? Shop.i18n.t(text, vars) : fill(text, vars));
  const norm = (code) => String(code == null ? '' : code).trim().toUpperCase();

  /* Money: work in whole cents, hand back normal numbers with 2 decimals. */
  const cents = (amount) => Math.round((Number(amount) || 0) * 100);
  const amount = (c) => c / 100;
  const show = (value) => (Shop.money && Shop.money.format ? Shop.money.format(value) : (Number(value) || 0).toFixed(2));

  function changed(action, extra) {
    if (Shop.emit) Shop.emit('cart:change', Object.assign({ action, count: count() }, extra || {}));
  }

  /* ---- products ---------------------------------------------------------- */
  function getProduct(idOrSlug) {
    return Shop.catalog && Shop.catalog.get ? Shop.catalog.get(idOrSlug) || null : null;
  }

  function stockOf(product) {
    if (Shop.catalog && Shop.catalog.inStock && !Shop.catalog.inStock(product)) return 0;
    if (product.stock == null || product.stock === '') return NO_LIMIT;
    return Math.max(0, Math.floor(Number(product.stock) || 0));
  }

  function priceOf(product, options) {
    if (Shop.catalog && Shop.catalog.price) {
      const p = Shop.catalog.price(product, options) || {};
      return { price: Number(p.price) || 0, compareAt: p.compareAt != null ? Number(p.compareAt) : null };
    }
    let price = Number(product.price) || 0;
    const extras = product.optionPrices || {};
    Object.keys(options || {}).forEach((name) => { price += Number(extras[name + ':' + options[name]]) || 0; });
    return { price, compareAt: product.compareAt != null ? Number(product.compareAt) : null };
  }

  /* Tidy the chosen options. A choice that is missing or unknown becomes the
     first one, so "add to cart" from a product card still gives a full line. */
  function cleanOptions(product, options) {
    const given = {};
    Object.keys(options && typeof options === 'object' ? options : {}).forEach((name) => {
      const value = options[name];
      if (value == null || value === '') return;
      given[name.toLowerCase() === 'colour' ? 'color' : name.toLowerCase()] = { name, value: String(value) };
    });
    const out = {};
    const colors = Array.isArray(product.colors) ? product.colors.filter((c) => c && c.name) : [];
    if (colors.length) {
      const wanted = given.color ? given.color.value.toLowerCase() : '';
      out[COLOR] = (colors.find((c) => String(c.name).toLowerCase() === wanted) || colors[0]).name;
      delete given.color;
    }
    (Array.isArray(product.options) ? product.options : []).forEach((option) => {
      if (!option || !option.name) return;
      const values = Array.isArray(option.values) ? option.values.map(String) : [];
      const wanted = given[option.name.toLowerCase()];
      delete given[option.name.toLowerCase()];
      if (wanted && (!values.length || values.includes(wanted.value))) out[option.name] = wanted.value;
      else if (values.length) out[option.name] = values[0];
    });
    Object.keys(given).forEach((k) => { out[given[k].name] = given[k].value; });   // extras, e.g. a gift note
    return out;
  }

  /* One line = one product + one set of options. The key is stable:
     the same product with the same options always gives the same key. */
  function lineKey(id, options) {
    const names = Object.keys(options || {}).sort();
    return names.length ? id + '|' + names.map((n) => n + '=' + options[n]).join('|') : String(id);
  }

  const toQty = (value) => Math.max(1, Math.floor(Number(value)) || 1);

  /* ---- reading and writing the saved cart -------------------------------- */
  function readLines(key) {
    const raw = store.get(key, []);
    if (!Array.isArray(raw)) return [];
    return raw.filter((l) => l && l.id != null).map((l) => {
      const options = l.options && typeof l.options === 'object' ? l.options : {};
      return { key: l.key || lineKey(String(l.id), options), id: String(l.id), options, qty: toQty(l.qty), addedAt: l.addedAt || null };
    });
  }

  function readMeta() {
    const m = store.get(KEY_META, null) || {};
    return {
      coupon: m.coupon ? norm(m.coupon) : null,
      giftCard: m.giftCard ? norm(m.giftCard) : null,
      shipping: m.shipping || null,
      fee: Math.max(0, Number(m.fee) || 0)
    };
  }
  function writeMeta(patch) { store.set(KEY_META, Object.assign(readMeta(), patch)); }

  function buildLine(raw, product, qty, maxQty, available) {
    const p = priceOf(product, raw.options);
    const unit = cents(p.price);
    return {
      key: raw.key, id: product.id, options: Object.assign({}, raw.options), qty, product,
      unitPrice: amount(unit), compareAt: p.compareAt,
      lineTotal: available ? amount(unit * qty) : 0,
      maxQty, available
    };
  }

  /* Stock is shared by all lines of the same product (e.g. two sizes of one
     chair), so the cart can never hold more pieces than the shop has. */
  function items() {
    const rows = [];
    readLines(KEY_LINES).forEach((raw) => { const product = getProduct(raw.id); if (product) rows.push({ raw, product }); });
    const taken = {};
    rows.forEach((r) => {
      const left = Math.max(0, stockOf(r.product) - (taken[r.product.id] || 0));
      r.qty = Math.min(r.raw.qty, left);
      taken[r.product.id] = (taken[r.product.id] || 0) + r.qty;
    });
    return rows.map((r) => {
      const others = taken[r.product.id] - r.qty;
      const maxQty = Math.max(0, stockOf(r.product) - others);
      const available = r.qty > 0;
      return buildLine(r.raw, r.product, available ? r.qty : r.raw.qty, maxQty, available);
    });
  }

  function saved() {
    const out = [];
    readLines(KEY_SAVED).forEach((raw) => {
      const product = getProduct(raw.id);
      if (!product) return;
      const stock = stockOf(product);
      out.push(buildLine(raw, product, raw.qty, stock, stock > 0));
    });
    return out;
  }

  const buyable = () => items().filter((l) => l.available);
  function count() { return buyable().reduce((n, l) => n + l.qty, 0); }
  function isEmpty() { return items().length === 0; }
  const findLine = (key) => items().find((l) => l.key === key) || null;

  /* ---- changing the cart -------------------------------------------------- */
  function put(product, wantQty, options, mode) {
    const fail = (message, reason, line) => ({ ok: false, message, line: line || null, reason });
    const stock = stockOf(product);
    if (stock <= 0) return fail(t('Sorry, {name} is sold out.', { name: product.name }), 'soldout');

    const key = lineKey(product.id, options);
    const current = items();
    const mine = current.find((l) => l.key === key) || null;
    const others = current.filter((l) => l.id === product.id && l.key !== key && l.available).reduce((n, l) => n + l.qty, 0);
    const room = Math.max(0, stock - others);
    const have = mine && mine.available ? mine.qty : 0;
    const target = mode === 'set' ? wantQty : have + wantQty;
    const qty = Math.min(target, room);

    if (room <= 0 || (mode !== 'set' && qty <= have)) {
      return fail(t('You already have all {n} we have in stock in your cart.', { n: stock }), 'limit', mine);
    }

    const lines = readLines(KEY_LINES);
    const existing = lines.find((l) => l.key === key);
    if (existing) existing.qty = qty;
    else lines.push({ key, id: product.id, options, qty, addedAt: new Date().toISOString() });
    store.set(KEY_LINES, lines);

    const line = findLine(key);
    const short = qty < target;
    let message;
    if (short) message = t('Only {n} in stock. Your cart now has {n}.', { n: qty });
    else if (mode === 'set') message = t('Cart updated');
    else message = t('{name} added to your cart', { name: product.name });
    return { ok: true, message, line, added: qty - have, limited: short };
  }

  function add(id, qty, options) {
    const product = getProduct(id);
    if (!product) return { ok: false, message: t('This product is no longer available.'), line: null, reason: 'gone' };
    const result = put(product, toQty(qty == null ? 1 : qty), cleanOptions(product, options), 'add');
    if (result.ok) changed('add', { id: product.id, key: result.line.key, qty: result.added });
    return result;
  }

  function setQty(key, qty) {
    const wanted = Math.floor(Number(qty));
    if (!Number.isFinite(wanted)) return { ok: false, message: t('Enter a quantity.'), line: findLine(key) };
    if (wanted <= 0) return remove(key);
    const raw = readLines(KEY_LINES).find((l) => l.key === key);
    const product = raw ? getProduct(raw.id) : null;
    if (!raw || !product) return { ok: false, message: t('That item is not in your cart.'), line: null };
    const before = findLine(key);
    const result = put(product, wanted, raw.options, 'set');
    if (result.ok && (!before || result.line.qty !== before.qty || !before.available)) {
      changed('qty', { id: product.id, key, qty: result.line.qty });
    }
    return result;
  }

  function remove(key) {
    const lines = readLines(KEY_LINES);
    const gone = lines.find((l) => l.key === key);
    if (!gone) return { ok: false, message: t('That item is not in your cart.'), line: null };
    store.set(KEY_LINES, lines.filter((l) => l.key !== key));
    changed('remove', { id: gone.id, key, qty: 0 });
    return { ok: true, message: t('Removed from your cart'), line: null };
  }

  /* Empties the cart and forgets the discount code, gift card and payment fee.
     The delivery choice and the "saved for later" list are kept. */
  function clear() {
    store.set(KEY_LINES, []);
    writeMeta({ coupon: null, giftCard: null, fee: 0 });
    changed('clear', {});
  }

  /* ---- saved for later ---------------------------------------------------- */
  function saveForLater(key) {
    const lines = readLines(KEY_LINES);
    const line = lines.find((l) => l.key === key);
    if (!line) return { ok: false, message: t('That item is not in your cart.') };
    const later = readLines(KEY_SAVED).filter((l) => l.key !== key);
    later.unshift(line);
    store.set(KEY_SAVED, later);
    store.set(KEY_LINES, lines.filter((l) => l.key !== key));
    changed('save', { id: line.id, key });
    return { ok: true, message: t('Saved for later') };
  }

  function moveToCart(key) {
    const later = readLines(KEY_SAVED);
    const line = later.find((l) => l.key === key);
    const product = line ? getProduct(line.id) : null;
    if (!line || !product) return { ok: false, message: t('This product is no longer available.'), line: null };
    const result = put(product, line.qty, line.options, 'add');
    if (!result.ok) return result;
    store.set(KEY_SAVED, later.filter((l) => l.key !== key));
    changed('restore', { id: product.id, key: result.line.key, qty: result.added });
    return result;
  }

  function removeSaved(key) {
    const later = readLines(KEY_SAVED);
    if (!later.some((l) => l.key === key)) return { ok: false };
    store.set(KEY_SAVED, later.filter((l) => l.key !== key));
    changed('save', { key });
    return { ok: true };
  }

  /* ---- discount codes ------------------------------------------------------ */
  function findCoupon(code) {
    const wanted = norm(code);
    const list = Array.isArray(cfg().coupons) ? cfg().coupons : [];
    return (wanted && list.find((c) => c && norm(c.code) === wanted)) || null;
  }

  /* A code with expires: '2026-12-31' still works on that whole day. */
  function isExpired(expires) {
    if (!expires) return false;
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(expires));
    const end = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 23, 59, 59, 999) : new Date(expires);
    return !isNaN(end.getTime()) && Date.now() > end.getTime();
  }

  /* True for a code a page may advertise: switched on and not run out (the same rule the cart uses). */
  function couponUsable(coupon) {
    return !!(coupon && coupon.code) && coupon.active !== false && !isExpired(coupon.expires);
  }

  /* '' when the code can be used with this subtotal, otherwise the reason why not. */
  function couponProblem(coupon, subtotalCents, hasItems) {
    if (coupon.active === false) return t('That code is not valid.');
    if (isExpired(coupon.expires)) return t('This code has expired.');
    if (!hasItems) return t('Add something to your cart before using a code.');
    const min = cents(coupon.minSubtotal);
    if (subtotalCents < min) {
      return t('{code} needs a subtotal of {amount}. Add {more} more to use it.',
        { code: norm(coupon.code), amount: show(amount(min)), more: show(amount(min - subtotalCents)) });
    }
    return '';
  }

  function applyCoupon(code) {
    if (!norm(code)) return { ok: false, message: t('Enter a discount code.') };
    const found = findCoupon(code);
    if (!found) return { ok: false, message: t('That code is not valid.') };
    const lines = buyable();
    const subtotal = lines.reduce((n, l) => n + cents(l.lineTotal), 0);
    const problem = couponProblem(found, subtotal, lines.length > 0);
    if (problem) return { ok: false, message: problem };
    writeMeta({ coupon: norm(found.code) });
    changed('coupon', { code: norm(found.code) });
    const about = found.description ? ' ' + t(found.description) : '';
    return { ok: true, message: t('Code {code} applied.', { code: norm(found.code) }) + about };
  }

  function removeCoupon() {
    if (!readMeta().coupon) return { ok: true };
    writeMeta({ coupon: null });
    changed('coupon', { code: null });
    return { ok: true };
  }

  /* ---- gift cards ----------------------------------------------------------- */
  function findGiftCard(code) {
    const wanted = norm(code);
    const list = Array.isArray(cfg().giftCards) ? cfg().giftCards : [];
    return (wanted && list.find((g) => g && norm(g.code) === wanted)) || null;
  }

  /* What is left on a card = its balance in the settings minus what earlier orders used. */
  function giftBalanceCents(card) {
    const used = store.get(KEY_GIFT_USED, {}) || {};
    return Math.max(0, cents(card.balance) - cents(used[norm(card.code)]));
  }

  /* For a "check my balance" box: works for any card, applied to the cart or not. */
  function giftCardBalance(code) {
    const card = findGiftCard(code);
    if (!card) return { valid: false, balance: 0, total: 0, code: norm(code) };
    return { valid: true, balance: amount(giftBalanceCents(card)), total: amount(Math.max(0, cents(card.balance))), code: norm(card.code) };
  }

  function applyGiftCard(code) {
    if (!norm(code)) return { ok: false, message: t('Enter a gift card code.') };
    const card = findGiftCard(code);
    if (!card) return { ok: false, message: t('That gift card code is not valid.') };
    const balance = giftBalanceCents(card);
    if (balance <= 0) return { ok: false, message: t('This gift card has no balance left.') };
    writeMeta({ giftCard: norm(card.code) });
    changed('giftcard', { code: norm(card.code) });
    return { ok: true, message: t('Gift card applied. Balance: {amount}', { amount: show(amount(balance)) }) };
  }

  function removeGiftCard() {
    if (!readMeta().giftCard) return { ok: true };
    writeMeta({ giftCard: null });
    changed('giftcard', { code: null });
    return { ok: true };
  }

  /* ---- the sums --------------------------------------------------------------- */
  function compute() {
    const lines = buyable();
    const meta = readMeta();
    const settings = cfg();
    const hasItems = lines.length > 0;

    // 1. subtotal
    const subtotal = lines.reduce((n, l) => n + cents(l.lineTotal), 0);
    const itemCount = lines.reduce((n, l) => n + l.qty, 0);

    // 2. discount code (dropped, with a note, when the cart no longer qualifies)
    let coupon = meta.coupon ? findCoupon(meta.coupon) : null;
    let couponNote = '';
    if (coupon) {
      couponNote = couponProblem(coupon, subtotal, hasItems);
      if (couponNote) coupon = null;
    }
    let discount = 0;
    if (coupon && coupon.type === 'percent') {
      const percent = Math.min(100, Math.max(0, Number(coupon.value) || 0));
      discount = Math.round((subtotal * percent) / 100);
    } else if (coupon && coupon.type === 'fixed') {
      discount = Math.min(subtotal, Math.max(0, cents(coupon.value)));
    }
    const afterDiscount = subtotal - discount;

    // 3. delivery
    const ship = settings.shipping || {};
    const threshold = cents(ship.freeThreshold);
    const list = Array.isArray(ship.methods) ? ship.methods.filter((m) => m && m.id) : [];
    const anyFlagged = list.some((m) => m.freeOverThreshold);
    const freeCode = !!coupon && coupon.type === 'shipping';
    const overThreshold = hasItems && threshold > 0 && afterDiscount >= threshold;
    const methods = list.map((m, index) => {
      const base = Math.max(0, cents(m.price));
      const standard = anyFlagged ? !!m.freeOverThreshold : index === 0;   // the method a "shipping" code makes free
      const free = (m.freeOverThreshold && overThreshold) || (freeCode && standard);
      return { id: m.id, name: m.name || m.id, eta: m.eta || '', priceCents: free ? 0 : base, baseCents: base };
    });
    const selected = methods.find((m) => m.id === meta.shipping) || methods[0] || null;
    const shipping = hasItems && selected ? selected.priceCents : 0;
    let freeShippingRemaining = 0;
    if (threshold > 0 && anyFlagged && !freeCode) freeShippingRemaining = Math.max(0, threshold - afterDiscount);

    // 4. tax
    const taxSettings = settings.tax || {};
    const rate = Math.max(0, Number(taxSettings.rate) || 0);
    const taxIncluded = !!taxSettings.included;
    const tax = taxIncluded ? Math.round(afterDiscount - afterDiscount / (1 + rate)) : Math.round(afterDiscount * rate);

    // 5. payment fee
    const fee = hasItems ? cents(meta.fee) : 0;

    // 6. gift card, last
    const beforeGift = afterDiscount + shipping + (taxIncluded ? 0 : tax) + fee;
    const card = meta.giftCard ? findGiftCard(meta.giftCard) : null;
    const cardBalance = card ? giftBalanceCents(card) : 0;
    const giftCard = Math.min(cardBalance, beforeGift);
    const total = Math.max(0, beforeGift - giftCard);

    return {
      coupon, methods, selected, card, cardBalance,
      totals: {
        subtotal: amount(subtotal), discount: amount(discount), shipping: amount(shipping), tax: amount(tax),
        fee: amount(fee), giftCard: amount(giftCard), total: amount(total), itemCount,
        freeShippingRemaining: amount(freeShippingRemaining),
        couponCode: coupon ? norm(coupon.code) : null, taxIncluded,
        couponNote, giftCardCode: card ? norm(card.code) : null
      }
    };
  }

  function totals() { return compute().totals; }

  function coupon() {
    const c = compute().coupon;
    return c ? Object.assign({}, c, { code: norm(c.code) }) : null;
  }

  function giftCard() {
    const state = compute();
    if (!state.card) return null;
    return { code: norm(state.card.code), balance: amount(state.cardBalance), applied: state.totals.giftCard };
  }

  /* ---- delivery choice -------------------------------------------------------- */
  const publicMethod = (m, selected) => ({
    id: m.id, name: m.name, eta: m.eta, price: amount(m.priceCents), free: m.priceCents === 0,
    basePrice: amount(m.baseCents), selected: !!selected && selected.id === m.id
  });

  function shippingMethods() {
    const state = compute();
    return state.methods.map((m) => publicMethod(m, state.selected));
  }

  function shipping() {
    const state = compute();
    return state.selected ? publicMethod(state.selected, state.selected) : null;
  }

  function setShipping(id) {
    const state = compute();
    if (!state.methods.some((m) => m.id === id)) return { ok: false, message: t('That delivery option is not available.') };
    const wasSelected = !!state.selected && state.selected.id === id;
    if (readMeta().shipping !== id) writeMeta({ shipping: id });
    if (!wasSelected) changed('shipping', { id });      // no event when nothing really changed
    return { ok: true };
  }

  function setPaymentFee(value) {
    const next = amount(Math.max(0, cents(value)));
    if (next === readMeta().fee) return;
    writeMeta({ fee: next });
    changed('fee', { amount: next });
  }

  /* Another browser tab changed the cart: tell this page so it can redraw. */
  if (Shop.on) {
    [KEY_LINES, KEY_SAVED, KEY_META].forEach((key) => {
      Shop.on('storage:' + key, (e) => { if (e && e.source === 'remote') changed('sync', {}); });
    });
  }

  Shop.cart = {
    items, count, isEmpty, add, setQty, remove, clear,
    saveForLater, saved, moveToCart, removeSaved,
    applyCoupon, removeCoupon, coupon, couponUsable, applyGiftCard, removeGiftCard, giftCard, giftCardBalance,
    shippingMethods, setShipping, shipping, setPaymentFee, totals
  };
})();

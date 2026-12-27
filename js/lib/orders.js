/* ==========================================================================
   ORDERS  -  Shop.orders
   Turns the cart into an order, keeps the list of orders and gives the
   numbers for the admin dashboard.

   Out of the box orders are saved in the visitor's browser (under "orders").
   For a real shop, send them to your server: config.backend.endpoints['order.place']
   (or Shop.backend.on('order.place', fn)). You can also get every order as a
   WhatsApp message or email without any server: fill in config.orderNotify.

   Public API
     place({contact: {email, phone, name}, shippingAddress, billingAddress, shippingMethod, paymentMethod, notes})
         -> Promise<order>. Rejects with an Error (err.message is ready to show; err.code says what kind:
            'empty', 'login', 'invalid' (+ err.field), 'payment', 'busy'). On a rejection the cart is untouched.
            - A gift card that pays for everything: no paymentMethod is needed, no payment fee is charged and
              the order gets payment.method 'giftcard' (label 'Gift card').
              A free order (a 100% code with free delivery) needs none either:
              payment.method 'none' (label 'No payment needed'), reference 'FREE-<number>'.
            - Store pickup (a delivery method with id 'pickup' or pickup: true): shippingAddress is saved as null.
            - Once the payment is taken the order is never lost: if it cannot be sent on to your server or
              your own code fails after saving, the order is still saved here and gets order.syncError.
     list()            -> the logged-in customer's orders, or the orders made in this browser as a guest
     get(id)           -> one order or null,   all() -> every order (admin),   find(id, email) -> for "track my order"
     setStatus(id, status, note?) -> the changed order or null
     cancel(id)        -> Promise<order>; rejects with an Error when the order can no longer be cancelled
     canCancel(orderOrId) -> true while the order can still be cancelled (pending, paid or processing)
     reorder(id)       -> {added, missing, addedItems, missingItems, lines, reduced}
                          added / missing = how many products went into the cart / are gone (deleted or sold out),
                          addedItems / missingItems = their names,
                          lines = one row per product: {id, name, requested, added, reason?}  (added = pieces put in the cart)
                            reason: 'stock' (fewer than asked, that is all there is), 'limit' (none: the cart already
                            holds all the stock - this is NOT counted as missing), 'soldout' or 'gone' (missing)
                          reduced = true when any product got fewer pieces than asked because of stock
     statuses()        -> [{id, label, tone}]   tone: warning | info | success | danger | neutral
     notifyLinks(order)-> {whatsapp, email}   links that open WhatsApp / an email with the order written out (or null)
     summaryText(order)-> the order as plain text
     stats(days = 30)  -> {revenue, count, countAll, average, byStatus, byDay: [{date, total, count}],
                           topProducts: [{id, name, qty, revenue}], period: {days, from, to, all}}
                          Every number is about the same period: the last `days` days, today included.
                          stats(0) or stats('all') = all time.
                          count / average / revenue / topProducts leave out cancelled and refunded orders;
                          countAll and byStatus count every order of the period.
                          period.from and period.to are days like '2026-12-25'. For all time the period starts
                          on the day of the first order (byDay then lists at most the last 10 years).
     seedSample()      -> makes 12 sample orders for the admin panel (marked sample: true); returns how many
     clearSample()     -> removes them again; returns how many
   Emits 'orders:change' with {action: 'place' | 'status' | 'cancel' | 'seed' | 'clear-sample', order}.

   An order looks like:
     {id: 'NK-10001', number, createdAt, status, items: [{id, name, sku, options, qty, unitPrice, lineTotal, shape, color, image}],
      totals, contact, shippingAddress, billingAddress, shippingMethod: {id, name, eta},
      payment: {method, label, last4, reference, brand?}, notes, userId, history: [{status, at, note}],
      currency: 'USD', currencyRate, baseCurrency}
   All amounts are in the shop's base currency. The order keeps its own copy of
   names and prices, so it still shows correctly if a product is changed or deleted later.
   currency / currencyRate = what the customer was looking at. To show an old order the way
   they saw it:  Shop.money.format(order.totals.total, {code: order.currency, rate: order.currencyRate})

   The letters in front of the order number are  orderPrefix  in the store section of
   config/store.config.js ('NK' -> NK-10001). Without that line they come from the
   shop name's initials ("Nook & Co." -> NC).

   Safe to change: FIRST_NUMBER, the status labels, the wording of messages and of summaryText.
   ========================================================================== */
(function () {
  'use strict';
  const Shop = (window.Shop = window.Shop || {});

  const KEY = 'orders';
  const KEY_GIFT_USED = 'giftcards-used';
  const FIRST_NUMBER = 10000;                    // the first order gets FIRST_NUMBER + 1
  const STATUSES = [
    { id: 'pending',    label: 'Pending',    tone: 'warning' },
    { id: 'paid',       label: 'Paid',       tone: 'info' },
    { id: 'processing', label: 'Processing', tone: 'info' },
    { id: 'shipped',    label: 'Shipped',    tone: 'info' },
    { id: 'delivered',  label: 'Delivered',  tone: 'success' },
    { id: 'cancelled',  label: 'Cancelled',  tone: 'danger' },
    { id: 'refunded',   label: 'Refunded',   tone: 'neutral' }
  ];
  const CAN_CANCEL = ['pending', 'paid', 'processing'];
  const NOT_SOLD = ['cancelled', 'refunded'];
  const ADDRESS_FIELDS = ['label', 'name', 'line1', 'line2', 'city', 'region', 'postal', 'country', 'phone'];

  /* ---- small helpers that still work if another library is missing ------ */
  const memory = {};
  const store = {
    get: (key, fallback) => (Shop.store ? Shop.store.get(key, fallback) : (key in memory ? memory[key] : fallback)),
    set: (key, value) => { if (Shop.store) Shop.store.set(key, value); else memory[key] = value; }
  };
  const cfg = () => Shop.config || window.SHOP_CONFIG || {};
  const fill = (text, vars) => String(text).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] != null ? vars[k] : m));
  const t = (text, vars) => (Shop.i18n && Shop.i18n.t ? Shop.i18n.t(text, vars) : fill(text, vars));
  const emit = (action, order) => { if (Shop.emit) Shop.emit('orders:change', { action, order: order || null }); };
  const clean = (value) => String(value == null ? '' : value).trim();
  const lower = (value) => clean(value).toLowerCase();
  const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
  const copy = (value) => (value == null ? value : JSON.parse(JSON.stringify(value)));
  const cents = (value) => Math.round((Number(value) || 0) * 100);
  const amount = (c) => c / 100;
  const currentUser = () => (Shop.auth && Shop.auth.user ? Shop.auth.user() : null);

  /* rate: the exchange rate saved on an order, so an old order reads the way the customer saw it */
  function money(value, code, rate) {
    if (Shop.money && Shop.money.format) {
      const opts = code ? { code } : {};
      if (code && Number(rate) > 0) opts.rate = Number(rate);
      return Shop.money.format(value, opts);
    }
    return (Number(value) || 0).toFixed(2);
  }

  function fail(message, code, field) {
    const err = new Error(message);
    err.code = code;
    if (field) err.field = field;
    return err;
  }

  function backendCall(action, payload, localFn) {
    if (Shop.backend && Shop.backend.call) return Shop.backend.call(action, payload, localFn);
    return new Promise((resolve) => resolve(localFn(payload)));
  }

  /* ---- reading and saving ---------------------------------------------------- */
  function readAll() {
    const list = store.get(KEY, []);
    return Array.isArray(list) ? list.filter((o) => o && o.id) : [];
  }
  const newestFirst = (a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')) || (Number(b.number) || 0) - (Number(a.number) || 0);

  function saveOrder(order) {
    const list = readAll().filter((o) => o.id !== order.id);
    list.unshift(order);
    store.set(KEY, list);
  }

  const cleanId = (id) => clean(id).replace(/^#/, '').toUpperCase();

  function all() { return readAll().sort(newestFirst); }

  function get(id) {
    const wanted = cleanId(id);
    return (wanted && readAll().find((o) => cleanId(o.id) === wanted)) || null;
  }

  function list() {
    const me = currentUser();
    const mail = me ? lower(me.email) : '';
    return all().filter((o) => {
      if (o.sample) return false;
      if (!me) return !o.userId;                                             // guest: what this browser ordered as a guest
      return o.userId === me.id || (!!mail && lower(o.contact && o.contact.email) === mail);
    });
  }

  function find(id, email) {
    const order = get(id);
    const mail = lower(email);
    if (!order || !mail) return null;
    return lower(order.contact && order.contact.email) === mail ? order : null;
  }

  function statuses() { return STATUSES.map((s) => ({ id: s.id, label: t(s.label), tone: s.tone })); }
  const statusLabel = (id) => { const s = STATUSES.find((x) => x.id === id); return s ? t(s.label) : String(id || ''); };

  /* ---- order number ------------------------------------------------------------ */
  function prefix() {
    const settings = cfg().store || {};
    const custom = clean(settings.orderPrefix).replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    if (custom) return custom;
    const words = clean(settings.name).split(/[^A-Za-z0-9]+/).filter(Boolean);
    const letters = words.length > 1 ? words.slice(0, 3).map((w) => w[0]).join('') : (words[0] || '').slice(0, 2);
    return (letters || 'OR').toUpperCase();
  }
  const nextNumber = (orders) => orders.reduce((max, o) => Math.max(max, Number(o.number) || 0), FIRST_NUMBER) + 1;

  /* ---- building the order from the cart ------------------------------------------ */
  function cleanAddress(input) {
    if (!input || typeof input !== 'object') return null;
    const out = {};
    ADDRESS_FIELDS.forEach((field) => { out[field] = clean(input[field]); });
    return ADDRESS_FIELDS.some((field) => field !== 'label' && out[field]) ? out : null;
  }

  function itemFrom(line) {
    const product = line.product || {};
    const colors = Array.isArray(product.colors) ? product.colors.filter(Boolean) : [];
    const chosen = line.options && line.options.Color ? colors.find((c) => c.name === line.options.Color) : null;
    const swatch = chosen || colors[0] || null;
    return {
      id: line.id, name: product.name || String(line.id), sku: product.sku || '',
      options: Object.assign({}, line.options), qty: line.qty,
      unitPrice: line.unitPrice, lineTotal: line.lineTotal,
      shape: product.shape || '', color: swatch ? swatch.hex : null,
      image: Array.isArray(product.images) && product.images.length ? product.images[0] : null
    };
  }

  const idOf = (value) => clean(value && typeof value === 'object' ? value.id : value);

  /* True when the gift card on the cart pays for everything (with this delivery
     method and without a payment fee). Only looks; changes nothing in the cart. */
  function giftCardCovers(shipId) {
    try {
      const card = Shop.cart.giftCard ? Shop.cart.giftCard() : null;
      if (!card) return false;
      const totals = Shop.cart.totals();
      const methods = Shop.cart.shippingMethods ? Shop.cart.shippingMethods() : [];
      const method = methods.find((m) => m.id === shipId) || null;
      const delivery = method ? cents(method.price) : cents(totals.shipping);
      const toPay = cents(totals.subtotal) - cents(totals.discount) + delivery + (totals.taxIncluded ? 0 : cents(totals.tax));
      return toPay > 0 && cents(card.balance) >= toPay;
    } catch (err) { return false; }
  }

  /* True when there is nothing to pay even without a gift card (for example a 100% code with free delivery). */
  function nothingToPay(shipId) {
    try {
      const totals = Shop.cart.totals();
      const methods = Shop.cart.shippingMethods ? Shop.cart.shippingMethods() : [];
      const method = methods.find((m) => m.id === shipId) || null;
      const delivery = method ? cents(method.price) : cents(totals.shipping);
      const toPay = cents(totals.subtotal) - cents(totals.discount) + delivery + (totals.taxIncluded ? 0 : cents(totals.tax));
      return toPay <= 0;
    } catch (err) { return false; }
  }

  function buildDraft(input) {
    if (!Shop.cart || !Shop.cart.items) throw fail(t('The cart is not available. Please reload the page.'), 'empty');
    const lines = Shop.cart.items().filter((l) => l.available !== false && l.qty > 0);
    if (!lines.length) throw fail(t('Your cart is empty.'), 'empty');

    const me = currentUser();
    const features = cfg().features || {};
    if (!me && features.guestCheckout === false) throw fail(t('Please log in to place your order.'), 'login');

    // delivery
    const shipId = idOf(input.shippingMethod) || (Shop.cart.shipping() || {}).id || '';
    const shipRows = (cfg().shipping && Array.isArray(cfg().shipping.methods)) ? cfg().shipping.methods : [];
    const shipRow = shipRows.find((m) => m && m.id === shipId) || null;
    if (shipRows.length && !shipRow) throw fail(t('Please choose a delivery option.'), 'invalid', 'shippingMethod');
    const needsAddress = !(shipRow && (shipRow.pickup === true || shipRow.id === 'pickup'));

    // payment (none is needed when a gift card pays for everything)
    const payId = idOf(input.paymentMethod);
    const payRows = Array.isArray(cfg().payments) ? cfg().payments : [];
    const pay = Shop.payments && Shop.payments.get ? Shop.payments.get(payId) : payRows.find((m) => m && m.id === payId);
    let giftPaid = giftCardCovers(shipId);
    let free = !giftPaid && nothingToPay(shipId);           // a free order needs no payment method either
    if (!pay && !giftPaid && !free) throw fail(t('Please choose a payment method.'), 'invalid', 'paymentMethod');

    // who and where (a pickup order has no delivery address, whatever was typed)
    const typedAddress = cleanAddress(input.shippingAddress);
    const shippingAddress = needsAddress ? typedAddress : null;
    const billingAddress = cleanAddress(input.billingAddress) || shippingAddress;
    const given = input.contact || {};
    const contact = {
      name: clean(given.name) || (typedAddress && typedAddress.name) || (me && me.name) || '',
      email: lower(given.email) || (me ? lower(me.email) : ''),
      phone: clean(given.phone) || (typedAddress && typedAddress.phone) || ''
    };
    if (!isEmail(contact.email)) throw fail(t('Please enter a valid email address.'), 'invalid', 'email');
    if (!contact.name) throw fail(t('Please enter your name.'), 'invalid', 'name');
    if (needsAddress) {
      const a = shippingAddress || {};
      if (!a.line1) throw fail(t('Please enter your delivery address.'), 'invalid', 'line1');
      if (!a.city) throw fail(t('Please enter your city.'), 'invalid', 'city');
      if (!a.country) throw fail(t('Please choose your country.'), 'invalid', 'country');
    }

    // Everything is fine: make the cart match the choices, then take its numbers.
    if (shipId && Shop.cart.setShipping) Shop.cart.setShipping(shipId);
    const setFee = (value) => { if (Shop.cart.setPaymentFee) Shop.cart.setPaymentFee(value); };
    setFee(giftPaid || free ? 0 : Number(pay.fee) || 0);            // nothing is paid on delivery, so no fee for it either
    let totals = copy(Shop.cart.totals());
    if (giftPaid && !(totals.total <= 0 && totals.giftCard > 0)) {
      // The card does not cover it after all (should not happen): pay the usual way.
      if (!pay) throw fail(t('Please choose a payment method.'), 'invalid', 'paymentMethod');
      giftPaid = false;
      setFee(Number(pay.fee) || 0);
      totals = copy(Shop.cart.totals());
    }
    if (free && totals.total > 0) {
      // Something is left to pay after all (should not happen): pay the usual way.
      if (!pay) throw fail(t('Please choose a payment method.'), 'invalid', 'paymentMethod');
      free = false;
      setFee(Number(pay.fee) || 0);
      totals = copy(Shop.cart.totals());
    }
    const payment = giftPaid
      ? { method: 'giftcard', label: t('Gift card'), last4: null, reference: null }
      : free ? { method: 'none', label: t('No payment needed'), last4: null, reference: null }
      : { method: pay.id, label: pay.label || pay.name || pay.id, last4: null, reference: null };
    const method = Shop.cart.shipping() || shipRow || {};
    const currency = Shop.money && Shop.money.current ? Shop.money.current() || {} : {};
    const base = (cfg().currency && cfg().currency.base) || currency.code || '';
    const now = new Date().toISOString();
    const number = nextNumber(readAll());

    return {
      id: prefix() + '-' + number, number, createdAt: now, status: 'pending',
      items: lines.map(itemFrom), totals, contact, shippingAddress, billingAddress,
      shippingMethod: { id: method.id || shipId, name: method.name || shipId, eta: method.eta || '' },
      payment,
      notes: clean(input.notes).slice(0, 1000),
      userId: me ? me.id : null,
      history: [{ status: 'pending', at: now, note: t('Order placed') }],
      currency: currency.code || base, currencyRate: Number(currency.rate) || 1, baseCurrency: base
    };
  }

  /* ---- stock and gift cards ------------------------------------------------------- */
  function moveStock(order, direction) {
    if (!Shop.catalog || !Shop.catalog.adjustStock) return;
    (order.items || []).forEach((item) => {
      try { Shop.catalog.adjustStock(item.id, direction * item.qty); } catch (err) { /* product was deleted */ }
    });
  }

  /* direction +1 = the order used the gift card, -1 = give the money back to the card */
  function moveGiftCard(order, direction) {
    const code = order.totals && order.totals.giftCardCode;
    const used = order.totals ? cents(order.totals.giftCard) : 0;
    if (!code || used <= 0) return;
    const book = Object.assign({}, store.get(KEY_GIFT_USED, {}) || {});
    book[code] = amount(Math.max(0, cents(book[code]) + direction * used));
    store.set(KEY_GIFT_USED, book);
  }

  /* Changes the status and keeps stock and gift cards right: a cancelled or
     refunded order gives its pieces (and gift card money) back, once. */
  function applyStatus(order, status, note) {
    const wasSold = !NOT_SOLD.includes(order.status);
    const isSold = !NOT_SOLD.includes(status);
    order.status = status;
    order.history = (order.history || []).concat({ status, at: new Date().toISOString(), note: clean(note) });
    if (wasSold && !isSold && !order.returned) {
      if (order.stockLowered) moveStock(order, +1);
      if (!order.sample) moveGiftCard(order, -1);
      order.returned = true;
    } else if (!wasSold && isSold && order.returned) {
      if (order.stockLowered) moveStock(order, -1);
      if (!order.sample) moveGiftCard(order, +1);
      order.returned = false;
    }
    return order;
  }

  /* ---- placing an order -------------------------------------------------------------- */
  let placing = false;

  function takePayment(draft) {
    if (draft.totals.total <= 0) {                           // a gift card paid for everything, or the order is free
      return Promise.resolve({ ok: true, paid: true, reference: (draft.totals.giftCard > 0 ? 'GIFT-' : 'FREE-') + draft.number });
    }
    if (!Shop.payments || !Shop.payments.pay) return Promise.resolve({ ok: true, paid: false, reference: null });
    return Shop.payments.pay(draft.payment.method, copy(draft));
  }

  function place(input) {
    if (placing) return Promise.reject(fail(t('Your order is already being placed. Please wait a moment.'), 'busy'));
    let order;
    try { order = buildDraft(input || {}); } catch (err) { return Promise.reject(err); }
    placing = true;

    const work = Promise.resolve().then(() => takePayment(order)).then((paid) => {
      if (!paid || !paid.ok) throw fail((paid && paid.message) || t('The payment did not go through. Please try again.'), 'payment');
      order.payment.last4 = paid.last4 || null;
      order.payment.reference = paid.reference || null;
      if (paid.brand) order.payment.brand = paid.brand;
      if (paid.paid !== false) {
        order.status = 'paid';
        order.history.push({ status: 'paid', at: new Date().toISOString(), note: t('Payment received') });
      }

      let savedHere = false;
      const localFn = () => {
        const others = readAll();
        if (others.some((x) => x.id === order.id)) {         // another tab took this number meanwhile
          order.number = nextNumber(others);
          order.id = prefix() + '-' + order.number;
        }
        order.stockLowered = !!(Shop.catalog && Shop.catalog.adjustStock);
        saveOrder(order);
        savedHere = true;
        return order;
      };

      return backendCall('order.place', order, localFn).then((result) => {
        if (!savedHere) {
          // A server took the order. Use its number if it gave one, and keep a copy here for the customer.
          const remote = result && typeof result === 'object' ? (result.order || result) : {};
          ['id', 'number', 'status', 'createdAt'].forEach((k) => { if (remote[k]) order[k] = remote[k]; });
          saveOrder(order);
        }
      }, (err) => {
        // The payment went through but the order could not be sent on - to a server, or by the
        // owner's own code after it had already saved the order here. Never lose a paid order and
        // never let the customer pay twice: keep it in this browser and say so, so the
        // confirmation page can warn the customer. The order then finishes the normal way.
        order.syncError = (err && err.message) || 'not sent';
        order.history.push({ status: order.status, at: new Date().toISOString(), note: t('The order could not be sent to the shop automatically.') });
        saveOrder(order);
      }).then(() => {
        if (order.stockLowered) moveStock(order, -1);
        moveGiftCard(order, +1);
        if (Shop.cart.clear) Shop.cart.clear();
        emit('place', copy(order));
        return copy(order);
      });
    });

    return work.then((result) => { placing = false; return result; }, (err) => { placing = false; throw err; });
  }

  /* ---- changing an order ------------------------------------------------------------- */
  function setStatus(id, status, note) {
    const order = get(id);
    if (!order || !STATUSES.some((s) => s.id === status)) return null;
    if (order.status === status && !clean(note)) return order;
    applyStatus(order, status, note);
    saveOrder(order);
    emit('status', copy(order));
    return order;
  }

  function cancel(id) {
    const order = get(id);
    if (!order) return Promise.reject(fail(t('We could not find that order.'), 'invalid'));
    if (!CAN_CANCEL.includes(order.status)) {
      return Promise.reject(fail(t('This order can no longer be cancelled. Please contact us for help.'), 'invalid'));
    }
    const doCancel = () => {
      const fresh = get(order.id) || order;
      if (fresh.status !== 'cancelled') {
        applyStatus(fresh, 'cancelled', t('Cancelled by the customer'));
        saveOrder(fresh);
      }
      return fresh;
    };
    let cancelledHere = false;
    const localFn = () => { cancelledHere = true; return doCancel(); };
    return backendCall('order.cancel', { id: order.id, email: order.contact && order.contact.email }, localFn).then(() => {
      const done = cancelledHere ? get(order.id) : doCancel();
      emit('cancel', copy(done));
      return copy(done);
    });
  }

  function canCancel(orderOrId) {
    const order = orderOrId && typeof orderOrId === 'object' ? orderOrId : get(orderOrId);
    return !!order && CAN_CANCEL.includes(order.status);
  }

  /* Why the cart did not take a product: 'gone' (deleted), 'soldout', or 'limit'
     (it is in stock, but the cart already holds every piece there is). */
  function whyNot(item, outcome) {
    if (outcome && outcome.reason) return outcome.reason;
    const product = Shop.catalog && Shop.catalog.get ? Shop.catalog.get(item.id) : null;
    if (!product) return 'gone';
    const inStock = Shop.catalog.inStock ? Shop.catalog.inStock(product) : !(Number(product.stock) <= 0);
    return inStock ? 'limit' : 'soldout';
  }

  function reorder(id) {
    const order = get(id);
    const result = { added: 0, missing: 0, addedItems: [], missingItems: [], lines: [], reduced: false };
    if (!order || !Shop.cart || !Shop.cart.add) return result;
    (order.items || []).forEach((item) => {
      const requested = Math.max(1, Math.floor(Number(item.qty)) || 1);
      const outcome = Shop.cart.add(item.id, requested, item.options) || {};
      const line = { id: item.id, name: item.name, requested, added: 0 };
      if (outcome.ok) {
        const pieces = Number(outcome.added);
        line.added = Number.isFinite(pieces) ? Math.max(0, Math.min(requested, pieces)) : requested;
        if (line.added < requested) { line.reason = 'stock'; result.reduced = true; }
        result.added++;
        result.addedItems.push(item.name);
      } else {
        line.reason = whyNot(item, outcome);
        if (line.reason === 'limit') result.reduced = true;       // still sold, the cart is just full of it
        else { result.missing++; result.missingItems.push(item.name); }
      }
      result.lines.push(line);
    });
    return result;
  }

  /* ---- the order as text, and links to send it ---------------------------------------- */
  function dateText(iso) {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso || '');
    const two = (n) => String(n).padStart(2, '0');
    const day = Shop.util && Shop.util.formatDate ? Shop.util.formatDate(iso) : d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
    return day + ' ' + two(d.getHours()) + ':' + two(d.getMinutes());
  }

  function addressLines(a) {
    if (!a) return [];
    return [a.name, a.line1, a.line2, [a.city, a.region, a.postal].filter(Boolean).join(', '), a.country, a.phone].filter(Boolean);
  }

  function summaryText(order) {
    if (!order) return '';
    const totals = order.totals || {};
    const cash = (value) => money(value, order.currency, order.currencyRate);
    const taxLabel = (cfg().tax && cfg().tax.label) || 'Tax';
    const storeName = (cfg().store && cfg().store.name) || '';
    const out = [];

    out.push((storeName ? storeName + ' - ' : '') + t('Order {id}', { id: order.id }));
    out.push(t('Placed') + ': ' + dateText(order.createdAt));
    out.push(t('Status') + ': ' + statusLabel(order.status));
    out.push('');
    out.push(t('Items').toUpperCase());
    (order.items || []).forEach((item) => {
      const options = Object.keys(item.options || {}).map((name) => name + ': ' + item.options[name]).join(', ');
      out.push(item.qty + ' x ' + item.name + (options ? ' (' + options + ')' : '') + ' - ' + cash(item.lineTotal));
    });
    out.push('');
    out.push(t('Subtotal') + ': ' + cash(totals.subtotal));
    if (totals.discount > 0) out.push(t('Discount') + (totals.couponCode ? ' (' + totals.couponCode + ')' : '') + ': -' + cash(totals.discount));
    const shipName = order.shippingMethod && order.shippingMethod.name ? ' (' + order.shippingMethod.name + ')' : '';
    out.push(t('Delivery') + shipName + ': ' + (totals.shipping > 0 ? cash(totals.shipping) : t('Free')));
    if (totals.tax > 0) out.push(t(taxLabel) + (totals.taxIncluded ? ' (' + t('included in prices') + ')' : '') + ': ' + cash(totals.tax));
    if (totals.fee > 0) out.push(t('Payment fee') + ': ' + cash(totals.fee));
    if (totals.giftCard > 0) out.push(t('Gift card') + ': -' + cash(totals.giftCard));
    out.push(t('Total').toUpperCase() + ': ' + cash(totals.total));

    const contact = order.contact || {};
    out.push('');
    out.push(t('Customer').toUpperCase());
    [contact.name, contact.email, contact.phone].filter(Boolean).forEach((line) => out.push(line));

    const ship = addressLines(order.shippingAddress);
    if (ship.length) {
      out.push('');
      out.push(t('Deliver to').toUpperCase());
      ship.forEach((line) => out.push(line));
    }
    const bill = addressLines(order.billingAddress);
    if (bill.length && bill.join('|') !== ship.join('|')) {
      out.push('');
      out.push(t('Billing address').toUpperCase());
      bill.forEach((line) => out.push(line));
    }

    const payment = order.payment || {};
    out.push('');
    out.push(t('Payment').toUpperCase());
    out.push([
      payment.label || payment.method,
      payment.last4 ? t('card ending {last4}', { last4: payment.last4 }) : '',
      payment.reference ? t('reference {ref}', { ref: payment.reference }) : ''
    ].filter(Boolean).join(', '));

    if (order.notes) {
      out.push('');
      out.push(t('Notes').toUpperCase());
      out.push(order.notes);
    }
    return out.join('\n');
  }

  function notifyLinks(order) {
    const links = { whatsapp: null, email: null };
    if (!order) return links;
    const notify = cfg().orderNotify || {};
    const text = summaryText(order);
    const phone = String(notify.whatsapp == null ? '' : notify.whatsapp).replace(/\D/g, '');
    if (phone) links.whatsapp = 'https://wa.me/' + phone + '?text=' + encodeURIComponent(text);
    const mail = clean(notify.email);
    if (isEmail(mail)) {
      const storeName = (cfg().store && cfg().store.name) || '';
      const subject = t('New order {id}', { id: order.id }) + (storeName ? ' - ' + storeName : '');
      links.email = 'mailto:' + mail + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(text.replace(/\n/g, '\r\n'));
    }
    return links;
  }

  /* ---- numbers for the dashboard --------------------------------------------------------- */
  function dayKey(date) {
    const two = (n) => String(n).padStart(2, '0');
    return date.getFullYear() + '-' + two(date.getMonth() + 1) + '-' + two(date.getDate());
  }

  const MAX_CHART_DAYS = 3660;      // "all time" draws at most the last 10 years, one row per day

  /* days: 30 = the last 30 days with today. 0 or 'all' = all time. */
  function stats(days) {
    const allTime = days === 0 || days === '0' || lower(days) === 'all';
    const span = Math.max(1, Math.floor(Number(days)) || 30);
    const orders = readAll();
    const byStatus = {};
    STATUSES.forEach((s) => { byStatus[s.id] = 0; });

    const now = new Date();
    const midnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const dayOf = (order) => { const d = new Date(order.createdAt); return isNaN(d.getTime()) ? null : midnight(d); };

    // the period: first and last day
    let first = midnight(now), last = midnight(now);
    if (allTime) {
      orders.forEach((order) => {
        const d = dayOf(order);
        if (d && d < first) first = d;
        if (d && d > last) last = d;
      });
    } else {
      first = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (span - 1));
    }

    // one row per day (for "all time" at most the last MAX_CHART_DAYS days)
    const dayIndex = {};
    const byDay = [];
    for (let d = last, n = 0; d >= first && n < MAX_CHART_DAYS; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1), n++) {
      const row = { date: dayKey(d), total: 0, count: 0, cents: 0 };
      dayIndex[row.date] = row;
      byDay.push(row);
    }
    byDay.reverse();

    let revenue = 0, sold = 0, countAll = 0;
    const products = {};
    orders.forEach((order) => {
      const created = dayOf(order);
      const row = created ? dayIndex[dayKey(created)] : null;
      if (!allTime && !row) return;                              // outside the period
      countAll++;
      byStatus[order.status] = (byStatus[order.status] || 0) + 1;
      if (NOT_SOLD.includes(order.status)) return;
      const total = cents(order.totals && order.totals.total);
      revenue += total;
      sold++;
      if (row) { row.cents += total; row.count++; }
      (order.items || []).forEach((item) => {
        const p = products[item.id] || (products[item.id] = { id: item.id, name: item.name, qty: 0, cents: 0 });
        p.qty += Number(item.qty) || 0;
        p.cents += cents(item.lineTotal);
      });
    });

    byDay.forEach((row) => { row.total = amount(row.cents); delete row.cents; });
    const topProducts = Object.keys(products).map((id) => products[id])
      .sort((a, b) => b.cents - a.cents || b.qty - a.qty)
      .slice(0, 10)
      .map((p) => ({ id: p.id, name: p.name, qty: p.qty, revenue: amount(p.cents) }));

    return {
      revenue: amount(revenue), count: sold, countAll,
      average: sold ? amount(Math.round(revenue / sold)) : 0,
      byStatus, byDay, topProducts,
      period: { days: Math.round((last - first) / 86400000) + 1, from: dayKey(first), to: dayKey(last), all: allTime }
    };
  }

  /* ---- sample orders for the admin panel -------------------------------------------------- */
  const SAMPLE_PEOPLE = [
    ['Ava Morgan', 'Portland'], ['Liam Chen', 'Austin'], ['Sofia Rossi', 'Milan'], ['Noah Williams', 'Leeds'],
    ['Zara Ahmed', 'Lahore'], ['Ethan Brooks', 'Toronto'], ['Mia Fischer', 'Berlin'], ['Omar Haddad', 'Dubai'],
    ['Chloe Martin', 'Lyon'], ['Lucas Silva', 'Sydney'], ['Hana Sato', 'Seattle'], ['Daniel Kim', 'Chicago']
  ];
  /* [days ago, status] - newest are still open, older ones are finished */
  const SAMPLE_PLAN = [
    [0, 'pending'], [1, 'paid'], [2, 'processing'], [3, 'processing'], [5, 'shipped'], [7, 'shipped'],
    [9, 'delivered'], [12, 'delivered'], [16, 'delivered'], [20, 'cancelled'], [24, 'delivered'], [28, 'refunded']
  ];
  const HOUR = 3600000;

  /* The same "random" numbers every time, so the sample orders always look alike. */
  function seededRandom(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let x = Math.imul(a ^ (a >>> 15), 1 | a);
      x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
  }

  function sampleHistory(status, start, now) {
    const steps = {
      pending: ['pending'], paid: ['pending', 'paid'], processing: ['pending', 'paid', 'processing'],
      shipped: ['pending', 'paid', 'processing', 'shipped'],
      delivered: ['pending', 'paid', 'processing', 'shipped', 'delivered'],
      cancelled: ['pending', 'paid', 'cancelled'],
      refunded: ['pending', 'paid', 'processing', 'shipped', 'delivered', 'refunded']
    }[status] || ['pending'];
    const after = { pending: 0, paid: 0.1, processing: 20, shipped: 44, delivered: 96, cancelled: 26, refunded: 150 };
    return steps.map((s) => ({ status: s, at: new Date(Math.min(now, start + after[s] * HOUR)).toISOString(), note: '' }));
  }

  function clearSampleQuiet() {
    const orders = readAll();
    const kept = orders.filter((o) => !o.sample);
    if (kept.length !== orders.length) store.set(KEY, kept);
    return orders.length - kept.length;
  }

  function clearSample() {
    const removed = clearSampleQuiet();
    if (removed) emit('clear-sample', null);
    return removed;
  }

  function seedSample() {
    const products = Shop.catalog && Shop.catalog.all ? (Shop.catalog.all() || []).filter((p) => p && p.id) : [];
    if (!products.length) return 0;
    clearSampleQuiet();

    const settings = cfg();
    const rand = seededRandom(20261);
    const pick = (list) => list[Math.floor(rand() * list.length)];
    const shipRows = (settings.shipping && Array.isArray(settings.shipping.methods) && settings.shipping.methods.length)
      ? settings.shipping.methods : [{ id: 'standard', name: 'Standard delivery', price: 0, eta: '' }];
    const payRows = (Array.isArray(settings.payments) && settings.payments.length) ? settings.payments : [{ id: 'card', name: 'Card' }];
    const countries = (settings.shipping && Array.isArray(settings.shipping.countries) && settings.shipping.countries.length)
      ? settings.shipping.countries : [''];
    const threshold = cents(settings.shipping && settings.shipping.freeThreshold);
    const rate = Math.max(0, Number(settings.tax && settings.tax.rate) || 0);
    const taxIncluded = !!(settings.tax && settings.tax.included);
    const base = (settings.currency && settings.currency.base) || '';
    const now = Date.now();
    const existing = readAll();
    let number = nextNumber(existing);

    const made = SAMPLE_PLAN.slice().reverse().map(([daysAgo, status], index) => {       // oldest first, so numbers go up with time
      const person = SAMPLE_PEOPLE[index % SAMPLE_PEOPLE.length];
      const start = now - daysAgo * 24 * HOUR - (1 + Math.floor(rand() * 3)) * HOUR;

      const chosen = [];
      const wanted = 1 + Math.floor(rand() * Math.min(3, products.length));
      while (chosen.length < wanted) { const p = pick(products); if (!chosen.includes(p)) chosen.push(p); }
      const items = chosen.map((product) => {
        const options = {};
        if (Array.isArray(product.colors) && product.colors.length) options.Color = pick(product.colors).name;
        (product.options || []).forEach((o) => { if (o && o.name && Array.isArray(o.values) && o.values.length) options[o.name] = pick(o.values); });
        const priced = Shop.catalog.price ? Shop.catalog.price(product, options) : { price: product.price };
        const unit = cents(priced && priced.price);
        const qty = rand() < 0.3 ? 2 : 1;
        const swatch = (product.colors || []).find((c) => c && c.name === options.Color) || null;
        return {
          id: product.id, name: product.name, sku: product.sku || '', options, qty,
          unitPrice: amount(unit), lineTotal: amount(unit * qty), shape: product.shape || '',
          color: swatch ? swatch.hex : null, image: Array.isArray(product.images) && product.images.length ? product.images[0] : null
        };
      });

      const subtotal = items.reduce((n, item) => n + cents(item.lineTotal), 0);
      const shipRow = shipRows[index % shipRows.length];
      const shipFree = !!shipRow.freeOverThreshold && threshold > 0 && subtotal >= threshold;
      const shipping = shipFree ? 0 : Math.max(0, cents(shipRow.price));
      const tax = taxIncluded ? Math.round(subtotal - subtotal / (1 + rate)) : Math.round(subtotal * rate);
      // an order that is still "pending" waits for its money, so give it a pay-later method when there is one
      const payLater = payRows.find((m) => m.id === 'bank' || m.id === 'cod');
      const payRow = status === 'pending' && payLater ? payLater : payRows[index % payRows.length];
      const fee = Math.max(0, cents(payRow.fee));
      const total = subtotal + shipping + (taxIncluded ? 0 : tax) + fee;
      const isCard = payRow.id === 'card';
      const mail = person[0].toLowerCase().replace(/[^a-z]+/g, '.') + '@example.com';

      const order = {
        id: prefix() + '-' + number, number, createdAt: new Date(start).toISOString(), status,
        items,
        totals: {
          subtotal: amount(subtotal), discount: 0, shipping: amount(shipping), tax: amount(tax), fee: amount(fee),
          giftCard: 0, total: amount(total), itemCount: items.reduce((n, item) => n + item.qty, 0),
          freeShippingRemaining: 0, couponCode: null, taxIncluded, couponNote: '', giftCardCode: null
        },
        contact: { name: person[0], email: mail, phone: '+1 555 01' + String(10 + index) },
        shippingAddress: {
          label: 'Home', name: person[0], line1: (10 + index * 7) + ' Sample Street', line2: '', city: person[1],
          region: '', postal: String(10000 + index * 731), country: countries[index % countries.length], phone: ''
        },
        shippingMethod: { id: shipRow.id, name: shipRow.name || shipRow.id, eta: shipRow.eta || '' },
        payment: {
          method: payRow.id, label: payRow.name || payRow.id, last4: isCard ? '4242' : null,
          reference: 'PAY-SAMPLE' + String(index + 1).padStart(2, '0')
        },
        notes: index % 5 === 2 ? 'Please leave the parcel with a neighbour if nobody is home.' : '',
        userId: null, history: sampleHistory(status, start, now),
        currency: base, currencyRate: 1, baseCurrency: base,
        sample: true, stockLowered: false, returned: NOT_SOLD.includes(status)
      };
      order.billingAddress = copy(order.shippingAddress);
      number++;
      return order;
    });

    store.set(KEY, made.reverse().concat(existing));
    emit('seed', null);
    return made.length;
  }

  Shop.orders = {
    place, list, get, all, find, setStatus, cancel, canCancel, reorder, statuses,
    notifyLinks, summaryText, stats, seedSample, clearSample
  };
})();

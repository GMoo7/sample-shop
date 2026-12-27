/* ==========================================================================
   ANALYTICS  -  a small notebook of what visitors do (page views, searches,
   add to cart, purchases). Out of the box nothing leaves the browser.

   Shop.analytics
     track(name, props)   write down an event, e.g. track('signup', {plan: 'free'})
                          -> the event, or null when nothing was written down
     events()             the last 200 events [{name, props, at, page}]
     on(fn)               call fn(event) for every new event; returns a function that stops it
     clear()              empty the notebook   (extra)
     enabled()            false when the visitor said no to cookies (then nothing is written down)
     consent()            'accepted' | 'declined' | 'unanswered' | 'off'   ('off' = the cookie notice is switched off)

   THE COOKIE NOTICE DECIDES WHAT HAPPENS (config features.cookieBanner + the visitor's answer)
     visitor declined            nothing at all: no event is kept, nothing goes to dataLayer,
                                 no on() listener runs, and what was kept before is thrown away
     visitor accepted,           everything works and the events are saved in the browser
       or the notice is off
     notice on, no answer yet    events are kept only until the page is closed (nothing is saved).
                                 They are saved once the visitor accepts, and dropped if they decline.
                                 dataLayer and on() listeners still get them: if your law wants a clear
                                 yes first, start your listener with
                                     if (Shop.analytics.consent() !== 'accepted') return;

   Written down automatically:
     page_view          every page
     search             a search (Shop.search.addRecent, or ?q= in the address)
     add_to_cart        something was added to the cart
     remove_from_cart   something was taken out
     cart_change        any other cart change (coupon, delivery choice ...)
     purchase           an order was placed {id, total, currency, items}

   ADDING GOOGLE ANALYTICS, A META PIXEL OR SIMILAR LATER
     1. Paste the snippet they give you into the <head> of your pages
        (the same lines on every .html file).
     2. Google Tag Manager / gtag creates `window.dataLayer`. When that list
        exists every event above is pushed to it by itself as
        {event: 'add_to_cart', ...props} - nothing more to do.
     3. For any other tool add a few lines in the marked spot at the very
        bottom of this file, for example:
            Shop.analytics.on(function (e) {
              if (window.fbq && e.name === 'purchase') fbq('track', 'Purchase', { value: e.props.total, currency: e.props.currency });
            });
     Remember to ask visitors for consent first where the law requires it
     (the cookie banner saves the answer under the storage key 'cookie-consent';
     see the table above for what this file does with it).

   Set debug: true in config/store.config.js to see every event in the browser console.

   Safe to change: MAX_EVENTS, and the marked spot at the bottom.
   ========================================================================== */
(function () {
  'use strict';

  const Shop = window.Shop = window.Shop || {};

  const MAX_EVENTS = 200;
  const STORE_KEY = 'analytics';
  const CONSENT_KEY = 'cookie-consent';
  const listeners = [];
  let unsaved = [];           // events not (yet) saved: no answer to the cookie notice, or storage.js is not loaded

  /* ---- what the visitor said about cookies -------------------------------- */
  function consent() {
    let answer = null;
    try { answer = Shop.store ? Shop.store.get(CONSENT_KEY, null) : null; } catch (e) { answer = null; }
    if (answer === 'declined') return 'declined';
    const features = (Shop.config && Shop.config.features) || {};
    if (features.cookieBanner === false) return 'off';
    return answer === 'accepted' ? 'accepted' : 'unanswered';
  }
  function enabled() { return consent() !== 'declined'; }
  const maySave = () => { const c = consent(); return !!Shop.store && (c === 'accepted' || c === 'off'); };

  function read() {
    let list = null;
    try { list = Shop.store ? Shop.store.get(STORE_KEY, []) : []; } catch (e) { list = []; }
    return Array.isArray(list) ? list : [];
  }

  function write(list) {
    try { Shop.store.set(STORE_KEY, list); return true; } catch (e) { return false; }
  }

  /* Saved events plus the ones only kept in memory, oldest first. */
  const everything = () => read().concat(unsaved).slice(-MAX_EVENTS);

  function plain(props) {
    if (!props || typeof props !== 'object') return {};
    try { return JSON.parse(JSON.stringify(props)); } catch (e) { return {}; }
  }

  function track(name, props) {
    if (!name || !enabled()) return null;
    const event = {
      name: String(name),
      props: plain(props),
      at: new Date().toISOString(),
      page: Shop.page || ''
    };
    unsaved.push(event);
    if (maySave()) { if (write(everything())) unsaved = []; }
    if (unsaved.length > MAX_EVENTS) unsaved = unsaved.slice(-MAX_EVENTS);

    try {
      if (Array.isArray(window.dataLayer)) window.dataLayer.push(Object.assign({ event: event.name }, event.props));
    } catch (e) { /* a broken tag manager must not break the shop */ }

    if (Shop.config && Shop.config.debug) console.log('[shop] analytics:', event.name, event.props);

    listeners.slice().forEach((fn) => {
      try { fn(event); } catch (err) { console.error('[shop] analytics listener failed', err); }
    });
    return event;
  }

  function events() { return enabled() ? everything() : []; }

  function on(fn) {
    if (typeof fn !== 'function') return function () {};
    listeners.push(fn);
    return function () {
      const i = listeners.indexOf(fn);
      if (i >= 0) listeners.splice(i, 1);
    };
  }

  function clear() {
    unsaved = [];
    try { if (Shop.store && Shop.store.get(STORE_KEY, null) !== null) Shop.store.remove(STORE_KEY); } catch (e) { /* ignore */ }
  }

  /* The visitor answered the cookie notice (here or in another tab):
     yes -> save what was kept in memory;  no -> throw everything away. */
  function consentChanged() {
    const now = consent();
    if (now === 'declined') clear();
    else if (unsaved.length && maySave() && write(everything())) unsaved = [];
  }

  Shop.analytics = { track, events, on, clear, enabled, consent };

  if (!enabled()) clear();          // declined on an earlier visit: keep nothing from before either

  /* ---- Things written down automatically --------------------------------- */

  if (typeof Shop.on !== 'function') return;

  Shop.on('cookie:consent', consentChanged);                 // sent by layout.js when a button of the notice is pressed
  Shop.on('storage:' + CONSENT_KEY, consentChanged);         // the answer was saved (also from another tab)

  const actionOf = (d) => String((d && (d.action || d.type)) || '').toLowerCase();
  const safe = (fn, fallback) => { try { return fn(); } catch (e) { return fallback; } };

  // -- Searches (each one only once per page view)
  const searched = {};
  function trackSearch(q, source) {
    const text = String(q == null ? '' : q).trim();
    const key = text.toLowerCase();
    if (!text || searched[key]) return;
    searched[key] = true;
    let results;
    try { results = Shop.catalog ? Shop.catalog.query({ q: text, perPage: 1 }).total : undefined; } catch (e) { results = undefined; }
    track('search', { q: text, results: results, source: source });
  }
  Shop.on('search', function (d) { trackSearch(d && d.q, 'box'); });

  // -- Cart
  let cartCount = null;
  const readCartCount = () => safe(() => (Shop.cart && Shop.cart.count ? Number(Shop.cart.count()) || 0 : null), null);

  Shop.on('cart:change', function (d) {
    const before = cartCount;
    const now = readCartCount();
    cartCount = now;
    const action = actionOf(d);
    const props = {};
    if (d && typeof d === 'object') {
      ['id', 'key', 'qty', 'options', 'code'].forEach((k) => { if (d[k] !== undefined) props[k] = d[k]; });
      const product = d.product || (d.line && d.line.product) || (d.id && Shop.catalog ? safe(() => Shop.catalog.get(d.id), null) : null);
      if (d.line && props.id === undefined && d.line.id !== undefined) props.id = d.line.id;
      if (d.line && props.qty === undefined && d.line.qty !== undefined) props.qty = d.line.qty;
      if (product) { props.name = product.name; props.price = product.price; if (props.id === undefined) props.id = product.id; }
    }
    if (now !== null) props.cartCount = now;

    let name = 'cart_change';
    if (action === 'add') name = 'add_to_cart';
    else if (action === 'remove') name = 'remove_from_cart';
    else if (!action && before !== null && now !== null) {
      // The cart did not say what happened: work it out from the number of items.
      if (now > before) { name = 'add_to_cart'; if (props.qty === undefined) props.qty = now - before; }
      else if (now < before) { name = 'remove_from_cart'; if (props.qty === undefined) props.qty = before - now; }
    }
    if (action && name === 'cart_change') props.action = action;
    track(name, props);
  });

  // -- Purchases
  const knownOrders = {};
  let ordersLoaded = false;
  const allOrders = () => safe(() => (Shop.orders && Shop.orders.all ? Shop.orders.all() : []), []) || [];

  function purchase(order) {
    if (!order || order.id == null || knownOrders[order.id] === 'tracked') return;
    knownOrders[order.id] = 'tracked';
    const totals = order.totals || {};
    track('purchase', {
      id: order.id,
      total: Number(totals.total) || 0,
      subtotal: Number(totals.subtotal) || 0,
      shipping: Number(totals.shipping) || 0,
      tax: Number(totals.tax) || 0,
      discount: Number(totals.discount) || 0,
      currency: (Shop.config && Shop.config.currency && Shop.config.currency.base) || order.currency || '',
      coupon: totals.couponCode || '',
      items: (Array.isArray(order.items) ? order.items : []).map((i) => ({ id: i.id, name: i.name, qty: i.qty, price: i.unitPrice }))
    });
  }

  Shop.on('orders:change', function (d) {
    const action = actionOf(d);
    const order = d && typeof d === 'object' ? (d.order || (d.id && d.items ? d : null)) : null;
    const placed = /^(place|placed|create|created|new|add|added)$/.test(action);
    if (order && (placed || (!action && ordersLoaded && !knownOrders[order.id]))) {
      purchase(order);
      return;
    }
    if (action) return;                           // a status change, a cancel ...: not a purchase
    // No details given: a single order we have not seen before is a new purchase.
    if (!ordersLoaded) return;
    const fresh = allOrders().filter((o) => o && o.id != null && !knownOrders[o.id]);
    fresh.forEach((o) => { knownOrders[o.id] = 'seen'; });
    if (fresh.length === 1) { knownOrders[fresh[0].id] = 'new'; purchase(fresh[0]); }
  });

  // -- Page view (and the starting numbers for the two checks above)
  Shop.on('ready', function () {
    cartCount = readCartCount();
    allOrders().forEach((o) => { if (o && o.id != null && !knownOrders[o.id]) knownOrders[o.id] = 'seen'; });
    ordersLoaded = true;

    const loc = window.location || {};
    const file = String(loc.pathname || '').split('/').pop() || 'index.html';
    track('page_view', {
      page: Shop.page || '',
      path: file + String(loc.search || '').replace(/([?&](?:email|token|next|password)=)[^&#]*/gi, '$1...'),   // never record an email or a token
      title: document.title || '',
      referrer: document.referrer || ''
    });
    const q = Shop.util && Shop.util.param ? Shop.util.param('q') : null;
    if (q) trackSearch(q, 'address');
  });

  /* ---- ADD YOUR OWN TRACKING BELOW THIS LINE ------------------------------
     Example:
       Shop.analytics.on(function (e) { console.log(e.name, e.props); });
     ------------------------------------------------------------------------ */

})();

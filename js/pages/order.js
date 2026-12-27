/* ==========================================================================
   ORDER PAGE  (order.html?id=ORDER-NUMBER)
   Shows one order in full: items, progress, delivery and billing address,
   payment, totals. From here the customer can reorder, cancel (while that is
   still allowed), open the invoice, track the parcel or ask for help.

   Who may see it: the signed-in customer who placed the order, a guest for
   the orders made in this same browser, and the shop admin. Everybody else
   gets a "not found" message (the same one for a wrong number, so order
   numbers cannot be guessed).

   Safe to change: the wording, FLOW (the steps of the progress list) and
   STEP_TITLES. CAN_CANCEL must stay the same as in js/lib/orders.js.
   ========================================================================== */
(function () {
  'use strict';

  const FLOW = ['pending', 'paid', 'processing', 'shipped', 'delivered'];       // the normal life of an order
  const STEP_TITLES = { pending: 'Order placed', paid: 'Payment received', processing: 'Being prepared', shipped: 'Shipped', delivered: 'Delivered' };
  const CAN_CANCEL = ['pending', 'paid', 'processing'];
  const PAY_ICONS = { card: 'credit-card', paypal: 'wallet', cod: 'cash', bank: 'bank' };

  Shop.ready(function () {
    const { esc, qs, param, url, formatDate, sum } = Shop.util;
    const t = Shop.i18n.t;
    const C = Shop.components;
    const icon = Shop.icon;
    const toast = Shop.ui.toast;

    const box = qs('[data-order]');
    const crumbs = qs('[data-order-crumbs]');
    if (!box) return;
    const wantedId = param('id');

    /* ---- which order, and may this visitor see it? -------------------------------- */
    function findOrder() {
      const order = wantedId ? Shop.orders.get(wantedId) : null;
      if (!order) return null;
      if (Shop.auth.isAdmin()) return order;
      // list() = the signed-in customer's orders, or this browser's guest orders
      return Shop.orders.list().some(function (o) { return o.id === order.id; }) ? order : null;
    }

    /* ---- money ---------------------------------------------------------------------
       Every amount in an order is saved in the shop's base currency, and the order
       also remembers the currency the customer paid in and the rate of that day
       (see js/lib/orders.js). This page shows the order in THAT currency at THAT
       rate, so the totals always match what the customer saw at checkout and what
       is on the invoice, even if rates or the visitor's currency change later.
       If the currency was removed from the config, the active one is used instead. */
    function orderMoney(order) {
      const cur = Shop.money.list().find(function (c) { return c.code === order.currency; });
      if (!cur) return function (n) { return Shop.money.format(n); };
      const saved = Number(order.currencyRate) > 0 ? Number(order.currencyRate) : cur.rate;
      return function (n) { return Shop.money.format((Number(n) || 0) * (saved / cur.rate), { code: cur.code }); };
    }

    /* ---- small helpers ---------------------------------------------------------------- */
    function dateTime(iso) {
      const d = new Date(iso);
      if (isNaN(d.getTime())) return String(iso || '');
      let time = '';
      try { time = d.toLocaleTimeString(Shop.i18n.lang(), { hour: '2-digit', minute: '2-digit' }); }
      catch (err) { time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); }
      return formatDate(d) + ', ' + C.ltrText(time);   // "10:00 AM" keeps its order in a right-to-left language
    }

    const optionsText = (options) => Shop.components.optionsText(options);   // same wording as the cart

    /* C.bdi / C.ltr: a Latin address or a phone number keeps its order inside a right-to-left page. */
    function addressHtml(a) {
      const lines = [a.line1, a.line2, [a.city, a.region, a.postal].filter(Boolean).join(', '), a.country, a.phone].filter(Boolean);
      return '<address class="order-address">' +
        (a.name ? '<span class="order-address__name">' + C.bdi(esc(a.name)) + '</span><br>' : '') +
        lines.map((line) => (line === a.phone ? C.ltr(esc(line)) : C.bdi(esc(line)))).join('<br>') + '</address>';
    }
    const sameAddress = (a, b) => !!a && !!b &&
      ['name', 'line1', 'line2', 'city', 'region', 'postal', 'country'].every((k) => String(a[k] || '') === String(b[k] || ''));

    /* Collected from the shop instead of delivered? Same rule as js/lib/orders.js:
       the delivery method has `pickup: true` in the config, or its id is "pickup". */
    function isPickup(order) {
      const id = order.shippingMethod && order.shippingMethod.id;
      const row = ((Shop.config.shipping && Shop.config.shipping.methods) || []).find((m) => m.id === id);
      return id === 'pickup' || !!(row && row.pickup === true);
    }

    const statusLabel = function (id) {
      const s = Shop.orders.statuses().find((x) => x.id === id);
      return s ? s.label : String(id || '');
    };

    function paymentState(order) {
      if (order.status === 'cancelled') return t('Cancelled');
      if (order.status === 'refunded') return t('Refunded');
      if (order.status === 'pending') return t('Awaiting payment');
      return t('Paid');
    }

    /* ---- the steps of the progress list -------------------------------------------------
       A normal order shows all five steps (the ones still to come are grey).
       A cancelled or refunded order shows what really happened, in order. */
    function steps(order) {
      const history = Array.isArray(order.history) ? order.history : [];
      if (FLOW.indexOf(order.status) < 0) {
        return history.map(function (h, i) {
          return { title: STEP_TITLES[h.status] ? t(STEP_TITLES[h.status]) : statusLabel(h.status), at: h.at, notes: [h.note], state: i === history.length - 1 ? 'current' : 'done' };
        });
      }
      const reached = FLOW.indexOf(order.status);
      return FLOW.map(function (status, i) {
        const entries = history.filter((h) => h.status === status);
        return {
          title: t(STEP_TITLES[status]), at: entries.length ? entries[0].at : null,
          notes: entries.map((h) => h.note), state: i < reached ? 'done' : (i === reached ? 'current' : 'todo')
        };
      });
    }

    function timelineHtml(order) {
      return '<ol class="timeline">' + steps(order).map(function (step) {
        const notes = step.notes.filter((n, i, all) => n && n !== step.title && all.indexOf(n) === i);
        return '<li class="timeline__item' + (step.state === 'done' ? ' is-done' : step.state === 'current' ? ' is-current' : '') + '"' +
          (step.state === 'current' ? ' aria-current="step"' : '') + '>' +
          '<span class="timeline__title">' + esc(step.title) + '</span>' +
          (step.at ? '<span class="timeline__meta">' + esc(dateTime(step.at)) + '</span>' : '') +
          notes.map((n) => '<span class="timeline__text">' + esc(n) + '</span>').join('') + '</li>';
      }).join('') + '</ol>';
    }

    /* ---- items: drawn from what the order saved, so they still show after a product changes ---- */
    function itemsHtml(order, money) {
      return (order.items || []).map(function (item) {
        const live = Shop.catalog.get(item.id);                    // still sold? then the name links to it
        const href = live ? C.productUrl(live) : '';
        const stub = { id: item.id, name: item.name, shape: item.shape, images: item.image ? [item.image] : [], colors: [] };
        const img = C.productImage(stub, { color: item.color || undefined, size: 112, className: 'cart-line__img', alt: '' });
        const opts = optionsText(item.options);
        const qty = Number(item.qty) || 1;
        return '<div class="cart-line cart-line--readonly">' +
          (href ? '<a class="cart-line__media" href="' + esc(href) + '" tabindex="-1" aria-hidden="true">' + img + '</a>' : '<span class="cart-line__media">' + img + '</span>') +
          '<div class="cart-line__info">' +
          (href ? '<a class="cart-line__name" href="' + esc(href) + '">' + esc(item.name) + '</a>' : '<span class="cart-line__name">' + esc(item.name) + '</span>') +
          (opts ? '<p class="cart-line__options">' + esc(opts) + '</p>' : '') +
          '<p class="cart-line__unit">' + esc(money(item.unitPrice)) + ' <span class="cart-line__each">' + esc(t('each')) + '</span></p>' +
          (item.sku ? '<p class="order-items__sku">' + esc(t('SKU')) + ' ' + esc(item.sku) + '</p>' : '') + '</div>' +
          '<div class="cart-line__qty"><span class="cart-line__count">' + esc(t('Qty {n}', { n: qty })) + '</span></div>' +
          '<div class="cart-line__total">' + esc(money(item.lineTotal != null ? item.lineTotal : item.unitPrice * qty)) + '</div></div>';
      }).join('');
    }

    function totalsHtml(order, money) {
      const tt = order.totals || {};
      const count = sum(order.items || [], (i) => Number(i.qty) || 0);
      const taxLabel = (Shop.config.tax && Shop.config.tax.label) || 'Tax';
      const row = (label, value, cls) => '<div class="summary__row' + (cls ? ' ' + cls : '') + '"><span>' + label + '</span><span>' + value + '</span></div>';
      let html = '<section class="summary" aria-labelledby="order-total-title"><h2 class="summary__title" id="order-total-title">' + esc(t('Order total')) + '</h2>';
      html += row(esc(count === 1 ? t('Subtotal (1 item)') : t('Subtotal ({n} items)', { n: count })), esc(money(tt.subtotal)));
      if (Number(tt.discount) > 0) {
        html += row(esc(t('Discount')) + (tt.couponCode ? ' <span class="summary__code">' + esc(tt.couponCode) + '</span>' : ''),
          C.ltr('&minus;' + esc(money(tt.discount))), 'summary__row--discount');
      }
      html += row(esc(t('Delivery')), Number(tt.shipping) > 0 ? esc(money(tt.shipping)) : '<span class="summary__free">' + esc(t('Free')) + '</span>');
      if (!tt.taxIncluded && Number(tt.tax) > 0) html += row(esc(t(taxLabel)), esc(money(tt.tax)));
      if (Number(tt.fee) > 0) html += row(esc(t('Payment fee')), esc(money(tt.fee)));
      if (Number(tt.giftCard) > 0) {
        html += row(esc(t('Gift card')) + (tt.giftCardCode ? ' <span class="summary__code">' + esc(tt.giftCardCode) + '</span>' : ''),
          C.ltr('&minus;' + esc(money(tt.giftCard))), 'summary__row--discount');
      }
      html += '<div class="summary__total"><span>' + esc(t('Total')) + '</span><span>' + esc(money(tt.total)) + '</span></div>';
      if (tt.taxIncluded && Number(tt.tax) > 0) {
        html += '<p class="summary__note">' + esc(t('Includes {amount} {label}', { amount: C.ltrText(money(tt.tax)), label: t(taxLabel) })) + '</p>';
      }
      // Say so when the order's currency is not the one the visitor is browsing in right now.
      if (order.currency && order.currency !== Shop.money.current().code) {
        html += '<p class="summary__note order-summary__paid">' + esc(t('This order was placed in {code}.', { code: order.currency })) + '</p>';
      }
      return html + '</section>';
    }

    /* ---- "not found" and "sign in" ------------------------------------------------------ */
    function renderMissing() {
      Shop.seo.set({ title: t('Order not found') });
      if (crumbs) crumbs.innerHTML = C.breadcrumbs([{ label: t('Home'), href: url('index.html') }, { label: t('Order') }]);
      const loggedIn = Shop.auth.isLoggedIn();
      const next = 'order.html' + (wantedId ? '?id=' + encodeURIComponent(wantedId) : '');
      box.innerHTML = '<div class="empty-state"><div class="empty-state__icon">' + icon(loggedIn ? 'package' : 'lock', 32) + '</div>' +
        '<h1 class="empty-state__title">' + esc(loggedIn ? t('We could not find that order') : t('Sign in to see this order')) + '</h1>' +
        '<p class="empty-state__text">' + esc(loggedIn
          ? t('Check the order number, or pick the order from your order list.')
          : t('Orders are only shown to the customer who placed them. Sign in, or look an order up with its number and your email.')) + '</p>' +
        '<div class="empty-state__actions">' +
        (loggedIn
          ? '<a class="btn btn--primary" href="' + esc(url('account.html#orders')) + '">' + esc(t('Your orders')) + '</a>'
          : '<a class="btn btn--primary" href="' + esc(url('login.html', { next: next })) + '">' + esc(t('Sign in')) + '</a>') +
        '<a class="btn btn--outline" href="' + esc(url('track-order.html', { id: wantedId })) + '">' + esc(t('Track an order')) + '</a></div></div>';
    }

    /* ---- the page ---------------------------------------------------------------------------- */
    function render(focusTitle) {
      const order = findOrder();
      if (!order) { renderMissing(); return; }
      const money = orderMoney(order);
      const count = sum(order.items || [], (i) => Number(i.qty) || 0);
      const contact = order.contact || {};
      const ship = isPickup(order) ? null : (order.shippingAddress || null);     // nothing is delivered for a pickup
      const bill = order.billingAddress || null;
      const method = order.shippingMethod || {};
      const pay = order.payment || {};
      const store = Shop.config.store || {};
      const canCancel = Shop.orders.canCancel ? Shop.orders.canCancel(order) : CAN_CANCEL.indexOf(order.status) >= 0;

      Shop.seo.set({ title: t('Order {id}', { id: order.id }) });
      if (crumbs) {
        crumbs.innerHTML = C.breadcrumbs([{ label: t('Home'), href: url('index.html') }]
          .concat(Shop.auth.isLoggedIn() ? [{ label: t('Your account'), href: url('account.html') }, { label: t('Orders'), href: url('account.html#orders') }] : [])
          .concat([{ label: order.id }]));
      }

      let html = '<header class="order-head"><div><span class="eyebrow">' + esc(t('Order')) + '</span>' +
        '<h1 class="order-head__title" tabindex="-1" data-order-title>' + esc(order.id) + '</h1>' +
        '<p class="order-head__meta">' + esc(t('Placed on {date}', { date: dateTime(order.createdAt) })) + ' \u00b7 ' +
        esc(count === 1 ? t('1 item') : t('{n} items', { n: count })) + '</p></div>' +
        '<div class="order-head__status"><span class="u-sr-only">' + esc(t('Status')) + ': </span>' + C.orderStatus(order.status) + '</div></header>';

      // things the customer should know first
      html += '<div class="order__alerts">';
      if (order.syncError) {
        html += '<div class="alert alert--warning" role="status">' + icon('alert', 20) + '<p class="alert__title">' + esc(t('We may not have received this order')) + '</p>' +
          '<p>' + esc(t('Your order is saved on this device, but it could not be sent to the shop automatically. Please contact us with the order number.')) + '</p></div>';
      }
      if (order.status === 'pending' && pay.method === 'bank') {
        html += '<div class="alert alert--info">' + icon('info', 20) + '<p>' + esc(t('We are waiting for your bank transfer. Please use the order number {id} as the payment reference.', { id: order.id })) + '</p></div>';
      }
      if (order.status === 'cancelled') {
        html += '<div class="alert alert--error">' + icon('info', 20) + '<p>' + esc(t('This order was cancelled. Nothing will be sent.')) + '</p></div>';
      }
      html += '</div>';

      html += '<div class="sidebar-layout sidebar-layout--end">';

      /* main column */
      html += '<div class="sidebar-layout__main order__main">';
      html += '<section class="card" aria-labelledby="order-items-title"><div class="card__header"><h2 class="order-card-title" id="order-items-title">' +
        esc(t('Items')) + '</h2><span class="text-sm text-muted">' + esc(count === 1 ? t('1 item') : t('{n} items', { n: count })) + '</span></div>' +
        '<div class="order-items">' + itemsHtml(order, money) + '</div></section>';

      html += '<section class="card" aria-labelledby="order-progress-title"><div class="card__header"><h2 class="order-card-title" id="order-progress-title">' +
        esc(t('Order progress')) + '</h2></div><div class="card__body">' + timelineHtml(order) + '</div></section>';

      html += '<div class="grid grid--2">';
      // delivery
      html += '<section class="card" aria-labelledby="order-delivery-title"><div class="card__header"><h2 class="order-card-title" id="order-delivery-title">' +
        esc(t('Delivery')) + '</h2></div><div class="card__body">' +
        '<div class="order-method">' + icon(ship ? 'truck' : 'store', 20) + '<span><span class="order-method__name">' + esc(t(method.name || method.id || 'Delivery')) + '</span>' +
        (method.eta ? '<span class="order-method__text">' + esc(t(method.eta)) + '</span>' : '') + '</span></div>' +
        '<p class="order-sub">' + esc(ship ? t('Delivery address') : t('Collect from')) + '</p>' +
        (ship ? addressHtml(ship)
          : '<address class="order-address"><span class="order-address__name">' + C.bdi(esc(store.name || '')) + '</span><br>' + C.bdi(esc(store.address || '')) +
            (store.hours ? '<br>' + C.bdi(esc(store.hours)) : '') + '</address>') +
        '</div></section>';
      // payment and billing
      const card = pay.last4 ? [pay.brand ? String(pay.brand).charAt(0).toUpperCase() + String(pay.brand).slice(1) : '', t('ending {last4}', { last4: pay.last4 })].filter(Boolean).join(' ') : '';
      html += '<section class="card" aria-labelledby="order-payment-title"><div class="card__header"><h2 class="order-card-title" id="order-payment-title">' +
        esc(t('Payment')) + '</h2></div><div class="card__body">' +
        '<div class="order-method">' + icon(PAY_ICONS[pay.method] || 'wallet', 20) + '<span><span class="order-method__name">' + esc(t(pay.label || pay.method || '')) + '</span>' +
        '<span class="order-method__text">' + esc([card, paymentState(order)].filter(Boolean).join(' \u00b7 ')) + '</span></span></div>' +
        (pay.reference ? '<p class="text-sm text-muted">' + esc(t('Reference')) + ': ' + esc(pay.reference) + '</p>' : '') +
        '<p class="order-sub">' + esc(t('Billing address')) + '</p>' +
        (bill && !(ship && sameAddress(bill, ship)) ? addressHtml(bill)
          : '<p class="order-address">' + esc(ship ? t('Same as the delivery address') : (contact.name || '')) + '</p>') +
        '</div></section>';
      html += '</div>';

      // contact and note
      html += '<section class="card" aria-labelledby="order-contact-title"><div class="card__header"><h2 class="order-card-title" id="order-contact-title">' +
        esc(t('Contact')) + '</h2></div><div class="card__body"><dl class="kv">' +
        (contact.name ? '<dt>' + esc(t('Name')) + '</dt><dd>' + esc(contact.name) + '</dd>' : '') +
        (contact.email ? '<dt>' + esc(t('Email')) + '</dt><dd>' + esc(contact.email) + '</dd>' : '') +
        (contact.phone ? '<dt>' + esc(t('Phone')) + '</dt><dd>' + C.ltr(esc(contact.phone)) + '</dd>' : '') + '</dl>' +
        (order.notes ? '<p class="order-sub">' + esc(t('Your note')) + '</p><p class="order-note">' + esc(order.notes) + '</p>' : '') +
        '</div></section>';
      html += '</div>';

      /* side column */
      html += '<aside class="sidebar-layout__aside sidebar-layout__aside--sticky order__side" aria-label="' + esc(t('Order total and actions')) + '">';
      html += totalsHtml(order, money);
      html += '<div class="order-actions">' +
        '<button type="button" class="btn btn--primary btn--block" data-order-reorder>' + icon('refresh', 18) + '<span>' + esc(t('Order again')) + '</span></button>' +
        '<a class="btn btn--outline btn--block" href="' + esc(url('invoice.html', { id: order.id })) + '">' + icon('printer', 18) + '<span>' + esc(t('Print invoice')) + '</span></a>' +
        '<div class="order-actions__more">' +
        '<a class="btn btn--outline btn--sm" href="' + esc(url('track-order.html', { id: order.id })) + '">' + icon('truck', 16) + '<span>' + esc(t('Track')) + '</span></a>' +
        '<a class="btn btn--outline btn--sm" href="' + esc(url('contact.html', { order: order.id })) + '">' + icon('headset', 16) + '<span>' + esc(t('Need help?')) + '</span></a></div>' +
        (canCancel
          ? '<div class="order-actions__cancel"><button type="button" class="btn btn--danger btn--block" data-order-cancel>' + esc(t('Cancel order')) + '</button>' +
            '<p class="order-actions__hint">' + esc(t('You can cancel until the order is shipped.')) + '</p></div>'
          : '') +
        '</div></aside></div>';

      box.innerHTML = html;
      if (focusTitle) {
        const title = qs('[data-order-title]', box);
        if (title) { try { title.focus({ preventScroll: true }); } catch (err) { title.focus(); } }
      }
    }

    /* ---- actions ---------------------------------------------------------------------------------- */
    function reorder(order) {
      const before = Shop.cart.count();
      const result = Shop.orders.reorder(order.id);
      const toCart = { actionLabel: t('Go to cart'), onAction: function () { location.href = url('cart.html'); } };
      // added 0 only because the cart is already at the stock limit: say that, not "cannot be added"
      const atLimit = (result.lines || []).some((line) => line.reason === 'limit');
      if (!result.added && !atLimit) {
        toast(t('These items cannot be added right now. They may be sold out or no longer sold.'), { type: 'error' });
        return;
      }
      // The cart never takes more than what is in stock, so count the pieces that really went in.
      const pieces = Shop.cart.count() - before;
      const wanted = sum((order.items || []).filter((item) => result.missingItems.indexOf(item.name) < 0), (item) => Number(item.qty) || 0);
      if (pieces <= 0) {
        toast(t('Your cart already holds as many of these as we have in stock.'), Object.assign({ type: 'info' }, toCart));
        return;
      }
      let message = pieces === 1 ? t('1 item added to your cart.') : t('{n} items added to your cart.', { n: pieces });
      if (result.missing) message += ' ' + t('Not available: {names}.', { names: result.missingItems.join(', ') });
      if (pieces < wanted) message += ' ' + t('Some quantities were lowered to what is in stock.');
      toast(message, Object.assign({ type: result.missing || pieces < wanted ? 'warning' : 'success' }, toCart));
    }

    function cancel(order, button) {
      Shop.ui.confirm(t('Cancel order {id}? This cannot be undone.', { id: order.id }), {
        title: t('Cancel order'), confirmLabel: t('Yes, cancel it'), cancelLabel: t('Keep order'), danger: true
      }).then(function (yes) {
        if (!yes) return;
        Shop.ui.loading(button, true);
        Shop.orders.cancel(order.id).then(function () {
          render(true);
          toast(t('Order {id} was cancelled.', { id: order.id }), { type: 'success' });
        }, function (err) {
          // e.g. it was shipped in the meantime: show why and the order as it is now
          render(true);
          toast((err && err.message) || t('This order could not be cancelled. Please contact us.'), { type: 'error' });
        });
      });
    }

    box.addEventListener('click', function (e) {
      const order = findOrder();
      if (!order) return;
      const again = e.target.closest('[data-order-reorder]');
      if (again) { reorder(order); return; }
      const stop = e.target.closest('[data-order-cancel]');
      if (stop && !stop.disabled) cancel(order, stop);
    });

    /* ---- keep the page fresh (status changed here, in the admin panel or in another tab) ----------- */
    let busy = false;
    const refresh = function () { if (!busy) render(false); };
    Shop.on('orders:change', function (detail) {
      // our own "cancel" re-renders by itself, with the keyboard focus in the right place
      if (detail && detail.action === 'cancel') return;
      refresh();
    });
    Shop.on('storage:orders', function (e) { if (e && e.source === 'remote') refresh(); });
    Shop.on('auth:change', refresh);

    render(false);
  });
})();

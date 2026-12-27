/* ==========================================================================
   TRACK ORDER PAGE  (track-order.html, also track-order.html?id=NK-10001&email=...)
   A visitor types an order number and the email address used at checkout and
   sees the status, the steps so far, the items and where it is going.
   Signed-in customers can also pick one of their latest orders.

   The order is looked up with Shop.orders.find(number, email): both must match,
   so nobody can read an order by guessing a number. Amounts are shown exactly
   as saved with the order; nothing is added up here.

   Safe to change: the wording, STEP_TITLES, and RECENT (how many orders a
   signed-in customer gets to pick from).
   ========================================================================== */
(function () {
  'use strict';

  const RECENT = 5;
  const ENDED = ['cancelled', 'refunded'];          // not part of the normal path of an order
  /* What a status is called as a step. A status that is not listed uses its own name. */
  const STEP_TITLES = { pending: 'Order placed', paid: 'Payment received', processing: 'Being prepared', shipped: 'On its way', delivered: 'Delivered' };
  const PICKUP_TITLES = { shipped: 'Ready for pickup', delivered: 'Collected' };

  Shop.ready(function () {
    const { esc, qs, url, param, formatDate, sum } = Shop.util;
    const t = Shop.i18n.t;
    const C = Shop.components;
    const icon = Shop.icon;
    const cfg = Shop.config || {};
    const demo = !!(cfg.store && cfg.store.demoNotice);

    const form = qs('#track-form');
    const message = qs('#to-message');
    const result = qs('#to-result');
    const recent = qs('#to-recent');
    if (!form || !message || !result) return;

    let shownId = null;                              // the order on screen, so it can be redrawn when something changes

    /* Example of an order number, built from the shop's own prefix */
    (function hint() {
      const el = qs('#to-id-hint');
      if (!el) return;
      const sample = Shop.orders.list()[0];
      const prefix = String((cfg.store && cfg.store.orderPrefix) || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
      const example = sample ? sample.id : (prefix ? prefix + '-10001' : '');
      el.textContent = example ? t('For example {example}. It is on your confirmation page.', { example }) : t('It is on your confirmation page.');
    })();

    /* ---- helpers --------------------------------------------------------------------- */
    function moneyFor(order) {
      const cur = Shop.money.list().find((c) => c.code === order.currency);
      if (!cur) return (n) => Shop.money.format(n);
      const saved = Number(order.currencyRate) > 0 ? Number(order.currencyRate) : cur.rate;
      return (n) => Shop.money.format((Number(n) || 0) * (saved / cur.rate), { code: cur.code });
    }

    function dateTime(iso) {
      const d = new Date(iso);
      if (isNaN(d.getTime())) return String(iso || '');
      let time = '';
      try { time = d.toLocaleTimeString(Shop.i18n.lang(), { hour: '2-digit', minute: '2-digit' }); }
      catch (err) { time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); }
      return formatDate(d) + ', ' + C.ltrText(time);   // "10:00 AM" keeps its order in a right-to-left language
    }

    const optionsText = (options) => Shop.components.optionsText(options);   // same wording as the cart

    const isPickup = (order) => !order.shippingAddress || (order.shippingMethod && order.shippingMethod.id === 'pickup');
    const statusLabel = (id) => { const s = Shop.orders.statuses().find((x) => x.id === id); return s ? s.label : String(id || ''); };
    const titleOf = (status, pickup) => {
      const own = (pickup && PICKUP_TITLES[status]) || STEP_TITLES[status];
      return own ? t(own) : statusLabel(status);
    };

    /* ---- the steps: the shop's status list, filled in from the order's history ------------ */
    function steps(order) {
      const history = Array.isArray(order.history) ? order.history : [];
      const pickup = isPickup(order);
      const flow = Shop.orders.statuses().map((s) => s.id).filter((id) => ENDED.indexOf(id) < 0);
      const reached = flow.indexOf(order.status);
      if (reached < 0) {                               // cancelled, refunded ...: show what really happened, in order
        return history.map((h, i) => ({ title: titleOf(h.status, pickup), at: h.at, notes: [h.note], state: i === history.length - 1 ? 'current' : 'done' }));
      }
      return flow.map(function (status, i) {
        const entries = history.filter((h) => h.status === status);
        return {
          title: titleOf(status, pickup), at: entries.length ? entries[0].at : null,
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

    /* ---- items, amounts and delivery: exactly what the order saved --------------------------- */
    function itemsHtml(order, money) {
      return (order.items || []).map(function (item) {
        const live = Shop.catalog.get(item.id);
        const href = live ? C.productUrl(live) : '';
        const stub = { id: item.id, name: item.name, shape: item.shape, images: item.image ? [item.image] : [], colors: [] };
        const img = C.productImage(stub, { color: item.color || undefined, size: 72, className: 'cart-line__img', alt: '' });
        const opts = optionsText(item.options);
        const qty = Number(item.qty) || 1;
        return '<div class="cart-line cart-line--compact cart-line--readonly">' +
          (href ? '<a class="cart-line__media" href="' + esc(href) + '" tabindex="-1" aria-hidden="true">' + img + '</a>' : '<span class="cart-line__media">' + img + '</span>') +
          '<div class="cart-line__info">' +
          (href ? '<a class="cart-line__name" href="' + esc(href) + '">' + esc(item.name) + '</a>' : '<span class="cart-line__name">' + esc(item.name) + '</span>') +
          (opts ? '<p class="cart-line__options">' + esc(opts) + '</p>' : '') +
          '<p class="cart-line__unit">' + esc(money(item.unitPrice)) + ' <span class="cart-line__each">' + esc(t('each')) + '</span></p></div>' +
          '<div class="cart-line__qty"><span class="cart-line__count">' + esc(t('Qty {n}', { n: qty })) + '</span></div>' +
          '<div class="cart-line__total">' + esc(money(item.lineTotal)) + '</div></div>';
      }).join('');
    }

    function totalsHtml(order, money) {
      const tt = order.totals || {};
      const count = sum(order.items || [], (i) => Number(i.qty) || 0);
      const taxLabel = (cfg.tax && cfg.tax.label) || 'Tax';
      const row = (label, value, cls) => '<div class="summary__row' + (cls ? ' ' + cls : '') + '"><span>' + label + '</span><span>' + value + '</span></div>';
      let html = '<section class="summary" aria-labelledby="to-total-title"><h3 class="summary__title" id="to-total-title">' + esc(t('Order total')) + '</h3>';
      html += row(esc(count === 1 ? t('Subtotal (1 item)') : t('Subtotal ({n} items)', { n: count })), esc(money(tt.subtotal)));
      if (Number(tt.discount) > 0) {
        html += row(esc(t('Discount')) + (tt.couponCode ? ' <span class="summary__code">' + esc(tt.couponCode) + '</span>' : ''),
          C.ltr('&minus;' + esc(money(tt.discount))), 'summary__row--discount');
      } else if (tt.couponCode) {
        html += row(esc(t('Code')) + ' <span class="summary__code">' + esc(tt.couponCode) + '</span>', esc(t('Applied')), 'summary__row--discount');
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
      if (order.currency && order.currency !== Shop.money.current().code) {
        html += '<p class="summary__note">' + esc(t('This order was placed in {code}.', { code: order.currency })) + '</p>';
      }
      return html + '</section>';
    }

    function deliveryHtml(order) {
      const method = order.shippingMethod || {};
      const contact = order.contact || {};
      const pay = order.payment || {};
      const pickup = isPickup(order);
      const a = order.shippingAddress || {};
      const lines = pickup ? [contact.name, contact.phone] : [a.line1, a.line2, [a.city, a.region, a.postal].filter(Boolean).join(', '), a.country, a.phone];
      const paidByGift = Number((order.totals || {}).total) <= 0 && Number((order.totals || {}).giftCard) > 0;
      return '<section class="card to-card"><div class="card__body"><h3 class="card__title">' + esc(pickup ? t('Pickup') : t('Delivery')) + '</h3>' +
        (pickup ? '<p>' + esc(t('You collect this order from the store.')) + '</p>' : '') +
        '<address class="to-address">' + (!pickup && a.name ? '<strong>' + C.bdi(esc(a.name)) + '</strong><br>' : '') +
        lines.filter(Boolean).map((line) => (line === a.phone || line === contact.phone ? C.ltr(esc(line)) : C.bdi(esc(line)))).join('<br>') + '</address>' +
        '<dl class="kv to-kv"><div><dt>' + esc(t('Method')) + '</dt><dd>' + esc(t(method.name || (pickup ? 'Store pickup' : 'Delivery'))) + '</dd></div>' +
        (method.eta ? '<div><dt>' + esc(pickup ? t('When') : t('Arrives')) + '</dt><dd>' + esc(t(method.eta)) + '</dd></div>' : '') +
        '<div><dt>' + esc(t('Payment')) + '</dt><dd>' + esc(paidByGift ? t('Gift card') : t(pay.label || pay.method || '')) +
        (!paidByGift && pay.last4 ? ' <span class="to-muted">' + esc(t('ending {last4}', { last4: pay.last4 })) + '</span>' : '') + '</dd></div></dl></div></section>';
    }

    /* ---- showing an order, or saying it was not found ---------------------------------------- */
    function show(order, opts) {
      const o = opts || {};
      const money = moneyFor(order);
      shownId = order.id;
      message.hidden = true;
      message.innerHTML = '';
      const mine = Shop.orders.list().some((x) => x.id === order.id);        // then the full order page can be opened
      result.innerHTML =
        '<header class="to-result__head">' +
        '<div><h2 class="to-result__title" tabindex="-1">' + esc(t('Order {id}', { id: order.id })) + '</h2>' +
        '<p class="to-result__meta">' + esc(t('Placed on {date}', { date: formatDate(order.createdAt) })) + '</p></div>' +
        '<p class="to-result__status"><span class="u-sr-only">' + esc(t('Status')) + ': </span>' + C.orderStatus(order.status) + '</p></header>' +
        '<div class="sidebar-layout sidebar-layout--end to-layout"><div class="sidebar-layout__main to-main">' +
        '<section class="card to-card"><div class="card__body"><h3 class="card__title">' + esc(t('Progress')) + '</h3>' + timelineHtml(order) + '</div></section>' +
        '<section class="card to-card"><div class="card__header"><h3 class="card__title">' + esc(t('Items')) + '</h3></div>' +
        '<div class="to-items">' + itemsHtml(order, money) + '</div></section>' +
        (mine ? '<p class="cluster"><a class="btn btn--outline" href="' + esc(url('order.html', { id: order.id })) + '">' + esc(t('View full order')) + '</a>' +
          '<a class="btn btn--ghost" href="' + esc(url('invoice.html', { id: order.id })) + '">' + icon('printer', 18) + '<span>' + esc(t('Print / invoice')) + '</span></a></p>' : '') +
        '</div><aside class="sidebar-layout__aside to-side">' + totalsHtml(order, money) + deliveryHtml(order) + '</aside></div>';
      result.hidden = false;
      markRecent();
      if (o.focus !== false) {
        const title = qs('.to-result__title', result);
        try { title.focus({ preventScroll: true }); } catch (err) { /* ignore */ }
        title.scrollIntoView({ block: 'start' });
      }
    }

    function notFound(id) {
      shownId = null;
      result.hidden = true;
      result.innerHTML = '';
      markRecent();
      message.innerHTML = '<div class="alert alert--error" role="alert" tabindex="-1">' + icon('alert', 20) + '<div>' +
        '<p class="alert__title">' + esc(t('We could not find that order')) + '</p>' +
        '<p>' + esc(t('No order {id} was placed with that email address. Please check the number and the email address and try again.', { id })) + '</p></div></div>' +
        (demo ? '<div class="demo-note">' + icon('info', 20) + '<p>' + esc(t('Sample store: orders live in this browser only. Place a test order first, then track it here.')) +
          ' <a class="link" href="' + esc(url('shop.html')) + '">' + esc(t('Go to the shop')) + '</a></p></div>' : '');
      message.hidden = false;
      const alert = qs('.alert', message);
      try { alert.focus({ preventScroll: true }); } catch (err) { /* ignore */ }
      alert.scrollIntoView({ block: 'center' });
    }

    function lookUp(id, email, opts) {
      const order = Shop.orders.find(id, email);
      if (order) show(order, opts);
      else notFound(String(id || '').trim().toUpperCase());
    }

    /* ---- signed-in customers: their latest orders ------------------------------------------------ */
    function markRecent() {
      if (!recent) return;
      Array.from(recent.querySelectorAll('[data-pick-order]')).forEach(function (btn) {
        const on = btn.getAttribute('data-pick-order') === shownId;
        btn.classList.toggle('is-current', on);
        if (on) btn.setAttribute('aria-current', 'true'); else btn.removeAttribute('aria-current');
      });
    }

    function drawRecent() {
      if (!recent) return;
      const orders = Shop.auth.isLoggedIn() ? Shop.orders.list().slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, RECENT) : [];
      recent.hidden = !orders.length;
      if (!orders.length) { recent.innerHTML = ''; return; }
      recent.innerHTML = '<div class="card__body"><h2 class="card__title" id="to-recent-title">' + esc(t('Your recent orders')) + '</h2>' +
        '<ul class="list-plain to-recent__list">' + orders.map((o) =>
          '<li><button type="button" class="to-recent__item" data-pick-order="' + esc(o.id) + '">' +
          '<span class="to-recent__main"><strong>' + esc(o.id) + '</strong><span class="to-recent__meta">' +
          esc(formatDate(o.createdAt)) + ' \u00b7 ' + esc(moneyFor(o)((o.totals || {}).total)) + '</span></span>' +
          C.orderStatus(o.status) + '</button></li>').join('') + '</ul>' +
        '<a class="link to-recent__all" href="' + esc(url('account.html')) + '">' + esc(t('See all orders in your account')) + '</a></div>';
      markRecent();
    }

    if (recent) {
      recent.addEventListener('click', function (e) {
        const btn = e.target.closest('[data-pick-order]');
        if (!btn) return;
        const order = Shop.orders.list().find((o) => o.id === btn.getAttribute('data-pick-order'));   // the customer's own orders only
        if (order) show(order);
      });
    }

    /* ---- the form ------------------------------------------------------------------------------------ */
    Shop.forms.bind(form, function (data) { lookUp(data.id, data.email); });

    Shop.seo.set({ title: t('Track your order'), description: t('Enter your order number and email address to see where your order is.') });
    drawRecent();

    // a link from an email or the confirmation page can fill the form in
    const wantedId = param('id');
    const wantedEmail = param('email');
    const me = Shop.auth.user();
    if (wantedId) form.elements.id.value = wantedId;
    if (wantedEmail) form.elements.email.value = wantedEmail;
    else if (me && me.email) form.elements.email.value = me.email;
    if (wantedId) {
      const known = Shop.orders.get(wantedId);
      const order = Shop.orders.find(wantedId, form.elements.email.value) ||
        (known && !wantedEmail ? Shop.orders.list().find((o) => o.id === known.id) : null);   // no email in the link: only an order of this browser or account
      if (order) {
        show(order, { focus: false });
        if (!form.elements.email.value && order.contact && order.contact.email) form.elements.email.value = order.contact.email;
      } else if (wantedEmail) {
        notFound(String(wantedId).trim().toUpperCase());
      }
    }

    /* ---- keep up with changes ---------------------------------------------------------------------- */
    function refresh() {
      drawRecent();
      if (!shownId) return;
      const order = Shop.orders.get(shownId);
      if (order) show(order, { focus: false });
    }
    Shop.on('orders:change', refresh);
    Shop.on('auth:change', refresh);
    Shop.on('currency:change', refresh);
  });
})();

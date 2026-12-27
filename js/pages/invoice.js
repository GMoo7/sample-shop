/* ==========================================================================
   INVOICE PAGE  (invoice.html?id=ORDER-NUMBER)
   A clean, printable A4 invoice for one order. The shop's name, address and
   contact details come from config/store.config.js; everything else comes
   from the saved order.
     invoice.html?id=NK-10001            shows the invoice
     invoice.html?id=NK-10001&print=1    shows it and opens the print window

   Who may see it: the same people as the order page (the customer who placed
   the order, a guest for orders made in this browser, the shop admin).

   Safe to change: the wording and THANK_YOU.
   ========================================================================== */
(function () {
  'use strict';

  const THANK_YOU = 'Thank you for your order!';

  Shop.ready(function () {
    const { esc, qs, qsa, param, url, formatDate, sum } = Shop.util;
    const t = Shop.i18n.t;
    const icon = Shop.icon;

    const box = qs('[data-invoice]');
    const bar = qs('[data-invoice-bar]');
    if (!box) return;
    const wantedId = param('id');
    const store = Shop.config.store || {};

    qsa('[data-icon]').forEach(function (el) {
      el.innerHTML = icon(el.getAttribute('data-icon'), Number(el.getAttribute('data-icon-size')) || 20);
    });

    /* ---- which order, and may this visitor see it? (same rule as js/pages/order.js) ---- */
    function findOrder() {
      const order = wantedId ? Shop.orders.get(wantedId) : null;
      if (!order) return null;
      if (Shop.auth.isAdmin()) return order;
      return Shop.orders.list().some(function (o) { return o.id === order.id; }) ? order : null;
    }

    /* ---- money ---------------------------------------------------------------------
       An invoice must always show the same figures. Orders save their amounts in the
       shop's base currency plus the currency the customer paid in and the rate of
       that day, so the invoice is written in THAT currency at THAT rate, whatever
       currency the visitor is browsing in today. If the currency was removed from
       the config, the active one is used. */
    function orderMoney(order) {
      const cur = Shop.money.list().find(function (c) { return c.code === order.currency; });
      if (!cur) return function (n) { return Shop.money.format(n); };
      const saved = Number(order.currencyRate) > 0 ? Number(order.currencyRate) : cur.rate;
      return function (n) { return Shop.money.format((Number(n) || 0) * (saved / cur.rate), { code: cur.code }); };
    }

    const optionsText = (options) => Shop.components.optionsText(options, ', ');   // same wording as the cart

    /* bdi / ltr: a Latin address or a phone number keeps its order inside a right-to-left page. */
    const bdi = Shop.components.bdi;
    const ltr = Shop.components.ltr;

    function addressHtml(a, fallbackName) {
      const lines = [a.line1, a.line2, [a.city, a.region, a.postal].filter(Boolean).join(', '), a.country, a.phone].filter(Boolean);
      const name = a.name || fallbackName || '';
      return '<address class="invoice__address">' + (name ? '<strong>' + bdi(esc(name)) + '</strong><br>' : '') +
        lines.map((line) => (line === a.phone ? ltr(esc(line)) : bdi(esc(line)))).join('<br>') + '</address>';
    }

    /* Collected from the shop instead of delivered? Same rule as js/lib/orders.js. */
    function isPickup(order) {
      const id = order.shippingMethod && order.shippingMethod.id;
      const row = ((Shop.config.shipping && Shop.config.shipping.methods) || []).find((m) => m.id === id);
      return id === 'pickup' || !!(row && row.pickup === true);
    }

    /* PAID, PAYMENT DUE or CANCELLED / REFUNDED */
    function stamp(order) {
      if (order.status === 'cancelled') return { text: t('Cancelled'), cls: ' invoice__stamp--void' };
      if (order.status === 'refunded') return { text: t('Refunded'), cls: ' invoice__stamp--void' };
      if (order.status === 'pending') return { text: t('Payment due'), cls: ' invoice__stamp--due' };
      return { text: t('Paid'), cls: '' };
    }

    function renderMissing() {
      Shop.seo.set({ title: t('Invoice not found') });
      if (bar) bar.hidden = true;
      const loggedIn = Shop.auth.isLoggedIn();
      const next = 'invoice.html' + (wantedId ? '?id=' + encodeURIComponent(wantedId) : '');
      box.innerHTML = '<div class="invoice-missing"><div class="empty-state"><div class="empty-state__icon">' + icon(loggedIn ? 'file' : 'lock', 32) + '</div>' +
        '<h1 class="empty-state__title">' + esc(loggedIn ? t('We could not find that invoice') : t('Sign in to see this invoice')) + '</h1>' +
        '<p class="empty-state__text">' + esc(loggedIn
          ? t('Check the order number, or open the invoice from your order list.')
          : t('Invoices are only shown to the customer who placed the order.')) + '</p>' +
        '<div class="empty-state__actions">' +
        (loggedIn
          ? '<a class="btn btn--primary" href="' + esc(url('account.html#orders')) + '">' + esc(t('Your orders')) + '</a>'
          : '<a class="btn btn--primary" href="' + esc(url('login.html', { next: next })) + '">' + esc(t('Sign in')) + '</a>') +
        '<a class="btn btn--outline" href="' + esc(url('index.html')) + '">' + esc(t('Back to the shop')) + '</a></div></div></div>';
    }

    function render() {
      const order = findOrder();
      if (!order) { renderMissing(); return false; }
      const money = orderMoney(order);
      const tt = order.totals || {};
      const contact = order.contact || {};
      const ship = isPickup(order) ? null : (order.shippingAddress || null);
      const bill = order.billingAddress || order.shippingAddress || null;
      const method = order.shippingMethod || {};
      const pay = order.payment || {};
      const taxLabel = (Shop.config.tax && Shop.config.tax.label) || 'Tax';
      const mark = stamp(order);
      const count = sum(order.items || [], (i) => Number(i.qty) || 0);

      Shop.seo.set({ title: t('Invoice {id}', { id: order.id }) });      // also the file name when saved as PDF
      if (bar) {
        bar.hidden = false;
        const back = qs('[data-invoice-back]', bar);
        if (back) back.href = url('order.html', { id: order.id });
      }

      let html = '<article class="invoice" tabindex="-1" aria-label="' + esc(t('Invoice {id}', { id: order.id })) + '">';

      // shop and invoice number
      html += '<header class="invoice__top"><div class="invoice__brand">' +
        (store.logoImage ? '<img class="invoice__logo" src="' + esc(Shop.util.asset ? Shop.util.asset(store.logoImage) : Shop.root + store.logoImage) + '" alt="">' : '') +
        '<p class="invoice__store">' + bdi(esc(store.name || '')) + '</p>' +
        '<address class="invoice__store-lines">' + [store.address ? bdi(esc(store.address)) : '', store.email ? esc(store.email) : '', store.phone ? ltr(esc(store.phone)) : ''].filter(Boolean).join('<br>') + '</address></div>' +
        '<div class="invoice__doc"><h1 class="invoice__title">' + esc(t('Invoice')) + '</h1>' +
        '<dl class="invoice__meta"><dt>' + esc(t('Invoice no.')) + '</dt><dd>' + esc(order.id) + '</dd>' +
        '<dt>' + esc(t('Date')) + '</dt><dd>' + esc(formatDate(order.createdAt)) + '</dd>' +
        (order.currency ? '<dt>' + esc(t('Currency')) + '</dt><dd>' + esc(order.currency) + '</dd>' : '') + '</dl>' +
        '<p class="invoice__stamp' + mark.cls + '">' + esc(mark.text) + '</p></div></header>';

      // who and how
      const card = pay.last4 ? [pay.brand ? String(pay.brand).charAt(0).toUpperCase() + String(pay.brand).slice(1) : '', t('ending {last4}', { last4: pay.last4 })].filter(Boolean).join(' ') : '';
      html += '<section class="invoice__parties"><div><h2 class="invoice__label">' + esc(t('Bill to')) + '</h2>' +
        (bill ? addressHtml(bill, contact.name) : '<address class="invoice__address"><strong>' + esc(contact.name || '') + '</strong></address>') +
        (contact.email ? '<p class="invoice__muted">' + esc(contact.email) + '</p>' : '') + '</div>' +
        '<div><h2 class="invoice__label">' + esc(ship ? t('Ship to') : t('Collect from')) + '</h2>' +
        (ship ? addressHtml(ship, contact.name)
          : '<address class="invoice__address"><strong>' + bdi(esc(store.name || '')) + '</strong><br>' + bdi(esc(store.address || '')) + '</address>') +
        '<p class="invoice__muted">' + esc(t(method.name || method.id || '')) + '</p></div>' +
        '<div><h2 class="invoice__label">' + esc(t('Payment')) + '</h2>' +
        '<p>' + esc(t(pay.label || pay.method || '')) + (card ? '<br>' + esc(card) : '') + '</p>' +
        (pay.reference ? '<p class="invoice__muted">' + esc(t('Reference')) + ': ' + esc(pay.reference) + '</p>' : '') + '</div></section>';

      // items
      html += '<table class="invoice__items"><caption class="u-sr-only">' + esc(t('Items on this invoice')) + '</caption><thead><tr>' +
        '<th scope="col" class="invoice__col-sku">' + esc(t('SKU')) + '</th><th scope="col">' + esc(t('Item')) + '</th>' +
        '<th scope="col" class="is-num">' + esc(t('Qty')) + '</th><th scope="col" class="is-num invoice__col-unit">' + esc(t('Unit price')) + '</th>' +
        '<th scope="col" class="is-num">' + esc(t('Total')) + '</th></tr></thead><tbody>' +
        (order.items || []).map(function (item) {
          const qty = Number(item.qty) || 1;
          const opts = optionsText(item.options);
          return '<tr><td class="invoice__col-sku"><span class="invoice__sku">' + esc(item.sku || '\u2013') + '</span></td>' +
            '<td><span class="invoice__item-name">' + esc(item.name) + '</span>' +
            (opts ? '<span class="invoice__item-opts">' + esc(opts) + '</span>' : '') +
            (item.sku ? '<span class="invoice__item-sku">' + esc(t('SKU')) + ' ' + esc(item.sku) + '</span>' : '') +
            '<span class="invoice__item-opts invoice__item-unit">' + esc(money(item.unitPrice)) + ' ' + esc(t('each')) + '</span></td>' +
            '<td class="is-num">' + esc(qty) + '</td>' +
            '<td class="is-num invoice__col-unit">' + esc(money(item.unitPrice)) + '</td>' +
            '<td class="is-num">' + esc(money(item.lineTotal != null ? item.lineTotal : item.unitPrice * qty)) + '</td></tr>';
        }).join('') + '</tbody></table>';

      // notes and totals
      const row = (label, value, cls) => '<div class="invoice__totals-row' + (cls ? ' ' + cls : '') + '"><span>' + label + '</span><span>' + value + '</span></div>';
      html += '<div class="invoice__bottom"><div class="invoice__notes">' +
        (order.notes ? '<h2 class="invoice__label">' + esc(t('Note')) + '</h2><p class="invoice__note-text">' + esc(order.notes) + '</p>' : '') +
        (order.status === 'pending' && pay.method === 'bank'
          ? '<p>' + esc(t('Please use the invoice number {id} as the payment reference.', { id: order.id })) + '</p>' : '') +
        '</div><div class="invoice__totals">' +
        row(esc(count === 1 ? t('Subtotal (1 item)') : t('Subtotal ({n} items)', { n: count })), esc(money(tt.subtotal))) +
        (Number(tt.discount) > 0 ? row(esc(t('Discount')) + (tt.couponCode ? ' (' + esc(tt.couponCode) + ')' : ''), ltr('&minus;' + esc(money(tt.discount)))) : '') +
        row(esc(t('Delivery')), Number(tt.shipping) > 0 ? esc(money(tt.shipping)) : esc(t('Free'))) +
        (!tt.taxIncluded && Number(tt.tax) > 0 ? row(esc(t(taxLabel)), esc(money(tt.tax))) : '') +
        (Number(tt.fee) > 0 ? row(esc(t('Payment fee')), esc(money(tt.fee))) : '') +
        (Number(tt.giftCard) > 0 ? row(esc(t('Gift card')), ltr('&minus;' + esc(money(tt.giftCard)))) : '') +
        row(esc(t('Total')), esc(money(tt.total)), 'invoice__totals-row--total') +
        (tt.taxIncluded && Number(tt.tax) > 0
          ? '<p class="invoice__totals-note">' + esc(t('Includes {amount} {label}', { amount: Shop.components.ltrText(money(tt.tax)), label: t(taxLabel) })) + '</p>' : '') +
        '</div></div>';

      // thank you
      html += '<footer class="invoice__foot"><p class="invoice__thanks">' + esc(t(THANK_YOU)) + '</p>' +
        '<p class="invoice__foot-small">' + esc([store.name, store.email, store.phone ? Shop.components.ltrText(store.phone) : ''].filter(Boolean).join(' \u00b7 ')) + '</p>' +
        (store.demoNotice ? '<p class="invoice__foot-small">' + esc(t('Sample store: this is not a real invoice.')) + '</p>' : '') +
        '</footer></article>';

      box.innerHTML = html;
      return true;
    }

    document.addEventListener('click', function (e) {
      if (e.target.closest('[data-invoice-print]')) window.print();
    });

    Shop.on('orders:change', render);
    Shop.on('storage:orders', function (e) { if (e && e.source === 'remote') render(); });
    Shop.on('auth:change', render);

    // invoice.html?id=...&print=1 : open the print window by itself, once the page (and its fonts) are ready
    if (render() && param('print') === '1') {
      const go = function () { setTimeout(function () { window.print(); }, 300); };
      if (document.readyState === 'complete') go(); else window.addEventListener('load', go, { once: true });
    }
  });
})();

/* ==========================================================================
   ORDER CONFIRMATION PAGE  (order-confirmation.html?id=NK-10001)
   The "thank you" page a customer lands on after checkout: order number,
   what happens next, the items, the amounts, where it goes and how it was paid.

   Everything is read from the saved order (Shop.orders). No amount is added up
   here: the rows show order.totals exactly as the order was placed, in the
   currency the customer paid in.

   The "send this order on WhatsApp / by email" buttons appear only when you
   filled in config.orderNotify in config/store.config.js.

   Safe to change: the wording, and the steps in nextSteps().
   ========================================================================== */
(function () {
  'use strict';

  const TRACKED_KEY = 'purchases-tracked';     // order numbers already counted as a purchase (so a refresh never counts twice)

  Shop.ready(function () {
    const { esc, qs, url, param, formatDate, sum } = Shop.util;
    const t = Shop.i18n.t;
    const C = Shop.components;
    const icon = Shop.icon;
    const cfg = Shop.config || {};

    const root = qs('#oc-root');
    const progress = qs('#oc-progress');
    if (!root) return;

    /* The customer's own orders only: a guest sees what this browser ordered, an account sees its orders. */
    function findOrder() {
      const wanted = Shop.orders.get(param('id'));
      if (!wanted) return null;
      return Shop.orders.list().find((o) => o.id === wanted.id) || null;
    }

    /* Amounts are saved in the shop's base currency together with the currency and rate of the day.
       This shows them in the currency the customer paid in (same idea as the order and invoice pages). */
    function moneyFor(order) {
      const cur = Shop.money.list().find((c) => c.code === order.currency);
      if (!cur) return (n) => Shop.money.format(n);
      const saved = Number(order.currencyRate) > 0 ? Number(order.currencyRate) : cur.rate;
      return (n) => Shop.money.format((Number(n) || 0) * (saved / cur.rate), { code: cur.code });
    }

    const optionsText = (options) => Shop.components.optionsText(options);   // same wording as the cart

    const isPickup = (order) => !order.shippingAddress || (order.shippingMethod && order.shippingMethod.id === 'pickup');
    const paidByGiftCard = (order) => Number(order.totals && order.totals.total) <= 0 && Number(order.totals && order.totals.giftCard) > 0;
    const card = (title, body, cls) => '<section class="card oc-card' + (cls ? ' ' + cls : '') + '"><div class="card__body">' +
      '<h2 class="card__title">' + esc(title) + '</h2>' + body + '</div></section>';

    /* ---- not found ------------------------------------------------------------------- */
    function renderMissing() {
      Shop.seo.set({ title: t('Order not found') });
      root.innerHTML = '<div class="empty-state oc-missing"><div class="empty-state__icon">' + icon('package', 32) + '</div>' +
        '<h1 class="empty-state__title">' + esc(t('We could not find that order')) + '</h1>' +
        '<p class="empty-state__text">' + esc(t('The link may be incomplete, or the order was placed in another browser or account. You can look it up with your order number and email address.')) + '</p>' +
        '<div class="cluster oc-missing__actions">' +
        '<a class="btn btn--primary" href="' + esc(url('track-order.html')) + '">' + esc(t('Track an order')) + '</a>' +
        '<a class="btn btn--outline" href="' + esc(url('shop.html')) + '">' + esc(t('Continue shopping')) + '</a></div></div>';
      root.removeAttribute('aria-busy');
    }

    /* ---- what happens next -------------------------------------------------------------- */
    function nextSteps(order) {
      const pickup = isPickup(order);
      const paid = order.status !== 'pending';
      const method = order.shippingMethod || {};
      const pay = order.payment || {};
      const placed = (order.history || [])[0];
      const steps = [{ title: t('Order placed'), meta: formatDate((placed && placed.at) || order.createdAt), state: 'done' }];

      if (paid) {
        steps.push({ title: paidByGiftCard(order) ? t('Paid with your gift card') : t('Payment received'), state: 'done' });
      } else {
        let text = t('We confirm your order as soon as the payment is settled.');
        if (pay.method === 'cod') text = pickup ? t('You pay when you collect your order.') : t('You pay the courier when your order arrives.');
        else if (pay.method === 'bank') text = t('Please make the bank transfer and use your order number as the reference. We start as soon as it arrives.');
        steps.push({ title: t('Awaiting payment'), text, state: 'current' });
      }
      steps.push({ title: t('We prepare your order'), text: t('Each item is checked and packed with care.'), state: paid ? 'current' : 'todo' });
      steps.push(pickup
        ? { title: t('Ready for pickup'), text: [t(method.name || 'Store pickup'), method.eta ? t(method.eta) : ''].filter(Boolean).join(' \u00b7 '), state: 'todo' }
        : { title: t('On its way'), text: [t(method.name || 'Delivery'), method.eta ? t(method.eta) : ''].filter(Boolean).join(' \u00b7 '), state: 'todo' });
      steps.push({ title: pickup ? t('Collected') : t('Delivered'), state: 'todo' });
      return steps;
    }

    function timelineHtml(order) {
      return '<ol class="timeline">' + nextSteps(order).map((s) =>
        '<li class="timeline__item' + (s.state === 'done' ? ' is-done' : s.state === 'current' ? ' is-current' : '') + '"' +
        (s.state === 'current' ? ' aria-current="step"' : '') + '><span class="timeline__title">' + esc(s.title) + '</span>' +
        (s.meta ? '<span class="timeline__meta">' + esc(s.meta) + '</span>' : '') +
        (s.text ? '<span class="timeline__text">' + esc(s.text) + '</span>' : '') + '</li>').join('') + '</ol>';
    }

    /* ---- items and amounts: exactly what the order saved ---------------------------------- */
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
      let html = '<section class="summary" aria-labelledby="oc-total-title"><h2 class="summary__title" id="oc-total-title">' + esc(t('Order total')) + '</h2>';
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
      html += '<div class="summary__total"><span>' + esc(order.status === 'pending' ? t('Total to pay') : t('Total paid')) + '</span><span>' + esc(money(tt.total)) + '</span></div>';
      if (tt.taxIncluded && Number(tt.tax) > 0) {
        html += '<p class="summary__note">' + esc(t('Includes {amount} {label}', { amount: C.ltrText(money(tt.tax)), label: t(taxLabel) })) + '</p>';
      }
      if (order.currency && order.currency !== Shop.money.current().code) {
        html += '<p class="summary__note">' + esc(t('This order was placed in {code}.', { code: order.currency })) + '</p>';
      }
      return html + '</section>';
    }

    /* ---- delivery and payment ----------------------------------------------------------------- */
    function addressHtml(a) {
      const lines = [a.line1, a.line2, [a.city, a.region, a.postal].filter(Boolean).join(', '), a.country, a.phone].filter(Boolean);
      return '<address class="oc-address">' + (a.name ? '<strong>' + C.bdi(esc(a.name)) + '</strong><br>' : '') + lines.map((line) => (line === a.phone ? C.ltr(esc(line)) : C.bdi(esc(line)))).join('<br>') + '</address>';
    }

    function deliveryHtml(order) {
      const method = order.shippingMethod || {};
      const contact = order.contact || {};
      const pickup = isPickup(order);
      let body = '';
      if (pickup) {
        body += '<p>' + esc(t('You collect this order from the store.')) + '</p>' +
          '<address class="oc-address">' + [contact.name ? C.bdi(esc(contact.name)) : '', contact.phone ? C.ltr(esc(contact.phone)) : ''].filter(Boolean).join('<br>') + '</address>';
      } else {
        body += addressHtml(order.shippingAddress);
      }
      body += '<dl class="kv oc-kv"><div><dt>' + esc(t('Method')) + '</dt><dd>' + esc(t(method.name || (pickup ? 'Store pickup' : 'Delivery'))) + '</dd></div>' +
        (method.eta ? '<div><dt>' + esc(pickup ? t('When') : t('Arrives')) + '</dt><dd>' + esc(t(method.eta)) + '</dd></div>' : '') +
        (contact.email ? '<div><dt>' + esc(t('Email')) + '</dt><dd class="oc-break">' + esc(contact.email) + '</dd></div>' : '') + '</dl>';
      const bill = order.billingAddress;
      const ship = order.shippingAddress;
      const sameAsDelivery = !!bill && !!ship &&
        ['name', 'line1', 'line2', 'city', 'region', 'postal', 'country'].every((k) => String(bill[k] || '') === String(ship[k] || ''));
      if (bill && bill.line1 && !sameAsDelivery) {
        body += '<h3 class="oc-subtitle">' + esc(t('Billing address')) + '</h3>' + addressHtml(bill);
      }
      return card(pickup ? t('Pickup') : t('Delivery'), body);
    }

    function paymentHtml(order, money) {
      const pay = order.payment || {};
      const gift = paidByGiftCard(order);
      const label = gift ? t('Gift card') : t(pay.label || pay.method || 'Payment');
      const brand = pay.brand ? String(pay.brand).charAt(0).toUpperCase() + String(pay.brand).slice(1) : '';
      const state = order.status === 'pending'
        ? '<span class="badge badge--warning">' + esc(t('Awaiting payment')) + '</span>'
        : '<span class="badge badge--success">' + esc(t('Paid')) + '</span>';
      let body = '<p class="oc-pay">' + icon(gift ? 'gift' : 'credit-card', 20) + '<span>' + esc(label) +
        (!gift && pay.last4 ? ' <span class="oc-muted">' + esc((brand ? brand + ' ' : '') + t('ending {last4}', { last4: pay.last4 })) + '</span>' : '') + '</span> ' + state + '</p>';
      body += '<dl class="kv oc-kv">' +
        (gift
          ? '<div><dt>' + esc(t('From the card')) + '</dt><dd>' + esc(money((order.totals || {}).giftCard)) + '</dd></div>'
          : '<div><dt>' + esc(order.status === 'pending' ? t('To pay') : t('Paid')) + '</dt><dd>' + esc(money((order.totals || {}).total)) + '</dd></div>') +
        (pay.reference ? '<div><dt>' + esc(t('Reference')) + '</dt><dd class="oc-break">' + esc(pay.reference) + '</dd></div>' : '') + '</dl>';
      if (order.notes) body += '<p class="oc-notes"><strong>' + esc(t('Your note')) + ':</strong> ' + esc(order.notes) + '</p>';
      return card(t('Payment'), body);
    }

    /* ---- the "send this order to the shop" buttons ------------------------------------------------ */
    function notifyHtml(order) {
      const links = Shop.orders.notifyLinks(order) || {};
      if (!links.whatsapp && !links.email) return '';
      return '<section class="card card--flat oc-notify" aria-labelledby="oc-notify-title"><div class="card__body">' +
        '<h2 class="card__title" id="oc-notify-title">' + esc(t('Send your order to us')) + '</h2>' +
        '<p>' + esc(t('We take orders by message. Tap a button to send us this order, so we can confirm it and arrange the delivery.')) + '</p>' +
        '<div class="cluster">' +
        (links.whatsapp ? '<a class="btn btn--primary" href="' + esc(links.whatsapp) + '" target="_blank" rel="noopener">' + icon('whatsapp', 18) + '<span>' + esc(t('Send this order on WhatsApp')) + '</span></a>' : '') +
        (links.email ? '<a class="btn btn--outline" href="' + esc(links.email) + '">' + icon('mail', 18) + '<span>' + esc(t('Send this order by email')) + '</span></a>' : '') +
        '</div></div></section>';
    }

    /* ---- count the purchase once ------------------------------------------------------------------- */
    function trackOnce(order) {
      try {
        if (!Shop.analytics || !Shop.store) return;
        const done = Shop.store.get(TRACKED_KEY, []);
        const list = Array.isArray(done) ? done : [];
        if (list.indexOf(order.id) >= 0) return;
        // the checkout page normally wrote the purchase down already: then it is only remembered here
        const known = Shop.analytics.events().some((e) => e && e.name === 'purchase' && e.props && e.props.id === order.id);
        if (!known) {
          const tt = order.totals || {};
          Shop.analytics.track('purchase', {
            id: order.id, total: Number(tt.total) || 0, subtotal: Number(tt.subtotal) || 0, shipping: Number(tt.shipping) || 0,
            tax: Number(tt.tax) || 0, discount: Number(tt.discount) || 0,
            currency: (cfg.currency && cfg.currency.base) || order.currency || '', coupon: tt.couponCode || '',
            items: (order.items || []).map((i) => ({ id: i.id, name: i.name, qty: i.qty, price: i.unitPrice }))
          });
        }
        Shop.store.set(TRACKED_KEY, list.concat(order.id).slice(-50));
      } catch (err) { /* counting must never break the page */ }
    }

    /* ---- the page ------------------------------------------------------------------------------------ */
    function render() {
      const order = findOrder();
      if (progress) progress.hidden = !order;
      if (!order) { renderMissing(); return; }

      const money = moneyFor(order);
      const contact = order.contact || {};
      const first = String(contact.name || '').trim().split(/\s+/)[0];
      const pending = order.status === 'pending';
      const guest = !Shop.auth.isLoggedIn();
      Shop.seo.set({ title: t('Order {id} confirmed', { id: order.id }) });

      let html = '<header class="oc-hero">' +
        '<span class="oc-hero__icon">' + icon('check', 32) + '</span>' +
        '<h1 class="oc-hero__title" tabindex="-1">' + esc(first ? t('Thank you, {name}!', { name: first }) : t('Thank you for your order!')) + '</h1>' +
        '<p class="oc-hero__text">' + esc(pending
          ? t('We have received your order. It is confirmed as soon as the payment is settled.')
          : t('Your order is confirmed and we are getting it ready.')) + '</p>' +
        '<p class="oc-hero__number"><span>' + esc(t('Order number')) + '</span> <strong>' + esc(order.id) + '</strong> ' + C.orderStatus(order.status) + '</p>' +
        '<p class="oc-hero__hint">' + esc(t('Placed on {date}. Keep this number: together with {email} it lets you track the order.',
          { date: formatDate(order.createdAt), email: contact.email || t('your email address') })) + '</p>' +
        '<div class="cluster oc-hero__actions">' +
        '<a class="btn btn--primary" href="' + esc(url('order.html', { id: order.id })) + '">' + esc(t('View order')) + '</a>' +
        '<a class="btn btn--outline" href="' + esc(url('invoice.html', { id: order.id })) + '">' + icon('printer', 18) + '<span>' + esc(t('Print / invoice')) + '</span></a>' +
        '<a class="btn btn--ghost" href="' + esc(url('shop.html')) + '">' + esc(t('Continue shopping')) + '</a></div></header>';

      if (order.syncError) {
        html += '<div class="alert alert--warning oc-alert" role="alert">' + icon('alert', 20) + '<div><p class="alert__title">' + esc(t('Your order is saved, but it did not reach the shop automatically')) + '</p>' +
          '<p>' + esc(t('Please send us your order number {id} so we can take care of it.', { id: order.id })) +
          ' <a class="link" href="' + esc(url('contact.html')) + '">' + esc(t('Contact us')) + '</a></p></div></div>';
      }
      html += notifyHtml(order);

      html += '<div class="sidebar-layout sidebar-layout--end oc-layout"><div class="sidebar-layout__main oc-main">' +
        card(t('What happens next'), timelineHtml(order)) +
        '<section class="card oc-card"><div class="card__header"><h2 class="card__title">' + esc(t('Your items')) + '</h2></div>' +
        '<div class="oc-items">' + itemsHtml(order, money) + '</div></section></div>' +
        '<aside class="sidebar-layout__aside oc-side">' + totalsHtml(order, money) + deliveryHtml(order) + paymentHtml(order, money) + '</aside></div>';

      if (guest) {
        html += '<section class="card card--flat oc-account" aria-labelledby="oc-account-title"><div class="card__body feature">' +
          '<span class="feature__icon">' + icon('user', 22) + '</span>' +
          '<h2 class="card__title" id="oc-account-title">' + esc(t('Create an account to track orders')) + '</h2>' +
          '<p>' + esc(t('With an account you see all your orders in one place, save your addresses and check out faster next time.')) + '</p>' +
          '<div class="cluster"><a class="btn btn--outline" href="' + esc(url('register.html')) + '">' + esc(t('Create an account')) + '</a>' +
          '<a class="link" href="' + esc(url('track-order.html', { id: order.id })) + '">' + esc(t('Track this order without an account')) + '</a></div></div></section>';
      }

      root.innerHTML = html;
      root.removeAttribute('aria-busy');
      trackOnce(order);
    }

    render();
    Shop.on('orders:change', render);       // e.g. the shop marks it as paid in another tab
    Shop.on('auth:change', render);
    Shop.on('currency:change', render);
  });
})();

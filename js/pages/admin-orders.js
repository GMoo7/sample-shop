/* ==========================================================================
   ADMIN > ORDERS  (admin/orders.html)
   Every order placed in this browser (and the sample orders): search, filter
   by status and date, open one to see all its details, change its status,
   cancel or refund it, print its invoice, and export the list as a CSV file.

   Links that open this page ready to work:
     orders.html?id=NK-10001     opens that order
     orders.html?status=pending  shows only that status

   Out of the box orders live in the browser of the person who placed them.
   To receive real orders see docs/GOING-LIVE.md (config.backend / orderNotify).

   Safe to change: PAGE_SIZE and the wording.
   ========================================================================== */
(function () {
  'use strict';

  const A = Shop.admin;
  const { esc, qs, url } = Shop.util;
  const t = A.t;
  const icon = A.icon;

  const PAGE_SIZE = 20;
  const DRAWER = 'admin-order';

  let box = null;
  let tbl = null;
  let openId = null;

  A.page({ title: t('Orders'), render: render });

  function localDay(iso) {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    const two = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
  }

  const pieces = (o) => Shop.util.sum(o.items || [], (i) => i.qty);

  function render(container) {
    box = container;
    box.innerHTML =
      '<div class="admin-head">' +
        '<p class="admin-head__text">' + esc(t('Open an order to see what was bought and where it goes, then move it along: paid, processing, shipped, delivered.')) + '</p>' +
        '<div class="admin-head__actions" data-head></div>' +
      '</div>' +
      '<div class="admin-page" data-list></div>';

    tbl = A.table(qs('[data-list]', box), {
      label: t('Orders'),
      pageSize: PAGE_SIZE,
      rowId: (o) => o.id,
      rows: () => Shop.orders.all(),
      defaultSort: { key: 'date', dir: 'desc' },
      empty: 'No orders to show. Orders placed in the shop appear here.',
      search: {
        label: 'Search orders', placeholder: 'Order number, name or email',
        text: (o) => [o.id, o.contact && o.contact.name, o.contact && o.contact.email, o.contact && o.contact.phone,
          (o.items || []).map((i) => i.name).join(' ')].join(' ')
      },
      filters: [
        {
          id: 'status', label: 'Status', type: 'select',
          options: () => [{ value: '', label: t('All statuses') }].concat(Shop.orders.statuses().map((s) => ({ value: s.id, label: s.label }))),
          test: (o, v) => o.status === v
        },
        { id: 'from', label: 'From date', type: 'date', test: (o, v) => localDay(o.createdAt) >= v },
        { id: 'to', label: 'To date', type: 'date', test: (o, v) => localDay(o.createdAt) <= v }
      ],
      columns: [
        {
          key: 'id', label: 'Order', sort: (o) => Number(o.number) || 0,
          render: (o) => '<button type="button" class="link u-nowrap" data-view="' + esc(o.id) + '">' + esc(o.id) + '</button>' +
            (o.sample ? ' <span class="badge badge--neutral" title="' + esc(t('Made with "Create sample orders". Not a real order.')) + '">' + esc(t('Sample')) + '</span>' : '')
        },
        { key: 'date', label: 'Date', sort: (o) => String(o.createdAt || ''), render: (o) => '<span class="u-nowrap">' + esc(A.day(o.createdAt)) + '</span>' },
        {
          key: 'customer', label: 'Customer', sort: (o) => (o.contact && o.contact.name) || '',
          render: (o) => '<span class="admin-cell-main">' + esc((o.contact && o.contact.name) || '-') + '</span><span class="admin-cell-sub">' + esc((o.contact && o.contact.email) || '') + '</span>'
        },
        {
          key: 'items', label: 'Items', sort: (o) => pieces(o),
          render: (o) => {
            const first = (o.items || [])[0];
            const more = (o.items || []).length - 1;
            return '<span class="admin-cell-main">' + esc(pieces(o) === 1 ? t('1 piece') : t('{n} pieces', { n: pieces(o) })) + '</span>' +
              '<span class="admin-cell-sub">' + esc(first ? first.name + (more > 0 ? ' ' + t('+ {n} more', { n: more }) : '') : '') + '</span>';
          }
        },
        { key: 'total', label: 'Total', align: 'end', sort: (o) => Number(o.totals && o.totals.total) || 0, render: (o) => '<span class="u-nowrap">' + esc(A.money(o.totals && o.totals.total)) + '</span>' },
        { key: 'payment', label: 'Payment', sort: (o) => (o.payment && (o.payment.label || o.payment.method)) || '', render: (o) => esc((o.payment && (o.payment.label || o.payment.method)) || '-') },
        { key: 'status', label: 'Status', sort: (o) => o.status, render: (o) => Shop.components.orderStatus(o.status) },
        {
          key: 'actions', srLabel: 'Actions', tight: true,
          render: (o) => '<button type="button" class="btn btn--outline btn--sm" data-view="' + esc(o.id) + '">' + esc(t('Open')) + '<span class="u-sr-only"> ' + esc(o.id) + '</span></button>'
        }
      ]
    });

    drawHead();
    box.addEventListener('click', function (e) {
      const view = e.target.closest('[data-view]');
      if (view) { openOrder(view.getAttribute('data-view'), view); return; }
      if (e.target.closest('[data-export]')) {
        const list = tbl.visible();
        if (!list.length) { Shop.ui.toast(t('There are no orders in the list to export.'), { type: 'info' }); return; }
        Shop.util.download('orders-' + A.today() + '.csv', A.ordersCSV(list), 'text/csv');
        return;
      }
      if (e.target.closest('[data-seed]')) {
        const n = Shop.orders.seedSample();
        Shop.ui.toast(n ? t('{n} sample orders were added.', { n: n }) : t('Add a product first: sample orders need products.'), { type: n ? 'success' : 'warning' });
        return;
      }
      if (e.target.closest('[data-unseed]')) {
        Shop.ui.confirm(t('Remove the sample orders? Real orders are not touched.'), { confirmLabel: t('Remove sample orders'), danger: true }).then(function (yes) {
          if (yes) Shop.ui.toast(t('{n} sample orders were removed.', { n: Shop.orders.clearSample() }), { type: 'success' });
        });
      }
    });

    Shop.on('orders:change', function () {
      tbl.refresh();
      drawHead();
      if (openId) {
        if (Shop.orders.get(openId)) {
          const panel = fillDrawer(openId).el;
          // the panel was drawn again: keep the keyboard inside it
          if (panel && !panel.contains(document.activeElement)) { try { panel.focus({ preventScroll: true }); } catch (err) { /* ignore */ } }
        } else { Shop.ui.drawer(DRAWER).close(); openId = null; }
      }
    });
    Shop.on('drawer:close', function (e) { if (e && e.name === DRAWER) openId = null; });

    const status = Shop.util.param('status');
    if (status && Shop.orders.statuses().some((s) => s.id === status)) tbl.setFilter('status', status);
    const id = Shop.util.param('id');
    if (id && Shop.orders.get(id)) openOrder(Shop.orders.get(id).id);
  }

  function drawHead() {
    const orders = Shop.orders.all();
    const hasSample = orders.some((o) => o.sample);
    qs('[data-head]', box).innerHTML =
      '<button type="button" class="btn btn--outline btn--sm" data-export>' + icon('download', 16) + '<span>' + esc(t('Export orders CSV')) + '</span></button>' +
      (hasSample
        ? '<button type="button" class="btn btn--ghost btn--sm" data-unseed>' + icon('trash', 16) + '<span>' + esc(t('Remove sample orders')) + '</span></button>'
        : '<button type="button" class="btn btn--ghost btn--sm" data-seed>' + icon('plus', 16) + '<span>' + esc(t('Create sample orders')) + '</span></button>');
  }

  /* ---- one order, in a slide-in panel ------------------------------------------------ */

  function itemImage(item) {
    let src = '';
    if (item.image) src = /^(data:|blob:|https?:|\/)/i.test(item.image) ? item.image : Shop.root + item.image;
    else {
      try {
        src = Shop.art.uri({ id: item.id, name: item.name, shape: item.shape, colors: item.color ? [{ name: 'c', hex: item.color }] : [], images: [] }, { view: 0 });
      } catch (err) { src = ''; }
    }
    return src ? '<img class="admin-thumb" src="' + esc(src) + '" alt="" width="44" height="44" loading="lazy">' : '';
  }

  function addressHTML(a) {
    if (!a) return '<p class="u-muted">' + esc(t('No address (store pickup).')) + '</p>';
    const lines = [a.name, a.line1, a.line2, [a.city, a.region, a.postal].filter(Boolean).join(', '), a.country, a.phone].filter(Boolean);
    // bdi / ltr: a Latin address or a phone number keeps its order when the panel is shown right to left
    return '<address>' + lines.map((line) => (line === a.phone ? Shop.components.ltr(esc(line)) : Shop.components.bdi(esc(line)))).join('<br>') + '</address>';
  }

  function sumRow(label, value, strong) {
    return '<div class="summary__row' + (strong ? ' summary__total' : '') + '"><span>' + esc(label) + '</span><span>' + Shop.components.ltr(esc(value)) + '</span></div>';
  }

  function orderHTML(o) {
    const totals = o.totals || {};
    const contact = o.contact || {};
    const payment = o.payment || {};
    const statuses = Shop.orders.statuses();
    const taxLabel = (Shop.config.tax && Shop.config.tax.label) || 'Tax';
    const sameBilling = A.same(o.billingAddress || null, o.shippingAddress || null) || !o.billingAddress;
    const closed = o.status === 'cancelled' || o.status === 'refunded';
    const history = (o.history || []).slice().reverse();

    return '<div class="stack">' +
      '<div class="cluster">' + Shop.components.orderStatus(o.status) +
        (o.sample ? '<span class="badge badge--neutral">' + esc(t('Sample order')) + '</span>' : '') +
        '<span class="text-sm u-muted">' + esc(t('Placed {date}', { date: A.dateTime(o.createdAt) })) + '</span></div>' +
      (o.syncError ? '<div class="alert alert--warning">' + icon('alert', 18) + '<p>' + esc(t('This order could not be sent to your server ({why}). It is only kept in the browser it was placed in.', { why: o.syncError })) + '</p></div>' : '') +

      '<section class="stack stack--sm"><h3 class="form-label">' + esc(t('Items')) + '</h3><ul class="admin-order-items">' +
        (o.items || []).map((item) => {
          const options = Object.keys(item.options || {}).map((k) => k + ': ' + item.options[k]).join(', ');
          return '<li>' + itemImage(item) + '<span><strong>' + esc(item.name) + '</strong><br><span class="u-muted">' +
            esc([item.sku, options].filter(Boolean).join(' · ')) + '</span></span>' +
            '<span>' + esc(item.qty + ' x ' + A.money(item.unitPrice)) + '<br><strong>' + esc(A.money(item.lineTotal)) + '</strong></span></li>';
        }).join('') + '</ul></section>' +

      '<div class="summary">' +
        sumRow(t('Subtotal'), A.money(totals.subtotal)) +
        (totals.discount > 0 ? sumRow(t('Discount') + (totals.couponCode ? ' (' + totals.couponCode + ')' : ''), '-' + A.money(totals.discount)) : '') +
        sumRow(t('Delivery') + (o.shippingMethod && o.shippingMethod.name ? ' (' + o.shippingMethod.name + ')' : ''), totals.shipping > 0 ? A.money(totals.shipping) : t('Free')) +
        (totals.tax > 0 ? sumRow(t(taxLabel) + (totals.taxIncluded ? ' (' + t('included in prices') + ')' : ''), A.money(totals.tax)) : '') +
        (totals.fee > 0 ? sumRow(t('Payment fee'), A.money(totals.fee)) : '') +
        (totals.giftCard > 0 ? sumRow(t('Gift card') + (totals.giftCardCode ? ' (' + totals.giftCardCode + ')' : ''), '-' + A.money(totals.giftCard)) : '') +
        sumRow(t('Total'), A.money(totals.total), true) +
        (o.currency && o.baseCurrency && o.currency !== o.baseCurrency
          ? '<p class="text-sm u-muted">' + esc(t('The customer saw prices in {code}.', { code: o.currency })) + '</p>' : '') +
      '</div>' +

      '<div class="admin-grid admin-grid--2">' +
        '<section class="stack stack--sm"><h3 class="form-label">' + esc(t('Customer')) + '</h3><p class="text-sm">' + esc(contact.name || '-') + '<br>' +
          (contact.email ? '<a class="link" href="mailto:' + esc(contact.email) + '">' + esc(contact.email) + '</a><br>' : '') + (contact.phone ? Shop.components.ltr(esc(contact.phone)) : '') + '</p></section>' +
        '<section class="stack stack--sm"><h3 class="form-label">' + esc(t('Payment')) + '</h3><p class="text-sm">' + esc(payment.label || payment.method || '-') +
          (payment.last4 ? '<br>' + esc(t('Card ending {last4}', { last4: payment.last4 })) : '') +
          (payment.reference ? '<br><span class="u-muted">' + esc(t('Reference {ref}', { ref: payment.reference })) + '</span>' : '') + '</p></section>' +
        '<section class="stack stack--sm text-sm"><h3 class="form-label">' + esc(t('Deliver to')) + '</h3>' + addressHTML(o.shippingAddress) +
          (o.shippingMethod && o.shippingMethod.eta ? '<p class="u-muted">' + esc(o.shippingMethod.eta) + '</p>' : '') + '</section>' +
        '<section class="stack stack--sm text-sm"><h3 class="form-label">' + esc(t('Billing address')) + '</h3>' +
          (sameBilling ? '<p class="u-muted">' + esc(t('Same as the delivery address.')) + '</p>' : addressHTML(o.billingAddress)) + '</section>' +
      '</div>' +

      (o.notes ? '<section class="stack stack--sm"><h3 class="form-label">' + esc(t('Note from the customer')) + '</h3><p class="text-sm admin-pre">' + esc(o.notes) + '</p></section>' : '') +

      '<form class="card card--flat" data-status-form novalidate><div class="card__body">' +
        '<h3 class="form-label">' + esc(t('Change the status')) + '</h3>' +
        '<div class="admin-fields admin-fields--2">' +
          A.field({ label: t('New status'), name: 'status', type: 'select', value: o.status, options: statuses.map((s) => ({ value: s.id, label: s.label })) }) +
          A.field({ label: t('Note (optional)'), name: 'note', value: '', attrs: { maxlength: 200, placeholder: t('e.g. tracking number') } }) +
        '</div>' +
        '<div class="form-actions"><button type="submit" class="btn btn--primary btn--sm">' + esc(t('Save status')) + '</button>' +
          (closed ? '' : '<button type="button" class="btn btn--outline btn--sm" data-close-order="cancelled">' + esc(t('Cancel order')) + '</button>' +
            '<button type="button" class="btn btn--outline btn--sm" data-close-order="refunded">' + esc(t('Refund')) + '</button>') + '</div>' +
        '<p class="form-hint">' + esc(t('Cancelling or refunding puts the pieces back in stock. No money moves here: refund the customer through your payment provider.')) + '</p>' +
      '</div></form>' +

      '<section class="stack stack--sm"><h3 class="form-label">' + esc(t('History')) + '</h3><ol class="timeline">' +
        history.map((h, i) => {
          const s = statuses.find((x) => x.id === h.status);
          return '<li class="timeline__item ' + (i === 0 ? 'is-current' : 'is-done') + '"><span class="timeline__title">' + esc(s ? s.label : h.status) + '</span>' +
            '<span class="timeline__meta">' + esc(A.dateTime(h.at)) + '</span>' + (h.note ? '<p class="timeline__text">' + esc(h.note) + '</p>' : '') + '</li>';
        }).join('') + '</ol></section>' +
    '</div>';
  }

  function footerHTML(o) {
    return '<div class="cluster">' +
      '<a class="btn btn--outline btn--sm" href="' + esc(url('invoice.html', { id: o.id })) + '" target="_blank" rel="noopener">' + icon('printer', 16) + '<span>' + esc(t('Print invoice')) + '</span></a>' +
      '<button type="button" class="btn btn--ghost btn--sm" data-copy-order>' + icon('copy', 16) + '<span>' + esc(t('Copy as text')) + '</span></button>' +
      '</div>';
  }

  function fillDrawer(id) {
    const o = Shop.orders.get(id);
    if (!o) return null;
    const controller = Shop.ui.createDrawer({
      name: DRAWER, title: t('Order {id}', { id: o.id }), side: 'end', className: 'admin-drawer--wide',
      content: orderHTML(o), footer: footerHTML(o)
    });
    const el = controller.el;
    if (!el.hasAttribute('data-wired')) {
      el.setAttribute('data-wired', '');
      el.addEventListener('submit', function (e) {
        const form = e.target.closest('[data-status-form]');
        if (!form) return;
        e.preventDefault();
        const status = form.elements.status.value;
        const note = form.elements.note.value.trim();
        const current = Shop.orders.get(openId);
        if (!current) return;
        if (current.status === status && !note) { Shop.ui.toast(t('The order already has this status.'), { type: 'info' }); return; }
        const done = Shop.orders.setStatus(openId, status, note);
        Shop.ui.toast(done ? t('Order {id} is now: {status}', { id: done.id, status: statusLabel(done.status) }) : t('The status could not be changed.'), { type: done ? 'success' : 'error' });
      });
      el.addEventListener('click', function (e) {
        const closer = e.target.closest('[data-close-order]');
        if (closer) {
          const status = closer.getAttribute('data-close-order');
          const refund = status === 'refunded';
          const idNow = openId;
          Shop.ui.confirm(refund
            ? t('Mark order {id} as refunded? Its pieces go back in stock. Remember to send the money back through your payment provider.', { id: idNow })
            : t('Cancel order {id}? Its pieces go back in stock.', { id: idNow }),
          { title: refund ? t('Refund order') : t('Cancel order'), confirmLabel: refund ? t('Mark as refunded') : t('Cancel the order'), cancelLabel: t('Keep it'), danger: true })
            .then(function (yes) {
              if (!yes) return;
              const done = Shop.orders.setStatus(idNow, status, refund ? t('Refunded by the shop') : t('Cancelled by the shop'));
              if (done) Shop.ui.toast(t('Order {id} is now: {status}', { id: done.id, status: statusLabel(done.status) }), { type: 'success' });
            });
          return;
        }
        if (e.target.closest('[data-copy-order]')) {
          const current = Shop.orders.get(openId);
          if (!current) return;
          Shop.ui.copy(Shop.orders.summaryText(current)).then(function (ok) {
            Shop.ui.toast(ok ? t('The order was copied as text. Paste it into an email or a chat.') : t('Copying is not allowed in this browser.'), { type: ok ? 'success' : 'warning' });
          });
        }
      });
    }
    return controller;
  }

  function statusLabel(id) {
    const s = Shop.orders.statuses().find((x) => x.id === id);
    return s ? s.label : id;
  }

  function openOrder(id, opener) {
    const controller = fillDrawer(id);
    if (!controller) return;
    openId = Shop.orders.get(id).id;
    controller.open(opener);
  }
})();

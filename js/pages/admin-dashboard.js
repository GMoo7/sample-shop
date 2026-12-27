/* ==========================================================================
   ADMIN > DASHBOARD  (admin/index.html)
   The first admin page: money taken, number of orders, a chart of the last
   days, what sells best, the newest orders and what is running out of stock.
   The numbers come from Shop.orders.stats() and Shop.catalog.

   Safe to change: PERIODS (the day buttons), how many rows the lists show
   (RECENT_ROWS, TOP_ROWS, LOW_ROWS) and the wording.
   ========================================================================== */
(function () {
  'use strict';

  const A = Shop.admin;
  const { esc, qs, url } = Shop.util;
  const t = A.t;
  const icon = A.icon;

  const PERIODS = [7, 30, 90];          // the "last N days" buttons
  const RECENT_ROWS = 6;
  const TOP_ROWS = 5;
  const LOW_ROWS = 8;

  let days = 30;
  let box = null;
  let chartWidth = 0;

  A.page({ title: t('Dashboard'), render: render });

  function render(container) {
    box = container;
    box.innerHTML =
      '<div class="admin-head">' +
        '<div class="btn-group btn-group--joined" role="group" aria-label="' + esc(t('Show the numbers for')) + '">' +
          PERIODS.map((n) => '<button type="button" class="btn btn--outline btn--sm" data-days="' + n + '" aria-pressed="' + (n === days) + '">' +
            esc(t('{n} days', { n: n })) + '</button>').join('') +
        '</div>' +
        '<div class="admin-head__actions" data-dash-actions></div>' +
      '</div>' +
      '<div class="admin-page" data-dash></div>';

    box.addEventListener('click', onClick);
    Shop.on('orders:change', draw);
    Shop.on('catalog:change', draw);
    Shop.on('config:change', draw);
    Shop.on('storage:users', draw);
    draw();

    // The chart is drawn at the real width of its box, so its labels stay readable on a phone.
    if (window.ResizeObserver) {
      const redraw = Shop.util.debounce(function () {
        const holder = qs('[data-chart]', box);
        if (holder && Math.abs(holder.clientWidth - chartWidth) > 8) drawChart();
      }, 150);
      new ResizeObserver(redraw).observe(box);
    }
  }

  function onClick(e) {
    const dayBtn = e.target.closest('[data-days]');
    if (dayBtn) {
      days = Number(dayBtn.getAttribute('data-days')) || 30;
      Shop.util.qsa('[data-days]', box).forEach((b) => b.setAttribute('aria-pressed', String(b === dayBtn)));
      draw();
      return;
    }
    if (e.target.closest('[data-seed]')) {
      const made = Shop.orders.seedSample();
      Shop.ui.toast(made ? t('{n} sample orders were added.', { n: made }) : t('Add a product first: sample orders need products.'),
        { type: made ? 'success' : 'warning' });
      return;
    }
    if (e.target.closest('[data-unseed]')) {
      Shop.ui.confirm(t('Remove the sample orders? Real orders are not touched.'), { confirmLabel: t('Remove sample orders'), danger: true })
        .then(function (yes) {
          if (!yes) return;
          const n = Shop.orders.clearSample();
          Shop.ui.toast(t('{n} sample orders were removed.', { n: n }), { type: 'success' });
        });
    }
  }

  /* ---- the numbers ------------------------------------------------------------ */

  function gather() {
    const stats = Shop.orders.stats(days);
    const orders = Shop.orders.all();
    const firstDay = stats.byDay.length ? stats.byDay[0].date : '';
    const cents = stats.byDay.reduce((n, d) => n + Math.round(d.total * 100), 0);
    const paid = stats.byDay.reduce((n, d) => n + d.count, 0);
    const placed = orders.filter((o) => localDay(o.createdAt) >= firstDay).length;
    const products = Shop.catalog.all();
    const threshold = Number(Shop.config.catalog && Shop.config.catalog.lowStockThreshold);
    const limit = isFinite(threshold) ? threshold : 5;
    const low = products.filter((p) => p.stock <= limit).sort((a, b) => a.stock - b.stock || a.name.localeCompare(b.name));
    const people = A.customers().filter((c) => !c.admin && c.type !== 'sample');
    return {
      stats: stats, allTime: Shop.orders.stats('all'), orders: orders,
      revenue: cents / 100, paid: paid, placed: placed, average: paid ? Math.round(cents / paid) / 100 : 0,
      products: products, low: low, soldOut: low.filter((p) => p.stock <= 0).length,
      customers: people.length, accounts: people.filter((c) => c.type === 'account').length,
      hasSample: orders.some((o) => o.sample)
    };
  }

  function localDay(iso) {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    const two = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
  }

  function statCard(label, value, note, href) {
    return '<div class="card stat" data-stat="' + esc(label) + '"><span class="stat__label">' + esc(label) + '</span>' +
      '<span class="stat__value">' + esc(value) + '</span>' +
      (note ? '<span class="stat__delta">' + (href ? '<a class="link" href="' + esc(href) + '">' + esc(note) + '</a>' : esc(note)) + '</span>' : '') + '</div>';
  }

  let last = null;

  function draw() {
    if (!box) return;
    const g = last = gather();
    const s = g.allTime;          // every "all time" number below (g.stats covers the chosen period only)

    qs('[data-dash-actions]', box).innerHTML =
      (g.hasSample
        ? '<button type="button" class="btn btn--outline btn--sm" data-unseed>' + icon('trash', 16) + '<span>' + esc(t('Remove sample orders')) + '</span></button>'
        : '') +
      '<a class="btn btn--primary btn--sm" href="' + esc(url('admin/products.html', { new: 1 })) + '">' + icon('plus', 16) + '<span>' + esc(t('Add a product')) + '</span></a>';

    const period = t('last {n} days', { n: days });
    let html = '<section class="admin-stats" aria-label="' + esc(t('Key numbers')) + '">' +
      statCard(t('Revenue') + ', ' + period, A.money(g.revenue), t('All time: {x}', { x: Shop.components.ltrText(A.money(s.revenue)) })) +
      statCard(t('Orders') + ', ' + period, String(g.placed), t('All time: {x}', { x: s.countAll != null ? s.countAll : s.count })) +
      statCard(t('Average order') + ', ' + period, A.money(g.average), t('All time: {x}', { x: Shop.components.ltrText(A.money(s.average)) })) +
      statCard(t('Customers'), String(g.customers), t('{n} with an account', { n: g.accounts }), url('admin/customers.html')) +
      statCard(t('Products'), String(g.products.length), t('{n} categories', { n: Shop.catalog.categories().length }), url('admin/products.html')) +
      statCard(t('Low on stock'), String(g.low.length), t('{n} sold out', { n: g.soldOut }), url('admin/products.html', { stock: 'low' })) +
      '</section>';

    if (!g.orders.length) {
      html += '<div class="card"><div class="empty-state">' +
        '<div class="empty-state__icon">' + icon('package', 32) + '</div>' +
        '<h2 class="empty-state__title">' + esc(t('No orders yet')) + '</h2>' +
        '<p class="empty-state__text">' + esc(t('Orders placed in this browser show up here. To see how the panel looks with orders in it, add a few sample orders. You can remove them again with one click.')) + '</p>' +
        '<div class="empty-state__actions"><button type="button" class="btn btn--primary" data-seed>' + esc(t('Create sample orders')) + '</button></div>' +
        '</div></div>';
    } else {
      html +=
        '<div class="admin-grid admin-grid--wide">' +
          '<section class="card"><div class="card__header"><h2>' + esc(t('Revenue per day')) + '</h2><span class="text-sm u-muted">' +
            esc(period) + (Shop.config.currency && Shop.config.currency.base ? ' &middot; ' + esc(Shop.config.currency.base) : '') + '</span></div>' +
            '<div class="card__body"><div class="admin-chart" data-chart></div></div></section>' +
          '<section class="card"><div class="card__header"><h2>' + esc(t('Orders by status')) + '</h2><span class="text-sm u-muted">' + esc(t('all time')) + '</span></div>' +
            '<div class="card__body">' + statusList(s.byStatus) + '</div></section>' +
        '</div>' +
        '<div class="admin-grid admin-grid--wide">' +
          '<section class="card"><div class="card__header"><h2>' + esc(t('Newest orders')) + '</h2>' +
            '<a class="link text-sm" href="' + esc(url('admin/orders.html')) + '">' + esc(t('All orders')) + '</a></div>' + recentOrders(g.orders) + '</section>' +
          '<section class="card"><div class="card__header"><h2>' + esc(t('Best sellers')) + '</h2><span class="text-sm u-muted">' + esc(t('all time')) + '</span></div>' +
            '<div class="card__body">' + topProducts(s.topProducts) + '</div></section>' +
        '</div>';
    }

    html += '<section class="card"><div class="card__header"><h2>' + esc(t('Running low')) + '</h2>' +
      '<a class="link text-sm" href="' + esc(url('admin/products.html', { stock: 'low' })) + '">' + esc(t('See all in Products')) + '</a></div>' +
      '<div class="card__body">' + lowStock(g.low) + '</div></section>';

    qs('[data-dash]', box).innerHTML = html;
    drawChart();
  }

  function statusList(byStatus) {
    const rows = Shop.orders.statuses().map((s) => ({ id: s.id, n: byStatus[s.id] || 0 }));
    const max = Math.max(1, ...rows.map((r) => r.n));
    return '<ul class="admin-bars">' + rows.map((r) =>
      '<li><span>' + Shop.components.orderStatus(r.id) + '</span>' +
      '<span class="admin-bars__track" aria-hidden="true"><span class="admin-bars__fill" style="inline-size:' + Math.round((r.n / max) * 100) + '%"></span></span>' +
      '<strong>' + r.n + '</strong></li>').join('') + '</ul>';
  }

  function recentOrders(orders) {
    const rows = orders.slice(0, RECENT_ROWS);
    return '<div class="table-wrap" tabindex="0" role="region" aria-label="' + esc(t('Newest orders')) + '"><table class="table admin-table"><thead><tr>' +
      '<th scope="col">' + esc(t('Order')) + '</th><th scope="col">' + esc(t('Date')) + '</th><th scope="col">' + esc(t('Customer')) + '</th>' +
      '<th scope="col" class="is-end">' + esc(t('Total')) + '</th><th scope="col">' + esc(t('Status')) + '</th></tr></thead><tbody>' +
      rows.map((o) => '<tr><th scope="row"><a class="link" href="' + esc(url('admin/orders.html', { id: o.id })) + '">' + esc(o.id) + '</a></th>' +
        '<td class="u-nowrap">' + esc(A.day(o.createdAt)) + '</td>' +
        '<td><span class="admin-cell-main">' + esc((o.contact && o.contact.name) || '') + '</span></td>' +
        '<td class="is-end u-nowrap">' + esc(A.money(o.totals && o.totals.total)) + '</td>' +
        '<td>' + Shop.components.orderStatus(o.status) + '</td></tr>').join('') +
      '</tbody></table></div>';
  }

  function topProducts(list) {
    const rows = list.slice(0, TOP_ROWS);
    if (!rows.length) return '<p class="u-muted text-sm">' + esc(t('Nothing sold yet.')) + '</p>';
    return '<ol class="admin-list">' + rows.map((p) => {
      const exists = !!Shop.catalog.get(p.id);
      const name = exists
        ? '<a class="link" href="' + esc(url('admin/products.html', { edit: p.id })) + '">' + esc(p.name) + '</a>'
        : esc(p.name);
      return '<li><span class="admin-list__main">' + name + '<small>' + esc(t('{n} sold', { n: p.qty })) + '</small></span>' +
        '<strong class="u-nowrap">' + esc(A.money(p.revenue)) + '</strong></li>';
    }).join('') + '</ol>';
  }

  function lowStock(list) {
    if (!list.length) return '<p class="u-muted text-sm">' + esc(t('Every product has enough stock.')) + '</p>';
    return '<ul class="admin-list">' + list.slice(0, LOW_ROWS).map((p) =>
      '<li>' + Shop.components.productImage(p, { size: 44, className: 'admin-thumb', alt: '' }) +
      '<span class="admin-list__main">' + esc(p.name) + '<small>' + esc(p.sku || '') + '</small></span>' +
      '<span class="badge ' + (p.stock <= 0 ? 'badge--danger' : 'badge--low') + '">' + esc(p.stock <= 0 ? t('Sold out') : t('{n} left', { n: p.stock })) + '</span>' +
      '<a class="btn btn--outline btn--sm" href="' + esc(url('admin/products.html', { edit: p.id })) + '">' + esc(t('Edit')) +
        '<span class="u-sr-only"> ' + esc(p.name) + '</span></a></li>').join('') +
      '</ul>' + (list.length > LOW_ROWS ? '<p class="text-sm u-muted u-mt-3">' + esc(t('and {n} more', { n: list.length - LOW_ROWS })) + '</p>' : '');
  }

  /* ---- chart: one bar per day, drawn as SVG -------------------------------------- */

  function niceMax(value) {
    if (!(value > 0)) return 1;
    const pow = Math.pow(10, Math.floor(Math.log10(value)));
    const unit = value / pow;
    const step = unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 2.5 ? 2.5 : unit <= 5 ? 5 : 10;
    return step * pow;
  }

  function shortNumber(n) {
    try {
      return new Intl.NumberFormat(Shop.i18n.lang(), { notation: 'compact', maximumFractionDigits: 1 }).format(n);
    } catch (err) {
      return n >= 1000 ? (Math.round(n / 100) / 10) + 'k' : String(Math.round(n * 100) / 100);
    }
  }

  function shortDay(key) {
    return Shop.util.formatDate(key, { month: 'short', day: 'numeric' });
  }

  function drawChart() {
    const holder = box && qs('[data-chart]', box);
    if (!holder || !last) return;
    const data = last.stats.byDay;
    const W = chartWidth = Math.max(260, holder.clientWidth || 600);
    const H = 240;
    const rtl = !!(Shop.i18n.isRtl && Shop.i18n.isRtl());
    const m = { top: 12, right: rtl ? 44 : 8, bottom: 26, left: rtl ? 8 : 44 };   // the wide side holds the amounts
    const plotW = W - m.left - m.right;
    const plotH = H - m.top - m.bottom;
    const top = niceMax(Math.max(0, ...data.map((d) => d.total)));
    const band = plotW / Math.max(1, data.length);
    const barW = Math.max(1, Math.min(30, band * 0.68));
    const y = (v) => m.top + plotH - (v / top) * plotH;
    const xOf = (i) => (rtl ? W - m.right - (i + 0.5) * band : m.left + (i + 0.5) * band);
    const id = 'chart-' + days;

    let svg = '';
    for (let i = 0; i <= 4; i++) {
      const v = (top / 4) * i;
      const yy = Math.round(y(v)) + 0.5;
      svg += '<line class="' + (i === 0 ? 'admin-chart__axis' : 'admin-chart__grid') + '" x1="' + m.left + '" x2="' + (W - m.right) + '" y1="' + yy + '" y2="' + yy + '"/>' +
        '<text class="admin-chart__label" x="' + (rtl ? W - m.right + 6 : m.left - 6) + '" y="' + (yy + 4) + '" text-anchor="end">' + esc(shortNumber(v)) + '</text>';
    }

    const every = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(plotW / 62))));
    data.forEach((d, i) => {
      const h = d.total > 0 ? Math.max(2, (d.total / top) * plotH) : 2;
      const x = xOf(i) - barW / 2;
      const tip = shortDay(d.date) + ': ' + A.money(d.total) + ', ' + (d.count === 1 ? t('1 order') : t('{n} orders', { n: d.count }));
      svg += '<rect class="admin-chart__bar' + (d.total > 0 ? '' : ' admin-chart__bar--empty') + '" x="' + x.toFixed(1) + '" y="' + (m.top + plotH - h).toFixed(1) +
        '" width="' + barW.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="' + Math.min(2, barW / 2) + '"><title>' + esc(tip) + '</title></rect>';
      // a label under every few bars, counted back from today so the newest day is always named
      if ((data.length - 1 - i) % every === 0) {
        svg += '<text class="admin-chart__label" x="' + xOf(i).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">' + esc(shortDay(d.date)) + '</text>';
      }
    });

    const best = data.reduce((a, b) => (b.total > a.total ? b : a), data[0] || { total: 0, date: '' });
    const title = t('Revenue per day, last {n} days', { n: days });
    const desc = t('{total} from {orders} paid orders.', { total: Shop.components.ltrText(A.money(last.revenue)), orders: last.paid }) +
      (best && best.total > 0 ? ' ' + t('Best day: {day} with {amount}.', { day: shortDay(best.date), amount: Shop.components.ltrText(A.money(best.total)) }) : '');

    holder.innerHTML =
      '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-labelledby="' + id + '-t ' + id + '-d">' +
        '<title id="' + id + '-t">' + esc(title) + '</title><desc id="' + id + '-d">' + esc(desc) + '</desc>' + svg + '</svg>' +
      '<table class="u-sr-only"><caption>' + esc(title) + '</caption><thead><tr><th scope="col">' + esc(t('Date')) + '</th><th scope="col">' +
        esc(t('Revenue')) + '</th><th scope="col">' + esc(t('Orders')) + '</th></tr></thead><tbody>' +
        data.map((d) => '<tr><th scope="row">' + esc(Shop.util.formatDate(d.date)) + '</th><td>' + esc(A.money(d.total)) + '</td><td>' + d.count + '</td></tr>').join('') +
      '</tbody></table>';
  }
})();

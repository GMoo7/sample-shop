/* ==========================================================================
   DELIVERY AND RETURNS  (shipping-returns.html)
   The policy text is written in shipping-returns.html. This script builds the
   parts that come from your settings, so they can never disagree with the
   checkout: the delivery table (shipping.methods), the list of countries
   (shipping.countries), the free-delivery amount and the cash-on-delivery fee.

   Safe to change: the wording inside t('...').
   Prices, times and countries: edit "shipping" in config/store.config.js.
   ========================================================================== */
(function () {
  'use strict';

  /* The shop facts used in the text of this page. They come from
     config/store.config.js, so when you change the config the page follows.
     In the HTML write  <span data-fill="storeName">...</span>  to show one. */
  function vars() {
    const c = Shop.config || {};
    const s = c.store || {};
    const ship = c.shipping || {};
    const methods = Array.isArray(ship.methods) ? ship.methods : [];
    const method = (id) => methods.find((m) => m && m.id === id) || {};
    const pays = Array.isArray(c.payments) ? c.payments : [];
    const cod = pays.find((p) => p && p.id === 'cod') || {};
    const money = (n) => Shop.money.format(Number(n) || 0);
    const lower = (text) => { const v = String(text || ''); return v.charAt(0).toLowerCase() + v.slice(1); };
    const countries = Array.isArray(ship.countries) ? ship.countries : [];
    return {
      storeName: s.name || '',
      email: s.email || '',
      phone: s.phone || '',
      address: s.address || '',
      hours: s.hours || '',
      foundedYear: s.foundedYear || '',
      freeThreshold: money(ship.freeThreshold),
      standardPrice: money(method('standard').price),
      standardEta: method('standard').eta || '',
      expressPrice: money(method('express').price),
      expressEta: method('express').eta || '',
      pickupEta: lower(method('pickup').eta),
      codFee: money(cod.fee),
      returnDays: Shop.util.get(c, 'returns.days', 30),
      refundDays: Shop.util.get(c, 'returns.refundDays', 5),
      damageDays: Shop.util.get(c, 'returns.damageDays', 7),
      taxLabel: (c.tax && c.tax.label) || 'Tax',
      countries: countries.length > 1
        ? countries.slice(0, -1).join(', ') + ' ' + Shop.i18n.t('and') + ' ' + countries[countries.length - 1]
        : countries.join('')
    };
  }

  /* Puts the facts into the page: data-fill="name" (text), data-fill-href="email|phone"
     (link address) and data-icon="name" (adds an icon in front). */
  function fillPage(v) {
    const { qsa } = Shop.util;
    qsa('[data-fill]').forEach((el) => {
      const value = v[el.getAttribute('data-fill')];
      if (value != null && value !== '') el.textContent = value;
    });
    qsa('[data-fill-href]').forEach((el) => {
      const kind = el.getAttribute('data-fill-href');
      if (kind === 'email' && v.email) el.setAttribute('href', 'mailto:' + v.email);
      if (kind === 'phone' && v.phone) el.setAttribute('href', 'tel:' + v.phone.replace(/[^\d+]/g, ''));
    });
    qsa('[data-icon]').forEach((el) => {
      if (el.querySelector(':scope > .icon, :scope > .feature__icon')) return;
      const icon = Shop.icon(el.getAttribute('data-icon'), 22);
      el.insertAdjacentHTML('afterbegin', el.classList.contains('feature') ? '<span class="feature__icon">' + icon + '</span>' : icon);
    });
  }

  Shop.ready(function () {
    const { esc, qs, url } = Shop.util;
    const t = Shop.i18n.t;
    const v = vars();
    fillPage(v);

    Shop.seo.set({
      title: t('Delivery and returns'),
      description: t('Delivery options, prices and times, the countries {storeName} delivers to and how to return an item.', v)
    });

    const crumbs = qs('[data-breadcrumbs]');
    if (crumbs) {
      crumbs.innerHTML = Shop.components.breadcrumbs([
        { label: t('Home'), href: url('index.html') },
        { label: t('Delivery and returns') }
      ]);
    }

    const config = Shop.config || {};
    const shipping = config.shipping || {};
    const threshold = Number(shipping.freeThreshold) || 0;

    // The "sample text" note shows only while the shop is marked as a demo.
    const note = qs('[data-demo-note]');
    if (note) note.hidden = !(config.store && config.store.demoNotice);

    /* ---- Delivery table ---------------------------------------------------- */
    const methods = (Array.isArray(shipping.methods) ? shipping.methods : []).filter((m) => m && m.name);
    const table = qs('[data-delivery-table]');
    if (table) {
      if (methods.length) {
        const rows = methods.map((m) => {
          const price = Number(m.price) || 0;
          const freeOver = price > 0 && m.freeOverThreshold && threshold > 0;
          return '<tr>' +
            '<th scope="row"><span class="method-name">' + esc(t(m.name)) + '</span>' +
              (m.note ? '<span class="method-note">' + esc(m.note) + '</span>' : '') + '</th>' +
            '<td>' + esc(m.eta ? t(m.eta) : '') + '</td>' +
            '<td>' + (price > 0 ? esc(Shop.money.format(price)) : '<span class="badge badge--success">' + esc(t('Free')) + '</span>') +
              (freeOver ? '<span class="method-note">' + esc(t('Free on orders over {amount}', { amount: Shop.components.ltrText(Shop.money.format(threshold)) })) + '</span>' : '') + '</td>' +
            '</tr>';
        }).join('');
        table.innerHTML = '<table class="table"><caption class="u-sr-only">' + esc(t('Delivery options, times and prices')) + '</caption>' +
          '<thead><tr><th scope="col">' + esc(t('Delivery option')) + '</th><th scope="col">' + esc(t('Arrives in')) + '</th>' +
          '<th scope="col">' + esc(t('Price')) + '</th></tr></thead><tbody>' + rows + '</tbody></table>';
      } else {
        table.outerHTML = '<p class="alert alert--info">' + esc(t('Delivery options are shown at checkout.')) + '</p>';
      }
    }

    /* ---- Side notes that only make sense with certain settings ------------- */
    const freeBox = qs('[data-free-box]');
    const anyFreeOver = methods.some((m) => m.freeOverThreshold && Number(m.price) > 0);
    if (freeBox && !(threshold > 0 && anyFreeOver)) freeBox.hidden = true;

    const cod = (Array.isArray(config.payments) ? config.payments : []).find((p) => p && p.id === 'cod');
    const codBox = qs('[data-cod-box]');
    if (codBox && !(cod && Number(cod.fee) > 0)) codBox.hidden = true;

    /* ---- Countries --------------------------------------------------------- */
    const countries = Array.isArray(shipping.countries) ? shipping.countries.filter(Boolean) : [];
    const countryList = qs('[data-country-list]');
    if (countryList) {
      countryList.innerHTML = countries.map((name) => '<li>' + Shop.icon('map-pin', 16) + '<span>' + esc(name) + '</span></li>').join('');
      if (!countries.length) countryList.closest('section').hidden = true;
    }

    // Opened with a section in the address (shipping-returns.html#returns): go there again
    // now that the header and the rest of the page are in place.
    if (window.location.hash.length > 1) {
      const target = document.getElementById(window.location.hash.slice(1));
      if (target) setTimeout(() => target.scrollIntoView(), 50);
    }
  });
})();

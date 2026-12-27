/* ==========================================================================
   STORE LOCATOR  (stores.html)
   Shows the "stores" list from data/content.js as cards next to a drawn map
   with numbered pins. Choosing a card lights up its pin, and choosing a pin
   lights up its card.

   Safe to change: DIRECTIONS_URL (where "Get directions" goes) and the
   wording inside t('...').
   The stores themselves: edit data/content.js (stores).
   ========================================================================== */
(function () {
  'use strict';

  /* "Get directions" opens this address with the store's address added at the end. */
  const DIRECTIONS_URL = 'https://www.google.com/maps/search/?api=1&query=';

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
    const { esc, qs, qsa, url, clamp } = Shop.util;
    const t = Shop.i18n.t;
    const icon = Shop.icon;
    const v = vars();
    fillPage(v);

    Shop.seo.set({
      title: t('Our stores'),
      description: t('Find a {storeName} store near you: addresses, phone numbers and opening hours.', v)
    });

    const crumbs = qs('[data-breadcrumbs]');
    if (crumbs) {
      crumbs.innerHTML = Shop.components.breadcrumbs([
        { label: t('Home'), href: url('index.html') },
        { label: t('Our stores') }
      ]);
    }

    // The pickup note only makes sense when store pickup is a delivery choice.
    const methods = (Shop.config.shipping && Shop.config.shipping.methods) || [];
    const pickupNote = qs('[data-pickup-note]');
    if (pickupNote && !methods.some((m) => m && m.id === 'pickup')) pickupNote.hidden = true;

    const stores = (Array.isArray(Shop.data.stores) ? Shop.data.stores : []).filter((s) => s && s.name);
    const list = qs('[data-store-list]');
    const pinBox = qs('[data-map-pins]');
    const caption = qs('[data-map-caption]');
    const map = qs('[data-map]');
    if (!list) return;

    if (!stores.length) {
      list.innerHTML = '<li>' + Shop.components.emptyState({
        icon: 'store',
        title: t('We are online only for now'),
        text: t('We do not have a store you can visit yet, but we are happy to answer any question.'),
        ctaLabel: t('Contact us'),
        ctaHref: url('contact.html')
      }) + '</li>';
      const mapColumn = qs('.stores-layout__map');
      if (mapColumn) mapColumn.hidden = true;
      return;
    }

    const place = (s) => [s.address, s.city, s.country].filter(Boolean).join(', ');

    /* ---- Cards ------------------------------------------------------------- */
    list.innerHTML = stores.map((s, i) =>
      '<li><article class="card store-card" data-store="' + i + '"><div class="card__body">' +
        '<div class="store-card__head"><span class="store-card__num" aria-hidden="true">' + (i + 1) + '</span>' +
          '<h2 class="store-card__name">' + esc(s.name) + '</h2></div>' +
        '<ul class="store-card__lines">' +
          (place(s) ? '<li>' + icon('map-pin', 18) + '<span>' + Shop.components.bdi(esc(place(s))) + '</span></li>' : '') +
          (s.hours ? '<li>' + icon('clock', 18) + '<span>' + esc(s.hours) + '</span></li>' : '') +
          (s.phone ? '<li>' + icon('phone', 18) + '<a class="link" href="tel:' + esc(String(s.phone).replace(/[^\d+]/g, '')) + '">' + Shop.components.ltr(esc(s.phone)) + '</a></li>' : '') +
        '</ul>' +
        '<div class="cluster">' +
          '<button class="btn btn--outline btn--sm" type="button" data-store-show="' + i + '" aria-pressed="false">' + icon('map-pin', 16) + '<span>' + esc(t('Show on map')) + '</span></button>' +
          (place(s) ? '<a class="btn btn--ghost btn--sm" href="' + esc(DIRECTIONS_URL + encodeURIComponent(place(s))) + '" target="_blank" rel="noopener noreferrer">' +
            '<span>' + esc(t('Get directions')) + '</span>' + icon('external', 16) + '<span class="u-sr-only">' + esc(t('(opens in a new tab)')) + '</span></a>' : '') +
        '</div>' +
      '</div></article></li>'
    ).join('');

    /* ---- Pins -------------------------------------------------------------- */
    if (pinBox) {
      pinBox.innerHTML = stores.map((s, i) =>
        '<button class="map-pin" type="button" data-store-pin="' + i + '" aria-pressed="false" title="' + esc(s.name) + '"' +
        ' aria-label="' + esc(t('Store {n}: {name}', { n: i + 1, name: s.name })) + '"' +
        ' style="left:' + clamp(Number(s.mapX) || 0, 5, 95) + '%;top:' + clamp(Number(s.mapY) || 0, 14, 98) + '%">' + (i + 1) + '</button>'
      ).join('');
    }

    /* ---- Choosing a store -------------------------------------------------- */
    let current = -1;
    function select(i, from) {
      if (!(i >= 0 && i < stores.length)) return;
      current = i;
      qsa('[data-store]', list).forEach((card) => card.classList.toggle('is-active', Number(card.getAttribute('data-store')) === i));
      qsa('[data-store-show]', list).forEach((b) => b.setAttribute('aria-pressed', String(Number(b.getAttribute('data-store-show')) === i)));
      if (pinBox) {
        qsa('[data-store-pin]', pinBox).forEach((pin) => {
          const on = Number(pin.getAttribute('data-store-pin')) === i;
          pin.classList.toggle('is-active', on);
          pin.setAttribute('aria-pressed', String(on));
        });
      }
      if (caption) {
        caption.innerHTML = '<strong>' + esc(stores[i].name) + '</strong>' + (place(stores[i]) ? ' &middot; ' + esc(place(stores[i])) : '');
      }
      // Bring the other half into view (on a phone the map and the list are far apart).
      if (from === 'pin') {
        const card = qs('[data-store="' + i + '"]', list);
        if (card) card.scrollIntoView({ block: 'nearest' });
      } else if (from === 'card' && map) {
        map.scrollIntoView({ block: 'nearest' });
      }
    }

    if (pinBox) {
      pinBox.addEventListener('click', (e) => {
        const pin = e.target.closest('[data-store-pin]');
        if (pin) select(Number(pin.getAttribute('data-store-pin')), 'pin');
      });
    }
    list.addEventListener('click', (e) => {
      if (e.target.closest('a')) return;                          // phone and directions links work as usual
      const button = e.target.closest('[data-store-show]');
      const card = e.target.closest('[data-store]');
      if (button) select(Number(button.getAttribute('data-store-show')), 'card');
      else if (card) select(Number(card.getAttribute('data-store')), 'hover');
    });
    // With a mouse, pointing at a card is enough to light up its pin.
    list.addEventListener('mouseover', (e) => {
      const card = e.target.closest('[data-store]');
      if (card && Number(card.getAttribute('data-store')) !== current) select(Number(card.getAttribute('data-store')), 'hover');
    });

    select(0, 'start');
  });
})();

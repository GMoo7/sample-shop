/* ==========================================================================
   ABOUT PAGE  (about.html)
   The story text is written in about.html. This script only adds what comes
   from your data: the numbers, the team, the makers and the customer quotes.

   Safe to change: the labels in STATS, and how many quotes show at once.
   The words of the page itself: edit about.html.
   The people and the quotes: edit data/content.js (team, testimonials).
   ========================================================================== */
(function () {
  'use strict';

  const QUOTES_PER_VIEW = 3;      // customer quotes side by side on a wide screen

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
    const { esc, qs, qsa, url } = Shop.util;
    const t = Shop.i18n.t;
    const v = vars();
    fillPage(v);

    Shop.seo.set({
      title: t('About us'),
      description: t('Who we are, how we choose what we sell and the people behind {storeName}.', v)
    });

    const crumbs = qs('[data-breadcrumbs]');
    if (crumbs) {
      crumbs.innerHTML = Shop.components.breadcrumbs([
        { label: t('Home'), href: url('index.html') },
        { label: t('About us') }
      ]);
    }

    /* The picture at the top (a drawing; put a real photo in about.html if you have one). */
    qsa('img[data-art]').forEach((img) => {
      if (!img.getAttribute('src')) img.src = Shop.art.banner(img.getAttribute('data-art'));
    });

    /* Timeline years: data-year="2" means two years after the shop was founded. */
    const founded = Number(v.foundedYear) || 0;
    qsa('[data-year]').forEach((el) => {
      const offset = Number(el.getAttribute('data-year')) || 0;
      if (founded) el.textContent = String(founded + offset);
    });

    /* ---- Numbers ---------------------------------------------------------- */
    const products = Shop.catalog.all();
    const brands = Shop.catalog.brands();
    const stores = Array.isArray(Shop.data.stores) ? Shop.data.stores : [];
    const reviewTotal = products.reduce((sum, p) => sum + (Number(p.reviewCount) || 0), 0);
    const years = founded ? Math.max(1, new Date().getFullYear() - founded) : 0;

    const STATS = [
      founded ? { value: founded, label: t('The year we opened our first showroom') } : null,
      years ? { value: years, label: years === 1 ? t('Year of choosing things carefully') : t('Years of choosing things carefully') } : null,
      products.length ? { value: products.length, label: t('Pieces in the collection today') } : null,
      brands.length ? { value: brands.length, label: t('Workshops and makers we work with') } : null,
      stores.length ? { value: stores.length, label: stores.length === 1 ? t('Showroom you can visit') : t('Showrooms you can visit') } : null,
      reviewTotal ? { value: reviewTotal.toLocaleString(), label: t('Customer reviews so far') } : null
    ].filter(Boolean).slice(0, 4);

    const statBox = qs('[data-stats]');
    if (statBox) {
      statBox.innerHTML = STATS.map((s) =>
        '<div class="stat"><span class="stat__value">' + esc(s.value) + '</span><span class="stat__label">' + esc(s.label) + '</span></div>'
      ).join('');
      if (!STATS.length) statBox.closest('section').hidden = true;
    }

    /* ---- Team ------------------------------------------------------------- */
    const team = Array.isArray(Shop.data.team) ? Shop.data.team.filter((m) => m && m.name) : [];
    const teamBox = qs('[data-team]');
    if (teamBox) {
      teamBox.innerHTML = team.map((m) =>
        '<article class="card team-card"><div class="card__body">' +
          '<div class="team-card__head">' +
            '<img class="avatar avatar--lg" src="' + esc(Shop.art.avatar(m.name)) + '" alt="" width="64" height="64" loading="lazy">' +
            '<div><h3 class="team-card__name">' + esc(m.name) + '</h3>' +
            (m.role ? '<p class="team-card__role">' + esc(m.role) + '</p>' : '') + '</div>' +
          '</div>' +
          (m.bio ? '<p class="team-card__bio">' + esc(m.bio) + '</p>' : '') +
        '</div></article>'
      ).join('');
      if (!team.length) qs('[data-team-section]').hidden = true;
    }

    /* ---- Makers ----------------------------------------------------------- */
    const makersBox = qs('[data-makers]');
    if (makersBox) {
      makersBox.innerHTML = brands.map((b) =>
        '<li><a href="' + esc(url('shop.html', { brand: b.name })) + '">' +
          '<span class="brand-strip__name">' + esc(b.name) + '</span>' +
          '<span class="brand-strip__count">' + esc(b.count === 1 ? t('1 item') : t('{n} items', { n: b.count })) + '</span>' +
        '</a></li>'
      ).join('');
      if (!brands.length) qs('[data-makers-section]').hidden = true;
    }

    /* ---- Customer quotes -------------------------------------------------- */
    const quotes = Array.isArray(Shop.data.testimonials) ? Shop.data.testimonials.filter((q) => q && q.quote) : [];
    const quotesBox = qs('[data-quotes]');
    if (quotesBox) {
      const card = (q) =>
        '<figure class="quote-card">' +
          (q.rating ? '<div class="rating">' + Shop.ui.stars(q.rating) + '</div>' : '') +
          '<blockquote class="quote-card__text">&ldquo;' + esc(q.quote) + '&rdquo;</blockquote>' +
          '<figcaption class="quote-card__who">' +
            '<img class="avatar" src="' + esc(Shop.art.avatar(q.name)) + '" alt="" width="40" height="40" loading="lazy">' +
            '<span><span class="quote-card__name">' + esc(q.name || '') + '</span>' +
            (q.role ? '<span class="quote-card__role">' + esc(q.role) + '</span>' : '') + '</span>' +
          '</figcaption>' +
        '</figure>';
      if (quotes.length > QUOTES_PER_VIEW) {
        quotesBox.innerHTML = '<div class="carousel" data-carousel data-per-view="' + QUOTES_PER_VIEW + '" aria-label="' + esc(t('Customer quotes')) + '">' +
          '<div class="carousel__track">' + quotes.map((q) => '<div class="carousel__slide">' + card(q) + '</div>').join('') + '</div></div>';
      } else {
        quotesBox.innerHTML = '<div class="grid grid--3">' + quotes.map(card).join('') + '</div>';
      }
      Shop.ui.init(quotesBox);
      if (!quotes.length) qs('[data-quotes-section]').hidden = true;
    }
  });
})();

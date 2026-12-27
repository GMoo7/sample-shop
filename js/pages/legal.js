/* ==========================================================================
   PRIVACY POLICY and TERMS  (privacy.html, terms.html - one script for both)
   The policy text is written in the two HTML files. This script:
     - fills in your shop name and contact details from config/store.config.js
     - builds the "On this page" list from the section headings
     - shows the "last updated" date in the visitor's language
     - runs the "Clear my saved data on this device" button (privacy page)

   Safe to change: SAVED_NAMES (the friendly names of what the site saves in
   the browser) and the wording inside t('...').
   The policy text itself: edit privacy.html and terms.html.
   ========================================================================== */
(function () {
  'use strict';

  /* Friendly names for what the shop saves in the visitor's browser
     (storage key -> words shown on the privacy page). */
  const SAVED_NAMES = {
    'cart': 'your cart',
    'cart-saved': 'items saved for later',
    'cart-meta': 'your delivery choice and discount code',
    'wishlist': 'your wishlist',
    'compare': 'your compare list',
    'recent': 'recently viewed products',
    'users': 'accounts created in this browser',
    'session': 'your sign-in',
    'addresses': 'saved addresses',
    'orders': 'your orders',
    'reviews': 'reviews you wrote',
    'newsletter': 'your newsletter sign-up',
    'search-recent': 'recent searches',
    'lang': 'your language',
    'currency': 'your currency',
    'theme-mode': 'light or dark mode',
    'cookie-consent': 'your cookie choice',
    'newsletter-popup-seen': 'a note that you have seen the newsletter pop-up',
    'analytics': 'visit statistics',
    'giftcards-used': 'gift cards you used',
    'messages': 'messages you sent us',
    'config-overrides': 'shop settings changed in the admin panel',
    'catalog': 'product changes made in the admin panel'
  };
  const OWNER_KEYS = ['config-overrides', 'catalog'];     // only the shop owner has these

  const PAGES = {
    privacy: { title: 'Privacy policy', description: 'What personal information {storeName} collects, why, how long we keep it and the choices you have.' },
    terms: { title: 'Terms and conditions', description: 'The terms that apply when you use this website and buy from {storeName}.' }
  };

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
    const { esc, qs, qsa, url, formatDate, slugify } = Shop.util;
    const t = Shop.i18n.t;
    const v = vars();
    fillPage(v);

    const which = document.body.getAttribute('data-page') === 'terms' ? 'terms' : 'privacy';
    const page = PAGES[which];

    Shop.seo.set({ title: t(page.title), description: t(page.description, v) });

    const crumbs = qs('[data-breadcrumbs]');
    if (crumbs) {
      crumbs.innerHTML = Shop.components.breadcrumbs([
        { label: t('Home'), href: url('index.html') },
        { label: t(page.title) }
      ]);
    }

    // "Last updated": written as <time datetime="2026-12-01">, shown in the visitor's language.
    qsa('time[data-date]').forEach((el) => {
      const shown = formatDate(el.getAttribute('datetime'), { year: 'numeric', month: 'long', day: 'numeric' });
      if (shown) el.textContent = shown;
    });

    /* ---- "On this page" ---------------------------------------------------- */
    const text = qs('[data-legal-text]');
    const toc = qs('[data-toc]');
    const heads = text ? qsa('h2', text).filter((h) => h.parentElement === text) : [];
    heads.forEach((h, i) => { if (!h.id) h.id = slugify(h.textContent) || 'section-' + (i + 1); });
    if (toc) {
      toc.innerHTML = heads.map((h) => '<li><a href="#' + esc(h.id) + '">' + esc(h.textContent.trim()) + '</a></li>').join('');
      if (!heads.length) toc.closest('aside, nav').hidden = true;

      // Mark the section being read (the last heading that has reached the top of the window).
      const links = qsa('a', toc);
      const setCurrent = (id) => links.forEach((a) => {
        const on = a.getAttribute('href') === '#' + id;
        a.classList.toggle('is-current', on);
        if (on) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
      });
      if (heads.length) {
        let chosen = null;        // the section picked from the list ...
        let chosenAt = 0;         // ... and when (the page needs a moment to scroll there)
        let waiting = false;
        const update = () => {
          waiting = false;
          const offset = Math.max(parseFloat(window.getComputedStyle(document.documentElement).scrollPaddingTop) || 0,
            parseFloat(window.getComputedStyle(heads[0]).scrollMarginTop) || 0);
          let at = 0;
          heads.forEach((h, i) => { if (h.getBoundingClientRect().top <= offset + 24) at = i; });
          const page = document.documentElement;
          if (window.innerHeight + window.scrollY >= page.scrollHeight - 4) at = heads.length - 1;   // end of the page
          if (chosen) {
            const i = heads.indexOf(chosen);
            const top = chosen.getBoundingClientRect().top;
            const settling = Date.now() - chosenAt < 1500;
            if (settling || (i >= at && top >= 0 && top < window.innerHeight)) at = i; else chosen = null;
          }
          setCurrent(heads[at].id);
        };
        const later = () => { if (!waiting) { waiting = true; window.requestAnimationFrame(update); } };
        const choose = (id) => { chosen = heads.find((h) => h.id === id) || null; chosenAt = Date.now(); later(); };
        window.addEventListener('scroll', later, { passive: true });
        window.addEventListener('resize', later);
        window.addEventListener('hashchange', () => choose(window.location.hash.slice(1)));
        toc.addEventListener('click', (e) => {
          const a = e.target.closest('a');
          if (a) choose(a.getAttribute('href').slice(1));
        });
        if (window.location.hash) choose(window.location.hash.slice(1)); else update();
      }
    }

    // Opened with a section in the address (privacy.html#cookies): go there again
    // now that the header and the rest of the page are in place.
    if (window.location.hash.length > 1) {
      const target = document.getElementById(window.location.hash.slice(1));
      if (target) setTimeout(() => target.scrollIntoView(), 50);
    }

    /* ---- What is saved in this browser, and the button that clears it ------ */
    const localNote = qs('[data-local-note]');
    if (localNote) localNote.hidden = !Shop.backend.isLocal();

    const summary = qs('[data-saved-summary]');
    function showSaved() {
      if (!summary) return;
      const keys = Shop.store.keys();
      const names = keys.map((k) => (SAVED_NAMES[k] ? t(SAVED_NAMES[k]) : '')).filter(Boolean);
      const unnamed = keys.length - names.length;
      if (unnamed > 0) names.push(unnamed === 1 ? t('1 other small setting') : t('{n} other small settings', { n: unnamed }));
      summary.textContent = keys.length
        ? t('Saved in this browser right now: {list}.', { list: names.join(', ') })
        : t('Nothing is saved in this browser right now.');
    }
    showSaved();

    const clear = qs('[data-clear-data]');
    if (clear) {
      clear.addEventListener('click', function () {
        const keys = Shop.store.keys();
        const owner = OWNER_KEYS.some((k) => keys.indexOf(k) >= 0);
        const message = t('This empties your cart and wishlist, signs you out and removes your orders, addresses and preferences from this browser. It cannot be undone.') +
          (owner ? ' ' + t('It also removes the shop settings and product changes made in the admin panel on this device.') : '');
        Shop.ui.confirm(message, {
          title: t('Clear everything saved on this device?'),
          confirmLabel: t('Yes, clear it'),
          cancelLabel: t('Keep it'),
          danger: true
        }).then((yes) => {
          if (!yes) return;
          Shop.store.clearAll();
          // The dark/light choice is mirrored under its own name so pages can read it early.
          try { window.localStorage.removeItem('shop-theme-mode'); } catch (e) { /* storage blocked */ }
          clear.disabled = true;
          showSaved();
          Shop.ui.toast(t('Done. Everything this site saved on this device has been removed.'), { type: 'success' });
          setTimeout(() => window.location.reload(), 1500);
        });
      });
    }
  });
})();

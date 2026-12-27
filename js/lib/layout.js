/* ==========================================================================
   LAYOUT  -  Shop.layout
   Builds the parts every shop page shares, so no page has to repeat them:
   the notice bar, the header (logo, menu, search, currency, language,
   dark mode, account, wishlist, cart), the phone menu, the slide-in cart,
   the footer, the cookie notice, the "back to top" button and the compare bar.
   The look is in css/layout.css.

   Public API
     render()      builds everything into <div id="site-header"> and <div id="site-footer">.
                   Safe to call again. On pages with <body data-layout="none"> or
                   <body data-layout="admin"> it builds nothing (no header, footer, phone menu,
                   slide-in cart, cookie notice or bars), but the buttons listed under
                   "Useful on any page" still work there.
                   If the address ends in #something, the page jumps to that spot once more
                   after it is built (the header is added late, which moves everything down).
     refresh()     re-reads the counts, the account link, the slide-in cart and the compare bar
     openCart()    closeCart()        the slide-in cart
     openSearch()  closeSearch()      the search pop-up (phones and small screens)   (extra)

   Useful on any page (kept up to date by this file):
     data-cart-count  data-wishlist-count  data-compare-count   text = the live number
     <form data-newsletter-form> with <input name="email">       signs up to the newsletter
     data-search-open                                            a button that opens the search pop-up
     data-theme-toggle                                           a button that switches light / dark
     data-logout                                                 a button that signs the visitor out
     data-set-currency="USD"  data-set-lang="es"                 buttons that switch currency / language
     <select data-currency-select>  <select data-lang-select>    the same, as drop-down lists

   RESERVED NAMES. This file listens on the whole page for the attributes above and for
   the ones below. Do not use them for anything else in your own pages:
     data-search-form  data-search-input  data-search-panel  data-search-term  data-search-clear
     data-cookie  data-cookie-banner  data-back-to-top  data-announce  data-announce-close
     data-compare-bar  data-compare-slot  data-compare-clear  data-compare-remove
     data-cart-label  data-wishlist-label  data-account-slot  data-menu-account
     data-mini-cart  data-mini-cart-foot  data-mega  data-layout-top  data-layout-extras
     and the drawer names "cart" and "menu" (data-drawer="cart", data-drawer-open="menu").

   Where the content comes from (config/store.config.js):
     store, nav, announcements, footer, social, payments, features, currency, languages.
   Safe to change: the words (they are also the translation keys in data/i18n.js),
   the file names in PAGES and the timings just below.
   ========================================================================== */
(function () {
  'use strict';
  const Shop = (window.Shop = window.Shop || {});

  /* File names of the pages the header and footer link to. */
  const PAGES = {
    home: 'index.html', shop: 'shop.html', cart: 'cart.html', checkout: 'checkout.html',
    account: 'account.html', login: 'login.html', wishlist: 'wishlist.html', compare: 'compare.html',
    privacy: 'privacy.html', admin: 'admin/index.html'
  };
  const ANNOUNCE_EVERY = 5000;      // milliseconds between two notices in the top bar
  const BACK_TO_TOP_AFTER = 600;    // pixels scrolled before the "back to top" button shows
  const SUGGEST_COUNT = 5;          // products shown under the search box
  const QUICK_LINKS = [             // extra links inside the big "Shop" menu
    { label: 'New in', filter: 'new' },
    { label: 'Bestsellers', filter: 'bestsellers' },
    { label: 'Sale', filter: 'sale', highlight: true }
  ];

  /* ---- small helpers (each one still works if another library is missing) -- */
  const util = () => Shop.util || {};
  const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (s) => (util().esc ? util().esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ENTITIES[c]));
  const fill = (text, vars) => String(text).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] != null ? vars[k] : m));
  const t = (text, vars) => (Shop.i18n && Shop.i18n.t ? Shop.i18n.t(text, vars) : fill(text, vars));
  const te = (text, vars) => esc(t(text, vars));
  const cfg = () => Shop.config || window.SHOP_CONFIG || {};
  const store = () => cfg().store || {};
  const feature = (name) => !(cfg().features && cfg().features[name] === false);
  const icon = (name, size) => (typeof Shop.icon === 'function' ? Shop.icon(name, size) : '');
  const money = (n) => (Shop.money && Shop.money.format ? Shop.money.format(n) : (Number(n) || 0).toFixed(2));
  /* Right-to-left languages: ltr() keeps a phone number or "-$5.00" reading left to right, bdi() keeps a name
     or an address in its own direction (both take escaped HTML). ltrText() does the first for plain text,
     with invisible marks, and only in a right-to-left language. */
  const ltr = (html) => '<bdi dir="ltr">' + html + '</bdi>';
  const bdi = (html) => '<bdi>' + html + '</bdi>';
  const ltrText = (text) => (Shop.i18n && Shop.i18n.isRtl && Shop.i18n.isRtl() ? '\u2066' + text + '\u2069' : String(text));
  // A link from the settings that would run code (javascript:, data:, vbscript:) is never printed.
  const link = (path, params) => {
    if (/^\s*(javascript|data|vbscript):/i.test(String(path))) return '#';
    return util().url ? util().url(path, params) : (Shop.root || '') + path;
  };
  const asset = (src) => (/^([a-z][a-z0-9+.-]*:|\/)/i.test(String(src)) ? String(src) : (Shop.root || '') + src);
  const qs = (sel, root) => (root || document).querySelector(sel);
  const qsa = (sel, root) => Array.prototype.slice.call((root || document).querySelectorAll(sel));
  const closest = (target, selector) => (target && target.closest ? target.closest(selector) : null);
  const toast = (message, opts) => { if (message && Shop.ui && Shop.ui.toast) Shop.ui.toast(message, opts || {}); };
  const safe = (fn) => { try { return fn(); } catch (err) { if (window.console) console.error('[shop] layout', err); return undefined; } };
  const debounce = (fn, ms) => {
    let timer = 0;
    return function () { const args = arguments; clearTimeout(timer); timer = setTimeout(() => fn.apply(null, args), ms); };
  };
  const C = () => Shop.components || {};
  const categories = () => (Shop.catalog && Shop.catalog.categories ? Shop.catalog.categories() || [] : (Shop.data && Shop.data.categories) || []);
  const countText = (n) => (n === 1 ? t('1 item') : t('{n} items', { n }));
  const badgeText = (n) => (n > 99 ? '99+' : String(n));
  const sessionKey = (name) => String(cfg().storagePrefix || 'shop:') + name;
  const sessionGet = (name) => { try { return window.sessionStorage.getItem(sessionKey(name)); } catch (e) { return null; } };
  const sessionSet = (name, value) => { try { window.sessionStorage.setItem(sessionKey(name), value); } catch (e) { /* not saved */ } };

  let announceTimer = 0;
  let megaCtl = null;               // the big "Shop" menu of the current header
  let searchModal = null;           // the open search pop-up, if any
  let wired = false;

  /* ---- which menu link is the page we are on -------------------------------- */
  function currentNavIndex(items) {
    const here = (window.location.pathname.split('/').pop() || PAGES.home).toLowerCase();
    const params = new URLSearchParams(window.location.search);
    let best = -1;
    let bestScore = 0;
    items.forEach((item, i) => {
      const href = String(item.href || '').split('#')[0];
      if (!href || /^([a-z][a-z0-9+.-]*:|\/\/)/i.test(href)) return;
      const parts = href.split('?');
      if ((parts[0].split('/').pop() || PAGES.home).toLowerCase() !== here) return;
      let score = 1;
      let ok = true;
      new URLSearchParams(parts[1] || '').forEach((value, key) => { if (params.get(key) === value) score++; else ok = false; });
      if (ok && score > bestScore) { best = i; bestScore = score; }
    });
    return best;
  }

  /* ---- pieces of the header --------------------------------------------------- */
  function logoHTML() {
    const s = store();
    const name = s.logoText || s.name || '';
    const inner = s.logoImage
      ? '<img class="site-logo__img" src="' + esc(asset(s.logoImage)) + '" alt="' + esc(s.name || name) + '">'
      : '<span class="site-logo__text" dir="auto">' + esc(name) + '</span>';     // dir="auto": "Nook & Co." keeps its full stop at the end in a right-to-left language
    return '<a class="site-logo" href="' + esc(link(PAGES.home)) + '">' + inner + '</a>';
  }

  function navHTML() {
    const items = Array.isArray(cfg().nav) ? cfg().nav : [];
    if (!items.length) return '';
    const current = currentNavIndex(items);
    const hasCats = categories().length > 0;
    let html = '<nav class="site-nav" aria-label="' + te('Main menu') + '"><ul class="site-nav__list">';
    items.forEach((item, i) => {
      const cls = 'site-nav__link' + (item.highlight ? ' site-nav__link--sale' : '');
      const cur = i === current ? ' aria-current="page"' : '';
      const href = esc(link(item.href || PAGES.shop));
      if (item.mega && hasCats) {
        html += '<li class="site-nav__item site-nav__item--mega" data-mega>' +
          '<a class="' + cls + '" href="' + href + '"' + cur + ' aria-haspopup="true" aria-expanded="false" aria-controls="site-mega" data-mega-trigger>' +
          '<span>' + te(item.label) + '</span>' + icon('chevron-down', 14) + '</a>' +
          '<div class="mega" id="site-mega" data-mega-panel hidden></div></li>';
      } else {
        html += '<li class="site-nav__item"><a class="' + cls + '" href="' + href + '"' + cur + '>' + te(item.label) + '</a></li>';
      }
    });
    return html + '</ul></nav>';
  }

  /* The inside of the big menu is only built the first time it opens. */
  function megaHTML() {
    const art = Shop.art && Shop.art.category ? Shop.art.category : null;
    const cats = categories().map((c) => {
      let src = '';
      if (art) { try { src = art(c); } catch (e) { src = ''; } }
      const count = Number(c.count);
      return '<li><a class="mega__cat" href="' + esc(link(PAGES.shop, { category: c.slug })) + '">' +
        (src ? '<img class="mega__thumb" src="' + esc(src) + '" alt="" width="56" height="56" loading="lazy" decoding="async">' : '') +
        '<span class="mega__label"><span class="mega__name">' + te(c.name) + '</span>' +
        (Number.isFinite(count) ? '<span class="mega__count">' + esc(countText(count)) + '</span>' : '') + '</span></a></li>';
    }).join('');
    const quick = QUICK_LINKS.map((q) =>
      '<li><a class="mega__quick' + (q.highlight ? ' mega__quick--sale' : '') + '" href="' + esc(link(PAGES.shop, { filter: q.filter })) + '">' + te(q.label) + '</a></li>').join('');
    return '<div class="container mega__inner">' +
      '<div class="mega__main"><p class="mega__title">' + te('Shop by room') + '</p><ul class="mega__cats">' + cats + '</ul></div>' +
      '<div class="mega__side"><p class="mega__title">' + te('Quick links') + '</p><ul class="mega__links">' + quick + '</ul>' +
      '<a class="btn btn--outline btn--sm mega__all" href="' + esc(link(PAGES.shop)) + '">' + te('Shop all products') + '</a></div></div>';
  }

  function searchFormHTML(kind) {
    const id = 'site-search-' + kind;
    const onShop = Shop.page === 'shop' && util().param ? util().param('q') || '' : '';
    return '<form class="site-search site-search--' + kind + '" role="search" action="' + esc(link(PAGES.shop)) + '" method="get" data-search-form>' +
      '<label class="u-sr-only" for="' + id + '">' + te('Search products') + '</label>' +
      '<span class="site-search__icon">' + icon('search', 18) + '</span>' +
      '<input class="site-search__input" id="' + id + '" type="search" name="q" value="' + esc(onShop) + '" placeholder="' + te('Search products') + '"' +
      ' autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="search" role="combobox" aria-expanded="false"' +
      ' aria-autocomplete="list" aria-controls="' + id + '-list" data-search-input' + (kind === 'overlay' ? ' data-autofocus' : '') + '>' +
      '<div class="search-suggest" id="' + id + '-list" role="listbox" aria-label="' + te('Search suggestions') + '" data-search-panel hidden></div>' +
      '</form>';
  }

  function pickerHTML(kind, label, current, items) {
    return '<div class="dropdown dropdown--end site-picker" data-dropdown>' +
      '<button type="button" class="dropdown__toggle site-tool site-tool--text" aria-label="' + esc(label + ': ' + current) + '">' +
      '<span class="site-tool__code">' + esc(current) + '</span>' + icon('chevron-down', 14) + '</button>' +
      '<ul class="dropdown__menu">' + items.map((it) =>
        '<li><button type="button" data-set-' + kind + '="' + esc(it.value) + '"' + (it.on ? ' aria-current="true"' : '') + '>' +
        '<span>' + esc(it.label) + '</span>' + (it.note ? '<span class="site-picker__note">' + esc(it.note) + '</span>' : '') + '</button></li>').join('') +
      '</ul></div>';
  }

  const currencies = () => (feature('multiCurrency') && Shop.money && Shop.money.list ? Shop.money.list() : []);
  const languages = () => (feature('multiLanguage') && Shop.i18n && Shop.i18n.list ? Shop.i18n.list() : []);
  const currencyNow = () => (Shop.money && Shop.money.current ? Shop.money.current().code : '');
  const languageNow = () => (Shop.i18n && Shop.i18n.lang ? Shop.i18n.lang() : 'en');

  function currencyPickerHTML() {
    const list = currencies();
    if (list.length < 2) return '';
    const now = currencyNow();
    return pickerHTML('currency', t('Currency'), now, list.map((c) => ({ value: c.code, label: c.code, note: String(c.symbol || '').trim(), on: c.code === now })));
  }

  function languagePickerHTML() {
    const list = languages();
    if (list.length < 2) return '';
    const now = languageNow();
    return pickerHTML('lang', t('Language'), String(now).toUpperCase(), list.map((l) => ({ value: l.code, label: l.name || l.code, on: l.code === now })));
  }

  function selectHTML(kind, label, list, now) {
    if (list.length < 2) return '';
    return '<label class="site-pref"><span class="site-pref__label">' + esc(label) + '</span>' +
      '<select class="select select--sm" data-' + kind + '-select>' + list.map((it) =>
        '<option value="' + esc(it.value) + '"' + (it.value === now ? ' selected' : '') + '>' + esc(it.label) + '</option>').join('') + '</select></label>';
  }
  const currencySelectHTML = () => selectHTML('currency', t('Currency'),
    currencies().map((c) => ({ value: c.code, label: c.code + (c.symbol ? ' (' + String(c.symbol).trim() + ')' : '') })), currencyNow());
  const languageSelectHTML = () => selectHTML('lang', t('Language'),
    languages().map((l) => ({ value: l.code, label: l.name || l.code })), languageNow());

  function themeButtonHTML(withText) {
    if (!feature('darkMode') || !Shop.theme || !Shop.theme.toggle) return '';
    const dark = !!Shop.theme.isDark();
    return '<button type="button" class="' + (withText ? 'site-pref site-pref--button' : 'site-tool') + '" data-theme-toggle aria-pressed="' + dark + '"' +
      (withText ? '' : ' aria-label="' + te('Dark mode') + '" title="' + te('Dark mode') + '"') + '>' + icon(dark ? 'sun' : 'moon', withText ? 18 : 22) +
      (withText ? '<span>' + te('Dark mode') + '</span>' : '') + '</button>';
  }

  function currentUser() { return Shop.auth && Shop.auth.user ? Shop.auth.user() : null; }
  function firstName(user) { return user ? String(user.name || '').trim().split(/\s+/)[0] : ''; }

  function accountHTML() {
    const user = currentUser();
    const name = firstName(user);
    const label = user ? t('Your account') + (name ? ', ' + name : '') : t('Sign in');
    return '<a class="site-tool site-tool--account" href="' + esc(link(user ? PAGES.account : PAGES.login)) + '" aria-label="' + esc(label) + '" title="' + esc(label) + '">' +
      icon('user', 22) + (name ? '<span class="site-tool__name" aria-hidden="true">' + esc(name) + '</span>' : '') + '</a>';
  }

  function countBadge(kind, n) {
    return '<span class="count-badge" data-' + kind + '-count aria-hidden="true"' + (n > 0 ? '' : ' hidden') + '>' + badgeText(n) + '</span>';
  }

  function toolsHTML() {
    const cartCount = Shop.cart ? Shop.cart.count() : 0;
    const wishCount = Shop.wishlist ? Shop.wishlist.count() : 0;
    const onCartPage = Shop.page === 'cart' || Shop.page === 'checkout';
    const cartLabel = esc(t('Cart') + ', ' + countText(cartCount));
    let html = '<div class="site-tools">';
    html += '<button type="button" class="site-tool site-tool--search" data-search-open aria-label="' + te('Search') + '" title="' + te('Search') + '">' + icon('search', 22) + '</button>';
    html += currencyPickerHTML() + languagePickerHTML() + themeButtonHTML(false);
    html += '<span class="site-tools__slot" data-account-slot>' + accountHTML() + '</span>';
    if (feature('wishlist') && Shop.wishlist) {
      html += '<a class="site-tool site-tool--wishlist" href="' + esc(link(PAGES.wishlist)) + '" aria-label="' + esc(t('Wishlist') + ', ' + countText(wishCount)) + '"' +
        ' title="' + te('Wishlist') + '" data-wishlist-label>' + icon('heart', 22) + countBadge('wishlist', wishCount) + '</a>';
    }
    html += onCartPage
      ? '<a class="site-tool site-tool--cart" href="' + esc(link(PAGES.cart)) + '" aria-label="' + cartLabel + '" title="' + te('Cart') + '" data-cart-label>'
      : '<button type="button" class="site-tool site-tool--cart" data-drawer-open="cart" aria-label="' + cartLabel + '" title="' + te('Cart') + '" data-cart-label>';
    html += icon('bag', 22) + countBadge('cart', cartCount) + (onCartPage ? '</a>' : '</button>');
    return html + '</div>';
  }

  function headerHTML() {
    return '<header class="site-header"><div class="container site-header__inner">' +
      '<button type="button" class="site-tool site-header__menu" data-drawer-open="menu" aria-label="' + te('Open menu') + '">' + icon('menu', 24) + '</button>' +
      logoHTML() + navHTML() + searchFormHTML('header') + toolsHTML() +
      '</div></header>';
  }

  /* ---- notice bars above the header -------------------------------------------- */
  function announcements() {
    const threshold = Number(cfg().shipping && cfg().shipping.freeThreshold) || 0;
    return (Array.isArray(cfg().announcements) ? cfg().announcements : [])
      .filter((text) => text && (threshold > 0 || String(text).indexOf('{freeThreshold}') < 0))
      .map((text) => t(text, { freeThreshold: ltrText(money(threshold)) }));
  }

  function topBarHTML() {
    let html = '';
    if (store().demoNotice) {
      html += '<div class="demo-strip"><div class="container">' + icon('info', 14) +
        '<span>' + te('Sample store: no real orders are taken and no payments are charged.') + '</span></div></div>';
    }
    const list = announcements();
    if (feature('announcementBar') && list.length && sessionGet('announce-dismissed') !== '1') {
      html += '<div class="announce" role="region" aria-label="' + te('Announcements') + '" data-announce><div class="container announce__inner">' +
        '<p class="announce__text" data-announce-text>' + esc(list[0]) + '</p>' +
        '<button type="button" class="announce__close" data-announce-close aria-label="' + te('Hide announcements') + '">' + icon('close', 16) + '</button>' +
        '</div></div>';
    }
    return html;
  }

  function startAnnouncements(bar) {
    clearInterval(announceTimer);
    const list = announcements();
    const text = bar && qs('[data-announce-text]', bar);
    if (!text || list.length < 2) return;
    let still = false;
    try { still = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { still = false; }
    if (still) return;
    let at = 0;
    announceTimer = setInterval(() => {
      if (!text.isConnected) { clearInterval(announceTimer); return; }
      if (bar.matches(':hover') || bar.contains(document.activeElement)) return;      // wait while someone reads it
      at = (at + 1) % list.length;
      text.classList.add('is-changing');
      setTimeout(() => { text.textContent = list[at]; text.classList.remove('is-changing'); }, 220);
    }, ANNOUNCE_EVERY);
  }

  /* ---- phone menu (slides in from the start side) -------------------------------- */
  function menuAccountHTML() {
    const user = currentUser();
    const wishCount = Shop.wishlist ? Shop.wishlist.count() : 0;
    let html = '';
    if (user) {
      html += '<p class="m-menu__hello">' + te('Hello, {name}', { name: firstName(user) || user.email || '' }) + '</p>';
      html += '<a class="m-menu__link" href="' + esc(link(PAGES.account)) + '">' + icon('user', 20) + '<span>' + te('Your account') + '</span></a>';
    } else {
      html += '<a class="m-menu__link" href="' + esc(link(PAGES.login)) + '">' + icon('user', 20) + '<span>' + te('Sign in or create account') + '</span></a>';
    }
    if (feature('wishlist') && Shop.wishlist) {
      html += '<a class="m-menu__link" href="' + esc(link(PAGES.wishlist)) + '">' + icon('heart', 20) + '<span>' + te('Wishlist') + '</span>' +
        '<span class="m-menu__count" data-wishlist-count' + (wishCount > 0 ? '' : ' hidden') + '>' + badgeText(wishCount) + '</span></a>';
    }
    if (feature('compare') && Shop.compare) {
      const n = Shop.compare.count();
      html += '<a class="m-menu__link" href="' + esc(link(PAGES.compare)) + '">' + icon('compare', 20) + '<span>' + te('Compare') + '</span>' +
        '<span class="m-menu__count" data-compare-count' + (n > 0 ? '' : ' hidden') + '>' + badgeText(n) + '</span></a>';
    }
    if (user) html += '<button type="button" class="m-menu__link" data-logout>' + icon('logout', 20) + '<span>' + te('Sign out') + '</span></button>';
    return html;
  }

  function menuHTML() {
    const items = Array.isArray(cfg().nav) ? cfg().nav : [];
    const current = currentNavIndex(items);
    const cats = categories();
    const s = store();
    let html = '<nav class="m-menu" aria-label="' + te('Menu') + '" data-menu-root><ul class="m-menu__list">';
    items.forEach((item, i) => {
      const cur = i === current ? ' aria-current="page"' : '';
      const cls = 'm-menu__link' + (item.highlight ? ' m-menu__link--sale' : '');
      if (item.mega && cats.length) {
        html += '<li><details class="m-menu__group"' + (i === current ? ' open' : '') + '><summary class="' + cls + '"><span>' + te(item.label) + '</span>' +
          icon('chevron-down', 18) + '</summary><ul class="m-menu__sub">' +
          '<li><a href="' + esc(link(item.href || PAGES.shop)) + '"' + cur + '>' + te('All products') + '</a></li>' +
          cats.map((c) => '<li><a href="' + esc(link(PAGES.shop, { category: c.slug })) + '">' + te(c.name) + '</a></li>').join('') +
          '</ul></details></li>';
      } else {
        html += '<li><a class="' + cls + '" href="' + esc(link(item.href || PAGES.shop)) + '"' + cur + '><span>' + te(item.label) + '</span></a></li>';
      }
    });
    html += '</ul><div class="m-menu__section" data-menu-account>' + menuAccountHTML() + '</div>';
    const prefs = currencySelectHTML() + languageSelectHTML() + themeButtonHTML(true);
    if (prefs) html += '<div class="m-menu__section m-menu__prefs">' + prefs + '</div>';
    if (s.phone || s.email) {
      html += '<div class="m-menu__section m-menu__contact">' +
        (s.phone ? '<a href="tel:' + esc(String(s.phone).replace(/[^+\d]/g, '')) + '">' + icon('phone', 16) + '<span>' + ltr(esc(s.phone)) + '</span></a>' : '') +
        (s.email ? '<a href="mailto:' + esc(s.email) + '">' + icon('mail', 16) + '<span>' + esc(s.email) + '</span></a>' : '') + '</div>';
    }
    return html + '</nav>';
  }

  function renderMenuDrawer() {
    if (!Shop.ui || !Shop.ui.createDrawer) return;
    // \u2068 ... \u2069 keep the shop name in its own reading direction inside a right-to-left page
    const shopName = store().name ? '\u2068' + store().name + '\u2069' : '';
    Shop.ui.createDrawer({ name: 'menu', title: shopName || t('Menu'), side: 'start', className: 'drawer--menu', content: menuHTML() });
  }

  /* ---- slide-in cart ------------------------------------------------------------------ */
  function focusMark(box) {
    const active = document.activeElement;
    if (!active || !box.contains(active)) return null;
    const line = closest(active, '[data-cart-line]');
    const part = ['data-qty-minus', 'data-qty-plus', 'data-cart-qty', 'data-cart-remove'].find((a) => active.hasAttribute(a));
    return { key: line ? line.getAttribute('data-cart-line') : null, part: part || null };
  }

  function focusBack(box, mark) {
    if (!mark) return;
    let target = null;
    if (mark.key && mark.part) {
      const line = qsa('[data-cart-line]', box).find((el) => el.getAttribute('data-cart-line') === mark.key);
      target = line ? qs('[' + mark.part + ']:not(:disabled)', line) || qs('[data-cart-qty]', line) : null;
    }
    if (!target) target = closest(box, '[data-drawer]');
    if (target && target.focus) { try { target.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
  }

  function renderMiniCart() {
    const box = qs('[data-mini-cart]');
    const foot = qs('[data-mini-cart-foot]');
    if (!box || !Shop.cart) return;
    const lines = Shop.cart.items() || [];
    const totals = Shop.cart.totals() || {};
    const count = Shop.cart.count();
    const footWrap = foot ? closest(foot, '.drawer__footer') || foot : null;
    const title = qs('.drawer__title', closest(box, '[data-drawer]') || box);
    if (title) title.textContent = t('Your cart') + (count > 0 ? ' (' + count + ')' : '');
    const mark = focusMark(box);

    if (!lines.length) {
      box.innerHTML = C().emptyState ? C().emptyState({
        icon: 'bag', title: t('Your cart is empty'), text: t('Have a look around - anything you add will show up here.'),
        ctaLabel: t('Start shopping'), ctaHref: link(PAGES.shop)
      }) : '<p>' + te('Your cart is empty') + '</p>';
      if (footWrap) footWrap.hidden = true;
    } else {
      box.innerHTML = (C().freeShipping ? C().freeShipping(totals) : '') + '<div class="mini-cart__lines">' +
        lines.map((line) => (C().cartLine ? C().cartLine(line, { editable: true, compact: true }) : '')).join('') + '</div>';
      if (foot) {
        foot.innerHTML =
          (Number(totals.discount) > 0 ? '<p class="mini-cart__row"><span>' + te('Discount') + '</span><span>' + ltr('&minus;' + esc(money(totals.discount))) + '</span></p>' : '') +
          '<p class="mini-cart__row mini-cart__row--total"><span>' + te('Subtotal') + '</span><strong>' + esc(money((Number(totals.subtotal) || 0) - (Number(totals.discount) || 0))) + '</strong></p>' +
          '<p class="mini-cart__note">' + te('Delivery and taxes are worked out at checkout.') + '</p>' +
          '<a class="btn btn--primary btn--block" href="' + esc(link(PAGES.checkout)) + '">' + icon('lock', 16) + '<span>' + te('Checkout') + '</span></a>' +
          '<a class="btn btn--outline btn--block" href="' + esc(link(PAGES.cart)) + '">' + te('View cart') + '</a>';
      }
      if (footWrap) footWrap.hidden = false;
    }
    if (Shop.ui && Shop.ui.init) safe(() => Shop.ui.init(box));
    focusBack(box, mark);
  }

  function renderCartDrawer() {
    if (!Shop.ui || !Shop.ui.createDrawer) return;
    if (!qs('[data-mini-cart]')) {
      Shop.ui.createDrawer({
        name: 'cart', title: t('Your cart'), side: 'end', className: 'drawer--cart',
        content: '<div class="mini-cart" data-mini-cart></div>',
        footer: '<div class="mini-cart__foot" data-mini-cart-foot></div>'
      });
    }
    renderMiniCart();
  }

  /* ---- search suggestions ---------------------------------------------------------------- */
  function suggestGroup(title, items, extra) {
    if (!items.length) return '';
    return '<div class="search-suggest__group" role="group" aria-label="' + esc(title) + '">' +
      '<div class="search-suggest__head"><span class="search-suggest__title" aria-hidden="true">' + esc(title) + '</span>' + (extra || '') + '</div>' +
      items.join('') + '</div>';
  }

  function renderSuggest(form) {
    const input = qs('[data-search-input]', form);
    const panel = qs('[data-search-panel]', form);
    if (!input || !panel || !Shop.search) return;
    const q = input.value.trim();
    let n = 0;
    const optionId = () => panel.id + '-' + (n++);
    const termItem = (term, iconName) =>
      '<a class="search-suggest__item" role="option" tabindex="-1" id="' + optionId() + '" href="' + esc(link(PAGES.shop, { q: term })) + '" data-search-term="' + esc(term) + '">' +
      '<span class="search-suggest__icon">' + icon(iconName, 16) + '</span><span class="search-suggest__name">' + bdi(esc(term)) + '</span></a>';
    let html = '';

    if (!q) {
      const recent = Shop.search.recent ? Shop.search.recent() : [];
      const popular = Shop.search.popular ? Shop.search.popular() : [];
      html += suggestGroup(t('Recent searches'), recent.map((term) => termItem(term, 'clock')),
        '<button type="button" class="search-suggest__clear" data-search-clear>' + te('Clear') + '</button>');
      html += suggestGroup(t('Popular searches'), popular.map((term) => termItem(term, 'search')));
    } else {
      const found = Shop.search.suggest(q, SUGGEST_COUNT) || {};
      const products = found.products || [];
      const cats = found.categories || [];
      const terms = (found.terms || []).filter((term) => String(term).toLowerCase() !== q.toLowerCase());
      html += suggestGroup(t('Products'), products.map((p) => {
        const image = C().productImage ? C().productImage(p, { size: 48, className: 'search-suggest__thumb', alt: '', color: p.colors && p.colors[0] ? p.colors[0].hex : undefined }) : '';
        const price = Shop.catalog && Shop.catalog.price ? Shop.catalog.price(p).price : p.price;
        const href = C().productUrl ? C().productUrl(p) : link('product.html', { id: p.slug || p.id });
        return '<a class="search-suggest__item search-suggest__item--product" role="option" tabindex="-1" id="' + optionId() + '" href="' + esc(href) + '">' +
          image + '<span class="search-suggest__name">' + bdi(esc(p.name)) + '</span><span class="search-suggest__price">' + esc(money(price)) + '</span></a>';
      }));
      html += suggestGroup(t('Categories'), cats.map((c) =>
        '<a class="search-suggest__item" role="option" tabindex="-1" id="' + optionId() + '" href="' + esc(link(PAGES.shop, { category: c.slug })) + '">' +
        '<span class="search-suggest__icon">' + icon('grid', 16) + '</span><span class="search-suggest__name">' + te(c.name) + '</span></a>'));
      html += suggestGroup(t('Suggestions'), terms.map((term) => termItem(term, 'search')));
      if (!products.length && !cats.length && !terms.length) {
        html += '<p class="search-suggest__empty">' + te('No matches for "{q}"', { q }) + '</p>';
      }
      html += '<a class="search-suggest__item search-suggest__all" role="option" tabindex="-1" id="' + optionId() + '" href="' + esc(link(PAGES.shop, { q })) + '" data-search-term="' + esc(q) + '">' +
        '<span class="search-suggest__name">' + te('See all results for "{q}"', { q }) + '</span>' + icon('arrow-right', 16) + '</a>';
    }
    panel.innerHTML = html;
    panel.hidden = !html;
    input.setAttribute('aria-expanded', html ? 'true' : 'false');
    input.removeAttribute('aria-activedescendant');
  }

  function closeSuggest(form) {
    const input = qs('[data-search-input]', form);
    const panel = qs('[data-search-panel]', form);
    if (panel) { panel.hidden = true; panel.innerHTML = ''; }
    if (input) { input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); }
  }

  const suggestSoon = debounce((form) => { if (form.isConnected) renderSuggest(form); }, 120);

  function onSearchKey(e, input) {
    const form = input.form;
    const panel = form ? qs('[data-search-panel]', form) : null;
    if (!panel) return;
    const options = qsa('[role="option"]', panel);
    const at = options.findIndex((o) => o.classList.contains('is-active'));
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (panel.hidden) { renderSuggest(form); return; }
      if (!options.length) return;
      e.preventDefault();
      let next = e.key === 'ArrowDown' ? at + 1 : at - 1;
      if (next >= options.length) next = -1;
      if (next < -1) next = options.length - 1;
      options.forEach((o, i) => { o.classList.toggle('is-active', i === next); o.setAttribute('aria-selected', i === next ? 'true' : 'false'); });
      if (next >= 0) {
        input.setAttribute('aria-activedescendant', options[next].id);
        if (options[next].scrollIntoView) options[next].scrollIntoView({ block: 'nearest' });
      } else {
        input.removeAttribute('aria-activedescendant');
      }
    } else if (e.key === 'Enter' && at >= 0) {
      e.preventDefault();
      options[at].click();
    } else if (e.key === 'Escape' && !panel.hidden && !closest(form, '.modal')) {
      e.stopPropagation();
      closeSuggest(form);
    }
  }

  function submitSearch(form) {
    const input = qs('[data-search-input]', form);
    const q = input ? input.value.trim() : '';
    if (!q) { if (input) input.focus(); return; }
    if (Shop.search && Shop.search.addRecent) safe(() => Shop.search.addRecent(q));
    window.location.href = link(PAGES.shop, { q });
  }

  function openSearch() {
    if (searchModal) return;
    if (!Shop.ui || !Shop.ui.modal) { window.location.href = link(PAGES.shop); return; }
    const modal = Shop.ui.modal({
      title: t('Search'), size: 'md', className: 'modal--search', content: searchFormHTML('overlay'),
      onClose: () => { if (searchModal === modal) searchModal = null; }
    });
    searchModal = modal;
    const form = modal && modal.body ? qs('[data-search-form]', modal.body) : null;
    if (form) {
      renderSuggest(form);
      const input = qs('[data-search-input]', form);
      if (input) { try { input.focus(); input.select(); } catch (e) { /* ignore */ } }
    }
  }

  function closeSearch() { if (searchModal) searchModal.close(); }

  /* ---- footer ------------------------------------------------------------------------------ */
  /* "We accept": the payment rows from the settings, without the ones switched off (enabled: false). */
  function acceptedPayments() {
    const rows = (Array.isArray(cfg().payments) ? cfg().payments : []).filter((p) => p && p.name && p.enabled !== false);
    let live = null;
    try { if (Shop.payments && Shop.payments.methods) live = (Shop.payments.methods() || []).map((m) => m.id); } catch (e) { live = null; }
    return live ? rows.filter((p) => !p.id || live.indexOf(p.id) >= 0) : rows;
  }

  function footerHTML() {
    const s = store();
    const f = cfg().footer || {};
    const year = new Date().getFullYear();
    let html = '<footer class="site-footer"><div class="container">';

    html += '<div class="site-footer__top"><div class="site-footer__brand">' + logoHTML() +
      (s.tagline ? '<p class="site-footer__tagline">' + te(s.tagline) + '</p>' : '') + '<ul class="site-footer__contact">' +
      (s.email ? '<li>' + icon('mail', 16) + '<a href="mailto:' + esc(s.email) + '">' + esc(s.email) + '</a></li>' : '') +
      (s.phone ? '<li>' + icon('phone', 16) + '<a href="tel:' + esc(String(s.phone).replace(/[^+\d]/g, '')) + '">' + ltr(esc(s.phone)) + '</a></li>' : '') +
      (s.address ? '<li>' + icon('map-pin', 16) + '<span>' + bdi(esc(s.address)) + '</span></li>' : '') +
      (s.hours ? '<li>' + icon('clock', 16) + '<span>' + bdi(esc(s.hours)) + '</span></li>' : '') + '</ul>';
    const social = Array.isArray(cfg().social) ? cfg().social.filter((x) => x && x.href) : [];
    if (social.length) {
      html += '<ul class="site-footer__social">' + social.map((x) => {
        const outside = /^https?:/i.test(x.href);
        return '<li><a href="' + esc(link(x.href)) + '"' + (outside ? ' target="_blank" rel="noopener noreferrer"' : '') + ' aria-label="' + esc(x.name || x.icon) + '" title="' + esc(x.name || x.icon) + '">' +
          icon(x.icon || 'external', 20) + '</a></li>';
      }).join('') + '</ul>';
    }
    html += '</div>';

    (Array.isArray(f.columns) ? f.columns : []).forEach((col) => {
      if (!col || !Array.isArray(col.links)) return;
      html += '<nav class="site-footer__col" aria-label="' + te(col.title || '') + '"><h2 class="site-footer__title">' + te(col.title || '') + '</h2><ul>' +
        col.links.map((l) => '<li><a href="' + esc(link(l.href)) + '">' + te(l.label) + '</a></li>').join('') + '</ul></nav>';
    });

    if (Shop.newsletter) {
      html += '<div class="site-footer__news"><h2 class="site-footer__title">' + te('Newsletter') + '</h2>' +
        '<p class="site-footer__text">' + te('New arrivals, ideas for your home and the odd offer. No spam.') + '</p>' +
        '<form class="newsletter-form" data-newsletter-form novalidate><label class="u-sr-only" for="footer-newsletter-email">' + te('Email address') + '</label>' +
        '<div class="input-group"><input class="input" id="footer-newsletter-email" type="email" name="email" autocomplete="email" inputmode="email"' +
        ' placeholder="' + te('Your email') + '" required><button type="submit" class="btn btn--primary">' + te('Sign up') + '</button></div></form></div>';
    }
    html += '</div>';

    const pays = acceptedPayments();
    const prefs = currencySelectHTML() + languageSelectHTML();
    if (pays.length || prefs) {
      html += '<div class="site-footer__mid">' +
        (pays.length ? '<div class="site-footer__pay"><span class="site-footer__pay-label">' + te('We accept') + '</span><ul>' +
          pays.map((p) => '<li class="pay-chip">' + te(p.name) + '</li>').join('') + '</ul></div>' : '') +
        (prefs ? '<div class="site-footer__prefs">' + prefs + '</div>' : '') + '</div>';
    }

    // footer.credit {name, email}: a "Created by NAME" line with an email link under the copyright line.
    // Leave the setting out and nothing is shown. An email that does not look like one is not printed.
    const cr = f.credit && typeof f.credit === 'object' ? f.credit : null;
    const crName = cr && cr.name ? String(cr.name).trim() : '';
    const crMail = cr && /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(String(cr.email || '').trim()) ? String(cr.email).trim() : '';
    const credit = crName || crMail
      ? ' <span class="site-footer__credit">' + (crName ? te('Created by {name}', { name: crName }) : '') +
        (crMail ? (crName ? ' &middot; ' : '') + '<a href="mailto:' + esc(crMail) + '" dir="ltr">' + esc(crMail) + '</a>' : '') + '</span>'
      : '';
    html += '<div class="site-footer__bottom"><p class="site-footer__legal">&copy; ' + year + ' <bdi>' + esc(s.name || '') + '</bdi>' +
      (f.note ? ' <span class="site-footer__note">' + te(f.note) + '</span>' : '') + credit + '</p>' +
      // footer.showAdminLink: false hides the link from visitors (an admin who is signed in still sees it)
      ((f.showAdminLink !== false || (Shop.auth && Shop.auth.isAdmin && Shop.auth.isAdmin()))
        ? '<a class="site-footer__admin" href="' + esc(link(PAGES.admin)) + '">' + te('Admin') + '</a>' : '') + '</div>';
    return html + '</div></footer>';
  }

  /* ---- extras: compare bar, cookie notice, back to top ---------------------------------------- */
  function compareBarHTML() {
    if (!feature('compare') || !Shop.compare || Shop.page === 'compare') return '';
    const items = Shop.compare.items() || [];
    if (!items.length) return '';
    return '<div class="compare-bar" role="region" aria-label="' + te('Compare products') + '" data-compare-bar><div class="container compare-bar__inner">' +
      '<ul class="compare-bar__items">' + items.map((p) =>
        '<li class="compare-bar__item">' + (C().productImage ? C().productImage(p, { size: 48, className: 'compare-bar__img', color: p.colors && p.colors[0] ? p.colors[0].hex : undefined }) : '') +
        '<button type="button" class="compare-bar__remove" data-compare-remove="' + esc(p.id) + '" aria-label="' + te('Remove {name} from compare', { name: p.name }) + '">' +
        icon('close', 12) + '</button></li>').join('') + '</ul>' +
      '<div class="compare-bar__actions"><button type="button" class="compare-bar__clear" data-compare-clear>' + te('Clear') + '</button>' +
      '<a class="btn btn--primary btn--sm" href="' + esc(link(PAGES.compare)) + '">' + te('Compare ({n})', { n: items.length }) + '</a></div></div></div>';
  }

  function renderCompareBar() {
    const slot = qs('[data-compare-slot]');
    if (!slot) return;
    const html = compareBarHTML();
    slot.innerHTML = html;
    document.body.classList.toggle('has-compare-bar', !!html);
  }

  function cookieHTML() {
    if (!feature('cookieBanner') || !Shop.store) return '';
    if (Shop.store.get('cookie-consent', null) != null) return '';
    return '<div class="cookie-banner" role="region" aria-label="' + te('Cookies') + '" data-cookie-banner>' +
      '<p class="cookie-banner__text">' + te('We use cookies to remember your cart and to see how the shop is used.') +
      ' <a href="' + esc(link(PAGES.privacy)) + '">' + te('Privacy policy') + '</a></p>' +
      '<div class="cookie-banner__actions"><button type="button" class="btn btn--outline btn--sm" data-cookie="declined">' + te('Decline') + '</button>' +
      '<button type="button" class="btn btn--primary btn--sm" data-cookie="accepted">' + te('Accept') + '</button></div></div>';
  }

  function extrasHTML() {
    return '<div data-compare-slot></div>' + cookieHTML() +
      (feature('backToTop') ? '<button type="button" class="back-to-top" data-back-to-top aria-label="' + te('Back to top') + '" title="' + te('Back to top') + '" hidden>' +
        icon('chevron-up', 20) + '</button>' : '');
  }

  /* ---- keeping things up to date ------------------------------------------------------------------ */
  function setCount(kind, n) {
    qsa('[data-' + kind + '-count]').forEach((el) => { el.textContent = badgeText(n); el.hidden = !(n > 0); });
  }

  function updateCounts() {
    const cart = Shop.cart ? Shop.cart.count() : 0;
    const wish = Shop.wishlist ? Shop.wishlist.count() : 0;
    setCount('cart', cart);
    setCount('wishlist', wish);
    setCount('compare', Shop.compare ? Shop.compare.count() : 0);
    qsa('[data-cart-label]').forEach((el) => el.setAttribute('aria-label', t('Cart') + ', ' + countText(cart)));
    qsa('[data-wishlist-label]').forEach((el) => el.setAttribute('aria-label', t('Wishlist') + ', ' + countText(wish)));
  }

  function updateAccount() {
    qsa('[data-account-slot]').forEach((el) => { el.innerHTML = accountHTML(); });
    qsa('[data-menu-account]').forEach((el) => { el.innerHTML = menuAccountHTML(); });
  }

  function updateThemeButtons() {
    if (!Shop.theme || !Shop.theme.isDark) return;
    const dark = !!Shop.theme.isDark();
    qsa('[data-theme-toggle]').forEach((button) => {
      button.setAttribute('aria-pressed', dark ? 'true' : 'false');
      const svg = qs('svg', button);
      if (!svg) return;
      const holder = document.createElement('span');
      holder.innerHTML = icon(dark ? 'sun' : 'moon', parseInt(svg.getAttribute('width'), 10) || 22);
      if (holder.firstElementChild) svg.replaceWith(holder.firstElementChild);
    });
  }

  function onScroll() {
    const y = window.pageYOffset || document.documentElement.scrollTop || 0;
    const host = document.getElementById('site-header');
    if (host) host.classList.toggle('is-scrolled', y > 8);
    const up = qs('[data-back-to-top]');
    if (up) up.hidden = y < BACK_TO_TOP_AFTER;
  }

  /* ---- the big "Shop" menu: opens on hover, click or Enter; closes on Esc or when focus leaves ---- */
  function wireMega(host) {
    megaCtl = null;
    const item = qs('[data-mega]', host);
    const trigger = item && qs('[data-mega-trigger]', item);
    const panel = item && qs('[data-mega-panel]', item);
    if (!item || !trigger || !panel) return;
    let timer = 0;
    const isOpen = () => !panel.hidden;
    const open = () => {
      clearTimeout(timer);
      if (isOpen()) return;
      if (!panel.firstChild) panel.innerHTML = megaHTML();
      panel.hidden = false;
      item.classList.add('is-open');
      trigger.setAttribute('aria-expanded', 'true');
    };
    const close = (focusTrigger) => {
      clearTimeout(timer);
      if (!isOpen()) return;
      const hadFocus = item.contains(document.activeElement);
      panel.hidden = true;
      item.classList.remove('is-open');
      trigger.setAttribute('aria-expanded', 'false');
      if (focusTrigger && hadFocus) trigger.focus();
    };
    item.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { clearTimeout(timer); timer = setTimeout(open, 90); } });
    item.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { clearTimeout(timer); timer = setTimeout(() => close(false), 200); } });
    trigger.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (!isOpen()) { e.preventDefault(); open(); }
    });
    item.addEventListener('focusout', (e) => {
      if (item.contains(e.relatedTarget) || item.matches(':hover')) return;
      clearTimeout(timer);
      timer = setTimeout(() => { if (!item.contains(document.activeElement)) close(false); }, 0);
    });
    megaCtl = { item, isOpen, open, close };
  }

  /* ---- actions (wired once, on the whole document) ----------------------------------------------------- */
  function onClick(e) {
    const target = e.target;
    if (megaCtl && megaCtl.isOpen() && !megaCtl.item.contains(target)) megaCtl.close(false);
    qsa('[data-search-form]').forEach((form) => {
      if (!form.contains(target) && !closest(form, '.modal')) closeSuggest(form);
    });
    let el;

    if ((el = closest(target, '[data-search-open]'))) { e.preventDefault(); openSearch(); return; }
    if ((el = closest(target, '[data-search-clear]'))) {
      e.preventDefault();
      if (Shop.search && Shop.search.clearRecent) Shop.search.clearRecent();
      const form = closest(el, '[data-search-form]');
      if (form) renderSuggest(form);
      return;
    }
    if ((el = closest(target, '[data-search-term]'))) {
      if (Shop.search && Shop.search.addRecent) safe(() => Shop.search.addRecent(el.getAttribute('data-search-term')));
      return;                                                   // the link itself does the rest
    }
    if ((el = closest(target, '[data-set-currency]'))) {
      if (Shop.money && Shop.money.set(el.getAttribute('data-set-currency'))) window.location.reload();
      return;
    }
    if ((el = closest(target, '[data-set-lang]'))) {
      if (Shop.i18n && Shop.i18n.setLang(el.getAttribute('data-set-lang'))) window.location.reload();
      return;
    }
    if ((el = closest(target, '[data-theme-toggle]'))) {
      if (Shop.theme && Shop.theme.toggle) { Shop.theme.toggle(); updateThemeButtons(); }
      return;
    }
    if ((el = closest(target, '[data-announce-close]'))) {
      clearInterval(announceTimer);
      sessionSet('announce-dismissed', '1');
      const bar = closest(el, '[data-announce]');
      if (bar) bar.remove();
      return;
    }
    if ((el = closest(target, '[data-cookie]'))) {
      const choice = el.getAttribute('data-cookie') === 'accepted' ? 'accepted' : 'declined';
      if (Shop.store) Shop.store.set('cookie-consent', choice);
      if (Shop.emit) Shop.emit('cookie:consent', { choice });
      const banner = closest(el, '[data-cookie-banner]');
      if (banner) banner.remove();
      return;
    }
    if ((el = closest(target, '[data-back-to-top]'))) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      const skip = qs('.skip-link') || qs('.site-logo');
      if (skip) { try { skip.focus({ preventScroll: true }); } catch (err) { /* ignore */ } }
      return;
    }
    if ((el = closest(target, '[data-compare-clear]'))) { if (Shop.compare) Shop.compare.clear(); return; }
    if ((el = closest(target, '[data-compare-remove]'))) { if (Shop.compare) Shop.compare.remove(el.getAttribute('data-compare-remove')); return; }
    if ((el = closest(target, '[data-logout]'))) {
      if (!Shop.auth || !Shop.auth.logout) return;
      Promise.resolve(Shop.auth.logout()).then(() => { window.location.href = link(PAGES.home); }, () => { window.location.reload(); });
    }
  }

  function onChange(e) {
    const target = e.target;
    if (closest(target, '[data-currency-select]')) {
      if (Shop.money && Shop.money.set(target.value)) window.location.reload();
    } else if (closest(target, '[data-lang-select]')) {
      if (Shop.i18n && Shop.i18n.setLang(target.value)) window.location.reload();
    }
  }

  function onSubmit(e) {
    const search = closest(e.target, '[data-search-form]');
    if (search) { e.preventDefault(); submitSearch(search); return; }
    const news = closest(e.target, '[data-newsletter-form]');
    if (!news) return;
    e.preventDefault();
    if (!Shop.newsletter) return;
    const input = qs('[name="email"]', news) || qs('input', news);
    const button = qs('[type="submit"]', news);
    if (!input) return;
    if (Shop.ui && Shop.ui.loading && button) Shop.ui.loading(button, true);
    Promise.resolve(Shop.newsletter.subscribe(input.value)).then((result) => {
      const r = result || {};
      toast(r.message, { type: r.ok ? 'success' : 'error' });
      input.classList.toggle('is-invalid', !r.ok);
      if (r.ok) input.value = ''; else input.focus();
    }).catch(() => {
      toast(t('We could not sign you up. Please try again.'), { type: 'error' });
    }).then(() => {
      if (Shop.ui && Shop.ui.loading && button) Shop.ui.loading(button, false);
    });
  }

  function onInput(e) {
    const input = closest(e.target, '[data-search-input]');
    if (input && input.form) suggestSoon(input.form);
  }

  function onFocusIn(e) {
    const input = closest(e.target, '[data-search-input]');
    if (!input || !input.form) return;
    const panel = qs('[data-search-panel]', input.form);
    if (panel && panel.hidden) renderSuggest(input.form);
  }

  function onFocusOut(e) {
    const form = closest(e.target, '[data-search-form]');
    if (!form || closest(form, '.modal')) return;
    if (e.relatedTarget && form.contains(e.relatedTarget)) return;
    setTimeout(() => { if (!form.contains(document.activeElement)) closeSuggest(form); }, 150);
  }

  function onKeydown(e) {
    const input = closest(e.target, '[data-search-input]');
    if (input) onSearchKey(e, input);
    if (e.key === 'Escape' && megaCtl && megaCtl.isOpen()) megaCtl.close(true);
  }

  /* A press on a suggestion must not take the focus away from the search box. */
  function onMouseDown(e) {
    if (closest(e.target, '[data-search-panel]')) e.preventDefault();
  }

  function wire() {
    if (wired) return;
    wired = true;
    document.addEventListener('click', onClick);
    document.addEventListener('change', onChange);
    document.addEventListener('submit', onSubmit);
    document.addEventListener('input', onInput);
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    document.addEventListener('keydown', onKeydown);
    document.addEventListener('mousedown', onMouseDown);
    const throttle = util().throttle;
    window.addEventListener('scroll', throttle ? throttle(onScroll, 100) : onScroll, { passive: true });
    if (typeof Shop.on === 'function') {
      Shop.on('cart:change', () => safe(() => { updateCounts(); renderMiniCart(); }));
      Shop.on('wishlist:change', () => safe(updateCounts));
      Shop.on('compare:change', () => safe(() => { updateCounts(); renderCompareBar(); }));
      Shop.on('auth:change', () => safe(() => { updateAccount(); updateCounts(); }));
      Shop.on('theme:change', () => safe(updateThemeButtons));
      Shop.on('catalog:change', () => safe(refresh));
    }
  }

  /* ---- public -------------------------------------------------------------------------------------------- */
  function isOff() {
    const mode = document.body ? document.body.getAttribute('data-layout') : 'none';
    return mode === 'none' || mode === 'admin';
  }

  function slot(id, atStart) {
    let el = document.getElementById(id);
    if (!el) {
      el = document.createElement('div');
      el.id = id;
      if (atStart) {
        const skip = qs('.skip-link');
        if (skip && skip.parentNode === document.body) skip.insertAdjacentElement('afterend', el);
        else document.body.insertBefore(el, document.body.firstChild);
      } else {
        document.body.appendChild(el);
      }
    }
    return el;
  }

  /* A page opened with #something in its address: the browser jumped there before the header
     existed, so the spot is now a little off. Go there again, once, without the smooth scroll,
     when the page scripts have finished building the page. */
  let hashDone = false;
  function jumpToHash() {
    let id = String(window.location.hash || '').slice(1);
    if (!id) return;
    try { id = decodeURIComponent(id); } catch (e) { /* keep it as written */ }
    const target = document.getElementById(id);
    if (!target || !target.getClientRects().length) return;        // not on this page, or hidden (a closed tab)
    try { target.scrollIntoView({ block: 'start', behavior: 'instant' }); } catch (e) { target.scrollIntoView(); }
  }

  function fixHashJump() {
    if (hashDone) return;
    hashDone = true;
    if (!window.location.hash || window.location.hash.length < 2) return;
    if (Shop.isReady || typeof Shop.on !== 'function') { safe(jumpToHash); return; }
    const off = Shop.on('ready', () => { if (typeof off === 'function') off(); safe(jumpToHash); });
  }

  function render() {
    if (!document.body) return;
    if (isOff()) {
      // No header or footer here, but the page's own buttons, forms and counters still work.
      wire();
      safe(updateCounts);
      safe(updateThemeButtons);
      return;
    }
    const header = slot('site-header', true);
    const footer = slot('site-footer', false);

    safe(() => {
      qsa('[data-layout-top]').forEach((el) => el.remove());
      const html = topBarHTML();
      if (!html) return;
      const top = document.createElement('div');
      top.className = 'site-top';
      top.setAttribute('data-layout-top', '');
      top.innerHTML = html;
      header.insertAdjacentElement('beforebegin', top);
      startAnnouncements(qs('[data-announce]', top));
    });
    safe(() => {
      header.classList.add('site-header-wrap');
      header.innerHTML = headerHTML();
      wireMega(header);
      if (Shop.ui && Shop.ui.init) Shop.ui.init(header);
    });
    safe(() => { footer.innerHTML = footerHTML(); });
    safe(renderMenuDrawer);
    safe(renderCartDrawer);
    safe(() => {
      qsa('[data-layout-extras]').forEach((el) => el.remove());
      const extras = document.createElement('div');
      extras.className = 'site-extras';
      extras.setAttribute('data-layout-extras', '');
      extras.innerHTML = extrasHTML();
      document.body.appendChild(extras);
      renderCompareBar();
    });
    wire();
    safe(onScroll);
    fixHashJump();
  }

  function refresh() {
    if (!document.body) return;
    safe(updateCounts);
    safe(updateThemeButtons);
    if (isOff()) return;
    safe(updateAccount);
    safe(renderMiniCart);
    safe(renderCompareBar);
  }

  function openCart() {
    if (!Shop.ui || !Shop.ui.drawer) return;
    if (!qs('[data-mini-cart]')) safe(renderCartDrawer); else safe(renderMiniCart);
    Shop.ui.drawer('cart').open();
  }

  function closeCart() {
    if (Shop.ui && Shop.ui.drawer) Shop.ui.drawer('cart').close();
  }

  Shop.layout = { render, refresh, openCart, closeCart, openSearch, closeSearch, pages: PAGES };
})();

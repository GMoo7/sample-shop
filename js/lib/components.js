/* ==========================================================================
   COMPONENTS  -  Shop.components
   The ready-made shop pieces every page uses: product cards, prices, star
   ratings, colour dots, breadcrumbs, page numbers, cart lines, the order
   summary box and the "quick view" pop-up. Each function returns HTML text
   that a page puts on the screen. The look is in css/commerce.css.

   Public API (all return an HTML string unless noted)
     productCard(product, {compact, showActions = true})
     productGrid(products, {columns = 4, empty, compact, showActions})
     productImage(product, {view = 0, color, size = 400, lazy = true, className, alt})
     price(product, options?, {inline}?)   options like {Size: 'Large'}. inline: true writes
                                       <span> tags only, so it may sit inside a link or a line of text
     badges(product, {max}?)           rating(avg, count?)
     swatches(product, selectedName?)  round colour buttons (radio-like)
     breadcrumbs([{label, href?}])     pagination({page, pages, hrefFor(page)})
     emptyState({icon, title, text, ctaLabel, ctaHref})
     skeletonGrid(n, {columns}?)       grey placeholder cards while loading
     categoryCard(category)            postCard(post)
     orderStatus(status)               coloured status badge
     cartLine(line, {editable = true, compact, saveForLater, saved, money})
                                       money: your own (amount) => text, used instead of Shop.money.format
                                       (to show a placed order in the currency it was paid in).
                                       saved: true for a "saved for later" line.
     summary(totals, {showCoupon, title, ctaLabel, ctaHref, freeShipping = true, giftCardRemove = false})
                                       freeShipping: false hides the free-delivery bar.
                                       giftCardRemove: true adds a "Remove" button to the gift card row.
     freeShipping(totals)              "add X more for free delivery" bar (extra)
     optionsText(options, separator?)  {Color: 'Oat', Size: 'Large'} -> "Colour: Oat · Size: Large" as plain
                                       text (escape it yourself). The names go through Shop.i18n.t.
     optionLabel(name)                 one option name, translated ("Color" is shown as "Colour")
     ltr(html)                         wraps escaped text that must always read left to right, also inside a
                                       right-to-left language (Urdu, Arabic): '-24%', '+$240.00', a phone number
     bdi(html)                         wraps escaped text that keeps its own direction: a product name, an
                                       option value ('3-seater'), an address. Both change nothing in English.
     ltrText(text)                     the same as ltr() for plain text that is escaped later: a price put into
                                       a sentence, t('Balance: {amount}', {amount: ltrText(price)}). It adds two
                                       invisible marks in a right-to-left language and nothing in English.
     sectionHead({title, text, linkLabel, linkHref, eyebrow})
     stockNote(product)
     quickView(idOrSlug)               opens the pop-up; returns {el, body, close} or null
     productUrl(product)               address of a product page (extra)
     sync(root?)                       re-checks heart / compare buttons (extra)
     pages                             file names of the pages the links point to (extra)

   Buttons that work on any page with no extra code (put the attribute on a button):
     data-add-to-cart="ID"     optional data-qty="2" and data-options='{"Size":"Large"}'
     data-wishlist-toggle="ID" data-compare-toggle="ID"  data-quick-view="ID"
     data-cart-qty="KEY" (on the quantity box)  data-cart-remove="KEY"  data-cart-save="KEY"
     <form data-coupon-form> with <input name="code">     data-coupon-remove
     data-giftcard-remove      takes the gift card off the cart
   Heart and compare buttons get aria-pressed and the class "is-active" by themselves.
   A group of colour buttons fires a "swatch:change" event with {name, hex}.

   RESERVED NAMES. This file listens on the whole page for the attributes below.
   Do not use them for anything else in your own pages, or a click will do two things:
     data-add-to-cart (with data-qty, data-options)   data-wishlist-toggle   data-compare-toggle
     data-quick-view   data-cart-qty   data-cart-remove   data-cart-save
     data-coupon-form   data-coupon-remove   data-giftcard-remove
     data-swatches (with data-color, data-hex on each button)
     data-toggle-label, data-label-on, data-label-off (the words of a heart / compare button)
   Written by this file into its own HTML (fine to read, do not reuse):
     data-product-id   data-cart-line   data-summary   data-page-link
     data-quick-view-root and everything starting with data-qv-
   The other libraries have their own lists: see the top of ui.js and layout.js.

   Safe to change: the words (they are also the translation keys in data/i18n.js),
   the file names in PAGES, and MAX_CARD_BADGES / MAX_CARD_DOTS.
   Prices, products and colours come from config/ and data/ - change them there.
   ========================================================================== */
(function () {
  'use strict';
  const Shop = (window.Shop = window.Shop || {});

  /* File names of the pages the components link to. Change one here if you rename a page. */
  const PAGES = {
    home: 'index.html',
    shop: 'shop.html',
    product: 'product.html',
    cart: 'cart.html',
    checkout: 'checkout.html',
    wishlist: 'wishlist.html',
    compare: 'compare.html',
    post: 'blog-post.html'
  };
  const MAX_CARD_BADGES = 2;      // badges shown on one product card
  const MAX_CARD_DOTS = 5;        // colour dots shown on one product card
  const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
  const BADGE_CLASS = { sale: 'sale', new: 'new', bestseller: 'hot', eco: 'eco', low: 'low', out: 'out' };
  const STATUS_TONE = {
    pending: 'warning', paid: 'info', processing: 'info', shipped: 'info',
    delivered: 'success', cancelled: 'danger', refunded: 'neutral'
  };
  const TONES = ['success', 'warning', 'danger', 'info', 'neutral'];

  /* ---- small helpers (each one still works if another library is missing) -- */
  const util = () => Shop.util || {};
  const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (s) => (util().esc ? util().esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ENTITIES[c]));
  const fill = (text, vars) => String(text).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] != null ? vars[k] : m));
  const t = (text, vars) => (Shop.i18n && Shop.i18n.t ? Shop.i18n.t(text, vars) : fill(text, vars));
  const cfg = () => Shop.config || window.SHOP_CONFIG || {};
  const feature = (name) => !(cfg().features && cfg().features[name] === false);
  const icon = (name, size) => (typeof Shop.icon === 'function' ? Shop.icon(name, size) : '');
  const money = (n) => esc(Shop.money && Shop.money.format ? Shop.money.format(n) : (Number(n) || 0).toFixed(2));
  const url = (path, params) => (util().url ? util().url(path, params) : (Shop.root || '') + path);
  const uid = (prefix) => (util().uid ? util().uid(prefix) : (prefix || 'id') + Math.random().toString(36).slice(2, 9));
  const num = (v, fallback) => { const n = Number(v); return Number.isFinite(n) ? n : fallback; };
  const toast = (message, opts) => { if (message && Shop.ui && Shop.ui.toast) Shop.ui.toast(message, opts || {}); };
  const closest = (target, selector) => (target && target.closest ? target.closest(selector) : null);

  /* Right-to-left languages (Urdu, Arabic). Latin words and numbers inside a right-to-left line get their
     signs and full stops put on the wrong side ("24%-", "seater-3") unless they are kept apart:
       ltr(html)  always left to right: numbers with a sign, phone numbers
       bdi(html)  the direction of its own first letter: names, option values, addresses
     The same for plain text (a drop-down list, a text that is escaped later): ltrText, autoText.
     They only add invisible marks in a right-to-left language. */
  const ltr = (html) => '<bdi dir="ltr">' + html + '</bdi>';
  const bdi = (html) => '<bdi>' + html + '</bdi>';
  const isRtl = () => !!(Shop.i18n && Shop.i18n.isRtl && Shop.i18n.isRtl());
  const ltrText = (text) => (isRtl() ? '\u2066' + text + '\u2069' : String(text));
  const autoText = (text) => (isRtl() ? '\u2068' + text + '\u2069' : String(text));

  const getProduct = (x) => {
    if (x && typeof x === 'object') return x;
    return Shop.catalog && Shop.catalog.get ? Shop.catalog.get(x) || null : null;
  };
  const inStock = (p) => (Shop.catalog && Shop.catalog.inStock ? Shop.catalog.inStock(p) : num(p.stock, 1) > 0);
  const colorsOf = (p) => (Array.isArray(p && p.colors) ? p.colors.filter((c) => c && c.name) : []);
  const optionsOf = (p) => (Array.isArray(p && p.options) ? p.options.filter((o) => o && o.name && Array.isArray(o.values) && o.values.length) : []);
  const safeColor = (value) => (/^[#a-z0-9(),.%\s-]+$/i.test(String(value || '')) ? String(value) : 'transparent');
  const productUrl = (p) => url(PAGES.product, { id: p.slug || p.id });

  function priceInfo(product, options) {
    if (Shop.catalog && Shop.catalog.price) return Shop.catalog.price(product, options) || {};
    let now = num(product.price, 0);
    const extras = product.optionPrices || {};
    Object.keys(options || {}).forEach((name) => { now += num(extras[name + ':' + options[name]], 0); });
    const was = num(product.compareAt, 0) > num(product.price, 0) ? num(product.compareAt, 0) + (now - num(product.price, 0)) : null;
    return { price: now, compareAt: was, onSale: !!was, percentOff: was ? Math.round((1 - now / was) * 100) : 0 };
  }

  /* A colour may be given as a name ('Oat') or as a hex code; drawings need the hex. */
  function colorHex(product, color) {
    if (!color) return undefined;
    const match = colorsOf(product).find((c) => String(c.name).toLowerCase() === String(color).toLowerCase());
    return match ? match.hex : color;
  }

  function imageList(product, color) {
    try {
      if (Shop.art && Shop.art.images) {
        const list = Shop.art.images(product, colorHex(product, color));
        if (Array.isArray(list) && list.length) return list;
      }
    } catch (e) { /* fall through to the plain list */ }
    const real = (Array.isArray(product.images) ? product.images : []).filter(Boolean).map((src) => (/^([a-z]+:|\/)/i.test(src) ? src : (Shop.root || '') + src));
    return real.length ? real : [BLANK];
  }

  /* ---- product picture ----------------------------------------------------- */
  function productImage(product, opts) {
    const p = getProduct(product);
    if (!p) return '';
    const o = Object.assign({ view: 0, size: 400, lazy: true }, opts || {});
    const list = imageList(p, o.color);
    const src = list[o.view] || list[0];
    const size = Math.max(1, Math.round(num(o.size, 400)));
    const alt = o.alt != null ? o.alt : p.name;
    return '<img class="product-img' + (o.className ? ' ' + esc(o.className) : '') + '" src="' + esc(src) + '" alt="' + esc(alt) + '"' +
      ' width="' + size + '" height="' + size + '"' + (o.lazy ? ' loading="lazy"' : '') + ' decoding="async">';
  }

  /* ---- price, badges, rating, stock ---------------------------------------- */
  function price(product, options, opts) {
    const p = getProduct(product);
    if (!p) return '';
    const info = priceInfo(p, options);
    const extras = p.optionPrices || {};
    const from = !options && Object.keys(extras).some((k) => num(extras[k], 0) > 0);
    const tag = opts && opts.inline ? 'span' : 'div';       // a <div> is not allowed inside a link or a <span>
    let html = '<' + tag + ' class="price' + (tag === 'span' ? ' price--inline' : '') + (info.onSale ? ' price--sale' : '') + '">';
    if (from) html += '<span class="price__from">' + esc(t('From')) + '</span> ';
    html += '<span class="price__now">' + money(info.price) + '</span>';
    if (info.onSale && info.compareAt != null) {
      const was = tag === 'span' ? 'span' : 'del';          // the "Was" text below says it for screen readers
      html += ' <' + was + ' class="price__was"><span class="u-sr-only">' + esc(t('Was')) + ' </span>' + money(info.compareAt) + '</' + was + '>';
      if (info.percentOff > 0) html += ' <span class="price__off" dir="ltr">-' + esc(info.percentOff) + '%</span>';
    }
    return html + '</' + tag + '>';
  }

  function badges(product, opts) {
    const p = getProduct(product);
    if (!p || !Shop.catalog || !Shop.catalog.badges) return '';
    let list = Shop.catalog.badges(p) || [];
    if (!feature('stockBadges')) list = list.filter((b) => b.type !== 'low');
    const max = opts && opts.max;
    if (max) list = list.slice(0, max);
    if (!list.length) return '';
    return '<div class="badges">' + list.map((b) =>
      '<span class="badge badge--' + (BADGE_CLASS[b.type] || 'neutral') + '">' + esc(b.label) + '</span>').join('') + '</div>';
  }

  function starsHtml(value) {
    if (Shop.ui && Shop.ui.stars) return Shop.ui.stars(value);
    let html = '';
    for (let i = 1; i <= 5; i++) html += icon(value >= i - 0.25 ? 'star' : (value >= i - 0.75 ? 'star-half' : 'star-empty'), 16);
    return html;
  }

  function rating(avg, count) {
    const value = Math.max(0, Math.min(5, num(avg, 0)));
    const shown = Math.round(value * 10) / 10;
    const hasCount = count != null && count !== '';
    const n = Math.max(0, Math.round(num(count, 0)));
    const label = hasCount
      ? t('Rated {rating} out of 5 from {count} reviews', { rating: shown, count: n })
      : t('Rated {rating} out of 5', { rating: shown });
    return '<div class="rating"><span class="rating__stars" aria-hidden="true">' + starsHtml(value) + '</span>' +
      (hasCount ? '<span class="rating__count" aria-hidden="true">(' + esc(n) + ')</span>' : '') +
      '<span class="u-sr-only">' + esc(label) + '</span></div>';
  }

  function stockNote(product) {
    const p = getProduct(product);
    if (!p) return '';
    if (!inStock(p)) return '<p class="stock-note stock-note--out">' + icon('alert', 16) + '<span>' + esc(t('Sold out')) + '</span></p>';
    if (Shop.catalog && Shop.catalog.isLowStock && Shop.catalog.isLowStock(p)) {
      return '<p class="stock-note stock-note--low">' + icon('clock', 16) + '<span>' + esc(t('Only {n} left', { n: p.stock })) + '</span></p>';
    }
    return '<p class="stock-note stock-note--in">' + icon('check-circle', 16) + '<span>' + esc(t('In stock')) + '</span></p>';
  }

  /* ---- colour buttons ------------------------------------------------------- */
  function swatches(product, selectedName) {
    const p = getProduct(product);
    const colors = colorsOf(p);
    if (!colors.length) return '';
    const wanted = String(selectedName == null ? '' : selectedName).toLowerCase();
    let picked = colors.findIndex((c) => String(c.name).toLowerCase() === wanted);
    if (picked < 0) picked = 0;
    return '<div class="swatches" role="radiogroup" aria-label="' + esc(t('Colour')) + '" data-swatches>' + colors.map((c, i) => {
      const on = i === picked;
      return '<button type="button" class="swatch' + (on ? ' swatch--selected' : '') + '" role="radio" aria-checked="' + on + '"' +
        ' tabindex="' + (on ? '0' : '-1') + '" aria-label="' + esc(c.name) + '" title="' + esc(c.name) + '"' +
        ' data-color="' + esc(c.name) + '" data-hex="' + esc(c.hex || '') + '" style="--swatch: ' + esc(safeColor(c.hex)) + '"></button>';
    }).join('') + '</div>';
  }

  function selectSwatch(button, focus) {
    const group = closest(button, '[data-swatches]');
    if (!group) return;
    Array.prototype.forEach.call(group.querySelectorAll('.swatch'), (b) => {
      const on = b === button;
      b.classList.toggle('swatch--selected', on);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
      b.setAttribute('tabindex', on ? '0' : '-1');
    });
    if (focus) button.focus();
    group.dispatchEvent(new CustomEvent('swatch:change', {
      bubbles: true,
      detail: { name: button.getAttribute('data-color'), hex: button.getAttribute('data-hex') }
    }));
  }

  /* ---- heart and compare buttons -------------------------------------------- */
  function setToggle(button, on, icons) {
    const was = button.classList.contains('is-active');
    button.classList.toggle('is-active', on);
    button.setAttribute('aria-pressed', on ? 'true' : 'false');
    const label = button.querySelector('[data-toggle-label]');
    const text = button.getAttribute(on ? 'data-label-on' : 'data-label-off');
    if (label && text) label.textContent = text;
    if (!icons || was === on) return;
    const svg = button.querySelector('svg');
    if (!svg) return;
    const holder = document.createElement('span');
    holder.innerHTML = icon(on ? icons[1] : icons[0], parseInt(svg.getAttribute('width'), 10) || 20);
    if (holder.firstElementChild) svg.replaceWith(holder.firstElementChild);
  }

  function sync(root) {
    const scope = root && root.querySelectorAll ? root : document;
    if (Shop.wishlist) {
      Array.prototype.forEach.call(scope.querySelectorAll('[data-wishlist-toggle]'), (b) => {
        setToggle(b, Shop.wishlist.has(b.getAttribute('data-wishlist-toggle')), ['heart', 'heart-filled']);
      });
    }
    if (Shop.compare) {
      Array.prototype.forEach.call(scope.querySelectorAll('[data-compare-toggle]'), (b) => {
        setToggle(b, Shop.compare.has(b.getAttribute('data-compare-toggle')));
      });
    }
  }

  /* ---- product card and grid ------------------------------------------------ */
  function productCard(product, opts) {
    const p = getProduct(product);
    if (!p) return '';
    const o = Object.assign({ compact: false, showActions: true }, opts || {});
    const href = esc(productUrl(p));
    const name = bdi(esc(p.name));
    const soldOut = !inStock(p);
    const colors = colorsOf(p);
    const needsChoice = optionsOf(p).length > 0 || colors.length > 1;
    const wished = !!(Shop.wishlist && Shop.wishlist.has(p.id));
    const compared = !!(Shop.compare && Shop.compare.has(p.id));
    const firstColor = colors.length ? colors[0].hex : undefined;

    let media = '<a class="product-card__image" href="' + href + '" tabindex="-1" aria-hidden="true">' +
      productImage(p, { view: 0, color: firstColor, className: 'product-card__img' }) +
      productImage(p, { view: 1, color: firstColor, className: 'product-card__img product-card__img--hover', alt: '' }) + '</a>';
    const badgeHtml = badges(p, { max: MAX_CARD_BADGES });
    if (badgeHtml) media += '<div class="product-card__badges">' + badgeHtml + '</div>';

    if (o.showActions && feature('wishlist') && Shop.wishlist) {
      media += '<button type="button" class="product-card__wish' + (wished ? ' is-active' : '') + '" data-wishlist-toggle="' + esc(p.id) + '"' +
        ' aria-pressed="' + wished + '" aria-label="' + esc(t('Save {name} to wishlist', { name: p.name })) + '" title="' + esc(t('Wishlist')) + '">' +
        icon(wished ? 'heart-filled' : 'heart', 20) + '</button>';
    }
    if (o.showActions) {
      let actions = '';
      if (feature('quickView')) {
        actions += '<button type="button" class="product-card__action product-card__action--view" data-quick-view="' + esc(p.id) + '"' +
          ' aria-label="' + esc(t('Quick view: {name}', { name: p.name })) + '" title="' + esc(t('Quick view')) + '">' +
          icon('eye', 18) + '<span class="product-card__action-text">' + esc(t('Quick view')) + '</span></button>';
      }
      if (feature('compare') && Shop.compare) {
        actions += '<button type="button" class="product-card__action' + (compared ? ' is-active' : '') + '" data-compare-toggle="' + esc(p.id) + '"' +
          ' aria-pressed="' + compared + '" aria-label="' + esc(t('Compare {name}', { name: p.name })) + '" title="' + esc(t('Compare')) + '">' +
          icon('compare', 18) + '</button>';
      }
      if (actions) media += '<div class="product-card__actions">' + actions + '</div>';
    }

    let body = '';
    if (p.brand) body += '<p class="product-card__brand">' + bdi(esc(p.brand)) + '</p>';
    body += '<h3 class="product-card__name"><a href="' + href + '">' + name + '</a></h3>';
    if (feature('reviews') && num(p.reviewCount, 0) > 0) body += rating(p.rating, p.reviewCount);
    body += price(p);

    if (!o.compact && colors.length > 1) {
      const names = colors.map((c) => c.name).join(', ');
      body += '<div class="product-card__colors" role="img" aria-label="' + esc(t('{n} colours: {names}', { n: colors.length, names })) + '">' +
        colors.slice(0, MAX_CARD_DOTS).map((c) => '<span class="product-card__dot" style="--swatch: ' + esc(safeColor(c.hex)) + '" title="' + esc(c.name) + '"></span>').join('') +
        (colors.length > MAX_CARD_DOTS ? '<span class="product-card__more">+' + (colors.length - MAX_CARD_DOTS) + '</span>' : '') + '</div>';
    }

    if (!o.compact) {
      body += '<div class="product-card__foot">';
      if (soldOut) {
        body += '<button type="button" class="btn btn--outline btn--block product-card__cta" disabled>' + esc(t('Sold out')) + '</button>';
      } else if (needsChoice) {
        body += '<a class="btn btn--outline btn--block product-card__cta" href="' + href + '" aria-label="' +
          esc(t('Choose options for {name}', { name: p.name })) + '">' + esc(t('Choose options')) + '</a>';
      } else {
        body += '<button type="button" class="btn btn--outline btn--block product-card__cta" data-add-to-cart="' + esc(p.id) + '" aria-label="' +
          esc(t('Add {name} to cart', { name: p.name })) + '">' + icon('bag', 18) + '<span>' + esc(t('Add to cart')) + '</span></button>';
      }
      body += '</div>';
    }

    return '<article class="product-card' + (o.compact ? ' product-card--compact' : '') + (soldOut ? ' is-sold-out' : '') + '"' +
      ' data-product-id="' + esc(p.id) + '"><div class="product-card__media">' + media + '</div>' +
      '<div class="product-card__body">' + body + '</div></article>';
  }

  const gridClass = (columns) => 'product-grid product-grid--' + Math.max(2, Math.min(5, Math.round(num(columns, 4))));

  function productGrid(products, opts) {
    const o = Object.assign({ columns: 4 }, opts || {});
    const list = (Array.isArray(products) ? products : []).map(getProduct).filter(Boolean);
    if (!list.length) {
      if (typeof o.empty === 'string') return o.empty;
      return emptyState(Object.assign({
        icon: 'search',
        title: t('No products found'),
        text: t('Try a different search or remove a filter.')
      }, o.empty && typeof o.empty === 'object' ? o.empty : {}));
    }
    return '<div class="' + gridClass(o.columns) + '">' +
      list.map((p) => productCard(p, { compact: o.compact, showActions: o.showActions !== false })).join('') + '</div>';
  }

  function skeletonGrid(n, opts) {
    const count = Math.max(1, Math.round(num(n, 8)));
    const card = '<div class="product-card product-card--skeleton"><div class="skeleton skeleton--media"></div>' +
      '<div class="skeleton skeleton--text product-card__sk-short"></div><div class="skeleton skeleton--text"></div>' +
      '<div class="skeleton skeleton--text product-card__sk-short"></div></div>';
    return '<div class="' + gridClass(opts && opts.columns) + '" aria-hidden="true">' + new Array(count + 1).join(card) + '</div>';
  }

  /* ---- page furniture -------------------------------------------------------- */
  function breadcrumbs(items) {
    const list = (Array.isArray(items) ? items : []).filter((x) => x && x.label);
    if (!list.length) return '';
    let html = '<nav class="breadcrumbs" aria-label="' + esc(t('Breadcrumb')) + '"><ol class="breadcrumbs__list">';
    list.forEach((item, i) => {
      const last = i === list.length - 1;
      html += '<li class="breadcrumbs__item"' + (last ? ' aria-current="page"' : '') + '>' +
        (item.href && !last ? '<a href="' + esc(item.href) + '">' + esc(item.label) + '</a>' : '<span>' + esc(item.label) + '</span>') + '</li>';
    });
    html += '</ol></nav>';
    try {
      if (Shop.seo && Shop.seo.breadcrumbJsonLd) {
        const data = Shop.seo.breadcrumbJsonLd(list);
        const json = typeof data === 'string' ? data : JSON.stringify(data);
        if (json) html += '<script type="application/ld+json">' + json.replace(/</g, '\\u003c') + '</' + 'script>';
      }
    } catch (e) { /* the visible trail is enough */ }
    return html;
  }

  function pageNumbers(page, pages) {
    if (pages <= 7) return Array.from({ length: pages }, (x, i) => i + 1);
    const wanted = [1, pages, page - 1, page, page + 1];
    if (page <= 3) wanted.push(2, 3, 4);
    if (page >= pages - 2) wanted.push(pages - 1, pages - 2, pages - 3);
    const nums = Array.from(new Set(wanted)).filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
    const out = [];
    nums.forEach((n, i) => {
      if (i && n - nums[i - 1] === 2) out.push(n - 1);
      else if (i && n - nums[i - 1] > 2) out.push(0);          // 0 = a gap
      out.push(n);
    });
    return out;
  }

  function pagination(opts) {
    const o = opts || {};
    const pages = Math.max(1, Math.round(num(o.pages, 1)));
    if (pages <= 1) return '';
    const page = Math.max(1, Math.min(pages, Math.round(num(o.page, 1))));
    const hrefFor = typeof o.hrefFor === 'function'
      ? o.hrefFor
      : (n) => '?' + new URLSearchParams(Object.assign({}, util().params ? util().params() : {}, { page: n })).toString();
    const arrow = (n, kind, label, iconName) => {
      const inner = icon(iconName, 18) + '<span class="u-sr-only">' + esc(label) + '</span>';
      const cls = 'pagination__link pagination__link--' + kind;
      if (n < 1 || n > pages) return '<li><span class="' + cls + ' is-disabled" aria-disabled="true">' + inner + '</span></li>';
      return '<li><a class="' + cls + '" href="' + esc(hrefFor(n)) + '" data-page-link="' + n + '" rel="' + kind + '">' + inner + '</a></li>';
    };
    let html = '<nav class="pagination" aria-label="' + esc(t('Pages')) + '"><ul class="pagination__list">';
    html += arrow(page - 1, 'prev', t('Previous page'), 'chevron-left');
    pageNumbers(page, pages).forEach((n) => {
      if (!n) { html += '<li><span class="pagination__gap" aria-hidden="true">&hellip;</span></li>'; return; }
      html += '<li><a class="pagination__link' + (n === page ? ' is-current' : '') + '" href="' + esc(hrefFor(n)) + '" data-page-link="' + n + '"' +
        (n === page ? ' aria-current="page"' : '') + ' aria-label="' + esc(t('Page {n}', { n })) + '">' + n + '</a></li>';
    });
    html += arrow(page + 1, 'next', t('Next page'), 'chevron-right');
    return html + '</ul></nav>';
  }

  function emptyState(opts) {
    const o = opts || {};
    return '<div class="empty-state">' +
      (o.icon ? '<div class="empty-state__icon">' + icon(o.icon, 32) + '</div>' : '') +
      (o.title ? '<h2 class="empty-state__title">' + esc(o.title) + '</h2>' : '') +
      (o.text ? '<p class="empty-state__text">' + esc(o.text) + '</p>' : '') +
      (o.ctaLabel && o.ctaHref ? '<a class="btn btn--primary" href="' + esc(o.ctaHref) + '">' + esc(o.ctaLabel) + '</a>' : '') + '</div>';
  }

  function sectionHead(opts) {
    const o = opts || {};
    return '<div class="section__head"><div class="section__intro">' +
      (o.eyebrow ? '<span class="eyebrow">' + esc(o.eyebrow) + '</span>' : '') +
      '<h2 class="section__title">' + esc(o.title || '') + '</h2>' +
      (o.text ? '<p class="section__text">' + esc(o.text) + '</p>' : '') + '</div>' +
      (o.linkLabel && o.linkHref ? '<a class="section__link" href="' + esc(o.linkHref) + '"><span>' + esc(o.linkLabel) + '</span>' +
        icon('arrow-right', 16) + '</a>' : '') + '</div>';
  }

  function categoryCard(category) {
    const c = category && typeof category === 'object' ? category : (Shop.catalog && Shop.catalog.category ? Shop.catalog.category(category) : null);
    if (!c) return '';
    let count = num(c.count, NaN);
    if (!Number.isFinite(count)) {
      count = Shop.catalog && Shop.catalog.all ? Shop.catalog.all().filter((p) => p.category === c.slug).length : 0;
    }
    let src = BLANK;
    try { if (Shop.art && Shop.art.category) src = Shop.art.category(c); } catch (e) { /* keep the blank */ }
    return '<a class="category-card" href="' + esc(url(PAGES.shop, { category: c.slug })) + '">' +
      '<span class="category-card__media"><img src="' + esc(src) + '" alt="" width="400" height="400" loading="lazy" decoding="async"></span>' +
      '<span class="category-card__body"><span class="category-card__name">' + esc(t(c.name)) + '</span>' +
      '<span class="category-card__count">' + esc(count === 1 ? t('1 item') : t('{n} items', { n: count })) + '</span></span></a>';
  }

  function postCard(post) {
    if (!post) return '';
    const href = esc(url(PAGES.post, { slug: post.slug }));
    let src = BLANK;
    try { if (Shop.art && Shop.art.post) src = Shop.art.post(post); } catch (e) { /* keep the blank */ }
    const meta = [];
    if (post.date) meta.push(util().formatDate ? util().formatDate(post.date) : post.date);
    if (post.readMinutes) meta.push(t('{n} min read', { n: post.readMinutes }));
    return '<article class="post-card">' +
      '<a class="post-card__media" href="' + href + '" tabindex="-1" aria-hidden="true"><img src="' + esc(src) + '" alt="" width="640" height="400" loading="lazy" decoding="async"></a>' +
      '<div class="post-card__body">' +
      (meta.length ? '<p class="post-card__meta">' + meta.map(esc).join(' <span aria-hidden="true">&middot;</span> ') + '</p>' : '') +
      '<h3 class="post-card__title"><a href="' + href + '">' + esc(post.title) + '</a></h3>' +
      (post.excerpt ? '<p class="post-card__excerpt">' + esc(post.excerpt) + '</p>' : '') +
      '<span class="post-card__more" aria-hidden="true">' + esc(t('Read more')) + icon('arrow-right', 16) + '</span></div></article>';
  }

  function orderStatus(status) {
    const id = String(status == null ? '' : status);
    let found = null;
    try { if (Shop.orders && Shop.orders.statuses) found = (Shop.orders.statuses() || []).find((s) => s.id === id) || null; } catch (e) { found = null; }
    const tone = found && TONES.indexOf(found.tone) >= 0 ? found.tone : (STATUS_TONE[id] || 'neutral');
    const label = found && found.label ? found.label : t(id ? id.charAt(0).toUpperCase() + id.slice(1) : 'Unknown');
    return '<span class="badge badge--' + tone + ' order-status order-status--' + esc(id.replace(/[^a-z0-9-]/gi, '')) + '">' + esc(label) + '</span>';
  }

  /* ---- cart line -------------------------------------------------------------- */
  /* "Colour: Oat · Size: Large". The names are translated, the chosen values are shown as they are
     (in a right-to-left language each value is kept in its own direction, so "3-seater" stays "3-seater").
     The colour is stored under the name Shop.cart uses ("Color") and shown with the same word as
     the product page ("Colour"). */
  function optionLabel(name) {
    const colorKey = (Shop.cart && Shop.cart.COLOR) || 'Color';
    return t(String(name) === colorKey ? 'Colour' : String(name));
  }

  function optionsText(options, separator) {
    const o = options && typeof options === 'object' ? options : {};
    return Object.keys(o).filter((k) => o[k] != null && o[k] !== '').map((k) => optionLabel(k) + ': ' + autoText(o[k]))
      .join(typeof separator === 'string' ? separator : ' \u00b7 ');
  }

  /* Works for a cart line (has .product and .key) and for a line of a placed order (has .name, .shape). */
  function cartLine(line, opts) {
    if (!line) return '';
    const o = Object.assign({ editable: true, compact: false, saveForLater: false, saved: false }, opts || {});
    const fmt = typeof o.money === 'function' ? (n) => esc(o.money(n)) : money;
    const real = line.product || getProduct(line.id);
    const p = real || { id: line.id, name: line.name || '', shape: line.shape, images: [], colors: [] };
    const options = line.options || {};
    const color = colorHex(p, options.Color) || line.color;
    const name = bdi(esc(p.name || line.name || ''));
    const key = esc(line.key != null ? line.key : line.id);
    const qty = Math.max(1, Math.round(num(line.qty, 1)));
    const unavailable = line.available === false;
    const editable = o.editable !== false && line.key != null;
    // "Remove it to continue" only makes sense for a line that is in the cart and can be removed here.
    const soldOutText = editable && !o.saved ? t('Sold out - remove it to continue') : t('Sold out');
    const thumb = productImage(p, { color, size: o.compact ? 72 : 112, className: 'cart-line__img', alt: '' });
    const text = optionsText(options);
    const unit = num(line.unitPrice, 0);
    const was = num(line.compareAt, 0);

    let html = '<div class="cart-line' + (o.compact ? ' cart-line--compact' : '') + (editable ? '' : ' cart-line--readonly') +
      (unavailable ? ' is-unavailable' : '') + '" data-cart-line="' + key + '">';
    html += real
      ? '<a class="cart-line__media" href="' + esc(productUrl(real)) + '" tabindex="-1" aria-hidden="true">' + thumb + '</a>'
      : '<span class="cart-line__media">' + thumb + '</span>';

    html += '<div class="cart-line__info">' +
      (real ? '<a class="cart-line__name" href="' + esc(productUrl(real)) + '">' + name + '</a>' : '<span class="cart-line__name">' + name + '</span>') +
      (text ? '<p class="cart-line__options">' + esc(text) + '</p>' : '') +
      '<p class="cart-line__unit">' + fmt(unit) +
      (was > unit ? ' <del class="cart-line__was">' + fmt(was) + '</del>' : '') +
      ' <span class="cart-line__each">' + esc(t('each')) + '</span></p>' +
      (unavailable ? '<p class="cart-line__warn">' + icon('alert', 14) + '<span>' + esc(soldOutText) + '</span></p>' : '') +
      '</div>';

    html += '<div class="cart-line__qty">';
    if (editable && !unavailable) {
      const max = Math.max(1, Math.round(num(line.maxQty, 99)));
      html += '<div class="qty' + (o.compact ? ' qty--sm' : '') + '" data-qty>' +
        '<button type="button" class="qty__btn" data-qty-minus aria-label="' + esc(t('Less')) + '">&minus;</button>' +
        '<input class="qty__input" type="number" inputmode="numeric" value="' + qty + '" min="1" max="' + max + '"' +
        ' data-cart-qty="' + key + '" aria-label="' + esc(t('Quantity for {name}', { name: p.name })) + '">' +
        '<button type="button" class="qty__btn" data-qty-plus aria-label="' + esc(t('More')) + '">+</button></div>';
    } else {
      html += '<span class="cart-line__count">' + esc(t('Qty {n}', { n: qty })) + '</span>';
    }
    html += '</div>';

    html += '<div class="cart-line__total">' + (unavailable ? '&ndash;' : fmt(line.lineTotal != null ? line.lineTotal : unit * qty)) + '</div>';

    if (editable) {
      html += '<div class="cart-line__actions">';
      if (o.saveForLater && !o.compact) {
        html += '<button type="button" class="cart-line__action" data-cart-save="' + key + '">' + esc(t('Save for later')) + '</button>';
      }
      html += '<button type="button" class="cart-line__action cart-line__action--remove" data-cart-remove="' + key + '" aria-label="' +
        esc(t('Remove {name} from cart', { name: p.name })) + '">' + icon('trash', 16) + '<span>' + esc(t('Remove')) + '</span></button></div>';
    }
    return html + '</div>';
  }

  /* ---- order summary ------------------------------------------------------------ */
  function freeShipping(totals) {
    const tt = totals || {};
    const threshold = num(cfg().shipping && cfg().shipping.freeThreshold, 0);
    const remaining = num(tt.freeShippingRemaining, 0);
    if (threshold <= 0 || num(tt.itemCount, 0) <= 0) return '';
    if (remaining <= 0) {
      return '<div class="free-ship free-ship--done"><p class="free-ship__text">' + icon('check-circle', 16) +
        '<span>' + esc(t('You have free standard delivery')) + '</span></p>' +
        '<div class="progress progress--success" style="--value: 100%" aria-hidden="true"></div></div>';
    }
    const percent = Math.max(4, Math.min(100, Math.round((1 - remaining / threshold) * 100)));
    const text = esc(t('Add {amount} more for free delivery', { amount: '\u0001' })).replace('\u0001', '<strong>' + ltr(money(remaining)) + '</strong>');
    return '<div class="free-ship"><p class="free-ship__text">' + icon('truck', 16) + '<span>' + text + '</span></p>' +
      '<div class="progress" style="--value: ' + percent + '%" aria-hidden="true"></div></div>';
  }

  function summary(totals, opts) {
    const tt = totals || {};
    const o = opts || {};
    const count = Math.max(0, Math.round(num(tt.itemCount, 0)));
    const row = (label, value, cls) => '<div class="summary__row' + (cls ? ' ' + cls : '') + '"><span>' + label + '</span><span>' + value + '</span></div>';
    const taxLabel = (cfg().tax && cfg().tax.label) || 'Tax';
    const removeBtn = '<button type="button" class="summary__remove" data-coupon-remove aria-label="' + esc(t('Remove discount code')) + '">' +
      esc(t('Remove')) + '</button>';

    let html = '<div class="summary order-summary" data-summary>';
    if (o.title) html += '<h2 class="summary__title">' + esc(o.title) + '</h2>';
    if (o.freeShipping !== false) html += freeShipping(tt);
    html += row(esc(count === 1 ? t('Subtotal (1 item)') : t('Subtotal ({n} items)', { n: count })), money(tt.subtotal));

    if (num(tt.discount, 0) > 0) {
      html += row(esc(t('Discount')) + (tt.couponCode ? ' <span class="summary__code">' + esc(tt.couponCode) + '</span> ' + removeBtn : ''),
        ltr('&minus;' + money(tt.discount)), 'summary__row--discount');
    } else if (tt.couponCode) {
      html += row(esc(t('Code')) + ' <span class="summary__code">' + esc(tt.couponCode) + '</span> ' + removeBtn, esc(t('Applied')), 'summary__row--discount');
    }
    if (tt.couponNote) html += '<p class="summary__note">' + esc(tt.couponNote) + '</p>';

    html += row(esc(t('Delivery')), count === 0 ? '&ndash;' : (num(tt.shipping, 0) > 0 ? money(tt.shipping) : '<span class="summary__free">' + esc(t('Free')) + '</span>'));
    if (!tt.taxIncluded && num(tt.tax, 0) > 0) html += row(esc(t(taxLabel)), money(tt.tax));
    if (num(tt.fee, 0) > 0) html += row(esc(t('Payment fee')), money(tt.fee));
    if (num(tt.giftCard, 0) > 0) {
      const giftOff = o.giftCardRemove === true
        ? ' <button type="button" class="summary__remove" data-giftcard-remove aria-label="' + esc(t('Remove gift card')) + '">' + esc(t('Remove')) + '</button>'
        : '';
      html += row(esc(t('Gift card')) + (tt.giftCardCode ? ' <span class="summary__code">' + esc(tt.giftCardCode) + '</span>' : '') + giftOff,
        ltr('&minus;' + money(tt.giftCard)), 'summary__row--discount');
    }
    html += '<div class="summary__total"><span>' + esc(t('Total')) + '</span><span>' + money(tt.total) + '</span></div>';
    if (tt.taxIncluded && num(tt.tax, 0) > 0) {
      html += '<p class="summary__note">' + esc(t('Includes {amount} {label}', { amount: '\u0001', label: t(taxLabel) })).replace('\u0001', ltr(money(tt.tax))) + '</p>';
    }

    if (o.showCoupon && !tt.couponCode) {
      const id = uid('coupon');
      html += '<form class="summary__coupon" data-coupon-form novalidate>' +
        '<label class="summary__coupon-label" for="' + id + '">' + esc(t('Discount code')) + '</label>' +
        '<div class="input-group"><input class="input" id="' + id + '" name="code" type="text" autocomplete="off" autocapitalize="characters"' +
        ' spellcheck="false" placeholder="' + esc(t('Enter code')) + '">' +
        '<button type="submit" class="btn btn--outline">' + esc(t('Apply')) + '</button></div></form>';
    }
    if (o.ctaLabel && o.ctaHref) {
      html += '<a class="btn btn--primary btn--lg btn--block" href="' + esc(o.ctaHref) + '">' + esc(o.ctaLabel) + '</a>';
    }
    return html + '</div>';
  }

  /* ---- quick view pop-up ---------------------------------------------------------- */
  let openQuickView = null;

  function quickView(idOrSlug) {
    const p = getProduct(idOrSlug);
    if (!p) return null;
    if (!Shop.ui || !Shop.ui.modal) { window.location.href = productUrl(p); return null; }
    if (openQuickView) { try { openQuickView.close(); } catch (e) { /* already gone */ } }

    const colors = colorsOf(p);
    const options = optionsOf(p);
    const soldOut = !inStock(p);
    const stock = Math.max(1, Math.round(num(p.stock, 99)));
    const state = { color: colors.length ? colors[0].name : null, options: {}, qty: 1, view: 0 };
    options.forEach((opt) => { state.options[opt.name] = String(opt.values[0]); });
    const chosen = () => Object.assign(state.color ? { Color: state.color } : {}, state.options);
    const thumbs = imageList(p, state.color).slice(0, 4);
    const extra = (opt, value) => {
      const add = num((p.optionPrices || {})[opt.name + ':' + value], 0);
      return add ? ' (' + ltrText((add > 0 ? '+' : '&minus;') + money(Math.abs(add))) + ')' : '';
    };

    let html = '<div class="quick-view" data-quick-view-root data-product-id="' + esc(p.id) + '">';
    html += '<div class="quick-view__media"><div class="quick-view__stage" data-qv-stage>' +
      productImage(p, { view: 0, color: state.color, size: 600, lazy: false, className: 'quick-view__img' }) + '</div>';
    if (thumbs.length > 1) {
      html += '<div class="quick-view__thumbs">' + thumbs.map((src, i) =>
        '<button type="button" class="quick-view__thumb' + (i === 0 ? ' is-active' : '') + '" data-qv-view="' + i + '" aria-label="' +
        esc(t('Picture {n}', { n: i + 1 })) + '" aria-pressed="' + (i === 0) + '"><img src="' + esc(src) + '" alt="" width="72" height="72"></button>').join('') + '</div>';
    }
    html += '</div><div class="quick-view__info">';
    if (p.brand) html += '<p class="quick-view__brand">' + bdi(esc(p.brand)) + '</p>';
    if (feature('reviews') && num(p.reviewCount, 0) > 0) html += rating(p.rating, p.reviewCount);
    html += '<div class="quick-view__price" data-qv-price>' + price(p, chosen()) + '</div>';
    html += stockNote(p);
    if (p.short) html += '<p class="quick-view__text" dir="auto">' + esc(p.short) + '</p>';

    if (colors.length) {
      html += '<div class="quick-view__field"><p class="quick-view__label">' + esc(t('Colour')) + ': <span data-qv-color dir="auto">' + esc(state.color) + '</span></p>' +
        swatches(p, state.color) + '</div>';
    }
    options.forEach((opt) => {
      const id = uid('qv');
      html += '<div class="form-field quick-view__field"><label for="' + id + '">' + esc(t(opt.name)) + '</label>' +
        '<select class="select" id="' + id + '" data-qv-option="' + esc(opt.name) + '">' +
        opt.values.map((v) => '<option value="' + esc(v) + '">' + esc(autoText(v)) + extra(opt, v) + '</option>').join('') + '</select></div>';
    });

    html += '<div class="quick-view__buy">';
    if (soldOut) {
      html += '<button type="button" class="btn btn--primary btn--lg btn--block" disabled>' + esc(t('Sold out')) + '</button>';
    } else {
      html += '<div class="qty" data-qty><button type="button" class="qty__btn" data-qty-minus aria-label="' + esc(t('Less')) + '">&minus;</button>' +
        '<input class="qty__input" type="number" inputmode="numeric" value="1" min="1" max="' + stock + '" data-qv-qty aria-label="' + esc(t('Quantity')) + '">' +
        '<button type="button" class="qty__btn" data-qty-plus aria-label="' + esc(t('More')) + '">+</button></div>' +
        '<button type="button" class="btn btn--primary btn--lg quick-view__add" data-add-to-cart="' + esc(p.id) + '" data-qv-add>' +
        icon('bag', 20) + '<span>' + esc(t('Add to cart')) + '</span></button>';
    }
    html += '</div><div class="quick-view__links">';
    if (feature('wishlist') && Shop.wishlist) {
      const wished = Shop.wishlist.has(p.id);
      html += '<button type="button" class="quick-view__wish' + (wished ? ' is-active' : '') + '" data-wishlist-toggle="' + esc(p.id) + '" aria-pressed="' + wished + '"' +
        ' data-label-on="' + esc(t('Saved to wishlist')) + '" data-label-off="' + esc(t('Add to wishlist')) + '">' + icon(wished ? 'heart-filled' : 'heart', 18) +
        '<span data-toggle-label>' + esc(wished ? t('Saved to wishlist') : t('Add to wishlist')) + '</span></button>';
    }
    html += '<a class="quick-view__more" href="' + esc(productUrl(p)) + '"><span>' + esc(t('View full details')) + '</span>' + icon('arrow-right', 16) + '</a>';
    html += '</div></div></div>';

    const modal = Shop.ui.modal({
      title: p.name, content: html, size: 'lg', className: 'modal--quick-view',
      onClose: () => { if (openQuickView === modal) openQuickView = null; }
    });
    if (!modal) return null;
    openQuickView = modal;
    const root = modal.body || modal.el;
    if (!root || !root.querySelector) return modal;
    try { if (Shop.ui.init) Shop.ui.init(root); } catch (e) { /* the pop-up still works without the extras */ }

    const q = (sel) => root.querySelector(sel);
    const all = (sel) => Array.prototype.slice.call(root.querySelectorAll(sel));
    const addBtn = q('[data-qv-add]');

    function update(what) {
      if (addBtn) {
        addBtn.setAttribute('data-qty', String(state.qty));
        addBtn.setAttribute('data-options', JSON.stringify(chosen()));
      }
      if (what === 'price' || what === 'all') { const box = q('[data-qv-price]'); if (box) box.innerHTML = price(p, chosen()); }
      if (what === 'image' || what === 'all') {
        const list = imageList(p, state.color);
        const stage = q('[data-qv-stage] img');
        if (stage) stage.src = list[state.view] || list[0];
        all('[data-qv-view]').forEach((b, i) => {
          const img = b.querySelector('img');
          if (img && list[i]) img.src = list[i];
          b.classList.toggle('is-active', i === state.view);
          b.setAttribute('aria-pressed', i === state.view ? 'true' : 'false');
        });
      }
    }
    update();

    root.addEventListener('swatch:change', (e) => {
      state.color = e.detail && e.detail.name;
      const label = q('[data-qv-color]');
      if (label) label.textContent = state.color || '';
      update('all');
    });
    root.addEventListener('change', (e) => {
      const select = closest(e.target, '[data-qv-option]');
      if (select) { state.options[select.getAttribute('data-qv-option')] = select.value; update('price'); return; }
      if (closest(e.target, '[data-qv-qty]')) {
        state.qty = Math.max(1, Math.min(stock, Math.round(num(e.target.value, 1))));
        update();
      }
    });
    root.addEventListener('input', (e) => {
      if (closest(e.target, '[data-qv-qty]')) { state.qty = Math.max(1, Math.min(stock, Math.round(num(e.target.value, 1)))); update(); }
    });
    root.addEventListener('click', (e) => {
      const thumb = closest(e.target, '[data-qv-view]');
      if (thumb) { state.view = Math.round(num(thumb.getAttribute('data-qv-view'), 0)); update('image'); }
    });
    return modal;
  }

  /* ---- actions that work everywhere (wired once, on the whole document) ----------- */
  function onAddToCart(button) {
    if (!Shop.cart) return;
    const id = button.getAttribute('data-add-to-cart');
    let options = {};
    try { options = JSON.parse(button.getAttribute('data-options') || '{}') || {}; } catch (e) { options = {}; }
    const qty = Math.max(1, Math.round(num(button.getAttribute('data-qty'), 1)));
    const result = Shop.cart.add(id, qty, options) || {};
    if (!result.ok) { toast(result.message || t('This could not be added to your cart.'), { type: 'error' }); return; }
    const inPopup = closest(button, '[data-quick-view-root]');
    if (inPopup && openQuickView) { try { openQuickView.close(); } catch (e) { /* already gone */ } }
    const onCartPage = Shop.page === 'cart' || Shop.page === 'checkout';
    const canOpen = !onCartPage && Shop.layout && Shop.layout.openCart && document.querySelector('[data-drawer="cart"]');
    if (canOpen) {
      toast(result.message, { type: result.limited ? 'warning' : 'success', duration: 2500 });
      Shop.layout.openCart();
    } else {
      toast(result.message, {
        type: result.limited ? 'warning' : 'success',
        actionLabel: onCartPage ? undefined : t('View cart'),
        onAction: onCartPage ? undefined : () => { window.location.href = url(PAGES.cart); }
      });
    }
  }

  function onWishlistToggle(button) {
    if (!Shop.wishlist) return;
    const id = button.getAttribute('data-wishlist-toggle');
    const now = Shop.wishlist.toggle(id);
    sync(document);
    if (now) {
      toast(t('Saved to your wishlist'), {
        type: 'success',
        actionLabel: Shop.page === 'wishlist' ? undefined : t('View'),
        onAction: Shop.page === 'wishlist' ? undefined : () => { window.location.href = url(PAGES.wishlist); }
      });
    } else {
      toast(t('Removed from your wishlist'), { type: 'info' });
    }
  }

  function onCompareToggle(button) {
    if (!Shop.compare) return;
    const id = button.getAttribute('data-compare-toggle');
    if (Shop.compare.has(id)) {
      Shop.compare.remove(id);
    } else {
      const result = Shop.compare.add(id) || {};
      if (!result.ok) toast(result.message, { type: 'warning' });
      else if (!document.querySelector('[data-compare-bar]')) toast(result.message, { type: 'success' });
    }
    sync(document);
  }

  function onCartRemove(button) {
    if (!Shop.cart) return;
    const key = button.getAttribute('data-cart-remove');
    const line = (Shop.cart.items() || []).find((l) => l.key === key);
    Shop.cart.remove(key);
    if (!line) return;
    toast(t('{name} removed from your cart', { name: line.product ? line.product.name : '' }), {
      type: 'info',
      actionLabel: line.available === false ? undefined : t('Undo'),
      onAction: line.available === false ? undefined : () => { Shop.cart.add(line.id, line.qty, line.options); }
    });
  }

  function onClick(e) {
    const hit = (attr) => {
      const el = closest(e.target, '[' + attr + ']');
      return el && !el.disabled && el.getAttribute('aria-disabled') !== 'true' ? el : null;
    };
    let el;
    if ((el = hit('data-add-to-cart'))) { e.preventDefault(); onAddToCart(el); return; }
    if ((el = hit('data-wishlist-toggle'))) { e.preventDefault(); onWishlistToggle(el); return; }
    if ((el = hit('data-compare-toggle'))) { e.preventDefault(); onCompareToggle(el); return; }
    if ((el = hit('data-quick-view'))) { e.preventDefault(); quickView(el.getAttribute('data-quick-view')); return; }
    if ((el = hit('data-cart-remove'))) { e.preventDefault(); onCartRemove(el); return; }
    if ((el = hit('data-cart-save'))) {
      e.preventDefault();
      if (Shop.cart) { const r = Shop.cart.saveForLater(el.getAttribute('data-cart-save')) || {}; toast(r.message, { type: r.ok ? 'success' : 'error' }); }
      return;
    }
    if ((el = hit('data-coupon-remove'))) { e.preventDefault(); if (Shop.cart) Shop.cart.removeCoupon(); return; }
    // Safe when a page also handles this button itself: taking the card off twice changes nothing.
    if ((el = hit('data-giftcard-remove'))) { e.preventDefault(); if (Shop.cart && Shop.cart.removeGiftCard) Shop.cart.removeGiftCard(); return; }
    el = closest(e.target, '[data-swatches] .swatch');
    if (el) selectSwatch(el, false);
  }

  function onChange(e) {
    const input = closest(e.target, '[data-cart-qty]');
    if (!input || !Shop.cart) return;
    const key = input.getAttribute('data-cart-qty');
    const wanted = Math.max(1, Math.round(num(input.value, 1)));
    const result = Shop.cart.setQty(key, wanted) || {};
    if (!result.ok) {
      toast(result.message, { type: 'error' });
      if (result.line) input.value = result.line.qty;
    } else if (result.limited) {
      toast(result.message, { type: 'warning' });
      if (result.line) input.value = result.line.qty;
    }
  }

  function onSubmit(e) {
    const form = closest(e.target, '[data-coupon-form]');
    if (!form) return;
    e.preventDefault();
    if (!Shop.cart) return;
    const input = form.querySelector('[name="code"]') || form.querySelector('input');
    const result = Shop.cart.applyCoupon(input ? input.value : '') || {};
    toast(result.message, { type: result.ok ? 'success' : 'error' });
    if (input) {
      input.classList.toggle('is-invalid', !result.ok);
      if (result.ok) input.value = ''; else input.focus();
    }
  }

  /* Arrow keys move between the colour buttons, like a group of radio buttons. */
  function onKeydown(e) {
    if (['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].indexOf(e.key) < 0) return;
    const current = closest(e.target, '[data-swatches] .swatch');
    if (!current) return;
    const list = Array.prototype.slice.call(closest(current, '[data-swatches]').querySelectorAll('.swatch'));
    const rtl = document.documentElement.getAttribute('dir') === 'rtl';
    let step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
    if (rtl && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) step = -step;
    const next = list[(list.indexOf(current) + step + list.length) % list.length];
    if (next) { e.preventDefault(); selectSwatch(next, true); }
  }

  let wired = false;
  function wire() {
    if (wired || typeof document === 'undefined') return;
    wired = true;
    document.addEventListener('click', onClick);
    document.addEventListener('change', onChange);
    document.addEventListener('submit', onSubmit);
    document.addEventListener('keydown', onKeydown);
    if (typeof Shop.on === 'function') {
      Shop.on('wishlist:change', () => sync(document));
      Shop.on('compare:change', () => sync(document));
      Shop.on('ready', () => sync(document));
    }
  }

  Shop.components = {
    productCard, productGrid, productImage, price, badges, rating, swatches, breadcrumbs, pagination,
    emptyState, skeletonGrid, categoryCard, postCard, orderStatus, cartLine, summary, freeShipping,
    sectionHead, quickView, stockNote, productUrl, optionsText, optionLabel, ltr, bdi, ltrText, sync, pages: PAGES
  };

  wire();
})();

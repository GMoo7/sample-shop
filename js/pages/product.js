/* ==========================================================================
   PRODUCT PAGE  -  product.html?id=<product slug or id>
   Builds the whole page from one product in data/products.js:
     pictures (with a larger view), name, price, colours, options, quantity,
     "Add to cart" / "Buy now", wishlist, compare, share, delivery summary,
     the tabs (description, specifications, delivery & returns, reviews),
     "You may also like" and "Recently viewed".
   The chosen colour and options are kept in the address bar
   (?color=Moss&opt_Size=Large) so a link can be shared.

   Nothing here is about one particular shop: names, prices, delivery
   methods and texts come from config/store.config.js and data/.
   Optional setting this page understands (add it to store.config.js if you like):
     returns: { days: 30 }   or   returns: { text: 'Free returns within 30 days' }
   Without it the returns line is taken from your announcements, else "Easy returns".

   Safe to change: the numbers in SETTINGS just below and any wording inside T('...').
   ========================================================================== */
(function () {
  'use strict';

  const SETTINGS = {
    reviewsPerStep: 4,        // reviews shown at first, and added by "Show more"
    relatedCount: 8,          // products in "You may also like"
    recentCount: 8,           // products in "Recently viewed"
    notFoundCount: 4          // bestsellers shown when the product does not exist
  };

  Shop.ready(function () {
    const { esc, qs, qsa, param, url, setParams, formatDate } = Shop.util;
    const C = Shop.components;
    const cfg = Shop.config || {};
    const T = (text, vars) => Shop.i18n.t(text, vars);
    const te = (text, vars) => esc(T(text, vars));
    const icon = (name, size) => Shop.icon(name, size);
    const money = (n) => esc(Shop.money.format(n));
    const feature = (name) => !(cfg.features && cfg.features[name] === false);
    const num = (v, fallback) => { const n = Number(v); return Number.isFinite(n) ? n : fallback; };
    const reducedMotion = () => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };

    const root = qs('#product-root');
    const crumbsBox = qs('#product-crumbs');
    const tabsSection = qs('#product-details');
    const tabsBox = qs('#product-tabs');
    const relatedSection = qs('#product-related');
    const relatedBox = qs('#product-related-body');
    const recentSection = qs('#product-recent');
    const recentBox = qs('#product-recent-body');
    const stickyBox = qs('#product-sticky');
    if (!root) return;

    const asked = param('id');
    const product = Shop.catalog.get(asked);

    /* ======================================================================
       Product not found
       ====================================================================== */
    if (!product) {
      if (crumbsBox) {
        crumbsBox.innerHTML = C.breadcrumbs([
          { label: T('Home'), href: url('index.html') },
          { label: T('Shop'), href: url('shop.html') },
          { label: T('Product not found') }
        ]);
      }
      const shown = asked ? String(asked).slice(0, 60) : '';
      root.innerHTML = '<h1 class="u-sr-only">' + te('Product not found') + '</h1>' + C.emptyState({
        icon: 'search',
        title: T('We could not find that product'),
        text: shown
          ? T('There is no product called "{name}". It may have been removed, or the link is not complete.', { name: shown })
          : T('This link does not point to a product. Have a look around the shop instead.'),
        ctaLabel: T('Browse the shop'),
        ctaHref: url('shop.html')
      });
      const picks = Shop.catalog.bestsellers(SETTINGS.notFoundCount);
      if (picks.length && relatedSection && relatedBox) {
        relatedBox.innerHTML = C.sectionHead({
          title: T('Popular right now'),
          linkLabel: T('See all'),
          linkHref: url('shop.html', { filter: 'bestsellers' })
        }) + C.productGrid(picks, { columns: 4 });
        relatedSection.hidden = false;
      }
      // A missing product should not end up in search engines.
      const robots = document.createElement('meta');
      robots.name = 'robots';
      robots.content = 'noindex';
      document.head.appendChild(robots);
      Shop.seo.set({ title: T('Product not found') });
      return;
    }

    /* ======================================================================
       What the visitor has chosen
       ====================================================================== */
    const colors = (Array.isArray(product.colors) ? product.colors : []).filter((c) => c && c.name);
    const options = (Array.isArray(product.options) ? product.options : [])
      .filter((o) => o && o.name && Array.isArray(o.values) && o.values.length);
    const stock = Math.max(0, Math.floor(num(product.stock, 0)));
    const soldOut = !Shop.catalog.inStock(product);
    const reviewsOn = feature('reviews') && !!Shop.reviews;
    const category = Shop.catalog.category(product.category);

    const same = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
    const state = { color: null, options: {}, qty: 1, sort: 'newest', shown: SETTINGS.reviewsPerStep };

    // Start from the address bar (a shared link), else the first colour / first value.
    if (colors.length) {
      const wanted = param('color');
      const found = wanted ? colors.find((c) => same(c.name, wanted)) : null;
      state.color = (found || colors[0]).name;
    }
    options.forEach((opt) => {
      const wanted = param('opt_' + opt.name);
      const values = opt.values.map(String);
      const found = wanted != null ? values.find((v) => same(v, wanted)) : null;
      state.options[opt.name] = found || values[0];
    });

    const colorHex = () => { const c = colors.find((x) => x.name === state.color); return c ? c.hex : undefined; };
    const chosen = () => Object.assign(state.color ? { Color: state.color } : {}, state.options);
    const priceNow = () => Shop.catalog.price(product, chosen());
    const images = () => {
      let list = [];
      try { list = Shop.art.images(product, colorHex()) || []; } catch (e) { list = []; }
      return list.filter(Boolean);
    };
    const inCart = () => Shop.cart.items()
      .filter((l) => l.id === product.id && l.available !== false)
      .reduce((n, l) => n + l.qty, 0);

    /* ======================================================================
       A row of pictures you can swipe (used by the gallery and the larger view)
       ====================================================================== */
    function snapper(track, onChange) {
      let index = 0;
      let target = -1;          // set while the code itself is scrolling to a picture
      let frame = 0;
      let settle = 0;
      const slides = () => Array.from(track.children);
      const isRtl = () => getComputedStyle(track).direction === 'rtl';
      const edge = (rect) => (isRtl() ? rect.right : rect.left);

      function nearest() {
        const base = edge(track.getBoundingClientRect());
        let best = 0;
        let bestDistance = Infinity;
        slides().forEach((slide, i) => {
          const d = Math.abs(edge(slide.getBoundingClientRect()) - base);
          if (d < bestDistance) { bestDistance = d; best = i; }
        });
        return best;
      }
      function set(i) {
        if (i === index) return;
        index = i;
        onChange(index);
      }
      function go(i, instant) {
        const list = slides();
        if (!list.length) return;
        const next = (i + list.length) % list.length;
        const delta = edge(list[next].getBoundingClientRect()) - edge(track.getBoundingClientRect());
        target = next;
        set(next);
        if (Math.abs(delta) >= 1) track.scrollBy({ left: delta, behavior: instant || reducedMotion() ? 'auto' : 'smooth' });
        clearTimeout(settle);
        settle = setTimeout(() => { target = -1; }, 600);
      }
      track.addEventListener('scroll', () => {
        clearTimeout(settle);
        settle = setTimeout(() => { target = -1; set(nearest()); }, 120);
        if (target >= 0 || frame) return;
        frame = requestAnimationFrame(() => { frame = 0; if (target < 0) set(nearest()); });
      }, { passive: true });

      return { go, index: () => index, count: () => slides().length, next: () => go(index + 1), prev: () => go(index - 1) };
    }

    /* ======================================================================
       HTML pieces
       ====================================================================== */
    function altFor(i, total) {
      const parts = [product.name];
      if (state.color) parts.push(state.color);
      if (total > 1) parts.push(T('picture {n} of {total}', { n: i + 1, total }));
      return parts.join(', ');
    }

    function galleryHTML() {
      const list = images();
      const many = list.length > 1;
      let html = '<div class="pdp-gallery" data-gallery><div class="pdp-gallery__stage">' +
        '<div class="pdp-gallery__track" data-gallery-track>' +
        list.map((src, i) =>
          '<button type="button" class="pdp-gallery__slide" data-gallery-zoom="' + i + '"' + (i ? ' tabindex="-1"' : '') + '>' +
          '<img class="pdp-gallery__img" src="' + esc(src) + '" alt="' + esc(altFor(i, list.length)) + '" width="800" height="800"' +
          (i ? ' loading="lazy"' : '') + ' decoding="async">' +
          '<span class="u-sr-only">' + te('Open a larger picture') + '</span></button>').join('') +
        '</div>';
      const badges = C.badges(product);
      if (badges) html += '<div class="pdp-gallery__badges">' + badges + '</div>';
      html += '<span class="pdp-gallery__hint" aria-hidden="true">' + icon('zoom-in', 18) + '</span>';
      if (many) {
        html += '<button type="button" class="pdp-gallery__nav pdp-gallery__nav--prev" data-gallery-prev aria-label="' + te('Previous picture') + '">' + icon('chevron-left', 20) + '</button>' +
          '<button type="button" class="pdp-gallery__nav pdp-gallery__nav--next" data-gallery-next aria-label="' + te('Next picture') + '">' + icon('chevron-right', 20) + '</button>' +
          '<span class="pdp-gallery__count" aria-hidden="true"><span data-gallery-count>1</span> / ' + list.length + '</span>';
      }
      html += '</div>';
      if (many) {
        html += '<div class="pdp-gallery__thumbs" role="group" aria-label="' + te('Pictures of {name}', { name: product.name }) + '">' +
          list.map((src, i) =>
            '<button type="button" class="pdp-gallery__thumb" data-gallery-thumb="' + i + '" aria-label="' + te('Show picture {n}', { n: i + 1 }) + '"' +
            (i === 0 ? ' aria-current="true"' : '') + '><img src="' + esc(src) + '" alt="" width="120" height="120" loading="lazy" decoding="async"></button>').join('') +
          '</div>';
      }
      return html + '</div>';
    }

    function optionExtra(opt, value) {
      const add = num((product.optionPrices || {})[opt.name + ':' + value], 0);
      if (!add) return '';
      return '<span class="pdp-option__extra" dir="ltr">' + (add > 0 ? '+' : '&minus;') + money(Math.abs(add)) + '</span>';
    }

    function optionsHTML() {
      return options.map((opt, n) => {
        const picked = state.options[opt.name];
        return '<fieldset class="pdp-field" data-option="' + esc(opt.name) + '">' +
          '<legend class="pdp-field__label">' + esc(T(opt.name)) + ': <span class="pdp-field__value" data-option-value dir="auto">' + esc(picked) + '</span></legend>' +
          '<div class="pdp-options">' + opt.values.map(String).map((value) =>
            '<label class="pdp-option"><input type="radio" name="pdp-opt-' + n + '" value="' + esc(value) + '"' + (value === picked ? ' checked' : '') + '>' +
            '<span class="pdp-option__box"><span class="pdp-option__name">' + C.bdi(esc(value)) + '</span>' + optionExtra(opt, value) + '</span></label>').join('') +
          '</div></fieldset>';
      }).join('');
    }

    function taxNote() {
      const tax = cfg.tax || {};
      if (!(num(tax.rate, 0) > 0)) return '';
      const label = T(tax.label || 'Tax');
      return '<p class="pdp__tax">' + esc(tax.included ? T('Price includes {label}', { label }) : T('{label} is added at checkout', { label })) + '</p>';
    }

    function returnsLine() {
      const r = cfg.returns;
      if (typeof r === 'string' && r) return T(r);
      if (r && typeof r === 'object') {
        if (r.text) return T(String(r.text));
        if (num(r.days, 0) > 0) return T('{n}-day returns', { n: r.days });
      }
      const note = (Array.isArray(cfg.announcements) ? cfg.announcements : []).map(String).find((a) => /return/i.test(a) && a.indexOf('{') < 0);
      return note ? T(note) : T('Easy returns');
    }

    function methodsOf() {
      return ((cfg.shipping && Array.isArray(cfg.shipping.methods)) ? cfg.shipping.methods : []).filter((m) => m && m.name);
    }

    function perksHTML() {
      const methods = methodsOf();
      let html = '<ul class="pdp-perks list-plain">';
      if (methods.length) {
        html += '<li class="pdp-perk">' + icon('truck', 20) + '<div class="pdp-perk__body">' +
          '<p class="pdp-perk__title" data-pdp-freeship></p>' +
          '<ul class="pdp-perk__list list-plain">' + methods.map((m) =>
            '<li><span>' + esc(T(m.name)) + (m.eta ? ' <span class="pdp-perk__eta">&middot; ' + esc(T(m.eta)) + '</span>' : '') + '</span>' +
            '<span class="pdp-perk__price">' + (num(m.price, 0) > 0 ? money(m.price) : te('Free')) + '</span></li>').join('') +
          '</ul></div></li>';
      }
      html += '<li class="pdp-perk">' + icon('refresh', 20) + '<div class="pdp-perk__body">' +
        '<p class="pdp-perk__title">' + esc(returnsLine()) + '</p>' +
        '<p class="pdp-perk__text"><button type="button" class="link" data-goto-tab="delivery">' + te('Delivery and returns details') + '</button></p></div></li>';
      return html + '</ul>';
    }

    function metaHTML() {
      let html = '<dl class="pdp-meta">';
      if (product.sku) html += '<div><dt>' + te('SKU') + '</dt><dd>' + esc(product.sku) + '</dd></div>';
      if (category) {
        html += '<div><dt>' + te('Category') + '</dt><dd><a class="link" href="' + esc(url('shop.html', { category: category.slug })) + '">' + esc(T(category.name)) + '</a></dd></div>';
      }
      const tags = (Array.isArray(product.tags) ? product.tags : []).filter(Boolean).map(String);
      if (tags.length) {
        html += '<div><dt>' + te('Tags') + '</dt><dd class="pdp-meta__tags">' + tags.map((tag) =>
          '<a class="tag" href="' + esc(url('shop.html', { q: tag.replace(/[-_]+/g, ' ') })) + '">' + esc(tag.replace(/[-_]+/g, ' ')) + '</a>').join('') + '</dd></div>';
      }
      return html + '</dl>';
    }

    function shareHTML() {
      let html = '<div class="pdp-share"><span class="pdp-share__label" id="pdp-share-label">' + te('Share') + '</span>' +
        '<div class="pdp-share__buttons" role="group" aria-labelledby="pdp-share-label">' +
        '<button type="button" class="btn btn--outline btn--sm btn--icon" data-share="copy" aria-label="' + te('Copy the link to this product') + '" title="' + te('Copy link') + '">' + icon('link', 18) + '</button>' +
        '<a class="btn btn--outline btn--sm btn--icon" data-share="whatsapp" href="#" target="_blank" rel="noopener noreferrer" aria-label="' + te('Share on WhatsApp') + '" title="WhatsApp">' + icon('whatsapp', 18) + '</a>' +
        '<a class="btn btn--outline btn--sm btn--icon" data-share="email" href="#" aria-label="' + te('Share by email') + '" title="' + te('Email') + '">' + icon('mail', 18) + '</a>';
      if (typeof navigator.share === 'function') {
        html += '<button type="button" class="btn btn--outline btn--sm btn--icon" data-share="native" aria-label="' + te('More ways to share') + '" title="' + te('Share') + '">' + icon('share', 18) + '</button>';
      }
      return html + '</div></div>';
    }

    function buyHTML() {
      let html = '<div class="pdp-buy" data-pdp-buy>';
      if (soldOut) {
        html += '<button type="button" class="btn btn--primary btn--lg btn--block" disabled>' + te('Sold out') + '</button>' +
          '<form class="pdp-notify" data-notify-form novalidate>' +
          '<div class="form-field"><label for="pdp-notify-email">' + icon('bell', 16) + ' ' + te('Notify me when it is back') + '</label>' +
          '<div class="input-group"><input class="input" id="pdp-notify-email" name="email" type="email" autocomplete="email" inputmode="email"' +
          ' placeholder="' + te('Email address') + '" data-rules="required|email">' +
          '<button type="submit" class="btn btn--outline">' + te('Notify me') + '</button></div>' +
          '<p class="form-hint">' + te('We will email you once. This also adds you to our newsletter; you can leave it at any time.') + '</p></div></form>';
      } else {
        html += '<div class="pdp-buy__row">' +
          '<div class="qty" data-qty><button type="button" class="qty__btn" data-qty-minus aria-label="' + te('Less') + '">&minus;</button>' +
          '<input class="qty__input" type="number" inputmode="numeric" value="1" min="1" max="' + Math.max(1, stock) + '" data-pdp-qty aria-label="' + te('Quantity') + '">' +
          '<button type="button" class="qty__btn" data-qty-plus aria-label="' + te('More') + '">+</button></div>' +
          '<button type="button" class="btn btn--primary btn--lg pdp-buy__add" data-add-to-cart="' + esc(product.id) + '" data-pdp-add>' +
          icon('bag', 20) + '<span>' + te('Add to cart') + '</span></button></div>' +
          '<button type="button" class="btn btn--outline btn--lg btn--block" data-buy-now>' + te('Buy now') + '</button>' +
          '<p class="pdp-buy__hint" data-pdp-incart hidden></p>';
      }
      return html + '</div>';
    }

    function togglesHTML() {
      let html = '';
      if (feature('wishlist') && Shop.wishlist) {
        const on = Shop.wishlist.has(product.id);
        html += '<button type="button" class="pdp-toggle' + (on ? ' is-active' : '') + '" data-wishlist-toggle="' + esc(product.id) + '" aria-pressed="' + on + '"' +
          ' data-label-on="' + te('Saved to wishlist') + '" data-label-off="' + te('Add to wishlist') + '">' + icon(on ? 'heart-filled' : 'heart', 18) +
          '<span data-toggle-label>' + te(on ? 'Saved to wishlist' : 'Add to wishlist') + '</span></button>';
      }
      if (feature('compare') && Shop.compare) {
        const on = Shop.compare.has(product.id);
        html += '<button type="button" class="pdp-toggle' + (on ? ' is-active' : '') + '" data-compare-toggle="' + esc(product.id) + '" aria-pressed="' + on + '"' +
          ' data-label-on="' + te('Added to compare') + '" data-label-off="' + te('Compare') + '">' + icon('compare', 18) +
          '<span data-toggle-label>' + te(on ? 'Added to compare' : 'Compare') + '</span></button>';
      }
      return html ? '<div class="pdp-toggles">' + html + '</div>' : '';
    }

    function infoHTML() {
      let html = '<header class="pdp__head">';
      if (product.brand) {
        html += '<p class="pdp__brand"><a class="pdp__brand-link" href="' + esc(url('shop.html', { brand: product.brand })) + '">' + C.bdi(esc(product.brand)) + '</a></p>';
      }
      html += '<h1 class="pdp__title">' + C.bdi(esc(product.name)) + '</h1>';
      if (reviewsOn) html += '<div data-pdp-rating></div>';
      html += '</header><div class="pdp__pricing"><div class="pdp__price" data-pdp-price></div>' + taxNote() + '</div>';
      if (product.short) html += '<p class="pdp__short" dir="auto">' + esc(product.short) + '</p>';

      if (colors.length) {
        html += '<div class="pdp-field" data-pdp-colors><p class="pdp-field__label">' + te('Colour') + ': <span class="pdp-field__value" data-color-value dir="auto">' + esc(state.color) + '</span></p>' +
          C.swatches(product, state.color) + '</div>';
      }
      html += optionsHTML();
      html += '<div class="pdp__stock">' + C.stockNote(product) + '</div>';
      html += buyHTML() + togglesHTML() + perksHTML() + '<div class="pdp__foot">' + shareHTML() + metaHTML() + '</div>';
      return html;
    }

    /* ======================================================================
       Put the top of the page on the screen
       ====================================================================== */
    if (crumbsBox) {
      crumbsBox.innerHTML = C.breadcrumbs([
        { label: T('Home'), href: url('index.html') },
        category ? { label: T(category.name), href: url('shop.html', { category: category.slug }) } : { label: T('Shop'), href: url('shop.html') },
        { label: product.name }
      ]);
    }
    root.innerHTML = '<article class="pdp' + (soldOut ? ' is-sold-out' : '') + '" data-product-id="' + esc(product.id) + '">' +
      '<div class="pdp__media">' + galleryHTML() + '</div>' +
      '<div class="pdp__info">' + infoHTML() + '</div></article>';

    if (stickyBox && !soldOut) {
      const first = images()[0];
      stickyBox.innerHTML = '<div class="pdp-sticky" data-pdp-sticky role="region" aria-label="' + te('Add to cart') + '">' +
        '<div class="container pdp-sticky__inner">' +
        (first ? '<img class="pdp-sticky__img" data-sticky-img src="' + esc(first) + '" alt="" width="48" height="48">' : '') +
        '<div class="pdp-sticky__text"><span class="pdp-sticky__name" dir="auto">' + esc(product.name) + '</span>' +
        '<div class="pdp-sticky__price" data-pdp-price-mini></div></div>' +
        '<button type="button" class="btn btn--primary pdp-sticky__add" data-add-to-cart="' + esc(product.id) + '" data-pdp-add>' +
        icon('bag', 18) + '<span>' + te('Add to cart') + '</span></button></div></div>';
    }

    /* ---- gallery behaviour ------------------------------------------------ */
    const galleryEl = qs('[data-gallery]', root);
    const track = qs('[data-gallery-track]', root);
    const gallery = track ? snapper(track, (i) => {
      qsa('[data-gallery-thumb]', root).forEach((b, n) => {
        if (n === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
      });
      qsa('[data-gallery-zoom]', root).forEach((b, n) => { b.tabIndex = n === i ? 0 : -1; });
      const count = qs('[data-gallery-count]', root);
      if (count) count.textContent = String(i + 1);
    }) : null;

    function refreshPictures() {
      const list = images();
      qsa('[data-gallery-zoom] img', root).forEach((img, i) => {
        if (list[i]) img.src = list[i];
        img.alt = altFor(i, list.length);
      });
      qsa('[data-gallery-thumb] img', root).forEach((img, i) => { if (list[i]) img.src = list[i]; });
      const mini = qs('[data-sticky-img]', stickyBox || document);
      if (mini && list[0]) mini.src = list[0];
    }

    function openLightbox(start) {
      const list = images();
      if (!list.length) return;
      const many = list.length > 1;
      let html = '<div class="lightbox"><div class="lightbox__stage"><div class="lightbox__track" data-lightbox-track>' +
        list.map((src, i) => '<div class="lightbox__slide"><img src="' + esc(src) + '" alt="' + esc(altFor(i, list.length)) + '" width="1000" height="1000" decoding="async"></div>').join('') +
        '</div>';
      if (many) {
        html += '<button type="button" class="pdp-gallery__nav pdp-gallery__nav--prev lightbox__nav" data-lightbox-prev aria-label="' + te('Previous picture') + '">' + icon('chevron-left', 22) + '</button>' +
          '<button type="button" class="pdp-gallery__nav pdp-gallery__nav--next lightbox__nav" data-lightbox-next aria-label="' + te('Next picture') + '">' + icon('chevron-right', 22) + '</button>';
      }
      html += '</div>';
      if (many) {
        html += '<div class="lightbox__bar"><p class="lightbox__count" aria-live="polite"><span data-lightbox-count>1</span> / ' + list.length + '</p>' +
          '<div class="lightbox__thumbs" role="group" aria-label="' + te('Pictures of {name}', { name: product.name }) + '">' +
          list.map((src, i) => '<button type="button" class="pdp-gallery__thumb" data-lightbox-thumb="' + i + '" aria-label="' + te('Show picture {n}', { n: i + 1 }) + '">' +
            '<img src="' + esc(src) + '" alt="" width="64" height="64"></button>').join('') + '</div></div>';
      }
      html += '</div>';

      const modal = Shop.ui.modal({ title: product.name, content: html, size: 'lg', className: 'modal--lightbox' });
      if (!modal || !modal.body) return;
      const box = modal.body;
      const bigTrack = qs('[data-lightbox-track]', box);
      const mark = (i) => {
        qsa('[data-lightbox-thumb]', box).forEach((b, n) => {
          if (n === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
        });
        const count = qs('[data-lightbox-count]', box);
        if (count) count.textContent = String(i + 1);
      };
      const big = snapper(bigTrack, mark);
      mark(0);
      if (start > 0) big.go(start, true);

      box.addEventListener('click', (e) => {
        const thumb = e.target.closest('[data-lightbox-thumb]');
        if (thumb) { big.go(Number(thumb.getAttribute('data-lightbox-thumb')) || 0); return; }
        if (e.target.closest('[data-lightbox-prev]')) big.prev();
        else if (e.target.closest('[data-lightbox-next]')) big.next();
      });
      modal.el.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        const rtl = getComputedStyle(bigTrack).direction === 'rtl';
        const forward = (e.key === 'ArrowRight') !== rtl;
        e.preventDefault();
        if (forward) big.next(); else big.prev();
      });
    }

    if (galleryEl && gallery) {
      galleryEl.addEventListener('click', (e) => {
        const thumb = e.target.closest('[data-gallery-thumb]');
        if (thumb) { gallery.go(Number(thumb.getAttribute('data-gallery-thumb')) || 0); return; }
        if (e.target.closest('[data-gallery-prev]')) { gallery.prev(); return; }
        if (e.target.closest('[data-gallery-next]')) { gallery.next(); return; }
        const zoom = e.target.closest('[data-gallery-zoom]');
        if (zoom) openLightbox(Number(zoom.getAttribute('data-gallery-zoom')) || 0);
      });
      // Arrow keys move along the small pictures.
      galleryEl.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
        const thumb = e.target.closest('[data-gallery-thumb]');
        if (!thumb) return;
        const list = qsa('[data-gallery-thumb]', root);
        const rtl = getComputedStyle(galleryEl).direction === 'rtl';
        let step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
        if (rtl && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) step = -step;
        const next = list[(list.indexOf(thumb) + step + list.length) % list.length];
        e.preventDefault();
        next.focus();
        gallery.go(list.indexOf(next));
      });
    }

    /* ---- price, cart buttons, address bar ---------------------------------- */
    const shareUrl = () => window.location.href.split('#')[0];

    function syncUrl() {
      const patch = {};
      if (colors.length) patch.color = state.color === colors[0].name ? null : state.color;
      options.forEach((opt) => {
        patch['opt_' + opt.name] = state.options[opt.name] === String(opt.values[0]) ? null : state.options[opt.name];
      });
      setParams(patch, { replace: true });
      refreshShare();
    }

    function refreshShare() {
      const link = shareUrl();
      const text = T('{name} at {store}', { name: product.name, store: (cfg.store && cfg.store.name) || '' }).replace(/\s+at\s*$/, '');
      const wa = qs('[data-share="whatsapp"]', root);
      if (wa) wa.href = 'https://wa.me/?text=' + encodeURIComponent(text + ' ' + link);
      const mail = qs('[data-share="email"]', root);
      if (mail) mail.href = 'mailto:?subject=' + encodeURIComponent(text) + '&body=' + encodeURIComponent(text + '\n' + link);
    }

    function refreshPrice() {
      const html = C.price(product, chosen());
      const main = qs('[data-pdp-price]', root);
      if (main) main.innerHTML = html;
      const mini = qs('[data-pdp-price-mini]', stickyBox || document);
      if (mini) mini.innerHTML = html;

      const free = qs('[data-pdp-freeship]', root);
      if (free) {
        const threshold = num(cfg.shipping && cfg.shipping.freeThreshold, 0);
        const lineTotal = priceNow().price * state.qty;
        if (threshold > 0 && !soldOut && lineTotal >= threshold) {
          free.innerHTML = '<span class="pdp-perk__yes">' + icon('check', 16) + te('This order gets free delivery') + '</span>';
        } else if (threshold > 0) {
          free.innerHTML = te('Free delivery on orders over {amount}', { amount: '\u0001' }).replace('\u0001', C.ltr(money(threshold)));
        } else {
          free.textContent = T('Delivery');
        }
      }
    }

    function refreshButtons() {
      const json = JSON.stringify(chosen());
      qsa('[data-pdp-add]').forEach((b) => {
        b.setAttribute('data-qty', String(state.qty));
        b.setAttribute('data-options', json);
      });
    }

    // Stock is shared with what is already in the cart, so the stepper stops at what is left.
    function refreshLimits() {
      const input = qs('[data-pdp-qty]', root);
      if (!input) return;
      const have = inCart();
      const room = Math.max(1, stock - have);
      input.max = String(room);
      if (state.qty > room) { state.qty = room; input.value = String(room); }
      const stepper = input.closest('[data-qty]');
      if (stepper && Shop.ui.qty) { const ctl = Shop.ui.qty(stepper); if (ctl) ctl.refresh(); }
      const hint = qs('[data-pdp-incart]', root);
      if (hint) {
        hint.hidden = have <= 0;
        hint.textContent = have <= 0 ? '' : (have >= stock
          ? T('You have {n} in your cart. That is all we have in stock.', { n: have })
          : T('You have {n} in your cart.', { n: have }));
      }
      refreshButtons();
    }

    function refreshAll() {
      refreshPrice();
      refreshButtons();
      syncUrl();
    }

    root.addEventListener('swatch:change', (e) => {
      if (!e.detail || !e.detail.name) return;
      state.color = e.detail.name;
      const label = qs('[data-color-value]', root);
      if (label) label.textContent = state.color;
      refreshPictures();
      refreshAll();
    });

    root.addEventListener('change', (e) => {
      const field = e.target.closest('[data-option]');
      if (field && e.target.type === 'radio') {
        state.options[field.getAttribute('data-option')] = e.target.value;
        const label = qs('[data-option-value]', field);
        if (label) label.textContent = e.target.value;
        refreshAll();
        return;
      }
      if (e.target.matches('[data-pdp-qty]')) {
        const max = Math.max(1, num(e.target.max, stock));
        state.qty = Math.max(1, Math.min(max, Math.round(num(e.target.value, 1))));
        refreshPrice();
        refreshButtons();
      }
    });

    function gotoTab(key) {
      const tabsEl = qs('[data-tabs]', tabsBox || document);
      if (!tabsEl) return;
      const ctl = Shop.ui.tabs(tabsEl);
      if (ctl) ctl.select(key);
      tabsEl.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' });
      const tab = qs('[data-tab="' + key + '"]', tabsEl);
      if (tab) { try { tab.focus({ preventScroll: true }); } catch (err) { /* older browsers */ } }
    }

    document.addEventListener('click', (e) => {
      const jump = e.target.closest('[data-goto-tab]');
      if (jump) { e.preventDefault(); gotoTab(jump.getAttribute('data-goto-tab')); return; }

      if (e.target.closest('[data-buy-now]')) {
        const result = Shop.cart.add(product.id, state.qty, chosen()) || {};
        // "line" is set when the cart already holds every piece we have: checkout can still go ahead.
        if (result.ok || result.line) { window.location.href = url('checkout.html'); return; }
        Shop.ui.toast(result.message || T('This could not be added to your cart.'), { type: 'error' });
        return;
      }

      const share = e.target.closest('[data-share]');
      if (!share) return;
      const kind = share.getAttribute('data-share');
      if (kind === 'copy') {
        Shop.ui.copy(shareUrl()).then((ok) => {
          Shop.ui.toast(ok ? T('Link copied') : T('Could not copy. Please copy the address from the address bar.'), { type: ok ? 'success' : 'error' });
        });
      } else if (kind === 'native') {
        try {
          const done = navigator.share({ title: product.name, text: product.short || product.name, url: shareUrl() });
          if (done && done.catch) done.catch(() => {});       // the visitor closed the share sheet
        } catch (err) { /* not available after all */ }
      }
    });

    const notifyForm = qs('[data-notify-form]', root);
    if (notifyForm) {
      Shop.forms.bind(notifyForm, (data) => Shop.newsletter.subscribe(data.email).then((res) => {
        if (!res || !res.ok) {
          Shop.ui.toast((res && res.message) || T('Something went wrong. Please try again.'), { type: 'error' });
          return;
        }
        Shop.ui.toast(T('Thank you. We will email {email} when {name} is back in stock.', { email: data.email, name: product.name }), { type: 'success' });
        notifyForm.reset();
        Shop.analytics.track('notify_me', { id: product.id, name: product.name });
      }));
    }

    /* ---- phone: bar with "Add to cart" once the main button is out of sight ---- */
    const sticky = qs('[data-pdp-sticky]', stickyBox || document);
    const buyBox = qs('[data-pdp-buy]', root);
    if (sticky && buyBox && 'IntersectionObserver' in window) {
      const header = qs('.site-header-wrap');
      const top = header ? Math.round(header.getBoundingClientRect().height) : 0;
      // The compare bar (when there is one) also sits at the bottom: this bar goes above it.
      const place = () => {
        const bar = qs('[data-compare-bar]');
        const lift = bar ? Math.round(bar.getBoundingClientRect().height) : 0;
        sticky.style.setProperty('--pdp-lift', lift + 'px');
        document.body.style.setProperty('--pdp-sticky-space', (Math.round(sticky.getBoundingClientRect().height) + lift) + 'px');
      };
      const showSticky = (on) => {
        if (on) place();
        sticky.classList.toggle('is-visible', on);
        document.body.classList.toggle('has-pdp-sticky', on);
      };
      Shop.on('compare:change', () => requestAnimationFrame(place));
      new IntersectionObserver((entries) => {
        const entry = entries[entries.length - 1];
        showSticky(!entry.isIntersecting && entry.boundingClientRect.top < top + 1);
      }, { rootMargin: '-' + top + 'px 0px 0px 0px' }).observe(buyBox);
    }

    /* ======================================================================
       Reviews
       ====================================================================== */
    function reviewStats() {
      const rows = Shop.reviews.list(product.id, { sort: state.sort }) || [];
      const s = Shop.reviews.summary(product.id) || {};
      const listed = Math.max(0, Math.round(num(product.reviewCount, 0)));
      let count = Math.max(0, Math.round(num(s.count, 0)));
      let avg = num(s.avg, 0);
      let dist = s.dist || null;
      // The written reviews can be a small sample of what the product lists
      // ("128 reviews"). The larger number is the headline, with the product's rating.
      if (count < listed) {
        count = listed + rows.filter((r) => r.mine).length;
        avg = num(product.rating, avg);
        dist = null;
      }
      if (!dist) {
        dist = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
        rows.forEach((r) => { const k = Math.min(5, Math.max(1, Math.round(num(r.rating, 0)))); dist[k] += 1; });
      }
      return { rows, count, avg: Math.round(avg * 10) / 10, dist };
    }

    const countText = (n) => (n === 1 ? T('1 review') : T('{n} reviews', { n }));

    function ratingLinkHTML(stats) {
      if (!stats.count) {
        return '<p class="pdp__rating"><a class="link" href="#reviews" data-goto-tab="reviews">' + te('Be the first to review this product') + '</a></p>';
      }
      return '<p class="pdp__rating"><a class="pdp__rating-link" href="#reviews" data-goto-tab="reviews">' + Shop.ui.stars(stats.avg, { size: 18 }) +
        '<span class="pdp__rating-avg" aria-hidden="true">' + esc(stats.avg.toFixed(1)) + '</span>' +
        '<span class="pdp__rating-count">' + esc(countText(stats.count)) + '</span></a></p>';
    }

    function reviewSummaryHTML(stats) {
      if (!stats.count) {
        return '<div class="reviews__summary"><p class="reviews__none">' + te('No reviews yet.') + '</p>' +
          '<p class="text-muted">' + te('Have you bought this? Tell others what you think.') + '</p></div>';
      }
      const total = [5, 4, 3, 2, 1].reduce((n, k) => n + num(stats.dist[k], 0), 0);
      let html = '<div class="reviews__summary"><div class="reviews__score">' +
        '<span class="reviews__avg">' + esc(stats.avg.toFixed(1)) + '</span>' +
        '<div>' + Shop.ui.stars(stats.avg, { size: 20 }) + '<p class="reviews__based">' + te('Based on {count}', { count: countText(stats.count) }) + '</p></div></div>';
      if (total > 0) {
        html += '<ul class="reviews__bars list-plain">' + [5, 4, 3, 2, 1].map((k) => {
          const pct = Math.round((num(stats.dist[k], 0) / total) * 100);
          return '<li class="reviews__bar"><span class="reviews__bar-label">' + te(k === 1 ? '{n} star' : '{n} stars', { n: k }) + '</span>' +
            '<span class="progress" style="--value: ' + pct + '%" aria-hidden="true"></span>' +
            '<span class="reviews__bar-pct">' + pct + '%</span></li>';
        }).join('') + '</ul>';
      }
      return html + '</div>';
    }

    function reviewItemHTML(r) {
      const name = r.name || T('Customer');
      let avatar = '';
      try { avatar = Shop.art.avatar(name); } catch (e) { avatar = ''; }
      return '<li class="review"><div class="review__head">' +
        (avatar ? '<img class="avatar" src="' + esc(avatar) + '" alt="" width="40" height="40" loading="lazy">' : '') +
        '<div class="review__who"><p class="review__name">' + C.bdi(esc(name)) +
        (r.verified ? ' <span class="badge badge--success">' + icon('check', 12) + te('Verified buyer') + '</span>' : '') +
        (r.mine ? ' <span class="badge badge--info">' + te('Your review') + '</span>' : '') + '</p>' +
        (r.date ? '<p class="review__date"><time datetime="' + esc(r.date) + '">' + esc(formatDate(r.date)) + '</time></p>' : '') + '</div>' +
        '<div class="review__stars">' + Shop.ui.stars(r.rating, { size: 16 }) + '</div></div>' +
        (r.title ? '<h4 class="review__title" dir="auto">' + esc(r.title) + '</h4>' : '') +
        '<p class="review__body" dir="auto">' + esc(r.body || '') + '</p></li>';
    }

    function reviewListHTML(stats) {
      const rows = stats.rows;
      if (!rows.length) {
        return stats.count
          ? '<p class="reviews__empty">' + te('No written reviews yet. Be the first to write one.') + '</p>'
          : '';
      }
      const shown = rows.slice(0, state.shown);
      const left = rows.length - shown.length;
      const heading = rows.length < stats.count
        ? (rows.length === 1 ? T('Showing 1 recent review') : T('Showing {n} recent reviews', { n: rows.length }))
        : countText(rows.length);
      const sorts = [['newest', T('Newest')], ['highest', T('Highest rated')], ['lowest', T('Lowest rated')]];
      return '<div class="reviews__toolbar"><h3 class="reviews__heading">' + esc(heading) + '</h3>' +
        '<label class="reviews__sort"><span>' + te('Sort by') + '</span>' +
        '<select class="select select--sm" data-reviews-sort>' + sorts.map((s) =>
          '<option value="' + s[0] + '"' + (s[0] === state.sort ? ' selected' : '') + '>' + esc(s[1]) + '</option>').join('') + '</select></label></div>' +
        '<ul class="reviews__items list-plain">' + shown.map(reviewItemHTML).join('') + '</ul>' +
        (left > 0 ? '<button type="button" class="btn btn--outline reviews__more" data-reviews-more>' +
          esc(left === 1 ? T('Show 1 more review') : T('Show more reviews ({n} left)', { n: left })) + '</button>' : '');
    }

    function reviewFormHTML() {
      if (!Shop.reviews.canReview(product.id)) {
        return '<div class="alert alert--success" role="status">' + icon('check-circle', 20) +
          '<p class="alert__title">' + te('Thank you for your review') + '</p>' +
          '<p>' + te('You have already reviewed this product. It is shown in the list above.') + '</p></div>';
      }
      const user = Shop.auth && Shop.auth.user ? Shop.auth.user() : null;
      const words = [T('Poor'), T('Fair'), T('Good'), T('Very good'), T('Excellent')];
      return '<form class="form review-form" data-review-form novalidate>' +
        '<h3 class="review-form__title" id="review-form-title">' + te('Write a review') + '</h3>' +
        '<div class="form-field form-field--required"><span class="form-label" id="review-rating-label">' + te('Your rating') + '</span>' +
        '<div class="star-picker" role="radiogroup" aria-labelledby="review-rating-label" data-star-picker>' +
        [1, 2, 3, 4, 5].map((n) =>
          '<label class="star-picker__star" data-star="' + n + '" title="' + esc(words[n - 1]) + '">' +
          '<input type="radio" name="rating" value="' + n + '"' + (n === 1 ? ' data-rules="required" data-msg="' + te('Please choose a star rating') + '"' : '') + '>' +
          icon('star', 30) + '<span class="u-sr-only">' + esc((n === 1 ? T('1 star') : T('{n} stars', { n })) + ' - ' + words[n - 1]) + '</span></label>').join('') +
        '</div><p class="form-hint" data-star-text>' + te('Choose 1 to 5 stars') + '</p></div>' +
        '<div class="form-row">' +
        '<div class="form-field"><label for="review-title">' + te('Title') + ' <span class="text-muted">(' + te('optional') + ')</span></label>' +
        '<input class="input" id="review-title" name="title" type="text" maxlength="120" data-rules="max:120" autocomplete="off"></div>' +
        '<div class="form-field form-field--required"><label for="review-name">' + te('Your name') + '</label>' +
        '<input class="input" id="review-name" name="name" type="text" maxlength="60" data-rules="required|max:60" autocomplete="name" value="' + esc(user && user.name ? user.name : '') + '">' +
        '<p class="form-hint">' + te('Shown next to your review.') + '</p></div></div>' +
        '<div class="form-field form-field--required"><label for="review-body">' + te('Your review') + '</label>' +
        '<textarea class="textarea" id="review-body" name="body" rows="5" maxlength="2000" data-rules="required|min:10|max:2000"></textarea>' +
        '<p class="form-hint">' + te('What did you like or not like? How do you use it?') + '</p></div>' +
        '<div class="form-actions"><button type="submit" class="btn btn--primary">' + te('Submit review') + '</button></div></form>';
    }

    function paintStars(picker, value) {
      qsa('[data-star]', picker).forEach((star) => {
        star.classList.toggle('is-on', Number(star.getAttribute('data-star')) <= value);
      });
    }

    function wireReviewForm(box) {
      const form = qs('[data-review-form]', box);
      if (!form) return;
      const picker = qs('[data-star-picker]', form);
      const text = qs('[data-star-text]', form);
      const words = [T('Poor'), T('Fair'), T('Good'), T('Very good'), T('Excellent')];
      const picked = () => { const on = qs('input:checked', picker); return on ? Number(on.value) : 0; };
      const say = (value) => {
        if (text) text.textContent = value ? T('{n} out of 5', { n: value }) + ' - ' + words[value - 1] : T('Choose 1 to 5 stars');
      };
      picker.addEventListener('change', () => { paintStars(picker, picked()); say(picked()); });
      picker.addEventListener('mouseover', (e) => {
        const star = e.target.closest('[data-star]');
        if (star) paintStars(picker, Number(star.getAttribute('data-star')));
      });
      picker.addEventListener('mouseleave', () => paintStars(picker, picked()));

      Shop.forms.bind(form, (data) => Shop.reviews.add(product.id, {
        rating: Number(data.rating), title: data.title, body: data.body, name: data.name
      }).then((res) => {
        if (res && res.ok) {
          Shop.ui.toast(res.message || T('Thank you! Your review has been added.'), { type: 'success' });
          Shop.analytics.track('review_add', { id: product.id, rating: Number(data.rating) });
          return;
        }
        Shop.ui.toast((res && res.message) || T('Your review could not be saved. Please try again.'), { type: 'error' });
      }));
    }

    function renderReviews(part) {
      if (!reviewsOn) return;
      const stats = reviewStats();
      const ratingBox = qs('[data-pdp-rating]', root);
      if (ratingBox) ratingBox.innerHTML = ratingLinkHTML(stats);
      const tabLabel = qs('[data-reviews-count]', tabsBox || document);
      if (tabLabel) tabLabel.textContent = stats.count ? ' (' + stats.count + ')' : '';

      const summaryBox = qs('[data-reviews-summary]', tabsBox || document);
      const listBox = qs('[data-reviews-list]', tabsBox || document);
      const formBox = qs('[data-reviews-form]', tabsBox || document);
      if (summaryBox && part !== 'list') {
        summaryBox.innerHTML = reviewSummaryHTML(stats) +
          (Shop.reviews.canReview(product.id)
            ? '<button type="button" class="btn btn--outline btn--block" data-reviews-write>' + icon('edit', 18) + '<span>' + te('Write a review') + '</span></button>'
            : '');
      }
      if (listBox) listBox.innerHTML = reviewListHTML(stats);
      if (formBox && part !== 'list') {
        formBox.innerHTML = reviewFormHTML();
        wireReviewForm(formBox);
      }
    }

    /* ======================================================================
       Tabs
       ====================================================================== */
    function descriptionHTML() {
      const paragraphs = String(product.description || product.short || '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
      const features = (Array.isArray(product.features) ? product.features : []).filter(Boolean);
      let html = '<div class="pdp-desc"><div class="prose">' +
        (paragraphs.length ? paragraphs.map((p) => '<p dir="auto">' + esc(p) + '</p>').join('') : '<p>' + te('No description yet.') + '</p>') + '</div>';
      if (features.length) {
        html += '<div class="pdp-features"><h3 class="pdp-features__title">' + te('Highlights') + '</h3><ul class="pdp-features__list list-plain">' +
          features.map((f) => '<li>' + icon('check', 18) + '<span>' + C.bdi(esc(f)) + '</span></li>').join('') + '</ul></div>';
      }
      return html + '</div>';
    }

    function specsHTML() {
      const specs = product.specs && typeof product.specs === 'object' ? product.specs : {};
      const rows = Object.keys(specs).filter((k) => specs[k] != null && specs[k] !== '').map((k) => [T(k), String(specs[k])]);
      if (product.brand) rows.push([T('Brand'), product.brand]);
      if (product.sku) rows.push([T('SKU'), product.sku]);
      if (!rows.length) return '<p class="text-muted">' + te('No specifications for this product.') + '</p>';
      return '<dl class="kv pdp-specs">' + rows.map((r) => '<dt>' + esc(r[0]) + '</dt><dd>' + C.bdi(esc(r[1])) + '</dd>').join('') + '</dl>';
    }

    function deliveryHTML() {
      const methods = methodsOf();
      const shipping = cfg.shipping || {};
      const threshold = num(shipping.freeThreshold, 0);
      const freeOver = methods.filter((m) => m.freeOverThreshold).map((m) => T(m.name));
      let html = '<div class="pdp-delivery"><div class="pdp-delivery__col"><h3 class="pdp-delivery__title">' + icon('truck', 20) + te('Delivery') + '</h3>';
      if (methods.length) {
        html += '<div class="table-wrap"><table class="table"><thead><tr><th scope="col">' + te('Method') + '</th><th scope="col">' + te('Arrives') + '</th>' +
          '<th scope="col" class="u-text-end">' + te('Price') + '</th></tr></thead><tbody>' + methods.map((m) =>
            '<tr><th scope="row">' + esc(T(m.name)) + '</th><td>' + esc(m.eta ? T(m.eta) : '') + '</td><td class="u-text-end">' +
            (num(m.price, 0) > 0 ? money(m.price) : te('Free')) + '</td></tr>').join('') + '</tbody></table></div>';
      }
      if (threshold > 0 && freeOver.length) {
        html += '<p class="pdp-delivery__note">' + te('{method} is free on orders over {amount}.', { method: '\u0002', amount: '\u0001' })
          .replace('\u0002', esc(freeOver.join(', '))).replace('\u0001', '<strong>' + C.ltr(money(threshold)) + '</strong>') + '</p>';
      }
      const countries = (Array.isArray(shipping.countries) ? shipping.countries : []).filter(Boolean);
      if (countries.length) {
        html += '<p class="pdp-delivery__note">' + te('We deliver to: {countries}.', { countries: countries.map((c) => T(c)).join(', ') }) + '</p>';
      }
      html += '</div><div class="pdp-delivery__col"><h3 class="pdp-delivery__title">' + icon('refresh', 20) + te('Returns') + '</h3>' +
        '<p class="pdp-delivery__lead">' + esc(returnsLine()) + '</p>';
      // Questions from the FAQ list (data/content.js) whose group is about returns. As on the FAQ page,
      // {returnDays}, {refundDays} and {damageDays} in the text are filled in from the settings.
      const faqs = (Array.isArray(Shop.data.faqs) ? Shop.data.faqs : []).filter((f) => f && f.q && f.a && /return|refund/i.test(String(f.group))).slice(0, 4);
      if (faqs.length) {
        const store = cfg.store || {};
        const facts = {
          storeName: store.name || '', email: store.email || '', phone: store.phone || '',
          returnDays: Shop.util.get(cfg, 'returns.days', 30),
          refundDays: Shop.util.get(cfg, 'returns.refundDays', 5),
          damageDays: Shop.util.get(cfg, 'returns.damageDays', 7)
        };
        const say = (text) => esc(Shop.util.fill(T(text), facts));
        html += '<div class="accordion" data-accordion>' + faqs.map((f) =>
          '<div class="accordion__item"><button type="button" class="accordion__trigger">' + C.bdi(say(f.q)) + '</button>' +
          '<div class="accordion__panel"><p dir="auto">' + say(f.a) + '</p></div></div>').join('') + '</div>';
      }
      html += '<p class="pdp-delivery__more"><a class="link" href="' + esc(url('shipping-returns.html')) + '">' + te('Read the full delivery and returns policy') + '</a></p></div></div>';
      return html;
    }

    if (tabsBox && tabsSection) {
      let html = '<div class="tabs" data-tabs data-tabs-hash><div class="tabs__list" role="tablist" aria-label="' + te('Product information') + '">' +
        '<button type="button" class="tabs__tab" role="tab" data-tab="description">' + te('Description') + '</button>' +
        '<button type="button" class="tabs__tab" role="tab" data-tab="specs">' + te('Specifications') + '</button>' +
        '<button type="button" class="tabs__tab" role="tab" data-tab="delivery">' + te('Delivery & returns') + '</button>' +
        (reviewsOn ? '<button type="button" class="tabs__tab" role="tab" data-tab="reviews">' + te('Reviews') + '<span data-reviews-count></span></button>' : '') +
        '</div>' +
        '<div class="tabs__panel" role="tabpanel">' + descriptionHTML() + '</div>' +
        '<div class="tabs__panel" role="tabpanel">' + specsHTML() + '</div>' +
        '<div class="tabs__panel" role="tabpanel">' + deliveryHTML() + '</div>';
      if (reviewsOn) {
        html += '<div class="tabs__panel" role="tabpanel"><div class="reviews">' +
          '<div class="reviews__side" data-reviews-summary></div>' +
          '<div class="reviews__main"><div data-reviews-list></div><div class="reviews__form" data-reviews-form></div></div></div></div>';
      }
      tabsBox.innerHTML = html + '</div>';
      tabsSection.hidden = false;
      const tabsEl = qs('[data-tabs]', tabsBox);
      Shop.ui.tabs(tabsEl);

      tabsBox.addEventListener('change', (e) => {
        if (!e.target.matches('[data-reviews-sort]')) return;
        state.sort = e.target.value;
        state.shown = SETTINGS.reviewsPerStep;
        renderReviews('list');
        const select = qs('[data-reviews-sort]', tabsBox);
        if (select) select.focus();
      });
      tabsBox.addEventListener('click', (e) => {
        if (e.target.closest('[data-reviews-more]')) {
          const before = state.shown;
          state.shown += SETTINGS.reviewsPerStep;
          renderReviews('list');
          // Keyboard users carry on from the first review that was just added.
          const next = qsa('.review', tabsBox)[before];
          if (next) { next.tabIndex = -1; try { next.focus({ preventScroll: true }); } catch (err) { next.focus(); } }
          return;
        }
        if (e.target.closest('[data-reviews-write]')) {
          const form = qs('[data-review-form]', tabsBox);
          if (!form) return;
          form.scrollIntoView({ block: 'center', behavior: reducedMotion() ? 'auto' : 'smooth' });
          const first = qs('input[name="rating"]', form);
          if (first) { try { first.focus({ preventScroll: true }); } catch (err) { first.focus(); } }
        }
      });

      // Opened with #reviews (or another tab) in the address: bring the tabs into view.
      let hash = '';
      try { hash = decodeURIComponent(window.location.hash.slice(1)); } catch (err) { hash = ''; }
      if (hash && qs('[data-tab="' + hash.replace(/[^a-z0-9_-]/gi, '') + '"]', tabsEl)) {
        setTimeout(() => tabsEl.scrollIntoView({ block: 'start' }), 60);
      }
    }

    renderReviews();
    Shop.on('reviews:change', () => renderReviews());

    /* ======================================================================
       More products
       ====================================================================== */
    function rowHTML(title, list, link) {
      return C.sectionHead(Object.assign({ title }, link || {})) +
        '<div class="carousel pdp-row" data-carousel data-per-view="4" data-label="' + esc(title) + '"><div class="carousel__track">' +
        list.map((p) => C.productCard(p)).join('') + '</div></div>';
    }

    const related = Shop.catalog.related(product.id, SETTINGS.relatedCount);
    if (related.length && relatedSection && relatedBox) {
      relatedBox.innerHTML = rowHTML(T('You may also like'), related,
        category ? { linkLabel: T('See all'), linkHref: url('shop.html', { category: category.slug }) } : null);
      relatedSection.hidden = false;
    }

    // Read the list first, then remember this product, so it is not shown to itself.
    const recent = Shop.recent ? Shop.recent.items(SETTINGS.recentCount, product.id) : [];
    if (recent.length && recentSection && recentBox) {
      recentBox.innerHTML = rowHTML(T('Recently viewed'), recent);
      recentSection.hidden = false;
    }
    if (Shop.recent) Shop.recent.push(product.id);

    /* ======================================================================
       First paint of the changing parts, then keep them fresh
       ====================================================================== */
    refreshPrice();
    refreshLimits();
    refreshShare();
    Shop.on('cart:change', refreshLimits);
    if (C.sync) C.sync(document);

    const photo = (Array.isArray(product.images) ? product.images : []).find((src) => src && !/^data:/i.test(src));
    Shop.seo.set({
      title: product.name,
      description: product.short || String(product.description || '').split(/\n/)[0],
      image: photo || '',
      canonical: url('product.html', { id: product.slug || product.id }),
      jsonLd: Shop.seo.productJsonLd(product)
    });

    const price = priceNow();
    Shop.analytics.track('view_item', {
      id: product.id, name: product.name, brand: product.brand || '', category: product.category || '',
      price: price.price, currency: (cfg.currency && cfg.currency.base) || '', inStock: !soldOut
    });
  });
})();

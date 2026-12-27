/* ==========================================================================
   BRANDS PAGE  -  an A to Z list of every brand in the shop (brands.html).

   The brands are read from the products (the "brand" of each product in
   data/products.js), so a new brand shows up here by itself. Each brand gets
   a card with its initials, how many products it has, a few product pictures
   and a link to the shop page showing only that brand.

   With many brands the cards are grouped under letter headings; with only a
   few they are shown as one A to Z grid.

   Safe to change: the three numbers in SETTINGS below. The page heading and
   intro text are in brands.html.
   ========================================================================== */
(function () {
  'use strict';

  const SETTINGS = {
    thumbs: 4,            // product pictures on each card
    categories: 3,        // category names listed on each card
    groupFrom: 13         // from this many brands the list is split up by letter
  };

  Shop.ready(function () {
    const { esc, qs, url } = Shop.util;
    const t = (text, vars) => Shop.i18n.t(text, vars);
    const C = Shop.components;
    const catalog = Shop.catalog;

    const crumbsEl = qs('#brands-crumbs');
    const countEl = qs('#brands-count');
    const indexEl = qs('#brands-index');
    const listEl = qs('#brands-list');
    if (!listEl) return;

    if (crumbsEl) crumbsEl.innerHTML = C.breadcrumbs([{ label: t('Home'), href: url('index.html') }, { label: t('Brands') }]);

    const lang = Shop.i18n.lang();
    const brands = catalog.brands().slice().sort((a, b) => a.name.localeCompare(b.name, lang, { sensitivity: 'base' }));

    if (!brands.length) {
      if (indexEl) indexEl.hidden = true;
      listEl.innerHTML = C.emptyState({
        icon: 'tag',
        title: t('No brands yet'),
        text: t('Brands appear here as soon as products have one.'),
        ctaLabel: t('Browse all products'),
        ctaHref: url('shop.html')
      });
      Shop.seo.set({ title: t('Brands') });
      return;
    }

    // "Fjord Studio" -> "FS",  "Alder & Ash" -> "AA",  "Hearthline" -> "H"
    function initials(name) {
      const parts = String(name).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
      const first = (w) => Array.from(w)[0] || '';
      return (parts.length ? first(parts[0]) + (parts.length > 1 ? first(parts[1]) : '') : '?').toUpperCase();
    }

    // The letter a brand is filed under ("#" for names that start with a number or a sign).
    function letterOf(name) {
      const ch = (Array.from(String(name).trim())[0] || '').toUpperCase();
      return /\p{L}/u.test(ch) ? ch.normalize('NFD').charAt(0) : '#';
    }
    const anchor = (letter) => 'brands-' + (letter === '#' ? '0-9' : letter);

    const categoryName = (slug) => { const c = catalog.category(slug); return c ? t(c.name) : ''; };
    const itemsText = (n) => (n === 1 ? t('1 product') : t('{n} products', { n }));

    function card(brand, i, id) {
      const items = catalog.query({ brand: [brand.name], sort: 'bestselling', perPage: 'all' }).items;
      const href = url('shop.html', { brand: brand.name });

      // The categories this brand is found in, most products first.
      const tally = {};
      items.forEach((p) => { tally[p.category] = (tally[p.category] || 0) + 1; });
      const cats = Object.keys(tally).sort((a, b) => tally[b] - tally[a]).map(categoryName).filter(Boolean).slice(0, SETTINGS.categories);

      const shown = items.slice(0, SETTINGS.thumbs);
      const rest = items.length - shown.length;
      const thumbs = shown.map((p, n) => {
        const last = n === shown.length - 1 && rest > 0;
        return '<li><a class="brand-card__thumb" href="' + esc(last ? href : C.productUrl(p)) + '" title="' + esc(last ? t('See all from {brand}', { brand: brand.name }) : p.name) + '">' +
          C.productImage(p, { size: 200, className: 'brand-card__img', alt: last ? '' : p.name }) +
          (last ? '<span class="brand-card__more"><span aria-hidden="true">+' + rest + '</span><span class="u-sr-only">' +
            esc(t('{n} more from {brand}', { n: rest, brand: brand.name })) + '</span></span>' : '') +
          '</a></li>';
      }).join('');

      return '<article class="card brand-card"' + (id ? ' id="' + esc(id) + '"' : '') + '>' +
        '<div class="brand-card__top">' +
          '<span class="brand-card__mono brand-card__mono--' + ((i % 3) + 1) + '" aria-hidden="true">' + esc(initials(brand.name)) + '</span>' +
          '<div class="brand-card__title">' +
            '<h3 class="brand-card__name"><a href="' + esc(href) + '">' + esc(brand.name) + '</a></h3>' +
            '<p class="brand-card__meta">' + esc(itemsText(items.length)) + (cats.length ? ' <span aria-hidden="true">&middot;</span> ' + esc(cats.join(', ')) : '') + '</p>' +
          '</div>' +
        '</div>' +
        (thumbs ? '<ul class="brand-card__thumbs list-plain" style="--thumbs: ' + SETTINGS.thumbs + '">' + thumbs + '</ul>' : '') +
        '<a class="section__link brand-card__link" href="' + esc(href) + '" aria-label="' + esc(t('Shop {brand}', { brand: brand.name })) + '">' +
          '<span>' + esc(t('Shop the brand')) + '</span>' + Shop.icon('arrow-right', 16) + '</a>' +
        '</article>';
    }

    /* ---- Group the brands by first letter ---------------------------------- */

    const groups = {};
    const letters = [];
    brands.forEach((b) => {
      const l = letterOf(b.name);
      if (!groups[l]) { groups[l] = []; letters.push(l); }
      groups[l].push(b);
    });

    /* ---- The A to Z strip ---------------------------------------------------- */

    if (indexEl) {
      const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
      const extra = letters.filter((l) => alphabet.indexOf(l) < 0);            // "#" and letters outside A-Z
      indexEl.innerHTML = '<ul class="brands-index__list list-plain">' + alphabet.concat(extra).map((l) =>
        '<li>' + (groups[l]
          ? '<a class="brands-index__letter" href="#' + esc(anchor(l)) + '" aria-label="' + esc(t('Brands starting with {letter}', { letter: l })) + '">' + esc(l) + '</a>'
          : '<span class="brands-index__letter is-empty" aria-hidden="true">' + esc(l) + '</span>') + '</li>').join('') + '</ul>';
    }

    /* ---- The cards ------------------------------------------------------------- */

    let n = 0;
    if (brands.length >= SETTINGS.groupFrom) {
      listEl.innerHTML = letters.map((l) =>
        '<section class="brands-letter" id="' + esc(anchor(l)) + '" aria-labelledby="' + esc(anchor(l)) + '-title">' +
        '<h2 class="brands-letter__title" id="' + esc(anchor(l)) + '-title">' + esc(l) + '</h2>' +
        '<div class="brands-grid">' + groups[l].map((b) => card(b, n++)).join('') + '</div></section>').join('');
    } else {
      listEl.innerHTML = '<h2 class="u-sr-only">' + esc(t('All brands')) + '</h2><div class="brands-grid">' +
        letters.map((l) => groups[l].map((b, i) => card(b, n++, i === 0 ? anchor(l) : '')).join('')).join('') + '</div>';
    }

    if (countEl) {
      countEl.textContent = (brands.length === 1 ? t('1 brand') : t('{n} brands', { n: brands.length })) + ' · ' + itemsText(catalog.all().length);
    }

    Shop.seo.set({
      title: t('Brands'),
      description: t('The {n} brands we stock, from A to Z: {names}.', { n: brands.length, names: brands.slice(0, 8).map((b) => b.name).join(', ') })
    });
  });
})();

/* ==========================================================================
   COMPARE PAGE  -  compare.html
   Puts the products the visitor picked with the "Compare" button side by side:
     picture, name, price, rating, availability, a buy button, brand, category,
     colours, options, every specification any of them has, and the highlights.
   "Highlight differences" marks the rows where the products are not the same.
   How many products fit is catalog.maxCompare in config/store.config.js.
   If comparing is switched off (features.compare: false) the page shows a
   short notice instead.

   Safe to change: the numbers in SETTINGS just below and any wording inside T('...').
   ========================================================================== */
(function () {
  'use strict';

  const SETTINGS = {
    suggestions: 4,        // bestsellers shown when nothing is being compared
    imageSize: 320         // pixel size asked for the pictures at the top
  };

  Shop.ready(function () {
    const { esc, qs, url } = Shop.util;
    const C = Shop.components;
    const cfg = Shop.config || {};
    const T = (text, vars) => Shop.i18n.t(text, vars);
    const te = (text, vars) => esc(T(text, vars));
    const icon = (name, size) => Shop.icon(name, size);
    const feature = (name) => !(cfg.features && cfg.features[name] === false);
    const num = (v, fallback) => { const n = Number(v); return Number.isFinite(n) ? n : fallback; };
    const DASH = '<span class="cmp-none" aria-hidden="true">&ndash;</span><span class="u-sr-only">' + te('None') + '</span>';

    const root = qs('#compare-root');
    const crumbsBox = qs('#compare-crumbs');
    const moreSection = qs('#compare-more');
    const moreBox = qs('#compare-more-body');
    if (!root) return;

    if (crumbsBox) {
      crumbsBox.innerHTML = C.breadcrumbs([
        { label: T('Home'), href: url('index.html') },
        { label: T('Compare') }
      ]);
    }
    Shop.seo.set({ title: T('Compare products'), description: T('Compare products side by side.') });

    const head = (title, text) => '<header class="page-head"><h1 class="page-head__title">' + esc(title) + '</h1>' +
      (text ? '<p class="page-head__text">' + esc(text) + '</p>' : '') + '</header>';

    /* ---------- Comparing is switched off ---------- */
    if (!feature('compare') || !Shop.compare) {
      root.innerHTML = head(T('Compare products')) +
        '<div class="alert alert--info cmp-notice" role="status">' + icon('info', 20) +
        '<div><p class="alert__title">' + te('Comparing products is not available in this shop') + '</p>' +
        '<p>' + te('Each product page lists its full specifications.') + '</p></div></div>' +
        '<p class="cmp-notice__cta"><a class="btn btn--primary" href="' + esc(url('shop.html')) + '">' + te('Browse the shop') + '</a></p>';
      return;
    }

    const max = Math.max(2, Math.round(num(Shop.compare.max ? Shop.compare.max() : (cfg.catalog && cfg.catalog.maxCompare), 4)));
    const reviewsOn = feature('reviews');
    let highlight = false;

    const colorsOf = (p) => (Array.isArray(p.colors) ? p.colors : []).filter((c) => c && c.name);
    const optionsOf = (p) => (Array.isArray(p.options) ? p.options : []).filter((o) => o && o.name && Array.isArray(o.values) && o.values.length);
    const needsChoice = (p) => optionsOf(p).length > 0 || colorsOf(p).length > 1;
    const safeColor = (hex) => (/^#[0-9a-f]{3,8}$/i.test(String(hex || '')) ? String(hex) : 'transparent');

    /* ---------- One row = a label and, per product, what to show and what to compare ---------- */
    // "html" is shown; "key" is the plain value used to decide whether the products differ.
    function rows(items) {
      const list = [];
      const add = (label, cell, opts) => {
        const cells = items.map((p) => cell(p) || { html: DASH, key: '' });
        const keys = cells.map((c) => String(c.key == null ? '' : c.key).trim().toLowerCase());
        list.push({
          label,
          cells,
          className: (opts && opts.className) || '',
          diff: !(opts && opts.neverDiff) && items.length > 1 && keys.some((k) => k !== keys[0])
        });
      };
      const text = (value) => (value == null || value === '' ? null : { html: esc(String(value)), key: String(value) });

      add(T('Price'), (p) => {
        const info = Shop.catalog.price(p);
        return { html: C.price(p), key: info.price };
      });
      if (reviewsOn) {
        add(T('Rating'), (p) => {
          const count = Math.round(num(p.reviewCount, 0));
          if (!(count > 0)) return { html: '<span class="text-muted">' + te('No reviews yet') + '</span>', key: 'none' };
          return { html: C.rating(p.rating, count), key: num(p.rating, 0).toFixed(1) };
        });
      }
      add(T('Availability'), (p) => ({
        html: C.stockNote(p),
        key: !Shop.catalog.inStock(p) ? 'out' : (Shop.catalog.isLowStock(p) ? 'low' : 'in')
      }));
      add(T('Buy'), (p) => {
        if (!Shop.catalog.inStock(p)) {
          return { html: '<button type="button" class="btn btn--outline btn--sm btn--block" disabled>' + te('Sold out') + '</button>' };
        }
        if (needsChoice(p)) {
          return { html: '<a class="btn btn--outline btn--sm btn--block" href="' + esc(C.productUrl(p)) + '" aria-label="' +
            te('Choose options for {name}', { name: p.name }) + '">' + te('Choose options') + '</a>' };
        }
        return { html: '<button type="button" class="btn btn--primary btn--sm btn--block" data-add-to-cart="' + esc(p.id) + '" aria-label="' +
          te('Add {name} to cart', { name: p.name }) + '">' + icon('bag', 16) + '<span>' + te('Add to cart') + '</span></button>' };
      }, { neverDiff: true, className: 'cmp-row--buy' });
      add(T('Brand'), (p) => (p.brand
        ? { html: '<a class="link" href="' + esc(url('shop.html', { brand: p.brand })) + '">' + esc(p.brand) + '</a>', key: p.brand }
        : null));
      add(T('Category'), (p) => {
        const cat = Shop.catalog.category(p.category);
        return cat
          ? { html: '<a class="link" href="' + esc(url('shop.html', { category: cat.slug })) + '">' + esc(T(cat.name)) + '</a>', key: cat.slug }
          : text(p.category);
      });
      add(T('Colours'), (p) => {
        const colors = colorsOf(p);
        if (!colors.length) return null;
        return {
          html: '<ul class="cmp-colors list-plain">' + colors.map((c) =>
            '<li><span class="swatch swatch--sm cmp-dot" style="--swatch: ' + esc(safeColor(c.hex)) + '" aria-hidden="true"></span>' + esc(c.name) + '</li>').join('') + '</ul>',
          key: colors.map((c) => c.name).sort().join('|')
        };
      });
      add(T('Options'), (p) => {
        const options = optionsOf(p);
        if (!options.length) return null;
        return {
          html: '<ul class="cmp-list list-plain">' + options.map((o) =>
            '<li><span class="cmp-list__name">' + esc(T(o.name)) + ':</span> ' + esc(o.values.map(String).join(', ')) + '</li>').join('') + '</ul>',
          key: options.map((o) => o.name + '=' + o.values.join(',')).join('|')
        };
      });

      // Every specification any of the products has, in the order they are first seen.
      const specKeys = [];
      items.forEach((p) => {
        Object.keys(p.specs && typeof p.specs === 'object' ? p.specs : {}).forEach((k) => { if (specKeys.indexOf(k) < 0) specKeys.push(k); });
      });
      specKeys.forEach((k) => add(T(k), (p) => text(p.specs && p.specs[k])));

      add(T('Highlights'), (p) => {
        const features = (Array.isArray(p.features) ? p.features : []).filter(Boolean);
        if (!features.length) return null;
        return {
          html: '<ul class="cmp-features list-plain">' + features.map((f) => '<li>' + icon('check', 14) + '<span>' + esc(f) + '</span></li>').join('') + '</ul>',
          key: features.join('|')
        };
      });
      return list;
    }

    function columnHead(p) {
      const wished = feature('wishlist') && Shop.wishlist ? Shop.wishlist.has(p.id) : null;
      const firstColor = colorsOf(p)[0];
      return '<th scope="col" class="cmp-col"><div class="cmp-product">' +
        '<a class="cmp-product__image" href="' + esc(C.productUrl(p)) + '" tabindex="-1" aria-hidden="true">' +
        C.productImage(p, { size: SETTINGS.imageSize, color: firstColor ? firstColor.hex : undefined, alt: '' }) + '</a>' +
        '<button type="button" class="cmp-product__remove" data-cmp-remove="' + esc(p.id) + '" aria-label="' +
        te('Remove {name} from compare', { name: p.name }) + '" title="' + te('Remove') + '">' + icon('close', 16) + '</button>' +
        (wished === null ? '' :
          '<button type="button" class="cmp-product__wish' + (wished ? ' is-active' : '') + '" data-wishlist-toggle="' + esc(p.id) + '" aria-pressed="' + wished + '"' +
          ' aria-label="' + te('Save {name} to wishlist', { name: p.name }) + '" title="' + te('Wishlist') + '">' + icon(wished ? 'heart-filled' : 'heart', 16) + '</button>') +
        '<a class="cmp-product__name" href="' + esc(C.productUrl(p)) + '">' + esc(p.name) + '</a></div></th>';
    }

    function showSuggestions(show) {
      if (!moreSection || !moreBox) return;
      const picks = show ? Shop.catalog.bestsellers(SETTINGS.suggestions) : [];
      if (!picks.length) { moreSection.hidden = true; moreBox.innerHTML = ''; return; }
      moreBox.innerHTML = C.sectionHead({
        title: T('Popular right now'),
        text: T('Use the compare button on a product to add it here.'),
        linkLabel: T('See all'),
        linkHref: url('shop.html', { filter: 'bestsellers' })
      }) + C.productGrid(picks, { columns: 4 });
      moreSection.hidden = false;
    }

    function render() {
      const items = Shop.compare.items();
      const scroller = qs('[data-cmp-scroll]', root);
      const scrollWas = scroller ? scroller.scrollLeft : 0;

      if (!items.length) {
        root.innerHTML = head(T('Compare products')) + C.emptyState({
          icon: 'compare',
          title: T('Nothing to compare yet'),
          text: T('Add up to {n} products with the compare button, then see them side by side here.', { n: max }),
          ctaLabel: T('Browse the shop'),
          ctaHref: url('shop.html')
        });
        showSuggestions(true);
        return;
      }

      const hasRoom = items.length < max;
      const list = rows(items);
      const differing = list.filter((r) => r.diff).length;
      const columns = items.length + (hasRoom ? 1 : 0);

      let html = head(T('Compare products'), T('{n} of {max} products', { n: items.length, max })) +
        '<div class="cmp-tools">' +
        '<label class="switch' + (items.length < 2 ? ' is-disabled' : '') + '"><input type="checkbox" data-cmp-highlight' + (highlight && items.length > 1 ? ' checked' : '') +
        (items.length < 2 ? ' disabled' : '') + '> ' + te('Highlight differences') + '</label>' +
        '<button type="button" class="btn btn--ghost btn--sm cmp-tools__clear" data-cmp-clear>' + icon('trash', 16) + '<span>' + te('Clear all') + '</span></button></div>' +
        (items.length < 2 ? '<p class="cmp-hint">' + icon('info', 16) + '<span>' + te('Add one more product to see how they differ.') + '</span></p>' : '') +
        '<p class="u-sr-only" role="status" data-cmp-status>' + (highlight && items.length > 1
          ? (differing === 1 ? te('1 row is different') : te('{n} rows are different', { n: differing })) : '') + '</p>';

      html += '<div class="cmp-wrap"><div class="cmp-scroll" data-cmp-scroll tabindex="0" role="region" aria-label="' + te('Comparison table. Scroll sideways to see every product.') + '"' +
        ' style="--cmp-cols: ' + columns + '; --cmp-max: ' + Math.max(max, columns) + '">' +
        '<table class="cmp-table' + (highlight && items.length > 1 ? ' is-highlight' : '') + '">' +
        '<caption class="u-sr-only">' + te('Products side by side') + '</caption>' +
        '<thead><tr><th scope="col" class="cmp-corner"><span class="u-sr-only">' + te('Detail') + '</span></th>' +
        items.map(columnHead).join('') +
        (hasRoom ? '<td class="cmp-col cmp-col--add"><a class="cmp-add" href="' + esc(url('shop.html')) + '">' + icon('plus', 22) +
          '<span>' + te('Add another product') + '</span></a></td>' : '') +
        '</tr></thead><tbody>' +
        list.map((r) => '<tr class="' + (r.diff ? 'is-diff ' : '') + esc(r.className) + '"><th scope="row">' + esc(r.label) + '</th>' +
          r.cells.map((c) => '<td>' + c.html + '</td>').join('') + (hasRoom ? '<td class="cmp-fill"></td>' : '') + '</tr>').join('') +
        '</tbody></table></div></div>';

      root.innerHTML = html;
      const next = qs('[data-cmp-scroll]', root);
      if (next && scrollWas) next.scrollLeft = scrollWas;
      showSuggestions(false);
      if (C.sync) C.sync(root);
    }

    root.addEventListener('change', (e) => {
      if (!e.target.matches('[data-cmp-highlight]')) return;
      highlight = e.target.checked;
      const table = qs('.cmp-table', root);
      if (table) table.classList.toggle('is-highlight', highlight);
      const status = qs('[data-cmp-status]', root);
      if (status) {
        const n = root.querySelectorAll('.cmp-table tr.is-diff').length;
        status.textContent = !highlight ? T('Differences are no longer highlighted')
          : (n === 0 ? T('These products are the same in every row') : (n === 1 ? T('1 row is different') : T('{n} rows are different', { n })));
      }
    });

    root.addEventListener('click', (e) => {
      const remove = e.target.closest('[data-cmp-remove]');
      if (remove) {
        const id = remove.getAttribute('data-cmp-remove');
        const p = Shop.catalog.get(id);
        Shop.compare.remove(id);
        Shop.ui.toast(T('{name} removed from compare', { name: p ? p.name : T('Product') }), {
          actionLabel: T('Undo'),
          onAction: () => {
            const res = Shop.compare.add(id);
            if (res && res.ok === false && res.message) Shop.ui.toast(res.message, { type: 'error' });
          }
        });
        const focusNext = qs('[data-cmp-remove]', root) || qs('.empty-state a', root);
        if (focusNext) focusNext.focus();
        return;
      }
      if (e.target.closest('[data-cmp-clear]')) {
        Shop.compare.clear();
        Shop.ui.toast(T('Compare list cleared'));
      }
    });

    render();
    Shop.on('compare:change', render);
    Shop.on('wishlist:change', () => { if (C.sync) C.sync(root); });
  });
})();

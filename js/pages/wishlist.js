/* ==========================================================================
   WISHLIST PAGE  -  wishlist.html
   Shows the products the visitor saved with the heart button, with:
     "Add all to cart", "Share list" (copies a link), "Clear wishlist",
     and a "Remove" button under each product.
   wishlist.html?items=p001,p002 shows a list somebody shared. That view is
   read only and has a "Save these to my wishlist" button.
   If the wishlist is switched off (features.wishlist: false in
   config/store.config.js) the page shows a short notice instead.

   Safe to change: the numbers in SETTINGS just below and any wording inside T('...').
   ========================================================================== */
(function () {
  'use strict';

  const SETTINGS = {
    suggestions: 4,       // bestsellers shown when the list is empty
    maxShared: 60         // most products read from a shared link
  };

  Shop.ready(function () {
    const { esc, qs, param, url } = Shop.util;
    const C = Shop.components;
    const cfg = Shop.config || {};
    const T = (text, vars) => Shop.i18n.t(text, vars);
    const te = (text, vars) => esc(T(text, vars));
    const icon = (name, size) => Shop.icon(name, size);
    const feature = (name) => !(cfg.features && cfg.features[name] === false);

    const root = qs('#wishlist-root');
    const crumbsBox = qs('#wishlist-crumbs');
    const moreSection = qs('#wishlist-more');
    const moreBox = qs('#wishlist-more-body');
    if (!root) return;

    if (crumbsBox) {
      crumbsBox.innerHTML = C.breadcrumbs([
        { label: T('Home'), href: url('index.html') },
        { label: T('Wishlist') }
      ]);
    }
    Shop.seo.set({ title: T('Wishlist'), description: T('The products you have saved for later.') });

    const head = (title, text) => '<header class="page-head"><h1 class="page-head__title">' + esc(title) + '</h1>' +
      (text ? '<p class="page-head__text">' + esc(text) + '</p>' : '') + '</header>';

    /* ---------- The wishlist is switched off ---------- */
    if (!feature('wishlist') || !Shop.wishlist) {
      root.innerHTML = head(T('Wishlist')) +
        '<div class="alert alert--info wish-notice" role="status">' + icon('info', 20) +
        '<div><p class="alert__title">' + te('The wishlist is not available in this shop') + '</p>' +
        '<p>' + te('You can still add products to your cart and come back to them later.') + '</p></div></div>' +
        '<p class="wish-notice__cta"><a class="btn btn--primary" href="' + esc(url('shop.html')) + '">' + te('Browse the shop') + '</a></p>';
      return;
    }

    const needsChoice = (p) => (Array.isArray(p.options) && p.options.length > 0) || (Array.isArray(p.colors) && p.colors.length > 1);
    const itemsText = (n) => (n === 1 ? T('1 product') : T('{n} products', { n }));

    function showSuggestions(show) {
      if (!moreSection || !moreBox) return;
      const picks = show ? Shop.catalog.bestsellers(SETTINGS.suggestions) : [];
      if (!picks.length) { moreSection.hidden = true; moreBox.innerHTML = ''; return; }
      moreBox.innerHTML = C.sectionHead({
        title: T('Popular right now'),
        linkLabel: T('See all'),
        linkHref: url('shop.html', { filter: 'bestsellers' })
      }) + C.productGrid(picks, { columns: 4 });
      moreSection.hidden = false;
    }

    /* ======================================================================
       A list somebody shared:  wishlist.html?items=p001,p002
       ====================================================================== */
    const sharedParam = param('items');
    if (sharedParam != null && String(sharedParam).trim() !== '') {
      const seen = {};
      const shared = String(sharedParam).split(',').slice(0, SETTINGS.maxShared)
        .map((s) => Shop.catalog.get(s.trim()))
        .filter((p) => p && !seen[p.id] && (seen[p.id] = true));

      const renderShared = () => {
        if (!shared.length) {
          root.innerHTML = head(T('Shared wishlist')) + C.emptyState({
            icon: 'heart',
            title: T('This shared list is empty'),
            text: T('The link has no products we still sell. It may be old or not complete.'),
            ctaLabel: T('Browse the shop'),
            ctaHref: url('shop.html')
          });
          showSuggestions(true);
          return;
        }
        const missing = shared.filter((p) => !Shop.wishlist.has(p.id)).length;
        root.innerHTML = head(T('Shared wishlist'), T('Somebody shared these {items} with you.', { items: itemsText(shared.length) })) +
          '<div class="wish-bar">' +
          '<p class="wish-bar__note">' + icon('info', 18) + '<span>' + te('This is a shared list. Changes you make here do not change the list of the person who sent it.') + '</span></p>' +
          '<div class="wish-bar__actions">' +
          (missing > 0
            ? '<button type="button" class="btn btn--primary" data-wish-save>' + icon('heart', 18) + '<span>' + te('Save these to my wishlist') + '</span></button>'
            : '<span class="badge badge--success">' + icon('check', 12) + te('All saved to your wishlist') + '</span>') +
          '<a class="btn btn--outline" href="' + esc(url('wishlist.html')) + '">' + te('Go to my wishlist') + '</a></div></div>' +
          C.productGrid(shared, { columns: 4 });
        showSuggestions(false);
      };

      root.addEventListener('click', (e) => {
        if (!e.target.closest('[data-wish-save]')) return;
        let added = 0;
        shared.forEach((p) => {
          if (Shop.wishlist.has(p.id)) return;
          const res = Shop.wishlist.add(p.id);
          if (!res || res.ok !== false) added += 1;
        });
        Shop.ui.toast(added === 1 ? T('1 product saved to your wishlist') : T('{n} products saved to your wishlist', { n: added }), { type: 'success' });
        renderShared();
        const next = qs('.wish-bar__actions a', root);
        if (next) next.focus();
      });

      renderShared();
      Shop.on('wishlist:change', renderShared);
      Shop.seo.set({ title: T('Shared wishlist') });
      return;
    }

    /* ======================================================================
       The visitor's own wishlist
       ====================================================================== */
    function render() {
      const items = Shop.wishlist.items();
      if (!items.length) {
        root.innerHTML = head(T('Wishlist')) + C.emptyState({
          icon: 'heart',
          title: T('Your wishlist is empty'),
          text: T('Tap the heart on any product to save it here for later.'),
          ctaLabel: T('Browse the shop'),
          ctaHref: url('shop.html')
        });
        showSuggestions(true);
        return;
      }
      const buyable = items.filter((p) => Shop.catalog.inStock(p) && !needsChoice(p)).length;
      root.innerHTML = head(T('Wishlist'), T('You have saved {items}.', { items: itemsText(items.length) })) +
        '<div class="wish-bar"><div class="wish-bar__actions">' +
        '<button type="button" class="btn btn--primary" data-wish-add-all' + (buyable ? '' : ' disabled') + '>' + icon('bag', 18) + '<span>' + te('Add all to cart') + '</span></button>' +
        '<button type="button" class="btn btn--outline" data-wish-share>' + icon('share', 18) + '<span>' + te('Share list') + '</span></button></div>' +
        '<button type="button" class="btn btn--ghost wish-bar__clear" data-wish-clear>' + icon('trash', 18) + '<span>' + te('Clear wishlist') + '</span></button></div>' +
        '<ul class="product-grid product-grid--4 wish-grid list-plain">' + items.map((p) =>
          '<li class="wish-item">' + C.productCard(p) +
          '<button type="button" class="btn btn--ghost btn--sm wish-item__remove" data-wish-remove="' + esc(p.id) + '"' +
          ' aria-label="' + te('Remove {name} from wishlist', { name: p.name }) + '">' + icon('close', 16) + '<span>' + te('Remove') + '</span></button></li>').join('') +
        '</ul>';
      showSuggestions(false);
    }

    function addAll() {
      const items = Shop.wishlist.items();
      let added = 0;
      let soldOut = 0;
      let needOptions = 0;
      let failed = 0;
      items.forEach((p) => {
        if (!Shop.catalog.inStock(p)) { soldOut += 1; return; }
        if (needsChoice(p)) { needOptions += 1; return; }
        const res = Shop.cart.add(p.id, 1);
        if (res && res.ok) added += 1; else failed += 1;
      });
      const parts = [added === 1 ? T('1 product added to your cart.') : T('{n} products added to your cart.', { n: added })];
      const skipped = [];
      if (soldOut) skipped.push(T('{n} sold out', { n: soldOut }));
      if (needOptions) skipped.push(needOptions === 1 ? T('1 needs options chosen') : T('{n} need options chosen', { n: needOptions }));
      if (failed) skipped.push(T('{n} already at the most we have in stock', { n: failed }));
      if (skipped.length) parts.push(T('Skipped: {list}.', { list: skipped.join(', ') }));
      Shop.ui.toast(parts.join(' '), { type: added ? 'success' : 'info', duration: 7000 });
      if (added && Shop.layout && Shop.layout.openCart) Shop.layout.openCart();
    }

    function shareList() {
      const ids = Shop.wishlist.ids();
      if (!ids.length) return;
      // Built by hand so the commas stay readable in the link.
      const link = window.location.href.split(/[?#]/)[0] + '?items=' + ids.map(encodeURIComponent).join(',');
      Shop.ui.copy(link).then((ok) => {
        Shop.ui.toast(ok ? T('Link copied. Anyone with the link can see this list.') : T('Could not copy the link. Please try again.'), { type: ok ? 'success' : 'error' });
      });
    }

    root.addEventListener('click', (e) => {
      const remove = e.target.closest('[data-wish-remove]');
      if (remove) {
        const id = remove.getAttribute('data-wish-remove');
        const p = Shop.catalog.get(id);
        Shop.wishlist.remove(id);
        Shop.ui.toast(T('{name} removed from your wishlist', { name: p ? p.name : T('Product') }), {
          actionLabel: T('Undo'),
          onAction: () => Shop.wishlist.add(id)
        });
        const focusNext = qs('[data-wish-remove]', root) || qs('.empty-state a', root);
        if (focusNext) focusNext.focus();
        return;
      }
      if (e.target.closest('[data-wish-add-all]')) { addAll(); return; }
      if (e.target.closest('[data-wish-share]')) { shareList(); return; }
      if (e.target.closest('[data-wish-clear]')) {
        const n = Shop.wishlist.count();
        Shop.ui.confirm(T('Remove all {items} from your wishlist?', { items: itemsText(n) }), {
          title: T('Clear wishlist'),
          confirmLabel: T('Clear wishlist'),
          cancelLabel: T('Keep them'),
          danger: true
        }).then((yes) => {
          if (!yes) return;
          Shop.wishlist.clear();
          Shop.ui.toast(T('Your wishlist is now empty'), { type: 'success' });
        });
      }
    });

    render();
    Shop.on('wishlist:change', render);
  });
})();

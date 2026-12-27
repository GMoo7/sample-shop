/* ==========================================================================
   CART PAGE  (cart.html)
   Shows what is in the cart and lets the visitor change it before checkout:
   quantities, save for later, delivery choice, discount code, gift card.

   Every amount on this page comes from Shop.cart.totals() and is written with
   Shop.money.format - nothing is added up here.

   The page is redrawn after every cart change ('cart:change'). Only the parts
   that really changed are touched, so the keyboard focus and anything being
   typed stay where they are.

   Safe to change: the wording, SUGGESTIONS (how many "you may also like"
   products) and the TRUST list (the small notes under the summary).
   Codes, delivery prices and tax come from config/store.config.js.
   ========================================================================== */
(function () {
  'use strict';

  const SUGGESTIONS = 4;                 // products under "You may also like"
  const TRUST = [                        // small notes under the order summary: [icon, text, link text, page]
    ['lock', 'Secure checkout', '', ''],
    ['refresh', 'Easy returns', 'Delivery & returns', 'shipping-returns.html'],
    ['message', 'Questions about your order?', 'Contact us', 'contact.html']
  ];

  Shop.ready(function () {
    const { esc, qs, qsa, url } = Shop.util;
    const t = Shop.i18n.t;
    const C = Shop.components;
    const cart = Shop.cart;
    const icon = Shop.icon;
    const money = (n) => esc(Shop.money.format(n));
    const cfg = Shop.config || {};
    const demo = !!(cfg.store && cfg.store.demoNotice);

    const root = qs('#cart-root');
    if (!root) return;
    const intro = qs('#cart-intro');
    const suggest = qs('#cart-suggest');
    const suggestBody = qs('#cart-suggest-body');

    /* The payment method is chosen at checkout, so no payment fee belongs in the cart yet. */
    cart.setPaymentFee(0);

    /* ---- the frame: built once, the parts are filled in by render() -------- */
    root.innerHTML =
      '<div class="cart-empty" data-part="empty" tabindex="-1" hidden></div>' +
      '<div class="sidebar-layout sidebar-layout--end cart-layout" data-layout>' +
        '<div class="sidebar-layout__main cart-main" data-main>' +
          '<div data-part="notice" tabindex="-1"></div>' +
          '<section class="card cart-box" data-part="lines" tabindex="-1" aria-label="' + esc(t('Items in your cart')) + '"></section>' +
          '<section class="card cart-box" data-part="delivery" tabindex="-1" aria-label="' + esc(t('Delivery')) + '"></section>' +
          '<div data-part="hints"></div>' +
        '</div>' +
        '<aside class="sidebar-layout__aside sidebar-layout__aside--sticky cart-side" aria-label="' + esc(t('Order summary')) + '">' +
          '<div data-part="summary" tabindex="-1"></div>' +
          '<div data-part="trust"></div>' +
        '</aside>' +
      '</div>' +
      '<div class="cart-saved" data-part="saved" tabindex="-1"></div>';

    const part = (name) => qs('[data-part="' + name + '"]', root);
    const layout = qs('[data-layout]', root);
    const mainCol = qs('[data-main]', root);

    /* ---- gentle redraw: change only what is different ------------------------ */
    const keyOf = (n) => (n.nodeType === 1 ? n.getAttribute('data-key') || n.getAttribute('data-cart-line') : null);

    /* Two elements are "the same kind" when the tag and the names of their data- attributes match. */
    const sig = (n) => (n.nodeType !== 1 ? n.nodeName
      : n.nodeName + '|' + Array.from(n.attributes).map((x) => x.name).filter((x) => x.indexOf('data-') === 0).sort().join(','));

    function morph(from, to) {
      Array.from(from.attributes).forEach((a) => { if (!to.hasAttribute(a.name)) from.removeAttribute(a.name); });
      Array.from(to.attributes).forEach((a) => { if (from.getAttribute(a.name) !== a.value) from.setAttribute(a.name, a.value); });
      if (from.tagName === 'INPUT') {
        if (from.type === 'checkbox' || from.type === 'radio') from.checked = to.hasAttribute('checked');
        else if (to.hasAttribute('value') && from.value !== to.getAttribute('value')) from.value = to.getAttribute('value');
        return;
      }
      morphChildren(from, to);
    }

    function morphChildren(from, to) {
      const next = Array.from(to.childNodes);
      if (next.length && next.every(keyOf)) {              // a list of rows that each have a key
        const wanted = {};
        next.forEach((n) => { wanted[keyOf(n)] = true; });
        Array.from(from.childNodes).forEach((n) => { if (!keyOf(n) || !wanted[keyOf(n)]) from.removeChild(n); });
        const old = {};
        Array.from(from.childNodes).forEach((n) => { old[keyOf(n)] = n; });
        let cursor = from.firstChild;
        next.forEach((n) => {
          const have = old[keyOf(n)];
          if (!have) { from.insertBefore(n, cursor); return; }
          morph(have, n);
          if (have === cursor) cursor = cursor.nextSibling;
          else from.insertBefore(have, cursor);
        });
        return;
      }
      const now = Array.from(from.childNodes);
      const same = now.length === next.length && now.every((n, i) => sig(n) === sig(next[i]));
      if (!same) { from.innerHTML = to.innerHTML; return; }
      now.forEach((n, i) => {
        if (n.nodeType === 1) morph(n, next[i]);
        else if (n.nodeValue !== next[i].nodeValue) n.nodeValue = next[i].nodeValue;
      });
    }

    const drawn = new WeakMap();
    function patch(el, html) {
      if (!el || drawn.get(el) === html) return;
      drawn.set(el, html);
      const next = el.cloneNode(false);
      next.innerHTML = html;
      morphChildren(el, next);
      el.hidden = !html;
      Shop.ui.init(el);                                    // quantity buttons re-check their limits
    }

    /* ---- the pieces ------------------------------------------------------------ */
    function noticeHtml(lines) {
      const gone = lines.filter((l) => !l.available);
      if (!gone.length) return '';
      const names = gone.map((l) => l.product.name).join(', ');
      return '<div class="alert alert--warning" role="status">' + icon('alert', 20) +
        '<strong class="alert__title">' + esc(gone.length === 1 ? t('1 item in your cart has sold out') : t('{n} items in your cart have sold out', { n: gone.length })) + '</strong>' +
        '<p>' + esc(t('{names}: not charged and left out of your order.', { names })) + '</p>' +
        '<p><button type="button" class="link" data-remove-unavailable>' + esc(gone.length === 1 ? t('Remove the sold-out item') : t('Remove the sold-out items')) + '</button></p></div>';
    }

    function linesHtml(lines, totals) {
      return '<div class="card__header"><h2 class="card__title">' + esc(t('Items')) +
        ' <span class="cart-box__count">(' + esc(totals.itemCount) + ')</span></h2>' +
        '<button type="button" class="link cart-box__clear" data-clear-cart>' + esc(t('Clear cart')) + '</button></div>' +
        '<div class="cart-lines">' + lines.map((l) => C.cartLine(l, { editable: true, saveForLater: true })).join('') + '</div>';
    }

    function deliveryHtml(methods) {
      if (!methods.length) return '';
      return '<div class="card__header"><h2 class="card__title">' + esc(t('Delivery')) + '</h2></div>' +
        '<div class="card__body"><fieldset class="fieldset cart-ship"><legend class="u-sr-only">' + esc(t('Delivery method')) + '</legend>' +
        methods.map((m) => {
          const was = m.free && m.basePrice > 0 ? '<del class="ship-option__was">' + money(m.basePrice) + '</del> ' : '';
          return '<label class="radio-card ship-option"><input type="radio" name="cart-shipping" value="' + esc(m.id) + '"' + (m.selected ? ' checked' : '') + '>' +
            '<span class="radio-card__body ship-option__body"><span class="ship-option__main">' +
            '<span class="radio-card__title">' + esc(t(m.name)) + '</span>' +
            (m.eta ? '<span class="radio-card__text">' + esc(t(m.eta)) + '</span>' : '') + '</span>' +
            '<span class="ship-option__price">' + was + (m.free ? '<span class="ship-option__free">' + esc(t('Free')) + '</span>' : money(m.price)) + '</span></span></label>';
        }).join('') +
        '</fieldset><p class="form-hint">' + esc(t('You can still change this at checkout.')) + '</p></div>';
    }

    function giftHtml() {
      const card = cart.giftCard();
      if (card) {
        return '<div class="summary__coupon cart-gift"><p class="summary__coupon-label">' + esc(t('Gift card')) + '</p>' +
          '<p class="cart-gift__applied"><span class="summary__code">' + esc(card.code) + '</span> ' +
          '<span class="cart-gift__text">' + esc(t('{used} used of {balance}', { used: C.ltrText(Shop.money.format(card.applied)), balance: C.ltrText(Shop.money.format(card.balance)) })) + '</span> ' +
          '<button type="button" class="summary__remove" data-giftcard-remove aria-label="' + esc(t('Remove gift card')) + '">' + esc(t('Remove')) + '</button></p></div>';
      }
      return '<form class="summary__coupon cart-gift" data-giftcard-form novalidate><div class="form-field">' +
        '<label class="summary__coupon-label" for="cart-gift-code">' + esc(t('Gift card')) + '</label>' +
        '<div class="input-group"><input class="input" id="cart-gift-code" name="giftcard" type="text" autocomplete="off" autocapitalize="characters"' +
        ' spellcheck="false" placeholder="' + esc(t('Gift card code')) + '">' +
        '<button type="submit" class="btn btn--outline">' + esc(t('Apply')) + '</button></div></div></form>';
    }

    function summaryHtml(totals) {
      const box = C.summary(totals, { title: t('Order summary'), showCoupon: true });
      const cta = totals.itemCount > 0
        ? '<a class="btn btn--primary btn--lg btn--block cart-checkout" href="' + esc(url('checkout.html')) + '">' + icon('lock', 18) + '<span>' + esc(t('Checkout')) + '</span></a>'
        : '<button type="button" class="btn btn--primary btn--lg btn--block cart-checkout" disabled>' + esc(t('Checkout')) + '</button>';
      const more = '<a class="btn btn--ghost btn--block cart-continue" href="' + esc(url('shop.html')) + '">' + esc(t('Continue shopping')) + '</a>';
      return box.replace(/<\/div>$/, () => giftHtml() + cta + more + '</div>');
    }

    function savedHtml(list) {
      if (!list.length) return '';
      const rows = list.map((l) => {
        const actions = '<div class="cart-line__actions">' +
          (l.available
            ? '<button type="button" class="cart-line__action" data-saved-move="' + esc(l.key) + '">' + esc(t('Move to cart')) + '</button>'
            : '') +
          '<button type="button" class="cart-line__action cart-line__action--remove" data-saved-remove="' + esc(l.key) + '" aria-label="' +
          esc(t('Remove {name} from saved items', { name: l.product.name })) + '">' + icon('trash', 16) + '<span>' + esc(t('Remove')) + '</span></button></div>';
        return C.cartLine(l, { editable: false }).replace(/<\/div>$/, () => actions + '</div>');
      }).join('');
      return '<section class="card cart-box" aria-labelledby="cart-saved-title"><div class="card__header">' +
        '<h2 class="card__title" id="cart-saved-title">' + esc(t('Saved for later')) + ' <span class="cart-box__count">(' + list.length + ')</span></h2></div>' +
        '<div class="cart-lines cart-lines--saved">' + rows + '</div></section>';
    }

    /* "$25 off orders over $200" in a right-to-left language: keeps the sign in front of each amount. */
    const hintText = (text) => String(text).replace(/[$\u20AC\u00A3\u00A5\u20B9\u20A8]\s?\d+(?:[.,]\d+)*/g, (amount) => C.ltrText(amount));

    function hintsHtml() {
      if (!demo) return '';
      const coupons = (Array.isArray(cfg.coupons) ? cfg.coupons : []).filter((c) => c && c.code && c.active !== false);
      const gifts = (Array.isArray(cfg.giftCards) ? cfg.giftCards : []).filter((g) => g && g.code);
      if (!coupons.length && !gifts.length) return '';
      let html = '<div class="demo-note cart-hints">' + icon('info', 20) + '<p><strong>' + esc(t('Sample store: codes you can try')) + '</strong></p>';
      if (coupons.length) {
        html += '<ul class="list-plain cart-hints__list">' + coupons.map((c) =>
          '<li><button type="button" class="chip" data-apply-coupon="' + esc(c.code) + '" aria-label="' + esc(t('Apply code {code}', { code: c.code })) + '">' +
          esc(String(c.code).toUpperCase()) + '</button> <span>' + esc(hintText(t(c.description || ''))) + '</span></li>').join('') + '</ul>';
      }
      if (gifts.length) html += '<p>' + esc(t('Gift cards: {codes}', { codes: gifts.map((g) => String(g.code).toUpperCase()).join(', ') })) + '</p>';
      return html + '</div>';
    }

    function trustHtml() {
      return '<ul class="list-plain cart-trust">' + TRUST.map((row) =>
        '<li class="cart-trust__item">' + icon(row[0], 18) + '<span>' + esc(t(row[1])) +
        (row[2] && row[3] ? ' <a class="link" href="' + esc(url(row[3])) + '">' + esc(t(row[2])) + '</a>' : '') + '</span></li>').join('') + '</ul>';
    }

    /* ---- "You may also like" ---------------------------------------------------- */
    let suggestMode = null;
    function drawSuggestions(empty, lines) {
      const mode = empty ? 'empty' : 'full';
      if (mode === suggestMode || !suggest || !suggestBody) return;      // keep the list still while the visitor shops from it
      suggestMode = mode;
      const inCart = {};
      lines.forEach((l) => { inCart[l.id] = true; });
      const picks = (Shop.catalog.bestsellers(SUGGESTIONS + lines.length + 8) || [])
        .filter((p) => !inCart[p.id] && Shop.catalog.inStock(p)).slice(0, SUGGESTIONS);
      suggest.hidden = !picks.length;
      if (!picks.length) { suggestBody.innerHTML = ''; return; }
      suggestBody.innerHTML = C.sectionHead({
        title: empty ? t('Popular right now') : t('You may also like'),
        linkLabel: t('Shop all'), linkHref: url('shop.html')
      }) + C.productGrid(picks, { columns: 4 });
      C.sync(suggestBody);
    }

    /* ---- drawing everything ------------------------------------------------------ */
    function draw() {
      const lines = cart.items();
      const saved = cart.saved();
      const totals = cart.totals();
      const empty = lines.length === 0;
      const savedEl = part('saved');

      if (intro) {
        intro.textContent = empty ? ''
          : (totals.itemCount === 1 ? t('You have 1 item in your cart.') : t('You have {n} items in your cart.', { n: totals.itemCount }));
        intro.hidden = empty;
      }

      layout.hidden = empty;
      if (empty) {
        patch(part('empty'), C.emptyState({
          icon: 'bag', title: t('Your cart is empty'),
          text: saved.length ? t('The items you saved for later are below.') : t('Have a look around: your next favourite piece is waiting.'),
          ctaLabel: t('Start shopping'), ctaHref: url('shop.html')
        }));
        if (savedEl.parentNode !== root) root.appendChild(savedEl);
      } else {
        patch(part('empty'), '');
        if (savedEl.parentNode !== mainCol) mainCol.insertBefore(savedEl, part('hints'));
        patch(part('notice'), noticeHtml(lines));
        patch(part('lines'), linesHtml(lines, totals));
        patch(part('delivery'), deliveryHtml(cart.shippingMethods()));
        patch(part('hints'), hintsHtml());
        patch(part('summary'), summaryHtml(totals));
        patch(part('trust'), trustHtml());
      }
      patch(savedEl, savedHtml(saved));
      drawSuggestions(empty, lines);
      root.removeAttribute('aria-busy');
    }

    /* Redraw, then put the focus somewhere sensible if the focused control disappeared. */
    function render() {
      const before = document.activeElement;
      const inside = before && before !== document.body && root.contains(before);
      const region = inside ? before.closest('[data-part]') : null;
      const wasIn = (sel) => !!(inside && before.closest(sel));
      const lost = { coupon: wasIn('[data-coupon-form]'), couponOff: wasIn('[data-coupon-remove]'), gift: wasIn('[data-giftcard-form]'), giftOff: wasIn('[data-giftcard-remove]') };

      draw();

      if (!inside) return;
      const now = document.activeElement;
      let target = null;
      if (before.isConnected && before.disabled) {                   // e.g. the minus button at quantity 1
        const stepper = before.closest('[data-qty]');
        target = stepper ? qs('input', stepper) : null;
      } else if (before.isConnected && now === before) {
        return;                                                      // focus is still where it was
      }
      if (!target && lost.coupon) target = qs('[data-coupon-remove]', root);
      if (!target && lost.couponOff) target = qs('[data-coupon-form] input', root);
      if (!target && lost.gift) target = qs('[data-giftcard-remove]', root);
      if (!target && lost.giftOff) target = qs('[data-giftcard-form] input', root);
      if (!target && region && region.isConnected && !region.hidden && !layoutHides(region)) target = region;
      if (!target) target = cart.isEmpty() ? part('empty') : part('lines');
      if (target && target.focus) { try { target.focus({ preventScroll: true }); } catch (err) { /* not focusable */ } }
    }
    const layoutHides = (el) => layout.hidden && layout.contains(el);

    /* ---- what the visitor can do ---------------------------------------------------- */
    const toast = (message, type) => { if (message) Shop.ui.toast(message, { type: type || 'info' }); };

    root.addEventListener('change', function (e) {
      const radio = e.target.closest('input[name="cart-shipping"]');
      if (radio && radio.checked) {
        const result = cart.setShipping(radio.value) || {};
        if (result.ok === false) toast(result.message, 'error');
      }
    });

    root.addEventListener('click', function (e) {
      const hit = (attr) => e.target.closest('[' + attr + ']');
      let el;

      // A plus / minus button that reaches its limit switches itself off: move the focus to the number box.
      const step = e.target.closest('[data-qty-minus], [data-qty-plus]');
      if (step) {
        setTimeout(function () {
          const active = document.activeElement;
          if (!step.isConnected || !step.disabled || (active && active !== document.body && active !== step)) return;
          const input = qs('input', step.closest('[data-qty]') || step.parentNode);
          if (input) input.focus({ preventScroll: true });
        }, 0);
        return;
      }

      if ((el = hit('data-clear-cart'))) {
        Shop.ui.confirm(t('Remove every item from your cart? Items saved for later are kept.'), {
          title: t('Clear cart'), confirmLabel: t('Clear cart'), cancelLabel: t('Keep my items'), danger: true
        }).then((yes) => {
          if (!yes) return;
          cart.clear();
          toast(t('Your cart is now empty'), 'info');
          // the button that opened the question is gone: put the keyboard on the "empty" message
          setTimeout(() => {
            const empty = qs('[data-part="empty"]', root);
            if (empty && !empty.hidden && !root.contains(document.activeElement)) empty.focus({ preventScroll: true });
          }, 60);
        });
        return;
      }

      if ((el = hit('data-remove-unavailable'))) {
        cart.items().filter((l) => !l.available).forEach((l) => cart.remove(l.key));
        toast(t('Sold-out items removed'), 'info');
        return;
      }

      if ((el = hit('data-saved-move'))) {
        const result = cart.moveToCart(el.getAttribute('data-saved-move')) || {};
        toast(result.message, result.ok ? (result.limited ? 'warning' : 'success') : 'error');
        return;
      }

      if ((el = hit('data-saved-remove'))) {
        const key = el.getAttribute('data-saved-remove');
        const line = cart.saved().find((l) => l.key === key);
        cart.removeSaved(key);
        if (line) toast(t('{name} removed from your saved items', { name: line.product.name }), 'info');
        return;
      }

      if ((el = hit('data-giftcard-remove'))) {
        cart.removeGiftCard();
        toast(t('Gift card removed'), 'info');
        return;
      }

      if ((el = hit('data-apply-coupon'))) {
        const result = cart.applyCoupon(el.getAttribute('data-apply-coupon')) || {};
        toast(result.message, result.ok ? 'success' : 'error');
      }
    });

    root.addEventListener('submit', function (e) {
      const form = e.target.closest('[data-giftcard-form]');
      if (!form) return;
      e.preventDefault();
      const input = qs('input[name="giftcard"]', form);
      const result = cart.applyGiftCard(input ? input.value : '') || {};
      if (result.ok) { toast(result.message, 'success'); return; }
      if (input) { Shop.forms.setError(input, result.message || t('That gift card code is not valid.')); input.focus(); }
    });

    Shop.on('cart:change', render);
    Shop.on('catalog:change', render);
    Shop.on('currency:change', function () { suggestMode = null; render(); });

    draw();
    Shop.seo.set({ title: t('Your cart'), description: t('Review the items in your cart and go to checkout.') });
  });
})();

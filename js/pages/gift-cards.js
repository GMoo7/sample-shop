/* ==========================================================================
   GIFT CARDS PAGE  (gift-cards.html)
   Explains gift cards, lets a visitor check the balance of a code and shows
   a set of amounts.

   Balance: what is left on a card = its balance in config/store.config.js
   (giftCards) minus what earlier orders in this browser spent with it (the
   cart keeps that under the storage key "giftcards-used"). With a real back
   office the balance would come from your server instead.

   Buying: selling gift cards needs a payment company and something that makes
   and emails the codes. That is not part of the starter, so the "Buy" buttons
   open a note that says so, with a link to the contact page. When you have it,
   change buy() below to start your own flow.

   Safe to change: AMOUNTS (in the shop's base currency) and the wording.
   ========================================================================== */
(function () {
  'use strict';

  const AMOUNTS = [25, 50, 100, 200];           // the cards on offer, in the base currency of the shop
  const USED_KEY = 'giftcards-used';            // same storage key as js/lib/cart.js

  Shop.ready(function () {
    const { esc, qs, qsa, url } = Shop.util;
    const t = Shop.i18n.t;
    const icon = Shop.icon;
    const cfg = Shop.config || {};
    const demo = !!(cfg.store && cfg.store.demoNotice);
    const money = (n) => Shop.money.format(n);

    const form = qs('#gc-balance-form');
    const result = qs('#gc-balance-result');
    const amountList = qs('#gc-amount-list');
    let lastCode = '';                            // the code whose balance is on screen (redrawn when the currency changes)

    Shop.seo.set({
      title: t('Gift cards'),
      description: t('Give the gift of choice. Check a gift card balance and see how to redeem a gift card at checkout.')
    });

    qsa('[data-icon]').forEach((el) => { el.innerHTML = icon(el.getAttribute('data-icon'), 22); });

    /* ---- the balance of a code ------------------------------------------------------
       Counted in whole cents, the same way the cart does it. */
    const norm = (code) => String(code == null ? '' : code).trim().toUpperCase();
    const cents = (value) => Math.round((Number(value) || 0) * 100);
    const cards = () => (Array.isArray(cfg.giftCards) ? cfg.giftCards : []).filter((g) => g && g.code);

    function balanceOf(code) {
      const wanted = norm(code);
      const card = wanted ? cards().find((g) => norm(g.code) === wanted) : null;
      if (!card) return null;
      const used = (Shop.store && Shop.store.get(USED_KEY, {})) || {};
      const start = cents(card.balance);
      const left = Math.max(0, start - cents(used[wanted]));
      return { code: wanted, start: start / 100, left: left / 100 };
    }

    function showBalance(code) {
      const found = balanceOf(code);
      if (!found || !result) return false;
      lastCode = found.code;
      const empty = found.left <= 0;
      result.innerHTML = '<div class="alert alert--' + (empty ? 'warning' : 'success') + '" tabindex="-1">' + icon(empty ? 'alert' : 'gift', 20) + '<div>' +
        '<p class="alert__title">' + esc(empty ? t('This gift card has no balance left.') : t('Balance: {amount}', { amount: Shop.components.ltrText(money(found.left)) })) + '</p>' +
        '<p><span class="gc-code">' + esc(found.code) + '</span> ' +
        esc(found.left < found.start ? t('{used} of {start} has been spent.', { used: Shop.components.ltrText(money(found.start - found.left)), start: Shop.components.ltrText(money(found.start)) })
          : t('Nothing has been spent yet.')) + '</p>' +
        (empty ? '' : '<p><a class="link" href="' + esc(url('cart.html')) + '">' + esc(t('Use it in your cart')) + '</a></p>') + '</div></div>';
      result.hidden = false;
      return true;
    }

    if (form) {
      Shop.forms.bind(form, function (data) {
        const box = form.elements.code;
        if (showBalance(data.code)) {
          const alert = qs('.alert', result);
          try { alert.focus({ preventScroll: true }); } catch (err) { /* ignore */ }
          return;
        }
        lastCode = '';
        if (result) { result.hidden = true; result.innerHTML = ''; }
        Shop.forms.setError(box, t('That gift card code is not valid.'));
        box.focus();
      });
    }

    /* Sample store only: the codes to try */
    (function demoCodes() {
      const box = qs('#gc-demo');
      if (!box || !demo || !cards().length) return;
      box.innerHTML = icon('info', 20) + '<div><p>' + esc(t('Sample store: try one of these codes.')) + '</p><p class="cluster gc-demo__codes">' +
        cards().map((g) => '<button type="button" class="chip" data-try-code="' + esc(norm(g.code)) + '">' + esc(norm(g.code)) + '</button>').join('') + '</p></div>';
      box.hidden = false;
      box.addEventListener('click', function (e) {
        const btn = e.target.closest('[data-try-code]');
        if (!btn || !form) return;
        form.elements.code.value = btn.getAttribute('data-try-code');
        Shop.forms.setError(form.elements.code, '');
        showBalance(form.elements.code.value);
      });
    })();

    /* ---- the amounts ------------------------------------------------------------------ */
    function drawAmounts() {
      if (!amountList) return;
      amountList.innerHTML = AMOUNTS.map((amount) =>
        '<li class="card gc-card"><div class="gc-card__face" aria-hidden="true">' + icon('gift', 28) +
        '<span class="gc-card__store">' + esc((cfg.store && cfg.store.name) || '') + '</span></div>' +
        '<div class="gc-card__body"><p class="gc-card__amount">' + esc(money(amount)) + '</p>' +
        '<button type="button" class="btn btn--outline btn--block" data-buy-amount="' + amount + '">' +
        esc(t('Buy')) + '<span class="u-sr-only"> ' + esc(t('a {amount} gift card', { amount: Shop.components.ltrText(money(amount)) })) + '</span></button></div></li>').join('');
      const note = qs('#gc-amounts-note');
      if (note) note.textContent = t('Buying gift cards online is not switched on in this shop yet. Contact us and we will arrange one for you.');
    }

    /* Selling gift cards needs the shop owner's payment company: until then this explains it. */
    function buy(amount, opener) {
      const dialog = Shop.ui.modal({
        title: t('Gift cards are not on sale online yet'),
        size: 'sm',
        opener,
        content: '<div class="stack"><p>' + esc(t('You chose a {amount} gift card.', { amount: Shop.components.ltrText(money(amount)) })) + '</p>' +
          '<p>' + esc(t('Online gift card sales are not active in this shop yet: they need the shop\'s payment provider to be connected first. Send us a message and we will arrange your gift card for you.')) + '</p></div>',
        footer: '<div class="cluster"><a class="btn btn--primary" href="' + esc(url('contact.html')) + '">' + esc(t('Contact us')) + '</a>' +
          '<button type="button" class="btn btn--ghost" data-modal-close>' + esc(t('Close')) + '</button></div>'
      });
      return dialog;
    }

    if (amountList) {
      amountList.addEventListener('click', function (e) {
        const btn = e.target.closest('[data-buy-amount]');
        if (btn) buy(Number(btn.getAttribute('data-buy-amount')), btn);
      });
    }

    drawAmounts();
    Shop.on('currency:change', function () { drawAmounts(); if (lastCode) showBalance(lastCode); });
    Shop.on('cart:change', function () { if (lastCode) showBalance(lastCode); });      // an order may just have used the card
  });
})();

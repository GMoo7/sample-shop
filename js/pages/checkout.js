/* ==========================================================================
   CHECKOUT PAGE  (checkout.html)
   One page, five steps: 1 Contact, 2 Delivery address, 3 Delivery method,
   4 Payment, 5 Review and place order. Each step is checked before the next
   one opens; a finished step shows a short summary with an "Edit" link.

   Money: every amount shown comes from Shop.cart.totals() and is written with
   Shop.money.format. Nothing is added up here. The order itself is made by
   Shop.orders.place(), the payment by Shop.payments (see js/lib/payments.js
   for how to plug in a real payment company).

   What is remembered: what the visitor typed is kept in the browser tab
   (sessionStorage) so a refresh does not empty the form. Card details and
   passwords are never kept: those fields have no name on purpose.

   Safe to change: the wording, NO_POSTAL_CODE, and the fields in checkout.html
   (keep the name="" of each field). Delivery prices, payment choices, fees and
   countries come from config/store.config.js.
   ========================================================================== */
(function () {
  'use strict';

  const STEPS = ['contact', 'address', 'shipping', 'payment', 'review'];
  const DRAFT_KEY = 'checkout-draft';                 // name of the saved form in sessionStorage
  const NOT_SAVED = ['terms', 'shippingMethod'];      // the terms box must be ticked again; delivery lives in the cart
  const NO_POSTAL_CODE = ['United Arab Emirates', 'Hong Kong', 'Qatar', 'Bahamas', 'Panama'];   // countries without postal codes
  const ADDRESS_FIELDS = ['name', 'line1', 'line2', 'city', 'region', 'postal', 'country', 'phone'];
  /* Which step and field a problem reported by Shop.orders.place() belongs to. */
  const FIELD_HOME = {
    email: ['contact', '[name="email"]'], name: ['address', '[name="name"]'], line1: ['address', '[name="line1"]'],
    city: ['address', '[name="city"]'], country: ['address', '[name="country"]'],
    shippingMethod: ['shipping', ''], paymentMethod: ['payment', '']
  };

  Shop.ready(function () {
    const { esc, qs, qsa, url, debounce } = Shop.util;
    const t = Shop.i18n.t;
    const C = Shop.components;
    const cart = Shop.cart;
    const auth = Shop.auth;
    const forms = Shop.forms;
    const icon = Shop.icon;
    const cfg = Shop.config || {};
    const demo = !!(cfg.store && cfg.store.demoNotice);
    const money = (n) => esc(Shop.money.format(n));

    const form = qs('#checkout-form');
    const layout = qs('#co-layout');
    const emptyBox = qs('#co-empty');
    const aside = qs('#co-summary');
    if (!form || !layout || !emptyBox || !aside) return;

    Shop.seo.set({ title: t('Checkout'), description: t('Enter your details, choose delivery and payment, and place your order.') });

    const state = { open: null, done: {}, placing: false, left: false, newAccount: false, addressNote: false, emptyShown: false };
    const stepEl = (name) => qs('[data-step="' + name + '"]', form);
    const bodyOf = (name) => qs('[data-step-body]', stepEl(name));
    const input = (name) => qs('[name="' + name + '"]', form);
    const values = () => forms.serialize(form);
    const shown = (el) => !!el && el.getClientRects().length > 0;

    /* ---- the empty cart: a message instead of the form ----------------------- */
    function showEmpty() {
      state.emptyShown = true;
      layout.hidden = true;
      const soldOut = cart.items().some((l) => !l.available);
      emptyBox.innerHTML = C.emptyState({
        icon: 'bag',
        title: t('Your cart is empty'),
        text: soldOut ? t('The items in your cart have sold out, so there is nothing to check out.') : t('Add something to your cart before you check out.'),
        ctaLabel: t('Go to the shop'), ctaHref: url('shop.html')
      });
      emptyBox.hidden = false;
    }

    if (cart.count() === 0) {
      showEmpty();
      Shop.on('cart:change', function () { if (cart.count() > 0) window.location.reload(); });
      return;
    }

    /* ---- guests: allowed, or sent to the login page --------------------------- */
    if (!auth.isLoggedIn() && cfg.features && cfg.features.guestCheckout === false) {
      emptyBox.innerHTML = '<div class="alert alert--info">' + icon('info', 20) + '<p>' + esc(t('Please log in to check out. Taking you to the login page.')) + '</p></div>';
      emptyBox.hidden = false;
      auth.requireLogin();
      return;
    }

    /* ---- what the visitor typed, kept for a refresh --------------------------- */
    const draftName = (cfg.storagePrefix || 'shop:') + DRAFT_KEY;
    const draft = {
      read: function () { try { return JSON.parse(window.sessionStorage.getItem(draftName) || 'null'); } catch (err) { return null; } },
      write: function (value) { try { window.sessionStorage.setItem(draftName, JSON.stringify(value)); } catch (err) { /* storage blocked: nothing is kept */ } },
      clear: function () { try { window.sessionStorage.removeItem(draftName); } catch (err) { /* ignore */ } }
    };
    /* Who the saved form belongs to: it is only put back for the same visitor (the same account, or a guest). */
    const draftOwner = () => { const me = auth.user(); return me ? String(me.id || me.email || 'account') : 'guest'; };
    function saveDraft() {
      if (state.left) return;
      const data = values();
      NOT_SAVED.forEach((name) => { delete data[name]; });
      draft.write({ owner: draftOwner(), values: data, done: STEPS.filter((s) => state.done[s]), open: state.open });
    }
    const saveDraftSoon = debounce(saveDraft, 250);

    /* ---- gentle redraw: change only what is different (keeps focus and typing) - */
    const keyOf = (n) => (n.nodeType === 1 ? n.getAttribute('data-key') || n.getAttribute('data-cart-line') : null);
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
      if (next.length && next.every(keyOf)) {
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
    }

    /* ---- small readers --------------------------------------------------------- */
    const shipRows = () => ((cfg.shipping && Array.isArray(cfg.shipping.methods)) ? cfg.shipping.methods.filter((m) => m && m.id) : []);
    const countries = ((cfg.shipping && Array.isArray(cfg.shipping.countries)) ? cfg.shipping.countries : []).filter(Boolean).map(String);
    const payMethods = () => Shop.payments.methods();
    const hasShipping = shipRows().length > 0;
    const steps = () => STEPS.filter((s) => s !== 'shipping' || hasShipping);

    /* Same test as Shop.orders.place(): a delivery method marked pickup needs no address. */
    function isPickup() {
      const chosen = cart.shipping();
      const row = chosen ? shipRows().find((m) => m.id === chosen.id) : null;
      return !!(row && (row.pickup === true || row.id === 'pickup'));
    }
    const pickupRow = () => shipRows().find((m) => m.pickup === true || m.id === 'pickup') || null;

    const savedList = () => (auth.isLoggedIn() ? auth.addresses() : []);
    function choice() {
      const radio = qs('input[name="addressChoice"]:checked', form);
      return radio ? radio.value : 'new';
    }
    const chosenSaved = () => savedList().find((a) => a.id === choice()) || null;
    const usingSaved = () => !isPickup() && !!chosenSaved();

    function paymentId() {
      const radio = qs('input[name="paymentMethod"]:checked', form);
      return radio ? radio.value : '';
    }
    /* Nothing left to pay (a gift card pays for everything, or a code makes the order free):
       then no payment method is needed. The payment fee is left out, it only applies when something is paid. */
    function isCovered() {
      const totals = cart.totals();
      return cart.count() > 0 && totals.total - (Number(totals.fee) || 0) <= 0;
    }
    function coveredByGiftCard() { return cart.totals().giftCard > 0; }
    function paymentForOrder() {
      if (!isCovered()) return paymentId();
      const list = payMethods();
      const free = list.find((m) => !m.fee) || list[0];
      return free ? free.id : '';
    }

    function shippingAddress() {
      if (isPickup()) return null;
      const saved = chosenSaved();
      const from = saved || values();
      const out = { label: saved ? saved.label || '' : '' };
      ADDRESS_FIELDS.forEach((f) => { out[f] = from[f] || ''; });
      return out;
    }
    function billingAddress() {
      const v = values();
      if (isPickup() || v.billingSame) return null;          // the order then uses the delivery address
      return { label: '', name: v.bill_name, line1: v.bill_line1, line2: v.bill_line2, city: v.bill_city, region: v.bill_region, postal: v.bill_postal, country: v.bill_country, phone: '' };
    }
    function contactInfo() {
      const v = values();
      const me = auth.user();
      const saved = usingSaved() ? chosenSaved() : null;
      return {
        email: v.email,
        name: saved ? saved.name : v.name,
        phone: saved ? (saved.phone || (me && me.phone) || '') : v.phone
      };
    }

    /* ---- messages inside a step -------------------------------------------------- */
    function stepAlert(name, message, focus) {
      const box = qs('[data-step-alert]', stepEl(name));
      if (!box) return;
      box.hidden = !message;
      box.innerHTML = message ? icon('alert', 20) + '<p>' + esc(message) + '</p>' : '';
      if (message && focus) {
        try { box.focus({ preventScroll: true }); } catch (err) { /* ignore */ }
        box.scrollIntoView({ block: 'center' });
      }
    }

    /* ---- step 1: account note ------------------------------------------------------ */
    function drawAccount() {
      const me = auth.user();
      const box = qs('[data-account-box]', form);
      const guest = qs('[data-guest-account]', form);
      if (me) {
        box.innerHTML = '<p class="co-account">' + icon('user', 18) + '<span>' + esc(t('Signed in as {name}', { name: me.name || me.email })) + '</span></p>';
      } else {
        const link = '<a class="link" href="' + esc(url('login.html', { next: 'checkout.html' })) + '">' + esc(t('Sign in')) + '</a>';
        box.innerHTML = '<p class="co-account">' + icon('user', 18) + '<span>' +
          esc(t('Have an account? {link} for a faster checkout.', { link: '\u0001' })).replace('\u0001', link) + '</span></p>';
      }
      guest.hidden = !!me;
      if (me) input('createAccount').checked = false;
      qs('[data-password-field]', form).hidden = !input('createAccount').checked;
    }

    /* ---- step 2: saved addresses, pickup, postal code ------------------------------- */
    const oneLine = (a) => [a.line1, a.line2, [a.city, a.region, a.postal].filter(Boolean).join(', '), a.country].filter(Boolean).join(', ');

    function drawAddresses(wanted) {
      const box = qs('[data-saved-addresses]', form);
      const list = savedList();
      if (!list.length) { box.innerHTML = ''; return; }
      const current = qs('input[name="addressChoice"]:checked', form);
      let pick = wanted || (current ? current.value : '');
      // nothing chosen yet (or the chosen one is gone): start on the default address
      if (pick !== 'new' && !list.some((a) => a.id === pick)) pick = (list.find((a) => a.isDefault) || list[0]).id;
      const card = (value, title, text, badge) =>
        '<label class="radio-card"><input type="radio" name="addressChoice" value="' + esc(value) + '"' + (value === pick ? ' checked' : '') + '>' +
        '<span class="radio-card__body"><span class="radio-card__title">' + esc(title) + (badge ? ' <span class="badge badge--neutral">' + esc(badge) + '</span>' : '') + '</span>' +
        (text ? '<span class="radio-card__text">' + esc(text) + '</span>' : '') + '</span></label>';
      box.innerHTML = '<legend class="u-sr-only">' + esc(t('Choose a delivery address')) + '</legend>' +
        list.map((a) => card(a.id, [a.label, a.name].filter(Boolean).join(' \u00b7 ') || t('Saved address'), oneLine(a), a.isDefault ? t('Default') : '')).join('') +
        card('new', t('Use a new address'), '', '');
    }

    function syncPostal() {
      const postal = input('postal');
      const country = input('country');
      const none = !!country && NO_POSTAL_CODE.indexOf(country.value) >= 0;
      postal.setAttribute('data-rules', none ? 'postal' : 'required|postal');
      qs('[data-postal-field]', form).classList.toggle('form-field--required', !none);
      if (none && postal.getAttribute('aria-invalid') === 'true' && !postal.value.trim()) forms.setError(postal, '');
    }

    function syncAddressMode() {
      const pickup = isPickup();
      const me = auth.user();
      const hasSaved = savedList().length > 0;
      const fromSaved = !pickup && hasSaved && choice() !== 'new';
      qs('[data-pickup-note]', form).hidden = !pickup;
      qs('[data-saved-addresses]', form).hidden = pickup || !hasSaved;
      qs('[data-address-fields]', form).hidden = fromSaved;
      qs('[data-address-only]', form).hidden = pickup;
      qs('[data-save-address]', form).hidden = !me || pickup;
      qs('[data-billing-wrap]', form).hidden = pickup;
      qs('[data-billing-fields]', form).hidden = !!input('billingSame').checked;
      qs('[data-pickup-link]', form).hidden = pickup || !pickupRow();
      qs('[data-address-title]', form).textContent = pickup ? t('Pickup details') : t('Delivery address');
      // name and phone are needed for a pickup too: start from what we already know
      if (!input('name').value) input('name').value = (chosenSaved() && chosenSaved().name) || (me && me.name) || '';
      if (!input('phone').value) input('phone').value = (chosenSaved() && chosenSaved().phone) || (me && me.phone) || '';
      syncPostal();
    }

    /* ---- step 3 and 4: the choices ----------------------------------------------------- */
    function optionCard(name, id, title, text, end, checked) {
      return '<label class="radio-card co-option"><input type="radio" name="' + name + '" value="' + esc(id) + '"' + (checked ? ' checked' : '') + '>' +
        '<span class="radio-card__body co-option__body"><span class="co-option__main"><span class="radio-card__title">' + esc(title) + '</span>' +
        (text ? '<span class="radio-card__text">' + esc(text) + '</span>' : '') + '</span>' +
        (end ? '<span class="co-option__price">' + end + '</span>' : '') + '</span></label>';
    }

    function drawShipping() {
      patch(qs('[data-shipping-options]', form), cart.shippingMethods().map((m) => {
        const was = m.free && m.basePrice > 0 ? '<del class="co-option__was">' + money(m.basePrice) + '</del> ' : '';
        const price = was + (m.free ? '<span class="co-option__free">' + esc(t('Free')) + '</span>' : money(m.price));
        return optionCard('shippingMethod', m.id, t(m.name), m.eta ? t(m.eta) : '', price, m.selected);
      }).join(''));
    }

    function drawPayments(wanted) {
      const list = payMethods();
      let pick = wanted || paymentId();
      if (!list.some((m) => m.id === pick)) pick = list.length ? list[0].id : '';
      qs('[data-payment-options]', form).innerHTML = list.map((m) =>
        optionCard('paymentMethod', m.id, t(m.label), m.note ? t(m.note) : '',
          m.fee > 0 ? C.ltr('+ ' + money(m.fee)) + ' <span class="co-option__fee">' + esc(t('fee')) + '</span>' : '', m.id === pick)).join('');
    }

    let mounted = null;
    function syncPayment() {
      const covered = isCovered();
      const method = Shop.payments.get(paymentId());
      cart.setPaymentFee(covered || !method ? 0 : method.fee);      // sets the amount, so it can never be added twice
      const coveredNote = qs('[data-covered-note]', form);
      coveredNote.hidden = !covered;
      const coveredTitle = qs('strong', coveredNote);
      if (coveredTitle) coveredTitle.textContent = coveredByGiftCard() ? t('Your gift card covers the whole order.') : t('This order is free.');
      qs('[data-pay-area]', form).hidden = covered;
      if (method && mounted !== method.id) {
        Shop.payments.mount(method.id, qs('[data-pay-box]', form));
        mounted = method.id;
      }
      const note = qs('[data-pay-demo]', form);
      const showNote = demo && !!method && method.id === 'card';
      note.hidden = !showNote;
      if (showNote && !note.innerHTML) {
        note.innerHTML = icon('info', 20) + '<p>' + esc(t('Sample checkout: no money is taken. Card {ok} is accepted, card {no} is declined. Use any future date and any 3 digits.',
          { ok: '4242 4242 4242 4242', no: '4000 0000 0000 0002' })) + '</p>';
      }
    }

    /* ---- the summary column --------------------------------------------------------- */
    function giftHtml() {
      const card = cart.giftCard();
      if (card) {
        return '<div class="summary__coupon co-gift"><p class="summary__coupon-label">' + esc(t('Gift card')) + '</p>' +
          '<p class="co-gift__applied"><span class="summary__code">' + esc(card.code) + '</span> ' +
          '<span>' + esc(t('{used} used of {balance}', { used: C.ltrText(Shop.money.format(card.applied)), balance: C.ltrText(Shop.money.format(card.balance)) })) + '</span> ' +
          '<button type="button" class="summary__remove" data-giftcard-remove aria-label="' + esc(t('Remove gift card')) + '">' + esc(t('Remove')) + '</button></p></div>';
      }
      return '<form class="summary__coupon co-gift" data-giftcard-form novalidate><div class="form-field">' +
        '<label class="summary__coupon-label" for="co-gift-code">' + esc(t('Gift card')) + '</label>' +
        '<div class="input-group"><input class="input" id="co-gift-code" name="giftcard" type="text" autocomplete="off" autocapitalize="characters"' +
        ' spellcheck="false" placeholder="' + esc(t('Gift card code')) + '">' +
        '<button type="submit" class="btn btn--outline">' + esc(t('Apply')) + '</button></div></div></form>';
    }

    function drawAside(totals) {
      const lines = cart.items();
      const gone = lines.filter((l) => !l.available);
      patch(qs('[data-part="items"]', aside),
        '<div class="co-summary__head"><h2 class="summary__title">' + esc(t('Order summary')) + '</h2>' +
        '<a class="link co-summary__edit" href="' + esc(url('cart.html')) + '">' + esc(t('Edit cart')) + '</a></div>' +
        '<div class="co-lines">' + lines.filter((l) => l.available).map((l) => C.cartLine(l, { editable: false, compact: true })).join('') + '</div>');
      patch(qs('[data-part="soldout"]', aside), gone.length
        ? '<div class="alert alert--warning">' + icon('alert', 20) + '<p>' +
          esc(t('Sold out and left out of this order: {names}', { names: gone.map((l) => l.product.name).join(', ') })) + '</p></div>'
        : '');
      patch(qs('[data-part="totals"]', aside), C.summary(totals, { showCoupon: true }).replace(/<\/div>$/, () => giftHtml() + '</div>'));
    }

    function fitAside() {
      const room = window.innerHeight - 100;                      // sticky only when the whole box fits on screen
      aside.classList.toggle('co-summary--sticky', aside.offsetHeight <= room);
    }

    /* ---- the short summaries of finished steps ------------------------------------------ */
    function summaryOf(name) {
      const v = values();
      if (name === 'contact') {
        return '<p>' + esc(v.email) + '</p>' +
          (!auth.isLoggedIn() && v.createAccount ? '<p class="co-step__muted">' + esc(t('An account is created when you place the order.')) + '</p>' : '');
      }
      if (name === 'address') {
        const who = contactInfo();
        if (isPickup()) return '<p>' + esc(t('Store pickup')) + '</p><p class="co-step__muted">' + esc([who.name, who.phone ? C.ltrText(who.phone) : ''].filter(Boolean).join(' \u00b7 ')) + '</p>';
        const a = shippingAddress() || {};
        const bill = billingAddress();
        return '<p>' + [a.name, a.line1, a.line2, [a.city, a.region, a.postal].filter(Boolean).join(', '), a.country].filter(Boolean).map((line) => C.bdi(esc(line))).join('<br>') + '</p>' +
          (a.phone || who.phone ? '<p class="co-step__muted">' + C.ltr(esc(a.phone || who.phone)) + '</p>' : '') +
          '<p class="co-step__muted">' + esc(bill ? t('Billing address: {address}', { address: [bill.name, oneLine(bill)].filter(Boolean).join(', ') }) : t('Billing address: same as delivery')) + '</p>';
      }
      if (name === 'shipping') {
        const m = cart.shipping();
        if (!m) return '';
        return '<p>' + esc(t(m.name)) + ' <span class="co-step__muted">\u00b7 ' + (m.free ? esc(t('Free')) : money(m.price)) + '</span></p>' +
          (m.eta ? '<p class="co-step__muted">' + esc(t(m.eta)) + '</p>' : '');
      }
      if (name === 'payment') {
        if (isCovered()) return '<p>' + esc(coveredByGiftCard() ? t('Paid in full with your gift card') : t('Nothing to pay')) + '</p>';
        const m = Shop.payments.get(paymentId());
        if (!m) return '';
        const number = qs('[data-pay-box] [data-pay="number"]', form);
        const digits = number ? String(number.value).replace(/\D/g, '') : '';
        return '<p>' + esc(t(m.label)) + (digits.length >= 4 ? ' <span class="co-step__muted">\u00b7 ' + esc(t('ending {last4}', { last4: digits.slice(-4) })) + '</span>' : '') + '</p>' +
          (m.fee > 0 ? '<p class="co-step__muted">' + esc(t('Includes a {fee} payment fee', { fee: C.ltrText(Shop.money.format(m.fee)) })) + '</p>' : '');
      }
      return '';
    }

    function drawSteps() {
      const list = steps();
      STEPS.forEach((name) => {
        const el = stepEl(name);
        const at = list.indexOf(name);
        el.hidden = at < 0;
        if (at < 0) return;
        const open = state.open === name;
        const done = !!state.done[name] && !open;
        el.classList.toggle('is-open', open);
        el.classList.toggle('is-done', done);
        el.classList.toggle('is-locked', !open && !done);
        bodyOf(name).hidden = !open;
        const num = qs('.co-step__num', el);
        const mark = done ? 'done' : String(at + 1);
        if (num.getAttribute('data-mark') !== mark) { num.setAttribute('data-mark', mark); num.innerHTML = done ? icon('check', 14) : String(at + 1); }
        const summary = qs('[data-step-summary]', el);
        if (summary) { summary.hidden = !done; patch(summary, done ? summaryOf(name) : ''); summary.hidden = !done; }
        const edit = qs('[data-step-edit]', el);
        if (edit) edit.hidden = !done;
      });
      // the progress row at the top: Details (steps 1-3) then Payment (steps 4-5)
      const paying = state.open === 'payment' || state.open === 'review';
      const details = qs('[data-progress="details"]');
      const payment = qs('[data-progress="payment"]');
      if (details && payment) {
        details.classList.toggle('is-active', !paying);
        details.classList.toggle('is-done', paying);
        payment.classList.toggle('is-active', paying);
        if (paying) { details.removeAttribute('aria-current'); payment.setAttribute('aria-current', 'step'); }
        else { payment.removeAttribute('aria-current'); details.setAttribute('aria-current', 'step'); }
      }
    }

    function drawAll() {
      const totals = cart.totals();
      drawAside(totals);
      drawShipping();
      syncAddressMode();
      drawSteps();
      patch(qs('[data-review-totals]', form), C.summary(totals, { title: t('Order total') }));
      const total = Shop.money.format(totals.total);
      qsa('[data-total]').forEach((el) => { if (el.textContent !== total) el.textContent = total; });
      fitAside();
    }

    /* ---- checking a step ------------------------------------------------------------------ */
    function check(name, show) {
      const body = bodyOf(name);
      stepAlert(name, '');
      if (name === 'address' && usingSaved()) {
        const a = chosenSaved();
        let problem = '';
        if (!a.name || !a.line1 || !a.city || !a.country) problem = t('This saved address is not complete. Choose another one or enter a new address.');
        else if (countries.length && countries.indexOf(a.country) < 0) problem = t('Sorry, we do not deliver to {country}. Choose another address.', { country: a.country });
        if (problem) { if (show) stepAlert(name, problem, true); return false; }
      }
      if (name === 'shipping') {
        if (cart.shipping()) return true;
        if (show) stepAlert(name, t('Please choose a delivery option.'), true);
        return false;
      }
      if (name === 'payment') {
        if (isCovered()) return true;
        const result = Shop.payments.validate(paymentId());
        if (result.ok) return true;
        if (show && !result.field) stepAlert(name, result.message, true);      // card mistakes are shown under their fields
        return false;
      }
      return forms.validate(body, { focus: !!show });
    }

    /* Checks a closed step without showing anything (its fields must be on screen for a moment). */
    function quietCheck(name) {
      const body = bodyOf(name);
      const was = body.hidden;
      body.hidden = false;
      const ok = check(name, false);
      if (!ok) { forms.clearErrors(body); stepAlert(name, ''); }
      body.hidden = was;
      return ok;
    }

    /* ---- moving between steps ------------------------------------------------------------- */
    function focusStep(name) {
      const el = stepEl(name);
      let target = null;
      if (name !== 'review') {
        const fields = qsa('input, select, textarea', bodyOf(name)).filter((f) => f.type !== 'hidden' && !f.disabled && (shown(f) || (f.type === 'radio' && shown(f.closest('label')))));
        target = fields[0] || null;
        if (target && target.type === 'radio' && !target.checked) target = fields.find((f) => f.type === 'radio' && f.name === target.name && f.checked) || target;
      }
      if (!target) target = qs('.co-step__title', el);
      try { target.focus({ preventScroll: true }); } catch (err) { /* ignore */ }
      el.scrollIntoView({ block: 'start' });
    }

    function open(name, opts) {
      const o = opts || {};
      state.open = name;
      if (name === 'address' && state.addressNote) {
        state.addressNote = false;
        stepAlert('address', t('Please add your delivery address to continue.'));
      }
      drawAll();
      saveDraft();
      if (o.focus !== false) focusStep(name);
    }

    const firstOpenStep = () => steps().find((s) => s !== 'review' && !state.done[s]) || 'review';

    function next(name) {
      if (!check(name, true)) return;
      state.done[name] = true;
      open(firstOpenStep());
    }

    function edit(name) {
      const current = state.open;
      // a finished step that was reopened must still be right before another one is opened
      if (current && current !== name && current !== 'review' && state.done[current] && !check(current, true)) return;
      open(name);
    }

    /* ---- placing the order ------------------------------------------------------------------ */
    const placeButton = qs('#co-place');

    function fail(err) {
      const code = err && err.code;
      const message = (err && err.message) || t('Something went wrong. Please try again.');
      drawAccount();
      syncPayment();
      if (code === 'payment') {
        state.done.payment = false;
        open('payment', { focus: false });
        stepAlert('payment', message, true);                       // near the payment fields, and focused
        return;
      }
      if (code === 'account') {
        open('contact', { focus: false });
        stepAlert('contact', message, true);
        return;
      }
      if (code === 'empty') { showEmpty(); return; }
      if (code === 'login') { auth.requireLogin(); return; }
      if (code === 'busy') { open(state.open, { focus: false }); Shop.ui.toast(message, { type: 'warning' }); return; }
      const home = err && err.field ? FIELD_HOME[err.field] : null;
      if (home) {
        state.done[home[0]] = false;
        open(home[0], { focus: false });
        const target = home[1] ? qs(home[1], form) : null;
        if (target && shown(target)) {
          stepAlert(home[0], message);
          forms.setError(target, message);
          target.focus({ preventScroll: true });
          (target.closest('.form-field') || target).scrollIntoView({ block: 'center' });
        } else {
          stepAlert(home[0], message, true);
        }
        return;
      }
      open('review', { focus: false });
      stepAlert('review', message, true);
    }

    function place() {
      if (state.placing || state.left) return;                       // double click, double Enter
      const missing = steps().find((s) => s !== 'review' && !state.done[s]);
      if (missing) { open(missing); return; }
      if (!check('review', true)) return;

      const v = values();
      const wantsAccount = !auth.isLoggedIn() && !!v.createAccount;
      const password = wantsAccount ? qs('#co-password', form).value : '';
      const contact = contactInfo();
      const pickup = isPickup();
      const newAddress = !pickup && !chosenSaved();
      const address = shippingAddress();

      state.placing = true;
      Shop.ui.loading(placeButton, true);
      form.setAttribute('aria-busy', 'true');
      stepAlert('review', '');

      Promise.resolve()
        .then(() => (wantsAccount ? auth.register({ name: contact.name, email: contact.email, password }) : { ok: true }))
        .then((account) => {
          if (!account || !account.ok) {
            const problem = new Error((account && (account.error || account.message)) || t('The account could not be created. Please try again.'));
            problem.code = 'account';
            throw problem;
          }
          if (wantsAccount) state.newAccount = true;
          return Shop.orders.place({
            contact, shippingAddress: address, billingAddress: billingAddress(),
            shippingMethod: (cart.shipping() || {}).id, paymentMethod: paymentForOrder(), notes: v.notes
          });
        })
        .then((order) => {
          state.left = true;
          try {
            if (auth.isLoggedIn() && newAddress && address && (v.saveAddress || state.newAccount)) auth.saveAddress(address);
          } catch (err) { /* the order is placed: a failed extra must not stop the customer */ }
          try {
            if (v.newsletter && Shop.newsletter) { const sent = Shop.newsletter.subscribe(contact.email); if (sent && sent.catch) sent.catch(() => {}); }
          } catch (err) { /* ignore */ }
          draft.clear();
          window.location.href = url('order-confirmation.html', { id: order.id });
        })
        .catch((err) => {
          state.placing = false;
          Shop.ui.loading(placeButton, false);
          form.removeAttribute('aria-busy');
          fail(err);
        });
    }

    /* ---- first drawing ------------------------------------------------------------------------ */
    (function setUp() {
      // country list
      const select = qs('[data-country-select]', form);
      if (countries.length) {
        select.innerHTML = (countries.length > 1 ? '<option value="">' + esc(t('Choose a country')) + '</option>' : '') +
          countries.map((c) => '<option value="' + esc(c) + '">' + esc(t(c)) + '</option>').join('');
      } else {                                                       // no list in the settings: a plain text box
        const box = document.createElement('input');
        box.className = 'input'; box.id = select.id; box.name = 'country'; box.type = 'text';
        box.setAttribute('autocomplete', 'shipping country-name');
        box.setAttribute('data-rules', 'required|max:80');
        select.replaceWith(box);
      }
      qs('[data-toggle-icon]', aside).innerHTML = icon('bag', 18);
      qs('[data-place-icon]', form).innerHTML = icon('lock', 18);
      const note = qs('[data-review-note]', form);
      note.textContent = demo ? t('Sample store: no real order is sent and no money is taken.') : '';
      note.hidden = !demo;

      const me = auth.user();
      let saved = draft.read();
      if (saved && saved.owner !== draftOwner()) {
        if (saved.owner === 'guest' && me && saved.values && typeof saved.values === 'object') {
          // the same visitor signed in half-way: keep what they typed, but use the account's own email
          delete saved.values.email;
          delete saved.values.createAccount;
        } else { draft.clear(); saved = null; }                      // typed by another account in this tab: never shown
      }
      const kept = saved && saved.values && typeof saved.values === 'object' ? saved.values : null;

      drawAccount();
      drawAddresses(kept ? kept.addressChoice : null);
      drawPayments(kept ? kept.paymentMethod : null);

      if (kept) {
        const data = Object.assign({}, kept);
        NOT_SAVED.forEach((name) => { delete data[name]; });
        delete data.addressChoice;                                   // already applied above (it may no longer exist)
        delete data.paymentMethod;
        forms.fill(form, data);
      }
      if (me) {
        if (!input('email').value) input('email').value = me.email || '';
        input('createAccount').checked = false;
      }
      drawAccount();
      layout.hidden = false;
      emptyBox.hidden = true;
      syncPayment();
      drawAll();

      // which steps are already finished
      const wasDone = kept && Array.isArray(saved.done) ? saved.done : (me ? ['contact'] : []);
      const method = Shop.payments.get(paymentId());
      const needsFields = !!(method && method.provider && typeof method.provider.validate === 'function');
      steps().some((name) => {
        if (name === 'review' || wasDone.indexOf(name) < 0) return true;
        if (name === 'payment') { if (needsFields && !isCovered()) return true; state.done.payment = true; return false; }   // card details are never kept
        if (!quietCheck(name)) return true;
        state.done[name] = true;
        return false;
      });
      const first = firstOpenStep();
      const wanted = kept && steps().indexOf(saved.open) >= 0 ? saved.open : first;
      const reachable = wanted === first || !!state.done[wanted] || (wanted === 'review' && first === 'review');
      open(reachable ? wanted : first, { focus: false });
    })();

    /* ---- what the visitor can do ---------------------------------------------------------------- */
    form.addEventListener('input', saveDraftSoon);

    form.addEventListener('change', function (e) {
      const el = e.target;
      const name = el && el.name;
      if (name === 'createAccount') qs('[data-password-field]', form).hidden = !el.checked;
      else if (name === 'billingSame' || name === 'addressChoice') syncAddressMode();
      else if (name === 'country') syncPostal();
      else if (name === 'shippingMethod' && el.checked) {
        const result = cart.setShipping(el.value) || {};
        if (result.ok === false) stepAlert('shipping', result.message, true);
      } else if (name === 'paymentMethod' && el.checked) {
        stepAlert('payment', '');
        onCartChange();
      }
      saveDraftSoon();
    });

    form.addEventListener('click', function (e) {
      const nextBtn = e.target.closest('[data-step-next]');
      if (nextBtn) { next(nextBtn.closest('[data-step]').getAttribute('data-step')); return; }
      const editBtn = e.target.closest('[data-step-edit]');
      if (editBtn) { edit(editBtn.closest('[data-step]').getAttribute('data-step')); return; }
      if (e.target.closest('[data-choose-pickup]')) {
        const row = pickupRow();
        if (row) { cart.setShipping(row.id); focusStep('address'); }
      }
    });

    /* Enter in a field: carry on with the open step. The real submit is the "Place order" button. */
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (state.open === 'review') place();
      else if (state.open) next(state.open);
    });

    // the summary column: fold-out on phones, gift card
    const toggle = qs('#co-summary-toggle');
    toggle.addEventListener('click', function () {
      const openNow = !aside.classList.toggle('is-collapsed');
      toggle.setAttribute('aria-expanded', openNow ? 'true' : 'false');
      qs('[data-toggle-text]', toggle).textContent = openNow ? t('Hide order summary') : t('Show order summary');
    });
    qs('[data-toggle-text]', toggle).textContent = t('Show order summary');

    aside.addEventListener('submit', function (e) {
      const gift = e.target.closest('[data-giftcard-form]');
      if (!gift) return;
      e.preventDefault();
      const box = qs('input[name="giftcard"]', gift);
      const result = cart.applyGiftCard(box ? box.value : '') || {};
      if (result.ok) {
        Shop.ui.toast(result.message, { type: 'success' });
        const off = qs('[data-giftcard-remove]', aside);
        if (off) off.focus({ preventScroll: true });
      } else if (box) {
        forms.setError(box, result.message || t('That gift card code is not valid.'));
        box.focus();
      }
    });
    aside.addEventListener('click', function (e) {
      if (!e.target.closest('[data-giftcard-remove]')) return;
      cart.removeGiftCard();
      Shop.ui.toast(t('Gift card removed'), { type: 'info' });
      const box = qs('[data-giftcard-form] input', aside);
      if (box) box.focus({ preventScroll: true });
    });

    /* ---- keeping up with changes ------------------------------------------------------------------ */
    let syncing = false;
    let wasPickup = isPickup();

    function onCartChange() {
      if (state.left || state.placing || syncing) return;
      if (cart.count() === 0) { showEmpty(); return; }
      if (state.emptyShown) { window.location.reload(); return; }
      syncing = true;
      try { syncPayment(); } finally { syncing = false; }          // may change the payment fee, which changes the totals
      const active = document.activeElement;
      const inTotals = !!active && aside.contains(active);
      drawAll();
      // delivery <-> pickup: the address step may no longer be complete
      const pickup = isPickup();
      if (pickup !== wasPickup) {
        wasPickup = pickup;
        if (state.done.address && state.open !== 'address' && !quietCheck('address')) {
          state.done.address = false;
          state.addressNote = true;
          drawSteps();
        }
      }
      if (inTotals && !aside.contains(document.activeElement)) {    // the focused control was redrawn away
        const target = qs('[data-coupon-remove]', aside) || qs('[data-coupon-form] input', aside) || qs('[data-part="totals"]', aside);
        if (target) { try { target.focus({ preventScroll: true }); } catch (err) { /* ignore */ } }
      }
      saveDraftSoon();
    }

    Shop.on('cart:change', onCartChange);
    Shop.on('catalog:change', onCartChange);
    Shop.on('currency:change', function () { drawPayments(); mounted = null; onCartChange(); });
    Shop.on('auth:change', function (e) {
      if (e && e.action === 'logout') draft.clear();          // the next person at this screen must not see the details
      if (state.left) return;
      const kept = choice();
      drawAccount();
      drawAddresses(kept);
      if (!state.placing) drawAll();
      else syncAddressMode();
    });
    window.addEventListener('resize', debounce(fitAside, 150));
    window.addEventListener('pagehide', saveDraft);
    // Back button after an order: never show the old page again with what was typed (card number, old totals).
    window.addEventListener('pageshow', function (e) { if (e.persisted) location.reload(); });
  });
})();

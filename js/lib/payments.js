/* ==========================================================================
   PAYMENTS  -  Shop.payments
   The payment step of the checkout. The list of payment choices comes from
   config.payments. Each choice can have a "provider": the code that shows its
   fields and takes the payment.

   THE BUILT-IN PROVIDERS ARE SAMPLES. NO MONEY IS TAKEN. They wait a moment
   and say "paid" so the whole checkout can be tried out.
     Test card that works:      4242 4242 4242 4242  (any future date, any CVC)
     Test card that is refused: 4000 0000 0000 0002

   HOW TO TAKE REAL PAYMENTS (Stripe, PayPal, JazzCash, Easypaisa, ...)
     1. Open an account with the payment company and get their "public" key
        and their script for web pages.
     2. Register your own provider. It replaces the sample with the same id:

          Shop.payments.register('card', {
            label: 'Credit or debit card',
            mount: function (box) {  ...let the payment company draw its own card fields inside box...  },
            validate: function () { return { ok: true }; },
            pay: function (order) {
              // order.id, order.totals.total, order.currency, order.contact.email are ready to use
              return theirLibrary.pay(...).then(function (result) {
                return { ok: true, reference: result.id, last4: result.last4 };   // or { ok: false, message: 'Why it failed' }
              });
            }
          });

        Put that code in its own file and load it with  data-extra="js/my-payments.js"  on the checkout page.
     3. NEVER send card numbers to your own server and never save them. Let the
        payment company's fields collect the card: they give you back a token
        or a reference, and that is the only thing your shop keeps.
     4. A provider for "pay later" methods (cash on delivery, bank transfer)
        returns { ok: true, reference: '...', paid: false } so the order waits as "pending".
     To add a new payment choice, add a row to config.payments and register a
     provider with the same id. Set  enabled: false  on a row to hide it.

   Public API
     methods()            -> config.payments rows as [{id, name, note, fee, label, provider}]
     get(id)              -> one of those, or null
     register(id, {label?, mount?(box), validate?() -> {ok, message}, pay(order) -> Promise<{ok, reference, last4?, message?}>})
     mount(id, box)       draws the fields of that method inside the element box (card form, or a short note)
     validate(id)         -> {ok, message}
     pay(id, orderDraft)  -> Promise<{ok, reference, last4?, brand?, paid?, message?}>   (never rejects)
     sampleDelay          how long the sample providers "think", in milliseconds
     cardBrand(number), luhn(number)   small helpers

   The card number, expiry and CVC are read from the form only at the moment of
   paying and are never saved. Only the last 4 digits are handed on.

   Safe to change: sampleDelay, the wording of notes and messages.
   ========================================================================== */
(function () {
  'use strict';
  const Shop = (window.Shop = window.Shop || {});

  const DECLINED_TEST_CARD = '4000000000000002';
  const providers = {};
  let counter = 0;

  /* ---- small helpers that still work if another library is missing ------ */
  const cfg = () => Shop.config || window.SHOP_CONFIG || {};
  const fill = (text, vars) => String(text).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] != null ? vars[k] : m));
  const t = (text, vars) => (Shop.i18n && Shop.i18n.t ? Shop.i18n.t(text, vars) : fill(text, vars));
  const esc = (value) => (Shop.util && Shop.util.esc ? Shop.util.esc(value)
    : String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const show = (value) => (Shop.money && Shop.money.format ? Shop.money.format(value) : (Number(value) || 0).toFixed(2));
  const digitsOf = (value) => String(value == null ? '' : value).replace(/\D/g, '');
  const demo = () => !(cfg().store && cfg().store.demoNotice === false);

  function wait() {
    const ms = Math.max(0, Number(api.sampleDelay) || 0);
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /* A reference like PAY-7K3M9Q, as a real payment company would give back. */
  function reference(prefix) {
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) code += letters[Math.floor(Math.random() * letters.length)];
    return (prefix || 'PAY') + '-' + code;
  }

  /* ---- card helpers --------------------------------------------------------- */
  function luhn(number) {
    const digits = digitsOf(number);
    if (digits.length < 12 || digits.length > 19) return false;
    let sum = 0, double = false;
    for (let i = digits.length - 1; i >= 0; i--) {
      let d = Number(digits[i]);
      if (double) { d *= 2; if (d > 9) d -= 9; }
      sum += d;
      double = !double;
    }
    return sum % 10 === 0;
  }

  function cardBrand(number) {
    const d = digitsOf(number);
    if (/^4/.test(d)) return 'Visa';
    if (/^(5[1-5]|2(2[2-9]|[3-6]\d|7[01]|720))/.test(d)) return 'Mastercard';
    if (/^3[47]/.test(d)) return 'American Express';
    if (/^(6011|65|64[4-9])/.test(d)) return 'Discover';
    if (/^35/.test(d)) return 'JCB';
    if (/^62/.test(d)) return 'UnionPay';
    return '';
  }

  function groupNumber(value) {
    const d = digitsOf(value).slice(0, 19);
    if (/^3[47]/.test(d)) return [d.slice(0, 4), d.slice(4, 10), d.slice(10, 15)].filter(Boolean).join(' ');   // Amex: 4-6-5
    return d.replace(/(.{4})(?=.)/g, '$1 ');
  }

  /* '' when fine, otherwise what is wrong. Accepts 08/27 and 08/2027. */
  function expiryProblem(value) {
    const m = /^\s*(\d{1,2})\s*\/\s*(\d{2}|\d{4})\s*$/.exec(String(value || ''));
    if (!m) return t('Enter the expiry date as MM/YY.');
    const month = Number(m[1]);
    const year = m[2].length === 2 ? 2000 + Number(m[2]) : Number(m[2]);
    if (month < 1 || month > 12) return t('Enter the expiry date as MM/YY.');
    const now = new Date();
    if (year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth() + 1)) return t('This card has expired.');
    if (year > now.getFullYear() + 25) return t('Enter the expiry date as MM/YY.');
    return '';
  }

  /* Writes the expiry date as MM/YY while it is typed (082027 or 08/2027 also end up as 08/27). */
  function tidyExpiry(input, deleting) {
    if (!input) return;
    let d = digitsOf(input.value);
    if (d.length >= 6) d = d.slice(0, 2) + d.slice(4, 6);          // MMYYYY -> MMYY
    d = d.slice(0, 4);
    if (d.length === 1 && Number(d) > 1 && !deleting) d = '0' + d;   // typing 5 means 05
    if (d.length > 2) input.value = d.slice(0, 2) + '/' + d.slice(2);
    else if (d.length === 2 && !deleting) input.value = d + '/';
    else input.value = d;
  }

  /* ---- showing a mistake under a field ---------------------------------------- */
  function markField(input, message) {
    if (!input) return;
    const forms = Shop.forms;
    const field = input.closest ? input.closest('.form-field') : null;
    const own = field && field.querySelector ? field.querySelector('[data-pay-error]') : null;
    if (own && own.remove) own.remove();
    if (message) {
      if (forms && forms.setError) { try { forms.setError(input, message); return; } catch (err) { /* fall through */ } }
      if (input.classList) input.classList.add('is-invalid');
      if (input.setAttribute) input.setAttribute('aria-invalid', 'true');
      if (field && typeof document !== 'undefined' && document.createElement) {
        const p = document.createElement('p');
        p.className = 'form-error';
        p.setAttribute('data-pay-error', '');
        p.textContent = message;
        field.appendChild(p);
      }
      return;
    }
    if (forms && forms.validateField) { try { forms.validateField(input); } catch (err) { /* ignore */ } }
    else {
      if (input.classList) input.classList.remove('is-invalid');
      if (input.removeAttribute) input.removeAttribute('aria-invalid');
    }
  }

  /* ---- the sample card form ----------------------------------------------------- */
  let cardBox = null;      // the element the card form was drawn in

  function cardInputs() {
    if (!cardBox || !cardBox.querySelector) return null;
    const find = (name) => cardBox.querySelector('[data-pay="' + name + '"]');
    const inputs = { name: find('name'), number: find('number'), expiry: find('expiry'), cvc: find('cvc'), brand: find('brand') };
    return inputs.number ? inputs : null;
  }

  function mountCard(box) {
    const id = (Shop.util && Shop.util.uid ? Shop.util.uid('pay') : 'pay' + (++counter));
    const hint = demo()
      ? '<p class="demo-note">' + esc(t('Sample checkout: no money is taken. Use card 4242 4242 4242 4242, any future date and any 3 digits.')) + '</p>'
      : '';
    // The fields have no name="" on purpose: card details must never end up in the saved form data.
    box.innerHTML =
      '<div class="pay-card stack" data-pay-card>' +
        '<div class="form-field"><label for="' + id + '-name">' + esc(t('Name on card')) + '</label>' +
          '<input class="input" id="' + id + '-name" type="text" autocomplete="cc-name" data-pay="name" data-rules="required"></div>' +
        '<div class="form-field"><label for="' + id + '-number">' + esc(t('Card number')) + '</label>' +
          '<input class="input" id="' + id + '-number" type="text" inputmode="numeric" autocomplete="cc-number" maxlength="23" ' +
            'placeholder="1234 5678 9012 3456" data-pay="number" data-rules="required|card" aria-describedby="' + id + '-brand">' +
          '<p class="form-hint" id="' + id + '-brand" data-pay="brand" aria-live="polite"></p></div>' +
        '<div class="form-row">' +
          '<div class="form-field"><label for="' + id + '-expiry">' + esc(t('Expiry date')) + '</label>' +
            '<input class="input" id="' + id + '-expiry" type="text" inputmode="numeric" autocomplete="cc-exp" maxlength="7" ' +
              'placeholder="' + esc(t('MM/YY')) + '" data-pay="expiry" data-rules="required|expiry"></div>' +
          '<div class="form-field"><label for="' + id + '-cvc">' + esc(t('Security code (CVC)')) + '</label>' +
            '<input class="input" id="' + id + '-cvc" type="text" inputmode="numeric" autocomplete="cc-csc" maxlength="4" ' +
              'placeholder="123" data-pay="cvc" data-rules="required|cvc"></div>' +
        '</div>' + hint +
      '</div>';
    cardBox = box;
    const inputs = cardInputs();
    if (!inputs) return;

    const listen = (input, fn) => { if (input && input.addEventListener) input.addEventListener('input', fn); };

    listen(inputs.number, () => {
      const input = inputs.number;
      const before = digitsOf(String(input.value).slice(0, input.selectionStart == null ? input.value.length : input.selectionStart)).length;
      const text = groupNumber(input.value);
      input.value = text;
      // keep the typing cursor after the same digit it was after
      let pos = 0, seen = 0;
      while (pos < text.length && seen < before) { if (/\d/.test(text[pos])) seen++; pos++; }
      if (input.setSelectionRange && typeof document !== 'undefined' && document.activeElement === input) {
        try { input.setSelectionRange(pos, pos); } catch (err) { /* some browsers refuse: harmless */ }
      }
      if (inputs.brand) inputs.brand.textContent = cardBrand(text);
    });

    listen(inputs.expiry, (event) => {
      tidyExpiry(inputs.expiry, !!(event && event.inputType && /^delete/.test(event.inputType)));
    });

    listen(inputs.cvc, () => { inputs.cvc.value = digitsOf(inputs.cvc.value).slice(0, 4); });
  }

  /* Checks the card form and shows what is wrong under each field. */
  function validateCard() {
    const inputs = cardInputs();
    if (!inputs) return { ok: false, message: t('Please enter your card details.') };
    tidyExpiry(inputs.expiry, true);
    const number = digitsOf(inputs.number.value);
    const amex = /^3[47]/.test(number);
    const cvc = inputs.cvc ? String(inputs.cvc.value).trim() : '';
    const problems = {
      name: inputs.name && String(inputs.name.value).trim().length < 2 ? t('Enter the name on the card.') : '',
      number: !number ? t('Enter your card number.') : (luhn(number) ? '' : t('That card number does not look right. Please check it.')),
      expiry: inputs.expiry ? expiryProblem(inputs.expiry.value) : '',
      cvc: new RegExp('^\\d{' + (amex ? 4 : 3) + '}$').test(cvc) ? '' : t('Enter the {n}-digit security code.', { n: amex ? 4 : 3 })
    };
    let first = null;
    ['name', 'number', 'expiry', 'cvc'].forEach((key) => {
      markField(inputs[key], problems[key]);
      if (problems[key] && !first) first = key;
    });
    if (!first) return { ok: true, message: '' };
    if (inputs[first] && inputs[first].focus) { try { inputs[first].focus(); } catch (err) { /* not focusable */ } }
    return { ok: false, message: problems[first], field: first };
  }

  function clearCard() {
    const inputs = cardInputs();
    if (!inputs) return;
    ['number', 'expiry', 'cvc'].forEach((key) => { if (inputs[key]) inputs[key].value = ''; });
    if (inputs.brand) inputs.brand.textContent = '';
  }

  /* ---- built-in sample providers ------------------------------------------------- */
  function note(box, text) {
    box.innerHTML = text ? '<p class="form-hint pay-note">' + esc(text) + '</p>' : '';
  }

  const builtIn = {
    card: {
      mount: mountCard,
      validate: validateCard,
      pay: () => {
        const check = validateCard();
        if (!check.ok) return Promise.resolve({ ok: false, message: check.message });
        const number = digitsOf(cardInputs().number.value);
        const last4 = number.slice(-4);
        const brand = cardBrand(number);
        return wait().then(() => {
          if (number === DECLINED_TEST_CARD) return { ok: false, message: t('The card was declined. Try another card.') };
          clearCard();                       // the card details are not kept anywhere
          return { ok: true, reference: reference('PAY'), last4, brand, paid: true };
        });
      }
    },
    paypal: {
      mount: (box) => note(box, demo()
        ? t('You would now be sent to PayPal to pay. This is a sample checkout, so nothing is charged.')
        : t('You will be sent to PayPal to finish paying.')),
      pay: () => wait().then(() => ({ ok: true, reference: reference('PAY'), paid: true }))
    },
    cod: {
      mount: (box) => {
        const row = get('cod');
        const fee = row ? row.fee : 0;
        note(box, fee > 0
          ? t('Pay in cash when your order arrives. A handling fee of {fee} is added.', { fee: show(fee) })
          : t('Pay in cash when your order arrives.'));
      },
      pay: () => wait().then(() => ({ ok: true, reference: reference('PAY'), paid: false }))
    },
    bank: {
      mount: (box) => note(box, t('We email you our bank details. Your order is sent as soon as the transfer arrives.')),
      pay: () => wait().then(() => ({ ok: true, reference: reference('PAY'), paid: false }))
    }
  };

  /* For a payment choice in the settings that has no provider yet: the order
     is accepted and waits as "pending" until you confirm the payment yourself. */
  const fallback = {
    mount: (box, row) => note(box, row && row.note ? row.note : ''),
    pay: () => wait().then(() => ({ ok: true, reference: reference('PAY'), paid: false }))
  };

  /* ---- public functions ----------------------------------------------------------- */
  function methods() {
    const rows = Array.isArray(cfg().payments) ? cfg().payments : [];
    return rows.filter((row) => row && row.id && row.enabled !== false).map((row) => {
      const provider = providers[row.id] || null;
      return Object.assign({}, row, {
        fee: Math.max(0, Number(row.fee) || 0),
        label: (provider && provider.label) || row.name || row.id,
        provider
      });
    });
  }

  function get(id) { return methods().find((m) => m.id === id) || null; }

  function register(id, provider) {
    if (!id || !provider || typeof provider.pay !== 'function') {
      if (window.console) console.warn('[shop] payments.register needs an id and a pay(order) function');
      return false;
    }
    providers[id] = provider;
    return true;
  }

  function mount(id, box) {
    if (!box) return;
    if (cardBox === box) cardBox = null;       // this box is being redrawn: the old card form is gone
    box.innerHTML = '';
    const provider = providers[id];
    try {
      if (provider && typeof provider.mount === 'function') provider.mount(box);
      else fallback.mount(box, get(id));
    } catch (err) {
      if (window.console) console.error('[shop] payment fields could not be shown', err);
      fallback.mount(box, get(id));
    }
  }

  function validate(id) {
    if (!get(id)) return { ok: false, message: t('Please choose a payment method.') };
    const provider = providers[id];
    if (!provider || typeof provider.validate !== 'function') return { ok: true, message: '' };
    try {
      const result = provider.validate();
      return result && result.ok === false ? { ok: false, message: result.message || t('Please check your payment details.'), field: result.field } : { ok: true, message: '' };
    } catch (err) {
      return { ok: false, message: t('Please check your payment details.') };
    }
  }

  function pay(id, order) {
    if (!get(id)) return Promise.resolve({ ok: false, message: t('Please choose a payment method.') });
    const provider = providers[id] || fallback;
    const failed = (err) => ({ ok: false, message: (err && err.message) || t('The payment did not go through. Please try again.') });
    try {
      return Promise.resolve(provider.pay(order || {})).then((result) => {
        if (!result || !result.ok) return failed(result);
        const out = Object.assign({}, result, { ok: true });
        if (!out.reference) out.reference = reference('PAY');
        return out;
      }, failed);
    } catch (err) {
      return Promise.resolve(failed(err));
    }
  }

  const api = { methods, get, register, mount, validate, pay, cardBrand, luhn, sampleDelay: 900 };
  Object.keys(builtIn).forEach((id) => { providers[id] = builtIn[id]; });
  Shop.payments = api;
})();

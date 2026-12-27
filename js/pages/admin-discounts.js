/* ==========================================================================
   ADMIN > DISCOUNTS  (admin/discounts.html)
   Discount codes (coupons) and gift cards. A customer types the code in the
   cart to use it.

   Both lists are settings: they are saved in this browser as changes on top
   of config/store.config.js (the "coupons" and "giftCards" lists). To make
   them permanent, download store.config.js on the Customizer or Data page.

   Safe to change: the wording and COUPON_TYPES (the help text of each type).
   ========================================================================== */
(function () {
  'use strict';

  const A = Shop.admin;
  const { esc, qs } = Shop.util;
  const t = A.t;
  const icon = A.icon;

  // The three kinds of code the cart understands (js/lib/cart.js).
  const COUPON_TYPES = [
    { id: 'percent', label: 'Percent off', help: 'Takes a percentage off the products in the cart. Value 10 means 10% off.' },
    { id: 'fixed', label: 'Fixed amount off', help: 'Takes a set amount of money off the products in the cart. Value 25 means 25 off, in your main currency.' },
    { id: 'shipping', label: 'Free delivery', help: 'Makes standard delivery free. The value is not used.' }
  ];
  const USED_KEY = 'giftcards-used';

  let box = null;

  A.page({ title: t('Discounts'), render: render });

  const list = (key) => (Array.isArray(Shop.config[key]) ? Shop.config[key].filter((x) => x && typeof x === 'object') : []);
  const norm = (code) => String(code == null ? '' : code).trim().toUpperCase();
  const isChanged = (key) => !A.same(Shop.config[key], Shop.configDefaults[key]);
  const usedMap = () => { const u = Shop.store.get(USED_KEY, {}); return u && typeof u === 'object' ? u : {}; };

  function isExpired(date) {
    if (!date) return false;
    const end = new Date(String(date).slice(0, 10) + 'T23:59:59');
    return !isNaN(end.getTime()) && end.getTime() < Date.now();
  }

  function render(container) {
    box = container;
    box.addEventListener('click', onClick);
    Shop.on('config:change', draw);
    Shop.on('storage:' + USED_KEY, draw);
    draw();
  }

  function couponValue(c) {
    if (c.type === 'percent') return (Number(c.value) || 0) + '%';
    if (c.type === 'fixed') return A.money(c.value);
    return t('Free delivery');
  }

  function couponStatus(c) {
    if (c.active === false) return '<span class="badge badge--neutral">' + esc(t('Switched off')) + '</span>';
    if (isExpired(c.expires)) return '<span class="badge badge--danger">' + esc(t('Expired')) + '</span>';
    return '<span class="badge badge--success">' + esc(t('Active')) + '</span>';
  }

  function changedNote(key) {
    return isChanged(key)
      ? '<span class="badge badge--info" title="' + esc(t('Different from config/store.config.js. Saved in this browser only.')) + '">' + esc(t('Changed here')) + '</span>'
      : '';
  }

  function draw() {
    if (!box) return;
    const coupons = list('coupons');
    const cards = list('giftCards');
    const used = usedMap();
    const typeName = (id) => { const x = COUPON_TYPES.find((k) => k.id === id); return x ? t(x.label) : id; };

    let html =
      '<section class="card"><div class="card__header"><h2>' + esc(t('Discount codes')) + '</h2>' +
        '<div class="admin-head__actions">' + changedNote('coupons') +
          (isChanged('coupons') ? '<button type="button" class="btn btn--ghost btn--sm" data-reset="coupons">' + icon('undo', 16) + '<span>' + esc(t('Back to the file\'s codes')) + '</span></button>' : '') +
          '<button type="button" class="btn btn--primary btn--sm" data-coupon-new>' + icon('plus', 16) + '<span>' + esc(t('Add a code')) + '</span></button></div></div>' +
        '<div class="card__body stack">' +
          '<dl class="kv text-sm">' + COUPON_TYPES.map((k) => '<dt>' + esc(t(k.label)) + '</dt><dd>' + esc(t(k.help)) + '</dd>').join('') + '</dl>';

    if (!coupons.length) {
      html += '<p class="u-muted">' + esc(t('There are no discount codes. Add one to give customers money off.')) + '</p>';
    } else {
      html += '<div class="table-wrap" tabindex="0" role="region" aria-label="' + esc(t('Discount codes')) + '"><table class="table admin-table"><thead><tr>' +
        ['Code', 'Type', 'Value', 'Minimum spend', 'Shown to the customer', 'Ends', 'Status'].map((h) => '<th scope="col">' + esc(t(h)) + '</th>').join('') +
        '<th scope="col" class="is-tight"><span class="u-sr-only">' + esc(t('Actions')) + '</span></th></tr></thead><tbody>' +
        coupons.map((c, i) => '<tr><th scope="row"><code>' + esc(norm(c.code)) + '</code></th>' +
          '<td>' + esc(typeName(c.type)) + '</td>' +
          '<td class="u-nowrap">' + esc(couponValue(c)) + '</td>' +
          '<td class="u-nowrap">' + esc(Number(c.minSubtotal) > 0 ? A.money(c.minSubtotal) : '-') + '</td>' +
          '<td>' + esc(c.description || '') + '</td>' +
          '<td class="u-nowrap">' + esc(c.expires ? A.day(c.expires) : t('Never')) + '</td>' +
          '<td>' + couponStatus(c) + '</td>' +
          '<td class="is-tight"><div class="admin-actions">' +
            '<button type="button" class="admin-icon-btn" data-coupon-edit="' + i + '" aria-label="' + esc(t('Edit code {code}', { code: norm(c.code) })) + '" title="' + esc(t('Edit')) + '">' + icon('edit', 18) + '</button>' +
            '<button type="button" class="admin-icon-btn admin-icon-btn--danger" data-coupon-del="' + i + '" aria-label="' + esc(t('Delete code {code}', { code: norm(c.code) })) + '" title="' + esc(t('Delete')) + '">' + icon('trash', 18) + '</button>' +
          '</div></td></tr>').join('') +
        '</tbody></table></div>';
    }
    html += '</div></section>';

    html +=
      '<section class="card"><div class="card__header"><h2>' + esc(t('Gift cards')) + '</h2>' +
        '<div class="admin-head__actions">' + changedNote('giftCards') +
          (isChanged('giftCards') ? '<button type="button" class="btn btn--ghost btn--sm" data-reset="giftCards">' + icon('undo', 16) + '<span>' + esc(t('Back to the file\'s cards')) + '</span></button>' : '') +
          '<button type="button" class="btn btn--primary btn--sm" data-card-new>' + icon('plus', 16) + '<span>' + esc(t('Add a gift card')) + '</span></button></div></div>' +
        '<div class="card__body stack">' +
          '<p class="text-sm u-muted">' + esc(t('A gift card is a code with money on it. The customer types it in the cart and it pays for all or part of the order. "Left" is the balance minus what was already spent in this browser.')) + '</p>';

    if (!cards.length) {
      html += '<p class="u-muted">' + esc(t('There are no gift cards.')) + '</p>';
    } else {
      html += '<div class="table-wrap" tabindex="0" role="region" aria-label="' + esc(t('Gift cards')) + '"><table class="table admin-table"><thead><tr>' +
        '<th scope="col">' + esc(t('Code')) + '</th><th scope="col" class="is-end">' + esc(t('Balance')) + '</th><th scope="col" class="is-end">' + esc(t('Spent')) + '</th>' +
        '<th scope="col" class="is-end">' + esc(t('Left')) + '</th><th scope="col" class="is-tight"><span class="u-sr-only">' + esc(t('Actions')) + '</span></th></tr></thead><tbody>' +
        cards.map((c, i) => {
          const code = norm(c.code);
          const balance = Number(c.balance) || 0;
          const spent = Math.max(0, Number(used[code]) || 0);
          const left = Math.max(0, Math.round((balance - spent) * 100) / 100);
          return '<tr><th scope="row"><code>' + esc(code) + '</code></th>' +
            '<td class="is-end u-nowrap">' + esc(A.money(balance)) + '</td>' +
            '<td class="is-end u-nowrap">' + esc(spent ? A.money(spent) : '-') + '</td>' +
            '<td class="is-end u-nowrap"><strong>' + esc(A.money(left)) + '</strong>' + (left <= 0 ? ' <span class="badge badge--neutral">' + esc(t('Used up')) + '</span>' : '') + '</td>' +
            '<td class="is-tight"><div class="admin-actions">' +
              (spent ? '<button type="button" class="btn btn--ghost btn--sm" data-card-refill="' + i + '">' + esc(t('Forget spending')) + '<span class="u-sr-only"> ' + esc(code) + '</span></button>' : '') +
              '<button type="button" class="admin-icon-btn" data-card-edit="' + i + '" aria-label="' + esc(t('Edit gift card {code}', { code: code })) + '" title="' + esc(t('Edit')) + '">' + icon('edit', 18) + '</button>' +
              '<button type="button" class="admin-icon-btn admin-icon-btn--danger" data-card-del="' + i + '" aria-label="' + esc(t('Delete gift card {code}', { code: code })) + '" title="' + esc(t('Delete')) + '">' + icon('trash', 18) + '</button>' +
            '</div></td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    html += '</div></section>' +
      '<p class="text-sm u-muted">' + esc(t('Codes are part of the shop\'s settings file, so anyone who reads that file can see them. That is fine for public offers. For secret or one-time codes you need a server: see docs/GOING-LIVE.md.')) + '</p>';

    box.innerHTML = '<div class="admin-page">' + html + '</div>';
  }

  /* ---- clicks ------------------------------------------------------------------------ */

  function onClick(e) {
    const hit = (sel) => e.target.closest(sel);
    let el;
    if (hit('[data-coupon-new]')) { couponForm(-1); return; }
    if ((el = hit('[data-coupon-edit]'))) { couponForm(Number(el.getAttribute('data-coupon-edit'))); return; }
    if ((el = hit('[data-coupon-del]'))) {
      const i = Number(el.getAttribute('data-coupon-del'));
      const c = list('coupons')[i];
      if (!c) return;
      Shop.ui.confirm(t('Delete the code {code}? Customers can no longer use it.', { code: norm(c.code) }), { confirmLabel: t('Delete'), danger: true }).then(function (yes) {
        if (!yes) return;
        A.saveConfigOverride('coupons', list('coupons').filter((x, n) => n !== i));
        Shop.ui.toast(t('The code {code} was deleted.', { code: norm(c.code) }), { type: 'success' });
      });
      return;
    }
    if (hit('[data-card-new]')) { cardForm(-1); return; }
    if ((el = hit('[data-card-edit]'))) { cardForm(Number(el.getAttribute('data-card-edit'))); return; }
    if ((el = hit('[data-card-del]'))) {
      const i = Number(el.getAttribute('data-card-del'));
      const c = list('giftCards')[i];
      if (!c) return;
      Shop.ui.confirm(t('Delete the gift card {code}? Whatever money is left on it is lost.', { code: norm(c.code) }), { confirmLabel: t('Delete'), danger: true }).then(function (yes) {
        if (!yes) return;
        A.saveConfigOverride('giftCards', list('giftCards').filter((x, n) => n !== i));
        Shop.ui.toast(t('The gift card {code} was deleted.', { code: norm(c.code) }), { type: 'success' });
      });
      return;
    }
    if ((el = hit('[data-card-refill]'))) {
      const c = list('giftCards')[Number(el.getAttribute('data-card-refill'))];
      if (!c) return;
      const code = norm(c.code);
      Shop.ui.confirm(t('Forget what was spent with {code}? The card gets its full balance back.', { code: code }), { confirmLabel: t('Yes, refill it') }).then(function (yes) {
        if (!yes) return;
        const used = usedMap();
        delete used[code];
        if (Object.keys(used).length) Shop.store.set(USED_KEY, used); else Shop.store.remove(USED_KEY);
        draw();
        Shop.ui.toast(t('{code} has its full balance again.', { code: code }), { type: 'success' });
      });
      return;
    }
    if ((el = hit('[data-reset]'))) {
      const key = el.getAttribute('data-reset');
      Shop.ui.confirm(key === 'coupons'
        ? t('Throw away your changes to the discount codes and use the ones from config/store.config.js again?')
        : t('Throw away your changes to the gift cards and use the ones from config/store.config.js again?'),
      { confirmLabel: t('Yes, use the file\'s list'), danger: true }).then(function (yes) {
        if (!yes) return;
        A.clearOverride(key);
        Shop.ui.toast(t('Back to the list in the settings file.'), { type: 'success' });
      });
    }
  }

  /* ---- forms -------------------------------------------------------------------------- */

  function couponForm(index) {
    const all = list('coupons');
    const isNew = index < 0 || !all[index];
    const c = isNew ? { code: '', type: 'percent', value: 10, minSubtotal: 0, description: '', expires: '', active: true } : all[index];
    const currency = (Shop.config.currency && Shop.config.currency.base) || '';

    const dialog = Shop.ui.modal({
      title: isNew ? t('Add a discount code') : t('Edit code {code}', { code: norm(c.code) }),
      size: 'md',
      content:
        '<form class="admin-form" data-code-form novalidate>' +
          '<div class="admin-fields admin-fields--2">' +
            A.field({ label: t('Code'), name: 'code', value: c.code, required: true, attrs: { maxlength: 30, spellcheck: 'false', autocapitalize: 'characters', autocomplete: 'off', 'data-autofocus': isNew || null },
              hint: t('What the customer types, for example SUMMER15. Letters, numbers and dashes.') }) +
            A.field({ label: t('Type'), name: 'type', type: 'select', value: c.type, options: COUPON_TYPES.map((k) => ({ value: k.id, label: t(k.label) })) }) +
            A.field({ label: t('Value'), name: 'value', type: 'number', value: c.value == null ? '' : c.value, attrs: { min: 0, step: '0.01', inputmode: 'decimal', 'aria-describedby': 'coupon-type-help' } }) +
            A.field({ label: t('Minimum spend ({currency})', { currency: currency }), name: 'minSubtotal', type: 'number', value: Number(c.minSubtotal) || '', attrs: { min: 0, step: '0.01', inputmode: 'decimal', placeholder: '0' },
              hint: t('The cart must be worth at least this much. Leave empty for no minimum.') }) +
            '<p class="form-hint is-wide" id="coupon-type-help" data-type-help></p>' +
            A.field({ label: t('Description'), name: 'description', value: c.description || '', wide: true, attrs: { maxlength: 120 }, hint: t('Shown to the customer when the code is applied, for example "15% off summer furniture".') }) +
            A.field({ label: t('Last day it works'), name: 'expires', type: 'date', value: c.expires ? String(c.expires).slice(0, 10) : '', hint: t('Leave empty and it never ends.') }) +
            A.switchField({ label: t('Active'), name: 'active', checked: c.active !== false, hint: t('Switch off to pause a code without deleting it.') }) +
          '</div>' +
          '<div class="form-actions form-actions--end"><button type="button" class="btn btn--outline" data-modal-close>' + esc(t('Cancel')) + '</button>' +
          '<button type="submit" class="btn btn--primary">' + esc(isNew ? t('Add code') : t('Save changes')) + '</button></div>' +
        '</form>'
    });

    const form = qs('[data-code-form]', dialog.body);
    const f = form.elements;
    const help = qs('[data-type-help]', form);
    function typeChanged() {
      const kind = COUPON_TYPES.find((k) => k.id === f.type.value) || COUPON_TYPES[0];
      help.textContent = t(kind.help);
      f.value.disabled = kind.id === 'shipping';
      if (kind.id === 'shipping') f.value.value = '';
    }
    f.type.addEventListener('change', typeChanged);
    typeChanged();

    Shop.forms.bind(form, function () {
      Shop.forms.clearErrors(form);
      let ok = true;
      const bad = (input, message) => { Shop.forms.setError(input, message); if (ok) input.focus(); ok = false; };

      const code = norm(f.code.value);
      if (!code) bad(f.code, t('Type the code customers will use.'));
      else if (!/^[A-Z0-9][A-Z0-9_-]*$/.test(code)) bad(f.code, t('Use only letters, numbers, dashes and underscores, without spaces.'));
      else if (list('coupons').some((x, n) => n !== index && norm(x.code) === code)) bad(f.code, t('There is already a code called {code}.', { code: code }));

      const type = f.type.value;
      let value = 0;
      if (type !== 'shipping') {
        value = Number(f.value.value);
        if (f.value.value.trim() === '' || !isFinite(value) || value <= 0) bad(f.value, t('Enter a number above 0.'));
        else if (type === 'percent' && value > 100) bad(f.value, t('A percentage cannot be more than 100.'));
      }
      const min = f.minSubtotal.value.trim() === '' ? 0 : Number(f.minSubtotal.value);
      if (!isFinite(min) || min < 0) bad(f.minSubtotal, t('Enter a number, or leave this empty.'));
      if (!ok) return Promise.resolve();

      // Anything else that was on the row (from the file) is kept.
      const row = Object.assign({}, isNew ? {} : c, {
        code: code, type: type, value: value, minSubtotal: min, description: f.description.value.trim()
      });
      if (f.expires.value) row.expires = f.expires.value; else delete row.expires;
      if (f.active.checked) delete row.active; else row.active = false;

      const next = list('coupons').slice();
      if (isNew) next.push(row); else next[index] = row;
      A.saveConfigOverride('coupons', next);
      dialog.close();
      Shop.ui.toast(isNew ? t('The code {code} was added.', { code: code }) : t('The code {code} was saved.', { code: code }), { type: 'success' });
      return Promise.resolve();
    });
  }

  function cardForm(index) {
    const all = list('giftCards');
    const isNew = index < 0 || !all[index];
    const c = isNew ? { code: '', balance: 50 } : all[index];
    const currency = (Shop.config.currency && Shop.config.currency.base) || '';

    const dialog = Shop.ui.modal({
      title: isNew ? t('Add a gift card') : t('Edit gift card {code}', { code: norm(c.code) }),
      size: 'sm',
      content:
        '<form class="admin-form" data-card-form novalidate>' +
          A.field({ label: t('Code'), name: 'code', value: c.code, required: true, attrs: { maxlength: 40, spellcheck: 'false', autocapitalize: 'characters', autocomplete: 'off', 'data-autofocus': isNew || null },
            hint: t('Make it hard to guess, for example GIFT-7K2M-9QXD.') }) +
          (isNew ? '<p><button type="button" class="link" data-make-code>' + esc(t('Make a random code for me')) + '</button></p>' : '') +
          A.field({ label: t('Balance ({currency})', { currency: currency }), name: 'balance', type: 'number', value: c.balance, required: true, attrs: { min: 0, step: '0.01', inputmode: 'decimal' },
            hint: t('How much money is on the card when it is new.') }) +
          '<div class="form-actions form-actions--end"><button type="button" class="btn btn--outline" data-modal-close>' + esc(t('Cancel')) + '</button>' +
          '<button type="submit" class="btn btn--primary">' + esc(isNew ? t('Add gift card') : t('Save changes')) + '</button></div>' +
        '</form>'
    });

    const form = qs('[data-card-form]', dialog.body);
    const f = form.elements;
    form.addEventListener('click', function (e) {
      if (!e.target.closest('[data-make-code]')) return;
      f.code.value = randomCode();
      f.code.focus();
    });

    Shop.forms.bind(form, function () {
      Shop.forms.clearErrors(form);
      let ok = true;
      const bad = (input, message) => { Shop.forms.setError(input, message); if (ok) input.focus(); ok = false; };

      const code = norm(f.code.value);
      if (!code) bad(f.code, t('Type a code for the card.'));
      else if (!/^[A-Z0-9][A-Z0-9_-]*$/.test(code)) bad(f.code, t('Use only letters, numbers, dashes and underscores, without spaces.'));
      else if (list('giftCards').some((x, n) => n !== index && norm(x.code) === code)) bad(f.code, t('There is already a gift card called {code}.', { code: code }));
      else if (list('coupons').some((x) => norm(x.code) === code)) bad(f.code, t('A discount code already uses {code}. Pick another one.', { code: code }));

      const balance = Number(f.balance.value);
      if (f.balance.value.trim() === '' || !isFinite(balance) || balance <= 0) bad(f.balance, t('Enter a number above 0.'));
      if (!ok) return Promise.resolve();

      const row = Object.assign({}, isNew ? {} : c, { code: code, balance: Math.round(balance * 100) / 100 });
      const next = list('giftCards').slice();
      if (isNew) next.push(row); else next[index] = row;
      A.saveConfigOverride('giftCards', next);
      dialog.close();
      Shop.ui.toast(isNew ? t('The gift card {code} was added.', { code: code }) : t('The gift card {code} was saved.', { code: code }), { type: 'success' });
      return Promise.resolve();
    });
  }

  // GIFT-XXXX-XXXX from letters and numbers that are hard to mix up.
  function randomCode() {
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const pick = new Uint32Array(8);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(pick);
    else for (let i = 0; i < pick.length; i++) pick[i] = Math.floor(Math.random() * 4294967296);
    let out = '';
    for (let i = 0; i < pick.length; i++) out += letters[pick[i] % letters.length];
    return 'GIFT-' + out.slice(0, 4) + '-' + out.slice(4);
  }
})();

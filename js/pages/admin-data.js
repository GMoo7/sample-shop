/* ==========================================================================
   ADMIN > DATA & BACKUP  (admin/data.html)
   Everything the shop keeps in this browser, in one place:
     - what is saved and how big it is
     - download a full backup, or put one back
     - every export (settings file, products, orders, customers) together
     - empty one area (cart, orders, accounts ...) or start fresh
     - a short "going live" checklist

   The backup is one JSON file. It holds customer details, so keep it private.
   The sign-in of the person using this page is never part of a backup.

   Safe to change: KEY_NAMES (plain words for each saved thing), AREAS (the
   "empty this area" boxes), CHECKLIST and the wording.
   ========================================================================== */
(function () {
  'use strict';

  const A = Shop.admin;
  const { esc, qs, url } = Shop.util;
  const t = A.t;
  const icon = A.icon;

  const BACKUP_MARK = 'shop-backup';      // written into every backup file, checked when one is put back
  const BACKUP_VERSION = 1;
  const SKIP_KEYS = ['session'];          // who is signed in: never saved in or changed by a backup
  const BROWSER_LIMIT_KB = 5000;          // browsers give a website about 5 MB

  // key -> [plain name, what it is, 'one piece|several pieces' (for lists)]
  const KEY_NAMES = {
    'orders': ['Orders', 'Every order placed in this browser, and the sample orders.', 'order|orders'],
    'users': ['Customer accounts', 'Names, emails and scrambled passwords of people who registered here.', 'account|accounts'],
    'session': ['Who is signed in', 'Remembers that you are signed in.', ''],
    'addresses': ['Saved addresses', 'Delivery addresses customers saved in their account.', ''],
    'cart': ['Cart', 'The products in the cart right now.', 'line|lines'],
    'cart-saved': ['Saved for later', 'Products moved out of the cart to buy later.', 'line|lines'],
    'cart-meta': ['Cart extras', 'The discount code, gift card and delivery choice in the cart.', ''],
    'giftcards-used': ['Gift card spending', 'How much of each gift card was already spent.', ''],
    'catalog': ['Product changes', 'Products you added, edited or deleted in this panel, and stock changes from orders.', ''],
    'config-overrides': ['Settings changes', 'Everything changed in the Customizer and on the Discounts page.', ''],
    'reviews': ['Visitor reviews', 'Product reviews written in this browser.', 'review|reviews'],
    'messages': ['Contact messages', 'Messages sent with the contact form.', 'message|messages'],
    'newsletter': ['Newsletter sign-ups', 'Email addresses from the newsletter form.', 'address|addresses'],
    'wishlist': ['Wishlist', 'Products saved with the heart button.', 'product|products'],
    'compare': ['Compare list', 'Products picked to compare.', 'product|products'],
    'recent': ['Recently viewed', 'The last products that were looked at.', 'product|products'],
    'search-recent': ['Recent searches', 'The last words typed in the search box.', ''],
    'analytics': ['Visit log', 'A small log of page views and clicks (only when no analytics service is connected).', 'entry|entries'],
    'theme-mode': ['Light or dark', 'The light / dark choice made with the button.', ''],
    'currency': ['Chosen currency', 'The currency picked in the switcher.', ''],
    'lang': ['Chosen language', 'The language picked in the switcher.', ''],
    'cookie-consent': ['Cookie answer', 'The answer given to the cookie notice.', '']
  };

  // The "empty this area" boxes. keys = what is forgotten.
  const AREAS = [
    { id: 'cart', label: 'Cart', text: 'Empties the cart, the saved-for-later list and the code typed in the cart.', keys: ['cart', 'cart-saved', 'cart-meta'] },
    { id: 'orders', label: 'Orders', text: 'Deletes every order, sample and real, and forgets gift card spending. Stock is not changed.', keys: ['orders', 'giftcards-used'] },
    { id: 'accounts', label: 'Customer accounts', text: 'Deletes every account and saved address. The sample accounts come back, and you will have to sign in again.', keys: ['users', 'addresses', 'session'], signOut: true },
    { id: 'reviews', label: 'Visitor reviews', text: 'Deletes the reviews written in this browser. The sample reviews in data/content.js stay.', keys: ['reviews'] },
    { id: 'messages', label: 'Contact messages', text: 'Deletes every message from the contact form.', keys: ['messages'] },
    { id: 'newsletter', label: 'Newsletter sign-ups', text: 'Deletes the list of newsletter email addresses.', keys: ['newsletter'] },
    { id: 'settings', label: 'Settings changes', text: 'Throws away what you changed in the Customizer and on the Discounts page. The shop uses config/store.config.js again.', keys: ['config-overrides'] },
    { id: 'products', label: 'Product changes', text: 'Throws away products you added, edited or deleted here. The shop uses data/products.js again.', keys: ['catalog'] },
    { id: 'extras', label: 'Browsing leftovers', text: 'Wishlist, compare list, recently viewed, recent searches and the visit log.', keys: ['wishlist', 'compare', 'recent', 'search-recent', 'analytics'] }
  ];

  const CHECKLIST = [
    'Put your own name, logo, colours and contact details in (Customizer).',
    'Replace the sample products with your own (Products), with real photos.',
    'Set your currency, tax, delivery prices and countries (Customizer).',
    'Remove the sample discount codes and gift cards, or make your own (Discounts).',
    'Decide how orders reach you: WhatsApp or email (Customizer > Orders to you), or your own server.',
    'Switch off "Show the sample shop notes" (Customizer > Identity).',
    'Download store.config.js and products.js here and put them in the shop folder.',
    'Change the admin sign-in, or protect the admin folder on your web host. Read the guide first.'
  ];

  let box = null;

  A.page({ title: t('Data & backup'), render: render });

  /* ---- facts ---------------------------------------------------------------------- */

  function sizeOf(key) {
    try { return JSON.stringify(Shop.store.get(key, null)).length + key.length; } catch (err) { return 0; }
  }

  const kb = (chars) => (chars < 1024 ? '< 1 KB' : (chars / 1024 < 10 ? (chars / 1024).toFixed(1) : String(Math.round(chars / 1024))) + ' KB');

  function countOf(key, value) {
    const info = KEY_NAMES[key];
    if (key === 'catalog' && value && typeof value === 'object') {
      const n = Object.keys(value.upserts || {}).length, gone = (value.removed || []).length;
      return t('{n} added or edited, {gone} deleted', { n: n, gone: gone });
    }
    if (key === 'config-overrides') { const n = A.changes().length; return n === 1 ? t('1 setting') : t('{n} settings', { n: n }); }
    if (Array.isArray(value) && info && info[2]) {
      const words = info[2].split('|');
      return value.length + ' ' + t(value.length === 1 ? words[0] : words[1] || words[0]);
    }
    return '';
  }

  /* ---- page ------------------------------------------------------------------------ */

  function render(container) {
    box = container;
    box.addEventListener('click', onClick);
    box.addEventListener('change', onChange);
    draw();
    // keep the numbers right when something is saved while this page is open
    const again = Shop.util.debounce(drawOverview, 200);
    ['orders:change', 'catalog:change', 'config:change', 'cart:change'].forEach((name) => Shop.on(name, again));
  }

  function draw() {
    box.innerHTML = '<div class="admin-page">' +
      '<section class="card" aria-labelledby="data-saved-title"><div class="card__header"><h2 id="data-saved-title">' + esc(t('What is saved in this browser')) + '</h2></div>' +
        '<div class="card__body stack" data-overview></div></section>' +

      '<div class="admin-grid admin-grid--2">' +
        '<section class="card" aria-labelledby="data-backup-title"><div class="card__header"><h2 id="data-backup-title">' + esc(t('Backup')) + '</h2></div><div class="card__body stack">' +
          '<p class="text-sm">' + esc(t('A backup is one file with everything in the list above: orders, accounts, your product and settings changes. Make one before you clear the browser, change computer, or try something risky.')) + '</p>' +
          '<div><button type="button" class="btn btn--primary" data-backup>' + icon('download', 18) + '<span>' + esc(t('Download full backup')) + '</span></button></div>' +
          '<label class="checkbox"><input type="checkbox" data-backup-logins><span>' + esc(t('Also save the scrambled passwords, so customers can sign in after a restore on another computer')) + '</span></label>' +
          '<p class="form-hint">' + esc(t('The file holds customer details. Keep it somewhere private. Without the box ticked no password data is in the file: on a restore, accounts that are still in this browser keep their password, but accounts that are not cannot sign in. Tick the box when you move the shop to another computer or browser.')) + '</p>' +
          '<hr class="divider">' +
          '<div class="form-field"><label for="data-restore">' + esc(t('Restore from backup')) + '</label>' +
            '<input class="input" type="file" id="data-restore" accept=".json,application/json" data-restore>' +
            '<p class="form-hint">' + esc(t('Choose a backup file made on this page. You are asked to confirm before anything changes.')) + '</p></div>' +
          '<div data-restore-note aria-live="polite"></div>' +
        '</div></section>' +

        '<section class="card" aria-labelledby="data-export-title"><div class="card__header"><h2 id="data-export-title">' + esc(t('Export files')) + '</h2></div><div class="card__body stack">' +
          '<p class="text-sm">' + esc(t('The first two make your changes permanent: put them in the shop folder in place of the old files. The others open in Excel or Google Sheets.')) + '</p>' +
          '<ul class="admin-list">' +
            exportRow('config', 'store.config.js', 'All settings, with your changes. Goes in the config folder.') +
            exportRow('products-js', 'products.js', 'All products, with your changes. Goes in the data folder.') +
            exportRow('products-csv', 'Products (CSV)', 'The product list as a spreadsheet. You can edit it and import it again on the Products page.') +
            exportRow('orders-csv', 'Orders (CSV)', 'Every order with customer, items and totals.') +
            exportRow('customers-csv', 'Customers (CSV)', 'Accounts and guests with what they ordered. No passwords.') +
            exportRow('subscribers-csv', 'Newsletter sign-ups (CSV)', 'Email addresses for your mailing service.') +
          '</ul><div data-export-note aria-live="polite"></div>' +
        '</div></section>' +
      '</div>' +

      '<section class="card" aria-labelledby="data-clear-title"><div class="card__header"><h2 id="data-clear-title">' + esc(t('Empty one area')) + '</h2></div><div class="card__body stack">' +
        '<p class="text-sm">' + esc(t('Each button forgets one kind of saved data in this browser. It cannot be undone, so download a backup first if you are not sure.')) + '</p>' +
        '<div class="admin-areas">' + AREAS.map((a) =>
          '<div class="admin-area"><strong>' + esc(t(a.label)) + '</strong><p>' + esc(t(a.text)) + '</p>' +
          '<div><button type="button" class="btn btn--outline btn--sm" data-clear="' + a.id + '">' + icon('trash', 16) + '<span>' + esc(t('Empty')) + '<span class="u-sr-only">: ' + esc(t(a.label)) + '</span></span></button></div></div>').join('') +
          '<div class="admin-area"><strong>' + esc(t('Everything')) + '</strong><p>' + esc(t('Forgets all of the above at once. The shop is then exactly as it is in its files, and you will have to sign in again.')) + '</p>' +
          '<div><button type="button" class="btn btn--danger btn--sm" data-clear="all">' + icon('trash', 16) + '<span>' + esc(t('Start fresh')) + '</span></button></div></div>' +
        '</div></div></section>' +

      '<section class="card" aria-labelledby="data-live-title"><div class="card__header"><h2 id="data-live-title">' + esc(t('Going live checklist')) + '</h2></div><div class="card__body stack">' +
        '<p class="text-sm">' + esc(t('The short version of what to do before real customers use the shop:')) + '</p>' +
        '<ol class="admin-check">' + CHECKLIST.map((line) => '<li>' + esc(t(line)) + '</li>').join('') + '</ol>' +
        '<p class="text-sm">' + esc(t('The full guide, with payments and hosting, is in the docs folder of the shop:')) + ' ' +
          '<a class="link" href="' + esc(url('docs/GOING-LIVE.md')) + '" target="_blank" rel="noopener">docs/GOING-LIVE.md</a></p>' +
      '</div></section>' +
    '</div>';
    drawOverview();
  }

  function exportRow(id, name, text) {
    return '<li><span class="admin-list__main">' + esc(t(name)) + '<small>' + esc(t(text)) + '</small></span>' +
      '<button type="button" class="btn btn--outline btn--sm" data-export="' + id + '">' + icon('download', 16) + '<span>' + esc(t('Download')) + '<span class="u-sr-only"> ' + esc(t(name)) + '</span></span></button></li>';
  }

  function drawOverview() {
    const holder = box && qs('[data-overview]', box);
    if (!holder) return;
    const keys = Shop.store.keys();
    const rows = keys.map((key) => ({ key: key, size: sizeOf(key), value: Shop.store.get(key, null) })).sort((a, b) => b.size - a.size);
    const total = rows.reduce((n, r) => n + r.size, 0);
    const share = Math.min(100, Math.round((total / 1024 / BROWSER_LIMIT_KB) * 100));

    let html = '';
    if (Shop.store.isPersistent && !Shop.store.isPersistent()) {
      html += '<div class="alert alert--warning">' + icon('alert', 18) + '<p>' + esc(t('This browser does not let the shop save anything (private window, or storage switched off). Everything here is lost when the page closes.')) + '</p></div>';
    }
    html += '<p class="text-sm">' + esc(t('In use: {size} of about {limit} KB that a browser allows ({share}%).', { size: kb(total), limit: BROWSER_LIMIT_KB, share: share })) + '</p>' +
      '<div class="admin-bars__track" role="img" aria-label="' + esc(t('{share}% of the browser storage is in use', { share: share })) + '"><span class="admin-bars__fill" style="inline-size:' + Math.max(1, share) + '%"></span></div>';

    if (!rows.length) {
      html += '<p class="u-muted">' + esc(t('Nothing is saved yet.')) + '</p>';
    } else {
      html += '<div class="table-wrap" tabindex="0" role="region" aria-label="' + esc(t('What is saved in this browser')) + '"><table class="table admin-table"><thead><tr>' +
        '<th scope="col">' + esc(t('What')) + '</th><th scope="col">' + esc(t('How much')) + '</th><th scope="col" class="is-end">' + esc(t('Size')) + '</th><th scope="col">' + esc(t('Saved as')) + '</th></tr></thead><tbody>' +
        rows.map((r) => {
          const info = KEY_NAMES[r.key] || [r.key, t('Other saved data.'), ''];
          return '<tr><th scope="row"><span class="admin-cell-main">' + esc(t(info[0])) + '</span><span class="admin-cell-sub admin-cell-sub--wrap">' + esc(t(info[1])) + '</span></th>' +
            '<td>' + esc(countOf(r.key, r.value)) + '</td><td class="is-end u-nowrap">' + esc(kb(r.size)) + '</td><td><code>' + esc(r.key) + '</code></td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    holder.innerHTML = html;
  }

  function note(kind, text) {
    const cls = { error: 'alert--error', warning: 'alert--warning', success: 'alert--success' }[kind] || 'alert--info';
    return '<div class="alert ' + cls + '">' + icon(kind === 'success' ? 'check-circle' : kind === 'info' ? 'info' : 'alert', 18) + '<p>' + esc(text) + '</p></div>';
  }

  /* ---- backup ------------------------------------------------------------------------ */

  /* withLogins false (the default): the scrambled passwords stay out of the file, so a lost backup
     cannot be used to guess customer passwords. */
  function makeBackup(withLogins) {
    const data = Shop.store.exportAll();
    SKIP_KEYS.forEach((key) => { delete data[key]; });
    if (!withLogins && Array.isArray(data.users)) {
      data.users = data.users.map((user) => {
        const copy = Object.assign({}, user);
        delete copy.passHash;
        delete copy.salt;
        return copy;
      });
    }
    return {
      app: BACKUP_MARK, version: BACKUP_VERSION, exportedAt: new Date().toISOString(),
      shop: (Shop.config.store && Shop.config.store.name) || '', prefix: Shop.config.storagePrefix || '', data: data
    };
  }

  const isPlain = (o) => o !== null && typeof o === 'object' && !Array.isArray(o);

  // Returns {data, exportedAt, shop} or {error}.
  function readBackup(text) {
    let parsed;
    try { parsed = JSON.parse(text); } catch (err) { return { error: t('This is not a backup file: it could not be read as JSON.') }; }
    if (!isPlain(parsed) || parsed.app !== BACKUP_MARK || !isPlain(parsed.data)) return { error: t('This file was not made with "Download full backup" on this page.') };
    if (Number(parsed.version) > BACKUP_VERSION) return { error: t('This backup was made by a newer version of the shop and cannot be read here.') };
    const data = {};
    const shapes = { orders: 'list', users: 'list', reviews: 'list', messages: 'list', newsletter: 'list', cart: 'list', catalog: 'group', 'config-overrides': 'group', 'giftcards-used': 'group' };
    const keys = Object.keys(parsed.data);
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      if (!/^[A-Za-z0-9_.-]{1,60}$/.test(key)) return { error: t('The backup holds something with a strange name ("{key}"), so it was not used.', { key: key.slice(0, 30) }) };
      if (SKIP_KEYS.indexOf(key) >= 0) continue;
      const value = parsed.data[key];
      if (value === undefined || value === null) continue;
      if (shapes[key] === 'list' && !Array.isArray(value)) return { error: t('The "{key}" part of the backup is damaged, so nothing was changed.', { key: key }) };
      if (shapes[key] === 'group' && !isPlain(value)) return { error: t('The "{key}" part of the backup is damaged, so nothing was changed.', { key: key }) };
      data[key] = value;
    }
    if (!Object.keys(data).length) return { error: t('This backup is empty.') };
    return { data: data, exportedAt: parsed.exportedAt || '', shop: parsed.shop || '' };
  }

  function restore(input) {
    const file = input.files && input.files[0];
    const out = qs('[data-restore-note]', box);
    input.value = '';
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) { out.innerHTML = note('error', t('That file is too big to be a backup of this shop.')); return; }
    const reader = new FileReader();
    reader.onerror = function () { out.innerHTML = note('error', t('That file could not be read.')); };
    reader.onload = function () {
      const backup = readBackup(String(reader.result || ''));
      if (backup.error) { out.innerHTML = note('error', backup.error); return; }
      const parts = Object.keys(backup.data).map((key) => t((KEY_NAMES[key] || [key])[0])).join(', ');
      const when = backup.exportedAt ? A.dateTime(backup.exportedAt) : t('an unknown date');
      Shop.ui.confirm(
        t('Put back the backup from {when}? Everything saved in this browser now (orders, accounts, product and settings changes, cart) is replaced by what is in the file: {parts}.', { when: when, parts: parts }),
        { title: t('Restore from backup'), confirmLabel: t('Yes, restore it'), danger: true }
      ).then(function (yes) {
        if (!yes) { out.innerHTML = note('info', t('Nothing was changed.')); return; }
        // A backup made without passwords: accounts that exist here keep the password they have now.
        const known = {};
        (Shop.store.get('users', []) || []).forEach((user) => {
          if (user && user.email && user.passHash) known[String(user.email).toLowerCase()] = { salt: user.salt, passHash: user.passHash };
        });
        if (Array.isArray(backup.data.users)) {
          backup.data.users = backup.data.users.map((user) => {
            const old = user && user.email ? known[String(user.email).toLowerCase()] : null;
            return user && !user.passHash && old ? Object.assign({}, user, old) : user;
          });
        }
        Shop.store.keys().forEach((key) => { if (SKIP_KEYS.indexOf(key) < 0) Shop.store.remove(key); });
        const n = Shop.store.importAll(backup.data);
        afterBigChange(t('The backup was put back ({n} parts). The page loads again in a moment.', { n: n }));
      });
    };
    reader.readAsText(file);
  }

  // After data was replaced or removed: tell the libraries, then load the page again so every list is right.
  function afterBigChange(message) {
    try { Shop.reloadConfig(); } catch (err) { /* ignore */ }
    try { Shop.catalog.refresh(); } catch (err) { /* ignore */ }
    Shop.ui.toast(message, { type: 'success', duration: 4000 });
    window.setTimeout(function () { window.location.reload(); }, 1200);
  }

  /* ---- events --------------------------------------------------------------------------- */

  function onChange(e) {
    if (e.target.matches('[data-restore]')) restore(e.target);
  }

  function onClick(e) {
    const hit = (sel) => e.target.closest(sel);
    let el;

    if (hit('[data-backup]')) {
      Shop.util.download('shop-backup-' + A.today() + '.json', JSON.stringify(makeBackup(!!(qs('[data-backup-logins]', box) || {}).checked), null, 2), 'application/json');
      Shop.ui.toast(t('The backup was downloaded. Keep the file somewhere safe and private.'), { type: 'success' });
      return;
    }

    if ((el = hit('[data-export]'))) {
      const what = el.getAttribute('data-export');
      const out = qs('[data-export-note]', box);
      const day = A.today();
      let message = '';
      if (what === 'config') {
        const text = A.exportConfigJS();
        Shop.util.download('store.config.js', text, 'text/javascript');
        message = A.checkConfigJS(text) === false
          ? t('store.config.js was made, but a check found it does not match the settings in use. Keep your old file as a backup.')
          : t('store.config.js downloaded and checked. Put it in the config folder of the shop, in place of the old file.');
        out.innerHTML = note(A.checkConfigJS(text) === false ? 'warning' : 'success', message);
        return;
      }
      if (what === 'products-js') {
        Shop.util.download('products.js', Shop.catalog.exportJS(), 'text/javascript');
        message = t('products.js downloaded. Put it in the data folder of the shop, in place of the old file.');
      } else if (what === 'products-csv') {
        Shop.util.download('products-' + day + '.csv', Shop.catalog.exportCSV(), 'text/csv');
      } else if (what === 'orders-csv') {
        if (!Shop.orders.all().length) message = t('There are no orders yet: the file only has the column names.');
        Shop.util.download('orders-' + day + '.csv', A.ordersCSV(), 'text/csv');
      } else if (what === 'customers-csv') {
        Shop.util.download('customers-' + day + '.csv', A.customersCSV(), 'text/csv');
      } else if (what === 'subscribers-csv') {
        if (!Shop.newsletter.list().length) message = t('Nobody signed up yet: the file only has the column names.');
        Shop.util.download('newsletter-' + day + '.csv', A.subscribersCSV(), 'text/csv');
      }
      out.innerHTML = message ? note('info', message) : '';
      return;
    }

    if ((el = hit('[data-clear]'))) {
      const id = el.getAttribute('data-clear');
      if (id === 'all') {
        Shop.ui.confirm(t('Forget everything this shop saved in this browser: orders, accounts, cart, reviews, messages, and all your product and settings changes? This cannot be undone. Download a backup first if you might want it back.'),
          { title: t('Start fresh'), confirmLabel: t('Yes, forget everything'), danger: true }).then(function (yes) {
          if (!yes) return;
          Shop.store.clearAll();
          afterBigChange(t('Everything was forgotten. The page loads again in a moment.'));
        });
        return;
      }
      const area = AREAS.find((a) => a.id === id);
      if (!area) return;
      Shop.ui.confirm(t(area.text) + ' ' + t('This cannot be undone.'),
        { title: t('Empty: {name}', { name: t(area.label) }), confirmLabel: t('Yes, empty it'), danger: true }).then(function (yes) {
        if (!yes) return;
        if (id === 'products') Shop.catalog.reset();
        else if (id === 'settings') A.clearAllOverrides();
        else area.keys.forEach((key) => Shop.store.remove(key));
        if (area.signOut) { afterBigChange(t('Done. You are signed out: the page loads again in a moment.')); return; }
        if (id === 'cart' || id === 'orders') { afterBigChange(t('Done. The page loads again in a moment.')); return; }
        drawOverview();
        Shop.ui.toast(t('"{name}" is empty now.', { name: t(area.label) }), { type: 'success' });
      });
    }
  }
})();

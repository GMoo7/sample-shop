/* ==========================================================================
   ADMIN > CUSTOMIZER  (admin/customizer.html)
   The page that makes the shop yours without opening a code file: name and
   contact details, colours and fonts, currencies and tax, delivery, payment
   choices, features on/off, menus, and where new orders are sent.

   How it works: every control saves one setting the moment you change it, as
   a change on top of config/store.config.js (kept in this browser), and the
   preview on the right shows the result. "Download store.config.js" writes
   the complete settings file with your changes in it: put that file in the
   config folder and the changes are permanent for every visitor.

   Safe to change: FONTS (the font choices), DEVICES (preview widths),
   PREVIEW_PAGES, FEATURE_HELP (the one-line explanations), COLOR_NAMES,
   SORTS and the wording.
   ========================================================================== */
(function () {
  'use strict';

  const A = Shop.admin;
  const { esc, qs, qsa, url } = Shop.util;
  const get = Shop.util.get;
  const t = A.t;
  const icon = A.icon;

  /* ---- things you may want to change ----------------------------------------- */

  // Fonts that are already on (almost) every phone and computer: nothing to download.
  const FONTS = [
    { label: 'Clean system font (sans-serif)', value: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif' },
    { label: 'Arial / Helvetica', value: 'Arial, Helvetica, sans-serif' },
    { label: 'Verdana (wide, easy to read)', value: 'Verdana, Geneva, sans-serif' },
    { label: 'Trebuchet (friendly)', value: '"Trebuchet MS", "Lucida Grande", "Lucida Sans Unicode", sans-serif' },
    { label: 'Rounded', value: 'ui-rounded, "Arial Rounded MT Bold", "Hiragino Maru Gothic ProN", Calibri, sans-serif' },
    { label: 'Georgia (classic serif)', value: 'Georgia, "Times New Roman", serif' },
    { label: 'Palatino (elegant serif)', value: '"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif' },
    { label: 'Times (newspaper serif)', value: '"Times New Roman", Times, serif' },
    { label: 'Typewriter (monospace)', value: 'ui-monospace, "Cascadia Code", Menlo, Consolas, "Courier New", monospace' }
  ];

  const DEVICES = [
    { id: 'phone', label: 'Phone', width: 390 },
    { id: 'tablet', label: 'Tablet', width: 768 },
    { id: 'desktop', label: 'Computer', width: 1280 }
  ];

  const PREVIEW_PAGES = [
    { id: 'home', label: 'Home page', href: () => url('index.html') },
    { id: 'shop', label: 'Shop (all products)', href: () => url('shop.html') },
    { id: 'product', label: 'A product page', href: () => { const p = Shop.catalog.all()[0]; return p ? url('product.html', { id: p.slug }) : url('shop.html'); } },
    { id: 'cart', label: 'Cart', href: () => url('cart.html') },
    { id: 'checkout', label: 'Checkout', href: () => url('checkout.html') }
  ];

  const COLOR_NAMES = {
    'bg': 'Page background',
    'surface': 'Cards and boxes',
    'surface-2': 'Soft panels',
    'ink': 'Main text',
    'ink-2': 'Second text',
    'muted': 'Faint text',
    'line': 'Lines and borders',
    'primary': 'Main colour (buttons, links)',
    'primary-ink': 'Text on the main colour',
    'primary-hover': 'Main colour, pointed at',
    'primary-soft': 'Pale main colour',
    'accent': 'Second colour',
    'accent-ink': 'Text on the second colour',
    'accent-soft': 'Pale second colour'
  };

  const FEATURE_HELP = {
    wishlist: ['Wishlist', 'A heart button to save products for later.'],
    compare: ['Compare', 'Put products side by side to compare them.'],
    reviews: ['Reviews', 'Star ratings and customer reviews on product pages.'],
    quickView: ['Quick view', 'A pop-up with the product details, straight from a product card.'],
    darkMode: ['Dark mode', 'The light / dark button, and following the visitor\'s device.'],
    multiCurrency: ['Currency switcher', 'Lets visitors see prices in another currency from your list.'],
    multiLanguage: ['Language switcher', 'Lets visitors pick another language for menus and buttons.'],
    announcementBar: ['Announcement bar', 'The thin strip of messages above the header.'],
    cookieBanner: ['Cookie notice', 'The small cookie message at the bottom of the page.'],
    newsletterPopup: ['Newsletter pop-up', 'A one-time pop-up on the home page asking for an email address.'],
    guestCheckout: ['Guest checkout', 'People can buy without making an account.'],
    recentlyViewed: ['Recently viewed', 'A row with the products the visitor looked at last.'],
    stockBadges: ['Stock badges', '"Only a few left" and "Sold out" labels on products.'],
    backToTop: ['Back to top button', 'A button that jumps back to the top of a long page.']
  };

  const SORTS = [
    ['featured', 'Featured first'], ['newest', 'Newest first'], ['price-asc', 'Cheapest first'], ['price-desc', 'Most expensive first'],
    ['rating', 'Best rated first'], ['bestselling', 'Best selling first'], ['name', 'By name, A to Z']
  ];

  const SOCIAL_ICONS = ['instagram', 'facebook', 'pinterest', 'youtube', 'tiktok', 'x-twitter', 'linkedin', 'whatsapp', 'mail', 'globe'];

  /* Lists of rows (currencies, delivery methods, menu links ...).
     kind: text | raw (spaces kept) | number | flag (tick = true) | flagOff (no tick = switched off) | select | links */
  const LISTS = {
    'currency.list': {
      add: 'Add a currency', remove: 'Remove this currency', required: 'code',
      blank: { code: '', symbol: '', rate: 1, decimals: 2, position: 'before' },
      fields: [
        { key: 'code', label: 'Code', kind: 'text', size: 'sm', upper: true, attrs: { maxlength: 3, placeholder: 'EUR' } },
        { key: 'symbol', label: 'Sign', kind: 'raw', size: 'sm', attrs: { maxlength: 6 } },
        { key: 'rate', label: 'Rate', kind: 'number', size: 'sm', min: 0, attrs: { step: 'any', min: 0 } },
        { key: 'decimals', label: 'Decimals', kind: 'number', size: 'sm', min: 0, max: 4, whole: true, attrs: { step: 1, min: 0, max: 4 } }
      ]
    },
    'shipping.methods': {
      add: 'Add a delivery method', remove: 'Remove this delivery method', required: 'name', sortable: true, autoId: 'name',
      blank: { name: '', price: 0, eta: '' },
      fields: [
        { key: 'name', label: 'Name', kind: 'text', attrs: { maxlength: 60 } },
        { key: 'price', label: 'Price', kind: 'number', size: 'sm', min: 0, attrs: { step: '0.01', min: 0 } },
        { key: 'eta', label: 'How long it takes', kind: 'text', attrs: { maxlength: 60, placeholder: '2-4 business days' } },
        { key: 'freeOverThreshold', label: 'Free over the amount above', kind: 'flag' }
      ]
    },
    'payments': {
      fixed: true, sortable: true, required: 'name',
      fields: [
        { key: 'enabled', label: 'Offer it', kind: 'flagOff' },
        { key: 'name', label: 'Name', kind: 'text', attrs: { maxlength: 60 } },
        { key: 'note', label: 'Small note under it', kind: 'text', attrs: { maxlength: 80 } },
        { key: 'fee', label: 'Extra fee', kind: 'number', size: 'sm', min: 0, dropZero: true, attrs: { step: '0.01', min: 0, placeholder: '0' } }
      ]
    },
    'nav': {
      add: 'Add a menu link', remove: 'Remove this menu link', required: 'label', sortable: true,
      blank: { label: '', href: '' },
      fields: [
        { key: 'label', label: 'Words', kind: 'text', attrs: { maxlength: 40 } },
        { key: 'href', label: 'Goes to', kind: 'text', attrs: { placeholder: 'shop.html', spellcheck: 'false' } },
        { key: 'highlight', label: 'Stand out', kind: 'flag' },
        { key: 'mega', label: 'Open the big category menu', kind: 'flag' }
      ]
    },
    'footer.columns': {
      add: 'Add a footer column', remove: 'Remove this column', required: 'title', sortable: true, stack: true,
      blank: { title: '', links: [] },
      fields: [
        { key: 'title', label: 'Column title', kind: 'text', attrs: { maxlength: 40 } },
        { key: 'links', label: 'Links, one per line: the words, then | and the page. Example: Contact us | contact.html', kind: 'links' }
      ]
    },
    'social': {
      add: 'Add a social link', remove: 'Remove this social link', required: 'name', sortable: true,
      blank: { name: '', icon: 'globe', href: '' },
      fields: [
        { key: 'name', label: 'Name', kind: 'text', size: 'sm', attrs: { maxlength: 30, placeholder: 'Instagram' } },
        { key: 'icon', label: 'Icon', kind: 'select', size: 'sm', options: SOCIAL_ICONS },
        { key: 'href', label: 'Address of your page', kind: 'text', attrs: { placeholder: 'https://instagram.com/yourshop', spellcheck: 'false' } }
      ]
    }
  };

  // Plain names for the "what you changed" list (longest match wins).
  const PATH_NAMES = [
    ['store.name', 'Shop name'], ['store.tagline', 'Tagline'], ['store.logoText', 'Logo text'], ['store.logoImage', 'Logo picture'],
    ['store.email', 'Email'], ['store.phone', 'Phone'], ['store.address', 'Address'], ['store.hours', 'Opening hours'],
    ['store.orderPrefix', 'Order number letters'], ['store.demoNotice', 'Sample-shop notes'],
    ['theme.preset', 'Colour theme'], ['theme.mode', 'Light or dark'], ['theme.overrides.radius', 'Corner roundness'],
    ['theme.overrides.fontDisplay', 'Heading font'], ['theme.overrides.fontBody', 'Text font'],
    ['theme.overrides.colors.', 'Colour'], ['theme.overrides.darkColors.', 'Dark-mode colour'],
    ['currency.base', 'Main currency'], ['currency.default', 'Currency shown first'], ['currency.list', 'Currency list'],
    ['tax.rate', 'Tax rate'], ['tax.label', 'Tax name'], ['tax.included', 'Prices include tax'],
    ['shipping.freeThreshold', 'Free delivery from'], ['shipping.methods', 'Delivery methods'], ['shipping.countries', 'Delivery countries'],
    ['returns.days', 'Days to send something back'], ['returns.text', 'Line about returns'],
    ['payments', 'Payment choices'], ['coupons', 'Discount codes'], ['giftCards', 'Gift cards'],
    ['features.', 'Feature'], ['catalog.perPage', 'Products per page'], ['catalog.lowStockThreshold', 'Low-stock level'],
    ['catalog.newWithinDays', 'Days a product counts as new'], ['catalog.maxCompare', 'Most products to compare'], ['catalog.defaultSort', 'Order of products'],
    ['nav', 'Top menu'], ['announcements', 'Announcement bar messages'], ['footer.columns', 'Footer columns'], ['footer.note', 'Footer note'],
    ['social', 'Social links'], ['orderNotify.whatsapp', 'WhatsApp number for orders'], ['orderNotify.email', 'Email for orders'],
    ['seo.titleTemplate', 'Browser tab title'], ['seo.description', 'Search description'], ['seo.siteUrl', 'Website address']
  ];

  const SECTIONS = [
    { id: 'identity', label: 'Identity', hint: 'Name, logo and contact details', html: identityHTML },
    { id: 'look', label: 'Look', hint: 'Colours, corners and fonts', html: lookHTML },
    { id: 'money', label: 'Money', hint: 'Currencies and tax', html: moneyHTML },
    { id: 'delivery', label: 'Delivery', hint: 'Methods, prices, countries and returns', html: deliveryHTML },
    { id: 'payments', label: 'Payments', hint: 'Choices shown at checkout', html: paymentsHTML },
    { id: 'features', label: 'Features', hint: 'Switch parts of the shop on or off', html: featuresHTML },
    { id: 'catalog', label: 'Catalogue', hint: 'How product lists behave', html: catalogHTML },
    { id: 'menus', label: 'Menus', hint: 'Top menu, announcements, footer, social', html: menusHTML },
    { id: 'notify', label: 'Orders to you', hint: 'Get each new order as a message', html: notifyHTML },
    { id: 'seo', label: 'Search engines', hint: 'Title and description for Google', html: seoHTML }
  ];

  /* ---- state ------------------------------------------------------------------- */

  let box = null;
  let frame = null;
  let device = 'desktop';
  let previewPage = 'home';
  const rowsOf = {};            // path -> the rows being edited (kept so extra fields from the file survive)
  const timers = new Map();     // input element -> its waiting save
  let savedTimer = 0;
  let reloadTimer = 0;

  A.page({ title: t('Customizer'), render: render });

  const cfg = (path) => get(Shop.config, path);
  const fileValue = (path) => get(Shop.configDefaults, path);
  const validHex = (v) => /^#[0-9a-f]{6}$/i.test(String(v || '').trim());
  function hex6(v) {
    const s = String(v || '').trim();
    if (validHex(s)) return s.toLowerCase();
    const m = /^#?([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(s);
    if (m) return ('#' + m[1] + m[1] + m[2] + m[2] + m[3] + m[3]).toLowerCase();
    return /^[0-9a-f]{6}$/i.test(s) ? '#' + s.toLowerCase() : '';
  }

  /* ---- small builders for controls ------------------------------------------------ */

  function textField(path, label, o) {
    o = o || {};
    return A.field({
      label: t(label), value: cfg(path) == null ? '' : cfg(path), type: o.type || 'text', hint: o.hint ? t(o.hint) : '', wide: o.wide, rows: o.rows, small: true,
      attrs: Object.assign({ 'data-cfg': path, 'data-kind': o.kind || 'text' }, o.attrs || {})
    });
  }

  function numberField(path, label, o) {
    o = o || {};
    let value = cfg(path);
    if (o.percent) value = Math.round((Number(value) || 0) * 1000000) / 10000;
    return A.field({
      label: t(label), value: value == null ? '' : value, type: 'number', hint: o.hint ? t(o.hint) : '',
      attrs: Object.assign({
        'data-cfg': path, 'data-kind': o.percent ? 'percent' : 'number', inputmode: o.whole ? 'numeric' : 'decimal',
        min: o.min == null ? 0 : o.min, max: o.max == null ? null : o.max, step: o.whole ? 1 : 'any', 'data-whole': o.whole ? '1' : null
      }, o.attrs || {})
    });
  }

  function switchField(path, label, hint) {
    return A.switchField({ label: t(label), checked: !!cfg(path), hint: hint ? t(hint) : '', attrs: { 'data-cfg': path, 'data-kind': 'bool' } });
  }

  function selectField(path, label, options, o) {
    o = o || {};
    return A.field({
      label: t(label), type: 'select', value: o.value != null ? o.value : (cfg(path) == null ? '' : cfg(path)), options: options, hint: o.hint ? t(o.hint) : '',
      attrs: Object.assign({ 'data-cfg': path, 'data-kind': o.kind || 'text' }, o.attrs || {})
    });
  }

  function linesField(path, label, o) {
    o = o || {};
    const value = Array.isArray(cfg(path)) ? cfg(path).join('\n') : '';
    return A.field({
      label: t(label), type: 'textarea', value: value, rows: o.rows || 4, small: true, hint: o.hint ? t(o.hint) : '',
      attrs: { 'data-cfg': path, 'data-kind': 'lines', spellcheck: o.spell === false ? 'false' : null }
    });
  }

  const heading = (text) => '<h3 class="form-label">' + esc(t(text)) + '</h3>';
  const help = (text) => '<p class="form-hint">' + esc(t(text)) + '</p>';

  /* ---- rows editor ------------------------------------------------------------------ */

  function rowField(path, f, row, i) {
    const id = 'cz-' + path.replace(/\W/g, '-') + '-' + i + '-' + f.key;
    const value = row[f.key];
    const cls = 'admin-row__field' + (f.size === 'sm' ? ' admin-row__field--sm' : f.size === 'lg' || f.kind === 'links' ? ' admin-row__field--lg' : '');
    const extra = Object.keys(f.attrs || {}).map((k) => (f.attrs[k] == null ? '' : ' ' + k + '="' + esc(f.attrs[k]) + '"')).join('');
    if (f.kind === 'flag' || f.kind === 'flagOff') {
      const on = f.kind === 'flag' ? value === true : value !== false;
      return '<label class="checkbox"><input type="checkbox" data-f="' + esc(f.key) + '"' + (on ? ' checked' : '') + '> ' + esc(t(f.label)) + '</label>';
    }
    if (f.kind === 'select') {
      const options = f.options.indexOf(value) < 0 && value ? f.options.concat([value]) : f.options;
      return '<label class="' + cls + '" for="' + id + '"><span>' + esc(t(f.label)) + '</span><select class="select select--sm" id="' + id + '" data-f="' + esc(f.key) + '">' +
        options.map((opt) => '<option value="' + esc(opt) + '"' + (opt === value ? ' selected' : '') + '>' + esc(opt) + '</option>').join('') + '</select></label>';
    }
    if (f.kind === 'links') {
      const text = (Array.isArray(value) ? value : []).filter(Boolean).map((l) => (l.label || '') + ' | ' + (l.href || '')).join('\n');
      return '<label class="' + cls + '" for="' + id + '"><span>' + esc(t(f.label)) + '</span><textarea class="textarea textarea--sm" rows="5" id="' + id + '" data-f="' + esc(f.key) + '" spellcheck="false">' + esc(text) + '</textarea></label>';
    }
    return '<label class="' + cls + '" for="' + id + '"><span>' + esc(t(f.label)) + '</span><input class="input input--sm" id="' + id + '"' +
      (f.kind === 'number' ? ' type="number" inputmode="decimal"' : ' type="text"') + ' data-f="' + esc(f.key) + '" value="' + esc(value == null ? '' : value) + '"' + extra + '></label>';
  }

  function rowHTML(path, row, i, count) {
    const def = LISTS[path];
    const name = row[def.required] || t('row {n}', { n: i + 1 });
    const tools = '<div class="admin-row__tools">' +
      (def.sortable && count > 1
        ? '<button type="button" class="admin-icon-btn" data-row-move="-1"' + (i === 0 ? ' disabled' : '') + ' aria-label="' + esc(t('Move {name} up', { name: name })) + '" title="' + esc(t('Move up')) + '">' + icon('chevron-up', 18) + '</button>' +
          '<button type="button" class="admin-icon-btn" data-row-move="1"' + (i === count - 1 ? ' disabled' : '') + ' aria-label="' + esc(t('Move {name} down', { name: name })) + '" title="' + esc(t('Move down')) + '">' + icon('chevron-down', 18) + '</button>'
        : '') +
      (def.fixed ? '' : '<button type="button" class="admin-icon-btn admin-icon-btn--danger" data-row-del aria-label="' + esc(t(def.remove) + ': ' + name) + '" title="' + esc(t(def.remove)) + '">' + icon('trash', 18) + '</button>') +
      '</div>';
    if (def.stack) {
      return '<div class="admin-row admin-row--stack" data-row="' + i + '"><div class="admin-row__head">' + rowField(path, def.fields[0], row, i) + tools + '</div>' +
        def.fields.slice(1).map((f) => rowField(path, f, row, i)).join('') + '</div>';
    }
    return '<div class="admin-row" data-row="' + i + '">' + def.fields.map((f) => rowField(path, f, row, i)).join('') + tools + '</div>';
  }

  function listHTML(path) {
    const def = LISTS[path];
    const current = cfg(path);
    rowsOf[path] = (Array.isArray(current) ? current : []).filter((r) => r && typeof r === 'object').map((r) => Shop.util.clone(r));
    return '<div data-list="' + esc(path) + '"><div class="admin-rows" data-rows>' + rowsOf[path].map((row, i) => rowHTML(path, row, i, rowsOf[path].length)).join('') + '</div>' +
      (def.fixed ? '' : '<button type="button" class="btn btn--outline btn--sm u-mt-2" data-row-add>' + icon('plus', 16) + '<span>' + esc(t(def.add)) + '</span></button>') + '</div>';
  }

  function redrawRows(holder, focusRow, focusSelector) {
    const path = holder.getAttribute('data-list');
    qs('[data-rows]', holder).innerHTML = rowsOf[path].map((row, i) => rowHTML(path, row, i, rowsOf[path].length)).join('');
    if (focusRow == null) return;
    const row = qs('[data-row="' + focusRow + '"]', holder);
    const target = row && (qs(focusSelector || 'input, select, textarea', row) || qs('input, select, textarea, button', row));
    if (target && !target.disabled) target.focus(); else if (row) { const any = qs('button:not([disabled]), input', row); if (any) any.focus(); }
  }

  // Reads the boxes of every row back into the rows being edited.
  function readRows(holder) {
    const path = holder.getAttribute('data-list');
    const def = LISTS[path];
    qsa('[data-row]', holder).forEach((el) => {
      const row = rowsOf[path][Number(el.getAttribute('data-row'))];
      if (!row) return;
      def.fields.forEach((f) => {
        const input = qs('[data-f="' + f.key + '"]', el);
        if (!input) return;
        if (f.kind === 'flag') { if (input.checked) row[f.key] = true; else delete row[f.key]; return; }
        if (f.kind === 'flagOff') { if (input.checked) delete row[f.key]; else row[f.key] = false; return; }
        if (f.kind === 'number') {
          const raw = input.value.trim();
          let n = raw === '' ? 0 : Number(raw);
          const bad = !isFinite(n) || (f.min != null && n < f.min) || (f.max != null && n > f.max);
          Shop.forms.setError(input, bad ? t('Enter a number{range}.', { range: f.max != null ? ' ' + t('from {min} to {max}', { min: f.min || 0, max: f.max }) : '' }) : '');
          if (bad) return;                                   // keeps the last good value
          if (f.whole) n = Math.round(n);
          if (f.dropZero && !n) delete row[f.key]; else row[f.key] = n;
          return;
        }
        if (f.kind === 'links') {
          row[f.key] = input.value.split(/\r\n|\r|\n/).map((line) => {
            const cut = line.indexOf('|');
            const label = (cut < 0 ? line : line.slice(0, cut)).trim();
            const href = cut < 0 ? '' : line.slice(cut + 1).trim();
            return label ? { label: label, href: href || '#' } : null;
          }).filter(Boolean);
          return;
        }
        let value = f.kind === 'raw' ? input.value : input.value.trim();
        if (f.upper) value = value.toUpperCase();
        row[f.key] = value;
      });
    });
  }

  function saveList(holder) {
    const path = holder.getAttribute('data-list');
    const def = LISTS[path];
    readRows(holder);
    const seen = {};
    const out = [];
    rowsOf[path].forEach((row) => {
      const key = String(row[def.required] == null ? '' : row[def.required]).trim();
      if (!key) return;                                      // a row that is still being typed: not saved yet
      if (def.autoId && !row.id) {
        const base = Shop.util.slugify(row[def.autoId]) || 'item';
        let id = base, n = 2;
        const taken = (x) => rowsOf[path].some((other) => other !== row && other.id === x);
        while (taken(id)) id = base + '-' + (n++);
        row.id = id;
      }
      if (path === 'currency.list') {
        if (seen[key]) return;                               // the same currency twice: the first one counts
        if (!(Number(row.rate) > 0)) row.rate = 1;
      }
      seen[key] = true;
      out.push(Shop.util.clone(row));
    });
    if (path === 'currency.list') {
      if (!out.length) { flash(t('Keep at least one currency.'), true); return; }
      commit(path, out);
      const codes = out.map((c) => c.code);
      if (codes.indexOf(cfg('currency.base')) < 0) commit('currency.base', codes[0]);
      if (codes.indexOf(cfg('currency.default')) < 0) commit('currency.default', cfg('currency.base'));
      fillCurrencySelects();
      return;
    }
    if ((path === 'shipping.methods' || path === 'payments') && !out.some((r) => r.enabled !== false)) {
      flash(path === 'payments' ? t('Keep at least one payment choice switched on.') : t('Keep at least one delivery method.'), true);
      return;
    }
    commit(path, out);
  }

  /* ---- saving ------------------------------------------------------------------------- */

  function flash(message, isProblem) {
    const el = box && qs('[data-saved]', box);
    if (!el) return;
    el.textContent = message || t('Saved');
    el.classList.toggle('is-problem', !!isProblem);
    el.classList.add('is-on');
    window.clearTimeout(savedTimer);
    savedTimer = window.setTimeout(function () { el.classList.remove('is-on'); }, isProblem ? 5000 : 1600);
  }

  // Saves one setting, then updates the list of changes and the preview.
  function commit(path, value) {
    A.saveConfigOverride(path, value);
    flash();
    drawChanges();
    if (path.indexOf('theme.') !== 0) reloadPreview();       // colours reach the preview by themselves
  }

  function saveControl(el) {
    const path = el.getAttribute('data-cfg');
    const kind = el.getAttribute('data-kind') || 'text';
    let value;

    if (kind === 'bool') value = el.checked;
    else if (kind === 'number' || kind === 'percent') {
      const raw = el.value.trim();
      const n = Number(raw);
      const min = el.min === '' ? null : Number(el.min);
      const max = el.max === '' ? null : Number(el.max);
      let problem = '';
      if (raw === '' || !isFinite(n)) problem = t('Enter a number.');
      else if (min != null && n < min) problem = t('This cannot be less than {min}.', { min: min });
      else if (max != null && n > max) problem = t('This cannot be more than {max}.', { max: max });
      else if (el.hasAttribute('data-whole') && Math.round(n) !== n) problem = t('Enter a whole number.');
      Shop.forms.setError(el, problem);
      if (problem) return;
      value = kind === 'percent' ? Math.round(n * 10000) / 1000000 : n;
    } else if (kind === 'lines') value = el.value.split(/\r\n|\r|\n/).map((x) => x.trim()).filter(Boolean);
    else if (kind === 'digits') { value = el.value.replace(/\D/g, ''); }
    else if (kind === 'email') {
      value = el.value.trim();
      const bad = value !== '' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
      Shop.forms.setError(el, bad ? t('This does not look like an email address.') : '');
      if (bad) return;
    } else if (kind === 'color') {
      value = hex6(el.value);
      if (!value) return;
      const wrap = el.closest('.admin-color');
      const code = wrap && qs('[data-hex]', wrap);
      if (code && document.activeElement !== code) code.value = value;
      const undo = wrap && qs('[data-cfg-clear]', wrap);
      if (undo) undo.hidden = false;
    } else if (kind === 'radius') {
      value = Math.round(Number(el.value) || 0) + 'px';
      const out = qs('[data-radius-out]', box);
      if (out) out.textContent = value;
    } else if (kind === 'optional') value = el.value === '' ? undefined : el.value;   // '' = use the theme's own
    else if (kind === 'raw') value = el.value;
    else value = el.value.trim();

    if (path === 'store.name') {
      if (!value) { Shop.forms.setError(el, t('The shop needs a name.')); return; }
      Shop.forms.setError(el, '');
      followName(String(cfg('store.name') || ''), value);
    }
    if (path === 'currency.base' || path === 'currency.default') {
      if (!value) return;
    }

    commit(path, value);

    if (path.indexOf('orderNotify.') === 0) drawTestLinks();
    if (path === 'theme.mode') modeNote();
  }

  // The logo text and the browser tab title follow the shop name while they still carry the old name.
  function followName(oldName, newName) {
    if (!oldName || oldName === newName) return;
    if (cfg('store.logoText') === oldName) {
      A.saveConfigOverride('store.logoText', newName);
      const input = qs('[data-cfg="store.logoText"]', box);
      if (input) input.value = newName;
    }
    const title = String(cfg('seo.titleTemplate') || '');
    if (title.indexOf(oldName) >= 0) {
      const next = title.split(oldName).join(newName);
      A.saveConfigOverride('seo.titleTemplate', next);
      const input = qs('[data-cfg="seo.titleTemplate"]', box);
      if (input) input.value = next;
    }
  }

  /* ---- sections -------------------------------------------------------------------------- */

  function identityHTML() {
    return '<div class="admin-fields admin-fields--2">' +
      textField('store.name', 'Shop name', { attrs: { maxlength: 60 } }) +
      textField('store.tagline', 'Tagline', { attrs: { maxlength: 120 }, hint: 'One line about what you sell.' }) +
      textField('store.logoText', 'Logo text', { attrs: { maxlength: 40 }, hint: 'Shown as the logo when there is no logo picture.' }) +
      textField('store.logoImage', 'Logo picture', { attrs: { placeholder: 'assets/logo.svg', spellcheck: 'false' }, hint: 'Put your logo file in the assets folder and type its path here. Leave empty to use the logo text.' }) +
      textField('store.email', 'Email', { kind: 'email', type: 'email', attrs: { autocomplete: 'off' } }) +
      textField('store.phone', 'Phone', { attrs: { autocomplete: 'off' } }) +
      textField('store.address', 'Address', { wide: true }) +
      textField('store.hours', 'Opening hours', { attrs: { placeholder: 'Mon-Sat 9:00-18:00' } }) +
      textField('store.orderPrefix', 'Letters in front of order numbers', { attrs: { maxlength: 6, spellcheck: 'false' }, hint: 'NK gives order numbers like NK-10001.' }) +
      '</div>' +
      switchField('store.demoNotice', 'Show the "this is a sample shop" notes',
        'Switch this off when the shop is real. It hides the sample notes, the sample sign-in details and the test card hints.');
  }

  function activePreset() {
    const list = Shop.theme.presets();
    return list.find((p) => p.id === Shop.theme.preset()) || list[0] || { id: '', colors: {}, darkColors: {}, radius: '8px' };
  }

  function colorControl(set, key, labelText) {
    const path = 'theme.overrides.' + set + '.' + key;
    const own = hex6(cfg(path));
    const preset = activePreset();
    const base = hex6((preset[set] || {})[key]) || '#000000';
    const id = 'cz-' + set + '-' + key;
    return '<div class="form-field"><label for="' + id + '">' + esc(labelText) + '</label><div class="admin-color">' +
      '<input type="color" id="' + id + '" value="' + esc(own || base) + '" data-cfg="' + esc(path) + '" data-kind="color">' +
      '<input class="input input--sm" data-hex value="' + esc(own || base) + '" maxlength="7" spellcheck="false" aria-label="' + esc(t('Colour code of: {name}', { name: labelText })) + '">' +
      '<button type="button" class="admin-icon-btn" data-cfg-clear="' + esc(path) + '"' + (own ? '' : ' hidden') + ' aria-label="' +
        esc(t('Use the theme\'s colour again for: {name}', { name: labelText })) + '" title="' + esc(t('Use the theme\'s colour again')) + '">' + icon('undo', 18) + '</button>' +
      '</div></div>';
  }

  function fontOptions(current) {
    const options = [{ value: '', label: t('The theme\'s own font') }].concat(FONTS.map((f) => ({ value: f.value, label: t(f.label) })));
    if (current && !FONTS.some((f) => f.value === current)) options.push({ value: current, label: t('Your own: {font}', { font: String(current).split(',')[0].replace(/"/g, '') }) });
    return options;
  }

  function lookHTML() {
    const presets = Shop.theme.presets();
    const active = activePreset();
    const ov = cfg('theme.overrides') || {};
    const handMade = Object.keys(ov.colors || {}).length + Object.keys(ov.darkColors || {}).length;
    const radius = parseInt(ov.radius || active.radius || '8', 10) || 0;
    const keys = Object.keys(COLOR_NAMES);

    return heading('Colour theme') +
      '<div class="admin-presets" role="group" aria-label="' + esc(t('Colour theme')) + '">' + presets.map((p) =>
        '<button type="button" class="admin-preset" data-preset="' + esc(p.id) + '" aria-pressed="' + (p.id === active.id) + '">' +
          '<span class="admin-preset__dots" aria-hidden="true">' + ['bg', 'primary', 'accent', 'ink'].map((k) => '<span style="background:' + esc(hex6((p.colors || {})[k]) || 'transparent') + '"></span>').join('') + '</span>' +
          '<span>' + esc(p.label || p.id) + '</span></button>').join('') + '</div>' +
      (handMade ? '<div class="alert alert--info">' + icon('info', 18) + '<div><p>' + esc(t('You changed {n} colours by hand. They stay when you pick another theme.', { n: handMade })) + '</p>' +
        '<p><button type="button" class="link" data-clear-colors>' + esc(t('Remove my colour changes')) + '</button></p></div></div>' : '') +

      selectField('theme.mode', 'Light or dark', [
        { value: 'auto', label: t('Follow the visitor\'s device') }, { value: 'light', label: t('Always start light') }, { value: 'dark', label: t('Always start dark') }
      ]) + '<p class="form-hint" data-mode-note></p>' +

      heading('Your colours') +
      '<div class="admin-colors">' + colorControl('colors', 'primary', t(COLOR_NAMES.primary)) + colorControl('colors', 'accent', t(COLOR_NAMES.accent)) + '</div>' +
      help('Pick your brand colour and the shop works out the matching shades, also for dark mode.') +

      '<details class="admin-more"><summary>' + esc(t('Advanced: every colour, light and dark')) + '</summary><div class="admin-more__body">' +
        help('Each colour can be set by hand. The arrow next to a colour gives it back to the theme.') +
        heading('Light') + '<div class="admin-colors">' + keys.filter((k) => k !== 'primary' && k !== 'accent').map((k) => colorControl('colors', k, t(COLOR_NAMES[k]))).join('') + '</div>' +
        heading('Dark') + '<div class="admin-colors">' + keys.map((k) => colorControl('darkColors', k, t(COLOR_NAMES[k]))).join('') + '</div>' +
      '</div></details>' +

      '<div class="form-field"><label for="cz-radius">' + esc(t('Corner roundness')) + ' <span class="u-muted" data-radius-out>' + esc(radius + 'px') + '</span></label>' +
        '<input type="range" id="cz-radius" min="0" max="24" step="1" value="' + radius + '" data-cfg="theme.overrides.radius" data-kind="radius">' +
        '<p class="form-hint">' + esc(t('0 gives square corners, 24 very round ones.')) + '</p></div>' +

      '<div class="admin-fields admin-fields--2">' +
        selectField('theme.overrides.fontDisplay', 'Heading font', fontOptions(ov.fontDisplay), { kind: 'optional', value: ov.fontDisplay || '' }) +
        selectField('theme.overrides.fontBody', 'Text font', fontOptions(ov.fontBody), { kind: 'optional', value: ov.fontBody || '' }) +
      '</div>' + help('These fonts are already on phones and computers, so the shop stays fast and loads nothing from other websites.') +

      '<div><button type="button" class="btn btn--outline btn--sm" data-reset-look>' + icon('undo', 16) + '<span>' + esc(t('Reset look')) + '</span></button></div>';
  }

  function modeNote() {
    const el = box && qs('[data-mode-note]', box);
    if (!el) return;
    const dark = cfg('features.darkMode') !== false;
    el.textContent = dark
      ? t('A visitor who uses the light / dark button keeps their own choice. That includes you: use the button in the top bar to see both.')
      : t('Dark mode is switched off under Features, so "follow the device" counts as light.');
  }

  function currencyOptions() {
    return (Array.isArray(cfg('currency.list')) ? cfg('currency.list') : []).filter((c) => c && c.code).map((c) => ({ value: c.code, label: c.code + (c.symbol ? ' (' + String(c.symbol).trim() + ')' : '') }));
  }

  function fillCurrencySelects() {
    ['currency.base', 'currency.default'].forEach((path) => {
      const el = qs('[data-cfg="' + path + '"]', box);
      if (!el) return;
      el.innerHTML = currencyOptions().map((o) => '<option value="' + esc(o.value) + '">' + esc(o.label) + '</option>').join('');
      el.value = cfg(path);
    });
  }

  function moneyHTML() {
    return '<div class="admin-fields admin-fields--2">' +
      selectField('currency.base', 'Main currency', currencyOptions(), { hint: 'The currency your product prices are typed in. Its rate below must be 1.' }) +
      selectField('currency.default', 'Currency visitors see first', currencyOptions(), { hint: 'Visitors can switch if the currency switcher is on (Features).' }) +
      '</div>' +
      heading('Currencies') +
      help('Rate = how much of that currency equals 1 of your main currency. Decimals = digits after the dot (2 for dollars, 0 for rupees). Update the rates now and then: they do not change by themselves.') +
      listHTML('currency.list') +
      heading('Tax') +
      '<div class="admin-fields admin-fields--2">' +
        numberField('tax.rate', 'Tax rate in percent', { percent: true, max: 100, hint: '8 means 8%. Use 0 for no tax.' }) +
        textField('tax.label', 'What the tax is called', { attrs: { maxlength: 20, placeholder: 'Tax' }, hint: 'For example Tax, VAT or GST.' }) +
      '</div>' +
      switchField('tax.included', 'My prices already include tax', 'On: the tax is only shown as a note. Off: the tax is added on top at checkout.');
  }

  function deliveryHTML() {
    return numberField('shipping.freeThreshold', 'Free delivery from this amount', { hint: 'Orders worth this much or more get free delivery on the methods ticked below. 0 means never free.' }) +
      heading('Delivery methods') + help('A price of 0 is free (useful for pickup).') + listHTML('shipping.methods') +
      linesField('shipping.countries', 'Countries you deliver to', { rows: 6, hint: 'One country per line. They fill the country list at checkout.' }) +
      (cfg('returns') && typeof cfg('returns') === 'object'
        ? heading('Returns') + '<div class="admin-fields admin-fields--2">' +
          numberField('returns.days', 'Days to send something back', { whole: true, max: 365 }) +
          textField('returns.text', 'Short line about returns', { attrs: { maxlength: 80 }, hint: 'Shown on product pages.' }) + '</div>'
        : '');
  }

  function paymentsHTML() {
    return '<div class="alert alert--info">' + icon('info', 18) + '<p>' +
      esc(t('Out of the box no money is taken: these are the choices the customer sees. To really charge cards you connect a payment provider (see docs/GOING-LIVE.md). Cash on delivery and bank transfer work as they are.')) + '</p></div>' +
      help('Untick "Offer it" to hide a choice. The extra fee is added to the order, for example for cash on delivery.') +
      listHTML('payments');
  }

  function featuresHTML() {
    const flags = cfg('features') || {};
    return help('Switch off what you do not need. The shop hides that part everywhere.') +
      Object.keys(flags).map((key) => {
        const info = FEATURE_HELP[key] || [key, ''];
        return switchField('features.' + key, info[0], info[1]);
      }).join('');
  }

  function catalogHTML() {
    return '<div class="admin-fields admin-fields--2">' +
      numberField('catalog.perPage', 'Products per page', { whole: true, min: 1, max: 96 }) +
      selectField('catalog.defaultSort', 'Order of products', SORTS.map((s) => ({ value: s[0], label: t(s[1]) }))) +
      numberField('catalog.lowStockThreshold', 'Low-stock level', { whole: true, hint: 'At this many pieces or fewer, a product shows "only a few left".' }) +
      numberField('catalog.newWithinDays', 'Days a product counts as new', { whole: true, hint: 'Products added this recently get a "New" badge.' }) +
      numberField('catalog.maxCompare', 'Most products to compare at once', { whole: true, min: 2, max: 6 }) +
      '</div>';
  }

  function menusHTML() {
    return heading('Top menu') + help('"Goes to" is a page of the shop, such as about.html or shop.html?filter=sale, or a full web address.') + listHTML('nav') +
      linesField('announcements', 'Announcement bar messages', { rows: 4, hint: 'One message per line; they take turns. Write {freeThreshold} to show the free-delivery amount.' }) +
      heading('Footer columns') + listHTML('footer.columns') +
      textField('footer.note', 'Small note at the bottom of the footer', { type: 'textarea', rows: 2 }) +
      heading('Social links') + listHTML('social');
  }

  function notifyHTML() {
    return '<div class="prose text-sm"><p>' + esc(t('Without a server, an order stays in the browser of the person who placed it. Fill in one or both of these and the "thank you" page shows the customer a button that sends you the whole order by WhatsApp or email.')) + '</p></div>' +
      '<div class="admin-fields admin-fields--2">' +
        textField('orderNotify.whatsapp', 'Your WhatsApp number', { kind: 'digits', attrs: { inputmode: 'numeric', placeholder: '923001234567', autocomplete: 'off' }, hint: 'With the country code, digits only, no + or spaces.' }) +
        textField('orderNotify.email', 'Email address for orders', { kind: 'email', type: 'email', attrs: { placeholder: 'orders@yourshop.com', autocomplete: 'off' } }) +
      '</div><div data-test-links></div>';
  }

  function drawTestLinks() {
    const holder = box && qs('[data-test-links]', box);
    if (!holder) return;
    let links = { whatsapp: null, email: null };
    try {
      const order = Shop.orders.all()[0] || {
        id: 'TEST-1', number: 1, createdAt: new Date().toISOString(), status: 'pending',
        items: [{ id: 'test', name: 'Test product', sku: 'TEST', options: {}, qty: 1, unitPrice: 10, lineTotal: 10 }],
        totals: { subtotal: 10, discount: 0, shipping: 0, tax: 0, fee: 0, giftCard: 0, total: 10 },
        contact: { name: 'Test customer', email: 'customer@example.com', phone: '' },
        shippingAddress: { name: 'Test customer', line1: '1 Test Street', city: 'Test City', postal: '', country: '' },
        billingAddress: null, shippingMethod: { id: 'standard', name: 'Standard delivery', eta: '' },
        payment: { method: 'test', label: 'Test' }, notes: 'This is a test from your shop\'s admin panel.', history: []
      };
      links = Shop.orders.notifyLinks(order);
    } catch (err) { /* no links */ }
    holder.innerHTML = links.whatsapp || links.email
      ? '<div class="cluster"><span class="text-sm u-muted">' + esc(t('Send a test:')) + '</span>' +
        (links.whatsapp ? '<a class="btn btn--outline btn--sm" href="' + esc(links.whatsapp) + '" target="_blank" rel="noopener noreferrer">' + icon('whatsapp', 16) + '<span>' + esc(t('Open WhatsApp')) + '</span></a>' : '') +
        (links.email ? '<a class="btn btn--outline btn--sm" href="' + esc(links.email) + '">' + icon('mail', 16) + '<span>' + esc(t('Open an email')) + '</span></a>' : '') +
        '</div><p class="form-hint u-mt-2">' + esc(t('The test opens a message with your newest order (or a made-up one) written out, addressed to you. Nothing is sent until you press send.')) + '</p>'
      : '<p class="form-hint">' + esc(t('Fill in a number or an email address to try it.')) + '</p>';
  }

  function seoHTML() {
    return textField('seo.titleTemplate', 'Browser tab title', { hint: '%s is replaced by the name of the page. Example: %s | My Shop' }) +
      textField('seo.description', 'Description for search engines', { type: 'textarea', rows: 3, attrs: { maxlength: 300 }, hint: 'One or two sentences. Google may show them under your shop\'s name.' }) +
      textField('seo.siteUrl', 'Your website address', { attrs: { placeholder: 'https://www.yourshop.com', spellcheck: 'false', inputmode: 'url' }, hint: 'The address people type to reach the shop, once it is online.' });
  }

  /* ---- drawing -------------------------------------------------------------------------- */

  function render(container) {
    box = container;
    cleanOverrides();

    box.innerHTML =
      '<div class="admin-customizer">' +
        '<div class="admin-controls">' +
          '<div class="admin-head"><p class="admin-head__text">' + esc(t('Change something and it is saved straight away. The preview shows the result.')) +
            ' <a class="link admin-jump" href="#cz-preview">' + esc(t('Go to the preview')) + '</a></p>' +
            '<span class="admin-saved" data-saved role="status" aria-live="polite"></span></div>' +
          '<div class="accordion" data-accordion="single" data-sections>' + SECTIONS.map((s, i) =>
            '<div class="accordion__item' + (i === 0 ? ' is-open' : '') + '" data-section="' + s.id + '">' +
              '<button type="button" class="accordion__trigger"><span>' + esc(t(s.label)) + ' <small class="u-muted">' + esc(t(s.hint)) + '</small></span></button>' +
              '<div class="accordion__panel" data-panel="' + s.id + '"></div></div>').join('') + '</div>' +
          '<section class="card" aria-labelledby="cz-changes-title"><div class="card__header"><h2 id="cz-changes-title">' + esc(t('Your changes')) + '</h2></div>' +
            '<div class="card__body stack" data-changes></div></section>' +
        '</div>' +
        '<div class="admin-preview" id="cz-preview" tabindex="-1" data-preview>' +
          '<div class="admin-preview__bar">' +
            '<label class="u-sr-only" for="cz-page">' + esc(t('Page shown in the preview')) + '</label>' +
            '<select class="select select--sm" id="cz-page" data-preview-page>' + PREVIEW_PAGES.map((p) => '<option value="' + p.id + '">' + esc(t(p.label)) + '</option>').join('') + '</select>' +
            '<div class="btn-group btn-group--joined" role="group" aria-label="' + esc(t('Preview width')) + '">' +
              DEVICES.map((d) => '<button type="button" class="btn btn--outline btn--sm" data-device="' + d.id + '" aria-pressed="' + (d.id === device) + '">' + esc(t(d.label)) + '</button>').join('') + '</div>' +
            '<button type="button" class="admin-icon-btn" data-preview-reload aria-label="' + esc(t('Load the preview again')) + '" title="' + esc(t('Load the preview again')) + '">' + icon('refresh', 18) + '</button>' +
            '<a class="link text-sm" data-preview-open target="_blank" rel="noopener" href="' + esc(pageHref()) + '">' + esc(t('Open in a new tab')) + '</a>' +
          '</div>' +
          '<div class="admin-preview__stage" data-stage><iframe class="admin-preview__frame" data-frame title="' + esc(t('Preview of the shop')) + '" src="' + esc(pageHref()) + '"></iframe></div>' +
        '</div>' +
      '</div>';

    frame = qs('[data-frame]', box);
    drawSections();
    Shop.ui.init(box);
    drawChanges();
    sizePreview();

    box.addEventListener('input', onInput);
    box.addEventListener('change', onChange);
    box.addEventListener('click', onClick);
    box.addEventListener('keydown', function (e) {
      // Enter in a one-line box saves it now (nothing here is a form to send)
      if (e.key === 'Enter' && e.target.matches('input:not([type="checkbox"]):not([type="color"]):not([type="range"])')) { e.preventDefault(); flush(e.target); }
    });

    if (window.ResizeObserver) new ResizeObserver(Shop.util.debounce(sizePreview, 80)).observe(qs('[data-stage]', box));
    window.addEventListener('resize', Shop.util.debounce(sizePreview, 120));
    Shop.on('orders:change', drawTestLinks);
  }

  function drawSections(only) {
    SECTIONS.forEach((s) => {
      if (only && only !== s.id) return;
      const panel = qs('[data-panel="' + s.id + '"]', box);
      if (panel) panel.innerHTML = s.html();
    });
    modeNote();
    drawTestLinks();
  }

  // Settings that were saved here but are now the same as the file (after you replaced the file) are forgotten.
  function cleanOverrides() {
    const stale = [];
    (function walk(node, prefix) {
      Object.keys(node).forEach((key) => {
        const path = prefix ? prefix + '.' + key : key;
        const value = node[key];
        if (value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length) { walk(value, path); return; }
        if (A.same(value, fileValue(path))) stale.push(path);
      });
    })(A.getOverrides(), '');
    stale.forEach((path) => A.clearOverride(path));
  }

  function pathName(path) {
    let best = null;
    PATH_NAMES.forEach((row) => {
      const hit = row[0].slice(-1) === '.' ? path.indexOf(row[0]) === 0 : path === row[0];
      if (hit && (!best || row[0].length > best[0].length)) best = row;
    });
    if (!best) return path;
    if (best[0].slice(-1) !== '.') return t(best[1]);
    const rest = path.slice(best[0].length);
    const pretty = best[0] === 'features.' ? (FEATURE_HELP[rest] || [rest])[0] : (COLOR_NAMES[rest] || rest);
    return t(best[1]) + ': ' + t(pretty);
  }

  function brief(value) {
    if (value === undefined || value === null || value === '') return t('empty');
    if (value === true) return t('on');
    if (value === false) return t('off');
    if (Array.isArray(value)) return value.length === 1 ? t('1 row') : t('{n} rows', { n: value.length });
    if (typeof value === 'object') return t('several values');
    const s = String(value);
    return s.length > 42 ? s.slice(0, 40) + '...' : s;
  }

  function drawChanges() {
    const holder = box && qs('[data-changes]', box);
    if (!holder) return;
    const list = A.changes();
    holder.innerHTML =
      (list.length
        ? '<p class="text-sm u-muted">' + esc(t('{n} settings are different from config/store.config.js. They are saved in this browser only.', { n: list.length })) + '</p>' +
          '<ul class="admin-changes">' + list.map((c) =>
            '<li><span class="admin-changes__text"><strong>' + esc(pathName(c.path)) + '</strong><small>' + esc(brief(c.from)) + ' &rarr; ' + esc(brief(c.to)) + '</small></span>' +
            '<button type="button" class="btn btn--ghost btn--sm" data-undo="' + esc(c.path) + '">' + esc(t('Undo')) + '<span class="u-sr-only"> ' + esc(pathName(c.path)) + '</span></button></li>').join('') + '</ul>'
        : '<p class="text-sm u-muted">' + esc(t('Nothing is changed: the shop uses config/store.config.js exactly as it is.')) + '</p>') +
      '<div class="cluster">' +
        '<button type="button" class="btn btn--primary btn--sm" data-download>' + icon('download', 16) + '<span>' + esc(t('Download store.config.js')) + '</span></button>' +
        (list.length ? '<button type="button" class="btn btn--outline btn--sm" data-reset-all>' + icon('undo', 16) + '<span>' + esc(t('Reset everything to the file\'s settings')) + '</span></button>' : '') +
      '</div>' +
      '<p class="form-hint">' + esc(t('To make your changes permanent: download the file and put it in the config folder of the shop, in place of the old store.config.js.')) + '</p>' +
      '<div data-download-note aria-live="polite"></div>';
  }

  /* ---- events ----------------------------------------------------------------------------- */

  function flush(el) {
    if (timers.has(el)) { window.clearTimeout(timers.get(el)); timers.delete(el); }
    const holder = el.closest('[data-list]');
    if (holder) saveList(holder);
    else if (el.hasAttribute('data-cfg')) saveControl(el);
  }

  function onInput(e) {
    const el = e.target;
    if (el.matches('[data-hex]')) {
      const value = hex6(el.value);
      const picker = value && qs('input[type="color"]', el.closest('.admin-color'));
      if (picker) { picker.value = value; wait(picker, 250); }
      return;
    }
    if (!el.closest('[data-list]') && !el.hasAttribute('data-cfg')) return;
    if (el.type === 'checkbox' || el.tagName === 'SELECT') return;            // these save on "change"
    wait(el, el.type === 'color' || el.type === 'range' ? 120 : 600);
  }

  function wait(el, ms) {
    if (timers.has(el)) window.clearTimeout(timers.get(el));
    timers.set(el, window.setTimeout(function () { timers.delete(el); if (el.isConnected) flush(el); }, ms));
  }

  function onChange(e) {
    const el = e.target;
    if (el.matches('[data-preview-page]')) { previewPage = el.value; showPage(); return; }
    if (el.matches('[data-hex]')) { if (!hex6(el.value)) { const p = qs('input[type="color"]', el.closest('.admin-color')); if (p) el.value = p.value; } return; }
    if (el.closest('[data-list]') || el.hasAttribute('data-cfg')) flush(el);
  }

  function redrawAll() {
    drawSections();
    drawChanges();
    reloadPreview();
  }

  function onClick(e) {
    const hit = (sel) => { const el = e.target.closest(sel); return el && box.contains(el) ? el : null; };
    let el;

    if ((el = hit('[data-preset]'))) {
      const id = el.getAttribute('data-preset');
      commit('theme.preset', id);
      drawSections('look');
      const again = qs('[data-preset="' + id + '"]', box);
      if (again) again.focus();
      return;
    }
    if ((el = hit('[data-cfg-clear]'))) {
      const path = el.getAttribute('data-cfg-clear');
      commit(path, undefined);
      drawSections('look');
      const again = qs('[data-cfg="' + path + '"]', box);
      if (again) again.focus();
      return;
    }
    if (hit('[data-clear-colors]')) {
      A.saveConfigOverride('theme.overrides.colors', undefined);
      commit('theme.overrides.darkColors', undefined);
      drawSections('look');
      const first = qs('[data-preset][aria-pressed="true"]', box);
      if (first) first.focus();
      return;
    }
    if ((el = hit('[data-reset-look]'))) {
      Shop.ui.confirm(t('Put the colours, corners, fonts and light / dark setting back to how they are in config/store.config.js?'),
        { title: t('Reset look'), confirmLabel: t('Reset look'), danger: true }).then(function (yes) {
        if (!yes) return;
        A.clearOverride('theme');
        flash();
        drawSections('look');
        drawChanges();
        Shop.ui.toast(t('The look is back to the file\'s settings.'), { type: 'success' });
      });
      return;
    }

    // rows: add, remove, move
    if ((el = hit('[data-row-add]'))) {
      const holder = el.closest('[data-list]');
      const path = holder.getAttribute('data-list');
      readRows(holder);
      rowsOf[path].push(Shop.util.clone(LISTS[path].blank));
      redrawRows(holder, rowsOf[path].length - 1);
      return;
    }
    if ((el = hit('[data-row-del]'))) {
      const holder = el.closest('[data-list]');
      const path = holder.getAttribute('data-list');
      const i = Number(el.closest('[data-row]').getAttribute('data-row'));
      readRows(holder);
      const kept = rowsOf[path].filter((r, n) => n !== i && String(r[LISTS[path].required] || '').trim());
      if ((path === 'currency.list' || path === 'shipping.methods') && !kept.length) {
        flash(path === 'currency.list' ? t('Keep at least one currency.') : t('Keep at least one delivery method.'), true);
        return;
      }
      rowsOf[path].splice(i, 1);
      redrawRows(holder, Math.min(i, rowsOf[path].length - 1));
      if (!rowsOf[path].length) { const add = qs('[data-row-add]', holder); if (add) add.focus(); }
      saveList(holder);
      return;
    }
    if ((el = hit('[data-row-move]'))) {
      const holder = el.closest('[data-list]');
      const path = holder.getAttribute('data-list');
      const i = Number(el.closest('[data-row]').getAttribute('data-row'));
      const step = Number(el.getAttribute('data-row-move'));
      const j = i + step;
      readRows(holder);
      if (j < 0 || j >= rowsOf[path].length) return;
      const moved = rowsOf[path].splice(i, 1)[0];
      rowsOf[path].splice(j, 0, moved);
      redrawRows(holder, j, '[data-row-move="' + step + '"]:not([disabled])');
      saveList(holder);
      return;
    }

    // changes
    if ((el = hit('[data-undo]'))) {
      A.clearOverride(el.getAttribute('data-undo'));
      flash(t('Undone'));
      redrawAll();
      const title = qs('#cz-changes-title', box);
      const next = qs('[data-undo]', box) || qs('[data-download]', box);
      if (next) next.focus(); else if (title) title.focus();
      return;
    }
    if (hit('[data-reset-all]')) {
      Shop.ui.confirm(t('Throw away every setting you changed in this panel (also discount codes and gift cards) and use config/store.config.js as it is? Download the file first if you want to keep your changes.'),
        { title: t('Reset everything'), confirmLabel: t('Yes, reset everything'), danger: true }).then(function (yes) {
        if (!yes) return;
        A.clearAllOverrides();
        redrawAll();
        Shop.ui.toast(t('All settings are back to the file.'), { type: 'success' });
      });
      return;
    }
    if (hit('[data-download]')) {
      timers.forEach((id, input) => { window.clearTimeout(id); if (input.isConnected) flush(input); });
      const text = A.exportConfigJS();
      const ok = A.checkConfigJS(text);
      Shop.util.download('store.config.js', text, 'text/javascript');
      const note = qs('[data-download-note]', box);
      if (note) {
        note.innerHTML = ok === false
          ? '<div class="alert alert--warning">' + icon('alert', 18) + '<p>' + esc(t('The file was made, but a check found it does not match the settings on screen. Please report this, and keep your old file as a backup.')) + '</p></div>'
          : '<div class="alert alert--success">' + icon('check-circle', 18) + '<p>' + esc(t('Downloaded and checked: the file holds exactly the settings you see here. Put it in the config folder, then come back and the list above will be empty.')) + '</p></div>';
      }
      return;
    }

    // preview
    if ((el = hit('[data-device]'))) {
      device = el.getAttribute('data-device');
      qsa('[data-device]', box).forEach((b) => b.setAttribute('aria-pressed', String(b === el)));
      sizePreview();
      return;
    }
    if (hit('[data-preview-reload]')) reloadPreview(true);
  }

  /* ---- preview ------------------------------------------------------------------------------ */

  function pageHref() {
    const page = PREVIEW_PAGES.find((p) => p.id === previewPage) || PREVIEW_PAGES[0];
    return page.href();
  }

  function showPage() {
    const href = pageHref();
    if (frame) frame.src = href;
    const open = qs('[data-preview-open]', box);
    if (open) open.href = href;
  }

  function sizePreview() {
    const stage = box && qs('[data-stage]', box);
    if (!stage || !frame) return;
    const d = DEVICES.find((x) => x.id === device) || DEVICES[0];
    const room = stage.clientWidth;
    if (!room) return;
    const scale = Math.min(1, room / d.width);
    const shown = Math.max(420, Math.min(900, window.innerHeight - 220));     // how tall the preview is on screen
    const height = Math.round(shown / scale);
    frame.style.inlineSize = d.width + 'px';
    frame.style.blockSize = height + 'px';
    frame.style.transform = scale < 1 ? 'scale(' + scale.toFixed(4) + ')' : '';
    stage.style.blockSize = Math.round(height * scale) + 'px';
  }

  // Loads the previewed page again (it reads the saved settings when it starts) and keeps its scroll position.
  function reloadPreview(now) {
    window.clearTimeout(reloadTimer);
    reloadTimer = window.setTimeout(function () {
      if (!frame) return;
      let y = 0;
      try { y = frame.contentWindow.scrollY || 0; } catch (err) { y = 0; }
      const back = function () {
        frame.removeEventListener('load', back);
        const put = function () { try { frame.contentWindow.scrollTo(0, y); } catch (err) { /* ignore */ } };
        put();
        window.setTimeout(put, 250);
        window.setTimeout(put, 800);
      };
      if (y) frame.addEventListener('load', back);
      try { frame.contentWindow.location.reload(); } catch (err) { frame.src = pageHref(); }
    }, now ? 0 : 450);
  }
})();

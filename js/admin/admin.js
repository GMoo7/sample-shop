/* ==========================================================================
   ADMIN SHELL  -  Shop.admin
   The frame every admin page shares: the side menu, the top bar, the sign-in
   check, and helpers the admin pages use (tables, saving settings, exports).

   Everything the panel changes is saved in THIS browser only. To make changes
   permanent for every visitor, export the files on the "Data & backup" page
   and replace the ones in the shop folder.

   Public API
     page({title, intro?, render(container)})  build the frame, check the sign-in, then call render
     table(container, options)                 searchable / sortable / paged table (see below)
     saveConfigOverride(path, value)           change one setting, e.g. ('store.name', 'My shop')
     clearOverride(path)                       put one setting back to what the file says
     clearAllOverrides()                       put every setting back
     getOverrides()                            the saved changes as an object
     changes()                                 [{path, from, to}]  what differs from the file
     money(amount)                             price text in the shop's base currency
     dateTime(iso)  day(iso)                   readable dates
     csv(rows)                                 list of lists -> CSV text (safe for spreadsheets)
     ordersCSV()  customersCSV()  subscribersCSV()
     customers()                               accounts and guests with order count and total spent
     exportConfigJS()                          text of a complete new config/store.config.js
     checkConfigJS(text)                       true when that text loads to the current settings
     field(...)  switchField(...)              small form-field builders
     nav                                       the side menu entries

   table(container, {
     columns: [{key, label, sort?: true | fn(row), render?: fn(row) -> html, align?: 'end', tight?: true}],
     rows: fn() -> list,  rowId: fn(row) -> id,
     search?: {label, placeholder, text: fn(row) -> text},
     filters?: [{id, label, type: 'select' | 'checkbox' | 'date', options?: list or fn, test: fn(row, value)}],
     selectable?, bulk?: fn(ids) -> html, pageSize? = 20, defaultSort?: {key, dir}, empty?, rowClass?: fn(row)
   })  ->  {refresh(), selected(), clearSelection(), visible(), setFilter(id, value), el}

   Safe to change: the NAV list (menu order and names) and the wording.
   ========================================================================== */
(function () {
  'use strict';

  const Shop = (window.Shop = window.Shop || {});
  const util = Shop.util;
  const esc = util.esc;
  const qs = util.qs;
  const qsa = util.qsa;

  const t = (text, vars) => (Shop.i18n && Shop.i18n.t ? Shop.i18n.t(text, vars) : util.fill(text, vars));
  const icon = (name, size) => (typeof Shop.icon === 'function' ? Shop.icon(name, size) : '');

  const OVERRIDES_KEY = 'config-overrides';
  /* The admin email and the sample admin login come from js/lib/auth.js. There is no sample login
     (null) when store.demoNotice is false or a server handles the logins: then no hint is shown. */
  const adminEmail = () => String((Shop.auth && Shop.auth.adminEmail) || 'admin@example.com').toLowerCase();
  const sampleAdmin = () => ((Shop.auth && Array.isArray(Shop.auth.sampleAccounts) ? Shop.auth.sampleAccounts : [])
    .filter((a) => a && a.role === 'admin')[0]) || null;

  /* The side menu. `page` is the data-page name of the admin page. */
  const NAV = [
    { page: 'admin-dashboard', href: 'admin/index.html', label: 'Dashboard', icon: 'chart' },
    { page: 'admin-products', href: 'admin/products.html', label: 'Products', icon: 'box' },
    { page: 'admin-orders', href: 'admin/orders.html', label: 'Orders', icon: 'package' },
    { page: 'admin-customers', href: 'admin/customers.html', label: 'Customers', icon: 'users' },
    { page: 'admin-discounts', href: 'admin/discounts.html', label: 'Discounts', icon: 'percent' },
    { page: 'admin-customizer', href: 'admin/customizer.html', label: 'Customizer', icon: 'settings' },
    { page: 'admin-data', href: 'admin/data.html', label: 'Data & backup', icon: 'download' }
  ];

  const BANNER = 'This panel saves changes in this browser only. To make them permanent for every visitor, ' +
    'export the files on the Data & backup page and replace the ones in the shop folder.';

  /* ---- small helpers ------------------------------------------------------ */

  const isPlain = (o) => o !== null && typeof o === 'object' && Object.prototype.toString.call(o) === '[object Object]';

  // The same text for the same data, whatever order the keys are in.
  function stable(value) {
    if (Array.isArray(value)) return '[' + value.map(stable).join(',') + ']';
    if (isPlain(value)) {
      return '{' + Object.keys(value).filter((k) => value[k] !== undefined).sort()
        .map((k) => JSON.stringify(k) + ':' + stable(value[k])).join(',') + '}';
    }
    const text = JSON.stringify(value);
    return text === undefined ? 'null' : text;
  }
  const same = (a, b) => stable(a) === stable(b);

  function baseCurrency() {
    const c = Shop.config.currency || {};
    return c.base || c.default || undefined;
  }

  function money(amount) {
    const code = baseCurrency();
    return Shop.money.format(Number(amount) || 0, code ? { code: code } : undefined);
  }

  function day(value) { return value ? util.formatDate(value) : ''; }

  function dateTime(value) {
    const d = new Date(value);
    if (!value || isNaN(d.getTime())) return value ? String(value) : '';
    const two = (n) => String(n).padStart(2, '0');
    return util.formatDate(d) + ', ' + two(d.getHours()) + ':' + two(d.getMinutes());
  }

  function todayStamp() {
    const d = new Date();
    const two = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
  }

  /* ---- saved settings (config overrides) ---------------------------------- */

  function getOverrides() {
    const saved = Shop.store.get(OVERRIDES_KEY, {});
    return isPlain(saved) ? saved : {};
  }

  function pathParts(path) { return String(path).split('.').filter(Boolean); }

  function setPath(target, path, value) {
    const parts = pathParts(path);
    const last = parts.pop();
    let node = target;
    parts.forEach((part) => {
      if (!isPlain(node[part])) node[part] = {};
      node = node[part];
    });
    node[last] = value;
  }

  function unsetPath(target, path) {
    const parts = pathParts(path);
    const last = parts.pop();
    let node = target;
    for (let i = 0; i < parts.length; i++) {
      if (!isPlain(node[parts[i]])) return;
      node = node[parts[i]];
    }
    delete node[last];
  }

  // Empty groups left behind after removing a value are removed too.
  function prune(obj) {
    Object.keys(obj).forEach((key) => {
      if (!isPlain(obj[key])) return;
      prune(obj[key]);
      if (!Object.keys(obj[key]).length) delete obj[key];
    });
    return obj;
  }

  function writeOverrides(next) {
    prune(next);
    if (Object.keys(next).length) Shop.store.set(OVERRIDES_KEY, next);
    else Shop.store.remove(OVERRIDES_KEY);
    Shop.reloadConfig();
    Shop.emit('admin:settings', { overrides: next });
  }

  // A value equal to the one in the settings file is not kept as a change.
  function saveConfigOverride(path, value) {
    const next = getOverrides();
    const fileValue = util.get(Shop.configDefaults, path);
    if (value === undefined || same(value, fileValue)) unsetPath(next, path);
    else setPath(next, path, util.clone(value));
    writeOverrides(next);
    return util.get(Shop.config, path);
  }

  function clearOverride(path) {
    const next = getOverrides();
    unsetPath(next, path);
    writeOverrides(next);
  }

  function clearAllOverrides() { writeOverrides({}); }

  // Every saved change as one line: lists count as one value.
  function changes() {
    const out = [];
    (function walk(node, prefix) {
      Object.keys(node).forEach((key) => {
        const path = prefix ? prefix + '.' + key : key;
        if (isPlain(node[key])) { walk(node[key], path); return; }
        const from = util.get(Shop.configDefaults, path);
        if (!same(from, node[key])) out.push({ path: path, from: from, to: node[key] });
      });
    })(getOverrides(), '');
    return out;
  }

  /* ---- CSV ------------------------------------------------------------------ */

  // Text typed by customers that starts with = + - @ could run as a formula in a spreadsheet: defuse it.
  function csvCell(value) {
    let s = String(value == null ? '' : value);
    if (typeof value !== 'number' && /^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s;
    return /[",;\r\n\t]|^\s|\s$/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function csv(rows) {
    return rows.map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
  }

  function addressLine(a) {
    if (!a) return '';
    return [a.line1, a.line2, a.city, a.region, a.postal, a.country].filter(Boolean).join(', ');
  }

  function ordersCSV(list) {
    const orders = list || Shop.orders.all();
    const rows = [['order', 'date', 'status', 'customer', 'email', 'phone', 'items', 'pieces', 'subtotal', 'discount',
      'coupon', 'delivery', 'tax', 'fee', 'gift card', 'total', 'currency', 'payment', 'delivery method',
      'address', 'notes', 'sample order']];
    orders.forEach((o) => {
      const totals = o.totals || {};
      const contact = o.contact || {};
      rows.push([
        o.id, o.createdAt, o.status, contact.name, contact.email, contact.phone,
        (o.items || []).map((i) => i.qty + ' x ' + i.name).join('; '),
        util.sum(o.items || [], (i) => i.qty),
        totals.subtotal || 0, totals.discount || 0, totals.couponCode || '', totals.shipping || 0, totals.tax || 0,
        totals.fee || 0, totals.giftCard || 0, totals.total || 0, o.baseCurrency || baseCurrency() || '',
        (o.payment && (o.payment.label || o.payment.method)) || '',
        (o.shippingMethod && o.shippingMethod.name) || '',
        addressLine(o.shippingAddress), o.notes || '', o.sample ? 'yes' : ''
      ]);
    });
    return csv(rows);
  }

  /* Accounts (never their password data) plus guests who ordered, with what they bought. */
  function customers() {
    const lower = (s) => String(s == null ? '' : s).trim().toLowerCase();
    const users = Shop.store.get('users', []);
    const me = Shop.auth.user();
    const byEmail = {};
    const byId = {};
    const list = [];
    (Array.isArray(users) ? users : []).forEach((u) => {
      if (!u || !u.email) return;
      const row = {
        id: u.id, name: u.name || '', email: u.email, phone: u.phone || '', type: 'account',
        joined: u.createdAt || '', orders: 0, spent: 0, lastOrder: '',
        admin: u.role === 'admin' || lower(u.email) === adminEmail() || (!!me && me.id === u.id && Shop.auth.isAdmin())
      };
      byEmail[lower(u.email)] = row;
      if (u.id) byId[u.id] = row;
      list.push(row);
    });
    Shop.orders.all().forEach((o) => {
      const contact = o.contact || {};
      const mail = lower(contact.email);
      let row = (o.userId && byId[o.userId]) || byEmail[mail];
      if (!row) {
        if (!mail) return;
        row = {
          id: 'guest:' + mail, name: contact.name || '', email: mail, phone: contact.phone || '',
          type: o.sample ? 'sample' : 'guest', joined: '', orders: 0, spent: 0, lastOrder: '', admin: false
        };
        byEmail[mail] = row;
        list.push(row);
      }
      row.orders += 1;
      if (o.status !== 'cancelled' && o.status !== 'refunded') {
        row.spent = Math.round((row.spent + (Number(o.totals && o.totals.total) || 0)) * 100) / 100;
      }
      if (String(o.createdAt || '') > row.lastOrder) row.lastOrder = String(o.createdAt || '');
    });
    return list;
  }

  function customersCSV() {
    const rows = [['name', 'email', 'phone', 'type', 'joined', 'orders', 'total spent', 'last order']];
    customers().forEach((c) => rows.push([c.name, c.email, c.phone, c.type, c.joined, c.orders, c.spent, c.lastOrder]));
    return csv(rows);
  }

  function subscribersCSV() {
    const rows = [['email', 'signed up']];
    Shop.newsletter.list().forEach((s) => rows.push([s.email, s.at || '']));
    return csv(rows);
  }

  /* ---- a new config/store.config.js from the current settings --------------- */

  const CONFIG_SECTIONS = [
    { keys: ['store'], title: 'Who you are' },
    { keys: ['theme'], title: 'Look' },
    { keys: ['currency', 'tax'], title: 'Money' },
    { keys: ['shipping'], title: 'Delivery' },
    { keys: ['returns'], title: 'Returns' },
    { keys: ['payments'], title: 'Payment choices shown at checkout (demo: no money is taken)' },
    { keys: ['coupons'], title: 'Discount codes' },
    { keys: ['giftCards'], title: 'Gift cards (demo codes with a balance)' },
    { keys: ['nav', 'announcements'], title: 'Top menu' },
    { keys: ['footer', 'social'], title: 'Footer' },
    { keys: ['languages'], title: 'Languages (menus and buttons are translated; page text stays English)' },
    { keys: ['features'], title: 'Switch features on and off' },
    { keys: ['catalog'], title: 'Catalogue behaviour' },
    { keys: ['seo'], title: 'Search engines' },
    {
      keys: ['backend'], title: 'Going live: where orders, logins and messages are sent',
      note: [
        "'local' = everything is kept in the visitor's browser (good for trying it out).",
        "'rest'  = send to your own server. Fill baseUrl and the paths you support;",
        '          any action without a path keeps working locally.',
        "See docs/GOING-LIVE.md. You can also plug in code:  Shop.backend.on('order.place', fn)"
      ]
    },
    {
      keys: ['orderNotify'], title: 'Get each new order as a message (works without a server)',
      note: [
        'If you fill one in, the "thank you" page shows a button that opens WhatsApp',
        'or an email with the full order written out, ready to send to you.'
      ]
    },
    { keys: ['storagePrefix', 'debug'], title: 'Technical' }
  ];

  function configComments() {
    const presetIds = Shop.theme && Shop.theme.presets ? Shop.theme.presets().map((p) => p.id).join(' | ') : '';
    return {
      'store.logoText': 'text logo; set logoImage to use a picture instead',
      'store.logoImage': "e.g. 'assets/logo.svg'",
      'store.orderPrefix': 'the letters in front of order numbers',
      'store.demoNotice': 'shows "This is a demo store" notes. Set false when live.',
      'theme.preset': (presetIds ? presetIds + '  ' : '') + '(see config/themes.js)',
      'theme.mode': "light | dark | auto (follows the visitor's device)",
      'theme.overrides': 'optional: change single values on top of the preset',
      'theme.overrides.colors': "e.g. { primary: '#0a66c2' }",
      'theme.overrides.radius': "e.g. '4px'  (corner roundness)",
      'theme.overrides.fontDisplay': "e.g. 'Georgia, serif'  (headings)",
      'theme.overrides.fontBody': "e.g. 'Arial, sans-serif'",
      'currency.base': 'all prices in data/products.js are in this currency',
      'tax.rate': '0.08 = 8%',
      'tax.included': 'true = prices already include tax',
      'shipping.freeThreshold': 'free standard delivery over this subtotal (0 = never free)',
      'returns.days': 'how many days a customer has to send something back',
      'returns.text': 'short line shown on product pages',
      'features.newsletterPopup': 'one-time pop-up on the home page',
      'catalog.newWithinDays': 'products added in the last N days get a "New" badge',
      'catalog.defaultSort': 'featured | newest | price-asc | price-desc | rating | bestselling | name',
      'backend.baseUrl': "e.g. 'https://api.yourshop.com'",
      'backend.headers': 'extra headers sent with every request',
      'orderNotify.whatsapp': "your number with country code, digits only, e.g. '923001234567'",
      'orderNotify.email': "e.g. 'orders@yourshop.com'",
      storagePrefix: 'browser storage keys start with this',
      debug: 'true = log analytics events to the console'
    };
  }

  function jsString(s) {
    return "'" + String(s)
      .replace(/\\/g, '\\\\').replace(/'/g, "\\'")
      .replace(/\r\n|\r|\n/g, '\\n').replace(/\t/g, '\\t')
      .replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')
      .replace(/<\/(script)/gi, '<\\/$1') + "'";
  }

  const jsKey = (k) => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : jsString(k));

  function jsInline(v) {
    if (v === null || v === undefined) return 'null';
    if (typeof v === 'string') return jsString(v);
    if (typeof v === 'number') return isFinite(v) ? String(v) : 'null';
    if (typeof v === 'boolean') return String(v);
    if (Array.isArray(v)) return v.length ? '[' + v.map(jsInline).join(', ') + ']' : '[]';
    if (typeof v === 'object') {
      const keys = Object.keys(v).filter((k) => v[k] !== undefined && typeof v[k] !== 'function');
      return keys.length ? '{ ' + keys.map((k) => jsKey(k) + ': ' + jsInline(v[k])).join(', ') + ' }' : '{}';
    }
    return 'null';
  }

  // One value written out tidily. `pad` is the indent of the line the value starts on.
  function jsPretty(v, pad, path, comments) {
    const inner = pad + '  ';
    if (Array.isArray(v)) {
      const flat = jsInline(v);
      const simple = v.every((x) => x === null || typeof x !== 'object');
      if (!v.length || (simple && flat.length <= 110)) return flat;
      return '[\n' + v.map((item) => {
        const one = jsInline(item);
        return inner + (one.length <= 118 ? one : jsPretty(item, inner, path + '[]', comments));
      }).join(',\n') + '\n' + pad + ']';
    }
    if (isPlain(v)) {
      const keys = Object.keys(v).filter((k) => v[k] !== undefined && typeof v[k] !== 'function');
      if (!keys.length) return '{}';
      const lines = keys.map((k, i) => {
        const childPath = path ? path + '.' + k : k;
        const text = jsPretty(v[k], inner, childPath, comments);
        const comma = i < keys.length - 1 ? ',' : '';
        const note = comments[childPath];
        const firstBreak = text.indexOf('\n');
        if (!note) return inner + jsKey(k) + ': ' + text + comma;
        if (firstBreak < 0) return (inner + jsKey(k) + ': ' + text + comma).padEnd(35) + '  // ' + note;
        // a value over several lines: the note goes on its first line
        return (inner + jsKey(k) + ': ' + text.slice(0, firstBreak)).padEnd(35) + '  // ' + note + text.slice(firstBreak) + comma;
      });
      return '{\n' + lines.join('\n') + '\n' + pad + '}';
    }
    return jsInline(v);
  }

  function exportConfigJS() {
    const cfg = util.clone(Shop.config);
    const comments = configComments();
    const used = {};
    const out = [
      '/* ==========================================================================',
      '   STORE SETTINGS  -  this is the main file you edit to make the shop yours.',
      '   Change a value, save, refresh the browser. No build step.',
      '   (The Admin > Customizer page can also change these and export a new file.)',
      '',
      '   This copy was made by the admin panel on ' + todayStamp() + '.',
      '   Put it in the config folder as store.config.js (replace the old one).',
      '   ========================================================================== */',
      'window.SHOP_CONFIG = {'
    ];
    const blocks = [];
    const heading = (title) => {
      const start = '  /* ---- ' + title + ' ';
      return start + '-'.repeat(Math.max(4, 76 - start.length)) + ' */';
    };
    const entry = (key) => {
      used[key] = true;
      const text = jsPretty(cfg[key], '  ', key, comments);
      const note = comments[key];
      const line = '  ' + jsKey(key) + ': ' + text;
      return { line: line, note: note && text.indexOf('\n') < 0 ? note : '' };
    };

    CONFIG_SECTIONS.forEach((section) => {
      const keys = section.keys.filter((k) => Object.prototype.hasOwnProperty.call(cfg, k) && cfg[k] !== undefined);
      if (!keys.length) return;
      let head;
      if (section.note) {
        const start = '  /* ---- ' + section.title + ' ';
        head = start + '-'.repeat(Math.max(4, 76 - start.length)) + '\n' +
          section.note.map((line) => '     ' + line).join('\n') + '  */';
      } else head = heading(section.title);
      blocks.push({ head: head, entries: keys.map(entry) });
    });

    const rest = Object.keys(cfg).filter((k) => !used[k] && cfg[k] !== undefined && typeof cfg[k] !== 'function');
    if (rest.length) blocks.push({ head: heading('Other settings'), entries: rest.map(entry) });

    // Commas: every entry except the very last one in the file.
    const total = blocks.reduce((n, b) => n + b.entries.length, 0);
    let seen = 0;
    blocks.forEach((block) => {
      out.push('');
      out.push(block.head);
      block.entries.forEach((e, i) => {
        seen += 1;
        const text = e.line + (seen < total ? ',' : '');
        out.push(e.note ? text.padEnd(35) + '  // ' + e.note : text);
        if (i < block.entries.length - 1 && e.line.indexOf('\n') >= 0) out.push('');
      });
    });
    out.push('};');
    out.push('');
    const text = out.join('\n');

    // Safety net: if the tidy file does not load back to the same settings, hand out a plain one that does.
    if (checkConfigJS(text) === false) {
      return '/* STORE SETTINGS - made by the admin panel on ' + todayStamp() + '.\n' +
        '   Put it in the config folder as store.config.js (replace the old one). */\n' +
        'window.SHOP_CONFIG = ' + JSON.stringify(cfg, null, 2) + ';\n';
    }
    return text;
  }

  // Loads the text the way a browser would and compares the result with the settings in use.
  // true = the same, false = different or broken, null = this browser does not allow the check.
  function checkConfigJS(text) {
    let loaded;
    try {
      const sandbox = {};
      loaded = new Function('window', String(text) + '\n;return window.SHOP_CONFIG;')(sandbox);   // eslint-disable-line no-new-func
    } catch (err) {
      if (err && /unsafe-eval|Content Security Policy|EvalError/i.test(String(err.name) + ' ' + String(err.message))) return null;
      return false;
    }
    return same(loaded, util.clone(Shop.config));
  }

  /* ---- form-field builders ---------------------------------------------------- */

  let fieldCount = 0;
  const attrs = (map) => Object.keys(map || {}).map((k) => {
    const v = map[k];
    if (v === false || v == null) return '';
    return ' ' + k + (v === true ? '' : '="' + esc(v) + '"');
  }).join('');

  // field({label, name, value, type, hint, rules, attrs, options, rows, wide, required, list})
  function field(o) {
    fieldCount += 1;
    const id = o.id || 'af-' + fieldCount;
    const base = Object.assign({ id: id, name: o.name || null }, o.attrs || {});
    if (o.rules) base['data-rules'] = o.rules;
    if (o.msg) base['data-msg'] = o.msg;
    let control;
    if (o.type === 'select') {
      control = '<select class="select"' + attrs(base) + '>' + (o.options || []).map((opt) => {
        const value = typeof opt === 'object' ? opt.value : opt;
        const label = typeof opt === 'object' ? opt.label : opt;
        return '<option value="' + esc(value) + '"' + (String(value) === String(o.value == null ? '' : o.value) ? ' selected' : '') + '>' + esc(label) + '</option>';
      }).join('') + '</select>';
    } else if (o.type === 'textarea') {
      control = '<textarea class="textarea' + (o.small ? ' textarea--sm' : '') + '" rows="' + (o.rows || 3) + '"' + attrs(base) + '>' +
        esc(o.value == null ? '' : o.value) + '</textarea>';
    } else {
      control = '<input class="input" type="' + esc(o.type || 'text') + '" value="' + esc(o.value == null ? '' : o.value) + '"' + attrs(base) + '>';
    }
    return '<div class="form-field' + (o.required ? ' form-field--required' : '') + (o.wide ? ' is-wide' : '') + '">' +
      '<label for="' + esc(id) + '">' + esc(o.label) + '</label>' + control +
      (o.hint ? '<p class="form-hint">' + esc(o.hint) + '</p>' : '') + '</div>';
  }

  // switchField({label, name, checked, hint, attrs})
  function switchField(o) {
    return '<div class="form-field' + (o.wide ? ' is-wide' : '') + '">' +
      '<label class="switch"><input type="checkbox"' + attrs(Object.assign({ name: o.name || null }, o.attrs || {})) +
      (o.checked ? ' checked' : '') + '> <span>' + esc(o.label) + '</span></label>' +
      (o.hint ? '<p class="form-hint">' + esc(o.hint) + '</p>' : '') + '</div>';
  }

  /* ---- table helper ------------------------------------------------------------ */

  function table(container, opts) {
    const o = opts || {};
    const columns = o.columns || [];
    const pageSize = o.pageSize || 20;
    const rowId = o.rowId || ((row) => row.id);
    const filters = o.filters || [];
    const state = {
      q: '', filters: {}, page: 1, selected: {},
      sort: o.defaultSort ? { key: o.defaultSort.key, dir: o.defaultSort.dir === 'desc' ? 'desc' : 'asc' } : null
    };
    let visible = [];
    const tid = 'at-' + (++fieldCount);

    function optionList(f) { return typeof f.options === 'function' ? f.options() : (f.options || []); }

    function filterControl(f) {
      const id = tid + '-' + f.id;
      if (f.type === 'checkbox') {
        return '<label class="checkbox"><input type="checkbox" data-t-filter="' + esc(f.id) + '"> ' + esc(t(f.label)) + '</label>';
      }
      if (f.type === 'date') {
        return '<div class="form-field"><label for="' + id + '">' + esc(t(f.label)) + '</label>' +
          '<input class="input" type="date" id="' + id + '" data-t-filter="' + esc(f.id) + '"></div>';
      }
      return '<div class="form-field"><label for="' + id + '">' + esc(t(f.label)) + '</label>' +
        '<select class="select" id="' + id + '" data-t-filter="' + esc(f.id) + '">' +
        optionList(f).map((opt) => '<option value="' + esc(opt.value) + '">' + esc(opt.label) + '</option>').join('') +
        '</select></div>';
    }

    let html = '';
    if (o.search || filters.length) {
      html += '<div class="admin-tools">';
      if (o.search) {
        html += '<div class="form-field admin-tools__search"><label for="' + tid + '-q">' + esc(t(o.search.label || 'Search')) + '</label>' +
          '<input class="input" type="search" id="' + tid + '-q" data-t-search placeholder="' + esc(t(o.search.placeholder || '')) + '" autocomplete="off"></div>';
      }
      html += filters.map(filterControl).join('') + '</div>';
    }
    html += '<div data-t-bulk aria-live="polite"></div>' +
      '<div class="table-wrap" tabindex="0" role="region" aria-label="' + esc(t(o.label || 'Table')) + '"><table class="table admin-table"><thead><tr>' +
      (o.selectable ? '<th class="is-tight"><input type="checkbox" class="admin-table__check" data-t-all aria-label="' + esc(t('Select all rows on this page')) + '"></th>' : '') +
      columns.map((c) => {
        const cls = [c.align === 'end' ? 'is-end' : '', c.tight ? 'is-tight' : ''].filter(Boolean).join(' ');
        const label = c.srLabel ? '<span class="u-sr-only">' + esc(t(c.srLabel)) + '</span>' : esc(t(c.label || ''));
        return '<th scope="col"' + (cls ? ' class="' + cls + '"' : '') + (c.sort ? ' data-t-col="' + esc(c.key) + '" aria-sort="none"' : '') + '>' +
          (c.sort ? '<button type="button" class="admin-table__sort" data-t-sort="' + esc(c.key) + '">' + label + icon('sort', 14) + '</button>' : label) + '</th>';
      }).join('') + '</tr></thead><tbody data-t-body></tbody></table></div>' +
      '<div class="admin-table__foot"><span data-t-count aria-live="polite"></span><div class="admin-pager" data-t-pager></div></div>';
    container.innerHTML = html;

    const body = qs('[data-t-body]', container);
    const bulkBox = qs('[data-t-bulk]', container);
    const countBox = qs('[data-t-count]', container);
    const pager = qs('[data-t-pager]', container);
    const allBox = qs('[data-t-all]', container);

    function sortValue(col, row) {
      const v = typeof col.sort === 'function' ? col.sort(row) : row[col.key];
      return v == null ? '' : v;
    }

    function compute() {
      let rows = (typeof o.rows === 'function' ? o.rows() : o.rows) || [];
      const words = state.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
      if (words.length && o.search && typeof o.search.text === 'function') {
        rows = rows.filter((row) => {
          const hay = String(o.search.text(row) || '').toLowerCase();
          return words.every((w) => hay.indexOf(w) >= 0);
        });
      }
      filters.forEach((f) => {
        const value = state.filters[f.id];
        if (value == null || value === '' || value === false) return;
        rows = rows.filter((row) => f.test(row, value));
      });
      if (state.sort) {
        const col = columns.find((c) => c.key === state.sort.key);
        if (col) {
          const dir = state.sort.dir === 'desc' ? -1 : 1;
          rows = rows.map((row, i) => ({ row: row, i: i, v: sortValue(col, row) })).sort((a, b) => {
            let diff;
            if (typeof a.v === 'number' && typeof b.v === 'number') diff = a.v - b.v;
            else diff = String(a.v).localeCompare(String(b.v), undefined, { numeric: true, sensitivity: 'base' });
            return diff * dir || a.i - b.i;
          }).map((x) => x.row);
        }
      }
      return rows;
    }

    function selectedIds() { return Object.keys(state.selected); }

    function renderBulk() {
      if (!o.selectable || !bulkBox) return;
      const ids = selectedIds();
      bulkBox.innerHTML = ids.length && typeof o.bulk === 'function'
        ? '<div class="admin-bulk"><strong>' + esc(t('{n} selected', { n: ids.length })) + '</strong>' + o.bulk(ids) +
          '<button type="button" class="btn btn--ghost btn--sm" data-t-clear>' + esc(t('Clear selection')) + '</button></div>'
        : '';
    }

    function refresh() {
      visible = compute();
      // forget selected rows that no longer exist
      const known = {};
      ((typeof o.rows === 'function' ? o.rows() : o.rows) || []).forEach((row) => { known[String(rowId(row))] = true; });
      selectedIds().forEach((id) => { if (!known[id]) delete state.selected[id]; });

      const pages = Math.max(1, Math.ceil(visible.length / pageSize));
      state.page = Math.min(Math.max(1, state.page), pages);
      const start = (state.page - 1) * pageSize;
      const shown = visible.slice(start, start + pageSize);
      const span = columns.length + (o.selectable ? 1 : 0);

      body.innerHTML = shown.length ? shown.map((row) => {
        const id = String(rowId(row));
        const cls = [state.selected[id] ? 'is-selected' : '', typeof o.rowClass === 'function' ? o.rowClass(row) : ''].filter(Boolean).join(' ');
        return '<tr data-row="' + esc(id) + '"' + (cls ? ' class="' + esc(cls) + '"' : '') + '>' +
          (o.selectable ? '<td class="is-tight"><input type="checkbox" class="admin-table__check" data-t-pick="' + esc(id) + '"' +
            (state.selected[id] ? ' checked' : '') + ' aria-label="' + esc(t('Select this row')) + '"></td>' : '') +
          columns.map((c) => {
            const cls2 = [c.align === 'end' ? 'is-end' : '', c.tight ? 'is-tight' : ''].filter(Boolean).join(' ');
            const cell = typeof c.render === 'function' ? c.render(row) : esc(row[c.key] == null ? '' : row[c.key]);
            return '<td' + (cls2 ? ' class="' + cls2 + '"' : '') + '>' + cell + '</td>';
          }).join('') + '</tr>';
      }).join('') : '<tr><td colspan="' + span + '"><p class="u-muted u-text-center">' + esc(t(o.empty || 'Nothing to show.')) + '</p></td></tr>';

      qsa('th[data-t-col]', container).forEach((th) => {
        const on = state.sort && state.sort.key === th.getAttribute('data-t-col');
        th.setAttribute('aria-sort', on ? (state.sort.dir === 'desc' ? 'descending' : 'ascending') : 'none');
      });

      if (allBox) {
        const picked = shown.filter((row) => state.selected[String(rowId(row))]).length;
        allBox.checked = shown.length > 0 && picked === shown.length;
        allBox.indeterminate = picked > 0 && picked < shown.length;
      }

      countBox.textContent = visible.length
        ? t('Showing {from}-{to} of {total}', { from: start + 1, to: start + shown.length, total: visible.length })
        : t('0 results');
      pager.innerHTML = pages > 1
        ? '<button type="button" class="btn btn--outline btn--sm" data-t-page="' + (state.page - 1) + '"' + (state.page <= 1 ? ' disabled' : '') + '>' + esc(t('Previous')) + '</button>' +
          '<span>' + esc(t('Page {page} of {pages}', { page: state.page, pages: pages })) + '</span>' +
          '<button type="button" class="btn btn--outline btn--sm" data-t-page="' + (state.page + 1) + '"' + (state.page >= pages ? ' disabled' : '') + '>' + esc(t('Next')) + '</button>'
        : '';
      renderBulk();
    }

    container.addEventListener('input', util.debounce((e) => {
      if (!e.target.matches('[data-t-search]')) return;
      state.q = e.target.value;
      state.page = 1;
      refresh();
    }, 150));

    container.addEventListener('change', (e) => {
      const el = e.target;
      if (el.matches('[data-t-filter]')) {
        state.filters[el.getAttribute('data-t-filter')] = el.type === 'checkbox' ? el.checked : el.value;
        state.page = 1;
        refresh();
      } else if (el.matches('[data-t-pick]')) {
        const id = el.getAttribute('data-t-pick');
        if (el.checked) state.selected[id] = true; else delete state.selected[id];
        const tr = el.closest('tr');
        if (tr) tr.classList.toggle('is-selected', el.checked);
        refresh();
        const again = qs('[data-t-pick="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]', container);
        if (again) again.focus();
      } else if (el.matches('[data-t-all]')) {
        const start = (state.page - 1) * pageSize;
        visible.slice(start, start + pageSize).forEach((row) => {
          const id = String(rowId(row));
          if (el.checked) state.selected[id] = true; else delete state.selected[id];
        });
        refresh();
        el.focus();
      }
    });

    container.addEventListener('click', (e) => {
      const sortBtn = e.target.closest('[data-t-sort]');
      if (sortBtn && container.contains(sortBtn)) {
        const key = sortBtn.getAttribute('data-t-sort');
        if (state.sort && state.sort.key === key) state.sort.dir = state.sort.dir === 'asc' ? 'desc' : 'asc';
        else state.sort = { key: key, dir: 'asc' };
        refresh();
        return;
      }
      const pageBtn = e.target.closest('[data-t-page]');
      if (pageBtn && container.contains(pageBtn)) {
        state.page = Number(pageBtn.getAttribute('data-t-page')) || 1;
        refresh();
        const wrap = qs('.table-wrap', container);
        if (wrap) wrap.focus({ preventScroll: true });
        return;
      }
      if (e.target.closest('[data-t-clear]')) { state.selected = {}; refresh(); }
    });

    refresh();

    return {
      el: container,
      refresh: refresh,
      selected: selectedIds,
      clearSelection: function () { state.selected = {}; refresh(); },
      visible: function () { return visible.slice(); },
      setFilter: function (id, value) {
        state.filters[id] = value;
        const el = qs('[data-t-filter="' + id + '"]', container);
        if (el) { if (el.type === 'checkbox') el.checked = !!value; else el.value = value; }
        state.page = 1;
        refresh();
      },
      // fills a <select> filter again (e.g. after the list of categories changed)
      refreshFilter: function (id) {
        const f = filters.find((x) => x.id === id);
        const el = qs('[data-t-filter="' + id + '"]', container);
        if (!f || !el || el.tagName !== 'SELECT') return;
        const keep = el.value;
        el.innerHTML = optionList(f).map((opt) => '<option value="' + esc(opt.value) + '">' + esc(opt.label) + '</option>').join('');
        el.value = keep;
        if (el.value !== keep) { el.value = ''; state.filters[id] = ''; }
      }
    };
  }

  /* ---- the frame ----------------------------------------------------------------- */

  function appRoot() {
    let app = qs('#admin-app');
    if (!app) {
      app = document.createElement('div');
      app.id = 'admin-app';
      document.body.appendChild(app);
    }
    return app;
  }

  function storeName() { return (Shop.config.store && Shop.config.store.name) || t('Shop'); }

  function setTitle(title) {
    document.title = (title ? title + ' - ' : '') + t('Admin') + ' | ' + storeName();
  }

  function unreadMessages() {
    const list = Shop.store.get('messages', []);
    return Array.isArray(list) ? list.filter((m) => m && !m.read).length : 0;
  }

  function navHTML() {
    const current = Shop.page || (document.body && document.body.getAttribute('data-page')) || '';
    const unread = unreadMessages();
    return NAV.map((item) => {
      const count = item.page === 'admin-customers' && unread
        ? '<span class="badge badge--info admin-nav__count" title="' + esc(t('Unread messages')) + '">' + unread + '<span class="u-sr-only"> ' + esc(t('unread messages')) + '</span></span>' : '';
      return '<li><a class="admin-nav__link" href="' + esc(util.url(item.href)) + '"' + (item.page === current ? ' aria-current="page"' : '') + '>' +
        icon(item.icon, 20) + '<span>' + esc(t(item.label)) + '</span>' + count + '</a></li>';
    }).join('');
  }

  function renderLogin(app, title) {
    setTitle(t('Sign in'));
    const me = Shop.auth.user();
    const sample = sampleAdmin();
    app.innerHTML =
      '<main class="admin-login" id="admin-main"><div class="card admin-login__card"><div class="card__body stack">' +
        '<p class="eyebrow"><bdi>' + esc(storeName()) + '</bdi></p>' +
        '<h1 class="admin-login__title">' + esc(t('Admin sign in')) + '</h1>' +
        (me
          ? '<div class="alert alert--warning"><p>' + esc(t('You are signed in as {email}, which is not an admin account. Sign in with the admin account to open this page.', { email: me.email })) + '</p></div>'
          : '<p class="u-muted">' + esc(t('Sign in with the admin account to manage the shop.')) + '</p>') +
        '<form class="form" data-admin-login novalidate>' +
          field({ label: t('Email'), name: 'email', type: 'email', rules: 'required|email', attrs: { autocomplete: 'username', 'data-autofocus': true } }) +
          field({ label: t('Password'), name: 'password', type: 'password', rules: 'required', attrs: { autocomplete: 'current-password' } }) +
          '<div class="alert alert--error" data-admin-login-error role="alert" hidden></div>' +
          '<button type="submit" class="btn btn--primary btn--block">' + esc(t('Sign in')) + '</button>' +
        '</form>' +
        (sample
          ? '<div class="demo-note">' + icon('info', 18) + '<p>' + esc(t('Sample admin account:')) + ' <bdi dir="ltr"><code>' + esc(sample.email) + '</code> / <code>' +
            esc(sample.password) + '</code></bdi></p><p><bdi>' + esc(t('This note is shown while the sample notice is switched on. Change the account before going live (see docs/GOING-LIVE.md).')) + '</bdi></p></div>'
          : '') +
        '<p class="text-sm"><a class="link" href="' + esc(util.url('index.html')) + '">' + esc(t('Back to the shop')) + '</a></p>' +
      '</div></div></main>';

    const form = qs('[data-admin-login]', app);
    const errorBox = qs('[data-admin-login-error]', app);
    Shop.forms.bind(form, function (data) {
      errorBox.hidden = true;
      const password = (form.elements.password && form.elements.password.value) || '';
      return Shop.auth.login(data.email, password).then(function (result) {
        if (result && result.ok && Shop.auth.isAdmin()) { window.location.reload(); return; }
        errorBox.textContent = result && result.ok
          ? t('That account is not an admin account.')
          : ((result && (result.error || result.message)) || t('We could not sign you in. Please try again.'));
        errorBox.hidden = false;
      });
    });
    const first = qs('input[name="email"]', app);
    if (first) { try { first.focus(); } catch (err) { /* ignore */ } }
    void title;
  }

  function renderShell(app, def) {
    const me = Shop.auth.user() || {};
    const darkOk = !(Shop.config.features && Shop.config.features.darkMode === false);
    app.innerHTML =
      '<div class="admin" data-admin>' +
        '<aside class="admin-side" id="admin-side" aria-label="' + esc(t('Admin menu')) + '">' +
          '<div class="admin-side__brand"><div class="admin-side__name"><strong data-admin-store dir="auto">' + esc(storeName()) + '</strong><span>' + esc(t('Admin')) + '</span></div>' +
            '<button type="button" class="admin-icon-btn admin-side__close" data-admin-nav-close aria-label="' + esc(t('Close menu')) + '">' + icon('close', 20) + '</button></div>' +
          '<nav aria-label="' + esc(t('Admin pages')) + '"><ul class="admin-nav" data-admin-nav>' + navHTML() + '</ul></nav>' +
          '<div class="admin-side__foot"><a class="admin-nav__link" href="' + esc(util.url('index.html')) + '" target="_blank" rel="noopener">' +
            icon('external', 20) + '<span>' + esc(t('View shop')) + '</span></a></div>' +
        '</aside>' +
        '<button type="button" class="admin-side__backdrop" data-admin-nav-close tabindex="-1" aria-hidden="true"></button>' +
        '<div class="admin-body">' +
          '<header class="admin-top">' +
            '<button type="button" class="admin-icon-btn admin-top__menu" data-admin-nav-open aria-controls="admin-side" aria-expanded="false" aria-label="' + esc(t('Open menu')) + '">' + icon('menu', 22) + '</button>' +
            '<h1 class="admin-top__title">' + esc(def.title || '') + '</h1>' +
            '<div class="admin-top__tools">' +
              (darkOk ? '<button type="button" class="admin-icon-btn" data-admin-theme aria-pressed="false" aria-label="' + esc(t('Dark mode')) + '" title="' + esc(t('Dark mode')) + '"></button>' : '') +
              '<span class="admin-top__user" title="' + esc(me.email || '') + '">' + esc(me.name || me.email || '') + '</span>' +
              '<button type="button" class="btn btn--outline btn--sm" data-admin-logout>' + icon('logout', 16) + '<span>' + esc(t('Sign out')) + '</span></button>' +
            '</div>' +
          '</header>' +
          '<main class="admin-main" id="admin-main" tabindex="-1">' +
            '<div class="alert alert--info admin-banner">' + icon('info', 18) + '<p><bdi>' + esc(t(BANNER)) + '</bdi> <a class="link" href="' + esc(util.url('admin/data.html')) + '">' + esc(t('Open Data & backup')) + '</a></p></div>' +
            (Shop.store.isPersistent && !Shop.store.isPersistent()
              ? '<div class="alert alert--warning">' + icon('alert', 18) + '<p>' + esc(t('This browser is not letting the shop save anything (private mode, or storage is switched off). Changes you make here will be lost when you close the page.')) + '</p></div>' : '') +
            (def.intro ? '<p class="admin-head__text">' + esc(def.intro) + '</p>' : '') +
            '<div class="admin-page" id="admin-page"></div>' +
          '</main>' +
        '</div>' +
      '</div>';

    const root = qs('[data-admin]', app);
    const side = qs('#admin-side', app);
    const openBtn = qs('[data-admin-nav-open]', app);
    const themeBtn = qs('[data-admin-theme]', app);

    function syncTheme() {
      if (!themeBtn) return;
      const dark = Shop.theme.isDark();
      themeBtn.setAttribute('aria-pressed', dark ? 'true' : 'false');
      themeBtn.innerHTML = icon(dark ? 'sun' : 'moon', 20);
    }
    syncTheme();
    Shop.on('theme:change', syncTheme);

    function setNav(open) {
      root.classList.toggle('is-nav-open', open);
      openBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) {
        const first = qs('.admin-nav__link[aria-current="page"]', side) || qs('.admin-nav__link', side);
        if (first) first.focus();
      } else if (side.contains(document.activeElement)) openBtn.focus();
    }
    const navOpen = () => root.classList.contains('is-nav-open');

    app.addEventListener('click', function (e) {
      if (e.target.closest('[data-admin-nav-open]')) { setNav(!navOpen()); return; }
      if (e.target.closest('[data-admin-nav-close]')) { setNav(false); return; }
      if (e.target.closest('[data-admin-theme]')) { Shop.theme.toggle(); syncTheme(); return; }
      if (e.target.closest('[data-admin-logout]')) {
        Promise.resolve(Shop.auth.logout()).then(function () { window.location.reload(); });
      }
    });

    document.addEventListener('keydown', function (e) {
      if (!navOpen()) return;
      if (e.key === 'Escape') { setNav(false); return; }
      if (e.key !== 'Tab') return;
      // keep the Tab key inside the open menu
      const items = qsa('a[href], button:not([disabled])', side).filter((el) => el.getClientRects().length);
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      else if (!side.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    });

    try {
      window.matchMedia('(min-width: 900px)').addEventListener('change', function (m) { if (m.matches && navOpen()) setNav(false); });
    } catch (err) { /* old browser: the menu still works */ }

    // Keep the frame in step with what changes underneath it.
    Shop.on('config:change', function () {
      const name = qs('[data-admin-store]', app);
      if (name) name.textContent = storeName();
      setTitle(def.title);
    });
    Shop.on('storage:messages', function () {
      const nav = qs('[data-admin-nav]', app);
      if (nav) nav.innerHTML = navHTML();
    });
    Shop.on('auth:change', function () { if (!Shop.auth.isAdmin()) window.location.reload(); });
  }

  let started = false;

  function page(def) {
    def = def || {};
    Shop.ready(function () {
      if (started) return;
      started = true;
      const app = appRoot();
      if (!Shop.auth.isAdmin()) { renderLogin(app, def.title); return; }
      setTitle(def.title);
      renderShell(app, def);
      const box = qs('#admin-page', app);
      try {
        if (typeof def.render === 'function') def.render(box);
      } catch (err) {
        console.error('[shop] admin page failed', err);
        box.innerHTML = '<div class="alert alert--error">' + icon('alert', 18) + '<p>' +
          esc(t('This page could not be shown. Reload the page; if it keeps happening, restore a backup on the Data & backup page.')) + '</p></div>';
      }
    });
  }

  Shop.admin = {
    nav: NAV,
    page: page,
    table: table,
    saveConfigOverride: saveConfigOverride,
    clearOverride: clearOverride,
    clearAllOverrides: clearAllOverrides,
    getOverrides: getOverrides,
    changes: changes,
    money: money,
    day: day,
    dateTime: dateTime,
    today: todayStamp,
    csv: csv,
    ordersCSV: ordersCSV,
    customers: customers,
    customersCSV: customersCSV,
    subscribersCSV: subscribersCSV,
    exportConfigJS: exportConfigJS,
    checkConfigJS: checkConfigJS,
    field: field,
    switchField: switchField,
    same: same,
    t: t,
    icon: icon
  };
})();

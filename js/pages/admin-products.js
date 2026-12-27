/* ==========================================================================
   ADMIN > PRODUCTS  (admin/products.html)
   The list of everything the shop sells: search, filter, quick stock edit,
   add / edit / copy / delete, changes to many products at once, CSV import
   and export, and "Download products.js" to make the changes permanent.

   Changes are kept in this browser (Shop.catalog) on top of data/products.js.
   To publish them: Download products.js and put it in the data folder.

   Links that open this page ready to work:
     products.html?new=1        the empty "add a product" form
     products.html?edit=p001    the form for that product
     products.html?stock=low    only products that are running low

   Safe to change: PAGE_SIZE, PHOTO_FOLDER, the size limits for embedded
   pictures (EMBED_WARN_KB, EMBED_MAX_KB) and the wording.
   ========================================================================== */
(function () {
  'use strict';

  const A = Shop.admin;
  const { esc, qs, qsa, url } = Shop.util;
  const t = A.t;
  const icon = A.icon;

  const PAGE_SIZE = 20;
  const PHOTO_FOLDER = 'assets/products/';     // where real product photos are expected
  const EMBED_WARN_KB = 200;                   // embedded pictures above this make browser saving unreliable
  const EMBED_MAX_KB = 900;                    // and above this they are refused
  const EMBED_MAX_SIDE = 900;                  // big photos are made smaller before they are embedded (pixels)
  const CSV_TEMPLATE =
    'id,name,brand,category,price,compareAt,stock,sku,short,description,tags,colors,shape,images\r\n' +
    ',Oak side table,Fjord Studio,living-room,129,159,12,NK-9001,Small solid oak table.,"A sturdy little table.\nSecond paragraph.",eco|new,Oak:#c79c70|Black:#2a2a2a,table,' + PHOTO_FOLDER + 'oak-side-table.jpg\r\n' +
    ',Linen cushion,,decor,24,,40,NK-9002,Soft washed linen.,,,Sand:#e9dfd0,cushion,\r\n';

  let box = null;
  let tbl = null;
  let quiet = false;          // true while many products are changed in one go

  A.page({ title: t('Products'), render: render });

  /* ---- facts about the list ---------------------------------------------------- */

  function fileIds() {
    const ids = {};
    (Array.isArray(Shop.data.products) ? Shop.data.products : []).forEach((raw, i) => {
      if (!raw || typeof raw !== 'object') return;
      ids[raw.id != null && raw.id !== '' ? String(raw.id) : 'p' + String(i + 1).padStart(3, '0')] = true;
    });
    return ids;
  }

  function savedChanges() {
    const s = Shop.store.get('catalog', null) || {};
    return { upserts: s.upserts || {}, stock: s.stock || {}, removed: Array.isArray(s.removed) ? s.removed : [] };
  }

  // 'added' = made in this browser, 'changed' = differs from the file, '' = as in the file
  function changeKind(p, base, saved) {
    if (!base[p.id]) return 'added';
    if (Object.prototype.hasOwnProperty.call(saved.upserts, p.id) || saved.stock[p.id]) return 'changed';
    return '';
  }

  function categoryName(slug) {
    const c = Shop.catalog.category(slug);
    return c ? c.name : (slug || '');
  }

  function stockState(p) {
    if (p.stock <= 0) return 'out';
    return Shop.catalog.isLowStock(p) ? 'low' : 'in';
  }

  const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

  /* ---- page ---------------------------------------------------------------------- */

  function render(container) {
    box = container;
    box.innerHTML =
      '<div class="admin-head">' +
        '<p class="admin-head__text">' + esc(t('Add your own products here, or change the sample ones. When you are happy, press "Download products.js" and put that file in the data folder of the shop.')) + '</p>' +
        '<div class="admin-head__actions" data-head></div>' +
      '</div>' +
      '<div class="admin-page" data-list></div>';

    let base = fileIds();
    let saved = savedChanges();

    tbl = A.table(qs('[data-list]', box), {
      label: t('Products'),
      pageSize: PAGE_SIZE,
      selectable: true,
      rowId: (p) => p.id,
      rows: () => { base = fileIds(); saved = savedChanges(); return Shop.catalog.all(); },
      defaultSort: null,
      empty: 'No products match. Change the search or the filters, or add a product.',
      search: {
        label: 'Search products', placeholder: 'Name, SKU, brand or tag',
        text: (p) => [p.name, p.sku, p.brand, p.id, p.slug, (p.tags || []).join(' '), categoryName(p.category)].join(' ')
      },
      filters: [
        {
          id: 'category', label: 'Category', type: 'select',
          options: () => [{ value: '', label: t('All categories') }]
            .concat(Shop.catalog.categories().map((c) => ({ value: c.slug, label: c.name + ' (' + c.count + ')' })))
            .concat([{ value: '-', label: t('No category') }]),
          test: (p, v) => (v === '-' ? !Shop.catalog.category(p.category) : p.category === v)
        },
        {
          id: 'stock', label: 'Stock', type: 'select',
          options: [{ value: '', label: t('Any stock') }, { value: 'in', label: t('In stock') }, { value: 'low', label: t('Running low') }, { value: 'out', label: t('Sold out') }],
          test: (p, v) => (v === 'in' ? p.stock > 0 : v === 'low' ? stockState(p) !== 'in' : p.stock <= 0)
        },
        {
          id: 'sale', label: 'Price', type: 'select',
          options: [{ value: '', label: t('All prices') }, { value: 'yes', label: t('On sale') }, { value: 'no', label: t('Not on sale') }],
          test: (p, v) => Shop.catalog.price(p).onSale === (v === 'yes')
        },
        { id: 'changed', label: 'Only changed here', type: 'checkbox', test: (p) => !!changeKind(p, base, saved) }
      ],
      columns: [
        { key: 'image', srLabel: 'Picture', tight: true, render: (p) => Shop.components.productImage(p, { size: 44, className: 'admin-thumb', alt: '' }) },
        {
          key: 'name', label: 'Name', sort: (p) => p.name,
          render: (p) => '<span class="admin-cell-main">' + esc(p.name) + '</span><span class="admin-cell-sub">' + esc(p.brand || p.slug) + '</span>'
        },
        { key: 'sku', label: 'SKU', sort: true, render: (p) => '<span class="u-nowrap">' + esc(p.sku || '-') + '</span>' },
        { key: 'category', label: 'Category', sort: (p) => categoryName(p.category), render: (p) => esc(categoryName(p.category) || '-') },
        {
          key: 'price', label: 'Price', align: 'end', sort: (p) => p.price,
          render: (p) => {
            const info = Shop.catalog.price(p);
            return '<span class="u-nowrap">' + esc(A.money(p.price)) + '</span>' +
              (info.onSale ? ' <span class="badge badge--sale">-' + info.percentOff + '%</span>' : '');
          }
        },
        {
          key: 'compareAt', label: 'Before sale', align: 'end', sort: (p) => p.compareAt || 0,
          render: (p) => (p.compareAt ? '<del class="u-muted u-nowrap">' + esc(A.money(p.compareAt)) + '</del>' : '<span class="u-muted">-</span>')
        },
        {
          key: 'stock', label: 'Stock', sort: (p) => p.stock,
          render: (p) => '<input class="input input--sm admin-stock" type="number" min="0" step="1" inputmode="numeric" value="' + p.stock +
            '" data-stock="' + esc(p.id) + '" aria-label="' + esc(t('Stock of {name}', { name: p.name })) + '">'
        },
        { key: 'status', label: 'Status', render: (p) => '<span class="cluster u-gap-1" data-status="' + esc(p.id) + '">' + statusBadges(p, base, saved) + '</span>' },
        {
          key: 'featured', label: 'Featured', tight: true, sort: (p) => (p.featured ? 0 : 1),
          render: (p) => '<button type="button" class="admin-icon-btn" data-feature="' + esc(p.id) + '" aria-pressed="' + !!p.featured + '" aria-label="' +
            esc(t('Featured: {name}', { name: p.name })) + '" title="' + esc(p.featured ? t('Featured. Click to remove from the featured list.') : t('Click to feature on the home page.')) + '">' +
            icon(p.featured ? 'star' : 'star-empty', 20) + '</button>'
        },
        {
          key: 'actions', srLabel: 'Actions', tight: true,
          render: (p) => '<div class="admin-actions">' +
            '<button type="button" class="admin-icon-btn" data-edit="' + esc(p.id) + '" aria-label="' + esc(t('Edit {name}', { name: p.name })) + '" title="' + esc(t('Edit')) + '">' + icon('edit', 18) + '</button>' +
            '<button type="button" class="admin-icon-btn" data-dup="' + esc(p.id) + '" aria-label="' + esc(t('Make a copy of {name}', { name: p.name })) + '" title="' + esc(t('Make a copy')) + '">' + icon('copy', 18) + '</button>' +
            '<a class="admin-icon-btn" href="' + esc(url('product.html', { id: p.slug })) + '" target="_blank" rel="noopener" aria-label="' + esc(t('See {name} in the shop', { name: p.name })) + '" title="' + esc(t('See in the shop')) + '">' + icon('eye', 18) + '</a>' +
            '<button type="button" class="admin-icon-btn admin-icon-btn--danger" data-del="' + esc(p.id) + '" aria-label="' + esc(t('Delete {name}', { name: p.name })) + '" title="' + esc(t('Delete')) + '">' + icon('trash', 18) + '</button>' +
            '</div>'
        }
      ],
      bulk: () =>
        '<button type="button" class="btn btn--outline btn--sm" data-bulk="feature">' + esc(t('Feature')) + '</button>' +
        '<button type="button" class="btn btn--outline btn--sm" data-bulk="unfeature">' + esc(t('Stop featuring')) + '</button>' +
        '<label class="u-sr-only" for="bulk-cat">' + esc(t('Move to category')) + '</label>' +
        '<select class="select select--sm" id="bulk-cat" data-bulk-cat><option value="">' + esc(t('Move to category...')) + '</option>' +
          Shop.catalog.categories().map((c) => '<option value="' + esc(c.slug) + '">' + esc(c.name) + '</option>').join('') + '</select>' +
        '<button type="button" class="btn btn--outline btn--sm" data-bulk="discount">' + esc(t('Add % discount')) + '</button>' +
        '<button type="button" class="btn btn--outline btn--sm" data-bulk="endsale">' + esc(t('End sale')) + '</button>' +
        '<button type="button" class="btn btn--danger btn--sm" data-bulk="delete">' + esc(t('Delete')) + '</button>'
    });

    drawHead();
    box.addEventListener('click', onClick);
    box.addEventListener('change', onChange);
    Shop.on('catalog:change', function () {
      if (quiet) return;
      tbl.refresh();
      tbl.refreshFilter('category');
      drawHead();
    });
    Shop.on('config:change', function () { tbl.refresh(); });

    // Links from other admin pages
    const stock = Shop.util.param('stock');
    if (stock === 'low' || stock === 'out' || stock === 'in') tbl.setFilter('stock', stock);
    const editId = Shop.util.param('edit');
    if (editId && Shop.catalog.get(editId)) openForm(Shop.catalog.get(editId));
    else if (Shop.util.param('new')) openForm(null);
  }

  function statusBadges(p, base, saved) {
    const kind = changeKind(p, base || fileIds(), saved || savedChanges());
    const tone = { out: 'badge--out', sale: 'badge--sale', new: 'badge--new', bestseller: 'badge--hot', eco: 'badge--eco', low: 'badge--low' };
    let html = Shop.catalog.badges(p).filter((b) => b.type !== 'sale')
      .map((b) => '<span class="badge ' + (tone[b.type] || '') + '">' + esc(b.label) + '</span>').join('');
    if (kind === 'added') html += '<span class="badge badge--info" title="' + esc(t('Added in this browser. Not in data/products.js yet.')) + '">' + esc(t('Added here')) + '</span>';
    if (kind === 'changed') html += '<span class="badge badge--info" title="' + esc(t('Changed in this browser. data/products.js still has the old values.')) + '">' + esc(t('Changed here')) + '</span>';
    return html || '<span class="u-muted">-</span>';
  }

  function drawHead() {
    const custom = Shop.catalog.isCustom();
    qs('[data-head]', box).innerHTML =
      '<button type="button" class="btn btn--primary btn--sm" data-new>' + icon('plus', 16) + '<span>' + esc(t('Add product')) + '</span></button>' +
      '<button type="button" class="btn btn--outline btn--sm" data-import>' + icon('upload', 16) + '<span>' + esc(t('Import CSV')) + '</span></button>' +
      '<button type="button" class="btn btn--outline btn--sm" data-export-csv>' + icon('download', 16) + '<span>' + esc(t('Export CSV')) + '</span></button>' +
      '<button type="button" class="btn btn--secondary btn--sm" data-export-js>' + icon('download', 16) + '<span>' + esc(t('Download products.js')) + '</span></button>' +
      (custom ? '<button type="button" class="btn btn--ghost btn--sm" data-reset>' + icon('refresh', 16) + '<span>' + esc(t('Undo all product changes')) + '</span></button>' : '');
  }

  // Runs fn while the list stays still, then draws it once.
  function batch(fn) {
    quiet = true;
    try { fn(); } finally { quiet = false; }
    tbl.refresh();
    tbl.refreshFilter('category');
    drawHead();
  }

  function refocus(selector) {
    const el = qs(selector, box);
    if (el) { try { el.focus(); } catch (err) { /* ignore */ } }
  }

  const cssEsc = (s) => (window.CSS && CSS.escape ? CSS.escape(s) : String(s).replace(/["\\]/g, '\\$&'));

  function onChange(e) {
    const input = e.target;
    if (!input.matches('[data-stock]')) return;
    const id = input.getAttribute('data-stock');
    const p = Shop.catalog.get(id);
    if (!p) return;
    const wanted = Math.round(Number(input.value));
    if (input.value.trim() === '' || !isFinite(wanted) || wanted < 0) {
      input.value = p.stock;
      Shop.ui.toast(t('Stock must be a whole number, 0 or more.'), { type: 'error' });
      return;
    }
    if (wanted === p.stock) { input.value = p.stock; return; }
    quiet = true;
    let now;
    try { now = Shop.catalog.adjustStock(id, wanted - p.stock); } finally { quiet = false; }
    input.value = now;
    const cell = qs('[data-status="' + cssEsc(id) + '"]', box);
    if (cell) cell.innerHTML = statusBadges(Shop.catalog.get(id));
    drawHead();
    Shop.ui.toast(t('Stock of {name} is now {n}.', { name: p.name, n: now }), { type: 'success', duration: 2500 });
  }

  function onClick(e) {
    const hit = (sel) => { const el = e.target.closest(sel); return el && box.contains(el) ? el : null; };
    let el;

    if (hit('[data-new]')) { openForm(null); return; }
    if ((el = hit('[data-edit]'))) { openForm(Shop.catalog.get(el.getAttribute('data-edit'))); return; }
    if ((el = hit('[data-dup]'))) { duplicate(el.getAttribute('data-dup')); return; }
    if ((el = hit('[data-del]'))) { removeOne(el.getAttribute('data-del')); return; }
    if ((el = hit('[data-feature]'))) {
      const id = el.getAttribute('data-feature');
      const p = Shop.catalog.get(id);
      if (!p) return;
      Shop.catalog.upsert({ id: id, featured: !p.featured });
      refocus('[data-feature="' + cssEsc(id) + '"]');
      return;
    }
    if (hit('[data-import]')) { openImport(); return; }
    if (hit('[data-export-csv]')) {
      Shop.util.download('products-' + A.today() + '.csv', Shop.catalog.exportCSV(), 'text/csv');
      return;
    }
    if (hit('[data-export-js]')) {
      Shop.util.download('products.js', Shop.catalog.exportJS(), 'text/javascript');
      Shop.ui.toast(t('Saved as products.js. Put it in the data folder of the shop (replace the old file).'), { type: 'success', duration: 8000 });
      return;
    }
    if (hit('[data-reset]')) {
      Shop.ui.confirm(t('Throw away every product change made in this browser? Added products disappear and deleted or edited ones go back to how they are in data/products.js. This cannot be undone.'),
        { title: t('Undo all product changes'), confirmLabel: t('Yes, undo everything'), danger: true }).then(function (yes) {
        if (!yes) return;
        Shop.catalog.reset();
        tbl.clearSelection();
        Shop.ui.toast(t('The product list is back to data/products.js.'), { type: 'success' });
      });
      return;
    }
    if ((el = hit('[data-bulk]'))) bulk(el.getAttribute('data-bulk'));
  }

  /* ---- actions on one product --------------------------------------------------- */

  function duplicate(id) {
    const p = Shop.catalog.get(id);
    if (!p) return;
    const copy = Shop.util.clone(p);
    delete copy.id;
    delete copy.slug;
    copy.name = t('{name} (copy)', { name: p.name });
    copy.sku = p.sku ? p.sku + '-COPY' : '';
    copy.createdAt = A.today();
    copy.sold = 0;
    copy.reviewCount = 0;
    copy.rating = 0;
    copy.featured = false;
    const made = Shop.catalog.upsert(copy);
    Shop.ui.toast(t('Copy made: {name}', { name: made.name }), {
      type: 'success', actionLabel: t('Edit it'), onAction: function () { openForm(Shop.catalog.get(made.id)); }
    });
  }

  function removeOne(id) {
    const p = Shop.catalog.get(id);
    if (!p) return;
    Shop.ui.confirm(t('Delete "{name}"? It disappears from the shop in this browser. Old orders keep their copy of it.', { name: p.name }),
      { title: t('Delete product'), confirmLabel: t('Delete'), danger: true }).then(function (yes) {
      if (!yes) return;
      Shop.catalog.remove(id);
      Shop.ui.toast(t('"{name}" was deleted.', { name: p.name }), { type: 'success' });
    });
  }

  /* ---- actions on many products -------------------------------------------------- */

  function bulk(action) {
    const ids = tbl.selected();
    if (!ids.length) return;
    const each = (fn) => batch(() => ids.forEach((id) => { const p = Shop.catalog.get(id); if (p) fn(p); }));

    if (action === 'feature' || action === 'unfeature') {
      each((p) => Shop.catalog.upsert({ id: p.id, featured: action === 'feature' }));
      Shop.ui.toast(t('{n} products updated.', { n: ids.length }), { type: 'success' });
    } else if (action === 'endsale') {
      let n = 0;
      each((p) => { if (p.compareAt && p.compareAt > p.price) { Shop.catalog.upsert({ id: p.id, price: p.compareAt, compareAt: null }); n += 1; } });
      Shop.ui.toast(n ? t('The sale ended for {n} products: they are back at the old price.', { n: n }) : t('None of the chosen products is on sale.'), { type: n ? 'success' : 'info' });
    } else if (action === 'delete') {
      Shop.ui.confirm(t('Delete {n} products? They disappear from the shop in this browser.', { n: ids.length }),
        { title: t('Delete products'), confirmLabel: t('Delete {n} products', { n: ids.length }), danger: true }).then(function (yes) {
        if (!yes) return;
        batch(() => ids.forEach((id) => Shop.catalog.remove(id)));
        tbl.clearSelection();
        Shop.ui.toast(t('{n} products were deleted.', { n: ids.length }), { type: 'success' });
      });
    } else if (action === 'discount') {
      openDiscount(ids);
    }
  }

  document.addEventListener('change', function (e) {
    if (!e.target.matches || !e.target.matches('[data-bulk-cat]') || !tbl) return;
    const slug = e.target.value;
    const ids = tbl.selected();
    if (!slug || !ids.length) return;
    batch(() => ids.forEach((id) => { if (Shop.catalog.get(id)) Shop.catalog.upsert({ id: id, category: slug }); }));
    Shop.ui.toast(t('{n} products moved to {category}.', { n: ids.length, category: categoryName(slug) }), { type: 'success' });
  });

  function openDiscount(ids) {
    const dialog = Shop.ui.modal({
      title: t('Add a discount to {n} products', { n: ids.length }),
      size: 'sm',
      content:
        '<form class="form" data-discount novalidate>' +
          A.field({ label: t('Discount in percent'), name: 'percent', type: 'number', value: 10, rules: 'required|number', attrs: { min: 1, max: 95, step: 1, inputmode: 'numeric', 'data-autofocus': true },
            hint: t('The price before the discount is kept as the "before sale" price, so the shop shows a sale badge. A product already on sale is discounted from its before-sale price.') }) +
          '<div class="form-actions form-actions--end"><button type="button" class="btn btn--outline" data-modal-close>' + esc(t('Cancel')) + '</button>' +
          '<button type="submit" class="btn btn--primary">' + esc(t('Apply discount')) + '</button></div>' +
        '</form>'
    });
    const form = qs('[data-discount]', dialog.body);
    Shop.forms.bind(form, function (data) {
      const pct = Number(data.percent);
      if (!(pct >= 1 && pct <= 95)) {
        Shop.forms.setError(form.elements.percent, t('Enter a number from 1 to 95.'));
        return Promise.resolve();
      }
      batch(() => ids.forEach((id) => {
        const p = Shop.catalog.get(id);
        if (!p) return;
        const full = p.compareAt && p.compareAt > p.price ? p.compareAt : p.price;
        Shop.catalog.upsert({ id: id, price: round2(full * (1 - pct / 100)), compareAt: full });
      }));
      dialog.close();
      Shop.ui.toast(t('{n} products are now {pct}% off.', { n: ids.length, pct: pct }), { type: 'success' });
      return Promise.resolve();
    });
  }

  /* ---- CSV import ------------------------------------------------------------------ */

  function openImport() {
    const dialog = Shop.ui.modal({
      title: t('Import products from a CSV file'),
      size: 'md',
      content:
        '<form class="form" data-import-form novalidate>' +
          '<div class="prose text-sm"><p>' + esc(t('A CSV file is a spreadsheet saved as text (in Excel or Google Sheets: File > Download / Save as > CSV). The first row holds the column names. A row with an id that exists changes that product; a row without an id adds a new one. Empty cells leave things as they are.')) + '</p></div>' +
          '<p><button type="button" class="link" data-template>' + esc(t('Download an example file to start from')) + '</button></p>' +
          A.field({ label: t('Choose a CSV file'), name: 'file', type: 'file', attrs: { accept: '.csv,text/csv,text/plain' } }) +
          A.field({ label: t('...or paste the rows here'), name: 'text', type: 'textarea', rows: 6, attrs: { spellcheck: 'false', placeholder: 'id,name,price,stock' } }) +
          '<div data-import-result aria-live="polite"></div>' +
          '<div class="form-actions form-actions--end"><button type="button" class="btn btn--outline" data-modal-close>' + esc(t('Close')) + '</button>' +
          '<button type="submit" class="btn btn--primary">' + esc(t('Import')) + '</button></div>' +
        '</form>'
    });
    const form = qs('[data-import-form]', dialog.body);
    const result = qs('[data-import-result]', form);
    const area = form.elements.text;

    form.addEventListener('click', function (e) {
      if (e.target.closest('[data-template]')) Shop.util.download('products-example.csv', CSV_TEMPLATE, 'text/csv');
    });
    form.elements.file.addEventListener('change', function () {
      const file = this.files && this.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function () { area.value = String(reader.result || ''); };
      reader.onerror = function () { Shop.ui.toast(t('That file could not be read.'), { type: 'error' }); };
      reader.readAsText(file);
    });

    Shop.forms.bind(form, function () {
      const text = area.value;
      if (!text.trim()) {
        result.innerHTML = '<div class="alert alert--warning"><p>' + esc(t('Choose a file or paste some rows first.')) + '</p></div>';
        return Promise.resolve();
      }
      let report;
      quiet = true;
      try { report = Shop.catalog.importCSV(text); } finally { quiet = false; }
      tbl.refresh();
      tbl.refreshFilter('category');
      drawHead();
      const ok = report.added + report.updated;
      result.innerHTML =
        '<div class="alert ' + (report.errors.length ? (ok ? 'alert--warning' : 'alert--error') : 'alert--success') + '">' +
          '<p class="alert__title">' + esc(t('{added} added, {updated} changed, {errors} skipped', { added: report.added, updated: report.updated, errors: report.errors.length })) + '</p>' +
          (report.errors.length
            ? '<p>' + esc(t('These rows were not imported. Fix them in your file and import it again:')) + '</p><ul class="admin-report">' +
              report.errors.map((line) => '<li>' + esc(line) + '</li>').join('') + '</ul>'
            : '') +
        '</div>';
      return Promise.resolve();
    });
  }

  /* ---- the add / edit form ---------------------------------------------------------- */

  function rowTools(label) {
    return '<div class="admin-row__tools"><button type="button" class="admin-icon-btn admin-icon-btn--danger" data-row-del aria-label="' + esc(label) + '" title="' + esc(label) + '">' + icon('trash', 18) + '</button></div>';
  }

  function specRow(label, value) {
    return '<div class="admin-row" data-spec>' +
      '<label class="admin-row__field"><span>' + esc(t('Label')) + '</span><input class="input input--sm" data-k value="' + esc(label || '') + '" placeholder="' + esc(t('e.g. Material')) + '"></label>' +
      '<label class="admin-row__field admin-row__field--lg"><span>' + esc(t('Value')) + '</span><input class="input input--sm" data-v value="' + esc(value || '') + '" placeholder="' + esc(t('e.g. Solid oak')) + '"></label>' +
      rowTools(t('Remove this detail')) + '</div>';
  }

  const validHex = (v) => /^#[0-9a-f]{6}$/i.test(String(v || '').trim());
  function hex6(v) {
    const s = String(v || '').trim();
    if (validHex(s)) return s.toLowerCase();
    const m = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(s);
    return m ? ('#' + m[1] + m[1] + m[2] + m[2] + m[3] + m[3]).toLowerCase() : '';
  }

  function colorRow(name, hex, extra) {
    const value = hex6(hex) || '#cccccc';
    return '<div class="admin-row" data-color>' +
      '<label class="admin-row__field"><span>' + esc(t('Colour name')) + '</span><input class="input input--sm" data-name value="' + esc(name || '') + '" placeholder="' + esc(t('e.g. Oat')) + '"></label>' +
      '<div class="admin-row__field"><span>' + esc(t('Colour')) + '</span><div class="admin-color">' +
        '<input type="color" data-pick value="' + esc(value) + '" aria-label="' + esc(t('Pick the colour')) + '">' +
        '<input class="input input--sm" data-hex value="' + esc(value) + '" maxlength="7" aria-label="' + esc(t('Colour code')) + '" spellcheck="false"></div></div>' +
      '<label class="admin-row__field admin-row__field--sm"><span>' + esc(t('Extra price')) + '</span><input class="input input--sm" type="number" min="0" step="0.01" data-extra value="' + esc(extra || '') + '" placeholder="0"></label>' +
      rowTools(t('Remove this colour')) + '</div>';
  }

  function optionRow(name, lines) {
    return '<div class="admin-row admin-row--stack" data-option>' +
      '<div class="admin-row__head"><label class="admin-row__field"><span>' + esc(t('Name of the choice')) + '</span>' +
        '<input class="input input--sm" data-name value="' + esc(name || '') + '" placeholder="' + esc(t('e.g. Size')) + '"></label>' + rowTools(t('Remove this choice')) + '</div>' +
      '<label class="admin-row__field"><span>' + esc(t('Values, one per line. For a value that costs more, add | and the extra amount: Large | 40')) + '</span>' +
        '<textarea class="textarea textarea--sm" rows="3" data-values spellcheck="false" placeholder="Standard&#10;Large | 40">' + esc(lines || '') + '</textarea></label>' +
      '</div>';
  }

  function photoRow(src) {
    const embedded = /^data:/i.test(src);
    const shown = /^(data:|blob:|https?:|\/)/i.test(src) ? src : Shop.root + src;
    const kb = embedded ? Math.round(src.length * 0.75 / 1024) : 0;
    return '<div class="admin-row" data-photo>' +
      '<img class="admin-photo" src="' + esc(shown) + '" alt="" loading="lazy">' +
      (embedded
        ? '<div class="admin-row__field admin-row__field--lg"><span>' + esc(t('Embedded picture')) + '</span><strong class="text-sm">' + esc(t('{kb} KB, kept inside the product', { kb: kb })) + '</strong>' +
          '<input type="hidden" data-src value="' + esc(src) + '"></div>'
        : '<label class="admin-row__field admin-row__field--lg"><span>' + esc(t('Path of the picture file')) + '</span>' +
          '<input class="input input--sm" data-src value="' + esc(src) + '" placeholder="' + esc(PHOTO_FOLDER + 'name.jpg') + '" spellcheck="false"></label>') +
      rowTools(t('Remove this picture')) + '</div>';
  }

  function openForm(product) {
    const isNew = !product;
    const p = product || {
      name: '', slug: '', sku: '', brand: '', category: (Shop.catalog.categories()[0] || {}).slug || '', price: '', compareAt: null, stock: 0,
      featured: false, tags: [], colors: [], options: [], optionPrices: {}, shape: Shop.art.shapes()[0] || '', images: [], short: '',
      description: '', features: [], specs: {}, createdAt: A.today(), rating: 0, reviewCount: 0, sold: 0
    };
    const prices = p.optionPrices || {};
    const cats = Shop.catalog.categories();
    const catOptions = [{ value: '', label: t('No category') }].concat(cats.map((c) => ({ value: c.slug, label: c.name })));
    if (p.category && !cats.some((c) => c.slug === p.category)) catOptions.push({ value: p.category, label: p.category + ' ' + t('(not in the category list)') });
    const shapes = Shop.art.shapes();
    const shapeOptions = shapes.map((s) => ({ value: s, label: s.charAt(0).toUpperCase() + s.slice(1) }));
    if (p.shape && shapes.indexOf(p.shape) < 0) shapeOptions.push({ value: p.shape, label: p.shape });
    if (!p.shape) shapeOptions.unshift({ value: '', label: t('Plain box') });
    const formId = 'product-form';

    const html =
      '<form class="admin-form" id="' + formId + '" novalidate>' +
        '<div data-form-error role="alert"></div>' +

        '<section class="admin-section"><h3>' + esc(t('The basics')) + '</h3><div class="admin-fields admin-fields--2">' +
          A.field({ label: t('Name'), name: 'name', value: p.name, rules: 'required|max:120', required: true, attrs: { 'data-autofocus': isNew || null } }) +
          A.field({ label: t('Web address name (slug)'), name: 'slug', value: p.slug, attrs: { spellcheck: 'false', placeholder: t('made from the name') },
            hint: isNew ? t('The end of the product page address. Leave it and it follows the name.') : t('The end of the product page address. Changing it breaks old links to this product.') }) +
          A.field({ label: t('SKU (your own stock code)'), name: 'sku', value: p.sku, attrs: { spellcheck: 'false' } }) +
          A.field({ label: t('Brand'), name: 'brand', value: p.brand, attrs: { list: 'brand-list', autocomplete: 'off' } }) +
          A.field({ label: t('Category'), name: 'category', type: 'select', value: p.category, options: catOptions,
            hint: t('Categories themselves are set in data/categories.js.') }) +
          A.field({ label: t('Tags'), name: 'tags', value: (p.tags || []).join(', '), hint: t('Separate with commas. "bestseller" and "eco" get a badge in the shop.') }) +
          A.switchField({ label: t('Feature this product'), name: 'featured', checked: p.featured, wide: true, hint: t('Featured products are shown first and on the home page.') }) +
        '</div><datalist id="brand-list">' + Shop.catalog.brands().map((b) => '<option value="' + esc(b.name) + '">').join('') + '</datalist></section>' +

        '<section class="admin-section"><h3>' + esc(t('Price and stock')) + '</h3><div class="admin-fields admin-fields--3">' +
          A.field({ label: t('Price ({currency})', { currency: (Shop.config.currency && Shop.config.currency.base) || '' }), name: 'price', type: 'number', value: p.price, required: true,
            attrs: { min: 0, step: '0.01', inputmode: 'decimal' }, hint: t('What the customer pays.') }) +
          A.field({ label: t('Price before the sale'), name: 'compareAt', type: 'number', value: p.compareAt == null ? '' : p.compareAt,
            attrs: { min: 0, step: '0.01', inputmode: 'decimal' }, hint: t('Only for a sale: the old, higher price. Leave empty when there is no sale.') }) +
          A.field({ label: t('In stock'), name: 'stock', type: 'number', value: p.stock, attrs: { min: 0, step: 1, inputmode: 'numeric' }, hint: t('0 shows the product as sold out.') }) +
        '</div></section>' +

        '<section class="admin-section"><h3>' + esc(t('Words')) + '</h3><div class="admin-fields">' +
          A.field({ label: t('One-line summary'), name: 'short', value: p.short, rules: 'max:200', hint: t('Shown on product cards and at the top of the product page.') }) +
          A.field({ label: t('Description'), name: 'description', type: 'textarea', rows: 6, value: p.description, hint: t('Plain text. Leave an empty line between paragraphs.') }) +
          A.field({ label: t('Key features'), name: 'features', type: 'textarea', rows: 4, small: true, value: (p.features || []).join('\n'), hint: t('One per line. Shown as a list with ticks.') }) +
        '</div></section>' +

        '<section class="admin-section"><h3>' + esc(t('Pictures')) + '</h3>' +
          '<div class="admin-shape"><img data-shape-preview alt="' + esc(t('Preview of the drawing')) + '" width="120" height="120">' +
            A.field({ label: t('Drawing (used when there are no photos)'), name: 'shape', type: 'select', value: p.shape, options: shapeOptions,
              hint: t('The shop draws a simple picture in the first colour of the product, so it looks fine before you have photos.') }) + '</div>' +
          '<div><p class="form-label">' + esc(t('Real photos')) + '</p>' +
            '<p class="form-hint u-mb-2">' + esc(t('Put your photo files in the shop folder under {folder} and type each path here, for example {folder}oak-chair.jpg. Square photos look best. The first photo is the main one.', { folder: PHOTO_FOLDER })) + '</p>' +
            '<div class="admin-rows" data-photos>' + (p.images || []).map(photoRow).join('') + '</div>' +
            '<div class="cluster u-mt-2"><button type="button" class="btn btn--outline btn--sm" data-add="photo">' + icon('plus', 16) + '<span>' + esc(t('Add a photo path')) + '</span></button>' +
              '<label class="btn btn--ghost btn--sm">' + icon('image', 16) + '<span>' + esc(t('Embed a picture file (quick preview)')) + '</span>' +
              '<input type="file" class="u-sr-only" accept="image/*" data-embed></label></div>' +
            '<p class="form-hint u-mt-2">' + esc(t('Embedding stores the picture inside the browser. It is only meant for a quick look: pictures over about {kb} KB make saving in the browser unreliable. File paths are the proper way.', { kb: EMBED_WARN_KB })) + '</p>' +
            '<div data-photo-note aria-live="polite"></div></div>' +
        '</section>' +

        '<section class="admin-section"><h3>' + esc(t('Choices for the customer')) + '</h3>' +
          '<div><p class="form-label">' + esc(t('Colours')) + '</p><div class="admin-rows u-mt-2" data-colors>' +
            (p.colors || []).filter(Boolean).map((c) => colorRow(c.name, c.hex, prices['Color:' + c.name])).join('') + '</div>' +
            '<button type="button" class="btn btn--outline btn--sm u-mt-2" data-add="color">' + icon('plus', 16) + '<span>' + esc(t('Add a colour')) + '</span></button></div>' +
          '<div><p class="form-label">' + esc(t('Other choices (size, material ...)')) + '</p><div class="admin-rows u-mt-2" data-options>' +
            (p.options || []).filter(Boolean).map((o) => optionRow(o.name, (o.values || []).map((v) => {
              const extra = prices[o.name + ':' + v];
              return v + (extra ? ' | ' + extra : '');
            }).join('\n'))).join('') + '</div>' +
            '<button type="button" class="btn btn--outline btn--sm u-mt-2" data-add="option">' + icon('plus', 16) + '<span>' + esc(t('Add a choice')) + '</span></button></div>' +
        '</section>' +

        '<section class="admin-section"><h3>' + esc(t('Details table')) + '</h3>' +
          '<p class="form-hint">' + esc(t('Facts shown in a small table on the product page: material, size, weight, care ...')) + '</p>' +
          '<div class="admin-rows" data-specs>' + Object.keys(p.specs || {}).map((k) => specRow(k, p.specs[k])).join('') + '</div>' +
          '<button type="button" class="btn btn--outline btn--sm" data-add="spec">' + icon('plus', 16) + '<span>' + esc(t('Add a detail')) + '</span></button>' +
        '</section>' +

        '<details class="admin-more"><summary>' + esc(t('More: date added, rating and number sold')) + '</summary><div class="admin-more__body"><div class="admin-fields admin-fields--2">' +
          A.field({ label: t('Date added'), name: 'createdAt', type: 'date', value: /^\d{4}-\d{2}-\d{2}/.test(p.createdAt || '') ? String(p.createdAt).slice(0, 10) : '',
            hint: t('New products get a "New" badge for {n} days.', { n: (Shop.config.catalog && Shop.config.catalog.newWithinDays) || 45 }) }) +
          A.field({ label: t('Number sold'), name: 'sold', type: 'number', value: p.sold || 0, attrs: { min: 0, step: 1 }, hint: t('Used to sort by "best selling".') }) +
          A.field({ label: t('Star rating (0 to 5)'), name: 'rating', type: 'number', value: p.rating || 0, attrs: { min: 0, max: 5, step: '0.1' } }) +
          A.field({ label: t('Number of reviews'), name: 'reviewCount', type: 'number', value: p.reviewCount || 0, attrs: { min: 0, step: 1 }, hint: t('Starting numbers shown until real reviews are written.') }) +
        '</div></div></details>' +
      '</form>';

    const dialog = Shop.ui.modal({
      title: isNew ? t('Add a product') : t('Edit: {name}', { name: p.name }),
      size: 'lg',
      className: 'admin-modal--xl',
      content: html,
      footer: '<button type="button" class="btn btn--outline" data-modal-close>' + esc(t('Cancel')) + '</button>' +
        '<button type="submit" class="btn btn--primary" form="' + formId + '">' + esc(isNew ? t('Add product') : t('Save changes')) + '</button>'
    });

    const form = qs('#' + formId, dialog.body);
    const f = form.elements;
    const errorBox = qs('[data-form-error]', form);
    const preview = qs('[data-shape-preview]', form);
    const photoNote = qs('[data-photo-note]', form);
    let slugTouched = !isNew && !!p.slug;

    function drawPreview() {
      const first = qs('[data-colors] [data-color] [data-hex]', form);
      const name = qs('[data-colors] [data-color] [data-name]', form);
      const colors = first && hex6(first.value) ? [{ name: (name && name.value) || 'x', hex: hex6(first.value) }] : [];
      preview.src = Shop.art.uri({ id: p.id || 'preview', name: f.name.value || 'x', shape: f.shape.value, colors: colors, images: [] }, { view: 0 });
    }
    drawPreview();

    form.addEventListener('input', function (e) {
      const el = e.target;
      if (el === f.name && !slugTouched) f.slug.value = Shop.util.slugify(f.name.value);
      else if (el === f.slug) slugTouched = f.slug.value.trim() !== '';
      else if (el.matches('[data-pick]')) {
        el.closest('.admin-color').querySelector('[data-hex]').value = el.value;
        drawPreview();
      } else if (el.matches('[data-hex]')) {
        const ok = hex6(el.value);
        if (ok) { el.closest('.admin-color').querySelector('[data-pick]').value = ok; drawPreview(); }
      } else if (el.matches('[data-photo] input[data-src]')) {
        const img = el.closest('[data-photo]').querySelector('img');
        const v = el.value.trim();
        if (img && v) img.src = /^(data:|blob:|https?:|\/)/i.test(v) ? v : Shop.root + v;
      }
    });

    form.addEventListener('change', function (e) {
      if (e.target === f.shape) drawPreview();
      if (e.target.matches('[data-embed]')) { embedFile(e.target); }
    });

    form.addEventListener('click', function (e) {
      const add = e.target.closest('[data-add]');
      if (add) {
        const kind = add.getAttribute('data-add');
        const holder = qs({ spec: '[data-specs]', color: '[data-colors]', option: '[data-options]', photo: '[data-photos]' }[kind], form);
        holder.insertAdjacentHTML('beforeend', kind === 'spec' ? specRow('', '') : kind === 'color' ? colorRow('', '#cccccc', '') : kind === 'option' ? optionRow('', '') : photoRow(''));
        const input = holder.lastElementChild.querySelector('input:not([type="hidden"]):not([type="color"]), textarea');
        if (input) input.focus();
        if (kind === 'color') drawPreview();
        return;
      }
      const del = e.target.closest('[data-row-del]');
      if (del) {
        const row = del.closest('.admin-row');
        const holder = row.parentElement;
        row.remove();
        const next = holder.querySelector('input:not([type="hidden"]), textarea') || holder.nextElementSibling;
        if (next && next.focus) next.focus();
        drawPreview();
      }
    });

    function embedFile(input) {
      const file = input.files && input.files[0];
      input.value = '';
      if (!file) return;
      if (!/^image\//.test(file.type)) { photoNote.innerHTML = note('error', t('That file is not a picture.')); return; }
      toDataUrl(file).then(function (dataUrl) {
        const kb = Math.round(dataUrl.length * 0.75 / 1024);
        if (kb > EMBED_MAX_KB) {
          photoNote.innerHTML = note('error', t('That picture is too big to keep in the browser ({kb} KB). Put the file in {folder} and add its path instead.', { kb: kb, folder: PHOTO_FOLDER }));
          return;
        }
        qs('[data-photos]', form).insertAdjacentHTML('beforeend', photoRow(dataUrl));
        photoNote.innerHTML = kb > EMBED_WARN_KB
          ? note('warning', t('Picture embedded ({kb} KB). That is large: the browser may fail to save it. For the real shop, put the file in {folder} and use its path.', { kb: kb, folder: PHOTO_FOLDER }))
          : note('info', t('Picture embedded ({kb} KB). Fine for a preview. For the real shop, put the file in {folder} and use its path.', { kb: kb, folder: PHOTO_FOLDER }));
      }, function () {
        photoNote.innerHTML = note('error', t('That picture could not be read.'));
      });
    }

    Shop.forms.bind(form, function () {
      errorBox.innerHTML = '';
      Shop.forms.clearErrors(form);
      const problems = [];
      const bad = (input, message) => { if (input) Shop.forms.setError(input, message); problems.push({ input: input, message: message }); };
      const numberOf = (input) => (input.value.trim() === '' ? NaN : Number(input.value));

      const name = f.name.value.trim();
      if (!name) bad(f.name, t('Please give the product a name.'));

      const price = numberOf(f.price);
      if (!isFinite(price) || price < 0) bad(f.price, t('Enter the price as a number, for example 49 or 49.50.'));

      let compareAt = null;
      if (f.compareAt.value.trim() !== '') {
        compareAt = Number(f.compareAt.value);
        if (!isFinite(compareAt) || compareAt < 0) bad(f.compareAt, t('Enter a number, or leave this empty.'));
        else if (compareAt === 0) compareAt = null;
        else if (isFinite(price) && compareAt <= price) bad(f.compareAt, t('The price before the sale must be higher than the price. Leave it empty if there is no sale.'));
      }

      const stock = f.stock.value.trim() === '' ? 0 : Number(f.stock.value);
      if (!isFinite(stock) || stock < 0 || Math.round(stock) !== stock) bad(f.stock, t('Stock must be a whole number, 0 or more.'));

      const slug = Shop.util.slugify(f.slug.value);
      const sku = f.sku.value.trim();
      Shop.catalog.all().forEach((other) => {
        if (other.id === p.id) return;
        if (slug && other.slug === slug) bad(f.slug, t('"{name}" already uses this web address name. Choose another one.', { name: other.name }));
        if (sku && other.sku && other.sku.toLowerCase() === sku.toLowerCase()) bad(f.sku, t('"{name}" already uses this SKU.', { name: other.name }));
      });

      // colours
      const colors = [];
      const optionPrices = {};
      const seenColors = {};
      qsa('[data-colors] [data-color]', form).forEach((row) => {
        const nameInput = qs('[data-name]', row), hexInput = qs('[data-hex]', row), extraInput = qs('[data-extra]', row);
        const colorName = nameInput.value.trim();
        const hex = hex6(hexInput.value);
        if (!colorName) { bad(nameInput, t('Give this colour a name, or remove the row.')); return; }
        if (seenColors[colorName.toLowerCase()]) { bad(nameInput, t('This colour name is used twice.')); return; }
        if (!hex) { bad(hexInput, t('Use a colour code like #d9c9b0, or pick the colour with the box next to it.')); return; }
        seenColors[colorName.toLowerCase()] = true;
        colors.push({ name: colorName, hex: hex });
        const extra = Number(extraInput.value);
        if (extraInput.value.trim() !== '' && (!isFinite(extra) || extra < 0)) bad(extraInput, t('Enter a number, or leave this empty.'));
        else if (extra > 0) optionPrices['Color:' + colorName] = extra;
      });

      // other choices
      const options = [];
      const seenOptions = {};
      qsa('[data-options] [data-option]', form).forEach((row) => {
        const nameInput = qs('[data-name]', row), area = qs('[data-values]', row);
        const optionName = nameInput.value.trim();
        const lines = area.value.split(/\r\n|\r|\n/).map((x) => x.trim()).filter(Boolean);
        if (!optionName && !lines.length) return;                 // an untouched row: ignore it
        if (!optionName) { bad(nameInput, t('Give this choice a name, for example Size.')); return; }
        if (/^colou?r$/i.test(optionName)) { bad(nameInput, t('Colours have their own list above. Use another name here.')); return; }
        if (seenOptions[optionName.toLowerCase()]) { bad(nameInput, t('This name is used twice.')); return; }
        if (!lines.length) { bad(area, t('Add at least one value, one per line.')); return; }
        seenOptions[optionName.toLowerCase()] = true;
        const values = [];
        let lineProblem = '';
        lines.forEach((line) => {
          const cut = line.lastIndexOf('|');
          let value = line, extra = 0;
          if (cut >= 0) {
            const amount = line.slice(cut + 1).trim().replace(/^\+/, '');
            if (amount !== '' && isFinite(Number(amount)) && Number(amount) >= 0) { value = line.slice(0, cut).trim(); extra = Number(amount); }
            else lineProblem = t('"{line}": after the | there must be a number, for example Large | 40.', { line: line });
          }
          if (!value) { lineProblem = t('A value is missing before the |.'); return; }
          if (values.indexOf(value) >= 0) { lineProblem = t('"{value}" is listed twice.', { value: value }); return; }
          values.push(value);
          if (extra > 0) optionPrices[optionName + ':' + value] = extra;
        });
        if (lineProblem) { bad(area, lineProblem); return; }
        options.push({ name: optionName, values: values });
      });

      // details table
      const specs = {};
      qsa('[data-specs] [data-spec]', form).forEach((row) => {
        const k = qs('[data-k]', row), v = qs('[data-v]', row);
        const label = k.value.trim(), value = v.value.trim();
        if (!label && !value) return;
        if (!label) { bad(k, t('Add a label, for example Material.')); return; }
        if (Object.prototype.hasOwnProperty.call(specs, label)) { bad(k, t('This label is used twice.')); return; }
        specs[label] = value;
      });

      // photos
      const images = [];
      qsa('[data-photos] [data-photo] [data-src]', form).forEach((input) => {
        const src = input.value.trim().replace(/\\/g, '/');
        if (!src) return;
        if (input.type !== 'hidden' && !/^(https?:|\/|data:)/i.test(src) && !/\.(jpe?g|png|webp|gif|svg|avif)$/i.test(src)) {
          bad(input, t('This should be the path of a picture file, for example {example}', { example: PHOTO_FOLDER + 'oak-chair.jpg' }));
          return;
        }
        if (images.indexOf(src) < 0) images.push(src);
      });

      const rating = f.rating.value.trim() === '' ? 0 : Number(f.rating.value);
      if (!isFinite(rating) || rating < 0 || rating > 5) bad(f.rating, t('The rating is a number from 0 to 5.'));
      const whole = (input, label) => {
        const n = input.value.trim() === '' ? 0 : Number(input.value);
        if (!isFinite(n) || n < 0 || Math.round(n) !== n) { bad(input, t('{label} must be a whole number, 0 or more.', { label: label })); return 0; }
        return n;
      };
      const sold = whole(f.sold, t('Number sold'));
      const reviewCount = whole(f.reviewCount, t('Number of reviews'));

      if (problems.length) {
        errorBox.innerHTML = note('error', problems.length === 1
          ? t('One thing needs fixing before this can be saved: {message}', { message: problems[0].message })
          : t('{n} things need fixing before this can be saved. They are marked in red below.', { n: problems.length }));
        const first = problems.find((x) => x.input);
        if (first) {
          const fold = first.input.closest('details');
          if (fold) fold.open = true;
          try { first.input.focus(); } catch (err) { /* ignore */ }
        }
        return Promise.resolve();
      }

      // Prices for values of choices that are not edited in this form are kept as they are.
      const managed = { Color: true };
      (p.options || []).forEach((o) => { if (o && o.name) managed[o.name] = true; });
      options.forEach((o) => { managed[o.name] = true; });
      Object.keys(prices).forEach((key) => {
        const group = key.slice(0, key.indexOf(':'));
        if (!managed[group]) optionPrices[key] = prices[key];
      });

      const data = {
        name: name, slug: slug, sku: sku, brand: f.brand.value.trim(), category: f.category.value,
        price: round2(price), compareAt: compareAt == null ? null : round2(compareAt), stock: stock,
        featured: f.featured.checked,
        tags: f.tags.value.split(',').map((x) => x.trim()).filter((x, i, list) => x && list.indexOf(x) === i),
        short: f.short.value.trim(),
        description: f.description.value.replace(/\r\n|\r/g, '\n').trim(),
        features: f.features.value.split(/\r\n|\r|\n/).map((x) => x.trim()).filter(Boolean),
        specs: specs, colors: colors, options: options, optionPrices: optionPrices,
        shape: f.shape.value, images: images,
        createdAt: f.createdAt.value || p.createdAt || A.today(),
        rating: Math.round(rating * 10) / 10, reviewCount: reviewCount, sold: sold
      };
      if (!isNew) data.id = p.id;

      const saved = Shop.catalog.upsert(data);
      if (!saved) {
        errorBox.innerHTML = note('error', t('The product could not be saved. Please try again.'));
        return Promise.resolve();
      }
      dialog.close();
      if (reallyStored(saved.id)) {
        Shop.ui.toast(isNew ? t('"{name}" was added.', { name: saved.name }) : t('"{name}" was saved.', { name: saved.name }), { type: 'success' });
      } else {
        Shop.ui.toast(t('"{name}" is saved for now, but the browser storage is full, so it will be lost when you close this page. Remove embedded pictures (use file paths instead), or download products.js now.', { name: saved.name }),
          { type: 'warning', duration: 15000 });
      }
      return Promise.resolve();
    });
  }

  // True when the product really reached the browser's storage (it can be full, mostly from embedded pictures).
  function reallyStored(id) {
    if (Shop.store.isPersistent && !Shop.store.isPersistent()) return true;      // the page already warns about this
    try {
      const raw = JSON.parse(window.localStorage.getItem(Shop.config.storagePrefix + 'catalog') || 'null');
      return !!(raw && raw.upserts && raw.upserts[id]);
    } catch (err) {
      return false;
    }
  }

  function note(kind, text) {
    const cls = { error: 'alert--error', warning: 'alert--warning', info: 'alert--info', success: 'alert--success' }[kind] || 'alert--info';
    return '<div class="alert ' + cls + ' u-mt-2">' + icon(kind === 'info' ? 'info' : 'alert', 18) + '<p>' + esc(text) + '</p></div>';
  }

  /* A picture file as text the browser can keep. Big photos are made smaller first. */
  function toDataUrl(file) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = function () {
        const original = String(reader.result || '');
        if (file.type === 'image/svg+xml' || file.type === 'image/gif' || file.size <= 150 * 1024) { resolve(original); return; }
        const img = new Image();
        img.onerror = function () { resolve(original); };
        img.onload = function () {
          try {
            const scale = Math.min(1, EMBED_MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
            canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = 'white';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const small = canvas.toDataURL('image/jpeg', 0.82);
            resolve(small.length < original.length ? small : original);
          } catch (err) { resolve(original); }
        };
        img.src = original;
      };
      reader.readAsDataURL(file);
    });
  }
})();

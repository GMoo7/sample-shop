/* ==========================================================================
   SHOP PAGE  -  the product list (shop.html).

   One page shows: all products, one category, a search, a brand and the
   special lists (new, sale, bestsellers, featured). What to show is read from
   the web address, so every view can be linked to and shared:

     shop.html?category=living-room        one category
     shop.html?q=lamp                      a search
     shop.html?brand=Fjord Studio          one brand (several: a,b)
     shop.html?filter=sale                 new | sale | bestsellers | featured
     also: color=  min=  max=  (prices in the base currency)  rating=4
           stock=1  sale=1  sort=  page=  view=list

   Changing a filter updates the list and the address without reloading the
   page; the browser's Back button undoes it. On phones the filters open in a
   slide-in panel and are applied when the panel is closed.
   "Products per page" and the grid/list choice are remembered in the browser
   (saved under "listing").

   Safe to change: the wording in TEXT, the SORTS list and RATING_STEPS below.
   Products, categories, brands and colours come from data/products.js and
   data/categories.js. Products per page: catalog.perPage in config/store.config.js.
   ========================================================================== */
(function () {
  'use strict';

  /* ---- Wording (change the page texts here) -------------------------------- */
  const TEXT = {
    allTitle: 'All products',
    allText: 'Everything in the shop in one place. Use the filters to narrow it down.',
    lists: {
      new: { title: 'New in', text: 'The latest pieces to arrive in the shop.' },
      sale: { title: 'Sale', text: 'Good pieces at lower prices, while stocks last.' },
      bestsellers: { title: 'Bestsellers', text: 'The pieces our customers buy most.' },
      featured: { title: 'Featured', text: 'A few favourites we picked out for you.' }
    },
    searchTitle: 'Results for “{q}”',
    searchText: 'Products that match your search.',
    brandText: 'Everything we stock from {brand}.',
    emptyTitle: 'No products found',
    emptyTextFilters: 'Nothing matches all of these filters. Try removing one or two.',
    emptyTextSearch: 'We could not find anything for “{q}”. Check the spelling or try a simpler word.',
    emptyTextPlain: 'There is nothing here yet. Have a look at the rest of the shop.',
    moreTitle: 'Popular right now'
  };

  // The choices in the "Sort by" box. `id` is what Shop.catalog.query() understands.
  const SORTS = [
    { id: 'featured', label: 'Featured' },
    { id: 'newest', label: 'Newest' },
    { id: 'price-asc', label: 'Price: low to high' },
    { id: 'price-desc', label: 'Price: high to low' },
    { id: 'rating', label: 'Top rated' },
    { id: 'bestselling', label: 'Bestselling' },
    { id: 'name', label: 'Name: A to Z' }
  ];
  const RATING_STEPS = [4, 3];                      // "4 stars & up", "3 stars & up"
  const LISTS = ['new', 'sale', 'bestsellers', 'featured'];
  const PREFS_KEY = 'listing';                      // remembers per page + grid/list

  Shop.ready(function () {
    const { esc, qs, qsa, el, url, params, setParams, get } = Shop.util;
    const t = (text, vars) => Shop.i18n.t(text, vars);
    const C = Shop.components;
    const catalog = Shop.catalog;
    const icon = (name, size) => Shop.icon(name, size);
    const fold = (s) => String(s == null ? '' : s).trim().toLowerCase();

    const headEl = qs('#shop-head');
    const sideEl = qs('#shop-side');
    const toolbarEl = qs('#shop-toolbar');
    const chipsEl = qs('#shop-chips');
    const resultsEl = qs('#shop-results');
    const pagesEl = qs('#shop-pagination');
    const moreEl = qs('#shop-more');
    const topEl = qs('#shop-top');
    if (!resultsEl || !toolbarEl) return;

    /* ---- Money: the visitor types prices in their currency, the catalogue is in the base one */

    const cur = Shop.money.current();
    const rate = cur.rate > 0 ? cur.rate : 1;
    const decimals = cur.decimals >= 0 ? cur.decimals : 2;
    const toBase = (shown) => Math.round((shown / rate) * 1e4) / 1e4;
    const toShown = (base) => { const f = Math.pow(10, decimals); return Math.round(base * rate * f) / f; };
    const priceSlack = 0.5 / Math.pow(10, decimals) / rate;       // half of the smallest amount on a price tag

    // "$50" instead of "$50.00" for round amounts.
    function roundMoney(base) {
      const text = Shop.money.format(base);
      return decimals > 0 ? text.replace(new RegExp('[.,]0{' + decimals + '}(?=\\D*$)'), '') : text;
    }

    function priceLabel(min, max) {
      if (min != null && max != null) return roundMoney(min) + ' – ' + roundMoney(max);
      if (max != null) return t('Under {amount}', { amount: Shop.components.ltrText(roundMoney(max)) });
      return t('Over {amount}', { amount: Shop.components.ltrText(roundMoney(min)) });
    }

    /* ---- What can be filtered on ------------------------------------------- */

    const categories = catalog.categories();
    const brands = catalog.brands();
    const colors = catalog.colors();
    const brandNames = brands.map((b) => b.name);
    const colorNames = colors.map((c) => c.name);

    // Three or four handy price steps, worked out from the prices in the catalogue.
    const priceSteps = (function () {
      const shown = catalog.all().map((p) => p.price * rate).filter((n) => n > 0).sort((a, b) => a - b);
      if (shown.length < 4) return [];
      const nice = (n) => {
        const pow = Math.pow(10, Math.floor(Math.log10(n)));
        const lead = n / pow;
        const pick = [1, 2, 2.5, 5, 10].reduce((best, x) => (Math.abs(x - lead) < Math.abs(best - lead) ? x : best), 1);
        return pick * pow;
      };
      const cuts = [0.25, 0.5, 0.75].map((q) => nice(shown[Math.floor(q * (shown.length - 1))]));
      const steps = cuts.filter((n, i) => n > shown[0] && n < shown[shown.length - 1] && cuts.indexOf(n) === i);
      const list = [];
      steps.forEach((n, i) => {
        list.push({ min: i ? toBase(steps[i - 1]) : null, max: toBase(n) });
        if (i === steps.length - 1) list.push({ min: toBase(n), max: null });
      });
      return list;
    })();

    /* ---- The state: what the page is showing right now ----------------------- */

    const config = Shop.config;
    const basePerPage = Math.max(1, Math.floor(Number(get(config, 'catalog.perPage', 12))) || 12);
    const perPageChoices = [basePerPage, basePerPage * 2, basePerPage * 4];
    const prefs = Object.assign({ perPage: basePerPage, view: 'grid' }, Shop.store ? Shop.store.get(PREFS_KEY, {}) : {});
    if (perPageChoices.indexOf(prefs.perPage) < 0) prefs.perPage = basePerPage;
    if (prefs.view !== 'list') prefs.view = 'grid';
    const savePrefs = () => { if (Shop.store) Shop.store.set(PREFS_KEY, { perPage: prefs.perPage, view: prefs.view }); };

    const blank = () => ({
      category: '', q: '', brand: [], color: [], min: null, max: null, rating: 0,
      stock: false, sale: false, filter: '', sort: '', page: 1, view: prefs.view
    });

    // 'a,b' from the address -> the real names from the catalogue (unknown ones are dropped).
    function pickKnown(value, names) {
      if (value == null || value === '') return [];
      const whole = names.find((n) => fold(n) === fold(value));
      if (whole) return [whole];
      const out = [];
      String(value).split(',').forEach((part) => {
        const name = names.find((n) => fold(n) === fold(part));
        if (name && out.indexOf(name) < 0) out.push(name);
      });
      return out;
    }

    const amount = (v) => {
      if (v == null || String(v).trim() === '') return null;
      const n = parseFloat(String(v).replace(',', '.'));
      return Number.isFinite(n) && n >= 0 ? n : null;
    };
    const yes = (v) => v === '1' || v === 'true' || v === 'yes';

    function fromUrl() {
      const p = params();
      const s = blank();
      s.q = String(p.q || '').replace(/\s+/g, ' ').trim().slice(0, 80);
      const cat = p.category ? catalog.category(p.category) : null;
      if (cat) s.category = cat.slug;
      s.brand = pickKnown(p.brand, brandNames);
      s.color = pickKnown(p.color, colorNames);
      s.min = amount(p.min);
      s.max = amount(p.max);
      if (s.min != null && s.max != null && s.min > s.max) { const x = s.min; s.min = s.max; s.max = x; }
      const r = parseFloat(p.rating);
      if (r > 0 && r <= 5) s.rating = r;
      s.stock = yes(p.stock);
      if (LISTS.indexOf(fold(p.filter)) >= 0) s.filter = fold(p.filter);
      s.sale = yes(p.sale) && s.filter !== 'sale';
      const sort = fold(p.sort);
      if (SORTS.some((x) => x.id === sort) || (sort === 'relevance' && s.q)) s.sort = sort;
      if (s.sort === defaultSort(s) || (s.q && s.sort === 'featured')) s.sort = '';
      s.page = Math.max(1, parseInt(p.page, 10) || 1);
      if (p.view === 'list' || p.view === 'grid') s.view = p.view;
      return s;
    }

    // The order used when the visitor has not picked one.
    function defaultSort(s) {
      if (s.q) return 'relevance';
      if (s.filter === 'new') return 'newest';
      if (s.filter === 'bestsellers') return 'bestselling';
      const d = String(get(config, 'catalog.defaultSort', 'featured'));
      return SORTS.some((x) => x.id === d) ? d : 'featured';
    }
    const sortOf = (s) => s.sort || defaultSort(s);

    const numText = (n) => String(Math.round(n * 1e4) / 1e4);

    // The state as address parameters (null = leave it out of the address).
    function toParams(s) {
      return {
        category: s.category || null,
        q: s.q || null,
        filter: s.filter || null,
        brand: s.brand.length ? s.brand.join(',') : null,
        color: s.color.length ? s.color.join(',') : null,
        min: s.min != null ? numText(s.min) : null,
        max: s.max != null ? numText(s.max) : null,
        rating: s.rating ? numText(s.rating) : null,
        stock: s.stock ? '1' : null,
        sale: s.sale ? '1' : null,
        sort: s.sort && s.sort !== defaultSort(s) ? s.sort : null,
        page: s.page > 1 ? String(s.page) : null,
        view: s.view === 'list' ? 'list' : null
      };
    }
    const hrefFor = (s) => url('shop.html', toParams(s));
    const same = (a, b) => JSON.stringify(toParams(a)) === JSON.stringify(toParams(b));
    const copy = (s, patch) => Object.assign({}, s, { brand: s.brand.slice(), color: s.color.slice() }, patch || {});

    // What Shop.catalog.query() needs for a state. `omit` leaves one filter out (for the counts).
    function queryFor(s, omit) {
      const o = { sort: sortOf(s) };
      if (s.q) o.q = s.q;
      if (s.category && omit !== 'category') o.category = s.category;
      if (s.brand.length && omit !== 'brand') o.brand = s.brand;
      if (s.color.length && omit !== 'color') o.color = s.color;
      if (omit !== 'price') {
        if (s.min != null) o.minPrice = s.min - priceSlack;
        if (s.max != null) o.maxPrice = s.max + priceSlack;
      }
      if (s.rating && omit !== 'rating') o.minRating = s.rating;
      if (s.stock && omit !== 'stock') o.inStock = true;
      if (omit === 'sale') { if (s.filter && s.filter !== 'sale') o.filter = s.filter; }
      else { if (s.sale) o.onSale = true; if (s.filter) o.filter = s.filter; }
      return o;
    }
    const allFor = (s, omit) => catalog.query(Object.assign(queryFor(s, omit), { perPage: 'all', page: 1 })).items;
    const onSale = (p) => !!catalog.price(p).onSale;

    /* ---- The filters in use, as removable chips ------------------------------ */

    function chipsFor(s) {
      const list = [];
      if (s.q) list.push({ label: t('Search: {q}', { q: s.q }), next: () => copy(s, { q: '', sort: s.sort === 'relevance' ? '' : s.sort }) });
      if (s.filter) list.push({ label: t(TEXT.lists[s.filter].title), next: () => copy(s, { filter: '' }) });
      s.brand.forEach((name) => list.push({ label: name, next: () => copy(s, { brand: s.brand.filter((x) => x !== name) }) }));
      s.color.forEach((name) => {
        const c = colors.find((x) => x.name === name);
        list.push({ label: name, hex: c ? c.hex : '', next: () => copy(s, { color: s.color.filter((x) => x !== name) }) });
      });
      if (s.min != null || s.max != null) list.push({ label: priceLabel(s.min, s.max), next: () => copy(s, { min: null, max: null }) });
      if (s.rating) list.push({ label: t('{n} stars & up', { n: numText(s.rating) }), next: () => copy(s, { rating: 0 }) });
      if (s.stock) list.push({ label: t('In stock'), next: () => copy(s, { stock: false }) });
      if (s.sale) list.push({ label: t('On sale'), next: () => copy(s, { sale: false }) });
      return list;
    }

    // "Clear all" keeps the category (that is where the visitor is), the order and the view.
    const cleared = (s) => Object.assign(blank(), { category: s.category, view: s.view, sort: s.sort === 'relevance' ? '' : s.sort });

    /* ---- Build the fixed parts once ------------------------------------------- */

    const safeHex = (hex) => (/^#[0-9a-f]{3,8}$/i.test(String(hex || '')) ? hex : 'transparent');
    const countTag = (key) => '<span class="filter-count" data-count="' + esc(key) + '"></span>';

    function filtersHtml() {
      const group = (id, title, body, open) => '<details class="filter-group" data-group="' + id + '"' + (open === false ? '' : ' open') + '>' +
        '<summary class="filter-group__head"><span>' + esc(title) + '</span></summary>' +
        '<div class="filter-group__body">' + body + '</div></details>';

      const catLink = (slug, name) => '<li><a class="filter-link" href="' + esc(url('shop.html', { category: slug || null })) + '" data-category="' + esc(slug) + '">' +
        '<span class="filter-link__text">' + esc(name) + '</span>' + countTag('category:' + slug) + '</a></li>';
      let html = group('category', t('Categories'),
        '<ul class="filter-list list-plain">' + catLink('', t('All products')) + categories.map((c) => catLink(c.slug, t(c.name))).join('') + '</ul>');

      const priceInput = (name, label, hint) => '<div class="form-field filter-price__field"><label for="filter-' + name + '">' + esc(label) + '</label>' +
        '<input class="input input--sm" id="filter-' + name + '" name="' + name + '" type="number" inputmode="decimal" min="0" step="any" placeholder="' + esc(hint) + '"></div>';
      const range = catalog.priceRange();
      html += group('price', t('Price') + ' (' + cur.code + ')',
        '<div class="filter-price">' + priceInput('min', t('From'), String(Math.floor(toShown(range.min)))) +
        priceInput('max', t('To'), String(Math.ceil(toShown(range.max)))) +
        '<button type="submit" class="btn btn--sm filter-price__go">' + esc(t('Apply')) + '</button></div>' +
        (priceSteps.length
          ? '<ul class="filter-list list-plain">' + priceSteps.map((r, i) => '<li><button type="button" class="filter-link" data-price="' + i + '" aria-pressed="false">' +
            '<span class="filter-link__text">' + esc(priceLabel(r.min, r.max)) + '</span>' + countTag('price:' + i) + '</button></li>').join('') + '</ul>'
          : ''));

      if (brands.length > 1) {
        html += group('brand', t('Brands'), '<div class="filter-checks">' + brands.map((b) =>
          '<label class="checkbox filter-check"><input type="checkbox" name="brand" value="' + esc(b.name) + '">' +
          '<span class="filter-check__text">' + esc(b.name) + '</span>' + countTag('brand:' + b.name) + '</label>').join('') + '</div>');
      }

      if (colors.length > 1) {
        html += group('color', t('Colour'), '<div class="filter-swatches" role="group" aria-label="' + esc(t('Colour')) + '">' + colors.map((c) =>
          '<button type="button" class="swatch filter-swatch" style="--swatch: ' + esc(safeHex(c.hex)) + '" data-color="' + esc(c.name) + '" aria-pressed="false" title="' + esc(c.name) + '">' +
          '<span class="u-sr-only">' + esc(c.name) + '</span></button>').join('') + '</div>');
      }

      if (!(config.features && config.features.reviews === false)) {
        const radio = (value, label) => '<label class="radio filter-check"><input type="radio" name="rating" value="' + value + '">' +
          '<span class="filter-check__text">' + label + '</span>' + (value ? countTag('rating:' + value) : '') + '</label>';
        html += group('rating', t('Rating'), '<div class="filter-checks">' +
          RATING_STEPS.map((n) => radio(n, Shop.ui.stars(n, { size: 16 }) + ' <span>' + esc(t('& up')) + '</span>')).join('') +
          radio('', esc(t('Any rating'))) + '</div>');
      }

      html += group('more', t('Availability and offers'), '<div class="filter-checks">' +
        '<label class="checkbox filter-check"><input type="checkbox" name="stock" value="1"><span class="filter-check__text">' + esc(t('In stock only')) + '</span>' + countTag('stock') + '</label>' +
        '<label class="checkbox filter-check"><input type="checkbox" name="sale" value="1"><span class="filter-check__text">' + esc(t('On sale')) + '</span>' + countTag('sale') + '</label>' +
        '</div>');

      return '<form class="shop-filters" id="shop-filters" novalidate aria-label="' + esc(t('Filter products')) + '">' + html + '</form>';
    }

    const panel = el(filtersHtml());

    toolbarEl.className = 'shop-toolbar';
    toolbarEl.innerHTML =
      '<button type="button" class="btn btn--outline shop-toolbar__filter" data-drawer-open="filters">' + icon('filter', 18) +
        '<span>' + esc(t('Filter')) + '</span><span class="shop-toolbar__badge" data-filter-count hidden></span></button>' +
      '<p class="shop-toolbar__status" id="shop-status" role="status" aria-live="polite" aria-atomic="true"></p>' +
      '<div class="shop-toolbar__sort"><label class="u-sr-only" for="shop-sort">' + esc(t('Sort by')) + '</label>' +
        '<select class="select" id="shop-sort"></select></div>' +
      '<div class="shop-toolbar__per"><label class="u-sr-only" for="shop-per">' + esc(t('Products per page')) + '</label>' +
        '<select class="select" id="shop-per">' + perPageChoices.map((n) => '<option value="' + n + '">' + esc(t('{n} per page', { n })) + '</option>').join('') + '</select></div>' +
      '<div class="btn-group btn-group--joined shop-toolbar__view" role="group" aria-label="' + esc(t('View')) + '">' +
        '<button type="button" class="btn btn--icon" data-view="grid" aria-pressed="false" aria-label="' + esc(t('Grid view')) + '" title="' + esc(t('Grid view')) + '">' + icon('grid', 18) + '</button>' +
        '<button type="button" class="btn btn--icon" data-view="list" aria-pressed="false" aria-label="' + esc(t('List view')) + '" title="' + esc(t('List view')) + '">' + icon('list', 18) + '</button>' +
      '</div>';

    const statusEl = qs('#shop-status');
    const sortEl = qs('#shop-sort');
    const perEl = qs('#shop-per');
    const badgeEl = qs('[data-filter-count]', toolbarEl);
    resultsEl.setAttribute('aria-label', t('Products'));

    // The slide-in panel for phones. Its "show" button just closes it: closing applies the filters.
    const drawer = Shop.ui.createDrawer({
      name: 'filters',
      title: t('Filter'),
      side: 'start',
      className: 'shop-drawer',
      content: '',
      footer: '<div class="shop-drawer__actions"><button type="button" class="btn btn--outline" data-filter-clear>' + esc(t('Clear all')) + '</button>' +
        '<button type="button" class="btn btn--primary" data-drawer-close data-filter-apply></button></div>'
    });
    const drawerBody = drawer.el ? qs('.drawer__body', drawer.el) : null;
    const applyBtn = drawer.el ? qs('[data-filter-apply]', drawer.el) : null;

    /* ---- State handling -------------------------------------------------------- */

    let state = fromUrl();
    let draft = null;                    // the filters being chosen while the phone panel is open
    let lastSearch = '';

    const wide = window.matchMedia('(min-width: 900px)');
    function placePanel() {
      if (wide.matches || !drawerBody) {
        if (drawer.isOpen && drawer.isOpen()) drawer.close();
        if (sideEl && panel.parentNode !== sideEl) sideEl.appendChild(panel);
      } else if (panel.parentNode !== drawerBody) {
        drawerBody.appendChild(panel);
      }
    }
    if (wide.addEventListener) wide.addEventListener('change', placePanel);
    else if (wide.addListener) wide.addListener(placePanel);

    // A filter was changed. On a phone (panel open) it waits in the draft; otherwise it applies at once.
    function change(next) {
      next.page = 1;
      if (draft) {
        draft = next;
        syncFilters(draft);
        return;
      }
      commit(next);
    }

    // Show a new state: update the address (one step in the browser history) and the page.
    function commit(next, opts) {
      const o = opts || {};
      if (same(next, state) && !o.force) { state = next; syncFilters(state); return; }
      state = next;
      render();
      setParams(toParams(state), { replace: !!o.replace });
      if (o.scroll) toTop();
    }

    function toTop() {
      if (topEl && topEl.scrollIntoView) topEl.scrollIntoView({ block: 'start' });
      try { resultsEl.focus({ preventScroll: true }); } catch (e) { resultsEl.focus(); }
    }

    /* ---- Drawing ----------------------------------------------------------------- */

    function context(s) {
      const cat = s.category ? catalog.category(s.category) : null;
      const crumbs = [{ label: t('Home'), href: url('index.html') }];
      let title = t(TEXT.allTitle);
      let text = t(TEXT.allText);
      if (s.q) {
        title = t(TEXT.searchTitle, { q: s.q });
        text = cat ? t('In {category}.', { category: t(cat.name) }) : t(TEXT.searchText);
      } else if (cat) {
        title = t(cat.name);
        text = cat.description || '';
      } else if (s.brand.length === 1) {
        title = s.brand[0];
        text = t(TEXT.brandText, { brand: s.brand[0] });
      } else if (s.filter) {
        title = t(TEXT.lists[s.filter].title);
        text = t(TEXT.lists[s.filter].text);
      }
      const plain = !s.q && !cat && !s.filter && s.brand.length !== 1;
      if (plain) crumbs.push({ label: t('Shop') });
      else {
        crumbs.push({ label: t('Shop'), href: url('shop.html') });
        if (cat && s.q) crumbs.push({ label: t(cat.name), href: url('shop.html', { category: cat.slug }) });
        if (!s.q && !cat && s.brand.length === 1) crumbs.push({ label: t('Brands'), href: url('brands.html') });
        crumbs.push({ label: title });
      }
      return { title, text, crumbs, cat };
    }

    const countText = (n) => (n === 1 ? t('1 product') : t('{n} products', { n }));

    function drawHead(s, result) {
      const c = context(s);
      headEl.innerHTML = C.breadcrumbs(c.crumbs) +
        '<header class="page-head shop-head">' +
          '<h1 class="page-head__title">' + esc(c.title) + '</h1>' +
          (c.text ? '<p class="page-head__text">' + Shop.components.bdi(esc(c.text)) + '</p>' : '') +
          '<p class="shop-head__count">' + esc(countText(result.total)) + '</p>' +
        '</header>';

      let title = c.title;
      if (c.cat && s.filter) title += ' – ' + t(TEXT.lists[s.filter].title);
      if (result.page > 1) title += ' – ' + t('page {n}', { n: result.page });
      Shop.seo.set({ title, description: c.text || t(TEXT.allText) });
    }

    function drawToolbar(s, result, chips) {
      // "Best match" is only offered while searching.
      const sorts = (s.q ? [{ id: 'relevance', label: 'Best match' }] : []).concat(s.q ? SORTS.filter((x) => x.id !== 'featured') : SORTS);
      const wanted = sorts.map((x) => x.id).join('|');
      if (sortEl.getAttribute('data-ids') !== wanted) {
        sortEl.innerHTML = sorts.map((x) => '<option value="' + x.id + '">' + esc(t(x.label)) + '</option>').join('');
        sortEl.setAttribute('data-ids', wanted);
      }
      const sort = sortOf(s);
      sortEl.value = sorts.some((x) => x.id === sort) ? sort : sorts[0].id;
      perEl.value = String(prefs.perPage);
      qsa('[data-view]', toolbarEl).forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-view') === s.view)));

      badgeEl.hidden = !chips.length;
      badgeEl.textContent = chips.length ? String(chips.length) : '';
      badgeEl.setAttribute('aria-label', chips.length === 1 ? t('1 filter in use') : t('{n} filters in use', { n: chips.length }));

      let status;
      if (!result.total) status = t(TEXT.emptyTitle);
      else if (result.pages > 1) {
        const from = (result.page - 1) * result.perPage + 1;
        status = t('Showing {from}–{to} of {total} products', { from, to: from + result.items.length - 1, total: result.total });
      } else status = t('Showing {count}', { count: countText(result.total) });
      if (statusEl.textContent !== status) statusEl.textContent = status;
    }

    let shownChips = [];
    function drawChips(chips) {
      shownChips = chips;
      chipsEl.hidden = !chips.length;
      chipsEl.className = 'shop-chips';
      chipsEl.innerHTML = chips.length
        ? '<h2 class="u-sr-only">' + esc(t('Filters in use')) + '</h2><ul class="shop-chips__list list-plain">' +
          chips.map((c, i) => '<li class="chip">' + (c.hex ? '<span class="swatch swatch--sm" style="--swatch: ' + esc(safeHex(c.hex)) + '"></span>' : '') +
            '<span>' + esc(c.label) + '</span><button type="button" data-chip="' + i + '" aria-label="' + esc(t('Remove filter: {name}', { name: c.label })) + '">' +
            icon('close', 14) + '</button></li>').join('') +
          '<li><button type="button" class="link shop-chips__clear" data-clear-all>' + esc(t('Clear all')) + '</button></li></ul>'
        : '';
    }

    function emptyHtml(s, chips) {
      const refinements = chips.length - (s.q ? 1 : 0);          // filters on top of the search words
      const text = refinements > 0
        ? t(TEXT.emptyTextFilters)
        : (s.q ? t(TEXT.emptyTextSearch, { q: s.q }) : t(TEXT.emptyTextPlain));
      let popular = [];
      try { popular = Shop.search ? Shop.search.popular() : []; } catch (e) { popular = []; }
      return '<div class="empty-state shop-empty">' +
        '<div class="empty-state__icon">' + icon('search', 32) + '</div>' +
        '<h2 class="empty-state__title">' + esc(t(TEXT.emptyTitle)) + '</h2>' +
        '<p class="empty-state__text">' + esc(text) + '</p>' +
        '<div class="empty-state__actions btn-group shop-empty__actions">' +
          (refinements > 0 ? '<button type="button" class="btn btn--primary" data-clear-all>' + esc(t('Clear all filters')) + '</button>' : '') +
          '<a class="btn ' + (refinements > 0 ? 'btn--outline' : 'btn--primary') + '" href="' + esc(url('shop.html')) + '">' + esc(t('Browse all products')) + '</a>' +
        '</div>' +
        (popular.length
          ? '<div class="shop-empty__popular"><h3 class="shop-empty__label">' + esc(t('Popular searches')) + '</h3><ul class="cluster list-plain shop-empty__terms">' +
            popular.map((term) => '<li><a class="chip" href="' + esc(url('shop.html', { q: term })) + '" data-search-term="' + esc(term) + '">' +
              icon('search', 14) + '<span>' + esc(term) + '</span></a></li>').join('') + '</ul></div>'
          : '') +
        '</div>';
    }

    function drawResults(s, result, chips) {
      resultsEl.classList.toggle('shop-results--list', s.view === 'list');
      if (!result.total) {
        resultsEl.innerHTML = emptyHtml(s, chips);
        pagesEl.innerHTML = '';
        const best = catalog.bestsellers(4);
        if (moreEl && best.length) {
          moreEl.innerHTML = '<div class="container">' + C.sectionHead({ title: t(TEXT.moreTitle), linkLabel: t('See all'), linkHref: url('shop.html', { filter: 'bestsellers' }) }) +
            C.productGrid(best, { columns: 4 }) + '</div>';
          moreEl.hidden = false;
        }
        return;
      }
      if (moreEl) { moreEl.hidden = true; moreEl.innerHTML = ''; }
      resultsEl.innerHTML = C.productGrid(result.items, { columns: 3 });
      // The short description, shown in the list view (css/pages/shop.css hides it in the grid).
      qsa('.product-card[data-product-id]', resultsEl).forEach((card) => {
        const p = catalog.get(card.getAttribute('data-product-id'));
        const price = qs('.price', card);
        if (p && p.short && price) price.insertAdjacentHTML('beforebegin', '<p class="product-card__short" dir="auto">' + esc(p.short) + '</p>');
      });
      pagesEl.innerHTML = C.pagination({ page: result.page, pages: result.pages, hrefFor: (n) => hrefFor(copy(s, { page: n })) });
    }

    // Tick boxes, pressed buttons, price boxes and the small numbers beside each choice.
    function syncFilters(s) {
      const counts = {};
      const add = (key, n) => { counts[key] = (counts[key] || 0) + (n == null ? 1 : n); };

      const forCats = allFor(s, 'category');
      add('category:', forCats.length);
      forCats.forEach((p) => add('category:' + p.category));
      allFor(s, 'brand').forEach((p) => add('brand:' + p.brand));
      const forPrice = allFor(s, 'price');
      priceSteps.forEach((r, i) => add('price:' + i, forPrice.filter((p) =>
        (r.min == null || p.price >= r.min - priceSlack) && (r.max == null || p.price <= r.max + priceSlack)).length));
      const colorCount = {};
      allFor(s, 'color').forEach((p) => {
        const seen = {};
        (p.colors || []).forEach((c) => { if (c && c.name && !seen[c.name]) { seen[c.name] = true; colorCount[c.name] = (colorCount[c.name] || 0) + 1; } });
      });
      const forRating = allFor(s, 'rating');
      RATING_STEPS.forEach((n) => add('rating:' + n, forRating.filter((p) => p.rating >= n).length));
      add('stock', allFor(s, 'stock').filter((p) => p.stock > 0).length);
      add('sale', allFor(s, 'sale').filter(onSale).length);

      qsa('[data-count]', panel).forEach((tag) => {
        const n = counts[tag.getAttribute('data-count')] || 0;
        tag.textContent = String(n);
        tag.setAttribute('aria-label', countText(n));
      });

      qsa('[data-category]', panel).forEach((a) => {
        const slug = a.getAttribute('data-category');
        const on = slug === s.category;
        if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
        a.classList.toggle('is-empty', !on && !(counts['category:' + slug] > 0));
        a.setAttribute('href', hrefFor(copy(s, { category: slug, page: 1 })));
      });

      qsa('input[name="brand"]', panel).forEach((box) => {
        box.checked = s.brand.indexOf(box.value) >= 0;
        box.disabled = !box.checked && !(counts['brand:' + box.value] > 0);
      });

      qsa('[data-color]', panel).forEach((b) => {
        const name = b.getAttribute('data-color');
        const on = s.color.indexOf(name) >= 0;
        const n = colorCount[name] || 0;
        b.setAttribute('aria-pressed', String(on));
        b.disabled = !on && !n;
        b.title = name + ' (' + n + ')';
      });

      const stepOn = (r) => (r.min == null ? s.min == null : s.min != null && Math.abs(s.min - r.min) < 1e-3) &&
        (r.max == null ? s.max == null : s.max != null && Math.abs(s.max - r.max) < 1e-3);
      qsa('[data-price]', panel).forEach((b) => {
        const r = priceSteps[+b.getAttribute('data-price')];
        const on = !!r && stepOn(r);
        b.setAttribute('aria-pressed', String(on));
        b.classList.toggle('is-empty', !on && !(counts['price:' + b.getAttribute('data-price')] > 0));
      });
      const minBox = qs('[name="min"]', panel);
      const maxBox = qs('[name="max"]', panel);
      if (minBox) minBox.value = s.min != null ? String(toShown(s.min)) : '';
      if (maxBox) maxBox.value = s.max != null ? String(toShown(s.max)) : '';

      qsa('input[name="rating"]', panel).forEach((radio) => {
        radio.checked = radio.value ? Number(radio.value) === s.rating : !RATING_STEPS.some((n) => n === s.rating);
        radio.disabled = !!radio.value && !radio.checked && !(counts['rating:' + radio.value] > 0);
      });

      const stockBox = qs('input[name="stock"]', panel);
      if (stockBox) { stockBox.checked = s.stock; stockBox.disabled = !s.stock && !(counts.stock > 0); }
      const saleBox = qs('input[name="sale"]', panel);
      if (saleBox) {
        saleBox.checked = s.sale || s.filter === 'sale';
        saleBox.disabled = !saleBox.checked && !(counts.sale > 0);
      }

      qsa('.filter-check', panel).forEach((label) => {
        const input = qs('input', label);
        label.classList.toggle('is-empty', !!input && input.disabled);
      });

      if (applyBtn) {
        const total = catalog.query(Object.assign(queryFor(s), { perPage: 1, page: 1 })).total;
        applyBtn.textContent = total === 1 ? t('Show 1 product') : t('Show {n} products', { n: total });
      }
    }

    function render() {
      const result = catalog.query(Object.assign(queryFor(state), { page: state.page, perPage: prefs.perPage }));
      state.page = result.page;
      const chips = chipsFor(state);
      drawHead(state, result);
      drawToolbar(state, result, chips);
      drawChips(chips);
      drawResults(state, result, chips);
      if (!draft) syncFilters(state);
      C.sync(resultsEl);

      if (state.q && fold(state.q) !== lastSearch) {
        lastSearch = fold(state.q);
        try { if (Shop.search && Shop.search.addRecent) Shop.search.addRecent(state.q); } catch (e) { /* not important */ }
      }
    }

    /* ---- Listening ------------------------------------------------------------------ */

    const current = () => draft || state;

    // Tick boxes, the rating choice and the price boxes.
    panel.addEventListener('change', (e) => {
      const input = e.target;
      const s = current();
      if (input.name === 'brand') {
        change(copy(s, { brand: brandNames.filter((n) => (n === input.value ? input.checked : s.brand.indexOf(n) >= 0)) }));
      } else if (input.name === 'rating') {
        change(copy(s, { rating: Number(input.value) || 0 }));
      } else if (input.name === 'stock') {
        change(copy(s, { stock: input.checked }));
      } else if (input.name === 'sale') {
        change(copy(s, input.checked ? { sale: s.filter !== 'sale' } : { sale: false, filter: s.filter === 'sale' ? '' : s.filter }));
      } else if (input.name === 'min' || input.name === 'max') {
        applyPrice();
      }
    });

    function applyPrice() {
      const s = current();
      let min = amount((qs('[name="min"]', panel) || {}).value);
      let max = amount((qs('[name="max"]', panel) || {}).value);
      if (min != null && max != null && min > max) { const x = min; min = max; max = x; }
      const next = copy(s, { min: min != null && min > 0 ? toBase(min) : null, max: max != null ? toBase(max) : null });
      if (same(next, s)) { syncFilters(s); return; }
      change(next);
    }

    panel.addEventListener('submit', (e) => { e.preventDefault(); applyPrice(); });

    panel.addEventListener('click', (e) => {
      const s = current();
      const cat = e.target.closest('[data-category]');
      if (cat) {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;       // open in a new tab as usual
        e.preventDefault();
        change(copy(s, { category: cat.getAttribute('data-category') }));
        return;
      }
      const swatch = e.target.closest('[data-color]');
      if (swatch) {
        const name = swatch.getAttribute('data-color');
        const on = s.color.indexOf(name) >= 0;
        change(copy(s, { color: colorNames.filter((n) => (n === name ? !on : s.color.indexOf(n) >= 0)) }));
        return;
      }
      const step = e.target.closest('[data-price]');
      if (step) {
        const r = priceSteps[+step.getAttribute('data-price')];
        const on = step.getAttribute('aria-pressed') === 'true';
        if (r) change(copy(s, on ? { min: null, max: null } : { min: r.min, max: r.max }));
      }
    });

    sortEl.addEventListener('change', () => {
      const next = copy(state, { sort: sortEl.value, page: 1 });
      if (next.sort === defaultSort(next)) next.sort = '';
      commit(next);
    });

    perEl.addEventListener('change', () => {
      prefs.perPage = Number(perEl.value) || basePerPage;
      savePrefs();
      commit(copy(state, { page: 1 }), { force: true });
    });

    toolbarEl.addEventListener('click', (e) => {
      const b = e.target.closest('[data-view]');
      if (!b) return;
      prefs.view = b.getAttribute('data-view') === 'list' ? 'list' : 'grid';
      savePrefs();
      if (state.view === prefs.view) return;
      // Only the look changes: no need to build the list again.
      state = copy(state, { view: prefs.view });
      resultsEl.classList.toggle('shop-results--list', state.view === 'list');
      qsa('[data-view]', toolbarEl).forEach((x) => x.setAttribute('aria-pressed', String(x.getAttribute('data-view') === state.view)));
      setParams(toParams(state), { replace: true });
      qsa('a[data-page-link]', pagesEl).forEach((a) => a.setAttribute('href', hrefFor(copy(state, { page: +a.getAttribute('data-page-link') }))));
    });

    // Chips, "Clear all", page numbers and the popular searches of the empty state.
    document.addEventListener('click', (e) => {
      const target = e.target;
      const chip = target.closest('[data-chip]');
      if (chip && chipsEl.contains(chip)) {
        const i = +chip.getAttribute('data-chip');
        const c = shownChips[i];
        if (!c) return;
        commit(Object.assign(c.next(), { page: 1 }));
        const left = qsa('[data-chip]', chipsEl);
        const next = left[Math.min(i, left.length - 1)];
        if (next) next.focus(); else toTop();
        return;
      }
      const clear = target.closest('[data-clear-all], [data-filter-clear]');
      if (clear) {
        if (draft) { change(cleared(draft)); return; }
        commit(cleared(state));
        if (!chipsEl.contains(document.activeElement) && !resultsEl.contains(document.activeElement)) toTop();
        return;
      }
      const plain = !(e.metaKey || e.ctrlKey || e.shiftKey || e.button);
      const pageLink = target.closest('a[data-page-link]');
      if (pageLink && pagesEl.contains(pageLink) && plain) {
        e.preventDefault();
        commit(copy(state, { page: +pageLink.getAttribute('data-page-link') || 1 }), { scroll: true });
        return;
      }
      const term = target.closest('[data-search-term]');
      if (term && resultsEl.contains(term) && plain) {
        e.preventDefault();
        commit(Object.assign(blank(), { q: term.getAttribute('data-search-term'), view: state.view }), { scroll: true });
      }
    });

    // The phone panel: start a draft when it opens, apply it when it closes.
    if (drawer.el) {
      drawer.el.addEventListener('drawer:open', () => { draft = copy(state); syncFilters(draft); });
      drawer.el.addEventListener('drawer:close', () => {
        if (!draft) return;
        const next = draft;
        draft = null;
        commit(next);
      });
    }

    // Back / Forward in the browser.
    window.addEventListener('popstate', () => {
      draft = null;
      if (drawer.isOpen && drawer.isOpen()) drawer.close();
      state = fromUrl();
      render();
    });

    // Products changed in the admin panel (or in another tab).
    Shop.on('catalog:change', () => { if (!draft) render(); });

    /* ---- Go ---------------------------------------------------------------------------- */

    placePanel();
    render();
    // Tidy the address when it asked for a page that does not exist.
    if (String(state.page) !== String(Math.max(1, parseInt(params().page, 10) || 1))) setParams(toParams(state), { replace: true });
  });
})();

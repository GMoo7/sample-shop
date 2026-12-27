/* ==========================================================================
   ACCOUNT PAGE  (account.html)   -  for signed-in customers only.
   Four sections that work as tabs and follow the address bar:
     account.html#overview   greeting, numbers, latest order, default address, quick links
     account.html#orders     every order, filter by status, view / reorder
     account.html#addresses  address book: add, edit, delete, set default
     account.html#profile    name / email / phone, password, preferences, your data,
                             delete my account (asks for the password; not shown to the admin)

   Everything is read from and saved through the libraries (Shop.auth,
   Shop.orders, Shop.wishlist, Shop.newsletter, Shop.money, Shop.i18n, Shop.theme).
   A plain password is never kept: the fields are emptied after every try.

   Safe to change: the wording, PAGE_SIZE, and the QUICK_LINKS list.
   ========================================================================== */
(function () {
  'use strict';

  const PAGE_SIZE = 10;                               // orders shown before "Show more"
  const NOT_SPENT = ['cancelled', 'refunded'];        // these orders do not count as money spent
  /* Shortcuts at the bottom of the overview. `feature` = only shown when that feature is on. */
  const QUICK_LINKS = [
    { icon: 'package', title: 'Your orders', text: 'Track, reorder or print an invoice', href: '#orders' },
    { icon: 'map-pin', title: 'Addresses', text: 'Where your orders should go', href: '#addresses' },
    { icon: 'settings', title: 'Profile & password', text: 'Your details and preferences', href: '#profile' },
    { icon: 'heart', title: 'Wishlist', text: 'The pieces you saved', page: 'wishlist.html', feature: 'wishlist' },
    { icon: 'truck', title: 'Track an order', text: 'See where a parcel is', page: 'track-order.html' },
    { icon: 'headset', title: 'Need help?', text: 'Questions about an order or a return', page: 'contact.html' }
  ];

  Shop.ready(function () {
    const { esc, qs, qsa, url, uid, formatDate, sum, slugify } = Shop.util;
    const t = Shop.i18n.t;
    const C = Shop.components;
    const icon = Shop.icon;
    const toast = Shop.ui.toast;
    const feature = (name) => !(Shop.config.features && Shop.config.features[name] === false);

    // Not signed in: go to the sign-in page (and come back here afterwards).
    if (!Shop.auth.requireLogin()) return;

    const root = qs('[data-account]');
    const tabsRoot = qs('[data-account-tabs]');
    if (!root || !tabsRoot) return;
    const panel = (name) => qs('[data-panel="' + name + '"]', root);

    let leaving = false;            // true once "Sign out" was pressed
    let statusFilter = 'all';       // orders tab: which status is shown
    let shown = PAGE_SIZE;          // orders tab: how many rows are shown

    Shop.seo.set({ title: t('Your account') });
    qsa('[data-icon]', root).forEach(function (el) {
      el.innerHTML = icon(el.getAttribute('data-icon'), Number(el.getAttribute('data-icon-size')) || 20);
    });
    const crumbs = qs('[data-account-crumbs]');
    if (crumbs) crumbs.innerHTML = C.breadcrumbs([{ label: t('Home'), href: url('index.html') }, { label: t('Your account') }]);

    /* ---- small helpers -------------------------------------------------------- */

    /* An order's own money. Amounts are saved in the shop's base currency together
       with the currency the customer paid in and the rate of that day (orders.js).
       We show the order in that currency at that rate, so the figure never changes
       when rates or the visitor's currency change later. */
    function orderMoney(order) {
      const cur = Shop.money.list().find(function (c) { return c.code === order.currency; });
      if (!cur) return function (n) { return Shop.money.format(n); };
      const saved = Number(order.currencyRate) > 0 ? Number(order.currencyRate) : cur.rate;
      return function (n) { return Shop.money.format((Number(n) || 0) * (saved / cur.rate), { code: cur.code }); };
    }

    const itemCount = (order) => sum(order.items || [], (item) => Number(item.qty) || 0);
    const itemsText = (n) => (n === 1 ? t('1 item') : t('{n} items', { n: n }));
    const orderUrl = (order) => url('order.html', { id: order.id });

    /* Picture of an ordered item, drawn from what the order itself saved
       (so it still shows if the product was changed or deleted since). */
    function thumb(item) {
      const stub = { id: item.id, name: item.name, shape: item.shape, images: item.image ? [item.image] : [], colors: [] };
      return '<span class="account-thumb" title="' + esc(item.name) + '">' +
        C.productImage(stub, { color: item.color || undefined, size: 56, className: 'account-thumb__img', alt: '' }) + '</span>';
    }

    function addressHtml(a) {
      // bdi / ltr: a Latin address or a phone number keeps its order inside a right-to-left page
      const lines = [a.line1, a.line2, [a.city, a.region, a.postal].filter(Boolean).join(', '), a.country].filter(Boolean)
        .map((line) => C.bdi(esc(line)));
      if (a.phone) lines.push(C.ltr(esc(a.phone)));
      return '<address class="account-address">' +
        (a.name ? '<span class="account-address__name">' + C.bdi(esc(a.name)) + '</span><br>' : '') +
        lines.join('<br>') + '</address>';
    }

    /* Puts an order's items back in the cart and says what happened. */
    function reorder(id) {
      const order = Shop.orders.get(id);
      const before = Shop.cart.count();
      const result = Shop.orders.reorder(id);
      const toCart = { actionLabel: t('Go to cart'), onAction: function () { location.href = url('cart.html'); } };
      // added 0 only because the cart is already at the stock limit: say that, not "cannot be added"
      const atLimit = (result.lines || []).some((line) => line.reason === 'limit');
      if (!result.added && !atLimit) {
        toast(t('These items cannot be added right now. They may be sold out or no longer sold.'), { type: 'error' });
        return;
      }
      // The cart never takes more than what is in stock, so count the pieces that really went in.
      const pieces = Shop.cart.count() - before;
      const wanted = sum(((order && order.items) || []).filter((item) => result.missingItems.indexOf(item.name) < 0), (item) => Number(item.qty) || 0);
      if (pieces <= 0) {
        toast(t('Your cart already holds as many of these as we have in stock.'), Object.assign({ type: 'info' }, toCart));
        return;
      }
      let message = pieces === 1 ? t('1 item added to your cart.') : t('{n} items added to your cart.', { n: pieces });
      if (result.missing) message += ' ' + t('Not available: {names}.', { names: result.missingItems.join(', ') });
      if (pieces < wanted) message += ' ' + t('Some quantities were lowered to what is in stock.');
      toast(message, Object.assign({ type: result.missing || pieces < wanted ? 'warning' : 'success' }, toCart));
    }

    /* A small message box inside a form (errors that are not about one field). */
    function formMessage(box, type, text) {
      if (!box) return;
      if (!text) { box.hidden = true; box.textContent = ''; return; }
      box.className = 'alert alert--' + type + ' account-form-msg';
      box.innerHTML = icon(type === 'success' ? 'check-circle' : 'alert', 20) + '<p>' + esc(text) + '</p>';
      box.hidden = false;
    }

    /* ---- top of the page -------------------------------------------------------- */
    function renderHead() {
      const me = Shop.auth.user();
      if (!me) return;
      const first = String(me.name || '').trim().split(/\s+/)[0];
      const avatar = qs('[data-account-avatar]', root);
      if (avatar) avatar.src = Shop.art.avatar(me.name || me.email);
      const hello = qs('[data-account-hello]', root);
      if (hello) hello.textContent = first ? t('Hello, {name}', { name: first }) : t('Your account');
      const meta = qs('[data-account-meta]', root);
      if (meta) {
        meta.textContent = [me.email, me.createdAt ? t('Customer since {date}', { date: formatDate(me.createdAt, { year: 'numeric', month: 'long' }) }) : '']
          .filter(Boolean).join(' \u00b7 ');
      }
      const admin = qs('[data-admin-link]', root);
      if (admin) admin.hidden = !Shop.auth.isAdmin();
      const wishLink = qs('[data-wishlist-link]', root);
      if (wishLink) wishLink.hidden = !feature('wishlist');
    }

    function renderCounts() {
      const orders = Shop.orders.list().length;
      const ordersBadge = qs('[data-orders-count]', root);
      if (ordersBadge) { ordersBadge.textContent = String(orders); ordersBadge.hidden = !orders; }
      const wishes = Shop.wishlist ? Shop.wishlist.count() : 0;
      const wishBadge = qs('[data-wish-count]', root);
      if (wishBadge) { wishBadge.textContent = String(wishes); wishBadge.hidden = !wishes; }
    }

    /* ---- overview ---------------------------------------------------------------- */
    function renderOverview() {
      const box = panel('overview');
      if (!box) return;
      const orders = Shop.orders.list();
      const spent = sum(orders.filter((o) => NOT_SPENT.indexOf(o.status) < 0), (o) => (o.totals && o.totals.total) || 0);
      const wishes = Shop.wishlist ? Shop.wishlist.count() : 0;
      const latest = orders[0] || null;
      const home = Shop.auth.defaultAddress();

      const stat = function (iconName, value, label, href) {
        const inner = '<span class="account-stat__icon">' + icon(iconName, 18) + '</span>' +
          '<span class="stat"><span class="stat__value">' + esc(value) + '</span><span class="stat__label">' + esc(label) + '</span></span>';
        return href ? '<a class="account-stat" href="' + esc(href) + '">' + inner + '</a>' : '<div class="account-stat">' + inner + '</div>';
      };
      let html = '<div class="account-stats">' +
        stat('package', orders.length, orders.length === 1 ? t('Order') : t('Orders'), '#orders') +
        (feature('wishlist') ? stat('heart', wishes, t('On your wishlist'), url('wishlist.html')) : '') +
        stat('wallet', Shop.money.format(spent), t('Total spent')) + '</div>';

      html += '<div class="grid grid--2">';
      // latest order
      html += '<section class="card" aria-labelledby="latest-order-title"><div class="card__header">' +
        '<h3 class="account-card-title" id="latest-order-title">' + esc(t('Latest order')) + '</h3>' +
        (latest ? '<a class="link text-sm" href="#orders">' + esc(t('All orders')) + '</a>' : '') + '</div>';
      if (latest) {
        const items = latest.items || [];
        html += '<div class="card__body"><div class="account-latest__top"><div>' +
          '<a class="account-latest__id" href="' + esc(orderUrl(latest)) + '">' + esc(latest.id) + '</a>' +
          '<p class="text-sm text-muted">' + esc(formatDate(latest.createdAt)) + ' \u00b7 ' + esc(itemsText(itemCount(latest))) + '</p></div>' +
          C.orderStatus(latest.status) + '</div>' +
          '<div class="account-thumbs">' + items.slice(0, 4).map(thumb).join('') +
          (items.length > 4 ? '<span class="account-thumb account-thumb--more">+' + (items.length - 4) + '</span>' : '') + '</div></div>' +
          '<div class="card__footer account-card-foot"><span class="u-bold">' + esc(orderMoney(latest)(latest.totals && latest.totals.total)) + '</span>' +
          '<a class="btn btn--outline btn--sm" href="' + esc(orderUrl(latest)) + '">' + esc(t('View order')) + '</a></div>';
      } else {
        html += '<div class="card__body"><p class="text-muted">' + esc(t('You have not ordered anything yet. Your orders will show up here.')) + '</p>' +
          '<p><a class="btn btn--primary btn--sm" href="' + esc(url('shop.html')) + '">' + esc(t('Start shopping')) + '</a></p></div>';
      }
      html += '</section>';
      // default address
      html += '<section class="card" aria-labelledby="default-address-title"><div class="card__header">' +
        '<h3 class="account-card-title" id="default-address-title">' + esc(t('Default address')) + '</h3>' +
        '<a class="link text-sm" href="#addresses">' + esc(home ? t('Manage addresses') : t('Add address')) + '</a></div>' +
        '<div class="card__body">' + (home
          ? (home.label ? '<p class="text-sm u-bold">' + esc(home.label) + '</p>' : '') + addressHtml(home)
          : '<p class="text-muted">' + esc(t('Save an address to make checkout quicker.')) + '</p>') +
        '</div></section>';
      html += '</div>';

      // quick links
      const links = QUICK_LINKS.filter((link) => !link.feature || feature(link.feature)).slice();
      if (Shop.auth.isAdmin()) links.push({ icon: 'chart', title: 'Admin panel', text: 'Products, orders and settings', page: 'admin/index.html' });
      html += '<section aria-labelledby="quick-links-title"><h3 class="account-card-title u-mb-3" id="quick-links-title">' + esc(t('Quick links')) + '</h3>' +
        '<div class="account-links">' + links.map(function (link) {
          return '<a class="account-link" href="' + esc(link.page ? url(link.page) : link.href) + '">' +
            '<span class="account-link__icon">' + icon(link.icon, 20) + '</span>' +
            '<span><span class="account-link__title">' + esc(t(link.title)) + '</span>' +
            '<span class="account-link__text">' + esc(t(link.text)) + '</span></span>' +
            '<span class="account-link__arrow">' + icon('chevron-right', 18) + '</span></a>';
        }).join('') + '</div></section>';

      box.innerHTML = html;
    }

    /* ---- orders -------------------------------------------------------------------- */
    function renderOrders() {
      const box = panel('orders');
      if (!box) return;
      const orders = Shop.orders.list();
      if (!orders.length) {
        box.innerHTML = '<div class="card">' + C.emptyState({
          icon: 'package', title: t('No orders yet'),
          text: t('When you place an order it will show up here, with its status and invoice.'),
          ctaLabel: t('Start shopping'), ctaHref: url('shop.html')
        }) + '</div>';
        return;
      }

      // filter chips: "All" plus every status that at least one order has
      const counts = {};
      orders.forEach(function (o) { counts[o.status] = (counts[o.status] || 0) + 1; });
      if (statusFilter !== 'all' && !counts[statusFilter]) statusFilter = 'all';
      const chip = function (id, label, n) {
        return '<button type="button" class="chip" data-order-filter="' + esc(id) + '" aria-pressed="' + (statusFilter === id) + '">' +
          esc(label) + ' <span class="account-filter__n">' + n + '</span></button>';
      };
      let html = '<div class="account-filter" role="group" aria-label="' + esc(t('Filter orders by status')) + '">' +
        chip('all', t('All'), orders.length) +
        Shop.orders.statuses().filter((s) => counts[s.id]).map((s) => chip(s.id, s.label, counts[s.id])).join('') + '</div>';

      const list = statusFilter === 'all' ? orders : orders.filter((o) => o.status === statusFilter);
      const visible = list.slice(0, shown);
      html += '<div class="table-wrap"><table class="table orders-table"><caption class="u-sr-only">' + esc(t('Your orders')) + '</caption>' +
        '<thead><tr><th scope="col">' + esc(t('Order')) + '</th><th scope="col">' + esc(t('Date')) + '</th><th scope="col">' + esc(t('Items')) +
        '</th><th scope="col">' + esc(t('Total')) + '</th><th scope="col">' + esc(t('Status')) + '</th><th scope="col"><span class="u-sr-only">' +
        esc(t('Actions')) + '</span></th></tr></thead><tbody>' +
        visible.map(function (o) {
          const canReorder = (o.items || []).length > 0;
          return '<tr><th scope="row" data-label="' + esc(t('Order')) + '"><a class="link orders-table__id" href="' + esc(orderUrl(o)) + '">' + esc(o.id) + '</a></th>' +
            '<td class="u-nowrap" data-label="' + esc(t('Date')) + '">' + esc(formatDate(o.createdAt)) + '</td>' +
            '<td data-label="' + esc(t('Items')) + '">' + esc(itemCount(o)) + '</td>' +
            '<td class="u-nowrap" data-label="' + esc(t('Total')) + '">' + esc(orderMoney(o)(o.totals && o.totals.total)) + '</td>' +
            '<td data-label="' + esc(t('Status')) + '">' + C.orderStatus(o.status) + '</td>' +
            '<td class="orders-table__cell-actions"><div class="orders-table__actions">' +
            '<a class="btn btn--outline btn--sm" href="' + esc(orderUrl(o)) + '" aria-label="' + esc(t('View order {id}', { id: o.id })) + '">' + esc(t('View')) + '</a>' +
            (canReorder ? '<button type="button" class="btn btn--ghost btn--sm" data-reorder="' + esc(o.id) + '" aria-label="' +
              esc(t('Order the items of {id} again', { id: o.id })) + '">' + esc(t('Reorder')) + '</button>' : '') +
            '</div></td></tr>';
        }).join('') + '</tbody></table></div>';

      if (list.length > visible.length) {
        html += '<div class="u-text-center"><button type="button" class="btn btn--outline" data-orders-more>' +
          esc(t('Show {n} more', { n: Math.min(PAGE_SIZE, list.length - visible.length) })) + '</button></div>';
      }
      box.innerHTML = html;
    }

    /* ---- addresses ------------------------------------------------------------------ */
    function renderAddresses(focusSelector) {
      const box = panel('addresses');
      if (!box) return;
      const list = Shop.auth.addresses();
      if (!list.length) {
        box.innerHTML = '<div class="card"><div class="empty-state"><div class="empty-state__icon">' + icon('map-pin', 32) + '</div>' +
          '<h3 class="empty-state__title">' + esc(t('No saved addresses')) + '</h3>' +
          '<p class="empty-state__text">' + esc(t('Add an address and it will be filled in for you at checkout.')) + '</p>' +
          '<button type="button" class="btn btn--primary" data-address-add>' + esc(t('Add address')) + '</button></div></div>';
      } else {
        list.sort((a, b) => (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0));          // default first
        box.innerHTML = '<div class="grid grid--2">' + list.map(function (a) {
          const name = a.label || a.name || a.line1 || t('Address');
          return '<article class="card address-card' + (a.isDefault ? ' is-default' : '') + '" data-address="' + esc(a.id) + '">' +
            '<div class="card__body address-card__body"><div class="address-card__top">' +
            '<h3 class="address-card__label">' + icon(a.isDefault ? 'home' : 'map-pin', 18) + '<span>' + esc(a.label || t('Address')) + '</span></h3>' +
            (a.isDefault ? '<span class="badge badge--success">' + esc(t('Default')) + '</span>' : '') + '</div>' +
            addressHtml(a) + '</div>' +
            '<div class="card__footer address-card__actions">' +
            '<button type="button" class="btn btn--ghost btn--sm" data-address-edit="' + esc(a.id) + '" aria-label="' + esc(t('Edit address: {name}', { name: name })) + '">' +
            icon('edit', 16) + '<span>' + esc(t('Edit')) + '</span></button>' +
            '<button type="button" class="btn btn--ghost btn--sm" data-address-delete="' + esc(a.id) + '" aria-label="' + esc(t('Delete address: {name}', { name: name })) + '">' +
            icon('trash', 16) + '<span>' + esc(t('Delete')) + '</span></button>' +
            (a.isDefault ? '' : '<button type="button" class="btn btn--ghost btn--sm" data-address-default="' + esc(a.id) + '" aria-label="' +
              esc(t('Make this the default address: {name}', { name: name })) + '">' + icon('check', 16) + '<span>' + esc(t('Set as default')) + '</span></button>') +
            '</div></article>';
        }).join('') + '</div>';
      }
      if (focusSelector) {
        const target = qs(focusSelector, root) || qs('[data-address-add]', root);
        if (target) target.focus();
      }
    }

    /* The add / edit form, in a pop-up. */
    function openAddressForm(address) {
      const me = Shop.auth.user() || {};
      const existing = Shop.auth.addresses();
      const editing = !!address;
      const values = editing ? address : { name: me.name || '', phone: me.phone || '' };
      const countries = ((Shop.config.shipping && Shop.config.shipping.countries) || []).slice();
      if (values.country && countries.length && countries.indexOf(values.country) < 0) countries.unshift(values.country);
      // The first address is always the default one; the default can only be moved by choosing another.
      const lockedDefault = !existing.length || (editing && address.isDefault);
      const id = uid('addr');
      const field = function (name, label, attrs, required) {
        return '<div class="form-field' + (required ? ' form-field--required' : '') + '"><label for="' + id + '-' + name + '">' + esc(t(label)) + '</label>' +
          '<input class="input" id="' + id + '-' + name + '" name="' + name + '" ' + attrs + '></div>';
      };
      const countryField = countries.length
        ? '<div class="form-field form-field--required"><label for="' + id + '-country">' + esc(t('Country')) + '</label>' +
          '<select class="select" id="' + id + '-country" name="country" autocomplete="country-name" data-rules="required">' +
          '<option value="">' + esc(t('Choose a country')) + '</option>' +
          countries.map((c) => '<option value="' + esc(c) + '">' + esc(c) + '</option>').join('') + '</select></div>'
        : field('country', 'Country', 'type="text" autocomplete="country-name" data-rules="required|max:60"', true);

      const html = '<form class="form" method="post" novalidate>' +
        field('label', 'Name for this address', 'type="text" maxlength="40" placeholder="' + esc(t('Home, Work ...')) + '" data-autofocus') +
        '<div class="form-row">' +
        field('name', 'Full name', 'type="text" autocomplete="name" data-rules="required|max:80"', true) +
        field('phone', 'Phone', 'type="tel" autocomplete="tel" inputmode="tel" data-rules="phone"') + '</div>' +
        field('line1', 'Address', 'type="text" autocomplete="address-line1" data-rules="required|max:120"', true) +
        field('line2', 'Apartment, suite, etc. (optional)', 'type="text" autocomplete="address-line2" maxlength="120"') +
        '<div class="form-row">' +
        field('city', 'City', 'type="text" autocomplete="address-level2" data-rules="required|max:80"', true) +
        field('region', 'State / region', 'type="text" autocomplete="address-level1" maxlength="80"') + '</div>' +
        '<div class="form-row">' +
        field('postal', 'Postal code', 'type="text" autocomplete="postal-code" data-rules="postal"') +
        countryField + '</div>' +
        '<label class="checkbox"><input type="checkbox" name="isDefault"' + (lockedDefault ? ' checked disabled' : '') + '> <span>' +
        esc(t('Use as my default address')) + '</span></label>' +
        '<div class="form-actions form-actions--end">' +
        '<button type="button" class="btn btn--outline" data-modal-close>' + esc(t('Cancel')) + '</button>' +
        '<button type="submit" class="btn btn--primary">' + esc(t('Save address')) + '</button></div></form>';

      const dialog = Shop.ui.modal({ title: editing ? t('Edit address') : t('Add address'), content: html, size: 'md' });
      const form = qs('form', dialog.body);
      Shop.forms.fill(form, Object.assign({}, values, lockedDefault ? { isDefault: true } : {}));
      Shop.forms.bind(form, function (data) {
        const saved = Shop.auth.saveAddress(Object.assign({}, data, editing ? { id: address.id } : {}));
        dialog.close();
        toast(editing ? t('Address updated') : t('Address saved'), { type: 'success' });
        renderAddresses('[data-address-edit="' + String(saved.id).replace(/["\\]/g, '') + '"]');
      });
    }

    function deleteAddress(id) {
      const address = Shop.auth.addresses().find((a) => a.id === id);
      if (!address) return;
      Shop.ui.confirm(t('Delete this address? Orders you already placed are not changed.'), {
        title: t('Delete address'), confirmLabel: t('Delete'), danger: true
      }).then(function (yes) {
        if (!yes) return;
        Shop.auth.removeAddress(id);
        renderAddresses('[data-address-add]');
        toast(t('Address deleted'), {
          type: 'info', actionLabel: t('Undo'),
          onAction: function () { Shop.auth.saveAddress(address); }
        });
      });
    }

    /* ---- profile --------------------------------------------------------------------- */
    function renderProfile() {
      const box = panel('profile');
      if (!box) return;
      const me = Shop.auth.user() || {};
      const id = uid('prof');
      const minPassword = Number(Shop.auth.minPassword) || 8;                // the shortest password js/lib/auth.js accepts
      const canDelete = typeof Shop.auth.deleteAccount === 'function';
      const isAdmin = typeof Shop.auth.isAdmin === 'function' && Shop.auth.isAdmin();
      const pwToggle = (target) => '<button type="button" class="btn btn--outline btn--icon" data-password-toggle="' + target +
        '" aria-pressed="false" aria-label="' + esc(t('Show password')) + '">' + icon('eye', 20) + '</button>';

      let html = '';

      // details
      html += '<section class="card" aria-labelledby="' + id + '-details-title"><div class="card__header">' +
        '<h3 class="account-card-title" id="' + id + '-details-title">' + esc(t('Your details')) + '</h3></div><div class="card__body">' +
        '<form class="form" method="post" data-profile-form novalidate>' +
        '<div class="alert" data-form-msg role="alert" tabindex="-1" hidden></div>' +
        '<div class="form-field"><label for="' + id + '-name">' + esc(t('Full name')) + '</label>' +
        '<input class="input" id="' + id + '-name" name="name" type="text" autocomplete="name" data-rules="required|min:2|max:80"></div>' +
        '<div class="form-row"><div class="form-field"><label for="' + id + '-email">' + esc(t('Email')) + '</label>' +
        '<input class="input" id="' + id + '-email" name="email" type="email" autocomplete="email" inputmode="email" autocapitalize="none" spellcheck="false" data-rules="required|email|max:120"></div>' +
        '<div class="form-field"><label for="' + id + '-phone">' + esc(t('Phone (optional)')) + '</label>' +
        '<input class="input" id="' + id + '-phone" name="phone" type="tel" autocomplete="tel" inputmode="tel" data-rules="phone"></div></div>' +
        '<div class="form-actions"><button type="submit" class="btn btn--primary">' + esc(t('Save changes')) + '</button></div>' +
        '</form></div></section>';

      // password
      html += '<section class="card" aria-labelledby="' + id + '-pass-title"><div class="card__header">' +
        '<h3 class="account-card-title" id="' + id + '-pass-title">' + esc(t('Change password')) + '</h3></div><div class="card__body">' +
        '<form class="form" method="post" data-password-form novalidate>' +
        '<div class="alert" data-form-msg role="alert" tabindex="-1" hidden></div>' +
        // helps password managers file the new password under the right account
        '<input class="u-sr-only" type="text" name="username" autocomplete="username" value="' + esc(me.email || '') + '" tabindex="-1" aria-hidden="true" readonly>' +
        '<div class="form-field"><label for="' + id + '-current">' + esc(t('Current password')) + '</label>' +
        '<div class="input-group"><input class="input" id="' + id + '-current" name="current" type="password" autocomplete="current-password" data-rules="required" data-msg-required="' +
        esc('Please enter your current password') + '">' + pwToggle(id + '-current') + '</div></div>' +
        '<div class="form-row"><div class="form-field"><label for="' + id + '-next">' + esc(t('New password')) + '</label>' +
        '<div class="input-group"><input class="input" id="' + id + '-next" name="next" type="password" autocomplete="new-password" data-rules="required|min:' + minPassword + '|max:128">' +
        pwToggle(id + '-next') + '</div><p class="form-hint">' + esc(t('At least {n} characters.', { n: minPassword })) + '</p></div>' +
        '<div class="form-field"><label for="' + id + '-repeat">' + esc(t('Repeat new password')) + '</label>' +
        '<input class="input" id="' + id + '-repeat" name="repeat" type="password" autocomplete="new-password" data-rules="required|match:#' + id + '-next" data-msg-required="' +
        esc('Please type the new password again') + '"></div></div>' +
        '<div class="form-actions"><button type="submit" class="btn btn--primary">' + esc(t('Change password')) + '</button>' +
        '<a class="link text-sm" href="' + esc(url('forgot-password.html')) + '">' + esc(t('Forgot your password?')) + '</a></div>' +
        '</form></div></section>';

      // preferences
      const langs = feature('multiLanguage') ? Shop.i18n.list() : [];
      const currencies = feature('multiCurrency') ? Shop.money.list() : [];
      const modes = feature('darkMode') ? [['light', 'Light', 'sun'], ['dark', 'Dark', 'moon'], ['auto', 'System', 'settings']] : [];
      html += '<section class="card" aria-labelledby="' + id + '-prefs-title"><div class="card__header">' +
        '<h3 class="account-card-title" id="' + id + '-prefs-title">' + esc(t('Preferences')) + '</h3></div><div class="card__body account-prefs">';
      if (langs.length > 1 || currencies.length > 1) {
        html += '<div class="form-row">';
        if (langs.length > 1) {
          html += '<div class="form-field"><label for="' + id + '-lang">' + esc(t('Language')) + '</label><select class="select" id="' + id + '-lang" data-pref-lang>' +
            langs.map((l) => '<option value="' + esc(l.code) + '"' + (l.code === Shop.i18n.lang() ? ' selected' : '') + '>' + esc(l.name || l.code) + '</option>').join('') + '</select></div>';
        }
        if (currencies.length > 1) {
          const active = Shop.money.current().code;
          html += '<div class="form-field"><label for="' + id + '-cur">' + esc(t('Currency')) + '</label><select class="select" id="' + id + '-cur" data-pref-currency>' +
            currencies.map((c) => '<option value="' + esc(c.code) + '"' + (c.code === active ? ' selected' : '') + '>' + esc(c.code + ' (' + String(c.symbol).trim() + ')') + '</option>').join('') + '</select></div>';
        }
        html += '</div>';
      }
      if (modes.length) {
        html += '<div class="account-prefs__row"><span class="account-prefs__text"><span class="account-prefs__label" id="' + id + '-mode-label">' + esc(t('Appearance')) + '</span>' +
          '<span class="account-prefs__hint">' + esc(t('Light or dark colours. "System" follows your device.')) + '</span></span>' +
          '<div class="btn-group btn-group--joined" role="group" aria-labelledby="' + id + '-mode-label">' +
          modes.map((m) => '<button type="button" class="btn btn--sm" data-pref-mode="' + m[0] + '" aria-pressed="' + (Shop.theme.mode() === m[0]) + '">' +
            icon(m[2], 16) + '<span>' + esc(t(m[1])) + '</span></button>').join('') + '</div></div>';
      }
      if (Shop.newsletter) {
        html += '<div class="account-prefs__row"><span class="account-prefs__text"><span class="account-prefs__label" id="' + id + '-news-label">' + esc(t('Newsletter')) + '</span>' +
          '<span class="account-prefs__hint" data-news-hint>' + esc(t('News and offers by email, to {email}.', { email: me.email || '' })) + '</span></span>' +
          '<label class="switch"><input type="checkbox" data-pref-newsletter aria-labelledby="' + id + '-news-label"' +
          (Shop.newsletter.isSubscribed(me.email) ? ' checked' : '') + '></label></div>';
      }
      html += '</div></section>';

      // your data
      html += '<section class="card" aria-labelledby="' + id + '-data-title"><div class="card__header">' +
        '<h3 class="account-card-title" id="' + id + '-data-title">' + esc(t('Your data')) + '</h3></div><div class="card__body account-prefs">' +
        '<div class="account-prefs__row"><span class="account-prefs__text"><span class="account-prefs__label">' + esc(t('Download my data')) + '</span>' +
        '<span class="account-prefs__hint">' + esc(t('A file with your profile, addresses and orders.')) + '</span></span>' +
        '<button type="button" class="btn btn--outline btn--sm" data-download-data>' + icon('download', 16) + '<span>' + esc(t('Download')) + '</span></button></div>' +
        '</div></section>';

      // delete my account: asks for the password first. The shop's admin account is never offered this.
      if (!isAdmin) {
        html += '<section class="card" aria-labelledby="' + id + '-delete-title"><div class="card__header">' +
          '<h3 class="account-card-title" id="' + id + '-delete-title">' + esc(t('Delete my account')) + '</h3></div><div class="card__body">';
        if (canDelete) {
          html += '<form class="form" method="post" data-delete-form novalidate>' +
            '<p id="' + id + '-delete-hint">' + esc(t('This removes your profile and saved addresses for good. Orders you have already placed stay with the shop. This cannot be undone.')) + '</p>' +
            '<div class="alert" data-form-msg role="alert" tabindex="-1" hidden></div>' +
            '<input class="u-sr-only" type="text" name="username" autocomplete="username" value="' + esc(me.email || '') + '" tabindex="-1" aria-hidden="true" readonly>' +
            '<div class="form-field"><label for="' + id + '-delete-pass">' + esc(t('Current password')) + '</label>' +
            '<div class="input-group"><input class="input" id="' + id + '-delete-pass" name="password" type="password" autocomplete="current-password" data-rules="required" data-msg-required="' +
            esc(t('Please enter your password')) + '">' + pwToggle(id + '-delete-pass') + '</div>' +
            '<p class="form-hint">' + esc(t('Type your current password to confirm.')) + '</p></div>' +
            '<div class="form-actions"><button type="submit" class="btn btn--danger" aria-describedby="' + id + '-delete-hint">' +
            icon('trash', 16) + '<span>' + esc(t('Delete my account')) + '</span></button></div>' +
            '</form>';
        } else {
          html += '<p>' + esc(t('Accounts cannot be deleted from this page yet. Please contact us and we will remove your account and data for you.')) + '</p>';
        }
        html += '</div></section>';
      }

      box.innerHTML = html;
      fillProfile();

      /* -- details form -- */
      const profileForm = qs('[data-profile-form]', box);
      Shop.forms.bind(profileForm, function (data, form) {
        const msg = qs('[data-form-msg]', form);
        formMessage(msg, '', '');
        return Shop.auth.updateProfile({ name: data.name, email: data.email, phone: data.phone }).then(function (result) {
          if (!result || !result.ok) {
            const text = (result && result.error) || t('Your details could not be saved. Please try again.');
            // "Another account already uses this email" belongs under the email field.
            if (text === t('Another account already uses this email.')) {
              const field = qs('[name="email"]', form);
              Shop.forms.setError(field, text);
              field.focus();
            } else {
              formMessage(msg, 'error', text);
              msg.focus();
            }
            return;
          }
          toast(t('Your details are saved'), { type: 'success' });
        });
      });

      /* -- password form -- */
      const passForm = qs('[data-password-form]', box);
      Shop.forms.bind(passForm, function (data, form) {
        const msg = qs('[data-form-msg]', form);
        formMessage(msg, '', '');
        return Shop.auth.changePassword(data.current, data.next).then(function (result) {
          const current = qs('[name="current"]', form);
          if (!result || !result.ok) {
            const text = (result && result.error) || t('Your password could not be changed. Please try again.');
            if (text === t('Your current password is not correct.')) {
              current.value = '';
              Shop.forms.setError(current, text);
              current.focus();
            } else if (text === t('The new password must be different from the current one.')) {
              const next = qs('[name="next"]', form);
              Shop.forms.setError(next, text);
              next.focus();
            } else {
              formMessage(msg, 'error', text);
              msg.focus();
            }
            return;
          }
          // Never keep what was typed.
          qsa('input[type="password"], input[data-was-password]', form).forEach(function (input) { input.value = ''; });
          Shop.forms.clearErrors(form);
          toast(t('Your password is changed'), { type: 'success' });
        });
      });

      /* -- delete my account: password, then "are you sure", then gone -- */
      const deleteForm = qs('[data-delete-form]', box);
      if (deleteForm) {
        Shop.forms.bind(deleteForm, function (data, form) {
          const msg = qs('[data-form-msg]', form);
          const field = qs('[name="password"]', form);
          const password = field.value;                       // as typed: a password may start or end with a space
          formMessage(msg, '', '');
          return Shop.ui.confirm(t('Delete your account for good? This cannot be undone.'), {
            title: t('Delete account'), confirmLabel: t('Delete my account'), danger: true
          }).then(function (yes) {
            if (!yes) return null;
            leaving = true;                                   // the "signed out" event must not send us to the sign-in page
            return Shop.auth.deleteAccount(password).then(function (result) {
              field.value = '';                               // never keep what was typed
              if (field.hasAttribute('data-was-password')) { field.type = 'password'; field.removeAttribute('data-was-password'); }
              if (!result || !result.ok) {
                leaving = false;
                const text = (result && result.error) || t('Your account could not be deleted. Please contact us.');
                if (result && (result.code === 'wrong_password' || result.code === 'password_required')) {
                  Shop.forms.setError(field, text);
                  field.focus();
                } else {
                  formMessage(msg, 'error', text);
                  msg.focus();
                }
                return null;
              }
              toast(t('Your account was deleted.'), { type: 'success' });
              return new Promise(function () {                // keeps the button busy until the home page opens
                setTimeout(function () { location.href = url('index.html'); }, 1200);
              });
            });
          });
        });
      }
    }

    /* Puts the saved name / email / phone into the details form. */
    function fillProfile() {
      const me = Shop.auth.user();
      const form = qs('[data-profile-form]', root);
      if (!me || !form) return;
      Shop.forms.fill(form, { name: me.name, email: me.email, phone: me.phone });
      const username = qs('[data-password-form] [name="username"]', root);
      if (username) username.value = me.email || '';
      // the newsletter line names the email, so it follows a changed address
      const hint = qs('[data-news-hint]', root);
      if (hint) hint.textContent = t('News and offers by email, to {email}.', { email: me.email || '' });
      const news = qs('[data-pref-newsletter]', root);
      if (news && Shop.newsletter && !news.disabled) news.checked = Shop.newsletter.isSubscribed(me.email);
    }

    function downloadData() {
      const me = Shop.auth.user();
      if (!me) return;
      const data = {
        exportedAt: new Date().toISOString(),
        shop: (Shop.config.store && Shop.config.store.name) || '',
        profile: me,
        addresses: Shop.auth.addresses(),
        orders: Shop.orders.list(),
        wishlist: Shop.wishlist ? Shop.wishlist.ids() : [],
        newsletter: Shop.newsletter ? Shop.newsletter.isSubscribed(me.email) : false
      };
      const name = slugify((Shop.config.store && Shop.config.store.name) || 'shop') || 'shop';
      Shop.util.download(name + '-my-data.json', JSON.stringify(data, null, 2), 'application/json');
      toast(t('Your data file is being downloaded'), { type: 'success' });
    }

    /* ---- clicks and changes (one listener for the whole page) -------------------------- */
    root.addEventListener('click', function (e) {
      const hit = (attr) => { const el = e.target.closest('[' + attr + ']'); return el && root.contains(el) && !el.disabled ? el : null; };
      let el;

      if ((el = hit('data-account-logout'))) {
        leaving = true;
        Shop.ui.loading(el, true);
        const home = function () { location.href = url('index.html'); };
        Shop.auth.logout().then(home, home);
        return;
      }
      if ((el = hit('data-order-filter'))) {
        statusFilter = el.getAttribute('data-order-filter');
        shown = PAGE_SIZE;
        renderOrders();
        const again = qs('[data-order-filter="' + statusFilter + '"]', root);
        if (again) again.focus();
        return;
      }
      if ((el = hit('data-orders-more'))) {
        const before = shown;
        shown += PAGE_SIZE;
        renderOrders();
        const row = qsa('.orders-table tbody tr', root)[before];
        const link = row ? qs('a', row) : null;
        if (link) link.focus();
        return;
      }
      if ((el = hit('data-reorder'))) { reorder(el.getAttribute('data-reorder')); return; }
      if ((el = hit('data-address-add'))) { openAddressForm(null); return; }
      if ((el = hit('data-address-edit'))) {
        const address = Shop.auth.addresses().find((a) => a.id === el.getAttribute('data-address-edit'));
        if (address) openAddressForm(address);
        return;
      }
      if ((el = hit('data-address-delete'))) { deleteAddress(el.getAttribute('data-address-delete')); return; }
      if ((el = hit('data-address-default'))) {
        const id = el.getAttribute('data-address-default');
        if (Shop.auth.setDefaultAddress(id)) {
          renderAddresses('[data-address-edit="' + id.replace(/["\\]/g, '') + '"]');
          toast(t('Default address changed'), { type: 'success' });
        }
        return;
      }
      if ((el = hit('data-password-toggle'))) {
        const input = document.getElementById(el.getAttribute('data-password-toggle'));
        if (!input) return;
        const show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        if (show) input.setAttribute('data-was-password', ''); else input.removeAttribute('data-was-password');
        el.innerHTML = icon(show ? 'eye-off' : 'eye', 20);
        el.setAttribute('aria-pressed', show ? 'true' : 'false');
        el.setAttribute('aria-label', show ? t('Hide password') : t('Show password'));
        return;
      }
      if ((el = hit('data-pref-mode'))) {
        Shop.theme.setMode(el.getAttribute('data-pref-mode'));
        qsa('[data-pref-mode]', root).forEach(function (b) {
          b.setAttribute('aria-pressed', b.getAttribute('data-pref-mode') === Shop.theme.mode() ? 'true' : 'false');
        });
        return;
      }
      if ((el = hit('data-download-data'))) { downloadData(); }
    });

    root.addEventListener('change', function (e) {
      const target = e.target;
      // Language and currency change wording and prices everywhere: save, then reload (like the header does).
      if (target.matches('[data-pref-lang]')) { if (Shop.i18n.setLang(target.value)) location.reload(); return; }
      if (target.matches('[data-pref-currency]')) { if (Shop.money.set(target.value)) location.reload(); return; }
      if (target.matches('[data-pref-newsletter]')) {
        const me = Shop.auth.user();
        if (!me) return;
        if (target.checked) {
          target.disabled = true;
          Shop.newsletter.subscribe(me.email).then(function (result) {
            target.disabled = false;
            target.checked = !!(result && result.ok);
            toast(result && result.ok ? t('You are on the newsletter list') : ((result && result.message) || t('We could not sign you up. Please try again.')),
              { type: result && result.ok ? 'success' : 'error' });
          });
        } else {
          Shop.newsletter.unsubscribe(me.email);
          toast(t('You are off the newsletter list'), { type: 'info' });
        }
      }
    });

    /* ---- tabs: arrow keys up/down in the side menu, and focus after a jump -------------- */
    tabsRoot.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      const tab = e.target.closest('[role="tab"]');
      if (!tab) return;
      const tabs = qsa('[role="tab"]', tabsRoot);
      const next = tabs[(tabs.indexOf(tab) + (e.key === 'ArrowDown' ? 1 : -1) + tabs.length) % tabs.length];
      if (!next) return;
      e.preventDefault();
      next.click();
      next.focus();
    });
    // A link such as "All orders" switches the section: move the keyboard focus to the new section's heading.
    tabsRoot.addEventListener('tabs:change', function (e) {
      const active = document.activeElement;
      if (active && active.closest && active.closest('[role="tab"]')) return;
      const heading = e.detail && e.detail.panel ? qs('.account-panel__title', e.detail.panel) : null;
      if (heading) { try { heading.focus({ preventScroll: true }); } catch (err) { heading.focus(); } }
    });

    /* ---- keep the page fresh --------------------------------------------------------------- */
    Shop.on('auth:change', function (detail) {
      if (!Shop.auth.user()) {                      // signed out (maybe in another tab)
        if (!leaving) Shop.auth.requireLogin();
        return;
      }
      const action = detail && detail.action;
      renderHead();
      renderOverview();
      if (action === 'addresses') renderAddresses();
      // The details form is only refilled when the account changed somewhere else, never while typing.
      if (action === 'sync' || action === 'update') fillProfile();
    });
    Shop.on('orders:change', function () { renderCounts(); renderOverview(); renderOrders(); });
    Shop.on('storage:orders', function (e) { if (e && e.source === 'remote') { renderCounts(); renderOverview(); renderOrders(); } });
    Shop.on('wishlist:change', function () { renderCounts(); renderOverview(); });
    Shop.on('newsletter:change', function () {
      const me = Shop.auth.user();
      const box = qs('[data-pref-newsletter]', root);
      if (me && box && !box.disabled) box.checked = Shop.newsletter.isSubscribed(me.email);
    });
    Shop.on('theme:change', function () {
      qsa('[data-pref-mode]', root).forEach(function (b) {
        b.setAttribute('aria-pressed', b.getAttribute('data-pref-mode') === Shop.theme.mode() ? 'true' : 'false');
      });
    });

    /* ---- first paint -------------------------------------------------------------------------- */
    renderHead();
    renderCounts();
    renderOverview();
    renderOrders();
    renderAddresses();
    renderProfile();
    root.hidden = false;
  });
})();

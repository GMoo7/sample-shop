/* ==========================================================================
   ADMIN > CUSTOMERS  (admin/customers.html)
   Four lists about the people who use the shop:
     People       accounts and guests, with how much they ordered
     Newsletter   email addresses from the newsletter form
     Messages     what was sent with the contact form (kept under "messages")
     Reviews      product reviews written by visitors

   Passwords are never shown here (the shop only keeps a scrambled form).
   Out of the box all of this lives in the browser where it was typed in; a
   real shop sends it to a server (see docs/GOING-LIVE.md).

   Safe to change: PAGE_SIZE and the wording.
   ========================================================================== */
(function () {
  'use strict';

  const A = Shop.admin;
  const { esc, qs } = Shop.util;
  const t = A.t;
  const icon = A.icon;

  const PAGE_SIZE = 20;
  let box = null;
  let people = null;
  let subs = null;

  A.page({ title: t('Customers'), render: render });

  const readList = (key) => { const v = Shop.store.get(key, []); return Array.isArray(v) ? v.filter(Boolean) : []; };

  function render(container) {
    box = container;
    box.innerHTML =
      '<div class="tabs" data-tabs>' +
        '<div class="tabs__list" role="tablist" aria-label="' + esc(t('Customer lists')) + '">' +
          '<button class="tabs__tab" role="tab" data-tab="people">' + esc(t('People')) + '</button>' +
          '<button class="tabs__tab" role="tab" data-tab="newsletter">' + esc(t('Newsletter')) + ' <span class="badge" data-count="newsletter"></span></button>' +
          '<button class="tabs__tab" role="tab" data-tab="messages">' + esc(t('Messages')) + ' <span class="badge badge--info" data-count="messages"></span></button>' +
          '<button class="tabs__tab" role="tab" data-tab="reviews">' + esc(t('Reviews')) + ' <span class="badge" data-count="reviews"></span></button>' +
        '</div>' +
        '<div class="tabs__panel" role="tabpanel"><div class="admin-page" data-people></div></div>' +
        '<div class="tabs__panel" role="tabpanel"><div class="admin-page" data-newsletter></div></div>' +
        '<div class="tabs__panel" role="tabpanel"><div class="admin-page" data-messages></div></div>' +
        '<div class="tabs__panel" role="tabpanel"><div class="admin-page" data-reviews></div></div>' +
      '</div>';
    Shop.ui.init(box);

    drawPeople();
    drawNewsletter();
    drawMessages();
    drawReviews();
    counts();

    box.addEventListener('click', onClick);
    box.addEventListener('change', function (e) { if (e.target.matches('[data-unread-only]')) drawMessages(); });

    Shop.on('orders:change', function () { people.refresh(); });
    Shop.on('storage:users', function () { people.refresh(); });
    Shop.on('storage:newsletter', function () { subs.refresh(); counts(); });
    Shop.on('storage:messages', function () { drawMessages(); counts(); });
    Shop.on('storage:reviews', function () { drawReviews(); counts(); });

    const tab = Shop.util.param('tab');
    if (tab) { const btn = qs('.tabs__tab[data-tab="' + tab.replace(/[^a-z]/g, '') + '"]', box); if (btn) btn.click(); }
  }

  function counts() {
    const set = (name, n, hideZero) => {
      const el = qs('[data-count="' + name + '"]', box);
      if (!el) return;
      el.textContent = String(n);
      el.hidden = hideZero && !n;
    };
    set('newsletter', Shop.newsletter.list().length, true);
    set('messages', readList('messages').filter((m) => !m.read).length, true);
    set('reviews', readList('reviews').length, true);
  }

  /* ---- people --------------------------------------------------------------------- */

  function drawPeople() {
    const holder = qs('[data-people]', box);
    holder.innerHTML =
      '<div class="admin-head"><p class="admin-head__text">' + esc(t('Everyone with an account, plus guests who placed an order without one. "Spent" leaves out cancelled and refunded orders.')) + '</p>' +
      '<div class="admin-head__actions"><button type="button" class="btn btn--outline btn--sm" data-export="customers">' + icon('download', 16) + '<span>' + esc(t('Export customers CSV')) + '</span></button></div></div>' +
      '<div class="admin-page" data-people-table></div>';

    const typeLabel = { account: t('Account'), guest: t('Guest'), sample: t('Sample') };
    people = A.table(qs('[data-people-table]', holder), {
      label: t('People'),
      pageSize: PAGE_SIZE,
      rowId: (c) => c.id || c.email,
      rows: () => A.customers(),
      defaultSort: { key: 'spent', dir: 'desc' },
      empty: 'Nobody here yet.',
      search: { label: 'Search people', placeholder: 'Name or email', text: (c) => c.name + ' ' + c.email + ' ' + c.phone },
      filters: [{
        id: 'type', label: 'Type', type: 'select',
        options: [{ value: '', label: t('Everyone') }, { value: 'account', label: t('With an account') }, { value: 'guest', label: t('Guests') }, { value: 'sample', label: t('From sample orders') }],
        test: (c, v) => c.type === v
      }],
      columns: [
        {
          key: 'name', label: 'Name', sort: (c) => c.name,
          render: (c) => '<span class="admin-cell-main">' + esc(c.name || '-') + '</span>' + (c.admin ? '<span class="badge badge--hot">' + esc(t('Admin')) + '</span>' : '')
        },
        { key: 'email', label: 'Email', sort: true, render: (c) => '<a class="link" href="mailto:' + esc(c.email) + '">' + esc(c.email) + '</a>' },
        { key: 'type', label: 'Type', sort: true, render: (c) => '<span class="badge ' + (c.type === 'account' ? 'badge--success' : 'badge--neutral') + '">' + esc(typeLabel[c.type] || c.type) + '</span>' },
        { key: 'joined', label: 'Joined', sort: (c) => String(c.joined || ''), render: (c) => '<span class="u-nowrap">' + esc(c.joined ? A.day(c.joined) : '-') + '</span>' },
        { key: 'orders', label: 'Orders', align: 'end', sort: (c) => c.orders },
        { key: 'spent', label: 'Spent', align: 'end', sort: (c) => c.spent, render: (c) => '<span class="u-nowrap">' + esc(A.money(c.spent)) + '</span>' },
        { key: 'lastOrder', label: 'Last order', sort: (c) => String(c.lastOrder || ''), render: (c) => '<span class="u-nowrap">' + esc(c.lastOrder ? A.day(c.lastOrder) : '-') + '</span>' }
      ]
    });
  }

  /* ---- newsletter ------------------------------------------------------------------ */

  function drawNewsletter() {
    const holder = qs('[data-newsletter]', box);
    holder.innerHTML =
      '<div class="admin-head"><p class="admin-head__text">' + esc(t('Email addresses typed into the newsletter form in this browser. Export them and add them to your mailing service.')) + '</p>' +
      '<div class="admin-head__actions"><button type="button" class="btn btn--outline btn--sm" data-export="subscribers">' + icon('download', 16) + '<span>' + esc(t('Export subscribers CSV')) + '</span></button></div></div>' +
      '<div class="admin-page" data-subs-table></div>';

    subs = A.table(qs('[data-subs-table]', holder), {
      label: t('Newsletter'),
      pageSize: PAGE_SIZE,
      rowId: (s) => s.email,
      rows: () => Shop.newsletter.list(),
      empty: 'Nobody has signed up yet.',
      search: { label: 'Search subscribers', placeholder: 'Email', text: (s) => s.email },
      columns: [
        { key: 'email', label: 'Email', sort: true, render: (s) => '<a class="link" href="mailto:' + esc(s.email) + '">' + esc(s.email) + '</a>' },
        { key: 'at', label: 'Signed up', sort: (s) => String(s.at || ''), render: (s) => esc(s.at ? A.dateTime(s.at) : '-') },
        {
          key: 'actions', srLabel: 'Actions', tight: true,
          render: (s) => '<button type="button" class="admin-icon-btn admin-icon-btn--danger" data-unsub="' + esc(s.email) + '" aria-label="' +
            esc(t('Remove {email}', { email: s.email })) + '" title="' + esc(t('Remove from the list')) + '">' + icon('trash', 18) + '</button>'
        }
      ]
    });
  }

  /* ---- messages --------------------------------------------------------------------- */

  function drawMessages() {
    const holder = qs('[data-messages]', box);
    const onlyUnread = !!(qs('[data-unread-only]', holder) || {}).checked;
    const all = readList('messages').slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
    const unread = all.filter((m) => !m.read).length;
    const list = onlyUnread ? all.filter((m) => !m.read) : all;

    let html =
      '<div class="admin-head"><p class="admin-head__text">' + esc(t('Messages sent with the contact form in this browser, newest first. "Reply" opens your email program.')) + '</p>' +
      '<div class="admin-head__actions">' +
        '<label class="checkbox"><input type="checkbox" data-unread-only' + (onlyUnread ? ' checked' : '') + '> ' + esc(t('Only unread ({n})', { n: unread })) + '</label>' +
        (unread ? '<button type="button" class="btn btn--outline btn--sm" data-read-all>' + icon('check', 16) + '<span>' + esc(t('Mark all as read')) + '</span></button>' : '') +
      '</div></div>';

    if (!list.length) {
      html += '<div class="card"><div class="empty-state"><div class="empty-state__icon">' + icon('mail', 32) + '</div>' +
        '<h2 class="empty-state__title">' + esc(all.length ? t('No unread messages') : t('No messages yet')) + '</h2>' +
        '<p class="empty-state__text">' + esc(t('When someone uses the contact page, the message shows up here.')) + '</p></div></div>';
    } else {
      html += '<div class="stack">' + list.map((m) => {
        const id = String(m.id);
        const subject = t('Re: {topic}', { topic: m.topic || t('your message') });
        return '<article class="admin-msg' + (m.read ? '' : ' is-unread') + '">' +
          '<div class="admin-msg__head"><strong>' + esc(m.name || t('No name')) + '</strong>' +
            (m.email ? '<a class="link" href="mailto:' + esc(m.email) + '">' + esc(m.email) + '</a>' : '') +
            (m.topic ? '<span class="badge">' + esc(m.topic) + '</span>' : '') +
            (m.order ? '<span class="badge badge--info">' + esc(t('Order {id}', { id: m.order })) + '</span>' : '') +
            (m.read ? '' : '<span class="badge badge--hot">' + esc(t('New')) + '</span>') +
            '<span class="u-muted">' + esc(A.dateTime(m.date)) + '</span>' +
            '<div class="admin-actions">' +
              (m.email ? '<a class="btn btn--outline btn--sm" href="mailto:' + esc(m.email) + '?subject=' + esc(encodeURIComponent(subject)) + '">' + esc(t('Reply')) + '</a>' : '') +
              '<button type="button" class="btn btn--ghost btn--sm" data-msg-read="' + esc(id) + '">' + esc(m.read ? t('Mark unread') : t('Mark read')) + '</button>' +
              '<button type="button" class="admin-icon-btn admin-icon-btn--danger" data-msg-del="' + esc(id) + '" aria-label="' + esc(t('Delete the message from {name}', { name: m.name || m.email || '' })) + '" title="' + esc(t('Delete')) + '">' + icon('trash', 18) + '</button>' +
            '</div></div>' +
          '<p class="admin-msg__body">' + esc(m.message || '') + '</p></article>';
      }).join('') + '</div>';
    }
    holder.innerHTML = html;
  }

  function changeMessages(fn) {
    Shop.store.set('messages', fn(readList('messages')));
  }

  /* ---- reviews ----------------------------------------------------------------------- */

  function drawReviews() {
    const holder = qs('[data-reviews]', box);
    const rows = readList('reviews').slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
    const sample = Array.isArray(Shop.data.reviews) ? Shop.data.reviews.length : 0;

    let html = '<div class="admin-head"><p class="admin-head__text">' +
      esc(t('Reviews written by visitors in this browser. Delete one if it is spam or unfair.')) +
      (sample ? ' ' + esc(t('The shop also shows {n} sample reviews: those are in data/content.js and are removed there.', { n: sample })) : '') + '</p></div>';

    if (!rows.length) {
      html += '<div class="card"><div class="empty-state"><div class="empty-state__icon">' + icon('star', 32) + '</div>' +
        '<h2 class="empty-state__title">' + esc(t('No visitor reviews yet')) + '</h2>' +
        '<p class="empty-state__text">' + esc(t('When a visitor reviews a product, it shows up here.')) + '</p></div></div>';
    } else {
      html += '<div class="stack">' + rows.map((r) => {
        const product = Shop.catalog.get(r.productId);
        return '<article class="admin-msg">' +
          '<div class="admin-msg__head">' + Shop.ui.stars(r.rating) + '<strong>' + esc(r.title || t('No title')) + '</strong>' +
            (r.verified ? '<span class="badge badge--success">' + esc(t('Bought it')) + '</span>' : '') +
            '<span class="u-muted">' + esc(t('{name} on {date}', { name: r.name || t('Someone'), date: A.day(r.date) })) + '</span>' +
            '<div class="admin-actions"><button type="button" class="admin-icon-btn admin-icon-btn--danger" data-review-del="' + esc(r.id) + '" aria-label="' +
              esc(t('Delete the review by {name}', { name: r.name || '' })) + '" title="' + esc(t('Delete')) + '">' + icon('trash', 18) + '</button></div></div>' +
          '<p class="text-sm u-muted">' + esc(t('About:')) + ' ' + (product
            ? '<a class="link" href="' + esc(Shop.util.url('product.html', { id: product.slug })) + '" target="_blank" rel="noopener">' + esc(product.name) + '</a>'
            : esc(t('a product that no longer exists'))) + '</p>' +
          '<p class="admin-msg__body">' + esc(r.body || '') + '</p></article>';
      }).join('') + '</div>';
    }
    holder.innerHTML = html;
  }

  /* ---- clicks ------------------------------------------------------------------------- */

  function onClick(e) {
    const hit = (sel) => e.target.closest(sel);
    let el;

    if ((el = hit('[data-export]'))) {
      const what = el.getAttribute('data-export');
      if (what === 'customers') Shop.util.download('customers-' + A.today() + '.csv', A.customersCSV(), 'text/csv');
      else Shop.util.download('newsletter-' + A.today() + '.csv', A.subscribersCSV(), 'text/csv');
      return;
    }
    if ((el = hit('[data-unsub]'))) {
      const email = el.getAttribute('data-unsub');
      Shop.ui.confirm(t('Remove {email} from the newsletter list?', { email: email }), { confirmLabel: t('Remove'), danger: true }).then(function (yes) {
        if (yes && Shop.newsletter.unsubscribe(email)) Shop.ui.toast(t('{email} was removed.', { email: email }), { type: 'success' });
      });
      return;
    }
    if ((el = hit('[data-msg-read]'))) {
      const id = el.getAttribute('data-msg-read');
      changeMessages((list) => list.map((m) => (String(m.id) === id ? Object.assign({}, m, { read: !m.read }) : m)));
      const again = qs('[data-msg-read="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]', box);
      if (again) again.focus();
      return;
    }
    if (hit('[data-read-all]')) {
      changeMessages((list) => list.map((m) => Object.assign({}, m, { read: true })));
      Shop.ui.toast(t('All messages are marked as read.'), { type: 'success' });
      return;
    }
    if ((el = hit('[data-msg-del]'))) {
      const id = el.getAttribute('data-msg-del');
      Shop.ui.confirm(t('Delete this message? This cannot be undone.'), { confirmLabel: t('Delete'), danger: true }).then(function (yes) {
        if (!yes) return;
        changeMessages((list) => list.filter((m) => String(m.id) !== id));
        Shop.ui.toast(t('The message was deleted.'), { type: 'success' });
      });
      return;
    }
    if ((el = hit('[data-review-del]'))) {
      const id = el.getAttribute('data-review-del');
      Shop.ui.confirm(t('Delete this review? This cannot be undone.'), { confirmLabel: t('Delete'), danger: true }).then(function (yes) {
        if (!yes) return;
        const rows = readList('reviews');
        const gone = rows.find((r) => String(r.id) === id);
        Shop.store.set('reviews', rows.filter((r) => String(r.id) !== id));
        // js/lib/reviews.js has no "remove" of its own, so tell the rest of the shop here
        Shop.emit('reviews:change', { action: 'remove', productId: gone ? gone.productId : null, review: gone || null });
        Shop.ui.toast(t('The review was deleted.'), { type: 'success' });
      });
    }
  }
})();

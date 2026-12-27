/* ==========================================================================
   FAQ PAGE  (faq.html)
   Builds the questions and answers from the "faqs" list in data/content.js,
   grouped by topic, with a search box that filters them as you type.

   Words in curly brackets inside an answer, like {standardPrice}, are filled
   in from config/store.config.js (see the list at the top of data/content.js).

   Safe to change: LINKS below (words in an answer that become a link to a
   page) and the wording inside t('...').
   The questions themselves: edit data/content.js.
   ========================================================================== */
(function () {
  'use strict';

  /* When an answer contains one of these phrases, its first use becomes a link. */
  const LINKS = {
    'Track your order': 'track-order.html',
    'My account': 'account.html',
    'Care guide': 'care-guide.html',
    'Contact us': 'contact.html',
    'contact us': 'contact.html',
    'one of our stores': 'stores.html',
    'wishlist': 'wishlist.html',
    'sign-in page': 'login.html'
  };

  /* The shop facts used in the text of this page. They come from
     config/store.config.js, so when you change the config the page follows.
     In the HTML write  <span data-fill="storeName">...</span>  to show one. */
  function vars() {
    const c = Shop.config || {};
    const s = c.store || {};
    const ship = c.shipping || {};
    const methods = Array.isArray(ship.methods) ? ship.methods : [];
    const method = (id) => methods.find((m) => m && m.id === id) || {};
    const pays = Array.isArray(c.payments) ? c.payments : [];
    const cod = pays.find((p) => p && p.id === 'cod') || {};
    const money = (n) => Shop.money.format(Number(n) || 0);
    const lower = (text) => { const v = String(text || ''); return v.charAt(0).toLowerCase() + v.slice(1); };
    const countries = Array.isArray(ship.countries) ? ship.countries : [];
    return {
      storeName: s.name || '',
      email: s.email || '',
      phone: s.phone || '',
      address: s.address || '',
      hours: s.hours || '',
      foundedYear: s.foundedYear || '',
      freeThreshold: money(ship.freeThreshold),
      standardPrice: money(method('standard').price),
      standardEta: method('standard').eta || '',
      expressPrice: money(method('express').price),
      expressEta: method('express').eta || '',
      pickupEta: lower(method('pickup').eta),
      codFee: money(cod.fee),
      returnDays: Shop.util.get(c, 'returns.days', 30),
      refundDays: Shop.util.get(c, 'returns.refundDays', 5),
      damageDays: Shop.util.get(c, 'returns.damageDays', 7),
      taxLabel: (c.tax && c.tax.label) || 'Tax',
      countries: countries.length > 1
        ? countries.slice(0, -1).join(', ') + ' ' + Shop.i18n.t('and') + ' ' + countries[countries.length - 1]
        : countries.join('')
    };
  }

  /* Puts the facts into the page: data-fill="name" (text), data-fill-href="email|phone"
     (link address) and data-icon="name" (adds an icon in front). */
  function fillPage(v) {
    const { qsa } = Shop.util;
    qsa('[data-fill]').forEach((el) => {
      const value = v[el.getAttribute('data-fill')];
      if (value != null && value !== '') el.textContent = value;
    });
    qsa('[data-fill-href]').forEach((el) => {
      const kind = el.getAttribute('data-fill-href');
      if (kind === 'email' && v.email) el.setAttribute('href', 'mailto:' + v.email);
      if (kind === 'phone' && v.phone) el.setAttribute('href', 'tel:' + v.phone.replace(/[^\d+]/g, ''));
    });
    qsa('[data-icon]').forEach((el) => {
      if (el.querySelector(':scope > .icon, :scope > .feature__icon')) return;
      const icon = Shop.icon(el.getAttribute('data-icon'), 22);
      el.insertAdjacentHTML('afterbegin', el.classList.contains('feature') ? '<span class="feature__icon">' + icon + '</span>' : icon);
    });
  }

  Shop.ready(function () {
    const { esc, qs, qsa, param, url, slugify, debounce, fill, setParams } = Shop.util;
    const t = Shop.i18n.t;
    const v = vars();
    fillPage(v);

    /* ---- Read the questions, fill in the shop facts, group them ----------- */
    const faqs = (Array.isArray(Shop.data.faqs) ? Shop.data.faqs : [])
      .filter((f) => f && f.q && f.a)
      .map((f) => ({ group: f.group || t('General'), q: fill(f.q, v), a: fill(f.a, v) }));
    const groups = [];
    faqs.forEach((f) => {
      let g = groups.find((x) => x.name === f.group);
      if (!g) { g = { name: f.group, id: 'faq-' + (slugify(f.group) || groups.length + 1), items: [] }; groups.push(g); }
      g.items.push(f);
    });

    Shop.seo.set({
      title: t('Questions and answers'),
      description: t('Answers to common questions about orders, delivery, returns, payment and your account at {storeName}.', v),
      jsonLd: faqs.length ? {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: faqs.map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a }
        }))
      } : undefined
    });

    const crumbs = qs('[data-breadcrumbs]');
    if (crumbs) {
      crumbs.innerHTML = Shop.components.breadcrumbs([
        { label: t('Home'), href: url('index.html') },
        { label: t('Questions and answers') }
      ]);
    }

    /* ---- Answers: plain text, with a few phrases turned into links -------- */
    const reEscape = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const phrases = Object.keys(LINKS).sort((a, b) => b.length - a.length);
    const linkPattern = phrases.length ? new RegExp('(' + phrases.map((p) => reEscape(esc(p))).join('|') + ')', 'g') : null;
    function answerHtml(text) {
      const safe = esc(text);
      if (!linkPattern) return safe;
      const used = {};
      return safe.replace(linkPattern, (match) => {
        const phrase = phrases.find((p) => esc(p) === match);
        if (!phrase || used[LINKS[phrase]]) return match;
        used[LINKS[phrase]] = true;
        return '<a class="link" href="' + esc(url(LINKS[phrase])) + '">' + match + '</a>';
      });
    }

    /* ---- Build the page ---------------------------------------------------- */
    const list = qs('[data-faq-list]');
    const topics = qs('[data-faq-topics]');
    const emptyBox = qs('[data-faq-empty]');
    const count = qs('[data-faq-count]');
    const input = qs('#faq-search');
    if (!list) return;

    if (!faqs.length) {
      list.innerHTML = Shop.components.emptyState({
        icon: 'help',
        title: t('No questions here yet'),
        text: t('If you have one, we are happy to answer it.'),
        ctaLabel: t('Contact us'),
        ctaHref: url('contact.html')
      });
      const searchForm = qs('[data-faq-search]');
      if (searchForm) searchForm.hidden = true;
      return;
    }

    if (topics) {
      topics.innerHTML = groups.map((g) =>
        '<li data-topic="' + esc(g.id) + '"><a class="chip" href="#' + esc(g.id) + '">' + esc(g.name) +
        ' <span class="text-muted" aria-hidden="true">' + g.items.length + '</span></a></li>'
      ).join('');
    }

    list.innerHTML = groups.map((g) =>
      '<section class="faq-group" id="' + esc(g.id) + '" aria-labelledby="' + esc(g.id) + '-title">' +
        '<h2 class="faq-group__title" id="' + esc(g.id) + '-title">' + esc(g.name) + '</h2>' +
        '<div class="accordion" data-accordion>' +
          g.items.map((f) =>
            '<div class="accordion__item" data-faq-item>' +
              '<button class="accordion__trigger" type="button"><span data-faq-q>' + esc(f.q) + '</span></button>' +
              '<div class="accordion__panel"><p>' + answerHtml(f.a) + '</p></div>' +
            '</div>'
          ).join('') +
        '</div>' +
      '</section>'
    ).join('');
    Shop.ui.init(list);

    // Each row remembers its own question and answer for the search.
    const rows = [];
    qsa('.faq-group', list).forEach((section, gi) => {
      qsa('[data-faq-item]', section).forEach((el, i) => {
        const f = groups[gi].items[i];
        rows.push({ el: el, section: section, label: qs('[data-faq-q]', el), q: f.q, text: (f.q + ' ' + f.a + ' ' + f.group).toLowerCase() });
      });
    });

    /* ---- Search ------------------------------------------------------------ */
    function mark(text, terms) {
      if (!terms.length) return esc(text);
      const pattern = new RegExp('(' + terms.map(reEscape).join('|') + ')', 'gi');
      return String(text).split(pattern).map((part, i) => (i % 2 ? '<mark>' + esc(part) + '</mark>' : esc(part))).join('');
    }

    function filter(query) {
      const terms = String(query || '').toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8);
      let shown = 0;
      rows.forEach((row) => {
        const match = terms.every((term) => row.text.indexOf(term) >= 0);
        row.el.hidden = !match;
        row.label.innerHTML = mark(row.q, terms);
        if (match) shown++;
      });
      qsa('.faq-group', list).forEach((section) => {
        const any = rows.some((row) => row.section === section && !row.el.hidden);
        section.hidden = !any;
        const chip = topics ? qs('[data-topic="' + section.id + '"]', topics) : null;
        if (chip) chip.hidden = !any;
      });
      if (emptyBox) emptyBox.hidden = shown > 0;
      if (count) {
        count.textContent = !terms.length ? ''
          : shown === 0 ? t('No questions match "{query}".', { query: query.trim() })
          : shown === 1 ? t('1 question matches "{query}".', { query: query.trim() })
          : t('{n} questions match "{query}".', { n: shown, query: query.trim() });
      }
    }

    if (input) {
      const start = String(param('q') || '').slice(0, 80);
      if (start) input.value = start;
      const remember = debounce(() => setParams({ q: input.value.trim() || null }, { replace: true }), 400);
      input.addEventListener('input', () => { filter(input.value); remember(); });
      // The search box clears itself on Escape in most browsers; keep the list in step.
      input.addEventListener('search', () => filter(input.value));
      const form = qs('[data-faq-search]');
      if (form) form.addEventListener('submit', (e) => { e.preventDefault(); filter(input.value); });
      if (start) filter(start);
    }

    const clear = qs('[data-faq-clear]');
    if (clear) {
      clear.addEventListener('click', () => {
        if (input) { input.value = ''; input.focus(); }
        filter('');
        setParams({ q: null }, { replace: true });
      });
    }

    /* A link such as faq.html#faq-returns: the group exists only now, so jump to it by hand. */
    if (location.hash.length > 1) {
      let target = null;
      try { target = document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch (e) { target = null; }
      if (target && list.contains(target)) target.scrollIntoView();
    }
  });
})();

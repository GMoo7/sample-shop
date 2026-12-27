/* ==========================================================================
   CAREERS  (careers.html)
   Shows the "jobs" list from data/content.js as a list you can open and close.
   Each job has an "Apply by email" button that opens the visitor's email
   program with your address and the job title filled in. With no jobs in the
   list, a friendly message is shown instead.

   Safe to change: APPLY_BODY (the text placed in the email) and the wording
   inside t('...').
   The jobs: edit data/content.js (jobs). Your email: config/store.config.js.
   ========================================================================== */
(function () {
  'use strict';

  /* The text placed in the email when someone clicks "Apply by email".
     {title} is the job, {storeName} is your shop. */
  const APPLY_BODY = 'Hello {storeName} team,\n\nI would like to apply for the {title} role.\n\n(Tell us a little about yourself and attach your CV.)\n\nThank you,\n';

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
    const { esc, qs, url, slugify } = Shop.util;
    const t = Shop.i18n.t;
    const icon = Shop.icon;
    const v = vars();
    fillPage(v);

    Shop.seo.set({
      title: t('Careers'),
      description: t('Work at {storeName}: what it is like here, what we offer and the jobs that are open now.', v)
    });

    const crumbs = qs('[data-breadcrumbs]');
    if (crumbs) {
      crumbs.innerHTML = Shop.components.breadcrumbs([
        { label: t('Home'), href: url('index.html') },
        { label: t('Careers') }
      ]);
    }

    /* An email link with the subject and text filled in.
       Without an email address in the settings it falls back to the contact page. */
    function mailto(subject, body) {
      if (!v.email) return url('contact.html');
      return 'mailto:' + v.email + '?subject=' + encodeURIComponent(subject) + (body ? '&body=' + encodeURIComponent(body) : '');
    }

    const open = qs('[data-open-application]');
    if (open) open.setAttribute('href', mailto(t('Open application'), ''));

    const jobs = (Array.isArray(Shop.data.jobs) ? Shop.data.jobs : []).filter((j) => j && j.title);
    const box = qs('[data-jobs]');
    if (!box) return;

    if (!jobs.length) {
      const intro = qs('[data-jobs-intro]');
      if (intro) intro.hidden = true;
      box.innerHTML = Shop.components.emptyState({
        icon: 'users',
        title: t('No open roles right now'),
        text: t('We are not hiring at the moment, but we are always happy to hear from good people. Send us a few lines and we will keep your details for later.'),
        ctaLabel: t('Write to us'),
        ctaHref: mailto(t('Open application'), '')
      });
      return;
    }

    box.innerHTML = '<div class="accordion" data-accordion="single">' + jobs.map((job, i) => {
      const id = 'job-' + (slugify(job.title) || i + 1);
      const meta = [job.team, job.location, job.type].filter(Boolean);
      const apply = mailto(
        t('Application: {title}', { title: job.title }),
        t(APPLY_BODY, { title: job.title, storeName: v.storeName })
      );
      return '<div class="accordion__item' + (i === 0 ? ' is-open' : '') + '" id="' + esc(id) + '">' +
        '<button class="accordion__trigger" type="button">' +
          '<span class="job__trigger-text"><span class="job__title">' + esc(job.title) + '</span>' +
          (meta.length ? '<span class="job__meta">' + meta.map((m) => '<span>' + esc(m) + '</span>').join('<span aria-hidden="true">&middot;</span>') + '</span>' : '') +
          '</span>' +
        '</button>' +
        '<div class="accordion__panel"><div class="job__body">' +
          (job.summary ? '<p>' + esc(job.summary) + '</p>' : '') +
          (Array.isArray(job.points) && job.points.length ? '<ul class="check-list">' + job.points.map((p) => '<li>' + esc(p) + '</li>').join('') + '</ul>' : '') +
          '<p><a class="btn btn--primary btn--sm" href="' + esc(apply) + '">' + icon('mail', 16) + '<span>' + esc(t('Apply by email')) + '</span></a></p>' +
          (v.email ? '<p class="text-muted text-sm">' + esc(t('Or write to {email} with "{title}" in the subject line.', { email: v.email, title: job.title })) + '</p>' : '') +
        '</div></div></div>';
    }).join('') + '</div>';

    // Opened with a section in the address (careers.html#open-roles): go there again
    // now that the header and the rest of the page are in place.
    if (window.location.hash.length > 1) {
      const target = document.getElementById(window.location.hash.slice(1));
      if (target) setTimeout(() => target.scrollIntoView(), 50);
    }
  });
})();

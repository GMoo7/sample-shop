/* ==========================================================================
   CONTACT PAGE  (contact.html)
   Shows your contact details, checks the form and sends the message.

   WHERE DO MESSAGES GO?
   Out of the box nothing leaves the visitor's browser: each message is saved
   in the browser under the storage key "messages" (newest first), which is
   enough to try the form. To really receive messages, either
     - set backend.mode to 'rest' in config/store.config.js and give
       'contact.send' an address on your server, or
     - plug in a few lines of your own:  Shop.backend.on('contact.send', fn)
   (see js/lib/backend.js). What is sent:
     { ref, date, name, email, order, topic, topicLabel, message, consent }

   Links that fill the form in for the visitor:
     contact.html?order=NK-10001     order number, topic and first words of the message
     contact.html?topic=returns      just the topic (the value of an <option>)

   Safe to change: KEEP_MESSAGES and the wording inside t('...').
   The form fields and topics: edit contact.html.
   ========================================================================== */
(function () {
  'use strict';

  const KEEP_MESSAGES = 200;      // how many messages the browser-only version remembers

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

  /* A short reference the visitor can quote, e.g. MSG-K3F9QZ */
  function makeRef() {
    const stamp = Date.now().toString(36).slice(-4);
    const extra = Math.random().toString(36).slice(2, 4).padEnd(2, '0');
    return 'MSG-' + (stamp + extra).toUpperCase();
  }

  /* The browser-only way of "sending": remember the message, newest first. */
  function saveInBrowser(message) {
    Shop.store.update('messages', (list) => {
      const old = Array.isArray(list) ? list : [];
      return [Object.assign({ id: message.ref, read: false }, message)].concat(old).slice(0, KEEP_MESSAGES);
    }, []);
    return { ok: true, ref: message.ref };
  }

  Shop.ready(function () {
    const { esc, qs, param, url } = Shop.util;
    const t = Shop.i18n.t;
    const v = vars();
    fillPage(v);

    Shop.seo.set({
      title: t('Contact us'),
      description: t('Questions about a product, an order or a return? Send {storeName} a message, call or email.', v)
    });

    const crumbs = qs('[data-breadcrumbs]');
    if (crumbs) {
      crumbs.innerHTML = Shop.components.breadcrumbs([
        { label: t('Home'), href: url('index.html') },
        { label: t('Contact us') }
      ]);
    }

    /* ---- Pins on the little map (one per store in data/content.js) -------- */
    const pins = qs('[data-map-pins]');
    const stores = Array.isArray(Shop.data.stores) ? Shop.data.stores : [];
    if (pins) {
      pins.innerHTML = stores.map((s, i) =>
        '<span class="map-pin" style="left:' + Shop.util.clamp(Number(s.mapX) || 0, 4, 96) + '%;top:' +
        Shop.util.clamp(Number(s.mapY) || 0, 14, 98) + '%">' + (i + 1) + '</span>'
      ).join('');
    }

    /* ---- The form ---------------------------------------------------------- */
    const form = qs('[data-contact-form]');
    if (!form) return;
    const done = qs('[data-contact-done]');
    const errorBox = qs('[data-contact-error]');
    const topic = form.elements.topic;
    const hasTopic = (value) => !!topic && Array.from(topic.options).some((o) => o.value === value);

    // Signed-in visitors do not have to type their name and email again.
    const user = Shop.auth && Shop.auth.user ? Shop.auth.user() : null;
    if (user) {
      if (form.elements.name && !form.elements.name.value) form.elements.name.value = user.name || '';
      if (form.elements.email && !form.elements.email.value) form.elements.email.value = user.email || '';
    }

    // contact.html?order=NK-10001  and  contact.html?topic=returns
    const order = String(param('order') || '').trim().slice(0, 40);
    const wantedTopic = String(param('topic') || '').trim();
    if (order) {
      if (form.elements.order) form.elements.order.value = order;
      if (hasTopic('order')) topic.value = 'order';
      if (form.elements.message && !form.elements.message.value) {
        form.elements.message.value = t('About order {order}: ', { order: order });
      }
    }
    if (wantedTopic && hasTopic(wantedTopic)) topic.value = wantedTopic;

    function showError(err) {
      if (!errorBox) return;
      const reason = err && err.message ? String(err.message) : '';
      errorBox.innerHTML = '<strong class="alert__title">' + esc(t('Your message was not sent')) + '</strong>' +
        '<p>' + esc(reason || t('Something went wrong on the way. Please try again in a moment.')) + '</p>' +
        (v.email ? '<p>' + esc(t('You can also email us at {email}.', v)) + '</p>' : '');
      errorBox.hidden = false;
      errorBox.scrollIntoView({ block: 'nearest' });
    }

    function showDone(ref, email) {
      const refEl = qs('[data-contact-done-ref]', done);
      const emailEl = qs('[data-contact-done-email]', done);
      if (refEl) refEl.textContent = ref;
      if (emailEl && email) emailEl.textContent = email;
      form.hidden = true;
      const formTitle = form.parentElement.querySelector('.card__title');
      if (formTitle) formTitle.hidden = true;
      done.hidden = false;
      const title = qs('[data-contact-done-title]', done);
      if (title) title.focus();
      done.scrollIntoView({ block: 'center' });
      Shop.ui.toast(t('Message sent. Thank you!'), { type: 'success' });
    }

    Shop.forms.bind(form, function (data) {
      if (errorBox) errorBox.hidden = true;
      const chosen = topic && topic.selectedOptions[0];
      const message = {
        ref: makeRef(),
        date: new Date().toISOString(),
        name: data.name,
        email: data.email,
        order: data.order || '',
        topic: data.topic,
        topicLabel: chosen ? chosen.textContent.trim() : '',
        message: data.message,
        consent: data.consent === true
      };
      return Shop.backend.call('contact.send', message, saveInBrowser).then((answer) => {
        if (answer && answer.ok === false) throw new Error(answer.message || answer.error || '');
        showDone((answer && answer.ref) || message.ref, message.email);
      }).catch(showError);
    });

    // "Send another message": bring the empty form back.
    const again = qs('[data-contact-again]');
    if (again) {
      again.addEventListener('click', function () {
        const keep = { name: form.elements.name.value, email: form.elements.email.value };
        form.reset();
        Shop.forms.clearErrors(form);
        form.elements.name.value = keep.name;
        form.elements.email.value = keep.email;
        done.hidden = true;
        form.hidden = false;
        const formTitle = form.parentElement.querySelector('.card__title');
        if (formTitle) formTitle.hidden = false;
        if (topic) topic.focus();
      });
    }
  });
})();

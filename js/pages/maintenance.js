/* ==========================================================================
   "BACK SOON" PAGE  (maintenance.html)
   The text and the countdown date are set in maintenance.html (read the notes
   at the top of that file). This script fills in the shop name and contact
   details from config/store.config.js and runs the "Notify me" form, which
   adds the email address to your newsletter list.

   Safe to change: the wording inside t('...').
   ========================================================================== */
(function () {
  'use strict';

  Shop.ready(function () {
    const { qs, qsa } = Shop.util;
    const t = Shop.i18n.t;
    const store = Shop.config.store || {};
    const facts = {
      storeName: store.name || '',
      email: store.email || '',
      phone: store.phone || ''
    };

    // <span data-fill="storeName"> shows the value; data-fill-href makes the link work.
    qsa('[data-fill]').forEach((el) => {
      const value = facts[el.getAttribute('data-fill')];
      if (value) el.textContent = value;
    });
    qsa('[data-fill-href]').forEach((el) => {
      const kind = el.getAttribute('data-fill-href');
      if (kind === 'email' && facts.email) el.setAttribute('href', 'mailto:' + facts.email);
      if (kind === 'phone' && facts.phone) el.setAttribute('href', 'tel:' + facts.phone.replace(/[^\d+]/g, ''));
    });
    const phonePart = qs('[data-phone-part]');
    if (phonePart) phonePart.hidden = !facts.phone;

    Shop.seo.set({
      title: t('Back soon'),
      description: t('{storeName} is closed for a short while. We will be back soon.', facts)
    });

    /* ---- "Notify me" -------------------------------------------------------- */
    const form = qs('[data-maintenance-newsletter]');
    const status = qs('[data-maintenance-status]');
    if (!form) return;

    function say(message, ok) {
      if (!status) return;
      status.textContent = message || '';
      status.classList.toggle('is-ok', !!ok);
      status.classList.toggle('is-error', !ok && !!message);
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      const input = qs('[name="email"]', form);
      const button = qs('[type="submit"]', form);
      if (!input || !Shop.newsletter) return;
      say('');
      if (button) button.disabled = true;
      Promise.resolve(Shop.newsletter.subscribe(input.value)).then((result) => {
        if (button) button.disabled = false;
        const ok = !!(result && result.ok);
        input.setAttribute('aria-invalid', ok ? 'false' : 'true');
        if (ok) {
          input.value = '';
          say(t('Thank you. We will email you as soon as the shop is open again.'), true);
        } else {
          say((result && result.message) || t('Please enter a valid email address.'), false);
          input.focus();
        }
      });
    });
  });
})();

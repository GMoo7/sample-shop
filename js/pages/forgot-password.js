/* ==========================================================================
   FORGOT PASSWORD PAGE  (forgot-password.html)
   Asks for an email and calls Shop.auth.requestReset(). The answer on screen
   is the same whether or not that email has an account, so nobody can use
   this page to find out who is a customer.

   Out of the box the shop has no server, so no email can be sent: the page
   says so in a "demo" note while store.demoNotice is true. Once 'auth.reset'
   points at your server (config/store.config.js -> backend), the server sends
   the email and the note disappears by itself.

   Safe to change: the wording.
   ========================================================================== */
(function () {
  'use strict';

  Shop.ready(function () {
    const { esc, qs, qsa } = Shop.util;
    const t = Shop.i18n.t;

    Shop.seo.set({ title: t('Reset your password') });

    const form = qs('[data-reset-form]');
    const errorBox = qs('[data-auth-error]');
    const email = qs('#reset-email');
    const stepForm = qs('[data-reset-step="form"]');
    const stepDone = qs('[data-reset-step="done"]');
    const message = qs('[data-reset-message]');
    const note = qs('[data-demo-note]');
    if (!form || !email || !stepForm || !stepDone) return;

    /* ---- icons and the picture in the side panel --------------------------- */
    qsa('[data-icon]').forEach(function (el) {
      el.innerHTML = Shop.icon(el.getAttribute('data-icon'), Number(el.getAttribute('data-icon-size')) || 22);
    });
    const art = qs('[data-auth-art]');
    if (art) art.src = Shop.art.banner('room');

    // Signed in already (e.g. came here from the account page): fill in the email.
    const me = Shop.auth.user();
    if (me && me.email) email.value = me.email;

    function showError(text) {
      errorBox.innerHTML = Shop.icon('alert', 20) + '<p>' + esc(text) + '</p>';
      errorBox.hidden = false;
      errorBox.focus();
    }
    function hideError() {
      errorBox.hidden = true;
      errorBox.textContent = '';
    }

    Shop.forms.bind(form, function (data) {
      hideError();
      return Shop.auth.requestReset(data.email).then(function (result) {
        if (!result || !result.ok) {
          showError((result && result.error) || t('We could not send the reset link. Please try again.'));
          return;
        }
        // The same neutral sentence for every address.
        if (message) message.textContent = result.message || t('If that email has an account, a link to reset the password is on its way.');

        /* Demo only. The built-in (browser-only) version answers {ok, message, sent: false}:
           there is no temporary password or link to show, because nothing can be emailed
           without a server. So we only explain that. */
        const demo = !!(Shop.config.store && Shop.config.store.demoNotice);
        if (note) {
          if (demo && result.sent === false) {
            note.innerHTML = Shop.icon('info', 20) +
              '<p><strong>' + esc(t('Sample shop: no email was sent')) + '</strong></p>' +
              '<p>' + esc(t('This shop runs in your browser without a server, so it cannot send emails. A real shop sends the customer a link to choose a new password at this point.')) + '</p>' +
              '<p>' + esc(t('To carry on now, sign in with a sample account or create a new one.')) + '</p>';
            note.hidden = false;
          } else {
            note.hidden = true;
            note.textContent = '';
          }
        }

        stepForm.hidden = true;
        stepDone.hidden = false;
        stepDone.focus();
      });
    });

    const again = qs('[data-reset-again]');
    if (again) {
      again.addEventListener('click', function () {
        stepDone.hidden = true;
        stepForm.hidden = false;
        email.focus();
        email.select();
      });
    }
  });
})();

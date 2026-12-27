/* ==========================================================================
   SIGN IN PAGE  (login.html)
   Checks the email and password with Shop.auth.login() and then sends the
   visitor on to the page they came from (login.html?next=...) or to their
   account. Somebody who is already signed in is sent on straight away.

   Safe to change: the wording (SAMPLE_WORDS below).
   ========================================================================== */
(function () {
  'use strict';

  /* The words shown with the sample accounts. The accounts themselves (email and
     password) are read from js/lib/auth.js (Shop.auth.sampleAccounts), which makes
     them on the first visit. That list is empty when store.demoNotice is false in
     config/store.config.js or when a server handles the logins: then no hint is
     shown at all. Never put a real password in this file. */
  const SAMPLE_WORDS = {
    customer: { button: 'Fill in sample account', label: 'Customer' },
    admin: { button: 'Fill in admin account', label: 'Shop admin' }
  };

  Shop.ready(function () {
    const { esc, qs, qsa, param, url } = Shop.util;
    const t = Shop.i18n.t;
    const afterLogin = () => Shop.auth.nextUrl('account.html');      // only ever a page of this shop

    // Already signed in: nothing to do here.
    if (Shop.auth.isLoggedIn()) { location.replace(afterLogin()); return; }
    // Same when the visitor comes back to this page with the browser's Back button.
    window.addEventListener('pageshow', function (e) {
      if (e.persisted && Shop.auth.isLoggedIn()) location.replace(afterLogin());
    });

    Shop.seo.set({ title: t('Sign in') });

    const form = qs('[data-login-form]');
    const errorBox = qs('[data-auth-error]');
    const email = qs('#login-email');
    const password = qs('#login-password');
    if (!form || !email || !password) return;

    /* ---- icons and the picture in the side panel --------------------------- */
    qsa('[data-icon]').forEach(function (el) { el.innerHTML = Shop.icon(el.getAttribute('data-icon'), 22); });
    const art = qs('[data-auth-art]');
    if (art) art.src = Shop.art.banner('room');

    /* ---- keep "next" when going to the register page ----------------------- */
    const next = param('next');
    const keepNext = next && afterLogin() === (Shop.root || '') + next ? next : null;    // unsafe values are dropped
    if (keepNext) {
      qsa('[data-keep-next]').forEach(function (a) { a.setAttribute('href', url(a.getAttribute('href'), { next: keepNext })); });
    }

    /* ---- show / hide the password ------------------------------------------ */
    qsa('[data-password-toggle]').forEach(function (button) {
      const input = document.getElementById(button.getAttribute('data-password-toggle'));
      if (!input) return;
      button.setAttribute('aria-controls', input.id);
      const paint = function () {
        const shown = input.type === 'text';
        button.innerHTML = Shop.icon(shown ? 'eye-off' : 'eye', 20);
        button.setAttribute('aria-pressed', shown ? 'true' : 'false');
        button.setAttribute('aria-label', shown ? t('Hide password') : t('Show password'));
      };
      button.addEventListener('click', function () {
        input.type = input.type === 'password' ? 'text' : 'password';
        paint();
      });
      paint();
    });

    /* ---- messages ----------------------------------------------------------- */
    function showError(message) {
      errorBox.innerHTML = Shop.icon('alert', 20) + '<p>' + esc(message) + '</p>';
      errorBox.hidden = false;
    }
    function hideError() {
      errorBox.hidden = true;
      errorBox.textContent = '';
    }

    /* ---- the form ------------------------------------------------------------
       "Remember me" is for looks only: the sample accounts always stay signed in
       until "Sign out". With a real server, send data.remember along with the
       login and let the server decide how long the session lasts. */
    Shop.forms.bind(form, function (data) {
      hideError();
      return Shop.auth.login(data.email, data.password).then(function (result) {
        if (result && result.ok) {
          password.value = '';
          location.href = afterLogin();
          return;
        }
        showError((result && result.error) || t('We could not log you in. Please try again.'));
        password.value = '';
        password.focus();
      });
    });

    /* ---- sample accounts (demo only) ----------------------------------------- */
    const note = qs('[data-demo-note]');
    const SAMPLE_ACCOUNTS = (Array.isArray(Shop.auth.sampleAccounts) ? Shop.auth.sampleAccounts : []).map(function (a) {
      const words = SAMPLE_WORDS[a.role] || SAMPLE_WORDS.customer;
      return { button: words.button, label: words.label, email: a.email, password: a.password };
    });
    if (note && SAMPLE_ACCOUNTS.length) {
      note.innerHTML = Shop.icon('info', 20) +
        '<p><strong>' + esc(t('Sample accounts')) + '</strong></p>' +
        '<p>' + esc(t('This sample shop keeps accounts in your own browser. These are ready to try:')) + '</p>' +
        '<ul class="list-plain">' + SAMPLE_ACCOUNTS.map(function (a) {
          return '<li>' + esc(t(a.label)) + ': <bdi dir="ltr"><code>' + esc(a.email) + '</code> / <code>' + esc(a.password) + '</code></bdi></li>';
        }).join('') + '</ul>' +
        '<div class="auth__demo-actions">' + SAMPLE_ACCOUNTS.map(function (a, i) {
          return '<button type="button" class="btn btn--outline btn--sm" data-fill-sample="' + i + '">' + esc(t(a.button)) + '</button>';
        }).join('') + '</div>';
      note.hidden = false;
      note.addEventListener('click', function (e) {
        const button = e.target.closest('[data-fill-sample]');
        const account = button ? SAMPLE_ACCOUNTS[Number(button.getAttribute('data-fill-sample'))] : null;
        if (!account) return;
        hideError();
        Shop.forms.clearErrors(form);
        email.value = account.email;
        password.value = account.password;
        const submit = qs('button[type="submit"]', form);
        if (submit) submit.focus();
      });
    }

    // On a wide screen the cursor can start in the first field (on a phone this would pop up the keyboard).
    try {
      if (window.matchMedia('(min-width: 900px)').matches) email.focus({ preventScroll: true });
    } catch (err) { /* not important */ }
  });
})();

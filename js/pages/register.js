/* ==========================================================================
   CREATE ACCOUNT PAGE  (register.html)
   Makes a new account with Shop.auth.register(), shows how strong the chosen
   password is, optionally adds the email to the newsletter, and then sends
   the new customer on to their account (or to the page in ?next=).

   Safe to change: the wording, the tips in RULES and the COMMON list.
   The shortest password allowed is read from js/lib/auth.js (Shop.auth.minPassword);
   the "min:8" on the password field in register.html is brought in line with it.
   ========================================================================== */
(function () {
  'use strict';

  const MIN_LENGTH = (window.Shop && Shop.auth && Number(Shop.auth.minPassword)) || 8;
  /* Passwords that are far too easy to guess always count as weak. */
  const COMMON = ['password', 'password1', '12345678', '123456789', '1234567890', 'qwertyui', 'qwerty123',
    'iloveyou', 'letmein1', '11111111', '00000000', 'abc12345', 'welcome1', 'admin123'];
  /* The first tip is a must (the form refuses shorter passwords); the others make the password stronger. */
  const RULES = [
    { text: 'At least {n} characters', test: (p) => p.length >= MIN_LENGTH },
    { text: 'Tip: mix letters and numbers', test: (p) => /\p{L}/u.test(p) && /\d/.test(p) },
    { text: 'Tip: add a capital letter or a symbol', test: (p) => (/\p{Lu}/u.test(p) && /\p{Ll}/u.test(p)) || /[^\p{L}\p{N}\s]/u.test(p) }
  ];
  const LEVELS = ['', 'Weak', 'Fair', 'Good', 'Strong'];

  /* 0 = nothing typed, 1 = weak ... 4 = strong. `personal` = words the password should not contain. */
  function strength(password, personal) {
    if (!password) return 0;
    const lower = password.toLowerCase();
    let points = 0;
    if (password.length >= MIN_LENGTH) points++;
    if (password.length >= 12) points++;
    if (RULES[1].test(password)) points++;
    if (RULES[2].test(password)) points++;
    const guessable = COMMON.indexOf(lower) >= 0 || /^(.)\1+$/.test(password) ||
      (personal || []).some((word) => word.length >= 3 && lower.indexOf(word) >= 0);
    if (password.length < MIN_LENGTH || guessable) return 1;
    return Math.max(1, Math.min(4, points));
  }

  Shop.ready(function () {
    const { esc, qs, qsa, param, url } = Shop.util;
    const t = Shop.i18n.t;
    const afterRegister = () => Shop.auth.nextUrl('account.html');   // only ever a page of this shop

    // Already signed in: nothing to do here.
    if (Shop.auth.isLoggedIn()) { location.replace(afterRegister()); return; }
    window.addEventListener('pageshow', function (e) {
      if (e.persisted && Shop.auth.isLoggedIn()) location.replace(afterRegister());
    });

    Shop.seo.set({ title: t('Create an account') });

    const form = qs('[data-register-form]');
    const errorBox = qs('[data-auth-error]');
    const nameInput = qs('#reg-name');
    const emailInput = qs('#reg-email');
    const password = qs('#reg-password');
    const confirm = qs('#reg-confirm');
    if (!form || !emailInput || !password || !confirm) return;
    // The field's own length rule follows js/lib/auth.js, so the form and the library always agree.
    password.setAttribute('data-rules', String(password.getAttribute('data-rules') || '').replace(/\bmin:\d+/, 'min:' + MIN_LENGTH));

    /* ---- icons and the picture in the side panel --------------------------- */
    qsa('[data-icon]').forEach(function (el) { el.innerHTML = Shop.icon(el.getAttribute('data-icon'), 22); });
    const art = qs('[data-auth-art]');
    if (art) art.src = Shop.art.banner('room');

    /* ---- keep "next" when going to the sign-in page ------------------------- */
    const next = param('next');
    const keepNext = next && afterRegister() === (Shop.root || '') + next ? next : null;   // unsafe values are dropped
    const loginHref = url('login.html', { next: keepNext });
    qsa('[data-keep-next]').forEach(function (a) { a.setAttribute('href', loginHref); });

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

    /* ---- password strength --------------------------------------------------- */
    const meter = qs('[data-pw-meter]');
    const bar = qs('[data-pw-bar]');
    const label = qs('[data-pw-label]');
    const rulesList = qs('[data-pw-rules]');
    if (rulesList) {
      rulesList.innerHTML = RULES.map(function (rule, i) {
        return '<li class="pw-rules__item" data-pw-rule="' + i + '"><span class="pw-rules__mark" aria-hidden="true">' +
          Shop.icon('check', 12) + '</span><span>' + esc(t(rule.text, { n: MIN_LENGTH })) +
          '<span class="u-sr-only" data-pw-state></span></span></li>';
      }).join('');
    }

    function updateMeter() {
      const value = password.value;
      const personal = [emailInput.value.split('@')[0], nameInput ? nameInput.value : '']
        .join(' ').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
      const level = strength(value, personal);
      if (meter) meter.setAttribute('data-level', String(level));
      if (bar) bar.style.setProperty('--value', (level * 25) + '%');
      if (label) label.textContent = level ? t(LEVELS[level]) : '';
      qsa('[data-pw-rule]', rulesList || form).forEach(function (item) {
        const met = RULES[Number(item.getAttribute('data-pw-rule'))].test(value);
        item.classList.toggle('is-met', met);
        const state = qs('[data-pw-state]', item);
        if (state) state.textContent = met ? ' (' + t('done') + ')' : '';
      });
    }
    [password, emailInput, nameInput].forEach(function (input) { if (input) input.addEventListener('input', updateMeter); });
    updateMeter();

    /* ---- messages ----------------------------------------------------------- */
    function showError(message, withLoginLink) {
      errorBox.innerHTML = Shop.icon('alert', 20) + '<p>' + esc(message) + '</p>' +
        (withLoginLink ? '<p><a class="link" href="' + esc(loginHref) + '">' + esc(t('Sign in instead')) + '</a></p>' : '');
      errorBox.hidden = false;
    }
    function hideError() {
      errorBox.hidden = true;
      errorBox.textContent = '';
    }

    /* ---- the form ------------------------------------------------------------ */
    Shop.forms.bind(form, function (data) {
      hideError();
      return Shop.auth.register({ name: data.name, email: data.email, password: data.password }).then(function (result) {
        if (!result || !result.ok) {
          const message = (result && result.error) || t('The account could not be created. Please try again.');
          // The email is taken: say so, offer the sign-in page and put the cursor back in the email field.
          const taken = message === t('An account with this email already exists. Try logging in.');
          showError(message, taken);
          if (taken) { emailInput.focus(); emailInput.select(); }
          else { errorBox.focus(); }
          return;
        }
        password.value = '';
        confirm.value = '';
        const go = function () { location.href = afterRegister(); };
        // Newsletter box ticked: add the address to the list, then move on whatever the answer is.
        if (data.newsletter && Shop.newsletter) {
          return Shop.newsletter.subscribe(result.user ? result.user.email : data.email).then(go, go);
        }
        go();
      });
    });

    /* ---- demo note ------------------------------------------------------------ */
    const note = qs('[data-demo-note]');
    if (note && Shop.config.store && Shop.config.store.demoNotice && Shop.backend.isLocal('auth.register')) {
      note.innerHTML = Shop.icon('info', 20) +
        '<p><strong>' + esc(t('Sample shop')) + '</strong></p>' +
        '<p>' + esc(t('New accounts are saved only in this browser, so please do not use a real password here.')) + '</p>';
      note.hidden = false;
    }

    try {
      if (nameInput && window.matchMedia('(min-width: 900px)').matches) nameInput.focus({ preventScroll: true });
    } catch (err) { /* not important */ }
  });
})();

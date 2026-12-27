/* ==========================================================================
   NEWSLETTER  -  Shop.newsletter
   The "join our newsletter" sign-up. Out of the box the email addresses are
   only kept in the visitor's browser (under "newsletter"), which is enough to
   try the form. For a real list, send them to your mailing service:
   config.backend.endpoints['newsletter.subscribe'], or
   Shop.backend.on('newsletter.subscribe', fn).

   Public API
     subscribe(email)    -> Promise<{ok, message, already?}>   (never rejects; already = true for a repeat sign-up)
     list()              -> [{email, at}]  newest first
     isSubscribed(email) -> true / false
     unsubscribe(email)  -> true when the address was on the list
   Emits 'newsletter:change' with {action, email}.

   Safe to change: the wording of the messages.
   ========================================================================== */
(function () {
  'use strict';
  const Shop = (window.Shop = window.Shop || {});

  const KEY = 'newsletter';

  const memory = {};
  const store = {
    get: (key, fallback) => (Shop.store ? Shop.store.get(key, fallback) : (key in memory ? memory[key] : fallback)),
    set: (key, value) => { if (Shop.store) Shop.store.set(key, value); else memory[key] = value; }
  };
  const fill = (text, vars) => String(text).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] != null ? vars[k] : m));
  const t = (text, vars) => (Shop.i18n && Shop.i18n.t ? Shop.i18n.t(text, vars) : fill(text, vars));
  const emit = (action, email) => { if (Shop.emit) Shop.emit('newsletter:change', { action, email }); };
  const cleanEmail = (value) => String(value == null ? '' : value).trim().toLowerCase();
  const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);

  function list() {
    const rows = store.get(KEY, []);
    if (!Array.isArray(rows)) return [];
    // older versions may have saved plain email strings: accept both
    return rows.map((row) => (typeof row === 'string' ? { email: cleanEmail(row), at: null } : row))
      .filter((row) => row && row.email);
  }

  function isSubscribed(email) {
    const mail = cleanEmail(email);
    return !!mail && list().some((row) => cleanEmail(row.email) === mail);
  }

  function remember(mail) {
    if (isSubscribed(mail)) return;
    store.set(KEY, [{ email: mail, at: new Date().toISOString() }].concat(list()));
  }

  function subscribe(email) {
    const mail = cleanEmail(email);
    if (!isEmail(mail)) return Promise.resolve({ ok: false, message: t('Please enter a valid email address.') });
    if (isSubscribed(mail)) return Promise.resolve({ ok: true, already: true, message: t('You are already on our list. Thank you!') });

    const localFn = () => { remember(mail); return {}; };
    const sent = Shop.backend && Shop.backend.call
      ? Shop.backend.call('newsletter.subscribe', { email: mail }, localFn)
      : new Promise((resolve) => resolve(localFn()));

    return sent.then((result) => {
      if (result && result.ok === false) return { ok: false, message: result.message || result.error || t('We could not sign you up. Please try again.') };
      remember(mail);                 // also when a server took it, so this browser does not ask again
      emit('subscribe', mail);
      return { ok: true, message: (result && result.message) || t('Thank you! You are on the list.') };
    }).catch((err) => ({ ok: false, message: (err && err.message) || t('We could not sign you up. Please try again.') }));
  }

  function unsubscribe(email) {
    const mail = cleanEmail(email);
    const rows = list();
    const kept = rows.filter((row) => cleanEmail(row.email) !== mail);
    if (kept.length === rows.length) return false;
    store.set(KEY, kept);
    emit('unsubscribe', mail);
    return true;
  }

  Shop.newsletter = { subscribe, list, isSubscribed, unsubscribe };
})();

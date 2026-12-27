/* ==========================================================================
   BACKEND  -  the one door through which orders, logins, reviews, newsletter
   sign-ups and contact messages leave the page.

   Shop.backend
     call(action, payload, localFn)   -> Promise
     on(action, handler)              plug in your own code for one action
     off(action)                      remove it again
     mode()                           'local' or 'rest' (from config/store.config.js)
     isLocal(action?)                 true when nothing leaves the browser
                                      (with an action name: true when THAT action stays local)
     actions()                        names with your own code plugged in   (extra)

   HOW IT DECIDES (for every call, in this order)
     1. Your own code, if you plugged some in with Shop.backend.on(action, fn).
     2. Your server, if backend.mode is 'rest' AND backend.endpoints has a path
        for that action. The shop sends  POST baseUrl + path  with the data as
        JSON and expects JSON back. An error answer should look like
        {"message": "Wrong password"} - that text is shown to the visitor.
     3. Otherwise the built-in browser-only behaviour (localFn). This is what
        the starter does out of the box.

   Action names used by the shop:
     order.place  order.cancel  auth.register  auth.login  auth.logout
     auth.reset   auth.update   review.add     newsletter.subscribe  contact.send

   GOING LIVE, OPTION A - your own server
     In config/store.config.js:
       backend: { mode: 'rest', baseUrl: 'https://api.yourshop.com',
                  headers: { 'X-Shop-Key': 'abc' },
                  endpoints: { 'order.place': '/orders' } }
     Actions you leave out of `endpoints` keep working in the browser.
     Optional: backend.timeout (milliseconds, default 15000) and
     backend.credentials ('include' to send cookies).

   GOING LIVE, OPTION B - a few lines of your own code
     Make a file js/lib/my-backend.js, add 'my-backend' to the LIBS list in
     js/boot.js (anywhere after 'backend'), and write for example:

       // Send a copy of every order to a Google Sheet web hook,
       // and still save it in the browser as usual.
       Shop.backend.on('order.place', function (order, saveInBrowser) {
         var saved = saveInBrowser(order);
         fetch('https://script.google.com/macros/s/YOUR-ID/exec', {
           method: 'POST', mode: 'no-cors', body: JSON.stringify(saved)
         });
         return saved;
       });

     The handler gets (data, localFn). Return a value or a Promise. Throw an
     Error (or return a rejected Promise) to show the visitor an error message.

   Safe to change: nothing here. Use the two options above instead.
   ========================================================================== */
(function () {
  'use strict';

  const Shop = window.Shop = window.Shop || {};
  const handlers = {};

  function cfg() { return (Shop.config && Shop.config.backend) || {}; }
  function debug() { return !!(Shop.config && Shop.config.debug); }

  /* Copy of a payload that is safe to print: passwords, tokens and card details are hidden. */
  function masked(payload) {
    if (!payload || typeof payload !== 'object') return payload;
    const out = Array.isArray(payload) ? [] : {};
    Object.keys(payload).forEach(function (key) {
      if (/pass|token|secret|card|cvc|cvv/i.test(key)) out[key] = '***';
      else out[key] = masked(payload[key]);
    });
    return out;
  }

  function mode() { return cfg().mode === 'rest' ? 'rest' : 'local'; }

  function endpoint(action) {
    const c = cfg();
    if (mode() !== 'rest' || !c.endpoints) return '';
    const path = c.endpoints[action];
    return typeof path === 'string' && path ? path : '';
  }

  function isLocal(action) {
    if (action == null) return mode() === 'local';
    return !handlers[action] && !endpoint(action);
  }

  function joinUrl(base, path) {
    if (/^https?:\/\//i.test(path)) return path;             // a full address in `endpoints` is used as it is
    const b = String(base || '').replace(/\/+$/, '');
    return b + (path.charAt(0) === '/' ? path : '/' + path);
  }

  function toError(err, fallback) {
    if (err instanceof Error) return err;
    if (err && typeof err === 'object' && typeof err.message === 'string') {
      const e = new Error(err.message);
      Object.keys(err).forEach((k) => { if (k !== 'message') e[k] = err[k]; });
      return e;
    }
    return new Error(typeof err === 'string' && err ? err : fallback);
  }

  function t(text, vars) {
    if (Shop.i18n && typeof Shop.i18n.t === 'function') return Shop.i18n.t(text, vars);
    return Shop.util && Shop.util.fill ? Shop.util.fill(text, vars) : text;
  }

  function runLocal(action, payload, localFn) {
    return Promise.resolve().then(function () {
      if (typeof localFn === 'function') return localFn(payload);
      if (debug()) console.warn('[shop] backend: nothing handles "' + action + '" (no local function given)');
      return { ok: true, local: true };
    });
  }

  function runRest(action, payload, path) {
    const c = cfg();
    if (typeof window.fetch !== 'function') {
      return Promise.reject(new Error(t('This browser can not reach the shop server. Please try another browser.')));
    }
    const headers = Object.assign({ 'Content-Type': 'application/json', 'Accept': 'application/json' }, c.headers || {});
    const options = { method: 'POST', headers: headers, body: JSON.stringify(payload === undefined ? {} : payload) };
    if (c.credentials) options.credentials = c.credentials;

    let timer = null;
    if (typeof window.AbortController === 'function') {
      const ctrl = new window.AbortController();
      options.signal = ctrl.signal;
      timer = setTimeout(function () { ctrl.abort(); }, Number(c.timeout) > 0 ? Number(c.timeout) : 15000);
    }
    const done = function () { if (timer) clearTimeout(timer); };

    return window.fetch(joinUrl(c.baseUrl, path), options).then(function (res) {
      return res.text().then(function (text) {
        done();
        let data = null;
        if (text) {
          try { data = JSON.parse(text); } catch (e) { data = null; }
        }
        if (!res.ok) {
          const msg = data && (data.message || data.error);
          const err = new Error(typeof msg === 'string' && msg
            ? msg
            : t('Something went wrong on our side ({status}). Please try again.', { status: res.status }));
          err.status = res.status;
          err.data = data;
          throw err;
        }
        if (data !== null) return data;
        return text ? { ok: true, text: text } : {};
      });
    }, function (networkError) {
      done();
      const err = new Error(t('We could not reach the shop server. Please check your connection and try again.'));
      err.cause = networkError;
      err.network = true;
      throw err;
    });
  }

  function call(action, payload, localFn) {
    action = String(action || '');
    if (debug()) console.log('[shop] backend.call', action, masked(payload));
    const handler = handlers[action];
    let job;
    if (handler) {
      const local = typeof localFn === 'function' ? localFn : function () { return undefined; };
      job = Promise.resolve().then(function () { return handler(payload, local); });
    } else {
      const path = endpoint(action);
      job = path ? runRest(action, payload, path) : runLocal(action, payload, localFn);
    }
    return job.catch(function (err) {
      throw toError(err, t('Something went wrong. Please try again.'));
    });
  }

  function on(action, handler) {
    if (typeof handler !== 'function') return function () {};
    handlers[action] = handler;
    return function () { if (handlers[action] === handler) delete handlers[action]; };
  }

  function off(action) { delete handlers[action]; }

  Shop.backend = {
    call, on, off, mode, isLocal,
    actions: function () { return Object.keys(handlers); }
  };
})();

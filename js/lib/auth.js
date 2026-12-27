/* ==========================================================================
   ACCOUNTS  -  Shop.auth
   Sign up, log in, profile, saved addresses.

   Out of the box the accounts live in the visitor's own browser, which is
   fine for trying the shop out. For a real shop, point the 'auth.*' actions
   at your server (config.backend.endpoints, or Shop.backend.on('auth.login', fn)).
   The server then answers {user: {id, name, email, phone, createdAt}, token?}
   or {ok: false, error: 'why not'}; this file remembers the user and token.

   IMPORTANT - the password hash in this file is NOT real security. It is only
   there so that the sample accounts in the browser do not keep a readable
   password. With a real server, the SERVER checks passwords.
   The plain password is never saved anywhere.

   Public API
     user()            -> {id, name, email, phone, createdAt} or null
     isLoggedIn(), isAdmin(), token()
     Promises that resolve {ok, error?, code?, user?} and never reject:
       register({name, email, password}), login(email, password), logout(),
       requestReset(email)  (also gives {message}), updateProfile({name, phone, email}),
       changePassword(current, next),
       deleteAccount(password?)   removes the logged-in account, its saved addresses and logs out.
                                  Give the password to have it checked first (a wrong one stops the
                                  delete); leave it out to delete without that check. Orders that
                                  were placed stay, with the email on them.
     When ok is false, `error` is a sentence to show and `code` is a fixed word for your own code:
       name_required  invalid_email  weak_password  password_required  email_taken
       invalid_credentials (login: wrong email or wrong password - on purpose the same)
       wrong_password (the current password, when changing it or deleting the account)
       same_password  not_logged_in  not_found  not_available  network (server not reached)
       failed (anything else; a server may send its own code)
     addresses(), saveAddress(addr) -> the saved address, removeAddress(id),
     setDefaultAddress(id), defaultAddress()
       address = {id, label, name, line1, line2, city, region, postal, country, phone, isDefault}
       Visitors who are not logged in get their own "guest" address book.
     requireLogin()    -> true, or sends the visitor to login.html?next=<this page> and returns false
     nextUrl(fallback) -> where to go after logging in (reads ?next=, only allows pages of this shop,
                          e.g. 'account.html?tab=orders' or 'account.html#orders')
     Read only:
       minPassword     -> the shortest password allowed (8)
       adminEmail      -> the email whose account is the admin
       sampleAccounts  -> [{name, email, password, role: 'customer' | 'admin'}] the sample logins,
                          or [] when no sample accounts are made (see below)
   Emits 'auth:change' with {action, user}. Actions: register, login, logout, update, password,
   delete, addresses, sync (logged in or out in another tab).
   Saved under: users, session, addresses.

   WHO IS THE ADMIN
     The account whose email is  store.adminEmail  in config/store.config.js
     (admin@example.com when that line is missing). With a real server, the server
     decides: it answers the login with user.role = 'admin'.

   SAMPLE ACCOUNTS
     demo@example.com / demo1234  and  <the admin email> / admin1234  are made the first
     time the shop is opened in a browser - but only while store.demoNotice is not false
     and no server handles the logins. They are not made again after somebody deleted
     them (only after the browser data was cleared completely).
     When you set demoNotice: false, register normally with your admin email.

   Safe to change: MIN_PASSWORD, the SAMPLE_ACCOUNTS list (or empty it), the messages.
   ========================================================================== */
(function () {
  'use strict';
  const Shop = (window.Shop = window.Shop || {});

  const KEY_USERS = 'users';
  const KEY_SESSION = 'session';
  const KEY_ADDRESSES = 'addresses';
  const GUEST = 'guest';
  const MIN_PASSWORD = 8;
  const DEFAULT_ADMIN_EMAIL = 'admin@example.com';
  /* role 'admin' = this one gets the admin email (see adminEmail() below) */
  const SAMPLE_ACCOUNTS = [
    { name: 'Demo Customer', email: 'demo@example.com', password: 'demo1234', role: 'customer' },
    { name: 'Store Admin', email: DEFAULT_ADMIN_EMAIL, password: 'admin1234', role: 'admin' }
  ];
  const ADDRESS_FIELDS = ['label', 'name', 'line1', 'line2', 'city', 'region', 'postal', 'country', 'phone'];

  /* ---- small helpers that still work if another library is missing ------ */
  const memory = {};
  const store = {
    get: (key, fallback) => (Shop.store ? Shop.store.get(key, fallback) : (key in memory ? memory[key] : fallback)),
    set: (key, value) => { if (Shop.store) Shop.store.set(key, value); else memory[key] = value; },
    remove: (key) => { if (Shop.store) Shop.store.remove(key); else delete memory[key]; }
  };
  const cfg = () => Shop.config || window.SHOP_CONFIG || {};
  const fill = (text, vars) => String(text).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] != null ? vars[k] : m));
  const t = (text, vars) => (Shop.i18n && Shop.i18n.t ? Shop.i18n.t(text, vars) : fill(text, vars));
  const uid = (prefix) => (Shop.util && Shop.util.uid ? Shop.util.uid(prefix) : prefix + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36));
  const clean = (value) => String(value == null ? '' : value).trim();
  const cleanEmail = (value) => clean(value).toLowerCase();
  const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
  const fail = (error, code) => ({ ok: false, error, code: code || 'failed' });
  /* An Error that also carries the fixed word for the result's `code`. */
  const oops = (message, code) => { const err = new Error(message); err.code = code; return err; };

  /* The email whose account is the admin: store.adminEmail in the config, or the default. */
  function adminEmail() {
    const chosen = cleanEmail(cfg().store && cfg().store.adminEmail);
    return isEmail(chosen) ? chosen : DEFAULT_ADMIN_EMAIL;
  }

  /* Runs an action through Shop.backend and notes whether the browser's own
     code (local) or a server answered. */
  function call(action, payload, localFn) {
    let local = false;
    const wrapped = (p) => { local = true; return localFn(p); };
    const promise = Shop.backend && Shop.backend.call
      ? Shop.backend.call(action, payload, wrapped)
      : new Promise((resolve) => resolve(wrapped(payload)));
    return promise.then((result) => ({ result: result && typeof result === 'object' ? result : {}, local }));
  }
  const codeOf = (err) => {
    if (!err) return 'failed';
    if (typeof err.code === 'string' && err.code) return err.code;                       // set by this file
    if (err.data && typeof err.data.code === 'string' && err.data.code) return err.data.code;   // sent by a server
    return err.network ? 'network' : 'failed';
  };
  const problem = (err, fallback) => fail((err && err.message) || fallback, codeOf(err));
  const refused = (result) => (result.ok === false
    ? fail(result.error || result.message || t('Something went wrong. Please try again.'), typeof result.code === 'string' && result.code ? result.code : 'failed')
    : null);

  /* ---- password hash (sample accounts only - see the note at the top) --- */
  const ROUNDS = 2000;
  function mix(text, seed) {
    let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
    for (let i = 0; i < text.length; i++) {
      const ch = text.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
  }
  function hashPassword(password, salt) {
    let h = mix(salt + ':' + password, 1);
    for (let i = 0; i < ROUNDS; i++) h = mix(h + ':' + salt + ':' + password, i);
    return 'v1$' + h;
  }
  function makeSalt() {
    const bytes = new Uint8Array(12);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(bytes);
    else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }

  /* ---- users and session -------------------------------------------------- */
  function readUsers() {
    const list = store.get(KEY_USERS, []);
    return Array.isArray(list) ? list.filter((u) => u && u.id && u.email) : [];
  }
  const saveUsers = (list) => store.set(KEY_USERS, list);

  function publicUser(u) {
    if (!u) return null;
    const out = { id: u.id, name: u.name || '', email: u.email || '', phone: u.phone || '', createdAt: u.createdAt || null };
    if (u.role) out.role = u.role;
    return out;
  }

  function makeUser(name, email, password) {
    const salt = makeSalt();
    return { id: uid('u'), name, email, phone: '', createdAt: new Date().toISOString(), salt, passHash: hashPassword(password, salt) };
  }

  /* The login is handled by a server when 'rest' mode has a path for it. */
  function serverLogin() {
    const backend = cfg().backend || {};
    return backend.mode === 'rest' && !!(backend.endpoints && backend.endpoints['auth.login']);
  }

  /* The sample accounts this shop makes: none when the "sample shop" notes are
     switched off (store.demoNotice: false) or when a server handles the logins. */
  function sampleList() {
    if ((cfg().store && cfg().store.demoNotice === false) || serverLogin()) return [];
    const admin = adminEmail();
    const list = [];
    SAMPLE_ACCOUNTS.forEach((a) => {
      const email = a.role === 'admin' ? admin : cleanEmail(a.email);
      if (!isEmail(email) || list.some((x) => x.email === email)) return;
      list.push({ name: a.name, email, password: a.password, role: email === admin ? 'admin' : 'customer' });
    });
    return list;
  }

  /* Makes the sample accounts on the very first visit (or after the browser data
     was cleared): only when nothing at all is saved under "users". An empty list
     means somebody deleted the accounts on purpose, so they stay deleted. */
  function ensureSampleAccounts() {
    if (!Shop.store || store.get(KEY_USERS, null) !== null) return;
    const list = sampleList();
    if (list.length) saveUsers(list.map((a) => makeUser(a.name, a.email, a.password)));
  }

  function session() {
    const s = store.get(KEY_SESSION, null);
    return s && s.userId ? s : null;
  }
  function startSession(user, token, remote) {
    const s = { userId: user.id, at: new Date().toISOString() };
    if (remote) s.user = publicUser(user);        // the account lives on the server: keep a copy to show
    if (token) s.token = token;
    store.set(KEY_SESSION, s);
  }

  function user() {
    const s = session();
    if (!s) return null;
    if (s.user) return publicUser(s.user);
    return publicUser(readUsers().find((u) => u.id === s.userId));
  }
  function isLoggedIn() { return !!user(); }
  function token() { const s = session(); return (s && s.token) || null; }

  function isAdmin() {
    const u = user();
    if (!u) return false;
    const s = session();
    if (s && s.user) return u.role === 'admin';          // server accounts: the server decides
    return cleanEmail(u.email) === adminEmail();         // accounts kept in this browser
  }

  const changed = (action) => { if (Shop.emit) Shop.emit('auth:change', { action, user: user() }); };

  /* ---- register / login / logout ----------------------------------------- */
  function register(input) {
    input = input || {};
    const name = clean(input.name);
    const email = cleanEmail(input.email);
    const password = String(input.password == null ? '' : input.password);
    if (!name) return Promise.resolve(fail(t('Please enter your name.'), 'name_required'));
    if (!isEmail(email)) return Promise.resolve(fail(t('Please enter a valid email address.'), 'invalid_email'));
    if (password.length < MIN_PASSWORD) return Promise.resolve(fail(t('Your password needs at least {n} characters.', { n: MIN_PASSWORD }), 'weak_password'));

    const localFn = () => {
      ensureSampleAccounts();
      const users = readUsers();
      if (users.some((u) => cleanEmail(u.email) === email)) throw oops(t('An account with this email already exists. Try logging in.'), 'email_taken');
      const created = makeUser(name, email, password);
      saveUsers(users.concat(created));
      return { user: publicUser(created) };
    };

    return call('auth.register', { name, email, password }, localFn).then(({ result, local }) => {
      const no = refused(result);
      if (no) return no;
      if (!result.user || !result.user.id) return fail(t('The account could not be created. Please try again.'));
      startSession(result.user, result.token, !local);
      adoptGuestAddresses(result.user.id);
      changed('register');
      return { ok: true, user: user() };
    }).catch((err) => problem(err, t('The account could not be created. Please try again.')));
  }

  function login(email, password) {
    const mail = cleanEmail(email);
    const pass = String(password == null ? '' : password);
    if (!isEmail(mail)) return Promise.resolve(fail(t('Please enter a valid email address.'), 'invalid_email'));
    if (!pass) return Promise.resolve(fail(t('Please enter your password.'), 'password_required'));

    const localFn = () => {
      ensureSampleAccounts();
      const found = readUsers().find((u) => cleanEmail(u.email) === mail);
      // The same message for a wrong email and a wrong password, so nobody can test which emails exist.
      if (!found || hashPassword(pass, found.salt) !== found.passHash) throw oops(t('The email or password is not correct.'), 'invalid_credentials');
      return { user: publicUser(found) };
    };

    return call('auth.login', { email: mail, password: pass }, localFn).then(({ result, local }) => {
      const no = refused(result);
      if (no) return no;
      if (!result.user || !result.user.id) return fail(t('The email or password is not correct.'), 'invalid_credentials');
      startSession(result.user, result.token, !local);
      changed('login');
      return { ok: true, user: user() };
    }).catch((err) => problem(err, t('We could not log you in. Please try again.')));
  }

  /* Always logs out in this browser, even if the server cannot be reached. */
  function logout() {
    const finish = () => {
      const was = !!session();
      store.remove(KEY_SESSION);
      if (was) changed('logout');
      return { ok: true };
    };
    return call('auth.logout', { token: token() }, () => ({})).then(finish, finish);
  }

  /* Without a server nothing can be emailed, so this only checks the address.
     The answer is the same whether or not an account exists. */
  function requestReset(email) {
    const mail = cleanEmail(email);
    if (!isEmail(mail)) return Promise.resolve(fail(t('Please enter a valid email address.'), 'invalid_email'));
    const message = t('If an account exists for {email}, a link to reset the password is on its way.', { email: mail });
    return call('auth.reset', { email: mail }, () => ({})).then(({ result, local }) => {
      const no = refused(result);
      if (no) return no;
      return { ok: true, message: result.message || message, sent: !local };
    }).catch((err) => problem(err, t('We could not send the reset link. Please try again.')));
  }

  /* ---- profile and password ------------------------------------------------ */
  function updateProfile(input) {
    const me = user();
    if (!me) return Promise.resolve(fail(t('Please log in first.'), 'not_logged_in'));
    input = input || {};
    const next = {
      id: me.id,
      name: input.name !== undefined ? clean(input.name) : me.name,
      email: input.email !== undefined ? cleanEmail(input.email) : me.email,
      phone: input.phone !== undefined ? clean(input.phone) : me.phone
    };
    if (!next.name) return Promise.resolve(fail(t('Please enter your name.'), 'name_required'));
    if (!isEmail(next.email)) return Promise.resolve(fail(t('Please enter a valid email address.'), 'invalid_email'));

    const localFn = () => {
      const users = readUsers();
      const mine = users.find((u) => u.id === me.id);
      if (!mine) throw oops(t('Your account could not be found. Please log in again.'), 'not_found');
      if (users.some((u) => u.id !== me.id && cleanEmail(u.email) === next.email)) throw oops(t('Another account already uses this email.'), 'email_taken');
      mine.name = next.name; mine.email = next.email; mine.phone = next.phone;
      saveUsers(users);
      return { user: publicUser(mine) };
    };

    return call('auth.update', next, localFn).then(({ result, local }) => {
      const no = refused(result);
      if (no) return no;
      const s = session();
      if (!local && s) {                 // keep the copy of a server account up to date
        s.user = publicUser(Object.assign({}, me, next, result.user || {}));
        if (result.token) s.token = result.token;
        store.set(KEY_SESSION, s);
      }
      changed('update');
      return { ok: true, user: user() };
    }).catch((err) => problem(err, t('Your details could not be saved. Please try again.')));
  }

  function changePassword(current, next) {
    const me = user();
    if (!me) return Promise.resolve(fail(t('Please log in first.'), 'not_logged_in'));
    const oldPass = String(current == null ? '' : current);
    const newPass = String(next == null ? '' : next);
    if (!oldPass) return Promise.resolve(fail(t('Please enter your current password.'), 'password_required'));
    if (newPass.length < MIN_PASSWORD) return Promise.resolve(fail(t('Your password needs at least {n} characters.', { n: MIN_PASSWORD }), 'weak_password'));
    if (newPass === oldPass) return Promise.resolve(fail(t('The new password must be different from the current one.'), 'same_password'));

    const localFn = () => {
      const users = readUsers();
      const mine = users.find((u) => u.id === me.id);
      if (!mine) throw oops(t('Changing the password is not available here.'), 'not_available');
      if (hashPassword(oldPass, mine.salt) !== mine.passHash) throw oops(t('Your current password is not correct.'), 'wrong_password');
      mine.salt = makeSalt();
      mine.passHash = hashPassword(newPass, mine.salt);
      saveUsers(users);
      return {};
    };

    return call('auth.password', { id: me.id, current: oldPass, next: newPass }, localFn).then(({ result }) => {
      const no = refused(result);
      if (no) return no;
      changed('password');
      return { ok: true, user: user() };
    }).catch((err) => problem(err, t('Your password could not be changed. Please try again.')));
  }

  /* Removes the logged-in account for good: the account, its saved addresses and
     the login. Orders are kept (the shop still has to deliver and account for them).
     password: given -> it must be right; left out -> no check (ask "are you sure?" yourself). */
  function deleteAccount(password) {
    const me = user();
    if (!me) return Promise.resolve(fail(t('Please log in first.'), 'not_logged_in'));
    const check = password !== undefined && password !== null;
    const pass = check ? String(password) : null;
    if (check && !pass) return Promise.resolve(fail(t('Please enter your current password.'), 'password_required'));
    const s = session();
    const onServer = !!(s && s.user);

    const localFn = () => {
      const users = readUsers();
      const mine = users.find((u) => u.id === me.id);
      if (!mine) {
        if (onServer) throw oops(t('Deleting the account is not available here. Please contact us.'), 'not_available');
        throw oops(t('Your account could not be found. Please log in again.'), 'not_found');
      }
      if (check && hashPassword(pass, mine.salt) !== mine.passHash) throw oops(t('Your current password is not correct.'), 'wrong_password');
      saveUsers(users.filter((u) => u.id !== me.id));
      return {};
    };

    return call('auth.delete', { id: me.id, email: me.email, password: pass, token: token() }, localFn).then(({ result }) => {
      const no = refused(result);
      if (no) return no;
      const books = readBooks();
      if (books[me.id]) { delete books[me.id]; store.set(KEY_ADDRESSES, books); }
      store.remove(KEY_SESSION);
      changed('delete');
      return { ok: true };
    }).catch((err) => problem(err, t('Your account could not be deleted. Please try again.')));
  }

  /* ---- address book --------------------------------------------------------- */
  const bookKey = () => { const u = user(); return u ? u.id : GUEST; };

  function readBooks() {
    const books = store.get(KEY_ADDRESSES, {});
    return books && typeof books === 'object' && !Array.isArray(books) ? books : {};
  }

  function addresses() {
    const list = readBooks()[bookKey()];
    return Array.isArray(list) ? list.map((a) => Object.assign({}, a)) : [];
  }

  function writeBook(list) {
    // exactly one default, as long as there is at least one address
    if (list.length && !list.some((a) => a.isDefault)) list[0].isDefault = true;
    const books = readBooks();
    books[bookKey()] = list;
    store.set(KEY_ADDRESSES, books);
    // Lets a server keep a copy. Does nothing unless 'auth.addresses' is set up.
    if (Shop.backend && Shop.backend.call) {
      try {
        const sent = Shop.backend.call('auth.addresses', { userId: bookKey(), addresses: list }, () => ({}));
        if (sent && sent.catch) sent.catch(() => {});
      } catch (err) { /* the address book still works in this browser */ }
    }
    if (Shop.emit) Shop.emit('auth:change', { action: 'addresses', user: user() });
  }

  function saveAddress(input) {
    input = input || {};
    const list = addresses();
    const existing = input.id ? list.find((a) => a.id === input.id) : null;
    const address = existing || { id: input.id ? String(input.id) : uid('addr'), isDefault: false };
    ADDRESS_FIELDS.forEach((field) => {
      if (input[field] !== undefined) address[field] = clean(input[field]);
      else if (address[field] === undefined) address[field] = '';
    });
    if (input.isDefault !== undefined) address.isDefault = !!input.isDefault;
    if (!existing) list.push(address);
    if (address.isDefault) list.forEach((a) => { if (a.id !== address.id) a.isDefault = false; });
    writeBook(list);
    return Object.assign({}, list.find((a) => a.id === address.id));
  }

  function removeAddress(id) {
    const list = addresses();
    if (!list.some((a) => a.id === id)) return false;
    writeBook(list.filter((a) => a.id !== id));
    return true;
  }

  function setDefaultAddress(id) {
    const list = addresses();
    if (!list.some((a) => a.id === id)) return false;
    list.forEach((a) => { a.isDefault = a.id === id; });
    writeBook(list);
    return true;
  }

  function defaultAddress() {
    const list = addresses();
    return list.find((a) => a.isDefault) || list[0] || null;
  }

  /* A visitor who typed an address as a guest and then makes an account keeps it. */
  function adoptGuestAddresses(userId) {
    const books = readBooks();
    const guest = Array.isArray(books[GUEST]) ? books[GUEST] : [];
    if (!guest.length || (Array.isArray(books[userId]) && books[userId].length)) return;
    books[userId] = guest;
    delete books[GUEST];
    store.set(KEY_ADDRESSES, books);
  }

  /* ---- sending visitors to the login page ---------------------------------- */
  /* What "next" may look like: a page of this shop, with an optional ?query and #part.
     Only plain names are allowed: no "http:", no "//", no "..", no spaces, no backslashes. */
  const NEXT = /^[A-Za-z0-9_\-]+(\/[A-Za-z0-9_\-]+)*\.html(\?[^#\s\\]*)?(#[A-Za-z0-9_\-]*)?$/;
  const HASH = /^#[A-Za-z0-9_\-]+$/;

  /* This page's address inside the shop, e.g. 'account.html?tab=orders', 'account.html#orders' or 'admin/orders.html'. */
  function currentPage() {
    const depth = (String(Shop.root || '').match(/\.\.\//g) || []).length;
    const path = String(location.pathname || '');
    const parts = path.split('/').filter(Boolean);
    if (!parts.length || /\/$/.test(path)) parts.push('index.html');
    const hash = HASH.test(location.hash || '') ? location.hash : '';
    return parts.slice(-(depth + 1)).join('/') + (location.search || '') + hash;
  }

  function requireLogin() {
    if (isLoggedIn()) return true;
    const next = currentPage();
    const target = Shop.util && Shop.util.url
      ? Shop.util.url('login.html', { next })
      : (Shop.root || '') + 'login.html?next=' + encodeURIComponent(next);
    location.href = target;
    return false;
  }

  /* Only a page of this shop is accepted as "next", never a link to another website. */
  function nextUrl(fallback) {
    let next = Shop.util && Shop.util.param ? Shop.util.param('next') : null;
    if (next == null) {
      const m = /[?&]next=([^&#]*)/.exec(location.search || '');
      try { next = m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : null; } catch (err) { next = null; }
    }
    const safe = typeof next === 'string' && next.length <= 300 && NEXT.test(next);
    return (Shop.root || '') + (safe ? next : (fallback || 'account.html'));
  }

  /* Logged in or out in another browser tab: tell this page so the header can redraw. */
  if (Shop.on) Shop.on('storage:' + KEY_SESSION, (e) => { if (e && e.source === 'remote') changed('sync'); });

  try { ensureSampleAccounts(); } catch (err) { /* storage not ready yet: they are made at the first login */ }

  Shop.auth = {
    user, isLoggedIn, isAdmin, token,
    register, login, logout, requestReset, updateProfile, changePassword, deleteAccount,
    addresses, saveAddress, removeAddress, setDefaultAddress, defaultAddress,
    requireLogin, nextUrl
  };
  /* Read-only facts for pages (a password hint, the sample logins on the login page). */
  Object.defineProperties(Shop.auth, {
    minPassword: { enumerable: true, get: () => MIN_PASSWORD },
    adminEmail: { enumerable: true, get: adminEmail },
    sampleAccounts: { enumerable: true, get: sampleList }
  });
})();

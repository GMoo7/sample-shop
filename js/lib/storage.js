/* ==========================================================================
   STORAGE  -  remembers things in the visitor's browser (cart, wishlist, ...).

   Shop.store
     get(key, fallback)        read a value (fallback when nothing is saved; null if none given)
     set(key, value)           save a value (anything JSON can hold)
     remove(key)               forget a value
     update(key, fn, fallback) read, change with fn(value), save; returns the new value
     keys()                    list of saved keys
     clearAll()                forget everything this shop saved (also the dark/light choice
                               that js/boot.js reads before the page is drawn)
     exportAll()               everything as one object (for a backup)
     importAll(obj)            save every key of obj; returns how many were saved.
                               Left out: "session" (a backup file must never log anybody in)
                               and values that are not plain data (functions, dates, NaN ...)
     isPersistent()            false when the browser blocks storage (memory only)

   Values are saved as JSON in localStorage under the prefix from
   config/store.config.js (storagePrefix, 'shop:' by default).
   If the browser blocks storage (private mode, full disk) the shop keeps
   working: values are then kept in memory until the page is closed.

   Every change sends the event  storage:<key>  with {key, value, source},
   source = 'local' (this page) or 'remote' (another open tab).

   Safe to change: nothing here. To change the prefix edit storagePrefix
   in config/store.config.js (visitors then start with an empty cart).
   ========================================================================== */
(function () {
  'use strict';

  const Shop = window.Shop = window.Shop || {};
  const prefix = (Shop.config && Shop.config.storagePrefix) || 'shop:';

  const RAW_THEME_KEY = 'shop-theme-mode';   // written by theme.js without the prefix, read by js/boot.js
  const NEVER_IMPORTED = ['session'];        // who is logged in is never taken from a backup file

  const memory = {};          // key -> JSON text, used when localStorage refuses
  let ls = null;
  let warned = false;

  try {
    const probe = prefix + '__probe';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    ls = window.localStorage;
  } catch (e) {
    ls = null;                // blocked: memory only
  }

  function emit(key, value, source) {
    if (typeof Shop.emit === 'function') Shop.emit('storage:' + key, { key: key, value: value, source: source });
  }

  function rawGet(key) {
    if (Object.prototype.hasOwnProperty.call(memory, key)) return memory[key];
    if (!ls) return null;
    try { return ls.getItem(prefix + key); } catch (e) { return null; }
  }

  function rawSet(key, text) {
    if (ls) {
      try {
        ls.setItem(prefix + key, text);
        delete memory[key];
        return;
      } catch (e) {
        if (!warned) { warned = true; console.warn('[shop] browser storage is full or blocked; keeping data in memory', e); }
      }
    }
    memory[key] = text;
  }

  function rawRemove(key) {
    delete memory[key];
    if (!ls) return;
    try { ls.removeItem(prefix + key); } catch (e) { /* nothing to do */ }
  }

  function parse(text, fallback) {
    if (text == null) return fallback;
    try {
      const value = JSON.parse(text);
      return value === undefined ? fallback : value;
    } catch (e) {
      return fallback;
    }
  }

  function get(key, fallback) {
    return parse(rawGet(String(key)), fallback === undefined ? null : fallback);
  }

  function set(key, value) {
    key = String(key);
    if (value === undefined) return remove(key);
    let text;
    try { text = JSON.stringify(value); } catch (e) { console.error('[shop] could not save "' + key + '"', e); return value; }
    if (text === undefined) return remove(key);
    rawSet(key, text);
    emit(key, value, 'local');
    return value;
  }

  function remove(key) {
    key = String(key);
    rawRemove(key);
    emit(key, null, 'local');
  }

  function update(key, fn, fallback) {
    const current = get(key, fallback);
    let next = typeof fn === 'function' ? fn(current) : current;
    if (next === undefined) next = current;       // fn changed the value in place and returned nothing
    set(key, next);
    return next;
  }

  function keys() {
    const found = {};
    if (ls) {
      try {
        for (let i = 0; i < ls.length; i++) {
          const k = ls.key(i);
          if (k && k.indexOf(prefix) === 0) found[k.slice(prefix.length)] = true;
        }
      } catch (e) { /* ignore */ }
    }
    Object.keys(memory).forEach((k) => { found[k] = true; });
    return Object.keys(found).sort();
  }

  function clearAll() {
    keys().forEach(remove);
    // The dark/light choice is also kept under a plain key so boot.js can read it early.
    try { if (ls) ls.removeItem(RAW_THEME_KEY); } catch (e) { /* nothing to do */ }
  }

  function exportAll() {
    const out = {};
    keys().forEach((k) => { out[k] = get(k, null); });
    return out;
  }

  /* True for what JSON can hold: null, true/false, a normal number, text, and
     lists / plain objects made of those. */
  function isJsonValue(value, depth) {
    if (value === null) return true;
    const type = typeof value;
    if (type === 'string' || type === 'boolean') return true;
    if (type === 'number') return isFinite(value);
    if (type !== 'object' || depth > 60) return false;
    if (Array.isArray(value)) return value.every((v) => isJsonValue(v, depth + 1));
    if (Object.prototype.toString.call(value) !== '[object Object]') return false;     // Date, Map, ...
    return Object.keys(value).every((k) => isJsonValue(value[k], depth + 1));
  }

  function importAll(obj) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return 0;
    let n = 0;
    Object.keys(obj).forEach((k) => {
      if (!k || NEVER_IMPORTED.indexOf(k) >= 0) return;
      let fine = false;
      try { fine = isJsonValue(obj[k], 0); } catch (e) { fine = false; }
      if (!fine) return;
      set(k, obj[k]);
      n += 1;
    });
    return n;
  }

  // Changes made in another tab of the same browser.
  try {
    window.addEventListener('storage', function (e) {
      if (!e || !e.key || e.key.indexOf(prefix) !== 0) return;
      if (ls && e.storageArea && e.storageArea !== ls) return;
      const key = e.key.slice(prefix.length);
      delete memory[key];
      emit(key, parse(e.newValue, null), 'remote');
    });
  } catch (e) { /* no window events: fine */ }

  Shop.store = {
    get, set, remove, update, keys, clearAll, exportAll, importAll,
    isPersistent: function () { return !!ls; }     // false = memory only (extra, handy for a warning note)
  };
})();

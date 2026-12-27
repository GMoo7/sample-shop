/* ==========================================================================
   WISHLIST  -  Shop.wishlist
   The visitor's list of favourite products (the heart button). Only product
   ids are saved, under "wishlist", newest first.

   Public API
     ids()        -> ['p001', ...]
     items()      -> the products (ones that were deleted from the shop are left out)
     has(id), count()
     add(id)      -> {ok, message}
     remove(id)   -> true when it was in the list
     toggle(id)   -> true when the product is in the list afterwards
     clear()
   Ids or slugs are both accepted. Emits 'wishlist:change' with {action, id, count}.

   Safe to change: the wording of the messages and MAX_ITEMS.
   ========================================================================== */
(function () {
  'use strict';
  const Shop = (window.Shop = window.Shop || {});

  const KEY = 'wishlist';
  const MAX_ITEMS = 200;          // keeps the saved list small

  const memory = {};
  const store = {
    get: (key, fallback) => (Shop.store ? Shop.store.get(key, fallback) : (key in memory ? memory[key] : fallback)),
    set: (key, value) => { if (Shop.store) Shop.store.set(key, value); else memory[key] = value; }
  };
  const fill = (text, vars) => String(text).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] != null ? vars[k] : m));
  const t = (text, vars) => (Shop.i18n && Shop.i18n.t ? Shop.i18n.t(text, vars) : fill(text, vars));

  const product = (idOrSlug) => (Shop.catalog && Shop.catalog.get ? Shop.catalog.get(idOrSlug) || null : null);
  const idOf = (idOrSlug) => { const p = product(idOrSlug); return p ? p.id : String(idOrSlug == null ? '' : idOrSlug); };

  function ids() {
    const list = store.get(KEY, []);
    return Array.isArray(list) ? list.map(String) : [];
  }
  function items() { return ids().map(product).filter(Boolean); }
  function has(id) { return ids().includes(idOf(id)); }
  function count() { return Shop.catalog ? items().length : ids().length; }
  function changed(action, id) { if (Shop.emit) Shop.emit('wishlist:change', { action, id, count: count() }); }

  function add(id) {
    const p = product(id);
    if (Shop.catalog && !p) return { ok: false, message: t('This product is no longer available.') };
    const key = idOf(id);
    const list = ids();
    if (list.includes(key)) return { ok: true, message: t('Already in your wishlist') };
    store.set(KEY, [key].concat(list).slice(0, MAX_ITEMS));
    changed('add', key);
    return { ok: true, message: p ? t('{name} saved to your wishlist', { name: p.name }) : t('Saved to your wishlist') };
  }

  function remove(id) {
    const key = idOf(id);
    const list = ids();
    if (!list.includes(key)) return false;
    store.set(KEY, list.filter((x) => x !== key));
    changed('remove', key);
    return true;
  }

  function toggle(id) {
    if (has(id)) { remove(id); return false; }
    return add(id).ok && has(id);
  }

  function clear() {
    if (!ids().length) return;
    store.set(KEY, []);
    changed('clear', null);
  }

  /* Changed in another browser tab: tell this page so counts and buttons can redraw. */
  if (Shop.on) Shop.on('storage:' + KEY, (e) => { if (e && e.source === 'remote') changed('sync', null); });

  Shop.wishlist = { ids, items, has, add, remove, toggle, count, clear };
})();

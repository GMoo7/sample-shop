/* ==========================================================================
   COMPARE  -  Shop.compare
   The short list of products the visitor wants to see side by side.
   Only product ids are saved, under "compare", in the order they were added.
   The list is limited to config.catalog.maxCompare products.

   Public API
     ids()        -> ['p001', ...]
     items()      -> the products (ones that were deleted from the shop are left out)
     has(id), count(), max(), isFull()
     add(id)      -> {ok, message}      (ok is false, with a friendly message, when the list is full)
     remove(id)   -> true when it was in the list
     toggle(id)   -> true when the product is in the list afterwards
     clear()
   Ids or slugs are both accepted.
   Emits 'compare:change' with {action, id, count}. When the list is full and a
   product could not be added, action is 'full' and the detail also has {message}.

   Safe to change: the wording of the messages. The limit is in config/store.config.js.
   ========================================================================== */
(function () {
  'use strict';
  const Shop = (window.Shop = window.Shop || {});

  const KEY = 'compare';
  const DEFAULT_MAX = 4;

  const memory = {};
  const store = {
    get: (key, fallback) => (Shop.store ? Shop.store.get(key, fallback) : (key in memory ? memory[key] : fallback)),
    set: (key, value) => { if (Shop.store) Shop.store.set(key, value); else memory[key] = value; }
  };
  const cfg = () => Shop.config || window.SHOP_CONFIG || {};
  const fill = (text, vars) => String(text).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] != null ? vars[k] : m));
  const t = (text, vars) => (Shop.i18n && Shop.i18n.t ? Shop.i18n.t(text, vars) : fill(text, vars));

  const product = (idOrSlug) => (Shop.catalog && Shop.catalog.get ? Shop.catalog.get(idOrSlug) || null : null);
  const idOf = (idOrSlug) => { const p = product(idOrSlug); return p ? p.id : String(idOrSlug == null ? '' : idOrSlug); };

  function max() {
    const n = Math.floor(Number(cfg().catalog && cfg().catalog.maxCompare));
    return n > 0 ? n : DEFAULT_MAX;
  }

  /* Only ids of products that still exist count, so a deleted product never blocks the list. */
  function ids() {
    const list = store.get(KEY, []);
    const all = Array.isArray(list) ? list.map(String) : [];
    return Shop.catalog ? all.filter((id) => !!product(id)) : all;
  }
  function items() { return ids().map(product).filter(Boolean); }
  function has(id) { return ids().includes(idOf(id)); }
  function count() { return ids().length; }
  function isFull() { return count() >= max(); }
  function changed(action, id, extra) {
    if (Shop.emit) Shop.emit('compare:change', Object.assign({ action, id, count: count() }, extra || {}));
  }

  function add(id) {
    const p = product(id);
    if (Shop.catalog && !p) return { ok: false, message: t('This product is no longer available.') };
    const key = idOf(id);
    const list = ids();
    if (list.includes(key)) return { ok: true, message: t('Already in your compare list') };
    if (list.length >= max()) {
      const message = t('You can compare up to {n} products. Remove one to add another.', { n: max() });
      changed('full', key, { message });
      return { ok: false, message };
    }
    store.set(KEY, list.concat(key));
    changed('add', key);
    return { ok: true, message: p ? t('{name} added to compare', { name: p.name }) : t('Added to compare') };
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

  Shop.compare = { ids, items, has, add, remove, toggle, count, clear, max, isFull };
})();

/* ==========================================================================
   RECENTLY VIEWED  -  Shop.recent
   Remembers the last products the visitor looked at (newest first), so pages
   can show a "Recently viewed" row. Only product ids are saved, under "recent".

   Public API
     push(id)                    remember a product (call it on the product page)
     items(n = 8, excludeId?)    -> up to n products, newest first, without excludeId
     ids(), has(id), count(), remove(id), clear()
   Ids or slugs are both accepted. Emits 'recent:change' with {action, id}.
   Does nothing when config.features.recentlyViewed is false.

   Safe to change: KEEP (how many products are remembered).
   ========================================================================== */
(function () {
  'use strict';
  const Shop = (window.Shop = window.Shop || {});

  const KEY = 'recent';
  const KEEP = 12;

  const memory = {};
  const store = {
    get: (key, fallback) => (Shop.store ? Shop.store.get(key, fallback) : (key in memory ? memory[key] : fallback)),
    set: (key, value) => { if (Shop.store) Shop.store.set(key, value); else memory[key] = value; }
  };
  const cfg = () => Shop.config || window.SHOP_CONFIG || {};
  const enabled = () => !(cfg().features && cfg().features.recentlyViewed === false);

  const product = (idOrSlug) => (Shop.catalog && Shop.catalog.get ? Shop.catalog.get(idOrSlug) || null : null);
  const idOf = (idOrSlug) => { const p = product(idOrSlug); return p ? p.id : String(idOrSlug == null ? '' : idOrSlug); };
  const changed = (action, id) => { if (Shop.emit) Shop.emit('recent:change', { action, id }); };

  function ids() {
    const list = store.get(KEY, []);
    return Array.isArray(list) ? list.map(String) : [];
  }

  function push(id) {
    if (!enabled()) return;
    if (Shop.catalog && !product(id)) return;
    const key = idOf(id);
    if (!key) return;
    const list = ids();
    if (list[0] === key) return;                       // already the newest: nothing to save
    store.set(KEY, [key].concat(list.filter((x) => x !== key)).slice(0, KEEP));
    changed('push', key);
  }

  function items(n, excludeId) {
    if (!enabled()) return [];
    const limit = n == null ? 8 : Math.max(0, Math.floor(Number(n)) || 0);
    const skip = excludeId != null && excludeId !== '' ? idOf(excludeId) : null;
    return ids().filter((id) => id !== skip).map(product).filter(Boolean).slice(0, limit);
  }

  function has(id) { return ids().includes(idOf(id)); }
  function count() { return Shop.catalog ? ids().map(product).filter(Boolean).length : ids().length; }

  function remove(id) {
    const key = idOf(id);
    const list = ids();
    if (!list.includes(key)) return false;
    store.set(KEY, list.filter((x) => x !== key));
    changed('remove', key);
    return true;
  }

  function clear() {
    if (!ids().length) return;
    store.set(KEY, []);
    changed('clear', null);
  }

  Shop.recent = { push, add: push, items, ids, has, count, remove, clear };
})();

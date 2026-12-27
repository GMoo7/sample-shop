/* ==========================================================================
   LANGUAGES  -  shows buttons and menus in the visitor's language.

   Shop.i18n
     t(text, vars?)     the text in the active language. The ENGLISH text is the key:
                          Shop.i18n.t('Add to cart')
                          Shop.i18n.t('Only {n} left', { n: 3 })
                        No translation found -> the English text is shown.
     lang()             active language code, e.g. 'en'
     setLang(code)      switch language (saved for the next visit); returns true/false
     isRtl()            true for right-to-left languages (rtl: true in the config list)
     list()             the languages from config/store.config.js
     apply(root)        translates the HTML inside `root`:
                          <span data-i18n>Add to cart</span>            (its text is the key)
                          <input data-i18n-attr="placeholder,aria-label" placeholder="Search">

   Where things live:
     - the list of languages:  config/store.config.js  ->  languages
     - the translated words:   data/i18n.js            (window.SHOP_I18N)
   To change English wording too, add an `en: { 'Old text': 'New text' }` block there.

   Safe to change: nothing here; edit the two files above.
   ========================================================================== */
(function () {
  'use strict';

  const Shop = window.Shop = window.Shop || {};

  function cfg() { return (Shop.config && Shop.config.languages) || {}; }

  function list() {
    const items = Array.isArray(cfg().list) ? cfg().list : [];
    const clean = items.filter((l) => l && l.code).map((l) => Object.assign({}, l));
    return clean.length ? clean : [{ code: cfg().default || 'en', name: 'English' }];
  }

  function find(code) {
    const items = list();
    for (let i = 0; i < items.length; i++) if (items[i].code === code) return items[i];
    return null;
  }

  function defaultLang() {
    const d = cfg().default;
    if (d && find(d)) return d;
    return list()[0].code;
  }

  let active = null;

  function lang() {
    if (active) return active;
    let saved = null;
    try { saved = Shop.store ? Shop.store.get('lang', null) : null; } catch (e) { saved = null; }
    const multi = !(Shop.config.features && Shop.config.features.multiLanguage === false);     // switched off: a choice saved earlier no longer counts
    active = (multi && typeof saved === 'string' && find(saved)) ? saved : defaultLang();
    return active;
  }

  function isRtl() {
    const item = find(lang());
    return !!(item && item.rtl);
  }

  function setHtml() {
    const html = document.documentElement;
    if (!html || !html.setAttribute) return;
    html.setAttribute('lang', lang());
    html.setAttribute('dir', isRtl() ? 'rtl' : 'ltr');
  }

  function fill(text, vars) {
    if (!vars) return text;
    return text.replace(/\{(\w+)\}/g, (m, name) => (vars[name] == null ? m : String(vars[name])));
  }

  function t(text, vars) {
    const key = String(text == null ? '' : text);
    const dict = (window.SHOP_I18N || {})[lang()];
    const found = dict && Object.prototype.hasOwnProperty.call(dict, key) ? dict[key] : null;
    return fill(typeof found === 'string' && found ? found : key, vars);
  }

  /* ---- Translating HTML -------------------------------------------------- */

  // Keeps the spaces around a text while swapping the words.
  function swapText(original, translated) {
    const lead = /^\s*/.exec(original)[0];
    const tail = /\s*$/.exec(original)[0];
    return lead + translated + tail;
  }

  function translateText(el) {
    if (el.children && el.children.length) {
      // The element also holds icons or other tags: only touch its own pieces of text.
      Array.prototype.forEach.call(el.childNodes || [], (node) => {
        if (node.nodeType !== 3) return;
        if (node.__i18nText === undefined) node.__i18nText = node.nodeValue;
        const key = node.__i18nText.trim();
        if (!key) return;
        const next = swapText(node.__i18nText, t(key));
        if (node.nodeValue !== next) node.nodeValue = next;
      });
      return;
    }
    if (el.__i18nText === undefined) el.__i18nText = el.textContent || '';   // remember the English text once
    const key = el.__i18nText.trim();
    if (!key) return;
    const next = swapText(el.__i18nText, t(key));
    if (el.textContent !== next) el.textContent = next;
  }

  function translateAttrs(el) {
    const names = String(el.getAttribute('data-i18n-attr') || '').split(',').map((s) => s.trim()).filter(Boolean);
    if (!names.length) return;
    if (!el.__i18nAttrs) el.__i18nAttrs = {};
    names.forEach((name) => {
      if (el.__i18nAttrs[name] === undefined) el.__i18nAttrs[name] = el.getAttribute(name);
      const original = el.__i18nAttrs[name];
      if (original == null || original === '') return;
      const next = t(original);
      if (el.getAttribute(name) !== next) el.setAttribute(name, next);
    });
  }

  function apply(root) {
    const scope = root || document;
    if (!scope || typeof scope.querySelectorAll !== 'function') return;
    const found = Array.prototype.slice.call(scope.querySelectorAll('[data-i18n], [data-i18n-attr]'));
    if (scope.nodeType === 1 && scope.matches && scope.matches('[data-i18n], [data-i18n-attr]')) found.unshift(scope);
    found.forEach((el) => {
      try {
        if (el.hasAttribute('data-i18n')) translateText(el);
        if (el.hasAttribute('data-i18n-attr')) translateAttrs(el);
      } catch (e) { /* one odd element must not stop the rest */ }
    });
  }

  function setLang(code) {
    if (!find(code)) return false;
    const changed = code !== lang();
    active = code;
    try { if (Shop.store) Shop.store.set('lang', code); } catch (e) { /* not saved: still switch for this page */ }
    setHtml();
    try { apply(document); } catch (e) { /* ignore */ }
    if (changed && typeof Shop.emit === 'function') Shop.emit('lang:change', { lang: code, rtl: isRtl() });
    return true;
  }

  Shop.i18n = { t, lang, setLang, isRtl, list, apply };

  // Another tab switched language: follow it.
  if (typeof Shop.on === 'function') {
    Shop.on('storage:lang', function (e) {
      if (!e || e.source !== 'remote') return;
      active = null;
      setHtml();
    });
  }

  try { setHtml(); } catch (e) { /* no document yet: Shop.start() applies it later */ }
})();

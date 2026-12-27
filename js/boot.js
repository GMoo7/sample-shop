/* ==========================================================================
   BOOT  -  the only script a page includes:
     <script src="js/boot.js" data-page="product"></script>
   It loads the settings, the data, every library (in order) and then the
   page's own script (js/pages/<data-page>.js), and finally calls Shop.start().
   To add a library: put the file in js/lib/ and add it to LIBS below.
   ========================================================================== */
(function () {
  'use strict';
  var script = document.currentScript;
  var src = script.getAttribute('src') || 'js/boot.js';
  var root = src.replace(/js\/boot\.js.*$/, '');          // '' on root pages, '../' in sub-folders
  var page = script.getAttribute('data-page') || '';
  var extra = (script.getAttribute('data-extra') || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean);
  var html = document.documentElement;

  window.SHOP_BOOT = { root: root, page: page, version: '1.0.0' };

  // Hide the page until it is ready, and set dark/light before the first paint.
  html.classList.add('shop-loading');
  try {
    var mode = localStorage.getItem('shop-theme-mode') || 'auto';
    var dark = mode === 'dark' || (mode === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    html.setAttribute('data-theme', dark ? 'dark' : 'light');
  } catch (e) { /* storage blocked: stay light */ }

  // Until the scripts are ready, a form must not send itself the plain browser way
  // (that could put what was typed, even a password, into the address bar).
  document.addEventListener('submit', function (e) {
    if (!(window.Shop && window.Shop.isReady)) e.preventDefault();
  }, true);

  var CONFIG = ['config/store.config.js', 'config/themes.js'];
  var DATA = ['data/categories.js', 'data/products.js', 'data/content.js', 'data/i18n.js'];
  var LIBS = [
    'core', 'storage', 'backend', 'i18n', 'money', 'icons', 'art', 'catalog', 'search', 'reviews',
    'cart', 'wishlist', 'compare', 'recent', 'auth', 'payments', 'orders', 'newsletter',
    'analytics', 'seo', 'theme', 'ui', 'forms', 'components', 'layout'
  ].map(function (n) { return 'js/lib/' + n + '.js'; });

  var files = CONFIG.concat(DATA, LIBS, extra);
  if (page) files.push('js/pages/' + page + '.js');

  var pending = files.length;
  var finished = false;
  var failed = false;                    // a file did not arrive (weak connection, busy server)
  var RETRY_KEY = 'shop-boot-retry';

  function finish() {
    if (finished) return;
    finished = true;
    // A missing file breaks the page, so load the page again, once. The mark stops a reload loop
    // when the file is really gone.
    try {
      if (failed && !sessionStorage.getItem(RETRY_KEY)) {
        sessionStorage.setItem(RETRY_KEY, '1');
        location.reload();
        return;
      }
      if (!failed) sessionStorage.removeItem(RETRY_KEY);
    } catch (e) { /* storage blocked: carry on without the retry */ }
    function go() {
      try {
        if (window.Shop && typeof window.Shop.start === 'function') window.Shop.start();
      } catch (err) {
        console.error('[shop] start failed', err);
      }
      html.classList.remove('shop-loading');
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go);
    else go();
  }

  function settle() { if (--pending <= 0) finish(); }

  files.forEach(function (file) {
    var s = document.createElement('script');
    s.src = root + file;
    s.async = false;                       // keep execution order
    s.onload = settle;
    s.onerror = function () { failed = true; console.error('[shop] could not load ' + file); settle(); };
    document.head.appendChild(s);
  });

  // Never leave the page hidden, whatever happens.
  setTimeout(function () { html.classList.remove('shop-loading'); }, 4000);
})();

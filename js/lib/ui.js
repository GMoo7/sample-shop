/* ==========================================================================
   UI  -  the small moving parts every page shares: pop-up messages, dialogs,
   slide-in panels, tabs, accordions, carousels, quantity steppers, countdowns,
   drop-down menus, fade-in on scroll, star ratings, spinners, copy buttons.
   The matching styles are in css/ui.css.

   Public API (Shop.ui):
     toast(message, { type: 'info'|'success'|'error'|'warning', duration, actionLabel, onAction, html })
                               -> { el, close() }   message is plain text (set html: true to pass HTML)
     modal({ title, content, size: 'sm'|'md'|'lg', className, onClose, footer, closable })
                               -> { el, panel, body, close(), setTitle(text) }
     confirm(message, { title, confirmLabel, cancelLabel, danger })  -> Promise<boolean>
     drawer(name)              -> { el, open(), close(), toggle(), isOpen() }
     createDrawer({ name, title, side: 'end'|'start', content, footer, className })  -> same controller
     tabs(root)  accordion(root)  carousel(root, { autoplay, interval, perView })
     qty(root)  countdown(el)  dropdown(root)  reveal(root)
     stars(rating, { size, max })  -> html      spinner({ large, label })  -> html
     loading(buttonEl, isLoading)               copy(text)  -> Promise<boolean>
     closeAll()                closes every open dialog, drawer and menu
     init(root)                wires everything inside root (see the list below)

   Markup that init() looks for:
     [data-tabs] [data-accordion] [data-carousel] [data-qty] [data-countdown="2026-12-31T23:59:59"]
     [data-dropdown] [data-reveal] [data-drawer="name"]
     [data-modal-open="#id"] [data-modal-close] [data-drawer-open="name"] [data-drawer-close]
     [data-copy="text"]
   init() is safe to call again after you add new HTML. New HTML is also picked
   up automatically, so forgetting to call it is not a problem.

   loading(button, true) only switches the button to its busy look: the class
   "is-loading", aria-busy and disabled. The spinner is drawn by css/components.css
   on .btn.is-loading, so do not add a spinner of your own to the button.

   RESERVED NAMES. This file listens on the whole page for the attributes below.
   Do not use them for anything else in your own pages, or a click will do two things:
     data-tabs (with data-tabs-hash, data-tab, data-tab-key)   data-accordion
     data-carousel (with data-per-view, data-per-view-md, data-per-view-sm, data-autoplay,
       data-loop, data-label)
     data-qty, data-qty-minus, data-qty-plus
     data-countdown (with data-countdown-done, data-countdown-hide, data-countdown-wrap)
     data-dropdown, data-dropdown-keep   data-reveal, data-reveal-delay
     data-drawer, data-drawer-open, data-drawer-close
     data-modal-open (with data-modal-title, data-modal-size, data-modal-class), data-modal-close
     data-copy, data-copy-target, data-copy-msg   data-autofocus   data-loading-text
   Written by this file for its own use (do not set them yourself):
     data-idle-html, data-was-disabled, data-toast-key, data-page, data-unit
   The other libraries have their own lists: see the top of components.js and layout.js.

   Events you can listen for (normal DOM events, they bubble):
     tabs:change, accordion:toggle, carousel:change, countdown:done, drawer:open, drawer:close
   (drawer:open / drawer:close are also sent through Shop.on.)

   Safe to change: the numbers in DEFAULTS just below. To change how things
   look, edit css/ui.css, not this file.
   ========================================================================== */
(function () {
  'use strict';

  const Shop = (window.Shop = window.Shop || {});
  const doc = document;

  const DEFAULTS = {
    toastDuration: 4000,          // milliseconds a pop-up message stays
    toastErrorDuration: 6000,     // errors stay a little longer
    toastActionDuration: 7000,    // messages with a button (e.g. Undo) stay longer still
    toastMax: 4,                  // most messages shown at once
    carouselInterval: 5000        // autoplay: time between slides
  };

  /* ---------- small helpers (they work even when another library is missing) ---------- */

  let idCount = 0;
  function nextId(prefix) { return 'ui-' + prefix + '-' + (++idCount); }

  function esc(text) {
    if (Shop.util && typeof Shop.util.esc === 'function') return Shop.util.esc(text);
    return String(text == null ? '' : text).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function t(text, vars) {
    if (Shop.i18n && typeof Shop.i18n.t === 'function') return Shop.i18n.t(text, vars);
    return String(text).replace(/\{(\w+)\}/g, function (m, key) { return vars && vars[key] != null ? vars[key] : m; });
  }

  function icon(name, size, fallback) {
    if (typeof Shop.icon === 'function') return Shop.icon(name, size);
    return '<span aria-hidden="true">' + (fallback || '') + '</span>';
  }

  function emit(name, detail) { if (typeof Shop.emit === 'function') Shop.emit(name, detail); }

  function fire(el, name, detail) {
    el.dispatchEvent(new CustomEvent(name, { bubbles: true, detail: detail || {} }));
  }

  function reducedMotion() {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (err) { return false; }
  }

  function isRtl(el) {
    try { return getComputedStyle(el).direction === 'rtl'; } catch (err) { return false; }
  }

  function clamp(n, min, max) { return Math.min(max, Math.max(min, n)); }

  // Run fn when the element's CSS transition ends (or after a short wait if there is none).
  function afterTransition(el, fn, waitMs, property) {
    let done = false;
    let timer = 0;
    function finish() {
      if (done) return;
      done = true;
      el.removeEventListener('transitionend', onEnd);
      clearTimeout(timer);
      fn();
    }
    function onEnd(e) {
      if (e.target === el && (!property || e.propertyName === property)) finish();
    }
    el.addEventListener('transitionend', onEnd);
    timer = setTimeout(finish, waitMs || 400);
  }

  // Elements inside root that match, plus root itself when it matches.
  function collect(root, selector) {
    const list = Array.from(root.querySelectorAll(selector));
    if (root.nodeType === 1 && root.matches(selector)) list.unshift(root);
    return list;
  }

  // Matches inside root that belong to root and not to a nested widget of the same kind.
  function own(root, selector, scope) {
    return Array.from(root.querySelectorAll(selector)).filter(function (el) {
      return el.parentElement && el.parentElement.closest(scope) === root;
    });
  }

  const FOCUSABLE = 'a[href], area[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), ' +
    'select:not([disabled]), textarea:not([disabled]), summary, [contenteditable="true"], [tabindex]:not([tabindex="-1"])';

  function focusables(root) {
    return Array.from(root.querySelectorAll(FOCUSABLE)).filter(function (el) {
      return !el.closest('[hidden], [inert]') && el.getClientRects().length > 0;
    });
  }

  function setContent(target, content, asHtml) {
    target.textContent = '';
    if (content == null) return;
    if (content.nodeType) target.appendChild(content);
    else if (asHtml) target.innerHTML = String(content);
    else target.textContent = String(content);
  }

  /* ---------- overlays: what modals and drawers share ----------------------
     Keeps a list of what is open so that Esc closes the top one, Tab stays
     inside it, the page behind does not scroll, and focus goes back to the
     button that opened it. */

  const stack = [];
  let locks = 0;

  function lockScroll() {
    if (locks++ > 0) return;
    const root = doc.documentElement;
    const scrollbar = window.innerWidth - root.clientWidth;
    root.classList.add('is-scroll-locked');
    if (scrollbar > 0) doc.body.style.paddingInlineEnd = scrollbar + 'px';   // stops the page jumping sideways
  }

  function unlockScroll() {
    if (locks === 0 || --locks > 0) return;
    doc.documentElement.classList.remove('is-scroll-locked');
    doc.body.style.paddingInlineEnd = '';
  }

  function pushOverlay(overlay) {
    if (!overlay.opener) overlay.opener = doc.activeElement;
    stack.push(overlay);
    lockScroll();
  }

  function popOverlay(overlay, keepFocus) {
    const at = stack.indexOf(overlay);
    if (at < 0) return;
    stack.splice(at, 1);
    unlockScroll();
    const opener = overlay.opener;
    if (!keepFocus && opener && opener !== doc.body && opener.isConnected && typeof opener.focus === 'function') {
      try { opener.focus({ preventScroll: true }); } catch (err) { /* ignore */ }
    }
  }

  function focusInside(panel) {
    const wanted = panel.querySelector('[autofocus], [data-autofocus]');
    const target = wanted && wanted.getClientRects().length ? wanted : panel;
    try { target.focus({ preventScroll: true }); } catch (err) { /* ignore */ }
  }

  function trapTab(e) {
    const top = stack[stack.length - 1];
    if (!top) return;
    const items = focusables(top.panel);
    if (!items.length) { e.preventDefault(); top.panel.focus(); return; }
    const first = items[0];
    const last = items[items.length - 1];
    const active = doc.activeElement;
    if (!top.panel.contains(active) || active === top.panel) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    } else if (e.shiftKey && active === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  }

  /* ---------- toast: short messages at the bottom of the screen ------------ */

  let toastStackEl = null;
  const TOAST_ICONS = { info: 'info', success: 'check-circle', error: 'alert', warning: 'alert' };
  const TOAST_GLYPHS = { info: 'i', success: '&#10003;', error: '!', warning: '!' };

  function toastStack() {
    if (toastStackEl && toastStackEl.isConnected) return toastStackEl;
    toastStackEl = doc.createElement('div');
    toastStackEl.className = 'toast-stack';
    toastStackEl.setAttribute('role', 'log');
    toastStackEl.setAttribute('aria-live', 'polite');
    toastStackEl.setAttribute('aria-relevant', 'additions');
    toastStackEl.setAttribute('aria-label', t('Notifications'));
    doc.body.appendChild(toastStackEl);
    return toastStackEl;
  }

  const toastControllers = new WeakMap();

  function toast(message, opts) {
    opts = opts || {};
    if (!doc.body) return { el: null, close: function () {} };
    const type = TOAST_ICONS[opts.type] ? opts.type : 'info';
    const holder = toastStack();
    const hasAction = !!(opts.actionLabel && typeof opts.onAction === 'function');
    let duration = opts.duration;
    if (duration == null) {
      duration = hasAction ? DEFAULTS.toastActionDuration
        : type === 'error' ? DEFAULTS.toastErrorDuration : DEFAULTS.toastDuration;
    }

    // The same message again: restart its clock instead of stacking a copy.
    const key = type + '|' + (message && message.nodeType ? nextId('node') : String(message));
    if (!hasAction) {
      const twin = Array.from(holder.children).find(function (el) {
        return el.getAttribute('data-toast-key') === key && !el.classList.contains('is-leaving');
      });
      if (twin && toastControllers.has(twin)) {
        const again = toastControllers.get(twin);
        again.restart(duration);
        return again;
      }
    }

    const el = doc.createElement('div');
    el.className = 'toast toast--' + type;
    el.setAttribute('data-toast-key', key);
    el.innerHTML = '<span class="toast__icon">' + icon(TOAST_ICONS[type], 20, TOAST_GLYPHS[type]) + '</span>' +
      '<div class="toast__msg"></div>';
    setContent(el.querySelector('.toast__msg'), message, opts.html === true);

    let timer = 0;
    let remaining = duration;
    let startedAt = 0;
    let closed = false;

    function close() {
      if (closed) return;
      closed = true;
      clearTimeout(timer);
      el.classList.add('is-leaving');
      el.classList.remove('is-visible');
      afterTransition(el, function () { el.remove(); }, 350);
    }
    function run() {
      clearTimeout(timer);
      if (closed || !(remaining > 0)) return;
      startedAt = Date.now();
      timer = setTimeout(close, remaining);
    }
    function pause() {
      if (!startedAt) return;
      clearTimeout(timer);
      remaining = Math.max(800, remaining - (Date.now() - startedAt));
      startedAt = 0;
    }
    function restart(ms) {
      remaining = ms;
      el.classList.remove('is-bumped');
      void el.offsetWidth;
      el.classList.add('is-bumped');
      run();
    }

    if (hasAction) {
      const action = doc.createElement('button');
      action.type = 'button';
      action.className = 'toast__action';
      action.textContent = opts.actionLabel;
      action.addEventListener('click', function () {
        try { opts.onAction(); } finally { close(); }
      });
      el.appendChild(action);
    }

    const dismiss = doc.createElement('button');
    dismiss.type = 'button';
    dismiss.className = 'toast__close';
    dismiss.setAttribute('aria-label', t('Dismiss'));
    dismiss.innerHTML = icon('close', 16, '&times;');
    dismiss.addEventListener('click', close);
    el.appendChild(dismiss);

    el.addEventListener('mouseenter', pause);
    el.addEventListener('mouseleave', run);
    el.addEventListener('focusin', pause);
    el.addEventListener('focusout', run);

    holder.appendChild(el);
    while (holder.children.length > DEFAULTS.toastMax) holder.firstElementChild.remove();
    void el.offsetWidth;                       // lets the slide-in animation start
    el.classList.add('is-visible');
    run();

    const controller = { el: el, close: close, restart: restart };
    toastControllers.set(el, controller);
    return controller;
  }

  /* ---------- modal: a dialog in the middle of the screen ------------------ */

  function modal(opts) {
    opts = opts || {};
    const size = ['sm', 'md', 'lg'].indexOf(opts.size) >= 0 ? opts.size : 'md';
    const closable = opts.closable !== false;
    const titleId = nextId('modal-title');

    const root = doc.createElement('div');
    root.className = 'modal modal--' + size + (opts.className ? ' ' + opts.className : '');
    root.innerHTML =
      '<div class="modal__panel" role="dialog" aria-modal="true" tabindex="-1">' +
        '<div class="modal__header">' +
          '<h2 class="modal__title" id="' + titleId + '"></h2>' +
          (closable ? '<button type="button" class="modal__close" data-modal-close aria-label="' + esc(t('Close')) + '">' +
            icon('close', 20, '&times;') + '</button>' : '') +
        '</div>' +
        '<div class="modal__body"></div>' +
      '</div>';

    const panel = root.querySelector('.modal__panel');
    const titleEl = root.querySelector('.modal__title');
    const body = root.querySelector('.modal__body');

    function setTitle(text) {
      const has = text != null && text !== '';
      titleEl.textContent = has ? String(text) : '';
      root.classList.toggle('modal--untitled', !has);
      if (has) { panel.setAttribute('aria-labelledby', titleId); panel.removeAttribute('aria-label'); }
      else { panel.removeAttribute('aria-labelledby'); panel.setAttribute('aria-label', opts.label || t('Dialog')); }
    }
    setTitle(opts.title);
    setContent(body, opts.content, true);

    if (opts.footer != null && opts.footer !== '') {
      const footer = doc.createElement('div');
      footer.className = 'modal__footer';
      setContent(footer, opts.footer, true);
      panel.appendChild(footer);
    }

    const overlay = { el: root, panel: panel, closable: closable, opener: opts.opener || null, close: close };
    let closed = false;

    function close() {
      if (closed) return;
      closed = true;
      root.classList.remove('is-open');
      popOverlay(overlay);
      if (typeof opts.onClose === 'function') {
        try { opts.onClose(); } catch (err) { console.error('[shop] modal onClose failed', err); }
      }
      afterTransition(root, function () {
        if (typeof opts.onClosed === 'function') opts.onClosed();   // used by [data-modal-open] to put content back
        root.remove();
      }, 350, 'opacity');
    }

    // A click on the dark area closes; a text selection dragged out of the panel does not.
    let pressedOutside = false;
    root.addEventListener('pointerdown', function (e) { pressedOutside = e.target === root; });
    root.addEventListener('click', function (e) {
      if (e.target === root) {
        if (closable && pressedOutside) close();
        return;
      }
      const closer = e.target.closest('[data-modal-close]');
      if (closer && root.contains(closer)) close();
    });

    doc.body.appendChild(root);
    pushOverlay(overlay);
    init(body);
    void root.offsetWidth;
    root.classList.add('is-open');
    focusInside(panel);

    return { el: root, panel: panel, body: body, close: close, setTitle: setTitle };
  }

  function confirmDialog(message, opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      let answer = false;
      const text = doc.createElement('p');
      text.className = 'modal__message';
      text.id = nextId('confirm');
      text.textContent = message == null ? '' : String(message);

      const footer = doc.createDocumentFragment();
      const no = doc.createElement('button');
      no.type = 'button';
      no.className = 'btn btn--outline';
      no.textContent = opts.cancelLabel || t('Cancel');
      const yes = doc.createElement('button');
      yes.type = 'button';
      yes.className = 'btn ' + (opts.danger ? 'btn--danger' : 'btn--primary');
      yes.textContent = opts.confirmLabel || t('Confirm');
      footer.appendChild(no);
      footer.appendChild(yes);

      const dialog = modal({
        title: opts.title || t('Please confirm'),
        content: text,
        footer: footer,
        size: 'sm',
        className: 'modal--confirm',
        onClose: function () { resolve(answer); }
      });
      dialog.panel.setAttribute('role', 'alertdialog');
      dialog.panel.setAttribute('aria-describedby', text.id);
      no.addEventListener('click', function () { dialog.close(); });
      yes.addEventListener('click', function () { answer = true; dialog.close(); });
      (opts.danger ? no : yes).focus();          // for risky actions the safe button is the default
    });
  }

  // <button data-modal-open="#size-guide">  opens the content of  <div id="size-guide" hidden data-modal-title="Size guide">
  const openSources = new WeakSet();

  function openModalFrom(source, trigger) {
    if (openSources.has(source)) return null;
    const pick = function (name) {
      return (trigger && trigger.getAttribute(name)) || source.getAttribute(name) || '';
    };
    const isTemplate = source.tagName === 'TEMPLATE';
    const content = isTemplate ? source.content.cloneNode(true) : doc.createDocumentFragment();
    if (!isTemplate) while (source.firstChild) content.appendChild(source.firstChild);
    openSources.add(source);
    const dialog = modal({
      title: pick('data-modal-title') || source.getAttribute('aria-label') || '',
      size: pick('data-modal-size'),
      className: pick('data-modal-class'),
      content: content,
      opener: trigger || null,
      onClosed: function () {
        if (!isTemplate) while (dialog.body.firstChild) source.appendChild(dialog.body.firstChild);
        openSources.delete(source);
      }
    });
    return dialog;
  }

  /* ---------- drawer: a panel that slides in from the side ----------------- */

  const drawerControllers = new WeakMap();
  let backdropEl = null;
  let activeDrawer = null;

  function drawerBackdrop() {
    if (backdropEl && backdropEl.isConnected) return backdropEl;
    backdropEl = doc.createElement('div');
    backdropEl.className = 'drawer-backdrop';
    backdropEl.addEventListener('click', function () { if (activeDrawer) activeDrawer.close(); });
    doc.body.appendChild(backdropEl);
    return backdropEl;
  }

  function findDrawer(name) {
    if (name && name.nodeType === 1) return name;
    return Array.from(doc.querySelectorAll('[data-drawer]')).find(function (el) {
      return el.getAttribute('data-drawer') === String(name);
    }) || null;
  }

  function drawer(name) {
    const el = findDrawer(name);
    if (!el) {
      // Nothing with that name on this page: hand back a harmless stand-in so callers do not crash.
      const none = function () {};
      return { el: null, open: none, close: none, toggle: none, isOpen: function () { return false; } };
    }
    if (drawerControllers.has(el)) return drawerControllers.get(el);

    const drawerName = el.getAttribute('data-drawer') || '';
    el.classList.add('drawer');
    if (!el.hasAttribute('role')) el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('tabindex', '-1');
    const title = el.querySelector('.drawer__title');
    if (title) {
      if (!title.id) title.id = nextId('drawer-title');
      el.setAttribute('aria-labelledby', title.id);
    } else if (!el.hasAttribute('aria-label')) {
      el.setAttribute('aria-label', drawerName || t('Panel'));
    }
    el.hidden = true;
    el.classList.remove('is-open');

    let isOpen = false;
    let overlay = null;

    const controller = {
      el: el,
      isOpen: function () { return isOpen; },
      open: function (opener) {
        if (isOpen) return;
        let from = opener && opener.nodeType === 1 ? opener : doc.activeElement;
        if (activeDrawer && activeDrawer !== controller) {
          // Only one drawer at a time. If the button was inside the old drawer, go back to what opened that one.
          if (activeDrawer.el.contains(from)) from = activeDrawer.opener();
          activeDrawer.close(true);
        }
        isOpen = true;
        activeDrawer = controller;
        el.hidden = false;
        const shade = drawerBackdrop();
        void el.offsetWidth;
        el.classList.add('is-open');
        shade.classList.add('is-open');
        overlay = { el: el, panel: el, closable: true, opener: from, close: controller.close };
        pushOverlay(overlay);
        focusInside(el);
        fire(el, 'drawer:open', { name: drawerName });
        emit('drawer:open', { name: drawerName, el: el });
      },
      close: function (keepFocus) {
        if (!isOpen) return;
        isOpen = false;
        el.classList.remove('is-open');
        if (activeDrawer === controller) {
          activeDrawer = null;
          if (backdropEl) backdropEl.classList.remove('is-open');
        }
        popOverlay(overlay, keepFocus === true);
        afterTransition(el, function () { if (!isOpen) el.hidden = true; }, 400, 'transform');
        fire(el, 'drawer:close', { name: drawerName });
        emit('drawer:close', { name: drawerName, el: el });
      },
      toggle: function (opener) { if (isOpen) controller.close(); else controller.open(opener); },
      opener: function () { return overlay ? overlay.opener : null; }
    };
    drawerControllers.set(el, controller);
    return controller;
  }

  function createDrawer(opts) {
    opts = opts || {};
    const name = opts.name || nextId('drawer');
    let el = findDrawer(name);
    const isNew = !el;
    if (isNew) {
      el = doc.createElement('aside');
      el.className = 'drawer';
      el.setAttribute('data-drawer', name);
      el.hidden = true;
      el.innerHTML =
        '<div class="drawer__panel">' +
          '<div class="drawer__header">' +
            '<h2 class="drawer__title"></h2>' +
            '<button type="button" class="drawer__close" data-drawer-close aria-label="' + esc(t('Close')) + '">' +
              icon('close', 20, '&times;') + '</button>' +
          '</div>' +
          '<div class="drawer__body"></div>' +
        '</div>';
      doc.body.appendChild(el);
    }
    if (opts.className) String(opts.className).split(/\s+/).filter(Boolean).forEach(function (c) { el.classList.add(c); });
    if (opts.side) el.classList.toggle('drawer--start', opts.side === 'start');

    const title = el.querySelector('.drawer__title');
    if (title && opts.title != null) title.textContent = String(opts.title);
    const body = el.querySelector('.drawer__body');
    if (body && opts.content != null) setContent(body, opts.content, true);
    if (opts.footer != null) {
      let footer = el.querySelector('.drawer__footer');
      if (!footer) {
        footer = doc.createElement('div');
        footer.className = 'drawer__footer';
        (el.querySelector('.drawer__panel') || el).appendChild(footer);
      }
      setContent(footer, opts.footer, true);
    }
    const controller = drawer(el);
    init(el);
    return controller;
  }

  /* ---------- tabs ---------------------------------------------------------- */

  const tabsControllers = new WeakMap();
  const hashTabs = new Set();

  function tabs(root) {
    if (!root || root.nodeType !== 1) return null;
    if (tabsControllers.has(root)) {
      const existing = tabsControllers.get(root);
      existing.refresh();
      return existing;
    }
    if (!root.hasAttribute('data-tabs')) root.setAttribute('data-tabs', '');
    const useHash = root.hasAttribute('data-tabs-hash');
    let tabEls = [];
    let panels = [];
    let keys = [];
    let current = -1;

    function read() {
      tabEls = own(root, '.tabs__tab, [role="tab"]', '[data-tabs]');
      panels = own(root, '.tabs__panel, [role="tabpanel"]', '[data-tabs]');
      const list = tabEls[0] && tabEls[0].closest('.tabs__list, [role="tablist"]');
      if (list) list.setAttribute('role', 'tablist');
      tabEls.forEach(function (tab, i) {
        const panel = panels[i];
        // The name used in the address bar: data-tab="reviews" on the tab, or the panel's own id.
        if (!tab.hasAttribute('data-tab-key')) {
          tab.setAttribute('data-tab-key', tab.getAttribute('data-tab') || (panel && panel.id) || '');
        }
        if (!tab.id) tab.id = nextId('tab');
        tab.setAttribute('role', 'tab');
        if (tab.tagName === 'BUTTON' && !tab.hasAttribute('type')) tab.type = 'button';
        if (panel) {
          if (!panel.id) panel.id = nextId('tabpanel');
          panel.setAttribute('role', 'tabpanel');
          panel.setAttribute('aria-labelledby', tab.id);
          tab.setAttribute('aria-controls', panel.id);
        }
      });
      keys = tabEls.map(function (tab) { return tab.getAttribute('data-tab-key'); });
    }

    function indexFromHash() {
      if (!useHash) return -1;
      let hash = '';
      try { hash = decodeURIComponent(location.hash.slice(1)); } catch (err) { hash = location.hash.slice(1); }
      return hash ? keys.indexOf(hash) : -1;
    }

    function select(index, how) {
      how = how || {};
      if (typeof index === 'string') index = keys.indexOf(index);
      else if (index && index.nodeType === 1) index = Math.max(tabEls.indexOf(index), panels.indexOf(index));
      if (!(index >= 0 && index < tabEls.length)) return;
      const changed = index !== current;
      current = index;
      tabEls.forEach(function (tab, i) {
        const on = i === index;
        tab.setAttribute('aria-selected', on ? 'true' : 'false');
        tab.setAttribute('tabindex', on ? '0' : '-1');
        tab.classList.toggle('is-active', on);
      });
      panels.forEach(function (panel, i) {
        panel.hidden = i !== index;
        panel.classList.toggle('is-active', i === index);
      });
      if (how.focus) tabEls[index].focus();
      if (how.user && useHash && keys[index]) {
        try { history.replaceState(history.state, '', '#' + encodeURIComponent(keys[index])); } catch (err) { /* file:// in some browsers */ }
      }
      if (changed && !how.silent) fire(root, 'tabs:change', { index: index, tab: tabEls[index], panel: panels[index] || null });
    }

    let firstRun = true;
    function refresh() {
      read();
      if (!tabEls.length) return;
      // First time: the address bar wins, then a tab marked in the HTML. Later: keep what is showing.
      let start = firstRun ? indexFromHash() : -1;
      if (start < 0) start = tabEls.findIndex(function (tab) { return tab.getAttribute('aria-selected') === 'true'; });
      if (start < 0) start = tabEls.findIndex(function (tab) { return tab.classList.contains('is-active'); });
      firstRun = false;
      current = -1;
      select(start < 0 ? 0 : start, { silent: true });
    }

    root.addEventListener('click', function (e) {
      const tab = e.target.closest('.tabs__tab, [role="tab"]');
      const index = tab ? tabEls.indexOf(tab) : -1;
      if (index < 0 || tab.disabled) return;
      if (tab.tagName === 'A') e.preventDefault();
      select(index, { user: true });
    });

    root.addEventListener('keydown', function (e) {
      const tab = e.target.closest && e.target.closest('.tabs__tab, [role="tab"]');
      const index = tab ? tabEls.indexOf(tab) : -1;
      if (index < 0) return;
      const forward = isRtl(tab) ? 'ArrowLeft' : 'ArrowRight';
      const back = isRtl(tab) ? 'ArrowRight' : 'ArrowLeft';
      let next = -1;
      if (e.key === forward) next = index + 1;
      else if (e.key === back) next = index - 1;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = tabEls.length - 1;
      else return;
      e.preventDefault();
      const count = tabEls.length;
      const step = e.key === back || e.key === 'End' ? -1 : 1;
      next = (next + count) % count;
      for (let tries = 0; tries < count && tabEls[next].disabled; tries++) next = (next + step + count) % count;
      select(next, { user: true, focus: true });
    });

    const controller = {
      el: root,
      select: function (which) { select(which, { user: true }); },
      index: function () { return current; },
      refresh: refresh,
      applyHash: function () {
        const index = indexFromHash();
        if (index < 0) return;
        select(index);
        root.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' });
      }
    };
    tabsControllers.set(root, controller);
    if (useHash) hashTabs.add(controller);
    refresh();
    return controller;
  }

  /* ---------- accordion ----------------------------------------------------- */

  const accordionControllers = new WeakMap();
  const accordionItems = new WeakSet();
  const slideTokens = new WeakMap();

  // Open or close a panel with a height animation. No wrapper element needed.
  function slide(panel, open, instant) {
    const token = (slideTokens.get(panel) || 0) + 1;
    slideTokens.set(panel, token);
    function clear() {
      panel.style.height = '';
      panel.style.overflow = '';
      panel.style.paddingBlock = '';
    }
    if (instant || reducedMotion() || !panel.isConnected || panel.getClientRects().length === 0 && !panel.hidden) {
      clear();
      panel.hidden = !open;
      return;
    }
    if (open) {
      const wasHidden = panel.hidden;
      const from = wasHidden ? 0 : panel.getBoundingClientRect().height;
      panel.hidden = false;
      clear();
      const to = panel.getBoundingClientRect().height;
      panel.style.overflow = 'hidden';
      panel.style.height = from + 'px';
      if (wasHidden) panel.style.paddingBlock = '0px';
      void panel.offsetHeight;
      panel.style.height = to + 'px';
      panel.style.paddingBlock = '';
    } else {
      if (panel.hidden) { clear(); return; }
      panel.style.overflow = 'hidden';
      panel.style.height = panel.getBoundingClientRect().height + 'px';
      void panel.offsetHeight;
      panel.style.height = '0px';
      panel.style.paddingBlock = '0px';
    }
    afterTransition(panel, function () {
      if (slideTokens.get(panel) !== token) return;      // a newer open/close took over
      clear();
      if (!open) panel.hidden = true;
    }, 450, 'height');
  }

  function accordion(root) {
    if (!root || root.nodeType !== 1) return null;
    if (accordionControllers.has(root)) {
      const existing = accordionControllers.get(root);
      existing.refresh();
      return existing;
    }
    if (!root.hasAttribute('data-accordion')) root.setAttribute('data-accordion', '');
    const single = function () { return root.getAttribute('data-accordion') === 'single'; };

    function items() { return own(root, '.accordion__item', '[data-accordion]'); }
    function parts(item) {
      return {
        trigger: item.querySelector('.accordion__trigger'),
        panel: item.querySelector('.accordion__panel')
      };
    }

    function setOpen(item, open, instant) {
      const p = parts(item);
      if (!p.trigger || !p.panel) return;
      const was = p.trigger.getAttribute('aria-expanded') === 'true';
      item.classList.toggle('is-open', open);
      p.trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
      slide(p.panel, open, instant);
      if (was !== open && !instant) fire(root, 'accordion:toggle', { item: item, open: open });
    }

    function toggle(item, open) {
      const p = parts(item);
      if (!p.trigger) return;
      const next = open == null ? p.trigger.getAttribute('aria-expanded') !== 'true' : !!open;
      if (next && single()) items().forEach(function (other) { if (other !== item) setOpen(other, false); });
      setOpen(item, next);
    }

    function refresh() {
      let openSeen = false;
      items().forEach(function (item) {
        if (accordionItems.has(item)) {
          if (item.classList.contains('is-open')) openSeen = true;
          return;
        }
        const p = parts(item);
        if (!p.trigger || !p.panel) return;
        accordionItems.add(item);
        if (p.trigger.tagName === 'BUTTON' && !p.trigger.hasAttribute('type')) p.trigger.type = 'button';
        if (!p.trigger.id) p.trigger.id = nextId('accordion-trigger');
        if (!p.panel.id) p.panel.id = nextId('accordion-panel');
        p.trigger.setAttribute('aria-controls', p.panel.id);
        p.panel.setAttribute('role', 'region');
        p.panel.setAttribute('aria-labelledby', p.trigger.id);
        let open = item.classList.contains('is-open');
        if (open && single() && openSeen) open = false;       // 'single' allows one open item
        if (open) openSeen = true;
        setOpen(item, open, true);
      });
    }

    root.addEventListener('click', function (e) {
      const trigger = e.target.closest('.accordion__trigger');
      if (!trigger) return;
      const item = trigger.closest('.accordion__item');
      if (!item || item.parentElement.closest('[data-accordion]') !== root) return;
      if (trigger.tagName === 'A') e.preventDefault();
      toggle(item);
    });

    const pick = function (which) { return typeof which === 'number' ? items()[which] : which; };
    const controller = {
      el: root,
      open: function (which) { const item = pick(which); if (item) toggle(item, true); },
      close: function (which) { const item = pick(which); if (item) toggle(item, false); },
      toggle: function (which) { const item = pick(which); if (item) toggle(item); },
      refresh: refresh
    };
    accordionControllers.set(root, controller);
    refresh();
    return controller;
  }

  /* ---------- carousel ------------------------------------------------------ */

  const carouselControllers = new WeakMap();

  // How many slides to show on tablet and phone when the page only says the desktop number.
  function fewer(perView) {
    return {
      tablet: perView >= 3 ? Math.min(3, perView - 1) : perView,
      phone: perView >= 4 ? 2 : 1
    };
  }

  function carousel(root, opts) {
    if (!root || root.nodeType !== 1) return null;
    if (carouselControllers.has(root)) {
      const existing = carouselControllers.get(root);
      existing.refresh();
      return existing;
    }
    const track = root.querySelector('.carousel__track');
    if (!track) return null;
    opts = opts || {};
    if (!root.hasAttribute('data-carousel')) root.setAttribute('data-carousel', '');
    root.classList.add('carousel');

    // Slides per screen: desktop from data-per-view, fewer on smaller screens.
    const num = function (name) { const n = parseInt(root.getAttribute(name), 10); return n > 0 ? n : 0; };
    const desktop = (opts.perView > 0 ? Math.round(opts.perView) : 0) || num('data-per-view') || 1;
    const auto = fewer(desktop);
    root.style.setProperty('--pv', String(desktop));
    root.style.setProperty('--pv-md', String(num('data-per-view-md') || auto.tablet));
    root.style.setProperty('--pv-sm', String(num('data-per-view-sm') || auto.phone));

    // Autoplay: data-autoplay="5000" (milliseconds) or the options.
    let interval = 0;
    const attr = root.getAttribute('data-autoplay');
    if (opts.autoplay === false) interval = 0;
    else if (typeof opts.autoplay === 'number' && opts.autoplay > 0) interval = opts.autoplay;
    else if (opts.autoplay === true) interval = opts.interval > 0 ? opts.interval : DEFAULTS.carouselInterval;
    else if (attr != null && attr !== 'false') interval = parseInt(attr, 10) > 0 ? parseInt(attr, 10) : (opts.interval > 0 ? opts.interval : DEFAULTS.carouselInterval);
    if (interval && interval < 1500) interval = 1500;
    const autoplay = interval > 0 && !reducedMotion();
    const loop = autoplay || root.hasAttribute('data-loop');

    if (!root.hasAttribute('aria-label') && !root.hasAttribute('aria-labelledby')) {
      root.setAttribute('aria-label', root.getAttribute('data-label') || t('Carousel'));
    }
    root.setAttribute('role', 'region');
    root.setAttribute('aria-roledescription', t('carousel'));

    // Remove leftovers (for example when the HTML was copied from an already-built carousel).
    Array.from(root.querySelectorAll('.carousel__btn, .carousel__dots')).forEach(function (el) {
      if (el.closest('[data-carousel]') === root) el.remove();
    });

    function makeButton(kind, label, iconName, glyph) {
      const btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'carousel__btn carousel__btn--' + kind;
      btn.setAttribute('aria-label', label);
      btn.innerHTML = icon(iconName, 20, glyph);
      return btn;
    }
    const prevBtn = makeButton('prev', t('Previous'), 'chevron-left', '&#8249;');
    const nextBtn = makeButton('next', t('Next'), 'chevron-right', '&#8250;');
    const dots = doc.createElement('div');
    dots.className = 'carousel__dots';
    root.appendChild(prevBtn);
    root.appendChild(nextBtn);
    root.appendChild(dots);

    let pauseBtn = null;
    if (autoplay) {
      pauseBtn = doc.createElement('button');
      pauseBtn.type = 'button';
      pauseBtn.className = 'carousel__pause';
      pauseBtn.setAttribute('aria-label', t('Pause slideshow'));
      pauseBtn.setAttribute('aria-pressed', 'false');
      dots.appendChild(pauseBtn);
    }

    let slides = [];
    let perView = 1;
    let pages = 1;
    let starts = [0];
    let page = 0;
    let frame = 0;
    let timer = 0;
    let userPaused = false;
    let hovering = false;
    let focused = false;

    function startEdge(rect, rtl, pad) { return rtl ? rect.right - pad : rect.left + pad; }

    function currentIndex() {
      if (!slides.length) return 0;
      const rtl = isRtl(track);
      const pad = parseFloat(getComputedStyle(track).paddingInlineStart) || 0;
      const edge = startEdge(track.getBoundingClientRect(), rtl, pad);
      let best = 0;
      let bestDistance = Infinity;
      slides.forEach(function (slide, i) {
        const distance = Math.abs(startEdge(slide.getBoundingClientRect(), rtl, 0) - edge);
        if (distance < bestDistance) { bestDistance = distance; best = i; }
      });
      return best;
    }

    function pageOf(index) {
      let best = 0;
      let bestDistance = Infinity;
      starts.forEach(function (start, p) {
        const distance = Math.abs(start - index);
        if (distance <= bestDistance) { bestDistance = distance; best = p; }
      });
      return best;
    }

    function scrollToIndex(index, instant) {
      const slide = slides[clamp(index, 0, slides.length - 1)];
      if (!slide) return;
      const rtl = isRtl(track);
      const pad = parseFloat(getComputedStyle(track).paddingInlineStart) || 0;
      const delta = startEdge(slide.getBoundingClientRect(), rtl, 0) - startEdge(track.getBoundingClientRect(), rtl, pad);
      if (Math.abs(delta) < 1) return;
      track.scrollBy({ left: delta, behavior: instant || reducedMotion() ? 'auto' : 'smooth' });
    }

    function go(toPage, instant) {
      if (pages <= 1) return;
      const target = loop ? (toPage + pages) % pages : clamp(toPage, 0, pages - 1);
      scrollToIndex(starts[target], instant);
    }

    function sync() {
      const now = pageOf(currentIndex());
      const changed = now !== page;
      page = now;
      Array.from(dots.querySelectorAll('.carousel__dot')).forEach(function (dot, i) {
        if (i === page) dot.setAttribute('aria-current', 'true');
        else dot.removeAttribute('aria-current');
      });
      const atStart = !loop && page <= 0;
      const atEnd = !loop && page >= pages - 1;
      prevBtn.setAttribute('aria-disabled', atStart ? 'true' : 'false');
      nextBtn.setAttribute('aria-disabled', atEnd ? 'true' : 'false');
      if (changed) fire(root, 'carousel:change', { page: page, pages: pages, index: starts[page] });
    }

    function measure() {
      slides = Array.from(track.children).filter(function (el) { return !el.hidden; });
      const count = slides.length;
      if (count && track.clientWidth > 0) {
        const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
        const width = slides[0].getBoundingClientRect().width;
        const inner = track.clientWidth - (parseFloat(getComputedStyle(track).paddingInlineStart) || 0) * 2;
        perView = width > 0 ? Math.max(1, Math.round((inner + gap) / (width + gap))) : 1;
      }
      const newPages = count > perView ? Math.ceil(count / perView) : 1;
      starts = [];
      for (let p = 0; p < newPages; p++) starts.push(Math.min(p * perView, Math.max(0, count - perView)));

      // Only touch the page when the number of dots really changed.
      if (newPages !== pages || dots.querySelectorAll('.carousel__dot').length !== (newPages > 1 ? newPages : 0)) {
        Array.from(dots.querySelectorAll('.carousel__dot')).forEach(function (dot) { dot.remove(); });
        if (newPages > 1) {
          const frag = doc.createDocumentFragment();
          for (let p = 0; p < newPages; p++) {
            const dot = doc.createElement('button');
            dot.type = 'button';
            dot.className = 'carousel__dot';
            dot.setAttribute('data-page', String(p));
            dot.setAttribute('aria-label', t('Go to slide {n}', { n: p + 1 }));
            frag.appendChild(dot);
          }
          dots.insertBefore(frag, pauseBtn);
        }
      }
      pages = newPages;
      root.classList.toggle('carousel--static', pages <= 1);
      root.classList.toggle('carousel--has-dots', pages > 1);
      sync();
    }

    function stop() { clearTimeout(timer); timer = 0; }
    function play() {
      stop();
      if (!autoplay || userPaused || hovering || focused || pages <= 1) return;
      timer = setTimeout(function tick() {
        timer = 0;
        if (!root.isConnected) return;                    // the carousel was removed from the page
        if (!doc.hidden) go(page + 1);
        play();
      }, interval);
    }

    prevBtn.addEventListener('click', function () {
      if (prevBtn.getAttribute('aria-disabled') === 'true') return;
      go(page - 1);
      play();
    });
    nextBtn.addEventListener('click', function () {
      if (nextBtn.getAttribute('aria-disabled') === 'true') return;
      go(page + 1);
      play();
    });
    dots.addEventListener('click', function (e) {
      const dot = e.target.closest('.carousel__dot');
      if (dot) { go(parseInt(dot.getAttribute('data-page'), 10) || 0); play(); return; }
      if (pauseBtn && e.target.closest('.carousel__pause')) {
        userPaused = !userPaused;
        pauseBtn.setAttribute('aria-pressed', userPaused ? 'true' : 'false');
        pauseBtn.setAttribute('aria-label', userPaused ? t('Play slideshow') : t('Pause slideshow'));
        root.classList.toggle('is-paused', userPaused);
        play();
      }
    });
    track.addEventListener('scroll', function () {
      if (frame) return;
      frame = requestAnimationFrame(function () { frame = 0; sync(); });
    }, { passive: true });

    if (autoplay) {
      root.addEventListener('mouseenter', function () { hovering = true; stop(); });
      root.addEventListener('mouseleave', function () { hovering = false; play(); });
      root.addEventListener('focusin', function () { focused = true; stop(); });
      root.addEventListener('focusout', function (e) {
        if (e.relatedTarget && root.contains(e.relatedTarget)) return;
        focused = false;
        play();
      });
    }

    if (window.ResizeObserver) {
      let resizeFrame = 0;
      new ResizeObserver(function () {
        if (resizeFrame) return;
        resizeFrame = requestAnimationFrame(function () { resizeFrame = 0; measure(); });
      }).observe(track);
    } else {
      window.addEventListener('resize', measure);
    }

    const controller = {
      el: root,
      next: function () { go(page + 1); },
      prev: function () { go(page - 1); },
      go: function (toPage, instant) { go(toPage, instant); },
      page: function () { return page; },
      pages: function () { return pages; },
      play: function () { userPaused = false; play(); },
      pause: function () { userPaused = true; stop(); },
      refresh: measure
    };
    carouselControllers.set(root, controller);
    measure();
    play();
    return controller;
  }

  /* ---------- quantity stepper ---------------------------------------------- */

  function qtyParts(root) {
    return {
      input: root.querySelector('.qty__input, input'),
      minus: root.querySelector('[data-qty-minus]'),
      plus: root.querySelector('[data-qty-plus]')
    };
  }

  function qtyLimits(input) {
    let min = input.getAttribute('min');
    let max = input.getAttribute('max');
    let step = parseFloat(input.getAttribute('step'));
    min = min == null || min === '' || isNaN(Number(min)) ? 1 : Number(min);
    max = max == null || max === '' || isNaN(Number(max)) ? Infinity : Number(max);
    if (max < min) max = min;
    if (!(step > 0)) step = 1;
    return { min: min, max: max, step: step };
  }

  function qtyValue(input, limits) {
    const n = parseFloat(input.value);
    return isNaN(n) ? limits.min : n;
  }

  function qtySync(root) {
    const p = qtyParts(root);
    if (!p.input) return;
    const limits = qtyLimits(p.input);
    const value = qtyValue(p.input, limits);
    const off = p.input.disabled || p.input.readOnly;
    if (p.minus) p.minus.disabled = off || value <= limits.min;
    if (p.plus) p.plus.disabled = off || value >= limits.max;
  }

  // Keep a typed value inside min/max. Returns true when it had to be changed.
  function qtyClamp(input) {
    const limits = qtyLimits(input);
    let value = qtyValue(input, limits);
    if (Number.isInteger(limits.step) && Number.isInteger(limits.min)) value = Math.round(value);
    value = clamp(value, limits.min, limits.max);
    if (String(value) === input.value) return false;
    input.value = String(value);
    return true;
  }

  function qtySet(root, value, silent) {
    const p = qtyParts(root);
    if (!p.input || p.input.disabled || p.input.readOnly) return;
    const limits = qtyLimits(p.input);
    const before = p.input.value;
    p.input.value = String(clamp(value, limits.min, limits.max));
    qtySync(root);
    if (!silent && p.input.value !== before) {
      p.input.dispatchEvent(new Event('input', { bubbles: true }));
      p.input.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  function qtyStep(root, direction) {
    const p = qtyParts(root);
    if (!p.input) return;
    const limits = qtyLimits(p.input);
    const next = qtyValue(p.input, limits) + direction * limits.step;
    qtySet(root, Math.round(next * 1000) / 1000);
  }

  function qty(root) {
    if (!root || root.nodeType !== 1) return null;
    if (!root.hasAttribute('data-qty')) root.setAttribute('data-qty', '');
    const p = qtyParts(root);
    if (!p.input) return null;
    [p.minus, p.plus].forEach(function (btn) {
      if (btn && btn.tagName === 'BUTTON' && !btn.hasAttribute('type')) btn.type = 'button';
    });
    qtySync(root);
    return {
      el: root,
      value: function () { return qtyValue(p.input, qtyLimits(p.input)); },
      set: function (value, silent) { qtySet(root, Number(value), silent); },
      refresh: function () { qtySync(root); }
    };
  }

  /* ---------- countdown ----------------------------------------------------- */

  const countdownControllers = new WeakMap();
  const liveCountdowns = new Set();
  let countdownTimer = 0;

  // "2026-12-31T23:59:59" (local time), "2026-12-31" (end of that day),
  // or "+3d" / "+12h" / "+45m" from now. The "+" form restarts on every page load: for demos only.
  function parseDeadline(text) {
    const value = String(text == null ? '' : text).trim();
    if (!value) return null;
    const relative = /^\+(\d+(?:\.\d+)?)\s*([dhms])$/i.exec(value);
    if (relative) {
      const unit = { d: 86400000, h: 3600000, m: 60000, s: 1000 }[relative[2].toLowerCase()];
      return Date.now() + parseFloat(relative[1]) * unit;
    }
    const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    const time = day ? new Date(+day[1], +day[2] - 1, +day[3], 23, 59, 59).getTime() : new Date(value).getTime();
    return isNaN(time) ? null : time;
  }

  function tickCountdowns() {
    liveCountdowns.forEach(function (item) {
      if (!item.el.isConnected) { liveCountdowns.delete(item); return; }
      item.update();
    });
    if (!liveCountdowns.size) { clearInterval(countdownTimer); countdownTimer = 0; }
  }

  function countdown(el) {
    if (!el || el.nodeType !== 1) return null;
    if (countdownControllers.has(el)) return countdownControllers.get(el);
    const end = parseDeadline(el.getAttribute('data-countdown'));
    if (end == null) return null;                          // not a date: leave the element as it is

    el.classList.add('countdown');
    el.setAttribute('role', 'timer');
    const units = [['days', t('Days')], ['hours', t('Hours')], ['mins', t('Min')], ['secs', t('Sec')]];
    el.innerHTML = units.map(function (unit) {
      return '<span class="countdown__box"><span class="countdown__num" data-unit="' + unit[0] + '">00</span>' +
        '<span class="countdown__label">' + esc(unit[1]) + '</span></span>';
    }).join('');
    const boxes = {};
    units.forEach(function (unit) { boxes[unit[0]] = el.querySelector('[data-unit="' + unit[0] + '"]'); });

    const item = {
      el: el,
      update: function () {
        const left = Math.max(0, end - Date.now());
        const total = Math.floor(left / 1000);
        const values = {
          days: Math.floor(total / 86400),
          hours: Math.floor((total % 86400) / 3600),
          mins: Math.floor((total % 3600) / 60),
          secs: total % 60
        };
        Object.keys(values).forEach(function (key) {
          const text = String(values[key]).padStart(2, '0');
          if (boxes[key] && boxes[key].textContent !== text) boxes[key].textContent = text;
        });
        if (left <= 0) {
          liveCountdowns.delete(item);
          el.classList.add('is-done');
          const doneText = el.getAttribute('data-countdown-done');
          if (doneText != null && doneText !== '') el.textContent = doneText;
          if (el.hasAttribute('data-countdown-hide')) (el.closest('[data-countdown-wrap]') || el).hidden = true;
          fire(el, 'countdown:done');
        }
      }
    };
    const controller = { el: el, end: end, stop: function () { liveCountdowns.delete(item); } };
    countdownControllers.set(el, controller);
    liveCountdowns.add(item);
    item.update();
    if (!countdownTimer && liveCountdowns.size) countdownTimer = setInterval(tickCountdowns, 1000);
    return controller;
  }

  /* ---------- dropdown menu ------------------------------------------------- */

  const dropdownControllers = new WeakMap();
  const openDropdowns = new Set();

  function dropdown(root) {
    if (!root || root.nodeType !== 1) return null;
    if (dropdownControllers.has(root)) return dropdownControllers.get(root);
    const toggle = root.querySelector('.dropdown__toggle');
    const menu = root.querySelector('.dropdown__menu');
    if (!toggle || !menu) return null;
    if (!root.hasAttribute('data-dropdown')) root.setAttribute('data-dropdown', '');

    if (!menu.id) menu.id = nextId('dropdown');
    if (toggle.tagName === 'BUTTON' && !toggle.hasAttribute('type')) toggle.type = 'button';
    toggle.setAttribute('aria-haspopup', 'true');
    toggle.setAttribute('aria-controls', menu.id);
    toggle.setAttribute('aria-expanded', 'false');
    menu.hidden = true;
    root.classList.remove('is-open');

    let isOpen = false;
    function items() { return focusables(menu); }

    function place() {
      menu.classList.remove('is-flipped', 'is-up');
      const rect = menu.getBoundingClientRect();
      const view = doc.documentElement;
      if (rect.right > view.clientWidth - 4 || rect.left < 4) menu.classList.add('is-flipped');
      if (rect.bottom > view.clientHeight - 4 && toggle.getBoundingClientRect().top > rect.height + 8) menu.classList.add('is-up');
    }

    const controller = {
      el: root,
      isOpen: function () { return isOpen; },
      open: function (focusItem) {
        if (!isOpen) {
          openDropdowns.forEach(function (other) { if (!other.el.contains(root)) other.close(); });
          isOpen = true;
          menu.hidden = false;
          root.classList.add('is-open');
          toggle.setAttribute('aria-expanded', 'true');
          openDropdowns.add(controller);
          place();
        }
        const list = items();
        if (focusItem === 'first' && list[0]) list[0].focus();
        if (focusItem === 'last' && list.length) list[list.length - 1].focus();
      },
      close: function (focusToggle) {
        if (!isOpen) return;
        isOpen = false;
        menu.hidden = true;
        root.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
        openDropdowns.delete(controller);
        if (focusToggle) toggle.focus();
      },
      toggle: function () { if (isOpen) controller.close(); else controller.open(); }
    };

    root.addEventListener('keydown', function (e) {
      if (e.target.closest('[data-dropdown]') !== root) return;       // a nested menu handles its own keys
      const typing = e.target.matches('input, select, textarea');
      if (e.key === 'Escape') {
        if (!isOpen) return;
        e.preventDefault();
        e.stopPropagation();
        controller.close(true);
        return;
      }
      if (e.key === 'Tab') { controller.close(); return; }
      if (typing) return;
      const down = e.key === 'ArrowDown';
      const up = e.key === 'ArrowUp';
      if (toggle.contains(e.target)) {
        if (down || up) { e.preventDefault(); controller.open(down ? 'first' : 'last'); }
        return;
      }
      if (!isOpen) return;
      const list = items();
      if (!list.length) return;
      const at = list.indexOf(doc.activeElement);
      let next = -1;
      if (down) next = at < 0 ? 0 : (at + 1) % list.length;
      else if (up) next = at < 0 ? list.length - 1 : (at - 1 + list.length) % list.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = list.length - 1;
      else return;
      e.preventDefault();
      list[next].focus();
    });

    root.addEventListener('focusout', function (e) {
      if (isOpen && e.relatedTarget && !root.contains(e.relatedTarget)) controller.close();
    });

    dropdownControllers.set(root, controller);
    return controller;
  }

  function closeDropdowns(except) {
    openDropdowns.forEach(function (ctl) { if (ctl !== except) ctl.close(); });
  }

  /* ---------- reveal: fade things in as they scroll into view --------------- */

  const revealSeen = new WeakSet();
  let revealObserver = null;

  function reveal(root) {
    root = root && root.nodeType ? root : doc;
    const els = collect(root, '[data-reveal]').filter(function (el) { return !revealSeen.has(el); });
    if (!els.length) return;
    const show = function (el) { el.classList.add('is-visible'); };
    els.forEach(function (el) { revealSeen.add(el); });
    if (!('IntersectionObserver' in window) || reducedMotion()) { els.forEach(show); return; }

    doc.documentElement.classList.add('js-reveal');        // css/ui.css only hides things once this is set
    if (!revealObserver) {
      revealObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          show(entry.target);
          revealObserver.unobserve(entry.target);
        });
      }, { rootMargin: '0px 0px -6% 0px', threshold: 0.05 });
    }
    els.forEach(function (el) {
      const delay = parseInt(el.getAttribute('data-reveal-delay'), 10);
      if (delay > 0) el.style.setProperty('--reveal-delay', delay + 'ms');
      revealObserver.observe(el);
    });
  }

  /* ---------- small bits: stars, spinner, loading button, copy -------------- */

  function stars(rating, opts) {
    opts = opts || {};
    const max = opts.max > 0 ? Math.round(opts.max) : 5;
    const size = opts.size > 0 ? opts.size : 16;
    const value = clamp(Number(rating) || 0, 0, max);
    const rounded = Math.round(value * 2) / 2;
    let out = '';
    for (let i = 1; i <= max; i++) {
      if (rounded >= i) out += icon('star', size, '&#9733;');
      else if (rounded >= i - 0.5) out += icon('star-half', size, '&#9733;');
      else out += icon('star-empty', size, '&#9734;');
    }
    const shown = String(Math.round(value * 10) / 10);
    return '<span class="stars"><span class="stars__icons" aria-hidden="true">' + out + '</span>' +
      '<span class="u-sr-only ui-sr-only">' +
      esc(max === 5 ? t('{rating} out of 5', { rating: shown }) : t('{rating} out of {max}', { rating: shown, max: max })) +
      '</span></span>';
  }

  function spinner(opts) {
    opts = opts || {};
    return '<span class="spinner' + (opts.large ? ' spinner--lg' : '') + '" role="status">' +
      '<span class="u-sr-only ui-sr-only">' + esc(opts.label || t('Loading…')) + '</span></span>';
  }

  // Busy state for a button: no double clicks, same width, optional data-loading-text="Saving…".
  function loading(button, isLoading) {
    if (!button || button.nodeType !== 1) return;
    const busy = button.classList.contains('is-loading');
    if (isLoading) {
      if (busy) return;
      button.setAttribute('data-was-disabled', button.disabled ? '1' : '0');
      const width = button.getBoundingClientRect().width;
      if (width > 0) button.style.minWidth = Math.ceil(width) + 'px';
      const text = button.getAttribute('data-loading-text');
      if (text) {
        button.setAttribute('data-idle-html', button.innerHTML);
        button.textContent = text;
      }
      button.classList.add('is-loading');
      button.setAttribute('aria-busy', 'true');
      button.disabled = true;
    } else {
      if (!busy) return;
      button.classList.remove('is-loading');
      button.removeAttribute('aria-busy');
      button.disabled = button.getAttribute('data-was-disabled') === '1';
      button.removeAttribute('data-was-disabled');
      button.style.minWidth = '';
      if (button.hasAttribute('data-idle-html')) {
        button.innerHTML = button.getAttribute('data-idle-html');
        button.removeAttribute('data-idle-html');
      }
    }
  }

  function copyFallback(text) {
    // Works on pages opened by double-click (file://), where the modern clipboard may be blocked.
    const area = doc.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.setAttribute('aria-hidden', 'true');
    area.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;padding:0;border:0;opacity:0;';
    const active = doc.activeElement;
    (stack.length ? stack[stack.length - 1].panel : doc.body).appendChild(area);
    let ok = false;
    try {
      area.select();
      area.setSelectionRange(0, text.length);
      ok = doc.execCommand('copy');
    } catch (err) { ok = false; }
    area.remove();
    if (active && typeof active.focus === 'function') { try { active.focus({ preventScroll: true }); } catch (err) { /* ignore */ } }
    return ok;
  }

  function copy(text) {
    text = String(text == null ? '' : text);
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return copyFallback(text); });
    }
    return Promise.resolve(copyFallback(text));
  }

  /* ---------- page-wide listeners (set up once) ------------------------------ */

  let bound = false;

  function safeQuery(selector) {
    try { return selector ? doc.querySelector(selector) : null; } catch (err) { return null; }
  }

  function onClick(e) {
    const target = e.target && e.target.nodeType === 1 ? e.target : null;
    if (!target) return;

    // Drop-down menus: open/close on the button, close on an outside click or after picking an item.
    const toggle = target.closest('.dropdown__toggle');
    const toggleRoot = toggle && toggle.closest('[data-dropdown]');
    const toggleCtl = toggleRoot ? dropdown(toggleRoot) : null;
    openDropdowns.forEach(function (ctl) {
      if (ctl !== toggleCtl && !ctl.el.contains(target)) ctl.close();
    });
    if (toggleCtl) {
      if (toggle.tagName === 'A') e.preventDefault();
      if (!toggle.disabled) toggleCtl.toggle();
      return;
    }
    const picked = target.closest('.dropdown__menu a, .dropdown__menu button');
    if (picked && !picked.closest('[data-dropdown-keep]')) {
      const owner = picked.closest('[data-dropdown]');
      const ctl = owner && dropdownControllers.get(owner);
      if (ctl) ctl.close();
    }

    // Quantity stepper buttons.
    const stepBtn = target.closest('[data-qty-minus], [data-qty-plus]');
    if (stepBtn) {
      const stepper = stepBtn.closest('[data-qty], .qty');
      if (stepper && !stepBtn.disabled) qtyStep(stepper, stepBtn.hasAttribute('data-qty-plus') ? 1 : -1);
      return;
    }

    const drawerOpener = target.closest('[data-drawer-open]');
    if (drawerOpener) {
      const ctl = drawer(drawerOpener.getAttribute('data-drawer-open'));
      if (ctl.el) { e.preventDefault(); ctl.open(drawerOpener); }
      return;
    }

    const drawerCloser = target.closest('[data-drawer-close]');
    if (drawerCloser) {
      const host = drawerCloser.closest('[data-drawer]');
      if (host) drawer(host).close();
      else if (activeDrawer) activeDrawer.close();
      return;
    }

    const modalOpener = target.closest('[data-modal-open]');
    if (modalOpener) {
      const source = safeQuery(modalOpener.getAttribute('data-modal-open'));
      if (source) { e.preventDefault(); openModalFrom(source, modalOpener); }
      return;
    }

    const copier = target.closest('[data-copy], [data-copy-target]');
    if (copier) {
      let text = copier.getAttribute('data-copy') || '';
      const from = safeQuery(copier.getAttribute('data-copy-target'));
      if (!text && from) text = 'value' in from ? from.value : from.textContent.trim();
      if (!text) return;
      e.preventDefault();
      copy(text).then(function (ok) {
        toast(ok ? (copier.getAttribute('data-copy-msg') || t('Copied')) : t('Could not copy. Please select the text and copy it yourself.'),
          { type: ok ? 'success' : 'error' });
      });
    }
  }

  function onKeydown(e) {
    if (e.key === 'Escape') {
      if (openDropdowns.size) { closeDropdowns(); return; }
      const top = stack[stack.length - 1];
      if (top && top.closable !== false) { e.preventDefault(); top.close(); }
    } else if (e.key === 'Tab') {
      trapTab(e);
    }
  }

  // Typed quantities are pulled back inside min/max before any page script reads them.
  function onQtyChange(e) {
    const input = e.target;
    if (!input || input.nodeType !== 1 || input.tagName !== 'INPUT') return;
    const stepper = input.closest('[data-qty]');
    if (!stepper) return;
    if (e.type === 'change') qtyClamp(input);
    qtySync(stepper);
  }

  function onHashChange() {
    hashTabs.forEach(function (ctl) {
      if (!ctl.el.isConnected) { hashTabs.delete(ctl); return; }
      ctl.applyHash();
    });
  }

  function bindGlobal() {
    if (bound) return;
    bound = true;
    doc.addEventListener('click', onClick);
    doc.addEventListener('keydown', onKeydown);
    doc.addEventListener('change', onQtyChange, true);
    doc.addEventListener('input', onQtyChange, true);
    window.addEventListener('hashchange', onHashChange);
  }

  /* ---------- init: wire up whatever is inside root -------------------------- */

  const WIDGETS = [
    ['[data-tabs]', tabs],
    ['[data-accordion]', accordion],
    ['[data-carousel]', function (el) { return carousel(el); }],
    ['[data-qty]', qty],
    ['[data-countdown]', countdown],
    ['[data-dropdown]', dropdown],
    ['[data-drawer]', drawer]
  ];
  // Things this file adds to the page itself: no need to look inside them.
  const OWN_PARTS = '.toast-stack, .toast, .drawer-backdrop, .carousel__btn, .carousel__dots, .carousel__dot, .carousel__pause, .countdown__box';

  let observer = null;

  function safely(fn, el) {
    try { fn(el); } catch (err) { console.error('[shop] ui could not set up', el, err); }
  }

  function init(root) {
    root = root && root.nodeType ? root : doc;
    bindGlobal();
    WIDGETS.forEach(function (widget) {
      collect(root, widget[0]).forEach(function (el) { safely(widget[1], el); });
      // New HTML placed inside an existing widget (slides, tabs, questions): let that widget re-read itself.
      if (root.nodeType === 1 && root.parentElement) {
        const parent = root.parentElement.closest(widget[0]);
        if (parent) safely(widget[1], parent);
      }
    });
    safely(reveal, root);
    watch();
  }

  // New HTML added later by page scripts is wired up automatically.
  function watch() {
    if (observer || !window.MutationObserver || !doc.body) return;
    observer = new MutationObserver(function (records) {
      const added = new Set();
      records.forEach(function (record) {
        record.addedNodes.forEach(function (node) {
          if (node.nodeType === 1 && !node.matches(OWN_PARTS)) added.add(node);
        });
      });
      added.forEach(function (node) { if (node.isConnected) init(node); });
    });
    observer.observe(doc.body, { childList: true, subtree: true });
  }

  function closeAll() {
    closeDropdowns();
    stack.slice().reverse().forEach(function (overlay) { overlay.close(); });
  }

  Shop.ui = {
    toast: toast,
    modal: modal,
    confirm: confirmDialog,
    drawer: drawer,
    createDrawer: createDrawer,
    tabs: tabs,
    accordion: accordion,
    carousel: carousel,
    qty: qty,
    countdown: countdown,
    dropdown: dropdown,
    reveal: reveal,
    stars: stars,
    spinner: spinner,
    loading: loading,
    copy: copy,
    closeAll: closeAll,
    init: init,
    defaults: DEFAULTS
  };
})();

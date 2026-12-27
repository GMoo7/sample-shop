/* ==========================================================================
   THEME  -  colours, dark mode, corner roundness and fonts.

   What it does: reads the colour preset you picked in config/store.config.js
   (theme.preset, see config/themes.js), adds any single-value changes from
   theme.overrides, and writes them into the page as CSS variables. It also
   switches between light and dark.

   Public API (Shop.theme):
     init()                  run once at page start (Shop.start does this)
     mode()                  'light' | 'dark' | 'auto'  (what was chosen)
     setMode(mode)           save the visitor's choice and switch now
     toggle()                flip between light and dark
     isDark()                true when the page is showing dark colours
     presets()               [{ id, label, colors, darkColors, radius }]
     preset()                id of the active preset, e.g. 'terracotta'
     setPreset(id)           switch preset (saved as a config override)
     setOverride(path, val)  change one value live and save it, e.g.
                               setOverride('colors.primary', '#0a66c2')
                               setOverride('darkColors.bg', '#101010')
                               setOverride('radius', '4px')
                               setOverride('fontDisplay', 'Georgia, serif')
                             pass null or '' as the value to remove it.
                             You can also pass one object: { 'colors.primary': '#..', radius: '4px' }
     clearOverrides()        remove every saved colour / radius / font change
     apply()                 rebuild the <style id="shop-theme"> block
   Emits 'theme:change' with { mode, dark, preset }.

   Good to know:
   - If you override only 'primary' (or 'accent'), the matching hover, soft and
     text-on-top colours are worked out for you, and dark mode gets a lighter
     version of the same colour. Set them yourself to take control.
   - features.darkMode = false means the shop never goes dark by itself:
     it uses theme.mode from the config ('auto' then counts as light).

   Safe to change: nothing here needs editing to restyle the shop. Change
   colours in config/themes.js and config/store.config.js instead.
   ========================================================================== */
(function () {
  'use strict';

  const Shop = (window.Shop = window.Shop || {});
  const html = document.documentElement;

  const MODES = ['light', 'dark', 'auto'];
  const RAW_KEY = 'shop-theme-mode';      // read by js/boot.js before the first paint
  const STYLE_ID = 'shop-theme';
  const WHITE = [255, 255, 255];
  const BLACK = [0, 0, 0];

  let started = false;
  let lastSignature = '';
  let baseTheme = null;                   // theme settings exactly as written in the config file
  const memory = {};                      // used only when browser storage is blocked

  /* ---------- settings and storage --------------------------------------- */

  function config() { return Shop.config || window.SHOP_CONFIG || {}; }

  function themeCfg() {
    const cfg = config();
    if (!cfg.theme || typeof cfg.theme !== 'object') cfg.theme = {};
    return cfg.theme;
  }

  function themes() { return window.SHOP_THEMES || {}; }

  function clone(value) { return value == null ? value : JSON.parse(JSON.stringify(value)); }

  function isObject(value) { return !!value && typeof value === 'object' && !Array.isArray(value); }

  // Copy b over a. Empty values in b (null, undefined, '') are skipped so they never wipe a setting.
  function merge(a, b) {
    const out = isObject(a) ? a : {};
    Object.keys(b || {}).forEach(function (key) {
      const value = b[key];
      if (value == null || value === '') return;
      out[key] = isObject(value) ? merge(isObject(out[key]) ? out[key] : {}, value) : value;
    });
    return out;
  }

  function fileTheme() {
    if (!baseTheme) {
      const file = Shop.configDefaults || window.SHOP_CONFIG;
      baseTheme = clone((file && file.theme) || themeCfg()) || {};
    }
    return baseTheme;
  }

  function prefix() { return config().storagePrefix || 'shop:'; }

  function storeGet(key, fallback) {
    if (Shop.store && typeof Shop.store.get === 'function') return Shop.store.get(key, fallback);
    try {
      const raw = localStorage.getItem(prefix() + key);
      if (raw != null) return JSON.parse(raw);
    } catch (err) { /* storage blocked or broken value */ }
    return key in memory ? memory[key] : fallback;
  }

  function storeSet(key, value) {
    if (Shop.store && typeof Shop.store.set === 'function') { Shop.store.set(key, value); return; }
    memory[key] = value;
    try { localStorage.setItem(prefix() + key, JSON.stringify(value)); } catch (err) { /* keep it in memory */ }
  }

  /* ---------- colour maths (only for hex colours like #b4532a) ------------ */

  function parseHex(value) {
    const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(value == null ? '' : value).trim());
    if (!match) return null;
    let hex = match[1];
    if (hex.length === 3) hex = hex.replace(/./g, '$&$&');
    return [0, 2, 4].map(function (i) { return parseInt(hex.slice(i, i + 2), 16); });
  }

  function toHex(rgb) {
    return '#' + rgb.map(function (n) {
      return Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
    }).join('');
  }

  // Blend colour a towards colour b. amount 0 = all a, 1 = all b.
  function mix(a, b, amount) {
    return a.map(function (n, i) { return n + (b[i] - n) * amount; });
  }

  function luminance(rgb) {
    const lin = rgb.map(function (n) {
      const c = n / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  }

  function contrast(a, b) {
    const la = luminance(a);
    const lb = luminance(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  }

  // Text colour that is readable on top of the given colour.
  function inkOn(rgb) {
    return contrast(rgb, WHITE) >= contrast(rgb, [17, 17, 17]) ? '#ffffff' : '#111111';
  }

  // Make a brand colour light enough to be seen on a dark background.
  function liftForDark(rgb, darkBg) {
    let out = rgb;
    for (let i = 0; i < 12 && contrast(out, darkBg) < 4.5; i++) out = mix(out, WHITE, 0.1);
    return out;
  }

  function has(map, key) { return !!map && map[key] != null && map[key] !== ''; }

  // Fill in hover / soft / text-on-top for a brand colour the owner changed.
  function fillCompanions(map, overrides, name, rgb, dark) {
    const surface = parseHex(map.surface) || (dark ? [24, 24, 24] : WHITE);
    if (!has(overrides, name + '-ink')) map[name + '-ink'] = inkOn(rgb);
    if (!has(overrides, name + '-soft')) map[name + '-soft'] = toHex(mix(rgb, surface, dark ? 0.8 : 0.88));
    if (name === 'primary' && !has(overrides, 'primary-hover')) {
      map['primary-hover'] = toHex(mix(rgb, dark ? WHITE : BLACK, 0.16));
    }
  }

  function deriveBrand(light, dark, ovLight, ovDark) {
    ['primary', 'accent'].forEach(function (name) {
      const lightRgb = has(ovLight, name) ? parseHex(ovLight[name]) : null;
      if (lightRgb) {
        fillCompanions(light, ovLight, name, lightRgb, false);
        if (!has(ovDark, name)) {
          const lifted = liftForDark(lightRgb, parseHex(dark.surface) || [24, 24, 24]);
          dark[name] = toHex(lifted);
          fillCompanions(dark, ovDark, name, lifted, true);
        }
      }
      const darkRgb = has(ovDark, name) ? parseHex(ovDark[name]) : null;
      if (darkRgb) fillCompanions(dark, ovDark, name, darkRgb, true);
    });
  }

  /* ---------- building the CSS ------------------------------------------- */

  // Keep saved values from breaking out of the style block.
  function cleanValue(value) { return String(value).replace(/[{}<>;\n\r]/g, '').trim(); }

  function filled(map) {
    const out = {};
    Object.keys(map || {}).forEach(function (key) { if (has(map, key)) out[key] = map[key]; });
    return out;
  }

  function colourLines(map) {
    return Object.keys(map)
      .filter(function (key) { return /^[a-z0-9-]+$/i.test(key) && has(map, key); })
      .map(function (key) { return '  --c-' + key + ': ' + cleanValue(map[key]) + ';'; });
  }

  function presetId() {
    const all = themes();
    const wanted = themeCfg().preset;
    if (wanted && all[wanted]) return wanted;
    return Object.keys(all)[0] || '';
  }

  function buildCss() {
    const preset = themes()[presetId()] || {};
    const ov = themeCfg().overrides || {};
    const ovLight = filled(ov.colors);
    const ovDark = filled(ov.darkColors);
    const light = Object.assign({}, preset.colors, ovLight);
    const dark = Object.assign({}, preset.darkColors, ovDark);
    deriveBrand(light, dark, ovLight, ovDark);

    const shape = [];
    const radius = has(ov, 'radius') ? ov.radius : preset.radius;
    const fontDisplay = has(ov, 'fontDisplay') ? ov.fontDisplay : preset.fontDisplay;
    const fontBody = has(ov, 'fontBody') ? ov.fontBody : preset.fontBody;
    if (radius != null && radius !== '') shape.push('  --radius: ' + cleanValue(radius) + ';');
    if (fontDisplay) shape.push('  --font-display: ' + cleanValue(fontDisplay) + ';');
    if (fontBody) shape.push('  --font-body: ' + cleanValue(fontBody) + ';');

    // Light colours apply whenever the page is not dark, so a light-only change never leaks into dark mode.
    return [
      ':root {\n' + shape.join('\n') + '\n}',
      ':root:not([data-theme="dark"]) {\n' + colourLines(light).join('\n') + '\n}',
      '[data-theme="dark"] {\n' + colourLines(dark).join('\n') + '\n}'
    ].join('\n');
  }

  function apply() {
    let style = document.getElementById(STYLE_ID);
    if (!style) {
      style = document.createElement('style');
      style.id = STYLE_ID;
    }
    const css = buildCss();
    if (style.textContent !== css) style.textContent = css;
    // Always last in <head>, so it wins over css/tokens.css.
    if (document.head && document.head.lastElementChild !== style) document.head.appendChild(style);
    html.setAttribute('data-theme-preset', presetId());
    updateMeta();
    return css;
  }

  // Colour of the browser bar on phones.
  function updateMeta() {
    if (!document.head) return;
    let colour = '';
    try { colour = getComputedStyle(html).getPropertyValue('--c-bg').trim(); } catch (err) { /* ignore */ }
    if (!colour) return;
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'theme-color');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', colour);
  }

  /* ---------- light / dark ------------------------------------------------ */

  function darkModeAllowed() {
    const features = config().features;
    return !(features && features.darkMode === false);
  }

  function configMode() {
    const m = themeCfg().mode;
    return MODES.indexOf(m) >= 0 ? m : 'auto';
  }

  function mode() {
    if (!darkModeAllowed()) return configMode() === 'dark' ? 'dark' : 'light';
    const saved = storeGet('theme-mode', null);
    return MODES.indexOf(saved) >= 0 ? saved : configMode();
  }

  function systemDark() {
    try { return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches); }
    catch (err) { return false; }
  }

  function isDark() {
    const m = mode();
    return m === 'dark' || (m === 'auto' && systemDark());
  }

  function mirror() {
    try { localStorage.setItem(RAW_KEY, mode()); } catch (err) { /* storage blocked */ }
  }

  function applyMode() {
    html.setAttribute('data-theme', isDark() ? 'dark' : 'light');
    mirror();
    updateMeta();
  }

  // Tell the rest of the shop, but only when something really changed.
  function announce() {
    const style = document.getElementById(STYLE_ID);
    const detail = { mode: mode(), dark: isDark(), preset: presetId() };
    const signature = [detail.mode, detail.dark, detail.preset, style ? style.textContent : ''].join('|');
    if (signature === lastSignature) return;
    lastSignature = signature;
    if (typeof Shop.emit === 'function') Shop.emit('theme:change', detail);
  }

  function refresh() {
    apply();
    applyMode();
    announce();
  }

  function setMode(next) {
    if (MODES.indexOf(next) < 0) return mode();
    storeSet('theme-mode', next);
    refresh();
    return mode();
  }

  function toggle() { return setMode(isDark() ? 'light' : 'dark'); }

  /* ---------- presets and saved changes ----------------------------------- */

  function presets() {
    const all = themes();
    return Object.keys(all).map(function (id) {
      const p = all[id] || {};
      return { id: id, label: p.label || id, colors: p.colors || {}, darkColors: p.darkColors || {}, radius: p.radius || '' };
    });
  }

  function savedOverrides() {
    const saved = storeGet('config-overrides', {});
    return isObject(saved) ? clone(saved) : {};
  }

  // Make target look like source without replacing target itself,
  // so code that already holds Shop.config.theme keeps seeing fresh values.
  function syncInto(target, source) {
    Object.keys(target).forEach(function (key) { if (!(key in source)) delete target[key]; });
    Object.keys(source).forEach(function (key) {
      if (isObject(source[key]) && isObject(target[key])) syncInto(target[key], source[key]);
      else target[key] = source[key];
    });
  }

  // Rebuild the in-memory theme settings: the config file plus what was saved.
  function rebuildThemeConfig(saved) {
    const next = merge(clone(fileTheme()) || {}, (saved && saved.theme) || {});
    if (!isObject(next.overrides)) next.overrides = {};
    syncInto(themeCfg(), next);
  }

  let reloading = false;

  function reloadFromSaved(saved) {
    reloading = true;
    try {
      // core.js re-reads every saved setting (not only the theme) and tells the other libraries.
      if (typeof Shop.reloadConfig === 'function') Shop.reloadConfig();
    } finally { reloading = false; }
    rebuildThemeConfig(saved);                    // also right when browser storage is blocked
  }

  function saveThemeChange(change) {
    fileTheme();                                  // remember the file's values before the first change
    const saved = savedOverrides();
    if (!isObject(saved.theme)) saved.theme = {};
    change(saved.theme);
    storeSet('config-overrides', saved);
    reloadFromSaved(saved);
    refresh();
  }

  function setPreset(id) {
    if (!themes()[id]) return false;
    saveThemeChange(function (theme) { theme.preset = id; });
    return true;
  }

  function writePath(target, path, value) {
    const parts = String(path).split('.').filter(Boolean);
    if (!parts.length) return;
    const last = parts.pop();
    let node = target;
    for (let i = 0; i < parts.length; i++) {
      if (!isObject(node[parts[i]])) {
        if (value == null || value === '') return;      // nothing to remove
        node[parts[i]] = {};
      }
      node = node[parts[i]];
    }
    if (value == null || value === '') delete node[last];
    else node[last] = value;
  }

  function setOverride(path, value) {
    const changes = isObject(path) ? path : {};
    if (!isObject(path)) changes[path] = value;
    saveThemeChange(function (theme) {
      if (!isObject(theme.overrides)) theme.overrides = {};
      Object.keys(changes).forEach(function (key) { writePath(theme.overrides, key, changes[key]); });
    });
  }

  function clearOverrides() {
    saveThemeChange(function (theme) { delete theme.overrides; });
  }

  /* ---------- start ------------------------------------------------------- */

  function init() {
    fileTheme();
    apply();
    applyMode();
    lastSignature = '';
    const style = document.getElementById(STYLE_ID);
    lastSignature = [mode(), isDark(), presetId(), style ? style.textContent : ''].join('|');
    if (started) return;
    started = true;

    // Follow the device when the mode is 'auto'.
    try {
      const media = window.matchMedia('(prefers-color-scheme: dark)');
      const onSystemChange = function () { if (mode() === 'auto') { applyMode(); announce(); } };
      if (media.addEventListener) media.addEventListener('change', onSystemChange);
      else if (media.addListener) media.addListener(onSystemChange);
    } catch (err) { /* very old browser: no auto switching */ }

    // Keep other open tabs (and the admin customizer preview) in step.
    if (typeof Shop.on === 'function') {
      Shop.on('storage:theme-mode', function () { applyMode(); announce(); });
      Shop.on('storage:config-overrides', function (info) {
        if (reloading) return;
        if (info && info.source === 'remote') reloadFromSaved(savedOverrides());   // changed in another tab
        else rebuildThemeConfig(savedOverrides());
        refresh();
      });
      // Someone saved settings and called Shop.reloadConfig(): show the result.
      Shop.on('config:change', function () { if (!reloading) refresh(); });
    }
  }

  Shop.theme = {
    init: init,
    mode: mode,
    setMode: setMode,
    toggle: toggle,
    isDark: isDark,
    presets: presets,
    preset: presetId,
    setPreset: setPreset,
    setOverride: setOverride,
    clearOverrides: clearOverrides,
    apply: apply
  };
})();

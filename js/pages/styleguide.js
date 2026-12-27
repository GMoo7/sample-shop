/* ==========================================================================
   STYLE GUIDE PAGE  -  styleguide.html
   A living reference of the design system: colours, type, components,
   interactive parts, shop pieces, icons, product drawings and layout helpers.
   Every example shows the real thing and, underneath, the code to copy.

   How it works: each section of the page has a "build" function below that
   writes a list of examples. A section is only drawn when you scroll near
   it, so the page opens fast.

   Public API: none (this is a page script).

   Safe to change: the lists of colours, tokens and examples. To add an
   example, add one  ex({ title, html })  entry to a group.
   Inside example HTML these short codes are swapped for the real thing:
     {i:cart}  {i:cart:16}     an icon           ->  Shop.icon('cart', 16)
     {banner:room}             a drawn banner    ->  Shop.art.banner('room')
     {avatar:Sam Taylor}       a drawn avatar    ->  Shop.art.avatar('Sam Taylor')
     {money:249}               a price           ->  Shop.money.format(249)
   ========================================================================== */
(function () {
  'use strict';

  Shop.ready(function () {
    const { esc, qs, qsa, debounce, throttle, url } = Shop.util;
    const t = Shop.i18n.t;
    const ui = Shop.ui;
    const C = Shop.components;
    const docEl = document.documentElement;
    const main = qs('#main');
    const sections = qsa('[data-sg-section]');
    if (!main || !sections.length) return;

    Shop.seo.set({
      title: t('Style guide'),
      description: t('A living reference of this shop\'s design system: colours, type, components, icons and drawings.')
    });

    /* ====================================================================
       Helpers
       ==================================================================== */

    // Remove the shared indent and the empty first and last lines of a snippet.
    function tidy(text) {
      const lines = String(text).replace(/\t/g, '  ').split('\n');
      while (lines.length && !lines[0].trim()) lines.shift();
      while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
      const indents = lines.filter((l) => l.trim()).map((l) => l.match(/^ */)[0].length);
      const cut = indents.length ? Math.min.apply(null, indents) : 0;
      return lines.map((l) => l.slice(cut)).join('\n');
    }

    const CODES = /\{(i|banner|avatar|money):([^{}:]+)(?::(\d+))?\}/g;

    // Short codes -> the real icon, picture or price (for the live preview).
    function live(html) {
      return html.replace(CODES, function (m, kind, value, size) {
        if (kind === 'i') return Shop.icon(value, size ? Number(size) : 20);
        if (kind === 'banner') return Shop.art.banner(value);
        if (kind === 'avatar') return Shop.art.avatar(value);
        return Shop.money.format(Number(value));
      });
    }

    // Short codes -> the call a page script would write (for the code box).
    function shown(html) {
      return html
        .replace(CODES, function (m, kind, value, size) {
          if (kind === 'i') return '${Shop.icon(\'' + value + '\'' + (size ? ', ' + size : '') + ')}';
          if (kind === 'banner') return '${Shop.art.banner(\'' + value + '\')}';
          if (kind === 'avatar') return '${Shop.art.avatar(\'' + value + '\')}';
          return '${Shop.money.format(' + value + ')}';
        })
        .replace(/ data-sg-[a-z-]+(="[^"]*")?/g, '')
        .replace(/ class="sg-box[^"]*"/g, '');
    }

    let codeCount = 0;
    function codeBlock(code, open) {
      const id = 'sg-code-' + (++codeCount);
      return '<details class="sg-ex__code"' + (open ? ' open' : '') + '>' +
        '<summary>' + esc(t('Show code')) + '</summary>' +
        '<div class="sg-code">' +
        '<button type="button" class="btn btn--sm btn--outline sg-code__copy" data-copy-target="#' + id + '" data-copy-msg="' + esc(t('Code copied')) + '">' +
        Shop.icon('copy', 16) + '<span>' + esc(t('Copy')) + '</span></button>' +
        '<pre id="' + id + '" tabindex="0" aria-label="' + esc(t('Code')) + '"><code>' + esc(code) + '</code></pre>' +
        '</div></details>';
    }

    // One example. { title, note?, html? (with short codes), raw? (ready HTML), code?, flush?, tint?, attrs? }
    function ex(o) {
      const hasPreview = o.html != null || o.raw != null;
      const preview = o.raw != null ? o.raw : (o.html != null ? live(tidy(o.html)) : '');
      const code = o.code != null ? tidy(o.code) : (o.html != null ? shown(tidy(o.html)) : '');
      return '<article class="sg-ex">' +
        '<div><h4 class="sg-ex__title">' + esc(o.title) + '</h4>' +
        (o.note ? '<p class="sg-ex__note">' + o.note + '</p>' : '') + '</div>' +
        (hasPreview
          ? '<div class="sg-ex__preview' + (o.flush ? ' sg-ex__preview--flush' : '') + (o.tint ? ' sg-ex__preview--tint' : '') + '"' +
            (o.attrs ? ' ' + o.attrs : '') + '>' + preview + '</div>'
          : '') +
        (code ? codeBlock(code, !hasPreview) : '') +
        '</article>';
    }

    // A titled group of examples. `text` is HTML. cols = 2 puts small examples side by side on wide screens.
    function group(title, text, examples, cols) {
      return '<div class="sg-group"><h3 class="sg-group__title">' + esc(title) + '</h3>' +
        (text ? '<p class="sg-group__text">' + text + '</p>' : '') +
        '<div class="sg-grid' + (cols === 2 ? ' sg-grid--2' : '') + '">' + examples.join('') + '</div></div>';
    }

    // The size a token works out to on this screen, in pixels.
    let probe = null;
    function measure(token, prop) {
      if (!probe) {
        probe = document.createElement('div');
        probe.setAttribute('aria-hidden', 'true');
        document.body.appendChild(probe);
      }
      probe.style.cssText = 'position:fixed;top:0;left:0;visibility:hidden;pointer-events:none;' + prop + ':var(' + token + ')';
      const value = parseFloat(getComputedStyle(probe).getPropertyValue(prop));
      return isNaN(value) ? '' : (Math.round(value * 10) / 10) + 'px';
    }

    // Fill in every "live value" label: [data-sg-value="--c-primary"] and [data-sg-px="--s-4|width"].
    function refreshValues() {
      const cs = getComputedStyle(docEl);
      qsa('[data-sg-value]', main).forEach(function (el) {
        el.textContent = cs.getPropertyValue(el.getAttribute('data-sg-value')).trim().replace(/\s+/g, ' ');
      });
      qsa('[data-sg-px]', main).forEach(function (el) {
        const parts = el.getAttribute('data-sg-px').split('|');
        el.textContent = measure(parts[0], parts[1] || 'width');
      });
    }

    /* ====================================================================
       1. Colours
       ==================================================================== */

    const THEME_COLOURS = [
      ['bg', 'Page background'], ['surface', 'Cards, inputs, panels'], ['surface-2', 'Tinted bands, hover'],
      ['ink', 'Headings, main text'], ['ink-2', 'Paragraph text'], ['muted', 'Hints, small print'], ['line', 'Borders, dividers'],
      ['primary', 'Main buttons, links'], ['primary-hover', 'Primary when pointed at'], ['primary-ink', 'Text on primary'],
      ['primary-soft', 'Soft primary background'],
      ['accent', 'Second strong colour'], ['accent-ink', 'Text on accent'], ['accent-soft', 'Soft accent background']
    ];
    const STATUS_COLOURS = [
      ['success', 'Done, in stock'], ['success-soft', 'Success background'],
      ['warning', 'Low stock, take care'], ['warning-soft', 'Warning background'],
      ['danger', 'Errors, delete'], ['danger-soft', 'Error background'],
      ['info', 'Neutral notes'], ['info-soft', 'Info background'],
      ['star', 'Rating stars'], ['sale', 'Sale price'], ['overlay', 'Behind dialogs'], ['focus', 'Keyboard focus ring']
    ];

    function swatch(c) {
      const name = '--c-' + c[0];
      return '<button type="button" class="sg-swatch" data-copy="var(' + name + ')" data-copy-msg="' + esc(t('Copied {text}', { text: 'var(' + name + ')' })) + '">' +
        '<span class="sg-swatch__chip" style="--sg-c: var(' + name + ')"></span>' +
        '<span class="sg-swatch__name">' + name + '</span>' +
        '<span class="sg-swatch__use">' + esc(c[1]) + '</span>' +
        '<span class="sg-swatch__value" data-sg-value="' + name + '"></span></button>';
    }

    // Preset buttons and the light / dark / auto buttons follow the current theme.
    function drawTheme() {
      const box = qs('[data-sg-presets]', main);
      if (!box) return;
      const active = Shop.theme.preset();
      const fileDefault = (Shop.configDefaults && Shop.configDefaults.theme && Shop.configDefaults.theme.preset) || '';
      const dark = Shop.theme.isDark();
      box.innerHTML = Shop.theme.presets().map(function (p) {
        const colors = dark ? p.darkColors : p.colors;
        return '<button type="button" class="sg-preset" data-sg-preset="' + esc(p.id) + '" aria-pressed="' + (p.id === active) + '">' +
          '<span class="sg-preset__dots" aria-hidden="true">' +
          ['bg', 'primary', 'accent', 'ink'].map(function (k) { return '<span style="--sg-c: ' + esc(colors[k] || '') + '"></span>'; }).join('') +
          '</span><span>' + esc(p.label) + (p.id === fileDefault ? ' ' + esc(t('(shop default)')) : '') + '</span></button>';
      }).join('');
      const mode = Shop.theme.mode();
      qsa('[data-sg-mode]', main).forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.getAttribute('data-sg-mode') === mode));
      });
    }

    function buildColours(body) {
      body.innerHTML =
        group('Try a look', 'A preset changes every theme colour, the corner roundness and the fonts in one go. Everything on this page follows.', [
          '<div class="sg-panel">' +
            '<div class="sg-panel__row"><span class="sg-panel__label">' + esc(t('Preset')) + '</span><div class="cluster" data-sg-presets></div></div>' +
            '<div class="sg-panel__row"><span class="sg-panel__label">' + esc(t('Mode')) + '</span>' +
              '<div class="btn-group btn-group--joined" role="group" aria-label="' + esc(t('Light or dark')) + '">' +
                '<button type="button" class="btn btn--sm" data-sg-mode="light">' + Shop.icon('sun', 16) + ' ' + esc(t('Light')) + '</button>' +
                '<button type="button" class="btn btn--sm" data-sg-mode="dark">' + Shop.icon('moon', 16) + ' ' + esc(t('Dark')) + '</button>' +
                '<button type="button" class="btn btn--sm" data-sg-mode="auto">' + esc(t('Auto')) + '</button>' +
              '</div>' +
              '<button type="button" class="btn btn--sm btn--ghost" data-sg-reset>' + Shop.icon('refresh', 16) + ' ' + esc(t('Reset to the shop default')) + '</button>' +
            '</div>' +
            '<p class="demo-note">Trying a preset here saves it for the whole shop <strong>in this browser</strong>, the same way Admin &gt; Customizer does. ' +
            'Reset goes back to the preset written in <code>config/store.config.js</code>. To change it for every visitor, edit <code>theme.preset</code> in that file.</p>' +
          '</div>',
          ex({
            title: 'Changing the theme',
            code: `
              // config/store.config.js  (for every visitor)
              theme: {
                preset: 'ocean',          // terracotta | ocean | forest | mono | berry  (config/themes.js)
                mode: 'auto',             // light | dark | auto
                overrides: { colors: { primary: '#0a66c2' }, radius: '4px' }
              }

              // from a script  (saved in this browser)
              Shop.theme.setPreset('forest');
              Shop.theme.setMode('dark');                 // or Shop.theme.toggle()
              Shop.theme.setOverride('colors.primary', '#0a66c2');
              Shop.theme.clearOverrides();
              Shop.on('theme:change', function (info) {
                // info.mode, info.dark, info.preset
              });

              <!-- a dark-mode button anywhere in the HTML -->
              <button type="button" data-theme-toggle>Light / dark</button>`
          })
        ]) +
        group('Theme colours', 'Set by the preset. Click a colour to copy its CSS variable.', [
          '<div class="sg-swatches">' + THEME_COLOURS.map(swatch).join('') + '</div>'
        ]) +
        group('Status colours', 'The same in every preset, with their own dark-mode values. Each has a soft partner for backgrounds.', [
          '<div class="sg-swatches">' + STATUS_COLOURS.map(swatch).join('') + '</div>',
          ex({
            title: 'Pairs that belong together',
            note: 'Put the "ink" colour on its own background and the strong colour on its "soft" partner. These pairs stay readable in every preset and in dark mode.',
            html: `
              <div class="cluster">
                <span class="sg-pair" style="--sg-bg: var(--c-primary); --sg-fg: var(--c-primary-ink)">primary + primary-ink</span>
                <span class="sg-pair" style="--sg-bg: var(--c-primary-soft); --sg-fg: var(--c-primary)">primary-soft + primary</span>
                <span class="sg-pair" style="--sg-bg: var(--c-accent); --sg-fg: var(--c-accent-ink)">accent + accent-ink</span>
                <span class="sg-pair" style="--sg-bg: var(--c-accent-soft); --sg-fg: var(--c-accent)">accent-soft + accent</span>
                <span class="sg-pair" style="--sg-bg: var(--c-surface); --sg-fg: var(--c-ink)">surface + ink</span>
                <span class="sg-pair" style="--sg-bg: var(--c-surface-2); --sg-fg: var(--c-ink-2)">surface-2 + ink-2</span>
                <span class="sg-pair" style="--sg-bg: var(--c-success-soft); --sg-fg: var(--c-success)">success-soft + success</span>
                <span class="sg-pair" style="--sg-bg: var(--c-danger-soft); --sg-fg: var(--c-danger)">danger-soft + danger</span>
              </div>`,
            code: `
              /* In your CSS always use the variables, never a colour code */
              .my-box {
                background: var(--c-surface);
                color: var(--c-ink);
                border: 1px solid var(--c-line);
              }
              .my-box--sale {
                background: var(--c-danger-soft);
                color: var(--c-sale);
              }
              .my-box__button {
                background: var(--c-primary);
                color: var(--c-primary-ink);
              }
              .my-box__button:hover { background: var(--c-primary-hover); }`
          })
        ]);
      drawTheme();
    }

    /* ====================================================================
       2. Type, space and shape
       ==================================================================== */

    const FONTS = [['--font-display', 'Headings'], ['--font-body', 'Text, buttons, forms'], ['--font-mono', 'Code']];
    const SIZES = ['--fs-xs', '--fs-sm', '--fs-md', '--fs-lg', '--fs-xl', '--fs-2xl', '--fs-3xl', '--fs-4xl'];
    const WEIGHTS = [['--fw-normal', 'Normal text'], ['--fw-medium', 'Headings, labels'], ['--fw-bold', 'Strong text']];
    const SPACES = ['--s-1', '--s-2', '--s-3', '--s-4', '--s-5', '--s-6', '--s-7', '--s-8', '--s-9'];
    const RADII = ['--r-sm', '--r-md', '--r-lg', '--r-pill'];
    const SHADOWS = ['--shadow-sm', '--shadow-md', '--shadow-lg'];
    const OTHER_TOKENS = [
      ['--container', 'Widest the page content gets'], ['--container-narrow', 'Width of text pages and forms'],
      ['--gutter', 'Space at the sides of the page'], ['--header-h', 'Height of the sticky header'],
      ['--radius', 'Base corner roundness (set by the theme)'], ['--border', 'The standard thin border'],
      ['--t-fast', 'Quick change (hover)'], ['--t-med', 'Slower change (panels sliding)'], ['--ease', 'How movement speeds up and slows down'],
      ['--lh-tight', 'Line height of headings'], ['--lh-body', 'Line height of text'],
      ['--z-header', 'Layer: header'], ['--z-dropdown', 'Layer: menus'], ['--z-drawer', 'Layer: side panels'],
      ['--z-modal', 'Layer: dialogs'], ['--z-toast', 'Layer: pop-up messages']
    ];

    function buildType(body) {
      body.innerHTML =
        group('Text styles', '', [
          ex({
            title: 'Headings and text',
            note: 'Headings use the display font; everything else uses the body font. All default margins are zero: space things with <code>.stack</code> or <code>.prose</code>.',
            html: `
              <div class="stack">
                <span class="eyebrow">Eyebrow label</span>
                <h1>Heading one, the page title</h1>
                <h2>Heading two, a section</h2>
                <h3>Heading three, a group</h3>
                <h4>Heading four, a card title</h4>
                <h5>Heading five, a small bold label</h5>
                <p class="lead">Lead paragraph: a larger, softer line that introduces a page.</p>
                <p>Body text. The quick brown fox jumps over the lazy dog. <a href="#">A link in running text</a>, <strong>bold</strong>, <em>emphasis</em>, <mark>highlight</mark>, <code>code</code> and <kbd>Ctrl</kbd>.</p>
                <p class="text-lg">Large text with .text-lg</p>
                <p class="text-sm">Small text with .text-sm, for supporting details.</p>
                <p class="text-xs text-muted">Extra small, muted text with .text-xs .text-muted, for fine print.</p>
                <p><a class="link" href="#">A .link anchor</a> &nbsp; <button type="button" class="link">A .link button</button></p>
              </div>`
          }),
          ex({
            title: 'Prose (long text)',
            note: 'Wrap policies, journal posts and other long text in <code>.prose</code>. It sets a comfortable line length and spaces headings, lists and quotes for you.',
            html: `
              <div class="prose">
                <h2>Caring for oak</h2>
                <p>Oak is a living material. Treated well it lasts for generations, and <a href="#">small marks</a> become part of its character.</p>
                <ul>
                  <li>Wipe with a soft, dry cloth.</li>
                  <li>Keep it away from direct heat.</li>
                </ul>
                <blockquote>Good furniture gets better with use.</blockquote>
                <h3>Twice a year</h3>
                <ol>
                  <li>Dust the surface.</li>
                  <li>Rub in a thin coat of oil and let it dry overnight.</li>
                </ol>
              </div>`
          })
        ]) +
        group('Font variables', 'The theme sets the display and body fonts (<code>config/themes.js</code>, or <code>theme.overrides.fontDisplay</code> / <code>fontBody</code>).', [
          '<div class="sg-rows">' + FONTS.map(function (f) {
            return '<div class="sg-row"><div class="sg-row__meta"><span>' + f[0] + '</span><span>' + esc(f[1]) + '</span></div>' +
              '<div class="sg-row__main"><p class="sg-row__sample" style="font-family: var(' + f[0] + '); font-size: var(--fs-xl)">Considered furniture for everyday living 0123</p>' +
              '<p class="text-xs text-muted" data-sg-value="' + f[0] + '"></p></div></div>';
          }).join('') + '</div>',
          '<div class="sg-rows">' + SIZES.map(function (s) {
            return '<div class="sg-row"><div class="sg-row__meta"><span>' + s + '</span><span data-sg-px="' + s + '|font-size"></span></div>' +
              '<div class="sg-row__main"><p class="sg-row__sample" style="font-size: var(' + s + ')">Oslo lounge chair</p></div></div>';
          }).join('') + WEIGHTS.map(function (w) {
            return '<div class="sg-row"><div class="sg-row__meta"><span>' + w[0] + '</span><span data-sg-value="' + w[0] + '"></span></div>' +
              '<div class="sg-row__main"><p class="sg-row__sample" style="font-weight: var(' + w[0] + ')">' + esc(w[1]) + '</p></div></div>';
          }).join('') + '</div>',
          ex({
            title: 'Using the type variables',
            note: 'The larger sizes grow with the screen, so the pixel values above change when you resize the window.',
            code: `
              .my-title {
                font-family: var(--font-display);
                font-size: var(--fs-2xl);
                font-weight: var(--fw-medium);
                line-height: var(--lh-tight);
              }`
          })
        ]) +
        group('Space scale', 'Use these steps for every gap, margin and padding. The <code>u-mt-*</code>, <code>u-mb-*</code> and <code>u-gap-*</code> helpers use the same steps.', [
          '<div class="sg-rows">' + SPACES.map(function (s) {
            return '<div class="sg-row"><div class="sg-row__meta"><span>' + s + '</span><span data-sg-px="' + s + '|width"></span></div>' +
              '<div class="sg-row__main"><div class="sg-bar" style="--sg-size: var(' + s + ')"></div></div></div>';
          }).join('') + '</div>'
        ]) +
        group('Corners and shadows', 'Roundness follows the theme: every corner is worked out from <code>--radius</code>.', [
          '<div class="sg-tiles">' + RADII.map(function (r) {
            return '<div class="sg-tile"><div class="sg-tile__shape" style="border-radius: var(' + r + ')"></div><span>' + r + '</span>' +
              '<span class="sg-tile__value" data-sg-px="' + r + '|border-top-left-radius"></span></div>';
          }).join('') + SHADOWS.map(function (s) {
            return '<div class="sg-tile"><div class="sg-tile__shape" style="border-radius: var(--r-md); box-shadow: var(' + s + ')"></div><span>' + s + '</span></div>';
          }).join('') + '</div>',
          ex({
            title: 'Using shape and depth',
            code: `
              .my-card {
                padding: var(--s-5);
                border: var(--border);
                border-radius: var(--r-md);
                box-shadow: var(--shadow-sm);
                transition: box-shadow var(--t-med) var(--ease);
              }
              .my-card:hover { box-shadow: var(--shadow-md); }`
          })
        ]) +
        group('Other variables', '', [
          '<div class="table-wrap"><table class="table"><thead><tr><th scope="col">Variable</th><th scope="col">Value now</th><th scope="col">What it is</th></tr></thead><tbody>' +
          OTHER_TOKENS.map(function (o) {
            return '<tr><th scope="row"><code>' + o[0] + '</code></th><td class="text-sm" data-sg-value="' + o[0] + '"></td><td>' + esc(o[1]) + '</td></tr>';
          }).join('') + '</tbody></table></div>'
        ]);
    }

    /* ====================================================================
       3. Components (static HTML + css/components.css)
       ==================================================================== */

    const FORM_DEMO = `
      <form class="form" id="sg-form" novalidate>
        <div class="form-row">
          <div class="form-field form-field--required">
            <label for="sg-f-name">Name</label>
            <input class="input" id="sg-f-name" name="name" type="text" data-rules="required|min:2" autocomplete="name">
          </div>
          <div class="form-field form-field--required">
            <label for="sg-f-email">Email</label>
            <input class="input" id="sg-f-email" name="email" type="email" data-rules="required|email" autocomplete="email">
            <p class="form-hint">We only use it to reply to you.</p>
          </div>
        </div>
        <div class="form-row">
          <div class="form-field">
            <label for="sg-f-phone">Phone (optional)</label>
            <input class="input" id="sg-f-phone" name="phone" type="tel" data-rules="phone" autocomplete="tel">
          </div>
          <div class="form-field form-field--required">
            <label for="sg-f-topic">Topic</label>
            <select class="select" id="sg-f-topic" name="topic" data-rules="required" data-msg="Please choose a topic.">
              <option value="">Choose one</option>
              <option value="order">My order</option>
              <option value="product">A product</option>
              <option value="other">Something else</option>
            </select>
          </div>
        </div>
        <div class="form-field form-field--required">
          <label for="sg-f-msg">Message</label>
          <textarea class="textarea" id="sg-f-msg" name="message" rows="3" data-rules="required|min:10|max:300"></textarea>
        </div>
        <label class="checkbox"><input type="checkbox" name="agree" data-rules="required" data-msg="Please tick the box to continue."> You may contact me about this message</label>
        <div class="form-actions">
          <button type="submit" class="btn btn--primary">Send message</button>
          <button type="reset" class="btn btn--ghost">Clear</button>
        </div>
      </form>`;

    function buildComponents(body) {
      body.innerHTML =
        '<p class="demo-note">Where a snippet shows <code>${Shop.icon(\'cart\')}</code>, <code>${Shop.money.format(249)}</code> or <code>${Shop.art.banner(\'room\')}</code>, ' +
        'it is written for a page script (inside a template string). In plain HTML, leave the icon out or build that piece in the page script.</p>' +

        group('Buttons', 'Add <code>.btn</code> and one colour class to a <code>&lt;button&gt;</code> or a link.', [
          ex({
            title: 'Colours',
            html: `
              <div class="cluster">
                <button type="button" class="btn">Default</button>
                <button type="button" class="btn btn--primary">Primary</button>
                <button type="button" class="btn btn--secondary">Secondary</button>
                <button type="button" class="btn btn--outline">Outline</button>
                <button type="button" class="btn btn--ghost">Ghost</button>
                <button type="button" class="btn btn--danger">Danger</button>
                <a class="btn btn--primary" href="#">A link as a button</a>
              </div>`
          }),
          ex({
            title: 'Sizes, icons and full width',
            note: 'An icon-only button needs an <code>aria-label</code> so screen readers can name it.',
            html: `
              <div class="cluster">
                <button type="button" class="btn btn--primary btn--sm">Small</button>
                <button type="button" class="btn btn--primary">Normal</button>
                <button type="button" class="btn btn--primary btn--lg">Large</button>
                <button type="button" class="btn btn--primary">{i:cart} Add to cart</button>
                <button type="button" class="btn btn--outline">Continue {i:arrow-right}</button>
                <button type="button" class="btn btn--icon btn--outline" aria-label="Save to wishlist">{i:heart}</button>
                <button type="button" class="btn btn--icon btn--ghost btn--sm" aria-label="Close">{i:close:16}</button>
              </div>
              <button type="button" class="btn btn--primary btn--block u-mt-4">Block button (full width)</button>`
          }),
          ex({
            title: 'States',
            note: 'The loading state hides the label and shows a spinner. <code>Shop.forms.bind()</code> switches it on by itself while a form is being sent.',
            html: `
              <div class="cluster">
                <button type="button" class="btn btn--primary" disabled>Disabled</button>
                <button type="button" class="btn btn--outline" disabled>Disabled</button>
                <button type="button" class="btn btn--primary is-loading">Saving</button>
                <button type="button" class="btn btn--outline is-loading">Saving</button>
                <button type="button" class="btn btn--primary" data-sg-run="loading">Press: busy for 2 seconds</button>
              </div>`,
            code: `
              <button type="button" class="btn btn--primary" disabled>Disabled</button>
              <button type="button" class="btn btn--primary is-loading">Saving</button>

              // from a script: busy (spinner, no double clicks), then back to normal
              Shop.ui.loading(button, true);
              Shop.ui.loading(button, false);`
          }),
          ex({
            title: 'Button groups',
            note: 'A joined group works as a switch: mark the chosen button with <code>aria-pressed="true"</code>.',
            html: `
              <div class="btn-group">
                <button type="button" class="btn btn--primary">Save</button>
                <button type="button" class="btn btn--ghost">Cancel</button>
              </div>
              <div class="btn-group btn-group--joined u-mt-4" role="group" aria-label="View" data-sg-pick>
                <button type="button" class="btn btn--sm" aria-pressed="true">{i:grid:16} Grid</button>
                <button type="button" class="btn btn--sm" aria-pressed="false">{i:list:16} List</button>
              </div>`
          })
        ], 2) +

        group('Forms', 'Each field is a <code>.form-field</code> holding a label, a control and an optional hint. Checking what people type is done by <code>js/lib/forms.js</code>.', [
          ex({
            title: 'Text box, drop-down and multi-line box',
            html: `
              <div class="form">
                <div class="form-row">
                  <div class="form-field form-field--required">
                    <label for="sg-in-1">Full name</label>
                    <input class="input" id="sg-in-1" type="text" placeholder="Sam Taylor" autocomplete="off">
                  </div>
                  <div class="form-field">
                    <label for="sg-in-2">Country</label>
                    <select class="select" id="sg-in-2">
                      <option>United States</option>
                      <option>Canada</option>
                      <option>United Kingdom</option>
                    </select>
                    <p class="form-hint">A hint sits under the field.</p>
                  </div>
                </div>
                <div class="form-field">
                  <label for="sg-in-3">Order notes</label>
                  <textarea class="textarea" id="sg-in-3" rows="3" placeholder="Anything we should know?"></textarea>
                </div>
              </div>`
          }),
          ex({
            title: 'Sizes and states',
            note: 'The error look is added for you by <code>Shop.forms</code>; this is what it writes.',
            html: `
              <div class="form">
                <div class="form-row">
                  <div class="form-field">
                    <label for="sg-st-1">Small</label>
                    <input class="input input--sm" id="sg-st-1" type="text" value="input--sm">
                  </div>
                  <div class="form-field">
                    <label for="sg-st-2">Large</label>
                    <input class="input input--lg" id="sg-st-2" type="text" value="input--lg">
                  </div>
                </div>
                <div class="form-row">
                  <div class="form-field">
                    <label for="sg-st-3">Disabled</label>
                    <input class="input" id="sg-st-3" type="text" value="Cannot be changed" disabled>
                  </div>
                  <div class="form-field">
                    <label for="sg-st-4">Read only</label>
                    <input class="input" id="sg-st-4" type="text" value="NK-10432" readonly>
                  </div>
                </div>
                <div class="form-row">
                  <div class="form-field is-invalid">
                    <label for="sg-st-5">With an error</label>
                    <input class="input" id="sg-st-5" type="email" value="sam@" aria-invalid="true" aria-describedby="sg-st-5-error">
                    <p class="form-error" id="sg-st-5-error">Please enter a valid email address.</p>
                  </div>
                  <div class="form-field">
                    <label for="sg-st-6">File</label>
                    <input class="input" id="sg-st-6" type="file">
                  </div>
                </div>
              </div>`
          }),
          ex({
            title: 'Checkbox, radio and switch',
            note: 'The label wraps the input and its text; no extra elements are needed.',
            html: `
              <div class="grid grid--3">
                <fieldset class="fieldset">
                  <legend>Checkboxes</legend>
                  <div class="stack stack--sm">
                    <label class="checkbox"><input type="checkbox" checked> In stock only</label>
                    <label class="checkbox"><input type="checkbox"> On sale</label>
                    <label class="checkbox"><input type="checkbox" disabled> Not available</label>
                  </div>
                </fieldset>
                <fieldset class="fieldset">
                  <legend>Radios</legend>
                  <div class="stack stack--sm">
                    <label class="radio"><input type="radio" name="sg-radio" checked> Deliver to my home</label>
                    <label class="radio"><input type="radio" name="sg-radio"> Collect in store</label>
                    <label class="radio"><input type="radio" name="sg-radio" disabled> Not available</label>
                  </div>
                </fieldset>
                <fieldset class="fieldset">
                  <legend>Switches</legend>
                  <div class="stack stack--sm">
                    <label class="switch"><input type="checkbox" role="switch" checked> Email me offers</label>
                    <label class="switch"><input type="checkbox" role="switch"> Text me updates</label>
                    <label class="switch"><input type="checkbox" role="switch" disabled> Not available</label>
                  </div>
                </fieldset>
              </div>`
          }),
          ex({
            title: 'Radio cards',
            note: 'A whole box you can pick, used for delivery and payment choices. Use <code>type="checkbox"</code> for "pick several".',
            html: `
              <fieldset class="fieldset">
                <legend>Delivery</legend>
                <div class="stack stack--sm">
                  <label class="radio-card">
                    <input type="radio" name="sg-ship" checked>
                    <span class="radio-card__body">
                      <span class="radio-card__title">Standard delivery</span>
                      <span class="radio-card__text">4-7 business days</span>
                    </span>
                  </label>
                  <label class="radio-card">
                    <input type="radio" name="sg-ship">
                    <span class="radio-card__body">
                      <span class="radio-card__title">Express delivery</span>
                      <span class="radio-card__text">1-2 business days</span>
                    </span>
                  </label>
                  <label class="radio-card">
                    <input type="radio" name="sg-ship" disabled>
                    <span class="radio-card__body">
                      <span class="radio-card__title">Store pickup</span>
                      <span class="radio-card__text">Not available for this order</span>
                    </span>
                  </label>
                </div>
              </fieldset>`
          }),
          ex({
            title: 'Input group and range slider',
            html: `
              <div class="form">
                <div class="form-field">
                  <label for="sg-ig-1">Discount code</label>
                  <div class="input-group">
                    <input class="input" id="sg-ig-1" type="text" placeholder="Enter code" autocomplete="off">
                    <button type="button" class="btn btn--outline">Apply</button>
                  </div>
                </div>
                <div class="form-field">
                  <label for="sg-rg-1">Highest price</label>
                  <div class="range">
                    <input type="range" id="sg-rg-1" min="0" max="500" value="320">
                    <div class="range__values"><span>0</span><span>500</span></div>
                  </div>
                </div>
                <div class="form-field">
                  <label for="sg-rg-2">A slider on its own</label>
                  <input class="range" type="range" id="sg-rg-2" min="1" max="5" value="4">
                </div>
              </div>`
          }),
          ex({
            title: 'Field groups and the button row',
            note: 'Row of buttons: <code>.form-actions</code>, with <code>--end</code> (pushed to the end) or <code>--between</code> (one at each side).',
            html: `
              <div class="form">
                <fieldset class="fieldset fieldset--boxed">
                  <legend>Contact</legend>
                  <div class="form-row">
                    <div class="form-field">
                      <label for="sg-fs-1">Email</label>
                      <input class="input" id="sg-fs-1" type="email" autocomplete="off">
                    </div>
                    <div class="form-field">
                      <label for="sg-fs-2">Phone</label>
                      <input class="input" id="sg-fs-2" type="tel" autocomplete="off">
                    </div>
                  </div>
                </fieldset>
                <div class="form-actions form-actions--between">
                  <a class="link" href="#">Back to cart</a>
                  <button type="button" class="btn btn--primary">Continue</button>
                </div>
              </div>`
          }),
          ex({
            title: 'A working form with checks',
            note: 'Try sending it empty. Rules go in <code>data-rules</code>; your own wording in <code>data-msg</code>. Rules: required, email, url, phone, postal, number, integer, card, expiry, cvc, min:N, max:N, match:#other.',
            html: FORM_DEMO,
            code: shown(tidy(FORM_DEMO)) + `

// in the page script
Shop.forms.bind(Shop.util.qs('#sg-form'), function (data, form) {
  // data = { name, email, phone, topic, message, agree }
  // Return a Promise and the button shows as busy until it finishes.
  return Shop.backend.call('contact.send', data, function () { return { ok: true }; })
    .then(function () {
      Shop.ui.toast('Thank you. We will reply soon.', { type: 'success' });
      form.reset();
    });
});

// other helpers
Shop.forms.validate(form);              // true / false, shows the messages
Shop.forms.serialize(form);             // { name: value }
Shop.forms.fill(form, { name: 'Sam' });
Shop.forms.setError(input, 'That code has expired.');
Shop.forms.clearErrors(form);`
          })
        ]) +

        group('Badges, chips and tags', '', [
          ex({
            title: 'Badges',
            note: 'Small soft pills for product labels and order status.',
            html: `
              <div class="cluster">
                <span class="badge badge--sale">-24%</span>
                <span class="badge badge--new">New</span>
                <span class="badge badge--hot">Bestseller</span>
                <span class="badge badge--eco">Eco</span>
                <span class="badge badge--low">Only 3 left</span>
                <span class="badge badge--out">Sold out</span>
              </div>
              <div class="cluster u-mt-3">
                <span class="badge badge--success">Delivered</span>
                <span class="badge badge--warning">Pending</span>
                <span class="badge badge--danger">Cancelled</span>
                <span class="badge badge--info">Shipped</span>
                <span class="badge badge--neutral">Draft</span>
              </div>`
          }),
          ex({
            title: 'Chips and tags',
            note: 'Chips are filter pills: a link, a button (pressed = chosen) or a label with a small remove button. Tags are quiet labels.',
            html: `
              <div class="cluster">
                <a class="chip" href="#">Living room</a>
                <button type="button" class="chip chip--active" aria-pressed="true" data-sg-toggle>Oak</button>
                <button type="button" class="chip" aria-pressed="false" data-sg-toggle>Walnut</button>
                <span class="chip">In stock <button type="button" class="chip__remove" aria-label="Remove filter: In stock">{i:close:14}</button></span>
              </div>
              <div class="cluster u-mt-4">
                <span class="tag">oak</span>
                <span class="tag">handmade</span>
                <a class="tag" href="#">{i:tag:14} small spaces</a>
              </div>`
          })
        ], 2) +

        group('Messages', '', [
          ex({
            title: 'Alerts',
            note: 'An icon as the first child sits at the start. Use <code>role="alert"</code> only for errors that need attention at once.',
            html: `
              <div class="stack">
                <div class="alert alert--info" role="status">
                  {i:info}
                  <p class="alert__title">Good to know</p>
                  <p>Orders placed before 2 pm leave us the same day.</p>
                </div>
                <div class="alert alert--success" role="status">
                  {i:check-circle}
                  <p class="alert__title">Saved</p>
                  <p>Your address has been updated.</p>
                </div>
                <div class="alert alert--warning">
                  {i:alert}
                  <p class="alert__title">Almost gone</p>
                  <p>One item in your cart is low in stock.</p>
                </div>
                <div class="alert alert--error" role="alert">
                  {i:alert}
                  <p class="alert__title">Payment failed</p>
                  <p>Your card was declined. Please try another card.</p>
                </div>
                <div class="alert">A plain alert, with no colour and no icon.</div>
              </div>`
          }),
          ex({
            title: 'Demo note, tooltip and progress bar',
            note: 'The dashed demo note marks sample-only hints; delete them freely when the shop goes live.',
            html: `
              <div class="stack">
                <div class="demo-note">
                  {i:info}
                  <p><strong>Demo:</strong> pay with the test card <code>4242 4242 4242 4242</code>. No money is taken.</p>
                </div>
                <div class="cluster">
                  <span class="tooltip" data-tip="Arrives in 4-7 business days" tabindex="0">{i:truck} Delivery</span>
                  <button type="button" class="btn btn--icon btn--outline tooltip tooltip--bottom" data-tip="Save to wishlist" aria-label="Save to wishlist">{i:heart}</button>
                </div>
                <div class="progress" style="--value: 60%" role="progressbar" aria-label="Profile complete" aria-valuenow="60" aria-valuemin="0" aria-valuemax="100"></div>
                <div class="progress progress--success" style="--value: 100%" role="progressbar" aria-label="Free delivery unlocked" aria-valuenow="100" aria-valuemin="0" aria-valuemax="100"></div>
              </div>`
          })
        ], 2) +

        group('Cards and data', '', [
          ex({
            title: 'Cards',
            tint: true,
            html: `
              <div class="grid grid--3">
                <div class="card">
                  <div class="card__body">
                    <h3 class="card__title">Card</h3>
                    <p>A framed box for any content.</p>
                    <a class="btn btn--outline btn--sm" href="#">Action</a>
                  </div>
                </div>
                <div class="card">
                  <div class="card__header">Order NK-10432</div>
                  <div class="card__body">
                    <p>With a header and a footer strip.</p>
                  </div>
                  <div class="card__footer"><a class="link" href="#">View order</a></div>
                </div>
                <a class="card card--hover" href="#">
                  <div class="media media--16x9"><img src="{banner:room}" alt=""></div>
                  <div class="card__body">
                    <h3 class="card__title">Hover card</h3>
                    <p>Lifts when pointed at. Here the whole card is a link.</p>
                  </div>
                </a>
              </div>
              <div class="card card--flat u-mt-4">
                <div class="card__body">
                  <h3 class="card__title">Flat card</h3>
                  <p>Tinted, without a border.</p>
                </div>
              </div>`
          }),
          ex({
            title: 'Table',
            note: 'Wrap it in <code>.table-wrap</code> so a wide table scrolls sideways on phones.',
            html: `
              <div class="table-wrap">
                <table class="table">
                  <thead>
                    <tr>
                      <th scope="col">Order</th>
                      <th scope="col">Date</th>
                      <th scope="col">Status</th>
                      <th scope="col" class="u-text-end">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <th scope="row">NK-10432</th>
                      <td>14 March</td>
                      <td><span class="badge badge--success">Delivered</span></td>
                      <td class="u-text-end">{money:362.6}</td>
                    </tr>
                    <tr>
                      <th scope="row">NK-10418</th>
                      <td>2 March</td>
                      <td><span class="badge badge--info">Shipped</span></td>
                      <td class="u-text-end">{money:89}</td>
                    </tr>
                  </tbody>
                  <tfoot>
                    <tr>
                      <th scope="row" colspan="3">Total</th>
                      <td class="u-text-end">{money:451.6}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>`
          }),
          ex({
            title: 'Avatar and stats',
            html: `
              <div class="cluster">
                <span class="avatar avatar--sm">ST</span>
                <span class="avatar">ST</span>
                <span class="avatar avatar--lg">ST</span>
                <span class="avatar avatar--lg"><img src="{avatar:Sam Taylor}" alt="Sam Taylor"></span>
              </div>
              <div class="grid grid--3 u-mt-5">
                <div class="stat">
                  <span class="stat__value">128</span>
                  <span class="stat__label">Orders this month</span>
                  <span class="stat__delta is-up">12% more than last month</span>
                </div>
                <div class="stat">
                  <span class="stat__value">{money:8420}</span>
                  <span class="stat__label">Revenue</span>
                  <span class="stat__delta is-down">3% less than last month</span>
                </div>
                <div class="stat">
                  <span class="stat__value">4.7</span>
                  <span class="stat__label">Average rating</span>
                </div>
              </div>`
          }),
          ex({
            title: 'Key/value list and plain list',
            html: `
              <div class="grid grid--2">
                <dl class="kv">
                  <dt>Material</dt><dd>Oak, wool blend</dd>
                  <dt>Size</dt><dd>72 x 80 x 76 cm</dd>
                  <dt>Weight</dt><dd>11 kg</dd>
                </dl>
                <ul class="list-plain list-plain--spaced">
                  <li>{i:check:16} Free returns</li>
                  <li>{i:check:16} Two-year guarantee</li>
                  <li>{i:check:16} Made to last</li>
                </ul>
              </div>`
          }),
          ex({
            title: 'Picture boxes and colour dots',
            note: 'A <code>.media</code> box keeps its shape while the picture loads; it always needs a shape class. Swatch colours come from the product data: <code>style="--swatch: #d9c9b0"</code>.',
            html: `
              <div class="grid grid--4">
                <div><div class="media media--square"><img src="{banner:room}" alt=""></div><p class="text-xs text-muted u-mt-1">media--square</p></div>
                <div><div class="media media--4x3"><img src="{banner:hero}" alt=""></div><p class="text-xs text-muted u-mt-1">media--4x3</p></div>
                <div><div class="media media--16x9"><img src="{banner:journal}" alt=""></div><p class="text-xs text-muted u-mt-1">media--16x9</p></div>
                <div><div class="media media--3x4"><img src="{banner:about}" alt=""></div><p class="text-xs text-muted u-mt-1">media--3x4</p></div>
              </div>
              <div class="cluster u-mt-5" role="group" aria-label="Colour" data-sg-pick>
                <button type="button" class="swatch swatch--selected" style="--swatch: #d9c9b0" aria-label="Oat" aria-pressed="true"></button>
                <button type="button" class="swatch" style="--swatch: #6f7d5c" aria-label="Moss" aria-pressed="false"></button>
                <button type="button" class="swatch" style="--swatch: #2f3640" aria-label="Ink" aria-pressed="false"></button>
                <span class="swatch swatch--sm" style="--swatch: #d9c9b0" title="Oat"></span>
                <span class="swatch swatch--sm" style="--swatch: #6f7d5c" title="Moss"></span>
              </div>`
          })
        ]) +

        group('Empty and loading states', '', [
          ex({
            title: 'Empty state',
            html: `
              <div class="empty-state">
                <div class="empty-state__icon">{i:bag:32}</div>
                <h3 class="empty-state__title">Your cart is empty</h3>
                <p class="empty-state__text">Add something you like and it will show up here.</p>
                <a class="btn btn--primary" href="#">Start shopping</a>
              </div>`
          }),
          ex({
            title: 'Skeletons',
            note: 'Grey placeholders with a moving shine, shown while content loads. Ready-made shapes: text, title, media, btn, circle.',
            html: `
              <div class="stack" style="max-inline-size: 16rem" aria-hidden="true">
                <div class="skeleton skeleton--media"></div>
                <div class="skeleton skeleton--title"></div>
                <div class="skeleton skeleton--text"></div>
                <div class="skeleton skeleton--text" style="inline-size: 70%"></div>
                <div class="cluster">
                  <div class="skeleton skeleton--circle"></div>
                  <div class="skeleton skeleton--btn"></div>
                </div>
              </div>`
          })
        ], 2) +

        group('Steps, summary and timeline', '', [
          ex({
            title: 'Steps',
            note: 'The numbers are added automatically. On phones only the current step keeps its name.',
            html: `
              <ol class="steps">
                <li class="steps__item is-done"><a href="#">Cart</a></li>
                <li class="steps__item is-active" aria-current="step">Details</li>
                <li class="steps__item">Payment</li>
                <li class="steps__item">Done</li>
              </ol>`
          }),
          ex({
            title: 'Summary box',
            note: 'For the real cart totals use <code>Shop.components.summary(Shop.cart.totals())</code>, shown under Shop pieces.',
            tint: true,
            html: `
              <div class="summary" style="max-inline-size: 24rem">
                <h3 class="summary__title">Order summary</h3>
                <div class="summary__row"><span>Subtotal</span><span>{money:345}</span></div>
                <div class="summary__row"><span>Delivery</span><span>{money:9}</span></div>
                <div class="summary__row"><span>Tax</span><span>{money:27.6}</span></div>
                <div class="summary__total"><span>Total</span><span>{money:381.6}</span></div>
                <a class="btn btn--primary btn--block" href="#">Checkout</a>
              </div>`
          }),
          ex({
            title: 'Timeline',
            html: `
              <ol class="timeline">
                <li class="timeline__item is-done">
                  <p class="timeline__title">Order placed</p>
                  <p class="timeline__meta">14 March, 10:12</p>
                </li>
                <li class="timeline__item is-done">
                  <p class="timeline__title">Payment received</p>
                  <p class="timeline__meta">14 March, 10:13</p>
                </li>
                <li class="timeline__item is-current">
                  <p class="timeline__title">Shipped</p>
                  <p class="timeline__meta">15 March, 08:40</p>
                  <p class="timeline__text">Your parcel is with the courier.</p>
                </li>
                <li class="timeline__item">
                  <p class="timeline__title">Delivered</p>
                </li>
              </ol>`
          })
        ]) +

        group('Hero, banners and features', '', [
          ex({
            title: 'Hero',
            note: 'The big intro block: text beside a picture, stacked on phones. On a real page the heading is the <code>&lt;h1&gt;</code>.',
            flush: true,
            html: `
              <section class="hero">
                <div class="container">
                  <div class="hero__content">
                    <span class="eyebrow">New season</span>
                    <h2 class="hero__title">Furniture for everyday living</h2>
                    <p class="lead">Pieces made to be used, in materials that age well.</p>
                    <div class="hero__actions">
                      <a class="btn btn--primary btn--lg" href="#">Shop new in</a>
                      <a class="btn btn--outline btn--lg" href="#">Our story</a>
                    </div>
                  </div>
                  <div class="hero__media"><img src="{banner:hero}" alt=""></div>
                </div>
              </section>`
          }),
          ex({
            title: 'Banners',
            note: 'A tinted promo card. Put a <code>.container</code> inside to make it an edge-to-edge strip.',
            html: `
              <div class="stack">
                <div class="banner">
                  <div>
                    <h3>The winter sale is on</h3>
                    <p>Selected pieces at lower prices while stock lasts.</p>
                  </div>
                  <a class="btn btn--primary" href="#">Shop the sale</a>
                </div>
                <div class="banner banner--accent">
                  <div>
                    <h3>banner--accent</h3>
                    <p>The accent colour, for a second kind of message.</p>
                  </div>
                  <a class="btn btn--secondary" href="#">Read more</a>
                </div>
                <div class="banner banner--dark">
                  <div>
                    <h3>banner--dark</h3>
                    <p>Strong and dark, for the most important news.</p>
                  </div>
                  <a class="btn btn--primary" href="#">Take a look</a>
                </div>
                <div class="banner banner--plain banner--center">
                  <div>
                    <h3>banner--plain banner--center</h3>
                    <p>No tint, everything centred.</p>
                  </div>
                  <a class="btn btn--outline" href="#">Subscribe</a>
                </div>
              </div>`
          }),
          ex({
            title: 'Features',
            note: 'An icon with a title and a line of text. Wrap the icon in <code>.feature__icon</code> for a soft tile; add <code>.feature--stack</code> to centre everything.',
            html: `
              <div class="grid grid--3">
                <div class="feature">
                  {i:truck:24}
                  <h3>Fast delivery</h3>
                  <p>To your door in a few days.</p>
                </div>
                <div class="feature">
                  <span class="feature__icon">{i:refresh}</span>
                  <h3>Easy returns</h3>
                  <p>Changed your mind? Send it back.</p>
                </div>
                <div class="feature feature--stack">
                  <span class="feature__icon">{i:shield}</span>
                  <h3>Secure payment</h3>
                  <p>Your details are kept safe.</p>
                </div>
              </div>`
          })
        ]);

      // The sample form really checks itself.
      const form = qs('#sg-form', body);
      if (form) {
        Shop.forms.bind(form, function (data) {
          return new Promise(function (resolve) {
            setTimeout(function () {
              ui.toast(t('The form is valid. It would now be sent for {name}.', { name: data.name }), { type: 'success' });
              resolve();
            }, 800);
          });
        });
        form.addEventListener('reset', function () { Shop.forms.clearErrors(form); });
      }
    }

    /* ====================================================================
       4. Interactive parts (js/lib/ui.js)
       ==================================================================== */

    // What the "try it" buttons do.  <button data-sg-run="name">
    const RUN = {
      'loading': function (btn) {
        ui.loading(btn, true);
        setTimeout(function () { ui.loading(btn, false); }, 2000);
      },
      'toast-info': function () { ui.toast(t('Saved for later.')); },
      'toast-success': function () { ui.toast(t('Added to your cart.'), { type: 'success' }); },
      'toast-warning': function () { ui.toast(t('Only 2 left in stock.'), { type: 'warning' }); },
      'toast-error': function () { ui.toast(t('That code is not valid.'), { type: 'error' }); },
      'toast-action': function () {
        ui.toast(t('Removed from your cart.'), {
          duration: 8000,
          actionLabel: t('Undo'),
          onAction: function () { ui.toast(t('Put back.'), { type: 'success' }); }
        });
      },
      'modal-sm': function () { openModal('sm'); },
      'modal-md': function () { openModal('md'); },
      'modal-lg': function () { openModal('lg'); },
      'modal-footer': function () {
        const m = ui.modal({
          title: t('Delivery details'),
          content: '<p>' + esc(t('A dialog can have its own row of buttons at the bottom.')) + '</p>',
          footer: '<button type="button" class="btn btn--ghost" data-modal-close>' + esc(t('Cancel')) + '</button>' +
            '<button type="button" class="btn btn--primary" data-sg-modal-save>' + esc(t('Save')) + '</button>'
        });
        const save = m && m.el ? qs('[data-sg-modal-save]', m.el) : null;
        if (save) save.addEventListener('click', function () { m.close(); ui.toast(t('Saved.'), { type: 'success' }); });
      },
      'confirm': function () {
        ui.confirm(t('Do you want to empty your cart?'), { title: t('Empty cart'), confirmLabel: t('Yes, empty it'), cancelLabel: t('Keep it') })
          .then(function (yes) { ui.toast(yes ? t('You chose yes.') : t('You chose no.')); });
      },
      'confirm-danger': function () {
        ui.confirm(t('This address will be removed for good.'), { title: t('Delete address?'), confirmLabel: t('Delete'), danger: true })
          .then(function (yes) { ui.toast(yes ? t('You chose Delete.') : t('You chose Cancel.')); });
      },
      'drawer-end': function () {
        ui.createDrawer({
          name: 'sg-drawer-end', title: t('Filters'), side: 'end',
          content: '<p>' + esc(t('A panel that slides in from the end side. Press Esc, the close button or the dark area to close it.')) + '</p>',
          footer: '<button type="button" class="btn btn--primary btn--block" data-drawer-close>' + esc(t('Show results')) + '</button>'
        }).open();
      },
      'drawer-start': function () {
        ui.createDrawer({
          name: 'sg-drawer-start', title: t('Menu'), side: 'start',
          content: '<p>' + esc(t('The same panel, from the start side.')) + '</p>'
        }).open();
      }
    };

    function openModal(size) {
      ui.modal({
        title: t('A {size} dialog', { size: size }),
        size: size,
        content: '<div class="stack"><p>' + esc(t('The content can be any HTML: text, a form, a product. Focus stays inside until you close it with Esc, the close button or a click outside.')) +
          '</p><p><button type="button" class="btn btn--primary" data-modal-close>' + esc(t('Close')) + '</button></p></div>'
      });
    }

    function buildInteractive(body) {
      const slides = [1, 2, 3, 4, 5, 6].map(function (n) {
        return '<div class="carousel__slide"><div class="sg-box sg-box--tall">' + esc(t('Slide {n}', { n: n })) + '</div></div>';
      }).join('');

      body.innerHTML =
        group('Messages and dialogs', 'These are opened from a script.', [
          ex({
            title: 'Toast',
            note: 'A short message that slides in and leaves by itself. The text is plain text, not HTML.',
            html: `
              <div class="cluster">
                <button type="button" class="btn btn--outline" data-sg-run="toast-info">Info</button>
                <button type="button" class="btn btn--outline" data-sg-run="toast-success">Success</button>
                <button type="button" class="btn btn--outline" data-sg-run="toast-warning">Warning</button>
                <button type="button" class="btn btn--outline" data-sg-run="toast-error">Error</button>
                <button type="button" class="btn btn--outline" data-sg-run="toast-action">With an Undo button</button>
              </div>`,
            code: `
              Shop.ui.toast('Saved for later.');
              Shop.ui.toast('Added to your cart.', { type: 'success' });
              Shop.ui.toast('Only 2 left in stock.', { type: 'warning' });
              Shop.ui.toast('That code is not valid.', { type: 'error' });

              Shop.ui.toast('Removed from your cart.', {
                duration: 8000,
                actionLabel: 'Undo',
                onAction: function () { /* put it back */ }
              });`
          }),
          ex({
            title: 'Modal (dialog)',
            note: 'Three sizes. On phones the medium and large sizes become a full-height sheet. A button can also open a hidden block of the page with <code>data-modal-open</code>, with no script at all.',
            html: `
              <div class="cluster">
                <button type="button" class="btn btn--outline" data-sg-run="modal-sm">Small</button>
                <button type="button" class="btn btn--outline" data-sg-run="modal-md">Medium</button>
                <button type="button" class="btn btn--outline" data-sg-run="modal-lg">Large</button>
                <button type="button" class="btn btn--outline" data-sg-run="modal-footer">With footer buttons</button>
                <button type="button" class="btn btn--primary" data-modal-open="#sg-size-guide">Opened from the HTML</button>
              </div>
              <div id="sg-size-guide" hidden data-modal-title="Size guide" data-modal-size="sm">
                <dl class="kv">
                  <dt>Standard</dt><dd>72 x 80 x 76 cm</dd>
                  <dt>Large</dt><dd>84 x 88 x 78 cm</dd>
                </dl>
              </div>`,
            code: `
              const dialog = Shop.ui.modal({
                title: 'Delivery details',          // plain text
                size: 'md',                         // 'sm' | 'md' | 'lg'
                content: '<p>Any HTML here.</p>',   // an HTML string or an element
                footer: '<button type="button" class="btn btn--primary" data-modal-close>Done</button>',
                onClose: function () { /* runs when it closes */ }
              });
              dialog.setTitle('New title');
              dialog.close();

              <!-- no script: the button opens the hidden block in a dialog -->
              <button type="button" class="btn" data-modal-open="#size-guide">Size guide</button>
              <div id="size-guide" hidden data-modal-title="Size guide" data-modal-size="sm">
                <p>Standard: 72 x 80 x 76 cm</p>
              </div>`
          }),
          ex({
            title: 'Confirm',
            note: 'Asks a yes/no question and gives back a Promise with <code>true</code> or <code>false</code>.',
            html: `
              <div class="cluster">
                <button type="button" class="btn btn--outline" data-sg-run="confirm">Ask a question</button>
                <button type="button" class="btn btn--danger" data-sg-run="confirm-danger">Ask before deleting</button>
              </div>`,
            code: `
              Shop.ui.confirm('This address will be removed for good.', {
                title: 'Delete address?',
                confirmLabel: 'Delete',
                cancelLabel: 'Cancel',
                danger: true                 // red confirm button
              }).then(function (yes) {
                if (yes) { /* delete it */ }
              });`
          }),
          ex({
            title: 'Drawer (slide-in panel)',
            note: 'Build one from a script, or write it in the HTML and open it with <code>data-drawer-open</code>. The mini-cart is a drawer named <code>cart</code>.',
            html: `
              <div class="cluster">
                <button type="button" class="btn btn--outline" data-sg-run="drawer-end">From the end side</button>
                <button type="button" class="btn btn--outline" data-sg-run="drawer-start">From the start side</button>
                <button type="button" class="btn btn--primary" data-drawer-open="cart">{i:cart} Open the mini-cart</button>
              </div>`,
            code: `
              // from a script
              const panel = Shop.ui.createDrawer({
                name: 'filters',
                title: 'Filters',
                side: 'end',                        // 'end' | 'start'
                content: '<p>Any HTML here.</p>',
                footer: '<button type="button" class="btn btn--primary btn--block" data-drawer-close>Show results</button>'
              });
              panel.open();                         // also: close(), toggle(), isOpen()
              Shop.ui.drawer('cart').open();        // any drawer by name
              Shop.ui.closeAll();                   // closes every dialog, drawer and menu

              <!-- or in the HTML -->
              <button type="button" class="btn" data-drawer-open="filters">Filters</button>
              <aside class="drawer drawer--start" data-drawer="filters" hidden>
                <div class="drawer__panel">
                  <div class="drawer__header">
                    <h2 class="drawer__title">Filters</h2>
                    <button type="button" class="drawer__close" data-drawer-close aria-label="Close">\${Shop.icon('close')}</button>
                  </div>
                  <div class="drawer__body">...</div>
                  <div class="drawer__footer">
                    <button type="button" class="btn btn--primary btn--block" data-drawer-close>Show results</button>
                  </div>
                </div>
              </aside>`
          })
        ]) +

        group('Switched on in the HTML', 'Write the markup, add the <code>data-</code> attribute, and <code>ui.js</code> does the rest (also for HTML added later). It adds the ids, ARIA attributes and keyboard handling for you.', [
          ex({
            title: 'Tabs',
            note: 'Arrow keys move between tabs. Add <code>data-tabs-hash</code> to remember the open tab in the address bar. Fires a <code>tabs:change</code> event.',
            html: `
              <div class="tabs" data-tabs>
                <div class="tabs__list" role="tablist" aria-label="Product information">
                  <button class="tabs__tab" role="tab">Description</button>
                  <button class="tabs__tab" role="tab">Details</button>
                  <button class="tabs__tab" role="tab">Delivery</button>
                </div>
                <div class="tabs__panel" role="tabpanel"><p>A lounge chair with a solid oak frame and a wool-blend seat.</p></div>
                <div class="tabs__panel" role="tabpanel"><p>72 x 80 x 76 cm, 11 kg. Wipe clean with a dry cloth.</p></div>
                <div class="tabs__panel" role="tabpanel"><p>Sent in one box. Two people can carry it up the stairs.</p></div>
              </div>`
          }),
          ex({
            title: 'Accordion',
            note: 'Use <code>data-accordion="single"</code> to keep only one answer open at a time. Fires <code>accordion:toggle</code>.',
            html: `
              <div class="accordion" data-accordion="single">
                <div class="accordion__item">
                  <button class="accordion__trigger">How long does delivery take?</button>
                  <div class="accordion__panel"><p>Standard delivery takes 4 to 7 business days.</p></div>
                </div>
                <div class="accordion__item">
                  <button class="accordion__trigger">Can I return my order?</button>
                  <div class="accordion__panel"><p>Yes. Send it back unused and we will refund you.</p></div>
                </div>
                <div class="accordion__item">
                  <button class="accordion__trigger">Do you deliver abroad?</button>
                  <div class="accordion__panel"><p>We deliver to the countries listed at checkout.</p></div>
                </div>
              </div>`
          }),
          ex({
            title: 'Carousel',
            note: 'Swipe on a phone; arrows and dots appear by themselves. <code>data-per-view</code> is the number of slides on a wide screen (fewer on small ones). Add <code>data-autoplay="5000"</code> to move every five seconds; a pause button is added.',
            raw: '<div class="carousel" data-carousel data-per-view="3"><div class="carousel__track">' + slides + '</div></div>',
            code: `
              <div class="carousel" data-carousel data-per-view="3">
                <div class="carousel__track">
                  <div class="carousel__slide">Slide 1</div>
                  <div class="carousel__slide">Slide 2</div>
                  <div class="carousel__slide">Slide 3</div>
                  <div class="carousel__slide">Slide 4</div>
                </div>
              </div>

              <!-- options: data-per-view="4" data-per-view-md="2" data-per-view-sm="1" data-autoplay="5000" -->
              <!-- a row of products: put one Shop.components.productCard(p, { compact: true }) in each slide -->`
          }),
          ex({
            title: 'Quantity stepper, countdown and drop-down menu',
            note: 'The stepper fires a normal <code>change</code> event on its input. The countdown takes a date (<code>2027-01-31T23:59:59</code>) or a time from now (<code>+3d</code>, <code>+12h</code>).',
            html: `
              <div class="stack stack--lg">
                <div class="cluster">
                  <div class="qty" data-qty>
                    <button type="button" class="qty__btn" data-qty-minus aria-label="Less">&minus;</button>
                    <input class="qty__input" type="number" value="1" min="1" max="10" aria-label="Quantity">
                    <button type="button" class="qty__btn" data-qty-plus aria-label="More">+</button>
                  </div>
                  <div class="qty qty--sm" data-qty>
                    <button type="button" class="qty__btn" data-qty-minus aria-label="Less">&minus;</button>
                    <input class="qty__input" type="number" value="2" min="1" max="5" aria-label="Quantity">
                    <button type="button" class="qty__btn" data-qty-plus aria-label="More">+</button>
                  </div>
                </div>
                <div data-countdown="+2.2d" data-countdown-done="The sale has ended"></div>
                <div class="cluster">
                  <div class="dropdown" data-dropdown>
                    <button type="button" class="btn btn--outline dropdown__toggle">Sort by {i:chevron-down:16}</button>
                    <div class="dropdown__menu">
                      <button type="button" class="dropdown__item" aria-current="true">Featured</button>
                      <button type="button" class="dropdown__item">Newest</button>
                      <button type="button" class="dropdown__item">Price, low to high</button>
                      <div class="dropdown__divider"></div>
                      <a class="dropdown__item" href="#">Clear sorting</a>
                    </div>
                  </div>
                  <div class="dropdown dropdown--end" data-dropdown>
                    <button type="button" class="btn btn--icon btn--outline dropdown__toggle" aria-label="Account menu">{i:user}</button>
                    <div class="dropdown__menu">
                      <a class="dropdown__item" href="#">My orders</a>
                      <a class="dropdown__item" href="#">Addresses</a>
                      <a class="dropdown__item" href="#">Sign out</a>
                    </div>
                  </div>
                </div>
              </div>`
          }),
          ex({
            title: 'Fade in on scroll',
            note: 'Add <code>data-reveal</code> and the block fades in when it scrolls into view (once). Values: none (slide up), <code>fade</code>, <code>zoom</code>. <code>data-reveal-delay</code> waits that many milliseconds. People who ask their device for less motion see everything at once.',
            html: `
              <div class="grid grid--3">
                <div class="card" data-reveal><div class="card__body"><p>data-reveal</p></div></div>
                <div class="card" data-reveal="fade" data-reveal-delay="200"><div class="card__body"><p>data-reveal="fade", 200 ms later</p></div></div>
                <div class="card" data-reveal="zoom" data-reveal-delay="400"><div class="card__body"><p>data-reveal="zoom", 400 ms later</p></div></div>
              </div>`
          }),
          ex({
            title: 'Copy button',
            note: 'Copies the text in <code>data-copy</code>, or the text of another element with <code>data-copy-target</code>, and shows a toast.',
            html: `
              <div class="cluster">
                <button type="button" class="btn btn--outline" data-copy="WELCOME10" data-copy-msg="Discount code copied">{i:copy:16} Copy code WELCOME10</button>
                <code id="sg-copy-source">NK-10432</code>
                <button type="button" class="btn btn--ghost btn--sm" data-copy-target="#sg-copy-source">Copy the order number</button>
              </div>`,
            code: `
              <button type="button" class="btn btn--outline" data-copy="WELCOME10" data-copy-msg="Discount code copied">Copy code</button>

              <code id="order-number">NK-10432</code>
              <button type="button" class="btn btn--ghost btn--sm" data-copy-target="#order-number">Copy the order number</button>

              // from a script
              Shop.ui.copy('WELCOME10').then(function (ok) { /* true when it worked */ });`
          })
        ]) +

        group('Small pieces from a script', 'These functions return HTML to put on the page.', [
          ex({
            title: 'Stars and spinners',
            raw: '<div class="cluster u-gap-5">' + ui.stars(4.5) + ui.stars(3, { size: 24 }) + ui.stars(7.5, { max: 10 }) +
              ui.spinner() + ui.spinner({ large: true, label: t('Loading products') }) + '</div>',
            code: `
              el.innerHTML =
                Shop.ui.stars(4.5) +                 // five stars, half stars allowed
                Shop.ui.stars(3, { size: 24 }) +     // bigger
                Shop.ui.stars(7.5, { max: 10 }) +    // out of ten
                Shop.ui.spinner() +
                Shop.ui.spinner({ large: true, label: 'Loading products' });

              // after adding HTML that uses data- attributes you may call (it is safe to repeat):
              Shop.ui.init(el);`
          })
        ]);

      ui.init(body);
    }

    /* ====================================================================
       5. Shop pieces (js/lib/components.js)
       ==================================================================== */

    // Buttons inside these examples must not change the real cart.
    function makeInert(el) {
      const note = function () { ui.toast(t('In the style guide this does nothing. On the cart page it changes the cart.')); };
      el.addEventListener('change', function (e) { e.stopPropagation(); });
      el.addEventListener('submit', function (e) { e.preventDefault(); e.stopPropagation(); note(); });
      el.addEventListener('click', function (e) {
        if (e.target.closest('[data-cart-remove], [data-cart-save], [data-coupon-remove]')) { e.stopPropagation(); note(); }
      });
    }

    function buildCommerce(body) {
      const all = Shop.catalog.all();
      if (!all.length) {
        body.innerHTML = '<div class="alert alert--info">' + esc(t('Add products to data/products.js to see the shop pieces.')) + '</div>';
        return;
      }
      const pick = function (test) { return all.filter(test)[0] || all[0]; };
      const plain = pick(function (p) { return !p.compareAt && p.stock > 5 && !(p.options || []).length; });
      const sale = pick(function (p) { return p.compareAt > p.price && p.stock > 0; });
      const soldReal = all.filter(function (p) { return p.stock === 0; })[0];
      const sold = soldReal || Object.assign({}, all[all.length - 1], { stock: 0 });
      const opts = pick(function (p) { return (p.options || []).length && (p.colors || []).length > 1; });
      const withColors = pick(function (p) { return (p.colors || []).length > 1; });
      const fresh = (Shop.catalog.newArrivals(1) || [])[0] || plain;
      const best = (Shop.catalog.bestsellers(1) || [])[0] || plain;
      const cats = Shop.catalog.categories().slice(0, 3);
      const posts = (Shop.data.posts || []).slice(0, 3);
      const cat = Shop.catalog.category(plain.category) || cats[0];

      const firstOption = (opts.options || [])[0];
      const pricedKey = Object.keys(opts.optionPrices || {})[0] || '';
      const pricedChoice = pricedKey ? { [pricedKey.split(':')[0]]: pricedKey.split(':').slice(1).join(':') } : null;

      const line = function (p, qty, key) {
        const info = Shop.catalog.price(p);
        const options = {};
        if ((p.colors || []).length) options.Color = p.colors[0].name;
        return { key: key, id: p.id, product: p, options: options, qty: qty, unitPrice: info.price, compareAt: info.compareAt, lineTotal: info.price * qty, maxQty: 10, available: true };
      };
      const subtotal = Shop.catalog.price(sale).price * 2 + Shop.catalog.price(plain).price;
      const totalsOpen = { subtotal: subtotal, discount: 0, shipping: 9, tax: Math.round(subtotal * 8) / 100, fee: 0, giftCard: 0, itemCount: 3, freeShippingRemaining: 40, couponCode: '', taxIncluded: false };
      totalsOpen.total = totalsOpen.subtotal + totalsOpen.shipping + totalsOpen.tax;
      const off = Math.round(subtotal * 10) / 100;
      const totalsDone = { subtotal: subtotal, discount: off, shipping: 0, tax: Math.round((subtotal - off) * 8) / 100, fee: 0, giftCard: 0, itemCount: 3, freeShippingRemaining: 0, couponCode: 'WELCOME10', taxIncluded: false };
      totalsDone.total = totalsDone.subtotal - totalsDone.discount + totalsDone.tax;

      body.innerHTML =
        '<p class="demo-note">These are the real pieces, built from your products. <strong>Add to cart</strong>, the heart and the compare button on the cards below really work, so they change your cart and wishlist in this browser.</p>' +

        group('Products', '', [
          ex({
            title: 'Product cards',
            note: 'From left to right: a normal product, one on sale, one that is sold out and one with options. The card shows the right badges, price and button by itself.',
            raw: C.productGrid([plain, sale, sold, opts], { columns: 4 }),
            code: `
              const products = Shop.catalog.featured(4);
              el.innerHTML = Shop.components.productGrid(products, { columns: 4 });   // 2, 3, 4 or 5 columns

              // a filtered list, with a message when nothing matches
              const found = Shop.catalog.query({ category: 'living-room', sort: 'price-asc', page: 1 });
              el.innerHTML = Shop.components.productGrid(found.items, {
                columns: 3,
                empty: { icon: 'search', title: 'Nothing found', text: 'Try another filter.' }
              });

              // one card on its own
              el.innerHTML = Shop.components.productCard(product);`
          }),
          ex({
            title: 'Compact cards and loading placeholders',
            note: 'Compact cards suit carousels and side lists. <code>showActions: false</code> leaves out the quick-view and compare buttons. The grey cards stand in while products load.',
            raw: C.productGrid([best, fresh, withColors], { columns: 5, compact: true, showActions: false }) +
              '<div class="u-mt-5">' + C.skeletonGrid(5, { columns: 5 }) + '</div>',
            code: `
              el.innerHTML = Shop.components.productGrid(products, { columns: 5, compact: true, showActions: false });
              el.innerHTML = Shop.components.productCard(product, { compact: true });

              el.innerHTML = Shop.components.skeletonGrid(5, { columns: 5 });   // while loading`
          }),
          ex({
            title: 'Price, rating, badges and stock note',
            note: 'Prices are always shown in the visitor\'s currency. Pass the chosen options to add their extra cost.',
            raw: '<div class="grid grid--2"><dl class="kv">' +
              '<dt>' + esc(t('Normal')) + '</dt><dd>' + C.price(plain) + '</dd>' +
              '<dt>' + esc(t('On sale')) + '</dt><dd>' + C.price(sale) + '</dd>' +
              '<dt>' + esc(t('With options')) + '</dt><dd>' + C.price(opts) + '</dd>' +
              (pricedChoice ? '<dt>' + esc(pricedKey.replace(':', ': ')) + '</dt><dd>' + C.price(opts, pricedChoice) + '</dd>' : '') +
              '</dl><dl class="kv">' +
              '<dt>' + esc(t('Rating')) + '</dt><dd>' + C.rating(4.6, 128) + '</dd>' +
              '<dt>' + esc(t('No count')) + '</dt><dd>' + C.rating(3.5) + '</dd>' +
              '<dt>' + esc(t('Badges')) + '</dt><dd><div class="cluster u-gap-2">' + C.badges(sale) + C.badges(fresh) + C.badges(best) + C.badges(sold) + '</div></dd>' +
              '<dt>' + esc(t('Stock')) + '</dt><dd><div class="stack stack--sm">' + C.stockNote(plain) + C.stockNote(sold) + '</div></dd>' +
              '</dl></div>',
            code: `
              Shop.components.price(product);                      // "now" price, old price and % off when on sale
              Shop.components.price(product, { Size: 'Large' });   // with the extra cost of the chosen options
              Shop.components.rating(4.6, 128);                    // stars + "(128)"
              Shop.components.rating(product.rating);
              Shop.components.badges(product);                     // Sale, New, Bestseller, Eco, Low stock, Sold out
              Shop.components.stockNote(product);                  // "In stock", "Only 3 left", "Sold out"

              // the numbers behind them
              Shop.catalog.price(product, options);                // { price, compareAt, onSale, percentOff }
              Shop.money.format(249);                              // a price in the visitor's currency`
          }),
          ex({
            title: 'Colour buttons and product pictures',
            note: 'The colour buttons work like radio buttons and fire a <code>swatch:change</code> event. Pictures are drawings until the product has real photos in <code>images</code>.',
            raw: '<div class="stack"><div class="cluster" data-sg-swatches>' + C.swatches(withColors, (withColors.colors[0] || {}).name) +
              '<span class="sg-out" data-sg-swatch-out aria-live="polite"></span></div>' +
              '<div class="grid grid--4" data-sg-views>' + [0, 1, 2, 3].map(function (v) {
                return '<div class="media media--square">' + C.productImage(withColors, { view: v, alt: withColors.name + ', ' + t('view {n}', { n: v + 1 }) }) + '</div>';
              }).join('') + '</div></div>',
            code: `
              el.innerHTML = Shop.components.swatches(product, 'Oat');        // 'Oat' = the chosen colour
              el.addEventListener('swatch:change', function (e) {
                // e.detail = { name: 'Moss', hex: '#6f7d5c' }
              });

              // <img> for a product: view 0 front, 1 closer, 2 detail, 3 in a room
              Shop.components.productImage(product, { view: 0, color: 'Moss', size: 400 });
              Shop.art.images(product, 'Moss');                               // the four picture addresses`
          }),
          ex({
            title: 'Buttons that work anywhere',
            note: 'Put one of these attributes on any button, on any page, and it works with no extra script. The counters update by themselves.',
            html: `
              <div class="cluster">
                <button type="button" class="btn btn--primary" data-add-to-cart="${esc(plain.id)}">{i:cart} Add to cart</button>
                <button type="button" class="btn btn--outline" data-quick-view="${esc(opts.id)}">{i:eye} Quick view</button>
                <button type="button" class="btn btn--icon btn--outline" data-wishlist-toggle="${esc(plain.id)}" aria-label="Save to wishlist">{i:heart}</button>
                <button type="button" class="btn btn--icon btn--outline" data-compare-toggle="${esc(plain.id)}" aria-label="Compare">{i:compare}</button>
                <span class="text-sm text-muted">In cart: <strong data-cart-count>0</strong> &nbsp; Wishlist: <strong data-wishlist-count>0</strong> &nbsp; Compare: <strong data-compare-count>0</strong></span>
              </div>`,
            code: `
              <button type="button" class="btn btn--primary" data-add-to-cart="p001">Add to cart</button>
              <button type="button" class="btn btn--primary" data-add-to-cart="p001" data-qty="2" data-options='{"Size":"Large"}'>Add two, large</button>
              <button type="button" class="btn btn--outline" data-quick-view="p001">Quick view</button>
              <button type="button" class="btn btn--icon" data-wishlist-toggle="p001" aria-label="Save to wishlist">\${Shop.icon('heart')}</button>
              <button type="button" class="btn btn--icon" data-compare-toggle="p001" aria-label="Compare">\${Shop.icon('compare')}</button>

              <!-- live counters -->
              <span data-cart-count></span> <span data-wishlist-count></span> <span data-compare-count></span>

              // the same from a script
              Shop.cart.add('p001', 2, { Size: 'Large' });      // { ok, message, line }
              Shop.wishlist.toggle('p001');
              Shop.components.quickView('p001');
              Shop.layout.openCart();`
          })
        ]) +

        group('Finding your way', '', [
          ex({
            title: 'Breadcrumbs',
            raw: C.breadcrumbs([
              { label: t('Home'), href: url('index.html') },
              { label: t('Shop'), href: url('shop.html') },
              { label: cat ? cat.name : t('Category'), href: url('shop.html', { category: cat ? cat.slug : '' }) },
              { label: plain.name }
            ]),
            code: `
              el.innerHTML = Shop.components.breadcrumbs([
                { label: 'Home', href: Shop.util.url('index.html') },
                { label: 'Shop', href: Shop.util.url('shop.html') },
                { label: category.name, href: Shop.util.url('shop.html', { category: category.slug }) },
                { label: product.name }                     // the last one has no link
              ]);`
          }),
          ex({
            title: 'Page numbers',
            note: 'Try it: the numbers here are live. On a real page each number is a link made by <code>hrefFor</code>.',
            raw: '<div data-sg-pages></div>',
            code: `
              el.innerHTML = Shop.components.pagination({
                page: 4,
                pages: 12,
                hrefFor: function (n) { return Shop.util.url('shop.html', { page: n }); }
              });`
          }),
          ex({
            title: 'Section heading',
            raw: C.sectionHead({ eyebrow: t('Just in'), title: t('New arrivals'), text: t('Fresh pieces, added this month.'), linkLabel: t('View all'), linkHref: url('shop.html', { filter: 'new' }) }),
            code: `
              el.innerHTML = Shop.components.sectionHead({
                eyebrow: 'Just in',
                title: 'New arrivals',
                text: 'Fresh pieces, added this month.',
                linkLabel: 'View all',
                linkHref: Shop.util.url('shop.html', { filter: 'new' })
              });`
          }),
          ex({
            title: 'Category cards and journal cards',
            raw: '<div class="grid grid--3">' + cats.map(function (c) { return C.categoryCard(c); }).join('') + '</div>' +
              (posts.length ? '<div class="grid grid--3 u-mt-5">' + posts.map(function (p) { return C.postCard(p); }).join('') + '</div>' : ''),
            code: `
              el.innerHTML = '<div class="grid grid--3">' +
                Shop.catalog.categories().map(function (c) { return Shop.components.categoryCard(c); }).join('') +
                '</div>';

              el.innerHTML = '<div class="grid grid--3">' +
                Shop.data.posts.map(function (p) { return Shop.components.postCard(p); }).join('') +
                '</div>';`
          })
        ]) +

        group('Cart and orders', '', [
          ex({
            title: 'Cart lines',
            note: 'The first two are as on the cart page (with a quantity box and buttons), the last one is the small read-only kind used at checkout and in order pages.',
            attrs: 'data-sg-inert',
            raw: C.cartLine(line(sale, 2, 'sg-line-1'), { saveForLater: true }) +
              C.cartLine(line(plain, 1, 'sg-line-2')) +
              C.cartLine(line(withColors, 1, null), { editable: false, compact: true }),
            code: `
              // the cart page
              el.innerHTML = Shop.cart.items().map(function (line) {
                return Shop.components.cartLine(line, { saveForLater: true });
              }).join('');

              // read-only and small (checkout, order pages, mini-cart)
              Shop.components.cartLine(line, { editable: false, compact: true });

              // the quantity box and the Remove button change the cart by themselves;
              // draw your lines again when that happens
              Shop.on('cart:change', render);`
          }),
          ex({
            title: 'Order summary',
            note: 'Left: before a discount, with the free-delivery bar and the code box. Right: a code applied and delivery free.',
            tint: true,
            attrs: 'data-sg-inert',
            raw: '<div class="grid grid--2">' +
              C.summary(totalsOpen, { title: t('Order summary'), showCoupon: true }) +
              C.summary(totalsDone, { title: t('Order summary'), ctaLabel: t('Checkout'), ctaHref: url('checkout.html') }) +
              '</div>',
            code: `
              function render() {
                el.innerHTML = Shop.components.summary(Shop.cart.totals(), {
                  title: 'Order summary',
                  showCoupon: true,                       // the discount code box
                  ctaLabel: 'Checkout',
                  ctaHref: Shop.util.url('checkout.html')
                });
              }
              render();
              Shop.on('cart:change', render);

              // only the "add X more for free delivery" bar
              Shop.components.freeShipping(Shop.cart.totals());`
          }),
          ex({
            title: 'Order status badges and empty state',
            raw: '<div class="cluster">' + Shop.orders.statuses().map(function (s) { return C.orderStatus(s.id); }).join('') + '</div>' +
              C.emptyState({ icon: 'heart', title: t('Your wishlist is empty'), text: t('Tap the heart on a product to save it here.'), ctaLabel: t('Browse the shop'), ctaHref: url('shop.html') }),
            code: `
              Shop.components.orderStatus(order.status);     // pending, paid, processing, shipped, delivered, cancelled, refunded

              el.innerHTML = Shop.components.emptyState({
                icon: 'heart',
                title: 'Your wishlist is empty',
                text: 'Tap the heart on a product to save it here.',
                ctaLabel: 'Browse the shop',
                ctaHref: Shop.util.url('shop.html')
              });`
          })
        ]);

      // live page numbers
      const pages = qs('[data-sg-pages]', body);
      const drawPages = function (page) {
        pages.innerHTML = C.pagination({ page: page, pages: 12, hrefFor: function (n) { return '#page-' + n; } });
      };
      drawPages(4);
      pages.addEventListener('click', function (e) {
        const a = e.target.closest('[data-page-link]');
        if (!a) return;
        e.preventDefault();
        drawPages(Number(a.getAttribute('data-page-link')));
        const now = qs('.is-current', pages);
        if (now) now.focus();
      });

      // colour buttons report what was picked and repaint the four pictures
      const swatchBox = qs('[data-sg-swatches]', body);
      if (swatchBox) {
        swatchBox.addEventListener('swatch:change', function (e) {
          const detail = e.detail || {};
          qs('[data-sg-swatch-out]', swatchBox).textContent = t('Picked: {name}', { name: detail.name || '' });
          const urls = Shop.art.images(withColors, detail.name);
          qsa('[data-sg-views] img', body).forEach(function (img, i) { if (urls[i]) img.src = urls[i]; });
        });
      }

      qsa('[data-sg-inert]', body).forEach(makeInert);
      ui.init(body);
      if (typeof C.sync === 'function') C.sync(body);
      // fill the live counters
      qsa('[data-cart-count]', body).forEach(function (el) { el.textContent = String(Shop.cart.count()); });
      qsa('[data-wishlist-count]', body).forEach(function (el) { el.textContent = String(Shop.wishlist.count()); });
      qsa('[data-compare-count]', body).forEach(function (el) { el.textContent = String(Shop.compare.count()); });
    }

    /* ====================================================================
       6. Icons
       ==================================================================== */

    function buildIcons(body) {
      const names = Shop.icons.names();
      body.innerHTML =
        group('All icons', '', [
          '<div class="sg-panel"><div class="sg-panel__row">' +
            '<div class="form-field sg-panel__grow"><label for="sg-icon-search">' + esc(t('Search icons')) + '</label>' +
            '<input class="input" id="sg-icon-search" type="search" autocomplete="off" placeholder="' + esc(t('cart, heart, arrow ...')) + '"></div>' +
            '<p class="text-sm text-muted" data-sg-icon-count role="status" aria-live="polite"></p>' +
          '</div></div>',
          '<div class="sg-icons" data-sg-icons>' + names.map(function (n) {
            return '<button type="button" class="sg-icon" data-sg-icon="' + esc(n) + '" data-copy="' + esc(n) + '" data-copy-msg="' + esc(t('Copied {text}', { text: n })) + '">' +
              Shop.icon(n, 24) + '<span>' + esc(n) + '</span></button>';
          }).join('') + '</div>' +
          '<p class="text-muted" data-sg-icon-none hidden>' + esc(t('No icon has that name.')) + '</p>'
        ]) +
        group('Using an icon', '', [
          ex({
            title: 'Sizes and colour',
            note: 'The second argument is the size in pixels (20 if left out). The colour is the text colour around the icon. An unknown name gives a neutral dot.',
            html: `
              <div class="cluster u-gap-5">
                {i:truck:16} {i:truck:20} {i:truck:24} {i:truck:32}
                <span style="color: var(--c-primary)">{i:heart-filled:24}</span>
                <span style="color: var(--c-success)">{i:check-circle:24}</span>
                <span style="color: var(--c-star)">{i:star:24}</span>
                <button type="button" class="btn btn--primary">{i:cart} Add to cart</button>
                <button type="button" class="btn btn--icon btn--outline" aria-label="Search">{i:search}</button>
              </div>`,
            code: `
              // in a page script
              el.innerHTML =
                Shop.icon('truck') +                 // 20 pixels
                Shop.icon('truck', 32) +             // 32 pixels
                '<span style="color: var(--c-primary)">' + Shop.icon('heart-filled', 24) + '</span>' +
                '<button type="button" class="btn btn--primary">' + Shop.icon('cart') + ' Add to cart</button>' +
                '<button type="button" class="btn btn--icon" aria-label="Search">' + Shop.icon('search') + '</button>';

              Shop.icons.names();        // every name
              Shop.icons.has('cart');    // true

              // Arrows turn around in right-to-left languages by themselves.
              // Add class "icon--flip" to make any other icon do the same.
              // New icon: add one line to ICONS in js/lib/icons.js (24 x 24 grid).`
          })
        ]);

      const input = qs('#sg-icon-search', body);
      const count = qs('[data-sg-icon-count]', body);
      const none = qs('[data-sg-icon-none]', body);
      const buttons = qsa('[data-sg-icon]', body);
      const filter = function () {
        const q = input.value.trim().toLowerCase();
        let n = 0;
        buttons.forEach(function (b) {
          const hit = !q || b.getAttribute('data-sg-icon').indexOf(q) !== -1;
          b.hidden = !hit;
          if (hit) n++;
        });
        none.hidden = n > 0;
        count.textContent = q ? t('{n} of {total} icons', { n: n, total: buttons.length }) : t('{n} icons', { n: buttons.length });
      };
      input.addEventListener('input', debounce(filter, 80));
      filter();
    }

    /* ====================================================================
       7. Product drawings (js/lib/art.js)
       ==================================================================== */

    function fullHex(hex) {
      const h = String(hex || '').trim();
      if (/^#[0-9a-f]{6}$/i.test(h)) return h.toLowerCase();
      if (/^#[0-9a-f]{3}$/i.test(h)) return ('#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3]).toLowerCase();
      return '';
    }

    function buildArt(body) {
      const shapes = Shop.art.shapes();
      const palette = (Shop.catalog.colors() || []).map(function (c) { return { name: c.name, hex: fullHex(c.hex) }; })
        .filter(function (c) { return c.hex; }).slice(0, 8);
      const kinds = ['hero', 'sale', 'journal', 'about', 'room'];
      const people = ['Sam Taylor', 'Amira Khan', 'Jo', 'Luis Ortega', 'Mei Lin', 'Olu Adeyemi'];
      const cats = Shop.catalog.categories().slice(0, 4);
      const posts = (Shop.data.posts || []).slice(0, 4);
      // Start on a mid-tone (not near black or white), so the drawings read well
      const tone = function (hex) {
        return (parseInt(hex.slice(1, 3), 16) * 0.3 + parseInt(hex.slice(3, 5), 16) * 0.59 + parseInt(hex.slice(5, 7), 16) * 0.11) / 255;
      };
      const mid = palette.filter(function (c) { const v = tone(c.hex); return v > 0.35 && v < 0.8; })[0];
      let color = mid ? mid.hex : (palette.length ? palette[0].hex : '');

      const shapeSrc = function (shape, view) {
        return Shop.art.uri({ id: 'sg-' + shape, shape: shape, colors: [] }, color ? { view: view, color: color } : { view: view });
      };
      const bannerSrc = function (kind) { return Shop.art.banner(kind, color ? { color: color } : {}); };

      body.innerHTML =
        group('Every shape, four views', 'A product uses the drawing named in its <code>shape</code>. The views are: front, closer, detail, in a room.', [
          '<div class="sg-panel"><div class="sg-panel__row">' +
            '<label class="sg-panel__label" for="sg-art-color">' + esc(t('Colour')) + '</label>' +
            '<input class="sg-color" id="sg-art-color" type="color" value="' + esc(color || '#c9b79c') + '">' +
            '<div class="cluster u-gap-2" role="group" aria-label="' + esc(t('Colours used in the shop')) + '">' + palette.map(function (c) {
              return '<button type="button" class="swatch" style="--swatch: ' + esc(c.hex) + '" data-sg-art-color="' + esc(c.hex) + '" aria-label="' + esc(c.name) + '" aria-pressed="' + (c.hex === color) + '"></button>';
            }).join('') + '</div>' +
            '<code class="text-sm" data-sg-art-hex>' + esc(color) + '</code>' +
          '</div></div>',
          '<div class="sg-art">' + shapes.map(function (shape) {
            return '<figure class="sg-art__item"><div class="sg-art__views">' + [0, 1, 2, 3].map(function (v) {
              return '<img src="' + shapeSrc(shape, v) + '" alt="' + esc(t('{shape}, view {n}', { shape: shape, n: v + 1 })) +
                '" width="400" height="400" loading="lazy" decoding="async" data-sg-shape="' + esc(shape) + '" data-sg-view="' + v + '">';
            }).join('') + '</div><figcaption class="sg-art__name">' + esc(shape) + '</figcaption></figure>';
          }).join('') + '</div>',
          ex({
            title: 'Drawing a product',
            code: `
              // data/products.js: the drawing and its colours
              { id: 'p001', name: 'Oslo lounge chair', shape: 'chair',
                colors: [{ name: 'Oat', hex: '#d9c9b0' }, { name: 'Moss', hex: '#6f7d5c' }],
                images: [] }                                   // real photos here replace the drawings

              // in a page script
              Shop.components.productImage(product, { view: 0 });        // a ready <img>
              Shop.art.uri(product, { view: 3, color: 'Moss' });         // address for <img src>
              Shop.art.images(product, 'Moss');                          // all four addresses
              Shop.art.shapes();                                         // every shape name

              // Art addresses contain single quotes: always put them inside double quotes,
              // as in  <img src="\${Shop.art.uri(product)}" alt="...">`
          })
        ]) +
        group('Banners', 'Wide pictures (1200 x 600) for heroes and promo blocks. They follow the colour picked above.', [
          '<div class="grid grid--3">' + kinds.map(function (k) {
            return '<figure class="sg-art__item sg-art__wide"><img src="' + bannerSrc(k) + '" alt="' + esc(t('{kind} banner', { kind: k })) +
              '" width="1200" height="600" loading="lazy" decoding="async" data-sg-banner="' + esc(k) + '"><figcaption class="sg-art__name">' + esc(k) + '</figcaption></figure>';
          }).join('') + '</div>',
          ex({
            title: 'Using a banner',
            code: `
              <img src="\${Shop.art.banner('hero')}" alt="">
              <img src="\${Shop.art.banner('sale', { color: '#b4532a' })}" alt="">
              // kinds: 'hero', 'sale', 'journal', 'about', 'room'`
          })
        ]) +
        group('Avatars, category and journal pictures', '', [
          '<div class="cluster u-gap-4">' + people.map(function (name) {
            return '<span class="stack stack--sm" style="align-items: center"><span class="avatar avatar--lg"><img src="' + Shop.art.avatar(name) + '" alt=""></span>' +
              '<span class="text-xs text-muted">' + esc(name) + '</span></span>';
          }).join('') + '</div>',
          '<div class="grid grid--4">' + cats.map(function (c) {
            return '<figure class="sg-art__item sg-art__wide"><img src="' + Shop.art.category(c) + '" alt="" loading="lazy" decoding="async"><figcaption class="sg-art__name">category: ' + esc(c.slug) + '</figcaption></figure>';
          }).join('') + '</div>',
          '<div class="grid grid--4">' + posts.map(function (p) {
            return '<figure class="sg-art__item sg-art__wide"><img src="' + Shop.art.post(p) + '" alt="" loading="lazy" decoding="async"><figcaption class="sg-art__name">post: ' + esc(p.slug) + '</figcaption></figure>';
          }).join('') + '</div>',
          ex({
            title: 'Other pictures',
            code: `
              <span class="avatar avatar--lg"><img src="\${Shop.art.avatar('Sam Taylor')}" alt="Sam Taylor"></span>
              <img src="\${Shop.art.category(category)}" alt="">     // uses the category's shape and colour
              <img src="\${Shop.art.post(post)}" alt="">             // uses the post's shape and colour`
          })
        ]);

      const input = qs('#sg-art-color', body);
      const label = qs('[data-sg-art-hex]', body);
      const paint = function () {
        label.textContent = color;
        qsa('[data-sg-art-color]', body).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-sg-art-color') === color)); });
        qsa('[data-sg-shape]', body).forEach(function (img) {
          img.src = shapeSrc(img.getAttribute('data-sg-shape'), Number(img.getAttribute('data-sg-view')));
        });
        qsa('[data-sg-banner]', body).forEach(function (img) { img.src = bannerSrc(img.getAttribute('data-sg-banner')); });
      };
      const paintSoon = debounce(paint, 180);
      input.addEventListener('input', function () { color = fullHex(input.value); paintSoon(); });
      body.addEventListener('click', function (e) {
        const b = e.target.closest('[data-sg-art-color]');
        if (!b) return;
        color = b.getAttribute('data-sg-art-color');
        input.value = color;
        paint();
      });
    }

    /* ====================================================================
       8. Layout helpers
       ==================================================================== */

    const UTILITIES = [
      ['u-mt-0 ... u-mt-7', 'Space above, from none to large (the --s-1 ... --s-7 steps)'],
      ['u-mb-0 ... u-mb-7', 'Space below'],
      ['u-gap-1 ... u-gap-6', 'Gap between the children of a grid, stack, cluster or u-flex box'],
      ['u-flex', 'A row of items, centred on the line'],
      ['u-between', 'Push the first and last item to opposite ends (with u-flex)'],
      ['u-center', 'Centre the children both ways (with u-flex)'],
      ['u-wrap', 'Let a row wrap onto more lines'],
      ['u-grow', 'Take up the space that is left in a row'],
      ['u-text-center, u-text-end', 'Text alignment (end follows the reading direction)'],
      ['u-muted', 'Grey, quieter text'],
      ['u-bold', 'Bold text'],
      ['u-nowrap', 'Keep text on one line'],
      ['u-full', 'Full width'],
      ['u-hidden', 'Hide completely (also from screen readers)'],
      ['u-sr-only', 'Hide on screen but keep for screen readers'],
      ['u-hide-mobile', 'Hide below 900 pixels'],
      ['u-hide-desktop', 'Hide from 900 pixels up'],
      ['no-print', 'Leave out when the page is printed']
    ];

    function buildLayout(body) {
      const box = function (text, extra) { return '<div class="sg-box' + (extra ? ' ' + extra : '') + '">' + text + '</div>'; };
      body.innerHTML =
        group('Page frame', '', [
          ex({
            title: 'Container',
            note: 'Centres the content and keeps a gutter at the sides. Every band of a page has one.',
            raw: '<div class="stack">' +
              '<div class="sg-box">.container &nbsp; <span data-sg-value="--container"></span></div>' +
              '<div class="sg-box sg-box--narrow">.container.container--narrow &nbsp; <span data-sg-value="--container-narrow"></span></div></div>',
            code: `
              <div class="container">Up to 1240 pixels wide, centred</div>
              <div class="container container--narrow">Up to 760 pixels: text pages, forms, checkout steps</div>`
          }),
          ex({
            title: 'Page heading and sections',
            note: 'A section is one band of the page. <code>.section--tint</code> gives it the tinted background. End every page with a section so there is air above the footer.',
            flush: true,
            html: `
              <div class="container">
                <div class="page-head">
                  <span class="eyebrow">Help</span>
                  <h2 class="page-head__title">Delivery and returns</h2>
                  <p class="page-head__text">Everything about getting your order, and sending it back.</p>
                </div>
              </div>
              <section class="section section--tint">
                <div class="container">
                  <div class="section__head">
                    <div>
                      <h2 class="section__title">Bestsellers</h2>
                      <p class="section__text">The pieces people come back for.</p>
                    </div>
                    <a class="link" href="#">View all</a>
                  </div>
                  <div class="sg-box">Section content</div>
                  <hr class="divider">
                  <div class="sg-box">More content, after a .divider</div>
                </div>
              </section>`
          }),
          ex({
            title: 'Starting a new page',
            note: 'Copy this into a new <code>.html</code> file. <code>data-page="NAME"</code> loads <code>js/pages/NAME.js</code>; leave it out if the page needs no script.',
            code: `
              <!doctype html>
              <html lang="en">
              <head>
                <meta charset="utf-8">
                <meta name="viewport" content="width=device-width, initial-scale=1">
                <title>Page title</title>
                <meta name="description" content="One line about this page.">
                <link rel="icon" href="assets/favicon.svg">
                <link rel="stylesheet" href="css/shop.css">
                <link rel="stylesheet" href="css/pages/NAME.css">
                <script src="js/boot.js" data-page="NAME"></script>
              </head>
              <body data-page="NAME">
                <a class="skip-link" href="#main">Skip to content</a>
                <div id="site-header"></div>
                <main id="main" class="site-main">
                  <div class="container">
                    <div class="page-head">
                      <h1 class="page-head__title">Page title</h1>
                    </div>
                  </div>
                  <section class="section">
                    <div class="container" id="content"></div>
                  </section>
                </main>
                <div id="site-footer"></div>
                <noscript><p class="noscript">This shop needs JavaScript to show products and the cart.</p></noscript>
              </body>
              </html>

              // js/pages/NAME.js
              (function () {
                'use strict';
                Shop.ready(function () {
                  const { esc, qs, url } = Shop.util;
                  const t = Shop.i18n.t;
                  qs('#content').innerHTML = Shop.components.productGrid(Shop.catalog.featured(4));
                  Shop.seo.set({ title: t('Page title') });
                });
              })();`
          })
        ]) +

        group('Arranging things', 'All of these are one column on phones.', [
          ex({
            title: 'Grid',
            note: 'Equal columns. <code>.grid--auto</code> fits as many as it can; set the smallest width with <code>--grid-min</code>.',
            raw: '<div class="stack">' +
              '<div class="grid grid--2">' + box('grid--2') + box('2') + '</div>' +
              '<div class="grid grid--3">' + box('grid--3') + box('2') + box('3') + '</div>' +
              '<div class="grid grid--4">' + box('grid--4') + box('2') + box('3') + box('4') + '</div>' +
              '<div class="grid grid--auto u-gap-2" style="--grid-min: 7rem">' + box('grid--auto') + box('2') + box('3') + box('4') + box('5') + box('6') + '</div></div>',
            code: `
              <div class="grid grid--2"> ... </div>     <!-- 2 columns from 640px -->
              <div class="grid grid--3"> ... </div>     <!-- 2 from 480px, 3 from 900px -->
              <div class="grid grid--4"> ... </div>     <!-- 2 from 480px, 3 from 900px, 4 from 1200px -->
              <div class="grid grid--auto" style="--grid-min: 12rem"> ... </div>
              <div class="grid grid--3 u-gap-2"> ... </div>     <!-- a smaller gap -->`
          }),
          ex({
            title: 'Stack and cluster',
            note: 'A stack puts children under each other with an even gap. A cluster is a row that wraps.',
            raw: '<div class="grid grid--3">' +
              '<div class="stack stack--sm">' + box('stack--sm') + box('2') + box('3') + '</div>' +
              '<div class="stack">' + box('stack') + box('2') + box('3') + '</div>' +
              '<div class="stack stack--lg">' + box('stack--lg') + box('2') + box('3') + '</div></div>' +
              '<div class="cluster u-mt-5">' + box('cluster') + box('wraps') + box('when') + box('there') + box('is no') + box('room') + '</div>',
            code: `
              <div class="stack"> ... </div>            <!-- also stack--sm and stack--lg -->
              <div class="cluster"> ... </div>          <!-- tags, buttons, small details -->`
          }),
          ex({
            title: 'Split',
            note: 'Two equal columns from 900 pixels, centred against each other. <code>.split--top</code> lines them up at the top; <code>.split--reverse</code> swaps them on wide screens.',
            raw: '<div class="split">' + box('Text', 'sg-box--tall') + box('Picture', 'sg-box--tall') + '</div>',
            code: `
              <div class="split">
                <div>Text</div>
                <div>Picture</div>
              </div>
              <div class="split split--reverse split--top"> ... </div>`
          }),
          ex({
            title: 'Sidebar layout',
            note: 'A side column beside the main content from 900 pixels: 280 pixels at the start, or 360 pixels at the end with <code>.sidebar-layout--end</code> (cart and checkout). Add <code>.sidebar-layout__aside--sticky</code> to keep the side column in view.',
            raw: '<div class="stack stack--lg"><div class="sidebar-layout">' +
              '<aside class="sidebar-layout__aside">' + box('aside: filters', 'sg-box--tall') + '</aside>' +
              '<div class="sidebar-layout__main">' + box('main: products', 'sg-box--tall') + '</div></div>' +
              '<div class="sidebar-layout sidebar-layout--end">' +
              '<div class="sidebar-layout__main">' + box('main: cart lines', 'sg-box--tall') + '</div>' +
              '<aside class="sidebar-layout__aside">' + box('aside: summary', 'sg-box--tall') + '</aside></div></div>',
            code: `
              <div class="sidebar-layout">
                <aside class="sidebar-layout__aside sidebar-layout__aside--sticky">Filters</aside>
                <div class="sidebar-layout__main">Products</div>
              </div>

              <div class="sidebar-layout sidebar-layout--end">
                <div class="sidebar-layout__main">Cart lines</div>
                <aside class="sidebar-layout__aside">Summary</aside>
              </div>`
          })
        ]) +

        group('Small helpers', 'One-job classes that start with <code>u-</code>. They load last, so they always win over a component style.', [
          '<div class="table-wrap"><table class="table"><thead><tr><th scope="col">Class</th><th scope="col">What it does</th></tr></thead><tbody>' +
          UTILITIES.map(function (u) { return '<tr><th scope="row"><code>' + esc(u[0]) + '</code></th><td>' + esc(u[1]) + '</td></tr>'; }).join('') +
          '</tbody></table></div>',
          ex({
            title: 'Using the helpers',
            html: `
              <div class="u-flex u-between u-wrap u-gap-3">
                <strong>u-flex u-between</strong>
                <span class="u-muted u-nowrap">u-muted u-nowrap</span>
              </div>
              <p class="u-mt-4 u-text-center u-bold">u-mt-4 u-text-center u-bold</p>
              <p class="u-mt-2 u-text-end">u-mt-2 u-text-end</p>
              <p class="u-mt-2 u-hide-mobile">u-hide-mobile: you only see this on a wide screen</p>
              <p class="u-mt-2 u-hide-desktop">u-hide-desktop: you only see this on a small screen</p>
              <button type="button" class="btn btn--icon btn--outline u-mt-3">{i:search}<span class="u-sr-only">Search</span></button>`
          })
        ]);
    }

    /* ====================================================================
       Drawing the sections (only when they come near the screen)
       ==================================================================== */

    const BUILD = {
      colours: buildColours, type: buildType, components: buildComponents, interactive: buildInteractive,
      commerce: buildCommerce, icons: buildIcons, art: buildArt, layout: buildLayout
    };

    function render(section) {
      if (section.classList.contains('is-ready')) return;
      section.classList.add('is-ready');
      const body = qs('[data-sg-body]', section);
      const build = BUILD[section.getAttribute('data-sg-section')];
      if (!body || !build) return;
      try {
        build(body);
      } catch (err) {
        console.error('[styleguide] could not draw section', section.id, err);
        body.innerHTML = '<div class="alert alert--error" role="alert">' + esc(t('This section could not be drawn.')) + '</div>';
      }
      refreshValues();
    }

    function renderUpTo(section) {
      for (let i = 0; i < sections.length; i++) {
        render(sections[i]);
        if (sections[i] === section) break;
      }
    }

    const watcher = 'IntersectionObserver' in window
      ? new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          watcher.unobserve(entry.target);
          render(entry.target);
        });
      }, { rootMargin: '600px 0px' })
      : null;

    sections.forEach(function (section, i) {
      if (!watcher || i === 0) render(section);
      else watcher.observe(section);
    });

    /* ====================================================================
       Side menu: jump to a section, mark where you are
       ==================================================================== */

    const nav = qs('#sg-nav');
    const links = qsa('.sg-nav__link', nav);

    // How tall the sticky header is, so the menu can sit right under it.
    function measureHeader() {
      const wrap = qs('.site-header-wrap');
      const sticky = wrap && getComputedStyle(wrap).position === 'sticky';
      docEl.style.setProperty('--sg-top', (sticky ? Math.round(wrap.getBoundingClientRect().height) : 0) + 'px');
    }

    function setCurrent(id) {
      links.forEach(function (a) {
        const on = a.getAttribute('href') === '#' + id;
        if (on === (a.getAttribute('aria-current') === 'true')) return;
        if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
        // phones: keep the current link in view in the sideways-scrolling row
        if (on && nav.scrollWidth > nav.clientWidth && typeof nav.scrollTo === 'function') {
          const box = nav.getBoundingClientRect();
          const item = a.getBoundingClientRect();
          nav.scrollTo({ left: nav.scrollLeft + (item.left - box.left) - (box.width - item.width) / 2, behavior: 'auto' });
        }
      });
    }

    function spy() {
      const line = (parseFloat(docEl.style.getPropertyValue('--sg-top')) || 0) + 120;
      let current = sections[0];
      sections.forEach(function (s) { if (s.getBoundingClientRect().top <= line) current = s; });
      setCurrent(current.id);
    }

    nav.addEventListener('click', function (e) {
      const a = e.target.closest('a[href^="#"]');
      const target = a ? document.getElementById(a.getAttribute('href').slice(1)) : null;
      if (target) renderUpTo(target);          // draw what is above first, so the jump lands in the right place
    });

    window.addEventListener('scroll', throttle(spy, 120), { passive: true });
    window.addEventListener('resize', debounce(function () { measureHeader(); refreshValues(); spy(); }, 150));

    measureHeader();
    spy();

    // Opened with a link like styleguide.html#sg-icons
    const wanted = location.hash ? document.getElementById(location.hash.slice(1)) : null;
    if (wanted && sections.indexOf(wanted) !== -1) {
      renderUpTo(wanted);
      setTimeout(function () {
        // Jump straight there (no long animated scroll down the whole page)
        try { wanted.scrollIntoView({ behavior: 'instant', block: 'start' }); } catch (err) { wanted.scrollIntoView(); }
        spy();
      }, 0);
    }

    /* ====================================================================
       Clicks inside the guide
       ==================================================================== */

    main.addEventListener('click', function (e) {
      const target = e.target;

      const run = target.closest('[data-sg-run]');
      if (run && RUN[run.getAttribute('data-sg-run')]) { RUN[run.getAttribute('data-sg-run')](run); return; }

      const preset = target.closest('[data-sg-preset]');
      if (preset) { Shop.theme.setPreset(preset.getAttribute('data-sg-preset')); return; }

      const mode = target.closest('[data-sg-mode]');
      if (mode) { Shop.theme.setMode(mode.getAttribute('data-sg-mode')); return; }

      if (target.closest('[data-sg-reset]')) {
        const fileDefault = Shop.configDefaults && Shop.configDefaults.theme ? Shop.configDefaults.theme.preset : '';
        if (fileDefault) Shop.theme.setPreset(fileDefault);
        Shop.theme.setMode('auto');
        ui.toast(t('Back to the shop default.'), { type: 'success' });
        return;
      }

      // "pick one" groups in the examples (joined buttons, colour dots)
      const picked = target.closest('[data-sg-pick] > button');
      if (picked) {
        qsa('button', picked.parentElement).forEach(function (b) {
          b.setAttribute('aria-pressed', String(b === picked));
          if (b.classList.contains('swatch')) b.classList.toggle('swatch--selected', b === picked);
        });
        return;
      }

      // on/off chips in the examples
      const chip = target.closest('[data-sg-toggle]');
      if (chip) {
        const on = chip.getAttribute('aria-pressed') !== 'true';
        chip.setAttribute('aria-pressed', String(on));
        chip.classList.toggle('chip--active', on);
        return;
      }

      // sample links go nowhere
      if (target.closest('.sg-ex__preview a[href="#"]')) e.preventDefault();
    });

    /* ====================================================================
       Keep the live values in step with the theme
       ==================================================================== */

    function themeChanged() {
      drawTheme();
      refreshValues();
      setTimeout(refreshValues, 60);      // once more, after the new colours have settled
    }
    Shop.on('theme:change', themeChanged);
    Shop.on('config:change', themeChanged);
    Shop.on('cart:change', function () {
      qsa('[data-cart-count]', main).forEach(function (el) { el.textContent = String(Shop.cart.count()); });
    });
  });
})();

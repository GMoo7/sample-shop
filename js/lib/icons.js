/* ==========================================================================
   ICONS  -  the small line drawings used on buttons, menus and badges.
   Public API:
     Shop.icon(name, size = 20)  -> '<svg class="icon" ...>' text to put in HTML
     Shop.icons.names()          -> list of every icon name
     Shop.icons.has(name)        -> true if that icon exists
   Safe to change: add a new icon by adding one line to ICONS below
   (drawn on a 24 x 24 grid). Colour comes from the text colour around it.
   ========================================================================== */
(function () {
  'use strict';
  const Shop = (window.Shop = window.Shop || {});

  const p = (d, more) => '<path d="' + d + '"' + (more ? ' ' + more : '') + '/>';
  const c = (x, y, r, more) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '"' + (more ? ' ' + more : '') + '/>';
  const r = (x, y, w, h, rx, more) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + rx + '"' +
    (more ? ' ' + more : '') + '/>';
  const FILL = 'fill="currentColor"';
  const SOLID = 'fill="currentColor" stroke="none"';
  const RING = c(12, 12, 9);
  const STAR = 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z';
  const HEART = 'M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z';
  const CUBE = 'M12 3l8 4.3v9.4L12 21l-8-4.3V7.3z';

  // The cog wheel is worked out with a little maths so its teeth are even.
  function gear() {
    const pts = [];
    const f = (v) => String(Math.round(v * 10) / 10);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      [[6.7, -0.27], [9.4, -0.15], [9.4, 0.15], [6.7, 0.27]].forEach((t) => {
        pts.push(f(12 + t[0] * Math.cos(a + t[1])) + ' ' + f(12 + t[0] * Math.sin(a + t[1])));
      });
    }
    return p('M' + pts.join('L') + 'z') + c(12, 12, 2.8);
  }

  const ICONS = {
    // ---- shopping
    cart: p('M3 4h2.2l2.3 11h10.3l1.7-8H5.9') + c(9.5, 19, 1.4) + c(17, 19, 1.4),
    bag: p('M5 8h14l-1 12.5H6z') + p('M9 8V6.5a3 3 0 0 1 6 0V8'),
    heart: p(HEART),
    'heart-filled': p(HEART, FILL),
    tag: p('M3.5 4.5v7.2l8.8 8.8a1.5 1.5 0 0 0 2.1 0l6.1-6.1a1.5 1.5 0 0 0 0-2.1L11.7 3.5H4.5a1 1 0 0 0-1 1z') + c(8, 8, 1.3),
    percent: p('M18.5 5.5l-13 13') + c(7, 7, 2.5) + c(17, 17, 2.5),
    gift: r(3.5, 8, 17, 4, 1) + p('M5 12v8h14v-8M12 8v12') +
      p('M12 8C10.5 4.5 7 4 7 6.2 7 8 10 8 12 8zM12 8c1.5-3.5 5-4 5-1.8C17 8 14 8 12 8z'),
    'credit-card': r(2.5, 5, 19, 14, 2) + p('M2.5 9.5h19M6 15h4'),
    truck: p('M5 16.5H2.5V6h11v10.5H9') + p('M13.5 9.5h3.8l3.2 3.4v3.6H19M15 16.5h-1.5') + c(7, 17, 2) + c(17, 17, 2),
    box: p(CUBE) + p('M4 7.3l8 4.4 8-4.4M12 11.7V21'),
    package: p(CUBE) + p('M4 7.3l8 4.4 8-4.4M12 11.7V21M8 5.2l8 4.3v3.2'),
    compare: p('M4 8h14M14.5 4.5L18 8l-3.5 3.5M20 16H6M9.5 12.5L6 16l3.5 3.5'),
    store: p('M4.5 13v7.5h15V13') + p('M3 10l1.5-5.5h15L21 10a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z') + p('M10 20.5V16h4v4.5'),
    wallet: p('M4 7.5V17a2.5 2.5 0 0 0 2.5 2.5h12a1.5 1.5 0 0 0 1.5-1.5V9a1.5 1.5 0 0 0-1.5-1.5H6A2 2 0 0 1 6 3.5h11v4') +
      p('M16.2 13.5v.01'),
    cash: r(2.5, 6, 19, 12, 2) + c(12, 12, 2.6) + p('M6 12v.01M18 12v.01'),
    bank: p('M3.5 9.5L12 4l8.5 5.5zM5.5 9.5v8M10 9.5v8M14 9.5v8M18.5 9.5v8M3.5 20.5h17M4.5 17.5h15'),

    // ---- people and account
    user: c(12, 8, 3.6) + p('M4.8 20c.6-3.8 3.5-6 7.2-6s6.6 2.2 7.2 6'),
    users: c(9, 8.5, 3.2) + p('M2.8 19.5c.5-3.3 3-5.2 6.2-5.2s5.7 1.9 6.2 5.2') +
      p('M15.5 5.6a3.2 3.2 0 0 1 0 5.8M17.8 14.8c1.9.7 3.1 2.3 3.4 4.7'),
    lock: r(5, 10.5, 14, 10, 2) + p('M8 10.5V8a4 4 0 0 1 8 0v2.5M12 15v1.2'),
    key: c(8, 15.5, 4) + p('M11 12.5L19.5 4M16 7.5l2.5 2.5'),
    logout: p('M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4') + p('M15.5 7.5L20 12l-4.5 4.5M20 12H9.5'),
    settings: gear(),
    home: p('M3.5 11L12 3.5l8.5 7.5') + p('M5.5 9.5V20h13V9.5') + p('M10 20v-5.5h4V20'),

    // ---- navigation
    search: c(10.5, 10.5, 6) + p('M15 15l5 5'),
    'zoom-in': c(10.5, 10.5, 6) + p('M15 15l5 5M10.5 8v5M8 10.5h5'),
    menu: p('M4 7h16M4 12h16M4 17h16'),
    close: p('M6 6l12 12M18 6L6 18'),
    'chevron-left': p('M14.5 6l-6 6 6 6'),
    'chevron-right': p('M9.5 6l6 6-6 6'),
    'chevron-down': p('M6 9.5l6 6 6-6'),
    'chevron-up': p('M6 14.5l6-6 6 6'),
    'arrow-left': p('M20 12H4M10 6l-6 6 6 6'),
    'arrow-right': p('M4 12h16M14 6l6 6-6 6'),
    external: p('M13.5 4.5h6v6M19.5 4.5L11 13') + p('M17.5 13.5v4a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2h4'),
    expand: p('M4 9.5V4h5.5M20 9.5V4h-5.5M4 14.5V20h5.5M20 14.5V20h-5.5'),
    more: p('M5 12v.01M12 12v.01M19 12v.01', 'stroke-width="2.6"'),
    filter: p('M4 5h16l-6.2 7.4V18l-3.6 1.8v-7.4z'),
    sort: p('M7 5v14M4 16l3 3 3-3M17 19V5M14 8l3-3 3 3'),
    grid: r(4, 4, 6.5, 6.5, 1.2) + r(13.5, 4, 6.5, 6.5, 1.2) + r(4, 13.5, 6.5, 6.5, 1.2) + r(13.5, 13.5, 6.5, 6.5, 1.2),
    list: p('M9 6.5h11M9 12h11M9 17.5h11') + p('M4.5 6.5v.01M4.5 12v.01M4.5 17.5v.01', 'stroke-width="2.2"'),

    // ---- ratings and status
    star: p(STAR, FILL),
    'star-half': p('M12 3.5v13.3l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z', FILL) + p(STAR),
    'star-empty': p(STAR),
    check: p('M5 12.5l4.5 4.5L19 7.5'),
    'check-circle': RING + p('M8 12.3l2.8 2.8L16 9.6'),
    info: RING + p('M12 11v5.5M12 7.7v.01'),
    alert: p('M12 4L2.8 19.5h18.4z') + p('M12 10v4.5M12 17.2v.01'),
    help: RING + p('M9.3 9.3a2.8 2.8 0 0 1 5.4 1c0 1.8-2.7 2.3-2.7 4M12 17.3v.01'),
    shield: p('M12 3l7.5 3v5.5c0 4.6-3.1 8-7.5 9.5-4.4-1.5-7.5-4.9-7.5-9.5V6z') + p('M9 12l2.2 2.2L15.2 10'),
    award: c(12, 9, 5.5) + p('M8.8 13.5L7.5 21l4.5-2.5 4.5 2.5-1.3-7.5'),
    sparkle: p('M11 4l1.6 4.9a3 3 0 0 0 1.9 1.9l5 1.7-5 1.6a3 3 0 0 0-1.9 1.9L11 21l-1.6-5a3 3 0 0 0-1.9-1.9l-5-1.6 5-1.7a3 3 0 0 0 1.9-1.9z') +
      p('M19 3v4M17 5h4'),
    leaf: p('M5 19C5 10 10 5 20 4.5c.4 9-4 15-12 14.5') + p('M4 20.5c2.5-5 6-8.5 11-11'),
    bolt: p('M13 2.5L5 13.5h6l-1 8 8-11h-6z'),
    dot: c(12, 12, 2.5, SOLID),

    // ---- actions
    plus: p('M12 5v14M5 12h14'),
    minus: p('M5 12h14'),
    trash: p('M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7M10 11v5M14 11v5'),
    edit: p('M4 20l.8-4L16 4.8a2 2 0 0 1 2.8 0l.4.4a2 2 0 0 1 0 2.8L8 19.2z') + p('M14.5 6.5l3 3'),
    eye: p('M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z') + c(12, 12, 3),
    'eye-off': p('M4 4l16 16') +
      p('M9.9 5.8A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-2.6 3.4M6.3 7.4A16 16 0 0 0 2.5 12S6 18.5 12 18.5a9 9 0 0 0 3.9-.9') +
      p('M9.9 9.9a3 3 0 0 0 4.2 4.2'),
    refresh: p('M19.5 12a7.5 7.5 0 0 1-13.2 4.9M4.5 12a7.5 7.5 0 0 1 13.2-4.9') + p('M17.9 3.6v3.7h-3.7M6.1 20.4v-3.7h3.7'),
    undo: p('M8.5 5l-4 4 4 4') + p('M4.5 9H15a4.5 4.5 0 0 1 0 9H8'),
    share: c(18, 5.5, 2.5) + c(6, 12, 2.5) + c(18, 18.5, 2.5) + p('M8.2 10.8l7.6-4.1M8.2 13.2l7.6 4.1'),
    copy: r(8.5, 8.5, 12, 12, 2) + p('M15.5 8.5V5.5a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3'),
    link: p('M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.2 1.2') + p('M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.2-1.2'),
    download: p('M12 4v11M7.5 10.5L12 15l4.5-4.5M4.5 19.5h15'),
    upload: p('M12 15V4M7.5 8.5L12 4l4.5 4.5M4.5 19.5h15'),
    send: p('M21 3L10.5 13.5M21 3l-6.5 18-4-7.5L3 9.5z'),
    printer: p('M7 8V3.5h10V8M7 17H4.5A1.5 1.5 0 0 1 3 15.5v-6A1.5 1.5 0 0 1 4.5 8h15A1.5 1.5 0 0 1 21 9.5v6a1.5 1.5 0 0 1-1.5 1.5H17') +
      p('M7 14h10v6.5H7z'),
    bookmark: p('M6.5 3.5h11v17L12 16.5l-5.5 4z'),
    play: p('M7 4.5v15l12-7.5z'),

    // ---- contact and info
    mail: r(3, 5, 18, 14, 2) + p('M3.5 7l8.5 6.5L20.5 7'),
    phone: p('M5 4h3.5l1.7 4.3-2.2 1.4a11 11 0 0 0 6.3 6.3l1.4-2.2L20 15.5V19a1.5 1.5 0 0 1-1.6 1.5C10.5 20 4 13.5 3.5 5.6A1.5 1.5 0 0 1 5 4z'),
    message: p('M4 5.5h16v11H10l-4.5 3.5v-3.5H4z'),
    headset: p('M4.5 13v-1.5a7.5 7.5 0 0 1 15 0V13') + r(3, 12.5, 4, 6, 1.5) + r(17, 12.5, 4, 6, 1.5) + p('M19 18.5c0 1.6-1.5 2.5-4 2.5h-1.5'),
    'map-pin': p('M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z') + c(12, 10, 2.3),
    clock: RING + p('M12 7v5l3.2 2'),
    calendar: r(3.5, 5, 17, 15.5, 2) + p('M3.5 10h17M8 3v4M16 3v4'),
    bell: p('M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z') + p('M10 21h4'),
    globe: RING + p('M3 12h18') + p('M12 3c2.8 2.6 4 5.6 4 9s-1.2 6.4-4 9c-2.8-2.6-4-5.6-4-9s1.2-6.4 4-9z'),
    sun: c(12, 12, 4) + p('M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4'),
    moon: p('M20.5 14A8.5 8.5 0 1 1 10 3.5a7.6 7.6 0 0 0 10.5 10.5z'),
    image: r(3, 4.5, 18, 15, 2) + c(8.5, 9.5, 1.6) + p('M4 17.5l5-5 3.5 3.5 3-3 4.5 4.5'),
    file: p('M6 3.5h8l4.5 4.5v12.5H6z') + p('M14 3.5V8h4.5M9 13h6M9 16.5h6'),
    chart: p('M3.5 20.5h17') + r(5.5, 12, 3, 8.5, 0.6) + r(10.5, 5, 3, 15.5, 0.6) + r(15.5, 9, 3, 11.5, 0.6),
    ruler: p('M3 16.5L16.5 3 21 7.5 7.5 21z') + p('M7.5 12l2 2M10.5 9l2 2M13.5 6l2 2'),
    quote: p('M5 12.5h4V17H5zM13.5 12.5h4V17h-4z', FILL) + p('M5 12.5c0-3 1.5-5 4.5-5.5M13.5 12.5c0-3 1.5-5 4.5-5.5'),

    // ---- brand marks (simple glyphs)
    whatsapp: p('M3.5 20.5l1.3-4.6A8.2 8.2 0 1 1 8.2 19.2z') +
      p('M9 8.6c-.3 2.9 3.4 6.6 6.3 6.3l.6-1.5-1.8-1-.8.8c-1-.4-2-1.4-2.4-2.4l.8-.8-1-1.8z', 'stroke-width="1.2"'),
    instagram: r(3.5, 3.5, 17, 17, 5) + c(12, 12, 4) + p('M17.2 6.8v.01'),
    facebook: p('M14 21v-8h3l.5-3.5H14V7.4c0-1 .5-1.9 2-1.9h1.6V2.7S16.2 2.5 15 2.5c-2.7 0-4.5 1.6-4.5 4.6v2.4h-3V13h3v8z'),
    pinterest: RING + p('M9.6 20.4l2.1-8.6') + p('M9.4 13.4c-1-2.6.4-5.4 3.1-5.4 2.3 0 3.6 1.6 3.4 3.7-.2 2.2-1.6 3.6-3.3 3.3-.8-.1-1.4-.6-1.6-1.2'),
    youtube: r(2.5, 5.5, 19, 13, 4) + p('M10 9.2v5.6l5-2.8z', FILL),
    'x-twitter': p('M4 4h4.2L20 20h-4.2z') + p('M19.5 4l-6.3 6.9M10.8 13.4L4.5 20'),
    tiktok: p('M14 3.5v11.2a3.8 3.8 0 1 1-3.8-3.8') + p('M14 3.5c.3 2.8 2 4.5 4.8 4.8'),
    linkedin: r(3.5, 3.5, 17, 17, 3) + p('M8 10.5V16M8 7.6v.01M11.5 16v-5.5M11.5 13c0-1.6 1-2.6 2.4-2.6s2.1 1 2.1 2.4V16')
  };

  // Other words people may ask for; they point to an icon above.
  const ALIASES = {
    x: 'close', twitter: 'x-twitter', email: 'mail', envelope: 'mail', location: 'map-pin', pin: 'map-pin', delete: 'trash',
    remove: 'trash', cog: 'settings', gear: 'settings', warning: 'alert', error: 'alert', question: 'help', wishlist: 'heart',
    account: 'user', profile: 'user', customers: 'users', team: 'users', returns: 'undo', return: 'undo', back: 'arrow-left',
    orders: 'package', products: 'box', dashboard: 'grid', analytics: 'chart', stats: 'chart', success: 'check-circle',
    card: 'credit-card', payment: 'credit-card', delivery: 'truck', shipping: 'truck', secure: 'shield', eco: 'leaf',
    new: 'sparkle', sale: 'percent', discount: 'percent', coupon: 'tag', pencil: 'edit', view: 'eye', time: 'clock',
    language: 'globe', dark: 'moon', light: 'sun', photo: 'image', chat: 'message', support: 'headset', print: 'printer',
    basket: 'bag', hamburger: 'menu', zoom: 'zoom-in', fullscreen: 'expand', fast: 'bolt', date: 'calendar',
    notification: 'bell', document: 'file', invoice: 'file', money: 'cash', cod: 'cash', reload: 'refresh', sync: 'refresh'
  };

  function icon(name, size) {
    const key = String(name == null ? '' : name).toLowerCase().trim();
    const body = ICONS[key] || ICONS[ALIASES[key]] || ICONS.dot;
    const px = Math.max(1, Math.round(Number(size) || 20));
    return '<svg class="icon" width="' + px + '" height="' + px + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + body + '</svg>';
  }

  Shop.icon = icon;
  Shop.icons = {
    names: () => Object.keys(ICONS),
    has: (name) => {
      const key = String(name == null ? '' : name).toLowerCase().trim();
      return !!(ICONS[key] || ICONS[ALIASES[key]]);
    }
  };
})();

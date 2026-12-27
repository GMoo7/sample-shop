/* ==========================================================================
   ART  -  drawn pictures, so the shop works with no photo files at all.
   Each product gets a tidy flat drawing made from its `shape` and colour.
   When a product has real photos in `images`, those are used instead.
   Public API:
     Shop.art.product(product, {view, color, bg})  -> SVG text (400 x 400)
         view: 0 front, 1 closer, 2 detail, 3 in a room
     Shop.art.uri(product, opts)       -> the same picture as an <img src>
     Shop.art.images(product, color)   -> list of image addresses (photos or 4 drawings)
     Shop.art.category(category)       -> <img src> for a category card
     Shop.art.banner(kind, {color})    -> <img src>, 1200 x 600
         kinds: 'hero', 'sale', 'journal', 'about', 'room'
     Shop.art.post(post)               -> <img src>, 800 x 500
     Shop.art.avatar(name)             -> <img src>, round badge with initials
     Shop.art.shapes()                 -> list of shape names
   Safe to change: the colour names just below. To add a drawing, add one
   entry to SHAPES (drawn in a 400 x 400 box, standing on the line y = 330).
   ========================================================================== */
(function () {
  'use strict';
  const Shop = (window.Shop = window.Shop || {});

  /* ---- colours used inside the drawings -------------------------------- */
  const INK = '#3a342e', WOOD = '#b98a5e', WOOD_D = '#96693f', WOOD_L = '#d3a97f', OAK = '#c79c70';
  const CREAM = '#f4eee4', SAND = '#e9dfd0', PAPER = '#fbf7ef', WHITE = '#ffffff', DARK = '#2a2019';
  const LEAF = '#6f8f5f', LEAF_D = '#557348', LEAF_L = '#8aa878';
  const CLAY = '#c8553d', HONEY = '#d9a441', SAGE = '#5d7a6b', PINE = '#3f5a4d', PEACH = '#d98b4a', APRICOT = '#e0a15a';
  const GLOW = '#fff0c2', STEEL = '#b9bfc2', POT = '#c7835c', FLOOR = '#d9bf9c', FLOOR_D = '#cdb08a', RUG = '#efe7da';
  const ANY = ['#c9b79c', '#6f7d5c', '#c8553d', '#8a9aa5', '#d9a441', '#7b6a58', '#3f5a4d', '#d8a7a0', '#4a5568', '#b5651d'];
  const WOODS = [WOOD, WOOD_L, '#8a6a4f', '#5a4a3c', OAK];
  const FACES = ['#b4532a', '#2f4a3c', '#5d7a6b', '#8a5a44', '#4a5568', '#a4670c', '#7b4b6a', '#2f6690', '#6f7d5c', '#96493f'];

  /* ---- small colour helpers --------------------------------------------- */
  const n = Math.round;
  function rgb(hex) {
    let h = String(hex || '').trim().replace('#', '');
    if (h.length === 3 || h.length === 4) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (!/^[0-9a-f]{6}/i.test(h)) return null;
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  const isHex = (v) => typeof v === 'string' && /^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(v.trim()) && !!rgb(v);
  const norm = (v) => '#' + rgb(v).map((x) => (x < 16 ? '0' : '') + x.toString(16)).join('');
  function mix(a, b, t) {                       // t = how much of b (0..1)
    const x = rgb(a) || [200, 190, 175], y = rgb(b) || x;
    return '#' + x.map((v, i) => { const q = n(v + (y[i] - v) * t); return (q < 16 ? '0' : '') + q.toString(16); }).join('');
  }
  const shade = (c, t) => mix(c, '#1c1712', t);
  const tint = (c, t) => mix(c, WHITE, t);
  const lum = (c) => { const v = rgb(c) || [200, 190, 175]; return (0.299 * v[0] + 0.587 * v[1] + 0.114 * v[2]) / 255; };
  const near = (a, b) => { const x = rgb(a), y = rgb(b); return Math.abs(x[0] - y[0]) + Math.abs(x[1] - y[1]) + Math.abs(x[2] - y[2]) < 90; };
  function hash(s) {
    let h = 2166136261;
    s = String(s);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  // main colour + darker and lighter partners
  function pal(main) {
    const L = lum(main), dark = L < 0.17;
    return {
      m: main,
      d: dark ? tint(main, 0.14) : shade(main, 0.15),
      dd: dark ? tint(main, 0.28) : shade(main, 0.3),
      l: L > 0.9 ? shade(main, 0.05) : tint(main, dark ? 0.2 : 0.26),
      ll: tint(main, 0.6)
    };
  }

  /* ---- tiny SVG builders ------------------------------------------------- */
  const R = (x, y, w, h, r, f, e) => `<rect x='${x}' y='${y}' width='${w}' height='${h}'${r ? ` rx='${r}'` : ''} fill='${f}'${e || ''}/>`;
  const C = (x, y, r, f, e) => `<circle cx='${x}' cy='${y}' r='${r}' fill='${f}'${e || ''}/>`;
  const E = (x, y, rx, ry, f, e) => `<ellipse cx='${x}' cy='${y}' rx='${rx}' ry='${ry}' fill='${f}'${e || ''}/>`;
  const P = (d, f, e) => `<path d='${d}' fill='${f}'${e || ''}/>`;
  const S = (d, c, w, e) => `<path d='${d}' fill='none' stroke='${c}' stroke-width='${w}' stroke-linecap='round' stroke-linejoin='round'${e || ''}/>`;
  const D = (d, c, w, dash, e) => `<path d='${d}' fill='none' stroke='${c}' stroke-width='${w}' stroke-dasharray='${dash}'${e || ''}/>`;
  const G = (t, s) => `<g transform='${t}'>${s}</g>`;
  const O = (v) => ` opacity='${v}'`;
  const mir = (s) => s + G('matrix(-1 0 0 1 400 0)', s);                  // left part + its mirror image
  const zoom = (k, x, y, s) => G(`translate(${n(x * (1 - k))} ${n(y * (1 - k))}) scale(${k})`, s);
  const shadow = (x, w) => E(x, 332, w, 9, DARK, O('.13'));
  const svg = (w, h, body, slice) => `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${w} ${h}' width='${w}' height='${h}'` +
    `${slice ? ` preserveAspectRatio='xMidYMid slice'` : ''} aria-hidden='true' focusable='false'>${body}</svg>`;
  const leaf = (r, k, f) => `<path d='M0 0C-28-40-28-92 0-130 28-92 28-40 0 0z' transform='translate(200 238) rotate(${r}) scale(${k})' fill='${f}'/>`;

  /* ---- the 24 drawings ----------------------------------------------------
     t: how it stands  (floor | top = sits on furniture | wall | hang | flat)
     w: half width of the ground shadow, x: its centre, f: point the detail view zooms on,
     mat: texture shown in the detail view, nat: wood colours when the product has no colour,
     d(c): the drawing; c.m main colour, c.d darker, c.dd darkest, c.l lighter, c.ll palest. */
  const SHAPES = {
    chair: { t: 'floor', w: 118, f: [176, 226], mat: 'fabric', d: (c) =>
      mir(P('M150 292h10l-3 32h-6z', WOOD_D)) + mir(P('M114 292h16l-10 38h-8z', WOOD)) +
      R(124, 100, 152, 180, 50, c.m) + C(200, 162, 5, c.d) +
      mir(R(94, 184, 46, 112, 22, c.d)) + R(110, 256, 180, 40, 14, c.d) + R(138, 214, 124, 50, 18, c.l) },

    sofa: { t: 'floor', w: 168, f: [146, 232], mat: 'fabric', d: (c) =>
      mir(P('M66 298h14l-4 32h-8z', WOOD)) + R(64, 138, 272, 130, 38, c.m) + S('M200 154v58', c.d, 3) +
      mir(R(40, 196, 52, 104, 24, c.d)) + R(56, 262, 288, 40, 14, c.d) +
      R(96, 222, 102, 46, 16, c.l) + R(202, 222, 102, 46, 16, c.l) },

    table: { t: 'floor', w: 150, f: [126, 196], mat: 'wood', nat: 1, d: (c) =>
      C(190, 142, 10, APRICOT) + C(208, 140, 11, PEACH) + P('M168 146h64a32 24 0 0 1-64 0z', CREAM) +
      R(74, 190, 252, 20, 0, c.d) + mir(P('M78 190h22l-7 140h-10z', c.m)) + R(50, 170, 300, 22, 8, c.m) +
      R(50, 170, 300, 8, 4, c.l, O('.6')) },

    desk: { t: 'floor', w: 150, f: [276, 214], mat: 'wood', nat: 1, d: (c) =>
      P('M108 192h12l-3 132h-7z', c.dd) + P('M64 192h14l-3 138h-8z', c.d) +
      P('M240 292h12l-2 38h-8z', c.d) + P('M312 292h12l-2 38h-8z', c.d) + R(232, 192, 100, 102, 4, c.d) +
      R(242, 204, 80, 34, 3, c.m) + R(242, 248, 80, 34, 3, c.m) + C(282, 221, 4, INK) + C(282, 265, 4, INK) +
      R(70, 166, 54, 10, 2, CLAY) + R(76, 157, 44, 9, 2, SAND) +
      R(284, 170, 36, 6, 3, INK) + S('M302 170v-40', INK, 4) + P('M282 132l8-30h24l8 30z', HONEY) +
      R(48, 176, 304, 18, 6, c.m) },

    bed: { t: 'floor', w: 156, f: [140, 232], mat: 'fabric', d: (c) =>
      R(64, 112, 272, 176, 26, c.d) + mir(R(72, 304, 14, 26, 2, WOOD_D)) + R(56, 286, 288, 26, 6, WOOD) +
      R(62, 214, 276, 76, 12, CREAM) + mir(R(88, 186, 104, 46, 20, '#fffaf2')) +
      P('M52 250a14 14 0 0 1 14-14h268a14 14 0 0 1 14 14v52H52z', c.m) + R(52, 236, 296, 22, 11, c.l) +
      S('M128 276v26M200 272v30M272 276v26', c.d, 3, O('.45')) },

    shelf: { t: 'floor', w: 108, f: [200, 162], mat: 'wood', nat: 1, d: (c) =>
      R(110, 60, 180, 270, 6, c.m) + R(122, 72, 156, 246, 2, c.dd) +
      R(130, 88, 10, 40, 1, CLAY) + R(142, 82, 12, 46, 1, SAND) + R(156, 92, 9, 36, 1, SAGE) +
      C(238, 98, 12, LEAF) + C(252, 102, 10, LEAF_D) + R(232, 108, 26, 20, 3, SAND) +
      R(142, 158, 24, 34, 10, HONEY) + R(148, 150, 12, 12, 2, HONEY) + R(204, 184, 58, 8, 1, SAND) + R(210, 176, 46, 8, 1, CLAY) +
      R(134, 222, 52, 34, 4, WOOD_L) + R(232, 212, 12, 44, 1, SAGE) + R(246, 206, 10, 50, 1, HONEY) + R(258, 216, 12, 40, 1, SAND) +
      R(132, 280, 62, 38, 4, SAND) + R(206, 280, 62, 38, 4, WOOD_L) +
      R(122, 128, 156, 8, 0, c.m) + R(122, 192, 156, 8, 0, c.m) + R(122, 256, 156, 8, 0, c.m) },

    lamp: { t: 'top', w: 78, f: [200, 196], mat: 'fabric', d: (c) =>
      R(164, 322, 72, 8, 4, c.dd) + P('M172 326c-22-34-6-88 18-98h20c24 10 40 64 18 98z', c.d) +
      S('M182 300c-8-22-2-44 8-56', c.l, 6, O('.6')) + R(193, 196, 14, 34, 0, HONEY) +
      P('M150 90h100l34 110H116z', c.m) + P('M150 90h26l-16 110h-44z', c.l, O('.55')) },

    pendant: { t: 'hang', f: [200, 226], mat: 'metal', d: (c) =>
      P('M130 256L70 400h260L270 256z', GLOW, O('.4')) + S('M200 0v150', INK, 3) + C(200, 256, 18, GLOW) +
      P('M110 250a90 90 0 0 1 180 0z', c.m) + S('M134 222a68 68 0 0 1 38-46', c.l, 7, O('.7')) +
      R(104, 244, 192, 12, 6, c.d) + R(188, 146, 24, 20, 5, INK) },

    vase: { t: 'top', w: 72, f: [200, 196], mat: 'ceramic', d: (c) =>
      S('M200 176C196 130 178 100 160 66M200 176c4-46 18-80 38-112M200 176V84', LEAF_D, 3) +
      C(156, 62, 11, LEAF) + C(180, 92, 10, LEAF_L) + C(182, 128, 9, LEAF) + C(242, 60, 11, LEAF_L) + C(218, 92, 10, LEAF) +
      C(218, 128, 9, LEAF_L) + C(200, 80, 11, LEAF) + C(194, 112, 8, LEAF_L) +
      R(168, 320, 64, 10, 4, c.d) + P('M176 170h48c0 30 46 50 46 100c0 40-30 60-70 60s-70-20-70-60c0-50 46-70 46-100z', c.m) +
      R(170, 160, 60, 14, 7, c.d) + S('M150 268c0-24 14-42 28-58', c.l, 7, O('.8')) },

    plant: { t: 'floor', w: 70, f: [200, 226], mat: 'ceramic', d: (c) =>
      leaf(-58, 0.85, LEAF_D) + leaf(58, 0.85, LEAF_D) + leaf(-28, 1.05, LEAF) + leaf(28, 1.05, LEAF) + leaf(0, 1.2, LEAF_L) +
      S('M200 236V110', LEAF, 3) + P('M150 244h100l-12 86h-76z', c.m) + R(142, 230, 116, 20, 6, c.d) +
      S('M170 262l6 50', c.l, 6, O('.6')) },

    rug: { t: 'flat', f: [150, 210], mat: 'fabric', d: (c) =>
      R(68, 118, 276, 180, 4, DARK, O('.1')) + D('M55 110v180M345 110v180', c.d, 14, '3 6') + R(62, 110, 276, 180, 4, c.m) +
      `<rect x='78' y='126' width='244' height='148' rx='2' fill='none' stroke='${c.l}' stroke-width='4'/>` +
      P('M200 150l44 50-44 50-44-50z', c.l) + P('M200 172l24 28-24 28-24-28z', c.d) +
      mir(P('M118 180l16 20-16 20-16-20z', c.d)) + D('M100 142h200M100 258h200', c.d, 4, '12 8') },

    cushion: { t: 'top', r: 'seat', w: 92, f: [200, 236], mat: 'fabric', d: (c) =>
      P('M110 146Q200 164 290 146Q272 236 290 326Q200 308 110 326Q128 236 110 146z', c.m) +
      `<path d='M140 176Q200 187 260 176Q249 236 260 296Q200 285 140 296Q151 236 140 176z' fill='none' stroke='${c.l}' stroke-width='4'/>` +
      S('M186 222l-12-12M214 222l12-12M186 250l-12 12M214 250l12 12', c.d, 3, O('.6')) + C(200, 236, 7, c.d) +
      C(110, 146, 8, c.d) + C(290, 146, 8, c.d) + C(110, 326, 8, c.d) + C(290, 326, 8, c.d) },

    candle: { t: 'top', w: 76, f: [200, 186], mat: 'ceramic', d: (c) =>
      C(200, 136, 38, GLOW, O('.55')) + P('M200 112c13 17 15 28 0 44c-15-16-13-27 0-44z', HONEY) +
      P('M200 132c6 8 7 13 0 20c-7-7-6-12 0-20z', '#fff6d8') +
      P('M140 172v136a22 22 0 0 0 22 22h76a22 22 0 0 0 22-22V172z', c.m) + E(200, 172, 60, 13, c.d) + E(200, 173, 50, 8, c.ll) +
      S('M200 156v16', INK, 3) + R(160, 222, 80, 60, 5, CREAM) + S('M174 244h52M182 260h36', INK, 3, O('.45')) },

    mirror: { t: 'wall', f: [262, 150], mat: 'metal', d: (c) =>
      C(207, 222, 124, DARK, O('.12')) + S('M152 100L200 44l48 56', WOOD_D, 5) + C(200, 44, 6, INK) +
      C(200, 212, 124, c.m) + C(200, 212, 108, '#dde8e8') + S('M146 196l64-64M156 244l100-100', WHITE, 10, O('.7')) },

    clock: { t: 'wall', f: [200, 205], mat: 'metal', d: (c) => {
      let ticks = '';
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6, r1 = i % 3 ? 95 : 88;
        ticks += `M${n(200 + r1 * Math.sin(a))} ${n(205 - r1 * Math.cos(a))}L${n(200 + 102 * Math.sin(a))} ${n(205 - 102 * Math.cos(a))}`;
      }
      return C(207, 215, 128, DARK, O('.12')) + C(200, 205, 128, c.m) + C(200, 205, 112, PAPER) + S(ticks, INK, 4) +
        S('M200 205l-44-26', INK, 8) + S('M200 205l66-40', INK, 5) + S('M200 205l-12 62', CLAY, 2) +
        C(200, 205, 8, INK) + C(200, 205, 3, HONEY);
    } },

    basket: { t: 'floor', w: 96, f: [200, 216], mat: 'weave', nat: 1, d: (c) =>
      S('M134 182v-12a17 17 0 0 1 34 0v12M232 182v-12a17 17 0 0 1 34 0v12', c.dd, 7) +
      P('M108 190h184l-22 126a16 16 0 0 1-16 14H146a16 16 0 0 1-16-14z', c.m) +
      D('M136 216h128M136 268h128', c.d, 5, '16 12') + D('M122 242h156M150 294h100', c.d, 5, '16 12') +
      R(100, 178, 200, 20, 10, c.d) },

    mug: { t: 'top', w: 84, x: 190, f: [190, 210], mat: 'ceramic', d: (c) =>
      S('M246 200h18a30 30 0 0 1 0 60h-18', c.d, 16) +
      P('M108 160h140v130a40 40 0 0 1-40 40h-60a40 40 0 0 1-40-40z', c.m) + E(178, 160, 70, 14, c.d) + E(178, 162, 60, 9, '#6b4a35') +
      S('M132 196v74', c.l, 8, O('.7')) + S('M160 128c-10-14 10-22 0-38M196 130c-10-14 10-22 0-38', c.d, 4, O('.45')) },

    bowl: { t: 'top', w: 92, f: [200, 226], mat: 'ceramic', d: (c) =>
      E(200, 210, 110, 20, c.d) + E(200, 212, 100, 15, c.dd) + C(168, 200, 22, APRICOT) + C(212, 194, 25, PEACH) + C(248, 204, 18, APRICOT) +
      R(166, 316, 68, 14, 5, c.d) + P('M90 210a110 20 0 0 0 220 0c0 70-50 112-110 112s-110-42-110-112z', c.m) +
      S('M118 252c8 24 24 42 46 52', c.l, 7, O('.7')) },

    pan: { t: 'top', w: 118, x: 184, f: [214, 262], mat: 'metal', d: (c) => G('translate(-14 0)',
      S('M282 268l96-30', WOOD, 16) + S('M270 272l34-11', INK, 12) +
      P('M56 256a120 34 0 0 0 240 0l-16 46a104 28 0 0 1-208 0z', c.m) + E(176, 256, 120, 34, c.d) + E(176, 258, 106, 26, c.dd) +
      E(160, 258, 42, 13, PAPER) + E(166, 256, 13, 6, HONEY)) },

    board: { t: 'top', w: 104, x: 208, f: [200, 150], mat: 'wood', nat: 1, d: (c) =>
      C(300, 304, 26, '#e8c558') + C(300, 304, 18, '#f6e9a8') + R(176, 58, 48, 80, 18, c.m) + C(200, 84, 9, c.dd) +
      R(126, 118, 148, 212, 20, c.m) + S('M158 150v150M198 168v136M240 142v160', c.d, 3, O('.55')) },

    stool: { t: 'floor', w: 96, f: [176, 176], mat: 'wood', nat: 1, d: (c) =>
      R(194, 172, 12, 150, 0, WOOD_D) + R(130, 258, 140, 8, 4, WOOD_D) + mir(P('M138 172h18l-20 158h-12z', WOOD)) +
      R(116, 146, 168, 28, 14, c.m) + R(124, 150, 152, 8, 4, c.l, O('.6')) },

    bench: { t: 'floor', w: 160, f: [124, 226], mat: 'fabric', nat: 1, d: (c) =>
      mir(P('M70 248h18l-5 82h-10z', WOOD_D)) + R(86, 284, 228, 8, 3, WOOD_D) + R(44, 232, 312, 18, 5, WOOD) +
      `<rect x='70' y='160' width='58' height='50' rx='12' fill='${c.l}' transform='rotate(-8 99 185)'/>` +
      R(50, 204, 300, 32, 13, c.m) + S('M125 209v22M200 209v22M275 209v22', c.d, 3, O('.6')) },

    frame: { t: 'wall', f: [150, 128], mat: 'wood', nat: 1, d: (c) =>
      R(107, 80, 200, 260, 6, DARK, O('.12')) + R(100, 70, 200, 260, 6, c.m) + R(116, 86, 168, 228, 2, PAPER) +
      R(140, 112, 120, 176, 0, SAND) + C(226, 160, 24, PEACH) +
      P('M140 288v-58c30-30 50-20 70 0s40 10 50-10v68z', SAGE) + P('M140 288v-28c30-14 60-6 80 6s30 4 40 0v22z', PINE) },

    throw: { t: 'top', r: 'seat', w: 122, f: [226, 244], mat: 'fabric', d: (c) =>
      D('M100 324h200', c.d, 16, '3 6') + R(84, 258, 232, 60, 24, c.d) + R(84, 214, 232, 60, 24, c.m) + R(84, 170, 232, 60, 24, c.l) +
      R(246, 170, 10, 148, 0, c.dd, O('.4')) + R(264, 170, 5, 148, 0, c.dd, O('.4')) }
  };

  // shown when a product has no shape, or one that is not in the list
  const BOX = { t: 'floor', w: 110, f: [210, 220], mat: 'wood', d: () =>
    P('M100 184l26-40h148l26 40z', OAK) + R(100, 184, 200, 146, 4, WOOD_L) + P('M184 144h32l4 40h-40z', CREAM) +
    R(180, 184, 40, 40, 0, CREAM) + R(214, 270, 66, 40, 3, CREAM) + S('M224 284h46M224 296h30', WOOD_D, 3) };

  const shapeOf = (name) => (Object.prototype.hasOwnProperty.call(SHAPES, name) ? SHAPES[name] : BOX);
  const grounded = (sh) => sh.t === 'floor' || sh.t === 'top';

  /* ---- placing a drawing somewhere in a bigger scene --------------------- */
  // floor/top shapes: y = the ground line.  wall/flat shapes: y = their middle.  hang: y is ignored.
  function put(name, color, x, y, k, bare) {
    const sh = shapeOf(name);
    const body = (grounded(sh) && !bare ? shadow(sh.x || 200, sh.w) : '') + sh.d(pal(color));
    const ty = grounded(sh) ? y - 330 * k : sh.t === 'hang' ? 0 : y - 205 * k;
    return G(`translate(${n(x - 200 * k)} ${n(ty)}) scale(${k})`, body);
  }

  // small framed print for the walls (3 different prints)
  function pic(x, y, w, v) {
    const k = (w - 20) / 60, h = n(80 * k + 20);
    const art = [
      R(0, 0, 60, 80, 0, '#eadfce') + C(38, 28, 10, PEACH) + P('M0 80V52c12-12 22-8 30 0s20 6 30-6v34z', SAGE),
      R(0, 0, 60, 80, 0, '#dfe5dc') + S('M30 72V24', PINE, 2) + P('M30 20c-15 9-15 28 0 36c15-8 15-27 0-36z', SAGE),
      R(0, 0, 60, 80, 0, '#f0e3d3') + P('M8 80V50a22 22 0 0 1 44 0v30z', CLAY) + P('M18 80V52a12 12 0 0 1 24 0v28z', '#f0e3d3') + C(30, 20, 8, HONEY)
    ][v % 3];
    return R(x + 3, y + 4, w, h, 2, DARK, O('.1')) + R(x, y, w, h, 2, INK) + R(x + 5, y + 5, w - 10, h - 10, 0, PAPER) +
      G(`translate(${x + 10} ${y + 10}) scale(${Math.round(k * 1000) / 1000})`, art);
  }

  function windowArt(x, y, w, h) {
    const pw = n((w - 30) / 2), ph = n((h - 30) / 2), sky = '#d9e7e6';
    return R(x, y, w, h, 4, PAPER) + R(x + 10, y + 10, pw, ph, 2, sky) + R(x + 20 + pw, y + 10, pw, ph, 2, sky) +
      R(x + 10, y + 20 + ph, pw, ph, 2, sky) + R(x + 20 + pw, y + 20 + ph, pw, ph, 2, sky) + R(x - 8, y + h, w + 16, 10, 3, PAPER);
  }

  const floorLamp = (x, y) => E(x, y + 2, 46, 8, DARK, O('.13')) + R(x - 30, y - 8, 60, 8, 4, INK) + S(`M${x} ${y - 8}V${y - 296}`, INK, 6) +
    P(`M${x - 44} ${y - 292}l-36 150h160l-36-150z`, GLOW, O('.35')) + P(`M${x - 58} ${y - 292}l20-84h76l20 84z`, '#f0deb4');

  /* ---- the four product views ------------------------------------------- */
  function backdrop(main) {
    const L = lum(main);
    return L > 0.8 ? mix('#e2d8c8', main, 0.2) : mix('#f4efe7', main, L < 0.2 ? 0.1 : 0.16);
  }

  // little round sample of the material, bottom corner of the detail view
  function chip(mat, c) {
    const x = 338, y = 338, r = 40;
    let s = C(x, y, r + 6, WHITE) + C(x, y, r, c.m), a = '', b = '';
    [-24, -12, 0, 12, 24].forEach((o, i) => {
      const hw = n(Math.sqrt(r * r - o * o)) - 4;
      if (mat === 'wood') a += `M${x - hw} ${y + o}q${n(hw / 2)}-7 ${hw} 0t${hw} 0`;
      else if (mat === 'weave' && i % 2) b += `M${x - hw} ${y + o}h${2 * hw}`;
      else if (mat === 'weave') a += `M${x - hw} ${y + o}h${2 * hw}`;
      else if (mat === 'fabric') { a += `M${x - hw} ${y + o}h${2 * hw}`; b += `M${x + o} ${y - hw}v${2 * hw}`; }
    });
    if (mat === 'wood') s += S(a, c.d, 3, O('.7'));
    else if (mat === 'weave') s += D(a, c.d, 7, '12 8') + D(b, c.d, 7, '12 8', ` stroke-dashoffset='10'`);
    else if (mat === 'fabric') s += S(a, c.d, 3, O('.55')) + S(b, c.l, 3, O('.55'));
    else if (mat === 'metal') s += S(`M${x - 24} ${y + 12}l34-34M${x - 6} ${y + 22}l28-28`, WHITE, 7, O('.4'));
    else s += C(x - 14, y + 12, 3, c.d) + C(x + 10, y - 6, 2, c.d) + C(x + 18, y + 16, 3, c.d) + C(x - 4, y - 20, 2, c.d) +
      C(x + 2, y + 24, 2, c.d) + C(x - 24, y - 6, 2, c.d) + S(`M${x - 24} ${y - 12}a28 28 0 0 1 18-16`, WHITE, 6, O('.5'));
    return s;
  }

  function room(name, sh, c, seed, wallColor) {
    const W = wallColor || (lum(c.m) > 0.78 ? mix('#d3c7b6', c.m, 0.1) : mix('#ebe4d8', c.m, 0.1));
    const mode = sh.r || { floor: 'floor', top: 'console', wall: 'wall', hang: 'hang', flat: 'flat' }[sh.t];
    const greenery = name === 'plant' ? put('basket', '#c4a37a', 338, 340, 0.42) : put('plant', [POT, '#8f9a8c', '#5a534b'][seed % 3], 338, 340, 0.52);
    const print = pic(296, 66, 72, seed >>> 2);
    const cab = near(c.m, WOOD_L) || near(c.m, WOOD) ? ['#6b635a', '#57504a', '#463f3a'] : [WOOD_L, WOOD, WOOD_D];
    const sideboard = E(154, 342, 128, 7, DARK, O('.13')) + R(56, 300, 8, 40, 0, cab[2]) + R(244, 300, 8, 40, 0, cab[2]) +
      R(44, 246, 220, 58, 3, cab[0]) + S('M154 252v46', cab[1], 2) + C(144, 275, 3, cab[2]) + C(164, 275, 3, cab[2]) +
      R(36, 236, 236, 11, 3, cab[1]);
    const books = R(198, 228, 56, 8, 2, CLAY) + R(204, 220, 46, 8, 2, SAND);
    const obj = sh.d(c);
    let s;
    if (mode === 'console') {
      s = print + greenery + sideboard + books + G('translate(16 71) scale(.5)', shadow(sh.x || 200, sh.w) + obj);
    } else if (mode === 'seat') {
      s = E(160, 346, 150, 18, RUG) + print + greenery + put('chair', near(c.m, '#b3a696') ? '#7d8a80' : '#b3a696', 160, 340, 0.74) +
        G('translate(76 124) scale(.42)', obj);
    } else if (mode === 'wall') {
      s = greenery + G('translate(42 13) scale(.56)', obj) + sideboard + books + put('vase', '#8f9a8c', 76, 236, 0.26, true);
    } else if (mode === 'hang') {
      s = print + greenery + G('translate(36 0) scale(.62)', obj) + put('table', WOOD, 160, 340, 0.74);
    } else if (mode === 'flat') {
      s = print + greenery + P('M70 310h200l58 80H12z', c.m) + S('M86 320h168l42 60H44z', c.l, 3) +
        P('M170 330l52 20-52 20-52-20z', c.l) + P('M170 339l28 11-28 11-28-11z', c.d) + put('chair', '#b3a696', 170, 336, 0.6);
    } else {
      s = E(160, 346, 150, 18, RUG) + print + greenery + G('translate(12 96) scale(.74)', shadow(sh.x || 200, sh.w) + obj);
    }
    return R(0, 0, 400, 400, 0, W) + R(0, 290, 400, 110, 0, FLOOR) + R(0, 284, 400, 8, 0, tint(W, 0.5)) +
      S('M0 326h400M0 364h400M96 292v34M262 292v34M176 326v38M338 326v38M70 364v36M236 364v36', FLOOR_D, 2) +
      (seed & 1 ? G('matrix(-1 0 0 1 400 0)', s) : s);
  }

  function draw(name, main, view, seed, bg) {
    const sh = shapeOf(name), on = grounded(sh);
    if (sh === BOX) main = WOOD_L;                       // the plain parcel is always cardboard coloured
    const c = pal(main);
    if (view === 3) return room(name, sh, c, seed, bg && bg !== 'none' ? bg : '');
    const clear = bg === 'none';
    const B = bg && !clear ? bg : backdrop(main);
    const F = shade(B, 0.07);
    const fill = (col) => (clear ? '' : R(0, 0, 400, 400, 0, col));
    const obj = (on ? shadow(sh.x || 200, sh.w) : '') + sh.d(c);
    if (view === 1) {
      const B1 = clear ? B : mix(B, main, 0.14), A = lum(main) > 0.8 ? shade(B1, 0.1) : tint(B1, 0.5);
      const back = seed & 2 ? C(200, 198, 162, A) : P('M50 400V208a150 150 0 0 1 300 0v192z', A);
      const big = on ? zoom(1.16, 200, 350, obj) : sh.t === 'hang' ? zoom(1.18, 200, 0, obj)
        : sh.t === 'flat' ? G('rotate(-8 200 200)', zoom(1.1, 200, 200, obj)) : zoom(1.12, 200, 205, obj);
      return fill(B1) + back + big;
    }
    if (view === 2) {
      const k = 1.8, fx = sh.f[0], fy = sh.f[1], line = n(200 + (300 - fy) * k);
      return fill(B) + (on && !clear && line < 400 ? R(0, line, 400, 400 - line, 0, F) : '') +
        G(`translate(${n(200 - fx * k)} ${n(200 - fy * k)}) scale(${k})`, obj) + chip(sh.mat, c);
    }
    return fill(sh.t === 'flat' ? F : B) + (on && !clear ? R(0, 300, 400, 100, 0, F) : '') + obj;
  }

  /* ---- which colour to draw a product in -------------------------------- */
  function colorOf(product, color) {
    const list = (product && Array.isArray(product.colors) ? product.colors : []).filter((x) => x && isHex(x.hex));
    if (isHex(color)) return norm(color);
    if (color) {
      const want = String(color).toLowerCase();
      const hit = list.find((x) => String(x.name || '').toLowerCase() === want);
      if (hit) return norm(hit.hex);
    }
    if (list.length) return norm(list[0].hex);
    const sh = shapeOf(product && product.shape), set = sh.nat ? WOODS : ANY;
    return set[hash((product && (product.id || product.slug || product.name)) || 'x') % set.length];
  }
  const seedOf = (product) => hash((product && (product.id || product.slug || product.name)) || 'x');
  const viewOf = (opts) => { const v = parseInt(opts && opts.view, 10); return v >= 0 && v <= 3 ? v : 0; };

  /* ---- public functions -------------------------------------------------- */
  const cache = new Map();
  const toUri = (markup) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(markup);
  function cached(key, make) {
    if (!cache.has(key)) cache.set(key, toUri(make()));
    return cache.get(key);
  }

  function product(p, opts) {
    opts = opts || {};
    const bg = opts.bg === 'none' || opts.bg === 'transparent' || opts.bg === false ? 'none' : isHex(opts.bg) ? norm(opts.bg) : '';
    return svg(400, 400, draw(p && p.shape, colorOf(p, opts.color), viewOf(opts), seedOf(p), bg));
  }

  function uri(p, opts) {
    opts = opts || {};
    const key = ['p', p && p.id, p && p.shape, viewOf(opts), colorOf(p, opts.color), opts.bg].join('|');
    return cached(key, () => product(p, opts));
  }

  function images(p, color) {
    const real = (p && Array.isArray(p.images) ? p.images : []).filter((x) => typeof x === 'string' && x);
    if (real.length) return real.map((src) => (/^(data:|blob:|https?:|\/)/i.test(src) ? src : (Shop.root || '') + src));
    return [0, 1, 2, 3].map((view) => uri(p, { view: view, color: color }));
  }

  // object colour that stands out on a coloured card
  const onCard = (col) => (lum(col) > 0.6 ? shade(col, 0.42) : tint(col, 0.72));

  function category(cat) {
    cat = cat || {};
    const col = isHex(cat.color) ? norm(cat.color) : ANY[hash(cat.slug || cat.name || 'x') % ANY.length];
    return cached(['c', cat.slug, cat.shape, col].join('|'), () => {
      const sh = shapeOf(cat.shape), bg = tint(col, 0.18), A = tint(col, 0.5), seed = hash(cat.slug || cat.name || 'x');
      const back = seed & 1 ? C(200, 196, 150, A) : P('M64 400V200a136 136 0 0 1 272 0v200z', A);
      const y = grounded(sh) ? 318 : 200, k = sh.t === 'hang' ? 0.95 : 0.84;
      return svg(400, 400, R(0, 0, 400, 400, 0, bg) + back + (grounded(sh) ? R(0, 300, 400, 100, 0, shade(bg, 0.08)) : '') +
        put(cat.shape, onCard(col), 200, y, k), true);
    });
  }

  function post(po) {
    po = po || {};
    const col = isHex(po.color) ? norm(po.color) : ANY[hash(po.slug || po.title || 'x') % ANY.length];
    return cached(['o', po.slug, po.shape, col].join('|'), () => {
      const sh = shapeOf(po.shape), bg = tint(col, 0.18), seed = hash(po.slug || po.title || 'x');
      const main = onCard(col);
      let mid;
      if (sh.t === 'hang') mid = put(po.shape, main, 400, 0, 0.9) + put('table', WOOD, 400, 426, 0.62);
      else if (sh.t === 'wall') mid = put(po.shape, main, 400, 196, 0.72) + put('bench', WOOD, 400, 426, 0.6);
      else if (sh.t === 'flat') mid = put(po.shape, main, 400, 250, 1.05);
      else mid = put(po.shape, main, 400, 426, 1.04);
      return svg(800, 500, R(0, 0, 800, 500, 0, bg) + C(400, 236, 196, tint(col, 0.5)) + R(0, 400, 800, 100, 0, shade(bg, 0.08)) +
        pic(96, 96, 92, seed) + (po.shape === 'plant' ? put('stool', WOOD, 668, 426, 0.6) : put('plant', POT, 668, 426, 0.72)) + mid, true);
    });
  }

  function wallAndFloor(wall, floor, line, lineCol) {
    return R(0, 0, 1200, 600, 0, wall) + R(0, line, 1200, 600 - line, 0, floor) + R(0, line - 8, 1200, 10, 0, tint(wall, 0.5)) +
      S(`M0 ${line + 46}h1200M0 ${line + 98}h1200M180 ${line + 2}v44M520 ${line + 2}v44M860 ${line + 2}v44M340 ${line + 46}v52` +
        `M700 ${line + 46}v52M1040 ${line + 46}v52M120 ${line + 98}v50M480 ${line + 98}v50M900 ${line + 98}v50`, lineCol, 3);
  }

  const BANNERS = {
    // living-room corner: sofa, lamp, plant, prints, rug
    hero: (col) => wallAndFloor('#e7ded1', '#d3b792', 454, '#c7a981') + windowArt(70, 80, 200, 270) +
      E(640, 524, 410, 36, RUG) + pic(516, 56, 104, 0) + pic(646, 84, 84, 2) + put('mirror', WOOD, 800, 132, 0.36) +
      put('plant', POT, 214, 516, 1.2) + put('sofa', col || '#6f7d5c', 640, 512, 1.45) + put('cushion', HONEY, 536, 364, 0.34, true) +
      floorLamp(972, 512) + put('stool', WOOD, 1112, 512, 0.62) + put('vase', CLAY, 1112, 398, 0.34, true),

    // big percent sign and an armchair on a warm colour
    sale: (col) => {
      const base = col || '#c2603c', hi = tint(base, 0.2), lo = shade(base, 0.16), pale = tint(base, 0.62);
      const ring = (x, y) => `<circle cx='${x}' cy='${y}' r='78' fill='none' stroke='${hi}' stroke-width='44'/>`;
      const tag = (x, y, a) => G(`translate(${x} ${y}) rotate(${a})`, P('M0 0h72l28 32-28 32H0z', pale) + C(74, 32, 8, base) + S('M14 22h34M14 40h24', base, 5, O('.5')));
      const star = (x, y, k) => G(`translate(${x} ${y}) scale(${k})`, P('M0-22Q3-3 22 0Q3 3 0 22Q-3 3-22 0Q-3-3 0-22z', '#f6d9a8'));
      return R(0, 0, 1200, 600, 0, base) + C(1120, 40, 230, hi, O('.45')) + C(60, 560, 180, lo, O('.5')) +
        ring(300, 206) + ring(520, 404) + S('M548 126L272 484', hi, 44) + R(0, 528, 1200, 72, 0, lo) +
        P('M716 528V306a184 184 0 0 1 368 0v222z', hi) + put('chair', '#f3e9da', 900, 544, 1.35) +
        tag(1040, 92, 16) + tag(596, 96, -14) + star(690, 250, 1.3) + star(1130, 300, 1) + star(150, 110, 1.6) + star(450, 80, 0.8);
    },

    // writing desk with a mood board
    journal: (col) => wallAndFloor('#e6ddd0', '#cfb48f', 470, '#c2a57f') + E(600, 532, 330, 28, RUG) +
      R(476, 74, 250, 150, 4, DARK, O('.08')) + R(470, 68, 250, 150, 4, PAPER) + R(486, 84, 64, 82, 2, SAGE) + R(560, 84, 64, 50, 2, HONEY) +
      R(560, 144, 64, 58, 2, '#d8a7a0') + R(634, 84, 70, 118, 2, SAND) + S('M669 186v-70M669 150c-16-6-20-20-16-30M669 136c14-4 18-16 16-26', PINE, 3) +
      R(486, 176, 64, 26, 2, CLAY) + C(518, 84, 4, INK) + C(592, 84, 4, INK) + C(669, 84, 4, INK) +
      pic(262, 92, 96, 1) + put('clock', INK, 936, 150, 0.42) + put('shelf', '#d9c8ae', 130, 520, 1.25) +
      put('desk', col || WOOD, 600, 520, 1.5) + put('mug', CLAY, 606, 291, 0.26, true) + put('plant', POT, 1046, 520, 1.25),

    // maker's bench with tools on the wall
    about: (col) => {
      let dots = '';
      for (let y = 96; y <= 276; y += 30) dots += `M364 ${y}h480`;
      let chisels = '';
      [802, 822, 842].forEach((x, i) => { chisels += R(x, 110, 12, 44, 5, [CLAY, HONEY, SAGE][i]) + R(x + 3, 154, 6, 50, 1, STEEL); });
      return wallAndFloor('#ddd3c4', '#c2a47f', 500, '#b3956f') + windowArt(64, 96, 190, 240) +
        R(340, 70, 520, 220, 6, '#cdbb9f') + `<path d='${dots}' fill='none' stroke='#b7a487' stroke-width='5' stroke-linecap='round' stroke-dasharray='0 30'/>` +
        S('M420 124v116', WOOD, 10) + R(396, 104, 60, 24, 6, INK) + P('M520 122h170l-170 52z', STEEL) + R(486, 112, 40, 56, 12, WOOD) +
        P('M700 110h18v92h66v18h-84z', HONEY) + chisels +
        E(600, 542, 380, 10, DARK, O('.13')) + R(290, 410, 36, 130, 2, WOOD_D) + R(874, 410, 36, 130, 2, WOOD_D) + R(300, 470, 600, 14, 2, WOOD_D) +
        R(360, 430, 96, 40, 4, SAND) + R(470, 442, 70, 28, 3, WOOD_L) + R(700, 426, 120, 44, 4, '#8f9a8c') +
        R(250, 384, 700, 28, 4, col || OAK) + put('stool', WOOD_L, 600, 384, 0.6, true) + R(730, 356, 110, 28, 8, SAGE) + R(748, 338, 22, 20, 6, WOOD) +
        P('M800 356c0-22 20-26 30-10v10z', WOOD) + S('M690 380c-8-10 6-16 8-6M866 380c8-12 18-2 8 4M470 380c-6-10 8-14 8-4', WOOD_L, 4) +
        P('M1010 540l44-420h30l-44 420z', WOOD_L) + P('M1064 540l30-380h28l-30 380z', WOOD) + P('M1120 540l14-300h26l-14 300z', OAK) +
        put('stool', INK, 150, 540, 0.85);
    },

    // bedroom
    room: (col) => wallAndFloor('#e4dbcd', '#d3b792', 454, '#c7a981') + windowArt(60, 84, 190, 250) + E(650, 524, 430, 36, RUG) +
      pic(566, 48, 104, 1) + pic(696, 74, 84, 0) + put('mirror', WOOD, 1010, 150, 0.5) +
      put('stool', WOOD, 330, 512, 0.62) + put('lamp', HONEY, 330, 398, 0.46, true) + put('bed', col || '#8a9aa5', 644, 512, 1.45) +
      put('basket', '#c4a37a', 962, 512, 0.5) + put('plant', POT, 1090, 512, 1.1)
  };

  function banner(kind, opts) {
    const make = Object.prototype.hasOwnProperty.call(BANNERS, kind) ? BANNERS[kind] : BANNERS.hero;
    const col = opts && isHex(opts.color) ? norm(opts.color) : '';
    return cached(['b', kind, col].join('|'), () => svg(1200, 600, make(col), true));
  }

  function avatar(name) {
    const text = String(name == null ? '' : name).trim();
    return cached('a|' + text, () => {
      const words = text.split(/\s+/).filter(Boolean);
      const first = (w) => Array.from(w)[0] || '';
      const raw = (words.length ? first(words[0]) + (words.length > 1 ? first(words[words.length - 1]) : '') : '?').toUpperCase();
      const safe = raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      return svg(96, 96, C(48, 48, 48, FACES[hash(text) % FACES.length]) +
        `<text x='48' y='49' text-anchor='middle' dominant-baseline='central' font-family='system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif' ` +
        `font-size='${raw.length > 1 ? 36 : 42}' font-weight='600' fill='#ffffff'>${safe}</text>`);
    });
  }

  Shop.art = {
    product: product,
    uri: uri,
    images: images,
    category: category,
    banner: banner,
    avatar: avatar,
    post: post,
    shapes: () => Object.keys(SHAPES)
  };
})();

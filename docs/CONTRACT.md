# Build contract (for everyone writing code in this shop)

This is a **reusable e-commerce starter**, not a throwaway demo. The owner will later put in a real
shop name, real products and real payments. So: everything shop-specific lives in `config/` and `data/`,
never hard-coded in pages or libraries. Sample content must be easy to replace.

Root folder: `E:\Sample Shop\`

## 1. Hard rules

- **No build step, no dependencies, no CDN, no web fonts, no external requests.** Plain HTML + CSS + JS.
- **Must work when opened by double-click (`file://`) and from a simple web server.** So: classic
  scripts only (no `type="module"`, no `import`), no `fetch()` of local files, data lives in `.js` files.
- Every JS file is an IIFE with `'use strict'`, attaches to the global `Shop`, and starts with a short
  header comment listing its public API. Modern JS is fine (ES2019: const/let, arrow, template strings,
  spread, async/await, optional chaining).
- **Never** hard-code the store name, currency symbol, prices, colours, phone, email. Read `Shop.config`.
- **Escape all dynamic text** put into HTML with `Shop.util.esc()` (product names, user input, URL params).
- Money: always `Shop.money.format(amountInBaseCurrency)` (amounts of a saved order:
  `Shop.money.format(x, {code: order.currency, rate: order.currencyRate})`). Links: always `Shop.util.url('page.html', {id})`
  from JS (pages can be in sub-folders). In static root-level HTML plain relative hrefs are fine.
- UI text produced by JS: `Shop.i18n.t('English text')` (the English text is the key; `{name}` placeholders
  via second argument). Static page body text stays plain English.
- CSS: only design tokens from `css/tokens.css` (`var(--c-primary)` etc.), never raw hex colours
  (exception: product swatch colours from data). Use **logical properties** (`margin-inline-start`,
  `padding-inline`, `inset-inline-end`, `text-align: start`) so right-to-left languages work.
  Mobile-first; breakpoints `640px`, `900px`, `1200px`. Must look right in light and dark mode.
- Accessibility: real `<button>`/`<a>`, labels on inputs, `aria-*` on toggles/dialogs, visible focus,
  keyboard works (Esc closes overlays, focus is trapped in modals/drawers), alt text, `aria-live` for toasts.
- No card number, CVC or password is ever stored in plain text. Card: keep only last 4 digits.
- Stay in your own files (listed in your task). If you need something from another file, use the API
  below exactly as written. Do not edit `config/store.config.js`, `config/themes.js`, `css/tokens.css`,
  `css/shop.css`, `js/boot.js` or this file; report what you would change instead.
- Keep comments short and plain. The owner is not a programmer: file header comments should say in
  simple words what the file is for and what is safe to change.

## 2. Folder layout

```
index.html, shop.html, product.html, ...      storefront pages (root)
admin/*.html                                  admin panel
emails/*.html                                 email templates
config/store.config.js                        ALL shop settings (window.SHOP_CONFIG)
config/themes.js                              colour presets (window.SHOP_THEMES)
data/categories.js  products.js  content.js  i18n.js     sample data (window.SHOP_DATA / SHOP_I18N)
css/tokens.css base.css components.css ui.css layout.css commerce.css utilities.css   (all via css/shop.css)
css/pages/<page>.css                          page-only styles
js/boot.js                                    loader (one script tag per page)
js/lib/*.js                                   libraries (the reusable part)
js/pages/<page>.js                            page scripts
assets/                                       logo, favicon, real product photos (optional)
docs/  tools/
```

## 3. Page skeleton (every storefront page)

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Page title</title>
  <meta name="description" content="...">
  <link rel="icon" href="assets/favicon.svg">
  <link rel="stylesheet" href="css/shop.css">
  <link rel="stylesheet" href="css/pages/NAME.css">      <!-- only if the page needs it -->
  <script src="js/boot.js" data-page="NAME"></script>     <!-- loads js/pages/NAME.js ; omit data-page if no script -->
</head>
<body data-page="NAME">
  <a class="skip-link" href="#main">Skip to content</a>
  <div id="site-header"></div>
  <main id="main" class="site-main">
    ... page content ...
  </main>
  <div id="site-footer"></div>
  <noscript><p class="noscript">This shop needs JavaScript to show products and the cart.</p></noscript>
</body>
</html>
```

Page script shape (`js/pages/NAME.js`):

```js
(function () {
  'use strict';
  Shop.ready(function () {
    const { esc, qs, qsa, param, url } = Shop.util;
    // build the page here
    Shop.seo.set({ title: 'Page title' });
  });
})();
```

`boot.js` loads, in order: config, themes, data, the libs
`core, storage, backend, i18n, money, icons, art, catalog, search, reviews, cart, wishlist, compare, recent,
auth, payments, orders, newsletter, analytics, seo, theme, ui, forms, components, layout`,
then any `data-extra="js/x.js,js/y.js"` files, then the page script, then calls `Shop.start()`.

`Shop.start()` (in core.js) waits for the DOM, then runs, each in its own try/catch:
`Shop.theme.init()` → `Shop.layout.render()` → `Shop.i18n.apply(document)` → `Shop.ui.init(document)` →
all `Shop.ready()` callbacks → `Shop.emit('ready')`.
`Shop.layout.render()` does nothing when `<body data-layout="none">` or `data-layout="admin"`.

## 4. Data shapes

`window.SHOP_DATA = { categories: [...], products: [...], reviews: [...], posts: [...], faqs: [...], stores: [...], testimonials: [...], team: [...], jobs: [...] }`
(each data file does `window.SHOP_DATA = window.SHOP_DATA || {}; SHOP_DATA.products = [...]`).

```js
// category
{ slug: 'living-room', name: 'Living room', description: 'Sofas, chairs ...', shape: 'sofa', color: '#c9b79c', featured: true }

// product   (prices are numbers in the base currency)
{
  id: 'p001', slug: 'oslo-lounge-chair', sku: 'NK-0001',
  name: 'Oslo lounge chair', brand: 'Fjord Studio', category: 'living-room',
  price: 249, compareAt: 329,            // compareAt = old price, or null when not on sale
  stock: 14,                             // 0 = sold out
  rating: 4.6, reviewCount: 128, sold: 320,
  createdAt: '2026-11-20', featured: true,
  tags: ['bestseller', 'eco'],           // free tags; 'bestseller' and 'eco' get badges
  colors: [{ name: 'Oat', hex: '#d9c9b0' }, { name: 'Moss', hex: '#6f7d5c' }],     // [] if none
  options: [{ name: 'Size', values: ['Standard', 'Large'] }],                         // [] if none
  optionPrices: { 'Size:Large': 40 },    // extra cost for an option value (optional)
  shape: 'chair',                        // which drawing js/lib/art.js uses
  images: [],                            // real photos, e.g. ['assets/products/oslo-1.jpg']; empty = use drawings
  short: 'One-line summary.',
  description: 'Two or three plain-text paragraphs separated by \n\n.',
  features: ['Solid oak frame', '...'],
  specs: { Material: 'Oak, wool blend', Dimensions: '72 x 80 x 76 cm', Weight: '11 kg', Care: 'Wipe clean' }
}

// review (seed)      { id:'r001', productId:'p001', name:'Sam T.', rating:5, title:'..', body:'..', date:'2026-10-02', verified:true }
// post               { slug, title, excerpt, date, author, tags:[], readMinutes, shape, color, body:[ 'paragraph', {h:'Heading'}, {quote:'..'}, {list:['..']} ] }
// faq                { group:'Delivery', q:'..', a:'..' }
// store              { name, address, city, country, phone, hours, mapX: 0-100, mapY: 0-100 }
// testimonial        { name, role, quote, rating }
// team               { name, role, bio }
// job                { title, team, location, type, summary }
```

`window.SHOP_I18N = { es: { 'Add to cart': 'Añadir al carrito', ... }, fr: {...}, ur: {...} }`

## 5. Library API (exact names; do not invent others for the same job)

### core.js → `Shop`
- `Shop.config` (SHOP_CONFIG deep-merged with saved admin overrides from `localStorage[prefix+'config-overrides']`),
  `Shop.data` (= SHOP_DATA), `Shop.root` ('' or '../'), `Shop.page` (name), `Shop.version`
- `Shop.ready(fn)`, `Shop.start()`, `Shop.on(evt, fn)` → returns unsubscribe fn, `Shop.off(evt, fn)`, `Shop.emit(evt, detail)`
- `Shop.util`: `esc(s)`, `qs(sel, root?)`, `qsa(sel, root?)` (array), `el(htmlString)` → first Element,
  `debounce(fn, ms)`, `throttle(fn, ms)`, `uid(prefix?)`, `clamp(n, min, max)`, `slugify(s)`,
  `param(name)` (URL query value or null), `params()` (object), `url(path, paramsObj?)` (adds `Shop.root`, encodes params,
  skips null/''), `setParams(obj, {replace})` (updates the address bar without reload), `formatDate(isoOrDate)`,
  `deepMerge(a, b)`, `get(obj, 'a.b.c', fallback)`, `clone(o)`, `sum(arr, fn)`, `fill(str, vars)` (replaces `{name}`),
  `download(filename, text, mime?)`, `hash(str)` (short non-secure string hash)

Events used across the shop: `ready`, `cart:change`, `wishlist:change`, `compare:change`, `auth:change`,
`currency:change`, `lang:change`, `theme:change`, `catalog:change`, `orders:change`, `reviews:change`,
`cookie:consent` (`{choice: 'accepted' | 'declined'}`, sent by layout.js when the cookie notice is answered).

### storage.js → `Shop.store`
`get(key, fallback)`, `set(key, value)`, `remove(key)`, `update(key, fn, fallback)` → new value, `keys()`, `clearAll()`,
`exportAll()` → object, `importAll(obj)` → number of keys saved. JSON in `localStorage` under `Shop.config.storagePrefix`;
falls back to memory when storage is blocked. Emits `storage:<key>` on change, also for changes from other tabs.
- `clearAll()` removes this shop's keys **and** the un-prefixed `shop-theme-mode` (read by `js/boot.js`); other apps' keys stay.
- `importAll(obj)` never imports `session` (a backup file must not log anybody in) and skips values that are not plain
  data (functions, dates, `NaN`, `undefined` ...).

### backend.js → `Shop.backend`
- `call(action, payload, localFn)` → **Promise**. If a custom handler was registered with `on()`, use it. Else if
  `config.backend.mode === 'rest'` and `config.backend.endpoints[action]` exists: `POST baseUrl+endpoint` with JSON,
  resolve with parsed JSON, reject with `Error(message)`. Else resolve with `localFn(payload)` (errors thrown by
  `localFn` become rejections).
- `on(action, handler)` (handler `(payload, localFn) => value|Promise`), `off(action)`, `mode()`, `isLocal()`
- Actions: `order.place`, `order.cancel`, `auth.register`, `auth.login`, `auth.logout`, `auth.reset`, `auth.update`,
  `auth.password`, `auth.addresses`, `auth.delete`, `review.add`, `newsletter.subscribe`, `contact.send`
  (all have a path in `config.backend.endpoints`).

### i18n.js → `Shop.i18n`
`t(text, vars?)`, `lang()`, `setLang(code)` (saves, sets `<html lang dir>`, emits `lang:change`), `isRtl()`, `list()`,
`apply(root)` (translates elements with `data-i18n` — text content is the key — and `data-i18n-attr="placeholder,aria-label"`).
`features.multiLanguage: false` → `lang()` is always `languages.default`; a language saved earlier is ignored.
Short texts from the config and data (category names, `store.tagline`, coupon `description`, `returns.text`, nav and footer
labels, announcements) are printed through `t()`: translated when `data/i18n.js` has the exact English text, else shown as written.

### money.js → `Shop.money`
`format(amount, {code?, rate?, plain?, trim?})` (amount in base currency → converted and formatted in the active currency;
`rate` = use this exchange rate, for old orders; `trim: true` drops all-zero decimals: `$150`, but `$149.50`),
`formatParts(amounts, total?, {code?, rate?, plain?, trim?})` → `{rows: [text], total: text, values: [number], totalValue, exact}`
(rows of a sum, rounded so that they add up to the shown total in currencies without decimals; `exact: false` = the rows
do not add up to `total` at all), `convert(amount)`, `current()` → `{code, symbol, rate, decimals, position}`, `set(code)` (emits `currency:change`), `list()`.
`features.multiCurrency: false` → `current()` is always `currency.default`; a currency saved earlier is ignored.
Coupon descriptions and announcement lines are plain text: an amount typed into them is not converted.

### icons.js → `Shop.icon(name, size = 20)` → inline `<svg class="icon" aria-hidden="true">` string
Names (at least): cart, bag, heart, heart-filled, user, search, menu, close, chevron-left, chevron-right, chevron-down,
chevron-up, arrow-left, arrow-right, star, star-half, star-empty, check, check-circle, plus, minus, trash, edit, eye,
filter, sort, grid, list, truck, shield, refresh, gift, tag, mail, phone, map-pin, clock, lock, credit-card, sun, moon,
globe, compare, share, copy, download, upload, info, alert, settings, home, box, logout, external, whatsapp, instagram,
facebook, pinterest, youtube, x-twitter, leaf, sparkle, percent, package, chart, users, image. Unknown name → a neutral dot.
`Shop.icons.names()` → list.

### art.js → `Shop.art`   (drawn product pictures so the starter needs no photo files)
- `product(product, {view = 0, color?, bg?})` → SVG markup string, viewBox `0 0 400 400`, 4 views (0 front on soft backdrop,
  1 closer crop / different backdrop, 2 detail, 3 in-room scene)
- `uri(product, opts)` → `data:image/svg+xml,...` for `<img src>`
- `images(product, color?)` → array of image URLs: the product's real `images` if it has any (prefixed with `Shop.root`),
  otherwise 4 generated URIs
- `category(category)` → URI, `banner(kind, opts)` → URI (kinds: 'hero', 'sale', 'journal', 'about', 'room'),
  `avatar(name)` → URI (initials), `shapes()` → list of shape names, `post(post)` → URI
- Shapes: chair, sofa, table, desk, bed, shelf, lamp, pendant, vase, plant, rug, cushion, candle, mirror, clock, basket,
  mug, bowl, pan, board, stool, bench, frame, throw. Unknown shape → a neutral box.

### catalog.js → `Shop.catalog`
- `all()`, `get(idOrSlug)`, `categories()`, `category(slug)`, `brands()` → `[{name, count}]`, `colors()` → `[{name, hex, count}]`,
  `priceRange()` → `{min, max}`
- `query({q, category, brand, color, minPrice, maxPrice, minRating, inStock, onSale, tag, filter, sort, page, perPage})`
  → `{items, total, page, pages, perPage}`. `brand`/`color` accept a string or array. `filter`: 'new' | 'sale' |
  'bestsellers' | 'featured'. `sort`: featured | newest | price-asc | price-desc | rating | bestselling | name.
- `related(id, n = 4)`, `featured(n)`, `bestsellers(n)`, `newArrivals(n)`, `onSale(n)`
- `price(product, options?)` → `{price, compareAt, onSale, percentOff}` (adds `optionPrices`; `options` like `{Size:'Large', Color:'Oat'}`)
- `isNew(p)`, `inStock(p)`, `isLowStock(p)`, `badges(p)` → `[{type:'sale'|'new'|'bestseller'|'eco'|'low'|'out', label}]`
- Admin: `upsert(product)`, `remove(id)`, `reset()`, `isCustom()`, `exportJS()` → text of a new `data/products.js`,
  `importCSV(text)` → `{added, updated, errors[]}`, `exportCSV()` → text, `adjustStock(id, delta)`. Saved in `Shop.store` key `catalog`
  (`{upserts: {id: product}, removed: [ids]}`), merged over `Shop.data.products`. Emits `catalog:change`.
- CSV safety: `exportCSV()` writes a `'` in front of a text cell that starts with `=`, `+`, `-` or `@` (not in front of a
  plain number), so a spreadsheet does not run it as a formula; `importCSV()` drops that mark again.

### search.js → `Shop.search`
`suggest(q, n = 6)` → `{products: [...], categories: [...], terms: [...]}`, `recent()`, `addRecent(q)`, `clearRecent()`,
`popular()` → terms.

### reviews.js → `Shop.reviews`
`list(productId, {sort})` (seed + visitor reviews; the visitor's own have `mine: true`), `summary(productId)` →
`{avg, count, dist: {5:n,...,1:n}, estimated, shown}` (uses the product's `rating`/`reviewCount`, with `estimated: true`, when
the review rows are only a sample of `reviewCount`), `add(productId, {rating, title, body, name})`
→ Promise<{ok, message, review?}> (`review.add`), `canReview(productId)`, `remove(reviewId)` → boolean (only a review written
in this browser; the product can then be reviewed again). Emits `reviews:change` `{action: 'add' | 'remove', productId, review}`.

### cart.js → `Shop.cart`
- `items()` → `[{key, id, options, qty, product, unitPrice, compareAt, lineTotal, maxQty, available}]` (lines whose product no
  longer exists are dropped; `available: false` = sold out since it was added), `count()` (sum of qty), `isEmpty()`
- `add(id, qty = 1, options = {})` → `{ok, message, line}` (respects stock; same id + same options merges). When ok also
  `added` (pieces that went in) and `limited` (fewer than asked); when not ok also `reason`: `'gone'` | `'soldout'` | `'limit'`
  (the cart already holds all the stock). `setQty(key, qty)` → same shape, `remove(key)`, `clear()`
- `saveForLater(key)`, `saved()`, `moveToCart(key)`, `removeSaved(key)`
- `couponUsable(couponRow)` → boolean: a row of `config.coupons` that is switched on (`active !== false`) and not expired
  (valid through the end of its `expires` day, local time). Pages that advertise a code must ask this first.
- `applyCoupon(code)` → `{ok, message}`, `removeCoupon()`, `coupon()`; `applyGiftCard(code)` → `{ok, message}`,
  `removeGiftCard()`, `giftCard()` → `{code, balance, applied}` or null,
  `giftCardBalance(code)` → `{valid, balance, total, code}` (any card, without applying it; unknown code → `valid: false`)
- `shippingMethods()` → `[{id, name, eta, price, free}]` (price already computed for this cart), `setShipping(id)`, `shipping()`
- `setPaymentFee(amount)` (e.g. cash-on-delivery fee)
- `totals()` → `{subtotal, discount, shipping, tax, fee, giftCard, total, itemCount, freeShippingRemaining, couponCode, taxIncluded,
  couponNote, giftCardCode}`
- Emits `cart:change` on every change. Store keys: `cart`, `cart-saved`, `cart-meta`.

### wishlist.js → `Shop.wishlist`;  compare.js → `Shop.compare`;  recent.js → `Shop.recent`
`ids()`, `items()` (products), `has(id)`, `add(id)`, `remove(id)`, `toggle(id)` → boolean now-in-list, `count()`, `clear()`.
Compare is limited to `config.catalog.maxCompare` (`add` returns `{ok, message}`). Recent: `push(id)`, `items(n = 8, excludeId?)`, `clear()`.

### auth.js → `Shop.auth`   (local accounts by default; real server through `Shop.backend`)
- `user()` → `{id, name, email, phone, createdAt}` or null, `isLoggedIn()`
- Promises resolving `{ok, error?, code?, user?}` (never rejecting): `register({name, email, password})`, `login(email, password)`,
  `logout()`, `requestReset(email)`, `updateProfile({name, phone, email})`, `changePassword(current, next)`,
  `deleteAccount(password?)` (removes the logged-in account and its addresses, logs out; a given password is checked first;
  placed orders stay). `error` = sentence to show, `code` = fixed word: `name_required`, `invalid_email`, `weak_password`,
  `password_required`, `email_taken`, `invalid_credentials` (login), `wrong_password` (current password), `same_password`,
  `not_logged_in`, `not_found`, `not_available`, `network`, `failed` (or the server's own code).
- `addresses()`, `saveAddress(addr)` (adds or updates by `id`; shape `{id, label, name, line1, line2, city, region, postal,
  country, phone, isDefault}`), `removeAddress(id)`, `setDefaultAddress(id)`, `defaultAddress()`
- `requireLogin()` → true, or redirects to `login.html?next=<current page>` and returns false; `nextUrl(fallback)` → where to go
  after login (only pages of this shop: `page.html`, `page.html?query`, `page.html#part` with letters, digits, `_`, `-`)
- `isAdmin()` (local: the user's email equals `config.store.adminEmail`, default `admin@example.com`; server accounts:
  `user.role === 'admin'`). Read only: `minPassword` (8), `adminEmail`, `sampleAccounts` → `[{name, email, password, role}]` or `[]`.
- Sample accounts `demo@example.com` / `demo1234` and `<adminEmail>` / `admin1234` are made on the first visit only: not when
  `store.demoNotice` is `false`, not when a server handles logins, not when the `users` key already exists.
  Passwords are stored only as a salted hash.
- Emits `auth:change` `{action, user}`; actions: `register`, `login`, `logout`, `update`, `password`, `delete`, `addresses`, `sync`.

### payments.js → `Shop.payments`
- `methods()` → config.payments with any registered provider attached, `get(id)`
- `register(id, {label?, mount?(containerEl), validate?() → {ok, message}, pay(order) → Promise<{ok, reference, last4?, message?}>})`
- `mount(id, containerEl)` renders that method's extra fields (card form for `card`, a note for others),
  `validate(id)`, `pay(id, orderDraft)` → Promise. Built-in sample providers for card, paypal, cod, bank simulate success
  after a short delay; card validates number (Luhn), expiry, CVC, name. Test card `4242 4242 4242 4242`;
  `4000 0000 0000 0002` is declined (to show the error state).

### orders.js → `Shop.orders`
- `place({contact: {email, phone, name}, shippingAddress, billingAddress, shippingMethod, paymentMethod, notes})` → Promise<order>.
  Takes the lines and totals from `Shop.cart`, calls `Shop.payments.pay`, saves the order, lowers stock, clears the cart.
  Order: `{id: 'NK-10432', number, createdAt, status, items: [{id, name, options, qty, unitPrice, lineTotal, shape, color}],
  totals, contact, shippingAddress, billingAddress, shippingMethod: {id, name, eta}, payment: {method, label, last4, reference},
  notes, userId, history: [{status, at, note}], currency, currencyRate, baseCurrency, syncError?}`.
  Rejects with an Error (`err.code`: `empty` | `login` | `invalid` (+ `err.field`) | `payment` | `busy`); the cart is then untouched.
  A gift card that pays for everything: no `paymentMethod` needed, no payment fee, `payment.method` is `'giftcard'` (not in
  `config.payments`: show `order.payment.label`), reference `GIFT-<number>`. A free order (nothing left to pay without a gift
  card, e.g. a 100% code with pickup or free delivery): no `paymentMethod` needed, no fee, `payment` is `{method: 'none',
  label: 'No payment needed', last4: null, reference: 'FREE-<number>'}`, status `paid`. Checkout then shows "This order is
  free." and no payment fields. Store pickup: `shippingAddress` is `null`. After the payment is taken the
  order is never lost: if it cannot be sent on, it is saved anyway with `order.syncError` and `place` resolves.
- `list()` (current user's orders, or this browser's guest orders), `get(id)`, `all()` (admin), `find(id, email)` (track order)
- `setStatus(id, status, note?)`, `cancel(id)` → Promise, `canCancel(orderOrId)` → boolean (pending, paid or processing),
  `reorder(id)` (adds items back to the cart) → `{added, missing, addedItems, missingItems, lines: [{id, name, requested, added,
  reason?}], reduced}`; `reason`: `stock` (fewer than asked) | `limit` (cart already holds all the stock, not counted as missing) |
  `soldout` | `gone`
- `statuses()` → `[{id:'pending'|'paid'|'processing'|'shipped'|'delivered'|'cancelled'|'refunded', label, tone}]`
- `notifyLinks(order)` → `{whatsapp, email}` URLs (or null each) built from `config.orderNotify`, `summaryText(order)`
- `stats(days = 30)` → `{revenue, count, countAll, average, byStatus, byDay: [{date, total, count}], topProducts: [{id, name, qty,
  revenue}], period: {days, from, to, all}}`. `stats(0)` / `stats('all')` = all time. `revenue`, `count`, `average`, `topProducts`
  leave out cancelled and refunded orders; `countAll` and `byStatus` count every order of the period.
- `seedSample()` (creates a few sample orders for the admin panel, only when asked), `clearSample()`. Emits `orders:change`
  `{action: 'place' | 'status' | 'cancel' | 'seed' | 'clear-sample', order}`.

### newsletter.js → `Shop.newsletter`:  `subscribe(email)` → Promise<{ok, message}>, `list()`, `isSubscribed(email)`
### analytics.js → `Shop.analytics`:  `track(name, props)` → event or null, `events()` (last 200), `on(fn)`, `clear()`,
  `enabled()` → false when the visitor declined cookies, `consent()` → `'accepted'` | `'declined'` | `'unanswered'` | `'off'`.
  Auto-tracks page view, add to cart, purchase, search. Pushes to `window.dataLayer` if it exists. Declined: nothing is kept,
  pushed or passed to listeners. Unanswered: kept in memory only, saved once the visitor accepts.
  `page_view` props: `{page, path, title, referrer}`; in `path` the values of the query keys `email`, `token`, `next` and
  `password` are replaced by `...`. Never put an email or a token into a page address under another name.
### seo.js → `Shop.seo`:  `set({title, description, image, canonical, jsonLd})` (applies `config.seo.titleTemplate`:
  `%s` = the page title, `{store}` = `config.store.name`; the config ships `'%s | {store}'`),
  `productJsonLd(product)`, `breadcrumbJsonLd(items)`
### theme.js → `Shop.theme`
`init()`, `mode()` ('light'|'dark'|'auto'), `setMode(mode)`, `toggle()`, `isDark()`, `presets()` → `[{id, label, colors}]`,
`preset()`, `setPreset(id)` (saved as a config override), `apply()` (writes a `<style id="shop-theme">` with `:root{}` and
`[data-theme="dark"]{}` blocks from preset + `config.theme.overrides`; sets `--radius`, `--font-display`, `--font-body`).
Mirrors the mode to the raw key `localStorage['shop-theme-mode']` (boot.js reads it before paint; the key has no prefix, so
two shops on one origin share light/dark). Emits `theme:change`.
`features.darkMode: false` → no toggle, the saved choice is ignored, `mode()` is `'light'` — unless `theme.mode` is `'dark'`,
which gives an always-dark shop.
Colours: text tokens keep a contrast of at least 4.5:1 against their background (WCAG AA) in every preset, light and dark.

### ui.js → `Shop.ui`   (owns `css/ui.css`)
- `toast(message, {type: 'info'|'success'|'error'|'warning', duration, actionLabel, onAction})`
- `modal({title, content (html string or Element), size: 'sm'|'md'|'lg', className, onClose})` → `{el, body, close()}`
- `confirm(message, {title, confirmLabel, cancelLabel, danger})` → Promise<boolean>
- `drawer(name)` → `{open(), close(), toggle(), el}` for an element `<aside class="drawer" data-drawer="name">`;
  `createDrawer({name, title, side: 'end'|'start', content})` builds one
- `tabs(root)`, `accordion(root)`, `carousel(root, {autoplay, interval, perView})`, `qty(root)`, `countdown(el)`,
  `dropdown(root)`, `reveal(root)` (fade-in on scroll), `stars(rating)` → html, `spinner()` → html,
  `loading(buttonEl, isLoading)`, `copy(text)` → Promise
- `init(root)` wires everything inside `root` marked with: `[data-tabs]`, `[data-accordion]`, `[data-carousel]`, `[data-qty]`,
  `[data-countdown="ISO date"]`, `[data-dropdown]`, `[data-reveal]`, `[data-modal-open="#id"]`, `[data-drawer-open="name"]`,
  `[data-drawer-close]`, `[data-copy="text"]`. Safe to call again on new content.

Markup the page authors write (ui.css styles it, ui.js runs it):
```html
<div class="tabs" data-tabs>
  <div class="tabs__list" role="tablist"><button class="tabs__tab" role="tab">One</button><button class="tabs__tab" role="tab">Two</button></div>
  <div class="tabs__panel" role="tabpanel">...</div><div class="tabs__panel" role="tabpanel">...</div>
</div>
<div class="accordion" data-accordion>
  <div class="accordion__item"><button class="accordion__trigger">Question</button><div class="accordion__panel">Answer</div></div>
</div>
<div class="carousel" data-carousel data-per-view="4"><div class="carousel__track"><div class="carousel__slide">...</div></div></div>
<div class="qty" data-qty><button type="button" class="qty__btn" data-qty-minus aria-label="Less">−</button>
  <input class="qty__input" type="number" value="1" min="1" max="10" aria-label="Quantity">
  <button type="button" class="qty__btn" data-qty-plus aria-label="More">+</button></div>
```
(ui.js adds ids/aria, prev/next buttons and dots itself; `qty` fires a normal `change` event on the input.)

### forms.js → `Shop.forms`
- `validate(form)` → boolean (shows messages), `validateField(input)`, `serialize(form)` → object, `fill(form, obj)`,
  `bind(form, onValid(data, form))` (prevents submit, validates, calls back), `setError(input, message)`, `clearErrors(form)`
- Rules via `data-rules="required|email|min:8|max:50|match:#password|phone|postal|card|expiry|cvc|number"`, custom message via
  `data-msg="..."`. Field markup:
```html
<div class="form-field"><label for="email">Email</label>
  <input class="input" id="email" name="email" type="email" data-rules="required|email" autocomplete="email">
  <p class="form-hint">Optional hint</p></div>
```
  The error is shown in a `<p class="form-error">` that forms.js adds; the field gets `.is-invalid`.
- `Shop.forms.luhn(number)`, `Shop.forms.cardBrand(number)`

### components.js → `Shop.components`   (owns `css/commerce.css`)
- `productCard(product, {compact?, showActions = true})` → html, `productGrid(products, {columns = 4, empty?})` → html
  (wrapper `.product-grid.product-grid--4`), `productImage(product, {view = 0, color?, size?, lazy = true, className?})` → `<img>` html
- `price(product, options?, {inline}?)` → html (`.price`; `inline: true` → `<span>` tags only, class `.price--inline`, safe inside
  a link or a line of text), `badges(product)` → html, `rating(avg, count?)` → html (`.rating`), `swatches(product, selectedName?)`
- `breadcrumbs([{label, href?}])`, `pagination({page, pages, hrefFor(page)})` (links; add `data-page-link="n"`),
  `emptyState({icon, title, text, ctaLabel, ctaHref})`, `skeletonGrid(n)`, `categoryCard(category)`, `postCard(post)`,
  `orderStatus(status)` → badge html,
  `sectionHead({title, text, linkLabel, linkHref})`, `quickView(idOrSlug)` (opens a modal), `stockNote(product)`
- `cartLine(line, {editable = true, compact, saveForLater, saved, money})` → html. Works for a cart line and for a line of a
  placed order. `money`: `(amount) => string`, used in place of `Shop.money.format` (show a placed order in its own currency;
  the result is escaped). `saved: true` for a "saved for later" line. A sold-out line says "Sold out - remove it to continue"
  only when it is editable and not saved; otherwise only "Sold out".
- `summary(totals, {showCoupon, title, ctaLabel, ctaHref, freeShipping = true, giftCardRemove = false})` → order summary box
  html. `freeShipping: false` hides the free-delivery bar. `giftCardRemove: true` adds a remove control with
  `data-giftcard-remove` to the gift card row (handled document-wide → `Shop.cart.removeGiftCard()`).
- `optionsText(options, separator = ' · ')` → plain text `'Colour: Oat · Size: Large'` (escape it yourself), `optionLabel(name)`
- Right-to-left helpers: `ltr(html)` / `bdi(html)` wrap escaped text in `<bdi dir="ltr">` / `<bdi>`; `ltrText(text)` for plain text escaped later. Page rule: user or product text blocks get `dir="auto"`; names, addresses and option values get `bdi()`; signed numbers, prices inside sentences and phone numbers get `ltr()`.
  → one option name as shown. The colour option is stored under the key `Color` (`Shop.cart.COLOR`) and shown as `t('Colour')`;
  other option names go through `t()`. Cart, order, confirmation, tracking and invoice pages all use it: do not build the text by hand.
- Global click actions wired once (work on any page, any dynamic content):
  `[data-add-to-cart="ID"]` (optional `data-qty`, `data-options='{"Size":"Large"}'`; shows a toast and opens the mini-cart),
  `[data-wishlist-toggle="ID"]`, `[data-compare-toggle="ID"]`, `[data-quick-view="ID"]`, `[data-cart-qty="KEY"]`,
  `[data-cart-remove="KEY"]`, `[data-cart-save="KEY"]`, `<form data-coupon-form>`, `[data-coupon-remove]`,
  `[data-giftcard-remove]`. Toggle buttons get `aria-pressed` and class `.is-active`, kept in sync with
  `wishlist:change` / `compare:change`.

### layout.js → `Shop.layout`   (owns `css/layout.css`)
`render()` fills `#site-header` and `#site-footer` and adds: announcement bar, sticky header (logo, nav with mega menu
of categories, search box with live suggestions, currency / language / dark-mode switchers, account, wishlist and cart
with live counts), mobile menu drawer, mini-cart drawer (`data-drawer="cart"`), search overlay, footer (config columns,
newsletter form, social links, payment labels, copyright), cookie banner, back-to-top button, compare bar (when items are
being compared). Honour `config.features.*`. `openCart()`, `closeCart()`, `refresh()`. Changing currency or language saves
and reloads the page.
- `<body data-layout="none">` / `data-layout="admin"`: only the header, footer, drawers, cookie banner and bars are skipped.
  These still work there: `[data-newsletter-form]`, `[data-theme-toggle]`, `[data-logout]`, `[data-set-currency]`,
  `[data-set-lang]`, `[data-currency-select]`, `[data-lang-select]`, `[data-search-open]` and the counters
  `[data-cart-count]`, `[data-wishlist-count]`, `[data-compare-count]`.
- Footer: a payment method with `enabled: false` is left out of the "We accept" list (as at checkout). The "Admin" link is
  shown unless `config.footer.showAdminLink === false`; a signed-in admin always sees it.
  `config.footer.credit {name, email}` prints "Created by NAME · EMAIL" (a mailto link) under the copyright line; no setting, no line.
- A link from the config that starts with `javascript:`, `data:` or `vbscript:` is printed as `#`.
- `#anchor` links: `render()` scrolls to the anchor once more after the header is built. `html { scroll-padding-block-start }`
  (base.css) covers the sticky header, so pages need no `scroll-margin` of their own.
- The shop name is direction-isolated (`dir="auto"` on the logo text, `<bdi>` elsewhere) in the logo, the footer and the
  menu drawer.
- While a drawer is open, toasts move to the top below 900px and to the start corner from 900px (ui.css).

### Reserved names (data attributes)

The three libraries below listen on the whole document. Do not use these attribute names for anything else in a page,
or one click does two things. (The lists are copied from the top of `components.js`, `layout.js` and `ui.js`; when you
add a document-wide listener, add its name there and here.)

**components.js** — listens for:
`data-add-to-cart` (with `data-qty`, `data-options`), `data-wishlist-toggle`, `data-compare-toggle`, `data-quick-view`,
`data-cart-qty`, `data-cart-remove`, `data-cart-save`, `data-coupon-form`, `data-coupon-remove`, `data-giftcard-remove`,
`data-swatches` (with `data-color`, `data-hex` on each button), `data-toggle-label`, `data-label-on`, `data-label-off`
(the words of a heart / compare button).
Written into its own HTML (fine to read, do not reuse): `data-product-id`, `data-cart-line`, `data-summary`,
`data-page-link`, `data-quick-view-root` and everything starting with `data-qv-`.

**layout.js** — useful on any page, kept up to date by the library:
`data-cart-count`, `data-wishlist-count`, `data-compare-count`, `data-newsletter-form`, `data-search-open`,
`data-theme-toggle`, `data-logout`, `data-set-currency`, `data-set-lang`, `data-currency-select`, `data-lang-select`.
Its own, do not reuse: `data-search-form`, `data-search-input`, `data-search-panel`, `data-search-term`,
`data-search-clear`, `data-cookie`, `data-cookie-banner`, `data-back-to-top`, `data-announce`, `data-announce-close`,
`data-compare-bar`, `data-compare-slot`, `data-compare-clear`, `data-compare-remove`, `data-cart-label`,
`data-wishlist-label`, `data-account-slot`, `data-menu-account`, `data-mini-cart`, `data-mini-cart-foot`, `data-mega`,
`data-layout-top`, `data-layout-extras`, and the drawer names `cart` and `menu` (`data-drawer="cart"`,
`data-drawer-open="menu"`).

**ui.js** — listens for:
`data-tabs` (with `data-tabs-hash`, `data-tab`, `data-tab-key`), `data-accordion`,
`data-carousel` (with `data-per-view`, `data-per-view-md`, `data-per-view-sm`, `data-autoplay`, `data-loop`, `data-label`),
`data-qty`, `data-qty-minus`, `data-qty-plus`,
`data-countdown` (with `data-countdown-done`, `data-countdown-hide`, `data-countdown-wrap`),
`data-dropdown`, `data-dropdown-keep`, `data-reveal`, `data-reveal-delay`,
`data-drawer`, `data-drawer-open`, `data-drawer-close`,
`data-modal-open` (with `data-modal-title`, `data-modal-size`, `data-modal-class`), `data-modal-close`,
`data-copy`, `data-copy-target`, `data-copy-msg`, `data-autofocus`, `data-loading-text`.
Written by the library for its own use (do not set them yourself): `data-idle-html`, `data-was-disabled`,
`data-toast-key`, `data-page`, `data-unit`.

Also taken: `data-page`, `data-layout`, `data-extra` on `<body>` (boot.js), `data-i18n`, `data-i18n-attr` (i18n.js),
`data-rules`, `data-msg`, `data-msg-<rule>` (forms.js), `data-pay`, `data-pay-card` (payments.js), `data-home` (home page).

## 6. CSS class names (static components — `css/base.css`, `css/components.css`, `css/utilities.css`)

Layout: `.container` `.container--narrow` `.site-main` `.section` `.section--tint` `.section__head` `.section__title`
`.grid` `.grid--2` `.grid--3` `.grid--4` `.stack` (vertical gap) `.cluster` (wrapping row) `.split` (two columns)
`.sidebar-layout` (`.sidebar-layout__aside` + `.sidebar-layout__main`) `.page-head` (`.page-head__title`, `.page-head__text`)
`.skip-link` `.noscript` `.divider`

Type: `h1–h4` styled by default, `.eyebrow` `.lead` `.prose` (long text) `.text-muted` `.text-sm` `.text-lg` `.link`

Buttons: `.btn` + `.btn--primary` `.btn--secondary` (accent) `.btn--outline` `.btn--ghost` `.btn--danger` `.btn--sm`
`.btn--lg` `.btn--block` `.btn--icon` (square icon button) `.is-loading`; `.btn-group`

Forms: `.form` `.form-row` (side-by-side fields) `.form-field` `.input` `.select` `.textarea` `.form-hint` `.form-error`
`.is-invalid` `.checkbox` `.radio` (label wrapping input) `.radio-card` (selectable box: `label.radio-card > input + .radio-card__body`)
`.switch` `.input-group` (input + button) `.fieldset` `.form-actions` `.range`

Content: `.card` (`.card__body`, `.card__title`, `.card--flat`, `.card--hover`) `.badge` + `.badge--sale` `--new` `--hot`
`--eco` `--out` `--low` `--success` `--warning` `--danger` `--info` `--neutral`  `.chip` (`.chip--active`, removable)
`.tag` `.alert` + `.alert--info` `--success` `--warning` `--error`  `.table` (`.table-wrap`) `.avatar` `.stat`
(`.stat__value`, `.stat__label`) `.empty-state` `.skeleton` `.steps` (`.steps__item`, `.is-active`, `.is-done`)
`.summary` (`.summary__row`, `.summary__total`) `.timeline` (`.timeline__item`, `.is-done`, `.is-current`)
`.hero` (`.hero__content`, `.hero__media`) `.banner` `.feature` (icon + title + text) `.swatch` (`.swatch--selected`)
`.media` (image box with fixed ratio: `.media--square` `--4x3` `--16x9` `--3x4`) `.list-plain` `.kv` (key/value list)
`.progress` `.tooltip` `.demo-note`

Utilities (`u-` prefix): `u-mt-0…7` `u-mb-0…7` `u-gap-1…6` `u-flex` `u-between` `u-center` `u-wrap` `u-grow`
`u-text-center` `u-text-end` `u-muted` `u-hidden` `u-sr-only` `u-hide-mobile` `u-hide-desktop` `u-full` `u-nowrap` `u-bold`

Shared behaviour worth knowing:
- `iframe` gets `max-inline-size: 100%`; `class="no-fluid"` on the iframe opts out.
- A plain `<a>` inside `.checkbox` / `.radio` is styled as a link.
- Inside `.sidebar-layout--end`, at 900–1199px, a full (non-compact) cart line is three columns.
- `.badge--hot` text uses `--c-primary-hover`. Light-mode `muted`, `success`, `warning`, the input border and the ocean and
  forest light `accent` meet WCAG AA (4.5:1 for text).
- `html { scroll-padding-block-start }` allows for the sticky header: no `scroll-margin` needed on anchors.

## 7. Storage keys (under the prefix)
`cart`, `cart-saved`, `cart-meta`, `wishlist`, `compare`, `recent`, `users`, `session`, `addresses`, `orders`, `reviews`,
`newsletter`, `search-recent`, `lang`, `currency`, `theme-mode`, `config-overrides`, `catalog`, `cookie-consent`,
`newsletter-popup-seen`, `analytics`, `giftcards-used`, `messages`.

## 8. When you finish
Run `node --check` on every JS file you wrote. Reply with: files written, anything in this contract you could not
follow or had to guess, and anything you think another file must know. Keep the reply short.

# The libraries

A "library" here is one file in `js/lib/` that does one job (the cart, prices, the search, pop-up
messages ...). There are 25 of them. They have no outside dependencies and need no build step.

Every library adds its functions to one shared object called `Shop`. So the cart is `Shop.cart`,
prices are `Shop.money`, and so on. You can try any line from this page in the browser console
(press F12, click "Console", type the line, press Enter).

This page is for the day you (or a developer you hire) want to change how something works, or use
a library in another project. You do not need it to run the shop.

- [Overview table](#overview)
- [Using a library in another project](#using-a-library-in-another-project)
- [Events](#events) and [browser storage](#browser-storage)
- One section per library: [core](#core) · [storage](#storage) · [backend](#backend) · [i18n](#i18n) ·
  [money](#money) · [icons](#icons) · [art](#art) · [catalog](#catalog) · [search](#search) ·
  [reviews](#reviews) · [cart](#cart) · [wishlist](#wishlist) · [compare](#compare) · [recent](#recent) ·
  [auth](#auth) · [payments](#payments) · [orders](#orders) · [newsletter](#newsletter) ·
  [analytics](#analytics) · [seo](#seo) · [theme](#theme) · [ui](#ui) · [forms](#forms) ·
  [components](#components) · [layout](#layout)

---

## Overview

The files are loaded in this order by `js/boot.js`.

| File | Global | What it does | Uses |
|---|---|---|---|
| `core.js` | `Shop`, `Shop.util` | Settings, events, start-up, small helpers | nothing |
| `storage.js` | `Shop.store` | Saves things in the visitor's browser | core |
| `backend.js` | `Shop.backend` | The one door to a server (or to your own code) | core |
| `i18n.js` | `Shop.i18n` | Translations and right-to-left languages | core, storage |
| `money.js` | `Shop.money` | Price text and currencies | core, storage, i18n |
| `icons.js` | `Shop.icon`, `Shop.icons` | 95 small line drawings | core |
| `art.js` | `Shop.art` | Drawn product pictures, banners, avatars | core |
| `catalog.js` | `Shop.catalog` | Products: find, filter, sort, edit, import, export | core, storage, i18n |
| `search.js` | `Shop.search` | Search suggestions and recent searches | core, storage, catalog |
| `reviews.js` | `Shop.reviews` | Product reviews and star summaries | core, storage, backend, catalog |
| `cart.js` | `Shop.cart` | The cart and all the sums | core, storage, catalog, money |
| `wishlist.js` | `Shop.wishlist` | Saved favourites | core, storage, catalog |
| `compare.js` | `Shop.compare` | Side-by-side comparison list | core, storage, catalog |
| `recent.js` | `Shop.recent` | Recently viewed products | core, storage, catalog |
| `auth.js` | `Shop.auth` | Accounts, login, address book | core, storage, backend |
| `payments.js` | `Shop.payments` | Payment methods and the card form | core, i18n, money |
| `orders.js` | `Shop.orders` | Placing and managing orders | core, storage, backend, cart, catalog, payments, auth, money |
| `newsletter.js` | `Shop.newsletter` | Newsletter sign-ups | core, storage, backend |
| `analytics.js` | `Shop.analytics` | A log of what visitors do | core, storage |
| `seo.js` | `Shop.seo` | Page title and search-engine tags | core |
| `theme.js` | `Shop.theme` | Colours, fonts, light and dark | core, storage, `config/themes.js` |
| `ui.js` | `Shop.ui` | Pop-ups, dialogs, tabs, carousels ... | core, i18n, icons |
| `forms.js` | `Shop.forms` | Checks what people type | core, i18n |
| `components.js` | `Shop.components` | Ready-made HTML: product cards, cart lines ... | most of the above |
| `layout.js` | `Shop.layout` | Header, footer, slide-in cart, cookie notice | most of the above |

"Uses" means "calls while it works". Every file can be *loaded* with only `core.js` before it, so
the order in `js/boot.js` is forgiving.

Each file starts with a comment that lists its functions and says what is safe to change. When
this page and a file disagree, the file is right.

---

## Using a library in another project

1. Copy `js/lib/core.js` and the files you want (plus the ones in their "Uses" column).
2. Add them to your page with plain `<script>` tags, `core.js` first.
3. Optional: set `window.SHOP_CONFIG` before them. Without it, sensible defaults are used
   (US dollars, English, storage keys that start with `shop:`).

A complete page that uses the storage, the money text and the pop-up messages:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>My page</title>
  <link rel="stylesheet" href="css/shop.css">   <!-- only needed for the visible parts (ui, components, layout) -->
  <script>
    window.SHOP_CONFIG = {
      storagePrefix: 'myapp:',
      currency: { base: 'EUR', default: 'EUR', list: [{ code: 'EUR', symbol: '€', rate: 1, decimals: 2, position: 'after' }] }
    };
  </script>
  <script src="js/lib/core.js"></script>
  <script src="js/lib/storage.js"></script>
  <script src="js/lib/i18n.js"></script>
  <script src="js/lib/money.js"></script>
  <script src="js/lib/icons.js"></script>
  <script src="js/lib/ui.js"></script>
</head>
<body>
  <button id="go">Count</button>
  <script>
    document.getElementById('go').addEventListener('click', function () {
      var n = Shop.store.update('clicks', function (x) { return x + 1; }, 0);
      Shop.ui.toast('Clicked ' + n + ' times. That is ' + Shop.money.format(n * 1.5));
    });
  </script>
</body>
</html>
```

Good small sets to copy:

| You want | Copy |
|---|---|
| Save things in the browser | `core.js`, `storage.js` |
| Price text in several currencies | `core.js`, `storage.js`, `i18n.js`, `money.js` |
| Form checking | `core.js`, `i18n.js`, `forms.js`, and `css/components.css` for the error look |
| Pop-up messages, dialogs, tabs | `core.js`, `i18n.js`, `icons.js`, `ui.js`, and `css/tokens.css` + `css/ui.css` |
| A cart | `core.js`, `storage.js`, `i18n.js`, `money.js`, `catalog.js`, `cart.js` and a product list in `window.SHOP_DATA.products` |
| Light and dark colours | `core.js`, `storage.js`, `theme.js`, `config/themes.js`, `css/tokens.css` |

If you do not use `js/boot.js`, call `Shop.start()` yourself at the end of the page when you use
`theme`, `layout`, `ui` or `Shop.ready(...)`.

---

## Events

Libraries tell each other (and your code) that something changed by sending an event.

```js
var stop = Shop.on('cart:change', function (detail) {
  console.log('The cart now holds', detail.count, 'items');
});
stop();   // call the returned function to stop listening
```

| Event | Sent when | `detail` |
|---|---|---|
| `ready` | The page is built and every `Shop.ready` function has run | none |
| `config:change` | `Shop.reloadConfig()` re-read the saved settings | none |
| `storage:<key>` | A saved value changed, e.g. `storage:cart` | `{key, value, source}` - `source` is `'local'` or `'remote'` (another tab) |
| `lang:change` | The language changed | `{lang, rtl}` |
| `currency:change` | The currency changed | `{code, ...}` |
| `theme:change` | Light/dark or the colour theme changed | `{mode, dark, preset}` |
| `catalog:change` | A product was added, changed, removed, imported; stock moved | `{type, id?}` - type: `add`, `update`, `remove`, `reset`, `stock`, `import`, `sync` |
| `cart:change` | Anything about the cart changed | `{action, count, id?, key?, qty?}` - action: `add`, `qty`, `remove`, `clear`, `save`, `restore`, `coupon`, `giftcard`, `shipping`, `fee`, `sync` |
| `wishlist:change` | The wishlist changed | `{action, id, count}` |
| `compare:change` | The compare list changed | `{action, id, count}` - action `full` when the list is full |
| `recent:change` | A product was viewed | `{action, id}` |
| `auth:change` | Login, logout, profile or address change, account deleted | `{action, user}` - action: `register`, `login`, `logout`, `update`, `password`, `delete`, `addresses`, `sync` (logged in or out in another tab). After `delete` and `logout`, `user` is `null` |
| `orders:change` | An order was placed, cancelled or its status changed | `{action, order}` - action: `place`, `status`, `cancel`, `seed`, `clear-sample` |
| `reviews:change` | A review was added or removed | `{action, productId, review}` - action: `add`, `remove` |
| `cookie:consent` | The visitor pressed a button of the cookie notice | `{choice}` - `'accepted'` or `'declined'` |
| `newsletter:change` | Someone subscribed or unsubscribed | `{action, email}` |
| `search` | A search was made | `{q}` |
| `drawer:open`, `drawer:close` | A slide-in panel opened or closed | `{name, el}` |

---

## Browser storage

Everything is saved in the visitor's own browser ("localStorage"), as text, under keys that start
with `config.storagePrefix` (`shop:`). So the cart is stored under `shop:cart`.

| Key | What is in it | Written by |
|---|---|---|
| `cart` | Cart lines `[{key, id, options, qty}]` | cart |
| `cart-saved` | "Saved for later" lines | cart |
| `cart-meta` | `{coupon, giftCard, shipping, fee}` | cart |
| `giftcards-used` | How much of each gift card was spent `{code: amount}` | orders |
| `wishlist`, `compare`, `recent` | Lists of product ids | wishlist, compare, recent |
| `users` | Local accounts (with a scrambled password, **not secure**, see Going live). The sample accounts are put here on the first visit only, while this key does not exist yet | auth |
| `session` | Who is logged in | auth |
| `addresses` | Address books `{userId or 'guest': [...]}` | auth |
| `orders` | Every order placed in this browser | orders |
| `reviews` | Reviews written in this browser | reviews |
| `newsletter` | Newsletter sign-ups `[{email, at}]` | newsletter |
| `messages` | Messages sent with the contact form | contact page |
| `search-recent` | Last 8 searches | search |
| `lang`, `currency`, `theme-mode` | The visitor's choices | i18n, money, theme |
| `config-overrides` | Settings changed in the admin panel | theme, admin |
| `catalog` | Product changes made in the admin panel `{upserts, removed, stock}` | catalog |
| `cookie-consent`, `newsletter-popup-seen` | Notices already answered | layout, home page |
| `analytics` | The last 200 visitor events. Only written after the visitor accepted the cookie notice (or when the notice is switched off) | analytics |

One more key has no prefix: `shop-theme-mode`. `js/boot.js` reads it before anything else, so a
dark page does not flash white while loading.

To wipe everything: Admin › Data & backup › Start fresh, or `Shop.store.clearAll()` in the console.
Both also remove `shop-theme-mode`.

---

## core

`js/lib/core.js` - `Shop` and `Shop.util`. Everything else builds on it.

| Call | Gives back | Notes |
|---|---|---|
| `Shop.config` | object | The settings from `config/store.config.js`, with the admin panel's saved changes laid on top |
| `Shop.configDefaults` | object | The settings exactly as written in the file |
| `Shop.reloadConfig()` | - | Re-reads the saved changes; sends `config:change` |
| `Shop.data` | object | `window.SHOP_DATA` (categories, products, reviews, posts ...) |
| `Shop.root` | `''` or `'../'` | Path from the current page to the shop folder |
| `Shop.page` | text | The page's `data-page` name |
| `Shop.version` | text | `'1.0.0'` |
| `Shop.ready(fn)` | - | Runs `fn` when the page is built (at once if it already is) |
| `Shop.start()` | - | Builds the page. `js/boot.js` calls it for you |
| `Shop.isReady` | true/false | |
| `Shop.on(name, fn)` | function | Listen to an event. The returned function stops listening |
| `Shop.off(name, fn)` | - | Stop listening |
| `Shop.emit(name, detail)` | - | Send an event. Listeners get `(detail, name)` |

`Shop.util`:

| Call | Gives back | Example |
|---|---|---|
| `esc(text)` | Text that is safe to put in HTML | `esc('<b>')` → `'&lt;b&gt;'` |
| `qs(selector, root?)` / `qsa(selector, root?)` | First element / list of elements | `qsa('.card').forEach(...)` |
| `el(html)` | A new element made from HTML text | `el('<p class="note">Hello</p>')` |
| `debounce(fn, ms = 200)` | A function that waits until calls stop (has `.cancel()`) | search-as-you-type |
| `throttle(fn, ms = 200)` | A function that runs at most once per `ms` | scroll handlers |
| `uid(prefix = 'id')` | A unique text | `'addr-k3j9...'` |
| `clamp(n, min, max)` | `n` kept between min and max | `clamp(12, 1, 10)` → `10` |
| `slugify(text)` | Web-address-friendly text | `'Café & Bar'` → `'cafe-and-bar'` |
| `param(name)` / `params()` | A value from the address bar / all of them | on `shop.html?page=2`, `param('page')` → `'2'` |
| `url(path, params?)` | A link, with `../` added on sub-folder pages | `url('product.html', { id: 'oslo-lounge-chair' })` |
| `setParams(obj, {replace}?)` | true/false | Changes the address bar without reloading; `null` removes a value |
| `formatDate(value, options?)` | Readable date | `formatDate('2026-11-20')` → `'Nov 20, 2026'` |
| `deepMerge(a, b)` | A new object, `b` laid over `a` | lists are replaced, not joined |
| `get(obj, 'a.b.c', fallback?)` | A nested value | `get(Shop.config, 'store.name')` |
| `clone(value)` | A deep copy | |
| `sum(list, fn?)` | Total | `sum(lines, function (l) { return l.qty; })` |
| `fill(text, vars)` | Text with `{names}` filled in | `fill('Only {n} left', { n: 3 })` |
| `download(filename, text, mime?)` | - | Saves a text file to the visitor's computer |
| `hash(text)` | Short fingerprint text | Not a security feature |

---

## storage

`js/lib/storage.js` - `Shop.store`. Saves JSON under `storagePrefix + key`. If the browser blocks
storage (private mode on some phones), it keeps working in memory until the page closes.

| Call | Gives back |
|---|---|
| `get(key, fallback = null)` | The saved value, or the fallback |
| `set(key, value)` | - (`undefined` removes the key) |
| `remove(key)` | - |
| `update(key, fn, fallback)` | The new value. `fn` gets the old value and returns the new one |
| `keys()` | Sorted list of this shop's keys |
| `exportAll()` | `{key: value}` of everything (a backup) |
| `importAll(obj)` | How many keys were written. Two things are always left out: the key `session` (a backup file must never log anybody in) and values that are not plain data (functions, dates, `NaN`, `undefined` ...) |
| `clearAll()` | - Removes only this shop's keys, plus the un-prefixed `shop-theme-mode` that `js/boot.js` reads. Keys of other programs on the same address stay |
| `isPersistent()` | `false` when working in memory only |

```js
Shop.store.set('notes', ['call supplier']);
Shop.store.update('visits', function (n) { return n + 1; }, 0);
Shop.on('storage:notes', function (d) { console.log(d.value, d.source); });
```

Event: `storage:<key>` with `{key, value, source}` after every change, including changes made in
another tab (`source: 'remote'`).

---

## backend

`js/lib/backend.js` - `Shop.backend`. Every action that should reach a server goes through here.
That makes it the only place you touch to connect a real server. See
[GOING-LIVE.md](GOING-LIVE.md) for full examples.

| Call | Gives back |
|---|---|
| `call(action, payload, localFn)` | A Promise. Order of answer: your handler → your server (`mode: 'rest'`) → `localFn` (the browser) |
| `on(action, handler)` | A function that removes the handler. `handler(payload, localFn)` may return a value or a Promise |
| `off(action)` | - |
| `mode()` | `'local'` or `'rest'` |
| `isLocal(action?)` | `true` when that action stays in the browser |
| `actions()` | List of actions that have a handler |

Action names used by the shop: `order.place`, `order.cancel`, `auth.register`, `auth.login`,
`auth.logout`, `auth.reset`, `auth.update`, `auth.password`, `auth.addresses`, `auth.delete`,
`review.add`, `newsletter.subscribe`, `contact.send`. All of them have a path in
`config.backend.endpoints` already; what each one sends and expects is listed in
[GOING-LIVE.md](GOING-LIVE.md#route-c-your-own-server).

```js
// Send every new order to your own code, and still keep the copy in the browser.
Shop.backend.on('order.place', function (order, saveInBrowser) {
  console.log('New order', order.id, order.totals.total);
  return saveInBrowser(order);
});
```

In `rest` mode a call is a `POST` of JSON to `baseUrl + endpoints[action]`. A failed call rejects
with an `Error` whose `message` is the server's `message` or `error` text; it also carries `.status`
and `.data`. No connection gives an `Error` with `.network === true`.

---

## i18n

`js/lib/i18n.js` - `Shop.i18n`. The English text is the key; `data/i18n.js` holds the translations.

| Call | Gives back |
|---|---|
| `t(text, vars?)` | The text in the current language (English when there is no translation) |
| `lang()` | Current language code, e.g. `'en'` |
| `setLang(code)` | `true` when the language exists. Saves the choice, sets `<html lang dir>`, sends `lang:change` |
| `isRtl()` | `true` for right-to-left languages |
| `list()` | The languages from the config |
| `apply(root)` | Translates elements marked `data-i18n` (text) and `data-i18n-attr="placeholder,title"` (attributes) |

```js
Shop.i18n.t('Only {n} left', { n: 3 });   // 'Only 3 left', or 'Solo quedan 3' in Spanish
Shop.i18n.setLang('es');
```

```html
<button data-i18n>Add to cart</button>
<input placeholder="Search" data-i18n-attr="placeholder">
```

With `features.multiLanguage: false` in the config, `lang()` is always the default language
(`languages.default`): a language the visitor saved on an earlier visit is ignored.

Short texts that come from the settings (category names, the tagline, a discount code's
`description`, `returns.text`, menu and footer labels) are passed through `t()` too. They are
translated when `data/i18n.js` has a line with exactly that English text, and shown as written
when it has not.

Storage key: `lang`.

---

## money

`js/lib/money.js` - `Shop.money`. Prices in the data are always in the base currency; this turns
them into text in the visitor's currency.

| Call | Gives back |
|---|---|
| `format(amount, {code?, rate?, plain?, trim?}?)` | Price text. `code` forces a currency. `rate` uses that exchange rate in place of today's (for old orders). `plain: true` leaves the symbol out. `trim: true` drops decimals that are all zero |
| `formatParts(amounts, total?, {code?, rate?, plain?, trim?}?)` | `{rows, total, values, totalValue, exact}` - the rows of a sum as text, rounded so that they add up to the total that is shown |
| `convert(amount)` | The number in the visitor's currency |
| `current()` | `{code, symbol, rate, decimals, position}` |
| `set(code)` | `true` when the currency exists. Saves it, sends `currency:change` |
| `list()` | The currencies from the config |

```js
Shop.money.format(1234.5);                    // '$1,234.50'
Shop.money.format(1234.5, { code: 'PKR' });   // 'Rs 343,191'  (rate 278, no decimals)
Shop.money.format(-12);                       // '-$12.00'
Shop.money.format(150, { trim: true });       // '$150'   (149.5 stays '$149.50')
```

**An old order, the way the customer saw it.** Every order keeps the currency and the rate it was
placed with. Use them, so the amounts do not change when you update your rates later:

```js
Shop.money.format(order.totals.total, { code: order.currency, rate: order.currencyRate });
```

If that currency is no longer in your list, `code` and `rate` are both ignored and the visitor's
currency is used. A `rate` that is not a number above 0 is ignored too.

**Rows that add up.** In a currency without decimals every amount is rounded by itself, so the
rows of a receipt can be 1 off from the rounded total. `formatParts` rounds the rows so that they
add up to the total on screen:

```js
var t = Shop.cart.totals();
var p = Shop.money.formatParts([t.subtotal, -t.discount, t.shipping, t.tax, t.fee, -t.giftCard], t.total);
p.rows[0];   // the subtotal as text
p.total;     // the total as text
```

Give only rows that are part of the sum: leave the tax out when it is already inside the prices.
Without `total` the rows are added up. `values` and `totalValue` are the same amounts as numbers.
`exact: false` means the rows do not add up to the total at all; each is then simply rounded by
itself.

With `features.multiCurrency: false` in the config, `current()` is always the default currency
(`currency.default`): a currency the visitor saved on an earlier visit is ignored.

Storage key: `currency`.

---

## icons

`js/lib/icons.js`

| Call | Gives back |
|---|---|
| `Shop.icon(name, size = 20)` | `<svg class="icon" ...>` text. The colour follows the text colour around it |
| `Shop.icons.names()` | Every icon name (95) |
| `Shop.icons.has(name)` | true/false |

```js
button.innerHTML = Shop.icon('cart') + ' Add to cart';
```

To see them all, open `styleguide.html`. To add one, add a line to the `ICONS` list in the file.

---

## art

`js/lib/art.js` - `Shop.art`. Drawn pictures, so the shop looks complete without a single photo.
As soon as a product has real photos in `images`, those are used instead.

| Call | Gives back |
|---|---|
| `product(product, {view, color, bg}?)` | SVG text, 400 × 400. `view`: 0 front, 1 closer, 2 detail, 3 in a room |
| `uri(product, opts?)` | The same picture, ready for `<img src="...">` |
| `images(product, color?)` | List of picture addresses: the product's photos, or 4 drawings |
| `category(category)` | `<img src>` for a category |
| `banner(kind, {color}?)` | `<img src>`, 1200 × 600. Kinds: `hero`, `sale`, `journal`, `about`, `room` |
| `post(post)` | `<img src>`, 800 × 500, for a blog article |
| `avatar(name)` | `<img src>`, a round badge with initials |
| `shapes()` | The 24 shape names (`chair`, `sofa`, `table`, `lamp` ...) |

```js
img.src = Shop.art.uri(Shop.catalog.get('oslo-lounge-chair'), { view: 3 });
```

---

## catalog

`js/lib/catalog.js` - `Shop.catalog`. The products.

**Reading**

| Call | Gives back |
|---|---|
| `all()` | Every product |
| `get(idOrSlug)` | One product, or `null` |
| `categories()` | Categories, each with a `count` |
| `category(slug)` | One category, or `null` |
| `brands()` | `[{name, count}]` |
| `colors()` | `[{name, hex, count}]` |
| `priceRange()` | `{min, max}` |
| `query(options)` | `{items, total, page, pages, perPage}` - see below |
| `related(id, n = 4)` | Similar products |
| `featured(n)`, `bestsellers(n)`, `newArrivals(n)`, `onSale(n)` | Ready-made lists |
| `price(product, options?)` | `{price, compareAt, onSale, percentOff}` including the extra cost of chosen options |
| `isNew(p)`, `inStock(p)`, `isLowStock(p)` | true/false |
| `badges(p)` | `[{type, label}]` - types: `out`, `sale`, `new`, `bestseller`, `eco`, `low` |

`query` options (all optional): `q` (search words), `category`, `brand`, `color` (one value, a list,
or `'a,b'`), `minPrice`, `maxPrice`, `minRating`, `inStock`, `onSale`, `tag`,
`filter` (`new`, `sale`, `bestsellers`, `featured`),
`sort` (`featured`, `newest`, `price-asc`, `price-desc`, `rating`, `bestselling`, `name`),
`page`, `perPage` (`'all'` for everything).

```js
var result = Shop.catalog.query({ category: 'lighting', maxPrice: 100, sort: 'price-asc', page: 1 });
result.items.forEach(function (p) { console.log(p.name, Shop.catalog.price(p).price); });
```

**Changing (used by the admin panel; saved in this browser)**

| Call | Gives back |
|---|---|
| `upsert(product)` | The saved product. With an existing `id` it changes that product; without one it adds a new one |
| `remove(id)` | true/false |
| `adjustStock(id, delta)` | The new stock number (never below 0) |
| `reset()` | - Forget every change; back to `data/products.js` |
| `isCustom()` | `true` when there are saved changes |
| `refresh()` | - Re-read the saved changes |

**Export and import**

| Call | Gives back |
|---|---|
| `exportJS()` | Text of a complete new `data/products.js` |
| `exportCSV()` | Spreadsheet text of all products |
| `importCSV(text)` | `{added, updated, errors: ['Row 4: ...']}` |

CSV columns: `id, name, brand, category, price, compareAt, stock, sku, short, description, tags,
colors, shape, images`. See [CUSTOMIZE.md](CUSTOMIZE.md#products-with-a-spreadsheet-csv) for the
rules.

**Safe for spreadsheets.** A spreadsheet program treats a cell that starts with `=`, `+`, `-` or
`@` as a formula. `exportCSV()` therefore writes a `'` in front of such text (`'=Best seller`);
numbers such as `-5` are left alone. `importCSV()` takes the mark off again, so an export followed
by an import changes nothing.

Storage key: `catalog`. Event: `catalog:change`.

---

## search

`js/lib/search.js` - `Shop.search`

| Call | Gives back |
|---|---|
| `suggest(q, n = 6)` | `{products, categories, terms}` for the drop-down under the search box |
| `recent()` | The last searches (at most 8) |
| `addRecent(q)` | - Remembers a search; sends the `search` event |
| `clearRecent()` | - |
| `popular()` | Up to 6 words that are sure to find something |

```js
Shop.search.suggest('lam').products;   // lamps
```

Storage key: `search-recent`.

---

## reviews

`js/lib/reviews.js` - `Shop.reviews`. Starter reviews come from `data/content.js`; reviews written
by the visitor are saved in the browser and added to them.

| Call | Gives back |
|---|---|
| `list(productId, {sort}?)` | The reviews. `sort`: `newest` (default), `oldest`, `highest`, `lowest`. The visitor's own carry `mine: true` |
| `summary(productId)` | `{avg, count, dist, estimated, shown}` - `dist` is the number of reviews per star `{5: n, 4: n, ...}`; `shown` is how many written reviews there are. When a product's `reviewCount` is larger than the written reviews, the product's own `rating` and `reviewCount` are used and `estimated` is `true` |
| `add(productId, {rating, title, body, name})` | Promise of `{ok, message, review?}` (never rejects) |
| `canReview(productId)` | `false` when reviews are off or the visitor already reviewed it |
| `remove(reviewId)` | `true` when the review was removed. Only a review written in this browser (`mine: true`) can be removed, never a sample review from `data/content.js`. The product can then be reviewed again. Nothing is sent to a server |

Rules for `add`: rating 1 to 5, a name (or a logged-in account), at least 10 characters of text,
one review per product per browser. A review gets `verified: true` when the visitor has an order
with that product.

Storage key: `reviews`. Event: `reviews:change` with `{action: 'add' | 'remove', productId, review}`.
Backend action: `review.add`.

---

## cart

`js/lib/cart.js` - `Shop.cart`

**Lines**

| Call | Gives back |
|---|---|
| `items()` | `[{key, id, options, qty, product, unitPrice, compareAt, lineTotal, maxQty, available}]` |
| `count()` | Number of pieces |
| `isEmpty()` | true/false |
| `add(id, qty = 1, options = {})` | `{ok, message, line}`. When `ok`: also `added` (pieces that went in) and `limited` (`true` = fewer than asked, the stock ran out). When not `ok`: also `reason` |
| `setQty(key, qty)` | `{ok, message, line}` - 0 removes the line. When the new quantity is refused: also `reason` |
| `remove(key)` | `{ok}` |
| `clear()` | - Also forgets the discount code, gift card and payment fee |
| `saveForLater(key)`, `saved()`, `moveToCart(key)`, `removeSaved(key)` | The "saved for later" list |

A line's `key` is the product id plus its options, e.g. `p001|Color=Oat|Size=Large`. The cart never
holds more of a product than there is in stock.

`reason` is a fixed word for your own code (`message` is the sentence to show): `'gone'` (no such
product), `'soldout'`, or `'limit'` (it is in stock, but the cart already holds every piece).

**Codes, delivery, totals**

| Call | Gives back |
|---|---|
| `applyCoupon(code)` | `{ok, message}` |
| `removeCoupon()`, `coupon()` | - / the active code or `null` |
| `couponUsable(couponRow)` | `true` when a row from `config.coupons` is switched on (`active` is not `false`) and not expired. A code with `expires: '2027-01-31'` still counts on that whole day, local time. Use it before you advertise a code on a page; the home page does |
| `applyGiftCard(code)` | `{ok, message}` |
| `removeGiftCard()`, `giftCard()` | - / `{code, balance, applied}` or `null` |
| `giftCardBalance(code)` | `{valid, balance, total, code}` - what is left on any gift card (`balance`) and what it started with (`total`), without applying it. Capitals do not matter. Unknown code: `{valid: false, balance: 0, total: 0, code}` |
| `shippingMethods()` | `[{id, name, eta, price, free, basePrice, selected}]` |
| `setShipping(id)`, `shipping()` | `{ok}` / the chosen method |
| `setPaymentFee(amount)` | - (e.g. the cash-on-delivery fee) |
| `totals()` | `{subtotal, discount, shipping, tax, fee, giftCard, total, itemCount, freeShippingRemaining, couponCode, taxIncluded, couponNote, giftCardCode}` |

How the total is worked out, in this order: subtotal → minus discount → plus delivery → plus tax
(unless prices already include it) → plus payment fee → minus gift card. All sums are done in whole
cents, so there are no rounding surprises.

```js
Shop.cart.add('oslo-lounge-chair', 2, { Color: 'Moss' });
Shop.cart.applyCoupon('WELCOME10');
Shop.cart.totals().total;

// The first code that may be advertised right now
var offer = Shop.config.coupons.filter(Shop.cart.couponUsable)[0];
```

The colour a customer chose is stored in `options` under the name `Color`. On screen it is shown
as "Colour"; see `optionsText` in [components](#components).

Storage keys: `cart`, `cart-saved`, `cart-meta`. Gift card spending is read from `giftcards-used`.
Event: `cart:change`.

---

## wishlist

`js/lib/wishlist.js` - `Shop.wishlist`

| Call | Gives back |
|---|---|
| `ids()`, `items()`, `count()` | Product ids / products / how many |
| `has(id)` | true/false |
| `add(id)` | `{ok, message}` |
| `remove(id)` | true/false |
| `toggle(id)` | `true` when the product is now on the list |
| `clear()` | - |

Storage key: `wishlist`. Event: `wishlist:change`.

## compare

`js/lib/compare.js` - `Shop.compare`. Same calls as the wishlist, plus `max()` (from
`config.catalog.maxCompare`) and `isFull()`. `add` answers `{ok: false, message}` when the list is
full. Storage key: `compare`. Event: `compare:change`.

## recent

`js/lib/recent.js` - `Shop.recent`

| Call | Gives back |
|---|---|
| `push(id)` | - Remember that the product was viewed (also available as `add`) |
| `items(n = 8, excludeId?)` | The last viewed products, newest first |
| `ids()`, `has(id)`, `count()`, `remove(id)`, `clear()` | As the names say |

Keeps 12. Does nothing when `features.recentlyViewed` is `false`. Storage key: `recent`.

---

## auth

`js/lib/auth.js` - `Shop.auth`. Accounts.

> In the starter, accounts live in the visitor's own browser. That is fine for trying the shop out.
> It is **not secure** and an account made on one device does not exist on another. A real shop
> needs a server for accounts: see [GOING-LIVE.md](GOING-LIVE.md#4-accounts-and-passwords).

| Call | Gives back |
|---|---|
| `user()` | `{id, name, email, phone, createdAt}` or `null` |
| `isLoggedIn()`, `isAdmin()` | true/false. The admin is the account whose email is `store.adminEmail` in the config (`admin@example.com` when that line is missing). With a server, the server decides: it answers the login with `user.role = 'admin'` |
| `token()` | The login token from your server, or `null` |
| `register({name, email, password})` | Promise of `{ok, user?, error?, code?}` |
| `login(email, password)` | Promise of `{ok, user?, error?, code?}` |
| `logout()` | Promise of `{ok}` |
| `requestReset(email)` | Promise of `{ok, message, sent}`, or `{ok: false, error, code}` |
| `updateProfile({name, phone, email})` | Promise of `{ok, user?, error?, code?}` |
| `changePassword(current, next)` | Promise of `{ok, error?, code?}` |
| `deleteAccount(password?)` | Promise of `{ok, error?, code?}`. Removes the logged-in account and its saved addresses, and logs out. Give the password to have it checked first (a wrong one stops the delete); leave it out to delete without that check. Orders that were placed stay, with the email on them |
| `addresses()` | The address book of the visitor |
| `saveAddress(address)` | The saved address (adds, or changes when it has an `id`) |
| `removeAddress(id)`, `setDefaultAddress(id)` | true/false |
| `defaultAddress()` | An address, or `null` |
| `requireLogin()` | `true` when logged in; otherwise sends the visitor to `login.html?next=<this page>` |
| `nextUrl(fallback = 'account.html')` | Where to go after login (reads `?next=`). Only accepts pages of this shop, such as `account.html?tab=orders` or `account.html#orders`. The part after `#` may hold letters, digits, `_` and `-` only. Anything else (a full web address, `//host`, `javascript:`, `..`) gives the fallback |
| `minPassword` | Read only: the shortest password allowed (8) |
| `adminEmail` | Read only: the email whose account is the admin |
| `sampleAccounts` | Read only: `[{name, email, password, role}]` - the sample logins (`role` is `'customer'` or `'admin'`), or `[]` when none are made |

The Promises never reject: check `result.ok` and show `result.error`.

```js
Shop.auth.login('demo@example.com', 'demo1234').then(function (r) {
  if (r.ok) location.href = Shop.auth.nextUrl();
  else alert(r.error);
});
```

When `ok` is `false`, `error` is a sentence to show and `code` is a fixed word for your own code:

| `code` | Meaning |
|---|---|
| `name_required`, `invalid_email`, `weak_password`, `password_required` | What was typed is not complete |
| `email_taken` | Another account uses that email |
| `invalid_credentials` | Login: wrong email **or** wrong password. On purpose the same answer for both |
| `wrong_password` | The current password is wrong (when changing it, or deleting the account) |
| `same_password` | The new password is the old one |
| `not_logged_in`, `not_found` | Nobody is logged in / the account is gone |
| `not_available` | The action is not possible here, e.g. deleting a server account when `auth.delete` is not connected |
| `network` | The server was not reached |
| `failed` | Anything else. A server may send its own `code`; it is passed on |

**Sample accounts.** `demo@example.com / demo1234` and `<the admin email> / admin1234` are made the
first time the shop is opened in a browser. They are **not** made when `store.demoNotice` is
`false`, when a server handles logins, or when the `users` key already exists (so an account
somebody deleted does not come back; it only returns after the browser data was cleared
completely). With `demoNotice: false`, register normally with your admin email to get the admin
account.

Address fields: `id, label, name, line1, line2, city, region, postal, country, phone, isDefault`.

Storage keys: `users`, `session`, `addresses`. Event: `auth:change`. Backend actions:
`auth.register`, `auth.login`, `auth.logout`, `auth.reset`, `auth.update`, `auth.password`,
`auth.addresses`, `auth.delete`.

---

## payments

`js/lib/payments.js` - `Shop.payments`. The list of payment methods comes from `config.payments`.
The built-in "providers" are samples: **they take no money**.

| Call | Gives back |
|---|---|
| `methods()` | The methods that are switched on, each with `fee`, `label`, `provider` |
| `get(id)` | One method, or `null` |
| `register(id, provider)` | `true`. Plugs in your real provider: `{label?, mount?(box), validate?(), pay(order)}` |
| `mount(id, box)` | - Puts the method's form or note into the element `box` |
| `validate(id)` | `{ok, message, field?}` |
| `pay(id, order)` | Promise of `{ok, reference, last4?, brand?, paid?, message?}` (never rejects) |
| `cardBrand(number)` | `'Visa'`, `'Mastercard'`, `'American Express'` ... or `''` |
| `luhn(number)` | `true` when a card number passes the checksum |
| `sampleDelay` | Milliseconds the sample providers pretend to work (900) |

Sample cards: `4242 4242 4242 4242` is accepted, `4000 0000 0000 0002` is declined. Any future
expiry date and any 3-digit code work.

`paid: false` in the answer means "accepted, money comes later" (cash on delivery, bank transfer):
the order is saved with the status `pending`.

How to plug in a real provider: [GOING-LIVE.md](GOING-LIVE.md#3-payments).

---

## orders

`js/lib/orders.js` - `Shop.orders`

| Call | Gives back |
|---|---|
| `place(input)` | Promise of the order. Rejects with an `Error` that has `.code` and sometimes `.field` |
| `list()` | The visitor's own orders, newest first |
| `all()` | Every order in this browser (for the admin panel) |
| `get(id)` | One order, or `null` |
| `find(id, email)` | One order when the email matches (order tracking), or `null` |
| `setStatus(id, status, note?)` | The order, or `null` |
| `cancel(id)` | Promise of the order. Only `pending`, `paid` or `processing` orders; puts stock back. Rejects with an `Error` when the order can no longer be cancelled |
| `canCancel(orderOrId)` | `true` while the order can still be cancelled. Use it to decide whether to show a Cancel button |
| `reorder(id)` | `{added, missing, addedItems, missingItems, lines, reduced}` - see below |
| `statuses()` | `[{id, label, tone}]`: pending, paid, processing, shipped, delivered, cancelled, refunded |
| `notifyLinks(order)` | `{whatsapp, email}` links with the order written out (from `config.orderNotify`) |
| `summaryText(order)` | The order as plain text |
| `stats(days = 30)` | `{revenue, count, countAll, average, byStatus, byDay, topProducts, period}` - see below |
| `seedSample()`, `clearSample()` | Add / remove 12 pretend orders for the admin panel |

`place` input:

```js
Shop.orders.place({
  contact: { email: 'ann@example.com', name: 'Ann Lee', phone: '555 0101' },
  shippingAddress: { name: 'Ann Lee', line1: '1 High Street', city: 'Town', postal: '12345', country: 'United States' },
  billingAddress: null,            // null = same as the delivery address
  shippingMethod: 'standard',      // an id from config.shipping.methods
  paymentMethod: 'cod',            // an id from config.payments
  notes: 'Ring the bell'
}).then(function (order) {
  location.href = Shop.util.url('order-confirmation.html', { id: order.id });
}).catch(function (err) {
  alert(err.message);              // err.code: 'empty', 'login', 'invalid', 'payment' or 'busy'
});
```

What `place` does: checks the input → takes the payment → sends the order through
`Shop.backend` (`order.place`) → lowers the stock → empties the cart → sends `orders:change`.
If the payment fails, nothing is saved and the cart is untouched.

Four special cases:

- **A gift card that pays for everything.** No `paymentMethod` is needed and no payment fee is
  charged. The order gets `payment.method: 'giftcard'`, `payment.label: 'Gift card'` and the
  reference `GIFT-<number>`. That id is not in `config.payments`, so always show
  `order.payment.label`, never look the method up.
- **A free order.** When nothing is left to pay without a gift card (for example a 100% code with
  store pickup or free delivery), no `paymentMethod` is needed either and no fee is charged. The
  order gets `payment: {method: 'none', label: 'No payment needed', reference: 'FREE-<number>'}`
  and the status `paid`. `'none'` is not in `config.payments` either. If delivery still costs
  something, the order is not free and needs a payment method as usual.
- **Store pickup** (a delivery method with the id `pickup`, or with `pickup: true`). The order's
  `shippingAddress` is `null`, even when an address was typed. Check for that before you print an
  address.
- **A paid order is never lost.** Once the payment is taken, the order is saved in the browser even
  if it could not be sent on (your server did not answer, or your own code failed, also after it
  had saved the order). Such an order carries `order.syncError` with the reason. `place` still
  resolves, the cart is emptied and the customer sees the confirmation page with a warning.

`reorder(id)` puts the products of an old order back into the cart:

| Field | Meaning |
|---|---|
| `added`, `missing` | How many products went into the cart / are gone |
| `addedItems`, `missingItems` | Their names |
| `lines` | One row per product: `{id, name, requested, added, reason?}`. `added` is the number of pieces put in the cart |
| `reduced` | `true` when any product got fewer pieces than asked because of stock |

`reason` on a line: `'stock'` (fewer than asked: that is all there is), `'limit'` (none: the cart
already holds all the stock; this is **not** counted as missing), `'soldout'` or `'gone'` (counted
as missing).

`stats(days)` gives the numbers for a dashboard. Every number is about the same period: the last
`days` days, today included. `stats(0)` or `stats('all')` means all time.

| Field | Meaning |
|---|---|
| `revenue`, `count`, `average`, `topProducts` | Sold orders only: cancelled and refunded orders are left out. `topProducts` is `[{id, name, qty, revenue}]` |
| `countAll`, `byStatus` | Every order of the period, also cancelled and refunded ones |
| `byDay` | `[{date, total, count}]`, one row per day of the period |
| `period` | `{days, from, to, all}` - `from` and `to` are days such as `'2026-12-25'`. For all time, the period starts on the day of the first order |

The saved order: `{id, number, createdAt, status, items, totals, contact, shippingAddress,
billingAddress, shippingMethod, payment, notes, userId, history, currency, currencyRate,
baseCurrency}`, plus `syncError` when it could not be sent on. See [DATA.md](DATA.md#order). Only
the last 4 digits of a card are ever kept. All amounts are in the base currency; `currency` and
`currencyRate` are what the customer was looking at (see [money](#money) for how to show them).

Storage key: `orders`. Event: `orders:change`. Backend actions: `order.place`, `order.cancel`.

---

## newsletter

`js/lib/newsletter.js` - `Shop.newsletter`

| Call | Gives back |
|---|---|
| `subscribe(email)` | Promise of `{ok, message, already?}` (never rejects) |
| `list()` | `[{email, at}]` (this browser only) |
| `isSubscribed(email)`, `unsubscribe(email)` | true/false |

Any `<form data-newsletter-form>` with an `<input name="email">` works by itself.
Storage key: `newsletter`. Backend action: `newsletter.subscribe`.

---

## analytics

`js/lib/analytics.js` - `Shop.analytics`. A simple log. Nothing leaves the browser unless you send it.

| Call | Gives back |
|---|---|
| `track(name, props?)` | The event `{name, props, at, page}`, or `null` when nothing was written down |
| `events()` | The last 200 events |
| `on(fn)` | A function that stops listening. `fn(event)` runs for every new event |
| `clear()` | - |
| `enabled()` | `false` when the visitor said no to cookies. Then nothing is written down |
| `consent()` | `'accepted'`, `'declined'`, `'unanswered'` or `'off'` (the cookie notice is switched off) |

The cookie notice decides what happens (`features.cookieBanner` in the config, plus the visitor's
answer):

| Situation | What the library does |
|---|---|
| The visitor declined | Nothing at all. No event is kept, nothing goes to `dataLayer`, no `on()` listener runs, and what was kept before is thrown away |
| The visitor accepted, or the notice is switched off | Everything works. Events are saved in the browser |
| The notice is on and not answered yet | Events are kept only until the page is closed; nothing is saved. They are saved once the visitor accepts, and dropped if they decline. `dataLayer` and `on()` listeners still get them |

If your law wants a clear yes before any tool hears about a visitor, start your listener with
`if (Shop.analytics.consent() !== 'accepted') return;`.

Tracked by itself: `page_view`, `search`, `add_to_cart`, `remove_from_cart`, `cart_change`,
`purchase`. If the page has a `window.dataLayer` list (Google Tag Manager), every event is also
pushed there.

`page_view` carries `{page, path, title, referrer}`. `path` is the file name plus what follows the
`?`. Private values are masked first: the values of `email`, `token`, `next` and `password` become
`...` (`track-order.html?id=NK-10001&email=...`). So an email address never reaches the log or a
tool you connect. When you add a page that puts something private in its address, use one of
these four names, or keep it out of the address.

```js
// Forward everything to your own statistics tool
Shop.analytics.on(function (event) { myTool.send(event.name, event.props); });
```

Set `debug: true` in the config to see the events in the browser console. Storage key: `analytics`
(reads `cookie-consent`). Listens to the event `cookie:consent`.

---

## seo

`js/lib/seo.js` - `Shop.seo`. Page titles and the tags search engines and social networks read.

| Call | Gives back |
|---|---|
| `set({title, description, image, canonical, jsonLd})` | - Give only what you want to change |
| `productJsonLd(product)` | Product details in the format search engines understand |
| `breadcrumbJsonLd([{label, href}])` | The same for a breadcrumb trail |
| `absolute(href)` | A full address built from `config.seo.siteUrl` |

```js
Shop.seo.set({ title: product.name, description: product.short, jsonLd: Shop.seo.productJsonLd(product) });
```

The title follows `config.seo.titleTemplate`, which ships as `'%s | {store}'`. `%s` is the page's
own title and `{store}` is the shop name (`config.store.name`), so renaming the shop renames every
tab title. `{store}` may stand anywhere in the pattern and more than once. A pattern without it
(`'%s - Handmade rugs'`) works too. A title that already contains the shop name is left as it is.

---

## theme

`js/lib/theme.js` - `Shop.theme`. Turns the chosen theme into CSS variables (`--c-primary`,
`--radius`, `--font-body` ...).

| Call | Gives back |
|---|---|
| `init()` | - Called at start-up |
| `mode()` | `'light'`, `'dark'` or `'auto'` |
| `setMode(mode)`, `toggle()` | The new mode |
| `isDark()` | true/false |
| `presets()` | `[{id, label, colors, darkColors, radius}]` from `config/themes.js` |
| `preset()`, `setPreset(id)` | The current theme id / `true` when it exists |
| `setOverride(path, value)` | - Change one value, e.g. `('colors.primary', '#0a66c2')` or `('radius', '4px')`. An empty value removes the change |
| `clearOverrides()` | - |
| `apply()` | The CSS text it wrote |

`setPreset` and `setOverride` save into `config-overrides`, in this browser. To make the change
permanent for everyone, put it in `config/store.config.js` (the Customizer can export the file).

**Dark mode switched off.** With `features.darkMode: false` the visitor's saved choice no longer
counts and the header shows no light/dark button. `mode()` is then `'light'`, also when
`theme.mode` is `'auto'`. The one exception is `theme.mode: 'dark'`: that gives a shop that is
always dark.

**Readable colours.** The ready-made themes keep text at a contrast of at least 4.5 to 1 against
its background (the WCAG AA level). Keep to that when you change `ink`, `ink-2`, `muted`,
`primary` or `accent`.

Storage keys: `theme-mode`, `config-overrides`, plus `shop-theme-mode`: a copy of the mode under a
fixed name without the shop's prefix, read before the page is drawn so it does not flash. Two
shops on the same web address therefore share the light/dark choice. Event: `theme:change`.

---

## ui

`js/lib/ui.js` - `Shop.ui`. The look is in `css/ui.css`.

| Call | Gives back |
|---|---|
| `toast(message, {type, duration, actionLabel, onAction, html}?)` | `{el, close()}`. `type`: `info`, `success`, `error`, `warning` |
| `modal({title, content, size, className, onClose, footer, closable})` | `{el, panel, body, close(), setTitle(text)}`. `size`: `sm`, `md`, `lg` |
| `confirm(message, {title, confirmLabel, cancelLabel, danger}?)` | Promise of true/false |
| `drawer(name)` | `{el, open(), close(), toggle(), isOpen()}` for an existing `[data-drawer="name"]` |
| `createDrawer({name, title, side, content, footer, className})` | The same, for a new slide-in panel. `side`: `end` or `start` |
| `tabs(root)`, `accordion(root)`, `carousel(root, {autoplay, interval, perView}?)`, `qty(root)`, `countdown(el)`, `dropdown(root)`, `reveal(root)` | Wire one element by hand |
| `stars(rating, {size, max}?)` | HTML of a star row |
| `spinner({large, label}?)` | HTML of a spinner |
| `loading(button, isLoading)` | - Shows a button as busy |
| `copy(text)` | Promise of true/false |
| `closeAll()` | - Closes every dialog, panel and menu |
| `init(root)` | - Wires everything inside `root` |

```js
Shop.ui.toast('Saved', { type: 'success' });
Shop.ui.confirm('Delete this address?', { danger: true }).then(function (yes) { if (yes) remove(); });
```

Most of the time you only write HTML. These attributes are wired up by themselves:

```html
<div data-tabs> ... </div>
<div data-accordion> ... </div>
<div data-carousel> ... </div>
<div data-qty> ... </div>
<span data-countdown="2026-12-31T23:59:59"></span>
<button data-copy="WELCOME10">Copy code</button>
<button data-modal-open="#size-guide">Size guide</button>
<button data-drawer-open="filters">Filters</button>
```

Complete, copy-ready examples of each are on `styleguide.html`.

---

## forms

`js/lib/forms.js` - `Shop.forms`

| Call | Gives back |
|---|---|
| `validate(form, {focus}?)` | true/false. Shows a message under each wrong field |
| `validateField(input)` | true/false |
| `serialize(form)` | `{name: value}` of every field |
| `fill(form, obj)` | - Puts values into the fields |
| `bind(form, onValid)` | - On submit: checks the form, then calls `onValid(data, form)`. Blocks double clicks |
| `setError(input, message)` | - Show your own message; `''` clears it |
| `clearErrors(form)` | - |
| `addRule(name, fn, message)` | - Add your own rule. `fn(value, arg, input, form)` returns true, false or a message |
| `luhn(number)`, `cardBrand(number)`, `parseExpiry(text)` | Card helpers |

Rules are written on the field:

```html
<form id="signup">
  <input name="email" data-rules="required|email">
  <input name="password" id="pw" type="password" data-rules="required|min:8">
  <input name="again" type="password" data-rules="required|match:#pw" data-msg-match="The two passwords are different.">
  <button>Create account</button>
</form>
<script>
  Shop.forms.bind(document.getElementById('signup'), function (data) {
    return Shop.auth.register({ name: data.email, email: data.email, password: data.password });
  });
</script>
```

Rules: `required`, `email`, `url`, `phone`, `postal`, `number`, `integer`, `card`, `expiry`, `cvc`,
`min:N`, `max:N`, `match:#other`. Your own wording: `data-msg="..."` or `data-msg-required="..."`.

---

## components

`js/lib/components.js` - `Shop.components`. Each function gives back HTML text. The look is in
`css/commerce.css`.

| Call | What you get |
|---|---|
| `productCard(product, {compact, showActions}?)` | One product card |
| `productGrid(products, {columns, empty, compact, showActions}?)` | A grid of cards |
| `productImage(product, {view, color, size, lazy, className, alt}?)` | An `<img>` |
| `price(product, options?, {inline}?)` | Price, with the old price crossed out when on sale. `inline: true` writes `<span>` tags only (class `price--inline`), so the price may sit inside a link or a line of text |
| `badges(product, {max}?)` | "Sale", "New" ... labels |
| `rating(avg, count?)` | Stars and the number of reviews |
| `swatches(product, selectedName?)` | Round colour buttons |
| `breadcrumbs([{label, href?}])` | "Home › Shop › Chair" |
| `pagination({page, pages, hrefFor})` | Page numbers. `hrefFor(n)` gives the link for page n |
| `emptyState({icon, title, text, ctaLabel, ctaHref})` | A friendly "nothing here" block |
| `skeletonGrid(n, {columns}?)` | Grey placeholder cards |
| `categoryCard(category)`, `postCard(post)` | Cards for a category / a blog article |
| `orderStatus(status)` | A coloured status label |
| `cartLine(line, {editable, compact, saveForLater, saved, money}?)` | One line of the cart, or of a placed order. See below |
| `summary(totals, {showCoupon, title, ctaLabel, ctaHref, freeShipping, giftCardRemove}?)` | The order summary box. See below |
| `freeShipping(totals)` | "Add X more for free delivery" bar |
| `optionsText(options, separator?)` | `{Color: 'Oat', Size: 'Large'}` → `'Colour: Oat · Size: Large'`, as plain text. The separator is ` · ` unless you give another |
| `optionLabel(name)` | One option name as shown to the customer, translated. `'Color'` gives "Colour" |
| `ltr(html)` | Wraps already-escaped text in `<bdi dir="ltr">`, so signed numbers, prices and phone numbers keep their order in a right-to-left language (Urdu, Arabic). Changes nothing in English |
| `bdi(html)` | Wraps already-escaped text in `<bdi>`: for names, addresses and option values that may be in another script than the page |
| `ltrText(text)` | The same as `ltr` for plain text that is escaped later, for example a price you pass into `t()` |
| `sectionHead({title, text, linkLabel, linkHref, eyebrow})` | A section heading |
| `stockNote(product)` | "In stock" / "Only 3 left" / "Sold out" |
| `quickView(idOrSlug)` | Opens the quick-view pop-up; gives `{el, body, close}` |
| `productUrl(product)` | The address of the product page |
| `sync(root?)` | - Re-checks the heart and compare buttons |

```js
document.getElementById('grid').innerHTML =
  Shop.components.productGrid(Shop.catalog.bestsellers(8), { columns: 4 });
```

**`summary(totals, opts)`**

| Option | Default | What it does |
|---|---|---|
| `showCoupon` | `false` | Adds the "Discount code" box |
| `title` | none | A heading above the box |
| `ctaLabel`, `ctaHref` | none | A big button under the total, e.g. "Checkout" |
| `freeShipping` | `true` | `false` hides the "add X more for free delivery" bar |
| `giftCardRemove` | `false` | `true` adds a "Remove" button to the gift card row. The button carries `data-giftcard-remove` and works by itself: it calls `Shop.cart.removeGiftCard()` |

**`cartLine(line, opts)`** works for a cart line (from `Shop.cart.items()`) and for a line of a
placed order (from `order.items`).

| Option | Default | What it does |
|---|---|---|
| `editable` | `true` | Quantity box and remove button. A line of a placed order is never editable |
| `compact` | `false` | The small version, for the slide-in cart |
| `saveForLater` | `false` | Adds the "Save for later" button |
| `saved` | `false` | `true` for a line in the "saved for later" list |
| `money` | none | Your own function `(amount) => text`, used in place of `Shop.money.format`. Use it to show a placed order in the currency it was paid in. Your text is escaped for you |

```js
// A line of an old order, at the rate the customer paid
var show = function (n) { return Shop.money.format(n, { code: order.currency, rate: order.currencyRate }); };
box.innerHTML = order.items.map(function (line) {
  return Shop.components.cartLine(line, { editable: false, money: show });
}).join('');
```

A sold-out line says "Sold out - remove it to continue" only where it can be removed: an editable
line in the cart. A saved line or a read-only line says just "Sold out".

**Option names.** The colour a customer picked is stored under the name `Color`
(`line.options.Color`). It is shown as "Colour", translated. Every other option name goes through
the translations as it is. Always print options with `optionsText`, so the cart, the order pages
and the invoice read the same. It gives plain text: escape it before you put it into HTML.

```js
var text = Shop.components.optionsText(line.options);        // 'Colour: Oat · Size: Large'
el.innerHTML = Shop.util.esc(text);
Shop.components.optionsText(line.options, ', ');             // 'Colour: Oat, Size: Large'
```

Buttons that work on any page with no extra code:

```html
<button data-add-to-cart="p001" data-qty="2">Add two</button>
<button data-wishlist-toggle="p001">Save</button>
<button data-compare-toggle="p001">Compare</button>
<button data-quick-view="p001">Quick view</button>
<form data-coupon-form><input name="code"><button>Apply</button></form>
<button data-coupon-remove>Remove code</button>
<button data-giftcard-remove>Remove gift card</button>
```

These names, and the others the libraries listen for on the whole page, are reserved: do not use
them for anything else. The full list is in
[CONTRACT.md](CONTRACT.md#reserved-names-data-attributes).

---

## layout

`js/lib/layout.js` - `Shop.layout`. Builds the header, the menus, the slide-in cart, the footer, the
cookie notice, the "back to top" button and the compare bar from `config/store.config.js`. The look
is in `css/layout.css`.

| Call | What it does |
|---|---|
| `render()` | Builds everything into `<div id="site-header">` and `<div id="site-footer">` |
| `refresh()` | Re-reads the counts, the account link and the slide-in cart |
| `openCart()`, `closeCart()` | The slide-in cart |
| `openSearch()`, `closeSearch()` | The search pop-up on small screens |

A page without header and footer: `<body data-layout="none">` (used by `invoice.html`). The admin
pages use `<body data-layout="admin">`. On both, only the header, footer, slide-in panels, cookie
notice and the bars are left out. Everything in the next table still works there.

Put these anywhere, on any page; `layout.js` keeps them working:

| Write | What it does |
|---|---|
| `<span data-cart-count></span>`, `data-wishlist-count`, `data-compare-count` | Shows the live number |
| `<form data-newsletter-form>` with `<input name="email">` | Signs up to the newsletter |
| `<button data-search-open>` | Opens the search pop-up |
| `<button data-theme-toggle>` | Switches light / dark |
| `<button data-logout>` | Signs the visitor out |
| `<button data-set-currency="EUR">`, `<button data-set-lang="es">` | Switches currency / language |
| `<select data-currency-select>`, `<select data-lang-select>` | The same, as drop-down lists |

What else to know:

- **Settings it reads:** `store`, `nav`, `announcements`, `footer`, `social`, `payments`,
  `features`, `currency`, `languages`.
- **"We accept" in the footer** lists the payment choices from `config.payments`. A choice with
  `enabled: false` is left out there as well as at the checkout.
- **The "Admin" link** in the footer is shown unless `footer.showAdminLink` is `false`. A signed-in
  admin always sees it.
- **Unsafe links are not printed.** A link from the settings that starts with `javascript:`,
  `data:` or `vbscript:` becomes `#`.
- **Links to a spot on a page** (`faq.html#returns`): the header is added after the page loads,
  which pushes everything down. `render()` therefore jumps to the `#spot` once more when it is
  done. The sticky header is allowed for by `html { scroll-padding-block-start }` in
  `css/base.css`, so your own pages need no `scroll-margin`.
- **The shop name** is direction-isolated (`dir="auto"` or `<bdi>`) in the logo, the footer and the phone menu, so
  "Nook & Co." reads correctly inside a right-to-left page.
- **Pop-up messages move out of the way.** While a slide-in panel is open, toasts go to the top of
  the screen on screens narrower than 900px, and to the start corner from 900px up.
- **Dark mode switch:** hidden when `features.darkMode` is `false` (see [theme](#theme)).

Shared styles worth knowing when you write a page:

- `<iframe class="no-fluid">` keeps its own width. Without the class a frame is never wider than
  its container (`max-inline-size: 100%`).
- A plain `<a>` inside a `.checkbox` or `.radio` label ("I agree to the <a>terms</a>") is styled as
  a link.
- Inside `.sidebar-layout--end`, at 900 to 1199px wide, a full cart line is laid out in three
  columns, because the one-row line does not fit next to the sidebar.
- `.badge--hot` uses `--c-primary-hover` for its text, so it stays readable.

---

## Testing the libraries

```
node tools/test.mjs
```

runs about 270 tests against the libraries, without a browser. Run it after you change a file in
`js/lib/`. `node tools/check.mjs` checks the rest of the folder.

A line that starts with `KNOWN BUG` is a problem that is already written down in `CHANGELOG.md`
("Known bugs"). It does not count as a failure. When the bug is fixed, the test says so and the
mark can be taken off.

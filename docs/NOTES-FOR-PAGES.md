# Notes for page authors (read after CONTRACT.md)

The libraries and CSS now exist. **Read the header comment of every lib you call and the CSS files you use** —
they are the truth. This file lists what differs from, or adds to, `CONTRACT.md`.

Root folder is now `E:\Sample Shop\`.

## Page file names (fixed — link to exactly these)
`index.html` `shop.html` (`?category=` `?q=` `?filter=new|sale|bestsellers|featured` `?brand=` `?sort=` `?page=`)
`product.html?id=<slug>` `cart.html` `checkout.html` `order-confirmation.html?id=<orderId>` `track-order.html`
`gift-cards.html` `wishlist.html` `compare.html` `brands.html`
`login.html?next=` `register.html` `forgot-password.html` `account.html` (`#overview` `#orders` `#addresses` `#profile`)
`order.html?id=<orderId>` `invoice.html?id=<orderId>`
`about.html` `contact.html` `faq.html` `blog.html` `blog-post.html?slug=<slug>` `shipping-returns.html` `privacy.html`
`terms.html` `care-guide.html` `stores.html` `careers.html` `sitemap.html` `404.html` `maintenance.html` `styleguide.html`
`admin/index.html` `admin/products.html` `admin/orders.html` `admin/customers.html` `admin/discounts.html`
`admin/customizer.html` `admin/data.html`    `emails/*.html`

## CSS base (base.css / components.css / utilities.css)
- **All default margins are zero** (headings, p, lists). Space things with `.stack` (`--sm`, `--lg`), `.prose`, grid `gap`,
  or `u-mt-*` / `u-mb-*`. `.card__body`, `.hero__content`, `.alert`, `.empty-state`, `.prose` already space their children.
- **Links are unstyled by default.** Use `.link`, or put text links inside `.prose` / a `<p>` in `.site-main`.
- `.steps` numbers itself: `<ol class="steps"><li class="steps__item is-done">Cart</li><li class="steps__item is-active">Details</li>…</ol>`.
- `.checkbox` / `.radio` / `.switch`: `<label class="checkbox"><input type="checkbox"> Text</label>` (no extra spans).
- `.radio-card`: `<label class="radio-card"><input type="radio" name="x"><span class="radio-card__body"><span class="radio-card__title">…</span><span class="radio-card__text">…</span></span></label>`.
- `.swatch` colour: `style="--swatch:#hex"`. `.progress`: `style="--value:60%"`. `.tooltip`: `data-tip="Text"`.
- `.kv`: `<dl class="kv"><dt>…</dt><dd>…</dd></dl>`. `.media` needs a ratio modifier (`--square`, `--4x3`, `--16x9`, `--3x4`).
- Extra layout helpers: `.grid--auto`, `.sidebar-layout--end` (main + 360px side column: cart/checkout), `.sidebar-layout__aside--sticky`,
  `.split--top`, `.split--reverse`, `.section__text`, `.summary--sticky`, `.banner--accent/--plain/--dark/--center`,
  `.card__header`, `.card__footer`, `.feature--stack`, `.btn-group--joined`, `.form-field--required`, `.fieldset--boxed`,
  `.form-actions--end/--between`, `.stat__delta`, `.alert__title`, `.no-print`, `.icon--flip` (mirror arrows in RTL).
- `.site-main` has a minimum height; the footer has no top margin, so end the page with a `.section` (or a `.container`
  as the last child, which gets bottom padding).
- `u-hide-mobile` hides below 900px; `u-hide-desktop` from 900px.
- A plain `<a>` inside `.checkbox` / `.radio` is styled as a link ("I agree to the <a>terms</a>"): no `.link` class needed.
- `iframe` is never wider than its container; `class="no-fluid"` on the iframe opts out.
- Inside `.sidebar-layout--end` at 900–1199px a full cart line is three columns (it does not fit in one row there).
- `#anchor` targets need no `scroll-margin`: `html { scroll-padding-block-start }` allows for the sticky header, and
  `layout.js` scrolls to the anchor once more after the header is built.
- While a drawer is open, toasts sit at the top below 900px and in the start corner from 900px.
- Text colours meet WCAG AA (4.5:1). Use the tokens (`--c-muted`, `--c-success`, `--c-warning` ...) for text, and
  `--c-primary-hover` for small text on `--c-primary-soft` (as `.badge--hot` does).

## Libraries — things to know
- **Toast and confirm messages are plain text** (do not `esc()` them). Modal `title` is plain text, modal `content` is HTML.
- New HTML is wired automatically (a MutationObserver runs `Shop.ui.init`); calling `Shop.ui.init(el)` again is safe.
- `Shop.forms.bind(form, onValid)` shows the busy state on the submit button when `onValid` returns a Promise.
  `serialize()` returns trimmed strings (also for numbers); one checkbox → boolean.
- `Shop.money.format(x, {plain:true})` → grouped number without symbol. `Shop.money.convert(x)` → raw number.
  `{trim: true}` drops all-zero decimals (`$150`, but `$149.50`).
  **Amounts of a saved order** (order page, invoice, confirmation, tracking, admin) are shown the way the customer saw them:
  `Shop.money.format(x, {code: order.currency, rate: order.currencyRate})`. Without `rate` an old order changes when the
  exchange rates are updated.
  Rows that must add up to a total (subtotal, discount, delivery, tax ...): `Shop.money.formatParts(amounts, total, opts)`
  → `{rows, total, values, totalValue, exact}`; in currencies without decimals it rounds the rows so they add up.
- `Shop.catalog.badges(p)` sale label is like `-24%`. `categories()` items carry a `count`.
- Product `specs` keys vary per product: loop over them. Option values can contain spaces and brackets.
- **Cart:** lines have `available` (false if it sold out after being added). The colour option key is `Color`.
  A failed `add()` / `setQty()` has `reason`: `gone` | `soldout` | `limit` (the cart already holds all the stock); a good
  `add()` has `added` and `limited`. `giftCardBalance(code)` → `{valid, balance, total, code}` without applying the card.
  `cart.add()` fills missing options with the first value. `totals()` also has `couponNote`, `giftCardCode`.
  `shippingMethods()` items have `selected`. Pages must re-render their own cart lines / summary on `cart:change`.
  The global handlers in components.js (`data-cart-qty`, `data-cart-remove`, `data-cart-save`, `data-coupon-form`,
  `data-coupon-remove`, `data-giftcard-remove`) only change the cart.
  **Advertising a code:** ask `Shop.cart.couponUsable(couponRow)` first (switched on and not expired; valid through the end
  of its `expires` day). The home page shows the first usable code of `config.coupons`.
- **Components extras:** `Shop.components.productUrl(p)`, `freeShipping(totals)`, `sync(root)`,
  `summary(totals, {title, ctaLabel, ctaHref, showCoupon, freeShipping, giftCardRemove})` (`freeShipping: false` hides the
  free-delivery bar; `giftCardRemove: true` adds a remove control `data-giftcard-remove` that works by itself),
  `cartLine(line, {editable, compact, saveForLater, saved, money})` (`money`: `(amount) => string` to show a placed order
  in its own currency; `saved: true` for a saved-for-later line; non-editable or saved sold-out lines say only "Sold out"),
  `price(product, options, {inline: true})` → `<span>` tags only (class `.price--inline`), for use inside a link or a sentence.
  `swatches()` fires a bubbling DOM event `swatch:change` with `detail {name, hex}`.
  **Option names:** print a line's options with `Shop.components.optionsText(options, separator?)` (plain text, `esc()` it)
  or one name with `optionLabel(name)`. The colour is stored under the key `Color` and shown as `t('Colour')`; other names
  go through `t()`. Order, confirmation, tracking and invoice pages use it: do not build "Color: Oat" by hand.
  Live counters anywhere: `[data-cart-count]`, `[data-wishlist-count]`, `[data-compare-count]`.
  Also global: `<form data-newsletter-form>` with `input[name=email]`, `[data-search-open]`, `[data-theme-toggle]`, `[data-logout]`,
  `[data-set-currency="USD"]`, `[data-set-lang="es"]`, `<select data-currency-select>`, `<select data-lang-select>`.
  **All of these also work on `data-layout="none"` and `data-layout="admin"` pages**; only the header, footer, drawers,
  cookie banner and bars are skipped there.
  **Reserved attribute names:** the document-wide `data-*` names are listed in CONTRACT.md ("Reserved names") and at the
  top of `components.js`, `layout.js`, `ui.js`. Do not reuse one for something else.
- **Layout:** a payment method with `enabled: false` is hidden from the footer "We accept" list as well as checkout.
  `footer.showAdminLink: false` hides the footer "Admin" link from visitors (a signed-in admin still sees it). Config links
  starting with `javascript:`, `data:` or `vbscript:` are printed as `#`. The shop name is direction-isolated
  (`dir="auto"` or `<bdi>`) in the logo, footer and menu drawer: wrap `store.name` in `<bdi>` when you print it inside translated text.
- **Feature switches:** `features.multiCurrency: false` / `multiLanguage: false` make `Shop.money.current()` / `Shop.i18n.lang()`
  ignore a saved choice (the default is used). `features.darkMode: false` forces light unless `theme.mode` is `'dark'`.
  Hide your own currency / language / theme controls when the switch is off.
- **Translated config text:** category names, `store.tagline`, coupon descriptions and `returns.text` are printed through
  `t()`, so they are translated when `data/i18n.js` has the exact English text. Do the same for config text you print.
  Coupon descriptions and announcements are plain text: amounts in them are not converted to other currencies.
- **Titles:** `config.seo.titleTemplate` supports `{store}` (the shop name); the config ships `'%s | {store}'`. Give
  `Shop.seo.set({title})` the page's own title only, never the shop name.
- **Auth:** all mutating calls resolve `{ok, error?/message?, code?, user?}`. Show `error`; use `code` in your own logic
  (`invalid_credentials`, `email_taken`, `wrong_password`, `weak_password`, `network` ... full list in LIBRARIES.md).
  Use `Shop.auth.nextUrl('account.html')` after login (safe redirect; `account.html#orders` is accepted now).
  `saveAddress` is synchronous. `deleteAccount(password?)` removes the account and its addresses and logs out; orders stay.
  **`auth:change` has a `delete` action** (`user` is then null): pages for logged-in visitors must leave, as after `logout`.
  Do not write the sample logins or the password length into a page: read `Shop.auth.sampleAccounts` (it is `[]` when
  `store.demoNotice` is false, so the hint disappears by itself), `Shop.auth.adminEmail`, `Shop.auth.minPassword`.
- **Payments:** call `Shop.payments.mount(id, box)` each time the payment choice changes. Card inputs have no `name`
  on purpose. Test card `4242 4242 4242 4242`; `4000 0000 0000 0002` is declined.
- **Orders:** `place()` rejects with an `Error` that has `.code` (`empty|login|invalid|payment|busy`) and `.field`.
  It sets the delivery method and payment fee on the cart itself. If `order.syncError` exists, show a warning on the
  confirmation page. `order.items[]` have `name, options, qty, unitPrice, lineTotal, shape, color, sku, image`.
  `order.status` starts `paid` or `pending`. `reorder(id)` → `{added, missing, addedItems, missingItems, lines, reduced}`;
  `lines[]` are `{id, name, requested, added, reason?}` with reason `stock | limit | soldout | gone` (`limit` is not missing).
  `canCancel(orderOrId)` says whether to show a Cancel button.
  `stats(days = 30)` → also `countAll` and `period: {days, from, to, all}`; `count` and `average` are sold orders only;
  `stats(0)` or `stats('all')` = all time. `list()` hides sample orders; `all()` includes them.
  **`order.payment.method` may be `'giftcard'`** (a gift card paid for everything). It is not in `config.payments`: always
  show `order.payment.label`, never look the method up. Such an order needs no payment choice at checkout and has no fee.
  **`order.payment.method` may also be `'none'`** (a free order: nothing was left to pay without a gift card, e.g. a 100%
  code with pickup or free delivery). Label `'No payment needed'`, reference `FREE-<number>`, status `paid`; gift-card
  orders keep `GIFT-<number>`. Checkout shows "This order is free." and skips the payment fields; `place()` needs no
  `paymentMethod` then.
  **Pickup orders have `shippingAddress: null`** (and `billingAddress: null` unless one was given): check before printing an
  address, and show the pickup method name in its place.
- **Reviews:** `add()` resolves `{ok, message, review?}` (never rejects). `summary()` has `estimated` and `shown`.
  `remove(reviewId)` → true for a review written in this browser (`mine: true`); emits `reviews:change` with action `remove`.
- **Analytics:** honours the cookie notice. `Shop.analytics.enabled()` is false after "Decline" (then `track()` returns null
  and nothing is kept); `consent()` → `accepted | declined | unanswered | off`. Do not write to the `analytics` key yourself.
  The page view's `path` masks the values of the query keys `email`, `token`, `next` and `password` (`?email=...`). Do not
  put an email into a link at all when you can avoid it (the Track link on `order.html` carries only the order id).
- **Storage:** `Shop.store.clearAll()` also removes the raw `shop-theme-mode` key. `importAll()` never restores `session`
  and skips values that are not plain data; it returns how many keys it saved.
- **Art:** `Shop.art.images(p, colorNameOrHex)` → 4 URLs. Product pictures are square (use `.media--square` or
  `object-fit: cover`). `Shop.art.banner(kind, {color})`, `Shop.art.post(post)`, `Shop.art.category(c)`, `Shop.art.avatar(name)`.
  Art SVG markup uses single quotes: use it via `<img src="${Shop.art.uri(...)}">`, never inside a single-quoted attribute.
- **Icons:** 95 names (`Shop.icons.names()`), includes store, wallet, cash, bank, key, printer, calendar, bell, file, ruler,
  quote, help, award, message, headset, send, link, zoom-in.
- **Core extras:** `Shop.reloadConfig()` (re-reads saved overrides, emits `config:change`), `Shop.store.isPersistent()`,
  `Shop.catalog.exportCSV()`, `Shop.theme.setOverride(path, value)`, `Shop.theme.clearOverrides()`.
  `exportCSV()` puts a `'` before text cells that start with `= + - @` (spreadsheet formula safety); `importCSV()` removes it.
- **Backups (admin › Data & backup):** the backup file leaves `passHash` and `salt` out of `users` unless the box "Also save
  the scrambled passwords..." is ticked. On restore, accounts that already exist in the browser keep their current password.
- `Shop.i18n.t()` for any text your JS creates. Static HTML text can carry `data-i18n` if it is short UI text
  (button labels, headings of functional pages); long page copy stays plain.

## Testing your pages
A local server may be running at `http://127.0.0.1:4173/` (it serves `E:\Sample Shop`). If it is not, start your own
on **another port** with `python -m http.server <port> --bind 127.0.0.1 --directory "E:\Sample Shop"` and stop it when
done. Check the browser console for errors on every page you write, in light and dark mode and at 360px width.
Never create test or scratch files inside `E:\Sample Shop` — use the scratch folder.

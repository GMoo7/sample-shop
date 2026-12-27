# Changelog

What changed in each version. Newest first.

When you change the shop yourself, add a line here with the date. It makes it much easier to find
out later when something stopped working.

## 1.0.0 - first version

Everything below is included.

### The shop (32 pages)

- **Shopping:** home, product list with filters / sorting / search, product page, brands, cart,
  checkout in steps, order confirmation, wishlist, compare, gift cards.
- **Customer:** sign in, create account, reset password, account (overview, orders, addresses,
  profile), order details, printable invoice, order tracking.
- **Information:** about, contact, questions and answers, delivery and returns, care guide, stores,
  careers, journal and article page, privacy policy, terms, site map.
- **Other:** page not found (404), "back soon" page, style guide.

### Admin panel (7 pages)

- Dashboard, Products (add, edit, copy, delete, spreadsheet import and export), Orders, Customers
  (accounts, newsletter, messages, reviews), Discounts (codes and gift cards), Customizer with live
  preview, Data & backup (backup, restore, exports, reset, going-live checklist).
- Changes are kept in the browser and made permanent by downloading `store.config.js` or
  `products.js`.

### Email templates (10)

- Order confirmation, shipped, delivered, cancelled, welcome, password reset, abandoned cart,
  review request, back in stock, newsletter. Plus a preview page.

### Building blocks (25 libraries in `js/lib/`)

- `core`, `storage`, `backend`, `i18n`, `money`, `icons`, `art`, `catalog`, `search`, `reviews`,
  `cart`, `wishlist`, `compare`, `recent`, `auth`, `payments`, `orders`, `newsletter`, `analytics`,
  `seo`, `theme`, `ui`, `forms`, `components`, `layout`.
- Each can be reused on its own. See `docs/LIBRARIES.md`.

### Settings and sample content

- One settings file (`config/store.config.js`): shop details, theme, currencies, tax, delivery,
  payment choices, discount codes, gift cards, menus, notice bar, footer, languages, feature
  switches, search-engine details, connection to a server, order notifications.
- Five colour themes, light and dark mode, own colours, corner roundness and fonts.
- Five currencies and four languages (English, Spanish, French, Urdu with right-to-left layout).
- Sample shop "Nook & Co.": 40 products in 8 categories, reviews, 6 journal articles, questions and
  answers, stores, team, jobs.
- 95 icons and 24 drawn product pictures, so the shop looks complete without any photo.

### Tools

- `tools/check.mjs` - health check for the whole folder.
- `tools/test.mjs` - automatic tests for the building blocks.
- `tools/serve.mjs` - small local web server.
- `tools/make-sitemap.mjs` - writes `sitemap.xml`.
- `start-shop.cmd` and `start-shop.sh` - start the shop with a double-click.

### Guides

- `README.md`, and in `docs/`: `CUSTOMIZE.md`, `GOING-LIVE.md`, `TROUBLESHOOTING.md`, `PAGES.md`,
  `DATA.md`, `LIBRARIES.md`, `CONTRACT.md`.

### Known limits

- Orders, accounts, carts and admin changes are stored in each visitor's own browser. There is no
  server.
- The card and PayPal payments are samples. No money is taken.
- The sample accounts are not secure.
- No emails are sent.
- The legal pages contain sample text.
- The built-in password scrambling is sample-grade.
- Translations cover the shop's own words: 1,875 phrases each in Spanish, French and Urdu. Product
  texts, articles, page body text and about 130 long admin help texts stay English by design.
- Discount-code descriptions and notice-bar lines are plain text. Amounts typed into them are not
  converted to other currencies.
- The light/dark choice is saved under the fixed name `shop-theme-mode`, so two shops on one web
  address share it.

`docs/GOING-LIVE.md` explains each limit and how to lift it.

### Known bugs

None at the moment. `node tools/test.mjs` would list one as "KNOWN BUG".

### Improved before release

These were added to the libraries after the first round of tests. All are covered by
`tools/test.mjs` and described in `docs/LIBRARIES.md`.

- **Orders.** A paid order is never lost: if it cannot be sent on to your server, or your own
  order code fails (also after it had saved the order), the order is kept with the mark "not sent"
  and the customer still gets the confirmation page. This fixes the one bug the tests had found.
  An order paid completely by gift card needs no payment choice (`payment.method` is `'giftcard'`).
  Pickup orders have no delivery address. New: `canCancel`. `reorder` now tells what happened to
  every product. `stats` covers one clear period, or all time.
- **Accounts.** Customers can delete their account (`deleteAccount`, server action `auth.delete`).
  Every refused action has a fixed `code` next to its message. The admin email is a setting
  (`store.adminEmail`). The sample accounts are only made while `demoNotice` is on, and are not
  made again after somebody deleted them. After login a visitor can be sent back to a tab such as
  `account.html#orders`.
- **Prices.** Old orders are shown at the exchange rate they were placed with. Rows of a receipt
  add up to the shown total in currencies without decimals (`formatParts`). `trim` writes `$150`
  in place of `$150.00`.
- **Cart.** A refused add or quantity change says why (`reason`). The balance of any gift card can
  be asked for without applying it (`giftCardBalance`).
- **Reviews.** A visitor can remove a review they wrote (`remove`).
- **Visit log.** `analytics` follows the cookie notice: nothing is kept after "Decline", and
  nothing is saved before the visitor answered.
- **Backup and reset.** "Start fresh" also forgets the light/dark choice. Restoring a backup never
  logs anybody in.

### Checked and fixed after an independent review

A second person read the code and tried to break it. What came out of that, in plain words:

**Privacy and safety**

- **No email in addresses or in the visit log.** The "Track" link on an order page no longer
  carries the customer's email. The visit log (`analytics`) replaces the values of `email`,
  `token`, `next` and `password` in a page address with `...`.
- **Backups without passwords.** A backup file from Admin › Data & backup no longer holds the
  scrambled passwords, unless you tick "Also save the scrambled passwords...". After a restore,
  accounts that already exist in the browser keep their password; the others need "Forgot
  password" (which needs a server).
- **Safe spreadsheet files.** In an exported CSV, a cell that starts with `=`, `+`, `-` or `@` gets
  a `'` in front, so a spreadsheet program cannot run it as a formula. The import takes the mark
  off again.
- **Safe links.** A link in the settings that starts with `javascript:`, `data:` or `vbscript:` is
  printed as `#`.
- **`$` in product names.** A `$` in a product name can no longer break the cart or the checkout.
- **The "Admin" link can be hidden.** New setting `footer.showAdminLink`. `false` hides the footer
  link from visitors; a signed-in admin still sees it.

**Behaviour**

- **Free orders.** When nothing is left to pay (for example a 100% code with store pickup), the
  checkout says "This order is free." and asks for no payment. The order is saved as paid with
  `payment.method` `'none'`, label "No payment needed" and reference `FREE-<number>`. Orders paid
  by gift card keep `GIFT-<number>`.
- **Switches really switch off.** With `features.multiCurrency: false` or
  `features.multiLanguage: false`, a currency or language a visitor picked earlier is ignored and
  the default is used. With `features.darkMode: false` the shop is light, unless `theme.mode` is
  `'dark'`.
- **The offer on the home page** only advertises a discount code that is switched on and not
  expired (`Shop.cart.couponUsable`).
- **Tab titles follow the shop name.** `seo.titleTemplate` understands `{store}`, and the settings
  file now ships with `'%s | {store}'`. Rename the shop and every browser tab follows.
- **Checkout.** The page loads again when the browser brings it back with the "back" button, so it
  never shows an old cart. A half-filled checkout is forgotten when the customer signs out.
- **A payment choice with `enabled: false`** is hidden from the footer's "We accept" list as well
  as from the checkout.
- **Admin dashboard.** The "All time" numbers really cover all time. Messages after "Order again"
  say what happened to each product. The order page asks the orders library whether an order can
  still be cancelled.
- **Links to a spot on a page** (`faq.html#returns`) land in the right place, below the header.

**Look and reading**

- **Colours easier to read.** In the light look, the grey `muted` text, the green and amber status
  colours, the input borders and the second colour of the ocean and forest themes are darker. All
  text now has a contrast of at least 4.5 to 1. The email templates use the new grey `#6f665a`.
- **Options read the same everywhere.** "Colour: Oat · Size: Large" is written by one function
  (`Shop.components.optionsText`) on the cart, order, confirmation, tracking and invoice pages.
- **Right-to-left.** The shop name keeps its reading direction in the logo, footer and menu.
- **Translations.** `data/i18n.js` now has 1,875 phrases per language. Category names, the
  tagline, discount-code descriptions and the returns line are translated when a line with exactly
  that English text exists.

**For developers**

- `Shop.components`: `summary` options `freeShipping` and `giftCardRemove`; `cartLine` options
  `money` and `saved`; `price(..., { inline: true })`; `optionsText`, `optionLabel`.
- Pages with `data-layout="none"` or `"admin"` still get the newsletter form, theme toggle,
  logout, currency and language controls, search button and the live counters.
- The names every library listens for on the whole page are listed in `docs/CONTRACT.md`
  ("Reserved names").
- `class="no-fluid"` on an `<iframe>` keeps its own width.

# The pages

Every page of the shop, what it is for, and where its parts are. At the end: how to add a page of
your own, and how to add a building block ("library").

## Contents

- [How a page is put together](#how-a-page-is-put-together)
- [Shopping pages](#shopping-pages)
- [Customer pages](#customer-pages)
- [Information pages](#information-pages)
- [Other pages](#other-pages)
- [Admin panel](#admin-panel)
- [Email templates](#email-templates)
- [How to add a new page](#how-to-add-a-new-page)
- [How to remove a page](#how-to-remove-a-page)
- [How to add a new library](#how-to-add-a-new-library)

---

## How a page is put together

Each page is a small `.html` file. Most of it is the same on every page. Three lines matter:

```html
<link rel="stylesheet" href="css/shop.css">
<link rel="stylesheet" href="css/pages/cart.css">
<script src="js/boot.js" data-page="cart"></script>
```

- `css/shop.css` is the look of the whole shop.
- `css/pages/cart.css` holds styles only this page needs. Not every page has one.
- `js/boot.js` loads the settings, the data and all building blocks. `data-page="cart"` tells it to
  then load the page's own script, **`js/pages/cart.js`**.

So for any page: the fixed words are in the `.html` file, and what the page *does* is in
`js/pages/<name>.js`. The top of each script says, in plain words, what the page does and what is
safe to change.

The header (logo, menu, search, cart) and the footer are not written in the pages. They are drawn by
the `layout` library from your settings, into these two empty boxes that every page has:

```html
<div id="site-header"></div>
...
<div id="site-footer"></div>
```

**"Uses"** in the tables below names the libraries in `js/lib/` a page leans on most. All pages also
use `core`, `i18n`, `seo`, `ui`, `components` and `layout`. Each library is described in
[LIBRARIES.md](LIBRARIES.md).

**"Address extras"** are the parts you can add after the file name to open the page in a certain
state, for example `shop.html?category=lighting`. Join several with `&`:
`shop.html?category=lighting&sort=price-asc`.

---

## Shopping pages

### Home - `index.html`

| | |
|---|---|
| For | The front page: big picture, categories, bestsellers, sale, new products, quotes, journal, newsletter |
| Script | `js/pages/home.js` |
| Styles | `css/pages/home.css` |
| Uses | `catalog`, `art`, `recent`, `newsletter`, `money` |
| Change it | Wording and numbers: the `HOME` list at the top of `js/pages/home.js`. Order of the bands: the `<section data-home="...">` lines in `index.html`. See [CUSTOMIZE.md](CUSTOMIZE.md#home-page-wording) |

### Shop - `shop.html`

| | |
|---|---|
| For | The product list: everything, one category, a search, or a special list. With filters, sorting, grid or list view, page numbers |
| Script | `js/pages/shop.js` |
| Styles | `css/pages/shop.css` |
| Uses | `catalog`, `search`, `money`, `storage` |

Address extras:

| Extra | Shows |
|---|---|
| `?category=living-room` | One category (its slug) |
| `?q=lamp` | Search results |
| `?brand=Fjord Studio` | One brand. Several: `?brand=A,B` |
| `?filter=new` | A special list: `new`, `sale`, `bestsellers`, `featured` |
| `?color=Oat` | Products in that colour |
| `?min=50&max=200` | A price range, in your base currency |
| `?rating=4` | Rated 4 stars or better |
| `?stock=1` | In stock only |
| `?sale=1` | On sale only |
| `?sort=price-asc` | Sort order: `featured`, `newest`, `price-asc`, `price-desc`, `rating`, `bestselling`, `name` |
| `?page=2` | Page number |
| `?view=list` | List view instead of the grid |

### Product - `product.html`

| | |
|---|---|
| For | One product: pictures, price, colours and options, add to cart, description, specifications, reviews, related products |
| Script | `js/pages/product.js` |
| Styles | `css/pages/product.css` |
| Uses | `catalog`, `reviews`, `cart`, `wishlist`, `compare`, `recent`, `analytics` |
| Address extras | `?id=oslo-lounge-chair` (the product's slug, or its id such as `p001`). Optional `&color=Oat` to open with a colour chosen |

### Brands - `brands.html`

| | |
|---|---|
| For | All brands, with a link to each brand's products |
| Script | `js/pages/brands.js` |
| Styles | `css/pages/brands.css` |
| Uses | `catalog` |

### Cart - `cart.html`

| | |
|---|---|
| For | The cart: quantities, save for later, discount code, gift card, delivery choice, totals |
| Script | `js/pages/cart.js` |
| Styles | `css/pages/cart.css` |
| Uses | `cart`, `catalog`, `money`, `forms` |

### Checkout - `checkout.html`

| | |
|---|---|
| For | Placing the order in steps: contact, address, delivery, payment, review |
| Script | `js/pages/checkout.js` |
| Styles | `css/pages/checkout.css` |
| Uses | `cart`, `orders`, `payments`, `auth`, `forms`, `newsletter`, `money` |
| Change it | Form fields: in `checkout.html` (keep each field's `name="..."`). Delivery, payment choices, fees, countries: `config/store.config.js`. Real payments: [GOING-LIVE.md](GOING-LIVE.md#3-payments) |
| Good to know | When nothing is left to pay (a gift card covers it, or a code makes the order free), the payment step shows "Your gift card covers the whole order." or "This order is free." and no payment fields. The page loads again when the browser brings it back with the "back" button, and forgets a half-filled form when the customer signs out |

### Order confirmed - `order-confirmation.html`

| | |
|---|---|
| For | The "thank you" page after checkout, with the order summary and the "send this order" buttons |
| Script | `js/pages/order-confirmation.js` |
| Styles | `css/pages/order-confirmation.css` |
| Uses | `orders`, `money`, `analytics`, `catalog` |
| Address extras | `?id=NK-10001` (the order number) |

### Wishlist - `wishlist.html`

| | |
|---|---|
| For | The products a visitor saved with the heart button. Can be shared as a link |
| Script | `js/pages/wishlist.js` |
| Styles | `css/pages/wishlist.css` |
| Uses | `wishlist`, `catalog`, `cart` |
| Address extras | `?items=p001,p002` shows a list somebody shared |

### Compare - `compare.html`

| | |
|---|---|
| For | Up to four products side by side |
| Script | `js/pages/compare.js` |
| Styles | `css/pages/compare.css` |
| Uses | `compare`, `catalog`, `wishlist` |

### Gift cards - `gift-cards.html`

| | |
|---|---|
| For | Explains gift cards and lets a visitor check a card's balance. Buying a card online is **not** included |
| Script | `js/pages/gift-cards.js` |
| Styles | `css/pages/gift-cards.css` |
| Uses | `forms`, `money`, `storage` |
| Change it | The amounts shown: `AMOUNTS` at the top of the script. The cards themselves: `giftCards` in the config |

---

## Customer pages

### Sign in - `login.html`

| | |
|---|---|
| For | Logging in |
| Script | `js/pages/login.js` |
| Styles | `css/pages/auth.css` |
| Uses | `auth`, `forms`, `art` |
| Address extras | `?next=checkout.html` - where to go after logging in |
| Good to know | While `demoNotice` is `true`, the page offers the sample accounts with a "fill in" button. The hint comes from `Shop.auth.sampleAccounts` and disappears when `demoNotice` is `false` |

### Create an account - `register.html`

| | |
|---|---|
| For | Making a customer account |
| Script | `js/pages/register.js` |
| Styles | `css/pages/auth.css` |
| Uses | `auth`, `forms`, `newsletter` |
| Address extras | `?next=checkout.html` |

### Reset password - `forgot-password.html`

| | |
|---|---|
| For | Asking for a password-reset link. Without a server no email can be sent; the page says so while `demoNotice` is on |
| Script | `js/pages/forgot-password.js` |
| Styles | `css/pages/auth.css` |
| Uses | `auth`, `forms` |

### Account - `account.html`

| | |
|---|---|
| For | The customer's own area: orders, address book, profile, password, and "Delete my account" (on the Profile tab; it removes the account and its addresses, orders stay). Only for logged-in visitors |
| Script | `js/pages/account.js` |
| Styles | `css/pages/account.css` |
| Uses | `auth`, `orders`, `wishlist`, `newsletter`, `forms`, `theme` |
| Address extras | `#overview`, `#orders`, `#addresses`, `#profile` open that tab, for example `account.html#orders` |

### Order details - `order.html`

| | |
|---|---|
| For | One order: status, steps so far, items, addresses, totals. Cancel, reorder, print |
| Script | `js/pages/order.js` |
| Styles | `css/pages/order.css` |
| Uses | `orders`, `auth`, `cart`, `money` |
| Address extras | `?id=NK-10001` |

### Invoice - `invoice.html`

| | |
|---|---|
| For | A clean, printable sheet for one order. Has no header or footer on purpose |
| Script | `js/pages/invoice.js` |
| Styles | `css/pages/invoice.css` |
| Uses | `orders`, `money`, `auth` |
| Address extras | `?id=NK-10001`. Add `&print=1` to open the print window straight away |

### Track an order - `track-order.html`

| | |
|---|---|
| For | A visitor types an order number and the email used at checkout, and sees where the order is |
| Script | `js/pages/track-order.js` |
| Styles | `css/pages/track-order.css` |
| Uses | `orders`, `auth`, `forms`, `money` |
| Address extras | `?id=NK-10001` fills in the order number. `&email=...` fills in the email too, but the shop's own links never add it: an email does not belong in a web address |

Note: all three order pages show orders stored in the visitor's own browser, until the shop is
connected to a server. They show the options of each item as "Colour: Oat · Size: Large", written
by `Shop.components.optionsText`, and the payment by its label (which can be "Gift card" or "No
payment needed").

---

## Information pages

These share the style sheet `css/pages/content.css`.

| Page | File | Script | Where the words are |
|---|---|---|---|
| About | `about.html` | `js/pages/about.js` | The story: in the file. Team and quotes: `data/content.js` |
| Contact | `contact.html` | `js/pages/contact.js` | Details: `store` in the config. Form: in the file |
| Questions and answers | `faq.html` | `js/pages/faq.js` | `data/content.js`, list `faqs` |
| Delivery and returns | `shipping-returns.html` | `js/pages/shipping-returns.js` | In the file. The price table comes from `shipping` in the config |
| Care guide | `care-guide.html` | `js/pages/care-guide.js` | In the file |
| Stores | `stores.html` | `js/pages/stores.js` | `data/content.js`, list `stores` |
| Careers | `careers.html` | `js/pages/careers.js` | `data/content.js`, list `jobs` |
| Privacy policy | `privacy.html` | `js/pages/legal.js` | In the file |
| Terms | `terms.html` | `js/pages/legal.js` | In the file |
| Site map | `sitemap.html` | `js/pages/sitemap.js` | The `GROUPS` list at the top of the script. Categories and articles are added by themselves |
| Journal | `blog.html` | `js/pages/blog.js` | `data/content.js`, list `posts` |
| Article | `blog-post.html` | `js/pages/blog-post.js` | The same list |

Address extras:

| Page | Extra |
|---|---|
| `contact.html` | `?order=NK-10001` fills in the order number. `?topic=returns` chooses a topic |
| `faq.html` | `?q=returns` starts with a search. `#some-question` jumps to one question |
| `blog.html` | `?tag=How to` shows one tag. `?page=2` |
| `blog-post.html` | `?slug=choosing-a-rug` - which article (needed) |

The contact form saves messages in the visitor's browser (shown in Admin › Customers › Messages),
until you connect it: see `contact.send` in [GOING-LIVE.md](GOING-LIVE.md#2-receiving-orders).

`privacy.html` and `terms.html` share one script, which is why both say `data-page="legal"`.

The journal pages use `css/pages/blog.css`.

---

## Other pages

### Page not found - `404.html`

| | |
|---|---|
| For | Shown when an address does not exist. Offers a search, popular categories and bestsellers |
| Script | `js/pages/not-found.js` |
| Uses | `catalog` |
| Note | Your web host must be told to use it. See [GOING-LIVE.md](GOING-LIVE.md#1-hosting-putting-the-shop-on-the-internet) |

### Back soon - `maintenance.html`

| | |
|---|---|
| For | A stand-alone page to show while the shop is closed for a short time. No header, footer or cart |
| Script | `js/pages/maintenance.js` |
| Uses | `newsletter` |
| Change it | Text and the countdown date are in the file. The notes at the top of the file explain how to switch it on |

### Style guide - `styleguide.html`

| | |
|---|---|
| For | Every button, form field, card, badge, icon and drawing on one page. Useful to see what a new colour theme does to everything at once, and for a developer to copy pieces from |
| Script | `js/pages/styleguide.js` |
| Styles | `css/pages/styleguide.css` |
| Note | A page for you, not for customers. Do not upload it, or delete it before going live |

---

## Admin panel

In the folder `admin/`. All seven pages load `js/admin/admin.js` (the side menu, the login screen
and shared helpers) plus their own script, and use `css/admin.css`.

Sign in with the admin account (`admin@example.com` / `admin1234` in the sample). The sign-in
screen shows that hint only while `demoNotice` is `true`.

| Page | File | Script | Address extras |
|---|---|---|---|
| Dashboard | `admin/index.html` | `js/pages/admin-dashboard.js` | |
| Products | `admin/products.html` | `js/pages/admin-products.js` | `?new=1` opens an empty product form. `?edit=p001` opens one product. `?stock=low` lists what is running out |
| Orders | `admin/orders.html` | `js/pages/admin-orders.js` | `?id=NK-10001` opens one order. `?status=pending` filters |
| Customers | `admin/customers.html` | `js/pages/admin-customers.js` | `?tab=` opens a tab (people, newsletter, messages, reviews) |
| Discounts | `admin/discounts.html` | `js/pages/admin-discounts.js` | |
| Customizer | `admin/customizer.html` | `js/pages/admin-customizer.js` | |
| Data & backup | `admin/data.html` | `js/pages/admin-data.js` | |

Two things to know:

- **Dashboard:** the "All time" numbers cover every order, from the first one.
- **Data & backup:** "Download full backup" leaves the scrambled passwords out of the file, unless
  you tick "Also save the scrambled passwords, so customers can sign in after a restore on another
  computer". See [TROUBLESHOOTING.md](TROUBLESHOOTING.md#my-admin-changes-disappeared).

What the admin panel shows and saves lives in **your browser**. Read
[CUSTOMIZE.md](CUSTOMIZE.md#the-admin-panel-and-saving-for-everyone) for how to make changes
permanent, and [GOING-LIVE.md](GOING-LIVE.md#4-accounts-and-passwords) for why the panel is not a
locked back office.

---

## Email templates

In the folder `emails/`. These are not shop pages: they are ready-made emails for the email service
or server you connect. The shop does not send them by itself.

| File | Sent when |
|---|---|
| `order-confirmation.html` | An order was placed |
| `order-shipped.html` | The parcel left |
| `order-delivered.html` | The parcel arrived |
| `order-cancelled.html` | An order was cancelled |
| `welcome.html` | An account was created |
| `password-reset.html` | Somebody asked for a new password |
| `abandoned-cart.html` | Somebody left things in the cart |
| `review-request.html` | A few days after delivery |
| `back-in-stock.html` | A sold-out product is available again |
| `newsletter.html` | Your newsletter |

`emails/index.html` shows them all and has a "Copy HTML" button. `emails/README.md` explains the
`{{placeholders}}`.

---

## How to add a new page

Example: a page "Size guide" at `size-guide.html`.

**1. Create the file.** In the shop folder, make `size-guide.html` with this content:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Size guide</title>
  <meta name="description" content="How to choose the right size.">
  <link rel="icon" href="assets/favicon.svg">
  <link rel="stylesheet" href="css/shop.css">
  <link rel="stylesheet" href="css/pages/content.css">
  <script src="js/boot.js"></script>
</head>
<body>
  <a class="skip-link" href="#main">Skip to content</a>
  <div id="site-header"></div>
  <main id="main" class="site-main">
    <div class="container prose">
      <h1>Size guide</h1>
      <p>Your text here.</p>
      <h2>A heading</h2>
      <p>More text.</p>
    </div>
  </main>
  <div id="site-footer"></div>
  <noscript><p class="noscript">This shop needs JavaScript to show products and the cart.</p></noscript>
</body>
</html>
```

That is a complete page. It gets the header, the footer, the cart, your colours and the dark mode by
itself. The easiest way of all is to copy a simple existing page, such as `care-guide.html`, and
change the words.

**2. Link to it.** Open `config/store.config.js` and add a line to `nav` or to a footer column:

```js
{ label: 'Size guide', href: 'size-guide.html' },
```

To list it on the site map page too, add the same kind of line to `GROUPS` at the top of
`js/pages/sitemap.js`.

**3. Check.** Run `node tools/check.mjs`. Then run `node tools/make-sitemap.mjs` so search engines
learn about the page.

### If the page needs to *do* something

A page that only shows text needs no script. For a page that shows products, reacts to buttons or
reads the address, add a script:

1. In the page, name it: `<script src="js/boot.js" data-page="size-guide"></script>` and
   `<body data-page="size-guide">`.
2. Create `js/pages/size-guide.js`:

```js
/* ==========================================================================
   SIZE GUIDE PAGE  (size-guide.html)
   Shows the size table and three products to go with it.
   Safe to change: the wording.
   ========================================================================== */
(function () {
  'use strict';
  Shop.ready(function () {
    const { esc, qs } = Shop.util;
    const t = Shop.i18n.t;

    // Example: show three bestsellers in an empty box with id="picks"
    const products = Shop.catalog.bestsellers(3);
    qs('#picks').innerHTML = Shop.components.productGrid(products);

    Shop.seo.set({ title: t('Size guide') });
  });
})();
```

Rules that keep a new page working everywhere (the full list is in [CONTRACT.md](CONTRACT.md)):

- Never write the shop name, a price or a currency sign into a page. Read `Shop.config` and use
  `Shop.money.format(amount)`.
- Put text that comes from products, visitors or the address through `Shop.util.esc()` before it
  goes into the page.
- Make links in scripts with `Shop.util.url('shop.html', { category: 'lighting' })`.
- Use the colour names from `css/tokens.css` (`var(--c-primary)`), never colour codes, so themes and
  dark mode keep working.
- Page-only styles go in `css/pages/size-guide.css`, linked from the page.

### Special kinds of pages

- **No header and footer** (like the invoice): `<body data-layout="none">`.
- **A page in a sub-folder** (like `admin/`): go up one level in the paths:
  `href="../css/shop.css"`, `src="../js/boot.js"`. The shop works out the rest.
- **Extra script files** on one page: `data-extra="js/my-payments.js,js/another.js"` on the boot
  line. They load after the libraries and before the page script.
- **Keep a page out of search engines:** add `<meta name="robots" content="noindex">` to its
  `<head>`, and add the file name to the `SKIP_PAGES` list at the top of `tools/make-sitemap.mjs`.

---

## How to remove a page

1. Remove its links from `nav` and `footer` in `config/store.config.js`.
2. Remove its line from `GROUPS` in `js/pages/sitemap.js`.
3. Delete the `.html` file, and its script in `js/pages/` if no other page uses it
   (`legal.js` is shared by two pages).
4. Run `node tools/check.mjs`. It tells you if something still points to the deleted page.
5. Run `node tools/make-sitemap.mjs`.

Do not remove `index.html`, `shop.html`, `product.html`, `cart.html`, `checkout.html` or
`404.html`. The shop needs them.

To switch a *feature* off without deleting anything (wishlist, compare, reviews ...), use the
`features` list in the config. See [CUSTOMIZE.md](CUSTOMIZE.md#switch-features-on-and-off).

---

## How to add a new library

A "library" is one file in `js/lib/` that adds one ability to the `Shop` object, usable from every
page. Add one when several pages need the same thing. (Code only one page needs belongs in that
page's script.)

Example: a library that works out loyalty points.

**1. Create `js/lib/points.js`:**

```js
/* ==========================================================================
   POINTS  -  loyalty points for an amount of money.

   Shop.points
     forAmount(amount)   -> whole number of points for an amount in the base currency
     label(amount)       -> text such as "You earn 49 points"

   Settings (optional, in config/store.config.js):   points: { perUnit: 1 }
   Safe to change: the wording.
   ========================================================================== */
(function () {
  'use strict';
  const Shop = (window.Shop = window.Shop || {});

  const settings = () => (Shop.config && Shop.config.points) || {};

  function forAmount(amount) {
    const perUnit = Number(settings().perUnit) || 1;
    return Math.max(0, Math.floor((Number(amount) || 0) * perUnit));
  }

  function label(amount) {
    return Shop.i18n.t('You earn {n} points', { n: forAmount(amount) });
  }

  Shop.points = { forAmount, label };
})();
```

**2. Add it to the list.** Open `js/boot.js`, find `var LIBS = [` and add the name (the file name
without `.js`) where it belongs. A library must come after the ones it uses while loading; if
unsure, put it just before `'ui'`:

```js
'auth', 'payments', 'orders', 'newsletter', 'analytics', 'seo', 'theme', 'points', 'ui', 'forms', 'components', 'layout'
```

**3. Use it** in any page script: `Shop.points.label(49)`.

**4. Check.** `node tools/check.mjs` confirms that the list in `js/boot.js` and the files in
`js/lib/` match. If the library has logic worth protecting, add a few tests for it at the end of
`tools/test.mjs`, following the examples there, and run `node tools/test.mjs`.

The habits that keep libraries reusable:

- One file, one job, one name on `Shop`.
- Start with a comment that lists what the library offers. That comment is its manual.
- Read settings from `Shop.config` at the moment they are needed, not when the file loads.
- Do not assume another library is there while the file loads. Use other libraries inside functions.
- Save things with `Shop.store` (never `localStorage` directly), so the shop's reset and backup
  tools know about them.
- Send anything that should one day go to a server through `Shop.backend.call(...)`.
- Tell others when something changed: `Shop.emit('points:change', {...})`.

Libraries that need only one page (for example your payment code) do not have to go into `LIBS`.
Load them on that page with `data-extra`, as shown above.

More on each existing library, and on taking libraries into another project:
[LIBRARIES.md](LIBRARIES.md).

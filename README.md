# Shop starter

A complete online shop made of plain files: pages, a cart, a checkout, customer accounts, an admin
panel, email templates and a set of reusable building blocks.

It comes filled with a sample shop called "Nook & Co." so you can see everything working. The
sample is meant to be replaced: put in your own name, colours and products, and it is your shop.

- **Nothing to install.** No programs, no accounts, no internet connection needed to try it.
- **Everything is in this one folder.** Copy the folder and you have copied the shop.
- **Made to be changed.** All settings are in one file. All products are in another.

One thing to know from the start: out of the box, the shop keeps orders and accounts in each
visitor's own browser. It does not yet send orders to you or take real payments. The guide
[Going live](docs/GOING-LIVE.md) explains this honestly and shows how to add what a real shop needs.

**Created by Mustufa Shaikh** · [ghulammustufa63@gmail.com](mailto:ghulammustufa63@gmail.com)

---

## Open the shop

**Easiest (Windows):** double-click **`start-shop.cmd`**. Your browser opens with the shop. To stop
it, close the black window.

**Or:** double-click **`index.html`**. That works too.

**Mac or Linux:** open a terminal in this folder and type `sh start-shop.sh`.

The admin panel is at `admin/index.html`.

### Sample accounts

| | Email | Password |
|---|---|---|
| Customer | `demo@example.com` | `demo1234` |
| Admin panel | `admin@example.com` | `admin1234` |

These two are made for trying the shop out, and the sign-in pages offer them as a hint. Both stop
when you set `demoNotice: false`.
Your own admin account: [Guide](docs/CUSTOMIZE.md#shop-name-logo-and-contact-details).

### Test payment card

At the checkout, the card form is a sample. No money is taken.

| Card number | Result |
|---|---|
| `4242 4242 4242 4242` | Accepted |
| `4000 0000 0000 0002` | Declined |

Any future expiry date and any 3 digits as security code will do.

### Sample discount codes

`WELCOME10` (10% off), `SAVE25` (25 off orders over 200), `FREESHIP` (free delivery over 50).
Gift cards: `GIFT-50-DEMO`, `GIFT-100-DEMO`.

---

## Make it yours in 10 minutes

Each step is one small edit in a text file. Open the file with Notepad or any text editor, change
the value, save, and refresh the browser.

| # | What | Where | How |
|---|---|---|---|
| 1 | Shop name, logo, contact details | `config/store.config.js` → `store` | [Guide](docs/CUSTOMIZE.md#shop-name-logo-and-contact-details) |
| 2 | Colours and fonts | `config/store.config.js` → `theme` | [Guide](docs/CUSTOMIZE.md#colours-and-fonts) |
| 3 | Products | `data/products.js` | [Guide](docs/CUSTOMIZE.md#products) |
| 4 | Delivery prices | `config/store.config.js` → `shipping` | [Guide](docs/CUSTOMIZE.md#delivery) |
| 5 | Currency and tax | `config/store.config.js` → `currency`, `tax` | [Guide](docs/CUSTOMIZE.md#prices-currencies-and-tax) |
| 6 | Menu, notice bar, footer | `config/store.config.js` → `nav`, `announcements`, `footer` | [Guide](docs/CUSTOMIZE.md#menus-notice-bar-and-footer) |

Prefer clicking to typing? Open the admin panel, go to **Customizer**, change things with a live
preview, then press **Download store.config.js** and put that file in the `config` folder.
See [The admin panel, and saving for everyone](docs/CUSTOMIZE.md#the-admin-panel-and-saving-for-everyone).

Afterwards, check your work:

```
node tools/check.mjs
```

It lists anything that is broken, with the file and the line. (This needs the free program Node.js.
The shop itself does not.)

---

## The guides

| Guide | Read it when |
|---|---|
| [docs/CUSTOMIZE.md](docs/CUSTOMIZE.md) | You want to change anything: name, colours, products, prices, delivery, discount codes, menus, texts, languages |
| [docs/GOING-LIVE.md](docs/GOING-LIVE.md) | You want real customers: hosting, receiving orders, payments, accounts, legal texts, final checklist |
| [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) | Something does not work |
| [docs/PAGES.md](docs/PAGES.md) | You want to know what each page does, or add a page |
| [docs/DATA.md](docs/DATA.md) | You want the exact fields of a product, category, article or order |
| [docs/LIBRARIES.md](docs/LIBRARIES.md) | You (or a developer) want to reuse the building blocks, here or in another project |
| [emails/README.md](emails/README.md) | You want to use the email templates |
| [docs/CONTRACT.md](docs/CONTRACT.md) | For developers: the rules all code in this folder follows |

---

## What is in the folder

```
index.html, shop.html, ...     the pages of the shop
admin/                         the admin panel
emails/                        ready-made email templates

config/store.config.js         ALL shop settings   <- you edit this one most
config/themes.js               the colour themes
data/products.js               the products         <- and this one
data/categories.js             the categories
data/content.js                reviews, articles, FAQ, stores, team
data/i18n.js                   translations

assets/                        logo, favicon, your product photos
css/                           how everything looks
js/lib/                        the building blocks (cart, checkout, search ...)
js/pages/                      one small script per page
js/admin/                      the admin panel's own code
js/boot.js                     loads everything; one line in each page points to it

docs/                          the guides
tools/                         helper programs (health check, tests, local server, sitemap)

start-shop.cmd, start-shop.sh  start the shop on your computer
robots.txt, sitemap.xml        for search engines
manifest.webmanifest           name and colour when added to a phone's home screen
.htaccess                      settings for web hosts that run Apache
```

As the owner you normally only touch `config/`, `data/` and `assets/`, and the wording inside a few
`.html` pages.

---

## All pages

**Shopping**

| Page | File |
|---|---|
| Home | `index.html` |
| All products, categories, search results | `shop.html` |
| One product | `product.html` |
| Brands | `brands.html` |
| Cart | `cart.html` |
| Checkout | `checkout.html` |
| Thank you / order confirmed | `order-confirmation.html` |
| Wishlist | `wishlist.html` |
| Compare products | `compare.html` |
| Gift cards | `gift-cards.html` |

**Customer**

| Page | File |
|---|---|
| Sign in | `login.html` |
| Create an account | `register.html` |
| Reset password | `forgot-password.html` |
| Account (orders, addresses, profile) | `account.html` |
| One order | `order.html` |
| Printable invoice | `invoice.html` |
| Track an order | `track-order.html` |

**Information**

| Page | File |
|---|---|
| About | `about.html` |
| Contact | `contact.html` |
| Questions and answers | `faq.html` |
| Delivery and returns | `shipping-returns.html` |
| Care guide | `care-guide.html` |
| Stores | `stores.html` |
| Careers | `careers.html` |
| Journal (blog) and one article | `blog.html`, `blog-post.html` |
| Privacy policy, Terms | `privacy.html`, `terms.html` |
| Site map | `sitemap.html` |

**Other**

| Page | File |
|---|---|
| Page not found | `404.html` |
| "Back soon" page | `maintenance.html` |
| Style guide: every button, form and card on one page | `styleguide.html` |
| Admin: dashboard, products, orders, customers, discounts, customizer, data & backup | `admin/` |
| Email templates and their preview page | `emails/` |

Details for each page: [docs/PAGES.md](docs/PAGES.md).

---

## What is included

- Product lists with filters, sorting, search with suggestions, quick view
- Product pages with photos or drawn pictures, colours, sizes, reviews, related products
- Cart with saved-for-later, discount codes, gift cards, delivery choice, tax
- Checkout in steps, guest checkout, four payment choices (card and PayPal are samples)
- Accounts with order history, address book, reorder, printable invoices
- Wishlist, compare, recently viewed
- Five colour themes, light and dark mode, your own colours and fonts
- Several currencies and languages, including right-to-left
- Admin panel: products (with spreadsheet import and export), orders, customers, discounts,
  customizer with live preview, backup and restore
- Ten email templates
- Works on phones, tablets and computers; usable with a keyboard and with screen readers
- 25 reusable building blocks in `js/lib/`, each documented in [docs/LIBRARIES.md](docs/LIBRARIES.md)

## Honest limits

This is a starter, not a hosted shop service. Out of the box:

- **Orders do not reach you.** They are saved in the customer's browser. You connect a way to
  receive them: a WhatsApp or email button (2 minutes), a form service (about an hour), or your own
  server.
- **No real payments.** The card and PayPal choices are samples. Cash on delivery and bank transfer
  are fine as they are.
- **Accounts are a sample and not secure.** They exist only in the browser where they were made,
  and the built-in password scrambling is sample-grade: fine for trying things out, not for real
  customers.
- **Stock does not update for everyone** when something sells.
- **No emails are sent.**
- **The legal pages are sample text**, not legal advice.

Three smaller ones:

- **Translations cover the shop's own words** (1,875 phrases each in Spanish, French and Urdu).
  Your products, articles and page texts stay as you wrote them, and about 130 long help texts in
  the admin panel stay English on purpose.
- **Amounts typed into a sentence are not converted.** The description of a discount code and the
  notice-bar lines are plain text. `'$25 off'` stays `$25 off` in every currency; you write those
  texts by hand.
- **Light or dark is remembered per website address** (under the fixed name `shop-theme-mode`).
  Two copies of the shop on one address share that choice.

All of this is explained, with the steps to fix each point, in
[docs/GOING-LIVE.md](docs/GOING-LIVE.md). Read it before you take a real order.

---

## The helper tools

These need the free program Node.js. Run them in this folder.

| Command | What it does |
|---|---|
| `node tools/check.mjs` | Health check. Finds typing mistakes, broken links, missing files, problems in your settings and products |
| `node tools/test.mjs` | Tests the building blocks in `js/lib/`. Only needed after changing files in that folder |
| `node tools/serve.mjs` | Starts the shop at `http://127.0.0.1:8080` |
| `node tools/make-sitemap.mjs` | Writes `sitemap.xml` (the list of pages for search engines). Run it after setting your web address |

## Where to get help

1. [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) covers the common problems.
2. Run `node tools/check.mjs` and read the lines marked FAIL.
3. Press F12 in the browser and look at the "Console" tab for red lines.
4. If you ask a developer or an AI assistant for help, give them this folder and point them to
   `docs/CONTRACT.md` and `docs/LIBRARIES.md`. Tell them what you changed last, and include the
   output of the health check.

## Licence

See [LICENSE.txt](LICENSE.txt). Changes between versions: [CHANGELOG.md](CHANGELOG.md).

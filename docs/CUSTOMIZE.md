# Make the shop yours

Every change on this page follows the same four steps:

1. **Open** the file named in the section (with Notepad, or any text editor).
2. **Find** the line shown.
3. **Change** the value.
4. **Save**, then **refresh** the shop in your browser (press F5).

There is nothing to install and nothing to "build".

If something looks broken after a change, undo your last edit, or read
[TROUBLESHOOTING.md](TROUBLESHOOTING.md). The command `node tools/check.mjs` finds most typing
mistakes and tells you the file and the line.

## Contents

1. [Two ways to change things](#two-ways-to-change-things)
2. [The admin panel, and saving for everyone](#the-admin-panel-and-saving-for-everyone)
3. [Shop name, logo and contact details](#shop-name-logo-and-contact-details)
4. [Colours and fonts](#colours-and-fonts)
5. [Products](#products) - [by hand](#products-by-hand), [in the admin panel](#products-in-the-admin-panel), [with a spreadsheet](#products-with-a-spreadsheet-csv)
6. [Real product photos](#real-product-photos)
7. [Categories](#categories)
8. [Prices, currencies and tax](#prices-currencies-and-tax)
9. [Delivery](#delivery)
10. [Payment choices](#payment-choices)
11. [Discount codes and gift cards](#discount-codes-and-gift-cards)
12. [Menus, notice bar and footer](#menus-notice-bar-and-footer)
13. [Switch features on and off](#switch-features-on-and-off)
14. [Home page wording](#home-page-wording)
15. [Help pages: FAQ, policies, about](#help-pages-faq-policies-about)
16. [Languages](#languages)
17. [Blog (journal)](#blog-journal)
18. [Email templates](#email-templates)
19. [Smaller settings](#smaller-settings)

---

## Two ways to change things

| | Edit the files | Use the admin panel |
|---|---|---|
| How | Open a file, change it, save | Open `admin/index.html`, click and type |
| Who sees the change | Everyone, once the file is on your web host | **Only you, in this browser**, until you download the new file and put it in the shop folder |
| Good for | Final changes | Trying things out with a live preview |

Almost all settings live in one file: **`config/store.config.js`**. Products and texts live in the
**`data/`** folder.

A few words you will meet:

- **Text** goes between quotes: `name: 'My Shop'`.
- **Numbers** have no quotes: `price: 49`.
- **On / off** is written `true` / `false`.
- Every line in a list ends with a **comma**, except the last one.
- An apostrophe inside text is written `\'`: `'Anna\'s Shop'`.

---

## The admin panel, and saving for everyone

1. Open `admin/index.html`. (If you started the shop with `start-shop.cmd`, the admin address is
   shown in its window: `http://127.0.0.1:8080/admin/`.)
2. Sign in with the sample admin account: **admin@example.com** / **admin1234**.
   (Your own admin account: see `adminEmail` in the next section.)
3. Use the pages in the side menu:

| Page | What you do there |
|---|---|
| Dashboard | See orders and what sells |
| Products | Add, edit, copy, delete products. Import and export a spreadsheet |
| Orders | See orders, change their status, print invoices |
| Customers | Accounts, newsletter sign-ups, contact messages, reviews |
| Discounts | Discount codes and gift cards |
| Customizer | Name, colours, fonts, currencies, tax, delivery, payments, features, menus - with a live preview |
| Data & backup | Download everything, restore a backup, reset, and a going-live checklist |

**Important.** The admin panel saves your changes in your own browser. Your visitors do not see them
yet. To make them permanent:

- Settings (Customizer, Discounts): click **Download store.config.js**, then put that file in the
  `config` folder, replacing the old one.
- Products: click **Download products.js**, then put that file in the `data` folder, replacing the
  old one.
- Then upload the changed files to your web host.

The admin panel is not a locked back office. Anyone who opens the page and knows the sample password
can use it, but they can only change what **their own** browser shows. Before going live, read
[GOING-LIVE.md](GOING-LIVE.md#4-accounts-and-passwords).

---

## Shop name, logo and contact details

**Open** `config/store.config.js`. **Find** the block that starts with `store: {`.

```js
store: {
  name: 'Nook & Co.',
  tagline: 'Considered furniture and homeware for everyday living',
  logoText: 'Nook & Co.',
  logoImage: '',
  email: 'hello@example.com',
  phone: '+1 (555) 010-2030',
  address: '12 Sample Street, Demo City, DC 10001',
  hours: 'Mon-Sat 9:00-18:00',
  foundedYear: 2018,
  orderPrefix: 'NK',
  // adminEmail: 'you@yourshop.com',
  demoNotice: true
},
```

A line that starts with `//` is switched off: the shop does not read it.

**Change** the text between the quotes:

| Line | What it is |
|---|---|
| `name` | Your shop name. Shown in the header, the footer, emails and page titles |
| `tagline` | One sentence about the shop |
| `logoText` | The logo, as text |
| `logoImage` | A logo picture instead of text. Put the file in `assets/` and write, for example, `'assets/logo.svg'`. Leave `''` to keep the text |
| `email`, `phone`, `address`, `hours` | Shown on the contact page and in the footer |
| `foundedYear` | Used on the about page |
| `orderPrefix` | The letters in front of order numbers: `'NK'` gives `NK-10001` |
| `demoNotice` | `true` shows "this is a sample shop" notes and the test-card hint, and makes the two sample accounts. Set `false` when you go live |
| `adminEmail` | The account with this email is the admin. The line is switched off at first (it starts with `//`); while it is off the admin is `admin@example.com` |

**Your own admin account.** **Find** the line `// adminEmail:` in the `store` block. Remove the two
slashes `//` at its start and write your own email address, so that it reads like this (if your
file has no such line, add it yourself):

```js
  orderPrefix: 'NK',
  adminEmail: 'you@yourshop.com',
  demoNotice: true
```

Mind the comma at the end of the line.

What happens next depends on `demoNotice`:

- **While `demoNotice` is `true`** (you are still trying things out): the sample admin account now
  uses your email. In a browser that has not opened the shop before, sign in with your email and
  the password `admin1234`. Then change the password on the account page (Profile). In a browser
  that already opened the shop, the old sample accounts are still there: empty them first with
  Admin › Data & backup › Empty one area › **Customer accounts**, then refresh.
- **Once `demoNotice` is `false`** (you are live): nothing is made for you. Open `register.html` and
  create an account with exactly that email and a password of your own. That account opens the
  admin panel.

**`demoNotice: false` also stops the sample accounts.** No `demo@example.com` or sample admin
account is made in a new visitor's browser any more, and the login page no longer offers the sample
logins. A browser that already has them keeps them until its accounts are emptied (Admin › Data &
backup › Empty one area › **Customer accounts**) or its data is cleared.

Remember what these accounts are: they live in one browser and are not secure. See
[GOING-LIVE.md](GOING-LIVE.md#4-accounts-and-passwords).

The browser tab follows by itself: every tab title ends with your shop name, because the line
`seo: { titleTemplate: '%s | {store}' ...` uses `{store}`, which stands for `name` above. You only
edit that line if you want a different pattern (see [Smaller settings](#smaller-settings)).

Change the shop's wording in two more places in the same file:

- `seo: { ... description: '...'` → the sentence search engines show under your shop's name.
- `footer: { ... note: 'Sample store for demonstration ...'` → the small line at the bottom of every page.

The small picture on the browser tab is `assets/favicon.svg`. Replace that file with your own
(keep the name).

The name shown when someone adds the shop to a phone's home screen is in `manifest.webmanifest`.

---

## Colours and fonts

### Pick a ready-made theme

**Open** `config/store.config.js`. **Find** `theme: {`.

```js
theme: {
  preset: 'terracotta',
  mode: 'auto',
```

**Change** `preset` to one of: `terracotta` (warm), `ocean` (cool blue), `forest` (green),
`mono` (black and white, square corners), `berry` (pink-purple, round corners).

`mode` is `'light'`, `'dark'` or `'auto'` (follows the visitor's phone or computer).

Visitors can switch between light and dark with the sun/moon button in the header. To take that
button away, set `darkMode: false` under `features` (see
[Switch features on and off](#switch-features-on-and-off)). The shop is then always light. The one
exception: `darkMode: false` together with `mode: 'dark'` gives a shop that is always dark.

### Change single colours

In the same block:

```js
overrides: {
  colors: { primary: '#0a66c2' },
  darkColors: {},
  radius: '4px',
  fontDisplay: 'Georgia, serif',
  fontBody: 'Arial, sans-serif'
}
```

| Line | What it does |
|---|---|
| `colors` | Colours for the light look. `primary` is the colour of buttons and links; `accent` is the second colour |
| `darkColors` | The same for the dark look. Leave `{}` and the shop works out matching dark colours |
| `radius` | How round the corners are. `'0px'` is square, `'16px'` is very round |
| `fontDisplay` | The font of headings |
| `fontBody` | The font of normal text |

Write `null` (or `{}` for the two colour lines) to go back to the theme's own value.

A colour is written as a "hex code" such as `#0a66c2`. Any colour picker on the web gives you one.

All colour names you can use: `bg` (page background), `surface` (cards), `surface-2`, `ink` (text),
`ink-2` (softer text), `muted`, `line` (borders), `primary`, `primary-ink` (text on a primary
button), `primary-hover`, `primary-soft`, `accent`, `accent-ink`, `accent-soft`.

If you only set `primary`, the shop works out the hover colour, the soft colour and the text colour
on buttons by itself.

**Keep text easy to read.** Text needs enough contrast with its background: at least 4.5 to 1.
("Contrast" is how different two colours are; white on black is 21 to 1.) This matters most for
`ink`, `ink-2`, `muted`, and `primary` / `accent` when they are used for links or buttons. The
ready-made themes all pass. When you choose your own colour, test it: search the web for "contrast
checker", type in the text colour and the background colour, and look for "AA: pass".

Fonts: the shop uses fonts that are already on every phone and computer, so nothing is downloaded.
Write a list; the first one the device has is used: `'Georgia, "Times New Roman", serif'`.

### Make your own theme

**Open** `config/themes.js`. Copy a whole block (from `terracotta: {` to its closing `},`), paste it
below, rename it (for example `mybrand: {`), and change the colours. Then set `preset: 'mybrand'`.

### The easy way

Admin › Customizer has colour pickers, font choices and a live preview. When you are happy, click
**Download store.config.js** and put the file in the `config` folder.

---

## Products

### Products by hand

**Open** `data/products.js`. The top of the file explains every field. So does
[DATA.md](DATA.md#product).

**To change a product:** search for its name, then edit the text between the quotes or the numbers.

**To add a product:** copy a whole block, from `{` to `},`. Paste it after the last product. Then
give it a new `id`, `slug` and `sku`:

```js
{
  id: 'p041', slug: 'linen-table-runner', sku: 'NK-0041',
  name: 'Linen table runner', brand: 'Weft & Co', category: 'dining',
  price: 34, compareAt: null,
  stock: 20,
  rating: 0, reviewCount: 0, sold: 0,
  createdAt: '2026-12-25', featured: false,
  tags: ['gift'],
  colors: [{ name: 'Natural', hex: '#d8ccb4' }],
  options: [],
  optionPrices: {},
  shape: 'throw',
  images: [],
  short: 'A washed linen runner for everyday tables.',
  description: 'Made from European flax.\n\nMachine washable.',
  features: ['100% linen', 'Machine washable'],
  specs: { Material: 'Linen', Dimensions: '45 x 180 cm' }
},
```

Rules:

- `id` and `slug` must be different for every product.
- `category` must be the `slug` of a category in `data/categories.js`.
- `price` is a plain number. No quotes, no currency sign.
- Every block ends with `},` except the very last one, which ends with `}`.

**To remove a product:** delete its whole block, from `{` to `},`.

**Sold out:** set `stock: 0`.

**On sale:** put the new price in `price` and the old price in `compareAt`. Not on sale:
`compareAt: null`.

**Sizes or other choices:**

```js
options: [{ name: 'Size', values: ['Small', 'Medium', 'Large'] }],
optionPrices: { 'Size:Large': 40 },
```

`'Size:Large': 40` means "Large costs 40 more".

### Products in the admin panel

1. Open `admin/products.html` and sign in.
2. Click **Add product**, or the **Edit** button (the pencil) next to a product.
3. Fill in the form and save.
4. When you are done, click **Download products.js** and put the file in the `data` folder,
   replacing the old one.

Until step 4, the changes exist only in your browser.

### Products with a spreadsheet (CSV)

Good when you have many products. "CSV" is a simple file format every spreadsheet program
(Excel, Google Sheets, LibreOffice) can open and save.

1. Open Admin › Products and click **Export CSV**. You get a file with all products.
2. Open it in your spreadsheet program. Change rows, or add rows at the bottom.
3. Save it as CSV again.
4. In Admin › Products click **Import CSV** and choose the file. The page tells you how many
   products were added and updated, and which rows had a problem.
5. Click **Download products.js** and put the file in the `data` folder.

The columns:

| Column | What to write |
|---|---|
| `id` | The product's id to **change** it. Leave empty to **add** a new product |
| `name` | Product name (needed for a new product) |
| `brand` | Brand name |
| `category` | The category's slug or its name |
| `price` | A number (needed for a new product) |
| `compareAt` | The old price. `0` ends a sale |
| `stock` | A whole number |
| `sku` | Your stock code |
| `short` | One-line summary |
| `description` | Long text |
| `tags` | Separated by `|` - for example `eco|gift` |
| `colors` | `Name:#code` separated by `|` - for example `Oat:#d9c9b0|Moss:#6f7d5c` |
| `shape` | One of the drawing names (`chair`, `lamp` ...) |
| `images` | Photo paths separated by `|` - for example `assets/products/a.jpg|assets/products/b.jpg` |

An example file with one new product:

```
id,name,brand,category,price,compareAt,stock,sku,short,description,tags,colors,shape,images
,Linen table runner,Weft & Co,dining,34,,20,NK-0041,A washed linen runner.,Made from European flax.,gift,Natural:#d8ccb4,throw,
```

Good to know:

- When you change a product, an **empty cell means "leave as it is"**.
- Write `-` in `tags`, `colors` or `images` to empty that list.
- If a cell contains a comma, the spreadsheet program puts quotes around it for you.
- Files with `;` between the columns (common in Europe) work too.
- A cell whose text starts with `=`, `+`, `-` or `@` is exported with a `'` in front, for example
  `'=Best seller`. Without it a spreadsheet program would try to run the text as a formula. Leave
  the `'` where it is; the import takes it off again.

---

## Real product photos

Without photos, each product shows a tidy drawing chosen by its `shape`. To use your own photos:

1. Make a folder `products` inside `assets` (so: `assets/products/`).
2. Put your photos in it. Use simple names without spaces: `oslo-1.jpg`, `oslo-2.jpg`.
3. **Open** `data/products.js`, **find** the product, and **change** its `images` line:

```js
images: ['assets/products/oslo-1.jpg', 'assets/products/oslo-2.jpg'],
```

The first photo is the main one. A product can have several.

Tips:

- Square photos look best (for example 1200 × 1200 pixels).
- Keep each file under about 300 KB so pages load fast. JPG or WebP are good formats.
- Write the name exactly like the file, including CAPITAL letters. `Oslo-1.JPG` and `oslo-1.jpg`
  are two different files on a web host.

The same works for the home page picture: in `js/pages/home.js`, set `image: 'assets/hero.jpg'` in
the `hero` block.

---

## Categories

**Open** `data/categories.js`.

```js
{
  slug: 'living-room',
  name: 'Living room',
  description: 'Sofas, armchairs, coffee tables and rugs for the room where everyone ends up.',
  shape: 'sofa',
  color: '#d9cbb3',
  featured: true
},
```

- **Rename:** change `name` and `description`. Leave `slug` alone.
- **Add:** copy a block, paste it, give it a new `slug` (lower-case, dashes, no spaces).
- **Remove:** delete the block. First move its products to another category, or delete them.
- `featured: true` shows the category on the home page.

Each product names its category by slug: `category: 'living-room'`.

---

## Prices, currencies and tax

**Open** `config/store.config.js`.

### Your main currency

**Find** `currency: {`.

```js
currency: {
  base: 'USD',
  default: 'USD',
  list: [
    { code: 'USD', symbol: '$',   rate: 1,    decimals: 2, position: 'before' },
    { code: 'EUR', symbol: '€',   rate: 0.92, decimals: 2, position: 'before' },
    ...
  ]
},
```

- `base` is the currency your prices in `data/products.js` are written in. Its `rate` must be `1`.
- `default` is the currency a new visitor sees first.
- Each line in `list` is one currency the visitor can choose.

| Part | Meaning |
|---|---|
| `code` | Three letters, e.g. `'GBP'` |
| `symbol` | What is shown, e.g. `'£'`. Add a space if you want one: `'Rs '` |
| `rate` | How many of this currency equal 1 of your base currency |
| `decimals` | `2` shows cents, `0` shows whole numbers |
| `position` | `'before'` ($10) or `'after'` (10 €) |

**To sell in one currency only:** keep one line in `list`, set `base` and `default` to it, and set
`multiCurrency: false` under `features`. With that switch off, everyone sees the `default`
currency, also a visitor who picked another one on an earlier visit.

**To change your main currency** (say, to euros): set `base: 'EUR'` and `default: 'EUR'`, give the
EUR line `rate: 1`, change the other rates so they are "per 1 euro", and write your product prices
in euros.

The rates are fixed numbers that you type. They do not follow the market. The customer is always
charged what your payment company charges, so keep the rates current or sell in one currency.

### Tax

**Find** `tax: {`.

```js
tax: {
  rate: 0.08,
  label: 'Tax',
  included: false
},
```

- `rate`: write 8% as `0.08`, 20% as `0.2`. No tax: `0`.
- `label`: the word shown, for example `'VAT'` or `'GST'`.
- `included`: `false` adds tax at checkout (common in the US). `true` means your prices already
  include tax (common in Europe); the checkout then only shows how much of the total is tax.

One tax rate applies to every product and every country. If you need different rates, you need a
server or a tax service: see [GOING-LIVE.md](GOING-LIVE.md#6-legal-texts-tax-and-cookies).

---

## Delivery

**Open** `config/store.config.js`. **Find** `shipping: {`.

```js
shipping: {
  freeThreshold: 150,
  methods: [
    { id: 'standard', name: 'Standard delivery', price: 9,  eta: '4-7 business days', freeOverThreshold: true },
    { id: 'express',  name: 'Express delivery',  price: 19, eta: '1-2 business days' },
    { id: 'pickup',   name: 'Store pickup',      price: 0,  eta: 'Ready in 24 hours' }
  ],
  countries: ['United States', 'Canada', 'United Kingdom']
},
```

| Line | Meaning |
|---|---|
| `freeThreshold` | Orders over this amount get free delivery. `0` = never free |
| `methods` | The delivery choices at checkout. One line each |
| `id` | A short name with no spaces. Must be different for every method |
| `name`, `eta` | What the customer reads |
| `price` | The cost. `0` is free |
| `freeOverThreshold: true` | This method becomes free over the threshold |
| `countries` | The countries in the address form |

- **Change a price:** change the number after `price:`.
- **Add a method:** copy a line, paste it, change `id`, `name`, `price`, `eta`.
- **Remove a method:** delete its line. Keep at least one.
- **No store pickup:** delete the `pickup` line. (A method with the id `pickup` asks for no address.)

The delivery and returns page and the FAQ read these numbers, so they always match.

### Returns

Right below, **find** `returns: {`.

```js
returns: {
  days: 30,
  text: '30-day easy returns',
  refundDays: 5,
  damageDays: 7
},
```

| Line | Meaning |
|---|---|
| `days` | How many days a customer has to send something back |
| `text` | The short line shown on product pages |
| `refundDays` | Working days until the money is back, after you received the return |
| `damageDays` | Days a customer has to report damage |

The FAQ and the delivery and returns page use these numbers. If you change `days`, also change the
matching line in `announcements` ("30-day easy returns") and the wording in `shipping-returns.html`.

---

## Payment choices

**Open** `config/store.config.js`. **Find** `payments: [`.

```js
payments: [
  { id: 'card',   name: 'Credit or debit card', note: 'Visa, Mastercard, Amex' },
  { id: 'paypal', name: 'PayPal',               note: 'You will be redirected' },
  { id: 'cod',    name: 'Cash on delivery',     note: 'Pay when it arrives', fee: 2 },
  { id: 'bank',   name: 'Bank transfer',        note: 'We email you the details' }
],
```

- **Remove a choice:** delete its line, or add `enabled: false` to it. It then disappears from the
  checkout and from the "We accept" list in the footer.
- **Extra fee:** `fee: 2` adds 2 to the order when that choice is picked.
- **Rename:** change `name` and `note`.

**The card and PayPal choices are samples. They take no money.** Cash on delivery and bank transfer
work as they are, because the money changes hands outside the website. To take real card payments,
read [GOING-LIVE.md](GOING-LIVE.md#3-payments).

---

## Discount codes and gift cards

**Open** `config/store.config.js`. **Find** `coupons: [`. (Or use Admin › Discounts.)

```js
coupons: [
  { code: 'WELCOME10', type: 'percent',  value: 10, minSubtotal: 0,   description: '10% off your first order' },
  { code: 'SAVE25',    type: 'fixed',    value: 25, minSubtotal: 200, description: '$25 off orders over $200' },
  { code: 'FREESHIP',  type: 'shipping', value: 0,  minSubtotal: 50,  description: 'Free standard delivery' }
],
```

| Part | Meaning |
|---|---|
| `code` | What the customer types. Capital or small letters both work |
| `type` | `'percent'` (a percentage off), `'fixed'` (an amount off) or `'shipping'` (free standard delivery) |
| `value` | The percentage or the amount. `0` for a shipping code |
| `minSubtotal` | The cart must be worth at least this much. `0` = no minimum |
| `description` | Shown to the customer when the code is applied |
| `expires` | Optional last day, as `'2027-01-31'`. The code still works on that whole day |
| `active: false` | Optional. Switches the code off without deleting it |

One code can be used per order.

Good to know:

- **The home page advertises a code** in its offer banner: the first code in the list that is
  switched on and not expired. When that code runs out, the banner moves on to the next one by
  itself.
- **`description` is plain text.** An amount you type in it (`'$25 off orders over $200'`) is shown
  exactly as typed. It is not changed for a visitor who looks at the shop in another currency. If
  you sell in several currencies, write it without a currency sign or say which currency you mean.
- **A free order.** When a code takes the whole price off and delivery costs nothing (store pickup,
  or free delivery), nothing is left to pay. The checkout then says "This order is free." and asks
  for no payment. The order is saved as paid, with "No payment needed" as its payment.

**Gift cards** are right below:

```js
giftCards: [
  { code: 'GIFT-50-DEMO',  balance: 50 },
  { code: 'GIFT-100-DEMO', balance: 100 }
],
```

A gift card is taken off the total last, after delivery and tax.

Two honest limits:

- These codes are written in a file that every visitor's browser downloads. Someone who knows where
  to look can read them. That is fine for public codes like `WELCOME10`. For secret or one-time
  codes you need a server.
- A gift card's remaining balance is remembered per browser. A real gift-card system needs a
  server too.

Before going live, delete the sample codes (`WELCOME10`, `SAVE25`, `FREESHIP`, `EXPIRED`,
`GIFT-50-DEMO`, `GIFT-100-DEMO`) or replace them with your own.

---

## Menus, notice bar and footer

**Open** `config/store.config.js`.

### Top menu

**Find** `nav: [`.

```js
nav: [
  { label: 'Shop',       href: 'shop.html', mega: true },
  { label: 'New in',     href: 'shop.html?filter=new' },
  { label: 'Sale',       href: 'shop.html?filter=sale', highlight: true },
  { label: 'About',      href: 'about.html' }
],
```

- `label` is the word shown. `href` is the page it opens.
- `mega: true` gives the entry a drop-down with all categories.
- `highlight: true` shows the entry in the accent colour.
- Add, remove or reorder lines as you like.

Useful links:

| Link | Opens |
|---|---|
| `shop.html` | All products |
| `shop.html?category=lighting` | One category (use the category's slug) |
| `shop.html?filter=new` | New products. Also `sale`, `bestsellers`, `featured` |
| `shop.html?brand=Fjord Studio` | One brand |
| `shop.html?q=oak` | Search results for "oak" |
| `product.html?id=oslo-lounge-chair` | One product (use its slug) |

### Notice bar (the thin bar at the very top)

**Find** `announcements: [`.

```js
announcements: [
  'Free standard delivery on orders over {freeThreshold}',
  'Use code WELCOME10 for 10% off your first order',
  '30-day easy returns'
],
```

One line per message; they rotate. `{freeThreshold}` is replaced by your free-delivery amount, in
the currency the visitor chose. Any other amount you type yourself (`'$10 off today'`) is plain
text: it is shown as typed and not changed to another currency.
To hide the bar: set `announcementBar: false` under `features`.

### Footer

**Find** `footer: {`. It has `columns` (each with a `title` and `links`) and a `note` (the small
line at the bottom).

```js
{ title: 'Help', links: [
  { label: 'Contact us', href: 'contact.html' },
  { label: 'FAQ', href: 'faq.html' }
]},
```

Add or remove link lines, or whole columns.

**The "Admin" link.** At the very bottom of every page is a small "Admin" link. The first line of
the `footer` block decides who sees it:

```js
footer: {
  showAdminLink: true,
```

The same block has the "Created by" line shown at the very bottom of every page:

```js
  credit: { name: 'Mustufa Shaikh', email: 'ghulammustufa63@gmail.com' },
```

Change the name and the email to your own, or delete the line and nothing is shown.

Back to the "Admin" link: write `false` and visitors no longer see the link. You still see it while you are signed in as the
admin, and you can always open `admin/index.html` yourself. Set it to `false` before you go live.

**Links must be normal addresses.** In menus, the footer and the social links, write a page of your
shop (`faq.html`), a full web address (`https://...`), `mailto:` or `tel:`. A link that starts with
`javascript:`, `data:` or `vbscript:` is never used: the shop prints `#` instead, because such
links can run code on your visitors' devices.

### Social links

**Find** `social: [`. Replace each `'#'` with the address of your page. Delete the lines you do not
use.

```js
{ name: 'Instagram', icon: 'instagram', href: 'https://www.instagram.com/yourshop' },
```

---

## Switch features on and off

**Open** `config/store.config.js`. **Find** `features: {`. Write `true` for on, `false` for off.

| Line | When `true` |
|---|---|
| `wishlist` | Heart buttons on products and the wishlist page |
| `compare` | "Compare" buttons, the compare bar and the compare page |
| `reviews` | Star ratings, reviews and the "write a review" form |
| `quickView` | The "quick view" pop-up on product cards |
| `darkMode` | The light/dark switch in the header. `false` = always light (always dark if `theme.mode` is `'dark'`) |
| `multiCurrency` | The currency chooser in the header. `false` = everyone sees the default currency, whatever they chose before |
| `multiLanguage` | The language chooser in the header. `false` = everyone sees the default language, whatever they chose before |
| `announcementBar` | The notice bar at the very top |
| `cookieBanner` | The cookie notice at the bottom |
| `newsletterPopup` | A one-time newsletter pop-up on the home page |
| `guestCheckout` | Customers can order without an account. `false` = they must log in first |
| `recentlyViewed` | "Recently viewed" rows |
| `stockBadges` | "Only 3 left" notes on products that are running low |
| `backToTop` | The "back to top" button |

---

## Home page wording

**Open** `js/pages/home.js`. **Find** `const HOME = {` near the top. Everything you may want to
change is in that list: headlines, button labels, links, how many products a row shows, the end date
of the sale countdown.

```js
hero: {
  eyebrow: 'New season',
  title: 'Make yourself at home',
  text: '{tagline}. Made to be used every day and kept for years.',
  primaryLabel: 'Shop new in',
  primaryHref: 'shop.html?filter=new',
  image: '',
```

- `{tagline}` and `{store}` are replaced by your tagline and shop name.
- `image: ''` shows the drawn picture. For your own photo: `image: 'assets/hero.jpg'`.

**To reorder or remove a band** of the home page: **open** `index.html`. Each band is one line:

```html
<section data-home="hero"></section>
<section data-home="trust"></section>
<section data-home="categories"></section>
```

Move a line up or down to reorder. Delete a line to remove that band.

Which products appear: "Bestsellers" follows the `sold` numbers, "Featured" shows products with
`featured: true`, "New" follows `createdAt`, "Sale" shows products with a `compareAt` price.

---

## Help pages: FAQ, policies, about

| Page | Where the words are |
|---|---|
| FAQ (`faq.html`) | `data/content.js`, the list `faqs` |
| Privacy policy (`privacy.html`) | In `privacy.html` itself |
| Terms (`terms.html`) | In `terms.html` itself |
| Delivery and returns (`shipping-returns.html`) | In the file itself. The price table comes from your delivery settings |
| Care guide (`care-guide.html`) | In the file itself |
| About (`about.html`) | The story is in the file. The team and quotes are in `data/content.js` (`team`, `testimonials`) |
| Contact (`contact.html`) | Contact details come from the `store` settings. The form is in the file |
| Stores (`stores.html`) | `data/content.js`, the list `stores` |
| Careers (`careers.html`) | `data/content.js`, the list `jobs` |

**To change a question in the FAQ:** open `data/content.js`, search for the question, and edit:

```js
{ group: 'Orders', q: 'How do I track my order?', a: 'Go to the Track your order page ...' },
```

`group` is the heading the question appears under.

**To edit a policy page:** open the `.html` file, find the paragraph between `<p>` and `</p>`, and
change the words. Leave the parts in `<angle brackets>` as they are.

The privacy policy and the terms are **sample texts**. They are not legal advice. Have them checked
for your country before you sell: see [GOING-LIVE.md](GOING-LIVE.md#6-legal-texts-tax-and-cookies).

**To remove a page you do not need** (say, Careers): delete its link from the `footer` in
`config/store.config.js`. You can then delete `careers.html` too. Run `node tools/check.mjs`
afterwards; it tells you if a link still points to the deleted page.

---

## Languages

Menus, buttons and messages can be shown in other languages. The shop comes with Spanish, French
and Urdu: 1,875 phrases each, in `data/i18n.js`.

What stays in English, on purpose:

- **Your own texts:** product names and descriptions, articles, the policy pages, and the body text
  of pages such as About or the care guide. They stay as you wrote them.
- **About 130 long help texts in the admin panel.** The admin panel is for you, not for customers.

**Short texts from your settings are translated when a translation exists.** This goes for category
names, the shop's `tagline`, the `description` of a discount code, `returns.text`, menu and footer
labels and the notice bar. The rule is simple: the shop looks up the exact English text in
`data/i18n.js`. If a line with exactly that text is there, the translation is shown. If not, your
English text is shown. So when you rename a category from "Living room" to "Lounge", add the new
text to each language yourself:

```js
es: {
  'Lounge': 'Salón',
```

### Add a language (example: German)

1. **Open** `config/store.config.js`. **Find** `languages: {`. **Add** a line to `list`:

```js
languages: {
  default: 'en',
  list: [
    { code: 'en', name: 'English' },
    { code: 'es', name: 'Español' },
    { code: 'de', name: 'Deutsch' }
  ]
},
```

2. **Open** `data/i18n.js`. Copy one whole language block, from `es: {` to its closing `},`. Paste
   it below. Rename `es` to `de`. Translate the **right** side of every line:

```js
de: {
  'Home': 'Startseite',
  'Add to cart': 'In den Warenkorb',
  'Only {n} left': 'Nur noch {n} übrig',
},
```

Rules:

- Do **not** change the left side. It must stay exactly as the English text.
- Keep words in `{curly brackets}` as they are. The shop fills them in.
- A line you leave out simply shows English.

### Right-to-left languages (Arabic, Urdu, Hebrew ...)

Add `rtl: true` to the language line. The whole layout then flips.

```js
{ code: 'ar', name: 'العربية', rtl: true }
```

### Other changes

- **Start in another language:** change `default: 'en'` to that language's code.
- **Remove a language:** delete its line from `list`.
- **One language only:** keep one line and set `multiLanguage: false` under `features`. With that
  switch off, everyone sees the `default` language, also a visitor who picked another one before.
- **Change an English word** (say "Cart" to "Basket"): add this block at the top of the list in
  `data/i18n.js`:

```js
en: { 'Cart': 'Basket' },
```

`node tools/check.mjs` warns you when a translation lost a `{placeholder}`.

---

## Blog (journal)

**Open** `data/content.js`. **Find** `window.SHOP_DATA.posts = [`.

To add an article, copy a whole block (from `{` to `},`), paste it at the top of the list, and change
it:

```js
{
  slug: 'choosing-a-rug',
  title: 'How to choose a rug that fits the room',
  excerpt: 'Three simple rules for size, colour and material.',
  date: '2026-12-25',
  author: 'Hannah Weiss',
  tags: ['How to'],
  readMinutes: 4,
  shape: 'rug',
  color: '#e3d6c2',
  body: [
    'The first paragraph.',
    { h: 'A heading' },
    'Another paragraph.',
    { list: ['First point', 'Second point'] },
    { quote: 'A highlighted sentence.' }
  ]
},
```

- `slug` is the name in the web address. Lower-case, dashes, unique.
- `body` is the article. Each piece ends with a comma, except the last.
- Newest articles are shown first, by `date`.

No blog? Remove the "Journal" lines from `nav` and `footer` in the config, and delete the line
`<section data-home="journal"></section>` from `index.html`.

---

## Email templates

The folder `emails/` holds ten ready-made emails (order confirmation, shipped, welcome, password
reset ...).

**The shop does not send emails by itself.** A website without a server cannot. The templates are
for the email service or server you connect later.

- To look at them: open `emails/index.html` in your browser.
- To change the wording: open the `.html` file of the email and edit the text.
- Words in `{{double_curly_braces}}`, such as `{{customer_name}}`, are filled in by your email
  service. Leave them as they are.
- The colours are written inside each file. To change one, use "Find and replace" in your editor
  (for example replace `#b4532a` with your own colour).

The full guide is `emails/README.md`.

---

## Smaller settings

All in `config/store.config.js`.

**Catalogue.** Find `catalog: {`.

| Line | Meaning |
|---|---|
| `perPage: 12` | Products per page on the shop page |
| `lowStockThreshold: 5` | "Only N left" shows at this stock or below |
| `newWithinDays: 45` | Products added in the last N days get a "New" badge |
| `maxCompare: 4` | How many products can be compared at once |
| `defaultSort: 'featured'` | First sort order: `featured`, `newest`, `price-asc`, `price-desc`, `rating`, `bestselling`, `name` |

**Search engines.** Find `seo: {`.

| Line | Meaning |
|---|---|
| `titleTemplate: '%s | {store}'` | The browser-tab title. `%s` is replaced by the page name and `{store}` by your shop name (`store.name`), so renaming the shop renames every tab. You can also type fixed words: `'%s - Handmade rugs'` |
| `description` | The short text search engines show under your shop's name |
| `siteUrl` | Your web address, e.g. `'https://www.yourshop.com'`. After changing it, run `node tools/make-sitemap.mjs` |

**Receive orders as a message.** Find `orderNotify: {`. Fill in your WhatsApp number (digits only,
with country code) or your email. The "thank you" page then shows a button that sends you the order.
See [GOING-LIVE.md](GOING-LIVE.md#route-a-a-whatsapp-or-email-button-no-server).

```js
orderNotify: {
  whatsapp: '923001234567',
  email: 'orders@yourshop.com'
},
```

**A "back soon" page.** `maintenance.html` is a ready page to show while you work on the shop.
The notes at the top of that file explain how to use it.

**Do not change** `storagePrefix` once people use the shop: their carts and saved settings would
seem to disappear.

# The data

This page explains what is written in the data files, field by field.

"Data" means the things your shop is about: products, categories, reviews, articles, questions and
answers. They live in four plain text files in the `data/` folder. You edit them with any text
editor (Notepad works). Each file also starts with its own short guide.

| File | What is in it |
|---|---|
| `data/products.js` | Everything you sell |
| `data/categories.js` | The departments of the shop |
| `data/content.js` | Reviews, blog articles, FAQ, showrooms, customer quotes, team, jobs |
| `data/i18n.js` | Translations of buttons and menus |
| `config/store.config.js` | Your settings (name, prices of delivery, discount codes ...). See [CUSTOMIZE.md](CUSTOMIZE.md) |

- [Rules for writing in these files](#rules-for-writing-in-these-files)
- [Product](#product) · [Category](#category) · [Review](#review) · [Blog post](#blog-post) ·
  [FAQ entry](#faq-entry) · [Store](#store-showroom) · [Testimonial](#testimonial) ·
  [Team member](#team-member) · [Job](#job) · [Translations](#translations)
- Things the shop creates by itself: [Order](#order) · [Account](#account-user) · [Address](#address) ·
  [Cart line](#cart-line)
- [What is saved in the browser](#what-is-saved-in-the-browser)

---

## Rules for writing in these files

The files are lists of blocks. A block starts with `{` and ends with `}`. Inside are lines of the
form `name: value`.

```js
{
  name: 'Oslo lounge chair',     // text goes between quotes
  price: 249,                    // numbers have no quotes and no currency sign
  featured: true,                // true or false, no quotes
  compareAt: null,               // null means "nothing"
  tags: ['bestseller', 'eco']    // a list goes between [ and ]
},                               // a comma after every block, except the last one in a list
```

The four mistakes that happen most:

1. **A missing comma** between two lines or two blocks.
2. **An apostrophe inside text.** Write it as `\'`: `'the maker\'s mark'`.
3. **A missing quote** at the end of a text.
4. **A price in quotes** (`'249'`) or with a sign (`$249`). Write `249`.

After every edit: save, refresh the browser. If the page is empty or looks broken, run
`node tools/check.mjs` (see [TROUBLESHOOTING.md](TROUBLESHOOTING.md)). It names the file and the line.

---

## Product

File: `data/products.js`. One block per product.

| Field | Meaning | Example |
|---|---|---|
| `id` | A code only the shop uses. Unique. Never change or reuse it once orders exist | `'p001'` |
| `slug` | The name in the web address (`product.html?id=oslo-lounge-chair`). Lower-case letters, numbers and dashes. Unique | `'oslo-lounge-chair'` |
| `sku` | Your own stock code. Shown on the product page and on orders | `'NK-0001'` |
| `name` | The product name | `'Oslo lounge chair'` |
| `brand` | Maker or brand. Used for the brand filter and the Brands page | `'Fjord Studio'` |
| `category` | The `slug` of a category from `data/categories.js` | `'living-room'` |
| `price` | Selling price in your base currency | `249` |
| `compareAt` | The old price, shown crossed out. Must be higher than `price`. `null` when not on sale | `329` |
| `stock` | How many you have. `0` = sold out | `14` |
| `rating` | Average stars, 0 to 5 | `4.6` |
| `reviewCount` | How many reviews that average is based on | `128` |
| `sold` | How many were sold. Used by the "Bestselling" sort | `320` |
| `createdAt` | The day you added it, as `'YYYY-MM-DD'`. Recent products get a "New" badge | `'2026-06-18'` |
| `featured` | `true` = may appear in the "Featured" band on the home page | `true` |
| `tags` | Free labels. `'bestseller'` and `'eco'` show a badge. All tags help the search | `['bestseller', 'eco']` |
| `colors` | Colour choices, each with a name and a colour code. `[]` for none | `[{ name: 'Oat', hex: '#d9c9b0' }]` |
| `options` | Other choices, such as sizes. `[]` for none | `[{ name: 'Size', values: ['Small', 'Large'] }]` |
| `optionPrices` | Extra cost of a choice, written `'Option:Value': amount`. `{}` for none | `{ 'Size:Large': 40 }` |
| `shape` | Which drawing stands in for a photo (list below) | `'chair'` |
| `images` | Your photos. The first is the main picture. `[]` keeps the drawing | `['assets/products/oslo-1.jpg']` |
| `short` | One line shown on cards and under the name | `'A low, relaxed armchair ...'` |
| `description` | The long text. Write `\n\n` to start a new paragraph | |
| `features` | Bullet points | `['Solid oak frame', 'Zip-off covers']` |
| `specs` | The details table: label on the left, value on the right. A label with a space needs quotes | `{ Material: 'Oak', 'Seat height': '40 cm' }` |

Shapes: `chair`, `sofa`, `table`, `desk`, `bed`, `shelf`, `lamp`, `pendant`, `vase`, `plant`, `rug`,
`cushion`, `candle`, `mirror`, `clock`, `basket`, `mug`, `bowl`, `pan`, `board`, `stool`, `bench`,
`frame`, `throw`.

A complete product:

```js
{
  id: 'p001', slug: 'oslo-lounge-chair', sku: 'NK-0001',
  name: 'Oslo lounge chair', brand: 'Fjord Studio', category: 'living-room',
  price: 249, compareAt: 329,
  stock: 14,
  rating: 4.6, reviewCount: 128, sold: 320,
  createdAt: '2026-06-18', featured: true,
  tags: ['bestseller', 'eco', 'small-space'],
  colors: [{ name: 'Oat', hex: '#d9c9b0' }, { name: 'Moss', hex: '#6f7d5c' }, { name: 'Clay', hex: '#b9765a' }],
  options: [{ name: 'Size', values: ['Standard', 'Large'] }],
  optionPrices: { 'Size:Large': 40 },
  shape: 'chair',
  images: [],
  short: 'A low, relaxed armchair with a solid oak frame and a wool-blend seat.',
  description: 'The Oslo is the chair people end up sitting in.\n\nThe frame is solid oak from managed forests.',
  features: [
    'Solid oak frame from certified forests',
    'Zip-off cushion covers for easy cleaning'
  ],
  specs: { Material: 'Oak, wool blend, foam', Dimensions: '72 x 80 x 76 cm', 'Seat height': '40 cm', Warranty: '5 years' }
},
```

Only `name` and `price` are truly needed. A product with missing fields still works: the shop fills
in an id, a slug, stock `0` and empty lists. But give every product its own `id` and `slug`, so its
web address never changes.

---

## Category

File: `data/categories.js`.

| Field | Meaning | Example |
|---|---|---|
| `slug` | Short name used in web addresses and in each product's `category`. Unique, lower-case, dashes | `'living-room'` |
| `name` | The name visitors see | `'Living room'` |
| `description` | One sentence under the name | `'Sofas, armchairs, coffee tables and rugs.'` |
| `shape` | The drawing for the category card (same list as products) | `'sofa'` |
| `color` | Soft background colour behind the drawing | `'#d9cbb3'` |
| `featured` | `true` = show on the home page | `true` |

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

If you change a `slug`, change it on every product that uses it too.

---

## Review

File: `data/content.js`, list `reviews`. These are the starter reviews. Reviews that visitors write
are saved in their browser and shown together with these.

| Field | Meaning | Example |
|---|---|---|
| `id` | Unique code | `'r001'` |
| `productId` | The `id` of the product | `'p001'` |
| `name` | Who wrote it | `'Sam T.'` |
| `rating` | Stars, 1 to 5 | `5` |
| `title` | Headline | `'The chair everyone fights over'` |
| `body` | The text | |
| `date` | `'YYYY-MM-DD'` | `'2026-07-22'` |
| `verified` | `true` shows a "Verified buyer" mark | `true` |

```js
{ id: 'r001', productId: 'p001', name: 'Sam T.', rating: 5, title: 'The chair everyone fights over',
  body: 'It looks light but feels very solid.', date: '2026-07-22', verified: true },
```

The stars on a product card come from the product's own `rating` and `reviewCount`. When you write
out every review yourself, make those two numbers match.

Only show reviews that real customers wrote. Made-up reviews are against the law in many countries.

---

## Blog post

File: `data/content.js`, list `posts`. Shown on `blog.html` and `blog-post.html?slug=...`.

| Field | Meaning | Example |
|---|---|---|
| `slug` | Name in the web address. Unique, lower-case, dashes | `'how-to-light-a-room'` |
| `title` | Headline | |
| `excerpt` | One or two sentences for the list page | |
| `date` | `'YYYY-MM-DD'` | `'2026-12-08'` |
| `author` | Who wrote it | `'Tomas Brandt'` |
| `tags` | Labels | `['Lighting', 'How to']` |
| `readMinutes` | Reading time | `5` |
| `shape`, `color` | The drawing shown with the article | `'lamp'`, `'#e6d7ac'` |
| `body` | The article, one piece per line (see below) | |

Pieces of `body`:

```js
body: [
  'A paragraph of plain text.',
  { h: 'A heading' },
  { quote: 'A highlighted quote.' },
  { list: ['First point', 'Second point'] },
  'Another paragraph.'
]
```

---

## FAQ entry

File: `data/content.js`, list `faqs`. Shown on `faq.html`.

| Field | Meaning |
|---|---|
| `group` | The section heading. Entries with the same group appear together |
| `q` | The question |
| `a` | The answer |

```js
{ group: 'Delivery', q: 'How much is delivery?', a: 'Standard delivery costs {standardPrice}. It is free over {freeThreshold}.' },
```

Words in curly brackets are filled in from your settings, so the answers stay right when you change
a price: `{freeThreshold}`, `{standardPrice}`, `{standardEta}`, `{expressPrice}`, `{expressEta}`,
`{pickupEta}`, `{codFee}`, `{countries}`, `{returnDays}`, `{refundDays}`, `{damageDays}`,
`{storeName}`, `{email}`, `{phone}`, `{hours}`.

---

## Store (showroom)

File: `data/content.js`, list `stores`. Shown on `stores.html`.

| Field | Meaning | Example |
|---|---|---|
| `name` | Name of the shop | `'Demo City flagship'` |
| `address`, `city`, `country` | Where it is | |
| `phone`, `hours` | Contact and opening hours | |
| `mapX`, `mapY` | Where the pin sits on the drawn map: 0 to 100 from the left, 0 to 100 from the top | `62`, `36` |

No physical shop? Empty the list (`window.SHOP_DATA.stores = [];`) and remove the "Store locator"
link from the footer (see [CUSTOMIZE.md](CUSTOMIZE.md#menus-notice-bar-and-footer)).

## Testimonial

List `testimonials` (home and about pages): `name`, `role`, `quote`, `rating` (1 to 5).

```js
{ name: 'Marcus B.', role: 'Customer since 2022', quote: 'The delivery team carried our sofa up two flights of stairs.', rating: 5 },
```

## Team member

List `team` (about page): `name`, `role`, `bio`.

## Job

List `jobs` (careers page): `title`, `team`, `location`, `type`, `summary`. Use `[]` when you are not
hiring.

---

## Translations

File: `data/i18n.js`. One block per language. The left side is the English text exactly as the shop
writes it. The right side is the translation.

```js
window.SHOP_I18N = {
  es: {
    'Add to cart': 'Añadir al carrito',
    'Only {n} left': 'Solo quedan {n}'
  }
};
```

Keep words in `{curly brackets}` as they are. A missing line simply shows English. Details:
[CUSTOMIZE.md](CUSTOMIZE.md#languages).

The file comes with 1,875 phrases each for Spanish (`es`), French (`fr`) and Urdu (`ur`). Short
texts from your settings (a category name, the tagline, a discount code's description, the returns
line) are looked up here too: they are translated when a line with exactly that English text
exists. Product texts, articles, page body text and about 130 long admin help texts are not in the
file, on purpose.

---

## Order

Orders are made by the shop when a customer checks out. You do not write them by hand. You see them
in Admin › Orders, and your server receives exactly this shape (see [GOING-LIVE.md](GOING-LIVE.md)).

| Field | Meaning |
|---|---|
| `id` | Order number with your prefix, e.g. `'NK-10001'` |
| `number` | The number part, e.g. `10001` |
| `createdAt` | Date and time |
| `status` | `pending`, `paid`, `processing`, `shipped`, `delivered`, `cancelled` or `refunded` |
| `items` | The products: `[{id, name, sku, options, qty, unitPrice, lineTotal, shape, color, image}]` |
| `totals` | `{subtotal, discount, shipping, tax, fee, giftCard, total, itemCount, couponCode, taxIncluded, giftCardCode}` in the base currency |
| `contact` | `{name, email, phone}` |
| `shippingAddress`, `billingAddress` | Addresses (see below). `shippingAddress` is `null` for store pickup, even when an address was typed; `billingAddress` is then `null` too unless one was given |
| `shippingMethod` | `{id, name, eta}` |
| `payment` | `{method, label, last4, reference, brand}`. Never the full card number. `method` is an id from `payments` in the config, or `'giftcard'` (label `'Gift card'`, reference `GIFT-<number>`) when a gift card paid for the whole order, or `'none'` (label `'No payment needed'`, reference `FREE-<number>`) for a free order: a code took the whole price off and delivery cost nothing. Always show `label` |
| `notes` | What the customer wrote |
| `userId` | The account id, or `null` for a guest |
| `history` | `[{status, at, note}]` - every status change |
| `currency`, `currencyRate`, `baseCurrency` | The currency the customer was looking at, and its rate on that day. All amounts in the order are in `baseCurrency`. To show them the way the customer saw them: `Shop.money.format(amount, {code: order.currency, rate: order.currencyRate})` |
| `syncError` | Only on an order that could not be sent on to your server or your own code: the reason, as text. The order is saved in the customer's browser anyway |

```js
{
  id: 'NK-10001', number: 10001, createdAt: '2026-12-25T10:15:00.000Z', status: 'paid',
  items: [
    { id: 'p001', name: 'Oslo lounge chair', sku: 'NK-0001', options: { Color: 'Moss' }, qty: 1,
      unitPrice: 249, lineTotal: 249, shape: 'chair', color: '#6f7d5c', image: null }
  ],
  totals: { subtotal: 249, discount: 24.9, shipping: 0, tax: 17.93, fee: 0, giftCard: 0, total: 242.03,
            itemCount: 1, couponCode: 'WELCOME10', taxIncluded: false, giftCardCode: null },
  contact: { name: 'Ann Lee', email: 'ann@example.com', phone: '555 0101' },
  shippingAddress: { name: 'Ann Lee', line1: '1 High Street', line2: '', city: 'Town', region: 'NY',
                     postal: '12345', country: 'United States', phone: '555 0101' },
  billingAddress: { /* same fields */ },
  shippingMethod: { id: 'standard', name: 'Standard delivery', eta: '4-7 business days' },
  payment: { method: 'card', label: 'Credit or debit card', last4: '4242', reference: 'PAY-7K2M9Q', brand: 'Visa' },
  notes: '',
  userId: null,
  history: [{ status: 'pending', at: '2026-12-25T10:15:00.000Z', note: '' }, { status: 'paid', at: '2026-12-25T10:15:01.000Z', note: '' }],
  currency: 'USD', currencyRate: 1, baseCurrency: 'USD'
}
```

## Account (user)

`Shop.auth.user()` gives `{id, name, email, phone, createdAt}`. An account from your own server may
also carry `role: 'admin'`. Without a server, the admin is the account whose email is
`store.adminEmail` in the config (`admin@example.com` when that line is missing).

The sample accounts kept in the browser also hold a scrambled password. It is only there so the
sample shop can be tried out. It is not safe for real customers.

## Address

`{id, label, name, line1, line2, city, region, postal, country, phone, isDefault}`

`label` is a name such as "Home". Exactly one address is the default.

## Cart line

`Shop.cart.items()` gives `[{key, id, options, qty, product, unitPrice, compareAt, lineTotal,
maxQty, available}]`. In storage only `{key, id, options, qty}` is kept; prices are always read fresh
from the product, so a price change reaches carts at once.

---

## What is saved in the browser

The shop has no database. What a visitor does is saved in **their own browser** on **their own
device**. Another visitor, or the same visitor on another device, does not see it.

Every key starts with `shop:` (the `storagePrefix` setting).

| Key | What it holds |
|---|---|
| `shop:cart`, `shop:cart-saved`, `shop:cart-meta` | The cart, "saved for later", and the chosen code / gift card / delivery |
| `shop:wishlist`, `shop:compare`, `shop:recent` | Lists of product ids |
| `shop:orders` | Orders placed in this browser |
| `shop:users`, `shop:session`, `shop:addresses` | Sample accounts, who is logged in, address books |
| `shop:reviews` | Reviews written here |
| `shop:newsletter` | Newsletter sign-ups made here |
| `shop:messages` | Contact-form messages sent here |
| `shop:giftcards-used` | How much of each gift card was spent here |
| `shop:search-recent` | Recent searches |
| `shop:lang`, `shop:currency`, `shop:theme-mode` | Language, currency, light/dark |
| `shop:config-overrides` | Settings changed in Admin › Customizer |
| `shop:catalog` | Product changes made in Admin › Products |
| `shop:cookie-consent`, `shop:newsletter-popup-seen` | Notices already answered |
| `shop:analytics` | The last 200 visitor events |
| `shop-theme-mode` | A copy of light/dark, read before the page appears. This one name is fixed (it has no `shop:` in front), so two shops on the same web address share the light/dark choice |

Two things follow from this:

- **Changes made in the admin panel are only visible in your browser** until you export the file and
  replace the one in the shop folder. See [CUSTOMIZE.md](CUSTOMIZE.md#the-admin-panel-and-saving-for-everyone).
- **Saved settings win over the files.** If you edit `config/store.config.js` and nothing changes,
  an older change from the admin panel is probably still saved in your browser. Admin › Data & backup
  can reset it. See [TROUBLESHOOTING.md](TROUBLESHOOTING.md#i-changed-a-file-but-the-shop-looks-the-same).

To look at the storage yourself: press F12, open "Application" (Chrome, Edge) or "Storage" (Firefox),
then "Local Storage".

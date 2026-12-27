# Going live

This page is the honest version. It says what the starter can do by itself, what it cannot, and
what you need to add before real customers pay real money.

Read the first section even if you skip the rest.

## Contents

- [What works without a server, and what does not](#what-works-without-a-server-and-what-does-not)
- [1. Hosting: putting the shop on the internet](#1-hosting-putting-the-shop-on-the-internet)
- [2. Receiving orders](#2-receiving-orders)
  - [Route A: a WhatsApp or email button (no server)](#route-a-a-whatsapp-or-email-button-no-server)
  - [Route B: a form, webhook or spreadsheet service](#route-b-a-form-webhook-or-spreadsheet-service)
  - [Route C: your own server](#route-c-your-own-server)
- [3. Payments](#3-payments)
- [4. Accounts and passwords](#4-accounts-and-passwords)
- [5. Stock and product changes](#5-stock-and-product-changes)
- [6. Legal texts, tax and cookies](#6-legal-texts-tax-and-cookies)
- [7. Checklist before you open](#7-checklist-before-you-open)

---

## What works without a server, and what does not

The starter is a set of plain files. There is no database and no program running behind it.
A "server" is a computer on the internet that runs a program for your shop: it stores orders,
checks passwords, talks to the payment company. The starter does not have one.

So everything a visitor does is stored **in that visitor's own browser, on their own device**.

| | Out of the box |
|---|---|
| Browsing, search, filters, product pages | Works fully |
| Cart, wishlist, compare, recently viewed | Works. Stored on the visitor's device |
| Languages, currencies, light and dark | Works |
| Checkout form, totals, discount codes | Works |
| **Receiving the order** | **You do not receive it.** The order is saved in the customer's browser only. See [section 2](#2-receiving-orders) |
| **Card and PayPal payment** | **A sample. No money is taken.** See [section 3](#3-payments) |
| Cash on delivery, bank transfer | Fine as they are (the money moves outside the website), once you receive the order |
| **Accounts and passwords** | **Sample only, not secure.** An account exists only in the browser where it was made. See [section 4](#4-accounts-and-passwords) |
| Admin panel | Shows what is in **your** browser. It does not show other people's orders |
| Stock | Goes down in the customer's browser only. Your other customers do not see that. See [section 5](#5-stock-and-product-changes) |
| Emails | None are sent. The templates in `emails/` are for the service you connect |
| Contact form, newsletter sign-up, reviews | Saved in the visitor's browser only, until you connect them |

What that is good enough for, as it is:

- Trying the shop out and showing it to others.
- An online **catalogue**: people browse, then contact you.
- **"Order by WhatsApp or email"**: the customer fills the cart and the checkout, then sends you the
  finished order as a message with one tap (Route A). Many small shops run exactly like this.

For anything more, work through the sections below. You can do them one at a time.

Three smaller limits, so they do not surprise you later:

- **Light or dark is remembered per website address, not per shop.** The visitor's choice is saved
  under one fixed name (`shop-theme-mode`). If you run two copies of this shop on the same address
  (for example `yoursite.com/shop-a/` and `yoursite.com/shop-b/`), a visitor who picks "dark" in one
  gets dark in the other too. Carts, orders and accounts do not mix, as long as each copy has its
  own `storagePrefix` in the config.
- **Amounts you type into a sentence are not converted.** Prices, totals and the free-delivery
  amount follow the currency the visitor chose. The `description` of a discount code and the lines
  in `announcements` are plain text: `'$25 off orders over $200'` is shown exactly like that to
  everyone. You write those texts by hand.
- **The built-in password scrambling is sample-grade.** It keeps a password from being read at a
  glance. It is not what a real shop needs. See [section 4](#4-accounts-and-passwords).

---

## 1. Hosting: putting the shop on the internet

The shop is a "static site": a folder of files. Any web host can show it. No special software is
needed on the host.

**Where.** Any ordinary web hosting, or a static-site host. Search for "static website hosting";
several are free for small sites. If you already have hosting for another website, it will do.

**Steps.**

1. **Open** `config/store.config.js`. **Find** `siteUrl`. Write your real web address:

   ```js
   seo: {
     titleTemplate: '%s | {store}',
     description: 'One sentence about your shop.',
     siteUrl: 'https://www.yourshop.com'
   },
   ```

   Leave `titleTemplate` as it is: `{store}` stands for your shop name (`store.name`), so every
   browser tab already ends with it. Write your own sentence in `description`.

2. Make the list of pages for search engines. In the shop folder, run:

   ```
   node tools/make-sitemap.mjs
   ```

   It writes `sitemap.xml`. Run it again whenever you add products or pages.

3. **Open** `robots.txt`. In the last line, replace `www.example.com` with your address.

4. Run the health check and fix anything marked FAIL:

   ```
   node tools/check.mjs
   ```

5. Upload the **whole folder** to your host, keeping the folder structure. `index.html` must end up
   at the top level of your site.

   You do not need to upload `docs/`, `tools/`, `start-shop.cmd`, `start-shop.sh`, `README.md`,
   `CHANGELOG.md` and `LICENSE.txt`. They do no harm if you do.

6. Make sure the host uses **https** (the padlock in the address bar). Most hosts switch it on for
   free. Without it, browsers warn visitors, and passwords and orders travel unprotected.

7. The "page not found" page is `404.html`.
   - Many static hosts show it by themselves.
   - On hosts that run "Apache", the file `.htaccess` in the folder does it. Upload that file too.
     (Files that start with a dot are sometimes hidden on your computer; switch on "show hidden
     files" to see it.)
   - Otherwise, look for "custom error page" or "404 page" in your host's settings and choose
     `404.html`.

**Test it.** Open your address on a phone and on a computer. Click through: home, a category, a
product, the cart, the checkout. Type a wrong address (for example `/nothing.html`) and check that
your 404 page appears.

**The shop in a sub-folder** (for example `www.yoursite.com/shop/`) works too. Write the full
address, with the folder, in `siteUrl`, and in `.htaccess` change the 404 line to `/shop/404.html`.

---

## 2. Receiving orders

Three routes, from simplest to most complete. Pick one. You can move up later.

| | Route A: message button | Route B: form / webhook service | Route C: your own server |
|---|---|---|---|
| You need | Nothing | An account with a form, automation or spreadsheet service | A developer and a server |
| Order arrives | When the customer taps "send" | By itself | By itself |
| Online card payment | No | No (cash on delivery, bank transfer) | Yes |
| Effort | 2 minutes | About an hour | Days to weeks |

### Route A: a WhatsApp or email button (no server)

After the checkout, the "thank you" page shows a button: **Send this order on WhatsApp** or **Send
this order by email**. It opens the customer's WhatsApp or email app with the whole order already
written out (products, totals, address). The customer presses send. You reply to confirm.

**Open** `config/store.config.js`. **Find** `orderNotify`. **Fill in** one or both:

```js
orderNotify: {
  whatsapp: '923001234567',
  email: 'orders@yourshop.com'
},
```

- `whatsapp`: your number with the country code, digits only. No `+`, no spaces, no leading zero.
- `email`: the address orders should go to.

Then make the payment choices honest. In the same file, **find** `payments` and keep only what you
really offer, for example:

```js
payments: [
  { id: 'cod',  name: 'Cash on delivery', note: 'Pay when it arrives', fee: 2 },
  { id: 'bank', name: 'Bank transfer',    note: 'We send you the details after your order' }
],
```

Limits, said plainly:

- An order only reaches you if the customer taps the button and presses send. Some will forget.
  Say so clearly on the page ("Your order is complete once you have sent us the message").
- You keep track of orders yourself, in your messages or a notebook or a spreadsheet.
- Stock does not update for other customers (see section 5).

### Route B: a form, webhook or spreadsheet service

Many services give you a web address that accepts data and then emails it to you, adds a row to a
spreadsheet, or starts an automation. Such an address is often called a "webhook". Form services,
automation services and spreadsheet scripts all offer one.

You connect the shop to it with one small file.

**Step 1.** Get the web address from your service. It looks like
`https://something.example/abc123`.

**Step 2.** Create a new file `js/lib/my-backend.js` with exactly this content. Put your address in
the second line of code.

```js
/* ==========================================================================
   MY BACKEND  -  sends every new order (and contact message, and newsletter
   sign-up) to a web address of your form / automation / spreadsheet service.
   ========================================================================== */
(function () {
  'use strict';
  var Shop = window.Shop;

  /* Paste the addresses from your service here. Leave '' to keep that part in the browser only. */
  var ORDER_ADDRESS = 'https://something.example/your-order-address';
  var MESSAGE_ADDRESS = '';
  var NEWSLETTER_ADDRESS = '';

  /* Sends data to an address. Works with most services.
     The shop can tell whether the internet connection worked, not whether the service was happy,
     so send yourself a test order after setting this up. */
  function send(address, data) {
    return fetch(address, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify(data)
    });
  }

  /* A short, readable version of the order for an email or a spreadsheet row. */
  function orderRow(order) {
    var a = order.shippingAddress || {};
    return {
      order: order.id,
      date: order.createdAt,
      status: order.status,
      name: order.contact.name,
      email: order.contact.email,
      phone: order.contact.phone,
      items: order.items.map(function (item) {
        var choices = Object.keys(item.options || {}).map(function (k) { return k + ': ' + item.options[k]; }).join(', ');
        return item.qty + ' x ' + item.name + (choices ? ' (' + choices + ')' : '') + ' [' + item.sku + ']';
      }).join('; '),
      subtotal: order.totals.subtotal,
      discount: order.totals.discount,
      code: order.totals.couponCode || '',
      delivery: order.totals.shipping,
      tax: order.totals.tax,
      total: order.totals.total,
      currency: order.baseCurrency,
      deliveryMethod: order.shippingMethod.name,
      payment: order.payment.label,
      address: [a.name, a.line1, a.line2, a.city, a.region, a.postal, a.country].filter(Boolean).join(', '),
      notes: order.notes,
      text: Shop.orders.summaryText(order)
    };
  }

  if (ORDER_ADDRESS) {
    Shop.backend.on('order.place', function (order, saveInBrowser) {
      // 1. send it to you   2. then keep the customer's copy in their browser
      return send(ORDER_ADDRESS, orderRow(order)).then(function () {
        return saveInBrowser(order);
      });
    });
  }

  if (MESSAGE_ADDRESS) {
    Shop.backend.on('contact.send', function (message, saveInBrowser) {
      return send(MESSAGE_ADDRESS, message).then(function () { return saveInBrowser(message); });
    });
  }

  if (NEWSLETTER_ADDRESS) {
    Shop.backend.on('newsletter.subscribe', function (data, saveInBrowser) {
      return send(NEWSLETTER_ADDRESS, data).then(function () { return saveInBrowser(data); });
    });
  }
})();
```

**Step 3.** Tell the shop to load the file. **Open** `js/boot.js`. **Find** the list that starts
with `var LIBS = [`. **Add** `'my-backend'` right after `'backend'`:

```js
var LIBS = [
  'core', 'storage', 'backend', 'my-backend', 'i18n', 'money', 'icons', 'art', 'catalog', 'search', 'reviews',
```

**Step 4.** Save both files, refresh the shop, and place a test order with "Cash on delivery".
Check that it arrives at your service.

What happens when sending fails (no internet, wrong address): the customer still gets their
confirmation page, with a warning that asks them to contact you with the order number. In
Admin › Orders (in *their* browser) the order is marked as not sent. Nothing is lost on their side,
but you did not get it. So also fill in `orderNotify` from Route A; the button is a good safety net.

This holds whatever your code does. Once the payment is taken, an order is never refused or lost:
if your code fails, before or after it saved the customer's copy, the order is kept in their
browser with the mark "not sent" (`order.syncError`), the cart is emptied and the confirmation page
appears. The customer is never asked to order, or pay, a second time.

Three warnings:

- **Everything in the shop folder is public.** Anyone can read `my-backend.js`. Never put a
  password or a secret key in it. A webhook address is fine as long as it only *accepts* data.
- Because the address is public, strangers could send junk to it. Use a service with spam
  protection, and never ship goods on an unpaid order without checking it.
- **The prices in the order come from the customer's browser.** A dishonest person can change
  them. Always compare the total with your own price list before you ship. (With cash on delivery
  or bank transfer you set the amount to pay yourself, so this is easy.)

`node tools/check.mjs` allows `fetch` in files whose name starts with `my-`.

### Route C: your own server

For a developer. The shop can send every action to your own server ("API") as JSON.

**Open** `config/store.config.js`. **Find** `backend`:

```js
backend: {
  mode: 'rest',
  baseUrl: 'https://api.yourshop.com',
  headers: {},
  credentials: 'include',
  timeout: 15000,
  endpoints: {
    'order.place': '/orders',
    'order.cancel': '/orders/cancel',
    'auth.register': '/auth/register',
    'auth.login': '/auth/login',
    'auth.logout': '/auth/logout',
    'auth.reset': '/auth/reset',
    'auth.update': '/auth/profile',
    'auth.password': '/auth/password',
    'auth.addresses': '/auth/addresses',
    'auth.delete': '/auth/delete',
    'review.add': '/reviews',
    'newsletter.subscribe': '/newsletter',
    'contact.send': '/contact'
  }
},
```

How it works:

- With `mode: 'rest'`, each action listed in `endpoints` is sent as
  `POST baseUrl + path`, with the data as a JSON body.
- Headers sent: `Content-Type: application/json`, `Accept: application/json`, plus whatever you put
  in `headers`.
- `credentials: 'include'` sends cookies (for a cookie session). Leave the line out if you do not
  need it. `timeout` is in milliseconds (default 15000).
- An action you **leave out** of `endpoints` keeps working in the browser. So you can start with
  `'order.place'` only.
- The config already lists a path for every action, as shown above. Change the paths to the ones
  your server uses. `credentials` and `timeout` are optional lines you add yourself.
- **Delete the lines of actions your server does not handle.** With `mode: 'rest'`, every action
  that still has a path is sent to the server, and fails if nothing answers there.
- A path that is a full address (`'https://hooks.example/in'`) is used as it is.
- Your server must allow requests from the shop's address ("CORS") if it runs on another domain.

Answers:

- **Success:** any status 200-299 with a JSON body. An empty body counts as `{}`.
- **Failure:** any other status, with `{"message": "Text for the customer"}`. The text is shown to
  the visitor. (`{"error": "..."}` works too.) For the `auth.*` actions you may add
  `"code": "a_fixed_word"`; the shop hands it to the page as `result.code`, next to the text.
  Without one the code is `failed`, or `network` when the server was not reached.
- A 2xx answer of `{"ok": false, "message": "..."}` (or `"error"`) is also treated as "refused".

Every action, what the shop sends, and what it expects back:

| Action | The shop sends | Your server answers |
|---|---|---|
| `order.place` | The whole order. See [DATA.md](DATA.md#order). `id`, `number` and `status` are the browser's proposal | `{}` to accept it as it is, or `{"id": "A-5001", "number": 5001, "status": "processing", "createdAt": "..."}` to set your own values. The same fields inside `{"order": {...}}` work too |
| `order.cancel` | `{"id": "NK-10001", "email": "ann@example.com"}` | `{}`. An error answer stops the cancellation |
| `auth.register` | `{"name": "...", "email": "...", "password": "..."}` | `{"user": {"id": "...", "name": "...", "email": "...", "phone": "", "createdAt": "..."}, "token": "optional"}` |
| `auth.login` | `{"email": "...", "password": "..."}` | Same as `auth.register`. Add `"role": "admin"` to the user to open the admin panel for them |
| `auth.logout` | `{"token": "..."}` | Anything. The browser logs out whatever the answer is |
| `auth.reset` | `{"email": "..."}` | `{}` or `{"message": "Text to show"}`. Your server sends the reset email |
| `auth.update` | `{"id": "...", "name": "...", "email": "...", "phone": "..."}` | `{}` or `{"user": {...}}` with the saved values |
| `auth.password` | `{"id": "...", "current": "...", "next": "..."}` | `{}` |
| `auth.addresses` | `{"userId": "...", "addresses": [ ... ]}` - the full address book after every change | Ignored |
| `auth.delete` | `{"id": "...", "email": "...", "password": "..." or null, "token": "..." or null}` - the customer asked to delete their account. `password` is what they typed to confirm, or `null` when the page did not ask | `{}` when the account is deleted. `{"ok": false, "error": "Text to show", "code": "wrong_password"}` to refuse (`code` is optional). The browser then logs out and forgets the saved addresses; orders stay |
| `review.add` | `{"id", "productId", "name", "rating", "title", "body", "date", "verified"}` | `{}` or `{"review": {"id": "your id"}}` |
| `newsletter.subscribe` | `{"email": "..."}` | `{}` or `{"message": "Text to show"}` |
| `contact.send` | `{"ref", "date", "name", "email", "order", "topic", "topicLabel", "message", "consent"}` | `{}` or `{"ref": "your reference"}` |

Three things to know about the order your server receives:

- `payment.method` can be `"giftcard"`. That happens when a gift card paid for the whole order; no
  payment choice was made and no payment fee was charged. It is not one of the ids in `payments`.
  The reference is `GIFT-` plus the order number.
- `payment.method` can be `"none"` (label "No payment needed", reference `FREE-` plus the order
  number). That is a free order: a discount code took the whole price off and delivery cost
  nothing, so there was nothing to pay and no payment choice was asked for. The browser saves it as
  `paid`. Your server should check that the order really adds up to zero with **your** prices and
  codes before it sends anything out.
- `shippingAddress` is `null` for store pickup (a delivery method with the id `pickup`).

Things your server must do, because the browser cannot be trusted:

1. **Work out prices yourself.** Take the product ids, options and quantities from the order, and
   calculate the total from **your** price list, discount rules, delivery prices and tax. Reject or
   correct an order whose total does not match. Never charge the amount the browser sent.
2. **Check stock** and lower it on your side.
3. **Check discount codes and gift cards** on your side. The lists in the config file are public.
4. **Store passwords properly** (a slow, salted password hash such as bcrypt or argon2), limit
   login attempts, and send reset links by email. See section 4.
5. **Know who is asking.** The shop does not add the login token to requests by itself. Use a
   cookie session (`credentials: 'include'`), which is the simplest, or read the token with
   `Shop.auth.token()` in your own code.
6. Use **https** everywhere.

What the starter does not do, even in `rest` mode: it does not *load* products, orders or accounts
from your server. Products still come from `data/products.js`, and "My orders" shows the orders
kept in the customer's browser. Loading those from a server is extra development work; the places
to do it are `js/lib/catalog.js` and `js/lib/orders.js`.

You can mix routes: plug in code for one action with `Shop.backend.on(action, fn)` (it wins over
`rest`), and leave the rest to the server.

---

## 3. Payments

### What you have now

The "Credit or debit card" and "PayPal" choices at checkout are **samples**. They look real, they
check that a card number is well-formed, and then they simply say "paid". **No money moves.**

Sample card numbers: `4242 4242 4242 4242` is accepted. `4000 0000 0000 0002` is declined.

Until you connect a payment company, remove those two choices (see Route A above) and keep **cash on
delivery** and **bank transfer**. Those are honest: the customer pays you directly.

### The one rule: card numbers never touch your code

To take cards, you sign up with a payment company (a "payment provider"). They are licensed to
handle card data. You are not, and you do not want to be: the rules for storing or even *seeing*
card numbers (called PCI DSS) are strict and expensive.

So:

- **The payment company's own page or form collects the card.** Not a form of yours.
- Your shop never reads, sends or stores a card number, expiry date or security code.
- The only things your shop keeps are a **reference** from the payment company and, if they give it
  to you, the **last four digits**.

The sample card form in this starter exists so the checkout can be tried out. When you connect a
real provider, your provider code replaces it.

### You need a small server for payments

Every payment company needs two things that cannot be done safely in the browser:

1. **Starting the payment** with your *secret* key and the *real* amount (worked out by your
   server, see Route C).
2. **Hearing the result.** The payment company tells your server "this order is paid" (a "webhook").
   That message is the only proof of payment. A browser landing on a "thank you" page is not proof.

So real card payments mean Route C, or a shop platform that includes it.

### How to plug in a provider (hosted payment page)

"Hosted checkout" means: the customer is sent to the payment company's own page, pays there, and
comes back. It is the simplest and safest kind.

The flow in this starter:

1. The customer presses "Place order". Your provider code asks **your server** to start a payment.
2. The order is saved as `pending` and the customer lands on `order-confirmation.html`.
3. From there they are sent straight on to the payment page.
4. After paying, the payment company sends them back to `order-confirmation.html?id=...`, and tells
   your server that the order is paid.

Create a file `js/my-payments.js`:

```js
/* ==========================================================================
   MY PAYMENTS  -  sends the customer to the payment company's own page.
   No card details are typed into, read by or stored by this shop.
   ========================================================================== */
(function () {
  'use strict';
  var Shop = window.Shop;
  var START_ADDRESS = 'https://api.yourshop.com/pay/start';   // on YOUR server
  var WAITING = 'pay-redirect';                                // remembered only in this browser tab

  /* 1. On the checkout page: replace the sample card form. */
  Shop.payments.register('card', {
    label: 'Credit or debit card',

    // What the customer sees under the choice. No card fields.
    mount: function (box) {
      box.innerHTML = '<p class="form-hint">After you place the order you pay on the secure page of our payment partner.</p>';
    },

    validate: function () { return { ok: true }; },

    pay: function (order) {
      // Ask YOUR server to start a payment. Send what was ordered, not a price:
      // the server works out the amount from its own price list.
      return fetch(START_ADDRESS, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: order.id,
          email: order.contact.email,
          currency: order.baseCurrency,
          items: order.items.map(function (i) { return { id: i.id, qty: i.qty, options: i.options }; }),
          shippingMethod: order.shippingMethod.id,
          couponCode: order.totals.couponCode
        })
      })
        .then(function (answer) {
          if (!answer.ok) throw new Error('The payment could not be started. Please try again.');
          return answer.json();
        })
        .then(function (started) {
          // Your server answers { reference: '...', url: 'https://the-payment-page...' }
          sessionStorage.setItem(WAITING, JSON.stringify({ id: order.id, url: started.url }));
          // paid: false = "not paid yet": the order is saved as pending.
          return { ok: true, reference: started.reference, paid: false };
        })
        .catch(function (err) {
          return { ok: false, message: err.message };   // the cart is kept, nothing is saved
        });
    }
  });

  /* 2. On the confirmation page: send the customer on to the payment page, once. */
  Shop.ready(function () {
    if (Shop.page !== 'order-confirmation') return;
    var waiting = null;
    try { waiting = JSON.parse(sessionStorage.getItem(WAITING)); } catch (e) { waiting = null; }
    if (!waiting || waiting.id !== Shop.util.param('id')) return;
    sessionStorage.removeItem(WAITING);
    window.location.replace(waiting.url);
  });
})();
```

Then load it on the two pages that need it:

- **Open** `checkout.html`. **Find** the line with `js/boot.js`. **Add** `data-extra`:

  ```html
  <script src="js/boot.js" data-page="checkout" data-extra="js/my-payments.js"></script>
  ```

- **Open** `order-confirmation.html` and do the same:

  ```html
  <script src="js/boot.js" data-page="order-confirmation" data-extra="js/my-payments.js"></script>
  ```

On your server (your developer's part):

- `/pay/start` works out the amount, creates the payment with the provider's secret key, sets the
  return address to `https://www.yourshop.com/order-confirmation.html?id=<orderId>`, and answers
  `{reference, url}`.
- The provider's webhook marks the order as paid in **your** records. Ship only when your records
  say "paid". The status in the customer's browser is just their receipt.

Some payment companies offer a form that sits inside your page instead of a separate page. That
works too: in `mount` you let *their* script draw *their* fields into `box`, in `pay` you ask their
script to confirm the payment, and you return `{ok: true, reference: '...', last4: '...'}`. The rule
stays the same: their fields, their script, never your own inputs.

To add another choice (for example a local wallet), add a line to `payments` in the config and
register a provider with the same `id`.

### Keep cash on delivery and bank transfer

They need no payment company. They are already built in and save the order as `pending`. Many
shops start with only these two.

---

## 4. Accounts and passwords

Plain words: **the accounts in this starter are a sample and are not secure.**

- They are stored in the browser of the person who registered. Log in on another device, and the
  account does not exist there.
- The password is only lightly scrambled. The scrambling is sample-grade: it stops someone reading
  the password at a glance, nothing more. Anyone with access to that browser can get around it.
- "Forgot password" cannot send an email.
- The two sample accounts have public passwords: `demo@example.com / demo1234` and
  `admin@example.com / admin1234`. They are made the first time the shop is opened in a browser,
  but only while `store.demoNotice` is `true`. **Setting `demoNotice: false` stops them**: no sample
  account is made in any new visitor's browser, and the sign-in pages (shop and admin) stop
  showing the "fill in the sample account" hints.
- A backup file from Admin › Data & backup holds your customers' names, emails and addresses. Keep
  it private. It leaves the scrambled passwords **out**, unless you tick "Also save the scrambled
  passwords, so customers can sign in after a restore on another computer". When you restore a
  backup made without them: an account that still exists in that browser keeps its current
  password; any other account has no password and has to use "Forgot password" once. That only
  works with a server connected (without one, no reset email can be sent), so tick the box when
  you move the sample accounts to another computer.
- The admin is simply the account with the admin email. That email is `store.adminEmail` in the
  config (`admin@example.com` when the line is missing). Put your own email there before you turn
  `demoNotice` off, then register an account with that email: that account opens the admin panel
  in your browser.
- The admin panel is protected by that sample login only. It is not a real lock. This matters less
  than it sounds, because the panel only shows and changes what is in the browser of whoever opens
  it. But a real back office it is not.

What to do:

- **No server (Routes A and B):** run the shop with **guest checkout**. `guestCheckout: true` is
  already the default, so nobody needs an account to order. Do not advertise accounts, and do not
  ask customers to make one. There is no switch that hides the account icon in the header; an
  account somebody makes anyway stays on their own device, where it does no harm. A developer can
  remove the icon in `js/lib/layout.js` if you want it gone.
  Do not upload the `admin` folder to your public host; use the admin panel on your own computer.
- **With a server (Route C):** connect `auth.register`, `auth.login`, `auth.logout`, `auth.reset`,
  `auth.update`, `auth.password` and `auth.delete` (customers can delete their account on the
  account page; with server accounts that only works once `auth.delete` is connected). As soon as `auth.login` goes to your server, the sample
  accounts are no longer created and the browser stores no password at all. Your server then:
  - stores passwords with a slow, salted hash (bcrypt, scrypt or argon2), never as text;
  - limits wrong login attempts;
  - sends password-reset emails with a one-time link (template: `emails/password-reset.html`);
  - decides who is an admin (`"role": "admin"` in the user it returns) and protects its own data
    with its own checks, never trusting what the browser claims.

---

## 5. Stock and product changes

**Stock.** When a customer orders, the stock number goes down *in their browser*. Your product file
does not change, so every other visitor still sees the old number.

- Without a server: update the numbers yourself. After you sell something, change `stock` in
  `data/products.js` (or in Admin › Products, then **Download products.js**) and upload the file.
  For items you have one of, mark them `stock: 0` as soon as they are sold.
- With a server: your server keeps the real stock and checks it when an order arrives.

**Product changes.** Products come from the file `data/products.js`. Changes made in Admin ›
Products stay in your browser until you:

1. click **Download products.js**,
2. put it in the `data` folder, replacing the old file,
3. upload it to your host.

The same goes for settings: **Download store.config.js** in Admin › Customizer, put it in the
`config` folder, upload.

Keep a copy of both files somewhere safe before you replace them.

---

## 6. Legal texts, tax and cookies

This is not legal advice. Rules differ from country to country. A short talk with an accountant or
a lawyer before opening is money well spent.

**Legal pages.** `privacy.html`, `terms.html` and `shipping-returns.html` contain **sample text**
written for a made-up shop. Replace it with text that is true for your business and your country.
Usually needed:

- who you are: business name, address, contact, registration or tax number where required;
- prices, delivery costs and delivery times;
- how to return goods and get a refund (many countries give online buyers a fixed number of days);
- what personal data you collect, why, who receives it (your host, payment company, email
  service), and how people can ask for it to be deleted.

**Tax.** The starter has one tax rate for everything (`tax.rate` in the config) and can show prices
with or without tax (`tax.included`). It does not know different rates per product or per country,
and it does not produce tax invoices. Ask your accountant what you must charge and show. The
printable `invoice.html` is a simple receipt; check whether it meets your country's invoice rules.

**Cookie notice.** The shop itself sets no advertising or tracking cookies. It saves the cart and
the visitor's choices in the browser, which is what makes the shop work. The built-in notice
(`cookieBanner` under `features`) tells visitors that and remembers their answer.

The shop's own small visit log (`js/lib/analytics.js`: page views, searches, add to cart,
purchases) follows the visitor's answer, and it never leaves their browser:

| The visitor | What the visit log does |
|---|---|
| pressed "Decline" | Nothing. No event is kept, nothing is passed on, and what was kept before is thrown away |
| pressed "Accept" (or you switched the notice off) | Events are saved in the visitor's browser |
| has not answered yet | Events are kept only until the page is closed. Nothing is saved |

The log is careful with private values. A page view notes the page's address, and some addresses
carry private details (`track-order.html?id=NK-10001&email=...`). The values of `email`, `token`,
`next` and `password` in an address are replaced by `...` before the page view is written down, so
they reach neither the log nor a statistics tool you connect. The "Track" link on an order page
does not put the customer's email in the address at all.

If you add a statistics or advertising tool, the rules in many countries say you must ask first.
Your developer asks the shop with `Shop.analytics.consent()`, which answers `'accepted'`,
`'declined'`, `'unanswered'` or `'off'`, and loads such tools only after `'accepted'`. Tools
connected through `Shop.analytics.on(...)` or Google's `dataLayer` get nothing after a "Decline";
before the visitor has answered they do get events, so check `consent()` there too if your law
wants a clear yes first.

If you switch the notice off (`cookieBanner: false`), nobody is asked and the log is always on.
Only do that when your country's rules allow it.

**Reviews and other sample content.** The products, reviews, customer quotes, team members and jobs
are invented. Showing invented reviews as real is illegal in many places. Remove them.

**Emails.** Marketing emails (newsletter, abandoned cart, review requests) may only go to people
who agreed, and need an unsubscribe link. See `emails/README.md`.

---

## 7. Checklist before you open

Print this and tick it off. Admin › Data & backup has a shorter version.

**Your details**

- [ ] `store.name`, `logoText`, `email`, `phone`, `address`, `hours` are yours
- [ ] `seo.description` is yours (the tab titles follow `store.name` by themselves)
- [ ] `footer.note` no longer says "Sample store"
- [ ] `footer.showAdminLink` is set to `false` (visitors no longer see the "Admin" link)
- [ ] `store.adminEmail` is your own email address
- [ ] `store.demoNotice` is `false` (this also stops the sample accounts)
- [ ] `assets/favicon.svg` and `manifest.webmanifest` show your name and colours
- [ ] Social links point to your pages (or are removed)

**Sample content removed**

- [ ] Sample products replaced with yours (`data/products.js`)
- [ ] Sample categories replaced (`data/categories.js`)
- [ ] Sample reviews, quotes, team, jobs, stores and articles replaced or emptied (`data/content.js`)
- [ ] Sample discount codes removed: `WELCOME10`, `SAVE25`, `FREESHIP`, `EXPIRED`
- [ ] Sample gift cards removed: `GIFT-50-DEMO`, `GIFT-100-DEMO`
- [ ] The notice bar (`announcements`) and the FAQ no longer mention codes you removed
- [ ] `styleguide.html` deleted, or not uploaded (it is a page for you, not for customers)

**Money**

- [ ] Currency and rates are right; or one currency only
- [ ] `tax.rate`, `tax.label`, `tax.included` checked with your accountant
- [ ] Delivery methods, prices and countries are right
- [ ] Only payment choices you really offer are listed
- [ ] The sample card and PayPal choices are removed, or replaced by a real provider (section 3)

**Orders and accounts**

- [ ] You receive orders: Route A, B or C is set up and tested (section 2)
- [ ] Accounts: either connected to a server, or the shop runs with guest checkout only (section 4)
- [ ] The `admin` folder is not on the public host, or your server protects it
- [ ] No password or secret key is written in any file of the folder

**Legal**

- [ ] `privacy.html`, `terms.html`, `shipping-returns.html` are your own, checked texts
- [ ] The FAQ answers are true for your shop

**Technical**

- [ ] `seo.siteUrl` is your real address
- [ ] `node tools/make-sitemap.mjs` was run after that
- [ ] The last line of `robots.txt` has your real address
- [ ] `node tools/check.mjs` shows no FAIL
- [ ] `node tools/test.mjs` passes (only matters if a file in `js/lib/` was changed)
- [ ] The site opens with **https**
- [ ] A wrong address shows your `404.html`

**The real test**

- [ ] On a **phone**, using mobile data: find a product, add it to the cart, use a discount code,
      check out, and confirm that **you received the order**
- [ ] The same on a computer, in a different browser than the one you normally use
- [ ] The total on the order you received matches what the checkout showed
- [ ] If you take card payments: one real, small payment, then a refund
- [ ] Ask one other person to place an order without your help, and watch where they hesitate

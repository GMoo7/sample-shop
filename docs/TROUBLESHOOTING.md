# When something goes wrong

Start here. Most problems have one of five causes, and two tools find nearly all of them.

## Two tools that find most problems

**1. The health check.** In the shop folder, run:

```
node tools/check.mjs
```

It reads every file and prints a list. Lines marked **FAIL** are real problems, with the file name
and usually the line number. **WARN** lines are worth a look. **NOTE** lines are reminders.

(You need the free program "Node.js" for this. If you do not have it, use tool 2.)

**2. The browser console.** The browser keeps a list of errors for each page.

1. Open the page that misbehaves.
2. Press **F12** (on a Mac: Option + Command + I).
3. Click the tab named **Console**.
4. Refresh the page (F5).

Errors are shown in red. Each one names a file and a line number, for example
`store.config.js:42`. That is where to look.

## Contents

- [The page is blank, or has no header and no products](#the-page-is-blank-or-has-no-header-and-no-products)
- [I changed a file but the shop looks the same](#i-changed-a-file-but-the-shop-looks-the-same)
- [The shop broke right after I edited a file](#the-shop-broke-right-after-i-edited-a-file)
- [Pictures do not show](#pictures-do-not-show)
- [A product, category or article is missing](#a-product-category-or-article-is-missing)
- [Prices or totals look wrong](#prices-or-totals-look-wrong)
- [A discount code does not work](#a-discount-code-does-not-work)
- [I cannot log in](#i-cannot-log-in)
- [The admin panel shows no orders](#the-admin-panel-shows-no-orders)
- [My admin changes disappeared](#my-admin-changes-disappeared)
- [The cart or my orders are empty on another device](#the-cart-or-my-orders-are-empty-on-another-device)
- [start-shop.cmd does not work](#start-shopcmd-does-not-work)
- [Problems after uploading to a web host](#problems-after-uploading-to-a-web-host)
- [A translation is missing or the layout is mirrored](#a-translation-is-missing-or-the-layout-is-mirrored)
- [The health check complains](#the-health-check-complains)
- [Starting again from zero](#starting-again-from-zero)

---

## The page is blank, or has no header and no products

Almost always a typing mistake in a file you edited last, usually `config/store.config.js` or a
file in `data/`. One missing comma or quote stops the whole file from loading.

1. Run `node tools/check.mjs`. Look at section 1, "JavaScript files". It names the file and the line.
2. Or open the console (F12). The first red line names the file and the line.
3. Go to that line. The mistake is on it or on the line just **above** it.

The usual mistakes are listed under
[The shop broke right after I edited a file](#the-shop-broke-right-after-i-edited-a-file).

Other causes:

- **You moved or renamed a folder.** The pages expect `css/`, `js/`, `config/` and `data/` next to
  them. Put the folders back.
- **You opened a page from inside a zip file.** Unpack the zip first, then open `index.html`.
- **JavaScript is switched off** in the browser. The shop needs it.

## I changed a file but the shop looks the same

Work down this list.

1. **Did you save the file?** Many editors show a dot or a star next to the file name while there
   are unsaved changes.
2. **Refresh properly.** Press **Ctrl + F5** (Mac: Command + Shift + R). That forces the browser to
   fetch the files again.
3. **Are you editing the right copy?** If you have the folder twice (for example one in Downloads),
   check the address bar of the browser against the folder you are editing.
4. **A setting saved in the browser is winning over the file.** This is the most common cause.

   The admin panel (Customizer, Discounts, Products) saves your choices in the browser, and those
   saved choices are used **instead of** the file. So after you have used the admin panel, editing
   `config/store.config.js` or `data/products.js` by hand seems to do nothing.

   Fix: open Admin › **Data & backup**. Under "Empty one area", empty **Settings changes** (for
   `store.config.js`) or **Product changes** (for `products.js`). The shop then uses the files
   again. If you want to keep what you did in the admin panel, download `store.config.js` or
   `products.js` there first and put it in the folder.

5. **Language, currency and light/dark** are remembered per visitor. If you changed the default in
   the config but still see the old one, that is your own earlier choice. Pick it again in the
   header, or use a private window to see the shop like a new visitor.
6. **On a web host:** did you upload the changed file? Some hosts also keep old copies for a few
   minutes or hours ("cache"). Wait, or look for a "clear cache" button at your host.

## The shop broke right after I edited a file

Undo your last change (Ctrl + Z in the editor), save, refresh. If the shop works again, the mistake
was in that change. Try it again, slowly. The usual suspects:

**A missing comma.** Every line in a list ends with a comma, except the last.

```js
name: 'My Shop'            // wrong: no comma
tagline: 'Good things',

name: 'My Shop',           // right
tagline: 'Good things',
```

**A missing or extra quote.** Text starts and ends with the same quote.

```js
name: 'My Shop,            // wrong: the closing ' is missing
name: 'My Shop',           // right
```

**An apostrophe inside the text.** Put a backslash in front of it.

```js
name: 'Anna's Shop',       // wrong
name: 'Anna\'s Shop',      // right
```

**A missing bracket.** Every `{` needs a `}`, every `[` needs a `]`. If you deleted a product or a
menu line, check that you removed the whole block and nothing more.

**Quotes around a number or around true/false.**

```js
price: '49',               // wrong: this is text
price: 49,                 // right

wishlist: 'false',         // wrong: this counts as ON
wishlist: false,           // right
```

**"Smart quotes".** Word processors turn `'` into curly quotes (`‘ ’`). Those do not work. Edit the
files with a plain text editor (Notepad, or a free code editor), not with Word.

Tip: before a big change, make a copy of the file (`store.config - copy.js`). If things go wrong,
you can go back.

## Pictures do not show

Products without photos show a drawing. If you added photos and see a drawing, an empty box or a
broken-picture sign:

1. **The path is wrong.** It starts at the shop folder and uses forward slashes:
   `'assets/products/oslo-1.jpg'`. Not `C:\...`, not `\`.
2. **Capital letters matter** on a web host. `Oslo-1.JPG` and `oslo-1.jpg` are different files there,
   even though your own computer treats them as the same. This is why a picture can work at home and
   fail online. Make the name in the file and the name in `data/products.js` identical. Simplest:
   use lower-case names only.
3. **Spaces and special characters** in file names cause trouble. Use letters, numbers and dashes.
4. **The file is not uploaded**, or it is in another folder.
5. **The format is unusual.** Use `.jpg`, `.png`, `.webp` or `.svg`. Photos straight from some
   phones are `.heic`, which browsers do not show. Convert them to JPG first.

`node tools/check.mjs` lists product pictures whose file it cannot find.

## A product, category or article is missing

- **The whole list is empty:** a typing mistake in the data file. See
  [the blank page section](#the-page-is-blank-or-has-no-header-and-no-products).
- **One product is missing:**
  - Its `category` must be the `slug` of a category in `data/categories.js`, written exactly.
  - Two products with the same `id` or `slug`: only one shows. Give each its own.
  - A filter is active. Open `shop.html` without anything after it.
  - You deleted or changed it in the admin panel, and the browser remembers that. See
    [I changed a file but the shop looks the same](#i-changed-a-file-but-the-shop-looks-the-same), point 4.
- **Not in "New":** `createdAt` is older than `newWithinDays` (in `catalog` in the config).
- **Not in "Sale":** it needs a `compareAt` price that is higher than `price`.
- **Not in "Featured":** it needs `featured: true`.
- **An article is missing:** its `slug` must be unique. Check the commas in its `body` list.

## Prices or totals look wrong

- **The price is in another currency.** You, or the visitor, chose a currency in the header. The
  shop converts with the `rate` you typed in the config. Check the rates.
- **All prices are too high or too low by the same factor.** The `base` currency must have
  `rate: 1`, and your product prices must be written in that currency.
- **Tax seems to be counted twice, or not at all.** Check `tax.included`. `true` means "my prices
  already contain tax"; `false` means "add tax at checkout".
- **Delivery is not free although the cart is over the limit.** Only methods with
  `freeOverThreshold: true` become free. The limit looks at the amount after discounts.
- **A fee appears.** A payment choice with `fee` adds that amount (the sample "Cash on delivery"
  adds 2).
- **The price shows cents you do not want** (or none): `decimals` in the currency line.

## A discount code does not work

The checkout says why. The possible reasons:

- The cart is below the code's `minSubtotal`.
- The code has an `expires` date in the past, or `active: false`. (The sample code `EXPIRED` is
  there to show this.)
- A typing mistake. Capital and small letters do not matter, spaces at the ends do not matter.
- You added the code to the file, but the browser still uses saved admin settings. See
  [I changed a file but the shop looks the same](#i-changed-a-file-but-the-shop-looks-the-same), point 4.
- A `shipping` code only makes a delivery method with `freeOverThreshold: true` free.
- A gift card shows a lower balance than you expect: it was already used in this browser.
- **The home page no longer shows a code in its offer banner:** the banner shows the first code in
  `coupons` that is switched on and not expired. If none is left, it shows no code.
- **The checkout shows no payment choices and says "This order is free.":** that is right. The code
  (or a gift card) covers everything and delivery costs nothing, so there is nothing to pay.

## I cannot log in

- The sample accounts are `demo@example.com` / `demo1234` and `admin@example.com` / `admin1234`.
  The sign-in pages (shop and admin) offer them as a hint with a "fill in" button.
- **The sample accounts do not exist, and the hints are gone,** when `store.demoNotice` is `false`
  in the config. That is on purpose. Register an account of your own; for the admin panel,
  register with the email written in `store.adminEmail` (see
  [CUSTOMIZE.md](CUSTOMIZE.md#shop-name-logo-and-contact-details)).
- **You changed `store.adminEmail`:** the admin is now the account with that email, and the sample
  admin login uses that email too (password `admin1234`). `admin@example.com` no longer opens the
  admin panel.
- **You deleted a sample account** (account page, "Delete my account"). It does not come back by
  itself. It returns only after everything the browser remembers was cleared (see the end of this
  page).
- **An account exists only in the browser where it was created.** An account made on your phone
  does not exist on your computer. That is a limit of a shop without a server; see
  [GOING-LIVE.md](GOING-LIVE.md#4-accounts-and-passwords).
- **Private / incognito windows** forget everything when they are closed, accounts included.
- **You cleared the browser data** or used "Start fresh" in the admin panel. The accounts you made
  are gone; the two sample accounts are made again.
- **Forgot the password of an account you made?** No email can be sent. Make a new account, or
  start again from zero (see the end of this page).
- **You restored a backup and a password no longer works:** a backup holds no passwords unless the
  box "Also save the scrambled passwords..." was ticked when it was made. Accounts that were
  already in this browser keep the password they had. All others have no password after the
  restore and cannot sign in. With a server connected, "Forgot password" gives them a new one.
  Without a server no reset email can be sent: make the backup again with the box ticked, or empty
  the accounts (Admin › Data & backup › Empty one area › **Customer accounts**) and register again.
- **The admin panel asks for a login again:** you logged out, or you are logged in as a customer.
  Only the admin account opens the panel.

## The admin panel shows no orders

The admin panel shows the orders stored **in the browser you are using**. An order a customer
places on their phone is stored on their phone. It never reaches your browser by itself.

This is the main limit of the starter. To receive orders, set up one of the three routes in
[GOING-LIVE.md](GOING-LIVE.md#2-receiving-orders).

To fill the panel with sample orders while you try it out, use the **Create sample orders** button on the
dashboard or on the Orders page. **Remove sample orders** takes them out again.

## My admin changes disappeared

Admin changes are stored in the browser, so they vanish when:

- you clear the browser's data or history ("cookies and site data"),
- you use a private window,
- you open the shop in another browser, on another computer, or at another address
  (for example first by double-click, then through `start-shop.cmd`: for the browser these are two
  different sites, each with its own storage),
- the browser's storage is full. This happens if you paste large pictures into products in the
  admin panel. Use picture files in `assets/` and write their paths instead.

To keep your work safe:

- Download **store.config.js** and **products.js** often and put them in the folder. Once they are
  in the folder, nothing can be lost.
- Admin › Data & backup › **Download full backup** saves everything in one file, which you can restore
  later with **Restore from backup**.
  - The file holds customer names, emails and addresses. Keep it somewhere private.
  - It holds **no passwords**, so a lost file cannot be used to guess them. Tick "Also save the
    scrambled passwords, so customers can sign in after a restore on another computer" before you
    download, if you move the shop to another computer and want the logins to keep working.
  - Restoring a file without passwords: accounts that already exist in the browser keep their
    current password. The others have no password and need "Forgot password", which only works
    once the shop is connected to a server. So when you move to another computer, tick the box.

## The cart or my orders are empty on another device

Same reason: carts, wishlists and order history live in each visitor's own browser. They do not
follow a person from phone to computer. A shop with a server and real accounts can do that; see
[GOING-LIVE.md](GOING-LIVE.md#route-c-your-own-server).

## start-shop.cmd does not work

`start-shop.cmd` starts a tiny local web server and opens the shop in your browser. It needs
**Python** or **Node.js**, two free programs. If neither is installed, it opens `index.html`
directly instead, which also works.

- **A window flashes and closes:** right-click `start-shop.cmd`, choose "Edit" to check it is the
  original file, or simply double-click `index.html` instead.
- **"Windows protected your PC":** Windows shows this for script files it does not know. Choose
  "More info", then "Run anyway", if you trust where you got the folder from.
- **The browser shows "This site can't be reached":** the server needed a second longer. Refresh.
- **"Port in use":** the script tries the numbers 8080 to 8090 and takes the first free one. If you
  started it several times, close the old black windows.
- **To stop the server:** close its black window, or click in it and press Ctrl + C.
- **On a Mac or Linux:** use `start-shop.sh`. In a terminal, in the shop folder:
  `sh start-shop.sh`.
- **By hand:** `node tools/serve.mjs` starts the server at `http://127.0.0.1:8080`.
  `node tools/serve.mjs 9000` uses another number.

You do not need the server at all for normal work. Double-clicking `index.html` is enough. The
server is useful because it behaves like a real web host (for example, it shows the 404 page).

## Problems after uploading to a web host

- **The home page shows a file list, or "403 Forbidden":** `index.html` is not at the top level.
  You probably uploaded the folder *into* a folder. Move the contents up one level.
- **No colours, no layout (plain text only):** the `css` folder is missing or in the wrong place.
- **Blank pages:** the `js`, `config` or `data` folder is missing. Open the console (F12): lines
  with "404" name the files the browser could not find.
- **Works at home, pictures or pages missing online:** capital letters. See
  [Pictures do not show](#pictures-do-not-show), point 2.
- **A wrong address shows the host's own error page, not yours:** see step 7 in
  [GOING-LIVE.md](GOING-LIVE.md#1-hosting-putting-the-shop-on-the-internet).
- **Old version still showing:** see point 6 of
  [I changed a file but the shop looks the same](#i-changed-a-file-but-the-shop-looks-the-same).
- **A padlock warning, or "not secure":** switch on https at your host.
- **Search engines list pages you do not want:** check `robots.txt`, then run
  `node tools/make-sitemap.mjs` again and upload `sitemap.xml`.

## A translation is missing or the layout is mirrored

- **Some words stay English:** that line is missing in `data/i18n.js` for that language. Add it.
  The left side must match the English text exactly, including capitals and punctuation.
- **Product names and articles stay English:** correct. Only the shop's own buttons and messages
  are translated (1,875 phrases per language). Your content stays as you wrote it: products,
  articles, policy pages and the body text of pages such as About.
- **A category name, the tagline, a discount code's description or the returns line stays
  English:** these come from your settings and are translated only when `data/i18n.js` has a line
  with exactly the same English text. You changed the text, so add the new text to each language.
- **The admin panel is partly English:** correct. About 130 long help texts in the admin panel are
  not translated, on purpose.
- **The language or currency I picked is ignored:** `multiLanguage` or `multiCurrency` is `false`
  under `features`. Everyone then sees the default, whatever they chose before.
- **A `{word}` shows up in the text:** the translation changed or lost a placeholder. Copy the
  `{word}` from the left side exactly. `node tools/check.mjs` lists these.
- **Everything is mirrored (menu on the right):** a right-to-left language is chosen (in the sample
  shop: Urdu). Choose another language in the header.
- **A new language does not appear in the header:** it must be in both places: `languages.list` in
  the config, and a block in `data/i18n.js`. And `multiLanguage` must be `true`.

## The health check complains

What its most common lines mean:

| The line says | Meaning | What to do |
|---|---|---|
| FAIL ... "A typing mistake in this file stops it from loading" | A missing comma, quote or bracket | Go to the file and line shown. See [above](#the-shop-broke-right-after-i-edited-a-file) |
| FAIL "... does not exist, but is linked from ..." | A page, picture or file is linked but not there | Fix the name in the page that links to it, or put the file back |
| FAIL "The menu or footer links to ... but that page does not exist" | A link in `nav` or `footer` in the config points nowhere | Remove the link, or fix the page name |
| FAIL "... picture ... does not exist" | A product names a photo that is not in the folder | Check the path and the capital letters |
| FAIL in section 5, "Settings and data" | For example two products with one id, or a product in an unknown category | The line names the product |
| WARN "Page scripts that no page uses" | A file in `js/pages/` that no page loads | Harmless. Delete it if you deleted the page |
| WARN "sitemap.xml is missing" | The list of pages for search engines has not been made | Run `node tools/make-sitemap.mjs` |
| WARN about `data/i18n.js` | A translation lost a `{placeholder}`, or a language is half set up | See [above](#a-translation-is-missing-or-the-layout-is-mirrored) |
| NOTE "store.demoNotice is true" | The shop still says it is a sample | Turn it off when you go live |
| NOTE "seo.siteUrl is still ..." | You have not set your web address yet | See [GOING-LIVE.md](GOING-LIVE.md#1-hosting-putting-the-shop-on-the-internet) |
| NOTE "Orders are only saved in the customer's own browser" | You do not receive orders yet | See [GOING-LIVE.md](GOING-LIVE.md#2-receiving-orders) |

Section 4 also reports colour codes written directly in a style sheet. That only matters if you edit
the CSS: use the colour names from `css/tokens.css` there, so themes and dark mode keep working.

`node tools/check.mjs --quiet` shows only problems.

`node tools/test.mjs` is a different tool: it tests the program code in `js/lib/`. You only need it
if you, or a developer, changed files in that folder. Every line should say "ok". A line marked
"KNOWN BUG" would be a problem that is already written down; it does not make the test fail. There
is none at the moment.

## Starting again from zero

**Reset what the browser remembers** (cart, orders, accounts, admin changes), keeping your files:

- Admin › Data & backup › **Start fresh**. Or:
- In the browser, press F12, open the **Application** tab (Firefox: **Storage**), choose
  "Local storage", select the shop's address, and delete the entries. Then refresh.

**Reset a file** you edited: put back the copy you saved before editing. If you have none, take the
file from the original download of this starter.

**Still stuck?** Collect these three things before you ask someone for help. They save a lot of
time:

1. the output of `node tools/check.mjs`,
2. the red lines from the browser console (F12),
3. what you changed last.

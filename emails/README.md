# Email templates

Ten ready-made emails for the shop. Each file is one complete email written in the old-fashioned,
table-based HTML that mail apps (Gmail, Outlook, Apple Mail, phone apps) display reliably.

**The shop starter does not send email by itself.** It has no server. These files are templates:
you paste them into an email service (or your own server code), and that service fills in the
details and sends them.

To look at them, open `emails/index.html` in a browser. It shows each template at desktop and phone
width, fills in sample values, and has a **Copy HTML** button.

## What each template is for

| File | When to send it |
|---|---|
| `order-confirmation.html` | Straight after an order is placed. It is the customer's receipt: products, totals, delivery address. |
| `order-shipped.html` | When the parcel leaves you. Shows the tracking number and a "Track your parcel" button. |
| `order-delivered.html` | When the courier marks the parcel as delivered. Also asks for a review. |
| `order-cancelled.html` | When an order is cancelled (by the customer or by you). Confirms the refund. |
| `welcome.html` | When someone creates an account or joins the mailing list. Shows a first-order discount code. |
| `password-reset.html` | When someone asks to reset their password. The button opens your "choose a new password" page. |
| `abandoned-cart.html` | A few hours after someone leaves with products still in the cart. |
| `review-request.html` | A week or two after delivery, to ask for a product review. |
| `back-in-stock.html` | To people who asked to be told when a sold-out product returns. |
| `newsletter.html` | A general layout for news: big opening, featured product, two stories, a discount code. |

The four order emails and the password email are **service emails** (the customer needs them, so they
have no unsubscribe link). The other five are **marketing emails** and carry an unsubscribe link. In
most countries you may only send marketing emails to people who agreed to receive them.

## Placeholders

Words in double curly braces are swapped for real values before sending.

| Placeholder | What it is |
|---|---|
| `{{store_name}}` | Your shop name. It is also the text logo at the top. |
| `{{store_url}}` | Address of your shop's home page. |
| `{{store_address}}` | Your postal address (required in marketing email in many countries). |
| `{{support_email}}` | Where customers should write for help. |
| `{{customer_name}}` | The customer's first name or full name. |
| `{{order_number}}` | The order number. |
| `{{order_date}}` | The day the order was placed. |
| `{{order_total}}` | The final amount, with the currency sign. |
| `{{subtotal}}` | Products added up, before discount, delivery and tax. |
| `{{discount}}` | Amount taken off. The template already prints the minus sign. |
| `{{shipping}}` | Delivery cost, or the word "Free". |
| `{{tax}}` | Tax amount. |
| `{{shipping_address}}` | Delivery name and address. Put `<br>` between the lines. |
| `{{items}}` | The product rows, if your service builds them for you (see below). |
| `{{tracking_number}}` | The courier's tracking number. |
| `{{tracking_url}}` | Link to the courier's tracking page for this parcel. |
| `{{order_url}}` | Link to this order in the customer's account (`order.html?id=...`). |
| `{{reset_url}}` | One-time link to choose a new password. |
| `{{cart_url}}` | Link that reopens the saved cart. |
| `{{review_url}}` | Link to the review form. |
| `{{product_name}}` | Name of the product the email is about. |
| `{{product_url}}` | Link to that product's page. |
| `{{coupon_code}}` | Discount code shown in the dashed box. |
| `{{unsubscribe_url}}` | Link that removes the person from your list. |
| `{{browser_url}}` | Link to an online copy of the email ("View in browser"). |
| `{{year}}` | Current year, for the copyright line. |

`{{order_url}}` and `{{browser_url}}` were added on top of the basic list because the "View your
order" button and the "View in browser" link need somewhere to point.

If a line does not apply (for example no discount on this order), delete that row from the template
or let your email service hide it.

### The product rows

In the order emails and the cart reminder, the products sit between two comments:

```html
<!-- ITEMS START ... -->
  <tr> ... Oslo lounge chair ... </tr>
  <tr> ... Linen cushion cover ... </tr>
<!-- ITEMS END -->
```

The two rows are **examples** so you can see the layout. Do one of these:

- Keep one row as the pattern and wrap it in your email service's "repeat for each product" tag,
  replacing the example name, options, quantity and price with that service's fields; or
- If your service (or your code) builds the rows itself, replace everything between the two comments
  with `{{items}}`.

Never send the template with the example rows still in it.

## How to send them

Any email service that accepts custom HTML works (for example Mailchimp, Brevo, Klaviyo, MailerLite,
SendGrid, Postmark, Resend, Amazon SES), and so does your own server.

1. Open `emails/index.html`, choose a template, press **Copy HTML** (or open the `.html` file in a
   text editor and copy everything).
2. In your email service, create a new template and choose the "code" or "custom HTML" editor. Paste.
3. Replace each `{{placeholder}}` with the field name your service uses. Every service writes them a
   little differently, for example `*|FNAME|*`, `{{ contact.FIRSTNAME }}` or `{{ first_name }}`.
   Several services already use double curly braces, so some names may work as they are.
4. Set the subject line. The `<title>` of each file is a good starting point. The hidden first line
   of the email (the "preheader") is the grey text shown after the subject in the inbox: edit it too.
5. Send a test to yourself. Check it on a phone and on a computer, in light and dark mode, and click
   every button.

If you run your own server: read the file, replace the placeholders in code, and send it with any
mail library. Always also send a plain-text version of the same message.

## Changing colours and the logo

All styling is written directly on each element (that is what mail apps need), so changes are made
with **search and replace** in a text editor. Do it in every file you use.

| Colour code | Used for | Shop theme name |
|---|---|---|
| `#b4532a` | Buttons, links, the bar at the top | primary |
| `#1f1b16` | Headings and main text | ink |
| `#5c544a` | Normal paragraph text | ink-2 |
| `#6f665a` | Small grey text | muted |
| `#faf7f2` | Background around the email | bg (paper) |
| `#ffffff` | The email itself | surface |
| `#f3eee6` | Tinted boxes | surface-2 |
| `#f6e6dd` | Coupon box, product tile | primary-soft |
| `#e6dfd3` | Thin lines | line |
| `#2f4a3c` | Green accent (numbers, newsletter band) | accent |
| `#d99a00` | Review stars | star |

These match the default "terracotta" theme in `config/themes.js`. If your shop uses another preset,
replace each code with that preset's colour of the same name. The small `<style>` block near the top
of each file holds the dark-mode colours (from the preset's `darkColors`).

**Logo.** The logo is the text `{{store_name}}` in the row marked `<!-- Colour bar and text logo -->`.
To use a picture instead, replace that text with an image that is hosted on your website:

```html
<img src="https://www.yourshop.com/assets/logo.png" width="160" alt="Your shop name"
     style="display:block;border:0;width:160px;height:auto;">
```

Use a full `https://` address (mail apps cannot load files from your computer), a PNG or JPG (not
SVG), and always fill in `alt`. The templates use no pictures at all, so they look right even when a
mail app blocks images. The coloured tiles stand in for product photos; you can put an `<img>` inside
them in the same way.

**Fonts.** Headings use Georgia and text uses Arial, which every device has. Web fonts do not work
reliably in email.

## Rules to keep when you edit

- Keep the layout in tables and keep styles on the elements. Do not move them into the `<style>` block.
- No JavaScript, no forms, no video: mail apps remove them.
- Keep the main table at 600 pixels wide.
- Buttons are a coloured table cell with a link inside, 48 pixels tall, so they are easy to tap.
- Keep each file small (they are 7 to 14 KB). Gmail cuts off emails larger than about 100 KB.
- Keep the footer: shop name, postal address, a way to get help, and the unsubscribe link in
  marketing emails.

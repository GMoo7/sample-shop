/* ==========================================================================
   STORE SETTINGS  -  this is the main file you edit to make the shop yours.
   Change a value, save, refresh the browser. No build step.
   (The Admin > Customizer page can also change these and export a new file.)
   ========================================================================== */
window.SHOP_CONFIG = {

  /* ---- Who you are ------------------------------------------------------ */
  store: {
    name: 'Nook & Co.',
    tagline: 'Considered furniture and homeware for everyday living',
    logoText: 'Nook & Co.',          // text logo; set logoImage to use a picture instead
    logoImage: '',                   // e.g. 'assets/logo.svg'
    email: 'hello@example.com',
    phone: '+1 (555) 010-2030',
    address: '12 Sample Street, Demo City, DC 10001',
    hours: 'Mon-Sat 9:00-18:00',
    foundedYear: 2018,
    orderPrefix: 'NK',               // order numbers look like NK-10001
    // adminEmail: 'you@yourshop.com',   // the account with this email is the admin (default admin@example.com)
    demoNotice: true                 // shows "This is a demo store" notes. Set false when live.
  },

  /* ---- Look ------------------------------------------------------------- */
  theme: {
    preset: 'terracotta',            // terracotta | ocean | forest | mono | berry  (see config/themes.js)
    mode: 'auto',                    // light | dark | auto (follows the visitor's device)
    overrides: {                     // optional: change single values on top of the preset
      colors: {},                    // e.g. { primary: '#0a66c2' }
      darkColors: {},
      radius: null,                  // e.g. '4px'  (corner roundness)
      fontDisplay: null,             // e.g. 'Georgia, serif'  (headings)
      fontBody: null                 // e.g. 'Arial, sans-serif'
    }
  },

  /* ---- Money ------------------------------------------------------------ */
  currency: {
    base: 'USD',                     // all prices in data/products.js are in this currency
    default: 'USD',
    list: [
      { code: 'USD', symbol: '$',   rate: 1,      decimals: 2, position: 'before' },
      { code: 'EUR', symbol: '€',   rate: 0.92,   decimals: 2, position: 'before' },
      { code: 'GBP', symbol: '£',   rate: 0.79,   decimals: 2, position: 'before' },
      { code: 'PKR', symbol: 'Rs ', rate: 278,    decimals: 0, position: 'before' },
      { code: 'AED', symbol: 'AED ',rate: 3.67,   decimals: 2, position: 'before' }
    ]
  },

  tax: {
    rate: 0.08,                      // 0.08 = 8%
    label: 'Tax',
    included: false                  // true = prices already include tax
  },

  /* ---- Delivery --------------------------------------------------------- */
  shipping: {
    freeThreshold: 150,              // free standard delivery over this subtotal (0 = never free)
    methods: [
      { id: 'standard', name: 'Standard delivery', price: 9,  eta: '4-7 business days', freeOverThreshold: true },
      { id: 'express',  name: 'Express delivery',  price: 19, eta: '1-2 business days' },
      { id: 'pickup',   name: 'Store pickup',      price: 0,  eta: 'Ready in 24 hours' }
    ],
    countries: ['United States', 'Canada', 'United Kingdom', 'Pakistan', 'United Arab Emirates', 'Germany', 'France', 'Australia']
  },

  /* ---- Returns ---------------------------------------------------------- */
  returns: {
    days: 30,                        // how many days a customer has to send something back
    text: '30-day easy returns',     // short line shown on product pages
    refundDays: 5,                   // business days until the money is back after we receive a return
    damageDays: 7                    // days a customer has to report damage
  },

  /* ---- Payment choices shown at checkout (demo: no money is taken) ------ */
  payments: [
    { id: 'card',   name: 'Credit or debit card', note: 'Visa, Mastercard, Amex' },
    { id: 'paypal', name: 'PayPal',               note: 'You will be redirected' },
    { id: 'cod',    name: 'Cash on delivery',     note: 'Pay when it arrives', fee: 2 },
    { id: 'bank',   name: 'Bank transfer',        note: 'We email you the details' }
  ],

  /* ---- Discount codes --------------------------------------------------- */
  coupons: [
    { code: 'WELCOME10', type: 'percent',  value: 10, minSubtotal: 0,   description: '10% off your first order' },
    { code: 'SAVE25',    type: 'fixed',    value: 25, minSubtotal: 200, description: '$25 off orders over $200' },
    { code: 'FREESHIP',  type: 'shipping', value: 0,  minSubtotal: 50,  description: 'Free standard delivery' },
    { code: 'EXPIRED',   type: 'percent',  value: 50, minSubtotal: 0,   description: 'Old code (for testing)', expires: '2020-01-01' }
  ],

  /* ---- Gift cards (demo codes with a balance) --------------------------- */
  giftCards: [
    { code: 'GIFT-50-DEMO',  balance: 50 },
    { code: 'GIFT-100-DEMO', balance: 100 }
  ],

  /* ---- Top menu --------------------------------------------------------- */
  nav: [
    { label: 'Shop',       href: 'shop.html', mega: true },   // mega: true = drop-down with all categories
    { label: 'New in',     href: 'shop.html?filter=new' },
    { label: 'Bestsellers',href: 'shop.html?filter=bestsellers' },
    { label: 'Sale',       href: 'shop.html?filter=sale', highlight: true },
    { label: 'Journal',    href: 'blog.html' },
    { label: 'About',      href: 'about.html' }
  ],

  announcements: [
    'Free standard delivery on orders over {freeThreshold}',
    'Use code WELCOME10 for 10% off your first order',
    '30-day easy returns'
  ],

  /* ---- Footer ----------------------------------------------------------- */
  footer: {
    showAdminLink: true,      // the small "Admin" link at the bottom. Set to false before going live
                              // (you can still open admin/index.html yourself)
    credit: { name: 'Mustufa Shaikh', email: 'ghulammustufa63@gmail.com' },   // "Created by ..." line at the very bottom.
                              // Change the name and email, or delete the line to show nothing
    columns: [
      { title: 'Shop', links: [
        { label: 'All products', href: 'shop.html' },
        { label: 'New in', href: 'shop.html?filter=new' },
        { label: 'Bestsellers', href: 'shop.html?filter=bestsellers' },
        { label: 'Sale', href: 'shop.html?filter=sale' },
        { label: 'Brands', href: 'brands.html' },
        { label: 'Gift cards', href: 'gift-cards.html' }
      ]},
      { title: 'Help', links: [
        { label: 'Contact us', href: 'contact.html' },
        { label: 'FAQ', href: 'faq.html' },
        { label: 'Delivery & returns', href: 'shipping-returns.html' },
        { label: 'Track your order', href: 'track-order.html' },
        { label: 'Care guide', href: 'care-guide.html' },
        { label: 'Store locator', href: 'stores.html' }
      ]},
      { title: 'Company', links: [
        { label: 'About us', href: 'about.html' },
        { label: 'Journal', href: 'blog.html' },
        { label: 'Careers', href: 'careers.html' },
        { label: 'Privacy policy', href: 'privacy.html' },
        { label: 'Terms & conditions', href: 'terms.html' },
        { label: 'Site map', href: 'sitemap.html' }
      ]}
    ],
    note: 'Sample store for demonstration. Products, prices and reviews are made up.'
  },

  social: [
    { name: 'Instagram', icon: 'instagram', href: '#' },
    { name: 'Facebook',  icon: 'facebook',  href: '#' },
    { name: 'Pinterest', icon: 'pinterest', href: '#' },
    { name: 'YouTube',   icon: 'youtube',   href: '#' }
  ],

  /* ---- Languages (menus and buttons are translated; page text stays English) */
  languages: {
    default: 'en',
    list: [
      { code: 'en', name: 'English' },
      { code: 'es', name: 'Español' },
      { code: 'fr', name: 'Français' },
      { code: 'ur', name: 'اردو', rtl: true }
    ]
  },

  /* ---- Switch features on and off --------------------------------------- */
  features: {
    wishlist: true,
    compare: true,
    reviews: true,
    quickView: true,
    darkMode: true,
    multiCurrency: true,
    multiLanguage: true,
    announcementBar: true,
    cookieBanner: true,
    newsletterPopup: true,           // one-time pop-up on the home page
    guestCheckout: true,
    recentlyViewed: true,
    stockBadges: true,
    backToTop: true
  },

  /* ---- Catalogue behaviour ---------------------------------------------- */
  catalog: {
    perPage: 12,
    lowStockThreshold: 5,
    newWithinDays: 45,               // products added in the last N days get a "New" badge
    maxCompare: 4,
    defaultSort: 'featured'          // featured | newest | price-asc | price-desc | rating | bestselling | name
  },

  /* ---- Search engines --------------------------------------------------- */
  seo: {
    titleTemplate: '%s | {store}',
    description: 'Considered furniture and homeware for everyday living. Sample e-commerce store.',
    siteUrl: 'https://www.example.com'
  },

  /* ---- Going live: where orders, logins and messages are sent ------------
     'local' = everything is kept in the visitor's browser (good for trying it out).
     'rest'  = send to your own server. Fill baseUrl and the paths you support;
               any action without a path keeps working locally.
     See docs/GOING-LIVE.md. You can also plug in code:  Shop.backend.on('order.place', fn)  */
  backend: {
    mode: 'local',
    baseUrl: '',                     // e.g. 'https://api.yourshop.com'
    headers: {},                     // extra headers sent with every request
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

  /* ---- Get each new order as a message (works without a server) ----------
     If you fill one in, the "thank you" page shows a button that opens WhatsApp
     or an email with the full order written out, ready to send to you. */
  orderNotify: {
    whatsapp: '',                    // your number with country code, digits only, e.g. '923001234567'
    email: ''                        // e.g. 'orders@yourshop.com'
  },

  /* ---- Technical -------------------------------------------------------- */
  storagePrefix: 'shop:',            // browser storage keys start with this
  debug: false                       // true = log analytics events to the console
};

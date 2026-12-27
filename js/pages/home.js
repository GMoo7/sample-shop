/* ==========================================================================
   HOME PAGE  -  builds every band of index.html.

   What this file does
     Each <section data-home="..."> in index.html is filled in by the function
     with the same name below (hero, trust, categories, bestsellers, sale, new,
     featured, testimonials, journal, brands, recent, newsletter). A band with
     nothing to show (for example "recently viewed" on a first visit) hides itself.
     It also shows the one-time newsletter pop-up.

   Safe to change: everything in the HOME list just below - the wording, the
   button links, how many products each row shows, the sale end date.
   In the texts, {store} becomes your shop name and {tagline} your tagline
   (both from config/store.config.js).
   Products, categories, articles and quotes come from the files in data/.
   To reorder or remove a band, edit index.html.
   ========================================================================== */
(function () {
  'use strict';

  /* ------------------------------------------------------------------------
     CHANGE THE HOME PAGE WORDING HERE
     ------------------------------------------------------------------------ */
  const HOME = {
    hero: {
      eyebrow: 'New season',
      title: 'Make yourself at home',
      text: '{tagline}. Made to be used every day and kept for years.',
      primaryLabel: 'Shop new in',
      primaryHref: 'shop.html?filter=new',
      secondaryLabel: 'Browse all',
      secondaryHref: 'shop.html',
      image: '',                 // '' = the drawn picture. For a photo: 'assets/hero.jpg'
      imageAlt: '',              // describe the photo here (leave '' for a decorative picture)
      showRating: true,          // the "4.7 from 2,000 reviews" line under the buttons
      showProduct: true          // the small bestseller card on the picture
    },

    trust: {
      returnDays: 30,            // used when config has no returns.days setting
      deliveryTitle: 'Free delivery',
      deliveryText: 'On orders over {amount}',
      deliveryTextNoFree: 'Tracked delivery on every order',
      returnsTitle: 'Easy returns',
      returnsText: '{days} days to change your mind',
      secureTitle: 'Secure checkout',
      secureText: 'Pay by {methods}',
      helpTitle: 'Here to help',
      helpText: '{hours}'
    },

    categories: {
      eyebrow: 'Find your corner',
      title: 'Shop by room',
      linkLabel: 'All products',
      linkHref: 'shop.html'
    },

    bestsellers: {
      eyebrow: 'Loved by customers',
      title: 'Bestsellers',
      linkLabel: 'See all',
      linkHref: 'shop.html?filter=bestsellers',
      count: 8
    },

    sale: {
      eyebrow: 'Limited time',
      title: 'The seasonal sale',
      text: 'Up to {percent}% off selected pieces while stocks last.',
      buttonLabel: 'Shop the sale',
      buttonHref: 'shop.html?filter=sale',
      endsLabel: 'Sale ends in',
      couponText: 'Extra offer: {description} with code',
      // When the sale really ends, for example '2027-01-31T23:59:59'.
      // Leave '' and the clock always shows `demoDays` days from today (for trying the shop out).
      endsAt: '',
      demoDays: 3,
      image: ''                  // '' = the drawn picture. For a photo: 'assets/sale.jpg'
    },

    newArrivals: {
      eyebrow: 'Just landed',
      title: 'New arrivals',
      linkLabel: 'See all',
      linkHref: 'shop.html?filter=new',
      count: 8
    },

    featured: {
      eyebrow: 'The edit',
      title: 'A calmer room, one good piece at a time',
      text: 'You do not need to change everything at once. Start with the piece you use most, choose honest materials and let the rest of the room follow.',
      points: [
        'Solid wood, wool, linen and stoneware',
        'Made in small batches by workshops we visit',
        'Spare parts and repairs for the pieces we sell'
      ],
      productsTitle: 'Pieces we love',
      productCount: 3,
      buttonLabel: 'Explore the collection',
      buttonHref: 'shop.html?filter=featured',
      image: ''                  // '' = the drawn picture. For a photo: 'assets/featured.jpg'
    },

    testimonials: {
      eyebrow: 'Kind words',
      title: 'What our customers say'
    },

    journal: {
      eyebrow: 'From the journal',
      title: 'Ideas for your home',
      linkLabel: 'All articles',
      linkHref: 'blog.html',
      count: 3
    },

    brands: {
      eyebrow: 'Our makers',
      title: 'Brands we work with',
      linkLabel: 'All brands',
      linkHref: 'brands.html'
    },

    recent: {
      title: 'Recently viewed',
      count: 4
    },

    newsletter: {
      title: 'Join the {store} newsletter',
      text: 'New arrivals, ideas for your home and the odd offer. No spam, and you can leave at any time.',
      buttonLabel: 'Sign up'
    },

    popup: {
      delaySeconds: 6,           // shown after this many seconds ...
      scrollPercent: 40,         // ... or when the visitor has scrolled this far down the page
      eyebrow: 'Newsletter',
      title: 'A little something for your first order',
      text: 'Join our newsletter for new arrivals and ideas for your home.',
      couponText: 'Welcome offer: {description} with code {code}.',
      buttonLabel: 'Sign up',
      declineLabel: 'No thanks',
      note: 'You can unsubscribe at any time.'
    }
  };

  const POPUP_KEY = 'newsletter-popup-seen';

  Shop.ready(function () {
    const { esc, qs, qsa, url, get, fill, throttle } = Shop.util;
    const t = (text, vars) => Shop.i18n.t(text, vars);
    const C = Shop.components;
    const config = Shop.config;
    const store = config.store || {};
    const feature = (name) => !(config.features && config.features[name] === false);
    const icon = (name, size) => Shop.icon(name, size);
    const money = (n) => Shop.money.format(n);

    // Text from the HOME list: translated, then {store} and {tagline} filled in.
    const words = (text, vars) => fill(t(text), Object.assign({
      store: store.name || '',
      tagline: String(t(store.tagline || '')).replace(/[.\s]+$/, '')
    }, vars || {})).replace(/^[.\s]+/, '');
    const txt = (text, vars) => esc(words(text, vars));

    // A price with no ".00" on the end, for round amounts in a sentence.
    function roundMoney(amount) {
      const d = Shop.money.current().decimals;
      const text = money(amount);
      return d > 0 ? text.replace(new RegExp('[.,]0{' + d + '}(?=\\D*$)'), '') : text;
    }

    // A picture from the HOME list (a photo path) or, when empty, a drawn banner.
    const picture = (path, kind) => (path ? url(path) : Shop.art.banner(kind));

    const head = (o) => C.sectionHead({
      eyebrow: o.eyebrow ? words(o.eyebrow) : '',
      title: words(o.title),
      text: o.text ? words(o.text) : '',
      linkLabel: o.linkLabel ? words(o.linkLabel) : '',
      linkHref: o.linkHref ? url(o.linkHref) : ''
    });

    const slides = (items) => items.map((html) => '<div class="carousel__slide">' + html + '</div>').join('');

    /* ---- The bands ------------------------------------------------------- */

    const bands = {

      hero() {
        const h = HOME.hero;
        let rating = '';
        if (h.showRating && feature('reviews')) {
          const rated = Shop.catalog.all().filter((p) => p.reviewCount > 0 && p.rating > 0);
          const total = Shop.util.sum(rated, (p) => p.reviewCount);
          if (total > 0) {
            const avg = Shop.util.sum(rated, (p) => p.rating * p.reviewCount) / total;
            rating = '<p class="home-hero__rating">' + Shop.ui.stars(avg, { size: 18 }) +
              '<span><strong>' + esc(avg.toFixed(1)) + '</strong> ' +
              esc(t('from {n} customer reviews', { n: total.toLocaleString(Shop.i18n.lang()) })) + '</span></p>';
          }
        }

        let pick = '';
        const best = h.showProduct ? Shop.catalog.bestsellers(1)[0] : null;
        if (best) {
          pick = '<a class="home-hero__pick" href="' + esc(C.productUrl(best)) + '">' +
            C.productImage(best, { size: 160, lazy: false, className: 'home-hero__pick-img', alt: '' }) +
            '<div class="home-hero__pick-body"><span class="home-hero__pick-label">' + esc(t('Bestseller')) + '</span>' +
            '<span class="home-hero__pick-name">' + C.bdi(esc(best.name)) + '</span>' + C.price(best) + '</div></a>';
        }

        return {
          className: 'hero home-hero',
          html: '<div class="container">' +
            '<div class="hero__content">' +
              (h.eyebrow ? '<span class="eyebrow">' + txt(h.eyebrow) + '</span>' : '') +
              '<h1 class="hero__title">' + txt(h.title || '{tagline}') + '</h1>' +
              (h.text ? '<p class="lead">' + txt(h.text) + '</p>' : '') +
              '<div class="hero__actions">' +
                '<a class="btn btn--primary btn--lg" href="' + esc(url(h.primaryHref)) + '">' + txt(h.primaryLabel) + '</a>' +
                (h.secondaryLabel ? '<a class="btn btn--outline btn--lg" href="' + esc(url(h.secondaryHref)) + '">' + txt(h.secondaryLabel) + '</a>' : '') +
              '</div>' + rating +
            '</div>' +
            '<div class="home-hero__visual">' +
              '<div class="hero__media"><img src="' + esc(picture(h.image, 'hero')) + '" alt="' + txt(h.imageAlt || '') + '" width="1200" height="600" fetchpriority="high" decoding="async"></div>' +
              pick +
            '</div>' +
          '</div>'
        };
      },

      trust() {
        const x = HOME.trust;
        const threshold = Number(get(config, 'shipping.freeThreshold', 0)) || 0;
        const days = Number(get(config, 'returns.days', 0)) || x.returnDays;
        const pays = (Array.isArray(config.payments) ? config.payments : []).map((p) => p && p.name).filter(Boolean);
        const methods = pays.length > 2
          ? t('{a}, {b} and more', { a: t(pays[0]).toLowerCase(), b: t(pays[1]) })
          : pays.map((n) => t(n)).join(' ' + t('or') + ' ');
        const items = [
          { icon: 'truck', title: x.deliveryTitle, text: threshold > 0 ? words(x.deliveryText, { amount: C.ltrText(roundMoney(threshold)) }) : words(x.deliveryTextNoFree), href: 'shipping-returns.html' },
          { icon: 'refresh', title: x.returnsTitle, text: words(x.returnsText, { days }), href: 'shipping-returns.html' },
          { icon: 'lock', title: x.secureTitle, text: pays.length ? words(x.secureText, { methods }) : '', href: '' },
          { icon: 'headset', title: x.helpTitle, text: words(x.helpText, { hours: store.hours || store.email || store.phone || '' }), href: 'contact.html' }
        ];
        return {
          className: 'home-trust',
          html: '<div class="container"><h2 class="u-sr-only">' + esc(t('Why shop with us')) + '</h2><ul class="home-trust__list list-plain">' +
            items.map((it) => {
              const title = it.href
                ? '<a href="' + esc(url(it.href)) + '">' + txt(it.title) + '</a>'
                : txt(it.title);
              return '<li class="feature home-trust__item"><span class="feature__icon">' + icon(it.icon, 22) + '</span>' +
                '<h3 class="feature__title">' + title + '</h3>' +
                (it.text ? '<p class="feature__text">' + esc(it.text) + '</p>' : '') + '</li>';
            }).join('') + '</ul></div>'
        };
      },

      categories() {
        const all = Shop.catalog.categories().filter((c) => c.count == null || c.count > 0);
        let list = all.filter((c) => c.featured);
        if (!list.length) list = all.slice(0, 6);
        if (!list.length) return null;
        return {
          className: 'section',
          html: '<div class="container">' + head(HOME.categories) +
            '<div class="home-cats" style="--cols: ' + Math.min(6, list.length) + '" data-reveal>' + list.map((c) => C.categoryCard(c)).join('') + '</div></div>'
        };
      },

      bestsellers() {
        const o = HOME.bestsellers;
        const list = Shop.catalog.bestsellers(o.count);
        if (!list.length) return null;
        return {
          className: 'section section--tint',
          html: '<div class="container">' + head(o) +
            '<div class="carousel home-products" data-carousel data-per-view="4" data-label="' + txt(o.title) + '">' +
            '<div class="carousel__track">' + slides(list.map((p) => C.productCard(p))) + '</div></div></div>'
        };
      },

      sale() {
        const o = HOME.sale;
        const list = Shop.catalog.onSale();
        if (!list.length) return null;
        const percent = Math.max.apply(null, list.map((p) => Shop.catalog.price(p).percentOff || 0));

        // The clock: a real date from HOME.sale.endsAt, or a few days from today.
        let ends = o.endsAt;
        if (!ends) {
          const d = new Date();
          d.setDate(d.getDate() + (o.demoDays || 3));
          const pad = (n) => String(n).padStart(2, '0');
          ends = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());   // counts to the end of that day
        }

        // The first discount code in the config that has not run out.
        const coupon = (Array.isArray(config.coupons) ? config.coupons : []).find((c) => Shop.cart.couponUsable(c));   // same rule as the cart
        let couponHtml = '';
        if (coupon) {
          couponHtml = '<div class="home-sale__coupon"><span>' + txt(o.couponText, { description: t(coupon.description || '') }) + '</span>' +
            '<span class="home-sale__code"><code>' + esc(coupon.code) + '</code>' +
            '<button type="button" class="btn btn--sm btn--ghost" data-copy="' + esc(coupon.code) + '" data-copy-msg="' +
            esc(t('Code {code} copied', { code: coupon.code })) + '" aria-label="' + esc(t('Copy code {code}', { code: coupon.code })) + '">' +
            icon('copy', 16) + '<span>' + esc(t('Copy')) + '</span></button></span></div>';
        }

        return {
          className: 'section home-sale-band',
          html: '<div class="container"><div class="home-sale" data-reveal>' +
            '<div class="home-sale__body">' +
              '<span class="eyebrow">' + txt(o.eyebrow) + '</span>' +
              '<h2 class="home-sale__title">' + txt(o.title) + '</h2>' +
              '<p class="home-sale__text">' + txt(o.text, { percent }) + '</p>' +
              '<div class="home-sale__clock" data-countdown-wrap><p class="home-sale__ends">' + txt(o.endsLabel) + '</p>' +
                '<div data-countdown="' + esc(ends) + '" data-countdown-hide></div></div>' +
              couponHtml +
              '<a class="btn btn--primary btn--lg" href="' + esc(url(o.buttonHref)) + '">' + txt(o.buttonLabel) + icon('arrow-right', 18) + '</a>' +
            '</div>' +
            '<div class="home-sale__media"><img src="' + esc(picture(o.image, 'sale')) + '" alt="" width="1200" height="600" loading="lazy" decoding="async">' +
              (percent > 0 ? '<span class="home-sale__badge"><span>' + esc(t('Up to')) + '</span><strong dir="ltr">-' + percent + '%</strong></span>' : '') +
            '</div>' +
          '</div></div>'
        };
      },

      new() {
        const o = HOME.newArrivals;
        const list = Shop.catalog.newArrivals(o.count);
        if (!list.length) return null;
        return {
          className: 'section',
          html: '<div class="container">' + head(o) + '<div data-reveal>' + C.productGrid(list, { columns: 4 }) + '</div></div>'
        };
      },

      featured() {
        const o = HOME.featured;
        const list = o.productCount > 0 ? Shop.catalog.featured(o.productCount) : [];
        const products = list.length
          ? '<div class="home-edit__products"><h3 class="home-edit__products-title">' + txt(o.productsTitle) + '</h3><ul class="list-plain">' +
            list.map((p) => '<li><a class="home-edit__product" href="' + esc(C.productUrl(p)) + '">' +
              C.productImage(p, { size: 120, className: 'home-edit__product-img', alt: '' }) +
              '<div class="home-edit__product-body"><span class="home-edit__product-name">' + C.bdi(esc(p.name)) + '</span>' + C.price(p) + '</div>' +
              icon('chevron-right', 18) + '</a></li>').join('') + '</ul></div>'
          : '';
        const points = (o.points || []).length
          ? '<ul class="home-edit__points list-plain">' + o.points.map((p) => '<li>' + icon('check', 18) + '<span>' + txt(p) + '</span></li>').join('') + '</ul>'
          : '';
        return {
          className: 'section section--tint',
          html: '<div class="container"><div class="split home-edit" data-reveal>' +
            '<div class="home-edit__media"><img src="' + esc(picture(o.image, 'room')) + '" alt="" width="1200" height="600" loading="lazy" decoding="async"></div>' +
            '<div class="home-edit__body stack">' +
              '<div><span class="eyebrow">' + txt(o.eyebrow) + '</span><h2 class="home-edit__title">' + txt(o.title) + '</h2></div>' +
              '<p class="lead">' + txt(o.text) + '</p>' + points + products +
              '<a class="btn btn--secondary" href="' + esc(url(o.buttonHref)) + '">' + txt(o.buttonLabel) + '</a>' +
            '</div></div></div>'
        };
      },

      testimonials() {
        const list = (Shop.data.testimonials || []).filter((q) => q && q.quote);
        if (!list.length) return null;
        const o = HOME.testimonials;
        const cards = list.map((q) => '<figure class="card home-quote">' +
          (q.rating ? '<div class="home-quote__stars">' + Shop.ui.stars(q.rating, { size: 18 }) + '</div>' : '') +
          '<blockquote class="home-quote__text"><p dir="auto">' + esc(q.quote) + '</p></blockquote>' +
          '<figcaption class="home-quote__who"><span class="avatar"><img src="' + esc(Shop.art.avatar(q.name || '')) + '" alt="" width="40" height="40" loading="lazy"></span>' +
          '<span class="home-quote__meta"><strong>' + esc(q.name || '') + '</strong>' + (q.role ? '<span>' + esc(q.role) + '</span>' : '') + '</span></figcaption></figure>');
        return {
          className: 'section',
          html: '<div class="container">' + head(o) +
            '<div class="carousel home-quotes" data-carousel data-per-view="3" data-label="' + txt(o.title) + '">' +
            '<div class="carousel__track">' + slides(cards) + '</div></div></div>'
        };
      },

      journal() {
        const o = HOME.journal;
        const list = (Shop.data.posts || []).slice()
          .sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))).slice(0, o.count);
        if (!list.length) return null;
        return {
          className: 'section section--tint',
          html: '<div class="container">' + head(o) + '<div class="grid grid--3 home-journal" data-reveal>' + list.map((p) => C.postCard(p)).join('') + '</div></div>'
        };
      },

      brands() {
        const list = Shop.catalog.brands();
        if (list.length < 2) return null;
        return {
          className: 'section home-brands-band',
          html: '<div class="container">' + head(HOME.brands) + '<ul class="home-brands list-plain" data-reveal>' +
            list.map((b) => '<li><a class="home-brand" href="' + esc(url('shop.html', { brand: b.name })) + '">' +
              '<span class="home-brand__name">' + esc(b.name) + '</span>' +
              '<span class="home-brand__count">' + esc(b.count === 1 ? t('1 item') : t('{n} items', { n: b.count })) + '</span></a></li>').join('') +
            '</ul></div>'
        };
      },

      recent() {
        if (!feature('recentlyViewed') || !Shop.recent) return null;
        const list = Shop.recent.items(HOME.recent.count);
        if (!list.length) return null;
        return {
          className: 'section section--tint',
          html: '<div class="container">' + head(HOME.recent) + C.productGrid(list, { columns: 4 }) + '</div>'
        };
      },

      newsletter() {
        if (!Shop.newsletter) return null;
        const o = HOME.newsletter;
        return {
          className: 'section home-news-band',
          html: '<div class="container"><div class="banner banner--accent home-news" data-reveal>' +
            '<div class="home-news__text"><h2>' + txt(o.title) + '</h2><p>' + txt(o.text) + '</p></div>' +
            '<form class="home-news__form" data-newsletter-form novalidate>' +
              '<label class="u-sr-only" for="home-news-email">' + esc(t('Email address')) + '</label>' +
              '<div class="input-group"><input class="input input--lg" id="home-news-email" type="email" name="email" autocomplete="email" inputmode="email" placeholder="' +
              esc(t('Your email')) + '" required><button type="submit" class="btn btn--primary btn--lg">' + txt(o.buttonLabel) + '</button></div>' +
            '</form></div></div>'
        };
      }
    };

    /* ---- Fill every band that index.html asks for ------------------------- */

    qsa('[data-home]').forEach((el) => {
      const name = el.getAttribute('data-home');
      let band = null;
      try {
        band = typeof bands[name] === 'function' ? bands[name]() : null;
      } catch (err) {
        console.error('[shop] home band "' + name + '" failed', err);
      }
      if (!band || !band.html) { el.remove(); return; }             // nothing to show: the band is left out
      el.className = band.className + ' home-band home-band--' + name;
      el.innerHTML = band.html;
    });
    Shop.ui.init(qs('#main'));
    C.sync(qs('#main'));

    /* ---- Search engines ---------------------------------------------------- */

    const siteUrl = String(get(config, 'seo.siteUrl', '') || '').replace(/\/+$/, '');
    const abs = (path) => (Shop.seo.absolute ? Shop.seo.absolute(path) : (siteUrl ? siteUrl + '/' + path : path));
    const organization = {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: store.name || '',
      url: siteUrl || abs('index.html')
    };
    if (store.tagline) organization.description = store.tagline;
    if (store.email) organization.email = store.email;
    if (store.phone) organization.telephone = store.phone;
    if (store.address) organization.address = store.address;
    if (store.logoImage) organization.logo = abs(store.logoImage);
    const sameAs = (Array.isArray(config.social) ? config.social : []).map((s) => s && s.href).filter((h) => /^https?:\/\//i.test(h || ''));
    if (sameAs.length) organization.sameAs = sameAs;

    const website = {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: store.name || '',
      url: siteUrl || abs('index.html'),
      potentialAction: {
        '@type': 'SearchAction',
        target: abs('shop.html') + '?q={search_term_string}',
        'query-input': 'required name=search_term_string'
      }
    };

    Shop.seo.set({
      title: t(store.tagline || '') || t('Home'),
      description: get(config, 'seo.description', '') || t(store.tagline || ''),
      jsonLd: [organization, website]
    });

    /* ---- One-time newsletter pop-up ---------------------------------------- */

    function popupHtml() {
      const o = HOME.popup;
      const coupon = (Array.isArray(config.coupons) ? config.coupons : []).find((c) => Shop.cart.couponUsable(c));     // same rule as the cart
      return '<div class="home-popup">' +
        '<div class="home-popup__media"><img src="' + esc(Shop.art.banner('journal')) + '" alt="" width="1200" height="600"></div>' +
        '<div class="home-popup__body">' +
          '<span class="eyebrow">' + txt(o.eyebrow) + '</span>' +
          '<h2 class="home-popup__title" id="home-popup-title">' + txt(o.title) + '</h2>' +
          '<p>' + txt(o.text) + (coupon ? ' <strong>' + txt(o.couponText, { description: t(coupon.description || ''), code: coupon.code }) + '</strong>' : '') + '</p>' +
          '<form class="home-popup__form" data-newsletter-form novalidate>' +
            '<label class="u-sr-only" for="home-popup-email">' + esc(t('Email address')) + '</label>' +
            '<input class="input" id="home-popup-email" type="email" name="email" autocomplete="email" inputmode="email" placeholder="' + esc(t('Your email')) + '" required>' +
            '<button type="submit" class="btn btn--primary btn--block">' + txt(o.buttonLabel) + '</button>' +
          '</form>' +
          '<button type="button" class="link home-popup__no" data-modal-close>' + txt(o.declineLabel) + '</button>' +
          (o.note ? '<p class="home-popup__note">' + txt(o.note) + '</p>' : '') +
        '</div></div>';
    }

    function setUpPopup() {
      if (!feature('newsletterPopup') || !Shop.newsletter || !Shop.ui || !Shop.store) return;
      if (Shop.store.get(POPUP_KEY, false)) return;                  // already shown once in this browser
      if (Shop.newsletter.list().length) return;                    // already signed up here

      let shown = false;
      let timer = 0;
      let modal = null;

      const stop = () => {
        clearTimeout(timer);
        window.removeEventListener('scroll', onScroll);
      };

      const show = () => {
        if (shown) return;
        // Never on top of another pop-up, the cart or a menu: try again a little later.
        if (document.querySelector('.modal.is-open, .drawer.is-open')) {
          clearTimeout(timer);
          timer = setTimeout(show, 4000);
          return;
        }
        shown = true;
        stop();
        Shop.store.set(POPUP_KEY, true);
        modal = Shop.ui.modal({
          title: '',
          label: words(HOME.popup.title),
          size: 'sm',
          className: 'modal--newsletter',
          content: popupHtml()
        });
        if (modal && modal.panel) {
          modal.panel.removeAttribute('aria-label');
          modal.panel.setAttribute('aria-labelledby', 'home-popup-title');
        }
      };

      const onScroll = throttle(() => {
        const room = document.documentElement.scrollHeight - window.innerHeight;
        if (room > 0 && window.scrollY / room >= (HOME.popup.scrollPercent || 40) / 100) show();
      }, 200);

      timer = setTimeout(show, Math.max(1, HOME.popup.delaySeconds || 6) * 1000);
      window.addEventListener('scroll', onScroll, { passive: true });

      // Signed up (in the pop-up or anywhere else): no need for the pop-up any more.
      Shop.on('newsletter:change', (e) => {
        if (e && e.action === 'unsubscribe') return;
        stop();
        shown = true;
        Shop.store.set(POPUP_KEY, true);
        if (modal) setTimeout(() => modal.close(), 900);
      });
    }

    setUpPopup();
  });
})();

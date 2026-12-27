/* ==========================================================================
   SEO  -  the page title and the hidden tags that Google, WhatsApp, Facebook
   and others read when your page is found or shared.

   Shop.seo
     set({title, description, image, canonical, jsonLd})
         title        'Oslo lounge chair'  ->  browser tab shows 'Oslo lounge chair | Your shop'
                      (the pattern is seo.titleTemplate in config/store.config.js)
         description  one or two sentences for search results
         image        picture shown when the page is shared (a real photo file, not a drawing)
         canonical    the "official" address of this page (worked out for you when left empty)
         jsonLd       structured data: one object or a list (see the two helpers below)
       Only what you pass is changed; call it again any time.
     productJsonLd(product)     structured data for a product page (price, stock, rating)
     breadcrumbJsonLd(items)    structured data for a breadcrumb trail [{label, href?}]
     absolute(href)             full web address of a page or file   (extra)

   Pages that never call set() still get the title pattern and share tags.

   Before going live put your real web address in config/store.config.js:
     seo: { siteUrl: 'https://www.yourshop.com' }

   Safe to change: nothing here; edit `seo` in config/store.config.js.
   ========================================================================== */
(function () {
  'use strict';

  const Shop = window.Shop = window.Shop || {};
  const TRACKING = /^(utm_|gclid$|fbclid$|msclkid$|ref$|mc_)/i;       // left out of the official address

  function conf(path, fallback) {
    let cur = Shop.config || {};
    const parts = path.split('.');
    for (let i = 0; i < parts.length; i++) {
      if (cur == null) return fallback;
      cur = cur[parts[i]];
    }
    return cur == null || cur === '' ? fallback : cur;
  }

  function siteUrl() { return String(conf('seo.siteUrl', '')).replace(/\/+$/, ''); }
  function storeName() { return String(conf('store.name', '')); }

  /* ---- Addresses --------------------------------------------------------- */

  // 'product.html?id=p001' or '../product.html' -> 'https://www.yourshop.com/product.html?id=p001'
  function absolute(href) {
    const text = String(href == null ? '' : href);
    if (!text) return '';
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(text)) return text;       // already complete (https:, data:, mailto: ...)
    const site = siteUrl();
    if (site) {
      const path = text.replace(/^(\.\.?\/)+/, '').replace(/^\/+/, '');
      return site + '/' + path;
    }
    try { return new URL(text, window.location.href).href; } catch (e) { return text; }
  }

  // The address of the page being viewed, measured from the shop's main folder.
  function currentPath() {
    const loc = window.location || {};
    const segments = String(loc.pathname || '').split('/').filter(Boolean);
    const depth = (String(Shop.root || '').match(/\.\.\//g) || []).length;
    let path = segments.slice(-(depth + 1)).join('/');
    if (/(^|\/)index\.html?$/i.test(path)) path = path.replace(/index\.html?$/i, '');
    const keep = String(loc.search || '').replace(/^\?/, '').split('&')
      .filter((pair) => pair && !TRACKING.test(pair.split('=')[0]));
    return path + (keep.length ? '?' + keep.join('&') : '');
  }

  function defaultCanonical() {
    const site = siteUrl();
    return site ? site + '/' + currentPath() : '';
  }

  /* ---- Tags in <head> ---------------------------------------------------- */

  function head() { return document.head || document.getElementsByTagName('head')[0] || document.documentElement; }

  function setMeta(attr, key, content) {
    const h = head();
    if (!h) return;
    let el = h.querySelector('meta[' + attr + '="' + key + '"]');
    if (content == null || content === '') {
      if (el && el.parentNode) el.parentNode.removeChild(el);
      return;
    }
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute(attr, key);
      h.appendChild(el);
    }
    el.setAttribute('content', String(content));
  }

  function getMeta(attr, key) {
    const h = head();
    const el = h ? h.querySelector('meta[' + attr + '="' + key + '"]') : null;
    return el ? (el.getAttribute('content') || '') : '';
  }

  function setCanonical(href) {
    const h = head();
    if (!h) return;
    let el = h.querySelector('link[rel="canonical"]');
    if (!href) {
      if (el && el.parentNode) el.parentNode.removeChild(el);
      return;
    }
    if (!el) {
      el = document.createElement('link');
      el.setAttribute('rel', 'canonical');
      h.appendChild(el);
    }
    el.setAttribute('href', href);
  }

  function setJsonLd(data) {
    const h = head();
    if (!h) return;
    let el = h.querySelector('script#shop-jsonld') || document.getElementById('shop-jsonld');
    const list = (Array.isArray(data) ? data : [data]).filter((x) => x && typeof x === 'object');
    if (!list.length) {
      if (el && el.parentNode) el.parentNode.removeChild(el);
      return;
    }
    if (!el) {
      el = document.createElement('script');
      el.setAttribute('type', 'application/ld+json');
      el.setAttribute('id', 'shop-jsonld');
      h.appendChild(el);
    }
    // "<" is written as \u003c so the data can never close the script tag early.
    el.textContent = JSON.stringify(list.length === 1 ? list[0] : list).replace(/</g, '\\u003c');
  }

  function fullTitle(title) {
    const name = storeName();
    const text = String(title == null ? '' : title).trim();
    if (!text) return name;
    if (name && text.indexOf(name) >= 0) return text;                  // already carries the shop name
    const template = String(conf('seo.titleTemplate', name ? '%s | ' + name : '%s'));
    // {store} in the pattern is the shop name, so renaming the shop renames every tab title
    return template.indexOf('%s') >= 0 ? template.replace(/\{store\}/g, () => name).replace('%s', () => text) : text;
  }

  let wasSet = false;
  let givenCanonical = '';        // an address a page gave once stays until it gives another

  function set(opts) {
    const o = opts || {};
    wasSet = true;
    const has = (k) => Object.prototype.hasOwnProperty.call(o, k);

    if (has('title') || !document.title) document.title = fullTitle(o.title);
    const title = document.title;

    let description = has('description') && o.description ? String(o.description) : '';
    if (!description) description = getMeta('name', 'description') || String(conf('seo.description', ''));
    description = description.replace(/\s+/g, ' ').trim();
    if (description.length > 300) description = description.slice(0, 297).replace(/\s+\S*$/, '') + '...';
    setMeta('name', 'description', description);

    if (has('canonical')) givenCanonical = o.canonical ? absolute(o.canonical) : '';
    const canonical = givenCanonical || defaultCanonical();
    setCanonical(canonical);

    const types = has('jsonLd') ? (Array.isArray(o.jsonLd) ? o.jsonLd : [o.jsonLd]) : null;
    const isProduct = !!types && types.some((x) => x && x['@type'] === 'Product');

    setMeta('property', 'og:title', title);
    setMeta('property', 'og:description', description);
    setMeta('property', 'og:site_name', storeName());
    if (has('jsonLd') || !getMeta('property', 'og:type')) setMeta('property', 'og:type', isProduct ? 'product' : 'website');
    if (canonical) setMeta('property', 'og:url', canonical);
    if (has('image')) {
      // Drawn pictures (data: addresses) can not be fetched by other sites, so they are left out.
      const image = o.image && !/^data:/i.test(o.image) ? absolute(o.image) : '';
      setMeta('property', 'og:image', image);
      setMeta('name', 'twitter:card', image ? 'summary_large_image' : 'summary');
    } else if (!getMeta('name', 'twitter:card')) {
      setMeta('name', 'twitter:card', 'summary');
    }

    if (has('jsonLd')) setJsonLd(o.jsonLd);
  }

  /* ---- Structured data helpers ------------------------------------------- */

  function productJsonLd(product) {
    const p = product && typeof product === 'object' ? product : (Shop.catalog ? Shop.catalog.get(product) : null);
    if (!p) return null;
    const pageUrl = absolute((Shop.util ? Shop.util.url('product.html', { id: p.slug || p.id }) : 'product.html?id=' + encodeURIComponent(p.slug || p.id)));
    const data = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: p.name,
      description: String(p.short || p.description || '').replace(/\s+/g, ' ').trim(),
      sku: p.sku || p.id,
      url: pageUrl
    };
    if (p.brand) data.brand = { '@type': 'Brand', name: p.brand };
    if (p.category) {
      const cat = Shop.catalog && Shop.catalog.category ? Shop.catalog.category(p.category) : null;
      data.category = cat && cat.name ? cat.name : p.category;
    }
    const photos = (Array.isArray(p.images) ? p.images : []).filter((src) => src && !/^data:/i.test(src)).map(absolute);
    if (photos.length) data.image = photos;
    const colours = (Array.isArray(p.colors) ? p.colors : []).map((c) => c && c.name).filter(Boolean);
    if (colours.length) data.color = colours.join(', ');

    const price = Number(p.price) || 0;
    data.offers = {
      '@type': 'Offer',
      url: pageUrl,
      price: price.toFixed(2),
      priceCurrency: String(conf('currency.base', 'USD')),
      availability: Number(p.stock) > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition'
    };
    const seller = storeName();
    if (seller) data.offers.seller = { '@type': 'Organization', name: seller };

    let avg = Number(p.rating) || 0, count = Number(p.reviewCount) || 0;
    try {
      if (Shop.reviews && typeof Shop.reviews.summary === 'function') {
        const s = Shop.reviews.summary(p.id);
        if (s && s.count > 0) { avg = Number(s.avg) || 0; count = Number(s.count) || 0; }
      }
    } catch (e) { /* keep the product's own numbers */ }
    if (count > 0 && avg > 0) {
      data.aggregateRating = {
        '@type': 'AggregateRating',
        ratingValue: Math.round(avg * 10) / 10,
        reviewCount: Math.round(count),
        bestRating: 5,
        worstRating: 1
      };
    }
    return data;
  }

  function breadcrumbJsonLd(items) {
    const list = (Array.isArray(items) ? items : []).filter((x) => x && (x.label || x.name));
    return {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: list.map((item, i) => {
        const entry = { '@type': 'ListItem', position: i + 1, name: String(item.label || item.name) };
        if (item.href) entry.item = absolute(item.href);
        return entry;
      })
    };
  }

  Shop.seo = { set, productJsonLd, breadcrumbJsonLd, absolute };

  // Pages that did not call set() still get the title pattern and the share tags.
  if (typeof Shop.on === 'function') {
    Shop.on('ready', function () {
      if (wasSet) return;
      try { set(document.title ? { title: document.title } : {}); } catch (e) { /* never block the page */ }
    });
  }
})();

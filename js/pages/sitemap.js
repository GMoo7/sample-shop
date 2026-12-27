/* ==========================================================================
   SITE MAP  (sitemap.html)
   Builds the list of every page. Categories and journal articles are added by
   themselves from your data. The other pages are listed in GROUPS below.

   Safe to change: GROUPS. To add a page, add a line
       { label: 'Name shown', href: 'file-name.html' },
   to the group it belongs in. To hide a page, delete its line. To hide a whole
   group (for example Admin), delete it from the list.
   ========================================================================== */
(function () {
  'use strict';

  /* Every page that is not a category or an article.
     'categories' and 'posts' are filled in from your data. */
  const GROUPS = [
    { title: 'Shop', links: [
      { label: 'Home', href: 'index.html' },
      { label: 'All products', href: 'shop.html' },
      { label: 'New in', href: 'shop.html?filter=new' },
      { label: 'Bestsellers', href: 'shop.html?filter=bestsellers' },
      { label: 'Sale', href: 'shop.html?filter=sale' },
      { label: 'Brands', href: 'brands.html' },
      { label: 'Gift cards', href: 'gift-cards.html' },
      { label: 'Cart', href: 'cart.html' },
      { label: 'Checkout', href: 'checkout.html' },
      { label: 'Wishlist', href: 'wishlist.html' },
      { label: 'Compare products', href: 'compare.html' }
    ] },
    { title: 'Categories', fill: 'categories' },
    { title: 'Your account', links: [
      { label: 'Sign in', href: 'login.html' },
      { label: 'Create an account', href: 'register.html' },
      { label: 'Forgot your password', href: 'forgot-password.html' },
      { label: 'My account', href: 'account.html' },
      { label: 'My orders', href: 'account.html#orders' },
      { label: 'My addresses', href: 'account.html#addresses' },
      { label: 'Track your order', href: 'track-order.html' }
    ] },
    { title: 'Help', links: [
      { label: 'Contact us', href: 'contact.html' },
      { label: 'Questions and answers', href: 'faq.html' },
      { label: 'Delivery and returns', href: 'shipping-returns.html' },
      { label: 'Care guide', href: 'care-guide.html' },
      { label: 'Our stores', href: 'stores.html' }
    ] },
    { title: 'Company', links: [
      { label: 'About us', href: 'about.html' },
      { label: 'Journal', href: 'blog.html' },
      { label: 'Careers', href: 'careers.html' },
      { label: 'Privacy policy', href: 'privacy.html' },
      { label: 'Terms and conditions', href: 'terms.html' },
      { label: 'Site map', href: 'sitemap.html' }
    ] },
    { title: 'Journal articles', fill: 'posts' },
    /* For the shop owner. Delete this group if you do not want it listed. */
    { title: 'Admin', note: 'For the shop owner.', links: [
      { label: 'Dashboard', href: 'admin/index.html' },
      { label: 'Products', href: 'admin/products.html' },
      { label: 'Orders', href: 'admin/orders.html' },
      { label: 'Customers', href: 'admin/customers.html' },
      { label: 'Discounts', href: 'admin/discounts.html' },
      { label: 'Look and feel', href: 'admin/customizer.html' },
      { label: 'Backup and data', href: 'admin/data.html' }
    ] }
  ];

  Shop.ready(function () {
    const { esc, qs, qsa, url, slugify } = Shop.util;
    const t = Shop.i18n.t;
    const storeName = (Shop.config.store && Shop.config.store.name) || '';

    qsa('[data-fill="storeName"]').forEach((el) => { if (storeName) el.textContent = storeName; });

    Shop.seo.set({
      title: t('Site map'),
      description: t('Every page of {storeName} in one list.', { storeName: storeName })
    });

    const crumbs = qs('[data-breadcrumbs]');
    if (crumbs) {
      crumbs.innerHTML = Shop.components.breadcrumbs([
        { label: t('Home'), href: url('index.html') },
        { label: t('Site map') }
      ]);
    }

    /* Links that come from your data. */
    function fromData(kind) {
      if (kind === 'categories') {
        return Shop.catalog.categories().map((c) => ({ label: t(c.name), href: 'shop.html?category=' + encodeURIComponent(c.slug), plain: true }));
      }
      if (kind === 'posts') {
        return (Array.isArray(Shop.data.posts) ? Shop.data.posts.slice() : [])
          .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))
          .map((p) => ({ label: p.title, href: 'blog-post.html?slug=' + encodeURIComponent(p.slug), plain: true }));
      }
      return [];
    }

    const box = qs('[data-sitemap]');
    if (!box) return;
    box.innerHTML = GROUPS.map((group) => {
      const links = (group.fill ? fromData(group.fill) : group.links || []).filter((l) => l && l.label && l.href);
      if (!links.length) return '';
      const id = 'sitemap-' + slugify(group.title);
      return '<section class="sitemap__group" aria-labelledby="' + esc(id) + '">' +
        '<h2 class="sitemap__title" id="' + esc(id) + '">' + esc(t(group.title)) + '</h2>' +
        (group.note ? '<p class="text-muted text-sm u-mb-3">' + esc(t(group.note)) + '</p>' : '') +
        '<ul class="sitemap__list">' + links.map((l) =>
          '<li><a href="' + esc(url(l.href)) + '">' + esc(l.plain ? l.label : t(l.label)) + '</a></li>').join('') +
        '</ul></section>';
    }).join('');
  });
})();

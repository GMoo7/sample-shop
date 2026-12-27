/* ==========================================================================
   PAGE NOT FOUND  (404.html)
   The message and the search box are written in 404.html. This script adds
   the popular categories and the bestsellers underneath, so a lost visitor
   has somewhere to go.

   Safe to change: CATEGORY_COUNT and PRODUCT_COUNT (how many of each to show)
   and the wording inside t('...').
   ========================================================================== */
(function () {
  'use strict';

  const CATEGORY_COUNT = 4;     // popular categories shown
  const PRODUCT_COUNT = 4;      // bestsellers shown

  Shop.ready(function () {
    const { qs } = Shop.util;
    const t = Shop.i18n.t;

    Shop.seo.set({
      title: t('Page not found'),
      description: t('This page does not exist. Search the shop or browse our most popular categories.')
    });

    /* ---- Popular categories: the ones with the most products --------------- */
    const products = Shop.catalog.all();
    const categories = Shop.catalog.categories()
      .map((c) => ({ category: c, count: products.filter((p) => p.category === c.slug).length }))
      .filter((x) => x.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, CATEGORY_COUNT);

    const catSection = qs('[data-popular-categories]');
    const catGrid = qs('[data-category-grid]');
    if (catSection && catGrid && categories.length) {
      catGrid.innerHTML = categories.map((x) => Shop.components.categoryCard(x.category)).join('');
      catSection.hidden = false;
    }

    /* ---- Bestsellers -------------------------------------------------------- */
    const best = Shop.catalog.bestsellers(PRODUCT_COUNT);
    const bestSection = qs('[data-bestsellers]');
    const bestGrid = qs('[data-bestseller-grid]');
    if (bestSection && bestGrid && best.length) {
      bestGrid.innerHTML = Shop.components.productGrid(best, { columns: 4 });
      bestSection.hidden = false;
    }
  });
})();

/* ==========================================================================
   ONE JOURNAL ARTICLE  (blog-post.html?slug=the-article-name)
   Shows one article from the "posts" list in data/content.js: picture, title,
   text, share buttons, the author, the older and newer article, more articles
   on the same topics and a row of products that go with it.

   How the products are picked ("Shop the story"): products drawn with the same
   shape as the article picture, products in a category named like one of the
   article's topics, and products tagged like one of its topics. If nothing
   fits, the bestsellers are shown.

   Safe to change: the numbers below and the wording inside t('...').
   The articles themselves: edit data/content.js.
   ========================================================================== */
(function () {
  'use strict';

  const PRODUCTS_SHOWN = 4;       // products under the article
  const RELATED_SHOWN = 3;        // "Keep reading" cards

  Shop.ready(function () {
    const { esc, qs, param, url, formatDate, slugify } = Shop.util;
    const t = Shop.i18n.t;
    const icon = Shop.icon;
    const storeName = (Shop.config.store && Shop.config.store.name) || '';

    const posts = (Array.isArray(Shop.data.posts) ? Shop.data.posts : [])
      .filter((p) => p && p.slug && p.title)
      .slice()
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));   // newest first

    const slug = String(param('slug') || '').trim();
    const index = posts.findIndex((p) => p.slug === slug);
    const post = index >= 0 ? posts[index] : null;
    const crumbs = qs('[data-breadcrumbs]');

    /* ---- No such article --------------------------------------------------- */
    if (!post) {
      Shop.seo.set({ title: t('Article not found'), description: t('This article could not be found.') });
      const robots = document.createElement('meta');
      robots.name = 'robots';
      robots.content = 'noindex';
      document.head.appendChild(robots);
      if (crumbs) {
        crumbs.innerHTML = Shop.components.breadcrumbs([
          { label: t('Home'), href: url('index.html') },
          { label: t('Journal'), href: url('blog.html') },
          { label: t('Article not found') }
        ]);
      }
      const missing = qs('[data-post-missing]');
      if (missing) {
        const iconBox = qs('[data-post-missing-icon]', missing);
        if (iconBox) iconBox.innerHTML = icon('search', 32);
        const latest = qs('[data-post-latest]', missing);
        if (latest) latest.innerHTML = posts.slice(0, RELATED_SHOWN).map((p) => Shop.components.postCard(p)).join('');
        missing.hidden = false;
      }
      return;
    }

    /* ---- Head: topics, title, intro, author and date ----------------------- */
    const tags = Array.isArray(post.tags) ? post.tags : [];
    const member = (Array.isArray(Shop.data.team) ? Shop.data.team : []).find((m) => m && m.name === post.author) || null;
    const pageUrl = url('blog-post.html', { slug: post.slug });
    const shareUrl = /^https?:/i.test(location.href) ? location.href.split('#')[0] : Shop.seo.absolute(pageUrl);
    const words = (Array.isArray(post.body) ? post.body : []).map((b) =>
      (typeof b === 'string' ? b : b && (b.h || b.quote || (Array.isArray(b.list) ? b.list.join(' ') : '')) || '')).join(' ').split(/\s+/).filter(Boolean).length;

    if (crumbs) {
      crumbs.innerHTML = Shop.components.breadcrumbs([
        { label: t('Home'), href: url('index.html') },
        { label: t('Journal'), href: url('blog.html') },
        { label: post.title }
      ]);
    }

    Shop.seo.set({
      title: post.title,
      description: post.excerpt || '',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: post.title,
        description: post.excerpt || undefined,
        datePublished: post.date || undefined,
        dateModified: post.date || undefined,
        author: post.author ? { '@type': 'Person', name: post.author } : undefined,
        publisher: storeName ? { '@type': 'Organization', name: storeName } : undefined,
        mainEntityOfPage: Shop.seo.absolute(pageUrl),
        keywords: tags.length ? tags.join(', ') : undefined,
        wordCount: words || undefined
      }
    });

    const set = (selector, html) => { const el = qs(selector); if (el) el.innerHTML = html; return el; };

    set('[data-post-tags]', tags.map((tag) =>
      '<a class="chip" href="' + esc(url('blog.html', { tag: tag })) + '">' + esc(tag) + '</a>').join(''));
    set('[data-post-title]', esc(post.title));
    const excerpt = set('[data-post-excerpt]', esc(post.excerpt || ''));
    if (excerpt && !post.excerpt) excerpt.hidden = true;

    const meta = [];
    if (post.author) {
      meta.push('<span class="post-meta__author"><img class="avatar avatar--sm" src="' + esc(Shop.art.avatar(post.author)) +
        '" alt="" width="32" height="32">' + esc(post.author) + '</span>');
    }
    if (post.date) meta.push('<time datetime="' + esc(post.date) + '">' + esc(formatDate(post.date, { year: 'numeric', month: 'long', day: 'numeric' })) + '</time>');
    if (post.readMinutes) meta.push('<span>' + esc(t('{n} min read', { n: post.readMinutes })) + '</span>');
    set('[data-post-meta]', meta.join(''));

    const image = qs('[data-post-image]');
    if (image) image.src = Shop.art.post(post);

    /* ---- The text ---------------------------------------------------------- */
    function block(b) {
      if (typeof b === 'string') return b.trim() ? '<p>' + esc(b) + '</p>' : '';
      if (!b || typeof b !== 'object') return '';
      if (b.h) return '<h2>' + esc(b.h) + '</h2>';
      if (b.quote) return '<blockquote><p>' + esc(b.quote) + '</p></blockquote>';
      if (Array.isArray(b.list)) return '<ul>' + b.list.map((item) => '<li>' + esc(item) + '</li>').join('') + '</ul>';
      return '';
    }
    set('[data-post-body]', (Array.isArray(post.body) ? post.body : []).map(block).join(''));

    /* ---- Share buttons ----------------------------------------------------- */
    const enc = encodeURIComponent;
    const shareText = post.title + (storeName ? ' - ' + storeName : '');
    const SHARE = [
      { name: 'Email', icon: 'mail', href: 'mailto:?subject=' + enc(post.title) + '&body=' + enc(shareText + '\n\n' + shareUrl) },
      { name: 'WhatsApp', icon: 'whatsapp', href: 'https://wa.me/?text=' + enc(shareText + ' ' + shareUrl) },
      { name: 'Facebook', icon: 'facebook', href: 'https://www.facebook.com/sharer/sharer.php?u=' + enc(shareUrl) },
      { name: 'X', icon: 'x-twitter', href: 'https://twitter.com/intent/tweet?text=' + enc(shareText) + '&url=' + enc(shareUrl) },
      { name: 'Pinterest', icon: 'pinterest', href: 'https://pinterest.com/pin/create/button/?url=' + enc(shareUrl) + '&description=' + enc(shareText) }
    ];
    set('[data-post-share]',
      '<li><button class="btn btn--outline btn--sm" type="button" data-copy="' + esc(shareUrl) + '" data-copy-msg="' + esc(t('Link copied')) + '">' +
        icon('link', 16) + '<span>' + esc(t('Copy link')) + '</span></button></li>' +
      SHARE.map((s) => {
        const label = esc(t('Share by {name}', { name: s.name }));
        const outside = /^https?:/.test(s.href) ? ' target="_blank" rel="noopener noreferrer"' : '';
        return '<li><a class="btn btn--outline btn--sm btn--icon" href="' + esc(s.href) + '"' + outside + ' aria-label="' + label + '" title="' + label + '">' + icon(s.icon, 18) + '</a></li>';
      }).join(''));

    /* ---- Author ------------------------------------------------------------ */
    const authorBox = qs('[data-post-author]');
    if (authorBox) {
      if (post.author) {
        authorBox.innerHTML =
          '<img class="avatar avatar--lg" src="' + esc(Shop.art.avatar(post.author)) + '" alt="" width="64" height="64" loading="lazy">' +
          '<div><p class="author-box__label">' + esc(t('Written by')) + '</p>' +
          '<p class="author-box__name">' + esc(post.author) + '</p>' +
          (member && member.role ? '<p class="author-box__role">' + esc(member.role) + '</p>' : '') +
          (member && member.bio ? '<p class="author-box__bio">' + esc(member.bio) + '</p>' : '') + '</div>';
      } else {
        authorBox.hidden = true;
      }
    }

    /* ---- Older and newer article ------------------------------------------- */
    const older = posts[index + 1] || null;
    const newer = posts[index - 1] || null;
    const navLink = (p, kind) => {
      if (!p) return '';
      const arrow = kind === 'prev' ? icon('arrow-left', 16) : icon('arrow-right', 16);
      const label = esc(kind === 'prev' ? t('Older article') : t('Newer article'));
      return '<a class="post-nav__link post-nav__link--' + kind + '" href="' + esc(url('blog-post.html', { slug: p.slug })) + '" rel="' + kind + '">' +
        '<span class="post-nav__dir">' + (kind === 'prev' ? arrow + label : label + arrow) + '</span>' +
        '<span class="post-nav__title">' + esc(p.title) + '</span></a>';
    };
    const nav = set('[data-post-nav]', navLink(older, 'prev') + navLink(newer, 'next'));
    if (nav && !older && !newer) nav.hidden = true;

    const article = qs('[data-post]');
    if (article) article.hidden = false;

    /* ---- Shop the story ----------------------------------------------------- */
    const productsBox = qs('[data-post-products]');
    if (productsBox) {
      const wanted = tags.map((tag) => String(tag).toLowerCase());
      const wantedSlugs = wanted.map((tag) => slugify(tag));
      const categories = Shop.catalog.categories();
      const categoryHit = {};
      categories.forEach((c) => {
        if (wanted.indexOf(String(c.name).toLowerCase()) >= 0 || wantedSlugs.indexOf(c.slug) >= 0) categoryHit[c.slug] = true;
      });
      const scored = Shop.catalog.all().filter((p) => Shop.catalog.inStock(p)).map((p) => {
        let score = 0;
        if (post.shape && p.shape === post.shape) score += 3;
        if (categoryHit[p.category]) score += 2;
        if ((p.tags || []).some((tag) => wantedSlugs.indexOf(slugify(tag)) >= 0)) score += 2;
        return { p: p, score: score };
      }).filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score || (Number(b.p.sold) || 0) - (Number(a.p.sold) || 0));
      const picked = scored.slice(0, PRODUCTS_SHOWN).map((x) => x.p);
      if (picked.length < PRODUCTS_SHOWN) {
        Shop.catalog.bestsellers(PRODUCTS_SHOWN * 2).forEach((p) => {
          if (picked.length < PRODUCTS_SHOWN && picked.indexOf(p) < 0 && !picked.some((x) => x.id === p.id)) picked.push(p);
        });
      }
      if (picked.length) {
        productsBox.innerHTML = Shop.components.productGrid(picked, { columns: 4 });
        qs('[data-post-products-section]').hidden = false;
      }
    }

    /* ---- Keep reading ------------------------------------------------------ */
    const relatedBox = qs('[data-post-related]');
    if (relatedBox) {
      const others = posts.filter((p) => p !== post);
      const shared = (p) => (p.tags || []).filter((tag) => tags.indexOf(tag) >= 0).length;
      const related = others.filter((p) => shared(p) > 0).sort((a, b) => shared(b) - shared(a));
      others.forEach((p) => { if (related.length < RELATED_SHOWN && related.indexOf(p) < 0) related.push(p); });
      const list = related.slice(0, RELATED_SHOWN);
      if (list.length) {
        relatedBox.innerHTML = list.map((p) => Shop.components.postCard(p)).join('');
        qs('[data-post-related-section]').hidden = false;
      }
    }
  });
})();

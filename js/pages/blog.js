/* ==========================================================================
   JOURNAL LIST  (blog.html)
   Shows the articles from the "posts" list in data/content.js: the newest one
   large at the top, the rest as cards, with topic buttons to filter them.

   Addresses:  blog.html            all articles
               blog.html?tag=Care   only one topic
               blog.html?page=2     the next page (when there are many)

   Safe to change: PER_PAGE and the wording inside t('...').
   The articles themselves: edit data/content.js.
   ========================================================================== */
(function () {
  'use strict';

  const PER_PAGE = 6;             // article cards on one page (the large one at the top is extra)

  Shop.ready(function () {
    const { esc, qs, param, url, setParams, formatDate } = Shop.util;
    const t = Shop.i18n.t;
    const storeName = (Shop.config.store && Shop.config.store.name) || '';

    Shop.seo.set({
      title: t('Journal'),
      description: t('Ideas, buying guides and care advice for your home, and stories from the people who make what {storeName} sells.', { storeName: storeName })
    });

    const crumbs = qs('[data-breadcrumbs]');
    if (crumbs) {
      crumbs.innerHTML = Shop.components.breadcrumbs([
        { label: t('Home'), href: url('index.html') },
        { label: t('Journal') }
      ]);
    }

    /* ---- The articles, newest first --------------------------------------- */
    const posts = (Array.isArray(Shop.data.posts) ? Shop.data.posts : [])
      .filter((p) => p && p.slug && p.title)
      .slice()
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

    // Topics, the most used first.
    const tagCount = {};
    posts.forEach((p) => (p.tags || []).forEach((tag) => { tagCount[tag] = (tagCount[tag] || 0) + 1; }));
    const tags = Object.keys(tagCount).sort((a, b) => tagCount[b] - tagCount[a] || a.localeCompare(b));
    const findTag = (name) => tags.find((tag) => tag.toLowerCase() === String(name || '').trim().toLowerCase()) || '';

    const tagsBox = qs('[data-blog-tags]');
    const featureBox = qs('[data-blog-feature]');
    const grid = qs('[data-blog-grid]');
    const pagesBox = qs('[data-blog-pages]');
    const status = qs('[data-blog-status]');
    if (!grid) return;

    // What is being shown. Read from the address once, then kept here.
    const asked = String(param('tag') || '').trim();
    const state = { tag: findTag(asked), unknownTag: asked && !findTag(asked) ? asked : '', page: Math.max(1, parseInt(param('page'), 10) || 1) };

    const href = (tag, page) => url('blog.html', { tag: tag || null, page: page > 1 ? page : null });

    function metaLine(p) {
      const parts = [];
      if (p.date) parts.push('<time datetime="' + esc(p.date) + '">' + esc(formatDate(p.date)) + '</time>');
      if (p.author) parts.push('<span>' + esc(p.author) + '</span>');
      if (p.readMinutes) parts.push('<span>' + esc(t('{n} min read', { n: p.readMinutes })) + '</span>');
      return parts.join('');
    }

    function featureHtml(p) {
      const link = esc(url('blog-post.html', { slug: p.slug }));
      return '<article class="post-feature u-mt-5">' +
        '<a class="post-feature__media" href="' + link + '" tabindex="-1" aria-hidden="true">' +
          '<img src="' + esc(Shop.art.post(p)) + '" alt="" width="800" height="500"></a>' +
        '<div class="post-feature__body">' +
          '<span class="eyebrow">' + esc(t('Latest article')) + '</span>' +
          '<h2 class="post-feature__title"><a href="' + link + '">' + esc(p.title) + '</a></h2>' +
          (p.excerpt ? '<p class="post-feature__excerpt">' + esc(p.excerpt) + '</p>' : '') +
          '<p class="post-feature__meta">' + metaLine(p) + '</p>' +
          '<a class="btn btn--primary u-mt-2" href="' + link + '">' + esc(t('Read the article')) + '</a>' +
        '</div></article>';
    }

    function render() {
      if (tagsBox) {
        const chip = (label, tag, n) =>
          '<li><a class="chip" href="' + esc(href(tag, 1)) + '" data-blog-tag="' + esc(tag) + '"' +
          (state.tag === tag ? ' aria-current="true"' : '') + '>' + esc(label) +
          (n ? ' <span aria-hidden="true">' + n + '</span>' : '') + '</a></li>';
        tagsBox.innerHTML = tags.length ? chip(t('All articles'), '', 0) + tags.map((tag) => chip(tag, tag, tagCount[tag])).join('') : '';
      }

      const matching = state.unknownTag ? [] : state.tag ? posts.filter((p) => (p.tags || []).indexOf(state.tag) >= 0) : posts;
      const showFeature = !state.tag && !state.unknownTag && matching.length > 0;
      const rest = showFeature ? matching.slice(1) : matching;
      const pages = Math.max(1, Math.ceil(rest.length / PER_PAGE));
      state.page = Math.min(state.page, pages);
      const shown = rest.slice((state.page - 1) * PER_PAGE, state.page * PER_PAGE);

      if (featureBox) featureBox.innerHTML = showFeature && state.page === 1 ? featureHtml(matching[0]) : '';

      if (!matching.length) {
        grid.className = 'u-mt-5';
        grid.innerHTML = Shop.components.emptyState(posts.length ? {
          icon: 'search',
          title: t('No articles on that topic yet'),
          text: t('Have a look at everything else we have written.'),
          ctaLabel: t('See all articles'),
          ctaHref: href('', 1)
        } : {
          icon: 'edit',
          title: t('The first article is on its way'),
          text: t('Come back soon, or have a look around the shop in the meantime.'),
          ctaLabel: t('Go to the shop'),
          ctaHref: url('shop.html')
        });
      } else {
        grid.className = 'grid grid--3 ' + (showFeature && state.page === 1 ? 'u-mt-7' : 'u-mt-5');
        grid.innerHTML = shown.map((p) => Shop.components.postCard(p)).join('');
      }

      if (pagesBox) {
        pagesBox.innerHTML = Shop.components.pagination({ page: state.page, pages: pages, hrefFor: (n) => href(state.tag, n) });
      }

      if (status) {
        status.textContent = state.tag
          ? (matching.length === 1 ? t('1 article about {tag}', { tag: state.tag }) : t('{n} articles about {tag}', { n: matching.length, tag: state.tag }))
          : '';
      }
    }

    /* Topic buttons and page numbers change the list without loading the page again. */
    function go(tag, page, scroll) {
      state.tag = tag;
      state.unknownTag = '';
      state.page = page;
      setParams({ tag: tag || null, page: page > 1 ? page : null });
      render();
      if (scroll && tagsBox) tagsBox.scrollIntoView({ block: 'start' });
    }

    document.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const chip = e.target.closest('[data-blog-tag]');
      if (chip) {
        e.preventDefault();
        go(chip.getAttribute('data-blog-tag'), 1, false);
        const now = tagsBox && tagsBox.querySelector('[aria-current="true"]');
        if (now) now.focus();
        return;
      }
      const pageLink = pagesBox ? e.target.closest('[data-page-link]') : null;
      if (pageLink && pagesBox.contains(pageLink)) {
        e.preventDefault();
        go(state.tag, parseInt(pageLink.getAttribute('data-page-link'), 10) || 1, true);
      }
    });

    // Back and forward buttons.
    window.addEventListener('popstate', function () {
      const again = String(param('tag') || '').trim();
      state.tag = findTag(again);
      state.unknownTag = again && !state.tag ? again : '';
      state.page = Math.max(1, parseInt(param('page'), 10) || 1);
      render();
    });

    render();
  });
})();

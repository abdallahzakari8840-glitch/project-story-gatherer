/* Shared image metadata and keyboard support; no visual redesign. */
(function () {
  'use strict';
  var media = window.HADARAT_MEDIA || {};
  Object.keys(media).forEach(function (key) { if (key.indexOf('/public/') === 0) media[key.slice(7)] = media[key]; });
  window.portalImageSource = function (src) {
    var m = media[src];
    return m ? m.srcset.split(',').pop().trim().split(' ')[0] : src;
  };
  window.portalImageAttrs = function (src, sizes, priority) {
    var m = media[src];
    return ' decoding="async"' + (m ? ' width="' + m.width + '" height="' + m.height + '" srcset="' + m.srcset + '" sizes="' + (sizes || '100vw') + '"' : '') + (priority ? ' loading="eager" fetchpriority="high"' : ' loading="lazy"');
  };
  function image(img) {
    var m = media[img.getAttribute('src')];
    img.decoding = 'async';
    if (m) {
      var optimized = window.portalImageSource(img.getAttribute('src'));
      if (img.getAttribute('src') !== optimized) img.src = optimized;
      if (!img.hasAttribute('width')) img.width = m.width;
      if (!img.hasAttribute('height')) img.height = m.height;
      if (!img.hasAttribute('srcset') && !img.closest('.v6-brand-en')) { img.srcset = m.srcset; img.sizes = '(max-width: 700px) 100vw, 960px'; }
    } else if (!img.hasAttribute('width')) {
      var setDimensions = function () { if (img.naturalWidth) { img.width = img.naturalWidth; img.height = img.naturalHeight; } };
      if (img.complete) setDimensions(); else img.addEventListener('load', setDimensions, { once: true });
    }
    if (!img.hasAttribute('alt')) {
      var figure = img.closest('figure'), caption = figure && figure.querySelector('figcaption');
      img.alt = caption ? caption.textContent.trim() : '';
    }
    if (!img.hasAttribute('loading') && !img.closest('.v6-civ-hero,.v5-hero-brand,header .logo,.v5-day-hero')) img.loading = 'lazy';
  }
  function enhance(root) {
    if (root.nodeType !== 1) return;
    if (root.matches('img')) image(root);
    root.querySelectorAll('img').forEach(image);
    var buttons = root.matches('button') ? [root] : [];
    buttons = buttons.concat(Array.from(root.querySelectorAll('button')));
    buttons.forEach(function (b) {
      if (!b.hasAttribute('aria-label') && /^[×✕✖‹›＋+↻]$/.test(b.textContent.trim())) b.setAttribute('aria-label', /close|cancel/.test(b.id + b.className) ? 'إغلاق' : b.title || 'زر التحكم');
    });
    root.querySelectorAll('.gloss-word').forEach(function (w) { w.tabIndex = 0; w.setAttribute('role', 'button'); });
    var cards = root.matches('.civ-card') ? [root] : Array.from(root.querySelectorAll('.civ-card'));
    cards.forEach(function (card) { card.tabIndex = 0; card.setAttribute('role', 'link'); var title = card.querySelector('h3'); if (title) card.setAttribute('aria-label', title.textContent); });
  }
  document.addEventListener('DOMContentLoaded', function () {
    enhance(document.body);
    new MutationObserver(function (changes) {
      changes.forEach(function (change) { change.addedNodes.forEach(enhance); });
    }).observe(document.body, { childList: true, subtree: true });
    document.addEventListener('keydown', function (e) {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.gloss-word')) { e.preventDefault(); e.target.click(); }
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.civ-card')) { e.preventDefault(); e.target.click(); }
      if (e.key === 'Escape') {
        var close = document.querySelector('.v5-congrats .v5-ok,.adventure-modal.open #exp-close');
        if (close) close.click();
        var menu = document.querySelector('#site-menu.open');
        if (menu) { menu.classList.remove('open'); var shade = document.querySelector('#site-menu-shade'); if (shade) shade.classList.remove('open'); document.querySelector('#site-menu-trigger')?.focus(); }
      }
    });
    var params = new URLSearchParams(location.search), id = params.get('civ'), chapter = Number(params.get('chapter'));
    var civ = typeof civilizations !== 'undefined' && civilizations.find(function (c) { return c.id === id; });
    if (civ) {
      startCivilization(id);
      if (Number.isInteger(chapter) && chapter >= 1 && chapter <= civ.chapters.length) {
        var progress = getCivProgress(id), idx = chapter - 1;
        // Deep links must respect the same chapter progression as in-app navigation.
        if (idx === 0 || progress.completedChapters.indexOf(idx) >= 0 || progress.completedChapters.indexOf(idx - 1) >= 0) { currentChapterIndex = idx; showChapter(); }
      }
    }
  });
})();
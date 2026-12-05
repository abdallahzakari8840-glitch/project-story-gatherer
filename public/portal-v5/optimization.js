/* Shared image metadata and keyboard support; no visual redesign. */
(function () {
  'use strict';
  var media = window.HADARAT_MEDIA || {};
  window.portalImageAttrs = function (src, sizes, priority) {
    var m = media[src];
    return ' decoding="async"' + (m ? ' width="' + m.width + '" height="' + m.height + '" srcset="' + m.srcset + '" sizes="' + (sizes || '100vw') + '"' : '') + (priority ? ' loading="eager" fetchpriority="high"' : ' loading="lazy"');
  };
  function image(img) {
    var m = media[img.getAttribute('src')];
    img.decoding = 'async';
    if (m) {
      if (!img.hasAttribute('width')) img.width = m.width;
      if (!img.hasAttribute('height')) img.height = m.height;
      if (!img.hasAttribute('srcset') && !img.closest('.v6-brand-en')) { img.srcset = m.srcset; img.sizes = '(max-width: 700px) 100vw, 960px'; }
    } else if (!img.hasAttribute('width')) {
      // Existing framed images keep their CSS dimensions; this supplies an intrinsic ratio.
      img.width = img.naturalWidth || 960; img.height = img.naturalHeight || 640;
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
  }
  document.addEventListener('DOMContentLoaded', function () {
    enhance(document.body);
    new MutationObserver(function (changes) {
      changes.forEach(function (change) { change.addedNodes.forEach(enhance); });
    }).observe(document.body, { childList: true, subtree: true });
    document.addEventListener('keydown', function (e) {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.gloss-word')) { e.preventDefault(); e.target.click(); }
      if (e.key === 'Escape') {
        var close = document.querySelector('.v5-congrats .v5-ok,.adventure-modal.open #exp-close');
        if (close) close.click();
        var menu = document.querySelector('#site-menu.open');
        if (menu) { menu.classList.remove('open'); var shade = document.querySelector('#site-menu-shade'); if (shade) shade.classList.remove('open'); document.querySelector('#site-menu-trigger')?.focus(); }
      }
    });
  });
})();
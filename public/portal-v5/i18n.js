/* حضارات — Arabic/English switch. Visible Arabic text is translated in cached batches,
   including chapters, quizzes, games and any content inserted later. */
(function () {
  'use strict';
  var H = window.HADARAT || (window.HADARAT = {});
  var lang = 'ar';
  try { lang = localStorage.getItem('hadaratLang') === 'en' ? 'en' : 'ar'; } catch (e) {}
  var originals = new WeakMap(), attrs = new WeakMap(), cache = {}, queued = {}, timer = 0, running = false, applying = false;
  try { cache = JSON.parse(localStorage.getItem('hadaratEnCacheV1') || '{}') || {}; } catch (e) {}
  var COMMON = {
    'الرئيسية': 'Home', 'العودة للرئيسية': 'Back to home', 'استكشف الحضارات': 'Explore Civilizations',
    'حضارات': 'Civilizations', 'اسأل تحوت': 'Ask Thoth', 'مرشد الحكمة: تاريخ وحضارات وجغرافيا': 'Guide to history and civilizations',
    'مرشد الحكمة: تاريخ وحضارات': 'Guide to history and civilizations', 'تاريخ • حضارات': 'History • Civilizations',
    'تاريخ • حضارات • جغرافيا': 'History • Civilizations', 'تسجيل الدخول': 'Sign in', 'حسابي': 'My account',
    'فاتح': 'Light', 'داكن': 'Dark', 'دافئ': 'Warm', 'أخضر': 'Green', 'الإعدادات': 'Settings',
    'ابدأ تحدي الفصل (سؤال واحد)': 'Start the chapter challenge (one question)',
    'تحقق من الإجابات': 'Check answers', 'إعادة الاختبار بأسئلة جديدة': 'Retry with a new question',
    'الفصل التالي ←': 'Next chapter →', 'العودة للفصل': 'Back to chapter',
    'استمع إلى الفصل': 'Listen to the chapter', 'إيقاف القراءة': 'Stop reading', 'جارٍ تجهيز الصوت…': 'Preparing audio…',
    'جمع كل الموارد': 'Collect all resources', 'ابنِ حضارتك': 'Build Your Civilization', 'يوم من حياتك': 'A Day in Your Life',
    'إخفاء الحدود': 'Hide borders', 'لم تُحدَّد أي حضارة بعد.': 'No civilization selected yet.'
  };
  Object.keys(COMMON).forEach(function (k) { cache[k] = COMMON[k]; });
  function saveCache() {
    try {
      var keys = Object.keys(cache); if (keys.length > 2500) delete cache[keys[0]];
      localStorage.setItem('hadaratEnCacheV1', JSON.stringify(cache));
    } catch (e) {}
  }
  function parentBridge() { try { return window.parent && window.parent !== window ? window.parent.civBridge : null; } catch (e) { return null; } }
  function parts(value) { var m = String(value).match(/^(\s*)([\s\S]*?)(\s*)$/); return [m[1], m[2], m[3]]; }
  function translatable(value) { return /[\u0600-\u06ff]/.test(value) && String(value).trim().length > 0; }
  function textNodes() {
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        var p = node.parentElement;
        if (!p || p.closest('script,style,noscript,[data-no-translate]')) return NodeFilter.FILTER_REJECT;
        var original = originals.get(node);
        var value = original == null ? node.nodeValue : original;
        return translatable(parts(value)[1]) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    });
    var out = [], n; while ((n = walker.nextNode())) out.push(n); return out;
  }
  function setText(node, value) {
    var p = parts(originals.get(node)), next = p[0] + value + p[2];
    if (node.nodeValue === next) return;
    applying = true; node.nodeValue = next; applying = false;
  }
  function translateAttributes() {
    document.querySelectorAll('[placeholder],[title],[aria-label],img[alt]').forEach(function (el) {
      if (el.closest('[data-no-translate]')) return;
      var saved = attrs.get(el) || {};
      ['placeholder', 'title', 'aria-label', 'alt'].forEach(function (a) {
        if (!el.hasAttribute(a)) return;
        if (!saved[a]) saved[a] = el.getAttribute(a);
        var original = saved[a];
        if (lang === 'ar') { if (el.getAttribute(a) !== original) el.setAttribute(a, original); }
        else if (translatable(original)) {
          if (cache[original] && el.getAttribute(a) !== cache[original]) el.setAttribute(a, cache[original]);
          else queued[original] = true;
        }
      });
      attrs.set(el, saved);
    });
  }
  function restore() {
    textNodes().forEach(function (node) { if (originals.has(node)) setText(node, parts(originals.get(node))[1]); });
    translateAttributes();
  }
  /* Fallback when /api/translate is unavailable (deployments without a
     gateway key return 502): MyMemory's free anonymous API, asked directly
     from the browser so it also works in previews. Results land in the same
     cache, so a string is only ever machine-translated once. */
  function decodeEntities(s) { var t = document.createElement('textarea'); t.innerHTML = s; return t.value; }
  function myMemoryChunks(text, max) {
    var sentences = String(text).match(/[^.!؟?؛;\n]+[.!؟?؛;\n]*/g) || [String(text)];
    var chunks = [], cur = '';
    sentences.forEach(function (s) {
      if ((cur + s).length > max && cur) { chunks.push(cur); cur = ''; }
      cur += s;
      while (cur.length > max) { var cut = cur.lastIndexOf(' ', max), at = cut > 40 ? cut : max; chunks.push(cur.slice(0, at)); cur = cur.slice(at); }
    });
    if (cur) chunks.push(cur);
    return chunks.filter(Boolean);
  }
  function myMemoryOne(text) {
    var parts = myMemoryChunks(text, 450), out = '';
    function next(i) {
      if (i >= parts.length) return Promise.resolve(out);
      return fetch('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(parts[i]) + '&langpair=ar|en')
        .then(function (r) { return r.json(); })
        .then(function (d) {
          var t = d && d.responseData && d.responseData.translatedText;
          if (!t || String(d.responseStatus) !== '200' || /MYMEMORY WARNING|YOU USED ALL/i.test(t)) throw Error('mymemory');
          out += decodeEntities(t);
          return next(i + 1);
        });
    }
    return next(0);
  }
  function myMemoryBatch(batch) {
    var results = new Array(batch.length), idx = 0;
    function worker() {
      if (idx >= batch.length) return Promise.resolve();
      var i = idx++;
      return myMemoryOne(batch[i]).then(function (t) { results[i] = t; }).then(worker);
    }
    return Promise.all([worker(), worker(), worker()]).then(function () { return results; });
  }
  function useTranslations(batch, translations) {
    batch.forEach(function (s, i) { cache[s] = translations[i]; }); saveCache();
    if (lang === 'en') apply();
  }
  function flush() {
    timer = 0;
    if (lang !== 'en' || running) return;
    var all = Object.keys(queued); if (!all.length) return;
    var batch = [], size = 0;
    for (var i = 0; i < all.length && batch.length < 45; i++) {
      var s = all[i]; if (size + s.length > 11000 && batch.length) break;
      batch.push(s); size += s.length; delete queued[s];
    }
    running = true;
    fetch('/api/translate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ texts: batch }) })
      .then(function (r) { if (!r.ok) throw Error('translation'); return r.json(); })
      .then(function (data) {
        if (!data.translations || data.translations.length !== batch.length) throw Error('translation');
        useTranslations(batch, data.translations);
      })
      .catch(function () { return myMemoryBatch(batch).then(function (translations) { useTranslations(batch, translations); }); })
      .catch(function () { batch.forEach(function (s) { delete queued[s]; }); updateButton(); })
      .finally(function () { running = false; updateButton(); if (Object.keys(queued).length) schedule(); });
  }
  function schedule() { if (!timer) timer = setTimeout(flush, 120); }
  function apply() {
    if (lang !== 'en') return;
    var nodes = textNodes();
    nodes.forEach(function (node) {
      if (!originals.has(node)) originals.set(node, node.nodeValue);
      var key = parts(originals.get(node))[1];
      if (cache[key]) setText(node, cache[key]); else queued[key] = true;
    });
    translateAttributes();
    if (Object.keys(queued).length) schedule();
  }
  function updateButton() {
    if (!button) return;
    button.textContent = lang === 'ar' ? 'English' : (running ? 'Translating…' : 'العربية');
    button.setAttribute('aria-label', lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية');
    button.setAttribute('data-no-translate', '');
  }
  function setLang(next, initial) {
    lang = next;
    try { localStorage.setItem('hadaratLang', lang); } catch (e) {}
    document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.body.classList.toggle('v6-english', lang === 'en');
    if (lang === 'en') apply(); else restore();
    updateButton();
    var b = parentBridge(); if (b && b.setLanguage) b.setLanguage(lang);
    window.dispatchEvent(new CustomEvent('hadarat:language', { detail: lang }));
    if (!initial && lang === 'en' && !Object.keys(queued).length) apply();
  }
  var button = document.createElement('button'); button.type = 'button'; button.className = 'v6-lang';
  button.onclick = function () { setLang(lang === 'ar' ? 'en' : 'ar'); };
  // The original portal hides its desktop navigation on every screen. Keep the
  // language switch outside that navigation so it remains visible and usable.
  document.body.appendChild(button);
  H.getLanguage = function () { return lang; };
  H.setLanguage = setLang;
  var observer = new MutationObserver(function () { if (!applying && lang === 'en') { clearTimeout(timer); timer = setTimeout(function () { timer = 0; apply(); }, 180); } });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'title', 'aria-label', 'alt'] });
  setLang(lang, true);
})();

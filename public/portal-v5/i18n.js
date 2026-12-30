/* حضارات — Arabic/English switch. Visible Arabic text is translated in cached batches,
   including chapters, quizzes, games and any content inserted later. */
(function () {
  'use strict';
  var H = window.HADARAT || (window.HADARAT = {});
  var lang = 'ar';
  try { lang = localStorage.getItem('hadaratLang') === 'en' ? 'en' : 'ar'; } catch (e) {}
  var originals = new WeakMap(), attrs = new WeakMap(), cache = {}, queued = {}, retryAt = {}, attempts = {}, timer = 0, running = false, applying = false, retryTimer = 0;
  try { cache = JSON.parse(localStorage.getItem('hadaratEnCacheV1') || '{}') || {}; } catch (e) {}
  var COMMON = {
    'الرئيسية': 'Home', 'بنفسجي': 'Purple', 'محيطي': 'Ocean', 'وردي': 'Rose', 'العودة للرئيسية': 'Back to home', 'استكشف الحضارات': 'Explore Civilizations',
    'حضارات': 'Civilizations', 'اسأل تحوت': 'Ask Thoth', 'مرشد الحكمة: تاريخ وحضارات وجغرافيا': 'Guide to history and civilizations',
    'مرشد الحكمة: تاريخ وحضارات': 'Guide to history and civilizations', 'تاريخ • حضارات': 'History • Civilizations',
    'تاريخ • حضارات • جغرافيا': 'History • Civilizations', 'تسجيل الدخول': 'Sign in', 'حسابي': 'My account',
    'فاتح': 'Light', 'داكن': 'Dark', 'دافئ': 'Warm', 'أخضر': 'Green', 'الإعدادات': 'Settings',
    'ابدأ تحدي الفصل (سؤال واحد)': 'Start the chapter challenge (one question)',
    'تحقق من الإجابات': 'Check answers', 'إعادة الاختبار بأسئلة جديدة': 'Retry with a new question',
    'الفصل التالي ←': 'Next chapter →', 'العودة للفصل': 'Back to chapter',
    'استمع إلى الفصل': 'Listen to the chapter', 'إيقاف القراءة': 'Stop reading', 'جارٍ تجهيز الصوت…': 'Preparing audio…',
    'جمع كل الموارد': 'Collect all resources', 'ابنِ حضارتك': 'Build Your Civilization', 'يوم من حياتك': 'A Day in Your Life',
    'إخفاء الحدود': 'Hide borders', 'لم تُحدَّد أي حضارة بعد.': 'No civilization selected yet.',
    '🗺️ خريطة الحضارات عبر الزمن': 'Civilizations Map Through Time',
    'لا تظهر أي حدود عند فتح الخريطة. اختر حضارة من الأزرار، ثم حرّك شريط الزمن لترى توسعها وانكماشها، واضغط أيقونتها لعرض صورها ووصفها.': 'No borders are shown when the map opens. Pick a civilization from the buttons, move the time slider to watch it expand and shrink, and click its icon for photos and its story.',
    '✕ من دون حدود': '✕ No borders',
    'العاصمة أو المركز:': 'Capital / center:',
    'الحدود التاريخية تقريبية وتتغير مع الأزمنة؛ الحدود الحالية لا تُظهرها هذه الخريطة.': 'Historical borders are approximate and change over time; this map does not show current borders.',
    'ادخل حضارة': 'Enter civilization',
    'معلم من': 'Landmark of',
    '· نسخة مصغرة': '· Resized copy',
    'جارٍ تجهيز الخريطة والعصور التاريخية…': 'Preparing the map and historical eras…',
    'تعذر تحميل بيانات الحدود التاريخية. أعد فتح الخريطة للمحاولة.': 'Could not load the historical border data. Reopen the map to try again.',
    'خريطة تاريخية تفاعلية': 'Interactive historical map',
    'العصر السابق': 'Previous era',
    'اختر العصر': 'Choose era',
    'العصر التالي': 'Next era',
    'مصر الفرعونية': 'Pharaonic Egypt',
    '3100–30 ق.م': '3100–30 BC',
    'منف ثم طيبة': 'Memphis, then Thebes',
    'نشأت مصر حول نهر النيل ووُحدت نحو 3100 ق.م. اشتهرت بالأهرامات والكتابة الهيروغليفية والمعابد.': 'Egypt arose around the Nile and was united around 3100 BC. Famous for the pyramids, hieroglyphic writing, and temples.',
    'بلاد الرافدين': 'Mesopotamia',
    '3500–539 ق.م': '3500–539 BC',
    'بين دجلة والفرات قامت مدن سومر وأكد وبابل وآشور، وفيها ازدهرت الكتابة المسمارية والقوانين.': 'Between the Tigris and Euphrates stood the cities of Sumer, Akkad, Babylon, and Assyria, where cuneiform writing and law codes flourished.',
    'اليونان القديمة': 'Ancient Greece',
    '800–146 ق.م': '800–146 BC',
    'أثينا ومدن أخرى': 'Athens and other cities',
    'مدن مستقلة أنتجت الفلسفة والمسرح والديمقراطية الأثينية وعلوم الهندسة.': 'Independent cities produced philosophy, theatre, Athenian democracy, and geometry.',
    'روما': 'Rome',
    '753 ق.م–476م': '753 BC – AD 476',
    'امتدت روما حول المتوسط وتركت القانون والطرق واللغة اللاتينية ونظام الحكم الجمهوري والإمبراطوري.': 'Rome spread around the Mediterranean, leaving law, roads, the Latin language, and republican and imperial government.',
    'الصين القديمة': 'Ancient China',
    '2070 ق.م–1912م': '2070 BC – AD 1912',
    'تغيرت حسب الأسرة': 'Changed by dynasty',
    'حضارة الأسر الحاكمة: الورق والبوصلة والبارود والطباعة والحرير والفكر الكونفوشي.': 'A civilization of ruling dynasties: paper, compass, gunpowder, printing, silk, and Confucian thought.',
    'الحضارة الإسلامية': 'Islamic Civilization',
    '622م فصاعداً': 'From AD 622 onward',
    'بغداد ودمشق وقرطبة': 'Baghdad, Damascus, and Córdoba',
    'حضارة ربطت آسيا وأفريقيا وأوروبا بالتجارة والعلم والعمارة والترجمة.': 'A civilization linking Asia, Africa, and Europe through trade, science, architecture, and translation.',
    'الثورة الصناعية': 'The Industrial Revolution',
    '1760–1914م': '1760–1914',
    'لندن ومانشستر': 'London and Manchester',
    'تحول الإنتاج إلى المصانع والآلات البخارية وبدأت في بريطانيا قبل أن تنتشر عالمياً.': 'Production shifted to factories and steam machines, beginning in Britain before spreading worldwide.',
    'وادي السند': 'Indus Valley',
    '3300–1300 ق.م': '3300–1300 BC',
    'هارابا وموهينجو دارو': 'Harappa and Mohenjo-daro',
    'حضارة مدن مخططة وصرف صحي متقدم وأوزان موحدة في باكستان وشمال غرب الهند.': 'A civilization of planned cities, advanced drainage, and standardized weights in Pakistan and northwest India.',
    'المايا': 'The Maya',
    '2000 ق.م–1520م': '2000 BC – AD 1520',
    'تيكال وشيتشن إيتزا': 'Tikal and Chichén Itzá',
    'حضارة أمريكية اشتهرت بالكتابة والتقويم والفلك والمدن الهرمية.': 'A Mesoamerican civilization famed for writing, calendars, astronomy, and pyramid cities.',
    'الأزتك': 'The Aztecs',
    '1428–1521م': '1428–1521',
    'تينوختيتلان': 'Tenochtitlan',
    'تحالف مدن في وسط المكسيك عاصمته تينوختيتلان، التي بُنيت فوق بحيرة تيكسكوكو.': 'A city-state alliance in central Mexico whose capital, Tenochtitlan, was built on Lake Texcoco.',
    'الإنكا': 'The Inca',
    '1438–1533م': '1438–1533',
    'كوسكو': 'Cusco',
    'دولة الأنديز الواسعة وشبكة طرقها ومبانيها الحجرية المتقنة.': 'The vast Andean state with its road network and masterful stone buildings.',
    'إمبراطورية مالي': 'Mali Empire',
    '1235–1600م': '1235–1600',
    'نياني': 'Niani',
    'إمبراطورية غرب أفريقية اشتهرت بالذهب وطرق التجارة وتمبكتو ومنسا موسى.': 'A West African empire famed for gold, trade routes, Timbuktu, and Mansa Musa.',
    'اليابان القديمة': 'Ancient Japan',
    '300 ق.م فصاعداً': 'From 300 BC onward',
    'كيوتو ونارا': 'Kyoto and Nara',
    'تطورت الدولة اليابانية عبر البلاط الإمبراطوري والساموراي والبوذية والشنتو.': 'The state developed through the imperial court, the samurai, Buddhism, and Shinto.',
    'الخمير': 'The Khmer',
    '802–1431م': '802–1431',
    'أنغكور': 'Angkor',
    'إمبراطورية جنوب شرق آسيا وصاحبة معبد أنغكور وات وأنظمة الري المتطورة.': 'A Southeast Asian empire famed for Angkor Wat and its irrigation systems.',
    'الأولمك': 'The Olmec',
    '1500–400 ق.م': '1500–400 BC',
    'سان لورينسو ولافينتا': 'San Lorenzo and La Venta',
    'من أقدم حضارات أمريكا الوسطى، اشتهرت بالرؤوس الحجرية الضخمة والفن والتجارة.': 'Among the earliest Mesoamerican civilizations, known for colossal stone heads, art, and trade.'
  };
  Object.keys(COMMON).forEach(function (k) { cache[k] = COMMON[k]; });
  function saveCache() {
    try {
      var keys = Object.keys(cache);
      if (keys.length > 6000) {
        /* Trim the oldest machine-translated strings first, but always keep
           the built-in COMMON dictionary: it is inserted first, so a naive
           oldest-first trim evicts it precisely when the cache fills up —
           and later-rendered UI (e.g. map markers) then loses its instant
           translations. */
        var budget = keys.length - 4500, removed = 0;
        for (var i = 0; i < keys.length && removed < budget; i++) {
          if (COMMON[keys[i]] === undefined) { delete cache[keys[i]]; removed++; }
        }
      }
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
  /* Whole chapters can live in a single text node tens of thousands of
     characters long. Such a node can never pass through one translation
     request (and one failure would block the entire chapter), so split it
     into sentence-sized sibling text nodes first — each piece is then
     translated and cached on its own, exactly like any other string, and
     partial progress (some sentences done) is kept. Pieces are exact
     substrings, so concatenating them reproduces the original verbatim. */
  function sliceLongText(value, max) {
    var sentences = String(value).match(/[^.!؟?؛;\n]+[.!؟?؛;\n]*/g) || [String(value)];
    var out = [], cur = '';
    sentences.forEach(function (s) {
      if ((cur + s).length > max && cur) { out.push(cur); cur = ''; }
      cur += s;
      while (cur.length > max) {
        var cut = cur.lastIndexOf(' ', max), at = cut > 40 ? cut : max;
        out.push(cur.slice(0, at)); cur = cur.slice(at);
      }
    });
    if (cur) out.push(cur);
    return out.filter(Boolean);
  }
  function splitLongNode(node) {
    var pieces = sliceLongText(node.nodeValue || '', 1200);
    if (pieces.length < 2 || !node.parentNode) return false;
    applying = true;
    pieces.forEach(function (piece) {
      var t = document.createTextNode(piece);
      originals.set(t, piece);
      node.parentNode.insertBefore(t, node);
    });
    node.parentNode.removeChild(node);
    applying = false;
    return true;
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
          if (cache[original]) {
            if (el.getAttribute(a) !== cache[original]) el.setAttribute(a, cache[original]);
          } else if (!retryAt[original] || retryAt[original] <= Date.now()) queued[original] = true;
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
  /* Second browser fallback when both server and MyMemory quotas are spent:
     Google Translate's lightweight endpoint (no key, generous browser quota).
     Same per-string isolation: failures become null and are retried later. */
  function googleOne(text) {
    var url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=ar&tl=en&dt=t&q=' + encodeURIComponent(text);
    var init = {};
    try { init.signal = AbortSignal.timeout(12000); } catch (e) { /* older browser: no timeout */ }
    return fetch(url, init).then(function (r) { if (!r.ok) throw Error('gtx'); return r.json(); }).then(function (d) {
      if (!d || !d[0]) throw Error('gtx');
      var t = d[0].map(function (seg) { return seg && seg[0] ? seg[0] : ''; }).join('');
      if (!t) throw Error('gtx');
      return t;
    });
  }
  function myMemoryBatch(batch) {
    var results = new Array(batch.length), idx = 0;
    function worker() {
      if (idx >= batch.length) return Promise.resolve();
      var i = idx++;
      /* One failing string must not discard the strings that succeeded:
         MyMemory first, then the Google endpoint, then give up (retried later). */
      return myMemoryOne(batch[i]).catch(function () { return googleOne(batch[i]); }).then(function (t) { results[i] = t; }, function () { results[i] = null; }).then(worker);
    }
    return Promise.all([worker(), worker(), worker()]).then(function () { return results; });
  }
  /* Strings that failed (quota, network) are retried later with backoff
     instead of being dropped, so translation resumes by itself. While a
     string is backing off, apply() will not re-queue it on every mutation. */
  function requeueWithBackoff(list) {
    /* Per-string attempt cap: a string that keeps failing (e.g. quota) is
       retried a few times with growing delays, then left alone until the
       language is toggled again — instead of looping forever while other
       strings succeed around it. */
    var keep = [];
    list.forEach(function (s) {
      attempts[s] = (attempts[s] || 0) + 1;
      if (attempts[s] <= 3) keep.push(s);
    });
    if (!keep.length) return;
    var round = 1;
    keep.forEach(function (s) { if (attempts[s] > round) round = attempts[s]; });
    var delay = Math.min(120000, 8000 * Math.pow(2, round - 1));
    var until = Date.now() + delay;
    keep.forEach(function (s) { retryAt[s] = until; });
    clearTimeout(retryTimer);
    retryTimer = setTimeout(function () {
      retryTimer = 0;
      if (lang !== 'en') return;
      keep.forEach(function (s) { delete retryAt[s]; if (!cache[s]) queued[s] = true; });
      schedule();
    }, delay);
  }
  function useTranslations(batch, translations, retried) {
    var failed = [];
    batch.forEach(function (s, i) {
      var t = translations[i];
      /* Built-in dictionary entries always win over machine translation. */
      if (t == null) failed.push(s); else if (COMMON[s] === undefined) cache[s] = t;
    });
    saveCache();
    if (lang === 'en') apply();
    if (!failed.length) return;
    if (retried) { requeueWithBackoff(failed); return; }
    /* The server answered but could not translate these strings (its own
       quota/network is down): retry just them from the browser before
       backing off, instead of leaving the UI stuck in Arabic. */
    myMemoryBatch(failed).then(function (retry) {
      var still = [];
      failed.forEach(function (s, i) {
        var t = retry[i];
        if (t == null) still.push(s); else if (COMMON[s] === undefined) cache[s] = t;
      });
      saveCache();
      if (still.length) requeueWithBackoff(still);
      if (lang === 'en') apply();
    });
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
      .catch(function () { return myMemoryBatch(batch).then(function (translations) { useTranslations(batch, translations, true); }); })
      .catch(function () { requeueWithBackoff(batch); updateButton(); })
      .finally(function () { running = false; updateButton(); if (Object.keys(queued).length) schedule(); });
  }
  function schedule() { if (!timer) timer = setTimeout(flush, 120); }
  function apply() {
    if (lang !== 'en') return;
    var nodes = textNodes();
    nodes.forEach(function (node) {
      if (!originals.has(node)) {
        /* Giant paragraph nodes (whole chapters) are split into pieces
           first; the MutationObserver re-runs apply() for the pieces. */
        if (parts(node.nodeValue || '')[1].length > 1400 && splitLongNode(node)) return;
        originals.set(node, node.nodeValue);
      }
      var key = parts(originals.get(node))[1];
      if (cache[key]) setText(node, cache[key]);
      else if (!retryAt[key] || retryAt[key] <= Date.now()) queued[key] = true;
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
    if (lang === 'en') attempts = {};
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

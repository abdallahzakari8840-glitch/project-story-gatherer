/* حضارات — civilization home: introduction, chapter list, its own facts and
   monuments, then direct YouTube videos with locally hosted thumbnails. */
(function () {
  'use strict';
  var H = window.HADARAT; if (!H) return;
  var q = H.q, esc = H.esc;
  var INTRO = {
    egypt: 'على ضفاف النيل قامت دولة موحّدة منذ نحو 3100 ق.م، وتركت لنا الأهرامات والمعابد والكتابة والطب والفلك. في هذه الرحلة تتعرف على حياة المصريين ومعتقداتهم وعلومهم، من القرى الزراعية الأولى حتى عصر الفراعنة.',
    mesopotamia: 'بين دجلة والفرات نشأت مدن سومر وأكد وبابل وآشور. هنا ظهرت الكتابة المسمارية والقوانين والمدارس والفلك، وعاش الناس حياة غنية بالتجارة والحرف والأساطير التي ما زالت تُقرأ اليوم.',
    islamic: 'امتدت الحضارة الإسلامية عبر قارات وثقافات، وجمعت علوم الأمم السابقة وأضافت إليها. من بغداد ودمشق والقاهرة وقرطبة نتعرف على العلماء والتجارة والعمارة والحياة اليومية.',
    greece: 'لم تكن اليونان دولة واحدة، بل مدناً مستقلة مثل أثينا وإسبرطة، اشتركت في اللغة والدين والألعاب. منها خرجت الفلسفة والمسرح والديمقراطية الأثينية وعلوم الهندسة والفلك.',
    rome: 'تحولت روما من مدينة صغيرة إلى جمهورية ثم إمبراطورية واسعة حول البحر المتوسط. نستكشف القانون والجيش والطرق والمدن والحياة اليومية، وكيف بقي أثرها في اللغات والعمارة والمؤسسات.',
    china: 'توالت الأسر الحاكمة في الصين وصنعت حضارة متصلة منذ آلاف السنين. نتعرف على الكتابة والكونفوشيوسية والورق والحرير والبوصلة والطباعة وطرق التجارة التي ربطت الشرق بالغرب.',
    industrial: 'غيّرت الثورة الصناعية إنتاج الأشياء وحياة الناس منذ القرن الثامن عشر. من بريطانيا انتشرت المصانع والمحركات البخارية والسكك الحديدية، ومعها ظهرت مدن وطبقة عمالية وأفكار جديدة عن الوقت والعمل.'
  };
  var VIDEOS = {
    egypt: [
      ['NDiAWaODyXM', 'الدحيح — الفراعنة في 1602 ثانية', 'الدحيح'],
      ['WNzxWYsJLfQ', 'القصة الكاملة للملكة حتشبسوت', 'الجزيرة 360 — الدحيح']
    ],
    mesopotamia: [['J0FU7NT6Tuo', 'بلاد الرافدين في خمس دقائق: الكتابة والقانون والمدن', '5 دقائق']],
    islamic: [
      ['UfX3vqmxcJE', 'موازين — قراءة التاريخ الإسلامي', 'موازين'],
      ['tJUEet5ZXFw', 'بيت الحكمة: غرفة بغداد التي نقلت علوم اليونان', 'رحلة في التاريخ']
    ],
    greece: [
      ['AmYRmk8QyxU', 'البارثينون: أشهر معبد في اليونان القديمة', 'وثائقي'],
      ['AytrH15iXc8', 'تاريخ الحضارة اليونانية وكيف اختفت', 'وثائقي تاريخي']
    ],
    rome: [
      ['FgY4U6XF61A', 'روما: من الجمهورية إلى الإمبراطورية', 'Crash Course بالعربي'],
      ['mHIQhYU1FcY', 'التاريخ الكامل لروما القديمة', 'وثائقي تاريخي']
    ],
    china: [
      ['naJwaEBeVPQ', 'وثائقي «هي يي تشونغ قوه» عن أصول الحضارة الصينية', 'SMG — بالصينية'],
      ['C9N_Pmx2PSg', 'الصين القديمة: أسرة شانغ', 'بالإنجليزية']
    ],
    industrial: [
      ['yvxL6p6gs84', 'الثورة الزراعية والثورة الصناعية في أوروبا', 'قناة الاجتماعيات'],
      ['gtXw7-WN6fE', 'الثورة الصناعية من البداية: العوامل والمفهوم', 'شرح تعليمي']
    ]
  };
  H.VIDEOS = VIDEOS;
  function videos(id) {
    return (VIDEOS[id] || []).map(function (v) {
      return '<a class="v6-video" href="https://www.youtube.com/watch?v=' + v[0] + '" target="_blank" rel="noopener noreferrer"><span class="v6-thumb"><img src="/portal-v5/video/' + v[0] + '.webp" alt="صورة فيديو: ' + esc(v[1]) + '" loading="lazy"><i aria-hidden="true">▶</i></span><span><b>' + esc(v[1]) + '</b><small>' + esc(v[2]) + ' • يوتيوب</small></span></a>';
    }).join('');
  }
  H.videoCards = videos;
  function monuments(civ) {
    var d = typeof CIV_LANDMARKS !== 'undefined' ? CIV_LANDMARKS[civ.id] : null;
    if (!d) return '';
    var pool = (civGalleries[civ.id] || []).map(function (x) { return x[0]; });
    return (d.monuments || []).slice(0, 6).map(function (it, i) {
      var src = landmarkImg(it[0], pool[i % Math.max(1, pool.length)]);
      return '<article class="v6-monument"><img src="' + esc(src) + '" alt="' + esc(it[0]) + '" loading="lazy"><div><h4>' + esc(it[0]) + '</h4><p>' + esc(it[1]) + '</p></div></article>';
    }).join('');
  }
  function render(civ) {
    var view = q('#v6-civ-view');
    if (!view) {
      view = document.createElement('section'); view.id = 'v6-civ-view'; view.className = 'v6-civ-view';
      q('main.container').appendChild(view);
    }
    var progress = getCivProgress(civ.id), facts = (H.FACTS && H.FACTS[civ.id]) || [];
    view.innerHTML = '<button class="btn btn-secondary v6-back">→ العودة إلى كل الحضارات</button>' +
      '<header class="v6-civ-hero"><img src="' + esc(civ.image) + '" alt="' + esc(civ.name) + '" decoding="async" fetchpriority="high"><div><span class="v6-eyebrow">رحلة حضارة</span><h1>' + esc(civ.name) + '</h1><p>' + esc(INTRO[civ.id] || civ.short) + '</p><small>' + progress.completedChapters.length + ' من ' + civ.chapters.length + ' فصول مكتملة</small></div></header>' +
      '<section class="v6-civ-section v6-chapters"><div class="v6-section-title"><span>01</span><div><h2>فصول الحضارة</h2><p>اختر فصلاً من القائمة لتبدأ القراءة والألعاب والاختبار.</p></div></div><ol>' + civ.chapters.map(function (ch, i) {
        var done = progress.completedChapters.indexOf(i) >= 0;
        return '<li><button data-chapter="' + i + '"><span class="v6-ch-num">' + (i + 1) + '</span><span><b>' + esc(ch.title) + '</b><small>' + (done ? '✓ فصل مكتمل' : 'اقرأ الفصل وابدأ التحدي') + '</small></span><i>←</i></button></li>';
      }).join('') + '</ol><button class="v5-btn v6-final">★ تحدي الحضارة الكبير</button></section>' +
      '<section class="v6-civ-section"><div class="v6-section-title"><span>02</span><div><h2>هل تعلم عن ' + esc(civ.name) + '؟</h2><p>معلومات خاصة بهذه الحضارة فقط.</p></div></div><div class="v6-facts">' + facts.slice(0, 8).map(function (f) { return '<p><span>✦</span>' + esc(f) + '</p>'; }).join('') + '</div></section>' +
      '<section class="v6-civ-section"><div class="v6-section-title"><span>03</span><div><h2>أهم الآثار</h2><p>آثار ومعالم مرتبطة بحضارة ' + esc(civ.name) + '.</p></div></div><div class="v6-monuments">' + monuments(civ) + '</div></section>' +
      '<section class="v6-civ-section v6-video-section"><div class="v6-section-title"><span>04</span><div><h2>شاهد فيديوهات عن الحضارة</h2><p>روابط مباشرة لفيديوهات محددة، وليست صفحات بحث.</p></div></div><div class="v6-videos">' + videos(civ.id) + '</div></section>';
    view.style.display = 'block';
    q('.v6-back', view).onclick = function () { renderHome(); };
    H.qa('[data-chapter]', view).forEach(function (b) { b.onclick = function () { currentChapterIndex = +b.dataset.chapter; showChapter(); }; });
    q('.v6-final', view).onclick = function () { if (progress.finalPassed) showCompletion(); else startFinalQuiz(); };
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (H.bridge()) { var b = H.bridge(); b.setContext({ civ: civ.name }); }
  }
  window.startCivilization = function (id) {
    var civ = civilizations.find(function (c) { return c.id === id; }); if (!civ) return;
    currentCiv = civ; currentChapterIndex = 0;
    hideAllViews(); render(civ);
  };
  var oldHide = window.hideAllViews;
  window.hideAllViews = function () { var v = q('#v6-civ-view'); if (v) v.style.display = 'none'; return oldHide.apply(this, arguments); };
  var oldShow = window.showChapter;
  window.showChapter = function () {
    var result = oldShow.apply(this, arguments);
    // Videos belong to the civilization home only, never inside the lesson.
    H.qa('#chapter-content .v5-videos-sec').forEach(function (x) { x.remove(); });
    return result;
  };
  var egypt = civilizations.find(function (c) { return c.id === 'egypt'; });
  var iraq = civilizations.find(function (c) { return c.id === 'mesopotamia'; });
  if (egypt) egypt.image = wmDirect('Sphinx of Giza 15.jpg');
  if (iraq) iraq.image = wmDirect('Ishtar Gate at Berlin Museum.jpg');
  var oldHome = window.renderHome;
  window.renderHome = function () {
    var result = oldHome.apply(this, arguments);
    if (egypt) { var im = q('.card-img[data-civ="egypt"]'); if (im) { im.src = egypt.image; im.alt = 'أبو الهول في هضبة الجيزة'; } }
    if (iraq) { var im2 = q('.card-img[data-civ="mesopotamia"]'); if (im2) { im2.src = iraq.image; im2.alt = 'بوابة عشتار من بابل'; } }
    return result;
  };
})();

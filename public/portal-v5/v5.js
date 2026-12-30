/* حضارات v5 — glue between the portal and the React overlays (window.parent.civBridge),
   branding, chapter read-aloud, congratulations, chapter games, videos, facts, settings. */
(function () {
  'use strict';
  if (window.__hadaratV5) return; window.__hadaratV5 = true;
  var q = function (s, r) { return (r || document).querySelector(s); };
  var qa = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  /* Old stored backgrounds may carry CDN asset URLs; serve the local copy. */
  function localAsset(u) {
    if (typeof u !== 'string') return u;
    var i = u.indexOf('/assets-v1/');
    if (i === -1) return u;
    var base = u.slice(i + 11).split('/').pop();
    var fn = window.IMG_FILES && window.IMG_FILES[base];
    return fn ? 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(fn) + '?width=800' : u;
  }
  function bridge() { try { return window.parent && window.parent !== window ? window.parent.civBridge : null; } catch (e) { return null; } }
  function whenBridge(fn) { var b = bridge(); if (b) return fn(b); var n = 0; var t = setInterval(function () { b = bridge(); if (b || ++n > 100) { clearInterval(t); if (b) fn(b); } }, 150); }
  window.HADARAT = window.HADARAT || {};
  var H = window.HADARAT; H.q = q; H.qa = qa; H.esc = esc; H.bridge = bridge;
  H.localAsset = localAsset;
  // Local logo files shipped in public/ (trimmed from the uploaded brand artwork),
  // so branding never depends on an external asset service.
  var LOGO = '/hadarat-logo.webp';
  var MARK = '/hadarat-mark.webp';
  H.LOGO = LOGO; H.MARK = MARK;

  /* ---------- overlay (same markup as the existing feature windows) ---------- */
  H.openOverlay = function (title, html) {
    var m = q('#expansion-modal');
    if (!m) {
      m = document.createElement('div'); m.id = 'expansion-modal'; m.className = 'adventure-modal';
      m.innerHTML = '<div class="adventure-window"><div class="adventure-top"><h2 id="exp-title"></h2><button class="adventure-close" id="exp-close">×</button></div><div class="adventure-body" id="exp-body"></div></div>';
      document.body.append(m);
      q('#exp-close', m).onclick = function () { m.classList.remove('open'); };
      m.onclick = function (e) { if (e.target === m) m.classList.remove('open'); };
    }
    q('#exp-title', m).textContent = title; q('#exp-body', m).innerHTML = html; m.classList.add('open');
    if (H.onOverlayOpen) H.onOverlayOpen();
    return q('#exp-body', m);
  };
  H.closeOverlay = function () { var m = q('#expansion-modal'); if (m) m.classList.remove('open'); };

  /* ---------- branding: "حضارات" + logo ---------- */
  document.title = 'حضارات | رحلة تفاعلية عبر الزمن';
  var lg = q('header .logo');
  if (lg) { lg.classList.add('v5-logo'); lg.innerHTML = '<img class="v6-brand-ar" src="' + LOGO + '" alt="حضارات" width="980" height="247"><span class="v6-brand-en" data-no-translate lang="en"><img src="' + MARK + '" alt="" width="256" height="256">Civilizations</span>'; }
  var ico = q('link[rel="icon"]'); if (ico) ico.href = '/favicon.png';
  var hero = q('#home-view .hero');
  if (hero && !q('.v5-hero-brand', hero)) {
    var hb = document.createElement('div'); hb.className = 'v5-hero-brand v6-hero-brand';
    hb.innerHTML = '<img class="v6-brand-ar" src="' + LOGO + '" alt="حضارات" width="980" height="247"><span class="v6-brand-en" data-no-translate lang="en"><img src="' + MARK + '" alt="" width="256" height="256">Civilizations</span>';
    hero.insertBefore(hb, hero.firstChild);
    var h1 = q('h1', hero); if (h1) h1.textContent = 'حضارات: عوالم ضاعت… وأسرارها مستنية تكتشفها';
    var ps = qa('p', hero); if (ps[1]) ps[1].textContent = 'اختار حضارتك الأولى • اسأل تحوت عن أي سؤال • العب مع أصدقائك';
  }
  function renameMenu() {
    var mh = q('#site-menu .menu-head strong'); if (mh) mh.innerHTML = '<img src="' + MARK + '" alt="" width="256" height="256" style="height:22px;vertical-align:middle;margin-left:6px;background:#fbf6ea;border-radius:6px;padding:2px 4px"> حضارات';
    var foot = q('footer p'); if (foot) foot.textContent = 'حضارات • رحلة مفتوحة بين حضارات العالم';
    var menu = q('#site-menu');
    if (menu && !q('[data-menu="room"]', menu)) {
      var box = document.createElement('div');
      box.innerHTML = '<div class="menu-section-label">العب مع أصدقائك</div><button class="menu-link" data-menu="room"><span class="mi">🎮</span><span>اللعبة الجماعية<small>غرفة مسابقة مباشرة برمز دعوة</small></span></button>';
      var extra = q('#extra-menu-items', menu); menu.insertBefore(box, extra || null);
    }
    var prof = q('[data-menu="profile"]', menu || document);
    if (prof) prof.innerHTML = '<span class="mi">👤</span><span>حسابي<small>تسجيل الدخول بجوجل أو بالبريد</small></span>';
    var ai = q('[data-menu="ai"]', menu || document);
    if (ai) ai.innerHTML = '<span class="mi">𓅝</span><span>اسأل تحوت<small>مرشد الحكمة: تاريخ وحضارات</small></span>';
    var st = q('[data-menu="settings"] small', menu || document); if (st) st.textContent = 'الأصوات والمظهر والخلفيات';
  }
  renameMenu(); setTimeout(renameMenu, 600);

  /* ---------- floating calm ornaments ---------- */
  var orn = document.createElement('div'); orn.className = 'v5-orn'; orn.setAttribute('aria-hidden', 'true');
  for (var i = 0; i < 14; i++) { var d = document.createElement('i'); d.style.left = (Math.random() * 100) + '%'; d.style.animationDelay = (-Math.random() * 18) + 's'; d.style.animationDuration = (14 + Math.random() * 12) + 's'; orn.appendChild(d); }
  document.body.appendChild(orn);

  /* ---------- account chip ---------- */
  var acc = document.createElement('button'); acc.className = 'v5-account'; acc.type = 'button';
  acc.innerHTML = '<span class="av">👤</span><span>تسجيل الدخول</span>';
  acc.onclick = function () { var b = bridge(); if (b) b.openAccount(); };
  document.body.appendChild(acc);
  whenBridge(function (b) {
    b.onAuth(function (u) {
      acc.innerHTML = u ? '<span class="av">' + esc((u.name || '؟').charAt(0)) + '</span><span>' + esc(u.name) + '</span>' : '<span class="av">👤</span><span>تسجيل الدخول</span>';
    });
    b.registerCivs(civilizations.map(function (c) {
      var qs = (c.finalQuiz || []).slice();
      (c.chapters || []).forEach(function (ch) { qs = qs.concat(ch.quiz || []); });
      // Drop the generic filler questions added for every chapter.
      qs = qs.filter(function (x) { return x && x.q && !/موضوع هذا الفصل|يساعدنا على فهم حياة الناس/.test(x.q); });
      return { id: c.id, name: c.name, questions: qs.map(function (x) { return { q: x.q, options: x.options, answer: x.answer }; }) };
    }));
  });

  /* ---------- menu / hub routing (runs before the older handlers) ---------- */
  window.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-menu],[data-feature]');
    if (!t) return;
    var key = t.dataset.menu || t.dataset.feature;
    var map = {
      ai: function () { var b = bridge(); if (b) b.openGuide(guideContext()); },
      room: function () { var b = bridge(); if (b) b.openRoom(); },
      profile: function () { var b = bridge(); if (b) b.openAccount(); },
      settings: function () { H.settingsScreen(); },
      map: function () { H.mapScreen && H.mapScreen(); },
      day: function () { H.dayScreen && H.dayScreen(); },
      builder: function () { H.builderScreen && H.builderScreen(); }
    };
    if (!map[key]) return;
    e.preventDefault(); e.stopImmediatePropagation();
    var mn = q('#site-menu'), sh = q('#site-menu-shade'); if (mn) mn.classList.remove('open'); if (sh) sh.classList.remove('open');
    map[key]();
  }, true);

  /* ---------- guide context ---------- */
  function chapterPlainText() {
    var c = q('#chapter-content'); if (!c) return '';
    var clone = c.cloneNode(true);
    qa('.chapter-gallery,.gloss-hint,.v5-section', clone).forEach(function (x) { x.remove(); });
    return (clone.textContent || '').replace(/\s+/g, ' ').trim();
  }
  function guideContext() {
    var inCh = q('#chapter-view') && q('#chapter-view').style.display === 'block' && currentCiv;
    if (!inCh) return currentCiv ? { civ: currentCiv.name } : {};
    var ch = currentCiv.chapters[currentChapterIndex];
    return { civ: currentCiv.name, chapter: ch.title, excerpt: chapterPlainText().slice(0, 2500) };
  }
  H.guideContext = guideContext;

  /* ---------- chapter read-aloud ---------- */
  // Keep in sync with VOICE_PROFILES in src/lib/ai/voices.ts (ids feed /api/tts).
  var VOICES = [['Charon', 'قارئ هادئ'], ['Kore', 'قارئة دافئة'], ['Puck', 'قارئ مرح'], ['Fenrir', 'قارئ عميق'], ['Aoede', 'قارئة واضحة'], ['Leda', 'قارئة ناعمة'], ['Zephyr', 'قارئة مشرقة'], ['Orus', 'قارئ حازم']];
  function selectedVoice() { try { return localStorage.getItem('hadaratVoice') || 'Charon'; } catch (e) { return 'Charon'; } }
  function readBar() {
    var view = q('#chapter-view'); if (!view) return;
    var bar = q('.v5-readbar', view);
    if (!bar) {
      bar = document.createElement('div'); bar.className = 'v5-readbar';
      bar.innerHTML = '<button type="button" class="v5-read-btn"><span class="ic">🔊</span><span class="lbl">استمع إلى الفصل</span></button><label class="v5-voice">صوت القارئ <select aria-label="اختر صوت القارئ">' + VOICES.map(function (v) { return '<option value="' + v[0] + '">' + v[1] + '</option>'; }).join('') + '</select></label><small>أصوات متعددة مختلفة؛ اضغط زر القراءة مرة أخرى للإيقاف.</small>';
      var header = q('.chapter-header', view); view.insertBefore(bar, header);
      var picker = q('select', bar); picker.value = selectedVoice();
      picker.onchange = function () { try { localStorage.setItem('hadaratVoice', picker.value); } catch (e) {} var br = bridge(); if (br && br.speakingOwner() === 'chapter') br.stopSpeaking(); };
      q('.v5-read-btn', bar).onclick = function () {
        var b = bridge(); if (!b) return;
        if (b.speakingOwner() === 'chapter') { b.stopSpeaking(); return; }
        var ch = currentCiv.chapters[currentChapterIndex];
        setRead(true, true);
        b.speak('الفصل: ' + ch.title + '. ' + chapterPlainText(), 'chapter', selectedVoice());
      };
    }
    setRead(false);
  }
  function setRead(on, loading) {
    var btn = q('.v5-read-btn'); if (!btn) return;
    btn.classList.toggle('on', !!on);
    q('.ic', btn).innerHTML = on ? '<span class="v5-wave"><i></i><i></i><i></i><i></i></span>' : '🔊';
    q('.lbl', btn).textContent = on ? (loading ? 'جارٍ تجهيز الصوت…' : 'إيقاف القراءة') : 'استمع إلى الفصل';
  }
  whenBridge(function (b) { b.onSpeaking(function (sp, owner) { if (!sp || owner === 'chapter') setRead(sp && owner === 'chapter'); }); });

  /* ---------- wrap chapter rendering ---------- */
  var _show = window.showChapter;
  window.showChapter = function () {
    var r = _show.apply(this, arguments);
    var b = bridge(); if (b && b.speakingOwner() === 'chapter') b.stopSpeaking();
    try {
      readBar();
      if (H.buildChapterGames) H.buildChapterGames();
      buildVideos();
      if (b) b.setContext(guideContext());
    } catch (e) { console.error(e); }
    return r;
  };
  var _hide = window.hideAllViews;
  window.hideAllViews = function () {
    var b = bridge(); if (b && b.speakingOwner() === 'chapter') b.stopSpeaking();
    return _hide.apply(this, arguments);
  };

  /* ---------- congratulations + artifact after a chapter quiz ---------- */
  var _check = window.checkChapterQuiz;
  window.checkChapterQuiz = function () {
    var civ = currentCiv, idx = currentChapterIndex;
    var before = getCivProgress(civ.id).completedChapters.slice();
    var r = _check.apply(this, arguments);
    var after = getCivProgress(civ.id).completedChapters;
    var passed = q('#quiz-result') && q('#quiz-result').classList.contains('success');
    if (passed) celebrate(civ, idx, before.indexOf(idx) < 0, after.length);
    return r;
  };
  function artifactFor(civ, n) {
    var d = window.CIV_LANDMARKS && CIV_LANDMARKS[civ.id]; if (!d) return null;
    var all = (d.monuments || []).concat(d.discoveries || []);
    var it = all[Math.max(0, Math.min(all.length - 1, n - 1))]; if (!it) return null;
    var pool = (civGalleries[civ.id] || []);
    var img = landmarkImg(it[0], (pool[(n - 1) % Math.max(1, pool.length)] || [''])[0]);
    return { name: it[0], desc: it[1], img: img };
  }
  function celebrate(civ, idx, isNew, doneCount) {
    var ch = civ.chapters[idx];
    var art = artifactFor(civ, isNew ? doneCount : Math.max(1, doneCount));
    var wrap = document.createElement('div'); wrap.className = 'v5-congrats'; wrap.setAttribute('role', 'dialog');
    wrap.innerHTML = '<div class="box"><div style="font-size:3rem">🎉</div><h2>تهانينا على إنهاء فصل</h2><div class="chap">«' + esc(ch.title) + '»</div>' +
      '<p style="color:var(--text-muted);margin:6px 0 0">' + esc(civ.name) + ' — الفصل ' + (idx + 1) + ' من ' + civ.chapters.length + '</p>' +
      (art ? '<div class="art"><img src="' + esc(art.img) + '" alt="' + esc(art.name) + '" loading="lazy" decoding="async"><b>🏺 ' + (isNew ? 'حصلت على أثر جديد لمتحفك' : 'أثر هذا الفصل في متحفك') + ': ' + esc(art.name) + '</b><p style="margin:6px 0 0;font-size:.9rem;color:var(--text-muted)">' + esc(art.desc) + '</p></div>' : '') +
      '<div class="v5-row" style="justify-content:center"><button class="v5-ok">رائع! متابعة</button>' + (idx < civ.chapters.length - 1 ? '<button class="v5-next ghost v5-btn">الفصل التالي ←</button>' : '') + '</div></div>';
    document.body.appendChild(wrap);
    var close = function () { wrap.remove(); };
    q('.v5-ok', wrap).onclick = close; wrap.onclick = function (e) { if (e.target === wrap) close(); };
    var nx = q('.v5-next', wrap); if (nx) nx.onclick = function () { close(); var n = q('#next-after-quiz'); if (n) n.click(); };
    var colors = ['#c49a5a', '#2f5574', '#9c4221', '#2d8a7a', '#e8c872'];
    for (var i = 0; i < 40; i++) { var c = document.createElement('i'); c.className = 'v5-confetti'; c.style.left = Math.random() * 100 + 'vw'; c.style.background = colors[i % colors.length]; c.style.animationDelay = Math.random() * .6 + 's'; document.body.appendChild(c); setTimeout(function (x) { x.remove(); }.bind(null, c), 3400); }
    try { if (window.AudioContext) { var ac = new AudioContext(), o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(523, ac.currentTime); o.frequency.setValueAtTime(659, ac.currentTime + .12); o.frequency.setValueAtTime(784, ac.currentTime + .24); g.gain.setValueAtTime(.08, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + .6); o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + .6); } } catch (e) {}
  }

  /* ---------- video links per civilization ---------- */
  var CHANNELS = [
    ['الدحيح', 'حلقات مبسطة وممتعة'],
    ['ناشيونال جيوغرافيك أبوظبي', 'وثائقيات مصوّرة'],
    ['الجزيرة الوثائقية', 'أفلام وثائقية'],
    ['DW وثائقية', 'وثائقيات تاريخية'],
    ['TED-Ed', 'دروس قصيرة مترجمة']
  ];
  var VIDEO_TOPICS = {
    egypt: ['الحضارة المصرية القديمة', 'الأهرامات', 'توت عنخ آمون'],
    mesopotamia: ['حضارة بلاد الرافدين', 'السومريون', 'حمورابي بابل'],
    islamic: ['الحضارة الإسلامية', 'بيت الحكمة بغداد', 'علماء المسلمين'],
    greece: ['الحضارة اليونانية القديمة', 'أثينا الديمقراطية', 'سقراط أفلاطون أرسطو'],
    rome: ['الإمبراطورية الرومانية', 'الكولوسيوم', 'يوليوس قيصر'],
    china: ['الحضارة الصينية القديمة', 'سور الصين العظيم', 'طريق الحرير'],
    industrial: ['الثورة الصناعية', 'المحرك البخاري جيمس وات', 'القطارات البخارية']
  };
  function yt(query) { return 'https://www.youtube.com/results?search_query=' + encodeURIComponent(query); }
  function buildVideos() {
    var content = q('#chapter-content'); if (!content || !currentCiv) return;
    qa('.v5-videos-sec', content).forEach(function (x) { x.remove(); });
    var topics = VIDEO_TOPICS[currentCiv.id] || [currentCiv.name];
    var ch = currentCiv.chapters[currentChapterIndex];
    var items = [];
    CHANNELS.forEach(function (c, i) { items.push([c[0], topics[i % topics.length], c[1]]); });
    items.push(['الدحيح', ch.title, 'عن موضوع هذا الفصل']);
    items.push(['الجزيرة الوثائقية', ch.title, 'عن موضوع هذا الفصل']);
    var sec = document.createElement('section'); sec.className = 'v5-section v5-videos-sec';
    sec.innerHTML = '<h3>🎬 شاهد فيديوهات عن ' + esc(currentCiv.name) + '</h3><p class="lead">روابط بحث جاهزة على يوتيوب في قنوات عربية ووثائقية موثوقة؛ تفتح في نافذة جديدة.</p><div class="v5-videos">' +
      items.map(function (it) { return '<a class="v5-video" target="_blank" rel="noopener noreferrer" href="' + yt(it[0] + ' ' + it[1]) + '"><span class="yt"></span><span><b>' + esc(it[0]) + '</b><small>' + esc(it[1]) + ' • ' + esc(it[2]) + '</small></span></a>'; }).join('') + '</div>';
    content.appendChild(sec);
  }

  /* ---------- "هل تعلم" facts (reviewed) ---------- */
  var FACTS = {
    egypt: [
      'بُناة الأهرام لم يكونوا عبيداً بحسب الأدلة الأثرية؛ فقد عُثر قرب الجيزة على مساكن العمال ومقابرهم.',
      'استغرقت عملية التحنيط والدفن نحو 70 يوماً بحسب ما رواه المؤرخ الإغريقي هيرودوت.',
      'عرف المصريون تقويماً مدنياً من 365 يوماً (12 شهراً في كل منها 30 يوماً ثم 5 أيام إضافية)، وأثّر لاحقاً في التقويم اليولياني.',
      'ظل الهرم الأكبر أطول بناء شيّده الإنسان قرابة 3800 عام، حتى تجاوزته كاتدرائية لنكولن في إنجلترا في القرن الرابع عشر الميلادي.',
      'عاشت كليوباترا السابعة في زمن أقرب إلى هبوط الإنسان على القمر منه إلى زمن بناء الهرم الأكبر.',
      'أقدم إضراب عمالي معروف قام به عمال دير المدينة نحو 1157 ق.م في عهد رمسيس الثالث بسبب تأخر حصصهم من الحبوب.',
      'كلمة «هيروغليفية» يونانية الأصل ومعناها «النقوش المقدسة».',
      'صنع المصريون ورق البردي من سيقان نبات البردي الذي كان ينمو بكثرة في مستنقعات الدلتا.',
      'حكمت حتشبسوت مصر بصفتها فرعوناً نحو عشرين عاماً، وأرسلت بعثة تجارية شهيرة إلى بلاد بونت.',
      'استخدم المصريون نظاماً عشرياً في العد، ولكل من 1 و10 و100 و1000 رمز خاص.',
      'ارتبطت القطط بالإلهة باستت، وعُثر على مقابر تضم أعداداً كبيرة من القطط المحنطة.',
      'صُوِّر تحوت، إله الحكمة والكتابة، برأس طائر أبي منجل (الإيبيس) أو على هيئة قرد البابون.'
    ],
    mesopotamia: [
      'ملحمة جلجامش من أقدم الأعمال الأدبية المعروفة في العالم.',
      'سُمّيت الكتابة المسمارية بذلك لأن علاماتها تشبه المسامير، وكانت تُضغط بقلم من القصب على ألواح الطين.',
      'ورثنا عن بلاد الرافدين النظام الستيني، ولهذا تتكون الساعة من 60 دقيقة والدقيقة من 60 ثانية.',
      'تُعد أوروك من أوائل المدن الكبرى في التاريخ، وربما سكنها عشرات الآلاف نحو 3000 ق.م.',
      'كثير من أقدم النصوص المسمارية سجلات اقتصادية لحساب الحبوب والماشية، لا قصص وأشعار.',
      'تُعد إنخيدوانا، ابنة الملك سرجون الأكدي، أول مؤلفة معروفة باسمها في التاريخ.',
      'ضمّت مكتبة آشوربانيبال في نينوى آلاف الألواح الطينية، ومنها نسخ من ملحمة جلجامش.',
      'كانت بوابة عشتار في بابل مكسوة بالطوب المزجج الأزرق، وأُعيد بناء أجزاء منها في متحف بيرغامون في برلين.',
      'الزقورة معبد مدرّج ضخم، ومن أشهر ما بقي منها زقورة أور التي بُنيت في عهد الملك أور نمو.',
      'من أقدم العجلات المعروفة ما ظهر في بلاد الرافدين نحو 3500 ق.م، واستُخدمت في صناعة الفخار ثم في العربات.',
      'يُنسب إلى البابليين تقسيم الدائرة إلى 360 درجة، وما زلنا نستخدم هذا التقسيم.',
      'تُحفظ مسلة شريعة حمورابي اليوم في متحف اللوفر بباريس، وفي أعلاها مشهد للملك أمام إله الشمس والعدل شمش.'
    ],
    islamic: [
      'من عنوان كتاب الخوارزمي «المختصر في حساب الجبر والمقابلة» جاءت كلمة «الجبر»، ومن اسمه اشتُقت كلمة «خوارزمية».',
      'شرح ابن الهيثم أن الرؤية تحدث بدخول الضوء إلى العين، ويُعد كتابه «المناظر» من أهم كتب البصريات.',
      'أسست فاطمة الفهرية جامع القرويين في فاس عام 859م، وتطور إلى مؤسسة تعليمية من أقدم المؤسسات القائمة حتى اليوم.',
      'ظل كتاب «القانون في الطب» لابن سينا مرجعاً في جامعات أوروبا لقرون.',
      'وصف ابن النفيس الدورة الدموية الصغرى (الرئوية) في القرن الثالث عشر الميلادي.',
      'رسم الإدريسي خريطة شهيرة للعالم لملك صقلية روجر الثاني عام 1154م.',
      'قطع ابن بطوطة في رحلاته نحو 120 ألف كيلومتر خلال قرابة 30 عاماً.',
      'انتقلت صناعة الورق إلى العالم الإسلامي في القرن الثامن الميلادي، وأُنشئت مصانع للورق في بغداد.',
      'الأرقام المعروفة في أوروبا باسم «الأرقام العربية» أصلها هندي، ونقلها العلماء المسلمون إلى الغرب.',
      'وصف الجزري عام 1206م آلات وساعات مائية دقيقة في كتابه «الجامع بين العلم والعمل النافع في صناعة الحيل».',
      'ازدهر بيت الحكمة في بغداد في عهد الخليفة المأمون، وتُرجمت فيه كتب يونانية وفارسية وهندية إلى العربية.',
      'بُني قصر الحمراء في غرناطة في عهد بني نصر، ويشتهر بزخارفه ونقوشه الهندسية الدقيقة.'
    ],
    greece: [
      'أُقيمت أول ألعاب أولمبية مسجلة عام 776 ق.م في أولمبيا.',
      'كلمة «ديمقراطية» يونانية الأصل ومعناها «حكم الشعب».',
      'قدّر إراتوستينس محيط الأرض نحو 240 ق.م بمقارنة زاوية الشمس في مدينتين، وجاء تقديره قريباً من الحقيقة.',
      'كان سقراط معلم أفلاطون، وأفلاطون معلم أرسطو، وأرسطو معلم الإسكندر الأكبر.',
      'لم يترك سقراط كتباً مكتوبة، وعرفنا أفكاره من تلاميذه وخاصة أفلاطون.',
      'شُيّد البارثينون في أثينا بين عامي 447 و432 ق.م تقريباً تكريماً للإلهة أثينا.',
      'آلية أنتيكيثيرا جهاز يوناني قديم من التروس يُعد من أقدم «الحواسيب التناظرية»، وكان يحسب مواقع الشمس والقمر والكسوف.',
      'يشتهر المسرح اليوناني في إبيداوروس بصوتياته المذهلة، فيُسمع الكلام الهادئ من آخر صفوفه.',
      'طوّر الإغريق أبجديتهم من الأبجدية الفينيقية وأضافوا إليها رموزاً لحروف العلة.',
      'استُوحي سباق الماراثون الحديث من رواية عن عدّاء ركض من ماراثون إلى أثينا ليعلن النصر.',
      'كانت التماثيل والمعابد اليونانية ملوّنة في الأصل، ثم بهتت ألوانها مع الزمن.',
      'أسس أفلاطون «الأكاديمية» في أثينا نحو عام 387 ق.م.'
    ],
    rome: [
      'بلغت الإمبراطورية الرومانية أقصى اتساعها في عهد الإمبراطور تراجان نحو عام 117م.',
      'كان الكولوسيوم يتسع لنحو 50 ألف متفرج، وتقدّر بعض المصادر سعته بأكثر من ذلك.',
      'استخدم الرومان خرسانة من الجير والرماد البركاني، وما زالت مبانٍ مثل البانثيون قائمة حتى اليوم.',
      'قبة البانثيون في روما ما زالت أكبر قبة من الخرسانة غير المسلحة في العالم.',
      'بنى الرومان شبكة هائلة من الطرق المرصوفة تُقدّر بعشرات الآلاف من الكيلومترات.',
      'سُمّي شهر يوليو نسبة إلى يوليوس قيصر، وأغسطس نسبة إلى الإمبراطور أغسطس.',
      'أقرّ يوليوس قيصر التقويم اليولياني عام 46 ق.م، وعنه تطوّر التقويم الميلادي المستخدم اليوم.',
      'دفن ثوران بركان فيزوف عام 79م مدينة بومبي، فحفظ الرماد تفاصيل الحياة اليومية فيها.',
      'اللاتينية أصل لغات منها الإيطالية والفرنسية والإسبانية والبرتغالية والرومانية.',
      'نقلت القنوات المائية الرومانية المياه لمسافات طويلة بالاعتماد على انحدار بسيط ومدروس.',
      'استمرت الإمبراطورية الرومانية الشرقية (البيزنطية) حتى سقوط القسطنطينية عام 1453م.',
      'لا تحتوي الأرقام الرومانية على رمز للصفر.'
    ],
    china: [
      'تُعرف البوصلة والورق والطباعة والبارود باسم «الاختراعات الأربعة العظيمة» للصين القديمة.',
      'أقدم كتاب مطبوع مؤرَّخ معروف هو «سوترا الماس» الصيني المطبوع عام 868م.',
      'يضم جيش التيراكوتا آلاف التماثيل لجنود بالحجم الطبيعي تقريباً، وتختلف ملامح وجوهها.',
      'اكتشف مزارعون جيش التيراكوتا بالصدفة عام 1974 أثناء حفر بئر قرب مدينة شيان.',
      'لم يكن طريق الحرير طريقاً واحداً، بل شبكة طرق برية وبحرية ربطت الصين بآسيا الوسطى والشرق الأوسط وأوروبا.',
      'ظل إنتاج الحرير سراً تحتفظ به الصين لقرون طويلة.',
      'سور الصين العظيم لا يُرى بالعين المجردة من القمر، خلافاً للاعتقاد الشائع.',
      'القناة الكبرى في الصين من أطول القنوات الصناعية في العالم، ويزيد طولها على 1700 كيلومتر.',
      'صنع العالم تشانغ هنغ نحو عام 132م جهازاً يكشف حدوث الزلازل البعيدة واتجاهها.',
      'انتشر شرب الشاي في الصين انتشاراً واسعاً في عهد أسرة تانغ، ومنها انتقل إلى العالم.',
      'وصلت الرحلات البحرية الكبرى للأدميرال تشنغ خه بين عامي 1405 و1433م إلى سواحل شرق أفريقيا.',
      'الكتابة الصينية من أقدم أنظمة الكتابة المستخدمة باستمرار، وأقدم شواهدها نقوش على عظام العرافة.'
    ],
    industrial: [
      'بدأت الثورة الصناعية في بريطانيا في القرن الثامن عشر.',
      'حسّن جيمس وات المحرك البخاري بإضافة مكثف منفصل (براءة 1769)، وسُمّيت وحدة القدرة «واط» باسمه.',
      'افتُتح أول خط مترو أنفاق في العالم في لندن عام 1863.',
      'عُرض في المعرض الكبير بلندن عام 1851 أكثر من 100 ألف معروض داخل مبنى قصر الكريستال.',
      'أُرسلت أول رسالة تلغراف بعيدة المدى بشفرة مورس بين واشنطن وبالتيمور عام 1844.',
      'اخترع جيمس هارغريفز آلة الغزل «جيني» نحو عام 1764.',
      'كتبت آدا لوفلايس عام 1843 ما يُعد أول برنامج حاسوبي، لآلة تشارلز باباج التحليلية.',
      'حصل ألكسندر غراهام بيل على براءة اختراع الهاتف عام 1876.',
      'قدّم توماس إديسون عام 1879 مصباحاً كهربائياً عملياً يدوم ساعات طويلة.',
      'خفّض خط التجميع المتحرك في مصانع هنري فورد عام 1913 زمن تجميع السيارة من نحو 12 ساعة إلى قرابة ساعة ونصف.',
      'عانت المدن الصناعية مثل مانشستر ولندن تلوثاً شديداً بسبب دخان المصانع والفحم.',
      'كان عمل الأطفال شائعاً في المصانع الأولى، حتى صدرت قوانين مثل قانون المصانع البريطاني عام 1833 لتقييده.'
    ]
  };
  if (window.CIV_LANDMARKS) Object.keys(FACTS).forEach(function (id) { if (CIV_LANDMARKS[id]) CIV_LANDMARKS[id].facts = FACTS[id].slice(); });
  H.FACTS = FACTS;

  /* ---------- settings: sounds, themes, ancient backgrounds ---------- */
  function bgChoices() {
    var civs = civilizations.slice();
    var currentId = '';
    try { if (typeof currentCiv !== 'undefined' && currentCiv && currentCiv.id) currentId = currentCiv.id; } catch (e) {}
    if (currentId) civs.sort(function (a, b) { return a.id === currentId ? -1 : b.id === currentId ? 1 : 0; });
    var groups = [];
    civs.forEach(function (c) {
      var items = [];
      (civGalleries[c.id] || []).forEach(function (it) { var u = wmDirect(it[0]); if (u && u.indexOf('data:') !== 0 && (u.indexOf('/images/') === 0 || u.indexOf('https://') === 0)) items.push({ url: u, label: it[1] }); });
      if (items.length) groups.push({ civ: c.name, items: items });
    });
    return groups;
  }
  function applyBg() {
    var u = ''; try { u = localStorage.getItem('hadaratBg') || ''; } catch (e) {}
    u = localAsset(u);
    if (u) {
      document.body.classList.add('has-civ-bg');
      document.body.style.backgroundImage = 'url("' + u + '")';
      /* If the asset host refuses the image, swap in the Wikimedia copy. */
      var probe = new Image();
      probe.onerror = function () {
        var fb = window.__wmFallbackFor && window.__wmFallbackFor(u);
        if (fb) document.body.style.backgroundImage = 'url("' + fb + '")';
      };
      probe.src = u;
    }
    else { document.body.classList.remove('has-civ-bg'); document.body.style.backgroundImage = ''; }
  }
  applyBg();
  /* The portal's settings screen lives inside its expansion IIFE, so it is
     unreachable from here (window.settingsScreen starts undefined) — and
     this file's window-capture menu handler runs first and stops
     propagation, so the portal screen never fires either. Render the full
     settings screen here instead: backgrounds + the portal's advanced
     sound controls (same localStorage keys, so its click sounds follow the
     choices) + themes. */
  function v5ClickSound() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      var ctx = v5ClickSound._ctx || (v5ClickSound._ctx = new AC());
      if (ctx.state === 'suspended') ctx.resume();
      var type = localStorage.getItem('civSoundType') || 'soft';
      var vol = Number(localStorage.getItem('civSoundVolume') || '.045');
      var freq = { soft: 520, bell: 880, classic: 340, mechanical: 180, wood: 240 }[type] || 520;
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type === 'bell' ? 'sine' : 'triangle';
      o.frequency.value = freq;
      g.gain.setValueAtTime(Math.min(0.5, vol * 4), ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.18);
      o.connect(g); g.connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + 0.2);
    } catch (e) { /* audible feedback is best-effort */ }
  }
  H.settingsScreen = function () {
    var on = localStorage.getItem('civSound') !== 'off';
    var type = localStorage.getItem('civSoundType') || 'soft';
    var vol = Number(localStorage.getItem('civSoundVolume') || '.045');
    var cur = ''; try { cur = localStorage.getItem('hadaratBg') || ''; } catch (e) {}
    cur = localAsset(cur);
    var choices = bgChoices();
    var soundTypes = [['soft', 'ناعم'], ['bell', 'جرس'], ['classic', 'كلاسيكي'], ['mechanical', 'ميكانيكي'], ['wood', 'خشبي']];
    var body = H.openOverlay('⚙️ الإعدادات',
      '<article class="adventure-item"><h3>🖼️ خلفية الموقع</h3><p class="adventure-lead">اختر صورة من آثار الحضارات القديمة الموجودة في الموقع لتكون خلفية هادئة خلف المحتوى.</p><div class="v5-bg-grid"><button data-bg="" class="' + (cur ? '' : 'active') + '" style="display:grid;place-items:center;font-weight:700">بدون خلفية</button>' +
      '</div>' + choices.map(function (g) { return '<h4 style="margin:14px 0 6px;font-size:15px">' + esc(g.civ) + '</h4><div class="v5-bg-grid">' + g.items.map(function (c) { return '<button data-bg="' + esc(c.url) + '" class="' + (cur === c.url ? 'active' : '') + '" title="' + esc(c.label) + '"><img src="' + esc(c.url) + '" alt="' + esc(c.label) + '" loading="lazy"><span>' + esc(c.label) + '</span></button>'; }).join('') + '</div>'; }).join('') + '</article>' +
      '<article class="adventure-item"><h3>🔊 صوت الضغط</h3><label><input type="checkbox" id="sound-toggle" ' + (on ? 'checked' : '') + '> تشغيل أصوات الأزرار</label><label>نوع الصوت<select id="sound-type" class="catalog-search">' +
      soundTypes.map(function (t) { return '<option value="' + t[0] + '"' + (type === t[0] ? ' selected' : '') + '>' + t[1] + '</option>'; }).join('') +
      '</select></label><label>مستوى الصوت <input id="sound-volume" type="range" min="0.01" max="0.12" step="0.005" value="' + vol + '"></label><button class="adventure-action" id="sound-test">تجربة الصوت</button></article>' +
      '<article class="adventure-item"><h3>🎨 المظهر</h3><div class="choice-row"><button data-theme="default">فاتح</button><button data-theme="dark">داكن</button><button data-theme="warm">دافئ</button><button data-theme="forest">أخضر</button><button data-theme="violet">بنفسجي</button><button data-theme="ocean">محيطي</button><button data-theme="rose">وردي</button></div></article>');
    body = body || q('#exp-body');
    if (!body) return;
    qa('[data-bg]', body).forEach(function (b) {
      b.onclick = function () { try { localStorage.setItem('hadaratBg', b.dataset.bg); } catch (e) {} qa('[data-bg]', body).forEach(function (x) { x.classList.toggle('active', x === b); }); applyBg(); };
    });
    qa('[data-theme]', body).forEach(function (x) { x.onclick = function () { if (window.setTheme) window.setTheme(x.dataset.theme); }; });
    var st = q('#sound-toggle', body); if (st) st.onchange = function (e) { localStorage.setItem('civSound', e.target.checked ? 'on' : 'off'); };
    var sty = q('#sound-type', body); if (sty) sty.onchange = function (e) { localStorage.setItem('civSoundType', e.target.value); };
    var svol = q('#sound-volume', body); if (svol) svol.oninput = function (e) { localStorage.setItem('civSoundVolume', e.target.value); };
    var stest = q('#sound-test', body); if (stest) stest.onclick = function () { v5ClickSound(); };
  };
  window.settingsScreen = H.settingsScreen;
})();

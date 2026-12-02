/* حضارات — ألعاب تفاعلية داخل كل فصل: «طابق الأثر بصورته» و«صح أم خطأ» و«رتّب الحروف». */
(function () {
  'use strict';
  var H = window.HADARAT; if (!H) return;
  var q = H.q, qa = H.qa, esc = H.esc;
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function tick(ok) { try { if (window.soundOn === false) return; var ac = new AudioContext(), o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = ok ? 660 : 200; g.gain.setValueAtTime(.05, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + .25); o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + .25); } catch (e) {} }

  function monuments(civ) {
    var d = window.CIV_LANDMARKS && CIV_LANDMARKS[civ.id]; if (!d) return [];
    var map = (window.IMG_MAP && IMG_MAP.l) || {};
    var seen = {};
    return (d.monuments || []).concat(d.discoveries || []).filter(function (m) {
      var u = map[m[0]]; if (!u || seen[u]) return false; seen[u] = 1; return true;
    }).map(function (m) { return { name: m[0], img: map[m[0]] }; });
  }

  function matchGame(host, civ) {
    var all = shuffle(monuments(civ)).slice(0, 4);
    if (all.length < 3) { host.innerHTML = '<p class="lead">لا توجد صور كافية لهذه الحضارة بعد.</p>'; return; }
    var pics = shuffle(all), names = shuffle(all), sel = null, done = 0, tries = 0;
    host.innerHTML = '<p class="lead">اضغط على صورة ثم على اسم الأثر الذي تظهره.</p><div class="v5-match"><div class="col" data-col="img">' +
      pics.map(function (m) { return '<button class="v5-card" data-k="' + esc(m.name) + '"><img src="' + esc(m.img) + '" alt="صورة أثر من ' + esc(civ.name) + '" loading="lazy"></button>'; }).join('') +
      '</div><div class="col" data-col="name">' + names.map(function (m) { return '<button class="v5-card" data-k="' + esc(m.name) + '">' + esc(m.name) + '</button>'; }).join('') +
      '</div></div><p class="v5-score" aria-live="polite"></p>';
    var score = q('.v5-score', host);
    qa('.v5-card', host).forEach(function (b) {
      b.onclick = function () {
        if (b.classList.contains('ok')) return;
        var col = b.parentNode.dataset.col;
        if (!sel || sel.parentNode.dataset.col === col) { if (sel) sel.classList.remove('sel'); sel = b; b.classList.add('sel'); return; }
        tries++;
        if (sel.dataset.k === b.dataset.k) {
          sel.classList.remove('sel'); sel.classList.add('ok'); b.classList.add('ok'); done++; tick(true);
          if (done === all.length) score.textContent = '🏆 أحسنت! طابقت ' + done + ' آثار في ' + tries + ' محاولة.';
        } else {
          tick(false); [sel, b].forEach(function (x) { x.classList.remove('bad'); void x.offsetWidth; x.classList.add('bad'); });
          sel.classList.remove('sel');
        }
        sel = null;
      };
    });
  }

  function tfGame(host, civ, ch) {
    var pool = (ch.quiz || []).concat(civ.finalQuiz || []).filter(function (x) { return x && x.q && x.options && x.options.length > 1 && !/موضوع هذا الفصل|يساعدنا على فهم حياة الناس/.test(x.q); });
    var items = shuffle(pool).slice(0, 5).map(function (x) {
      var truth = Math.random() < .5, wrong = x.options.map(function (_, i) { return i; }).filter(function (i) { return i !== x.answer; });
      var pick = truth ? x.answer : wrong[Math.floor(Math.random() * wrong.length)];
      return { q: x.q, a: x.options[pick], truth: truth, right: x.options[x.answer] };
    });
    if (!items.length) { host.innerHTML = '<p class="lead">لا توجد أسئلة كافية.</p>'; return; }
    var i = 0, pts = 0;
    function show() {
      if (i >= items.length) { host.innerHTML = '<div class="v5-tf"><div class="stmt" style="text-align:center"><b>انتهت الجولة: ' + pts + ' من ' + items.length + '</b> ' + (pts === items.length ? '🌟' : '') + '</div><div class="v5-row" style="justify-content:center"><button class="v5-btn" data-re>جولة جديدة</button></div></div>'; q('[data-re]', host).onclick = function () { tfGame(host, civ, ch); }; return; }
      var it = items[i];
      host.innerHTML = '<div class="v5-tf"><small>العبارة ' + (i + 1) + ' من ' + items.length + ' • نقاطك: ' + pts + '</small><div class="stmt">❓ ' + esc(it.q) + '<br><b>← ' + esc(it.a) + '</b></div><div class="v5-row"><button data-v="1">✔️ صحيح</button><button data-v="0" class="ghost v5-btn">✖️ خطأ</button></div><p class="v5-tf-out" aria-live="polite"></p></div>';
      qa('[data-v]', host).forEach(function (b) {
        b.onclick = function () {
          var ok = (b.dataset.v === '1') === it.truth; if (ok) pts++; tick(ok);
          qa('[data-v]', host).forEach(function (x) { x.disabled = true; });
          q('.v5-tf-out', host).innerHTML = (ok ? '✅ إجابة صحيحة! ' : '❌ ليست كذلك. ') + (it.truth ? '' : 'الإجابة الصحيحة: <b>' + esc(it.right) + '</b> ') + '<button class="v5-btn" style="margin-inline-start:8px" data-n>التالي</button>';
          q('[data-n]', host).onclick = function () { i++; show(); };
        };
      });
    }
    show();
  }

  function scrambleGame(host, civ) {
    var words = shuffle(monuments(civ).map(function (m) { return m.name.replace(/\s*\(.*?\)\s*/g, '').trim(); }).filter(function (w) { return w.length >= 4 && w.length <= 16; })).slice(0, 3);
    if (!words.length) { host.innerHTML = '<p class="lead">لا توجد كلمات كافية.</p>'; return; }
    var i = 0;
    function show() {
      if (i >= words.length) { host.innerHTML = '<div class="v5-tf"><div class="stmt" style="text-align:center">🏺 رتّبت كل الأسماء! <button class="v5-btn" data-re>العب مجدداً</button></div></div>'; q('[data-re]', host).onclick = function () { scrambleGame(host, civ); }; return; }
      var w = words[i], letters = Array.from(w.replace(/\s/g, '')), mixed = shuffle(letters.map(function (l, k) { return { l: l, k: k }; })), typed = [];
      host.innerHTML = '<p class="lead">رتّب الحروف لتكوّن اسم أثر من ' + esc(civ.name) + ' (' + letters.length + ' حرفاً، بدون مسافات).</p><div class="v5-scr-ans" aria-live="polite"></div><div class="v5-row v5-scr">' + mixed.map(function (m, j) { return '<button data-j="' + j + '">' + esc(m.l) + '</button>'; }).join('') + '</div><div class="v5-row" style="margin-top:8px"><button class="v5-btn ghost" data-undo>↩️ تراجع</button><button class="v5-btn ghost" data-hint>💡 تلميح</button></div>';
      var ans = q('.v5-scr-ans', host);
      function draw() { ans.textContent = typed.map(function (j) { return mixed[j].l; }).join('') || '…'; }
      draw();
      qa('[data-j]', host).forEach(function (b) {
        b.onclick = function () {
          typed.push(+b.dataset.j); b.disabled = true; draw();
          if (typed.length === letters.length) {
            var ok = typed.map(function (j) { return mixed[j].l; }).join('') === letters.join(''); tick(ok);
            if (ok) { ans.innerHTML = '✅ ' + esc(w); setTimeout(function () { i++; show(); }, 1100); }
            else { ans.textContent = '❌ حاول مرة أخرى'; setTimeout(function () { typed = []; qa('[data-j]', host).forEach(function (x) { x.disabled = false; }); draw(); }, 900); }
          }
        };
      });
      q('[data-undo]', host).onclick = function () { var j = typed.pop(); if (j != null) q('[data-j="' + j + '"]', host).disabled = false; draw(); };
      q('[data-hint]', host).onclick = function () { ans.textContent = 'يبدأ بـ «' + letters[0] + '» وينتهي بـ «' + letters[letters.length - 1] + '»'; setTimeout(draw, 1600); };
    }
    show();
  }

  H.buildChapterGames = function () {
    var content = q('#chapter-content'); if (!content || typeof currentCiv === 'undefined' || !currentCiv) return;
    qa('.v5-games-sec', content).forEach(function (x) { x.remove(); });
    var civ = currentCiv, ch = civ.chapters[currentChapterIndex];
    var sec = document.createElement('section'); sec.className = 'v5-section v5-games-sec';
    sec.innerHTML = '<h3>🎲 العب وتعلّم</h3><p class="lead">ألعاب قصيرة تساعدك على تذكّر الفصل قبل التحدي.</p><div class="v5-tabs"><button data-g="match" class="active">🖼️ طابق الأثر</button><button data-g="tf">✔️ صح أم خطأ</button><button data-g="scr">🔤 رتّب الحروف</button></div><div class="v5-game-host"></div>';
    content.appendChild(sec);
    var host = q('.v5-game-host', sec);
    var run = { match: function () { matchGame(host, civ); }, tf: function () { tfGame(host, civ, ch); }, scr: function () { scrambleGame(host, civ); } };
    qa('[data-g]', sec).forEach(function (b) { b.onclick = function () { qa('[data-g]', sec).forEach(function (x) { x.classList.toggle('active', x === b); }); run[b.dataset.g](); }; });
    run.match();
  };
})();

/* حضارات — ألعاب تفاعلية داخل كل فصل. كل فصل يحصل على مجموعة ألعاب مختلفة تُبنى من نصه وأسئلته. */
(function () {
  'use strict';
  var H = window.HADARAT; if (!H) return;
  var q = H.q, qa = H.qa, esc = H.esc;
  var timer = null;
  function stop() { if (timer) { clearInterval(timer); timer = null; } }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function uniq(a) { var s = {}; return a.filter(function (x) { if (!x || s[x]) return false; s[x] = 1; return true; }); }
  function clean(t) { return String(t || '').replace(/\s+/g, ' ').trim(); }
  function trim(t, n) { t = clean(t); return t.length > n ? t.slice(0, n).replace(/\s+\S*$/, '') + '…' : t; }
  function tick(ok) { try { if (window.soundOn === false) return; var ac = new AudioContext(), o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = ok ? 660 : 200; g.gain.setValueAtTime(.05, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + .25); o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + .25); } catch (e) {} }
  function finish(host, text, replay) {
    stop();
    host.innerHTML = '<div class="v5-tf"><div class="stmt" style="text-align:center"><b>' + text + '</b></div><div class="v5-row" style="justify-content:center"><button class="v5-btn" data-re>🔁 العب مجدداً</button></div></div>';
    q('[data-re]', host).onclick = replay;
  }
  function stars(p, n) { return p === n ? ' 🌟' : p >= n / 2 ? ' 👏' : ''; }
  function noLetters(w) { return w.replace(/[\s\u064B-\u0652ـ]/g, ''); }

  function monuments(civ) {
    var d = window.CIV_LANDMARKS && CIV_LANDMARKS[civ.id]; if (!d) return [];
    var map = (window.IMG_MAP && IMG_MAP.l) || {}, seen = {};
    return (d.monuments || []).concat(d.discoveries || []).filter(function (m) {
      var u = map[m[0]]; if (!u || seen[u]) return false; seen[u] = 1; return true;
    }).map(function (m) { return { name: m[0], core: m[0].replace(/\s*\(.*?\)\s*/g, '').trim(), img: map[m[0]] }; });
  }
  function sentencesOf(t) { return (t.replace(/ق\.\s?م/g, 'ق•م').match(/[^.!؟?]+[.!؟?]*/g) || []).map(function (s) { return clean(s.replace(/ق•م/g, 'ق.م')); }); }
  var UNIT = /^(\d[\d,.]*)\s*(مليون|ألف)?\s*(متراً|متر|كيلومتراً|كيلومتر|كم|أطنان|طناً|طن|يوماً|يوم|عموداً|عمود|كتلة|سنة|عاماً|عام|شخص|نسمة|كيلوغرام|ميل|مدينة|جندي|كتاب|%)/;

  function context(civ, ch, idx) {
    var box = document.createElement('div'); box.innerHTML = ch.content || '';
    var paras = qa('p', box).map(function (p) { return clean(p.textContent); }).filter(Boolean);
    var heads = [];
    qa('h3', box).forEach(function (h) {
      var n = h.nextElementSibling; while (n && n.tagName !== 'P' && n.tagName !== 'H3') n = n.nextElementSibling;
      if (n && n.tagName === 'P') heads.push({ h: clean(h.textContent), p: trim(sentencesOf(clean(n.textContent))[0] || n.textContent, 120) });
    });
    var text = paras.join(' ');
    var sents = sentencesOf(text).filter(function (s) { return s.length >= 30 && s.length <= 220; });
    var quiz = (ch.quiz || []).filter(function (x) { return x && x.q && x.options && x.options.length > 1 && x.options[x.answer]; });
    var years = [], nums = [], seenY = {};
    sents.forEach(function (s) {
      if (/\d\s*[-–]\s*\d/.test(s)) return;
      var re = /(\d{3,4})(\s*ق\.\s?م)?/g, m;
      while ((m = re.exec(s))) {
        var before = s.slice(Math.max(0, m.index - 8), m.index), after = s.slice(m.index + m[0].length, m.index + m[0].length + 4);
        var bc = !!m[2], isY = bc || /(عام|سنة|حوالي|نحو|منذ)\s*$/.test(before) || /^\s*م(\s|[.،]|$)/.test(after);
        if (isY && !UNIT.test(s.slice(m.index))) {
          var v = bc ? -(+m[1]) : +m[1];
          if (!seenY[v]) { seenY[v] = 1; years.push({ s: s, raw: m[0], v: v, label: m[1] + (bc ? ' ق.م' : ' م') }); }
          break;
        }
      }
      var nre = /\d[\d,.]*/g, k;
      while ((k = nre.exec(s))) {
        var u = s.slice(k.index).match(UNIT);
        if (u) { var val = parseFloat(u[1].replace(/,/g, '')); if (val > 1) { nums.push({ s: s, raw: u[1], v: val, unit: (u[2] ? u[2] + ' ' : '') + u[3] }); break; } }
      }
    });
    var answers = quiz.map(function (x) { return clean(x.options[x.answer]); });
    var mons = monuments(civ), monsIn = mons.filter(function (m) { return text.indexOf(m.core) >= 0; });
    var present = uniq(answers.filter(function (a) { return a.length >= 3 && a.length <= 30 && text.indexOf(a) >= 0; }).concat(monsIn.map(function (m) { return m.core; })));
    var words = uniq(answers.concat(monsIn.map(function (m) { return m.core; }), heads.map(function (h) { return h.h.split(' ').sort(function (a, b) { return b.length - a.length; })[0]; }))
      .filter(function (w) { var n = noLetters(w).length; return w.split(' ').length <= 2 && n >= 3 && n <= 12 && !/\d/.test(w); }));
    var hintOf = {}; quiz.forEach(function (x) { hintOf[clean(x.options[x.answer])] = x.q; });
    var other = [];
    (civ.chapters || []).forEach(function (c, i) { if (i === idx) return; (c.quiz || []).forEach(function (x) { var a = x.options && x.options[x.answer]; if (a && a.length <= 30 && text.indexOf(a) < 0) other.push(clean(a)); }); });
    return { civ: civ, ch: ch, idx: idx, text: text, heads: heads, sents: sents, quiz: quiz, years: years, nums: nums, mons: mons, monsIn: monsIn, present: present, words: words, hintOf: hintOf, other: uniq(other) };
  }

  /* ===== 1. طابق الأثر ===== */
  function pairMatch(host, pairs, lead, onDone) {
    var left = shuffle(pairs), right = shuffle(pairs), sel = null, done = 0, tries = 0;
    host.innerHTML = '<p class="lead">' + lead + '</p><div class="v5-match"><div class="col" data-col="a">' +
      left.map(function (m) { return '<button class="v5-card" data-k="' + m.k + '">' + m.a + '</button>'; }).join('') + '</div><div class="col" data-col="b">' +
      right.map(function (m) { return '<button class="v5-card" data-k="' + m.k + '">' + m.b + '</button>'; }).join('') + '</div></div><p class="v5-score" aria-live="polite"></p>';
    qa('.v5-card', host).forEach(function (b) {
      b.onclick = function () {
        if (b.classList.contains('ok')) return;
        var col = b.parentNode.dataset.col;
        if (!sel || sel.parentNode.dataset.col === col) { if (sel) sel.classList.remove('sel'); sel = b; b.classList.add('sel'); return; }
        tries++;
        if (sel.dataset.k === b.dataset.k) { sel.classList.remove('sel'); sel.classList.add('ok'); b.classList.add('ok'); done++; tick(true); if (done === pairs.length) onDone(tries); }
        else { tick(false); [sel, b].forEach(function (x) { x.classList.remove('bad'); void x.offsetWidth; x.classList.add('bad'); }); sel.classList.remove('sel'); }
        sel = null;
      };
    });
  }
  function matchGame(host, c) {
    var pool = c.monsIn.length >= 3 ? c.monsIn : c.monsIn.concat(shuffle(c.mons.filter(function (m) { return c.monsIn.indexOf(m) < 0; })));
    var all = shuffle(pool).slice(0, 4);
    pairMatch(host, all.map(function (m, i) { return { k: i, a: '<img src="' + esc(m.img) + '" alt="صورة ' + esc(m.core) + '" loading="lazy">', b: esc(m.name) }; }), 'اضغط على صورة ثم على اسم الأثر الذي تظهره.',
      function (t) { q('.v5-score', host).innerHTML = '🏆 طابقت ' + all.length + ' آثار في ' + t + ' محاولة. <button class="v5-btn" data-re>🔁 مجدداً</button>'; q('[data-re]', host).onclick = function () { matchGame(host, c); }; });
  }
  /* ===== 7. العنوان والفقرة ===== */
  function headsGame(host, c) {
    var hs = shuffle(c.heads).slice(0, 4);
    pairMatch(host, hs.map(function (h, i) { return { k: i, a: '<b>' + esc(h.h) + '</b>', b: esc(h.p) }; }), 'صِل كل عنوان من الفصل بالفقرة التي تبدأ تحته.',
      function (t) { finish(host, '📑 رتّبت أقسام الفصل في ' + t + ' محاولة', function () { headsGame(host, c); }); });
  }

  /* ===== 2. صح أم خطأ (عبارات من نص الفصل) ===== */
  function alterNum(v, isYear) {
    if (isYear) { var d = (Math.random() < .5 ? -1 : 1) * (200 + 100 * Math.floor(Math.random() * 8)); return Math.abs(v + d); }
    var f = [2, 3, .5][Math.floor(Math.random() * 3)], r = Math.round(v * f); return r === v ? v + 10 : r;
  }
  function tfGame(host, c) {
    var facts = c.nums.map(function (n) { return { s: n.s, raw: n.raw, v: n.v, y: false }; }).concat(c.years.map(function (y) { return { s: y.s, raw: y.raw.replace(/\s*ق\.\s?م/, ''), v: Math.abs(y.v), y: true }; }));
    var items = shuffle(facts).slice(0, 5).map(function (f) {
      var truth = Math.random() < .55, shown = truth ? f.s : f.s.replace(f.raw, String(alterNum(f.v, f.y)));
      return { s: trim(shown, 200), truth: truth, right: trim(f.s, 200) };
    });
    var i = 0, pts = 0;
    function show() {
      if (i >= items.length) return finish(host, 'انتهت الجولة: ' + pts + ' من ' + items.length + stars(pts, items.length), function () { tfGame(host, c); });
      var it = items[i];
      host.innerHTML = '<div class="v5-tf"><small>عبارة ' + (i + 1) + ' من ' + items.length + ' • نقاطك: ' + pts + '</small><p class="lead">هل هذه العبارة صحيحة كما وردت في الفصل؟ انتبه للأرقام.</p><div class="stmt">' + esc(it.s) + '</div><div class="v5-row"><button data-v="1">✔️ صحيحة</button><button data-v="0" class="ghost v5-btn">✖️ خاطئة</button></div><p class="v5-tf-out" aria-live="polite"></p></div>';
      qa('[data-v]', host).forEach(function (b) {
        b.onclick = function () {
          var ok = (b.dataset.v === '1') === it.truth; if (ok) pts++; tick(ok);
          qa('[data-v]', host).forEach(function (x) { x.disabled = true; });
          q('.v5-tf-out', host).innerHTML = (ok ? '✅ أحسنت! ' : '❌ ليست كذلك. ') + (it.truth ? '' : 'الصواب: <b>' + esc(it.right) + '</b> ') + '<button class="v5-btn" style="margin-inline-start:8px" data-n>التالي</button>';
          q('[data-n]', host).onclick = function () { i++; show(); };
        };
      });
    }
    show();
  }

  /* ===== 3. رتّب الحروف / 11. الكلمة الخفية ===== */
  function scrambleGame(host, c) {
    var words = shuffle(c.words).slice(0, 3), i = 0;
    function show() {
      if (i >= words.length) return finish(host, '🔤 رتّبت كل الكلمات!', function () { scrambleGame(host, c); });
      var w = words[i], letters = Array.from(noLetters(w)), mixed = shuffle(letters.map(function (l) { return l; })), typed = [];
      host.innerHTML = '<p class="lead">رتّب الحروف لتكوّن كلمة من هذا الفصل (' + letters.length + ' حرفاً).' + (c.hintOf[w] ? '<br><small>💡 ' + esc(c.hintOf[w]) + '</small>' : '') + '</p><div class="v5-scr-ans" aria-live="polite" data-no-translate></div><div class="v5-row v5-scr" data-no-translate>' + mixed.map(function (l, j) { return '<button data-j="' + j + '">' + esc(l) + '</button>'; }).join('') + '</div><div class="v5-row" style="margin-top:8px"><button class="v5-btn ghost" data-undo>↩️ تراجع</button></div>';
      var ans = q('.v5-scr-ans', host);
      function draw() { ans.textContent = typed.map(function (j) { return mixed[j]; }).join('') || '…'; }
      draw();
      qa('[data-j]', host).forEach(function (b) {
        b.onclick = function () {
          typed.push(+b.dataset.j); b.disabled = true; draw();
          if (typed.length === letters.length) {
            var ok = typed.map(function (j) { return mixed[j]; }).join('') === letters.join(''); tick(ok);
            if (ok) { ans.textContent = '✅ ' + w; setTimeout(function () { i++; show(); }, 1100); }
            else { ans.textContent = '❌ حاول مرة أخرى'; setTimeout(function () { typed = []; qa('[data-j]', host).forEach(function (x) { x.disabled = false; }); draw(); }, 900); }
          }
        };
      });
      q('[data-undo]', host).onclick = function () { var j = typed.pop(); if (j != null) q('[data-j="' + j + '"]', host).disabled = false; draw(); };
    }
    show();
  }
  var ABC = Array.from('ابتثجحخدذرزسشصضطظعغفقكلمنهوي');
  function hangGame(host, c) {
    var w = shuffle(c.words)[0], letters = Array.from(noLetters(w)), need = uniq(letters), lives = 6, got = {};
    var keys = shuffle(uniq(need.concat(shuffle(ABC.filter(function (l) { return need.indexOf(l) < 0; })).slice(0, Math.max(6, 14 - need.length)))));
    var hint = c.hintOf[w] || (c.monsIn.some(function (m) { return m.core === w; }) ? 'اسم أثر أو مكان ذُكر في هذا الفصل' : 'كلمة مهمة من عناوين هذا الفصل');
    host.innerHTML = '<p class="lead">اكتشف الكلمة الخفية قبل أن تنفد محاولاتك.<br><small>💡 ' + esc(hint) + '</small></p><div class="v7-word" data-no-translate></div><p class="v7-big" data-lives></p><div class="v7-chips" data-no-translate>' + keys.map(function (l) { return '<button data-l="' + l + '">' + l + '</button>'; }).join('') + '</div>';
    function draw() {
      q('.v7-word', host).textContent = Array.from(w).map(function (l) { return l === ' ' ? '  ' : got[l] ? l : '_'; }).join(' ');
      q('[data-lives]', host).textContent = '❤️'.repeat(lives) + '🖤'.repeat(6 - lives);
    }
    draw();
    qa('[data-l]', host).forEach(function (b) {
      b.onclick = function () {
        var l = b.dataset.l; b.disabled = true;
        if (need.indexOf(l) >= 0) { got[l] = 1; tick(true); } else { lives--; tick(false); }
        draw();
        if (need.every(function (x) { return got[x]; })) setTimeout(function () { finish(host, '🗝️ وجدتها: ' + esc(w), function () { hangGame(host, c); }); }, 700);
        else if (!lives) setTimeout(function () { finish(host, 'نفدت المحاولات. الكلمة كانت: ' + esc(w), function () { hangGame(host, c); }); }, 500);
      };
    });
  }

  /* ===== 4. أكمل الفراغ ===== */
  function blankGame(host, c) {
    var items = [];
    c.quiz.forEach(function (x) {
      var a = clean(x.options[x.answer]); if (c.text.indexOf(a) < 0) return;
      var s = c.sents.filter(function (t) { return t.indexOf(a) >= 0; })[0]; if (!s) return;
      items.push({ s: trim(s, 220).replace(a, ' ______ '), a: a, opts: shuffle(x.options.map(clean)) });
    });
    c.nums.forEach(function (n) { if (items.length >= 5) return; var v = n.v; items.push({ s: trim(n.s, 220).replace(n.raw, ' ______ '), a: n.raw, opts: shuffle(uniq([n.raw, String(alterNum(v)), String(Math.round(v * 1.5)), String(Math.max(2, Math.round(v / 3)))])) }); });
    items = shuffle(items).slice(0, 4);
    var i = 0, pts = 0;
    function show() {
      if (i >= items.length) return finish(host, '🧩 أكملت ' + pts + ' من ' + items.length + stars(pts, items.length), function () { blankGame(host, c); });
      var it = items[i];
      host.innerHTML = '<div class="v5-tf"><small>جملة ' + (i + 1) + ' من ' + items.length + '</small><p class="lead">اختر الكلمة الناقصة من نص الفصل.</p><div class="stmt">' + esc(it.s) + '</div><div class="v7-opts">' + it.opts.map(function (o, k) { return '<button data-o="' + k + '">' + esc(o) + '</button>'; }).join('') + '</div></div>';
      qa('[data-o]', host).forEach(function (b) {
        b.onclick = function () {
          var ok = it.opts[+b.dataset.o] === it.a; if (ok) pts++; tick(ok);
          qa('[data-o]', host).forEach(function (x) { x.disabled = true; if (it.opts[+x.dataset.o] === it.a) x.classList.add('ok'); });
          if (!ok) b.classList.add('no');
          setTimeout(function () { i++; show(); }, 1200);
        };
      });
    }
    show();
  }

  /* ===== 5. رتّب الأحداث ===== */
  function timelineGame(host, c) {
    var ev = shuffle(c.years).slice(0, 5), order = shuffle(ev.map(function (_, i) { return i; }));
    function draw(checked) {
      host.innerHTML = '<p class="lead">رتّب أحداث الفصل من الأقدم (أعلى) إلى الأحدث (أسفل). حُذفت السنوات لتختبر ذاكرتك.</p><ol class="v7-list">' + order.map(function (k, p) {
        var e = ev[k], cls = checked ? (sorted[p] === k ? 'ok' : 'no') : '';
        return '<li class="' + cls + '"><span>' + esc(trim(e.s.replace(e.raw, checked ? e.raw : '؟'), 150)) + (checked ? ' <b>(' + esc(e.label) + ')</b>' : '') + '</span>' + (checked ? '' : '<button data-up="' + p + '" aria-label="أعلى">▲</button><button data-dn="' + p + '" aria-label="أسفل">▼</button>') + '</li>';
      }).join('') + '</ol><div class="v5-row" style="margin-top:10px"><button class="v5-btn" data-chk>' + (checked ? '🔁 جولة جديدة' : '✔️ تحقّق') + '</button></div><p class="v5-score" aria-live="polite"></p>';
      qa('[data-up]', host).forEach(function (b) { b.onclick = function () { var p = +b.dataset.up; if (p > 0) { var t = order[p - 1]; order[p - 1] = order[p]; order[p] = t; draw(); } }; });
      qa('[data-dn]', host).forEach(function (b) { b.onclick = function () { var p = +b.dataset.dn; if (p < order.length - 1) { var t = order[p + 1]; order[p + 1] = order[p]; order[p] = t; draw(); } }; });
      q('[data-chk]', host).onclick = function () {
        if (checked) return timelineGame(host, c);
        var right = order.filter(function (k, p) { return sorted[p] === k; }).length; tick(right === order.length);
        draw(true); q('.v5-score', host).textContent = right === order.length ? '⏳ ترتيب مثالي!' : 'رتّبت ' + right + ' من ' + order.length + ' في مكانها الصحيح.';
      };
    }
    var sorted = ev.map(function (_, i) { return i; }).sort(function (a, b) { return ev[a].v - ev[b].v; });
    draw(false);
  }

  /* ===== 6. بطاقات الذاكرة ===== */
  function memoryGame(host, c) {
    var qs = shuffle(c.quiz).slice(0, 3), cards = [];
    qs.forEach(function (x, i) { cards.push({ p: i, t: '❓ ' + trim(x.q, 70) }); cards.push({ p: i, t: '✅ ' + clean(x.options[x.answer]) }); });
    cards = shuffle(cards);
    var open = [], found = 0, moves = 0, busy = false;
    host.innerHTML = '<p class="lead">اقلب بطاقتين: طابق كل سؤال من الفصل بإجابته.</p><div class="v7-mem">' + cards.map(function (_, i) { return '<button data-c="' + i + '">🏺</button>'; }).join('') + '</div><p class="v5-score" aria-live="polite"></p>';
    qa('[data-c]', host).forEach(function (b) {
      b.onclick = function () {
        var i = +b.dataset.c; if (busy || b.classList.contains('ok') || open.indexOf(i) >= 0) return;
        b.classList.add('up'); b.textContent = cards[i].t; open.push(i);
        if (open.length < 2) return;
        moves++; var a = open[0], d = open[1], A = q('[data-c="' + a + '"]', host), D = q('[data-c="' + d + '"]', host);
        if (cards[a].p === cards[d].p) { A.classList.add('ok'); D.classList.add('ok'); found++; open = []; tick(true); if (found === qs.length) setTimeout(function () { finish(host, '🃏 أنهيت البطاقات في ' + moves + ' محاولة', function () { memoryGame(host, c); }); }, 900); }
        else { busy = true; tick(false); setTimeout(function () { [A, D].forEach(function (x) { x.classList.remove('up'); x.textContent = '🏺'; }); open = []; busy = false; }, 1300); }
      };
    });
  }

  /* ===== 8. قدّر الرقم ===== */
  function niceMax(v) { var m = v * 3, p = Math.pow(10, Math.floor(Math.log10(m))); return Math.ceil(m / p) * p; }
  function guessGame(host, c) {
    var facts = shuffle(c.nums).slice(0, 3), i = 0, pts = 0;
    function show() {
      if (i >= facts.length) return finish(host, '🎯 نقاطك: ' + pts + ' من ' + facts.length * 3 + stars(pts, facts.length * 3), function () { guessGame(host, c); });
      var f = facts[i], max = niceMax(f.v), step = Math.max(1, Math.round(max / 200));
      host.innerHTML = '<div class="v5-tf"><small>رقم ' + (i + 1) + ' من ' + facts.length + '</small><p class="lead">حرّك المؤشر وقدّر الرقم المخفي (' + esc(f.unit) + ').</p><div class="stmt">' + esc(trim(f.s.replace(f.raw, '؟'), 220)) + '</div><input type="range" class="v7-range" min="0" max="' + max + '" step="' + step + '" value="' + Math.round(max / 2) + '" aria-label="تقديرك"><div class="v7-big" data-val></div><div class="v5-row"><button class="v5-btn" data-ok>🎯 ثبّت التقدير</button></div><p class="v5-tf-out" aria-live="polite"></p></div>';
      var r = q('.v7-range', host), val = q('[data-val]', host);
      function upd() { val.textContent = Number(r.value).toLocaleString('ar-EG') + ' ' + f.unit; }
      r.oninput = upd; upd();
      q('[data-ok]', host).onclick = function () {
        var err = Math.abs(+r.value - f.v) / f.v, p = err <= .1 ? 3 : err <= .25 ? 2 : err <= .5 ? 1 : 0; pts += p; tick(p > 0);
        r.disabled = true; this.disabled = true;
        q('.v5-tf-out', host).innerHTML = ['😅 بعيد', '🙂 قريب', '👏 قريب جداً', '🎯 إصابة'][p] + ' — الرقم الصحيح: <b>' + esc(f.raw) + ' ' + esc(f.unit) + '</b> (+' + p + ') <button class="v5-btn" data-n>التالي</button>';
        q('[data-n]', host).onclick = function () { i++; show(); };
      };
    }
    show();
  }

  /* ===== 9. تحدي السرعة ===== */
  function speedGame(host, c) {
    var qs = shuffle(c.quiz), i = 0, pts = 0, LIMIT = 12;
    function show() {
      stop();
      if (i >= qs.length) return finish(host, '⚡ أجبت عن ' + pts + ' من ' + qs.length + ' قبل انتهاء الوقت' + stars(pts, qs.length), function () { speedGame(host, c); });
      var x = qs[i], opts = shuffle(x.options.map(function (o, k) { return { o: o, k: k }; })), left = LIMIT, done = false;
      host.innerHTML = '<div class="v5-tf"><small>سؤال ' + (i + 1) + ' من ' + qs.length + ' • ⏱️ <b data-t>' + left + '</b> ثانية</small><div class="v7-bar"><i style="width:100%"></i></div><div class="stmt">' + esc(x.q) + '</div><div class="v7-opts">' + opts.map(function (o, k) { return '<button data-o="' + k + '">' + esc(o.o) + '</button>'; }).join('') + '</div></div>';
      function end(b) {
        if (done) return; done = true; stop();
        var ok = b && opts[+b.dataset.o].k === x.answer; if (ok) pts++; tick(!!ok);
        qa('[data-o]', host).forEach(function (y) { y.disabled = true; if (opts[+y.dataset.o].k === x.answer) y.classList.add('ok'); });
        if (b && !ok) b.classList.add('no');
        setTimeout(function () { i++; show(); }, 1100);
      }
      qa('[data-o]', host).forEach(function (b) { b.onclick = function () { end(b); }; });
      timer = setInterval(function () {
        if (!host.isConnected) return stop();
        left--; var t = q('[data-t]', host), bar = q('.v7-bar i', host);
        if (t) t.textContent = left; if (bar) bar.style.width = (left / LIMIT * 100) + '%';
        if (left <= 0) end(null);
      }, 1000);
    }
    show();
  }

  /* ===== 10. الدخيل ===== */
  function oddGame(host, c) {
    var rounds = Math.min(3, c.other.length), others = shuffle(c.other), i = 0, pts = 0;
    function show() {
      if (i >= rounds) return finish(host, '🔍 كشفت ' + pts + ' من ' + rounds + stars(pts, rounds), function () { oddGame(host, c); });
      var odd = others[i], opts = shuffle(shuffle(c.present).slice(0, 3).concat([odd]));
      host.innerHTML = '<div class="v5-tf"><small>جولة ' + (i + 1) + ' من ' + rounds + '</small><p class="lead">ثلاثة من هذه ذُكرت في هذا الفصل وواحدة دخيلة من فصل آخر. أين الدخيل؟</p><div class="v7-opts">' + opts.map(function (o, k) { return '<button data-o="' + k + '">' + esc(o) + '</button>'; }).join('') + '</div></div>';
      qa('[data-o]', host).forEach(function (b) {
        b.onclick = function () {
          var ok = opts[+b.dataset.o] === odd; if (ok) pts++; tick(ok);
          qa('[data-o]', host).forEach(function (y) { y.disabled = true; if (opts[+y.dataset.o] === odd) y.classList.add('ok'); });
          if (!ok) b.classList.add('no');
          setTimeout(function () { i++; show(); }, 1200);
        };
      });
    }
    show();
  }

  /* ===== 12. ركّب الجملة ===== */
  function buildGame(host, c) {
    var pool = c.sents.filter(function (s) { var n = s.split(' ').length; return n >= 6 && n <= 11; });
    if (pool.length < 2) pool = c.sents.map(function (s) { return s.split(' ').slice(0, 9).join(' ') + '…'; });
    var list = shuffle(pool).slice(0, 2), i = 0, pts = 0;
    function show() {
      if (i >= list.length) return finish(host, '✍️ ركّبت ' + pts + ' من ' + list.length + ' جمل', function () { buildGame(host, c); });
      var words = list[i].split(' '), mixed = shuffle(words.map(function (w, k) { return k; })), typed = [];
      host.innerHTML = '<p class="lead">رتّب الكلمات لتعيد بناء جملة من الفصل.</p><div class="stmt v5-tf" style="min-height:3rem" data-ans></div><div class="v7-chips" style="margin-top:10px">' + mixed.map(function (k, j) { return '<button data-j="' + j + '">' + esc(words[k]) + '</button>'; }).join('') + '</div><div class="v5-row" style="margin-top:8px"><button class="v5-btn ghost" data-undo>↩️ تراجع</button></div><p class="v5-score" aria-live="polite"></p>';
      var ans = q('[data-ans]', host);
      function draw() { ans.textContent = typed.map(function (j) { return words[mixed[j]]; }).join(' ') || '…'; }
      draw();
      qa('[data-j]', host).forEach(function (b) {
        b.onclick = function () {
          typed.push(+b.dataset.j); b.disabled = true; draw();
          if (typed.length !== words.length) return;
          var ok = typed.map(function (j) { return words[mixed[j]]; }).join(' ') === words.join(' '); tick(ok);
          if (ok) { pts++; q('.v5-score', host).textContent = '✅ جملة صحيحة'; setTimeout(function () { i++; show(); }, 1100); }
          else { q('.v5-score', host).innerHTML = '❌ الترتيب الصحيح: <b>' + esc(list[i]) + '</b> <button class="v5-btn" data-n>التالي</button>'; q('[data-n]', host).onclick = function () { i++; show(); }; }
        };
      });
      q('[data-undo]', host).onclick = function () { var j = typed.pop(); if (j != null) q('[data-j="' + j + '"]', host).disabled = false; draw(); };
    }
    show();
  }

  var GAMES = {
    match: { t: '🖼️ طابق الأثر', ok: function (c) { return c.mons.length >= 3; }, run: matchGame },
    tf: { t: '✔️ صح أم خطأ', ok: function (c) { return c.nums.length + c.years.length >= 3; }, run: tfGame },
    scr: { t: '🔤 رتّب الحروف', ok: function (c) { return c.words.length >= 2; }, run: scrambleGame },
    blank: { t: '🧩 أكمل الفراغ', ok: function (c) { return c.quiz.filter(function (x) { return c.text.indexOf(clean(x.options[x.answer])) >= 0; }).length + c.nums.length >= 2; }, run: blankGame },
    timeline: { t: '⏳ رتّب الأحداث', ok: function (c) { return c.years.length >= 3; }, run: timelineGame },
    memory: { t: '🃏 بطاقات الذاكرة', ok: function (c) { return c.quiz.length >= 3; }, run: memoryGame },
    heads: { t: '📑 العنوان والفقرة', ok: function (c) { return c.heads.length >= 3; }, run: headsGame },
    guess: { t: '🎯 قدّر الرقم', ok: function (c) { return c.nums.length >= 1; }, run: guessGame },
    speed: { t: '⚡ تحدي السرعة', ok: function (c) { return c.quiz.length >= 2; }, run: speedGame },
    odd: { t: '🔍 الدخيل', ok: function (c) { return c.present.length >= 3 && c.other.length >= 1; }, run: oddGame },
    hang: { t: '🗝️ الكلمة الخفية', ok: function (c) { return c.words.length >= 1; }, run: hangGame },
    build: { t: '✍️ ركّب الجملة', ok: function (c) { return c.sents.length >= 2; }, run: buildGame }
  };
  var ORDER = ['match', 'tf', 'scr', 'blank', 'timeline', 'memory', 'heads', 'guess', 'speed', 'odd', 'hang', 'build'];
  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }
  // كل فصلين متتاليين يحصلان على ألعاب مختلفة تماماً؛ الفصول 1-4 تستخدم مجموعات منفصلة، و5-8 تعيد التوزيع بتشكيلة أخرى.
  function planned(civId, idx) {
    var j = idx % 4, base = Math.floor(idx / 4) % 2 === 0 ? [3 * j, 3 * j + 1, 3 * j + 2] : [j, j + 4, j + 8], o = hash(civId || '') % 12;
    return base.map(function (k) { return ORDER[(k + o) % 12]; });
  }
  function pick(c) {
    var want = planned(c.civ.id, c.idx), prev = c.idx > 0 ? planned(c.civ.id, c.idx - 1) : [], next = planned(c.civ.id, c.idx + 1), chosen = [];
    want.forEach(function (k) {
      if (GAMES[k].ok(c)) return chosen.push(k);
      var start = ORDER.indexOf(k);
      for (var n = 1; n < 12; n++) {
        var alt = ORDER[(start + n) % 12];
        if (chosen.indexOf(alt) < 0 && want.indexOf(alt) < 0 && prev.indexOf(alt) < 0 && next.indexOf(alt) < 0 && GAMES[alt].ok(c)) return chosen.push(alt);
      }
    });
    if (!chosen.length) ORDER.some(function (k) { if (GAMES[k].ok(c)) { chosen.push(k); return true; } });
    return chosen;
  }
  H.chapterGamesFor = function (civ, idx) { return pick(context(civ, civ.chapters[idx], idx)); };

  H.buildChapterGames = function () {
    stop();
    var content = q('#chapter-content'); if (!content || typeof currentCiv === 'undefined' || !currentCiv) return;
    qa('.v5-games-sec', content).forEach(function (x) { x.remove(); });
    var civ = currentCiv, idx = currentChapterIndex, ch = civ.chapters[idx]; if (!ch) return;
    var c = context(civ, ch, idx), list = pick(c); if (!list.length) return;
    var sec = document.createElement('section'); sec.className = 'v5-section v5-games-sec';
    sec.innerHTML = '<h3>🎲 العب وتعلّم</h3><p class="lead">ألعاب هذا الفصل مبنية من محتواه، وتتغير في كل فصل.</p><div class="v5-tabs">' + list.map(function (k, i) { return '<button data-g="' + k + '"' + (i ? '' : ' class="active"') + '>' + GAMES[k].t + '</button>'; }).join('') + '</div><div class="v5-game-host"></div>';
    content.appendChild(sec);
    var host = q('.v5-game-host', sec);
    qa('[data-g]', sec).forEach(function (b) { b.onclick = function () { stop(); qa('[data-g]', sec).forEach(function (x) { x.classList.toggle('active', x === b); }); GAMES[b.dataset.g].run(host, c); }; });
    GAMES[list[0]].run(host, c);
  };
})();

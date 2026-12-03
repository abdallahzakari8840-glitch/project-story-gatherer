/* حضارات — «ابنِ حضارتك»: a 9×9 base with model buildings, six producers,
   upgrades, two builders, armies, raids and a one-click resource collector. */
(function () {
  'use strict';
  var H = window.HADARAT; if (!H) return;
  var q = H.q, qa = H.qa, esc = H.esc, N = 9, KEY = 'hadaratBase1';
  var B = {
    hall: ['🏛️', 'قصر الحاكم', { gold: 0, stone: 0 }, 'يحدد أقصى مستوى لباقي المباني وسعة المخازن'],
    farm: ['🌾', 'مزرعة', { gold: 30, stone: 10 }, 'تنتج الطعام', 'food'],
    mine: ['⛏️', 'منجم ذهب', { gold: 10, stone: 30 }, 'ينتج الذهب', 'gold'],
    quarry: ['🪨', 'محجر', { gold: 40, stone: 0 }, 'ينتج الحجر', 'stone'],
    house: ['🏠', 'منزل', { gold: 35, stone: 35 }, 'يرفع سعة تخزين الموارد'],
    granary: ['🌾', 'صومعة حبوب', { gold: 65, stone: 45 }, 'تنتج طعاماً إضافياً', 'food'],
    market: ['⚖️', 'سوق', { gold: 70, stone: 50 }, 'يولّد ذهباً من التجارة', 'gold'],
    workshop: ['⚒️', 'ورشة', { gold: 75, stone: 40 }, 'تنتج حجراً مصنوعاً وأدوات', 'stone'],
    library: ['📚', 'مكتبة', { gold: 100, stone: 80 }, 'تفتح معرفة حضارتك', null, 2],
    temple: ['🛕', 'معبد', { gold: 90, stone: 110 }, 'يمنح مجداً ويزيد الدفاع', null, 2],
    academy: ['🎓', 'أكاديمية حربية', { gold: 130, stone: 100 }, 'تزيد قوة الجنود', null, 2],
    barracks: ['⚔️', 'ثكنة', { gold: 80, stone: 60 }, 'تدرّب الجنود؛ كل مستوى يزيد قوة الجندي'],
    tower: ['🗼', 'برج رماة', { gold: 60, stone: 90 }, 'يدافع عن القرية في الغارات'],
    wall: ['🧱', 'سور', { gold: 5, stone: 25 }, 'يزيد الدفاع'],
    wonder: ['🔺', 'عجيبة حضارتك', { gold: 400, stone: 400 }, 'تحتاج قصراً مستوى 3؛ تمنح مجداً عظيماً', null, 3]
  };
  function blank() {
    var g = Array(N * N).fill(null); g[40] = { t: 'hall', lv: 1 }; g[30] = { t: 'farm', lv: 1, s: 0 }; g[50] = { t: 'mine', lv: 1, s: 0 };
    return { g: g, r: { gold: 150, food: 80, stone: 150 }, army: 0, glory: 0, ts: Date.now(), wins: 0 };
  }
  var S; try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
  if (!S || !S.g) S = blank();
  if (S.g.length === 49) {
    var old = S.g; S.g = Array(N * N).fill(null);
    old.forEach(function (x, i) { if (x) S.g[(Math.floor(i / 7) + 1) * 9 + (i % 7) + 1] = x; });
  }
  if (S.g.length !== N * N) S = blank();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  save();
  function hall() { var h = S.g.find(function (x) { return x && x.t === 'hall'; }); return h ? h.lv : 1; }
  function cap() { return 300 * hall() + S.g.reduce(function (n, x) { return n + (x && x.t === 'house' ? 80 * x.lv : 0); }, 0); }
  function cost(t, lv) { var c = B[t][2], m = Math.pow(1.8, lv - 1); if (t === 'hall') return { gold: Math.round(150 * m), stone: Math.round(150 * m) }; return { gold: Math.round(c.gold * m), stone: Math.round(c.stone * m) }; }
  function buildSecs(lv) { return 4 + lv * 4; }
  function afford(c) { return S.r.gold >= c.gold && S.r.stone >= c.stone; }
  function pay(c) { S.r.gold -= c.gold; S.r.stone -= c.stone; }
  function busy() { return S.g.filter(function (x) { return x && x.until; }).length; }
  function defense() { return S.g.reduce(function (a, x) { return a + (!x ? 0 : x.t === 'tower' ? 12 * x.lv : x.t === 'wall' ? 4 * x.lv : x.t === 'hall' ? 6 * x.lv : x.t === 'temple' ? 3 * x.lv : 0); }, 0); }
  function soldierPower() {
    var b = S.g.filter(function (x) { return x && x.t === 'barracks'; });
    var a = S.g.filter(function (x) { return x && x.t === 'academy'; });
    if (!b.length) return 0;
    return Math.max.apply(null, b.map(function (x) { return x.lv; })) * 3 + 2 + (a.length ? Math.max.apply(null, a.map(function (x) { return x.lv; })) * 2 : 0);
  }
  function step() {
    var now = Date.now(), dt = Math.min(8 * 3600, (now - S.ts) / 1000); S.ts = now;
    S.g.forEach(function (x) {
      if (!x) return;
      if (x.until && now >= x.until) { x.lv++; delete x.until; }
      var res = B[x.t][4]; if (res && !x.until) x.s = Math.min(60 * x.lv, (x.s || 0) + dt * 0.6 * x.lv);
    });
  }
  var CIVN = { egypt: ['جنود الفرعون', 'هرم'], mesopotamia: ['محاربو أكد', 'زقورة'], greece: ['جنود الهوبلايت', 'بارثينون'], rome: ['فيلق روماني', 'كولوسيوم'], china: ['حرس أسرة هان', 'سور عظيم'], islamic: ['فرسان', 'بيت الحكمة'], industrial: ['عمال المصانع', 'قصر الكريستال'] };
  var timer = null, sel = null;
  H.builderScreen = function () {
    sel = null;
    var selected = typeof currentCiv !== 'undefined' && currentCiv;
    var civ = selected ? selected.id : (S.civ || 'egypt'); S.civ = civ;
    var nm = CIVN[civ] || CIVN.egypt;
    var body = H.openOverlay('🏰 ابنِ حضارتك', '<p class="adventure-lead">ابنِ مدينة على أرض من 81 قطعة. اجمع الإنتاج من ستة أنواع من المباني، رقِّ قصر الحاكم لتفتح المكتبة والمعبد والأكاديمية، درّب ' + esc(nm[0]) + ' وابنِ ' + esc(nm[1]) + '. يُحفظ تقدمك تلقائياً.</p><div class="v5-cb-res" id="cb-res"></div><div class="v5-cb-collect"><button type="button" class="v5-btn" id="cb-all">🧺 جمع كل الموارد مرة واحدة</button><p id="cb-collect-msg" role="status" aria-live="polite"></p></div><div class="v5-cb-wrap"><div class="v5-cb-board" id="cb-board"></div></div><div id="cb-panel" class="v5-cb-panel"></div>');
    var board = q('#cb-board', body), panel = q('#cb-panel', body), resEl = q('#cb-res', body);
    for (var i = 0; i < N * N; i++) { var tile = document.createElement('button'); tile.type = 'button'; tile.dataset.i = i; tile.setAttribute('aria-label', 'قطعة أرض ' + (i + 1)); board.appendChild(tile); }
    function draw() {
      step(); save();
      resEl.innerHTML = '<span>🪙 ' + Math.floor(S.r.gold) + '</span><span>🌾 ' + Math.floor(S.r.food) + '</span><span>🪨 ' + Math.floor(S.r.stone) + '</span><span>⚔️ ' + S.army + ' جندي</span><span>🛡️ ' + defense() + '</span><span>⭐ ' + S.glory + '</span><span>👷 ' + (2 - busy()) + '/2</span><small>السعة ' + cap() + '</small>';
      qa('button', board).forEach(function (b) {
        var x = S.g[+b.dataset.i]; b.className = (sel === +b.dataset.i ? 'sel ' : '') + (x ? 'has' : '');
        if (!x) { b.innerHTML = ''; return; }
        var ready = B[x.t][4] && x.s >= 1 ? '<em class="bub">' + { food: '🌾', gold: '🪙', stone: '🪨' }[B[x.t][4]] + '</em>' : '';
        var prog = x.until ? '<em class="bar"><i style="width:' + Math.max(0, 100 - (x.until - Date.now()) / 10 / buildSecs(x.lv)) + '%"></i></em>' : '';
        b.innerHTML = '<span class="cb-model cb-' + x.t + '" aria-label="' + esc(B[x.t][1]) + '"><i class="cb-front"></i><i class="cb-side"></i><i class="cb-roof"></i><i class="cb-top"></i></span><span class="lv">' + x.lv + '</span>' + ready + prog;
      });
    }
    function collect(x) {
      var k = B[x.t][4]; if (!k || x.until) return 0;
      var v = Math.min(Math.floor(x.s || 0), Math.max(0, Math.floor(cap() - S.r[k])));
      if (!v) return 0;
      S.r[k] += v; x.s -= v; return v;
    }
    function collectAll() {
      step();
      var total = 0; S.g.forEach(function (x) { if (x && B[x.t][4]) total += collect(x); }); draw(); showPanel();
      var remaining = S.g.some(function (x) { return x && !x.until && B[x.t][4] && x.s >= 1; });
      q('#cb-collect-msg', body).textContent = (total ? 'تم جمع ' + total + ' من الموارد.' : remaining ? 'المخازن ممتلئة.' : 'لا توجد موارد جاهزة للجمع بعد.') + (remaining ? ' الموارد الزائدة محفوظة في المباني لحين توفير مساحة.' : '');
    }
    q('#cb-all', body).onclick = collectAll;
    function showPanel() {
      if (sel == null) {
        panel.innerHTML = '<div class="v5-row"><button class="v5-btn" id="cb-train">درّب 5 جنود (🌾 25)</button><button class="v5-btn" id="cb-raid">أغِر على معسكر ⚔️</button></div><p id="cb-msg" class="lead">اضغط أرضاً فارغة لتبني، أو مبنى لترقيته.</p>'; wire(); return;
      }
      var x = S.g[sel];
      if (!x) {
        panel.innerHTML = '<h4>ماذا تبني هنا؟</h4><div class="v5-cb-list">' + Object.keys(B).filter(function (k) { return k !== 'hall'; }).map(function (k) {
          var c = cost(k, 1), locked = (B[k][5] || 1) > hall(), ok = afford(c) && busy() < 2 && !locked;
          return '<button data-b="' + k + '" ' + (ok ? '' : 'disabled') + '>' + B[k][0] + ' ' + B[k][1] + '<small>🪙' + c.gold + ' 🪨' + c.stone + ' — ' + B[k][3] + (locked ? ' • تحتاج قصراً مستوى ' + B[k][5] : '') + '</small></button>';
        }).join('') + '</div>';
        qa('[data-b]', panel).forEach(function (b) { b.onclick = function () { var k = b.dataset.b; pay(cost(k, 1)); S.g[sel] = { t: k, lv: 0, s: 0, until: Date.now() + buildSecs(0) * 1000 }; if (k === 'wonder') S.glory += 50; if (k === 'temple') S.glory += 10; sel = null; draw(); showPanel(); }; });
        return;
      }
      var max = x.t === 'hall' ? 6 : hall(), c = cost(x.t, x.lv + 1), can = !x.until && x.lv < max && afford(c) && busy() < 2;
      panel.innerHTML = '<h4>' + B[x.t][0] + ' ' + B[x.t][1] + ' — مستوى ' + x.lv + '</h4><p class="lead">' + B[x.t][3] + (x.until ? ' • قيد البناء…' : '') + '</p><div class="v5-row">' + (B[x.t][4] ? '<button class="v5-btn" data-c>جمع</button>' : '') + '<button class="v5-btn" data-u ' + (can ? '' : 'disabled') + '>ترقية (🪙' + c.gold + ' 🪨' + c.stone + ')</button><button class="v5-btn ghost" data-x>إغلاق</button></div>' + (x.lv >= max && x.t !== 'hall' ? '<small>رقِّ قصر الحاكم أولاً.</small>' : '');
      var cb = q('[data-c]', panel); if (cb) cb.onclick = function () { collect(x); draw(); };
      q('[data-u]', panel).onclick = function () { pay(c); x.until = Date.now() + buildSecs(x.lv + 1) * 1000; if (x.t === 'wonder') S.glory += 30; draw(); showPanel(); };
      q('[data-x]', panel).onclick = function () { sel = null; draw(); showPanel(); };
    }
    function wire() {
      var msg = q('#cb-msg', panel);
      q('#cb-train', panel).onclick = function () { if (!soldierPower()) { msg.textContent = 'ابنِ ثكنة أولاً.'; return; } if (S.r.food < 25) { msg.textContent = 'الطعام لا يكفي.'; return; } S.r.food -= 25; S.army += 5; draw(); msg.textContent = 'انضم 5 جنود إلى ' + nm[0] + '.'; };
      q('#cb-raid', panel).onclick = function () {
        if (!S.army) { msg.textContent = 'لا يوجد جنود. درّب جيشاً أولاً.'; return; }
        var enemy = 20 + S.wins * 12, power = S.army * soldierPower() * (0.75 + Math.random() * 0.5);
        var stars = power >= enemy * 1.6 ? 3 : power >= enemy * 1.15 ? 2 : power >= enemy * 0.8 ? 1 : 0;
        var lost = Math.ceil(S.army * (stars ? 0.4 : 0.8)); S.army -= lost;
        if (stars) { var g = 40 * stars + S.wins * 10; S.r.gold = Math.min(cap(), S.r.gold + g); S.r.stone = Math.min(cap(), S.r.stone + g); S.glory += stars * 5; S.wins++; msg.innerHTML = '⭐'.repeat(stars) + ' انتصار! غنمت 🪙' + g + ' و🪨' + g + ' وخسرت ' + lost + ' جنود.'; }
        else msg.textContent = '💥 هُزم جيشك أمام معسكر قوته ' + enemy + '. درّب جنوداً أكثر أو رقِّ الثكنة.';
        if (Math.random() < 0.35) { var atk = 10 + S.wins * 8; if (defense() >= atk) msg.innerHTML += '<br>🛡️ صدّت أبراجك وأسوارك غارة مضادة!'; else { var l = Math.floor(S.r.gold * 0.2); S.r.gold -= l; msg.innerHTML += '<br>🔥 غارة مضادة سرقت ' + l + ' ذهباً. ابنِ أبراجاً وأسواراً.'; } }
        draw();
      };
    }
    board.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return; var i = +b.dataset.i, x = S.g[i];
      if (x && B[x.t][4] && x.s >= 1 && sel !== i) collect(x);
      sel = sel === i ? null : i; draw(); showPanel();
    };
    draw(); showPanel();
    clearInterval(timer); timer = setInterval(function () { if (!document.body.contains(board)) { clearInterval(timer); return; } draw(); }, 1000);
  };
})();

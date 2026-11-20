/* حضارات — خريطة العالم: لا حدود افتراضياً؛ زر أسفل الخريطة يُظهر حدود حضارة واحدة فقط بدقة
   (حدود تاريخية من مشروع historical-basemaps، مقصوصة على خط الساحل من Natural Earth 1:50m). */
(function () {
  'use strict';
  var H = window.HADARAT; if (!H) return;
  var q = H.q, esc = H.esc;
  var INFO = {
    egypt: { name: 'مصر القديمة', color: '#c8892b', capital: 'طيبة (الأقصر)', text: 'مصر في عصر الدولة الحديثة نحو 1500 ق.م، حين امتد نفوذها جنوباً في بلاد النوبة على طول وادي النيل.', course: true },
    mesopotamia: { name: 'بلاد الرافدين', color: '#a5552d', capital: 'نينوى وبابل', text: 'الإمبراطورية الآشورية الحديثة وبابل نحو 700 ق.م، في الأرض الواقعة بين نهري دجلة والفرات وما حولها.', course: true },
    greece: { name: 'اليونان القديمة', color: '#3a73a8', capital: 'أثينا وإسبرطة وغيرهما (مدن مستقلة)', text: 'المدن اليونانية ومستعمراتها نحو 400 ق.م، على سواحل بحر إيجه وآسيا الصغرى وجنوب إيطاليا وصقلية والبحر الأسود.', course: true },
    rome: { name: 'روما', color: '#9a3b3b', capital: 'روما', text: 'الإمبراطورية الرومانية نحو 200م، من بريطانيا شمالاً إلى مصر جنوباً، ومن إسبانيا غرباً إلى أطراف بلاد الرافدين شرقاً.', course: true },
    islamic: { name: 'الحضارة الإسلامية', color: '#23806e', capital: 'بغداد', text: 'الخلافة العباسية نحو 800م في عهد هارون الرشيد. (الأندلس كانت آنذاك إمارة أموية مستقلة، فلا تظهر ضمن هذه الحدود).', course: true },
    china: { name: 'الصين القديمة', color: '#b23a32', capital: 'لوويانغ', text: 'الصين في عهد أسرة هان نحو 100م، وهي الأسرة التي ازدهر في عهدها طريق الحرير وتحسّنت صناعة الورق.', course: true },
    industrial: { name: 'الثورة الصناعية', color: '#55606e', capital: 'لندن', text: 'بريطانيا العظمى وأيرلندا نحو 1800م؛ في بريطانيا بدأت الثورة الصناعية في القرن الثامن عشر ثم انتشرت إلى العالم.', course: true },
    indus: { name: 'وادي السند', color: '#7a5ea8', capital: 'هارابا وموهينجو دارو', text: 'حضارة وادي السند نحو 2000 ق.م في باكستان وشمال غرب الهند اليوم، واشتهرت مدنها بشوارعها المنتظمة وشبكات تصريف المياه.' },
    maya: { name: 'المايا', color: '#3f7f48', capital: 'مدن مستقلة مثل تيكال وكالاكمول', text: 'مدن المايا نحو 800م في العصر الكلاسيكي، في جنوب المكسيك وغواتيمالا وبليز اليوم.' },
    aztec: { name: 'الأزتك', color: '#b8692a', capital: 'تينوشتيتلان (مكسيكو اليوم)', text: 'إمبراطورية الأزتك نحو 1500م، قبل وصول الإسبان بسنوات قليلة.' },
    inca: { name: 'الإنكا', color: '#8f5a2e', capital: 'كوسكو', text: 'إمبراطورية الإنكا نحو 1500م، أكبر دولة في الأمريكتين قبل كولومبوس، وامتدت على طول جبال الأنديز.' },
    mali: { name: 'إمبراطورية مالي', color: '#7d8c35', capital: 'نياني', text: 'إمبراطورية مالي نحو 1300م، قرب عهد منسا موسى، ومن مدنها الشهيرة تمبكتو وجني.' },
    japan: { name: 'اليابان', color: '#c24d78', capital: 'هييان-كيو (كيوتو)', text: 'اليابان نحو 800م في بداية عصر هييان؛ نُقلت العاصمة إلى هييان-كيو عام 794م.' },
    khmer: { name: 'الخمير', color: '#2f8d88', capital: 'أنغكور', text: 'إمبراطورية الخمير نحو 1200م في عهد الملك جايافارمان السابع، وهي بناة معابد أنغكور.' },
    olmec: { name: 'الأولمك', color: '#7a6548', capital: 'لا فينتا', text: 'حضارة الأولمك نحو 700 ق.م على ساحل خليج المكسيك، واشتهرت برؤوسها الحجرية الضخمة.' }
  };
  var ORDER = ['egypt', 'mesopotamia', 'greece', 'rome', 'islamic', 'china', 'industrial', 'indus', 'maya', 'aztec', 'inca', 'mali', 'japan', 'khmer', 'olmec'];
  var cache = null;
  function loadLib(url) {
    return new Promise(function (res, rej) {
      var old = document.querySelector('script[data-map-lib="' + url + '"]');
      if (old) { if (old.dataset.loaded === '1') res(); else { old.addEventListener('load', res, { once: true }); old.addEventListener('error', rej, { once: true }); } return; }
      var s = document.createElement('script'); s.src = url; s.dataset.mapLib = url;
      s.onload = function () { s.dataset.loaded = '1'; res(); }; s.onerror = rej; document.head.append(s);
    });
  }
  function loadData() {
    if (cache) return cache;
    cache = Promise.all([loadLib('portal-lib/d3.min.js'), loadLib('portal-lib/topojson-client.min.js')]).then(function () {
      return Promise.all([
        fetch('portal-lib/land-50m.json').then(function (r) { if (!r.ok) throw Error('land'); return r.json(); }),
        fetch('portal-lib/civ-borders.json').then(function (r) { if (!r.ok) throw Error('borders'); return r.json(); })
      ]);
    });
    cache.catch(function () { cache = null; });
    return cache;
  }
  // d3 expects clockwise rings; reverse polygons whose area covers more than half the globe.
  function fixWinding(geom) {
    var polys = geom.coordinates.map(function (p) {
      var g = { type: 'Polygon', coordinates: p };
      return d3.geoArea(g) > 2 * Math.PI ? p.map(function (r) { return r.slice().reverse(); }) : p;
    });
    return { type: 'MultiPolygon', coordinates: polys };
  }
  var W = 1200, HGT = 600;
  H.mapScreen = function (preselect) {
    var body = H.openOverlay('🌍 خريطة العالم والحضارات',
      '<p class="adventure-lead">الخريطة تعرض اليابسة والبحار فقط. اضغط على اسم حضارة من الأزرار تحت الخريطة لتظهر حدودها هي وحدها في أوج فترة من تاريخها، ثم اضغط مرة أخرى أو «إخفاء الحدود» لإزالتها.</p>' +
      '<div class="v5-map" id="v5-map"><div class="map-loading">جارٍ تحميل خريطة العالم…</div></div>' +
      '<div class="v5-map-btns" id="v5-map-btns" role="group" aria-label="اختر حضارة لإظهار حدودها"></div>' +
      '<div class="v5-map-info" id="v5-map-info" aria-live="polite">لم تُحدَّد أي حضارة بعد.</div>' +
      '<p class="v5-map-src">مصدر الحدود التاريخية: مشروع historical-basemaps، والسواحل: Natural Earth. الحدود القديمة تقريبية بطبيعتها لأنها تتغير عبر الزمن.</p>');
    var host = q('#v5-map', body), btns = q('#v5-map-btns', body), info = q('#v5-map-info', body);
    var active = null;
    ORDER.forEach(function (id) {
      var b = document.createElement('button'); b.type = 'button'; b.dataset.civ = id;
      b.innerHTML = '<i style="background:' + INFO[id].color + '"></i>' + esc(INFO[id].name);
      btns.appendChild(b);
    });
    var hide = document.createElement('button'); hide.type = 'button'; hide.className = 'hide'; hide.textContent = 'إخفاء الحدود'; btns.appendChild(hide);
    loadData().then(function (res) {
      var world = res[0], borders = res[1];
      var land = topojson.feature(world, world.objects.land);
      var projection = d3.geoNaturalEarth1().fitExtent([[8, 8], [W - 8, HGT - 8]], { type: 'Sphere' });
      var path = d3.geoPath(projection);
      var grat = d3.geoGraticule10();
      var byId = {}; borders.features.forEach(function (f) { byId[f.id] = f; });
      host.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + HGT + '" role="img" aria-label="خريطة العالم">' +
        '<defs><clipPath id="v5-land-clip"><path d="' + path(land) + '"/></clipPath>' +
        '<radialGradient id="v5-sea" cx="50%" cy="45%" r="70%"><stop offset="0" stop-color="#d7e8ea"/><stop offset="1" stop-color="#b9d3d8"/></radialGradient></defs>' +
        '<g id="v5-zoom"><path d="' + path({ type: 'Sphere' }) + '" fill="url(#v5-sea)" stroke="#8fb0b5" stroke-width="1"/>' +
        '<path d="' + path(grat) + '" fill="none" stroke="#9fbfc4" stroke-width=".4" opacity=".6"/>' +
        '<path class="v5-land" d="' + path(land) + '" fill="#efe6cf" stroke="#9a8a68" stroke-width=".5"/>' +
        '<g id="v5-terr" clip-path="url(#v5-land-clip)"></g><g id="v5-terr-line"></g></g></svg>';
      var zoomG = q('#v5-zoom', host), terr = q('#v5-terr', host), line = q('#v5-terr-line', host);
      var cur = { x: 0, y: 0, k: 1 }, anim = 0;
      function setView(t) {
        cancelAnimationFrame(anim);
        var from = { x: cur.x, y: cur.y, k: cur.k }, t0 = performance.now(), dur = 700;
        (function step(now) {
          var p = Math.min(1, (now - t0) / dur), e = p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
          cur = { x: from.x + (t.x - from.x) * e, y: from.y + (t.y - from.y) * e, k: from.k + (t.k - from.k) * e };
          zoomG.setAttribute('transform', 'translate(' + cur.x + ',' + cur.y + ') scale(' + cur.k + ')');
          if (p < 1) anim = requestAnimationFrame(step);
        })(t0);
      }
      function show(id) {
        btns.querySelectorAll('[data-civ]').forEach(function (b) { b.classList.toggle('active', b.dataset.civ === id); b.setAttribute('aria-pressed', b.dataset.civ === id ? 'true' : 'false'); });
        terr.innerHTML = ''; line.innerHTML = '';
        if (!id || !byId[id]) { active = null; setView({ x: 0, y: 0, k: 1 }); info.textContent = 'لم تُحدَّد أي حضارة بعد.'; return; }
        active = id;
        var f = byId[id], it = INFO[id], g = fixWinding(f.geometry), d = path(g);
        var sw = 1.6;
        terr.innerHTML = '<path d="' + d + '" fill="' + it.color + '" fill-opacity=".45"/>';
        // Outline drawn from the same shape clipped to land, so the edge follows the real coastline.
        line.innerHTML = '<path d="' + d + '" fill="none" stroke="' + it.color + '" stroke-width="' + sw + '" stroke-linejoin="round" clip-path="url(#v5-land-clip)" class="v5-terr-edge"/>';
        var bb = path.bounds(g), bw = bb[1][0] - bb[0][0], bh = bb[1][1] - bb[0][1];
        var k = Math.max(1, Math.min(7, 0.8 / Math.max(bw / W, bh / HGT)));
        var cx = (bb[0][0] + bb[1][0]) / 2, cy = (bb[0][1] + bb[1][1]) / 2;
        setView({ x: W / 2 - cx * k, y: HGT / 2 - cy * k, k: k });
        q('.v5-terr-edge', line).setAttribute('stroke-width', String(sw / k * 1.4));
        info.innerHTML = '<div class="v5-map-card"><span class="sw" style="background:' + it.color + '"></span><div><h3>' + esc(it.name) + ' <small>' + esc(f.era) + '</small></h3><p>' + esc(it.text) + '</p><p><b>المركز / العاصمة:</b> ' + esc(it.capital) + '</p>' +
          (it.course ? '<button class="v5-btn" data-open-civ="' + id + '">افتح فصول ' + esc(it.name) + '</button>' : '<small style="color:var(--text-muted)">حضارة للاستكشاف على الخريطة، وليس لها فصول دراسية بعد.</small>') + '</div></div>';
        var go = q('[data-open-civ]', info); if (go) go.onclick = function () { H.closeOverlay(); if (window.startCivilization) window.startCivilization(id); };
      }
      btns.onclick = function (e) {
        var b = e.target.closest('button'); if (!b) return;
        if (b === hide) return show(null);
        show(active === b.dataset.civ ? null : b.dataset.civ);
      };
      if (preselect && byId[preselect]) show(preselect);
    }).catch(function () { host.innerHTML = '<div class="map-loading">تعذّر تحميل الخريطة. أعد فتحها بعد قليل.</div>'; });
  };
})();

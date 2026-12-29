/* حضارات — quiet historical map: no borders until a civilization is chosen,
   then a time slider changes its historical extent, with icons and galleries. */
(function () {
  'use strict';
  var H = window.HADARAT; if (!H) return;
  var q = H.q, esc = H.esc;
  var __fixL5eDeep = window.__fixL5eDeep || function (v) { return v; };
  var WIDTH = 1000, HEIGHT = 500;
  var INFO = {
    egypt: { icon: '𓂀', name: 'مصر الفرعونية', era: '3100–30 ق.م', capital: 'منف ثم طيبة', color: '#c9a227', label: [31, 26], desc: 'نشأت مصر حول نهر النيل ووُحدت نحو 3100 ق.م. اشتهرت بالأهرامات والكتابة الهيروغليفية والمعابد.' },
    mesopotamia: { icon: '𒀭', name: 'بلاد الرافدين', era: '3500–539 ق.م', capital: 'بابل', color: '#3a6ea5', label: [44, 32], desc: 'بين دجلة والفرات قامت مدن سومر وأكد وبابل وآشور، وفيها ازدهرت الكتابة المسمارية والقوانين.' },
    greece: { icon: 'Ω', name: 'اليونان القديمة', era: '800–146 ق.م', capital: 'أثينا ومدن أخرى', color: '#9c4221', label: [22, 38], desc: 'مدن مستقلة أنتجت الفلسفة والمسرح والديمقراطية الأثينية وعلوم الهندسة.' },
    rome: { icon: '🏛', name: 'روما', era: '753 ق.م–476م', capital: 'روما', color: '#b5451b', label: [12, 42], desc: 'امتدت روما حول المتوسط وتركت القانون والطرق واللغة اللاتينية ونظام الحكم الجمهوري والإمبراطوري.' },
    china: { icon: '龍', name: 'الصين القديمة', era: '2070 ق.م–1912م', capital: 'تغيرت حسب الأسرة', color: '#d75a4a', label: [108, 35], desc: 'حضارة الأسر الحاكمة: الورق والبوصلة والبارود والطباعة والحرير والفكر الكونفوشي.' },
    islamic: { icon: '☾', name: 'الحضارة الإسلامية', era: '622م فصاعداً', capital: 'بغداد ودمشق وقرطبة', color: '#2f855a', label: [44, 28], desc: 'حضارة ربطت آسيا وأفريقيا وأوروبا بالتجارة والعلم والعمارة والترجمة.' },
    industrial: { icon: '⚙', name: 'الثورة الصناعية', era: '1760–1914م', capital: 'لندن ومانشستر', color: '#4a5568', label: [-3, 54], desc: 'تحول الإنتاج إلى المصانع والآلات البخارية وبدأت في بريطانيا قبل أن تنتشر عالمياً.' },
    indus: { icon: '𓃓', name: 'وادي السند', era: '3300–1300 ق.م', capital: 'هارابا وموهينجو دارو', color: '#805ad5', label: [69, 29], desc: 'حضارة مدن مخططة وصرف صحي متقدم وأوزان موحدة في باكستان وشمال غرب الهند.' },
    maya: { icon: '𓋹', name: 'المايا', era: '2000 ق.م–1520م', capital: 'تيكال وشيتشن إيتزا', color: '#38a169', label: [-90, 17], desc: 'حضارة أمريكية اشتهرت بالكتابة والتقويم والفلك والمدن الهرمية.' },
    aztec: { icon: '☀', name: 'الأزتك', era: '1428–1521م', capital: 'تينوختيتلان', color: '#dd6b20', label: [-99, 19], desc: 'تحالف مدن في وسط المكسيك عاصمته تينوختيتلان، التي بُنيت فوق بحيرة تيكسكوكو.' },
    inca: { icon: '◈', name: 'الإنكا', era: '1438–1533م', capital: 'كوسكو', color: '#b7791f', label: [-73, -15], desc: 'دولة الأنديز الواسعة وشبكة طرقها ومبانيها الحجرية المتقنة.' },
    mali: { icon: '♜', name: 'إمبراطورية مالي', era: '1235–1600م', capital: 'نياني', color: '#d69e2e', label: [-5, 14], desc: 'إمبراطورية غرب أفريقية اشتهرت بالذهب وطرق التجارة وتمبكتو ومنسا موسى.' },
    japan: { icon: '⛩', name: 'اليابان القديمة', era: '300 ق.م فصاعداً', capital: 'كيوتو ونارا', color: '#e53e3e', label: [138, 37], desc: 'تطورت الدولة اليابانية عبر البلاط الإمبراطوري والساموراي والبوذية والشنتو.' },
    khmer: { icon: '𓉴', name: 'الخمير', era: '802–1431م', capital: 'أنغكور', color: '#319795', label: [104, 13], desc: 'إمبراطورية جنوب شرق آسيا وصاحبة معبد أنغكور وات وأنظمة الري المتطورة.' },
    olmec: { icon: '◉', name: 'الأولمك', era: '1500–400 ق.م', capital: 'سان لورينسو ولافينتا', color: '#718096', label: [-95, 18], desc: 'من أقدم حضارات أمريكا الوسطى، اشتهرت بالرؤوس الحجرية الضخمة والفن والتجارة.' }
  };
  H.MAP_INFO = INFO;
  // Small, consistent landmark drawings rather than platform-dependent glyphs.
  var ICONS = {
    egypt: 'M3 20 12 4 21 20ZM12 4v16M8 13h8',
    mesopotamia: 'M3 20h18v-4H5v-4h14V8H8V4h8v4M9 20v-4h6v4',
    greece: 'M3 8 12 3 21 8ZM5 10v8m5-8v8m4-8v8m5-8v8M3 21h18',
    rome: 'M3 9Q12 3 21 9v11H3ZM3 12h18M6 20v-5a2 2 0 0 1 4 0v5m4 0v-5a2 2 0 0 1 4 0v5',
    china: 'M3 9h18M5 8l7-5 7 5M5 15h14M7 14l5-4 5 4M8 16v5m8-5v5M6 21h12',
    islamic: 'M5 20v-7h14v7M7 11q0-5 5-7 5 2 5 7M12 2v2M3 20V7m18 13V7M10 20v-4h4v4',
    industrial: 'M3 20V10l6 4v-4l6 4V5h4v15ZM6 17h1m4 0h1m4 0h1M16 2h2',
    indus: 'M3 20V5h7v15m4 0V5h7v15M3 9h7m-7 5h7m4-5h7m-7 5h7M10 18h4',
    maya: 'M2 21h20M4 20v-4h3v-4h3V8h4v4h3v4h3v4M10 8V4h4v4',
    aztec: 'M12 6v12M6 12h12M8 8l8 8m0-8-8 8M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2',
    inca: 'M2 21 8 6l5 10 3-7 6 12ZM5 15h6m3 3h6M8 6l2-3 2 3',
    mali: 'M3 21h18M5 20l1-11h4l1 11m2 0 1-15h4l1 15M6 9V6m10-1V2M5 14h5m4-3h4',
    japan: 'M2 5q10 3 20 0M4 9h16M7 6v15m10-15v15M5 21h4m6 0h4',
    khmer: 'M3 21h18M5 20v-8l3-4 3 4v8m2 0V9l3-6 3 6v11M4 16h7m2-3h7',
    olmec: 'M6 20q-3-3-3-8Q3 3 12 3t9 9q0 5-3 8ZM4 9h16M7 12h3m4 0h3M12 12v4h2M8 18h8'
  };
  function icon(id) { return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="' + ICONS[id] + '"></path></svg>'; }
  var projection, path, svg, landLayer, civLayer, labelLayer, zoomBehavior;
  var land, eras = {}, mapGalleries = {}, activeCiv = null, activeEra = 0;
  var host, mapEl, cardEl, btnEl, dataPromise = null, dataReady = false;
  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var old = document.querySelector('script[data-v6-map-lib="' + src + '"]');
      if (old) {
        if (old.dataset.loaded === '1') resolve();
        else { old.addEventListener('load', resolve, { once: true }); old.addEventListener('error', reject, { once: true }); }
        return;
      }
      var script = document.createElement('script'); script.src = src; script.dataset.v6MapLib = src;
      script.onload = function () { script.dataset.loaded = '1'; resolve(); }; script.onerror = reject;
      document.head.appendChild(script);
    });
  }
  function ensureData() {
    if (dataPromise) return dataPromise;
    dataPromise = Promise.all([
      loadScript('/portal-lib/d3.min.js'),
      loadScript('/portal-lib/topojson-client.min.js'),
      fetch('/portal-lib/land-50m.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      fetch('/portal-lib/civ-eras.json').then(function (r) { if (!r.ok) throw Error('eras'); return r.json(); }),
      fetch('/portal-lib/map-galleries.json').then(function (r) { if (!r.ok) throw Error('galleries'); return r.json(); })
    ]).then(function (results) {
      land = results[2]; eras = results[3]; mapGalleries = __fixL5eDeep(results[4]); dataReady = true;
      if (mapEl && cardEl && btnEl && document.body.contains(mapEl)) initMap();
    }).catch(function () {
      dataPromise = null;
      if (cardEl) cardEl.textContent = 'تعذر تحميل بيانات الحدود التاريخية. أعد فتح الخريطة للمحاولة.';
    });
    return dataPromise;
  }
  function mapFit(feature) {
    var b = path.bounds(feature);
    if (!isFinite(b[0][0])) return;
    var dx = b[1][0] - b[0][0], dy = b[1][1] - b[0][1];
    var k = Math.min(8, 0.72 / Math.max(dx / WIDTH, dy / HEIGHT));
    var tx = WIDTH / 2 - k * (b[0][0] + b[1][0]) / 2;
    var ty = HEIGHT / 2 - k * (b[0][1] + b[1][1]) / 2;
    svg.transition().duration(750).call(zoomBehavior.transform, d3.zoomIdentity.translate(tx, ty).scale(k));
  }
  function gallery(id) {
    var curated = mapGalleries[id];
    if (curated && curated.length) {
      return '<div class="v6-map-gallery">' + curated.map(function (row) {
        return '<figure><img src="' + esc(row.url) + '" alt="' + esc(row.caption) + '" loading="lazy"><figcaption>' + esc(row.caption) + '<small class="map-photo-credit"><a href="' + esc(row.source) + '" target="_blank" rel="noopener noreferrer">' + esc(row.author) + '</a> · ' + (row.licenseUrl ? '<a href="' + esc(row.licenseUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(row.license) + '</a>' : esc(row.license)) + ' · نسخة مصغرة</small></figcaption></figure>';
      }).join('') + '</div>';
    }
    var rows = ((typeof civGalleries !== 'undefined' && civGalleries[id]) || []).slice(0, 3);
    var html = rows.map(function (row) {
      return '<figure><img src="' + esc(wmDirect(row[0])) + '" alt="' + esc(row[1]) + '" loading="lazy"><figcaption>' + esc(row[1]) + '</figcaption></figure>';
    }).join('');
    // Original chapter civilizations retain their existing gallery and cover.
    var record = window.IMG_MAP && window.IMG_MAP.r && (window.IMG_MAP.r[id] || window.IMG_MAP.r[id + '-map']);
    if (record) html += '<figure><img src="' + esc(record) + '" alt="معلم من ' + esc(INFO[id].name) + '" loading="lazy"><figcaption>معلم من ' + esc(INFO[id].name) + '</figcaption></figure>';
    return html ? '<div class="v6-map-gallery">' + html + '</div>' : '';
  }
  function setCard(id) {
    var info = INFO[id], list = eras[id] || [], e = list[activeEra] || list[0];
    if (!info) { cardEl.innerHTML = ''; return; }
    cardEl.innerHTML = '<div class="v5-map-card-title"><span class="v6-map-icon">' + info.icon + '</span><h3>' + esc(info.name) + '</h3><small>' + esc(info.era) + '</small></div><p>' + esc(info.desc) + '</p><p class="v5-map-card-era"><b>العاصمة أو المركز:</b> ' + esc(info.capital) + '</p>' + (e ? '<div class="v6-era-bar"><button class="v5-btn" id="v6-era-prev" aria-label="العصر السابق">‹</button><div><div class="v6-era-label" id="v6-era-value">' + esc(e.label) + '</div><input id="v6-era-range" type="range" min="0" max="' + (list.length - 1) + '" step="1" value="' + activeEra + '" aria-label="اختر العصر"><div class="v6-era-name">' + esc(e.description) + '</div></div><button class="v5-btn" id="v6-era-next" aria-label="العصر التالي">›</button></div>' : '') + '<p class="v5-map-card-era">الحدود التاريخية تقريبية وتتغير مع الأزمنة؛ الحدود الحالية لا تُظهرها هذه الخريطة.</p>' + gallery(id) + '<button class="v5-btn" id="v5-map-open">ادخل حضارة ' + esc(info.name) + ' ←</button>';
    q('#v5-map-open', cardEl).onclick = function () { startCivilization(id); };
    var range = q('#v6-era-range', cardEl);
    if (range) {
      range.oninput = function () { q('#v6-era-value', cardEl).textContent = list[+range.value].label; };
      range.onchange = function () { activeEra = +range.value; drawCiv(id); };
      q('#v6-era-prev', cardEl).onclick = function () { activeEra = Math.max(0, activeEra - 1); drawCiv(id); };
      q('#v6-era-next', cardEl).onclick = function () { activeEra = Math.min(list.length - 1, activeEra + 1); drawCiv(id); };
    }
  }
  function drawCiv(id, doNotFit) {
    activeCiv = id;
    var list = eras[id] || [], e = list[activeEra] || list[0];
    civLayer.selectAll('path').remove(); labelLayer.selectAll('g').remove();
    if (!id || !e) { setCard(null); return; }
    var feature = { type: 'Feature', properties: { id: id }, geometry: e.geometry };
    civLayer.append('path').datum(feature).attr('fill', INFO[id].color).attr('fill-opacity', .36).attr('stroke', INFO[id].color).attr('stroke-width', 1.5).attr('d', path);
    var centroid = d3.geoCentroid(feature), pt = projection(centroid);
    var g = labelLayer.append('g').attr('transform', 'translate(' + pt + ')').style('cursor', 'pointer').on('click', function () { drawCiv(id, true); });
    g.attr('class', 'v6-map-marker').attr('data-lon', centroid[0]).attr('data-lat', centroid[1]).attr('role', 'button').attr('tabindex', 0).attr('aria-label', INFO[id].name)
      .on('keydown', function (event) { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); drawCiv(id, true); } });
    g.append('title').text(INFO[id].name);
    g.append('circle').attr('r', 8).attr('class', 'v6-marker-disc');
    g.append('svg').attr('x', -5.5).attr('y', -5.5).attr('width', 11).attr('height', 11).attr('viewBox', '0 0 24 24').html('<path d="' + ICONS[id] + '"></path>');
    g.append('text').attr('text-anchor', 'middle').attr('y', -12).attr('class', 'v6-marker-label').text(INFO[id].name);
    positionMarkers(d3.zoomTransform(svg.node()));
    setCard(id); if (!doNotFit) mapFit(feature);
  }
  function positionMarkers(transform) {
    labelLayer.selectAll('g.v6-map-marker').attr('transform', function () {
      return 'translate(' + transform.apply(projection([+this.dataset.lon, +this.dataset.lat])) + ')';
    });
  }
  function drawEmpty() { activeCiv = null; activeEra = 0; civLayer.selectAll('path').remove(); labelLayer.selectAll('g').remove(); setCard(null); svg.transition().duration(600).call(zoomBehavior.transform, d3.zoomIdentity); }
  function makeButtons() {
    btnEl.innerHTML = '<button class="v5-btn ghost" id="v5-map-none">✕ من دون حدود</button>' + Object.keys(INFO).map(function (id) { return '<button class="v5-btn" data-mapciv="' + id + '"><span class="v6-map-icon">' + icon(id) + '</span>' + esc(INFO[id].name) + '</button>'; }).join('');
    q('#v5-map-none', btnEl).onclick = drawEmpty;
    H.qa('[data-mapciv]', btnEl).forEach(function (b) { b.onclick = function () { var id = b.dataset.mapciv; activeEra = Math.max(0, (eras[id] || []).length - 1); drawCiv(id); }; });
  }
  function initMap() {
    if (!dataReady || !window.d3 || !mapEl || !cardEl || !btnEl) return;
    mapEl.innerHTML = ''; cardEl.innerHTML = ''; makeButtons();
    svg = d3.select(mapEl).append('svg').attr('viewBox', '0 0 ' + WIDTH + ' ' + HEIGHT).attr('role', 'img').attr('aria-label', 'خريطة تاريخية تفاعلية');
    var g = svg.append('g');
    projection = d3.geoNaturalEarth1().fitExtent([[8, 8], [WIDTH - 8, HEIGHT - 8]], { type: 'Sphere' }); path = d3.geoPath(projection);
    g.append('path').datum({ type: 'Sphere' }).attr('fill', '#eaf3f6');
    landLayer = g.append('g'); civLayer = g.append('g'); labelLayer = svg.append('g');
    var landFeatures = land && land.type === 'Topology' && window.topojson ? topojson.feature(land, land.objects.land) : land;
    if (landFeatures) {
      var shapes = landFeatures.type === 'FeatureCollection' ? landFeatures.features : [landFeatures];
      landLayer.selectAll('path').data(shapes).join('path').attr('d', path).attr('fill', '#eadfc7').attr('stroke', '#c5b492').attr('stroke-width', .4);
    }
    zoomBehavior = d3.zoom().scaleExtent([1, 8]).on('zoom', function (e) { g.attr('transform', e.transform); g.selectAll('path').attr('stroke-width', function () { return .5 / e.transform.k; }); positionMarkers(e.transform); });
    svg.call(zoomBehavior);
    if (activeCiv) drawCiv(activeCiv, true);
  }
  H.mapScreen = function () {
    host = H.openOverlay('🗺️ خريطة الحضارات عبر الزمن', '<p class="adventure-lead">لا تظهر أي حدود عند فتح الخريطة. اختر حضارة من الأزرار، ثم حرّك شريط الزمن لترى توسعها وانكماشها، واضغط أيقونتها لعرض صورها ووصفها.</p><div id="v5-map-area"></div><div id="v5-map-buttons" class="v5-map-btns"></div><div id="v5-map-card" class="v5-map-card"></div>');
    mapEl = q('#v5-map-area', host); cardEl = q('#v5-map-card', host); btnEl = q('#v5-map-buttons', host);
    mapEl.style.cssText = 'width:100%;aspect-ratio:2/1;background:#eaf3f6;border:1px solid var(--border);border-radius:16px;overflow:hidden';
    mapEl.querySelector('svg') && mapEl.querySelector('svg').remove();
    if (svg) { d3.select(mapEl).append(function () { return svg.node(); }); makeButtons(); if (activeCiv) setCard(activeCiv); }
    else if (dataReady) initMap();
    else { mapEl.innerHTML = '<p class="map-loading">جارٍ تجهيز الخريطة والعصور التاريخية…</p>'; ensureData(); }
  };
  var oldMapView = window.mapView;
  window.mapView = function () { var result = oldMapView.apply(this, arguments); setTimeout(function () { var old = q('#map-view'); if (!old) return; H.mapScreen(); old.style.display = 'none'; }, 0); return result; };
  var oldHide = window.hideAllViews;
  window.hideAllViews = function () { var el = q('.adventure-overlay'); if (el) el.style.display = 'none'; return oldHide.apply(this, arguments); };
})();

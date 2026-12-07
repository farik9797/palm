/* Silk Road · 3D-карта: прорисовка улиц → подъём зданий → метки с карточками. Три города, переключатель.
   Метки читаются из разметки (#rows [data-pin]); сама разметка собирается из tools/content.py. */
(() => {
  const mapEl = document.getElementById('map');
  const rows = [...document.querySelectorAll('[data-pin]')];
  const $ = (id) => document.getElementById(id);
  if (!mapEl || !window.maplibregl) return;

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SR = window.SR || {}, CITIES = window.SR_CITIES;
  const RU = SR.lang === 'ru';
  let city = 'bukhara';
  const C0 = () => CITIES[city];
  // карта на весь экран, текст поверх: p = 0 — текст виден, p = 1 — текст ушёл
  const hero = $('hero'), copy = $('hero-copy'), stage = mapEl.parentElement;
  const scrolly = !reduce && !!hero;
  let p = 0, inset = { top: 0, side: 0, bot: 0 };
  const pad = () => { const k = 1 - p; return { top: inset.top * k, right: inset.side * k, bottom: inset.bot * k, left: inset.side * k }; };
  const range = () => stage.clientHeight * 0.5;           // сколько прокрутки занимает исчезновение текста
  function measure() {
    if (!scrolly) return;
    inset = { top: copy.offsetHeight, side: 0, bot: 0 };      // камера держит центр города ниже текста
    hero.style.setProperty('--top', `${inset.top}px`);
  }
  if (scrolly) { document.documentElement.classList.add('js-scroll'); measure(); }
  const touch = matchMedia('(pointer: coarse)').matches;
  const flat = () => ({ center: C0().flat, zoom: C0().zoom - 1.5, pitch: 0, bearing: 0, padding: pad() });
  const tilted = () => ({ center: C0().tilt, zoom: C0().zoom, pitch: 60, bearing: -24, padding: pad() });
  const RINGS = 12;

  // токены CSS → rgba для MapLibre (oklch он не понимает)
  const cv = document.createElement('canvas'); cv.width = cv.height = 1;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  const css = getComputedStyle(document.documentElement);
  const tok = (name, a = 1) => {
    cx.clearRect(0, 0, 1, 1); cx.fillStyle = css.getPropertyValue(name).trim(); cx.fillRect(0, 0, 1, 1);
    const [r, g, b] = cx.getImageData(0, 0, 1, 1).data;
    return `rgba(${r},${g},${b},${a})`;
  };
  const C = {
    paper: tok('--color-land'), roadCase: tok('--color-road-case'), sheet: tok('--color-sheet'), ink: tok('--color-ink'), ink2: tok('--color-ink-2'),
    contour: tok('--color-contour'), water: tok('--color-water'), green: tok('--color-green-soft'),
    building: tok('--color-building'), clear: tok('--color-ink', 0),
  };

  const MAJOR = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary'];
  const NAME = ['coalesce', ['get', RU ? 'name:ru' : 'name:en'], ['get', 'name:latin'], ['get', 'name']];
  const HEIGHT = ['coalesce', ['get', 'render_height'], 5];
  const w = (a, b, c) => ['interpolate', ['exponential', 1.6], ['zoom'], 12, a, 15, b, 18, c];
  const isMajor = ['in', ['get', 'class'], ['literal', MAJOR]];
  const w2 = (M, m) => w(...[0, 1, 2].map((i) => ['case', isMajor, M[i], m[i]]));

  // [слой, свойство прозрачности, итоговое значение] — всё стартует с 0 и проявляется после прорисовки
  const REVEAL = [
    ['green', 'fill-opacity', 0.9], ['water', 'fill-opacity', 1], ['waterway', 'line-opacity', 1],
    ['road-case', 'line-opacity', 1], ['road', 'line-opacity', 1],
    ['buildings', 'fill-extrusion-opacity', 0.94], ['street-names', 'text-opacity', 1], ['place-names', 'text-opacity', 1],
  ];

  const map = new maplibregl.Map({
    container: mapEl,
    ...(reduce ? tilted() : flat()),
    minZoom: 12, maxZoom: 18.5, maxPitch: 70,
    maxBounds: C0().bounds,
    scrollZoom: false,              // колесо всегда прокручивает страницу; масштаб — кнопками, двойным кликом, щипком
    cooperativeGestures: touch,     // на телефоне один палец листает страницу, два двигают карту
    locale: {
      'CooperativeGesturesHandler.WindowsHelpText': RU ? 'Чтобы приблизить карту, прокручивайте с зажатым Ctrl' : 'Use Ctrl + scroll to zoom the map',
      'CooperativeGesturesHandler.MacHelpText': RU ? 'Чтобы приблизить карту, прокручивайте с зажатым ⌘' : 'Use ⌘ + scroll to zoom the map',
      'CooperativeGesturesHandler.MobileHelpText': RU ? 'Двигайте карту двумя пальцами' : 'Use two fingers to move the map',
    },
    attributionControl: { compact: true },
    style: {
      version: 8,
      glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
      transition: { duration: 1500, delay: 0 },
      sources: { omt: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } },
      layers: [
        { id: 'paper', type: 'background', paint: { 'background-color': C.paper } },
        { id: 'green', type: 'fill', source: 'omt', 'source-layer': 'landcover', filter: ['in', ['get', 'class'], ['literal', ['grass', 'wood', 'farmland']]], paint: { 'fill-color': C.green, 'fill-opacity': 0 } },
        { id: 'water', type: 'fill', source: 'omt', 'source-layer': 'water', paint: { 'fill-color': C.water, 'fill-opacity': 0 } },
        { id: 'waterway', type: 'line', source: 'omt', 'source-layer': 'waterway', paint: { 'line-color': C.water, 'line-width': w(0.6, 1.5, 4), 'line-opacity': 0 } },
        { id: 'road-case', type: 'line', source: 'omt', 'source-layer': 'transportation', filter: ['==', ['geometry-type'], 'LineString'], layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': C.roadCase, 'line-opacity': 0, 'line-width': w2([2.4, 7, 26], [1, 3.6, 15]) } },
        { id: 'road', type: 'line', source: 'omt', 'source-layer': 'transportation', filter: ['==', ['geometry-type'], 'LineString'], layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': C.sheet, 'line-opacity': 0, 'line-width': w2([1.4, 5.4, 23], [0.4, 2.4, 13]) } },
        { id: 'buildings', type: 'fill-extrusion', source: 'omt', 'source-layer': 'building', minzoom: 13,
          paint: { 'fill-extrusion-color': C.building, 'fill-extrusion-opacity': 0, 'fill-extrusion-height': 0, 'fill-extrusion-vertical-gradient': true } },
        { id: 'street-names', type: 'symbol', source: 'omt', 'source-layer': 'transportation_name', minzoom: 14.5,
          layout: { 'text-field': NAME, 'text-font': ['Noto Sans Regular'], 'symbol-placement': 'line', 'text-size': 12 },
          paint: { 'text-color': C.ink2, 'text-halo-color': C.paper, 'text-halo-width': 1.4, 'text-opacity': 0 } },
        { id: 'place-names', type: 'symbol', source: 'omt', 'source-layer': 'place', filter: ['in', ['get', 'class'], ['literal', ['suburb', 'neighbourhood', 'quarter']]],
          layout: { 'text-field': NAME, 'text-font': ['Noto Sans Regular'], 'text-size': 13 },
          paint: { 'text-color': C.ink2, 'text-halo-color': C.paper, 'text-halo-width': 1.6, 'text-opacity': 0 } },
      ],
    },
  });
  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
  window.palmMap = map;

  /* ---------- метки и карточки ---------- */
  let popup = null;
  const later0 = (fn) => setTimeout(fn, 4000);
  let pinned = null;

  const card = (row) => {
    const el = document.createElement('div'); el.className = 'card';
    const head = document.createElement('div'); head.className = 'card__head';
    head.textContent = row.querySelector('.row__kind').textContent;
    const ph = document.createElement('div'); ph.className = 'card__photo';
    if (row.dataset.photo) {
      ph.dataset.slot = 'card';
      const im = new Image(); im.src = row.dataset.photo; im.alt = row.querySelector('h3').textContent.trim(); im.onerror = () => ph.remove();
      ph.append(im);
    } else { ph.classList.add('card__photo--empty'); ph.textContent = SR.noPhoto; }
    el.append(ph, head);
    const body = document.createElement('div'); body.className = 'card__body';
    const href = row.querySelector('a.row__go')?.getAttribute('href');
    const name = document.createElement(href ? 'a' : 'p'); name.className = 'card__name'; name.textContent = row.querySelector('h3').textContent.trim();
    body.append(name, row.querySelector('dl').cloneNode(true));
    if (href) {                                              // название и «Подробнее» ведут на страницу объекта
      name.href = href;
      const more = document.createElement('a'); more.className = 'card__more'; more.href = href; more.textContent = SR.more;
      body.append(more);
    }
    el.append(body);
    return el;
  };

  const pins = rows.map((row, i) => {
    const lngLat = [Number(row.dataset.lng), Number(row.dataset.lat)];
    const name = row.querySelector('h3').textContent.trim();
    const b = document.createElement('button');
    b.type = 'button'; b.className = `pin pin--${row.dataset.kind} is-up`; b.setAttribute('aria-label', name);
    const inner = document.createElement('span'); inner.className = 'pin__in'; inner.style.transitionDelay = `${i * 70}ms`;
    const tag = document.createElement('span'); tag.className = 'pin__tag'; tag.textContent = name;
    const mark = document.createElement('span'); mark.className = 'pin__mark';
    inner.append(tag, mark); b.append(inner);
    new maplibregl.Marker({ element: b, anchor: 'bottom' }).setLngLat(lngLat).addTo(map);
    b.setAttribute('aria-label', name);   // MapLibre ставит своё «Map marker»
    const pin = { row, b, lngLat, kind: row.dataset.kind, city: row.dataset.city, text: (name + ' ' + row.querySelector('dl').textContent).toLowerCase() };

    b.addEventListener('mouseenter', () => open(pin));
    b.addEventListener('mouseleave', () => { if (pinned !== pin) closeSoon(); });
    b.addEventListener('focus', () => open(pin));
    b.addEventListener('blur', () => { if (pinned !== pin) close(); });
    b.addEventListener('click', (e) => {
      e.stopPropagation(); pinned = pinned === pin ? null : pin;
      if (!pinned) return close();
      // метку в центр видимой части, чтобы карточка не упиралась в край (важно на телефоне)
      map.easeTo({ center: pin.lngLat, padding: pad(), duration: reduce ? 0 : 500 });
      map.once('moveend', () => { if (pinned === pin) open(pin); });
      open(pin);
    });
    row.addEventListener('mouseenter', () => b.classList.add('is-hot'));
    row.addEventListener('mouseleave', () => b.classList.remove('is-hot'));
    row.querySelector('.row__map')?.addEventListener('click', () => goTo(pin));
    if (row.dataset.photo) later0(() => { new Image().src = row.dataset.photo; });
    return pin;
  });

  // карточка не закрывается сразу: курсор успевает перейти с метки на неё и нажать «Подробнее»
  let closeTimer = 0;
  const closeSoon = () => { clearTimeout(closeTimer); closeTimer = setTimeout(close, 220); };
  function open(pin) {
    clearTimeout(closeTimer);
    pins.forEach((p) => { p.b.classList.toggle('is-open', p === pin); p.row.classList.toggle('is-hot', p === pin); });
    popup?.remove();
    // карточка открывается туда, где больше места: вверх от метки или вниз
    const y = map.project(pin.lngLat).y, above = y - pad().top, under = mapEl.clientHeight - y, CARD = 360;
    const below = above < CARD && under > above;
    popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, focusAfterOpen: false, anchor: below ? 'top' : 'bottom', offset: below ? 12 : 34, maxWidth: 'none', className: 'pop' })
      .setLngLat(pin.lngLat).setDOMContent(card(pin.row)).addTo(map);
    const el = popup.getElement();
    el.addEventListener('mouseenter', () => clearTimeout(closeTimer));
    el.addEventListener('mouseleave', () => { if (pinned !== pin) closeSoon(); });
    el.addEventListener('click', (e) => e.stopPropagation());
  }
  function close() {
    pins.forEach((p) => { p.b.classList.remove('is-open'); p.row.classList.remove('is-hot'); });
    popup?.remove();
    if (pinned) open(pinned);
  }
  function goTo(pin) {
    finish();
    if (pin.city !== city) setCity(pin.city, true);
    if (scrolly) window.scrollTo({ top: hero.offsetTop + range() + 4, behavior: 'smooth' });   // карта на весь экран
    else hero.scrollIntoView();
    pinned = pin;
    map.flyTo({ center: pin.lngLat, padding: scrolly ? { top: 0, right: 0, bottom: 0, left: 0 } : pad(), zoom: 16.4, pitch: 60, bearing: map.getBearing() + 30, duration: reduce ? 0 : 2200, essential: true });
    open(pin);
  }
  map.on('click', () => { pinned = null; close(); });

  /* ---------- фильтр и поиск ---------- */
  let kind = 'all', query = '';
  function applyFilter() {
    let shown = 0;
    pins.forEach((p) => {
      const ok = (kind === 'all' || p.kind === kind) && p.city === city && (!query || p.text.includes(query));
      p.row.hidden = !ok; p.b.classList.toggle('is-off', !ok); if (ok) shown++;
    });
    $('rows-empty').hidden = shown > 0;
    if (pinned && pinned.row.hidden) { pinned = null; close(); }
  }
  const kindBs = [...document.querySelectorAll('.seg__b[data-filter]')];
  kindBs.forEach((btn) => btn.addEventListener('click', () => {
    kind = btn.dataset.filter;
    kindBs.forEach((x) => x.setAttribute('aria-pressed', String(x === btn)));
    applyFilter(); window.srReplay?.(rows);
  }));

  /* ---------- города: переключатели в шапке карты, у списка и карточки городов ---------- */
  function setCity(next, instant) {
    if (!CITIES[next]) return;
    document.querySelectorAll('[data-city]').forEach((x) => x.matches('.seg__b') && x.setAttribute('aria-pressed', String(x.dataset.city === next)));
    if (next === city) return;
    city = next; applyFilter(); window.srReplay?.(rows);
    finish(); pinned = null; close();
    map.setMaxBounds(null);
    // масштаб под объекты города: все метки помещаются в экран любой ширины
    const go = () => {
      map.setMaxBounds(C0().bounds);
      const own = pins.filter((p) => p.city === city), objs = own.filter((p) => p.kind === 'object');
      const pts = (objs.length > 1 ? objs : own).map((p) => p.lngLat);
      if (pts.length < 2) map.jumpTo(tilted());
      else {
        const b = pts.reduce((acc, ll) => acc.extend(ll), new maplibregl.LngLatBounds(pts[0], pts[0]));
        const P = pad();   // место под заголовок поверх карты: масштаб считаем с ним, центр — без него
        map.setPadding({ top: 0, right: 0, bottom: 0, left: 0 });
        const m = { bottom: 40, left: 40, right: 40 };
        const fit = map.cameraForBounds(b, { padding: { top: 70, ...m }, bearing: -24, pitch: 60 });
        const z = map.cameraForBounds(b, { padding: { top: P.top + 70, bottom: 40, left: P.left + 40, right: P.right + 40 }, bearing: -24, pitch: 60 });
        map.jumpTo({ center: fit.center, zoom: Math.min(z.zoom, C0().zoom), bearing: -24, pitch: 60, padding: P });
      }
      mapEl.classList.remove('is-switching');
    };
    if (instant || reduce) return go();
    mapEl.classList.add('is-switching');
    setTimeout(go, 260);
  }
  document.querySelectorAll('.seg__b[data-city]').forEach((b) => b.addEventListener('click', () => setCity(b.dataset.city)));
  document.querySelectorAll('.city__go').forEach((b) => b.addEventListener('click', () => {
    setCity(b.dataset.city, true);
    window.scrollTo({ top: hero.offsetTop + (scrolly ? range() + 4 : 0), behavior: reduce ? 'auto' : 'smooth' });
  }));
  applyFilter();
  $('q').addEventListener('input', (e) => { query = e.target.value.trim().toLowerCase(); applyFilter(); });
  $('search').addEventListener('submit', (e) => {
    e.preventDefault();
    const first = pins.find((p) => !p.row.hidden);
    if (query && first) goTo(first);
  });

  /* ---------- интро: улицы рисуются от центра к окраинам ---------- */
  const sketchIds = [];
  let raf = 0, timers = [], state = 'idle';
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  function buildSketch() {
    const seen = new Set(), feats = [];
    const [cx0, cy0] = C0().flat, kx = Math.cos(cy0 * Math.PI / 180);
    const d2 = (p) => { const dx = (p[0] - cx0) * kx, dy = p[1] - cy0; return dx * dx + dy * dy; };
    for (const f of map.querySourceFeatures('omt', { sourceLayer: 'transportation' })) {
      const g = f.geometry;
      const lines = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
      for (let line of lines) {
        if (line.length < 2) continue;
        const key = `${line[0]}|${line[line.length - 1]}|${line.length}`;
        if (seen.has(key)) continue; seen.add(key);
        if (d2(line[line.length - 1]) < d2(line[0])) line = line.slice().reverse();
        feats.push({ type: 'Feature', properties: { d: d2(line[0]), m: MAJOR.includes(f.properties.class) ? 1 : 0 }, geometry: { type: 'LineString', coordinates: line } });
      }
    }
    feats.sort((a, b) => a.properties.d - b.properties.d);
    feats.forEach((f, i) => { f.properties.r = Math.min(RINGS - 1, Math.floor((i / feats.length) * RINGS)); });
    return feats;
  }

  const gradient = (p, color) => {
    // мягкий кончик линии: цвет плавно сходит на нет на последних 12 % пути, а не обрывается
    if (p <= 0) return ['interpolate', ['linear'], ['line-progress'], 0, C.clear, 1, C.clear];
    if (p >= 1) return ['interpolate', ['linear'], ['line-progress'], 0, color, 1, color];
    const head = p * 1.12, tail = Math.max(0.0005, head - 0.12);
    const stops = [0, color, Math.min(tail, 0.997), color];
    if (head < 0.999) stops.push(Math.max(head, tail + 0.001), C.clear, 1, C.clear); else stops.push(1, C.clear);
    return ['interpolate', ['linear'], ['line-progress'], ...stops];
  };

  function addSketch() {
    removeSketch();
    const feats = buildSketch();
    if (!feats.length) return false;
    map.addSource('sketch', { type: 'geojson', lineMetrics: true, data: { type: 'FeatureCollection', features: feats } });
    for (let r = 0; r < RINGS; r++) for (const m of [0, 1]) {
      const id = `sketch-${r}-${m}`;
      map.addLayer({ id, type: 'line', source: 'sketch', filter: ['all', ['==', ['get', 'r'], r], ['==', ['get', 'm'], m]],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-width': m ? w(1.6, 3, 6) : w(0.7, 1.3, 3), 'line-gradient': gradient(0, m ? C.ink : C.contour), 'line-opacity': 1 } }, 'buildings');
      sketchIds.push(id);
    }
    return true;
  }
  function removeSketch() {
    sketchIds.splice(0).forEach((id) => map.getLayer(id) && map.removeLayer(id));
    if (map.getSource('sketch')) map.removeSource('sketch');
  }

  function reveal(on) {
    REVEAL.forEach(([id, prop, to]) => map.setPaintProperty(id, prop, on ? to : 0));
  }
  function rise(ms) {
    const t0 = performance.now();
    const step = (now) => {
      const k = ms ? ease(Math.min(1, (now - t0) / ms)) : 1;
      map.setPaintProperty('buildings', 'fill-extrusion-height', ['*', HEIGHT, k]);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    step(t0);
  }
  function landPins(on) { pins.forEach((p) => p.b.classList.toggle('is-up', !on)); }
  function interactive(on) {
    ['dragPan', 'dragRotate', 'touchZoomRotate', 'doubleClickZoom', 'keyboard'].forEach((h) => map[h][on ? 'enable' : 'disable']());
  }
  function stop() { cancelAnimationFrame(raf); timers.splice(0).forEach(clearTimeout); map.stop(); }

  // итоговое состояние без анимации (reduced motion, «пропустить», переход к метке)
  function finish() {
    if (state === 'done') return;
    stop(); state = 'done';
    removeSketch(); reveal(true); rise(0); landPins(true); interactive(true);
    if (map.getPitch() < 5) map.jumpTo(tilted());
  }

  function play() {
    stop(); state = 'playing';
    pinned = null; close(); landPins(false); interactive(false); reveal(false);
    map.setPaintProperty('buildings', 'fill-extrusion-height', 0);
    map.jumpTo(flat());
    map.once('idle', () => {
      if (state !== 'playing') return;
      if (!addSketch()) return finish();
      // 12 колец идут волной от центра: каждое рисуется долго и с плавным разгоном, соседние сильно перекрываются
      const DUR = 3000, GAP = 230, total = DUR + GAP * (RINGS - 1);
      const t0 = performance.now(), last = new Array(RINGS).fill(-1);
      const draw = (now) => {
        const t = now - t0;
        for (let r = 0; r < RINGS; r++) {
          const p = easeInOut(Math.min(1, Math.max(0, (t - r * GAP) / DUR)));
          if (p === last[r]) continue;
          last[r] = p;
          map.setPaintProperty(`sketch-${r}-0`, 'line-gradient', gradient(p, C.contour));
          map.setPaintProperty(`sketch-${r}-1`, 'line-gradient', gradient(p, C.ink));
        }
        if (t < total) raf = requestAnimationFrame(draw);
      };
      raf = requestAnimationFrame(draw);

      later(() => {                                   // карта проявляется под рисунком
        reveal(true);
        sketchIds.forEach((id) => map.setPaintProperty(id, 'line-opacity', 0));
      }, total + 150);
      later(() => {                                   // камера наклоняется, здания поднимаются
        map.easeTo({ ...tilted(), duration: 3800, easing: easeInOut, essential: true });
        rise(3400);
      }, total + 900);
      later(() => { removeSketch(); landPins(true); }, total + 4200);
      later(() => { state = 'done'; interactive(true); map.setPadding(pad()); }, total + 4900);
    });
  }

  /* ---------- прокрутка: заголовок уходит, карта раскрывается ---------- */
  let ticking = false;
  function onScroll() {
    ticking = false;
    const next = Math.min(1, Math.max(0, (window.scrollY - hero.offsetTop) / range()));
    if (next === p) return;
    p = next;
    hero.style.setProperty('--p', p.toFixed(4));
    copy.classList.toggle('is-gone', p > 0.72);
    if (state === 'done' && !map.isMoving()) map.setPadding(pad());
  }
  if (scrolly) {
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
    addEventListener('resize', () => { measure(); if (state === 'done') map.setPadding(pad()); });
    document.fonts?.ready.then(() => { measure(); onScroll(); });
    onScroll();
  }

  map.on('load', () => {
    // ссылка «Показать на карте» со страницы объекта: index.html#pin=<slug> — без интро, сразу к метке
    const slug = (location.hash.match(/^#pin=(.+)$/) || [])[1];
    const target = slug && pins.find((p) => p.row.dataset.slug === decodeURIComponent(slug));
    if (target) { finish(); goTo(target); } else if (reduce) finish(); else play();
  });
  mapEl.addEventListener('pointerdown', () => { if (state === 'playing') finish(); });   // клик по карте пропускает интро
})();

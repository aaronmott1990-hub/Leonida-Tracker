/* Leonida Tracker: a spoiler-free GTA VI map.
 * Map data and tiles: Open GTA 6 Map (fbritoferreira), CC BY 4.0. */
(() => {
  'use strict';

  const BASE = 'https://gta6.fbritoferreira.com';
  const STORE_KEY = 'leonida-tracker-v1';
  const DATA_KEY = 'leonida-data-cache-v1';   // older versions kept downloaded data here
  const DATA_CACHE = 'leonida-data';
  const MYSTERY = '#8b7bff';
  const PIN_COLOURS = ['#ff5fa2', '#ffb86b', '#ffe066', '#5fd38d', '#39d0c8', '#5aa9ff', '#b98bff', '#ffffff'];
  const DOT_ZOOM = 2;            // below this zoom, draw small dots instead of pins
  const DPR = Math.min(window.devicePixelRatio || 1, 3);

  // The Somewhere to go page is in js/go.js. The map still works if a browser's cached index.html hasn't loaded it.
  const GO = window.LeonidaGo || { defaults: () => ({}), normalise: (g) => g || {}, createPage: () => null };

  /* ---------- persistent state ---------- */

  const DEFAULTS = () => ({
    cat: {},          // kind -> 'off' | 'mystery' | 'revealed'
    found: {},        // id -> 1
    peek: {},         // id -> 'cat' | 'all'
    ignored: {},      // id -> 1
    pins: [],         // own pins {id, x, y, label, note, colour, done}
    go: GO.defaults(),   // the Somewhere to go page: chapter, what to look for, current spot
    prefs: { hideFound: false, blurNames: true, showLabels: true, style: 'ingame' },
  });

  function normalise(s) {
    const d = DEFAULTS();
    if (!s || typeof s !== 'object') return d;
    const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
    return {
      cat: obj(s.cat), found: obj(s.found), peek: obj(s.peek), ignored: obj(s.ignored),
      pins: Array.isArray(s.pins) ? s.pins.filter((p) => p && isFinite(p.x) && isFinite(p.y)) : [],
      go: GO.normalise(s.go),
      prefs: Object.assign(d.prefs, obj(s.prefs)),
    };
  }

  function loadState() {
    let s;
    try { s = normalise(JSON.parse(localStorage.getItem(STORE_KEY))); } catch { s = DEFAULTS(); }
    // One-time move to the in-game base map (added 2026-12) for people on the old poster map.
    if (!s.prefs.ingameMigrated) { s.prefs.style = 'ingame'; s.prefs.ingameMigrated = true; }
    return s;
  }
  function saveState() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch { /* storage unavailable */ }
  }
  let S = loadState();

  /* ---------- data ---------- */

  let RAW = window.LEONIDA_DATA;
  let dataSource = 'bundled';
  try {
    const cached = JSON.parse(localStorage.getItem(DATA_KEY));
    if (cached && cached.locations && (!RAW || cached.updated > RAW.updated)) { RAW = cached; dataSource = 'downloaded'; }
  } catch { /* ignore */ }

  /* Downloaded data goes in Cache Storage. It has outgrown Safari's localStorage limit (about 5 MB), which progress
   * and pins need too. */
  async function saveData(data) {
    const cache = await caches.open(DATA_CACHE);
    await cache.put('data.json', new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } }));
    localStorage.removeItem(DATA_KEY);
  }
  async function loadSavedData() {
    try {
      const hit = await (await caches.open(DATA_CACHE)).match('data.json');
      const saved = hit && await hit.json();
      if (!saved || !saved.locations || dataTouched || (RAW && saved.updated <= RAW.updated)) return;
      const before = RAW;
      try { buildModel(saved); } catch (err) { buildModel(before); throw err; }
      RAW = saved; dataSource = 'downloaded';
      buildLabels(); applyLabels(); refreshAll(); map.closePopup();
    } catch { /* keep the data already showing */ }
  }
  let dataTouched = false;   // a Data button was used, so don't swap in the saved copy afterwards

  let go = null;   // the Somewhere to go page, once it is set up
  let CATS = [], GROUPS = [], CAT = {}, ITEMS = [], BY_ID = new Map(), TRACKABLE = [];

  function buildModel(raw) {
    CATS = raw.categories.kinds;
    GROUPS = raw.categories.groups;
    CAT = Object.fromEntries(CATS.map((c) => [c.key, c]));
    const items = [];
    const byName = new Map();
    for (const l of raw.locations) {
      if (!CAT[l.kind] || !isFinite(l.x) || !isFinite(l.y)) continue;
      const it = { id: l.id, kind: l.kind, x: +l.x, y: +l.y, name: l.name || '', type: l.type || '',
        description: l.description || '', screenshot: l.screenshot || null, area: l.area || '', real_life: l.real_life || '' };
      items.push(it);
      const k = it.name.toLowerCase();
      if (!byName.has(k)) byName.set(k, []);
      byName.get(k).push(it);
    }
    // Places are shown once: skip those that duplicate a location.
    for (const p of raw.places || []) {
      if (!CAT[p.kind] || !isFinite(p.x) || !isFinite(p.y) || p.same_as) continue;
      const dup = (byName.get((p.name || '').toLowerCase()) || []).some((o) => Math.hypot(o.x - p.x, o.y - p.y) < 1);
      if (dup) continue;
      items.push({ id: p.id, kind: p.kind, x: +p.x, y: +p.y, name: p.name || '', type: p.service || CAT[p.kind].name,
        description: '', screenshot: null, area: p.area || '', real_life: p.real_life || '' });
    }
    items.sort((a, b) => a.y - b.y);   // draw northern pins first so southern ones overlap them
    ITEMS = items;
    BY_ID = new Map(items.map((i) => [i.id, i]));
    TRACKABLE = items.filter((i) => CAT[i.kind].pinnable);
    if (go) go.rebuild();
  }
  buildModel(RAW);

  /* ---------- spoiler logic ---------- */

  const defaultCatState = (c) => (c.group === 'Places' ? 'off' : 'mystery');
  const catState = (kind) => S.cat[kind] || defaultCatState(CAT[kind]);
  const isTrackable = (it) => !!CAT[it.kind].pinnable;
  const isFound = (it) => !!S.found[it.id];

  function isVisible(it) {
    if (catState(it.kind) === 'off' || S.ignored[it.id]) return false;
    if (S.prefs.hideFound && isFound(it)) return false;
    return true;
  }
  // 'mystery' | 'cat' (category known) | 'full'
  function level(it) {
    if (isFound(it) || catState(it.kind) === 'revealed' || S.peek[it.id] === 'all') return 'full';
    if (S.peek[it.id] === 'cat') return 'cat';
    return 'mystery';
  }

  /* ---------- map ---------- */

  const map = L.map('map', {
    crs: L.CRS.Simple, minZoom: -1, maxZoom: 8, zoomSnap: 0.5, zoomDelta: 0.5, wheelPxPerZoomLevel: 90,
    maxBounds: [[-1150, -130], [130, 1150]], maxBoundsViscosity: 0.8, attributionControl: false, zoomControl: true,
  });
  const CC = '<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>';
  L.control.attribution({ prefix: false }).addAttribution(
    `Locations: <a href="https://github.com/fbritoferreira/gta6" target="_blank" rel="noopener">Open GTA 6 Map</a> (${CC}), details hidden by this app`
  ).addTo(map);

  /* Base maps. All three use the same grid: game units -16384..16384, 1024 px at zoom 0,
   * tiles named {z}/{z},{y},{x}, so pins line up on any of them. */
  const INGAME_REMOTE = 'https://appshalamov.github.io/gta-map-assets/maps/tiles/6/day';
  let ingameBase = INGAME_REMOTE;
  const STYLES = {
    ingame: () => ({
      url: `${ingameBase}/{z}/{z},{y},{x}.jpg`, maxNativeZoom: 6, water: '#2f90b0',
      attribution: `In-game map tiles: <a href="https://map.gtadb.org" target="_blank" rel="noopener">gtadb.org</a> and contributors (${CC}), map © Rockstar Games`,
    }),
    night: () => ({
      url: `${BASE}/tiles/night/{z}/{z},{y},{x}.webp`, maxNativeZoom: 5, water: '#10233b',
      attribution: `Poster-style tiles: Open GTA 6 Map (${CC})`,
    }),
    day: () => ({
      url: `${BASE}/tiles/day/{z}/{z},{y},{x}.webp`, maxNativeZoom: 5, water: '#5cc6c9',
      attribution: `Poster-style tiles: Open GTA 6 Map (${CC})`,
    }),
  };

  let tiles = null;
  function setStyle(style) {
    const s = (STYLES[style] || STYLES.ingame)();
    if (tiles) tiles.remove();
    tiles = L.tileLayer(s.url, {
      tileSize: 256, minNativeZoom: 0, maxNativeZoom: s.maxNativeZoom, minZoom: -1, maxZoom: 8, noWrap: true,
      bounds: [[-1024, 0], [0, 1024]], attribution: s.attribution,
    }).addTo(map);
    map.getContainer().style.background = s.water;
  }
  // Prefer a self-hosted copy of the in-game tiles (tiles/ingame/) when the site has one.
  async function findIngameTiles() {
    if (location.protocol === 'file:') return;
    try {
      const r = await fetch('tiles/ingame/0/0,1,1.jpg', { method: 'HEAD', cache: 'no-store' });
      if (r.ok) ingameBase = 'tiles/ingame';
    } catch { /* use remote */ }
  }

  const toLatLng = (x, y) => L.latLng(-y, x);

  /* Pins are drawn on one canvas (thousands of DOM markers would be slow). */
  const sprites = new Map();
  function pinSprite(colour, glyph, faded, check) {
    const key = `${colour}|${glyph}|${faded}|${check}`;
    if (sprites.has(key)) return sprites.get(key);
    const W = 28, H = 36;
    const c = document.createElement('canvas');
    c.width = W * DPR; c.height = H * DPR;
    const g = c.getContext('2d');
    g.scale(DPR, DPR);
    g.globalAlpha = faded ? 0.5 : 1;
    g.beginPath(); g.ellipse(14, 34, 5, 1.8, 0, 0, Math.PI * 2); g.fillStyle = 'rgba(0,0,0,.35)'; g.fill();
    g.beginPath();
    g.moveTo(14, 34);
    g.bezierCurveTo(10, 26, 2, 21, 2, 13);
    g.arc(14, 13, 12, Math.PI, 0);
    g.bezierCurveTo(26, 21, 18, 26, 14, 34);
    g.closePath();
    g.fillStyle = colour; g.fill();
    g.lineWidth = 1.5; g.strokeStyle = 'rgba(0,0,0,.55)'; g.stroke();
    g.beginPath(); g.arc(14, 13, 9, 0, Math.PI * 2); g.fillStyle = 'rgba(13,20,32,.88)'; g.fill();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (glyph === '?' || glyph === '★') { g.font = 'bold 13px system-ui, sans-serif'; g.fillStyle = colour; }
    else { g.font = '12px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; g.fillStyle = '#fff'; }
    g.fillText(glyph, 14, 14);
    if (check) {
      g.globalAlpha = 1;
      g.beginPath(); g.arc(22.5, 5.5, 5, 0, Math.PI * 2); g.fillStyle = '#5fd38d'; g.fill();
      g.beginPath(); g.moveTo(20.2, 5.6); g.lineTo(22, 7.4); g.lineTo(25, 3.8);
      g.strokeStyle = '#0d1420'; g.lineWidth = 1.8; g.stroke();
    }
    sprites.set(key, c);
    return c;
  }

  function lookFor(it) {
    const lv = level(it), c = CAT[it.kind], found = isFound(it);
    if (lv === 'mystery') return { colour: MYSTERY, glyph: '?', faded: false, check: false };
    return { colour: c.colour, glyph: c.icon || '•', faded: found, check: found };
  }

  const PinLayer = L.Layer.extend({
    onAdd(m) {
      this._c = L.DomUtil.create('canvas', 'pin-canvas');
      this._c.style.pointerEvents = 'none';
      m.createPane('pinCanvas').style.zIndex = 450;
      m.getPane('pinCanvas').appendChild(this._c);
      this._hits = [];
      m.on('moveend viewreset resize', this.redraw, this);
      m.on('zoomstart', () => { this._c.style.visibility = 'hidden'; });
      this.redraw();
    },
    redraw() {
      const m = this._map; if (!m) return;
      const size = m.getSize();
      const pad = size.multiplyBy(0.5).round();
      const full = size.add(pad.multiplyBy(2));
      const origin = m.containerPointToLayerPoint(pad.multiplyBy(-1));
      const c = this._c;
      L.DomUtil.setPosition(c, origin);
      c.style.visibility = '';
      c.width = full.x * DPR; c.height = full.y * DPR;
      c.style.width = full.x + 'px'; c.style.height = full.y + 'px';
      const g = c.getContext('2d');
      g.setTransform(DPR, 0, 0, DPR, 0, 0);
      g.clearRect(0, 0, full.x, full.y);
      const going = !!(go && go.isOn());   // that page shows its one spot and nothing else
      const dots = !going && m.getZoom() < DOT_ZOOM;
      const hits = [];
      const inView = (p) => p.x > -30 && p.y > -40 && p.x < full.x + 30 && p.y < full.y + 40;

      for (const it of going ? [go.spot()].filter(Boolean) : ITEMS) {
        if (!going && !isVisible(it)) continue;
        const lp = m.latLngToLayerPoint(toLatLng(it.x, it.y));
        const p = lp.subtract(origin);
        if (!inView(p)) continue;
        const look = lookFor(it);
        if (dots) {
          g.globalAlpha = look.faded ? 0.35 : 1;
          g.beginPath(); g.arc(p.x, p.y, 3.6, 0, Math.PI * 2);
          g.fillStyle = look.colour; g.fill();
          g.lineWidth = 1; g.strokeStyle = 'rgba(0,0,0,.6)'; g.stroke();
          g.globalAlpha = 1;
          hits.push({ kind: 'item', ref: it, x: lp.x, y: lp.y, r: 7, dy: 0 });
        } else {
          g.drawImage(pinSprite(look.colour, look.glyph, look.faded, look.check), p.x - 14, p.y - 34, 28, 36);
          hits.push({ kind: 'item', ref: it, x: lp.x, y: lp.y - 21, r: 13, dy: -30 });
        }
      }
      // Own pins always on top, always full size.
      for (const pin of going ? [] : S.pins) {
        const lp = m.latLngToLayerPoint(toLatLng(pin.x, pin.y));
        const p = lp.subtract(origin);
        if (!inView(p)) continue;
        g.drawImage(pinSprite(pin.colour || PIN_COLOURS[0], '★', !!pin.done, !!pin.done), p.x - 14, p.y - 34, 28, 36);
        hits.push({ kind: 'pin', ref: pin, x: lp.x, y: lp.y - 21, r: 13, dy: -30 });
      }
      this._hits = hits;
    },
    hitTest(layerPoint) {
      for (let i = this._hits.length - 1; i >= 0; i--) {
        const h = this._hits[i];
        if (Math.hypot(h.x - layerPoint.x, h.y - layerPoint.y) <= h.r) return h;
      }
      return null;
    },
  });
  const pins = new PinLayer().addTo(map);

  /* District labels */
  const labelLayer = L.layerGroup();
  function buildLabels() {
    labelLayer.clearLayers();
    for (const l of RAW.labels || []) {
      L.marker(toLatLng(l.x, l.y), {
        interactive: false, keyboard: false,
        icon: L.divIcon({ className: 'district-label', html: `<span>${esc(l.name)}</span>`, iconSize: [0, 0] }),
      }).addTo(labelLayer);
    }
  }
  function applyLabels() { S.prefs.showLabels ? labelLayer.addTo(map) : labelLayer.remove(); }

  /* ---------- popups ---------- */

  let popup = null, popupTarget = null;
  function openPopup(hit) {
    popupTarget = hit;
    const ref = hit.ref;
    popup = L.popup({ offset: L.point(0, hit.dy), autoPanPadding: [24, 24], maxWidth: 300 })
      .setLatLng(toLatLng(ref.x, ref.y))
      .setContent(hit.kind === 'pin' ? pinPopup(ref) : itemPopup(ref))
      .openOn(map);
  }
  function refreshPopup() {
    if (!popup || !map.hasLayer(popup) || !popupTarget) return;
    const ref = popupTarget.ref;
    if (popupTarget.kind === 'item' && !isVisible(ref)) { map.closePopup(); return; }
    popup.setContent(popupTarget.kind === 'pin' ? pinPopup(ref) : itemPopup(ref));
  }
  map.on('popupclose', (e) => { if (e.popup === popup) popupTarget = null; });

  function el(html) { const d = document.createElement('div'); d.innerHTML = html; return d; }
  function button(label, cls, fn) {
    const b = document.createElement('button');
    b.className = 'btn ' + (cls || ''); b.textContent = label;
    b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
    return b;
  }
  const whereText = (it) => (it.area ? `Somewhere in ${esc(it.area)}` : 'Somewhere in Leonida');

  function itemPopup(it) {
    const lv = level(it), c = CAT[it.kind], found = isFound(it), track = isTrackable(it);
    let root;
    if (lv === 'mystery') {
      root = el(`<div class="mystery-q" style="color:${MYSTERY}">?</div>
        <div class="pop-title">Something is here</div>
        <div class="pop-meta">${whereText(it)}</div>`);
    } else if (lv === 'cat') {
      root = el(`<div class="pop-title">${esc(c.icon)} ${esc(c.name)}</div>
        <div class="pop-meta">Details hidden · ${whereText(it)}</div>`);
    } else {
      const meta = [it.type && it.type !== c.name ? esc(it.type) : esc(c.name), it.area ? esc(it.area) : ''].filter(Boolean).join(' · ');
      root = el(`<div class="pop-title">${esc(c.icon)} ${esc(it.name || c.name)}</div>
        <div class="pop-meta">${meta}${found ? ' · <span style="color:var(--good)">✓ found</span>' : ''}</div>
        ${it.description ? `<div class="pop-desc">${esc(it.description)}</div>` : ''}
        ${it.real_life ? `<div class="pop-meta">Real life: ${esc(it.real_life)}</div>` : ''}`);
      if (it.screenshot && /^screenshots\/[\w.-]+$/.test(it.screenshot)) {
        const gate = document.createElement('button');
        gate.className = 'shot-gate'; gate.textContent = '📷 Show screenshot (may spoil)';
        gate.addEventListener('click', (e) => {
          e.stopPropagation();
          const img = document.createElement('img');
          img.className = 'pop-shot'; img.alt = ''; img.src = `${BASE}/${it.screenshot}`;
          img.onload = () => popup && popup.update();
          gate.replaceWith(img);
        });
        root.appendChild(gate);
      }
    }
    const actions = document.createElement('div');
    actions.className = 'pop-actions';
    if (lv === 'mystery') actions.append(button('Peek type', '', () => act(() => { S.peek[it.id] = 'cat'; })));
    if (lv !== 'full') actions.append(button('Peek all', '', () => act(() => { S.peek[it.id] = 'all'; })));
    if (track) {
      actions.append(found
        ? button('Unmark found', '', () => act(() => { delete S.found[it.id]; }))
        : button('✓ Found it', 'primary', () => act(() => { S.found[it.id] = 1; })));
    }
    if (S.peek[it.id] && !found && catState(it.kind) !== 'revealed') {
      actions.append(button('Hide again', 'subtle', () => act(() => { delete S.peek[it.id]; })));
    }
    actions.append(button('Ignore', 'subtle', () => {
      if (!confirm('Remove this pin from the map?\n\nIt won\'t show or count towards your progress. You can bring it back with Settings → Restore ignored pins.')) return;
      act(() => { S.ignored[it.id] = 1; });
    }));
    root.appendChild(actions);
    return root;
  }

  function pinPopup(pin) {
    const root = el(`<div class="pop-form">
      <div class="pop-title">★ My pin</div>
      <label>Label</label><input type="text" maxlength="80">
      <label>Note</label><textarea rows="3" maxlength="1000"></textarea>
      <label>Colour</label><div class="swatches"></div>
      <label class="row-check" style="color:var(--text)"><input type="checkbox"> Done</label>
    </div>`);
    const [label] = root.getElementsByTagName('input');
    const note = root.querySelector('textarea');
    const done = root.querySelector('input[type=checkbox]');
    label.value = pin.label || ''; note.value = pin.note || ''; done.checked = !!pin.done;
    let colour = pin.colour || PIN_COLOURS[0];
    const sw = root.querySelector('.swatches');
    for (const col of PIN_COLOURS) {
      const b = document.createElement('button');
      b.style.background = col; b.setAttribute('aria-label', 'Colour ' + col);
      if (col === colour) b.classList.add('on');
      b.addEventListener('click', (e) => { e.preventDefault(); colour = col; sw.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); });
      sw.appendChild(b);
    }
    L.DomEvent.disableClickPropagation(root);
    const actions = document.createElement('div');
    actions.className = 'pop-actions';
    actions.append(
      button('Save', 'primary', () => {
        Object.assign(pin, { label: label.value.trim(), note: note.value.trim(), colour, done: done.checked });
        saveState(); pins.redraw(); renderPins(); map.closePopup();
      }),
      button('Delete', 'subtle', () => {
        S.pins = S.pins.filter((p) => p !== pin);
        saveState(); pins.redraw(); renderPins(); map.closePopup();
      }),
    );
    root.appendChild(actions);
    setTimeout(() => label.focus(), 50);
    return root;
  }

  function act(fn) { fn(); saveState(); refreshAll(); refreshPopup(); }

  /* ---------- map interaction ---------- */

  let picking = false;
  function setPicking(on) {
    picking = on;
    document.getElementById('modeBanner').hidden = !on;
    map.getContainer().classList.toggle('map-picking', on);
    if (on) closePanelMobile();
  }
  function addPinAt(latlng) {
    const pin = { id: 'p' + Date.now().toString(36), x: +latlng.lng.toFixed(2), y: +(-latlng.lat).toFixed(2), label: '', note: '', colour: PIN_COLOURS[0], done: false };
    S.pins.push(pin); saveState(); pins.redraw(); renderPins();
    openPopup({ kind: 'pin', ref: pin, dy: -30 });
  }

  map.on('click', (e) => {
    if (go && go.isOn()) return;
    if (picking) { setPicking(false); addPinAt(e.latlng); return; }
    const hit = pins.hitTest(e.layerPoint);
    if (hit) openPopup(hit);
  });
  map.on('contextmenu', (e) => { if (go && go.isOn()) return; setPicking(false); addPinAt(e.latlng); });
  map.on('mousemove', (e) => {
    if (picking || (go && go.isOn())) return;
    map.getContainer().style.cursor = pins.hitTest(e.layerPoint) ? 'pointer' : '';
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && picking) setPicking(false); });

  /* ---------- panel ---------- */

  const $ = (id) => document.getElementById(id);

  function counts() {
    const total = {}, found = {};
    for (const it of ITEMS) {
      total[it.kind] = (total[it.kind] || 0) + 1;
      if (isFound(it)) found[it.kind] = (found[it.kind] || 0) + 1;
    }
    return { total, found };
  }

  function renderProgress() {
    const tracked = TRACKABLE.filter((i) => !S.ignored[i.id]);
    const f = tracked.filter(isFound).length;
    const pct = tracked.length ? (100 * f) / tracked.length : 0;
    $('progressText').textContent = `${f.toLocaleString()} / ${tracked.length.toLocaleString()} found`;
    $('progressPct').textContent = pct.toFixed(pct < 10 ? 1 : 0) + '%';
    $('progressBar').style.width = pct + '%';
    const gp = $('groupProgress');
    gp.innerHTML = '';
    for (const g of GROUPS) {
      const items = tracked.filter((i) => CAT[i.kind].group === g);
      if (!items.length) continue;
      const gf = items.filter(isFound).length;
      gp.appendChild(el(`<div>${esc(g)} <b style="color:var(--text)">${gf}/${items.length}</b>
        <div class="bar small"><div class="bar-fill" style="width:${(100 * gf) / items.length}%"></div></div></div>`).firstElementChild);
    }
  }

  function seg(value, onPick, small) {
    const s = document.createElement('div');
    s.className = 'seg' + (small ? ' small' : '');
    for (const [v, label, title] of [['off', 'Off', 'Hide'], ['mystery', '?', 'Mystery pins'], ['revealed', 'Show', 'Reveal what they are']]) {
      const b = document.createElement('button');
      b.dataset.v = v; b.textContent = label; b.title = title;
      if (v === value) b.classList.add('on');
      b.addEventListener('click', () => onPick(v));
      s.appendChild(b);
    }
    return s;
  }

  function renderCategories() {
    const { total, found } = counts();
    const list = $('categoryList');
    list.innerHTML = '';
    for (const g of GROUPS) {
      const cats = CATS.filter((c) => c.group === g && total[c.key]);
      if (!cats.length) continue;
      const box = document.createElement('div');
      box.className = 'group';
      const head = document.createElement('div');
      head.className = 'group-head';
      head.appendChild(el(`<h3>${esc(g)}</h3>`).firstElementChild);
      head.appendChild(seg(null, (v) => { for (const c of cats) S.cat[c.key] = v; saveState(); refreshAll(); refreshPopup(); }, true));
      box.appendChild(head);
      for (const c of cats) {
        const st = catState(c.key);
        const hide = S.prefs.blurNames && st !== 'revealed' && g !== 'Places';
        const row = document.createElement('div');
        row.className = 'cat';
        const n = total[c.key], fnd = found[c.key] || 0;
        const countLine = c.pinnable
          ? `<span class="cat-count">${fnd} / ${n}</span><div class="bar small"><div class="bar-fill" style="width:${(100 * fnd) / n}%"></div></div>`
          : `<span class="cat-count">${n} places</span>`;
        row.innerHTML = `<span class="cat-icon ${hide ? 'blurred' : ''}">${esc(c.icon)}</span>
          <div style="min-width:0"><div class="cat-name ${hide ? 'blurred' : ''}" title="${hide ? 'Hover or tap to read' : ''}">${esc(c.name)}</div>${countLine}</div>`;
        row.querySelectorAll('.blurred').forEach((b) => b.addEventListener('click', () => row.querySelectorAll('.blurred').forEach((x) => x.classList.toggle('unblur'))));
        row.appendChild(seg(st, (v) => { S.cat[c.key] = v; saveState(); refreshAll(); refreshPopup(); }));
        box.appendChild(row);
      }
      list.appendChild(box);
    }
  }

  function renderPins() {
    const ul = $('pinList');
    ul.innerHTML = '';
    if (!S.pins.length) { ul.innerHTML = '<li style="cursor:default;color:var(--muted)">No pins yet.</li>'; return; }
    for (const pin of S.pins) {
      const li = document.createElement('li');
      li.innerHTML = `<span class="pin-dot" style="background:${esc(pin.colour || PIN_COLOURS[0])}"></span>
        <div style="min-width:0"><div class="${pin.done ? 'done' : ''}">${esc(pin.label || 'Untitled pin')}</div>${pin.note ? `<small>${esc(pin.note.slice(0, 80))}</small>` : ''}</div>`;
      li.addEventListener('click', () => {
        closePanelMobile();
        map.setView(toLatLng(pin.x, pin.y), Math.max(map.getZoom(), 3));
        setTimeout(() => openPopup({ kind: 'pin', ref: pin, dy: -30 }), 300);
      });
      ul.appendChild(li);
    }
  }

  function renderDataInfo() {
    $('dataInfo').textContent = `Using ${dataSource} data from ${RAW.updated || 'unknown date'} · ${ITEMS.length.toLocaleString()} spots (${TRACKABLE.length.toLocaleString()} trackable).`;
    $('useBundled').hidden = dataSource !== 'downloaded';
  }

  function refreshAll() {
    pins.redraw(); renderProgress(); renderCategories(); renderDataInfo();
    const n = Object.keys(S.ignored).length;
    $('restoreIgnored').textContent = n ? `Restore ignored pins (${n})` : 'Restore ignored pins';
  }

  /* Tabs */
  document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('active', x === t));
    for (const name of ['layers', 'pins', 'settings']) $('tab-' + name).hidden = t.dataset.tab !== name;
  }));

  /* Mobile panel */
  function closePanelMobile() { $('panel').classList.remove('open'); }
  $('panelOpen').addEventListener('click', () => $('panel').classList.add('open'));
  $('panelClose').addEventListener('click', closePanelMobile);

  /* Settings */
  const bindCheck = (id, key, after) => {
    const box = $(id);
    box.checked = !!S.prefs[key];
    box.addEventListener('change', () => { S.prefs[key] = box.checked; saveState(); after(); });
  };
  bindCheck('hideFound', 'hideFound', () => { refreshAll(); refreshPopup(); });
  bindCheck('blurNames', 'blurNames', renderCategories);
  bindCheck('showLabels', 'showLabels', applyLabels);
  $('mapStyle').value = S.prefs.style;
  $('mapStyle').addEventListener('change', (e) => { S.prefs.style = e.target.value; saveState(); setStyle(S.prefs.style); });

  $('addPinMode').addEventListener('click', () => setPicking(true));
  $('cancelPinMode').addEventListener('click', () => setPicking(false));

  $('resetPeeks').addEventListener('click', () => {
    const n = Object.keys(S.peek).length;
    if (!n) { alert('Nothing to re-hide.'); return; }
    if (!confirm(`Turn ${n} peeked spot${n === 1 ? '' : 's'} back into mystery pins? Found progress is kept.`)) return;
    S.peek = {}; saveState(); refreshAll(); map.closePopup();
  });
  $('restoreIgnored').addEventListener('click', () => {
    const n = Object.keys(S.ignored).length;
    if (!n) { alert('No ignored pins.'); return; }
    if (!confirm(`Put ${n} ignored pin${n === 1 ? '' : 's'} back on the map?`)) return;
    S.ignored = {}; saveState(); refreshAll(); map.closePopup();
  });

  $('exportBtn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({ app: 'leonida-tracker', version: 1, exported: new Date().toISOString(), state: S }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `leonida-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  $('importBtn').addEventListener('click', () => $('importFile').click());
  $('importFile').addEventListener('change', async (e) => {
    const file = e.target.files[0]; e.target.value = '';
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const st = parsed && parsed.state ? parsed.state : parsed;
      if (!st || typeof st !== 'object' || !('found' in st)) throw new Error('not a Leonida Tracker backup');
      if (!confirm('Replace your current progress with this backup?')) return;
      S = normalise(st); saveState();
      $('hideFound').checked = S.prefs.hideFound; $('blurNames').checked = S.prefs.blurNames;
      $('showLabels').checked = S.prefs.showLabels; $('mapStyle').value = S.prefs.style;
      setStyle(S.prefs.style); applyLabels(); refreshAll(); renderPins(); map.closePopup(); if (go) go.refresh();
    } catch (err) { alert('Could not import: ' + err.message); }
  });

  $('updateData').addEventListener('click', async () => {
    const status = $('dataStatus');
    status.textContent = 'Downloading…';
    dataTouched = true;
    try {
      const get = (n) => fetch(`${BASE}/data/${n}.json`, { cache: 'no-store' }).then((r) => { if (!r.ok) throw new Error(`${n}: HTTP ${r.status}`); return r.json(); });
      const [categories, locations, places, labels] = await Promise.all(['categories', 'locations', 'places', 'labels'].map(get));
      const strip = (arr) => arr.map(({ source_urls, confidence, ...rest }) => rest);
      const fresh = { updated: new Date().toISOString().slice(0, 10), categories, locations: strip(locations), places: strip(places), labels };
      buildModel(fresh);
      RAW = fresh; dataSource = 'downloaded';
      let cached = true;
      try { await saveData(fresh); } catch { cached = false; }
      buildLabels(); applyLabels(); refreshAll(); map.closePopup();
      status.textContent = `Updated: ${ITEMS.length.toLocaleString()} spots.` + (cached ? '' : ' (Could not save it; it will reset next visit.)');
    } catch (err) {
      buildModel(RAW);
      status.textContent = 'Update failed: ' + err.message;
    }
  });
  $('useBundled').addEventListener('click', () => {
    dataTouched = true;
    try { localStorage.removeItem(DATA_KEY); caches.delete(DATA_CACHE).catch(() => {}); } catch { /* ignore */ }
    RAW = window.LEONIDA_DATA; dataSource = 'bundled';
    buildModel(RAW); buildLabels(); applyLabels(); refreshAll(); map.closePopup();
    $('dataStatus').textContent = 'Switched back to the bundled data.';
  });

  /* ---------- open on phone ---------- */

  function loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src; s.onload = res; s.onerror = () => rej(new Error('could not load ' + src));
      document.head.appendChild(s);
    });
  }

  async function renderPhoneBox() {
    const box = $('phoneBox');
    const local = location.protocol === 'file:' || /^(localhost|127\.|\[::1\])/.test(location.hostname);
    if (local) {
      box.innerHTML = `<p class="hint">You're running the local copy. Once it's on GitHub Pages (see README),
        open that link on your PC and a QR code will appear here for your phone.</p>`;
      return;
    }
    const url = location.origin + location.pathname;
    box.innerHTML = `<p class="hint">Scan with your phone camera to open this map:</p><div class="qr" id="qr"></div>
      <div class="phone-url">${esc(url)}</div>
      <p class="hint">Each device keeps its own progress. Use Export/Import backup to copy it across.</p>`;
    const urls = [url];
    try {
      if (!window.QRCode) await loadScript('https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js');
      new window.QRCode($('qr'), { text: urls[0], width: 320, height: 320, correctLevel: window.QRCode.CorrectLevel.M });
    } catch { $('qr').remove(); }
  }

  /* ---------- helpers & boot ---------- */

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }

  findIngameTiles().then(() => setStyle(S.prefs.style));
  buildLabels(); applyLabels();
  const xs = ITEMS.map((i) => i.x), ys = ITEMS.map((i) => i.y);
  map.fitBounds([toLatLng(Math.min(...xs), Math.max(...ys)), toLatLng(Math.max(...xs), Math.min(...ys))], { padding: [20, 20] });
  refreshAll();
  renderPins();
  renderPhoneBox();
  go = GO.createPage({
    L, map, esc, el, button, toLatLng, level, act, MYSTERY, save: saveState, state: () => S, items: () => ITEMS, categories: () => CAT,
    entries: window.LEONIDA_GO_SPOTS || [], worth: window.LEONIDA_GO_WORTH || [], trackable: isTrackable, hiddenKind: (kind) => catState(kind) === 'off',
    redraw: () => pins.redraw(), closePanel: closePanelMobile,
  });
  if (go) { go.rebuild(); go.route(); }
  loadSavedData();
})();

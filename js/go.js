/* Leonida Tracker: the "Somewhere to go" page.
 * Picks one spot you haven't ticked off, that your chapter allows, and says who should go. */
window.LeonidaGo = (() => {
  'use strict';

  const DONE = 6;          // "chapter" once the story is finished
  const REMEMBER = 60;     // don't offer the last this-many spots again

  /* ---------- what a spot needs ---------- */

  // Kinds the game only opens from a given chapter, or that belong to one character.
  const KIND_FROM = { hunting: 2, bret: 2, scoop: 3, bank: 3, payday: 3, kittylab: 3 };
  const KIND_WHO = { bret: 'jason', kittylab: 'jason' };

  // Only things worth the drive: no loot boxes, safes, cards, races and so on. The number is how often each kind comes up.
  // Encounters (event) and secrets (easteregg) must also be on the hand-made list in data/go-spots.js.
  const SIDE = 36;
  const WEIGHT = {
    easteregg: 18, event: 16, gang: 10, weapon: 8, vehicle: 5, watch: 6, underwater: 6, kittylab: 5, meditation: 5, bank: 4, bret: 4, smash: 2,
  };
  const BIG_SCORE = 15000;
  const topTake = (text) => {
    const m = text.match(/Take value: \$[\d,]+ - \$([\d,]+)/);
    return m ? +m[1].replace(/,/g, '') : 0;
  };
  function worthIt(it) {
    const d = it.description;
    if (!WEIGHT[it.kind]) return false;
    if (it.kind === 'weapon') return it.type === 'Unique Weapon' && !/\b(sale|sold|purchas\w+)\b/i.test(d);
    if (it.kind === 'vehicle') return /^Set: /.test(d);                 // the one-off cars, not everyday parked ones
    if (it.kind === 'watch') return !/\b(for sale|sold|buy)\b/i.test(d);
    if (it.kind === 'gang') return !topTake(d) || topTake(d) >= BIG_SCORE;
    if (it.kind === 'bank' || it.kind === 'smash') return topTake(d) >= BIG_SCORE;
    return it.kind !== 'event' && it.kind !== 'easteregg';
  }
  // Gangs whose places you only hear about from people you meet in a later chapter.
  const GANG_FROM = [[/Kolt/, 2], [/San4San|PTT Youngin|Guardia|M7|Polilla/, 3], [/Final Chapter MC/, 5]];

  const STORY = /\b(main|story) mission\b|\b(during|in|from) the (chapter \d )?mission\b|\bchapter \d mission\b|\bduring the escape from\b/i;
  // Depends on something else being finished first, or may no longer be there: not a good place to send anyone.
  const NEEDS = /\bafter (you |all |the |his |her |their |a |some )?[\w' ]{0,24}(finish|complet|clear|sav(e|ing)|find(ing)?|arguing|mission|quest|event|encounter|story)|\bonce (all|you)\b|\bonly (if|after|when|appears? (on the map )?after)\b|\bgift(ed)?\b|\bgone\b(?! wrong)|\bno longer\b|\bnot available\b|\bstep [2-9]\b/i;

  const PRIZE = /\breward\b/i;   // for a car, weapon or outfit you are given for doing something else
  const PRIZE_KINDS = new Set(['weapon', 'vehicle', 'clothing', 'easteregg']);

  const num = (m, i = 1) => (m ? +m[i] : 0);

  function chapters(text) {
    let from = 0, until = 0;
    const t = text.replace(/\bChapter ([1-5])\b/gi, 'chapter $1');
    // "Final Chapter" is also a gang, so only take it as a chapter where the text says something unlocks then.
    if (/(unlocked:|in the) final chapter\b/i.test(t)) from = 5;
    if (/\bafter (you finish |finishing |completing )?(the )?(main )?story\b/i.test(t)) from = DONE;
    const only = num(t.match(/\bchapter ([1-5]) only\b/i)) || num(t.match(/\bonly available (?:in |during )?chapter ([1-5])/i));
    if (only) return { from: only, until: only };
    until = num(t.match(/\b(?:gone|unreachable) after chapter ([1-5])/i)) || num(t.match(/\buntil the end of chapter ([1-5])/i));
    const before = num(t.match(/\buntil chapter ([1-5])/i));
    if (before) until = Math.max(1, before - 1);
    const during = num(t.match(/\bduring chapter ([1-5])(?! of\b)/i));
    if (during && !until) { until = during; from = from || during; }
    const after = num(t.match(/(?<!gone |unreachable )\b(?:after|completing) chapter ([1-5])/i));
    if (after) from = Math.max(from, after + 1);
    const at = [...t.matchAll(/(after|until|until the end of|completing) chapter [1-5]|chapter ([1-5])/gi)].filter((m) => m[2]).map((m) => +m[2]);
    if (at.length && !after) from = Math.max(from, Math.min(...at));
    return { from, until };
  }

  function character(text) {
    if (/\bonce as jason and once as lucia\b|\bneeds both jason and lucia\b/i.test(text)) return 'each';
    if (/\bonly as jason\b|\bjason only\b|\bas jason (between|only|alone)\b/i.test(text)) return 'jason';
    if (/\bonly as lucia\b|\blucia only\b|\bas lucia:|\bplaying as lucia\b/i.test(text)) return 'lucia';
    if (/\bride with jason and lucia\b|\bjump together\b/i.test(text)) return 'both';
    return '';
  }

  // Everything the page knows about one spot. Hand-made entries win over what the spot's own text says.
  function describe(it, entry, worthKey) {
    const text = `${it.name} . ${it.description}`;
    const ch = chapters(text);
    const info = {
      from: ch.from || KIND_FROM[it.kind] || 0, until: ch.until || 0,
      who: character(text) || KIND_WHO[it.kind] || '',
      night: /\b(at night|night only|after dark|middle of the night)\b/i.test(text),
      key: it.id, after: '', r: 0, side: it.type === 'Side Mission' || /\(side mission\)/i.test(it.name), hint: '', title: '',
      skip: STORY.test(text) || (!worthKey && (!worthIt(it) || NEEDS.test(text) || (PRIZE_KINDS.has(it.kind) && PRIZE.test(text)))),
      maybe: it.kind === 'event',
    };
    if (KIND_FROM[it.kind]) info.from = Math.max(info.from, KIND_FROM[it.kind]);
    if (worthKey) info.key = worthKey;
    if (it.kind === 'gang') for (const [who, from] of GANG_FROM) if (who.test(text)) info.from = Math.max(info.from, from);
    if (it.kind === 'bret') info.after = 'bret';
    if (/^vice-city-portal-/.test(it.id)) info.after = 'portal';
    if (entry) {
      Object.assign(info, {
        from: entry.from || 0, until: entry.until || 0, who: entry.who || '', night: !!entry.night, key: entry.key,
        after: entry.after || '', r: entry.r || 0, side: true, hint: entry.hint, title: entry.name, skip: false, maybe: false,
      });
    }
    return info;
  }

  // Adds the hand-made entries to the map's own spots. Entries with no spot of their own become extra ones.
  function buildSpots(items, trackable, entries, worth = []) {
    const worthKey = new Map(worth.flatMap((line) => line.split(' ').map((id, i, all) => [id, all[0]])));
    const byId = new Map(items.map((i) => [i.id, i]));
    const entryFor = new Map();
    const spots = new Map(), same = new Map();
    for (const e of entries) {
      const ids = (e.at || []).filter((id) => byId.has(id));
      for (const id of ids) entryFor.set(id, e);
      for (const id of e.same || []) same.set(id, e.key);
      if (!ids.length) {
        // Keep the usual id where there is one, so a tick still counts when newer data brings the spot back.
        const id = (e.at && e.at[0]) || 'go-' + e.key;
        const it = { id, kind: 'other', x: e.x, y: e.y, name: e.name, type: 'Side Mission', description: e.hint, area: '', extra: true };
        spots.set(id, { it, info: describe(it, e) });
      }
    }
    for (const it of items) {
      const e = entryFor.get(it.id);
      if (!e && !trackable(it)) continue;
      const at = e && e.fixed ? Object.assign({}, it, { x: e.x, y: e.y }) : it;
      const info = describe(it, e, worthKey.get(it.id));
      if (same.has(it.id)) { info.key = same.get(it.id); info.skip = true; }
      spots.set(it.id, { it: at, info });
    }
    return spots;
  }

  /* ---------- choosing ---------- */

  function candidates(spots, S, hiddenKind) {
    const ch = S.go.chapter || 1;
    const done = new Set();
    for (const id of Object.keys(S.found)) if (spots.has(id)) done.add(spots.get(id).info.key);
    const out = [];
    for (const spot of spots.values()) {
      const { it, info } = spot;
      if (S.found[it.id] || S.ignored[it.id] || info.skip || done.has(info.key)) continue;
      if (S.go.mode === 'side' ? !info.side : (!info.side && hiddenKind(it.kind))) continue;
      if (info.from > ch || (info.until && info.until < ch)) continue;
      if (info.after && !done.has(info.after)) continue;
      if (S.go.later[info.key] >= ch) continue;
      // You can't freely switch character in Chapter 1.
      if (ch === 1 && ['lucia', 'both', 'each'].includes(info.who)) continue;
      out.push(spot);
    }
    return out;
  }

  function pick(list, seen, rnd = Math.random) {
    if (!list.length) return null;
    // Skip what was offered lately. When that leaves nothing, skip only the latest half, so the same one never comes twice running.
    const unseen = (keys) => { const recent = new Set(keys); return list.filter((s) => !recent.has(s.info.key)); };
    const half = Math.floor(new Set(list.map((s) => s.info.key)).size / 2);
    let pool = unseen(seen);
    if (!pool.length && half) pool = unseen(seen.slice(-half));
    if (!pool.length) pool = list;
    const kinds = new Map();
    for (const s of pool) {
      const k = s.info.side ? 'side' : s.it.kind;
      if (!kinds.has(k)) kinds.set(k, []);
      kinds.get(k).push(s);
    }
    // The same thing in many places (any one will do) counts once.
    const oneOf = (arr) => arr[Math.floor(rnd() * arr.length)];
    const pickIn = (arr) => {
      const byKey = new Map();
      for (const s of arr) { if (!byKey.has(s.info.key)) byKey.set(s.info.key, []); byKey.get(s.info.key).push(s); }
      return oneOf(oneOf([...byKey.values()]));
    };
    const w = (k) => (k === 'side' ? SIDE : WEIGHT[k] || 1);
    let n = rnd() * [...kinds.keys()].reduce((a, k) => a + w(k), 0);
    let chosen;
    for (const k of kinds.keys()) { chosen = k; n -= w(k); if (n < 0) break; }
    return pickIn(kinds.get(chosen));
  }

  const defaults = () => ({ chapter: 0, mode: 'any', now: '', later: {}, seen: [] });
  function normalise(g) {
    const d = defaults();
    if (!g || typeof g !== 'object') return d;
    const later = {};
    if (g.later && typeof g.later === 'object') for (const [k, v] of Object.entries(g.later)) if (+v) later[k] = +v;
    return {
      chapter: Number.isInteger(g.chapter) && g.chapter >= 0 && g.chapter <= DONE ? g.chapter : 0,
      mode: g.mode === 'side' ? 'side' : 'any', now: typeof g.now === 'string' ? g.now : '', later,
      seen: Array.isArray(g.seen) ? g.seen.filter((x) => typeof x === 'string').slice(-REMEMBER) : [],
    };
  }

  /* ---------- the page ---------- */

  const WHO = {
    jason: 'Go as Jason', lucia: 'Go as Lucia', both: 'Take Jason and Lucia together', each: 'Go once as Jason and once as Lucia',
    either: 'Jason or Lucia, your pick',
  };
  const CHAPTERS = [[1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5'], [DONE, 'Finished']];
  const MODES = [['any', 'Anything'], ['side', 'Side missions']];

  /* ctx, from app.js: L, map, esc, el, button, toLatLng, state(), items(), entries, categories(), trackable(it), hiddenKind(kind),
   * level(it), act(fn), save(), redraw(), closePanel(), MYSTERY */
  function createPage(ctx) {
    const { map, L, el, esc, button } = ctx;
    const page = document.getElementById('goPage');
    const card = document.getElementById('goCard');
    const root = document.getElementById('app');
    let on = false, settings = false, spots = new Map(), ring = null, message = '';
    const S = () => ctx.state();

    function rebuild() {
      spots = buildSpots(ctx.items(), ctx.trackable, ctx.entries, ctx.worth);
      if (on) { render(); show(); }
    }
    const current = () => spots.get(S().go.now) || null;

    // "Near Key Lento": the closest named place, as most spots don't say where they are.
    function nearText(it) {
      // Towns and districts only: "Route 32, Kelly County" becomes "Kelly County".
      const named = (o) => (o.area && o.area !== 'Leonida'
        ? o.area.split(', ').filter((p) => !/\b(Ave|St|Dr|Blvd|Hwy|Cir|Cswy|Rd)$|^(Route|Interstate|Historic Route) /.test(p)).slice(-2).join(', ') : '');
      if (named(it)) return `Somewhere in ${named(it)}`;
      let best = null, dist = 30;
      for (const o of ctx.items()) {
        if (!named(o)) continue;
        const d = Math.hypot(o.x - it.x, o.y - it.y);
        if (d < dist) { dist = d; best = o; }
      }
      return best ? `${/County$/.test(best.area) ? 'Somewhere in' : 'Near'} ${named(best)}` : 'Out in the wilds of Leonida';
    }

    function next() {
      const s = S();
      const spot = pick(candidates(spots, s, ctx.hiddenKind), s.go.seen);
      message = '';
      s.go.now = spot ? spot.it.id : '';
      if (spot) s.go.seen = [...s.go.seen.filter((x) => x !== spot.info.key), spot.info.key].slice(-REMEMBER);
      else message = s.go.mode === 'side' ? 'No side missions left to suggest for this chapter. Try Anything, or move up a chapter.' : 'Nothing left to suggest for this chapter.';
      settings = !spot;
      ctx.save(); render(); show();
    }

    function show() {
      if (ring) { ring.remove(); ring = null; }
      ctx.redraw();
      const spot = current();
      if (on) root.style.setProperty('--go-card', `${card.offsetHeight}px`);
      if (!on || !spot) return;
      const { it, info } = spot;
      const at = ctx.toLatLng(it.x, it.y);
      const style = { color: '#fff', weight: 3, fillColor: ctx.MYSTERY, fillOpacity: .22, interactive: false };
      ring = info.r ? L.circle(at, Object.assign({ radius: info.r }, style)) : L.circleMarker(at, Object.assign({ radius: 20 }, style));
      ring.addTo(map);
      const pad = Math.max(info.r * 1.8, 32);
      map.fitBounds([ctx.toLatLng(it.x - pad, it.y + pad), ctx.toLatLng(it.x + pad, it.y - pad)], {
        paddingTopLeft: [10, 64], paddingBottomRight: window.innerWidth > 760 ? [10, 10] : [10, card.offsetHeight + 10], maxZoom: 4, animate: false,
      });
    }

    function seg(options, value, onPick, label) {
      const s = document.createElement('div');
      s.className = 'seg go-seg'; s.setAttribute('role', 'group'); s.setAttribute('aria-label', label);
      for (const [v, text] of options) {
        const b = document.createElement('button');
        b.textContent = text; b.setAttribute('aria-pressed', String(v === value));
        if (v === value) b.classList.add('on');
        b.addEventListener('click', () => onPick(v));
        s.appendChild(b);
      }
      return s;
    }

    function set(change) {
      Object.assign(S().go, change);
      // Keep the spot on screen only while it still fits.
      const spot = current();
      if (spot && !S().found[spot.it.id] && !candidates(spots, S(), ctx.hiddenKind).includes(spot)) S().go.now = '';
      message = '';
      ctx.save(); render(); show();
    }

    function settingsBox() {
      const g = S().go;
      const box = el(`<div class="go-label">Which chapter are you in?</div>`);
      box.appendChild(seg(CHAPTERS, g.chapter, (v) => set({ chapter: v }), 'Chapter'));
      box.appendChild(el('<div class="go-label">What are you after?</div>').firstElementChild);
      box.appendChild(seg(MODES, g.mode, (v) => set({ mode: v }), 'What to look for'));
      if (g.mode === 'side') box.appendChild(el('<p class="hint">Side missions, strangers and freaks. No story missions.</p>').firstElementChild);
      const n = Object.values(g.later).filter((c) => c >= (g.chapter || 1)).length;
      if (n) box.appendChild(button(`Bring back ${n} I said ${n === 1 ? 'was' : 'were'}n't open`, 'subtle wide', () => set({ later: {} })));
      return box;
    }

    function details({ it, info }) {
      const lv = ctx.level(it), found = !!S().found[it.id];
      const cat = ctx.categories()[it.kind] || { icon: '', name: '' };
      let title = 'Something is waiting', text = '';
      if (lv === 'cat') title = info.side ? 'A side mission or stranger' : `${cat.icon} ${cat.name}`;
      if (lv === 'full') { title = info.title || it.name || cat.name; text = info.hint || it.description; }
      const facts = [];
      if (!found) {
        const lead = S().go.chapter === 1 && (!info.who || info.who === 'either') ? 'Whoever you\'re playing' : WHO[info.who];
        facts.push(lead ? `<b>${lead}</b>` : '<b>Jason or Lucia</b>, as far as the map data says');
        if (info.night) facts.push('Go at night');
        if (info.maybe) facts.push('It may not happen every time, so go back if it\'s quiet');
        if (info.r) facts.push('The exact spot isn\'t known, so look inside the circle');
      }
      return el(`<div class="go-kicker">${found ? '✓ Ticked off' : esc(nearText(it))}</div>
        <div class="go-title">${esc(title)}</div>
        ${text ? `<p class="go-text">${esc(text)}</p>` : ''}
        ${facts.length ? `<ul class="go-facts">${facts.map((f) => `<li>${f}</li>`).join('')}</ul>` : ''}`);
    }

    function render() {
      const s = S(), spot = current();
      card.innerHTML = '';
      if (!s.go.chapter || !spot || settings) {
        card.appendChild(settingsBox());
        if (message) card.appendChild(el(`<p class="go-text">${esc(message)}</p>`).firstElementChild);
        const go = button(spot ? 'Show me somewhere else' : 'Show me somewhere to go', 'primary wide go-main', next);
        go.disabled = !s.go.chapter;
        card.appendChild(go);
        if (spot) card.appendChild(button('Back to my spot', 'subtle wide', () => { settings = false; render(); show(); }));
        return;
      }
      const { it, info } = spot, id = it.id, lv = ctx.level(it), found = !!s.found[id];
      card.appendChild(details(spot));
      const row = document.createElement('div');
      row.className = found ? 'go-actions' : 'go-actions go-choices';
      if (found) {
        row.append(button('Show me somewhere else', 'primary', next), button('Undo', '', () => change(() => { delete s.found[id]; })));
      } else {
        row.append(
          button('✓ Been there', 'primary', () => change(() => { s.found[id] = 1; })),
          button('Somewhere else', '', next),
          button('Not open yet', '', () => { s.go.later[info.key] = s.go.chapter; next(); }),
        );
        if (lv === 'mystery') row.append(button('Peek type', 'subtle', () => change(() => { s.peek[id] = 'cat'; })));
        if (lv !== 'full') row.append(button('Peek all', 'subtle', () => change(() => { s.peek[id] = 'all'; })));
        else if (s.peek[id]) row.append(button('Hide again', 'subtle', () => change(() => { delete s.peek[id]; })));
      }
      card.appendChild(row);
      const ch = CHAPTERS.find(([v]) => v === s.go.chapter)[1];
      const line = button(`${s.go.chapter === DONE ? 'Story finished' : `Chapter ${ch}`} · ${MODES.find(([v]) => v === s.go.mode)[1]} · Change`, 'subtle go-change',
        () => { settings = true; render(); show(); });
      card.appendChild(line);
    }
    const change = (fn) => { ctx.act(fn); render(); show(); };

    function open() {
      if (on) return;
      on = true; settings = false; message = '';
      ctx.closePanel(); map.closePopup();
      root.classList.add('go-on'); page.hidden = false;
      map.invalidateSize({ animate: false });
      render(); show();
    }
    function close() {
      if (!on) return;
      on = false;
      root.classList.remove('go-on'); page.hidden = true;
      map.invalidateSize({ animate: false });
      show();
    }
    const route = () => (location.hash === '#go' ? open() : close());
    window.addEventListener('hashchange', route);
    document.getElementById('goOpen').addEventListener('click', () => { location.hash = 'go'; });
    document.getElementById('goClose').addEventListener('click', () => {
      history.replaceState(null, '', location.pathname + location.search); close();
    });

    return { rebuild, route, isOn: () => on, spot: () => { const c = on && current(); return c ? c.it : null; }, refresh: () => { if (on) { render(); show(); } } };
  }

  return { DONE, REMEMBER, chapters, character, describe, buildSpots, candidates, pick, defaults, normalise, createPage };
})();

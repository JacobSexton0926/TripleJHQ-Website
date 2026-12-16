/* BrowserJEI: a static, JEI-style recipe viewer. Data format: docs/EXPORT_FORMAT.md */
(() => {
  'use strict';

  const DATA = 'data/';
  const CYCLE_MS = 1000;
  const SCALE_KEY = 'browserjei.scale';
  const BOOKMARK_KEY = 'browserjei.bookmarks';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // CSS pixels per Minecraft GUI pixel. Chosen so that one GUI pixel is a whole
  // number of screen pixels, which keeps the 2x exported icons crisp.
  let UI = 2;
  let deviceScale = 2;   // screen pixels per GUI pixel

  const $ = (id) => document.getElementById(id);
  const state = {
    manifest: null,
    ingredients: [],
    categories: [],
    catByUid: new Map(),
    byStringId: new Map(),
    recipes: [],         // recipes[categoryIndex] = array of recipes
    search: [],          // per-ingredient lowercase search fields
    producedBy: new Map(),
    usedBy: new Map(),
    catalystOf: new Map(),
    listed: [],          // ingredient ids shown in the item list
    filtered: [],
    listPage: 0,
    view: null,          // current recipe view
    history: [],
    tick: 0,
    hovered: null,       // ingredient id under the mouse
    hoverEl: null,       // element under the mouse that carries data-ing / data-tip
    hoverRecipe: null,   // .recipe element under the mouse
    mouse: { x: 0, y: 0 },
    bookmarks: [],       // { kind: 'item', ing } | { kind: 'recipe', cat, r }
    bmPage: 0,
    bytes: 0,
    tipTarget: null,
    ctrl: false,
  };

  // ------------------------------------------------------------------ loading

  async function getJson(path) {
    const res = await fetch(DATA + path);
    if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
    return res.json();
  }

  // Fetch JSON while reporting download progress (0..1, or null when unknown).
  async function getJsonProgress(path, onProgress) {
    const res = await fetch(DATA + path);
    if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
    const total = Number(res.headers.get('content-length')) || 0;
    if (!res.body || !res.body.getReader) return res.json();
    const reader = res.body.getReader();
    const chunks = [];
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      got += value.length;
      state.bytes += value.length;
      onProgress(total ? Math.min(1, got / total) : null, got);
    }
    const buf = new Uint8Array(got);
    let off = 0;
    for (const c of chunks) { buf.set(c, off); off += c.length; }
    return JSON.parse(new TextDecoder().decode(buf));
  }

  // ------------------------------------------------------------------ loading screen

  const loader = {
    lines: [],
    setBar(id, frac, label) {
      const bar = $(id);
      if (!bar) return;
      const fill = bar.firstElementChild;
      if (frac != null) fill.style.width = `${Math.round(Math.min(1, Math.max(0, frac)) * 100)}%`;
      // The label is drawn twice: white over the empty bar, red over the white fill.
      fill.firstElementChild.style.width = `${bar.clientWidth}px`;
      fill.firstElementChild.style.left = '-2px';
      if (label != null) { bar.lastElementChild.textContent = label; fill.firstElementChild.textContent = label; }
    },
    log(text) {
      this.lines.push(text);
      if (this.lines.length > 12) this.lines.shift();
      const log = $('ld-log');
      if (!log) return;
      log.replaceChildren(...this.lines.map((t, i) => {
        const d = document.createElement('div');
        d.textContent = t;
        // Older lines fade out, like the game's loading log.
        d.style.opacity = String(Math.max(0.15, 1 - (this.lines.length - 1 - i) * 0.08));
        if (i === this.lines.length - 1) d.className = 'new';
        return d;
      }));
    },
    status(text) { $('loading-text').textContent = text; },
    memory() {
      const pm = performance.memory;
      if (pm && pm.jsHeapSizeLimit) {
        const used = pm.usedJSHeapSize / 1048576;
        const max = pm.jsHeapSizeLimit / 1048576;
        this.setBar('ld-mem-bar', used / max, `Memory: ${Math.round(used)} MB / ${Math.round(max)} MB`);
      } else {
        const mb = state.bytes / 1048576;
        this.setBar('ld-mem-bar', Math.min(1, mb / 200), `Downloaded: ${mb.toFixed(1)} MB`);
      }
    },
  };

  async function load() {
    const memTimer = setInterval(() => loader.memory(), 250);
    try {
      loader.log('Starting BrowserJEI');
      loader.status('Reading manifest');
      state.manifest = await getJson('manifest.json');
      const m = state.manifest;
      const modNames = [...new Set(Object.values(m.mods || {}))].sort((x, y) => x.localeCompare(y));
      loader.log(`Minecraft ${m.minecraft} · JEI ${m.jei}`);
      loader.log(`Found ${modNames.length} mods`);

      // Phase 1: items, shown as loading each mod in turn.
      let shown = 0;
      const showMods = (frac) => {
        const want = frac == null ? Math.min(modNames.length - 1, shown + 1) : Math.floor(frac * modNames.length);
        while (shown < want) {
          loader.log(`Loading mod: ${modNames[shown]}`);
          shown++;
        }
        loader.setBar('ld-bar-mods', shown / Math.max(1, modNames.length), `Loading mods (${shown}/${modNames.length})`);
        if (shown) loader.status(modNames[shown - 1]);
      };
      state.ingredients = await getJsonProgress('ingredients.json', (frac) => showMods(frac));
      showMods(1);
      loader.setBar('ld-bar-mods', 1, `Loaded ${modNames.length} mods · ${state.ingredients.length.toLocaleString()} ingredients`);
      state.categories = await getJson('categories.json');

      // Phase 2: recipes, one category at a time.
      const total = state.categories.length;
      let done = 0;
      let recipes = 0;
      const queue = state.categories.map((c, i) => [c, i]);
      const worker = async () => {
        while (queue.length) {
          const [cat, i] = queue.shift();
          state.recipes[i] = await getJson(cat.recipes);
          done++;
          recipes += state.recipes[i].length;
          loader.log(`Registering recipes: ${cat.title} (${state.recipes[i].length.toLocaleString()})`);
          loader.status(cat.title);
          loader.setBar('ld-bar-recipes', done / total, `Loading recipes (${done}/${total}) · ${recipes.toLocaleString()}`);
        }
      };
      await Promise.all(Array.from({ length: 6 }, worker));
      loader.log('Building ingredient index');
      loader.status('Building ingredient index');
      await new Promise((r) => setTimeout(r, 0));
      buildIndexes();
      loader.log('Done');
      loader.setBar('ld-bar-recipes', 1, `Loaded ${recipes.toLocaleString()} recipes in ${total} categories`);
    } finally {
      clearInterval(memTimer);
      loader.memory();
    }
  }

  function push(map, key, value) {
    let list = map.get(key);
    if (!list) map.set(key, (list = []));
    list.push(value);
  }

  function buildIndexes() {
    const mods = state.manifest.mods || {};
    state.ingredients.forEach((ing, id) => {
      const modName = mods[ing.m] || ing.m;
      ing.modName = modName;
      // The game appends the mod name as the last tooltip line; we show it ourselves.
      if (ing.tt && ing.tt.length && stripFormatting(ing.tt[ing.tt.length - 1]).trim() === modName) {
        ing.tt = ing.tt.slice(0, -1);
      }
      state.search[id] = {
        name: stripFormatting(ing.n).toLowerCase(),
        mod: `${ing.m} ${modName}`.toLowerCase(),
        tags: (ing.tags || []).join(' ').toLowerCase(),
        tooltip: stripFormatting((ing.tt || []).join(' ')).toLowerCase(),
        id: ing.id.toLowerCase(),
      };
      if (!state.byStringId.has(ing.id)) state.byStringId.set(ing.id, id);
      if (!ing.h) state.listed.push(id);
    });

    state.recipes.forEach((list, c) => {
      list.forEach((recipe, r) => {
        const seenOut = new Set();
        const seenIn = new Set();
        for (const slot of recipe.s) {
          for (const [id] of slot.i) {
            if (slot.r === 'out') {
              if (!seenOut.has(id)) { seenOut.add(id); push(state.producedBy, id, [c, r]); }
            } else if (slot.r === 'in' || slot.r === 'cat') {
              if (!seenIn.has(id)) { seenIn.add(id); push(state.usedBy, id, [c, r]); }
            }
          }
        }
      });
    });
    state.categories.forEach((cat, c) => {
      state.catByUid.set(cat.uid, c);
      for (const id of cat.catalysts || []) push(state.catalystOf, id, c);
    });
  }

  // ------------------------------------------------------------------ GUI scale

  function autoDeviceScale() {
    // The even number of screen pixels per GUI pixel closest to the old 2 CSS px look.
    const dpr = window.devicePixelRatio || 1;
    return Math.max(2, 2 * Math.round(dpr + 1e-6));
  }

  function scaleSetting() {
    try { return localStorage.getItem(SCALE_KEY) || 'auto'; } catch (e) { return 'auto'; }
  }

  function scaleChoices() {
    const dpr = window.devicePixelRatio || 1;
    const out = [];
    for (let m = 1; m <= 12; m++) {
      const css = m / dpr;
      if (css >= 1 && css <= 4.5) out.push(m);
    }
    return out.length ? out : [autoDeviceScale()];
  }

  function applyScale() {
    const setting = scaleSetting();
    deviceScale = setting === 'auto' ? autoDeviceScale() : Number(setting) || autoDeviceScale();
    UI = deviceScale / (window.devicePixelRatio || 1);
    const root = document.documentElement.style;
    root.setProperty('--ui', String(UI));
    root.setProperty('--slot', `${18 * UI}px`);
    const btn = $('scale-btn');
    if (btn) {
      btn.textContent = setting === 'auto' ? `Scale: Auto` : `Scale: ${deviceScale}x`;
      btn.title = 'GUI scale. Auto picks the sharpest size for your screen. Click to cycle.';
    }
  }

  function cycleScale() {
    const choices = scaleChoices();
    const setting = scaleSetting();
    let next;
    if (setting === 'auto') next = choices.find((m) => m > autoDeviceScale()) ?? choices[0];
    else {
      const i = choices.indexOf(Number(setting));
      next = i < 0 || i + 1 >= choices.length ? 'auto' : choices[i + 1];
      if (next === autoDeviceScale()) next = 'auto';
    }
    try { localStorage.setItem(SCALE_KEY, String(next)); } catch (e) { /* ignore */ }
    rescale();
  }

  function rescale() {
    applyScale();
    renderGrid();
    renderBookmarks();
    renderRecipes();
  }

  // ------------------------------------------------------------------ icons

  function iconStyle(el, id, size = 16 * UI) {
    const m = state.manifest;
    const perAtlas = m.atlasColumns * m.atlasRows;
    const atlas = Math.floor(id / perAtlas);
    const cell = id % perAtlas;
    const x = (cell % m.atlasColumns) * size;
    const y = Math.floor(cell / m.atlasColumns) * size;
    el.style.backgroundImage = `url(${DATA}images/atlas-${atlas}.png)`;
    el.style.backgroundSize = `${m.atlasColumns * size}px ${m.atlasRows * size}px`;
    el.style.backgroundPosition = `-${x}px -${y}px`;
  }

  function iconEl(id, size) {
    const el = document.createElement('div');
    el.className = 'ico';
    iconStyle(el, id, size);
    return el;
  }

  function formatAmount(ing, amount) {
    if (ing.t === 'fluid') return amount >= 1000 && amount % 1000 === 0 ? `${amount / 1000} B` : `${amount} mB`;
    return String(amount);
  }

  // ------------------------------------------------------------------ text formatting (§ codes)

  const MC_COLORS = {
    0: '#000000', 1: '#0000aa', 2: '#00aa00', 3: '#00aaaa', 4: '#aa0000', 5: '#aa00aa', 6: '#ffaa00', 7: '#aaaaaa',
    8: '#555555', 9: '#5555ff', a: '#55ff55', b: '#55ffff', c: '#ff5555', d: '#ff55ff', e: '#ffff55', f: '#ffffff',
  };

  function stripFormatting(text) {
    return String(text || '').replace(/§./g, '');
  }

  function esc(t) {
    return String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  }

  function mcText(text) {
    const parts = String(text || '').split('§');
    let html = esc(parts[0]);
    let st = {};
    for (let i = 1; i < parts.length; i++) {
      const code = parts[i].charAt(0).toLowerCase();
      const rest = parts[i].slice(1);
      if (MC_COLORS[code]) st = { color: MC_COLORS[code] };
      else if (code === 'l') st.bold = true;
      else if (code === 'o') st.italic = true;
      else if (code === 'n') st.under = true;
      else if (code === 'm') st.strike = true;
      else if (code === 'k') st.obf = true;
      else if (code === 'r') st = {};
      if (!rest) continue;
      const css = [];
      if (st.color) css.push(`color:${st.color}`);
      if (st.bold) css.push('font-weight:700');
      if (st.italic) css.push('font-style:italic');
      const deco = [st.under && 'underline', st.strike && 'line-through'].filter(Boolean).join(' ');
      if (deco) css.push(`text-decoration:${deco}`);
      const shown = st.obf ? rest.replace(/\S/g, '?') : rest;
      html += css.length ? `<span style="${css.join(';')}">${esc(shown)}</span>` : esc(shown);
    }
    return html;
  }

  // ------------------------------------------------------------------ animation helpers

  function animate(el, frames, opts) {
    if (!el || reducedMotion.matches || !el.animate) return null;
    return el.animate(frames, { duration: 140, easing: 'cubic-bezier(.2,.7,.3,1)', ...opts });
  }

  function slideIn(el, dir) {
    if (!dir) return;
    if (dir === 'fade') return animate(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 120 });
    const dx = (dir === 'next' ? 1 : -1) * 18;
    return animate(el, [{ opacity: 0, transform: `translateX(${dx}px)` }, { opacity: 1, transform: 'none' }]);
  }

  function restartClass(el, cls, on = true) {
    el.classList.remove(cls);
    if (!on || reducedMotion.matches) return;
    void el.offsetWidth; // restart CSS animations
    el.classList.add(cls);
  }

  function shake(el) {
    animate(el, [
      { transform: 'translateX(0)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' },
      { transform: 'translateX(-2px)' }, { transform: 'translateX(0)' },
    ], { duration: 260, easing: 'linear' });
  }

  // ------------------------------------------------------------------ search

  function tokenize(text) {
    const out = [];
    const re = /(-?)([@#$&]?)(?:"([^"]*)"|(\S+))/g;
    let m;
    while ((m = re.exec(text))) out.push({ neg: m[1] === '-', kind: m[2], value: (m[3] ?? m[4]).toLowerCase() });
    return out;
  }

  function matches(id, tokens) {
    const s = state.search[id];
    for (const t of tokens) {
      if (!t.value) continue;
      let field;
      switch (t.kind) {
        case '@': field = s.mod; break;
        case '#': field = s.tags; break;
        case '$': field = s.tooltip; break;
        case '&': field = s.id; break;
        default: field = s.name;
      }
      if (field.includes(t.value) === t.neg) return false;
    }
    return true;
  }

  function applySearch() {
    const text = $('search').value.trim();
    const groups = text.split('|').map((g) => tokenize(g)).filter((g) => g.length);
    state.filtered = groups.length
      ? state.listed.filter((id) => groups.some((g) => matches(id, g)))
      : state.listed.slice();
    state.listPage = 0;
    const none = state.filtered.length === 0 && text !== '';
    if (none && !$('search').classList.contains('no-results')) shake($('search'));
    $('search').classList.toggle('no-results', none);
    renderGrid();
    try { localStorage.setItem('browserjei.search', $('search').value); } catch (e) { /* ignore */ }
  }

  // ------------------------------------------------------------------ item list

  function gridCapacity(grid) {
    const slot = 18 * UI;
    const cols = Math.max(1, Math.floor((grid.clientWidth + 0.5) / slot));
    const rows = Math.max(1, Math.floor((grid.clientHeight + 0.5) / slot));
    return cols * rows;
  }

  function renderGrid(anim) {
    const grid = $('grid');
    const per = gridCapacity(grid);
    const pages = Math.max(1, Math.ceil(state.filtered.length / per));
    state.listPage = ((state.listPage % pages) + pages) % pages;
    const start = state.listPage * per;
    const frag = document.createDocumentFragment();
    for (const id of state.filtered.slice(start, start + per)) {
      const cell = document.createElement('div');
      cell.className = 'cell';
      cell.dataset.ing = id;
      cell.style.setProperty('--i', frag.childNodes.length);
      cell.appendChild(iconEl(id));
      frag.appendChild(cell);
    }
    grid.replaceChildren(frag);
    $('list-page').textContent = `${state.listPage + 1} / ${pages}`;
    restartClass(grid, 'stagger', !!anim);
  }

  // ------------------------------------------------------------------ bookmarks

  function recipeOutput(recipe) {
    for (const slot of recipe.s) if (slot.r === 'out' && slot.i.length) return slot.i[0][0];
    for (const slot of recipe.s) if (slot.i.length) return slot.i[0][0];
    return null;
  }

  function sameBookmark(a, b) {
    if (a.kind !== b.kind) return false;
    return a.kind === 'item' ? a.ing === b.ing : a.cat === b.cat && a.r === b.r;
  }

  function findBookmark(bm) {
    return state.bookmarks.findIndex((b) => sameBookmark(b, bm));
  }

  function saveBookmarks() {
    const out = state.bookmarks.map((b) => {
      if (b.kind === 'item') return { k: 'i', id: state.ingredients[b.ing].id, n: b.ing };
      const recipe = state.recipes[b.cat][b.r];
      return { k: 'r', c: state.categories[b.cat].uid, r: b.r, rid: recipe.id || null };
    });
    try { localStorage.setItem(BOOKMARK_KEY, JSON.stringify(out)); } catch (e) { /* ignore */ }
  }

  function loadBookmarks() {
    let raw = [];
    try { raw = JSON.parse(localStorage.getItem(BOOKMARK_KEY) || '[]'); } catch (e) { raw = []; }
    const out = [];
    for (const b of Array.isArray(raw) ? raw : []) {
      if (b.k === 'i') {
        let ing = Number(b.n);
        if (!(state.ingredients[ing] && state.ingredients[ing].id === b.id)) ing = state.byStringId.get(b.id);
        if (ing != null) out.push({ kind: 'item', ing });
      } else if (b.k === 'r') {
        const cat = state.catByUid.get(b.c);
        if (cat == null) continue;
        const list = state.recipes[cat];
        let r = Number(b.r);
        if (b.rid && !(list[r] && list[r].id === b.rid)) r = list.findIndex((x) => x.id === b.rid);
        if (r >= 0 && list[r]) out.push({ kind: 'recipe', cat, r });
      }
    }
    state.bookmarks = out.filter((b, i) => out.findIndex((x) => sameBookmark(x, b)) === i);
  }

  function toggleBookmark(bm, sourceEl) {
    const i = findBookmark(bm);
    if (i >= 0) {
      const cell = document.querySelector(`#bm-grid [data-bm="${i}"]`);
      state.bookmarks.splice(i, 1);
      saveBookmarks();
      const done = () => { renderBookmarks(); refreshBookmarkButtons(); };
      const a = cell && animate(cell, [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(.3)', opacity: 0 }], { duration: 120, easing: 'ease-in' });
      if (a) a.onfinish = done; else done();
      return false;
    }
    state.bookmarks.push(bm);
    saveBookmarks();
    // Show the new bookmark, like JEI does when you add one.
    state.bmPage = Infinity;
    renderBookmarks();
    refreshBookmarkButtons();
    const cell = document.querySelector(`#bm-grid [data-bm="${state.bookmarks.length - 1}"]`);
    if (cell) {
      flyTo(sourceEl, cell, bm.kind === 'item' ? bm.ing : recipeOutput(state.recipes[bm.cat][bm.r]));
      animate(cell, [{ transform: 'scale(.4)' }, { transform: 'scale(1.18)', offset: 0.7 }, { transform: 'scale(1)' }], { duration: 260, delay: 160, fill: 'backwards' });
    }
    return true;
  }

  function flyTo(fromEl, toEl, ingId) {
    if (!fromEl || ingId == null || reducedMotion.matches) return;
    const a = fromEl.getBoundingClientRect();
    const b = toEl.getBoundingClientRect();
    if (!a.width || !b.width) return;
    const size = 16 * UI;
    const ghost = iconEl(ingId, size);
    ghost.classList.add('fly');
    ghost.style.width = ghost.style.height = `${size}px`;
    ghost.style.left = `${a.left + (a.width - size) / 2}px`;
    ghost.style.top = `${a.top + (a.height - size) / 2}px`;
    document.body.appendChild(ghost);
    const dx = b.left + (b.width - size) / 2 - (a.left + (a.width - size) / 2);
    const dy = b.top + (b.height - size) / 2 - (a.top + (a.height - size) / 2);
    const anim = ghost.animate([
      { transform: 'translate(0,0) scale(1)', opacity: 1 },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 30}px) scale(1.25)`, opacity: 1, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(1)`, opacity: 0.6 },
    ], { duration: 320, easing: 'cubic-bezier(.4,.1,.3,1)' });
    anim.onfinish = () => ghost.remove();
  }

  function renderBookmarks(anim) {
    const grid = $('bm-grid');
    const has = state.bookmarks.length > 0;
    $('bm-empty').hidden = has;
    grid.hidden = !has;
    if (!has) {
      grid.replaceChildren();
      $('bm-page').textContent = '';
      return;
    }
    const per = gridCapacity(grid);
    const pages = Math.max(1, Math.ceil(state.bookmarks.length / per));
    state.bmPage = Math.min(Math.max(0, state.bmPage), pages - 1);
    if (!Number.isFinite(state.bmPage)) state.bmPage = pages - 1;
    const start = state.bmPage * per;
    const frag = document.createDocumentFragment();
    state.bookmarks.slice(start, start + per).forEach((bm, k) => {
      const cell = document.createElement('div');
      cell.className = 'cell';
      cell.dataset.bm = start + k;
      cell.style.setProperty('--i', k);
      if (bm.kind === 'item') {
        cell.dataset.ing = bm.ing;
        cell.appendChild(iconEl(bm.ing));
      } else {
        const recipe = state.recipes[bm.cat][bm.r];
        const out = recipeOutput(recipe);
        cell.classList.add('bm-recipe');
        if (out != null) { cell.dataset.ing = out; cell.appendChild(iconEl(out)); }
        const cat = state.categories[bm.cat];
        if (cat.icon) {
          const badge = document.createElement('img');
          badge.className = 'badge';
          badge.src = DATA + cat.icon;
          badge.alt = '';
          cell.appendChild(badge);
        }
      }
      frag.appendChild(cell);
    });
    grid.replaceChildren(frag);
    $('bm-page').textContent = pages > 1 ? `${state.bmPage + 1} / ${pages} · ${state.bookmarks.length} bookmarks` : `${state.bookmarks.length} bookmark${state.bookmarks.length === 1 ? '' : 's'}`;
    restartClass(grid, 'stagger', !!anim);
  }

  function refreshBookmarkButtons() {
    for (const el of document.querySelectorAll('#recipe-list .recipe')) {
      const on = findBookmark({ kind: 'recipe', cat: el._cat, r: el._r }) >= 0;
      el.classList.toggle('bookmarked', on);
    }
  }

  function showBookmarkedRecipes() {
    const refs = state.bookmarks.filter((b) => b.kind === 'recipe').map((b) => [b.cat, b.r]);
    if (!refs.length) {
      shake($('bm-title'));
      return;
    }
    setView({ mode: 'bookmarks', focus: null, tabs: groupByCategory(refs), tab: 0, page: 0 }, true);
  }

  function hoveredBookmarkTarget() {
    // What "A" acts on: a bookmark (remove), a recipe (toggle), or an ingredient (toggle).
    const el = state.hoverEl;
    if (el && el.dataset.bm != null) return { remove: Number(el.dataset.bm), el };
    // An item under the mouse wins, even inside a recipe, like JEI.
    if (state.hovered != null) return { bm: { kind: 'item', ing: state.hovered }, el };
    if (state.hoverRecipe) {
      const r = state.hoverRecipe;
      return { bm: { kind: 'recipe', cat: r._cat, r: r._r }, el: r };
    }
    return null;
  }

  // ------------------------------------------------------------------ recipe views

  function groupByCategory(refs) {
    const byCat = new Map();
    for (const [c, r] of refs) push(byCat, c, r);
    return [...byCat.keys()].sort((a, b) => a - b).map((c) => ({ cat: c, list: byCat.get(c) }));
  }

  function showRecipes(id, mode, remember = true) {
    let tabs;
    if (mode === 'uses') {
      const refs = (state.usedBy.get(id) || []).slice();
      const catalystCats = new Set(state.catalystOf.get(id) || []);
      tabs = groupByCategory(refs.filter(([c]) => !catalystCats.has(c)));
      for (const c of catalystCats) tabs.push({ cat: c, list: state.recipes[c].map((_, i) => i) });
      tabs.sort((a, b) => (catalystCats.has(b.cat) - catalystCats.has(a.cat)) || a.cat - b.cat);
    } else {
      tabs = groupByCategory(state.producedBy.get(id) || []);
    }
    if (!tabs.length) {
      flashNoRecipes(mode);
      return;
    }
    setView({ mode, focus: id, tabs, tab: 0, page: 0 }, remember);
  }

  function showSingleRecipe(cat, r) {
    const out = recipeOutput(state.recipes[cat][r]);
    setView({ mode: 'recipes', focus: out, tabs: [{ cat, list: [r] }], tab: 0, page: 0 }, true);
  }

  function showCategory(c, remember = true) {
    setView({ mode: 'category', focus: null, tabs: [{ cat: c, list: state.recipes[c].map((_, i) => i) }], tab: 0, page: 0 }, remember);
  }

  function setView(view, remember) {
    const opening = !state.view;
    if (remember && state.view) state.history.push(state.view);
    if (state.history.length > 100) state.history.shift();
    state.view = view;
    updateHash();
    renderRecipes('fade');
    if (opening) animate($('recipe-gui'), [{ transform: 'scale(.97)', opacity: 0.6 }, { transform: 'none', opacity: 1 }], { duration: 160 });
  }

  function back() {
    if (!state.history.length) return;
    state.view = state.history.pop();
    updateHash();
    renderRecipes('prev');
  }

  function flashNoRecipes(mode) {
    const t = $('page-title');
    const old = t.textContent;
    t.textContent = mode === 'uses' ? 'No uses found' : 'No recipes found';
    t.classList.add('warn');
    shake(t);
    setTimeout(() => {
      t.classList.remove('warn');
      if (t.textContent.startsWith('No ')) t.textContent = old;
    }, 1200);
  }

  function perPage(tab) {
    const list = $('recipe-list');
    const listTop = list.getBoundingClientRect().top;
    const avail = window.innerHeight - listTop - 28;
    let maxH = 0;
    for (const r of tab.list.slice(0, 50)) maxH = Math.max(maxH, state.recipes[tab.cat][r].h);
    return Math.max(1, Math.floor(avail / (maxH * UI + 18)));
  }

  function renderRecipes(anim) {
    const view = state.view;
    const has = !!view;
    if (!has && $('empty').hidden) restartClass($('empty'), 'stagger');
    $('empty').hidden = has;
    $('recipe-gui').classList.toggle('has-recipes', has);
    for (const b of document.querySelectorAll('[data-act^="cat-"],[data-act^="page-"]')) b.disabled = !has;
    if (!has) {
      $('tabs').replaceChildren();
      $('recipe-list').replaceChildren();
      $('cat-title').textContent = 'BrowserJEI';
      $('page-title').textContent = '';
      $('catalysts').hidden = true;
      return;
    }

    // Tabs
    const tabs = document.createDocumentFragment();
    view.tabs.forEach((t, i) => {
      const cat = state.categories[t.cat];
      const el = document.createElement('div');
      el.className = 'tab' + (i === view.tab ? ' active' : '');
      el.dataset.tab = i;
      el.style.setProperty('--i', i);
      el.dataset.tip = `${cat.title}\n${(state.manifest.mods || {})[cat.m] || cat.m}`;
      if (cat.icon) {
        const img = document.createElement('img');
        img.src = DATA + cat.icon;
        img.alt = cat.title;
        el.appendChild(img);
      } else {
        el.textContent = cat.title.slice(0, 2);
      }
      tabs.appendChild(el);
    });
    $('tabs').replaceChildren(tabs);
    restartClass($('tabs'), 'stagger', anim === 'fade');
    const activeTab = $('tabs').children[view.tab];
    if (activeTab && activeTab.scrollIntoView) activeTab.scrollIntoView({ block: 'nearest', inline: 'nearest' });

    const tab = view.tabs[view.tab];
    const cat = state.categories[tab.cat];
    if (anim) restartClass($('cat-title'), 'tick');
    $('cat-title').textContent = view.mode === 'bookmarks' ? `★ ${cat.title}` : cat.title;

    // Catalysts
    const cats = $('catalysts');
    cats.replaceChildren();
    for (const id of cat.catalysts || []) {
      const cell = document.createElement('div');
      cell.className = 'cat-cell';
      cell.dataset.ing = id;
      cell.style.setProperty('--i', cats.childNodes.length);
      cell.appendChild(iconEl(id));
      cats.appendChild(cell);
    }
    cats.hidden = !(cat.catalysts || []).length;

    // Recipes on this page
    $('recipe-list').replaceChildren();
    const per = perPage(tab);
    const pages = Math.max(1, Math.ceil(tab.list.length / per));
    view.page = Math.min(Math.max(0, view.page), pages - 1);
    const pt = `${view.page + 1} / ${pages}`;
    if ($('page-title').textContent !== pt) restartClass($('page-title'), 'tick', !!anim);
    $('page-title').textContent = pt;
    const frag = document.createDocumentFragment();
    for (const r of tab.list.slice(view.page * per, view.page * per + per)) {
      const el = recipeEl(tab.cat, r);
      el.style.setProperty('--i', frag.childNodes.length);
      frag.appendChild(el);
    }
    $('recipe-list').replaceChildren(frag);
    state.hoverRecipe = null;
    updateCycling();
    refreshBookmarkButtons();
    if (anim === 'fade') restartClass($('recipe-list'), 'stagger');
    else { $('recipe-list').classList.remove('stagger'); slideIn($('recipe-list'), anim); }
    restartClass(cats, 'stagger', anim === 'fade');
  }

  function recipeEl(c, r) {
    const recipe = state.recipes[c][r];
    const el = document.createElement('div');
    el.className = 'recipe';
    el._cat = c;
    el._r = r;
    el.style.width = `${recipe.w * UI}px`;
    el.style.height = `${recipe.h * UI}px`;
    const bg = document.createElement('img');
    bg.className = 'bg';
    bg.src = `${DATA}images/bg/${recipe.bg}.png`;
    bg.alt = '';
    el.appendChild(bg);

    for (const slot of recipe.s) {
      if (slot.x < 0 || (!slot.i.length && !slot.f)) continue;
      const s = document.createElement('div');
      s.className = 'slot' + (slot.f ? ' frame' : '');
      s.style.left = `${slot.x * UI}px`;
      s.style.top = `${slot.y * UI}px`;
      s.style.width = `${slot.w * UI}px`;
      s.style.height = `${slot.h * UI}px`;
      s._slot = slot;
      s._recipe = recipe;
      const ico = document.createElement('div');
      ico.className = 'ico';
      s.appendChild(ico);
      const amt = document.createElement('div');
      amt.className = 'amount';
      s.appendChild(amt);
      el.appendChild(s);
    }

    const btn = document.createElement('button');
    btn.className = 'bm-btn';
    btn.dataset.act = 'bm-recipe';
    btn.dataset.tip = 'Bookmark this recipe\nor press A over an empty part of it';
    btn.textContent = '★';
    el.appendChild(btn);
    return el;
  }

  function preferredOption(slot) {
    // When looking at a focused item, show it in the slots that accept it, like JEI does.
    const view = state.view;
    if (view && view.focus != null) {
      const k = slot.i.findIndex(([id]) => id === view.focus);
      const wanted = (view.mode === 'uses') ? slot.r !== 'out' : slot.r === 'out';
      if (k >= 0 && wanted) return slot.i[k];
    }
    return slot.i[state.tick % slot.i.length];
  }

  function updateCycling() {
    for (const s of document.querySelectorAll('#recipe-list .slot')) {
      if (!s._slot.i.length) { s.removeAttribute('data-ing'); s.firstChild.style.backgroundImage = 'none'; continue; }
      const [id, amount] = preferredOption(s._slot);
      s.dataset.ing = id;
      s.dataset.amount = amount;
      iconStyle(s.firstChild, id, s._slot.w * UI);
      const ing = state.ingredients[id];
      s.lastChild.textContent = ing.t === 'item' && amount > 1 ? String(amount) : '';
    }
    // Keep the tooltip in step with a cycling slot under the mouse.
    if (state.hoverEl && state.hoverEl._slot && !$('tooltip').hidden) {
      state.hovered = Number(state.hoverEl.dataset.ing);
      showTooltip(state.hoverEl, state.mouse.x, state.mouse.y);
    }
  }

  // ------------------------------------------------------------------ tooltip

  function showTooltip(target, x, y) {
    const tip = $('tooltip');
    let html = '';
    if (target.dataset.ing != null) {
      const id = Number(target.dataset.ing);
      const ing = state.ingredients[id];
      html += `<div class="name">${mcText(ing.n)}</div>`;
      const showTags = state.ctrl && (ing.tags || []).length;
      for (const line of ing.tt || []) {
        if (showTags && /hold\s+ctrl/i.test(stripFormatting(line))) continue;
        html += `<div class="line">${mcText(line) || '&nbsp;'}</div>`;
      }
      if (showTags) for (const tag of ing.tags) html += `<div class="tagline">#${esc(tag)}</div>`;
      if (target.dataset.amount && ing.t === 'fluid') html += `<div class="line">${formatAmount(ing, Number(target.dataset.amount))}</div>`;
      const slot = target._slot;
      if (slot && slot.tag) html += `<div class="tag">Accepts any: #${esc(slot.tag)}</div>`;
      else if (slot && slot.i.length > 1) html += `<div class="tag">Accepts any of ${slot.i.length} ingredients</div>`;
      if (slot && slot.r === 'out' && target._recipe.id) html += `<div class="info">Recipe ID: ${esc(target._recipe.id)}</div>`;
      if (target.dataset.bm != null) {
        const bm = state.bookmarks[Number(target.dataset.bm)];
        if (bm && bm.kind === 'recipe') html += `<div class="tag">Bookmarked recipe: ${esc(state.categories[bm.cat].title)}</div>`;
      }
      html += `<div class="info">${esc(ing.id)}</div>`;
      html += `<div class="mod">${esc(ing.modName)}</div>`;
    } else if (target.dataset.tip) {
      const [title, mod] = target.dataset.tip.split('\n');
      html = `<div class="name">${esc(title)}</div>${mod ? `<div class="mod">${esc(mod)}</div>` : ''}`;
    } else {
      tip.hidden = true;
      return;
    }
    tip.innerHTML = html;
    const fresh = tip.hidden || state.tipTarget !== target;
    state.tipTarget = target;
    tip.hidden = false;
    if (fresh) restartClass(tip, 'pop');
    const r = tip.getBoundingClientRect();
    let left = x + 14;
    let top = y - 14;
    if (left + r.width > window.innerWidth - 4) left = x - r.width - 14;
    if (top + r.height > window.innerHeight - 4) top = window.innerHeight - r.height - 4;
    tip.style.left = `${Math.max(4, left)}px`;
    tip.style.top = `${Math.max(4, top)}px`;
  }

  // ------------------------------------------------------------------ sound

  let audio = null;
  function soundOn() {
    try { return localStorage.getItem('browserjei.sound') !== 'off'; } catch (e) { return true; }
  }
  function setSound(on) {
    try { localStorage.setItem('browserjei.sound', on ? 'on' : 'off'); } catch (e) { /* ignore */ }
    $('sound-btn').textContent = on ? 'Sound: On' : 'Sound: Off';
    if (on) click();
  }
  // A short synthesized UI click.
  function click() {
    if (!soundOn()) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const t = audio.currentTime;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(1100, t);
      osc.frequency.exponentialRampToValueAtTime(380, t + 0.045);
      gain.gain.setValueAtTime(0.05, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);
      osc.stop(t + 0.07);
    } catch (e) { /* no audio */ }
  }

  // ------------------------------------------------------------------ links (#recipes=id, #uses=id, #category=uid)

  function updateHash() {
    const v = state.view;
    let h = '';
    if (v && (v.mode === 'recipes' || v.mode === 'uses') && v.focus != null) {
      h = `#${v.mode}=${encodeURIComponent(state.ingredients[v.focus].id)}`;
    } else if (v && v.mode === 'category') {
      h = `#category=${encodeURIComponent(state.categories[v.tabs[0].cat].uid)}`;
    }
    state.hash = h;
    if (location.hash !== h) history.replaceState(null, '', h || location.pathname + location.search);
  }

  function openFromHash() {
    const m = /^#(recipes|uses|category)=(.+)$/.exec(location.hash);
    if (!m) return;
    const key = decodeURIComponent(m[2]);
    if (m[1] === 'category') {
      const c = state.catByUid.get(key);
      if (c != null) showCategory(c);
      return;
    }
    const id = state.byStringId.get(key);
    if (id != null) showRecipes(id, m[1]);
  }

  // ------------------------------------------------------------------ events

  function ingTarget(e) {
    return e.target.closest('[data-ing],[data-tip]');
  }

  function wire() {
    $('search').addEventListener('input', applySearch);
    // Right-click the search box to clear it, like JEI.
    $('search').addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (!$('search').value) return;
      $('search').value = '';
      applySearch();
      click();
    });

    const setCtrl = (on) => {
      if (state.ctrl === on) return;
      state.ctrl = on;
      if (state.hoverEl && !$('tooltip').hidden) showTooltip(state.hoverEl, state.mouse.x, state.mouse.y);
    };
    document.addEventListener('keydown', (e) => { if (e.key === 'Control' || e.key === 'Meta') setCtrl(true); });
    document.addEventListener('keyup', (e) => { if (e.key === 'Control' || e.key === 'Meta') setCtrl(false); });
    window.addEventListener('blur', () => setCtrl(false));

    window.addEventListener('hashchange', () => { if (location.hash !== state.hash) openFromHash(); });

    document.addEventListener('mousemove', (e) => {
      state.mouse = { x: e.clientX, y: e.clientY };
      const t = ingTarget(e);
      state.hoverEl = t;
      state.hoverRecipe = e.target.closest('.recipe');
      state.hovered = t && t.dataset.ing != null ? Number(t.dataset.ing) : null;
      if (t) showTooltip(t, e.clientX, e.clientY);
      else $('tooltip').hidden = true;
    });

    document.addEventListener('mouseleave', () => {
      state.hoverEl = null;
      state.hoverRecipe = null;
      state.hovered = null;
      $('tooltip').hidden = true;
    });

    document.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]');
      if (act) { if (!act.disabled) click(); return action(act.dataset.act, act, e); }
      const tab = e.target.closest('.tab');
      if (tab) click();
      if (tab) {
        const i = Number(tab.dataset.tab);
        if (i === state.view.tab) return;
        const dir = i > state.view.tab ? 'next' : 'prev';
        state.view.tab = i; state.view.page = 0;
        return renderRecipes(dir);
      }
      if (e.target.id === 'cat-title' && state.view) return showCategory(state.view.tabs[state.view.tab].cat);
      if (e.target.id === 'bm-title') return showBookmarkedRecipes();
      const bmCell = e.target.closest('[data-bm]');
      if (bmCell && !e.shiftKey) {
        const bm = state.bookmarks[Number(bmCell.dataset.bm)];
        if (bm && bm.kind === 'recipe') return showSingleRecipe(bm.cat, bm.r);
      }
      const t = e.target.closest('[data-ing]');
      if (t) showRecipes(Number(t.dataset.ing), e.shiftKey ? 'uses' : 'recipes');
    });

    document.addEventListener('contextmenu', (e) => {
      const t = e.target.closest('[data-ing]');
      if (!t) return;
      e.preventDefault();
      showRecipes(Number(t.dataset.ing), 'uses');
    });

    // Mouse back button goes back, like JEI.
    document.addEventListener('mouseup', (e) => {
      if (e.button === 3) { e.preventDefault(); back(); }
    });

    document.addEventListener('wheel', (e) => {
      const dir = Math.sign(e.deltaY);
      if (!dir) return;
      if (e.target.closest('.list-panel')) action(dir > 0 ? 'list-next' : 'list-prev');
      else if (e.target.closest('.bm-panel')) action(dir > 0 ? 'bm-next' : 'bm-prev');
      else if (e.target.closest('.recipe-gui') && state.view) action(dir > 0 ? 'page-next' : 'page-prev');
    }, { passive: true });

    document.addEventListener('keydown', (e) => {
      const typing = document.activeElement === $('search');
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        $('search').focus();
        $('search').select();
        return;
      }
      if (typing) {
        if (e.key === 'Escape' || e.key === 'Enter') $('search').blur();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (e.key === 'Backspace') { e.preventDefault(); back(); }
      else if (key === 'r' && state.hovered != null) showRecipes(state.hovered, 'recipes');
      else if (key === 'u' && state.hovered != null) showRecipes(state.hovered, 'uses');
      else if (key === 'a') {
        const target = hoveredBookmarkTarget();
        if (!target) return;
        if (target.remove != null) toggleBookmark(state.bookmarks[target.remove], target.el);
        else toggleBookmark(target.bm, target.el);
        $('tooltip').hidden = true;
      } else if (e.key === 'Escape' && state.view) {
        const close = () => { state.view = null; state.history = []; updateHash(); renderRecipes(); };
        const a = animate($('recipe-list'), [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.96)' }], { duration: 110, easing: 'ease-in' });
        if (a) a.onfinish = close; else close();
      }
    });

    let resizeTimer;
    let lastDpr = window.devicePixelRatio;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (window.devicePixelRatio !== lastDpr) { lastDpr = window.devicePixelRatio; applyScale(); }
        renderGrid(); renderBookmarks(); if (state.view) renderRecipes();
      }, 100);
    });

    setInterval(() => { state.tick++; updateCycling(); }, CYCLE_MS);
  }

  function action(act, el) {
    const v = state.view;
    switch (act) {
      case 'list-prev': state.listPage--; renderGrid('prev'); break;
      case 'list-next': state.listPage++; renderGrid('next'); break;
      case 'bm-prev': state.bmPage = state.bmPage > 0 ? state.bmPage - 1 : Infinity; renderBookmarks('prev'); break;
      case 'bm-next': state.bmPage = bmPageWrap(); renderBookmarks('next'); break;
      case 'cat-prev': if (v && v.tabs.length > 1) { v.tab = (v.tab - 1 + v.tabs.length) % v.tabs.length; v.page = 0; renderRecipes('prev'); } break;
      case 'cat-next': if (v && v.tabs.length > 1) { v.tab = (v.tab + 1) % v.tabs.length; v.page = 0; renderRecipes('next'); } break;
      case 'page-prev': if (v) { const p = v.page; v.page = v.page > 0 ? v.page - 1 : Infinity; renderRecipes(p === v.page ? null : 'prev'); } break;
      case 'page-next': if (v) { const p = v.page; v.page = pageWrap(v); renderRecipes(p === v.page ? null : 'next'); } break;
      case 'bm-recipe': {
        const r = el.closest('.recipe');
        if (r) toggleBookmark({ kind: 'recipe', cat: r._cat, r: r._r }, r);
        break;
      }
      case 'scale': cycleScale(); break;
      case 'sound': setSound(!soundOn()); break;
      default: break;
    }
  }

  function pageWrap(v) {
    const tab = v.tabs[v.tab];
    const pages = Math.ceil(tab.list.length / perPage(tab));
    return v.page + 1 >= pages ? 0 : v.page + 1;
  }

  function bmPageWrap() {
    const pages = Math.max(1, Math.ceil(state.bookmarks.length / gridCapacity($('bm-grid'))));
    return state.bmPage + 1 >= pages ? 0 : state.bmPage + 1;
  }

  // ------------------------------------------------------------------ start

  applyScale();
  load().then(() => {
    $('app').hidden = false;
    restartClass($('app'), 'intro');
    const ld = $('loading');
    const fade = animate(ld, [{ opacity: 1 }, { opacity: 0 }], { duration: 350, easing: 'ease-in', fill: 'forwards' });
    if (fade) fade.onfinish = () => { ld.hidden = true; }; else ld.hidden = true;
    $('sample-banner').hidden = !state.manifest.sample;
    const c = state.manifest.counts || {};
    $('footer').textContent = `${state.listed.length.toLocaleString()} items · ${(c.recipes || 0).toLocaleString()} recipes`;
    $('footer').title = `Exported ${String(state.manifest.exportedAt).slice(0, 10)}`;
    try { $('search').value = localStorage.getItem('browserjei.search') || ''; } catch (e) { /* ignore */ }
    loadBookmarks();
    wire();
    applySearch();
    renderBookmarks();
    renderRecipes();
    $('sound-btn').textContent = soundOn() ? 'Sound: On' : 'Sound: Off';
    openFromHash();
  }).catch((err) => {
    console.error(err);
    loader.log(`Error: ${err.message}`);
    $('loading-text').textContent = `Could not load data: ${err.message}. Is there an export in site/data?`;
  });
})();

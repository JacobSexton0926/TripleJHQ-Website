/* BrowserJEI: a static, JEI-style recipe viewer. Data format: docs/EXPORT_FORMAT.md */
(() => {
  'use strict';

  const DATA = 'data/';
  const UI = 2; // CSS pixels per GUI pixel; must match --ui in style.css
  const CYCLE_MS = 1000;

  const $ = (id) => document.getElementById(id);
  const state = {
    manifest: null,
    ingredients: [],
    categories: [],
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
  };

  // ------------------------------------------------------------------ loading

  async function getJson(path) {
    const res = await fetch(DATA + path);
    if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
    return res.json();
  }

  function progress(done, total, text) {
    $('loading-bar').style.width = `${Math.round((done / Math.max(1, total)) * 100)}%`;
    $('loading-text').textContent = text;
  }

  async function load() {
    progress(0, 1, 'Reading manifest');
    state.manifest = await getJson('manifest.json');
    progress(0, 1, 'Reading items');
    state.ingredients = await getJson('ingredients.json');
    state.categories = await getJson('categories.json');

    const total = state.categories.length;
    let done = 0;
    const queue = state.categories.map((c, i) => [c, i]);
    const worker = async () => {
      while (queue.length) {
        const [cat, i] = queue.shift();
        state.recipes[i] = await getJson(cat.recipes);
        done++;
        progress(done, total, `Recipes: ${cat.title}`);
      }
    };
    await Promise.all(Array.from({ length: 6 }, worker));
    buildIndexes();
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
      state.search[id] = {
        name: ing.n.toLowerCase(),
        mod: `${ing.m} ${modName}`.toLowerCase(),
        tags: (ing.tags || []).join(' ').toLowerCase(),
        tooltip: (ing.tt || []).join(' ').toLowerCase(),
        id: ing.id.toLowerCase(),
      };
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
      for (const id of cat.catalysts || []) push(state.catalystOf, id, c);
    });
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
    $('search').classList.toggle('no-results', state.filtered.length === 0 && text !== '');
    renderGrid();
    try { localStorage.setItem('browserjei.search', $('search').value); } catch (e) { /* ignore */ }
  }

  // ------------------------------------------------------------------ item list

  function gridCapacity() {
    const grid = $('grid');
    const slot = 18 * UI;
    const cols = Math.max(1, Math.floor(grid.clientWidth / slot));
    const rows = Math.max(1, Math.floor(grid.clientHeight / slot));
    return cols * rows;
  }

  function renderGrid() {
    const grid = $('grid');
    const per = gridCapacity();
    const pages = Math.max(1, Math.ceil(state.filtered.length / per));
    state.listPage = Math.min(Math.max(0, state.listPage), pages - 1);
    const start = state.listPage * per;
    const frag = document.createDocumentFragment();
    for (const id of state.filtered.slice(start, start + per)) {
      const cell = document.createElement('div');
      cell.className = 'cell';
      cell.dataset.ing = id;
      cell.appendChild(iconEl(id));
      frag.appendChild(cell);
    }
    grid.replaceChildren(frag);
    $('list-page').textContent = `${state.listPage + 1} / ${pages}`;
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

  function showCategory(c, remember = true) {
    setView({ mode: 'category', focus: null, tabs: [{ cat: c, list: state.recipes[c].map((_, i) => i) }], tab: 0, page: 0 }, remember);
  }

  function setView(view, remember) {
    if (remember && state.view) state.history.push(state.view);
    if (state.history.length > 100) state.history.shift();
    state.view = view;
    renderRecipes();
  }

  function back() {
    if (!state.history.length) return;
    state.view = state.history.pop();
    renderRecipes();
  }

  function flashNoRecipes(mode) {
    const t = $('page-title');
    const old = t.textContent;
    t.textContent = mode === 'uses' ? 'No uses found' : 'No recipes found';
    setTimeout(() => { if (t.textContent.startsWith('No ')) t.textContent = old; }, 1200);
  }

  function perPage(tab) {
    const list = $('recipe-list');
    const gui = $('recipe-gui');
    const listTop = list.getBoundingClientRect().top;
    const avail = window.innerHeight - listTop - 28;
    let maxH = 0;
    for (const r of tab.list.slice(0, 50)) maxH = Math.max(maxH, state.recipes[tab.cat][r].h);
    return Math.max(1, Math.floor(avail / (maxH * UI + 18)));
  }

  function renderRecipes() {
    const view = state.view;
    const has = !!view;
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

    const tab = view.tabs[view.tab];
    const cat = state.categories[tab.cat];
    $('cat-title').textContent = cat.title;

    // Catalysts
    const cats = $('catalysts');
    cats.replaceChildren();
    for (const id of cat.catalysts || []) {
      const cell = document.createElement('div');
      cell.className = 'cat-cell';
      cell.dataset.ing = id;
      cell.appendChild(iconEl(id));
      cats.appendChild(cell);
    }
    cats.hidden = !(cat.catalysts || []).length;

    // Recipes on this page
    $('recipe-list').replaceChildren();
    const per = perPage(tab);
    const pages = Math.max(1, Math.ceil(tab.list.length / per));
    view.page = Math.min(Math.max(0, view.page), pages - 1);
    $('page-title').textContent = `${view.page + 1} / ${pages}`;
    const frag = document.createDocumentFragment();
    for (const r of tab.list.slice(view.page * per, view.page * per + per)) {
      frag.appendChild(recipeEl(state.recipes[tab.cat][r]));
    }
    $('recipe-list').replaceChildren(frag);
    updateCycling();
  }

  function recipeEl(recipe) {
    const el = document.createElement('div');
    el.className = 'recipe';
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
  }

  // ------------------------------------------------------------------ tooltip

  function showTooltip(target, x, y) {
    const tip = $('tooltip');
    let html = '';
    if (target.dataset.ing != null) {
      const id = Number(target.dataset.ing);
      const ing = state.ingredients[id];
      const esc = (t) => t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
      html += `<div class="name">${esc(ing.n)}</div>`;
      for (const line of ing.tt || []) html += `<div class="line">${esc(line) || '&nbsp;'}</div>`;
      if (target.dataset.amount && ing.t === 'fluid') html += `<div class="line">${formatAmount(ing, Number(target.dataset.amount))}</div>`;
      const slot = target._slot;
      if (slot && slot.tag) html += `<div class="tag">Accepts any: #${esc(slot.tag)}</div>`;
      else if (slot && slot.i.length > 1) html += `<div class="tag">Accepts any of ${slot.i.length} ingredients</div>`;
      if (slot && slot.r === 'out' && target._recipe.id) html += `<div class="info">Recipe ID: ${esc(target._recipe.id)}</div>`;
      html += `<div class="info">${esc(ing.id)}</div>`;
      html += `<div class="mod">${esc(ing.modName)}</div>`;
    } else if (target.dataset.tip) {
      const [title, mod] = target.dataset.tip.split('\n');
      html = `<div class="name">${title}</div><div class="mod">${mod}</div>`;
    } else {
      tip.hidden = true;
      return;
    }
    tip.innerHTML = html;
    tip.hidden = false;
    const r = tip.getBoundingClientRect();
    let left = x + 14;
    let top = y - 14;
    if (left + r.width > window.innerWidth - 4) left = x - r.width - 14;
    if (top + r.height > window.innerHeight - 4) top = window.innerHeight - r.height - 4;
    tip.style.left = `${Math.max(4, left)}px`;
    tip.style.top = `${Math.max(4, top)}px`;
  }

  // ------------------------------------------------------------------ events

  function ingTarget(e) {
    return e.target.closest('[data-ing],[data-tip]');
  }

  function wire() {
    $('search').addEventListener('input', applySearch);

    document.addEventListener('mousemove', (e) => {
      const t = ingTarget(e);
      state.hovered = t && t.dataset.ing != null ? Number(t.dataset.ing) : null;
      if (t) showTooltip(t, e.clientX, e.clientY);
      else $('tooltip').hidden = true;
    });

    document.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]');
      if (act) return action(act.dataset.act);
      const tab = e.target.closest('.tab');
      if (tab) { state.view.tab = Number(tab.dataset.tab); state.view.page = 0; return renderRecipes(); }
      if (e.target.id === 'cat-title' && state.view) return showCategory(state.view.tabs[state.view.tab].cat);
      const t = e.target.closest('[data-ing]');
      if (t) showRecipes(Number(t.dataset.ing), e.shiftKey ? 'uses' : 'recipes');
    });

    document.addEventListener('contextmenu', (e) => {
      const t = e.target.closest('[data-ing]');
      if (!t) return;
      e.preventDefault();
      showRecipes(Number(t.dataset.ing), 'uses');
    });

    document.addEventListener('wheel', (e) => {
      const dir = Math.sign(e.deltaY);
      if (!dir) return;
      if (e.target.closest('.list-panel')) action(dir > 0 ? 'list-next' : 'list-prev');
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
        if (e.key === 'Escape') $('search').blur();
        return;
      }
      if (e.key === 'Backspace') { e.preventDefault(); back(); }
      else if ((e.key === 'r' || e.key === 'R') && state.hovered != null) showRecipes(state.hovered, 'recipes');
      else if ((e.key === 'u' || e.key === 'U') && state.hovered != null) showRecipes(state.hovered, 'uses');
      else if (e.key === 'Escape') { state.view = null; state.history = []; renderRecipes(); }
    });

    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => { renderGrid(); if (state.view) renderRecipes(); }, 100);
    });

    setInterval(() => { state.tick++; updateCycling(); }, CYCLE_MS);
  }

  function action(act) {
    const v = state.view;
    switch (act) {
      case 'list-prev': state.listPage--; renderGrid(); break;
      case 'list-next': state.listPage++; renderGrid(); break;
      case 'cat-prev': if (v) { v.tab = (v.tab - 1 + v.tabs.length) % v.tabs.length; v.page = 0; renderRecipes(); } break;
      case 'cat-next': if (v) { v.tab = (v.tab + 1) % v.tabs.length; v.page = 0; renderRecipes(); } break;
      case 'page-prev': if (v) { v.page = v.page > 0 ? v.page - 1 : Infinity; renderRecipes(); } break;
      case 'page-next': if (v) { v.page = pageWrap(v); renderRecipes(); } break;
      default: break;
    }
  }

  function pageWrap(v) {
    const tab = v.tabs[v.tab];
    const pages = Math.ceil(tab.list.length / perPage(tab));
    return v.page + 1 >= pages ? 0 : v.page + 1;
  }

  // ------------------------------------------------------------------ start

  load().then(() => {
    $('loading').hidden = true;
    $('app').hidden = false;
    $('sample-banner').hidden = !state.manifest.sample;
    const c = state.manifest.counts || {};
    $('footer').textContent = `${state.listed.length.toLocaleString()} items · ${(c.recipes || 0).toLocaleString()} recipes · exported ${String(state.manifest.exportedAt).slice(0, 10)}`;
    try { $('search').value = localStorage.getItem('browserjei.search') || ''; } catch (e) { /* ignore */ }
    wire();
    applySearch();
    renderRecipes();
  }).catch((err) => {
    console.error(err);
    $('loading-text').textContent = `Could not load data: ${err.message}. Is there an export in site/data?`;
  });
})();

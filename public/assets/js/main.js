// TripleJ HQ — site behaviour and motion
(function () {
  'use strict';
  var root = document.documentElement;
  var mq = function (q) { return window.matchMedia && window.matchMedia(q).matches; };
  var reduce = mq('(prefers-reduced-motion: reduce)');
  var fine = mq('(hover: hover) and (pointer: fine)');
  var G = window.gsap, ST = window.ScrollTrigger, Split = window.SplitText;
  var animate = !reduce && !!(G && ST && Split);
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  function store(k, v) {
    try {
      if (v === undefined) return sessionStorage.getItem(k);
      if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v);
    } catch (e) { return null; }
  }

  // ---------- basics (always) ----------
  var yr = $('#yr');
  if (yr) yr.textContent = new Date().getFullYear();

  var menuBtn = $('.menu-btn'), nav = $('#site-nav');
  if (menuBtn && nav) {
    menuBtn.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    nav.addEventListener('click', function (e) {
      if (e.target.closest('a')) { nav.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); }
    });
  }

  var form = $('#contact-form'), note = $('#form-note');
  if (form && note) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (form.action.indexOf('YOUR_FORM_ID') !== -1) {
        note.textContent = 'Form not connected yet. Set your form endpoint in the form action.';
        return;
      }
      note.textContent = 'Sending…';
      fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } })
        .then(function (r) {
          if (r.ok) { form.reset(); note.textContent = 'Thanks — we’ll be in touch shortly.'; }
          else { note.textContent = 'Something went wrong. Please call or email us directly.'; }
        })
        .catch(function () { note.textContent = 'Something went wrong. Please call or email us directly.'; });
    });
  }

  function initReveal() {
    var items = $$('.reveal');
    if (!('IntersectionObserver' in window)) { items.forEach(function (el) { el.classList.add('in'); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    items.forEach(function (el) { io.observe(el); });
  }

  if (!animate) {
    root.classList.remove('anim', 'intro', 'pt-enter');
    initReveal();
    return;
  }

  // =====================================================================
  // Motion
  // =====================================================================
  G.registerPlugin(ST, Split);
  G.defaults({ ease: 'expo.out' });
  var overlayActive = root.classList.contains('intro') || root.classList.contains('pt-enter');

  // ---------- smooth scrolling ----------
  var lenis = null;
  if (window.Lenis) {
    lenis = new window.Lenis({ lerp: 0.1, wheelMultiplier: 1 });
    lenis.on('scroll', ST.update);
    G.ticker.add(function (t) { lenis.raf(t * 1000); });
    G.ticker.lagSmoothing(0);
  }

  // ---------- header: progress bar, hide on scroll down ----------
  var header = $('.site-header');
  G.to('.progress', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } });
  if (header) {
    ST.create({
      start: 0, end: 'max',
      onUpdate: function (self) {
        var hide = self.direction === 1 && self.scroll() > 480 && !(nav && nav.classList.contains('open'));
        header.classList.toggle('hide', hide);
      }
    });
  }

  // ---------- page transitions ----------
  var pt = $('.pt'), leaving = false;
  function leaveTo(href) {
    if (leaving || !pt) { location.href = href; return; }
    leaving = true;
    store('tj-pt', '1');
    pt.style.display = 'block';
    var bars = $$('.pt-mark i', pt);
    G.timeline({ onComplete: function () { location.href = href; } })
      .fromTo('.pt-red', { scaleY: 0, transformOrigin: '50% 100%' }, { scaleY: 1, duration: 0.5, ease: 'expo.inOut' })
      .fromTo('.pt-ink', { scaleY: 0, transformOrigin: '50% 100%' }, { scaleY: 1, duration: 0.5, ease: 'expo.inOut' }, '-=0.38')
      .fromTo(bars, { scaleY: 0 }, { scaleY: 1, duration: 0.3, stagger: 0.05 }, '-=0.12');
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (a.target === '_blank' || a.hasAttribute('download')) return;
    var url = new URL(a.getAttribute('href'), location.href);
    if (url.origin !== location.origin) return;
    var samePage = url.pathname === location.pathname && url.search === location.search;
    if (samePage && url.hash) {
      var target = document.getElementById(url.hash.slice(1));
      if (target && lenis) { e.preventDefault(); lenis.scrollTo(target, { offset: -60, duration: 1.4 }); }
      return;
    }
    if (samePage) return;
    e.preventDefault();
    leaveTo(url.href);
  });
  window.addEventListener('pageshow', function (e) {
    if (e.persisted && pt) {
      leaving = false;
      pt.style.display = 'none';
      G.set(['.pt-red', '.pt-ink', '.pt-mark i'], { clearProps: 'transform' });
    }
  });

  // ---------- cursor ring, magnetic buttons, tilt ----------
  if (fine) {
    var ring = document.createElement('div');
    ring.className = 'cursor';
    ring.setAttribute('aria-hidden', 'true');
    document.body.appendChild(ring);
    var cx = G.quickTo(ring, 'x', { duration: 0.45, ease: 'power3' });
    var cy = G.quickTo(ring, 'y', { duration: 0.45, ease: 'power3' });
    window.addEventListener('pointermove', function (e) { cx(e.clientX); cy(e.clientY); ring.classList.add('on'); }, { passive: true });
    document.addEventListener('pointerleave', function () { ring.classList.remove('on'); });
    document.addEventListener('pointerover', function (e) {
      var t = e.target;
      ring.classList.toggle('hide', !!t.closest('input, textarea, select'));
      ring.classList.toggle('hover', !!t.closest('a, button, .ui'));
    });

    $$('.btn').forEach(function (btn) {
      var bx = G.quickTo(btn, 'x', { duration: 0.6, ease: 'power3' });
      var by = G.quickTo(btn, 'y', { duration: 0.6, ease: 'power3' });
      btn.addEventListener('pointermove', function (e) {
        var r = btn.getBoundingClientRect();
        bx((e.clientX - r.left - r.width / 2) * 0.3);
        by((e.clientY - r.top - r.height / 2) * 0.4);
      });
      btn.addEventListener('pointerleave', function () {
        G.to(btn, { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1, 0.35)', overwrite: true });
      });
      btn.addEventListener('pointerdown', function () { G.to(btn, { scale: 0.95, duration: 0.15, ease: 'power2.out' }); });
      btn.addEventListener('pointerup', function () { G.to(btn, { scale: 1, duration: 0.5, ease: 'elastic.out(1, 0.4)' }); });
    });

    $$('.ui, .plan, .mat').forEach(function (el) {
      var max = el.classList.contains('ui') ? 7 : 4;
      G.set(el, { transformPerspective: 1100 });
      var rx = G.quickTo(el, 'rotationX', { duration: 0.7, ease: 'power3' });
      var ry = G.quickTo(el, 'rotationY', { duration: 0.7, ease: 'power3' });
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        ry(x * max * 2); rx(-y * max * 2);
        el.style.setProperty('--gx', ((x + 0.5) * 100) + '%');
        el.style.setProperty('--gy', ((y + 0.5) * 100) + '%');
      });
      el.addEventListener('pointerleave', function () { rx(0); ry(0); });
    });
  }

  // ---------- split-flap board ----------
  var CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-/:%.';
  function flip(tile, next, done) {
    var u = $('.u b', tile), l = $('.l b', tile);
    var fu = document.createElement('span'), fd = document.createElement('span');
    fu.className = 'h fu'; fu.appendChild(document.createElement('b')).textContent = u.textContent;
    fd.className = 'h fd'; fd.appendChild(document.createElement('b')).textContent = next;
    u.textContent = next;
    tile.appendChild(fu); tile.appendChild(fd);
    fd.addEventListener('animationend', function () {
      l.textContent = next; fu.remove(); fd.remove();
      if (done) done();
    }, { once: true });
  }
  function spinTo(tile, target, delay) {
    if (tile.getAttribute('data-c') === target) return;
    tile.setAttribute('data-c', target);
    var n = 1 + Math.floor(Math.random() * 4);
    setTimeout(function step() {
      if (tile.getAttribute('data-c') !== target) return;
      var ch = n-- > 0 ? CHARS[Math.floor(Math.random() * CHARS.length)] : target;
      flip(tile, ch, function () { if (ch !== target) step(); });
    }, delay);
  }
  function setRow(row, msg) {
    var groups = $$('.tiles', row);
    [msg[0], msg[1]].forEach(function (text, g) {
      var tiles = $$('.fl', groups[g]);
      var padded = (text + new Array(tiles.length + 1).join(' ')).slice(0, tiles.length).toUpperCase();
      tiles.forEach(function (tile, i) { spinTo(tile, padded[i], (g * 16 + i) * 28); });
    });
    row.classList.remove('ok', 'warn', 'bad');
    row.classList.add(msg[2] || 'ok');
  }
  $$('.board').forEach(function (board) {
    var rows = $$('.board-row[data-msgs]', board);
    rows.forEach(function (row) {
      $$('.fl', row).forEach(function (t) { $$('b', t).forEach(function (b) { b.textContent = ' '; }); t.setAttribute('data-c', ' '); });
    });
    ST.create({
      trigger: board, start: 'top 92%', once: true,
      onEnter: function () {
        setTimeout(function () {
          board.classList.add('awake');
          rows.forEach(function (row, r) {
            var msgs;
            try { msgs = JSON.parse(row.getAttribute('data-msgs')); } catch (e) { return; }
            var idx = 0;
            setTimeout(function () { setRow(row, msgs[0]); }, r * 260);
            if (msgs.length > 1) {
              setTimeout(function () {
                setInterval(function () {
                  if (document.hidden) return;
                  idx = (idx + 1) % msgs.length;
                  setRow(row, msgs[idx]);
                }, 5600);
              }, 2600 + r * 1400);
            }
          });
        }, overlayActive ? 1500 : 250);
      }
    });
  });

  // ---------- mock-ups that keep running ----------
  function whenVisible(el, fn) {
    var on = false;
    ST.create({ trigger: el, start: 'top bottom', end: 'bottom top', onToggle: function (s) { on = s.isActive; } });
    return function () { if (on && !document.hidden) fn(); };
  }
  $$('.js-console').forEach(function (con) {
    var ui = con.closest('.ui'), players = $('.js-players', ui);
    var names = ['alex_builds', 'mira_k', 'dex7', 'sam_crafts', 'juniper', 'kai_rb', 'nova_mc', 'tobi'];
    var chats = ['anyone got spare iron?', 'gg on the dragon', 'base tour at spawn in 5', 'who built the bridge?? sick', 'brb dinner'];
    var online = ['alex_builds', 'mira_k'], count = 12, t = 10 * 3600 + 3 * 60 + 51;
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    var stamp = function () { return '[' + pad(Math.floor(t / 3600) % 24) + ':' + pad(Math.floor(t / 60) % 60) + ':' + pad(t % 60) + ' INFO]'; };
    var caretLine = con.lastElementChild;
    var tick = whenVisible(con, function () {
      t += 15 + Math.floor(Math.random() * 70);
      var r = Math.random(), msg;
      if (r < 0.34 && count < 20) {
        var who = names[Math.floor(Math.random() * names.length)];
        online.push(who); count++; msg = who + ' joined the game';
      } else if (r < 0.55 && count > 6 && online.length) {
        msg = online.shift() + ' left the game'; count--;
      } else if (r < 0.85) {
        msg = '&lt;' + online[Math.floor(Math.random() * online.length)] + '&gt; ' + chats[Math.floor(Math.random() * chats.length)];
      } else {
        msg = '<span class="c">[Backup]</span> world snapshot saved (1.2 GB)';
      }
      var ln = document.createElement('span');
      ln.className = 'ln';
      ln.innerHTML = '<span class="t">' + stamp() + '</span> ' + msg;
      con.insertBefore(ln, caretLine);
      G.fromTo(ln, { opacity: 0, x: -8 }, { opacity: 1, x: 0, duration: 0.5 });
      while (con.children.length > 9) con.removeChild(con.firstElementChild);
      if (players) players.textContent = count + ' / 20';
    });
    setInterval(tick, 3200);
  });
  $$('.js-print').forEach(function (ui) {
    var layerEl = $('.js-layer', ui), pctEl = $('.js-pct', ui), leftEl = $('.js-left', ui), meter = $('.js-meter', ui), qty = $('.js-qty', ui);
    var layers = $$('.print-viz i', ui), layer = 142, part = 3, ticks = 0;
    var tick = whenVisible(ui, function () {
      layer++; ticks++;
      if (layer > 310) { layer = 1; part = part % 12 + 1; if (qty) qty.textContent = part + ' of 12'; }
      var pct = Math.round(layer / 310 * 100), mins = Math.round((310 - layer) * 0.82);
      layerEl.textContent = layer; pctEl.textContent = pct + '%';
      leftEl.textContent = 'about ' + Math.floor(mins / 60) + 'h ' + (mins % 60) + 'm left';
      meter.style.width = pct + '%';
      if (ticks % 4 === 0) {
        var now = layers.findIndex(function (i) { return i.classList.contains('now'); });
        layers[now].className = 'done';
        if (now + 1 < layers.length) { layers[now + 1].className = 'now'; }
        else { layers.forEach(function (i, k) { i.className = k < 2 ? 'done' : (k === 2 ? 'now' : 'todo'); }); }
      }
    });
    setInterval(tick, 1700);
  });
  $$('.js-ticket').forEach(function (row) {
    var pill = $('.pill', row), small = $('small', row), resolved = false;
    var tick = whenVisible(row, function () {
      resolved = !resolved;
      pill.className = 'pill ' + (resolved ? 'ok' : 'warn');
      pill.textContent = resolved ? 'Resolved' : 'In progress';
      small.textContent = resolved ? 'Printer back online, 2nd floor' : 'Printer offline, 2nd floor';
      G.fromTo(pill, { scale: 0.7 }, { scale: 1, duration: 0.7, ease: 'elastic.out(1, 0.45)' });
    });
    setInterval(tick, 6500);
  });

  // ---------- pinned service bays (desktop) ----------
  var mm = G.matchMedia();
  mm.add('(min-width: 1001px) and (min-height: 700px)', function () {
    var wrap = $('.bays');
    if (!wrap) return;
    var bays = $$('.bay', wrap), dots = $$('.bay-index li', wrap);
    wrap.classList.add('pinned');
    bays.forEach(function (b, i) {
      var copy = $('.bay-copy', b), media = $('.bay-media', b), live = $('.live', b);
      copy.classList.remove('reveal');
      live.classList.remove('reveal');
      if (i > 0) { live.classList.remove('in'); G.set([copy, media], { autoAlpha: 0 }); }
    });
    ST.create({ trigger: wrap, start: 'top 75%', once: true, onEnter: function () { $('.live', bays[0]).classList.add('in'); } });
    var setDot = function (i) { dots.forEach(function (d, k) { d.classList.toggle('on', k === i); }); };
    setDot(0);
    var tl = G.timeline({
      defaults: { ease: 'power3.inOut' },
      scrollTrigger: {
        trigger: wrap, start: 'top top+=72', end: '+=' + (bays.length - 1) * 85 + '%', pin: true, scrub: 0.9,
        snap: { snapTo: 1 / (bays.length - 1), duration: { min: 0.25, max: 0.7 }, delay: 0.08, ease: 'power2.inOut' },
        onUpdate: function (s) { setDot(Math.round(s.progress * (bays.length - 1))); }
      }
    });
    bays.forEach(function (b, i) {
      if (!i) return;
      var prev = bays[i - 1], at = i - 1;
      tl.fromTo($('.bay-copy', prev), { yPercent: 0, autoAlpha: 1 }, { yPercent: -18, autoAlpha: 0, duration: 0.45, immediateRender: false }, at + 0.05)
        .fromTo($('.bay-media', prev), { y: 0, rotationX: 0, scale: 1, autoAlpha: 1, transformPerspective: 1200 },
          { y: -160, rotationX: 28, scale: 0.9, autoAlpha: 0, duration: 0.5, immediateRender: false }, at + 0.05)
        .fromTo($('.bay-copy', b), { yPercent: 18, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.5 }, at + 0.45)
        .fromTo($('.bay-media', b), { y: 200, rotationX: -32, scale: 0.88, autoAlpha: 0, transformPerspective: 1200 },
          { y: 0, rotationX: 0, scale: 1, autoAlpha: 1, duration: 0.55, onStart: function () { $('.live', b).classList.add('in'); } }, at + 0.45);
    });
    return function () { wrap.classList.remove('pinned'); };
  });

  // ---------- scroll-scrubbed pieces ----------
  var steps = $('.steps');
  if (steps) {
    var stepEls = $$('.step', steps);
    G.to('.steps-line i', {
      scaleX: 1, ease: 'none',
      scrollTrigger: {
        trigger: steps, start: 'top 78%', end: 'bottom 55%', scrub: 0.6,
        onUpdate: function (s) { stepEls.forEach(function (el, k) { el.classList.toggle('lit', s.progress >= k / stepEls.length + 0.03); }); }
      }
    });
  }
  $$('.spool').forEach(function (sp) {
    G.to(sp, { rotation: 720, ease: 'none', scrollTrigger: { trigger: sp, start: 'top bottom', end: 'bottom top', scrub: 0.4 } });
  });
  $$('.page-hero .live').forEach(function (el) {
    G.to(el, { yPercent: -10, ease: 'none', scrollTrigger: { trigger: el, start: 'top 60%', end: 'bottom top', scrub: 0.5 } });
  });

  // ---------- text effects (after fonts load so lines split correctly) ----------
  initReveal();
  var fontsReady = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
  fontsReady.then(function () {
    $$('h2.display').forEach(function (h) {
      Split.create(h, {
        type: 'lines', mask: 'lines', autoSplit: true,
        onSplit: function (self) {
          return G.from(self.lines, { yPercent: 110, duration: 1.2, stagger: 0.09, scrollTrigger: { trigger: h, start: 'top 88%', once: true } });
        }
      });
    });
    var st = $('.statement');
    if (st) {
      var sw = Split.create(st, { type: 'words' });
      G.fromTo(sw.words, { opacity: 0.16 }, { opacity: 1, ease: 'none', stagger: 0.1, scrollTrigger: { trigger: st, start: 'top 82%', end: 'bottom 48%', scrub: true } });
    }
    var mark = $('.footer-mark');
    if (mark) {
      var mc = Split.create(mark, { type: 'chars', mask: 'chars' });
      G.from(mc.chars, { yPercent: 105, duration: 1.1, stagger: 0.045, scrollTrigger: { trigger: '.contact', start: 'bottom 92%', once: true } });
    }
    ST.sort();
    ST.refresh();
    runOverlay();
  });

  // ---------- intro / page enter, then hero ----------
  function heroIn() {
    var tl = G.timeline();
    var words = $('.words');
    if (words) {
      G.set(words, { visibility: 'visible' });
      $$('.w', words).forEach(function (w, i) {
        var s = Split.create(w, { type: 'chars', mask: 'chars' });
        tl.from(s.chars, { yPercent: 118, rotate: 8, duration: 1.25, stagger: 0.035 }, i * 0.12);
      });
      tl.from($$('.tag', words), { autoAlpha: 0, x: -12, duration: 0.8, stagger: 0.08 }, 0.6);
      if (fine) {
        tl.add(function () { initSpotlight(words); }, 0.9);
      }
    }
    var h1 = $('.page-hero h1');
    if (h1) {
      G.set(h1, { visibility: 'visible' });
      var s1 = Split.create(h1, { type: 'chars,lines', mask: 'lines' });
      tl.from(s1.chars, { yPercent: 115, duration: 1.15, stagger: 0.022 }, 0);
    }
    $$('[data-hero]').forEach(function (el, i) {
      el.classList.remove('reveal');
      var isLive = el.classList.contains('live');
      tl.fromTo(el, isLive ? { autoAlpha: 0, y: 90, rotationX: -22, transformPerspective: 1200 } : { autoAlpha: 0, y: 34 },
        { autoAlpha: 1, y: 0, rotationX: 0, duration: 1.3, onStart: function () { if (isLive) el.classList.add('in'); } }, 0.35 + i * 0.12);
    });
  }
  function initSpotlight(words) {
    var hero = words.closest('section') || words;
    var fills = $$('.w-fill', words);
    words.classList.add('spot');
    var radius = { r: 0 };
    var setR = function () { words.style.setProperty('--r', radius.r + 'px'); };
    hero.addEventListener('pointerenter', function () { G.to(radius, { r: 150, duration: 0.6, ease: 'power3.out', onUpdate: setR }); });
    hero.addEventListener('pointerleave', function () { G.to(radius, { r: 0, duration: 0.5, ease: 'power3.in', onUpdate: setR }); });
    hero.addEventListener('pointermove', function (e) {
      fills.forEach(function (f) {
        var r = f.getBoundingClientRect();
        f.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        f.style.setProperty('--my', (e.clientY - r.top) + 'px');
      });
    });
  }
  function runOverlay() {
    store('tj-seen', '1');
    if (!overlayActive || !pt) { heroIn(); return; }
    store('tj-pt', null);
    var bars = $$('.pt-mark i', pt), intro = root.classList.contains('intro');
    var tl = G.timeline();
    if (intro) {
      tl.fromTo(bars, { scaleY: 0 }, { scaleY: 1, duration: 0.6, stagger: 0.09 })
        .to(bars, { scaleY: 0, transformOrigin: '50% 0%', duration: 0.4, stagger: 0.06, ease: 'power3.in' }, '+=0.2');
    } else {
      G.set(bars, { scaleY: 0 });
    }
    tl.to('.pt-ink', { scaleY: 0, transformOrigin: '50% 0%', duration: 0.8, ease: 'expo.inOut' })
      .to('.pt-red', { scaleY: 0, transformOrigin: '50% 0%', duration: 0.8, ease: 'expo.inOut' }, '-=0.62')
      .add(heroIn, '-=0.55')
      .add(function () {
        pt.style.display = 'none';
        G.set(['.pt-red', '.pt-ink', bars], { clearProps: 'transform' });
        root.classList.remove('intro', 'pt-enter');
        overlayActive = false;
      });
  }
})();

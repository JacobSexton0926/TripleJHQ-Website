/* Mega Mansion Sweep, by TripleJHQ. No libraries.
   1. The hero picture starts covered in grime. Drag across it to scrub it off; like the game,
      a spot takes a few passes, and the job counts as done at 85% (the game's finish_at).
   2. Outsee Mail: the twelve job offers as tabs.
   3. Drizzl: the town picture swaps with the weather buttons.
   4. Header turns solid once you scroll, and the Steam sign-up form.
   5. The newest patch notes (data/patch-notes.json, made from the game by tools/patch_notes.py),
      the update count on the sticker and the Cleaning Facts, and the label's barcode. */
(function () {
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- 1. the scrub ---------------- */
  var stage = document.getElementById('stage');
  var canvas = document.getElementById('grime');
  if (stage && canvas && canvas.getContext) scrub();

  function scrub() {
    var ctx = canvas.getContext('2d');
    var hud = document.getElementById('hud');
    var fill = document.getElementById('meter-fill');
    var meter = document.getElementById('meter');
    var pctEl = document.getElementById('pct');
    var text = document.getElementById('hud-text');
    var btn = document.getElementById('auto-clean');
    var sparkles = document.getElementById('sparkles');
    var FINISH = 0.85;        // job_data.gd: "finish_at": 0.85
    var BITE = 0.12;          // how much grime one dab lifts
    var CLEAN_AT = 0.35;      // a cell this see-through counts as clean
    var COLS = 64, ROWS = 36;
    var W = 0, H = 0, dpr = 1, r = 60, step = 14;
    var grid, cleanCount = 0, done = false, last = null, down = false, lastW = 0, brush = null;
    var touchHint = window.matchMedia('(pointer: coarse)').matches;

    function setHint() {
      text.innerHTML = '<b id="pct">0%</b> clean. ' + (touchHint ? 'Swipe sideways across the picture to scrub it.' : 'Drag across the picture to scrub it.');
      pctEl = document.getElementById('pct');
    }

    function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

    function paintGrime() {
      var rect = stage.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      W = Math.max(1, Math.round(rect.width)); H = Math.max(1, Math.round(rect.height));
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      r = Math.max(34, Math.min(90, W * 0.045));
      step = r * 0.22;
      var rand = rng(9013);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(70, 53, 28, 0.6)';
      ctx.fillRect(0, 0, W, H);
      var tints = [[96, 72, 38], [52, 60, 30], [36, 28, 18], [128, 104, 62], [74, 58, 44]];
      for (var i = 0; i < 160; i++) {          // blotches: dust, mildew, mud
        var x = rand() * W, y = rand() * H, rad = (0.02 + rand() * 0.13) * W;
        var c = tints[(rand() * tints.length) | 0], a = 0.14 + rand() * 0.3;
        var g = ctx.createRadialGradient(x, y, 0, x, y, rad);
        g.addColorStop(0, 'rgba(' + c + ',' + a + ')'); g.addColorStop(1, 'rgba(' + c + ',0)');
        ctx.fillStyle = g; ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
      ctx.lineCap = 'round';
      for (i = 0; i < 9; i++) {                // smears from a dirty rag
        ctx.strokeStyle = 'rgba(40, 30, 16,' + (0.1 + rand() * 0.14) + ')';
        ctx.lineWidth = 10 + rand() * 26;
        ctx.beginPath();
        var sx = rand() * W, sy = rand() * H;
        ctx.moveTo(sx, sy);
        ctx.bezierCurveTo(sx + (rand() - .5) * 400, sy + (rand() - .5) * 200, sx + (rand() - .5) * 500, sy + (rand() - .5) * 260, sx + (rand() - .5) * 600, sy + (rand() - .5) * 300);
        ctx.stroke();
      }
      for (i = 0; i < 7; i++) {                // coffee rings
        var cx = rand() * W, cy = rand() * H, cr = 24 + rand() * 46;
        ctx.strokeStyle = 'rgba(60, 34, 12,' + (0.35 + rand() * 0.3) + ')';
        ctx.lineWidth = 2 + rand() * 4;
        ctx.beginPath(); ctx.ellipse(cx, cy, cr, cr * (0.85 + rand() * 0.2), rand() * 3, 0, Math.PI * 2 * (0.75 + rand() * 0.25)); ctx.stroke();
      }
      for (i = 0; i < 2600; i++) {             // grit
        ctx.fillStyle = rand() < 0.5 ? 'rgba(20, 14, 6, 0.35)' : 'rgba(170, 150, 110, 0.25)';
        var s = 0.6 + rand() * 2.2;
        ctx.fillRect(rand() * W, rand() * H, s, s);
      }
      // somebody wrote in it with a finger, like on a dirty van
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.globalAlpha = 0.5;
      ctx.translate(W * 0.74, H * 0.66);
      ctx.rotate(-0.08);
      ctx.font = '700 ' + Math.round(Math.max(34, W * 0.045)) + 'px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('clean me', 0, 0);
      ctx.restore();
      ctx.globalCompositeOperation = 'destination-out';
      grid = new Float32Array(COLS * ROWS).fill(1);
      cleanCount = 0;
      lastW = W;
      update();
    }

    function dab(x, y) {
      var g = ctx.createRadialGradient(x, y, r * 0.55, x, y, r);
      g.addColorStop(0, 'rgba(0,0,0,' + BITE + ')'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      var cw = W / COLS, ch = H / ROWS, rr = r * 0.8;
      var c0 = Math.max(0, Math.floor((x - rr) / cw)), c1 = Math.min(COLS - 1, Math.floor((x + rr) / cw));
      var r0 = Math.max(0, Math.floor((y - rr) / ch)), r1 = Math.min(ROWS - 1, Math.floor((y + rr) / ch));
      for (var row = r0; row <= r1; row++) for (var col = c0; col <= c1; col++) {
        var px = (col + .5) * cw - x, py = (row + .5) * ch - y;
        if (px * px + py * py > rr * rr) continue;
        var k = row * COLS + col, before = grid[k];
        if (before <= CLEAN_AT) continue;
        grid[k] = before * (1 - BITE);
        if (grid[k] <= CLEAN_AT) { cleanCount++; if (!reduce && Math.random() < 0.05) spark((col + .5) * cw, (row + .5) * ch); }
      }
    }

    function spark(x, y) {
      var s = document.createElement('span');
      s.className = 'spark'; s.style.left = x + 'px'; s.style.top = y + 'px';
      sparkles.appendChild(s);
      setTimeout(function () { s.remove(); }, 750);
    }

    var queued = false;
    function update() {
      if (queued) return; queued = true;
      requestAnimationFrame(function () {
        queued = false;
        var p = done ? 1 : cleanCount / (COLS * ROWS);
        var shown = Math.min(100, Math.floor(p * 100));
        fill.style.width = shown + '%';
        meter.setAttribute('aria-valuenow', shown);
        if (pctEl) pctEl.textContent = shown + '%';
        if (!done && p >= FINISH) finish(false);
      });
    }

    function finish(sprayed) {
      done = true;
      var a = 1, t0 = performance.now(), dur = reduce ? 1 : (sprayed ? 1100 : 600);
      if (sprayed && !reduce) { ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = 'rgba(94, 216, 255, 0.55)'; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'destination-out'; }
      (function fade(now) {
        var k = Math.min(1, (now - t0) / dur);
        canvas.style.opacity = String(a * (1 - k));
        if (k < 1) requestAnimationFrame(fade);
        else { ctx.clearRect(0, 0, W, H); canvas.style.opacity = ''; }
      })(t0);
      if (!reduce) for (var i = 0; i < 26; i++) setTimeout(function () { spark(W * (0.2 + Math.random() * 0.75), H * (0.1 + Math.random() * 0.7)); }, i * 45);
      hud.classList.add('done');
      text.innerHTML = '<b id="pct">100%</b> clean. Job done. Ewon Muss paid you $25,000.';
      pctEl = document.getElementById('pct');
      fill.style.width = '100%'; meter.setAttribute('aria-valuenow', 100);
      btn.textContent = 'Make it dirty again';
    }

    function local(e) { var b = stage.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; }

    function stroke(p) {
      if (!last) { dab(p.x, p.y); last = p; return; }
      var dx = p.x - last.x, dy = p.y - last.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d < step) return;
      var n = Math.floor(d / step);
      for (var i = 1; i <= n; i++) dab(last.x + dx * i / n, last.y + dy * i / n);
      last = p;
      update();
    }

    function showBrush(p) {
      if (!brush) { brush = document.createElement('span'); brush.className = 'brush'; stage.appendChild(brush); }
      brush.style.setProperty('--r', (r * 2) + 'px');
      brush.style.transform = 'translate(' + p.x + 'px,' + p.y + 'px)';
    }

    canvas.addEventListener('pointerdown', function (e) {
      if (done) return;
      down = true; last = null;
      stage.classList.add('scrubbing');
      var p = local(e); showBrush(p); stroke(p);
      if (e.pointerType !== 'touch') canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', function (e) {
      var p = local(e);
      if (e.pointerType === 'mouse' && !done) { showBrush(p); stage.classList.add('scrubbing'); }
      if (!down || done) return;
      stroke(p);
    });
    function up() { down = false; last = null; }
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('pointerleave', function () { if (brush) { brush.remove(); brush = null; } stage.classList.remove('scrubbing'); });

    btn.addEventListener('click', function () {
      if (done) { done = false; hud.classList.remove('done'); btn.textContent = 'Spray Oxee Clean'; canvas.style.opacity = ''; setHint(); paintGrime(); return; }
      finish(true);
    });

    var rt;
    window.addEventListener('resize', function () {
      clearTimeout(rt);
      rt = setTimeout(function () { if (Math.abs(stage.getBoundingClientRect().width - lastW) > 40) { if (done) { var r0 = stage.getBoundingClientRect(); W = r0.width; H = r0.height; } else paintGrime(); } }, 200);
    });

    setHint();
    // wait for Fredoka so the "clean me" finger-writing uses it
    (document.fonts && document.fonts.load ? document.fonts.load('700 40px Fredoka').catch(function () {}) : Promise.resolve()).then(paintGrime);
  }

  /* ---------------- 2. Outsee Mail ---------------- */
  var list = document.querySelector('.mail-list');
  if (list) {
    var tabs = Array.prototype.slice.call(list.querySelectorAll('[role="tab"]'));
    var select = function (tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
      });
      if (focus) tab.focus();
      if (window.matchMedia('(max-width: 860px)').matches) tab.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
    };
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { select(t, false); });
      t.addEventListener('keydown', function (e) {
        var k = e.key, j = -1;
        if (k === 'ArrowDown' || k === 'ArrowRight') j = (i + 1) % tabs.length;
        else if (k === 'ArrowUp' || k === 'ArrowLeft') j = (i - 1 + tabs.length) % tabs.length;
        else if (k === 'Home') j = 0;
        else if (k === 'End') j = tabs.length - 1;
        if (j >= 0) { e.preventDefault(); select(tabs[j], true); }
      });
    });
  }

  /* ---------------- 3. Drizzl ---------------- */
  var picker = document.querySelector('.forecast-picker');
  if (picker) {
    var img = document.getElementById('fc-img'), cap = document.getElementById('fc-cap');
    var radios = Array.prototype.slice.call(picker.querySelectorAll('[role="radio"]'));
    radios.forEach(function (b) { var pre = new Image(); pre.decoding = 'async'; b.addEventListener('pointerenter', function () { if (!pre.src) pre.src = b.dataset.src; }, { once: true }); });
    var pick = function (b, focus) {
      radios.forEach(function (o) { o.setAttribute('aria-checked', o === b ? 'true' : 'false'); o.tabIndex = o === b ? 0 : -1; });
      if (focus) b.focus();
      if (img.getAttribute('src') === b.dataset.src) return;
      var go = function () { img.src = b.dataset.src; cap.textContent = b.dataset.cap; img.classList.remove('swap'); };
      if (reduce) return go();
      img.classList.add('swap');
      var next = new Image(); next.src = b.dataset.src;
      (next.decode ? next.decode().catch(function () {}) : Promise.resolve()).then(function () { setTimeout(go, 180); });
    };
    radios.forEach(function (b, i) {
      b.tabIndex = i === 0 ? 0 : -1;
      b.addEventListener('click', function () { pick(b, false); });
      b.addEventListener('keydown', function (e) {
        var j = -1;
        if (e.key === 'ArrowDown' || e.key === 'ArrowRight') j = (i + 1) % radios.length;
        if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') j = (i - 1 + radios.length) % radios.length;
        if (j >= 0) { e.preventDefault(); pick(radios[j], true); }
      });
    });
  }

  /* ---------------- 4. header + sign-up ---------------- */
  var top = document.querySelector('.top');
  var onScroll = function () { top.classList.toggle('solid', window.scrollY > 40); };
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  Array.prototype.forEach.call(document.querySelectorAll('.yr'), function (el) { el.textContent = new Date().getFullYear(); });

  var form = document.getElementById('signup');
  if (form) form.addEventListener('submit', function (e) {
    e.preventDefault();
    var note = document.getElementById('signup-note');
    if (form.action.indexOf('YOUR_FORM_ID') !== -1) { note.textContent = 'Sign-ups open soon. This form is not connected yet.'; return; }
    var b = form.querySelector('button'); b.disabled = true;
    fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } })
      .then(function (r) { if (!r.ok) throw 0; form.reset(); note.textContent = "You're on the list. We'll email you when the Steam page is up."; })
      .catch(function () { note.textContent = 'That did not go through. Check your connection and try again.'; })
      .then(function () { b.disabled = false; });
  });
  /* ---------------- 5. patch notes + barcode ---------------- */
  var fresh = document.getElementById('fresh');
  var counts = document.querySelectorAll('[data-count]'), latest = document.querySelectorAll('[data-latest]');
  if (fresh || counts.length || latest.length) {
    fetch('/data/patch-notes.json').then(function (r) { return r.json(); }).then(function (notes) {
      notes = notes.filter(function (n) { return /^v\d/.test(n.version); });
      Array.prototype.forEach.call(counts, function (el) { el.textContent = notes.length; });
      Array.prototype.forEach.call(latest, function (el) { el.textContent = notes[0].version; });
      if (!fresh) return;
      notes.slice(0, 6).forEach(function (n) {
        var li = document.createElement('li');
        var v = document.createElement('p'); v.className = 'v'; v.textContent = n.version + ', ' + n.date;
        var h = document.createElement('h3'); h.textContent = n.title;
        var p = document.createElement('p'); p.textContent = n.lines[0] + (n.lines.length > 1 ? ' (+' + (n.lines.length - 1) + ' more)' : '');
        li.appendChild(v); li.appendChild(h); li.appendChild(p); fresh.appendChild(li);
      });
    }).catch(function () { if (fresh) fresh.innerHTML = '<li><h3>Patch notes are on the devlog</h3><p><a href="/devlog/">Open the devlog</a> to read them.</p></li>'; });
  }

  Array.prototype.forEach.call(document.querySelectorAll('.barcode'), function (svg) {
    var x = 0, seed = 7, out = '';
    while (x < 120) { seed = (seed * 9301 + 49297) % 233280; var w = 1 + (seed % 4); if ((seed >> 3) % 3) out += '<rect x="' + x + '" y="0" width="' + w + '" height="34"/>'; x += w + 1; }
    svg.innerHTML = out;
  });
})();

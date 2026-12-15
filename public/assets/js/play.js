/* Sweep Shift: a small cleaning game from Mega Mansion Sweep, for the website. No libraries.
   The houses, clients, emails, pay and clean targets are the game's own (scripts/data/job_data.gd),
   and so are the tools' prices and passes (scripts/data/tool_data.gd).
   The board is a 64 x 36 grid over a picture of the house. A dirty cell has hit points; every
   time the brush crosses it (at most once per HIT_GAP ms) it loses 1 / passes of the tool. */
(function () {
  'use strict';

  var JOBS = [
    { id: 'projects', house: 'Apartment 4B, The Projects', client: 'Miss Darlene', subj: 'u clean houses??', pay: 120, goal: 0.85, time: 90, dirt: 0.38, trash: 5,
      text: "Hi I saw ur website. My grandson said you clean houses?? My apartment is a MESS and my landlord is doing inspection friday. I can pay $120. The door is unlocked just come in. Please don't touch the fish tank." },
    { id: 'frathouse', house: 'Chi Chi Pong Frat House', client: 'Brad', subj: 'URGENT house mom visit', pay: 190, goal: 0.85, time: 80, dirt: 0.5, trash: 9,
      text: "yo our house mom is visiting tomorrow and the house is not mom-ready. like at all. we found $190 in the couch cushions, it's yours. do NOT open the bathtub. we don't know what's in there." },
    { id: 'trailer', house: 'Double-Wide on Lot 12', client: 'Bubba Ray', subj: 'need a clean', pay: 260, goal: 0.85, time: 80, dirt: 0.55, trash: 7,
      text: 'yo heard u cleaned darlenes place. my ex left and so did my standards. $260 cash. watch out for the possum he is chill tho' },
    { id: 'motel', house: 'Snooze-Inn Motel, Rooms 1-4', client: 'Linda (Manager)', subj: 'Room turnover before trucker convention', pay: 380, goal: 0.88, time: 85, dirt: 0.58, trash: 7,
      text: 'Hi hon. Rooms 1 through 4 need turning over before the trucker convention checks in tonight. $380. Ignore the noises from the ice machine, it does that.' },
    { id: 'farmhouse', house: "Grandpa Earl's Farmhouse", client: 'Grandpa Earl', subj: 'GOATS', pay: 480, goal: 0.88, time: 85, dirt: 0.62, trash: 6,
      text: 'THE GOATS GOT IN THE HOUSE AGAIN. I DONT KNOW HOW TO TURN OFF CAPS LOCK. $480 AND A DOZEN EGGS. EARL' },
    { id: 'suburb', house: 'Split-Level on Maple Ct.', client: 'Karen & Greg', subj: 'Cleaning Service Inquiry (URGENT)', pay: 600, goal: 0.9, time: 90, dirt: 0.64, trash: 8,
      text: 'Hello. We are hosting the HOA barbecue Saturday and the kids had a "sleepover" (3 weeks). Your reviews are adequate. $600, and I WILL be checking the baseboards.' },
    { id: 'lakehouse', house: 'Lake House, Tahoe-ish', client: 'Chad Brogan', subj: 'quick favor (paid)', pay: 1500, goal: 0.9, time: 90, dirt: 0.68, trash: 10,
      text: 'bro. BRO. we threw a "small" pre-seed celebration. need it spotless before my LPs visit. $1.5k. NDA attached (not really)' },
    { id: 'penthouse', house: 'Downtown Penthouse, 88th Floor', client: 'Skyler Vanderbank', subj: 'post-launch party reset', pay: 2500, goal: 0.92, time: 95, dirt: 0.7, trash: 10,
      text: "My NFT launch party went great (the NFTs did not). Penthouse needs a full reset. $2,500 in real money, not tokens. The elevator code is 1234. Please don't tell anyone the elevator code." },
    { id: 'yacht', house: 'The S.S. Tax Write-Off', client: 'Captain Trent', subj: 'Deep clean before the regatta', pay: 3200, goal: 0.92, time: 95, dirt: 0.72, trash: 9,
      text: "Ahoy. The S.S. Tax Write-Off needs a deep clean before Saturday's regatta. $3,200. Shoes off on deck. Do not touch the captain's hat collection." },
    { id: 'celebrity', house: 'Hollywood Hills Modern', client: 'DJ Kaleidoscope', subj: 'Confidential - After Party', pay: 4000, goal: 0.92, time: 100, dirt: 0.76, trash: 12,
      text: "Hi, this is DJ K's manager. After-party situation. Discretion required. $4,000. Do NOT open the walk-in fridge." },
    { id: 'guesthouse', house: "Ewon Muss's Guest House", client: 'Ewon Muss', subj: 'A test.', pay: 9000, goal: 0.94, time: 105, dirt: 0.8, trash: 10,
      text: 'I have seen your work. Before you may enter the Mega Mansion, you will clean my guest house. It is 40% larger than your home town. $9,000. The robots will be watching.' },
    { id: 'megamansion', house: 'THE MEGA MANSION', client: 'Ewon Muss, Trillionaire', subj: 'You have been selected.', pay: 25000, goal: 0.95, time: 120, dirt: 0.86, trash: 14,
      text: 'You passed. I own 38% of your state\'s water, 12% of its corn, and the patent on the color beige. My mansion requires cleaning. My previous 400 cleaners have been "reassigned". $25,000.' }
  ];

  // r = brush radius on the 1280 x 720 board, from the tool's aoe in the game
  var TOOLS = [
    { id: 'cuetip', name: 'Dirty Cue-Tip', price: 0, passes: 8, r: 16, note: 'Has wax on it. Ew.', start: true },
    { id: 'papertowel', name: 'Crusty Paper Towel', price: 0, passes: 6, r: 28, note: 'From the bin. Crusty.', start: true },
    { id: 'shampow', name: 'Sham-Pow Towel', price: 18, passes: 3, r: 34, note: 'Holds 12 times its weight.' },
    { id: 'sponge', name: 'Scrub Uncle', price: 25, passes: 5, r: 40, note: 'A nice smiley sponge.' },
    { id: 'spongemop', name: 'Sponge Mop', price: 30, passes: 3, r: 50, note: 'A mop. With a sponge.' },
    { id: 'spinmop', name: 'Oh-Cedar Spin Mop', price: 120, passes: 2, r: 60, note: 'Spins. Cedars.' },
    { id: 'squeegee', name: 'Oxee Clean + Squeegee', price: 150, passes: 1, r: 70, note: 'Blue while it works, white when it is done.' },
    { id: 'zambroni', name: 'Mini Zambroni', price: 1200, passes: 1, r: 96, note: 'One pass, any spill.' },
    { id: 'rumba_mini', name: 'Rumba Mini', price: 35, robot: 1, note: 'A robot vacuum. Slow, but it never stops.' },
    { id: 'rumba_plus', name: 'Rumba Plus', price: 150, robot: 2, note: 'Faster, with a bigger brush.' },
    { id: 'rumba_max', name: 'Rumba Max', price: 350, robot: 3, note: 'Does the room while you do the corners.' }
  ];

  var COLS = 64, ROWS = 36, BW = 1280, BH = 720, CW = BW / COLS, CH = BH / ROWS;
  var HIT_GAP = 110;        // ms before the same cell can take another pass
  var TRASH_SHARE = 0.2;    // bagged trash is this much of the clean meter
  var SAVE = 'sweepshift.v1';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var $ = function (id) { return document.getElementById(id); };
  var board = $('board'); if (!board || !board.getContext) return;
  var ctx = board.getContext('2d');
  var stage = $('stage');

  // ---------- save ----------
  var state = load();
  function load() {
    try { var s = JSON.parse(localStorage.getItem(SAVE)); if (s && s.owned) return s; } catch (e) {}
    return { job: 0, money: 0, owned: ['cuetip', 'papertowel'], tool: 'papertowel', sound: true, best: {} };
  }
  function save() { try { localStorage.setItem(SAVE, JSON.stringify(state)); } catch (e) {} }
  function tool(id) { for (var i = 0; i < TOOLS.length; i++) if (TOOLS[i].id === id) return TOOLS[i]; return TOOLS[0]; }
  function money(n) { return '$' + Math.round(n).toLocaleString('en-US'); }
  function clock(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }

  // ---------- random ----------
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // ---------- sound (made on the spot, no files) ----------
  var ac = null;
  function audio() { if (!state.sound) return null; if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } } if (ac.state === 'suspended') ac.resume(); return ac; }
  function blip(freq, dur, type, vol) {
    var a = audio(); if (!a) return;
    var o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, a.currentTime);
    o.frequency.exponentialRampToValueAtTime(freq * 1.5, a.currentTime + dur);
    g.gain.setValueAtTime(vol || 0.06, a.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
    o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime + dur);
  }
  var scrubNode = null, scrubGain = null;
  function scrubSound(on) {
    var a = audio();
    if (!a) return;
    if (!scrubNode) {
      var len = a.sampleRate, buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * 0.5;
      scrubNode = a.createBufferSource(); scrubNode.buffer = buf; scrubNode.loop = true;
      var f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = 0.8;
      scrubGain = a.createGain(); scrubGain.gain.value = 0;
      scrubNode.connect(f); f.connect(scrubGain); scrubGain.connect(a.destination); scrubNode.start();
    }
    scrubGain.gain.setTargetAtTime(on ? 0.05 : 0, a.currentTime, 0.04);
  }
  function chaChing() { blip(880, 0.12, 'square', 0.04); setTimeout(function () { blip(1320, 0.25, 'square', 0.04); }, 110); }

  // ---------- the job ----------
  var job, img = new Image(), hp, dirty, hitAt, trash, robots, grimeLayer, maskCanvas, mctx, tLeft, running = false, lastT = 0, dirtTotal = 0, cleaned = 0, bagged = 0, sparks = [];
  var imgs = {};
  // a clean render of the room (scrubbing reveals it); the in-game picture if there is none
  function picture(id) {
    if (!imgs[id]) {
      var i = new Image();
      i.onerror = function () { i.onerror = null; i.src = '/assets/img/houses/' + id + '.webp'; };
      i.src = '/assets/img/rooms/' + id + '.webp';
      imgs[id] = i;
    }
    return imgs[id];
  }

  function setup(n) {
    job = JOBS[n];
    img = picture(job.id);
    if (JOBS[n + 1]) picture(JOBS[n + 1].id);
    var rand = rng(1000 + n * 77);
    hp = new Float32Array(COLS * ROWS); dirty = new Uint8Array(COLS * ROWS); hitAt = new Float64Array(COLS * ROWS);
    // dirt lies in blotches: a few soft blobs of noise, more of the floor than the walls
    var blobs = [];
    var count = 10 + Math.round(job.dirt * 22);
    for (var b = 0; b < count; b++) blobs.push({ x: rand() * COLS, y: ROWS * (0.2 + rand() * 0.8), r: 3 + rand() * 7 * (0.6 + job.dirt), k: rand() < 0.25 ? 2 : (rand() < 0.5 ? 1.5 : 1) });
    dirtTotal = 0;
    var tough = 1 + n * 0.14 + Math.max(0, n - 7) * 0.35;   // later houses are dirtier: more passes per spot, so the big tools still take work
    for (var y = 0; y < ROWS; y++) for (var x = 0; x < COLS; x++) {
      var best = 0, kind = 1;
      for (var i = 0; i < blobs.length; i++) {
        var bl = blobs[i], dx = (x - bl.x) / bl.r, dy = (y - bl.y) / (bl.r * 0.7), v = 1 - (dx * dx + dy * dy);
        if (v > best) { best = v; kind = bl.k; }
      }
      if (best > 0.08 + rand() * 0.12) { var k = y * COLS + x; dirty[k] = 1; hp[k] = kind * tough; dirtTotal += hp[k]; }
    }
    // trash: things to tap and bag
    var kinds = ['cup', 'can', 'pizza', 'bag', 'bottle', 'sock', 'banana'];
    trash = [];
    for (i = 0; i < job.trash; i++) trash.push({ x: 90 + rand() * (BW - 180), y: BH * 0.42 + rand() * BH * 0.5, a: rand() * 6.28, kind: kinds[(rand() * kinds.length) | 0], gone: 0 });
    robots = [];
    TOOLS.forEach(function (t) { if (t.robot && state.owned.indexOf(t.id) !== -1) robots.push({ t: t, x: 140 + rand() * 1000, y: BH * 0.7, a: rand() * 6.28, turn: 0 }); });
    cleaned = 0; bagged = 0; sparks = [];
    tLeft = job.time;
    paintGrime(rand);
    hud();
    draw();
  }

  function paintGrime(rand) {
    grimeLayer = document.createElement('canvas'); grimeLayer.width = BW; grimeLayer.height = BH;
    var g = grimeLayer.getContext('2d');
    g.fillStyle = 'rgba(76, 58, 30, 0.82)'; g.fillRect(0, 0, BW, BH);
    var tints = [[96, 72, 38], [52, 60, 30], [36, 28, 18], [128, 104, 62], [90, 50, 40]];
    for (var i = 0; i < 140; i++) {
      var x = rand() * BW, y = rand() * BH, r = 20 + rand() * 120, c = tints[(rand() * tints.length) | 0];
      var gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(' + c + ',' + (0.3 + rand() * 0.4) + ')'); gr.addColorStop(1, 'rgba(' + c + ',0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (i = 0; i < 2200; i++) { g.fillStyle = rand() < 0.5 ? 'rgba(20,14,6,.45)' : 'rgba(170,150,110,.3)'; var s = 1 + rand() * 2.5; g.fillRect(rand() * BW, rand() * BH, s, s); }
    for (i = 0; i < 6; i++) { g.strokeStyle = 'rgba(60,34,12,.5)'; g.lineWidth = 3; g.beginPath(); var cr = 16 + rand() * 30; g.ellipse(rand() * BW, BH * 0.4 + rand() * BH * 0.55, cr, cr * 0.6, 0, 0, 6); g.stroke(); }
    maskCanvas = document.createElement('canvas'); maskCanvas.width = COLS; maskCanvas.height = ROWS; mctx = maskCanvas.getContext('2d');
  }

  // ---------- drawing ----------
  var comp = document.createElement('canvas'); comp.width = BW; comp.height = BH; var cctx = comp.getContext('2d');
  var maskData = null;
  function draw() {
    ctx.clearRect(0, 0, BW, BH);
    if (img.complete && img.naturalWidth) ctx.drawImage(img, 0, 0, BW, BH);
    else { ctx.fillStyle = '#16204A'; ctx.fillRect(0, 0, BW, BH); }
    // the mask: one pixel per cell, alpha = how dirty it still is, smoothed up to the board
    if (!maskData) maskData = mctx.createImageData(COLS, ROWS);
    var d = maskData.data;
    for (var k = 0; k < COLS * ROWS; k++) { var a = dirty[k] ? Math.min(0.92, Math.min(1, hp[k]) * 0.75 + (hp[k] > 0 ? 0.22 : 0)) : 0; d[k * 4 + 3] = Math.round(a * 255); }
    mctx.putImageData(maskData, 0, 0);
    cctx.globalCompositeOperation = 'source-over';
    cctx.clearRect(0, 0, BW, BH);
    cctx.imageSmoothingEnabled = true; cctx.imageSmoothingQuality = 'high';
    cctx.drawImage(maskCanvas, 0, 0, BW, BH);
    cctx.globalCompositeOperation = 'source-in';
    cctx.drawImage(grimeLayer, 0, 0);
    ctx.drawImage(comp, 0, 0);
    trash.forEach(drawTrash);
    robots.forEach(drawRobot);
    var now = performance.now();
    sparks = sparks.filter(function (s) { return now - s.t < 600; });
    sparks.forEach(function (s) {
      var k = (now - s.t) / 600, r = 6 + k * 14;
      ctx.save(); ctx.globalAlpha = 1 - k; ctx.translate(s.x, s.y - k * 18); ctx.rotate(k * 1.5); ctx.fillStyle = '#fff';
      ctx.fillRect(-1.5, -r, 3, r * 2); ctx.fillRect(-r, -1.5, r * 2, 3); ctx.restore();
    });
    if (pointer.inside && running) {
      var t = tool(state.tool);
      ctx.beginPath(); ctx.arc(pointer.x, pointer.y, t.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(94,216,255,.14)'; ctx.fill();
      ctx.setLineDash([6, 6]); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(94,216,255,.95)'; ctx.stroke(); ctx.setLineDash([]);
    }
  }

  function drawTrash(t) {
    if (t.gone >= 1) return;
    ctx.save(); ctx.translate(t.x, t.y); ctx.rotate(t.a); var s = (1 - t.gone) * 1.35; ctx.scale(s, s); ctx.globalAlpha = 1 - t.gone;
    ctx.shadowColor = 'rgba(255,255,255,.9)'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    // a white halo so trash reads on any floor
    ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(0, 0, 27, 0, 6.3); ctx.globalAlpha *= .35; ctx.fill(); ctx.globalAlpha = 1 - t.gone;
    ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 3;
    switch (t.kind) {
      case 'cup': ctx.fillStyle = '#D9302C'; ctx.beginPath(); ctx.moveTo(-14, -18); ctx.lineTo(14, -18); ctx.lineTo(10, 18); ctx.lineTo(-10, 18); ctx.fill(); ctx.shadowColor = 'transparent'; ctx.fillStyle = '#fff'; ctx.fillRect(-14, -18, 28, 5); break;
      case 'can': ctx.fillStyle = '#9AA6B8'; ctx.fillRect(-9, -16, 18, 32); ctx.shadowColor = 'transparent'; ctx.fillStyle = '#2E7BD6'; ctx.fillRect(-9, -8, 18, 14); break;
      case 'pizza': ctx.fillStyle = '#C79A5B'; ctx.fillRect(-26, -26, 52, 52); ctx.shadowColor = 'transparent'; ctx.strokeStyle = '#8A6331'; ctx.lineWidth = 2; ctx.strokeRect(-22, -22, 44, 44); ctx.fillStyle = '#B33A2B'; ctx.font = '700 12px Fredoka, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('PIZZA', 0, 5); break;
      case 'bag': ctx.fillStyle = '#E9DFC8'; ctx.beginPath(); ctx.ellipse(0, 0, 20, 15, 0, 0, 6.3); ctx.fill(); ctx.shadowColor = 'transparent'; ctx.strokeStyle = '#B8AA88'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-8, -6); ctx.lineTo(6, 8); ctx.stroke(); break;
      case 'bottle': ctx.fillStyle = '#3E8C4A'; ctx.fillRect(-7, -12, 14, 28); ctx.fillRect(-3, -22, 6, 11); ctx.shadowColor = 'transparent'; ctx.fillStyle = '#F2E3B3'; ctx.fillRect(-7, -2, 14, 9); break;
      case 'sock': ctx.fillStyle = '#F5F5F0'; ctx.fillRect(-6, -18, 12, 26); ctx.beginPath(); ctx.ellipse(4, 8, 12, 7, 0, 0, 6.3); ctx.fill(); ctx.shadowColor = 'transparent'; ctx.fillStyle = '#C94B4B'; ctx.fillRect(-6, -18, 12, 4); break;
      default: ctx.fillStyle = '#F2C94C'; ctx.beginPath(); ctx.arc(0, -16, 22, 0.5, 2.6); ctx.arc(0, -20, 14, 2.6, 0.5, true); ctx.fill(); ctx.shadowColor = 'transparent'; ctx.fillStyle = '#6B4A12'; ctx.fillRect(16, -6, 4, 4);
    }
    ctx.restore();
  }

  function drawRobot(b) {
    var r = 14 + b.t.robot * 4;
    ctx.save(); ctx.translate(b.x, b.y);
    ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4;
    ctx.fillStyle = '#E9ECF5'; ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.3); ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#7A5CF0'; ctx.beginPath(); ctx.arc(0, 0, r, b.a - 0.9, b.a + 0.9); ctx.lineTo(0, 0); ctx.fill();
    ctx.fillStyle = '#2A2F45'; ctx.beginPath(); ctx.arc(0, 0, r * 0.35, 0, 6.3); ctx.fill();
    ctx.restore();
  }

  // ---------- cleaning ----------
  function scrubAt(x, y, r, passes, now, quiet) {
    var c0 = Math.max(0, Math.floor((x - r) / CW)), c1 = Math.min(COLS - 1, Math.floor((x + r) / CW));
    var r0 = Math.max(0, Math.floor((y - r) / CH)), r1 = Math.min(ROWS - 1, Math.floor((y + r) / CH));
    var any = false;
    for (var row = r0; row <= r1; row++) for (var col = c0; col <= c1; col++) {
      var px = (col + .5) * CW - x, py = (row + .5) * CH - y;
      if (px * px + py * py > r * r) continue;
      var k = row * COLS + col;
      if (!dirty[k] || hp[k] <= 0 || now - hitAt[k] < HIT_GAP) continue;
      hitAt[k] = now;
      var before = hp[k];
      hp[k] = Math.max(0, hp[k] - 1 / passes);
      if (hp[k] < 0.02) hp[k] = 0;
      cleaned += before - hp[k];
      any = true;
      if (hp[k] === 0 && !quiet && !reduce && Math.random() < 0.08) sparks.push({ x: (col + .5) * CW, y: (row + .5) * CH, t: now });
    }
    return any;
  }

  function pct() {
    var dirtPart = dirtTotal ? cleaned / dirtTotal : 1;
    var trashPart = trash.length ? bagged / trash.length : 1;
    return Math.min(1, dirtPart * (1 - TRASH_SHARE) + trashPart * TRASH_SHARE);
  }

  // ---------- input ----------
  var pointer = { x: 0, y: 0, down: false, inside: false, last: null };
  function boardXY(e) { var b = board.getBoundingClientRect(); return { x: (e.clientX - b.left) / b.width * BW, y: (e.clientY - b.top) / b.height * BH }; }
  function trashAt(p) {
    for (var i = trash.length - 1; i >= 0; i--) { var t = trash[i]; if (t.gone) continue; var dx = p.x - t.x, dy = p.y - t.y; if (dx * dx + dy * dy < 40 * 40) return t; }
    return null;
  }
  function bag(t) { t.gone = 0.001; bagged++; blip(330, 0.12, 'triangle', 0.08); hud(); }
  board.addEventListener('pointerdown', function (e) {
    if (!running) return;
    var p = boardXY(e); pointer.x = p.x; pointer.y = p.y; pointer.inside = true;
    var t = trashAt(p); if (t) { bag(t); return; }
    pointer.down = true; pointer.last = p;
    scrubAt(p.x, p.y, tool(state.tool).r, tool(state.tool).passes, performance.now());
    if (e.pointerType !== 'touch') board.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  board.addEventListener('pointermove', function (e) {
    var p = boardXY(e); pointer.x = p.x; pointer.y = p.y; pointer.inside = true;
    if (!pointer.down || !running) return;
    var t = tool(state.tool), l = pointer.last, dx = p.x - l.x, dy = p.y - l.y, d = Math.sqrt(dx * dx + dy * dy), now = performance.now();
    var n = Math.max(1, Math.ceil(d / (t.r * 0.5))), any = false;
    for (var i = 1; i <= n; i++) any = scrubAt(l.x + dx * i / n, l.y + dy * i / n, t.r, t.passes, now) || any;
    pointer.last = p;
    scrubSound(any);
    var tr = trashAt(p); if (tr) bag(tr);
  });
  function up() { pointer.down = false; scrubSound(false); }
  board.addEventListener('pointerup', up); board.addEventListener('pointercancel', up);
  board.addEventListener('pointerleave', function () { pointer.inside = false; up(); });
  document.addEventListener('keydown', function (e) {
    if (!running || e.target.tagName === 'INPUT') return;
    var n = parseInt(e.key, 10);
    if (n >= 1 && n <= 9) { var own = hands(); if (own[n - 1]) { pick(own[n - 1].id); e.preventDefault(); } }
  });

  // ---------- the loop ----------
  function loop(now) {
    if (!running) return;
    var dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
    tLeft -= dt;
    robots.forEach(function (b) {
      var speed = 60 + b.t.robot * 45, r = 14 + b.t.robot * 6;
      b.turn -= dt;
      if (b.turn <= 0) { b.a += (Math.random() - .5) * 2.4; b.turn = 0.6 + Math.random() * 1.4; }
      b.x += Math.cos(b.a) * speed * dt; b.y += Math.sin(b.a) * speed * dt;
      if (b.x < 30 || b.x > BW - 30) { b.a = Math.PI - b.a; b.x = Math.max(30, Math.min(BW - 30, b.x)); }
      if (b.y < BH * 0.45 || b.y > BH - 24) { b.a = -b.a; b.y = Math.max(BH * 0.45, Math.min(BH - 24, b.y)); }
      scrubAt(b.x, b.y, r, 3, now, true);
      var t = trashAt(b); if (t && b.t.robot >= 2) bag(t);
    });
    trash.forEach(function (t) { if (t.gone > 0 && t.gone < 1) t.gone = Math.min(1, t.gone + dt * 5); });
    draw();
    hud();
    var p = pct();
    if (p >= job.goal) return finish(true);
    if (tLeft <= 0) return finish(false);
    requestAnimationFrame(loop);
  }

  // ---------- HUD + screens ----------
  function hud() {
    var p = pct(), shown = Math.floor(p * 100);
    $('b-fill').style.width = shown + '%';
    $('b-meter').setAttribute('aria-valuenow', shown);
    $('b-pct').textContent = shown + '%';
    var c = $('b-clock'); c.textContent = clock(tLeft); c.classList.toggle('low', running && tLeft < 15);
    $('b-money').textContent = money(state.money);
  }
  function show(id) { ['s-mail', 's-shop', 's-end'].forEach(function (s) { $(s).hidden = s !== id; }); var f = $(id) && $(id).querySelector('.btn'); if (f) f.focus({ preventScroll: true }); }
  function hideScreens() { ['s-mail', 's-shop', 's-end'].forEach(function (s) { $(s).hidden = true; }); }

  function mail() {
    var n = Math.min(state.job, JOBS.length - 1);
    setup(n);
    $('b-house').textContent = job.house;
    $('b-client').textContent = 'For ' + job.client + ', ' + money(job.pay);
    $('b-goal').style.left = (job.goal * 100) + '%';
    $('b-need').textContent = Math.round(job.goal * 100) + '% to get paid';
    $('m-day').textContent = 'Job ' + (n + 1) + ' of ' + JOBS.length;
    $('m-meta').textContent = 'From ' + job.client + ' for ' + job.house;
    $('m-subj').textContent = job.subj;
    $('m-text').textContent = job.text;
    $('m-pay').textContent = money(job.pay);
    $('m-goal').textContent = Math.round(job.goal * 100) + '%';
    $('m-time').textContent = clock(job.time);
    $('m-how').hidden = n > 1;
    show('s-mail');
  }

  function start() {
    hideScreens();
    running = true; lastT = performance.now();
    audio();
    requestAnimationFrame(loop);
    board.focus({ preventScroll: true });
  }

  function finish(won) {
    running = false; up(); draw(); hud();
    var p = Math.floor(pct() * 100);
    var n = Math.min(state.job, JOBS.length - 1), last = n === JOBS.length - 1;
    if (won) {
      var bonus = Math.round(job.pay * 0.25 * Math.max(0, tLeft) / job.time);
      state.money += job.pay + bonus;
      state.best[job.id] = Math.max(state.best[job.id] || 0, Math.round(tLeft));
      if (!last) state.job = n + 1; else state.won = true;
      save(); chaChing();
      $('e-title').textContent = last ? 'You cleaned the Mega Mansion' : 'Job done. ' + job.client + ' paid up.';
      $('e-text').textContent = last
        ? 'Ewon Muss paid you ' + money(job.pay) + (bonus ? ' and a ' + money(bonus) + ' speed bonus' : '') + '. You went from a box of Cue-Tips to the cleanest house on Earth. In the real game, that is where it starts getting weird.'
        : money(job.pay) + ' for ' + job.house + (bonus ? ', plus ' + money(bonus) + ' for finishing with ' + clock(tLeft) + ' to spare' : '') + '. You now have ' + money(state.money) + '. The next email is already in.';
      $('e-next').textContent = last ? 'Play it again from the start' : 'Next email';
      $('e-retry').hidden = true;
      $('e-steam').hidden = !(last || n === 2 || n === 6);
      if (!reduce) for (var i = 0; i < 30; i++) sparks.push({ x: Math.random() * BW, y: Math.random() * BH, t: performance.now() + i * 30 });
      sparkleOut();
    } else {
      blip(180, 0.4, 'sawtooth', 0.05);
      $('e-title').textContent = "Time's up at " + p + '%';
      $('e-text').textContent = job.client + ' wanted ' + Math.round(job.goal * 100) + '% and is not paying for ' + p + '%. Try a bigger tool from Amozan, or go for the trash first: it counts too.';
      $('e-next').textContent = 'Shop on Amozan';
      $('e-retry').hidden = false;
      $('e-steam').hidden = true;
    }
    $('e-money').textContent = money(state.money);
    show('s-end');
    $('e-next').dataset.won = won ? '1' : '0';
  }
  function sparkleOut() { var t0 = performance.now(); (function f(now) { draw(); if (now - t0 < 1500) requestAnimationFrame(f); })(t0); }

  // ---------- tools ----------
  function hands() { return TOOLS.filter(function (t) { return !t.robot && state.owned.indexOf(t.id) !== -1; }); }
  function pick(id) { state.tool = id; save(); belt(); }
  function belt() {
    var el = $('belt'); el.innerHTML = '';
    hands().forEach(function (t, i) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'tool' + (t.id === state.tool ? ' on' : '');
      b.setAttribute('aria-pressed', t.id === state.tool ? 'true' : 'false');
      b.innerHTML = '<kbd>' + (i + 1) + '</kbd><span class="tool-name"></span><span class="tool-pass"></span>';
      b.querySelector('.tool-name').textContent = t.name;
      b.querySelector('.tool-pass').textContent = t.passes + (t.passes === 1 ? ' pass' : ' passes');
      b.style.setProperty('--size', Math.round(t.r / 3) + 'px');
      b.addEventListener('click', function () { pick(t.id); });
      el.appendChild(b);
    });
    var bots = TOOLS.filter(function (t) { return t.robot && state.owned.indexOf(t.id) !== -1; });
    if (bots.length) { var s = document.createElement('p'); s.className = 'bots'; s.textContent = bots.map(function (t) { return t.name; }).join(', ') + (bots.length > 1 ? ' clean' : ' cleans') + ' on its own.'; el.appendChild(s); }
  }

  function shop() {
    var ul = $('shop'); ul.innerHTML = '';
    $('shop-money').textContent = money(state.money);
    TOOLS.forEach(function (t) {
      if (t.start) return;
      var own = state.owned.indexOf(t.id) !== -1;
      var li = document.createElement('li'); li.className = 'ware' + (own ? ' owned' : '');
      li.innerHTML = '<div><h3></h3><p class="ware-note"></p><p class="ware-stat"></p></div><button type="button" class="btn btn-sm"></button>';
      li.querySelector('h3').textContent = t.name;
      li.querySelector('.ware-note').textContent = t.note;
      li.querySelector('.ware-stat').textContent = t.robot ? 'Robot vacuum. Cleans by itself during a job.' : (t.passes + (t.passes === 1 ? ' pass' : ' passes') + ' a spot, ' + (t.r < 45 ? 'small' : t.r < 70 ? 'wide' : 'huge') + ' reach');
      var b = li.querySelector('button');
      if (own) { b.textContent = 'Owned'; b.disabled = true; b.className += ' btn-ghost'; }
      else {
        b.textContent = 'Buy ' + money(t.price);
        b.className += state.money >= t.price ? ' btn-gold' : ' btn-ghost';
        b.disabled = state.money < t.price;
        b.addEventListener('click', function () {
          if (state.money < t.price) return;
          state.money -= t.price; state.owned.push(t.id);
          if (!t.robot) state.tool = t.id;
          save(); chaChing(); shop(); belt(); hud();
        });
      }
      ul.appendChild(li);
    });
    show('s-shop');
  }

  // ---------- wiring ----------
  $('m-go').addEventListener('click', start);
  $('m-shop').addEventListener('click', shop);
  $('shop-done').addEventListener('click', mail);
  $('e-retry').addEventListener('click', function () { mail(); });
  $('e-next').addEventListener('click', function () {
    var w = this.dataset.won;
    if (w === '0') return shop();
    if (state.won && job.id === 'megamansion') { state.job = 0; state.won = false; save(); }
    mail();
  });
  $('sound').addEventListener('click', function () { state.sound = !state.sound; save(); this.textContent = 'Sound: ' + (state.sound ? 'on' : 'off'); if (!state.sound) scrubSound(false); });
  $('sound').textContent = 'Sound: ' + (state.sound ? 'on' : 'off');
  $('reset').addEventListener('click', function () {
    running = false;
    state = { job: 0, money: 0, owned: ['cuetip', 'papertowel'], tool: 'papertowel', sound: state.sound, best: {} };
    save(); belt(); mail();
  });
  img.onload = draw;
  belt();
  mail();
  // redraw once each picture has loaded
  JOBS.forEach(function (j) { picture(j.id).addEventListener('load', function () { if (job && job.id === j.id) draw(); }); });
})();

// TripleJ HQ — site behaviour
(function () {
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Footer year
  var yr = document.getElementById('yr');
  if (yr) yr.textContent = new Date().getFullYear();

  // Mobile menu
  var menuBtn = document.querySelector('.menu-btn');
  var nav = document.getElementById('site-nav');
  if (menuBtn && nav) {
    menuBtn.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    nav.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') {
        nav.classList.remove('open');
        menuBtn.setAttribute('aria-expanded', 'false');
      }
    });
  }

  // Fade sections in (and start mock-up animations) as they scroll into view
  var items = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add('in'); });
  }

  // Split-flap status board: each row cycles through its messages
  var CHARS = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-/:%.';
  function setRow(row, msg, animate) {
    var groups = row.querySelectorAll('.tiles');
    [msg[0], msg[1]].forEach(function (text, g) {
      var tiles = groups[g].children;
      var padded = (text + ' '.repeat(tiles.length)).slice(0, tiles.length).toUpperCase();
      Array.prototype.forEach.call(tiles, function (tile, i) {
        var target = padded[i];
        if (tile.textContent === target) return;
        if (!animate) { tile.textContent = target; return; }
        var spins = 3 + Math.floor(Math.random() * 5);
        setTimeout(function step() {
          tile.classList.remove('flip');
          void tile.offsetWidth;
          tile.classList.add('flip');
          if (spins-- > 0) {
            tile.textContent = CHARS[1 + Math.floor(Math.random() * (CHARS.length - 1))];
            setTimeout(step, 55);
          } else {
            tile.textContent = target;
          }
        }, i * 22);
      });
    });
    row.classList.remove('ok', 'warn', 'bad');
    row.classList.add(msg[2] || 'ok');
  }
  document.querySelectorAll('.board-row[data-msgs]').forEach(function (row, r) {
    var msgs;
    try { msgs = JSON.parse(row.getAttribute('data-msgs')); } catch (e) { return; }
    if (!msgs || msgs.length < 2 || reduceMotion) return;
    var idx = 0;
    setTimeout(function () {
      setInterval(function () {
        if (document.hidden) return;
        idx = (idx + 1) % msgs.length;
        setRow(row, msgs[idx], true);
      }, 5200);
    }, 1800 + r * 1300);
  });

  // Contact form: submit via fetch (Formspree-compatible) without leaving the page
  var form = document.getElementById('contact-form');
  var note = document.getElementById('form-note');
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
})();

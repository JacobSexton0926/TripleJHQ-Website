/* The devlog: every patch note from the game (data/patch-notes.json), grouped by minor version,
   with a search box and a "random one" button. */
(function () {
  'use strict';
  var list = document.getElementById('list'), jump = document.getElementById('jump');
  var q = document.getElementById('q'), status = document.getElementById('status');
  if (!list) return;
  var notes = [], cards = [];
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function group(v) { var m = /^v(\d+)\.(\d+)/.exec(v); return m ? 'v' + m[1] + '.' + m[2] : 'Next'; }

  fetch('/data/patch-notes.json').then(function (r) { return r.json(); }).then(function (all) {
    notes = all;
    var lines = 0, groups = [], byGroup = {};
    all.forEach(function (n) {
      var g = group(n.version);
      if (!byGroup[g]) { byGroup[g] = []; groups.push(g); }
      byGroup[g].push(n);
      if (/^v\d/.test(n.version)) lines += n.lines.length;
    });
    var lc = document.getElementById('line-count'); if (lc) lc.textContent = lines.toLocaleString('en-US');
    var frag = document.createDocumentFragment(), jf = document.createDocumentFragment();
    groups.forEach(function (g) {
      var sec = document.createElement('section'); sec.className = 'log-group'; sec.id = g === 'Next' ? 'next' : g.replace(/\./g, '-');
      var h = document.createElement('h2'); h.textContent = g === 'Next' ? 'Coming later' : g + '.x';
      var c = document.createElement('span'); c.className = 'log-count'; c.textContent = byGroup[g].length + (byGroup[g].length === 1 ? ' update' : ' updates');
      h.appendChild(c); sec.appendChild(h);
      byGroup[g].forEach(function (n) {
        var art = document.createElement('article'); art.className = 'entry';
        art.id = n.version.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
        var head = document.createElement('header');
        var v = document.createElement('p'); v.className = 'entry-v'; v.textContent = n.version + (n.date && n.date !== '???' ? ', ' + n.date : '');
        var t = document.createElement('h3'); t.textContent = n.title;
        var a = document.createElement('a'); a.className = 'entry-link'; a.href = '#' + art.id; a.textContent = 'Link'; a.setAttribute('aria-label', 'Link to ' + n.version);
        head.appendChild(v); head.appendChild(t); head.appendChild(a); art.appendChild(head);
        var ul = document.createElement('ul');
        n.lines.forEach(function (l) { var li = document.createElement('li'); li.textContent = l; ul.appendChild(li); });
        art.appendChild(ul);
        art._text = (n.version + ' ' + n.title + ' ' + n.lines.join(' ')).toLowerCase();
        cards.push(art); sec.appendChild(art);
      });
      frag.appendChild(sec);
      var j = document.createElement('a'); j.href = '#' + sec.id; j.textContent = g === 'Next' ? 'Later' : g; jf.appendChild(j);
    });
    list.appendChild(frag); jump.appendChild(jf);
    if (location.hash) { var el = document.getElementById(location.hash.slice(1)); if (el) { el.scrollIntoView(); flash(el); } }
  }).catch(function () {
    list.innerHTML = '<p class="log-empty">The patch notes did not load. Reload the page to try again.</p>';
  });

  function flash(el) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }

  var t;
  q.addEventListener('input', function () {
    clearTimeout(t);
    t = setTimeout(function () {
      var words = q.value.toLowerCase().trim().split(/\s+/).filter(Boolean), shown = 0;
      cards.forEach(function (c) { var hit = words.every(function (w) { return c._text.indexOf(w) !== -1; }); c.hidden = !hit; if (hit) shown++; });
      Array.prototype.forEach.call(list.querySelectorAll('.log-group'), function (s) { s.hidden = !s.querySelector('.entry:not([hidden])'); });
      status.textContent = words.length ? (shown ? shown + (shown === 1 ? ' update mentions that.' : ' updates mention that.') : 'Nothing mentions that yet. Try a shorter word.') : '';
    }, 120);
  });

  document.getElementById('random').addEventListener('click', function () {
    var pool = cards.filter(function (c) { return !c.hidden; });
    if (!pool.length) return;
    var c = pool[(Math.random() * pool.length) | 0];
    c.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    flash(c);
    history.replaceState(null, '', '#' + c.id);
  });
})();

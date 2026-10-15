// TripleJ HQ — site behaviour
(function () {
  // Showreel play / pause
  var reel = document.getElementById('reel');
  var toggle = document.getElementById('reel-toggle');
  if (reel && toggle) {
    toggle.addEventListener('click', function () {
      var paused = reel.classList.toggle('paused');
      toggle.setAttribute('aria-label', paused ? 'Play reel' : 'Pause reel');
    });
  }

  // Footer year
  var yr = document.getElementById('yr');
  if (yr) yr.textContent = new Date().getFullYear();

  // Contact form: submit via fetch (Formspree-compatible) without leaving the page
  var form = document.getElementById('contact-form');
  var note = document.getElementById('form-note');
  if (form && note) {
    form.addEventListener('submit', function (e) {
      if (form.action.indexOf('YOUR_FORM_ID') !== -1) {
        e.preventDefault();
        note.textContent = 'Form not connected yet. Set your form endpoint in the form action.';
        return;
      }
      e.preventDefault();
      note.textContent = 'Sending…';
      fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } })
        .then(function (r) {
          if (r.ok) { form.reset(); note.textContent = 'Thank you. We will be in touch shortly.'; }
          else { note.textContent = 'Something went wrong. Please call or email us directly.'; }
        })
        .catch(function () { note.textContent = 'Something went wrong. Please call or email us directly.'; });
    });
  }
})();

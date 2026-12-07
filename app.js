/* Tyrone Dunn v3. No libraries. Every animation is a CSS transition on transform or opacity;
   JS only flips classes, so the main thread stays free while things move. */
(function () {
  'use strict';
  var root = document.documentElement;
  window.__td = 1; // tells the inline fallback in <head> that this script arrived
  var still = function () { return root.classList.contains('still'); };

  /* ── Motion toggle (footer). Saved per device; the OS setting is respected on first visit. ── */
  var toggle = document.querySelector('.toggle');
  function syncToggle() {
    if (!toggle) return;
    toggle.setAttribute('aria-pressed', String(still()));
    toggle.textContent = still() ? 'Turn motion on' : 'Turn motion off';
  }
  if (toggle) {
    syncToggle();
    toggle.addEventListener('click', function () {
      var off = !still();
      root.classList.toggle('still', off);
      try { localStorage.setItem('td-motion', off ? 'off' : 'on'); } catch (e) {}
      if (off) revealAll();
      syncToggle();
      lamp.sync();
    });
  }

/* ── First-open intro: shows real progress (hero images + display font), lifts once loaded.
        At least 0.9 s so it reads, at most 2.8 s so nobody waits on a slow image. ── */
  var waiting = [];
  var introOn = root.classList.contains('opening');
  function afterIntro(fn) { if (introOn) waiting.push(fn); else fn(); }
  (function () {
    var el = document.querySelector('.curtain');
    if (!introOn) return;
    if (!el) { root.classList.remove('opening'); introOn = false; return; }
    var bar = el.querySelector('.curtain-bar span'), pct = el.querySelector('.curtain-pct span');
    var imgs = [].slice.call(document.querySelectorAll('.hero img'));
    // the clock starts at the first painted frame, so the intro is always actually seen
    var total = imgs.length + 1, done = 0, t0 = 0, painted = false, finished = false;
    requestAnimationFrame(function () { requestAnimationFrame(function () { t0 = performance.now(); painted = true; if (done >= total) setTimeout(finish, 1100); setTimeout(finish, 2800); }); });
    function step() {
      done++;
      var f = Math.min(1, done / total);
      bar.style.transform = 'scaleX(' + f.toFixed(3) + ')';
      pct.textContent = Math.round(f * 100);
      if (done >= total && painted) setTimeout(finish, Math.max(0, 1100 - (performance.now() - t0)));
    }
    function finish() {
      if (finished) return; finished = true;
      bar.style.transform = 'scaleX(1)'; pct.textContent = '100';
      root.classList.add('opening-out');
      introOn = false;
      waiting.forEach(function (fn) { fn(); }); waiting = [];
      setTimeout(function () { root.classList.remove('opening', 'opening-out'); }, 950);
    }
    imgs.forEach(function (im) {
      if (im.complete) step();
      else { im.addEventListener('load', step, { once: true }); im.addEventListener('error', step, { once: true }); }
    });
    var font = document.fonts && document.fonts.load ? document.fonts.load('800 100px Bricolage') : Promise.resolve();
    font.then(step, step);
    setTimeout(finish, 2800);
  })();

  /* ── Hero name rises once the display font is ready (no swap jump mid-animation) ── */
  var lit = function () { root.classList.add('lit'); };
  if (document.fonts && document.fonts.load) {
    Promise.race([document.fonts.load('800 100px Bricolage'), new Promise(function (r) { setTimeout(r, 700); })]).then(function () { afterIntro(function () { requestAnimationFrame(lit); }); });
  } else { lit(); }

  /* ── Hero entrance: plays once on load, before anyone scrolls. Nothing animates on scroll:
        scroll-triggered reveals were measured to cost frames, so the rest of the page is simply there. ── */
  var rvs = [].slice.call(document.querySelectorAll('.hero .rv'));
  function revealAll() { rvs.forEach(function (el) { el.classList.add('in'); }); }
  afterIntro(function () { requestAnimationFrame(function () { requestAnimationFrame(revealAll); }); });

  /* ── Decode screenshots before they arrive. img.decode() runs off the main thread and caches
        the bitmap, so the first scroll past a big screenshot does not stall a frame. ── */
  if ('IntersectionObserver' in window && 'decode' in Image.prototype) {
    var pre = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var im = en.target; pre.unobserve(im);
        im.loading = 'eager';
        var go = function () { im.decode().catch(function () {}); };
        if (im.complete) go(); else im.addEventListener('load', go, { once: true });
      });
    }, { rootMargin: '1400px 0px' });
    document.querySelectorAll('main img[loading="lazy"]').forEach(function (im) { pre.observe(im); });
  }

  /* ── Top bar edge + current section (observers, not scroll handlers) ── */
  var bar = document.querySelector('.bar');
  var hero = document.querySelector('.hero');
  if (bar && hero && 'IntersectionObserver' in window) {
    var sentinel = document.createElement('div');
    sentinel.style.cssText = 'position:absolute;top:0;height:8px;width:1px';
    hero.prepend(sentinel);
    new IntersectionObserver(function (e) { bar.classList.toggle('edge', !e[0].isIntersecting); }).observe(sentinel);
  }
  var navLinks = [].slice.call(document.querySelectorAll('.nav a[href^="#"]'));
  if (navLinks.length && 'IntersectionObserver' in window) {
    var map = {};
    navLinks.forEach(function (a) { var s = document.querySelector(a.getAttribute('href')); if (s) map[s.id] = a; });
    var navIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var a = map[en.target.id];
        if (!a) return;
        if (en.isIntersecting) { navLinks.forEach(function (l) { l.removeAttribute('aria-current'); }); a.setAttribute('aria-current', 'true'); }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    Object.keys(map).forEach(function (id) { navIO.observe(document.getElementById(id)); });
  }

  /* ── The lamp: a glow that eases toward the pointer. One transform per frame, and the
        loop stops itself once it has caught up, so an idle page does no work. ── */
  var lamp = (function () {
    var el = document.querySelector('.lamp');
    var fine = matchMedia('(pointer: fine)');
    var x = innerWidth / 2, y = innerHeight / 3, tx = x, ty = y, raf = 0, on = false;
    function frame() {
      x += (tx - x) * 0.12; y += (ty - y) * 0.12;
      el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
      raf = (Math.abs(tx - x) + Math.abs(ty - y) > 0.5) ? requestAnimationFrame(frame) : 0;
    }
    function move(e) { tx = e.clientX; ty = e.clientY; if (!raf) raf = requestAnimationFrame(frame); }
    function sync() {
      if (!el) return;
      var want = fine.matches && !still();
      if (want === on) return;
      on = want;
      if (on) { el.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)'; addEventListener('pointermove', move, { passive: true }); el.classList.add('on'); }
      else { removeEventListener('pointermove', move); el.classList.remove('on'); if (raf) cancelAnimationFrame(raf); raf = 0; }
    }
    if (fine.addEventListener) fine.addEventListener('change', sync);
    sync();
    return { sync: sync };
  })();

  /* ── Front page / inside toggles on each case ── */
  document.querySelectorAll('.views').forEach(function (g) {
    var stage = g.previousElementSibling;
    g.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      g.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      stage.setAttribute('data-view', b.getAttribute('data-view'));
    });
  });

  /* ── Lightbox (native dialog: focus trap, Esc and inert page for free) ── */
  var dlg = document.querySelector('dialog.lb');
  var tiles = [].slice.call(document.querySelectorAll('.tile button[data-full]'));
  if (dlg && tiles.length && dlg.showModal) {
    var img = dlg.querySelector('img'), t = dlg.querySelector('#lb-t'), d = dlg.querySelector('.lb-cap span'), cur = 0, opener = null;
    var show = function (i) {
      cur = (i + tiles.length) % tiles.length;
      var b = tiles[cur];
      img.src = b.getAttribute('data-full');
      img.alt = b.querySelector('img').alt;
      t.textContent = b.getAttribute('data-title');
      d.textContent = b.getAttribute('data-desc');
    };
    tiles.forEach(function (b, i) { b.addEventListener('click', function () { opener = b; show(i); dlg.showModal(); }); });
    dlg.addEventListener('click', function (e) {
      var c = e.target.closest('[data-lb]');
      if (c) { var a = c.getAttribute('data-lb'); if (a === 'close') dlg.close(); else show(cur + (a === 'next' ? 1 : -1)); }
      else if (e.target === dlg) dlg.close();
    });
    dlg.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') show(cur + 1);
      if (e.key === 'ArrowLeft') show(cur - 1);
    });
    dlg.addEventListener('close', function () { if (opener) opener.focus(); });
  } else {
    tiles.forEach(function (b) { b.addEventListener('click', function () { location.href = b.getAttribute('data-full'); }); });
  }

  /* ── Copy email ── */
  document.querySelectorAll('[data-copy]').forEach(function (b) {
    var label = b.textContent, timer = 0;
    b.addEventListener('click', function () {
      var v = b.getAttribute('data-copy');
      var done = function (ok) { b.textContent = ok ? 'Copied' : v; clearTimeout(timer); timer = setTimeout(function () { b.textContent = label; }, 1800); };
      if (navigator.clipboard) navigator.clipboard.writeText(v).then(function () { done(true); }, function () { done(false); });
      else done(false);
    });
  });

  /* ── Business type chips (websites page): point to the closest live site ── */
  var closest = {
    beauty: ['ken.didit and Mar Latrice Styles', 'Booking, deposits and a price menu you edit from your phone.', 'https://kendidit.vercel.app'],
    food: ['Dawg City', 'Your menu, live open or closed hours, and buttons to order pickup or delivery.', 'https://dawgcity.vercel.app'],
    care: ['Essence of Childcare University', 'Tour and enrollment forms that land in your own console.', 'https://www.essencechildcare.com'],
    shop: ['a store-style sample', 'Products, sizes and a cart. Checkout turns on once your payment account is connected.', ''],
    other: ['a sample built around your business', 'Tell me what you do and what customers need to find first.', '']
  };
  var chips = document.querySelector('.chips');
  if (chips) {
    var out = document.querySelector('.closest');
    var msg = document.getElementById('f-msg');
    chips.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      chips.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      var c = closest[b.getAttribute('data-k')];
      out.textContent = '';
      out.append('Closest to yours: ');
      if (c[2]) { var a = document.createElement('a'); a.href = c[2]; a.target = '_blank'; a.rel = 'noopener'; a.textContent = c[0]; out.append(a); }
      else out.append(c[0]);
      out.append('. ' + c[1]);
      if (msg && !msg.value.trim()) msg.value = 'Business type: ' + b.textContent + '\n';
    });
  }

  /* ── Contact form: checks, honeypot, then EmailJS's REST endpoint (same account the live site uses) ── */
  var wrap = document.querySelector('[data-form-wrap]');
  if (wrap) {
    var form = wrap.querySelector('form'), sent = wrap.querySelector('.sent'), status = form.querySelector('.status');
    var btn = form.querySelector('button[type="submit"]'), btnLabel = btn.textContent;
    var f = {
      name: [form.querySelector('#f-name'), 'Please add your name.'],
      email: [form.querySelector('#f-email'), 'Please add an email I can reply to.'],
      msg: [form.querySelector('#f-msg'), 'Please write a short message.']
    };
    var q = new URLSearchParams(location.search).get('subject');
    var sel = form.querySelector('#f-subject');
    if (q && sel && sel.tagName === 'SELECT') [].forEach.call(sel.options, function (o) { if (o.text === q) sel.value = o.text; });
    var setErr = function (k, text) {
      var el = f[k][0], err = document.getElementById(el.getAttribute('aria-describedby'));
      err.textContent = text || '';
      if (text) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
    };
    var check = function () {
      var bad = null;
      Object.keys(f).forEach(function (k) {
        var el = f[k][0], v = el.value.trim(), msgText = '';
        if (!v) msgText = f[k][1];
        else if (k === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) msgText = 'That email does not look complete.';
        setErr(k, msgText);
        if (msgText && !bad) bad = el;
      });
      return bad;
    };
    Object.keys(f).forEach(function (k) { f[k][0].addEventListener('input', function () { if (f[k][0].hasAttribute('aria-invalid')) setErr(k, ''); }); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var bad = check();
      if (bad) { bad.focus(); return; }
      var trap = form.querySelector('#f-web');
      if (trap && trap.value) { form.hidden = true; sent.hidden = false; return; }
      btn.disabled = true; btn.textContent = 'Sending…'; status.textContent = '';
      fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service_id: 'service_z0m1yz6',
          template_id: 'template_3fyg1qk',
          user_id: 'sSaoxVAQolglDLhEg',
          template_params: {
            from_name: f.name[0].value.trim(),
            from_email: f.email[0].value.trim(),
            subject: sel ? sel.value : 'General question',
            message: f.msg[0].value.trim()
          }
        })
      }).then(function (r) {
        if (!r.ok) throw new Error(r.status);
        form.reset(); form.hidden = true; sent.hidden = false; sent.focus();
      }).catch(function () {
        status.textContent = 'That did not send. Please email me directly at tyrone.dunn8855@gmail.com.';
      }).then(function () { btn.disabled = false; btn.textContent = btnLabel; });
    });
    var again = wrap.querySelector('[data-again]');
    if (again) again.addEventListener('click', function () { sent.hidden = true; form.hidden = false; f.name[0].focus(); });
  }
})();

/* Tyrone Dunn v5 "Darkroom". Core page behaviour, no libraries (the scroll scenes live in scenes.js). Animations are CSS on transform or opacity;
   JS flips classes, and the few pointer-followers (cursor label, gallery spotlight) move one transform per frame
   and stop their loop once they settle. */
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
      follow.forEach(function (f) { f.sync(); });
      document.dispatchEvent(new CustomEvent('td:motion'));
    });
  }

/* ── Loader (v6): plays on every fresh load and refresh. Shows real progress (hero images + display font):
        the name develops from the bottom up, the counter runs to 100, then the door splits open.
        At least 1.3 s so it reads, at most 3.2 s so nobody waits on a slow image. Click or any key skips. ── */
  var waiting = [];
  var introOn = root.classList.contains('opening');
  function afterIntro(fn) { if (introOn) waiting.push(fn); else fn(); }
  (function () {
    var el = document.querySelector('.curtain');
    if (!introOn) return;
    if (!el) { root.classList.remove('opening'); introOn = false; return; }
    var mask = el.querySelector('.cur-mask'), maskIn = el.querySelector('.cur-mask-in'), num = el.querySelector('.cur-n');
    var imgs = [].slice.call(document.querySelectorAll('.hero img'));
    var MIN = 1300, MAX = 3200;
    var total = imgs.length + 1, done = 0, t0 = 0, painted = false, finished = false, shown = 0, target = 0, raf = 0;
    function show(f) {
      var off = ((1 - f) * 100).toFixed(2);
      mask.style.transform = 'translateY(' + off + '%)';
      maskIn.style.transform = 'translateY(-' + off + '%)';
    }
    // the fill and the counter rise together toward the real progress, but never faster than 0 -> 100 in 1.2 s,
    // so even an instant load visibly develops the name
    var lastT = 0;
    function count(t) {
      var dt = lastT ? Math.min(64, t - lastT) : 16; lastT = t;
      shown = Math.min(target, shown + Math.max(0.15, Math.min((target - shown) * 0.14, 100 * dt / 1200)));
      if (target - shown < 0.3) shown = target;
      show(shown / 100);
      var n = Math.round(shown); num.textContent = (n < 10 ? '00' : n < 100 ? '0' : '') + n;
      if (shown < target) raf = requestAnimationFrame(count); else { raf = 0; lastT = 0; if (shown >= 100 && onFull) { var f = onFull; onFull = null; f(); } }
    }
    var onFull = null;
    function to(f) { target = Math.max(target, Math.round(f * 100)); if (!raf) raf = requestAnimationFrame(count); }
    // the clock starts at the first painted frame, so the loader is always actually seen
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      t0 = performance.now(); painted = true; to(0.08);
      if (skipAsked) { shown = target = 100; show(1); num.textContent = '100'; finish(); return; }
      if (done >= total) setTimeout(finish, MIN);
      setTimeout(finish, MAX);
    }); });
    function step() {
      done++;
      to(0.08 + 0.92 * Math.min(1, done / total) * 0.9);
      if (done >= total && painted) setTimeout(finish, Math.max(0, MIN - (performance.now() - t0)));
    }
    function finish() {
      if (finished) return; finished = true;
      to(1);
      var open = function () { setTimeout(function () {
        root.classList.add('opening-out');
        if (window.__snd) window.__snd('door'); // only if sound is on and the browser already allows audio
        introOn = false;
        waiting.forEach(function (fn) { fn(); }); waiting = [];
        setTimeout(function () { root.classList.remove('opening', 'opening-out'); }, 1150);
      }, 260); };
      if (shown >= 100) open(); else onFull = open;
      // a background tab runs no animation frames: open anyway rather than wait for the fill
      setTimeout(function () { if (onFull) { var f = onFull; onFull = null; shown = target = 100; show(1); num.textContent = '100'; f(); } }, 1600);
      removeEventListener('keydown', skip); el.removeEventListener('click', skip);
      removeEventListener('wheel', hold, { passive: false }); removeEventListener('touchmove', hold, { passive: false });
    }
    var skipAsked = false;
    function skip(e) {
      if (e && e.type === 'keydown' && /^(Tab|Shift|Control|Alt|Meta)$/.test(e.key)) return;
      if (e && e.type === 'keydown') e.preventDefault(); // a skip key must not also scroll the page under the door
      if (!painted) { skipAsked = true; return; }
      shown = target = 100; show(1); num.textContent = '100'; // skipping jumps straight to a developed name
      finish();
    }
    // no scrolling under the loader (wheel, touch); it is allowed again as the door opens
    function hold(e) { e.preventDefault(); }
    addEventListener('wheel', hold, { passive: false }); addEventListener('touchmove', hold, { passive: false });
    addEventListener('keydown', skip); el.addEventListener('click', skip);
    imgs.forEach(function (im) {
      if (im.complete) step();
      else { im.addEventListener('load', step, { once: true }); im.addEventListener('error', step, { once: true }); }
    });
    var font = document.fonts && document.fonts.load ? document.fonts.load('900 100px Shoulders') : Promise.resolve();
    font.then(step, step);
    setTimeout(finish, MAX);
  })();

  /* ── Hero name rises once the display font is ready (no swap jump mid-animation) ── */
  var lit = function () { root.classList.add('lit'); };
  if (document.fonts && document.fonts.load) {
    Promise.race([document.fonts.load('900 100px Shoulders'), new Promise(function (r) { setTimeout(r, 700); })]).then(function () { afterIntro(function () { requestAnimationFrame(lit); }); });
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

  var follow = [];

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
    var cur0 = 0;
    var show = function (i) {
      cur0 = cur;
      cur = (i + tiles.length) % tiles.length;
      // v7: skip pieces the gallery filter has hidden
      for (var k = 0; k < tiles.length && tiles[cur].closest('[hidden]'); k++) cur = (cur + (i < cur0 ? -1 : 1) + tiles.length) % tiles.length;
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
      // v7: hidden field + human-speed check + one-minute cooldown (window.__tdGuard, v7.js)
      var G = window.__tdGuard, trap = form.querySelector('#f-web');
      var g = G ? G.check(form) : (trap && trap.value ? 'bot' : '');
      if (g === 'bot') { form.hidden = true; sent.hidden = false; return; }
      if (g === 'wait') { status.textContent = 'You just sent one. Give it a minute, or email me directly at tyrone.dunn8855@gmail.com.'; return; }
      btn.disabled = true; btn.textContent = 'Sending…'; status.textContent = '';
      var P = {
            from_name: f.name[0].value.trim(),
            from_email: f.email[0].value.trim(),
            subject: sel ? sel.value : 'General question',
            message: f.msg[0].value.trim()
          };
      // v7.1: through /api/send when v7.js is there (server checks, falls back to the browser send)
      (G ? G.send(P, form, 'contact') : fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ service_id: 'service_z0m1yz6', template_id: 'template_3fyg1qk', user_id: 'sSaoxVAQolglDLhEg', template_params: P })
      }).then(function (r) { if (!r.ok) throw new Error(r.status); })).then(function () {
        if (G) G.sent();
        form.reset(); form.hidden = true; sent.hidden = false; sent.focus();
      }).catch(function () {
        status.textContent = 'That did not send. Please email me directly at tyrone.dunn8855@gmail.com.';
      }).then(function () { btn.disabled = false; btn.textContent = btnLabel; });
    });
    var again = wrap.querySelector('[data-again]');
    if (again) again.addEventListener('click', function () { sent.hidden = true; form.hidden = false; f.name[0].focus(); });
  }

  /* ═══════════════ v4 additions ═══════════════ */
  var fine = matchMedia('(pointer: fine)');

  /* ── Milwaukee clock: readout in the hero and on the control room monitor ── */
  (function () {
    var long = document.querySelector('[data-clock]'), short = [].slice.call(document.querySelectorAll('[data-clock-short]'));
    if (!long && !short.length) return;
    var fmt;
    try { fmt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: '2-digit' }); } catch (e) { return; }
    function tick() {
      var t = fmt.format(new Date());
      if (long) long.textContent = 'Milwaukee · ' + t;
      short.forEach(function (el) { el.textContent = 'MKE ' + t; });
    }
    tick(); setInterval(tick, 30000);
  })();

  /* ── Sound: off by default, opt-in with the speaker button. Everything is synthesized with
        Web Audio (no audio files, nothing to license), and nothing plays until a click turns it on. ── */
  var snd = (function () {
    var btn = document.querySelector('.sound');
    var on = false, ctx = null;
    try { on = localStorage.getItem('td-sound') === 'on'; } catch (e) {}
    function ac() {
      if (!ctx) { var C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); }
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    }
    function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
    function noise(c, dur) {
      var b = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate), d = b.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      var s = c.createBufferSource(); s.buffer = b; return s;
    }
    var kinds = {
      tick: function (c, t) { var o = c.createOscillator(), g = c.createGain(); o.type = 'square'; o.frequency.value = 1800; env(g, t, 0.002, 0.05, 0.03); o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.06); },
      shutter: function (c, t) {
        [0, 0.07].forEach(function (dt, i) {
          var n = noise(c, 0.06), f = c.createBiquadFilter(), g = c.createGain();
          f.type = 'bandpass'; f.frequency.value = i ? 2400 : 3400; f.Q.value = 1.2;
          env(g, t + dt, 0.002, 0.35, 0.045); n.connect(f).connect(g).connect(c.destination); n.start(t + dt); n.stop(t + dt + 0.07);
        });
      },
      blip: function (c, t) { var o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(880, t); o.frequency.exponentialRampToValueAtTime(440, t + 0.12); env(g, t, 0.004, 0.12, 0.14); o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.2); },
      // v6: a print sliding across paper (a short, falling band of noise)
      paper: function (c, t) {
        var n = noise(c, 0.32), f = c.createBiquadFilter(), g = c.createGain();
        f.type = 'bandpass'; f.Q.value = 0.8; f.frequency.setValueAtTime(5200, t); f.frequency.exponentialRampToValueAtTime(1400, t + 0.28);
        env(g, t, 0.03, 0.09, 0.26); n.connect(f).connect(g).connect(c.destination); n.start(t); n.stop(t + 0.34);
      },
      // v6: the darkroom door: a soft low thunk, then the shutter
      door: function (c, t) {
        var o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.25);
        env(g, t, 0.004, 0.22, 0.3); o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.36);
        kinds.shutter(c, t + 0.18);
      },
      // v6: the light switch
      switch: function (c, t) {
        [0, 0.035].forEach(function (dt, i) {
          var n = noise(c, 0.03), f = c.createBiquadFilter(), g = c.createGain();
          f.type = 'highpass'; f.frequency.value = i ? 1800 : 900;
          env(g, t + dt, 0.001, i ? 0.18 : 0.28, 0.02); n.connect(f).connect(g).connect(c.destination); n.start(t + dt); n.stop(t + dt + 0.04);
        });
      },
      chime: function (c, t) { [659, 988].forEach(function (f, i) { var o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = f; env(g, t + i * 0.05, 0.005, 0.08, 0.35); o.connect(g).connect(c.destination); o.start(t + i * 0.05); o.stop(t + i * 0.05 + 0.45); }); }
    };
    var lastAt = {};
    function play(k) {
      if (!on || !kinds[k]) return;
      var now = performance.now(); if (lastAt[k] && now - lastAt[k] < 120) return; lastAt[k] = now; // no machine-gun repeats
      var c = ac(); if (!c || c.state !== 'running' && k === 'door') return; try { kinds[k](c, c.currentTime + 0.005); } catch (e) {}
    }
    // v6: room tone in the control room: two quiet low sines and filtered air, faded in only while that room is on screen
    var hum = null, humWant = 0;
    function humLevel(v) {
      humWant = v;
      if (!on) { if (hum) { hum.g.gain.setTargetAtTime(0, hum.c.currentTime, 0.2); } return; }
      var c = ac(); if (!c) return;
      if (!hum && v > 0) {
        var g = c.createGain(); g.gain.value = 0; g.connect(c.destination);
        [55, 110.4].forEach(function (f, i) { var o = c.createOscillator(), og = c.createGain(); o.frequency.value = f; og.gain.value = i ? 0.25 : 0.6; o.connect(og).connect(g); o.start(); });
        var n = noise(c, 2), lp = c.createBiquadFilter(), ng = c.createGain(); n.loop = true; lp.type = 'lowpass'; lp.frequency.value = 420; ng.gain.value = 0.35; n.connect(lp).connect(ng).connect(g); n.start();
        hum = { c: c, g: g };
      }
      if (hum) hum.g.gain.setTargetAtTime(v * 0.045, hum.c.currentTime, 0.4);
    }
    var cr = document.querySelector('.room-control');
    if (cr && 'IntersectionObserver' in window) new IntersectionObserver(function (es) { humLevel(es[0].isIntersecting ? 1 : 0); }, { threshold: 0.25 }).observe(cr);
    window.__snd = play;
    function sync() { if (btn) { btn.setAttribute('aria-pressed', String(on)); btn.setAttribute('aria-label', on ? 'Sound on. Turn sound off' : 'Sound off. Turn sound on'); } }
    if (btn) btn.addEventListener('click', function () { on = !on; try { localStorage.setItem('td-sound', on ? 'on' : 'off'); } catch (e) {} sync(); if (on) play('chime'); humLevel(humWant); });
    sync();
    document.addEventListener('click', function (e) {
      var el = e.target.closest('[data-snd]');
      if (el) play(el.getAttribute('data-snd'));
      else if (e.target.closest('.btn:not(.sound), .round, .views button, .fig-modes button, .chips button')) play('tick');
    });
    return { play: play };
  })();

  /* ── v6: lights on / off. Remembered; the lit page grows out of the switch in a circle (same-document view transition). ── */
  (function () {
    var btns = [].slice.call(document.querySelectorAll('.btn.lights'));
    if (!btns.length) return;
    var meta = document.querySelector('meta[name="theme-color"]'), dark = meta && meta.getAttribute('content');
    function sync() {
      var on = root.classList.contains('lights');
      btns.forEach(function (b) { b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', on ? 'Lights off' : 'Lights on'); });
      if (meta) meta.setAttribute('content', on ? '#eee8de' : dark);
    }
    sync();
    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        var on = !root.classList.contains('lights'), r = b.getBoundingClientRect();
        root.style.setProperty('--lx', Math.round(r.left + r.width / 2) + 'px');
        root.style.setProperty('--ly', Math.round(r.top + r.height / 2) + 'px');
        var apply = function () {
          root.classList.toggle('lights', on);
          try { localStorage.setItem('td-lights', on ? 'on' : 'off'); } catch (e) {}
          sync(); document.dispatchEvent(new CustomEvent('td:lights'));
        };
        if (window.__snd) window.__snd('switch');
        if (document.startViewTransition && !root.classList.contains('still')) {
          root.classList.add('vt-lights');
          var t = document.startViewTransition(apply);
          t.finished.then(function () { root.classList.remove('vt-lights'); }, function () { root.classList.remove('vt-lights'); });
        } else apply();
      });
    });
  })();

  /* ── v6: the photo you click grows into the case page's header (cross-document view transition).
        Only one element may carry a name, so the clicked link's image takes it and any twin gives it up. ── */
  var lastWork = null;
  document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[href^="/work/"]'); if (a) lastWork = a; }, true);
  addEventListener('pageswap', function (e) {
    if (!e.viewTransition || !lastWork) return;
    var slug = (lastWork.getAttribute('href').split('/').pop() || '').split(/[?#]/)[0], img = lastWork.querySelector('img');
    if (!slug || !img) return;
    var name = 'print-' + slug;
    [].forEach.call(document.querySelectorAll('img'), function (el) { if (el !== img && el.style.viewTransitionName === name) el.style.viewTransitionName = 'none'; });
    img.style.viewTransitionName = name;
  });

  /* ── Nav labels re-expose letter by letter on hover (fine pointers, motion on) ── */
  if (fine.matches) {
    var glyphs = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%';
    document.querySelectorAll('[data-scramble]').forEach(function (a) {
      var text = a.textContent, timer = 0;
      a.setAttribute('aria-label', text);
      a.addEventListener('pointerenter', function () {
        if (still()) return;
        var f = 0, n = text.length;
        clearInterval(timer);
        timer = setInterval(function () {
          f++;
          var out = '';
          for (var i = 0; i < n; i++) out += (i < f / 2 || text[i] === ' ') ? text[i] : glyphs[(Math.random() * glyphs.length) | 0];
          a.textContent = out;
          if (f / 2 >= n) { clearInterval(timer); a.textContent = text; }
        }, 28);
      });
      a.addEventListener('pointerleave', function () { clearInterval(timer); a.textContent = text; });
    });
  }

  /* ── Pointer followers: one transform per frame, loop stops once caught up ── */
  function follower(el, opts) {
    var x = innerWidth / 2, y = innerHeight / 2, tx = x, ty = y, raf = 0, on = false;
    var k = opts.ease || 0.2;
    function frame() {
      x += (tx - x) * k; y += (ty - y) * k;
      el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
      raf = (Math.abs(tx - x) + Math.abs(ty - y) > 0.5) ? requestAnimationFrame(frame) : 0;
    }
    function move(e) { var p = opts.map(e); tx = p[0]; ty = p[1]; if (!raf) raf = requestAnimationFrame(frame); }
    function sync() {
      var want = fine.matches && !still();
      if (want === on) return;
      on = want;
      if (on) (opts.target || window).addEventListener('pointermove', move, { passive: true });
      else { (opts.target || window).removeEventListener('pointermove', move); if (raf) cancelAnimationFrame(raf); raf = 0; if (opts.off) opts.off(); }
    }
    if (fine.addEventListener) fine.addEventListener('change', sync);
    sync();
    return { sync: sync, jump: function (e) { var p = opts.map(e); x = tx = p[0]; y = ty = p[1]; el.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)'; } };
  }

  /* cursor label: says what a click will do ("open", "drag", "view", "play", "turn") */
  (function () {
    var cur = document.querySelector('.cur');
    if (!cur) return;
    var f = follower(cur, { ease: 0.35, map: function (e) { return [e.clientX + 16, e.clientY + 18]; }, off: function () { cur.classList.remove('on'); } });
    follow.push(f);
    document.addEventListener('pointerover', function (e) {
      if (!fine.matches || still()) return;
      var t = e.target.closest('[data-cursor]');
      if (t) {
        if (!cur.classList.contains('on')) f.jump(e);
        cur.textContent = t.getAttribute('data-cursor');
        cur.classList.toggle('gallery-cur', !!t.closest('[data-gallery]'));
        cur.classList.add('on');
      } else cur.classList.remove('on');
    });
    document.addEventListener('pointerleave', function () { cur.classList.remove('on'); });
  })();

  /* gallery spotlight: a soft light on the cream wall that follows the pointer */
  (function () {
    var g = document.querySelector('[data-gallery]'), spot = g && g.querySelector('.spot');
    if (!spot) return;
    var f = follower(spot, { ease: 0.08, target: g, map: function (e) { var r = g.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, off: function () { spot.classList.remove('on'); } });
    follow.push(f);
    g.addEventListener('pointerenter', function (e) { if (fine.matches && !still()) { f.jump(e); spot.classList.add('on'); } });
    g.addEventListener('pointerleave', function () { spot.classList.remove('on'); });
  })();

  /* ── Control room channels: an ARIA tablist; switching collapses and re-opens the picture like a CRT ── */
  (function () {
    var list = document.querySelector('.channels[role="tablist"]');
    if (!list) return;
    var tabs = [].slice.call(list.querySelectorAll('[role="tab"]'));
    function select(tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab, panel = document.getElementById(t.getAttribute('aria-controls'));
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        panel.hidden = !on;
        if (on && !still()) { panel.classList.remove('switching'); void panel.offsetWidth; panel.classList.add('switching'); }
      });
      if (focus) tab.focus();
      snd.play('blip');
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { if (t.getAttribute('aria-selected') !== 'true') select(t); });
      t.addEventListener('keydown', function (e) {
        var j = null;
        if (e.key === 'ArrowRight') j = (i + 1) % tabs.length;
        else if (e.key === 'ArrowLeft') j = (i - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') j = 0;
        else if (e.key === 'End') j = tabs.length - 1;
        if (j !== null) { e.preventDefault(); select(tabs[j], true); }
      });
    });
    document.querySelectorAll('.ch').forEach(function (p) { p.addEventListener('animationend', function () { p.classList.remove('switching'); }); });
    // panels are all visible in the markup (so nothing is lost without JS); hide the inactive ones now
    tabs.forEach(function (t) { document.getElementById(t.getAttribute('aria-controls')).hidden = t.getAttribute('aria-selected') !== 'true'; });
  })();

  /* ── Lumen, pocket edition: tap the orb for light, spend light on upgrades. Saved on this device. ── */
  (function () {
    var box = document.querySelector('[data-lumen]');
    if (!box) return;
    var KEY = 'td-lumen-v1';
    var MAXN = 200, MAXL = 1e12; // caps keep every cost and income finite, even from an edited save
    var st = { light: 0, spark: 0, candle: 0, lantern: 0 };
    try { var saved = JSON.parse(localStorage.getItem(KEY) || 'null'); if (saved) Object.keys(st).forEach(function (k) { if (typeof saved[k] === 'number' && isFinite(saved[k]) && saved[k] >= 0) st[k] = Math.min(saved[k], k === 'light' ? MAXL : MAXN); }); } catch (e) {}
    ['spark', 'candle', 'lantern'].forEach(function (k) { st[k] = Math.floor(st[k]); });
    var ups = {
      spark: { base: 15, grow: 1.5 },
      candle: { base: 40, grow: 1.35 },
      lantern: { base: 400, grow: 1.4 }
    };
    var lightEl = box.querySelector('[data-light]'), rateEl = box.querySelector('[data-rate]');
    var orb = box.querySelector('.orb-btn'), pad = box.querySelector('.orb-pad');
    var nf = new Intl.NumberFormat('en-US');
    function cost(k) { return Math.floor(ups[k].base * Math.pow(ups[k].grow, st[k])); }
    function perTap() { return 1 + st.spark; }
    function perSec() { return st.candle + st.lantern * 8; }
    function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }
    function render() {
      lightEl.textContent = nf.format(Math.floor(st.light));
      rateEl.textContent = nf.format(perSec());
      box.querySelectorAll('[data-up]').forEach(function (b) {
        var k = b.getAttribute('data-up'), c = cost(k);
        b.querySelector('[data-cost]').textContent = nf.format(c);
        b.disabled = st.light < c || st[k] >= MAXN;
        b.setAttribute('aria-label', b.querySelector('b').textContent + ', owned ' + st[k] + ', costs ' + c + ' light');
      });
    }
    orb.addEventListener('click', function () {
      st.light = Math.min(MAXL, st.light + perTap());
      snd.play('tick');
      if (!still()) {
        var p = document.createElement('span'); p.className = 'pop'; p.setAttribute('aria-hidden', 'true'); p.textContent = '+' + perTap();
        p.style.left = (35 + Math.random() * 30) + '%';
        pad.appendChild(p); setTimeout(function () { p.remove(); }, 800);
      }
      render(); save();
    });
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-up]');
      if (!b) return;
      var k = b.getAttribute('data-up'), c = cost(k);
      if (st.light < c || st[k] >= MAXN) return;
      st.light -= c; st[k]++;
      snd.play('chime');
      render(); save();
    });
    // passive income ticks only while the channel is open and the tab is visible
    var last = performance.now();
    setInterval(function () {
      var now = performance.now(), dt = (now - last) / 1000; last = now;
      if (document.hidden || box.closest('[hidden]') || !perSec()) return;
      st.light = Math.min(MAXL, st.light + perSec() * Math.min(dt, 2));
      render();
    }, 500);
    setInterval(save, 5000);
    render();
  })();

  /* ── Case pages: a booking flow on a phone that holds still while the steps scroll past ── */
  document.querySelectorAll('[data-flow]').forEach(function (box) {
    var shots = [].slice.call(box.querySelectorAll('.flow-phone img')), steps = [].slice.call(box.querySelectorAll('.flow-steps li'));
    if (!shots.length || !steps.length || !('IntersectionObserver' in window)) return;
    function show(i) {
      shots.forEach(function (im, k) { im.classList.toggle('on', k === i); });
      steps.forEach(function (li, k) { li.classList.toggle('on', k === i); });
    }
    show(0);
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) show(steps.indexOf(en.target)); });
    }, { rootMargin: '-45% 0px -45% 0px' });
    steps.forEach(function (li) { io.observe(li); });
  });

  /* ── v6: phone walkthroughs (case pages). Muted loop that plays only while on screen and never in still mode;
     the button is a real pause (WCAG 2.2.2) and a pause sticks until the visitor presses play again. ── */
  (function () {
    var vids = document.querySelectorAll('video[data-walk]');
    if (!vids.length) return;
    var root = document.documentElement;
    function still() { return root.classList.contains('still'); }
    var all = [];
    vids.forEach(function (v) {
      var btn = v.parentElement.querySelector('.walk-btn'), held = false, seen = false;
      function show(p) { if (!btn) return; btn.setAttribute('aria-pressed', String(p)); btn.setAttribute('aria-label', p ? 'Pause walkthrough' : 'Play walkthrough'); }
      function play() { var pr = v.play(); show(true); if (pr && pr.catch) pr.catch(function () { show(false); }); }
      function stop() { v.pause(); show(false); }
      function want() { if (seen && !held && !still() && !document.hidden) play(); else stop(); }
      if (btn) btn.addEventListener('click', function () { if (v.paused) { held = false; play(); } else { held = true; stop(); } });
      if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { seen = es[0].isIntersecting; want(); }, { threshold: 0.4 }).observe(v);
      all.push(want); show(false);
    });
    function every() { all.forEach(function (f) { f(); }); }
    document.addEventListener('td:motion', every);
    document.addEventListener('visibilitychange', every);
  })();

})();

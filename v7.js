/* Tyrone Dunn v7 (Dec 13): phone menu, the $80 request flow, heading smear, guide light + scroll cue, gallery filter,
   form spam guard and visit counts. No libraries. Every moving part is transform/opacity (or the individual
   translate/scale properties), runs only while something is moving, and stands still when motion is off. */
(function () {
  'use strict';
  var root = document.documentElement;
  var still = function () { return root.classList.contains('still'); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var lenis = function () { return window.__lenis || null; };

  /* ── Spam guard shared by both forms: a hidden field, a human-speed check and a one-minute cooldown ── */
  var guard = window.__tdGuard = {
    born: Date.now(),
    touched: 0,
    watch: function (form) { form.addEventListener('focusin', function () { if (!guard.touched) guard.touched = Date.now(); }); },
    // 'bot' = drop quietly and show success; 'wait' = sent one a moment ago; '' = fine
    check: function (form) {
      var trap = form.querySelector('#f-web');
      if (trap && trap.value) return 'bot';
      if (!guard.touched || Date.now() - guard.touched < 2500) return 'bot';
      try { var last = +localStorage.getItem('td-sent-at') || 0; if (Date.now() - last < 60000) return 'wait'; } catch (e) {}
      return '';
    },
    sent: function () { try { localStorage.setItem('td-sent-at', String(Date.now())); } catch (e) {} },
    // v7.1: send through /api/send (server checks + Turnstile + the private EmailJS key). Until that is switched on in
    // Vercel (it answers 503 fallback) or where there is no server (localhost: 404/501), send from the browser as before.
    direct: function (params) {
      return fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ service_id: 'service_z0m1yz6', template_id: 'template_3fyg1qk', user_id: '02UG_pURKrhzKlAfP', template_params: params })
      }).then(function (r) { if (!r.ok) throw new Error(r.status); });
    },
    send: function (params, form, kind) {
      var trap = form && form.querySelector('#f-web'), ts = form && form.querySelector('[name="cf-turnstile-response"]');
      var body = { kind: kind || 'contact', from_name: params.from_name, from_email: params.from_email, subject: params.subject, message: params.message,
        website: trap ? trap.value : '', elapsed: guard.touched ? Date.now() - guard.touched : 0, token: ts ? ts.value : '' };
      return fetch('/api/send', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
        .then(function (r) {
          if (r.ok) return;
          // Browser fallback only where there is no server (local preview: 404/405/501) or it is not set up (503).
          // A real failure (502) is shown to the visitor, so every live email passes the server's checks.
          if (r.status === 404 || r.status === 405 || r.status === 501 || r.status === 503) return guard.direct(params);
          return r.json().catch(function () { return {}; }).then(function (j) {
            var e = new Error(j.error || r.status); e.user = j.error; throw e;
          });
        }, function () { return guard.direct(params); })
        // A Turnstile token works once: get a fresh one after every attempt, sent or not.
        .then(function (v) { reset(); return v; }, function (e) { reset(); throw e; });
      function reset() { if (window.turnstile && form && form.__ts != null) try { window.turnstile.reset(form.__ts); } catch (x) {} }
    }
  };

  /* ── Cloudflare Turnstile: paste the site key here once the widget exists (Cloudflare > Turnstile). Empty = off. ── */
  var TURNSTILE_SITEKEY = '0x4AAAAAAGvto_x9WAqRvGLx';
  if (TURNSTILE_SITEKEY) {
    window.__tsReady = function () {
      document.querySelectorAll('[data-form-wrap] form, [data-req] form').forEach(function (form) {
        var slot = document.createElement('div'); slot.className = 'ts-slot';
        var at = form.querySelector('.status'); if (at) at.parentNode.insertBefore(slot, at); else form.appendChild(slot);
        form.__ts = window.turnstile.render(slot, { sitekey: TURNSTILE_SITEKEY, theme: 'auto', size: form.clientWidth < 340 ? 'compact' : 'flexible' });
      });
    };
    var tss = document.createElement('script'); tss.async = true; tss.defer = true;
    tss.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=__tsReady';
    document.head.appendChild(tss);
  }

  document.querySelectorAll('[data-form-wrap] form').forEach(guard.watch);

  /* ── Phone menu: a native modal dialog (focus trap, Esc, inert page). The door closes over the page, the rooms rise. ── */
  var dlg = document.getElementById('site-menu');
  var mbtn = document.querySelector('.menu-btn');
  if (dlg && mbtn && dlg.showModal) {
    var path = location.pathname.replace(/\.html$/, '').replace(/\/index$/, '/') || '/';
    dlg.querySelectorAll('.menu-list a').forEach(function (a) {
      var u = new URL(a.href, location.href);
      if (!u.hash && (u.pathname.replace(/\.html$/, '') || '/') === path) a.setAttribute('aria-current', 'page');
    });
    var closing = 0;
    var open = function () {
      clearTimeout(closing);
      dlg.showModal();
      mbtn.setAttribute('aria-expanded', 'true');
      if (lenis()) lenis().stop();
      requestAnimationFrame(function () { requestAnimationFrame(function () { dlg.classList.add('on'); }); });
    };
    var close = function (then) {
      if (!dlg.open) { if (then) then(); return; }
      dlg.classList.remove('on');
      mbtn.setAttribute('aria-expanded', 'false');
      var done = function () { dlg.close(); if (lenis()) lenis().start(); if (then) then(); };
      if (still()) done(); else closing = setTimeout(done, 560);
    };
    mbtn.addEventListener('click', open);
    dlg.querySelector('.menu-x').addEventListener('click', function () { close(); });
    dlg.addEventListener('cancel', function (e) { e.preventDefault(); close(); });
    dlg.addEventListener('close', function () { mbtn.setAttribute('aria-expanded', 'false'); if (lenis()) lenis().start(); });
    // same-page links scroll once the door is open again; other pages navigate straight away
    dlg.addEventListener('click', function (e) {
      var a = e.target.closest('a[href]');
      if (!a) return;
      var u = new URL(a.href, location.href);
      if (u.origin === location.origin && u.pathname === location.pathname && u.hash) {
        e.preventDefault();
        var t = document.querySelector(u.hash);
        close(function () {
          if (!t) return;
          if (lenis()) lenis().scrollTo(t, { offset: -96 }); else t.scrollIntoView({ behavior: still() ? 'auto' : 'smooth' });
          history.replaceState(null, '', u.hash);
        });
      }
    });
    addEventListener('resize', function () { if (dlg.open && innerWidth > 920) close(); });
  }

  /* ── The $80 request: four steps, finished steps fold up with a Change button, the summary keeps count ── */
  var req = document.querySelector('[data-req]');
  if (req) {
    var form = req.querySelector('form'), steps = [].slice.call(req.querySelectorAll('.rq')), sent = req.querySelector('.sent');
    var side = req.querySelector('.req-side'), status = form.querySelector('.status'), submit = form.querySelector('button[type="submit"]');
    var closest = {
      beauty: ['ken.didit and Mar Latrice Styles', 'booking, deposits and a price menu you edit from your phone.', 'https://kendidit.vercel.app'],
      food: ['Dawg City', 'your menu, live open or closed hours, and buttons to order.', 'https://dawgcity.vercel.app'],
      care: ['Essence of Childcare University', 'tour and enrollment forms that land in your own console.', 'https://www.essencechildcare.com'],
      shop: ['a store-style sample', 'products, sizes and a cart. Checkout turns on once your payment account is connected.', ''],
      other: ['a sample built around your business', 'tell me what you do and what customers need to find first.', '']
    };
    var val = function (name) { var c = form.querySelector('input[name="' + name + '"]:checked'); return c ? c.value : ''; };
    var feats = function () { return [].map.call(form.querySelectorAll('input[name="feat"]:checked'), function (c) { return c.value; }); };
    var field = function (id) { return form.querySelector('#' + id); };
    var setErr = function (el, errId, text) {
      var err = document.getElementById(errId);
      if (err) err.textContent = text || '';
      if (el) { if (text) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid'); }
    };
    var emailOk = function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); };
    var summary = function (n) {
      if (n === 1) return val('kind');
      if (n === 2) { var f = feats(); return f.length ? f.length + (f.length === 1 ? ' feature' : ' features') : 'You suggest'; }
      if (n === 3) {
        var d = val('domain'), u = val('updates'), out = [];
        if (d === 'Yes, set one up') out.push('Domain at cost'); else if (d === 'I already have one') out.push('Has a domain');
        if (u.indexOf('Yes') === 0) out.push('$15/mo updates');
        return out.join(' · ') || 'No extras';
      }
      if (n === 4) return field('f-name').value.trim();
      return '';
    };
    var paint = function () {
      var k = val('kind'), f = feats(), d = val('domain'), u = val('updates');
      side.querySelector('[data-s="kind"]').textContent = k || 'Not picked yet';
      side.querySelector('[data-s="feat"]').textContent = f.length ? f.join(', ') : "I'll suggest some";
      side.querySelector('[data-s-row="domain"]').hidden = d !== 'Yes, set one up';
      side.querySelector('[data-s-row="updates"]').hidden = u.indexOf('Yes') !== 0;
      steps.forEach(function (s, i) { s.querySelector('.rq-sum').textContent = s.classList.contains('is-done') ? summary(i + 1) : ''; });
    };
    var valid = function (n, focus) {
      if (n === 1) {
        var ok = !!val('kind');
        setErr(null, 'e-kind', ok ? '' : 'Pick the closest one. "Something else" works too.');
        if (!ok && focus) form.querySelector('input[name="kind"]').focus();
        return ok;
      }
      if (n === 4) {
        var nm = field('f-name'), em = field('f-email'), bad = null;
        setErr(nm, 'e-name', nm.value.trim() ? '' : 'Please add your name.'); if (!nm.value.trim()) bad = bad || nm;
        var ev = em.value.trim(), et = !ev ? 'Please add an email I can reply to.' : emailOk(ev) ? '' : 'That email does not look complete.';
        setErr(em, 'e-email', et); if (et) bad = bad || em;
        if (bad && focus) bad.focus();
        return !bad;
      }
      return true;
    };
    var openStep = function (n, focus) {
      steps.forEach(function (s, i) { s.classList.toggle('is-open', i + 1 === n); });
      paint();
      if (focus) {
        var s = steps[n - 1], first = s.querySelector('.rq-body input:not([type="hidden"]):not([tabindex="-1"]), .rq-body textarea');
        var top = s.getBoundingClientRect().top;
        if (top < 70 || top > innerHeight * 0.6) { if (lenis()) lenis().scrollTo(s, { offset: -110 }); else s.scrollIntoView({ block: 'start', behavior: still() ? 'auto' : 'smooth' }); }
        if (first) first.focus({ preventScroll: true });
      }
    };
    req.classList.add('req-on');
    steps.forEach(function (s, i) {
      var n = i + 1;
      var next = s.querySelector('.rq-next');
      if (next) next.addEventListener('click', function () {
        if (!valid(n, true)) return;
        s.classList.add('is-done');
        var to = 0;
        for (var j = 0; j < steps.length; j++) if (!steps[j].classList.contains('is-done')) { to = j + 1; break; }
        openStep(to || 4, true);
      });
      s.querySelector('.rq-change').addEventListener('click', function () { openStep(n, true); });
    });
    form.addEventListener('change', function (e) {
      var t = e.target;
      if (t.name === 'kind') {
        setErr(null, 'e-kind', '');
        var c = closest[t.getAttribute('data-k')], out = req.querySelector('.closest');
        out.textContent = 'Closest to yours: ';
        if (c[2]) { var a = document.createElement('a'); a.href = c[2]; a.target = '_blank'; a.rel = 'noopener'; a.textContent = c[0]; out.append(a); } else out.append(c[0]);
        out.append(', with ' + c[1]);
      }
      paint();
    });
    form.addEventListener('input', function (e) {
      if (e.target.id === 'f-name' && e.target.hasAttribute('aria-invalid')) setErr(e.target, 'e-name', '');
      if (e.target.id === 'f-email' && e.target.hasAttribute('aria-invalid')) setErr(e.target, 'e-email', '');
    });
    guard.watch(form);
    var label = submit.textContent;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!valid(1, false)) { openStep(1, true); valid(1, true); return; }
      if (!valid(4, true)) { openStep(4, false); return; }
      var done = function () { form.hidden = true; side.hidden = true; sent.hidden = false; sent.focus(); };
      var g = guard.check(form);
      if (g === 'bot') { done(); return; }
      if (g === 'wait') { status.textContent = 'You just sent one. Give it a minute, or email me directly at tyrone.dunn8855@gmail.com.'; return; }
      var f = feats(), biz = field('f-biz').value.trim(), notes = field('f-msg').value.trim();
      var lines = [
        'Business type: ' + val('kind'),
        'Business name: ' + (biz || '(not given)'),
        'Features: ' + (f.length ? f.join(', ') : 'Not sure yet, suggest some'),
        'Own domain: ' + val('domain'),
        'Updates ($15 a month): ' + val('updates'),
        '',
        'Notes: ' + (notes || '(none)'),
        '',
        'Sent from the $80 request form on tdunndev.vercel.app/websites'
      ];
      submit.disabled = true; submit.textContent = 'Sending…'; status.textContent = '';
      guard.send({
        from_name: field('f-name').value.trim(),
        from_email: field('f-email').value.trim(),
        subject: 'Website request: ' + (biz || val('kind')),
        message: lines.join('\n')
      }, form, 'request').then(function () {
        guard.sent();
        form.reset(); steps.forEach(function (s) { s.classList.remove('is-done'); }); openStep(1, false);
        req.querySelector('.closest').textContent = '';
        done();
      }).catch(function (err) {
        status.textContent = (err && err.user ? err.user + ' ' : 'That did not send. ') + 'You can also email me directly at tyrone.dunn8855@gmail.com.';
      }).then(function () { submit.disabled = false; submit.textContent = label; });
    });
    sent.querySelector('[data-again]').addEventListener('click', function () { sent.hidden = true; form.hidden = false; side.hidden = false; paint(); form.querySelector('input[name="kind"]').focus(); });
    paint();
  }

  /* ── Gallery: filter by kind; the count in the title follows ── */
  var gal = document.querySelector('.gal');
  var gf = document.querySelector('.gal-filter');
  if (gal && gf) {
    var live = document.querySelector('[data-gal-count]');
    gf.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      var k = b.getAttribute('data-f'), n = 0;
      gf.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      gal.querySelectorAll('li').forEach(function (li) { var on = k === 'all' || li.getAttribute('data-k') === k; li.hidden = !on; if (on) n++; });
      if (live) live.textContent = 'Showing ' + n + ' pieces.';
      if (window.ScrollTrigger) window.ScrollTrigger.refresh();
    });
  }

  /* v8 (Dec 14): the clean rebuild retires the smear, the film roll, hold-to-develop, the hover lens and the dot portrait. */
  if (!root.classList.contains('v8')) {
  /* ── Scroll: the cue hides once you start, headings smear with speed, the guide light travels to the contact form ── */
  var heads = [].slice.call(document.querySelectorAll('.h-sec, .price-hero'));
  var seen = [];
  if ('IntersectionObserver' in window && heads.length) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        var i = seen.indexOf(en.target);
        if (en.isIntersecting && i < 0) { seen.push(en.target); en.target.classList.add('smear'); }
        if (!en.isIntersecting && i >= 0) { seen.splice(i, 1); en.target.classList.remove('smear'); en.target.style.translate = ''; en.target.style.scale = ''; }
      });
    });
    heads.forEach(function (h) { io.observe(h); });
  }
  var end = document.getElementById('reach') || document.getElementById('start');
  var guide = null, endTop = 0, gx = 20;
  var measure = function () {
    if (end) endTop = end.getBoundingClientRect().top + scrollY - innerHeight * 0.55;
    var w = document.querySelector('main .wrap, .wrap'); gx = w ? Math.max(10, w.getBoundingClientRect().left / 2) : 20;
    if (guide) guide.style.left = (gx - 8).toFixed(1) + 'px';
  };
  if (end && !document.querySelector('.gal')) {
    // v7.1: a film canister in the left gutter; the film unrolls down to the contact form as you read
    guide = document.createElement('div');
    guide.className = 'roll'; guide.setAttribute('aria-hidden', 'true');
    guide.innerHTML = '<svg class="roll-can" viewBox="0 0 28 34"><rect x="3" y="4" width="22" height="26" rx="3"/><rect x="9" y="0" width="10" height="5" rx="1"/><path d="M6 12h16M6 22h16"/></svg><div class="roll-film"><div class="roll-strip"><b></b></div></div>';
    document.body.appendChild(guide);
    var strip = guide.querySelector('.roll-strip');
    measure();
    addEventListener('resize', measure);
    addEventListener('load', measure);
    setTimeout(measure, 3000);
  }
  var lastY = scrollY, vel = 0, gy = -1, raf = 0, scrolled = false, landed = false;
  var frame = function () {
    raf = 0;
    var y = scrollY, d = y - lastY; lastY = y;
    var lv = lenis() && typeof lenis().velocity === 'number' ? lenis().velocity : d;
    vel += (clamp(lv, -70, 70) - vel) * 0.22;
    var moving = Math.abs(vel) > 0.08;
    if (!still()) {
      var off = clamp(vel * 0.3, -16, 16), sc = 1 + Math.min(Math.abs(vel) / 70, 1) * 0.06;
      for (var i = 0; i < seen.length; i++) {
        if (moving) { seen[i].style.translate = '0 ' + off.toFixed(2) + 'px'; seen[i].style.scale = '1 ' + sc.toFixed(4); }
        else { seen[i].style.translate = ''; seen[i].style.scale = ''; }
      }
    }
    if (guide) {
      var p = endTop > 0 ? clamp(y / endTop, 0, 1) : 1;
      var show = !still() && y > 60 && p < 1 && innerWidth > 760;
      if (show !== guide.classList.contains('on')) guide.classList.toggle('on', show);
      var land = p >= 1;
      if (land !== landed) { landed = land; end.classList.toggle('landed', land); }
      gy = gy < 0 ? p : gy + (p - gy) * 0.16;
      strip.style.transform = 'translate3d(0,' + ((gy - 1) * 100).toFixed(2) + '%,0)';
      if (Math.abs(p - gy) > 0.0005) moving = true;
    }
    if (moving) raf = requestAnimationFrame(frame);
  };
  var kick = function () {
    var s = scrollY > 40;
    if (s !== scrolled) { scrolled = s; root.classList.toggle('scrolled', s); }
    if (!raf) raf = requestAnimationFrame(frame);
  };
  addEventListener('scroll', kick, { passive: true });
  document.addEventListener('td:motion', function () {
    if (still()) seen.forEach(function (h) { h.style.translate = ''; h.style.scale = ''; });
    kick();
  });
  kick();

  /* ── Case pages: hold to develop. The inside print starts undeveloped; hold the button (or Space/Enter) and it
        comes up in the tray. Let go early and it fades back. Motion off: it is simply developed. ── */
  document.querySelectorAll('.case-print.dev').forEach(function (fig) {
    if (still() || !fig.querySelector('img')) return;
    fig.classList.add('undev'); fig.style.setProperty('--dev', '0'); fig.setAttribute('tabindex', '-1');
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'dev-btn';
    b.innerHTML = '<span class="dev-ring" aria-hidden="true"><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="18"/></svg></span><span class="dev-t">Hold to develop</span>';
    fig.appendChild(b);
    var v = 0, hold = false, rq = 0, last = 0;
    var finish = function () {
      hold = false; fig.classList.remove('undev'); fig.style.removeProperty('--dev');
      var had = document.activeElement === b; b.remove(); if (had) fig.focus({ preventScroll: true });
      if (window.__snd) try { window.__snd('shutter'); } catch (e) {}
    };
    var step = function (t) {
      rq = 0;
      var dt = last ? Math.min((t - last) / 1000, 0.05) : 0; last = t;
      v = clamp(v + (hold ? dt / 1.3 : -dt / 0.9), 0, 1);
      fig.style.setProperty('--dev', v.toFixed(3));
      if (v >= 1) { finish(); return; }
      if (hold || v > 0) rq = requestAnimationFrame(step); else last = 0;
    };
    var on = function () { hold = true; b.querySelector('.dev-t').textContent = 'Keep holding'; if (!rq) { last = 0; rq = requestAnimationFrame(step); } };
    var off = function () { if (!hold) return; hold = false; b.querySelector('.dev-t').textContent = 'Hold to develop'; if (!rq) rq = requestAnimationFrame(step); };
    b.addEventListener('pointerdown', function (e) { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (x) {} on(); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (k) { b.addEventListener(k, off); });
    b.addEventListener('keydown', function (e) { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); on(); } });
    b.addEventListener('keyup', function (e) { if (e.key === ' ' || e.key === 'Enter') off(); });
    b.addEventListener('blur', off);
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    document.addEventListener('td:motion', function () { if (still() && fig.classList.contains('undev')) finish(); });
  });

  /* ── Hero prints: hover one and a circle shows the live site under the photo (mouse only, motion on) ── */
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) document.querySelectorAll('.tp[data-inside]').forEach(function (fig) {
    var base = fig.querySelector('img'), lens = null, rq = 0, mx = 0, my = 0;
    var place = function () { rq = 0; fig.style.setProperty('--lx', mx + 'px'); fig.style.setProperty('--ly', my + 'px'); };
    fig.addEventListener('pointerenter', function () {
      if (still() || !base) return;
      if (!lens) {
        lens = document.createElement('img'); lens.className = 'tp-in'; lens.alt = ''; lens.decoding = 'async';
        lens.src = fig.getAttribute('data-inside'); base.insertAdjacentElement('afterend', lens);
      }
      lens.style.cssText = 'left:' + base.offsetLeft + 'px;top:' + base.offsetTop + 'px;width:' + base.offsetWidth + 'px;height:' + base.offsetHeight + 'px';
      fig.classList.add('peek');
    });
    // offsetX/Y are in the print's own (rotated) space, so the circle sits under the pointer at any tilt
    fig.addEventListener('pointermove', function (e) {
      if (!lens) return;
      if (e.target === fig) { mx = e.offsetX - base.offsetLeft; my = e.offsetY - base.offsetTop; }
      else if (e.target === base) { mx = e.offsetX; my = e.offsetY; } else return;
      if (!rq) rq = requestAnimationFrame(place);
    }, { passive: true });
    fig.addEventListener('pointerleave', function () { fig.classList.remove('peek'); });
  });

  /* ── About: me, in dots. 4,700 dots baked from my photo (build/v5/bake_me.py). They push away from the cursor
        (or a tap) and spring home. Frames run only while dots are moving; motion off draws one still frame. ── */
  var dm = document.querySelector('[data-dotme]');
  if (dm && window.fetch && 'IntersectionObserver' in window) (function () {
    var cv = document.createElement('canvas'), ctx = cv.getContext('2d');
    if (!ctx) return;
    var N = 0, cols = 0, rows = 0, hx, hy, x, y, vx, vy, rad, col, buckets = [], W = 0, H = 0, cell = 1, dpr = 1;
    var px = -1e4, py = -1e4, rq = 0, ready = false, introDone = false, img = dm.querySelector('img');
    cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', img ? img.alt + ', drawn in dots' : 'Tyrone Dunn, drawn in dots');
    var colors = function () {
      var lit = root.classList.contains('lights'), map = {}; buckets = [];
      for (var i = 0; i < N; i++) {
        var r = col[i * 3], g = col[i * 3 + 1], b = col[i * 3 + 2];
        if (lit) { r *= 0.8; g *= 0.8; b *= 0.85; } else { r = 52 + r * 0.82; g = 48 + g * 0.82; b = 70 + b * 0.78; }
        var k = (r >> 5) * 64 + (g >> 5) * 8 + (b >> 5);
        if (!map[k]) { map[k] = { n: 0, r: 0, g: 0, b: 0, ids: [] }; buckets.push(map[k]); }
        var m = map[k]; m.n++; m.r += r; m.g += g; m.b += b; m.ids.push(i);
      }
      buckets.forEach(function (m) { m.fill = 'rgb(' + Math.round(m.r / m.n) + ',' + Math.round(m.g / m.n) + ',' + Math.round(m.b / m.n) + ')'; });
    };
    var size = function () {
      W = dm.clientWidth; H = W * rows / cols; cell = W / cols;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.height = H + 'px';
      for (var i = 0; i < N; i++) { var ox = x[i] - hx[i], oy = y[i] - hy[i]; hx[i] = (dataX[i] + 0.5) * cell; hy[i] = (dataY[i] + 0.5) * cell; x[i] = hx[i] + ox; y[i] = hy[i] + oy; }
      draw();
    };
    var dataX, dataY;
    var draw = function () {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      for (var j = 0; j < buckets.length; j++) {
        var m = buckets[j], ids = m.ids; ctx.fillStyle = m.fill; ctx.beginPath();
        for (var k = 0; k < ids.length; k++) { var i = ids[k], r = rad[i] * cell; ctx.moveTo(x[i] + r, y[i]); ctx.arc(x[i], y[i], r, 0, 6.2832); }
        ctx.fill();
      }
    };
    var frame = function () {
      rq = 0;
      var R = cell * 9, R2 = R * R, energy = 0;
      for (var i = 0; i < N; i++) {
        var dx = x[i] - px, dy = y[i] - py, d2 = dx * dx + dy * dy;
        if (d2 < R2 && d2 > 0.01) { var d = Math.sqrt(d2), f = (1 - d / R) * cell * 0.9; vx[i] += dx / d * f; vy[i] += dy / d * f; }
        vx[i] = (vx[i] + (hx[i] - x[i]) * 0.07) * 0.84; vy[i] = (vy[i] + (hy[i] - y[i]) * 0.07) * 0.84;
        x[i] += vx[i]; y[i] += vy[i];
        energy += Math.abs(vx[i]) + Math.abs(vy[i]);
      }
      draw();
      if (energy > 0.4 * N * 0.01 || px > -1e3) rq = requestAnimationFrame(frame);
    };
    var kick = function () { if (!rq && ready && !still()) rq = requestAnimationFrame(frame); };
    var init = function (buf) {
      var dv = new DataView(buf); cols = dv.getUint16(0, true); rows = dv.getUint16(2, true);
      var u = new Uint8Array(buf, 4); N = Math.floor(u.length / 6);
      hx = new Float32Array(N); hy = new Float32Array(N); x = new Float32Array(N); y = new Float32Array(N);
      vx = new Float32Array(N); vy = new Float32Array(N); rad = new Float32Array(N); col = new Uint8Array(N * 3);
      dataX = new Uint8Array(N); dataY = new Uint8Array(N);
      for (var i = 0; i < N; i++) {
        dataX[i] = u[i * 6]; dataY[i] = u[i * 6 + 1];
        col[i * 3] = u[i * 6 + 2]; col[i * 3 + 1] = u[i * 6 + 3]; col[i * 3 + 2] = u[i * 6 + 4];
        rad[i] = 0.2 + 0.24 * u[i * 6 + 5] / 255;
      }
      colors();
      dm.insertBefore(cv, dm.firstChild); dm.classList.add('on');
      var cap = dm.querySelector('figcaption');
      if (cap) cap.textContent = still() ? 'Me, in dots.' : matchMedia('(hover: hover)').matches ? 'Me, in dots. Move your cursor through them.' : 'Me, in dots. Tap them.';
      size();
      // first look: the dots fly in from a loose cloud and settle into the photo
      if (!still()) for (var k = 0; k < N; k++) { x[k] = hx[k] + (Math.random() - 0.5) * W * 0.9; y[k] = hy[k] + (Math.random() - 0.5) * H * 0.6; }
      else { for (var q = 0; q < N; q++) { x[q] = hx[q]; y[q] = hy[q]; } }
      ready = true; draw(); kick();
      addEventListener('resize', size);
      document.addEventListener('td:lights', function () { colors(); draw(); });
      document.addEventListener('td:motion', function () { if (still()) { for (var q = 0; q < N; q++) { x[q] = hx[q]; y[q] = hy[q]; vx[q] = vy[q] = 0; } draw(); } });
    };
    var at = function (e) { var r = cv.getBoundingClientRect(); px = e.clientX - r.left; py = e.clientY - r.top; kick(); };
    cv.addEventListener('pointermove', function (e) { if (!still()) at(e); }, { passive: true });
    cv.addEventListener('pointerleave', function () { px = py = -1e4; });
    cv.addEventListener('pointerdown', function (e) { if (still() || e.pointerType === 'mouse') return; at(e); setTimeout(function () { px = py = -1e4; }, 260); });
    var io = new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) return;
      io.disconnect();
      fetch(dm.getAttribute('data-dotme')).then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(init).catch(function () {});
    }, { rootMargin: '0px 0px 200px 0px' });
    io.observe(dm);
  })();
  } /* end: retired in v8 */

  /* ── Visit counts: Vercel Web Analytics (no cookies). Only on the live site, never on localhost. ── */
  if (/\.vercel\.app$/.test(location.hostname)) {
    window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
    var va = document.createElement('script'); va.defer = true; va.src = '/_vercel/insights/script.js';
    document.head.appendChild(va);
  }
})();

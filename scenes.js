/* Tyrone Dunn v5: the scroll scenes. GSAP + ScrollTrigger + SplitText, smooth scroll by Lenis.
   Every pinned scene is position: sticky inside a tall wrapper (CSS, under html.gs); GSAP only scrubs transform and opacity.
   Motion off (footer toggle or the OS setting) tears all of it down and the page falls back to the still layout. */
(function () {
  'use strict';
  var root = document.documentElement;
  var G = window.gsap, ST = window.ScrollTrigger, Split = window.SplitText;
  if (!G || !ST) return; // the still layout is the complete page
  G.registerPlugin(ST);
  if (Split) G.registerPlugin(Split);
  var still = function () { return root.classList.contains('still'); };
  var q = function (s, r) { return (r || document).querySelector(s); };
  var qa = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var mm = null, lenis = null, tick = null, ac = null, seqST = null; // ac: listeners added by a setup, removed on teardown

  /* ── Lenis: smooth wheel scrolling. Touch scrolling stays native. ── */
  function startLenis() {
    if (!window.Lenis || lenis) return;
    lenis = new window.Lenis({ lerp: 0.12, smoothWheel: true, anchors: { offset: -96 }, autoRaf: false });
    lenis.on('scroll', ST.update);
    tick = function (t) { lenis.raf(t * 1000); };
    G.ticker.add(tick);
    G.ticker.lagSmoothing(0);
    window.__lenis = lenis;
    // v6: no scrolling under the loader; it starts as the door opens
    if (root.classList.contains('opening') && !root.classList.contains('opening-out')) {
      lenis.stop();
      var mo = new MutationObserver(function () {
        if (!root.classList.contains('opening') || root.classList.contains('opening-out')) { mo.disconnect(); if (lenis) lenis.start(); }
      });
      mo.observe(root, { attributes: true, attributeFilter: ['class'] });
    }
  }
  function stopLenis() {
    if (!lenis) return;
    G.ticker.remove(tick); lenis.destroy(); lenis = null; window.__lenis = null;
    G.ticker.lagSmoothing(500, 33);
  }
  // Lenis scrolls in-page links itself, so move keyboard focus to the target too (skip link, nav)
  document.addEventListener('click', function (e) {
    if (!lenis) return;
    var a = e.target.closest('a[href^="#"]'), id = a && a.getAttribute('href').slice(1);
    var t = id && document.getElementById(id);
    if (!t) return;
    if (!t.hasAttribute('tabindex') && !/^(A|BUTTON|INPUT|SELECT|TEXTAREA)$/.test(t.tagName)) t.setAttribute('tabindex', '-1');
    t.focus({ preventScroll: true });
  });
  // a modal lightbox must not scroll the page behind it
  var dlg = q('dialog.lb');
  if (dlg) new MutationObserver(function () { if (lenis) { if (dlg.open) lenis.stop(); else lenis.start(); } }).observe(dlg, { attributes: true, attributeFilter: ['open'] });

  /* ── Hero: the prints on the table. Desktop: the lead print lifts to fill the screen. ── */
  function hero(desk) {
    var h = q('[data-hero]');
    if (!h) return;
    var prints = qa('.tp', h), lead = q('.tp-lead', h), copy = q('.hero-copy', h), cap = q('.lift-cap', h), table = q('.table', h);
    if (!desk) {
      prints.forEach(function (p, i) {
        G.to(p, { yPercent: i % 2 ? -10 : -20, ease: 'none', scrollTrigger: { trigger: table, start: 'top bottom', end: 'bottom top', scrub: true } });
      });
      return;
    }
    var img = q('img', lead);
    // where the lead print must move so its photo covers the viewport (scaling happens around the print's centre)
    function fit() {
      var W = table.clientWidth, H = table.clientHeight;
      var w = lead.offsetWidth, hh = lead.offsetHeight, iw = img.offsetWidth, ih = img.offsetHeight;
      var s = Math.max(W / iw, H / ih) * 1.03;
      var cx = lead.offsetLeft + w / 2, cy = lead.offsetTop + hh / 2;
      var icx = lead.offsetLeft + img.offsetLeft + iw / 2, icy = lead.offsetTop + img.offsetTop + ih / 2;
      return { s: s, x: W / 2 - cx - s * (icx - cx), y: H / 2 - cy - s * (icy - cy) };
    }
    var others = prints.filter(function (p) { return p !== lead; });
    var tl = G.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: h, start: 'top top', end: 'bottom bottom', scrub: 0.6, invalidateOnRefresh: true }
    });
    tl.to(copy, { y: -140, opacity: 0, duration: 0.32 }, 0)
      .to(others, {
        x: function (i, el) { return (el.offsetLeft + el.offsetWidth / 2 - table.clientWidth / 2) * 0.9; },
        y: function (i, el) { return (el.offsetTop + el.offsetHeight / 2 - table.clientHeight / 2) * 0.9 - 160; },
        rotation: function (i) { return (i % 2 ? 1 : -1) * 22; },
        opacity: 0, duration: 0.5
      }, 0.04)
      .to(lead, { x: function () { return fit().x; }, y: function () { return fit().y; }, scale: function () { return fit().s; }, rotation: 0, duration: 0.62 }, 0.08)
      .to(q('.dim', lead), { opacity: 0, duration: 0.45 }, 0.12)
      .to(cap, { opacity: 1, duration: 0.18 }, 0.7)
      .call(function () { if (window.__snd) window.__snd('shutter'); }, null, 0.68)
      .to({}, { duration: 0.12 });
    if (matchMedia('(pointer: fine)').matches) dragPrints(h, prints, table);
  }

  /* ── v6: pick the prints up off the table and toss them (desktop, before scrolling). Uses the CSS translate/rotate
        properties, which stack under GSAP's transform, and slides everything back the moment scrolling starts
        so the lead print still lands exactly full screen. ── */
  function dragPrints(h, prints, table) {
    var sig = ac.signal, top = 10;
    var st = prints.map(function (el) { return { el: el, x: 0, y: 0, r: 0 }; });
    function put(d) { d.el.style.translate = d.x.toFixed(1) + 'px ' + d.y.toFixed(1) + 'px'; d.el.style.rotate = d.r.toFixed(2) + 'deg'; }
    var settled = true;
    function settle() {
      if (settled) return; settled = true;
      st.forEach(function (d) { G.killTweensOf(d); G.to(d, { x: 0, y: 0, r: 0, duration: 0.55, ease: 'power3.out', onUpdate: put, onUpdateParams: [d] }); });
    }
    ST.create({ trigger: h, start: 'top top-=4', onEnter: settle });
    st.forEach(function (d) {
      var el = d.el, id = null, px = 0, py = 0, vx = 0, vy = 0, lt = 0;
      el.setAttribute('data-cursor', 'drag');
      el.addEventListener('pointerdown', function (e) {
        if (scrollY > 4 || e.button !== 0) return;
        id = e.pointerId; el.setPointerCapture(id); e.preventDefault();
        G.killTweensOf(d); settled = false;
        px = e.clientX; py = e.clientY; vx = vy = 0; lt = performance.now();
        el.style.zIndex = ++top; el.classList.add('held');
        if (window.__snd) window.__snd('tick');
      }, { signal: sig });
      el.addEventListener('pointermove', function (e) {
        if (e.pointerId !== id) return;
        var now = performance.now(), dt = Math.max(1, now - lt), dx = e.clientX - px, dy = e.clientY - py;
        d.x += dx; d.y += dy; d.r += dx * 0.04;
        vx = vx * 0.6 + (dx / dt) * 16 * 0.4; vy = vy * 0.6 + (dy / dt) * 16 * 0.4;
        px = e.clientX; py = e.clientY; lt = now; put(d);
      }, { signal: sig });
      function drop(e) {
        if (e.pointerId !== id) return;
        id = null; el.classList.remove('held');
        var W = table.clientWidth, H = table.clientHeight;
        var tx = Math.max(-W * 0.45, Math.min(W * 0.45, d.x + vx * 14)), ty = Math.max(-H * 0.4, Math.min(H * 0.4, d.y + vy * 14));
        G.to(d, { x: tx, y: ty, r: d.r + vx * 1.2, duration: 0.9, ease: 'power3.out', onUpdate: put, onUpdateParams: [d] });
        if (window.__snd && Math.abs(vx) + Math.abs(vy) > 2) window.__snd('paper');
      }
      el.addEventListener('pointerup', drop, { signal: sig });
      el.addEventListener('pointercancel', drop, { signal: sig });
    });
    sig.addEventListener('abort', function () {
      st.forEach(function (d) { G.killTweensOf(d); d.el.style.translate = d.el.style.rotate = d.el.style.zIndex = ''; d.el.classList.remove('held'); d.el.removeAttribute('data-cursor'); });
    });
  }

  /* ── Film stock: one phone holds still, five sites pass through it, the room takes each client's colour ── */
  function film() {
    var f = q('[data-film]');
    if (!f) return;
    var items = qa('.film-item', f), tints = qa('.film-tints i', f), n = q('[data-film-n]', f), cur = -1;
    function mark(i) {
      if (i === cur) return; cur = i;
      if (n) n.textContent = '0' + (i + 1);
      items.forEach(function (it, k) { it.classList.toggle('on', k === i); });
    }
    G.set(items[0], { autoAlpha: 1 });
    G.set(tints[0], { opacity: 0.42 });
    mark(0);
    var tl = G.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: f, start: 'top top', end: 'bottom bottom', scrub: 0.5,
        onUpdate: function (self) { mark(Math.min(items.length - 1, Math.floor(self.progress * items.length))); }
      }
    });
    items.forEach(function (it, i) {
      if (!i) return;
      var prev = items[i - 1], s = i - 0.3;
      tl.to(q('.film-l', prev), { yPercent: -35, opacity: 0, duration: 0.5 }, s)
        .to(q('.film-r', prev), { yPercent: -35, opacity: 0, duration: 0.5 }, s)
        .to(q('.film-phone', prev), { y: -70, opacity: 0, duration: 0.5 }, s)
        .set(prev, { autoAlpha: 0 }, s + 0.5)
        .set(it, { autoAlpha: 1 }, s)
        .from(q('.film-l', it), { yPercent: 35, opacity: 0, duration: 0.5 }, s + 0.05)
        .from(q('.film-r', it), { yPercent: 35, opacity: 0, duration: 0.5 }, s + 0.1)
        .from(q('.film-phone', it), { y: 90, opacity: 0, duration: 0.5 }, s)
        .to(tints[i - 1], { opacity: 0, duration: 0.5 }, s)
        .to(tints[i], { opacity: 0.42, duration: 0.5 }, s);
    });
    tl.to({}, { duration: 0.6 });
    // keyboard: tabbing to a phone scrolls the scene to it
    items.forEach(function (it, i) {
      q('.film-phone', it).addEventListener('focus', function () {
        var st = tl.scrollTrigger; if (!st) return;
        var y = st.start + (st.end - st.start) * ((i + 0.5) / items.length);
        if (lenis) lenis.scrollTo(y, { immediate: true }); else window.scrollTo(0, y);
      }, { signal: ac.signal });
    });
  }

  /* ── Statement lines fill word by word (opacity only) ── */
  var splits = [];
  function fills() {
    if (!Split) return;
    qa('[data-fill]').forEach(function (el) {
      var sp = new Split(el, { type: 'words', wordsClass: 'word' });
      splits.push(sp);
      G.fromTo(qa('.word, .inl', el), { opacity: 0.16 }, {
        opacity: 1, ease: 'none', stagger: 0.12,
        scrollTrigger: { trigger: el, start: 'top 88%', end: 'bottom 50%', scrub: true }
      });
    });
  }

  /* ── Small reveals: dashboard bars draw in, stats and process prints rise ── */
  function reveals() {
    qa('.bars i').forEach(function (b) {
      G.from(b, { scaleX: 0, duration: 1.2, ease: 'power3.out', scrollTrigger: { trigger: b, start: 'top 92%', once: true } });
    });
    qa('.stats > div, .process li').forEach(function (el, i) {
      G.from(el, { y: 50, opacity: 0, duration: 0.9, ease: 'power3.out', delay: (i % 4) * 0.08, scrollTrigger: { trigger: el, start: 'top 92%', once: true } });
    });
  }

  /* ── Transitions (v6): headings rise out of a mask line by line, section labels follow,
        prints wipe up into view like paper coming out of the tray, and the footer DUNN rises letter by letter.
        Each plays once as it enters. ── */
  function transitions() {
    if (Split) qa('.h-sec').forEach(function (el) {
      var sp = new Split(el, { type: 'lines', mask: 'lines', linesClass: 'ln' });
      splits.push(sp);
      G.from(sp.lines, { yPercent: 115, duration: 1.1, ease: 'expo.out', stagger: 0.09, scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
    });
    qa('.sec-num, .sec-head .lede').forEach(function (el) {
      G.from(el, { y: 24, opacity: 0, duration: 0.9, ease: 'power3.out', delay: el.classList.contains('lede') ? 0.18 : 0, scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
    });
    qa('.process img, .collage .tile, .hud-frame, .atlas-map, .dash > li').forEach(function (el, i) {
      G.fromTo(el, { clipPath: 'inset(100% 0% 0% 0%)' }, {
        clipPath: 'inset(0% 0% 0% 0%)', duration: 1.25, ease: 'expo.out', delay: (i % 3) * 0.06, clearProps: 'clipPath',
        onStart: function () { if (window.__snd) window.__snd('paper'); },
        scrollTrigger: { trigger: el, start: 'top 92%', once: true }
      });
    });
    // light leaks bloom and fade as each doorway crosses the middle of the screen
    qa('.leak i').forEach(function (el) {
      G.timeline({ scrollTrigger: { trigger: el.parentNode, start: 'top 85%', end: 'top 15%', scrub: true } })
        .fromTo(el, { opacity: 0 }, { opacity: 1, ease: 'sine.inOut', duration: 1 })
        .to(el, { opacity: 0, ease: 'sine.inOut', duration: 1 });
    });
    var fm = q('.foot-mark');
    if (fm && Split && !fm.classList.contains('painted')) {
      var sp = new Split(q('.dunn-type', fm), { type: 'chars', mask: 'chars' });
      splits.push(sp);
      G.from(sp.chars, { yPercent: 105, duration: 1.3, ease: 'expo.out', stagger: 0.07, scrollTrigger: { trigger: fm, start: 'top 95%', once: true } });
    } else if (fm) {
      G.from(fm, { yPercent: 18, opacity: 0, duration: 1.3, ease: 'expo.out', scrollTrigger: { trigger: fm, start: 'top 95%', once: true } });
    }
  }

  /* ── v6: About contact sheet slides sideways while the page scrolls down (desktop) ── */
  function story(desk) {
    var box = q('[data-story]'); if (!box || !desk) return;
    var track = q('.story-track', box);
    G.to(track, {
      x: function () { return -Math.max(0, track.scrollWidth - innerWidth); }, ease: 'none',
      scrollTrigger: { trigger: box, start: 'top top', end: 'bottom bottom', scrub: 0.5, invalidateOnRefresh: true }
    });
    G.from(qa('.st-pic', box), { opacity: 0.25, duration: 0.6, stagger: 0.1, ease: 'power2.out', scrollTrigger: { trigger: box, start: 'top 70%', once: true } });
  }

  /* ── Gallery: one render fills the wall, then shrinks into place. The collage hangs at different depths. ── */
  function gallery(desk) {
    var tile = q('.shrink-tile');
    if (tile && desk) {
      var scale = function () { return Math.max(innerWidth / tile.offsetWidth, innerHeight / tile.offsetHeight) * 1.02; };
      G.fromTo(tile, { scale: scale }, {
        scale: 1, ease: 'none',
        scrollTrigger: { trigger: '[data-shrink]', start: 'top top', end: 'bottom bottom', scrub: 0.5, invalidateOnRefresh: true }
      });
    }
    if (desk) {
      qa('.collage [data-speed]').forEach(function (li) {
        var s = +li.getAttribute('data-speed') * 6;
        G.fromTo(li, { y: -s }, { y: s, ease: 'none', scrollTrigger: { trigger: li, start: 'top bottom', end: 'bottom top', scrub: true } });
      });
    }
  }

  /* ── Scroll-scrubbed Blender render. Hidden until /img/seq/manifest.json exists. ── */
  var seq = null;
  function loadSeq() {
    var box = q('[data-seq]');
    if (!box || !window.fetch) return;
    var base = box.getAttribute('data-seq');
    fetch(base + 'manifest.json').then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (m) {
      if (!m || !(m.count > 1)) return;
      var canvas = q('canvas', box), ctx = canvas.getContext('2d');
      canvas.width = m.width || 1280; canvas.height = m.height || 720;
      var frames = [], pad = m.pad || 4, last = -1, want = 0;
      var name = function (i) { var s = String(i + (m.start || 1)); while (s.length < pad) s = '0' + s; return base + (m.pattern || 'frame-{i}.webp').replace('{i}', s); };
      var ok = function (k) { var im = frames[k]; return im && im.complete && im.naturalWidth > 0; };
      // v6 (Codex audit): while frames are still downloading, show the nearest loaded frame instead of holding a stale one
      var nearest = function (k) { for (var d = 0; d < m.count; d++) { if (ok(k - d)) return k - d; if (ok(k + d)) return k + d; } return -1; };
      var paint = function () { var j = nearest(want); if (j < 0 || j === last) return; last = j; ctx.drawImage(frames[j], 0, 0, canvas.width, canvas.height); };
      for (var i = 0; i < m.count; i++) { var im = new Image(); im.decoding = 'async'; im.onload = paint; im.src = name(i); frames.push(im); }
      var title = q('[data-seq-title]', box); if (title && m.title) title.textContent = m.title;
      seq = {
        box: box,
        draw: function (p) { want = Math.max(0, Math.min(m.count - 1, Math.round(p * (m.count - 1)))); paint(); }
      };
      box.hidden = false;
      if (mm) { seqScene(); ST.refresh(); } else { // v6: add the one scene; no full rebuild (that reset Lenis mid-scroll)
        want = m.count - 1; paint(); } // still mode: the finished shot (each frame load repaints toward it)
    }).catch(function () {});
  }
  function seqScene() {
    if (!seq || seqST) return;
    seqST = ST.create({ trigger: seq.box, start: 'top top', end: 'bottom bottom', scrub: true, onUpdate: function (s) { seq.draw(s.progress); } });
  }

  /* ── set up / tear down with the motion setting ── */
  function setup() {
    if (still() || mm) return;
    root.classList.add('gs');
    startLenis();
    mm = G.matchMedia();
    mm.add({ desk: '(min-width: 861px)', mob: '(max-width: 860px)' }, function (c) {
      var desk = c.conditions.desk;
      ac = new AbortController();
      hero(desk); film(); fills(); reveals(); transitions(); story(desk); gallery(desk); seqScene();
      return function () { if (seqST) { seqST.kill(); seqST = null; } splits.forEach(function (s) { s.revert(); }); splits = []; if (ac) { ac.abort(); ac = null; } };
    });
    ST.refresh();
  }
  function teardown() {
    if (mm) { mm.revert(); mm = null; }
    if (seqST) { seqST.kill(); seqST = null; }
    stopLenis();
    root.classList.remove('gs');
    ST.refresh();
  }
  function rebuild() { teardown(); setup(); }
  document.addEventListener('td:motion', function () { if (still()) teardown(); else setup(); });

  setup();
  // layout settles once fonts and the lead print are in; measure again then
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { ST.refresh(); });
  addEventListener('load', function () { ST.refresh(); }, { once: true });
  // v6: the 120-frame sequence only downloads when the gallery is near, not at page load (it caused start-up stalls)
  (function () {
    var box = q('[data-seq]'), near = box && box.parentElement;
    if (!near) return;
    if (!('IntersectionObserver' in window)) { addEventListener('load', loadSeq, { once: true }); return; }
    var io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); loadSeq(); } }, { rootMargin: '2400px 0px' });
    io.observe(near);
  })();
})();

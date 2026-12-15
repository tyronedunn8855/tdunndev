/* Tyrone Dunn v8 (Dec 14): smooth scroll, the dot portrait and the lingering dust. No libraries beyond GSAP and Lenis.
   The portrait is one flat colour; dot size carries the shading (halftone), so it stays clean at any size. */
(function () {
  'use strict';
  var off = false;
  try { off = localStorage.getItem('td-motion') === 'off'; } catch (e) {}
  var reduce = off || matchMedia('(prefers-reduced-motion: reduce)').matches;
  var KIT = window.KIT = { reduce: reduce, hover: matchMedia('(hover: hover) and (pointer: fine)').matches };

  /* ── Smooth scroll ── */
  KIT.smooth = function () {
    gsap.registerPlugin(ScrollTrigger);
    if (reduce || !window.Lenis) return null;
    var lenis = new Lenis({ lerp: 0.085, smoothWheel: true, autoRaf: false });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
    gsap.ticker.lagSmoothing(0);
    return lenis;
  };

  /* ── Dot portrait ──
     opts: src, color, invert, height (fraction of canvas height), x / y (centre as fraction of canvas)
     state (set from scroll, all 0..1): burst, turn, recede, fade, x, y
     Mouse: the face turns toward the cursor and nearby dots push away. Touch: a tap scatters the dots under the finger. */
  KIT.portrait = async function (canvas, opts) {
    var cx = canvas.getContext('2d');
    if (!cx) return null;
    var buf;
    try { buf = new DataView(await (await fetch(opts.src)).arrayBuffer()); } catch (e) { return null; }
    var cols = buf.getUint16(0, true), rows = buf.getUint16(2, true), n = (buf.byteLength - 4) / 6 | 0;
    var X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n), L = new Float32Array(n),
        DX = new Float32Array(n), DY = new Float32Array(n), VX = new Float32Array(n), VY = new Float32Array(n),
        R1 = new Float32Array(n), R2 = new Float32Array(n), R3 = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      var o = 4 + i * 6, x = buf.getUint8(o) - cols / 2, y = buf.getUint8(o + 1) - rows / 2, l = buf.getUint8(o + 5) / 255;
      X[i] = x; Y[i] = y; L[i] = l;
      // depth: a rounded body (cylinder across the width) with lit areas slightly forward
      Z[i] = Math.cos(x / cols * Math.PI) * cols * .16 + (l - .5) * cols * .05;
      R1[i] = Math.random() * 2 - 1; R2[i] = Math.random() * 2 - 1; R3[i] = Math.random();
    }
    var st = { burst: 0, turn: 0, recede: 0, fade: 0, x: opts.x == null ? .5 : opts.x, y: opts.y == null ? .5 : opts.y };
    var W = 0, H = 0, dpr = 1, mx = -1e5, my = -1e5, hasMouse = false, tap = 0, yaw = 0, pitch = 0, born = performance.now(), visible = true;
    function size() {
      dpr = Math.min(devicePixelRatio || 1, 2); W = canvas.clientWidth; H = canvas.clientHeight;
      canvas.width = Math.max(1, Math.round(W * dpr)); canvas.height = Math.max(1, Math.round(H * dpr)); loop();
    }
    size();
    if ('ResizeObserver' in window) new ResizeObserver(size).observe(canvas); else addEventListener('resize', size);
    addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      var r = canvas.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; hasMouse = true; loop();
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', function () { hasMouse = false; mx = my = -1e5; });
    // a tap (or pen) scatters the dots under it for a moment; the page still scrolls normally
    addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse') return;
      var r = canvas.getBoundingClientRect();
      if (e.clientY < r.top || e.clientY > r.bottom) return;
      mx = e.clientX - r.left; my = e.clientY - r.top; tap = performance.now(); loop();
    }, { passive: true });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) loop(); }).observe(canvas);
    var running = false;
    function loop() { if (!running) { running = true; requestAnimationFrame(frame); } }
    function frame(now) {
      running = false;
      var t = (now - born) / 1000, tapping = now - tap < 260;
      var gather = reduce ? 1 : Math.min(1, t / 2.2), ge = 1 - Math.pow(1 - gather, 4);
      // idle: a slow quarter-turn back and forth; the cursor steers when it is on the page
      var ty = hasMouse ? (mx / W - st.x) * 1.1 : Math.sin(t * .32) * .5;
      var tp = hasMouse ? (my / H - .5) * -.35 : Math.sin(t * .21) * .06;
      if (reduce) { ty = .25; tp = 0; }
      yaw += (ty - yaw) * .045; pitch += (tp - pitch) * .045;
      if (reduce) { yaw = ty; pitch = tp; }
      var Y0 = yaw + st.turn * 1.45, cy = Math.cos(Y0), sy = Math.sin(Y0), cp = Math.cos(pitch), sp = Math.sin(pitch);
      var unit = (H * (opts.height || .96)) / rows * (1 - st.recede * .55);
      var ox = W * st.x, oy = H * st.y, f = rows * 2.4, b = st.burst, b2 = b * b;
      var alpha = (1 - st.fade) * ge, moving = false;
      cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H);
      if (alpha > .003 && W && H) {
        cx.fillStyle = opts.color || '#efe7d6'; cx.globalAlpha = alpha;
        var R = Math.min(W, H) * (tapping ? .2 : .13), R2c = R * R, near = (hasMouse || tapping) && !reduce;
        for (var i = 0; i < n; i++) {
          var g = 1 - ge;
          var x = X[i] + R1[i] * cols * (.5 * g + 1.4 * b2), y = Y[i] + R2[i] * rows * (.35 * g + .9 * b2),
              z = Z[i] + R3[i] * f * (2.2 * b2) - R3[i] * f * 1.5 * g;
          var x1 = x * cy + z * sy, z1 = -x * sy + z * cy, y1 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;
          var k = f / Math.max(f * .15, f - z2);
          var px = ox + x1 * unit * k, py = oy + y1 * unit * k;
          if (near) {
            var dx = px + DX[i] - mx, dy = py + DY[i] - my, d2 = dx * dx + dy * dy;
            if (d2 < R2c) { var d = Math.sqrt(d2) || 1, push = (1 - d / R) * (tapping ? 6 : 3.2); VX[i] += dx / d * push; VY[i] += dy / d * push; }
          }
          if (DX[i] || VX[i] || DY[i] || VY[i]) {
            VX[i] = (VX[i] - DX[i] * .055) * .84; VY[i] = (VY[i] - DY[i] * .055) * .84; DX[i] += VX[i]; DY[i] += VY[i];
            if (Math.abs(DX[i]) + Math.abs(VX[i]) < .02) DX[i] = VX[i] = 0;
            if (Math.abs(DY[i]) + Math.abs(VY[i]) < .02) DY[i] = VY[i] = 0;
            moving = true;
          }
          var tone = opts.invert ? 1 - L[i] : L[i];                     // ink on cream: dark areas get the big dots
          var s = Math.min(unit * k * (.18 + tone * .78), unit * 2.4);  // close dots stay fine, never chunky
          if (s < .35) continue;
          cx.fillRect(px + DX[i] - s / 2, py + DY[i] - s / 2, s, s);
        }
      }
      if (visible && (!reduce || moving || tapping)) loop();
    }
    loop();
    return { state: st, kick: loop, count: n };
  };

  /* ── Dust: some of the burst stays behind and drifts. Flying forward (api.z) moves the dots past you. ── */
  KIT.dust = function (cv) {
    var cx = cv.getContext('2d'), api = { on: 0, z: 0 };
    if (!cx || !window.gsap) return api;
    var W = 0, H = 0, dpr = 1, D = [], N = 520, F = 700, DEPTH = 3200, last = performance.now();
    function size() { dpr = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight; cv.width = Math.max(1, Math.round(W * dpr)); cv.height = Math.max(1, Math.round(H * dpr)); }
    size();
    if ('ResizeObserver' in window) new ResizeObserver(size).observe(cv); else addEventListener('resize', size);
    for (var i = 0; i < N; i++) D.push({ x: (Math.random() - .5) * 2.6, y: (Math.random() - .5) * 1.8, z: Math.random() * DEPTH,
      vx: (Math.random() - .5) * .00012, vy: (Math.random() - .5) * .0001 - .00004, a: .18 + Math.random() * .4, ph: Math.random() * 6.28 });
    var drawn = false;
    gsap.ticker.add(function () {
      var now = performance.now(), dt = Math.min(50, now - last); last = now;
      if (api.on < .01) { if (drawn) { cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, cv.width, cv.height); drawn = false; } return; }
      drawn = true;
      cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H);
      cx.fillStyle = '#efe7d6';
      for (var i = 0; i < N; i++) {
        var d = D[i];
        d.x += d.vx * dt; d.y += d.vy * dt;                                   // slow drift
        if (d.x > 1.3) d.x = -1.3; if (d.x < -1.3) d.x = 1.3; if (d.y > .9) d.y = -.9; if (d.y < -.9) d.y = .9;
        var z = ((d.z - api.z) % DEPTH + DEPTH) % DEPTH + 60;                 // camera travel brings them toward you, then wraps
        var k = F / z, px = W / 2 + d.x * W * .5 * k, py = H / 2 + d.y * H * .5 * k;
        if (px < -20 || px > W + 20 || py < -20 || py > H + 20) continue;
        var near = Math.min(1, z / 400), far = 1 - z / DEPTH;                 // fade in from the distance, out right in front
        var tw = .75 + .25 * Math.sin(now / 1400 + d.ph);
        cx.globalAlpha = d.a * far * near * tw * api.on;
        var sz = Math.max(.8, Math.min(3.2, 1.6 * k));
        cx.fillRect(px - sz / 2, py - sz / 2, sz, sz);
      }
      cx.globalAlpha = 1;
    });
    return api;
  };
})();

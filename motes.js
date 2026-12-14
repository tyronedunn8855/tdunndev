/* The Lumen figure as dust: 8,000 points sampled from figure.glb (baked to models/figure-points.bin by
   build/v5/bake_points.py), drawn with raw WebGL in one call. It turns slowly behind the darkroom and control room,
   takes each room's light (safelight red, then monitor amber, then gallery cream) and comes apart at the gallery door.
   Frames are drawn only while it is on screen; with motion off it holds still and redraws only on scroll. */
(function () {
  'use strict';
  var cv = document.querySelector('.motes');
  if (!cv) return;
  var root = document.documentElement;
  var still = function () { return root.classList.contains('still'); };
  var gl = null;
  try { gl = cv.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'low-power' }); } catch (e) {}
  if (!gl) return;

  var VS = [
    'attribute vec3 p; attribute vec3 n; attribute vec4 d;',
    'uniform float yaw, disp, H, aspect, size, alpha; uniform vec2 off; uniform vec3 m;',
    'varying float vS; varying float vA;',
    'void main(){',
    '  vec3 q = p; q.y -= 1.0;',
    '  q += d.xyz * disp * (1.4 + d.w * 2.6);',
    '  float c = cos(yaw), s = sin(yaw);',
    '  vec3 w = vec3(c*q.x + s*q.z, q.y, -s*q.x + c*q.z);',
    '  vec3 nn = vec3(c*n.x + s*n.z, n.y, -s*n.x + c*n.z);',
    '  vS = 0.28 + 0.72 * max(dot(nn, normalize(vec3(-0.45, 0.55, 0.7))), 0.0);',
    '  float z = 4.0 - w.z;',
    '  vec2 sp = w.xy * H * 4.0 / z;',
    '  gl_Position = vec4(sp.x / aspect + off.x, sp.y + off.y, 0.0, 1.0);',
    // v6: the cursor pushes the dust aside (m.xy = cursor in clip space, m.z = strength, eased in JS)
    '  vec2 dv = vec2((gl_Position.x - m.x) * aspect, gl_Position.y - m.y);',
    '  float dd = dot(dv, dv) + 1e-5;',
    '  vec2 push = dv * inversesqrt(dd) * m.z * 0.13 * exp(-dd / 0.03) * (0.6 + d.w * 0.8);',
    '  gl_Position.xy += vec2(push.x / aspect, push.y);',
    '  gl_PointSize = size * (4.0 / z) * (1.0 + disp * 1.2) * (0.7 + d.w * 0.6);',
    '  vA = alpha * (1.0 - disp * disp);',
    '}'
  ].join('\n');
  var FS = [
    'precision mediump float; uniform vec3 col; varying float vS; varying float vA;',
    'void main(){ float r = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.1, r) * vA; gl_FragColor = vec4(col * vS * a, a); }'
  ].join('\n');
  function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
  var prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  var U = {};
  ['yaw', 'disp', 'H', 'aspect', 'size', 'alpha', 'off', 'col', 'm'].forEach(function (k) { U[k] = gl.getUniformLocation(prog, k); });

  var count = 0, ready = false, raf = 0, t0 = performance.now(), dpr = 1, wide = true, tIn = 0;
  // v7: the figure is the hero's signature. It gathers out of loose dust once, then stays at half strength until the work rises
  var RED = [0.56, 0.52, 1], AMBER = [1, 0.7, 0.36], CREAM = [0.94, 0.92, 0.88]; // v6: iris, honey, bone (names kept from v5)
  var INK1 = [0.3, 0.25, 0.8], INK2 = [0.58, 0.31, 0.02], INK3 = [0.16, 0.16, 0.26]; // lights on: ink dust on paper
  // glowing dust adds light (dark rooms); with the lights on it is ink, drawn with normal alpha blending
  function blend() { if (!gl) return; if (root.classList.contains('lights')) gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); else gl.blendFunc(gl.ONE, gl.ONE); }
  document.addEventListener('td:lights', function () { blend(); kick(); });
  var work = document.querySelector('.sheet-wrap') || document.getElementById('work'), room = document.querySelector('.room-control'), wall = document.querySelector('[data-gallery]');

  function attr(name, data, size, type, norm) {
    var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, name); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, type, norm, 0, 0);
  }
  function parse(buf) {
    var dv = new DataView(buf), N = dv.getUint32(0, true), S = 16000 / 1.2;
    var pos = new Float32Array(N * 3), nrm = new Int8Array(buf, 4 + N * 6, N * 3), dir = new Float32Array(N * 4);
    var raw = new Int16Array(buf.slice(4, 4 + N * 6));
    var seed = 9;
    var rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (var i = 0; i < N; i++) {
      pos[i * 3] = raw[i * 3] / S; pos[i * 3 + 1] = raw[i * 3 + 1] / S + 1.2; pos[i * 3 + 2] = raw[i * 3 + 2] / S;
      // each mote drifts outward from the body, a little upward, at its own speed
      var x = pos[i * 3] + (rnd() - 0.5) * 0.8, y = (pos[i * 3 + 1] - 1) + rnd() * 0.6, z = pos[i * 3 + 2] + (rnd() - 0.5) * 0.8;
      var l = Math.sqrt(x * x + y * y + z * z) || 1;
      dir[i * 4] = x / l; dir[i * 4 + 1] = y / l; dir[i * 4 + 2] = z / l; dir[i * 4 + 3] = rnd();
    }
    attr('p', pos, 3, gl.FLOAT, false);
    attr('n', new Int8Array(nrm), 3, gl.BYTE, true);
    attr('d', dir, 4, gl.FLOAT, false);
    count = N;
    gl.enable(gl.BLEND); blend();
    gl.clearColor(0, 0, 0, 0);
    ready = true;
  }
  function size() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var w = innerWidth, h = innerHeight;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    gl.viewport(0, 0, cv.width, cv.height);
    wide = w > 860;
    draw();
  }
  var clamp = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };
  var mix = function (a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };

  // where we are in the building decides the light, the fade and the break-up
  function state() {
    var vh = innerHeight;
    var a = work ? clamp((vh - work.getBoundingClientRect().top) / (vh * 0.8)) : 1;
    var toAmber = room ? clamp((vh - room.getBoundingClientRect().top) / vh) : 0;
    var g = wall ? wall.getBoundingClientRect().top : 1e9;
    var toCream = clamp((vh - g) / (vh * 0.7));
    var disp = clamp((vh * 0.95 - g) / (vh * 0.85));
    var lit = root.classList.contains('lights');
    return { a: a, col: lit ? mix(mix(INK1, INK2, toAmber), INK3, toCream) : mix(mix(RED, AMBER, toAmber), CREAM, toCream), disp: disp };
  }
  // v6: cursor (desktop, motion on only)
  var mx = 0, my = 0, tx = 0, ty = 0, ms = 0, mt = 0, lastMove = 0;
  if (matchMedia('(pointer: fine)').matches) addEventListener('pointermove', function (e) {
    if (still()) return;
    tx = e.clientX / innerWidth * 2 - 1; ty = 1 - e.clientY / innerHeight * 2;
    if (mt === 0) { mx = tx; my = ty; }
    mt = 1; lastMove = performance.now(); kick();
  }, { passive: true });
  function draw(now) {
    if (!ready) return false;
    if (performance.now() - lastMove > 450) mt = 0;
    mx += (tx - mx) * 0.18; my += (ty - my) * 0.18; ms += (mt - ms) * (mt ? 0.12 : 0.05);
    gl.uniform3f(U.m, mx, my, still() ? 0 : ms);
    var s = state();
    var intro = tIn && !still() ? 1 - Math.pow(1 - clamp((performance.now() - tIn) / 2600), 3) : 1;
    var alpha = Math.max(s.a, 0.5) * intro * (wide ? 0.62 : 0.22) * (root.classList.contains('lights') ? 0.75 : 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if ((alpha < 0.002 && intro >= 1) || s.disp >= 0.999) return false;
    var t = ((now || performance.now()) - t0) / 1000;
    var yaw = (still() ? 0 : t * 0.22) + scrollY * 0.0012 - 0.5;
    gl.uniform1f(U.yaw, yaw);
    gl.uniform1f(U.disp, Math.max(s.disp, (1 - intro) * 0.85));
    gl.uniform1f(U.H, wide ? 0.4 : 0.34);
    gl.uniform1f(U.aspect, cv.width / cv.height);
    gl.uniform1f(U.size, (wide ? 2.6 : 2.2) * dpr);
    gl.uniform1f(U.alpha, alpha);
    // v7: in the hero the figure stands in the open dark left of the prints, then walks right as the work rises
    gl.uniform2f(U.off, wide ? -0.42 + 0.92 * s.a : 0.0, wide ? -0.02 : 0.05);
    gl.uniform3fv(U.col, s.col);
    gl.drawArrays(gl.POINTS, 0, count);
    return true;
  }
  function frame(now) {
    raf = 0;
    if (document.hidden) return;
    var live = draw(now);
    if (live && !still()) raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf && ready) raf = requestAnimationFrame(frame); }
  // if the GPU drops the context, stop drawing and let the page be
  cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); ready = false; if (raf) cancelAnimationFrame(raf); raf = 0; cv.classList.remove('on'); });

  function start() {
    fetch('/models/figure-points.bin').then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (buf) {
      parse(buf); tIn = performance.now(); size();
      cv.classList.add('on');
      addEventListener('scroll', kick, { passive: true });
      addEventListener('resize', size);
      document.addEventListener('visibilitychange', kick);
      document.addEventListener('td:motion', kick);
      kick();
    }).catch(function () {});
  }
  // after the page has loaded and gone idle, so it never competes with the first paint or the first scroll
  var idle = window.requestIdleCallback || function (f) { setTimeout(f, 1500); };
  function later() { idle(start, { timeout: 3000 }); }
  if (document.readyState === 'complete') later(); else addEventListener('load', later, { once: true });
})();

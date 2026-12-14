/* Lumen orb: one fragment shader, raw WebGL, no library.
   Smoothness rules: draws at reduced resolution (the glow is soft, so it reads the same),
   compiles without blocking (KHR_parallel_shader_compile when available), runs only while the
   hero is on screen and the tab is visible, and renders a single still frame when motion is off. */
(function () {
  'use strict';
  var root = document.documentElement;
  // v4: the orb lives in the control room's Lumen channel and fills its pad ([data-orb-fill]).
  var host = document.querySelector('[data-orb-fill]') || document.querySelector('[data-orb]');
  if (!host) return;
  var fill = host.hasAttribute('data-orb-fill');

  var canvas = document.createElement('canvas');
  canvas.className = 'orb';
  canvas.setAttribute('aria-hidden', 'true');
  var gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
  if (!gl) return;

  var VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var FS = [
    'precision mediump float;',
    'uniform vec2 R;uniform float T;uniform vec2 M;uniform vec3 C;uniform float S;',
    'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
    'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
    ' return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}',
    'float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n(p);p=p*2.03+7.1;a*=.5;}return v;}',
    'vec2 rot(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(c*p.x-s*p.y,s*p.x+c*p.y);}',
    // ring: ellipse of radius r, flattened by k, rotated by a. returns glow and whether this point is on the far half
    'vec2 ring(vec2 p,float r,float k,float a){vec2 q=rot(p,a);float d=abs(length(vec2(q.x,q.y/k))-r)*k;',
    ' return vec2(exp(-d*d*2600.)*1.0+exp(-d*90.)*.18, step(0.,q.y));}',
    'void main(){',
    ' vec2 uv=(gl_FragCoord.xy-.5*R)/R.y;',
    ' vec2 c=C.xy+(M-.5)*vec2(.06,.04);',            // the orb leans toward the pointer
    ' vec2 p=(uv-c)/C.z; float r=length(p);',
    ' vec3 amber=vec3(1.,.70,.36), hot=vec3(1.,.93,.78), violet=vec3(.55,.36,1.);',
    ' vec3 col=vec3(0.); float al=0.;',
    // halo
    ' float halo=exp(-r*1.55)*.55+exp(-r*r*.9)*.35;',
    ' col+=mix(violet,amber,smoothstep(2.6,.6,r))*halo; al+=halo*.9;',
    // rings (far half drawn behind the sphere, near half in front)
    ' float t=T*.18; vec2 r1=ring(p,1.55,.28+.05*(M.y-.5),.42+t*.0), r2=ring(p,1.85,.20,-.30), r3=ring(p,1.30,.55,1.25);',
    ' float sweep1=.55+.45*sin(atan(p.y,p.x)*1.-T*.9), sweep2=.55+.45*sin(atan(p.y,p.x)*1.+T*.6);',
    ' float inside=smoothstep(1.,.97,r);',
    ' float far=r1.x*r1.y*sweep1+r2.x*r2.y*sweep2*.8+r3.x*r3.y*.45;',
    ' float near=r1.x*(1.-r1.y)*sweep1+r2.x*(1.-r2.y)*sweep2*.8+r3.x*(1.-r3.y)*.45;',
    ' col+=hot*far*(1.-inside); al+=far*(1.-inside);',
    // sphere: fake normal, energy texture, light from the pointer side
    ' if(r<1.){',
    '  vec3 N=vec3(p,sqrt(1.-r*r));',
    '  vec3 L=normalize(vec3((M-.5)*1.6,.9));',
    '  float diff=max(dot(N,L),0.);',
    '  vec2 sp=N.xy/(N.z+.35);',
    '  float e=fbm(sp*2.2+vec2(T*.12,-T*.07)); e=pow(e,1.6);',
    '  float swirl=fbm(rot(sp,T*.05)*4.+e*2.);',
    '  vec3 s=mix(amber*.75,hot*1.25,e*.95+swirl*.3)*(.6+.7*diff);',
    '  s+=hot*pow(1.-N.z,2.5)*1.1; s+=hot*pow(N.z,6.)*.35;',                     // rim
    '  col=mix(col,s,inside); al=mix(al,1.,inside);',
    ' }',
    ' col+=hot*near*1.1; al+=near;',
    // dust: sparse flickering motes drifting around the orb
    ' vec2 g=uv*16.; vec2 id=floor(g); float hh=h(id);',
    ' if(hh>.965){vec2 o=fract(g)-.5+vec2(sin(T*.6+hh*40.),cos(T*.5+hh*30.))*.25;',
    '  float m=exp(-dot(o,o)*90.)*(.5+.5*sin(T*2.+hh*60.))*smoothstep(3.4,.8,r);',
    '  col+=mix(amber,violet,fract(hh*7.))*m; al+=m;}',
    ' float ef=smoothstep(.5,.34,length(uv)); al=clamp(al,0.,1.)*S*ef; gl_FragColor=vec4(col*S*ef,al);',  // premultiplied
    '}'
  ].join('\n');

  var ext = gl.getExtension('KHR_parallel_shader_compile');
  var prog = gl.createProgram();
  [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]].forEach(function (d) {
    var s = gl.createShader(d[0]); gl.shaderSource(s, d[1]); gl.compileShader(s); gl.attachShader(prog, s);
  });
  gl.linkProgram(prog);

  var u = {}, ready = false, visible = false, raf = 0, clock = 0, prev = 0, scrollUntil = 0;
  // while the page scrolls the orb holds still, so the GPU spends that time on the scroll
  addEventListener('scroll', function () { scrollUntil = performance.now() + 160; }, { passive: true });
  var mx = 0.5, my = 0.5, tx = 0.5, ty = 0.5, fade = 0;
  var SCALE = 0.6;

  /* The canvas is a small square around the orb, not the whole hero: far fewer pixels to shade.
     The orb sits in the empty space beside the name; layout is measured on load and resize only. */
  var name = host.querySelector('.hero-name');
  var geo = { x: 0, y: 0, rad: 0, size: 0 };
  function layout() {
    if (fill) {
      var w = host.clientWidth;
      if (!w) return;
      var fpx = Math.max(64, Math.round(w * Math.min(devicePixelRatio || 1, 2) * SCALE));
      if (canvas.width !== fpx) { canvas.width = canvas.height = fpx; gl.viewport(0, 0, fpx, fpx); }
      return;
    }
    var hr = host.getBoundingClientRect();
    var best = null;
    var rects = [].map.call(name.querySelectorAll('span'), function (s) { return s.getBoundingClientRect(); });
    rects.forEach(function (r) {
      // only the last word on each line counts
      if (rects.some(function (q) { return Math.abs(q.top - r.top) < 4 && q.right > r.right; })) return;
      var free = hr.right - r.right - 8;
      if (!best || free > best.free) best = { free: free, cy: (r.top + r.bottom) / 2 - hr.top, h: r.height, right: r.right - hr.left };
    });
    if (!best) return;
    var rad = Math.max(22, Math.min(best.free * 0.2, best.h * 0.42, 118));
    geo.rad = rad;
    geo.x = Math.min(best.right + best.free / 2, hr.width - rad * 1.95);
    geo.y = best.cy;
    geo.size = Math.round(rad * 5.6);
    canvas.style.width = canvas.style.height = geo.size + 'px';
    canvas.style.transform = 'translate3d(' + (geo.x - geo.size / 2).toFixed(1) + 'px,' + (geo.y - geo.size / 2).toFixed(1) + 'px,0)';
    var px = Math.max(64, Math.round(geo.size * Math.min(devicePixelRatio || 1, 2) * SCALE));
    if (canvas.width !== px) { canvas.width = canvas.height = px; gl.viewport(0, 0, px, px); }
  }  function setup() {
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
    gl.useProgram(prog);
    var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    ['R', 'T', 'M', 'C', 'S'].forEach(function (k) { u[k] = gl.getUniformLocation(prog, k); });
    gl.clearColor(0, 0, 0, 0);
    return true;
  }
  function draw(now) {
    var still = root.classList.contains('still');
    mx += (tx - mx) * 0.06; my += (ty - my) * 0.06;
    fade = Math.min(1, fade + (still ? 1 : 0.025));
    gl.uniform2f(u.R, canvas.width, canvas.height);
    clock += prev ? Math.min(0.05, (now - prev) / 1000) : 0; prev = now;
    gl.uniform1f(u.T, still ? 8.0 : 8.0 + clock);
    gl.uniform2f(u.M, mx, my);
    gl.uniform3f(u.C, 0, 0, 1 / 5.6);
    gl.uniform1f(u.S, fade);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function loop(now) {
    raf = 0;
    if (!ready || !visible || document.hidden) { prev = 0; return; }
    if (now < scrollUntil && fade >= 1) { prev = 0; raf = requestAnimationFrame(loop); return; }
    draw(now);
    if (!root.classList.contains('still')) raf = requestAnimationFrame(loop);
  }
  function kick() { if (!raf && ready && visible && !document.hidden) raf = requestAnimationFrame(loop); }

  function whenCompiled(cb) {
    if (!ext) return cb();
    (function poll() {
      if (gl.getProgramParameter(prog, ext.COMPLETION_STATUS_KHR)) cb(); else setTimeout(poll, 50);
    })();
  }

  host.prepend(canvas);
  // a tap on the Lumen orb makes it flare (read by the shader as a brief pointer jump)
  host.addEventListener('pointerdown', function (e) { var r = host.getBoundingClientRect(); tx = (e.clientX - r.left) / r.width; ty = 1 - (e.clientY - r.top) / r.height; kick(); });
  layout();
  // re-measure when the display font arrives (the name changes width) and on resize
  if ('ResizeObserver' in window) { var ro = new ResizeObserver(function () { layout(); if (ready && root.classList.contains('still')) draw(performance.now()); }); if (name) [].forEach.call(name.querySelectorAll('span'), function (s) { ro.observe(s); }); ro.observe(host); }
  whenCompiled(function () {
    if (!setup()) { canvas.remove(); return; }
    ready = true; canvas.classList.add('on'); kick();
  });

  new IntersectionObserver(function (e) { visible = e[0].isIntersecting; kick(); }).observe(host);
  document.addEventListener('visibilitychange', kick);
  var rt = 0; addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { layout(); if (ready) { draw(performance.now()); } }, 100); }, { passive: true });
  if (matchMedia('(pointer: fine)').matches) {
    addEventListener('pointermove', function (e) { tx = e.clientX / innerWidth; ty = 1 - e.clientY / innerHeight; }, { passive: true });
  }
  // the motion toggle flips html.still; redraw once so the still frame is right
  new MutationObserver(kick).observe(root, { attributes: true, attributeFilter: ['class'] });
})();

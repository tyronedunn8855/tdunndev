/* Tyrone Dunn v8 home: the intro and the fly-through. html.fly is set in <head> for wide screens with motion on.
   Without it (phones, reduced motion) the work stays a stack of sections and only the portrait runs. */
(async function () {
  'use strict';
  var root = document.documentElement;
  if (!window.KIT) { root.classList.remove('fly'); return; }
  var fly = root.classList.contains('fly') && !!window.gsap && !!window.ScrollTrigger;
  if (!fly) root.classList.remove('fly');

  // motion toggle or crossing the phone breakpoint changes the whole layout: start fresh
  document.addEventListener('td:motion', function () { location.reload(); });
  var mq = matchMedia('(max-width: 760px)');
  if (mq.addEventListener) mq.addEventListener('change', function () { if (!KIT.reduce) location.reload(); });

  var lenis = window.gsap ? KIT.smooth() : null;
  var P = await KIT.portrait(document.getElementById('dots'), fly ? { src: '/img/me/ty-dots-hq.bin', height: .94, x: .66, y: .53 }
                                                                   : { src: '/img/me/ty-dots-hq.bin', height: .6, x: .5, y: .4 });
  if (!window.gsap || KIT.reduce) return;

  gsap.from('#name .w span', { yPercent: 110, duration: 1.4, ease: 'expo.out', stagger: .12, delay: .3 });
  gsap.from('#line, #hint', { opacity: 0, y: 16, duration: 1.2, ease: 'power3.out', delay: .9 });
  gsap.from('.services h2', { y: 90, opacity: 0, ease: 'power3.out', scrollTrigger: { trigger: '#services', start: 'top 85%', end: 'top 30%', scrub: 1 } });
  gsap.from('#services', { yPercent: 6, borderRadius: '60px 60px 0 0', ease: 'power2.out', scrollTrigger: { trigger: '#services', start: 'top bottom', end: 'top 40%', scrub: 1 } });
  gsap.from('.about h2, .about .bio p, .about .acts, .about dl', { y: 50, opacity: 0, stagger: .12, ease: 'power3.out', scrollTrigger: { trigger: '#about', start: 'top 75%', end: 'top 20%', scrub: 1 } });

  if (!fly) {
    // phones: each site's text rises in once; the screens stay a plain swipe row
    gsap.utils.toArray('.stop .card').forEach(function (c) {
      gsap.from(c, { y: 40, opacity: 0, duration: .9, ease: 'power3.out', scrollTrigger: { trigger: c, start: 'top 88%', once: true } });
    });
    return;
  }

  /* ── the fly-through ── */
  var scene = document.getElementById('scene'), stops = [].slice.call(document.querySelectorAll('.stop')), N = stops.length, GAP = 2600;
  var cams = [].slice.call(document.querySelectorAll('.cam')), cards = stops.map(function (s) { return s.querySelector('.card'); });
  var shots = [].slice.call(document.querySelectorAll('.shot')), bars = [].slice.call(document.querySelectorAll('.prog b'));
  var scrim = document.querySelector('.scrim');
  shots.forEach(function (el) {
    var st = el.closest('.stop');
    el.dataset.z = parseFloat(getComputedStyle(st).getPropertyValue('--sz')) + parseFloat(el.style.getPropertyValue('--z'));
    var img = el.querySelector('img'); if (img) img.loading = 'eager';   // they sit in a clipped scene; lazy would load them too late
  });
  var say = document.getElementById('say');
  say.innerHTML = say.innerHTML.replace(/(<em>.*?<\/em>|[^\s<]+)/g, '<span>$1</span>');

  var cam = { u: 0 }, dust = KIT.dust(document.getElementById('dust'));
  // always moving: a little slower as you pass each site (never below 45% speed), never stopped
  function ease(f) { return f - .55 * Math.sin(2 * Math.PI * f) / (2 * Math.PI); }
  function place() {
    var u = cam.u, i = Math.floor(u), z = (i + ease(u - i)) * GAP;
    dust.z = z * .55;
    var tf = 'translate3d(' + (-2.5 * Math.sin(z / GAP * .9)).toFixed(3) + 'vw,0,' + z.toFixed(1) + 'px)';
    cams.forEach(function (c) { c.style.transform = tf; });
    shots.forEach(function (el) {
      var rel = +el.dataset.z + z;                                  // <0 ahead of you, >0 behind
      var o = rel < -2.4 * GAP ? 0 : rel < -1.2 * GAP ? (rel + 2.4 * GAP) / (1.2 * GAP) : rel < 250 ? 1 : Math.max(0, 1 - (rel - 250) / 450);
      o *= Math.min(1, u * 2);
      el.style.opacity = o.toFixed(3); el.style.visibility = o < .01 ? 'hidden' : 'visible';
    });
    var at = u - 1;
    scrim.style.setProperty('--scrim', Math.min(1, Math.max(0, (u - .6) * 3)).toFixed(3));
    cards.forEach(function (c, k) {
      var d = at - k, o = d < -.35 ? 0 : d < -.05 ? (d + .35) / .3 : d < .45 ? 1 : d < .7 ? 1 - (d - .45) / .25 : 0;
      c.style.opacity = o.toFixed(3); c.style.transform = 'translateY(' + ((1 - o) * (d < 0 ? 24 : -24)).toFixed(1) + 'px)';
      c.classList.toggle('on', o > .5);
    });
    bars.forEach(function (b, k) { b.style.transform = 'scaleX(' + Math.min(1, Math.max(0, at - k + .5)).toFixed(3) + ')'; });
  }
  place();

  var s = P ? P.state : {}; KIT.state = s; KIT.cam = cam;
  var kick = P ? P.kick : function () {};
  var FLY0 = 3.6, FLYD = N * 1.7, UEND = N + .75;
  var tl = gsap.timeline({ scrollTrigger: { trigger: scene, start: 'top top', end: '+=' + (330 + N * 170) + '%', scrub: 1.3, pin: true, invalidateOnRefresh: true } });
  // 1. the portrait turns away and the sentence writes itself, while the name lifts out
  tl.to('#name .w span', { yPercent: -110, ease: 'power3.in', stagger: .08, duration: .7 }, 0)
    .to('#name', { opacity: 0, duration: .2 }, .6)
    .to('#line, #hint', { opacity: 0, y: -30, ease: 'power2.in', duration: .5 }, 0)
    .to(s, { turn: 1, recede: .7, x: .5, fade: .75, ease: 'power2.inOut', duration: 1.2, onUpdate: kick }, 0)
    .to('#say span', { opacity: 1, ease: 'none', stagger: .09, duration: .2 }, .8)
  // 2. it turns back to face you and bursts; you fly through it into the work
    .to('#say', { scale: 1.5, opacity: 0, ease: 'power2.in', duration: .6 }, 2.3)
    .to(s, { turn: 0, recede: 0, fade: 0, ease: 'power2.inOut', duration: .6, onUpdate: kick }, 2.75)
    .to(s, { burst: 1, ease: 'power2.in', duration: .9, onUpdate: kick }, 3.3)
    .to(dust, { on: 1, ease: 'power1.out', duration: .7 }, FLY0)
    .to(s, { fade: 1, ease: 'power1.in', duration: .5, onUpdate: kick }, 3.75)
    .to('#prog', { opacity: 1, duration: .3 }, 3.9)
  // 3. one stop per site
    .to(cam, { u: UEND, ease: 'none', duration: FLYD, onUpdate: place }, FLY0)
    .to('#prog', { opacity: 0, duration: .3 }, FLY0 + FLYD - .3);

  // keyboard: tabbing into a site jumps the scroll to the moment that site is on screen
  var scroller = function (y) { if (lenis) lenis.scrollTo(y, { immediate: true }); else window.scrollTo(0, y); };
  stops.forEach(function (st, k) {
    st.addEventListener('focusin', function () {
      scene.scrollTop = 0; scene.scrollLeft = 0;
      var trig = tl.scrollTrigger, t = FLY0 + (k + 1.2) / UEND * FLYD;
      var y = trig.start + t / tl.duration() * (trig.end - trig.start);
      if (Math.abs(window.scrollY - y) > 40) { scroller(y); tl.progress(t / tl.duration()); place(); }
    });
  });
})();

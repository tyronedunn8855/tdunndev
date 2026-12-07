/* Curved site reel: five live sites on a concave arc in CSS 3D.
   Drag or swipe to spin (with inertia and snap), the arc tilts toward the cursor, and a foil sheen
   slides across each card. Only transforms change, and the loop stops once everything settles. */
(function () {
  'use strict';
  var root = document.documentElement;
  var reel = document.querySelector('.reel');
  if (!reel) return;
  var tilt = reel.querySelector('.reel-tilt');
  var ring = reel.querySelector('.reel-ring');
  var cards = [].slice.call(reel.querySelectorAll('.reel-card'));
  var sheens = cards.map(function (c) { return c.querySelector('.sheen'); });
  var prevBtn = reel.parentNode.querySelector('[data-reel="prev"]');
  var nextBtn = reel.parentNode.querySelector('[data-reel="next"]');
  var still = function () { return root.classList.contains('still'); };
  var n = cards.length, mid = (n - 1) / 2;

  var STEP, R, PX;                 // degrees between cards, arc radius, px of drag per degree
  function measure() {
    var w = cards[0].offsetWidth || 240;
    var gap = Math.max(14, w * 0.1);
    STEP = innerWidth > 760 ? 21 : 27;
    R = (w + gap) / (STEP * Math.PI / 180);
    PX = (w + gap) / STEP;
    cards.forEach(function (c, i) {
      c.style.transform = 'rotateY(' + (-(i - mid) * STEP) + 'deg) translateZ(' + (-R).toFixed(1) + 'px)';
    });
  }

  var MIN = -mid, MAX = mid;       // selected index range, relative to the middle card
  var ang = 0, target = 0, vel = 0; // ring angle in degrees (positive = cards move right)
  var tx = 0, ty = 0, cx = 0, cy = 0; // tilt target / current
  var pid = null, active = null, raf = 0, dragging = false, startX = 0, startAng = 0, lastX = 0, lastT = 0, moved = 0;

  function sel() { return Math.round(-ang / STEP); }
  function clampAng(a) {
    var lo = MIN * STEP, hi = MAX * STEP; // ang = -index*STEP
    if (a > -lo) return -lo + (a + lo) * 0.35;
    if (a < -hi) return -hi + (a + hi) * 0.35;
    return a;
  }
  function apply() {
    ring.style.transform = 'translateZ(' + R.toFixed(1) + 'px) rotateY(' + (-ang).toFixed(2) + 'deg)';
    tilt.style.transform = 'rotateX(' + cy.toFixed(2) + 'deg) rotateY(' + cx.toFixed(2) + 'deg)';
    for (var i = 0; i < n; i++) {
      // where this card faces relative to the viewer, plus the tilt: drives the sheen position
      var face = (i - mid) * STEP + ang + cx * 1.5;
      sheens[i].style.transform = 'translate3d(' + (face * -2.2).toFixed(1) + '%,0,0)';
    }
    var s = sel() + mid;
    cards.forEach(function (c, i) { c.classList.toggle('is-front', i === s); });
    if (prevBtn) prevBtn.disabled = s <= 0;
    if (nextBtn) nextBtn.disabled = s >= n - 1;
  }
  function frame() {
    raf = 0;
    if (!dragging) {
      if (Math.abs(vel) > 0.02) { target = ang + vel * 9; vel = 0; target = Math.round(target / STEP) * STEP; }
      target = Math.max(-MAX * STEP, Math.min(-MIN * STEP, target));
      ang += (target - ang) * 0.12;
    }
    cx += (tx - cx) * 0.08; cy += (ty - cy) * 0.08;
    apply();
    var busy = dragging || Math.abs(target - ang) > 0.02 || Math.abs(tx - cx) > 0.01 || Math.abs(ty - cy) > 0.01;
    if (busy) raf = requestAnimationFrame(frame);
    else { ang = target; cx = tx; cy = ty; apply(); }
  }
  function kick() {
    if (still()) { ang = target; cx = tx = 0; cy = ty = 0; apply(); return; }
    if (!raf) raf = requestAnimationFrame(frame);
  }
  function go(index) { target = -Math.max(MIN, Math.min(MAX, index - mid)) * STEP; kick(); }

  /* drag / swipe. touch-action: pan-y keeps vertical page scrolling native on phones. */
  reel.addEventListener('pointerdown', function (e) {
    if (e.button !== 0 || dragging) return; // one pointer at a time: a second finger is ignored
    active = e.pointerId;
    dragging = true; moved = 0; startX = lastX = e.clientX; startAng = ang; lastT = performance.now(); vel = 0;
    pid = e.pointerId;
  });
  reel.addEventListener('pointermove', function (e) {
    if (!dragging || e.pointerId !== active) return;
    var now = performance.now(), dx = e.clientX - startX;
    moved = Math.max(moved, Math.abs(dx));
    if (moved > 6 && pid !== null) { try { reel.setPointerCapture(pid); } catch (err) {} pid = null; reel.classList.add('grabbing'); }
    ang = clampAng(startAng + dx / PX);
    var dt = Math.max(1, now - lastT);
    vel = ((e.clientX - lastX) / PX) / dt * 16;
    lastX = e.clientX; lastT = now;
    if (still()) apply(); else kick();
  });
  function end(e) {
    if (!dragging || (e && e.pointerId !== active)) return;
    dragging = false; pid = null; active = null; reel.classList.remove('grabbing');
    if (still()) { target = Math.round(ang / STEP) * STEP; vel = 0; }
    else target = ang;
    kick();
  }
  // listen on window too: a release outside the reel before capture starts must still end the drag
  addEventListener('pointerup', end);
  addEventListener('pointercancel', end);
  // a drag is not a click
  reel.addEventListener('click', function (e) { if (moved > 6) { e.preventDefault(); e.stopPropagation(); } moved = 0; }, true);

  /* keyboard and buttons */
  cards.forEach(function (c, i) { var a = c.querySelector('a'); if (a) a.addEventListener('focus', function () { go(i); }); });
  if (prevBtn) prevBtn.addEventListener('click', function () { go(sel() + mid - 1); });
  if (nextBtn) nextBtn.addEventListener('click', function () { go(sel() + mid + 1); });

  /* cursor tilt (fine pointers only) */
  if (matchMedia('(pointer: fine)').matches) {
    addEventListener('pointermove', function (e) {
      if (dragging || still()) return;
      tx = (e.clientX / innerWidth - 0.5) * 10;
      ty = (0.5 - e.clientY / innerHeight) * -6;
      kick();
    }, { passive: true });
  }

  var rt = 0;
  addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { measure(); apply(); }, 120); }, { passive: true });

  measure();
  // entrance: the arc swings in from the side once, on load
  if (!still()) { ang = 2.6 * STEP; cy = 8; }
  apply();
  reel.classList.add('ready'); reel.parentNode.classList.add('ready');
  reel.addEventListener('dragstart', function (e) { e.preventDefault(); });
  // the swing-in waits for the first-open intro to lift, so it is seen
  var swung = false;
  function swing() { if (swung) return; swung = true; requestAnimationFrame(function () { requestAnimationFrame(function () { target = 0; kick(); }); }); }
  var introUp = function () { return root.classList.contains('opening') && !root.classList.contains('opening-out'); };
  if (!introUp()) swing();
  new MutationObserver(function () { if (still()) kick(); if (!introUp()) swing(); }).observe(root, { attributes: true, attributeFilter: ['class'] });
})();

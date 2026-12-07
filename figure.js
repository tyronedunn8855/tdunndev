/* Live figure: the caped hero from Blender, lit by an amber spotlight.
   Drag to turn him (with inertia), move the pointer to move the light, switch Textured / Clay / Wireframe.
   Smoothness: loaded at idle, mesh decoded in workers, textures decoded off-thread by the loader,
   shaders compiled without blocking (compileAsync), and frames drawn only while something moves
   and the stage is on screen. */
import * as THREE from 'three';
import { GLTFLoader } from './vendor/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from './vendor/addons/libs/meshopt_decoder.module.js';

export function mount(stage) {
  const root = document.documentElement;
  const still = () => root.classList.contains('still');
  const box = stage.querySelector('.fig-stage');

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) { return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.15;
  const canvas = renderer.domElement;
  canvas.className = 'fig-canvas';
  canvas.setAttribute('aria-hidden', 'true');

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 50);

  /* light: warm key from above, violet rim from behind, a soft light that follows the pointer */
  scene.add(new THREE.HemisphereLight(0xfff4e6, 0x8a7a66, 1.5));
  const key = new THREE.DirectionalLight(0xffe7c8, 3.0);
  key.position.set(-1.6, 4, 6); scene.add(key);
  const spot = new THREE.SpotLight(0xffb238, 40, 0, 0.42, 0.7, 2);
  spot.position.set(0, 4.6, 0.6); spot.target.position.set(0, 0, 0);
  scene.add(spot, spot.target);
  const rim = new THREE.DirectionalLight(0x9b7bff, 2.2); rim.position.set(1.5, 2.4, -3); scene.add(rim);
  const rim2 = new THREE.DirectionalLight(0xffb238, 1.2); rim2.position.set(-2.2, 1.2, -2); scene.add(rim2);
  const hand = new THREE.PointLight(0xffe0b0, 6, 0, 2); hand.position.set(0.8, 1.4, 2.2); scene.add(hand);

  /* pedestal: dark disc, a thin glowing amber edge, and a soft contact shadow */
  const stand = new THREE.Group(); scene.add(stand);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.86, 0.08, 96),
    new THREE.MeshStandardMaterial({ color: 0x1a1612, roughness: 0.55, metalness: 0.15 }));
  disc.position.y = -0.04; stand.add(disc);
  const edge = new THREE.Mesh(new THREE.TorusGeometry(0.825, 0.006, 8, 192),
    new THREE.MeshBasicMaterial({ color: 0xffb238, toneMapped: false }));
  edge.rotation.x = Math.PI / 2; edge.position.y = 0.001; stand.add(edge);
  const sc = document.createElement('canvas'); sc.width = sc.height = 128;
  const sx = sc.getContext('2d'); const g = sx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(0,0,0,0.75)'); g.addColorStop(0.55, 'rgba(0,0,0,0.3)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  sx.fillStyle = g; sx.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.002; stand.add(shadow);

  const spin = new THREE.Group(); scene.add(spin);

  /* state */
  let visible = false, ready = false, raf = 0;
  let yaw = -0.35, vel = 0, dragging = false, lastX = 0, lastT = 0, idleSince = performance.now();
  let lx = 0.5, ly = 0.5, tlx = 0.5, tly = 0.5;
  let last = performance.now(), scrollUntil = 0;
  // while the page scrolls the figure holds still, so the GPU spends that time on the scroll
  addEventListener('scroll', () => { scrollUntil = performance.now() + 160; }, { passive: true });

  function size() {
    const w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // keep the whole figure and pedestal in view at any aspect
    const fitH = 2.75, fitW = 2.1;
    const vFov = THREE.MathUtils.degToRad(camera.fov);
    const distH = fitH / 2 / Math.tan(vFov / 2);
    const distW = fitW / 2 / (Math.tan(vFov / 2) * camera.aspect);
    const d = Math.max(distH, distW);
    camera.position.set(0, 1.3 + d * 0.16, d);
    camera.lookAt(0, 0.92, 0);
    camera.updateProjectionMatrix();
    render();
  }

  function render() { if (ready) renderer.render(scene, camera); }

  function frame(now) {
    raf = 0;
    if (!visible || document.hidden) return;
    if (now < scrollUntil && !dragging) { last = now; raf = requestAnimationFrame(frame); return; }
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    let busy = false;
    if (!dragging) {
      if (Math.abs(vel) > 0.0004) { yaw += vel; vel *= Math.pow(0.92, dt * 60); busy = true; }
      else if (!still() && now - idleSince > 2200) { yaw += dt * 0.32; busy = true; }
    } else busy = true;
    lx += (tlx - lx) * 0.08; ly += (tly - ly) * 0.08;
    if (Math.abs(tlx - lx) > 0.001 || Math.abs(tly - ly) > 0.001) busy = true;
    spin.rotation.y = yaw;
    hand.position.set((lx - 0.5) * 4, 0.4 + ly * 2.2, 2.2);
    render();
    if (busy || !still() && !dragging) raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf && ready && visible && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } }

  /* drag to turn; touch-action: pan-y keeps vertical scrolling native */
  canvas.addEventListener('pointerdown', (e) => {
    dragging = true; lastX = e.clientX; lastT = performance.now(); vel = 0;
    canvas.setPointerCapture(e.pointerId); box.classList.add('grabbing'); kick();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX, now = performance.now();
    const d = dx / box.clientWidth * Math.PI * 1.6;
    yaw += d; vel = d / Math.max(1, now - lastT) * 16;
    lastX = e.clientX; lastT = now;
    if (still()) { spin.rotation.y = yaw; render(); }
  });
  const end = () => { if (!dragging) return; dragging = false; idleSince = performance.now(); box.classList.remove('grabbing'); if (still()) vel = 0; kick(); };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  if (matchMedia('(pointer: fine)').matches) {
    box.addEventListener('pointermove', (e) => {
      const r = box.getBoundingClientRect();
      tlx = (e.clientX - r.left) / r.width; tly = 1 - (e.clientY - r.top) / r.height;
      if (still()) { lx = tlx; ly = tly; hand.position.set((lx - 0.5) * 4, 0.4 + ly * 2.2, 2.2); render(); } else kick();
    }, { passive: true });
  }

  /* turn buttons (keyboard users) */
  stage.querySelectorAll('[data-turn]').forEach((b) => b.addEventListener('click', () => {
    const step = Number(b.dataset.turn) * Math.PI / 4;
    idleSince = performance.now();
    if (still()) { yaw += step; spin.rotation.y = yaw; render(); }
    else { vel = step * (1 - 0.92) / 1.0; kick(); }
  }));

  /* material modes */
  const meshes = [];
  const clay = new THREE.MeshStandardMaterial({ color: 0xc9c1b3, roughness: 0.62, metalness: 0 });
  const wire = new THREE.MeshBasicMaterial({ color: 0xffb238, wireframe: true, transparent: true, opacity: 0.6, toneMapped: false });
  const modeBtns = [...stage.querySelectorAll('[data-mode]')];
  function setMode(m) {
    meshes.forEach((o) => { o.material = m === 'clay' ? clay : m === 'wire' ? wire : o.userData.orig; });
    modeBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === m)));
    render();
  }
  modeBtns.forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));

  // if the GPU drops the context, stop drawing and show the poster again
  canvas.addEventListener('webglcontextlost', () => { ready = false; if (raf) cancelAnimationFrame(raf); raf = 0; box.classList.remove('live'); });
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; kick(); }).observe(box);
  document.addEventListener('visibilitychange', kick);
  new ResizeObserver(size).observe(box);
  new MutationObserver(() => { if (still()) { vel = 0; render(); } else kick(); }).observe(root, { attributes: true, attributeFilter: ['class'] });

  /* load */
  MeshoptDecoder.useWorkers && MeshoptDecoder.useWorkers(2);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.load(stage.dataset.figure, async (gltf) => {
    const model = gltf.scene;
    let tris = 0;
    model.traverse((o) => { if (/^((Man|Woman)_?Head|Handle)/i.test(o.name)) o.visible = false; }); // stray parts in the export (a loose handle floats on his head)
    model.traverse((o) => {
      let shown = true; o.traverseAncestors((a) => { if (a.visible === false) shown = false; });
      if (o.isMesh && o.visible && shown) {
        o.userData.orig = o.material; meshes.push(o); o.frustumCulled = false;
        const gm = o.geometry; tris += (gm.index ? gm.index.count : gm.attributes.position.count) / 3;
      }
    });
    // stand him on the disc, centred, 2 units tall
    model.updateMatrixWorld(true);
    const b = new THREE.Box3();
    meshes.forEach((o) => b.expandByObject(o, true));
    const s = 2 / (b.max.y - b.min.y);
    model.scale.setScalar(s);
    const c = b.getCenter(new THREE.Vector3());
    model.position.set(-c.x * s, -b.min.y * s, -c.z * s);
    spin.add(model);
    const t = stage.querySelector('[data-stat="tris"]');
    if (t) t.textContent = Math.round(tris).toLocaleString('en-US');

    // compile shaders and upload textures before the first visible frame
    try { await renderer.compileAsync(scene, camera); } catch (e) {}
    const texes = new Set();
    model.traverse((o) => { if (o.isMesh) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'specularIntensityMap', 'specularColorMap']) { const tx = o.material[k]; if (tx) texes.add(tx); } });
    for (const tx of texes) { renderer.initTexture(tx); await new Promise((r) => requestAnimationFrame(r)); }
    // warm the other two modes too, so switching never stutters
    meshes.forEach((o) => { o.material = clay; }); try { await renderer.compileAsync(scene, camera); } catch (e) {}
    meshes.forEach((o) => { o.material = wire; }); try { await renderer.compileAsync(scene, camera); } catch (e) {}
    meshes.forEach((o) => { o.material = o.userData.orig; });

    box.prepend(canvas);
    ready = true;
    size();
    spin.rotation.y = yaw;
    render();
    requestAnimationFrame(() => box.classList.add('live'));
    kick();
  }, undefined, () => { /* keep the poster */ });
}

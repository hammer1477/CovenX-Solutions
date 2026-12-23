// The hero's live 3D scene: the CovenX mark (a chrome "C" and a glassy
// blue-violet "X") inside a particle galaxy, with orbiting shapes and bloom.
// Drag to spin, the mouse tilts it, scrolling pulls the camera back.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

export function startScene(canvas, { reducedMotion = false } = {}) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch {
    return null; // no WebGL: the CSS fallback behind the canvas stays visible
  }
  const isSmall = () => window.innerWidth < 760;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isSmall() ? 1.5 : 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 0, 9);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  // ── lights ────────────────────────────────────────────────────────────
  scene.add(new THREE.AmbientLight(0xffffff, 0.35));
  const key = new THREE.PointLight(0x6d7dff, 60, 30); key.position.set(4, 3, 5); scene.add(key);
  const rim = new THREE.PointLight(0xa855f7, 50, 30); rim.position.set(-5, -2, 3); scene.add(rim);
  const top = new THREE.DirectionalLight(0xffffff, 1.2); top.position.set(0, 6, 4); scene.add(top);

  // ── the mark ─────────────────────────────────────────────────────────
  const mark = new THREE.Group();
  const spin = new THREE.Group(); // user drag rotation lives here
  spin.add(mark);
  scene.add(spin);

  const chrome = new THREE.MeshPhysicalMaterial({
    color: 0xf4f6ff, metalness: 1, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.4,
  });
  const cRing = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.34, 48, 160, Math.PI * 1.52), chrome);
  cRing.rotation.z = Math.PI * 0.24;
  cRing.position.x = -0.55;
  mark.add(cRing);
  // rounded end caps so the C looks machined
  const capGeo = new THREE.SphereGeometry(0.34, 32, 32);
  for (const a of [Math.PI * 0.24, Math.PI * 0.24 + Math.PI * 1.52]) {
    const cap = new THREE.Mesh(capGeo, chrome);
    cap.position.set(-0.55 + Math.cos(a) * 1.55, Math.sin(a) * 1.55, 0);
    mark.add(cap);
  }

  const glassBlue = new THREE.MeshPhysicalMaterial({
    color: 0x3b6bff, metalness: 0.15, roughness: 0.08, transmission: 0.55, thickness: 1.2, ior: 1.5,
    iridescence: 1, iridescenceIOR: 1.35, clearcoat: 1, emissive: 0x1d3cff, emissiveIntensity: 0.55,
  });
  const glassViolet = glassBlue.clone();
  glassViolet.color = new THREE.Color(0x8b5cf6);
  glassViolet.emissive = new THREE.Color(0x6d28d9);
  const barGeo = new RoundedBoxGeometry(0.62, 3.6, 0.62, 6, 0.22);
  const bar1 = new THREE.Mesh(barGeo, glassBlue); bar1.rotation.z = -0.62; bar1.position.set(0.75, 0, 0.35);
  const bar2 = new THREE.Mesh(barGeo, glassViolet); bar2.rotation.z = 0.62; bar2.position.set(0.75, 0, -0.05);
  mark.add(bar1, bar2);
  mark.scale.setScalar(0.92);

  // halo ring behind the mark
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(2.75, 0.012, 16, 240),
    new THREE.MeshBasicMaterial({ color: 0x8b9cff, transparent: true, opacity: 0.55 }),
  );
  halo.rotation.x = Math.PI * 0.42;
  scene.add(halo);
  const halo2 = halo.clone();
  halo2.material = halo.material.clone();
  halo2.material.color = new THREE.Color(0xc084fc);
  halo2.scale.setScalar(1.22);
  halo2.rotation.set(Math.PI * 0.6, 0.3, 0);
  scene.add(halo2);

  // ── particle galaxy ─────────────────────────────────────────────────
  const COUNT = isSmall() ? 1400 : 3200;
  const pos = new Float32Array(COUNT * 3);
  const col = new Float32Array(COUNT * 3);
  const seeds = new Float32Array(COUNT);
  const cA = new THREE.Color(0x4f7bff), cB = new THREE.Color(0xa855f7), cC = new THREE.Color(0x22d3ee);
  for (let i = 0; i < COUNT; i++) {
    // a flattened spiral disc plus a loose shell
    const arm = i % 3;
    const r = 2.8 + Math.pow(Math.random(), 0.7) * 7.5;
    const ang = arm * ((Math.PI * 2) / 3) + r * 0.55 + (Math.random() - 0.5) * 0.9;
    const shell = Math.random() < 0.25;
    pos[i * 3] = Math.cos(ang) * r;
    pos[i * 3 + 1] = shell ? (Math.random() - 0.5) * 9 : (Math.random() - 0.5) * 0.9 * (r / 4);
    pos[i * 3 + 2] = Math.sin(ang) * r - 2;
    const c = cA.clone().lerp(Math.random() < 0.5 ? cB : cC, Math.random());
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    seeds[i] = Math.random();
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  pGeo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const dot = makeDotTexture();
  const pMat = new THREE.PointsMaterial({
    size: 0.06, map: dot, vertexColors: true, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, sizeAttenuation: true, opacity: 0.95,
  });
  const galaxy = new THREE.Points(pGeo, pMat);
  galaxy.rotation.x = 0.38;
  scene.add(galaxy);

  // ── orbiting shapes ─────────────────────────────────────────────────
  const shapes = [];
  const wire = (color) => new THREE.MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity: 0.5 });
  const shapeDefs = [
    [new THREE.IcosahedronGeometry(0.42, 0), wire(0x8b9cff), 3.6, 0.0, 0.9],
    [new THREE.OctahedronGeometry(0.34, 0), wire(0xc084fc), 4.2, 2.1, -1.1],
    [new THREE.TorusKnotGeometry(0.26, 0.08, 90, 12), chrome, 3.9, 4.2, 0.5],
    [new THREE.IcosahedronGeometry(0.3, 1), glassViolet, 4.6, 1.2, -0.4],
    [new THREE.BoxGeometry(0.4, 0.4, 0.4), wire(0x22d3ee), 4.4, 5.3, 1.2],
  ];
  for (const [g, m, radius, phase, y] of shapeDefs) {
    const mesh = new THREE.Mesh(g, m);
    scene.add(mesh);
    shapes.push({ mesh, radius, phase, y, speed: 0.12 + Math.random() * 0.1 });
  }

  // ── post-processing: bloom ──────────────────────────────────────────
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.5, 0.45, 0.62);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // ── theme ───────────────────────────────────────────────────────────
  let useBloom = true;
  function applyTheme(theme) {
    const light = theme === "light";
    pMat.blending = light ? THREE.NormalBlending : THREE.AdditiveBlending;
    pMat.opacity = light ? 0.75 : 0.95;
    pMat.size = light ? 0.07 : 0.06;
    pMat.needsUpdate = true;
    // light mode renders straight to the transparent canvas (no bloom chain),
    // so the page's light gradient shows through instead of a flat grey
    useBloom = !light;
    renderer.toneMappingExposure = light ? 1.0 : 0.95;
    chrome.envMapIntensity = light ? 1.4 : 1.05;
    halo.material.color.set(light ? 0x4f46e5 : 0x8b9cff);
    halo2.material.color.set(light ? 0x9333ea : 0xc084fc);
    chrome.color.set(light ? 0xdfe3f5 : 0xf4f6ff);
  }
  applyTheme(document.documentElement.dataset.theme);

  // ── interaction ─────────────────────────────────────────────────────
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  let dragging = false, lastX = 0, lastY = 0, velY = 0, velX = 0, pulse = 0, scrollT = 0;
  const onMove = (e) => {
    mouse.tx = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.ty = (e.clientY / window.innerHeight) * 2 - 1;
    if (dragging) {
      // follow the hand gently: blend toward the drag speed instead of piling it up
      const cap = (v) => Math.max(-0.06, Math.min(0.06, v));
      velY = cap(velY * 0.6 + (e.clientX - lastX) * 0.0011);
      velX = cap(velX * 0.6 + (e.clientY - lastY) * 0.0008);
      lastX = e.clientX; lastY = e.clientY;
    }
  };
  const hero = canvas.parentElement;
  hero.addEventListener("pointerdown", (e) => {
    if (e.target.closest("a, button")) return;
    dragging = true; lastX = e.clientX; lastY = e.clientY; pulse = 1;
    hero.classList.add("grabbing");
    if (!raf) loop();
  });
  window.addEventListener("pointerup", () => { dragging = false; hero.classList.remove("grabbing"); });
  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("scroll", () => {
    scrollT = Math.min(1, window.scrollY / Math.max(1, hero.offsetHeight));
  }, { passive: true });

  // ── sizing ──────────────────────────────────────────────────────────
  function resize() {
    const w = hero.clientWidth, h = hero.clientHeight;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    bloom.resolution.set(w, h);
    camera.aspect = w / h;
    // keep the mark framed: on narrow screens pull back and centre it
    const narrow = w < 900;
    camera.fov = narrow ? 50 : 38;
    camera.updateProjectionMatrix();
    // phones (portrait): small mark in the empty band above the headline
    const portrait = narrow && h > w * 1.3;
    spin.position.set(narrow ? 0 : 2.75, portrait ? 2.75 : narrow ? 1.35 : 0.1, 0);
    spin.scale.setScalar(portrait ? 0.52 : narrow ? 0.78 : 0.95);
  }
  resize();
  window.addEventListener("resize", resize);

  // ── loop (paused while the hero is off screen) ──────────────────────
  let visible = true, raf = 0;
  new IntersectionObserver(([en]) => {
    visible = en.isIntersecting;
    if (visible && !raf) loop();
  }, { threshold: 0 }).observe(hero);

  const clock = new THREE.Clock();
  function loop() {
    raf = 0;
    if (!visible) return;
    const dt = Math.min(clock.getDelta() || 0.016, 0.05);
    const t = clock.elapsedTime;
    mouse.x += (mouse.tx - mouse.x) * 0.035;
    mouse.y += (mouse.ty - mouse.y) * 0.035;

    // drag momentum + gentle idle rotation
    spin.rotation.y += velY + (reducedMotion ? 0 : 0.0025);
    spin.rotation.x += velX;
    spin.rotation.x *= 0.96; // spring back upright
    velY *= 0.92; velX *= 0.88;

    mark.rotation.y = mouse.x * 0.3;
    mark.rotation.x = mouse.y * 0.2;
    mark.position.y = Math.sin(t * 1.1) * 0.12;
    pulse *= 0.92;
    const s = 0.92 * (1 + pulse * 0.08);
    mark.scale.setScalar(s);
    glassBlue.emissiveIntensity = 0.55 + Math.sin(t * 2) * 0.15 + pulse;
    glassViolet.emissiveIntensity = 0.55 + Math.cos(t * 2) * 0.15 + pulse;

    halo.rotation.z = t * 0.15;
    halo2.rotation.z = -t * 0.1;
    galaxy.rotation.y = t * 0.03 + mouse.x * 0.12;
    galaxy.rotation.x = 0.38 + mouse.y * 0.06;

    for (const sh of shapes) {
      const a = sh.phase + t * sh.speed;
      sh.mesh.position.set(spin.position.x + Math.cos(a) * sh.radius, spin.position.y + sh.y + Math.sin(t + sh.phase) * 0.25, Math.sin(a) * sh.radius * 0.6);
      sh.mesh.rotation.x += dt * 0.6;
      sh.mesh.rotation.y += dt * 0.8;
    }

    // scroll: camera pulls back and rises as the hero leaves
    camera.position.z = 9 + scrollT * 5;
    camera.position.y = scrollT * 1.6 + mouse.y * -0.25;
    camera.position.x = mouse.x * 0.35;
    camera.lookAt(spin.position.x * 0.35, spin.position.y * 0.3, 0);

    if (useBloom) composer.render(); else renderer.render(scene, camera);
    if (!reducedMotion || dragging || Math.abs(velY) > 0.0005) raf = requestAnimationFrame(loop);
  }
  loop();

  return {
    setTheme(t) { applyTheme(t); if (!raf) loop(); },
  };
}

// soft round particle sprite
function makeDotTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.35, "rgba(255,255,255,.6)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

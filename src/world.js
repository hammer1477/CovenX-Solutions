// The living background: one particle field fixed behind the page that
// morphs into a new shape for every section as you scroll:
//   stars (stats) → cube lattice (services) → rolling wave (work)
//   → breathing sphere (anything) → DNA helix (process)
//   → torus knot (stack) → ring vortex (contact).
// Particles shy away from the mouse. A single draw call; all animation
// happens on the GPU.
import * as THREE from "three";

const SHAPES = 7;

export function startWorld(canvas, { reducedMotion = false, sections = [] } = {}) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: "high-performance" });
  } catch {
    return null;
  }
  const small = innerWidth < 760;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.set(0, 0, 11);

  // ── shape generators (each returns N points) ─────────────────────────
  const N = small ? 4200 : 9000;
  const rnd = (a = 1) => (Math.random() * 2 - 1) * a;

  const stars = (i) => {
    const r = 5 + Math.pow(Math.random(), 0.6) * 9;
    const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u);
    return [Math.cos(th) * s * r * 1.5, u * r * 0.8, Math.sin(th) * s * r - 3];
  };
  const cube = (i) => {
    // points along the edges and on a grid over the faces of a cube
    const S = 2.9, g = 6;
    if (i % 3 === 0) { // edges
      const axis = i % 12 / 4 | 0, t = Math.random() * 2 - 1;
      const a = Math.random() < 0.5 ? -1 : 1, b = Math.random() < 0.5 ? -1 : 1;
      const p = axis === 0 ? [t, a, b] : axis === 1 ? [a, t, b] : [a, b, t];
      return p.map((v) => v * S);
    }
    const face = (Math.random() * 6) | 0, sgn = face % 2 ? 1 : -1;
    const u = Math.round(rnd(1) * g) / g, v = Math.random() * 2 - 1;
    const [x, y] = Math.random() < 0.5 ? [u, v] : [v, u];
    const p = face < 2 ? [sgn, x, y] : face < 4 ? [x, sgn, y] : [x, y, sgn];
    return p.map((c) => c * S);
  };
  const wave = (i) => {
    const cols = small ? 70 : 110, rows = Math.ceil(N / cols);
    const cx = i % cols, cz = (i / cols) | 0;
    return [(cx / (cols - 1) - 0.5) * 30, -2.6, (cz / (rows - 1) - 0.5) * 18 - 3];
  };
  const helix = (i) => {
    const t = Math.random(), x = (t - 0.5) * 22, a = t * Math.PI * 9;
    const R = 1.7;
    if (i % 5 === 0) { // rungs between the strands
      const k = Math.random() * 2 - 1;
      return [x, Math.cos(a) * R * k, Math.sin(a) * R * k];
    }
    const strand = i % 2 ? Math.PI : 0;
    return [x + rnd(0.05), Math.cos(a + strand) * R + rnd(0.08), Math.sin(a + strand) * R + rnd(0.08)];
  };
  const knot = (i) => {
    const t = Math.random() * Math.PI * 2, p = 2, q = 3;
    const r = 2.2 + Math.cos(q * t) * 1.0;
    const c = [r * Math.cos(p * t), r * Math.sin(p * t), Math.sin(q * t) * 1.0];
    // thicken into a tube
    const th = Math.random() * Math.PI * 2, rr = 0.32 * Math.sqrt(Math.random());
    return [c[0] + Math.cos(th) * rr, c[1] + Math.sin(th) * rr, c[2] + rnd(rr)];
  };
  const vortex = (i) => {
    const ring = i % 5, a = Math.random() * Math.PI * 2;
    const R = 1.6 + ring * 1.05 + rnd(0.06);
    return [Math.cos(a) * R, Math.sin(a) * R * 0.92, -ring * 0.9 + rnd(0.12)];
  };
  const orb = (i) => {
    // a fibonacci sphere with a thin equatorial ring
    if (i % 6 === 0) {
      const a = Math.random() * Math.PI * 2, R = 4.6 + rnd(0.08);
      return [Math.cos(a) * R, rnd(0.05), Math.sin(a) * R];
    }
    const k = i / N, phi = Math.acos(1 - 2 * k), th = Math.PI * (1 + Math.sqrt(5)) * i;
    const R = 3.1;
    return [Math.cos(th) * Math.sin(phi) * R, Math.cos(phi) * R, Math.sin(th) * Math.sin(phi) * R];
  };
  const gens = [stars, cube, wave, orb, helix, knot, vortex];

  const geo = new THREE.BufferGeometry();
  const seeds = new Float32Array(N);
  for (let s = 0; s < SHAPES; s++) {
    const arr = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const p = gens[s](i);
      arr[i * 3] = p[0]; arr[i * 3 + 1] = p[1]; arr[i * 3 + 2] = p[2];
    }
    geo.setAttribute(`p${s}`, new THREE.BufferAttribute(arr, 3));
    if (s === 0) geo.setAttribute("position", new THREE.BufferAttribute(arr, 3));
  }
  for (let i = 0; i < N; i++) seeds[i] = Math.random();
  geo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));

  const uniforms = {
    uMorph: { value: 0 },
    uTime: { value: 0 },
    uSize: { value: small ? 34 : 42 },
    uPixel: { value: renderer.getPixelRatio() },
    uMouse: { value: new THREE.Vector3(99, 99, 0) },
    uOpacity: { value: 0 },
    uCA: { value: new THREE.Color() },
    uCB: { value: new THREE.Color() },
    uCC: { value: new THREE.Color() },
    uLight: { value: 0 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec3 p0; attribute vec3 p1; attribute vec3 p2; attribute vec3 p3; attribute vec3 p4; attribute vec3 p5; attribute vec3 p6;
      attribute float aSeed;
      uniform float uMorph, uTime, uSize, uPixel, uOpacity;
      uniform vec3 uMouse, uCA, uCB, uCC;
      varying vec3 vColor; varying float vAlpha;

      mat3 rotY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0., -s, 0., 1., 0., s, 0., c); }
      mat3 rotX(float a) { float c = cos(a), s = sin(a); return mat3(1., 0., 0., 0., c, s, 0., -s, c); }
      mat3 rotZ(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0., -s, c, 0., 0., 0., 1.); }

      vec3 shape(float i) {
        if (i < .5) return p0;
        if (i < 1.5) return rotY(uTime * .22) * rotX(.5) * p1;
        if (i < 2.5) {
          vec3 p = p2;
          p.y += sin(p.x * .45 + uTime * 1.1) * .7 + cos(p.z * .6 + uTime * .8) * .5;
          return p;
        }
        if (i < 3.5) {
          float br = 1. + sin(uTime * 1.4 + p3.y * 1.2) * .06;
          return rotX(.35) * rotY(uTime * .2) * (p3 * br);
        }
        if (i < 4.5) return rotX(uTime * .35) * p4;
        if (i < 5.5) return rotZ(uTime * .18) * rotY(uTime * .25) * p5;
        return rotZ(uTime * (.1 + mod(floor(length(p6.xy)), 2.) * .1)) * p6;
      }

      void main() {
        float m = clamp(uMorph, 0., 6.);
        float a = floor(m), f = m - a;
        // stagger: each particle starts its trip at a slightly different time
        float k = smoothstep(0., 1., clamp((f - aSeed * .35) / .65, 0., 1.));
        vec3 pos = mix(shape(a), shape(min(a + 1., 6.)), k);
        // particles that are mid-flight swirl a little
        float flight = sin(k * 3.14159);
        pos += flight * vec3(sin(aSeed * 50.), cos(aSeed * 70.), sin(aSeed * 30.)) * 1.4;
        // gentle idle drift
        pos += .06 * vec3(sin(uTime * .7 + aSeed * 40.), cos(uTime * .6 + aSeed * 30.), sin(uTime * .5 + aSeed * 20.));

        vec4 world = modelMatrix * vec4(pos, 1.);
        // shy away from the mouse
        vec2 d = world.xy - uMouse.xy;
        float dist = length(d);
        world.xy += (d / max(dist, .001)) * smoothstep(2.6, 0., dist) * 1.1;

        vec4 mv = viewMatrix * world;
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * uPixel * (.45 + aSeed * .9) / -mv.z;

        vec3 c = mix(uCA, uCB, aSeed);
        c = mix(c, uCC, step(.86, fract(aSeed * 13.)));
        vColor = c;
        vAlpha = uOpacity * (.45 + .55 * fract(aSeed * 7.)) * (1. + flight * .6);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uLight;
      varying vec3 vColor; varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - .5);
        float a = smoothstep(.5, .05, d);
        float core = smoothstep(.18, 0., d);
        vec3 col = mix(vColor, vec3(1.), core * .55 * (1. - uLight));
        gl_FragColor = vec4(col, a * vAlpha);
      }`,
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);

  // ── theme ──────────────────────────────────────────────────────────
  let light = false;
  function applyTheme(t) {
    light = t === "light";
    mat.blending = light ? THREE.NormalBlending : THREE.AdditiveBlending;
    mat.needsUpdate = true;
    uniforms.uLight.value = light ? 1 : 0;
    uniforms.uCA.value.set(light ? 0x2546f5 : 0x4f7bff);
    uniforms.uCB.value.set(light ? 0x7c3aed : 0xa855f7);
    uniforms.uCC.value.set(light ? 0x0891b2 : 0x22d3ee);
  }
  applyTheme(document.documentElement.dataset.theme);

  // ── scroll → which shape ───────────────────────────────────────────
  // each section boundary adds one step; the morph happens over ~80% of
  // a screen height around the boundary, so shapes hold inside a section
  let bounds = [], heroEnd = 0;
  function measure() {
    const y0 = scrollY;
    bounds = sections.slice(0, -1).map((el) => {
      const r = el.getBoundingClientRect();
      return r.bottom + y0;
    });
    const hero = document.getElementById("hero");
    heroEnd = hero ? hero.offsetHeight : 0;
  }
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  function targetMorph() {
    const y = scrollY + innerHeight * 0.5, w = innerHeight * 0.4;
    return bounds.reduce((m, b) => m + smooth(b - w, b + w, y), 0);
  }

  // ── sizing + input ─────────────────────────────────────────────────
  let W = 1, H = 1;
  function resize() {
    W = innerWidth; H = innerHeight;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.fov = W < 760 ? 62 : 50;
    camera.updateProjectionMatrix();
    measure();
  }
  resize();
  addEventListener("resize", resize);
  // layout shifts as images load / reveals settle
  addEventListener("load", measure);
  setTimeout(measure, 1500);

  const mouse = { x: 0, y: 0, tx: 0, ty: 0, active: false };
  addEventListener("pointermove", (e) => {
    mouse.tx = (e.clientX / W) * 2 - 1;
    mouse.ty = -(e.clientY / H) * 2 + 1;
    mouse.active = true;
  }, { passive: true });
  document.addEventListener("pointerleave", () => { mouse.active = false; });

  // ── loop ───────────────────────────────────────────────────────────
  const clock = new THREE.Clock();
  let morph = 0, raf = 0;
  function loop() {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    // fade in once the hero scrolls away; nothing to draw while it covers the screen
    const vis = smooth(heroEnd * 0.45, heroEnd * 0.95, scrollY);
    uniforms.uOpacity.value = vis * (light ? 0.55 : 0.75);
    if (vis <= 0.001) return;

    morph += (targetMorph() - morph) * Math.min(1, dt * 3.2);
    uniforms.uMorph.value = morph;
    if (!reducedMotion) uniforms.uTime.value = t;

    mouse.x += (mouse.tx - mouse.x) * 0.06;
    mouse.y += (mouse.ty - mouse.y) * 0.06;
    // mouse position on the z=0 plane, in world units
    const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
    if (mouse.active) uniforms.uMouse.value.set(mouse.tx * halfH * camera.aspect, mouse.ty * halfH, 0);
    else uniforms.uMouse.value.set(99, 99, 0);

    points.rotation.y = mouse.x * 0.18;
    points.rotation.x = -mouse.y * 0.1;
    camera.position.x = mouse.x * 0.4;
    camera.position.y = mouse.y * 0.25;
    camera.lookAt(0, 0, 0);

    renderer.render(scene, camera);
  }
  loop();

  return {
    setTheme(t) { applyTheme(t); },
    remeasure: measure,
  };
}

// Real 3D objects that live inside page sections. One transparent canvas
// is fixed over the page; every frame each object is drawn into the exact
// screen rectangle of its placeholder element ([data-3d="…"]) using a
// viewport + scissor. One WebGL context, any number of objects.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export function startViews(canvas, { reducedMotion = false } = {}) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.autoClear = false;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const makeScene = () => {
    const scene = new THREE.Scene();
    scene.environment = env;
    scene.add(new THREE.AmbientLight(0xffffff, 0.4));
    const key = new THREE.PointLight(0x7c8cff, 40, 20); key.position.set(3, 3, 4); scene.add(key);
    const rim = new THREE.PointLight(0xc084fc, 34, 20); rim.position.set(-4, -2, 3); scene.add(rim);
    const top = new THREE.DirectionalLight(0xffffff, 1.4); top.position.set(1, 5, 4); scene.add(top);
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
    camera.position.set(0, 0, 6.2);
    const pivot = new THREE.Group();
    scene.add(pivot);
    return { scene, camera, pivot };
  };

  const glass = (color, emissive) => new THREE.MeshPhysicalMaterial({
    color, metalness: 0.1, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05,
    iridescence: 0.9, iridescenceIOR: 1.4, emissive: emissive ?? color, emissiveIntensity: 0.25,
  });
  const chrome = () => new THREE.MeshPhysicalMaterial({ color: 0xeef1ff, metalness: 1, roughness: 0.14, clearcoat: 1, envMapIntensity: 1.3 });

  // ── object builders ────────────────────────────────────────────────
  const builders = {
    // a liquid, iridescent blob that ripples (the AI card)
    blob() {
      const v = makeScene();
      const geo = mergeVertices(new THREE.IcosahedronGeometry(1.25, small() ? 18 : 30));
      const base = geo.attributes.position.array.slice();
      const mat = new THREE.MeshPhysicalMaterial({
        color: 0x6d6bff, metalness: 0.25, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04,
        iridescence: 1, iridescenceIOR: 1.7, iridescenceThicknessRange: [200, 900],
        emissive: 0x3b1d9a, emissiveIntensity: 0.35, sheen: 1, sheenColor: new THREE.Color(0xc4b5fd),
      });
      const mesh = new THREE.Mesh(geo, mat);
      v.pivot.add(mesh);
      // a thin orbit ring with a satellite
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.012, 8, 160), new THREE.MeshBasicMaterial({ color: 0xa5b4fc, transparent: true, opacity: 0.6 }));
      ring.rotation.x = 1.2;
      const sat = new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 24), chrome());
      v.pivot.add(ring, sat);
      let energy = 0;
      v.update = (t, s) => {
        energy += ((s.hover ? 1 : 0) - energy) * 0.05;
        const pos = geo.attributes.position.array;
        const amp = 0.11 + energy * 0.14, sp = 0.9 + energy * 1.2;
        for (let i = 0; i < pos.length; i += 3) {
          const x = base[i], y = base[i + 1], z = base[i + 2];
          const n = Math.sin(x * 2.1 + t * sp) * Math.sin(y * 2.4 + t * sp * 1.3) * Math.sin(z * 2.2 + t * sp * 0.8)
                  + 0.5 * Math.sin(x * 4.3 - t * sp * 1.6 + y * 3.1);
          const k = 1 + n * amp;
          pos[i] = x * k; pos[i + 1] = y * k; pos[i + 2] = z * k;
        }
        geo.attributes.position.needsUpdate = true;
        geo.computeVertexNormals();
        mesh.rotation.y = t * 0.25;
        v.pivot.rotation.y += (s.px * 0.6 - v.pivot.rotation.y) * 0.05;
        v.pivot.rotation.x += (s.py * 0.4 - v.pivot.rotation.x) * 0.05;
        sat.position.set(Math.cos(t * 0.9) * 1.85, Math.sin(t * 0.9) * 1.85 * Math.cos(1.2), Math.sin(t * 0.9) * 1.85 * Math.sin(1.2));
      };
      return v;
    },

    // a glass chat bubble with typing dots (AI Customer Concierge)
    concierge() {
      const v = makeScene();
      const bubble = new THREE.Mesh(new RoundedBoxGeometry(2.3, 1.5, 0.55, 8, 0.42), glass(0x3b6bff, 0x1d3cff));
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.6, 24), bubble.material);
      tail.position.set(-0.7, -0.88, 0); tail.rotation.z = 0.5;
      const dots = [-0.55, 0, 0.55].map((x) => {
        const d = new THREE.Mesh(new THREE.SphereGeometry(0.17, 32, 32), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.2, clearcoat: 1, emissive: 0xffffff, emissiveIntensity: 0.25 }));
        d.position.set(x, 0, 0.36);
        return d;
      });
      const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), chrome());
      spark.position.set(1.35, 0.95, 0.2);
      v.pivot.add(bubble, tail, spark, ...dots);
      v.update = (t, s) => {
        dots.forEach((d, i) => { d.position.y = Math.max(0, Math.sin(t * 5 - i * 0.7)) * 0.22; });
        spark.rotation.y = t * 1.6; spark.rotation.x = t;
        v.pivot.rotation.y = Math.sin(t * 0.6) * 0.35 + s.px * 0.5;
        v.pivot.rotation.x = Math.sin(t * 0.8) * 0.12 + s.py * 0.3;
        v.pivot.position.y = Math.sin(t * 1.2) * 0.1;
      };
      return v;
    },

    // a fan of glossy ad cards with a gold spark (AI Advertising Studio)
    studio() {
      const v = makeScene();
      const colors = [[0xec4899, 0x9d174d], [0xf97316, 0x9a3412], [0x8b5cf6, 0x4c1d95]];
      const cards = colors.map(([c, e], i) => {
        const m = new THREE.Mesh(new RoundedBoxGeometry(1.15, 1.55, 0.07, 4, 0.06), new THREE.MeshPhysicalMaterial({
          color: c, emissive: e, emissiveIntensity: 0.3, metalness: 0.2, roughness: 0.18, clearcoat: 1, iridescence: 0.6,
        }));
        // a white "image" panel and two text lines on each card
        const img = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.7), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }));
        img.position.set(0, 0.24, 0.04);
        const l1 = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.08), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 }));
        l1.position.set(-0.07, -0.33, 0.04);
        const l2 = l1.clone(); l2.scale.x = 0.6; l2.position.set(-0.2, -0.48, 0.04);
        m.add(img, l1, l2);
        v.pivot.add(m);
        return { m, i };
      });
      const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), new THREE.MeshPhysicalMaterial({ color: 0xfbbf24, metalness: 1, roughness: 0.15, emissive: 0x92400e, emissiveIntensity: 0.4 }));
      spark.position.set(0.9, 1.05, 0.6);
      v.pivot.add(spark);
      let open = 0;
      v.update = (t, s) => {
        open += ((s.hover ? 1 : 0.55) - open) * 0.06;
        cards.forEach(({ m, i }) => {
          const k = i - 1;
          m.position.set(k * 0.75 * open, -Math.abs(k) * 0.12 * open, k * 0.12);
          m.rotation.z = -k * 0.32 * open;
        });
        spark.rotation.y = t * 1.8; spark.rotation.z = t * 0.7;
        spark.position.y = 1.05 + Math.sin(t * 2) * 0.12;
        v.pivot.rotation.y = Math.sin(t * 0.5) * 0.4 + s.px * 0.5;
        v.pivot.rotation.x = -0.15 + s.py * 0.3;
      };
      return v;
    },

    // a half-unwrapped chocolate bar in gold foil (Chocolate Boutique)
    boutique() {
      const v = makeScene();
      const choc = new THREE.MeshPhysicalMaterial({ color: 0x4a2412, roughness: 0.32, metalness: 0.05, clearcoat: 0.8, clearcoatRoughness: 0.25, sheen: 0.6, sheenColor: new THREE.Color(0x9a5a33) });
      const bar = new THREE.Group();
      const slab = new THREE.Mesh(new RoundedBoxGeometry(2.4, 1.3, 0.16, 4, 0.05), choc);
      bar.add(slab);
      const piece = new RoundedBoxGeometry(0.52, 0.56, 0.14, 4, 0.06);
      for (let x = 0; x < 4; x++) for (let y = 0; y < 2; y++) {
        const p = new THREE.Mesh(piece, choc);
        p.position.set(-0.87 + x * 0.58, -0.3 + y * 0.6, 0.1);
        bar.add(p);
      }
      const foil = new THREE.Mesh(new RoundedBoxGeometry(1.3, 1.42, 0.36, 4, 0.06), new THREE.MeshPhysicalMaterial({ color: 0xd4a14a, metalness: 1, roughness: 0.22, clearcoat: 1 }));
      foil.position.set(0.62, 0, 0.04);
      const band = new THREE.Mesh(new RoundedBoxGeometry(0.34, 1.46, 0.4, 3, 0.04), new THREE.MeshPhysicalMaterial({ color: 0x7c2d12, roughness: 0.4, clearcoat: 1 }));
      band.position.set(0.55, 0, 0.04);
      bar.add(foil, band);
      bar.rotation.z = 0.18;
      v.pivot.add(bar);
      let unwrap = 0;
      v.update = (t, s) => {
        unwrap += ((s.hover ? 1 : 0) - unwrap) * 0.06;
        foil.position.x = 0.62 + unwrap * 0.75;
        band.position.x = 0.55 + unwrap * 0.75;
        v.pivot.rotation.y = t * 0.45 + s.px * 0.6;
        v.pivot.rotation.x = -0.35 + Math.sin(t * 0.7) * 0.12 + s.py * 0.3;
        v.pivot.position.y = Math.sin(t * 1.1) * 0.1;
      };
      return v;
    },


    // "whatever you need": one glass object that morphs into a new shape
    // each time the headline word changes
    anything() {
      const v = makeScene();
      v.camera.position.z = 7;
      const palette = [0x5b7bff, 0x8b5cf6, 0x22d3ee, 0xec4899, 0xf59e0b, 0x10b981];
      const geos = [
        new THREE.TorusKnotGeometry(0.95, 0.32, 220, 32, 2, 3),
        new RoundedBoxGeometry(1.7, 1.7, 1.7, 6, 0.32),
        new THREE.TorusGeometry(1.15, 0.42, 48, 140),
        new THREE.IcosahedronGeometry(1.35, 0),
        new THREE.CapsuleGeometry(0.62, 1.2, 12, 32),
        new THREE.OctahedronGeometry(1.4, 0),
        new THREE.SphereGeometry(1.25, 64, 64),
        new THREE.ConeGeometry(1.15, 2.1, 6, 1),
      ];
      const meshes = geos.map((g, i) => {
        const m = new THREE.Mesh(g, glass(palette[i % palette.length]));
        m.material.emissiveIntensity = 0.3;
        m.scale.setScalar(i === 0 ? 1 : 0.001);
        v.pivot.add(m);
        return { m, s: i === 0 ? 1 : 0 };
      });
      // a halo of orbiting sparks
      const N = 420, pos = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) {
        const a = Math.random() * Math.PI * 2, r = 2.1 + Math.random() * 0.5;
        pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = (Math.random() - 0.5) * 0.35; pos[i * 3 + 2] = Math.sin(a) * r;
      }
      const pg = new THREE.BufferGeometry(); pg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      const sparks = new THREE.Points(pg, new THREE.PointsMaterial({ map: dotTexture(), color: 0xa5b4fc, size: 0.07, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
      sparks.rotation.x = 0.35;
      v.pivot.add(sparks);
      let cur = 0, kick = 0;
      addEventListener("covenx:word", (e) => { cur = e.detail % meshes.length; kick = 1; });
      v.update = (t, s) => {
        kick *= 0.94;
        meshes.forEach((o, i) => {
          const target = i === cur ? 1 : 0;
          o.s += (target - o.s) * 0.09;
          // overshoot on the way in, spin on the way out
          const sc = Math.max(0.001, o.s * (1 + (i === cur ? kick * 0.25 : 0)));
          o.m.scale.setScalar(sc);
          o.m.visible = sc > 0.01;
          o.m.rotation.x = t * 0.4 + (1 - o.s) * 2;
          o.m.rotation.y = t * 0.55 + (1 - o.s) * 3;
        });
        sparks.rotation.y = t * 0.3 + kick * 2;
        const lightMode = document.documentElement.dataset.theme === "light";
        if (sparks.userData.light !== lightMode) {
          sparks.userData.light = lightMode;
          sparks.material.color.set(lightMode ? 0x4f46e5 : 0xa5b4fc);
          sparks.material.blending = lightMode ? THREE.NormalBlending : THREE.AdditiveBlending;
          sparks.material.opacity = lightMode ? 0.7 : 0.85;
          sparks.material.needsUpdate = true;
        }
        v.pivot.rotation.y = s.px * 0.5;
        v.pivot.rotation.x = s.py * 0.35;
        v.pivot.position.y = Math.sin(t * 1.1) * 0.12;
      };
      return v;
    },

    // contact panel: an iridescent knot and a chrome gem in a wire cage
    knot() {
      const v = makeScene();
      const m = new THREE.Mesh(new THREE.TorusKnotGeometry(0.85, 0.3, 220, 32, 2, 3), glass(0x5b7bff, 0x2b3bd9));
      v.pivot.add(m);
      v.update = (t, s) => {
        m.rotation.x = t * 0.4; m.rotation.y = t * 0.55;
        v.pivot.rotation.y = s.px * 0.5; v.pivot.rotation.x = s.py * 0.4;
        v.pivot.position.y = Math.sin(t * 1.3) * 0.12;
      };
      return v;
    },
    gem() {
      const v = makeScene();
      const g = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 0), chrome());
      const cage = new THREE.Mesh(new THREE.IcosahedronGeometry(1.45, 1), new THREE.MeshBasicMaterial({ color: 0xc084fc, wireframe: true, transparent: true, opacity: 0.55 }));
      v.pivot.add(g, cage);
      v.update = (t, s) => {
        g.rotation.x = t * 0.6; g.rotation.y = t * 0.8;
        cage.rotation.y = -t * 0.3; cage.rotation.z = t * 0.2;
        v.pivot.rotation.y = s.px * 0.5; v.pivot.rotation.x = s.py * 0.4;
        v.pivot.position.y = Math.cos(t * 1.2) * 0.12;
      };
      return v;
    },
  };
  function small() { return innerWidth < 760; }
  function dotTexture() {
    const c = document.createElement("canvas"); c.width = c.height = 64;
    const g = c.getContext("2d"), grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, "rgba(255,255,255,1)"); grd.addColorStop(0.4, "rgba(255,255,255,.6)"); grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }

  // ── wire placeholders to objects ───────────────────────────────────
  const items = [...document.querySelectorAll("[data-3d]")].flatMap((el) => {
    const make = builders[el.dataset["3d"]];
    if (!make) return [];
    const v = make();
    return [{
      el, v,
      gate: el.closest(".reveal"),          // wait for the card to reveal
      host: el.closest("[data-tilt], .tile, .project-visual, .cta-panel") || el.parentElement,
      appear: 0, hover: false, px: 0, py: 0,
    }];
  });
  if (!items.length) return null;

  items.forEach((it) => {
    it.host.addEventListener("pointerenter", () => { it.hover = true; });
    it.host.addEventListener("pointerleave", () => { it.hover = false; });
  });
  let mx = -1, my = -1;
  addEventListener("pointermove", (e) => { mx = e.clientX; my = e.clientY; }, { passive: true });

  // ── theme ──────────────────────────────────────────────────────────
  function applyTheme(t) {
    renderer.toneMappingExposure = t === "light" ? 0.95 : 1.05;
  }
  applyTheme(document.documentElement.dataset.theme);

  // ── loop ───────────────────────────────────────────────────────────
  let W = 0, H = 0;
  function resize() {
    W = innerWidth; H = innerHeight;
    renderer.setSize(W, H, false);
  }
  resize();
  addEventListener("resize", resize);

  const clock = new THREE.Clock();
  let drewLast = false;
  const ease = (x) => 1 - Math.pow(1 - x, 3);
  function loop() {
    requestAnimationFrame(loop);
    const dt = Math.min(clock.getDelta(), 0.1);
    const t = reducedMotion ? 0 : clock.elapsedTime;
    const visible = [];
    for (const it of items) {
      const r = it.el.getBoundingClientRect();
      if (r.width < 2 || r.bottom < 0 || r.top > H || r.right < 0 || r.left > W) continue;
      if (it.gate && !it.gate.classList.contains("in")) continue;
      visible.push([it, r]);
    }
    if (!visible.length && !drewLast) return;

    renderer.setScissorTest(false);
    renderer.clear();
    renderer.setScissorTest(true);
    for (const [it, r] of visible) {
      it.appear = Math.min(1, it.appear + dt * 1.4); // ~0.7s pop-in
      // pointer position relative to the object, -1..1, softened
      const tx = mx < 0 ? 0 : Math.max(-1, Math.min(1, (mx - (r.left + r.width / 2)) / (W / 2)));
      const ty = my < 0 ? 0 : Math.max(-1, Math.min(1, (my - (r.top + r.height / 2)) / (H / 2)));
      it.px += (tx - it.px) * 0.05; it.py += (ty - it.py) * 0.05;
      it.v.update(t, it);
      it.v.pivot.scale.setScalar(0.001 + ease(it.appear));
      const x = r.left, y = H - r.bottom;
      renderer.setViewport(x, y, r.width, r.height);
      renderer.setScissor(x, y, r.width, r.height);
      it.v.camera.aspect = r.width / r.height;
      it.v.camera.updateProjectionMatrix();
      renderer.render(it.v.scene, it.v.camera);
    }
    drewLast = visible.length > 0;
  }
  loop();

  return { setTheme: applyTheme };
}

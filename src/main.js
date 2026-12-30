import "./style.css";
import { PROJECTS } from "./projects.js";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// ── 3D hero (loaded on its own so the page is interactive immediately) ──
let scene = null, world = null, views = null;

// ── loader: real progress (fonts, 3D engine, first frame), 1.8s–4.5s ──
const loader = $("#loader");
const ld = { target: 8, shown: 0, done: false, t0: performance.now() };
function finishLoader() {
  if (ld.done) return;
  ld.done = true;
  ld.target = 100;
  const wait = Math.max(0, 1800 - (performance.now() - ld.t0)); // let the intro animation finish
  setTimeout(() => {
    loader?.classList.add("done");
    root.classList.remove("is-loading");
    document.body.classList.add("ready"); // hero headline rises as the loader leaves
    setTimeout(() => loader?.remove(), 1200);
  }, wait + 260);
}
if (loader) {
  const bar = $("#ldBar"), pct = $("#ldPct");
  (function tickLoader() {
    ld.shown += (ld.target - ld.shown) * 0.12;
    if (ld.target - ld.shown < 0.5) ld.shown = ld.target;
    bar.style.transform = `scaleX(${ld.shown / 100})`;
    pct.textContent = String(Math.round(ld.shown));
    if (ld.shown < 100) requestAnimationFrame(tickLoader);
  })();
  setTimeout(finishLoader, 4500); // never hold the page longer than this
}
const bump = (n) => { if (!ld.done) ld.target = Math.min(95, ld.target + n); };
const fontsReady = (document.fonts?.ready ?? Promise.resolve()).then(() => bump(30));
const sceneReady = import("./scene.js").then(({ startScene }) => {
  bump(30);
  scene = startScene($("#scene"), { reducedMotion }); // renders its first frame before returning
  if (scene) $("#hero").classList.add("has-3d");
  return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
}).then(() => bump(27)).catch(() => {});
Promise.all([fontsReady, sceneReady]).then(finishLoader);
if (!loader) document.body.classList.add("ready");
// the morphing background field + in-section 3D objects load right after
const idle = (f) => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 1200 }) : setTimeout(f, 300));
// …but only once the visitor starts scrolling: both are invisible while the
// hero fills the screen, so phones don't pay for them on first load
let layersStarted = false;
function startLayers() {
  if (layersStarted) return;
  layersStarted = true;
  removeEventListener("scroll", onFirstScroll);
  idle(loadLayers);
}
const onFirstScroll = () => startLayers();
if (scrollY > 0 || location.hash) startLayers();
else addEventListener("scroll", onFirstScroll, { passive: true });
function loadLayers() {
  import("./world.js").then(({ startWorld }) => {
    const sections = ["stats", "services", "work", "anything", "process", "stack", "contact"].map((id) => document.getElementById(id)).filter(Boolean);
    world = startWorld($("#world"), { reducedMotion, sections });
    if (world) root.classList.add("has-world");
  });
  import("./views.js").then(({ startViews }) => {
    views = startViews($("#views"), { reducedMotion });
    if (views) root.classList.add("has-views");
  });
}

// ── theme ─────────────────────────────────────────────────────────────
function setTheme(t, save = true) {
  root.classList.add("theme-switching");
  root.dataset.theme = t;
  if (save) try { localStorage.setItem("covenx_site_theme", t); } catch {}
  const meta = $('meta[name="theme-color"]');
  meta.setAttribute("content", meta.dataset[t]);
  $("#themeBtn").setAttribute("aria-label", t === "dark" ? "Switch to light mode" : "Switch to dark mode");
  scene?.setTheme(t);
  world?.setTheme(t);
  views?.setTheme(t);
  setTimeout(() => root.classList.remove("theme-switching"), 400);
}
$("#themeBtn").addEventListener("click", () => setTheme(root.dataset.theme === "dark" ? "light" : "dark"));
matchMedia("(prefers-color-scheme: light)").addEventListener("change", (e) => {
  let saved = null;
  try { saved = localStorage.getItem("covenx_site_theme"); } catch {}
  if (!saved) setTheme(e.matches ? "light" : "dark", false);
});

// ── nav: shrink on scroll, mobile menu, progress bar ──────────────────
const nav = $("#nav"), progress = $("#progress");
function onScroll() {
  nav.classList.toggle("scrolled", scrollY > 10);
  const max = document.documentElement.scrollHeight - innerHeight;
  progress.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
}
addEventListener("scroll", onScroll, { passive: true });
onScroll();
const menuBtn = $("#menuBtn"), navLinks = $("#navLinks");
menuBtn.addEventListener("click", () => {
  const open = nav.classList.toggle("open");
  menuBtn.setAttribute("aria-expanded", String(open));
});
$$("a", navLinks).forEach((a) => a.addEventListener("click", () => { nav.classList.remove("open"); menuBtn.setAttribute("aria-expanded", "false"); }));

// active section highlight in the nav
const activeIO = new IntersectionObserver((entries) => {
  entries.forEach((en) => {
    if (!en.isIntersecting) return;
    $$("a", navLinks).forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "#" + en.target.id));
  });
}, { rootMargin: "-45% 0px -50% 0px" });
["services", "work", "anything", "process", "stack", "contact"].forEach((id) => {
  const el = document.getElementById(id);
  if (el) activeIO.observe(el);
});

// ── projects ──────────────────────────────────────────────────────────
function projectVisual(p) {
  const frame = (src, cls = "") => `
    <div class="browser ${cls}">
      <div class="browser-bar"><i></i><i></i><i></i><span>${esc((p.url || "").replace(/^https?:\/\//, "").replace(/\/.*$/, "") || p.name.toLowerCase().replace(/\s+/g, "-") + ".app")}</span></div>
      <img src="${src}" alt="${esc(p.name)} screenshot" loading="lazy" decoding="async">
    </div>`;
  if (p.layout === "screens") {
    return `<div class="visual screens" data-depth>
      ${frame(p.images.main, "layer-1")}
      ${frame(p.images.alt, "layer-2")}
      ${frame(p.images.extra, "layer-3")}
    </div>`;
  }
  if (p.layout === "gallery") {
    return `<div class="visual gallery" data-depth>
      ${p.images.gallery.map((src, i) => `<figure class="g g${i + 1}"><img src="${src}" alt="Ad created by ${esc(p.name)}" loading="lazy" decoding="async"></figure>`).join("")}
      <div class="gallery-badge"><b>Made by AI</b> in seconds</div>
    </div>`;
  }
  return `<div class="visual single" data-depth>${frame(p.images.main, "layer-1")}<div class="drag-badge">Drag · Rotate · Unwrap</div></div>`;
}

$("#projects").innerHTML = PROJECTS.map((p, i) => `
  <article class="project reveal ${i % 2 ? "flip" : ""}" style="--a1:${p.accent[0]};--a2:${p.accent[1]}">
    <div class="project-visual tilt" data-tilt data-tilt-max="7">${projectVisual(p)}<div class="tile-glow"></div><div class="p3d" data-3d="${esc(p.id)}" aria-hidden="true"></div></div>
    <div class="project-info">
      <p class="project-type"><span class="num">0${i + 1}</span>${esc(p.type)}</p>
      <h3>${esc(p.name)}</h3>
      <p class="project-tagline">${esc(p.tagline)}</p>
      <p class="project-desc">${esc(p.description)}</p>
      <ul class="features">${p.features.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>
      <div class="chips">${p.stack.map((s) => `<span>${esc(s)}</span>`).join("")}</div>
      <div class="project-ctas">
        ${p.url
          ? `<a class="btn btn-primary magnetic" href="${esc(p.url)}" target="_blank" rel="noopener"><span>Visit live site</span><svg viewBox="0 0 24 24"><path d="M7 17 17 7M8 7h9v9"/></svg></a>`
          : `<a class="btn btn-primary magnetic" href="mailto:nadimnassar98@gmail.com?subject=Demo%20of%20${encodeURIComponent(p.name)}"><span>Request a live demo</span><svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>`}
      </div>
    </div>
  </article>`).join("");

$("#footerProducts").innerHTML = PROJECTS.map((p) =>
  p.url ? `<a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.name)} ↗</a>` : `<a href="#work">${esc(p.name)}</a>`).join("");

// ── hero headline: words rise in one by one ───────────────────────────
$$(".hero-title .w").forEach((w, i) => { w.style.setProperty("--i", i); });
// (body.ready is added when the loader finishes, so the headline animates in view)

// ── reveal on scroll (+ stagger within a group) ───────────────────────
const io = new IntersectionObserver((entries) => {
  entries.forEach((en) => {
    if (!en.isIntersecting) return;
    en.target.classList.add("in");
    io.unobserve(en.target);
  });
}, { rootMargin: "0px 0px -10% 0px", threshold: 0.08 });
$$(".reveal").forEach((el) => {
  const sibs = $$(":scope > .reveal", el.parentElement);
  el.style.setProperty("--d", `${Math.min(sibs.indexOf(el), 6) * 80}ms`);
  io.observe(el);
});

// ── counters ──────────────────────────────────────────────────────────
const countIO = new IntersectionObserver((entries) => {
  entries.forEach((en) => {
    if (!en.isIntersecting) return;
    const el = en.target, end = Number(el.dataset.count), suffix = el.dataset.suffix || "";
    const t0 = performance.now(), dur = reducedMotion ? 1 : 1400;
    const tick = (now) => {
      const k = Math.min(1, (now - t0) / dur);
      el.textContent = Math.round(end * (1 - Math.pow(1 - k, 3))) + suffix;
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    countIO.unobserve(el);
  });
}, { threshold: 0.6 });
$$("[data-count]").forEach((el) => countIO.observe(el));

// ── process line draws itself as you scroll ───────────────────────────
const proc = $(".process"), path = $("#processPath");
function drawProcess() {
  if (!proc) return;
  const r = proc.getBoundingClientRect();
  const k = Math.min(1, Math.max(0, (innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.4)));
  path.style.strokeDashoffset = String(1000 * (1 - k));
  $$(".step", proc).forEach((s, i, all) => s.classList.toggle("lit", k > (i + 0.3) / all.length));
}
addEventListener("scroll", drawProcess, { passive: true });
drawProcess();

// ── 3D tilt + glare on cards ──────────────────────────────────────────
if (finePointer && !reducedMotion) {
  $$("[data-tilt]").forEach((el) => {
    const max = Number(el.dataset.tiltMax || 10);
    let raf = 0;
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        el.style.setProperty("--rx", `${(0.5 - y) * max}deg`);
        el.style.setProperty("--ry", `${(x - 0.5) * max}deg`);
        el.style.setProperty("--mx", `${x * 100}%`);
        el.style.setProperty("--my", `${y * 100}%`);
        el.classList.add("tilting");
      });
    });
    el.addEventListener("pointerleave", () => {
      cancelAnimationFrame(raf);
      el.classList.remove("tilting");
      el.style.setProperty("--rx", "0deg");
      el.style.setProperty("--ry", "0deg");
    });
  });
}

// ── custom cursor + magnetic buttons ──────────────────────────────────
if (finePointer && !reducedMotion) {
  document.body.classList.add("has-cursor");
  const dot = $(".cursor-dot"), ring = $(".cursor-ring");
  let x = innerWidth / 2, y = innerHeight / 2, rx = x, ry = y;
  addEventListener("pointermove", (e) => { x = e.clientX; y = e.clientY; dot.style.transform = `translate(${x}px, ${y}px)`; }, { passive: true });
  (function follow() {
    rx += (x - rx) * 0.18; ry += (y - ry) * 0.18;
    ring.style.transform = `translate(${rx}px, ${ry}px)`;
    requestAnimationFrame(follow);
  })();
  document.addEventListener("pointerover", (e) => {
    const hot = e.target.closest("a, button, [data-tilt], .sphere-wrap, #hero canvas");
    document.body.classList.toggle("cursor-hot", Boolean(hot && !hot.matches("[data-tilt]")));
    document.body.classList.toggle("cursor-view", Boolean(hot && hot.matches(".project-visual")));
  });
  $$(".magnetic").forEach((b) => {
    b.addEventListener("pointermove", (e) => {
      const r = b.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      b.style.transform = `translate(${dx * 0.22}px, ${dy * 0.3}px)`;
    });
    b.addEventListener("pointerleave", () => { b.style.transform = ""; });
  });
}

// ── tech sphere: tags on a Fibonacci sphere, drag to spin ─────────────
const TECH = ["TypeScript", "JavaScript", "Node.js", "Next.js", "React", "Three.js", "WebGL", "PostgreSQL", "pgvector", "Supabase",
  "Vercel", "Gemini", "Groq", "LLMs", "RAG", "Embeddings", "Tailwind", "Express", "REST APIs", "Webhooks", "i18n · RTL", "Playwright", "Vite", "CSS 3D",
  "Stripe", "shadcn/ui", "Neon", "Sharp", "Satori", "OpenAI SDK", "Git & GitHub", "ESLint", "Turbopack", "PGlite", "PDF extraction", "Web crawling", "Electron", "Tauri"];
const sphere = $("#sphere");
if (sphere) {
  sphere.innerHTML = TECH.map((t) => `<span class="tag">${esc(t)}</span>`).join("");
  const tags = $$(".tag", sphere);
  const pts = tags.map((_, i) => {
    const phi = Math.acos(1 - (2 * (i + 0.5)) / tags.length);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    return [Math.cos(theta) * Math.sin(phi), Math.sin(theta) * Math.sin(phi), Math.cos(phi)];
  });
  let ax = 0.3, ay = 0, vx = 0.0015, vy = 0.004, dragging = false, lx = 0, ly = 0, visible = false;
  const wrap = sphere.parentElement;
  wrap.addEventListener("pointerdown", (e) => { dragging = true; lx = e.clientX; ly = e.clientY; wrap.setPointerCapture(e.pointerId); });
  wrap.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    vy = (e.clientX - lx) * 0.0009; vx = -(e.clientY - ly) * 0.0009;
    lx = e.clientX; ly = e.clientY;
  });
  wrap.addEventListener("pointerup", () => { dragging = false; });
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(wrap);
  function render() {
    if (visible) {
      const cw = wrap.clientWidth, R = cw < 560 ? cw * 0.32 : Math.min(cw, 540) * 0.45;
      if (!reducedMotion || dragging) { ax += vx; ay += vy; }
      if (!dragging) { vx += (0.0015 - vx) * 0.02; vy += (0.004 - vy) * 0.02; }
      const cx = Math.cos(ax), sx = Math.sin(ax), cy = Math.cos(ay), sy = Math.sin(ay);
      pts.forEach(([x, y, z], i) => {
        const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
        const y2 = y * cx - z1 * sx, z2 = y * sx + z1 * cx;
        const k = (z2 + 1.6) / 2.6; // depth 0..1
        const el = tags[i];
        el.style.transform = `translate(-50%, -50%) translate3d(${x1 * R}px, ${y2 * R}px, ${z2 * R}px) scale(${0.65 + k * 0.55})`;
        el.style.opacity = String(0.25 + k * 0.75);
        el.style.zIndex = String(Math.round(k * 100));
        el.classList.toggle("front", z2 > 0.55);
      });
    }
    requestAnimationFrame(render);
  }
  render();
}


// ── "Whatever you need": rotating word (the 3D object morphs with it) ──
const WORDS = ["AI agent", "mobile app", "booking system", "online store", "CRM", "marketplace",
  "owner dashboard", "desktop app", "WhatsApp bot", "ERP system", "3D configurator", "POS system", "customer portal", "automation", "website"];
const rotWord = $("#rotWord");
if (rotWord) {
  let wi = 0;
  const next = () => {
    wi = (wi + 1) % WORDS.length;
    rotWord.classList.add("out");
    setTimeout(() => {
      rotWord.textContent = WORDS[wi];
      rotWord.classList.remove("out");
      rotWord.classList.add("in");
      requestAnimationFrame(() => requestAnimationFrame(() => rotWord.classList.remove("in")));
    }, 280);
    window.dispatchEvent(new CustomEvent("covenx:word", { detail: wi }));
  };
  if (!reducedMotion) setInterval(() => { if (!document.hidden) next(); }, 2400);
}

// ── idea box: hands the idea to the inquiry form (or straight to WhatsApp) ──
const WA = "201558044619", MAIL = "nadimnassar98@gmail.com";
const ideaForm = $("#ideaForm");
if (ideaForm) {
  ideaForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const input = $("#ideaInput");
    const idea = input.value.trim();
    if (!idea) {
      input.focus();
      ideaForm.classList.remove("shake"); void ideaForm.offsetWidth; ideaForm.classList.add("shake");
      return;
    }
    if (e.submitter?.dataset.via === "whatsapp") {
      window.open(`https://wa.me/${WA}?text=${encodeURIComponent(`Hi CovenX! I'd like to build: ${idea}`)}`, "_blank", "noopener");
      return;
    }
    const inq = $("#inquiry");
    if (inq) {
      inq.details.value = idea;
      $("#contact").scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
      setTimeout(() => inq.name.focus({ preventScroll: true }), reducedMotion ? 0 : 700);
    }
  });
}

// ── project inquiry: a structured message by email or WhatsApp ────────
const inquiry = $("#inquiry");
if (inquiry) {
  inquiry.addEventListener("input", (e) => e.target.removeAttribute?.("aria-invalid"));
  inquiry.addEventListener("submit", (e) => {
    e.preventDefault();
    const f = inquiry, err = $("#inqError");
    const v = (n) => f[n].value.trim();
    const missing = ["name", "contact", "type", "details"].filter((n) => !v(n));
    ["name", "contact", "type", "details"].forEach((n) => f[n].toggleAttribute("aria-invalid", missing.includes(n)));
    if (missing.length) {
      err.hidden = false;
      f[missing[0]].focus();
      return;
    }
    err.hidden = true;
    const lines = [
      "New project inquiry for CovenX",
      "",
      `Name: ${v("name")}`,
      `Contact: ${v("contact")}`,
      `Project type: ${v("type")}`,
      `Timeline: ${v("timeline") || "Not specified"}`,
      `Budget: ${v("budget") || "Not specified"}`,
      "",
      "Project details:",
      v("details"),
    ];
    const msg = lines.join("\n");
    if (e.submitter?.dataset.via === "whatsapp") {
      window.open(`https://wa.me/${WA}?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
    } else {
      location.href = `mailto:${MAIL}?subject=${encodeURIComponent(`Project inquiry: ${v("type")}`)}&body=${encodeURIComponent(msg)}`;
    }
  });
}

// ── misc ──────────────────────────────────────────────────────────────
$("#year").textContent = String(new Date().getFullYear());

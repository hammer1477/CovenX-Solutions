// Shared script for the privacy and terms pages: styles, theme toggle, year.
import "./style.css";
const root = document.documentElement;
const btn = document.getElementById("themeBtn");
btn?.addEventListener("click", () => {
  const t = root.dataset.theme === "dark" ? "light" : "dark";
  root.dataset.theme = t;
  try { localStorage.setItem("covenx_site_theme", t); } catch {}
});
document.querySelectorAll(".year").forEach((el) => { el.textContent = String(new Date().getFullYear()); });

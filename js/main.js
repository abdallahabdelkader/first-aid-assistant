/* ============================================================
   Bleeding & Wound Assistant — main.js
   Shared behavior on every page:
   1. Language switch (EN/AR with RTL)   2. Mobile nav burger
   3. Active nav link                    4. Scroll-reveal
   5. Floating background medical icons
   ============================================================ */

/* ---------- 1. Language ---------- */
function applyLang(lang) {
  const dict = I18N[lang];
  // text content
  document.querySelectorAll("[data-i18n]").forEach(el => {
    const k = el.getAttribute("data-i18n");
    if (dict[k] !== undefined) el.textContent = dict[k];
  });
  // html content (for spans with colored highlights)
  document.querySelectorAll("[data-i18n-html]").forEach(el => {
    const k = el.getAttribute("data-i18n-html");
    if (dict[k] !== undefined) el.innerHTML = dict[k];
  });
  // input placeholders
  document.querySelectorAll("[data-i18n-ph]").forEach(el => {
    const k = el.getAttribute("data-i18n-ph");
    if (dict[k] !== undefined) el.placeholder = dict[k];
  });
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  const t = document.getElementById("lang-toggle");
  if (t) t.textContent = lang === "ar" ? "EN" : "عربي";
  localStorage.setItem("bwa-lang", lang);
  // let page-specific scripts react (assistant re-renders its status line)
  document.dispatchEvent(new CustomEvent("bwa-lang", { detail: lang }));
}

function currentLang() {
  // ?lang=en / ?lang=ar wins (handy for testing and shared links)
  const q = new URLSearchParams(location.search).get("lang");
  if (q === "en" || q === "ar") { localStorage.setItem("bwa-lang", q); return q; }
  return localStorage.getItem("bwa-lang") || "ar";
}

document.addEventListener("DOMContentLoaded", () => {
  applyLang(currentLang());
  const t = document.getElementById("lang-toggle");
  if (t) t.addEventListener("click", () => {
    applyLang(currentLang() === "ar" ? "en" : "ar");
  });

  /* ---------- 2. Mobile burger ---------- */
  const burger = document.getElementById("nav-burger");
  const links = document.getElementById("nav-links");
  if (burger && links) burger.addEventListener("click", () => links.classList.toggle("open"));

  /* ---------- 3. Active nav link ---------- */
  const here = location.pathname.split("/").pop() || "index.html";
  document.querySelectorAll(".nav-links a").forEach(a => {
    if (a.getAttribute("href") === here) a.classList.add("active");
  });

  /* ---------- 4. Scroll-reveal ---------- */
  const io = new IntersectionObserver(entries => {
    entries.forEach(en => { if (en.isIntersecting) { en.target.classList.add("shown"); io.unobserve(en.target); } });
  }, { threshold: 0.12 });
  document.querySelectorAll(".reveal").forEach(el => io.observe(el));

  /* ---------- 5. Floating medical icons ---------- */
  const layer = document.createElement("div");
  layer.className = "float-layer";
  layer.setAttribute("aria-hidden", "true");
  layer.innerHTML = FLOAT_ICONS;
  document.body.appendChild(layer);
});

/* Inline SVG icons that float slowly in the background (very low opacity via CSS) */
const FLOAT_ICONS = `
<svg class="fl" style="top:12%;left:6%" width="70" height="70" viewBox="0 0 24 24" fill="#E05252"><path d="M12 2c3 4 6 7.2 6 10.4A6 6 0 0 1 6 12.4C6 9.2 9 6 12 2z"/></svg>
<svg class="fl" style="top:64%;left:88%" width="84" height="84" viewBox="0 0 24 24" fill="#4A90D9"><rect x="3" y="9" width="18" height="6" rx="3"/><rect x="9" y="3" width="6" height="18" rx="3"/></svg>
<svg class="fl" style="top:38%;left:80%" width="66" height="66" viewBox="0 0 24 24" fill="#E05252"><path d="M2 12h4l2-5 3 10 2-5h9" stroke="#E05252" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>
<svg class="fl" style="top:76%;left:12%" width="60" height="60" viewBox="0 0 24 24" fill="#4A90D9"><g transform="rotate(-30 12 12)"><rect x="2" y="9" width="20" height="6" rx="3"/><rect x="10" y="9" width="4" height="6" fill="#fff"/></g></svg>
<svg class="fl" style="top:22%;left:46%" width="54" height="54" viewBox="0 0 24 24" fill="#23303E"><circle cx="12" cy="12" r="9" stroke="#23303E" stroke-width="1.6" fill="none"/><path d="M12 7v5l3 3" stroke="#23303E" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>
<svg class="fl" style="top:82%;left:52%" width="58" height="58" viewBox="0 0 24 24" fill="#E05252"><path d="M4 12c2-2 4-2 6 0s4 2 6 0 4-2 6 0" stroke="#E05252" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>
`;

// Fill every illustration placeholder from the embedded data-URI bundles.
document.addEventListener('DOMContentLoaded', function () {
  document.querySelectorAll('img[data-img]').forEach(function (im) {
    var m = window.STEP_IMGS || {};
    if (m[im.dataset.img]) im.src = m[im.dataset.img];
  });
});

/* ---------- 6. Scenario accordion + quick index (v2.5) ---------- */
document.addEventListener("DOMContentLoaded", () => {
  function setOpen(s, open) {
    const body = s.querySelector(".scen-body");
    const head = s.querySelector(".scen-head");
    s.classList.toggle("open", open);
    if (body) body.hidden = !open;
    if (head) head.setAttribute("aria-expanded", open ? "true" : "false");
  }
  document.querySelectorAll(".scen-head").forEach(h => {
    h.addEventListener("click", () => {
      const s = h.closest(".scen");
      const willOpen = !s.classList.contains("open");
      document.querySelectorAll(".scen.open").forEach(o => { if (o !== s) setOpen(o, false); });
      setOpen(s, willOpen);
    });
  });
  document.querySelectorAll(".scen-chip").forEach(c => {
    c.addEventListener("click", () => {
      const t = document.getElementById(c.getAttribute("data-target"));
      if (!t) return;
      document.querySelectorAll(".scen.open").forEach(o => { if (o !== t) setOpen(o, false); });
      setOpen(t, true);
      t.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });
});

/* ---------- 7. Tap ripple on scenario cards ---------- */
document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll(".scen-chip, .scen-head").forEach(el => {
    el.addEventListener("pointerdown", e => {
      const rect = el.getBoundingClientRect();
      const d = Math.max(rect.width, rect.height);
      const r = document.createElement("span");
      r.className = "tap-ripple";
      r.style.width = r.style.height = d + "px";
      r.style.left = (e.clientX - rect.left - d / 2) + "px";
      r.style.top = (e.clientY - rect.top - d / 2) + "px";
      el.appendChild(r);
      setTimeout(() => r.remove(), 600);
    });
  });
});

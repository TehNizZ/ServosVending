/* Crescent House Apothecary — site behaviour. No libraries. */
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  root.classList.add("js");

  /* ---------- light / dark toggle ---------- */
  const toggles = document.querySelectorAll(".modeBtn");
  const paintToggles = () => {
    const dark = root.dataset.theme === "dark";
    toggles.forEach((b) => {
      b.setAttribute("aria-pressed", dark);
      b.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
    });
  };
  const flip = () => {
    root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
    try { localStorage.setItem("ch-theme", root.dataset.theme); } catch (e) { /* storage unavailable */ }
    paintToggles();
  };
  let fadeT = 0;
  toggles.forEach((b) => b.addEventListener("click", () => {
    if (reduce) return flip();
    if (document.startViewTransition) { document.startViewTransition(flip); return; }   // smooth cross-fade where supported
    root.classList.add("themeFade"); flip();                                             // fallback: ease colours
    clearTimeout(fadeT); fadeT = setTimeout(() => root.classList.remove("themeFade"), 450);
  }));
  paintToggles();

  /* ---------- mobile menu ---------- */
  const menuBtn = $("menuBtn"), menu = $("menu");
  if (menuBtn && menu) menuBtn.addEventListener("click", () => {
    const open = menu.classList.toggle("open");
    menuBtn.setAttribute("aria-expanded", open);
  });
  if (menu) menu.addEventListener("click", (e) => {
    if (e.target.closest("a")) { menu.classList.remove("open"); menuBtn.setAttribute("aria-expanded", "false"); }
  });

  /* ---------- booking widget ---------- */
  const S = [
    { n: "Reiki", o: [["30 min", "$50"], ["60 min", "$75"]] },
    { n: "Womb Cleanse", o: [["30 min", "$50"], ["60 min", "$75"]] },
    { n: "Pain Relief Reiki", o: [["30 min", "$50"], ["60 min", "$75"]] },
    { n: "Space & House Clearing", o: [["Small space", "$60"], ["Large home or office", "$75"]] },
    { n: "Tarot Reading", o: [["30 min", "$30"], ["45 min", "$45"], ["60 min", "$60"]] },
    { n: "Egg Cleanse", o: [["Ritual + reading", "$30"]] },
    { n: "Hex Removal", o: [["Includes an egg cleanse", "$75"]] },
  ];
  const wk = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const first = 5, open = [2, 3, 4, 6], nDays = 31;
  const times = ["10:00 AM", "11:30 AM", "1:00 PM", "2:30 PM", "4:00 PM", "6:00 PM"];
  const st = { svc: 0, opt: 1, day: 7, time: 2 };
  const qs = new URLSearchParams(location.search);
  if (qs.has("svc")) { st.svc = Math.max(0, Math.min(S.length - 1, +qs.get("svc") || 0)); st.opt = Math.max(0, +qs.get("opt") || 0); }
  const esc = (t) => t.replace(/&/g, "&amp;");
  const chip = (cls, on, attr, html) => `<button type="button" class="chip ${cls}${on ? " on" : ""}" aria-pressed="${on}" ${attr}>${html}</button>`;

  function renderBooking() {
    const o = S[st.svc].o;
    if (st.opt >= o.length) st.opt = o.length - 1;
    $("svcs").innerHTML = S.map((s, i) => chip("svc", i === st.svc, `data-svc="${i}"`, esc(s.n))).join("");
    $("opts").innerHTML = o.map((x, i) => chip("opt", i === st.opt, `data-opt="${i}"`, `<span>${x[0]}</span><b>${x[1]}</b>`)).join("");
    let d = "";
    for (let b = 0; b < first; b++) d += `<span class="day blank" aria-hidden="true"></span>`;
    for (let x = 1; x <= nDays; x++) {
      const w = (first + x - 1) % 7, ok = open.includes(w);
      d += ok
        ? `<button type="button" class="day${x === st.day ? " on" : ""}" data-day="${x}" aria-pressed="${x === st.day}" aria-label="${wk[w]} January ${x}">${x}</button>`
        : `<span class="day off" aria-hidden="true">${x}</span>`;
    }
    $("days").innerHTML = d;
    $("times").innerHTML = times.map((t, i) => chip("time", i === st.time, `data-time="${i}"`, t)).join("");
    const opt = o[st.opt];
    $("summary").textContent = `${S[st.svc].n} · ${opt[0]} · ${opt[1]} — ${wk[(first + st.day - 1) % 7]}, Jan ${st.day} · ${times[st.time]}`;
  }
  if ($("svcs")) document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-svc],[data-opt],[data-day],[data-time],[data-pick]");
    if (!t) return;
    if (t.dataset.svc) { st.svc = +t.dataset.svc; st.opt = 0; }
    if (t.dataset.pick) { st.svc = +t.dataset.pick; st.opt = 0; }
    if (t.dataset.opt) st.opt = +t.dataset.opt;
    if (t.dataset.day) st.day = +t.dataset.day;
    if (t.dataset.time) st.time = +t.dataset.time;
    renderBooking();
  });
  if ($("svcs")) renderBooking();

  /* ---------- services carousel: auto-advances every 5s ---------- */
  const track = $("carTrack");
  if (track) {
    const cards = [...track.children];
    const dots = [...document.querySelectorAll("#carDots button")];
    const pauseBtn = $("carPause");
    let idx = 0, userPaused = reduce, hover = false, focusIn = false, visible = false, holdUntil = 0, scrollT = 0;
    const pad = () => 0;
    const maxLeft = () => track.scrollWidth - track.clientWidth;
    const setActive = (n) => {
      idx = n;
      dots.forEach((d, k) => { d.setAttribute("aria-current", k === n ? "true" : "false"); });
    };
    const go = (n) => {
      n = (n + cards.length) % cards.length;
      const left = Math.min(cards[n].offsetLeft - pad(), maxLeft());
      track.scrollTo({ left, behavior: reduce ? "auto" : "smooth" });
      setActive(n);
    };
    const next = () => (track.scrollLeft >= maxLeft() - 4 && idx > 0 ? go(0) : go(idx + 1));
    track.addEventListener("scroll", () => {
      clearTimeout(scrollT);
      scrollT = setTimeout(() => {
        const x = track.scrollLeft + pad();
        let best = 0, dist = Infinity;
        cards.forEach((c, k) => { const dd = Math.abs(c.offsetLeft - x); if (dd < dist) { dist = dd; best = k; } });
        if (track.scrollLeft >= maxLeft() - 4) best = Math.max(best, idx);
        setActive(best);
      }, 120);
    }, { passive: true });
    $("carPrev").addEventListener("click", () => { holdUntil = Date.now() + 8000; go(idx - 1); });
    $("carNext").addEventListener("click", () => { holdUntil = Date.now() + 8000; next(); });
    dots.forEach((d, k) => d.addEventListener("click", () => { holdUntil = Date.now() + 8000; go(k); }));
    const paintPause = () => {
      pauseBtn.setAttribute("aria-pressed", userPaused);
      pauseBtn.setAttribute("aria-label", userPaused ? "Play automatic slides" : "Pause automatic slides");
      pauseBtn.classList.toggle("paused", userPaused);
    };
    pauseBtn.addEventListener("click", () => { userPaused = !userPaused; paintPause(); });
    paintPause();
    track.addEventListener("pointerenter", () => { hover = true; });
    track.addEventListener("pointerleave", () => { hover = false; });
    track.addEventListener("touchstart", () => { holdUntil = Date.now() + 8000; }, { passive: true });
    track.addEventListener("focusin", () => { focusIn = true; });
    track.addEventListener("focusout", () => { focusIn = false; });
    track.addEventListener("click", (e) => {
      const b = e.target.closest(".more");
      if (!b) return;
      const card = b.closest(".scard");
      const isOpen = card.classList.toggle("open");
      b.setAttribute("aria-expanded", isOpen);
      b.textContent = isOpen ? "Show less" : "Read more";
    });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver((es) => { visible = es[0].isIntersecting; }, { threshold: 0.4 }).observe(track);
    } else visible = true;
    setInterval(() => {
      if (userPaused || hover || focusIn || !visible || Date.now() < holdUntil || document.hidden) return;
      next();
    }, 5000);
    setActive(0);
    window.__carousel = { get index() { return idx; } };
  }

  /* ---------- reveal on scroll ---------- */
  const rv = document.querySelectorAll(".rv");
  if ("IntersectionObserver" in window && !reduce) {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
    }), { rootMargin: "0px 0px -8% 0px" });
    rv.forEach((el) => io.observe(el));
  } else rv.forEach((el) => el.classList.add("in"));

  /* ---------- sticky "Book" bar on phones ---------- */
  const bar = $("ctaBar");
  if (bar && "IntersectionObserver" in window) {
    const seen = new Set();
    const io = new IntersectionObserver((es) => {
      es.forEach((en) => (en.isIntersecting ? seen.add(en.target.id) : seen.delete(en.target.id)));
      bar.classList.toggle("hide", seen.size > 0);
    }, { threshold: 0.1 });
    ["top", "book"].forEach((id) => io.observe($(id)));
  }

  /* ---------- shop: layered parallax, only while the shop is on screen ---------- */
  const shop = $("shop");
  if (shop && !reduce) {
    const layers = [...shop.querySelectorAll("[data-depth]")].map((el) => ({ el, d: +el.dataset.depth }));
    let on = false, raf = 0;
    const tick = () => {
      raf = 0;
      const r = shop.getBoundingClientRect();
      const p = (r.top + r.height / 2 - innerHeight / 2) / innerHeight;
      for (const l of layers) l.el.style.transform = `translate3d(0,${(p * l.d * 120).toFixed(1)}px,0)`;
    };
    const onScroll = () => { if (on && !raf) raf = requestAnimationFrame(tick); };
    if ("IntersectionObserver" in window) {
      new IntersectionObserver((es) => { on = es[0].isIntersecting; if (on) onScroll(); }, { rootMargin: "100px 0px" }).observe(shop);
    }
    addEventListener("scroll", onScroll, { passive: true });
  }

  /* ---------- contact form: Netlify Forms (AJAX), preview-safe ---------- */
  const form = $("contactForm");
  if (form) form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const note = $("formNote");
    try {
      const res = await fetch("/", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(new FormData(form)).toString() });
      if (!res.ok) throw new Error(res.status);
      note.textContent = "Thank you! Your message is on its way to Kristina.";
      form.reset();
    } catch (err) {
      note.textContent = "Preview only: once the site is live on Netlify, this sends straight to Kristina’s inbox.";
    }
  });
})();

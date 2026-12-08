/* Crescent House shop: product carousel + product page, rendered from data/shop.json. No libraries. */
(() => {
  "use strict";
  const DATA_URL = "data/shop.json";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const CART_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4h2l2.4 11.2a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.5-1.1L21 8H6.2"/><circle cx="9.5" cy="20" r="1.3"/><circle cx="17" cy="20" r="1.3"/></svg>';
  const ARROW = (d) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${d === "prev" ? "M14.5 5 8 12l6.5 7" : "M9.5 5 16 12l-6.5 7"}"/></svg>`;
  const PLAY = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 1.5v9l7.5-4.5z" fill="currentColor"/></svg>';

  let shop = null, money = (n) => `$${n}`;

  const load = async () => {
    const res = await fetch(DATA_URL, { cache: "no-cache" });
    if (!res.ok) throw new Error(`shop data ${res.status}`);
    const d = await res.json();
    d.palette = (d.palette || []).slice(0, 4);
    if (!d.palette.length) d.palette = [{ light: "#EEE6F4", mid: "#DACBE8", deep: "#C5B3DA" }];
    d.products = (d.products || []).filter((p) => p && p.id && p.visible !== false).sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
    const fmt = new Intl.NumberFormat("en-US", { style: "currency", currency: d.currency || "USD", minimumFractionDigits: 0, maximumFractionDigits: 2 });
    money = (n) => fmt.format(Number(n) || 0);
    return d;
  };

  const tintOf = (p, i) => {
    const pal = shop.palette;
    const t = Number.isInteger(p.tint) && pal[p.tint] ? pal[p.tint] : pal[i % pal.length];
    return `--t1:${t.light};--t2:${t.mid};--t3:${t.deep}`;
  };
  const stockOf = (p) => Math.max(0, parseInt(p.quantity, 10) || 0);
  const pageUrl = (p) => `product.html?p=${encodeURIComponent(p.id)}`;

  /* ---------- basket (checkout arrives with the Stripe step) ---------- */
  const BASKET = "ch-basket";
  const readBasket = () => { try { return JSON.parse(localStorage.getItem(BASKET)) || []; } catch (e) { return []; } };
  const addToBasket = (p, opt, qty) => {
    const b = readBasket();
    const line = b.find((l) => l.id === p.id && l.opt === opt);
    const max = stockOf(p);
    if (line) line.qty = Math.min(max, line.qty + qty); else b.push({ id: p.id, opt, qty: Math.min(max, qty) });
    try { localStorage.setItem(BASKET, JSON.stringify(b)); } catch (e) { /* storage unavailable */ }
    const count = b.reduce((s, l) => s + l.qty, 0);
    toast(`Added <b>${esc(p.name)}</b>${opt ? ` (${esc(opt)})` : ""} to your basket · ${count} item${count === 1 ? "" : "s"}. Checkout opens soon.`);
  };
  let toastT = 0;
  const toast = (html) => {
    let t = $(".shopToast");
    if (!t) { t = document.createElement("div"); t.className = "shopToast"; t.setAttribute("role", "status"); t.setAttribute("aria-live", "polite"); document.body.append(t); }
    t.innerHTML = html;
    requestAnimationFrame(() => t.classList.add("show"));
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 3600);
  };
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-add]");
    if (!b || !shop) return;
    const p = shop.products.find((x) => x.id === b.dataset.add);
    if (!p || !stockOf(p)) return;
    const v = (p.variations || [])[0];
    addToBasket(p, v && v.options && v.options[0] ? v.options[0].label : "", 1);
  });

  /* ---------- product card ---------- */
  const card = (p, i) => {
    const stock = stockOf(p), sold = stock === 0;
    const flag = sold ? '<span class="flag">Sold out</span>' : stock <= 3 ? `<span class="flag">Only ${stock} left</span>` : "";
    const photo = p.cutout === false ? " photo" : "";
    return `<li><article class="pcard${sold ? " sold" : ""}" style="${tintOf(p, i)}">${flag}
      <div class="shot${photo}"><img src="${esc(p.image)}" alt="" loading="lazy" decoding="async"></div>
      <div class="info"><h3><a href="${pageUrl(p)}">${esc(p.name)}</a></h3><div class="rule" aria-hidden="true"></div>
        <p>${esc(p.short)}</p>
        <div class="meta"><span class="price">${money(p.price)}${p.size ? `<span class="size">${esc(p.size)}</span>` : ""}</span>
          <button type="button" class="cartBtn" data-add="${esc(p.id)}" aria-label="${sold ? `${esc(p.name)} is sold out` : `Add ${esc(p.name)} to basket`}"${sold ? " disabled" : ""}>${CART_IC}</button></div>
      </div></article></li>`;
  };

  /* ---------- carousel: desktop pages of 3, tablet 2, phone 1 per swipe ---------- */
  function carousel(host, items, noun = "products") {
    const list = typeof items === "string" ? items : items.map((p) => card(p, shop.products.indexOf(p))).join("");
    host.innerHTML = `<ul class="prail" role="list">${list}</ul>
      <div class="carCtl carNav"><button type="button" class="iconBtn prev" aria-label="Previous ${noun}">${ARROW("prev")}</button>
      <div class="pdots" role="group" aria-label="Pages"></div><button type="button" class="iconBtn next" aria-label="Next ${noun}">${ARROW("next")}</button></div>`;
    const rail = $(".prail", host), lis = [...rail.children], dotsBox = $(".pdots", host), prev = $(".prev", host), next = $(".next", host);
    let per = 1, pages = 1, page = 0, anim = 0;
    const perView = () => parseInt(getComputedStyle(rail).getPropertyValue("--per"), 10) || 1;
    const startOf = (pg) => (lis[pg * per] ? lis[pg * per].offsetLeft - lis[0].offsetLeft : 0);
    const maxLeft = () => rail.scrollWidth - rail.clientWidth;
    const paint = () => {
      if (pages > 8) dotsBox.innerHTML = `<span class="pcount" aria-live="polite">${page + 1} / ${pages}</span>`;
      else [...dotsBox.children].forEach((d, k) => d.setAttribute("aria-current", k === page ? "true" : "false"));
    };
    const layout = () => {
      per = perView(); pages = Math.max(1, Math.ceil(lis.length / per));
      rail.classList.toggle("paged", per > 1);
      lis.forEach((li, k) => li.classList.toggle("snap", k % per === 0));
      host.querySelector(".carNav").hidden = pages < 2;
      dotsBox.innerHTML = pages > 8 ? "" : Array.from({ length: pages }, (_, k) => `<button type="button" aria-label="${per === 1 ? `Product ${k + 1} of ${pages}` : `Page ${k + 1} of ${pages}`}"></button>`).join("");
      page = Math.min(page, pages - 1);
      rail.scrollLeft = Math.min(startOf(page), maxLeft());
      paint();
    };
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const go = (pg) => {
      page = ((pg % pages) + pages) % pages; paint();
      const to = Math.min(startOf(page), maxLeft()), from = rail.scrollLeft;
      cancelAnimationFrame(anim);
      if (reduce || Math.abs(to - from) < 2) { rail.scrollLeft = to; return; }
      rail.classList.add("gliding");
      const t0 = performance.now(), dur = 700;
      const step = (now) => {
        const k = Math.min(1, (now - t0) / dur);
        rail.scrollLeft = from + (to - from) * ease(k);
        if (k < 1) anim = requestAnimationFrame(step); else rail.classList.remove("gliding");
      };
      anim = requestAnimationFrame(step);
    };
    prev.addEventListener("click", () => go(page - 1));
    next.addEventListener("click", () => go(page + 1));
    dotsBox.addEventListener("click", (e) => { const d = e.target.closest("button"); if (d) go([...dotsBox.children].indexOf(d)); });
    let st = 0;
    rail.addEventListener("scroll", () => {
      if (rail.classList.contains("gliding")) return;
      clearTimeout(st);
      st = setTimeout(() => {
        const x = rail.scrollLeft;
        let best = 0, dist = Infinity;
        for (let k = 0; k < pages; k++) { const dd = Math.abs(startOf(k) - x); if (dd < dist) { dist = dd; best = k; } }
        if (x >= maxLeft() - 4) best = pages - 1;
        if (best !== page) { page = best; paint(); }
      }, 90);
    }, { passive: true });
    rail.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") { e.preventDefault(); go(page + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); go(page - 1); }
    });
    let rt = 0;
    addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(layout, 120); });
    layout();
    host.__car = { get page() { return page; }, get pages() { return pages; }, get per() { return per; }, go };
  }

  /* ---------- product page ---------- */
  const embedUrl = (u) => {
    const y = String(u).match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|embed\/))([\w-]{6,})/);
    if (y) return `https://www.youtube-nocookie.com/embed/${y[1]}?autoplay=1&rel=0`;
    const v = String(u).match(/vimeo\.com\/(\d+)/);
    if (v) return `https://player.vimeo.com/video/${v[1]}?autoplay=1&dnt=1`;
    return "";
  };

  function productPage(root) {
    const id = new URLSearchParams(location.search).get("p");
    const i = shop.products.findIndex((x) => x.id === id);
    const p = shop.products[i];
    if (!p) {
      document.title = "Product not found · Crescent House Apothecary";
      root.innerHTML = `<div class="notFound"><h1>We couldn’t find that item</h1><p>It may have sold out or moved.</p><p><a class="btn solid" href="./#shop">Back to the shop</a></p></div>`;
      return;
    }
    document.title = `${p.name} · Crescent House Apothecary`;
    const md = $('meta[name="description"]'); if (md) md.setAttribute("content", p.short || p.name);
    const stock = stockOf(p), sold = stock === 0;
    const gallery = (p.gallery && p.gallery.length ? p.gallery : [{ type: "image", src: p.image, caption: "" }]);
    const vars = (p.variations || []).filter((v) => v.options && v.options.length);
    const photo = p.cutout === false;

    root.innerHTML = `
      <nav aria-label="Breadcrumb"><ol class="crumbs"><li><a href="./">Home</a></li><li><a href="./#shop">Shop</a></li><li aria-current="page">${esc(p.name)}</li></ol></nav>
      <div class="pgrid2">
        <section class="gallery" aria-label="Product photos and videos" style="${tintOf(p, i)}">
          <figure class="stage" style="${tintOf(p, i)}"><div class="media${photo ? " photo" : ""}"></div><figcaption></figcaption></figure>
          ${gallery.length > 1 ? `<ul class="thumbs" role="list">${gallery.map((g, k) => `<li><button type="button" data-g="${k}" aria-label="${g.type === "video" ? "Play video" : "Show photo"} ${k + 1} of ${gallery.length}${g.caption ? `: ${esc(g.caption)}` : ""}" aria-current="${k === 0}">
              <img src="${esc(g.type === "video" ? g.poster || p.image : g.src)}" alt="" loading="lazy">${g.type === "video" ? `<span class="play">${PLAY}</span>` : ""}</button></li>`).join("")}</ul>` : ""}
        </section>
        <section class="pinfo" aria-labelledby="pTitle">
          <p class="eb">The Apothecary</p>
          <h1 id="pTitle">${esc(p.name)}</h1>
          <div class="rule" aria-hidden="true"></div>
          <p class="pprice"><span id="pPrice">${money(p.price)}</span>${p.size ? `<small id="pSize">${esc(p.size)}</small>` : '<small id="pSize"></small>'}</p>
          <p class="plead">${esc(p.short)}</p>
          <p class="stock${!sold && stock <= 3 ? " low" : ""}">${sold ? "Sold out" : stock <= 3 ? `Only ${stock} left` : "In stock"}</p>
          ${vars.map((v, vi) => `<fieldset class="opts"><legend>${esc(v.name)}</legend><div class="chips">${v.options.map((o, oi) => `
              <input type="radio" name="v${vi}" id="v${vi}o${oi}" value="${oi}"${oi === 0 ? " checked" : ""}><label for="v${vi}o${oi}">${esc(o.label)}${o.price != null ? ` <span>${money(o.price)}</span>` : ""}</label>`).join("")}</div></fieldset>`).join("")}
          <div class="buyRow">
            <div class="qty" role="group" aria-label="Quantity"><button type="button" data-q="-1" aria-label="Decrease quantity">−</button><output id="pQty" aria-live="polite">1</output><button type="button" data-q="1" aria-label="Increase quantity">+</button></div>
            <button type="button" class="addBtn" id="pAdd"${sold ? " disabled" : ""}>${CART_IC}<span>${sold ? "Sold out" : "Add to basket"}</span></button>
          </div>
          <div class="pdetails">
            <details open><summary>Description</summary><div class="body"><p>${esc(p.description || p.short).replace(/\n\n+/g, "</p><p>").replace(/\n/g, "<br>")}</p></div></details>
            ${(p.attributes || []).length ? `<details><summary>Details</summary><div class="body"><dl>${p.attributes.map((a) => `<dt>${esc(a.label)}</dt><dd>${esc(a.value)}</dd>`).join("")}</dl></div></details>` : ""}
            <details><summary>Shipping &amp; returns</summary><div class="body"><p>${esc(p.shipping || shop.shippingNote || "")}</p></div></details>
          </div>
        </section>
      </div>
      ${shop.products.length > 1 ? `<section class="related" aria-labelledby="relTitle"><h2 id="relTitle">More from the garden</h2><div class="shopCar" data-related></div></section>` : ""}`;

    /* gallery */
    const media = $(".stage .media", root), cap = $(".stage figcaption", root);
    const show = (k) => {
      const g = gallery[k];
      if (g.type === "video") {
        const src = g.url ? embedUrl(g.url) : "";
        if (src) media.innerHTML = `<iframe src="${esc(src)}" title="${esc(g.caption || p.name)} video" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen loading="lazy"></iframe>`;
        else media.innerHTML = `<video controls playsinline preload="metadata"${g.poster ? ` poster="${esc(g.poster)}"` : ""}><source src="${esc(g.src)}" type="video/mp4">Your browser can’t play this video.</video>`;
      } else media.innerHTML = `<img src="${esc(g.src)}" alt="${esc(g.caption || p.name)}">`;
      cap.textContent = g.caption || "";
      root.querySelectorAll(".thumbs button").forEach((b, n) => b.setAttribute("aria-current", n === k ? "true" : "false"));
    };
    show(0);
    root.querySelectorAll(".thumbs button").forEach((b) => b.addEventListener("click", () => show(+b.dataset.g)));

    /* options, price, quantity */
    let qty = 1;
    const qOut = $("#pQty", root), minus = $('[data-q="-1"]', root), plus = $('[data-q="1"]', root);
    const chosen = () => vars.map((v, vi) => v.options[+((root.querySelector(`input[name="v${vi}"]:checked`) || {}).value || 0)]);
    const label = () => chosen().map((o) => o.label).join(" · ");
    const unit = () => { const c = chosen().find((o) => o.price != null); return c ? c.price : p.price; };
    const paint = () => {
      $("#pPrice", root).textContent = money(unit() * qty);
      const sz = vars.length ? label() : p.size || "";
      $("#pSize", root).textContent = sz;
      qOut.textContent = qty;
      minus.disabled = qty <= 1; plus.disabled = sold || qty >= stock;
      const bp = $(".buyBar .bp"); if (bp) bp.textContent = money(unit() * qty);
    };
    root.addEventListener("change", (e) => { if (e.target.matches(".chips input")) paint(); });
    root.addEventListener("click", (e) => {
      const q = e.target.closest("[data-q]");
      if (q) { qty = Math.max(1, Math.min(stock || 1, qty + +q.dataset.q)); paint(); }
    });
    const add = () => { if (!sold) addToBasket(p, label(), qty); };
    $("#pAdd", root).addEventListener("click", add);

    /* phone: sticky buy bar once the main button scrolls away */
    const bar = document.createElement("div");
    bar.className = "buyBar"; bar.innerHTML = `<span class="bp"></span><button type="button" class="addBtn"${sold ? " disabled" : ""}>${CART_IC}<span>${sold ? "Sold out" : "Add to basket"}</span></button>`;
    document.body.append(bar);
    $(".addBtn", bar).addEventListener("click", add);
    const mainAdd = $("#pAdd", root), phone = matchMedia("(max-width: 899px)");
    let barRaf = 0;
    const barCheck = () => { barRaf = 0; const on = phone.matches && mainAdd.getBoundingClientRect().bottom < 0; bar.classList.toggle("show", on); document.body.classList.toggle("hasBar", on); };
    addEventListener("scroll", () => { if (!barRaf) barRaf = requestAnimationFrame(barCheck); }, { passive: true });
    addEventListener("resize", barCheck);
    barCheck();
    paint();

    const rel = $("[data-related]", root);
    if (rel) carousel(rel, shop.products.filter((x) => x.id !== p.id));
    window.__product = { id: p.id, get qty() { return qty; }, unit };
  }

  /* ---------- boot ---------- */
  /* ---------- service pages: option chips update price and the booking link ---------- */
  const svcPage = document.querySelector("[data-svc-page]");
  if (svcPage) {
    const book = svcPage.querySelector("#sBook");
    const sync = () => {
      const r = svcPage.querySelector('.chips input:checked'); if (!r) return;
      svcPage.querySelector("#sPrice").textContent = r.dataset.price;
      svcPage.querySelector("#sLen").textContent = svcPage.querySelector(`label[for="${r.id}"]`).firstChild.textContent.trim();
      book.href = book.getAttribute("href").replace(/opt=\d+/, `opt=${r.value}`);
    };
    svcPage.addEventListener("change", sync); sync();
  }
  document.querySelectorAll("[data-static-carousel]").forEach((host) => {
    const tpl = host.querySelector("template");
    if (tpl) carousel(host, tpl.innerHTML, "sessions");
  });

  const boot = async () => {
    const car = document.querySelector("[data-shop-carousel]");
    const page = document.querySelector("[data-product-page]");
    if (!car && !page) return;
    try { shop = await load(); } catch (e) {
      if (car) car.innerHTML = '<p class="shopEmpty">The shop is resting for a moment. Please check back soon.</p>';
      if (page) page.innerHTML = '<div class="notFound"><h1>The shop is resting</h1><p>Please check back soon.</p><p><a class="btn solid" href="./">Home</a></p></div>';
      return;
    }
    if (car) {
      if (!shop.products.length) car.innerHTML = '<p class="shopEmpty">New offerings are on their way.</p>';
      else carousel(car, shop.products);
    }
    if (page) productPage(page);
    window.__shop = shop;
    window.__shopCarousel = carousel;
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();

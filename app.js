// KASANE page behaviour: wording, header, motion switch, menu tabs + dish dialog, seat picker, reservation / pickup form.
(function () {
  const I = window.I18N, t = I.t, html = document.documentElement, $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const txt = (o) => { const r = I.pick(o); return r.l === I.lang ? esc(r.v) : `<span lang="${r.l}" dir="ltr">${esc(r.v)}</span>`; };
  const smooth = () => (html.dataset.motion === "off" ? "auto" : "smooth");
  I.apply(); I.selects();
  document.title = t("title");
  document.querySelector('meta[name="description"]').content = t("desc");

  // ---------- header: film tone over the film, rice after it; phone menu ----------
  const hdr = $("hdr"), film = $("film"), burger = $("burger"), nav = $("nav");
  function hdrState() { hdr.classList.toggle("solid", html.dataset.motion === "off" ? window.scrollY > 40 : film.getBoundingClientRect().bottom <= 68); }
  window.addEventListener("scroll", hdrState, { passive: true }); hdrState();
  function menu(open) { burger.setAttribute("aria-expanded", String(open)); nav.classList.toggle("open", open); burger.setAttribute("aria-label", t(open ? "close" : "menu")); }
  burger.onclick = () => menu(burger.getAttribute("aria-expanded") !== "true");
  nav.addEventListener("click", (e) => { if (e.target.closest("a")) menu(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && nav.classList.contains("open")) { menu(false); burger.focus(); } });

  // ---------- motion switch ----------
  const mb = $("motionBtn");
  const mLabel = () => (mb.textContent = t(html.dataset.motion === "off" ? "motionOn" : "motionOff"));
  mb.onclick = () => {
    html.dataset.motion = html.dataset.motion === "off" ? "on" : "off";
    try { localStorage.setItem("siteMotion", html.dataset.motion); } catch (e) {}
    mLabel(); hdrState(); document.dispatchEvent(new Event("motionchange"));
  };
  mLabel();

  const money = new Intl.NumberFormat(I.locale, { style: "currency", currency: "ILS", maximumFractionDigits: 0 });
  const DB = window.DB, H = { apikey: DB.key, Authorization: "Bearer " + DB.key, "Accept-Profile": DB.schema };
  const get = (path) => fetch(`${DB.url}/rest/v1/${path}`, { headers: H }).then((r) => (r.ok ? r.json() : null)).catch(() => null);

  // ---------- menu (kasane.menu, fallback data.js): tabs + dish dialog ----------
  let dishes = window.MENU.slice(), cat = "maki";
  const CAT = { maki: "tabMaki", nigiri: "tabNigiri", omakase: "tabOmakase", ramen: "tabRamen" };
  const bySlug = (s) => dishes.find((d) => d.slug === s);
  function renderDishes() {
    const list = dishes.filter((d) => d.available !== false && d.category === cat).sort((a, b) => a.sort - b.sort);
    $("dishes").innerHTML = list.map((d) => `<li class="dish">
      <h3><button class="card-link" type="button" data-slug="${esc(d.slug)}">${txt(d.name)}</button></h3>
      <p>${txt(d.note)}</p>
      <div class="row"><span class="price"><bdi>${esc(money.format(d.price))}</bdi></span><span class="more" aria-hidden="true">${esc(t("details"))}</span></div>
    </li>`).join("");
  }
  const tabs = [...document.querySelectorAll('[role="tab"]')];
  function selectTab(b, focus) {
    tabs.forEach((x) => { const on = x === b; x.setAttribute("aria-selected", on); x.tabIndex = on ? 0 : -1; });
    $("panel").setAttribute("aria-labelledby", b.id); cat = b.dataset.cat; renderDishes();
    document.querySelectorAll(".menu-pic .mp").forEach((im) => { const on = im.dataset.cat === cat; if (on) im.loading = "eager"; im.classList.toggle("on", on); });
    if (focus) b.focus();
  }
  tabs.forEach((b) => b.addEventListener("click", () => selectTab(b)));
  $("tabs").addEventListener("keydown", (e) => {
    const i = tabs.indexOf(document.activeElement); if (i < 0) return;
    const fwd = I.rtl ? "ArrowLeft" : "ArrowRight", back = I.rtl ? "ArrowRight" : "ArrowLeft";
    let n = null;
    if (e.key === fwd) n = (i + 1) % tabs.length; else if (e.key === back) n = (i - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") n = 0; else if (e.key === "End") n = tabs.length - 1;
    if (n !== null) { e.preventDefault(); selectTab(tabs[n], true); }
  });
  renderDishes();
  get("menu?select=*&available=eq.true&order=sort").then((rows) => { if (Array.isArray(rows) && rows.length) { dishes = rows; renderDishes(); fillSeatSelect(); } });

  const dlg = $("dish"); let dlgSlug = null, opener = null;
  $("dishes").addEventListener("click", (e) => {
    const b = e.target.closest(".card-link"); if (!b) return;
    const d = bySlug(b.dataset.slug); if (!d) return;
    dlgSlug = d.slug; opener = b;
    $("dCat").textContent = t(CAT[d.category] || "tabMaki");
    $("dName").innerHTML = txt(d.name); $("dNote").innerHTML = txt(d.note);
    $("dPrice").innerHTML = `<bdi>${esc(money.format(d.price))}</bdi>`;
    $("dAlg").innerHTML = (d.allergens || []).map((a) => `<li>${esc(t("alg_" + a))}</li>`).join("");
    $("dStatus").textContent = "";
    dlg.showModal();
  });
  $("dClose").onclick = () => dlg.close();
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener("close", () => { if (opener) opener.focus(); });
  $("dAdd").onclick = () => { addItem(dlgSlug); $("dStatus").textContent = t("added"); };

  // ---------- pickup order ----------
  const order = new Map();
  function addItem(slug) { order.set(slug, (order.get(slug) || 0) + 1); setMode("pickup"); renderOrder(); }
  function renderOrder() {
    const items = [...order.entries()].filter(([s]) => bySlug(s));
    $("order").innerHTML = items.map(([s, q]) => {
      const d = bySlug(s), nm = esc(I.pick(d.name).v);
      return `<li data-slug="${esc(s)}"><span>${txt(d.name)}</span>
        <span class="q"><button type="button" data-d="-1" aria-label="${nm}: −1">−</button><span aria-label="${q}">${q}</span><button type="button" data-d="1" aria-label="${nm}: +1">+</button></span>
        <span class="pr"><bdi>${esc(money.format(d.price * q))}</bdi></span></li>`;
    }).join("");
    $("oEmpty").hidden = items.length > 0;
    const sum = items.reduce((a, [s, q]) => a + bySlug(s).price * q, 0);
    $("oTotal").hidden = !items.length; $("oTotal").innerHTML = `${esc(t("total"))}: <bdi>${esc(money.format(sum))}</bdi>`;
    if (items.length) $("eItems").textContent = "";
  }
  $("order").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-d]"); if (!b) return;
    const s = b.closest("li").dataset.slug, q = (order.get(s) || 0) + +b.dataset.d;
    if (q <= 0) order.delete(s); else order.set(s, q);
    renderOrder();
    const again = $("order").querySelector(`li[data-slug="${s}"] button[data-d="${b.dataset.d}"]`);
    (again || $("oEmpty").querySelector("a")).focus();
  });
  renderOrder();

  // ---------- dates: today or later; default the next open evening (Sun–Thu) ----------
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const today = new Date(); const first = new Date(today);
  while (first.getDay() === 5 || first.getDay() === 6) first.setDate(first.getDate() + 1);
  [$("cDate"), $("fDate")].forEach((el) => { el.min = iso(today); el.value = iso(first); });

  // ---------- the omakase counter: 8 seats along the counter line ----------
  const seatsEl = $("seats");
  let picked = 0;
  const seating = () => document.querySelector('input[name="cSeating"]:checked').value;
  // demo availability: a stable pattern per date and seating (no live bookings are read)
  function taken(date, s) {
    let h = 7; for (const ch of date + s) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const out = new Set(); let n = 2 + (h % 3);
    while (out.size < n) { h = (h * 1103515245 + 12345) >>> 0; out.add(1 + (h >>> 8) % 8); }
    return out;
  }
  function drawSeats() {
    const tk = taken($("cDate").value, seating());
    if (tk.has(picked)) picked = 0;
    seatsEl.setAttribute("aria-label", t("counterLabel", { s: seating() }));
    // stools under a light hinoki counter. Wide: one straight run of 8; narrow screens: two runs of 4 (each stool a 44px+ target)
    const narrow = seatsEl.clientWidth < 560;
    const W = narrow ? 400 : 800, R = narrow ? 25 : 31, Hh = narrow ? 372 : 228;
    const runs = narrow ? [16, 202] : [24];                     // top of each counter run
    const pos = (i) => narrow ? [56 + (i % 4) * 96, runs[i < 4 ? 0 : 1] + 92] : [62 + i * 96.5, runs[0] + 106];
    const bar = (y, x0, x1) => `<rect class="bar-shadow" x="${x0 + 6}" y="${y + 44}" width="${x1 - x0 - 12}" height="10" rx="5"/>
      <rect class="bar" x="${x0}" y="${y}" width="${x1 - x0}" height="44" rx="3" fill="url(#hinoki)"/>
      <rect class="bar-top" x="${x0}" y="${y}" width="${x1 - x0}" height="9" rx="3"/>
      <path class="bar-lip" d="M${x0 + 2} ${y + 43.5}H${x1 - 2}"/>`;
    let s = `<svg viewBox="0 0 ${W} ${Hh}"><defs>
      <linearGradient id="hinoki" x1="0" y1="0" x2="1" y2=".25"><stop offset="0" stop-color="#E3CFAE"/><stop offset=".35" stop-color="#D8C09A"/><stop offset=".7" stop-color="#DEC8A4"/><stop offset="1" stop-color="#D2B88F"/></linearGradient>
      <pattern id="grain" width="120" height="44" patternUnits="userSpaceOnUse"><path d="M0 14 C30 11 60 17 120 13 M0 27 C40 30 80 24 120 28 M0 36 C35 34 70 38 120 35" fill="none" stroke="#B9996C" stroke-opacity=".28" stroke-width="1"/></pattern></defs>`;
    runs.forEach((y) => { s += bar(y, 12, W - 12) + `<rect x="12" y="${y + 9}" width="${W - 24}" height="34" fill="url(#grain)"/>`; });
    for (let i = 0; i < 8; i++) {
      const slot = I.rtl ? (narrow ? (i < 4 ? 3 - i : 11 - i) : 7 - i) : i, [x, y] = pos(slot);
      const n = i + 1, isT = tk.has(n), isP = picked === n;
      const st = t(isP ? "seatPicked" : isT ? "seatTaken" : "seatFree");
      s += `<g class="seat" role="radio" data-n="${n}" tabindex="-1" aria-checked="${isP}" aria-disabled="${isT}" aria-label="${esc(t("seatN", { n }))}, ${esc(st)}">
        <circle class="focus" cx="${x}" cy="${y}" r="${R + 8}"/>
        <path class="leg" d="M${x - 9} ${y + R - 2}L${x - R * .52} ${y + R * 2.2}M${x + 9} ${y + R - 2}L${x + R * .52} ${y + R * 2.2}M${x - R * .44} ${y + R * 1.68}H${x + R * .44}"/>
        <circle class="top" cx="${x}" cy="${y}" r="${R}"/><circle class="cushion" cx="${x}" cy="${y}" r="${R - 6}"/>
        <text x="${x}" y="${y}">${n}</text></g>`;
    }
    s += `</svg>`;
    seatsEl.innerHTML = s;
    const pool = [...seatsEl.querySelectorAll(".seat")];
    const tab = pool.find((g) => g.dataset.n == picked) || pool.find((g) => g.getAttribute("aria-disabled") === "false");
    if (tab) tab.tabIndex = 0;
    fillSeatSelect();
  }
  function choose(n, focus) {
    picked = n; drawSeats();
    // the form follows the pick
    setMode("counter"); $("fDate").value = $("cDate").value; $("fSeating").value = seating(); fillSeatSelect(); $("fSeat").value = String(n);
    $("cStatus").innerHTML = `${esc(t("seatN", { n }))}, <bdi>${esc(seating())}</bdi>. <a href="#reserve">${esc(t("formH"))}</a>`;
    if (focus) seatsEl.querySelector(`.seat[data-n="${n}"]`).focus();
  }
  seatsEl.addEventListener("click", (e) => { const g = e.target.closest(".seat"); if (g && g.getAttribute("aria-disabled") !== "true") choose(+g.dataset.n, true); });
  seatsEl.addEventListener("keydown", (e) => {
    const g = e.target.closest(".seat"); if (!g) return;
    const free = [...seatsEl.querySelectorAll('.seat[aria-disabled="false"]')].sort((a, b) => a.dataset.n - b.dataset.n);
    let i = free.findIndex((x) => x === g);
    if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (g.getAttribute("aria-disabled") !== "true") choose(+g.dataset.n, true); return; }
    const nx = I.rtl ? "ArrowLeft" : "ArrowRight", pv = I.rtl ? "ArrowRight" : "ArrowLeft";
    if ([nx, "ArrowDown"].includes(e.key)) i = (i + 1) % free.length; else if ([pv, "ArrowUp"].includes(e.key)) i = (i - 1 + free.length) % free.length; else return;
    e.preventDefault(); choose(+free[i].dataset.n, true);
  });
  $("cDate").addEventListener("change", () => { drawSeats(); $("fDate").value = $("cDate").value; });
  document.querySelectorAll('input[name="cSeating"]').forEach((r) => r.addEventListener("change", () => { drawSeats(); $("fSeating").value = seating(); }));

  function fillSeatSelect() {
    const tk = taken($("fDate").value, $("fSeating").value), v = $("fSeat").value;
    $("fSeat").innerHTML = `<option value="">${esc(t("fSeatAny"))}</option>` +
      [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `<option value="${n}"${tk.has(n) ? " disabled" : ""}>${esc(t("seatN", { n }))}${tk.has(n) ? ` (${esc(t("seatTaken"))})` : ""}</option>`).join("");
    if (v && !tk.has(+v)) $("fSeat").value = v;
  }
  $("fDate").addEventListener("change", fillSeatSelect);
  $("fSeating").addEventListener("change", fillSeatSelect);
  drawSeats();
  // the other tabs' pictures load once the page is idle, so a tab swap is instant
  window.addEventListener("load", () => setTimeout(() => document.querySelectorAll(".menu-pic .mp").forEach((im) => (im.loading = "eager")), 1500));
  let sw = seatsEl.clientWidth;
  window.addEventListener("resize", () => { if ((seatsEl.clientWidth < 560) !== (sw < 560)) drawSeats(); sw = seatsEl.clientWidth; });

  // ---------- form: counter seats or pickup → kasane.reservations (anon insert only) ----------
  function setMode(m) {
    document.querySelector(`input[name="mode"][value="${m}"]`).checked = true;
    document.querySelectorAll(".m-counter").forEach((el) => (el.hidden = m !== "counter"));
    document.querySelectorAll(".m-pickup").forEach((el) => (el.hidden = m !== "pickup"));
  }
  document.querySelectorAll('input[name="mode"]').forEach((r) => r.addEventListener("change", () => setMode(r.value)));
  setMode("counter");

  $("consentLabel").innerHTML = esc(t("fConsent")).replace("{privacy}", `<a href="privacy.html">${esc(t("privacyLink"))}</a>`);
  const form = $("form"), st = $("fStatus");
  function fieldErr(input, errId, msg) { if (input) input.setAttribute("aria-invalid", msg ? "true" : "false"); $(errId).textContent = msg || ""; return !msg; }
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    st.textContent = ""; st.className = "status";
    const mode = document.querySelector('input[name="mode"]:checked').value;
    const nameV = $("fName").value.trim(), email = $("fEmail").value.trim(), date = $("fDate").value;
    const ok = [
      fieldErr($("fName"), "eName", nameV ? "" : t("fReq")),
      fieldErr($("fEmail"), "eEmail", !email ? t("fReq") : /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? "" : t("fBadEmail")),
      fieldErr($("fDate"), "eDate", !date ? t("fReq") : date < iso(new Date()) ? t("fPast") : ""),
      mode === "pickup" ? fieldErr(null, "eItems", order.size ? "" : t("fNeedItems")) : true,
      fieldErr($("fConsent"), "eConsent", $("fConsent").checked ? "" : t("fNeedConsent")),
    ];
    if (ok.includes(false)) {
      const bad = form.querySelector('[aria-invalid="true"]');
      if (bad) bad.focus(); else $("oEmpty").querySelector("a").focus();
      return;
    }
    const btn = $("fSend");
    btn.disabled = true; btn.textContent = t("fSending");
    const body = { kind: mode, name: nameV, email, date, note: $("fNote").value.trim() || null, consent: true, lang: I.lang };
    if (mode === "counter") Object.assign(body, { seating: $("fSeating").value, seats: +$("fSeats").value, seat: +$("fSeat").value || null });
    else body.items = [...order.entries()].map(([slug, qty]) => ({ slug, qty }));
    try {
      const r = await fetch(`${DB.url}/rest/v1/reservations`, {
        method: "POST",
        headers: { apikey: DB.key, Authorization: "Bearer " + DB.key, "Content-Profile": DB.schema, "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify(body),
      });
      if (!r.ok) throw new Error(r.status);
      form.reset(); order.clear(); renderOrder(); setMode("counter"); $("fDate").value = $("cDate").value; fillSeatSelect();
      st.textContent = t(mode === "pickup" ? "fOkPickup" : "fOk"); st.classList.add("ok");
    } catch (err) {
      st.textContent = t("fErr"); st.classList.add("bad");
    } finally { btn.disabled = false; btn.textContent = t("fSend"); }
  });
})();

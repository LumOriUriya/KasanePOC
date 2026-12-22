// KASANE film stages: three plain sections (video + text), no scroll scrubbing.
// The steps list (01 Nori / 02 / 03) stays beside the stages and marks the one on screen; a step jumps to its stage.
// Each headline fills word by word when its stage comes into view; at stage 2 ink lines run from the ingredients to their labels.
// The header takes the stage's tone (rice white, then warm stone at the plated roll). Videos are run by vplay.js.
(function () {
  const F = window.FILM, I = window.I18N, html = document.documentElement;
  const root = document.getElementById("film");
  const lis = Array.prototype.slice.call(root.querySelectorAll(".seq > li"));
  const stepBtns = Array.prototype.slice.call(root.querySelectorAll(".steps button"));
  const still = () => html.dataset.motion === "off";
  const TONE = { 1: "250 249 249", 2: "248 246 247", 3: "231 226 218" };

  // headline words
  lis.forEach((li) => {
    const hl = li.querySelector(".hl");
    hl.innerHTML = hl.textContent.trim().split(/\s+/).map((w) => `<span class="w">${w.replace(/[&<>]/g, "")}</span>`).join(" ");
  });
  function light(li, on) {
    const ws = li.querySelectorAll(".w");
    clearTimeout(li._t);
    if (!on) return;
    if (still()) { ws.forEach((w) => w.classList.add("lit")); return; }
    let i = 0;
    const step = () => { if (i < ws.length) { ws[i++].classList.add("lit"); li._t = setTimeout(step, Math.max(90, 1100 / ws.length)); } };
    step();
  }

  // callouts at stage 2: dot + ring on the ingredient, a line to the label point, the label beside it (frame fractions)
  const box = document.getElementById("callouts"), NS = "http://www.w3.org/2000/svg";
  if (box && F && F.callouts) {
    const W = 1600, H = 900, svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("class", "lines"); svg.setAttribute("focusable", "false");
    F.callouts.forEach((c, i) => {
      const ax = c.a[0] * W, ay = c.a[1] * H, ex = c.e[0] * W, ey = c.e[1] * H, out = ex < ax ? -1 : 1, tx = ex + out * 40;
      const g = document.createElementNS(NS, "g"); g.style.setProperty("--i", i);
      const path = document.createElementNS(NS, "path");
      path.setAttribute("d", `M${ax},${ay} L${ex},${ey} L${tx},${ey}`); path.setAttribute("pathLength", "1"); path.setAttribute("class", "ln");
      const ring = document.createElementNS(NS, "circle"); ring.setAttribute("cx", ax); ring.setAttribute("cy", ay); ring.setAttribute("r", 13); ring.setAttribute("class", "ring");
      const dot = document.createElementNS(NS, "circle"); dot.setAttribute("cx", ax); dot.setAttribute("cy", ay); dot.setAttribute("r", 6.5); dot.setAttribute("class", "dot");
      g.appendChild(path); g.appendChild(ring); g.appendChild(dot); svg.appendChild(g);
      const chip = document.createElement("span");
      chip.className = "chip " + c.side + (out < 0 ? " toL" : " toR"); chip.textContent = I.t(c.key); chip.style.setProperty("--i", i);
      chip.style.left = (tx / W) * 100 + "%"; chip.style.top = c.e[1] * 100 + "%";
      box.appendChild(chip);
    });
    box.insertBefore(svg, box.firstChild);
  }

  // a label never runs off the screen: it slides back inside (12 px margin)
  function clampChips() {
    if (!box) return;
    box.querySelectorAll(".chip").forEach((c) => {
      c.style.marginLeft = "0px";
      const r = c.getBoundingClientRect(), vw = document.documentElement.clientWidth;
      const dx = r.right > vw - 12 ? vw - 12 - r.right : r.left < 12 ? 12 - r.left : 0;
      c.style.marginLeft = dx + "px";
    });
  }
  clampChips();
  window.addEventListener("resize", clampChips);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(clampChips);

  // which stage is on screen
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    const li = e.target, on = e.isIntersecting;
    if (on !== li.classList.contains("in")) { li.classList.toggle("in", on); light(li, on); if (!on) li.querySelectorAll(".w").forEach((w) => w.classList.remove("lit")); }
  }), { threshold: 0.35 });
  lis.forEach((li) => io.observe(li));

  let cur = 0;
  function onScroll() {
    const vh = window.innerHeight;
    let k = 1;
    lis.forEach((li, i) => { if (li.getBoundingClientRect().top <= vh * 0.5) k = i + 1; });
    if (k === cur) return;
    cur = k;
    stepBtns.forEach((b) => { const kk = +b.dataset.k; b.classList.toggle("past", kk < k); kk === k ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current"); });
    html.style.setProperty("--tone", TONE[k]); html.style.setProperty("--field", TONE[k]);
  }
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);

  // the accessible name is the visible text ("01 Nori") plus where it leads, in a screen-reader-only tail
  stepBtns.forEach((b) => { const x = document.createElement("span"); x.className = "sr-only"; x.textContent = ", " + I.t("stageN", { n: b.dataset.k, t: I.t("s" + b.dataset.k) }); b.appendChild(x); });
  root.querySelector(".steps").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const li = lis[+b.dataset.k - 1];
    window.scrollTo({ top: li.getBoundingClientRect().top + window.scrollY, behavior: still() ? "auto" : "smooth" });
  });

  document.addEventListener("motionchange", () => {
    if (window.VPlay) window.VPlay.sync();
    lis.forEach((li) => { if (li.classList.contains("in")) light(li, true); });
  });
})();

// KASANE scroll film: a roll built layer by layer. nori (hold 1) → k1 → rice and fillings (hold 2, callouts) → k2 → plated roll on marble (hold 3).
// One pinned canvas. Frames come from 8-frame sprite atlases decoded near the playhead (createImageBitmap, ±2 atlases).
// At each hold the last frame crossfades into a living loop (<video>, AI video image-to-video from the 4K still, start = end = the still),
// drawn on the canvas every frame so the scene keeps moving while the visitor reads. The 4K still is the fallback (autoplay blocked, not loaded yet). The frame is placed beside the text column
// and its edges are feathered into the field colour measured from the frame border, so white seamless and marble both melt into the page.
(function () {
  const F = window.FILM, I = window.I18N, html = document.documentElement;
  const root = document.getElementById("film"), stage = document.getElementById("stage"), side = document.getElementById("side");
  const cv = document.getElementById("frames"), ctx = cv.getContext("2d", { alpha: false });
  const poster = document.getElementById("poster"), lines = document.getElementById("lines"), chips = document.getElementById("chips"), plist = document.getElementById("plist");
  const texts = [...root.querySelectorAll(".stxt")], stepBtns = [...root.querySelectorAll(".steps button")];
  const N = F.frames, rtl = I.rtl;
  const portrait = matchMedia("(max-aspect-ratio: 1/1)");
  let kind = portrait.matches ? "m" : "d";
  const PER = 8, COLS = 4, NA = Math.ceil(N / PER), FW = { d: 1920, m: 960 }, FH = { d: 1080, m: 614 };
  // decode window in atlases: a few behind the playhead, more ahead in the scroll direction (a full 1920 clip decoded = ~1 GB, too much)
  const BACK = { d: 1, m: 2 }, AHEAD = { d: 5, m: 8 };
  const blobs = { d: { k1: [], k2: [] }, m: { k1: [], k2: [] } }, bmps = { d: { k1: [], k2: [] }, m: { k1: [], k2: [] } };
  const url = (k, c, a) => `film/${k}/${c}_a${String(a).padStart(2, "0")}.webp`;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ss = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const edge = (c, f) => { const s = F.edge[c], i = (f - 1) * 6; return [parseInt(s.substr(i, 2), 16), parseInt(s.substr(i + 2, 2), 16), parseInt(s.substr(i + 4, 2), 16)]; };
  const RICE = [250, 250, 247], STONE = [231, 226, 218];

  // ---------- words: each headline is split into word spans that fill one by one ----------
  texts.forEach((p) => {
    const hl = p.querySelector(".hl");
    hl.innerHTML = I.t(hl.dataset.w).split(/\s+/).map((w) => `<span class="w">${w.replace(/[&<>]/g, "")}</span>`).join(" ");
  });

  // ---------- loading: k1 first (0-100 loader), then k2 ----------
  const ldN = document.getElementById("ldN"), ldBar = document.getElementById("ldBar"), loader = document.getElementById("loader");
  let queue = [], active = 0, k1Done = 0, p2kind = "";
  async function fetchAtlas(k, c, a) {
    for (let t = 0; t < 4; t++) {
      try { const r = await fetch(url(k, c, a), { cache: "force-cache" }); if (r.ok) return await r.blob(); } catch (e) {}
      await new Promise((r) => setTimeout(r, 600 * (t + 1)));
    }
    return null;
  }
  function pump() {
    while (active < 3 && queue.length) {
      const q = queue.shift();
      if (blobs[q.k][q.c][q.a]) continue;
      active++;
      fetchAtlas(q.k, q.c, q.a).then((bl) => {
        active--;
        if (bl) blobs[q.k][q.c][q.a] = bl;
        if (q.c === "k1" && q.k === kind) { k1Done++; progress(); }
        want(); pump();
      });
    }
  }
  function progress() {
    const p = Math.min(100, Math.round((k1Done / NA) * 100));
    ldN.textContent = String(p).padStart(3, "0"); ldBar.style.width = p + "%";
    if (p >= 100 && p2kind !== kind) { p2kind = kind; loader.classList.add("done"); for (let a = 0; a < NA; a++) if (!blobs[kind].k2[a]) queue.push({ k: kind, c: "k2", a }); pump(); }
  }
  function phase1() {
    queue = []; k1Done = 0;
    for (let a = 0; a < NA; a++) { if (blobs[kind].k1[a]) k1Done++; else queue.push({ k: kind, c: "k1", a }); }
    progress(); pump();
  }
  let head = { c: "k1", f: 1 }, dir = 1;
  function want() {
    const keep = new Set(), ac = (head.f - 1) / PER | 0;
    const lo = dir >= 0 ? BACK[kind] : AHEAD[kind], hi = dir >= 0 ? AHEAD[kind] : BACK[kind];
    for (let a = ac - lo; a <= ac + hi; a++) if (a >= 0 && a < NA) keep.add(head.c + a);
    // across a hold: the next clip's first atlases (forward) or the previous clip's last ones (backward)
    if (head.c === "k1" && ac + hi >= NA) for (let a = 0; a <= ac + hi - NA; a++) keep.add("k2" + a);
    if (head.c === "k2" && ac - lo < 0) for (let a = NA + (ac - lo); a < NA; a++) keep.add("k1" + a);
    for (const c of ["k1", "k2"]) for (let a = 0; a < NA; a++) {
      const B = bmps[kind][c];
      if (keep.has(c + a)) {
        if (!B[a] && blobs[kind][c][a]) {
          B[a] = "busy"; const k = kind;
          createImageBitmap(blobs[k][c][a]).then((bm) => { if (bmps[k][c][a] === "busy") { bmps[k][c][a] = bm; dirty = true; } else bm.close(); }, () => (bmps[k][c][a] = null));
        }
      } else if (B[a]) { if (B[a] !== "busy") B[a].close(); B[a] = null; }
    }
  }
  const ready = (c, a) => { const b = bmps[kind][c][a]; return b && b !== "busy"; };
  function nearest(c, f) {
    for (let d = 0; d < N; d++) { if (f - d >= 1 && ready(c, (f - d - 1) / PER | 0)) return f - d; if (f + d <= N && ready(c, (f + d - 1) / PER | 0)) return f + d; }
    return 0;
  }

  // ---------- the 4K stills (decoded ahead, drawn on the canvas at the holds) ----------
  const stills = { d: [], m: [] };
  function loadStills() {
    if (stills[kind].length) return;
    [1, 2, 3].forEach((n) => {
      const im = new Image(); im.decoding = "async";
      const big = rect.w * dpr > (kind === "m" ? 980 : 1940);
      im.src = kind === "m" ? `img/j${n}-${big ? "m1440" : "m960"}.webp` : `img/j${n}-${big ? "3840" : "1920"}.webp`;
      const s = { im, ok: false }; stills[kind][n] = s;
      (im.decode ? im.decode() : new Promise((r) => (im.onload = r))).then(() => { s.ok = true; dirty = true; }, () => { im.onload = () => { s.ok = true; dirty = true; }; });
    });
  }

  // ---------- the living loops at the holds (muted, inline, looped; one plays at a time) ----------
  const loops = { d: [], m: [] }, vis = root.querySelector(".vis");
  function loopVid(n) {
    let v = loops[kind][n];
    if (v) return v;
    v = document.createElement("video");
    v.className = "loopv"; v.muted = true; v.defaultMuted = true; v.loop = true; v.playsInline = true; v.autoplay = false;
    v.setAttribute("muted", ""); v.setAttribute("playsinline", ""); v.setAttribute("aria-hidden", "true"); v.setAttribute("tabindex", "-1");
    v.preload = "auto"; v.disablePictureInPicture = true;
    const sfx = kind === "m" ? "m" : "d";
    // hold 1 (the hero) plays the whole film as one continuous video: nori → rice and fillings → rolled, cut and plated, looping back
    if (n === 1) { v.innerHTML = `<source src="film/v/hero-${sfx}.mp4?v=1" type="video/mp4">`; v.poster = `film/v/hero-${sfx}.jpg`; v.dataset.hero = "1"; }
    else v.innerHTML = `<source src="film/v/L${n}-${sfx}.webm?v=2" type="video/webm"><source src="film/v/L${n}-${sfx}.mp4?v=2" type="video/mp4">`;
    v.addEventListener("playing", () => { dirty = true; });
    // a loop must never stop on its last frame (a cold, not-yet-seekable file can end instead of looping)
    const again = () => { if (playing === n && kind === v.dataset.kind && html.dataset.motion !== "off") { try { v.currentTime = 0; } catch (e) {} const q = v.play(); if (q && q.catch) q.catch(() => {}); } };
    v.addEventListener("ended", again);
    v.addEventListener("pause", () => { if (v.currentTime >= v.duration - 0.1) again(); });
    v.dataset.kind = kind;
    vis.appendChild(v); loops[kind][n] = v;
    return v;
  }
  const vLive = (v) => v && !v.paused && v.readyState >= 2 && v.currentTime > 0;
  let playing = 0, vOn = 0;
  function holdVideo(k) {
    if (k === playing) return;
    if (playing && loops[kind][playing]) loops[kind][playing].pause();
    playing = k; vOn = 0;
    if (!k) return;
    const v = loopVid(k);
    try { v.currentTime = 0; } catch (e) {}
    const p = v.play(); if (p && p.catch) p.catch(() => {}); // blocked autoplay (iOS Low Power): the 4K still stays
    // a loop whose download stalled behind the frame atlases gets one fresh request
    clearTimeout(kick); kick = setTimeout(() => { if (playing === k && v.readyState < 2) { v.load(); const q = v.play(); if (q && q.catch) q.catch(() => {}); } }, 1500);
  }
  let kick = 0;

  // ---------- geometry: the picture rect (desktop: beside the text column; phone: a full-width band under the headline) ----------
  let vw = 0, vh = 0, dpr = 1, rect = { x: 0, y: 0, w: 1, h: 1 }, dirty = true;
  function place() {
    if (kind === "d") {
      side.style.top = "";
      const w = Math.min(0.768 * vw, 0.84 * vh * 16 / 9), h = w * 9 / 16;
      let x = 0.655 * vw - 0.51 * w; if (rtl) x = vw - x - w;
      rect = { x, y: Math.max(64, (vh - h) / 2 + 0.02 * vh), w, h };
    } else {
      // phone: headline, picture and caption/list as one group, centred in the screen under the header
      const w = vw, h = w / F.band;
      side.style.top = "76px";
      const sideH = side.offsetHeight, gap = 14, listH = plist.offsetHeight + 12, groupH = sideH + gap + h + listH;
      const top = Math.max(76, 68 + (vh - 68 - groupH) * 0.42);
      side.style.top = top + "px";
      rect = { x: 0, y: top + sideH + gap, w, h };
      plist.style.top = rect.y + h + 12 + "px";
      // phone: the caption sits under the picture, measured from the text block's top
      const tt = root.querySelector(".texts").getBoundingClientRect().top - stage.getBoundingClientRect().top;
      side.style.setProperty("--capY", rect.y + h + 12 - tt + "px");
    }
    Object.assign(poster.style, { insetInlineStart: (rtl ? vw - rect.x - rect.w : rect.x) + "px", top: rect.y + "px", width: rect.w + "px", height: rect.h + "px" });
    lines.setAttribute("viewBox", `0 0 ${vw} ${vh}`);
  }
  function size() {
    vw = stage.clientWidth; vh = stage.clientHeight;
    dpr = Math.min(window.devicePixelRatio || 1, kind === "m" ? 3 : 2);
    cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    place(); layout(); buildCallouts(); dirty = true;
  }

  // ---------- drawing: field, frame, still (crossfade), feathered edges ----------
  let lastArgs = null, drawnKey = "", drawn = "", fieldNow = RICE, canvasLive = false;
  function feather(col) {
    const c = `rgb(${col[0]},${col[1]},${col[2]})`, c0 = `rgba(${col[0]},${col[1]},${col[2]},0)`;
    const x = rect.x * dpr, y = rect.y * dpr, w = rect.w * dpr, h = rect.h * dpr, f = (kind === "m" ? 0.08 * h : 0.17 * h);
    const g = (x0, y0, x1, y1) => { const gr = ctx.createLinearGradient(x0, y0, x1, y1); [[0, 1], [0.2, 0.86], [0.42, 0.55], [0.66, 0.22], [0.85, 0.06], [1, 0]].forEach(([o, al]) => gr.addColorStop(o, `rgba(${col[0]},${col[1]},${col[2]},${al})`)); return gr; };
    ctx.fillStyle = g(0, y, 0, y + f); ctx.fillRect(x, y, w, f);
    ctx.fillStyle = g(0, y + h, 0, y + h - f); ctx.fillRect(x, y + h - f, w, f);
    if (kind === "d") {
      ctx.fillStyle = g(x, 0, x + f, 0); ctx.fillRect(x, y, f, h);
      ctx.fillStyle = g(x + w, 0, x + w - f, 0); ctx.fillRect(x + w - f, y, f, h);
    }
    ctx.fillStyle = c;
    ctx.fillRect(0, 0, cv.width, y + 1); ctx.fillRect(0, y + h - 1, cv.width, cv.height - y - h + 1);
    ctx.fillRect(0, 0, x + 1, cv.height); ctx.fillRect(x + w - 1, 0, cv.width - x - w + 1, cv.height);
  }
  function paint(c, f, k, a) {
    if (head.c !== c || ((head.f - 1) / PER | 0) !== ((f - 1) / PER | 0)) { head = { c, f }; want(); } else head.f = f;
    const ff = nearest(c, f), st = k ? stills[kind][k] : null, stOk = st && st.ok;
    const v = k ? loops[kind][k] : null, vOk = k && playing === k && vLive(v);
    if (vOk && !vOn) vOn = performance.now();
    const av = vOk ? 1 - Math.pow(1 - clamp((performance.now() - vOn) / 450), 3) : 0;
    lastArgs = { c, f, k, a, ff, stOk: !!stOk, vOk: !!vOk };
    // at a hold whose exact frame is not decoded yet, the 4K still stands in at once
    const useStill = stOk && (a > 0 || ff !== f);
    // quantised so the last crossfade step is exactly 1 (0.996 would round to the same key and never finish)
    const alpha = stOk ? (ff !== f || a >= 0.999 ? 1 : Math.floor(a * 50) / 50) : 0;
    if (!ff && !stOk && !vOk) return false;
    const col = edge(c, ff || f); fieldNow = col;
    const vk = vOk ? Math.floor(av * 50) / 50 + "@" + v.currentTime.toFixed(3) : 0;
    const key = [kind, c, ff, k, useStill ? alpha : 0, vk, vw, vh].join("|");
    if (key === drawnKey && !dirty) return true;
    drawnKey = key; dirty = false; drawn = c + ":" + ff + (vOk && av >= 1 ? "+v" + k : useStill && alpha >= 1 ? "+s" + k : "");
    ctx.fillStyle = `rgb(${col})`; ctx.fillRect(0, 0, cv.width, cv.height);
    const X = rect.x * dpr, Y = rect.y * dpr, W = rect.w * dpr, H = rect.h * dpr;
    if (ff) {
      const im = bmps[kind][c][(ff - 1) / PER | 0], j = (ff - 1) % PER, fw = FW[kind], fh = FH[kind];
      ctx.drawImage(im, (j % COLS) * fw, (j / COLS | 0) * fh, fw, fh, X, Y, W, H);
    }
    if (useStill && alpha > 0 && !(vOk && av >= 1)) { ctx.globalAlpha = alpha; ctx.drawImage(st.im, X, Y, W, H); ctx.globalAlpha = 1; }
    if (vOk && av > 0) { ctx.globalAlpha = av; ctx.drawImage(v, X, Y, W, H); ctx.globalAlpha = 1; }
    feather(col);
    if (!canvasLive) { canvasLive = true; poster.classList.add("gone"); }
    return true;
  }

  // ---------- timeline ----------
  let segs = [], total = 1, top0 = 0;
  const holdIdx = {};
  function layout() {
    top0 = root.getBoundingClientRect().top + window.scrollY;
    total = Math.max(1, root.offsetHeight - vh);
    const u = vh / 100, H = F.hold[kind].map((x) => x * u), CL = Math.max(20 * u, (total - H[0] - H[1] - H[2]) / 2);
    segs = [{ t: "hold", k: 1, len: H[0] }, { t: "clip", c: "k1", len: CL }, { t: "hold", k: 2, len: H[1] }, { t: "clip", c: "k2", len: CL }, { t: "hold", k: 3, len: H[2] }];
    let s = 0; segs.forEach((g, i) => { g.s = s; s += g.len; if (g.t === "hold") holdIdx[g.k] = i; });
    segs[4].len = Math.max(H[2], total - segs[4].s);
  }
  function locate(y) {
    const t = clamp(y, 0, total);
    for (let i = 0; i < segs.length; i++) { const g = segs[i]; if (t < g.s + g.len || i === segs.length - 1) return { i, p: clamp((t - g.s) / g.len) }; }
  }
  // the accessible name is the visible text ("01 Nori") plus where it leads, in a screen-reader-only tail
  stepBtns.forEach((b) => { const x = document.createElement("span"); x.className = "sr-only"; x.textContent = ", " + I.t("stageN", { n: b.dataset.k, t: I.t("s" + b.dataset.k) }); b.appendChild(x); });
  root.querySelector(".steps").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (html.dataset.motion === "off") { document.querySelector(`#seq li[data-k="${b.dataset.k}"]`).scrollIntoView(); return; }
    const g = segs[holdIdx[+b.dataset.k]];
    window.scrollTo({ top: top0 + g.s + Math.min(g.len * 0.5, vh * 0.4), behavior: "smooth" });
  });

  // ---------- callouts at hold 2: ink lines from the ingredient to a label ----------
  let co = [];
  function mapPt(p) {
    if (kind === "d") return [rect.x + p[0] * rect.w, rect.y + p[1] * rect.h];
    const x0 = 0.5 - 0.44; return [rect.x + ((p[0] - x0) / 0.88) * rect.w, rect.y + p[1] * rect.h];
  }
  function buildCallouts() {
    const NS = "http://www.w3.org/2000/svg";
    lines.innerHTML = ""; chips.innerHTML = ""; co = [];
    F.callouts.forEach((c) => {
      const [ax, ay] = mapPt(c.a), g = document.createElementNS(NS, "g");
      const dot = document.createElementNS(NS, "circle"); dot.setAttribute("cx", ax); dot.setAttribute("cy", ay); dot.setAttribute("r", 4.5); dot.setAttribute("class", "dot");
      const ring = document.createElementNS(NS, "circle"); ring.setAttribute("cx", ax); ring.setAttribute("cy", ay); ring.setAttribute("r", 9); ring.setAttribute("class", "ring");
      let path = null, chip = null;
      if (kind === "d") {
        let [ex, ey] = mapPt(c.e);
        const out = ex < ax ? -1 : 1, tx = ex + out * 28;
        path = document.createElementNS(NS, "path");
        path.setAttribute("d", `M${ax},${ay} L${ex},${ey} L${tx},${ey}`); path.setAttribute("pathLength", "1"); path.setAttribute("class", "ln");
        g.appendChild(path);
        chip = document.createElement("span"); chip.className = "chip " + c.side; chip.textContent = I.t(c.key);
        chips.appendChild(chip);
        const cw = chip.offsetWidth;
        // the label grows away from the dish: from the line end outward, kept inside the viewport
        chip.style.left = clamp(out > 0 ? ex : ex - cw, 12, vw - cw - 12) + "px"; chip.style.top = ey + "px";
      }
      g.appendChild(ring); g.appendChild(dot); lines.appendChild(g);
      co.push({ g, path, chip });
    });
  }

  // ---------- render one scroll position ----------
  let shown = "", hold1Start = 0, still = { k: 0, t0: 0 };
  function render(pos, now) {
    const g = segs[pos.i], p = pos.p;
    let c = "k1", f = 1, k = 0, txt = 0;
    if (g.t === "hold") { k = txt = g.k; c = g.k === 3 ? "k2" : "k1"; f = g.k === 1 ? 1 : N; }
    else { c = g.c; f = 1 + Math.round(ss(p) * (N - 1)); }
    if (k !== still.k) still = { k, t0: now };
    holdVideo(k);
    const a = k ? 1 - Math.pow(1 - clamp((now - still.t0) / 200), 3) : 0;
    paint(c, f, k, a);
    // chrome follows the backdrop: rice white → warm stone across the marble cut in k2
    const tt = c === "k2" ? ss((f - 44) / 32) : 0;
    html.style.setProperty("--tone", RICE.map((v, i) => Math.round(lerp(v, STONE[i], tt))).join(" "));
    html.style.setProperty("--field", fieldNow.join(" "));
    if (txt + "" !== shown) {
      shown = txt + "";
      texts.forEach((el) => el.classList.toggle("on", +el.dataset.k === txt));
      stage.classList.toggle("moving", !txt);
      stage.dataset.hold = txt;
    }
    // headline words fill one by one (hold 1 fills on time after load, the others with the scroll)
    if (txt) {
      const ws = texts[txt - 1].querySelectorAll(".w"), n = ws.length;
      const u = txt === 1 ? Math.max(clamp((now - hold1Start) / 1100), p / 0.5) : p / 0.45;
      const lit = Math.max(1, Math.ceil(ss(u) * n - 0.01));
      ws.forEach((w, i) => w.classList.toggle("lit", i < lit));
    }
    // callouts (hold 2 only)
    const cu = g.t === "hold" && g.k === 2 ? p : -1;
    stage.classList.toggle("callouts", cu >= 0);
    co.forEach((o, i) => {
      const d = cu < 0 ? 0 : ss((cu - 0.04 - i * 0.07) / 0.28);
      if (o.path) o.path.style.strokeDashoffset = (1 - d).toFixed(3);
      o.g.style.opacity = cu < 0 ? 0 : Math.min(1, d * 4).toFixed(2);
      if (o.chip) o.chip.classList.toggle("on", d > 0.82);
    });
    plist.querySelectorAll("li").forEach((li, i) => li.classList.toggle("on", cu >= 0 && cu > 0.05 + i * 0.08));
    // active stage: the hold you are in, or the nearer one in a clip
    let act = g.t === "hold" ? g.k : p < 0.5 ? (pos.i === 1 ? 1 : 2) : (pos.i === 1 ? 2 : 3);
    stepBtns.forEach((b) => { const kk = +b.dataset.k; b.classList.toggle("past", kk < act); kk === act ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current"); });
    return a < 1 && k;
  }

  let sy = -1, running = false, fcount = 0, lastT = 0;
  function frame() {
    if (!running) return;
    const now = performance.now(), dt = Math.min(64, lastT ? now - lastT : 16); lastT = now;
    const target = window.scrollY - top0;
    if (sy < 0 || Math.abs(target - sy) > vh * 1.5) sy = target; // a jump lands at once instead of replaying the film
    // time-based glide toward the scroll target (same feel at 60 and 120 Hz): a wheel notch becomes a short ease, never a jump
    if (Math.abs(target - sy) > 0.5) dir = target > sy ? 1 : -1;
    sy += (target - sy) * (1 - Math.exp(-dt / 140));
    if (Math.abs(target - sy) < 0.5) sy = target;
    render(locate(sy), now); fcount++;
    requestAnimationFrame(frame);
  }
  function start() { if (running || html.dataset.motion === "off") return; running = true; sy = -1; lastT = 0; requestAnimationFrame(frame); }
  function stop() { running = false; lastT = 0; holdVideo(0); }
  new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? start() : stop())), { rootMargin: "200px 0px" }).observe(root);

  let inited = false;
  function init() {
    if (html.dataset.motion === "off") return;
    size(); hold1Start = performance.now(); stage.classList.add("ready");
    if (!inited) {
      inited = true;
      // frames and stills start after window.load, so the poster (LCP) goes first
      loopVid(1); // the hero loop loads with the page so the scene moves at once
      const go = () => { loadStills(); phase1(); loopVid(2); loopVid(3); };
      if (document.readyState === "complete") go(); else window.addEventListener("load", go, { once: true });
    } else { loadStills(); phase1(); }
    render(locate(window.scrollY - top0), performance.now());
  }
  let rt;
  window.addEventListener("resize", () => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      if (html.dataset.motion === "off") return;
      const k = portrait.matches ? "m" : "d";
      if (k !== kind) { holdVideo(0); kind = k; p2kind = ""; loader.classList.remove("done"); loadStills(); phase1(); [1, 2, 3].forEach(loopVid); }
      size(); shown = ""; render(locate(window.scrollY - top0), performance.now());
    }, 120);
  });
  window.addEventListener("load", () => { if (html.dataset.motion !== "off") { layout(); } });
  if (document.fonts) document.fonts.ready.then(() => { if (html.dataset.motion !== "off") { place(); buildCallouts(); dirty = true; } });
  document.addEventListener("motionchange", () => { if (html.dataset.motion === "off") stop(); else { init(); start(); } });
  // test hook (read-only)
  window.KASANE_FILM = {
    segs: () => segs.map((g) => ({ t: g.t, k: g.k, c: g.c, s: g.s + top0, len: g.len })), drawn: () => drawn,
    video: () => { const v = loops[kind][playing]; return v ? { k: playing, t: v.currentTime, paused: v.paused, rs: v.readyState, src: v.currentSrc } : null; },
    stillReady: (k) => !!(stills[kind][k] && stills[kind][k].ok), rect: () => Object.assign({}, rect),
    atlases: () => [blobs[kind].k1.filter(Boolean).length, blobs[kind].k2.filter(Boolean).length],
    state: () => ({ drawnKey, dirty, lastArgs, fcount, running, still, sy: Math.round(sy), total: Math.round(total), top0, kind, inited }),
    chips: () => co.map((o) => (o.chip ? o.chip.getBoundingClientRect().toJSON() : null)),
  };
  init();
})();

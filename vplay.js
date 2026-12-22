// Plain videos, nothing tied to scroll. The hero (autoplay) starts by itself; every other video[data-vp]
// (preload="none") starts loading one screen before the visitor reaches it (IntersectionObserver, rootMargin 100%)
// and plays only while it is on screen, pausing when it leaves. Motion off (the site's toggle via html[data-motion],
// else prefers-reduced-motion): nothing autoplays, the poster shows.
// Per-breakpoint files: <source media> picks the file; data-poster-m / data-poster-d + data-q pick the poster.
(function () {
  const H = document.documentElement;
  const rm = matchMedia("(prefers-reduced-motion: reduce)");
  const off = () => (H.dataset.motion === "on" || H.dataset.motion === "off" ? H.dataset.motion === "off" : rm.matches);
  const vids = Array.prototype.slice.call(document.querySelectorAll("video[data-vp]"));
  vids.forEach((v) => {
    const m = v.dataset.q && matchMedia(v.dataset.q).matches;
    const p = m && v.dataset.posterM ? v.dataset.posterM : v.dataset.posterD;
    if (p && v.getAttribute("poster") !== p) v.setAttribute("poster", p);
    v.muted = true; v.defaultMuted = true;
  });
  const warm = (v) => {
    if (v._warm || off()) return;
    v._warm = 1;
    if (v.preload !== "auto") { v.preload = "auto"; if (v.readyState === 0) v.load(); }
  };
  const play = (v) => {
    if (off() || !v._in) return;
    // only call play() once enough data is buffered, so the visitor never sees a stall (the poster covers the wait)
    if (v.readyState >= 3) { const p = v.play(); if (p && p.catch) p.catch(() => {}); return; }
    warm(v);
    if (!v._wait) { v._wait = 1; v.addEventListener("canplay", () => { v._wait = 0; play(v); }, { once: true }); }
  };
  if (!("IntersectionObserver" in window)) { vids.forEach((v) => { v._in = true; play(v); }); return; }
  const near = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting && !off()) { warm(e.target); near.unobserve(e.target); }
  }), { rootMargin: "100% 0px" });
  const seen = new IntersectionObserver((es) => es.forEach((e) => {
    const v = e.target; v._in = e.isIntersecting;
    if (v._in) play(v); else if (!v.paused) v.pause();
  }), { threshold: 0 });
  vids.forEach((v) => { near.observe(v); seen.observe(v); });
  // autoplay refused (data saver, low-power mode): the first touch, click or key starts the videos on screen
  const kick = () => vids.forEach((v) => { if (v._in && v.paused) play(v); });
  ["pointerdown", "touchstart", "keydown"].forEach((ev) => window.addEventListener(ev, kick, { passive: true }));
  window.VPlay = {
    sync() {
      vids.forEach((v) => {
        if (off()) { v.pause(); return; }
        if (!v._warm) { near.unobserve(v); near.observe(v); }
        play(v);
      });
    },
    list: vids,
  };
})();

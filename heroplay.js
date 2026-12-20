// Hero film helpers (2026-12-20). The hero plays the full product film as one muted, looping video from the first second.
// 1) Autoplay blocked (iOS Low Power, data saver): the first touch, click or key starts the hero video.
// 2) Reduced motion / motion switched off: the first still shows a play button that turns motion on and returns to the hero.
// Pausing stays with the site's own motion switch (#motionBtn), which stops the film and its videos (WCAG 2.2.2).
(function () {
  const html = document.documentElement;
  const kick = () => {
    if (html.dataset.motion === "off") return;
    // hero videos in the page, plus those the film draws on its canvas without adding them to the page
    new Set([...document.querySelectorAll("video[data-hero]"), ...(window.HERO_VIDEOS || [])]).forEach((v) => {
      if (v.paused && window.scrollY < innerHeight) { const p = v.play(); if (p && p.catch) p.catch(() => {}); }
    });
  };
  const once = () => { kick(); ["pointerdown", "touchstart", "keydown"].forEach((e) => document.removeEventListener(e, once, true)); };
  ["pointerdown", "touchstart", "keydown"].forEach((e) => document.addEventListener(e, once, { capture: true, passive: true }));

  const L = { he: "הפעלת הווידאו", en: "Play the video", ru: "Включить видео", ar: "تشغيل الفيديو" };
  let btn = null;
  function sync() {
    const off = html.dataset.motion === "off";
    if (off && !btn) {
      const fig = document.querySelector("#seq li figure") || document.querySelector("#seq li");
      const mb = document.getElementById("motionBtn");
      if (!fig || !mb) return;
      btn = document.createElement("button");
      btn.type = "button"; btn.className = "hero-play";
      btn.innerHTML = '<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" focusable="false"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>';
      btn.setAttribute("aria-label", L[(html.lang || "en").slice(0, 2)] || L.en);
      btn.addEventListener("click", () => { mb.click(); window.scrollTo(0, 0); });
      if (getComputedStyle(fig).position === "static") fig.style.position = "relative";
      fig.appendChild(btn);
      // no <figure>: centre the button on the still, not on the whole item
      const img = fig.tagName !== "FIGURE" && fig.querySelector("img");
      if (img) { const place = () => (btn.style.top = img.offsetTop + img.offsetHeight / 2 + "px"); place(); img.addEventListener("load", place); addEventListener("resize", place); }
    }
    if (btn) btn.hidden = !off;
  }
  new MutationObserver(() => setTimeout(sync, 0)).observe(html, { attributes: true, attributeFilter: ["data-motion"] });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", sync); else sync();
})();

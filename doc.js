// accessibility statement + privacy page: wording, date, contact (a placeholder email is never shown)
(function () {
  const I = window.I18N, t = I.t, $ = (id) => document.getElementById(id), priv = !!document.querySelector('[data-t="privTitle"]');
  I.apply(); I.selects();
  document.title = t(priv ? "privTitle" : "a11yTitle") + ", KASANE";
  const d = new Date(window.SITE.a11yChecked + "T12:00:00");
  $("upd").textContent = t(priv ? "privUpdated" : "a11yUpdated", { date: d.toLocaleDateString(I.lang === "ar" ? "ar-EG" : I.lang, { year: "numeric", month: "long", day: "numeric" }) });
  const done = $("done");
  if (done) t("a11yDone").forEach((x) => { const li = document.createElement("li"); li.textContent = x; done.appendChild(li); });
  const mail = window.SITE.email, c = $("contact");
  if (window.isPlaceholder(mail)) c.textContent = t("a11yContactNone");
  else { c.textContent = t(priv ? "privContact" : "a11yContact") + " "; const a = document.createElement("a"); a.href = "mailto:" + mail; a.textContent = mail; a.dir = "ltr"; c.appendChild(a); }
})();

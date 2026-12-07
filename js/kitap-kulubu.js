/* Shared Portal / ZEKY component. No account data or registration writes. */
(function () {
  "use strict";
  const icon = `<svg class="bk-icon" viewBox="0 0 120 120" aria-hidden="true" focusable="false">
    <circle cx="60" cy="60" r="58" fill="#F9E5A0"/>
    <path d="M51 14c-5 5 5 7 0 12m15-12c-5 5 5 7 0 12" fill="none" stroke="#9A694A" stroke-width="2" stroke-linecap="round"/>
    <path d="M43 31h32c0 13-9 17-8 25 1 7 8 11 7 18-1 11-30 11-31 0-1-7 6-11 7-18 1-8-7-12-7-25Z" fill="#B74327" stroke="#FFF8EA" stroke-width="3"/>
    <rect x="33" y="85" width="57" height="13" rx="4" fill="#B74327"/><rect x="37" y="88" width="17" height="6" rx="2" fill="#FFF8EA"/>
    <rect x="25" y="98" width="73" height="13" rx="4" fill="#2D5E3E"/><rect x="72" y="101" width="21" height="6" rx="2" fill="#FFF8EA"/>
  </svg>`;
  let currentPoster = null;
  function content(platform) {
    const portal = platform === "portal";
    const poster = portal ? `<a class="bk-hero-poster" data-bk-poster href="kitap-kulubu.html" aria-label="Annelerle Kitap Kulübü alanını aç" hidden><img alt="" decoding="async"></a>` : "";
    return `<div data-bk-host hidden><article class="bk-card bk-${portal ? "portal" : "zeky"}">${poster}<div class="bk-top">${icon}<div><p class="bk-eyebrow">ANNELER İLE · KİTAP & ÇAY</p><h2>Kitap Kulübü</h2><p>Kitaplığımız, sohbetlerimiz ve buluşmalardan anılarımız burada.</p></div></div><button class="bk-button" data-bk-open="library">Kulüp alanını aç ↗</button></article></div>`;
  }
  function refreshPoster() {
    document.querySelectorAll("[data-bk-poster]").forEach(link => {
      const img = link.querySelector("img");
      const source = currentPoster?.image || "";
      if (source) {
        if (img.getAttribute("src") !== source) img.setAttribute("src", source);
      } else if (img.hasAttribute("src")) {
        img.removeAttribute("src");
      }
      img.alt = currentPoster?.alt || "";
      link.hidden = !source;
      link.style.display = source ? "" : "none";
      link.closest("article").style.gridTemplateColumns = source ? "" : "minmax(0, 1fr)";
    });
  }
  function setPoster(poster) {
    currentPoster = poster;
    refreshPoster();
  }
  let viewer = "", collapsed = false;
  const preferenceKey = () => `kitapKulubu:collapsed:${viewer}`;
  function refresh() {
    document.querySelectorAll("[data-bk-host]").forEach(host => {
      const panel = host.querySelector("[data-bk-panel]");
      const restore = host.querySelector("[data-bk-restore]");
      if (panel) panel.hidden = collapsed;
      if (restore) restore.hidden = !collapsed;
    });
  }
  function setViewer(uid) {
    viewer = uid || "";
    collapsed = false;
    try { collapsed = !!viewer && localStorage.getItem(preferenceKey()) === "1"; } catch {}
    refresh();
  }
  function card(platform) {
    return content(platform)
      .replace('<article ', `<button type="button" class="bk-restore" data-bk-restore aria-label="Kitap Kulübü görselini yeniden göster" ${collapsed ? "" : "hidden"}>${icon}<span>Kitap Kulübü</span></button><section data-bk-panel ${collapsed ? "hidden" : ""}><button type="button" class="bk-dismiss" data-bk-dismiss aria-label="Kitap Kulübü görselini gizle">×</button><article `)
      .replace('</article></div>', '</article></section></div>')
      .replace('<h2>Kitap Kulübü</h2>', '<h2>Kitap Kulübü</h2><p class="bk-tagline">Bir kitap, birçok duygu,<br>güzel bir buluşma.</p>');
  }
  document.addEventListener("click", (event) => {
    const toggle = event.target.closest("[data-bk-dismiss], [data-bk-restore]");
    if (toggle) {
      const host = toggle.closest("[data-bk-host]");
      if (!host || host.hidden) return;
      collapsed = toggle.hasAttribute("data-bk-dismiss");
      try { if (viewer) localStorage.setItem(preferenceKey(), collapsed ? "1" : "0"); } catch {}
      refresh();
      host.querySelector(collapsed ? "[data-bk-restore]" : "[data-bk-dismiss]")?.focus();
      return;
    }

    if (event.target.closest("[data-bk-open]"))
      location.href = "kitap-kulubu.html";
  });
  function mount() {
    document.querySelectorAll("[data-bk-mount]").forEach((host) => {
      host.innerHTML = card(host.dataset.bkMount);
    });
  }
  window.KitapKulubu = Object.freeze({ card, setViewer, setPoster, refreshPoster });
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", mount, { once: true });
  else mount();
})();

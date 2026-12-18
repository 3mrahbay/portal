// ══════════════════════════════════════════════════════════════
// PORTAL · ÖĞRETMEN MENÜSÜ — AÇILIR/KAPANIR ÇEKMECE (18 Aralık 2026)
// --------------------------------------------------------------
// Emrah'ın isteği: öğretmen hesabındaki sol menü ekranı kaydırıyordu.
// Menü artık her açılışta KAPALI gelir; içerik tam genişlik kullanır.
//   • Üst çubuktaki "Menü" düğmesi menüyü soldan açar
//   • Bir bölüme dokununca, karartılmış alana dokununca ya da Esc ile kapanır
//   • Menüde okunmamış mesaj / bekleyen onay rozeti varsa düğmede kırmızı nokta
//
// Görünüm: stil/ogretmen-menu.css (yalnız body.rol-ogretmen için geçerli)
// Menünün kendi içeriği ve modulSec() akışı DEĞİŞMEDİ.
// ══════════════════════════════════════════════════════════════

const SVG_MENU = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>';
const SVG_KAPAT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';

// Menü içindeki "bir şey bekliyor" rozetleri
const ROZET_SECICI = ".modul-rozet, .mesaj-side-rozet, #galeriMenuOnayRozet, #magazaMenuRozet";

let kuruldu = false;
let acikMi = false;
let acanDugme = null;

const govde = () => document.body;
const menu = () => document.getElementById("modulBar");
const ogretmenModu = () => govde().classList.contains("rol-ogretmen") && !govde().classList.contains("ogretmen-menu-yok");

function durumuYaz(acik) {
  acikMi = !!acik;
  govde().classList.toggle("ogretmen-menu-acik", acikMi);
  document.documentElement.classList.toggle("ogretmen-menu-kilit", acikMi);
  const m = menu();
  if (m) m.setAttribute("aria-hidden", acikMi ? "false" : "true");
  if (acanDugme) {
    acanDugme.setAttribute("aria-expanded", acikMi ? "true" : "false");
    acanDugme.setAttribute("aria-label", acikMi ? "Menüyü kapat" : "Menüyü aç");
  }
}

export function ac() {
  if (!ogretmenModu()) return;
  durumuYaz(true);
  // Odağı menüye taşı: önce aktif bölüm, yoksa kapat düğmesi
  setTimeout(() => {
    const m = menu();
    const hedef = m?.querySelector(".side-item.active:not([hidden])") || m?.querySelector(".omc-kapat");
    try { hedef?.focus({ preventScroll: true }); } catch (_) {}
    try { m?.querySelector(".side-item.active")?.scrollIntoView({ block: "nearest" }); } catch (_) {}
  }, 60);
}

export function kapat(odakGeriVer = true) {
  if (!acikMi) return;
  durumuYaz(false);
  if (odakGeriVer) { try { acanDugme?.focus({ preventScroll: true }); } catch (_) {} }
}

export function acKapa() { acikMi ? kapat() : ac(); }

// Menüde görünür ve dolu bir rozet var mı? → düğmede nokta
function rozetNoktasiniGuncelle() {
  const m = menu();
  if (!m || !acanDugme) return;
  const dolu = [...m.querySelectorAll(ROZET_SECICI)].some((r) => {
    if (r.closest('[style*="display: none"], [style*="display:none"], [hidden]')) return false;
    if (getComputedStyle(r).display === "none") return false;
    const t = String(r.textContent || "").trim();
    return t !== "" && t !== "0";
  });
  acanDugme.classList.toggle("omc-bildirimli", dolu);
}

function dugmeKur() {
  if (document.querySelector(".omc-ac")) { acanDugme = document.querySelector(".omc-ac"); return; }
  const yer = document.querySelector("#dashboard .dash-logo") || document.querySelector("#dashboard .dash-header-inner");
  if (!yer) return;
  const b = document.createElement("button");
  b.type = "button";
  b.className = "omc-ac";
  b.setAttribute("aria-controls", "modulBar");
  b.setAttribute("aria-expanded", "false");
  b.setAttribute("aria-label", "Menüyü aç");
  b.innerHTML = `${SVG_MENU}<span class="omc-ac-yazi">Menü</span><span class="omc-nokta" aria-hidden="true"></span>`;
  b.addEventListener("click", (e) => { e.stopPropagation(); acKapa(); });
  yer.insertBefore(b, yer.firstChild);
  acanDugme = b;
}

function menuBasligiKur() {
  const m = menu();
  if (!m || m.querySelector(".omc-baslik")) return;
  const bas = document.createElement("div");
  bas.className = "omc-baslik";
  bas.innerHTML = `
    <img src="logo-daire.png" alt="">
    <div class="omc-baslik-metin"><strong>Menü</strong><small>Bir Çiçek Koleji Anaokulu</small></div>
    <button type="button" class="omc-kapat" aria-label="Menüyü kapat">${SVG_KAPAT}</button>`;
  bas.querySelector(".omc-kapat").addEventListener("click", () => kapat());
  m.insertBefore(bas, m.firstChild);
  m.setAttribute("role", "navigation");
  m.setAttribute("aria-label", "Ana menü");
  m.setAttribute("aria-hidden", "true");
}

function perdeKur() {
  if (document.querySelector(".omc-perde")) return;
  const p = document.createElement("div");
  p.className = "omc-perde";
  p.setAttribute("aria-hidden", "true");
  p.addEventListener("click", () => kapat());
  document.body.appendChild(p);
}

export function kur() {
  dugmeKur();
  menuBasligiKur();
  perdeKur();
  // Her girişte menü kapalı başlar
  durumuYaz(false);
  rozetNoktasiniGuncelle();
  if (kuruldu) return;
  kuruldu = true;

  const m = menu();
  // Bir bölüm seçilince menü kapanır (modulSec kendi işini yapmaya devam eder)
  m?.addEventListener("click", (e) => {
    if (!ogretmenModu()) return;
    const oge = e.target.closest(".side-item");
    if (oge) setTimeout(() => kapat(false), 0);
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && acikMi) { e.preventDefault(); kapat(); }
  });

  // Rozetler canlı değişir (mesaj, galeri onayı, mağaza talebi) → noktayı tazele
  if (m && "MutationObserver" in window) {
    let bekle = null;
    new MutationObserver(() => {
      clearTimeout(bekle);
      bekle = setTimeout(rozetNoktasiniGuncelle, 120);
    }).observe(m, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["style", "hidden", "class"] });
  }

  // Rol değişirse (çıkış → yönetim hesabıyla giriş) açık kalmasın
  new MutationObserver(() => {
    if (ogretmenModu()) return;
    if (acikMi) durumuYaz(false);
    menu()?.removeAttribute("aria-hidden");
  })
    .observe(govde(), { attributes: true, attributeFilter: ["class"] });

  window.ogretmenMenu = { ac, kapat, acKapa };
}

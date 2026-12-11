// ═══════════════════════════════════════════════════════════════
// EGP · EBEVEYN GELİŞTİRME PROGRAMI — Portal ve ZEKY ORTAK bileşeni
// Bu dosya iki depoda BİREBİR aynıdır (3mrahbay/portal: js/egp/,
// 3mrahbay/zeky-app: www/js/egp/). Birinde değişirse diğerine kopyalayın.
//
// Yalnız HTML üretir ve tıklamaları yakalar; Firestore'a kendisi dokunmaz.
// Veriyi (Kitap Kulübü kitapları, takvimdeki eğitim/seminerler, özellik
// bayrakları) her platform kendi okuma katmanıyla verir.
//
// Bölümler (11 Ara 2026 kararı): Kitap Kulübü ve Eğitimler & Seminerler açık;
// Ayın önerileri, Blog yazıları ve Podcast içerik eklenene kadar bulanık ve
// "Yakında" etiketiyle görünür. Açmak için config/ozellikBayraklari:
//   egp (tüm program), egpAyinOnerileri, egpBlog, egpPodcast,
//   egpKitapKulubu, egpEgitimler  → true/false
// Uydurma (örnek) içerik gösterilmez: kapalı bölümlerde yalnız boş kalıp var.
// ═══════════════════════════════════════════════════════════════

export const EGP_VARSAYILAN = Object.freeze({
  egp: true,
  egpAyinOnerileri: false,
  egpBlog: false,
  egpPodcast: false,
  egpKitapKulubu: true,
  egpEgitimler: true
});

export function egpAyarlari(bayraklar = {}) {
  const sonuc = {};
  for (const [k, v] of Object.entries(EGP_VARSAYILAN))
    sonuc[k] = typeof bayraklar?.[k] === "boolean" ? bayraklar[k] : v;
  return sonuc;
}

const esc = (t) => String(t == null ? "" : t)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const svg = (d, b = 18, ek = "") =>
  `<svg width="${b}" height="${b}" viewBox="0 0 24 24" aria-hidden="true" ${ek}>${d}</svg>`;
const IKON = {
  sag: '<path d="m9 6 6 6-6 6"/>',
  sol: '<path d="m15 6-6 6 6 6"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  kitap: '<path d="M4 19.5V5a2 2 0 0 1 2-2h13v16H6.5A2.5 2.5 0 0 0 4 21.5"/><path d="M8 7h7"/>',
  kalem: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  kulaklik: '<path d="M3 14v-2a9 9 0 0 1 18 0v2"/><rect x="3" y="14" width="5" height="7" rx="2"/><rect x="16" y="14" width="5" height="7" rx="2"/>',
  kep: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5"/>',
  yildiz: '<path d="m12 3 2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z"/>',
  takvim: '<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M8 2v4M16 2v4M3 10h18"/>',
  kilit: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'
};

const AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const AY_KISA = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];

// İstanbul takvimiyle "YYYY-AA-GG"
export function egpGun(t) {
  const d = t instanceof Date ? t : new Date(t);
  if (Number.isNaN(+d)) return "";
  return new Intl.DateTimeFormat("en-CA", {timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit"}).format(d);
}
const gunEtiket = (g) => g ? `${+g.slice(8, 10)} ${AY_KISA[+g.slice(5, 7) - 1]}` : "";

// ── Küçültme tercihi (cihazda, kullanıcıya göre) ──
const tercihAnahtari = (uid) => `egp:kucuk:${uid || "anon"}`;
export function egpKucukMu(uid) {
  try { return localStorage.getItem(tercihAnahtari(uid)) === "1"; } catch { return false; }
}
export function egpKucukKaydet(uid, kucuk) {
  try { localStorage.setItem(tercihAnahtari(uid), kucuk ? "1" : "0"); } catch {}
}

// ── Ana sayfa kartı ──
export function egpKartHtml({logo = "img/egp-logo.webp", kucuk = false} = {}) {
  return `<section class="egp-kart${kucuk ? " kucuk" : ""}" data-egp-kart aria-label="Ebeveyn Geliştirme Programı">
    <button type="button" class="egp-kucult" data-egp-kucult aria-label="Kartı küçült">${svg(IKON.x, 15, 'stroke-width="2.5"')}</button>
    <div class="egp-ust" data-egp-ac role="button" tabindex="0">
      <img src="${esc(logo)}" width="64" height="100" alt="EGP logosu">
      <div class="egp-baslik"><small>EGP · AİLE İÇİN</small><h2>Ebeveyn Geliştirme Programı</h2></div>
      <span class="egp-ok">${svg(IKON.sag, 20, 'stroke-width="2.5"')}</span>
    </div>
    <p>Kitap Kulübü buluşmaları, uzman yazıları, podcast bölümleri ve aile eğitimleri tek yerde.</p>
    <button type="button" class="egp-giris" data-egp-ac>Programa Giriş ${svg(IKON.sag, 18, 'stroke-width="2.5"')}</button>
  </section>`;
}

// ── Takvimden eğitim / seminer seçimi ──
const duz = (t) => String(t || "").toLocaleLowerCase("tr-TR").trim();
export function egpEgitimMi(e) {
  if (!e || e.kaynak === "kitapKulubu") return false;
  const tur = duz(e.kategori || e.tip);
  if (["egitim", "eğitim", "seminer"].includes(tur)) return true;
  const baslik = duz(e.baslik);
  if (/öğretim|ogretim/.test(baslik)) return false;   // "eğitim-öğretim yılı" gibi takvim bilgileri
  return /semine|eğitim|egitim|atölye|atolye|söyleşi|soylesi|konferans|webinar/.test(baslik);
}
export function egpEgitimleriSec(liste = [], simdi = new Date()) {
  const bugun = egpGun(simdi);
  const egitimler = liste.filter(egpEgitimMi).filter((e) => /^\d{4}-\d{2}-\d{2}$/.test(e.tarih || ""));
  const sira = (e) => `${e.tarih}${e.baslangicSaat || "00:00"}`;
  return {
    yaklasan: egitimler.filter((e) => e.tarih >= bugun).sort((a, b) => sira(a).localeCompare(sira(b))),
    gecmis: egitimler.filter((e) => e.tarih < bugun).sort((a, b) => sira(b).localeCompare(sira(a))).slice(0, 3)
  };
}

// ── Kitap Kulübü kitapları: sıradaki → en yeni geçmiş ──
export function egpKitaplariSirala(kitaplar = [], simdi = new Date()) {
  const ms = +simdi;
  const z = (k) => { const t = Date.parse(k.date); return Number.isNaN(t) ? 0 : t; };
  const gelecek = kitaplar.filter((k) => z(k) >= ms - 3 * 3600e3).sort((a, b) => z(a) - z(b));
  const gecmis = kitaplar.filter((k) => z(k) < ms - 3 * 3600e3).sort((a, b) => z(b) - z(a));
  return [...gelecek.map((k) => ({...k, etiket: "Sıradaki buluşma"})),
    ...gecmis.map((k, i) => ({...k, etiket: i === 0 && !gelecek.length ? "Son buluşma" : "Geçmiş buluşma"}))].slice(0, 8);
}

const KITAP_RENK = ["#4A7C59", "#B07A4F", "#5B7DB1", "#9A6BAF", "#C0843D", "#3F7F7A"];

function bolumBaslik(baslik, {sag = "", hedef = ""} = {}) {
  const link = hedef ? `<button type="button" class="egp-tumu" data-egp-tumu="${esc(hedef)}">Tümünü gör ${svg(IKON.sag, 14, 'stroke-width="2.5"')}</button>`
    : sag ? `<span class="egp-sag">${esc(sag)}</span>` : "";
  return `<div class="egp-bh"><h3>${esc(baslik)}</h3>${link}</div>`;
}

function yakindaBolum(baslik, aciklama, tur) {
  const kalip = tur === "oneri"
    ? `<div class="egp-satir">${[0, 1, 2, 3].map(() => `<div class="egp-oneri-kalip"></div>`).join("")}</div>`
    : `<div class="egp-satir">${[0, 1, 2, 3, 4, 5].map(() => `<div class="egp-c-kalip"><i></i><b></b><b class="k"></b></div>`).join("")}</div>`;
  return `<section class="egp-bolum yakinda" aria-label="${esc(baslik)} — yakında">
    ${bolumBaslik(baslik)}
    <div class="egp-yakinda-kap">${kalip}
      <div class="egp-yakinda-not"><span class="egp-yakinda-rozet">Yakında</span><small>${esc(aciklama)}</small></div>
    </div>
  </section>`;
}

function kitapBolumu(kitap) {
  if (kitap?.yukleniyor) return `<section class="egp-bolum">${bolumBaslik("Kitap Kulübü")}<div class="egp-satir">${[0, 1, 2].map(() => `<div class="egp-c-kalip yukleniyor"><i></i><b></b><b class="k"></b></div>`).join("")}</div></section>`;
  if (!kitap?.erisim) {
    return `<section class="egp-bolum">${bolumBaslik("Kitap Kulübü")}
      <div class="egp-bilgi">${svg(IKON.kitap, 22)}<div><b>Annelere özel aylık kitap buluşmaları</b><small>Her ay bir kitabı birlikte okuyup çay eşliğinde konuşuyoruz. Katılmak için okul yönetimiyle iletişime geçebilirsiniz.</small></div></div>
    </section>`;
  }
  const liste = egpKitaplariSirala(kitap.kitaplar || []);
  const kartlar = liste.length ? liste.map((k, i) => `<button type="button" class="egp-c" data-egp-kitap="${esc(k.id || "")}">
      <span class="egp-c-kapak egp-kitap-kapak"><span class="egp-kitap" style="background:${KITAP_RENK[i % KITAP_RENK.length]}">${esc(k.title || "Kitap")}</span></span>
      <b>${esc(k.title || "Kitap")}</b><small>${esc(k.etiket)}${egpGun(k.date) ? " · " + esc(gunEtiket(egpGun(k.date))) : ""}</small>
    </button>`).join("")
    : `<div class="egp-bilgi">${svg(IKON.kitap, 22)}<div><b>Yeni buluşma yakında duyurulacak</b><small>Kulüp alanından duyuruları takip edebilirsiniz.</small></div></div>`;
  return `<section class="egp-bolum">${bolumBaslik("Kitap Kulübü", {hedef: "kitapKulubu"})}<div class="egp-satir">${kartlar}</div></section>`;
}

const EGITIM_RENK = ["#B8D4E8", "#F9E5A0", "#C5E1B5", "#F4C2C2", "#D4C4E8"];
function egitimKart(e, i, gecmis) {
  const g = e.tarih;
  const alt = [gunEtiket(g), e.baslangicSaat || "", e.konum || ""].filter(Boolean).join(" · ");
  return `<button type="button" class="egp-c${gecmis ? " gecmis" : ""}" data-egp-etkinlik="${esc(e.id || "")}">
    <span class="egp-c-kapak" style="--c:${EGITIM_RENK[i % EGITIM_RENK.length]}"><span class="egp-tarih"><b>${+g.slice(8, 10)}</b>${AY_KISA[+g.slice(5, 7) - 1]}</span>${gecmis ? '<span class="egp-etiket">Geçmiş</span>' : ""}</span>
    <b>${esc(e.baslik || "Eğitim")}</b><small>${esc(alt)}</small>
  </button>`;
}
function egitimBolumu(egitim) {
  if (egitim?.yukleniyor) return `<section class="egp-bolum">${bolumBaslik("Eğitimler ve seminerler")}<div class="egp-satir">${[0, 1, 2].map(() => `<div class="egp-c-kalip yukleniyor"><i></i><b></b><b class="k"></b></div>`).join("")}</div></section>`;
  if (egitim?.hata) return `<section class="egp-bolum">${bolumBaslik("Eğitimler ve seminerler")}<div class="egp-bilgi">${svg(IKON.takvim, 22)}<div><b>Eğitimler yüklenemedi</b><small>Bağlantınızı kontrol edip sayfayı yenileyin.</small></div></div></section>`;
  const {yaklasan = [], gecmis = []} = egitim || {};
  const kartlar = [...yaklasan.map((e, i) => egitimKart(e, i, false)), ...gecmis.map((e, i) => egitimKart(e, i + yaklasan.length, true))].join("");
  const bos = yaklasan.length ? "" : `<div class="egp-bilgi">${svg(IKON.kep, 22)}<div><b>Planlanmış eğitim veya seminer yok</b><small>Okulun aile eğitimleri ve seminerleri planlandığında burada görünecek.</small></div></div>`;
  return `<section class="egp-bolum">${bolumBaslik("Eğitimler ve seminerler", {hedef: "egitimler"})}${bos}${kartlar ? `<div class="egp-satir">${kartlar}</div>` : ""}</section>`;
}

// ── EGP ekranı ──
// veri: {ayar, kitap:{erisim, kitaplar, yukleniyor}, egitim:{yaklasan, gecmis, hata, yukleniyor}, geri:bool, baslik:bool}
export function egpSayfaHtml({ayar = egpAyarlari(), kitap = {yukleniyor: true}, egitim = {yukleniyor: true}, geri = true, baslik = true, simdi = new Date()} = {}) {
  const ay = AYLAR[+egpGun(simdi).slice(5, 7) - 1] || "";
  const oneri = ayar.egpAyinOnerileri
    ? `<section class="egp-bolum">${bolumBaslik("Ayın önerileri", {sag: ay})}<div class="egp-bilgi">${svg(IKON.yildiz, 22)}<div><b>Bu ayın önerileri hazırlanıyor</b></div></div></section>`
    : yakindaBolum("Ayın önerileri", "Her ay seçtiğimiz yazı, podcast ve eğitimler burada olacak.", "oneri");
  return `<div class="egp-sayfa">
    ${baslik ? `<header class="egp-sh">${geri ? `<button type="button" class="egp-geri" data-egp-geri aria-label="Geri">${svg(IKON.sol, 20, 'stroke-width="2.5"')}</button>` : ""}
      <div><small>EGP</small><b>Ebeveyn Geliştirme Programı</b></div></header>` : ""}
    ${oneri}
    ${ayar.egpKitapKulubu ? kitapBolumu(kitap) : yakindaBolum("Kitap Kulübü", "Kitap buluşmaları burada olacak.", "c")}
    ${ayar.egpBlog ? "" : yakindaBolum("Blog yazıları", "Uzman yazıları eklendiğinde burada okuyabileceksiniz.", "c")}
    ${ayar.egpPodcast ? "" : yakindaBolum("Podcast", "Podcast bölümleri eklendiğinde burada dinleyebileceksiniz.", "c")}
    ${ayar.egpEgitimler ? egitimBolumu(egitim) : yakindaBolum("Eğitimler ve seminerler", "Aile eğitimleri burada olacak.", "c")}
  </div>`;
}

// ── Tıklamalar: tek dinleyici, platform kendi yönlendirmesini verir ──
// yap: {ac(), geri(), kitapKulubu(id), etkinlik(id), egitimler(), kucult(bool)}
export function egpBagla(kok, yap = {}) {
  if (!kok || kok.__egpBagli) return;
  kok.__egpBagli = true;
  const calistir = (hedef, olay) => {
    const kart = hedef.closest("[data-egp-kart]");
    if (hedef.closest("[data-egp-kucult]") && kart) {
      olay.stopPropagation();
      kart.classList.add("kucuk"); yap.kucult?.(true); return true;
    }
    if (hedef.closest("[data-egp-ac]")) {
      if (kart?.classList.contains("kucuk") && hedef.closest(".egp-ust")) {
        kart.classList.remove("kucuk"); yap.kucult?.(false); return true;
      }
      yap.ac?.(); return true;
    }
    if (hedef.closest("[data-egp-geri]")) { yap.geri?.(); return true; }
    const kitapEl = hedef.closest("[data-egp-kitap]");
    if (kitapEl) { yap.kitapKulubu?.(kitapEl.dataset.egpKitap); return true; }
    const etk = hedef.closest("[data-egp-etkinlik]");
    if (etk) { yap.etkinlik?.(etk.dataset.egpEtkinlik); return true; }
    const tumu = hedef.closest("[data-egp-tumu]");
    if (tumu) { tumu.dataset.egpTumu === "kitapKulubu" ? yap.kitapKulubu?.("") : yap.egitimler?.(); return true; }
    return false;
  };
  kok.addEventListener("click", (olay) => { calistir(olay.target, olay); });
  kok.addEventListener("keydown", (olay) => {
    if ((olay.key === "Enter" || olay.key === " ") && olay.target.matches?.("[data-egp-ac][role=button]")) {
      olay.preventDefault(); calistir(olay.target, olay);
    }
  });
}

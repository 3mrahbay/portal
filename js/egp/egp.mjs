// ═══════════════════════════════════════════════════════════════
// EGP · EBEVEYN GELİŞTİRME PROGRAMI — Portal ve ZEKY ORTAK bileşeni
// Bu dosya iki depoda BİREBİR aynıdır (3mrahbay/portal: js/egp/,
// 3mrahbay/zeky-app: www/js/egp/). Birinde değişirse diğerine kopyalayın.
//
// Yalnız HTML üretir ve tıklamaları yakalar; Firestore'a kendisi dokunmaz.
// Veriyi her platform kendi okuma katmanıyla verir:
//   • Kitap Kulübü: kitapKulubu kayıtları. Kapak görseli etkinlikler sitesinde
//     aynı güne girilen buluşma etkinliğinin "Kitap kapağı" alanından gelir
//     (kitapKapagi); yoksa başlık ve yazarla kapak çizilir.
//   • Eğitimler ve etkinlikler: etkinlikler.bircicekkoleji.com'un yazdığı
//     "etkinlikler" kayıtları (title, date, type, images…; status "published").
//     Tek veri girişi sitededir; "Kayıt ol" sitedeki etkinliği açar.
//
//   • Blog yazıları ve Podcast: beş sitenin (Montessori Okulu, Evde Montessori,
//     Tuzla Kreş, Tuzla Anaokulu, Tuzla Orman Okulu) /egp.json akışı; her site
//     yalnız yayındaki yazılarını ve podcast bölümlerini yazar (egpIcerikleriYukle).
//     Ayın önerileri bu akıştan ve etkinliklerden o ayın içerikleriyle dolar.
//
// Ekranlar (gorunum): "ana" (EGP), "kitaplar" (Kitaplarımız),
// "etkinlikler" (Eğitimler ve etkinlikler · Tümünü gör),
// "yazilar" (Blog yazıları · Tümünü gör), "podcast" (Podcast · Tümünü gör).
//
// Bölümler (11–13 Ara 2026 kararı; 17 Ara: Blog, Podcast, Ayın önerileri canlı akışa bağlandı): Kitap Kulübü ve Eğitimler & etkinlikler açık;
// Ayın önerileri, Blog yazıları ve Podcast içerik eklenene kadar başlığı ve
// resimsiz boş kutularıyla görünür (bulanık değil); dokununca "Yakında yayında"
// penceresi açılır. Yayına girince her içerik kendi görseliyle gösterilmeli. Açmak için config/ozellikBayraklari:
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

export const EGP_ETKINLIK_SITESI = "https://etkinlikler.bircicekkoleji.com/";
export const egpKayitAdresi = (id) => `${EGP_ETKINLIK_SITESI}?etkinlik=${encodeURIComponent(String(id || ""))}`;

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
  kep: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5"/>',
  yildiz: '<path d="m12 3 2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z"/>',
  takvim: '<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M8 2v4M16 2v4M3 10h18"/>',
  kulaklik: '<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1v-6h3zM3 19a2 2 0 0 0 2 2h1v-6H3z"/>',
  oynat: '<path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/>'
};
const ok = (b = 14) => svg(IKON.sag, b, 'stroke-width="2.5"');

const AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const AY_KISA = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
const GUNLER = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];

// İstanbul takvimiyle "YYYY-AA-GG"
export function egpGun(t) {
  const d = t instanceof Date ? t : new Date(t);
  if (Number.isNaN(+d)) return "";
  return new Intl.DateTimeFormat("en-CA", {timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit"}).format(d);
}
function egpSaat(t) {
  const d = new Date(t);
  if (Number.isNaN(+d)) return "";
  return new Intl.DateTimeFormat("tr-TR", {timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit"}).format(d).replace(":", ".");
}
const gunGecerli = (g) => /^\d{4}-\d{2}-\d{2}$/.test(g || "");
const gunKisa = (g) => gunGecerli(g) ? `${+g.slice(8, 10)} ${AY_KISA[+g.slice(5, 7) - 1]}` : "";
const gunUzun = (g) => gunGecerli(g) ? `${+g.slice(8, 10)} ${AYLAR[+g.slice(5, 7) - 1]}` : "";
const haftaGunu = (g) => gunGecerli(g) ? GUNLER[new Date(`${g}T12:00:00Z`).getUTCDay()] : "";
const saatYaz = (s) => /^\d{1,2}:\d{2}$/.test(s || "") ? s.replace(":", ".") : "";

// Yalnız güvenli görsel kaynakları (https veya yönetimde üretilen JPEG verisi)
const gorselGuvenli = (u) => typeof u === "string"
  && (/^https:\/\/[^\s"'<>]+$/.test(u) || /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(u));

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

// ═══ ETKİNLİKLER (etkinlikler.bircicekkoleji.com) ═══
export const EGP_ETKINLIK_TURLERI = Object.freeze({
  egitim: {ad: "Eğitim", ikon: "🎓", renk: "#1565c0", zemin: "#B8D4E8"},
  seminer: {ad: "Seminer", ikon: "📚", renk: "#37474f", zemin: "#D4C4E8"},
  atolye: {ad: "Atölye", ikon: "🪵", renk: "#8d5524", zemin: "#F9E5A0"},
  gezi: {ad: "Gezi", ikon: "🌲", renk: "#2c4a86", zemin: "#C5E1B5"},
  senlik: {ad: "Şenlik", ikon: "🎉", renk: "#c2185b", zemin: "#F4C2C2"}
});
const TUR_SIRASI = ["egitim", "seminer", "atolye", "gezi", "senlik"];
// Sitedeki katılımcı türleri (etkinlik-turleri.js ile aynı anahtarlar)
const KATILIMCI = {aile: "Ailece", anneCocuk: "Anne + çocuk", babaCocuk: "Baba + çocuk", anneler: "Annelere özel", babalar: "Babalara özel", ebeveynler: "Ebeveynlere özel"};

// Sitenin kaydını EGP'nin kullandığı biçime çevirir; yayında olmayan ya da
// sitenin kaydı olmayan (portal takvimi: baslik/tarih) kayıtlar için null.
export function egpEtkinlikDuzenle(k = {}, id = "") {
  if (!k || k.status !== "published" || typeof k.title !== "string" || !k.title.trim()) return null;
  // Öğrenci etkinlikleri (okul gezisi) aile programına girmez; veli onayı ayrı kartta alınır.
  if (k.katilimciTuru === "ogrenciler") return null;
  const tarih = String(k.date || "").slice(0, 10);
  if (!gunGecerli(tarih)) return null;
  const kapasite = Number(k.capacity) > 0 ? Math.floor(Number(k.capacity)) : 0;
  const dolu = Math.max(0, Math.floor(Number(k.filledSpots) || 0));
  const a = k.kapakAyar || {};
  const sinir = (v, alt, ust, vs) => Math.min(ust, Math.max(alt, Number.isFinite(+v) ? +v : vs));
  const katilimciTuru = KATILIMCI[k.katilimciTuru] ? k.katilimciTuru : (k.sadeceYetiskin === true ? "ebeveynler" : "aile");
  return {
    id: String(k.id || id || ""),
    baslik: k.title.trim(),
    tarih,
    saat: saatYaz(k.startTime),
    bitis: saatYaz(k.endTime),
    tur: EGP_ETKINLIK_TURLERI[k.type] ? k.type : "atolye",
    katilimci: KATILIMCI[katilimciTuru],
    gorsel: gorselGuvenli(k.images?.[0]) ? k.images[0] : "",
    kitapKapagi: gorselGuvenli(k.kitapKapagi) ? k.kitapKapagi : "",
    kapak: {mod: a.mod === "sigdir" ? "sigdir" : "kirp", x: sinir(a.x, 0, 100, 50), y: sinir(a.y, 0, 100, 50), yakinlik: sinir(a.yakinlik, 1, 3, 1)},
    konum: String(k.location || "").split(",")[0].trim(),
    kisa: String(k.shortDesc || "").trim(),
    kapasite,
    kalan: kapasite ? Math.max(0, kapasite - dolu) : null,
    ucret: k.isFree === false && Number(k.fee) > 0 ? Number(k.fee) : 0,
    okulaOzel: (k.audience || "bircicekli") !== "public"
  };
}

// {yaklasan (yakın önce, bugün dahil), gecmis (yeni önce), turler (listede olanlar)}
export function egpEtkinlikleriSec(liste = [], simdi = new Date(), tur = "tumu") {
  const bugun = egpGun(simdi);
  const tum = liste.filter(Boolean);
  const turler = TUR_SIRASI.filter((t) => tum.some((e) => e.tur === t));
  const secili = tur && tur !== "tumu" ? tum.filter((e) => e.tur === tur) : tum;
  const sira = (e) => `${e.tarih}${e.saat || "00.00"}`;
  return {
    yaklasan: secili.filter((e) => e.tarih >= bugun).sort((a, b) => sira(a).localeCompare(sira(b))),
    gecmis: secili.filter((e) => e.tarih < bugun).sort((a, b) => sira(b).localeCompare(sira(a))),
    turler
  };
}

function kontenjanYazi(e) {
  if (e.kalan == null) return "";
  if (e.kalan <= 0) return "Kontenjan dolu";
  return e.kalan <= 5 ? `${e.kalan} yer kaldı` : `${e.kalan} kişilik yer var`;
}

function etkinlikGorsel(e) {
  const t = EGP_ETKINLIK_TURLERI[e.tur];
  if (!e.gorsel) return `<span class="egp-gorsel bos" style="--c:${t.zemin}" aria-hidden="true">${t.ikon}</span>`;
  const src = esc(e.gorsel);
  if (e.kapak.mod === "sigdir")
    return `<span class="egp-gorsel"><img class="arka" src="${src}" alt="" aria-hidden="true" loading="lazy"><img class="sigdir" src="${src}" alt="" loading="lazy"></span>`;
  const konum = `${e.kapak.x}% ${e.kapak.y}%`;
  const olcek = e.kapak.yakinlik > 1 ? `;transform:scale(${e.kapak.yakinlik});transform-origin:${konum}` : "";
  return `<span class="egp-gorsel"><img src="${src}" alt="" loading="lazy" style="object-position:${konum}${olcek}"></span>`;
}
const turRozet = (e, uzun) => {
  const t = EGP_ETKINLIK_TURLERI[e.tur];
  return `<span class="egp-rozet" style="color:${t.renk}">${t.ikon} ${esc(t.ad)}${uzun && e.katilimci ? " · " + esc(e.katilimci) : ""}</span>`;
};

// Ana ekrandaki yatay kart
function etkinlikKart(e, gecmis) {
  const alt = [gunKisa(e.tarih), gecmis ? "Tamamlandı" : (kontenjanYazi(e) || e.saat)].filter(Boolean).join(" · ");
  return `<button type="button" class="egp-ec${gecmis ? " gecmis" : ""}" data-egp-etkinlik="${esc(e.id)}" aria-label="${esc(e.baslik)} — etkinlik sayfasında aç">
    <span class="egp-ec-gorsel">${etkinlikGorsel(e)}${turRozet(e, false)}</span>
    <span class="egp-ec-yazi"><b>${esc(e.baslik)}</b><small>${esc(alt)}</small></span>
  </button>`;
}

// Tümünü gör listesindeki büyük kart
function etkinlikBuyukKart(e, gecmis) {
  const alt = [haftaGunu(e.tarih) + (e.saat ? " " + e.saat : ""), e.konum, e.ucret ? `${e.ucret} ₺` : ""].filter(Boolean).join(" · ");
  const kont = gecmis ? "Tamamlandı" : kontenjanYazi(e);
  const dolu = !gecmis && e.kalan === 0;
  const dugme = gecmis ? "" : `<span class="egp-kb">${dolu ? "İncele" : "Kayıt ol"} ${ok(13)}</span>`;
  return `<button type="button" class="egp-ev${gecmis ? " gecmis" : ""}" data-egp-etkinlik="${esc(e.id)}" aria-label="${esc(e.baslik)} — ${gecmis ? "etkinlik sayfasında aç" : dolu ? "kontenjan dolu, etkinlik sayfasında aç" : "kayıt için etkinlik sayfasını aç"}">
    <span class="egp-ev-gorsel">${etkinlikGorsel(e)}${turRozet(e, true)}<span class="egp-gun"><b>${+e.tarih.slice(8, 10)}</b>${AY_KISA[+e.tarih.slice(5, 7) - 1]}</span></span>
    <span class="egp-ev-yazi"><b>${esc(e.baslik)}</b><small>${esc(alt)}</small>
      <span class="egp-ev-alt"><span class="egp-kont${dolu ? " dolu" : ""}">${esc(kont)}</span>${dugme}</span></span>
  </button>`;
}

// ═══ KİTAP KULÜBÜ ═══
// Sıradaki (gelecek, yakın önce) → geçmiş (yeni önce). Buluşma 3 saat sürer sayılır.
export function egpKitaplariSirala(kitaplar = [], simdi = new Date()) {
  const ms = +simdi;
  const z = (k) => { const t = Date.parse(k.date); return Number.isNaN(t) ? 0 : t; };
  const gelecek = kitaplar.filter((k) => z(k) >= ms - 3 * 3600e3).sort((a, b) => z(a) - z(b));
  const gecmis = kitaplar.filter((k) => z(k) < ms - 3 * 3600e3).sort((a, b) => z(b) - z(a));
  return [...gelecek.map((k) => ({...k, sirada: true, etiket: "Sıradaki buluşma"})),
    ...gecmis.map((k, i) => ({...k, sirada: false, etiket: i === 0 && !gelecek.length ? "Son buluşma" : "Geçmiş buluşma"}))];
}

// Kitaba, aynı gün (İstanbul) yapılan ve kitap kapağı yüklenmiş etkinliğin kapağını
// verir. Aynı gün birden çok varsa başlığında kitabın adı geçen seçilir.
export function egpKitapKapaklariEsle(kitaplar = [], etkinlikler = []) {
  const kapakli = (etkinlikler || []).filter((e) => e?.kitapKapagi);
  if (!kapakli.length) return kitaplar;
  const duz = (t) => String(t || "").toLocaleLowerCase("tr-TR").trim();
  return kitaplar.map((k) => {
    if (k.kapak) return k;
    const gun = egpGun(k.date);
    const ayni = kapakli.filter((e) => e.tarih === gun);
    const e = ayni.find((x) => duz(k.title) && duz(x.baslik).includes(duz(k.title))) || ayni[0];
    return e ? {...k, kapak: e.kitapKapagi} : k;
  });
}

const KITAP_RENK = [["#7b5a8c", "#4b3463"], ["#4A7C59", "#2D5E3E"], ["#c0843d", "#8d5a24"], ["#5B7DB1", "#36507e"], ["#3F7F7A", "#255450"], ["#B07A4F", "#7a5232"]];
function renkSec(metin = "") {
  let h = 2166136261;
  for (const c of String(metin)) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0;
  return KITAP_RENK[h % KITAP_RENK.length];
}
// Kitap kapağı mockup'ı: yüklenen kapak görseli kitap biçiminde (sırt gölgesi,
// sayfa kenarı, parlama); görsel yoksa başlık ve yazarla çizilmiş kapak.
export function egpKitapKapagi(k = {}, boyut = "") {
  const sinif = `egp-kapak${boyut ? " " + boyut : ""}`;
  if (gorselGuvenli(k.kapak))
    return `<span class="${sinif}"><img src="${esc(k.kapak)}" alt="${esc(k.title || "Kitap")} kapağı" loading="lazy"></span>`;
  const [r1, r2] = renkSec(k.title || k.id);
  return `<span class="${sinif} cizim" style="background:linear-gradient(160deg,${r1},${r2})"><b>${esc(k.title || "Kitap")}</b><small>${esc(k.authors || "")}</small></span>`;
}

function kitapKart(k) {
  const g = egpGun(k.date);
  const alt = k.sirada ? `Sıradaki · ${gunKisa(g)}` : gunKisa(g);
  return `<button type="button" class="egp-kc" data-egp-kitap="${esc(k.id || "")}">
    ${egpKitapKapagi(k)}<b>${esc(k.title || "Kitap")}</b><small>${esc(alt)}</small>
  </button>`;
}

// ═══ ORTAK PARÇALAR ═══
function bolumBaslik(baslik, {sag = "", hedef = ""} = {}) {
  const link = hedef ? `<button type="button" class="egp-tumu" data-egp-tumu="${esc(hedef)}">Tümünü gör ${ok()}</button>`
    : sag ? `<span class="egp-sag">${esc(sag)}</span>` : "";
  return `<div class="egp-bh"><h3>${esc(baslik)}</h3>${link}</div>`;
}
const bilgi = (ikon, baslik, aciklama = "") =>
  `<div class="egp-bilgi">${svg(ikon, 22)}<div><b>${esc(baslik)}</b>${aciklama ? `<small>${esc(aciklama)}</small>` : ""}</div></div>`;
const kalipSatir = (n, sinif = "") => `<div class="egp-satir">${Array.from({length: n}, () => `<div class="egp-c-kalip${sinif}"><i></i><b></b><b class="k"></b></div>`).join("")}</div>`;

// Henüz yayında olmayan bölüm: başlığı ve resimsiz boş kutuları görünür (bulanık değil).
// Kutuya dokununca "Yakında yayında" penceresi açılır. Bölüm açılınca (bayrak true)
// her içerik kendi görseliyle gösterilir; boş kutu yalnız bu bekleme dönemi içindir.
// Yayına girmeyen bölümlerin renkli kartları (görselsiz). Her kartın içinde ne
// geleceği yazar; dokununca "Yakında yayında" penceresi açılır. Bölüm yayına
// girince kartlar her içeriğin kendi görseliyle gösterilir.
const YAKINDA_RENK = ["#F9E5A0", "#C5E1B5", "#B8D4E8", "#F4C2C2", "#D4C4E8", "#FFD9B3"];
function yakindaBolum(baslik, aciklama, tur, kartlar = []) {
  const kutu = (k, i) => `<button type="button" class="egp-bos ${tur}" style="--c:${YAKINDA_RENK[(i + (tur === "podcast" ? 2 : tur === "oneri" ? 4 : 0)) % YAKINDA_RENK.length]}" data-egp-yakinda="${esc(baslik)}" data-egp-yakinda-not="${esc(aciklama)}"${k.yazi ? ` data-egp-yakinda-yazi="${esc(k.baslik)}"` : ""} aria-label="${esc(k.baslik)} — yakında yayında">
    <span class="egp-bos-ust">${k.ikon ? `<i aria-hidden="true">${k.ikon}</i>` : ""}<small>${esc(k.ust)}</small></span>
    <strong>${esc(k.baslik)}</strong>
    ${k.alt ? `<em>${esc(k.alt)}</em>` : ""}
  </button>`;
  return `<section class="egp-bolum yakinda" aria-label="${esc(baslik)} — yakında">
    <div class="egp-bh"><h3>${esc(baslik)}</h3><span class="egp-yakinda-rozet">Yakında</span></div>
    <div class="egp-satir">${kartlar.map(kutu).join("")}</div>
  </section>`;
}
// Ayın önerileri: her ay seçilecek içerik türleri (başlıklar yönetim seçince gelir)
const oneriKartlari = (ay) => [
  {ikon: "📖", ust: `${ay} seçkisi`, baslik: "Ayın yazısı", alt: "Yakında"},
  {ikon: "🎧", ust: `${ay} seçkisi`, baslik: "Ayın podcast bölümü", alt: "Yakında"},
  {ikon: "🎓", ust: `${ay} seçkisi`, baslik: "Ayın eğitimi", alt: "Yakında"}
];
// Podcast: planlanan iki kanal (bölümler yayınlanınca kendi kapaklarıyla gelir)
const podcastKartlari = () => [1, 2].flatMap((n) => [
  {ikon: "🎙️", ust: "Montessori Okulu Podcast", baslik: `${n}. bölüm`, alt: "Yakında"},
  {ikon: "🎙️", ust: "Evde Montessori", baslik: `${n}. bölüm`, alt: "Yakında"}
]);
const SITE_IKON = {"bircicekkoleji.com": "🌼", "montessoriokulu.com": "🧩", "evdemontessori.com": "🏡"};
const yaziKartlari = (yazilar) => yazilar.length
  ? yazilar.map((y) => ({ikon: y.ikon || SITE_IKON[y.site] || "📝", ust: y.siteAd || y.site, baslik: y.baslik, yazi: true}))
  : Object.entries(SITE_IKON).map(([site, ikon]) => ({ikon, ust: site, baslik: "Veli rehberi yazıları", alt: "Yakında"}));

// Blog yazıları listesi (js/egp/egp-yazilar.json, scripts/egp-yazilar.mjs ile sitelerden toplanır).
// Yalnız https bağlantılı ve başlığı olan kayıtlar; bölüm yayına girene kadar görsel gösterilmez.
export function egpYazilariSec(veri, n = 8) {
  const liste = Array.isArray(veri) ? veri : veri?.yazilar;
  return (Array.isArray(liste) ? liste : [])
    .filter((y) => y && typeof y.baslik === "string" && y.baslik.trim() && /^https:\/\//.test(y.url || ""))
    .slice(0, n)
    .map((y) => ({site: String(y.site || "").replace(/^www\./, ""), url: y.url, baslik: y.baslik.trim(), gorsel: gorselGuvenli(y.gorsel) ? y.gorsel : ""}));
}

// "Yakında yayında" penceresi (Portal ve ZEKY ortak). Tek pencere; arka plana veya
// Tamam'a dokununca, Esc ile kapanır.
export function egpYakindaGoster(baslik = "", aciklama = "", yazi = "") {
  if (typeof document === "undefined") return;
  document.querySelector(".egp-pencere-arka")?.remove();
  const arka = document.createElement("div");
  arka.className = "egp-pencere-arka";
  arka.innerHTML = `<div class="egp-pencere" role="dialog" aria-modal="true" aria-labelledby="egpPencereBaslik">
    <span class="egp-pencere-ikon" aria-hidden="true">${svg('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>', 26)}</span>
    <small>${esc(baslik)}</small>
    <h4 id="egpPencereBaslik">Yakında yayında!</h4>
    ${yazi ? `<p class="egp-pencere-yazi">“${esc(yazi)}”</p>` : ""}
    <p>${esc(aciklama)} Yayına girdiğinde bildirim alacaksınız.</p>
    <button type="button" class="egp-pencere-tamam">Tamam</button>
  </div>`;
  const kapat = () => { arka.remove(); document.removeEventListener("keydown", tus); };
  const tus = (o) => { if (o.key === "Escape") kapat(); };
  arka.addEventListener("click", (o) => { if (o.target === arka || o.target.closest(".egp-pencere-tamam")) kapat(); });
  document.addEventListener("keydown", tus);
  document.body.appendChild(arka);
  arka.querySelector(".egp-pencere-tamam").focus();
}

const KITAP_YOK = () => bilgi(IKON.kitap, "Annelere özel aylık kitap buluşmaları", "Her ay bir kitabı birlikte okuyup çay eşliğinde konuşuyoruz. Katılmak için okul yönetimiyle iletişime geçebilirsiniz.");

function kitapBolumu(kitap, simdi) {
  if (kitap?.yukleniyor) return `<section class="egp-bolum">${bolumBaslik("Kitap Kulübü")}${kalipSatir(3, " yukleniyor kitap")}</section>`;
  if (!kitap?.erisim) return `<section class="egp-bolum">${bolumBaslik("Kitap Kulübü")}${KITAP_YOK()}</section>`;
  const liste = egpKitaplariSirala(kitap.kitaplar || [], simdi).slice(0, 8);
  if (!liste.length) return `<section class="egp-bolum">${bolumBaslik("Kitap Kulübü")}${bilgi(IKON.kitap, "Yeni buluşma yakında duyurulacak", "Kulüp alanından duyuruları takip edebilirsiniz.")}</section>`;
  return `<section class="egp-bolum">${bolumBaslik("Kitap Kulübü", {hedef: "kitaplar"})}<div class="egp-satir">${liste.map(kitapKart).join("")}</div></section>`;
}

const ETKINLIK_BASLIK = "Eğitimler ve etkinlikler";
function etkinlikBolumu(etkinlik, simdi) {
  if (etkinlik?.yukleniyor) return `<section class="egp-bolum">${bolumBaslik(ETKINLIK_BASLIK)}${kalipSatir(2, " yukleniyor genis")}</section>`;
  if (etkinlik?.hata) return `<section class="egp-bolum">${bolumBaslik(ETKINLIK_BASLIK)}${bilgi(IKON.takvim, "Etkinlikler yüklenemedi", "Bağlantınızı kontrol edip sayfayı yenileyin.")}</section>`;
  const {yaklasan, gecmis} = egpEtkinlikleriSec(etkinlik?.liste || [], simdi);
  const kartlar = yaklasan.length ? yaklasan.slice(0, 8).map((e) => etkinlikKart(e, false)) : gecmis.slice(0, 3).map((e) => etkinlikKart(e, true));
  const bos = yaklasan.length ? "" : bilgi(IKON.kep, "Planlanmış eğitim veya etkinlik yok", "Okulun aile eğitimleri, seminerleri ve atölyeleri planlandığında burada görünecek.");
  const hedef = yaklasan.length || gecmis.length ? {hedef: "etkinlikler"} : {};
  return `<section class="egp-bolum">${bolumBaslik(ETKINLIK_BASLIK, hedef)}${bos}${kartlar.length ? `<div class="egp-satir">${kartlar.join("")}</div>` : ""}</section>`;
}

// ═══ TÜMÜNÜ GÖR · KİTAPLARIMIZ ═══
function kitaplarSayfasi(kitap, simdi) {
  if (kitap?.yukleniyor) return `<div class="egp-izgara">${Array.from({length: 4}, () => `<div class="egp-c-kalip yukleniyor kitap"><i></i><b></b><b class="k"></b></div>`).join("")}</div>`;
  if (!kitap?.erisim) return KITAP_YOK();
  const liste = egpKitaplariSirala(kitap.kitaplar || [], simdi);
  const [ilk, ...digerGelecek] = liste.filter((k) => k.sirada);
  const gecmis = liste.filter((k) => !k.sirada);
  let h = "";
  if (ilk) {
    const g = egpGun(ilk.date), saat = egpSaat(ilk.date);
    const meta = [ilk.place, ilk.leader].filter(Boolean).map(esc).join("<br>");
    h += `<h3 class="egp-ara">Sıradaki buluşma</h3>
      <article class="egp-sirada">
        ${egpKitapKapagi(ilk, "buyuk")}
        <div class="egp-sirada-yazi">
          <span class="egp-hap">${esc(gunUzun(g))}${saat ? " · " + esc(saat) : ""}</span>
          <b>${esc(ilk.title || "Kitap")}</b><small>${esc(ilk.authors || "")}</small>
          ${meta ? `<p>${meta}</p>` : ""}
          <button type="button" class="egp-okuma" data-egp-kitap="${esc(ilk.id || "")}">Okumaya geç ${ok(15)}</button>
        </div>
      </article>`;
  } else {
    h += bilgi(IKON.kitap, "Yeni buluşma yakında duyurulacak", "Kulüp alanından duyuruları takip edebilirsiniz.");
  }
  const izgara = (baslik, kitaplar) => kitaplar.length ? `<h3 class="egp-ara">${baslik}</h3><div class="egp-izgara">${kitaplar.map((k) => `<button type="button" class="egp-kc genis" data-egp-kitap="${esc(k.id || "")}">${egpKitapKapagi(k)}<b>${esc(k.title || "Kitap")}</b><small>${esc(gunUzun(egpGun(k.date)))}</small></button>`).join("")}</div>` : "";
  h += izgara("Sonraki okumalar", digerGelecek);
  h += izgara("Okuduklarımız", gecmis);
  return h;
}

// ═══ TÜMÜNÜ GÖR · EĞİTİMLER VE ETKİNLİKLER ═══
function etkinliklerSayfasi(etkinlik, filtre, simdi) {
  if (etkinlik?.yukleniyor) return `<div class="egp-c-kalip yukleniyor liste"><i></i><b></b><b class="k"></b></div>`;
  if (etkinlik?.hata) return bilgi(IKON.takvim, "Etkinlikler yüklenemedi", "Bağlantınızı kontrol edip sayfayı yenileyin.");
  const tum = egpEtkinlikleriSec(etkinlik?.liste || [], simdi);
  const tur = tum.turler.includes(filtre.tur) ? filtre.tur : "tumu";
  const donem = filtre.donem === "gecmis" ? "gecmis" : "yaklasan";
  const {yaklasan, gecmis} = egpEtkinlikleriSec(etkinlik?.liste || [], simdi, tur);
  const cip = (t, ad) => `<button type="button" class="egp-cip${tur === t ? " on" : ""}" data-egp-tur="${t}" aria-pressed="${tur === t}">${ad}</button>`;
  const cipler = tum.turler.length > 1 ? `<div class="egp-cipler" role="group" aria-label="Tür">${cip("tumu", "Tümü")}${tum.turler.map((t) => cip(t, `${EGP_ETKINLIK_TURLERI[t].ikon} ${EGP_ETKINLIK_TURLERI[t].ad}`)).join("")}</div>` : "";
  const seg = (d, ad, n) => `<button type="button" class="${donem === d ? "on" : ""}" data-egp-donem="${d}" aria-pressed="${donem === d}">${ad}${n ? ` <i>${n}</i>` : ""}</button>`;
  const liste = donem === "gecmis" ? gecmis : yaklasan;
  const bos = donem === "gecmis"
    ? bilgi(IKON.takvim, "Geçmiş etkinlik yok")
    : bilgi(IKON.kep, "Planlanmış etkinlik yok", "Yeni eğitim, seminer ve atölyeler duyurulduğunda burada görünecek.");
  return `${cipler}<div class="egp-seg" role="group" aria-label="Dönem">${seg("yaklasan", "Yaklaşan", yaklasan.length)}${seg("gecmis", "Geçmiş", 0)}</div>
    ${liste.length ? `<div class="egp-ev-liste">${liste.map((e) => etkinlikBuyukKart(e, donem === "gecmis")).join("")}</div>` : bos}
    <p class="egp-dipnot">Kayıtlar etkinlikler.bircicekkoleji.com üzerinden alınır.</p>`;
}

// ═══ YAZILAR VE PODCASTLER · beş sitenin /egp.json akışı ═══
// Her site yayındaki yazılarını ve podcast bölümlerini kendi /egp.json dosyasına
// yazar (yalnız yayınlanmış olanlar; CORS açık, 5 dk önbellek). Adresler kesin
// yazılır: yönlendirme CORS'u bozar.
export const EGP_KAYNAKLAR = Object.freeze([
  {site: "montessoriokulu.com", ad: "Montessori Okulu", ikon: "🧩", renk: "#F4C2C2", adres: "https://montessoriokulu.com/egp.json"},
  {site: "evdemontessori.com", ad: "Evde Montessori", ikon: "🏡", renk: "#C5E1B5", adres: "https://www.evdemontessori.com/egp.json"},
  {site: "tuzlakres.com.tr", ad: "Tuzla Kreş", ikon: "🧸", renk: "#F9E5A0", adres: "https://tuzlakres.com.tr/egp.json"},
  {site: "tuzlaanaokulu.com.tr", ad: "Tuzla Anaokulu", ikon: "🎨", renk: "#B8D4E8", adres: "https://tuzlaanaokulu.com.tr/egp.json"},
  {site: "tuzlaormanokulu.com", ad: "Tuzla Orman Okulu", ikon: "🌳", renk: "#D4C4E8", adres: "https://tuzlaormanokulu.com/egp.json"}
].map((k) => Object.freeze(k)));
const KAYNAK = Object.fromEntries(EGP_KAYNAKLAR.map((k) => [k.site, k]));
const httpsMi = (u) => typeof u === "string" && /^https:\/\/[^\s"'<>\\]+$/.test(u);
const metin = (t, n) => (typeof t === "string" ? t.replace(/\s+/g, " ").trim().slice(0, n) : "");
const sayi = (v) => (Number.isFinite(+v) && +v > 0 ? Math.round(+v) : 0);
const hostu = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };

// Bir /egp.json kaydını güvenli biçime getirir; uygun değilse null.
// Yazının adresi akışın geldiği sitede olmalı; podcastin sesi https olmalı.
export function egpIcerikDuzenle(k = {}, site = "") {
  const kaynak = KAYNAK[site];
  if (!kaynak || !k || typeof k !== "object") return null;
  const tur = k.tur === "podcast" ? "podcast" : k.tur === "yazi" ? "yazi" : "";
  const baslik = metin(k.baslik, 160);
  if (!tur || !baslik || !httpsMi(k.url) || hostu(k.url) !== site) return null;
  const ses = tur === "podcast" && httpsMi(k.ses_url) ? k.ses_url : "";
  if (tur === "podcast" && !ses) return null;
  const zaman = Date.parse(k.yayin || "");
  return {
    kod: metin(k.kod, 120) || k.url, tur, baslik, site, siteAd: kaynak.ad, ikon: kaynak.ikon, renk: kaynak.renk,
    ozet: metin(k.ozet, 280), kategori: metin(k.kategori, 60), yazar: metin(k.yazar, 80),
    yayin: Number.isFinite(zaman) ? zaman : 0, url: k.url, gorsel: httpsMi(k.gorsel) ? k.gorsel : "",
    okuma: sayi(k.okuma_dk), ses, sure: sayi(k.sure_sn), podcast: metin(k.podcast, 80)
  };
}

// Akışları birleştirir: yalnız yayın zamanı gelmiş olanlar, yeni önce, aynı adres bir kez.
// akislar: [{site, icerikler}] — site, akışın okunduğu kaynaktan verilir (dosyanın içinden değil).
export function egpIcerikleriBirlestir(akislar = [], simdi = new Date()) {
  const an = +simdi, gorulen = new Set(), liste = [];
  for (const a of Array.isArray(akislar) ? akislar : []) {
    for (const k of Array.isArray(a?.icerikler) ? a.icerikler : []) {
      const i = egpIcerikDuzenle(k, a.site);
      if (!i || i.yayin > an || gorulen.has(i.url)) continue;
      gorulen.add(i.url); liste.push(i);
    }
  }
  return liste.sort((x, y) => y.yayin - x.yayin);
}

const ONBELLEK = "egp:icerik:v1";
// Son okunan akışlar (cihazda). Sayfa açılınca önce bunlar gösterilir, sonra tazesi gelir.
export function egpIcerikOnbellek(depo = globalThis.localStorage, simdi = new Date()) {
  try {
    const v = JSON.parse(depo?.getItem(ONBELLEK) || "null");
    return Array.isArray(v?.akislar) && v.akislar.length ? {liste: egpIcerikleriBirlestir(v.akislar, simdi)} : null;
  } catch { return null; }
}

// Beş akışı aynı anda okur. Okunamayan sitenin yerine önbellekteki son hali kullanılır.
// Dönüş: {liste} veya hiçbiri okunamadıysa {liste: [], hata: true}
export async function egpIcerikleriYukle({getir = globalThis.fetch?.bind(globalThis), depo = globalThis.localStorage, sure = 8000, simdi} = {}) {
  let eski = [];
  try { eski = JSON.parse(depo?.getItem(ONBELLEK) || "null")?.akislar || []; } catch { eski = []; }
  const sonuclar = await Promise.all(EGP_KAYNAKLAR.map(async (k) => {
    const kes = typeof AbortController === "function" ? new AbortController() : null;
    const saat = setTimeout(() => kes?.abort(), sure);
    try {
      const r = await getir(k.adres, {signal: kes?.signal, cache: "no-cache", credentials: "omit"});
      if (!r?.ok) throw new Error(`EGP akışı ${r?.status}`);
      const v = await r.json();
      return {site: k.site, icerikler: Array.isArray(v?.icerikler) ? v.icerikler : [], taze: true};
    } catch {
      const o = Array.isArray(eski) ? eski.find((a) => a?.site === k.site) : null;
      return o ? {site: k.site, icerikler: o.icerikler} : null;
    } finally { clearTimeout(saat); }
  }));
  const akislar = sonuclar.filter(Boolean).map(({site, icerikler}) => ({site, icerikler}));
  if (sonuclar.some((s) => s?.taze)) {
    try { depo?.setItem(ONBELLEK, JSON.stringify({zaman: Date.now(), akislar})); } catch { /* yer yoksa önbelleksiz devam */ }
  }
  return akislar.length ? {liste: egpIcerikleriBirlestir(akislar, simdi || new Date())} : {liste: [], hata: true};
}

// Ayın önerileri: bu ayın podcast bölümleri, her siteden bu ayın en yeni yazısı ve
// bu ayın sıradaki etkinliği. Ay yeni başladıysa en yeni içeriklerle üçe tamamlanır.
export function egpAyinOnerileri(liste = [], etkinlikler = [], simdi = new Date(), n = 8) {
  const ay = egpGun(simdi).slice(0, 7);
  const buAy = (Array.isArray(liste) ? liste : []).filter((i) => i?.yayin && egpGun(i.yayin).slice(0, 7) === ay);
  const secim = buAy.filter((i) => i.tur === "podcast");
  const siteler = new Set();
  for (const i of buAy) if (i.tur === "yazi" && !siteler.has(i.site)) { siteler.add(i.site); secim.push(i); }
  for (const i of Array.isArray(liste) ? liste : []) { if (secim.length >= 3) break; if (!secim.includes(i)) secim.push(i); }
  const etkinlik = egpEtkinlikleriSec(etkinlikler, simdi).yaklasan.find((e) => (e.tarih || "").slice(0, 7) === ay) || null;
  return {icerik: secim.sort((x, y) => y.yayin - x.yayin).slice(0, n), etkinlik};
}

const sureYaz = (sn) => (sn ? `${Math.max(1, Math.round(sn / 60))} dk` : "");
function icerikGorsel(i) {
  if (!i.gorsel) return `<span class="egp-gorsel bos" style="--c:${i.renk}" aria-hidden="true">${i.tur === "podcast" ? "🎧" : i.ikon}</span>`;
  const src = esc(i.gorsel);
  // Podcast kapakları kare: kesilmeden, arkası bulanık sığdırılır
  return i.tur === "podcast"
    ? `<span class="egp-gorsel"><img class="arka" src="${src}" alt="" aria-hidden="true" loading="lazy"><img class="sigdir" src="${src}" alt="" loading="lazy"></span>`
    : `<span class="egp-gorsel"><img src="${src}" alt="" loading="lazy"></span>`;
}
const icerikRozet = (i) => `<span class="egp-rozet">${i.tur === "podcast" ? "🎧" : i.ikon} ${esc(i.tur === "podcast" ? (i.podcast || i.siteAd) : i.siteAd)}</span>`;
const icerikAlt = (i) => [i.yayin ? gunKisa(egpGun(i.yayin)) : "", i.tur === "podcast" ? sureYaz(i.sure) : (i.okuma ? `${i.okuma} dk okuma` : "")].filter(Boolean).join(" · ");
const icerikVeri = (i) => (i.tur === "podcast"
  ? `data-egp-podcast="${esc(i.ses)}" data-egp-baslik="${esc(i.baslik)}" data-egp-url="${esc(i.url)}" data-egp-kanal="${esc(i.podcast || i.siteAd)}" data-egp-gorsel="${esc(i.gorsel)}"`
  : `data-egp-yazi="${esc(i.url)}"`);
const oynat = (i) => (i.tur === "podcast" ? `<span class="egp-oynat" aria-hidden="true">${svg(IKON.oynat, 16)}</span>` : "");

// Ana ekrandaki yatay kart
function icerikKart(i) {
  return `<button type="button" class="egp-ec egp-ic ${i.tur}" ${icerikVeri(i)} aria-label="${esc(i.baslik)} — ${i.tur === "podcast" ? "dinle" : "oku"}">
    <span class="egp-ec-gorsel">${icerikGorsel(i)}${icerikRozet(i)}${oynat(i)}</span>
    <span class="egp-ec-yazi"><b>${esc(i.baslik)}</b><small>${esc(icerikAlt(i))}</small></span>
  </button>`;
}
// Tümünü gör listesindeki büyük kart
function icerikBuyukKart(i) {
  return `<button type="button" class="egp-ev egp-ic ${i.tur}" ${icerikVeri(i)} aria-label="${esc(i.baslik)} — ${i.tur === "podcast" ? "dinle" : "oku"}">
    <span class="egp-ev-gorsel">${icerikGorsel(i)}${icerikRozet(i)}${oynat(i)}</span>
    <span class="egp-ev-yazi"><b>${esc(i.baslik)}</b>${i.ozet ? `<small class="egp-ozet">${esc(i.ozet)}</small>` : ""}
      <span class="egp-ev-alt"><span class="egp-kont">${esc(icerikAlt(i))}</span><span class="egp-kb">${i.tur === "podcast" ? "Dinle" : "Oku"} ${ok(13)}</span></span></span>
  </button>`;
}

const ICERIK_BOLUM = {
  yazi: {baslik: "Blog yazıları", hedef: "yazilar", ikon: IKON.kitap, bos: "Yeni yazılar yakında", bosNot: "Okulumuzun sitelerinde yayınlanan yazılar burada görünecek."},
  podcast: {baslik: "Podcast", hedef: "podcast", ikon: IKON.kulaklik, bos: "Yeni bölümler yakında", bosNot: "Yayınlanan podcast bölümlerini burada dinleyebileceksiniz."}
};
const YUKLENEMEDI = (b) => bilgi(b.ikon, `${b.baslik} yüklenemedi`, "Bağlantınızı kontrol edip sayfayı yenileyin.");
function icerikBolumu(tur, icerik) {
  const b = ICERIK_BOLUM[tur];
  if (icerik?.yukleniyor) return `<section class="egp-bolum">${bolumBaslik(b.baslik)}${kalipSatir(2, " yukleniyor genis")}</section>`;
  const liste = (icerik?.liste || []).filter((i) => i.tur === tur);
  if (!liste.length) return `<section class="egp-bolum">${bolumBaslik(b.baslik)}${icerik?.hata ? YUKLENEMEDI(b) : bilgi(b.ikon, b.bos, b.bosNot)}</section>`;
  return `<section class="egp-bolum">${bolumBaslik(b.baslik, {hedef: b.hedef})}<div class="egp-satir">${liste.slice(0, 10).map(icerikKart).join("")}</div></section>`;
}
function oneriBolumu(icerik, etkinlik, simdi, ay) {
  if (icerik?.yukleniyor) return `<section class="egp-bolum">${bolumBaslik("Ayın önerileri", {sag: ay})}${kalipSatir(2, " yukleniyor genis")}</section>`;
  const {icerik: sec, etkinlik: e} = egpAyinOnerileri(icerik?.liste || [], etkinlik?.liste || [], simdi);
  const kartlar = sec.map(icerikKart);
  if (e) kartlar.splice(Math.min(1, kartlar.length), 0, etkinlikKart(e, false));
  if (!kartlar.length) return `<section class="egp-bolum">${bolumBaslik("Ayın önerileri", {sag: ay})}${bilgi(IKON.yildiz, "Bu ayın önerileri hazırlanıyor")}</section>`;
  return `<section class="egp-bolum">${bolumBaslik("Ayın önerileri", {sag: ay})}<div class="egp-satir">${kartlar.join("")}</div></section>`;
}

// ═══ TÜMÜNÜ GÖR · BLOG YAZILARI / PODCAST ═══
function iceriklerSayfasi(tur, icerik, filtre) {
  const b = ICERIK_BOLUM[tur];
  if (icerik?.yukleniyor) return `<div class="egp-c-kalip yukleniyor liste"><i></i><b></b><b class="k"></b></div>`;
  const hepsi = (icerik?.liste || []).filter((i) => i.tur === tur);
  if (!hepsi.length) return icerik?.hata ? YUKLENEMEDI(b) : bilgi(b.ikon, b.bos, b.bosNot);
  const siteler = EGP_KAYNAKLAR.filter((k) => hepsi.some((i) => i.site === k.site));
  const site = siteler.some((k) => k.site === filtre?.site) ? filtre.site : "tumu";
  const liste = site === "tumu" ? hepsi : hepsi.filter((i) => i.site === site);
  const cip = (s, ad) => `<button type="button" class="egp-cip${site === s ? " on" : ""}" data-egp-site="${esc(s)}" aria-pressed="${site === s}">${esc(ad)}</button>`;
  const cipler = siteler.length > 1 ? `<div class="egp-cipler" role="group" aria-label="Site">${cip("tumu", "Tümü")}${siteler.map((k) => cip(k.site, `${k.ikon} ${k.ad}`)).join("")}</div>` : "";
  return `${cipler}<div class="egp-ev-liste">${liste.slice(0, 60).map(icerikBuyukKart).join("")}</div>
    <p class="egp-dipnot">${tur === "podcast" ? "Bölümler" : "Yazılar"} okulumuzun sitelerinde yayınlanır.</p>`;
}

// Yazıyı (veya bölüm sayfasını) ayrı pencerede açar; yalnız https.
export function egpBaglantiAc(url = "") {
  if (httpsMi(url) && typeof window !== "undefined") window.open(url, "_blank", "noopener");
}

// Podcast çalar (Portal ve ZEKY ortak). Tek pencere; Kapat'a, arka plana dokununca, Esc ile kapanır, ses durur.
export function egpPodcastGoster({ses = "", baslik = "", url = "", kanal = "", gorsel = ""} = {}) {
  if (typeof document === "undefined" || !httpsMi(ses)) return;
  document.querySelector(".egp-pencere-arka")?.remove();
  const arka = document.createElement("div");
  arka.className = "egp-pencere-arka";
  arka.innerHTML = `<div class="egp-pencere egp-calar" role="dialog" aria-modal="true" aria-labelledby="egpCalarBaslik">
    ${httpsMi(gorsel) ? `<img class="egp-calar-kapak" src="${esc(gorsel)}" alt="">` : `<span class="egp-pencere-ikon" aria-hidden="true">${svg(IKON.kulaklik, 26)}</span>`}
    <small>${esc(kanal)}</small>
    <h4 id="egpCalarBaslik">${esc(baslik)}</h4>
    <audio controls preload="metadata" src="${esc(ses)}"></audio>
    ${httpsMi(url) ? `<button type="button" class="egp-calar-sayfa">Bölüm sayfasını aç ${ok(13)}</button>` : ""}
    <button type="button" class="egp-pencere-tamam">Kapat</button>
  </div>`;
  const oynatici = arka.querySelector("audio");
  const kapat = () => { oynatici.pause(); arka.remove(); document.removeEventListener("keydown", tus); };
  const tus = (o) => { if (o.key === "Escape") kapat(); };
  arka.addEventListener("click", (o) => {
    if (o.target.closest(".egp-calar-sayfa")) { egpBaglantiAc(url); return; }
    if (o.target === arka || o.target.closest(".egp-pencere-tamam")) kapat();
  });
  document.addEventListener("keydown", tus);
  document.body.appendChild(arka);
  oynatici.play?.()?.catch?.(() => {});
  arka.querySelector(".egp-pencere-tamam").focus();
}

// ═══ EKRAN ═══
export const EGP_GORUNUMLER = Object.freeze({
  ana: {ust: "EGP · AİLE İÇİN", baslik: "Ebeveyn Geliştirme Programı"},
  kitaplar: {ust: "EGP · KİTAP KULÜBÜ", baslik: "Kitaplarımız"},
  etkinlikler: {ust: "EGP · ETKİNLİKLER", baslik: ETKINLIK_BASLIK},
  yazilar: {ust: "EGP · BLOG", baslik: "Blog yazıları"},
  podcast: {ust: "EGP · PODCAST", baslik: "Podcast"}
});
export const egpGorunum = (g) => (EGP_GORUNUMLER[g] ? g : "ana");

// veri: {gorunum, filtre:{tur, donem, site}, icerik:{liste (egpIcerikleriYukle), hata, yukleniyor},
//        yazilar (eski egp-yazilar.json; icerik yoksa "Yakında" kutuları için), ayar,
//        kitap:{erisim, kitaplar, yukleniyor}, etkinlik:{liste (egpEtkinlikDuzenle çıktısı), hata, yukleniyor}, geri, baslik}
export function egpSayfaHtml({gorunum = "ana", filtre = {}, icerik = {yukleniyor: true}, yazilar = [], ayar = egpAyarlari(), kitap = {yukleniyor: true}, etkinlik = {yukleniyor: true}, geri = true, baslik = true, simdi = new Date()} = {}) {
  let g = egpGorunum(gorunum);
  if ((g === "yazilar" && !ayar.egpBlog) || (g === "podcast" && !ayar.egpPodcast)) g = "ana";
  const b = EGP_GORUNUMLER[g];
  if (kitap?.kitaplar && etkinlik?.liste) kitap = {...kitap, kitaplar: egpKitapKapaklariEsle(kitap.kitaplar, etkinlik.liste)};
  const ust = baslik ? `<header class="egp-sh">${geri ? `<button type="button" class="egp-geri" data-egp-geri aria-label="Geri">${svg(IKON.sol, 20, 'stroke-width="2.5"')}</button>` : ""}
      <div><small>${esc(b.ust)}</small><b>${esc(b.baslik)}</b></div></header>` : "";
  if (g === "kitaplar" && ayar.egpKitapKulubu) return `<div class="egp-sayfa alt" data-egp-gorunum="kitaplar">${ust}${kitaplarSayfasi(kitap, simdi)}</div>`;
  if (g === "etkinlikler" && ayar.egpEgitimler) return `<div class="egp-sayfa alt" data-egp-gorunum="etkinlikler">${ust}${etkinliklerSayfasi(etkinlik, filtre || {}, simdi)}</div>`;
  if (g === "yazilar" || g === "podcast") return `<div class="egp-sayfa alt" data-egp-gorunum="${g}">${ust}${iceriklerSayfasi(g === "podcast" ? "podcast" : "yazi", icerik, filtre || {})}</div>`;
  const ay = AYLAR[+egpGun(simdi).slice(5, 7) - 1] || "";
  const canliYazilar = (icerik?.liste || []).filter((i) => i.tur === "yazi").slice(0, 8);
  const oneri = ayar.egpAyinOnerileri
    ? oneriBolumu(icerik, etkinlik, simdi, ay)
    : yakindaBolum("Ayın önerileri", "Her ay seçtiğimiz yazı, podcast ve eğitimler burada olacak.", "oneri", oneriKartlari(ay));
  return `<div class="egp-sayfa" data-egp-gorunum="ana">
    ${ust}
    ${oneri}
    ${ayar.egpKitapKulubu ? kitapBolumu(kitap, simdi) : yakindaBolum("Kitap Kulübü", "Kitap buluşmaları burada olacak.", "yazi", [{ikon: "📚", ust: "Kitap Kulübü", baslik: "Aylık kitap buluşmaları", alt: "Yakında"}])}
    ${ayar.egpBlog ? icerikBolumu("yazi", icerik) : yakindaBolum("Blog yazıları", "Uzman yazılarını burada okuyabileceksiniz.", "yazi", yaziKartlari(canliYazilar.length ? canliYazilar : egpYazilariSec(yazilar)))}
    ${ayar.egpPodcast ? icerikBolumu("podcast", icerik) : yakindaBolum("Podcast", "Podcast bölümlerini burada dinleyebileceksiniz.", "podcast", podcastKartlari())}
    ${ayar.egpEgitimler ? etkinlikBolumu(etkinlik, simdi) : yakindaBolum(ETKINLIK_BASLIK, "Aile eğitimleri burada olacak.", "yazi", [{ikon: "🎓", ust: "Okulumuzdan", baslik: "Aile eğitimleri ve etkinlikler", alt: "Yakında"}])}
  </div>`;
}

// ── Tıklamalar: tek dinleyici, platform kendi yönlendirmesini verir ──
// yap: {ac(), geri(), kitapKulubu(id), etkinlik(id), tumu("kitaplar"|"etkinlikler"|"yazilar"|"podcast"),
//       filtre({tur}|{donem}|{site}), kucult(bool), yakinda(baslik, not, yazi) — yoksa ortak pencere,
//       yazi(url) — yoksa egpBaglantiAc, podcast({ses, baslik, url, kanal, gorsel}) — yoksa egpPodcastGoster}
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
    const yaziEl = hedef.closest("[data-egp-yazi]");
    if (yaziEl) { (yap.yazi || egpBaglantiAc)(yaziEl.dataset.egpYazi); return true; }
    const pod = hedef.closest("[data-egp-podcast]");
    if (pod) {
      const d = pod.dataset;
      (yap.podcast || egpPodcastGoster)({ses: d.egpPodcast, baslik: d.egpBaslik || "", url: d.egpUrl || "", kanal: d.egpKanal || "", gorsel: d.egpGorsel || ""});
      return true;
    }
    const yakinda = hedef.closest("[data-egp-yakinda]");
    if (yakinda) { (yap.yakinda || egpYakindaGoster)(yakinda.dataset.egpYakinda, yakinda.dataset.egpYakindaNot || "", yakinda.dataset.egpYakindaYazi || ""); return true; }
    const tumu = hedef.closest("[data-egp-tumu]");
    if (tumu) { yap.tumu?.(tumu.dataset.egpTumu); return true; }
    const tur = hedef.closest("[data-egp-tur]");
    if (tur) { yap.filtre?.({tur: tur.dataset.egpTur}); return true; }
    const donem = hedef.closest("[data-egp-donem]");
    if (donem) { yap.filtre?.({donem: donem.dataset.egpDonem}); return true; }
    const siteEl = hedef.closest("[data-egp-site]");
    if (siteEl) { yap.filtre?.({site: siteEl.dataset.egpSite}); return true; }
    return false;
  };
  kok.addEventListener("click", (olay) => { calistir(olay.target, olay); });
  kok.addEventListener("keydown", (olay) => {
    if ((olay.key === "Enter" || olay.key === " ") && olay.target.matches?.("[data-egp-ac][role=button]")) {
      olay.preventDefault(); calistir(olay.target, olay);
    }
  });
}

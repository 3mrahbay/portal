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
  oynat: '<path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/>',
  duraklat: '<path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" stroke="none"/>',
  kalp: '<path d="M12 20.5s-7.5-4.6-9.4-9.4C1.4 8 3.4 4.5 6.9 4.5c2.1 0 3.6 1.2 5.1 3 1.5-1.8 3-3 5.1-3 3.5 0 5.5 3.5 4.3 6.6-1.9 4.8-9.4 9.4-9.4 9.4z"/>',
  indir: '<path d="M12 4v11"/><path d="m7 10 5 5 5-5"/><path d="M5 20h14"/>',
  paylas: '<circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="m8.3 10.7 7.4-4.3M8.3 13.3l7.4 4.3"/>',
  geri15: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v4.5h4.5"/>',
  ileri15: '<path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 4v4.5h-4.5"/>',
  onceki: '<path d="M6 5v14"/><path d="M19 5 9 12l10 7z" fill="currentColor"/>',
  sonraki: '<path d="M18 5v14"/><path d="M5 5l10 7-10 7z" fill="currentColor"/>',
  asagi: '<path d="m6 9 6 6 6-6"/>',
  tik: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  kopyala: '<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  posta: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/>',
  whatsapp: '<path d="M4 20l1.3-4A8 8 0 1 1 8 18.8z"/><path d="M9.2 8.8c0 3 2.5 5.8 5.8 6.2l1.3-1.4-1.9-1-1 .8c-1-.4-2-1.4-2.4-2.4l.8-1-1-1.9z" fill="currentColor" stroke="none"/>',
  instagram: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none"/>'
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

// Ana ekrandaki küçük kart (görsel üstte, başlık altta)
function etkinlikKart(e, gecmis) {
  const t = EGP_ETKINLIK_TURLERI[e.tur];
  const alt = [gunKisa(e.tarih), gecmis ? "Tamamlandı" : (kontenjanYazi(e) || t.ad)].filter(Boolean).join(" · ");
  return `<button type="button" class="egp-c etkinlik${gecmis ? " gecmis" : ""}" data-egp-etkinlik="${esc(e.id)}" aria-label="${esc(e.baslik)} — etkinlik sayfasında aç">
    <span class="egp-c-kapak">${etkinlikGorsel(e)}</span>
    <b>${esc(e.baslik)}</b><small>${esc(alt)}</small>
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
  if (etkinlik?.yukleniyor) return `<section class="egp-bolum">${bolumBaslik(ETKINLIK_BASLIK)}${kalipSatir(3, " yukleniyor")}</section>`;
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
const kanalAdi = (i) => i.podcast || i.siteAd || "Podcast";

// ═══ BEĞEN · KAYDET · DİNLEME İLERLEMESİ (yalnız bu cihazda) ═══
const DEPO = {begen: "egp:begen:v1", kayit: "egp:kayit:v1", ilerleme: "egp:ilerleme:v1", otomatik: "egp:otomatik:v1", hiz: "egp:hiz:v1"};
const SES_ONBELLEK = "egp-ses-v1";
const depoAl = () => { try { return globalThis.localStorage || null; } catch { return null; } };
function depoOku(a, bos) { try { const v = JSON.parse(depoAl()?.getItem(a) || "null"); return v == null ? bos : v; } catch { return bos; } }
function depoYaz(a, v) { try { depoAl()?.setItem(a, JSON.stringify(v)); } catch { /* yer yoksa yalnız bu oturumda */ } }
const kume = (a) => { const v = depoOku(a, []); return new Set(Array.isArray(v) ? v : []); };
function kumeDegistir(a, kod) {
  const s = kume(a), on = !s.has(kod);
  if (on) s.add(kod); else s.delete(kod);
  depoYaz(a, [...s].slice(-300));
  return on;
}
export const egpBegendiMi = (kod) => kume(DEPO.begen).has(kod);
export const egpKayitliMi = (kod) => kume(DEPO.kayit).has(kod);
const ilerlemeler = () => { const v = depoOku(DEPO.ilerleme, {}); return v && typeof v === "object" ? v : {}; };
function ilerlemeYaz(ses, t, s, bitti) {
  const m = ilerlemeler();
  delete m[ses];
  m[ses] = {t: Math.floor(t || 0), s: Math.floor(s || 0), b: !!bitti};
  const anahtar = Object.keys(m);
  for (const k of anahtar.slice(0, Math.max(0, anahtar.length - 150))) delete m[k];
  depoYaz(DEPO.ilerleme, m);
}
// Bölümün dinlenme oranı (0–1) ve bitip bitmediği
export function egpIlerleme(ses) {
  const k = ilerlemeler()[ses];
  if (!k) return {oran: 0, bitti: false, t: 0};
  return {oran: k.b ? 1 : (k.s ? Math.min(1, k.t / k.s) : 0), bitti: !!k.b, t: k.t || 0};
}

// Sayfada gösterilen içerikler: paylaşma, kaydetme ve çalar sırası için (adres → içerik)
const ICERIK = new Map();
function icerikleriTanit(liste = [], oneriEtkinlik = null) {
  ICERIK.clear();
  for (const i of Array.isArray(liste) ? liste : []) if (i?.url) ICERIK.set(i.url, i);
  if (oneriEtkinlik) ICERIK.set(`etkinlik:${oneriEtkinlik.id}`, {tur: "etkinlik", baslik: oneriEtkinlik.baslik, url: egpKayitAdresi(oneriEtkinlik.id)});
  egpCalarListeAyarla(liste);
}

const eylemler = (kod, {kaydet = true} = {}) => {
  const k = esc(kod), begen = egpBegendiMi(kod), kayitli = egpKayitliMi(kod);
  return `<span class="egp-eylem">
    <button type="button" class="${begen ? "on" : ""}" data-egp-begen="${k}" aria-pressed="${begen}" aria-label="Beğen">${svg(IKON.kalp, 15)}</button>
    ${kaydet ? `<button type="button" class="${kayitli ? "on" : ""}" data-egp-kaydet="${k}" aria-pressed="${kayitli}" aria-label="Telefona kaydet">${svg(IKON.indir, 15)}</button>` : ""}
    <button type="button" data-egp-paylas="${k}" aria-label="Paylaş">${svg(IKON.paylas, 15)}</button>
  </span>`;
};

// Ayın önerileri: büyük görselli kart (Beğen · Telefona kaydet · Paylaş)
function oneriKart(i) {
  const tip = i.tur === "podcast"
    ? `${svg(IKON.kulaklik, 12)} Podcast${i.sure ? " · " + sureYaz(i.sure) : ""}`
    : `${svg(IKON.kitap, 12)} Yazı${i.okuma ? ` · ${i.okuma} dk` : ""}`;
  const zemin = i.gorsel
    ? `<img class="egp-oneri-zemin${i.tur === "podcast" ? " bulanik" : ""}" src="${esc(i.gorsel)}" alt="" aria-hidden="true" loading="lazy">`
    : `<span class="egp-oneri-zemin bos" aria-hidden="true">${i.tur === "podcast" ? "🎧" : i.ikon}</span>`;
  const kare = i.tur === "podcast" && i.gorsel ? `<img class="egp-oneri-kare" src="${esc(i.gorsel)}" alt="" loading="lazy">` : "";
  return `<div class="egp-oneri ${i.tur}" style="--c:${i.renk}" role="button" tabindex="0" ${icerikVeri(i)} aria-label="${esc(i.baslik)} — ${i.tur === "podcast" ? "dinle" : "oku"}">
    ${zemin}
    <span class="egp-oneri-ust"><span class="egp-tip">${tip}</span>${eylemler(i.url, {kaydet: true})}</span>
    <span class="egp-oneri-alt"><span><b>${esc(i.baslik)}</b><small>${esc(i.tur === "podcast" ? kanalAdi(i) : i.siteAd)}</small></span>${kare}</span>
  </div>`;
}
function oneriEtkinlikKart(e) {
  const t = EGP_ETKINLIK_TURLERI[e.tur];
  const zemin = e.gorsel ? `<img class="egp-oneri-zemin" src="${esc(e.gorsel)}" alt="" aria-hidden="true" loading="lazy">` : `<span class="egp-oneri-zemin bos" aria-hidden="true">${t.ikon}</span>`;
  return `<div class="egp-oneri etkinlik" style="--c:${t.zemin}" role="button" tabindex="0" data-egp-etkinlik="${esc(e.id)}" aria-label="${esc(e.baslik)} — etkinlik sayfasında aç">
    ${zemin}
    <span class="egp-oneri-ust"><span class="egp-tip">${t.ikon} ${esc(t.ad)} · ${esc(gunKisa(e.tarih))}</span>${eylemler(`etkinlik:${e.id}`, {kaydet: false})}</span>
    <span class="egp-oneri-alt"><span><b>${esc(e.baslik)}</b><small>${esc([e.saat ? saatYaz(e.saat) : "", kontenjanYazi(e) || e.konum].filter(Boolean).join(" · "))}</small></span></span>
  </div>`;
}

// Blog ve Podcast satırlarındaki küçük kart (kapak görseli üstte, başlık altta)
function kucukKart(i) {
  const {oran, bitti} = i.tur === "podcast" ? egpIlerleme(i.ses) : {oran: 0, bitti: false};
  const alt = i.tur === "podcast"
    ? [bitti ? "Dinlendi" : sureYaz(i.sure), kanalAdi(i)].filter(Boolean).join(" · ")
    : [i.okuma ? `${i.okuma} dk` : "", i.siteAd].filter(Boolean).join(" · ");
  return `<button type="button" class="egp-c egp-ic ${i.tur}" ${icerikVeri(i)} aria-label="${esc(i.baslik)} — ${i.tur === "podcast" ? "dinle" : "oku"}">
    <span class="egp-c-kapak">${icerikGorsel(i)}${i.tur === "podcast" ? `<span class="egp-c-oynat" aria-hidden="true">${svg(IKON.oynat, 13)}</span>` : ""}${oran > 0 && !bitti ? `<span class="egp-c-ilerleme"><i style="width:${Math.round(oran * 100)}%"></i></span>` : ""}</span>
    <b>${esc(i.baslik)}</b><small>${esc(alt)}</small>
  </button>`;
}
// Tümünü gör listesindeki büyük kart
function icerikBuyukKart(i) {
  return `<div class="egp-ev egp-ic ${i.tur}" role="button" tabindex="0" ${icerikVeri(i)} aria-label="${esc(i.baslik)} — ${i.tur === "podcast" ? "dinle" : "oku"}">
    <span class="egp-ev-gorsel">${icerikGorsel(i)}${icerikRozet(i)}${i.tur === "podcast" ? `<span class="egp-oynat" aria-hidden="true">${svg(IKON.oynat, 16)}</span>` : ""}</span>
    <span class="egp-ev-yazi"><b>${esc(i.baslik)}</b>${i.ozet ? `<small class="egp-ozet">${esc(i.ozet)}</small>` : ""}
      <span class="egp-ev-alt"><span class="egp-kont">${esc(icerikAlt(i))}</span>${eylemler(i.url).replace('class="egp-eylem"', 'class="egp-eylem acik"')}</span></span>
  </div>`;
}

const ICERIK_BOLUM = {
  yazi: {baslik: "Blog yazıları", hedef: "yazilar", ikon: IKON.kitap, bos: "Yeni yazılar yakında", bosNot: "Okulumuzun sitelerinde yayınlanan yazılar burada görünecek."},
  podcast: {baslik: "Podcast", hedef: "podcast", ikon: IKON.kulaklik, bos: "Yeni bölümler yakında", bosNot: "Yayınlanan podcast bölümlerini burada dinleyebileceksiniz."}
};
const YUKLENEMEDI = (b) => bilgi(b.ikon, `${b.baslik} yüklenemedi`, "Bağlantınızı kontrol edip sayfayı yenileyin.");
function icerikBolumu(tur, icerik) {
  const b = ICERIK_BOLUM[tur];
  if (icerik?.yukleniyor) return `<section class="egp-bolum">${bolumBaslik(b.baslik)}${kalipSatir(3, " yukleniyor")}</section>`;
  const liste = (icerik?.liste || []).filter((i) => i.tur === tur);
  if (!liste.length) return `<section class="egp-bolum">${bolumBaslik(b.baslik)}${icerik?.hata ? YUKLENEMEDI(b) : bilgi(b.ikon, b.bos, b.bosNot)}</section>`;
  return `<section class="egp-bolum">${bolumBaslik(b.baslik, {hedef: b.hedef})}<div class="egp-satir">${liste.slice(0, 10).map(kucukKart).join("")}</div></section>`;
}
function oneriBolumu(icerik, etkinlik, simdi, ay) {
  if (icerik?.yukleniyor) return `<section class="egp-bolum">${bolumBaslik("Ayın önerileri", {sag: ay})}${kalipSatir(2, " yukleniyor oneri")}</section>`;
  const {icerik: sec, etkinlik: e} = egpAyinOnerileri(icerik?.liste || [], etkinlik?.liste || [], simdi);
  const kartlar = sec.map(oneriKart);
  if (e) kartlar.splice(Math.min(1, kartlar.length), 0, oneriEtkinlikKart(e));
  if (!kartlar.length) return `<section class="egp-bolum">${bolumBaslik("Ayın önerileri", {sag: ay})}${bilgi(IKON.yildiz, "Bu ayın önerileri hazırlanıyor")}</section>`;
  const noktalar = kartlar.length > 1 ? `<div class="egp-noktalar" aria-hidden="true">${kartlar.map((_, n) => `<i${n ? "" : ' class="on"'}></i>`).join("")}</div>` : "";
  return `<section class="egp-bolum">${bolumBaslik("Ayın önerileri", {sag: ay})}<div class="egp-satir egp-oneri-satir">${kartlar.join("")}</div>${noktalar}</section>`;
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

// ═══ KÜÇÜK BİLDİRİM ═══
function egpBildir(yazi = "") {
  if (typeof document === "undefined" || !yazi) return;
  document.querySelector(".egp-bildirim")?.remove();
  const b = document.createElement("div");
  b.className = "egp-bildirim";
  b.setAttribute("role", "status");
  b.textContent = yazi;
  document.body.appendChild(b);
  setTimeout(() => b.remove(), 2600);
}

// ═══ PAYLAŞ ═══ WhatsApp · Instagram · E-posta · Kopyala. Bağlantı yazının/bölümün kendi sayfasıdır.
async function kopyala(yazi) {
  try { await navigator.clipboard.writeText(yazi); return true; } catch { /* eski yöntem */ }
  try {
    const t = document.createElement("textarea");
    t.value = yazi; t.setAttribute("readonly", ""); t.style.cssText = "position:fixed;opacity:0";
    document.body.appendChild(t); t.select();
    const basarili = document.execCommand("copy"); t.remove(); return basarili;
  } catch { return false; }
}
export function egpPaylasGoster({baslik = "", url = ""} = {}) {
  if (typeof document === "undefined" || !httpsMi(url)) return;
  document.querySelector(".egp-paylas-arka")?.remove();
  const arka = document.createElement("div");
  arka.className = "egp-paylas-arka";
  const yazi = baslik ? `${baslik}\n${url}` : url;
  const secenek = (ad, sinif, ikon) => `<button type="button" data-egp-p="${sinif}"><i class="${sinif}">${ikon}</i>${ad}</button>`;
  arka.innerHTML = `<div class="egp-paylas" role="dialog" aria-modal="true" aria-label="Paylaş">
    <span class="egp-tutamak" aria-hidden="true"></span>
    <b>Paylaş</b><small>Bağlantı ${esc(hostu(url))} sayfasına açılır</small>
    <div class="egp-paylas-izgara">
      ${secenek("WhatsApp", "whatsapp", svg(IKON.whatsapp, 22))}
      ${secenek("Instagram", "instagram", svg(IKON.instagram, 22))}
      ${secenek("E-posta", "eposta", svg(IKON.posta, 22))}
      ${secenek("Kopyala", "kopyala", svg(IKON.kopyala, 22))}
    </div>
    <button type="button" class="egp-paylas-vazgec" data-egp-p="kapat">Vazgeç</button>
  </div>`;
  const kapat = () => { arka.remove(); document.removeEventListener("keydown", tus); };
  const tus = (o) => { if (o.key === "Escape") kapat(); };
  arka.addEventListener("click", async (o) => {
    if (o.target === arka) return kapat();
    const s = o.target.closest("[data-egp-p]")?.dataset.egpP;
    if (!s) return;
    if (s === "whatsapp") window.open(`https://wa.me/?text=${encodeURIComponent(yazi)}`, "_blank", "noopener");
    else if (s === "eposta") window.location.href = `mailto:?subject=${encodeURIComponent(baslik)}&body=${encodeURIComponent(yazi)}`;
    else if (s === "instagram") {
      // Instagram'ın bağlantı paylaşma adresi yok: telefonun paylaş menüsü açılır, yoksa bağlantı kopyalanır.
      if (navigator.share) { try { await navigator.share({title: baslik, url}); } catch { /* vazgeçildi */ } }
      else egpBildir(await kopyala(url) ? "Bağlantı kopyalandı. Instagram'da mesaja veya hikâyeye yapıştırabilirsiniz." : "Bağlantı kopyalanamadı.");
    } else if (s === "kopyala") egpBildir(await kopyala(url) ? "Bağlantı kopyalandı" : "Bağlantı kopyalanamadı");
    kapat();
  });
  document.addEventListener("keydown", tus);
  document.body.appendChild(arka);
  arka.querySelector("[data-egp-p]")?.focus();
}

// Telefona kaydet: işaretlenir; podcast bölümünün sesi cihaza alınır (internetsiz dinleme).
async function kaydetDegistir(kod) {
  const on = kumeDegistir(DEPO.kayit, kod);
  const i = ICERIK.get(kod);
  if (i?.tur === "podcast" && globalThis.caches) {
    try {
      const c = await caches.open(SES_ONBELLEK);
      if (on) { await c.add(new Request(i.ses, {mode: "cors"})); egpBildir("Bölüm telefona kaydedildi. İnternetsiz de dinleyebilirsiniz."); }
      else { await c.delete(i.ses); egpBildir("Bölüm telefondan kaldırıldı"); }
      return on;
    } catch { /* site sesi paylaşmıyorsa yalnız işaret */ }
  }
  egpBildir(on ? "Kaydedilenlere eklendi" : "Kaydedilenlerden çıkarıldı");
  return on;
}
function dugmeleriGuncelle(ozellik, kod, on) {
  if (typeof document === "undefined") return;
  for (const d of document.querySelectorAll(`[data-egp-${ozellik}]`)) {
    if (d.getAttribute(`data-egp-${ozellik}`) !== kod) continue;
    d.classList.toggle("on", on); d.setAttribute("aria-pressed", String(on));
  }
}

// ═══ PODCAST ÇALAR ═══ (Portal ve ZEKY ortak)
// Alt menünün üstünde küçük çalar; dokununca tam ekran: ileri/geri 15 sn, önceki/sonraki,
// hız, Beğen · Kaydet · Paylaş · Yazı, "Sıradaki" + Otomatik oynat (5 sn geri sayım),
// İlgili bölümler / Tüm bölümler. Kaldığı yer cihazda saklanır.
const HIZLAR = [1, 1.25, 1.5, 2, 0.75];
const C = {liste: [], i: null, ses: null, mini: null, sayfa: null, sekme: "ilgili", sayac: 0, sayacZaman: null, surukle: false, sonKayit: 0};
export function egpCalarListeAyarla(liste = []) {
  C.liste = (Array.isArray(liste) ? liste : []).filter((i) => i?.tur === "podcast" && httpsMi(i.ses));
}
const otomatikMi = () => depoOku(DEPO.otomatik, true) !== false;
const hizAl = () => (HIZLAR.includes(+depoOku(DEPO.hiz, 1)) ? +depoOku(DEPO.hiz, 1) : 1);
const zamanYaz = (sn) => { sn = Math.max(0, Math.floor(sn || 0)); return `${Math.floor(sn / 60)}:${String(sn % 60).padStart(2, "0")}`; };
const ilgili = (i) => C.liste.filter((x) => kanalAdi(x) === kanalAdi(i));
// Sıradaki: aynı podcastin bir sonraki (daha eski) bölümü; yoksa diğer podcastlerin ilk dinlenmemiş bölümü
function siradaki(i = C.i) {
  if (!i) return null;
  const ayni = ilgili(i), n = ayni.findIndex((x) => x.ses === i.ses);
  if (n >= 0 && ayni[n + 1]) return ayni[n + 1];
  return C.liste.find((x) => x.ses !== i.ses && kanalAdi(x) !== kanalAdi(i) && !egpIlerleme(x.ses).bitti) || null;
}
function onceki(i = C.i) {
  const ayni = i ? ilgili(i) : [], n = ayni.findIndex((x) => x.ses === i?.ses);
  return n > 0 ? ayni[n - 1] : null;
}
function sesEl() {
  if (C.ses) return C.ses;
  const a = C.ses = new Audio();
  a.preload = "metadata";
  a.addEventListener("loadedmetadata", () => { if (C.devam && C.devam < a.duration - 5) a.currentTime = C.devam; C.devam = 0; anlikGuncelle(); });
  a.addEventListener("timeupdate", () => {
    anlikGuncelle();
    if (C.i && Date.now() - C.sonKayit > 4000 && a.duration) { C.sonKayit = Date.now(); ilerlemeYaz(C.i.ses, a.currentTime, a.duration, false); }
  });
  a.addEventListener("play", durumGuncelle);
  a.addEventListener("pause", () => { if (C.i && a.duration) ilerlemeYaz(C.i.ses, a.currentTime, a.duration, a.ended); durumGuncelle(); });
  a.addEventListener("ended", bolumBitti);
  return a;
}
function bolumBitti() {
  if (!C.i) return;
  ilerlemeYaz(C.i.ses, C.ses.duration, C.ses.duration, true);
  const s = siradaki();
  if (s && otomatikMi()) {
    C.sayac = 5;
    clearInterval(C.sayacZaman);
    C.sayacZaman = setInterval(() => {
      C.sayac -= 1;
      if (C.sayac <= 0) { sayacIptal(); egpPodcastCal(s); } else durumGuncelle();
    }, 1000);
  }
  durumGuncelle();
}
function sayacIptal() { clearInterval(C.sayacZaman); C.sayacZaman = null; C.sayac = 0; }
function medyaOturumu(i) {
  const ms = globalThis.navigator?.mediaSession;
  if (!ms || typeof MediaMetadata !== "function") return;
  try {
    ms.metadata = new MediaMetadata({title: i.baslik, artist: i.yazar || "Emrah Bay", album: kanalAdi(i), artwork: i.gorsel ? [{src: i.gorsel, sizes: "1024x1024"}] : []});
  } catch { /* desteklenmiyor */ }
  const islem = {
    play: () => C.ses?.play(), pause: () => C.ses?.pause(),
    seekbackward: () => atla(-15), seekforward: () => atla(15),
    previoustrack: () => { const o = onceki(); if (o) egpPodcastCal(o); else atla(-1e9); },
    nexttrack: () => { const s = siradaki(); if (s) egpPodcastCal(s); },
    seekto: (d) => { if (C.ses && Number.isFinite(d?.seekTime)) C.ses.currentTime = d.seekTime; }
  };
  for (const [ad, f] of Object.entries(islem)) { try { ms.setActionHandler(ad, f); } catch { /* bu işlem yok */ } }
}
function atla(sn) {
  const a = C.ses;
  if (!a) return;
  a.currentTime = Math.max(0, Math.min((a.duration || 0) - 0.5, a.currentTime + sn));
}

// Bölümü çalar ve tam ekran çaları açar. p: içerik ya da {ses, baslik, url, kanal, gorsel}
export async function egpPodcastCal(p = {}, {ekran = true} = {}) {
  if (typeof document === "undefined" || !p || !httpsMi(p.ses)) return;
  const i = C.liste.find((x) => x.ses === p.ses) || {tur: "podcast", ses: p.ses, baslik: p.baslik || "", url: httpsMi(p.url) ? p.url : "", podcast: p.kanal || "", siteAd: "", gorsel: httpsMi(p.gorsel) ? p.gorsel : "", yazar: "", sure: 0};
  const a = sesEl();
  if (C.i?.ses === i.ses) { if (a.paused) a.play().catch(() => {}); if (ekran) sayfaAc(); return; }
  if (C.i && a.duration) ilerlemeYaz(C.i.ses, a.currentTime, a.duration, a.ended);
  sayacIptal();
  C.i = i;
  let kaynak = i.ses;
  if (globalThis.navigator?.onLine === false && globalThis.caches) {
    try { const r = await caches.match(i.ses); if (r) kaynak = URL.createObjectURL(await r.blob()); } catch { /* çevrimdışı kopya yok */ }
  }
  const k = ilerlemeler()[i.ses];
  C.devam = k && !k.b && k.t > 5 ? k.t : 0;
  a.src = kaynak;
  a.playbackRate = hizAl();
  a.play().catch(() => {});
  medyaOturumu(i);
  miniKur();
  if (ekran) sayfaAc(); else durumGuncelle();
}
// Eski ad (önceki sürümlerle uyum)
export const egpPodcastGoster = egpPodcastCal;

function kapakHtml(i, sinif) {
  return i.gorsel
    ? `<span class="${sinif}"><img class="arka" src="${esc(i.gorsel)}" alt="" aria-hidden="true"><img class="sigdir" src="${esc(i.gorsel)}" alt=""></span>`
    : `<span class="${sinif} bos" aria-hidden="true">${svg(IKON.kulaklik, 20)}</span>`;
}
function miniKur() {
  if (C.mini) return;
  const m = C.mini = document.createElement("div");
  m.className = "egp-mini";
  m.setAttribute("role", "region");
  m.setAttribute("aria-label", "Podcast çalar");
  m.addEventListener("click", (o) => {
    const d = o.target.closest("[data-egp-m]")?.dataset.egpM;
    if (d === "oynat") { o.stopPropagation(); C.ses.paused ? C.ses.play().catch(() => {}) : C.ses.pause(); return; }
    if (d === "kapat") { o.stopPropagation(); calariKapat(); return; }
    sayfaAc();
  });
  document.body.appendChild(m);
  document.body.classList.add("egp-calar-var");
}
function calariKapat() {
  sayacIptal();
  if (C.ses) { if (C.i && C.ses.duration) ilerlemeYaz(C.i.ses, C.ses.currentTime, C.ses.duration, C.ses.ended); C.ses.pause(); C.ses.removeAttribute("src"); C.ses.load?.(); }
  C.i = null;
  sayfaKapat();
  C.mini?.remove(); C.mini = null;
  document.body.classList.remove("egp-calar-var");
}
function miniCiz() {
  if (!C.mini || !C.i) return;
  const i = C.i, a = C.ses, caliyor = a && !a.paused;
  const alt = C.sayac ? `${C.sayac} sn sonra sıradaki bölüm` : `${kanalAdi(i)}${a?.duration ? " · " + zamanYaz(a.duration - a.currentTime) : ""}`;
  C.mini.innerHTML = `${kapakHtml(i, "egp-mini-kapak")}
    <span class="egp-mini-yazi"><b>${esc(i.baslik)}</b><small data-egp-mini-alt>${esc(alt)}</small></span>
    <button type="button" data-egp-m="oynat" aria-label="${caliyor ? "Duraklat" : "Oynat"}">${svg(caliyor ? IKON.duraklat : IKON.oynat, 16)}</button>
    ${caliyor ? "" : `<button type="button" class="egp-mini-x" data-egp-m="kapat" aria-label="Çaları kapat">${svg(IKON.x, 15)}</button>`}
    <span class="egp-mini-cubuk"><i style="width:${a?.duration ? (a.currentTime / a.duration) * 100 : 0}%"></i></span>`;
}
function bolumSatiri(x) {
  const simdi = C.i?.ses === x.ses, caliyor = simdi && C.ses && !C.ses.paused;
  const {oran, bitti} = egpIlerleme(x.ses);
  const alt = simdi ? `Şimdi çalıyor${x.sure ? " · " + sureYaz(x.sure) : ""}` : [bitti ? "Dinlendi" : sureYaz(x.sure), x.yayin ? gunKisa(egpGun(x.yayin)) : ""].filter(Boolean).join(" · ");
  const sag = caliyor ? `<span class="egp-eq" aria-hidden="true"><i></i><i></i><i></i></span>` : bitti && !simdi ? svg(IKON.tik, 15) : svg(IKON.oynat, 13);
  return `<button type="button" class="egp-ep${simdi ? " simdi" : ""}${bitti ? " bitti" : ""}" data-egp-c="cal" data-egp-ses="${esc(x.ses)}">
    ${kapakHtml(x, "egp-ep-kapak")}
    <span class="egp-ep-yazi"><b>${esc(x.baslik)}</b><small>${esc(alt)}</small>${oran > 0 && !bitti && !simdi ? `<span class="egp-ep-ilerleme"><i style="width:${Math.round(oran * 100)}%"></i></span>` : ""}</span>
    <span class="egp-ep-git">${sag}</span>
  </button>`;
}
function sayfaCiz() {
  if (!C.sayfa || !C.i) return;
  const i = C.i, a = C.ses, caliyor = a && !a.paused, s = siradaki();
  const begen = egpBegendiMi(i.url || i.ses), kayitli = egpKayitliMi(i.url || i.ses), oto = otomatikMi();
  const liste = C.sekme === "tum" ? C.liste : ilgili(i);
  const halka = C.sayac ? `<span class="egp-halka sayiyor">${C.sayac}</span>` : `<span class="egp-halka">${svg(IKON.sonraki, 14)}</span>`;
  const sonrakiKart = s
    ? `<button type="button" class="egp-sonraki" data-egp-c="cal" data-egp-ses="${esc(s.ses)}">${halka}<span><small>${C.sayac ? `${C.sayac} sn sonra başlıyor` : oto ? "Bu bölüm bitince başlar" : "Sıradaki bölüm"}</small><b>${esc(s.baslik)}</b></span>${C.sayac ? `<span class="egp-iptal" data-egp-c="iptal">İptal</span>` : ""}</button>`
    : `<p class="egp-sonraki yok">Bu podcastin başka bölümü yok.</p>`;
  C.sayfa.querySelector(".egp-cs-govde").innerHTML = `
    <div class="egp-cs-ust"><button type="button" data-egp-c="kapat" aria-label="Küçült">${svg(IKON.asagi, 22)}</button><span>${esc(kanalAdi(i))}</span><button type="button" class="egp-hiz" data-egp-c="hiz" aria-label="Oynatma hızı">${String(hizAl()).replace(".", ",")}x</button></div>
    ${kapakHtml(i, "egp-cs-kapak")}
    <div class="egp-cs-baslik"><b>${esc(i.baslik)}</b><small>${esc([i.yazar || "Emrah Bay", i.siteAd].filter(Boolean).join(" · "))}</small></div>
    <input class="egp-cs-cubuk" type="range" min="0" max="1000" step="1" value="${a?.duration ? Math.round((a.currentTime / a.duration) * 1000) : 0}" aria-label="Bölümde ilerle" data-egp-c="ara">
    <div class="egp-cs-zaman"><span data-egp-gecen>${zamanYaz(a?.currentTime)}</span><span data-egp-kalan>-${zamanYaz((a?.duration || 0) - (a?.currentTime || 0))}</span></div>
    <div class="egp-cs-dugmeler">
      <button type="button" data-egp-c="onceki" aria-label="Önceki bölüm"${onceki() ? "" : " disabled"}>${svg(IKON.onceki, 22)}</button>
      <button type="button" data-egp-c="geri" aria-label="15 saniye geri">${svg(IKON.geri15, 26)}<small>15</small></button>
      <button type="button" class="egp-buyuk" data-egp-c="oynat" aria-label="${caliyor ? "Duraklat" : "Oynat"}">${svg(caliyor ? IKON.duraklat : IKON.oynat, 26)}</button>
      <button type="button" data-egp-c="ileri" aria-label="15 saniye ileri">${svg(IKON.ileri15, 26)}<small>15</small></button>
      <button type="button" data-egp-c="sonraki" aria-label="Sonraki bölüm"${s ? "" : " disabled"}>${svg(IKON.sonraki, 22)}</button>
    </div>
    <div class="egp-cs-eylem">
      <button type="button" class="${begen ? "on" : ""}" data-egp-c="begen" aria-pressed="${begen}">${svg(IKON.kalp, 15)} Beğen</button>
      <button type="button" class="${kayitli ? "on" : ""}" data-egp-c="kaydet" aria-pressed="${kayitli}">${svg(IKON.indir, 15)} Kaydet</button>
      <button type="button" data-egp-c="paylas">${svg(IKON.paylas, 15)} Paylaş</button>
      ${httpsMi(i.url) ? `<button type="button" data-egp-c="yazi">${svg(IKON.kitap, 15)} Yazı</button>` : ""}
    </div>
    <div class="egp-cs-sira"><b>Sıradaki</b><span class="egp-oto">Otomatik oynat <button type="button" role="switch" aria-checked="${oto}" aria-label="Otomatik oynat" class="egp-anahtar${oto ? "" : " kapali"}" data-egp-c="oto"></button></span></div>
    ${sonrakiKart}
    <div class="egp-seg egp-cs-sekme" role="tablist">
      <button type="button" role="tab" class="${C.sekme === "ilgili" ? "on" : ""}" aria-selected="${C.sekme === "ilgili"}" data-egp-c="ilgili">İlgili bölümler</button>
      <button type="button" role="tab" class="${C.sekme === "tum" ? "on" : ""}" aria-selected="${C.sekme === "tum"}" data-egp-c="tum">Tüm bölümler</button>
    </div>
    <div class="egp-bolumler">${liste.length ? liste.map(bolumSatiri).join("") : `<p class="egp-dipnot">Başka bölüm yok.</p>`}</div>`;
}
function anlikGuncelle() {
  const a = C.ses;
  if (!a || !C.i) return;
  const oran = a.duration ? a.currentTime / a.duration : 0;
  if (C.mini) {
    const c = C.mini.querySelector(".egp-mini-cubuk i"); if (c) c.style.width = `${oran * 100}%`;
    const alt = C.mini.querySelector("[data-egp-mini-alt]"); if (alt && !C.sayac) alt.textContent = `${kanalAdi(C.i)}${a.duration ? " · " + zamanYaz(a.duration - a.currentTime) : ""}`;
  }
  if (C.sayfa) {
    const r = C.sayfa.querySelector(".egp-cs-cubuk"); if (r && !C.surukle) r.value = String(Math.round(oran * 1000));
    const g = C.sayfa.querySelector("[data-egp-gecen]"); if (g) g.textContent = zamanYaz(a.currentTime);
    const k = C.sayfa.querySelector("[data-egp-kalan]"); if (k) k.textContent = `-${zamanYaz((a.duration || 0) - a.currentTime)}`;
  }
}
function durumGuncelle() {
  miniCiz();
  if (C.sayfa) { const y = C.sayfa.scrollTop; sayfaCiz(); C.sayfa.scrollTop = y; }
}
function sayfaAc() {
  if (!C.i) return;
  if (!C.sayfa) {
    const arka = document.createElement("div");
    arka.className = "egp-calar-arka";
    arka.addEventListener("click", sayfaKapat);
    const s = C.sayfa = document.createElement("section");
    s.className = "egp-calar-sayfa";
    s.setAttribute("role", "dialog");
    s.setAttribute("aria-label", "Podcast çalar");
    s.innerHTML = `<span class="egp-tutamak" aria-hidden="true"></span><div class="egp-cs-govde"></div>`;
    s.__arka = arka;
    s.addEventListener("click", calarTiklama);
    s.addEventListener("input", (o) => {
      if (!o.target.matches(".egp-cs-cubuk") || !C.ses?.duration) return;
      C.surukle = true;
      C.ses.currentTime = (+o.target.value / 1000) * C.ses.duration;
    });
    s.addEventListener("change", () => { C.surukle = false; });
    document.addEventListener("keydown", calarTus);
    document.body.append(arka, s);
    document.body.classList.add("egp-calar-acik");
  }
  sayfaCiz();
  C.sayfa.querySelector("[data-egp-c=kapat]")?.focus();
}
function sayfaKapat() {
  if (!C.sayfa) return;
  C.sayfa.__arka?.remove(); C.sayfa.remove(); C.sayfa = null;
  document.removeEventListener("keydown", calarTus);
  document.body.classList.remove("egp-calar-acik");
}
function calarTus(o) { if (o.key === "Escape") sayfaKapat(); }
async function calarTiklama(o) {
  const d = o.target.closest("[data-egp-c]");
  if (!d || !C.i) return;
  const a = C.ses, i = C.i, kod = i.url || i.ses;
  switch (d.dataset.egpC) {
    case "kapat": return sayfaKapat();
    case "oynat": if (a.paused) { if (a.ended) a.currentTime = 0; sayacIptal(); a.play().catch(() => {}); } else a.pause(); return;
    case "geri": return atla(-15);
    case "ileri": return atla(15);
    case "onceki": { const p = onceki(); if (p) egpPodcastCal(p); return; }
    case "sonraki": { const s = siradaki(); if (s) { sayacIptal(); egpPodcastCal(s); } return; }
    case "iptal": o.stopPropagation(); sayacIptal(); return durumGuncelle();
    case "cal": { if (o.target.closest("[data-egp-c=iptal]")) return; const x = C.liste.find((y) => y.ses === d.dataset.egpSes); if (x) { sayacIptal(); egpPodcastCal(x); } return; }
    case "hiz": { const h = HIZLAR[(HIZLAR.indexOf(hizAl()) + 1) % HIZLAR.length]; depoYaz(DEPO.hiz, h); a.playbackRate = h; return durumGuncelle(); }
    case "begen": { const on = kumeDegistir(DEPO.begen, kod); dugmeleriGuncelle("begen", kod, on); return durumGuncelle(); }
    case "kaydet": { if (!ICERIK.has(kod)) ICERIK.set(kod, i); const on = await kaydetDegistir(kod); dugmeleriGuncelle("kaydet", kod, on); return durumGuncelle(); }
    case "paylas": return egpPaylasGoster({baslik: i.baslik, url: i.url || ""});
    case "yazi": return egpBaglantiAc(i.url);
    case "oto": depoYaz(DEPO.otomatik, !otomatikMi()); if (!otomatikMi()) sayacIptal(); return durumGuncelle();
    case "ilgili": case "tum": C.sekme = d.dataset.egpC; return durumGuncelle();
  }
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
  icerikleriTanit(icerik?.liste || [], ayar.egpAyinOnerileri ? egpAyinOnerileri(icerik?.liste || [], etkinlik?.liste || [], simdi).etkinlik : null);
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
//       yazi(url) — yoksa egpBaglantiAc, podcast({ses, baslik, url, kanal, gorsel}) — yoksa egpPodcastCal}
// Beğen, Telefona kaydet ve Paylaş düğmeleri kartın kendisini açmaz; bu cihazda saklanır.
export function egpBagla(kok, yap = {}) {
  if (!kok || kok.__egpBagli) return;
  kok.__egpBagli = true;
  const calistir = (hedef, olay) => {
    const begen = hedef.closest("[data-egp-begen]");
    if (begen) {
      olay?.stopPropagation?.();
      const kod = begen.dataset.egpBegen;
      dugmeleriGuncelle("begen", kod, kumeDegistir(DEPO.begen, kod)); return true;
    }
    const kaydet = hedef.closest("[data-egp-kaydet]");
    if (kaydet) {
      olay?.stopPropagation?.();
      const kod = kaydet.dataset.egpKaydet;
      kaydetDegistir(kod).then((on) => dugmeleriGuncelle("kaydet", kod, on)); return true;
    }
    const paylas = hedef.closest("[data-egp-paylas]");
    if (paylas) {
      olay?.stopPropagation?.();
      const i = ICERIK.get(paylas.dataset.egpPaylas);
      if (i) (yap.paylas || egpPaylasGoster)({baslik: i.baslik, url: i.url}); return true;
    }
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
      (yap.podcast || egpPodcastCal)({ses: d.egpPodcast, baslik: d.egpBaslik || "", url: d.egpUrl || "", kanal: d.egpKanal || "", gorsel: d.egpGorsel || ""});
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
    if ((olay.key === "Enter" || olay.key === " ") && olay.target.matches?.("[role=button]")) {
      olay.preventDefault(); calistir(olay.target, olay);
    }
  });
  // Ayın önerileri kaydırıldıkça alttaki noktalar
  kok.addEventListener("scroll", (olay) => {
    const satir = olay.target;
    if (!satir?.classList?.contains("egp-oneri-satir")) return;
    const noktalar = satir.nextElementSibling?.querySelectorAll?.("i");
    if (!noktalar?.length) return;
    const genislik = (satir.firstElementChild?.offsetWidth || 246) + 10;
    const son = satir.scrollLeft + satir.clientWidth >= satir.scrollWidth - 4;
    const n = son ? noktalar.length - 1 : Math.round(satir.scrollLeft / genislik);
    noktalar.forEach((i, k) => i.classList.toggle("on", k === n));
  }, true);
}

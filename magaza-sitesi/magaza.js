// ═══════════════════════════════════════════════════════════════════
// OKUL MAĞAZASI · VELİ EKRANI — store.bircicekkoleji.com          (Aralık 2026)
//
// • Giriş: portalla aynı Google hesabı. veliler/{email} onaylı veli değilse içeri alınmaz.
//   Personel hesabıyla girilirse yalnızca önizleme (talep gönderilemez).
// • Veri: magazaAyar/genel, magazaUrunleri, magazaTalepleri (yalnız velinin kendi talepleri).
// • Satış yok: veli talep gönderir; okul portaldaki Mağaza bölümünden onaylar,
//   hazırlar, ödemeyi okulda alıp teslim eder.
// • Yeni talepte okula ve veliye e-posta (portalla aynı Brevo proxy'si).
// ═══════════════════════════════════════════════════════════════════
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, updateDoc, collection, query, where, onSnapshot, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import * as K from "./cekirdek.mjs?v=3";
import { ill } from "./cizimler.mjs?v=1";

const firebaseConfig = {
  apiKey: "AIzaSyARlqAoh-HRBC9xPwj7qRgG-IuZFSH39Uc",
  authDomain: "bcka-site.firebaseapp.com",
  projectId: "bcka-site",
  storageBucket: "bcka-site.firebasestorage.app",
  messagingSenderId: "736581475783",
  appId: "1:736581475783:web:5729a05ed4d05f1d1d0de2"
};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const OKUL_MAIL = "eposta@bircicekkoleji.com";
const MAIL_PROXY = "https://script.google.com/macros/s/AKfycbwUNvVhTCvxUKOMtbFJ4_UASBo8-sgT13qT_9tWeYKZR3IYaYKUhGdSaGgGaaqMaZLf/exec";
const PORTAL = "https://portal.bircicekkoleji.com";
const ARSIV = ["arsiv", "arşiv", "pasif", "ayrildi", "ayrıldı", "mezun"];

const $ = s => document.querySelector(s);
const appEl = $("#app"), hdr = $("#hdr"), modal = $("#modal"), toastEl = $("#toast");

function TL(n) { return (Number(n) || 0).toLocaleString("tr-TR") + " TL"; }
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function tarihAl(x) { if (!x) return null; if (typeof x.toDate === "function") return x.toDate(); const d = new Date(x); return isNaN(d) ? null : d; }
function tarih(d) { d = tarihAl(d); return d ? new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(d) : ""; }
function gunAy(d) { d = tarihAl(d); return d ? new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long" }).format(d) : ""; }
function icons() { if (window.lucide && window.lucide.createIcons) { try { window.lucide.createIcons(); } catch (e) { /* ikon kütüphanesi yüklenemezse sayfa yine çalışır */ } } }
function ilkAd(s) { return String(s || "").trim().split(/\s+/)[0] || ""; }

// ── Durum ──────────────────────────────────────────────────────────
const S = {
  asama: "yukleniyor",           // yukleniyor | giris | yetkisiz | hazir | hata
  girisHata: "", user: null, onizleme: false,
  veli: { email: "", ad: "" }, cocuklar: [],
  urunler: [], ayar: K.ayarBirlestir(null), talepler: [], veriHazir: { urun: false, ayar: false },
  view: "magaza", reyon: "tumu", alt: "hepsi", urunId: null, f: {}, liste: [],
  c: { teslim: "danisma", hedefCocuk: null, not: "" }, aktifCocuk: null,
  sonTalep: null, geriNo: null, gonderiliyor: false, gonderHata: ""
};
let dinleyiciler = [];
function dinleyicileriKapat() { dinleyiciler.forEach(f => { try { f(); } catch (e) { /* zaten kapalı */ } }); dinleyiciler = []; }

const bul = id => S.urunler.find(u => u.id === id);
const cocuk = id => S.cocuklar.find(c => c.id === id);
const talep = no => S.talepler.find(o => o.no === no);
const aktifTurler = () => K.TURLER.filter(t => S.ayar.reyon[t]);
const gorunen = () => K.gorunenUrunler(S.urunler, S.ayar);
const turUrun = t => gorunen().filter(u => u.tur === t);
const talepAcik = () => S.ayar.talep && !S.onizleme;
function altAd(tur, k) { const a = K.TUR[tur].alt.find(x => x[0] === k); return a ? a[1] : k; }
function telefon() { return esc(S.ayar.telefon); }

// Talep listesi sekme kapanana kadar saklanır (hesaba özel)
function listeAnahtar() { return "magazaListe:" + S.veli.email; }
function listeKaydet() { try { sessionStorage.setItem(listeAnahtar(), JSON.stringify(S.liste)); } catch (e) { /* gizli sekme */ } }
function listeYukle() { try { const v = JSON.parse(sessionStorage.getItem(listeAnahtar()) || "[]"); S.liste = Array.isArray(v) ? v : []; } catch (e) { S.liste = []; } }

// Çocukların son kıyafet bedeni, önceki taleplerinden
function sonBedenleriGuncelle() {
  S.cocuklar.forEach(c => {
    const ls = S.talepler.filter(o => !["iptal", "red"].includes(o.durum))
      .sort((a, b) => (tarihAl(b.olusturuldu) || 0) - (tarihAl(a.olusturuldu) || 0));
    for (const o of ls) {
      const l = (o.satirlar || []).find(x => x.ogrenciId === c.id && x.tur === "kiyafet" && K.BEDEN.includes(x.beden));
      if (l) { c.sonBeden = l.beden; return; }
    }
    c.sonBeden = null;
  });
}

// ── Görseller ─────────────────────────────────────────────────────
function gorsel(u) {
  if (u && u.foto && /^https:\/\//.test(u.foto)) return '<img src="' + esc(u.foto) + '" alt="" loading="lazy">';
  return ill(u && u.ill, u && u.renk, u && u.ad);
}
const LOGO = '<span class="mark logo"><img src="logo-daire.png" alt=""></span>';
const LOGO_BUYUK = '<span class="mark big logo"><img src="logo-daire.png" alt="Bir Çiçek Koleji"></span>';

// ── Başlık ────────────────────────────────────────────────────────
function listeAdet() { return S.liste.reduce((t, l) => t + (l.adet || 1), 0); }
function renderHeader() {
  const brand = '<button class="brand" type="button" data-act="git" data-v="magaza">' + LOGO + '<span class="brand-name">Bir Çiçek Koleji<span class="brand-sub">Okul mağazası</span></span></button>';
  let nav = "";
  if (S.asama === "hazir") {
    const acik = S.talepler.filter(o => ["talep", "onaylandi", "hazir"].includes(o.durum)).length;
    const bas = (S.veli.ad || S.veli.email || "?").charAt(0).toLocaleUpperCase("tr-TR");
    nav = '<nav class="nav" aria-label="Mağaza">' + navBtn("magaza", "store", "Ürünler", 0) +
      (S.onizleme ? "" : navBtn("talepler", "receipt", "Taleplerim", acik)) +
      (talepAcik() ? navBtn("liste", "clipboard-list", "Talep listesi", listeAdet()) : "") +
      '<span class="user"><span class="avatar" aria-hidden="true" title="' + esc(S.veli.email) + '">' + esc(bas) + '</span><button class="icon-btn" type="button" data-act="cikis" aria-label="Çıkış yap" title="Çıkış yap"><i data-lucide="log-out"></i></button></span></nav>';
  } else if (S.asama === "yetkisiz") {
    nav = '<nav class="nav"><span class="user"><button class="icon-btn" type="button" data-act="cikis" aria-label="Çıkış yap" title="Çıkış yap"><i data-lucide="log-out"></i></button></span></nav>';
  }
  hdr.innerHTML = brand + nav;
}
function navBtn(v, ikon, ad, sayi) {
  const cur = S.view === v || (v === "magaza" && (S.view === "urun" || S.view === "paket")) || (v === "talepler" && S.view === "gonderildi");
  return '<button type="button" class="nav-btn" data-act="git" data-v="' + v + '"' + (cur ? ' aria-current="page"' : "") + ' aria-label="' + ad + (sayi ? " (" + sayi + ")" : "") + '"><i data-lucide="' + ikon + '"></i><span class="lbl">' + ad + "</span>" + (sayi ? '<span class="count">' + sayi + "</span>" : "") + "</button>";
}

// ── Giriş: dışarıdan bakan bilgilendirme sayfası ──────────────────
function vGiris() {
  const hata = S.girisHata ? '<p class="alert danger"><i data-lucide="circle-alert"></i><span>' + esc(S.girisHata) + "</span></p>" : "";
  const aski = '<div class="aski" aria-hidden="true">' + ["tshirt", "jacket", "vest", "pants", "hat"].map(a => '<span class="askida">' + ill(a) + "</span>").join("") + "</div>";
  return '<section class="login">' + aski + '<div class="login-card">' + LOGO_BUYUK +
    '<div class="stack" style="gap:8px"><p class="eyebrow">Bir Çiçek Koleji · Okul mağazası</p><h1>Bu sayfa yalnızca Bir Çiçek Koleji ailelerine açıktır</h1>' +
    '<p class="muted">Velilerimiz burada okul kıyafetlerinin hangi bedenlerde okulda bulunduğunu ve fiyatlarını görür, ihtiyaç duyduğu ürün için okula talep gönderir. Burada satış yapılmaz; ödeme ve teslim okulda gerçekleşir.</p></div>' +
    '<button type="button" class="btn btn-google" data-act="giris" id="btn-google"><i data-lucide="log-in"></i>Velimizseniz portal hesabınızla giriş yapın</button>' + hata +
    '<ul class="why"><li><i data-lucide="lock-keyhole"></i><span>Portala girdiğiniz Google hesabı yeterli; yeni şifre gerekmez.</span></li>' +
    '<li><i data-lucide="eye-off"></i><span>Ürünler ve fiyatlar yalnızca giriş yapan velilere görünür. Sayfa arama motorlarında listelenmez.</span></li></ul>' +
    '<div class="outsider"><h2>Velimiz değil misiniz?</h2><p class="muted">Okulumuzu tanımak ve tanışma randevusu almak için web sitemize göz atabilir ya da bizi arayabilirsiniz.</p>' +
    '<div class="row"><a class="btn ghost sm" href="https://bircicekkoleji.com" target="_blank" rel="noopener"><i data-lucide="globe"></i>bircicekkoleji.com</a><span class="phone"><i data-lucide="phone"></i><span class="num">' + telefon() + "</span></span></div></div>" +
    "</div></section>";
}
function vYetkisiz() {
  return '<section class="login"><div class="login-card">' + LOGO_BUYUK +
    '<div class="stack" style="gap:8px"><p class="eyebrow">Giriş yapılamadı</p><h1>Bu hesap Bir Çiçek Koleji portalında kayıtlı değil</h1>' +
    '<p class="muted"><strong>' + esc(S.veli.email) + "</strong> adresiyle giriş yaptınız. Portalda kullandığınız Google hesabıyla yeniden deneyin. Sorun sürerse okulu arayın: <span class=\"num\">" + telefon() + "</span>.</p></div>" +
    '<button type="button" class="btn" data-act="cikisGiris"><i data-lucide="repeat"></i>Başka hesapla giriş yap</button>' +
    '<a class="btn ghost" href="' + PORTAL + '" target="_blank" rel="noopener"><i data-lucide="external-link"></i>Portala git</a></div></section>';
}
function vYukleniyor(m) { return '<div class="yukleniyor"><div class="donen"></div><p>' + esc(m || "Yükleniyor…") + "</p></div>"; }
function vHata(m) {
  return '<div class="empty"><i data-lucide="wifi-off"></i><h2>Sayfa yüklenemedi</h2><p class="muted">' + esc(m || "Bağlantınızı kontrol edip sayfayı yenileyin.") + '</p><button type="button" class="btn" data-act="yenile"><i data-lucide="refresh-ccw"></i>Yenile</button></div>';
}

// ── Ürünler ───────────────────────────────────────────────────────
function stokOzetHtml(u) { const o = K.stokOzet(u); return '<span class="dot' + (o.seviye === "ok" ? "" : " " + o.seviye) + '"></span>' + o.metin; }
function kartMeta(u) {
  if (K.isK(u)) { const b = K.bedenler(u); return (b.length === 1 ? K.bedenEtiket(u, b[0]) : b[0] + "–" + b[b.length - 1]) + " · " + stokOzetHtml(u); }
  if (u.tur === "materyal") return esc(u.yas || "") + " · " + stokOzetHtml(u);
  return esc(u.yas || "") + (u.kapak ? " · " + esc(u.kapak) : "") + " · " + stokOzetHtml(u);
}
function kartEtiket(u) {
  if (K.isK(u)) return S.ayar.nakis && u.nakis ? '<span class="tag">İsim işlenebilir</span>' : "";
  if (u.tur === "materyal") return u.alt ? '<span class="tag">' + esc(u.alt) + "</span>" : "";
  return u.kulup ? '<span class="tag"><i data-lucide="book-heart"></i>Kitap Kulübü</span>' : "";
}
function kart(u) {
  return '<button type="button" class="pcard" data-act="urunAc" data-id="' + esc(u.id) + '" data-alt="' + esc(u.alt || "") + '" data-tur="' + esc(u.tur) + '"><div class="pimg">' + gorsel(u) + kartEtiket(u) + '</div><div class="pbody"><h3>' + esc(u.ad) + '</h3><p class="price">' + TL(u.fiyat) + '</p><p class="stock">' + kartMeta(u) + "</p></div></button>";
}
function izgara(ls) {
  const n = ls.length, cols = n >= 4 ? (n % 4 === 0 ? 4 : n % 3 === 0 ? 3 : 4) : 3;
  return '<div class="grid" style="--cols:' + cols + '">' + ls.map(kart).join("") + "</div>";
}
function paket() { return S.ayar.paket; }
function paketGorunur() { const p = paket(); return !!p && S.ayar.reyon.kiyafet && p.parcalar.every(pp => { const u = bul(pp.id); return u && u.aktif !== false; }); }
function paketBanner() {
  if (!paketGorunur()) return "";
  const p = paket(), lf = K.paketListeFiyat(p, bul);
  const avantaj = lf > p.fiyat ? '<span class="strike">' + TL(lf) + '</span><span class="save">' + TL(lf - p.fiyat) + " avantaj</span>" : "";
  return '<article class="bundle"><div class="pimg">' + ill("bundle") + '</div><div class="bundle-body"><p class="eyebrow">Okula yeni başlayanlar için</p><h2>' + esc(p.ad) + '</h2><ul class="parts">' +
    p.parcalar.map(pp => "<li>" + (pp.adet > 1 ? pp.adet + " × " : "") + esc(K.parcaAd(pp, bul)) + "</li>").join("") +
    '</ul><div class="price-row"><span class="price big">' + TL(p.fiyat) + "</span>" + avantaj + '</div><div class="row"><button type="button" class="btn" data-act="paketAc"><i data-lucide="package"></i>Paketi incele</button></div></div></article>';
}
function ustNot() {
  const onizleme = S.onizleme ? '<div class="notice"><i data-lucide="eye"></i><div><strong>Personel önizlemesi.</strong> Velilerin gördüğü ekran budur. Personel hesabıyla talep gönderilemez; talepleri portaldaki Mağaza bölümünden yönetirsiniz.</div></div>' : "";
  if (S.ayar.talep) return onizleme + '<div class="notice"><i data-lucide="calendar-clock"></i><div>' + (S.ayar.duyuru ? esc(S.ayar.duyuru) : "<strong>Talebiniz okula ulaşır.</strong> Okul onaylayınca ve paketiniz hazır olunca e-postayla haber verilir. Ödeme ve teslim okulda yapılır.") + "</div></div>";
  return onizleme + '<div class="notice"><i data-lucide="info"></i><div><strong>Burada okuldaki ürünleri ve fiyatlarını görebilirsiniz.</strong> Almak istediğiniz ürün için danışmaya uğrayın ya da okulu arayın: <span class="num">' + telefon() + "</span>.</div></div>";
}
function bolum(t, baslikli) {
  const tum = turUrun(t), ls = tum.filter(u => S.alt === "hepsi" || u.alt === S.alt);
  const subs = '<div class="subcats" role="group" aria-label="Alt kategoriler"><button type="button" class="subcat" data-act="altSec" data-k="hepsi" aria-pressed="' + (S.alt === "hepsi") + '">Hepsi</button>' +
    K.TUR[t].alt.filter(a => tum.some(u => u.alt === a[0])).map(a => '<button type="button" class="subcat" data-act="altSec" data-k="' + esc(a[0]) + '" aria-pressed="' + (S.alt === a[0]) + '">' + a[1] + "</button>").join("") + "</div>";
  let h = '<section class="sec"><div class="sec-head"><div>' + (baslikli ? "<h2>" + K.TUR[t].ad + "</h2>" : "") + '<p class="muted">' + K.TUR[t].intro + "</p></div></div>" + subs +
    (t === "kiyafet" && S.alt === "hepsi" ? paketBanner() : "") + (ls.length ? izgara(ls) : '<div class="empty"><p class="muted">Bu kategoride ürün yok.</p></div>') + "</section>";
  if (t === "kitap" && tum.some(u => u.kulup)) h += '<section class="preloved"><i data-lucide="book-heart"></i><div><p class="eyebrow">Kitap Kulübü</p><h2>Ayın kitabı burada</h2><p class="muted" style="max-width:70ch">Anneler Kitap Kulübü’nün her ay okuduğu kitap bu bölümde “Kitap Kulübü” etiketiyle yer alır. Talep ederseniz buluşmadan önce okulda teslim alabilirsiniz.</p></div></section>';
  return h;
}
function vMagaza() {
  if (!S.veriHazir.urun || !S.veriHazir.ayar) return vYukleniyor("Ürünler yükleniyor…");
  const akt = aktifTurler().filter(t => turUrun(t).length);
  if (S.reyon !== "tumu" && !akt.includes(S.reyon)) S.reyon = "tumu";
  // Çocuklar, kıyafete dikilen isim etiketi gibi
  const kids = S.cocuklar.map(c => '<span class="kid isim-etiketi"><strong>' + esc(c.ad) + "</strong><span>" + esc(c.sinif || "") + (c.sonBeden ? " · son talep " + c.sonBeden + " beden" : "") + "</span></span>").join("");
  const merhaba = S.onizleme ? "Mağaza önizlemesi" : "Merhaba " + esc(ilkAd(S.veli.ad) || "");
  let html = '<section class="hello"><div><p class="eyebrow">Hoş geldiniz</p><h1>' + merhaba + '</h1><p class="muted">' + (akt.length === 1 && akt[0] === "kiyafet" ? "Okul kıyafetlerinde hangi bedenlerin okulda olduğunu buradan görebilirsiniz." : "Okuldaki ürünleri ve fiyatlarını buradan görebilirsiniz.") + '</p></div><div class="kids">' + kids + "</div></section>" + ustNot();
  if (!akt.length) return html + '<div class="empty"><i data-lucide="store"></i><h2>Şu an listelenen ürün yok</h2><p class="muted">Okul ürünleri yeniden açtığında burada göreceksiniz.</p></div>';
  if (akt.length === 1) html += bolum(akt[0], true);
  else {
    const reyonBtn = (k, ad, ikon) => '<button type="button" class="cat" data-act="reyon" data-k="' + k + '" aria-pressed="' + (S.reyon === k) + '">' + (ikon ? '<i data-lucide="' + ikon + '"></i>' : "") + ad + "</button>";
    html += '<div class="cats" role="group" aria-label="Bölümler">' + reyonBtn("tumu", "Tümü") + akt.map(t => reyonBtn(t, K.TUR[t].ad, K.TUR[t].ikon)).join("") + "</div>";
    if (S.reyon === "tumu") {
      html += '<div class="depts" style="--n:' + akt.length + '">' + akt.map(t => '<button type="button" class="dept" data-act="reyon" data-k="' + t + '"><span class="dimg">' + ill(K.TUR[t].ill) + "</span><span><strong>" + K.TUR[t].ad + "</strong><small>" + turUrun(t).length + " ürün · " + K.TUR[t].kart + "</small></span></button>").join("") + "</div>";
      akt.forEach(t => {
        const ls = turUrun(t);
        html += '<section class="sec"><div class="sec-head"><div><p class="eyebrow">' + ls.length + " ürün</p><h2>" + K.TUR[t].ad + '</h2><p class="muted">' + K.TUR[t].intro + '</p></div><button type="button" class="link see-all" data-act="reyon" data-k="' + t + '">Tümünü gör<i data-lucide="arrow-right"></i></button></div>' +
          (t === "kiyafet" ? paketBanner() : "") + izgara(ls.slice(0, 4)) + "</section>";
      });
    } else html += bolum(S.reyon, true);
  }
  if (S.ayar.talep) html += '<section class="flow"><div><p class="eyebrow">Talep süreci</p><h2>Talebiniz nasıl ilerler?</h2></div><ol class="steps">' +
    '<li><span class="who">Veli</span><strong>Talep gönderirsiniz</strong>Ürünü çocuğunuzun adına ve bedenine göre seçip talep listenizden okula gönderirsiniz.</li>' +
    '<li><span class="who">Okul</span><strong>Talebi onaylar</strong>Okul stok durumuna bakar ve ürünleri sizin için ayırır.</li>' +
    '<li><span class="who">Okul</span><strong>Paketi hazırlar</strong>Ürünler çocuğunuzun adıyla hazırlanır; hazır olunca e-postayla haber verilir.</li>' +
    '<li><span class="who">Veli</span><strong>Ödemeyi okulda yaparsınız</strong>Danışmada, okulun size bildirdiği şekilde.</li>' +
    '<li><span class="who">Okul</span><strong>Teslim edilir</strong>Danışmadan alırsınız ya da paket çocuğunuzun çantasına konur.</li></ol></section>';
  return html;
}

// ── Ürün sayfaları ────────────────────────────────────────────────
function kidOpts() {
  return S.cocuklar.map(k => '<button type="button" class="opt kid-opt" data-act="fCocuk" data-id="' + esc(k.id) + '" aria-pressed="' + (S.f.cocuk === k.id) + '"><span class="avatar" aria-hidden="true">' + esc(k.ad.charAt(0)) + "</span><span><strong>" + esc(k.ad) + '</strong><small style="display:block">' + esc(k.sinif || "") + "</small></span></button>").join("");
}
function talepSatiri(birim, etiket, adetli) {
  if (S.onizleme) return '<div class="note-box"><span class="eyebrow"><i data-lucide="eye"></i>Önizleme</span><p>Veliler burada “Talep listesine ekle” düğmesini görür.</p></div>';
  if (!S.ayar.talep) return '<div class="note-box"><span class="eyebrow"><i data-lucide="phone"></i>Nasıl alırım?</span><p>Bu ürün için danışmaya uğrayın ya da okulu arayın: <span class="num">' + telefon() + "</span>. Ödeme ve teslim okulda yapılır.</p></div>";
  return '<div class="buy-row">' + (adetli === false ? "" : '<span class="stepper" aria-label="Adet"><button type="button" data-act="fAdet" data-d="-1" aria-label="Azalt"><i data-lucide="minus"></i></button><span class="num" id="f-adet">' + S.f.adet + '</span><button type="button" data-act="fAdet" data-d="1" aria-label="Artır"><i data-lucide="plus"></i></button></span>') +
    '<button type="button" class="btn" data-act="listeyeEkle" id="btn-ekle"><i data-lucide="clipboard-list"></i>' + (etiket || "Talep listesine ekle") + ' · <span class="num">' + TL(birim * (adetli === false ? 1 : S.f.adet)) + "</span></button></div>" +
    (S.f.hata ? '<p class="alert danger"><i data-lucide="circle-alert"></i><span>' + esc(S.f.hata) + "</span></p>" : "");
}
function geri() { return '<button type="button" class="back" data-act="git" data-v="magaza"><i data-lucide="chevron-left"></i>' + (S.reyon === "tumu" || aktifTurler().length === 1 ? "Ürünler" : K.TUR[S.reyon].ad) + "</button>"; }
const TESLIM_NOTU = "<span><strong>Ödeme ve teslim:</strong> Okulda yapılır. Ürün danışmadan teslim edilir ya da çocuğunuzun çantasına konur.</span>";
function oneriMetin(u, c) {
  if (!c) return "";
  if (u && K.bedenler(u).length === 1) return "";
  const b = K.oneriBeden(u, c);
  if (!b) return "Emin değilseniz danışmadaki deneme bedenleriyle deneyebilirsiniz.";
  if (u && Array.isArray(u.bedenler) && u.bedenler.length) return esc(c.ad) + " için " + b + " öneriyoruz (" + K.bedenEtiket(u, b) + ").";
  if (c.sonBeden) return esc(c.ad) + " için " + b + " öneriyoruz. Geçen talebiniz " + c.sonBeden + " bedendi; okul kıyafeti bütün yıl giyildiği için büyüme payı bırakın.";
  return esc(c.ad) + " için yaşına göre " + b + " öneriyoruz. Emin değilseniz danışmadaki deneme bedenleriyle deneyebilirsiniz.";
}
function vUrun() {
  const u = bul(S.urunId);
  if (!u || u.aktif === false || !S.ayar.reyon[u.tur]) { S.view = "magaza"; return vMagaza(); }
  if (u.tur === "materyal") return vMateryal(u);
  if (u.tur === "kitap") return vKitap(u);
  return vKiyafet(u);
}
function nakisAlani(acik, metin, ipucu) {
  if (!acik || !talepAcik()) return "";
  const f = S.f;
  return '<div class="field"><label class="switch"><input type="checkbox" id="f-nakis" data-f="nakis"' + (f.nakis ? " checked" : "") + "> " + metin + "</label>" +
    (f.nakis ? '<div class="nakis-box"><label class="label" for="f-nakisAd">İşlenecek isim</label><input class="input" id="f-nakisAd" data-f="nakisAd" maxlength="12" value="' + esc(f.nakisAd) + '"><p class="hint">' + ipucu + "</p></div>" : "") + "</div>";
}
function vKiyafet(u) {
  const f = S.f, c = cocuk(f.cocuk), tek = K.bedenler(u).length === 1, nakisAcik = S.ayar.nakis && u.nakis;
  const sizeBtns = K.bedenler(u).map(b => {
    const st = K.stokSay(u, b), kapali = st === 0 && !u.onSiparis;
    const ek = st === 0 ? (u.onSiparis ? "<em>tedarik</em>" : "<em>okulda yok</em>") : st <= 2 ? "<em>son " + st + "</em>" : "";
    return '<button type="button" class="size" data-act="fBeden" data-b="' + esc(b) + '" aria-pressed="' + (f.beden === b) + '"' + (kapali ? " disabled" : "") + "><b>" + esc(b) + "</b><small>" + esc(K.bedenEtiket(u, b)) + "</small>" + ek + "</button>";
  }).join("");
  const tedarik = f.beden && !(K.stokSay(u, f.beden) > 0);
  return geri() + '<div class="pd"><div class="pd-img" data-alt="' + esc(u.alt || "") + '">' + gorsel(u) + '</div><div class="pd-info">' +
    '<div><p class="eyebrow">Okul kıyafeti · ' + esc(altAd("kiyafet", u.alt)) + "</p><h1>" + esc(u.ad) + '</h1><p class="price big">' + TL(u.fiyat) + '</p><p class="muted">' + esc(u.aciklama) + "</p></div>" +
    (u.bagimsiz ? '<p class="indep"><i data-lucide="hand"></i><span><strong>Kendi giyebilir.</strong> ' + esc(u.bagimsiz) + "</span></p>" : "") +
    (talepAcik() ? '<div class="field"><span class="label">Kimin için?</span><div class="seg">' + kidOpts() + "</div></div>" : "") +
    (tek ? '<p class="stock">' + stokOzetHtml(u) + "</p>" : '<div class="field"><div class="label-row"><span class="label">' + (talepAcik() ? "Beden" : "Okuldaki bedenler") + "</span>" + (Array.isArray(u.bedenler) && u.bedenler.length ? "" : '<button type="button" class="link" data-act="bedenTablo"><i data-lucide="ruler"></i>Beden tablosu</button>') + '</div><div class="sizes">' + sizeBtns + "</div>" +
      (talepAcik() ? '<p class="hint">' + oneriMetin(u, c) + "</p>" : "") +
      (tedarik ? '<p class="alert warn"><i data-lucide="clock"></i><span>Bu beden şu an okulda yok. Talep gönderirseniz okul tedarik edince haber verir.</span></p>' : "") + "</div>") +
    nakisAlani(nakisAcik, "İsim işlensin (+" + TL(S.ayar.nakisUcret) + ")", "En fazla 12 harf. İsim işlenen ürünün bedeni değiştirilemez.") +
    talepSatiri((Number(u.fiyat) || 0) + (nakisAcik && f.nakis ? S.ayar.nakisUcret : 0)) +
    '<div class="facts">' + (u.bakim ? "<span><strong>Bakım:</strong> " + esc(u.bakim) + "</span>" : "") + TESLIM_NOTU + "<span><strong>Beden değişimi:</strong> Yıkanmamış ve etiketi duran ürünlerde teslimden sonra 14 gün içinde okulda beden değiştirilir.</span></div></div></div>";
}
function stokNotu(u) {
  const n = K.stokSay(u);
  if (n > 2) return '<p class="stock">' + stokOzetHtml(u) + "</p>";
  if (n > 0) return '<p class="hint">Okulda son ' + n + " adet var.</p>";
  return u.onSiparis ? '<p class="alert warn"><i data-lucide="clock"></i><span>Şu an okulda yok. Talep gönderirseniz okul tedarik edince haber verir.</span></p>' : '<p class="alert danger"><i data-lucide="circle-alert"></i><span>Şu an okulda yok.</span></p>';
}
function talepEdilebilir(u) { return K.isK(u) || K.stokSay(u) > 0 || u.onSiparis; }
function vMateryal(u) {
  const spec = [["İçindekiler", u.icindekiler], ["Malzeme", u.malzeme], ["Ölçü", u.olcu]].filter(x => x[1]);
  return geri() + '<div class="pd"><div class="pd-img">' + gorsel(u) + '</div><div class="pd-info">' +
    '<div><p class="eyebrow">Montessori materyali · ' + esc(u.alt) + "</p><h1>" + esc(u.ad) + '</h1><p class="price big">' + TL(u.fiyat) + '</p><p class="muted">' + esc(u.aciklama) + "</p></div>" +
    '<div class="chips"><span><i data-lucide="blocks"></i>' + esc(u.alt) + "</span>" + (u.yas ? '<span><i data-lucide="users"></i>' + esc(u.yas) + "</span>" : "") + "</div>" +
    (u.neIse ? '<div class="block-t"><h2>Ne işe yarar?</h2><p>' + esc(u.neIse) + "</p></div>" : "") +
    (Array.isArray(u.sunum) && u.sunum.length ? '<div class="block-t"><h2>Evde nasıl sunulur?</h2><ol class="howto">' + u.sunum.map(s => "<li><span>" + esc(s) + "</span></li>").join("") + "</ol></div>" : "") +
    (spec.length ? '<dl class="spec">' + spec.map(x => "<div><dt>" + x[0] + "</dt><dd>" + esc(x[1]) + "</dd></div>").join("") + "</dl>" : "") +
    (u.kucukParca ? '<p class="alert warn"><i data-lucide="triangle-alert"></i><span>Küçük parça içerir. 3 yaşından küçük çocuklar için uygun değildir.</span></p>' : "") +
    (u.uyari ? '<p class="alert info"><i data-lucide="info"></i><span>' + esc(u.uyari) + "</span></p>" : "") +
    stokNotu(u) + (talepEdilebilir(u) ? talepSatiri(Number(u.fiyat) || 0) : "") +
    '<div class="facts">' + TESLIM_NOTU + "<span>Uzun ya da kırılabilir parçalar danışmadan teslim edilir.</span></div></div></div>";
}
function vKitap(u) {
  const spec = [["Yazar", u.yazar], ["Yayınevi", u.yayinevi], ["Sayfa", u.sayfa], ["Kapak", u.kapak], ["Boyut", u.olcu]].filter(x => x[1]);
  return geri() + '<div class="pd"><div class="pd-img">' + gorsel(u) + '</div><div class="pd-info">' +
    '<div><p class="eyebrow">Kitap · ' + esc(altAd("kitap", u.alt)) + "</p><h1>" + esc(u.ad) + '</h1><p class="price big">' + TL(u.fiyat) + '</p><p class="muted">' + esc(u.aciklama) + "</p></div>" +
    '<div class="chips">' + (u.yas ? '<span><i data-lucide="users"></i>' + esc(u.yas) + "</span>" : "") + (u.sayfa ? '<span><i data-lucide="book-open"></i>' + esc(u.sayfa) + " sayfa</span>" : "") + (u.kapak ? "<span>" + esc(u.kapak) + "</span>" : "") + "</div>" +
    (u.kulup ? '<div class="note-box"><span class="eyebrow"><i data-lucide="book-heart"></i>Kitap Kulübü</span><p>Anneler Kitap Kulübü’nün bu ayki kitabı. Okuyup buluşmaya gelebilirsiniz; tarih portalda duyurulur.</p></div>' : "") +
    (u.neden ? '<div class="note-box"><span class="eyebrow"><i data-lucide="message-circle"></i>Neden seçtik?</span><p>' + esc(u.neden) + "</p></div>" : "") +
    (u.alt === "cocuk" && Array.isArray(u.sorular) && u.sorular.length ? '<div class="block-t"><h2>Okurken sorabilirsiniz</h2><ul class="qlist">' + u.sorular.map(q => "<li>" + esc(q) + "</li>").join("") + "</ul></div>" : "") +
    (spec.length ? '<dl class="spec">' + spec.map(x => "<div><dt>" + x[0] + "</dt><dd>" + esc(x[1]) + "</dd></div>").join("") + "</dl>" : "") +
    stokNotu(u) + (talepEdilebilir(u) ? talepSatiri(Number(u.fiyat) || 0) : "") +
    '<div class="facts">' + TESLIM_NOTU + "</div></div></div>";
}
function vPaket() {
  const p = paket();
  if (!paketGorunur()) { S.view = "magaza"; return vMagaza(); }
  const f = S.f, c = cocuk(f.cocuk), nakisAcik = S.ayar.nakis;
  const sizeBtns = K.BEDEN.map(b => { const d = K.paketDurum(p, bul, b); return '<button type="button" class="size" data-act="fBeden" data-b="' + b + '" aria-pressed="' + (f.beden === b) + '"' + (d.kapali ? " disabled" : "") + "><b>" + b + "</b><small>" + K.BEDEN_YAS[b] + "</small>" + (d.kapali ? "<em>eksik parça</em>" : d.eksik.length ? "<em>kısmen tedarik</em>" : "") + "</button>"; }).join("");
  const nSay = K.paketNakisSayi(p, bul), birim = (Number(p.fiyat) || 0) + (nakisAcik && f.nakis ? S.ayar.nakisUcret * nSay : 0), lf = K.paketListeFiyat(p, bul);
  const d = f.beden ? K.paketDurum(p, bul, f.beden) : { eksik: [] };
  const parts = p.parcalar.map(pp => { const u = bul(pp.id); return "<li><span>" + (pp.adet > 1 ? pp.adet + " × " : "") + esc(K.parcaAd(pp, bul)) + '</span><span class="num muted">' + TL(u.fiyat * pp.adet) + "</span></li>"; }).join("");
  const avantaj = lf > p.fiyat ? '<span class="strike">' + TL(lf) + '</span><span class="save">' + TL(lf - p.fiyat) + " avantaj</span>" : "";
  return geri() + '<div class="pd"><div class="pd-img">' + ill("bundle") + '</div><div class="pd-info">' +
    '<div><p class="eyebrow">Okul kıyafeti · Paket</p><h1>' + esc(p.ad) + '</h1><div class="price-row"><span class="price big">' + TL(p.fiyat) + "</span>" + avantaj + '</div><p class="muted">' + esc(p.aciklama || "") + "</p></div>" +
    '<div class="panel" style="padding:14px"><span class="label">Pakette neler var?</span><ul class="items">' + parts + "</ul></div>" +
    (talepAcik() ? '<div class="field"><span class="label">Kimin için?</span><div class="seg">' + kidOpts() + "</div></div>" : "") +
    '<div class="field"><div class="label-row"><span class="label">' + (talepAcik() ? "Beden" : "Okuldaki bedenler") + '</span><button type="button" class="link" data-act="bedenTablo"><i data-lucide="ruler"></i>Beden tablosu</button></div><div class="sizes">' + sizeBtns + "</div>" +
    (talepAcik() ? '<p class="hint">' + oneriMetin(null, c) + "</p>" : "") +
    (d.eksik.length ? '<p class="alert warn"><i data-lucide="clock"></i><span>Bu bedende ' + esc(d.eksik.join(", ")) + " şu an okulda yok. Paketin geri kalanı hemen, o parça tedarik edilince hazırlanır.</span></p>" : "") + "</div>" +
    nakisAlani(nakisAcik && nSay > 0, "İsim işlensin (" + nSay + " parçaya, +" + TL(S.ayar.nakisUcret * nSay) + ")", "İsim işlenebilen parçalara işlenir.") +
    talepSatiri(birim, "Paketi talep listesine ekle", false) + "</div></div>";
}

// ── Talep listesi ─────────────────────────────────────────────────
function satirBirim(l) {
  if (l.tip === "paket") { const p = paket(); return p ? (Number(p.fiyat) || 0) + (l.nakisAd ? S.ayar.nakisUcret * K.paketNakisSayi(p, bul) : 0) : 0; }
  const u = bul(l.id); return u ? (Number(u.fiyat) || 0) + (l.nakisAd ? S.ayar.nakisUcret : 0) : 0;
}
function satirGecerli(l) {
  if (l.tip === "paket") return paketGorunur();
  const u = bul(l.id); return !!u && u.aktif !== false && !!S.ayar.reyon[u.tur];
}
function satirGorsel(l) { return l.tip === "paket" ? ill("bundle") : gorsel(bul(l.id)); }
function satirAd(l) { if (l.tip === "paket") return paket() ? paket().ad : "Paket"; const u = bul(l.id); return u ? u.ad : "Listelenmeyen ürün"; }
function listeSatiri(l) {
  const gecerli = satirGecerli(l);
  const detay = !gecerli ? '<span style="color:var(--danger)">Artık listelenmiyor; çıkarın</span>' : l.tur === "kiyafet" ? K.bedenYaz(l.beden, l.tip === "paket" ? undefined : K.bedenEtiket(bul(l.id), l.beden)) + (l.nakisAd ? " · İsim: " + esc(l.nakisAd) : "") : (l.tur === "materyal" ? "Montessori materyali" : "Kitap");
  const ted = gecerli && l.tip === "urun" && (() => { const u = bul(l.id); return K.stokSay(u, l.beden) < 1; })();
  return '<div class="line"><div class="mini">' + satirGorsel(l) + '</div><div class="line-info"><strong>' + esc(satirAd(l)) + '</strong><span class="sub">' + detay + (ted ? ' · <span style="color:var(--warn)">tedarik edilecek</span>' : "") + "</span>" +
    (l.tip === "paket" ? "" : '<span class="stepper sm" aria-label="Adet"><button type="button" data-act="lAdet" data-k="' + esc(l.key) + '" data-d="-1" aria-label="Azalt"><i data-lucide="minus"></i></button><span class="num">' + l.adet + '</span><button type="button" data-act="lAdet" data-k="' + esc(l.key) + '" data-d="1" aria-label="Artır"><i data-lucide="plus"></i></button></span>') +
    '</div><div class="line-right"><span class="price num">' + TL(satirBirim(l) * l.adet) + '</span><button type="button" class="icon-btn" data-act="lSil" data-k="' + esc(l.key) + '" aria-label="Listeden çıkar"><i data-lucide="trash-2"></i></button></div></div>';
}
function vListe() {
  if (!talepAcik()) return '<h1 style="margin-bottom:18px">Talep listesi</h1><div class="empty"><i data-lucide="phone"></i><h2>Siteden talep şu an kapalı</h2><p class="muted">Almak istediğiniz ürün için danışmaya uğrayın ya da okulu arayın: <span class="num">' + telefon() + '</span>.</p><button type="button" class="btn" data-act="git" data-v="magaza">Ürünlere dön</button></div>';
  if (!S.liste.length) return '<h1 style="margin-bottom:18px">Talep listesi</h1><div class="empty"><i data-lucide="clipboard-list"></i><h2>Talep listeniz boş</h2><p class="muted">Ürün sayfasında bedeni seçip “Talep listesine ekle”ye basın.</p><button type="button" class="btn" data-act="git" data-v="magaza">Ürünlere dön</button></div>';
  let gruplar = S.cocuklar.map(c => {
    const ls = S.liste.filter(l => l.cocuk === c.id);
    if (!ls.length) return "";
    return '<div class="panel"><h2 class="grp"><span class="avatar" aria-hidden="true">' + esc(c.ad.charAt(0)) + "</span>" + esc(c.ad) + ' <span class="muted" style="font-weight:500;font-size:.85rem">· ' + esc(c.sinif || "") + "</span></h2><div>" + ls.map(listeSatiri).join("") + "</div></div>";
  }).join("");
  const digerleri = S.liste.filter(l => !l.cocuk);
  if (digerleri.length) gruplar += '<div class="panel"><h2 class="grp"><span class="avatar" aria-hidden="true"><i data-lucide="package-open"></i></span>Materyal ve kitaplar</h2><div>' + digerleri.map(listeSatiri).join("") + "</div></div>";
  const toplam = S.liste.reduce((t, l) => t + satirBirim(l) * l.adet, 0);
  const c = S.c;
  if (!c.hedefCocuk || !cocuk(c.hedefCocuk)) c.hedefCocuk = (S.liste.find(l => l.cocuk) || { cocuk: S.cocuklar[0].id }).cocuk;
  const radio = (v, ikon, ad, alt) => '<label class="radio"><input type="radio" name="teslim" value="' + v + '" data-c="teslim"' + (c.teslim === v ? " checked" : "") + '><div><strong><i data-lucide="' + ikon + '" style="width:16px;height:16px;vertical-align:-3px;margin-right:4px"></i>' + ad + "</strong><small>" + alt + "</small></div></label>";
  const hedefSec = (digerleri.length && S.cocuklar.length > 1) ? '<div class="field"><span class="label">Materyal ve kitaplar hangi çocuğun adına hazırlansın?</span><div class="seg">' + S.cocuklar.map(k => '<button type="button" class="opt" data-act="hedefCocuk" data-id="' + esc(k.id) + '" aria-pressed="' + (c.hedefCocuk === k.id) + '"><strong>' + esc(k.ad) + "</strong><small>" + esc(k.sinif || "") + "</small></button>").join("") + "</div></div>" : "";
  const hepsiGecerli = S.liste.every(satirGecerli);
  return '<h1 style="margin-bottom:18px">Talep listesi</h1><div class="cart"><div class="stack">' + gruplar + '<p class="hint">Kıyafetler çocuk adına ayrı hazırlanır.</p></div>' +
    '<aside class="panel"><h2>Teslim tercihi</h2>' +
    radio("danisma", "door-open", "Danışmadan alırım", "Hazır olunca haber veririz. Ödemeyi danışmada yapıp ürünleri alırsınız.") +
    radio("canta", "backpack", "Çocuğumun çantasına konsun", "Ödemeyi danışmada yaptıktan sonra paket çocuğunuzun çantasına konur.") + hedefSec +
    '<div class="field"><label class="label" for="c-not">Okula not (isteğe bağlı)</label><textarea class="input" id="c-not" data-c="not" maxlength="' + K.SINIR.not + '" placeholder="Örneğin: Cuma günü almaya gelebilirim.">' + esc(c.not) + "</textarea></div>" +
    '<div class="totals num"><div class="grand"><span>Tahmini tutar</span><span>' + TL(toplam) + "</span></div></div>" +
    '<p class="alert info"><i data-lucide="hand-coins"></i><span>Bu bir satın alma değildir. Talebiniz okula iletilir; okul onaylayınca ürünler sizin için ayrılır. Ödeme ve teslim okulda yapılır.</span></p>' +
    (S.gonderHata ? '<p class="alert danger"><i data-lucide="circle-alert"></i><span>' + esc(S.gonderHata) + "</span></p>" : "") +
    '<button type="button" class="btn block" data-act="talepGonder" id="btn-gonder"' + (S.gonderiliyor || !hepsiGecerli ? " disabled" : "") + '><i data-lucide="send"></i>' + (S.gonderiliyor ? "Gönderiliyor…" : "Talebi okula gönder") + "</button>" +
    '<p class="hint">Okul onaylamadan önce talebinizi Taleplerim’den geri çekebilirsiniz.</p></aside></div>';
}

// ── Gönderildi ve Taleplerim ──────────────────────────────────────
function satirOzet(l) {
  if (l.tur === "kiyafet") return esc(l.cocukAd) + " · " + K.satirBedenYaz(l) + (l.nakisAd ? " · İsim: " + esc(l.nakisAd) : "") + (l.tip === "paket" && K.paketIcerikYaz(l) ? " · " + esc(K.paketIcerikYaz(l)) : "");
  return (l.tur === "materyal" ? "Materyal" : "Kitap") + " · " + esc(l.cocukAd);
}
function teslimMetni(o) { return o.teslim === "canta" ? "Ödemeyi danışmada yaptıktan sonra paket çocuğunuzun çantasına konur." : "Ödemeyi danışmada yapıp ürünleri teslim alırsınız."; }
function kalemler(o) { return (o.satirlar || []).map(l => "<li><span>" + (l.adet > 1 ? l.adet + " × " : "") + esc(l.ad) + ' <span class="muted">· ' + satirOzet(l) + '</span></span><span class="num">' + TL(l.birim * l.adet) + "</span></li>").join(""); }
function vGonderildi() {
  const o = talep(S.sonTalep);
  if (!o) return vYukleniyor("Talebiniz kaydediliyor…");
  const d = K.DURUM[o.durum] || K.DURUM.talep;
  return '<div class="done"><div class="done-head"><i data-lucide="circle-check"></i><div><p class="eyebrow">Talebiniz okula ulaştı</p><h1 class="num">' + esc(o.no) + '</h1><p class="muted">Tahmini tutar <strong class="num" style="color:var(--ink)">' + TL(K.toplamT(o)) + '</strong> · <span class="pill ' + d.cls + '">' + d.ad + "</span></p></div></div>" +
    '<section class="panel"><h2>Bundan sonra</h2><ul class="next-list">' +
    '<li><i data-lucide="clipboard-check"></i><span>Okul talebinizi stok durumuna göre onaylar ve ürünleri sizin için ayırır.</span></li>' +
    '<li><i data-lucide="mail"></i><span>Paketiniz hazır olduğunda e-postayla haber veririz. Durumu her zaman Taleplerim’den de görebilirsiniz.</span></li>' +
    '<li><i data-lucide="hand-coins"></i><span>Ödemeyi okulda, danışmada yaparsınız. Bu sayfada ödeme alınmaz.</span></li>' +
    '<li><i data-lucide="' + (o.teslim === "canta" ? "backpack" : "door-open") + '"></i><span>' + teslimMetni(o) + "</span></li></ul></section>" +
    '<section class="panel"><h2>Talep ettikleriniz</h2><ul class="items">' + kalemler(o) + "</ul></section>" +
    '<div class="row"><button type="button" class="btn ghost" data-act="git" data-v="talepler"><i data-lucide="receipt"></i>Taleplerim</button><button type="button" class="btn ghost" data-act="git" data-v="magaza">Ürünlere dön</button></div></div>';
}
function timeline(o) {
  const idx = { talep: 0, onaylandi: 1, hazir: 2, teslim: 3 }[o.durum];
  const g = o.gecmis || {};
  return '<ol class="timeline">' + K.ADIM.map((a, i) => { const on = i <= idx, t = g[a[0]]; return '<li class="' + (on ? "on" : "") + '"><span class="tdot">' + (on ? '<i data-lucide="check"></i>' : "") + "</span>" + a[1] + (t ? "<time>" + gunAy(t) + "</time>" : "") + "</li>"; }).join("") + "</ol>";
}
function vTalepler() {
  const ls = S.talepler.slice().sort((a, b) => (tarihAl(b.olusturuldu) || Date.now()) - (tarihAl(a.olusturuldu) || Date.now()));
  if (!ls.length) return '<h1>Taleplerim</h1><div class="empty" style="margin-top:18px"><i data-lucide="receipt"></i><h2>Henüz talebiniz yok</h2><button type="button" class="btn" data-act="git" data-v="magaza">Ürünlere göz atın</button></div>';
  return '<div class="stack" style="gap:4px;margin-bottom:18px"><h1>Taleplerim</h1><p class="muted">Paketiniz hazır olunca e-posta gelir. Durum burada anında güncellenir.</p></div><div class="orders">' + ls.map(o => {
    const d = K.DURUM[o.durum] || K.DURUM.talep;
    let acts = "";
    if (o.durum === "talep" && S.geriNo !== o.no) acts = '<button type="button" class="btn sm ghost" data-act="geriSor" data-no="' + esc(o.no) + '"><i data-lucide="undo-2"></i>Talebi geri çek</button>';
    const bilgi = { talep: "Okul talebinizi inceliyor.", onaylandi: "Ürünler sizin için ayrıldı, paket hazırlanıyor.", hazir: "Paketiniz hazır. " + teslimMetni(o) }[o.durum];
    let ust = "";
    if (o.durum === "red") ust = '<p class="alert danger"><i data-lucide="circle-x"></i><span>Okul bu talebi karşılayamadı' + (o.redNeden ? ": " + esc(o.redNeden) : "") + ". Ayrıntı için okulu arayabilirsiniz.</span></p>";
    else if (o.durum === "iptal") ust = '<p class="alert danger"><i data-lucide="undo-2"></i><span>Bu talebi geri çektiniz.</span></p>';
    else ust = timeline(o) + (bilgi ? '<p class="hint">' + bilgi + "</p>" : "");
    if (o.okulNotu) ust += '<p class="alert info"><i data-lucide="message-circle"></i><span><strong>Okulun notu:</strong> ' + esc(o.okulNotu) + "</span></p>";
    const geriOnay = S.geriNo === o.no ? '<div class="confirm"><p>' + esc(o.no) + ' geri çekilsin mi? Okula bildirim gider.</p><span class="row"><button type="button" class="btn sm danger" data-act="geriEvet" data-no="' + esc(o.no) + '">Geri çek</button><button type="button" class="btn sm ghost" data-act="geriVazgec">Vazgeç</button></span></div>' : "";
    return '<article class="order"><div class="order-head"><div><span class="order-no">' + esc(o.no) + '</span><span class="hint">' + tarih(o.olusturuldu) + " · " + (o.teslim === "canta" ? "Çantasına konacak" : "Danışmadan alınacak") + '</span></div><span class="pill ' + d.cls + '"><i data-lucide="' + d.ikon + '"></i>' + d.ad + "</span></div>" +
      ust + '<ul class="items">' + kalemler(o) + '</ul><div class="order-foot"><strong class="num">' + (o.durum === "teslim" ? "Tutar " : "Tahmini tutar ") + TL(K.toplamT(o)) + '</strong><span class="row">' + acts + "</span></div>" + geriOnay + "</article>";
  }).join("") + "</div>";
}

// ── Modal ve bildirim ─────────────────────────────────────────────
function openModal(html) {
  modal.innerHTML = '<button type="button" class="m-back" data-act="kapat" aria-label="Kapat"></button><div class="m-card" role="dialog" aria-modal="true"><button type="button" class="icon-btn m-close" data-act="kapat" aria-label="Kapat"><i data-lucide="x"></i></button>' + html + "</div>";
  modal.hidden = false; icons();
  const f = modal.querySelector(".m-card button:not(.m-close)"); if (f) f.focus();
}
function closeModal() { modal.hidden = true; modal.innerHTML = ""; }
function bedenTablo() {
  const r = [["98", "2–3", "93–98", "52–54", "50–51"], ["104", "3–4", "99–104", "54–56", "51–52"], ["110", "4–5", "105–110", "56–58", "52–53"], ["116", "5–6", "111–116", "58–61", "53–55"], ["122", "6–7", "117–122", "61–64", "55–57"]];
  openModal('<h2>Beden tablosu</h2><p class="hint">Yaklaşık ölçülerdir; markaya göre biraz değişebilir.</p><div class="table-wrap"><table><thead><tr><th>Beden</th><th>Yaş</th><th>Boy (cm)</th><th>Göğüs (cm)</th><th>Bel (cm)</th></tr></thead><tbody class="num">' + r.map(x => "<tr><td><strong>" + x[0] + "</strong></td><td>" + x[1] + "</td><td>" + x[2] + "</td><td>" + x[3] + "</td><td>" + x[4] + "</td></tr>").join("") + "</tbody></table></div>" +
    '<div class="stack" style="gap:8px;font-size:.9rem"><strong>Nasıl ölçülür?</strong><span><b>Boy:</b> Çocuk ayakkabısız, sırtı duvara dayalı dururken başının üstünden yere.</span><span><b>Göğüs:</b> Kolların altından, göğsün en geniş yerinden.</span><span><b>Bel:</b> Göbek hizasından.</span><span class="muted">İki beden arasındaysa büyük olanı seçin. Okul kıyafeti bütün yıl giyilir. Danışmadaki deneme bedenleriyle de deneyebilirsiniz.</span></div>');
}
let toastT;
function toast(msg, aksiyon) {
  toastEl.innerHTML = "<span>" + msg + "</span>" + (aksiyon ? '<button type="button" class="link" data-act="' + aksiyon[0] + '" data-v="' + aksiyon[1] + '">' + aksiyon[2] + "</button>" : "");
  toastEl.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { toastEl.hidden = true; }, 4500);
}

// ── Çizim ─────────────────────────────────────────────────────────
function render(scroll) {
  renderHeader();
  let html;
  if (S.asama === "yukleniyor") html = vYukleniyor();
  else if (S.asama === "giris") html = vGiris();
  else if (S.asama === "yetkisiz") html = vYetkisiz();
  else if (S.asama === "hata") html = vHata(S.girisHata);
  else {
    const v = S.view;
    html = v === "urun" ? vUrun() : v === "paket" ? vPaket() : v === "liste" ? vListe() : v === "gonderildi" ? vGonderildi() : v === "talepler" ? vTalepler() : vMagaza();
  }
  appEl.innerHTML = html;
  icons();
  if (scroll) window.scrollTo(0, 0);
}
function formHazirla(u) {
  const c = cocuk(S.aktifCocuk) || S.cocuklar[0];
  let b = null;
  if (c) {
    if (!u) { b = K.oneriBeden(null, c); if (b && K.paketDurum(paket(), bul, b).kapali) b = null; }
    else if (K.isK(u)) { b = K.oneriBeden(u, c); if (b && !(K.stokSay(u, b) > 0) && !u.onSiparis) b = null; }
  }
  S.f = { cocuk: c ? c.id : null, beden: b, adet: 1, nakis: false, nakisAd: c ? K.ust(ilkAd(c.ad)) : "", hata: "" };
}

// ── E-posta (portalla aynı proxy) ─────────────────────────────────
function mailSablon(baslik, govde) {
  return '<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;color:#1E2A22;line-height:1.55">' +
    '<div style="background:#2D5E3E;color:#fff;padding:18px 22px;border-radius:14px 14px 0 0"><div style="font-size:12px;letter-spacing:1.5px;opacity:.85">BİR ÇİÇEK KOLEJİ · OKUL MAĞAZASI</div><div style="font-size:20px;font-weight:bold;margin-top:4px">' + baslik + "</div></div>" +
    '<div style="border:1px solid #D5E0D0;border-top:0;border-radius:0 0 14px 14px;padding:18px 22px">' + govde +
    '<p style="font-size:12px;color:#586A5D;margin-top:18px">Bu sitede satış yapılmaz; ödeme ve teslim okulda gerçekleşir.</p></div></div>';
}
function mailTablo(o) {
  return '<table style="width:100%;border-collapse:collapse;font-size:14px">' + o.satirlar.map(l => '<tr><td style="padding:6px 0;border-bottom:1px solid #ECF2E8">' + (l.adet > 1 ? l.adet + " × " : "") + esc(l.ad) + '<br><span style="color:#586A5D;font-size:12px">' + satirOzet(l) + '</span></td><td style="padding:6px 0;border-bottom:1px solid #ECF2E8;text-align:right;white-space:nowrap">' + TL(l.birim * l.adet) + "</td></tr>").join("") +
    '<tr><td style="padding-top:8px"><strong>Tahmini tutar</strong></td><td style="padding-top:8px;text-align:right"><strong>' + TL(K.toplamT(o)) + "</strong></td></tr></table>";
}
async function mailGonder(to, toName, subject, htmlContent) {
  try {
    const idToken = auth.currentUser ? await auth.currentUser.getIdToken() : "";
    const r = await fetch(MAIL_PROXY, { method: "POST", redirect: "follow", headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ origin: location.hostname, idToken, to, toName: toName || "", subject, htmlContent, replyTo: OKUL_MAIL, senderName: "Bir Çiçek Koleji Anaokulu", senderEmail: OKUL_MAIL }) });
    const j = await r.json().catch(() => ({}));
    return !!j.success;
  } catch (e) { console.warn("Mağaza e-postası gönderilemedi:", e && e.message); return false; }
}
function yeniTalepMailleri(o) {
  const teslim = o.teslim === "canta" ? "Çocuğun çantasına konacak" : "Danışmadan alınacak";
  const okulGovde = "<p><strong>" + esc(o.veliAd || o.veliEmail) + "</strong> (" + esc(o.veliEmail) + ") mağazadan yeni bir talep gönderdi.</p><p><strong>Talep no:</strong> " + esc(o.no) + "<br><strong>Teslim:</strong> " + teslim + (o.not ? "<br><strong>Velinin notu:</strong> " + esc(o.not) : "") + "</p>" + mailTablo(o) +
    '<p style="margin-top:16px"><a href="' + PORTAL + '" style="background:#2D5E3E;color:#fff;padding:10px 16px;border-radius:10px;text-decoration:none;display:inline-block">Portalda Mağaza bölümünü aç</a></p>';
  const veliGovde = "<p>Merhaba " + esc(ilkAd(o.veliAd)) + ",</p><p>Talebiniz okulumuza ulaştı. Okul talebinizi stok durumuna göre onaylayacak; paketiniz hazır olunca size yine e-postayla haber vereceğiz.</p><p><strong>Talep no:</strong> " + esc(o.no) + "<br><strong>Teslim:</strong> " + teslim + "</p>" + mailTablo(o) +
    '<p style="margin-top:16px">Talebinizin durumunu <a href="https://store.bircicekkoleji.com" style="color:#2D5E3E">store.bircicekkoleji.com</a> adresinde Taleplerim bölümünden izleyebilirsiniz. Okul onaylamadan önce talebinizi oradan geri çekebilirsiniz.</p>';
  mailGonder(OKUL_MAIL, "Bir Çiçek Koleji", "Yeni mağaza talebi · " + o.no + " · " + (o.veliAd || o.veliEmail), mailSablon("Yeni talep geldi", okulGovde));
  mailGonder(o.veliEmail, o.veliAd, "Talebiniz okula ulaştı · " + o.no, mailSablon("Talebiniz okula ulaştı", veliGovde));
}

// ── Eylemler ──────────────────────────────────────────────────────
const A = {
  giris: async () => {
    S.girisHata = "";
    try { await signInWithPopup(auth, new GoogleAuthProvider()); }
    catch (e) {
      const k = e && e.code || "";
      if (k === "auth/popup-closed-by-user" || k === "auth/cancelled-popup-request") return;
      S.girisHata = k === "auth/popup-blocked" ? "Tarayıcınız giriş penceresini engelledi. Açılır pencerelere izin verip yeniden deneyin."
        : k === "auth/unauthorized-domain" ? "Bu adres henüz giriş için yetkilendirilmedi. Lütfen okulu arayın."
          : "Giriş yapılamadı. Bağlantınızı kontrol edip yeniden deneyin.";
      render();
    }
  },
  cikis: async () => { dinleyicileriKapat(); await signOut(auth); },
  cikisGiris: async () => { dinleyicileriKapat(); await signOut(auth); A.giris(); },
  yenile: () => location.reload(),
  git: d => { if (S.asama !== "hazir") { render(true); return; } S.view = d.v; S.geriNo = null; S.gonderHata = ""; closeModal(); render(true); },
  reyon: d => { S.reyon = d.k; S.alt = "hepsi"; S.view = "magaza"; render(true); },
  altSec: d => { S.alt = d.k; render(); },
  urunAc: d => { S.urunId = d.id; formHazirla(bul(d.id)); S.view = "urun"; render(true); },
  paketAc: () => { formHazirla(null); S.view = "paket"; render(true); },
  fCocuk: d => {
    const c = cocuk(d.id); if (!c) return;
    S.aktifCocuk = c.id; S.f.cocuk = c.id; S.f.nakisAd = K.ust(ilkAd(c.ad)); S.f.hata = "";
    if (S.view === "urun") { const u = bul(S.urunId), b = K.oneriBeden(u, c); S.f.beden = b && (K.stokSay(u, b) > 0 || u.onSiparis) ? b : (K.bedenler(u).length === 1 ? K.bedenler(u)[0] : null); }
    else { const b = K.oneriBeden(null, c); S.f.beden = b && !K.paketDurum(paket(), bul, b).kapali ? b : null; }
    render();
  },
  fBeden: d => { S.f.beden = d.b; S.f.hata = ""; render(); },
  fAdet: d => { S.f.adet = Math.max(1, Math.min(K.SINIR.adet, S.f.adet + Number(d.d))); render(); },
  bedenTablo,
  listeyeEkle: () => {
    if (!talepAcik()) return;
    const f = S.f, pk = S.view === "paket", u = pk ? null : bul(S.urunId);
    let key, line, ad;
    const nakis = S.ayar.nakis && f.nakis && (pk || (u && u.nakis));
    if (pk || K.isK(u)) {
      if (!f.cocuk) { f.hata = "Kimin için olduğunu seçin."; render(); return; }
      if (u && K.bedenler(u).length === 1) f.beden = K.bedenler(u)[0];
      if (!f.beden) { f.hata = "Beden seçin."; render(); return; }
      if (nakis && !String(f.nakisAd).trim()) { f.hata = "İşlenecek ismi yazın ya da isim işlemeyi kapatın."; render(); return; }
      const nk = nakis ? K.ust(String(f.nakisAd).trim()).slice(0, 12) : null;
      key = [pk ? "paket" : u.id, f.cocuk, f.beden, nk || ""].join("|");
      line = { key, tur: "kiyafet", tip: pk ? "paket" : "urun", id: pk ? "paket" : u.id, cocuk: f.cocuk, beden: f.beden, adet: pk ? 1 : f.adet, nakisAd: nk };
      ad = (pk ? paket().ad : u.ad) + " " + cocuk(f.cocuk).ad + " için";
    } else {
      key = u.id;
      line = { key, tur: u.tur, tip: "urun", id: u.id, cocuk: null, beden: null, adet: f.adet, nakisAd: null };
      ad = u.ad;
    }
    if (S.liste.length >= K.SINIR.satir && !S.liste.some(l => l.key === key)) { f.hata = "Talep listesi dolu; önce mevcut listeyi gönderin."; render(); return; }
    const var_ = S.liste.find(l => l.key === key);
    if (var_) { if (line.tip !== "paket") var_.adet = Math.min(K.SINIR.adet, var_.adet + line.adet); }
    else S.liste.push(line);
    listeKaydet(); render();
    toast(esc(ad) + " talep listesine eklendi.", ["git", "liste", "Listeye git"]);
  },
  lAdet: d => { const l = S.liste.find(x => x.key === d.k); if (!l) return; l.adet = Math.max(1, Math.min(K.SINIR.adet, l.adet + Number(d.d))); listeKaydet(); render(); },
  lSil: d => { S.liste = S.liste.filter(x => x.key !== d.k); listeKaydet(); render(); },
  hedefCocuk: d => { S.c.hedefCocuk = d.id; render(); },
  talepGonder: async () => {
    if (S.gonderiliyor || !talepAcik()) return;
    const no = K.talepNo();
    const r = K.talepBelgesi({ no, veli: S.veli, cocuklar: S.cocuklar, liste: S.liste, urunBul: bul, ayar: S.ayar, teslim: S.c.teslim, hedefCocuk: S.c.hedefCocuk, not: S.c.not });
    if (r.hata) { S.gonderHata = r.hata; render(); return; }
    S.gonderiliyor = true; S.gonderHata = ""; render();
    const belge = Object.assign({}, r.belge, { gecmis: { alindi: serverTimestamp() }, olusturuldu: serverTimestamp(), guncellendi: serverTimestamp() });
    try {
      await setDoc(doc(db, "magazaTalepleri", no), belge);
      yeniTalepMailleri(r.belge);
      S.liste = []; listeKaydet(); S.sonTalep = no; S.c = { teslim: "danisma", hedefCocuk: null, not: "" };
      toastEl.hidden = true; S.view = "gonderildi";
    } catch (e) {
      console.error("Talep kaydedilemedi:", e);
      S.gonderHata = e && e.code === "permission-denied" ? "Talep kaydedilemedi: bu hesabın bu öğrenci adına talep izni yok. Okulu arayın." : "Talep gönderilemedi. Bağlantınızı kontrol edip yeniden deneyin.";
    }
    S.gonderiliyor = false; render(true);
  },
  geriSor: d => { S.geriNo = d.no; render(); },
  geriVazgec: () => { S.geriNo = null; render(); },
  geriEvet: async d => {
    const o = talep(d.no); if (!o || o.durum !== "talep") { S.geriNo = null; render(); return; }
    try {
      await updateDoc(doc(db, "magazaTalepleri", d.no), { durum: "iptal", "gecmis.iptal": serverTimestamp(), guncellendi: serverTimestamp() });
      S.geriNo = null; render(); toast(esc(d.no) + " geri çekildi.");
      mailGonder(OKUL_MAIL, "Bir Çiçek Koleji", "Mağaza talebi geri çekildi · " + d.no, mailSablon("Talep geri çekildi", "<p><strong>" + esc(o.veliAd || o.veliEmail) + "</strong> " + esc(d.no) + " numaralı talebini geri çekti. Bir şey yapmanız gerekmiyor.</p>" + mailTablo(o)));
    } catch (e) { console.error(e); S.geriNo = null; render(); toast("Talep geri çekilemedi. Okul onaylamış olabilir; sayfayı yenileyin."); }
  },
  kapat: closeModal
};

document.addEventListener("click", e => {
  const t = e.target.closest("[data-act]");
  if (!t) return;
  const f = A[t.dataset.act];
  if (f) { e.preventDefault(); f(t.dataset, t); }
});
document.addEventListener("input", e => {
  const t = e.target;
  if (t.dataset.f === "nakisAd") { S.f.nakisAd = t.value; return; }
  if (t.dataset.c === "not") { S.c.not = t.value; }
});
document.addEventListener("change", e => {
  const t = e.target;
  if (t.dataset.f === "nakis") { S.f.nakis = t.checked; render(); const i = $("#f-nakisAd"); if (i) i.focus(); return; }
  if (t.dataset.c === "teslim") { S.c.teslim = t.value; render(); }
});
document.addEventListener("keydown", e => { if (e.key === "Escape" && !modal.hidden) closeModal(); });

// ── Oturum ve veri ────────────────────────────────────────────────
async function cocuklariYukle(email) {
  const v = await getDoc(doc(db, "veliler", email));
  if (!v.exists() || v.data().onaylandi !== true) return [];
  const ids = (v.data().ogrenciIds || []).slice(0, 8);
  const out = [];
  for (const id of ids) {
    try {
      const s = await getDoc(doc(db, "ogrenciler", id));
      if (!s.exists()) continue;
      const o = s.data() || {};
      const durum = String(o.durum || "aktif").toLocaleLowerCase("tr");
      if (ARSIV.includes(durum) || o.aktifDonemDurum === "arsiv") continue;
      const ad = String(o.ogrenciAdSoyad || o.adSoyad || o.ad || "Öğrenci").trim();
      out.push({ id, ad: ilkAd(ad) || ad, adSoyad: ad, sinif: String(o.sinif || "").trim(), yas: K.yasHesapla(o.dogumTarihi), sonBeden: null });
    } catch (e) { /* erişilemeyen kayıt atlanır */ }
  }
  return out;
}
async function personelMi(email) {
  if (["emrahby@gmail.com", OKUL_MAIL].includes(email)) return true; // yönetici hesapları (kurallardaki isAdmin ile aynı)
  try { const p = await getDoc(doc(db, "personeller", email)); return p.exists() && String(p.data().durum || "aktif") !== "pasif"; }
  catch (e) { return false; }
}
function verileriDinle() {
  dinleyicileriKapat();
  const hata = e => { console.error("Mağaza verisi okunamadı:", e); S.asama = "hata"; S.girisHata = e && e.code === "permission-denied" ? "Bu hesabın mağazayı görme izni yok." : "Bağlantınızı kontrol edip sayfayı yenileyin."; render(); };
  dinleyiciler.push(onSnapshot(doc(db, "magazaAyar", "genel"), s => { S.ayar = K.ayarBirlestir(s.exists() ? s.data() : null); S.veriHazir.ayar = true; render(); }, hata));
  dinleyiciler.push(onSnapshot(collection(db, "magazaUrunleri"), qs => { S.urunler = qs.docs.map(d => Object.assign({}, d.data(), { id: d.id })); S.veriHazir.urun = true; render(); }, hata));
  if (!S.onizleme) dinleyiciler.push(onSnapshot(query(collection(db, "magazaTalepleri"), where("veliEmail", "==", S.veli.email)),
    qs => { S.talepler = qs.docs.map(d => Object.assign({}, d.data(), { no: d.id })); sonBedenleriGuncelle(); render(); }, hata));
}

onAuthStateChanged(auth, async user => {
  dinleyicileriKapat();
  S.user = user; S.onizleme = false; S.talepler = []; S.urunler = []; S.veriHazir = { urun: false, ayar: false };
  S.view = "magaza"; S.reyon = "tumu"; S.alt = "hepsi";
  if (!user) { S.asama = "giris"; S.liste = []; render(true); return; }
  const email = String(user.email || "").toLowerCase();
  S.veli = { email, ad: user.displayName || email.split("@")[0] };
  S.asama = "yukleniyor"; render(true);
  try {
    S.cocuklar = await cocuklariYukle(email);
  } catch (e) { S.cocuklar = []; }
  if (!S.cocuklar.length) {
    if (await personelMi(email)) S.onizleme = true;
    else { S.asama = "yetkisiz"; render(true); return; }
  }
  S.aktifCocuk = S.cocuklar[0] ? S.cocuklar[0].id : null;
  listeYukle();
  S.asama = "hazir";
  verileriDinle();
  render(true);
});

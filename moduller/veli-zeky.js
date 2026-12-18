// ══════════════════════════════════════════════════════════════
// PORTAL · VELİ PANELİNDE ZEKY (18 Aralık 2026, 2. tur)
// --------------------------------------------------------------
// Giriş sayfasındaki dil veli paneline de taşınır (renkler: stil/veli-tema.css).
// Ana sayfa sade kalır: karolar kendi simgeleriyle durur, ana sayfada ZEKY yoktur.
// ZEKY yalnız açılan yerlerde çıkar:
//  • Karoya dokununca açılan pencerenin başlığında o alanın ZEKY'si
//    (Duyurular'da megafonlu, Takvim'de takvim yapraklı…).
//  • Alt sayfaların (Takvim, Sohbetler, Randevularım, Yemek Menüsü, Ödeme Takibi…)
//    başlık satırında ve Bildirimler sayfasının girişinde o sayfanın ZEKY'si.
//  • Açılan pencerelerdeki boş durumlarda ("Yaklaşan randevunuz yok") ZEKY;
//    o pencerede başlıktaki ZEKY çıkmaz.
// Ayrıca:
//  • Üst satırda saate göre selam ("Günaydın", "İyi akşamlar"…).
//  • Ana sayfadaki ödeme kartı oturum başına ~18 saniye görünür, sonra kaybolur;
//    Ödemeler'e hızlı işlemlerden ulaşılır.
// Yalnız görünüm ekler; kartların verisine, olaylarına ve kimliklerine dokunmaz.
// ══════════════════════════════════════════════════════════════

const resim = (ad) => `img/giris/zeky-${ad}.webp?v=2`;

// İstanbul saatine göre (cihaz başka saat diliminde olsa da)
export function istanbulSaati(simdi = new Date()) {
  const s = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Istanbul', hour: '2-digit', hour12: false }).format(simdi);
  return Number(s) % 24;
}
export function selamMetni(saat) {
  if (saat >= 5 && saat < 11) return 'Günaydın';
  if (saat >= 11 && saat < 17) return 'İyi günler';
  if (saat >= 17 && saat < 22) return 'İyi akşamlar';
  return 'İyi geceler';
}

// Açılan pencerenin adı (aria-label) → ZEKY hali
export const PENCERE_ZEKY = Object.freeze({
  'Hava ve kıyafet': 'semsiye', 'Okul Yolu': 'araba', 'Sabah girişi': 'yuruyen', 'Okul zili': 'zil',
  'İzin ve bildirim': 'izin', 'Teslim alacaklar': 'teslim', 'Duyurular': 'megafon',
  'Takvim': 'takvim', 'Mesajlar': 'mesaj', 'Randevular': 'randevu',
  'Eğitim gelişimi': 'materyal', 'Rehberlik': 'rehberlik', 'Ödeme durumu': 'hesap'
});
// Alt sayfanın başlığı (h2) → ZEKY hali
export const SAYFA_ZEKY = Object.freeze({
  'Takvim': 'takvim', 'Sohbetler': 'mesaj', 'Randevularım': 'randevu',
  'PDR & Gelişim Tavsiyeleri': 'rehberlik', 'Anılarımız': 'kamera', 'Yemek Menüsü': 'asci',
  'Etkinlikler': 'karsilama', 'İlk Adımlar': 'karsilama', 'Ödeme Takibi': 'hesap',
  'Eğitim Takibi': 'materyal', 'Gelişim': 'materyal', 'Gelişim Raporları': 'materyal',
  'Çocuk Profili': 'yuruyen', 'MEB Kayıt Sözleşmesi': 'yonetici'
});

const BILINEN_HALLER = new Set([...Object.values(PENCERE_ZEKY), ...Object.values(SAYFA_ZEKY)]);

// Ödeme kartının ana sayfada kalma süresi (oturum başına)
export const ODEME_KARTI_SURE_MS = 18000;
const ODEME_ANAHTAR = 'vzOdemeKartiBaslangic';

// Kalan süre: kartın bu oturumda ilk görüldüğü andan itibaren
export function odemeKalanSure(baslangic, simdi, sure = ODEME_KARTI_SURE_MS) {
  if (!Number.isFinite(baslangic) || baslangic <= 0) return sure;
  return Math.max(0, sure - (simdi - baslangic));
}

function img(ad, sinif) {
  const i = document.createElement('img');
  i.src = resim(ad); i.alt = ''; i.className = sinif;
  i.setAttribute('aria-hidden', 'true'); i.decoding = 'async'; i.dataset.vzZeky = ad;
  return i;
}
// Baş ve omuzları görünen çerçeveli ZEKY
function zekyKutusu(ad, sinif) {
  const kutu = document.createElement('span');
  kutu.className = `vz-kutu ${sinif}`;
  kutu.dataset.vzZeky = ad;
  kutu.setAttribute('aria-hidden', 'true');
  kutu.appendChild(img(ad, 'vz-kutu-resim'));
  return kutu;
}

function oturumOku() { try { return Number(sessionStorage.getItem(ODEME_ANAHTAR)); } catch (_) { return NaN; } }
function oturumYaz(v) { try { sessionStorage.setItem(ODEME_ANAHTAR, String(v)); } catch (_) {} }

let odemeSayaci = 0;
function odemeKartiniZamanla(kok) {
  const kart = kok.querySelector('.ca-hero-row .ca-pay');
  if (!kart || kart.dataset.vzZaman) return;
  kart.dataset.vzZaman = '1';
  const satir = kart.closest('.ca-hero-row');
  let bas = oturumOku();
  if (!(bas > 0)) { bas = Date.now(); oturumYaz(bas); }
  const gizle = () => {
    if (!kart.isConnected) return;
    kart.classList.add('vz-gizli');
    satir?.classList.add('vz-tek');
  };
  const kalan = odemeKalanSure(bas, Date.now());
  clearTimeout(odemeSayaci);
  if (kalan <= 0) { gizle(); return; }
  odemeSayaci = setTimeout(() => {
    if (!kart.isConnected) return;
    kart.classList.add('vz-kayboluyor');
    setTimeout(gizle, 500);
  }, kalan);
}

function anaSayfayiGiydir() {
  const kok = document.getElementById('cicekAppRoot');
  // Yalnız ana sayfa (alt sayfaların başlık satırı da .ca-topbar)
  if (!kok?.querySelector('.ca-hero-row')) return;
  const selam = kok.querySelector('.ca-topbar .ca-tile-sub');
  if (selam) {
    const istenen = selamMetni(istanbulSaati());
    if (selam.textContent.trim() !== istenen) selam.textContent = istenen;
    selam.classList.add('vz-selam');
  }
  odemeKartiniZamanla(kok);
}

function sayfalariGiydir() {
  const panel = document.getElementById('veliPanel');
  if (!panel) return;
  // Alt sayfaların başlık satırı (ana sayfanın başlığı eşlemede olmadığından atlanır)
  panel.querySelectorAll('.ca-topbar').forEach(bar => {
    if (bar.querySelector(':scope > .vz-baslik-zeky')) return;
    const h2 = bar.querySelector('h2');
    const ad = SAYFA_ZEKY[String(h2?.textContent || '').replace(/\s+/g, ' ').trim()];
    if (!ad) return;
    bar.appendChild(zekyKutusu(ad, 'vz-baslik-zeky'));
    bar.classList.add('vz-zekyli');
  });
  // Bildirimler (duyurular) sayfasının girişi
  const aciklama = document.querySelector('#veliPanel-bildirimler .vbd-aciklama');
  if (aciklama && !aciklama.parentElement.classList.contains('vz-bant')) {
    const bant = document.createElement('div');
    bant.className = 'vz-bant';
    aciklama.before(bant);
    bant.append(zekyKutusu('megafon', 'vz-bant-zeky'), aciklama);
  }
}

function bosDurumlar(kapsam) {
  kapsam.querySelectorAll('.vkp-bos:not(.vz-bos)').forEach(b => {
    b.classList.add('vz-bos');
    b.prepend(img('karsilama', 'vz-bos-zeky'));
  });
}

function pencereyiGiydir(arka) {
  bosDurumlar(arka);
  const sayfa = arka.querySelector('.vkp-sayfa');
  if (!sayfa) return;
  // Pencere kendi hâlini data-vz-zeky ile de bildirebilir (ör. ana sayfa takviminin gün penceresi)
  const istenen = sayfa.dataset.vzZeky || '';
  const ad = PENCERE_ZEKY[sayfa.getAttribute('aria-label') || ''] || (BILINEN_HALLER.has(istenen) ? istenen : '');
  const bas = sayfa.querySelector('.vkp-sayfa-bas');
  // Ödeme penceresinin başlığı yok: ZEKY'li küçük bir başlık konur
  if (!bas) {
    const govde = sayfa.querySelector('.vkp-govde');
    govde?.querySelector('.ca-pay')?.classList.remove('vz-kayboluyor', 'vz-gizli');
    if (!ad || !govde || govde.querySelector('.vz-govde-bas')) return;
    const ust = document.createElement('div');
    ust.className = 'vz-govde-bas';
    const baslik = document.createElement('h3');
    baslik.textContent = sayfa.getAttribute('aria-label');
    ust.append(zekyKutusu(ad, 'vz-pencere-zeky'), baslik);
    govde.prepend(ust);
    return;
  }
  // İçinde boş durum ZEKY'si olan pencerede başlıkta ikinci bir ZEKY olmasın
  if (arka.querySelector('.vz-bos')) { bas.querySelector('.vz-pencere-zeky')?.remove(); return; }
  if (!ad || bas.querySelector('.vz-pencere-zeky')) return;
  bas.insertBefore(zekyKutusu(ad, 'vz-pencere-zeky'), bas.querySelector('.vkp-x'));
  bas.classList.add('vz-zekyli');
}

let kuruldu = false;
export function baslat() {
  if (typeof document === 'undefined') return;
  const hepsi = () => { anaSayfayiGiydir(); sayfalariGiydir(); };
  hepsi();
  if (kuruldu) return;
  kuruldu = true;
  let bekleyen = 0;
  const tazele = () => { clearTimeout(bekleyen); bekleyen = setTimeout(hepsi, 100); };
  const panel = document.getElementById('veliPanel');
  if (panel && typeof MutationObserver === 'function') new MutationObserver(tazele).observe(panel, { childList: true, subtree: true });
  if (typeof MutationObserver === 'function') {
    new MutationObserver((kayitlar) => {
      for (const k of kayitlar) for (const d of k.addedNodes) {
        if (d.nodeType === 1 && d.classList.contains('vkp-arka')) {
          pencereyiGiydir(d);
          setTimeout(() => pencereyiGiydir(d), 200);   // içi sonradan dolarsa
        }
      }
    }).observe(document.body, { childList: true });
  }
  // Selam saat ilerledikçe değişsin
  setInterval(anaSayfayiGiydir, 10 * 60 * 1000);
}

if (typeof window !== 'undefined') window.veliZeky = { baslat };

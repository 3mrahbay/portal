// ══════════════════════════════════════════════════════════════
// PORTAL · VELİ ANA SAYFASINDA ZEKY (18 Aralık 2026)
// --------------------------------------------------------------
// Giriş sayfasındaki dil veli paneline de taşınır (renkler: stil/veli-tema.css):
//  • Üst satırda saate göre selam ("Günaydın", "İyi akşamlar"…) ve çocuk kartının
//    köşesinden saate göre giyinmiş ZEKY bakar (sabah karşılar, öğlen aşçı…).
//  • Bazı karolarda küçük ZEKY: hava (şemsiye), okul yolu (araba), sabah girişi
//    (yürüyen), okul zili (zil), eğitim gelişimi (materyal).
//  • Karoya dokununca açılan pencerenin başlığında o alanın ZEKY'si.
//  • "Yaklaşan randevunuz yok" gibi boş durumlarda ZEKY.
// Yalnız görsel ekler; kartların verisine, olaylarına ve kimliklerine dokunmaz.
// Ana sayfa yeniden çizildikçe (çocuk değişimi, canlı güncelleme) eksikleri tamamlar.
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
// Çocuk kartındaki ZEKY: sabah kapıda karşılar, öğlen aşçı, öğleden sonra fotoğraf, akşam kitap
export function selamZekysi(saat) {
  if (saat >= 5 && saat < 11) return 'karsilama';
  if (saat >= 11 && saat < 14) return 'asci';
  if (saat >= 14 && saat < 17) return 'kamera';
  return 'kitap';
}

export const KARO_ZEKY = Object.freeze({
  veliHavaKart: 'semsiye', veliYolKart: 'araba', veliSabahGirisiKart: 'yuruyen',
  veliOkulZiliKart: 'zil', egitim: 'materyal'
});
export const PENCERE_ZEKY = Object.freeze({
  'Hava ve kıyafet': 'semsiye', 'Okul Yolu': 'araba', 'Sabah girişi': 'yuruyen', 'Okul zili': 'zil',
  'İzin ve bildirim': 'yonetici', 'Teslim alacaklar': 'karsilama', 'Duyurular': 'podcast',
  'Takvim': 'yonetici', 'Mesajlar': 'karsilama', 'Randevular': 'yonetici',
  'Eğitim gelişimi': 'materyal', 'Rehberlik': 'kitap'
});

function img(ad, sinif) {
  const i = document.createElement('img');
  i.src = resim(ad); i.alt = ''; i.className = sinif + (ad === 'araba' ? ' vz-araba' : '');
  i.setAttribute('aria-hidden', 'true'); i.decoding = 'async'; i.dataset.vzZeky = ad;
  return i;
}

function anaSayfayiGiydir() {
  const kok = document.getElementById('cicekAppRoot');
  if (!kok) return;
  const saat = istanbulSaati();

  const selam = kok.querySelector('.ca-topbar .ca-tile-sub');
  if (selam) {
    const istenen = selamMetni(saat);
    if (selam.textContent.trim() !== istenen) selam.textContent = istenen;
    selam.classList.add('vz-selam');
  }

  const kart = kok.querySelector('.ca-hero-row .ca-card-green');
  if (kart) {
    const ad = selamZekysi(saat);
    const var_ = kart.querySelector(':scope > .vz-kart-zeky');
    if (!var_ || var_.dataset.vzZeky !== ad) {
      var_?.remove();
      kart.appendChild(img(ad, 'vz-kart-zeky'));
      kart.classList.add('vz-zekyli');
      kart.closest('.ca-hero-row')?.classList.add('vz-satir');
    }
  }

  const egp = kok.querySelector('#caHomeEgp .egp-kart');
  if (egp && !egp.querySelector(':scope > .vz-egp-zeky')) egp.appendChild(img('kitap', 'vz-egp-zeky'));

  const odeme = kok.querySelector('.ca-pay');
  if (odeme && !odeme.querySelector(':scope > .vz-odeme-zeky')) odeme.appendChild(img('hesap', 'vz-odeme-zeky'));

  for (const [anahtar, ad] of Object.entries(KARO_ZEKY)) {
    const karo = kok.querySelector(`.vkp-karo[data-vkp-karo="${anahtar}"]`);
    if (!karo || karo.querySelector('.vz-karo-zeky')) continue;
    const z = img(ad, 'vz-karo-zeky');
    const deger = karo.querySelector('.vkp-deger');
    if (karo.classList.contains('vkp-genis') && deger) karo.insertBefore(z, deger); else karo.appendChild(z);
    karo.classList.add('vz-zekyli');
  }
  bosDurumlar(kok);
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
  const bas = sayfa?.querySelector('.vkp-sayfa-bas');
  if (!bas) return;
  // Pencerenin içinde boş durum ZEKY'si varsa başlıkta ikinci bir ZEKY olmasın
  if (arka.querySelector('.vz-bos')) { bas.querySelector('.vz-pencere-zeky')?.remove(); bas.classList.remove('vz-zekyli'); return; }
  if (bas.querySelector('.vz-pencere-zeky')) return;
  const ad = PENCERE_ZEKY[sayfa.getAttribute('aria-label') || ''];
  if (!ad) return;
  // Başlıkta yalnız baş ve omuzlar görünür (kutunun altı kesilir)
  const kutu = document.createElement('span');
  kutu.className = 'vz-pencere-zeky' + (ad === 'araba' ? ' vz-araba' : '');
  kutu.dataset.vzZeky = ad;
  kutu.appendChild(img(ad, 'vz-pencere-zeky-resim'));
  bas.insertBefore(kutu, bas.querySelector('.vkp-x'));
  bas.classList.add('vz-zekyli');
}

let kuruldu = false;
export function baslat() {
  if (typeof document === 'undefined') return;
  anaSayfayiGiydir();
  if (kuruldu) return;
  kuruldu = true;
  let bekleyen = 0;
  const tazele = () => { clearTimeout(bekleyen); bekleyen = setTimeout(anaSayfayiGiydir, 80); };
  const kok = document.getElementById('cicekAppRoot');
  if (kok && typeof MutationObserver === 'function') new MutationObserver(tazele).observe(kok, { childList: true, subtree: true });
  if (typeof MutationObserver === 'function') {
    new MutationObserver((kayitlar) => {
      for (const k of kayitlar) for (const d of k.addedNodes) {
        if (d.nodeType === 1 && d.classList.contains('vkp-arka')) {
          pencereyiGiydir(d);
          // Pencerenin içi sonradan dolarsa (boş durum) bir kez daha bak
          setTimeout(() => pencereyiGiydir(d), 200);
        }
      }
    }).observe(document.body, { childList: true });
  }
  // Selam ve ZEKY saat ilerledikçe değişsin
  setInterval(anaSayfayiGiydir, 10 * 60 * 1000);
}

if (typeof window !== 'undefined') window.veliZeky = { baslat };

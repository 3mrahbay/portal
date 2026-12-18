// ══════════════════════════════════════════════════════════════
// "ZEKY ile haftayı değerlendirelim" — ORTAK ÇEKİRDEK (ZEKY + Portal)
// --------------------------------------------------------------
// Velinin haftayı kendi gözünden değerlendirdiği kısa form. Kayıtlar eskisi gibi
// memnuniyet/{veliEmail__YYYY-Www}; şablon ayarlar/memnuniyetAnketi.
// Bu dosya saf mantıktır (Firebase yok): şablon, açık olduğu saatler, puanlama,
// kayıt verisi ve yönetim analizi. Portal'da js/haftalik-degerlendirme-core.mjs
// olarak AYNI dosya durur; değişiklik iki depoda birlikte yapılır.
//
// Sorular üç konuda toplanır: çocuğun haftası, öğretmenler, bilgilendirme ve iletişim.
// Öğretmen soruları velinin gerçekten görebildiği şeyleri sorar (iletişim, çocuğu tanıma,
// bilgilendirme, dinleme, çocuğun güveni). Her hafta 1 öğretmen sorusu sorulur; ayın son
// gönderim haftasında (ör. ayın son Cuma'sı) "Ayın öğretmen bölümü" eklenir (siklik: 'aylik').
// Sonuçları yalnız okul yönetimi görür. Aylık bölüm haftalık memnuniyet puanına girmez;
// raporda ayrı gösterilir, böylece haftalık eğilim her hafta aynı sorularla karşılaştırılır.
// ══════════════════════════════════════════════════════════════

export const AD = 'ZEKY ile haftayı değerlendirelim';
export const SABLON_SURUMU = 3;

export const SORU_TIPLERI = {
  emoji:  { ad: 'Yüz ifadeleri',  aciklama: '5 kademeli yüz ifadesi' },
  secim:  { ad: 'Tek seçim',      aciklama: 'Hazır seçeneklerden biri' },
  coklu:  { ad: 'Çoklu seçim',    aciklama: 'Birden fazla seçenek işaretlenir' },
  olcek:  { ad: 'Kaydırıcı',      aciklama: '0-10 arası sayısal' },
  metin:  { ad: 'Serbest metin',  aciklama: 'Veli kendi yazar' }
};

// Rapordaki sınıflar arası karşılaştırmanın sütunları
export const KONULAR = {
  cocuk:    { ad: 'Çocuğun haftası',           kisa: 'Çocuğun haftası' },
  ogretmen: { ad: 'Öğretmenler',               kisa: 'Öğretmenler' },
  iletisim: { ad: 'Bilgilendirme ve iletişim', kisa: 'İletişim' }
};
export const SIKLIKLAR = { haftalik: 'Her hafta', aylik: 'Yalnız ayın son haftası' };
export const AYLIK_BOLUM = 'Ayın öğretmen bölümü';

// Öğretmen bölümündeki ifadelerin ortak cevapları (kısa etiket → basamak görünümü)
const KATILIM = () => [
  { deger: 'hic',     etiket: 'Hiç',     puan: 0 },
  { deger: 'az',      etiket: 'Az',      puan: 2.5 },
  { deger: 'kismen',  etiket: 'Kısmen',  puan: 5 },
  { deger: 'evet',    etiket: 'Evet',    puan: 7.5 },
  { deger: 'tamamen', etiket: 'Tamamen', puan: 10 }
];

export const VARSAYILAN_SABLON = Object.freeze({
  surum: SABLON_SURUMU,
  aktif: true,
  baslik: AD,
  altBaslik: '',          // boşsa soru sayısından hesaplanır (ozetYazi)
  aciklama: 'Dönüşlerinizi önemsiyoruz. Haftayı sizin gözünüzden görmek, okulumuzun gelişimi için bize yol gösteriyor.',
  gizlilikNotu: 'Yanıtlarınızı yalnızca okul yönetimi görür; öğretmenlere isim ve tek tek yanıt olarak gösterilmez.',
  gonderGunu: 5,          // 5 = Cuma
  gonderSaati: '19:00',
  sorular: [
    { id: 'h1', tip: 'emoji', zorunlu: true, konu: 'cocuk',
      metin: 'Bu hafta {cocuk} okula nasıl gitti?',
      secenekler: [
        { deger: 1, emoji: '😟', etiket: 'İsteksiz' },
        { deger: 2, emoji: '😕', etiket: 'Biraz zor' },
        { deger: 3, emoji: '🙂', etiket: 'İyi' },
        { deger: 4, emoji: '😊', etiket: 'Severek' },
        { deger: 5, emoji: '🤩', etiket: 'Koşarak' }
      ] },
    { id: 'c1', tip: 'secim', zorunlu: true, konu: 'cocuk',
      metin: 'Okuldan döndüğünde {cocuk} genelde nasıldı?',
      secenekler: [
        { deger: 'neseli',  etiket: 'Neşeli ve enerjik',     puan: 10, ikon: 'sun' },
        { deger: 'sakin',   etiket: 'Sakin ve mutlu',        puan: 10, ikon: 'smile' },
        { deger: 'yorgun',  etiket: 'Yorgun ama keyifli',    puan: 8,  ikon: 'battery-medium' },
        { deger: 'gergin',  etiket: 'Gergin ya da huysuz',   puan: 2,  ikon: 'cloud-lightning' }
      ] },
    { id: 'h2', tip: 'coklu', zorunlu: false, konu: 'cocuk',
      metin: 'Bu hafta {cocuk} eve okuldan neler anlattı?',
      ipucu: 'Birden fazla seçebilirsiniz',
      secenekler: [
        { deger: 'arkadas',   etiket: 'Arkadaşlarını',           ikon: 'users-round' },
        { deger: 'oyun',      etiket: 'Bir oyunu ya da etkinliği', ikon: 'puzzle' },
        { deger: 'ogrendi',   etiket: 'Yeni öğrendiği bir şeyi',  ikon: 'lightbulb' },
        { deger: 'ogretmen',  etiket: 'Öğretmenlerini',           ikon: 'heart-handshake' },
        { deger: 'orman',     etiket: 'Orman ya da bahçeyi',      ikon: 'trees' },
        { deger: 'yemek',     etiket: 'Yemekleri',                ikon: 'utensils' },
        { deger: 'anlatmadi', etiket: 'Pek bir şey anlatmadı',    ikon: 'message-circle-off', tekil: true }
      ] },
    { id: 'c2', tip: 'secim', zorunlu: true, konu: 'cocuk',
      metin: '{cocuk} okulda yaptığı bir şeyi evde tekrarladı mı?',
      ipucu: 'Bir şarkı, oyun, çalışma ya da orman etkinliği',
      secenekler: [
        { deger: 'birkac',  etiket: 'Evet, birkaç kez',  puan: 10, ikon: 'repeat' },
        { deger: 'bir',     etiket: 'Bir kez',           puan: 8,  ikon: 'repeat-1' },
        { deger: 'hayir',   etiket: 'Hayır',             puan: 5,  ikon: 'circle-minus' },
        { deger: 'farketmedim', etiket: 'Fark etmedim',  ikon: 'eye-off' }
      ] },
    { id: 'h3', tip: 'secim', zorunlu: true, konu: 'iletisim',
      metin: 'Sınıfta olup bitenlerden ne kadar haberdardınız?',
      ipucu: 'Günlük, fotoğraflar, mesajlar ve duyurular',
      secenekler: [
        { deger: 'hic',     etiket: 'Hiç',        puan: 0 },
        { deger: 'az',      etiket: 'Az',         puan: 3 },
        { deger: 'orta',    etiket: 'Orta',       puan: 5 },
        { deger: 'cogu',    etiket: 'Çoğu',       puan: 8 },
        { deger: 'tamamen', etiket: 'Tamamen',    puan: 10 }
      ] },
    { id: 'o1', tip: 'secim', zorunlu: true, konu: 'ogretmen',
      metin: 'Bu hafta öğretmenlerle iletişiminiz nasıldı?',
      ipucu: 'Kapıda, mesajda ya da telefonda',
      secenekler: [
        { deger: 'cokiyi',  etiket: 'Çok iyiydi',           puan: 10,  ikon: 'heart-handshake' },
        { deger: 'iyi',     etiket: 'İyiydi',               puan: 7.5, ikon: 'thumbs-up' },
        { deger: 'idare',   etiket: 'İdare eder',           puan: 5,   ikon: 'meh' },
        { deger: 'zayif',   etiket: 'Zayıftı',              puan: 2,   ikon: 'frown' },
        { deger: 'olmadi',  etiket: 'Bu hafta iletişim olmadı', ikon: 'circle-minus' }
      ] },
    { id: 'h4', tip: 'secim', zorunlu: true, konu: 'iletisim',
      metin: 'Bir sorunuz ya da isteğiniz olduğunda okula kolayca ulaşabildiniz mi?',
      secenekler: [
        { deger: 'kolay',   etiket: 'Evet, kolayca',          puan: 10, ikon: 'circle-check' },
        { deger: 'gec',     etiket: 'Ulaştım ama biraz geç oldu', puan: 5, ikon: 'clock-3' },
        { deger: 'ulasamadim', etiket: 'Ulaşamadım',          puan: 0,  ikon: 'circle-x' },
        { deger: 'gerekmedi', etiket: 'Bu hafta gerek olmadı', ikon: 'minus-circle' }
      ] },
    { id: 'a1', tip: 'secim', zorunlu: true, konu: 'ogretmen', siklik: 'aylik', bolum: AYLIK_BOLUM,
      metin: 'Öğretmenlerin çocuğunuzu iyi tanıdığını hissediyor musunuz?', secenekler: KATILIM() },
    { id: 'a2', tip: 'secim', zorunlu: true, konu: 'ogretmen', siklik: 'aylik', bolum: AYLIK_BOLUM,
      metin: 'Çocuğunuzun gelişimi hakkında öğretmenlerden yeterli bilgi alıyor musunuz?', secenekler: KATILIM() },
    { id: 'a3', tip: 'secim', zorunlu: true, konu: 'ogretmen', siklik: 'aylik', bolum: AYLIK_BOLUM,
      metin: 'Öğretmenlere bir şey söylediğinizde ilgiyle dinlendiğinizi hissediyor musunuz?', secenekler: KATILIM() },
    { id: 'a4', tip: 'secim', zorunlu: true, konu: 'ogretmen', siklik: 'aylik', bolum: AYLIK_BOLUM,
      metin: '{cocuk} öğretmenlerini seviyor ve onlara güveniyor mu?', secenekler: KATILIM() },
    { id: 'a5', tip: 'metin', zorunlu: false, konu: 'ogretmen', siklik: 'aylik', bolum: AYLIK_BOLUM,
      metin: 'Öğretmenlerimiz için bir teşekkürünüz ya da öneriniz var mı?',
      ipucu: 'İsteğe bağlı · okul yönetimi okur',
      ornek: 'Örn. Orman gününden sonra gönderdiğiniz fotoğraflar için teşekkürler.' },
    { id: 'h5', tip: 'metin', zorunlu: false,
      metin: 'Haftanın sizin için en güzel anı ya da bizimle paylaşmak istediğiniz bir şey var mı?',
      ipucu: 'İsteğe bağlı',
      ornek: 'Örn. Eve gelince ormanda bulduğu yaprağı gösterdi.' }
  ]
});

const kopya = (o) => JSON.parse(JSON.stringify(o));

// Kayıtlı şablonu çözer. Eski sürümlü şablon (1-2) yeni soru setine geçer; aktif/pasif tercihi ile
// gönderim günü/saati korunur (sürüm 2'de ayarlar ekranından kaydedilmiş olabilir).
export function sablonCoz(kayit) {
  const v = kayit && typeof kayit === 'object' ? kayit : null;
  if (!v || !(Number(v.surum) >= SABLON_SURUMU)) {
    const s = kopya(VARSAYILAN_SABLON);
    if (v && v.aktif === false) s.aktif = false;
    if (v && Number(v.surum) >= 2) {
      if (Number.isInteger(Number(v.gonderGunu)) && v.gonderGunu !== '' && v.gonderGunu != null) s.gonderGunu = Number(v.gonderGunu) % 7;
      if (saatGecerli(v.gonderSaati)) s.gonderSaati = v.gonderSaati;
    }
    return s;
  }
  const s = Object.assign(kopya(VARSAYILAN_SABLON), kopya(v));
  if (!Array.isArray(s.sorular)) s.sorular = [];
  return s;
}

// ── Zaman (İstanbul) ──
const ISTANBUL = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short'
});
const HAFTA_GUNU = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
export function istanbul(an = new Date()) {
  const p = Object.fromEntries(ISTANBUL.formatToParts(an).map(x => [x.type, x.value]));
  return { gun: `${p.year}-${p.month}-${p.day}`, saat: `${p.hour}:${p.minute}`, haftaGunu: HAFTA_GUNU[p.weekday] };
}
// Uygulamadaki ve sunucudaki ISO hafta kodu ("2026-W51")
export function haftaKodu(gun) {
  const [y, m, d] = String(gun).split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  const g = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - g);
  const yilBasi = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return t.getUTCFullYear() + '-W' + String(Math.ceil((((t - yilBasi) / 86400000) + 1) / 7)).padStart(2, '0');
}
const isoGun = (haftaGunu) => (haftaGunu === 0 ? 7 : haftaGunu);   // Pazartesi=1 … Pazar=7
const saatGecerli = (s) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(s || ''));
export const GUN_ADLARI = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

// Form, gönderim gününün saatinden haftanın sonuna (Pazar 23:59) kadar açıktır.
export function pencere(an = new Date(), sablon = VARSAYILAN_SABLON) {
  const s = istanbul(an);
  const gonderGunu = Number.isInteger(Number(sablon?.gonderGunu)) ? Number(sablon.gonderGunu) % 7 : 5;
  const saat = saatGecerli(sablon?.gonderSaati) ? sablon.gonderSaati : '19:00';
  const bugun = isoGun(s.haftaGunu), hedef = isoGun(gonderGunu);
  const acik = bugun > hedef || (bugun === hedef && s.saat >= saat);
  const acilisYazi = `${GUN_ADLARI[gonderGunu]} ${saat}`;
  return { acik, hafta: haftaKodu(s.gun), bugun: s.gun, acilisYazi, gonderGunu, saat };
}

// ISO haftasında gönderim gününün tarihi ("2026-W52", 5) → "2026-12-25"
function pazartesi(kod) {
  const m = /^(\d{4})-W(\d{2})$/.exec(String(kod || ''));
  if (!m) return null;
  const d4 = new Date(Date.UTC(Number(m[1]), 0, 4));
  const pzt = new Date(d4); pzt.setUTCDate(d4.getUTCDate() - ((d4.getUTCDay() || 7) - 1) + (Number(m[2]) - 1) * 7);
  return pzt;
}
export function gonderimTarihi(hafta, gonderGunu = 5) {
  const pzt = pazartesi(hafta);
  if (!pzt) return null;
  const g = Number.isInteger(Number(gonderGunu)) ? Number(gonderGunu) % 7 : 5;
  pzt.setUTCDate(pzt.getUTCDate() + isoGun(g) - 1);
  return pzt.toISOString().slice(0, 10);
}
// Ayın son gönderim haftası mı? (ör. ayın son Cuma'sı: bir hafta sonrası başka aya düşer)
export function ayinSonHaftasi(hafta, gonderGunu = 5) {
  const t = gonderimTarihi(hafta, gonderGunu);
  if (!t) return false;
  const d = new Date(t + 'T12:00:00Z'), s = new Date(d);
  s.setUTCDate(d.getUTCDate() + 7);
  return s.getUTCMonth() !== d.getUTCMonth();
}
// O hafta veliye gösterilecek sorular. tumu: önizlemede aylık bölüm de görünür.
export function haftaSorulari(sablon, hafta, { tumu = false } = {}) {
  const aylik = tumu || ayinSonHaftasi(hafta, sablon?.gonderGunu ?? 5);
  return (sablon?.sorular || []).filter(s => s && (s.siklik !== 'aylik' || aylik));
}
// "8 kısa soru · yaklaşık 2 dakika"
export function sureYazi(n) { return `Yaklaşık ${Math.max(1, Math.round((Number(n) || 0) * 13 / 60))} dakika`; }
export function ozetYazi(n) { return `${n} kısa soru · ${sureYazi(n).toLocaleLowerCase('tr')}`; }

// ── Puanlama (0-10). Serbest metin, çoklu seçim ve puansız seçenek puana girmez ──
export function soruPuani(s, y) {
  if (!s || y == null || y === '' || (Array.isArray(y) && !y.length)) return null;
  if (s.tip === 'emoji') {
    const enBuyuk = Math.max(...(s.secenekler || []).map(x => Number(x.deger) || 0), 1);
    return (Number(y) / enBuyuk) * 10;
  }
  if (s.tip === 'olcek') return (Number(y) / (Number(s.max) || 10)) * 10;
  if (s.tip === 'secim') {
    const sec = (s.secenekler || []).find(x => String(x.deger) === String(y));
    return sec && sec.puan != null && sec.puan !== '' ? Number(sec.puan) : null;
  }
  return null;
}
// Haftalık memnuniyet puanı: aylık bölüm girmez (haftalar aynı sorularla karşılaştırılsın).
export function puanla(yanitlar, sablon) {
  const puanlar = (sablon?.sorular || []).filter(s => s.siklik !== 'aylik')
    .map(s => soruPuani(s, yanitlar?.[s.id])).filter(p => p != null && Number.isFinite(p));
  return puanlar.length ? Math.round((puanlar.reduce((a, b) => a + b, 0) / puanlar.length) * 10) / 10 : 0;
}

export const yanitVarMi = (y) => !(y == null || y === '' || (Array.isArray(y) && !y.length));
export function eksikZorunlu(sablon, yanitlar) {
  return (sablon?.sorular || []).findIndex(s => s.zorunlu && !yanitVarMi(yanitlar?.[s.id]));
}

// Çoklu seçim: "tekil" seçenek (ör. "Pek bir şey anlatmadı") diğerleriyle birlikte seçilemez.
export function cokluDegistir(soru, mevcut, deger) {
  const liste = Array.isArray(mevcut) ? mevcut.slice() : [];
  const sec = (soru?.secenekler || []).find(x => String(x.deger) === String(deger));
  if (!sec) return liste;
  const i = liste.indexOf(String(sec.deger));
  if (i >= 0) { liste.splice(i, 1); return liste; }
  const tekiller = new Set((soru.secenekler || []).filter(x => x.tekil).map(x => String(x.deger)));
  if (sec.tekil) return [String(sec.deger)];
  return [...liste.filter(d => !tekiller.has(d)), String(sec.deger)];
}

export function metinDoldur(metin, cocukAd) {
  const ad = String(cocukAd || '').trim().split(/\s+/)[0] || 'çocuğunuz';
  const t = String(metin || '').replace(/\{cocuk\}/g, ad);
  return t.charAt(0).toLocaleUpperCase('tr') + t.slice(1);
}

// memnuniyet/{email__hafta} belgesinin alanları (ZEKY memnuniyetKaydet ile aynı biçim)
export function kayitVerisi({ email, cocuk, sablon, yanitlar, hafta, kaynak = 'zeky' }) {
  const temiz = {};
  for (const s of (sablon?.sorular || [])) {
    const y = yanitlar?.[s.id];
    if (!yanitVarMi(y)) continue;
    temiz[s.id] = s.tip === 'metin' ? String(y).trim().slice(0, 1500)
      : s.tip === 'coklu' ? (Array.isArray(y) ? y.map(String).slice(0, 20) : [])
      : y;
  }
  const yorum = (sablon?.sorular || []).filter(s => s.tip === 'metin' && temiz[s.id]).map(s => temiz[s.id]).join('\n');
  return {
    veliEmail: String(email || '').toLowerCase(),
    ogrenciId: cocuk?.id || '',
    ogrenciAd: cocuk?.ogrenciAdSoyad || cocuk?.adSoyad || '',
    sinif: cocuk?.sinif || '',
    hafta, puan: puanla(temiz, sablon), puanlar: {}, yanitlar: temiz, yorum, oneri: '',
    gizlilik: 'acik', kaynak, sablonSurumu: Number(sablon?.surum) || 1
  };
}

// ── Yönetim analizi (portal kurucu müdür ekranı) ──
// Sınıf adları farklı yazılabilir ("Lavanta Çiçekleri Sınıfı", "Lavanta Çiçekleri", eski kimlik "nar_cicekleri");
// rapor hepsini tek sınıf sayar.
const ESKI_SINIF = { papatyalar: 'Mimoza Çiçekleri', kardelenler: 'Yasemin Çiçekleri', nar_cicekleri: 'Lavanta Çiçekleri' };
export function sinifCoz(s) {
  const t = String(s || '').trim();
  if (!t) return 'Sınıfı belirsiz';
  if (ESKI_SINIF[t]) return ESKI_SINIF[t];
  return t.replace(/\s+sınıfı$/iu, '').replace(/\s+SINIFI$/u, '').trim() || t;
}
// Kaydın haftalık puanı: güncel şablonla yeniden hesaplanır; eski sürüm kayıtta kayıtlı puan kullanılır.
export function kayitPuani(k, sablon) {
  const p = puanla(k?.yanitlar || {}, sablon);
  if (p > 0) return p;
  const e = Number(k?.puan);
  return Number.isFinite(e) && e > 0 ? e : null;
}
const ortalama = (l) => l.length ? l.reduce((a, b) => a + b, 0) / l.length : null;
const yuvarla1 = (x) => x == null ? null : Math.round(x * 10) / 10;
const yuzde = (x) => x == null ? null : Math.round(x * 10);      // 0-10 → %0-100

// "2026-W51" → n hafta önceki kod
export function haftaOnce(kod, n) {
  const pzt = pazartesi(kod);
  if (!pzt) return kod;
  pzt.setUTCDate(pzt.getUTCDate() - n * 7 + 3);
  return haftaKodu(pzt.toISOString().slice(0, 10));
}

// kayitlar: memnuniyet belgeleri; ogrenciler: aktif öğrenciler ({ sinif }) — katılım oranı için.
export function analiz(kayitlar, sablon, { hafta, ogrenciler = [], haftaSayisi = 8 } = {}) {
  const tum = (kayitlar || []).filter(k => k && k.hafta);
  const haftalar = [...new Set(tum.map(k => k.hafta))].sort();
  const secilen = hafta || haftalar.at(-1) || null;
  const sonHaftalar = haftalar.filter(h => !secilen || h <= secilen).slice(-haftaSayisi);
  const ort = (l) => yuvarla1(ortalama(l.map(k => kayitPuani(k, sablon)).filter(x => x != null)));
  const bu = tum.filter(k => k.hafta === secilen);
  const onceki = sonHaftalar.length > 1 ? tum.filter(k => k.hafta === sonHaftalar.at(-2)) : [];

  const veliSayisi = {};
  for (const o of ogrenciler) { const s = sinifCoz(o.sinif); veliSayisi[s] = (veliSayisi[s] || 0) + 1; }
  const siniflar = [...new Set([...Object.keys(veliSayisi), ...bu.map(k => sinifCoz(k.sinif))])].sort((a, b) => a.localeCompare(b, 'tr'))
    .map(s => {
      const l = bu.filter(k => sinifCoz(k.sinif) === s);
      const toplam = veliSayisi[s] || 0;
      return { sinif: s, yanit: l.length, toplam, katilim: toplam ? Math.round(l.length / toplam * 100) : null, endeks: ort(l),
        trend: sonHaftalar.map(h => ort(tum.filter(k => k.hafta === h && sinifCoz(k.sinif) === s))) };
    });

  const sorular = (sablon?.sorular || []).map(q => soruOzeti(q, bu));

  const toplamVeli = ogrenciler.length;
  const endeks = ort(bu), oncekiEndeks = ort(onceki);
  const isaretler = [];
  for (const s of siniflar) {
    const t = s.trend.filter(x => x != null);
    if (t.length >= 3 && t.at(-1) < t.at(-2) && t.at(-2) < t.at(-3) && t.at(-3) - t.at(-1) >= 0.8) {
      isaretler.push({ sinif: s.sinif, tur: 'dusus', metin: `İki hafta üst üste düşüş: %${yuzde(t.at(-3))} → %${yuzde(t.at(-1))}` });
    }
    if (s.endeks != null && s.endeks < 6.5) isaretler.push({ sinif: s.sinif, tur: 'dusuk', metin: `Bu hafta memnuniyet düşük: %${yuzde(s.endeks)}` });
    if (s.toplam >= 5 && s.katilim != null && s.katilim < 30) isaretler.push({ sinif: s.sinif, tur: 'katilim', metin: `Katılım düşük: %${s.katilim} (${s.yanit}/${s.toplam})` });
  }
  return {
    hafta: secilen, haftalar, sonHaftalar,
    yanit: bu.length, toplamVeli, katilim: toplamVeli ? Math.round(bu.length / toplamVeli * 100) : null,
    endeks, degisim: endeks != null && oncekiEndeks != null ? Math.round((endeks - oncekiEndeks) * 10) / 10 : null,
    genelTrend: sonHaftalar.map(h => ort(tum.filter(k => k.hafta === h))),
    katilimTrend: sonHaftalar.map(h => tum.filter(k => k.hafta === h).length),
    siniflar, sorular, isaretler
  };
}

// Bir sorunun dağılımı (kayıt listesi üzerinden)
export function soruOzeti(q, liste) {
  const yanitlar = liste.map(k => (k.yanitlar || {})[q.id]).filter(yanitVarMi);
  const sonuc = { id: q.id, tip: q.tip, metin: q.metin, konu: q.konu || '', siklik: q.siklik || 'haftalik', adet: yanitlar.length };
  if (q.tip === 'metin') {
    sonuc.metinler = liste.filter(k => yanitVarMi((k.yanitlar || {})[q.id]))
      .map(k => ({ metin: String(k.yanitlar[q.id]), sinif: sinifCoz(k.sinif), ogrenciAd: k.ogrenciAd || '', tarih: k.tarih || '' }));
    return sonuc;
  }
  const sayim = {};
  for (const y of yanitlar) for (const d of (Array.isArray(y) ? y : [y])) sayim[String(d)] = (sayim[String(d)] || 0) + 1;
  sonuc.secenekler = (q.secenekler || []).map(o => ({ deger: String(o.deger), etiket: o.etiket || String(o.deger),
    adet: sayim[String(o.deger)] || 0, oran: yanitlar.length ? Math.round((sayim[String(o.deger)] || 0) / yanitlar.length * 100) : 0 }));
  const puanlar = yanitlar.map(y => soruPuani(q, y)).filter(p => p != null);
  sonuc.ortalama = puanlar.length ? Math.round(puanlar.reduce((a, b) => a + b, 0) / puanlar.length * 10) / 10 : null;
  return sonuc;
}

// ── Sınıflar arası karşılaştırma ──
// haftalar: karşılaştırılacak hafta kodları (ör. yalnız seçili hafta ya da son 4 hafta).
// memnuniyet: kayıtların haftalık puan ortalaması × 10 (%). Konular yalnız haftalık sorulardan hesaplanır.
export function karsilastir(kayitlar, sablon, { haftalar = [], ogrenciler = [] } = {}) {
  const set = new Set(haftalar);
  const liste = (kayitlar || []).filter(k => k && set.has(k.hafta));
  const sorular = (sablon?.sorular || []).filter(q => q.siklik !== 'aylik' && q.tip !== 'metin' && q.tip !== 'coklu');
  const konuAnahtarlari = Object.keys(KONULAR).filter(k => sorular.some(q => q.konu === k));
  const olc = (l) => {
    const soruPuanlari = {};
    for (const q of sorular) {
      const p = l.map(k => soruPuani(q, (k.yanitlar || {})[q.id])).filter(x => x != null);
      soruPuanlari[q.id] = { ort: yuzde(ortalama(p)), adet: p.length, konu: q.konu || '' };
    }
    const konular = {};
    for (const kn of konuAnahtarlari) {
      const p = sorular.filter(q => q.konu === kn).flatMap(q => l.map(k => soruPuani(q, (k.yanitlar || {})[q.id])).filter(x => x != null));
      konular[kn] = { ort: yuzde(ortalama(p)), adet: p.length };
    }
    const puan = l.map(k => kayitPuani(k, sablon)).filter(x => x != null);
    return { yanit: l.length, memnuniyet: yuzde(ortalama(puan)), konular, sorular: soruPuanlari };
  };
  const okul = olc(liste);
  const veliSayisi = {};
  for (const o of ogrenciler) { const s = sinifCoz(o.sinif); veliSayisi[s] = (veliSayisi[s] || 0) + 1; }
  const adlar = [...new Set([...Object.keys(veliSayisi), ...liste.map(k => sinifCoz(k.sinif))])].sort((a, b) => a.localeCompare(b, 'tr'));
  const haftaSayisi = Math.max(1, set.size);
  const siniflar = adlar.map(ad => {
    const l = liste.filter(k => sinifCoz(k.sinif) === ad);
    const o = olc(l);
    const toplam = veliSayisi[ad] || 0;
    const katilim = toplam ? Math.min(100, Math.round(l.length / (toplam * haftaSayisi) * 100)) : null;
    const fark = o.memnuniyet != null && okul.memnuniyet != null ? o.memnuniyet - okul.memnuniyet : null;
    return { sinif: ad, toplam, katilim, ...o, fark, azYanit: l.length > 0 && l.length < 3, neden: nedenYaz(o, okul, sorular) };
  });
  return { haftalar: [...set].sort(), okul, siniflar, konular: konuAnahtarlari, sorular: sorular.map(q => ({ id: q.id, metin: q.metin, konu: q.konu || '' })) };
}

// "Fark nereden geliyor?" — sınıfın konu ve soru puanlarını okul ortalamasıyla karşılaştırır.
function nedenYaz(s, okul, sorular) {
  if (!s.yanit || s.memnuniyet == null) return '';
  const fark = s.memnuniyet - (okul.memnuniyet ?? s.memnuniyet);
  const konuFarklari = Object.entries(s.konular)
    .filter(([k, v]) => v.ort != null && okul.konular[k]?.ort != null)
    .map(([k, v]) => ({ k, ad: KONULAR[k]?.ad || k, s: v.ort, o: okul.konular[k].ort, d: v.ort - okul.konular[k].ort }));
  const soruFarklari = sorular
    .map(q => ({ q, v: s.sorular[q.id], o: okul.sorular[q.id] }))
    .filter(x => x.v?.ort != null && x.o?.ort != null && x.v.adet >= 1)
    .map(x => ({ metin: metinDoldur(x.q.metin, 'çocuğunuz'), s: x.v.ort, o: x.o.ort, d: x.v.ort - x.o.ort }));
  const zayif = konuFarklari.filter(x => x.d <= -5).sort((a, b) => a.d - b.d);
  const guclu = konuFarklari.filter(x => x.d >= 5).sort((a, b) => b.d - a.d);
  const enZayifSoru = soruFarklari.filter(x => x.d <= -10).sort((a, b) => a.d - b.d)[0];
  const konuYaz = (l) => l.slice(0, 2).map(x => `${x.ad} (%${x.s} · okul %${x.o})`).join(' ve ');
  let metin;
  if (fark <= -3) {
    metin = `Okul ortalamasının ${Math.abs(fark)} puan altında.`;
    if (zayif.length) metin += ` Farkın çoğu ${konuYaz(zayif)} ${zayif.length > 1 ? 'konularından' : 'konusundan'} geliyor.`;
    if (enZayifSoru) metin += ` En çok ayrışan soru: “${enZayifSoru.metin}” (%${enZayifSoru.s} · okul %${enZayifSoru.o}).`;
  } else if (fark >= 3) {
    metin = `Okul ortalamasının ${fark} puan üstünde.`;
    if (guclu.length) metin += ` En güçlü olduğu konu: ${konuYaz(guclu.slice(0, 1))}.`;
    if (zayif.length) metin += ` Yine de ${konuYaz(zayif.slice(0, 1))} ortalamanın altında.`;
  } else {
    metin = 'Okul ortalamasına yakın.';
    if (zayif.length) metin += ` ${konuYaz(zayif.slice(0, 1))} ortalamanın altında.`;
  }
  return metin;
}

// ── Ayın öğretmen bölümü: seçili haftaya kadarki son aylık bölüm ──
export function ogretmenBolumu(kayitlar, sablon, { hafta, ogrenciler = [] } = {}) {
  const sorular = (sablon?.sorular || []).filter(q => q.siklik === 'aylik');
  if (!sorular.length) return null;
  const gun = sablon?.gonderGunu ?? 5;
  const aylikMi = (k) => sorular.some(q => yanitVarMi((k.yanitlar || {})[q.id]));
  const adaylar = [...new Set((kayitlar || []).filter(k => k && k.hafta && (!hafta || k.hafta <= hafta) && aylikMi(k)).map(k => k.hafta))].sort();
  const secilen = adaylar.at(-1);
  if (!secilen) return { hafta: null, sorular: sorular.map(q => ({ id: q.id, metin: q.metin, tip: q.tip })), siniflar: [], yanit: 0 };
  const liste = kayitlar.filter(k => k.hafta === secilen && aylikMi(k));
  const puanli = sorular.filter(q => q.tip !== 'metin' && q.tip !== 'coklu');
  const olc = (l) => {
    const soruOrt = {};
    for (const q of puanli) {
      const p = l.map(k => soruPuani(q, (k.yanitlar || {})[q.id])).filter(x => x != null);
      soruOrt[q.id] = yuzde(ortalama(p));
    }
    const hepsi = puanli.flatMap(q => l.map(k => soruPuani(q, (k.yanitlar || {})[q.id])).filter(x => x != null));
    return { yanit: l.length, ort: yuzde(ortalama(hepsi)), sorular: soruOrt };
  };
  const veliSayisi = {};
  for (const o of ogrenciler) { const s = sinifCoz(o.sinif); veliSayisi[s] = (veliSayisi[s] || 0) + 1; }
  const adlar = [...new Set([...Object.keys(veliSayisi), ...liste.map(k => sinifCoz(k.sinif))])].sort((a, b) => a.localeCompare(b, 'tr'));
  const tarih = gonderimTarihi(secilen, gun);
  const d = tarih ? new Date(tarih + 'T12:00:00Z') : null;
  return {
    hafta: secilen, ay: d ? `${AYLAR[d.getUTCMonth()]} ${d.getUTCFullYear()}` : '', yanit: liste.length,
    okul: olc(liste),
    siniflar: adlar.map(ad => ({ sinif: ad, toplam: veliSayisi[ad] || 0, ...olc(liste.filter(k => sinifCoz(k.sinif) === ad)) })),
    sorular: sorular.map(q => q.tip === 'metin' ? soruOzeti(q, liste) : { id: q.id, metin: q.metin, tip: q.tip }),
  };
}

// "2026-W51" → "14 Ara" (grafik ekseni için kısa)
export function haftaKisa(kod) {
  const m = /^(\d{4})-W(\d{2})$/.exec(String(kod || ''));
  if (!m) return String(kod || '');
  const d4 = new Date(Date.UTC(Number(m[1]), 0, 4));
  const pzt = new Date(d4); pzt.setUTCDate(d4.getUTCDate() - ((d4.getUTCDay() || 7) - 1) + (Number(m[2]) - 1) * 7);
  return `${pzt.getUTCDate()} ${AYLAR[pzt.getUTCMonth()].slice(0, 3)}`;
}

// "2026-W51" → "14–20 Aralık 2026"
const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export function haftaAraligi(kod) {
  const m = /^(\d{4})-W(\d{2})$/.exec(String(kod || ''));
  if (!m) return String(kod || '');
  const y = Number(m[1]), w = Number(m[2]);
  const d4 = new Date(Date.UTC(y, 0, 4));
  const pzt = new Date(d4); pzt.setUTCDate(d4.getUTCDate() - ((d4.getUTCDay() || 7) - 1) + (w - 1) * 7);
  const paz = new Date(pzt); paz.setUTCDate(pzt.getUTCDate() + 6);
  const a1 = AYLAR[pzt.getUTCMonth()], a2 = AYLAR[paz.getUTCMonth()];
  return a1 === a2 ? `${pzt.getUTCDate()}–${paz.getUTCDate()} ${a2} ${paz.getUTCFullYear()}`
    : `${pzt.getUTCDate()} ${a1} – ${paz.getUTCDate()} ${a2} ${paz.getUTCFullYear()}`;
}

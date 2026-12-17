// ══════════════════════════════════════════════════════════════
// YENİ ÖĞRENCİ KARTI — saf hesaplar (tasarım: Öğrenci, Veli, Kayıt,
// Sözleşme ve çıktı). DOM'a dokunmaz; testlenir.
// ══════════════════════════════════════════════════════════════

const dolu = v => String(v ?? '').trim() !== '';

// Sözleşme için gerekenler. Veli alanları sözleşmeyi imzalayana göre.
export function imzalayanVelileri(imzalayan) {
  const s = String(imzalayan || 'Anne');
  if (s === 'Anne ve Baba') return ['anne', 'baba'];
  if (s === 'Baba') return ['baba'];
  if (s === 'Vasi') return ['vasi'];
  return ['anne'];
}
const VELI_AD = {anne: 'Anne', baba: 'Baba', vasi: 'Vasi'};

export function tamamlanmaKalemleri(imzalayan) {
  const veliler = imzalayanVelileri(imzalayan);
  return [
    {id: 'kimlik', ad: 'Kimlik ve adres', sekme: 'ogrenci', alanlar: ['ogrAyarTC', 'ogrAyarAdSoyad', 'ogrAyarCinsiyet', 'ogrAyarDogumTarihi', 'ogrAyarEvAdresi']},
    {id: 'veli', ad: veliler.length === 2 ? 'Anne ve baba bilgisi' : `${VELI_AD[veliler[0]]} bilgisi`, sekme: 'veli',
      alanlar: veliler.flatMap(v => [`${v}AyarAdSoyad`, `${v}AyarTC`, `${v}AyarCepTel`])},
    {id: 'sinif', ad: 'Sınıf ve program', sekme: 'kayit', alanlar: ['kayitAyarSinif', 'kayitAyarProgram']},
    {id: 'kan', ad: 'Kan grubu', sekme: 'ogrenci', alanlar: ['ogrAyarKanGrubu']},
    {id: 'acil1', ad: '1. acil yakın', sekme: 'ogrenci', alanlar: ['ogrAyarYakin1Ad', 'ogrAyarYakin1Tel']},
    {id: 'acil2', ad: '2. acil yakın', sekme: 'ogrenci', alanlar: ['ogrAyarYakin2Ad', 'ogrAyarYakin2Tel']}
  ];
}

// degerler: {alanId: değer}. Yüzde alan sayısına göre.
export function kartTamamlanma(degerler = {}, imzalayan = 'Anne') {
  const kalemler = tamamlanmaKalemleri(imzalayan).map(k => {
    const eksik = k.alanlar.filter(a => !dolu(degerler[a]));
    return {...k, tamam: eksik.length === 0, eksikAlan: eksik[0] || ''};
  });
  const toplam = kalemler.reduce((s, k) => s + k.alanlar.length, 0);
  const doluSayi = kalemler.reduce((s, k) => s + k.alanlar.filter(a => dolu(degerler[a])).length, 0);
  return {yuzde: toplam ? Math.floor(doluSayi / toplam * 100) : 0, kalemler, eksikSayisi: kalemler.filter(k => !k.tamam).length};
}

export function alerjiMetni(degerler = {}) {
  const p = [degerler.ogrAyarGidaAlerji, degerler.ogrAyarIlacAlerji].map(v => String(v ?? '').trim()).filter(Boolean);
  return p.join(' · ');
}

// Sözleşme sekmesi: renderCiktiOzet ile aynı eksik kuralı
export function sozlesmeEksikleri(veri) {
  if (!veri) return ['Öğrenci bilgisi'];
  const e = [];
  if (!dolu(veri.ogrenci?.adSoyad)) e.push('Öğrenci ad soyad');
  if (!dolu(veri.ogrenci?.tcKimlik)) e.push('Öğrenci T.C. kimlik');
  if (!dolu(veri.ogrenci?.evAdresi)) e.push('Ev adresi');
  if (!dolu(veri.ogrenci?.sinif)) e.push('Sınıf');
  if (!dolu(veri.anne?.adSoyad) && !dolu(veri.baba?.adSoyad)) e.push('En az bir veli (anne veya baba)');
  if (!(Number(veri.odeme?.aylikAidat) > 0)) e.push('Aylık ücret');
  return e;
}

const AYLAR = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
export function kisaTarihSaat(iso) {
  const d = new Date(iso);
  if (!iso || isNaN(d)) return '';
  const p = new Intl.DateTimeFormat('tr-TR', {timeZone: 'Europe/Istanbul', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false}).formatToParts(d);
  const g = t => p.find(x => x.type === t)?.value || '';
  return `${Number(g('day'))} ${AYLAR[Number(g('month')) - 1]} ${g('hour')}:${g('minute')}`;
}

// Üç adım: bilgiler · yazdırıldı · imzalandı
export function sozlesmeAdimlari({eksikler = [], cikti = null, imzali = false, kim = ''} = {}) {
  return [
    {no: 1, ad: 'Bilgiler hazır', durum: eksikler.length ? 'uyari' : 'tamam', alt: eksikler.length ? `${eksikler.length} eksik` : 'Eksik yok'},
    {no: 2, ad: 'Yazdırıldı', durum: cikti?.tarih ? 'tamam' : 'bekliyor', alt: cikti?.tarih ? [kisaTarihSaat(cikti.tarih), kim || cikti.kimAd || String(cikti.kim || '').split('@')[0]].filter(Boolean).join(' · ') : 'Henüz değil'},
    {no: 3, ad: 'İmzalandı, dosyada', durum: imzali ? 'tamam' : 'bekliyor', alt: imzali ? 'Dosyada' : 'Bekliyor'}
  ];
}

// Servis: seçim düğmeleri ↔ mevcut select değerleri
export const SERVIS_SECENEKLERI = [
  {deger: 'Kullanmıyor', ad: 'Kullanmıyor'},
  {deger: 'Sadece Sabah', ad: 'Sabah'},
  {deger: 'Sadece Akşam', ad: 'Akşam'},
  {deger: 'Her İki Yön', ad: 'İki yön'}
];
export const servisKullaniyor = v => dolu(v) && v !== 'Kullanmıyor';

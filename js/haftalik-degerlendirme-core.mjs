// ══════════════════════════════════════════════════════════════
// "ZEKY ile haftayı değerlendirelim" — ORTAK ÇEKİRDEK (ZEKY + Portal)
// --------------------------------------------------------------
// Velinin haftayı kendi gözünden değerlendirdiği kısa form. Kayıtlar eskisi gibi
// memnuniyet/{veliEmail__YYYY-Www}; şablon ayarlar/memnuniyetAnketi.
// Bu dosya saf mantıktır (Firebase yok): şablon, açık olduğu saatler, puanlama,
// kayıt verisi ve yönetim analizi. Portal'da js/haftalik-degerlendirme-core.mjs
// olarak AYNI dosya durur; değişiklik iki depoda birlikte yapılır.
//
// Soru metinleri bilinçli olarak SÜREÇ ve ÇOCUK üzerinden yazılır; öğretmen
// puanlanmaz. Amaç sınıfta aksayan bir şey olup olmadığını velinin gözünden
// erken görmek ve okulun gelişimine yön vermektir.
// ══════════════════════════════════════════════════════════════

export const AD = 'ZEKY ile haftayı değerlendirelim';
export const SABLON_SURUMU = 2;

export const SORU_TIPLERI = {
  emoji:  { ad: 'Yüz ifadeleri',  aciklama: '5 kademeli yüz ifadesi' },
  secim:  { ad: 'Tek seçim',      aciklama: 'Hazır seçeneklerden biri' },
  coklu:  { ad: 'Çoklu seçim',    aciklama: 'Birden fazla seçenek işaretlenir' },
  olcek:  { ad: 'Kaydırıcı',      aciklama: '0-10 arası sayısal' },
  metin:  { ad: 'Serbest metin',  aciklama: 'Veli kendi yazar' }
};

export const VARSAYILAN_SABLON = Object.freeze({
  surum: SABLON_SURUMU,
  aktif: true,
  baslik: AD,
  altBaslik: '5 kısa soru · yaklaşık 1 dakika',
  aciklama: 'Dönüşlerinizi önemsiyoruz. Haftayı sizin gözünüzden görmek, okulumuzun gelişimi için bize yol gösteriyor.',
  gizlilikNotu: 'Yanıtlarınızı yalnızca okul yönetimi görür; öğretmenlere isim ve tek tek yanıt olarak gösterilmez.',
  gonderGunu: 5,          // 5 = Cuma
  gonderSaati: '19:00',
  sorular: [
    { id: 'h1', tip: 'emoji', zorunlu: true,
      metin: 'Bu hafta {cocuk} okula nasıl gitti?',
      secenekler: [
        { deger: 1, emoji: '😟', etiket: 'İsteksiz' },
        { deger: 2, emoji: '😕', etiket: 'Biraz zor' },
        { deger: 3, emoji: '🙂', etiket: 'İyi' },
        { deger: 4, emoji: '😊', etiket: 'Severek' },
        { deger: 5, emoji: '🤩', etiket: 'Koşarak' }
      ] },
    { id: 'h2', tip: 'coklu', zorunlu: false,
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
    { id: 'h3', tip: 'secim', zorunlu: true,
      metin: 'Sınıfta olup bitenlerden ne kadar haberdardınız?',
      ipucu: 'Günlük, fotoğraflar, mesajlar ve duyurular',
      secenekler: [
        { deger: 'hic',     etiket: 'Hiç',        puan: 0 },
        { deger: 'az',      etiket: 'Az',         puan: 3 },
        { deger: 'orta',    etiket: 'Orta',       puan: 5 },
        { deger: 'cogu',    etiket: 'Çoğu',       puan: 8 },
        { deger: 'tamamen', etiket: 'Tamamen',    puan: 10 }
      ] },
    { id: 'h4', tip: 'secim', zorunlu: true,
      metin: 'Bir sorunuz ya da isteğiniz olduğunda okula kolayca ulaşabildiniz mi?',
      secenekler: [
        { deger: 'kolay',   etiket: 'Evet, kolayca',          puan: 10, ikon: 'circle-check' },
        { deger: 'gec',     etiket: 'Ulaştım ama biraz geç oldu', puan: 5, ikon: 'clock-3' },
        { deger: 'ulasamadim', etiket: 'Ulaşamadım',          puan: 0,  ikon: 'circle-x' },
        { deger: 'gerekmedi', etiket: 'Bu hafta gerek olmadı', ikon: 'minus-circle' }
      ] },
    { id: 'h5', tip: 'metin', zorunlu: false,
      metin: 'Haftanın sizin için en güzel anı ya da bizimle paylaşmak istediğiniz bir şey var mı?',
      ipucu: 'İsteğe bağlı',
      ornek: 'Örn. Eve gelince ormanda bulduğu yaprağı gösterdi.' }
  ]
});

const kopya = (o) => JSON.parse(JSON.stringify(o));

// Kayıtlı şablonu çözer. Eski (sürüm 1) şablon yeni soru setine geçer; yalnız aktif/pasif tercihi korunur.
export function sablonCoz(kayit) {
  const v = kayit && typeof kayit === 'object' ? kayit : null;
  if (!v || !(Number(v.surum) >= SABLON_SURUMU)) {
    const s = kopya(VARSAYILAN_SABLON);
    if (v && v.aktif === false) s.aktif = false;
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
export function puanla(yanitlar, sablon) {
  const puanlar = (sablon?.sorular || []).map(s => soruPuani(s, yanitlar?.[s.id])).filter(p => p != null && Number.isFinite(p));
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
  return String(metin || '').replace(/\{cocuk\}/g, ad);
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
// kayitlar: memnuniyet belgeleri; ogrenciler: aktif öğrenciler ({ sinif }) — katılım oranı için.
export function analiz(kayitlar, sablon, { hafta, ogrenciler = [], haftaSayisi = 8 } = {}) {
  const tum = (kayitlar || []).filter(k => k && k.hafta);
  const haftalar = [...new Set(tum.map(k => k.hafta))].sort();
  const secilen = hafta || haftalar.at(-1) || null;
  const sonHaftalar = haftalar.filter(h => !secilen || h <= secilen).slice(-haftaSayisi);
  const ort = (l) => { const p = l.map(k => Number(k.puan) || 0).filter(x => x > 0);
    return p.length ? Math.round((p.reduce((a, b) => a + b, 0) / p.length) * 10) / 10 : null; };
  const bu = tum.filter(k => k.hafta === secilen);
  const onceki = sonHaftalar.length > 1 ? tum.filter(k => k.hafta === sonHaftalar.at(-2)) : [];
  const sinifAdi = (s) => String(s || '').trim() || 'Sınıfı belirsiz';

  const veliSayisi = {};
  for (const o of ogrenciler) { const s = sinifAdi(o.sinif); veliSayisi[s] = (veliSayisi[s] || 0) + 1; }
  const siniflar = [...new Set([...Object.keys(veliSayisi), ...bu.map(k => sinifAdi(k.sinif))])].sort((a, b) => a.localeCompare(b, 'tr'))
    .map(s => {
      const l = bu.filter(k => sinifAdi(k.sinif) === s);
      const toplam = veliSayisi[s] || 0;
      return { sinif: s, yanit: l.length, toplam, katilim: toplam ? Math.round(l.length / toplam * 100) : null, endeks: ort(l),
        trend: sonHaftalar.map(h => ort(tum.filter(k => k.hafta === h && sinifAdi(k.sinif) === s))) };
    });

  const sorular = (sablon?.sorular || []).map(q => {
    const yanitlar = bu.map(k => (k.yanitlar || {})[q.id]).filter(yanitVarMi);
    const sonuc = { id: q.id, tip: q.tip, metin: q.metin, adet: yanitlar.length };
    if (q.tip === 'metin') {
      sonuc.metinler = bu.filter(k => yanitVarMi((k.yanitlar || {})[q.id]))
        .map(k => ({ metin: String(k.yanitlar[q.id]), sinif: k.sinif || '', ogrenciAd: k.ogrenciAd || '', tarih: k.tarih || '' }));
      return sonuc;
    }
    const sayim = {};
    for (const y of yanitlar) for (const d of (Array.isArray(y) ? y : [y])) sayim[String(d)] = (sayim[String(d)] || 0) + 1;
    sonuc.secenekler = (q.secenekler || []).map(o => ({ deger: String(o.deger), etiket: o.etiket || String(o.deger),
      adet: sayim[String(o.deger)] || 0, oran: yanitlar.length ? Math.round((sayim[String(o.deger)] || 0) / yanitlar.length * 100) : 0 }));
    const puanlar = yanitlar.map(y => soruPuani(q, y)).filter(p => p != null);
    sonuc.ortalama = puanlar.length ? Math.round(puanlar.reduce((a, b) => a + b, 0) / puanlar.length * 10) / 10 : null;
    return sonuc;
  });

  const toplamVeli = ogrenciler.length;
  const endeks = ort(bu), oncekiEndeks = ort(onceki);
  const isaretler = [];
  for (const s of siniflar) {
    const t = s.trend.filter(x => x != null);
    if (t.length >= 3 && t.at(-1) < t.at(-2) && t.at(-2) < t.at(-3) && t.at(-3) - t.at(-1) >= 0.8) {
      isaretler.push({ sinif: s.sinif, tur: 'dusus', metin: `İki hafta üst üste düşüş: ${ondalik(t.at(-3))} → ${ondalik(t.at(-1))}` });
    }
    if (s.endeks != null && s.endeks < 6.5) isaretler.push({ sinif: s.sinif, tur: 'dusuk', metin: `Bu hafta endeks düşük: ${ondalik(s.endeks)} / 10` });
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

const ondalik = (v) => Number(v).toFixed(1).replace('.', ',');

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

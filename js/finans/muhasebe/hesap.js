// ═══════════════════════════════════════════════════════════════
// MUHASEBE — özet hesapları (DOM yok; Portal ve ileride ZEKY ortak)
// Tek kaynak: okulVerisi() (öğrenci dönem belgeleri, giderler, veli
// bildirimleri), fatura kayıtları (Faturalar ile aynı satırlar), fiş ve
// kredi kartı talepleri. Burada hiçbir şey yazılmaz.
// ═══════════════════════════════════════════════════════════════
import {kurus,bugun,planTuru,PLAN_TURLERI,ucretsizBilgisi,UCRETSIZ_TURLERI} from '../core.js?v=290';

const AY = /^\d{4}-(0[1-9]|1[0-2])$/;
const KISA = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
export const ayKisa = k => KISA[+k.slice(5, 7) - 1] + ' ' + k.slice(2, 4);
const ayEkle = (k, n) => new Date(Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1 + n, 1)).toISOString().slice(0, 7);
const TL = v => kurus(v);
const topla = (liste, f) => liste.reduce((s, x) => s + TL(f(x)), 0) / 100;

// "2026-2027" → Eylül 2026 … Ağustos 2027
export function donemAylari(donem) {
  const y = Number(String(donem || '').slice(0, 4));
  if (!Number.isInteger(y)) return [];
  return Array.from({length: 12}, (_, i) => ayEkle(`${y}-09`, i));
}

// Gider kategorileri (Portal giderler koleksiyonu: kategori "grup_ad")
export const GIDER_GRUPLARI = {personel: 'Personel', sabit: 'Sabit giderler', isletme: 'İşletme', diger: 'Diğer'};
export const giderGrubu = k => { const g = String(k || '').split('_')[0]; return GIDER_GRUPLARI[g] ? g : 'diger'; };
export const giderTarihi = g => String(g.tarih || g.odemeTarihi || '').slice(0, 10);

// Tahsilat ayı: ödeme tarihi; tarihsiz eski kayıtta kalemin ayı
export const gelirAyi = r => { const t = String(r.tarih || ''); return /^\d{4}-\d{2}/.test(t) ? t.slice(0, 7) : AY.test(r.kalemId || '') ? r.kalemId : ''; };

// Aylık gelir – gider – net (nakit esası: paranın girdiği / çıktığı ay)
export function aylikGelirGider(gelirler = [], giderler = [], aylar = []) {
  const g = new Map(aylar.map(a => [a, 0])), c = new Map(aylar.map(a => [a, 0]));
  for (const r of gelirler) { const a = gelirAyi(r); if (g.has(a)) g.set(a, g.get(a) + TL(r.tutar)); }
  for (const x of giderler) { const a = giderTarihi(x).slice(0, 7); if (c.has(a)) c.set(a, c.get(a) + TL(x.tutar)); }
  return aylar.map(ay => ({ay, etiket: ayKisa(ay), gelir: g.get(ay) / 100, gider: c.get(ay) / 100, net: (g.get(ay) - c.get(ay)) / 100}));
}

const gunFarki = (a, b) => Math.round((Date.parse(a + 'T12:00:00Z') - Date.parse(b + 'T12:00:00Z')) / 864e5);
const BEKLEYEN_BILDIRIM = ['bekliyor', 'beklemede'];

export function muhasebeOzeti(data, {faturaKayitlari = [], fisTalepleri = [], kkTalepleri = [], now = new Date()} = {}) {
  const bugunStr = bugun(now), buAy = bugunStr.slice(0, 7), oncekiAy = ayEkle(buAy, -1);
  const aylar = donemAylari(data.donem), gecmisAylar = aylar.filter(a => a <= buAy);
  const ogrenciler = data.ogrenciler || [], satirlar = data.satirlar || [], gelirler = data.gelirler || [];
  const donemBas = aylar[0] ? aylar[0] + '-01' : '', donemSon = aylar[11] ? aylar[11] + '-31' : '9999';
  const giderler = (data.giderler || []).filter(g => { const t = giderTarihi(g); return t && t >= donemBas && t <= donemSon; });

  const aylik = aylikGelirGider(gelirler, giderler, gecmisAylar.length ? gecmisAylar : aylar.slice(0, 1));
  const ay = k => aylikGelirGider(gelirler, giderler, [k])[0];
  const bu = ay(buAy), once = ay(oncekiAy);

  // Plan ve gecikme
  const plan = topla(satirlar, r => r.beklenen), tahsil = topla(satirlar, r => Math.min(TL(r.odenen), TL(r.beklenen)) / 100);
  const gecikenSatir = satirlar.filter(r => r.gecikmis && r.kalan > 0);
  const gecikmis = topla(gecikenSatir, r => r.kalan);
  const gecikenCocuk = new Set(gecikenSatir.map(r => r.ogrenciId)).size;

  // Fatura
  const fGrup = d => d === 'kesildi' ? 'kesildi' : d === 'istisna' ? 'yok' : ['hazir', 'taslak'].includes(d) ? 'hazir' : d === 'gecikti' ? 'gecikti' : ['duzeltme', 'kaynak'].includes(d) ? 'kontrol' : 'bekliyor';
  const faturaSay = g => faturaKayitlari.filter(f => fGrup(f.durum) === g).length;

  // Kuyruklar (Personellerim'deki talep kartlarının muhasebe karşılığı)
  const bildirimBekleyen = (data.bildirimler || []).filter(b => BEKLEYEN_BILDIRIM.includes(b.durum));
  const fisBekleyen = fisTalepleri.filter(t => t.durum === 'Beklemede');
  const kkBekleyen = kkTalepleri.filter(t => t.durum === 'bekliyor');
  const kuyruk = [
    {kod: 'bildirim', ad: 'Veli ödeme bildirimi', sayi: bildirimBekleyen.length, tutar: topla(bildirimBekleyen, b => b.bildirilenTutar ?? b.tutar), hedef: 'talepler:bildirim', ton: 'mavi'},
    {kod: 'fis', ad: 'Gider talebi / fiş', sayi: fisBekleyen.length, tutar: topla(fisBekleyen, t => t.tutar), hedef: 'talepler:fis', ton: 'turuncu'},
    {kod: 'kk', ad: 'Kredi kartı talebi', sayi: kkBekleyen.length, tutar: topla(kkBekleyen, t => t.tutar), hedef: 'talepler:kk', ton: 'mor'},
    {kod: 'fatura', ad: 'Faturası kesilecek tahsilat', sayi: faturaSay('bekliyor') + faturaSay('gecikti'), alt: faturaSay('gecikti') ? faturaSay('gecikti') + ' gecikmiş' : 'Süresi içinde', hedef: 'faturalar', ton: faturaSay('gecikti') ? 'kirmizi' : 'yesil'},
    {kod: 'hatirlatma', ad: 'Hatırlatma bekleyen veli', sayi: gecikenCocuk, tutar: gecikmis, hedef: 'odemeler:hatirlatma', ton: 'kirmizi'}
  ];

  // Kontrol edilmesi gerekenler (Personellerim'deki "hatalı puantaj" sayaçları)
  const odenmis = satirlar.filter(r => TL(r.odenen) > 0);
  const kontroller = [
    {kod: 'elle', ad: 'Tahsilat hareketi olmayan ödeme', sayi: odenmis.filter(r => !(r.record?.hareketler || []).length).length, aciklama: 'Tutar kutucuğa elle girilmiş; faturası otomatik kesilemez', hedef: 'odemeler:elle'},
    {kod: 'fazla', ad: 'Fazla ödeme', sayi: satirlar.filter(r => r.fazla > 0).length, aciklama: 'İade mi, sonraki aya mı? Karar bekliyor', hedef: 'odemeler:fazla'},
    {kod: 'pesin', ad: 'Kaydı girilmemiş peşin ödeme', sayi: satirlar.filter(r => r.id === '__pesin' && !(TL(r.odenen) > 0)).length, aciklama: 'Peşin işaretli, tahsilatı girilmedi', hedef: 'odemeler:pesin'},
    {kod: 'plansiz', ad: 'Ödeme planı olmayan öğrenci', sayi: ogrenciler.filter(o => o.plan?.plansiz).length, aciklama: 'Aidat ayarı yapılmamış', hedef: 'odemeler'},
    {kod: 'mukerrer', ad: 'Mükerrer fatura şüphesi', sayi: faturaKayitlari.filter(f => f.uyari).length, aciklama: 'Aynı çocuk ve ay için birden fazla fatura', hedef: 'faturalar'},
    {kod: 'kategorisiz', ad: 'Kategorisiz gider', sayi: giderler.filter(g => !g.kategori || g.kategori === 'isletme_diger').length, aciklama: 'Raporlarda "Diğer"e düşer', hedef: 'gelirgider'}
  ];

  // Aidat ayları: plan / tahsil / gecikmiş / kalan
  const tahsilatAylari = aylar.filter(a => a <= ayEkle(buAy, 1)).map(a => {
    const rs = satirlar.filter(r => r.id === a);
    const p = topla(rs, r => r.beklenen), o = topla(rs, r => Math.min(TL(r.odenen), TL(r.beklenen)) / 100), g = topla(rs.filter(r => r.gecikmis), r => r.kalan);
    return {ay: a, etiket: ayKisa(a), plan: p, tahsil: o, gecikmis: g, bekleyen: Math.max(0, (TL(p) - TL(o) - TL(g)) / 100), oran: p ? Math.round(o / p * 100) : 0};
  });

  // Gider dağılımı (dönem)
  const giderDagilim = Object.entries(GIDER_GRUPLARI).map(([k, ad]) => ({kod: k, ad, tutar: topla(giderler.filter(g => giderGrubu(g.kategori) === k), g => g.tutar)})).filter(x => x.tutar > 0);

  // Alacak yaşlandırma (vadesi geçen kalanlar)
  const yas = [{ad: '1–30 gün', tutar: 0}, {ad: '31–60 gün', tutar: 0}, {ad: '61–90 gün', tutar: 0}, {ad: '90+ gün', tutar: 0}];
  for (const r of satirlar) if (r.kalan > 0 && r.vade && r.vade < bugunStr) { const d = gunFarki(bugunStr, r.vade); yas[d <= 30 ? 0 : d <= 60 ? 1 : d <= 90 ? 2 : 3].tutar += TL(r.kalan); }
  yas.forEach(y => { y.tutar /= 100; });

  // Ödeme planı dağılımı
  const planSay = {};
  // Tam ücretsiz / tam mahsup öğrenci kendi diliminde (planı ne olursa olsun)
  for (const o of ogrenciler) { const a = o.veri?.aidatAyarlari || {}, ub = ucretsizBilgisi(a), t = ub.kapsam === 'tam' ? ub.tur : planTuru(a); planSay[t] = (planSay[t] || 0) + 1; }
  const planDagilim = Object.entries({...PLAN_TURLERI, ...UCRETSIZ_TURLERI}).map(([k, ad]) => ({kod: k, ad, sayi: planSay[k] || 0})).filter(x => x.sayi);

  // Sınıflara göre tahsilat oranı (vadesi gelmiş kalemler)
  const sinif = new Map();
  for (const r of satirlar) {
    if (!(TL(r.beklenen) > 0) || (AY.test(r.id) && r.id > buAy)) continue;
    const k = r.sinif || 'Sınıfsız', s = sinif.get(k) || {sinif: k, plan: 0, tahsil: 0};
    s.plan += TL(r.beklenen); s.tahsil += Math.min(TL(r.odenen), TL(r.beklenen)); sinif.set(k, s);
  }
  const sinifOran = [...sinif.values()].map(s => ({sinif: s.sinif, plan: s.plan / 100, tahsil: s.tahsil / 100, oran: s.plan ? Math.round(s.tahsil / s.plan * 100) : 0})).sort((a, b) => a.sinif.localeCompare(b.sinif, 'tr'));

  // Listeler
  const sonTahsilatlar = gelirler.filter(r => TL(r.tutar) > 0 && /^\d{4}-\d{2}-\d{2}/.test(r.tarih || '')).sort((a, b) => String(b.tarih).localeCompare(String(a.tarih))).slice(0, 8)
    .map(r => ({tarih: r.tarih.slice(0, 10), ogrenci: r.ogrenci, ogrenciId: r.ogrenciId, kalem: r.kalem, tutar: Number(r.tutar), yontem: r.yontem || ''}));
  const sonFaturalar = faturaKayitlari.filter(f => f.durum === 'kesildi' && f.no).sort((a, b) => String(b.faturaTarihi || b.tarih || '').localeCompare(String(a.faturaTarihi || a.tarih || ''))).slice(0, 8);
  const yaklasanFaturalar = faturaKayitlari.filter(f => ['eksik', 'gecikti'].includes(f.durum) && f.sonGun).sort((a, b) => a.sonGun.localeCompare(b.sonGun)).slice(0, 8)
    .map(f => ({...f, kalanGun: gunFarki(f.sonGun, bugunStr)}));
  const ogrAd = new Map(ogrenciler.map(o => [o.id, o.ad]));
  const yaklasanVadeler = satirlar.filter(r => r.kalan > 0 && r.vade && r.vade >= bugunStr && gunFarki(r.vade, bugunStr) <= 14).sort((a, b) => a.vade.localeCompare(b.vade)).slice(0, 8)
    .map(r => ({vade: r.vade, kalanGun: gunFarki(r.vade, bugunStr), ogrenci: ogrAd.get(r.ogrenciId) || r.ogrenci, ogrenciId: r.ogrenciId, kalem: r.ad, tutar: r.kalan}));
  const sonGiderler = [...giderler].sort((a, b) => giderTarihi(b).localeCompare(giderTarihi(a))).slice(0, 6)
    .map(g => ({tarih: giderTarihi(g), aciklama: g.aciklama || g.faturaNo || '', kategori: g.kategori || '', grup: giderGrubu(g.kategori), tutar: Number(g.tutar) || 0}));

  const donemGelir = aylik.reduce((s, x) => s + TL(x.gelir), 0) / 100, donemGider = aylik.reduce((s, x) => s + TL(x.gider), 0) / 100;
  return {
    buAy, oncekiAy,
    kpi: {
      buAyGelir: bu.gelir, oncekiAyGelir: once.gelir, buAyGider: bu.gider, oncekiAyGider: once.gider, buAyNet: bu.net,
      donemGelir, donemGider, donemNet: (TL(donemGelir) - TL(donemGider)) / 100,
      plan, tahsil, oran: plan ? Math.round(tahsil / plan * 100) : 0, gecikmis, gecikenCocuk,
      faturaBekleyen: faturaSay('bekliyor'), faturaGecikmis: faturaSay('gecikti'), faturaKesildi: faturaSay('kesildi'),
      ogrenci: ogrenciler.length,
      ucretsizCocuk: ogrenciler.filter(o => ucretsizBilgisi(o.veri?.aidatAyarlari || {}).tur).length,
      vazgecilen: ogrenciler.reduce((t, o) => t + kurus(o.plan?.vazgecilen), 0) / 100
    },
    kuyruk, kontroller, aylik, tahsilatAylari, giderDagilim, yaslandirma: yas, planDagilim, sinifOran,
    sonTahsilatlar, sonFaturalar, yaklasanFaturalar, yaklasanVadeler, sonGiderler
  };
}

// Önceki aya göre değişim (%); önceki 0 ise null
export const degisim = (simdi, once) => once > 0 ? Math.round((simdi - once) / once * 100) : null;

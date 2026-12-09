// ═══════════════════════════════════════════════════════════════
// ÖDEMELER — hesap çekirdeği (DOM yok; Portal ve ileride ZEKY ortak kullanır)
// Çocuk × kalem (peşinat, aylar, ek kalemler) ödeme durumu; her hücrede o
// kalemin fatura durumu; aylara göre tahsilat → fatura akışı; hatırlatma adayları.
// Kaynak tek: öğrencinin dönem belgesi (aidatAyarlari / aylikOdemeler /
// digerOdemeler) ve odemePlani(). Ödeme girildikçe bu ekran aynı kayıttan hesaplanır;
// burada hiçbir tutar yazılmaz.
// ═══════════════════════════════════════════════════════════════
import {bugun,kurus,bildirimKalemi,KALEM,planTuru,PLAN_TURLERI,pesinBilgisi,ucretsizBilgisi,UCRETSIZ_TURLERI} from '../core.js?v=290';
export {PLAN_TURLERI,UCRETSIZ_TURLERI};

export const AY_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
export const ODEME_ROLLERI = ['kurucu_mudur', 'mudur', 'muhasebe'];
export const odemeYetkili = ctx => !!ctx?.isAdmin || ODEME_ROLLERI.includes(ctx?.rol);
// Aynı veliye bu kadar gün içinde ikinci hatırlatma varsayılan olarak seçilmez.
// Okul ayarı: ayarlar/odemeTakibi.hatirlatmaAraligiGun (yoksa bu değer).
export const VARSAYILAN_HATIRLATMA_ARALIGI = 7;

// Hücre durumları. oncelik: bir satır/ay özetinde hangisi öne çıkar.
export const ODEME_DURUMLARI = {
  gecikti: {ad: 'Gecikti', kisa: 'Gecikti', oncelik: 6},
  kismi: {ad: 'Kısmen ödendi (eksik)', kisa: 'Kısmi', oncelik: 5},
  bekliyor: {ad: 'Ödeme bekleniyor', kisa: 'Bekliyor', oncelik: 4},
  fazla: {ad: 'Fazla ödendi', kisa: 'Fazla', oncelik: 3},
  odendi: {ad: 'Ödendi', kisa: '✓', oncelik: 2},
  gelecek: {ad: 'Vadesi gelmedi', kisa: '·', oncelik: 1},
  // Planda olmayan kalem (tutar yok, hesaba girmez)
  pesinKapsar: {ad: 'Peşin ödemeye dahil', kisa: 'Peşin', oncelik: 0},
  kalanKapsar: {ad: 'Kalan ödemeye dahil (kısmi peşin)', kisa: 'Kalan', oncelik: 0},
  // Ücretsiz / mahsup: veli ödemez, borç ve tahsilat toplamlarına girmez
  ucretsiz: {ad: 'Ücretsiz (veli ödemez)', kisa: 'Ücretsiz', oncelik: 0},
  mahsup: {ad: 'Mahsup (iş karşılığı düşüldü)', kisa: 'Mahsup', oncelik: 0},
  yok: {ad: 'Bu ödeme planında yok', kisa: 'Yok', oncelik: 0}
};
// Hesaba girmeyen hücreler (boş, planda yok, peşine dahil)
export const sayilmaz = h => !h || ['bos', 'yok', 'pesinKapsar', 'kalanKapsar', 'ucretsiz', 'mahsup'].includes(h.durum);
// Fatura göstergesi: Faturalar sayfasındaki durumların kısa karşılığı (renk grubu).
export const FATURA_GRUBU = {
  kesildi: 'kesildi', istisna: 'yok', hazir: 'hazirlaniyor', taslak: 'hazirlaniyor',
  eksik: 'bekliyor', gecikti: 'gecikti', duzeltme: 'kontrol', kaynak: 'kontrol'
};
export const FATURA_GRUP_ADI = {
  kesildi: "Fatura kesildi", hazirlaniyor: 'Fatura taslağı / hazır', bekliyor: 'Fatura bekliyor',
  gecikti: 'Fatura gecikti', kontrol: 'Fatura kontrol (düzeltme)', yok: 'Fatura kesilmeyecek'
};

export const ayEtiketi = k => new Date(Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, 15))
  .toLocaleDateString('tr-TR', {month: 'short', timeZone: 'UTC'}) + ' ' + k.slice(2, 4);
const ayUzun = k => new Date(Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, 15))
  .toLocaleDateString('tr-TR', {month: 'long', year: 'numeric', timeZone: 'UTC'});
export function kalemEtiketi(id, ad = '') {
  if (id === '__onOdeme') return 'Peşinat';
  if (id === '__pesin') return 'Peşin';
  if (AY_RE.test(id)) return ayEtiketi(id);
  if (id.startsWith('diger-')) return KALEM[id.slice(6)] || ad || id.slice(6);
  return ad || id;
}
export const kalemUzunAdi = (id, ad = '') => AY_RE.test(id) ? ayUzun(id) + ' aidatı' : id === '__onOdeme' ? 'Kayıt ön ödemesi (peşinat)' : id === '__pesin' ? (ad || 'Peşin ödeme') : kalemEtiketi(id, ad);

// Tek plan satırının (odemePlani().satirlar[i]) hücre durumu.
// Aylık kalemde: ayın kendisi gelmediyse "vadesi gelmedi"; bu ay ve önceki aylar
// vadesine göre bekliyor / gecikti. Ek kalemlerde vade yoksa "bekliyor".
export function odemeDurumu(r, now = new Date()) {
  const b = kurus(r.beklenen), o = kurus(r.odenen);
  if (b === 0 && o === 0) return UCRETSIZ_TURLERI[r.ucretsiz] ? r.ucretsiz : r.kapsar === 'pesin' ? 'pesinKapsar' : r.kapsar === 'kalan' ? 'kalanKapsar' : 'bos';
  if (o > b) return 'fazla';
  if (o === b) return 'odendi';
  if (r.gecikmis) return 'gecikti';
  if (o > 0) return 'kismi';
  const buAy = bugun(now).slice(0, 7);
  if (AY_RE.test(r.id) ? r.id > buAy : (r.vade && r.vade.slice(0, 7) > buAy)) return 'gelecek';
  return 'bekliyor';
}

// Sütunlar: peşinat, dönem ayları (sıralı), ek kalemler (ada göre).
export function sutunlar(satirlar = []) {
  const adlar = new Map();
  for (const r of satirlar) if ((kurus(r.beklenen) > 0 || kurus(r.odenen) > 0 || kurus(r.normalTutar) > 0 || r.kapsar) && !adlar.has(r.id)) adlar.set(r.id, r.ad || r.kalem || '');
  const ids = [...adlar.keys()];
  const sira = [
    ...ids.filter(k => k === '__pesin'),
    ...ids.filter(k => k === '__onOdeme'),
    ...ids.filter(k => AY_RE.test(k)).sort(),
    ...ids.filter(k => k.startsWith('diger-')).sort((a, b) => kalemEtiketi(a, adlar.get(a)).localeCompare(kalemEtiketi(b, adlar.get(b)), 'tr'))
  ];
  return sira.map(id => ({id, etiket: kalemEtiketi(id, adlar.get(id)), tur: AY_RE.test(id) ? 'ay' : id === '__onOdeme' ? 'pesinat' : id === '__pesin' ? 'pesin' : 'ek'}));
}

const anahtar = (ogrenciId, kalemId) => ogrenciId + '|' + kalemId;
// faturaKayitlari: [{ogrenciId,kalemId,hareketId,durum,oncelik,no,uyari,sonGun}] (Faturalar sayfasının satırları)
export function faturaHaritasi(faturaKayitlari = []) {
  const m = new Map();
  for (const f of faturaKayitlari) { const k = anahtar(f.ogrenciId, f.kalemId); if (!m.has(k)) m.set(k, []); m.get(k).push(f); }
  return m;
}
export function faturaOzeti(liste = []) {
  if (!liste.length) return null;
  const en = [...liste].sort((a, b) => (b.oncelik || 0) - (a.oncelik || 0))[0];
  const grup = FATURA_GRUBU[en.durum] || 'kontrol';
  return {durum: en.durum, grup, ad: FATURA_GRUP_ADI[grup], sayi: liste.length, uyari: liste.some(f => f.uyari), no: liste.map(f => f.no).filter(Boolean)};
}

// Öğrencinin planında olmayan sütun: peşinatsız planda "Yok", tam peşinde aylar "Peşin".
function bosHucre(k, plan) {
  if (k.tur === 'pesinat' && plan !== 'onodemeli') return {durum: 'yok', neden: plan === 'esit' ? 'Eşit taksitte peşinat yok' : plan === 'pesin' ? 'Peşin ödemede peşinat yok' : 'Kısmi peşinde ayrı peşinat yok'};
  if (k.tur === 'ay' && plan === 'pesin') return {durum: 'pesinKapsar', kalemId: '__pesin', neden: 'Bu ay yıllık peşin ödemeye dahil'};
  return {durum: 'bos'};
}

// Çocuk × kalem matrisi. data: okulVerisi() çıktısı.
export function odemeMatrisi(data, {faturaKayitlari = [], sonHatirlatmalar = {}, now = new Date()} = {}) {
  const kolonlar = sutunlar(data.satirlar || []);
  const faturalar = faturaHaritasi(faturaKayitlari);
  const bekleyenBildirim = new Map();
  for (const b of data.bildirimler || []) if (['bekliyor', 'beklemede'].includes(b.durum)) {
    const k = anahtar(b.ogrenciId, bildirimKalemi(b)); bekleyenBildirim.set(k, (bekleyenBildirim.get(k) || 0) + 1);
  }
  const bekleyenOgrenci = new Set((data.bildirimler || []).filter(b => ['bekliyor', 'beklemede'].includes(b.durum)).map(b => b.ogrenciId));
  const ogrenciler = (data.ogrenciler || []).map(o => {
    const satirlar = new Map((o.plan?.satirlar || []).map(r => [r.id, r]));
    const ayar = o.veri?.aidatAyarlari || {}, plan = planTuru(ayar);
    const hucreler = {};
    let beklenen = 0, odenen = 0, kalan = 0, acik = 0, geciken = 0, fazla = 0, elle = 0, faturaAcik = 0;
    const gecikenKalemler = [];
    for (const k of kolonlar) {
      const r = satirlar.get(k.id);
      if (!r) { hucreler[k.id] = bosHucre(k, plan); continue; }
      const durum = odemeDurumu(r, now);
      const hareketler = r.record?.hareketler || [];
      const hucre = {
        durum, kalemId: r.id, ad: r.ad, beklenen: r.beklenen, odenen: r.odenen, kalan: r.kalan, fazla: r.fazla, vade: r.vade || '',
        ...(r.normalTutar !== undefined ? {normalTutar: r.normalTutar} : {}), ...(r.mahsup ? {mahsup: r.mahsup} : {}),
        ...(r.kalanOdeme ? {kalanOdeme: true} : {}), ...(r.kapsar ? {kapsar: r.kapsar} : {}), ...(r.pesindenOdenen !== undefined ? {pesindenOdenen: r.pesindenOdenen, anlasilan: r.anlasilan} : {}),
        hareketSayisi: hareketler.length, elle: kurus(r.odenen) > 0 && !hareketler.length,
        bildirim: bekleyenBildirim.get(anahtar(o.id, r.id)) || 0,
        fatura: kurus(r.odenen) > 0 ? faturaOzeti(faturalar.get(anahtar(o.id, r.id))) : null
      };
      hucreler[k.id] = hucre;
      if (durum === 'bos' || durum === 'ucretsiz' || durum === 'mahsup' || durum === 'pesinKapsar' || durum === 'kalanKapsar') continue;
      beklenen += kurus(r.beklenen); odenen += kurus(r.odenen); kalan += kurus(r.kalan); fazla += kurus(r.fazla);
      if (durum !== 'gelecek') acik += kurus(r.kalan);
      if (durum === 'gecikti') { geciken += kurus(r.kalan); gecikenKalemler.push(k.etiket); }
      if (hucre.elle) elle++;
      if (hucre.fatura && ['bekliyor', 'gecikti', 'kontrol'].includes(hucre.fatura.grup)) faturaAcik++;
    }
    const durumlar = Object.values(hucreler).filter(h => !sayilmaz(h)).map(h => h.durum);
    const ub = ucretsizBilgisi(ayar);
    return {
      kismiPesin: o.plan?.kismi || null,
      ucretsiz: ub.tur, mebOncelikli: ub.meb, ucretsizKapsam: ub.kapsam, mahsupAylik: ub.aylikMahsup, ucretsizNot: ub.not, digerUcretsiz: ub.diger, vazgecilen: o.plan?.vazgecilen || 0,
      id: o.id, ad: o.ad, sinif: o.sinif || '', veli: o.veli || '', hucreler,
      plan, planAdi: PLAN_TURLERI[plan], pesinOrani: pesinBilgisi(ayar).oran,
      beklenen: beklenen / 100, odenen: odenen / 100, kalan: kalan / 100, acik: acik / 100, geciken: geciken / 100, fazla: fazla / 100,
      gecikenKalemler, elle, faturaAcik, plansiz: !!o.plan?.plansiz,
      bildirim: bekleyenOgrenci.has(o.id),
      kismi: durumlar.includes('kismi'), fazlaVar: durumlar.includes('fazla'),
      sonHatirlatma: sonHatirlatmalar[o.id] || ''
    };
  }).sort((a, b) => String(a.ad).localeCompare(String(b.ad), 'tr'));
  return {kolonlar, ogrenciler, ozet: matrisOzeti(ogrenciler, kolonlar, data, now)};
}

function matrisOzeti(ogrenciler, kolonlar, data, now) {
  const buAy = bugun(now).slice(0, 7), sum = k => ogrenciler.reduce((s, o) => s + kurus(o[k]), 0) / 100;
  const buAyHucreler = ogrenciler.map(o => o.hucreler[buAy]).filter(h => !sayilmaz(h));
  const beklenen = sum('beklenen'), odenen = sum('odenen');
  const tumHucreler = ogrenciler.flatMap(o => Object.values(o.hucreler));
  return {
    ogrenci: ogrenciler.length, beklenen, odenen, kalan: sum('kalan'), acik: sum('acik'), geciken: sum('geciken'), fazla: sum('fazla'),
    oran: beklenen > 0 ? Math.round(Math.min(odenen, beklenen) / beklenen * 100) : 0,
    gecikenCocuk: ogrenciler.filter(o => o.geciken > 0).length,
    ucretsizCocuk: ogrenciler.filter(o => o.ucretsiz === 'ucretsiz').length, mahsupCocuk: ogrenciler.filter(o => o.ucretsiz === 'mahsup').length,
    vazgecilen: sum('vazgecilen'),
    kismiHucre: tumHucreler.filter(h => h.durum === 'kismi' || (h.durum === 'gecikti' && kurus(h.odenen) > 0)).length,
    fazlaHucre: tumHucreler.filter(h => h.durum === 'fazla').length,
    elleHucre: tumHucreler.filter(h => h.elle).length,
    bildirim: (data.bildirimler || []).filter(b => ['bekliyor', 'beklemede'].includes(b.durum)).length,
    buAy, buAyVar: kolonlar.some(k => k.id === buAy),
    buAyBeklenen: buAyHucreler.reduce((s, h) => s + kurus(h.beklenen), 0) / 100,
    buAyOdenen: buAyHucreler.reduce((s, h) => s + Math.min(kurus(h.odenen), kurus(h.beklenen)), 0) / 100,
    buAyOdeyen: buAyHucreler.filter(h => ['odendi', 'fazla'].includes(h.durum)).length, buAyCocuk: buAyHucreler.length,
    faturaBekleyen: tumHucreler.filter(h => h.fatura && ['bekliyor', 'gecikti'].includes(h.fatura.grup)).length,
    faturaGeciken: tumHucreler.filter(h => h.fatura?.grup === 'gecikti').length
  };
}

// Süzgeçler (tablo üstündeki "Göster" seçimi)
export const SUZGECLER = {
  '': 'Tüm çocuklar', gecikti: 'Gecikmiş ödemesi olanlar', kismi: 'Eksik (kısmi) ödeyenler', fazla: 'Fazla ödeyenler',
  bildirim: 'Veli bildirimi bekleyenler', fatura: 'Faturası bekleyenler', elle: 'Hareket kaydı eksik olanlar', borcsuz: 'Açık borcu olmayanlar',
  ucretsiz: 'Ücretsiz / mahsup öğrenciler'
};
// Ödeme planı süzgeci (çocuk satırındaki rozetle aynı adlar)
export const PLAN_SUZGECLERI = {'': 'Tüm planlar', ...PLAN_TURLERI};
export function suzgecUygun(o, s) {
  if (!s) return true;
  if (s === 'gecikti') return o.geciken > 0;
  if (s === 'kismi') return o.kismi || Object.values(o.hucreler).some(h => h.durum === 'gecikti' && kurus(h.odenen) > 0);
  if (s === 'fazla') return o.fazlaVar;
  if (s === 'bildirim') return o.bildirim;
  if (s === 'fatura') return o.faturaAcik > 0;
  if (s === 'elle') return o.elle > 0;
  if (s === 'borcsuz') return o.acik === 0 && o.beklenen > 0;
  if (s === 'ucretsiz') return !!o.ucretsiz || o.digerUcretsiz?.length > 0;
  return true;
}

// Fatura son günü (aylık aidat): hizmet ayını izleyen ayın 7'si (invoices/sure.js ile aynı kural).
export function faturaSonGunu(ayKod) {
  const [y, m] = ayKod.split('-').map(Number);
  return new Date(Date.UTC(y, m, 7)).toISOString().slice(0, 10);
}
const gunFarki = (a, b) => Math.round((Date.parse(a + 'T12:00:00Z') - Date.parse(b + 'T12:00:00Z')) / 864e5);

// Aylara göre: tahsilat oranı + o ayın faturalarının akışı (tahsil → taslak/hazır → kesildi).
export function aySatirlari(matris, faturaKayitlari = [], now = new Date()) {
  const bugunStr = bugun(now);
  const satirlar = matris.kolonlar.filter(k => k.tur === 'ay').map(k => satirHesapla(k.id, k.etiket, [k.id]));
  if (matris.kolonlar.some(k => k.tur === 'pesin')) satirlar.unshift(satirHesapla('pesin', 'Peşin ödemeler', ['__pesin']));
  const disi = matris.kolonlar.filter(k => k.tur === 'pesinat' || k.tur === 'ek').map(k => k.id);
  if (disi.length) satirlar.push(satirHesapla('ek', 'Peşinat ve ek kalemler', disi));
  return satirlar;
  function satirHesapla(id, etiket, kalemIdleri) {
    const hucreler = matris.ogrenciler.flatMap(o => kalemIdleri.map(k => o.hucreler[k])).filter(h => !sayilmaz(h));
    const f = faturaKayitlari.filter(x => kalemIdleri.includes(x.kalemId));
    const fs = g => f.filter(x => (FATURA_GRUBU[x.durum] || 'kontrol') === g).length;
    const beklenen = hucreler.reduce((s, h) => s + kurus(h.beklenen), 0), odenen = hucreler.reduce((s, h) => s + Math.min(kurus(h.odenen), kurus(h.beklenen)), 0);
    const sonGun = AY_RE.test(id) ? faturaSonGunu(id) : '';
    return {
      id, etiket, beklenen: beklenen / 100, odenen: odenen / 100, oran: beklenen ? Math.round(odenen / beklenen * 100) : 0,
      cocuk: hucreler.length, odeyen: hucreler.filter(h => ['odendi', 'fazla'].includes(h.durum)).length,
      kismi: hucreler.filter(h => h.durum === 'kismi').length, gecikti: hucreler.filter(h => h.durum === 'gecikti').length,
      gelecek: hucreler.length > 0 && hucreler.every(h => h.durum === 'gelecek'),
      tahsilat: f.length, kesildi: fs('kesildi'), hazirlaniyor: fs('hazirlaniyor'), faturaBekliyor: fs('bekliyor'), faturaGecikti: fs('gecikti'), kontrol: fs('kontrol'), yok: fs('yok'),
      sonGun, kalanGun: sonGun ? gunFarki(sonGun, bugunStr) : null
    };
  }
}

// Faturalandırma iş kuyruğu: tahsilattan sonra sırada ne var? (otomasyonun da girişi)
// Sıra: gecikmiş fatura → düzeltme/kontrol → süresi yaklaşan → bekleyen → kesime hazır.
export function faturaIsKuyrugu(faturaKayitlari = [], now = new Date()) {
  const bugunStr = bugun(now), g = x => FATURA_GRUBU[x.durum] || 'kontrol';
  const bekleyen = faturaKayitlari.filter(x => g(x) === 'bekliyor');
  const yaklasan = bekleyen.filter(x => x.sonGun && gunFarki(x.sonGun, bugunStr) <= 2);
  const enYakin = bekleyen.map(x => x.sonGun).filter(Boolean).sort()[0] || '';
  const isler = [
    {kod: 'gecikti', sayi: faturaKayitlari.filter(x => g(x) === 'gecikti').length, ad: 'Süresi geçmiş fatura', aciklama: 'Hemen kesilmeli; fatura tarihi en fazla 7 gün geriye atılabilir.', ton: 'danger'},
    {kod: 'kontrol', sayi: faturaKayitlari.filter(x => g(x) === 'kontrol').length, ad: 'Düzeltme / kaynak kontrolü', aciklama: 'İptal-iade ya da değişen tahsilat; yeniden kontrol edin.', ton: 'danger'},
    {kod: 'yaklasan', sayi: yaklasan.length, ad: 'Son günü 2 gün içinde', aciklama: 'Süresi dolmadan kesin.', ton: 'warn'},
    {kod: 'bekliyor', sayi: bekleyen.length, ad: 'Fatura bekleyen tahsilat', aciklama: enYakin ? `En yakın son gün ${enYakin.split('-').reverse().join('.')}` : 'Taslak açılmamış tahsilatlar.', ton: 'warn'},
    {kod: 'hazir', sayi: faturaKayitlari.filter(x => g(x) === 'hazirlaniyor').length, ad: 'Taslak / kesime hazır', aciklama: "İşbaşı'nda kesip numarasını eşleştirin (API açılınca tek onayla kesilecek).", ton: 'info'}
  ];
  return {isler: isler.filter(i => i.sayi > 0), enYakinSonGun: enYakin, toplamAcik: isler[0].sayi + isler[1].sayi + isler[3].sayi};
}

// mailLoglari → öğrenci başına son hatırlatma tarihi (ISO)
export function sonHatirlatmaHaritasi(loglar = [], donem = '') {
  const m = {};
  for (const l of loglar) {
    if (l.tur !== 'hatirlatma' || (donem && l.donem && l.donem !== donem) || !l.ogrenciId) continue;
    const t = String(l.gonderildiTarih || '');
    if (t && (!m[l.ogrenciId] || t > m[l.ogrenciId])) m[l.ogrenciId] = t;
  }
  return m;
}

// Hatırlatma adayları: vadesi geçmiş borcu olan çocuklar. Varsayılan seçim:
// veli bildirimi bekleyen ya da yakın zamanda hatırlatılan çocuk seçilmez.
export function hatirlatmaAdaylari(matris, {aralikGun = VARSAYILAN_HATIRLATMA_ARALIGI, now = new Date()} = {}) {
  const bugunStr = bugun(now);
  return matris.ogrenciler.filter(o => o.geciken > 0).map(o => {
    const sonGun = o.sonHatirlatma ? o.sonHatirlatma.slice(0, 10) : '';
    const gecenGun = sonGun ? gunFarki(bugunStr, sonGun) : null;
    const yakin = gecenGun !== null && gecenGun < aralikGun;
    const neden = o.bildirim ? 'Veli ödeme bildirimi onay bekliyor' : yakin ? `${gecenGun === 0 ? 'Bugün' : gecenGun + ' gün önce'} hatırlatıldı` : '';
    return {id: o.id, ad: o.ad, sinif: o.sinif, veli: o.veli, geciken: o.geciken, kalemler: o.gecikenKalemler, sonHatirlatma: o.sonHatirlatma, gecenGun, secili: !neden, neden};
  }).sort((a, b) => b.geciken - a.geciken);
}

// ORTAK ÇEKİRDEK — ZEKY www/js/eksik-dersler.mjs ile birebir aynı. Değişiklik iki depoda birlikte yapılır.
// ══════════════════════════════════════════════════════════════
// EKSİK DERS GÖRÜNÜMÜ · saf hesaplama (Firestore'a dokunmaz)
// ──────────────────────────────────────────────────────────────
// Kaynak veri (portal ile ortak):
//   mufredatlar/{disiplin}.alanlar[] -> { id, ad, gruplar:[{ ad, dersler:[...] }] }
//   ogrenciGelisim/{id}.{disiplin}.kayitlar["alanId__grupAd__ders"] = 'S'|'T'|'U'
//   ogrenciGelisim/{id}.{disiplin}.tarihler["alanId__grupAd__ders"] = 'YYYY-MM-DD'
//
// Yalnız yönetim ve eğitim koordinatörü görür; veliye gösterilmez (4 Ara 2026 kararı).
// İki soruyu ayrı yanıtlar (5 Ara 2026 kararı):
//   1. Öğretmenin programı: bu çalışmanın bu çocuk için sunum kaydı (S/T/U) var mı?
//   2. Çocuğun kendi durumu: S/T/U işareti ve varsa son kayıt tarihi.
// Çocuklar birbiriyle KARŞILAŞTIRILMAZ ve performansa göre SIRALANMAZ: akran eşiği,
// "akranından geride" ve tarih kaynaklı "ilerlemiyor" hükmü yoktur. Bir çocuğun
// sonucu yalnız kendi kaydına bağlıdır; sınıfa çocuk eklemek/çıkarmak onu değiştirmez.
// "Henüz sunum kaydı yok" = başarıyla okunan kayıtta işaret yok; "sunulmadı" hükmü değildir.
// Aylık programlarda (Orman, Değerler, İngilizce) yalnız zamanı gelmiş haftalar
// listelenir. Montessori ve Değerler+ yıllık havuzdur: bireysel zamanlama tanımlı
// olmadığından tüm dersler listelenir ama hiçbiri "gecikmiş" sayılmaz.
// ══════════════════════════════════════════════════════════════

export const EKSIK_DERS_ROLLERI = [
  'kurucu_mudur', 'kurucu', 'mudur', 'mudur_yardimcisi',
  'egitim_koordinator', 'egitim_koordinatoru'
];

export const AYLIK_PROGRAMLAR = ['orman', 'degerler', 'ingilizce'];

// Alan dağılımı (sınıf ve öğrenci grafiği): yönetim + koordinatör + sınıf öğretmenleri.
// Öğretmen yalnız kendi sınıf(lar)ını görür; veli bu ekrana erişemez.
export const SINIF_OGRETMENI_ROLLERI = ['ogretmen', 'yardimci_ogretmen'];
export const ALAN_DAGILIMI_ROLLERI = [...EKSIK_DERS_ROLLERI, ...SINIF_OGRETMENI_ROLLERI];

const AYLAR = ['ocak', 'subat', 'mart', 'nisan', 'mayis', 'haziran',
  'temmuz', 'agustos', 'eylul', 'ekim', 'kasim', 'aralik'];

function sade(t) {
  return String(t || '').toLocaleLowerCase('tr')
    .replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i')
    .replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u');
}

export function dersAnahtari(alanId, grupAd, ders) {
  return `${alanId}__${grupAd}__${ders}`;
}

// Eğitim yılı eylülde başlar: 2026-12 -> 2026, 2027-03 -> 2026
export function egitimYiliBaslangici(bugun) {
  const d = new Date(bugun);
  return d.getMonth() >= 7 ? d.getFullYear() : d.getFullYear() - 1;
}

// Aylık alanın hangi aya ait olduğunu bul: önce "2026-10" biçimi, sonra ay adı.
// Bulunamazsa null döner (o alan her zaman "zamanı gelmiş" sayılır).
export function alanAyi(alan, bugun) {
  const kaynak = `${alan?.id || ''} ${alan?.ad || ''}`;
  const tam = kaynak.match(/(20\d{2})[-_. ]?(0[1-9]|1[0-2])(?!\d)/);
  if (tam) return { yil: Number(tam[1]), ay: Number(tam[2]) };
  const s = sade(kaynak);
  const idx = AYLAR.findIndex(a => new RegExp(`(^|[^a-z])${a}([^a-z]|$)`).test(s));
  if (idx < 0) return null;
  const ay = idx + 1;
  const bas = egitimYiliBaslangici(bugun);
  return { yil: ay >= 8 ? bas : bas + 1, ay };
}

// Grup adındaki hafta numarası: "H2 · Ağaçları tanıyalım" -> 2. Şenlik vb. -> null
export function grupHaftasi(grupAd) {
  const m = String(grupAd || '').match(/^\s*H\s*(\d{1,2})\b/i);
  return m ? Number(m[1]) : null;
}

// Bu ders bugün itibarıyla listelenir mi? (Zamanı gelmemiş aylık hafta listelenmez.)
export function zamaniGeldiMi(disiplin, alan, grupAd, bugun) {
  if (!AYLIK_PROGRAMLAR.includes(disiplin)) return true;
  const a = alanAyi(alan, bugun);
  if (!a) return true;
  const b = new Date(bugun);
  const simdi = b.getFullYear() * 12 + b.getMonth();
  const hedef = a.yil * 12 + (a.ay - 1);
  if (hedef < simdi) return true;
  if (hedef > simdi) return false;
  // İçinde bulunulan ay: yalnız geçmiş ve bu haftanın oturumları
  const hafta = grupHaftasi(grupAd);
  if (hafta == null) return false;            // şenlik/ay sonu etkinliği henüz beklenmez
  return hafta <= Math.ceil(b.getDate() / 7);
}

export function dersListesi(alanlar = []) {
  const liste = [];
  (alanlar || []).forEach((alan, ai) => {
    (alan.gruplar || []).forEach((g, gi) => {
      (g.dersler || []).forEach((ders, di) => {
        const ad = typeof ders === 'string' ? ders : (ders?.ad || '');
        if (!ad) return;
        liste.push({
          anahtar: dersAnahtari(alan.id, g.ad, ad),
          alanId: alan.id, alanAd: alan.ad || alan.id, renk: alan.renk || '',
          grupAd: g.ad || '', ders: ad, sira: [ai, gi, di], alan
        });
      });
    });
  });
  return liste;
}

function gunFarki(tarih, bugun) {
  const t = Date.parse(String(tarih || '').slice(0, 10));
  if (!Number.isFinite(t)) return null;
  const b = new Date(bugun);
  const bugunUtc = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.max(0, Math.floor((bugunUtc - t) / 86400000));
}

// Geçerli 'YYYY-MM-DD' tarih + kaç gün önce; tarih yoksa/bozuksa null.
function tarihBilgisi(tarih, bugun) {
  const t = String(tarih || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return null;
  const gun = gunFarki(t, bugun);
  return gun == null ? null : { tarih: t, gun };
}

const DURUMLAR = ['S', 'T', 'U'];

// Doğum tarihinden ay cinsinden yaş ('YYYY-MM-DD' veya 'GG.AA.YYYY'); okunamazsa null.
export function yasAy(dogum, bugun = new Date()) {
  const t = String(dogum || '').trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t), y, a, g;
  if (m) [, y, a, g] = m.map(Number);
  else if ((m = /^(\d{2})\.(\d{2})\.(\d{4})/.exec(t))) { [, g, a, y] = m.map(Number); }
  else return null;
  const b = new Date(bugun);
  let ay = (b.getFullYear() - y) * 12 + (b.getMonth() + 1 - a);
  if (b.getDate() < g) ay--;
  return ay >= 0 && ay < 240 ? ay : null;
}

// Nötr sıra: sınıf, sonra ad (performans ölçütü kullanılmaz).
export function notrSira(a, b) {
  return String(a.sinif || '').localeCompare(String(b.sinif || ''), 'tr') ||
    String(a.ad || '').localeCompare(String(b.ad || ''), 'tr') ||
    String(a.id || '').localeCompare(String(b.id || ''), 'tr');
}

/**
 * Bir programın (disiplin) sunum kaydı tablosunu çıkarır.
 * @param {Object} p
 * @param {string} p.disiplin
 * @param {Array}  p.alanlar     mufredatlar/{disiplin}.alanlar
 * @param {Array}  p.ogrenciler  [{ id, ad, sinif, dogum? }] (aktif dönem öğrencileri)
 * @param {Object} p.gelisimler  { ogrenciId: ogrenciGelisim belgesi }
 * @param {Date|string|number} [p.bugun]
 * @param {Array}  [p.okunamayan]   gelişim kaydı okunamayan öğrenci id'leri. Bu öğrenciler
 *   "kayıt yok" SAYILMAZ: hesaptan çıkarılır, okunamayanlar listesinde ayrı döner ve
 *   ozet.eksikVeri işaretlenir (okuma hatası = kayıt yok değildir).
 *
 * Dönüş: dersler müfredat sırasında; çocuklar sınıf + ad sırasında.
 *   ders:  { kayitYok:[id], sunuldu:[id], tekrar:[id], ustalasti:[id], kayitli, tarihler:{id:{tarih,gun}} }
 *   çocuk: { yasAy, dersSayisi, kayitli, oran, S, T, U, kayitYoklar:[anahtar], surenler:[{anahtar,durum,tarih,gun}],
 *            sonKayit:{tarih,gun}|null, alanlar:[{alanId,ad,renk,toplam,kayitli}] }
 */
export function eksikDersAnalizi({
  disiplin, alanlar = [], ogrenciler: tumOgrenciler = [], gelisimler = {},
  bugun = new Date(), okunamayan = []
} = {}) {
  const okunamayanSet = new Set(okunamayan || []);
  const sirali = (tumOgrenciler || []).slice().sort(notrSira);
  const okunamayanlar = sirali.filter(o => okunamayanSet.has(o.id))
    .map(o => ({ id: o.id, ad: o.ad || o.id, sinif: o.sinif || '' }));
  const ogrenciler = sirali.filter(o => !okunamayanSet.has(o.id));
  const tumDersler = dersListesi(alanlar);
  const dersler = tumDersler.filter(d => zamaniGeldiMi(disiplin, d.alan, d.grupAd, bugun));

  const okunan = Object.fromEntries(ogrenciler.map(o => {
    const g = (gelisimler[o.id] || {})[disiplin] || {};
    return [o.id, { kayit: g.kayitlar || {}, tarih: g.tarihler || {} }];
  }));

  const cocuk = Object.fromEntries(ogrenciler.map(o => [o.id, {
    id: o.id, ad: o.ad || o.id, sinif: o.sinif || '', yasAy: yasAy(o.dogum, bugun),
    dersSayisi: 0, kayitli: 0, S: 0, T: 0, U: 0,
    kayitYoklar: [], surenler: [], sonKayit: null, alanlar: {}
  }]));

  const dersSonuc = dersler.map(d => {
    const r = { anahtar: d.anahtar, alanId: d.alanId, alanAd: d.alanAd, renk: d.renk,
      grupAd: d.grupAd, ders: d.ders, sira: d.sira,
      kayitYok: [], sunuldu: [], tekrar: [], ustalasti: [], kayitli: 0, tarihler: {} };
    ogrenciler.forEach(o => {
      const { kayit, tarih } = okunan[o.id];
      const v = kayit[d.anahtar];
      const c = cocuk[o.id];
      if (!c.alanlar[d.alanId]) c.alanlar[d.alanId] = { alanId: d.alanId, ad: d.alanAd, renk: d.renk, toplam: 0, kayitli: 0 };
      const ak = c.alanlar[d.alanId];
      c.dersSayisi++; ak.toplam++;
      if (!DURUMLAR.includes(v)) {
        r.kayitYok.push(o.id);
        c.kayitYoklar.push(d.anahtar);
        return;
      }
      r.kayitli++; c.kayitli++; ak.kayitli++; c[v]++;
      ({ S: r.sunuldu, T: r.tekrar, U: r.ustalasti })[v].push(o.id);
      const tb = tarihBilgisi(tarih[d.anahtar], bugun);
      if (tb) {
        r.tarihler[o.id] = tb;
        if (!c.sonKayit || tb.tarih > c.sonKayit.tarih) c.sonKayit = tb;
      }
      if (v !== 'U') c.surenler.push({ anahtar: d.anahtar, durum: v, tarih: tb?.tarih || null, gun: tb?.gun ?? null });
    });
    return r;
  });

  // oran: bu çocuğun listelenen derslerinin yüzde kaçında sunum kaydı var (yalnız kendi kaydı).
  const cocuklar = Object.values(cocuk).map(c => ({ ...c, oran: c.dersSayisi ? Math.round(c.kayitli / c.dersSayisi * 100) : null,
    alanlar: Object.values(c.alanlar) }));

  const alanBasliklari = [];
  const gorulen = new Set();
  dersler.forEach(d => { if (!gorulen.has(d.alanId)) { gorulen.add(d.alanId); alanBasliklari.push({ id: d.alanId, ad: d.alanAd, renk: d.renk }); } });

  return {
    disiplin,
    yillikHavuz: !AYLIK_PROGRAMLAR.includes(disiplin),
    dersSayisi: tumDersler.length,
    zamaniGelenDers: dersler.length,
    alanlar: alanBasliklari,
    dersler: dersSonuc,
    cocuklar,
    okunamayanlar,
    ozet: {
      ogrenci: ogrenciler.length,
      okunamayan: okunamayanlar.length,
      eksikVeri: okunamayanlar.length > 0,
      kayitli: dersSonuc.reduce((t, d) => t + d.kayitli, 0),
      kayitYok: dersSonuc.reduce((t, d) => t + d.kayitYok.length, 0),
      kimsedeKaydiYokDers: dersSonuc.filter(d => ogrenciler.length && d.kayitYok.length === ogrenciler.length).length
    }
  };
}

// ══════════════════════════════════════════════════════════════
// ALAN DAĞILIMI · örümcek ağı (radar) grafiği ve nötr özet (5 Ara 2026)
// ──────────────────────────────────────────────────────────────
// Her eksen bir müfredat alanıdır. Alanların ders sayısı farklı olduğundan ham sayı
// değil oran kullanılır: o alandaki listelenen derslerin yüzde kaçında
//   kapsama = sunum kaydı (S/T/U), pekisme = Tekrar veya Ustalaştı, ustalik = Ustalaştı.
// Sınıf grafiği sınıfın toplamıdır (öğrenci × ders); çocuk grafiği yalnız kendi kaydıdır.
// Çocuk grafiğine sınıf çizgisi EKLENMEZ: karşılaştırma yapılmaz.
// Az kayıt "zorlanma" değildir; çoğu zaman o alan henüz sunulmamıştır.
// ══════════════════════════════════════════════════════════════

const oran = (a, b) => (b ? Math.round(a / b * 100) : 0);

function alanSayaclari(disiplin, alanlar, bugun) {
  const dersler = dersListesi(alanlar).filter(d => zamaniGeldiMi(disiplin, d.alan, d.grupAd, bugun));
  const sayac = new Map();
  dersler.forEach(d => {
    if (!sayac.has(d.alanId)) sayac.set(d.alanId, { id: d.alanId, ad: d.alanAd, renk: d.renk, ders: 0, kayitli: 0, pekisen: 0, ustalasti: 0 });
    sayac.get(d.alanId).ders++;
  });
  return { dersler, sayac };
}

function kayitlariIsle(dersler, sayac, kayitlar) {
  dersler.forEach(d => {
    const v = kayitlar[d.anahtar];
    if (!DURUMLAR.includes(v)) return;
    const a = sayac.get(d.alanId);
    a.kayitli++;
    if (v === 'T' || v === 'U') a.pekisen++;
    if (v === 'U') a.ustalasti++;
  });
}

function oranla(sayac, ogrenciSayisi) {
  return [...sayac.values()].map(a => {
    const payda = a.ders * ogrenciSayisi;
    return { ...a, kapsama: oran(a.kayitli, payda), pekisme: oran(a.pekisen, payda), ustalik: oran(a.ustalasti, payda) };
  });
}

/** Tek çocuğun alan dağılımı. gelisim = ogrenciGelisim belgesi. */
export function alanDagilimi({ disiplin, alanlar = [], gelisim = {}, bugun = new Date() } = {}) {
  const { dersler, sayac } = alanSayaclari(disiplin, alanlar, bugun);
  kayitlariIsle(dersler, sayac, ((gelisim || {})[disiplin] || {}).kayitlar || {});
  const alanlarSonuc = oranla(sayac, 1);
  return { disiplin, kapsam: 'cocuk', ogrenci: 1, alanlar: alanlarSonuc,
    toplamKayit: alanlarSonuc.reduce((t, a) => t + a.kayitli, 0) };
}

/** Sınıfın (seçili öğrencilerin) toplam alan dağılımı. Okunamayan kayıtlar hesaba girmez. */
export function sinifAlanDagilimi({ disiplin, alanlar = [], ogrenciler = [], gelisimler = {}, bugun = new Date(), okunamayan = [] } = {}) {
  const atla = new Set(okunamayan || []);
  const okunan = (ogrenciler || []).filter(o => !atla.has(o.id));
  const { dersler, sayac } = alanSayaclari(disiplin, alanlar, bugun);
  okunan.forEach(o => kayitlariIsle(dersler, sayac, ((gelisimler[o.id] || {})[disiplin] || {}).kayitlar || {}));
  const alanlarSonuc = oranla(sayac, okunan.length);
  return { disiplin, kapsam: 'sinif', ogrenci: okunan.length, okunamayan: (ogrenciler || []).length - okunan.length,
    alanlar: alanlarSonuc, toplamKayit: alanlarSonuc.reduce((t, a) => t + a.kayitli, 0) };
}

function adListe(liste) {
  const adlar = liste.map(a => a.ad);
  return adlar.length > 1 ? adlar.slice(0, -1).join(', ') + ' ve ' + adlar[adlar.length - 1] : adlar[0];
}
const alanEki = liste => (liste.length > 1 ? 'alanlarında' : 'alanında');

/** Kayıtları anlatan nötr özet. Hüküm (zorlanıyor, geride vb.) üretmez. */
export function alanOzetMetni(dagilim, { ad = '' } = {}) {
  const al = (dagilim?.alanlar || []).filter(a => a.ders > 0);
  const sinif = dagilim?.kapsam === 'sinif';
  if (!al.length) return 'Bu program için listelenecek ders bulunmuyor.';
  if (!dagilim.toplamKayit) return sinif ? 'Bu seçimde henüz sunum kaydı bulunmuyor.' : 'Bu program için henüz sunum kaydı bulunmuyor.';
  const sirali = al.slice().sort((x, y) => y.kapsama - x.kapsama || x.ad.localeCompare(y.ad, 'tr'));
  const enYuksek = sirali[0].kapsama;
  const one = sirali.filter(a => a.kapsama > 0 && a.kapsama >= enYuksek - 5).slice(0, 2);
  const az = sirali.filter(a => a.kapsama < enYuksek / 2).reverse().slice(0, 2)
    .sort((x, y) => x.kapsama - y.kapsama || x.ad.localeCompare(y.ad, 'tr'));
  const yuzdeli = liste => adListe(liste.map(a => ({ ad: `${a.ad} (%${a.kapsama})` })));
  const cumleler = [];
  if (sinif) {
    cumleler.push(`Sınıfta sunum kayıtları en çok ${yuzdeli(one)} ${alanEki(one)} yoğunlaşıyor.`);
    const pek = al.filter(a => a.pekisme > 0).sort((x, y) => y.pekisme - x.pekisme)[0];
    if (pek) cumleler.push(`Tekrar ve ustalaşma en çok ${pek.ad} alanında görülüyor.`);
    if (az.length) cumleler.push(`${adListe(az)} ${alanEki(az)} daha az sunum kaydı var; önümüzdeki planlamada bu ${az.length > 1 ? 'alanlar' : 'alan'} gözden geçirilebilir.`);
  } else {
    const kim = ad ? `${ad} için ` : '';
    cumleler.push(`${kim}sunum kayıtları en çok ${yuzdeli(one)} ${alanEki(one)}.`);
    const pek = al.filter(a => a.pekisme > 0).sort((x, y) => y.pekisme - x.pekisme || y.ustalik - x.ustalik)[0];
    if (pek) cumleler.push(`Tekrar ve ustalaşma en çok ${pek.ad} alanında görülüyor; bu, çocuğun bu alandaki çalışmalara sık döndüğünü gösterebilir.`);
    if (az.length) cumleler.push(`${adListe(az)} ${alanEki(az)} henüz daha az kayıt var. Bu çoğunlukla o alandaki çalışmaların henüz sunulmamış olmasından kaynaklanır ve tek başına zorlanma anlamına gelmez.`);
    cumleler.push('Çocuğun ilgisi ve desteklenecek alanlar için öğretmen değerlendirmesi esas alınır.');
  }
  return cumleler.join(' ');
}

function svgKacis(t) {
  return String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export const RADAR_KATMANLARI = [
  { alan: 'kapsama', ad: 'Sunum kaydı', renk: '#7CB97C', dolgu: 0.28 },
  { alan: 'pekisme', ad: 'Tekrar / Ustalaştı', renk: '#D9963A', dolgu: 0.32 },
  { alan: 'ustalik', ad: 'Ustalaştı', renk: '#2D5E3E', dolgu: 0.42 }
];

/**
 * Örümcek ağı grafiği (SVG metni). En az 3 alan gerekir; yoksa null döner.
 * Eksenler %0–100; iç içe üç katman: sunum kaydı ⊇ tekrar/ustalaştı ⊇ ustalaştı.
 */
export function radarSvg(dagilim, { genislik = 360, baslik = '' } = {}) {
  const al = (dagilim?.alanlar || []).filter(a => a.ders > 0);
  if (al.length < 3) return null;
  const W = genislik, r = Math.round(W * 0.27), cx = W / 2, cy = r + 40, H = cy + r + 70;
  const aci = i => -Math.PI / 2 + i * 2 * Math.PI / al.length;
  const nokta = (i, v) => [cx + Math.cos(aci(i)) * r * v / 100, cy + Math.sin(aci(i)) * r * v / 100];
  const yol = alan => al.map((a, i) => nokta(i, a[alan]).map(n => n.toFixed(1)).join(',')).join(' ');
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${svgKacis(baslik || 'Alan dağılımı grafiği')}" style="width:100%;height:auto;max-width:${W}px;font-family:inherit;overflow:visible">`;
  [25, 50, 75, 100].forEach(h => {
    s += `<polygon points="${al.map((_, i) => nokta(i, h).map(n => n.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="#E3E8E4" stroke-width="1"/>`;
  });
  al.forEach((_, i) => { const [x, y] = nokta(i, 100); s += `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#E3E8E4" stroke-width="1"/>`; });
  [50, 100].forEach(h => { s += `<text x="${cx + 3}" y="${(cy - r * h / 100 + 9).toFixed(1)}" font-size="8" fill="#9AA6A0">%${h}</text>`; });
  RADAR_KATMANLARI.forEach(k => {
    s += `<polygon points="${yol(k.alan)}" fill="${k.renk}" fill-opacity="${k.dolgu}" stroke="${k.renk}" stroke-width="1.6" stroke-linejoin="round"/>`;
  });
  al.forEach((a, i) => {
    const [x, y] = nokta(i, 100 + 16);
    const cos = Math.cos(aci(i));
    const hiza = Math.abs(cos) < 0.25 ? 'middle' : cos > 0 ? 'start' : 'end';
    const sozcuk = String(a.ad).split(/\s+/);
    const satirlar = sozcuk.length > 1 && String(a.ad).length > 12
      ? [sozcuk.slice(0, Math.ceil(sozcuk.length / 2)).join(' '), sozcuk.slice(Math.ceil(sozcuk.length / 2)).join(' ')] : [String(a.ad)];
    const ust = y - (satirlar.length - 1) * 6 + (Math.sin(aci(i)) > 0.5 ? 6 : 0);
    s += `<text x="${x.toFixed(1)}" y="${ust.toFixed(1)}" font-size="10.5" font-weight="600" fill="#2D3B34" text-anchor="${hiza}">` +
      satirlar.map((t, j) => `<tspan x="${x.toFixed(1)}" dy="${j ? 12 : 0}">${svgKacis(t)}</tspan>`).join('') +
      `<tspan x="${x.toFixed(1)}" dy="12" font-size="9.5" font-weight="700" fill="#4A7C59">%${a.kapsama}</tspan></text>`;
  });
  const ly = H - 18;
  const lg = RADAR_KATMANLARI.map(k => k.ad.length * 5.6 + 26);
  let lx = (W - lg.reduce((t, v) => t + v, 0)) / 2;
  RADAR_KATMANLARI.forEach((k, i) => {
    s += `<rect x="${lx.toFixed(1)}" y="${ly - 8}" width="11" height="11" rx="3" fill="${k.renk}" fill-opacity="${Math.min(1, k.dolgu + 0.3)}" stroke="${k.renk}"/>` +
      `<text x="${(lx + 15).toFixed(1)}" y="${ly + 1}" font-size="9.5" fill="#5C6B63">${svgKacis(k.ad)}</text>`;
    lx += lg[i];
  });
  return s + '</svg>';
}

// ══════════════════════════════════════════════════════════════
// SUNUM ÖZETİ SIRALAMA (yalnız yönetim + eğitim koordinatörü ekranı)
// Amaç her çocuğa ulaşmak: en az / en çok sunum kaydı, en son kayıt, en uzun süredir
// kaydı olmayan çocuğu hızla görmek. Varsayılan sıra nötrdür (sınıf + ad).
// "Uzun süredir": hiç kaydı olmayan önce, sonra tarihi bilinmeyen kayıtlar (eski kayıtlar,
// dönem raporunda da dönem başı sayılır), sonra en eski son kayıt.
// ══════════════════════════════════════════════════════════════
export const OZET_SIRALARI = [
  { id: 'ad', ad: 'Sınıf ve ad' },
  { id: 'oranArtan', ad: 'En az sunum kaydı' },
  { id: 'oranAzalan', ad: 'En çok sunum kaydı' },
  { id: 'sonYeni', ad: 'En son kayıt' },
  { id: 'sonEski', ad: 'En uzun süredir kayıt yok' }
];

export function ozetSirala(cocuklar = [], olcut = 'ad') {
  const adSira = (a, b) => String(a.ad || '').localeCompare(String(b.ad || ''), 'tr') || String(a.id).localeCompare(String(b.id), 'tr');
  const tarih = c => c.sonKayit?.tarih || null;
  const grup = c => (c.kayitli === 0 ? 0 : tarih(c) ? 1 : 2);   // 0 hiç kayıt yok, 1 tarihli, 2 tarihsiz kayıt
  const k = {
    ad: (a, b) => notrSira(a, b),
    oranArtan: (a, b) => (a.oran ?? 0) - (b.oran ?? 0) || a.kayitli - b.kayitli || adSira(a, b),
    oranAzalan: (a, b) => (b.oran ?? 0) - (a.oran ?? 0) || b.kayitli - a.kayitli || adSira(a, b),
    sonYeni: (a, b) => {
      const ga = grup(a) === 1 ? 0 : grup(a) === 2 ? 1 : 2, gb = grup(b) === 1 ? 0 : grup(b) === 2 ? 1 : 2;
      return ga - gb || (ga === 0 ? tarih(b).localeCompare(tarih(a)) : 0) || adSira(a, b);
    },
    sonEski: (a, b) => {
      const ga = [0, 2, 1][grup(a)], gb = [0, 2, 1][grup(b)];   // hiç yok → tarihsiz → tarihli (eskiden yeniye)
      return ga - gb || (ga === 2 ? tarih(a).localeCompare(tarih(b)) : 0) || adSira(a, b);
    }
  }[olcut] || ((a, b) => notrSira(a, b));
  return cocuklar.slice().sort(k);
}

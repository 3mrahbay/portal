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
// Aylık programlarda (Orman, Değerler, İngilizce) yalnız zamanı gelmiş haftalar
// "sunulmalıydı" sayılır. Montessori ve Değerler+ yıllık havuzdur: yaşa göre
// beklenti BCDM'de tanımlı olmadığından tüm dersler listelenir ve sınıf
// arkadaşlarıyla karşılaştırma ("akranlarından geride") öne çıkarılır.
// ══════════════════════════════════════════════════════════════

export const EKSIK_DERS_ROLLERI = [
  'kurucu_mudur', 'kurucu', 'mudur', 'mudur_yardimcisi',
  'egitim_koordinator', 'egitim_koordinatoru'
];

export const AYLIK_PROGRAMLAR = ['orman', 'degerler', 'ingilizce'];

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

// Bu ders bugün itibarıyla sunulmuş olmalı mıydı?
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

/**
 * Bir programın (disiplin) eksik ders tablosunu çıkarır.
 * @param {Object} p
 * @param {string} p.disiplin
 * @param {Array}  p.alanlar     mufredatlar/{disiplin}.alanlar
 * @param {Array}  p.ogrenciler  [{ id, ad, sinif }]
 * @param {Object} p.gelisimler  { ogrenciId: ogrenciGelisim belgesi }
 * @param {Date|string|number} [p.bugun]
 * @param {number} [p.durgunGun=30]   bu kadar gündür ilerlemeyen S/T "bekliyor" sayılır
 * @param {number} [p.akranEsik=0.6] sınıfın bu oranına sunulmuş ders, almayan için "akrandan geri"
 * @param {Array}  [p.okunamayan]   gelişim kaydı okunamayan öğrenci id'leri. Bu öğrenciler
 *   "sunulmadı" SAYILMAZ: hesaptan çıkarılır, okunamayanlar listesinde ayrı döner ve
 *   ozet.eksikVeri işaretlenir (okuma hatası = kayıt yok değildir).
 */
export function eksikDersAnalizi({
  disiplin, alanlar = [], ogrenciler: tumOgrenciler = [], gelisimler = {},
  bugun = new Date(), durgunGun = 30, akranEsik = 0.6, okunamayan = []
} = {}) {
  const okunamayanSet = new Set(okunamayan || []);
  const okunamayanlar = tumOgrenciler.filter(o => okunamayanSet.has(o.id))
    .map(o => ({ id: o.id, ad: o.ad || o.id, sinif: o.sinif || '' }));
  const ogrenciler = tumOgrenciler.filter(o => !okunamayanSet.has(o.id));
  const tumDersler = dersListesi(alanlar);
  const dersler = tumDersler.filter(d => zamaniGeldiMi(disiplin, d.alan, d.grupAd, bugun));
  const sinifUyeleri = {};
  ogrenciler.forEach(o => {
    const s = o.sinif || '';
    if (!sinifUyeleri[s]) sinifUyeleri[s] = [];
    sinifUyeleri[s].push(o.id);
  });

  const kayitOku = id => {
    const g = (gelisimler[id] || {})[disiplin] || {};
    return { kayit: g.kayitlar || {}, tarih: g.tarihler || {} };
  };
  const okunan = Object.fromEntries(ogrenciler.map(o => [o.id, kayitOku(o.id)]));

  const cocuk = Object.fromEntries(ogrenciler.map(o => [o.id, {
    id: o.id, ad: o.ad || o.id, sinif: o.sinif || '',
    zamaniGelen: 0, calisilan: 0, ustalasti: 0,
    sunulmayanlar: [], akrandanGeri: [], bekleyenler: [], alanlar: {}
  }]));

  const dersSonuc = dersler.map(d => {
    const r = { anahtar: d.anahtar, alanId: d.alanId, alanAd: d.alanAd, renk: d.renk,
      grupAd: d.grupAd, ders: d.ders, sira: d.sira,
      sunulmayan: [], sunuldu: [], tekrar: [], ustalasti: [], bekleyen: [], akrandanGeri: [] };
    // sınıf bazında sunulma oranı
    const sinifOran = {};
    Object.entries(sinifUyeleri).forEach(([s, ids]) => {
      const alan = ids.filter(id => ['S', 'T', 'U'].includes(okunan[id].kayit[d.anahtar])).length;
      sinifOran[s] = ids.length ? alan / ids.length : 0;
    });
    ogrenciler.forEach(o => {
      const { kayit, tarih } = okunan[o.id];
      const v = kayit[d.anahtar];
      const c = cocuk[o.id];
      if (!c.alanlar[d.alanId]) c.alanlar[d.alanId] = { alanId: d.alanId, ad: d.alanAd, renk: d.renk, toplam: 0, calisilan: 0, ustalasti: 0 };
      const ak = c.alanlar[d.alanId];
      c.zamaniGelen++; ak.toplam++;
      if (v === 'S' || v === 'T' || v === 'U') {
        c.calisilan++; ak.calisilan++;
        if (v === 'U') { c.ustalasti++; ak.ustalasti++; r.ustalasti.push(o.id); return; }
        (v === 'S' ? r.sunuldu : r.tekrar).push(o.id);
        const gun = gunFarki(tarih[d.anahtar], bugun);
        if (gun != null && gun >= durgunGun) {
          const b = { id: o.id, gun, durum: v };
          r.bekleyen.push(b);
          c.bekleyenler.push({ anahtar: d.anahtar, gun, durum: v });
        }
        return;
      }
      r.sunulmayan.push(o.id);
      c.sunulmayanlar.push(d.anahtar);
      const oran = sinifOran[o.sinif || ''] || 0;
      if ((sinifUyeleri[o.sinif || ''] || []).length > 1 && oran >= akranEsik) {
        r.akrandanGeri.push(o.id);
        c.akrandanGeri.push(d.anahtar);
      }
    });
    return r;
  });

  const cocuklar = Object.values(cocuk).map(c => ({
    ...c,
    yuzde: c.zamaniGelen ? Math.round(c.calisilan / c.zamaniGelen * 100) : null,
    alanlar: Object.values(c.alanlar).map(a => ({
      ...a, yuzde: a.toplam ? Math.round(a.calisilan / a.toplam * 100) : null
    }))
  })).sort((a, b) =>
    b.akrandanGeri.length - a.akrandanGeri.length ||
    b.sunulmayanlar.length - a.sunulmayanlar.length ||
    String(a.ad).localeCompare(String(b.ad), 'tr'));

  dersSonuc.sort((a, b) =>
    b.akrandanGeri.length - a.akrandanGeri.length ||
    b.sunulmayan.length - a.sunulmayan.length ||
    b.bekleyen.length - a.bekleyen.length ||
    a.sira[0] - b.sira[0] || a.sira[1] - b.sira[1] || a.sira[2] - b.sira[2]);

  const alanBasliklari = [];
  const gorulen = new Set();
  dersler.forEach(d => { if (!gorulen.has(d.alanId)) { gorulen.add(d.alanId); alanBasliklari.push({ id: d.alanId, ad: d.alanAd, renk: d.renk }); } });

  return {
    disiplin,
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
      sunulmayan: dersSonuc.reduce((t, d) => t + d.sunulmayan.length, 0),
      akrandanGeri: dersSonuc.reduce((t, d) => t + d.akrandanGeri.length, 0),
      bekleyen: dersSonuc.reduce((t, d) => t + d.bekleyen.length, 0),
      hicSunulmayanDers: dersSonuc.filter(d => ogrenciler.length && d.sunulmayan.length === ogrenciler.length).length
    }
  };
}

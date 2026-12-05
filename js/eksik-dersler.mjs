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
 * @param {Array}  p.ogrenciler  [{ id, ad, sinif }] (aktif dönem öğrencileri)
 * @param {Object} p.gelisimler  { ogrenciId: ogrenciGelisim belgesi }
 * @param {Date|string|number} [p.bugun]
 * @param {Array}  [p.okunamayan]   gelişim kaydı okunamayan öğrenci id'leri. Bu öğrenciler
 *   "kayıt yok" SAYILMAZ: hesaptan çıkarılır, okunamayanlar listesinde ayrı döner ve
 *   ozet.eksikVeri işaretlenir (okuma hatası = kayıt yok değildir).
 *
 * Dönüş: dersler müfredat sırasında; çocuklar sınıf + ad sırasında.
 *   ders:  { kayitYok:[id], sunuldu:[id], tekrar:[id], ustalasti:[id], kayitli, tarihler:{id:{tarih,gun}} }
 *   çocuk: { dersSayisi, kayitli, S, T, U, kayitYoklar:[anahtar], surenler:[{anahtar,durum,tarih,gun}],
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
    id: o.id, ad: o.ad || o.id, sinif: o.sinif || '',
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

  const cocuklar = Object.values(cocuk).map(c => ({ ...c, alanlar: Object.values(c.alanlar) }));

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

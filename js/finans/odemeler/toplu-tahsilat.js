// ═══════════════════════════════════════════════════════════════
// TOPLU TAHSİLAT — öğrenci kartı › Aidat › Ödemeler › "Tahsilat gir"
// Tek ödeme (ör. 150.000 TL peşin) seçilen diğer ücretlere (kırtasiye,
// kıyafet…) ve eğitim kalemlerine (peşin / peşinat / aylar, plan sırasıyla)
// bölünür. Her pay AYRI, tekil kimlikli bir tahsilat hareketi olur: eğitim
// faturası yalnız eğitim payından, kırtasiye faturası kendi payından kesilir.
// Kurallar muhasebeTahsilatUygula ile aynıdır (kalanı aşamaz, ileri tarih
// olamaz, hareket toplamı bakiyeyle uyuşmalı). Hepsi TEK Firestore işleminde
// yazılır: ya tamamı kaydolur ya hiçbiri. Aynı ödemenin payları "grup"
// alanıyla birbirine bağlıdır (peşin barı bu bağla çizilir).
// ═══════════════════════════════════════════════════════════════
import {odemePlani, kurus} from '../core.js?v=291';
import {muhasebeTahsilatUygula, yeniTahsilatKimligi, TAHSILAT_YONTEMLERI} from './tahsilat.js?v=3';
import {gecerliDonem, planSatiriImzasi} from '../payment-actions.js';

const AY = /^\d{4}-(0[1-9]|1[0-2])$/;
export const egitimKalemiMi = id => id === '__pesin' || id === '__onOdeme' || AY.test(id);
export const digerKalemiMi = id => String(id).startsWith('diger-');
const GRUP_RE = /^grp_[A-Za-z0-9]{12,40}$/;

export function yeniGrupKimligi() {
  const b = new Uint8Array(10); globalThis.crypto.getRandomValues(b);
  return 'grp_' + Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
}

// Açık (kalanı olan) satırlar, plan sırasıyla
export function acikSatirlar(plan) {
  return (plan?.satirlar || []).filter(r => kurus(r.kalan) > 0);
}

// Dağıtım (saf). mod 'tek': yalnız kalemId; 'toplu': önce seçili diğerler, sonra
// eğitim kalemleri plan sırasıyla. Dönen: [{kalemId, ad, tutarKurus}] (sıfır paylar yok)
export function tahsilatDagit(plan, {mod = 'toplu', tutarKurus, kalemId = '', digerSecili = []} = {}) {
  const t = Math.round(Number(tutarKurus));
  if (!(t > 0)) throw Error('Tutar sıfırdan büyük olmalı.');
  const acik = acikSatirlar(plan);
  if (mod === 'tek') {
    const r = acik.find(x => x.id === kalemId);
    if (!r) throw Error('Bu kalemde ödenecek tutar kalmamış.');
    if (t > kurus(r.kalan)) throw Error(`Tutar bu kalemin kalanını (${(kurus(r.kalan) / 100).toLocaleString('tr-TR')} TL) aşıyor.`);
    return [{kalemId: r.id, ad: r.ad, tutarKurus: t}];
  }
  const secili = new Set(digerSecili);
  const sira = [...acik.filter(r => digerKalemiMi(r.id) && secili.has(r.id)), ...acik.filter(r => egitimKalemiMi(r.id))];
  const toplamAcik = sira.reduce((s, r) => s + kurus(r.kalan), 0);
  if (t > toplamAcik) throw Error(`Tutar seçili kalemlerin toplam kalanını (${(toplamAcik / 100).toLocaleString('tr-TR')} TL) aşıyor.`);
  let kalan = t;
  const out = [];
  for (const r of sira) {
    if (kalan <= 0) break;
    const pay = Math.min(kalan, kurus(r.kalan));
    if (pay > 0) out.push({kalemId: r.id, ad: r.ad, tutarKurus: pay});
    kalan -= pay;
  }
  return out;
}

// Önizleme özeti (saf): diğer + eğitim payları ve kapanan aylar
export function dagilimOzeti(plan, dagilim) {
  const diger = dagilim.filter(d => digerKalemiMi(d.kalemId)).reduce((s, d) => s + d.tutarKurus, 0);
  const egitim = dagilim.filter(d => egitimKalemiMi(d.kalemId)).reduce((s, d) => s + d.tutarKurus, 0);
  const satir = id => plan.satirlar.find(r => r.id === id);
  const tam = [], kismi = [];
  for (const d of dagilim) {
    if (!egitimKalemiMi(d.kalemId)) continue;
    const r = satir(d.kalemId);
    if (d.tutarKurus >= kurus(r.kalan)) tam.push(r.ad); else kismi.push({ad: r.ad, odenen: d.tutarKurus / 100, kalan: (kurus(r.kalan) - d.tutarKurus) / 100});
  }
  return {diger: diger / 100, egitim: egitim / 100, tam, kismi};
}

// Saf: payları sırayla belgeye uygular. ids: her pay için muh_ kimliği.
export function topluTahsilatUygula(veri, dagilim, {tarih, yontem, not = '', grup}, ids, email, now = new Date()) {
  if (!dagilim.length) throw Error('Kaydedilecek pay yok.');
  if (ids.length !== dagilim.length) throw Error('Kimlik sayısı uyuşmuyor.');
  if (!GRUP_RE.test(grup)) throw Error('Grup kimliği geçersiz.');
  if (!TAHSILAT_YONTEMLERI[yontem]) throw Error('Ödeme yöntemini seçin.');
  let belge = structuredClone(veri);
  const alanlar = new Set(), hareketler = [];
  dagilim.forEach((d, i) => {
    const u = muhasebeTahsilatUygula(belge, {kalemId: d.kalemId, tutar: d.tutarKurus / 100, tarih, yontem, not}, ids[i], email, now);
    const anahtar = digerKalemiMi(d.kalemId) ? d.kalemId.slice(6) : d.kalemId;
    const kayit = u.values[anahtar], son = kayit.hareketler.length - 1;
    kayit.hareketler[son] = {...kayit.hareketler[son], grup, ...(dagilim.length > 1 ? {grupToplam: dagilim.reduce((s, x) => s + x.tutarKurus, 0) / 100} : {})};
    belge = {...belge, [u.field]: u.values};
    alanlar.add(u.field);
    hareketler.push({id: ids[i], kalemId: d.kalemId, tutar: d.tutarKurus / 100});
  });
  return {degisiklik: Object.fromEntries([...alanlar].map(a => [a, belge[a]])), hareketler, plan: odemePlani(belge, now)};
}

// Firestore: tek işlemde dönem belgesi + her pay için denetim kaydı.
// imzalar: pencerede gösterilen satırların imzası {kalemId: imza}; arada
// kayıt değiştiyse işlem reddedilir.
export async function topluTahsilatKaydet({fb, db, email}, {ogrenciId, donem, dagilim, tarih, yontem, not = '', imzalar = {}}) {
  if (typeof ogrenciId !== 'string' || !ogrenciId || ogrenciId.includes('/')) throw Error('Öğrenci kimliği geçersiz.');
  if (!gecerliDonem(donem)) throw Error('Dönem geçersiz.');
  const grup = yeniGrupKimligi(), ids = dagilim.map(() => yeniTahsilatKimligi());
  return fb.runTransaction(db, async tx => {
    const dr = fb.doc(db, 'ogrenciler', ogrenciId, 'donemler', donem), ds = await tx.get(dr);
    if (!ds.exists()) throw Error('Öğrencinin dönem ödeme planı bulunamadı.');
    const once = odemePlani(ds.data());
    for (const [k, imza] of Object.entries(imzalar)) {
      const r = once.satirlar.find(x => x.id === k);
      if (!r || planSatiriImzasi(r) !== imza) throw Error('Ödeme planı siz bakarken değişti. Pencereyi kapatıp yeniden açın.');
    }
    const refs = ids.map(id => fb.doc(db, 'odemeler', 'muhasebe_' + id));
    for (const r of refs) if ((await tx.get(r)).exists()) throw Error('Tahsilat kimliği çakıştı; tekrar deneyin.');
    const u = topluTahsilatUygula(ds.data(), dagilim, {tarih, yontem, not, grup}, ids, email);
    tx.update(dr, u.degisiklik);
    u.hareketler.forEach((h, i) => tx.set(refs[i], {
      tur: 'muhasebe_tahsilati', kaynak: 'ogrenci_karti', hareketId: h.id, grup, grupParca: `${i + 1}/${u.hareketler.length}`,
      ogrenciId, donem, kalem: h.kalemId, tutar: h.tutar, odemeTarihi: tarih, yontem, not: String(not || '').trim(),
      giren: email, olusturuldu: fb.serverTimestamp()
    }));
    return {grup, hareketler: u.hareketler};
  });
}

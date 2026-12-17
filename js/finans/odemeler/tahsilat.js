// ═══════════════════════════════════════════════════════════════
// ÖDEMELER — muhasebenin doğrudan girdiği tahsilat (veli bildirimi olmadan)
// Ödemeler tablosundaki pencereden: "Ödendi olarak kaydet" / "Kalanı tamamla".
// Veli bildirimi onayıyla aynı kural ve aynı kayıt biçimi (tahsilatUygula):
//  - tutar kalan borcu aşamaz, tarih ileri olamaz, hareket toplamı bakiyeyle uyuşmalı
//  - her tahsilat tekil kimlikli bir hareket olur → fatura taslağı ona bağlanır
//  - denetim kaydı odemeler/muhasebe_{id}; geri alma ters kayıtla (silme yok)
// Kayıt yerleri: ogrenciler/{id}/donemler/{donem} (aylikOdemeler / digerOdemeler)
// ve odemeler/{muhasebe_id}. Portal ve ZEKY bu dosyayı birebir paylaşır.
// ═══════════════════════════════════════════════════════════════
import {odemePlani,tahsilatUygula,kurus,gecerliTarih} from '../core.js?v=291';
import {gecerliDonem,planSatiriImzasi} from '../payment-actions.js';

export const TAHSILAT_YONTEMLERI = {havale: 'Havale / EFT', nakit: 'Nakit', kart: 'Kredi / banka kartı', diger: 'Diğer'};
const ID_RE = /^muh_[A-Za-z0-9]{12,40}$/;
const AY = /^\d{4}-(0[1-9]|1[0-2])$/;

// Plan satırı kimliği → bildirim kalem tipi (core.bildirimKalemi'nin tersi)
export const kalemTipi = id => id === '__onOdeme' ? 'onOdeme' : AY.test(id) ? 'aidat-' + id : id;
const alanVeAnahtar = id => id.startsWith('diger-') ? ['digerOdemeler', id.slice(6)] : ['aylikOdemeler', id];

export function yeniTahsilatKimligi() {
  const b = new Uint8Array(10); globalThis.crypto.getRandomValues(b);
  return 'muh_' + Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
}

// Saf hesap: belge verisine tahsilatı uygular. Yazmaz.
export function muhasebeTahsilatUygula(veri, {kalemId, tutar, tarih, yontem, not = ''}, id, email, now = new Date()) {
  if (!ID_RE.test(id)) throw Error('Tahsilat kimliği geçersiz.');
  if (!TAHSILAT_YONTEMLERI[yontem]) throw Error('Ödeme yöntemini seçin.');
  if (typeof not !== 'string' || not.length > 500) throw Error('Not en fazla 500 karakter olabilir.');
  if (!(Number(tutar) > 0)) throw Error('Tutar sıfırdan büyük olmalı.');
  const u = tahsilatUygula(veri, {durum: 'bekliyor', kalemTipi: kalemTipi(kalemId), bildirilenTutar: Number(tutar), odemeTarihi: tarih, odemeYontemi: yontem}, id, email, now);
  const [, anahtar] = alanVeAnahtar(kalemId), kayit = u.values[anahtar], son = kayit.hareketler.length - 1;
  kayit.hareketler[son] = {...kayit.hareketler[son], kaynak: 'muhasebe', giren: email, ...(not.trim() ? {not: not.trim()} : {})};
  return {...u, hareketId: id, satir: odemePlani({...veri, [u.field]: u.values}, now).satirlar.find(r => r.id === kalemId)};
}

// Saf hesap: muhasebe tahsilatını ters kayıtla geri alır (hareket silinmez).
export function muhasebeTahsilatTersUygula(veri, {kalemId, hareketId, neden, tarih}, email, now = new Date()) {
  if (!ID_RE.test(hareketId)) throw Error('Tahsilat kimliği geçersiz.');
  if (typeof neden !== 'string' || neden.trim().length < 5 || neden.length > 500) throw Error('En az 5 karakterlik geri alma nedeni yazın.');
  const r = odemePlani(veri, now).satirlar.find(x => x.id === kalemId);
  if (!r) throw Error('Ödeme kalemi bulunamadı.');
  const hareketler = r.record.hareketler || [], asil = hareketler.filter(h => h.id === hareketId);
  if (asil.length !== 1 || asil[0].kaynak !== 'muhasebe' || !(Number(asil[0].tutar) > 0)) throw Error('Yalnız Ödemeler ekranından girilmiş tahsilat geri alınabilir.');
  if (hareketler.some(h => h.tersKayitId === hareketId)) throw Error('Bu tahsilat daha önce geri alınmış.');
  if (hareketler.reduce((s, h) => s + kurus(h.tutar), 0) !== kurus(r.odenen)) throw Error('Hareket toplamı ile bakiye uyuşmuyor; önce öğrenci hesabından kontrol edin.');
  if (!gecerliTarih(tarih, now) || tarih < (asil[0].tarih || '')) throw Error('Geri alma tarihi tahsilattan önce veya bugünden sonra olamaz.');
  const tutar = kurus(asil[0].tutar), [alan, anahtar] = alanVeAnahtar(kalemId);
  const degerler = structuredClone(veri[alan] || (alan === 'digerOdemeler' ? veri.aidatAyarlari?.digerOdemeler : {}) || {});
  const odenen = kurus(r.odenen) - tutar;
  degerler[anahtar] = {...r.record, odenenTutar: odenen / 100, odendi: odenen >= kurus(r.beklenen), hareketler: [...hareketler,
    {id: 'ters_' + hareketId, tersKayitId: hareketId, tutar: -tutar / 100, tarih, tur: 'duzeltme', neden: neden.trim(), yontem: asil[0].yontem || 'diger', kaynak: 'muhasebe', giren: email, zaman: now.toISOString()}]};
  return {field: alan, values: degerler, tutar: tutar / 100};
}

// Saf hesap: eski usulle "Ödendi" işaretlenmiş ayı (tutar + tarih var, tahsilat hareketi yok)
// tek bir tekil kimlikli harekete çevirir. Tutar ve tarih DEĞİŞMEZ; yalnız fatura taslağının
// bağlanabileceği tekil kayıt oluşur. Beklenen tutar ve tarih ekranda gösterilenle aynı olmalı.
export function eskiKaydiCevirUygula(veri, {kalemId, tutarKurus, tarih}, id, email, now = new Date()) {
  if (!ID_RE.test(id)) throw Error('Tahsilat kimliği geçersiz.');
  const r = odemePlani(veri, now).satirlar.find(x => x.id === kalemId);
  if (!r) throw Error('Ödeme kalemi bulunamadı.');
  if (r.record.hareketler?.length) throw Error('Bu ayda zaten tahsilat hareketi var; dönüştürme gerekmez.');
  const odenen = kurus(r.odenen), t = r.record.odemeTarihi || '';
  if (!(odenen > 0)) throw Error('Bu ayda ödenmiş tutar yok.');
  if (odenen !== tutarKurus || t !== tarih) throw Error('Ödeme kaydı siz bakarken değişti. Pencereyi kapatıp yeniden açın.');
  if (!gecerliTarih(t, now)) throw Error('Eski kaydın ödeme tarihi geçersiz; önce tarihi düzeltin.');
  const [alan, anahtar] = alanVeAnahtar(kalemId);
  const degerler = structuredClone(veri[alan] || (alan === 'digerOdemeler' ? veri.aidatAyarlari?.digerOdemeler : {}) || {});
  const yontem = TAHSILAT_YONTEMLERI[r.record.odemeYontemi || r.record.yontem] ? (r.record.odemeYontemi || r.record.yontem) : 'diger';
  degerler[anahtar] = {...r.record, hareketler: [{id, tutar: odenen / 100, tarih: t, yontem, kaynak: 'muhasebe', donusum: true,
    not: 'Eski kayıttan tahsilat hareketine dönüştürüldü (tutar ve tarih değişmedi)', giren: email, zaman: now.toISOString()}]};
  return {field: alan, values: degerler, hareketId: id, tutar: odenen / 100, tarih: t};
}

function belgeYolu(ogrenciId, donem) {
  if (typeof ogrenciId !== 'string' || !ogrenciId || ogrenciId.includes('/')) throw Error('Öğrenci kimliği geçersiz.');
  if (!gecerliDonem(donem)) throw Error('Dönem geçersiz.');
  return ['ogrenciler', ogrenciId, 'donemler', donem];
}

// Firestore: tek işlemde dönem belgesi + denetim kaydı. planImza, pencerede
// gösterilen satırın imzası; arada kayıt değiştiyse işlem reddedilir.
export async function muhasebeTahsilatiKaydet({fb, db, email}, {ogrenciId, donem, kalemId, tutar, tarih, yontem, not = '', planImza}) {
  const yol = belgeYolu(ogrenciId, donem), id = yeniTahsilatKimligi();
  return fb.runTransaction(db, async tx => {
    const dr = fb.doc(db, ...yol), ds = await tx.get(dr);
    if (!ds.exists()) throw Error('Öğrencinin dönem ödeme planı bulunamadı.');
    const once = odemePlani(ds.data()).satirlar.find(r => r.id === kalemId);
    if (planImza && planSatiriImzasi(once) !== planImza) throw Error('Bu kalem siz bakarken değişti. Pencereyi kapatıp sayfayı yenileyin.');
    const ar = fb.doc(db, 'odemeler', 'muhasebe_' + id);
    if ((await tx.get(ar)).exists()) throw Error('Tahsilat kimliği çakıştı; tekrar deneyin.');
    const u = muhasebeTahsilatUygula(ds.data(), {kalemId, tutar, tarih, yontem, not}, id, email);
    tx.update(dr, {[u.field]: u.values});
    tx.set(ar, {tur: 'muhasebe_tahsilati', kaynak: 'odemeler_ekrani', hareketId: id, ogrenciId, donem, kalem: kalemId, tutar: Number(tutar), odemeTarihi: tarih, yontem, not: String(not || '').trim(), giren: email, olusturuldu: fb.serverTimestamp()});
    return {hareketId: id, satir: u.satir};
  });
}

export async function muhasebeTahsilatiGeriAl({fb, db, email}, {ogrenciId, donem, kalemId, hareketId, neden, tarih}) {
  const yol = belgeYolu(ogrenciId, donem);
  return fb.runTransaction(db, async tx => {
    const dr = fb.doc(db, ...yol), ds = await tx.get(dr);
    if (!ds.exists()) throw Error('Dönem kaydı bulunamadı.');
    const ar = fb.doc(db, 'odemeler', 'muhasebe_' + hareketId), as = await tx.get(ar);
    if (!as.exists() || as.data().ogrenciId !== ogrenciId || as.data().donem !== donem || as.data().kalem !== kalemId || as.data().geriAlindi) throw Error('Tahsilatın denetim kaydı bulunamadı ya da daha önce geri alınmış.');
    const u = muhasebeTahsilatTersUygula(ds.data(), {kalemId, hareketId, neden, tarih}, email);
    tx.update(dr, {[u.field]: u.values});
    tx.update(ar, {geriAlindi: true, geriAlan: email, geriAlmaNedeni: neden.trim(), geriAlmaTarihi: tarih, geriAlmaZamani: fb.serverTimestamp()});
    return u;
  });
}

// Firestore: eski kaydı tek işlemde harekete çevirir + denetim kaydı (geri alma aynı yoldan).
export async function eskiKaydiHareketeCevir({fb, db, email}, {ogrenciId, donem, kalemId, tutarKurus, tarih}) {
  const yol = belgeYolu(ogrenciId, donem), id = yeniTahsilatKimligi();
  return fb.runTransaction(db, async tx => {
    const dr = fb.doc(db, ...yol), ds = await tx.get(dr);
    if (!ds.exists()) throw Error('Öğrencinin dönem ödeme planı bulunamadı.');
    const ar = fb.doc(db, 'odemeler', 'muhasebe_' + id);
    if ((await tx.get(ar)).exists()) throw Error('Tahsilat kimliği çakıştı; tekrar deneyin.');
    const u = eskiKaydiCevirUygula(ds.data(), {kalemId, tutarKurus, tarih}, id, email);
    tx.update(dr, {[u.field]: u.values});
    tx.set(ar, {tur: 'muhasebe_tahsilati', kaynak: 'eski_kayit_donusumu', hareketId: id, ogrenciId, donem, kalem: kalemId, tutar: u.tutar, odemeTarihi: u.tarih, yontem: 'diger', not: 'Eski kayıttan dönüştürüldü', giren: email, olusturuldu: fb.serverTimestamp()});
    return {hareketId: id};
  });
}

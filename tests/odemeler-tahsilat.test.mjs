import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {odemePlani} from '../js/finans/core.js';
import {planSatiriImzasi} from '../js/finans/payment-actions.js';
import {
  muhasebeTahsilatUygula,muhasebeTahsilatTersUygula,muhasebeTahsilatiKaydet,muhasebeTahsilatiGeriAl,kalemTipi,yeniTahsilatKimligi
} from '../js/finans/odemeler/tahsilat.js';

const now = new Date('2026-12-07T10:00:00+03:00');
const ayar = {baslangicAyi: '2026-09', taksitSayisi: 10, aylikAidat: 37000, onOdeme: 20000, digerUcretler: {egitimMateryali: 6500}};
const veri = () => ({durum: 'aktif', aidatAyarlari: structuredClone(ayar), aylikOdemeler: {
  '2026-10': {odenenTutar: 20000, hareketler: [{id: 'b1', tutar: 20000, tarih: '2026-10-04', yontem: 'havale'}]},
  '2026-09': {odenenTutar: 37000}
}, digerOdemeler: {}});
const satir = (v, id) => odemePlani(v, now).satirlar.find(r => r.id === id);
const ID = 'muh_abcdef0123456789aa';

test('kalem tipi: plan kimliğinden bildirim kalemine', () => {
  assert.equal(kalemTipi('2026-11'), 'aidat-2026-11');
  assert.equal(kalemTipi('__onOdeme'), 'onOdeme');
  assert.equal(kalemTipi('diger-egitimMateryali'), 'diger-egitimMateryali');
  assert.match(yeniTahsilatKimligi(), /^muh_[0-9a-f]{20}$/);
});

test('ödenmemiş ay: tamamı girilince ödendi olur, hareket muhasebe kaynaklı', () => {
  const u = muhasebeTahsilatUygula(veri(), {kalemId: '2026-11', tutar: 37000, tarih: '2026-12-05', yontem: 'havale', not: 'dekont 123'}, ID, 'muhasebe@okul.com', now);
  assert.equal(u.field, 'aylikOdemeler');
  const k = u.values['2026-11'];
  assert.equal(k.odenenTutar, 37000); assert.equal(k.odendi, true);
  assert.deepEqual(k.hareketler.map(h => [h.id, h.tutar, h.kaynak, h.giren, h.not]), [[ID, 37000, 'muhasebe', 'muhasebe@okul.com', 'dekont 123']]);
  assert.equal(u.satir.kalan, 0);
  assert.equal(u.values['2026-10'].odenenTutar, 20000, 'diğer aylar değişmez');
});

test('kısmi ödeme: kalan girilerek tamamlanır; eksik girilirse kısmi kalır', () => {
  const tam = muhasebeTahsilatUygula(veri(), {kalemId: '2026-10', tutar: 17000, tarih: '2026-12-07', yontem: 'nakit'}, ID, 'm@o.com', now);
  assert.equal(tam.values['2026-10'].odendi, true);
  assert.deepEqual(tam.values['2026-10'].hareketler.map(h => h.tutar), [20000, 17000]);
  const yarim = muhasebeTahsilatUygula(veri(), {kalemId: '2026-10', tutar: 7000, tarih: '2026-12-07', yontem: 'kart'}, ID, 'm@o.com', now);
  assert.equal(yarim.values['2026-10'].odendi, false); assert.equal(yarim.satir.kalan, 10000);
});

test('elle girilmiş kısmi tutar devreden hareket olarak korunur', () => {
  const v = veri(); v.aylikOdemeler['2026-11'] = {odenenTutar: 10000};
  const u = muhasebeTahsilatUygula(v, {kalemId: '2026-11', tutar: 27000, tarih: '2026-12-07', yontem: 'havale'}, ID, 'm@o.com', now);
  assert.deepEqual(u.values['2026-11'].hareketler.map(h => [h.id, h.tutar]), [['devir', 10000], [ID, 27000]]);
  assert.equal(u.values['2026-11'].odendi, true);
});

test('ek kalem ve peşinat', () => {
  const ek = muhasebeTahsilatUygula(veri(), {kalemId: 'diger-egitimMateryali', tutar: 6500, tarih: '2026-12-07', yontem: 'havale'}, ID, 'm@o.com', now);
  assert.equal(ek.field, 'digerOdemeler'); assert.equal(ek.values.egitimMateryali.odenenTutar, 6500);
  const pes = muhasebeTahsilatUygula(veri(), {kalemId: '__onOdeme', tutar: 20000, tarih: '2026-12-07', yontem: 'havale'}, ID, 'm@o.com', now);
  assert.equal(pes.values.__onOdeme.odendi, true);
});

test('reddedilenler: fazla tutar, ileri tarih, yöntem yok, ödenmiş kalem, hareket uyuşmazlığı', () => {
  const g = (o, v = veri()) => () => muhasebeTahsilatUygula(v, {kalemId: '2026-11', tutar: 37000, tarih: '2026-12-07', yontem: 'havale', ...o}, ID, 'm@o.com', now);
  assert.throws(g({tutar: 37001}), /aşıyor/);
  assert.throws(g({tutar: 0}), /sıfırdan büyük/);
  assert.throws(g({tarih: '2026-12-08'}), /tarih/);
  assert.throws(g({yontem: 'bitcoin'}), /yöntemini/);
  assert.throws(g({kalemId: '2026-09'}), /aşıyor/, 'ödenmiş kalemde kalan 0');
  const bozuk = veri(); bozuk.aylikOdemeler['2026-10'].odenenTutar = 25000;
  assert.throws(g({kalemId: '2026-10', tutar: 1000}, bozuk), /mutabakat/);
  assert.throws(() => muhasebeTahsilatUygula(veri(), {kalemId: '2026-11', tutar: 1, tarih: '2026-12-07', yontem: 'havale'}, 'kotu-id', 'm', now), /kimliği/);
});

test('geri alma: ters kayıt eklenir, hareket silinmez; ikinci kez ve veli tahsilatı geri alınamaz', () => {
  const v = veri(); const u = muhasebeTahsilatUygula(v, {kalemId: '2026-11', tutar: 37000, tarih: '2026-12-05', yontem: 'havale'}, ID, 'm@o.com', now);
  v.aylikOdemeler = u.values;
  const t = muhasebeTahsilatTersUygula(v, {kalemId: '2026-11', hareketId: ID, neden: 'yanlış öğrenci', tarih: '2026-12-07'}, 'm@o.com', now);
  const k = t.values['2026-11'];
  assert.equal(k.odenenTutar, 0); assert.equal(k.odendi, false);
  assert.deepEqual(k.hareketler.map(h => [h.id, h.tutar, h.tersKayitId || '']), [[ID, 37000, ''], ['ters_' + ID, -37000, ID]]);
  v.aylikOdemeler = t.values;
  assert.throws(() => muhasebeTahsilatTersUygula(v, {kalemId: '2026-11', hareketId: ID, neden: 'tekrar deneme', tarih: '2026-12-07'}, 'm', now), /daha önce/);
  assert.throws(() => muhasebeTahsilatTersUygula(veri(), {kalemId: '2026-10', hareketId: 'muh_bbbbbbbbbbbbbbbb', neden: 'olmayan kayıt', tarih: '2026-12-07'}, 'm', now), /Yalnız Ödemeler/);
  assert.throws(() => muhasebeTahsilatTersUygula(v, {kalemId: '2026-11', hareketId: ID, neden: 'kısa', tarih: '2026-12-07'}, 'm', now), /5 karakter/);
});

// Bellek içi Firestore: işlem içindeki okumalar ve yazımlar
function sahteFb(baslangic) {
  const store = new Map(Object.entries(baslangic).map(([k, v]) => [k, structuredClone(v)]));
  const fb = {
    doc: (db, ...s) => ({path: s.join('/')}),
    serverTimestamp: () => 'ZAMAN',
    async runTransaction(db, fn) {
      const yazim = [];
      const tx = {
        async get(r) { const v = store.get(r.path); return {exists: () => v !== undefined, data: () => structuredClone(v)}; },
        update(r, p) { yazim.push(() => store.set(r.path, {...store.get(r.path), ...structuredClone(p)})); },
        set(r, v) { yazim.push(() => store.set(r.path, structuredClone(v))); }
      };
      const sonuc = await fn(tx); yazim.forEach(f => f()); return sonuc;
    }
  };
  return {fb, store};
}

test('kaydet ve geri al işlemleri: dönem belgesi + denetim kaydı birlikte yazılır, imza değiştiyse reddedilir', async () => {
  const yol = 'ogrenciler/ada/donemler/2026-2027';
  const {fb, store} = sahteFb({[yol]: veri()});
  const ctx = {fb, db: {}, email: 'muhasebe@okul.com'};
  const imza = planSatiriImzasi(satir(veri(), '2026-11'));
  await assert.rejects(muhasebeTahsilatiKaydet(ctx, {ogrenciId: 'ada', donem: '2026-2027', kalemId: '2026-11', tutar: 37000, tarih: '2026-12-05', yontem: 'havale', planImza: 'eski'}), /değişti/);
  const r = await muhasebeTahsilatiKaydet(ctx, {ogrenciId: 'ada', donem: '2026-2027', kalemId: '2026-11', tutar: 37000, tarih: '2026-12-05', yontem: 'havale', planImza: imza});
  assert.equal(store.get(yol).aylikOdemeler['2026-11'].odendi, true);
  const denetim = store.get('odemeler/muhasebe_' + r.hareketId);
  assert.equal(denetim.tur, 'muhasebe_tahsilati'); assert.equal(denetim.tutar, 37000); assert.equal(denetim.giren, 'muhasebe@okul.com'); assert.equal(denetim.kalem, '2026-11');
  await assert.rejects(muhasebeTahsilatiKaydet(ctx, {ogrenciId: 'ada/x', donem: '2026-2027', kalemId: '2026-11', tutar: 1, tarih: '2026-12-05', yontem: 'havale'}), /Öğrenci/);
  await muhasebeTahsilatiGeriAl(ctx, {ogrenciId: 'ada', donem: '2026-2027', kalemId: '2026-11', hareketId: r.hareketId, neden: 'yanlış öğrenci', tarih: '2026-12-07'});
  assert.equal(store.get(yol).aylikOdemeler['2026-11'].odenenTutar, 0);
  assert.equal(store.get('odemeler/muhasebe_' + r.hareketId).geriAlindi, true);
  await assert.rejects(muhasebeTahsilatiGeriAl(ctx, {ogrenciId: 'ada', donem: '2026-2027', kalemId: '2026-11', hareketId: r.hareketId, neden: 'yanlış öğrenci', tarih: '2026-12-07'}), /geri alınmış/);
});

test('sayfa: yazım yalnız tahsilat.js üzerinden; tam sayfa düğmesi var', () => {
  const sayfa = readFileSync(new URL('../js/finans/odemeler/sayfa.js', import.meta.url), 'utf8');
  assert.match(sayfa, /muhasebeTahsilatiKaydet/); assert.match(sayfa, /⛶ Tam Sayfa Yap/); assert.match(sayfa, /Evet, kaydet/);
});

test('tutar girişi: binlik nokta ve ondalık virgül', async () => {
  const {tlCoz} = await import('../js/finans/odemeler/sayfa.js?v=2');
  assert.equal(tlCoz('9.000'), 9000); assert.equal(tlCoz('37.000,50'), 37000.5); assert.equal(tlCoz('37000'), 37000);
  assert.equal(tlCoz('1.234.567'), 1234567); assert.equal(tlCoz('37000,5'), 37000.5); assert.equal(tlCoz('37000.50'), 37000.5);
  assert.equal(tlCoz('₺ 17.000'), 17000); assert.ok(Number.isNaN(tlCoz('abc'))); assert.ok(Number.isNaN(tlCoz('')));
});

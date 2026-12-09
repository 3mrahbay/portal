import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {odemePlani,pesinBilgisi,pesinNetTutar,yillikAidatNet,planTuru,kartOzeti} from '../js/finans/core.js';
import {ogrenciKaydi,planSatirlari} from '../js/finans/data.js';
import {odemeMatrisi,sutunlar,aySatirlari,sayilmaz} from '../js/finans/odemeler/cekirdek.js';
import {muhasebeTahsilatUygula} from '../js/finans/odemeler/tahsilat.js';
import {planGruplari} from '../js/finans/payment-plan.js';

const now = new Date('2026-12-07T10:00:00+03:00');
const temel = {aylikAidat: 30000, taksitSayisi: 10, gercekAySayisi: 10, baslangicAyi: '2026-09', indirimOrani: 0, digerUcretler: {egitimMateryali: 5000}};
const ids = p => p.satirlar.map(r => r.id);

test('peşin bilgisi: tür, öğrenciye göre oran (varsayılan %10), eski kayıt', () => {
  assert.deepEqual(pesinBilgisi({}), {tur: '', oran: 0, kismiTutar: 0});
  assert.deepEqual(pesinBilgisi({pesinOdeme: true, pesinOdemeIndirim: 10}), {tur: 'tam', oran: 10, kismiTutar: 0});
  assert.equal(pesinBilgisi({pesinOdeme: true}).oran, 10, 'oran yoksa %10');
  assert.equal(pesinBilgisi({pesinTuru: 'tam', pesinIndirimOrani: 7.5}).oran, 7.5);
  assert.equal(pesinBilgisi({pesinTuru: 'tam', pesinIndirimOrani: 0}).oran, 0, '%0 da geçerli');
  assert.deepEqual(pesinBilgisi({pesinTuru: 'kismi', pesinIndirimOrani: 12, kismiPesinTutar: 200000}), {tur: 'kismi', oran: 12, kismiTutar: 200000});
});

test('tam peşin: tek peşin kalemi, ay ve peşinat yok; peşin işareti tek başına ödeme sayılmaz', () => {
  const a = {...temel, pesinOdeme: true, pesinOdemeIndirim: 10, onOdeme: 30000, toplamAidatBeklenen: 270000};
  const p = odemePlani({aidatAyarlari: a, aylikOdemeler: {}}, now);
  assert.deepEqual(ids(p), ['__pesin', 'diger-egitimMateryali']);
  const r = p.satirlar[0];
  assert.equal(r.ad, 'Peşin ödeme (yıllık)'); assert.equal(r.beklenen, 270000); assert.equal(r.odenen, 0); assert.equal(r.durum, 'bekliyor');
  assert.equal(r.gecikmis, false, 'peşin tarihi yoksa gecikmiş sayılmaz');
  assert.equal(planTuru(a), 'pesin');
  // toplamAidatBeklenen yoksa hesaplanır: 30.000 × 10 × (1−%5) × (1−%10)
  assert.equal(pesinNetTutar({...temel, indirimOrani: 5, pesinOdeme: true}), 256500);
  // Tahsilat kaydı girilince ödendi / kısmi olur
  const kayitli = odemePlani({aidatAyarlari: a, aylikOdemeler: {__pesin: {odenenTutar: 100000, hareketler: [{id: 'h', tutar: 100000, tarih: '2026-09-01'}]}}}, now);
  assert.equal(kayitli.satirlar[0].kalan, 170000); assert.equal(kayitli.satirlar[0].durum, 'kismi');
  // Peşin öğrencinin aylara girilmiş eski tahsilatı gizlenmez
  const eski = odemePlani({aidatAyarlari: a, aylikOdemeler: {'2026-09': {odenenTutar: 30000}}}, now);
  assert.deepEqual(ids(eski), ['__pesin', '2026-09', 'diger-egitimMateryali']);
  assert.equal(eski.satirlar[1].fazla, 30000);
  // Veli kartı: aylık değil peşin tutarı bekleniyor
  const k = kartOzeti({aidatAyarlari: {...a, digerUcretler: {}}, aylikOdemeler: {}}, now);
  assert.equal(k.secilen.id, '__pesin'); assert.equal(k.secilen.kalan, 270000);
});

test('kısmi peşin: indirim tüm yıllık tutara; peşin ayları sırayla kapatır, kalan belirlenen ayda tek seferde', () => {
  const a = {...temel, pesinTuru: 'kismi', pesinIndirimOrani: 10, kismiPesinTutar: 200000};
  assert.equal(yillikAidatNet(a), 270000);
  const p = odemePlani({aidatAyarlari: a, aylikOdemeler: {'2026-09': {beklenenTutar: 16000}}}, now);
  const aylar = p.satirlar.filter(r => /^\d{4}-\d{2}$/.test(r.id));
  assert.equal(p.satirlar[0].id, '__pesin'); assert.equal(p.satirlar[0].beklenen, 200000);
  assert.equal(aylar.length, 10); assert.equal(aylar[0].beklenen, 0, 'kısmi peşinde elle girilen aylık tutar kullanılmaz');
  assert.equal(aylar.reduce((t, r) => t + r.beklenen, 0), 70000, 'aylar toplamı = 270.000 − 200.000');
  assert.deepEqual(aylar.map(r => r.durum).filter((d, i) => i !== 7), [...Array(7).fill('pesinKapsar'), 'kalanKapsar', 'kalanKapsar']);
  assert.equal(aylar[7].id, '2027-04'); assert.equal(aylar[7].beklenen, 70000); assert.equal(aylar[7].kalanOdeme, true);
  assert.equal(p.kismi.pesinAySayisi, 7); assert.equal(p.kismi.ay, '2027-04');
  assert.equal(planTuru(a), 'kismi_pesin');
});

test('plan türü: önödemeli / eşit taksit', () => {
  assert.equal(planTuru({hesapTuru: 'cift_donem', onOdeme: 30000}), 'onodemeli');
  assert.equal(planTuru({onOdeme: 30000}), 'onodemeli', 'eski kayıt: peşinat varsa önödemeli');
  assert.equal(planTuru({hesapTuru: 'esit'}), 'esit');
  assert.equal(planTuru({}), 'esit');
});

function ogr(id, ad, ayar, aylik = {}) {
  return ogrenciKaydi(id, {ogrenciAdSoyad: ad}, {durum: 'aktif', kayit: {sinif: 'Lavanta'}, aidatAyarlari: ayar, aylikOdemeler: aylik, digerOdemeler: {}});
}
function veri(list) { for (const o of list) o.plan = odemePlani(o.veri, now); return {ogrenciler: list, ...planSatirlari(list, '2026-2027'), bildirimler: []}; }

test('Ödemeler tablosu: peşin sütunu, peşine dahil aylar, peşinatsız planda "Yok", plan rozeti', () => {
  const d = veri([
    ogr('pes', 'Peşin Çocuk', {...temel, pesinOdeme: true, toplamAidatBeklenen: 270000}),
    ogr('kis', 'Kısmi Çocuk', {...temel, pesinTuru: 'kismi', pesinIndirimOrani: 10, kismiPesinTutar: 200000}),
    ogr('onm', 'Önödemeli Çocuk', {...temel, hesapTuru: 'cift_donem', onOdeme: 30000, iDonemAylik: 33000, iiDonemAylik: 21000}),
    ogr('esi', 'Eşit Çocuk', {...temel, hesapTuru: 'esit'})
  ]);
  const k = sutunlar(d.satirlar);
  assert.deepEqual(k.slice(0, 3).map(x => [x.id, x.etiket, x.tur]), [['__pesin', 'Peşin', 'pesin'], ['__onOdeme', 'Peşinat', 'pesinat'], ['2026-09', 'Eyl 26', 'ay']]);
  const m = odemeMatrisi(d, {now});
  const by = Object.fromEntries(m.ogrenciler.map(o => [o.id, o]));
  assert.deepEqual([by.pes.plan, by.kis.plan, by.onm.plan, by.esi.plan], ['pesin', 'kismi_pesin', 'onodemeli', 'esit']);
  assert.equal(by.pes.planAdi, 'Peşin'); assert.equal(by.pes.pesinOrani, 10);
  assert.equal(by.pes.hucreler.__pesin.durum, 'bekliyor');
  assert.equal(by.pes.hucreler['2026-11'].durum, 'pesinKapsar');
  assert.equal(by.pes.hucreler.__onOdeme.durum, 'yok');
  assert.equal(by.esi.hucreler.__onOdeme.durum, 'yok'); assert.match(by.esi.hucreler.__onOdeme.neden, /Eşit taksit/);
  assert.equal(by.onm.hucreler.__onOdeme.durum, 'bekliyor', 'önödemelide peşinat gerçek kalem');
  assert.equal(by.kis.hucreler['2026-11'].durum, 'pesinKapsar'); assert.equal(by.kis.hucreler['2027-04'].beklenen, 70000);
  assert.equal(by.esi.hucreler.__pesin.durum, 'bos');
  assert.equal(by.pes.geciken, 0, 'peşin öğrenci gecikmiş görünmez');
  assert.ok(sayilmaz(by.pes.hucreler['2026-11']) && sayilmaz(by.esi.hucreler.__onOdeme));
  // Aylara göre: peşin satırı ayrı; peşine dahil hücreler ay sayılarına girmez
  const s = aySatirlari(m, [], now);
  assert.equal(s[0].id, 'pesin'); assert.equal(s[0].cocuk, 2);
  assert.equal(s.find(x => x.id === '2026-11').cocuk, 2, 'kısmi peşinlinin Kasımı peşine dahil, sayılmaz');
});

test('peşin kalemine tahsilat girilebilir (kayıt yoksa ödendi varsayılır, girilmişse kalan tamamlanır)', () => {
  const a = {...temel, pesinTuru: 'kismi', pesinIndirimOrani: 10, kismiPesinTutar: 200000};
  const u = muhasebeTahsilatUygula({aidatAyarlari: a, aylikOdemeler: {__pesin: {odenenTutar: 150000, hareketler: [{id: 'h1', tutar: 150000, tarih: '2026-09-02'}]}}}, {kalemId: '__pesin', tutar: 50000, tarih: '2026-12-07', yontem: 'havale'}, 'muh_abcdef0123456789aa', 'm@o.com', now);
  assert.equal(u.field, 'aylikOdemeler'); assert.equal(u.values.__pesin.odendi, true); assert.equal(u.satir.kalan, 0);
});

test('ödeme planı penceresi peşin grubunu ayrı gösterir', () => {
  const p = odemePlani({aidatAyarlari: {...temel, pesinOdeme: true, toplamAidatBeklenen: 270000}}, now);
  assert.deepEqual(planGruplari(p).map(([ad, r]) => [ad, r.length]), [['Peşin ödeme', 1], ['Diğer ödemeler', 1]]);
});

test('aidat ekranı: peşin türü, oran ve kısmi tutar kaydedilir; kısmi doğrulanır', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const id of ['ayarPesinIndirim', 'ayarKismiPesinTutar', 'pesinDetay', 'kismiPesinAlan']) assert.match(html, new RegExp(`id="${id}"`));
  assert.match(html, /name="ayarPesinTuru" value="kismi"/);
  assert.match(html, /pesinOdeme: pesinAyar\.tur === "tam",/);
  assert.match(html, /pesinTuru: pesinAyar\.tur,/);
  assert.match(html, /kismiPesinTutar: pesinAyar\.tur === "kismi"/);
  assert.match(html, /Kısmi peşin tutarı 0'dan büyük/);
  assert.doesNotMatch(html, /aidatNet \* 0\.10/, 'sabit %10 kalmadı');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ogrenciKaydi,planSatirlari} from '../js/finans/data.js';
import {
  odemeDurumu,odemeMatrisi,sutunlar,suzgecUygun,aySatirlari,faturaIsKuyrugu,sonHatirlatmaHaritasi,
  hatirlatmaAdaylari,faturaSonGunu,odemeYetkili,kalemEtiketi
} from '../js/finans/odemeler/cekirdek.js';

const now = new Date('2026-12-07T10:00:00+03:00');
const donem = '2026-2027';
const ayar = {baslangicAyi: '2026-09', taksitSayisi: 10, aylikAidat: 30000, onOdeme: 10000, digerUcretler: {egitimMateryali: 5000, okulKiyafeti: 4000}};
function ogrenci(id, ad, sinif, aylik = {}, diger = {}) {
  const v = {durum: 'aktif', kayit: {sinif}, aidatAyarlari: structuredClone(ayar), aylikOdemeler: aylik, digerOdemeler: diger, anne: {adSoyad: 'Anne ' + ad, eposta: id + '@ornek.com'}};
  return ogrenciKaydi(id, {ogrenciAdSoyad: ad}, v);
}
// Plan satırları "bugün"e göre hesaplanmalı (gecikme durumu)
function veri(ogrenciler, bildirimler = []) {
  for (const o of ogrenciler) o.plan = (awaitPlan(o));
  const {satirlar, gelirler} = planSatirlari(ogrenciler, donem);
  return {ogrenciler, satirlar, gelirler, bildirimler, giderler: [], mutabakatlar: [], donem};
}
import {odemePlani} from '../js/finans/core.js';
const awaitPlan = o => odemePlani(o.veri, now);
const hareket = (id, tutar, tarih) => ({id, tutar, tarih, yontem: 'havale'});

const ada = ogrenci('ada', 'Ada Yılmaz', 'Lavanta', {
  __onOdeme: {odenenTutar: 10000, odendi: true},
  '2026-09': {odenenTutar: 30000, hareketler: [hareket('h9', 30000, '2026-09-05')]},
  '2026-10': {odenenTutar: 30000, hareketler: [hareket('h10', 30000, '2026-10-04')]},
  '2026-11': {odenenTutar: 12000, hareketler: [hareket('h11', 12000, '2026-11-06')]}
}, {egitimMateryali: {odenenTutar: 5000, hareketler: [hareket('k1', 5000, '2026-09-10')]}});
const bora = ogrenci('bora', 'Bora Kaya', 'Mimoza', {
  '2026-09': {odenenTutar: 35000, hareketler: [hareket('b9', 35000, '2026-09-03')]},
  '2026-10': {odenenTutar: 30000, odendi: true}
});
const cem = ogrenci('cem', 'Cem Aydın', 'Yasemin');
const data = () => veri([ada, bora, cem], [{id: 'n1', ogrenciId: 'cem', donem, kalemTipi: 'aidat-2026-10', tutar: 30000, durum: 'bekliyor'}]);

test('ödeme durumu: ödendi, fazla, kısmi, gecikti, bekliyor, vadesi gelmedi, boş', () => {
  const s = (id, beklenen, odenen, ek = {}) => ({id, beklenen, odenen, kalan: Math.max(0, beklenen - odenen), gecikmis: false, vade: '', ...ek});
  assert.equal(odemeDurumu(s('2026-10', 300, 300), now), 'odendi');
  assert.equal(odemeDurumu(s('2026-10', 300, 350), now), 'fazla');
  assert.equal(odemeDurumu(s('2026-11', 300, 100), now), 'kismi');
  assert.equal(odemeDurumu(s('2026-10', 300, 100, {gecikmis: true}), now), 'gecikti');
  assert.equal(odemeDurumu(s('2026-12', 300, 0), now), 'bekliyor');
  assert.equal(odemeDurumu(s('2027-01', 300, 0), now), 'gelecek');
  assert.equal(odemeDurumu(s('diger-okulKiyafeti', 40, 0), now), 'bekliyor');
  assert.equal(odemeDurumu(s('2026-10', 0, 0), now), 'bos');
  assert.equal(odemeDurumu(s('2026-10', 0, 50), now), 'fazla');
});

test('sütunlar: peşinat, aylar sıralı, ek kalemler adla', () => {
  const k = sutunlar(data().satirlar);
  assert.equal(k[0].id, '__onOdeme'); assert.equal(k[0].etiket, 'Peşinat');
  assert.deepEqual(k.filter(x => x.tur === 'ay').map(x => x.id).slice(0, 3), ['2026-09', '2026-10', '2026-11']);
  assert.deepEqual(k.filter(x => x.tur === 'ek').map(x => x.etiket), ['Kırtasiye', 'Okul kıyafeti']);
  assert.equal(kalemEtiketi('diger-servis1'), 'Servis · I. dönem');
});

test('matris: çocuk toplamları, eksik/fazla, bildirim ve elle girilen tutar', () => {
  const m = odemeMatrisi(data(), {now});
  const a = m.ogrenciler.find(o => o.id === 'ada'), b = m.ogrenciler.find(o => o.id === 'bora'), c = m.ogrenciler.find(o => o.id === 'cem');
  assert.equal(a.hucreler['2026-11'].durum, 'kismi');
  assert.equal(a.hucreler['2026-11'].kalan, 18000);
  assert.equal(a.hucreler['2026-12'].durum, 'bekliyor');
  assert.equal(a.hucreler['2027-01'].durum, 'gelecek');
  assert.equal(b.hucreler['2026-09'].durum, 'fazla');
  assert.equal(b.hucreler['2026-09'].fazla, 5000);
  assert.equal(b.hucreler['2026-10'].elle, true, 'hareketsiz tutar elle girilmiş sayılır');
  assert.equal(b.hucreler['__onOdeme'].durum, 'bekliyor', 'peşinatın vadesi yoksa gecikmiş sayılmaz');
  assert.equal(c.hucreler['2026-10'].bildirim, 1);
  assert.equal(c.bildirim, true);
  assert.ok(c.geciken > 0 && c.gecikenKalemler.includes('Eyl 26'));
  assert.equal(m.ozet.ogrenci, 3);
  assert.equal(m.ozet.bildirim, 1);
  assert.equal(m.ozet.fazlaHucre, 1);
  assert.equal(m.ozet.elleHucre, 2, 'Ada peşinatı ve Bora Ekim');
  assert.ok(m.ozet.oran > 0 && m.ozet.oran < 100);
});

test('fatura göstergesi yalnız ödenmiş hücrede; en acil durum öne çıkar', () => {
  const faturaKayitlari = [
    {ogrenciId: 'ada', kalemId: '2026-09', hareketId: 'h9', durum: 'kesildi', oncelik: 1, no: 'ARV2026001'},
    {ogrenciId: 'ada', kalemId: '2026-10', hareketId: 'h10', durum: 'eksik', oncelik: 4, sonGun: '2026-11-07'},
    {ogrenciId: 'ada', kalemId: '2026-11', hareketId: 'h11', durum: 'gecikti', oncelik: 7, sonGun: '2026-12-07'},
    {ogrenciId: 'cem', kalemId: '2026-10', hareketId: 'x', durum: 'eksik', oncelik: 4}
  ];
  const m = odemeMatrisi(data(), {faturaKayitlari, now});
  const a = m.ogrenciler.find(o => o.id === 'ada');
  assert.equal(a.hucreler['2026-09'].fatura.grup, 'kesildi');
  assert.deepEqual(a.hucreler['2026-09'].fatura.no, ['ARV2026001']);
  assert.equal(a.hucreler['2026-10'].fatura.grup, 'bekliyor');
  assert.equal(a.hucreler['2026-11'].fatura.grup, 'gecikti');
  assert.equal(a.faturaAcik, 2);
  assert.equal(m.ogrenciler.find(o => o.id === 'cem').hucreler['2026-10'].fatura, null, 'ödenmemiş hücrede fatura göstergesi yok');
  assert.ok(suzgecUygun(a, 'fatura'));
  assert.equal(m.ozet.faturaGeciken, 1);
});

test('süzgeçler', () => {
  const m = odemeMatrisi(data(), {now});
  const id = s => m.ogrenciler.filter(o => suzgecUygun(o, s)).map(o => o.id);
  assert.deepEqual(id('fazla'), ['bora']);
  assert.deepEqual(id('bildirim'), ['cem']);
  assert.deepEqual(id('kismi'), ['ada']);
  assert.ok(id('gecikti').includes('cem'));
  assert.deepEqual(id('elle').sort(), ['ada', 'bora']);
});

test('aylara göre: tahsilat oranı ve fatura akışı, son gün hizmet ayını izleyen ayın 7si', () => {
  assert.equal(faturaSonGunu('2026-11'), '2026-12-07');
  assert.equal(faturaSonGunu('2026-12'), '2027-01-07');
  const faturaKayitlari = [
    {ogrenciId: 'ada', kalemId: '2026-09', durum: 'kesildi'}, {ogrenciId: 'bora', kalemId: '2026-09', durum: 'hazir'},
    {ogrenciId: 'ada', kalemId: '2026-11', durum: 'eksik'}, {ogrenciId: 'ada', kalemId: 'diger-egitimMateryali', durum: 'gecikti'}
  ];
  const m = odemeMatrisi(data(), {faturaKayitlari, now});
  const s = aySatirlari(m, faturaKayitlari, now);
  const eyl = s.find(x => x.id === '2026-09'), kas = s.find(x => x.id === '2026-11'), ek = s.find(x => x.id === 'ek');
  assert.equal(eyl.kesildi, 1); assert.equal(eyl.hazirlaniyor, 1);
  assert.equal(eyl.odenen, 60000, 'fazla ödeme oranı şişirmez');
  assert.equal(eyl.oran, 67);
  assert.equal(kas.faturaBekliyor, 1); assert.equal(kas.kalanGun, 0);
  assert.equal(ek.faturaGecikti, 1); assert.equal(ek.sonGun, '');
  assert.equal(s.find(x => x.id === '2027-03').gelecek, true);
});

test('fatura iş kuyruğu: gecikmiş önce, yaklaşan son gün işaretlenir', () => {
  const k = faturaIsKuyrugu([
    {durum: 'gecikti'}, {durum: 'eksik', sonGun: '2026-12-08'}, {durum: 'eksik', sonGun: '2027-01-07'}, {durum: 'hazir'}, {durum: 'kesildi'}, {durum: 'duzeltme'}
  ], now);
  assert.deepEqual(k.isler.map(i => i.kod), ['gecikti', 'kontrol', 'yaklasan', 'bekliyor', 'hazir']);
  assert.equal(k.isler.find(i => i.kod === 'yaklasan').sayi, 1);
  assert.equal(k.enYakinSonGun, '2026-12-08');
  assert.equal(k.toplamAcik, 4);
  assert.deepEqual(faturaIsKuyrugu([{durum: 'kesildi'}], now).isler, []);
});

test('hatırlatma: son gönderim, yakın zamanda hatırlatılan ve bildirimi bekleyen seçilmez', () => {
  const son = sonHatirlatmaHaritasi([
    {ogrenciId: 'bora', tur: 'hatirlatma', donem, gonderildiTarih: '2026-12-04T09:00:00Z'},
    {ogrenciId: 'bora', tur: 'hatirlatma', donem, gonderildiTarih: '2026-11-01T09:00:00Z'},
    {ogrenciId: 'ada', tur: 'hatirlatma', donem: '2025-2026', gonderildiTarih: '2026-06-01T09:00:00Z'},
    {ogrenciId: 'ada', tur: 'kayit', donem, gonderildiTarih: '2026-12-06T09:00:00Z'}
  ], donem);
  assert.deepEqual(son, {bora: '2026-12-04T09:00:00Z'});
  const deniz = ogrenci('deniz', 'Deniz Tan', 'Ay'), efe = ogrenci('efe', 'Efe Sarı', 'Ay');
  const d = veri([ada, cem, deniz, efe], [{id: 'n1', ogrenciId: 'cem', donem, kalemTipi: 'aidat-2026-10', tutar: 30000, durum: 'bekliyor'}]);
  const m = odemeMatrisi(d, {sonHatirlatmalar: {...son, deniz: '2026-12-04T09:00:00Z'}, now});
  const a = hatirlatmaAdaylari(m, {aralikGun: 7, now});
  const by = Object.fromEntries(a.map(x => [x.id, x]));
  assert.equal(by.deniz.secili, false); assert.match(by.deniz.neden, /3 gün önce/);
  assert.equal(by.cem.secili, false); assert.match(by.cem.neden, /bildirimi/);
  assert.equal(by.efe.secili, true); assert.equal(by.efe.neden, '');
  assert.equal(by.ada, undefined, 'Ada\'nın vadesi geçmiş borcu yok (Kasım kısmi, vadesi 15 Aralık)');
  assert.equal(hatirlatmaAdaylari(m, {aralikGun: 2, now}).find(x => x.id === 'deniz').secili, true);
});

test('yetki: yalnız kurucu müdür, müdür, muhasebe', () => {
  assert.ok(odemeYetkili({rol: 'muhasebe'})); assert.ok(odemeYetkili({rol: 'kurucu_mudur'})); assert.ok(odemeYetkili({isAdmin: true}));
  assert.equal(odemeYetkili({rol: 'ogretmen'}), false); assert.equal(odemeYetkili({rol: 'veli'}), false);
});

test('Portal bağlantısı: menü, sekme yetkisi ve sayfa ödeme tutarı yazmaz', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(html, /class="side-item"[^>]*data-modul="odemeler"/, 'Ödemeler Muhasebe içinde');
  assert.match(html, /odemeler:\s+\["kurucu_mudur", "mudur", "muhasebe"\]/);
  assert.match(html, /odemeler:\s+\{ tablar: \["odemeler"\]/);
  assert.match(html, /id="odemelerKok"/);
  assert.match(html, /m\.portalOdemeler\(el\)/);
  for (const f of ['sayfa.js', 'cekirdek.js']) {
    const src = readFileSync(new URL('../js/finans/odemeler/' + f, import.meta.url), 'utf8');
    assert.doesNotMatch(src, /\b(setDoc|updateDoc|addDoc|deleteDoc|writeBatch|runTransaction)\b/, f + ' doğrudan yazmamalı (yazım yalnız tahsilat.js)');
  }
});

test('telefon görünümü: her çocuk kart, boş kalem çizilmez, açık borç gösterilir', async () => {
  const {matrisHtml} = await import('../js/finans/odemeler/sayfa.js?v=5');
  const m = odemeMatrisi(data(), {now});
  const kart = matrisHtml(m, {kart: true}), tablo = matrisHtml(m);
  assert.equal((kart.match(/class="od-kart"/g) || []).length, 3);
  assert.doesNotMatch(kart, /<td|<table/);
  assert.match(kart, /data-ogr="bora" data-kalem="2026-09"/);
  assert.match(kart, /açık borç/);
  assert.match(tablo, /<table class="fm-tablo od-tablo">/);
  assert.equal((matrisHtml(m, {kart: true, suzgec: 'fazla'}).match(/class="od-kart"/g) || []).length, 1);
});

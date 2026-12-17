import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { odemePlani, kurus } from '../js/finans/core.js';
import { anlasmaOzeti, odemeGorunumu, ayAraligi } from '../js/finans/aidat-yeni-core.js';
import { tahsilatDagit, dagilimOzeti, topluTahsilatUygula, acikSatirlar } from '../js/finans/odemeler/toplu-tahsilat.js';

const NOW = new Date('2026-12-17T10:00:00Z');
const civan = () => ({
  aidatAyarlari: {
    aylikAidat: 35000, baslangicAyi: '2026-10', gercekAySayisi: 9, taksitSayisi: 9,
    pesinTuru: 'kismi', pesinIndirimOrani: 0, kismiPesinTutar: 98845, kismiKalanSekli: 'aylik',
    digerUcretler: { egitimMateryali: 36000, okulKiyafeti: 9555, ormanKiyafeti: 5600, servis1: 8600 }
  },
  aylikOdemeler: {}, digerOdemeler: {}
});
const IDS = n => Array.from({ length: n }, (_, i) => 'muh_' + String(i).padStart(12, 'a'));
const GRUP = 'grp_abcdef123456';

test('ay aralığı metni', () => {
  assert.equal(ayAraligi(['2026-10']), 'Ekim');
  assert.equal(ayAraligi(['2026-10', '2026-11']), 'Ekim ve Kasım');
  assert.equal(ayAraligi(['2026-10', '2026-11', '2026-12']), 'Ekim–Aralık');
});

test('anlaşma özeti: kısmi peşin, ortak plan ile aynı tutarlar', () => {
  const o = anlasmaOzeti(civan().aidatAyarlari, NOW);
  assert.equal(o.hazir, true);
  assert.equal(o.tur, 'kismi_pesin');
  assert.equal(o.digerToplam, 59755);
  assert.equal(o.egitimVeliden, 315000);
  assert.equal(o.genelToplam, 374755);
  const kalan = o.satirlar.find(s => s.etiket === 'Kalan eğitim');
  assert.equal(kalan.deger, '216.155 TL');
  assert.match(o.notlar[0], /Ekim ve Kasım aylarını kapatır, Aralık ayının 28\.845 TL'sini karşılar/);
  assert.match(o.notlar[0], /Kalan 216\.155 TL: Aralık'da 6\.155 TL, sonra Ocak–Haziran her ay 35\.000 TL/);
});

test('anlaşma özeti: ücretsiz öğrencide eğitim veliden istenmez, diğer ücretler kalır', () => {
  const a = { ...civan().aidatAyarlari, pesinTuru: '', ucretsizTuru: 'ucretsiz', digerUcretsiz: { okulKiyafeti: true } };
  const o = anlasmaOzeti(a, NOW);
  assert.equal(o.egitimVeliden, 0);
  assert.equal(o.digerToplam, 59755 - 9555);
  assert.match(o.notlar.join(' '), /Ücretsiz/);
  assert.equal(anlasmaOzeti({}, NOW).hazir, false);
});

test('tahsilat dağıtımı: önce seçili diğerler, sonra eğitim plan sırasıyla', () => {
  const plan = odemePlani(civan(), NOW);
  const d = tahsilatDagit(plan, { tutarKurus: kurus(150000), digerSecili: ['diger-egitimMateryali', 'diger-okulKiyafeti', 'diger-ormanKiyafeti'] });
  assert.deepEqual(d.map(x => [x.kalemId, x.tutarKurus / 100]), [
    ['diger-egitimMateryali', 36000], ['diger-okulKiyafeti', 9555], ['diger-ormanKiyafeti', 5600], ['__pesin', 98845]
  ]);
  const oz = dagilimOzeti(plan, d);
  assert.equal(oz.diger, 51155);
  assert.equal(oz.egitim, 98845);
  assert.deepEqual(oz.tam, ['Kısmi peşin ödeme']);
});

test('tahsilat dağıtımı: fazla tutar ve tek kalem sınırı reddedilir', () => {
  const plan = odemePlani(civan(), NOW);
  const toplam = acikSatirlar(plan).reduce((s, r) => s + kurus(r.kalan), 0);
  assert.throws(() => tahsilatDagit(plan, { tutarKurus: toplam + 1, digerSecili: plan.satirlar.map(r => r.id) }), /aşıyor/);
  assert.throws(() => tahsilatDagit(plan, { mod: 'tek', kalemId: 'diger-servis1', tutarKurus: kurus(9000) }), /aşıyor/);
  assert.deepEqual(tahsilatDagit(plan, { mod: 'tek', kalemId: 'diger-servis1', tutarKurus: kurus(8600) }).map(x => x.tutarKurus), [860000]);
  assert.throws(() => tahsilatDagit(plan, { tutarKurus: 0 }), /sıfırdan büyük/);
});

test('toplu tahsilat: her pay ayrı hareket, aynı grup, toplamlar tutarlı', () => {
  const veri = civan(), plan = odemePlani(veri, NOW);
  const d = tahsilatDagit(plan, { tutarKurus: kurus(150000), digerSecili: ['diger-egitimMateryali', 'diger-okulKiyafeti', 'diger-ormanKiyafeti'] });
  const u = topluTahsilatUygula(veri, d, { tarih: '2026-09-28', yontem: 'havale', not: 'Peşin', grup: GRUP }, IDS(d.length), 'emrah@x', NOW);
  assert.deepEqual(Object.keys(u.degisiklik).sort(), ['aylikOdemeler', 'digerOdemeler']);
  assert.equal(u.hareketler.length, 4);
  const hareketler = [...Object.values(u.degisiklik.aylikOdemeler), ...Object.values(u.degisiklik.digerOdemeler)].flatMap(r => r.hareketler || []);
  assert.equal(hareketler.length, 4);
  assert.ok(hareketler.every(h => h.grup === GRUP && h.kaynak === 'muhasebe' && h.grupToplam === 150000));
  assert.equal(new Set(hareketler.map(h => h.id)).size, 4, 'her pay tekil kimlik');
  assert.equal(u.plan.odenen, 150000);
  assert.equal(u.plan.uyarilar.length, 0, 'hareket toplamı bakiyeyle uyuşuyor');
  assert.equal(veri.aylikOdemeler.__pesin, undefined, 'girdi belgesi değişmez');
});

test('toplu tahsilat: ileri tarih ve geçersiz yöntem reddedilir', () => {
  const veri = civan(), plan = odemePlani(veri, NOW);
  const d = tahsilatDagit(plan, { mod: 'tek', kalemId: '__pesin', tutarKurus: kurus(1000) });
  assert.throws(() => topluTahsilatUygula(veri, d, { tarih: '2027-01-30', yontem: 'havale', grup: GRUP }, IDS(1), 'e', NOW));
  assert.throws(() => topluTahsilatUygula(veri, d, { tarih: '2026-12-01', yontem: 'bitcoin', grup: GRUP }, IDS(1), 'e', NOW), /yöntem/);
  assert.throws(() => topluTahsilatUygula(veri, d, { tarih: '2026-12-01', yontem: 'havale', grup: 'x' }, IDS(1), 'e', NOW), /Grup/);
});

test('ödemeler görünümü: peşin barı diğer payını ve kapanan ayları gösterir', () => {
  const veri = civan(), plan = odemePlani(veri, NOW);
  const d = tahsilatDagit(plan, { tutarKurus: kurus(150000), digerSecili: ['diger-egitimMateryali', 'diger-okulKiyafeti', 'diger-ormanKiyafeti'] });
  const u = topluTahsilatUygula(veri, d, { tarih: '2026-09-28', yontem: 'havale', grup: GRUP }, IDS(d.length), 'e', NOW);
  const g = odemeGorunumu({ ...veri, ...u.degisiklik }, { faturalar: { __pesin: { durum: 'kesildi', ad: 'Kesildi', no: 'REC1' } }, now: NOW });
  assert.equal(g.bar.diger, 51155);
  assert.deepEqual(g.bar.aylar.filter(a => a.durum === 'tam').map(a => a.id), ['2026-10', '2026-11']);
  assert.equal(g.bar.aylar.find(a => a.id === '2026-12').odenen, 28845, 'Aralık peşinden kısmen karşılanır');
  assert.match(g.bar.aciklama, /Aralık ayının 28\.845 TL'si ödendi \(6\.155 kaldı\)/);
  const aralik = g.egitim.find(r => r.id === '2026-12');
  assert.equal(aralik.kalan, 6155);
  assert.match(aralik.durumAd, /Kısmi · 28\.845 peşinden/);
  assert.match(g.bar.baslik, /Kısmi peşin ödeme · 28\.09\.2026 · 150\.000 TL/);
  assert.match(g.bar.aciklama, /150\.000 TL → 51\.155 diğer ücretler \+ 98\.845 eğitim/);
  assert.match(g.bar.aciklama, /Kalan eğitim: 216\.155 TL/);
  assert.equal(g.kpi.odenen, 150000);
  assert.equal(g.egitimToplam.kalan, 216155);
  const pesin = g.egitim.find(r => r.id === '__pesin');
  assert.equal(pesin.fatura.no, 'REC1');
  assert.equal(pesin.hareketler.length, 1);
  const grup = g.egitim.find(r => r.grup);
  assert.ok(grup && grup.ay >= 2, 'ileri bekleyen aylar tek satırda');
  assert.equal(g.diger.find(r => r.id === 'diger-servis1').kalan, 8600);
});

test('ödemeler görünümü: eşit taksitte gecikmiş ay ve fatura bekleyen sayılır', () => {
  const veri = { aidatAyarlari: { aylikAidat: 10000, baslangicAyi: '2026-10', gercekAySayisi: 3 }, aylikOdemeler: { '2026-10': { odenenTutar: 10000, odemeTarihi: '2026-10-05' } } };
  const g = odemeGorunumu(veri, { faturalar: { '2026-10': { durum: 'eksik', ad: 'Fatura bekliyor' } }, now: NOW });
  assert.equal(g.kpi.gecikenAy, 1, 'Kasım vadesi 15 Aralık geçti');
  assert.equal(g.kpi.faturaBekleyen, 1);
  assert.equal(g.egitim.find(r => r.id === '2026-10').faturaKesilebilir, true);
  assert.equal(g.bar.aylar[0].durum, 'tam');
});

test('index.html: yeni aidat bayrak arkasında, sürüm güncel', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /yeniAidatEkrani: false/);
  assert.match(html, /import\("\.\/js\/finans\/aidat-yeni\.js\?v=\d+"\)/);
  assert.match(html, /window\.aidatKaydiYenilendi = /);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {odemePlani} from '../js/finans/core.js';
import {eskiKaydiCevirUygula, muhasebeTahsilatTersUygula, muhasebeTahsilatUygula} from '../js/finans/odemeler/tahsilat.js';
import {sourceMovements, draftSources, draftRows} from '../js/finans/invoices/drafts.js';
import {candidates} from '../js/finans/invoices/core.js';
import {donusturulebilir, kesimEngeli} from '../js/finans/invoices/kesim.js';

const now = new Date('2026-12-17T12:00:00+03:00');
const ayar = {baslangicAyi: '2026-09', taksitSayisi: 10, aylikAidat: 35000};
// Civan örneği: Aralık eski usulle "Ödendi" (tutar + tarih, hareket yok)
const veri = () => ({durum: 'aktif', aidatAyarlari: structuredClone(ayar), aylikOdemeler: {
  '2026-12': {odenenTutar: 28845, odemeTarihi: '2026-09-28', odendi: false, beklenenTutar: 35000},
  '2026-10': {odenenTutar: 35000, hareketler: [{id: 'b1', tutar: 35000, tarih: '2026-10-04', yontem: 'havale'}]}
}, digerOdemeler: {}});
const ID = 'muh_abcdef0123456789aa';
const satir = (v, id) => odemePlani(v, now).satirlar.find(r => r.id === id);

test('eski kayıt tek tekil harekete çevrilir; tutar, tarih ve bakiye değişmez', () => {
  const v = veri(), once = satir(v, '2026-12');
  const u = eskiKaydiCevirUygula(v, {kalemId: '2026-12', tutarKurus: 2884500, tarih: '2026-09-28'}, ID, 'emrah@okul.com', now);
  assert.equal(u.field, 'aylikOdemeler');
  const k = u.values['2026-12'];
  assert.equal(k.odenenTutar, 28845);
  assert.equal(k.odemeTarihi, '2026-09-28');
  assert.deepEqual(k.hareketler.map(h => [h.id, h.tutar, h.tarih, h.kaynak, h.donusum, h.giren]), [[ID, 28845, '2026-09-28', 'muhasebe', true, 'emrah@okul.com']]);
  const sonra = satir({...v, aylikOdemeler: u.values}, '2026-12');
  assert.deepEqual([sonra.odenen, sonra.kalan, sonra.durum], [once.odenen, once.kalan, once.durum]);
  assert.equal(u.values['2026-10'].hareketler[0].id, 'b1', 'diğer aylar değişmez');
  // Artık fatura taslağı tekil harekete bağlanır, engel kalkar
  const moves = sourceMovements(odemePlani({...v, aylikOdemeler: u.values}, now), {ogrenciId: 'o1', donem: '2026-2027'}).filter(m => m.kalemId === '2026-12');
  assert.deepEqual(moves.map(m => m.hareketId), [ID]);
  const [c] = candidates({gelirler: draftSources(moves), ogrenciler: []}, now);
  assert.ok(!c.blockers.includes('Tekil tahsilat kimliği doğrulanmalı'));
  // Sonraki tahsilat ve geri alma normal çalışır (hareket toplamı = bakiye)
  const ek = muhasebeTahsilatUygula({...v, aylikOdemeler: u.values}, {kalemId: '2026-12', tutar: 1000, tarih: '2026-12-10', yontem: 'havale'}, 'muh_ffffffffffffffffff01', 'm@o.com', now);
  assert.deepEqual(ek.values['2026-12'].hareketler.map(h => h.tutar), [28845, 1000]);
  const geri = muhasebeTahsilatTersUygula({...v, aylikOdemeler: u.values}, {kalemId: '2026-12', hareketId: ID, neden: 'Yanlış dönüştürme', tarih: '2026-12-17'}, 'm@o.com', now);
  assert.equal(geri.values['2026-12'].odenenTutar, 0);
});

test('dönüştürme reddi: hareket varsa, tutar/tarih değiştiyse, ödeme yoksa, kimlik geçersizse', () => {
  assert.throws(() => eskiKaydiCevirUygula(veri(), {kalemId: '2026-10', tutarKurus: 3500000, tarih: '2026-10-04'}, ID, 'e', now), /zaten tahsilat hareketi/);
  assert.throws(() => eskiKaydiCevirUygula(veri(), {kalemId: '2026-12', tutarKurus: 3500000, tarih: '2026-09-28'}, ID, 'e', now), /değişti/);
  assert.throws(() => eskiKaydiCevirUygula(veri(), {kalemId: '2026-12', tutarKurus: 2884500, tarih: '2026-09-29'}, ID, 'e', now), /değişti/);
  assert.throws(() => eskiKaydiCevirUygula(veri(), {kalemId: '2026-11', tutarKurus: 0, tarih: ''}, ID, 'e', now), /ödenmiş tutar yok/);
  assert.throws(() => eskiKaydiCevirUygula(veri(), {kalemId: '2026-12', tutarKurus: 2884500, tarih: '2026-09-28'}, 'x', 'e', now), /kimliği/);
  const ileri = veri(); ileri.aylikOdemeler['2026-12'].odemeTarihi = '2027-01-05';
  assert.throws(() => eskiKaydiCevirUygula(ileri, {kalemId: '2026-12', tutarKurus: 2884500, tarih: '2027-01-05'}, ID, 'e', now), /tarihi geçersiz/);
});

test('kesim kartı: yalnız tek parça eski kayıtta "Tahsilat kaydına çevir" önerilir', () => {
  const eski = {source: {hareketId: 'legacy-summary'}, blockers: ['Tekil tahsilat kimliği doğrulanmalı'], amountMinor: 2884500, date: '2026-09-28', decision: {}};
  assert.equal(donusturulebilir(eski), true);
  assert.match(kesimEngeli(eski), /Tahsilat kaydına çevir/);
  assert.equal(donusturulebilir({...eski, source: {hareketId: 'legacy-carry'}}), false, 'devir + yeni hareket karışık kayıt dönüştürülmez');
  assert.equal(donusturulebilir({...eski, blockers: []}), false);
  assert.equal(donusturulebilir({...eski, mevcut: {no: 'X'}}), false);
  assert.equal(donusturulebilir({...eski, date: ''}), false);
  const kesim = readFileSync(new URL('../js/finans/invoices/kesim.js', import.meta.url), 'utf8');
  assert.match(kesim, /gerçekten alındığını kontrol ettim/);
  assert.match(kesim, /import\('\.\.\/odemeler\/tahsilat\.js\?v=3'\)/);
});

test('dönüştürülen ayın karar içermeyen eski taslağı listede "kaynağı bulunamayan" olarak kalmaz; kararlı olan korunur', async () => {
  globalThis.crypto ??= (await import('node:crypto')).webcrypto;
  const u = eskiKaydiCevirUygula(veri(), {kalemId: '2026-12', tutarKurus: 2884500, tarih: '2026-09-28'}, ID, 'e', now);
  const plan = odemePlani({...veri(), aylikOdemeler: u.values}, now);
  const gelirler = sourceMovements(plan, {ogrenciId: 'o1', donem: '2026-2027'});
  const eskiTaslak = (karar) => ({id: 'f'.repeat(64), sourceKey: 'eski', source: {ogrenciId: 'o1', donem: '2026-2027', kalemId: '2026-12', hareketId: 'legacy-summary'}, decision: karar, version: 1, fingerprint: 'x'});
  const bos = await draftRows({gelirler, ogrenciler: []}, [eskiTaslak({requirement: 'review', reason: '', reviewed: false, taxApproved: false})]);
  assert.equal(bos.filter(r => r.unavailable).length, 0);
  const kararli = await draftRows({gelirler, ogrenciler: []}, [eskiTaslak({requirement: 'excluded', reason: 'Burs', reviewed: true, taxApproved: false})]);
  assert.equal(kararli.filter(r => r.unavailable).length, 1);
});

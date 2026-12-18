import test from 'node:test';
import assert from 'node:assert/strict';
import * as K from '../magaza-sitesi/cekirdek.mjs';
import { ORNEK_URUNLER, ORNEK_AYAR } from '../magaza-sitesi/ornek-urunler.mjs';

const urunler = ORNEK_URUNLER.map(u => ({ ...u }));
const bul = id => urunler.find(u => u.id === id);
const ayar = K.ayarBirlestir(ORNEK_AYAR);
const cocuklar = [{ id: 'c1', ad: 'Deniz', sinif: 'Lavanta', yas: 4 }, { id: 'c2', ad: 'Ela', sinif: 'Mimoza', yas: 2 }];

test('yaşa ve önceki talebe göre beden önerisi', () => {
  assert.equal(K.yasHesapla('2022-03-10', new Date('2026-12-18')), 4);
  assert.equal(K.oneriBeden(bul('kk'), { yas: 4 }), '110');
  assert.equal(K.oneriBeden(bul('kk'), { yas: 4, sonBeden: '116' }), '116');
  assert.equal(K.oneriBeden(bul('sapka'), { yas: 3 }), 'S');
  assert.equal(K.oneriBeden(bul('onluk'), { yas: 5 }), 'Tek');
});

test('talep belgesi fiyatı güncel üründen alır ve kurallara uyar', () => {
  const liste = [{ tip: 'urun', id: 'kk', cocuk: 'c1', beden: '110', adet: 2 }, { tip: 'paket', id: 'paket', cocuk: 'c2', beden: '98', adet: 1 }];
  const { belge, hata } = K.talepBelgesi({ no: 'T-261218-AAAA', veli: { email: 'Veli@Ornek.com', ad: 'Ayşe' }, cocuklar, liste, urunBul: bul, ayar, teslim: 'danisma', hedefCocuk: 'c1', not: ' Cuma ' });
  assert.equal(hata, undefined);
  assert.equal(belge.veliEmail, 'veli@ornek.com');
  assert.deepEqual(belge.ogrenciIds, ['c1', 'c2']);
  assert.equal(belge.toplam, 2 * 390 + 2620);
  assert.equal(belge.durum, 'talep');
  assert.equal(belge.not, 'Cuma');
});

test('kapalı bölüm, stoksuz beden ve yabancı çocuk reddedilir', () => {
  const t = liste => K.talepBelgesi({ no: 'x', veli: { email: 'v@x' }, cocuklar, liste, urunBul: bul, ayar, teslim: 'canta' });
  assert.match(t([{ tip: 'urun', id: 'pembe-kule', adet: 1 }]).hata, /listelenmiyor/);
  assert.match(t([{ tip: 'urun', id: 'yelek', cocuk: 'c1', beden: '122', adet: 1 }]).hata, /kalmadı/);
  assert.ok(!t([{ tip: 'urun', id: 'uk', cocuk: 'c1', beden: '110', adet: 1 }]).hata, 'tedarik edilen beden talep edilebilir');
  assert.match(t([{ tip: 'urun', id: 'kk', cocuk: 'baska', beden: '110', adet: 1 }]).hata, /bağlı değil/);
  assert.match(K.talepBelgesi({ no: 'x', veli: {}, cocuklar, liste: [{ tip: 'urun', id: 'kk', cocuk: 'c1', beden: '110' }], urunBul: bul, ayar, teslim: 'kargo' }).hata, /Teslim/);
});

test('hazırlanınca stok düşer, karşılanamazsa geri gelir, sıfırın altına inmez', () => {
  const talep = { satirlar: [{ tip: 'paket', beden: '98', adet: 1 }, { tip: 'urun', id: 'kk', beden: '98', adet: 1 }] };
  const d = K.stokDegisimi(talep, bul, ayar, -1);
  assert.equal(d.kk['98'], -3);
  assert.equal(d.ust['98'], -1);
  assert.deepEqual(K.stokUygula({ tur: 'kiyafet', stok: { '98': 2 } }, { '98': -3 }), { '98': 0 });
  assert.equal(K.stokDegisimi(talep, bul, ayar, 1).kk['98'], 3);
});

test('paket durumu eksik ve kapalı bedeni ayırır', () => {
  assert.deepEqual(K.paketDurum(ayar.paket, bul, '104'), { eksik: [], kapali: false });
  assert.equal(K.paketDurum(ayar.paket, bul, '116').kapali, false); // üst 116 yok ama tedarik edilir
  assert.ok(K.paketDurum(ayar.paket, bul, '116').eksik.length > 0);
  assert.equal(K.paketDurum(ayar.paket, bul, '122').kapali, true);  // yelek 122 yok, tedarik yok
});

test('talep numarası belge kimliğine uygun', () => {
  assert.match(K.talepNo(new Date('2026-12-18T10:00:00'), () => 0), /^T-261218-AAAA$/);
  assert.ok(K.talepNo().length <= 20);
});

test('talep satırı bedenin yaş karşılığını taşır; veli ve okul aynı metni görür', () => {
  const liste = [{ tip: 'urun', id: 'kk', cocuk: 'c1', beden: '110', adet: 1 }, { tip: 'urun', id: 'sapka', cocuk: 'c2', beden: 'S', adet: 1 }, { tip: 'paket', id: 'paket', cocuk: 'c2', beden: '98' }];
  const { belge } = K.talepBelgesi({ no: 'x', veli: { email: 'v@x' }, cocuklar, liste, urunBul: bul, ayar, teslim: 'danisma' });
  assert.deepEqual(belge.satirlar.map(K.satirBedenYaz), ['110 beden (4–5 yaş)', 'S beden (2–4 yaş)', '98 beden (2–3 yaş)']);
  assert.equal(K.satirBedenYaz({ beden: '104' }), '104 beden (3–4 yaş)'); // eski talepler: standart tablo
  assert.equal(K.bedenYaz('Tek'), 'Tek beden');
});

test('paket parçalarının adını okul belirler; talep paket içeriğini taşır', () => {
  const p = { ...ayar.paket, parcalar: [{ id: 'kk', adet: 2, ad: 'Okul tişörtü' }, { id: 'ust', adet: 1 }] };
  const a2 = { ...ayar, paket: p };
  assert.equal(K.parcaAd(p.parcalar[0], bul), 'Okul tişörtü');
  assert.equal(K.parcaAd(p.parcalar[1], bul), 'Fermuarlı eşofman üstü');
  const { belge } = K.talepBelgesi({ no: 'x', veli: { email: 'v@x' }, cocuklar, liste: [{ tip: 'paket', id: 'paket', cocuk: 'c1', beden: '110' }], urunBul: bul, ayar: a2, teslim: 'danisma' });
  assert.equal(K.paketIcerikYaz(belge.satirlar[0]), '2 × Okul tişörtü, Fermuarlı eşofman üstü');
  assert.deepEqual(K.paketDurum(p, bul, '116').eksik, ['fermuarlı eşofman üstü']);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ayHaftalari, ayGunleri, ayVerisiCikar, haftaDocuGuncelle, tabloMetniCoz,
  yapistirmaYorumla, gecenAydanEsle, oneriListesi, gunNormalize, gunBosMu, ayTsv, veliAyHtml, bosGun
} from '../moduller/yemek-aylik.js';

test('Aralık 2026: 23 iş günü, 5 hafta; ilk hafta Kasım sonuyla paylaşılıyor', () => {
  const h = ayHaftalari(2026, 11);
  assert.equal(h.length, 5);
  assert.equal(h[0].kod, '2026-11-30');
  assert.deepEqual(h[0].gunler.map(g => g.ayIcinde), [false, true, true, true, true]);
  assert.equal(ayGunleri(2026, 11).length, 23);
  // Ay hiçbir zaman 5'ten fazla iş günü haftasına yayılmaz
  for (let y = 2025; y <= 2030; y++) for (let a = 0; a < 12; a++) assert.ok(ayHaftalari(y, a).length <= 5);
});

test('ayVerisiCikar eski biçimleri (düz metin, kahvalti/anaYemek) okur', () => {
  const doclar = { '2026-11-30': { gunler: [
    { sabah: { yemek: 'KASIM' } },
    { kahvalti: 'Peynir, zeytin', anaYemek: { yemek: 'Mercimek çorbası', alerjen: 'kereviz' } },
    { ikindi: { yemek: 'Elma', kalori: '50' }, tatil: '' }
  ] } };
  const v = ayVerisiCikar(doclar, 2026, 11);
  assert.equal(v['2026-12-01'].sabah.yemek, 'Peynir, zeytin');
  assert.equal(v['2026-12-01'].ogle.alerjen, 'kereviz');
  assert.equal(v['2026-12-02'].ikindi.kalori, '50');
  assert.ok(!('2026-11-30' in v));
});

test('haftaDocuGuncelle komşu ayın gününe dokunmaz, tatili yazar ve kaldırır', () => {
  const mevcut = { haftaBaslangic: '2026-11-30', gunler: [
    { sabah: { yemek: 'KASIM GÜNÜ', kalori: '', alerjen: '' } }, {}, { tatil: 'Eski tatil' }, {}, {}
  ] };
  const yeni = haftaDocuGuncelle(mevcut, '2026-11-30', {
    1: { ...bosGun(), ogle: { yemek: 'Pilav', kalori: '', alerjen: '' } },
    2: bosGun()
  }, 'a@b.c', new Date('2026-12-18T10:00:00Z'));
  assert.equal(yeni.gunler[0].sabah.yemek, 'KASIM GÜNÜ');
  assert.equal(yeni.gunler[1].ogle.yemek, 'Pilav');
  assert.equal(yeni.gunler[2].tatil, '');
  assert.equal(yeni.gunler.length, 5);
  assert.equal(yeni.guncelleyen, 'a@b.c');
  assert.equal(haftaDocuGuncelle(null, '2027-01-04', { 0: bosGun() }, 'x'), null);
  const t = haftaDocuGuncelle(null, '2026-12-28', { 4: { ...bosGun(), tatil: 'Yılbaşı' } }, 'x');
  assert.equal(t.gunler[4].tatil, 'Yılbaşı');
});

test('Excel yapıştırma: tırnaklı çok satırlı hücre ve sondaki boş satır', () => {
  const r = tabloMetniCoz('Peynir\t"Çorba\nPilav"\tElma\r\nZeytin\tKöfte\tAyran\r\n');
  assert.deepEqual(r, [['Peynir', 'Çorba\nPilav', 'Elma'], ['Zeytin', 'Köfte', 'Ayran']]);
});

test('yapistirmaYorumla: gün sütunlu, başlıklı ve öğün-satırlı tablolar', () => {
  const gunSutunlu = yapistirmaYorumla(tabloMetniCoz('Pazartesi\tPeynir\tÇorba\tElma\nSalı\tYumurta\tKöfte\tAyran'));
  assert.equal(gunSutunlu.bicim, 'gun-sutunlu');
  assert.deepEqual(gunSutunlu.gunler[1], { sabah: 'Yumurta', ogle: 'Köfte', ikindi: 'Ayran' });

  const baslikli = yapistirmaYorumla(tabloMetniCoz('Tarih\tKahvaltı\tÖğle Yemeği\tİkindi\n1.12.2026\tPeynir\tÇorba\tElma'));
  assert.equal(baslikli.bicim, 'baslikli');
  assert.deepEqual(baslikli.gunler, [{ sabah: 'Peynir', ogle: 'Çorba', ikindi: 'Elma' }]);

  const ogunSatir = yapistirmaYorumla(tabloMetniCoz('\tPazartesi\tSalı\tÇarşamba\nKahvaltı\tPeynir\tYumurta\tBal\nÖğle\tÇorba\tKöfte\t\nİkindi\tElma\tAyran\tKek'));
  assert.equal(ogunSatir.bicim, 'ogun-satir');
  assert.equal(ogunSatir.gunler.length, 3);
  assert.deepEqual(ogunSatir.gunler[2], { sabah: 'Bal', ikindi: 'Kek' });

  const duz = yapistirmaYorumla(tabloMetniCoz('Çorba\tElma\nKöfte\tAyran'), 'ogle');
  assert.deepEqual(duz.gunler[0], { ogle: 'Çorba', ikindi: 'Elma' });
});

test('gecenAydanEsle aynı hafta sırası ve gün adını eşler, tatili taşımaz', () => {
  const kasim = {};
  for (const g of ayGunleri(2026, 10)) kasim[g.iso] = gunNormalize({ sabah: { yemek: `K-${g.haftaSira}-${g.gunIdx}` } });
  kasim['2026-11-02'].tatil = 'x';
  const e = gecenAydanEsle(kasim, 2026, 10, 2026, 11);
  assert.equal(e['2026-12-01'].sabah.yemek, 'K-0-1');
  assert.equal(e['2026-12-07'].sabah.yemek, 'K-1-0');
  assert.equal(e['2026-12-07'].tatil, '');
});

test('öneriler sık kullanılandan aza sıralanır; TSV ve veli görünümü kaçışlı', () => {
  const v = { a: gunNormalize({ sabah: 'Peynir' }), b: gunNormalize({ sabah: 'Peynir' }), c: gunNormalize({ sabah: 'Bal' }) };
  assert.deepEqual(oneriListesi(v).sabah, ['Peynir', 'Bal']);
  const ay = ayVerisiCikar({}, 2026, 11);
  ay['2026-12-01'].ogle.yemek = '<b>Çorba</b>';
  ay['2026-12-31'].tatil = 'Yılbaşı';
  const tsv = ayTsv(ay, 2026, 11).split('\n');
  assert.equal(tsv.length, 24);
  assert.match(tsv[1], /Salı\t\t<b>Çorba<\/b>/);
  const html = veliAyHtml(ay, 2026, 11, '2026-12-01');
  assert.ok(html.includes('&lt;b&gt;Çorba'));
  assert.ok(html.includes('Yılbaşı'));
  assert.ok(gunBosMu(bosGun()));
});

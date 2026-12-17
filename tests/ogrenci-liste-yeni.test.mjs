import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  yasBilgisi, veliBilgisi, telefonYaz, telefonLinki, ucretOzeti, sinifRengi, sinifKisaAd,
  satirModeli, excelSayfalari, telefonGorebilir, ucretGorebilir, yeniListeAcik
} from '../js/ogrenci-liste-yeni-core.js';
import { xlsxKitap } from '../js/ogrenci-liste-kitap.js';

test('yaş ve ay doğum gününe göre hesaplanır', () => {
  assert.deepEqual(yasBilgisi('2022-10-06', '2026-12-17'), { ay: 50, yas: '4 yaş 2 ay', ayMetni: '50 ay', dogum: '06.10.2022' });
  assert.equal(yasBilgisi('18.12.2022', '2026-12-17').ay, 47, 'doğum günü gelmemişse ay eksilir');
  assert.equal(yasBilgisi('2027-01-01', '2026-12-17').yas, '', 'gelecekteki tarih boş');
  assert.equal(yasBilgisi('', '2026-12-17').ay, null);
});

test('anne-baba: dönem kaydı önce, yoksa veli1/veli2', () => {
  const v = veliBilgisi({ veli1AdSoyad: 'Eski Anne', veli1Telefon: '05321112233', veli2AdSoyad: 'Baba K', veli2Telefon: '' },
    { anne: { adSoyad: 'Gülşen D', cepTel: '' }, baba: {} });
  assert.deepEqual(v, { anne: { ad: 'Gülşen D', tel: '05321112233' }, baba: { ad: 'Baba K', tel: '' } });
});

test('telefon biçimi ve arama bağlantısı', () => {
  assert.equal(telefonYaz('5324182790'), '0532 418 27 90');
  assert.equal(telefonYaz('+90 532 418 27 90'), '0532 418 27 90');
  assert.equal(telefonYaz('0216 123 45 67'), '0216 123 45 67', 'tanınmayan olduğu gibi');
  assert.equal(telefonLinki('0532 418 27 90'), 'tel:05324182790');
  assert.equal(telefonLinki('12'), '');
});

test('ücret özeti yalnız aidat kalemlerini sayar', () => {
  const now = new Date('2026-12-17T10:00:00Z');
  const veri = {
    aidatAyarlari: { aylikAidat: 35000, baslangicAyi: '2026-10', gercekAySayisi: 9, digerUcretler: { okulKiyafeti: 9555 } },
    aylikOdemeler: { '2026-10': { odenenTutar: 35000 }, '2026-11': { odenenTutar: 10000 } },
    digerOdemeler: { okulKiyafeti: { odenenTutar: 9555 } }
  };
  const u = ucretOzeti(veri, now);
  assert.equal(u.aylik, 35000);
  assert.equal(u.toplam, 315000);
  assert.equal(u.odenen, 45000);
  assert.equal(u.yuzde, 14);
  assert.equal(u.gecikmis, true, 'Kasım vadesi (15 Ara) geçti ve kalan var');
  assert.equal(u.ayarEksik, false);
  assert.equal(ucretOzeti({}, now).ayarEksik, true);
});

test('fazla ödeme yüzdeyi 100 üstüne taşımaz', () => {
  const now = new Date('2026-10-01T10:00:00Z');
  const u = ucretOzeti({ aidatAyarlari: { aylikAidat: 1000, baslangicAyi: '2026-10', gercekAySayisi: 1 }, aylikOdemeler: { '2026-10': { odenenTutar: 1500 } } }, now);
  assert.equal(u.odenen, 1000);
  assert.equal(u.yuzde, 100);
});

test('sınıf rengi ve kısa ad', () => {
  assert.equal(sinifRengi('Yasemin Çiçekleri Sınıfı').yazi, '#A23B62');
  assert.equal(sinifRengi('İlk Adımlar Sınıfı').yazi, '#15803D');
  assert.ok(sinifRengi('Yeni Sınıf', 5).zemin);
  assert.equal(sinifKisaAd('Lavanta Çiçekleri Sınıfı'), 'Lavanta');
  assert.equal(sinifKisaAd('İlk Adımlar Sınıfı'), 'İlk Adımlar');
});

test('görünürlük kuralları', () => {
  assert.equal(telefonGorebilir({ rol: 'kurucu_mudur' }), true);
  assert.equal(telefonGorebilir({ rol: 'muhasebe' }), false);
  assert.equal(ucretGorebilir({ rol: 'muhasebe' }), true);
  assert.equal(ucretGorebilir({ rol: 'ogretmen' }), false);
  assert.equal(yeniListeAcik({ rol: 'kurucu_mudur' }, false, '1'), true, 'kurucu müdür dener');
  assert.equal(yeniListeAcik({ rol: 'mudur' }, false, '1'), false, 'bayrak kapalıyken müdürde açılmaz');
  assert.equal(yeniListeAcik({ rol: 'mudur' }, true, ''), true);
  assert.equal(yeniListeAcik({ rol: 'mudur' }, true, '0'), false, 'eski görünüme dönen');
  assert.equal(yeniListeAcik({ rol: 'ogretmen' }, true, '1'), false);
});

const ornek = (ad, sinif) => satirModeli(
  { id: ad, ogrenciAdSoyad: ad, dogumTarihi: '2022-10-06', veli1AdSoyad: 'A', veli1Telefon: '5321112233', veli2AdSoyad: 'B' },
  { aidatAyarlari: { aylikAidat: 1000, baslangicAyi: '2026-10', gercekAySayisi: 2 } },
  { bugunIso: '2026-12-17', sinif, program: 'Tam Gün', now: new Date('2026-10-01T10:00:00Z') });

test('Excel sayfaları: telefon ve ücret sütunları izne göre', () => {
  const m = [ornek('Zeynep', 'Lavanta Çiçekleri Sınıfı'), ornek('Ali', 'Mimoza Çiçekleri Sınıfı')];
  const [yalin] = excelSayfalari(m, {});
  assert.ok(!yalin.basliklar.includes('Anne Tel'));
  assert.ok(!yalin.basliklar.includes('Aylık Ücret'));
  assert.equal(yalin.satirlar[0][1], 'Zeynep', 'sınıf sonra ad sırası: Lavanta < Mimoza');
  const [tam] = excelSayfalari(m, { telefon: true, ucret: true });
  assert.equal(tam.basliklar.length, tam.genislikler.length);
  assert.equal(tam.satirlar[0][tam.basliklar.indexOf('Anne Tel')], '0532 111 22 33');
  assert.equal(tam.satirlar[0][tam.basliklar.indexOf('Aylık Ücret')], '1.000 TL');
  const sinif = excelSayfalari(m, { kapsam: 'sinif' });
  assert.deepEqual(sinif.map(s => s.ad), ['Lavanta Çiçekleri Sınıfı', 'Mimoza Çiçekleri Sınıfı']);
  assert.equal(sinif[1].satirlar[0][0], 1, 'her sayfa 1den numaralanır');
});

test('Excel sayfa adları 31 karakter, yasak işaretsiz ve tekil', () => {
  const uzun = 'Çok Uzun Bir Sınıf Adı: Deneme/Grup [A] Sınıfı';
  const s = excelSayfalari([ornek('X', uzun), ornek('Y', uzun + ' 2')], { kapsam: 'sinif' });
  for (const x of s) { assert.ok(x.ad.length <= 31); assert.ok(!/[\[\]:*?/\\]/.test(x.ad)); }
  assert.notEqual(s[0].ad.toLocaleLowerCase('tr'), s[1].ad.toLocaleLowerCase('tr'));
});

test('xlsxKitap geçerli bir zip üretir ve sayfa sayısı kadar çalışma sayfası içerir', () => {
  const m = [ornek('Zeynep', 'Lavanta'), ornek('Ali', 'Mimoza')];
  const bytes = xlsxKitap({ baslik: 'Öğrenci Listesi', ozet: 'test', sayfalar: excelSayfalari(m, { kapsam: 'sinif', telefon: true, ucret: true }) });
  assert.equal(bytes[0], 0x50); assert.equal(bytes[1], 0x4b);
  const metin = new TextDecoder().decode(bytes);
  assert.ok(metin.includes('xl/worksheets/sheet2.xml'));
  assert.ok(!metin.includes('xl/worksheets/sheet3.xml'));
  assert.ok(metin.includes('<sheet name="Lavanta"'));
  assert.throws(() => xlsxKitap({ sayfalar: [] }));
});

test('index.html: yeni liste bayrak arkasında, menü ortak fonksiyonda, sürüm güncel', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /yeniOgrenciListesi: false/);
  assert.match(html, /function ogrenciDurumMenuHtml\(o, ayar\)/);
  assert.match(html, /const durumMenu = ogrenciDurumMenuHtml\(o, ayar\);/);
  assert.match(html, /import\("\.\/js\/ogrenci-liste-yeni\.js\?v=\d+"\)/);
  const surum = html.match(/window\.PORTAL_SURUM = "([^"]+)"/)?.[1];
  const sw = readFileSync(new URL('../serviceworker.js', import.meta.url), 'utf8');
  assert.ok(surum && sw.includes(`CACHE_VERSION = "${surum}"`), 'portal ve service worker sürümü aynı');
  for (const f of [/ogrenci-liste-yeni\.js\?v=\d+/, /ogrenci-liste-yeni-core\.js\?v=\d+/, /ogrenci-liste-kitap\.js\?v=\d+/]) assert.match(sw, f);
});

test('satır: T.C. kimlik no dönem kaydından, yoksa ana kayıttan', async () => {
  const { satirModeli } = await import('../js/ogrenci-liste-yeni-core.js');
  assert.equal(satirModeli({ id: 'a', tcKimlik: '11111111110' }, { ogrenci: { tcKimlik: '22222222220' } }).tc, '22222222220');
  assert.equal(satirModeli({ id: 'a', tcKimlik: '11111111110' }, {}).tc, '11111111110');
  assert.equal(satirModeli({ id: 'a' }, {}).tc, '');
});

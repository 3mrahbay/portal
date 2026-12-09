import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {odemePlani, ucretsizBilgisi, kartOzeti, tlGirdi} from '../js/finans/core.js';
import {ogrenciKaydi, planSatirlari} from '../js/finans/data.js';
import {odemeMatrisi, suzgecUygun, sutunlar} from '../js/finans/odemeler/cekirdek.js';
import {ucretsizAlanlari} from '../js/finans/odemeler/ucretsiz.js';
import {muhasebeOzeti} from '../js/finans/muhasebe/hesap.js';
import {planDurumu} from '../js/finans/payment-plan.js';

const now = new Date('2026-12-07T10:00:00+03:00');
const A = {baslangicAyi: '2026-09', taksitSayisi: 10, aylikAidat: 30000, hesapTuru: 'esit', digerUcretler: {egitimMateryali: 5000, okulKiyafeti: 3000}};
const plan = (ek, veri = {}) => odemePlani({aidatAyarlari: {...A, ...ek}, ...veri}, now);

test('ücretsiz: aidat kalemleri sıfır, borç ve gecikme yok, diğer ödemeler normal, vazgeçilen tutar', () => {
  const p0 = plan({}), p = plan({ucretsizTuru: 'ucretsiz', ucretsizNot: 'Personel çocuğu'});
  assert.equal(p0.toplam, 308000); assert.ok(p0.geciken > 0);
  assert.equal(p.toplam, 8000, 'yalnız kırtasiye + kıyafet');
  assert.equal(p.geciken, 0); assert.equal(p.vazgecilen, 300000);
  const eyl = p.satirlar.find(r => r.id === '2026-09');
  assert.deepEqual([eyl.beklenen, eyl.kalan, eyl.durum, eyl.normalTutar, eyl.ucretsiz], [0, 0, 'ucretsiz', 30000, 'ucretsiz']);
  assert.equal(p.satirlar.find(r => r.id === 'diger-egitimMateryali').beklenen, 5000);
  assert.deepEqual(p.ucretsiz, {tur: 'ucretsiz', meb: false, kapsam: 'tam', aylikMahsup: 0, not: 'Personel çocuğu', diger: [], digerElle: []});
  assert.equal(kartOzeti({aidatAyarlari: {...A, digerUcretler: {}, ucretsizTuru: 'ucretsiz'}}, now).baslik, 'Aylık ödemeler bu dönem ücretsiz');
  assert.equal(planDurumu(eyl), 'Ücretsiz');
});

test('ücretsizde peşin ve peşinat da veliden istenmez; önceden girilmiş ödeme fazla görünür', () => {
  const p = plan({ucretsizTuru: 'ucretsiz', pesinOdeme: true, toplamAidatBeklenen: 270000});
  assert.ok(!p.satirlar.some(r => r.id === '__pesin'), 'peşin satırı yok');
  assert.equal(p.toplam, 8000);
  const onOd = plan({ucretsizTuru: 'mahsup', hesapTuru: 'cift_donem', onOdeme: 30000});
  const r = onOd.satirlar.find(x => x.id === '__onOdeme');
  assert.deepEqual([r.beklenen, r.durum, r.normalTutar], [0, 'mahsup', 30000]);
  const odenmis = plan({ucretsizTuru: 'ucretsiz'}, {aylikOdemeler: {'2026-09': {odenenTutar: 30000, hareketler: [{id: 'h1', tutar: 30000, tarih: '2026-09-05'}]}}});
  const e = odenmis.satirlar.find(x => x.id === '2026-09');
  assert.equal(e.fazla, 30000); assert.notEqual(e.durum, 'ucretsiz');
});

test('mahsup: varsayılan tamamı; kısmide her aydan düşülür, kalanı veli öder', () => {
  const tam = plan({ucretsizTuru: 'mahsup'});
  assert.equal(tam.toplam, 8000); assert.equal(tam.satirlar.find(r => r.id === '2026-10').durum, 'mahsup');
  const k = plan({ucretsizTuru: 'mahsup', mahsupKapsam: 'kismi', mahsupAylikTutar: 20000});
  const eyl = k.satirlar.find(r => r.id === '2026-09');
  assert.deepEqual([eyl.beklenen, eyl.mahsup, eyl.normalTutar, eyl.ucretsiz], [10000, 20000, 30000, '']);
  assert.equal(k.toplam, 108000); assert.equal(k.vazgecilen, 200000);
  assert.equal(eyl.durum, 'gecikmis', 'kalan 10.000 normal borç gibi izlenir');
  const hepsi = plan({ucretsizTuru: 'mahsup', mahsupKapsam: 'kismi', mahsupAylikTutar: 40000});
  assert.equal(hepsi.satirlar.find(r => r.id === '2026-09').durum, 'mahsup', 'aylıktan büyük mahsup sıfıra iner');
  assert.equal(ucretsizBilgisi({ucretsizTuru: 'burs'}).tur, '', 'tanımsız tür yok sayılır');
});

test('diğer ödemeler: tek tek ücretsiz istisnası', () => {
  const p = plan({digerUcretsiz: {okulKiyafeti: true, sahte: 'evet'}});
  const k = p.satirlar.find(r => r.id === 'diger-okulKiyafeti');
  assert.deepEqual([k.beklenen, k.durum, k.normalTutar], [0, 'ucretsiz', 3000]);
  assert.equal(p.satirlar.find(r => r.id === 'diger-egitimMateryali').beklenen, 5000);
  assert.equal(p.vazgecilen, 3000); assert.deepEqual(p.ucretsiz.diger, ['okulKiyafeti']);
});

test('Ödemeler tablosu ve Muhasebe özeti: ücretsiz hücre, toplamlar, süzgeç, plan dağılımı', () => {
  const kay = (id, ad, ek) => ogrenciKaydi(id, {ogrenciAdSoyad: ad}, {durum: 'aktif', kayit: {sinif: 'Lavanta'}, aidatAyarlari: {...A, ...ek}, aylikOdemeler: {}, digerOdemeler: {}});
  const list = [kay('a', 'Ada', {}), kay('b', 'Bora', {ucretsizTuru: 'ucretsiz'}), kay('c', 'Cem', {ucretsizTuru: 'mahsup', mahsupKapsam: 'kismi', mahsupAylikTutar: 10000})];
  for (const o of list) o.plan = odemePlani(o.veri, now);
  const data = {ogrenciler: list, ...planSatirlari(list, '2026-2027'), giderler: [], bildirimler: [], donem: '2026-2027'};
  const m = odemeMatrisi(data, {now});
  const bora = m.ogrenciler.find(o => o.id === 'b'), cem = m.ogrenciler.find(o => o.id === 'c');
  assert.equal(bora.hucreler['2026-09'].durum, 'ucretsiz'); assert.equal(bora.geciken, 0); assert.equal(bora.beklenen, 8000);
  assert.equal(bora.ucretsiz, 'ucretsiz'); assert.equal(bora.vazgecilen, 300000);
  assert.equal(cem.ucretsiz, 'mahsup'); assert.equal(cem.ucretsizKapsam, 'kismi'); assert.equal(cem.hucreler['2026-09'].mahsup, 10000);
  assert.equal(m.ozet.ucretsizCocuk, 1); assert.equal(m.ozet.mahsupCocuk, 1); assert.equal(m.ozet.vazgecilen, 400000);
  assert.equal(m.ozet.gecikenCocuk, 2, 'Ada ve Cem (kalan kısmı); Bora değil');
  assert.ok(suzgecUygun(bora, 'ucretsiz')); assert.ok(!suzgecUygun(m.ogrenciler.find(o => o.id === 'a'), 'ucretsiz'));
  const yalniz = odemePlani({aidatAyarlari: {...A, digerUcretler: {}, ucretsizTuru: 'ucretsiz'}}, now).satirlar;
  assert.equal(sutunlar(yalniz).length, 10, 'tamamı ücretsiz öğrencinin ay sütunları yine görünür');
  const z = muhasebeOzeti(data, {now});
  assert.deepEqual(z.planDagilim.map(p => [p.kod, p.sayi]), [['esit', 2], ['ucretsiz', 1]]);
  assert.equal(z.kpi.ucretsizCocuk, 2); assert.equal(z.kpi.vazgecilen, 400000);
});

test('işaretleme alanları: doğrulama, temizleme ve değişiklik geçmişi', () => {
  assert.throws(() => ucretsizAlanlari(A, {tur: 'mahsup', kapsam: 'kismi', aylik: 0}), /tutarı yazın/);
  assert.throws(() => ucretsizAlanlari(A, {tur: 'mahsup', kapsam: 'kismi', aylik: 90000}), /çok büyük/);
  const f = ucretsizAlanlari(A, {tur: 'mahsup', kapsam: 'kismi', aylik: '20000', not: 'Bahçe bakımı', diger: {okulKiyafeti: true, 'a/b': true}}, {email: 'm@x', zaman: 'T1'});
  assert.deepEqual([f.ucretsizTuru, f.mahsupKapsam, f.mahsupAylikTutar, f.ucretsizNot, f.digerUcretsiz], ['mahsup', 'kismi', 20000, 'Bahçe bakımı', {okulKiyafeti: true}]);
  assert.equal(f.ucretsizGecmis.length, 1); assert.equal(f.ucretsizGecmis[0].onceki, 'Ücretli'); assert.match(f.ucretsizGecmis[0].yeni, /Mahsup \(kısmi/);
  const temiz = ucretsizAlanlari({...A, ...f}, {tur: '', diger: {}}, {email: 'm@x', zaman: 'T2'});
  assert.deepEqual([temiz.ucretsizTuru, temiz.mahsupKapsam, temiz.mahsupAylikTutar, temiz.ucretsizNot, temiz.digerUcretsiz], ['', '', 0, '', {}]);
  assert.equal(temiz.ucretsizGecmis.length, 2); assert.equal(temiz.ucretsizGecmis[1].yeni, 'Ücretli');
  const u = readFileSync(new URL('../js/finans/odemeler/ucretsiz.js', import.meta.url), 'utf8');
  assert.match(u, /tx\.update\(dr, Object\.fromEntries\(Object\.entries\(alanlar\)\.map\(\(\[k, v\]\) => \['aidatAyarlari\.' \+ k, v\]\)\)\)/, 'yalnız aidatAyarlari alanları');
  assert.doesNotMatch(u, /\b(setDoc|deleteDoc|addDoc|writeBatch)\b/);
});

test('Portal bağlantısı: ilk kayıt, aidat ayarları, Ödemeler penceresi, ana sayfa', () => {
  const h = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(h, /id="yoUcretsizTuru"/); assert.match(h, /value="mahsup_kismi"/);
  assert.match(h, /Object\.assign\(zenginAidatAyarlari, ortakUcretsizAlanlari\(/);
  assert.match(h, /id="ucretsizCard"/); assert.equal((h.match(/<input type="checkbox" data-diger-ucretsiz="/g) || []).length, 5);
  assert.match(h, /\.\.\.ucrAlanlar,/); assert.match(h, /toplamBeklenen: Math\.round\(yillikToplam - ucrDusus - ucrDigerDusus\)/);
  assert.match(h, /ucretsizAyarYukle\(a\)/); assert.match(h, /plan\.ucretsiz\?\.kapsam === "tam"\) \{ ucretsizSayisi\+\+; return; \}/);
  assert.match(h, /import \{ucretsizAlanlari as ortakUcretsizAlanlari\} from "\.\/js\/finans\/odemeler\/ucretsiz\.js\?v=3"/);
  const s = readFileSync(new URL('../js/finans/odemeler/sayfa.js', import.meta.url), 'utf8');
  assert.match(s, /data-ucretsiz>/); assert.match(s, /ucretsizPenceresi\(kok, ctx, \{o, veri: veri\?\.veri, kalemId: h\.kalemId, yenile\}\)/);
  assert.match(s, /data-suz="ucretsiz"/);
});

test('MEB öncelikli ücretsiz (Kanun md. 13, Yönetmelik md. 58/5): servis dışı tüm diğer ödemeler de ücretsiz, servis sözleşmeye göre', () => {
  const ayar = {...A, digerUcretler: {egitimMateryali: 5000, okulKiyafeti: 3000, ormanKiyafeti: 2000, servis1: 9000}};
  const alan = ucretsizAlanlari(ayar, {tur: 'meb', diger: {okulKiyafeti: true, servis1: false}}, {email: 'm@x', zaman: 'T'});
  assert.deepEqual([alan.ucretsizTuru, alan.mebOncelikli, alan.digerUcretsiz], ['ucretsiz', true, {}], 'servis dışı kalemler ayrıca saklanmaz');
  assert.equal(alan.ucretsizGecmis.at(-1).yeni, 'Ücretsiz (MEB öncelikli)');
  const p = odemePlani({aidatAyarlari: {...ayar, ...alan}, digerOdemeler: {kitap: {tutar: 1500}}}, now);
  assert.equal(p.toplam, 9000, 'yalnız servis kalır');
  for (const k of ['egitimMateryali', 'okulKiyafeti', 'ormanKiyafeti', 'kitap']) assert.equal(p.satirlar.find(r => r.id === 'diger-' + k).durum, 'ucretsiz', k);
  assert.equal(p.satirlar.find(r => r.id === 'diger-servis1').beklenen, 9000);
  const servisDe = ucretsizAlanlari(ayar, {tur: 'meb', diger: {servis1: true}});
  assert.equal(odemePlani({aidatAyarlari: {...ayar, ...servisDe}}, now).toplam, 0, 'servis istisnası ayrıca verilebilir');
  const ub = ucretsizBilgisi({...ayar, ...alan});
  assert.deepEqual([ub.tur, ub.meb, ub.diger.sort()], ['ucretsiz', true, ['egitimMateryali', 'okulKiyafeti', 'ormanKiyafeti']]);
  const burs = odemePlani({aidatAyarlari: {...ayar, ucretsizTuru: 'ucretsiz'}}, now);
  assert.equal(burs.toplam, 19000, 'okul bursunda diğer ödemeler normal kalır');
  assert.equal(ucretsizBilgisi({...ayar, ucretsizTuru: 'mahsup', mebOncelikli: true}).meb, false, 'MEB işareti yalnız ücretsizde geçerli');
});

test('kısmi mahsup tutarı: kuruşlu tutar formdan tekrar kaydedilince değişmez', () => {
  const ilk = ucretsizAlanlari(A, {tur: 'mahsup', kapsam: 'kismi', aylik: '2.000,50'});
  assert.equal(ilk.mahsupAylikTutar, 2000.5);
  const ub = ucretsizBilgisi({...A, ...ilk});
  const formDegeri = tlGirdi(ub.aylikMahsup);
  assert.equal(formDegeri, '2000,5');
  assert.equal(ucretsizAlanlari(A, {tur: 'mahsup', kapsam: 'kismi', aylik: formDegeri}).mahsupAylikTutar, 2000.5);
  for (const [g, b] of [['2000.50', 2000.5], ['20.000', 20000], ['20000', 20000], ['1.250,75', 1250.75]]) assert.equal(ucretsizAlanlari(A, {tur: 'mahsup', kapsam: 'kismi', aylik: g}).mahsupAylikTutar, b, g);
  const k = readFileSync(new URL('../js/finans/odemeler/ucretsiz.js', import.meta.url), 'utf8');
  assert.doesNotMatch(k, /replace\(\/\\\.\/g, ''\)/, 'binlik noktayı körlemesine silen okuma kalmadı');
  assert.match(k, /value="\$\{ub\.aylikMahsup \? esc\(tlGirdi\(ub\.aylikMahsup\)\)/);
});

test('Portal bağlantısı: MEB öncelikli seçeneği aidat ayarları, ilk kayıt ve Ödemeler penceresinde', () => {
  const h = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(h, /name="ayarUcretsizTuru" value="meb"/); assert.match(h, /<option value="meb">🏛️ MEB öncelikli ücretsiz/);
  assert.match(h, /value="\$\{ub\.meb \? "meb" : ub\.tur\}"/);
  assert.match(h, /ucrYeni = ortakUcretsizBilgisi\(\{ \.\.\.ucrAlanlar, digerUcretler \}\)/);
  const u = readFileSync(new URL('../js/finans/odemeler/ucretsiz.js', import.meta.url), 'utf8');
  assert.match(u, /\['meb', '🏛️ MEB öncelikli ücretsiz'/);
});

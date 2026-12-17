import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {odemePlani, kismiPlani, kartOzeti} from '../js/finans/core.js';
import {ogrenciKaydi, planSatirlari} from '../js/finans/data.js';
import {odemeMatrisi} from '../js/finans/odemeler/cekirdek.js';
import {kismiAlanlari, kismiNeden} from '../js/finans/odemeler/kismi.js';
import {planDurumu} from '../js/finans/payment-plan.js';

const now = new Date('2026-12-09T10:00:00+03:00');
// İpek örneği: yıllık net 333.333 TL (peşin indirimi dahil), 200.000 TL kısmi peşin
const ipek = {baslangicAyi: '2026-09', taksitSayisi: 10, gercekAySayisi: 10, aylikAidat: 37037.04, hesapTuru: 'esit', pesinTuru: 'kismi', pesinIndirimOrani: 10, kismiPesinTutar: 200000, digerUcretler: {egitimMateryali: 5000, okulKiyafeti: 3000}};
const aylar = p => p.satirlar.filter(r => /^\d{4}-\d{2}$/.test(r.id));

test('kısmi peşin: 200.000 peşin Eylül\'den başlayarak 6 ayı kapatır; kalan 133.333 tek seferde', () => {
  const k = kismiPlani(ipek);
  assert.deepEqual([k.net, k.pesin, k.kalan, k.aylik, k.pesinAySayisi, k.sekli, k.ay], [333333, 200000, 133333, 33333, 6, 'tek', '2027-03']);
  const p = odemePlani({aidatAyarlari: ipek}, now), a = aylar(p);
  assert.deepEqual(a.slice(0, 6).map(r => [r.beklenen, r.durum]), Array(6).fill([0, 'pesinKapsar']), 'Eylül–Şubat peşine dahil');
  assert.deepEqual([a[6].id, a[6].beklenen, a[6].kalanOdeme], ['2027-03', 133333, true], 'varsayılan: peşinin kapatmadığı ilk ay');
  assert.deepEqual(a.slice(7).map(r => r.durum), ['kalanKapsar', 'kalanKapsar', 'kalanKapsar']);
  assert.equal(p.satirlar.find(r => r.id === '__pesin').beklenen, 200000);
  assert.equal(p.toplam, 341333, 'peşin + kalan + diğer ödemeler (diğerleri ayrı kalem)');
  assert.equal(p.satirlar.find(r => r.id === 'diger-egitimMateryali').beklenen, 5000, 'diğer ödemeler karışmaz');
});

test('İpek: kalan 133.333 Ocak ayında kapatılır', () => {
  const p = odemePlani({aidatAyarlari: {...ipek, kismiKalanSekli: 'tek', kismiKalanAyi: '2027-01'}, aylikOdemeler: {__pesin: {odenenTutar: 200000, hareketler: [{id: 'h', tutar: 200000, tarih: '2026-09-02'}]}}}, now), a = aylar(p);
  const oca = a.find(r => r.id === '2027-01');
  assert.deepEqual([oca.beklenen, oca.kalanOdeme, oca.durum], [133333, true, 'bekliyor']);
  assert.equal(a.filter(r => r.beklenen > 0).length, 1, 'yalnız Ocak ödenir');
  assert.equal(a.find(r => r.id === '2027-02').durum, 'pesinKapsar'); assert.equal(a.find(r => r.id === '2027-03').durum, 'kalanKapsar');
  assert.equal(p.kalan, 141333); assert.equal(p.geciken, 0);
  assert.equal(kartOzeti({aidatAyarlari: {...ipek, kismiKalanAyi: '2027-01', digerUcretler: {}}, aylikOdemeler: {__pesin: {odenenTutar: 200000}}}, now).secilen.id, '2027-01', 'veli kartı sıradaki açık kalemi gösterir');
  assert.equal(planDurumu(a[0]), 'Peşinden ödendi'); assert.equal(oca.pesindenOdenen, 33333, 'Ocak ayının kendi ücreti peşinden'); assert.equal(planDurumu(a.find(r => r.id === '2027-03')), 'Kalan ödemeye dahil');
});

test('kalan aylara aylık: artan peşin sıradaki aydan düşülür, sonraki aylar anlaşılan ücretle', () => {
  const a = aylar(odemePlani({aidatAyarlari: {...ipek, kismiKalanSekli: 'aylik'}}, now));
  assert.deepEqual(a.map(r => r.beklenen), [0, 0, 0, 0, 0, 0, 33333, 33333, 33333, 33334]);
  const b = aylar(odemePlani({aidatAyarlari: {...ipek, kismiKalanSekli: 'aylik', kismiPesinTutar: 210000}}, now));
  assert.equal(b.slice(6).reduce((t, r) => t + r.beklenen, 0), 123333);
  assert.deepEqual(b.slice(6).map(r => r.beklenen), [23333, 33333, 33333, 33334], 'artan 10.000 Mart\'tan düşer, sonrası tam');
  assert.equal(kismiPlani({...ipek, kismiKalanSekli: 'aylik', kismiPesinTutar: 210000}).aylar['2027-03'].pesinPay, 10000, 'sıradaki ayın peşinden karşılanan kısmı planda');
  assert.equal(b[6].pesindenOdenen, 0, 'peşin tahsil edilmeden peşinden ödenmiş görünmez');
  // Civan: 315.000 / 9 ay (Ekim–Haziran), peşin 98.845 → Ekim-Kasım peşinle, Aralık 6.155, sonra 35.000
  const civan = {baslangicAyi: '2026-10', taksitSayisi: 9, gercekAySayisi: 9, aylikAidat: 35000, pesinTuru: 'kismi', pesinIndirimOrani: 0, kismiPesinTutar: 98845, kismiKalanSekli: 'aylik'};
  const c = aylar(odemePlani({aidatAyarlari: civan, aylikOdemeler: {__pesin: {odenenTutar: 98845, hareketler: [{id: 'h', tutar: 98845, tarih: '2026-09-28'}]}}}, now));
  assert.deepEqual(c.map(r => r.beklenen), [0, 0, 6155, 35000, 35000, 35000, 35000, 35000, 35000]);
  assert.deepEqual(c.map(r => r.pesindenOdenen ?? null), [35000, 35000, 28845, null, null, null, null, null, null]);
  assert.equal(kismiPlani(civan).kalan, 216155);
  const tam = kismiPlani({...ipek, kismiPesinTutar: 333333});
  assert.equal(tam.kalan, 0); assert.equal(tam.pesinAySayisi, 10); assert.equal(tam.ay, '');
});

test('Ödemeler tablosu: Peşin / Kalan hücreleri, kalan ödeme ayı, borç toplamı', () => {
  const o = ogrenciKaydi('ipek', {ogrenciAdSoyad: 'İpek Bölükbaşı'}, {durum: 'aktif', kayit: {sinif: 'Mimoza'}, aidatAyarlari: {...ipek, kismiKalanAyi: '2027-01'}, aylikOdemeler: {__pesin: {odenenTutar: 200000, hareketler: [{id: 'h', tutar: 200000, tarih: '2026-09-02'}]}}, digerOdemeler: {}});
  o.plan = odemePlani(o.veri, now);
  const m = odemeMatrisi({ogrenciler: [o], ...planSatirlari([o], '2026-2027'), bildirimler: []}, {now});
  const x = m.ogrenciler[0];
  assert.equal(x.hucreler['2026-10'].durum, 'pesinKapsar'); assert.equal(x.hucreler['2027-04'].durum, 'kalanKapsar');
  assert.equal(x.hucreler['2027-01'].kalanOdeme, true); assert.equal(x.hucreler['2027-01'].beklenen, 133333);
  assert.equal(x.kismiPesin.ay, '2027-01'); assert.equal(x.geciken, 0);
  assert.equal(x.beklenen, 341333, 'peşin + Ocak kalanı + diğer ödemeler');
  assert.match(kismiNeden(x.hucreler['2027-04'], x.kismiPesin), /Ocak 2027 ayında ₺133\.333,00 tek seferde/);
  assert.equal(m.kolonlar.filter(k => k.tur === 'ay').length, 10, 'tüm aylar sütun olarak görünür');
});

test('kalan ödeme ayarı: doğrulama ve geçmiş', () => {
  const f = kismiAlanlari(ipek, {sekli: 'tek', ay: '2027-01'}, {email: 'm@x', zaman: 'T'});
  assert.deepEqual([f.kismiKalanSekli, f.kismiKalanAyi, f.kismiGecmis[0].yeni], ['tek', '2027-01', 'Ocak 2027 ayında tek seferde']);
  assert.deepEqual([kismiAlanlari(ipek, {sekli: 'aylik', ay: '2027-01'}).kismiKalanAyi], ['']);
  assert.throws(() => kismiAlanlari(ipek, {sekli: 'tek', ay: '2027-08'}), /planındaki aylardan/);
  assert.throws(() => kismiAlanlari({...ipek, pesinTuru: ''}, {sekli: 'tek', ay: '2027-01'}), /kısmi peşin değil/);
  const k = readFileSync(new URL('../js/finans/odemeler/kismi.js', import.meta.url), 'utf8');
  assert.match(k, /tx\.update\(dr, Object\.fromEntries\(Object\.entries\(alanlar\)\.map\(\(\[k, v\]\) => \['aidatAyarlari\.' \+ k, v\]\)\)\)/);
  assert.doesNotMatch(k, /\b(setDoc|deleteDoc|addDoc|writeBatch)\b/);
});

test('Portal bağlantısı: aidat ayarlarında kalan ödeme seçimi, Ödemeler penceresi', () => {
  const h = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(h, /name="ayarKismiKalanSekli" value="tek" checked/); assert.match(h, /id="ayarKismiKalanAyi"/);
  assert.match(h, /kismiKalanSekli: pesinAyar\.tur === "kismi" \? pesinAyar\.kalanSekli : ""/);
  assert.match(h, /kismiKalanSekli: pesinAyar\.kalanSekli, kismiKalanAyi: pesinAyar\.kalanAyi \}/);
  assert.doesNotMatch(h, /girilmeyen aylar kalanı eşit paylaşır/);
  const s = readFileSync(new URL('../js/finans/odemeler/sayfa.js', import.meta.url), 'utf8');
  assert.match(s, /data-kismi>💎 Kalan ödeme ayarı…/); assert.match(s, /kismiPenceresi\(kok, ctx, \{o, veri: veri\?\.veri, yenile\}\)/);
});

test('peşine dahil aylar peşin ödemesinden sırayla pay alır (gösterim; toplamlar değişmez)', () => {
  const plan = o => aylar(odemePlani({aidatAyarlari: {...ipek, kismiKalanAyi: '2027-01'}, aylikOdemeler: {__pesin: {odenenTutar: o}}}, now));
  const tam = plan(200000);
  assert.deepEqual(tam.filter(r => r.kapsar === 'pesin').map(r => r.pesindenOdenen), Array(6).fill(33333), 'Eylül–Şubat, Ocak dahil');
  assert.equal(tam.find(r => r.id === '2027-01').beklenen, 133333, 'Ocak: kendi ücreti peşinden, kalan ödeme bu ayda');
  assert.equal(planDurumu(tam[0]), 'Peşinden ödendi');
  const yarim = plan(100000);
  assert.deepEqual(yarim.filter(r => r.kapsar === 'pesin').map(r => r.pesindenOdenen), [33333, 33333, 33333, 1, 0, 0]);
  assert.equal(planDurumu(yarim[3]), 'Peşinden kısmen ödendi'); assert.equal(planDurumu(yarim[5]), 'Peşine dahil');
  const p = odemePlani({aidatAyarlari: {...ipek, digerUcretler: {}, kismiKalanAyi: '2027-01'}, aylikOdemeler: {__pesin: {odenenTutar: 200000}}}, now);
  assert.deepEqual([p.toplam, p.odenen, p.kalan], [333333, 200000, 133333], 'peşin satırı sayılır, aylara ayrıca eklenmez');
});

test('Aidat sekmesi: kısmi peşin planı, ay şeridi, peşinden ödendi kartları, toplu işaretleme', () => {
  const h = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(h, /function aidatKismiPlani\(\)/); assert.match(h, /id="kismiPlanOnizleme"/);
  assert.match(h, /class="kismi-kalan-secenek"><input type="radio" name="ayarKismiKalanSekli" value="tek" checked/);
  assert.match(h, /toplamBeklenen \+= kp\.pesin;\s*toplamOdenen \+= pesinOdenen;/);
  assert.match(h, /"✓ Peşinden ödendi"/); assert.match(h, /aylik-karti kapsar-kart/);
  assert.match(h, /if \(kismiPl && !\(tutar > 0\)\) continue;/, 'toplu işaretleme peşine dahil ayları atlar');
  assert.match(h, /Tam peşinde aylar ayrıca ödenmez/);
  assert.doesNotMatch(h, /girilmeyen aylar kalanı eşit paylaşır/);
});

test('önbellek: core.js tek sürümle yüklenir, servis çalışanı HTTP önbelleğini atlar', () => {
  const h = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const sw = readFileSync(new URL('../serviceworker.js', import.meta.url), 'utf8');
  assert.match(sw, /fetch\(req, \{ cache: "no-cache" \}\)/);
  const surumler = new Set([...h.matchAll(/js\/finans\/core\.js\?v=(\d+)/g)].map(m => m[1]));
  for (const f of ['odemeler/ucretsiz.js', 'odemeler/kismi.js', 'odemeler/cekirdek.js', 'odemeler/sayfa.js', 'payment-plan.js', 'parent.js', 'muhasebe/hesap.js']) {
    const s = readFileSync(new URL('../js/finans/' + f, import.meta.url), 'utf8');
    for (const m of s.matchAll(/core\.js\?v=(\d+)'/g)) surumler.add(m[1]);
    assert.doesNotMatch(s, /from '\.\.?\/core\.js'/, f + ' sürümsüz core.js içe aktarmasın');
  }
  assert.equal(surumler.size, 1, 'tek core.js sürümü: ' + [...surumler]);
});

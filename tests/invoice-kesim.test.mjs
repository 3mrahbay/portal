import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {KESIM_BAYRAGI, KESIM_ORTAMI, adimlar, adimlarHtml, eylemler, hataMetni, kapatmaYetkili, kesimDurumu, kesimEngeli, kesimYetkili} from '../js/finans/invoices/kesim.js';
import {durdurmaliMi, gonderimAlindi, sirayla, topluAdaylar, uygunMu} from '../js/finans/invoices/toplu.js';

const kesim = readFileSync(new URL('../js/finans/invoices/kesim.js', import.meta.url), 'utf8');
const workspace = readFileSync(new URL('../js/finans/invoices/workspace.js', import.meta.url), 'utf8');
const toplu = readFileSync(new URL('../js/finans/invoices/toplu.js', import.meta.url), 'utf8');
const sayfa = readFileSync(new URL('../js/finans/invoices/sayfa.js', import.meta.url), 'utf8');
const index = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

const hazir = (ek = {}) => ({id: 'a'.repeat(64), version: 3, saved: {version: 3}, stale: false, mevcut: null, amountMinor: 3700000,
  decision: {requirement: 'required', reviewed: true, taxApproved: true, taxRateBps: 1000, servicePeriod: 'Kasım 2026'}, ...ek});

test('kesim yalnız kaydedilmiş, "fatura kesilecek" ve kontrol edilmiş taslaktan', () => {
  assert.equal(kesimEngeli(hazir()), '');
  assert.match(kesimEngeli(hazir({saved: undefined})), /kaydedin/);
  assert.match(kesimEngeli(hazir({version: 0})), /kaydedin/);
  assert.match(kesimEngeli(hazir({stale: true})), /değişti/);
  assert.match(kesimEngeli(hazir({mevcut: {no: 'ARV1'}})), /zaten kesildi/);
  assert.match(kesimEngeli(hazir({decision: {requirement: 'review', reviewed: false, taxApproved: false}})), /Fatura kesilecek/);
  assert.match(kesimEngeli(hazir({decision: {requirement: 'required', reviewed: true, taxApproved: false}})), /kontrol/);
});

test('yetki: kesim kurucu müdür, müdür, muhasebe; belirsiz işi kapatma yalnız kurucu müdür', () => {
  for (const rol of ['kurucu_mudur', 'mudur', 'muhasebe']) assert.equal(kesimYetkili({rol}), true);
  for (const rol of ['ogretmen', 'danisma', 'mudur_yardimcisi', 'egitim_koordinator', undefined]) assert.equal(kesimYetkili({rol}), false);
  assert.equal(kesimYetkili({isAdmin: true}), true);
  assert.equal(kapatmaYetkili({rol: 'kurucu_mudur'}), true);
  assert.equal(kapatmaYetkili({rol: 'muhasebe'}), false);
});

test('sunucu durumları anlaşılır metne çevrilir; iki aşamalı akış', () => {
  const taslak = kesimDurumu({durum: 'olusturuldu', ortam: 'test'});
  assert.match(taslak.baslik, /taslak oluştu/);
  assert.match(taslak.aciklama, /GİB'e henüz gönderilmedi/);
  const gib = kesimDurumu({durum: 'olusturuldu', gibDurumu: 'gonderildi', ortam: 'test', faturaNo: 'ARV2026000000001', ettn: 'x'});
  assert.equal(gib.ton, 'ok');
  assert.equal(gib.testMi, true);
  assert.match(gib.ayrinti, /No ARV2026000000001/);
  assert.match(kesimDurumu({durum: 'belirsiz'}).aciklama, /Yeniden kesmeyin/);
  assert.equal(kesimDurumu({durum: 'yok'}).baslik, 'Henüz kesilmedi');
  assert.equal(hataMetni({message: 'Fatura tarihi bugünden en fazla 7 gün geriye seçilebilir.', details: {kod: 'TARIH_ESKI'}}), 'Fatura tarihi bugünden en fazla 7 gün geriye seçilebilir.');
  assert.match(hataMetni({message: 'internal', details: {kod: 'IC_HATA'}}), /Beklenmeyen/);
});

test('her durumda yalnız güvenli eylemler açık', () => {
  const muh = {rol: 'muhasebe'}, kurucu = {rol: 'kurucu_mudur'};
  const e = (y, c = muh) => Object.entries(eylemler(y, c)).filter(([, v]) => v).map(([k]) => k).sort();
  assert.deepEqual(e({durum: 'yok'}), ['kes']);
  assert.deepEqual(e({durum: 'reddedildi'}), ['kes']);
  assert.deepEqual(e({durum: 'silindi'}), ['kes']);
  assert.deepEqual(e({durum: 'iptal'}), ['kes']);
  assert.deepEqual(e({durum: 'gonderiliyor'}), []);
  assert.deepEqual(e({durum: 'belirsiz'}), []);
  assert.deepEqual(e({durum: 'belirsiz'}, kurucu), ['kapat']);
  assert.deepEqual(e({durum: 'kontrol_gerekli'}), ['sil']);
  assert.deepEqual(e({durum: 'olusturuldu'}), ['gonder', 'sil']);
  assert.deepEqual(e({durum: 'olusturuldu', gibDurumu: 'reddedildi'}), ['gonder', 'sil']);
  assert.deepEqual(e({durum: 'olusturuldu', gibDurumu: 'belirsiz'}), ['gonder']);
  assert.deepEqual(e({durum: 'olusturuldu', gibDurumu: 'gonderiliyor'}), []);
  assert.deepEqual(e({durum: 'olusturuldu', gibDurumu: 'gonderildi'}), []);
  assert.deepEqual(e({durum: 'olusturuldu', gibDurumu: 'gonderildi'}, kurucu), ['iptal']);
});

test('toplu: yalnız kesime hazır taslaklar, sırayla, sorunlu sonuçta durur', async () => {
  const a = hazir({id: 'a'.repeat(64)}), b = hazir({id: 'b'.repeat(64)}), c = hazir({id: 'c'.repeat(64)});
  assert.deepEqual(topluAdaylar([a, hazir({id: 'd'.repeat(64), saved: undefined}), hazir({id: 'e'.repeat(64), mevcut: {no: 'X'}})]).map(d => d.id), [a.id]);
  assert.equal(uygunMu('kes', undefined, {rol: 'muhasebe'}), true);
  assert.equal(uygunMu('kes', {durum: 'olusturuldu'}, {rol: 'muhasebe'}), false);
  assert.equal(uygunMu('gonder', {durum: 'olusturuldu'}, {rol: 'muhasebe'}), true);
  assert.equal(uygunMu('gonder', {durum: 'olusturuldu', gibDurumu: 'belirsiz'}, {rol: 'muhasebe'}), false, 'belirsiz gönderim toplu işlemde seçilemez');

  // Sırayla: istekler tek tek, aralarında bekleme var; ret diğerlerini durdurmaz
  const cagrilar = [], beklemeler = [];
  let r = await sirayla({secilenler: [a, b, c], mod: 'kes', tarih: '2026-12-11', bekle: async ms => { beklemeler.push(ms); },
    cagri: async v => { cagrilar.push(v); return v.taslakId === b.id ? {durum: 'reddedildi'} : {durum: 'olusturuldu'}; }});
  assert.deepEqual(cagrilar.map(v => v.taslakId), [a.id, b.id, c.id]);
  assert.deepEqual(cagrilar[0], {islem: 'kes', taslakId: a.id, surum: 3, faturaTarihi: '2026-12-11'});
  assert.equal(beklemeler.length, 2);
  assert.deepEqual([r.basarili, r.reddedilen, r.durdu], [2, 1, false]);

  // Belirsiz sonuçta hemen durur, kalanlara dokunmaz
  cagrilar.length = 0;
  r = await sirayla({secilenler: [a, b, c], mod: 'kes', tarih: '2026-12-11', bekle: async () => {},
    cagri: async v => { cagrilar.push(v); return {durum: v.taslakId === a.id ? 'belirsiz' : 'olusturuldu'}; }});
  assert.equal(cagrilar.length, 1);
  assert.equal(r.durdu, true);

  // Bağlantı/servis hatasında durur; satıra özel ret hatasında devam eder
  cagrilar.length = 0;
  r = await sirayla({secilenler: [a, b, c], mod: 'gonder', bekle: async () => {},
    cagri: async v => { cagrilar.push(v); const e = new Error('x'); e.details = {kod: v.taslakId === a.id ? 'GONDERILEMEZ' : 'ISBASI_SERVISI'}; throw e; }});
  assert.deepEqual(cagrilar.map(v => v.islem), ['gonder', 'gonder']);
  assert.deepEqual(cagrilar[0], {islem: 'gonder', taslakId: a.id});
  assert.equal(r.durdu, true);

  // Kodsuz (ağ) hatası da durdurur; GİB belirsizi durdurur
  assert.equal(durdurmaliMi({hata: new Error('network'), mod: 'kes'}), true);
  assert.equal(durdurmaliMi({yanit: {durum: 'olusturuldu', gibDurumu: 'belirsiz'}, mod: 'gonder'}), true);
  assert.equal(durdurmaliMi({yanit: {durum: 'olusturuldu', gibDurumu: 'reddedildi'}, mod: 'gonder'}), false);

  // Durdur düğmesi: sıradaki isteğe geçilmez
  let dur = false; cagrilar.length = 0;
  r = await sirayla({secilenler: [a, b, c], mod: 'kes', tarih: '2026-12-11', bekle: async () => { dur = true; }, durduruldu: () => dur,
    cagri: async v => { cagrilar.push(v); return {durum: 'olusturuldu'}; }});
  assert.equal(cagrilar.length, 1);
  assert.equal(r.durdu, true);
});

test('istek sözleşmesi sunucuyla aynı; istemci fatura kaydı yazmaz', () => {
  assert.match(kesim, /httpsCallable\(await guvenliFunctionsGetir\(\), 'isbasiFaturaV1'/);
  assert.match(kesim, /\{islem: 'kes', taslakId: d\.id, surum: d\.version, faturaTarihi: tarih\}/);
  assert.match(kesim, /\{islem: 'durum', taslakId: d\.id\}/);
  assert.match(kesim, /\{islem: 'belirsizKapat', taslakId: d\.id, onay: 'ISBASI_DA_YOK'\}/);
  assert.match(kesim, /\{islem: 'gonder', taslakId: d\.id\}/);
  assert.match(kesim, /\{islem: 'sil', taslakId: d\.id, onay: 'ISBASI_TASLAGINI_SIL'\}/);
  assert.match(kesim, /\{islem: 'iptal', taslakId: d\.id, gerekce: g\}/);
  assert.match(kesim, /\{islem: 'durumlar', taslakIdler: \[d\.id\]\}/);
  assert.match(toplu, /islem: 'durumlar', taslakIdler: adaylar\.slice/);
  for (const k of [kesim, toplu]) assert.doesNotMatch(k, /setDoc|updateDoc|addDoc|runTransaction|deleteDoc|saveDraft/);
  assert.equal(KESIM_ORTAMI, 'test');
  // Gizli bloklar CSS display kuralıyla görünür olmamalı
  assert.match(kesim, /\.ft-kesim \[hidden\],\.fk-toplu \[hidden\]\{display:none!important\}/);
  assert.match(kesim, /İşbaşı TEST ortamı/);
});

test('özellik anahtarı varsayılan kapalı; pencereye kesim bölümü eklenir', () => {
  assert.equal(KESIM_BAYRAGI, 'isbasiFaturaKes');
  assert.match(index, /isbasiFaturaKes: false/);
  assert.match(index, /const yonetilebilir = \["mesajResimEkleme", "isbasiFaturaKes"(, "\w+")*\];/);
  assert.match(workspace, /<section class="ft-bolum ft-kesim" data-kesim hidden><\/section>/);
  assert.match(workspace, /import\('\.\/kesim\.js\?v=7'\)\.then\(m=>m\.kesimBolumu\(dialog\.querySelector\('\[data-kesim\]'\),ctx,d,\{kirli:\(\)=>kirli,yenile:mesaj=>\{bekleyenMesaj=mesaj;dialog\.close\(\);\}\}\)\)/);
  // Kesim bölümündeki alanlar "kaydedilmemiş değişiklik" sayılmaz
  assert.match(workspace, /if\(!e\.target\.closest\('\[data-kesim\]'\)\)kirli=true;/);
  // Toplu fatura düğmesi gizli başlar; yalnız bayrak açıkken görünür
  assert.match(sayfa, /data-toplu hidden>🧾 Toplu fatura</);
  assert.match(sayfa, /import\('\.\/kesim\.js\?v=7'\)\.then\(k => k\.kesimAcikMi\(ctx\)\)/);
  assert.match(toplu, /if \(!\(await kesimAcikMi\(ctx\)\)\) return;/);
});

test('banka eşleştirmesi uyarıdır: yoksa kontrolü engellemez, varsa tutarlı olmalı; parmak izi değişmez', async () => {
  const {candidates, engeller, BANKA_ESLESME_YOK} = await import('../js/finans/invoices/core.js');
  const {draftIssues} = await import('../js/finans/invoices/drafts.js');
  const now = new Date('2026-12-10T12:00:00+03:00');
  const m = {ogrenciId: 'o1', donem: '2026-2027', kalemId: '2026-11', hareketId: 'h1', tutar: 37000, tarih: '2026-12-05', kalem: 'Kasım 2026'};
  const ogr = {id: 'o1', ogrenciKimlik: {adSoyad: 'Ali Veli', tcKimlik: '12345678950'}, veri: {}, plan: {uyarilar: []}};
  const karar = {requirement: 'required', reason: '', servicePeriod: 'Kasım 2026', productCode: 'B00006', taxRateBps: 1000, taxApproved: true, reviewed: true};
  const [yok] = candidates({gelirler: [m], ogrenciler: [ogr], mutabakatlar: []}, now);
  assert.equal(yok.bankaEslesmesiYok, true);
  assert.ok(yok.blockers.includes(BANKA_ESLESME_YOK), 'engel listesi (parmak izi) eskisiyle aynı');
  assert.deepEqual(engeller(yok), []);
  assert.deepEqual(draftIssues(yok, karar), []);
  const kotu = {ogrenciId: 'o1', donem: '2026-2027', kalemId: '2026-11', hareketId: 'h1', bankaReferans: 'R', tahsilatTutar: 36000, bankaTutar: 36000, komisyon: 0};
  const [uyumsuz] = candidates({gelirler: [m], ogrenciler: [ogr], mutabakatlar: [kotu]}, now);
  assert.equal(uyumsuz.bankaEslesmesiYok, false);
  assert.deepEqual(engeller(uyumsuz), [BANKA_ESLESME_YOK]);
  assert.ok(draftIssues(uyumsuz, karar).includes(BANKA_ESLESME_YOK));
  const [iyi] = candidates({gelirler: [m], ogrenciler: [ogr], mutabakatlar: [{...kotu, tahsilatTutar: 37000, bankaTutar: 37000}]}, now);
  assert.deepEqual(iyi.blockers, []);
  assert.match(workspace, /d\.bankaEslesmesiYok&&`<p class="dikkat"><b>Banka eşleştirmesi yok\.<\/b>/);
});

test('GİB gönderimi: imza sırası "gönderildi" gösterilmez; silme ve iptal kapalı', () => {
  const sira = kesimDurumu({durum: 'olusturuldu', gibDurumu: 'kuyrukta', ortam: 'test'});
  assert.equal(sira.ton, 'dikkat');
  assert.equal(sira.baslik, 'İmza sırasında');
  assert.doesNotMatch(sira.aciklama, /resmileşti/);
  assert.equal(sira.kisa, 'Sırada');
  const iletildi = kesimDurumu({durum: 'olusturuldu', gibDurumu: 'gonderildi'});
  assert.equal(iletildi.baslik, "GİB'e iletildi");
  assert.match(iletildi.aciklama, /doğrulandı/);
  const e = (y, c) => Object.entries(eylemler(y, c)).filter(([, v]) => v).map(([k]) => k).sort();
  assert.deepEqual(e({durum: 'olusturuldu', gibDurumu: 'kuyrukta'}, {rol: 'kurucu_mudur'}), []);
  assert.equal(uygunMu('gonder', {durum: 'olusturuldu', gibDurumu: 'kuyrukta'}, {rol: 'muhasebe'}), false);
  assert.equal(gonderimAlindi({gibDurumu: 'kuyrukta'}), true);
  assert.equal(gonderimAlindi({gibDurumu: 'reddedildi'}), false);
  assert.equal(durdurmaliMi({yanit: {durum: 'olusturuldu', gibDurumu: 'kuyrukta'}, mod: 'gonder'}), false);
});

test('adım çizelgesi: yapılan adım ✓ ve kim/ne zaman, sıradaki adım vurgulu, sonrası soluk', () => {
  const hal = y => adimlar(y).map(a => a.hal);
  assert.deepEqual(hal({durum: 'yok'}), ['aktif', 'bekliyor']);
  assert.deepEqual(hal({durum: 'gonderiliyor'}), ['isleniyor', 'bekliyor']);
  assert.deepEqual(hal({durum: 'reddedildi'}), ['hata', 'bekliyor']);
  assert.deepEqual(hal({durum: 'olusturuldu'}), ['tamam', 'aktif']);
  assert.deepEqual(hal({durum: 'olusturuldu', gibDurumu: 'kuyrukta'}), ['tamam', 'uyari']);
  assert.deepEqual(hal({durum: 'olusturuldu', gibDurumu: 'gonderildi'}), ['tamam', 'tamam']);
  assert.deepEqual(hal({durum: 'olusturuldu', gibDurumu: 'reddedildi'}), ['tamam', 'hata']);
  assert.deepEqual(hal({durum: 'iptal'}), ['tamam', 'tamam', 'iptal']);
  const zaman = Date.UTC(2026, 11, 17, 7, 42);   // 10:42 İstanbul
  const [a1, a2] = adimlar({durum: 'olusturuldu', gibDurumu: 'kuyrukta', faturaNo: 'REC2026000000647', kesimZamani: zaman, kesen: 'emrah@okul.com', gibZamani: zaman, gonderen: 'emrah@okul.com'});
  assert.match(a1.not, /No REC2026000000647 · 17 Ara.*10:42 · emrah@okul\.com/);
  assert.match(a2.not, /İmza sırasında · doğrulanıyor · 17 Ara/);
  assert.match(adimlarHtml({durum: 'olusturuldu'}), /data-hal="tamam"[\s\S]*data-hal="aktif"/);
  assert.match(adimlarHtml({durum: 'yok', faturaNo: '<x>'}), /^<ol class="ft-adimlar">/);
});

test('düğmeye basınca: yükleme çubuğu, dönen işaret, işlem adı; gecikmede uyarı; toplu satır satır', async () => {
  for (const etiket of ["İşbaşı'nda taslak oluşturuluyor…", "GİB'e gönderiliyor…", 'İptal ediliyor…', 'Siliniyor…', "İşbaşı'na soruluyor…"]) assert.ok(kesim.includes(etiket), etiket);
  assert.match(kesim, /data-yukleme hidden/);
  assert.match(kesim, /İşbaşı yanıt vermekte gecikiyor/);
  assert.match(kesim, /export const YAVAS_MS = 20000/);
  assert.match(toplu, /İşleniyor…/);
  assert.match(toplu, /Pencereyi kapatmayın/);
  // Toplu: her satır başlamadan önce bildirilir
  const basla = [];
  const a = hazir({id: 'a'.repeat(64)}), b = hazir({id: 'b'.repeat(64)});
  const r = await sirayla({secilenler: [a, b], mod: 'gonder', bekle: async () => {}, basladi: (id, i) => basla.push([id, i]),
    cagri: async () => ({durum: 'olusturuldu', gibDurumu: 'kuyrukta'})});
  assert.deepEqual(basla, [[a.id, 0], [b.id, 1]]);
  assert.deepEqual([r.basarili, r.reddedilen, r.durdu], [2, 0, false]);
});

test('Faturayı Kes görünmüyorsa nedeni ve yapılacak iş yazılır; kesime hazır kayıtta pencere açık kalır', () => {
  assert.match(kesimEngeli(hazir({saved: undefined})), /Taslağı kaydet.*Faturayı Kes” düğmesi burada açılır/);
  assert.match(kesimEngeli(hazir({decision: {requirement: 'required', reviewed: false, taxApproved: false}})), /iki kutu/);
  const engel = kesimEngeli(hazir({saved: undefined}));
  const [a1] = adimlar({durum: 'yok'}, {engel});
  assert.equal(a1.hal, 'aktif');
  assert.equal(a1.not, engel);
  assert.match(adimlar({durum: 'yok'})[0].not, /Faturayı Kes/);
  // Kesilmiş fatura için engel yazısı adımı ezmez
  assert.equal(adimlar({durum: 'olusturuldu'}, {engel})[0].hal, 'tamam');
  assert.match(workspace, /const kesimeHazir=patch\.requirement==='required'&&patch\.reviewed&&patch\.taxApproved/);
  assert.match(workspace, /dialog\.onclose=\(\)=>\{dialog\.remove\(\);if\(bekleyenMesaj\)onSaved\?\.\(bekleyenMesaj\);\};/);
  assert.match(workspace, /Şimdi tarihi kontrol edip “Faturayı Kes”e basabilirsiniz/);
});

test('tahsilat kaydı engeli "kaydedin" yerine gerçek nedenle söylenir (peşin / eski usul kayıt)', () => {
  const eski = hazir({blockers: ['Tekil tahsilat kimliği doğrulanmalı']});
  assert.match(kesimEngeli(eski), /^Bu tahsilattan fatura kesilemez: .*ayrı bir tahsilat hareketi yok/);
  assert.match(kesimEngeli({...eski, saved: undefined}), /ayrı bir tahsilat hareketi yok/, 'kaydedilmemiş olsa da önce kayıt engeli');
  // Banka eşleştirmesi hiç yoksa engel değildir (10 Ara kararı)
  assert.equal(kesimEngeli(hazir({blockers: ['Banka hareketi ile eşleşme doğrulanmalı'], bankaEslesmesiYok: true})), '');
});

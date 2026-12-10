import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {KESIM_BAYRAGI, KESIM_ORTAMI, hataMetni, kapatmaYetkili, kesimDurumu, kesimEngeli, kesimYetkili} from '../js/finans/invoices/kesim.js';

const kesim = readFileSync(new URL('../js/finans/invoices/kesim.js', import.meta.url), 'utf8');
const workspace = readFileSync(new URL('../js/finans/invoices/workspace.js', import.meta.url), 'utf8');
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

test('sunucu durumları anlaşılır metne çevrilir; belirsizde yeniden kesim kapalı', () => {
  const ok = kesimDurumu({durum: 'olusturuldu', ortam: 'test', faturaNo: 'ARV2026000000001', ettn: 'x'});
  assert.equal(ok.ton, 'ok');
  assert.equal(ok.testMi, true);
  assert.match(ok.ayrinti, /No ARV2026000000001/);
  assert.equal(ok.tekrarKesilebilir, false);
  assert.equal(kesimDurumu({durum: 'belirsiz'}).tekrarKesilebilir, false);
  assert.match(kesimDurumu({durum: 'belirsiz'}).aciklama, /Yeniden kesmeyin/);
  assert.equal(kesimDurumu({durum: 'kontrol_gerekli'}).tekrarKesilebilir, false);
  assert.equal(kesimDurumu({durum: 'reddedildi', mesaj: 'Cari hatalı'}).tekrarKesilebilir, true);
  assert.equal(kesimDurumu({durum: 'yok'}).baslik, 'Henüz kesilmedi');
  assert.equal(hataMetni({message: 'Fatura tarihi bugünden en fazla 7 gün geriye seçilebilir.', details: {kod: 'TARIH_ESKI'}}), 'Fatura tarihi bugünden en fazla 7 gün geriye seçilebilir.');
  assert.match(hataMetni({message: 'internal', details: {kod: 'IC_HATA'}}), /Beklenmeyen/);
});

test('istek sözleşmesi sunucuyla aynı; istemci fatura kaydı yazmaz', () => {
  assert.match(kesim, /httpsCallable\(await guvenliFunctionsGetir\(\), 'isbasiFaturaV1'/);
  assert.match(kesim, /\{islem: 'kes', taslakId: d\.id, surum: d\.version, faturaTarihi: tarih\}/);
  assert.match(kesim, /\{islem: 'durum', taslakId: d\.id\}/);
  assert.match(kesim, /\{islem: 'belirsizKapat', taslakId: d\.id, onay: 'ISBASI_DA_YOK'\}/);
  assert.doesNotMatch(kesim, /setDoc|updateDoc|addDoc|runTransaction|deleteDoc|saveDraft/);
  assert.equal(KESIM_ORTAMI, 'test');
  assert.match(kesim, /İşbaşı TEST ortamı/);
});

test('özellik anahtarı varsayılan kapalı; pencereye kesim bölümü eklenir', () => {
  assert.equal(KESIM_BAYRAGI, 'isbasiFaturaKes');
  assert.match(index, /isbasiFaturaKes: false/);
  assert.match(index, /const yonetilebilir = \["mesajResimEkleme", "isbasiFaturaKes"\];/);
  assert.match(workspace, /<section class="ft-bolum ft-kesim" data-kesim hidden><\/section>/);
  assert.match(workspace, /import\('\.\/kesim\.js\?v=1'\)\.then\(m=>m\.kesimBolumu\(dialog\.querySelector\('\[data-kesim\]'\),ctx,d,\{kirli:\(\)=>kirli\}\)\)/);
  // Kesim bölümündeki alanlar "kaydedilmemiş değişiklik" sayılmaz
  assert.match(workspace, /if\(!e\.target\.closest\('\[data-kesim\]'\)\)kirli=true;/);
});

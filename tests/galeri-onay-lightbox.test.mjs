import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { kartKimligi, siraKimlikleri, sonrakiBekleyen, gonderenEpostasi, redNedeniTemizle, redSonrasi, RED_HAZIR_NEDENLER } from '../js/galeri-onay-lightbox.js';

const kok = new URL('..', import.meta.url);
const kayit = (id, durum = 'beklemede', ek = {}) => ({ id, durum, dosyaTipi: 'foto', ...ek });

test('kart kimliği ızgara (onclick) ve klasör (data-*) kartlarından okunur', () => {
  assert.equal(kartKimligi({ dataset: { galleryMediaId: 'k1' } }), 'k1');
  assert.equal(kartKimligi({ dataset: {}, getAttribute: () => "acGaleriLightbox('k2')" }), 'k2');
  assert.equal(kartKimligi({ dataset: {}, getAttribute: () => '' }), '');
});

test('sıra ekrandaki düzeni korur, tekrarı ve veride olmayanı atar', () => {
  const kayitlar = [kayit('a'), kayit('b'), kayit('c')];
  assert.deepEqual(siraKimlikleri(['b', 'x', 'a', 'b', 'c'], kayitlar), ['b', 'a', 'c']);
});

test('karar sonrası önce sonraki, yoksa en yakın önceki bekleyen açılır', () => {
  const sira = ['a', 'b', 'c', 'd'];
  const kayitlar = [kayit('a'), kayit('b', 'onaylandi'), kayit('c'), kayit('d', 'reddedildi')];
  assert.equal(sonrakiBekleyen(sira, 'a', kayitlar), 'c');
  assert.equal(sonrakiBekleyen(sira, 'c', kayitlar), 'a');
  assert.equal(sonrakiBekleyen(['a'], 'a', [kayit('a')]), '');
  assert.equal(sonrakiBekleyen(sira, 'c', [kayit('a', 'onaylandi'), kayit('c', 'onaylandi')]), '');
});

test('gönderen e-postası portal ve ZEKY alanlarından, küçük harfle bulunur', () => {
  assert.equal(gonderenEpostasi({ yukleyenEmail: ' Ogretmen@Okul.com ' }), 'ogretmen@okul.com');
  assert.equal(gonderenEpostasi({ yukleyen: 'Ad Soyad', gonderenEmail: 'b@okul.com' }), 'b@okul.com');
  assert.equal(gonderenEpostasi({ yukleyen: 'Ad Soyad' }), '');
});

test('red nedeni boşluklardan temizlenir ve 500 karakterle sınırlanır', () => {
  assert.equal(redNedeniTemizle('  bulanık \n  fotoğraf '), 'bulanık fotoğraf');
  assert.equal(redNedeniTemizle('x'.repeat(900)).length, 500);
  assert.ok(RED_HAZIR_NEDENLER.length >= 4);
});

function sahteApi(email = 'mudur@okul.com', { guncellemeHatasi = false } = {}) {
  const yazilar = [];
  const fb = {
    doc: (_db, c, id) => ({ c, id }), collection: (_db, c) => ({ c }),
    updateDoc: async (ref, veri) => { if (guncellemeHatasi) throw Object.assign(new Error('izin'), { code: 'permission-denied' }); yazilar.push(['update', ref, veri]); },
    addDoc: async (ref, veri) => { yazilar.push(['add', ref, veri]); return { id: 'n1' }; }
  };
  return { api: { fb, db: {}, state: { currentUser: { email } } }, yazilar };
}

test('red nedeni galeri kaydına yazılır ve gönderen personele bildirim + push gider', async () => {
  const { api, yazilar } = sahteApi();
  const pushlar = [];
  const sonuc = await redSonrasi(kayit('g1', 'reddedildi', { yukleyenEmail: 'ogretmen@okul.com', etkinlikBaslik: 'Bahçe' }), ' Fotoğraf bulanık ', api, { pushGonder: async (...a) => { pushlar.push(a); return { ok: true }; } });
  assert.deepEqual(sonuc, { kaydedildi: true, bildirildi: true, alici: 'ogretmen@okul.com' });
  assert.equal(yazilar[0][0], 'update'); assert.equal(yazilar[0][1].c, 'galeri'); assert.equal(yazilar[0][2].redNedeni, 'Fotoğraf bulanık');
  const bildirim = yazilar[1][2];
  assert.equal(yazilar[1][1].c, 'bildirimler');
  assert.equal(bildirim.aliciEmail, 'ogretmen@okul.com'); assert.equal(bildirim.tip, 'galeri_red');
  assert.equal(bildirim.kaynakId, 'g1'); assert.equal(bildirim.okundu, false); assert.match(bildirim.metin, /Bahçe · Neden: Fotoğraf bulanık/);
  assert.deepEqual(pushlar[0][0], ['ogretmen@okul.com']); assert.equal(pushlar[0][1].tip, 'galeri_red');
});

test('kural reddi nedeni kayda yazmasa da bildirim yine gider; kendi gönderisine bildirim yok', async () => {
  const a = sahteApi('mudur@okul.com', { guncellemeHatasi: true });
  const s1 = await redSonrasi(kayit('g2', 'reddedildi', { yukleyenEmail: 'ogretmen@okul.com' }), 'Yanlış sınıf', a.api, { pushGonder: async () => ({ ok: true }) });
  assert.equal(s1.kaydedildi, false); assert.equal(s1.bildirildi, true);
  const b = sahteApi('mudur@okul.com');
  const s2 = await redSonrasi(kayit('g3', 'reddedildi', { yukleyenEmail: 'MUDUR@okul.com' }), 'Yanlış sınıf', b.api, { pushGonder: async () => { throw new Error('olmamalı'); } });
  assert.equal(s2.bildirildi, false); assert.equal(b.yazilar.filter(x => x[0] === 'add').length, 0);
});

test('pencere: X sağ üstte, gezinme ve karar çubuğu ayrı alanlarda; Düzenle köprüsü global', async () => {
  const html = await readFile(new URL('index.html', kok), 'utf8');
  const a = html.indexOf('<div class="modal-overlay" id="galeriLightbox"'), b = html.indexOf('<!-- ============ SCRIPTS ============ -->', a);
  const isaret = html.slice(a, b);
  for (const id of ['galeriLightboxGezinme', 'galeriLightboxOncekiBtn', 'galeriLightboxSonrakiBtn', 'galeriLightboxKapatBtn', 'galeriLightboxGovde', 'galeriLightboxIcerik', 'galeriLightboxKarar', 'galeriLightboxReddetBtn', 'galeriLightboxOnaylaBtn', 'galeriLightboxDuzenleBtn', 'galeriLightboxIndirBtn']) assert.match(isaret, new RegExp(`id="${id}"`), id);
  // Satır içi onclick modül değişkenine (aktifLightboxOge) erişemez.
  assert.doesNotMatch(isaret, /onclick="aktifLightboxOge/);
  assert.match(html, /window\.galeriLightboxDuzenle = function\(\)/);
  assert.match(html, /import '\.\/js\/galeri-onay-lightbox\.js\?v=1';/);
  const sw = await readFile(new URL('serviceworker.js', kok), 'utf8');
  assert.match(sw, /"\.\/js\/galeri-onay-lightbox\.js\?v=1"/);
});

test('galeriReddet neden sorar, iptalde yazmaz; düzenleme prompt zinciri kullanmaz', async () => {
  const html = await readFile(new URL('index.html', kok), 'utf8');
  const red = html.slice(html.indexOf('window.galeriReddet = async function'), html.indexOf('// Onay bekleyen medya sayısı'));
  assert.match(red, /galeriRedNedeniSor/); assert.match(red, /if \(redNedeni === null\) return false;/); assert.match(red, /galeriRedSonrasi/);
  assert.ok(red.indexOf('redNedeni === null') < red.indexOf('reviewGalleryItem'));
  const duz = html.slice(html.indexOf('window.galeriGonderiDuzenle = async function'), html.indexOf('window.galeriLightboxIndir = async function'));
  assert.doesNotMatch(duz, /prompt\(/); assert.match(duz, /galeriDuzenleFormuAc/);
  assert.match(duz, /=== "onaylandi"\) \{\s*await galeriGozlemOnayiEsitle/);
});

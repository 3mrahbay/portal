import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { eksikDersAnalizi } from '../js/eksik-dersler.mjs';
import { tabloHtml, dersKartlariHtml, cocukKartlariHtml, isiHaritasiHtml, yetkiliMi, analizHazirla, varsayilanKaynak } from '../moduller/eksik-dersler.js';

const oku = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const alanlar = [
  { id: 'pratik', ad: 'Pratik Yaşam', renk: '#7CB97C', gruplar: [{ ad: 'Döküm', dersler: ['Kuru döküm', 'Sulu döküm'] }] },
  { id: 'duyu', ad: 'Duyu', gruplar: [{ ad: 'Görsel', dersler: ['Pembe kule'] }] }
];
const ogrenciler = [
  { id: 'a', ad: 'Ada', sinif: 'Lavanta' }, { id: 'b', ad: 'Bora', sinif: 'Lavanta' }, { id: 'c', ad: '<Cem>', sinif: 'Lavanta' }
];
const gelisimler = {
  a: { montessori: { kayitlar: { 'pratik__Döküm__Kuru döküm': 'U', 'duyu__Görsel__Pembe kule': 'S' }, tarihler: { 'duyu__Görsel__Pembe kule': '2026-10-01' } } },
  b: { montessori: { kayitlar: { 'pratik__Döküm__Kuru döküm': 'T' } } },
  c: {}
};

test('ortak çekirdek ZEKY ile birebir aynı (başlık satırı hariç)', () => {
  const portal = oku('js/eksik-dersler.mjs').split('\n').slice(1).join('\n');
  let zeky;
  try { zeky = readFileSync(new URL('../../../zeky-app/www/js/eksik-dersler.mjs', import.meta.url), 'utf8'); }
  catch { return; }                                // ZEKY deposu yanında değilse atla
  assert.equal(portal, zeky.split('\n').slice(zeky.startsWith('// ORTAK') ? 1 : 0).join('\n'));
});

test('yalnız yönetim ve eğitim koordinatörü görür', () => {
  for (const rol of ['kurucu_mudur', 'mudur', 'mudur_yardimcisi', 'egitim_koordinator']) assert.ok(yetkiliMi({ rol }));
  for (const rol of ['ogretmen', 'muhasebe', 'danisma', 'pdr', 'ingilizce_ogretmeni', '', null]) assert.ok(!yetkiliMi({ rol }));
  assert.ok(yetkiliMi({ rol: '', isAdmin: true }));
  const index = oku('index.html');
  assert.match(index, /eksikDers:\s*\["kurucu_mudur", "mudur", "mudur_yardimcisi", "egitim_koordinator", "egitim_koordinatoru"\]/);
  assert.match(index, /egitim:\s*\{ tablar: \["egitim", "eksikDers"[\],]/);
  assert.match(index, /id="tab-eksikDers"[\s\S]{0,200}id="eksikDersKok"/);
  assert.match(index, /modulYukle\("eksik-dersler"\)\.then\(m => m && m\.panelKur\("eksikDersKok"\)\)/);
  assert.doesNotMatch(oku('moduller/eksik-dersler.js'), /setDoc|updateDoc|addDoc|deleteDoc|writeBatch|runTransaction/, 'salt okunur');
});

test('ders × çocuk tablosu durumları ve akrandan geri işaretini çizer, metni kaçırır', () => {
  const a = eksikDersAnalizi({ disiplin: 'montessori', alanlar, ogrenciler, gelisimler, bugun: new Date(2026, 11, 4) });
  const html = tabloHtml(a, ogrenciler);
  assert.match(html, /ed-h U/);
  assert.match(html, /ed-h T/);
  assert.match(html, /ed-h S durgun/, 'Ada: Pembe kule 60+ gündür sunuldu');
  assert.match(html, /ed-h akran/, 'Cem: Kuru döküm sınıfın 2/3\'üne sunulmuş');
  assert.match(html, /&lt;Cem&gt;/);
  assert.doesNotMatch(html, /<Cem>/);
  assert.match(html, /Pratik Yaşam[\s\S]*Duyu/, 'müfredat sırası korunur');
});

test('kart ve ısı haritası görünümleri boş olmayan çıktı verir', () => {
  const a = eksikDersAnalizi({ disiplin: 'montessori', alanlar, ogrenciler, gelisimler, bugun: '2026-12-04' });
  const adlar = Object.fromEntries(ogrenciler.map(o => [o.id, o]));
  assert.match(dersKartlariHtml(a, adlar), /çocuğa sunulmadı/);
  assert.match(cocukKartlariHtml(a), /akranından geride/);
  assert.match(isiHaritasiHtml(a), /%50|%0/);
});

test('sınıf ve Değerler+ katılım süzgeci', () => {
  const durum = { program: 'degerlerPlus', sinif: '', gun: 30, gelisim: {}, dpKatilim: new Set(['b']),
    ogrenciler: ogrenciler.concat([{ id: 'd', ad: 'Defne', sinif: 'Yasemin' }]), alanlar: { degerlerPlus: alanlar } };
  assert.deepEqual(analizHazirla(durum).ogr.map(o => o.id), ['b']);
  durum.program = 'montessori'; durum.alanlar.montessori = alanlar; durum.sinif = 'Yasemin';
  assert.deepEqual(analizHazirla(durum).ogr.map(o => o.id), ['d']);
});

test('PWA modülü ve çekirdeği önbelleğe alır', () => {
  const sw = oku('serviceworker.js');
  const surum = oku('index.html').match(/window\.PORTAL_SURUM = "([^"]+)"/)[1];
  assert.ok(sw.includes(`"./moduller/eksik-dersler.js?v=${surum}"`));
  assert.ok(sw.includes('"./js/eksik-dersler.mjs?v=2"'));
  assert.match(oku('moduller/eksik-dersler.js'), /eksik-dersler\.mjs\?v=2'/);
});

test('okunamayan gelişim kaydı "sunulmadı" sayılmaz; kaynak hatayı ok:false döndürür', async () => {
  const durum = { program: 'montessori', sinif: '', gun: 30, alanlar: { montessori: alanlar },
    ogrenciler, gelisim: { a: gelisimler.a, b: gelisimler.b }, okunamayan: new Set(['c']) };
  const { ogr, tumu, okunamayan, a } = analizHazirla(durum, new Date(2026, 11, 4));
  assert.deepEqual(okunamayan, ['c']);
  assert.deepEqual(ogr.map(o => o.id), ['a', 'b']);
  assert.equal(tumu.length, 3);
  assert.equal(a.ozet.eksikVeri, true);
  const html = tabloHtml(a, ogr);
  assert.doesNotMatch(html, /Cem/, 'okunamayan öğrenci tabloda sunulmadı olarak çizilmez');
  assert.doesNotMatch(html, /<td><span class="ed-h akran/);

  const hata = Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' });
  const api = { db: {}, state: {}, ogrenciDurum: () => 'aktif',
    fb: { doc: (_db, c, id) => ({ c, id }), getDoc: async ref => { if (ref.c === 'ogrenciGelisim') throw hata; return { exists: () => false }; } } };
  const k = varsayilanKaynak(api);
  assert.deepEqual(await k.gelisim('x'), { ok: false, hata: 'permission-denied' });
  api.fb.getDoc = async () => ({ exists: () => false });
  assert.deepEqual(await k.gelisim('x'), { ok: true, veri: {} }, 'kayıt yok ≠ okuma hatası');
  const kaynakMetni = oku('moduller/eksik-dersler.js');
  assert.match(kaynakMetni, /hepsiOkunamadi/);
  assert.match(kaynakMetni, /Okunamayanları tekrar dene/);
});

test('yalnız aktif dönem öğrencileri: dönem kaydı olmayan eski öğrenci listeye girmez', async () => {
  const { aktifDonemOgrencileri } = await import('../moduller/eksik-dersler.js');
  const getOgrenciDurum = (o, a) => (a && a.durum) || o.durum || 'aktif';   // index.html ile aynı öncelik
  const state = {
    ogrenciList: [
      { id: 'yeni', ogrenciAdSoyad: 'Yeni Öğrenci', sinif: 'Eski sınıf' },
      { id: 'eski', ogrenciAdSoyad: 'Geçen Yıl Mezun' },                 // bu dönem kaydı yok
      { id: 'arsiv', ogrenciAdSoyad: 'Arşivli', durum: 'aktif' },
      { id: 'basvuru', ogrenciAdSoyad: 'Başvuru' }
    ],
    ayarListesi: {
      yeni: { durum: 'aktif', kayit: { sinif: 'Lavanta' } },
      arsiv: { durum: 'arsiv' },
      basvuru: { durum: 'basvuru' }
    }
  };
  const liste = aktifDonemOgrencileri(state, getOgrenciDurum);
  assert.deepEqual(liste.map(o => o.id), ['yeni']);
  assert.equal(liste[0].sinif, 'Lavanta', 'sınıf bu dönemin kaydından okunur');
  assert.deepEqual(aktifDonemOgrencileri(state, undefined), [], 'durum fonksiyonu yoksa kimse aktif sayılmaz');

  const k = (await import('../moduller/eksik-dersler.js')).varsayilanKaynak({
    db: {}, fb: {}, ogrenciDurum: getOgrenciDurum, state: { ...state, ogrenciVerileriHazirMi: false } });
  assert.equal(k.ogrenciler(), null, 'dönem bilgisi yüklenmeden liste verilmez');
});

test('portalın diğer aktif görünümleri eski öğrencileri sızdırmaz', () => {
  const index = oku('index.html');
  assert.doesNotMatch(index, /aktifOgrenciler = \[\.\.\.ogrenciList\]/, '"hepsini göster" yedeği kaldırıldı');
  assert.doesNotMatch(index, /getOgrenciDurum\(o, ayarListesi\?\.\[o\.id\]\) === "aktif"/);
  const galeri = oku('js/portal-galeri-etkilesim.js');
  assert.doesNotMatch(galeri, /ayarListesi\?\.\[child\.id\] \|\| \{\}/);
  assert.match(galeri, /if \(!settings \|\| !api\.ogrenciDurum/);
});

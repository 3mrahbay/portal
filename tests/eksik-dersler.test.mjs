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
  assert.match(index, /egitim:\s*\{ tablar: \["egitim", "eksikDers"\]/);
  assert.match(index, /id="tab-eksikDers"[\s\S]{0,200}id="eksikDersKok"/);
  assert.match(index, /modulYukle\("eksik-dersler"\)\.then\(m => m && m\.panelKur\("eksikDersKok"\)\)/);
  assert.doesNotMatch(oku('moduller/eksik-dersler.js'), /setDoc|updateDoc|addDoc|deleteDoc|writeBatch|runTransaction/, 'salt okunur');
});

test('ders × çocuk tablosu S/T/U ve "henüz kayıt yok" çizer; son kayıt yalnız bilgi; metni kaçırır', () => {
  const a = eksikDersAnalizi({ disiplin: 'montessori', alanlar, ogrenciler, gelisimler, bugun: new Date(2026, 11, 4) });
  const html = tabloHtml(a, ogrenciler);
  assert.match(html, /ed-h U/);
  assert.match(html, /ed-h T/);
  assert.match(html, /class="ed-h S" title="Ada · Sunuldu · Son kayıt: 01\.10\.2026 · 64 gün önce"/);
  assert.match(html, /class="ed-h yok" title="&lt;Cem&gt; · Henüz sunum kaydı yok"/);
  assert.doesNotMatch(html, /akran|durgun|ilerlemiyor|Sunulmadı/i, 'akran ve tarih kaynaklı hüküm yok');
  assert.match(html, /&lt;Cem&gt;/);
  assert.doesNotMatch(html, /<Cem>/);
  assert.match(html, /Pratik Yaşam[\s\S]*Duyu/, 'müfredat sırası korunur');
});

test('kart ve alan özeti görünümleri bireysel ve nötr çıktı verir', () => {
  const a = eksikDersAnalizi({ disiplin: 'montessori', alanlar, ogrenciler, gelisimler, bugun: '2026-12-04' });
  const adlar = Object.fromEntries(ogrenciler.map(o => [o.id, o]));
  const ders = dersKartlariHtml(a, adlar);
  assert.match(ders, /Sunum kaydı: 2 \/ 3 çocuk/);
  assert.match(ders, /Henüz sunum kaydı yok/);
  const cocuk = cocukKartlariHtml(a);
  assert.match(cocuk, /Sunum kaydı: 2 \/ 3 ders/);
  assert.match(cocuk, /Son kayıt: 01\.10\.2026/);
  assert.match(cocuk, /Süren çalışmalar/);
  const ozet = isiHaritasiHtml(a);
  assert.match(ozet, /1\/2/);
  assert.doesNotMatch(ozet, /%|#FBD5D5|#2F855A/, 'renk eşiği ve yüzde yok');
  for (const h of [ders, cocuk, ozet]) assert.doesNotMatch(h, /akran|ilerlemiyor|geride/i);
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
  assert.ok(sw.includes('"./js/eksik-dersler.mjs?v=3"'));
  assert.match(oku('moduller/eksik-dersler.js'), /eksik-dersler\.mjs\?v=3'/);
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
  assert.doesNotMatch(html, /Cem/, 'okunamayan öğrenci tabloda "kayıt yok" olarak çizilmez');
  assert.equal(a.ozet.kayitYok, a.dersler.reduce((t, d) => t + d.kayitYok.length, 0));
  assert.ok(a.dersler.every(d => !d.kayitYok.includes('c')), 'okunamayan sayımlara girmez');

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

// ── Bireysel takip (5 Ara 2026): akran karşılaştırması yok ──────────────
const tekDers = [{ id: 'py', ad: 'Pratik Yaşam', gruplar: [{ ad: 'G', dersler: ['Su dökme'] }] }];
const SU = 'py__G__Su dökme';
const kayit = (v, t) => ({ montessori: { kayitlar: v ? { [SU]: v } : {}, tarihler: t ? { [SU]: t } : {} } });
const sinif = n => Array.from({ length: n }, (_, i) => ({ id: 'k' + i, ad: 'Deneme ' + i, sinif: 'Lavanta' }));
const sinifKaydi = { k0: kayit('S'), k1: kayit('T'), k2: kayit('U'), k3: kayit(), k4: kayit(), k5: kayit() };

test('3/5 ve 3/6: başka çocuk eklenince örnek çocuğun sonucu değişmez', () => {
  const sonuc = n => {
    const a = eksikDersAnalizi({ disiplin: 'montessori', alanlar: tekDers, ogrenciler: sinif(n), gelisimler: sinifKaydi, bugun: '2026-12-05' });
    const { kayitli, dersSayisi, S, T, U, kayitYoklar, surenler, sonKayit } = a.cocuklar.find(c => c.id === 'k3');
    return { kayitli, dersSayisi, S, T, U, kayitYoklar, surenler, sonKayit, html: cocukKartlariHtml(a).match(/<h4>Deneme 3[\s\S]*?<\/div>\s*<\/div>/)[0] };
  };
  assert.deepEqual(sonuc(5), sonuc(6));
  const a = eksikDersAnalizi({ disiplin: 'montessori', alanlar: tekDers, ogrenciler: sinif(5), gelisimler: sinifKaydi, bugun: '2026-12-05' });
  assert.ok(!('akrandanGeri' in a.ozet) && !('akrandanGeri' in a.dersler[0]) && !('akrandanGeri' in a.cocuklar[0]));
});

test('çocuklar sınıf + ada göre sıralanır; eksik kayıt sayısı sırayı değiştirmez', () => {
  const ogr = [{ id: 'z', ad: 'Zeynep', sinif: 'Lavanta' }, { id: 'b', ad: 'Bulut', sinif: 'Mimoza' }, { id: 'c', ad: 'Can', sinif: 'Lavanta' }];
  const g = { z: kayit('U'), b: kayit(), c: kayit() };
  const a = eksikDersAnalizi({ disiplin: 'montessori', alanlar: tekDers, ogrenciler: ogr, gelisimler: g });
  assert.deepEqual(a.cocuklar.map(c => c.id), ['c', 'z', 'b']);
  assert.deepEqual(a.dersler[0].kayitYok, ['c', 'b']);
  const ikiAlan = eksikDersAnalizi({ disiplin: 'montessori', alanlar, ogrenciler, gelisimler: { c: gelisimler.a } });
  assert.deepEqual(ikiAlan.dersler.map(d => d.ders), ['Kuru döküm', 'Sulu döküm', 'Pembe kule'], 'müfredat sırası');
});

test('işaret yok / S / T / U ayrı kalır; eski veya eksik tarih hükme dönüşmez', () => {
  const ogr = sinif(4);
  const g = { k0: kayit(), k1: kayit('S', '2025-01-10'), k2: kayit('T'), k3: kayit('U', 'bozuk') };
  const a = eksikDersAnalizi({ disiplin: 'montessori', alanlar: tekDers, ogrenciler: ogr, gelisimler: g, bugun: '2026-12-05' });
  const d = a.dersler[0];
  assert.deepEqual([d.kayitYok, d.sunuldu, d.tekrar, d.ustalasti], [['k0'], ['k1'], ['k2'], ['k3']]);
  assert.deepEqual(d.tarihler, { k1: { tarih: '2025-01-10', gun: 694 } }, 'geçersiz tarih gösterilmez');
  const k1 = a.cocuklar.find(c => c.id === 'k1');
  assert.deepEqual(k1.surenler, [{ anahtar: SU, durum: 'S', tarih: '2025-01-10', gun: 694 }]);
  assert.equal(a.cocuklar.find(c => c.id === 'k2').sonKayit, null);
  const html = cocukKartlariHtml(a) + tabloHtml(a, ogr) + dersKartlariHtml(a, Object.fromEntries(ogr.map(o => [o.id, o])));
  assert.match(html, /10\.01\.2025 · 694 gün önce/);
  assert.doesNotMatch(html, /ilerlemiyor|zorlanıyor|bekliyor|gecikmiş/i);
});

test('okuma hatası ayrı gösterilir; tekrar okumada normal durum gelir', () => {
  const durum = { program: 'montessori', sinif: '', alanlar: { montessori: tekDers }, ogrenciler: sinif(3),
    gelisim: { k0: kayit('S'), k1: kayit() }, okunamayan: new Set(['k2']) };
  let r = analizHazirla(durum, new Date(2026, 11, 5));
  assert.deepEqual(r.okunamayan, ['k2']);
  assert.deepEqual(r.a.dersler[0].kayitYok, ['k1']);
  assert.equal(r.a.ozet.kayitYok, 1);
  durum.okunamayan.delete('k2'); durum.gelisim.k2 = kayit('T', '2026-12-01');
  r = analizHazirla(durum, new Date(2026, 11, 5));
  assert.deepEqual(r.a.dersler[0].tekrar, ['k2']);
  assert.equal(r.a.ozet.eksikVeri, false);
});

test('yıllık havuz listelenir ama gecikmiş sayılmaz; aylık programda gelecek hafta listelenmez', () => {
  const a = eksikDersAnalizi({ disiplin: 'montessori', alanlar, ogrenciler, gelisimler: {}, bugun: '2026-12-05' });
  assert.equal(a.yillikHavuz, true);
  assert.equal(a.zamaniGelenDers, a.dersSayisi);
  const aylik = eksikDersAnalizi({ disiplin: 'orman', ogrenciler, gelisimler: {}, bugun: new Date(2026, 11, 5),
    alanlar: [{ id: 'aralik', ad: 'Aralık', gruplar: [{ ad: 'H1 · A', dersler: ['Bu hafta'] }, { ad: 'H3 · B', dersler: ['Gelecek hafta'] }] }] });
  assert.deepEqual(aylik.dersler.map(d => d.ders), ['Bu hafta']);
  assert.equal(aylik.yillikHavuz, false);
});

test('ekran ve çekirdekte akran eşiği, akran etiketi ve "ilerlemiyor" hükmü kalmadı', () => {
  for (const f of ['js/eksik-dersler.mjs', 'moduller/eksik-dersler.js']) {
    const kod = oku(f).split('\n').filter(l => !l.trim().startsWith('//')).join('\n');
    assert.doesNotMatch(kod, /akranEsik|akrandanGeri|Akranından|akranından|İlerlemiyor|ilerlemiyor|durgunGun|0\.6\b|%60/, f);
  }
  assert.doesNotMatch(oku('moduller/eksik-dersler.js'), /edGun|Bekleme süresi/);
});

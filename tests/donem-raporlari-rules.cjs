// Dönem sonu raporları güvenlik kuralı denemesi. Yalnız sahte kayıtlarla, yerel emülatörde çalışır.
// Kullanım (aday kurallar: node security/prepare-donem-raporlari-rules.mjs canli.rules aday.rules):
//   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 DONEM_RAPOR_RULES_FILE=aday.rules node tests/donem-raporlari-rules.cjs
const { initializeTestEnvironment, assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const fb = require('firebase/firestore');
const fs = require('node:fs');
(async () => {
  const endpoint = process.env.FIRESTORE_EMULATOR_HOST;
  if (!/^127\.0\.0\.1:\d+$/.test(endpoint || '') || !process.env.DONEM_RAPOR_RULES_FILE) throw Error('Yerel emülatör ve aday kural dosyası gerekli');
  const [host, port] = endpoint.split(':');
  const env = await initializeTestEnvironment({ projectId: 'demo-donem-raporu', firestore: { host, port: +port, rules: fs.readFileSync(process.env.DONEM_RAPOR_RULES_FILE, 'utf8') } });
  const roller = { kurucu: 'kurucu_mudur', mudur: 'mudur', koord: 'egitim_koordinator', myrd: 'mudur_yardimcisi', ogrA: 'ogretmen', yrdA: 'yardimci_ogretmen', ogrB: 'ogretmen', pdr: 'pdr', ing: 'ingilizce_ogretmeni', muh: 'muhasebe', ormA: 'orman_ogretmeni', ormB: 'orman_ogretmeni', degA: 'degerler_ogretmeni' };
  const eposta = k => k.toLowerCase() + '@example.test';
  const db = k => env.authenticatedContext(k, { email: eposta(k) }).firestore();
  const veli = env.authenticatedContext('veli1', { email: 'veli@example.test' }).firestore();
  const ID = 'cocukA__2026-2027__1', IDB = 'cocukB__2026-2027__1';
  const rapor = (k, ek = {}) => ({
    ogrenciId: 'cocukA', ogrenciAd: 'Örnek A', sinif: 'Lavanta', donem: '2026-2027', yariyil: '1', tur: 'ana', durum: 'taslak',
    secimler: { m_mat: 'mat__Sayılar__Banka Oyunu' }, cumleler: {}, profil: { odak: 3 }, ilgi: { m_mat: 4 }, ozelIlgi: '', mektup: 'Sevgili aile',
    guclu: [], destek: [], ev: [], ogretmenler: 'Öğretmen A', surum: 1, guncelleyen: eposta(k), guncellendi: fb.serverTimestamp(), ...ek
  });
  let n = 0; const ok = async p => { await assertSucceeds(p); n++; }, no = async p => { await assertFails(p); n++; };
  const ref = (d, id = ID) => fb.doc(d, 'donemRaporlari', id);
  try {
    await env.clearFirestore();
    await env.withSecurityRulesDisabled(async c => {
      const d = c.firestore();
      await fb.setDoc(fb.doc(d, 'ayarlar', 'donem'), { aktif: '2026-2027' });
      for (const [k, rol] of Object.entries(roller)) await fb.setDoc(fb.doc(d, 'personeller', eposta(k)), { rol, durum: 'aktif', siniflar: ['ogrB', 'ormB'].includes(k) ? ['Yasemin'] : (['ogrA', 'yrdA', 'ormA', 'degA', 'ing'].includes(k) ? ['Lavanta'] : []) });
      await fb.setDoc(fb.doc(d, 'ogrenciler', 'cocukA'), { sinif: 'Lavanta', veliEmail: 'veli@example.test' });
      // Gerçek hesaplardaki gibi UID kimlik eşlemesi (kural maliyeti daha yüksek yol); KIMLIKSIZ=1 ile kapatılır.
      if (!process.env.KIMLIKSIZ) for (const k of Object.keys(roller)) await fb.setDoc(fb.doc(d, 'kullaniciKimlikleri', k), { aktif: true, primaryProfile: 'personel', refEmail: eposta(k), profiles: { personel: { refEmail: eposta(k), aktif: true } } });
      await fb.setDoc(fb.doc(d, 'ogrenciler', 'cocukB'), { sinif: 'Yasemin' });
    });
    // Belge yokken okuma (ilk açılış)
    await ok(fb.getDoc(ref(db('ogrA')))); await ok(fb.getDoc(ref(db('koord')))); await ok(fb.getDoc(ref(db('myrd'))));
    await no(fb.getDoc(ref(db('ogrB')))); await no(fb.getDoc(ref(db('pdr')))); await no(fb.getDoc(ref(db('ing')))); await no(fb.getDoc(ref(db('muh')))); await no(fb.getDoc(ref(veli)));
    // Oluşturma
    await no(fb.setDoc(ref(db('ogrB')), rapor('ogrB')));                          // başka sınıf
    await no(fb.setDoc(ref(db('ogrA')), rapor('ogrA', { durum: 'onaylandi' }))); // öğretmen onaylayamaz
    await no(fb.setDoc(ref(db('ogrA')), rapor('ogrA', { onaylayan: eposta('ogrA') })));
    await no(fb.setDoc(ref(db('ogrA')), rapor('ogrA', { guncelleyen: 'baska@example.test' })));
    await no(fb.setDoc(ref(db('ogrA')), rapor('ogrA', { pdr: { not: 'x' } })));   // izinsiz alan
    await no(fb.setDoc(ref(db('ogrA'), IDB), rapor('ogrA')));                     // kimlik/öğrenci uyuşmuyor
    await no(fb.setDoc(ref(db('myrd')), rapor('myrd')));                          // müdür yrd. yalnız okur
    await ok(fb.setDoc(ref(db('ogrA')), { ...rapor('ogrA'), olusturan: eposta('ogrA'), olusturuldu: fb.serverTimestamp() }));
    // Okuma (belge varken)
    await ok(fb.getDoc(ref(db('yrdA')))); await ok(fb.getDoc(ref(db('kurucu')))); await no(fb.getDoc(ref(db('ogrB')))); await no(fb.getDoc(ref(veli)));
    // Güncelleme
    await ok(fb.updateDoc(ref(db('yrdA')), { mektup: 'Yeni', secimler: {}, guncelleyen: eposta('yrdA'), guncellendi: fb.serverTimestamp() }));
    await ok(fb.updateDoc(ref(db('ogrA')), { secimler: { m_mat: { anahtar: 'mat__Sayılar__Banka Oyunu', foto: 'galeri123' }, m_dil: 'dil__Okuma__Kum Harfler' }, guncelleyen: eposta('ogrA') })); // resim seçimi
    await ok(fb.updateDoc(ref(db('ogrA')), { durum: 'onayda', guncelleyen: eposta('ogrA'), guncellendi: fb.serverTimestamp() }));
    await no(fb.updateDoc(ref(db('ogrA')), { durum: 'onaylandi', guncelleyen: eposta('ogrA') }));
    await no(fb.updateDoc(ref(db('ogrA')), { olusturan: eposta('ogrB'), guncelleyen: eposta('ogrA') }));
    await no(fb.updateDoc(ref(db('ogrA')), { ogrenciId: 'cocukB', guncelleyen: eposta('ogrA') }));
    await no(fb.updateDoc(ref(db('ogrB')), { mektup: 'x', guncelleyen: eposta('ogrB') }));
    await no(fb.updateDoc(ref(db('pdr')), { mektup: 'x', guncelleyen: eposta('pdr') }));
    await ok(fb.updateDoc(ref(db('koord')), { durum: 'onaylandi', onaylayan: eposta('koord'), onayTarihi: '2026-12-20T10:00:00Z', guncelleyen: eposta('koord') }));
    await no(fb.updateDoc(ref(db('ogrA')), { mektup: 'onaydan sonra', guncelleyen: eposta('ogrA') })); // onaylı rapora dokunamaz
    await no(fb.updateDoc(ref(db('ogrA')), { durum: 'taslak', guncelleyen: eposta('ogrA') }));
    await ok(fb.updateDoc(ref(db('mudur')), { durum: 'verildi', verildiTarihi: '2026-12-26T10:00:00Z', guncelleyen: eposta('mudur') }));
    await no(fb.updateDoc(ref(db('kurucu')), { durum: 'yayinda', guncelleyen: eposta('kurucu') })); // 2. aşama durumu henüz yok
    await ok(fb.updateDoc(ref(db('kurucu')), { durum: 'taslak', guncelleyen: eposta('kurucu') }));
    await ok(fb.updateDoc(ref(db('ogrA')), { mektup: 'geri alındıktan sonra', guncelleyen: eposta('ogrA') }));
    // Silme
    await no(fb.deleteDoc(ref(db('ogrA')))); await no(fb.deleteDoc(ref(db('koord')))); await ok(fb.deleteDoc(ref(db('mudur'))));
    // ── Program raporları
    const PID = 'cocukA__2026-2027__1__orman';
    const prog = (k, ek = {}) => ({ ogrenciId: 'cocukA', ogrenciAd: 'Örnek A', sinif: 'Lavanta', donem: '2026-2027', yariyil: '1', tur: 'orman', durum: 'taslak',
      hazirlayan: 'Orman Eğitmeni', not: '', ozet: '', kareler: [{ anahtar: '2026-10__H1__Yaprak', foto: 'g1' }], notSec: ['2026-10__H1'], davranislar: {}, kelimeler: {}, kaliplar: [], beceriler: {}, surum: 1,
      guncelleyen: eposta(k), guncellendi: fb.serverTimestamp(), ...ek });
    const pref = (d, id = PID) => fb.doc(d, 'donemRaporlari', id);
    await ok(fb.getDoc(pref(db('ormA'))));                                         // belge yokken kendi programı
    await no(fb.getDoc(pref(db('ormB'))));                                         // başka sınıfın orman öğretmeni
    await no(fb.getDoc(pref(db('degA'))));                                         // başka programın öğretmeni
    await no(fb.getDoc(fb.doc(db('ormA'), 'donemRaporlari', 'cocukA__2026-2027__1'))); // ana raporu okuyamaz
    await no(fb.getDoc(pref(db('pdr')))); await no(fb.getDoc(pref(veli)));
    await no(fb.setDoc(pref(db('degA')), prog('degA')));                           // değerler öğretmeni orman raporu yazamaz
    await no(fb.setDoc(pref(db('ormA')), prog('ormA', { durum: 'onaylandi' })));
    await no(fb.setDoc(pref(db('ormA')), prog('ormA', { kareler: [1, 2, 3, 4] })));  // en fazla 3 fotoğraf
    await no(fb.setDoc(pref(db('ormA')), prog('ormA', { mektup: 'x' })));          // izinsiz alan
    await no(fb.setDoc(pref(db('ormA')), prog('ormA', { tur: 'ana' })));          // ana rapor kılığında
    await no(fb.setDoc(pref(db('ormA'), 'cocukA__2026-2027__1__degerler'), prog('ormA')));  // kimlik ile tür uyuşmaz
    await no(fb.setDoc(pref(db('myrd')), prog('myrd')));
    await ok(fb.setDoc(pref(db('ormA')), { ...prog('ormA'), olusturan: eposta('ormA'), olusturuldu: fb.serverTimestamp() }));
    await ok(fb.getDoc(pref(db('ogrA')))); await ok(fb.getDoc(pref(db('myrd'))));   // sınıf öğretmeni, müdür yrd. okur
    await ok(fb.updateDoc(pref(db('ogrA')), { not: 'Sınıf öğretmeni ekledi', guncelleyen: eposta('ogrA') }));
    await ok(fb.updateDoc(pref(db('ormA')), { durum: 'tamam', kelimeler: {}, guncelleyen: eposta('ormA') }));
    await no(fb.updateDoc(pref(db('ormA')), { tur: 'degerler', guncelleyen: eposta('ormA') }));
    await no(fb.updateDoc(pref(db('ormA')), { olusturan: 'baska@example.test', guncelleyen: eposta('ormA') }));
    await no(fb.updateDoc(pref(db('ormB')), { not: 'x', guncelleyen: eposta('ormB') }));
    await ok(fb.updateDoc(pref(db('koord')), { durum: 'taslak', guncelleyen: eposta('koord') }));
    await ok(fb.setDoc(fb.doc(db('degA'), 'donemRaporlari', 'cocukA__2026-2027__1__degerler'), { ...prog('degA', { tur: 'degerler', davranislar: { 9: [0, 2] } }), olusturan: eposta('degA'), olusturuldu: fb.serverTimestamp() }));
    await no(fb.deleteDoc(pref(db('ormA')))); await ok(fb.deleteDoc(pref(db('mudur'))));
    console.log('donemRaporlari kural denemesi geçti:', n, 'kontrol');
  } finally { await env.cleanup(); }
})().catch(e => { console.error(e); process.exit(1); });

// Okul mağazası güvenlik kuralı denemesi. Yalnız sahte kayıtlarla, yerel emülatörde çalışır.
// Kullanım (aday kurallar: node security/prepare-magaza-rules.mjs canli.rules aday.rules):
//   MAGAZA_RULES_FILE=aday.rules npx firebase emulators:exec --only firestore --project demo-magaza "node tests/magaza-rules.cjs"
const { initializeTestEnvironment, assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const fb = require('firebase/firestore');
const fs = require('node:fs');
(async () => {
  const endpoint = process.env.FIRESTORE_EMULATOR_HOST;
  if (!/^127\.0\.0\.1:\d+$/.test(endpoint || '') || !process.env.MAGAZA_RULES_FILE) throw Error('Yerel emülatör ve aday kural dosyası gerekli');
  const [host, port] = endpoint.split(':');
  const env = await initializeTestEnvironment({ projectId: 'demo-magaza', firestore: { host, port: +port, rules: fs.readFileSync(process.env.MAGAZA_RULES_FILE, 'utf8') } });
  const roller = { kurucu: 'kurucu_mudur', mudur: 'mudur', muh: 'muhasebe', ogr: 'ogretmen', dan: 'danisma' };
  const eposta = k => k.toLowerCase() + '@example.test';
  const db = k => env.authenticatedContext(k, { email: eposta(k) }).firestore();
  const veli = env.authenticatedContext('veli1', { email: 'veli@example.test' }).firestore();
  const veli2 = env.authenticatedContext('veli2', { email: 'veli2@example.test' }).firestore();
  const yabanci = env.authenticatedContext('yab', { email: 'yabanci@example.test' }).firestore();
  const anonim = env.unauthenticatedContext().firestore();
  const satir = (ogr = 'cocukA') => ({ tur: 'kiyafet', tip: 'urun', id: 'kk', ad: 'Kısa kollu tişört', ogrenciId: ogr, cocukAd: 'A', sinif: 'Lavanta', beden: '110', adet: 1, nakisAd: null, birim: 390 });
  const talep = (no, ek = {}) => ({ no, veliEmail: 'veli@example.test', veliAd: 'Veli', ogrenciIds: ['cocukA'], satirlar: [satir()], teslim: 'danisma', not: '',
    durum: 'talep', toplam: 390, kaynak: 'store', gecmis: { alindi: fb.serverTimestamp() }, olusturuldu: fb.serverTimestamp(), guncellendi: fb.serverTimestamp(), ...ek });
  const T = (d, id) => fb.doc(d, 'magazaTalepleri', id);
  let n = 0; const ok = async (p, m) => { try { await assertSucceeds(p); n++; } catch (e) { throw Error('BEKLENEN İZİN: ' + m + ' · ' + e.message); } };
  const no = async (p, m) => { try { await assertFails(p); n++; } catch (e) { throw Error('BEKLENEN RET: ' + m); } };
  try {
    await env.clearFirestore();
    await env.withSecurityRulesDisabled(async c => {
      const d = c.firestore();
      for (const [k, rol] of Object.entries(roller)) await fb.setDoc(fb.doc(d, 'personeller', eposta(k)), { rol, durum: 'aktif' });
      await fb.setDoc(fb.doc(d, 'veliler', 'veli@example.test'), { onaylandi: true, ogrenciIds: ['cocukA', 'cocukA2'] });
      // Gerçek hesaplardaki gibi UID kimlik eşlemesi (daha pahalı kural yolu); KIMLIKSIZ=1 ile kapatılır.
      if (!process.env.KIMLIKSIZ) {
        for (const k of Object.keys(roller)) await fb.setDoc(fb.doc(d, 'kullaniciKimlikleri', k), { aktif: true, primaryProfile: 'personel', refEmail: eposta(k) });
        await fb.setDoc(fb.doc(d, 'kullaniciKimlikleri', 'veli1'), { aktif: true, primaryProfile: 'veli', refEmail: 'veli@example.test' });
        await fb.setDoc(fb.doc(d, 'kullaniciKimlikleri', 'veli2'), { aktif: true, primaryProfile: 'veli', refEmail: 'veli2@example.test' });
      }
      await fb.setDoc(fb.doc(d, 'veliler', 'veli2@example.test'), { onaylandi: true, ogrenciIds: ['cocukB'] });
      await fb.setDoc(fb.doc(d, 'magazaUrunleri', 'kk'), { tur: 'kiyafet', ad: 'Kısa kollu tişört', fiyat: 390, stok: { '110': 3 }, aktif: true });
      await fb.setDoc(fb.doc(d, 'magazaAyar', 'genel'), { talep: true, reyon: { kiyafet: true } });
      await fb.setDoc(fb.doc(d, 'magazaTalepleri', 'T-261218-BBBB'), { ...talep('T-261218-BBBB'), veliEmail: 'veli2@example.test', ogrenciIds: ['cocukB'], gecmis: {}, olusturuldu: new Date(), guncellendi: new Date() });
    });
    // Ürün ve ayar okuma
    await ok(fb.getDoc(fb.doc(veli, 'magazaUrunleri', 'kk')), 'onaylı veli ürün okur');
    await ok(fb.getDocs(fb.collection(veli, 'magazaUrunleri')), 'onaylı veli ürün listesi');
    await ok(fb.getDoc(fb.doc(veli, 'magazaAyar', 'genel')), 'onaylı veli ayar okur');
    await no(fb.getDoc(fb.doc(yabanci, 'magazaUrunleri', 'kk')), 'kayıtsız hesap ürün okuyamaz');
    await no(fb.getDoc(fb.doc(anonim, 'magazaUrunleri', 'kk')), 'girişsiz okuyamaz');
    await no(fb.getDoc(fb.doc(db('ogr'), 'magazaUrunleri', 'kk')), 'öğretmen mağazaya erişmez');
    await ok(fb.getDoc(fb.doc(db('muh'), 'magazaUrunleri', 'kk')), 'muhasebe okur');
    // Ürün ve ayar yazma
    await no(fb.updateDoc(fb.doc(veli, 'magazaUrunleri', 'kk'), { fiyat: 1 }), 'veli fiyat değiştiremez');
    await no(fb.updateDoc(fb.doc(veli, 'magazaUrunleri', 'kk'), { 'stok.110': 99 }), 'veli stok değiştiremez');
    await no(fb.setDoc(fb.doc(veli, 'magazaAyar', 'genel'), { talep: false }), 'veli ayar yazamaz');
    await no(fb.updateDoc(fb.doc(db('dan'), 'magazaUrunleri', 'kk'), { fiyat: 400 }), 'danışma ürün yazamaz');
    await ok(fb.updateDoc(fb.doc(db('muh'), 'magazaUrunleri', 'kk'), { fiyat: 400, 'stok.110': 5 }), 'muhasebe fiyat/stok yazar');
    await ok(fb.setDoc(fb.doc(db('mudur'), 'magazaUrunleri', 'yeni'), { tur: 'materyal', ad: 'Pembe kule', fiyat: 1450, stok: 2 }), 'müdür ürün ekler');
    await no(fb.setDoc(fb.doc(db('mudur'), 'magazaUrunleri', 'bozuk'), { tur: 'oyuncak', ad: 'x', fiyat: 1 }), 'geçersiz tür reddedilir');
    await ok(fb.setDoc(fb.doc(db('kurucu'), 'magazaAyar', 'genel'), { talep: true, nakis: false }, { merge: true }), 'kurucu ayar yazar');
    await no(fb.setDoc(fb.doc(db('kurucu'), 'magazaAyar', 'baska'), { x: 1 }), 'yalnız genel ayar belgesi');
    // Talep oluşturma
    await ok(fb.setDoc(T(veli, 'T-261218-AAAA'), talep('T-261218-AAAA')), 'veli kendi çocuğu için talep');
    await no(fb.setDoc(T(veli, 'T-261218-AAAB'), talep('T-261218-AAAB', { ogrenciIds: ['cocukB'], satirlar: [satir('cocukB')] })), 'başka velinin çocuğu');
    await no(fb.setDoc(T(veli, 'T-261218-AAAC'), talep('T-261218-AAAC', { ogrenciIds: ['cocukA', 'cocukB'] })), 'ikinci çocuk başkasının');
    await ok(fb.setDoc(T(veli, 'T-261218-AAAD'), talep('T-261218-AAAD', { ogrenciIds: ['cocukA', 'cocukA2'] })), 'kardeşler birlikte');
    await no(fb.setDoc(T(veli, 'T-261218-AAAE'), talep('T-261218-AAAE', { veliEmail: 'veli2@example.test' })), 'başkası adına talep');
    await no(fb.setDoc(T(veli, 'T-261218-AAAF'), talep('T-261218-AAAF', { durum: 'onaylandi' })), 'veli onaylı talep yaratamaz');
    await no(fb.setDoc(T(veli, 'T-261218-AAAG'), talep('T-261218-AAAH')), 'belge kimliği ve no uyuşmalı');
    await no(fb.setDoc(T(veli, 'T-261218-AAAI'), talep('T-261218-AAAI', { okulNotu: 'x' })), 'izinsiz alan');
    await no(fb.setDoc(T(veli, 'T-261218-AAAJ'), talep('T-261218-AAAJ', { gecmis: { alindi: fb.serverTimestamp(), hazir: fb.serverTimestamp() } })), 'geçmişe ileri adım yazamaz');
    await no(fb.setDoc(T(veli, 'T-261218-AAAK'), talep('T-261218-AAAK', { satirlar: [] })), 'boş talep');
    await no(fb.setDoc(T(veli, 'T-261218-AAAL'), talep('T-261218-AAAL', { olusturuldu: new Date('2020-01-01') })), 'tarih sunucudan');
    await no(fb.setDoc(T(yabanci, 'T-261218-AAAM'), { ...talep('T-261218-AAAM'), veliEmail: 'yabanci@example.test' }), 'kayıtsız hesap talep yaratamaz');
    await no(fb.setDoc(T(db('muh'), 'T-261218-AAAN'), { ...talep('T-261218-AAAN'), veliEmail: eposta('muh') }), 'personel veli gibi talep yaratamaz');
    // Talep okuma
    await ok(fb.getDocs(fb.query(fb.collection(veli, 'magazaTalepleri'), fb.where('veliEmail', '==', 'veli@example.test'))), 'veli kendi talepleri');
    await no(fb.getDocs(fb.collection(veli, 'magazaTalepleri')), 'veli tüm talepleri listeleyemez');
    await no(fb.getDoc(T(veli, 'T-261218-BBBB')), 'veli başkasının talebini okuyamaz');
    await ok(fb.getDocs(fb.collection(db('muh'), 'magazaTalepleri')), 'muhasebe tüm talepler');
    await ok(fb.getDocs(fb.query(fb.collection(db('mudur'), 'magazaTalepleri'), fb.where('durum', '==', 'talep'))), 'müdür rozet sorgusu');
    await no(fb.getDocs(fb.collection(db('ogr'), 'magazaTalepleri')), 'öğretmen talepleri görmez');
    // Veli geri çekme
    await no(fb.updateDoc(T(veli, 'T-261218-AAAA'), { durum: 'onaylandi' }), 'veli onaylayamaz');
    await no(fb.updateDoc(T(veli, 'T-261218-AAAA'), { durum: 'iptal', 'satirlar': [] }), 'geri çekerken satır değiştiremez');
    await no(fb.updateDoc(T(veli2, 'T-261218-AAAA'), { durum: 'iptal' }), 'başka veli geri çekemez');
    await ok(fb.updateDoc(T(veli, 'T-261218-AAAA'), { durum: 'iptal', 'gecmis.iptal': fb.serverTimestamp(), guncellendi: fb.serverTimestamp() }), 'veli geri çeker');
    await no(fb.updateDoc(T(veli, 'T-261218-AAAA'), { durum: 'talep' }), 'geri çekilen talep yeniden açılmaz');
    // Okul akışı
    await ok(fb.updateDoc(T(db('muh'), 'T-261218-AAAD'), { durum: 'onaylandi', 'gecmis.onaylandi': fb.serverTimestamp(), guncelleyen: eposta('muh') }), 'muhasebe onaylar');
    await no(fb.updateDoc(T(veli, 'T-261218-AAAD'), { durum: 'iptal' }), 'onaylanınca veli geri çekemez');
    await ok(fb.updateDoc(T(db('mudur'), 'T-261218-AAAD'), { durum: 'hazir', stokDustu: true, okulNotu: 'Perşembe' }), 'müdür hazır');
    await no(fb.updateDoc(T(db('mudur'), 'T-261218-AAAD'), { satirlar: [] }), 'okul satırları değiştiremez');
    await no(fb.updateDoc(T(db('mudur'), 'T-261218-AAAD'), { veliEmail: 'x@example.test' }), 'okul veliyi değiştiremez');
    await no(fb.updateDoc(T(db('dan'), 'T-261218-AAAD'), { durum: 'teslim' }), 'danışma bu aşamada yetkisiz');
    await ok(fb.updateDoc(T(db('kurucu'), 'T-261218-AAAD'), { durum: 'red', redNeden: 'Talep dönemi kapandı' }), 'kurucu kapatır');
    await no(fb.deleteDoc(T(db('mudur'), 'T-261218-AAAD')), 'talep silinmez');
    await no(fb.deleteDoc(T(db('kurucu'), 'T-261218-AAAD')), 'kurucu da talep silemez (yalnız admin)');
    await no(fb.updateDoc(T(db('kurucu'), 'T-261218-AAAD'), { satirlar: [] }), 'genel kural mağazayı atlatamaz');
    const admin = env.authenticatedContext('admin', { email: 'emrahby@gmail.com' }).firestore();
    await ok(fb.deleteDoc(T(admin, 'T-261218-AAAD')), 'admin siler');
    console.log(`Mağaza kuralları: ${n} deneme beklendiği gibi sonuçlandı.`);
  } finally { await env.cleanup(); }
})().catch(e => { console.error(e.message || e); process.exit(1); });

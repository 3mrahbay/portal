import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GEREKLI_EVRAK, evrakListesi, gerekliEvrakDurumu, onerilenBitis, ayEkle, dosyaMetasi } from '../js/personel-ozluk-belge-veri.mjs';

const liste = evrakListesi(null);
const b = (evrak, onay, ek = {}) => ({ id: evrak + onay, evrak, onay, arsiv: false, olusturma: { seconds: ek.s || 1 }, ...ek });

test('varsayılan liste: 9 evrak, 7 zorunlu, adli sicil 6 ayda bir', () => {
  assert.equal(liste.length, 9);
  assert.equal(liste.filter(e => e.zorunlu).length, 7);
  const adli = liste.find(e => e.id === 'adli_sicil');
  assert.deepEqual([adli.yenilemeAy, adli.hatirlatGun], [6, 15]);
  assert.equal(evrakListesi({ liste: [{ id: 'Kotu ID', ad: 'x', klasor: 'ise_alim' }] }).length, 0);
  assert.equal(GEREKLI_EVRAK.length, 9);
});

test('durumlar: eksik, bekliyor, reddedildi, onaylandı, yaklaşan, geçmiş', () => {
  const d = gerekliEvrakDurumu(liste, [
    b('kimlik', 'onaylandi'),
    b('vesikalik', 'bekliyor'),
    b('ikametgah', 'reddedildi'),
    b('adli_sicil', 'onaylandi', { bitis: '2026-12-28' }),
    b('saglik_raporu', 'onaylandi', { bitis: '2026-12-01' }),
    { id: 'eski', evrak: 'diploma', arsiv: false } // onay alanı olmayan (okulun eski yüklemesi) onaylı sayılır
  ], '2026-12-17');
  const durum = Object.fromEntries(d.satirlar.map(s => [s.id, s.durum]));
  assert.deepEqual(durum, { kimlik: 'onaylandi', vesikalik: 'bekliyor', ikametgah: 'reddedildi', adli_sicil: 'yaklasan',
    saglik_raporu: 'gecmis', diploma: 'onaylandi', sgk_dokumu: 'eksik', askerlik: 'eksik', sertifika: 'eksik' });
  assert.equal(d.tamam, 3);
  assert.equal(d.toplam, 7);
  assert.deepEqual(d.uyarilar.map(u => u.id), ['adli_sicil', 'saglik_raporu']);
});

test('süresi dolan için yenisi yüklenince uyarı kalkar; arşivdeki sayılmaz', () => {
  const d = gerekliEvrakDurumu(liste, [
    b('adli_sicil', 'onaylandi', { bitis: '2026-12-10', s: 1 }),
    b('adli_sicil', 'bekliyor', { s: 2 }),
    b('kimlik', 'onaylandi', { arsiv: true })
  ], '2026-12-17');
  assert.equal(d.satirlar.find(s => s.id === 'adli_sicil').durum, 'bekliyor');
  assert.equal(d.uyarilar.length, 0);
  assert.equal(d.satirlar.find(s => s.id === 'kimlik').durum, 'eksik');
});

test('önerilen bitiş ve ay ekleme', () => {
  assert.equal(onerilenBitis(liste.find(e => e.id === 'adli_sicil'), '2026-12-17'), '2027-06-17');
  assert.equal(onerilenBitis(liste.find(e => e.id === 'kimlik'), '2026-12-17'), '');
  assert.equal(ayEkle('2026-08-31', 6), '2027-02-28');
});

test('personel yüklemesi yalnız onaya giden gerekli evrak olabilir', () => {
  const ok = dosyaMetasi({ ad: 'Adli sicil', klasor: 'ise_alim', evrak: 'adli_sicil', onay: 'bekliyor', yukleyen: 'personel', personeleAcik: true });
  assert.deepEqual([ok.evrak, ok.onay, ok.yukleyen], ['adli_sicil', 'bekliyor', 'personel']);
  assert.throws(() => dosyaMetasi({ ad: 'x', klasor: 'ise_alim', evrak: 'adli_sicil', onay: 'onaylandi', yukleyen: 'personel', personeleAcik: true }));
  assert.throws(() => dosyaMetasi({ ad: 'x', klasor: 'sozlesme', evrak: 'adli_sicil', onay: 'bekliyor', yukleyen: 'personel', personeleAcik: true }));
  assert.throws(() => dosyaMetasi({ ad: 'x', klasor: 'ise_alim', onay: 'bekliyor', yukleyen: 'personel', personeleAcik: true }));
  assert.throws(() => dosyaMetasi({ ad: 'x', klasor: 'bordro', donem: '2026-12', evrak: 'adli_sicil' }));
  const eski = dosyaMetasi({ ad: 'x', klasor: 'meb' });
  assert.ok(!('evrak' in eski) && !('onay' in eski) && !('yukleyen' in eski), 'eski yüklemeler aynı biçimde kalır');
});

test('kural parçası: personel yalnız kendi arşivine onaya giden evrak ekler', () => {
  const k = readFileSync(new URL('../security/personel-dijital-ozluk.rules.snippet', import.meta.url), 'utf8');
  assert.match(k, /function pbaPersonelYuklemesi\(email, id, d\)/);
  assert.match(k, /d\.yukleyen == 'personel' && d\.onay == 'bekliyor'/);
  assert.match(k, /\.hasOnly\(\['ad','klasor','bitis','donem','personeleAcik','arsiv','guncelleme','surum','evrak','onay'\]\)/);
});

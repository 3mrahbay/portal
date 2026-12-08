import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import {
  haftaSonu, nobetDuzenlenebilir, nobetGerceklesen, nobetHaftaBasi,
  nobetIzinCakisiyor, nobetPlanDegisikligi,
} from '../js/personel-nobet-core.mjs';
import { nobetYonetebilir, oncekiHaftadanNobetAdaylari } from '../js/personel-nobet-veri.mjs';

const tarih = '2026-12-07';
const asil = { email: 'asil@example.test', ad: 'Öğretmen A' };
const yedek = { email: 'yedek@example.test', ad: 'Öğretmen B' };
const zaman = (s, t = tarih) => new Date(t + 'T' + s + ':00+03:00');
const kayit = (kisi, tip, s, t = tarih) => ({ personelEmail: kisi.email, tip, zaman: zaman(s, t), tarih: t });
const plan = { tarih, sabah: asil, gorevli: asil, kapali: false, surum: 1, sonIslemId: 'ilk' };

test('Hafta Türkiye gün koduna göre pazartesi başlar ve ay sınırını geçebilir', () => {
  assert.equal(nobetHaftaBasi('2027-01-01'), '2026-12-28');
  assert.ok(haftaSonu('2027-01-02'));
  assert.ok(nobetDuzenlenebilir(tarih, zaman('18:00')));
  assert.equal(nobetDuzenlenebilir(tarih, zaman('18:01')), false);
});

test('Sabah devir penceresi kapanmadan iki görev de devredilir', () => {
  const sonuc = nobetPlanDegisikligi({ tarih, onceki: plan, surum: 1, kisi: yedek, kapali: false, neden: 'rapor', id: 'ikinci', simdi: zaman('08:30') });
  assert.deepEqual(sonuc.sabah, yedek);
  assert.deepEqual(sonuc.gorevli, yedek);
  assert.equal(sonuc.surum, 2);
});

test('Sabah aralığından sonra ilk atama sadece akşamı, devir de mevcut sabahı koruyarak akşamı planlar', () => {
  const args = { tarih, kisi: yedek, kapali: false, neden: 'hastalik', id: 'ikinci', simdi: zaman('08:31') };
  assert.equal(nobetPlanDegisikligi({ ...args, surum: 0 }).sabah, null);
  const sonuc = nobetPlanDegisikligi({ ...args, onceki: plan, surum: 1 });
  assert.deepEqual(sonuc.sabah, asil);
  assert.deepEqual(sonuc.gorevli, yedek);
  assert.throws(() => nobetPlanDegisikligi({ ...args, onceki: plan, surum: 0 }), /başka bir işlemle değişti/);
  assert.throws(() => nobetPlanDegisikligi({ ...args, onceki: plan, surum: 1, neden: '' }), /nedenini seçin/);
  assert.throws(() => nobetPlanDegisikligi({ ...args, onceki: plan, surum: 1, kapali: true }), /gün kapatılamaz/);
});

test('Devirde sabah ve akşam doğru kişinin mevcut QR hareketinden hesaplanır', () => {
  const devredilen = { ...plan, gorevli: yedek };
  const hareketler = [
    kayit(asil, 'giris', '08:12'), kayit(asil, 'cikis', '16:45'),
    kayit(yedek, 'giris', '08:44'), kayit(yedek, 'mola-basla', '12:00'),
    kayit(yedek, 'mola-bitir', '12:40'), kayit(yedek, 'cikis', '17:58'),
  ];
  assert.deepEqual(nobetGerceklesen(devredilen, 'sabah', hareketler, zaman('18:01')), { saat: '08:12', ad: 'Zamanında', sinif: 'uygun' });
  assert.deepEqual(nobetGerceklesen(devredilen, 'aksam', hareketler, zaman('18:01')), { saat: '17:58', ad: 'Zamanında', sinif: 'uygun' });
  assert.equal(nobetGerceklesen(devredilen, 'aksam', hareketler.slice(0, 2), zaman('17:50')).ad, 'Bekleniyor');
  assert.equal(nobetGerceklesen(devredilen, 'aksam', hareketler.slice(0, 2), zaman('18:01')).ad, 'Kayıt eksik');
  assert.equal(nobetGerceklesen(plan, 'aksam', hareketler, zaman('18:01')).ad, 'Erken çıkış');
  assert.equal(nobetGerceklesen(plan, 'sabah', [kayit(asil, 'giris', '08:31')], zaman('09:00')).ad, 'Geç giriş');
});

test('Çıkıp tekrar giren personelin ara çıkışı kapanış sayılmaz', () => {
  const hareketler = [kayit(asil, 'giris', '08:00'), kayit(asil, 'cikis', '16:30'), kayit(asil, 'giris', '17:20')];
  assert.equal(nobetGerceklesen(plan, 'aksam', hareketler, zaman('18:01')).ad, 'Kayıt eksik');
});

test('Onaylı izin çakışması yalnız görevlendirilen saatlere bakar', () => {
  const izin = { durum: 'onaylandi', baslangic: tarih, bitis: tarih, baslangicSaat: '08:00', bitisSaat: '09:00' };
  assert.ok(nobetIzinCakisiyor(izin, tarih, ['sabah']));
  assert.equal(nobetIzinCakisiyor(izin, tarih, ['aksam']), false);
  assert.equal(nobetIzinCakisiyor({ ...izin, durum: 'bekliyor' }, tarih, ['sabah']), false);
  assert.ok(nobetIzinCakisiyor({ durum: 'onaylandi', baslangic: tarih, bitis: tarih }, tarih, ['aksam']));
});

test('Önceki haftadan kopyalama geçmiş, kapalı ve atanmış günleri korur', () => {
  const onceki = new Map([
    ['2026-11-30', plan], ['2026-12-01', plan], ['2026-12-02', plan], ['2026-12-03', plan],
  ]);
  const guncel = new Map([['2026-12-08', { kapali: true }], ['2026-12-09', plan]]);
  assert.deepEqual(oncekiHaftadanNobetAdaylari(tarih, onceki, guncel, '2026-12-08'), [{ tarih: '2026-12-10', email: asil.email }]);
});

test('Özet, personel ana sayfası ve özlük ekranı ortak nöbet modülüne bağlanır', async () => {
  const index = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(index, /data-o="nobet"/);
  assert.match(index, /<div class="ozet-kpi-grid">[\s\S]*?<section class="kpi-kart kpi-vardiya nobet-ozet" data-nobet-ozet[\s\S]*?<!-- Başvuru \/ Randevu -->/);
  assert.match(index, /function ogretmenHomeHTML[\s\S]{0,1600}data-nobet-ozet/);
  assert.match(index, /m\.anaSayfa\(kart, window\.PortalAPI/);
  assert.match(index, /m\.panelRender\(el, window\.PortalAPI/);
});

test('eğitim koordinatörü nöbet atar; öğretmen ve danışma yalnızca görür', async () => {
  for (const rol of ['kurucu_mudur', 'mudur', 'egitim_koordinator']) assert.equal(nobetYonetebilir({ rol }), true, rol);
  for (const rol of ['ogretmen', 'danisma', 'muhasebe', 'pdr', null]) assert.equal(nobetYonetebilir({ rol }), false, String(rol));
  assert.equal(nobetYonetebilir({ isAdmin: true, rol: null }), true);
  const kural = await readFile(new URL('../security/personel-nobet.rules.snippet', import.meta.url), 'utf8');
  assert.match(kural, /function nobetYonetim\(\) \{[\s\S]*?isAdmin\(\) \|\| \(\(isYonetim\(\) \|\| isKoordinator\(\)\) && nobetPersonelAktif\(personelEmail\(\)\)\)/);
  // Özlük'e erişemeyen koordinatör planı ana sayfadan pencerede açar; puantaja geçiş düğmesi çıkmaz
  const index = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(index, /if \(okulQrYonetebilirMi\(\) && sekmeyeErisim\("ozluk"\)\) \{[\s\S]*?nobetPlanPenceresiAc\(m, tarih\);/);
  assert.match(index, /function nobetPlanPenceresiAc[\s\S]*?d\.addEventListener\("close", \(\) => \{ m\.panelDurdur\(\); d\.remove\(\); \}[\s\S]*?m\.panelRender\(d\.querySelector\("\.nobet-plan-pencere-ic"\), window\.PortalAPI, \{ tarih \}\)/);
  const modul = await readFile(new URL('../moduller/personel-nobet.js', import.meta.url), 'utf8');
  assert.match(modul, /\(puantajaGit \? '<button type="button" class="nobet-buton" data-puantaj>Aylık puantaj<\/button>' : ''\)/);
});

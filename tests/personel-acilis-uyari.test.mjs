import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { istanbulZamani, girisSorusuGerekli, molaHatirlatmasiGerekli, hatirlatSecenekleri, bugunIzinli, haftaGunleri, molasizGunler, ilkGirisSaati, gelisSaatiGecerli, gunBasligi } from '../js/personel-acilis-uyari-core.js';

// 17 Aralık 2026 Perşembe; İstanbul = UTC+3
const t = s => new Date(`2026-12-17T${s}:00+03:00`);
const g = (tip, saat, tarih = '2026-12-17') => ({tip, tarih, zaman: new Date(`${tarih}T${saat}:00+03:00`).toISOString()});

test('İstanbul saati ve gün', () => {
  const z = istanbulZamani(t('08:50'));
  assert.deepEqual([z.tarih, z.saat, z.haftaGunu, z.okulGunu], ['2026-12-17', '08:50', 4, true]);
  assert.equal(gunBasligi(z), 'Perşembe 17 Aralık');
  assert.equal(istanbulZamani(new Date('2026-12-19T09:00:00+03:00')).okulGunu, false);
  assert.equal(istanbulZamani(new Date('2026-12-17T22:30:00Z')).tarih, '2026-12-18'); // gece yarısı İstanbul'a göre
});

test('giriş sorusu: 08:45 sonrası, giriş yok, izin yok, yanıt yok', () => {
  assert.equal(girisSorusuGerekli({simdi: t('08:40')}), false);
  assert.equal(girisSorusuGerekli({simdi: t('08:45')}), true);
  assert.equal(girisSorusuGerekli({simdi: t('09:10'), hareketler: [g('giris', '08:02')]}), false);
  assert.equal(girisSorusuGerekli({simdi: t('09:10'), izinler: [{baslangic: '2026-12-16', bitis: '2026-12-18', durum: 'bekliyor'}]}), false);
  assert.equal(girisSorusuGerekli({simdi: t('09:10'), izinler: [{baslangic: '2026-12-17', durum: 'reddedildi'}]}), true);
  assert.equal(girisSorusuGerekli({simdi: t('09:10'), yanit: {giris: {gosterildi: 'x'}}}), true);
  assert.equal(girisSorusuGerekli({simdi: t('09:10'), yanit: {giris: {secim: 'unuttum'}}}), false);
  assert.equal(girisSorusuGerekli({simdi: new Date('2026-12-19T10:00:00+03:00')}), false); // cumartesi
});

test('mola hatırlatması: 13:30 sonrası, içeride, mola yok, hatırlatma saati', () => {
  const ic = [g('giris', '08:02')];
  assert.equal(molaHatirlatmasiGerekli({simdi: t('13:29'), hareketler: ic}), false);
  assert.equal(molaHatirlatmasiGerekli({simdi: t('13:30'), hareketler: ic}), true);
  assert.equal(molaHatirlatmasiGerekli({simdi: t('14:00'), hareketler: [...ic, g('mola-basla', '12:00'), g('mola-bitir', '12:30')]}), false);
  assert.equal(molaHatirlatmasiGerekli({simdi: t('14:00'), hareketler: [...ic, g('cikis', '13:45')]}), false);
  assert.equal(molaHatirlatmasiGerekli({simdi: t('13:50'), hareketler: ic, yanit: {mola: {secim: 'hatirlat', hatirlat: '14:00'}}}), false);
  assert.equal(molaHatirlatmasiGerekli({simdi: t('14:00'), hareketler: ic, yanit: {mola: {secim: 'hatirlat', hatirlat: '14:00'}}}), true);
  assert.equal(molaHatirlatmasiGerekli({simdi: t('16:45'), hareketler: ic}), false);
  assert.equal(molaHatirlatmasiGerekli({simdi: t('14:00'), hareketler: []}), false);
});

test('hatırlatma seçenekleri ve geliş saati', () => {
  assert.deepEqual(hatirlatSecenekleri(t('13:31')), ['14:00', '14:30', '15:00']);
  assert.deepEqual(hatirlatSecenekleri(t('13:50')), ['14:30', '15:00', '15:30']);
  assert.deepEqual(hatirlatSecenekleri(t('16:10')), ['16:30']);
  assert.equal(gelisSaatiGecerli('08:30', t('09:00')), true);
  assert.equal(gelisSaatiGecerli('09:30', t('09:00')), false);
  assert.equal(gelisSaatiGecerli('05:00', t('09:00')), false);
  assert.equal(ilkGirisSaati([g('mola-basla', '12:00'), g('giris', '08:02')]), '08:02');
});

test('haftalık molasız günler', () => {
  assert.deepEqual(haftaGunleri(t('10:00')), ['2026-12-14', '2026-12-15', '2026-12-16']);
  assert.deepEqual(haftaGunleri(new Date('2026-12-14T10:00:00+03:00')), []);
  const gunler = {
    '2026-12-14': [g('giris', '08:00', '2026-12-14')],
    '2026-12-15': [g('giris', '08:00', '2026-12-15'), g('mola-basla', '12:00', '2026-12-15')],
    '2026-12-16': []
  };
  assert.deepEqual(molasizGunler(gunler), ['2026-12-14']);
  assert.equal(bugunIzinli([{gun: '2026-12-17', durum: 'Onaylandı'}], '2026-12-17'), true);
});

test('index: bayrak kapalı, yönetici hariç, önizleme parametresi', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /personelAcilisUyarilari: false/);
  assert.match(html, /function personelAcilisUyarisiMuaf\(\) \{ return isAdmin \|\| aktifKullaniciRol === "kurucu_mudur"; \}/);
  assert.match(html, /function personelAcilisUyarilariAcik\(\) \{\n  if \(personelAcilisUyarisiMuaf\(\)\) return false;/);
  assert.match(html, /q === "onizle"/);
});

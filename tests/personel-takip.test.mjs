import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { takipOzeti, haftaninGunleri, haftaBasligi, girisDuzeltmeKaydi } from '../js/personel-takip-core.js';
import { evrakListesi } from '../js/personel-ozluk-belge-veri.mjs';

const bugun = '2026-12-17';
const h = (email, tip, tarih, saat) => ({ personelEmail: email, tip, tarih, zaman: new Date(`${tarih}T${saat}:00+03:00`).toISOString() });
const personeller = [
  { email: 'ayse@ornek.com', adSoyad: 'Ayşe Yılmaz', rol: 'ogretmen' },
  { email: 'mehmet@ornek.com', adSoyad: 'Mehmet Kaya', rol: 'ogretmen' },
  { email: 'kurucu@ornek.com', adSoyad: 'Kurucu', rol: 'kurucu_mudur' }
];

test('hafta günleri ve başlık', () => {
  assert.deepEqual(haftaninGunleri(bugun), ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17']);
  assert.equal(haftaBasligi(['2026-12-14', '2026-12-18']), '14 – 18 Ara');
  assert.deepEqual(haftaninGunleri('2026-12-19'), ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18']);
});

test('onay bekleyenler: giriş düzeltme, izin, evrak', () => {
  const o = takipOzeti({
    personeller, bugun,
    yanitlar: [{ id: 'ayse@ornek.com_2026-12-17', personelEmail: 'ayse@ornek.com', tarih: bugun, giris: { secim: 'unuttum', gelisSaati: '08:05', duzeltme: 'bekliyor' } },
      { id: 'x', personelEmail: 'mehmet@ornek.com', tarih: bugun, giris: { duzeltme: 'onaylandi' } }],
    izinler: [{ id: 'i1', personelEmail: 'mehmet@ornek.com', durum: 'bekliyor', baslangic: '2026-12-18', tur: 'yillik' }, { id: 'i2', personelEmail: 'ayse@ornek.com', durum: 'onaylandi' }],
    belgeler: { 'ayse@ornek.com': [{ id: 'b1', evrak: 'saglik_raporu', onay: 'bekliyor', arsiv: false }] },
    evrakListesi: evrakListesi(null)
  });
  assert.deepEqual(o.onay.map(s => [s.tur, s.ad]), [['giris', 'Ayşe Yılmaz'], ['izin', 'Mehmet Kaya'], ['evrak', 'Ayşe Yılmaz']]);
  assert.match(o.onay[0].metin, /bugün 08:05 · "Girişi unuttum" dedi/);
  assert.equal(o.kpi.onay, 3);
  assert.equal(o.kisiSayisi, 2, 'kurucu müdür takip edilmez');
});

test('bu hafta dikkat: molasız günler, çıkışsız günler, evrak', () => {
  const puantaj = {
    '2026-12-14': [h('ayse@ornek.com', 'giris', '2026-12-14', '08:00'), h('ayse@ornek.com', 'cikis', '2026-12-14', '17:00')],
    '2026-12-15': [h('ayse@ornek.com', 'giris', '2026-12-15', '08:00'), h('ayse@ornek.com', 'cikis', '2026-12-15', '17:00'), h('mehmet@ornek.com', 'giris', '2026-12-15', '08:10')],
    '2026-12-16': [h('ayse@ornek.com', 'giris', '2026-12-16', '08:00'), h('ayse@ornek.com', 'cikis', '2026-12-16', '17:00'),
      h('mehmet@ornek.com', 'giris', '2026-12-16', '08:10'), h('mehmet@ornek.com', 'mola-basla', '2026-12-16', '12:00'), h('mehmet@ornek.com', 'mola-bitir', '2026-12-16', '12:30')],
    '2026-12-17': [h('ayse@ornek.com', 'giris', '2026-12-17', '08:00')]
  };
  const o = takipOzeti({
    personeller, bugun, puantaj, simdi: new Date('2026-12-17T10:00:00+03:00'),
    belgeler: { 'ayse@ornek.com': [{ id: 'a', evrak: 'adli_sicil', onay: 'onaylandi', bitis: '2026-12-28', arsiv: false }], 'mehmet@ornek.com': [] },
    evrakListesi: evrakListesi(null)
  });
  const metinler = o.dikkat.map(d => `${d.ad}: ${d.metin}`);
  assert.ok(metinler.includes('Ayşe Yılmaz: Bu hafta 3 gün mola kaydı yok'), metinler.join('\n'));
  assert.ok(metinler.includes('Mehmet Kaya: 2 gün çıkış kaydı yok (Salı, Çarşamba)'), metinler.join('\n'));
  assert.ok(metinler.includes('Ayşe Yılmaz: Adli sicil kaydı · bitiş 28 Ara'), metinler.join('\n'));
  assert.ok(metinler.some(m => m.startsWith('Mehmet Kaya: 7 evrak eksik')), metinler.join('\n'));
  assert.deepEqual(o.kpi, { onay: 0, sureDolacak: 1, eksikEvrak: 2, molasiz: 1 });
});

test('giriş düzeltme kaydı: İstanbul saatiyle puantaj hareketi ve iz', () => {
  const k = girisDuzeltmeKaydi({ email: 'ayse@ornek.com', ad: 'Ayşe', tarih: '2026-12-17', saat: '08:05', actor: 'kurucu@ornek.com' });
  assert.equal(k.id, 'ayse@ornek.com_2026-12-17_giris_duzeltme');
  assert.equal(k.hareket.zaman, '2026-12-17T05:05:00.000Z');
  assert.deepEqual([k.hareket.tip, k.hareket.yontem, k.iz.tur], ['giris', 'duzeltme', 'giris-eklendi']);
  assert.throws(() => girisDuzeltmeKaydi({ email: 'a', tarih: '2026-12-17', saat: '25:00' }));
});

test('index: Takip sekmesi yalnız kurucu müdür ve müdürde', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /id="ozlukTakipSekmesi" data-o="takip"[^>]* hidden/);
  assert.match(html, /\["nobet", "dosyalar", "takip"\]\.includes\(sekme\) && !okulQrYonetebilirMi\(\)/);
});

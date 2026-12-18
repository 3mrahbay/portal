import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ayHucreleri, gunleriTopla, gunDurumu, goreliGun, gunBasligi, okulTuru, TURLER } from '../moduller/veli-ana-takvim.js';

const oku = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('ay ızgarası pazartesiyle başlar ve tam haftalardan oluşur', () => {
  const h = ayHucreleri(2026, 11); // Aralık 2026: 1'i salı
  assert.equal(h.length, 35);
  assert.deepEqual(h[0], { tarih: '2026-11-30', gun: 30, disAy: true, haftaSonu: false });
  assert.equal(h[1].tarih, '2026-12-01');
  assert.equal(h[5].haftaSonu, true);   // 5 Aralık cumartesi
  assert.equal(h.at(-1).tarih, '2027-01-03');
  assert.equal(ayHucreleri(2027, 1).length % 7, 0);
});

test('etkinlik, randevu ve izinler güne göre toplanır; iptal ve red görünmez', () => {
  const harita = gunleriTopla({
    etkinlikler: [{ id: 'e', tarih: '2026-12-24', baslik: 'Yılbaşı etkinliği', tip: 'etkinlik', baslangicSaat: '14:00' },
      { id: 't', tarih: '2026-12-31', baslik: 'Yılbaşı', tip: 'tatil', tumGun: true }, { tarih: 'bozuk', baslik: 'x' }],
    randevular: [
      { id: 'r1', durum: 'dolu', hedefAd: 'Nur Öğretmen', baslangicMillis: Date.parse('2026-12-22T12:30:00Z') },
      { id: 'r2', durum: 'iptal', baslangicMillis: Date.parse('2026-12-23T12:30:00Z') },
      // UTC'de 21'i gece, İstanbul'da 22'si sabah
      { id: 'r3', durum: 'talep', baslangicMillis: Date.parse('2026-12-21T22:30:00Z') }],
    izinler: [{ baslangic: '2026-12-17', bitis: '2026-12-18', sebepAd: 'Aile ziyareti', durum: 'onayli' },
      { baslangic: '2026-12-29', sebepAd: 'Hastalık', durum: 'ret' }]
  });
  assert.equal(harita.get('2026-12-24')[0].tur, 'etkinlik');
  assert.equal(harita.get('2026-12-31')[0].tur, 'tatil');
  assert.equal(harita.get('2026-12-22').length, 2);
  assert.equal(harita.get('2026-12-22')[0].saat, '01:30');
  assert.equal(harita.get('2026-12-22')[1].baslik, 'Nur Öğretmen ile görüşme');
  assert.ok(!harita.has('2026-12-23'));
  assert.equal(harita.get('2026-12-17')[0].tur, 'izin');
  assert.equal(harita.get('2026-12-18')[0].durum, 'Onaylandı');
  assert.ok(!harita.has('2026-12-29'));
  assert.ok(!harita.has('bozuk'));
});

test('plan yalnız bugün ve sonrası, okul günlerinde yapılabilir', () => {
  const bugun = '2026-12-18';
  assert.equal(gunDurumu('2026-12-18', bugun).planlanabilir, true);
  assert.equal(gunDurumu('2026-12-21', bugun).planlanabilir, true);
  assert.equal(gunDurumu('2026-12-17', bugun).planlanabilir, false);           // geçmiş
  assert.equal(gunDurumu('2026-12-19', bugun).planlanabilir, false);           // cumartesi
  assert.equal(gunDurumu('2026-12-31', bugun, [{ tur: 'tatil' }]).planlanabilir, false);
  assert.equal(goreliGun('2026-12-19', bugun), 'Yarın');
  assert.equal(goreliGun('2026-12-22', bugun), '4 gün sonra');
  assert.equal(gunBasligi('2026-12-24'), '24 Aralık Perşembe');
  assert.equal(okulTuru('toplanti'), 'toplanti');
  assert.equal(okulTuru('gezi'), 'etkinlik');
  for (const t of Object.values(TURLER)) assert.match(t.renk, /^#[0-9A-F]{6}$/i);
});

test('takvim ana sayfada Günlük Akış\'tan hemen önce durur', () => {
  const html = oku('index.html');
  const bas = html.indexOf('function caHomeHTML');
  const egp = html.indexOf('<div id="caHomeEgp"></div>', bas);
  const takvim = html.indexOf('<div id="caHomeAyTakvim"></div>', bas);
  const dash = html.indexOf('<div class="ca-dash">', bas);
  assert.ok(egp > 0 && takvim > egp && dash > takvim);
  assert.ok(!/<div id="caHomeAyTakvim"><\/div>[\s\S]*?<!--[^>]*-->\s*<div id="veliHavaKart"/.test(html.slice(takvim, takvim + 400)));
  // Günlük Akış dash'in ilk kartı olarak eklenir; "Okul ve iletişim" karoları takvimin üstüne girer
  assert.match(oku('js/zeky-veli-ogrenme-deneyimi.js'), /akis\.id='zekyHomeGunlukAkisBolum';dash\.insertBefore\(akis,dash\.firstChild\)/);
  assert.match(oku('moduller/veli-kompakt.js'), /takvim && takvim\.nextElementSibling === dash \? takvim : dash/);
  assert.ok(html.includes('modulYukle("veli-ana-takvim").then(m => m && m.ciz("caHomeAyTakvim"))'));
  assert.match(html, /takvim: \{\s*yukle: \(zorla\) => takvimEtkinlikleriYukle/);
  assert.ok(html.includes('veliEtkinlikleri: () => takvimTumEtkinlikler().filter(e => takvimVeliyeUygunMu(e))'));
  const surum = html.match(/window\.PORTAL_SURUM = "([^"]+)"/)[1];
  assert.ok(oku('serviceworker.js').includes(`"./moduller/veli-ana-takvim.js?v=${surum}"`));
});

test('gün penceresinden randevu o gün seçili açılır; izin mevcut kayıtla bildirilir', () => {
  const rnd = oku('js/zeky-randevu-veli-arayuz.js');
  assert.ok(rnd.includes('export async function modalAc(ogrenciId, secenek = {})'));
  assert.ok(rnd.includes('S.istenenGun && gunler.has(S.istenenGun) ? S.istenenGun'));
  assert.ok(oku('js/zeky-randevu-modal-koprusu.js').includes("import './zeky-randevu-veli-arayuz.js?v=2';"));
  const izin = oku('moduller/veli-izinleri.js');
  assert.ok(izin.includes('export async function izinBildir('));
  assert.ok(izin.includes('export async function izinlerim('));
  // Kural velinin yalnız kendi e-postasıyla sorgulamasına izin verir
  assert.match(izin, /izinlerim\(\)[\s\S]*fb\.where\("veliEmail", "==", veliEmail\)/);
  const mod = oku('moduller/veli-ana-takvim.js');
  assert.ok(mod.includes("window.caRandevuTalepAc?.({ gun: tarih })"));
  assert.ok(mod.includes('data-vz-zeky="takvim"'));
});

test('takvim ana sayfadayken Takvim karosu gizlenir', () => {
  assert.ok(oku('stil/veli-tema.css').includes('#cicekAppRoot:has(#caHomeAyTakvim.vat) .vkp-karo[data-vkp-karo="takvim"] { display: none !important; }'));
});

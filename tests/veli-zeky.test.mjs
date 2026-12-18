import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { selamMetni, istanbulSaati, PENCERE_ZEKY, SAYFA_ZEKY, odemeKalanSure, ODEME_KARTI_SURE_MS } from '../moduller/veli-zeky.js';

const oku = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('saate göre selam', () => {
  assert.equal(selamMetni(7), 'Günaydın');
  assert.equal(selamMetni(13), 'İyi günler');
  assert.equal(selamMetni(19), 'İyi akşamlar');
  assert.equal(selamMetni(23), 'İyi geceler');
  assert.equal(selamMetni(3), 'İyi geceler');
});

test('İstanbul saati cihazın saat diliminden bağımsız hesaplanır', () => {
  assert.equal(istanbulSaati(new Date('2026-12-18T05:30:00Z')), 8);
  assert.equal(istanbulSaati(new Date('2026-12-18T21:10:00Z')), 0);
});

test('kullanılan bütün ZEKY görselleri depoda var', () => {
  const adlar = new Set([...Object.values(PENCERE_ZEKY), ...Object.values(SAYFA_ZEKY), 'karsilama', 'megafon']);
  for (const ad of adlar) assert.ok(existsSync(new URL(`../img/giris/zeky-${ad}.webp`, import.meta.url)), ad);
});

test('veli teması yalnız veli paneline, veli pencerelerine ve giriş penceresine uygulanır', () => {
  const css = oku('stil/veli-tema.css');
  const seciciler = css.replace(/\/\*[\s\S]*?\*\//g, '').match(/[^{}]+(?=\{)/g).map(s => s.trim()).filter(s => s && !s.startsWith('@') && !/^(from|to|\d+%)$/.test(s));
  for (const s of seciciler) for (const parca of s.replace(/:(is|where|not)\([^)]*\)/g, '').split(',')) {
    assert.match(parca.trim(), /^(#loginModal|#veliPanel|\.vkp-arka|\.vz-)/, parca.trim());
  }
});

test('giriş penceresi ve modül index.html içinde bağlı; giriş düğmesi kimliği değişmedi', () => {
  const html = oku('index.html');
  assert.ok(html.includes('<link rel="stylesheet" href="stil/veli-tema.css?v=5">'));
  assert.ok(html.includes('modulYukle("veli-zeky").then(m => m && m.baslat());'));
  assert.ok(html.includes('class="modal gp-kapi"'));
  assert.ok(html.includes('id="googleSignInButton" class="btn-google" onclick="signInWithGoogle()"'));
});

test('karoların açtığı her pencerenin bir ZEKY hali var', () => {
  const kompakt = oku('moduller/veli-kompakt.js');
  const adlar = [...kompakt.matchAll(/\{ (?:id|anahtar): "[^"]+", ad: "([^"]+)"/g)].map(m => m[1]);
  assert.equal(adlar.length, 12);
  for (const ad of adlar) assert.ok(PENCERE_ZEKY[ad], ad);
  assert.equal(PENCERE_ZEKY['Ödeme durumu'], 'hesap');
});

test('alt sayfa ZEKY eşlemesindeki başlıklar portalda gerçekten var', () => {
  const html = oku('index.html');
  for (const baslik of Object.keys(SAYFA_ZEKY)) {
    const h = baslik.replace('&', '&amp;');
    assert.ok(html.includes(`>${h}</h2>`), baslik);
  }
});

test('ana sayfada ZEKY yok: karolara, EGP kartına ve ödeme kartına resim eklenmez', () => {
  const kod = oku('moduller/veli-zeky.js').replace(/\/\/.*$/gm, '');
  assert.ok(!/vkp-karo/.test(kod), 'karolara dokunulmamalı');
  assert.ok(!/caHomeEgp|egp-kart/.test(kod), 'EGP kartına dokunulmamalı');
  assert.ok(!/KARO_ZEKY/.test(kod));
  const css = oku('stil/veli-tema.css');
  assert.ok(!/vz-karo-zeky|vz-odeme-zeky|vz-egp-zeky/.test(css));
});

test('ödeme kartı oturum başına yaklaşık 15-20 saniye görünür', () => {
  assert.ok(ODEME_KARTI_SURE_MS >= 15000 && ODEME_KARTI_SURE_MS <= 20000);
  assert.equal(odemeKalanSure(NaN, 1000), ODEME_KARTI_SURE_MS);
  assert.equal(odemeKalanSure(1000, 6000), ODEME_KARTI_SURE_MS - 5000);
  assert.equal(odemeKalanSure(1000, 1000 + ODEME_KARTI_SURE_MS + 1), 0);
  const css = oku('stil/veli-tema.css');
  assert.match(css, /\.ca-pay\.vz-gizli \{ display: none !important; \}/);
  assert.match(css, /\.ca-hero-row\.vz-tek/);
});

test('ödeme kartı artık sarı değil', () => {
  const css = oku('stil/veli-tema.css');
  assert.ok(!/#FFF6D6|#FFEDB0/i.test(css));
});

test('giriş penceresinde ZEKY yok', () => {
  const html = oku('index.html');
  const i = html.indexOf('<div id="loginModal"');
  assert.ok(!html.slice(i, i + 1500).includes('zeky-'));
});

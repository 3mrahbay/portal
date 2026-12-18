import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { selamMetni, selamZekysi, istanbulSaati, KARO_ZEKY, PENCERE_ZEKY } from '../moduller/veli-zeky.js';

const oku = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('saate göre selam ve ZEKY', () => {
  assert.equal(selamMetni(7), 'Günaydın');
  assert.equal(selamMetni(13), 'İyi günler');
  assert.equal(selamMetni(19), 'İyi akşamlar');
  assert.equal(selamMetni(23), 'İyi geceler');
  assert.equal(selamMetni(3), 'İyi geceler');
  assert.equal(selamZekysi(8), 'karsilama');
  assert.equal(selamZekysi(12), 'asci');
  assert.equal(selamZekysi(15), 'kamera');
  assert.equal(selamZekysi(20), 'kitap');
});

test('İstanbul saati cihazın saat diliminden bağımsız hesaplanır', () => {
  assert.equal(istanbulSaati(new Date('2026-12-18T05:30:00Z')), 8);
  assert.equal(istanbulSaati(new Date('2026-12-18T21:10:00Z')), 0);
});

test('kullanılan bütün ZEKY görselleri depoda var', () => {
  const adlar = new Set([...Object.values(KARO_ZEKY), ...Object.values(PENCERE_ZEKY), 'karsilama', 'asci', 'kamera', 'kitap', 'hesap', 'anahtar']);
  for (const ad of adlar) assert.ok(existsSync(new URL(`../img/giris/zeky-${ad}.webp`, import.meta.url)), ad);
});

test('veli teması yalnız veli paneline, veli pencerelerine ve giriş penceresine uygulanır', () => {
  const css = oku('stil/veli-tema.css');
  const seciciler = css.replace(/\/\*[\s\S]*?\*\//g, '').match(/[^{}]+(?=\{)/g).map(s => s.trim()).filter(s => s && !s.startsWith('@') && !/^(from|to|\d+%)$/.test(s));
  for (const s of seciciler) for (const parca of s.split(',')) {
    assert.match(parca.trim(), /^(#loginModal|#veliPanel|\.vkp-arka|\.vz-)/, parca.trim());
  }
});

test('giriş penceresi ve modül index.html içinde bağlı; giriş düğmesi kimliği değişmedi', () => {
  const html = oku('index.html');
  assert.ok(html.includes('<link rel="stylesheet" href="stil/veli-tema.css?v=1">'));
  assert.ok(html.includes('modulYukle("veli-zeky").then(m => m && m.baslat());'));
  assert.ok(html.includes('class="modal gp-kapi"'));
  assert.ok(html.includes('id="googleSignInButton" class="btn-google" onclick="signInWithGoogle()"'));
});

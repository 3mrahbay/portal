import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { zekyKiyafeti, havaSeridiHtml } from '../js/giris-sayfasi.js';

const oku = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('ZEKY havaya göre giyinir: yağışta şemsiye, soğukta yağmurluk, güzel havada öğretmen hali', () => {
  assert.equal(zekyKiyafeti({ kod: 61, yagisOlasiligi: 80, yagisMm: 3, hisDusuk: 10 }), 'semsiye');
  assert.equal(zekyKiyafeti({ kod: 0, yagisOlasiligi: 0, yagisMm: 0, hisDusuk: 4 }), 'orman');
  assert.equal(zekyKiyafeti({ kod: 1, yagisOlasiligi: 10, yagisMm: 0, hisDusuk: 15 }), 'ogretmen');
  assert.equal(zekyKiyafeti(null), 'semsiye');
});

test('hava şeridi gün, sıcaklık ve kıyafet önerisini yazar; metni kaçışlar', () => {
  const html = havaSeridiHtml({
    gun: { etiket: 'Yarın okulda' }, yerAdi: '<b>Tuzla</b>',
    ozet: { kod: 61, enDusuk: 9, enYuksek: 13, yagisOlasiligi: 70, yagisMm: 2, hisDusuk: 7 },
    oneriler: ['Mont', 'Yağmurluk', 'Bere', 'Yedek çorap']
  });
  assert.match(html, /Yarın okulda · 9°–13° yağmurlu/);
  assert.match(html, /ZEKY öneriyor: Mont, Yağmurluk, Bere/);
  assert.doesNotMatch(html, /Yedek çorap/);
  const bos = havaSeridiHtml({ gun: { etiket: 'Bugün' }, yerAdi: '<b>Tuzla</b>', ozet: { kod: 0, enDusuk: 20, enYuksek: 25, yagisOlasiligi: 0, yagisMm: 0, hisDusuk: 20 }, oneriler: [] });
  assert.match(bos, /&lt;b&gt;Tuzla/);
});

test('giriş sayfası: kapı kartı ve tüm giriş düğmeleri giriş penceresini açar', () => {
  const html = oku('index.html');
  const bas = html.indexOf('<div id="landing" class="gs">');
  const son = html.indexOf('<!-- ============ LOGIN MODAL');
  assert.ok(bas > 0 && son > bas);
  const sayfa = html.slice(bas, son);
  assert.ok(sayfa.includes('id="gsKapi"'));
  assert.ok((sayfa.match(/onclick="showLoginModal\(\)"/g) || []).length >= 4);
  for (const resim of ['zeky-ogretmen', 'zeky-orman', 'zeky-asci', 'zeky-kitap', 'zeky-araba', 'zeky-semsiye', 'zeky-kamera', 'zeky-hesap', 'zeky-podcast', 'zeky-zil', 'zeky-karsilama', 'zeky-materyal', 'zeky-ahsap', 'zeky-yonetici', 'zeky-yuruyen']) {
    assert.ok(sayfa.includes(`img/giris/${resim}.webp`), resim);
    assert.ok(readFileSync(new URL(`../img/giris/${resim}.webp`, import.meta.url)).length > 1000, resim);
  }
  assert.ok(html.includes('<link rel="stylesheet" href="stil/giris-sayfasi.css?v=4">'));
  assert.ok(html.includes('<script type="module" src="js/giris-sayfasi.js?v=4"></script>'));
});

test('yol eğrisi verilen noktalardan geçer, ara kıvrımlar sağa-sola döner', async () => {
  const { egriYolu, kivrimEkle } = await import('../js/giris-sayfasi.js');
  const k = kivrimEkle([{ x: 100, y: 0 }, { x: 100, y: 200 }, { x: 100, y: 400 }], 50);
  assert.deepEqual(k.map(n => n.x), [100, 150, 100, 50, 100]);
  const d = egriYolu(k);
  assert.match(d, /^M100\.0,0\.0 C/);
  assert.match(d, /100\.0,400\.0$/);
});

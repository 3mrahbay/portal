// "ZEKY ile haftayı değerlendirelim" — portal: veli kartı/penceresi, e-posta bağlantısı, bildirim, yönetim analizi
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { AD, sablonCoz, pencere, kayitVerisi, analiz, haftaKisa, haftaSorulari, karsilastir, VARSAYILAN_SABLON } from '../js/haftalik-degerlendirme-core.mjs';

const oku = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('ortak çekirdek portalda çalışır: ad, Cuma 19:00 penceresi, eski şablonun yeni sete geçmesi', () => {
  assert.equal(AD, 'ZEKY ile haftayı değerlendirelim');
  assert.equal(pencere(new Date('2026-12-18T16:00:00Z')).acik, true);    // Cuma 19:00 İstanbul
  assert.equal(pencere(new Date('2026-12-18T15:59:00Z')).acik, false);
  assert.equal(sablonCoz({ baslik: 'Bu hafta nasıl gitti?', sorular: [{ id: 's1' }] }).sorular.length, 13);
  assert.deepEqual([haftaSorulari(VARSAYILAN_SABLON, '2026-W51').length, haftaSorulari(VARSAYILAN_SABLON, '2026-W52').length], [8, 13]);
  const v = kayitVerisi({ email: 'A@B.com', cocuk: { id: 'c1', ogrenciAdSoyad: 'Asım Bay', sinif: 'Lavanta' }, sablon: VARSAYILAN_SABLON,
    yanitlar: { h1: 5, h3: 'tamamen', h4: 'kolay' }, hafta: '2026-W51', kaynak: 'portal' });
  assert.deepEqual([v.veliEmail, v.puan, v.kaynak], ['a@b.com', 10, 'portal']);
  assert.equal(analiz([], VARSAYILAN_SABLON, {}).yanit, 0);
  assert.equal(haftaKisa('2026-W51'), '14 Ara');
  const k = (h, puan) => ({ veliEmail: h + '@x', hafta: h, sinif: 'Lavanta', puan, yanitlar: {} });
  const a = analiz([k('2026-W49', 9), k('2026-W50', 8.5), k('2026-W51', 6)], VARSAYILAN_SABLON, { hafta: '2026-W51', haftaSayisi: 4 });
  assert.ok(a.isaretler.some(i => i.metin.includes('%90 → %60')), 'işaretler yüzde ile');
  assert.equal(karsilastir([k('2026-W51', 7)], VARSAYILAN_SABLON, { haftalar: ['2026-W51'] }).okul.memnuniyet, 70);
});

test('portal kopyası içe aktarmayı sürüm ekiyle yapar; görseller depoda', () => {
  assert.match(oku('js/haftalik-degerlendirme-ui.mjs'), /from '\.\/haftalik-degerlendirme-core\.mjs\?v=1'/);
  assert.ok(existsSync(new URL('../img/giris/zeky-degerlendirme.webp', import.meta.url)));
  assert.ok(existsSync(new URL('../img/giris/zeky-degerlendirme-eposta.png', import.meta.url)), 'e-postadaki görsel portaldan sunulur');
});

test('veli: ana sayfa kartı, ZEKY ile aynı kayıt (memnuniyet/{email__hafta}), ?haftalik=1 bağlantısı', () => {
  const m = oku('moduller/veli-haftalik.js');
  assert.match(m, /fb\.doc\(db, 'memnuniyet', `\$\{e\}__\$\{d\.p\.hafta\}`\)/);
  assert.match(m, /kayitVerisi\(\{ email: e, cocuk: d\.cocuk, sablon: d\.sablon, yanitlar, hafta: d\.p\.hafta, kaynak: 'portal' \}\)/);
  assert.match(m, /olusturuldu: fb\.serverTimestamp\(\)/);
  assert.match(m, /searchParams\.get\('haftalik'\) === '1'/);
  assert.match(m, /d\.durum !== 'acik'\) \{ kap\.hidden = true; return; \}/);
  assert.match(m, /sablon: d\.sablon, hafta: d\.p\.hafta,/, 'form o haftanın sorularını (ayın son haftasında öğretmen bölümü) gösterir');
  const html = oku('index.html');
  const bas = html.indexOf('function caHomeHTML');
  assert.ok(html.indexOf('<div id="caHomeHaftalik" hidden></div>', bas) > html.indexOf('<div id="caHomeBelgeUyari" hidden></div>', bas));
  assert.ok(html.includes('modulYukle("veli-haftalik").then(m => m && m.kartCiz("caHomeHaftalik"))'));
  assert.match(html, /else if \(tip === "memnuniyet-anket"\) \{[\s\S]{0,200}m\?\.ac\(\);/);
});

test('yönetim: yalnız kurucu müdür ve müdür; menü, sekme ve panel bağlı', () => {
  const html = oku('index.html');
  assert.match(html, /haftalikDegerlendirme: \["kurucu_mudur", "mudur"\],/);
  assert.match(html, /haftalikDegerlendirme: \{ tablar: \["haftalikDegerlendirme"\], varsayilan: "haftalikDegerlendirme", ad: "Haftalık Değerlendirme" \}/);
  assert.match(html, /data-modul="haftalikDegerlendirme" onclick="modulSec\('haftalikDegerlendirme'\)"/);
  assert.match(html, /<div class="tab-panel" id="tab-haftalikDegerlendirme">\s*<div id="haftalikDegerlendirmeKok"><\/div>/);
  assert.ok(html.includes('modulYukle("haftalik-degerlendirme-yonetim").then(m => m && m.panelKur("haftalikDegerlendirmeKok"))'));
  const y = oku('moduller/haftalik-degerlendirme-yonetim.js');
  assert.match(y, /fb\.where\('hafta', '>=', enEski\)/);
  assert.match(y, /analiz\(D\.kayitlar, D\.sablon/);
  // Sınıflar arası karşılaştırma (bu hafta / son 4 hafta), fark nedeni, ayın öğretmen bölümü, sınıfa göre soru soru
  assert.match(y, /karsilastir\(D\.kayitlar, D\.sablon, \{ haftalar, ogrenciler: D\.ogrenciler \}\)/);
  assert.match(y, /data-hdy-donem="4"/);
  assert.match(y, /Fark nereden geliyor\?/);
  assert.match(y, /ogretmenBolumu\(D\.kayitlar, D\.sablon/);
  assert.match(y, /Yalnız yönetim görür/);
  assert.match(y, /data-hdy-sinif=/);
  assert.match(y, /fb\.collection\(db, 'personeller'\)/);
});

test('sürüm ve önbellek: yeni modüller ve görsel önbellekte, sürümler eşit', () => {
  const html = oku('index.html'), sw = oku('serviceworker.js');
  const surum = html.match(/window\.PORTAL_SURUM = "([^"]+)"/)[1];
  assert.equal(sw.match(/const CACHE_VERSION = "([^"]+)"/)[1], surum);
  for (const f of [`./moduller/veli-haftalik.js?v=${surum}`, `./moduller/haftalik-degerlendirme-yonetim.js?v=${surum}`,
    './js/haftalik-degerlendirme-core.mjs?v=1', './js/haftalik-degerlendirme-ui.mjs?v=1', './img/giris/zeky-degerlendirme.webp']) {
    assert.ok(sw.includes(`"${f}"`), f);
  }
});

test('ortak çekirdek ve görünüm ZEKY ile aynı (yalnız içe aktarma sürüm eki farklı)', async () => {
  const { readFile } = await import('node:fs/promises');
  const zeky = new URL('../../zeky-app/www/js/', import.meta.url);
  let zCore, zUi;
  try { zCore = await readFile(new URL('haftalik-degerlendirme-core.mjs', zeky), 'utf8'); zUi = await readFile(new URL('haftalik-degerlendirme-ui.mjs', zeky), 'utf8'); }
  catch { return; }   // ZEKY deposu yanında değilse atlanır
  assert.equal(oku('js/haftalik-degerlendirme-core.mjs'), zCore);
  const pUi = oku('js/haftalik-degerlendirme-ui.mjs').split('\n').filter(l => !l.startsWith('// Portal kopyası')).join('\n').replace("core.mjs?v=1'", "core.mjs'");
  assert.equal(pUi, zUi);
});

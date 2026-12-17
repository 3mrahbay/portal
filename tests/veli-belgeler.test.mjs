import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sozlesmeKopyasi, kopyaGovdesi, kopyaDurumu, belgelerimHtml, LOGO_OKUL_YER, LOGO_MEB_YER, KOPYA_SINIRI } from '../js/veli-belgeler.js';

const OKUL = 'data:image/png;base64,' + 'A'.repeat(5000), MEB = 'data:image/png;base64,' + 'B'.repeat(4000);
const govde = `<div class="header-logolu"><img src="${OKUL}"><img src="${MEB}"></div><p>Madde 1</p><div class="plan-sayfa"><img src="${OKUL}"></div>`;
const NOW = new Date('2026-12-17T10:00:00Z');

test('kopya: logolar gömülmez, açarken geri konur', () => {
  const k = sozlesmeKopyasi(govde, {logoOkul: OKUL, logoMeb: MEB, yayinlayan: 'mudur@ornek.com', kaynakGuncellendi: '2026-12-10T09:00:00Z', now: NOW});
  assert.ok(!k.govde.includes('AAAA') && !k.govde.includes('BBBB'));
  assert.equal(k.govde.split(LOGO_OKUL_YER).length - 1, 2);
  assert.equal(k.govde.split(LOGO_MEB_YER).length - 1, 1);
  assert.equal(k.planDahil, true);
  assert.equal(k.tarih, '2026-12-17T10:00:00.000Z');
  assert.equal(kopyaGovdesi(k, {logoOkul: OKUL, logoMeb: MEB}), govde);
});

test('kopya: boş ve aşırı büyük içerik reddedilir', () => {
  assert.throws(() => sozlesmeKopyasi('   '), /boş/);
  assert.throws(() => sozlesmeKopyasi('x'.repeat(KOPYA_SINIRI + 1)), /büyük/);
  assert.equal(kopyaGovdesi(null), '');
});

test('yönetim kartı: yok / güncel / eski', () => {
  assert.equal(kopyaDurumu(null).durum, 'yok');
  const k = sozlesmeKopyasi('<p>x</p>', {kaynakGuncellendi: '2026-12-10T09:00:00Z', now: NOW});
  assert.equal(kopyaDurumu(k, '2026-12-10T09:00:00Z').durum, 'guncel');
  const eski = kopyaDurumu(k, '2026-12-12T09:00:00Z');
  assert.equal(eski.durum, 'eski');
  assert.match(eski.metin, /17 Aralık 2026 tarihli kopyayı görüyor\. Kayıt sonradan değişti/);
});

test('veli ekranı: kopya varsa aç/yazdır, yoksa bilgi; isim kaçışlı', () => {
  const k = sozlesmeKopyasi(govde, {logoOkul: OKUL, logoMeb: MEB, now: NOW});
  const html = belgelerimHtml({kopya: k, ogrenciAd: 'Ada <b>Deneme</b>', donem: '2026-2027'});
  assert.match(html, /data-vb="ac"/);
  assert.match(html, /data-vb="yazdir"/);
  assert.match(html, /imzasız kopyasıdır/);
  assert.match(html, /Ada &lt;b&gt;Deneme&lt;\/b&gt;/);
  const bos = belgelerimHtml({kopya: null, donem: '2026-2027'});
  assert.ok(!bos.includes('data-vb='));
  assert.match(bos, /paylaşıldığında burada görünecek/);
});

test('index: bayrak, kopya yalnız veliBelgeleri.sozlesme alanına yazılır', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /yeniVeliBelgelerim: false/);
  assert.match(html, /updateDoc\(ref, \{"veliBelgeleri\.sozlesme": kopya\}\)/);
  assert.match(html, /\{"veliBelgeleri\.sozlesme": deleteField\(\)\}/);
  assert.match(html, /if \(veliBelgelerimAcik\(\) && veliAktifDonemVeri\) \{ veliRenderBelgelerim\(el\); return; \}/);
});

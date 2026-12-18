import test from 'node:test';
import assert from 'node:assert/strict';
import { aySeridiVerisi, aySeridiHtml } from '../js/finans/veli-ay-seridi.js';

test('ay şeridi: veri yoksa hiçbir şey çizilmez', () => {
  assert.equal(aySeridiVerisi(null), null);
  assert.equal(aySeridiHtml(null), '');
});

test('ay şeridi tutar yazmaz, yalnız ay durumlarını ve sayıları gösterir', () => {
  const v = { aylar: [
    { id: '2026-09', kisa: 'Eyl', durum: 'tam', oran: 1, bu: false },
    { id: '2026-10', kisa: 'Eki', durum: 'kismi', oran: 0.4, bu: false },
    { id: '2026-11', kisa: 'Kas', durum: 'gecik', oran: 0, bu: false },
    { id: '2026-12', kisa: 'Ara', durum: 'bos', oran: 0, bu: true }
  ], odendi: 1, kismi: 1, gecikti: 1, bekliyor: 1, ucretsiz: false };
  const h = aySeridiHtml(v);
  assert.match(h, /--ay-sayisi:4/);
  assert.match(h, /class="vz-ay tam"/);
  assert.match(h, /class="vz-ay kismi"[^>]*><i style="--oran:40%">/);
  assert.match(h, /class="vz-ay gecik"/);
  assert.match(h, /class="vz-ay bos bu"/);
  assert.match(h, /<b>1<\/b> ay gecikti/);
  assert.doesNotMatch(h, /TL|₺|\d{3}\.\d{3}/);
});

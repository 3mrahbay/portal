import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { childAudience, contentChildIds } from '../js/egitim-gruplari-core.mjs';

const index = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('takvim öğrenci seçici çoklu seçime açık', () => {
  assert.match(index, /<select id="takvimHedefOgrenci" multiple size="7"/);
});

test('kayıt çoklu öğrenciyi duyuru/galeri ile aynı alanlarla yazar', () => {
  assert.match(index, /childAudience\(secili\.map\(o => o\.value\)/);
  assert.match(index, /ogrenciIds, ogrenciler: ogrenciIds,/);
  const h = childAudience(['a1', 'b2'], { a1: 'Ada', b2: 'Bora' });
  assert.equal(h.hedefDeger, 'a1');
  assert.deepEqual(h.ogrenciIds, ['a1', 'b2']);
  assert.equal(h.hedefOgrenciAd, '2 öğrenci');
});

test('veli takvimi ikinci çocuğun velisine de gösterir', () => {
  const blok = index.slice(index.indexOf('function takvimVeliyeUygunMu'), index.indexOf('window.veliTakvimGunTikla'));
  assert.match(blok, /contentChildIds\(e\)/);
  const e = { hedefTur: 'ogrenci', hedefDeger: 'a1', ogrenciIds: ['a1', 'b2'], ogrenciler: ['a1', 'b2'] };
  assert.ok(contentChildIds(e).includes('b2'));
  assert.ok(!contentChildIds(e).includes('c3'));
});

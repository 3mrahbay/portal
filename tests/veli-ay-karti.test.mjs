import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { odemePlani, kurus } from '../js/finans/core.js';
import { veliAyOzeti, veliAyKartiHtml } from '../js/finans/veli-ay-karti.js';
import { tahsilatDagit, topluTahsilatUygula } from '../js/finans/odemeler/toplu-tahsilat.js';

const NOW = new Date('2026-12-17T10:00:00Z');
const civan = () => ({
  aidatAyarlari: {
    aylikAidat: 35000, baslangicAyi: '2026-10', gercekAySayisi: 9, taksitSayisi: 9,
    pesinTuru: 'kismi', pesinIndirimOrani: 0, kismiPesinTutar: 98845, kismiKalanSekli: 'aylik',
    digerUcretler: { egitimMateryali: 36000, okulKiyafeti: 9555, ormanKiyafeti: 5600, servis1: 8600 }
  },
  aylikOdemeler: {}, digerOdemeler: {}
});
function pesinli() {
  const veri = civan(), plan = odemePlani(veri, NOW);
  const d = tahsilatDagit(plan, { tutarKurus: kurus(150000), digerSecili: ['diger-egitimMateryali', 'diger-okulKiyafeti', 'diger-ormanKiyafeti'] });
  const u = topluTahsilatUygula(veri, d, { tarih: '2026-09-28', yontem: 'havale', grup: 'grp_abcdef123456' }, d.map((_, i) => 'muh_' + String(i).padStart(12, 'b')), 'e', NOW);
  return { ...veri, ...u.degisiklik };
}

test('veli kartı: Civan — ay karoları, yüzde ve açıklama tasarımdaki gibi', () => {
  const o = veliAyOzeti(pesinli(), NOW);
  assert.equal(o.yuzde, 31);
  assert.equal(o.egitimOdenen, 98845);
  assert.deepEqual(o.karolar.slice(0, 4).map(k => [k.ad, k.durum, k.alt]), [
    ['Ekim', 'tam', 'Ödendi'], ['Kasım', 'tam', 'Ödendi'], ['Aralık', 'kismi', '6.155 kaldı'], ['Ocak', 'bos', '35.000']
  ]);
  assert.match(o.aciklama, /28 Eylül'deki 150\.000 TL ödemenizin 51\.155 TL'si kırtasiye, okul kıyafeti, orman kıyafeti ücretine, 98\.845 TL'si eğitim ücretine ayrıldı\./);
  assert.match(o.aciklama, /Ekim ve Kasım tamamen ödendi; Aralık ayından 6\.155 TL kaldı\./);
});

test('veli kartı: sıradaki ödemeler vade sırasıyla, ileri aylar tek satırda', () => {
  const o = veliAyOzeti(pesinli(), NOW);
  assert.deepEqual(o.siradaki.map(s => s.ad), ['Aralık kalanı', 'Ocak', 'Şubat – Haziran', 'Servis · I. dönem']);
  assert.equal(o.siradaki[0].tutar, '6.155 TL');
  assert.equal(o.siradaki[0].alt, 'Son ödeme 15 Ocak');
  assert.equal(o.siradaki[2].alt, 'Her ay 35.000 TL');
  assert.equal(o.siradaki[2].tutar, '175.000 TL');
  assert.deepEqual(o.digerler.filter(d => d.odendi).map(d => d.ad), ['Kırtasiye', 'Okul kıyafeti', 'Orman kıyafeti']);
});

test('veli kartı: planı olmayan öğrencide çizilmez; gecikmiş ay işaretlenir', () => {
  assert.equal(veliAyOzeti(null, NOW), null);
  assert.equal(veliAyKartiHtml({}, NOW), '');
  const veri = { aidatAyarlari: { aylikAidat: 10000, baslangicAyi: '2026-10', gercekAySayisi: 3 }, aylikOdemeler: { '2026-10': { odenenTutar: 10000 } } };
  const o = veliAyOzeti(veri, NOW);
  assert.equal(o.karolar[1].gecikmis, true);
  assert.equal(o.siradaki[0].ad, 'Kasım');
  assert.match(o.siradaki[0].alt, /Gecikti/);
  const html = veliAyKartiHtml(veri, NOW);
  assert.match(html, /Ödemeniz hangi ayları karşılıyor\?/);
  assert.ok(!html.includes('<script'), 'yalnız işaretleme');
});

test('veli ekranı kancası ve bayrak', () => {
  const parent = readFileSync(new URL('../js/finans/parent.js', import.meta.url), 'utf8');
  assert.match(parent, /\$\{ctx\.ayKarti\?ctx\.ayKarti\(v\):''\}/);
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /yeniVeliOdemelerim: false/);
  assert.match(html, /m\.portalVeli\(el,\{ayKarti:veliAyKartiAcik\(\)\}\)/);
});

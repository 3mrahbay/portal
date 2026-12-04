import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {faturaDurumu, ogrenciAyMatrisi, matrisHtml, yetkili} from '../js/finans/invoices/sayfa.js';
import {zenginlestir} from '../js/finans/invoices/workspace.js';
import {mevcutFaturaGerekcesi} from '../js/finans/invoices/sure.js';

const now = new Date('2026-12-04T10:00:00+03:00');
const satir = (id, ogr, kalemId, date, decision = {requirement: 'review'}, ek = {}) => ({
  id, name: ogr, item: 'Eğitim', date, amountMinor: 3700000, status: 'candidate', decision,
  source: {donem: '2026-2027', ogrenciId: ogr, kalemId, hareketId: id}, ...ek
});

test('fatura durumu: kesildi, eksik, gecikti, taslak, hazır, istisna, düzeltme', () => {
  const r = zenginlestir([
    satir('a', 'o1', '2026-11', '2026-11-20'),
    satir('b', 'o1', '2026-10', '2026-10-20'),
    satir('c', 'o1', '2026-09', '2026-09-20', {requirement: 'excluded', reason: mevcutFaturaGerekcesi({no: 'ARV1', tarih: '2026-09-25'})}),
    satir('d', 'o2', '2026-11', '2026-11-20', {requirement: 'required', reviewed: false}),
    satir('e', 'o2', '2026-10', '2026-10-05', {requirement: 'required', reviewed: true}),
    satir('f', 'o2', '2026-09', '2026-09-05', {requirement: 'excluded', reason: 'Burs'}),
    satir('g', 'o2', '__onOdeme', '2026-08-20', {requirement: 'required', correction: {type: 'return', wrongNo: 'X', note: ''}})
  ], now);
  const d = Object.fromEntries(r.map(x => [x.id, faturaDurumu(x)]));
  assert.deepEqual(d, {a: 'eksik', b: 'gecikti', c: 'kesildi', d: 'taslak', e: 'hazir', f: 'istisna', g: 'duzeltme'});
});

test('çocuk × ay matrisi: ay sütunları plandan, ay dışı kalemler "Diğer"de; en kötü durum hücreye', () => {
  const rows = zenginlestir([
    satir('a', 'o1', '2026-11', '2026-11-20'),
    satir('a2', 'o1', '2026-11', '2026-11-25', {requirement: 'excluded', reason: mevcutFaturaGerekcesi({no: 'ARV9', tarih: '2026-11-26'})}),
    satir('b', 'o1', '2026-10', '2026-10-20'),
    satir('g', 'o2', '__onOdeme', '2026-08-20', {requirement: 'excluded', reason: mevcutFaturaGerekcesi({no: 'ARV2', tarih: '2026-08-21'})})
  ], now);
  const data = {
    ogrenciler: [{id: 'o1', ad: 'Ada Yılmaz', sinif: 'Güneş'}, {id: 'o2', ad: 'Bora Kaya', sinif: 'Ay'}],
    satirlar: [{ogrenciId: 'o1', id: '2026-09', beklenen: 37000}, {ogrenciId: 'o1', id: '2026-10', beklenen: 37000}, {ogrenciId: 'o1', id: '2026-11', beklenen: 37000},
      {ogrenciId: 'o2', id: '2026-09', beklenen: 37000}, {ogrenciId: 'o2', id: '__onOdeme', beklenen: 37000}]
  };
  const m = ogrenciAyMatrisi(rows, data);
  assert.deepEqual(m.aylar, ['2026-09', '2026-10', '2026-11']);
  const ada = m.ogrenciler[0], bora = m.ogrenciler[1];
  assert.equal(ada.hucreler['2026-11'].durum, 'eksik');
  assert.equal(ada.hucreler['2026-11'].satirlar.length, 2);
  assert.equal(ada.hucreler['2026-10'].durum, 'gecikti');
  assert.equal(ada.hucreler['2026-09'].durum, 'odeme_yok');
  assert.equal(ada.acik, 2);
  assert.equal(bora.hucreler.diger.durum, 'kesildi');
  assert.equal(bora.hucreler['2026-11'].durum, 'bos');
  assert.equal(bora.acik, 0);
  assert.deepEqual({k: m.ozet.kesildi, e: m.ozet.eksik, g: m.ozet.gecikti, t: m.ozet.tahsilat}, {k: 2, e: 1, g: 1, t: 4});
  const html = matrisHtml(m, {yalnizAcik: true});
  assert.match(html, /Ada Yılmaz/);
  assert.doesNotMatch(html, /Bora Kaya/);
  assert.match(html, /data-durum="gecikti"/);
  assert.match(matrisHtml(m, {ara: 'bora'}), /Bora Kaya/);
  assert.match(matrisHtml(m, {sinif: 'Yok'}), /Eşleşen çocuk yok/);
});

test('yetki: yalnız yönetim ve muhasebe', () => {
  assert.equal(yetkili({rol: 'muhasebe'}), true);
  assert.equal(yetkili({rol: 'mudur_yardimcisi'}), false);
  assert.equal(yetkili({rol: 'veli'}), false);
  assert.equal(yetkili({isAdmin: true}), true);
});

test('portal: sol menüde Faturalar, aidat kutucuğunda "Faturasını kes"', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /data-modul="faturalar" onclick="modulSec\('faturalar'\)"/);
  assert.match(html, /faturalar:\s*\["kurucu_mudur", "mudur", "muhasebe"\]/);
  assert.match(html, /faturalar:\s*\{ tablar: \["faturalar"\]/);
  assert.match(html, /id="tab-faturalar"/);
  assert.match(html, /m\.portalFaturalar\(el\)/);
  assert.match(html, /🧾 Faturasını kes/);
  assert.match(html, /sekmeyeErisim\("faturalar"\)/);
  assert.doesNotMatch(html, /portal-entry\.js\?v=249/);
  const giris = readFileSync(new URL('../js/finans/portal-entry.js', import.meta.url), 'utf8');
  assert.match(giris, /export async function portalFaturaKes/);
});

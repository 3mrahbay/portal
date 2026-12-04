import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {faturaTarihiKontrol,faturaTarihAraligi,kesimSuresi,mevcutFatura,mevcutFaturaGerekcesi,mukerrerUyarilari,kalemDonemi} from '../js/finans/invoices/sure.js';
import {zenginlestir,ozetKartlari} from '../js/finans/invoices/workspace.js';
import {draftDecision} from '../js/finans/invoices/drafts.js';

const now = new Date('2026-12-04T10:00:00+03:00');

test('fatura tarihi en fazla 7 gün geri, ileri tarih yok (İstanbul takvimi)', () => {
  assert.deepEqual(faturaTarihAraligi(now), {enErken: '2026-11-27', enGec: '2026-12-04'});
  assert.equal(faturaTarihiKontrol('2026-12-04', now).ok, true);
  assert.equal(faturaTarihiKontrol('2026-11-27', now).ok, true);
  assert.equal(faturaTarihiKontrol('2026-11-26', now).ok, false);
  assert.equal(faturaTarihiKontrol('2026-12-05', now).ok, false);
  for (const x of ['', '2026-02-30', '04.12.2026', null]) assert.equal(faturaTarihiKontrol(x, now).ok, false);
  // Gece yarısından hemen sonra İstanbul'da yeni gün başlar (UTC hâlâ önceki gün)
  const geceYarisi = new Date('2026-12-04T21:30:00Z');       // İstanbul 5 Ara 00:30
  assert.deepEqual(faturaTarihAraligi(geceYarisi), {enErken: '2026-11-28', enGec: '2026-12-05'});
});

test('kesim süresi: kalan gün, yaklaşan ve dolan', () => {
  assert.deepEqual(kesimSuresi('2026-12-02', now), {durum: 'acik', sonGun: '2026-12-09', kalan: 5});
  assert.equal(kesimSuresi('2026-11-28', now).durum, 'yaklasiyor');
  assert.equal(kesimSuresi('2026-11-27', now).kalan, 0);
  assert.equal(kesimSuresi('2026-11-26', now).durum, 'doldu');
  assert.equal(kesimSuresi('', now).durum, 'tarih_yok');
});

test("İşbaşı'nda kesilmiş fatura kaydı mevcut taslak kurallarına uyar ve geri okunur", () => {
  const reason = mevcutFaturaGerekcesi({no: 'GIB2026000123', tarih: '2026-11-21', not: 'Elle kesildi'});
  const p = draftDecision({requirement: 'excluded', reason, servicePeriod: '', productCode: '', taxRateBps: null, taxApproved: false, reviewed: true});
  assert.deepEqual(mevcutFatura(p), {no: 'GIB2026000123', tarih: '2026-11-21', not: 'Elle kesildi'});
  assert.equal(mevcutFatura({requirement: 'excluded', reason: 'Burs'}), null);
  assert.equal(mevcutFatura({requirement: 'required', reason}), null);
  assert.throws(() => mevcutFaturaGerekcesi({no: '', tarih: '2026-11-21'}));
  assert.throws(() => mevcutFaturaGerekcesi({no: 'X', tarih: '21.11.2026'}));
  assert.ok(reason.length <= 500);
});

test('mükerrer uyarısı: aynı öğrenci + aynı ay için ikinci fatura kaydı', () => {
  const src = (id, kalemId = '2026-11') => ({donem: '2026-2027', ogrenciId: 's1', kalemId, hareketId: id});
  const kesildi = {requirement: 'excluded', reason: mevcutFaturaGerekcesi({no: 'A1', tarih: '2026-11-21'})};
  const rows = [
    {id: 'r1', source: src('h1'), decision: kesildi},
    {id: 'r2', source: src('h2'), decision: {requirement: 'required'}},
    {id: 'r3', source: src('h3', '2026-12'), decision: {requirement: 'required'}},
    {id: 'r4', source: src('h4'), decision: {requirement: 'excluded', reason: 'Burs'}}
  ];
  const u = mukerrerUyarilari(rows);
  assert.match(u.get('r2'), /İşbaşı'nda kesilmiş fatura var \(No: A1\)/);
  assert.match(u.get('r1'), /2 ayrı fatura kaydı/);
  assert.ok(!u.has('r3'), 'farklı ay');
  assert.ok(!u.has('r4'), 'istisna sayılmaz');
});

test('çalışma alanı sırası ve özet: süresi yaklaşan başta, sonuçlananlar sonda', () => {
  const r = (id, date, decision = {requirement: 'review'}, status = 'candidate') =>
    ({id, name: id, date, status, decision, amountMinor: 100, source: {donem: '2026-2027', ogrenciId: id, kalemId: '2026-11', hareketId: id}});
  const rows = zenginlestir([
    r('acik', '2026-12-02'), r('doldu', '2026-11-10'), r('yakin', '2026-11-28'),
    r('kesildi', '2026-11-29', {requirement: 'excluded', reason: mevcutFaturaGerekcesi({no: 'N9', tarih: '2026-11-29'})}, 'reviewed')
  ], now);
  assert.deepEqual(rows.map(x => x.id), ['yakin', 'acik', 'doldu', 'kesildi']);
  assert.equal(rows[3].status, 'existing');
  assert.match(rows[3].sureEtiket, /İşbaşı No N9/);
  const k = Object.fromEntries(ozetKartlari(rows).map(c => [c.label, c.value]));
  assert.equal(k['7 gün içinde kesilmeli'], '2');
  assert.equal(k['Süresi geçen'], '1');
  assert.equal(k["Kontrol edildi / İşbaşı'nda"], '1');
  assert.equal(kalemDonemi('2026-11'), 'Kasım 2026');
});

test('gerçek kesim hâlâ kapalı; ekran fatura tarihini 7 gün kuralıyla anlatır', () => {
  const ws = readFileSync(new URL('../js/finans/invoices/workspace.js', import.meta.url), 'utf8');
  assert.match(ws, /en fazla 7 gün geriye/);
  assert.match(ws, /İşbaşı'nda zaten kesildi/);
  assert.doesNotMatch(ws, /liveIssue\(|simulateIssue\(/);
});

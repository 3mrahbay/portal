import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {faturaTarihiKontrol,faturaTarihAraligi,kesimSuresi,mevcutFatura,mevcutFaturaGerekcesi,mukerrerUyarilari,kalemDonemi,VARSAYILAN_KDV,KDV_SECENEKLERI,varsayilanUrunKodu,tutarCoz,tahsilatTarihiHatasi,ESKI_FATURA_BASLANGIC} from '../js/finans/invoices/sure.js';
import {zenginlestir,ozetKartlari} from '../js/finans/invoices/workspace.js';
import {draftDecision,draftIssues,aliciHatasi} from '../js/finans/invoices/drafts.js';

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

test('kesim süresi: ödemenin ait olduğu ayın faturası sonraki ayın 7\'sine kadar', () => {
  // ekim ödemesi → 7 kasım
  assert.deepEqual(kesimSuresi('2026-10-20', now, '2026-10'), {durum: 'doldu', sonGun: '2026-11-07', kalan: -27, ay: '2026-10', esas: 'hizmet_ayi'});
  assert.deepEqual(kesimSuresi('2026-11-28', now, '2026-11'), {durum: 'acik', sonGun: '2026-12-07', kalan: 3, ay: '2026-11', esas: 'hizmet_ayi'});
  // geç ödeme: son gün hizmet ayına göre değişmez (4 Aralık'ta ödenen kasım aidatı → 7 Aralık)
  assert.deepEqual(kesimSuresi('2026-12-04', now, '2026-11'), {durum: 'acik', sonGun: '2026-12-07', kalan: 3, ay: '2026-11', esas: 'hizmet_ayi'});
  assert.equal(kesimSuresi('2026-11-05', now, '2026-10').durum, 'doldu');
  // erken ödeme: hizmet ayı esas; aralık → 7 ocak (yıl geçişi)
  assert.equal(kesimSuresi('2026-11-25', now, '2026-12').sonGun, '2027-01-07');
  assert.equal(kesimSuresi('2026-11-10', new Date('2026-12-05T09:00:00+03:00'), '2026-11').durum, 'yaklasiyor');
  assert.equal(kesimSuresi('2026-11-10', new Date('2026-12-07T23:00:00+03:00'), '2026-11').kalan, 0);
  assert.equal(kesimSuresi('2026-11-10', new Date('2026-12-08T00:30:00+03:00'), '2026-11').durum, 'doldu');
  assert.equal(kesimSuresi('', now, 'pesin').durum, 'tarih_yok');
  // ay dışı kalem (peşinat, kıyafet): tahsilattan itibaren 7 gün
  assert.deepEqual(kesimSuresi('2026-11-30', now, '__onOdeme'), {durum: 'acik', sonGun: '2026-12-07', kalan: 3, ay: '', esas: 'tahsilat'});
  assert.equal(kesimSuresi('2026-11-20', now, 'diger-kiyafet').durum, 'doldu');
  assert.equal(kesimSuresi('2026-09-30', now).sonGun, '2026-10-07');
});

test('varsayılanlar: %10 KDV, İşbaşı ürün kodları', () => {
  assert.equal(VARSAYILAN_KDV, 10);
  assert.deepEqual(KDV_SECENEKLERI, [1, 8, 10, 18, 20]);
  assert.equal(varsayilanUrunKodu('Kasım eğitim hizmeti'), 'B00006');
  assert.equal(varsayilanUrunKodu('Kırtasiye'), '40512467');
  assert.equal(varsayilanUrunKodu('Kıyafet'), '');
});

test('alıcı: varsayılan öğrenci; veli ve şirket yalnız açıkça seçilince ve kimlikle', () => {
  const temel = {requirement: 'required', reason: '', servicePeriod: 'Kasım 2026', productCode: 'B00006', taxRateBps: 1000, taxApproved: true, reviewed: true};
  assert.deepEqual(draftDecision({...temel, recipient: {type: 'company', taxId: '3360583305', name: ''}, note: 'X adına gönderilen ödemeye istinaden kesilen fatura.'}).recipient.type, 'company');
  assert.throws(() => draftDecision({...temel, recipient: {type: 'company', taxId: '12', name: ''}}));
  assert.throws(() => draftDecision({...temel, recipient: {type: 'parent', taxId: '12345678901', name: ''}}), /Velinin/);
  assert.throws(() => draftDecision({...temel, recipient: {type: 'parent', taxId: '12345678901', name: 'Ad Soyad', extra: 1}}));
  assert.throws(() => draftDecision({...temel, note: 'x'.repeat(501)}));
  assert.equal(aliciHatasi({type: 'company', taxId: '12345678901', name: ''}), '', 'şahıs şirketi TCKN ile');
  assert.equal(aliciHatasi(undefined), '');
  // Öğrenci T.C. eksikken şirket alıcısında öğrenci kimlik uyarısı çıkmaz, öğrencide çıkar
  const d = {blockers: [], recipient: {kind: 'student', studentId: 's', name: 'Ada', tckn: ''}, source: {ogrenciId: 's'}};
  assert.ok(draftIssues(d, temel).some(x => x.includes('Öğrencinin')));
  assert.ok(!draftIssues(d, {...temel, recipient: {type: 'company', taxId: '3360583305', name: ''}}).some(x => x.includes('Öğrencinin')));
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
  assert.match(u.get('r1'), /tek fatura kesilir; bu öğrenci ve ay için 2 fatura kaydı/);
  assert.ok(!u.has('r3'), 'farklı ay');
  assert.ok(!u.has('r4'), 'istisna sayılmaz');
});

test('çalışma alanı sırası ve özet: süresi yaklaşan başta, sonuçlananlar sonda', () => {
  const r = (id, date, decision = {requirement: 'review'}, status = 'candidate') =>
    ({id, name: id, date, status, decision, amountMinor: 100, source: {donem: '2026-2027', ogrenciId: id, kalemId: date.slice(0, 7), hareketId: id}});
  const yakinZaman = new Date('2026-12-06T10:00:00+03:00');
  const rows = zenginlestir([
    r('acik', '2026-12-02'), r('doldu', '2026-10-10'), r('yakin', '2026-11-28'),
    r('kesildi', '2026-11-29', {requirement: 'excluded', reason: mevcutFaturaGerekcesi({no: 'N9', tarih: '2026-11-29'})}, 'reviewed')
  ], yakinZaman);
  assert.deepEqual(rows.map(x => x.id), ['yakin', 'acik', 'doldu', 'kesildi']);
  assert.equal(rows[3].status, 'existing');
  assert.match(rows[3].sureEtiket, /İşbaşı No N9/);
  const k = Object.fromEntries(ozetKartlari(rows).map(c => [c.label, c.value]));
  assert.equal(k['Süresi içinde kesilecek'], '2');
  assert.equal(k['Süresi geçen'], '1');
  assert.equal(k["Kontrol edildi / İşbaşı'nda"], '1');
  assert.equal(kalemDonemi('2026-11'), 'Kasım 2026');
});

test('gerçek kesim hâlâ kapalı; ekran fatura tarihini 7 gün kuralıyla anlatır', () => {
  const ws = readFileSync(new URL('../js/finans/invoices/workspace.js', import.meta.url), 'utf8');
  assert.match(ws, /en fazla 7 gün geriye/);
  assert.match(ws, /sonraki ayın 7'sine/);
  assert.match(ws, /İşbaşı'nda zaten kesildi/);
  assert.doesNotMatch(ws, /liveIssue\(|simulateIssue\(/);
});

test('düzenlenebilir hizmet, tarih ve tutar (kısmi ödeme): kaynak saklanır, fark gösterilir', () => {
  assert.equal(tutarCoz('37.000,00'), 3700000);
  assert.equal(tutarCoz('20 000,5'), 2000050);
  assert.equal(tutarCoz('37.000'), 3700000);
  for (const x of ['', 'abc', '0', '12,345', '-5']) assert.equal(tutarCoz(x), null);
  assert.equal(tahsilatTarihiHatasi('2026-12-05', now), 'Tahsilat tarihi ileri bir gün olamaz.');
  assert.match(tahsilatTarihiHatasi('2024-12-31', now), /Ocak 2025/);
  assert.equal(tahsilatTarihiHatasi('2026-11-15', now), '');
  assert.equal(ESKI_FATURA_BASLANGIC, '2025-01-01');
  const [r] = zenginlestir([{id: 'a', name: 'Ada', item: 'Kasım eğitim hizmeti', date: '2026-11-20', amountMinor: 3700000, status: 'draft',
    source: {donem: '2026-2027', ogrenciId: 'a', kalemId: '2026-11', hareketId: 'h'},
    decision: {requirement: 'required', itemName: 'Kasım 2026 eğitim bedeli (1. taksit)', paymentDate: '2026-11-22', amountMinor: 2000000}}], now);
  assert.equal(r.amountMinor, 2000000);
  assert.equal(r.date, '2026-11-22');
  assert.equal(r.item, 'Kasım 2026 eğitim bedeli (1. taksit)');
  assert.deepEqual(r.kaynak, {item: 'Kasım eğitim hizmeti', date: '2026-11-20', amountMinor: 3700000});
  assert.match(r.duzenleme, /hizmet yazısı, tarih .*tutar/);
  const temel = {requirement: 'required', reason: '', servicePeriod: '', productCode: '', taxRateBps: 1000, taxApproved: false, reviewed: false};
  assert.throws(() => draftDecision({...temel, amountMinor: 0}));
  assert.throws(() => draftDecision({...temel, amountMinor: 12.5}));
  assert.throws(() => draftDecision({...temel, itemName: '  '}));
  assert.throws(() => draftDecision({...temel, paymentDate: '22.11.2026'}));
  assert.equal(draftDecision({...temel, amountMinor: 2000000}).amountMinor, 2000000);
});

test('yanlış kesilen fatura: iptal ya da iade seçilir; düzeltilen fatura mükerrer sayılmaz', () => {
  const temel = {requirement: 'required', reason: '', servicePeriod: '', productCode: '', taxRateBps: 1000, taxApproved: false, reviewed: false};
  assert.equal(draftDecision({...temel, correction: {type: 'return', wrongNo: 'ARV2026000000226', note: ''}}).correction.type, 'return');
  assert.throws(() => draftDecision({...temel, correction: {type: 'sil', wrongNo: 'X', note: ''}}));
  assert.throws(() => draftDecision({...temel, correction: {type: 'cancel', wrongNo: '', note: ''}}));
  const src = id => ({donem: '2026-2027', ogrenciId: 's1', kalemId: '2026-11', hareketId: id});
  const rows = [
    {id: 'eski', source: src('h1'), decision: {requirement: 'excluded', reason: mevcutFaturaGerekcesi({no: 'ARV1', tarih: '2026-11-21'})}},
    {id: 'yeni', source: src('h2'), decision: {requirement: 'required', correction: {type: 'cancel', wrongNo: 'ARV1', note: 'Yanlış tutar'}}}
  ];
  assert.equal(mukerrerUyarilari(rows).size, 0);
  const [z] = zenginlestir([{id: 'yeni', name: 'Ada', item: 'x', date: '2026-11-20', amountMinor: 1, status: 'draft', source: src('h2'), decision: rows[1].decision}], now);
  assert.equal(z.duzeltme, 'Düzeltme: İptal · yanlış fatura No ARV1');
});

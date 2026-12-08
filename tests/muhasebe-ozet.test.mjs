import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {odemePlani} from '../js/finans/core.js';
import {ogrenciKaydi,planSatirlari} from '../js/finans/data.js';
import {muhasebeOzeti,aylikGelirGider,donemAylari,giderGrubu,degisim,gelirAyi} from '../js/finans/muhasebe/hesap.js';
import {anaVeri,anaSlaytlarHtml,SLAYTLAR} from '../js/finans/muhasebe/ana-grafik.js';

const now = new Date('2026-12-07T10:00:00+03:00');
const donem = '2026-2027';
const ayar = {baslangicAyi: '2026-09', taksitSayisi: 10, aylikAidat: 30000, hesapTuru: 'esit', digerUcretler: {egitimMateryali: 5000}};
const h = (id, tutar, tarih) => ({id, tutar, tarih, yontem: 'havale'});
function ogr(id, ad, sinif, aylik, ek = {}) {
  return ogrenciKaydi(id, {ogrenciAdSoyad: ad}, {durum: 'aktif', kayit: {sinif}, aidatAyarlari: {...ayar, ...ek}, aylikOdemeler: aylik, digerOdemeler: {}});
}
function veri() {
  const list = [
    ogr('ada', 'Ada', 'Lavanta', {'2026-09': {odenenTutar: 30000, hareketler: [h('a9', 30000, '2026-09-05')]}, '2026-10': {odenenTutar: 30000, hareketler: [h('a10', 30000, '2026-10-04')]}, '2026-11': {odenenTutar: 30000, hareketler: [h('a11', 30000, '2026-11-03')]}, '2026-12': {odenenTutar: 30000, hareketler: [h('a12', 30000, '2026-12-02')]}}),
    ogr('bora', 'Bora', 'Mimoza', {'2026-09': {odenenTutar: 30000}, '2026-10': {odenenTutar: 35000, hareketler: [h('b10', 35000, '2026-10-06')]}}),
    ogr('cem', 'Cem', 'Mimoza', {}, {pesinOdeme: true, toplamAidatBeklenen: 270000}),
    ogr('deniz', 'Deniz', 'Mimoza', {})
  ];
  for (const o of list) o.plan = odemePlani(o.veri, now);
  return {ogrenciler: list, ...planSatirlari(list, donem), donem,
    giderler: [{tutar: 20000, tarih: '2026-11-10', kategori: 'personel_ogretmen'}, {tutar: 8000, tarih: '2026-12-01', kategori: 'sabit_kira'}, {tutar: 2000, tarih: '2026-12-03', kategori: ''}, {tutar: 999, tarih: '2025-12-03', kategori: 'sabit_kira'}],
    bildirimler: [{ogrenciId: 'bora', durum: 'bekliyor', bildirilenTutar: 30000}, {ogrenciId: 'ada', durum: 'onaylandi'}]};
}

test('dönem ayları ve gider grubu', () => {
  assert.deepEqual(donemAylari('2026-2027').slice(0, 2), ['2026-09', '2026-10']);
  assert.equal(donemAylari('2026-2027')[11], '2027-08');
  assert.equal(giderGrubu('personel_sgk'), 'personel'); assert.equal(giderGrubu('isletme_diger'), 'isletme'); assert.equal(giderGrubu(''), 'diger'); assert.equal(giderGrubu('bilinmeyen'), 'diger');
  assert.equal(degisim(120, 100), 20); assert.equal(degisim(5, 0), null);
  assert.equal(gelirAyi({tarih: '2026-10-05'}), '2026-10'); assert.equal(gelirAyi({tarih: '', kalemId: '2026-09'}), '2026-09');
});

test('aylık gelir – gider – net: paranın girdiği ay, tarihsiz eski kayıt kalemin ayı', () => {
  const d = veri();
  const s = aylikGelirGider(d.gelirler, d.giderler, ['2026-09', '2026-10', '2026-11', '2026-12']);
  assert.deepEqual(s.map(a => [a.ay, a.gelir, a.gider, a.net]), [
    ['2026-09', 60000, 0, 60000], ['2026-10', 65000, 0, 65000], ['2026-11', 30000, 20000, 10000], ['2026-12', 30000, 10000, 20000]
  ]);
});

test('muhasebe özeti: kpi, kuyruklar, kontroller, grafik verileri, listeler', () => {
  const z = muhasebeOzeti(veri(), {
    faturaKayitlari: [
      {ogrenciId: 'ada', kalemId: '2026-09', durum: 'kesildi', no: 'GIB1', faturaTarihi: '2026-10-02', tutar: 30000, ogrenci: 'Ada'},
      {ogrenciId: 'ada', kalemId: '2026-12', durum: 'eksik', sonGun: '2027-01-07', tutar: 30000, ogrenci: 'Ada'},
      {ogrenciId: 'bora', kalemId: '2026-10', durum: 'gecikti', sonGun: '2026-11-07', tutar: 35000, ogrenci: 'Bora', uyari: true}
    ],
    fisTalepleri: [{durum: 'Beklemede', tutar: 450}, {durum: 'Onaylandi', tutar: 100}],
    kkTalepleri: [{durum: 'bekliyor', tutar: 30000}, {durum: 'tamamlandi'}],
    now
  });
  assert.equal(z.buAy, '2026-12'); assert.equal(z.oncekiAy, '2026-11');
  assert.equal(z.kpi.buAyGelir, 30000); assert.equal(z.kpi.buAyGider, 10000); assert.equal(z.kpi.buAyNet, 20000);
  assert.equal(z.kpi.oncekiAyGelir, 30000);
  assert.equal(z.kpi.donemGider, 30000, 'dönem dışı gider sayılmaz');
  assert.equal(z.kpi.faturaBekleyen, 1); assert.equal(z.kpi.faturaGecikmis, 1); assert.equal(z.kpi.faturaKesildi, 1);
  const q = Object.fromEntries(z.kuyruk.map(x => [x.kod, x.sayi]));
  assert.deepEqual(q, {bildirim: 1, fis: 1, kk: 1, fatura: 2, hatirlatma: z.kpi.gecikenCocuk});
  assert.equal(z.kpi.gecikenCocuk, 1, 'Deniz Eylül ve Ekim gecikmiş'); assert.equal(z.kpi.gecikmis, 60000);
  const k = Object.fromEntries(z.kontroller.map(x => [x.kod, x.sayi]));
  assert.equal(k.elle, 1, 'Bora Eylül hareketsiz'); assert.equal(k.fazla, 1, 'Bora Ekim fazla'); assert.equal(k.pesin, 1, 'Cem peşin kaydı yok');
  assert.equal(k.mukerrer, 1); assert.equal(k.kategorisiz, 1); assert.equal(k.plansiz, 0);
  assert.deepEqual(z.aylik.map(a => a.ay), ['2026-09', '2026-10', '2026-11', '2026-12']);
  const ara = z.tahsilatAylari.find(a => a.ay === '2026-12');
  assert.equal(ara.plan, 90000); assert.equal(ara.tahsil, 30000); assert.equal(ara.bekleyen, 60000); assert.equal(ara.gecikmis, 0);
  assert.equal(z.tahsilatAylari.at(-1).ay, '2027-01', 'gelecek ay da görünür');
  assert.deepEqual(z.giderDagilim.map(g => [g.kod, g.tutar]), [['personel', 20000], ['sabit', 8000], ['diger', 2000]]);
  assert.ok(z.yaslandirma.some(y => y.tutar > 0));
  assert.deepEqual(z.planDagilim.map(p => [p.kod, p.sayi]), [['pesin', 1], ['esit', 3]]);
  assert.deepEqual(z.sinifOran.map(s => s.sinif), ['Lavanta', 'Mimoza']);
  assert.ok(z.sinifOran[0].oran > z.sinifOran[1].oran);
  assert.equal(z.sonTahsilatlar[0].tarih, '2026-12-02'); assert.ok(z.sonTahsilatlar.every(r => r.tarih));
  assert.equal(z.sonFaturalar[0].no, 'GIB1');
  assert.deepEqual(z.yaklasanFaturalar.map(f => [f.sonGun, f.kalanGun]), [['2026-11-07', -30], ['2027-01-07', 31]]);
  assert.ok(z.yaklasanVadeler.every(v => v.kalanGun >= 0 && v.kalanGun <= 14));
  assert.equal(z.sonGiderler[0].tarih, '2026-12-03');
});

test('Ana sayfa kaydırmalı grafikler: bellekteki kayıtlardan aynı hesap, 5 slayt', () => {
  const d = veri();
  const kayitlar = d.ogrenciler.map(o => ({id: o.id, o: {ogrenciAdSoyad: o.ad}, v: o.veri}));
  const data = anaVeri(kayitlar, {donem, giderler: d.giderler});
  assert.equal(data.ogrenciler.length, 4);
  const z = muhasebeOzeti(data, {now, faturaKayitlari: [{durum: 'kesildi', no: 'X1'}, {durum: 'gecikti', sonGun: '2026-12-01', ogrenci: 'Bora', tutar: 35000}]});
  assert.equal(z.kpi.buAyGelir, 30000);
  const html = anaSlaytlarHtml(z, {faturaGorunur: true});
  assert.equal((html.match(/class="ogg-slayt"/g) || []).length, 5);
  for (const s of SLAYTLAR) assert.match(html, new RegExp(`data-kod="${s.kod}"`));
  assert.match(html, /role="tablist"/); assert.match(html, /ogg-serit/); assert.match(html, /data-yon="1"/);
  assert.match(html, /Bu ay tahsilat/); assert.match(html, /Dönem tahsilat oranı/); assert.match(html, /Okul geneli/);
  assert.match(html, /%50<\/b> tahsilatın faturası kesildi/);
  const yetkisiz = anaSlaytlarHtml(z, {faturaGorunur: false});
  assert.equal((yetkisiz.match(/class="ogg-slayt"/g) || []).length, 4);
  assert.doesNotMatch(yetkisiz, /data-kod="faturalar"/);
  assert.match(anaSlaytlarHtml(muhasebeOzeti(anaVeri([], {donem}), {now}), {}), /Henüz/);
});

test('Portal bağlantısı: Muhasebe çatısı, yönlendirme ve Özet grafiği', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /id="muhasebeHubKok"/);
  assert.match(html, /m\.portalMuhasebe\(el\)/);
  assert.match(html, /window\.finansEskiAc = async function/);
  assert.match(html, /modulKey === "odemeler" \|\| modulKey === "faturalar"\) && typeof window\.muhasebeAc/);
  assert.match(html, /id="ozetGelirGiderGrafik"/);
  assert.match(html, /ozetGelirGiderCiz\(\);/);
  assert.match(html, /m\.portalAnaGrafik\(el, ogrenciler\)/);
  assert.doesNotMatch(html, /class="side-item"[^>]*data-modul="(odemeler|faturalar)"/);
  assert.match(html, /id="finansEskiDonem"/);
  const hub = readFileSync(new URL('../js/finans/muhasebe/hub.js', import.meta.url), 'utf8');
  for (const k of ['ozet', 'odemeler', 'faturalar', 'gelirgider', 'talepler', 'raporlar']) assert.match(hub, new RegExp(`kod: '${k}'`));
  for (const f of ['hub.js', 'ozet.js', 'hesap.js', 'ana-grafik.js']) {
    const src = readFileSync(new URL('../js/finans/muhasebe/' + f, import.meta.url), 'utf8');
    assert.doesNotMatch(src, /\b(setDoc|updateDoc|addDoc|deleteDoc|writeBatch|runTransaction)\b/, f + ' yazmamalı');
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { programKayitlari, bolumler, fotolariBagla } from '../js/donem-raporu.mjs?v=2';
import {
  donemAylari, degerDurumu, ormanVerisi, degerlerVerisi, ingilizceVerisi, varsayilanProgramRaporu,
  programTekTikla, programOtomatikOzet, programOzeti, programRaporuHtml, programRaporId, programKareleri
} from '../js/donem-raporu-program.mjs';

const aylar1 = donemAylari('2026-2027', '1');

test('dönem ayları ve rapor kimliği', () => {
  assert.deepEqual(aylar1.map(a => a.ayKod), ['2026-09', '2026-10', '2026-11', '2026-12', '2027-01']);
  assert.deepEqual(donemAylari('2026-2027', '2').map(a => a.ayKod), ['2027-02', '2027-03', '2027-04', '2027-05', '2027-06']);
  assert.equal(programRaporId('c1', '2026-2027', '1', 'orman'), 'c1__2026-2027__1__orman');
});

test('değer gözlemi üç ölçekten S/T/U', () => {
  assert.equal(degerDurumu({ durum: 'U' }, { durum: 'destek' }), 'U', 'ZEKY aylık rubrik önce');
  assert.equal(degerDurumu(null, { durum: 'gozlendi' }), 'U');
  assert.equal(degerDurumu(null, { durum: 'gelisiyor' }), 'T');
  assert.equal(degerDurumu(null, { durum: 'destek' }), 'S');
  assert.equal(degerDurumu(null, { durum: 'I' }), 'U');
  assert.equal(degerDurumu(null, { durum: 'P' }), 'T');
  assert.equal(degerDurumu(null, { durum: 'T' }), 'S');
  assert.equal(degerDurumu(null, null), '');
});

const ormanAlan = [{ id: '2026-10', ad: 'Ekim', gruplar: [{ ad: 'H1 · Yapraklar', dersler: ['Yaprak toplama', 'Kütükte denge'] }] },
  { id: '2026-11', ad: 'Kasım', gruplar: [{ ad: 'H2 · İzler', dersler: ['İz bulma'] }] }];
const gelisim = {
  orman: {
    kayitlar: { '2026-10__H1 · Yapraklar__Yaprak toplama': 'U', '2026-10__H1 · Yapraklar__Kütükte denge': 'T', '2026-11__H2 · İzler__İz bulma': 'S' },
    detay: { '2026-10__H1 · Yapraklar__Yaprak toplama': { fotoUrl: 'https://cdn.test/o1.jpg', fotoDurum: 'onaylandi', galeriId: 'o1' } },
    beceriler: { ip: 3, ates: 2, iz: 1 },
    oturumNotlari: { '2026-10__H1': { kanit: 'Kütükte yardımsız yürüdü', soz: 'Bak yapabiliyorum!' }, '2026-11__H2': { kanit: 'Tilki izini buldu' }, '2027-03__H1': { kanit: 'dönem dışı' } }
  },
  degerler: { kayitlar: { 'oz__Duygular__Duygusunu söyler': 'T', 'iliski__Paylaşım__Sırayla oynar': 'U' } },
  degerlerAylik: { 9: { durum: 'U' } }
};
const degAlan = [{ id: 'oz', ad: 'Öz farkındalık', gruplar: [{ ad: 'Duygular', dersler: ['Duygusunu söyler'] }] }, { id: 'iliski', ad: 'İlişki becerisi', gruplar: [{ ad: 'Paylaşım', dersler: ['Sırayla oynar'] }] }];
const ingAlan = [{ id: 'dinle', ad: 'Dinleme', gruplar: [{ ad: 'Renkler', dersler: ['Renkleri tanır'] }] }];
const veri = { montessori: [], orman: programKayitlari(gelisim.orman, ormanAlan, {}, { sinir: '2027-02-01' }),
  degerler: programKayitlari(gelisim.degerler, degAlan, {}, {}), ingilizce: programKayitlari({ kayitlar: { 'dinle__Renkler__Renkleri tanır': 'T' } }, ingAlan, {}, {}) };
const bl = fotolariBagla(bolumler(veri), []);
const b = id => bl.find(x => x.id === 'p_' + id);

test('orman verisi: rozetler, aylar, dönem içi oturum notları', () => {
  const v = ormanVerisi({ gelisim, beceriTanim: null, ayIcerik: { '2026-10': { month: { name: 'Sonbahar yaprakları' } } }, bolum: b('orman'), aylar: aylar1 });
  assert.equal(v.beceriler.find(x => x.id === 'ip').kademe, 3);
  assert.equal(v.beceriler.find(x => x.id === 'alet').kademe, 0);
  assert.equal(v.aylar.find(a => a.ayKod === '2026-10').s.n, 2);
  assert.equal(v.aylar.find(a => a.ayKod === '2026-10').tema, 'Sonbahar yaprakları');
  assert.deepEqual(v.notlar.map(n => n.id), ['2026-10__H1', '2026-11__H2']);
  assert.equal(v.notlar[0].etiket, 'Ekim 1. hafta');
  const oz = programOtomatikOzet('orman', 'Ada', v);
  assert.match(oz, /3 kazanım/); assert.match(oz, /İp Ustası rozetinde ustalaştı/);
  let P = varsayilanProgramRaporu({ ogrenciId: 'c1', ogrenciAd: 'Ada Y', sinif: 'L', donem: '2026-2027', yariyil: '1', program: 'orman' });
  P = programTekTikla(P, b('orman'), v, 'orman');
  assert.deepEqual(P.kareler, [{ anahtar: '2026-10__H1 · Yapraklar__Yaprak toplama', foto: 'o1' }]);
  assert.deepEqual(P.notSec, ['2026-10__H1', '2026-11__H2']);
  assert.equal(programKareleri(P, b('orman'))[0].url, 'https://cdn.test/o1.jpg');
  const html = programRaporuHtml({ program: 'orman', veri: v, P: { ...P, not: '<b>not</b>' }, bolum: b('orman'), ogrenci: { ad: 'Ada Y' } });
  assert.match(html, /Orman Okulu Gelişim Raporu/); assert.match(html, /Kütükte yardımsız yürüdü/);
  assert.ok(!html.includes('<b>not</b>')); assert.ok(!/data-pkare/.test(html));
  assert.match(programRaporuHtml({ program: 'orman', veri: v, P, bolum: b('orman'), duzenle: true }), /data-pkare="orman"/);
});

test('değerler verisi: aylık durum, SEL, davranış seçimi', () => {
  const program = { degerler: [{ ay: 9, ad: 'Sevgi', slogan: 'S', davranislar: ['Sarılmadan önce izin ister', 'Üzgün arkadaşını fark eder'], evdeOneriler: ['Sevgi kartı'] }, { ay: 10, ad: 'Saygı', davranislar: [] }, { ay: 3, ad: 'Yardımlaşma' }] };
  const v = degerlerVerisi({ gelisim, program, gozlemler: { '2026-10': { c1: { durum: 'gelisiyor' } } }, ogrenciId: 'c1', bolum: b('degerler'), alanlar: degAlan, aylar: aylar1 });
  assert.deepEqual(v.aylar.map(a => [a.deger.ad, a.durum]), [['Sevgi', 'U'], ['Saygı', 'T']]);
  assert.deepEqual(v.sel.map(x => x.ad), ['Öz farkındalık', 'İlişki becerisi']);
  assert.equal(programOtomatikOzet('degerler', 'Ada', v), 'Ada Sevgi değerini kendiliğinden gösteriyor; Saygı üzerinde pratik yapıyor.');
  const P = { ...varsayilanProgramRaporu({ program: 'degerler', donem: '2026-2027', yariyil: '1' }), davranislar: { 9: [1] } };
  const html = programRaporuHtml({ program: 'degerler', veri: v, P, bolum: b('degerler') });
  assert.match(html, /Üzgün arkadaşını fark eder/); assert.ok(!html.includes('Sarılmadan önce izin ister'));
  assert.equal(programOzeti('degerler', 'Ada', v, { ozet: ' Öğretmen yazdı. ' }), 'Öğretmen yazdı.');
});

test('ingilizce verisi: dönemin üniteleri, sözcük çantası', () => {
  const program = { seviye: 'Pre-A1', donemler: [{ uniteler: [{ ad: 'Hello', aylar: [9, 10], kelimeler: [{ en: 'red', tr: 'kırmızı' }, { en: 'blue', tr: 'mavi' }], yapilar: ["It's red."] }, { ad: 'Animals', aylar: [3], kelimeler: [{ en: 'cat', tr: 'kedi' }] }] }] };
  const v = ingilizceVerisi({ program, bolum: b('ingilizce'), alanlar: ingAlan, aylar: aylar1 });
  assert.deepEqual(v.uniteler.map(u => u.ad), ['Hello']);
  const P = { ...varsayilanProgramRaporu({ program: 'ingilizce' }), kelimeler: { red: 2, blue: 1 }, kaliplar: ["It's red."], beceriler: { dinle: 3 } };
  assert.equal(programOtomatikOzet('ingilizce', 'Ada', v, P), 'Ada bu dönem 1 ünitede 2 İngilizce sözcükle tanıştı; 1 sözcüğü kendisi söylüyor, 1 sözcüğü duyduğunda anlıyor.');
  const html = programRaporuHtml({ program: 'ingilizce', veri: v, P, bolum: b('ingilizce') });
  assert.match(html, /dr-w2">red/); assert.match(html, /dr-w1">blue/); assert.match(html, /It&#39;s red\./);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { aileler, ayinEkranSayilari, destekListesi, ayBaslangici } from '../js/veli-destek-core.js';

const simdi = Date.parse('2026-12-17T20:00:00+03:00');
const ayBasi = ayBaslangici(new Date(simdi));
const ts = s => ({ toMillis: () => Date.parse(s) });
const ogr = [{ id: 'o1', ogrenciAdSoyad: 'Deniz AK' }, { id: 'o2', ogrenciAdSoyad: 'Mira TAN' }, { id: 'o3', ogrenciAdSoyad: 'Ela KAYA' }, { id: 'o4', ogrenciAdSoyad: 'Pasif' }];
const ayar = {
  o1: { anne: { eposta: 'Anne1@Ornek.com', adSoyad: 'A1', cepTel: '0555 111 22 33' }, baba: { eposta: 'baba1@ornek.com' } },
  o2: { anne: { eposta: 'anne2@ornek.com' }, baba: { eposta: 'baba2@ornek.com' } },
  o3: { baba: { eposta: 'baba3@ornek.com' } },
  o4: { anne: { eposta: 'anne4@ornek.com' } }
};

test('ay başı İstanbul saatiyle', () => {
  assert.equal(ayBasi.toISOString(), '2026-11-30T21:00:00.000Z');
});

test('aile listesi: aktif öğrenciler, küçük harf e-posta, gecikme', () => {
  const f = aileler(ogr, ayar, { aktifMi: o => o.id !== 'o4', gecikmisMi: o => o.id === 'o3' });
  assert.deepEqual(f.map(x => x.ogrenciId), ['o1', 'o2', 'o3']);
  assert.equal(f[0].veliler[0].eposta, 'anne1@ornek.com');
  assert.equal(f[2].gecikmis, true);
});

test('bu ayın sayıları yalnız ekran olaylarından ve ay başından itibaren', () => {
  const akis = [
    ...Array(6).fill({ eposta: 'anne1@ornek.com', tur: 'ekran', ekran: 'sozlesme', zaman: ts('2026-12-10T10:00:00Z') }),
    { eposta: 'anne1@ornek.com', tur: 'ekran', ekran: 'sozlesme', zaman: ts('2026-11-20T10:00:00Z') },
    { eposta: 'anne1@ornek.com', tur: 'giris', ekran: '', zaman: ts('2026-12-10T10:00:00Z') },
    ...Array(9).fill({ eposta: 'baba3@ornek.com', tur: 'ekran', ekran: 'odemeler', zaman: ts('2026-12-12T10:00:00Z') })
  ];
  const s = ayinEkranSayilari(akis, ayBasi);
  assert.deepEqual(s['anne1@ornek.com'], { sozlesme: 6 });
  assert.deepEqual(s['baba3@ornek.com'], { odemeler: 9 });
});

test('destek listesi: sözleşme, ödemeler (gecikmeli), 7+ gün girmeyen aile; işaretli 30 gün gizli', () => {
  const aileListesi = aileler(ogr, ayar, { aktifMi: o => o.id !== 'o4', gecikmisMi: o => o.id === 'o3' });
  const sayilar = { 'anne1@ornek.com': { sozlesme: 6 }, 'baba3@ornek.com': { odemeler: 9 }, 'baba1@ornek.com': { odemeler: 2 } };
  const ozetler = {
    'anne1@ornek.com': { sonGorulme: ts('2026-12-17T09:00:00Z') },
    'anne2@ornek.com': { sonGorulme: ts('2026-12-08T09:00:00Z') }, 'baba2@ornek.com': { sonGorulme: ts('2026-12-01T09:00:00Z') },
    'baba3@ornek.com': { sonGorulme: ts('2026-12-16T09:00:00Z') }
  };
  const l = destekListesi({ aileListesi, ozetler, sayilar, simdi });
  assert.deepEqual(l.map(s => [s.tur, s.kim, s.metin]), [
    ['sozlesme', 'Deniz AK · annesi', 'Sözleşme ve belgeler bölümünü bu ay 6 kez açtı'],
    ['odeme', 'Ela KAYA · babası', 'Ödemeler sayfasını bu ay 9 kez açtı · bir ödemesi gecikmiş'],
    ['giris', 'Mira TAN · iki veli de', "9 gündür portala ve ZEKY'ye girmedi"]
  ]);
  const gizli = destekListesi({ aileListesi, ozetler, sayilar, simdi, isaretler: { 'giris__o2': { zaman: ts('2026-12-01T09:00:00Z') }, 'sozlesme__anne1@ornek.com': { zaman: ts('2026-11-01T09:00:00Z') } } });
  assert.deepEqual(gizli.map(s => s.tur), ['sozlesme', 'odeme'], '30 günü geçen işaret satırı geri getirir');
});

test('index: destek kutusu Veli Katılımı sekmesinde, veli-katilim.js içe aktarma içermez', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /<div id="veliDestekIcerik"><\/div>\n      <div id="veliKatilimIcerik">/);
  assert.match(html, /modulYukle\("veli-destek"\)\.then\(m => m && m\.panelRender\("veliDestekIcerik"\)\)/);
  assert.doesNotMatch(readFileSync(new URL('../moduller/veli-katilim.js', import.meta.url), 'utf8'), /^import /m);
});

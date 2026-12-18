import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const index = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function fonksiyon() {
  const bas = index.indexOf('function mukerrerKayitUyarisi');
  const son = index.indexOf('window.ogrenciGeriDon = async function');
  return index.slice(bas, son);
}

test('durum değişikliği ve arşivden geri alma mükerrer uyarısından geçer', () => {
  assert.match(index, /window\.ogrenciDurumuDegistir = async function\(ogrenciId, yeniDurum\) \{\n  if \(!mukerrerKayitUyarisi\(ogrenciId, yeniDurum\)\) return;/);
  assert.match(index, /if \(!mukerrerKayitUyarisi\(ogrenciId, "aktif"\)\) return false;/);
});

test('yalnız mükerrer notlu kayıtta sorar, onay verilmezse durdurur', () => {
  const sorular = [];
  const calistir = (liste, id, durum, cevap) => {
    const f = new Function('ogrenciList', 'getDurumLabel', 'confirm', fonksiyon() + '; return mukerrerKayitUyarisi;')(
      liste, d => d, m => { sorular.push(m); return cevap; });
    return f(id, durum);
  };
  const liste = [
    { id: 'a', ogrenciAdSoyad: 'Asıl', arsiv: false },
    { id: 'b', ogrenciAdSoyad: 'Kopya', arsiv: true, arsivNedeni: 'Mükerrer kayıt — eksik veli bilgisi', birlestirmeNotu: 'Cift kayit temizligi — asil kayit: a' },
  ];
  assert.equal(calistir(liste, 'a', 'aktif', false), true);
  assert.equal(sorular.length, 0);
  assert.equal(calistir(liste, 'b', 'aktif', false), false);
  assert.match(sorular[0], /MÜKERRER/);
  assert.match(sorular[0], /Asıl kayıt: Asıl/);
  assert.equal(calistir(liste, 'b', 'arsiv', false), true);
});

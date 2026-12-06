import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../index.html', import.meta.url), 'utf8');

function bolum(baslangic, bitis) {
  const a = source.indexOf(baslangic);
  assert.ok(a >= 0, baslangic + ' bulunamadı');
  const b = source.indexOf(bitis, a);
  assert.ok(b > a, bitis + ' bulunamadı');
  return source.slice(a, b);
}

const hizli = bolum('async function hbOgretmenDoldur()', '// ===== HIZLI BAKIŞ HYDRATION =====');
const anlik = bolum('async function ozlukDurumCiz()', '// ── 2) GİRİŞ-ÇIKIŞ KAYDI');

test('Anlık Durum çalışıyor/molada statüsünü yalnız bugünkü puantajdan üretir', () => {
  assert.match(anlik, /collection\(db, "puantaj"\).*where\("tarih", "==", ozlukBugun\(\)\)/s);
  assert.doesNotMatch(anlik, /collection\(db, "personelDurum"\)/);
  assert.match(anlik, /const gun = puantajGunuHesapla\(h, true, simdi\)/);
  assert.match(anlik, /!h\.length && izinliler\[e\] \? "izinli" : gun\.durum/);
  assert.match(anlik, /personelSureCubugu\(v\.dilimler, olcek\)/);
});

test('Ana sayfa personel özeti de eski personelDurum önbelleğini kullanmaz', () => {
  assert.match(hizli, /collection\(db, "puantaj"\).*where\("tarih", "==", bugunStr\)/s);
  assert.doesNotMatch(hizli, /collection\(db, "personelDurum"\)/);
  assert.match(hizli, /onSnapshot\(sorgu/);
  assert.match(hizli, /puantajGunuHesapla\(h, true, simdi\)/);
  assert.match(hizli, /!h\.length && izinliler\.has\(email\) \? "izinli" : gun\.durum/);
  assert.match(hizli, /personelSureCubugu\(gun\.dilimler, olcek\)/);
  assert.match(source, /function hbPersonelAkisiniDurdur\(\)[\s\S]*clearInterval/);
});

test('Özlük tarih hesabı İstanbul gününü kullanır', () => {
  assert.match(source, /function ozlukBugun\(\)[\s\S]*timeZone: "Europe\/Istanbul"/);
});

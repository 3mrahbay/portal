// Canlı kurallara donemRaporlari bölümünü ekler (varsa yenisiyle değiştirir) ve genel (yönetici) kuralın bu
// koleksiyona dokunmasını engeller (kurucu müdür de alan doğrulamasından geçer). Kullanım:
//   node security/prepare-donem-raporlari-rules.mjs canli.rules aday.rules
import { readFile, writeFile } from 'node:fs/promises';

const [mevcut, cikti] = process.argv.slice(2);
if (!mevcut || !cikti) throw new Error('Kullanım: node security/prepare-donem-raporlari-rules.mjs canli.rules aday.rules');
const kaynak = await readFile(mevcut, 'utf8');
const bolum = await readFile(new URL('./donem-raporlari.rules.snippet', import.meta.url), 'utf8');
const genel = /(\n    match \/\{collection\}\/\{document=\*\*\} \{\s*allow read, write: if )/g;
for (const fn of ['isAdmin', 'isYonetim', 'isKoordinator', 'isMudurYardimcisi', 'isSinifOgretmeni', 'isProgramOgretmeni', 'ogretmenDisiplini', 'ogrenciSinifiEslesir', 'userEmail']) {
  if (!kaynak.includes('function ' + fn + '(')) throw new Error('Gerekli kural yardımcısı eksik: ' + fn);
}
let aday;
const BASLIK = '    // ====== DÖNEM SONU GELİŞİM RAPORLARI';
if (kaynak.includes('match /donemRaporlari/')) {
  // Güncelleme: yayındaki bölüm (başlık yorumundan bloğun kapanışına kadar) yenisiyle değişir.
  const bas = kaynak.indexOf(BASLIK);
  const blok = kaynak.indexOf('match /donemRaporlari/', bas);
  const son = kaynak.indexOf('\n    }\n', blok);
  if (bas < 0 || blok < 0 || son < 0 || kaynak.indexOf(BASLIK, bas + 1) > -1) throw new Error('Yayındaki donemRaporlari bölümü beklenen biçimde değil; elle gözden geçirin.');
  if (!kaynak.includes("collection != 'donemRaporlari'")) throw new Error('Genel kural donemRaporlari dışlamasını içermiyor.');
  aday = kaynak.slice(0, bas) + bolum.trimEnd() + kaynak.slice(son + '\n    }'.length);
} else {
  if ([...kaynak.matchAll(genel)].length !== 1) throw new Error('Genel yönetici kuralı beklenen biçimde bulunamadı; elle gözden geçirin.');
  aday = kaynak.replace(genel, '\n' + bolum.trimEnd() + '\n$1' + "collection != 'donemRaporlari' && ");
}
await writeFile(cikti, aday, { flag: 'wx' });
console.log('Aday kurallar yazıldı:', cikti);

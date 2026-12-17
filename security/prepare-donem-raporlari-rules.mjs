// Canlı kurallara donemRaporlari bölümünü ekler ve genel (yönetici) kuralın bu
// koleksiyona dokunmasını engeller (kurucu müdür de alan doğrulamasından geçer). Kullanım:
//   node security/prepare-donem-raporlari-rules.mjs canli.rules aday.rules
import { readFile, writeFile } from 'node:fs/promises';

const [mevcut, cikti] = process.argv.slice(2);
if (!mevcut || !cikti) throw new Error('Kullanım: node security/prepare-donem-raporlari-rules.mjs canli.rules aday.rules');
const kaynak = await readFile(mevcut, 'utf8');
const bolum = await readFile(new URL('./donem-raporlari.rules.snippet', import.meta.url), 'utf8');
const genel = /(\n    match \/\{collection\}\/\{document=\*\*\} \{\s*allow read, write: if )/g;
if (kaynak.includes('match /donemRaporlari/')) throw new Error('donemRaporlari bölümü zaten var.');
if ([...kaynak.matchAll(genel)].length !== 1) throw new Error('Genel yönetici kuralı beklenen biçimde bulunamadı; elle gözden geçirin.');
for (const fn of ['isAdmin', 'isYonetim', 'isKoordinator', 'isMudurYardimcisi', 'isSinifOgretmeni', 'ogrenciSinifiEslesir', 'userEmail']) {
  if (!kaynak.includes('function ' + fn + '(')) throw new Error('Gerekli kural yardımcısı eksik: ' + fn);
}
const aday = kaynak.replace(genel, '\n' + bolum.trimEnd() + '\n$1' + "collection != 'donemRaporlari' && ");
await writeFile(cikti, aday, { flag: 'wx' });
console.log('Aday kurallar yazıldı:', cikti);

// Canlı kurallara personelGunlukYanit bölümünü ekler ve genel (yönetici) kuralın bu
// koleksiyona dokunmasını engeller. Kullanım:
//   node security/prepare-personel-gunluk-yanit-rules.mjs canli.rules aday.rules
import { readFile, writeFile } from 'node:fs/promises';

const [mevcut, cikti] = process.argv.slice(2);
if (!mevcut || !cikti) throw new Error('Kullanım: node security/prepare-personel-gunluk-yanit-rules.mjs canli.rules aday.rules');
const kaynak = await readFile(mevcut, 'utf8');
const bolum = await readFile(new URL('./personel-gunluk-yanit.rules.snippet', import.meta.url), 'utf8');
const genel = /(\n    match \/\{collection\}\/\{document=\*\*\} \{\s*allow read, write: if )/g;
if (kaynak.includes('match /personelGunlukYanit/')) throw new Error('personelGunlukYanit bölümü zaten var.');
if ([...kaynak.matchAll(genel)].length !== 1) throw new Error('Genel yönetici kuralı beklenen biçimde bulunamadı; elle gözden geçirin.');
for (const fn of ['isSignedIn', 'isAdmin', 'isYonetim', 'isPersonel', 'userEmail']) {
  if (!kaynak.includes('function ' + fn + '(')) throw new Error('Gerekli kural yardımcısı eksik: ' + fn);
}
// Bölüm genel kuralın hemen önüne girer; genel kural bu koleksiyona dokunmaz.
const aday = kaynak.replace(genel, '\n' + bolum.trimEnd() + '\n$1' + "collection != 'personelGunlukYanit' && ");
await writeFile(cikti, aday, { flag: 'wx' });
console.log('Aday kurallar yazıldı:', cikti);

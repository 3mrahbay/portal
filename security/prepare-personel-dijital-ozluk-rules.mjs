import { readFile, writeFile } from 'node:fs/promises';

const [mevcut, cikti] = process.argv.slice(2);
if (!mevcut || !cikti) throw new Error('Kullanım: node security/prepare-personel-dijital-ozluk-rules.mjs mevcut.rules aday.rules');
const kaynak = await readFile(mevcut, 'utf8');
const bolum = await readFile(new URL('./personel-dijital-ozluk.rules.snippet', import.meta.url), 'utf8');
const varsayilan = /(match \/\{collection\}\/\{document=\*\*\} \{\s*allow read, write: if )/g;
if (kaynak.includes('match /personelBelgeArsivi/') || [...kaynak.matchAll(varsayilan)].length !== 1) {
  throw new Error('Özlük bölümü veya genel erişim kuralı gözden geçirilmeli.');
}
for (const fn of ['isSignedIn', 'isAdmin', 'isYonetim', 'isPersonel', 'personelEmail']) {
  if (!kaynak.includes('function ' + fn + '(')) throw new Error('Gerekli kural yardımcısı eksik: ' + fn);
}
const aday = kaynak.replace(varsayilan, match => bolum + '    ' + match + "collection != 'personelBelgeArsivi' && ");
await writeFile(cikti, aday, { flag: 'wx' });

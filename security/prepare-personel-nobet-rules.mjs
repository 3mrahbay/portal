import { readFile, writeFile } from 'node:fs/promises';

const [mevcut, cikti] = process.argv.slice(2);
if (!mevcut || !cikti || mevcut === cikti) {
  throw new Error('Kullanım: node security/prepare-personel-nobet-rules.mjs mevcut.rules aday.rules');
}
const kaynak = await readFile(mevcut, 'utf8');
const bolum = await readFile(new URL('./personel-nobet.rules.snippet', import.meta.url), 'utf8');
const konum = '    match /puantaj/{kayitId} {';
if (kaynak.includes('match /personelNobetleri/') || kaynak.split(konum).length !== 2) {
  throw new Error('Mevcut kurallar gözden geçirilmeli. Nöbet bölümü mevcut veya ekleme konumu tekil değil.');
}
for (const fn of ['isAdmin', 'isYonetim', 'isKoordinator', 'personelEmail', 'userEmail', 'isPersonel']) {
  if (!kaynak.includes('function ' + fn + '(')) throw new Error('Gerekli kural yardımcısı eksik: ' + fn);
}
const genelKural = "      allow read, write: if collection != 'mufredatDenetim'";
if (kaynak.split(genelKural).length !== 2) throw new Error('Varsayılan erişim kuralı gözden geçirilmeli.');
const aday = kaynak.replace(konum, bolum + konum)
  .replace(genelKural, "      allow read, write: if collection != 'personelNobetleri' && collection != 'mufredatDenetim'");
await writeFile(cikti, aday, { flag: 'wx' });

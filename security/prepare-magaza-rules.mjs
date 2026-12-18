// Canlı kurallara okul mağazası bölümünü ekler (varsa yenisiyle değiştirir) ve genel (kurucu müdür) kuralının
// mağaza koleksiyonlarına dokunmasını engeller: kurucu müdür de mağaza alan doğrulamasından geçer.
// Kullanım (her zaman Console'daki CANLI metinden başlayın):
//   node security/prepare-magaza-rules.mjs canli.rules aday.rules
import { readFile, writeFile } from 'node:fs/promises';

const [mevcut, cikti] = process.argv.slice(2);
if (!mevcut || !cikti) throw new Error('Kullanım: node security/prepare-magaza-rules.mjs canli.rules aday.rules');
const kaynak = await readFile(mevcut, 'utf8');
const bolum = (await readFile(new URL('./magaza.rules.snippet', import.meta.url), 'utf8')).trimEnd();
for (const fn of ['isAdmin', 'isPersonel', 'personelRol', 'onayliVeli', 'isVeli', 'veliOgrencisi', 'userEmail']) {
  if (!kaynak.includes('function ' + fn + '(')) throw new Error('Gerekli kural yardımcısı eksik: ' + fn);
}
const BASLIK = '    // ====== OKUL MAĞAZASI';
const DISLAMA = "!(collection in ['magazaUrunleri', 'magazaAyar', 'magazaTalepleri']) && ";
const genel = /(\n    match \/\{collection\}\/\{document=\*\*\} \{\s*allow read, write: if )/g;
let aday;
if (kaynak.includes('match /magazaTalepleri/')) {
  // Güncelleme: başlıktan magazaTalepleri bloğunun kapanışına kadar olan bölüm yenisiyle değişir.
  const bas = kaynak.indexOf(BASLIK);
  const blok = kaynak.indexOf('match /magazaTalepleri/', bas);
  const son = kaynak.indexOf('\n    }\n', blok);
  if (bas < 0 || blok < 0 || son < 0 || kaynak.indexOf(BASLIK, bas + 1) > -1) throw new Error('Yayındaki mağaza bölümü beklenen biçimde değil; elle gözden geçirin.');
  if (!kaynak.includes(DISLAMA)) throw new Error('Genel kural mağaza dışlamasını içermiyor; elle gözden geçirin.');
  aday = kaynak.slice(0, bas) + bolum + kaynak.slice(son + '\n    }'.length);
} else {
  if ([...kaynak.matchAll(genel)].length !== 1) throw new Error('Genel kural beklenen biçimde bulunamadı; elle gözden geçirin.');
  aday = kaynak.replace(genel, '\n' + bolum + '\n$1' + DISLAMA);
}
await writeFile(cikti, aday, { flag: 'wx' });
console.log('Aday kurallar yazıldı:', cikti);

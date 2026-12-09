import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Dar değişikliği her yayında o anki canlı kuralın üzerine uygulayın.
export function ogretmenSinifRulesPatch(source) {
  const match = '    match /ogrenciler/{ogrenciId} {';
  const start = source.indexOf(match);
  if (start < 0 || source.indexOf(match, start + match.length) >= 0) {
    throw Error('Beklenen öğrenci kuralı bulunamadı.');
  }
  const end = source.indexOf('      allow create, delete:', start);
  if (end < 0) throw Error('Öğrenci okuma kuralının sınırı bulunamadı.');

  const oldRead = `      allow read: if isAdmin() || isYonetim() || isKoordinator() || isMudurYardimcisi() || isMuhasebe()
        || isOgretmen() || isPdr() || isDanisma()
        || veliOgrencisi(ogrenciId);
`;
  if (source.slice(start + match.length + 1, end) !== oldRead) {
    throw Error('Canlı öğrenci okuma kuralı değişmiş. Aday kuralı yeniden inceleyin.');
  }

  const newRead = `      function ogretmenSinifKaydiniOkuyabilir() {
        let email = personelEmail();
        return isOgretmen()
          && get(/databases/$(database)/documents/personeller/$(email)).data.get('durum', '') == 'aktif'
          && resource.data.sinif != ''
          && resource.data.sinif in ogretmenSiniflari();
      }
      allow read: if isAdmin() || isYonetim() || isKoordinator() || isMudurYardimcisi() || isMuhasebe()
        || isPdr() || isDanisma() || ogretmenSinifKaydiniOkuyabilir()
        || veliOgrencisi(ogrenciId);
`;
  return source.slice(0, start + match.length + 1) + newRead + source.slice(end);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [input, output] = process.argv.slice(2);
  if (!input || !output || input === output) throw Error('Kullanım: node prepare-ogretmen-sinif-rules.mjs CANLI.rules ADAY.rules');
  writeFileSync(output, ogretmenSinifRulesPatch(readFileSync(input, 'utf8')));
}

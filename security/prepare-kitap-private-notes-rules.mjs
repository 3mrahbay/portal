import {readFileSync,writeFileSync} from 'node:fs';
export function prepare(source,snippet){
 const marker='    // ========== VARSAYILAN ==========';
 const exclusion="!(collection in ['kitapKulubu','kitapKulubuUyeler','kitapKulubuOylamalar'])";
 if(!source.includes('function kkYazar()')||source.split(marker).length!==2||source.split(exclusion).length!==2||source.includes('match /kitapKulubuNotlar/'))throw Error('Canlı kurallar beklenen yapıda değil. Yeni inceleme gerekir.');
 return source.replace(marker,()=>snippet+'\n'+marker).replace(exclusion,"!(collection in ['kitapKulubu','kitapKulubuUyeler','kitapKulubuOylamalar','kitapKulubuNotlar'])");
}
if(process.argv[2])writeFileSync(process.argv[3],prepare(readFileSync(process.argv[2],'utf8'),readFileSync(new URL('./kitap-kulubu-private-notes.rules.snippet',import.meta.url),'utf8')));

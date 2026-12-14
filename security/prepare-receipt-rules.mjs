import {readFileSync} from 'node:fs';
const current=readFileSync(process.argv[2],'utf8');
const anchor='    match /veliIzinleri/{izinId} {';
if(current.includes('/odemeDekontlari/') || current.split(anchor).length!==2 ||
   !current.includes('match /odemeBildirimleri/') || !current.includes('function veliCocugu('))
  throw Error('Canlı kural yapısını kontrol edin.');
process.stdout.write(current.replace(anchor,()=>readFileSync(new URL('./receipt.rules.snippet',import.meta.url),'utf8')+'\n'+anchor));

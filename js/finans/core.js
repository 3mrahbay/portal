// Not: bu dosyayı içe aktaran her yer aynı sürümü kullanır (core.js?v=NNN). İçerik değişince
// js/finans ve index.html içindeki tüm "core.js?v=" adreslerini birlikte artırın; yoksa tarayıcı
// önbelleğindeki eski core.js yeni modüllerle karışabilir.
// Portal and ZEKY share this exact module. Money is calculated in integer kuruş.
export const AY = ['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
export const KALEM = {egitimMateryali:'Kırtasiye',okulKiyafeti:'Okul kıyafeti',ormanKiyafeti:'Orman kıyafeti',servis1:'Servis · I. dönem',servis2:'Servis · II. dönem',yemek:'Yemek',kirtasiye:'Kırtasiye',kiyafet:'Kıyafet'};
export const kurus = v => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0)*100);
export const para = v => new Intl.NumberFormat('tr-TR',{style:'currency',currency:'TRY'}).format(Number(v)||0);
// TL girişi: "37.000" (binlik nokta), "37000", "37.000,50", "37000,5" ve "37000.50" doğru okunur.
export const tlCoz = s => {
  let t = String(s ?? '').trim().replace(/\s|₺|tl$/gi, '');
  if (!t || !/^[\d.,]+$/.test(t)) return NaN;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  const n = Number(t); return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
};
// Forma geri yazarken Türkçe biçim (ondalık virgül, binlik ayraç yok): 2000.5 → "2000,5"
export const tlGirdi = v => (Number(v) || 0).toLocaleString('tr-TR', {minimumFractionDigits: 0, maximumFractionDigits: 2, useGrouping: false});
export const esc = v => String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function bugun(now=new Date()){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);}
export function gecerliTarih(value,now=new Date()){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value||'') || Number(value.slice(0,4))<2000)return false;
  const date=new Date(value+'T12:00:00Z');
  return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value&&value<=bugun(now);
}
export function vade(ayKod,record={},ayar={}){
  const explicit=record.sonOdemeTarihi||record.vadeTarihi;
  if (/^\d{4}-\d{2}-\d{2}$/.test(explicit||'')) return explicit;
  if (!/^\d{4}-\d{2}$/.test(ayKod)) return '';
  const [y,m]=ayKod.split('-').map(Number);
  // Existing portal grace policy is retained until a due day is configured.
  const gun=Number(ayar.sonOdemeGunu||ayar.odemeGunu);
  return gun>0 ? `${ayKod}-${String(Math.min(gun,new Date(Date.UTC(y,m,0)).getUTCDate())).padStart(2,'0')}` : new Date(Date.UTC(y,m,15)).toISOString().slice(0,10);
}
export function satir(id,ad,beklenen,record={},sonTarih='',now=new Date()){
  const b=Math.max(0,kurus(beklenen));
  const explicit=record.odenenTutar!==undefined && record.odenenTutar!==null;
  const o=Math.max(0,explicit ? kurus(record.odenenTutar) : record.odendi===true ? b : 0);
  const k=Math.max(0,b-o), gecikmis=k>0 && !!sonTarih && sonTarih<bugun(now);
  const durum=b===0?'tanimsiz':k===0?'odendi':o>0?'kismi':gecikmis?'gecikmis':'bekliyor';
  return {id,ad,beklenen:b/100,odenen:o/100,kalan:k/100,fazla:Math.max(0,o-b)/100,durum,gecikmis,vade:sonTarih,record};
}
// ── Peşin ödeme ────────────────────────────────────────────────
// Tam peşin: yıllık aidat tek seferde; ay satırı yok, tek "__pesin" kalemi.
//   Tutar: aidatAyarlari.toplamAidatBeklenen (aidat ekranının indirim ve peşin
//   indirimi uygulanmış neti), yoksa aylık × ay × (1−indirim) × (1−peşin oranı).
// Kısmi peşin: yıllık netin bir kısmı peşin (kismiPesinTutar). Peşin, başlangıç
//   ayından itibaren anlaşılan aylık ücretle (yıllık net ÷ ay) ayları sırayla
//   kapatır. Kalan (yıllık net − peşin) iki şekilde ödenir (kismiKalanSekli):
//   'tek' (varsayılan): belirlenen ayda (kismiKalanAyi; yoksa peşinin kapatmadığı
//     ilk ay) tek seferde; diğer aylar "peşine / kalana dahil" görünür.
//   'aylik': peşinin kapatmadığı aylara anlaşılan aylık ücretle.
//   Diğer ödemeler (kırtasiye, kıyafet, servis) bu hesaba karışmaz.
// Peşin oranı öğrenciye göre (pesinIndirimOrani), yoksa %10.
// "Peşin" işareti tek başına tahsilat kanıtı değildir: peşin kalemi, tahsilatı
// (Ödemeler ekranı / veli bildirimi) girilene kadar "bekliyor" görünür.
export const PESIN_VARSAYILAN_ORAN=10;
export function pesinBilgisi(a={}){
  const tur=a.pesinTuru==='kismi'?'kismi':(a.pesinTuru==='tam'||a.pesinOdeme===true)?'tam':'';
  const ham=a.pesinIndirimOrani??(Number(a.pesinOdemeIndirim)>0?a.pesinOdemeIndirim:undefined), oran=Number(ham);
  return {tur,oran:!tur?0:(ham!==undefined&&ham!==''&&Number.isFinite(oran)&&oran>=0&&oran<=100?oran:PESIN_VARSAYILAN_ORAN),kismiTutar:tur==='kismi'?Math.max(0,Number(a.kismiPesinTutar)||0):0};
}
export function pesinNetTutar(a={}){
  const p=pesinBilgisi(a);
  if(p.tur==='kismi') return p.kismiTutar;
  if(p.tur!=='tam') return 0;
  if(Number(a.toplamAidatBeklenen)>0) return Math.round(Number(a.toplamAidatBeklenen));
  const n=Number(a.gercekAySayisi||a.taksitSayisi)||0, brut=(Number(a.aylikAidat)||0)*n, ind=Math.min(100,Math.max(0,Number(a.indirimOrani)||0));
  return Math.round(brut*(1-ind/100)*(1-p.oran/100));
}
// Peşin indirimi dahil yıllık aidat neti (indirim tüm yıllık tutara uygulanır)
export function yillikAidatNet(a={}){
  const p=pesinBilgisi(a), n=Number(a.gercekAySayisi||a.taksitSayisi)||0, brut=(Number(a.aylikAidat)||0)*n, ind=Math.min(100,Math.max(0,Number(a.indirimOrani)||0));
  return Math.round(brut*(1-ind/100)*(1-p.oran/100));
}
// ── Ücretsiz / mahsup (yalnız o dönem) ─────────────────────────
// Ücretsiz (burs) ya da mahsup (veli bir iş yapar, aidattan düşülür) öğrencide
// eğitim + yemek ücreti, yani aidat kalemleri (peşinat, peşin, aylar) tahsil
// edilmez: beklenen 0 olur, normal tutar "normalTutar"da saklanır (vazgeçilen
// tutar / burs maliyeti). Mahsup varsayılan tamamıdır; istisnada kısmi olur:
// her aydan mahsupAylikTutar düşülür, kalanı veli öder. Diğer ödemeler
// (kırtasiye, kıyafet, servis) normaldir; tek tek "ücretsiz" istisnası
// digerUcretsiz {kalem: true} ile verilir. Alanlar aidatAyarlari içindedir.
// MEB öncelikli ücretsiz (5580 s. Kanun md. 13; Özel Öğretim Kurumları
// Yönetmeliği md. 53/5 ve 58/5): mebOncelikli=true. Aylıklara ek olarak servis
// dışındaki tüm diğer ödemeler (kırtasiye, kıyafet vb.) kendiliğinden ücretsizdir;
// servis ücreti veli ile yapılan sözleşmeye göre normal kalır.
export const servisKalemi=k=>/^servis/i.test(String(k||''));
export const UCRETSIZ_TURLERI={ucretsiz:'Ücretsiz',mahsup:'Mahsup'};
export function ucretsizBilgisi(a={}){
  const tur=UCRETSIZ_TURLERI[a.ucretsizTuru]?a.ucretsizTuru:'';
  const kismi=tur==='mahsup'&&a.mahsupKapsam==='kismi';
  const d=a.digerUcretsiz&&typeof a.digerUcretsiz==='object'?a.digerUcretsiz:{};
  const meb=tur==='ucretsiz'&&a.mebOncelikli===true;
  const elle=Object.keys(d).filter(k=>d[k]===true);
  const otomatik=meb?Object.keys(a.digerUcretler&&typeof a.digerUcretler==='object'?a.digerUcretler:{}).filter(k=>!servisKalemi(k)):[];
  return {tur,meb,kapsam:!tur?'':kismi?'kismi':'tam',aylikMahsup:kismi?Math.max(0,Number(a.mahsupAylikTutar)||0):0,not:String(a.ucretsizNot||''),diger:[...new Set([...elle,...otomatik])],digerElle:elle};
}
// Ödeme planı türü: tablo ve rozetler için
export const PLAN_TURLERI={pesin:'Peşin',kismi_pesin:'Kısmi peşin',onodemeli:'Önödemeli',esit:'Eşit taksit'};
export function planTuru(a={}){
  const p=pesinBilgisi(a);
  if(p.tur==='tam')return 'pesin';
  if(p.tur==='kismi')return 'kismi_pesin';
  return a.hesapTuru==='cift_donem'||(!a.hesapTuru&&Number(a.onOdeme)>0)?'onodemeli':'esit';
}
// Kısmi peşin planı (saf): her ayın anlaşılan ücreti, peşinin kapattığı kısım,
// kalan ödemenin şekli ve ayı. Aylık "beklenenTutar" elle girişleri kısmi peşinde
// kullanılmaz: tutarlar yıllık net ve peşinden türetilir.
export const KISMI_KALAN_SEKILLERI={tek:'Belirlenen ayda tek seferde',aylik:'Kalan aylara aylık ücretle'};
export function kismiPlani(a={},ps=pesinBilgisi(a)){
  const n=Number(a.gercekAySayisi||a.taksitSayisi);
  if(ps.tur!=='kismi'||!/^\d{4}-(0[1-9]|1[0-2])$/.test(a.baslangicAyi||'')||!Number.isInteger(n)||n<=0||n>36) return null;
  const [y,m]=a.baslangicAyi.split('-').map(Number), kodlar=Array.from({length:n},(_,i)=>new Date(Date.UTC(y,m-1+i,1)).toISOString().slice(0,7));
  const net=kurus(yillikAidatNet(a)), pesin=Math.min(net,kurus(ps.kismiTutar)), ayK=Math.round(net/n/100)*100;
  // Peşinin tamamen kapattığı ay sayısı (kuruş yuvarlaması için 1 TL tolerans): 200.000 / 33.333,3 → 6 ay
  let c=0; while(c<n&&Math.round(net*(c+1)/n)<=pesin+100) c++;
  const kalan=Math.max(0,net-pesin), sekli=a.kismiKalanSekli==='aylik'?'aylik':'tek', acik=n-c;
  const ay=sekli==='tek'&&kalan>0?(kodlar.includes(a.kismiKalanAyi)?a.kismiKalanAyi:kodlar[Math.min(c,n-1)]):'';
  // 'aylik': peşinin tam kapatmadığı artan kısmı sıradaki aydan düşülür (o ay eksik ödenir),
  // sonraki aylar anlaşılan aylık ücretle; son ay kuruş yuvarlamasını taşır (toplam = kalan).
  // Ör. 315.000 / 9 ay, peşin 98.845 → Ekim-Kasım peşinle; Aralık 6.155; Ocak–Haziran 35.000.
  // Artan tam liraya yuvarlanır; 1 TL'ye kadarki artık yok sayılır (tam ay sayımıyla aynı tolerans); farkı son ay taşır
  const artanHam=Math.round((pesin-Math.round(net*c/n))/100)*100, artan=artanHam>100?artanHam:0;
  const ilkAcik=Math.max(0,ayK-artan);
  const aylar=Object.fromEntries(kodlar.map((k,i)=>{
    const t={anlasilan:ayK/100}, kapali=i<c;
    if(sekli==='aylik'){
      if(kapali||!acik) return [k,{...t,beklenen:0,kapsar:kapali?'pesin':''}];
      const j=i-c, tutar=acik===1?kalan:j===0?ilkAcik:i===n-1?kalan-ilkAcik-ayK*(acik-2):ayK;
      return [k,{...t,beklenen:tutar/100,kapsar:'',...(j===0&&artan>0?{pesinPay:artan/100}:{})}];
    }
    // Kalan ödeme ayı peşinin kapattığı aylardan biri olabilir (ör. Ocak): o ayın kendi ücreti
    // peşinden ödenmiş sayılır, bu ayda ödenen kalan diğer ayları kapatır.
    if(k===ay) return [k,{...t,beklenen:kalan/100,kalanOdeme:true,kapsar:kapali?'pesin':''}];
    return [k,{...t,beklenen:0,kapsar:kapali?'pesin':'kalan'}];
  }));
  return {sekli,ay,kalan:kalan/100,pesin:pesin/100,net:net/100,aylik:ayK/100,pesinAySayisi:c,aylar};
}
export function odemePlani(veri,now=new Date()){
  if(!veri) return {satirlar:[],toplam:0,odenen:0,kalan:0,fazla:0,geciken:0,plansiz:true};
  const a=veri.aidatAyarlari||{}, od=veri.aylikOdemeler||{}, rows=[], ub=ucretsizBilgisi(a);
  // Tam ücretsiz / tam mahsupta peşin işareti anlamsızdır: aylar normal ücretle kurulur, sonra sıfırlanır.
  const ps=ub.kapsam==='tam'?{tur:'',oran:0,kismiTutar:0}:pesinBilgisi(a);
  if(ub.kapsam==='tam'&&kurus(od.__pesin?.odenenTutar)>0) rows.push(satir('__pesin','Peşin ödeme (yıllık)',0,od.__pesin,'',now));

  if(ps.tur){
    const t=pesinNetTutar(a);
    rows.push(satir('__pesin',ps.tur==='tam'?'Peşin ödeme (yıllık)':'Kısmi peşin ödeme',t,od.__pesin,a.pesinOdemeTarihi||'',now));
  }
  if(ps.tur==='tam'){
    // Tam peşinde ay ve peşinat satırı yok; yine de bu kalemlere tahsilat
    // girilmişse gizlenmez (fazla ödeme olarak görünür).
    if(kurus(od.__onOdeme?.odenenTutar)>0) rows.push(satir('__onOdeme','Kayıt ön ödemesi',0,od.__onOdeme,'',now));
    for(const code of Object.keys(od).filter(k=>/^\d{4}-(0[1-9]|1[0-2])$/.test(k)).sort()) if(kurus(od[code]?.odenenTutar)>0){const [y,m]=code.split('-').map(Number);rows.push(satir(code,`${AY[m-1]} ${y}`,0,od[code],'',now));}
  } else if(Number(a.onOdeme)>0) rows.push(satir('__onOdeme','Kayıt ön ödemesi',a.onOdeme,od.__onOdeme,a.onOdemeTarihi||'',now));
  const n=Number(a.gercekAySayisi||a.taksitSayisi);
  if(ps.tur!=='tam' && /^\d{4}-(0[1-9]|1[0-2])$/.test(a.baslangicAyi||'') && Number.isInteger(n) && n>0 && n<=36){
    const [y,m]=a.baslangicAyi.split('-').map(Number);
    // Kısmi peşin: aylar peşinle sırayla kapanır, kalan belirlenen ayda ya da aylara (kismiPlani)
    const kp=ps.tur==='kismi'?kismiPlani(a,ps):null;
    // Peşine dahil aylar, peşine yapılan ödemeden sırayla pay alır (yalnız gösterim; toplamlara
    // peşin satırı girer). Ör. 200.000 ödendiyse Eylül–Şubat her biri 33.333 "peşinden ödendi".
    let pesinHavuz=kurus(od.__pesin?.odenenTutar);
    for(let i=0;i<n;i++){
      const d=new Date(Date.UTC(y,m-1+i,1)), mm=d.getUTCMonth()+1, code=d.toISOString().slice(0,7), r=od[code]||{};
      if(kp){
        const k=kp.aylar[code], x=satir(code,`${AY[mm-1]} ${d.getUTCFullYear()}`,k.beklenen,r,vade(code,r,a),now);
        let pay;
        if(k.kapsar==='pesin'){const ak=kurus(k.anlasilan);pay=Math.min(ak,Math.max(0,pesinHavuz));pesinHavuz-=ak;}
        else if(k.pesinPay){const ak=kurus(k.pesinPay);pay=Math.min(ak,Math.max(0,pesinHavuz));pesinHavuz-=ak;}
        rows.push({...x,anlasilan:k.anlasilan,...(k.kapsar?{kapsar:k.kapsar}:{}),...(pay!==undefined?{pesindenOdenen:pay/100}:{}),...(k.kalanOdeme?{kalanOdeme:true}:{}),durum:k.kapsar&&kurus(x.beklenen)===0&&kurus(x.odenen)===0?(k.kapsar==='pesin'?'pesinKapsar':'kalanKapsar'):x.durum});
        continue;
      }
      const expected=r.beklenenTutar ?? ((mm>=9||mm<=1)?(a.iDonemAylik??a.aylikAidat):(a.iiDonemAylik??a.aylikAidat));
      rows.push(satir(code,`${AY[mm-1]} ${d.getUTCFullYear()}`,expected,r,vade(code,r,a),now));
    }
  }
  // Ücretsiz / mahsup: aidat kalemleri (peşin, peşinat, aylar)
  if(ub.tur) for(let i=0;i<rows.length;i++){
    const x=rows[i], ay=/^\d{4}-(0[1-9]|1[0-2])$/.test(x.id);
    if(!(ay||x.id==='__onOdeme'||x.id==='__pesin')) continue;
    if(ub.kapsam==='tam') rows[i]=ucretsizSatir(x,0,ub.tur,now);
    else if(ay&&ub.aylikMahsup>0){const yeni=Math.max(0,kurus(x.beklenen)-kurus(ub.aylikMahsup))/100;rows[i]={...ucretsizSatir(x,yeni,yeni===0?'mahsup':'',now),mahsup:Math.min(x.beklenen,ub.aylikMahsup)};}
  }
  const ek=veri.digerOdemeler||a.digerOdemeler||{};
  // Portal stores agreed fees separately from collection records. A fee can
  // exist before any payment record; explicit zero fees must stay zero.
  const ucretler=a.digerUcretler||{};
  for(const key of new Set([...Object.keys(ucretler),...Object.keys(ek)])) {
    const r=ek[key]||{};
    const beklenen=ucretler[key]??r.beklenenTutar??r.tutar;
    const x=satir('diger-'+key,KALEM[key]||key,beklenen,r,vade('',r,a),now);
    rows.push(ub.diger.includes(key)||(ub.meb&&!servisKalemi(key))?ucretsizSatir(x,0,'ucretsiz',now):x);
  }
  const uyarilar=rows.flatMap(r=>{const notes=[];if(r.record.hareketler?.length&&r.record.hareketler.reduce((s,h)=>s+kurus(h.tutar),0)!==kurus(r.odenen))notes.push(r.ad+': hareket toplamı ile ödenen tutar uyuşmuyor.');if(r.record.odendi===true&&r.kalan>0)notes.push(r.ad+': ödendi işareti ile kalan tutar uyuşmuyor.');return notes;});
  const sum=k=>rows.reduce((s,r)=>s+kurus(r[k]),0)/100;
  const vazgecilen=rows.reduce((t,r)=>t+(r.normalTutar!==undefined?Math.max(0,kurus(r.normalTutar)-kurus(r.beklenen)):0),0)/100;
  return {kismi:ps.tur==='kismi'?kismiPlani(a,ps):null,uyarilar,satirlar:rows,toplam:sum('beklenen'),odenen:sum('odenen'),kalan:sum('kalan'),fazla:sum('fazla'),geciken:rows.filter(r=>r.gecikmis).reduce((s,r)=>s+kurus(r.kalan),0)/100,plansiz:rows.length===0,ucretsiz:ub,vazgecilen};
}
// Satırı yeni beklenen tutarla yeniden kurar; normal tutarı ve ücretsiz/mahsup işaretini taşır.
// Ödeme girilmemiş sıfır satır "ucretsiz" / "mahsup" durumunda görünür (borç değildir).
function ucretsizSatir(x,beklenen,tur,now){
  const y=satir(x.id,x.ad,beklenen,x.record,x.vade,now);
  return {...y,normalTutar:x.beklenen,ucretsiz:tur,durum:tur&&kurus(y.beklenen)===0&&kurus(y.odenen)===0?tur:y.durum};
}
export function kartOzeti(veri,now=new Date()){
  const p=odemePlani(veri,now), ay=bugun(now).slice(0,7), open=p.satirlar.filter(r=>r.kalan>0);
  if(p.ucretsiz?.kapsam==='tam'&&!open.length) return {...p,secilen:null,renk:'yesil',baslik:p.ucretsiz.tur==='mahsup'?'Aylık ödemeler mahsupla karşılanıyor':'Aylık ödemeler bu dönem ücretsiz',ekler:p.satirlar.filter(r=>r.id.startsWith('diger-'))};
  const older=open.find(r=>r.gecikmis || r.id==='__onOdeme' || r.id==='__pesin' || (/^\d{4}-\d{2}$/.test(r.id)&&r.id<ay));
  // Kısmi peşinde peşine / kalana dahil ay değil, sıradaki açık kalem gösterilir
  const buAy=p.satirlar.find(r=>r.id===ay), r=older||(buAy&&!(buAy.kapsar&&buAy.kalan===0)?buAy:null)||open[0];
  const gecikmis=p.geciken>0;
  return {...p,secilen:r,renk:gecikmis?'turuncu':r?.durum==='odendi'||(!p.plansiz&&p.toplam>0&&p.kalan===0)?'yesil':'normal',baslik:p.plansiz?'Ödeme planı henüz oluşturulmadı':r?`${r.ad} · ${r.durum==='odendi'?'Ödendi':r.durum==='kismi'?'Kısmen ödendi':r.gecikmis?'Ödemesi gecikti':'Ödemesi bekleniyor'}`:'Ödemeler tamamlandı',ekler:p.satirlar.filter(r=>r.id.startsWith('diger-'))};
}
export function sirala(rows,key,yon='asc'){
  const collator=new Intl.Collator('tr',{numeric:true,sensitivity:'base'});
  return [...rows].sort((a,b)=>{const x=a[key],y=b[key];if(x==null)return y==null?0:1;if(y==null)return -1;return (typeof x==='number'&&typeof y==='number'?x-y:collator.compare(String(x),String(y)))*(yon==='desc'?-1:1);});
}
export function basabas({sabit,degisken,ogrenci,aylikGelir,kapasite}){
  if(![sabit,degisken,ogrenci,aylikGelir].every(Number.isFinite)||ogrenci<=0||aylikGelir<=0) return {hazir:false,neden:'Öğrenci, gelir ve sınıflandırılmış gider verisi gerekli.'};
  const katki=(aylikGelir-degisken)/ogrenci;
  if(katki<=0) return {hazir:false,neden:'Öğrenci başına katkı sıfır veya negatif; bu ücret ve giderlerle başabaş oluşmuyor.'};
  const adet=Math.ceil(sabit/katki);
  return {hazir:true,adet,katki,net:aylikGelir-sabit-degisken,kapasiteAsimi:Number.isFinite(kapasite)&&adet>kapasite};
}
export function bildirimKalemi(b){return b.kalemTipi==='onOdeme'?'__onOdeme':b.kalemTipi?.startsWith('aidat-')?b.kalemTipi.slice(6):b.kalemTipi?.startsWith('diger-')?b.kalemTipi:b.ayKod||b.kalemTipi;}
export function tahsilatUygula(veri,b,id,email,now=new Date()){
  if(!['bekliyor','beklemede'].includes(b.durum)) throw Error('Bu bildirim daha önce işlenmiş.');
  const key=bildirimKalemi(b),p=odemePlani(veri,now),r=p.satirlar.find(x=>x.id===key);
  if(!r) throw Error('Ödeme kalemi planla eşleşmiyor. Dönem ve kalemi kontrol edin.');
  if(r.record.hareketler?.length&&r.record.hareketler.reduce((s,h)=>s+kurus(h.tutar),0)!==kurus(r.odenen))throw Error('Hareket toplamı ile bakiye uyuşmuyor; önce mutabakat gerekli.');
  const amount=kurus(b.bildirilenTutar??b.tutar);
  if(amount<=0||amount>kurus(r.kalan)) throw Error('Bildirilen tutar kalan borcu aşıyor veya geçersiz.');
  if(!gecerliTarih(b.odemeTarihi,now)) throw Error('Geçerli, ileri tarihli olmayan bir ödeme tarihi gerekli.');
  const updated=structuredClone(veri),isEk=key.startsWith('diger-'),field=isEk?'digerOdemeler':'aylikOdemeler',rid=isEk?key.slice(6):key;
  updated[field]=updated[field]||(isEk?structuredClone(veri.aidatAyarlari?.digerOdemeler||{}):{});
  const record={...r.record},movements=[...(record.hareketler||[])];
  if(!movements.length&&r.odenen>0) movements.push({id:'devir',tutar:r.odenen,tarih:record.odemeTarihi||'',yontem:record.odemeYontemi||record.yontem||'',eskiKayit:true});
  movements.push({id,tutar:amount/100,tarih:b.odemeTarihi,yontem:b.odemeYontemi||b.yontem||'diger',zaman:now.toISOString()});
  updated[field][rid]={...record,odenenTutar:(kurus(r.odenen)+amount)/100,odendi:kurus(r.odenen)+amount>=kurus(r.beklenen),odemeTarihi:b.odemeTarihi,hareketler:movements,...(!isEk?{beklenenTutar:r.beklenen}:{})};
  return {field,values:updated[field],plan:odemePlani(updated,now)};
}
export async function bildirimOnayla({fb,db,id,email,donem,sonuc='onayli'}){
  const ref=fb.doc(db,'odemeBildirimleri',id);
  return fb.runTransaction(db,async tx=>{
    const snap=await tx.get(ref);if(!snap.exists())throw Error('Bildirim bulunamadı.');
    const b=snap.data();
    if(!['bekliyor','beklemede'].includes(b.durum))throw Error('Bildirim zaten işlenmiş veya durumu geçersiz.');
    const period=b.donem;
    if(!period||!b.ogrenciId)throw Error('Dönem ve öğrenci bilgisi gerekli.');
    if(sonuc==='ret'){tx.update(ref,{durum:'reddedildi',onaylayan:'Muhasebe',onayZamani:fb.serverTimestamp()});return;}
    const dr=fb.doc(db,'ogrenciler',b.ogrenciId,'donemler',period),ds=await tx.get(dr);
    if(!ds.exists())throw Error('Öğrencinin dönem ödeme planı bulunamadı.');
    const u=tahsilatUygula(ds.data(),b,id,email);
    tx.update(dr,{[u.field]:u.values});
    tx.set(fb.doc(db,'odemeler','bildirim_'+id),{tur:'tahsilat_onayi',bildirimId:id,ogrenciId:b.ogrenciId,donem:period,kalem:bildirimKalemi(b),tutar:Number(b.bildirilenTutar??b.tutar),odemeTarihi:b.odemeTarihi,onaylayan:email,olusturuldu:fb.serverTimestamp()});
    tx.update(ref,{durum:'onaylandi',tahsilatIslendi:true,donem:period,onaylayan:'Muhasebe',onayZamani:fb.serverTimestamp()});
  });
}
// A reversal records an already performed refund/correction; it never transfers money.
export function tersKayitUygula(veri,b,id,{tarih,neden,tur,tutar,islemId},now=new Date()){
  if(!['iade','duzeltme'].includes(tur))throw Error('İşlem türünü seçin.');
  if(typeof neden!=='string'||neden.trim().length<5||neden.length>1000)throw Error('En az 5 karakterlik işlem açıklaması gerekli.');
  if(!gecerliTarih(tarih,now)||tarih<b.odemeTarihi)throw Error('İşlem tarihi tahsilattan önce veya bugünden sonra olamaz.');
  if(!['onaylandi','kismi_iade'].includes(b.durum)||b.tahsilatIslendi!==true)throw Error('Yalnız bu sistemde işlenmiş tahsilatlar geri alınabilir.');
  const key=bildirimKalemi(b),r=odemePlani(veri,now).satirlar.find(r=>r.id===key),originalAmount=kurus(b.bildirilenTutar??b.tutar);
  const moves=r?.record.hareketler||[],reversed=-moves.filter(m=>m.tersKayitId===id).reduce((s,m)=>s+kurus(m.tutar),0),remaining=originalAmount-reversed,amount=tutar===undefined?remaining:kurus(tutar),operationId=islemId||'ters_'+id;
  if(!/^ters_[A-Za-z0-9_-]+$/.test(operationId))throw Error('İşlem kimliği geçersiz.');
  if(amount<=0||amount>remaining)throw Error('İade tutarı kalan tahsilatı aşamaz.');
  if(tur==='duzeltme'&&amount!==remaining)throw Error('Hatalı onay düzeltmesi kalan tahsilatın tamamına uygulanır.');
  if(!r||amount<=0||kurus(r.odenen)<amount||moves.reduce((s,m)=>s+kurus(m.tutar),0)!==kurus(r.odenen))throw Error('Tahsilat bakiyesi uyuşmuyor; kayıtlar kontrol edilmeli.');
  const original=moves.filter(m=>m.id===id);
  if(original.length!==1||kurus(original[0].tutar)!==originalAmount||moves.some(m=>m.id===operationId))throw Error('Kaynak tahsilat eşleşmiyor veya daha önce geri alınmış.');
  const field=key.startsWith('diger-')?'digerOdemeler':'aylikOdemeler',rid=key.startsWith('diger-')?key.slice(6):key;
  const values=structuredClone(veri[field]||(field==='digerOdemeler'?veri.aidatAyarlari?.digerOdemeler:{} )||{});
  const paid=kurus(r.odenen)-amount;
  values[rid]={...r.record,odenenTutar:paid/100,odendi:paid>=kurus(r.beklenen),hareketler:[...moves,{id:operationId,tersKayitId:id,tutar:-amount/100,tarih,tur,yontem:original[0].yontem||'diger',zaman:now.toISOString()}]};
  return {field,values,tutar:amount/100,iadeToplami:(reversed+amount)/100,tamami:amount===remaining,islemId:operationId};
}
export async function tahsilatiGeriAl({fb,db,id,email,tarih,neden,tur,tutar,islemId}){
  return fb.runTransaction(db,async tx=>{
    const nr=fb.doc(db,'odemeBildirimleri',id),ns=await tx.get(nr);
    if(!ns.exists())throw Error('Bildirim bulunamadı.');
    const b=ns.data();if(!b.ogrenciId||!b.donem)throw Error('Öğrenci veya dönem eksik.');
    const ar=fb.doc(db,'odemeler','bildirim_'+id),audit=await tx.get(ar);
    if(!audit.exists()||audit.data().bildirimId!==id||audit.data().ogrenciId!==b.ogrenciId||audit.data().donem!==b.donem||audit.data().kalem!==bildirimKalemi(b)||kurus(audit.data().tutar)!==kurus(b.bildirilenTutar??b.tutar)||audit.data().geriAlindi)throw Error('Doğrulanmış tahsilat kaydı bulunamadı veya işlem geri alınmış.');
    const dr=fb.doc(db,'ogrenciler',b.ogrenciId,'donemler',b.donem),ds=await tx.get(dr);
    if(!ds.exists())throw Error('Dönem kaydı bulunamadı.');
    const u=tersKayitUygula(ds.data(),b,id,{tarih,neden,tur,tutar,islemId});
    const reversalRef=fb.doc(db,'odemeler',u.islemId),previous=await tx.get(reversalRef);if(previous.exists())throw Error('Bu işlem kimliği daha önce kullanılmış.');
    tx.update(dr,{[u.field]:u.values});
    tx.update(ar,{geriAlindi:u.tamami,iadeToplami:u.iadeToplami,tersKayitId:u.islemId});
    tx.set(fb.doc(db,'odemeler',u.islemId),{tur,tutar:-u.tutar,bildirimId:id,ogrenciId:b.ogrenciId,donem:b.donem,kalem:bildirimKalemi(b),odemeTarihi:tarih,neden:neden.trim(),islemYapan:email,olusturuldu:fb.serverTimestamp()});
    tx.update(nr,{durum:!u.tamami?'kismi_iade':tur==='iade'?'iade_edildi':'geri_alindi',iadeToplami:u.iadeToplami,tersKayitTarihi:tarih});
  });
}

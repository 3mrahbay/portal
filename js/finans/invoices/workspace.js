import {esc,para} from '../core.js?v=290';
import {theme,header,recipient,rowTable} from './ui.js?v=260';
import {readDrafts,draftRows,saveDraft,draftIssues,taxBreakdown,DRAFT_COLLECTION,aliciHatasi,draftDecision} from './drafts.js?v=259';
import {kesimSuresi,sureMetni,faturaTarihAraligi,trTarih,mevcutFatura,mevcutFaturaGerekcesi,mukerrerUyarilari,kalemDonemi,sureEsasMetni,VARSAYILAN_KDV,KDV_SECENEKLERI,varsayilanUrunKodu,URUN_ADLARI,ESKI_FATURA_BASLANGIC,DUZELTME_YOLLARI,tutarCoz,tahsilatTarihiHatasi} from './sure.js?v=258';

// Liste sırası: önce süresi yaklaşan/açık olup henüz sonuçlanmamış kayıtlar (en az gün kalan
// başta), sonra süresi geçenler, en sonda sonuçlananlar (kontrol edildi / İşbaşı'nda kesildi / istisna).
function sonuclandi(d){return d.status==='reviewed'||d.status==='existing'||d.decision?.requirement==='excluded';}
function siraPuani(d){if(sonuclandi(d))return 3;if(d.sure.durum==='doldu')return 2;if(d.sure.durum==='tarih_yok')return 1.5;return 1;}

export function zenginlestir(rows,now=new Date()){
 const uyarilar=mukerrerUyarilari(rows);
 return rows.map(k=>{
  // Taslakta düzenlenen hizmet yazısı / tahsilat tarihi / tutarı faturaya esas alınır; kaynak saklanır.
  const q=k.decision||{},farklar=[];
  const d={...k,kaynak:{item:k.item,date:k.date,amountMinor:k.amountMinor}};
  if(q.itemName&&q.itemName!==k.item){d.item=q.itemName;farklar.push('hizmet yazısı');}
  if(q.paymentDate&&q.paymentDate!==k.date){d.date=q.paymentDate;farklar.push(`tarih (kayıtta ${trTarih(k.date)||'yok'})`);}
  if(Number.isInteger(q.amountMinor)&&q.amountMinor!==k.amountMinor){d.amountMinor=q.amountMinor;farklar.push(`tutar (kayıtta ${para(k.amountMinor/100)})`);}
  d.duzenleme=farklar.length?'Düzenlendi: '+farklar.join(', '):'';
  d.duzeltme=q.correction?`Düzeltme: ${DUZELTME_YOLLARI[q.correction.type]} · yanlış fatura No ${q.correction.wrongNo}`:'';
  const sure=kesimSuresi(d.date,now,d.source?.kalemId),mevcut=mevcutFatura(d.decision);
  const status=mevcut&&!d.stale?'existing':d.status;
  const bitti=status==='existing'||status==='reviewed'||d.decision?.requirement==='excluded';
  return {...d,status,sure,mevcut,uyari:uyarilar.get(d.id)||'',donemEtiket:d.decision?.servicePeriod||kalemDonemi(d.source?.kalemId)||d.source?.donem,
   sureDurum:bitti?'tamam':sure.durum,
   sureEtiket:mevcut?`İşbaşı No ${mevcut.no} · ${trTarih(mevcut.tarih)}`:bitti?'':sureMetni(sure),
   reason:mevcut?(mevcut.not||'İşbaşı faturasıyla eşleştirildi'):d.reason};
 }).sort((a,b)=>siraPuani(a)-siraPuani(b)||((a.sure.kalan??99)-(b.sure.kalan??99))||String(a.name).localeCompare(String(b.name),'tr'));
}

export function ozetKartlari(rows){
 const acik=rows.filter(d=>!sonuclandi(d));
 return [
  {label:'Tahsilat adayı',value:String(rows.length),tone:'plain'},
  {label:'Süresi içinde kesilecek',value:String(acik.filter(d=>['acik','yaklasiyor'].includes(d.sure.durum)).length),tone:'warn',hint:acik.some(d=>d.sure.durum==='yaklasiyor')?`${acik.filter(d=>d.sure.durum==='yaklasiyor').length} kayıtta 2 gün veya daha az kaldı`:'Son gün: sonraki ayın 7\'si'},
  {label:'Süresi geçen',value:String(acik.filter(d=>d.sure.durum==='doldu').length),tone:'danger',hint:'Bu ay içinde, bugünün tarihiyle kesilir'},
  {label:"Kontrol edildi / İşbaşı'nda",value:String(rows.filter(sonuclandi).length),tone:'ok'},
  {label:'Toplam tahsilat',value:para(rows.reduce((s,d)=>s+d.amountMinor,0)/100),tone:'plain'}
 ];
}

const FILTRELER={
 '':d=>true,
 kesilmeli:d=>!sonuclandi(d)&&['acik','yaklasiyor'].includes(d.sure.durum),
 doldu:d=>!sonuclandi(d)&&d.sure.durum==='doldu',
 mukerrer:d=>!!d.uyari,
 candidate:d=>d.status==='candidate',draft:d=>d.status==='draft',reviewed:d=>d.status==='reviewed',
 existing:d=>d.status==='existing',source_changed:d=>d.status==='source_changed'
};

export async function invoiceWorkspace(root,ctx,data){
 theme(root);let rows=[],search='',filter='',busy=false;
 const allowed=ctx.isAdmin||['kurucu_mudur','mudur','muhasebe'].includes(ctx.rol);
 if(!allowed){root.textContent='Fatura hazırlığı için muhasebe veya yönetim yetkisi gerekir.';return;}
 async function load(){root.innerHTML='<p role="status">Taslaklar yükleniyor…</p>';try{rows=zenginlestir(await draftRows(data,await readDrafts(ctx)));draw();}catch(e){root.innerHTML='<p role="alert">Taslaklar okunamadı. Kayıt yapılmadı.</p><button>Yeniden dene</button>';root.querySelector('button').onclick=load;}}
 function draw(){
 const q=search.toLocaleLowerCase('tr');
 const selected=rows.filter(d=>(FILTRELER[filter]||FILTRELER[''])(d)&&(!q||[d.name,d.item,d.mevcut?.no].join(' ').toLocaleLowerCase('tr').includes(q)));
 const {enErken}=faturaTarihAraligi();
 root.innerHTML=header(rows,false,ozetKartlari(rows)).replace('Önizleme</span>','Taslak çalışma alanı</span>')+
 `<div class="invoice-rule"><span class="invoice-policy-icon" aria-hidden="true">7</span><div><b>Her ayın aidatı, ödeme ne zaman gelirse gelsin, en geç bir sonraki ayın 7'sine kadar faturalanır</b> (ekim → 7 kasım). Ay dışı kalemlerde (peşinat, kıyafet, kırtasiye) tahsilattan itibaren 7 gün esas alınır. Fatura tarihi en fazla 7 gün geriye seçilebilir: bugün için en erken <b>${esc(trTarih(enErken))}</b>; daha eski ve ileri tarihe izin verilmez. Süresi geçen ödeme de faturalanır, ama yalnız bu aralıkta bir tarihle. Liste en acil kayıttan başlar. İşbaşı'nda elle kestiğiniz faturaları “İşbaşı'nda zaten kesildi” olarak işaretleyin; aynı tahsilat ikinci kez faturalanmaz.</div></div>`+
 `<p class="invoice-notice"><b>Gerçek fatura kesme kapalı.</b> Taslaklar okul hesabına kaydedilir; “Kontrol edildi” gönderim onayı değildir. Resmî numara ve baskı şablonu İşbaşı'ndan gelir.</p><section class="invoice-list"><div class="invoice-list-heading"><div><h2>Fatura taslakları</h2><p>Öğrenci, hizmet, tahsilat ve kesim süresini birlikte kontrol edin.</p></div><button id="reloadDrafts">Listeyi yenile</button></div><div class="invoice-toolbar"><label>Öğrenci, hizmet veya İşbaşı no ara<input id="draftSearch" value="${esc(search)}" placeholder="Öğrenci adı, hizmet, fatura no…"></label><label>Görünüm<select id="draftFilter"><option value="">Tüm kayıtlar</option><option value="kesilmeli">Süresi içinde kesilecek</option><option value="doldu">Süresi geçen</option><option value="mukerrer">Mükerrer uyarısı olanlar</option><option value="candidate">Yeni</option><option value="draft">İnceleme gerekli</option><option value="reviewed">Kontrol edildi</option><option value="existing">İşbaşı'nda kesildi</option><option value="source_changed">Kaynak değişti</option></select></label></div><p role="status" id="draftResult"></p>`+rowTable(selected,(d,i)=>`<button data-open="${i}">${d.unavailable?'Geçmişi gör':'Taslağı incele'}</button>`)+`</section>`;
 root.querySelector('#draftFilter').value=filter;root.querySelector('#draftFilter').onchange=e=>{filter=e.target.value;draw();};
 const ara=root.querySelector('#draftSearch');let zaman;ara.oninput=e=>{clearTimeout(zaman);zaman=setTimeout(()=>{search=e.target.value;draw();const yeni=root.querySelector('#draftSearch');yeni.focus();yeni.setSelectionRange(yeni.value.length,yeni.value.length);},250);};
 root.querySelector('#reloadDrafts').onclick=()=>ctx.reload();root.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>edit(selected[Number(b.dataset.open)]));
 }
 function edit(d){taslakPenceresi(root,ctx,d,{onSaved:async mesaj=>{await load();const el=root.querySelector('#draftResult');if(el)el.textContent=mesaj;}});}
 await load();
}

// Tek tahsilat için taslak penceresi. Fatura hazırlığı listesi, Faturalar sayfası ve
// öğrencinin aidat kutucuklarındaki "Faturasını kes" düğmesi aynı pencereyi kullanır.
export function taslakPenceresi(root,ctx,d,{onSaved,kesilecek=false}={}){
 let busy=false;
 const p=d.decision,dialog=document.createElement('dialog');dialog.className='invoice-dialog';
 const {enErken,enGec}=faturaTarihAraligi();
 // "Faturasını kes" ile açılınca kararı verilmemiş taslak "Fatura kesilecek" ile başlar
 const secim=d.mevcut?'existing':kesilecek&&p.requirement==='review'?'required':p.requirement;
 const donem=p.servicePeriod||kalemDonemi(d.source?.kalemId);
 const alici=p.recipient||{type:'student',taxId:'',name:''};
 const urunKodu=p.productCode||varsayilanUrunKodu(d.item);
 const varsayilanNot=()=>`${d.name} adına gönderilen ödemeye istinaden kesilen fatura.`;
 const uyarilar=[
  d.uyari&&`<p class="tehlike"><b>Mükerrer fatura riski.</b> ${esc(d.uyari)}</p>`,
  !d.mevcut&&d.bankaEslesmesiYok&&`<p class="dikkat"><b>Banka eşleştirmesi yok.</b> Fatura kesilebilir; kesmeden önce bu tutarın bankaya geldiğini kontrol edin.</p>`,
  !d.mevcut&&d.bankaEslesmesiYok&&`<p class="dikkat"><b>Banka eşleştirmesi yok.</b> Fatura kesilebilir; kesmeden önce bu tutarın bankaya geldiğini kontrol edin.</p>`,
  !d.mevcut&&d.sure.durum==='doldu'&&`<p class="tehlike"><b>Süre geçti.</b> Son gün ${esc(trTarih(d.sure.sonGun))} idi. Fatura yine kesilir, ama tarihi ${esc(trTarih(enErken))} ile bugün arasında olmalı; daha eski tarih seçilemez.</p>`,
  !d.mevcut&&d.sure.durum==='yaklasiyor'&&`<p class="dikkat"><b>Süre doluyor.</b> ${esc(sureMetni(d.sure))}.</p>`,
  !d.mevcut&&`<p class="bilgi"><b>Kesim süresi:</b> ${esc(sureEsasMetni(d.sure))}.</p>`,
  `<p class="bilgi">Fatura tarihi kesim anında seçilir: en erken <b>${esc(trTarih(enErken))}</b>, en geç bugün (<b>${esc(trTarih(enGec))}</b>).</p>`
 ].filter(Boolean).join('');
 const durum=d.mevcut?'kesildi':p.correction?'duzeltme':p.requirement==='excluded'?'istisna':p.requirement==='required'?(p.reviewed&&!d.stale?'hazir':'taslak'):d.sure?.durum==='doldu'?'gecikti':'eksik';
 const DURUM_AD={kesildi:"İşbaşı'nda kesildi",duzeltme:'Düzeltme',istisna:'Fatura kesilmeyecek',hazir:'Kesime hazır',taslak:'Taslak',gecikti:'Süresi geçti',eksik:'Fatura bekliyor'};
 const sureYazi=d.mevcut?`No ${esc(d.mevcut.no)} · ${esc(trTarih(d.mevcut.tarih))}`:d.sure?.sonGun?`Son gün ${esc(trTarih(d.sure.sonGun))}${d.sure.kalan!=null?` · ${d.sure.kalan<0?-d.sure.kalan+' gün geçti':d.sure.kalan===0?'bugün':d.sure.kalan+' gün kaldı'}`:''}`:'';
 const SECENEK=[['required','🧾','Fatura kesilecek','Taslak hazırlanır, İşbaşı\'nda kesilir'],['existing','🔗',"İşbaşı'nda zaten kesildi",'Kesilen faturayı numarasıyla eşleştir'],['excluded','⛔','Fatura kesilmeyecek','Gerekçeli istisna (burs, iade vb.)'],['review','⏳','Sonra karar ver','Taslak olarak bekler']];
 dialog.className='invoice-dialog ft-pencere';
 dialog.innerHTML=`<form id="draftForm" class="ft-form">
 <header class="ft-ust"><div class="ft-kimlik"><span class="ft-avatar" aria-hidden="true">${esc((d.name||'?').slice(0,1))}</span><div><small>FATURA TASLAĞI</small><h2>${esc(d.name||'Öğrenci')}</h2><p>${esc(d.donemEtiket||d.item||'')} · ${esc(para(d.amountMinor/100))}${d.date?' · tahsilat '+esc(trTarih(d.date)):''}</p></div></div>
  <div class="ft-ust-sag"><span class="ft-durum" data-durum="${durum}">${esc(DURUM_AD[durum])}</span>${sureYazi?`<small class="ft-sure" data-gec="${!d.mevcut&&d.sure?.durum==='doldu'}">${sureYazi}</small>`:''}<button type="button" class="ft-kapat" data-close aria-label="Kapat">×</button></div></header>
 <div class="ft-govde"><div class="ft-sol">
  <section class="ft-bolum"><h3><b>1</b>Bu tahsilat için ne yapılacak?</h3>
   <select name="requirement" class="ft-gizli" tabindex="-1" aria-hidden="true">
    <option value="review">Henüz karar verilmedi</option><option value="required">Fatura kesilecek</option><option value="existing">İşbaşı'nda zaten kesildi</option><option value="excluded">Fatura kesilmeyecek · gerekçeli istisna</option></select>
   <div class="ft-secenekler" role="radiogroup" aria-label="Yapılacak işlem">${SECENEK.map(([v,i,ad,acik])=>`<button type="button" role="radio" data-req="${v}"><i aria-hidden="true">${i}</i><b>${esc(ad)}</b><small>${esc(acik)}</small></button>`).join('')}</div>
   <div class="ft-izgara">
    <label data-grup="existing">İşbaşı fatura numarası<input name="existingNo" maxlength="60" value="${esc(d.mevcut?.no||'')}" placeholder="Örn. GIB2026000001234"></label>
    <label data-grup="existing">İşbaşı fatura tarihi<input name="existingDate" type="date" min="${ESKI_FATURA_BASLANGIC}" max="${esc(enGec)}" value="${esc(d.mevcut?.tarih||'')}"></label>
    <label class="ft-tam" data-grup="not">Not / istisna gerekçesi<input name="reason" maxlength="400" value="${esc(d.mevcut?d.mevcut.not:p.reason)}"></label>
   </div></section>
  <section class="ft-bolum" data-grup="required"><h3><b>2</b>Fatura kime kesilecek?</h3>
   <select name="aliciTur" class="ft-gizli" tabindex="-1" aria-hidden="true"><option value="student">Öğrenci adına (varsayılan)</option><option value="parent">Veli adına</option><option value="company">Şirket adına · şahıs, limited, anonim</option></select>
   <div class="ft-hap" role="radiogroup" aria-label="Fatura alıcısı"><button type="button" role="radio" data-tur="student">👧 Öğrenci</button><button type="button" role="radio" data-tur="parent">👤 Veli</button><button type="button" role="radio" data-tur="company">🏢 Şirket</button></div>
   <div class="ft-alici-kart" data-alici-ogrenci>${recipient({...d,decision:{}})}<p>Öğrenci bilgisi kayıttan gelir; burada değiştirilemez.</p></div>
   <div class="ft-izgara">
    <label data-grup="alici">Vergi no / T.C. kimlik no<input name="aliciNo" inputmode="numeric" maxlength="11" value="${esc(alici.taxId)}" placeholder="Şirket: 10 hane VKN · Kişi: 11 hane TCKN"></label>
    <label data-grup="alici">Ad soyad / unvan<input name="aliciAd" maxlength="200" value="${esc(alici.name)}" placeholder="Şirkette boş bırakılabilir"></label>
    <p class="ft-tam ft-ipucu" data-grup="sirket">İşbaşı vergi numarasıyla unvanı ve adresi getirir; e-Fatura mükellefiyse fatura e-Fatura (GID…), değilse e-Arşiv (ARV…) olarak kesilir.</p>
   </div></section>
  <section class="ft-bolum"><h3><b data-adim-no>3</b>Hizmet ve tutar</h3>
   <div class="ft-izgara">
    <label class="ft-tam">Hizmet (faturadaki satır)<input name="itemName" maxlength="120" value="${esc(d.item)}"><small>${d.item!==d.kaynak.item?'Kayıtta: '+esc(d.kaynak.item):''}</small></label>
    <label>Tahsilat (KDV dahil, ₺)<input name="amount" inputmode="decimal" value="${esc((d.amountMinor/100).toLocaleString('tr-TR',{minimumFractionDigits:2,maximumFractionDigits:2}))}"><small data-tutar-not>${d.amountMinor!==d.kaynak.amountMinor?'Kayıtta: '+esc(para(d.kaynak.amountMinor/100)):''}</small></label>
    <label>Tahsilat tarihi<input name="paymentDate" type="date" min="${ESKI_FATURA_BASLANGIC}" max="${esc(enGec)}" value="${esc(d.date)}"><small>${d.date!==d.kaynak.date?'Kayıtta: '+esc(trTarih(d.kaynak.date)||'yok'):''}</small></label>
    <label data-grup="required">Hizmet dönemi<input name="servicePeriod" maxlength="40" value="${esc(donem)}" placeholder="Örn. Kasım 2026"></label>
    <label data-grup="required">KDV oranı<select name="tax"><option value="">Oran seçin</option>${[...KDV_SECENEKLERI,...(p.taxRateBps!==null?[p.taxRateBps/100]:[])].filter((x,i,a)=>a.indexOf(x)===i).sort((a,b)=>a-b).map(x=>`<option value="${x}">%${x}${x===VARSAYILAN_KDV?' · varsayılan':''}</option>`).join('')}</select></label>
    <label class="ft-tam" data-grup="required">İşbaşı ürün kodu<input name="productCode" maxlength="80" value="${esc(urunKodu)}" placeholder="Örn. B00006"><small data-urun-adi>${esc(URUN_ADLARI[urunKodu]||'')}</small></label>
    <label class="ft-tam" data-grup="required">Fatura açıklaması<textarea name="note" maxlength="500" rows="2" placeholder="İsteğe bağlı. Faturanın açıklama alanına yazılır.">${esc(p.note||'')}</textarea></label>
   </div></section>
  <section class="ft-bolum ft-duzeltme" data-grup="duzeltme">
   <label class="ft-onay"><input type="checkbox" name="fixOn" ${p.correction?'checked':''}><span>Bu tahsilat için daha önce <b>yanlış kesilmiş</b> bir fatura var</span></label>
   <div class="ft-izgara" data-fix-alanlari>
    <label>Yanlış faturanın numarası<input name="fixNo" maxlength="60" value="${esc(p.correction?.wrongNo||'')}" placeholder="Örn. ARV2026000000226"></label>
    <label>Düzeltme yolu<select name="fixType"><option value="cancel">İptal</option><option value="return">İade faturası</option></select></label>
    <label class="ft-tam">Düzeltme notu<input name="fixNote" maxlength="300" value="${esc(p.correction?.note||'')}" placeholder="Örn. Yanlış öğrenciye kesildi"></label>
    <p class="ft-tam ft-ipucu">“Fatura kesilecek” seçiliyse doğru fatura yeniden kesilir; “Fatura kesilmeyecek” seçiliyse yalnız yanlış fatura iptal/iade edilir. İşaretlenen yanlış fatura mükerrer sayılmaz.</p>
   </div></section>
  <details class="invoice-audit ft-gecmis"><summary>İşlem geçmişi</summary><div id="draftHistory">Geçmişi görmek için açın.</div></details>
 </div>
 <aside class="ft-sag">
  <section class="ft-bolum ft-kesim" data-kesim hidden></section>
  <div class="ft-kagit" aria-label="Fatura önizlemesi"><div class="ft-kagit-ust"><b>Bir Çiçek Koleji</b><span data-on-tur>e-Arşiv / e-Fatura · İşbaşı</span></div>
   <dl><div><dt>Alıcı</dt><dd data-on-alici></dd></div><div><dt>Hizmet</dt><dd data-on-hizmet></dd></div><div><dt>Dönem</dt><dd data-on-donem></dd></div></dl>
   <div class="ft-toplam" data-tax-summary aria-live="polite"></div>
   <p class="ft-kagit-not" data-on-not></p></div>
  <div class="invoice-alerts ft-uyarilar">${uyarilar}</div>
  <p class="invoice-validation ft-eksik" data-eksik>${esc(draftIssues(d,p).join(' · '))}</p>
  <div class="invoice-copy ft-kopya"><button type="button" data-kopyala>📋 İşbaşı için bilgileri kopyala</button><a href="https://app.isbasi.com/invoice/sales" target="_blank" rel="noopener">İşbaşı satış faturalarını aç ↗</a><span data-kopya-sonuc role="status"></span></div>
 </aside></div>
 <footer class="ft-alt"><div class="ft-onaylar"><label class="ft-onay" data-grup="required"><input type="checkbox" name="taxApproved" ${p.taxApproved?'checked':''}><span>Hizmet ve KDV bilgisini kontrol ettim</span></label><label class="ft-onay"><input type="checkbox" name="reviewed" ${p.reviewed&&!d.stale?'checked':''}><span>Taslak kontrolünü tamamladım <small>gönderim onayı değildir</small></span></label></div>
  <p role="alert" class="ft-hata"></p>
  <div class="ft-dugmeler"><span>Yalnız taslak kaydedilir; fatura kesilmez</span><button type="button" class="ft-ikincil" data-vazgec>Vazgeç</button><button ${d.unavailable?'disabled':''} class="invoice-primary ft-birincil">Taslağı kaydet</button></div></footer>
 </form>`;
 root.append(dialog);
 const reqSel=dialog.querySelector('[name=requirement]');reqSel.value=secim;
 const turSel=dialog.querySelector('[name=aliciTur]');turSel.value=alici.type;
 const gruplar=()=>{const v=reqSel.value,t=turSel.value;const goster=(g,on)=>dialog.querySelectorAll(`[data-grup=${g}]`).forEach(el=>el.hidden=!on);
  goster('existing',v==='existing');goster('required',v==='required');goster('alici',v==='required'&&t!=='student');goster('sirket',v==='required'&&t==='company');goster('not',v==='existing'||v==='excluded');goster('duzeltme',v==='required'||v==='excluded');
  dialog.querySelector('[data-fix-alanlari]').hidden=!dialog.querySelector('[name=fixOn]').checked;
  dialog.querySelector('[data-grup=not] input').placeholder=v==='excluded'?'Neden fatura kesilmeyecek? (zorunlu)':'İsteğe bağlı not';
  dialog.querySelector('[name=aliciAd]').placeholder=t==='parent'?'Velinin adı soyadı (zorunlu)':'Şirkette boş bırakılabilir; İşbaşı unvanı getirir';};
 turSel.onchange=()=>{dialog.querySelector('[name=reviewed]').checked=false;const not=dialog.querySelector('[name=note]');if(turSel.value!=='student'&&!not.value.trim())not.value=varsayilanNot();gruplar();};
 dialog.querySelector('[name=fixType]').value=p.correction?.type||'cancel';dialog.querySelector('[name=fixOn]').onchange=gruplar;
 const sifirla=()=>{dialog.querySelector('[name=reviewed]').checked=false;};
 dialog.querySelector('[name=itemName]').oninput=sifirla;dialog.querySelector('[name=paymentDate]').onchange=sifirla;
 dialog.querySelector('[name=amount]').oninput=e=>{sifirla();const m=tutarCoz(e.target.value);dialog.querySelector('[data-tutar-not]').textContent=m===null?'Tutarı 37.000,00 biçiminde yazın':m!==d.kaynak.amountMinor?'Kayıtta: '+para(d.kaynak.amountMinor/100)+' · kısmi/farklı tutar':'';updateTax();};
 dialog.querySelector('[data-kopyala]').onclick=async()=>{
  const v=n=>String(dialog.querySelector(`[name=${n}]`)?.value||'').trim(),tur=v('aliciTur'),kod=v('productCode'),tutar=tutarCoz(v('amount'))??d.amountMinor;
  const alici=tur==='student'?`${d.recipient?.name||d.name} · T.C. ${d.recipient?.tckn||'eksik'} (öğrenci)`:`${v('aliciAd')||'(unvan İşbaşı\'ndan)'} · ${tur==='parent'?'T.C.':'VKN/TCKN'} ${v('aliciNo')} (${tur==='parent'?'veli':'şirket'}; öğrenci: ${d.name})`;
  const metin=[`Alıcı: ${alici}`,`Ürün: ${kod}${URUN_ADLARI[kod]?' '+URUN_ADLARI[kod]:''} · 1 Adet`,`Tutar (KDV dahil): ${para(tutar/100)} · KDV %${v('tax')||VARSAYILAN_KDV}`,`Hizmet: ${v('itemName')} · ${v('servicePeriod')}`,v('note')&&`Açıklama: ${v('note')}`].filter(Boolean).join('\n');
  const sonuc=dialog.querySelector('[data-kopya-sonuc]');
  try{await navigator.clipboard.writeText(metin);sonuc.textContent='Kopyalandı. İşbaşı\'nda kestikten sonra “İşbaşı\'nda zaten kesildi” ile numarasını girin.';}catch{sonuc.textContent='Kopyalanamadı; tarayıcı izin vermedi.';}
 };
 dialog.querySelector('[name=productCode]').oninput=e=>{dialog.querySelector('[data-urun-adi]').textContent=URUN_ADLARI[e.target.value.trim()]||'';};
 reqSel.onchange=()=>{dialog.querySelector('[name=reviewed]').checked=false;gruplar();};gruplar();
 // Seçenek kartları ve alıcı hapları gizli select'leri sürer; önizleme her değişiklikte yenilenir
 const isaretle=()=>{dialog.querySelectorAll('[data-req]').forEach(b=>b.setAttribute('aria-checked',String(b.dataset.req===reqSel.value)));dialog.querySelectorAll('[data-tur]').forEach(b=>b.setAttribute('aria-checked',String(b.dataset.tur===turSel.value)));dialog.querySelector('[data-alici-ogrenci]').hidden=turSel.value!=='student';dialog.querySelector('[data-adim-no]').textContent=reqSel.value==='required'?'3':'2';};
 const onizle=()=>{const v=n=>String(dialog.querySelector(`[name=${n}]`)?.value||'').trim(),t=turSel.value,r=reqSel.value;
  dialog.querySelector('[data-on-alici]').textContent=t==='student'?`${d.recipient?.name||d.name} · öğrenci`:t==='parent'?`${v('aliciAd')||'Veli adı yazılmadı'} · veli`:`${v('aliciAd')||'Unvan İşbaşı\'ndan gelir'} · ${v('aliciNo')||'VKN yok'}`;
  dialog.querySelector('[data-on-hizmet]').textContent=v('itemName')||'—';dialog.querySelector('[data-on-donem]').textContent=v('servicePeriod')||'—';
  dialog.querySelector('[data-on-not]').textContent=r==='existing'?`İşbaşı'nda kesildi${v('existingNo')?' · No '+v('existingNo'):''}`:r==='excluded'?'Bu tahsilat için fatura kesilmeyecek':r==='review'?'Karar bekliyor · taslak':v('note');
  dialog.querySelector('.ft-kagit').dataset.tur=r;};
 dialog.querySelectorAll('[data-req]').forEach(b=>b.onclick=()=>{reqSel.value=b.dataset.req;reqSel.dispatchEvent(new Event('change'));isaretle();onizle();});
 dialog.querySelectorAll('[data-tur]').forEach(b=>b.onclick=()=>{turSel.value=b.dataset.tur;turSel.dispatchEvent(new Event('change'));isaretle();onizle();});
 dialog.querySelector('form').addEventListener('input',onizle);isaretle();onizle();
 dialog.querySelector('[data-vazgec]').onclick=()=>{if(!busy)dialog.close();};
 const taxSelect=dialog.querySelector('[name=tax]');taxSelect.value=p.taxRateBps===null?String(VARSAYILAN_KDV):String(p.taxRateBps/100);
 const updateTax=()=>{const el=dialog.querySelector('[data-tax-summary]');const tutar=tutarCoz(dialog.querySelector('[name=amount]').value)??d.amountMinor;if(taxSelect.value===''){el.innerHTML=`<div><span>KDV hariç</span><b>Oran seçin</b></div><div class="ft-genel"><span>Toplam (KDV dahil)</span><b>${esc(para(tutar/100))}</b></div>`;return;}const t=taxBreakdown(tutar,Math.round(Number(taxSelect.value)*100));el.innerHTML=`<div><span>KDV hariç</span><b>${esc(para(t.net/100))}</b></div><div><span>KDV %${esc(taxSelect.value)}</span><b>${esc(para(t.tax/100))}</b></div><div class="ft-genel"><span>Toplam (KDV dahil)</span><b>${esc(para(t.gross/100))}</b></div>`;};taxSelect.onchange=()=>{dialog.querySelector('[name=taxApproved]').checked=false;dialog.querySelector('[name=reviewed]').checked=false;updateTax();};updateTax();
 // Kesime hazır kaydedilince pencere açık kalır (Faturayı Kes hemen görünür); liste kapanışta yenilenir.
 let bekleyenMesaj=null;
 dialog.showModal();dialog.onclose=()=>{dialog.remove();if(bekleyenMesaj)onSaved?.(bekleyenMesaj);};
 // İşbaşı "Faturayı Kes" bölümü (özellik anahtarı açıksa görünür). Kesim kaydedilmiş taslaktan
 // yapılır; pencerede kaydedilmemiş değişiklik varsa kesim düğmesi uyarır.
 let kirli=false;const degisti=e=>{if(!e.target.closest('[data-kesim]'))kirli=true;};
 dialog.querySelector('form').addEventListener('input',degisti);dialog.querySelector('form').addEventListener('change',degisti);
 const kesimKur=()=>import('./kesim.js?v=7').then(m=>m.kesimBolumu(dialog.querySelector('[data-kesim]'),ctx,d,{kirli:()=>kirli,yenile:mesaj=>{bekleyenMesaj=mesaj;dialog.close();}})).catch(()=>{});kesimKur();dialog.querySelector('[data-close]').onclick=()=>{if(!busy)dialog.close();};dialog.oncancel=e=>{if(busy)e.preventDefault();};
 dialog.querySelector('details.invoice-audit').ontoggle=async e=>{if(!e.target.open)return;const el=dialog.querySelector('#draftHistory');if(!d.saved){el.textContent='Henüz kaydedilmedi.';return;}try{const s=await ctx.fb.getDocs(ctx.fb.query(ctx.fb.collection(ctx.db,DRAFT_COLLECTION,d.id,'history'),ctx.fb.orderBy('version','desc'),ctx.fb.limit(20)));el.innerHTML=s.docs.map(x=>{const h=x.data(),m=mevcutFatura(h.decision);return `<p>Sürüm ${h.version} · ${esc(h.at?.toDate?.().toLocaleString('tr-TR')||'')} · ${m?"İşbaşı'nda kesildi · No "+esc(m.no):h.decision.reviewed?'Kontrol edildi':'Taslak kaydedildi'}${!m&&h.decision.reason?' · '+esc(h.decision.reason):''}</p>`;}).join('');}catch{el.textContent='İşlem geçmişi okunamadı.';}};
 dialog.querySelector('form').onsubmit=async e=>{e.preventDefault();if(busy)return;const alert=dialog.querySelector('[role=alert]');const button=e.target.querySelector('button.invoice-primary'),f=new FormData(e.target);
  let patch;
  try{
   const v=f.get('requirement'),not=String(f.get('reason')||'').trim();
   if(v==='existing'){
    patch={requirement:'excluded',reason:mevcutFaturaGerekcesi({no:f.get('existingNo'),tarih:f.get('existingDate'),not}),servicePeriod:p.servicePeriod||'',productCode:p.productCode||'',taxRateBps:p.taxRateBps,taxApproved:false,reviewed:f.has('reviewed')};
   }else{
    patch={requirement:v,servicePeriod:String(f.get('servicePeriod')||'').trim(),productCode:String(f.get('productCode')||'').trim(),reason:v==='excluded'?not:'',taxRateBps:f.get('tax')===''?null:Math.round(Number(f.get('tax'))*100),taxApproved:f.has('taxApproved'),reviewed:f.has('reviewed')};
    if(v==='excluded'&&!not)throw Error('Fatura kesilmeyecekse gerekçesini yazın.');
    if(v==='required'){
     const tur=String(f.get('aliciTur')||'student'),aciklama=String(f.get('note')||'').trim();
     // Varsayılan (öğrenci, açıklamasız) taslak eski biçimde kaydedilir; yeni alanlar yalnız gerektiğinde yazılır.
     if(tur!=='student'){const a={type:tur,taxId:String(f.get('aliciNo')||'').replace(/\s/g,''),name:String(f.get('aliciAd')||'').trim()};const h=aliciHatasi(a);if(h)throw Error(h+'.');patch.recipient=a;}
     if(aciklama)patch.note=aciklama;
    }
   }
   // Düzenlenen hizmet / tarih / tutar: yalnız kayıttan farklıysa yazılır
   const hizmet=String(f.get('itemName')||'').trim(),tarih=String(f.get('paymentDate')||''),tutar=tutarCoz(f.get('amount'));
   if(!hizmet)throw Error('Hizmet yazısı boş olamaz.');
   if(tutar===null)throw Error('Tahsilat tutarını 37.000,00 biçiminde yazın.');
   if(tarih!==d.kaynak.date){const h=tahsilatTarihiHatasi(tarih);if(h)throw Error(h);}
   if(hizmet!==d.kaynak.item)patch.itemName=hizmet;
   if(tarih!==d.kaynak.date)patch.paymentDate=tarih;
   if(tutar!==d.kaynak.amountMinor)patch.amountMinor=tutar;
   if((v==='required'||v==='excluded')&&f.has('fixOn')){
    const no=String(f.get('fixNo')||'').trim();if(!no)throw Error('Yanlış kesilen faturanın numarasını yazın.');
    patch.correction={type:String(f.get('fixType'))==='return'?'return':'cancel',wrongNo:no,note:String(f.get('fixNote')||'').trim()};
   }
  }catch(err){alert.textContent=err.message;return;}
  busy=true;button.disabled=true;
  try{const surum=await saveDraft(ctx,d,patch);const mesaj=patch.reason.startsWith("İşbaşı'nda kesildi")?"İşbaşı faturası eşleştirildi. Bu tahsilat yeniden faturalanmaz.":'Taslak kaydedildi. Gerçek fatura oluşturulmadı.';
   const kesimeHazir=patch.requirement==='required'&&patch.reviewed&&patch.taxApproved&&Number.isInteger(surum)&&await import('./kesim.js?v=7').then(m=>m.kesimAcikMi(ctx)).catch(()=>false);
   if(kesimeHazir){Object.assign(d,{version:surum,saved:{...(d.saved||{}),version:surum,decision:draftDecision(patch)},decision:draftDecision(patch),stale:false});if(patch.amountMinor)d.amountMinor=patch.amountMinor;kirli=false;bekleyenMesaj=mesaj;alert.textContent='';button.disabled=false;
    await kesimKur();const k=dialog.querySelector('[data-kesim]');k?.scrollIntoView({behavior:'smooth',block:'start'});const not=document.createElement('p');not.className='ok';not.setAttribute('role','status');not.innerHTML="<b>Taslak kaydedildi.</b> Şimdi tarihi kontrol edip “Faturayı Kes”e basabilirsiniz.";k?.querySelector('[data-blok="kes"]')?.prepend(not);}
   else{dialog.close();await onSaved?.(mesaj);}}
  catch(err){alert.textContent=err.message;button.disabled=false;}finally{busy=false;}};
}

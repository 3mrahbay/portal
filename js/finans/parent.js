import {odemePlaniAc} from './payment-plan.js';
import {dekontHazirla,dekontluBildirim,dekontIndir} from './receipts.js';
import {ODEME_HESABI} from './account.js';
import {esc,para,bugun,kartOzeti,odemePlani,bildirimKalemi,sirala,kurus} from './core.js?v=291';
const statuses={odendi:'Ödendi',kismi:'Kısmen ödendi',gecikmis:'Gecikti',bekliyor:'Ödenmedi',tanimsiz:'Tanımlanmamış',ucretsiz:'Ücretsiz',mahsup:'Mahsup',pesinKapsar:'Peşine dahil',kalanKapsar:'Kalan ödemeye dahil'};
const TEKRAR_KONTROL_DURUMLARI=new Set(['bekliyor','beklemede','onayli','onaylandi']);
export function odemeBildirimEslesir(a,b){
 if(!a||!b)return false;
 const aa=Number(a.bildirilenTutar??a.tutar),bb=Number(b.bildirilenTutar??b.tutar);
 return String(a.ogrenciId||'')===String(b.ogrenciId||'')
  && String(a.donem||'')===String(b.donem||'')
  && bildirimKalemi(a)===bildirimKalemi(b)
  && Number.isFinite(aa)&&Number.isFinite(bb)&&kurus(aa)===kurus(bb)
  && String(a.odemeTarihi||'')===String(b.odemeTarihi||'');
}
export function mukerrerOdemeBildirimiBul(list,candidate){
 return (list||[]).find(n=>TEKRAR_KONTROL_DURUMLARI.has(n.durum)&&odemeBildirimEslesir(n,candidate))||null;
}
function bildirimDurumMetni(n){
 if(['bekliyor','beklemede'].includes(n?.durum))return 'Muhasebe kontrolü bekleniyor';
 if(['onayli','onaylandi'].includes(n?.durum))return 'Onaylandı';
 if(['ret','reddedildi'].includes(n?.durum))return 'Reddedildi';
 return n?.durum||'Kayıtlı';
}
export async function veliEkrani(root,ctx){
 root.classList.add('finans-app','parent-finance');
 let hedef=globalThis.window?.portalOdemeHatirlatmaHedefi;
 if(globalThis.window) delete window.portalOdemeHatirlatmaHedefi;
 if(!ctx.ogrenciler.some(o=>o.id===hedef?.ogrenciId))hedef=null;
 let selected=hedef?.ogrenciId||ctx.ogrenciler[0]?.id,period=hedef?.donem||ctx.donem,request=0,currentNotes=[];
 const {fb,db}=ctx;
 async function load(){root._financeUnsubscribe?.();root._financeUnsubscribe=null;const token=++request;root.innerHTML='<p>Ödeme kayıtları yükleniyor…</p>';try{
 if(!selected){root.textContent='Hesabınıza bağlı öğrenci bulunamadı.';return;}
 const [snap,periods,ns]=await Promise.all([fb.getDoc(fb.doc(db,'ogrenciler',selected,'donemler',period)),fb.getDocs(fb.collection(db,'ogrenciler',selected,'donemler')),fb.getDocs(fb.query(fb.collection(db,'odemeBildirimleri'),fb.where('ogrenciId','==',selected),fb.where('veliEmail','==',ctx.email.toLowerCase())))]);
 if(token!==request)return;
 const v=snap.exists()?snap.data():null,oz=kartOzeti(v),p=odemePlani(v),notes=ns.docs.map(d=>({id:d.id,...d.data()})).filter(n=>n.donem===period),pending=notes.filter(n=>['bekliyor','beklemede'].includes(n.durum));currentNotes=notes;
 const previous=periods.docs.filter(d=>d.id<ctx.donem).map(d=>({id:d.id,p:odemePlani(d.data())})).filter(d=>d.p.kalan>0);
 const cardColor=previous.length?'turuncu':oz.renk;
 root.innerHTML=`<header class="payment-heading"><span class="payment-heading-icon"><i data-lucide="wallet" aria-hidden="true"></i></span><div><h1>Ödemelerim</h1><p>Ödemelerinizi takip edin, bildirimlerinizi kolayca iletin.</p></div></header><div class="toolbar"><label>Çocuğum<select id="child">${ctx.ogrenciler.map(o=>`<option value="${esc(o.id)}">${esc(o.ogrenciAdSoyad||o.ad||o.id)}</option>`).join('')}</select></label><label>Dönem<select id="period">${[...new Set([ctx.donem,...periods.docs.map(d=>d.id)])].sort().reverse().map(d=>`<option>${esc(d)}</option>`).join('')}</select></label><button id="refresh"><i data-lucide="refresh-cw" aria-hidden="true"></i> Yenile</button></div>
 ${previous.length?`<div class="card turuncu"><strong>Geçmiş dönemden açık ödeme var</strong>${previous.map(d=>`<p><button data-period="${esc(d.id)}">${esc(d.id)} · ${para(d.p.kalan)} kalan</button></p>`).join('')}</div>`:''}
 <div class="card payment-overview ${cardColor}"><strong style="font-size:20px">${esc(oz.baslik)}</strong>${oz.secilen?.kalan>0?'<button class="primary" id="first"><i data-lucide="send" aria-hidden="true"></i> Ödeme Bildir</button>':''}${oz.ekler.map(r=>`<p>${esc(r.ad)}: <b>${statuses[r.durum]}</b></p>`).join('')}</div>
 ${ctx.ayKarti?ctx.ayKarti(v):''}

 <p class="muted">Ödeme bildirimi, muhasebe doğrulamasından sonra borcunuza işlenir. Eski açık aylar aşağıda korunur.</p>
 <div class="toolbar"><select id="filter"><option value="all">Tüm ödemeler</option><option value="open">Açık ödemeler</option><option value="paid">Ödenenler</option></select><select id="paymentSort"><option value="order-asc">Plan sırası · eskiden yeniye</option><option value="order-desc">Plan sırası · yeniden eskiye</option><option value="name-asc">Kalem · A–Z</option><option value="name-desc">Kalem · Z–A</option><option value="balance-desc">Kalan · büyükten küçüğe</option><option value="balance-asc">Kalan · küçükten büyüğe</option></select></div>
 <div id="rows">${p.satirlar.map((r,index)=>{const n=pending.find(n=>bildirimKalemi(n)===r.id);return `<div class="card payment ${r.gecikmis?'turuncu':r.durum==='odendi'?'yesil':''}" data-payment-id="${esc(r.id)}" data-order="${index}" data-name="${esc(r.ad)}" data-balance="${r.kalan}" data-open="${r.kalan>0}"><div><b>${esc(r.ad)}</b><small class="payment-badge">${r.durum==='pesinKapsar'&&r.pesindenOdenen>0&&r.pesindenOdenen>=r.anlasilan-0.01?'Peşinden ödendi':statuses[r.durum]}${r.gecikmis&&r.durum==='kismi'?' · gecikti':''}${r.vade?' · Son ödeme '+esc(r.vade):''}</small><small>Plan: ${para(r.beklenen)} · Ödenen: ${para(r.odenen)} · Kalan: ${para(r.kalan)}</small>${n?`<p class="status">Daha önce bildirimde bulundunuz · ${esc(bildirimDurumMetni(n))} <button type="button" data-existing="${esc(n.id)}" data-existing-row="${esc(r.id)}">Bildirimi gör</button></p>`:''}${r.record.hareketler?.length?`<details><summary>Ödeme hareketleri</summary>${sirala(r.record.hareketler,'tarih','desc').map(h=>`<p>${esc(h.tarih||'Eski kayıt · tarih belirtilmemiş')} · ${para(h.tutar)} · ${esc(h.tur==='iade'?'İade':h.tur==='duzeltme'?'Onay düzeltmesi':h.yontem||'Tahsilat')}</p>`).join('')}</details>`:''}</div>${r.kalan>0&&!n?`<button data-pay="${esc(r.id)}"><i data-lucide="send" aria-hidden="true"></i> Ödeme Bildir</button>`:''}</div>`;}).join('')||'<p>Ödeme planı henüz oluşturulmamış.</p>'}</div>
 ${ctx.kartTalepAc?`<section class="section card-request"><span class="payment-heading-icon"><i data-lucide="credit-card" aria-hidden="true"></i></span><div><h2>Kredi kartıyla ödemek istiyorum</h2><p>Talebinizi iletin; okul yönetimi ödeme işlemi için sizinle iletişime geçsin.</p><button type="button" id="requestCard"><i data-lucide="credit-card" aria-hidden="true"></i> Kredi kartıyla ödeme talep et</button></div></section>`:''}<section class="section payment-plan-link"><button type="button" id="viewPaymentPlan"><i data-lucide="file-spreadsheet" aria-hidden="true"></i> Ödeme planını görüntüle →</button><small>Ön ödeme, aylık ödemeler ve diğer ücretler · PDF indir / Yazdır</small></section><section class="section"><h2><i data-lucide="landmark" aria-hidden="true"></i> Ödeme hesabı</h2><p>${esc(ODEME_HESABI.banka)} · ${esc(ODEME_HESABI.hesapSahibi)}</p><p style="overflow-wrap:anywhere">${esc(ODEME_HESABI.iban)}</p><button id="ibanCopy">IBAN kopyala</button><small>Açıklamaya öğrencinin adını ve ödemenin ait olduğu ayı yazabilirsiniz.</small></section><section class="section"><h2><i data-lucide="history" aria-hidden="true"></i> Bildirim geçmişi</h2>${notes.sort((a,b)=>String(b.odemeTarihi||'').localeCompare(String(a.odemeTarihi||''))).map(n=>`<p>${esc(n.kalemAd||n.ayAd||bildirimKalemi(n))} · ${para(n.bildirilenTutar??n.tutar)} · ${esc(['onayli','onaylandi'].includes(n.durum)?'Onaylandı':['ret','reddedildi'].includes(n.durum)?'Reddedildi':n.durum==='kismi_iade'?'Kısmen iade edildi':n.durum==='iade_edildi'?'İade kaydedildi':n.durum==='geri_alindi'?'Onay geri alındı':'Kontrol ediliyor')}${n.tekrarBildirim?' · Tekrar bildirim':''}${n.dekontVar?` <button data-receipt="${esc(n.id)}">Dekont indir</button>`:''}</p>`).join('')||'<p>Bildirim bulunmuyor.</p>'}</section>`;
 if(ctx.kartTalepAc)root.querySelector('#requestCard').onclick=()=>ctx.kartTalepAc(selected,period);
 globalThis.window?.lucideYenile?.(root);
 root.querySelector('#viewPaymentPlan').onclick=()=>{const student=ctx.ogrenciler.find(o=>o.id===selected);odemePlaniAc(root,{plan:p,student:student?.ogrenciAdSoyad||student?.ad||selected,period});};
 root.querySelectorAll('[data-receipt]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{await dekontIndir(ctx,b.dataset.receipt);}catch(e){alert(e.message);}finally{b.disabled=false;}});
 root.querySelector('#ibanCopy').onclick=async e=>{try{await navigator.clipboard.writeText(ODEME_HESABI.iban);e.target.textContent='Kopyalandı';}catch(_){e.target.textContent='Kopyalanamadı; IBAN’ı seçerek kopyalayabilirsiniz.';}};
 if(fb.onSnapshot){const before=JSON.stringify(v);const unsubPeriod=fb.onSnapshot(fb.doc(db,'ogrenciler',selected,'donemler',period),newSnap=>{if(token!==request||!root.isConnected){root._financeUnsubscribe?.();return;}if(!newSnap.metadata?.fromCache && JSON.stringify(newSnap.exists()?newSnap.data():null)!==before){const b=root.querySelector('#refresh');if(b)b.textContent='Yeni ödeme durumu var · Yenile';}},()=>{const b=root.querySelector('#refresh');if(b)b.textContent='Canlı bağlantı kesildi · Yenile';});
 const noteKey=docs=>JSON.stringify(docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>a.id.localeCompare(b.id))),beforeNotes=noteKey(ns.docs);
 const unsubNotes=fb.onSnapshot(fb.query(fb.collection(db,'odemeBildirimleri'),fb.where('ogrenciId','==',selected),fb.where('veliEmail','==',ctx.email.toLowerCase())),snapshot=>{if(token!==request||!root.isConnected){unsubNotes();return;}if(!snapshot.metadata?.fromCache && noteKey(snapshot.docs)!==beforeNotes){const b=root.querySelector('#refresh');if(b)b.textContent='Yeni bildirim durumu var · Yenile';}},()=>{const b=root.querySelector('#refresh');if(b)b.textContent='Bildirim bağlantısı kesildi · Yenile';});
 root._financeUnsubscribe=()=>{unsubPeriod();unsubNotes();};}
 root.querySelector('#child').value=selected;root.querySelector('#period').value=period;
 root.querySelector('#child').onchange=e=>{selected=e.target.value;load();};root.querySelector('#period').onchange=e=>{period=e.target.value;load();};root.querySelector('#refresh').onclick=load;root.querySelectorAll('[data-period]').forEach(b=>b.onclick=()=>{period=b.dataset.period;load();});root.querySelector('#filter').onchange=e=>root.querySelectorAll('[data-open]').forEach(el=>el.hidden=e.target.value==='open'?el.dataset.open!=='true':e.target.value==='paid'?el.dataset.open==='true':false);
 root.querySelector('#paymentSort').onchange=e=>{const [key,dir]=e.target.value.split('-'),rows=[...root.querySelectorAll('#rows [data-order]')].map(el=>({el,order:Number(el.dataset.order),balance:Number(el.dataset.balance),name:el.dataset.name}));for(const r of sirala(rows,key,dir))root.querySelector('#rows').append(r.el);};
 root.querySelectorAll('[data-pay]').forEach(b=>b.onclick=()=>pay(p.satirlar.find(r=>r.id===b.dataset.pay)));
 root.querySelectorAll('[data-existing]').forEach(b=>b.onclick=()=>oncekiBildirimAc(currentNotes.find(n=>n.id===b.dataset.existing),p.satirlar.find(r=>r.id===b.dataset.existingRow)));

 if(hedef){
  const {kalem,test}=hedef;hedef=null;
  const target=[...root.querySelectorAll('[data-pay], [data-existing-row]')].find(b=>(b.dataset.pay||b.dataset.existingRow)===kalem);
  if(test){
   const status=root.ownerDocument.createElement('p');status.setAttribute('role','status');
   status.textContent='Muhasebe bildirimi testi. Herhangi bir ödeme bildirimi kaydedilmedi.';
   root.prepend(status);
   const paymentRow=[...root.querySelectorAll('[data-payment-id]')].find(el=>el.dataset.paymentId===kalem);
   if(paymentRow){
    paymentRow.style.outline='2px solid #28533e';
    paymentRow.scrollIntoView?.({block:'center'});
   }
  }else if(target)target.click();
  else root.querySelector('#rows')?.scrollIntoView?.({block:'start'});
 }
 const first=root.querySelector('#first');if(first)first.onclick=()=>{const row=root.querySelector(`[data-pay="${oz.secilen.id}"]`),existing=root.querySelector(`[data-existing-row="${oz.secilen.id}"]`);if(row)row.click();else if(existing)existing.click();else root.querySelector('#rows').scrollIntoView();};
 }catch(e){if(token!==request)return;root.innerHTML=`<div class="error">Ödeme bilgileri okunamadı. Borç durumu gösterilemiyor.<p>${esc(e.message)}</p><button id="retry">Yeniden dene</button></div>`;root.querySelector('#retry').onclick=load;}}
 function oncekiBildirimAc(n,r){
  if(!n||!r)return;
  const d=document.createElement('dialog');d.className='payment-notice-dialog';
  d.innerHTML=`<h2>Daha önce bildirimde bulundunuz</h2><div class="card"><b>${esc(n.kalemAd||n.ayAd||bildirimKalemi(n)||r.ad)}</b><p>${para(n.bildirilenTutar??n.tutar)} · ${esc(n.odemeTarihi||'Tarih belirtilmemiş')}</p><p>Durum: <b>${esc(bildirimDurumMetni(n))}</b></p></div><p>Bilgiler doğruysa aynı ödemeyi yeniden bildirmenize gerek yok.</p><p class="muted">Bir yanlışlık olduğunu düşünüyorsanız veya aynı kalem için gerçekten ayrı bir ödeme yaptıysanız yeniden bildirim gönderebilirsiniz. Yeni kayıt, önceki bildirimi silmez; muhasebe iki kaydı birlikte görür.</p><div class="toolbar"><button type="button" class="primary" data-close>Tamam</button><button type="button" data-repeat>Bir yanlışlık var / yeniden bildir</button></div>`;
  root.append(d);d.showModal();d.querySelector('[data-close]').onclick=()=>d.close();d.querySelector('[data-repeat]').onclick=()=>{d.close();pay(r,{tekrar:true,oncekiBildirimId:n.id});};d.onclose=()=>d.remove();
 }
 function pay(r,opts={}){
  let tekrarOnayli=!!opts.tekrar,oncekiBildirimId=opts.oncekiBildirimId||'';
  const d=document.createElement('dialog');d.className="payment-notice-dialog";
  d.innerHTML=`<h2>${esc(r.ad)} · Ödeme Bildir</h2><p>Kalan: ${para(r.kalan)}</p><p class="muted">Bu formu ödemenizi yaptıktan sonra doldurun. Kredi kartıyla ödeme yapmak için sayfadaki talep butonunu kullanın.</p><form>
  <div class="card turuncu" data-duplicate ${tekrarOnayli?'':'hidden'}><b>${tekrarOnayli?'Tekrar bildirim':'Bu ödeme için daha önce bildirimde bulundunuz.'}</b><p data-duplicate-text>${tekrarOnayli?'Yeni kayıt önceki bildirimin yerine geçmez; muhasebe iki kaydı birlikte görecek.':'Bilgiler doğruysa yeniden göndermenize gerek yok.'}</p><button type="button" data-repeat-confirm ${tekrarOnayli?'hidden':''}>Bir yanlışlık olduğunu düşünüyorsanız tekrar bildirimde bulunun</button></div>
  <label>Ödediğiniz tutar<input name="amount" type="number" step="0.01" min="0.01" max="${r.kalan}" value="${r.kalan}" required></label><label>Ödeme tarihi<input name="date" type="date" max="${bugun()}" value="${bugun()}" required></label><label>Yöntem<select name="method"><option value="havale">Havale / EFT</option><option value="nakit">Nakit</option><option value="kart">Kredi / banka kartı (ödeme yapıldı)</option></select></label><label>Dekont (isteğe bağlı)<input name="receipt" type="file" accept="application/pdf,image/jpeg,image/png"><small>PDF, JPG veya PNG · en fazla 2 MB · yalnız siz ve yetkili muhasebe/yönetim erişir.</small></label><label>Not<input name="note" maxlength="1000"></label>
  <label data-repeat-reason ${tekrarOnayli?'':'hidden'}>Neden tekrar bildiriyorsunuz?<select name="repeatReason"><option value="">Seçin…</option><option value="onceki_bildirimde_hata">Önceki bildirimde bir yanlışlık olduğunu düşünüyorum</option><option value="ayri_odeme">Aynı kalem için ayrı / yeni bir ödeme yaptım</option><option value="diger">Diğer</option></select></label>
  <p class="error" hidden></p><div class="toolbar"><button type="submit" class="primary">${tekrarOnayli?'Tekrar bildir':'Bildirimi gönder'}</button><button type="button" id="cancel">Vazgeç</button></div></form>`;
  root.append(d);d.showModal();d.querySelector('#cancel').onclick=()=>d.close();d.onclose=()=>d.remove();const ref=fb.doc(fb.collection(db,'odemeBildirimleri'));
  const repeatButton=d.querySelector('[data-repeat-confirm]');if(repeatButton)repeatButton.onclick=()=>{tekrarOnayli=true;const box=d.querySelector('[data-duplicate]'),reason=d.querySelector('[data-repeat-reason]'),submit=d.querySelector('button[type="submit"]');box.hidden=false;repeatButton.hidden=true;reason.hidden=false;submit.disabled=false;submit.textContent='Tekrar bildir';};
  d.querySelector('form').onsubmit=async e=>{
   e.preventDefault();const f=new FormData(e.target),amount=Number(f.get('amount'));if(!Number.isFinite(amount)||amount<=0||amount>r.kalan)return;
   const kalemTipi=r.id.startsWith('diger-')||r.id==='__onOdeme'||r.id==='__pesin'?r.id:'aidat-'+r.id;
   const candidate={ogrenciId:selected,donem:period,kalemTipi,ayKod:r.id,bildirilenTutar:amount,tutar:amount,odemeTarihi:String(f.get('date')||'')};
   const reason=String(f.get('repeatReason')||'');
   if(tekrarOnayli&&!reason){const x=d.querySelector('.error');x.hidden=false;x.textContent='Tekrar bildirim nedenini seçin.';return;}
   d.querySelectorAll('button').forEach(b=>b.disabled=true);
   try{
    const latestSnap=await fb.getDocs(fb.query(fb.collection(db,'odemeBildirimleri'),fb.where('ogrenciId','==',selected),fb.where('veliEmail','==',ctx.email.toLowerCase())));
    const latest=latestSnap.docs.map(x=>({id:x.id,...x.data()})).filter(x=>x.donem===period);
    const duplicate=mukerrerOdemeBildirimiBul(latest,candidate);
    if(duplicate&&!tekrarOnayli){
      oncekiBildirimId=duplicate.id;const box=d.querySelector('[data-duplicate]'),txt=d.querySelector('[data-duplicate-text]'),repeat=d.querySelector('[data-repeat-confirm]');
      box.hidden=false;txt.textContent=`${para(duplicate.bildirilenTutar??duplicate.tutar)} · ${duplicate.odemeTarihi||'Tarih belirtilmemiş'} · ${bildirimDurumMetni(duplicate)}. Bilgiler doğruysa yeniden göndermenize gerek yok.`;repeat.hidden=false;d.querySelector('button[type="submit"]').disabled=true;d.querySelector('#cancel').disabled=false;return;
    }
    const o=ctx.ogrenciler.find(o=>o.id===selected),file=f.get('receipt'),receipt=file?.size?await dekontHazirla(file):null;
    const data={ogrenciId:selected,ogrenciAd:o.ogrenciAdSoyad||o.ad||'',sinif:o.sinif||'',donem:period,kalemTipi,kalemAd:r.ad,ayKod:r.id,tutar:amount,bildirilenTutar:amount,odemeTarihi:f.get('date'),odemeYontemi:f.get('method'),not:f.get('note'),durum:'bekliyor',veliEmail:ctx.email.toLowerCase(),olusturuldu:fb.serverTimestamp(),...(tekrarOnayli?{tekrarBildirim:true,oncekiBildirimId:oncekiBildirimId||duplicate?.id||'',tekrarNedeni:reason,tekrarOnayi:'veli_acik_onay'}:{})};
    await dekontluBildirim({fb,db,ref,receipt,data});d.close();await load();
   }catch(err){const x=d.querySelector('.error');x.hidden=false;x.textContent='Bildirim gönderilemedi: '+err.message;d.querySelectorAll('button').forEach(b=>b.disabled=false);}
  };
 }
 await load();
}

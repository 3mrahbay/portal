// Uses the same school-management messaging thread as Portal and ZEKY.
// Never overwrites a thread whose absence could not be verified.
const mail=v=>String(v||'').trim().toLowerCase();
const label=(v,fallback)=>{const s=String(v||'').trim();return s&&!s.includes('@')?s.slice(0,100):fallback;};
export const clubReportThreadId=(a,b)=>[mail(a),mail(b)].sort().join('__').replace(/[^a-z0-9_@.\-]/g,'_');
export function createPortalReport(fb,db,auth,store){
 return async value=>{
  const user=auth.currentUser,email=mail(user?.email),text=String(value||'').trim().slice(0,2000);
  const active=()=>auth.currentUser===user&&!!email;
  const check=()=>{if(!active())throw Error('Oturum değişti. Yeniden giriş yapın.');};
  check();
  const access=await store.identity();check();
  if(!access.read||access.staff||access.uid!==user.uid||!text)throw Error('İçerik bildirimi için geçerli veli hesabı gerekir.');
  const directory=await fb.getDocFromServer(fb.doc(db,'ayarlar','mesajRehberi'));check();
  const manager=(directory.data()?.yonetim||[]).find(x=>mail(x?.email)&&x.rol==='kurucu_mudur');
  const recipient=mail(manager?.email);
  if(!recipient||recipient===email||recipient.includes('/'))throw Error('Okul yönetimi alıcısı bulunamadı. Lütfen okul yönetimiyle iletişime geçin.');
  const id=clubReportThreadId(email,recipient),ref=fb.doc(db,'mesajlar',id);
  let snap;
  try{snap=await fb.getDocFromServer(ref);}catch(e){
   if(e.code==='permission-denied')throw Error('Okul yönetimiyle Mesajlar bölümünden bir sohbet başlatıp tekrar deneyin. Bildirim henüz gönderilmedi.');
   throw e;
  }
  check();
  if(!snap.exists()){
   // Existing messaging contract, but create only when an actual absent snapshot can be read.
   const parent=await fb.getDocFromServer(fb.doc(db,'veliler',email));check();
   const childId=parent.data()?.ogrenciIds?.[0];
   let child={};
   if(typeof childId==='string'&&childId&&!childId.includes('/')){
    try{child=(await fb.getDocFromServer(fb.doc(db,'ogrenciler',childId))).data()||{};}catch{}
   }
   check();
   await fb.runTransaction(db,async tx=>{
    const old=await tx.get(ref);check();if(old.exists())return;
    tx.set(ref,{katilimcilar:[recipient,email],katilimciBilgi:{[recipient]:{ad:label(manager.ad,'Okul Yönetimi'),rol:'kurucu_mudur',tip:'personel'},[email]:{ad:label(access.name,'Veli'),rol:'veli',tip:'veli'}},ccGozetimciler:[recipient],ogrenciId:typeof childId==='string'?childId:'',ogrenciAd:label(child.ogrenciAdSoyad||child.adSoyad,''),ogrenciSinif:String(child.sinif||'').slice(0,100),sonMesaj:'',sonMesajTarihi:fb.serverTimestamp(),sonMesajGonderen:'',okunmamis:{[recipient]:0,[email]:0},olusturuldu:fb.serverTimestamp()});
   });
   check();snap=await fb.getDocFromServer(ref);check();
  }
  const thread=snap.data(),participants=thread?.katilimcilar||[],info=thread?.katilimciBilgi||{};
  if(!snap.exists()||participants.length!==2||!participants.includes(email)||!participants.includes(recipient)||info[email]?.rol!=='veli'||info[recipient]?.rol!=='kurucu_mudur')throw Error('Yönetim sohbeti doğrulanamadı. Bildirim gönderilmedi.');
  const preview='Kitap Kulübü içerik bildirimi';
  const batch=fb.writeBatch(db);
  batch.set(fb.doc(fb.collection(db,'mesajlar',id,'messages')),{gonderen:email,metin:text,tarih:fb.serverTimestamp(),okuyanlar:{[email]:fb.serverTimestamp()}});
  batch.update(ref,'sonMesaj',preview,'sonMesajTarihi',fb.serverTimestamp(),'sonMesajGonderen',email,new fb.FieldPath('okunmamis',recipient),fb.increment(1));
  check();await batch.commit();
  // The message has been stored; notification delivery is best effort and never changes this result.
  if(active())try{
   await fb.addDoc(fb.collection(db,'bildirimler'),{aliciEmail:recipient,tip:'mesaj',baslik:'Kitap Kulübü içerik bildirimi',metin:'Yeni bir içerik bildirimi var.',hedefSayfa:'sohbet.html?thread='+encodeURIComponent(id),kaynakId:id,okundu:false,olusturuldu:new Date().toISOString()});
  }catch(e){console.warn('Kitap Kulübü bildirim kaydı',e?.code||'error');}
  return id;
 };
}

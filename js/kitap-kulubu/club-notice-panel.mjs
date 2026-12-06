
import {clubTarget,renderClubNotices} from './notices.mjs';
export function createClubNoticeStore(fb,db,auth){
 const account=uid=>{const u=auth.currentUser,email=String(u?.email||'').trim().toLowerCase();if(!uid||u?.uid!==uid||!email)throw Error('Bildirim oturumu doğrulanamadı.');return email;};
 return {
  listen(uid,next,error){const email=account(uid);return fb.onSnapshot(fb.query(fb.collection(db,'bildirimler'),fb.where('aliciEmail','==',email)),snap=>{
   if(auth.currentUser?.uid===uid)next(snap.docs.map(d=>({...d.data(),id:d.id})).filter(r=>r.aliciEmail===email&&clubTarget(r)));
  },error);},
  async markRead(uid,record){const email=account(uid);if(record.aliciEmail!==email||!clubTarget(record)||typeof record.id!=='string'||!record.id||record.id.includes('/'))throw Error('Bildirim doğrulanamadı.');await fb.updateDoc(fb.doc(db,'bildirimler',record.id),{okundu:true});account(uid);}
 };
}
export function mountClubNoticePanel(panel,api,uid,active){
 let alive=true;const valid=()=>alive&&active(),state=panel.querySelector('[data-notice-state]'),list=panel.querySelector('[data-notice-list]');
 state.textContent='Bildirimler yükleniyor…';let stop=()=>{};
 const fail=()=>{if(valid()){list.replaceChildren();list.hidden=true;state.textContent='Bildirimler yüklenemedi. Menüden tekrar deneyin.';}};
 try{stop=api.listen(uid,records=>{
  if(!valid())return;state.textContent=records.length?'':'Henüz kitap kulübü bildiriminiz yok.';
  renderClubNotices(list,records,{isActive:valid,open:async(record,target)=>{
   if(!valid()||target!==clubTarget(record))return;
   try{await api.markRead(uid,record);}catch{if(valid())state.textContent='Okundu bilgisi kaydedilemedi.';}
   if(valid())panel.ownerDocument.defaultView.location.href=target;
  }});
 },fail);}catch{fail();}
 return ()=>{alive=false;stop();list.replaceChildren();list.hidden=true;state.textContent='';};
}

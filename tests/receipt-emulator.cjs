// Local emulator only: FINANCE_RULES_FILE and FIRESTORE_EMULATOR_HOST required.
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const fb=require('firebase/firestore');
const fs=require('node:fs');
const assert=require('node:assert/strict');
(async()=>{
 const endpoint=process.env.FIRESTORE_EMULATOR_HOST||'';
 if(!/^127\.0\.0\.1:\d+$/.test(endpoint)||!process.env.FINANCE_RULES_FILE)throw Error('Local emulator and candidate rules required.');
 const {dekontHazirla,dekontluBildirim,dekontOku}=await import('../js/finans/receipts.js');
 const [host,port]=endpoint.split(':');
 const env=await initializeTestEnvironment({projectId:'demo-finance-review',firestore:{host,port:Number(port),rules:fs.readFileSync(process.env.FINANCE_RULES_FILE,'utf8')}});
 let checks=0;
 const ok=async p=>{await assertSucceeds(p);checks++;},no=async p=>{await assertFails(p);checks++;};
 const db=name=>env.authenticatedContext(name,{email:name+'@example.test'}).firestore();
 const ref=(db,id)=>fb.doc(db,'odemeBildirimleri',id);
 const period=db=>fb.doc(db,'ogrenciler','child','donemler','2026-2027');
 const data={ogrenciId:'child',veliEmail:'veli@example.test',donem:'2026-2027',kalemTipi:'aidat-2026-09',tutar:400,bildirilenTutar:400,odemeTarihi:'2026-09-20',odemeYontemi:'havale',durum:'bekliyor'};
 try{
 await env.clearFirestore();
 await env.withSecurityRulesDisabled(async c=>{
 const d=c.firestore();
 for(const role of ['muhasebe','mudur','ogretmen','danisma','pdr'])await fb.setDoc(fb.doc(d,'personeller',role+'@example.test'),{rol:role,durum:'aktif'});
 await fb.setDoc(fb.doc(d,'veliler','veli@example.test'),{onaylandi:true,ogrenciIds:['child']});
 await fb.setDoc(fb.doc(d,'veliler','other@example.test'),{onaylandi:true,ogrenciIds:['otherChild']});
 await fb.setDoc(fb.doc(d,'ogrenciler','child'),{ogrenciAdSoyad:'Test Öğrenci'});
 await fb.setDoc(period(d),{aidatAyarlari:{baslangicAyi:'2026-09',taksitSayisi:2,aylikAidat:1000},aylikOdemeler:{}});
 });
 const parent=db('veli'),other=db('other');
 await ok(fb.setDoc(ref(parent,'plain'),data));
 await ok(fb.getDocs(fb.query(fb.collection(parent,'odemeBildirimleri'),fb.where('ogrenciId','==','child'),fb.where('veliEmail','==',data.veliEmail))));
 const send=async (d,id,receipt,patch={})=>dekontluBildirim({fb,db:d,ref:ref(d,id),data:{...data,...patch},receipt});
 for(const size of [400,2097152]){
   const id='receipt'+size;
   const receipt=await dekontHazirla(new File(['%PDF-',new Uint8Array(size-5)],'test.pdf'));
   if(process.env.BASELINE==='1'){
     await no(send(parent,id,receipt));
     assert.equal((await fb.getDoc(ref(db('muhasebe'),id))).exists(),false);
     continue;
   }
   await ok(send(parent,id,receipt));
   for(const d of [parent,db('muhasebe')])await ok(dekontOku({db:d,fb,id}));
   for(const d of [other,db('ogretmen'),env.unauthenticatedContext().firestore()]){
     await no(fb.getDoc(fb.doc(d,'odemeDekontlari',id)));
     await no(fb.getDoc(fb.doc(d,'odemeDekontlari',id,'parcalar','0')));
   }
   await no(send(other,'forged',receipt,{veliEmail:'other@example.test'}));
   await no(fb.updateDoc(fb.doc(parent,'odemeDekontlari',id),{ad:'changed'}));
 }
 console.log('Passed',checks);
 }finally{await env.cleanup();}
})().catch(e=>{console.error(e);process.exitCode=1;});

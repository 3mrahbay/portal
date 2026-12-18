import {candidates,engeller} from './core.js?v=251';
import {odemePlani} from '../core.js?v=291';
export const DRAFT_COLLECTION='faturaHazirlik';
export const hashText=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),b=>b.toString(16).padStart(2,'0')).join('');
export const draftFingerprint=d=>JSON.stringify([d.source,d.amountMinor,d.date,d.item,d.recipient,d.blockers]);
// Alıcı varsayılan olarak öğrencidir. Veli ya da şirket (şahıs, limited, anonim)
// yalnızca muhasebe tarafından taslakta açıkça seçilirse kullanılır; otomatik veli
// geçişi yoktur. Şirketin unvanı ve e-Fatura/e-Arşiv türü İşbaşı'nda VKN/TCKN ile gelir.
export const ALICI_TURLERI={student:'Öğrenci',parent:'Veli',company:'Şirket'};
export function aliciHatasi(a){
 if(!a||a.type==='student')return '';
 if(a.type==='parent')return /^[1-9]\d{10}$/.test(a.taxId)&&a.name.trim().length>2?'':'Velinin adı soyadı ve T.C. kimlik numarası girilmeli';
 if(a.type==='company')return /^\d{10}$|^[1-9]\d{10}$/.test(a.taxId)?'':'Şirketin vergi numarası (10 hane) veya T.C. kimlik numarası (11 hane) girilmeli';
 return 'Fatura alıcısı geçersiz';
}
export function draftIssues(d,p){
 const issues=[...engeller(d)];const r=d.recipient;const alici=p.recipient?.type||'student';
 if(alici==='student'&&(r?.kind!=='student'||r.studentId!==d.source.ogrenciId||!r.name?.trim()||!/^\S+\s+\S/.test(r.name)||!/^[1-9]\d{10}$/.test(r.tckn)||r.conflict))issues.push('Öğrencinin adı ve T.C. kimliği tamamlanmalı');
 if(aliciHatasi(p.recipient))issues.push(aliciHatasi(p.recipient));
 if(p.requirement==='review')issues.push('Fatura gerekliliği belirlenmeli');
 if(p.requirement==='excluded'&&!p.reason.trim())issues.push('İstisna gerekçesi gerekli');
 if(p.requirement==='required'&&(!p.servicePeriod||!p.productCode||p.taxRateBps===null||!p.taxApproved))issues.push('Hizmet dönemi, hizmet kodu ve vergi kontrolü tamamlanmalı');
 return issues;
}
export function draftDecision(p){
 const allowed=['requirement','reason','servicePeriod','productCode','taxRateBps','taxApproved','reviewed','recipient','note','itemName','paymentDate','amountMinor','correction'];
 if(Object.keys(p).some(k=>!allowed.includes(k)))throw Error('Alıcı, fatura numarası veya gönderim bilgisi değiştirilemez.');
 if(!['review','required','excluded'].includes(p.requirement)||typeof p.taxApproved!=='boolean'||typeof p.reviewed!=='boolean')throw Error('Geçersiz taslak kararı.');
 for(const [k,n] of [['reason',500],['servicePeriod',40],['productCode',80]])if(typeof p[k]!=='string'||p[k].length>n)throw Error('Alan uzunluğu veya türü geçersiz.');
 if(p.taxRateBps!==null&&(!Number.isInteger(p.taxRateBps)||p.taxRateBps<0||p.taxRateBps>10000))throw Error('KDV oranı geçersiz.');
 if(p.requirement==='excluded'&&!p.reason.trim())throw Error('İstisna gerekçesi gerekli.');
 if('note' in p&&(typeof p.note!=='string'||p.note.length>500))throw Error('Açıklama en fazla 500 karakter olabilir.');
 if('itemName' in p&&(typeof p.itemName!=='string'||!p.itemName.trim()||p.itemName.length>120))throw Error('Hizmet yazısı 1–120 karakter olmalı.');
 if('paymentDate' in p&&(typeof p.paymentDate!=='string'||!/^20\d{2}-[01]\d-[0-3]\d$/.test(p.paymentDate)))throw Error('Tahsilat tarihi geçersiz.');
 if('amountMinor' in p&&(!Number.isSafeInteger(p.amountMinor)||p.amountMinor<=0||p.amountMinor>100000000000))throw Error('Tahsilat tutarı geçersiz.');
 if('correction' in p){const c=p.correction;
  if(!c||typeof c!=='object'||Object.keys(c).sort().join()!=='note,type,wrongNo'||!['cancel','return'].includes(c.type)||typeof c.wrongNo!=='string'||!c.wrongNo.trim()||c.wrongNo.length>60||typeof c.note!=='string'||c.note.length>300)throw Error('Yanlış fatura düzeltmesi için fatura numarası ve iptal/iade seçimi gerekli.');}
 if('recipient' in p){const a=p.recipient;
  if(!a||typeof a!=='object'||Object.keys(a).sort().join()!=='name,taxId,type'||!(a.type in ALICI_TURLERI)||typeof a.name!=='string'||a.name.length>200||typeof a.taxId!=='string'||a.taxId.length>11)throw Error('Fatura alıcısı geçersiz.');
  if(a.type!=='student'&&!/^\d{10,11}$/.test(a.taxId))throw Error(aliciHatasi(a)||'Vergi no / T.C. kimlik no geçersiz.');
  if(a.type==='parent'&&aliciHatasi(a))throw Error(aliciHatasi(a));}
 return {...p};
}
// Legacy summaries retain one stable draft per student/period/item; no payment writes.
export function draftSources(moves){return moves.map(m=>({...m,hareketId:!m.hareketId?'legacy-summary':m.hareketId==='devir'?'legacy-carry':m.hareketId}));}
export function sourceMovements(plan,source){return plan.satirlar.flatMap(r=>{
 let moves=r.record.hareketler||[];
 if(!moves.length&&r.odenen>0)moves=[{tutar:r.odenen,tarih:r.record.odemeTarihi||'',yontem:r.record.odemeYontemi||r.record.yontem||'',eskiKayit:true}];
 return moves.map(m=>({...m,ogrenciId:source.ogrenciId,donem:source.donem,kalemId:r.id,hareketId:m.id||'',kalem:r.ad}));
});}
export function taxBreakdown(gross,rate){
 if(!Number.isSafeInteger(gross)||gross<0||!Number.isInteger(rate)||rate<0||rate>10000)throw Error('Geçersiz tutar veya KDV oranı.');
 const net=Number((BigInt(gross)*10000n+BigInt(10000+rate)/2n)/BigInt(10000+rate));
 return {net,tax:gross-net,gross};
}
export async function draftRows(data,saved=[]){
 const map=new Map(saved.map(d=>[d.id,d]));
 const rows=await Promise.all(candidates({...data,gelirler:draftSources(data.gelirler||[])}).map(async d=>{
 const id=await hashText(d.key),fingerprint=await hashText(draftFingerprint(d)),s=map.get(id);
 const decision=s?.decision||{requirement:'review',reason:'',servicePeriod:'',productCode:'',taxRateBps:null,taxApproved:false,reviewed:false};
 const stale=!!s&&s.fingerprint!==fingerprint;
 return {...d,id,fingerprint,saved:s,decision,version:s?.version||0,stale,status:stale?'source_changed':decision.reviewed?'reviewed':s?'draft':'candidate',reason:stale?'Öğrenci veya tahsilat bilgisi değişti; yeniden kontrol edin':decision.requirement==='excluded'?'Gerekçeli istisna · '+decision.reason:engeller(d).join(' · ')||undefined};
 }));
 // Retain saved drafts whose source is no longer present; never silently lose them.
 const ids=new Set(rows.map(r=>r.id));
 // Eski kayıt harekete dönüştürüldüyse, karar içermeyen eski taslak (legacy-summary) gizlenir;
 // aynı ay için artık tekil hareketli yeni taslak vardır. İstisna/eşleştirme kararı varsa korunur.
 const donustu=s=>s.source?.hareketId==='legacy-summary'&&['review','required'].includes(s.decision?.requirement)&&!s.decision?.reason&&rows.some(r=>r.source.ogrenciId===s.source.ogrenciId&&r.source.donem===s.source.donem&&r.source.kalemId===s.source.kalemId&&!['legacy-summary','legacy-carry'].includes(r.source.hareketId));
 for(const s of saved.filter(s=>!ids.has(s.id)&&!donustu(s)))rows.push({id:s.id,key:s.sourceKey,source:s.source,name:'Kaynağı bulunamayan öğrenci',item:'Kaynak tahsilat bu dönem listesinde yok',amountMinor:0,date:'',recipient:null,blockers:['Güncel kaynak bulunamadı'],decision:s.decision,saved:s,version:s.version,stale:true,status:'source_changed',reason:'Kayıt korunuyor; öğrenci/tahsilat kaynağı tekrar doğrulanmalı',unavailable:true});
 return rows;
}
export async function readDrafts({fb,db,donem}){
 const snap=await fb.getDocs(fb.query(fb.collection(db,DRAFT_COLLECTION),fb.where('donem','==',donem)));
 return snap.docs.map(d=>({...d.data(),id:d.id}));
}
export async function saveDraft(ctx,d,patch){
 const {fb,db}=ctx,p=draftDecision(patch);
 if(d.unavailable||!d.source.hareketId||d.source.hareketId==='devir')throw Error('Tekil kaynak hareketi olmadan taslak kaydedilemez.');
 if(p.reviewed&&draftIssues(d,p).length)throw Error(draftIssues(d,p).join(' · '));
 const ref=fb.doc(db,DRAFT_COLLECTION,d.id);
 return fb.runTransaction(db,async tx=>{
 const [old,student,period,accounting]=await Promise.all([tx.get(ref),tx.get(fb.doc(db,'ogrenciler',d.source.ogrenciId)),tx.get(fb.doc(db,'ogrenciler',d.source.ogrenciId,'donemler',d.source.donem)),fb.getDocs(fb.query(fb.collection(db,'odemeler'),fb.where('tur','==','banka_mutabakati')))]);
 const prev=old.exists()?old.data():null;
 if((prev?.version||0)!==d.version)throw Error('Taslak başka bir kullanıcı tarafından değiştirildi. Listeyi yenileyin.');
 if(!student.exists()||!period.exists())throw Error('Öğrenci veya dönem kaydı bulunamadı.');
 const o=student.data(),v=period.data(),plan=odemePlani(v);
 const movements=draftSources(sourceMovements(plan,d.source));
 const currentRows=candidates({gelirler:movements,ogrenciler:[{id:d.source.ogrenciId,ogrenciKimlik:{adSoyad:o.ogrenciAdSoyad||o.ad||'',tcKimlik:o.tcKimlik||''},veri:v,plan}],mutabakatlar:accounting.docs.map(x=>x.data())}).filter(x=>x.key===d.key);
 if(currentRows.length!==1)throw Error('Kaynak tahsilat tekil değil; mutabakat gerekli.');
 const current=currentRows[0];
 if(!current||await hashText(draftFingerprint(current))!==d.fingerprint)throw Error('Öğrenci veya tahsilat değişti. Listeyi yenileyip yeniden kontrol edin.');
 if(p.reviewed&&draftIssues(current,p).length)throw Error(draftIssues(current,p).join(' · '));
 const actor=ctx.uid;if(!actor)throw Error('Oturum kimliği doğrulanamadı.');
 const version=d.version+1,stamp=fb.serverTimestamp();
 const row={schemaVersion:1,donem:d.source.donem,source:d.source,sourceKey:d.key,recipientKind:'student',fingerprint:d.fingerprint,decision:p,version,createdBy:prev?.createdBy||actor,createdAt:prev?.createdAt||stamp,updatedBy:actor,updatedAt:stamp};
 tx.set(ref,row);
 tx.set(fb.doc(db,DRAFT_COLLECTION,d.id,'history',String(version)),{version,actor,at:stamp,decision:p,fingerprint:d.fingerprint});
 return version;
 });
}

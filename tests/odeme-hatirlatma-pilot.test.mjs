import test from 'node:test';
import assert from 'node:assert/strict';
import { odemeHatirlatmaTesti } from '../js/finans/payment-actions.js';
import { odemeHatirlatmaHedefi, odemeHatirlatmaPenceresi } from '../js/finans/reminder-popup.mjs';
const donem='2026-2027';
const sample={aidatAyarlari:{baslangicAyi:'2026-12',taksitSayisi:1,aylikAidat:50},anne:{eposta:'other@example.test'},baba:{eposta:'eposta@bircicekkoleji.com'}};
function setup(){
 const sent=[];
 const doc=(_, ...path)=>path;
 const fb={doc,collection:doc,where:()=>null,query:path=>path,
   getDoc:async()=>({exists:()=>true,data:()=>({})}),
   getDocs:async path=>({docs:path.at(-1)==='donemler'?[{id:donem,data:()=>sample}]:[]})};
 return {sent,ctx:{fb,db:{},email:'operator@example.test',rol:'muhasebe',
  brevoMail:async mail=>{sent.push(mail);return {success:true};},
  odemeHatirlatmaBildirim:async (recipients,notice)=>{sent.push({recipients,notice});return {ok:true,push:{ok:true}};}
 }};
}
test('only the named registered recipient receives a synthetic test',async()=>{
 const {sent,ctx}=setup();
 const result=await odemeHatirlatmaTesti(ctx,{ogrenciId:'student',donem,email:' EPOSTA@bircicekkoleji.com '},true);
 assert.deepEqual(result,{portal:true,push:true,eposta:true});
 const mail=sent.find(x=>x.to), {recipients,notice}=sent.find(x=>x.notice);
 assert.deepEqual(recipients,['eposta@bircicekkoleji.com']);assert.equal(mail.to,'eposta@bircicekkoleji.com');
 assert.match(mail.senderName,/Muhasebe/);assert.match(mail.subject,/\[TEST\]/);
 assert.equal(notice.tip,'odeme_hatirlatma');
 assert.match(notice.metin,/Aralık 2026 · test ayı/);assert.doesNotMatch(notice.metin,/50/);
 assert.match(mail.htmlContent,/zeky-hesap\.webp/);
 const target=odemeHatirlatmaHedefi(notice.hedefSayfa);
 assert.equal(target.kalem,'2026-12');assert.equal(target.test,true);
});
test('blocks unregistered addresses, missing authorization and duplicate route keys',async()=>{
 const {sent,ctx}=setup(), params={ogrenciId:'student',donem,email:'outside@example.test'};
 await assert.rejects(odemeHatirlatmaTesti(ctx,params,true),/yalnız demo/);
 await assert.rejects(odemeHatirlatmaTesti(ctx,{...params,email:'other@example.test'},true),/yalnız demo/);
 await assert.rejects(odemeHatirlatmaTesti({...ctx,rol:'veli'},params,true),/yetkisi/);
 await assert.rejects(odemeHatirlatmaTesti(ctx,params,false),/onaylayın/);
 assert.deepEqual(sent,[]);
 assert.equal(odemeHatirlatmaHedefi('https://other.test/veli-odeme.html?ogrenci=student&donem=2026-2027&kalem=2026-12'),null);
 assert.equal(odemeHatirlatmaHedefi('veli-odeme.html?ogrenci=student&donem=2026-2027&kalem=2026-12&kalem=2026-11'),null);
});
test('separate channel failures are reported',async()=>{
 const {ctx}=setup();
 ctx.brevoMail=async()=>{throw Error('test');};
 assert.deepEqual(await odemeHatirlatmaTesti(ctx,{ogrenciId:'student',donem,email:'eposta@bircicekkoleji.com'},true),
   {portal:true,push:true,eposta:false});
});
test('popup shows only the active recipient and the button opens the matching payment',()=>{
 const opened=[], nodes=[];
 function element(tag){
  let onClose;
  return {tag, children:[], style:{}, append(...children){this.children.push(...children);}, setAttribute(){},
   addEventListener(name,callback){if(name==='close')onClose=callback;},
   showModal(){this.visible=true;}, close(){this.visible=false;onClose?.();}, remove(){}};
 }
 const doc={visibilityState:'visible',body:{append(node){nodes.push(node);}},createElement:element};
 const popup=odemeHatirlatmaPenceresi({account:'eposta@bircicekkoleji.com',doc,onOpen:target=>opened.push(target)});
 const record={id:'target',tip:'odeme_hatirlatma',aliciEmail:'eposta@bircicekkoleji.com',metin:'Örnek ay',
  hedefSayfa:'veli-odeme.html?ogrenci=student&donem=2026-2027&kalem=2026-12&test=1'};
 popup([{...record,aliciEmail:'other@example.test'}]);assert.equal(nodes.length,0);
 popup([record]);assert.equal(nodes[0].visible,true);
 assert.match(nodes[0].children[0].src,/zeky-hesap\.webp/);
 assert.equal(nodes[0].children[2].textContent,'Örnek ay');
 assert.equal(nodes[0].children[4].textContent,'Ödeme Bildir');
 nodes[0].children[4].onclick();assert.equal(opened[0].kalem,'2026-12');
 popup([record]);assert.equal(nodes.length,1);
});

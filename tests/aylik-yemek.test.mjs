import test from 'node:test';
import assert from 'node:assert/strict';
import {schoolDays,saveChanges} from '../portal-yemek.js';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const api=Function('window',src.slice(src.indexOf('function ogunYazi('),src.indexOf('async function aylikMenuAc('))+';return {ogunYazi,haftaKodu,isoTarih}')({});
test('January 2027 shares a week with December and excludes weekends',()=>{
  const days=schoolDays(new Date(2027,0,1),api);
  assert.equal(days.length,21);
  assert.equal(days[0].week,'2026-12-28');
  assert.equal(days[0].i,4);
  assert.equal(days.at(-1).date,'2027-01-29');
});
test('transaction preserves adjacent month, legacy text and concurrent edits to other meals',async()=>{
  const original={yemek:'Süt',kalori:'',alerjen:''};
  const c={week:'2026-12-28',i:4,k:'sabah',original,value:{...original,yemek:'Çorba'}};
  const gunler=[{sabah:'Aralık'},{},{},{},{sabah:'Süt',ogle:'Pilav'}];
  let result;
  const mock={...api,doc:(_,__,w)=>w,email:()=> 'test',yetki:()=>true,
    runTransaction:(_,fn)=>fn({get:()=>({data:()=>({gunler})}),set:(w,v)=>result=v})};
  await saveChanges(mock,[c]);
  assert.deepEqual(result.gunler[0],gunler[0]);
  assert.equal(result.gunler[4].ogle,'Pilav');
  assert.deepEqual(result.gunler[4].sabah,c.value);
  gunler[4].sabah='Peynir';
  await assert.rejects(saveChanges(mock,[c]),/başka bir kullanıcı/);
  await assert.rejects(saveChanges({...mock,yetki:()=>false},[c]),/yetkiniz/);
});

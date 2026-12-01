import test from 'node:test';
import assert from 'node:assert/strict';
import { arsivErisiminiUygula } from '../js/veli-arsiv-erisim.mjs';

function fixture(siblingActive) {
  const records = new Map(Object.entries({
    'ayarlar/donem': {aktif:'current'},
    'ogrenciler/one': {anne:{eposta:'anne@example.invalid'},baba:{eposta:'baba@example.invalid'}},
    'ogrenciler/one/donemler/current': {durum:'arsiv'},
    'ogrenciler/two': {},
    'ogrenciler/two/donemler/current': {durum:siblingActive ? 'aktif' : 'arsiv'},
    'veliler/anne@example.invalid': {onaylandi:true,aktif:true,ogrenciIds:['one','two']},
    'veliler/baba@example.invalid': {onaylandi:true,aktif:true,ogrenciIds:['one']}
  }));
  const snap = ref => ({id:ref.split('/').at(-1),ref,exists:()=>records.has(ref),data:()=>records.get(ref)});
  const fb = {
    doc:(...args)=>args.filter(Boolean).join('/'),collection:(_,name)=>name,
    query:collection=>collection,where:()=>null,
    getDocsFromServer:async collection=>({docs:[...records.keys()].filter(k=>k.split('/').length===2 && k.startsWith(collection+'/')).map(snap)}),
    runTransaction:(_,fn)=>fn({get:async ref=>snap(ref),update:(ref,fields)=>Object.assign(records.get(ref),fields)})
  };
  return {records,run:()=>arsivErisiminiUygula({db:null,fb,ogrenciId:'one',seciliDonem:'current',veliKayitlariCikar:()=>[]})};
}
for (const sibling of [true,false]) test('parent-specific access, active sibling '+sibling,async()=>{
  const {run,records}=fixture(sibling);
  await run(); await run();
  assert.equal(records.get('veliler/anne@example.invalid').onaylandi,sibling);
  assert.equal(records.get('veliler/baba@example.invalid').onaylandi,false);
  assert.equal(records.get('veliler/baba@example.invalid').aktif,false);
});

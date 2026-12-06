import test from 'node:test';
import assert from 'node:assert/strict';
import {noteData,createPrivateNotes,PRIVATE_NOTES_ENABLED} from '../js/kitap-kulubu/private-notes.mjs';
test('notes validation and explicit release gate',()=>{
 assert.equal(PRIVATE_NOTES_ENABLED,false);
 assert.deepEqual(noteData({text:'not',page:'12',completed:true}),{text:'not',page:12,completed:true});
 assert.throws(()=>noteData({text:'x'.repeat(4001)}));assert.throws(()=>noteData({page:'-1'}));
});
test('all private notes operations use only own UID, and no stale identity',async()=>{
 const auth={currentUser:{uid:'one'}},paths=[];
 const fb={doc:(_db,...p)=>(paths.push(p),p),serverTimestamp:()=>1,setDoc:async()=>{},deleteDoc:async()=>{},getDocFromServer:async()=>({exists:()=>true,data:()=>({text:'hello',page:2,completed:false})})};
 const api=createPrivateNotes(fb,{},auth);
 assert.equal((await api.load('one','book')).text,'hello');
 await api.save('one','book',{text:'new',page:3});await api.remove('one','book');
 assert(paths.every(p=>p.join('/')==='kitapKulubuNotlar/one/kitaplar/book'));
 await assert.rejects(api.load('two','book'));await assert.rejects(api.save('one','../x',{}));
 auth.currentUser={uid:'two'};await assert.rejects(api.load('one','book'));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {moderationMenu,wireModerationMenus} from '../js/kitap-kulubu/moderation.mjs';
test('moderation is a collapsed native disclosure and keeps original action attributes',()=>{
 const html=moderationMenu('<button data-report-post="p">Bildir</button><button data-block-author="u">Bu üyeyi engelle</button>');
 assert.match(html,/<details class="kc-mod-menu" data-moderation-menu>/);
 assert.doesNotMatch(html,/<details[^>]*\sopen(?:\s|>)/);
 assert.match(html,/<summary aria-label="Paylaşım seçenekleri"/);
 assert.match(html,/data-report-post="p"/);assert.match(html,/data-block-author="u"/);
});
test('outside click and Escape close popup, with cleanup',()=>{
 const events={},doc={addEventListener:(k,f)=>events[k]=f,removeEventListener:(k)=>delete events[k],activeElement:null};
 let closed=0,focused=0;const menu={removeAttribute:()=>closed++,querySelector:()=>({focus:()=>focused++}),contains:()=>false};
 const root={ownerDocument:doc,querySelectorAll:()=>[menu],contains:()=>false};
 const stop=wireModerationMenus(root);events.click({target:{closest:()=>null}});assert.equal(closed,1);
 events.keydown({key:'Escape',preventDefault(){}});assert.equal(closed,2);assert.equal(focused,1);
 stop();assert.equal(Object.keys(events).length,0);
});
test('reaction row uses one grid row, no wrapping or comment top margin',()=>{
 const css=readFileSync(new URL('../js/kitap-kulubu/club.css',import.meta.url),'utf8');
 assert.match(css,/grid-template-columns:repeat\(4,minmax\(44px,1fr\)\) minmax\(70px,1\.55fr\)/);
 assert.match(css,/min-height:44px;margin:0;padding:4px 3px/);
});

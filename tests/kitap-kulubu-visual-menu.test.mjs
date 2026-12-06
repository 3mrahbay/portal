import test from 'node:test';
import assert from 'node:assert/strict';
import {clubMenuMarkup,openClubMenu} from '../js/kitap-kulubu/menu.mjs';
test('nine menu entries, no invented active actions',()=>{
 const html=clubMenuMarkup({polls:true,notificationsHref:'duyurular.html'});
 assert.equal((html.match(/class="kc-menu-tile"/g)||[]).length,9);
 for(const key of ['notlar','uyeler','soru'])assert.match(html,new RegExp('data-kc-menu="'+key+'" disabled'));
 assert.match(html,/href="duyurular.html"/);
 assert.doesNotMatch(clubMenuMarkup({notificationsHref:'https://evil.test'}),/evil\.test/);
 assert.match(clubMenuMarkup(),/data-kc-menu="anketler" disabled/);
});
test('existing tabs and feeds remain the source of menu navigation',()=>{
 const calls=[],tab={getAttribute:()=> 'false',click:()=>calls.push('tab')},section={scrollIntoView:()=>calls.push('scroll')};
 const root={querySelector:s=>s.startsWith('[data-tab=')?tab:s==='.kc-feed-title'?section:null};
 assert.equal(openClubMenu(root,'anilar'),true);assert.deepEqual(calls,['tab','scroll']);
 assert.equal(openClubMenu(root,'notlar'),false);
});

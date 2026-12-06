// Enable only after the backend callable and access matrix are verified in production.
export const DIRECTORY_ENABLED=false;
export function mountMemberDirectory(panel,load,active){
 let alive=true,turn=0;
 const valid=id=>alive&&active()&&id===turn;
 panel.innerHTML='<p data-directory-status role="status"></p><button type="button" class="kc-text-button" data-directory-refresh>Listeyi yenile</button><div data-directory-list></div>';
 const status=panel.querySelector('[data-directory-status]'),list=panel.querySelector('[data-directory-list]'),refresh=panel.querySelector('[data-directory-refresh]');
 const run=async()=>{
  const id=++turn;list.replaceChildren();status.textContent='Kulüp üyeleri yükleniyor…';refresh.disabled=true;
  try{
   const result=await load();if(!valid(id))return;
   const rows=Array.isArray(result?.members)?result.members:[];
   const sorted=rows.filter(r=>typeof r?.name==='string'&&Number.isSafeInteger(r.shares)&&r.shares>=0).sort((a,b)=>b.shares-a.shares||a.name.localeCompare(b.name,'tr'));
   status.textContent=sorted.length?sorted.length+' kulüp üyesi · paylaşım sayısına göre':'Henüz görüntülenecek kulüp üyesi yok.';
   for(const row of sorted){
    const item=panel.ownerDocument.createElement('article');item.className='kc-post kc-directory-row';
    const name=panel.ownerDocument.createElement('strong');name.textContent=row.name;
    const count=panel.ownerDocument.createElement('span');count.textContent=row.shares+' paylaşım';item.append(name,count);list.append(item);
   }
  }catch(e){if(valid(id)){status.textContent=e.code==='functions/permission-denied'?'Üye listesi için kulüp üyeliğinizin onaylanması gerekir.':'Üye listesi yüklenemedi. Tekrar deneyin.';}}
  finally{if(valid(id))refresh.disabled=false;}
 };
 refresh.addEventListener('click',run);run();
 return()=>{alive=false;turn++;panel.replaceChildren();};
}

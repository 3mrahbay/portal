export function memberShareCounts(posts) {
  const counts=new Map();
  for(const p of posts||[]){
    if(!p?.authorUid||p.deleted||(!String(p.text||'').trim()&&!p.image))continue;
    const count=counts.get(p.authorUid)||{total:0,photos:0,text:0};
    count.total++;if(p.image)count.photos++;if(String(p.text||'').trim())count.text++;
    counts.set(p.authorUid,count);
  }
  return counts;
}
export function sortClubMembers(rows,counts){
  return [...rows].sort((a,b)=>(counts.get(b.id)?.total||0)-(counts.get(a.id)?.total||0)||String(a.name||'').localeCompare(String(b.name||''),'tr')||String(a.id).localeCompare(String(b.id)));
}

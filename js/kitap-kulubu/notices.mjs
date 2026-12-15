// In-app club notices use the existing recipient-scoped notification stream.
// Kartlar okulun duyuru kartı (vbd-kart) tasarımını kullanır: sol renk şeridi,
// başlık satırında türün ikonu + etiketi, "Yeni" rozeti ve saat.
export function clubTarget(record) {
 if(['kitap_kulubu_oylama','kitap_kulubu_oylama_sonuc'].includes(record?.tip))return typeof record.oylamaId==='string'&&/^[A-Za-z0-9_-]{8,100}$/.test(record.oylamaId)?'kitap-kulubu.html?poll='+encodeURIComponent(record.oylamaId):'';
 if(!['kitap_kulubu_yanit','kitap_kulubu_tepki','kitap_kulubu_paylasim'].includes(record?.tip)) return '';
 const ids=[record.kitapId,record.paylasimId];
 if(ids.some(x=>typeof x!=='string'||!x||x.length>1500||/[\x00-\x1f/\\]/.test(x)))return '';
 return 'kitap-kulubu.html?book='+encodeURIComponent(ids[0])+'&post='+encodeURIComponent(ids[1]);
}

// Lucide ikonlarının yol verileri (kulüp sayfasında lucide yüklü olmadığı için satır içi SVG).
const IKONLAR={
 kitap:'<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
 emoji:'<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" x2="9.01" y1="9" y2="9"/><line x1="15" x2="15.01" y1="9" y2="9"/>',
 yanit:'<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/><path d="M8 12h8"/><path d="M8 8.5h5"/>',
 paylasim:'<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
 oylama:'<path d="m9 12 2 2 4-4"/><path d="M5 7c0-1.1.9-2 2-2h10a2 2 0 0 1 2 2v12H5V7Z"/><path d="M22 19H2"/>',
 sonuc:'<path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>'
};
export const CLUB_NOTICE_TYPES={
 kitap_kulubu_tepki:{etiket:'Emoji',ikon:'emoji',renk:'#B45309',acik:'#FEF3C7'},
 kitap_kulubu_yanit:{etiket:'Yanıt',ikon:'yanit',renk:'#2D5E3E',acik:'#EAF3EC'},
 kitap_kulubu_paylasim:{etiket:'Yeni paylaşım',ikon:'paylasim',renk:'#B74327',acik:'#FBE9E3'},
 kitap_kulubu_oylama:{etiket:'Oylama',ikon:'oylama',renk:'#1D4ED8',acik:'#DBEAFE'},
 kitap_kulubu_oylama_sonuc:{etiket:'Oylama sonucu',ikon:'sonuc',renk:'#6D28D9',acik:'#EDE9FE'}
};
const ILK_GOSTERIM=5;

function ikon(doc,ad,boyut=13){
 const s=doc.createElementNS('http://www.w3.org/2000/svg','svg');
 for(const [k,v] of Object.entries({viewBox:'0 0 24 24',width:boyut,height:boyut,fill:'none',stroke:'currentColor','stroke-width':2,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))s.setAttribute(k,String(v));
 s.innerHTML=IKONLAR[ad]||IKONLAR.kitap;return s;
}
function el(doc,tag,cls,text){const e=doc.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
function saatYazi(v){const d=new Date(v);if(!Number.isFinite(+d))return '';return d.toLocaleString('tr-TR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});}
// Eski kayıtların başlığındaki "Yeni · " öneki rozetle gösterildiği için başlıktan atılır.
function temizBaslik(b){return String(b||'Kitap Kulübü bildirimi').replace(/^Yeni\s*·\s*/,'');}

export function renderClubNotices(root,records,{open,isActive=()=>true}={}) {
 if(!root)return;
 root.replaceChildren();root.hidden=true;
 if(!isActive())return;
 const list=(records||[]).filter(clubTarget).sort((a,b)=>String(b.olusturuldu).localeCompare(String(a.olusturuldu)));
 if(!list.length)return;
 root.hidden=false;root.classList.add('vbd-bolum');
 const doc=root.ownerDocument;
 const yeniSayisi=list.filter(r=>!r.okundu).length;
 const ust=el(doc,'div','vbd-bolum-ust'),rozet=el(doc,'span','vbd-bolum-ikon'),yazi=el(doc,'div');
 rozet.append(ikon(doc,'kitap',18));
 const heading=el(doc,'h2','vbd-bolum-baslik','Kitap Kulübü');
 yazi.append(el(doc,'div','vbd-ustbaslik','KULÜPTEN HABERLER'),heading);
 ust.append(rozet,yazi,el(doc,'span','vbd-sayi',yeniSayisi?`${yeniSayisi} yeni · ${list.length} kayıt`:`${list.length} kayıt`));
 const liste=el(doc,'div','vbd-liste');root.append(ust,liste);
 const kartlar=list.map(record=>{
  const tur=CLUB_NOTICE_TYPES[record.tip]||CLUB_NOTICE_TYPES.kitap_kulubu_paylasim;
  const button=el(doc,'button','vbd-kart vbd-tikla');button.type='button';
  button.style.setProperty('--vbd-renk',tur.renk);button.style.setProperty('--vbd-acik',tur.acik);
  const satir=el(doc,'div','vbd-ust'),etiket=el(doc,'span','vbd-etiket');
  etiket.append(ikon(doc,tur.ikon),doc.createTextNode(' '+tur.etiket));
  const hedef=el(doc,'span','vbd-hedef');hedef.append(ikon(doc,'kitap',12),doc.createTextNode(' Kitap Kulübü'));
  satir.append(etiket,hedef);
  if(!record.okundu)satir.append(el(doc,'span','vbd-yeni','Yeni'));
  const saat=saatYazi(record.olusturuldu);if(saat)satir.append(el(doc,'span','vbd-saat',saat));
  const title=el(doc,'h3','vbd-baslik',temizBaslik(record.baslik));
  const text=el(doc,'div','vbd-metin',record.metin||'');
  button.append(satir,title,text);
  button.addEventListener('click',async()=>{
   if(!isActive()||button.disabled)return;button.disabled=true;
   try{await open(record,clubTarget(record));}catch{if(isActive()){text.textContent='Bildirim açılamadı. Tekrar deneyin.';button.disabled=false;}}
  });
  return button;
 });
 // Canlı akış yeniden çizince "tümünü göster" tercihi korunur.
 const tumu=root.dataset.tumu==='1';
 liste.append(...(tumu?kartlar:kartlar.slice(0,ILK_GOSTERIM)));
 if(!tumu&&kartlar.length>ILK_GOSTERIM){
  const devam=el(doc,'button','vbd-devam',`Tüm kulüp bildirimlerini göster (${kartlar.length})`);devam.type='button';
  devam.addEventListener('click',()=>{root.dataset.tumu='1';liste.append(...kartlar.slice(ILK_GOSTERIM));devam.remove();});
  root.append(devam);
 }
}

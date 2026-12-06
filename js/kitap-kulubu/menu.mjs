// Shared visual navigation for the existing club. New data-backed features remain disabled until implemented.
const ITEMS = [
  [
    "sohbet",
    "Sohbet Çemberi",
    "green",
    "M4 5h16v12H9l-5 4z"
  ],
  [
    "notlar",
    "Kitap Notlarım",
    "yellow",
    "M5 4h14v16H5z M8 8h8 M8 12h8 M8 16h5"
  ],
  [
    "bulusmalar",
    "Buluşmalar",
    "pink",
    "M4 6h16v14H4z M8 3v6 M16 3v6 M4 11h16"
  ],
  [
    "uyeler",
    "Kulüp Üyeleri",
    "blue",
    "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M2 21v-3a7 7 0 0 1 14 0v3 M17 4a4 4 0 0 1 0 8 M18 15a5 5 0 0 1 4 5"
  ],
  [
    "anketler",
    "Anketler",
    "purple",
    "M4 20V10h3v10 M10 20V4h3v16 M16 20v-7h3v7 M3 21h18"
  ],
  [
    "kitaplik",
    "Kitaplığımız",
    "green",
    "M4 4h5v16H4z M9 4h5v16H9z M15 5l4-1 4 15-4 1z"
  ],
  [
    "anilar",
    "Anılarımız",
    "pink",
    "M4 4h16v16H4z M7 15l4-4 3 3 3-3 3 4 M9 8h.1"
  ],
  [
    "soru",
    "Haftanın Sorusu",
    "yellow",
    "M12 20s-8-5-8-11a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z"
  ],
  [
    "bildirimler",
    "Bildirimler",
    "blue",
    "M6 9a6 6 0 0 1 12 0c0 5 3 6 3 7H3c0-1 3-2 3-7 M10 20h4"
  ]
];
const READY = new Set(["sohbet","bulusmalar","kitaplik","anilar"]);
export function clubMenuMarkup({polls=false, notificationsHref="", privateNotes=false, notices=false, directory=false}={}) {
  const safeNotice = notificationsHref === "duyurular.html" ? notificationsHref : "";
  return '<nav class="kc-visual-menu" aria-label="Kitap Kulübü menüsü">' + ITEMS.map(([key,title,tone,path])=>{
    const enabled = READY.has(key) || (key==="uyeler" && directory) || (key==="notlar" && privateNotes) || (key==="anketler" && polls) || (key==="bildirimler" && (notices || safeNotice));
    const content = '<span class="kc-menu-icon kc-menu-'+tone+'"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg></span><span class="kc-menu-title">'+title+'</span>' + (enabled?'':'<span class="kc-menu-soon">Hazırlanıyor</span>');
    return key==="bildirimler" && safeNotice && !notices
      ? '<a class="kc-menu-tile" href="'+safeNotice+'">'+content+'</a>'
      : '<button type="button" class="kc-menu-tile" data-kc-menu="'+key+'"'+(enabled?'':' disabled')+'>'+content+'</button>';
  }).join('')+'</nav>';
}
export function openClubMenu(root,key) {
  let target;
  if(key==="sohbet" || key==="anilar" || key==="bulusmalar") {
    const tab=key==="anilar"?"archive":"active";
    const control=root.querySelector('[data-tab="'+tab+'"]');
    if(control && control.getAttribute("aria-pressed")!=="true") control.click();
    target=key==="bulusmalar"?root.querySelector("[data-library]"):root.querySelector(".kc-feed-title") || root.querySelector("[data-library]");
  } else if(key==="kitaplik") target=root.querySelector(".kc-tabs");
  else if(key==="anketler") target=root.querySelector("[data-club-polls]");
  if(!target)return false;
  target.scrollIntoView?.({block:"start",behavior:"auto"});
  return true;
}

const SECTION_INFO={
 uyeler:["Kulüp Üyeleri","Onaylı kulüp üyelerimiz ve paylaşım sayıları.","blue"],
 sohbet:["Sohbet Çemberi","Okuduklarımızı ve düşüncelerimizi paylaşalım.","green"],
 notlar:["Kitap Notlarım","Kişisel notlarınız ve okuma yolculuğunuz.","yellow"],
 bulusmalar:["Buluşmalar","Buluşmalarımızın zamanı, yeri ve içeriği.","pink"],
 anketler:["Anketler","Sıradaki kitabımızı ve buluşma zamanımızı birlikte seçelim.","purple"],
 kitaplik:["Kitaplığımız","Aktif ve geçmiş okumalarımız.","green"],
 anilar:["Anılarımız","Geçmiş okumalarımızdan paylaşımlar ve fotoğraflar.","pink"],
 bildirimler:["Bildirimler","Kitap kulübüne ait kişisel bildirimleriniz.","blue"],
 yonetim:["Kulüp Yönetimi","Üyelikleri ve okumaları yönetin.","green"]
};
export function initialClubSection(params){
 return params.get("poll")?"anketler":params.get("post")?"sohbet":params.get("book")?"kitaplik":"bulusmalar";
}
export function showClubSection(root,key,{scroll=false,selectTab=false}={}){
 if(!Object.hasOwn(SECTION_INFO,key))return false;
 if(selectTab&&["sohbet","bulusmalar","anilar"].includes(key)){
  const tab=root.querySelector('[data-tab="'+(key==="anilar"?"archive":"active")+'"]');
  if(tab&&tab.getAttribute("aria-pressed")!=="true")tab.click();
 }
 root.setAttribute("data-club-section",key);
 const h=root.querySelector("[data-kc-section-heading]");
 if(h){const [title,desc,tone]=SECTION_INFO[key];h.setAttribute("data-tone",tone);h.querySelector("h2").textContent=title;h.querySelector("p").textContent=desc;}
 root.querySelectorAll("[data-kc-menu]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.kcMenu===key)));
 if(scroll)h?.scrollIntoView?.({block:"start"});
 return true;
}

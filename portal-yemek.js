const meals = { sabah: "Kahvaltı", ogle: "Öğle yemeği", ikindi: "İkindi" };
const keys = Object.keys(meals);
const fields = ["yemek", "kalori", "alerjen"];
const views = new WeakMap();
const esc = s => String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const monthName = d => d.toLocaleDateString("tr-TR",{month:"long",year:"numeric"});
const first = (d, offset=0) => new Date(d.getFullYear(), d.getMonth()+offset, 1);
const same = (a,b) => fields.every(f => a[f] === b[f]);
const ref = (api,w) => api.doc(api.db,"yemekMenuleri",w);

export function schoolDays(month, api) {
  const days = [];
  for (let d=first(month); d < first(month,1); d.setDate(d.getDate()+1)) {
    const i = d.getDay()-1;
    if (i<0 || i>4) continue;
    days.push({i, week:api.haftaKodu(d), date:api.isoTarih(d), number:d.getDate(),
      title:d.toLocaleDateString("tr-TR",{day:"numeric",weekday:"long",month:"short"})});
  }
  return days;
}

function read(day,k,api) {
  const v=day?.[k];
  return {yemek:api.ogunYazi(v), kalori:String(v?.kalori ?? ""), alerjen:String(v?.alerjen ?? "")};
}

export async function saveChanges(api,changes) {
  const weeks=[...new Set(changes.map(c=>c.week))];
  await api.runTransaction(api.db, async tx=>{
    const snapshots=await Promise.all(weeks.map(w=>tx.get(ref(api,w))));
    if (!api.yetki()) throw Error("Düzenleme yetkiniz yok.");
    weeks.forEach((w,n)=>{
      const source=snapshots[n].data()?.gunler || [];
      const gunler=Array.from({length:Math.max(5,source.length||0)},(_,i)=>({...source[i]}));
      for (const c of changes.filter(c=>c.week===w)) {
        const day=gunler[c.i];
        if (!same(read(day,c.k,api),c.original))
          throw Error(c.title+" · "+meals[c.k]+" başka bir kullanıcı tarafından değiştirildi. Değişikliklerinizi kopyalayıp menüyü yenileyin.");
        const old=day[c.k];
        const next={...(typeof old==="object"?old:{}), ...c.value};
        delete next.ad;
        delete next.icerik;
        day[c.k]=next;
      }
      tx.set(ref(api,w),{haftaBaslangic:w,gunler,guncellendi:new Date().toISOString(),guncelleyen:api.email()},{merge:true});
    });
  });
}

function info(m) {
  return [m.yemek, m.kalori && m.kalori+" kcal", m.alerjen && "Alerjen: "+m.alerjen].filter(Boolean);
}

async function pdfDownload(api,month,days) {
  await api.pdfYukle();
  if (!window.pdfTurkceFont) await import("./portal-pdf-font.js");
  const pdf=new window.jspdf.jsPDF({unit:"mm",format:"a4",compress:true});
  if (!window.pdfTurkceFont(pdf)) throw Error("Font");
  pdf.autoTable({
    margin:{top:25,bottom:14,left:10,right:10},theme:"grid",
    head:[["Tarih",...Object.values(meals)]],
    body:days.map(d=>[d.title,...keys.map(k=>info(d[k].value).join("\n") || "-")]),
    styles:{font:"Carlito",fontSize:9,cellPadding:1.55,valign:"middle",textColor:"#253e35",lineColor:"#dde7df"},
    headStyles:{fillColor:"#246450",textColor:"#ffffff",fontStyle:"bold"},
    columnStyles:{0:{cellWidth:32,fontStyle:"bold"},1:{cellWidth:54},2:{cellWidth:56}},
    alternateRowStyles:{fillColor:"#f1f7f3"},rowPageBreak:"avoid",
    didDrawPage:({pageNumber})=>{
      pdf.setTextColor("#246450").setFont("Carlito","bold").setFontSize(15);
      pdf.text("Bir Çiçek Koleji Anaokulu",10,13);
      pdf.setFontSize(11).text(monthName(month)+" / Yemek Menüsü",10,20);
      pdf.setFont("Carlito","normal").setFontSize(9).text("-   Menü girilmedi",10,290);
      pdf.text(String(pageNumber),200,290,{align:"right"});
    }
  });
  pdf.save("Bir-Cicek-Menu-"+api.isoTarih(month).slice(0,7)+".pdf");
}

export function editor(c) {
  const m=c.value;
  return `<textarea aria-label="${c.title} ${meals[c.k]}" placeholder="Yemek ekle" rows="2">${esc(m.yemek)}</textarea>
    <div class="ym-tools"><details><summary>${esc(m.kalori ? m.kalori+" kcal" : "Kalori")} · ${esc(m.alerjen || "Alerjen")}</summary>
    <input aria-label="Kalori" placeholder="kcal" value="${esc(m.kalori)}">
    <input aria-label="Alerjen" placeholder="Alerjen" value="${esc(m.alerjen)}"></details>
    <button type="button" data-copy>Kopyala</button></div>`;
}

export function menuAc(root,api) {
  const prior=views.get(root);
  if (prior?.editing && prior.owner===api.email() && api.yetki()) return;
  const state={owner:api.email(),editing:false};
  views.set(root,state);
  root.classList.add("ym");
  let month=prior?.month || first(new Date()), days=[], cells=[], seq=0, week="", busy=false;
  const today=api.isoTarih(new Date());
  const currentWeek=api.haftaKodu(new Date());
  const find=s=>root.querySelector(s);
  const changes=()=>cells.filter(c=>!same(c.value,c.original));
  const button=(id,label,cls="")=>`<button type="button" class="${cls}" data-act="${id}">${label}</button>`;
  const weeks=()=>[...new Set(days.map(d=>d.week))];
  const status=msg=>find("[role=status]").textContent=msg;

  async function load(target) {
    const token=++seq;
    month=state.month=target;
    days=schoolDays(month,api);
    const codes=weeks();
    root.innerHTML='<p role="status">Menü yükleniyor…</p>';
    try {
      const snaps=await Promise.all(codes.map(w=>api.getDoc(ref(api,w))));
      if(token!==seq || views.get(root)!==state) return;
      cells=[];
      for(const d of days) {
        const day=snaps[codes.indexOf(d.week)].data()?.gunler?.[d.i];
        for(const k of keys) {
          const value=read(day,k,api);
          d[k]={i:d.i,title:d.title,week:d.week,k,value,original:{...value},id:cells.length};
          cells.push(d[k]);
        }
      }
      week=!api.yetki() && codes.includes(currentWeek) && api.isoTarih(month).slice(0,7)===today.slice(0,7) ? currentWeek : "";
      draw();
    } catch(err) {
      console.error(err);
      root.innerHTML='<p>Menü yüklenemedi.</p>'+button("retry","Tekrar dene");
    }
  }

  function draw() {
    const edit=state.editing;
    const populated=cells.some(c=>info(c.value).length);
    root.innerHTML=`<div class="ym-bar">
      <div class="ym-line">${edit?"":button("prev","‹")}<strong>${monthName(month)}</strong>${edit?"":button("next","›")}</div>
      <div class="ym-line">${edit ? button("cancel","Vazgeç")+button("save","Kaydet","ym-main") :
        button("now","Bu ay")+(populated?button("pdf","↓ Aylık PDF"):"")+(api.yetki()?button("edit","Ayı düzenle","ym-main"):"")}</div>
      <small role="status"></small></div>
      ${edit ? '<p>Bir öğünü birden fazla güne aktarmak için Kopyala’yı seçin. Kaydettiğiniz değişiklikler velilere görünür.</p>' :
      '<div class="ym-tabs">'+button("all","Tüm ay",week?"":"ym-on")+weeks().map(w=>{
        const part=days.filter(d=>d.week===w);
        return button(w,part[0].number+(part.length>1?"–"+part.at(-1).number:""),week===w?"ym-on":"");
      }).join("")+'</div>'}
      ${!populated&&!edit?'<p>Bu ay için henüz menü girilmedi.</p>':""}
      <div class="ym-row ym-head"><span>Gün</span>${Object.values(meals).map(t=>"<span>"+t+"</span>").join("")}</div>
      ${days.filter(d=>!week||week===d.week).map(d=>`<div class="ym-row ${today===d.date?"ym-today":""} ${d.i===0?"ym-mon":""}">
        <strong>${d.title}${today===d.date?"<small>Bugün</small>":""}</strong>
        ${keys.map(k=>{
          const c=d[k],m=c.value;
          return `<section data-cell="${c.id}"><b>${meals[k]}</b>${edit?editor(c):
            esc(m.yemek||"—")+(m.kalori?"<small>"+esc(m.kalori)+" kcal</small>":"")+
            (m.alerjen?"<small class='ym-alert'>Alerjen: "+esc(m.alerjen)+"</small>":"")}</section>`;
        }).join("")}</div>`).join("")}
      <dialog></dialog>`;
    if(!edit){
      find('[data-act=prev]').ariaLabel="Önceki ay";
      find('[data-act=next]').ariaLabel="Sonraki ay";
    } else update();
  }

  function update(){
    const changed=changes();
    find('[data-act=save]').disabled=!changed.length;
    status(changed.length ? changed.length+" öğün değişti" : "");
    root.querySelectorAll("[data-cell]").forEach(el=>el.classList.toggle("ym-dirty",changed.includes(cells[el.dataset.cell])));
  }

  function copy(c){
    if(!c.value.yemek) return status("Önce yemek adını girin.");
    const dlg=find("dialog");
    const targets=days.map(d=>d[c.k]).filter(t=>t!==c);
    dlg.innerHTML=`<h3>${c.title} · ${meals[c.k]}</h3><p>${esc(info(c.value).join(" · "))}</p>
      <p>Hedef günleri seçin. Dolu öğünlerin kalori ve alerjen bilgileri de değişir.</p>
      ${button("empty","Boş günleri seç")}${button("same","Aynı hafta gününü seç")}
      <div class="ym-options">${targets.map(t=>`<label><input type="checkbox" value="${t.id}">${t.title}<small>${esc(t.value.yemek||"Boş")}</small></label>`).join("")}</div>
      ${button("close","Vazgeç")}${button("apply","Uygula","ym-main")}`;
    const checks=[...dlg.querySelectorAll("input")];
    dlg.onclick=e=>{
      const a=e.target.dataset.act;
      if(a==="close") dlg.close();
      if(a==="empty"||a==="same") checks.forEach((box,i)=>box.checked=a==="same"?targets[i].i===c.i:!info(targets[i].value).length);
      if(a!=="apply") return;
      const chosen=checks.filter(b=>b.checked).map(b=>cells[b.value]);
      if(!chosen.length) return;
      const count=chosen.filter(t=>info(t.value).length).length;
      if(count&&!confirm(count+" dolu öğünün üzerine yazılsın mı?")) return;
      chosen.forEach(t=>{
        t.value={...c.value};
        const el=find(`[data-cell="${t.id}"]`);
        el.innerHTML="<b>"+meals[t.k]+"</b>"+editor(t);
      });
      dlg.close();
      update();
    };
    dlg.showModal();
  }

  root.oninput=e=>{
    const el=e.target.closest("[data-cell]");
    if(!el) return;
    const c=cells[el.dataset.cell];
    el.querySelectorAll("textarea,input").forEach((input,i)=>c.value[fields[i]]=input.value.trim());
    el.querySelector("summary").textContent=(c.value.kalori?c.value.kalori+" kcal":"Kalori")+" · "+(c.value.alerjen||"Alerjen");
    update();
  };
  root.onclick=async e=>{
    const btn=e.target.closest("button");
    if(!btn||busy||btn.closest("dialog")) return;
    const a=btn.dataset.act;
    if(btn.hasAttribute("data-copy")) return copy(cells[btn.closest("[data-cell]").dataset.cell]);
    if(a==="retry") return load(month);
    if(a==="now") return load(first(new Date()));
    if(a==="prev"||a==="next") return load(first(month,a==="prev"?-1:1));
    if(a==="pdf"){
      btn.disabled=true;
      try { await pdfDownload(api,month,days); }
      catch(err){console.error(err); if(btn.isConnected) status("PDF oluşturulamadı. Lütfen tekrar deneyin.");}
      finally {btn.disabled=false;}
      return;
    }
    if(a==="save"&&api.yetki()){
      const list=changes();
      if(!list.length) return;
      if(list.some(c=>!c.value.yemek && info(c.value).length)) return status("Yemek adı boşsa kalori ve alerjen alanlarını da temizleyin.");
      busy=root.inert=true;
      status("Kaydediliyor…");
      try {
        await saveChanges(api,list);
        state.editing=false;
        await load(month);
        if(find("[role=status]")) status("Menü kaydedildi.");
      } catch(err){status("Kaydedilemedi. "+err.message);}
      finally {busy=root.inert=false;}
      return;
    }
    if(a==="cancel"){
      if(changes().length&&!confirm("Kaydedilmemiş değişiklikler silinsin mi?")) return;
      state.editing=false;
      return load(month);
    }
    if(a==="edit"&&api.yetki()) state.editing=true;
    week=a==="all"||state.editing?"":a;
    draw();
  };
  return load(month);
}

import { MODULES, STATUS, PRIORITY, OFFICIAL, IMPACT, SCOPES, MEB_SYSTEMS, OFFICIAL_MODULES } from "./veri.mjs?v=2";
import { fmt, dateOf, scopeLabel, sourceLabels, weekReport, defaultWeek, localDay, shift, monday, readStore, newStore,
  writeStore, saveRevision, externalSource, validDay, findRecords, needsVerification, activeDeadline, mebDeadlineSummary, schoolYear } from "./model.mjs?v=3";

const modules = Object.fromEntries(Object.entries(MODULES).map(([id, m]) => [id, m.title]));
const screens = { summary:"Haftalık özet", official:"Mevzuat ve Resmî İşler", records:"Kayıtlar", board:"Görev panosu", verify:"Doğrulama", history:"Sürüm geçmişi" };
const scopes = { education:["toddler","montessori","forest","bcdm"], tech:["portal","seo","billing"] };
const portalLinks = { law:"denetim", registration:"basvuru", staff:"personel", events:"etkinlik", family:"duyurular", education:"egitim" };
const portalLabels = { law:"MEB Denetim ekranı", registration:"Başvuru Havuzu", staff:"Personel ekranı", events:"Etkinlik & Takvim", family:"Duyurular", education:"Eğitim ekranı" };
const h = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const opt = (set, active = "", blank = "") => (blank?'<option value="">'+h(blank)+'</option>':"")+
  Object.entries(set).map(([key,label])=>'<option value="'+h(key)+'" '+(key===active?"selected":"")+'>'+h(label)+'</option>').join("");
const button = (label, action, value="", style="") => '<button class="yt-button '+style+'" type="button" data-yt="'+action+'" data-value="'+h(value)+'">'+h(label)+'</button>';
const tag = (value, set) => '<span class="yt-tag '+h(value)+'">'+h(set[value])+'</span>';
const pretty = date => date && validDay(date) ? fmt(date,{ dateStyle:"medium" }) : "—";
const anchor = (link,label) => '<a class="yt-link" href="'+h(link)+'" target="_blank" rel="noopener noreferrer">'+h(label)+'</a>';

export function yonetimTakibiOzet(kok, { uid, ac, demo = true }) {
  const records = (readStore(uid,{demo}) || newStore({demo})).records;
  const { decisions, risks, top } = weekReport(records, defaultWeek({demo}));
  const { overdue, upcoming } = mebDeadlineSummary(records,localDay());
  const official = [
    overdue.length ? button(overdue.length+" geciken resmî iş","open","official/overdue","yt-chip") : "",
    upcoming.length ? button(upcoming.length+" yaklaşan son tarih","open","official/upcoming","yt-chip") : ""
  ].join("");
  kok.innerHTML = '<div><h2>Yönetim takibi</h2><p>'+(demo?"Demo haftasının kayıtları":"Bu haftanın kayıtları")+'</p></div><div class="yt-strip-items">'+
    button(decisions.length+" bekleyen karar","open","decisions","yt-chip")+button(risks.length+" kritik risk","open","risks","yt-chip")+
    button(top.length+" öncelikli adım","open","summary","yt-chip")+official+button("Yönetim takibini aç","open","summary","yt-primary")+'</div>';
  kok.addEventListener("click", e => {
    const item = e.target.closest('[data-yt="open"]');
    if (item) ac(item.dataset.value);
  });
}

export function yonetimTakibiKur(kok, { uid, geri, portalAc, portalErisebilir, ilkGorunum, demo = true }) {
  const options = {demo};
  let db = readStore(uid,options) || newStore(options);
  const [initial, detail] = String(ilkGorunum || "").split("/");
  const initialRecord = initial === "record" ? db.records.find(r=>r.id===detail) : null;
  const officialMode = initial === "official" || OFFICIAL_MODULES.includes(initialRecord?.module);
  let mode = officialMode?"official":["risks","decisions"].includes(initial)?"records":"summary";
  let filters = initial==="decisions"?{module:"decisions"}:initial==="risks"?{module:"operations",risk:true}:
    officialMode?{module:initialRecord?.module || (detail ? "mebTasks" : "law"),deadlineMode:!initialRecord && ["overdue","upcoming"].includes(detail)?detail:""}:{};
  const initialYear = () => schoolYear(localDay());
  let week = defaultWeek(options);
  let editing = null;
  let storageReady = true;
  let dialogOrigin;
  const body = document.createElement("div");
  const popup = document.createElement("dialog");
  popup.className = "yt-dialog";
  popup.setAttribute("aria-labelledby","yt-dialog-title");
  const status = document.createElement("p");
  status.className = "yt-feedback";
  status.setAttribute("role","status");
  kok.replaceChildren(body, status, popup);

  function say(text) { status.textContent = text; }
  function refresh() { if (storageReady) db = readStore(uid,options) || db; }
  function result() {
    let records = findRecords(db.records,{...filters,mode});
    if (filters.deadlineMode) records = mebDeadlineSummary(records,localDay())[filters.deadlineMode];
    if (filters.module === "mebCalendar") records.sort((a,b)=>a.date.localeCompare(b.date));
    return filters.risk ? records.filter(r=>r.risk && r.priority==="critical" && r.status!=="done") : records;
  }
  function show(title, html) {
    if(!popup.open) dialogOrigin=document.activeElement;
    popup.innerHTML='<header class="yt-head"><h2 id="yt-dialog-title">'+h(title)+'</h2>'+button("Kapat","close")+'</header>'+html;
    if(!popup.open) popup.showModal();
    popup.scrollTop=0;
    (popup.querySelector('[name="title"]') || popup.querySelector("button"))?.focus({preventScroll:true});
  }
  popup.addEventListener("close",()=>{
    editing=null;
    if(dialogOrigin?.isConnected) dialogOrigin.focus();
    else body.querySelector("h1")?.focus();
  });

  function items(records, step = false) {
    if (!records.length) return '<p class="yt-empty">Bu görünümde kayıt yok.</p>';
    return '<ul class="yt-summary-list">'+records.map(r=>'<li>'+button(step?r.next:r.title,"record",r.id,"yt-record-button")+
      '<span>'+h(r.owner)+" · "+h(pretty(dateOf(r)))+" · "+h(PRIORITY[r.priority])+'</span></li>').join("")+'</ul>';
  }

  function weekView() {
    const r=weekReport(db.records,week);
    return '<div class="yt-week">'+button("Önceki hafta","prev")+ '<label>Hafta başlangıcı <input type="date" name="week" value="'+h(week)+'"></label>'+
      button("Sonraki hafta","next")+'<span>'+h(pretty(week)+" – "+pretty(r.end))+" · "+r.scheduled.length+
      ' planlı · '+r.done+' tamamlandı · '+r.overdue.length+' devreden</span></div>'+
      '<div class="yt-summary-grid"><section><h2>Karar bekleyenler</h2>'+items(r.decisions)+'</section>'+
      '<section><h2>Kritik riskler</h2>'+items(r.risks)+'</section><section><h2>Öncelikli 5 adım</h2>'+items(r.top,true)+'</section></div>'+
      '<section class="yt-section"><h2>Haftanın planı</h2>'+items(r.scheduled)+'</section>';
  }

  function filter(label,name,set,all) {
    return '<label>'+h(label)+'<select name="'+name+'">'+opt(set,filters[name],all)+'</select></label>';
  }
  function filterView() {
    const module=filters.module;
    const owner=Object.fromEntries([...new Set(db.records.map(r=>r.owner))].sort((a,b)=>a.localeCompare(b,"tr")).map(name=>[name,name]));
    const scopeOptions=Object.fromEntries((scopes[module]||[]).map(key=>[key,SCOPES[key]]));
    const linked=portalLinks[module];
    const metric=module && db.records.find(r=>r.metric===module);
    const field=module==="law"?'<div class="yt-law"><strong>Resmî kaynaklar</strong>'+
      anchor(OFFICIAL.meb,"MEB Özel Öğretim Kurumları Genel Müdürlüğü")+anchor(OFFICIAL.rg,"Resmî Gazete")+
      '<p>Günlük kontrol kaydı ve belge tarihi, seçilen tarih filtresiyle incelenebilir.</p></div>':"";
    const years = Object.fromEntries([...new Set(db.records.filter(r=>r.module==="mebCalendar").map(r=>schoolYear(r.date)))]
      .sort().reverse().map(year=>[year,year+"–"+(Number(year)+1)]));
    if (filters.year && !years[filters.year]) years[filters.year]=filters.year+"–"+(Number(filters.year)+1);
    const officialNav = mode==="official" ? '<nav class="yt-nav yt-resmi-nav" aria-label="Mevzuat ve resmî işler görünümleri">'+
      OFFICIAL_MODULES.map(key=>'<button class="yt-button" type="button" data-yt="official-tab" data-value="'+key+
        '" aria-pressed="'+(module===key)+'">'+h(modules[key])+'</button>').join("")+'</nav>' : "";
    const mebLinks = module==="mebCalendar"?'<div class="yt-law">'+anchor(OFFICIAL.annual,"İstanbul İl MEM çalışma takvimi")+
      anchor(OFFICIAL.specialDays,"MEB · Belirli Gün ve Haftalar (EK-8)")+'</div>':
      module==="mebTasks"?'<div class="yt-law">'+anchor(OFFICIAL.mebbis,"MEBBİS’i aç")+anchor(OFFICIAL.eokul,"e-Okul’u aç")+
        '<p>Tamamlanan işlemin doğrulamasını burada kaydedin.</p></div>':"";
    return officialNav+'<div class="yt-filters"><label>Ara<input name="q" type="search" value="'+h(filters.q||"")+'" placeholder="Başlık, sorumlu, not…"></label>'+
      (mode==="official"?"":filter("Modül","module",modules,"Tüm modüller"))+filter("Durum","status",STATUS,"Tüm durumlar")+filter("Öncelik","priority",PRIORITY,"Tüm öncelikler")+
      filter("Sorumlu","owner",owner,"Tüm sorumlular")+
      (scopes[module]?filter("Çalışma alanı","scope",scopeOptions,"Tüm çalışma alanları"):"")+
      (module==="law"?filter("Mevzuat etkisi","impact",IMPACT,"Tüm etkiler"):"")+
      (module==="mebCalendar"?filter("Eğitim yılı","year",years,"Tüm yıllar"):"")+
      (module==="mebTasks"?filter("Sistem","system",MEB_SYSTEMS,"Tüm sistemler")+
        filter("Son tarih","deadlineMode",{upcoming:"Önümüzdeki 7 gün",overdue:"Gecikenler"},"Tüm kayıtlar"):"")+
      '<label>'+(module==="law"?"Günlük mevzuat kontrolü":"Tarih")+'<input name="date" type="date" value="'+h(filters.date||"")+'"></label>'+
      button("Filtreleri temizle","clear")+'</div>'+field+mebLinks+
      (metric?'<div class="yt-subline">'+button(metric.current+" / "+metric.target+" · "+MODULES[module].title,"record",metric.id,"yt-chip")+'</div>':"")+
      (filters.risk?'<div class="yt-subline">Kritik risk filtresi açık '+button("Tüm operasyon kayıtları","show-operations")+'</div>':"")+
      (linked && portalErisebilir(linked)?'<div class="yt-subline">'+button(portalLabels[module]+" aç","portal",linked)+'</div>':"")+
      '<div id="yt-sonuc" class="yt-results"></div>';
  }

  function dateLine(r) {
    if (r.module==="mebCalendar") {
      const dates = [pretty(r.date),r.dateEnd && r.dateEnd!==r.date ? pretty(r.dateEnd) : ""].filter(Boolean).join(" – ");
      return "Resmî tarih "+dates+(r.schoolDate?(r.example?" · Örnek okul etkinliği ":" · Okul etkinliği ")+pretty(r.schoolDate):"")+
        (r.followup?" · Hazırlık "+pretty(r.followup):"");
    }
    if (r.module==="mebTasks") {
      const deadline = activeDeadline(r);
      return [MEB_SYSTEMS[r.system],deadline?(r.example?"Örnek son tarih ":"Son tarih ")+pretty(deadline):
        r.deadline?"Son tarih teyit bekliyor":"Son tarih girilmedi"].filter(Boolean).join(" · ");
    }
    return scopeLabel(r)+" · "+pretty(dateOf(r));
  }
  function recordRows(records) {
    if (!records.length) return '<p class="yt-empty">Filtrelere uyan kayıt bulunamadı.</p>';
    return '<ul class="yt-records">'+records.map(r=>'<li><div>'+button(r.title,"record",r.id,"yt-record-button")+
      '<p>'+h(dateLine(r))+" · "+h(r.owner)+'</p></div><div>'+
      tag(r.status,STATUS)+tag(r.priority,PRIORITY)+'</div></li>').join("")+'</ul>';
  }
  function board(records) {
    return '<div class="yt-board">'+Object.entries(STATUS).map(([key,label])=>{
      const list=records.filter(r=>r.status===key);
      return '<section><h2>'+h(label)+' <span>'+list.length+'</span></h2>'+
        (list.length?list.map(r=>'<article>'+button(r.title,"record",r.id,"yt-record-button")+
          '<p>'+h(scopeLabel(r))+" · "+h(pretty(dateOf(r)))+'</p>'+
          '<select name="move" aria-label="'+h(r.title+" durumu")+'" data-id="'+h(r.id)+'">'+opt(STATUS,r.status)+'</select></article>').join(""):'<p class="yt-empty">Kayıt yok.</p>')+
        '</section>';
    }).join("")+'</div>';
  }
  function versions() {
    return '<ul class="yt-records">'+db.versions.map(v=>'<li><div><strong>'+h(v.action)+'</strong><p>'+h(v.title)+" · "+
      h(new Intl.DateTimeFormat("tr-TR",{dateStyle:"medium",timeStyle:"short",timeZone:"Europe/Istanbul"}).format(new Date(v.when)))+'</p></div>'+
      (v.after?button("Sürümü gör","version",v.id):"")+'</li>').join("")+'</ul>';
  }
  function renderResults() {
    const el=body.querySelector("#yt-sonuc");
    if (!el) return;
    const records=result();
    el.innerHTML='<p class="yt-count" role="status">'+records.length+' kayıt</p>'+(mode==="board"?board(records):recordRows(records));
  }
  function render() {
    body.innerHTML='<header class="yt-head yt-page-head"><div>'+button("Özete dön","back")+'<h1 tabindex="-1">Yönetim takibi</h1>'+
      '<p>'+(demo?"Sentetik okul kayıtları · ":"")+'Düzenlemeler bu tarayıcıda saklanır.</p></div><div class="yt-toolbar">'+
      (mode==="history"?"":button("CSV","csv")+button("PDF","pdf"))+
      button(mode==="official" && filters.module==="law"?"Tarama bulgusu ekle":"Yeni kayıt","new","","yt-primary")+'</div></header>'+
      '<nav class="yt-nav" aria-label="Yönetim takibi görünümleri">'+Object.entries(screens).map(([key,label])=>
        '<button class="yt-button" type="button" data-yt="screen" data-value="'+key+'" aria-pressed="'+(mode===key)+'">'+h(label)+'</button>').join("")+'</nav>'+
      (mode==="summary"?weekView():mode==="history"?versions():filterView());
    renderResults();
  }

  function sourceView(r) {
    const links=[[r.source,r.sourceName],[r.extraSource,r.extraSourceName]].filter(([link])=>externalSource(link,OFFICIAL_MODULES.includes(r.module)));
    return '<p>'+h(sourceLabels[r.sourceStatus])+'</p>'+
      (links.length?links.map(([link,label])=>anchor(externalSource(link,OFFICIAL_MODULES.includes(r.module)),label||"Kaynağı aç")).join(" "):
      (demo?'<a class="yt-link" href="#yt-kaynak-notu" data-yt="source-note">Demo çalışma notu</a>':""));
  }
  function details(r) {
    const fields=[
      ["Modül",scopeLabel(r)],["Durum",STATUS[r.status]],["Öncelik",PRIORITY[r.priority]],["Sorumlu",r.owner],
      [r.module==="law"?"Belge tarihi":"Olay tarihi",pretty(r.date)+(r.time?" · "+r.time+" TSİ":"")],
      ["Yürürlük tarihi",pretty(r.effective)],[r.module==="mebCalendar"?"Hazırlık son tarihi":"Planlanan takip",pretty(r.followup)],["Son kontrol",pretty(r.checked)]
    ];
    if (r.module==="mebCalendar") fields.push(["Resmî bitiş",pretty(r.dateEnd)],[r.example?"Örnek okul etkinliği":"Okul etkinliği",pretty(r.schoolDate)]);
    if (r.module==="mebTasks") fields.push(["Sistem",MEB_SYSTEMS[r.system]],["Son tarih",r.deadline ? pretty(r.deadline)+
      (r.example?" · Örnek":activeDeadline(r)?"":" · Teyit bekliyor"):"—"],["Dayanak belge",r.sourceReference||"—"],["Doğrulayan",r.verifier||"—"],["İşlem teyit tarihi",pretty(r.completedOn)]);
    return '<div class="yt-dialog-body"><dl class="yt-fields">'+fields.map(([label,value])=>
      '<div><dt>'+h(label)+'</dt><dd>'+h(value)+'</dd></div>').join("")+'</dl>'+
      (r.decision||r.risk?'<p class="yt-tags">'+(r.decision?'<span>Karar gerektiriyor</span>':"")+(r.risk?'<span>Operasyonel risk</span>':"")+'</p>':"")+
      (r.metric?'<p><strong>Hedef göstergesi</strong> '+r.current+' / '+r.target+'</p>':"")+
      '<section><h3>Kaynak</h3>'+sourceView(r)+'</section>'+
      (r.module==="law"?'<div class="yt-impacts">'+Object.entries(IMPACT).map(([key,label])=>'<section><h3>'+h(label)+'</h3><p>'+
      h(r.impact[key]||"Değerlendirme girilmedi.")+'</p></section>').join("")+'</div>':"")+
      '<section id="yt-kaynak-notu" tabindex="-1"><h3>Not</h3><p>'+h(r.note||"Not girilmedi.")+'</p></section><section><h3>Sonraki adım</h3><p>'+h(r.next)+'</p></section></div>';
  }
  function recordDialog(id) {
    const r=db.records.find(row=>row.id===id);
    if(!r) return;
    show(r.title,details(r)+'<footer class="yt-dialog-foot">'+
      (needsVerification(r) && (r.module!=="mebTasks" || r.sourceStatus==="unchecked")?
        button(OFFICIAL_MODULES.includes(r.module)?"Kaynağı doğrula":"Kontrolü kaydet","check",id):"")+
      (r.module==="mebTasks" && r.status!=="done"?button("İşlemi tamamla","complete",id):"")+button("Düzenle","edit",id,"yt-primary")+'</footer>');
  }
  function editForm(r, changes = {}) {
    editing=r?structuredClone(r):null;
    const module = filters.module || "agenda";
    const data={...(r||{module,scope:filters.scope||"",status:module==="law"?"verify":"pending",
      priority:"normal",date:localDay(),checked:localDay(),impact:{}}), ...changes};
    const input=(label,key,type="text",required=false,attrs="")=>'<label>'+h(label)+'<input name="'+key+'" type="'+type+
      '" value="'+h(data[key]??"")+'" '+(required?"required ":"")+attrs+'></label>';
    const area=(label,key,value)=>'<label class="yt-full">'+h(label)+'<textarea name="'+key+'" rows="2" maxlength="1600" '+
      (key==="next"?"required":"")+'>'+h(value??"")+'</textarea></label>';
    const select=(label,key,options,active,blank)=>'<label>'+h(label)+'<select name="'+key+'">'+opt(options,active,blank)+'</select></label>';
    const check=(label,key)=>'<label class="yt-check"><input type="checkbox" name="'+key+'" '+(data[key]?"checked":"")+'>'+h(label)+'</label>';
    show(r?"Kaydı düzenle":"Yeni yönetim kaydı",'<form class="yt-form"><div class="yt-dialog-body yt-form-grid">'+
      input("Başlık","title","text",true,'maxlength="160"')+select("Modül","module",data.metric?{[data.module]:modules[data.module]}:modules,data.module)+
      '<div data-yt-scope>'+select("Çalışma alanı","scope",SCOPES,data.scope,"Genel")+'</div>'+
      input("Sorumlu kişi / rol","owner","text",true,'maxlength="100"')+select("Durum","status",STATUS,data.status)+
      select("Öncelik","priority",PRIORITY,data.priority)+input("Olay / belge / resmî başlangıç","date","date",true)+input("Saat (TSİ)","time","time")+
      input("Yürürlük tarihi","effective","date")+input("Takip / hazırlık son tarihi","followup","date")+input("Son kontrol tarihi","checked","date",true)+
      '<div class="yt-full yt-form-grid" data-yt-meb-calendar>'+
        input("Resmî bitiş tarihi","dateEnd","date")+input("Okul etkinlik tarihi","schoolDate","date")+'</div>'+
      '<div class="yt-full yt-form-grid" data-yt-meb-task>'+select("Resmî sistem","system",MEB_SYSTEMS,data.system,"Sistem seçin")+
        input("İşlem son tarihi","deadline","date")+input("Dayanak belgenin tarih ve sayısı","sourceReference","text",false,'maxlength="140"')+input("İşlemi doğrulayan","verifier","text",false,'maxlength="100"')+
        '<p class="yt-full">Son tarihi dayanak belgeyle doğrulayın. Tamamlanan işlem için doğrulayan kişiyi yazın.</p></div>'+
      '<label>Kaynak bağlantısı<input type="url" name="source" value="'+h(externalSource(data.source))+'" maxlength="700" placeholder="https://"></label>'+
      input("Kaynak adı","sourceName","text",false,'maxlength="140"')+
      input("Ek kaynak bağlantısı","extraSource","url",false,'maxlength="700"')+input("Ek kaynak adı","extraSourceName","text",false,'maxlength="140"')+
      '<div class="yt-full yt-tags">'+check("Karar gerektiriyor","decision")+check("Operasyonel risk","risk")+'</div>'+
      (data.metric?input("Mevcut","current","number",true,'min="0" max="100000"')+input("Hedef","target","number",true,'min="1" max="100000"'):"")+
      '<div class="yt-full yt-form-grid" data-yt-impacts>'+Object.entries(IMPACT).map(([key,label])=>area(label,"impact-"+key,data.impact[key])).join("")+'</div>'+
      area("Not","note",data.note)+area("Sonraki adım","next",data.next)+'<p class="yt-full yt-error" role="alert"></p></div>'+
      '<footer class="yt-dialog-foot">'+button("Vazgeç",r?"record":"close",r?.id||"")+
      '<button class="yt-button yt-primary" type="submit">Kaydet</button></footer></form>');
    syncFormScope(popup.querySelector("form"));
  }
  function syncFormScope(form) {
    const module=form.elements.module.value;
    const field=form.elements.scope;
    const options=Object.fromEntries((scopes[module]||[]).map(key=>[key,SCOPES[key]]));
    field.innerHTML=opt(options,field.value,"Genel");
    form.querySelector("[data-yt-scope]").hidden=!scopes[module];
    form.querySelector("[data-yt-impacts]").hidden=module!=="law";
    form.querySelector("[data-yt-meb-calendar]").hidden=module!=="mebCalendar";
    form.querySelector("[data-yt-meb-task]").hidden=module!=="mebTasks";
  }
  function save(r, expected, action) {
    refresh();
    const before=db.records.find(row=>row.id===r.id)||null;
    if (expected && JSON.stringify(expected)!==JSON.stringify(before)) {
      say("Kayıt başka bir sekmede güncellendi. Son sürüm açıldı.");
      recordDialog(r.id);
      return false;
    }
    db=saveRevision(db,r,before,action,crypto.randomUUID(),new Date().toISOString());
    storageReady=writeStore(uid,db,options);
    say(storageReady?action:"Kayıt bu oturum için güncellendi. Tarayıcı depolaması kullanılamıyor.");
    render();
    return true;
  }
  popup.addEventListener("submit", e=>{
    const form=e.target;
    if (!form.matches(".yt-form")) return;
    e.preventDefault();
    refresh();
    const d=new FormData(form), v=key=>String(d.get(key)||"").trim();
    const error=form.querySelector(".yt-error");
    const module=editing?.metric ? editing.module : v("module");
    const law=module==="law";
    const official=OFFICIAL_MODULES.includes(module);
    const calendar=module==="mebCalendar";
    const task=module==="mebTasks";
    const source=externalSource(v("source"),official);
    const extraSource=externalSource(v("extraSource"),official);
    if (!v("title") || !v("owner") || !v("next") || !validDay(v("date")) || !validDay(v("checked")) ||
        ["effective","followup"].some(key=>v(key)&&!validDay(v(key)))) {
      error.textContent="Başlık, sorumlu, tarihler ve sonraki adımı kontrol edin.";return;
    }
    if ((official && !source) || (v("source")&&!source) || (v("extraSource")&&!extraSource)) {
      error.textContent=official?"Resmî gov.tr kaynak bağlantısı girin.":"Kaynak bağlantısı https:// ile başlamalı.";return;
    }
    if (calendar && ((v("dateEnd") && (!validDay(v("dateEnd")) || v("dateEnd")<v("date"))) ||
        (v("schoolDate") && !validDay(v("schoolDate"))) ||
        (v("schoolDate") && v("followup") && v("followup")>v("schoolDate")))) {
      error.textContent="Resmî tarih aralığını ve okulun hazırlık tarihini kontrol edin.";return;
    }
    if (task && (!Object.hasOwn(MEB_SYSTEMS,v("system")) ||
        (v("deadline") && !validDay(v("deadline"))) || (v("status")==="done" && !v("verifier")))) {
      error.textContent="Sistemi seçin ve tamamlanan işlem için doğrulayan kişiyi girin.";return;
    }
    if (task && v("deadline") && !editing?.example && !v("sourceReference")) {
      error.textContent="Son tarih için dayanak yazının tarihini ve sayısını girin.";return;
    }
    if (law && !editing && db.records.some(r=>r.module==="law" && r.source===source &&
        r.title.toLocaleLowerCase("tr-TR")===v("title").toLocaleLowerCase("tr-TR"))) {
      error.textContent="Bu başlık ve kaynakla bir mevzuat kaydı zaten var.";return;
    }
    const id=editing?.id||"D-"+crypto.randomUUID();
    const previousSource=externalSource(editing?.source,official);
    const existingLinks=source===previousSource && extraSource===externalSource(editing?.extraSource,official);
    const r={...editing,id,module,scope:v("scope"),title:v("title"),owner:v("owner"),status:v("status"),priority:v("priority"),
      date:v("date"),time:v("time"),effective:v("effective"),followup:v("followup"),checked:v("checked"),note:v("note"),next:v("next"),
      source:source||(demo?"#kaynak/"+id:""),sourceName:source?(v("sourceName")||"Kaynak bağlantısı"):demo?"Demo çalışma notu":"",
      extraSource,extraSourceName:extraSource?(v("extraSourceName")||"Ek kaynak"):"",
      sourceStatus:existingLinks&&editing&&(!task || (v("deadline")===(editing.deadline||"") && v("sourceReference")===(editing.sourceReference||"")))?editing.sourceStatus:source?"unchecked":demo?"sample":"none",
      dateEnd:calendar?v("dateEnd"):"", schoolDate:calendar?v("schoolDate"):"",
      system:task?v("system"):"", deadline:task?v("deadline"):"",
      sourceReference:task?v("sourceReference"):"",example:(task||calendar)&&Boolean(editing?.example),verifier:task&&v("status")==="done"?v("verifier"):"",
      completedOn:task&&v("status")==="done"?(editing?.completedOn||localDay()):"",
      decision:d.has("decision")||module==="decisions",risk:d.has("risk"),
      impact:Object.fromEntries(Object.keys(IMPACT).map(key=>[key,law?v("impact-"+key):""]))};
    if (r.metric) { r.current=Number(v("current")); r.target=Number(v("target")); }
    if (save(r,editing,editing?"Kayıt güncellendi":"Yeni kayıt oluşturuldu")) recordDialog(id);
  });

  function versionDialog(v) {
    if (!v?.after) return;
    show("Kayıt sürümü",details(v.after)+
      '<footer class="yt-dialog-foot">'+button("Bu sürümü geri yükle","restore",v.id,"yt-primary")+'</footer>');
  }
  async function exportView(format) {
    const { exportPDF, exportCSV } = await import("./disa-aktar.mjs?v=3");
    const r=weekReport(db.records,week);
    const records=mode==="summary"?[...new Map([...r.scheduled,...r.overdue].map(row=>[row.id,row])).values()]:result();
    const title=mode==="summary"?"Haftalık yönetim özeti":modules[filters.module]||screens[mode];
    const summary=mode==="summary"?{...r,period:pretty(week)+" – "+pretty(r.end),stats:r.scheduled.length+" planlı · "+r.overdue.length+" devreden"}:null;
    if(format==="pdf") exportPDF(title,records,summary,options);
    else exportCSV(records);
    say(format.toUpperCase()+" hazırlandı.");
  }
  const actions={
    back: geri,
    close: ()=>popup.close(),
    screen:value=>{refresh();mode=value;filters=value==="official"?{module:"law"}:{};render();},
    "official-tab":value=>{
      filters={module:value,...(value==="mebCalendar"?{year:initialYear()}:{})};
      render();
    },
    new:()=>editForm(null),
    record:recordDialog,
    edit:id=>editForm(db.records.find(r=>r.id===id)),
    clear:()=>{filters=mode==="official"?{module:filters.module}:{};render();},
    complete:id=>{
      const r=db.records.find(row=>row.id===id);
      if(r?.module==="mebTasks") editForm(r,{status:"done"});
    },
    "show-operations":()=>{filters={module:"operations"};render();},
    prev:()=>{week=shift(week,-7);render();},
    next:()=>{week=shift(week,7);render();},
    portal:portalAc,
    version:id=>versionDialog(db.versions.find(v=>v.id===id)),
    restore:id=>{
      const v=db.versions.find(item=>item.id===id);
      if(v?.after&&save(v.after,null,"Kayıt sürümü geri yüklendi")) recordDialog(v.after.id);
    },
    "source-note":()=>popup.querySelector("#yt-kaynak-notu")?.focus(),
    check:id=>{
      const r=db.records.find(row=>row.id===id);
      if(r&&save({...r,checked:localDay(),sourceStatus:r.sourceStatus==="unchecked"?"verified":r.sourceStatus,
        status:r.status==="verify"?(r.module==="mebTasks"?"verify":r.module==="law"?"pending":"done"):r.status},r,"Doğrulama kaydedildi")) recordDialog(id);
    },
    csv:()=>exportView("csv").catch(()=>say("CSV oluşturulamadı.")),
    pdf:()=>exportView("pdf").catch(()=>say("PDF oluşturulamadı."))
  };
  kok.addEventListener("click",e=>{
    const b=e.target.closest("[data-yt]");
    if(!b || !Object.hasOwn(actions,b.dataset.yt)) return;
    e.preventDefault();
    actions[b.dataset.yt](b.dataset.value);
    if (!popup.open && !b.isConnected && kok.isConnected) {
      const next=[...body.querySelectorAll("[data-yt]")].find(el=>el.dataset.yt===b.dataset.yt&&el.dataset.value===b.dataset.value);
      next?.focus();
    }
  });
  kok.addEventListener("input",e=>{
    if(e.target.name==="q" && body.contains(e.target)) {filters.q=e.target.value;renderResults();}
  });
  kok.addEventListener("change",e=>{
    const el=e.target, name=el.name;
    if(popup.contains(el)) {
      if(name==="module") syncFormScope(el.form);
      return;
    }
    if(name==="move") {
      const r=db.records.find(row=>row.id===el.dataset.id);
      if(r&&Object.hasOwn(STATUS,el.value)&&r.status!==el.value) {
        if(r.module==="mebTasks"&&el.value==="done") {
          el.value=r.status;
          editForm(r,{status:"done"});
          return;
        }
        const reset = r.module==="mebTasks"?{verifier:"",completedOn:""}:{};
        save({...r,...reset,status:el.value},r,"Görev durumu güncellendi");
        [...body.querySelectorAll('[name="move"]')].find(item=>item.dataset.id===r.id)?.focus();
      }
      return;
    }
    if(name==="week") {
      if(validDay(el.value)) {week=monday(el.value);render();}
      return;
    }
    if(name==="module") {
      filters={...filters,module:el.value,scope:"",impact:"",risk:false};
      render();
      body.querySelector('[name="module"]')?.focus();
    } else if(["status","priority","owner","scope","date","impact","year","system","deadlineMode"].includes(name)) {
      filters[name]=el.value;renderResults();
    }
  });

  render();
  if(ilkGorunum) body.querySelector("h1")?.focus({preventScroll:true});
  if(initialRecord) recordDialog(initialRecord.id);
}

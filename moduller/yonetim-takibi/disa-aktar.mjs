import {STATUS, PRIORITY, MODULES, IMPACT, MEB_SYSTEMS} from "./veri.mjs?v=2";
import {fmt, dateOf, scopeLabel, sourceLabels, activeDeadline} from "./model.mjs?v=3";

const sourceText = source => source?.startsWith("#") ? "Portal demo çalışma notu · " + source.slice(8) : (source || "");
const csvValue = value => {
  const s = String(value ?? "");
  const safe = /^[\u0000-\u0020]*[=+@-]|^[\t\r\n]/.test(s) ? "'" + s : s;
  return '"' + safe.replaceAll('"','""') + '"';
};

function download(blob, filename) {
  const href = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = href;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(href),30000);
}

const columns = ["Kimlik","Başlık","Modül","Çalışma alanı","Durum","Öncelik","Olay / belge tarihi","Saat (TSİ)","Yürürlük tarihi","Planlanan takip","Sorumlu","Son kontrol","Kaynak durumu","Kaynak adı","Kaynak bağlantısı","Ek kaynak adı","Ek kaynak bağlantısı","Not","Sonraki adım","Karar gerektiriyor","Operasyonel risk","Kayıt etkisi","Görevlendirme etkisi","Okul işleyişi etkisi","Mevcut","Hedef","Resmî bitiş","Okul etkinliği","MEB sistemi","İşlem son tarihi","Son tarih durumu","Dayanak yazı","Doğrulayan","İşlem teyit tarihi"];

function deadlineLabel(r) {
  if (!r.deadline) return "";
  return r.example?"Örnek":activeDeadline(r)?"Doğrulandı":"Teyit bekliyor";
}
function row(r) {
  return [r.id,r.title,MODULES[r.module].title,scopeLabel(r),STATUS[r.status],PRIORITY[r.priority],r.date,r.time,r.effective,r.followup,r.owner,r.checked,sourceLabels[r.sourceStatus],r.sourceName,sourceText(r.source),r.extraSourceName,sourceText(r.extraSource),r.note,r.next,r.decision?"Evet":"Hayır",r.risk?"Evet":"Hayır",r.impact.registration,r.impact.staffing,r.impact.operations,r.current,r.target,r.dateEnd,r.schoolDate,MEB_SYSTEMS[r.system],r.deadline,deadlineLabel(r),r.sourceReference,r.verifier,r.completedOn];
}
export function exportCSV(records) {
  const lines = [columns,...records.map(row)].map(values=>values.map(csvValue).join(";"));
  download(new Blob(["\uFEFF",lines.join("\r\n")],{type:"text/csv;charset=utf-8;"}),"Bir_Cicek_Yonetim.csv");
}

function pdfBlob(pages) {
  const chunks = [];
  const offsets = [0];
  const encoder = new TextEncoder();
  let length = 0;
  function append(value) {
    const bytes = typeof value === "string" ? encoder.encode(value) : value;
    length += bytes.length;
    chunks.push(bytes);
  }
  function obj(id, text, bytes) {
    offsets[id] = length;
    append(id+" 0 obj\n"+text);
    if (bytes) { append("\nstream\n"); append(bytes); append("\nendstream"); }
    append("\nendobj\n");
  }
  append("%PDF-1.4\n");
  obj(1,"<< /Type /Catalog /Pages 2 0 R >>");
  obj(2,"<< /Type /Pages /Count "+pages.length+" /Kids ["+pages.map((_,i)=>(3+i*3)+" 0 R").join(" ")+"] >>");
  pages.forEach((bytes,i)=>{
    const n=3+i*3;
    obj(n,"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Image "+(n+2)+" 0 R >> >> /Contents "+(n+1)+" 0 R >>");
    const command=encoder.encode("q 595 0 0 842 0 0 cm /Image Do Q");
    obj(n+1,"<< /Length "+command.length+" >>",command);
    obj(n+2,"<< /Type /XObject /Subtype /Image /Width 1190 /Height 1684 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length "+bytes.length+" >>",bytes);
  });
  const start = length;
  append("xref\n0 "+offsets.length+"\n0000000000 65535 f \n");
  for (const offset of offsets.slice(1)) append(String(offset).padStart(10,"0")+" 00000 n \n");
  append("trailer\n<< /Size "+offsets.length+" /Root 1 0 R >>\nstartxref\n"+start+"\n%%EOF");
  return new Blob(chunks,{type:"application/pdf"});
}

export function exportPDF(title, records, summary = null, {demo = true} = {}) {
  const canvas = document.createElement("canvas");
  canvas.width=1190; canvas.height=1684;
  const ctx=canvas.getContext("2d");
  const pages=[];
  let y=0;
  function finish() {
    ctx.fillStyle="#53695e"; ctx.font="22px sans-serif";
    ctx.fillText("Bir Çiçek Koleji Anaokulu"+(demo?" · Demo":"")+"  |  "+(pages.length+1),70,1626);
    const encoded=canvas.toDataURL("image/jpeg",0.88).split(",")[1];
    pages.push(Uint8Array.from(atob(encoded),char=>char.charCodeAt(0)));
  }
  function page() {
    ctx.fillStyle="#ffffff"; ctx.fillRect(0,0,1190,1684);
    ctx.fillStyle="#143629"; ctx.fillRect(0,0,1190,148);
    ctx.fillStyle="#e1efab"; ctx.font="bold 25px sans-serif";
    ctx.fillText("BİR ÇİÇEK KOLEJİ ANAOKULU",70,53);
    ctx.fillStyle="#ffffff"; ctx.font="bold 36px sans-serif";
    ctx.fillText(title,70,106,1050);
    y=206;
  }
  function line(text, size=26, color="#263b31", weight="normal") {
    ctx.font=weight+" "+size+"px sans-serif";
    const max=1050;
    const wrap=[];
    for (const part of String(text).split("\n")) {
      let current="";
      for (const word of part.split(/\s+/)) {
        const candidate=(current+" "+word).trim();
        if (ctx.measureText(candidate).width<=max) {current=candidate; continue;}
        if(current) wrap.push(current);
        current="";
        for(const c of word) {
          if (ctx.measureText(current+c).width>max) {wrap.push(current); current="";}
          current+=c;
        }
      }
      wrap.push(current);
    }
    for (const text of wrap) {
      if (y>1560) {finish();page();}
      ctx.font=weight+" "+size+"px sans-serif";
      ctx.fillStyle=color;
      ctx.fillText(text,70,y);
      y+=size+13;
    }
  }
  page();
  line((demo?"Sentetik okul verileri · ":"")+records.length+" kayıt",24,"#52675b");
  if(summary) {
    line(summary.period+"  |  "+summary.stats,26,"#265441","bold");
    for(const [label,items] of [["Karar bekleyenler",summary.decisions],["Kritik riskler",summary.risks],["Öncelikli adımlar",summary.top]]) {
      y+=13;line(label,28,"#265441","bold");
      if (!items.length) line("Bu hafta kayıt yok.",24);
      items.forEach((r,i)=>line((i+1)+". "+(label==="Öncelikli adımlar"?r.next:r.title)+" · "+r.owner+" · "+fmt(dateOf(r)),24));
    }
  }
  for (const r of records) {
    if (y>1400) {finish();page();}
    y+=24;
    line(r.title,32,"#173c2c","bold");
    line([r.id,scopeLabel(r),STATUS[r.status],PRIORITY[r.priority]].join("  ·  "),24,"#426658");
    line("Olay / belge "+fmt(r.date,{dateStyle:"medium"})+(r.time?" "+r.time+" TSİ":"")+(r.effective?"  ·  Yürürlük "+fmt(r.effective,{dateStyle:"medium"}):"")+(r.followup?"  ·  Takip "+fmt(r.followup,{dateStyle:"medium"}):""),24);
    line("Sorumlu "+r.owner+"  ·  Son kontrol "+fmt(r.checked,{dateStyle:"medium"}),24);
    line("Kaynak  "+r.sourceName+"  ·  "+sourceLabels[r.sourceStatus],23);
    line(sourceText(r.source),21,"#386655");
    if(r.dateEnd) line("Resmî bitiş  "+fmt(r.dateEnd),23);
    if(r.schoolDate) line("Okul etkinliği  "+fmt(r.schoolDate),23);
    if(r.system) line(MEB_SYSTEMS[r.system]+(r.deadline?" · Son tarih "+fmt(r.deadline)+" ("+deadlineLabel(r)+")":""),23);
    if(r.sourceReference) line("Dayanak yazı  "+r.sourceReference,23);
    if(r.verifier && r.completedOn) line("Doğrulayan  "+r.verifier+" · "+fmt(r.completedOn),23);
    if(r.extraSource) {line(r.extraSourceName,23);line(sourceText(r.extraSource),21,"#386655");}
    if(r.note) line("Not  "+r.note,24);
    line("Sonraki adım  "+r.next,24,"#315842","bold");
    if (r.risk || r.decision) line([r.risk?"Operasyonel risk":"",r.decision?"Karar gerektiriyor":""].filter(Boolean).join(" · "),23);
    if(r.metric) line("Mevcut "+r.current+"  ·  Hedef "+r.target,24);
    for (const [key,label] of Object.entries(IMPACT)) if (r.impact[key]) line(label+"  "+r.impact[key],23);
  }
  finish();
  download(pdfBlob(pages),"Bir_Cicek_Yonetim.pdf");
}

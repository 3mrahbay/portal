import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { installedPwa, assertPrecachedImport, assertPwaBootstrap } from "./helpers/portal-pwa.mjs";
import { externalSource, validDay, findRecords, newStore, readStore, saveRevision, writeStore, weekReport, defaultWeek, activeDeadline, mebDeadlineSummary, yonetimMebTakvimKayitlari } from "../moduller/yonetim-takibi/model.mjs";

test("haftalık özet durum değişince karar, risk ve sonraki adımları yeniden derler", () => {
  const db=newStore();
  const roof=db.records.find(r=>r.id==="OPS-01");
  const before=weekReport(db.records,defaultWeek());
  assert.ok(before.decisions.includes(roof));
  assert.ok(before.risks.includes(roof));
  assert.equal(before.top[0],roof);
  const changed=saveRevision(db,{...roof,status:"done"},roof,"Tamamlandı","surum-1","2026-12-06T12:00:00Z");
  const after=weekReport(changed.records,defaultWeek());
  assert.equal(after.decisions.length,before.decisions.length-1);
  assert.equal(after.risks.length,before.risks.length-1);
  assert.equal(after.top.length,5);
  assert.equal(changed.versions[0].before.status,"active");
  assert.equal(changed.versions[0].after.status,"done");
  assert.equal(roof.status,"active");
});

test("resmî mevzuat bağlantısı ve tarih doğrulanır", () => {
  assert.ok(externalSource("https://ookgm.meb.gov.tr/",true));
  assert.ok(externalSource("https://www.resmigazete.gov.tr/",true));
  assert.equal(externalSource("https://ookgm.meb.gov.tr.example.test/",true),"");
  assert.equal(externalSource("https://emrah@ookgm.meb.gov.tr/",true),"");
  assert.equal(externalSource("javascript:alert(1)"),"");
  assert.equal(validDay("2026-02-30"),false);
  assert.equal(validDay("2028-02-29"),true);
});

test("Türkçe arama, çalışma alanı, doğrulama ve mevzuat etkisi filtreleri birlikte çalışır", () => {
  const records=newStore().records;
  assert.deepEqual(findRecords(records,{q:"cati izolasyon",module:"operations"}).map(r=>r.id),["OPS-01"]);
  assert.deepEqual(findRecords(records,{scope:"billing",mode:"verify"}).map(r=>r.id),["TEK-04"]);
  assert.deepEqual(findRecords(records,{module:"law",impact:"staffing",date:"2026-07-31"}).map(r=>r.id),["MEB-02"]);
  assert.equal(findRecords(records,{module:"decisions"}).length,4);
  assert.ok(findRecords(records,{scope:"bcdm"}).length>=5);
});

test("demo kayıtları hesap başına ayrı saklanır", () => {
  const previous=Object.getOwnPropertyDescriptor(globalThis,"localStorage");
  const store=new Map();
  try {
    Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{setItem:(k,v)=>store.set(k,v),getItem:k=>store.get(k)??null}});
    const a=newStore(), b=newStore();
    a.records[0].title="A hesabının sentetik kaydı";
    b.records[0].title="B hesabının sentetik kaydı";
    a.records=a.records.filter(r=>!["mebTasks","mebCalendar"].includes(r.module));
    assert.equal(writeStore("sentetik-a",a),true);
    assert.equal(writeStore("sentetik-b",b),true);
    assert.equal(readStore("sentetik-a").records[0].title,a.records[0].title);
    assert.equal(readStore("sentetik-b").records[0].title,b.records[0].title);
    assert.equal(readStore("sentetik-c"),null);
    const renewed=readStore("sentetik-a");
    assert.equal(renewed.records.filter(r=>r.id==="MEB-IS-01").length,1);
    assert.equal(writeStore("sentetik-a",renewed),true);
    assert.equal(readStore("sentetik-a").records.length,renewed.records.length);
  } finally {
    if(previous) Object.defineProperty(globalThis,"localStorage",previous);
    else delete globalThis.localStorage;
  }
});

test("Özet, Portal izinleri, yönetim çalışma alanı ve PWA bağlantıları birlikte gelir", async () => {
  const read=name=>readFile(new URL("../"+name,import.meta.url),"utf8");
  const html=await read("index.html");
  assert.match(html,/currentUser === kullanici && !!kullanici\?\.uid && yonetimGundemiGorebilirMi\(\)/);
  assert.match(html,/if \(!guncel\(\) \|\| !modulErisim\(key\)\) return;/);
  assert.match(html, /data-modul="yonetimTakibi"/);
  assert.match(html, /yonetimTakibi: YONETIM_ROLLERI/);
  assert.match(html, /id="tab-yonetimTakibi"/);
  assert.match(html, /yonetimMebTakvimKayitlari\(kullanici.uid,\{ demo: false \}\)/);
  assert.match(html, /yonetimTakibiKur\(kok, \{\s*uid: kullanici.uid,\s*demo: false/);
  assert.match(html, /yonetimTakibiOzet\(kok, \{\s*uid: kullanici.uid,\s*demo: false/);
  assert.match(html,/\$\{gundemGorunur \? `<section id="yonetimTakibiOzet"/);
  const pwa=await installedPwa();
  await assertPwaBootstrap(pwa);
  assertPrecachedImport(pwa,"index.html","moduller/yonetim-takibi/panel.mjs");
  assertPrecachedImport(pwa,"index.html","moduller/yonetim-takibi/model.mjs");
  for(const path of ["model.mjs","veri.mjs","disa-aktar.mjs"]) {
    assertPrecachedImport(pwa,"moduller/yonetim-takibi/panel.mjs","moduller/yonetim-takibi/"+path);
  }
  assert.ok(pwa.precache.includes("./stil/yonetim-takibi.css?v=2"));
});


test("yıllık MEB takvimi eğitim yılı ve resmî tarih aralığıyla filtrelenir", () => {
  const { records } = newStore();
  const selection=findRecords(records,{module:"mebCalendar",year:"2026",date:"2026-12-14"});
  assert.deepEqual(selection.map(r=>[r.date,r.dateEnd,r.followup,r.schoolDate]),
    [["2026-12-12","2026-12-18","2026-12-11","2026-12-15"]]);
  assert.equal(findRecords(records,{module:"mebCalendar",year:"2027"}).length,0);
  assert.equal(findRecords(records,{module:"mebTasks",system:"mebbis"}).length,1);
});

test("örnek ve teyitli tarihler Özet'e gelir, doğrulanmamış veya tamamlanmış işler hatırlatılmaz", () => {
  const { records } = newStore();
  const task={module:"mebTasks",deadline:"2026-12-10",owner:"Yönetim",title:"Yeni görev",
    status:"pending",priority:"normal",source:"https://ookgm.meb.gov.tr/",sourceReference:"Örnek test yazısı 10",
    sourceStatus:"unchecked"};
  assert.equal(activeDeadline(task),"");
  assert.equal(activeDeadline({...task,sourceStatus:"verified",sourceReference:""}),"");
  assert.equal(activeDeadline({...task,sourceStatus:"verified",source:"https://example.test/"}),"");
  const {overdue,upcoming}=mebDeadlineSummary([...records,task,{...task,sourceStatus:"verified",
    status:"done"}],"2026-12-06");
  assert.deepEqual(overdue.map(r=>r.id),["MEB-IS-02"]);
  assert.deepEqual(upcoming.map(r=>r.id),["MEB-IS-01"]);
  assert.equal(activeDeadline({...task,sourceStatus:"verified"}),"2026-12-10");
});

test("takvim işaretleri resmî aralık veya hazırlık yerine okul günü ve doğrulanmış son tarihleri kullanır", () => {
  const list=yonetimMebTakvimKayitlari("sentetik-takvim");
  assert.deepEqual(list.map(r=>[r.tip,r.tarih,r.kaynakId]),[
    ["mebEtkinligi","2026-12-15","MEB-TAK-03"],
    ["resmiSonTarih","2026-12-09","MEB-IS-01"],
    ["resmiSonTarih","2026-12-04","MEB-IS-02"]
  ]);
  assert.ok(list.every(r=>r.baslik.startsWith("Örnek · ")));
});


test("canlı Portal örnek görevleri açmaz, resmî takvim referanslarını korur", () => {
  const live={demo:false};
  const records=newStore(live).records;
  assert.ok(records.length > 0 && records.every(r=>r.module==="mebCalendar" && r.sourceStatus==="verified"));
  assert.ok(records.every(r=>!r.example && !r.schoolDate && !r.followup));
  assert.deepEqual(mebDeadlineSummary(records,"2026-12-06"),{overdue:[],upcoming:[]});
  assert.deepEqual(yonetimMebTakvimKayitlari("sentetik-canli",live),[]);
  const original=Object.getOwnPropertyDescriptor(globalThis,"localStorage");
  const cache=new Map();
  try {
    Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{setItem:(k,v)=>cache.set(k,v),getItem:k=>cache.get(k)??null}});
    assert.equal(writeStore("yonetim-hesabi",newStore()),true);
    assert.equal(readStore("yonetim-hesabi",live),null);
    const schoolDate="2026-12-15";
    const edit={...records.find(r=>r.id==="MEB-TAK-03"),schoolDate};
    assert.equal(writeStore("yonetim-hesabi",{records:[edit],versions:[]},live),true);
    assert.deepEqual(yonetimMebTakvimKayitlari("yonetim-hesabi",live).map(r=>[r.tarih,r.baslik]),
      [[schoolDate,"Tutum, Yatırım ve Türk Malları Haftası"]]);
    assert.ok(readStore("yonetim-hesabi").records.some(r=>r.id==="MEB-IS-01"));
  } finally {
    if(original) Object.defineProperty(globalThis,"localStorage",original);
    else delete globalThis.localStorage;
  }
});

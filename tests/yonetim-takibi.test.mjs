import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { installedPwa, assertPrecachedImport, assertPwaBootstrap } from "./helpers/portal-pwa.mjs";
import { externalSource, validDay, findRecords, newStore, readStore, saveRevision, writeStore, weekReport, defaultWeek } from "../moduller/yonetim-takibi/model.mjs";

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
    assert.equal(writeStore("sentetik-a",a),true);
    assert.equal(writeStore("sentetik-b",b),true);
    assert.equal(readStore("sentetik-a").records[0].title,a.records[0].title);
    assert.equal(readStore("sentetik-b").records[0].title,b.records[0].title);
    assert.equal(readStore("sentetik-c"),null);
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
  assert.match(html,/\$\{gundemGorunur \? `<section id="yonetimTakibiOzet"/);
  const pwa=await installedPwa();
  await assertPwaBootstrap(pwa);
  assertPrecachedImport(pwa,"index.html","moduller/yonetim-takibi/panel.mjs");
  for(const path of ["model.mjs","veri.mjs","disa-aktar.mjs"]) {
    assertPrecachedImport(pwa,"moduller/yonetim-takibi/panel.mjs","moduller/yonetim-takibi/"+path);
  }
  assert.ok(pwa.precache.includes("./stil/yonetim-takibi.css?v=1"));
});

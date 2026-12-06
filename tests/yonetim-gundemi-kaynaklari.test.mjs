import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { gundemOzetSatiri, gundemTakvimKayitlari } from "../moduller/yonetim-gundemi.mjs?v=2";
import { kitapKulubuTakvimKayitlari, sonOkulDuyurusu, takvimVeKitapKayitlariniBirlestir } from "../moduller/yonetim-gundemi-kaynaklari.mjs";
import { installedPwa, assertPrecachedImport } from "./helpers/portal-pwa.mjs";

const aralik = { baslangic:"2026-12-01", bitis:"2026-12-31" };
const toplantilar = [
  {title:"Örnek Aralık Okuması", date:"2026-12-30T19:00:00+03:00", status:"active", purpose:"Yalnızca kaynak kaydı"},
  {title:"Arşiv okuması", date:"2026-12-20T11:00:00+03:00", status:"archived"},
  {title:"Tarihi yok", status:"active"},
  {title:"Ocak okuması", date:"2026-12-31T22:30:00Z", status:"active"},
  {title:"Geç saat okuması", date:"2026-12-30T22:30:00Z", status:"active"}
];

test("yalnızca görünür aralıkta olan aktif buluşmaları İstanbul saatiyle aktarır", () => {
  const liste = kitapKulubuTakvimKayitlari(toplantilar, aralik);
  assert.deepEqual(liste.map(r => [r.kitapAdi,r.tarih,r.baslangicSaat]), [
    ["Örnek Aralık Okuması","2026-12-30","19:00"],
    ["Geç saat okuması","2026-12-31","01:30"]
  ]);
  assert.equal(liste[0].tip,"kitapKulubu");
  assert.equal(liste[0].sabit,true);
  assert.equal("purpose" in liste[0],false);
});

test("aynı genel takvim kaydını ayıklar, ayrı hazırlık toplantısını ve sınıf etkinliğini korur", () => {
  const kitaplar=kitapKulubuTakvimKayitlari(toplantilar,aralik);
  const Gun = "2026-12-30";
  const liste=takvimVeKitapKayitlariniBirlestir([
    {baslik:"Anneler Kitap Kulübü", tarih:Gun, baslangicSaat:"19:00", hedefTur:"tumOkul"},
    {baslik:"Kitap Kulübü · Örnek Aralık Okuması", tarih:Gun, baslangicSaat:"19:00"},
    {baslik:"Kitap Kulübü hazırlık toplantısı", tarih:Gun, baslangicSaat:"19:00"},
    {baslik:"Sınıf etkinliği", tarih:Gun, baslangicSaat:"19:00", hedefTur:"sinif"},
    {baslik:"Veli toplantısı", tarih:Gun, baslangicSaat:"19:00"}
  ],kitaplar);
  assert.deepEqual(liste.map(r=>r.baslik),["Kitap Kulübü hazırlık toplantısı","Sınıf etkinliği","Veli toplantısı",
    "Kitap Kulübü · Örnek Aralık Okuması","Kitap Kulübü · Geç saat okuması"]);
});

test("son okul duyurusu bireysel, sınıfa özel veya arşivdeki verileri göstermez", () => {
  const liste=[
    {baslik:"Okul duyurusu", hedefTur:"tumOkul", olusturuldu:"2026-12-03T21:00:00Z"},
    {baslik:"Eski duyuru", hedefTur:"tumOkul", olusturuldu:"2026-12-03T18:00:00Z"},
    {baslik:"Arşiv", hedefTur:"tumOkul", olusturuldu:"2026-12-05T19:00:00Z", arsiv:true},
    {baslik:"Özel kayıt", hedefTur:"ogrenci", olusturuldu:"2026-12-06T20:00:00Z"}
  ];
  const duyuru=sonOkulDuyurusu(liste);
  assert.deepEqual(Object.keys(duyuru),["baslik","zaman","tarih"]);
  assert.equal(duyuru.baslik,"Okul duyurusu");
  assert.equal(duyuru.tarih,"2026-12-04");
});

test("kapalı çubuk açılışta son duyuruyu, seçili günde buluşmayı gösterir", () => {
  const takvim=gundemTakvimKayitlari(kitapKulubuTakvimKayitlari(toplantilar,aralik),aralik.baslangic,aralik.bitis);
  const duyuru={baslik:"Veli Akademisi"};
  assert.equal(gundemOzetSatiri(takvim,duyuru,"2026-12-06","2026-12-06"),"Son duyuru · Veli Akademisi");
  assert.equal(gundemOzetSatiri(takvim,duyuru,"2026-12-30","2026-12-06"),"19:00 · Kitap Kulübü · Örnek Aralık Okuması");
});

test("Portal mevcut kaynaklardan sınırlandırılmış, salt okunur takvim ve okul duyurusu yükler", async () => {
  const html=await readFile(new URL("../index.html",import.meta.url),"utf8");
  const slice=html.slice(html.indexOf("async function yonetimTakvimKitaplariniOku"),html.indexOf("function takvimResmiTatilleri"));
  assert.match(slice,/collection\(db, "kitapKulubu"\)[\s\S]*where\("date", ">=", altSinir\)[\s\S]*limit\(100\)/);
  assert.match(slice,/collection\(db, "duyurular"\)[\s\S]*where\("hedefTur", "==", "tumOkul"\)/);
  assert.doesNotMatch(slice,/\b(?:setDoc|updateDoc|addDoc|deleteDoc)\b/);
  const pwa=await installedPwa();
  assertPrecachedImport(pwa,"index.html","moduller/yonetim-gundemi-kaynaklari.mjs");
  assertPrecachedImport(pwa,"moduller/yonetim-gundemi-kaynaklari.mjs","moduller/yonetim-gundemi.mjs");
});

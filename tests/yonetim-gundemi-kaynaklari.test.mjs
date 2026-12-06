import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { gundemGunNoktalari, gundemOzetSatiri, gundemTakvimKayitlari } from "../moduller/yonetim-gundemi.mjs?v=5";
import { danismaRandevulariTakvimKayitlari, kitapKulubuTakvimKayitlari, okulRandevulariTakvimKayitlari, sonOkulDuyurusu, takvimVeKitapKayitlariniBirlestir } from "../moduller/yonetim-gundemi-kaynaklari.mjs";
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
  assert.match(slice, /api\.yonetimKutusu\(\)/);
  assert.match(slice, /veri\?\.kapsam !== "okul"/);
  assert.match(slice, /modulErisim\("danismaRandevu"\)[\s\S]*collection\(db, "danismaRandevulari"\)[\s\S]*where\("tarih", ">=", kapsam\.baslangic\)/);
  assert.doesNotMatch(slice, /randevuSlotlari|gorusmeNotlari|personelKutusu/);
  assert.doesNotMatch(slice,/\b(?:setDoc|updateDoc|addDoc|deleteDoc)\b/);
  const pwa=await installedPwa();
  assertPrecachedImport(pwa,"index.html","moduller/yonetim-gundemi-kaynaklari.mjs");
  assertPrecachedImport(pwa,"moduller/yonetim-gundemi-kaynaklari.mjs","moduller/yonetim-gundemi.mjs");
});


test("okul randevuları İstanbul gününe çevrilir ve yalnız saat, tür ve durum taşır", () => {
  const sabah=Date.parse("2026-12-07T09:00:00+03:00");
  const gece=Date.parse("2026-12-06T22:15:00Z");
  const liste=okulRandevulariTakvimKayitlari([
    {id:"p",tip:"pdr",durum:"dolu",baslangicMillis:gece,veliAd:"Özel",not:"Özel"},
    {id:"o",tip:"ogretmen_veli",durum:"alternatif_teklif",baslangicMillis:gece,teklifBaslangicMillis:sabah,sureDakika:45},
    {id:"i",tip:"idare",durum:"talep",baslangicMillis:sabah+60*60_000},
    {id:"p",tip:"pdr",durum:"dolu",baslangicMillis:gece},
    {id:"s",tip:"pdr",durum:"iptal",baslangicMillis:sabah},
    {id:"t",tip:"pdr",durum:"alternatif_teklif",baslangicMillis:sabah},
    {id:"a",tip:"pdr",durum:"dolu",baslangicMillis:sabah,arsiv:true}
  ]);
  assert.deepEqual(liste.map(r => [r.tip,r.tarih,r.baslangicSaat,r.bitisSaat,r.durumEtiketi]),[
    ["pdrRandevu","2026-12-07","01:15","01:45","Onaylandı"],
    ["ogretmenGorusmesi","2026-12-07","09:00","09:45","Veli yanıtı bekleniyor"],
    ["yonetimGorusmesi","2026-12-07","10:00","10:30","Onay bekliyor"]
  ]);
  assert.deepEqual(Object.keys(liste[0]), ["tip","baslik","tarih","baslangicSaat","bitisSaat","durumEtiketi","kaynak","sabit"]);
});

test("aday randevularında tanımlı roller korunur, kişisel alanlar ve iptaller ayıklanır", () => {
  const kayit={tarih:"2026-12-07",saat:"09:30",durum:"onaylandi",gorusecek:"Danışma",veliAd:"Özel"};
  const liste=danismaRandevulariTakvimKayitlari([
    kayit, {...kayit,saat:"11:00",gorusecek:"Kişi Adı"},
    {...kayit,durum:"iptal"}, {...kayit,arsiv:true}, {...kayit,saat:"31:00"}, {...kayit,tarih:"2026-02-30"}
  ]);
  assert.deepEqual(liste.map(r => [r.baslangicSaat,r.gorusecekRol,r.durumEtiketi]),[
    ["09:30","Danışma","Onaylandı"], ["11:00","","Onaylandı"]
  ]);
  assert.ok(liste.every(r => !("veliAd" in r) && r.kaynak === "danismaRandevulari"));
});

test("gün detayları saat sırasındadır ve dolu günlerde her randevu rengi görünür", () => {
  const tarih="2026-12-07";
  const liste=gundemTakvimKayitlari([
    ...Array.from({length:7},()=>({tarih,tip:"pdrRandevu",baslangicSaat:"10:00"})),
    {tarih,tip:"adayVeliGorusmesi",baslangicSaat:"08:00"},
    {tarih,tip:"ogretmenGorusmesi",baslangicSaat:"11:00"},
    {tarih,tip:"yonetimGorusmesi",baslangicSaat:"12:00"},
    {tarih,tip:"etkinlik",hedefTip:"ogrenci",baslangicSaat:"09:00"},
  ],tarih,tarih);
  assert.equal(liste[0].tip,"adayVeliGorusmesi");
  assert.equal(liste.at(-1).tip,"yonetimGorusmesi");
  const {gorunen,fazla,aciklama}=gundemGunNoktalari(liste);
  assert.deepEqual(gorunen.slice(0,4),["adayVeliGorusmesi","pdrRandevu","ogretmenGorusmesi","yonetimGorusmesi"]);
  assert.equal(fazla,3);
  assert.match(aciklama,/7 PDR/);
});

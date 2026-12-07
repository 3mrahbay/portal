import { runInNewContext } from "node:vm";
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { gundemAralik, gundemBugun, gundemTakvimKayitlari } from "../moduller/yonetim-gundemi.mjs";
import { assertPrecachedImport, installedPwa, assertPwaBootstrap } from "./helpers/portal-pwa.mjs";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");

test("gündem İstanbul gününü ve Pazartesi–Pazar aralığını kullanır", () => {
  assert.equal(gundemBugun(new Date("2026-12-06T21:00:00Z")), "2026-12-07");
  assert.deepEqual(gundemAralik("2026-12-31"), {
    ilk: "2026-12-01", hafta: "2026-12-28", haftaSonu: "2027-01-03",
    baslangic: "2026-11-30", bitis: "2027-01-03"
  });
});

test("takvim özeti arşivi, öğrenci hedefli ve görünüm dışı kayıtları dışarıda bırakır", () => {
  const kayit = (baslik, ek = {}) => ({ baslik, tarih: "2026-12-16", ...ek });
  const liste = gundemTakvimKayitlari([
    kayit("Toplantı", { baslangicSaat: "09:00", bitisSaat: "10:00", tip: "toplanti" }),
    kayit("Örnek tatil", { tip: "tatil", tumGun: true }),
    kayit("Kişiye özel", { hedefTur: "ogrenci" }),
    kayit("Arşiv", { arsiv: true }),
    kayit("Ocak", { tarih: "2027-01-10" }),
    kayit("Sınıf etkinliği", { hedefTur: "sinif", baslangicSaat: "14:00", hedefOgrenciAd: "Sentetik veri" })
  ], "2026-11-30", "2027-01-03");
  assert.deepEqual(liste.map(k => k.baslik), ["Örnek tatil", "Toplantı", "Sınıf etkinliği"]);
  assert.equal(liste[1].bitis, "10:00");
  assert.equal(liste[2].hedefOgrenciAd, undefined);
});

test("iki takvim kaynağı birleştirilir, eksik kaynak durumu korunur ve gizli kayıt ortak etkinliği elemez", async () => {
  const tanim = html.match(/async function takvimKaynaklariniOku[\s\S]*?(?=\nasync function takvimEtkinlikleriYukle)/)[0];
  const dokuman = (id, v = {}) => ({ id, data: () => ({ baslik: "Atölye", tarih: "2026-12-16", ...v }) });
  const veri = {
    etkinlikler: [dokuman("ozel", { hedefTur: "ogrenci" }), dokuman("ortak", { hedefTur: "tumOkul" })],
    takvim: [dokuman("ayni", { hedefTur: "tumOkul" }), dokuman("sinif", { hedefTur: "sinif", hedefDeger: "Örnek sınıf" })]
  };
  const aralik = { baslangic: "2026-11-30", bitis: "2027-01-03" };
  const sorgular = [];
  const oku = new Function("collection", "db", "getDocs", "query", "where", "console",
    tanim + "\nreturn takvimKaynaklariniOku;")(
    (_, ad) => ad, {}, async ad => {
      if (!veri[ad]) throw new Error("Sentetik kaynak hatası");
      return veri[ad];
    }, (ad, ...kosullar) => { sorgular.push(kosullar); return ad; }, (...kosul) => kosul, { warn() {} }
  );
  const sonuc = await oku(aralik);
  assert.deepEqual(sonuc.liste.map(k => k.id), ["ortak", "sinif"]);
  assert.equal(sonuc.hataSayisi, 0);
  assert.deepEqual(sorgular, [
    [["tarih", ">=", aralik.baslangic], ["tarih", "<=", aralik.bitis]],
    [["tarih", ">=", aralik.baslangic], ["tarih", "<=", aralik.bitis]]
  ]);
  delete veri.takvim;
  assert.deepEqual((await oku(aralik)).liste.map(k => k.id), ["ortak"]);
  assert.equal((await oku(aralik)).hataSayisi, 1);
});

test("Özet gündemi yalnız yönetim ve mevcut takvim yetkisiyle açılır", () => {
  const fonksiyon = html.match(/function yonetimGundemiGorebilirMi\(\) \{[\s\S]*?\n\}/)[0];
  const erisim = (kullanici, admin, rol, izin) => new Function(
    "currentUser", "isAdmin", "YONETIM_ROLLERI", "aktifKullaniciRol", "sekmeyeErisim",
    fonksiyon + "\nreturn yonetimGundemiGorebilirMi();"
  )(kullanici, admin, ["kurucu_mudur", "mudur"], rol, sekme => izin && sekme === "etkinlik");
  assert.equal(erisim({}, false, "mudur", true), true);
  assert.equal(erisim({}, true, null, true), true);
  assert.equal(erisim({}, false, "ogretmen", true), false);
  assert.equal(erisim({}, false, "mudur", false), false);
  assert.equal(erisim(null, true, null, true), false);
  assert.match(html, /adminHomeGorevPlanla\(\(\) => yonetimGundeminiYukle\(gundemKoku\)/);
});

test("özetin modülü, stil dosyası ve PWA önbelleği aynı sürümü kullanır", async () => {
  const pwa = await installedPwa();
  await assertPwaBootstrap(pwa);
  assertPrecachedImport(pwa, "index.html", "moduller/yonetim-gundemi.mjs");
  assert.ok(pwa.precache.includes("./stil/yonetim-gundemi.css?v=5"));
});

test("Özet yerleşimi, öğrenci detayı ve seçilen tarihe hızlı ekleme ortak ekranları kullanır", async () => {
  const html=await readFile(new URL("../index.html",import.meta.url),"utf8");
  const overview=html.slice(html.indexOf("function yonetimHomeHTML"),html.indexOf("function danismaHomeHTML"));
  assert.match(overview,/class="ozet-sag-yigin">\s*<div class="ozet-gunplan">[\s\S]*id="yonetimGundemi" class="ozet-panel ozet-takvim-panel[\s\S]*?<\/section>`\}\s*<\/div>\s*<\/div>/);
  assert.doesNotMatch(overview,/ozet-alt-kartlar|ozet-kayit-panel/);
  // Personel Durumu, Eğitim İlerlemesi'nin hemen altında
  assert.match(overview,/id="egitimIlerlemeListe"[\s\S]{0,400}ozet-personel-panel[\s\S]*id="hbOgretmenListe"/);
  // Son kayıtlar: lacivert menüde ikon → popup
  assert.match(overview,/class="ozet-hizli-islem">[\s\S]*onclick="ozetSonKayitlarAc\(\)"[\s\S]*<span>Son Kayıtlar<\/span>/);
  assert.match(overview,/<dialog id="ozetSonKayitPopup"[\s\S]*ozetSonKayitBaslik[\s\S]*\$\{sonKayitlarHTML\}[\s\S]*<\/dialog>/);
  assert.match(html,/\.ozet-orta-grid\s*\{[^}]*grid-template-columns: minmax\(0, 2fr\) minmax\(0, 1fr\);\s*grid-template-areas: "gelir sag";/);
  assert.doesNotMatch(overview,/yonetimTakibiOzet/);
  assert.match(html,/\.ozet-sag-yigin\s*\{[^}]*grid-area: sag;[^}]*gap: 12px;/);
  assert.match(overview,/onclick="hizliIslem\('galeriOnay'\)"[^>]*>\s*<svg[^>]*aria-hidden="true"[\s\S]*?<\/svg><span>Galeri Onay<\/span>/);
  assert.match(overview,/\.slice\(0, 5\);[\s\S]*this\.closest\('dialog'\)\?\.close\(\); ozetOgrenciAc\(this\.dataset\.ogrenciId\)/);
  assert.doesNotMatch(overview,/ozet-donut/);
  assert.match(html,/etkinlikEkle: gun => \{[\s\S]*?takvimEtkinlikModalAc\(null, gun\)/);
  assert.match(html,/await setDoc\(ref, data\);[\s\S]*?yonetimGundemiYenile\?\.\(\)/);
});

test("Özet, sınıf doluluğu ve en yeni beş öğrenciyle gerçek görünümünü oluşturur", async () => {
  const html=await readFile(new URL("../index.html",import.meta.url),"utf8");
  const code=html.slice(html.indexOf("function yonetimHomeHTML"),html.indexOf("function danismaHomeHTML"));
  const ogrenciList=Array.from({length:6},(_,i)=>({id:"ogr-"+(i+1),adSoyad:"Örnek öğrenci "+(i+1),
    sinif:"Örnek grup",olusturuldu:"2026-11-"+(i+21)+"T08:00:00+03:00"}));
  const result=runInNewContext(code+'\n yonetimHomeHTML("Örnek Yönetici")',{
    ogrenciList,ayarListesi:Object.fromEntries(ogrenciList.map(o=>[o.id,{}])),getOgrenciDurum:()=>"aktif",
    yonetimGundemiGorebilirMi:()=>true,escapeHtml:s=>String(s),tarihOku:x=>x?new Date(x):null,
    modulErisim:()=>true,aktifKullaniciRol:"mudur",isAdmin:true,basvuruBekleyenSayisi:0,personelListesi:[]
  });
  assert.deepEqual([...result.matchAll(/data-ogrenci-id="([^"]+)"/g)].map(m=>m[1]),["ogr-6","ogr-5","ogr-4","ogr-3","ogr-2"]);
  // Sınıf listesi yüklenmeden: öğrencilerin sınıflarından 25'er kapasite
  assert.match(result,/Toplam Öğrenci/);
  assert.doesNotMatch(result,/kpi-baslik">Sınıf Doluluğu/);
  assert.match(result,/<span class="kpi-buyuk">6<span class="kpi-kapasite">\/25<\/span><\/span>/);
  assert.match(result,/%24 dolu/);
  assert.match(result,/kpi-sinif-ad">Örnek grup<\/span>[\s\S]*?<strong>6\/25<\/strong>/);
  assert.match(result,/data-nobet-ozet/);
  // Sınıf Yönetimi kapasiteleri kullanılır; pasif sınıf sayılmaz
  const sinifli=runInNewContext(code+'\n yonetimHomeHTML("Örnek Yönetici")',{
    ogrenciList,ayarListesi:Object.fromEntries(ogrenciList.map(o=>[o.id,{}])),getOgrenciDurum:()=>"aktif",
    yonetimGundemiGorebilirMi:()=>true,escapeHtml:s=>String(s),tarihOku:x=>x?new Date(x):null,
    modulErisim:()=>true,aktifKullaniciRol:"mudur",isAdmin:true,basvuruBekleyenSayisi:0,personelListesi:[],
    sinifYonetimListesi:[{ad:"Örnek grup",kapasite:20,sira:1,renk:"#C5E1B5"},{ad:"İkinci Sınıfı",kapasite:22,sira:2},{ad:"Eski",kapasite:30,durum:"pasif"}]
  });
  assert.match(sinifli,/<span class="kpi-buyuk">6<span class="kpi-kapasite">\/42<\/span><\/span>/);
  assert.match(sinifli,/%14 dolu/);
  assert.match(sinifli,/kpi-sinif-ad">İkinci<\/span>[\s\S]*?<strong>0\/22<\/strong>/);
  assert.match(sinifli,/36 boş kontenjan/);
  assert.doesNotMatch(sinifli,/Eski/);
});

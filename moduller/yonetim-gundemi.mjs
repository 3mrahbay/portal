const gunBicimi = new Intl.DateTimeFormat("tr-TR", { dateStyle: "full", timeZone: "UTC" });
const ayBicimi = new Intl.DateTimeFormat("tr-TR", { month: "long", year: "numeric", timeZone: "UTC" });
const kisaGun = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", timeZone: "UTC" });
const istanbulGunu = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul" });
const gunAdlari = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
const turler = {
  etkinlik: "Etkinlik", toplanti: "Toplantı", randevu: "Randevu", gezi: "Gezi",
  duyuru: "Duyuru", tatil: "Tatil", kitapKulubu: "Kitap Kulübü",
  pdrRandevu: "PDR randevusu", ogretmenGorusmesi: "Öğretmen–veli görüşmesi",
  yonetimGorusmesi: "Yönetim–veli görüşmesi", adayVeliGorusmesi: "Aday veli / Danışma",
  mebEtkinligi: "MEB etkinliği", resmiSonTarih: "Resmî işlem son tarihi"
};
const renkTurleri = {
  etkinlik: "Okul etkinliği", kitapKulubu: "Kitap Kulübü", pdrRandevu: "PDR",
  ogretmenGorusmesi: "Öğretmen–veli", yonetimGorusmesi: "Yönetim–veli",
  adayVeliGorusmesi: "Aday veli / Danışma", tatil: "Resmî tatil",
  mebEtkinligi: "MEB etkinliği", resmiSonTarih: "Resmî işlem son tarihi"
};
const kaynaklar = {
  kitapKulubu: "Kulüpte aç", randevuV3: "Randevuları aç", danismaRandevulari: "Aday randevularını aç",
  resmiIsler: "Takip kaydını aç"
};
const TARIH = /^\d{4}-\d{2}-\d{2}$/;
const SAAT = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const ILK_KAYIT_SAYISI = 5;

function tarihNesnesi(gun) {
  return new Date(gun + "T12:00:00Z");
}

function tarihKodu(tarih) {
  return tarih.toISOString().slice(0, 10);
}

export function gundemBugun(tarih = new Date()) {
  return istanbulGunu.format(tarih);
}

export function gundemGunKaydir(gun, miktar) {
  const tarih = tarihNesnesi(gun);
  tarih.setUTCDate(tarih.getUTCDate() + miktar);
  return tarihKodu(tarih);
}

function haftaBaslangici(gun) {
  return gundemGunKaydir(gun, -((tarihNesnesi(gun).getUTCDay() + 6) % 7));
}

function ayDegistir(gun, miktar) {
  const tarih = tarihNesnesi(gun.slice(0, 7) + "-01");
  tarih.setUTCMonth(tarih.getUTCMonth() + miktar);
  return tarihKodu(tarih);
}

export function gundemAralik(gun) {
  const ilk = gun.slice(0, 7) + "-01";
  const aySonu = gundemGunKaydir(ayDegistir(gun, 1), -1);
  const hafta = haftaBaslangici(gun);
  return {
    ilk, hafta,
    haftaSonu: gundemGunKaydir(hafta, 6),
    baslangic: haftaBaslangici(ilk),
    bitis: gundemGunKaydir(haftaBaslangici(aySonu), 6)
  };
}

export function gundemTakvimKayitlari(kayitlar, baslangic, bitis) {
  return kayitlar
    .filter(k => k && !k.arsiv && k.hedefTur !== "ogrenci" && k.hedefTip !== "ogrenci" && typeof k.tarih === "string" &&
      TARIH.test(k.tarih) && k.tarih >= baslangic && k.tarih <= bitis)
    .map(k => ({
      tarih: k.tarih,
      baslik: typeof k.baslik === "string" && k.baslik.trim() ? k.baslik.trim() : "Etkinlik",
      tip: turler[k.tip] && Object.hasOwn(turler, k.tip) ? k.tip : "etkinlik",
      tumGun: k.tumGun === true,
      baslangic: typeof k.baslangicSaat === "string" && SAAT.test(k.baslangicSaat) ? k.baslangicSaat : "",
      bitis: typeof k.bitisSaat === "string" && SAAT.test(k.bitisSaat) ? k.bitisSaat : "",
      kaynak: Object.hasOwn(kaynaklar, k.kaynak) ? k.kaynak : "",
      kaynakId: typeof k.kaynakId === "string" ? k.kaynakId : "",
      durum: typeof k.durumEtiketi === "string" ? k.durumEtiketi : "",
      rol: typeof k.gorusecekRol === "string" ? k.gorusecekRol : "",
      etkinlikId: !k.sabit && typeof k.id === "string" ? k.id : ""
    }))
    .sort((a, b) => a.tarih.localeCompare(b.tarih) || Number(b.tumGun) - Number(a.tumGun) ||
      (a.baslangic || "99:99").localeCompare(b.baslangic || "99:99") ||
      a.baslik.localeCompare(b.baslik, "tr"));
}

function renkTuru(tip) {
  return Object.hasOwn(renkTurleri, tip) ? tip : "etkinlik";
}

export function gundemGunNoktalari(kayitlar) {
  const sayilar = new Map();
  const tekrarlar = [];
  for (const k of kayitlar) {
    const renk = renkTuru(k.tip);
    const sayi = sayilar.get(renk) || 0;
    if (sayi) tekrarlar.push(renk);
    sayilar.set(renk, sayi + 1);
  }
  const gorunen = [...sayilar.keys(), ...tekrarlar].slice(0, Math.max(7, sayilar.size));
  const adlar = [...sayilar].map(([renk, sayi]) => sayi + " " + renkTurleri[renk]);
  return { gorunen, fazla: kayitlar.length - gorunen.length, aciklama: adlar.join(", ") };
}

export function gundemNoktaHTML(kayitlar) {
  const { gorunen, fazla } = gundemGunNoktalari(kayitlar);
  if (!gorunen.length) return "";
  return '<span class="yg-noktalar" aria-hidden="true">' +
    gorunen.map(tip => '<i class="yg-nokta" data-yg-tip="' + tip + '"></i>').join("") +
    (fazla ? '<small>+' + fazla + '</small>' : "") + '</span>';
}

export function gundemRenkAnahtari(kayitlar) {
  const anahtar = oge("div", "yg-renk-anahtari");
  anahtar.setAttribute("aria-label", "Takvim renkleri");
  const turler = new Set(kayitlar.map(k => renkTuru(k.tip)));
  for (const [tip, ad] of Object.entries(renkTurleri)) {
    if (!turler.has(tip)) continue;
    const etiket = oge("span");
    const nokta = oge("i", "yg-nokta");
    nokta.dataset.ygTip = tip;
    nokta.setAttribute("aria-hidden","true");
    etiket.append(nokta, document.createTextNode(ad));
    anahtar.append(etiket);
  }
  return anahtar;
}

export function gundemKayitListesi(liste, { haftalik = false, kaynagiAc, etkinligiAc } = {}) {
  const ul = oge("ul", "yg-kayitlar");
  let oncekiGun = "";
  for (const k of liste) {
    if (haftalik && k.tarih !== oncekiGun) {
      const gun = oge("li", "yg-kayit-gun");
      const time = oge("time", "", gunBicimi.format(tarihNesnesi(k.tarih)));
      time.dateTime = k.tarih;
      gun.append(time);
      ul.append(gun);
      oncekiGun = k.tarih;
    }
    const satir = oge("li", "yg-kayit");
    const nokta = oge("i", "yg-nokta");
    nokta.dataset.ygTip = renkTuru(k.tip);
    nokta.setAttribute("aria-hidden", "true");
    satir.append(nokta);
    const saat = oge("span", "yg-kayit-tarih", saatYaz(k) || "Saat belirtilmedi");
    satir.append(saat);
    const metin = oge("div", "yg-kayit-metin");
    const tur = k.kaynak === "danismaRandevulari" || k.baslik === turler[k.tip] ? "" : turler[k.tip];
    const ayrinti = [tur, k.rol, k.durum].filter(Boolean).join(" · ");
    metin.append(oge("strong", "", k.baslik));
    if (ayrinti) metin.append(oge("span", "", ayrinti));
    satir.append(metin);
    if (k.kaynak && kaynagiAc) satir.append(dugme(kaynaklar[k.kaynak], () => kaynagiAc(k.kaynak, k.kaynakId), "yg-link"));
    else if (k.etkinlikId && etkinligiAc) satir.append(dugme("Etkinliği aç", () => etkinligiAc(k.etkinlikId), "yg-link"));
    ul.append(satir);
  }
  return ul;
}

function oge(etiket, sinif, metin) {
  const el = document.createElement(etiket);
  if (sinif) el.className = sinif;
  if (metin) el.textContent = metin;
  return el;
}

function dugme(metin, tikla, sinif = "", etiket = "") {
  const el = oge("button", sinif, metin);
  el.type = "button";
  if (etiket) {
    el.setAttribute("aria-label", etiket);
    el.title = etiket;
  }
  el.addEventListener("click", tikla);
  return el;
}

function saatYaz(kayit) {
  return kayit.tumGun ? "Tüm gün" : [kayit.baslangic, kayit.bitis].filter(Boolean).join(" – ");
}

export function gundemOzetSatiri(liste, duyuru, seciliGun, bugun) {
  const aktifGun = liste.filter(kayit => kayit.tarih === seciliGun);
  if (seciliGun !== bugun && aktifGun.length) return [saatYaz(aktifGun[0]), aktifGun[0].baslik].filter(Boolean).join(" · ");
  if (seciliGun === bugun && duyuru?.baslik) return "Son duyuru · " + duyuru.baslik;
  const siradaki = liste.find(kayit => kayit.tarih >= seciliGun);
  return siradaki ? [siradaki.tarih === seciliGun ? "" : "Sonraki kayıt", kisaGun.format(tarihNesnesi(siradaki.tarih)), saatYaz(siradaki), siradaki.baslik].filter(Boolean).join(" · ") : "";
}

export function yonetimGundemiKur(kok, { oku, takvimiAc, duyuruOku, duyurulariAc, kaynagiAc, etkinlikEkle }) {
  let seciliGun = gundemBugun();
  let gorunum = "gun";
  let tumunuGoster = false;
  let yukleme = 0;
  let veri;
  let yukleniyor = false;
  let oncekiAralik;
  let sonDuyuru;

  const top = oge("div", "yg-baslik");
  const baslik = oge("div");
  const adi = oge("h2", "", kok.classList.contains("yg-kompakt") ? "Takvim" : "Yönetim gündemi");
  const bugunEtiketi = oge("p");
  baslik.append(adi, bugunEtiketi);
  top.append(baslik, dugme("Tam takvimi aç", () => takvimiAc(seciliGun), "yg-link"));

  const takvim = oge("div", "yg-takvim");
  const detay = oge("details", "yg-detay");
  const detayBaslik = oge("summary", "yg-detay-baslik");
  const birSatir = oge("span", "yg-detay-ozet");
  detayBaslik.append(oge("strong", "", "Detaylar"), birSatir);
  const gundem = oge("div", "yg-gundem");
  const duyuruYeri = oge("div", "yg-son-duyuru");
  duyuruYeri.hidden = true;
  detay.append(detayBaslik, gundem, duyuruYeri);
  kok.replaceChildren(top, takvim, detay);

  function gez(gun, mod = gorunum, odak = "") {
    seciliGun = gun;
    gorunum = mod;
    tumunuGoster = false;
    if (/^\d{4}-\d{2}-\d{2}$/.test(odak)) detay.open = true;
    const aralik = gundemAralik(seciliGun);
    if (aralik.ilk !== oncekiAralik) yukle(aralik);
    else ciz();
    if (odak) kok.querySelector('[data-yg-odak="' + odak + '"]')?.focus({ preventScroll: true });
  }

  async function yukle(aralik) {
    const surum = ++yukleme;
    oncekiAralik = aralik.ilk;
    veri = undefined;
    yukleniyor = true;
    ciz();
    try {
      const sonuc = await oku(aralik);
      if (surum !== yukleme || !kok.isConnected) return;
      veri = {
        kayitlar: gundemTakvimKayitlari(sonuc.kayitlar, aralik.baslangic, aralik.bitis),
        hataSayisi: sonuc.hataSayisi || 0,
        kitapHatasi: Boolean(sonuc.kitapHatasi),
        randevuHatasi: Array.isArray(sonuc.randevuHatasi) ? sonuc.randevuHatasi : []
      };
    } catch {
      if (surum !== yukleme || !kok.isConnected) return;
      veri = { kayitlar: [], hataSayisi: 2 };
    }
    yukleniyor = false;
    const odak = kok.contains(document.activeElement) ? document.activeElement.dataset.ygOdak : "";
    ciz();
    if (odak) kok.querySelector('[data-yg-odak="' + odak + '"]')?.focus({ preventScroll: true });
  }

  function ciz() {
    const { ilk, hafta, haftaSonu, baslangic, bitis } = gundemAralik(seciliGun);
    const bugun = gundemBugun();
    bugunEtiketi.textContent = gunBicimi.format(tarihNesnesi(bugun));
    const kayitlar = veri?.kayitlar || [];
    const gunKayitlari = new Map();
    kayitlar.forEach(k => {
      const ayniGun = gunKayitlari.get(k.tarih) || [];
      ayniGun.push(k);
      gunKayitlari.set(k.tarih, ayniGun);
    });
    const haftalik = gorunum === "hafta";
    const liste = kayitlar.filter(k => haftalik ? k.tarih >= hafta && k.tarih <= haftaSonu : k.tarih === seciliGun);
    birSatir.textContent = yukleniyor ? "Yükleniyor…" :
      gundemOzetSatiri(kayitlar, sonDuyuru, seciliGun, bugun) ||
      (veri?.hataSayisi || veri?.kitapHatasi || veri?.randevuHatasi?.length ? "Takvim kontrolü gerekiyor" : "Bu görünümde kayıt yok");

    const bas = oge("div", "yg-liste-baslik");
    const modlar = oge("div", "yg-secim");
    modlar.setAttribute("role", "group");
    modlar.setAttribute("aria-label", "Gündem görünümü");
    for (const [mod, metin] of [["gun", "Gün"], ["hafta", "Hafta"]]) {
      const btn = dugme(metin, () => gez(seciliGun, mod, mod), "yg-sekme");
      btn.dataset.ygOdak = mod;
      btn.setAttribute("aria-pressed", String(gorunum === mod));
      modlar.append(btn);
    }
    bas.append(modlar, dugme("Bugüne dön", () => gez(bugun, "gun", "gun"), "yg-link"));

    const donem = oge("div", "yg-donem");
    const birim = haftalik ? "hafta" : "gün";
    const adim = haftalik ? 7 : 1;
    const geri = dugme("‹", () => gez(gundemGunKaydir(seciliGun, -adim), gorunum, "geri"), "yg-yon", "Önceki " + birim);
    const ileri = dugme("›", () => gez(gundemGunKaydir(seciliGun, adim), gorunum, "ileri"), "yg-yon", "Sonraki " + birim);
    geri.dataset.ygOdak = "geri";
    ileri.dataset.ygOdak = "ileri";
    const tarih = haftalik
      ? kisaGun.format(tarihNesnesi(hafta)) + " – " + kisaGun.format(tarihNesnesi(haftaSonu))
      : gunBicimi.format(tarihNesnesi(seciliGun));
    const aciklama = oge("div", "yg-donem-metin");
    aciklama.setAttribute("aria-live", "polite");
    aciklama.append(oge("strong", "", tarih));
    if (!yukleniyor && !veri?.hataSayisi) aciklama.append(oge("span", "", liste.length + " takvim kaydı"));
    donem.append(geri, aciklama, ileri);
    const eylemler = oge("div", "yg-gun-eylemler");
    if (!haftalik && etkinlikEkle) {
      eylemler.append(dugme("+ Bu güne ekle", () => etkinlikEkle(seciliGun), "yg-link yg-ekle",
        gunBicimi.format(tarihNesnesi(seciliGun)) + " tarihine etkinlik veya bilgi ekle"));
    }

    const sonuc = oge("div", "yg-sonuc");
    sonuc.setAttribute("aria-busy", String(yukleniyor));
    if (yukleniyor) sonuc.append(oge("p", "yg-durum", "Takvim yükleniyor…"));
    const hatalar = [];
    if (veri?.hataSayisi) hatalar.push(veri.hataSayisi === 1 ? "Bir okul takvimi kaynağı yüklenemedi." : "Okul takvimi yüklenemedi.");
    if (veri?.kitapHatasi) hatalar.push("Kitap Kulübü buluşmaları yüklenemedi.");
    hatalar.push(...(veri?.randevuHatasi || []));
    if (hatalar.length) {
      sonuc.append(oge("p", "yg-durum yg-uyari", hatalar.join(" ")),
        dugme("Yeniden dene", () => yukle(gundemAralik(seciliGun)), "yg-link"));
    }
    if (!yukleniyor && !hatalar.length && !liste.length) {
      sonuc.append(oge("p", "yg-durum", haftalik ? "Bu hafta için takvim kaydı yok." : "Bu gün için takvim kaydı yok."));
    }
    if (liste.length) {
      sonuc.append(gundemKayitListesi(haftalik && !tumunuGoster ? liste.slice(0, ILK_KAYIT_SAYISI) : liste, { haftalik, kaynagiAc }));
      if (haftalik && liste.length > ILK_KAYIT_SAYISI) {
        const ac = dugme(tumunuGoster ? "İlk 5 kaydı göster" : "Tüm " + liste.length + " kaydı göster", () => {
          tumunuGoster = !tumunuGoster;
          ciz();
          kok.querySelector('[data-yg-odak="daha"]')?.focus({ preventScroll: true });
        }, "yg-link yg-daha");
        ac.dataset.ygOdak = "daha";
        ac.setAttribute("aria-expanded", String(tumunuGoster));
        sonuc.append(ac);
      }
    }
    gundem.replaceChildren(bas, donem, eylemler, sonuc);

    const ay = oge("div", "yg-ay");
    const once = dugme("‹", () => gez(ayDegistir(seciliGun, -1), gorunum, "once-ay"), "yg-yon", "Önceki ay");
    const sonra = dugme("›", () => gez(ayDegistir(seciliGun, 1), gorunum, "sonra-ay"), "yg-yon", "Sonraki ay");
    once.dataset.ygOdak = "once-ay";
    sonra.dataset.ygOdak = "sonra-ay";
    ay.append(once, oge("strong", "", ayBicimi.format(tarihNesnesi(ilk))), sonra);
    const grid = oge("div", "yg-ay-grid");
    grid.setAttribute("role", "group");
    grid.setAttribute("aria-label", "Takvim günleri");
    gunAdlari.forEach(gun => grid.append(oge("span", "yg-hafta-gun", gun)));
    for (let gun = baslangic; gun <= bitis; gun = gundemGunKaydir(gun, 1)) {
      const gunListesi = gunKayitlari.get(gun) || [];
      const nokta = gundemGunNoktalari(gunListesi);
      const gunDugmesi = dugme("", () => gez(gun, "gun", gun), "yg-gun",
        gunBicimi.format(tarihNesnesi(gun)) + (gunListesi.length ? ", " + gunListesi.length + " kayıt · " + nokta.aciklama : ""));
      gunDugmesi.append(oge("span", "yg-gun-numara", String(Number(gun.slice(8)))));
      if (gunListesi.length) gunDugmesi.insertAdjacentHTML("beforeend", gundemNoktaHTML(gunListesi));
      gunDugmesi.dataset.ygOdak = gun;
      gunDugmesi.tabIndex = gun === seciliGun ? 0 : -1;
      gunDugmesi.addEventListener("keydown", olay => {
        const yon = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[olay.key];
        if (!yon) return;
        olay.preventDefault();
        const hedef = gundemGunKaydir(gun, yon);
        gez(hedef, "gun", hedef);
      });
      gunDugmesi.classList.toggle("yg-baska-ay", gun.slice(0, 7) !== ilk.slice(0, 7));
      gunDugmesi.classList.toggle("yg-dolu", Boolean(gunListesi.length));
      if (gun === bugun) gunDugmesi.setAttribute("aria-current", "date");
      gunDugmesi.setAttribute("aria-pressed", String(!haftalik && gun === seciliGun));
      grid.append(gunDugmesi);
    }
    takvim.replaceChildren(ay, grid, gundemRenkAnahtari(kayitlar));
  }

  yukle(gundemAralik(seciliGun));
  if (duyuruOku) {
    Promise.resolve().then(duyuruOku).then(duyuru => {
      if (!kok.isConnected || !duyuru?.baslik) return;
      sonDuyuru = duyuru;
      birSatir.textContent = gundemOzetSatiri(veri?.kayitlar || [], sonDuyuru, seciliGun, gundemBugun());
      const icerik = oge("div");
      icerik.append(oge("strong", "", "Son okul duyurusu"), oge("span", "", sonDuyuru.baslik));
      duyuruYeri.append(icerik);
      if (duyurulariAc) duyuruYeri.append(dugme("Duyuruları aç", duyurulariAc, "yg-link"));
      duyuruYeri.hidden = false;
    }).catch(() => {});
  }
  return { yenile: () => yukle(gundemAralik(seciliGun)) };
}

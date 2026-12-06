import { gundemAralik, gundemBugun, gundemGunKaydir } from "./yonetim-gundemi.mjs?v=2";

export { gundemAralik, gundemGunKaydir };

const istanbulSaat = new Intl.DateTimeFormat("tr-TR", {
  timeZone: "Europe/Istanbul", hourCycle: "h23", hour: "2-digit", minute: "2-digit"
});
const ISO_BULUSMA = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
const fold = value => String(value || "").toLocaleLowerCase("tr-TR").normalize("NFD")
  .replace(/\p{Diacritic}/gu, "").replaceAll("ı", "i").replace(/[^a-z0-9]+/g, " ").trim();
const kitapEtiketi = /^(?:(?:anneler|annelere ozel|annelerle|veli|velilerle) )?(?:kitap kulubu(?: bulusmasi)?|kitap bulusmasi|kitap okuma(?: gunu| etkinligi| bulusmasi)?|okuma kulubu)$/;

export function kitapKulubuTakvimKayitlari(kitaplar, aralik) {
  const kayitlar = [];
  for (const kitap of kitaplar) {
    const ad = typeof kitap.title === "string" ? kitap.title.trim() : "";
    if (kitap.status !== "active" || !ad || !ISO_BULUSMA.test(kitap.date)) continue;
    const an = new Date(kitap.date);
    if (!Number.isFinite(an.getTime())) continue;
    const tarih = gundemBugun(an);
    if (tarih < aralik.baslangic || tarih > aralik.bitis) continue;
    kayitlar.push({
      baslik: "Kitap Kulübü · " + ad,
      kitapAdi: ad,
      tarih,
      baslangicSaat: istanbulSaat.format(an),
      tip: "kitapKulubu",
      hedefTur: "tumOkul",
      kaynak: "kitapKulubu",
      sabit: true
    });
  }
  return kayitlar;
}

export function takvimVeKitapKayitlariniBirlestir(takvim, kitaplar) {
  const mevcut = takvim.filter(kayit => {
    if (kayit.hedefTur && kayit.hedefTur !== "tumOkul") return true;
    const baslik = fold(kayit.baslik);
    if (!baslik) return true;
    const olasi = kitaplar.filter(kitap => kitap.tarih === kayit.tarih &&
      (!kayit.baslangicSaat || kitap.baslangicSaat === kayit.baslangicSaat));
    const ayni = olasi.some(kitap => {
      const ad = fold(kitap.kitapAdi);
      if (!ad) return false;
      return ad === baslik || (baslik.endsWith(" " + ad) && kitapEtiketi.test(baslik.slice(0, -ad.length).trim()));
    });
    return !ayni && !(olasi.length === 1 && kitapEtiketi.test(baslik));
  });
  return [...mevcut, ...kitaplar];
}

export function sonOkulDuyurusu(duyurular) {
  const liste = duyurular.flatMap(duyuru => {
    if (duyuru.arsiv || duyuru.hedefTur !== "tumOkul" || typeof duyuru.baslik !== "string") return [];
    const baslik = duyuru.baslik.trim();
    const zaman = Date.parse(duyuru.olusturuldu);
    if (!baslik || !Number.isFinite(zaman)) return [];
    return [{ baslik, zaman, tarih: gundemBugun(new Date(zaman)) }];
  });
  return liste.sort((a, b) => b.zaman - a.zaman)[0] || null;
}

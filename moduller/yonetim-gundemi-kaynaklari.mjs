import { gundemAralik, gundemBugun, gundemGunKaydir } from "./yonetim-gundemi.mjs?v=5";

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

const RANDEVU_TIPLERI = {
  pdr: ["pdrRandevu", "PDR randevusu"],
  ogretmen_veli: ["ogretmenGorusmesi", "Öğretmen–veli görüşmesi"],
  idare: ["yonetimGorusmesi", "Yönetim–veli görüşmesi"]
};
const RANDEVU_DURUMLARI = {
  talep: "Onay bekliyor", dolu: "Onaylandı", alternatif_teklif: "Veli yanıtı bekleniyor"
};
const DANISMA_DURUMLARI = {
  bekliyor: "Bekliyor", onaylandi: "Onaylandı", geldi: "Geldi", gelmedi: "Gelmedi", kayit_oldu: "Kayıt oldu"
};
const DANISMA_ROLLERI = new Set(["Kurucu Müdür", "Müdür", "Koordinatör", "Danışma"]);
const gunDeseni = /^\d{4}-\d{2}-\d{2}$/;
const saatDeseni = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

function guvenliAn(value) {
  if (typeof value !== "number" && (typeof value !== "string" || !/^\d+$/.test(value))) return null;
  const ms = Number(value);
  if (!Number.isSafeInteger(ms) || ms <= 0) return null;
  const an = new Date(ms);
  return Number.isFinite(an.getTime()) ? an : null;
}

export function okulRandevulariTakvimKayitlari(randevular) {
  const kayitlar = [];
  const gorulen = new Set();
  for (const r of randevular) {
    if (!r || r.arsiv || !Object.hasOwn(RANDEVU_TIPLERI, r.tip) ||
        !Object.hasOwn(RANDEVU_DURUMLARI, r.durum) ||
        typeof r.id !== "string" || !r.id || gorulen.has(r.id)) continue;
    const teklif = r.durum === "alternatif_teklif";
    const an = guvenliAn(teklif ? r.teklifBaslangicMillis : r.baslangicMillis);
    if (!an) continue;
    const [tip, baslik] = RANDEVU_TIPLERI[r.tip];
    const minutes = Number(r.sureDakika);
    const bitis = new Date(an.getTime() + (Number.isInteger(minutes) && minutes > 0 && minutes <= 240 ? minutes : 30) * 60_000);
    if (!Number.isFinite(bitis.getTime())) continue;
    gorulen.add(r.id);
    kayitlar.push({
      tip, baslik, tarih: gundemBugun(an), baslangicSaat: istanbulSaat.format(an),
      bitisSaat: istanbulSaat.format(bitis), durumEtiketi: RANDEVU_DURUMLARI[r.durum],
      kaynak: "randevuV3", sabit: true
    });
  }
  return kayitlar;
}

export function danismaRandevulariTakvimKayitlari(randevular) {
  return randevular.flatMap(r => {
    if (!r || r.arsiv || !Object.hasOwn(DANISMA_DURUMLARI, r.durum) ||
        typeof r.tarih !== "string" || !gunDeseni.test(r.tarih) ||
        typeof r.saat !== "string" || !saatDeseni.test(r.saat)) return [];
    const tarih = new Date(r.tarih + "T12:00:00Z");
    if (!Number.isFinite(tarih.getTime()) || tarih.toISOString().slice(0, 10) !== r.tarih) return [];
    const rol = DANISMA_ROLLERI.has(r.gorusecek) ? r.gorusecek : "";
    return [{
      tip: "adayVeliGorusmesi", baslik: "Aday veli görüşmesi", tarih: r.tarih,
      baslangicSaat: r.saat, durumEtiketi: DANISMA_DURUMLARI[r.durum],
      gorusecekRol: rol, kaynak: "danismaRandevulari", sabit: true
    }];
  });
}

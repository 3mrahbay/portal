const saat = new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit" });
const etiketler = { calisma: "Çalışma", mola: "Mola" };

export function personelSureCubugu(dilimler, olcek) {
  if (!Number.isFinite(olcek) || olcek <= 0) return "";
  const cubuklar = dilimler.map(({ tur, bas, bit }) => {
    const dakika = (bit - bas) / 60_000;
    if (!Object.hasOwn(etiketler,tur) || !Number.isFinite(dakika) || dakika <= 0) return "";
    const oran = Math.min(100, dakika / olcek * 100);
    return `<span class="personel-sure-dilim ${tur}" style="width:${oran}%" title="${etiketler[tur]} · ${saat.format(bas)}–${saat.format(bit)} · ${Math.round(dakika)} dk"></span>`;
  }).join("");
  return cubuklar ? `<div class="personel-sure-cubugu" aria-hidden="true">${cubuklar}</div>` : "";
}

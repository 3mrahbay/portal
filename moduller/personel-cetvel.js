import { dakikaYaz, okulGunu } from "../js/personel-puantaj-core.js?v=1";
import { IZIN_TURLERI, izinDurumKodu, izinTurKodu } from "../js/personel-izin-core.js?v=2";

const esc = deger => String(deger ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));
const kucuk = deger => String(deger || "").trim().toLowerCase();
const tarihDeseni = /^\d{4}-\d{2}-\d{2}$/;
const gunBicimi = new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", weekday: "short" });
const saatBicimi = new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const TIPLER = { giris: "İşe giriş", cikis: "İşten çıkış", "mola-basla": "Mola başladı", "mola-bitir": "Moladan dönüş" };
const sureKisa = dk => Math.floor(Math.round(dk) / 60) + ":" + String(Math.round(dk) % 60).padStart(2, "0");
const tarihSaat = t => t ? saatBicimi.format(t) : "—";

export function ayTarihleri(ay) {
  const [yil, ayNo] = ay.split("-").map(Number);
  const son = new Date(Date.UTC(yil, ayNo, 0, 12)).getUTCDate();
  return Array.from({ length: son }, (_, i) => `${ay}-${String(i + 1).padStart(2, "0")}`);
}

export function izinleriDiz(kayitlar, tarihler) {
  const personeller = new Map();
  for (const iz of kayitlar) {
    if (izinDurumKodu(iz.durum) !== "onaylandi") continue;
    const bas = String(iz.baslangic || "").slice(0, 10);
    const bit = String(iz.bitis || bas).slice(0, 10);
    const email = kucuk(iz.personelEmail);
    if (!email || !tarihDeseni.test(bas) || !tarihDeseni.test(bit) || bit < bas) continue;
    const tur = izinTurKodu(iz.tur || iz.izinTuru);
    const meta = IZIN_TURLERI[tur];
    const saatlik = Boolean(meta?.sureTipi?.startsWith("saatlik"));
    const ad = meta?.ad || (tur === "ucretsiz" ? "Ücretsiz izin" : "Onaylı izin");
    const toplamGun = Math.round((Date.parse(bit) - Date.parse(bas)) / 86400000) + 1;
    const onayGun = iz.onaylananGun == null || iz.onaylananGun === "" ? null : Number(iz.onaylananGun);
    const kismi = !saatlik && Number.isFinite(onayGun) && onayGun < toplamGun;
    if (!personeller.has(email)) personeller.set(email, new Map());
    const gunler = personeller.get(email);
    for (const kod of tarihler) {
      if (kod < bas || kod > bit) continue;
      if (!gunler.has(kod)) gunler.set(kod, []);
      gunler.get(kod).push({ ad, saatlik, kismi });
    }
  }
  return personeller;
}

function hucreDurumu(g, izinler, kod, bugun) {
  if (g?.sorunlar.length) return ["kontrol", "!", "Kontrol gerekiyor"];
  if (g?.acik) return ["acik", sureKisa(g.net), "Mesai sürüyor"];
  if (g?.giris) return ["calisti", sureKisa(g.net), "Çalışma kaydı"];
  if (izinler.some(i => !i.saatlik && !i.kismi)) return ["izin", "İZ", "Onaylı izin"];
  if (izinler.some(i => i.kismi)) return ["kontrol", "!", "Kısmi izin onayı"];
  if (izinler.some(i => i.saatlik)) return ["izin", "Sİ", "Saatlik izin"];
  if (kod >= bugun) return ["bos", "·", kod === bugun ? "Henüz kayıt yok" : "Gelecek gün"];
  return ["yok", "—", "Kayıt yok"];
}

export function cetvelHtml(satirlar, tarihler, izinHaritasi, secim, bugun = okulGunu()) {
  return `<section class="pp-cetvel" aria-label="Günlük puantaj cetveli">
    <div class="pp-cetvel-lejant"><span><i class="pp-hucre-calisti">08:00</i> Net çalışma</span><span><i class="pp-hucre-acik">↻</i> Mesai açık</span><span><i class="pp-hucre-izin">İZ</i> İzin</span><span><i class="pp-hucre-izin">Sİ</i> Saatlik izin</span><span><i class="pp-hucre-kontrol">!</i> İnceleme</span></div>
    <div class="pp-cetvel-kaydir" tabindex="0" aria-label="Puantaj cetvelini yatay kaydır">
      <table><thead><tr><th scope="col">Personel</th>${tarihler.map(k => `<th scope="col"><span>${gunBicimi.format(new Date(k + "T12:00:00Z"))}</span><strong>${Number(k.slice(-2))}</strong></th>`).join("")}</tr></thead>
      <tbody>${satirlar.map(s => {
        const kayitlar = new Map(s.gunler.map(g => [g.tarih, g]));
        const izin = izinHaritasi.get(s.email);
        return `<tr><th scope="row">${esc(s.ad)}<small>${esc(s.rol)}</small></th>${tarihler.map(k => {
          const [sinif, kisa, aciklama] = hucreDurumu(kayitlar.get(k), izin?.get(k) || [], k, bugun);
          const aktif = secim?.email === s.email && secim?.tarih === k;
          return `<td><button type="button" class="pp-hucre-${sinif}" data-pp-kisi="${esc(s.email)}" data-pp-tarih="${k}"
            aria-pressed="${Boolean(aktif)}" aria-label="${esc(s.ad + ", " + k + ", " + aciklama)}" title="${esc(aciklama)}">${kisa}</button></td>`;
        }).join("")}</tr>`;
      }).join("")}</tbody></table>
    </div>
    <div data-pp-gun-detay></div>
  </section>`;
}

export function gunDetayHtml(s, kod, izinHaritasi) {
  if (!s) return "";
  const g = s.gunler.find(gun => gun.tarih === kod);
  const izinler = izinHaritasi.get(s.email)?.get(kod) || [];
  const kayitlar = g?.kayitlar || [];
  return `<section class="pp-gun-detay" aria-label="Seçili günün ayrıntısı">
    <header><h3 tabindex="-1">${esc(s.ad)} · ${kod.split("-").reverse().join(".")}</h3>
      ${g ? `<span>${dakikaYaz(g.net)} net · ${dakikaYaz(g.mola)} mola</span>` : ""}</header>
    ${izinler.map(iz => `<p class="pp-gun-izin">${esc(iz.ad)}${iz.kismi ? " · Kısmi onay, izin günlerini doğrulayın." : ""}</p>`).join("")}
    ${g?.sorunlar.length ? `<p class="pp-gun-uyari">${esc(g.sorunlar.join(" · "))}</p>` : ""}
    ${kayitlar.length ? `<ol>${kayitlar.map(k => {
      const tip = Object.hasOwn(TIPLER, k.tip) ? TIPLER[k.tip] : "Diğer hareket";
      const yontem = k.yontem === "duzeltme" ? "Düzeltilmiş kayıt" : k.yontem;
      return `<li><strong>${tarihSaat(k._t)}</strong> ${tip}${yontem ? ` <small>${esc(yontem)}</small>` : ""}</li>`;
    }).join("")}</ol>` : '<p>Bu günün giriş, çıkış veya mola kaydı yok.</p>'}
  </section>`;
}

export function cetvelCsv(satirlar, tarihler, izinHaritasi, bugun = okulGunu()) {
  return [
    ["Personel", "Görev", "Tarih", "İlk giriş", "Son çıkış", "Net dakika", "Mola dakika", "Durum", "İzin", "Kontrol notu"],
    ...satirlar.flatMap(s => {
      const kayitlar = new Map(s.gunler.map(g => [g.tarih, g]));
      return tarihler.map(k => {
        const g = kayitlar.get(k);
        const izinler = izinHaritasi.get(s.email)?.get(k) || [];
        return [s.ad, s.rol, k, g?.giris ? tarihSaat(g.giris) : "", g?.cikis ? tarihSaat(g.cikis) : "",
          g ? Math.round(g.net) : "", g ? Math.round(g.mola) : "", hucreDurumu(g, izinler, k, bugun)[2],
          izinler.map(i => i.kismi ? i.ad + " (kısmi onay)" : i.ad).join(", "), g?.sorunlar.join(" · ") || ""];
      });
    })
  ];
}

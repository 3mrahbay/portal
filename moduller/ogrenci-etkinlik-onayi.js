// ═══════════════════════════════════════════════════════════════════
// ÖĞRENCİ ETKİNLİĞİ · KATILIM TERCİHİ VE VELİ ONAYI
// moduller/ogrenci-etkinlik-onayi.js
//
// Etkinlik etkinlikler.bircicekkoleji.com'da "Öğrencilerimize özel"
// (katilimciTuru: "ogrenciler") olarak açılır; öğrenciler öğretmenleriyle
// gider, veliler gelmez. Veli, çocuğu için burada "Katılacak / Katılmayacak"
// seçer; "Katılacak" için katılım onayı kutusunu işaretlemesi zorunludur.
//
// Yanıtlar etkinlikler sitesinin kayıt koleksiyonuna yazılır
// (etkinlik_kayitlari) — böylece sitenin Kayıt Raporları ekranında da görünür
// ve mevcut Firestore kuralları yeterlidir (veli yalnız kendi e-postasıyla
// kayıt açar ve kendi kayıtlarını okur; yönetim hepsini okur).
// Kural güncellemeyi engellediği için her değişiklik yeni bir kayıt olarak
// yazılır; çocuğun son kaydı geçerli yanıttır.
//
// Veli ekranındaki kart etkinlik bitince kendiliğinden kalkar; yönetim
// isterse bitiş zamanını değiştirir (veliBildirimBitis) ya da etkinliği
// elle sonlandırır (sonlandirildi). Yanıtlar her durumda sistemde kalır ve
// yönetim ekranında geçmiş etkinliklerle birlikte görünür.
//
// Kullanım:
//   m.veliKart("hedefId")     → veli ana sayfası / Etkinlikler ekranı
//   m.yonetimKart("hedefId")  → yönetim: sınıf sınıf yanıt listesi
// ═══════════════════════════════════════════════════════════════════

const P = () => window.PortalAPI;
export const KATILIMCI_TURU = "ogrenciler";
export const ONAY_METNI_SURUMU = "2026-12-15";
const KAYIT = "etkinlik_kayitlari";

const AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const GUNLER = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];

export function tarihYaz(iso) {
  const d = new Date(String(iso || "").slice(0, 10) + "T12:00:00");
  if (isNaN(d)) return "";
  return `${d.getDate()} ${AYLAR[d.getMonth()]} ${d.getFullYear()} ${GUNLER[d.getDay()]}`;
}
const saatYaz = (e) => [e.startTime, e.endTime].filter(Boolean).join("–");
const ilkAd = (adSoyad) => String(adSoyad || "Çocuğunuz").trim().split(/\s+/)[0] || "Çocuğunuz";

const yerelZaman = (metin) => { const d = new Date(metin); return isNaN(d) ? null : d; };
const ogrenciEtkinligiMi = (e) => !!e && e.status === "published" && e.katilimciTuru === KATILIMCI_TURU && typeof e.date === "string" && /^\d{4}-\d{2}-\d{2}/.test(e.date);

// Yönetim etkinliği elle sonlandırdı mı?
export const sonlandirildiMi = (e) => !!(e && e.sonlandirildi && e.sonlandirildi.zaman);

// Veli ekranındaki bildirimin kalktığı an: yönetimin seçtiği zaman,
// seçilmemişse etkinliğin bitiş saati (yoksa başlangıç, o da yoksa gün sonu).
export function bildirimBitisi(e) {
  const ozel = String(e?.veliBildirimBitis || "");
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(ozel)) {
    const d = yerelZaman(ozel.slice(0, 16) + ":00");
    if (d) return d;
  }
  return yerelZaman(`${String(e?.date || "").slice(0, 10)}T${e?.endTime || e?.startTime || "23:59"}:00`);
}

// "acik" → velilerin ekranında; "bitti" → süresi doldu; "sonlandirildi" → yönetim kapattı
export function etkinlikDurumu(e, simdi = new Date()) {
  if (sonlandirildiMi(e)) return "sonlandirildi";
  const bitis = bildirimBitisi(e);
  return bitis && simdi < bitis ? "acik" : "bitti";
}

// Etkinlik başlamadan yanıt değiştirilebilir (saat yoksa gün sonuna kadar).
export function yanitAcikMi(e, simdi = new Date()) {
  if (sonlandirildiMi(e)) return false;
  const bas = new Date(`${e.date}T${e.startTime || "23:59"}:00`);
  return !isNaN(bas) && simdi < bas;
}

// Velilere gösterilen öğrenci etkinlikleri (yakın önce): bitiş zamanı
// geçmemiş ve sonlandırılmamış olanlar.
export function ogrenciEtkinlikleri(liste = [], simdi = new Date()) {
  return liste
    .filter(e => ogrenciEtkinligiMi(e) && etkinlikDurumu(e, simdi) === "acik")
    .sort((a, b) => `${a.date}${a.startTime || ""}`.localeCompare(`${b.date}${b.startTime || ""}`));
}

// Yönetim listesi: önce velilere açık olanlar (yakın önce), sonra geçmiş ve
// sonlandırılanlar (yeni önce). Yanıtlar hiçbir zaman silinmez.
export function yonetimEtkinlikleri(liste = [], simdi = new Date()) {
  const anahtar = (e) => `${e.date}${e.startTime || ""}`;
  const acik = [], kapali = [];
  for (const e of liste) if (ogrenciEtkinligiMi(e)) (etkinlikDurumu(e, simdi) === "acik" ? acik : kapali).push(e);
  acik.sort((a, b) => anahtar(a).localeCompare(anahtar(b)));
  kapali.sort((a, b) => anahtar(b).localeCompare(anahtar(a)));
  return [...acik, ...kapali];
}

// Tümünü göster: etkinlikleri aya göre gruplar (yeni ay önce).
export function aylaraGore(liste = []) {
  const gruplar = new Map();
  for (const e of [...liste].sort((a, b) => `${b.date}${b.startTime || ""}`.localeCompare(`${a.date}${a.startTime || ""}`))) {
    const ay = String(e.date).slice(0, 7);
    if (!gruplar.has(ay)) gruplar.set(ay, []);
    gruplar.get(ay).push(e);
  }
  return [...gruplar].map(([ay, etkinlikler]) => ({ ay, baslik: `${AYLAR[Number(ay.slice(5, 7)) - 1] || ""} ${ay.slice(0, 4)}`, etkinlikler }));
}

// datetime-local alanı için "YYYY-MM-DDTHH:MM"
export function zamanAlani(d) {
  if (!d || isNaN(d)) return "";
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

// Her öğrencinin bu etkinlikteki son yanıtı: { ogrenciId: kayit }
export function sonYanitlar(kayitlar = [], eventId) {
  const son = {};
  for (const k of kayitlar) {
    if (!k || k.eventId !== eventId || k.katilimciTuru !== KATILIMCI_TURU || !k.ogrenciId) continue;
    const onceki = son[k.ogrenciId];
    if (!onceki || String(k.timestamp || "") > String(onceki.timestamp || "")) son[k.ogrenciId] = k;
  }
  return son;
}

// Sınıf adı karşılaştırması: "İlk Adımlar" ↔ "İlk Adımlar Sınıfı",
// "Mimoza" ↔ "Mimoza Çiçekleri Sınıfı" eşleşir.
export function sinifNorm(ad) {
  const tr = { "ç": "c", "ğ": "g", "ı": "i", "i̇": "i", "ö": "o", "ş": "s", "ü": "u", "â": "a", "î": "i", "û": "u" };
  return String(ad || "").toLocaleLowerCase("tr").replace(/[çğıöşüâîû]|i̇/g, h => tr[h] || h)
    .replace(/[^a-z0-9]/g, "").replace(/sinifi?$/, "");
}

// Etkinliğin "katılmayacak sınıflar" listesinde mi? (sınıfı boş olan çocuk dışarıda kalmaz)
export function sinifKatilmiyorMu(e, sinifAdi) {
  const n = sinifNorm(sinifAdi);
  if (!n) return false;
  return (Array.isArray(e?.katilmayanSiniflar) ? e.katilmayanSiniflar : [])
    .map(sinifNorm).filter(Boolean)
    .some(h => n === h || n.startsWith(h) || h.startsWith(n));
}

const cocukSinifi = (state, o) => state.ayarListesi?.[o.id]?.kayit?.sinif || o.sinif || o.sinifi || "";

// Bu etkinlik için yanıt verebilecek çocuklar
export function uygunCocuklar(e, cocuklar = [], sinifBul = (o) => o.sinif || "") {
  return cocuklar.filter(o => !sinifKatilmiyorMu(e, sinifBul(o)));
}

export function onayMetni(e, cocukAdSoyad) {
  const saat = saatYaz(e) ? `, saat ${saatYaz(e)} arasında` : "";
  const yer = e.location ? ` (yer: ${e.location})` : "";
  return `Velisi olduğum öğrencinin (${cocukAdSoyad}), ${tarihYaz(e.date)}${saat} yapılacak "${e.title}" etkinliğine${yer} Bir Çiçek Koleji Anaokulu öğretmenleri eşliğinde katılmasına izin veriyorum.`;
}

async function etkinlikleriOku() {
  const { fb, db } = P();
  const snap = await fb.getDocs(fb.collection(db, "etkinlikler"));
  return snap.docs.map(d => ({ ...d.data(), id: d.data().id || d.id, _docId: d.id }));
}

// ───────────────────────────────────────────────────────────────────
// VELİ
// ───────────────────────────────────────────────────────────────────
let veliDurum = { hedefId: "", etkinlikler: [], yanit: {}, acik: "" };

export async function veliKart(hedefId) {
  const el = document.getElementById(hedefId);
  if (!el) return;
  const { fb, db, state } = P();
  const eposta = (state.currentUser?.email || "").toLowerCase();
  const cocuklar = state.veliOgrenciler || [];
  if (!eposta || !cocuklar.length) { el.hidden = true; el.innerHTML = ""; return; }

  let etkinlikler = [];
  try { etkinlikler = ogrenciEtkinlikleri(await etkinlikleriOku()); }
  catch (e) { console.warn("öğrenci etkinlikleri:", e.code || e.message); }
  if (!etkinlikler.length) { el.hidden = true; el.innerHTML = ""; return; }

  let kayitlar = [];
  try {
    const snap = await fb.getDocs(fb.query(fb.collection(db, KAYIT), fb.where("userEmail", "==", eposta)));
    kayitlar = snap.docs.map(d => d.data());
  } catch (e) { console.warn("etkinlik yanıtları:", e.code || e.message); }

  // Çocuklarından hiçbiri katılmayan sınıflarda değilse kart gösterilmez
  etkinlikler = etkinlikler.filter(e => uygunCocuklar(e, cocuklar, o => cocukSinifi(state, o)).length);
  if (!etkinlikler.length) { el.hidden = true; el.innerHTML = ""; return; }

  const yanit = {};
  for (const e of etkinlikler) yanit[e.id] = sonYanitlar(kayitlar, e.id);
  veliDurum = { hedefId, etkinlikler, yanit, acik: veliDurum.hedefId === hedefId ? veliDurum.acik : "" };
  veliCiz();
}

// Kart küçük mü? Veli ✕ ile küçültür, dokununca açar; seçim tarayıcıda
// saklanır. Seçim yoksa: bütün çocuklar için yanıt verildiyse küçük başlar.
const kucukAnahtar = (eposta, eventId) => `oeoKucuk_${eposta}_${eventId}`;
function kucukSecimi(eposta, eventId) {
  try { return localStorage.getItem(kucukAnahtar(eposta, eventId)); } catch (e) { return null; }
}
function kucukKaydet(eposta, eventId, kucuk) {
  try { localStorage.setItem(kucukAnahtar(eposta, eventId), kucuk ? "1" : "0"); } catch (e) { /* gizli mod */ }
}
export function kartKucukMu(secim, hepsiYanitli) {
  if (secim === "1") return true;
  if (secim === "0") return false;
  return !!hepsiYanitli;
}

// Küçük kartta görünen kısa özet: "Ali: Katılacak · Ece: Yanıt bekleniyor"
export function kisaOzet(cocuklar = [], yanitlar = {}) {
  return cocuklar.map(o => {
    const y = yanitlar[o.id];
    const d = !y ? "Yanıt bekleniyor" : y.katilimDurumu === "katilacak" ? "Katılacak" : "Katılmayacak";
    return `${ilkAd(o.ogrenciAdSoyad)}: ${d}`;
  }).join(" · ");
}

function veliCiz() {
  const { hedefId, etkinlikler, yanit, acik } = veliDurum;
  const el = document.getElementById(hedefId);
  if (!el) return;
  const { state, esc } = P();
  const cocuklar = state.veliOgrenciler || [];
  const eposta = (state.currentUser?.email || "").toLowerCase();
  const pencere = hedefId === "oeoPopupKart";

  el.hidden = false;
  el.innerHTML = etkinlikler.map(e => {
    const acikMi = yanitAcikMi(e);
    const gorsel = Array.isArray(e.images) && /^https:\/\//.test(e.images[0] || "") ? e.images[0] : "";
    const uygun = uygunCocuklar(e, cocuklar, o => cocukSinifi(state, o));
    const hepsiYanitli = uygun.every(o => yanit[e.id]?.[o.id]);
    const kucuk = !pencere && kartKucukMu(kucukSecimi(eposta, e.id), hepsiYanitli);

    if (kucuk) {
      return `<button type="button" onclick="window._oeo.kucult('${esc(e.id)}', false)" aria-expanded="false" aria-label="${esc(e.title)} kartını aç"
        style="width:100%; display:flex; align-items:center; gap:10px; text-align:left; cursor:pointer; margin-bottom:12px; padding:10px 12px; background:#FFFBEB; border:1.5px solid #FDE68A; border-radius:14px; font:inherit; color:inherit;">
        ${gorsel ? `<img src="${esc(gorsel)}" alt="" style="width:38px; height:38px; object-fit:cover; border-radius:10px; flex-shrink:0;">` : `<span style="font-size:24px; flex-shrink:0;">🎭</span>`}
        <span style="flex:1; min-width:0;">
          <span style="display:block; font-size:13.5px; font-weight:800; color:var(--c-ink); overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(e.title)}</span>
          <span style="display:block; font-size:11.5px; font-weight:700; color:${hepsiYanitli ? "#047857" : "#B45309"}; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${hepsiYanitli ? "✓ " : ""}${esc(kisaOzet(uygun, yanit[e.id] || {}))}</span>
        </span>
        <span aria-hidden="true" style="flex-shrink:0; font-size:12px; font-weight:800; color:#B45309; background:white; border:1px solid #FDE68A; border-radius:100px; padding:4px 10px;">Aç ⌄</span>
      </button>`;
    }

    const satirlar = uygun.map(o => {
      const y = yanit[e.id]?.[o.id];
      const ad = esc(ilkAd(o.ogrenciAdSoyad));
      const anahtar = `${e.id}|${o.id}`;
      const durum = !y ? `<span style="font-size:11px; font-weight:800; color:#B45309; background:#FFFBEB; padding:3px 9px; border-radius:100px;">Yanıt bekleniyor</span>`
        : y.katilimDurumu === "katilacak" ? `<span style="font-size:11px; font-weight:800; color:#059669; background:#ECFDF5; padding:3px 9px; border-radius:100px;">✓ Katılacak · onay verildi</span>`
        : `<span style="font-size:11px; font-weight:800; color:#6B7280; background:#F3F4F6; padding:3px 9px; border-radius:100px;">Katılmayacak</span>`;
      const form = acik === anahtar ? `
        <div style="margin-top:10px; background:#F8FAFC; border:1px solid #E5E7EB; border-radius:12px; padding:12px;">
          <label style="display:flex; gap:9px; align-items:flex-start; cursor:pointer;">
            <input type="checkbox" id="oeoOnay" style="margin-top:3px; width:18px; height:18px; flex-shrink:0; accent-color:#059669;">
            <span style="font-size:12.5px; line-height:1.55; color:var(--c-ink);">${esc(onayMetni(e, o.ogrenciAdSoyad || "çocuğum"))}</span>
          </label>
          <div id="oeoHata" style="display:none; font-size:12px; color:#DC2626; margin-top:6px;">Katılım için onay kutusunu işaretleyin.</div>
          <div style="display:flex; gap:8px; margin-top:10px; flex-wrap:wrap;">
            <button class="ca-btn" style="flex:1; min-width:140px; padding:10px 12px; font-size:13px;" onclick="window._oeo.kaydet('${esc(e.id)}','${esc(o.id)}','katilacak')">Onayla ve gönder</button>
            <button style="padding:10px 12px; font-size:13px; border:1px solid #E5E7EB; background:white; border-radius:10px; cursor:pointer;" onclick="window._oeo.ac('')">Vazgeç</button>
          </div>
        </div>` : "";
      const dugmeler = !acikMi ? "" : `
        <div style="display:flex; gap:8px; margin-top:8px; flex-wrap:wrap;">
          <button style="flex:1; min-width:120px; padding:9px 10px; font-size:12.5px; font-weight:700; border-radius:10px; cursor:pointer; border:1.5px solid ${y?.katilimDurumu === "katilacak" ? "#059669" : "#D1D5DB"}; background:${y?.katilimDurumu === "katilacak" ? "#ECFDF5" : "white"}; color:#065F46;" onclick="window._oeo.ac('${esc(anahtar)}')">✓ Katılacak</button>
          <button style="flex:1; min-width:120px; padding:9px 10px; font-size:12.5px; font-weight:700; border-radius:10px; cursor:pointer; border:1.5px solid ${y?.katilimDurumu === "katilmayacak" ? "#6B7280" : "#D1D5DB"}; background:${y?.katilimDurumu === "katilmayacak" ? "#F3F4F6" : "white"}; color:#374151;" onclick="window._oeo.kaydet('${esc(e.id)}','${esc(o.id)}','katilmayacak')">✕ Katılmayacak</button>
        </div>`;
      return `<div style="padding:10px 0; border-top:1px solid #F1F2F7;">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">
          <div style="font-size:13.5px; font-weight:700; color:var(--c-ink);">${ad}</div>${durum}
        </div>${dugmeler}${form}
      </div>`;
    }).join("");

    const kucultDugmesi = pencere ? "" : `<button type="button" onclick="window._oeo.kucult('${esc(e.id)}', true)" aria-label="Kartı küçült" title="Küçült"
          style="position:absolute; top:8px; right:8px; width:32px; height:32px; border-radius:100px; border:1px solid #FDE68A; background:white; color:#92400E; font-size:14px; font-weight:900; cursor:pointer; display:flex; align-items:center; justify-content:center;">✕</button>`;
    return `<div class="ca-card" style="padding:0; overflow:hidden; margin-bottom:12px; border:1.5px solid #FDE68A;">
      <div style="position:relative; display:flex; gap:12px; padding:14px ${pencere ? "16px" : "48px"} 14px 16px; background:#FFFBEB; align-items:center;">
        ${gorsel ? `<button type="button" onclick="window._oeo.buyut(this.firstElementChild.src)" aria-label="Görseli büyüt" style="padding:0; border:0; background:none; cursor:zoom-in; flex-shrink:0; position:relative;"><img src="${esc(gorsel)}" alt="" style="width:56px; height:56px; object-fit:cover; border-radius:12px; display:block;"><span style="position:absolute; right:-4px; bottom:-4px; background:white; border-radius:100px; width:20px; height:20px; display:flex; align-items:center; justify-content:center; font-size:11px; box-shadow:0 1px 4px rgba(0,0,0,.25);">🔍</span></button>` : `<span style="font-size:30px;">🎭</span>`}
        <div style="flex:1; min-width:0;">
          <div class="ca-tile-sub" style="color:#B45309;">KATILIM ONAYI</div>
          <div class="ca-head" style="font-size:15px;">${esc(e.title)}</div>
          <div style="font-size:12px; color:var(--c-muted); margin-top:2px;">📅 ${esc(tarihYaz(e.date))}${saatYaz(e) ? " · ⏰ " + esc(saatYaz(e)) : ""}${e.location ? "<br>📍 " + esc(e.location) : ""}</div>
        </div>
        ${kucultDugmesi}
      </div>
      <div style="padding:4px 16px 12px;">
        ${e.shortDesc ? `<div style="font-size:12.5px; color:var(--c-muted); line-height:1.55; padding:8px 0;">${esc(e.shortDesc)}</div>` : ""}
        <div style="font-size:12px; color:var(--c-muted); padding-bottom:4px;">Öğrencilerimiz etkinliğe öğretmenleriyle katılır. ${acikMi ? "Yanıtınızı etkinlik başlayana kadar değiştirebilirsiniz." : "Yanıt süresi doldu."}</div>
        ${satirlar}
      </div>
    </div>`;
  }).join("");
  P().lucide();
}

function kucult(eventId, kucuk) {
  const eposta = (P().state.currentUser?.email || "").toLowerCase();
  kucukKaydet(eposta, eventId, kucuk);
  veliCiz();
}

async function kaydet(eventId, ogrenciId, durum) {
  const { fb, db, state, toast } = P();
  const e = veliDurum.etkinlikler.find(x => x.id === eventId);
  const o = (state.veliOgrenciler || []).find(x => x.id === ogrenciId);
  const user = state.currentUser;
  if (!e || !o || !user?.email) return;
  if (sinifKatilmiyorMu(e, cocukSinifi(state, o))) return;
  if (!yanitAcikMi(e)) { toast("Bu etkinlik için yanıt süresi doldu.", "error"); return; }
  if (durum === "katilacak" && !document.getElementById("oeoOnay")?.checked) {
    const h = document.getElementById("oeoHata"); if (h) h.style.display = "block";
    return;
  }
  const eposta = user.email.toLowerCase();
  const [veliAd = "", ...soy] = String(user.displayName || "").trim().split(/\s+/);
  const [cAd = "", ...cSoy] = String(o.ogrenciAdSoyad || "").trim().split(/\s+/);
  const simdi = new Date().toISOString();
  const kayit = {
    id: "reg-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    eventId: e.id,
    timestamp: simdi,
    kaynak: "portal",
    katilimciTuru: KATILIMCI_TURU,
    katilimDurumu: durum,
    ogrenciId: o.id,
    veliOnayi: durum === "katilacak"
      ? { verildi: true, metin: onayMetni(e, o.ogrenciAdSoyad || ""), surum: ONAY_METNI_SURUMU, tarih: simdi }
      : null,
    // Sitenin rapor ekranlarının beklediği alanlar
    parent: { name: veliAd || eposta.split("@")[0], surname: soy.join(" "), email: eposta, phone: "", district: "", address: "", attendeeCount: "0" },
    children: [{ name: cAd, surname: cSoy.join(" "), birthDate: o.dogumTarihi || "", ogrenciId: o.id }],
    extra: { heardFrom: "Veli Portalı", notes: "", allergies: "", emergencyName: "", emergencyPhone: "" },
    paymentMethod: "",
    userEmail: eposta,
    totalAttendees: 1,
    isBirCicekFamily: true,
    sadeceYetiskin: false
  };
  try {
    await fb.addDoc(fb.collection(db, KAYIT), kayit);
    veliDurum.yanit[e.id] = { ...(veliDurum.yanit[e.id] || {}), [o.id]: kayit };
    veliDurum.acik = "";
    // Bütün çocuklar için yanıt verildiyse kart küçülür (dokununca yeniden açılır)
    if (uygunCocuklar(e, state.veliOgrenciler || [], x => cocukSinifi(state, x)).every(x => veliDurum.yanit[e.id]?.[x.id])) kucukKaydet(eposta, e.id, true);
    veliCiz();
    toast(durum === "katilacak" ? "✓ Katılım onayınız alındı" : "Yanıtınız kaydedildi");
  } catch (err) {
    console.warn("etkinlik yanıtı:", err.code || err.message);
    toast("Yanıtınız kaydedilemedi, lütfen tekrar deneyin.", "error");
  }
}

// ───────────────────────────────────────────────────────────────────
// VELİ · AÇILIŞ PENCERESİ (duyuru popup'larından sonra)
// Yanıt bekleyen bir öğrenci etkinliği varsa, veli portala girince aynı kart
// bir pencerede açılır. "Daha sonra" bu oturum için kapatır; yanıt verilene
// kadar her girişte yeniden gelir.
// ───────────────────────────────────────────────────────────────────
export function yanitBekleyenler(etkinlikler = [], kayitlar = [], cocuklar = [], sinifBul = (o) => o.sinif || "", simdi = new Date()) {
  return ogrenciEtkinlikleri(etkinlikler, simdi).filter(e => {
    if (!yanitAcikMi(e, simdi)) return false;
    const son = sonYanitlar(kayitlar, e.id);
    return uygunCocuklar(e, cocuklar, sinifBul).some(o => !son[o.id]);
  });
}

export async function veliPopup() {
  if (document.getElementById("oeoPopup")) return;
  const { fb, db, state } = P();
  const eposta = (state.currentUser?.email || "").toLowerCase();
  const cocuklar = state.veliOgrenciler || [];
  if (!eposta || !cocuklar.length) return;
  let bekleyen = [];
  try {
    const [etk, snap] = await Promise.all([
      etkinlikleriOku(),
      fb.getDocs(fb.query(fb.collection(db, KAYIT), fb.where("userEmail", "==", eposta)))
    ]);
    bekleyen = yanitBekleyenler(etk, snap.docs.map(d => d.data()), cocuklar, o => cocukSinifi(state, o));
  } catch (e) { console.warn("öğrenci etkinliği penceresi:", e.code || e.message); return; }
  if (!bekleyen.length) return;
  const anahtar = "oeoPopup_" + eposta + "_" + bekleyen.map(e => e.id).join(",");
  try { if (sessionStorage.getItem(anahtar)) return; sessionStorage.setItem(anahtar, "1"); } catch (e) { /* gizli mod */ }

  const kat = document.createElement("div");
  kat.id = "oeoPopup";
  kat.setAttribute("role", "dialog");
  kat.setAttribute("aria-label", "Etkinlik katılım onayı");
  kat.style.cssText = "position:fixed; inset:0; z-index:10000; background:rgba(31,95,51,.4); backdrop-filter:blur(4px); display:flex; align-items:center; justify-content:center; padding:max(16px, env(safe-area-inset-top, 0px)) 16px max(16px, env(safe-area-inset-bottom, 0px));";
  kat.innerHTML = `<div style="background:var(--c-bg, #fff); border-radius:20px; width:100%; max-width:460px; max-height:calc(100vh - 32px); overflow-y:auto; box-shadow:0 24px 48px rgba(0,0,0,.18); padding:16px 14px 14px;">
      <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin:0 2px 10px;">
        <div style="font-size:12px; font-weight:800; color:#B45309; letter-spacing:.4px;">🎭 ETKİNLİK DUYURUSU · YANITINIZ BEKLENİYOR</div>
        <button type="button" id="oeoPopupKapat" aria-label="Kapat" style="width:34px; height:34px; border-radius:100px; border:0; background:#F3F4F6; font-size:15px; font-weight:800; cursor:pointer; flex-shrink:0;">✕</button>
      </div>
      <div id="oeoPopupKart"></div>
      <button type="button" id="oeoPopupSonra" style="width:100%; min-height:46px; margin-top:4px; border:1px solid #E5E7EB; background:white; border-radius:12px; font-size:14px; font-weight:600; color:#374151; cursor:pointer;">Daha sonra</button>
    </div>`;
  document.body.appendChild(kat);
  const kapat = () => {
    kat.remove();
    // Ana sayfadaki / Etkinlikler ekranındaki kart güncel yanıtla yeniden çizilsin
    for (const id of ["caHomeOgrenciEtkinlik", "caOgrenciEtkinlikOnay"]) if (document.getElementById(id)) veliKart(id);
  };
  kat.querySelector("#oeoPopupKapat").onclick = kapat;
  kat.querySelector("#oeoPopupSonra").onclick = kapat;
  await veliKart("oeoPopupKart");
}

// Etkinlik görselini tam ekranda gösterir (dokununca veya ✕ ile kapanır).
export function gorselBuyut(src) {
  if (!/^https:\/\//.test(String(src || ""))) return;
  document.getElementById("oeoGorselTamEkran")?.remove();
  const kat = document.createElement("div");
  kat.id = "oeoGorselTamEkran";
  kat.setAttribute("role", "dialog");
  kat.setAttribute("aria-label", "Etkinlik görseli");
  kat.style.cssText = "position:fixed; inset:0; z-index:100000; background:rgba(0,0,0,.92); display:flex; align-items:center; justify-content:center; padding:max(12px, env(safe-area-inset-top, 0px)) 12px max(12px, env(safe-area-inset-bottom, 0px)); cursor:zoom-out;";
  const img = document.createElement("img");
  img.src = src;
  img.alt = "";
  img.style.cssText = "max-width:100%; max-height:100%; object-fit:contain; border-radius:8px; touch-action:pinch-zoom;";
  const kapat = document.createElement("button");
  kapat.type = "button";
  kapat.textContent = "✕";
  kapat.setAttribute("aria-label", "Kapat");
  kapat.style.cssText = "position:absolute; top:max(12px, env(safe-area-inset-top, 0px)); right:12px; width:40px; height:40px; border-radius:100px; border:0; background:rgba(255,255,255,.9); font-size:18px; font-weight:800; cursor:pointer;";
  const kapa = () => { kat.remove(); document.removeEventListener("keydown", esc); };
  const esc = (ev) => { if (ev.key === "Escape") kapa(); };
  kat.addEventListener("click", kapa);
  document.addEventListener("keydown", esc);
  kat.append(img, kapat);
  document.body.appendChild(kat);
}

window._oeo = {
  buyut: gorselBuyut,
  filtre: (kimlik, durum) => yonetimFiltre(kimlik, durum),
  ac: (anahtar) => { veliDurum.acik = veliDurum.acik === anahtar ? "" : anahtar; veliCiz(); },
  kucult,
  kaydet,
  yonetimAc: (eventId) => yonetimAcKapa(eventId),
  yonetimTumu: (tumu) => yonetimTumu(tumu),
  bitisKaydet: (eventId) => bitisKaydet(eventId),
  sonlandir: (eventId, kapat) => sonlandir(eventId, kapat)
};

// ───────────────────────────────────────────────────────────────────
// YÖNETİM (kayıtları yalnız yönetici ve kurucu müdür okuyabilir)
// ───────────────────────────────────────────────────────────────────
export function sinifOzeti(ogrenciler = [], yanitlar = {}) {
  const sonuc = { katilacak: 0, katilmayacak: 0, yanitYok: 0, siniflar: {} };
  for (const o of ogrenciler) {
    const y = yanitlar[o.id];
    const d = !y ? "yanitYok" : y.katilimDurumu === "katilacak" ? "katilacak" : "katilmayacak";
    sonuc[d]++;
    (sonuc.siniflar[o.sinif || "Sınıfsız"] ||= []).push({ ...o, durum: d, zaman: y?.timestamp || "" });
  }
  return sonuc;
}

// Yönetim ekranı durumu: açık kartlar ve "tümünü göster" seçimi yenilemede korunur.
const ILK_GORUNEN = 10;
let yonetimDurum = { hedefId: "", etkinlikler: [], ozet: {}, acik: new Set(), tumu: false };

export async function yonetimKart(hedefId) {
  const el = document.getElementById(hedefId);
  if (!el) return;
  const { fb, db, state, ogrenciDurum } = P();
  let etkinlikler = [];
  try { etkinlikler = yonetimEtkinlikleri(await etkinlikleriOku()); } catch (e) { /* liste boş kalır */ }
  if (!etkinlikler.length) { el.innerHTML = ""; return; }

  const ogrenciler = (state.ogrenciList || [])
    .filter(o => ogrenciDurum(o, state.ayarListesi[o.id]) === "aktif")
    .map(o => ({ id: o.id, ad: o.ogrenciAdSoyad || o.adSoyad || "", sinif: state.ayarListesi[o.id]?.kayit?.sinif || o.sinif || "" }))
    .sort((a, b) => a.ad.localeCompare(b.ad, "tr"));

  const sonuclar = await Promise.all(etkinlikler.map(e =>
    fb.getDocs(fb.query(fb.collection(db, KAYIT), fb.where("eventId", "==", e.id)))
      .then(snap => sonYanitlar(snap.docs.map(d => d.data()), e.id))
      .catch(err => { console.warn("etkinlik yanıtları (yönetim):", err.code || err.message); return null; })));

  // Yanıtları okuyamayan personel (öğretmen vb.) için tek satırlık bilgi
  if (sonuclar.every(y => !y)) {
    const acik = etkinlikler.filter(e => etkinlikDurumu(e) === "acik");
    el.innerHTML = acik.length ? `<div style="background:#FFFBEB; border:1px solid #FDE68A; border-radius:12px; padding:12px 16px; margin-bottom:12px; font-size:13px;">
      🎭 <strong>${P().esc(acik.map(e => e.title).join(", "))}</strong> · veli yanıtlarını yalnız yönetici ve kurucu müdür görebilir.</div>` : "";
    return;
  }

  const ozet = {};
  etkinlikler.forEach((e, i) => {
    if (!sonuclar[i]) return;
    const haric = Array.isArray(e.katilmayanSiniflar) ? e.katilmayanSiniflar : [];
    ozet[e.id] = { oz: sinifOzeti(ogrenciler.filter(o => !sinifKatilmiyorMu(e, o.sinif)), sonuclar[i]), haric };
  });
  const ayniEkran = yonetimDurum.hedefId === hedefId;
  yonetimDurum = {
    hedefId, etkinlikler: etkinlikler.filter(e => ozet[e.id]), ozet,
    acik: ayniEkran ? yonetimDurum.acik : new Set(), tumu: ayniEkran ? yonetimDurum.tumu : false
  };
  yonetimCiz();
}

function yonetimCiz() {
  const { hedefId, etkinlikler, ozet, acik, tumu } = yonetimDurum;
  const el = document.getElementById(hedefId);
  if (!el) return;
  const { esc } = P();
  const kart = (e) => yonetimEtkinlikHTML(e, ozet[e.id].oz, ozet[e.id].haric, esc, { acik: acik.has(e.id) });
  const baslik = `<div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; margin-bottom:8px;">
      <div style="font-size:11px; font-weight:800; color:#B45309; letter-spacing:.4px;">ÖĞRENCİ ETKİNLİKLERİ · VELİ ONAYLARI</div>
      <div style="font-size:11.5px; color:var(--gray-600);">Ayrıntı için etkinliğe dokunun</div>
    </div>`;
  let govde;
  if (tumu) {
    govde = aylaraGore(etkinlikler).map(g => `<div style="margin:14px 0 8px; display:flex; align-items:center; gap:8px;">
        <span style="font-size:14px; font-weight:800; color:#111827;">${esc(g.baslik)}</span>
        <span style="font-size:11.5px; font-weight:700; color:var(--gray-600); background:#F3F4F6; padding:2px 8px; border-radius:100px;">${g.etkinlikler.length} etkinlik</span>
        <span style="flex:1; height:1px; background:#E5E7EB;"></span>
      </div>${g.etkinlikler.map(kart).join("")}`).join("");
  } else {
    govde = etkinlikler.slice(0, ILK_GORUNEN).map(kart).join("");
  }
  const dugme = etkinlikler.length > ILK_GORUNEN || tumu
    ? `<button type="button" onclick="window._oeo.yonetimTumu(${tumu ? "false" : "true"})" style="width:100%; min-height:42px; margin:2px 0 14px; border:1px dashed #FCD34D; background:#FFFBEB; color:#92400E; border-radius:12px; font-size:13px; font-weight:800; cursor:pointer;">
        ${tumu ? "Son etkinlikleri göster" : `Tümünü göster · ay ay (${etkinlikler.length} etkinlik)`}</button>` : "";
  el.innerHTML = baslik + govde + dugme;
}

function yonetimAcKapa(eventId) {
  if (yonetimDurum.acik.has(eventId)) yonetimDurum.acik.delete(eventId); else yonetimDurum.acik.add(eventId);
  yonetimCiz();
}

function yonetimTumu(tumu) {
  yonetimDurum.tumu = !!tumu;
  yonetimCiz();
}

async function etkinlikGuncelle(eventId, alanlar, mesaj) {
  const { fb, db, toast } = P();
  const e = yonetimDurum.etkinlikler.find(x => x.id === eventId);
  if (!e) return;
  try {
    await fb.updateDoc(fb.doc(db, "etkinlikler", e._docId || e.id), alanlar);
    toast(mesaj);
    yonetimDurum.acik.add(eventId);
    await yonetimKart(yonetimDurum.hedefId);
  } catch (err) {
    console.warn("etkinlik güncelleme:", err.code || err.message);
    toast(err.code === "permission-denied" ? "Bu değişikliği yalnız yönetim yapabilir." : "Kaydedilemedi, lütfen tekrar deneyin.", "error");
  }
}

// Velilerin ekranındaki bildirimin kalkacağı zaman (boş → etkinlik bitince)
async function bitisKaydet(eventId) {
  const { fb, state } = P();
  const kimlik = "oeoY_" + String(eventId).replace(/[^a-zA-Z0-9_-]/g, "");
  const deger = document.getElementById(kimlik + "_bitis")?.value || "";
  if (deger && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(deger)) return;
  await etkinlikGuncelle(eventId, {
    veliBildirimBitis: deger || fb.deleteField(),
    veliBildirimGuncelleyen: (state.currentUser?.email || "").toLowerCase()
  }, deger ? "Bildirim süresi kaydedildi" : "Bildirim etkinlik bitince kalkacak");
}

// Etkinliği elle sonlandırır ya da yeniden açar. Yanıtlar silinmez.
async function sonlandir(eventId, kapat) {
  const { fb, state } = P();
  const e = yonetimDurum.etkinlikler.find(x => x.id === eventId);
  if (!e) return;
  if (kapat && !confirm(`"${e.title}" sonlandırılsın mı?\n\nVelilerin ekranından kalkar ve yeni yanıt alınmaz. Gelen yanıtlar burada kalır.`)) return;
  await etkinlikGuncelle(eventId, {
    sonlandirildi: kapat ? { zaman: new Date().toISOString(), kim: (state.currentUser?.email || "").toLowerCase() } : fb.deleteField()
  }, kapat ? "Etkinlik sonlandırıldı" : "Etkinlik yeniden açıldı");
}

// Durum renkleri ve sıralaması (yönetim ekranı)
const DURUM = {
  katilacak:    { etiket: "Katılacak",    ikon: "✓", renk: "#047857", zemin: "#ECFDF5", kenar: "#6EE7B7", sira: 0 },
  katilmayacak: { etiket: "Katılmayacak", ikon: "✕", renk: "#B91C1C", zemin: "#FEF2F2", kenar: "#FCA5A5", sira: 1 },
  yanitYok:     { etiket: "Yanıt yok",    ikon: "…", renk: "#B45309", zemin: "#FFFBEB", kenar: "#FCD34D", sira: 2 }
};

function saatKisa(iso) {
  const d = new Date(iso || "");
  if (isNaN(d)) return "";
  return `${d.getDate()} ${AYLAR[d.getMonth()].slice(0, 3)} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

// Bir etkinliğin yönetim kartı (açılır kapanır). Kapalıyken başlık, durum ve
// üç sayı görünür; açınca üç özet kutusu (dokununca listeyi süzer), sınıf
// sınıf çocuk kartları ve velilere gösterim ayarı / sonlandırma gelir.
export function yonetimEtkinlikHTML(e, oz, haric, esc, { acik = true, simdi = new Date() } = {}) {
  const kimlik = "oeoY_" + String(e.id).replace(/[^a-zA-Z0-9_-]/g, "");
  const toplam = oz.katilacak + oz.katilmayacak + oz.yanitYok;
  const durum = etkinlikDurumu(e, simdi);
  const bitis = bildirimBitisi(e);
  const varsayilan = bildirimBitisi({ ...e, veliBildirimBitis: "" });
  const rozet = durum === "acik"
    ? `<span style="font-size:11px; font-weight:800; color:#047857; background:#ECFDF5; border:1px solid #6EE7B7; padding:2px 8px; border-radius:100px;">● Velilere açık${bitis ? " · bitiş " + esc(saatKisa(bitis)) : ""}</span>`
    : durum === "sonlandirildi"
      ? `<span style="font-size:11px; font-weight:800; color:#B91C1C; background:#FEF2F2; border:1px solid #FCA5A5; padding:2px 8px; border-radius:100px;">■ Sonlandırıldı${saatKisa(e.sonlandirildi.zaman) ? " · " + esc(saatKisa(e.sonlandirildi.zaman)) : ""}</span>`
      : `<span style="font-size:11px; font-weight:800; color:#4B5563; background:#F3F4F6; border:1px solid #E5E7EB; padding:2px 8px; border-radius:100px;">✓ Süresi doldu</span>`;
  const mini = (k) => `<span style="font-size:11.5px; font-weight:800; color:${DURUM[k].renk}; background:${DURUM[k].zemin}; padding:2px 8px; border-radius:100px;">${DURUM[k].ikon} ${oz[k]}</span>`;
  const ust = `<button type="button" onclick="window._oeo.yonetimAc('${esc(e.id)}')" aria-expanded="${acik ? "true" : "false"}"
      style="width:100%; display:flex; align-items:flex-start; gap:10px; text-align:left; cursor:pointer; background:none; border:0; padding:0; font:inherit; color:inherit;">
      <span style="flex:1; min-width:0;">
        <span style="display:block; font-size:15.5px; font-weight:700; color:#111827;">${esc(e.title)}</span>
        <span style="display:block; font-size:12.5px; color:var(--gray-600); margin-top:2px;">📅 ${esc(tarihYaz(e.date))}${saatYaz(e) ? " · ⏰ " + esc(saatYaz(e)) : ""}${e.location && acik ? " · 📍 " + esc(e.location) : ""}</span>
        <span style="display:flex; gap:6px; flex-wrap:wrap; margin-top:7px;">${rozet}${mini("katilacak")}${mini("katilmayacak")}${mini("yanitYok")}</span>
      </span>
      <span aria-hidden="true" style="flex-shrink:0; width:30px; height:30px; border-radius:100px; background:#FFFBEB; border:1px solid #FDE68A; color:#B45309; font-weight:900; display:flex; align-items:center; justify-content:center; transform:rotate(${acik ? "180" : "0"}deg);">⌄</span>
    </button>`;
  const kenar = durum === "acik" ? "#B45309" : durum === "sonlandirildi" ? "#B91C1C" : "#9CA3AF";
  if (!acik) {
    return `<div id="${kimlik}" style="background:white; border:1px solid ${durum === "acik" ? "#FDE68A" : "#E5E7EB"}; border-left:4px solid ${kenar}; border-radius:12px; padding:12px 14px; margin-bottom:10px;">${ust}</div>`;
  }
  const ozetKutu = (anahtar) => {
    const d = DURUM[anahtar];
    return `<button type="button" data-oeo-filtre="${anahtar}" onclick="window._oeo.filtre('${kimlik}','${anahtar}')"
      style="text-align:left; cursor:pointer; background:${d.zemin}; border:1.5px solid ${d.kenar}; border-radius:12px; padding:10px 12px; display:flex; align-items:center; gap:10px; min-width:0;">
      <span style="width:30px; height:30px; border-radius:100px; background:${d.renk}; color:white; font-weight:900; font-size:14px; display:flex; align-items:center; justify-content:center; flex-shrink:0;">${d.ikon}</span>
      <span style="min-width:0;"><span style="display:block; font-size:22px; font-weight:900; line-height:1; color:${d.renk};">${oz[anahtar]}</span>
      <span style="display:block; font-size:12px; font-weight:700; color:${d.renk}; margin-top:3px;">${d.etiket}</span></span>
    </button>`;
  };
  const cocukKart = (x) => {
    const d = DURUM[x.durum];
    const zaman = x.durum !== "yanitYok" && saatKisa(x.zaman) ? ` · ${esc(saatKisa(x.zaman))}` : "";
    return `<div data-oeo-durum="${x.durum}" style="display:flex; align-items:center; gap:8px; background:${d.zemin}; border:1px solid ${d.kenar}; border-left:4px solid ${d.renk}; border-radius:10px; padding:7px 10px; min-width:0;">
      <span style="width:20px; height:20px; border-radius:100px; background:${d.renk}; color:white; font-size:11px; font-weight:900; display:flex; align-items:center; justify-content:center; flex-shrink:0;">${d.ikon}</span>
      <span style="min-width:0;"><span style="display:block; font-size:13px; font-weight:700; color:#111827; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(x.ad)}</span>
      <span style="display:block; font-size:11px; font-weight:700; color:${d.renk};">${d.etiket}${zaman}</span></span>
    </div>`;
  };
  const siniflar = Object.keys(oz.siniflar).sort((a, b) => a.localeCompare(b, "tr")).map(s => {
    const liste = oz.siniflar[s].slice().sort((a, b) => DURUM[a.durum].sira - DURUM[b.durum].sira || a.ad.localeCompare(b.ad, "tr"));
    const say = (k) => liste.filter(x => x.durum === k).length;
    const rozet = (k) => `<span style="font-size:11px; font-weight:800; color:${DURUM[k].renk}; background:${DURUM[k].zemin}; padding:2px 8px; border-radius:100px;">${say(k)} ${DURUM[k].etiket.toLocaleLowerCase("tr")}</span>`;
    return `<div data-oeo-sinif style="margin-top:14px;">
      <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:8px;">
        <span style="font-size:14px; font-weight:800; color:#111827; margin-right:4px;">${esc(s)}</span>
        ${rozet("katilacak")}${rozet("katilmayacak")}${rozet("yanitYok")}
      </div>
      <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(190px, 1fr)); gap:6px;">${liste.map(cocukKart).join("")}</div>
    </div>`;
  }).join("");
  const kontroller = `<div style="margin-top:16px; background:#F8FAFC; border:1px solid #E5E7EB; border-radius:12px; padding:12px;">
      <div style="font-size:13px; font-weight:800; color:#111827;">Veli ekranındaki bildirim</div>
      <div style="font-size:12px; color:var(--gray-600); margin-top:3px; line-height:1.5;">Boş bırakırsanız bildirim etkinlik bitince${varsayilan ? " (" + esc(saatKisa(varsayilan)) + ")" : ""} kendiliğinden kalkar. Sonlandırınca yeni yanıt alınmaz; gelen yanıtlar burada kalır.</div>
      <div style="display:flex; gap:8px; align-items:flex-end; flex-wrap:wrap; margin-top:10px;">
        <label style="flex:1; min-width:200px;">
          <span style="display:block; font-size:11.5px; font-weight:700; color:#374151; margin-bottom:4px;">Velilere şu zamana kadar görünsün</span>
          <input type="datetime-local" id="${kimlik}_bitis" value="${esc(String(e.veliBildirimBitis || "").slice(0, 16))}" style="width:100%; min-height:40px; box-sizing:border-box; border:1px solid #D1D5DB; border-radius:10px; padding:6px 10px; font-size:14px; background:white;">
        </label>
        <button type="button" onclick="window._oeo.bitisKaydet('${esc(e.id)}')" style="min-height:40px; padding:0 16px; border:0; border-radius:10px; background:#B45309; color:white; font-size:13px; font-weight:800; cursor:pointer;">Kaydet</button>
      </div>
      <div style="margin-top:10px;">${durum === "sonlandirildi"
        ? `<button type="button" onclick="window._oeo.sonlandir('${esc(e.id)}', false)" style="min-height:40px; padding:0 14px; border:1px solid #D1D5DB; border-radius:10px; background:white; color:#374151; font-size:13px; font-weight:700; cursor:pointer;">↺ Yeniden aç</button>`
        : `<button type="button" onclick="window._oeo.sonlandir('${esc(e.id)}', true)" style="min-height:40px; padding:0 14px; border:1.5px solid #FCA5A5; border-radius:10px; background:#FEF2F2; color:#B91C1C; font-size:13px; font-weight:800; cursor:pointer;">■ Etkinliği sonlandır</button>`}</div>
    </div>`;
  return `<div id="${kimlik}" style="background:white; border:1px solid ${durum === "acik" ? "#FDE68A" : "#E5E7EB"}; border-left:4px solid ${kenar}; border-radius:12px; padding:12px 14px; margin-bottom:10px;">
      ${ust}
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(130px, 1fr)); gap:8px; margin:12px 0 6px;">
        ${ozetKutu("katilacak")}${ozetKutu("katilmayacak")}${ozetKutu("yanitYok")}
      </div>
      <div style="display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap; font-size:12px; color:var(--gray-600);">
        <span>${toplam} öğrenci${haric.length ? ` · Katılmayan sınıflar (velilere sorulmaz): ${esc(haric.join(", "))}` : ""}</span>
        <span data-oeo-filtre-bilgi style="font-weight:700;"></span>
      </div>
      ${siniflar}
      ${kontroller}
    </div>`;
}

// Özet kutusuna dokununca yalnız o durumdaki çocuklar görünür; tekrar dokununca hepsi.
function yonetimFiltre(kimlik, durum) {
  const kok = document.getElementById(kimlik);
  if (!kok) return;
  const yeni = kok.dataset.oeoFiltre === durum ? "" : durum;
  kok.dataset.oeoFiltre = yeni;
  kok.querySelectorAll("[data-oeo-filtre]").forEach(b => {
    b.style.opacity = !yeni || b.dataset.oeoFiltre === yeni ? "1" : ".45";
    b.style.boxShadow = b.dataset.oeoFiltre === yeni ? "0 0 0 2px currentColor inset" : "none";
  });
  kok.querySelectorAll("[data-oeo-durum]").forEach(k => { k.style.display = !yeni || k.dataset.oeoDurum === yeni ? "flex" : "none"; });
  kok.querySelectorAll("[data-oeo-sinif]").forEach(s => {
    s.style.display = [...s.querySelectorAll("[data-oeo-durum]")].some(k => k.style.display !== "none") ? "block" : "none";
  });
  const bilgi = kok.querySelector("[data-oeo-filtre-bilgi]");
  if (bilgi) bilgi.innerHTML = yeni ? `Yalnız "${DURUM[yeni].etiket}" gösteriliyor · <a href="#" onclick="window._oeo.filtre('${kimlik}','${yeni}'); return false;">hepsini göster</a>` : "";
}


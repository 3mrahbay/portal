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

// Etkinlik başlamadan yanıt değiştirilebilir (saat yoksa gün sonuna kadar).
export function yanitAcikMi(e, simdi = new Date()) {
  const bas = new Date(`${e.date}T${e.startTime || "23:59"}:00`);
  return !isNaN(bas) && simdi < bas;
}

// Yayındaki, bugün ya da sonrasındaki öğrenci etkinlikleri (yakın önce).
export function ogrenciEtkinlikleri(liste = [], simdi = new Date()) {
  const bugun = `${simdi.getFullYear()}-${String(simdi.getMonth() + 1).padStart(2, "0")}-${String(simdi.getDate()).padStart(2, "0")}`;
  return liste
    .filter(e => e && e.status === "published" && e.katilimciTuru === KATILIMCI_TURU && typeof e.date === "string" && e.date.slice(0, 10) >= bugun)
    .sort((a, b) => `${a.date}${a.startTime || ""}`.localeCompare(`${b.date}${b.startTime || ""}`));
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
  return snap.docs.map(d => ({ ...d.data(), id: d.data().id || d.id }));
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

function veliCiz() {
  const { hedefId, etkinlikler, yanit, acik } = veliDurum;
  const el = document.getElementById(hedefId);
  if (!el) return;
  const { state, esc } = P();
  const cocuklar = state.veliOgrenciler || [];

  el.hidden = false;
  el.innerHTML = etkinlikler.map(e => {
    const acikMi = yanitAcikMi(e);
    const gorsel = Array.isArray(e.images) && /^https:\/\//.test(e.images[0] || "") ? e.images[0] : "";
    const satirlar = uygunCocuklar(e, cocuklar, o => cocukSinifi(state, o)).map(o => {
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

    return `<div class="ca-card" style="padding:0; overflow:hidden; margin-bottom:12px; border:1.5px solid #FDE68A;">
      <div style="display:flex; gap:12px; padding:14px 16px; background:#FFFBEB; align-items:center;">
        ${gorsel ? `<button type="button" onclick="window._oeo.buyut(this.firstElementChild.src)" aria-label="Görseli büyüt" style="padding:0; border:0; background:none; cursor:zoom-in; flex-shrink:0; position:relative;"><img src="${esc(gorsel)}" alt="" style="width:56px; height:56px; object-fit:cover; border-radius:12px; display:block;"><span style="position:absolute; right:-4px; bottom:-4px; background:white; border-radius:100px; width:20px; height:20px; display:flex; align-items:center; justify-content:center; font-size:11px; box-shadow:0 1px 4px rgba(0,0,0,.25);">🔍</span></button>` : `<span style="font-size:30px;">🎭</span>`}
        <div style="flex:1; min-width:0;">
          <div class="ca-tile-sub" style="color:#B45309;">KATILIM ONAYI</div>
          <div class="ca-head" style="font-size:15px;">${esc(e.title)}</div>
          <div style="font-size:12px; color:var(--c-muted); margin-top:2px;">📅 ${esc(tarihYaz(e.date))}${saatYaz(e) ? " · ⏰ " + esc(saatYaz(e)) : ""}${e.location ? "<br>📍 " + esc(e.location) : ""}</div>
        </div>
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
  kaydet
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

export async function yonetimKart(hedefId) {
  const el = document.getElementById(hedefId);
  if (!el) return;
  const { fb, db, state, esc, ogrenciDurum } = P();
  let etkinlikler = [];
  try { etkinlikler = ogrenciEtkinlikleri(await etkinlikleriOku()); } catch (e) { /* liste boş kalır */ }
  if (!etkinlikler.length) { el.innerHTML = ""; return; }

  const ogrenciler = (state.ogrenciList || [])
    .filter(o => ogrenciDurum(o, state.ayarListesi[o.id]) === "aktif")
    .map(o => ({ id: o.id, ad: o.ogrenciAdSoyad || o.adSoyad || "", sinif: state.ayarListesi[o.id]?.kayit?.sinif || o.sinif || "" }))
    .sort((a, b) => a.ad.localeCompare(b.ad, "tr"));

  const kartlar = [];
  for (const e of etkinlikler) {
    let yanitlar = null;
    try {
      const snap = await fb.getDocs(fb.query(fb.collection(db, KAYIT), fb.where("eventId", "==", e.id)));
      yanitlar = sonYanitlar(snap.docs.map(d => d.data()), e.id);
    } catch (err) { console.warn("etkinlik yanıtları (yönetim):", err.code || err.message); }

    if (!yanitlar) {
      kartlar.push(`<div style="background:#FFFBEB; border:1px solid #FDE68A; border-radius:12px; padding:14px 18px; margin-bottom:12px; font-size:13px;">
        <strong>${esc(e.title)}</strong> · veli yanıtlarını yalnız yönetici ve kurucu müdür görebilir.</div>`);
      continue;
    }
    const haric = Array.isArray(e.katilmayanSiniflar) ? e.katilmayanSiniflar : [];
    const oz = sinifOzeti(ogrenciler.filter(o => !sinifKatilmiyorMu(e, o.sinif)), yanitlar);
    kartlar.push(yonetimEtkinlikHTML(e, oz, haric, esc));
  }
  el.innerHTML = kartlar.join("");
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

// Bir etkinliğin yönetim kartı: üstte üç özet kutusu (dokununca listeyi süzer),
// altta sınıf sınıf çocuk kartları (ad ve durum aynı kutuda).
export function yonetimEtkinlikHTML(e, oz, haric, esc) {
  const kimlik = "oeoY_" + String(e.id).replace(/[^a-zA-Z0-9_-]/g, "");
  const toplam = oz.katilacak + oz.katilmayacak + oz.yanitYok;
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
  return `<div id="${kimlik}" style="background:white; border:1px solid #FDE68A; border-left:4px solid #B45309; border-radius:12px; padding:14px 16px; margin-bottom:12px;">
      <div style="font-size:11px; font-weight:800; color:#B45309; letter-spacing:.4px;">ÖĞRENCİ ETKİNLİĞİ · VELİ ONAYLARI</div>
      <div style="font-size:16px; font-weight:700; margin:4px 0;">${esc(e.title)}</div>
      <div style="font-size:12.5px; color:var(--gray-600);">📅 ${esc(tarihYaz(e.date))}${saatYaz(e) ? " · ⏰ " + esc(saatYaz(e)) : ""}${e.location ? " · 📍 " + esc(e.location) : ""}</div>
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(130px, 1fr)); gap:8px; margin:12px 0 6px;">
        ${ozetKutu("katilacak")}${ozetKutu("katilmayacak")}${ozetKutu("yanitYok")}
      </div>
      <div style="display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap; font-size:12px; color:var(--gray-600);">
        <span>${toplam} öğrenci${haric.length ? ` · Katılmayan sınıflar (velilere sorulmaz): ${esc(haric.join(", "))}` : ""}</span>
        <span data-oeo-filtre-bilgi style="font-weight:700;"></span>
      </div>
      ${siniflar}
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


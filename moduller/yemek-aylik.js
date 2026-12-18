// ═══════════════════════════════════════════════════════════════════
// AYLIK YEMEK MENÜSÜ — moduller/yemek-aylik.js            (Aralık 2026)
//
// • Yönetim: ayın tüm iş günlerini tek tabloda gösterir; kopyala-yapıştır,
//   Excel/Word'den tablo yapıştırma, öneriler, toplu doldurma, tatil günü.
// • Öğretmen: aynı ayı salt okunur görür.
// • Veli: aylık görünüm + aylık PDF indirme.
//
// VERİ (değişmedi — ZEKY ile aynı): yemekMenuleri/{haftanınPazartesiISO}
//   { haftaBaslangic, gunler:[5 gün]{ sabah|ogle|ikindi:{yemek,kalori,alerjen},
//     tatil? }, guncellendi, guncelleyen }
// Aylık ekran kaydederken yalnız o ayın günlerini ilgili hafta belgelerine
// yazar; komşu ayın aynı haftadaki günlerine dokunmaz.
// Yeni alan: gunler[i].tatil (metin). ZEKY bu alanı henüz göstermez.
// PDF ayarları: ayarlar/yemekMenusu { ogunSaatleri, ustNot, altNot }.
//
// Kullanım:
//   m.yonetimKur("yemekMenusuGorunum")       — yönetim/öğretmen aylık ekranı
//   m.veliAracKur("caYemekAyArac", {...})    — veli ekranına Haftalık/Aylık + PDF
//   m.ayPdfIndir(yil, ay)                     — ay: 0-11
// ═══════════════════════════════════════════════════════════════════

const P = () => window.PortalAPI;

// ── Sabitler ──────────────────────────────────────────────────────
export const GUNLER = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma"];
export const GUN_KISA = ["Pzt", "Sal", "Çar", "Per", "Cum"];
export const AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz",
  "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
export const OGUNLER = [
  { key: "sabah", ad: "Kahvaltı", renk: "#B45309", zemin: "#FEF3C7", pdf: [180, 83, 9], eski: ["kahvalti"] },
  { key: "ogle", ad: "Öğle Yemeği", renk: "#BE185D", zemin: "#FCE7F3", pdf: [190, 24, 93], eski: ["anaYemek"] },
  { key: "ikindi", ad: "İkindi", renk: "#0369A1", zemin: "#E0F2FE", pdf: [3, 105, 161], eski: [] }
];
const OGUN_ANAHTAR = OGUNLER.map(o => o.key);
export const PDF_VARSAYILAN = {
  ogunSaatleri: { sabah: "08:30–09:15", ogle: "12:05–12:45", ikindi: "15:00" },
  ustNot: "Şekersiz · katkısız · ev yapımı",
  altNot: "Menüde mevsim ve tedarik durumuna göre küçük değişiklikler olabilir. Alerjisi olan çocuklarımız için mutfağımız ayrıca bilgilendirilir."
};
const DUZENLEYEN_ROLLER = ["kurucu_mudur", "mudur", "mudur_yardimcisi", "egitim_koordinator"];

// ── Saf yardımcılar (testlerde kullanılır) ────────────────────────
export function esc(d) {
  return String(d ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

export function iso(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function isoTarihe(s) {
  const [y, a, g] = String(s).split("-").map(Number);
  return new Date(y, a - 1, g);
}

export function pazartesi(t) {
  const d = new Date(t);
  const g = d.getDay();
  d.setDate(d.getDate() + (g === 0 ? -6 : 1 - g));
  d.setHours(0, 0, 0, 0);
  return d;
}

/** Ayın haftaları: yalnız ayın en az bir iş gününü içeren haftalar. ay: 0-11 */
export function ayHaftalari(yil, ay) {
  const haftalar = [];
  let pzt = pazartesi(new Date(yil, ay, 1));
  const son = new Date(yil, ay + 1, 0);
  while (pzt <= son) {
    const gunler = [];
    for (let i = 0; i < 5; i++) {
      const t = new Date(pzt);
      t.setDate(pzt.getDate() + i);
      gunler.push({ iso: iso(t), tarih: t, gunIdx: i, ayIcinde: t.getMonth() === ay && t.getFullYear() === yil });
    }
    if (gunler.some(g => g.ayIcinde)) haftalar.push({ kod: iso(pzt), gunler });
    pzt = new Date(pzt);
    pzt.setDate(pzt.getDate() + 7);
  }
  return haftalar;
}

/** Ayın iş günleri, sırayla. */
export function ayGunleri(yil, ay) {
  return ayHaftalari(yil, ay).flatMap((h, hIdx) =>
    h.gunler.filter(g => g.ayIcinde).map(g => ({ ...g, haftaKodu: h.kod, haftaSira: hIdx })));
}

function ogunNormalize(v) {
  if (!v) return { yemek: "", kalori: "", alerjen: "" };
  if (typeof v === "string") return { yemek: v.trim(), kalori: "", alerjen: "" };
  return {
    yemek: String(v.yemek ?? v.ad ?? v.icerik ?? "").trim(),
    kalori: String(v.kalori ?? "").trim(),
    alerjen: String(v.alerjen ?? "").trim()
  };
}

export function bosGun() {
  const g = { tatil: "" };
  for (const o of OGUNLER) g[o.key] = { yemek: "", kalori: "", alerjen: "" };
  return g;
}

/** Eski/yeni biçimdeki bir günü {sabah,ogle,ikindi,tatil} biçimine getirir. */
export function gunNormalize(g) {
  const sonuc = bosGun();
  if (!g || typeof g !== "object") return sonuc;
  for (const o of OGUNLER) {
    let v = g[o.key];
    if (!v) for (const e of o.eski) if (g[e]) { v = g[e]; break; }
    sonuc[o.key] = ogunNormalize(v);
  }
  sonuc.tatil = String(g.tatil || "").trim();
  return sonuc;
}

export function gunBosMu(g) {
  return !g || (!String(g.tatil || "").trim() &&
    OGUNLER.every(o => !String(g[o.key]?.yemek || "").trim()));
}

export function gunEsitMi(a, b) {
  return JSON.stringify(gunNormalize(a)) === JSON.stringify(gunNormalize(b));
}

/** Hafta belgelerinden (kod → data) ayın günlerini çıkarır: iso → gün */
export function ayVerisiCikar(haftaDoclari, yil, ay) {
  const veri = {};
  for (const g of ayGunleri(yil, ay)) {
    const d = haftaDoclari?.[g.haftaKodu];
    veri[g.iso] = gunNormalize(d?.gunler?.[g.gunIdx]);
  }
  return veri;
}

/**
 * Bir hafta belgesinin yeni hâlini üretir. Yalnız verilen gün indeksleri değişir,
 * diğer günler (komşu ayın günleri) olduğu gibi kalır.
 * Belge yoksa ve yazılacak her şey boşsa null döner (gereksiz belge açılmaz).
 */
export function haftaDocuGuncelle(mevcut, haftaKodu, degisiklikler, eposta, zaman = new Date()) {
  const gunler = [];
  for (let i = 0; i < 5; i++) {
    const eski = mevcut?.gunler?.[i];
    const yeni = Object.prototype.hasOwnProperty.call(degisiklikler, i) ? degisiklikler[i] : null;
    const kaynak = yeni ? gunNormalize(yeni) : (eski ? gunNormalize(eski) : bosGun());
    const gun = {};
    for (const k of OGUN_ANAHTAR) gun[k] = { ...kaynak[k] };
    if (kaynak.tatil) gun.tatil = kaynak.tatil;
    else if (yeni && eski && eski.tatil) gun.tatil = "";
    gunler.push(gun);
  }
  if (!mevcut && gunler.every(g => gunBosMu(g))) return null;
  return {
    haftaBaslangic: haftaKodu,
    gunler,
    guncellendi: zaman.toISOString(),
    guncelleyen: eposta || ""
  };
}

/** Pano metnini tabloya çevirir (Excel sekme+satır, tırnaklı hücreler). */
export function tabloMetniCoz(metin) {
  const s = String(metin ?? "").replace(/\r\n?/g, "\n");
  const satirlar = [];
  let satir = [], hucre = "", tirnak = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (tirnak) {
      if (c === '"' && s[i + 1] === '"') { hucre += '"'; i++; }
      else if (c === '"') tirnak = false;
      else hucre += c;
    } else if (c === '"' && hucre === "") tirnak = true;
    else if (c === "\t") { satir.push(hucre); hucre = ""; }
    else if (c === "\n") { satir.push(hucre); satirlar.push(satir); satir = []; hucre = ""; }
    else hucre += c;
  }
  if (hucre !== "" || satir.length) { satir.push(hucre); satirlar.push(satir); }
  const temiz = satirlar.map(r => r.map(h => h.replace(/\s+\n/g, "\n").trim()));
  while (temiz.length && temiz[temiz.length - 1].every(h => !h)) temiz.pop();
  return temiz;
}

const OGUN_REGEX = [
  ["sabah", /^(🌅\s*)?(sabah|kahvalt)/],
  ["ogle", /^(🍽\S*\s*)?(öğle|ogle|ana\s*yemek)/],
  ["ikindi", /^(🍎\s*)?(ikindi|ara\s*öğün|atıştırma|atistirma)/]
];
const GUN_REGEX = /^(pzt|pazartesi|sal[ıi]?|çar|car|çarşamba|carsamba|per|perşembe|persembe|cum|cuma|cmt|cumartesi|paz|pazar)\b|^\d{1,2}([./-]\d{1,2}([./-]\d{2,4})?)?(\s+\p{L}+)*$/iu;

function ogunBul(metin) {
  const t = String(metin || "").toLocaleLowerCase("tr");
  if (t.length > 25) return null;
  const m = OGUN_REGEX.find(([, r]) => r.test(t));
  return m ? m[0] : null;
}
function gunEtiketiMi(metin) {
  const t = String(metin || "").trim().toLocaleLowerCase("tr");
  return !!t && t.length <= 30 && GUN_REGEX.test(t);
}

/**
 * Yapıştırılan tabloyu yorumlar → gün gün liste [{sabah?, ogle?, ikindi?}].
 * Desteklenen biçimler:
 *  1) Satır = gün, sütun = öğün (ilk sütun gün/tarih olabilir, ilk satır başlık olabilir)
 *  2) Satır = öğün, sütun = gün (basılı menülerdeki yaygın düzen)
 *  3) Başlıksız düz tablo: sütunlar odaktaki öğünden başlayarak sırayla eşlenir
 */
export function yapistirmaYorumla(satirlar, baslangicOgun = "sabah") {
  let r = (satirlar || []).filter(s => s.some(h => h));
  if (!r.length) return { gunler: [], bicim: "bos" };

  // 2) Satırlar öğün ise (ilk sütunda en az 2 öğün adı)
  const ilkSutunOgun = r.map(s => ogunBul(s[0]));
  if (ilkSutunOgun.filter(Boolean).length >= 2) {
    const ogunSatirlari = r.filter((s, i) => ilkSutunOgun[i]);
    const genislik = Math.max(...ogunSatirlari.map(s => s.length)) - 1;
    const gunler = [];
    for (let c = 0; c < genislik; c++) {
      const gun = {};
      ogunSatirlari.forEach(s => {
        const deger = (s[c + 1] || "").trim();
        if (deger) gun[ogunBul(s[0])] = deger;
      });
      gunler.push(gun);
    }
    while (gunler.length && !Object.keys(gunler[gunler.length - 1]).length) gunler.pop();
    return { gunler, bicim: "ogun-satir" };
  }

  // 1) Başlık satırı öğün adlarını içeriyorsa sütunları ona göre eşle
  let sutunlar = null;
  const baslik = r[0].map(ogunBul);
  if (baslik.filter(Boolean).length >= 1 && r[0].every(h => !h || ogunBul(h) || gunEtiketiMi(h) || /^(g[üu]n|tarih)$/i.test(h.trim()))) {
    sutunlar = baslik;
    r = r.slice(1);
  }
  // İlk sütun gün/tarih ise at
  const gunSutunu = r.length > 0 && r.filter(s => gunEtiketiMi(s[0])).length >= Math.ceil(r.length / 2) && r.some(s => s.length > 1);
  if (sutunlar) {
    return {
      gunler: r.map(s => {
        const gun = {};
        s.forEach((h, i) => { if (sutunlar[i] && h) gun[sutunlar[i]] = h; });
        return gun;
      }),
      bicim: "baslikli"
    };
  }
  const bas = Math.max(0, OGUN_ANAHTAR.indexOf(baslangicOgun));
  return {
    gunler: r.map(s => {
      const hucreler = gunSutunu ? s.slice(1) : s;
      const gun = {};
      hucreler.forEach((h, i) => { const k = OGUN_ANAHTAR[bas + i]; if (k && h) gun[k] = h; });
      return gun;
    }),
    bicim: gunSutunu ? "gun-sutunlu" : "duz"
  };
}

/** Önceki ayın menüsünü yeni aya eşler: aynı hafta sırası + aynı gün adı. */
export function gecenAydanEsle(oncekiVeri, oyil, oay, yil, ay) {
  const kaynak = {};
  ayHaftalari(oyil, oay).forEach((h, hs) => h.gunler.forEach(g => {
    if (g.ayIcinde) kaynak[`${hs}-${g.gunIdx}`] = oncekiVeri[g.iso];
  }));
  const sonuc = {};
  ayHaftalari(yil, ay).forEach((h, hs) => h.gunler.forEach(g => {
    if (!g.ayIcinde) return;
    const k = kaynak[`${hs}-${g.gunIdx}`] || kaynak[`${Math.min(hs, 3)}-${g.gunIdx}`];
    if (k && !gunBosMu(k)) sonuc[g.iso] = gunNormalize({ ...k, tatil: "" });
  }));
  return sonuc;
}

/** Sık kullanılan yemekler (öğüne göre, kullanım sayısına göre sıralı). */
export function oneriListesi(...veriler) {
  const say = {};
  for (const v of veriler) for (const gun of Object.values(v || {})) for (const o of OGUNLER) {
    const t = String(gun?.[o.key]?.yemek || "").trim();
    if (!t) continue;
    say[o.key] = say[o.key] || new Map();
    say[o.key].set(t, (say[o.key].get(t) || 0) + 1);
  }
  const sonuc = {};
  for (const o of OGUNLER) sonuc[o.key] = [...(say[o.key] || new Map()).entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "tr")).map(([t]) => t);
  return sonuc;
}

/** Ayı Excel'e yapıştırılabilir metne çevirir. */
export function ayTsv(veri, yil, ay, gunListesi = null) {
  const temiz = s => String(s || "").replace(/\t/g, " ").replace(/\n/g, ", ");
  const satirlar = [["Tarih", "Gün", ...OGUNLER.map(o => o.ad)].join("\t")];
  for (const g of (gunListesi || ayGunleri(yil, ay))) {
    const d = veri[g.iso] || bosGun();
    satirlar.push([g.tarih.toLocaleDateString("tr-TR"), GUNLER[g.gunIdx],
      ...(d.tatil ? [`Tatil: ${temiz(d.tatil)}`, "", ""] : OGUNLER.map(o => temiz(d[o.key].yemek)))].join("\t"));
  }
  return satirlar.join("\n");
}

export function turkceKucuk(s) { return String(s || "").toLocaleLowerCase("tr"); }

// ── Firestore ─────────────────────────────────────────────────────
async function haftaDoclariniOku(kodlar) {
  const { db, fb } = P();
  const sonuc = {};
  await Promise.all(kodlar.map(async kod => {
    try {
      const s = await fb.getDoc(fb.doc(db, "yemekMenuleri", kod));
      if (s.exists()) sonuc[kod] = s.data();
    } catch (e) { console.warn("Menü haftası okunamadı:", kod, e?.message); }
  }));
  return sonuc;
}

async function ayOku(yil, ay) {
  const haftalar = ayHaftalari(yil, ay);
  const doclar = await haftaDoclariniOku(haftalar.map(h => h.kod));
  return { doclar, veri: ayVerisiCikar(doclar, yil, ay) };
}

let _pdfAyarSozu = null;
async function pdfAyarlariOku(tazele = false) {
  if (_pdfAyarSozu && !tazele) return _pdfAyarSozu;
  _pdfAyarSozu = (async () => {
    try {
      const { db, fb } = P();
      const s = await fb.getDoc(fb.doc(db, "ayarlar", "yemekMenusu"));
      const d = s.exists() ? s.data() : {};
      return {
        ogunSaatleri: { ...PDF_VARSAYILAN.ogunSaatleri, ...(d.ogunSaatleri || {}) },
        ustNot: d.ustNot ?? PDF_VARSAYILAN.ustNot,
        altNot: d.altNot ?? PDF_VARSAYILAN.altNot
      };
    } catch (_) { return { ...PDF_VARSAYILAN, ogunSaatleri: { ...PDF_VARSAYILAN.ogunSaatleri } }; }
  })();
  return _pdfAyarSozu;
}

function toast(m, t) { P()?.toast?.(m, t); }
function ikonlar() { try { P()?.lucide?.(); } catch (_) {} }

export function duzenleyebilirMi(st = P()?.state || {}) {
  if (P()?.ogretmenMi?.()) return false;
  return !!st.isAdmin || DUZENLEYEN_ROLLER.includes(String(st.rol || ""));
}

// ── Stil ──────────────────────────────────────────────────────────
const STIL = `
.ya{position:relative;--ya-vurgu:#BE185D;--ya-vurgu2:#EC4899;--ya-soft:#FDF2F8;--ya-cizgi:#E9EBF4;--ya-ink:#1F2544;--ya-body:#4A5169;--ya-muted:#8A92A6;font-family:var(--font-body,Inter,system-ui,sans-serif);color:var(--ya-body)}
.ya *{box-sizing:border-box}
.ya-arac{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;background:#fff;border:1px solid var(--ya-cizgi);border-radius:16px;padding:12px 14px;margin-bottom:12px;box-shadow:0 2px 8px rgba(30,41,90,.05)}
.ya-ay{display:flex;align-items:center;gap:6px}
.ya-ay-ad{min-width:170px;text-align:center;line-height:1.15}
.ya-ay-ad b{display:block;font-size:17px;color:var(--ya-ink);font-weight:750;letter-spacing:-.01em}
.ya-ay-ad small{font-size:11.5px;color:var(--ya-muted);font-weight:600}
.ya-yuvarlak{width:36px;height:36px;border-radius:11px;border:1px solid var(--ya-cizgi);background:#fff;color:var(--ya-ink);font-size:18px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center}
.ya-yuvarlak:hover,.ya-btn:hover{border-color:var(--ya-vurgu2);color:var(--ya-vurgu)}
.ya-sag{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.ya-btn{border:1px solid var(--ya-cizgi);background:#fff;border-radius:10px;padding:8px 12px;font:inherit;font-size:12.5px;font-weight:700;color:var(--ya-body);cursor:pointer;display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
.ya-btn svg{width:15px;height:15px}
.ya-btn.ana{background:var(--ya-vurgu);border-color:var(--ya-vurgu);color:#fff}
.ya-btn.ana:hover{background:#9D174D;color:#fff}
.ya-btn.kucuk{padding:5px 9px;font-size:11.5px;border-radius:8px}
.ya-btn[disabled]{opacity:.5;cursor:not-allowed}
.ya-anahtar{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:700;color:var(--ya-body);cursor:pointer;padding:0 4px;user-select:none}
.ya-anahtar input{accent-color:var(--ya-vurgu);width:15px;height:15px}
.ya-ipucu{display:flex;gap:10px;align-items:flex-start;background:var(--ya-soft);border:1px solid #FBCFE8;color:#831843;border-radius:12px;padding:10px 14px;font-size:12.5px;line-height:1.55;margin-bottom:12px}
.ya-ipucu b{color:#9D174D}
.ya-ipucu button{margin-left:auto;border:0;background:none;color:#9D174D;cursor:pointer;font-size:18px;line-height:1}
.ya-kbd{display:inline-block;border:1px solid #F9A8D4;border-bottom-width:2px;border-radius:5px;padding:0 5px;font-size:11px;font-weight:700;background:#fff;color:#9D174D}
.ya-secim{display:none;align-items:center;gap:8px;flex-wrap:wrap;background:var(--ya-ink);color:#fff;border-radius:12px;padding:8px 12px;margin-bottom:10px;font-size:12.5px;font-weight:700;position:sticky;top:8px;z-index:6}
.ya-secim.acik{display:flex}
.ya-secim .ya-btn{background:rgba(255,255,255,.1);border-color:rgba(255,255,255,.2);color:#fff}
.ya-tablo{background:#fff;border:1px solid var(--ya-cizgi);border-radius:16px;overflow:hidden;box-shadow:0 2px 8px rgba(30,41,90,.05)}
.ya-sat{display:grid;grid-template-columns:158px repeat(3,minmax(0,1fr));border-top:1px solid #F1F2F7;position:relative}
.ya-sat.basliksatir{border-top:0;background:#FAFBFD;position:sticky;top:0;z-index:4}
.ya-sat.basliksatir>div{padding:10px 12px;font-size:11px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;color:var(--ya-muted);display:flex;align-items:center;gap:7px}
.ya-nokta{width:8px;height:8px;border-radius:50%;display:inline-block;flex-shrink:0}
.ya-hafta{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 12px;background:#F7F8FC;border-top:1px solid var(--ya-cizgi);font-size:11.5px;font-weight:800;color:var(--ya-ink);letter-spacing:.02em}
.ya-hafta span{color:var(--ya-muted);font-weight:600;margin-left:6px}
.ya-gun{padding:10px 8px 10px 12px;display:flex;gap:8px;align-items:flex-start;border-right:1px solid #F1F2F7}
.ya-gun input[type=checkbox]{margin-top:4px;accent-color:var(--ya-vurgu);width:15px;height:15px;flex-shrink:0}
.ya-gun-ad{flex:1;min-width:0;line-height:1.2}
.ya-gun-ad b{font-size:18px;color:var(--ya-ink);font-weight:800;display:inline-block;min-width:22px}
.ya-gun-ad span{display:block;white-space:nowrap;font-size:11.5px;color:var(--ya-muted);font-weight:650;margin-top:2px}
.ya-menu-btn{border:0;background:none;color:var(--ya-muted);cursor:pointer;border-radius:8px;width:26px;height:26px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0}
.ya-menu-btn:hover{background:#F1F2F7;color:var(--ya-ink)}
.ya-menu-btn svg{width:16px;height:16px}
.ya-hucre{padding:6px;border-right:1px solid #F1F2F7;min-width:0;position:relative}
.ya-hucre:last-child{border-right:0}
.ya-hucre textarea{width:100%;min-height:40px;resize:none;border:1.5px solid transparent;border-radius:10px;padding:8px 10px;font:inherit;font-size:13px;line-height:1.45;color:var(--ya-ink);background:transparent;overflow:hidden;display:block}
.ya-hucre textarea:hover{background:#FAFBFD}
.ya-hucre textarea:focus{outline:0;border-color:var(--ya-vurgu2);background:#fff;box-shadow:0 0 0 3px rgba(236,72,153,.12)}
.ya-hucre textarea::placeholder{color:#C3C8D6}
.ya-hucre textarea[readonly]{cursor:default}
.ya-hucre textarea[readonly]:hover{background:transparent}
.ya-ayrinti{display:none;gap:4px;padding:2px 4px 2px}
.ya.ayrintili .ya-ayrinti{display:flex}
.ya-ayrinti input{flex:1;min-width:0;border:1px solid #EEF0F6;border-radius:7px;padding:4px 7px;font:inherit;font-size:11px;color:var(--ya-body);background:#FAFBFD}
.ya-ayrinti input.alerjen{color:#991B1B}
.ya-ayrinti input:focus{outline:0;border-color:var(--ya-vurgu2);background:#fff}
.ya-alerjen-isaret{font-size:10.5px;color:#991B1B;font-weight:700;padding:0 10px 4px;display:block}
.ya.ayrintili .ya-alerjen-isaret{display:none}
.ya-sat.bugun .ya-gun{box-shadow:inset 3px 0 0 var(--ya-vurgu)}
.ya-sat.bugun .ya-gun-ad span{color:var(--ya-vurgu)}
.ya-sat.degisti .ya-gun-ad b::after{content:"";display:inline-block;width:7px;height:7px;border-radius:50%;background:#F59E0B;margin-left:5px;vertical-align:4px}
.ya-sat.secili{background:#FDF2F8}
.ya-tatil{grid-column:2 / span 3;padding:12px 14px;display:flex;align-items:center;gap:10px;background:repeating-linear-gradient(135deg,#FFFBEB 0 10px,#FEF3C7 10px 20px);color:#92400E;font-size:13px;font-weight:700}
.ya-tatil input{flex:1;min-width:0;border:1px solid #FCD34D;background:#fff;border-radius:8px;padding:6px 9px;font:inherit;font-size:13px;color:#92400E}
.ya-tatil svg{width:18px;height:18px}
.ya-kaydet{position:sticky;bottom:12px;z-index:7;margin-top:12px;display:none;align-items:center;gap:10px;flex-wrap:wrap;background:var(--ya-ink);color:#fff;border-radius:14px;padding:10px 12px 10px 16px;box-shadow:0 18px 40px rgba(30,41,90,.25);font-size:13px;font-weight:700}
.ya-kaydet.acik{display:flex}
.ya-kaydet .bosluk{flex:1}
.ya-kaydet .ya-btn{background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.2);color:#fff}
.ya-kaydet .ya-btn.ana{background:var(--ya-vurgu2);border-color:var(--ya-vurgu2)}
.ya-kaydet .nokta{width:9px;height:9px;border-radius:50%;background:#F59E0B;display:inline-block}
.ya-pop{position:absolute;z-index:20;background:#fff;border:1px solid var(--ya-cizgi);border-radius:12px;box-shadow:0 18px 40px rgba(30,41,90,.18);padding:6px;min-width:240px;max-width:360px;font-size:12.5px;display:none}
.ya-pop.acik{display:block}
.ya-pop-bas{font-size:10.5px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;color:var(--ya-muted);padding:6px 8px 4px}
.ya-oneri{display:block;width:100%;text-align:left;border:0;background:none;border-radius:8px;padding:7px 9px;font:inherit;font-size:12.5px;color:var(--ya-ink);cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ya-oneri:hover,.ya-oneri.aktif{background:var(--ya-soft);color:#9D174D}
.ya-oneri mark{background:none;color:var(--ya-vurgu);font-weight:800}
.ya-cipler{display:flex;flex-wrap:wrap;gap:5px;padding:6px 4px 4px;border-top:1px solid #F1F2F7;margin-top:4px}
.ya-cipler:first-child{border-top:0;margin-top:0}
.ya-cip{border:1px solid #FBCFE8;background:var(--ya-soft);color:#9D174D;border-radius:999px;padding:5px 10px;font:inherit;font-size:11.5px;font-weight:700;cursor:pointer;white-space:nowrap}
.ya-cip:hover{background:#FCE7F3}
.ya-menu-ogesi{display:flex;align-items:center;gap:9px;width:100%;border:0;background:none;border-radius:8px;padding:8px 10px;font:inherit;font-size:13px;color:var(--ya-ink);cursor:pointer;text-align:left}
.ya-menu-ogesi:hover{background:#F4F5F9}
.ya-menu-ogesi svg{width:15px;height:15px;color:var(--ya-muted)}
.ya-menu-ogesi.tehlike{color:#B91C1C}
.ya-bos{padding:40px 20px;text-align:center;color:var(--ya-muted)}
.ya-yukleniyor{padding:36px;text-align:center;color:var(--ya-muted);font-size:13px}
.ya-modal-arka{position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px}
.ya-modal{background:#fff;border-radius:18px;max-width:460px;width:100%;padding:20px;box-shadow:0 24px 60px rgba(15,23,42,.3);max-height:90vh;overflow:auto}
.ya-modal h3{margin:0 0 4px;font-size:17px;color:var(--ya-ink)}
.ya-modal p{margin:0 0 14px;font-size:12.5px;color:var(--ya-muted);line-height:1.5}
.ya-modal label{display:block;font-size:11.5px;font-weight:800;color:var(--ya-body);margin:10px 0 4px;letter-spacing:.02em}
.ya-modal input,.ya-modal textarea{width:100%;border:1px solid #DDE1EC;border-radius:10px;padding:9px 11px;font:inherit;font-size:13px;color:var(--ya-ink)}
.ya-modal textarea{min-height:64px;resize:vertical}
.ya-modal .ya-izgara{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.ya-modal-alt{display:flex;justify-content:flex-end;gap:8px;margin-top:18px}
@media (max-width:860px){
  .ya-sat{grid-template-columns:1fr;border-top:8px solid #F4F5F9}
  .ya-sat.basliksatir{display:none}
  .ya-gun{border-right:0;border-bottom:1px solid #F1F2F7;align-items:center}
  .ya-gun-ad b{font-size:16px}
  .ya-gun-ad span{display:inline;margin-left:6px}
  .ya-hucre{border-right:0;padding:4px 8px}
  .ya-hucre::before{content:attr(data-etiket);display:flex;align-items:center;gap:6px;font-size:10.5px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--renk,#8A92A6);padding:6px 4px 0}
  .ya-hucre textarea{border-color:#EEF0F6;background:#FAFBFD;font-size:14px}
  .ya-tatil{grid-column:auto}
  .ya-ay-ad{min-width:130px}
  .ya-arac{position:sticky;top:0;z-index:8}
  .ya-pop{max-width:calc(100vw - 32px)}
}
/* ── Veli aylık görünüm ── */
.yv{font-family:inherit}
.yv *{box-sizing:border-box}
.yv-arac{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.yv-seg{display:inline-flex;background:#EEF0F6;border-radius:12px;padding:3px}
.yv-seg button{border:0;background:none;border-radius:9px;padding:7px 14px;font:inherit;font-size:12.5px;font-weight:750;color:#8A92A6;cursor:pointer}
.yv-seg button.aktif{background:#fff;color:#1F2544;box-shadow:0 1px 3px rgba(30,41,90,.12)}
.yv-pdf{border:0;border-radius:11px;padding:8px 13px;background:#2D5E3E;color:#fff;font:inherit;font-size:12.5px;font-weight:750;cursor:pointer;display:inline-flex;align-items:center;gap:6px}
.yv-pdf svg{width:15px;height:15px}
.yv-pdf[disabled]{opacity:.6;cursor:wait}
.yv-ay-nav{display:flex;align-items:center;justify-content:space-between;gap:8px;background:#fff;border:1px solid #E9EBF4;border-radius:16px;padding:8px 10px;margin:10px 0}
.yv-ay-nav b{font-size:15px;color:#1F2544}
.yv-ay-nav small{display:block;font-size:11px;color:#8A92A6;font-weight:600}
.yv-ok{width:36px;height:36px;border-radius:11px;border:1px solid #E9EBF4;background:#fff;font-size:18px;color:#1F2544;cursor:pointer}
.yv-hafta{margin:14px 0 6px;font-size:11px;font-weight:800;letter-spacing:.08em;color:#8A92A6;text-transform:uppercase;padding-left:4px}
.yv-gun{background:#fff;border:1px solid #E9EBF4;border-radius:16px;padding:10px 12px;margin-bottom:8px;display:grid;grid-template-columns:46px 1fr;gap:10px}
.yv-gun.bugun{border:2px solid #EC4899;box-shadow:0 8px 20px rgba(236,72,153,.12)}
.yv-tarih{text-align:center;border-radius:12px;background:#F7F8FC;padding:6px 0;align-self:start}
.yv-gun.bugun .yv-tarih{background:#EC4899;color:#fff}
.yv-tarih b{display:block;font-size:19px;line-height:1.05;color:inherit}
.yv-tarih span{font-size:10.5px;font-weight:750;opacity:.75}
.yv-ogun{display:flex;gap:8px;align-items:baseline;padding:3px 0;font-size:13px;line-height:1.45;color:#1F2544}
.yv-ogun i{font-style:normal;font-size:10.5px;font-weight:800;letter-spacing:.04em;min-width:58px;text-transform:uppercase}
.yv-ogun em{display:block;font-style:normal;font-size:11px;color:#991B1B;font-weight:650}
.yv-bos{font-size:12px;color:#8A92A6;font-style:italic;padding:6px 0}
.yv-tatil{font-size:13px;font-weight:750;color:#92400E;padding:6px 0}
.yv-gun.tatil{background:repeating-linear-gradient(135deg,#FFFBEB 0 10px,#FEF3C7 10px 20px);border-color:#FDE68A}
`;

function stilEkle() {
  if (typeof document === "undefined" || document.getElementById("yemekAylikStil")) return;
  const s = document.createElement("style");
  s.id = "yemekAylikStil";
  s.textContent = STIL;
  document.head.appendChild(s);
}
export { stilEkle };

// ═══════════════════════════════════════════════════════════════════
// YÖNETİM AYLIK EKRANI
// ═══════════════════════════════════════════════════════════════════
const D = {
  kok: null, kapsam: "ay", haftaBas: null, yil: 0, ay: 0, veri: {}, orijinal: {}, doclar: {},
  duzenle: false, ayrinti: false, secili: new Set(), pano: null,
  geriAl: [], onerilar: {}, oncekiVeri: null, yukleniyor: false, aktif: null, yapistirmaOnce: null
};

const BUGUN_ISO = () => iso(new Date());

export async function yonetimKur(kokId, opts = {}) {
  stilEkle();
  const el = typeof kokId === "string" ? document.getElementById(kokId) : kokId;
  if (!el) return;
  D.kok = el;
  D.duzenle = opts.duzenle ?? duzenleyebilirMi();
  try { D.ayrinti = localStorage.getItem("yemekAylikAyrinti") === "1"; } catch (_) {}
  if (!D.yil) {
    const b = opts.tarih ? new Date(opts.tarih) : new Date();
    D.yil = b.getFullYear(); D.ay = b.getMonth();
  }
  if (!D.haftaBas) D.haftaBas = pazartesi(opts.tarih ? new Date(opts.tarih) : new Date());
  if (opts.kapsam && opts.kapsam !== D.kapsam) {
    // Görünüm değişince aynı dönemde kal: ay → ayın (ya da bugünün) haftası, hafta → haftanın ayı
    if (opts.kapsam === "hafta") {
      const b = new Date();
      D.haftaBas = pazartesi(b.getFullYear() === D.yil && b.getMonth() === D.ay ? b : ayGunleri(D.yil, D.ay)[0].tarih);
    } else {
      const ortasi = new Date(D.haftaBas); ortasi.setDate(ortasi.getDate() + 2);
      D.yil = ortasi.getFullYear(); D.ay = ortasi.getMonth();
    }
    D.kapsam = opts.kapsam;
  }
  if (!yonetimKur._olaylar) {
    yonetimKur._olaylar = true;
    window.addEventListener("beforeunload", e => { if (degisenGunler().length) { e.preventDefault(); e.returnValue = ""; } });
    document.addEventListener("keydown", e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s" && D.kok?.isConnected && degisenGunler().length) {
        e.preventDefault(); kaydet();
      }
    });
    document.addEventListener("mousedown", e => {
      if (!D.kok?.isConnected) return;
      const pop = D.kok.querySelector(".ya-pop");
      if (pop && !pop.contains(e.target) && !e.target.closest(".ya-hucre textarea") && !e.target.closest(".ya-menu-btn")) popKapat();
    });
  }
  await ayYukle();
}

export function kaydedilmemisVarMi() { return degisenGunler().length > 0; }

async function ayYukle() {
  D.yukleniyor = true;
  D.kok.innerHTML = `<div class="ya"><div class="ya-yukleniyor">Menü yükleniyor…</div></div>`;
  const { doclar, veri } = await donemOku();
  D.doclar = doclar;
  D.veri = veri;
  D.orijinal = JSON.parse(JSON.stringify(veri));
  D.secili.clear();
  D.geriAl = [];
  D.oncekiVeri = null;
  D.yukleniyor = false;
  D.onerilar = oneriListesi(D.veri);
  ciz();
  // Öneriler için önceki ayları arka planda oku (hafta görünümünde haftanın ayı da)
  const [by, ba] = D.kapsam === "hafta" ? [haftaOrtasi().getFullYear(), haftaOrtasi().getMonth()] : [D.yil, D.ay];
  const [y1, a1] = ayKaydir(by, ba, -1), [y2, a2] = ayKaydir(by, ba, -2);
  const ekler = [ayOku(y1, a1), ayOku(y2, a2)];
  if (D.kapsam === "hafta") ekler.push(ayOku(by, ba));
  Promise.all(ekler).then(([o1, o2, o3]) => {
    D.oncekiVeri = D.kapsam === "hafta" ? null : o1.veri;
    D.onerilar = oneriListesi(D.veri, o3?.veri, o1.veri, o2.veri);
  }).catch(() => {});
}

// Ekrandaki dönem: ay görünümünde ayın haftaları, hafta görünümünde tek hafta
function aktifHaftalar() {
  if (D.kapsam !== "hafta") return ayHaftalari(D.yil, D.ay);
  const gunler = [];
  for (let i = 0; i < 5; i++) {
    const t = new Date(D.haftaBas); t.setDate(t.getDate() + i);
    gunler.push({ iso: iso(t), tarih: t, gunIdx: i, ayIcinde: true });
  }
  return [{ kod: iso(D.haftaBas), gunler }];
}
function aktifGunler() {
  return aktifHaftalar().flatMap((h, hIdx) => h.gunler.filter(g => g.ayIcinde)
    .map(g => ({ ...g, haftaKodu: h.kod, haftaSira: hIdx })));
}
function haftaOrtasi(bas = D.haftaBas) { const d = new Date(bas); d.setDate(d.getDate() + 2); return d; }
function donemEtiketi() {
  if (D.kapsam !== "hafta") return `${AYLAR[D.ay]} ${D.yil}`;
  const g = aktifGunler(), ilk = g[0].tarih, son = g[4].tarih;
  return ilk.getMonth() === son.getMonth()
    ? `${ilk.getDate()}–${son.getDate()} ${AYLAR[son.getMonth()]} ${son.getFullYear()}`
    : `${ilk.getDate()} ${AYLAR[ilk.getMonth()]} – ${son.getDate()} ${AYLAR[son.getMonth()]} ${son.getFullYear()}`;
}
async function donemOku() {
  if (D.kapsam !== "hafta") return ayOku(D.yil, D.ay);
  const gunler = aktifGunler();
  const doclar = await haftaDoclariniOku([gunler[0].haftaKodu]);
  const veri = {};
  for (const g of gunler) veri[g.iso] = gunNormalize(doclar[g.haftaKodu]?.gunler?.[g.gunIdx]);
  return { doclar, veri };
}

function ayKaydir(yil, ay, fark) {
  const d = new Date(yil, ay + fark, 1);
  return [d.getFullYear(), d.getMonth()];
}

function degisenGunler() {
  return Object.keys(D.veri).filter(k => !gunEsitMi(D.veri[k], D.orijinal[k]));
}

function anlik() { D.geriAl.push(JSON.stringify(D.veri)); if (D.geriAl.length > 30) D.geriAl.shift(); }

function ciz() {
  const gunler = aktifGunler();
  const dolu = gunler.filter(g => !gunBosMu(D.veri[g.iso])).length;
  const haftalar = aktifHaftalar();
  const hafta = D.kapsam === "hafta";
  const bugun = BUGUN_ISO();
  const ro = D.duzenle ? "" : "readonly";
  let ipucuGizli = false;
  try { ipucuGizli = localStorage.getItem("yemekAylikIpucu") === "gizli"; } catch (_) {}

  let html = `<div class="ya ${D.ayrinti ? "ayrintili" : ""}">
    <div class="ya-arac">
      <div class="ya-ay">
        <button class="ya-yuvarlak" data-is="ayGeri" title="${hafta ? "Önceki hafta" : "Önceki ay"}">‹</button>
        <div class="ya-ay-ad"><b>${donemEtiketi()}</b><small>${gunler.length} iş günü · ${dolu} gün dolu</small></div>
        <button class="ya-yuvarlak" data-is="ayIleri" title="${hafta ? "Sonraki hafta" : "Sonraki ay"}">›</button>
        <button class="ya-btn kucuk" data-is="buAy">${hafta ? "Bu hafta" : "Bu ay"}</button>
      </div>
      <div class="ya-sag">
        ${D.duzenle ? `<label class="ya-anahtar" title="Her öğün için kalori ve alerjen alanlarını göster"><input type="checkbox" data-is="ayrinti" ${D.ayrinti ? "checked" : ""}> Kalori & alerjen</label>
        ${hafta ? `<button class="ya-btn" data-is="gecenHafta" title="Geçen haftanın menüsünü bu haftaya kopyalar"><i data-lucide="copy-plus"></i> Geçen haftadan kopyala</button>`
          : `<button class="ya-btn" data-is="gecenAy" title="Geçen ayın menüsünü aynı hafta ve gün sırasıyla bu aya kopyalar"><i data-lucide="copy-plus"></i> Geçen aydan kopyala</button>`}` : ""}
        <button class="ya-btn" data-is="tsv" title="Tabloyu Excel / Word'e yapıştırılabilir biçimde kopyalar"><i data-lucide="clipboard-copy"></i> Tabloyu kopyala</button>
        ${D.duzenle ? `<button class="ya-btn" data-is="pdfAyar" title="PDF'teki öğün saatleri ve notlar"><i data-lucide="settings-2"></i></button>` : ""}
        <button class="ya-btn ana" data-is="pdf"><i data-lucide="file-down"></i> Aylık PDF</button>
      </div>
    </div>`;

  if (D.duzenle && !ipucuGizli) html += `<div class="ya-ipucu"><i data-lucide="lightbulb" style="width:16px;height:16px;flex-shrink:0;margin-top:2px"></i>
    <div><b>Hızlı giriş:</b> Excel ya da Word'deki menü tablosunu kopyalayıp herhangi bir kutuya yapıştırın; günlere ve öğünlere kendiliğinden dağılır.
    <span class="ya-kbd">Enter</span> alt güne geçer, <span class="ya-kbd">Shift</span>+<span class="ya-kbd">Enter</span> yeni satır açar, <span class="ya-kbd">Ctrl</span>+<span class="ya-kbd">S</span> kaydeder.
    Bir kutuya tıklayınca sık kullanılan yemekler ve "tüm Pazartesilere uygula" gibi kısayollar çıkar.</div>
    <button data-is="ipucuKapat" title="Gizle">×</button></div>`;

  if (D.duzenle) html += `<div class="ya-secim" id="yaSecimBar"></div>`;

  html += `<div class="ya-tablo"><div class="ya-sat basliksatir"><div>Gün</div>${OGUNLER.map(o =>
    `<div><span class="ya-nokta" style="background:${o.renk}"></span>${o.ad}</div>`).join("")}</div>`;

  haftalar.forEach((h, hIdx) => {
    const ayGunleriBu = h.gunler.filter(g => g.ayIcinde);
    const ilk = ayGunleriBu[0].tarih, son = ayGunleriBu[ayGunleriBu.length - 1].tarih;
    if (hafta) { for (const g of ayGunleriBu) html += satirHtml(g, bugun, ro); return; }
    html += `<div class="ya-hafta"><div>${hIdx + 1}. Hafta<span>${ilk.getDate()}${ilk.getDate() !== son.getDate() ? "–" + son.getDate() : ""} ${AYLAR[D.ay]}</span></div>
      ${D.duzenle && hIdx > 0 ? `<button class="ya-btn kucuk" data-is="oncekiHafta" data-hafta="${hIdx}" title="Bir önceki haftanın menüsünü bu haftaya kopyalar"><i data-lucide="arrow-down-to-line"></i> Önceki haftayı kopyala</button>` : ""}</div>`;
    for (const g of ayGunleriBu) html += satirHtml(g, bugun, ro);
  });
  html += `</div>`;

  if (D.duzenle) html += `<div class="ya-kaydet" id="yaKaydetBar"></div>`;
  html += `<div class="ya-pop" id="yaPop"></div></div>`;
  D.kok.innerHTML = html;
  D.kok.querySelectorAll(".ya-hucre textarea").forEach(boyutla);
  olaylariBagla();
  barlariGuncelle();
  ikonlar();
}

function satirHtml(g, bugun, ro) {
  const d = D.veri[g.iso] || bosGun();
  const degisti = !gunEsitMi(d, D.orijinal[g.iso]);
  const cls = ["ya-sat", g.iso === bugun ? "bugun" : "", degisti ? "degisti" : "", D.secili.has(g.iso) ? "secili" : ""].join(" ");
  let h = `<div class="${cls}" data-iso="${g.iso}">
    <div class="ya-gun">
      ${D.duzenle ? `<input type="checkbox" data-sec="${g.iso}" ${D.secili.has(g.iso) ? "checked" : ""} title="Toplu işlem için seç">` : ""}
      <div class="ya-gun-ad"><b>${g.tarih.getDate()}</b><span>${GUNLER[g.gunIdx]}</span></div>
      ${D.duzenle ? `<button class="ya-menu-btn" data-menu="${g.iso}" title="Gün işlemleri"><i data-lucide="more-vertical"></i></button>` : ""}
    </div>`;
  if (d.tatil) {
    h += `<div class="ya-tatil"><i data-lucide="party-popper"></i> Tatil:
      ${D.duzenle ? `<input value="${esc(d.tatil)}" data-tatil="${g.iso}" placeholder="Örn. Yılbaşı tatili">
      <button class="ya-btn kucuk" data-is="tatilKaldir" data-iso="${g.iso}">Kaldır</button>` : `<span>${esc(d.tatil)}</span>`}</div>`;
  } else {
    for (const o of OGUNLER) {
      const od = d[o.key];
      h += `<div class="ya-hucre" data-etiket="${o.ad}" style="--renk:${o.renk}">
        <textarea rows="1" data-iso="${g.iso}" data-ogun="${o.key}" placeholder="${D.duzenle ? o.ad + "…" : "—"}" ${ro} spellcheck="true">${esc(od.yemek)}</textarea>
        ${D.duzenle ? `<div class="ya-ayrinti"><input data-iso="${g.iso}" data-ogun="${o.key}" data-alan="kalori" value="${esc(od.kalori)}" placeholder="kcal" inputmode="numeric" style="max-width:62px">
          <input class="alerjen" data-iso="${g.iso}" data-ogun="${o.key}" data-alan="alerjen" value="${esc(od.alerjen)}" placeholder="Alerjen (süt, yumurta…)"></div>` : ""}
        ${od.alerjen ? `<span class="ya-alerjen-isaret">Alerjen: ${esc(od.alerjen)}</span>` : ""}
      </div>`;
    }
  }
  return h + `</div>`;
}

function satirYenile(isoK) {
  const eski = D.kok.querySelector(`.ya-sat[data-iso="${isoK}"]`);
  if (!eski) return;
  const g = aktifGunler().find(x => x.iso === isoK);
  const tmp = document.createElement("div");
  tmp.innerHTML = satirHtml(g, BUGUN_ISO(), D.duzenle ? "" : "readonly");
  const yeni = tmp.firstElementChild;
  eski.replaceWith(yeni);
  yeni.querySelectorAll("textarea").forEach(boyutla);
  ikonlar();
}

function tumunuYenile(isoListesi) {
  const odak = document.activeElement;
  const odakAnahtar = odak?.dataset?.iso && odak.dataset.ogun ? [odak.dataset.iso, odak.dataset.ogun, odak.selectionStart] : null;
  (isoListesi || Object.keys(D.veri)).forEach(satirYenile);
  barlariGuncelle();
  if (odakAnahtar) {
    const t = D.kok.querySelector(`textarea[data-iso="${odakAnahtar[0]}"][data-ogun="${odakAnahtar[1]}"]`);
    if (t) { t.focus(); try { t.setSelectionRange(t.value.length, t.value.length); } catch (_) {} }
  }
}

function boyutla(t) { t.style.height = "auto"; t.style.height = Math.max(40, t.scrollHeight + 2) + "px"; }

function barlariGuncelle() {
  if (!D.duzenle) return;
  const n = degisenGunler().length;
  const kb = D.kok.querySelector("#yaKaydetBar");
  if (kb) {
    kb.classList.toggle("acik", n > 0 || D.geriAl.length > 0);
    kb.innerHTML = n > 0
      ? `<span class="nokta"></span><span>${n} günde kaydedilmemiş değişiklik</span><span class="bosluk"></span>
        ${D.geriAl.length ? `<button class="ya-btn" data-is="geriAl"><i data-lucide="undo-2"></i> Geri al</button>` : ""}
        <button class="ya-btn" data-is="vazgec">Vazgeç</button>
        <button class="ya-btn ana" data-is="kaydet"><i data-lucide="save"></i> Kaydet</button>`
      : `<span>Tüm değişiklikler kaydedildi.</span><span class="bosluk"></span>${D.geriAl.length ? `<button class="ya-btn" data-is="geriAl"><i data-lucide="undo-2"></i> Geri al</button>` : ""}`;
  }
  const sb = D.kok.querySelector("#yaSecimBar");
  if (sb) {
    const s = D.secili.size;
    sb.classList.toggle("acik", s > 0);
    sb.innerHTML = s ? `<span>${s} gün seçildi</span>
      ${D.pano ? `<button class="ya-btn kucuk" data-is="seciliYapistir"><i data-lucide="clipboard-paste"></i> Kopyalanan günü yapıştır</button>` : ""}
      <button class="ya-btn kucuk" data-is="seciliTatil"><i data-lucide="party-popper"></i> Tatil yap</button>
      <button class="ya-btn kucuk" data-is="seciliTemizle"><i data-lucide="eraser"></i> Temizle</button>
      <button class="ya-btn kucuk" data-is="seciliBirak" style="margin-left:auto">Seçimi kaldır</button>` : "";
  }
  const sayac = D.kok.querySelector(".ya-ay-ad small");
  if (sayac) {
    const gunler = aktifGunler();
    sayac.textContent = `${gunler.length} iş günü · ${gunler.filter(g => !gunBosMu(D.veri[g.iso])).length} gün dolu`;
  }
  ikonlar();
}

function hucreYaz(isoK, ogun, metin) {
  const d = D.veri[isoK];
  if (!d || d.tatil) return false;
  d[ogun].yemek = String(metin || "").trim();
  return true;
}

// ── Olaylar ───────────────────────────────────────────────────────
function olaylariBagla() {
  const k = D.kok;
  if (k._yaBagli) return;
  k._yaBagli = true;
  k.addEventListener("click", tiklama);
  k.addEventListener("input", e => {
    const t = e.target;
    if (t.matches(".ya-hucre textarea")) {
      if (D.yapistirmaOnce && e.inputType !== "insertFromPaste") D.yapistirmaOnce = null;
      D.veri[t.dataset.iso][t.dataset.ogun].yemek = t.value.trim() ? t.value : "";
      boyutla(t);
      satirIsaretle(t.dataset.iso);
      popAc(t);
    } else if (t.matches(".ya-ayrinti input")) {
      D.veri[t.dataset.iso][t.dataset.ogun][t.dataset.alan] = t.value.trim();
      satirIsaretle(t.dataset.iso);
    } else if (t.matches("[data-tatil]")) {
      D.veri[t.dataset.tatil].tatil = t.value.trim() || "Tatil";
      satirIsaretle(t.dataset.tatil);
    }
  });
  k.addEventListener("change", e => {
    const t = e.target;
    if (t.matches("[data-sec]")) {
      t.checked ? D.secili.add(t.dataset.sec) : D.secili.delete(t.dataset.sec);
      t.closest(".ya-sat").classList.toggle("secili", t.checked);
      barlariGuncelle();
    } else if (t.matches('[data-is="ayrinti"]')) {
      D.ayrinti = t.checked;
      try { localStorage.setItem("yemekAylikAyrinti", t.checked ? "1" : "0"); } catch (_) {}
      k.querySelector(".ya").classList.toggle("ayrintili", t.checked);
    }
  });
  k.addEventListener("focusin", e => { if (e.target.matches(".ya-hucre textarea") && D.duzenle) popAc(e.target); });
  k.addEventListener("keydown", tusBasildi);
  k.addEventListener("paste", yapistir);
}

function satirIsaretle(isoK) {
  const s = D.kok.querySelector(`.ya-sat[data-iso="${isoK}"]`);
  if (s) s.classList.toggle("degisti", !gunEsitMi(D.veri[isoK], D.orijinal[isoK]));
  clearTimeout(satirIsaretle._t);
  satirIsaretle._t = setTimeout(barlariGuncelle, 120);
}

function hucreler() { return [...D.kok.querySelectorAll(".ya-hucre textarea")]; }

function tusBasildi(e) {
  const t = e.target;
  if (!t.matches(".ya-hucre textarea")) return;
  const pop = D.kok.querySelector("#yaPop");
  const oneriler = [...pop.querySelectorAll(".ya-oneri")];
  const aktifIdx = oneriler.findIndex(o => o.classList.contains("aktif"));
  if (pop.classList.contains("acik") && oneriler.length && (e.key === "ArrowDown" || e.key === "ArrowUp") && !e.shiftKey) {
    e.preventDefault();
    const yeni = e.key === "ArrowDown" ? Math.min(oneriler.length - 1, aktifIdx + 1) : Math.max(-1, aktifIdx - 1);
    oneriler.forEach((o, i) => o.classList.toggle("aktif", i === yeni));
    return;
  }
  if (e.key === "Escape") { popKapat(); return; }
  if (e.key === "Enter" && !e.shiftKey && !e.altKey) {
    e.preventDefault();
    if (aktifIdx >= 0 && pop.classList.contains("acik")) { oneriSec(t, oneriler[aktifIdx].dataset.metin); return; }
    // Alt güne aynı öğüne geç
    const ayni = hucreler().filter(x => x.dataset.ogun === t.dataset.ogun);
    const sonraki = ayni[ayni.indexOf(t) + 1];
    if (sonraki) { sonraki.focus(); sonraki.select(); }
    else popKapat();
  }
}

function tiklama(e) {
  const b = e.target.closest("[data-is],[data-menu],.ya-oneri,[data-eylem]");
  if (!b) return;
  if (b.classList.contains("ya-oneri")) { e.preventDefault(); oneriSec(D.aktif, b.dataset.metin); return; }
  if (b.dataset.menu) { gunMenusuAc(b, b.dataset.menu); return; }
  if (b.dataset.eylem) { eylemUygula(b.dataset.eylem, b.dataset); return; }
  const is = b.dataset.is;
  const islemler = {
    ayGeri: () => ayDegistir(-1), ayIleri: () => ayDegistir(1),
    buAy: () => { const b2 = new Date(); D.kapsam === "hafta" ? haftaGit(pazartesi(b2)) : ayGit(b2.getFullYear(), b2.getMonth()); },
    gecenAy: gecenAydanKopyala, gecenHafta: gecenHaftadanKopyala, tsv: tsvKopyala,
    pdf: () => D.kapsam === "hafta" ? ayPdfIndir(haftaOrtasi().getFullYear(), haftaOrtasi().getMonth(), null, b) : ayPdfIndir(D.yil, D.ay, D.veri, b),
    pdfAyar: pdfAyarModal, kaydet, vazgec, geriAl,
    ipucuKapat: () => { try { localStorage.setItem("yemekAylikIpucu", "gizli"); } catch (_) {} b.closest(".ya-ipucu").remove(); },
    oncekiHafta: () => oncekiHaftayiKopyala(Number(b.dataset.hafta)),
    tatilKaldir: () => { anlik(); D.veri[b.dataset.iso].tatil = ""; tumunuYenile([b.dataset.iso]); },
    seciliYapistir: () => { if (!D.pano) return; anlik(); D.secili.forEach(i => { D.veri[i] = gunNormalize(JSON.parse(D.pano)); }); seciliBitir(); },
    seciliTatil: () => tatilSor([...D.secili]),
    seciliTemizle: () => { anlik(); D.secili.forEach(i => { D.veri[i] = bosGun(); }); seciliBitir(); },
    seciliBirak: () => seciliBitir()
  };
  islemler[is]?.();
}

function seciliBitir() {
  const liste = [...D.secili];
  D.secili.clear();
  tumunuYenile(liste);
}

async function ayDegistir(fark) {
  if (D.kapsam === "hafta") { const d = new Date(D.haftaBas); d.setDate(d.getDate() + 7 * fark); return haftaGit(d); }
  const [y, a] = ayKaydir(D.yil, D.ay, fark); await ayGit(y, a);
}

async function haftaGit(pzt) {
  if (degisenGunler().length && !confirm("Kaydedilmemiş değişiklikler var. Kaydetmeden başka haftaya geçilsin mi?")) return;
  D.haftaBas = pazartesi(pzt);
  popKapat();
  await ayYukle();
}

async function ayGit(y, a) {
  if (degisenGunler().length && !confirm("Kaydedilmemiş değişiklikler var. Kaydetmeden başka aya geçilsin mi?")) return;
  D.yil = y; D.ay = a;
  popKapat();
  await ayYukle();
}

// ── Akıllı panel (öneriler + kısayollar) ─────────────────────────
function popKapat() { const p = D.kok?.querySelector("#yaPop"); if (p) p.classList.remove("acik"); D.yapistirmaOnce = null; }

function popKonumla(pop, hedef) {
  // Panel, .ya kapsayıcısına göre (position:relative) konumlanır; ekrandan taşmaz
  const kapsayici = D.kok.querySelector(".ya");
  const kr = kapsayici.getBoundingClientRect(), hr = hedef.getBoundingClientRect();
  const genislik = Math.min(380, Math.max(260, hr.width), kr.width);
  let left = hr.left - kr.left;
  if (left + genislik > kr.width) left = Math.max(0, kr.width - genislik);
  pop.style.width = genislik + "px";
  pop.style.left = left + "px";
  // Aşağıda yer yoksa kutunun üstünde aç
  const yukseklik = pop.offsetHeight || 220;
  const altaSigar = hr.bottom + 4 + yukseklik <= window.innerHeight;
  const usteSigar = hr.top - 4 - yukseklik >= 0;
  pop.style.top = (!altaSigar && usteSigar ? hr.top - kr.top - 4 - yukseklik : hr.bottom - kr.top + 4) + "px";
}

function popAc(t) {
  if (!D.duzenle) return;
  D.aktif = t;
  const pop = D.kok.querySelector("#yaPop");
  const ogun = OGUNLER.find(o => o.key === t.dataset.ogun);
  const yazilan = turkceKucuk(t.value.trim());
  const liste = (D.onerilar[ogun.key] || []).filter(m => turkceKucuk(m) !== yazilan &&
    (!yazilan || turkceKucuk(m).includes(yazilan))).slice(0, 6);
  const g = aktifGunler().find(x => x.iso === t.dataset.iso);
  const dolu = !!t.value.trim();
  let h = "";
  if (D.yapistirmaOnce) {
    h += `<div class="ya-pop-bas">Yapıştırılan metin ${D.yapistirmaOnce.satirlar} satır</div>
      <div class="ya-cipler"><button class="ya-cip" data-eylem="dagit">Alt günlere dağıt</button><button class="ya-cip" data-eylem="dagitma">Bu kutuda kalsın</button></div>`;
  }
  if (liste.length) {
    const vurgula = m => {
      if (!yazilan) return esc(m);
      const i = turkceKucuk(m).indexOf(yazilan);
      return i < 0 ? esc(m) : esc(m.slice(0, i)) + "<mark>" + esc(m.slice(i, i + yazilan.length)) + "</mark>" + esc(m.slice(i + yazilan.length));
    };
    h += `<div class="ya-pop-bas">${yazilan ? "Eşleşen" : "Sık kullanılan"} · ${ogun.ad.toLocaleLowerCase("tr")}</div>` +
      liste.map(m => `<button class="ya-oneri" data-metin="${esc(m)}" title="${esc(m)}">${vurgula(m)}</button>`).join("");
  }
  if (dolu) {
    h += `<div class="ya-cipler">
      <button class="ya-cip" data-eylem="gunAdi">Tüm ${GUNLER[g.gunIdx]} günlerine</button>
      <button class="ya-cip" data-eylem="haftaSonu">Haftanın kalanına</button>
      <button class="ya-cip" data-eylem="boslara">Ayın boş ${ogun.ad.toLocaleLowerCase("tr")} kutularına</button>
    </div>`;
  }
  if (!h) { pop.classList.remove("acik"); return; }
  pop.innerHTML = h;
  pop.classList.add("acik");
  popKonumla(pop, t);
  pop.onmousedown = ev => ev.preventDefault(); // odağı kutuda tut
}

function oneriSec(t, metin) {
  if (!t) return;
  t.value = metin;
  D.veri[t.dataset.iso][t.dataset.ogun].yemek = metin;
  boyutla(t);
  satirIsaretle(t.dataset.iso);
  popAc(t);
}

function eylemUygula(eylem) {
  const t = D.aktif;
  if (!t) return;
  const isoK = t.dataset.iso, ogun = t.dataset.ogun;
  if (eylem === "dagit") { dagit(); return; }
  if (eylem === "dagitma") { D.yapistirmaOnce = null; popAc(t); return; }
  const metin = D.veri[isoK][ogun].yemek;
  const gunler = aktifGunler();
  const bu = gunler.find(g => g.iso === isoK);
  let hedefler = [];
  if (eylem === "gunAdi") hedefler = gunler.filter(g => g.gunIdx === bu.gunIdx && g.iso !== isoK);
  else if (eylem === "haftaSonu") hedefler = gunler.filter(g => g.haftaKodu === bu.haftaKodu && g.gunIdx > bu.gunIdx);
  else if (eylem === "boslara") hedefler = gunler.filter(g => g.iso !== isoK && !D.veri[g.iso][ogun].yemek.trim());
  hedefler = hedefler.filter(g => !D.veri[g.iso].tatil);
  if (!hedefler.length) { toast("Uygulanacak gün yok"); return; }
  anlik();
  hedefler.forEach(g => { D.veri[g.iso][ogun].yemek = metin; });
  tumunuYenile(hedefler.map(g => g.iso));
  toast(`${hedefler.length} güne uygulandı`);
  popAc(t);
}

// ── Yapıştırma ────────────────────────────────────────────────────
function yapistir(e) {
  const t = e.target;
  if (!D.duzenle || !t.matches(".ya-hucre textarea")) return;
  const metin = (e.clipboardData || window.clipboardData)?.getData("text") || "";
  const satirlar = tabloMetniCoz(metin);
  const sekmeli = metin.includes("\t");
  if (sekmeli && (satirlar.length > 1 || (satirlar[0] || []).length > 1)) {
    e.preventDefault();
    tabloyuDagit(t, satirlar);
    return;
  }
  const dolu = satirlar.filter(r => r[0]);
  if (dolu.length > 1) {
    // Önce normal yapıştır; dağıtma seçeneğini panelde sun
    D.yapistirmaOnce = { iso: t.dataset.iso, ogun: t.dataset.ogun, eski: t.value, satirlar: dolu.length, tablo: satirlar };
    setTimeout(() => popAc(t), 0);
  }
}

function dagit() {
  const y = D.yapistirmaOnce;
  if (!y) return;
  const t = D.kok.querySelector(`textarea[data-iso="${y.iso}"][data-ogun="${y.ogun}"]`);
  D.veri[y.iso][y.ogun].yemek = y.eski;
  D.yapistirmaOnce = null;
  tabloyuDagit(t, y.tablo);
}

function tabloyuDagit(t, satirlar) {
  const { gunler: yorum, bicim } = yapistirmaYorumla(satirlar, t.dataset.ogun);
  if (!yorum.length) return;
  const tum = aktifGunler().filter(g => !D.veri[g.iso].tatil || g.iso === t.dataset.iso);
  const bas = tum.findIndex(g => g.iso === t.dataset.iso);
  anlik();
  let sayac = 0, son = null;
  yorum.forEach((gun, i) => {
    const hedef = tum[bas + i];
    if (!hedef) return;
    for (const [k, v] of Object.entries(gun)) if (hucreYaz(hedef.iso, k, v)) sayac++;
    son = hedef.iso;
  });
  const etkilenen = tum.slice(bas, bas + yorum.length).map(g => g.iso);
  tumunuYenile(etkilenen);
  const tasan = yorum.length - etkilenen.length;
  const aciklama = { "ogun-satir": " (satırlar öğün, sütunlar gün olarak algılandı)", "baslikli": " (başlık satırına göre)", "gun-sutunlu": " (ilk sütun gün olarak atlandı)" }[bicim] || "";
  toast(`${etkilenen.length} güne ${sayac} öğün yapıştırıldı${aciklama}${tasan > 0 ? ` · ${tasan} satır ay sonuna sığmadı` : ""}`);
  popKapat();
  if (son) D.kok.querySelector(`.ya-sat[data-iso="${son}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

// ── Gün menüsü ────────────────────────────────────────────────────
function gunMenusuAc(btn, isoK) {
  const pop = D.kok.querySelector("#yaPop");
  const d = D.veri[isoK];
  const gunler = aktifGunler();
  const idx = gunler.findIndex(g => g.iso === isoK);
  const oge = (eylem, ikon, ad, ek = "") => `<button class="ya-menu-ogesi ${ek}" data-gun-eylem="${eylem}"><i data-lucide="${ikon}"></i>${ad}</button>`;
  pop.innerHTML = [
    oge("kopyala", "copy", "Günü kopyala"),
    D.pano ? oge("yapistir", "clipboard-paste", "Kopyalanan günü yapıştır") : "",
    idx > 0 ? oge("ustteki", "arrow-down", "Bir önceki günle aynı yap") : "",
    d.tatil ? oge("tatilKaldir", "calendar-check", "Tatili kaldır") : oge("tatil", "party-popper", "Tatil olarak işaretle"),
    oge("temizle", "eraser", "Günü temizle", "tehlike")
  ].join("");
  pop.classList.add("acik");
  D.aktif = null;
  popKonumla(pop, btn);
  pop.style.width = "250px";
  ikonlar();
  pop.onclick = ev => {
    const o = ev.target.closest("[data-gun-eylem]");
    if (!o) return;
    const e2 = o.dataset.gunEylem;
    popKapat();
    if (e2 === "kopyala") { D.pano = JSON.stringify(D.veri[isoK]); toast(`${gunler[idx].tarih.getDate()} ${AYLAR[gunler[idx].tarih.getMonth()]} kopyalandı — yapıştırmak için başka günün menüsünü ya da seçim çubuğunu kullanın`); barlariGuncelle(); return; }
    if (e2 === "tatil") { tatilSor([isoK]); return; }
    anlik();
    if (e2 === "yapistir") D.veri[isoK] = gunNormalize(JSON.parse(D.pano));
    if (e2 === "ustteki") D.veri[isoK] = gunNormalize({ ...D.veri[gunler[idx - 1].iso], tatil: "" });
    if (e2 === "tatilKaldir") D.veri[isoK].tatil = "";
    if (e2 === "temizle") D.veri[isoK] = bosGun();
    tumunuYenile([isoK]);
  };
}

async function tatilSor(isoListesi) {
  const ad = await metinSor("Tatil olarak işaretle",
    `${isoListesi.length} gün tatil olarak işaretlenecek. Velilerin göreceği açıklamayı yazın.`, "Resmî tatil");
  if (ad === null) return;
  anlik();
  isoListesi.forEach(i => { D.veri[i].tatil = ad.trim() || "Tatil"; });
  D.secili.clear();
  tumunuYenile(isoListesi.length > 1 ? undefined : isoListesi);
}

/** Küçük metin sorma penceresi — prompt() yerine, portal görünümünde. */
function metinSor(baslik, aciklama, varsayilan = "") {
  return new Promise(resolve => {
    const arka = document.createElement("div");
    arka.className = "ya-modal-arka";
    arka.innerHTML = `<div class="ya ya-modal" role="dialog"><h3>${esc(baslik)}</h3><p>${esc(aciklama)}</p>
      <input data-k="metin" value="${esc(varsayilan)}">
      <div class="ya-modal-alt"><button class="ya-btn" data-k="iptal">İptal</button><button class="ya-btn ana" data-k="tamam">Tamam</button></div></div>`;
    document.body.appendChild(arka);
    const input = arka.querySelector("input");
    setTimeout(() => { input.focus(); input.select(); }, 30);
    const bitir = v => { arka.remove(); resolve(v); };
    arka.addEventListener("click", e => {
      if (e.target === arka || e.target.dataset.k === "iptal") bitir(null);
      else if (e.target.dataset.k === "tamam") bitir(input.value);
    });
    input.addEventListener("keydown", e => { if (e.key === "Enter") bitir(input.value); if (e.key === "Escape") bitir(null); });
  });
}

// ── Toplu işlemler ────────────────────────────────────────────────
function oncekiHaftayiKopyala(hIdx) {
  const haftalar = aktifHaftalar();
  const kaynak = haftalar[hIdx - 1], hedef = haftalar[hIdx];
  const bosOlmayan = hedef.gunler.filter(g => g.ayIcinde && !gunBosMu(D.veri[g.iso]));
  if (bosOlmayan.length && !confirm(`${hIdx + 1}. haftada dolu ${bosOlmayan.length} gün var. Üzerine yazılsın mı?`)) return;
  anlik();
  const degisen = [];
  hedef.gunler.forEach(g => {
    if (!g.ayIcinde) return;
    const k = kaynak.gunler[g.gunIdx];
    const kaynakGun = k.ayIcinde ? D.veri[k.iso] : null;
    if (kaynakGun && !gunBosMu(kaynakGun)) { D.veri[g.iso] = gunNormalize({ ...kaynakGun, tatil: "" }); degisen.push(g.iso); }
  });
  tumunuYenile(degisen);
  toast(degisen.length ? `${degisen.length} gün kopyalandı` : "Önceki haftada bu aya ait dolu gün yok");
}

async function gecenAydanKopyala() {
  const [oy, oa] = ayKaydir(D.yil, D.ay, -1);
  if (!D.oncekiVeri) D.oncekiVeri = (await ayOku(oy, oa)).veri;
  const eslesme = gecenAydanEsle(D.oncekiVeri, oy, oa, D.yil, D.ay);
  const hedefler = Object.keys(eslesme).filter(i => !D.veri[i].tatil);
  if (!hedefler.length) { toast(`${AYLAR[oa]} ayında kopyalanacak menü bulunamadı`, "error"); return; }
  const dolu = hedefler.filter(i => !gunBosMu(D.veri[i]));
  let sadeceBos = false;
  if (dolu.length) {
    const c = confirm(`Bu ayda dolu ${dolu.length} gün var.\n\nTamam: yalnız BOŞ günleri doldur\nİptal: işlemi durdur`);
    if (!c) return;
    sadeceBos = true;
  }
  anlik();
  const yazilan = hedefler.filter(i => !sadeceBos || gunBosMu(D.veri[i]));
  yazilan.forEach(i => { D.veri[i] = eslesme[i]; });
  tumunuYenile(yazilan);
  toast(`${AYLAR[oa]} menüsünden ${yazilan.length} gün kopyalandı. Kontrol edip kaydedin.`);
}

async function gecenHaftadanKopyala() {
  const once = new Date(D.haftaBas); once.setDate(once.getDate() - 7);
  const kod = iso(once);
  const doc = (await haftaDoclariniOku([kod]))[kod];
  const gunler = aktifGunler().filter(g => !D.veri[g.iso].tatil);
  const kaynak = gunler.map(g => [g, gunNormalize(doc?.gunler?.[g.gunIdx])]).filter(([, k]) => !gunBosMu(k) && !k.tatil);
  if (!kaynak.length) { toast("Geçen hafta için kopyalanacak menü bulunamadı", "error"); return; }
  const dolu = kaynak.filter(([g]) => !gunBosMu(D.veri[g.iso]));
  if (dolu.length && !confirm(`Bu haftada dolu ${dolu.length} gün var. Üzerine yazılsın mı?`)) return;
  anlik();
  kaynak.forEach(([g, k]) => { D.veri[g.iso] = k; });
  tumunuYenile(kaynak.map(([g]) => g.iso));
  toast(`Geçen haftadan ${kaynak.length} gün kopyalandı. Kontrol edip kaydedin.`);
}

async function tsvKopyala() {
  const metin = ayTsv(D.veri, D.yil, D.ay, aktifGunler());
  try { await navigator.clipboard.writeText(metin); toast("Tablo panoya kopyalandı — Excel'e yapıştırabilirsiniz"); }
  catch (_) {
    const ta = document.createElement("textarea"); ta.value = metin; document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); toast("Tablo panoya kopyalandı"); } catch (_) { toast("Kopyalanamadı", "error"); }
    ta.remove();
  }
}

function geriAl() {
  const s = D.geriAl.pop();
  if (!s) return;
  D.veri = JSON.parse(s);
  ciz();
}

function vazgec() {
  if (!confirm("Kaydedilmemiş tüm değişiklikler silinsin mi?")) return;
  D.veri = JSON.parse(JSON.stringify(D.orijinal));
  D.geriAl = [];
  ciz();
}

// ── Kaydet ────────────────────────────────────────────────────────
async function kaydet() {
  const degisen = degisenGunler();
  if (!degisen.length || D.kaydediliyor) return;
  D.kaydediliyor = true;
  const btn = D.kok.querySelector('[data-is="kaydet"]');
  if (btn) { btn.disabled = true; btn.textContent = "Kaydediliyor…"; }
  try {
    const { db, fb } = P();
    const gunler = aktifGunler();
    const haftaGruplari = {};
    degisen.forEach(i => {
      const g = gunler.find(x => x.iso === i);
      (haftaGruplari[g.haftaKodu] = haftaGruplari[g.haftaKodu] || {})[g.gunIdx] = D.veri[i];
    });
    // Komşu ayın günlerini ezmemek için belgeleri sunucudan taze oku
    const taze = await haftaDoclariniOku(Object.keys(haftaGruplari));
    const eposta = P().state?.currentUser?.email || "";
    const batch = fb.writeBatch(db);
    let yazilan = 0;
    for (const [kod, degisiklik] of Object.entries(haftaGruplari)) {
      const yeni = haftaDocuGuncelle(taze[kod] || null, kod, degisiklik, eposta);
      if (!yeni) continue;
      batch.set(fb.doc(db, "yemekMenuleri", kod), yeni, { merge: true });
      yazilan++;
      D.doclar[kod] = yeni;
    }
    if (yazilan) await batch.commit();
    D.orijinal = JSON.parse(JSON.stringify(D.veri));
    D.geriAl = [];
    D.onerilar = oneriListesi(D.veri, D.oncekiVeri || {});
    toast(`✓ ${donemEtiketi()} menüsü kaydedildi (${degisen.length} gün)`);
    ciz();
    if (typeof window.ozetYemekDoldur === "function") window.ozetYemekDoldur().catch?.(() => {});
  } catch (e) {
    console.error("Aylık menü kaydedilemedi:", e);
    toast("Kaydedilemedi: " + (e?.message || e), "error");
    barlariGuncelle();
  } finally {
    D.kaydediliyor = false;
  }
}

// ── PDF ayarları ─────────────────────────────────────────────────
async function pdfAyarModal() {
  const a = await pdfAyarlariOku(true);
  const arka = document.createElement("div");
  arka.className = "ya-modal-arka";
  arka.innerHTML = `<div class="ya ya-modal" role="dialog">
    <h3>PDF ayarları</h3>
    <p>Velilerin indirdiği aylık menü PDF'inde görünen bilgiler. Tüm aylar için geçerlidir.</p>
    <label>Öğün saatleri</label>
    <div class="ya-izgara">${OGUNLER.map(o => `<div><small style="font-size:11px;color:${o.renk};font-weight:800">${o.ad}</small><input data-saat="${o.key}" value="${esc(a.ogunSaatleri[o.key] || "")}"></div>`).join("")}</div>
    <label>Başlık altı not</label><input data-alan="ustNot" value="${esc(a.ustNot)}">
    <label>Sayfa altı not</label><textarea data-alan="altNot">${esc(a.altNot)}</textarea>
    <div class="ya-modal-alt"><button class="ya-btn" data-k="iptal">İptal</button><button class="ya-btn ana" data-k="kaydet">Kaydet</button></div>
  </div>`;
  document.body.appendChild(arka);
  arka.addEventListener("click", async e => {
    if (e.target === arka || e.target.dataset.k === "iptal") { arka.remove(); return; }
    if (e.target.dataset.k !== "kaydet") return;
    const veri = { ogunSaatleri: {}, ustNot: arka.querySelector('[data-alan="ustNot"]').value.trim(),
      altNot: arka.querySelector('[data-alan="altNot"]').value.trim(), guncellendi: new Date().toISOString() };
    arka.querySelectorAll("[data-saat]").forEach(i => { veri.ogunSaatleri[i.dataset.saat] = i.value.trim(); });
    try {
      const { db, fb } = P();
      await fb.setDoc(fb.doc(db, "ayarlar", "yemekMenusu"), veri, { merge: true });
      _pdfAyarSozu = null;
      toast("✓ PDF ayarları kaydedildi");
      arka.remove();
    } catch (err) { toast("Kaydedilemedi: " + err.message, "error"); }
  });
}

// ═══════════════════════════════════════════════════════════════════
// VELİ AYLIK GÖRÜNÜM
// ═══════════════════════════════════════════════════════════════════
const V = { yil: 0, ay: 0, mod: "hafta", kok: null };

/**
 * Veli yemek ekranına Haftalık/Aylık seçimi ve PDF düğmesi ekler.
 * opts: { haftaBolumleri:[id...], ayKokId, haftaBas: () => Date }
 */
export function veliAracKur(aracId, opts = {}) {
  stilEkle();
  const arac = document.getElementById(aracId);
  if (!arac) return;
  try { V.mod = localStorage.getItem("yemekVeliMod") || "hafta"; } catch (_) {}
  arac.innerHTML = `<div class="yv yv-arac">
    <div class="yv-seg"><button data-mod="hafta">Haftalık</button><button data-mod="ay">Aylık</button></div>
    <button class="yv-pdf" data-pdf><i data-lucide="file-down"></i> Aylık PDF</button></div>`;
  const uygula = () => {
    arac.querySelectorAll("[data-mod]").forEach(b => b.classList.toggle("aktif", b.dataset.mod === V.mod));
    (opts.haftaBolumleri || []).forEach(id => { const e = document.getElementById(id); if (e) e.style.display = V.mod === "hafta" ? "" : "none"; });
    const ayKok = document.getElementById(opts.ayKokId);
    if (ayKok) { ayKok.style.display = V.mod === "ay" ? "" : "none"; if (V.mod === "ay") veliAyKur(ayKok, opts); }
  };
  arac.onclick = async e => {
    const m = e.target.closest("[data-mod]");
    if (m) { V.mod = m.dataset.mod; try { localStorage.setItem("yemekVeliMod", V.mod); } catch (_) {} uygula(); return; }
    const p = e.target.closest("[data-pdf]");
    if (p) {
      let y = V.yil, a = V.ay;
      if (V.mod === "hafta" || !y) {
        const hb = opts.haftaBas?.() || new Date();
        const ortasi = new Date(hb); ortasi.setDate(ortasi.getDate() + 2); // haftanın Çarşambası
        y = ortasi.getFullYear(); a = ortasi.getMonth();
      }
      await ayPdfIndir(y, a, null, p);
    }
  };
  uygula();
  ikonlar();
}

export async function veliAyKur(kok, opts = {}) {
  stilEkle();
  V.kok = typeof kok === "string" ? document.getElementById(kok) : kok;
  if (!V.kok) return;
  if (!V.yil) {
    const hb = opts.haftaBas?.() || new Date();
    const ortasi = new Date(hb); ortasi.setDate(ortasi.getDate() + 2);
    V.yil = ortasi.getFullYear(); V.ay = ortasi.getMonth();
  }
  V.kok.onclick = e => {
    const b = e.target.closest("[data-ay]");
    if (!b) return;
    [V.yil, V.ay] = ayKaydir(V.yil, V.ay, Number(b.dataset.ay));
    veliAyCiz();
  };
  await veliAyCiz();
}

async function veliAyCiz() {
  const kok = V.kok;
  kok.innerHTML = `<div class="yv"><div class="yv-ay-nav"><button class="yv-ok" data-ay="-1">‹</button><div style="text-align:center"><b>${AYLAR[V.ay]} ${V.yil}</b><small>Aylık menü</small></div><button class="yv-ok" data-ay="1">›</button></div>
    <div class="ya-yukleniyor">Yükleniyor…</div></div>`;
  const { veri } = await ayOku(V.yil, V.ay);
  kok.querySelector(".ya-yukleniyor")?.remove();
  kok.querySelector(".yv").insertAdjacentHTML("beforeend", veliAyHtml(veri, V.yil, V.ay));
  // İlk açılışta bugünün kartına kaydır
  if (!V.kaydirildi) {
    const bugun = kok.querySelector(".yv-gun.bugun");
    if (bugun) { V.kaydirildi = true; setTimeout(() => bugun.scrollIntoView({ block: "center", behavior: "smooth" }), 80); }
  }
}

export function veliAyHtml(veri, yil, ay, bugun = iso(new Date())) {
  const gunler = ayGunleri(yil, ay);
  if (gunler.every(g => gunBosMu(veri[g.iso]))) {
    return `<div class="yv-gun" style="display:block;text-align:center;padding:28px 16px"><div style="font-size:34px">🍽️</div>
      <div style="font-weight:700;color:#1F2544;margin-top:6px">${AYLAR[ay]} menüsü henüz yayınlanmadı</div>
      <div style="font-size:12px;color:#8A92A6;margin-top:4px">Okul mutfağı menüyü yakında ekleyecek.</div></div>`;
  }
  let h = "", sonHafta = -1;
  for (const g of gunler) {
    if (g.haftaSira !== sonHafta) { sonHafta = g.haftaSira; h += `<div class="yv-hafta">${g.haftaSira + 1}. hafta</div>`; }
    const d = veri[g.iso] || bosGun();
    h += `<div class="yv-gun ${g.iso === bugun ? "bugun" : ""} ${d.tatil ? "tatil" : ""}">
      <div class="yv-tarih"><b>${g.tarih.getDate()}</b><span>${GUN_KISA[g.gunIdx]}</span></div><div>`;
    if (d.tatil) h += `<div class="yv-tatil">🎉 ${esc(d.tatil)}</div>`;
    else if (gunBosMu(d)) h += `<div class="yv-bos">Menü girilmemiş</div>`;
    else for (const o of OGUNLER) {
      const od = d[o.key];
      if (!od.yemek) continue;
      h += `<div class="yv-ogun"><i style="color:${o.renk}">${o.key === "ogle" ? "Öğle" : o.ad}</i><div>${esc(od.yemek).replace(/\n/g, "<br>")}${od.alerjen ? `<em>Alerjen: ${esc(od.alerjen)}</em>` : ""}</div></div>`;
    }
    h += `</div></div>`;
  }
  return h;
}

// ═══════════════════════════════════════════════════════════════════
// AYLIK PDF (A4 yatay, okul kimliği, Türkçe font)
// ═══════════════════════════════════════════════════════════════════
const _resimSozleri = {};
function logoOku() { return resimOku("logo-daire.png"); }
function resimOku(src) {
  if (_resimSozleri[src]) return _resimSozleri[src];
  return (_resimSozleri[src] = new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      try {
        const c = document.createElement("canvas");
        c.width = img.naturalWidth; c.height = img.naturalHeight;
        c.getContext("2d").drawImage(img, 0, 0);
        resolve(c.toDataURL("image/png"));
      } catch (_) { resolve(null); }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  }));
}

async function pdfAraclari() {
  if (typeof window.portalAracYukle === "function") await window.portalAracYukle("pdf");
  if (!window.jspdf?.jsPDF) throw new Error("PDF aracı yüklenemedi");
  if (typeof window.pdfTurkceFont !== "function") {
    await new Promise(res => {
      const s = document.createElement("script");
      s.src = "./portal-pdf-font.js";
      s.onload = res; s.onerror = res;
      document.head.appendChild(s);
    });
  }
}

export async function ayPdfIndir(yil, ay, veri = null, btn = null) {
  const eskiYazi = btn?.innerHTML;
  if (btn) { btn.disabled = true; btn.innerHTML = "PDF hazırlanıyor…"; }
  try {
    await pdfAraclari();
    const [ayVeri, ayar, logo, maskot] = await Promise.all([
      veri ? Promise.resolve(veri) : ayOku(yil, ay).then(r => r.veri),
      pdfAyarlariOku(),
      logoOku(),
      resimOku("img/zeky-asci.png")
    ]);
    if (ayGunleri(yil, ay).every(g => gunBosMu(ayVeri[g.iso]))) {
      toast(`${AYLAR[ay]} ${yil} için menü henüz girilmemiş`, "error");
      return;
    }
    const pdf = pdfCiz(window.jspdf.jsPDF, yil, ay, ayVeri, ayar, logo, window.pdfTurkceFont, maskot);
    pdf.save(`Yemek Menusu ${AYLAR[ay].replace(/ş/g, "s").replace(/ı/g, "i").replace(/ğ/g, "g").replace(/Ş/g, "S").replace(/ü/g, "u")} ${yil}.pdf`);
    toast("✓ PDF indirildi");
  } catch (e) {
    console.error("Menü PDF'i oluşturulamadı:", e);
    toast("PDF oluşturulamadı: " + (e?.message || e), "error");
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = eskiYazi; ikonlar(); }
  }
}

/**
 * PDF'i çizer ve jsPDF nesnesini döndürür (tarayıcı dışında da test edilebilir).
 * Düzen: A4 dikey liste — satır = gün, sütun = öğün (+ günün alerjenleri).
 * Yazı boyutu ay tek sayfaya sığacak şekilde seçilir (en az 6.6 pt); sığmazsa
 * satırlar okunaklı boyutta ikinci sayfaya akar.
 */
export function pdfCiz(JsPDF, yil, ay, veri, ayar = PDF_VARSAYILAN, logo = null, fontYukle = null, maskot = null) {
  const pdf = new JsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const font = (typeof fontYukle === "function" && fontYukle(pdf)) ? "Carlito" : "helvetica";
  const W = pdf.internal.pageSize.getWidth(), H = pdf.internal.pageSize.getHeight();
  const M = 9;
  const YESIL = [45, 94, 62], YESIL2 = [74, 124, 89], ACIK = [241, 246, 242], INK = [31, 37, 68], GRI = [110, 117, 138], CIZGI = [222, 230, 224];
  const sade = s => font === "Carlito" ? String(s) : String(s).replace(/[ğĞşŞıİçÇöÖüÜ]/g, m => ({ ğ: "g", Ğ: "G", ş: "s", Ş: "S", ı: "i", İ: "I", ç: "c", Ç: "C", ö: "o", Ö: "O", ü: "u", Ü: "U" })[m]);
  const yaz = (t, x, y, o) => pdf.text(sade(t), x, y, o);
  const PT = 0.3528;
  // Sütunlar: Gün | Kahvaltı | Öğle | İkindi | Alerjen
  const GUN_G = 17, ALJ_G = 25;
  const OGUN_G = (W - 2 * M - GUN_G - ALJ_G) / 3;
  const kolX = i => M + GUN_G + i * OGUN_G;
  const ALJ_X = M + GUN_G + 3 * OGUN_G;
  const PAD = 2.2;
  const UST_Y = M + 27, BAS_H = 9, ALT_Y = H - M - 9, HAFTA_H = 5.2;

  const gunler = ayGunleri(yil, ay);
  const alerjenListesi = d => [...new Set(OGUNLER.flatMap(o => String(d[o.key].alerjen || "")
    .split(/[,;/]+/).map(x => x.trim().toLocaleLowerCase("tr")).filter(Boolean)))];

  const satirOlc = (d, boyut) => {
    const sh = boyut * PT * 1.18;
    if (d.tatil || gunBosMu(d)) return { h: 10.5, sh, hucreler: [], alerjen: [] };
    pdf.setFont(font, "normal"); pdf.setFontSize(boyut);
    const hucreler = OGUNLER.map(o => d[o.key].yemek ? pdf.splitTextToSize(sade(d[o.key].yemek.replace(/\s*\n+\s*/g, ", ")), OGUN_G - 2 * PAD) : []);
    pdf.setFontSize(boyut - 0.6);
    const alj = alerjenListesi(d);
    const alerjen = alj.length ? pdf.splitTextToSize(sade(alj.join(", ")), ALJ_G - 2 * PAD) : [];
    const enCok = Math.max(1, ...hucreler.map(h => h.length), alerjen.length * 0.92);
    return { h: Math.max(10.5, enCok * sh + 2 * PAD + 0.8), sh, hucreler, alerjen };
  };

  // Akış: haftaları bütün olarak sayfalara yerleştir (hafta ortasında sayfa bölünmez)
  const yerlestir = boyut => {
    const haftalar = [];
    for (const g of gunler) {
      const d = veri[g.iso] || bosGun();
      if (!haftalar[g.haftaSira]) haftalar[g.haftaSira] = { h: HAFTA_H, satirlar: [] };
      const o = satirOlc(d, boyut);
      haftalar[g.haftaSira].satirlar.push({ g, d, o, haftaBasi: !haftalar[g.haftaSira].satirlar.length });
      haftalar[g.haftaSira].h += o.h;
    }
    const sayfalar = [[]];
    const kullanilabilir = ALT_Y - 2 - (UST_Y + BAS_H);
    let dolu = 0;
    for (const hf of haftalar.filter(Boolean)) {
      if (dolu + hf.h > kullanilabilir && sayfalar[sayfalar.length - 1].length) { sayfalar.push([]); dolu = 0; }
      sayfalar[sayfalar.length - 1].push(...hf.satirlar);
      dolu += hf.h;
    }
    return sayfalar;
  };
  let boyut = 8.2, sayfalar = yerlestir(boyut);
  while (sayfalar.length > 1 && boyut > 6.6) { boyut = Math.round((boyut - 0.2) * 10) / 10; sayfalar = yerlestir(boyut); }
  if (sayfalar.length > 1) { boyut = 7.6; sayfalar = yerlestir(boyut); }

  const ustBant = () => {
    pdf.setFillColor(...ACIK);
    pdf.roundedRect(M, M, W - 2 * M, 22, 4, 4, "F");
    let x0 = M + 6;
    if (logo) { try { pdf.addImage(logo, "PNG", M + 3.5, M + 2.75, 16.5, 16.5); x0 = M + 24; } catch (_) {} }
    pdf.setFont(font, "bold"); pdf.setTextColor(...YESIL); pdf.setFontSize(18);
    yaz(`${AYLAR[ay]} ${yil} Yemek Menüsü`, x0, M + 10.2);
    pdf.setFont(font, "normal"); pdf.setFontSize(9.5); pdf.setTextColor(...GRI);
    yaz(["Bir Çiçek Koleji Anaokulu", ayar.ustNot].filter(Boolean).join("  ·  "), x0, M + 16.6);
  };

  const tabloBasligi = () => {
    const y = UST_Y;
    pdf.setFillColor(...YESIL2);
    pdf.roundedRect(M, y, GUN_G - 1, BAS_H, 2, 2, "F");
    pdf.setFont(font, "bold"); pdf.setFontSize(8.5); pdf.setTextColor(255, 255, 255);
    yaz("GÜN", M + (GUN_G - 1) / 2, y + 5.8, { align: "center" });
    OGUNLER.forEach((o, i) => {
      const x = kolX(i) + 0.5, w = OGUN_G - 1;
      pdf.setFillColor(...o.pdf);
      pdf.roundedRect(x, y, w, BAS_H, 2, 2, "F");
      pdf.setFont(font, "bold"); pdf.setFontSize(9); pdf.setTextColor(255, 255, 255);
      const saat = ayar.ogunSaatleri?.[o.key];
      yaz(o.ad.toLocaleUpperCase("tr"), x + PAD + 0.5, y + (saat ? 4.1 : 5.8));
      if (saat) { pdf.setFont(font, "normal"); pdf.setFontSize(7.5); yaz(saat, x + PAD + 0.5, y + 7.6); }
    });
    pdf.setFillColor(254, 226, 226);
    pdf.roundedRect(ALJ_X + 0.5, y, ALJ_G - 0.5, BAS_H, 2, 2, "F");
    pdf.setFont(font, "bold"); pdf.setFontSize(8.5); pdf.setTextColor(185, 28, 28);
    yaz("ALERJEN", ALJ_X + 0.5 + PAD, y + 5.8);
  };

  const satirlariCiz = liste => {
    let y = UST_Y + BAS_H;
    let zebra = false;
    for (const { g, d, o, haftaBasi } of liste) {
      if (haftaBasi) {
        pdf.setFont(font, "bold"); pdf.setFontSize(7.2); pdf.setTextColor(...YESIL2);
        yaz(`${g.haftaSira + 1}. HAFTA`, M + 1, y + 3.9);
        pdf.setDrawColor(...CIZGI); pdf.setLineWidth(0.25);
        pdf.line(M + 16, y + 3.2, W - M, y + 3.2);
        y += HAFTA_H; zebra = false;
      }
      // Satır zemini
      if (d.tatil) { pdf.setFillColor(255, 247, 224); pdf.rect(M, y, W - 2 * M, o.h, "F"); }
      else if (zebra) { pdf.setFillColor(248, 250, 248); pdf.rect(M, y, W - 2 * M, o.h, "F"); }
      zebra = !zebra;
      pdf.setDrawColor(...CIZGI); pdf.setLineWidth(0.2);
      pdf.line(M, y + o.h, W - M, y + o.h);
      // Gün
      pdf.setFont(font, "bold"); pdf.setFontSize(12); pdf.setTextColor(...YESIL);
      pdf.text(String(g.tarih.getDate()), M + 2, y + 5.6);
      pdf.setFont(font, "normal"); pdf.setFontSize(7); pdf.setTextColor(...GRI);
      yaz(GUN_KISA[g.gunIdx], M + 2, y + 8.9);
      if (d.tatil) {
        pdf.setFont(font, "bold"); pdf.setFontSize(10); pdf.setTextColor(146, 64, 14);
        yaz(d.tatil, kolX(0) + PAD, y + o.h / 2 + 1.4);
      } else if (gunBosMu(d)) {
        pdf.setFont(font, "normal"); pdf.setFontSize(8); pdf.setTextColor(176, 182, 198);
        yaz("Menü henüz girilmedi", kolX(0) + PAD, y + o.h / 2 + 1.2);
      } else {
        const ilkY = y + PAD + boyut * PT * 0.95;
        o.hucreler.forEach((satirlar, i) => {
          if (!satirlar.length) return;
          pdf.setFont(font, "normal"); pdf.setFontSize(boyut); pdf.setTextColor(...INK);
          pdf.text(satirlar, kolX(i) + PAD + 0.5, ilkY, { lineHeightFactor: 1.18 });
        });
        if (o.alerjen.length) {
          pdf.setFontSize(boyut - 0.6); pdf.setTextColor(185, 28, 28);
          pdf.text(o.alerjen, ALJ_X + PAD + 0.5, ilkY, { lineHeightFactor: 1.15 });
        }
      }
      // Dikey ince ayraçlar
      pdf.setDrawColor(235, 240, 236); pdf.setLineWidth(0.2);
      if (!d.tatil) [kolX(0), kolX(1), kolX(2), ALJ_X].forEach(x => pdf.line(x, y + 1.2, x, y + o.h - 1.2));
      y += o.h;
    }
    return y;
  };

  // Son sayfada boş alan kalırsa: aşçı ZEKY + "Afiyet olsun!" balonu
  const maskotCiz = sonY => {
    if (!maskot) return;
    const bos = ALT_Y - 3 - (sonY + 4);
    if (bos < 55) return;
    const h = Math.min(bos, 120), w = h * 480 / 780;
    const x = W - M - 8 - w, y = sonY + 4 + (bos - h) / 2;
    try { pdf.addImage(maskot, "PNG", x, y, w, h); } catch (_) { return; }
    // Konuşma balonu
    const bw = 62, bh = 22, bx = x - bw - 6, by = y + h * 0.16;
    pdf.setFillColor(...ACIK); pdf.setDrawColor(...YESIL2); pdf.setLineWidth(0.5);
    pdf.roundedRect(bx, by, bw, bh, 6, 6, "FD");
    pdf.triangle(bx + bw - 0.6, by + bh * 0.42, bx + bw - 0.6, by + bh * 0.72, bx + bw + 7, by + bh * 0.62, "F");
    pdf.line(bx + bw, by + bh * 0.42, bx + bw + 7, by + bh * 0.62);
    pdf.line(bx + bw, by + bh * 0.72, bx + bw + 7, by + bh * 0.62);
    pdf.setFont(font, "bold"); pdf.setFontSize(16); pdf.setTextColor(...YESIL);
    yaz("Afiyet olsun!", bx + bw / 2, by + 10, { align: "center" });
    pdf.setFont(font, "normal"); pdf.setFontSize(8.5); pdf.setTextColor(...GRI);
    yaz("Bir Çiçek mutfağından sevgiyle", bx + bw / 2, by + 16.5, { align: "center" });
  };

  const altBilgi = (no, toplam) => {
    pdf.setDrawColor(...CIZGI); pdf.setLineWidth(0.3);
    pdf.line(M, ALT_Y, W - M, ALT_Y);
    pdf.setFont(font, "normal"); pdf.setFontSize(7.5); pdf.setTextColor(...GRI);
    if (ayar.altNot) pdf.text(pdf.splitTextToSize(sade(ayar.altNot), W - 2 * M - 48).slice(0, 2), M, ALT_Y + 3.8);
    pdf.setFont(font, "bold"); pdf.setFontSize(8); pdf.setTextColor(...YESIL);
    yaz("bircicekkoleji.com", W - M, ALT_Y + 3.8, { align: "right" });
    pdf.setFont(font, "normal"); pdf.setTextColor(...GRI); pdf.setFontSize(6.8);
    yaz(`Hazırlanma: ${new Date().toLocaleDateString("tr-TR")}${toplam > 1 ? `  ·  Sayfa ${no}/${toplam}` : ""}`, W - M, ALT_Y + 7.2, { align: "right" });
  };

  sayfalar.forEach((liste, i) => {
    if (i > 0) pdf.addPage("a4", "portrait");
    ustBant();
    tabloBasligi();
    const sonY = satirlariCiz(liste);
    if (i === sayfalar.length - 1) maskotCiz(sonY);
    altBilgi(i + 1, sayfalar.length);
  });
  pdf.setProperties({ title: sade(`${AYLAR[ay]} ${yil} Yemek Menüsü`), author: "Bir Çiçek Koleji Anaokulu" });
  return pdf;
}

if (typeof window !== "undefined") {
  window.yemekAylik = { yonetimKur, veliAracKur, veliAyKur, ayPdfIndir, kaydedilmemisVarMi };
}

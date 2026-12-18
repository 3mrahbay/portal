// ═══════════════════════════════════════════════════════════════════
// OKUL MAĞAZASI · OKUL PANELİ — moduller/magaza.js              (18 Ara 2026)
//
// Veliler store.bircicekkoleji.com'dan okul kıyafeti TALEBİ gönderir (satış yok;
// ödeme ve teslim okulda). Bu modül okul tarafıdır:
//   • Talepler: onayla → hazırlandı (stok düşer, veliye e-posta) → teslim edildi;
//     karşılanamadı (neden + veliye e-posta; hazırdan sonra stok geri konur)
//   • Ürünler & stok: fiyat, beden bazlı stok, fotoğraf (Bunny), aktif/pasif, tedarik
//   • Ayarlar: velilere açık bölümler, talep alma, isim işleme, paket, duyuru
//   • rozetBaslat(): sol menüde yeni talep sayısı + yeni talep gelince bildirim
//
// Ortak kurallar: magaza-sitesi/cekirdek.mjs (veli sitesiyle aynı dosya).
// Firestore: magazaUrunleri, magazaAyar/genel, magazaTalepleri — security/magaza.rules.snippet
// Erişim: kurucu_mudur, mudur, muhasebe (+admin) — SEKME_YETKILERI.magaza ile birebir.
// ═══════════════════════════════════════════════════════════════════
import * as K from "../magaza-sitesi/cekirdek.mjs?v=3";
import { ill } from "../magaza-sitesi/cizimler.mjs?v=1";

const P = () => window.PortalAPI;
const STORE_URL = "https://store.bircicekkoleji.com";
const TUR_SIRA = K.TURLER;

let _hedef = null;
let _sekme = "talepler";          // talepler | urunler | ayarlar
let _filtre = "talep";            // talep | onaylandi | hazir | kapali | hepsi
let _talepler = [], _urunler = [], _ayarHam = null, _ayar = K.ayarBirlestir(null);
let _dinle = [];
let _acikKart = null, _islem = false;

function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function TL(n) { return (Number(n) || 0).toLocaleString("tr-TR") + " TL"; }
function tarihAl(x) { if (!x) return null; if (typeof x.toDate === "function") return x.toDate(); const d = new Date(x); return isNaN(d) ? null : d; }
function trh(x) { const d = tarihAl(x); return d ? new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(d) : "—"; }
function toast(m, t) { P().toast(m, t); }
function bul(id) { return _urunler.find(u => u.id === id); }
function kim() { return (P().auth.currentUser?.email || "").toLowerCase(); }
function ikonlar() { P().lucide(); }

// ── Stil (portal tasarım diliyle; çizim renkleri mağaza sitesiyle aynı) ──
function stilEkle() {
  if (document.getElementById("magazaStil")) return;
  const s = document.createElement("style");
  s.id = "magazaStil";
  s.textContent = `
.mgz{--ill-1:#4A7C59;--ill-2:#2D5E3E;--ill-3:#F8FAF5;--ill-pink:#E6A2B4;--ill-pink-2:#D3869C;--ill-wood:#C99A63;--ill-wood-2:#A97B47;--ill-sand:#B8A07A;--ill-blue:#A6C6E4;--ill-blue-2:#4F7FB5;--ill-glass:#D3E6EE;--ill-red:#CC5A4C;--cov-1:#3F7651;--cov-2:#D99A3D;--cov-3:#4F7FB5;--cov-4:#B5654F;--cov-5:#6E5A8C;--cov-ink:#fff;--sun:#E9C46A;
  --g:#2D5E3E;--g2:#4A7C59;--line:#E2E8E0;--mut:#5B6B60;color:#1E2A22}
.mgz *{box-sizing:border-box}
.mgz-tiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:14px}
@media(max-width:760px){.mgz-tiles{grid-template-columns:repeat(2,minmax(0,1fr))}}
.mgz-tile{border:1px solid var(--line);background:#fff;border-radius:14px;padding:12px 14px;text-align:left;cursor:pointer;display:grid;gap:2px;font:inherit;color:inherit;min-width:0}
.mgz-tile[aria-pressed=true]{border-color:var(--g2);box-shadow:inset 0 0 0 1px var(--g2)}
.mgz-tile .l{font-size:12px;color:var(--mut);display:flex;gap:6px;align-items:center}
.mgz-tile .n{font-family:var(--font-display,'Quicksand',sans-serif);font-size:24px;font-weight:700;line-height:1.1}
.mgz-tile .s{font-size:11.5px;color:var(--mut)}
.mgz-tile.warn .l svg{color:#B45309}.mgz-tile.info .l svg{color:#1D4ED8}.mgz-tile.brand .l svg{color:var(--g2)}.mgz-tile.ok .l svg{color:#059669}
.mgz-tabs{display:flex;gap:4px;border-bottom:1px solid var(--line);margin:4px 0 14px;overflow-x:auto}
.mgz-tab{border:0;background:none;padding:10px 12px;font:inherit;font-weight:600;color:var(--mut);border-bottom:3px solid transparent;margin-bottom:-1px;white-space:nowrap;display:inline-flex;gap:6px;align-items:center;cursor:pointer}
.mgz-tab[aria-selected=true]{color:var(--g);border-bottom-color:var(--g2)}
.mgz-tab svg,.mgz-btn svg,.mgz-tile svg{width:16px;height:16px}
.mgz-chips{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}
.mgz-chip{border:1px solid var(--line);background:#fff;border-radius:999px;padding:6px 12px;font:inherit;font-size:13px;cursor:pointer}
.mgz-chip[aria-pressed=true]{background:var(--g);border-color:var(--g);color:#fff}
.mgz-list{display:grid;gap:8px}
.mgz-row{border:1px solid var(--line);background:#fff;border-radius:14px;overflow:hidden}
.mgz-row-head{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px 12px;align-items:center;padding:12px 14px;cursor:pointer;width:100%;border:0;background:none;font:inherit;color:inherit;text-align:left}
.mgz-row-head .t{font-weight:700;display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.mgz-row-head .m{font-size:12.5px;color:var(--mut);margin-top:2px}
.mgz-row-body{border-top:1px solid var(--line);padding:12px 14px;display:grid;gap:10px;background:#FAFCF9}
.mgz-pill{display:inline-flex;align-items:center;gap:4px;border-radius:999px;padding:2px 9px;font-size:12px;font-weight:600;white-space:nowrap}
.mgz-pill.warn{background:#FEF3C7;color:#92400E}.mgz-pill.info{background:#DBEAFE;color:#1E40AF}.mgz-pill.brand{background:#E2ECDE;color:#2D5E3E}.mgz-pill.ok{background:#D1FAE5;color:#065F46}.mgz-pill.danger{background:#FEE2E2;color:#991B1B}.mgz-pill.mut{background:#F1F5F9;color:#475569}
.mgz-items{list-style:none;margin:0;padding:0;display:grid;gap:6px}
.mgz-items li{display:flex;justify-content:space-between;gap:10px;font-size:14px}
.mgz-items .d{color:var(--mut);font-size:12.5px}
.mgz-acts{display:flex;gap:8px;flex-wrap:wrap}
.mgz-btn{border:1px solid var(--line);background:#fff;border-radius:10px;padding:8px 12px;font:inherit;font-size:13.5px;font-weight:600;cursor:pointer;display:inline-flex;gap:6px;align-items:center;color:#1E2A22;min-height:38px}
.mgz-btn.p{background:var(--g);border-color:var(--g);color:#fff}
.mgz-btn.d{color:#991B1B;border-color:#FCA5A5}
.mgz-btn[disabled]{opacity:.55;cursor:progress}
.mgz-note{font-size:13px;color:var(--mut)}
.mgz-alert{border-radius:10px;padding:10px 12px;font-size:13.5px;display:flex;gap:8px}
.mgz-alert.warn{background:#FFFBEB;color:#78350F}.mgz-alert.info{background:#EFF6FF;color:#1E3A8A}.mgz-alert.danger{background:#FEF2F2;color:#7F1D1D}
.mgz-in{border:1.5px solid var(--line);border-radius:10px;padding:8px 10px;font:inherit;font-size:14px;background:#fff;width:100%;min-height:38px}
.mgz-in:focus{outline:2px solid #A7C4AE;border-color:var(--g2)}
.mgz-grid2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
@media(max-width:620px){.mgz-grid2{grid-template-columns:1fr}}
.mgz-lbl{display:grid;gap:4px;font-size:12.5px;font-weight:600;color:#334139}
.mgz-urun{display:grid;grid-template-columns:56px minmax(0,1fr) auto;gap:12px;align-items:center;padding:10px 14px}
.mgz-thumb{width:56px;height:56px;border-radius:12px;background:#E2ECDE;display:grid;place-items:center;overflow:hidden}
.mgz-thumb svg.ill{width:44px;height:44px}.mgz-thumb img{width:100%;height:100%;object-fit:cover}
.mgz-stok{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}
.mgz-stok label{display:grid;gap:2px;font-size:11px;color:var(--mut);text-align:center}.mgz-stok .b{font-weight:700;color:#1E2A22;font-size:12px}.mgz-stok .y{font-size:10.5px;white-space:nowrap}
.mgz-stok input{width:56px;border:1.5px solid var(--line);border-radius:8px;padding:5px;text-align:center;font:inherit;font-size:14px;font-variant-numeric:tabular-nums}
.mgz-stok input.az{border-color:#F59E0B;background:#FFFBEB}.mgz-stok input.yok{border-color:#F87171;background:#FEF2F2}
.mgz-sw{display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-top:1px solid var(--line)}
.mgz-sw:first-child{border-top:0}
.mgz-sw input[type=checkbox]{width:20px;height:20px;margin-top:2px;accent-color:var(--g)}
.mgz-sw small{display:block;color:var(--mut);font-size:12.5px;font-weight:400}
.mgz-card{background:#fff;border:1px solid var(--line);border-radius:14px;padding:14px;display:grid;gap:8px;margin-bottom:12px}
.mgz-card h3{margin:0;font-size:15px}
.mgz-empty{text-align:center;padding:36px 16px;border:1px dashed #C9D6C4;border-radius:14px;background:#fff;display:grid;gap:10px;justify-items:center}
@media(max-width:620px){.mgz-urun{grid-template-columns:44px minmax(0,1fr) auto;gap:10px}.mgz-urun .mgz-thumb{width:44px;height:44px}.mgz-urun .lbl{display:none}.mgz-urun .mgz-btn{padding:8px 10px}.mgz-stok{gap:4px}.mgz-stok input{width:46px;padding:5px 2px}}
.mgz-parcalar{display:grid;gap:8px}
.mgz-parca{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1.4fr) 76px auto;gap:10px;align-items:end;padding:10px;border:1px solid var(--line);border-radius:12px;background:#FAFCF9}
.mgz-parca-ad{display:grid;gap:2px;align-self:center;min-width:0}
@media(max-width:620px){.mgz-parca{grid-template-columns:minmax(0,1fr) 70px auto}.mgz-parca-ad{grid-column:1/-1}}
.mgz-pop{position:fixed;inset:0;z-index:9999;background:rgb(15 23 18/.45);display:flex;align-items:flex-end;justify-content:center}
@media(min-width:700px){.mgz-pop{align-items:center}}
.mgz-pop-k{background:#fff;width:min(640px,100%);max-height:92vh;overflow:auto;border-radius:18px 18px 0 0;padding:18px;display:grid;gap:12px}
@media(min-width:700px){.mgz-pop-k{border-radius:18px}}
.mgz-pop-k h2{margin:0;font-size:18px}
`;
  document.head.appendChild(s);
}

// ── Veri ──────────────────────────────────────────────────────────
function dinleKapat() { _dinle.forEach(f => { try { f(); } catch (e) { /* kapalı */ } }); _dinle = []; }
function dinleBaslat() {
  const { fb, db } = P();
  dinleKapat();
  const hata = e => { console.warn("Mağaza:", e?.code || e?.message); if (_hedef) cizHata(e); };
  _dinle.push(fb.onSnapshot(fb.collection(db, "magazaTalepleri"), qs => { _talepler = qs.docs.map(d => ({ ...d.data(), no: d.id })); ciz(); }, hata));
  _dinle.push(fb.onSnapshot(fb.collection(db, "magazaUrunleri"), qs => { _urunler = qs.docs.map(d => ({ ...d.data(), id: d.id })); ciz(); }, hata));
  _dinle.push(fb.onSnapshot(fb.doc(db, "magazaAyar", "genel"), s => { _ayarHam = s.exists() ? s.data() : null; _ayar = K.ayarBirlestir(_ayarHam); if (!_paketDegisti) _paketTaslak = null; ciz(); }, hata));
}
function cizHata(e) {
  const el = document.getElementById(_hedef); if (!el) return;
  el.innerHTML = `<div class="mgz"><div class="mgz-alert danger"><span>Mağaza verisi okunamadı${e?.code === "permission-denied" ? ": Firestore kuralları henüz yayınlanmamış olabilir (security/magaza.rules.snippet)." : "."}</span></div></div>`;
}

// ── Panel ─────────────────────────────────────────────────────────
export async function panelRender(hedefId) {
  _hedef = hedefId;
  stilEkle();
  const el = document.getElementById(hedefId);
  if (!el) return;
  el.innerHTML = `<div class="loading"><div class="spinner"></div><p>Yükleniyor...</p></div>`;
  dinleBaslat();
  if (!el.dataset.mgzBagli) {
    el.dataset.mgzBagli = "1";
    el.addEventListener("click", tikla);
    el.addEventListener("change", degisti);
  }
}

function sayilar() {
  const by = d => _talepler.filter(o => o.durum === d);
  const ay = new Date(); ay.setDate(1); ay.setHours(0, 0, 0, 0);
  const teslimAy = _talepler.filter(o => o.durum === "teslim" && (tarihAl(o.gecmis?.teslim) || 0) >= ay);
  return { talep: by("talep"), onaylandi: by("onaylandi"), hazir: by("hazir"), teslimAy };
}
function ciz() {
  const el = _hedef && document.getElementById(_hedef);
  if (!el || !el.isConnected) return;
  const n = sayilar();
  const sum = ls => ls.reduce((t, o) => t + K.toplamT(o), 0);
  const tile = (k, cls, ikon, ad, ls, alt) => `<button type="button" class="mgz-tile ${cls}" data-mg="filtre" data-k="${k}" aria-pressed="${_sekme === "talepler" && _filtre === k}"><span class="l"><i data-lucide="${ikon}"></i>${ad}</span><span class="n">${ls.length}</span><span class="s">${alt}</span></button>`;
  const tab = (k, ikon, ad) => `<button type="button" class="mgz-tab" role="tab" data-mg="sekme" data-k="${k}" aria-selected="${_sekme === k}"><i data-lucide="${ikon}"></i>${ad}</button>`;
  const govde = _sekme === "urunler" ? urunlerHtml() : _sekme === "ayarlar" ? ayarlarHtml() : taleplerHtml();
  el.innerHTML = `<div class="mgz">
    <div class="mgz-tiles">
      ${tile("talep", "warn", "hourglass", "Yeni talep", n.talep, "tahmini " + TL(sum(n.talep)))}
      ${tile("onaylandi", "info", "package", "Hazırlanacak", n.onaylandi, "onaylanan talepler")}
      ${tile("hazir", "brand", "hand-coins", "Teslim edilecek", n.hazir, "ödeme okulda alınacak")}
      ${tile("kapali", "ok", "circle-check", "Bu ay teslim", n.teslimAy, TL(sum(n.teslimAy)))}
    </div>
    <div class="mgz-tabs" role="tablist">${tab("talepler", "list-checks", "Talepler")}${tab("urunler", "tag", "Ürünler ve stok")}${tab("ayarlar", "settings", "Ayarlar")}
      <a class="mgz-tab" href="${STORE_URL}" target="_blank" rel="noopener" style="margin-left:auto"><i data-lucide="external-link"></i>Veli ekranı</a></div>
    ${govde}</div>`;
  ikonlar();
}

// ── Talepler ─────────────────────────────────────────────────────
function satirOzet(l) {
  if (l.tur === "kiyafet") return esc(l.cocukAd) + (l.sinif ? " (" + esc(l.sinif) + ")" : "") + " · " + K.satirBedenYaz(l) + (l.nakisAd ? " · İsim: " + esc(l.nakisAd) : "") + (l.tip === "paket" && K.paketIcerikYaz(l) ? "<br>Paket içeriği: " + esc(K.paketIcerikYaz(l)) : "");
  return (l.tur === "materyal" ? "Materyal" : "Kitap") + " · " + esc(l.cocukAd);
}
function tedarikGerekli(o) {
  const d = K.stokDegisimi(o, bul, _ayar, -1);
  return Object.keys(d).some(id => { const u = bul(id); if (!u) return true; return Object.keys(d[id]).some(b => K.stokSay(u, b === "_" ? undefined : b) + d[id][b] < 0); });
}
function taleplerHtml() {
  const chip = (k, ad) => `<button type="button" class="mgz-chip" data-mg="filtre" data-k="${k}" aria-pressed="${_filtre === k}">${ad}</button>`;
  const ls = _talepler.filter(o => _filtre === "hepsi" ? true : _filtre === "kapali" ? ["teslim", "iptal", "red"].includes(o.durum) : o.durum === _filtre)
    .sort((a, b) => (tarihAl(b.olusturuldu) || Date.now()) - (tarihAl(a.olusturuldu) || Date.now()));
  const chips = `<div class="mgz-chips">${chip("talep", "Yeni")}${chip("onaylandi", "Hazırlanacak")}${chip("hazir", "Teslim edilecek")}${chip("kapali", "Kapananlar")}${chip("hepsi", "Tümü")}</div>`;
  if (!ls.length) return chips + `<div class="mgz-empty"><i data-lucide="inbox"></i><strong>Bu listede talep yok</strong><span class="mgz-note">Veliler ${STORE_URL.replace("https://", "")} adresinden talep gönderir.</span></div>`;
  return chips + `<div class="mgz-list">${ls.map(talepKart).join("")}</div>`;
}
function talepKart(o) {
  const d = K.DURUM[o.durum] || K.DURUM.talep;
  const acik = _acikKart === o.no;
  const cocuklar = [...new Set((o.satirlar || []).map(l => l.cocukAd + (l.sinif ? " · " + l.sinif : "")))].join(", ");
  const head = `<button type="button" class="mgz-row-head" data-mg="ac" data-no="${esc(o.no)}" aria-expanded="${acik}">
      <div><div class="t">${esc(o.veliAd || o.veliEmail)} <span class="mgz-pill ${d.cls}">${d.kisa}</span>${o.teslim === "canta" ? '<span class="mgz-pill mut">çantaya</span>' : '<span class="mgz-pill mut">danışmadan</span>'}</div>
      <div class="m">${esc(o.no)} · ${trh(o.olusturuldu)} · ${esc(cocuklar)}</div></div>
      <strong style="white-space:nowrap">${TL(K.toplamT(o))}</strong></button>`;
  if (!acik) return `<div class="mgz-row">${head}</div>`;
  const items = (o.satirlar || []).map(l => `<li><span>${l.adet > 1 ? l.adet + " × " : ""}${esc(l.ad)}<br><span class="d">${satirOzet(l)}</span></span><span>${TL(l.birim * l.adet)}</span></li>`).join("");
  let uyari = "";
  if (["talep", "onaylandi"].includes(o.durum) && tedarikGerekli(o)) uyari = `<div class="mgz-alert warn"><span>Bu talepteki bazı ürünler stokta yeterli değil. Hazırlandı dediğinizde stok sıfırın altına inmez; eksik parçayı tedarik etmeniz gerekir.</span></div>`;
  const red = `<button type="button" class="mgz-btn d" data-mg="redSor" data-no="${esc(o.no)}"><i data-lucide="circle-x"></i>Karşılanamadı</button>`;
  const acts = {
    talep: `<button type="button" class="mgz-btn p" data-mg="durum" data-d="onaylandi" data-no="${esc(o.no)}"><i data-lucide="clipboard-check"></i>Onayla</button>${red}`,
    onaylandi: `<button type="button" class="mgz-btn p" data-mg="durum" data-d="hazir" data-no="${esc(o.no)}"><i data-lucide="package"></i>Hazırlandı (veliye haber ver)</button>${red}`,
    hazir: `<button type="button" class="mgz-btn p" data-mg="teslimSor" data-no="${esc(o.no)}"><i data-lucide="hand-coins"></i>Ödeme alındı, teslim edildi</button>${red}`
  }[o.durum] || "";
  const gecmis = K.ADIM.filter(a => o.gecmis?.[a[0]]).map(a => `${a[1]}: ${trh(o.gecmis[a[0]])}`).join(" · ");
  return `<div class="mgz-row">${head}<div class="mgz-row-body">
    <ul class="mgz-items">${items}</ul>
    ${o.not ? `<div class="mgz-alert info"><span><strong>Velinin notu:</strong> ${esc(o.not)}</span></div>` : ""}
    ${o.redNeden ? `<div class="mgz-alert danger"><span><strong>Kapatma nedeni:</strong> ${esc(o.redNeden)}</span></div>` : ""}
    ${uyari}
    <div class="mgz-note">${esc(o.veliEmail)} · ${o.teslim === "canta" ? "Ödemeden sonra çocuğun çantasına konacak" : "Veli danışmadan alacak"}${o.stokDustu ? " · stoktan düşüldü" : ""}</div>
    ${gecmis ? `<div class="mgz-note">${gecmis}</div>` : ""}
    ${["talep", "onaylandi", "hazir"].includes(o.durum) ? `<label class="mgz-lbl">Veliye not (Taleplerim'de görünür)<input class="mgz-in" data-mg-not="${esc(o.no)}" maxlength="300" value="${esc(o.okulNotu || "")}" placeholder="Örneğin: 116 beden perşembe gelecek."></label>` : ""}
    ${acts ? `<div class="mgz-acts">${acts}</div>` : ""}
  </div></div>`;
}

async function durumYap(no, yeni, ek = {}) {
  const { fb, db } = P();
  const o = _talepler.find(x => x.no === no); if (!o) return;
  if (_islem) return; _islem = true;
  try {
    const ref = fb.doc(db, "magazaTalepleri", no);
    const ortak = { durum: yeni, [`gecmis.${yeni === "red" ? "red" : yeni}`]: fb.serverTimestamp(), guncellendi: fb.serverTimestamp(), guncelleyen: kim(), ...ek };
    // Hazırlandı: stoktan düş. Hazırdan sonra karşılanamadı: geri koy. Tek işlemde.
    const stokYon = yeni === "hazir" && !o.stokDustu ? -1 : (yeni === "red" && o.stokDustu ? 1 : 0);
    if (stokYon) {
      await fb.runTransaction(db, async tx => {
        const t = await tx.get(ref);
        if (!t.exists() || t.data().durum !== o.durum) throw new Error("Talep bu arada değişti; sayfayı yenileyin.");
        const degisim = K.stokDegisimi(t.data(), bul, _ayar, stokYon);
        const okunan = {};
        for (const id of Object.keys(degisim)) { const s = await tx.get(fb.doc(db, "magazaUrunleri", id)); if (s.exists()) okunan[id] = { ...s.data(), id }; }
        Object.keys(okunan).forEach(id => tx.update(fb.doc(db, "magazaUrunleri", id), { stok: K.stokUygula(okunan[id], degisim[id]), guncellendi: fb.serverTimestamp() }));
        tx.update(ref, { ...ortak, stokDustu: stokYon < 0 });
      });
    } else {
      await fb.updateDoc(ref, ortak);
    }
    if (yeni === "hazir") veliMail(o, "hazir");
    if (yeni === "red") veliMail({ ...o, ...ek }, "red");
    toast(`${no}: ${K.DURUM[yeni].ad}`);
  } catch (e) {
    console.error(e);
    toast("Kaydedilemedi: " + (e?.code === "permission-denied" ? "yetki yok" : e?.message || e), "error");
  } finally { _islem = false; }
}

// Veliye e-posta (portalın Brevo proxy'si). Hazır ve karşılanamadı durumlarında.
function veliMail(o, tur) {
  const m = P().mail; if (!m || !o.veliEmail) return;
  const tablo = `<ul style="padding-left:18px">${(o.satirlar || []).map(l => `<li>${l.adet > 1 ? l.adet + " × " : ""}${esc(l.ad)} — ${satirOzet(l)}</li>`).join("")}</ul>`;
  const ad = String(o.veliAd || "").split(/\s+/)[0];
  let konu, baslik, govde;
  if (tur === "hazir") {
    konu = `Paketiniz hazır · ${o.no}`; baslik = "Paketiniz hazır";
    govde = `<p>Merhaba ${esc(ad)},</p><p>${esc(o.no)} numaralı talebiniz hazırlandı.</p>${tablo}<p><strong>Tutar:</strong> ${TL(K.toplamT(o))}</p><p>${o.teslim === "canta" ? "Ödemeyi danışmada yaptıktan sonra paket çocuğunuzun çantasına konacak." : "Ödemeyi danışmada yapıp ürünleri teslim alabilirsiniz."}</p>${o.okulNotu ? `<p><strong>Okulun notu:</strong> ${esc(o.okulNotu)}</p>` : ""}`;
  } else {
    konu = `Talebiniz hakkında · ${o.no}`; baslik = "Talebiniz karşılanamadı";
    govde = `<p>Merhaba ${esc(ad)},</p><p>${esc(o.no)} numaralı talebinizi bu kez karşılayamadık${o.redNeden ? ": <strong>" + esc(o.redNeden) + "</strong>" : ""}.</p>${tablo}<p>Ayrıntı için okulumuzu arayabilirsiniz.</p>`;
  }
  govde += `<p style="font-size:12px;color:#64748b">Talebinizin durumunu ${STORE_URL.replace("https://", "")} adresinde Taleplerim bölümünden görebilirsiniz.</p>`;
  m.gonder({ to: o.veliEmail, toName: o.veliAd || "", subject: konu, htmlContent: m.sablon(baslik, govde, "Bir Çiçek Koleji · Okul mağazası") })
    .then(r => { if (!r?.success) toast("Veliye e-posta gönderilemedi; veli durumu Taleplerim'de görür.", "error"); });
}

// ── Popup ─────────────────────────────────────────────────────────
function popup(html) {
  popupKapat();
  const d = document.createElement("div");
  d.className = "mgz mgz-pop"; d.id = "mgzPop";
  d.innerHTML = `<div class="mgz-pop-k" role="dialog" aria-modal="true">${html}</div>`;
  d.addEventListener("click", e => { if (e.target === d) popupKapat(); });
  d.addEventListener("click", tikla);
  d.addEventListener("change", degisti);
  document.body.appendChild(d);
  ikonlar();
}
function popupKapat() { document.getElementById("mgzPop")?.remove(); }

// ── Ürünler ve stok ──────────────────────────────────────────────
function gorsel(u) { return u.foto && /^https:\/\//.test(u.foto) ? `<img src="${esc(u.foto)}" alt="" loading="lazy">` : ill(u.ill, u.renk, u.ad); }
function urunlerHtml() {
  if (!_urunler.length) return `<div class="mgz-empty"><i data-lucide="package-open"></i><strong>Henüz ürün yok</strong>
    <span class="mgz-note">Ekim demosundaki örnek ürünleri (8 kıyafet, 6 materyal, 5 kitap) tek düğmeyle yükleyip fiyat ve stokları sonra düzeltebilirsiniz. Materyal ve kitap bölümleri velilere kapalı başlar.</span>
    <div class="mgz-acts"><button type="button" class="mgz-btn p" data-mg="ornekYukle"><i data-lucide="download"></i>Örnek ürünleri yükle</button><button type="button" class="mgz-btn" data-mg="yeniUrun"><i data-lucide="circle-plus"></i>Yeni ürün</button></div></div>`;
  const bolumler = TUR_SIRA.map(t => {
    const ls = _urunler.filter(u => u.tur === t).sort((a, b) => (Number(a.sira) || 0) - (Number(b.sira) || 0));
    if (!ls.length) return "";
    return `<div class="mgz-card"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><h3>${K.TUR[t].ad} · ${ls.length}</h3>
      <span class="mgz-pill ${_ayar.reyon[t] ? "ok" : "mut"}">${_ayar.reyon[t] ? "Velilere açık" : "Velilere kapalı"}</span></div>
      <div style="display:grid">${ls.map(urunSatir).join("")}</div></div>`;
  }).join("");
  return `<div class="mgz-acts" style="justify-content:space-between;margin-bottom:12px"><span class="mgz-note">Stok kutusuna yazıp başka yere dokunduğunuzda kaydedilir. Kırmızı: okulda yok · sarı: son 1–2.</span>
    <button type="button" class="mgz-btn p" data-mg="yeniUrun"><i data-lucide="circle-plus"></i>Yeni ürün</button></div>${bolumler}`;
}
function urunSatir(u) {
  const st = b => { const n = K.stokSay(u, b); return `<input type="number" min="0" max="9999" inputmode="numeric" class="${n === 0 ? "yok" : n <= 2 ? "az" : ""}" data-mg-stok="${esc(u.id)}|${esc(b || "")}" value="${n}" aria-label="${esc(u.ad)} ${esc(b || "")} stok">`; };
  // Her bedenin altında yaş karşılığı: velinin sitede gördüğüyle aynı etiket
  const stok = K.isK(u) ? K.bedenler(u).map(b => `<label><span class="b">${esc(b)}</span>${st(b)}<span class="y">${esc(b === "Tek" ? "tek beden" : K.bedenEtiket(u, b))}</span></label>`).join("") : `<label>Adet${st()}</label>`;
  return `<div class="mgz-urun" style="border-top:1px solid var(--line);padding-inline:0">
    <div class="mgz-thumb">${gorsel(u)}</div>
    <div style="min-width:0"><div style="font-weight:700;display:flex;gap:6px;flex-wrap:wrap;align-items:center">${esc(u.ad)} ${u.aktif === false ? '<span class="mgz-pill mut">pasif</span>' : ""}${u.onSiparis ? '<span class="mgz-pill info">tedarik edilir</span>' : ""}${u.ornek ? '<span class="mgz-pill warn">örnek</span>' : ""}</div>
      <div class="mgz-note">${TL(u.fiyat)}${u.alt ? " · " + esc(K.TUR[u.tur]?.alt.find(a => a[0] === u.alt)?.[1] || u.alt) : ""}</div>
      <div class="mgz-stok">${stok}</div></div>
    <button type="button" class="mgz-btn" data-mg="duzenle" data-id="${esc(u.id)}" aria-label="${esc(u.ad)} düzenle"><i data-lucide="pencil"></i><span class="lbl">Düzenle</span></button></div>`;
}
function urunFormu(u) {
  const yeni = !u;
  u = u || { tur: "kiyafet", alt: "gunluk", ad: "", fiyat: "", aktif: true, onSiparis: false, nakis: false, bedenler: null, stok: {} };
  const tur = u.tur;
  const f = (k, ad, tip = "text", ek = "") => `<label class="mgz-lbl">${ad}<input class="mgz-in" data-uf="${k}" type="${tip}" value="${esc(u[k] ?? "")}" ${ek}></label>`;
  const t = (k, ad, ph = "") => `<label class="mgz-lbl" style="grid-column:1/-1">${ad}<textarea class="mgz-in" data-uf="${k}" rows="2" placeholder="${esc(ph)}">${esc(Array.isArray(u[k]) ? u[k].join("\n") : (u[k] ?? ""))}</textarea></label>`;
  const c = (k, ad, alt) => `<label class="mgz-sw"><input type="checkbox" data-uf="${k}" ${u[k] === true || (k === "aktif" && u.aktif !== false) ? "checked" : ""}><span><strong>${ad}</strong><small>${alt}</small></span></label>`;
  const altSec = `<label class="mgz-lbl">Alt kategori<select class="mgz-in" data-uf="alt">${K.TUR[tur].alt.map(a => `<option value="${esc(a[0])}" ${u.alt === a[0] ? "selected" : ""}>${a[1]}</option>`).join("")}</select></label>`;
  const turSec = yeni ? `<label class="mgz-lbl">Tür<select class="mgz-in" data-uf="tur" data-mg-tur>${TUR_SIRA.map(x => `<option value="${x}" ${tur === x ? "selected" : ""}>${K.TUR[x].ad}</option>`).join("")}</select></label>` : "";
  const ozel = tur === "kiyafet" ? `
      <label class="mgz-lbl" style="grid-column:1/-1">Bedenler (virgülle; boş bırakırsanız 98, 104, 110, 116, 122)<input class="mgz-in" data-uf="bedenler" value="${esc((Array.isArray(u.bedenler) ? u.bedenler : []).join(", "))}" placeholder="Örnek: S, M  ya da  Tek"></label>
      <label class="mgz-lbl" style="grid-column:1/-1">Bedenlerin yaş karşılığı (velinin gördüğü; yalnız S/M gibi özel bedenlerde gerekir)<input class="mgz-in" data-uf="bedenEtiket" value="${esc(Object.entries(u.bedenEtiket || {}).map(([b, y]) => b + "=" + y).join(", "))}" placeholder="Örnek: S=2–4 yaş, M=4–7 yaş"></label>
      <span class="mgz-note" style="grid-column:1/-1">Standart bedenler: 98 = 2–3 yaş · 104 = 3–4 yaş · 110 = 4–5 yaş · 116 = 5–6 yaş · 122 = 6–7 yaş. Veli sitede ve talepte bu yaşları görür; okul da talebi aynı bedenle hazırlar.</span>
      ${t("bagimsiz", "Kendi giyebilir notu", "Örnek: Bağcıksız lastikli bel")}${t("bakim", "Bakım", "Örnek: 30°C’de ters çevirerek yıkayın")}`
    : tur === "materyal" ? `${f("yas", "Yaş", "text", 'placeholder="3–6 yaş"')}${f("olcu", "Ölçü")}${f("icindekiler", "İçindekiler")}${f("malzeme", "Malzeme")}
      ${t("neIse", "Ne işe yarar?")}${t("sunum", "Evde nasıl sunulur? (her satır bir adım)")}`
      : `${f("yas", "Yaş / okur", "text", 'placeholder="3–6 yaş ya da Veliler için"')}${f("yazar", "Yazar")}${f("yayinevi", "Yayınevi")}${f("sayfa", "Sayfa", "number")}${f("kapak", "Kapak")}${t("neden", "Neden seçtik?")}`;
  popup(`<div style="display:flex;justify-content:space-between;align-items:center"><h2>${yeni ? "Yeni ürün" : esc(u.ad)}</h2><button type="button" class="mgz-btn" data-mg="kapat" aria-label="Kapat"><i data-lucide="x"></i></button></div>
    <div class="mgz-grid2" data-ufid="${esc(u.id || "")}" data-uftur="${tur}">
      ${turSec}${f("ad", "Ürün adı", "text", 'maxlength="80"')}${f("fiyat", "Fiyat (TL)", "number", 'min="0" inputmode="numeric"')}${altSec}
      ${f("sira", "Sıra (küçük olan önce)", "number")}
      ${t("aciklama", "Kısa açıklama")}
      ${ozel}
      <div style="grid-column:1/-1;display:flex;gap:10px;align-items:center;flex-wrap:wrap">
        <div class="mgz-thumb" id="mgzFotoOn">${gorsel(u)}</div>
        <label class="mgz-btn"><i data-lucide="image-plus"></i>${u.foto ? "Fotoğrafı değiştir" : "Fotoğraf ekle"}<input type="file" accept="image/*" data-mg-foto hidden></label>
        ${u.foto ? `<button type="button" class="mgz-btn d" data-mg="fotoSil"><i data-lucide="trash-2"></i>Fotoğrafı kaldır</button>` : ""}
        <input type="hidden" data-uf="foto" value="${esc(u.foto || "")}"><span class="mgz-note" id="mgzFotoDurum">Fotoğraf yoksa çizim gösterilir. Çocuk yüzü olan fotoğraf kullanmayın.</span>
      </div>
      <div style="grid-column:1/-1">${c("aktif", "Velilere göster", "Kapalıysa ürün listede durur ama veliler görmez.")}
        ${c("onSiparis", "Okulda kalmasa da talep alınsın", "Stok 0 olduğunda veli yine talep gönderebilir; okul tedarik eder.")}
        ${tur === "kiyafet" ? c("nakis", "İsim işlenebilir", "Ayarlar’da isim işleme açıksa velilere seçenek olarak görünür.") : ""}
        ${tur === "materyal" ? c("kucukParca", "Küçük parça içerir", "3 yaş altı uyarısı gösterilir.") : ""}
        ${tur === "kitap" ? c("kulup", "Kitap Kulübü kitabı", "Kitap Kulübü etiketiyle gösterilir.") : ""}</div>
    </div>
    <p class="mgz-alert danger" id="mgzUfHata" hidden></p>
    <div class="mgz-acts" style="justify-content:space-between"><span>${yeni ? "" : `<button type="button" class="mgz-btn d" data-mg="urunSil" data-id="${esc(u.id)}"><i data-lucide="trash-2"></i>Ürünü sil</button>`}</span>
      <button type="button" class="mgz-btn p" data-mg="urunKaydet"><i data-lucide="check"></i>Kaydet</button></div>`);
}
function formOku() {
  const kap = document.querySelector("#mgzPop [data-ufid]");
  const v = {};
  document.querySelectorAll("#mgzPop [data-uf]").forEach(i => { v[i.dataset.uf] = i.type === "checkbox" ? i.checked : i.value; });
  return { id: kap.dataset.ufid, tur: v.tur || kap.dataset.uftur, v };
}
async function urunKaydet() {
  const { fb, db } = P();
  const { id, tur, v } = formOku();
  const hata = m => { const h = document.getElementById("mgzUfHata"); h.hidden = false; h.textContent = m; };
  const ad = String(v.ad || "").trim(), fiyat = Math.round(Number(v.fiyat));
  if (!ad) return hata("Ürün adını yazın.");
  if (!(fiyat >= 0) || String(v.fiyat).trim() === "") return hata("Fiyatı yazın.");
  const eski = id ? bul(id) : null;
  const veri = { tur, ad, fiyat, alt: v.alt || K.TUR[tur].alt[0][0], aciklama: String(v.aciklama || "").trim(), aktif: !!v.aktif, onSiparis: !!v.onSiparis,
    sira: Number(v.sira) || (eski?.sira ?? (_urunler.length + 1) * 10), foto: v.foto || null, guncellendi: fb.serverTimestamp(), guncelleyen: kim() };
  if (tur === "kiyafet") {
    const bs = String(v.bedenler || "").split(",").map(x => x.trim()).filter(Boolean).slice(0, 12);
    veri.bedenler = bs.length ? bs : null;
    // "S=2–4 yaş, M=4–7 yaş" → { S: "2–4 yaş", M: "4–7 yaş" } (yalnız listedeki bedenler)
    const et = {};
    String(v.bedenEtiket || "").split(",").forEach(p => { const [bb, ...yy] = p.split("="); const k = String(bb || "").trim(), y = yy.join("=").trim(); if (k && y && bs.includes(k)) et[k] = y.slice(0, 30); });
    veri.bedenEtiket = Object.keys(et).length ? et : null;
    veri.nakis = !!v.nakis; veri.bagimsiz = String(v.bagimsiz || "").trim(); veri.bakim = String(v.bakim || "").trim();
    const eskiStok = eski && typeof eski.stok === "object" ? eski.stok : {};
    veri.stok = {}; K.bedenler(veri).forEach(b => { veri.stok[b] = Number(eskiStok[b]) || 0; });
    if (!eski) veri.ill = "tshirt";
  } else {
    veri.yas = String(v.yas || "").trim();
    veri.stok = eski ? (Number(eski.stok) || 0) : 0;
    if (tur === "materyal") {
      Object.assign(veri, { olcu: v.olcu || "", icindekiler: v.icindekiler || "", malzeme: v.malzeme || "", neIse: String(v.neIse || "").trim(),
        sunum: String(v.sunum || "").split("\n").map(x => x.trim()).filter(Boolean).slice(0, 8), kucukParca: !!v.kucukParca });
      if (!eski) veri.ill = "box";
    } else {
      Object.assign(veri, { yazar: v.yazar || "", yayinevi: v.yayinevi || "", sayfa: Number(v.sayfa) || null, kapak: v.kapak || "", neden: String(v.neden || "").trim(), kulup: !!v.kulup });
      if (!eski) { veri.ill = "book"; veri.renk = 1 + (_urunler.length % 5); }
    }
  }
  if (eski?.ornek && (eski.fiyat !== fiyat || eski.ad !== ad)) veri.ornek = false;
  try {
    if (id) await fb.updateDoc(fb.doc(db, "magazaUrunleri", id), veri);
    else await fb.addDoc(fb.collection(db, "magazaUrunleri"), { ...veri, olusturuldu: fb.serverTimestamp() });
    popupKapat(); toast(ad + " kaydedildi");
  } catch (e) { console.error(e); hata("Kaydedilemedi: " + (e?.code === "permission-denied" ? "yetki yok" : e?.message)); }
}
async function stokKaydet(inp) {
  const { fb, db } = P();
  const [id, b] = inp.dataset.mgStok.split("|");
  const u = bul(id); if (!u) return;
  const n = Math.max(0, Math.min(9999, parseInt(inp.value, 10) || 0));
  const alan = K.isK(u) ? { [`stok.${b}`]: n } : { stok: n };
  try { await fb.updateDoc(fb.doc(db, "magazaUrunleri", id), { ...alan, guncellendi: fb.serverTimestamp(), guncelleyen: kim() }); toast(`${u.ad}${b ? " " + b : ""}: stok ${n}`); }
  catch (e) { console.error(e); toast("Stok kaydedilemedi", "error"); }
}
async function ornekYukle() {
  const { fb, db } = P();
  if (_urunler.length) return;
  if (!confirm("Demodaki 19 örnek ürün ve örnek ayarlar yüklensin mi? Fiyat ve stoklar örnektir; sonra düzeltirsiniz.")) return;
  try {
    const { ORNEK_URUNLER, ORNEK_AYAR } = await import("../magaza-sitesi/ornek-urunler.mjs?v=1");
    const batch = fb.writeBatch(db);
    ORNEK_URUNLER.forEach(u => { const { id, ...veri } = u; batch.set(fb.doc(db, "magazaUrunleri", id), { ...veri, olusturuldu: fb.serverTimestamp(), guncelleyen: kim() }); });
    if (!_ayarHam) batch.set(fb.doc(db, "magazaAyar", "genel"), { ...ORNEK_AYAR, guncellendi: fb.serverTimestamp(), guncelleyen: kim() });
    await batch.commit();
    toast("Örnek ürünler yüklendi");
  } catch (e) { console.error(e); toast("Yüklenemedi: " + (e?.code === "permission-denied" ? "Firestore kuralları yayınlanmamış olabilir" : e?.message), "error"); }
}

// ── Ayarlar ──────────────────────────────────────────────────────
function ayarlarHtml() {
  const a = _ayar;
  const sw = (k, ad, alt, acik) => `<label class="mgz-sw"><input type="checkbox" data-mg-ayar="${k}" ${acik ? "checked" : ""}><span><strong>${ad}</strong><small>${alt}</small></span></label>`;
  const p = paketTaslak();
  const kiyafetler = _urunler.filter(u => u.tur === "kiyafet").sort((x, y) => (Number(x.sira) || 0) - (Number(y.sira) || 0));
  // Yalnız pakette olan ürünler listelenir; adını okul belirler (boşsa ürünün kendi adı)
  const parcaSatir = p.parcalar.map((pp, i) => {
    const u = bul(pp.id);
    return `<div class="mgz-parca">
      <div class="mgz-parca-ad"><strong>${esc(u ? u.ad : "Silinmiş ürün")}</strong>${u ? `<span class="mgz-note">${TL(u.fiyat)} · ürün</span>` : '<span class="mgz-note" style="color:#991B1B">Ürün bulunamadı; paketten çıkarın</span>'}</div>
      <label class="mgz-lbl">Pakette görünen ad<input class="mgz-in" maxlength="60" data-mg-parca-ad="${i}" value="${esc(pp.ad || "")}" placeholder="${esc(u ? u.ad : "")}"></label>
      <label class="mgz-lbl">Adet<input class="mgz-in" type="number" min="1" max="5" inputmode="numeric" data-mg-parca-adet="${i}" value="${pp.adet}"></label>
      <button type="button" class="mgz-btn d" data-mg="parcaSil" data-i="${i}" aria-label="${esc((pp.ad || (u && u.ad) || "Parça"))} paketten çıkar"><i data-lucide="x"></i></button></div>`;
  }).join("");
  const eklenebilir = kiyafetler.filter(u => !p.parcalar.some(pp => pp.id === u.id));
  const ekle = eklenebilir.length ? `<div class="mgz-acts" style="align-items:flex-end"><label class="mgz-lbl" style="flex:1;min-width:180px">Pakete ürün ekle<select class="mgz-in" id="mgzParcaSec">${eklenebilir.map(u => `<option value="${esc(u.id)}">${esc(u.ad)}</option>`).join("")}</select></label>
      <button type="button" class="mgz-btn" data-mg="parcaEkle"><i data-lucide="plus"></i>Ekle</button></div>` : (kiyafetler.length ? "" : '<span class="mgz-note">Önce kıyafet ekleyin.</span>');
  const liste = p.parcalar.reduce((t, pp) => { const u = bul(pp.id); return t + (u ? (Number(u.fiyat) || 0) * pp.adet : 0); }, 0);
  return `<div class="mgz-card"><h3>Velilere açık bölümler</h3>
      ${TUR_SIRA.map(t => sw("reyon." + t, K.TUR[t].ad, t === "kiyafet" ? "Okul kıyafetleri." : "Kapalıyken ürünler silinmez; Ürünler sekmesinde hazır bekler.", a.reyon[t])).join("")}</div>
    <div class="mgz-card"><h3>Talep alma</h3>
      ${sw("talep", "Veliler siteden talep gönderebilsin", "Kapatılırsa veliler yalnızca ürünleri, bedenleri ve fiyatları görür; almak için danışmaya uğrar ya da okulu arar.", a.talep)}
      ${sw("nakis", "İsim işleme", "Açılınca “isim işlenebilir” ürünlerde seçenek ve ücreti velilere görünür.", a.nakis)}
      <div class="mgz-grid2"><label class="mgz-lbl">İsim işleme ücreti (TL)<input class="mgz-in" type="number" min="0" data-mg-ayarDeger="nakisUcret" value="${a.nakisUcret}"></label>
        <label class="mgz-lbl">Okul telefonu (sitede görünür)<input class="mgz-in" data-mg-ayarDeger="telefon" value="${esc(a.telefon)}"></label></div>
      <label class="mgz-lbl">Sitenin üstündeki duyuru (boşsa standart metin)<textarea class="mgz-in" rows="2" maxlength="300" data-mg-ayarDeger="duyuru">${esc(a.duyuru)}</textarea></label></div>
    <div class="mgz-card"><h3>Paket</h3><span class="mgz-note">Pakete yalnız eklediğiniz ürünler girer. Her parçanın velilere görünen adını siz belirleyebilirsiniz; boş bırakırsanız ürünün adı yazar. Hiç parça yoksa paket velilere gösterilmez.</span>
      <div class="mgz-grid2"><label class="mgz-lbl">Paket adı<input class="mgz-in" data-mg-paket="ad" value="${esc(p.ad)}"></label>
        <label class="mgz-lbl">Paket fiyatı (TL)<input class="mgz-in" type="number" min="0" data-mg-paket="fiyat" value="${esc(p.fiyat)}"></label></div>
      <label class="mgz-lbl">Açıklama<textarea class="mgz-in" rows="2" data-mg-paket="aciklama">${esc(p.aciklama || "")}</textarea></label>
      <div class="mgz-parcalar">${parcaSatir || '<span class="mgz-note">Pakette henüz ürün yok.</span>'}</div>
      ${ekle}
      ${p.parcalar.length ? `<span class="mgz-note">Parçaların ayrı ayrı toplamı ${TL(liste)}${Number(p.fiyat) > 0 && liste > Number(p.fiyat) ? " · velilere " + TL(liste - Number(p.fiyat)) + " avantaj olarak görünür" : ""}.</span>` : ""}
      <div class="mgz-acts"><button type="button" class="mgz-btn p" data-mg="paketKaydet"><i data-lucide="check"></i>Paketi kaydet</button><span class="mgz-note" id="mgzPaketNot" style="align-self:center"${_paketDegisti ? "" : " hidden"}>Kaydedilmemiş değişiklik var</span></div></div>`;
}
async function ayarYaz(alanlar, mesaj) {
  const { fb, db } = P();
  try { await fb.setDoc(fb.doc(db, "magazaAyar", "genel"), { ...alanlar, guncellendi: fb.serverTimestamp(), guncelleyen: kim() }, { merge: true }); if (mesaj) toast(mesaj); }
  catch (e) { console.error(e); toast("Ayar kaydedilemedi", "error"); }
}
// Paket düzenleme taslağı: kaydedilene kadar ekranda tutulur (canlı veri değişse de kaybolmaz)
let _paketTaslak = null, _paketDegisti = false;
function paketTaslak() {
  if (!_paketTaslak) {
    const p = _ayar.paket || { ad: "Yeni kayıt paketi", fiyat: "", aciklama: "", parcalar: [] };
    _paketTaslak = { ad: p.ad || "", fiyat: p.fiyat ?? "", aciklama: p.aciklama || "",
      parcalar: (p.parcalar || []).filter(x => x && Number(x.adet) > 0).map(x => ({ id: x.id, adet: Number(x.adet) || 1, ad: x.ad || "" })) };
  }
  return _paketTaslak;
}
function paketKaydet() {
  const p = paketTaslak();
  const parcalar = p.parcalar.filter(x => bul(x.id) && x.adet > 0)
    .map(x => { const o = { id: x.id, adet: Math.max(1, Math.min(5, Math.floor(Number(x.adet) || 1))) }; const ad = String(x.ad || "").trim().slice(0, 60); if (ad) o.ad = ad; return o; });
  const fiyat = Math.round(Number(p.fiyat) || 0);
  if (parcalar.length && !fiyat) { toast("Paket fiyatını yazın", "error"); return; }
  ayarYaz({ paket: parcalar.length ? { ad: String(p.ad).trim() || "Paket", fiyat, aciklama: String(p.aciklama).trim(), parcalar } : null }, parcalar.length ? "Paket kaydedildi" : "Paket kaldırıldı")
    .then(() => { _paketTaslak = null; _paketDegisti = false; ciz(); });
}

// ── Olaylar ──────────────────────────────────────────────────────
function tikla(e) {
  const t = e.target.closest("[data-mg]"); if (!t) return;
  const k = t.dataset.mg;
  if (k === "sekme") { _sekme = t.dataset.k; ciz(); return; }
  if (k === "filtre") { _sekme = "talepler"; _filtre = t.dataset.k; _acikKart = null; ciz(); return; }
  if (k === "ac") { _acikKart = _acikKart === t.dataset.no ? null : t.dataset.no; ciz(); return; }
  if (k === "durum") { durumYap(t.dataset.no, t.dataset.d); return; }
  if (k === "teslimSor") {
    const o = _talepler.find(x => x.no === t.dataset.no); if (!o) return;
    popup(`<h2>Teslim edildi mi?</h2><p>${esc(o.veliAd || o.veliEmail)} · ${esc(o.no)}</p><p>Danışmada <strong>${TL(K.toplamT(o))}</strong> ödeme alındı ve ${o.teslim === "canta" ? "paket çocuğun çantasına kondu" : "ürünler veliye teslim edildi"} mi?</p>
      <p class="mgz-note">Ödemeyi Muhasebe’ye ayrıca işlemeyi unutmayın; bu ekran tahsilat kaydı tutmaz.</p>
      <div class="mgz-acts"><button type="button" class="mgz-btn p" data-mg="teslimEvet" data-no="${esc(o.no)}"><i data-lucide="check"></i>Evet, tamamlandı</button><button type="button" class="mgz-btn" data-mg="kapat">Vazgeç</button></div>`);
    return;
  }
  if (k === "teslimEvet") { popupKapat(); durumYap(t.dataset.no, "teslim"); return; }
  if (k === "redSor") {
    const o = _talepler.find(x => x.no === t.dataset.no); if (!o) return;
    popup(`<h2>Talep karşılanamadı</h2><p>${esc(o.veliAd || o.veliEmail)} · ${esc(o.no)}. Veliye nedeniyle birlikte e-posta gider.${o.stokDustu ? " Bu talep için düşülen stok geri konur." : ""}</p>
      <label class="mgz-lbl">Neden<select class="mgz-in" id="mgzRedNeden">${K.RED_NEDEN.map(r => `<option>${esc(r)}</option>`).join("")}<option value="">Başka (aşağıya yazın)</option></select></label>
      <label class="mgz-lbl">Açıklama (isteğe bağlı)<input class="mgz-in" id="mgzRedEk" maxlength="200"></label>
      <div class="mgz-acts"><button type="button" class="mgz-btn d" data-mg="redEvet" data-no="${esc(o.no)}">Talebi kapat</button><button type="button" class="mgz-btn" data-mg="kapat">Vazgeç</button></div>`);
    return;
  }
  if (k === "redEvet") {
    const neden = [document.getElementById("mgzRedNeden")?.value, document.getElementById("mgzRedEk")?.value].map(x => String(x || "").trim()).filter(Boolean).join(" — ");
    popupKapat(); durumYap(t.dataset.no, "red", { redNeden: neden.slice(0, 300) || "Belirtilmedi" }); return;
  }
  if (k === "kapat") { popupKapat(); return; }
  if (k === "yeniUrun") { urunFormu(null); return; }
  if (k === "duzenle") { urunFormu(bul(t.dataset.id)); return; }
  if (k === "urunKaydet") { urunKaydet(); return; }
  if (k === "urunSil") {
    const u = bul(t.dataset.id); if (!u) return;
    const bekleyen = _talepler.some(o => ["talep", "onaylandi", "hazir"].includes(o.durum) && (o.satirlar || []).some(l => l.id === u.id));
    if (bekleyen) { toast("Bu ürün açık bir talepte; silmek yerine “Velilere göster”i kapatın.", "error"); return; }
    if (!confirm(u.ad + " silinsin mi? Bu geri alınamaz. Yalnızca gizlemek için “Velilere göster”i kapatabilirsiniz.")) return;
    const { fb, db } = P();
    fb.deleteDoc(fb.doc(db, "magazaUrunleri", u.id)).then(() => { popupKapat(); toast(u.ad + " silindi"); }).catch(err => toast("Silinemedi: " + (err?.code || err?.message), "error"));
    return;
  }
  if (k === "fotoSil") { const h = document.querySelector('#mgzPop [data-uf="foto"]'); if (h) h.value = ""; document.getElementById("mgzFotoOn").innerHTML = ill("box"); t.remove(); return; }
  if (k === "ornekYukle") { ornekYukle(); return; }
  if (k === "paketKaydet") { paketKaydet(); return; }
  if (k === "parcaEkle") { const id = document.getElementById("mgzParcaSec")?.value; if (id) { paketTaslak().parcalar.push({ id, adet: 1, ad: "" }); _paketDegisti = true; ciz(); } return; }
  if (k === "parcaSil") { paketTaslak().parcalar.splice(Number(t.dataset.i), 1); _paketDegisti = true; ciz(); return; }
}
function degisti(e) {
  const t = e.target;
  if (t.dataset.mgStok) { stokKaydet(t); return; }
  if (t.dataset.mgNot !== undefined && t.dataset.mgNot) {
    const { fb, db } = P();
    fb.updateDoc(fb.doc(db, "magazaTalepleri", t.dataset.mgNot), { okulNotu: String(t.value || "").trim().slice(0, 300), guncellendi: fb.serverTimestamp(), guncelleyen: kim() })
      .then(() => toast("Veliye not kaydedildi")).catch(() => toast("Not kaydedilemedi", "error"));
    return;
  }
  if (t.dataset.mgAyar) {
    const k = t.dataset.mgAyar;
    if (k.startsWith("reyon.")) { const tur = k.slice(6); ayarYaz({ reyon: { ..._ayar.reyon, [tur]: t.checked } }, K.TUR[tur].ad + (t.checked ? " velilere açıldı" : " velilere kapatıldı")); }
    else ayarYaz({ [k]: t.checked }, "Kaydedildi");
    return;
  }
  if (t.dataset.mgParcaAd !== undefined || t.dataset.mgParcaAdet !== undefined || t.dataset.mgPaket) {
    const p = paketTaslak();
    if (t.dataset.mgPaket) p[t.dataset.mgPaket] = t.value;
    else if (t.dataset.mgParcaAd !== undefined) p.parcalar[Number(t.dataset.mgParcaAd)].ad = t.value;
    else p.parcalar[Number(t.dataset.mgParcaAdet)].adet = Math.max(1, Math.min(5, parseInt(t.value, 10) || 1));
    _paketDegisti = true; const n = document.getElementById("mgzPaketNot"); if (n) n.hidden = false; // yeniden çizmeden: hemen ardından gelen Kaydet tıklaması kaybolmasın
    return;
  }
  if (t.dataset.mgAyarDeger) {
    const k = t.dataset.mgAyarDeger;
    const v = k === "nakisUcret" ? Math.max(0, Math.round(Number(t.value) || 0)) : String(t.value || "").trim().slice(0, 300);
    ayarYaz({ [k]: v }, "Kaydedildi"); return;
  }
  if (t.matches("[data-mg-tur]")) {
    // Türe göre formu yeniden kur; yazılan ad/fiyat/açıklama korunur
    const { v } = formOku();
    urunFormuYeni({ tur: t.value, alt: K.TUR[t.value].alt[0][0], ad: v.ad, fiyat: v.fiyat, aciklama: v.aciklama, aktif: true });
    return;
  }
  if (t.matches("[data-mg-foto]") && t.files && t.files[0]) { fotoYukle(t.files[0]); }
}
function urunFormuYeni(u) {
  // urunFormu(null) türü kiyafet varsayar; seçilen türle taslak açmak için geçici nesne
  const gecici = { ...u, id: "" };
  urunFormu(gecici);
  const kap = document.querySelector("#mgzPop [data-ufid]");
  if (kap) { kap.dataset.ufid = ""; kap.dataset.uftur = u.tur; }
  const baslik = document.querySelector("#mgzPop h2"); if (baslik) baslik.textContent = "Yeni ürün";
  const sil = document.querySelector('#mgzPop [data-mg="urunSil"]'); if (sil) sil.remove();
}
async function fotoYukle(dosya) {
  const durum = document.getElementById("mgzFotoDurum");
  if (durum) durum.textContent = "Yükleniyor…";
  try {
    const ay = new Date().toISOString().slice(0, 7);
    const r = await P().medya.yukle(dosya, `magaza/${ay}`, true);
    const h = document.querySelector('#mgzPop [data-uf="foto"]'); if (h) h.value = r.url;
    document.getElementById("mgzFotoOn").innerHTML = `<img src="${esc(r.url)}" alt="">`;
    if (durum) durum.textContent = "Fotoğraf yüklendi; Kaydet’e basın.";
  } catch (e) { if (durum) durum.textContent = "Yüklenemedi: " + (e?.message || e); }
}

// ── Sol menü rozeti ve yeni talep bildirimi ──────────────────────
let _rozetDinle = null, _ilkRozet = true, _bilinen = new Set(), _rozetUid = "";
export function rozetBaslat() {
  const uid = P().auth.currentUser?.uid || "";
  if (_rozetDinle && _rozetUid === uid) return;
  rozetDurdur(); _rozetUid = uid;
  const { fb, db } = P();
  try {
    _rozetDinle = fb.onSnapshot(fb.query(fb.collection(db, "magazaTalepleri"), fb.where("durum", "==", "talep")), qs => {
      const n = qs.size;
      const r = document.getElementById("magazaMenuRozet");
      if (r) { r.textContent = String(n); r.style.display = n ? "" : "none"; }
      const yeniler = qs.docs.filter(d => !_bilinen.has(d.id));
      qs.docs.forEach(d => _bilinen.add(d.id));
      if (!_ilkRozet && yeniler.length) {
        const o = yeniler[0].data();
        toast(`Yeni mağaza talebi: ${o.veliAd || o.veliEmail || ""} · ${K.toplamT(o).toLocaleString("tr-TR")} TL`);
      }
      _ilkRozet = false;
    }, e => console.warn("Mağaza rozeti:", e?.code || e?.message));
  } catch (e) { console.warn("Mağaza rozeti başlatılamadı", e); }
}
export function rozetDurdur() { if (_rozetDinle) { _rozetDinle(); _rozetDinle = null; _ilkRozet = true; _bilinen = new Set(); } }

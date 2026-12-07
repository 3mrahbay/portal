const paraBicimi = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });
const donemBicimi = new Intl.DateTimeFormat("tr-TR", { month: "long", year: "numeric", timeZone: "Europe/Istanbul" });
const esc = deger => String(deger ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));
const anahtar = deger => String(deger ?? "").trim().toLowerCase();
const ad = p => p.adSoyad || [p.ad, p.soyad].filter(Boolean).join(" ") || p.email;
const gecerliDonem = ay => /^\d{4}-(0[1-9]|1[0-2])$/.test(ay);

function tutar(deger) {
  return (typeof deger === "number" || (typeof deger === "string" && deger.trim())) &&
    Number.isFinite(Number(deger)) ? Number(deger) : null;
}

export function bordroNet(b) {
  return tutar(b?.net) ?? tutar(b?.hakEdisNet);
}

export function bordroPara(deger) {
  const sayi = tutar(deger);
  return sayi === null ? "—" : paraBicimi.format(sayi);
}

export function bordroKalemleri(b) {
  return [
    ["Referans net maaş", b.netMaas],
    ["Fazla mesai ücreti", b.fazlaMesaiTutar],
    ["Maaş kesintisi", b.maasKesinti],
    ["SGK işçi payı", b.sgkIsci],
    ["Gelir vergisi", b.gelirVergisi],
    ["Damga vergisi", b.damga],
    ["Brüt", b.brut ?? b.brutMaas],
    ["İşveren SGK payı", b.sgkIsveren],
    ["İşveren toplam maliyeti", b.isverenToplam]
  ].filter(([, tutar]) => bordroPara(tutar) !== "—");
}

function bordroDurum(b, adet) {
  if (adet > 1) return ["Çift kayıt", "uyari"];
  if (!b) return ["Bordro yok", "yok"];
  const odendi = b.durum === "odendi" || b.odendi === true;
  if (bordroNet(b) === null) return [odendi ? "Ödendi · net eksik" : "Net tutar eksik", "uyari"];
  if (odendi) return ["Ödendi", "odendi"];
  return ["Ödeme bekliyor", "bekliyor"];
}

function onizlemeHtml(referans) {
  const alan = (etiket, ad, deger = "") => `<label>${etiket}<input name="${ad}" type="number" min="0" max="100000000" step="0.01" value="${esc(deger)}"></label>`;
  return `<details class="pb-senaryo">
    <summary>Ödeme senaryosunu hesapla</summary>
    <p>Onaylı tutarlarla ödeme farkını hesaplayın. Girişler yalnızca bu önizlemede kullanılır.</p>
    <form class="pb-form">
      ${alan("Referans net ödeme", "referans", referans ?? "")}
      ${alan("Onaylı fazla mesai tutarı", "mesai")}
      ${alan("Diğer ek ödeme", "ek")}
      ${alan("Avans mahsubu", "avans")}
      ${alan("Diğer kesinti", "kesinti")}
      <div class="pb-sonuc"><span>Senaryo sonucu</span><output aria-live="polite">—</output></div>
    </form>
  </details>`;
}

function detayHtml(s, ay, yazabilir) {
  const { b, p, adet, durum } = s;
  const net = bordroNet(b);
  const odemeAcik = yazabilir && durum[1] === "bekliyor" &&
    b.id === `${anahtar(p.email)}_${ay}` && b.durum === "hazir";
  const kalemler = b ? bordroKalemleri(b) : [];
  return `<aside class="pb-panel">
    <header><h3>${esc(ad(p))}</h3><span class="pb-etiket pb-${durum[1]}">${durum[0]}</span></header>
    ${b ? `<div class="pb-net"><span>Dönemin kayıtlı neti</span><strong>${bordroPara(net)}</strong>
      <small>${b.elle === true ? "Mali müşavir girişi" : b.elle === false ? "ZEKY tahmini" : "ZEKY bordro kaydı"}</small></div>
      ${kalemler.length ? `<dl class="pb-kalemler">${kalemler.map(([etiket, deger]) => `<div><dt>${etiket}</dt><dd>${bordroPara(deger)}</dd></div>`).join("")}</dl>` : ""}
      ${net === null ? '<p>Bu kayıtta dönem neti ayrı girilmemiş.</p>' : ""}
      ${odemeAcik ? '<button type="button" class="pb-odeme" data-pb-odendi>Ödendi olarak işaretle</button>' : ""}`
    : `<p>${adet > 1 ? "Aynı kişi ve dönem için birden fazla bordro bulundu. Önce kayıtları uzlaştırın." : "Bu dönem ZEKY'de bordro kaydı bulunamadı."}</p>`}
    ${onizlemeHtml(tutar(b?.netMaas))}
  </aside>`;
}

export async function panelRender(kapId, personeller, ay, { ayDegis, odendi, topluBordro, aktifMi = () => true } = {}) {
  const kap = document.getElementById(kapId);
  const arac = document.getElementById("ozlukAraclar");
  if (!kap || !arac || !aktifMi()) return;
  const api = window.PortalAPI;
  if (!api?.state?.isAdmin && !["kurucu_mudur", "mudur", "muhasebe"].includes(api?.state?.rol)) {
    kap.textContent = "Bu alan için yetkiniz yok.";
    return;
  }
  if (!gecerliDonem(ay)) {
    kap.textContent = "Geçerli bir dönem seçin.";
    return;
  }
  stilEkle();
  arac.innerHTML = `<label class="pb-donem">Bordro dönemi <input type="month" value="${ay}"></label>
    ${topluBordro ? '<button type="button" class="btn-mini" data-pb-toplu><i data-lucide="upload"></i> Bordro PDF’lerini ekle</button>' : ""}`;
  arac.querySelector("[data-pb-toplu]")?.addEventListener("click", event => topluBordro(event.currentTarget));
  const donem = arac.querySelector("input");
  donem.addEventListener("change", () => {
    if (gecerliDonem(donem.value)) ayDegis?.(donem.value);
    else donem.value = ay;
  });
  kap.innerHTML = '<p class="pb-bos" role="status">Dönemin bordroları yükleniyor…</p>';
  const ekranda = () => donem.isConnected && donem.value === ay && aktifMi();
  const { fb, db } = api;
  let kayitlar;
  try {
    const snap = await fb.getDocs(fb.query(fb.collection(db, "bordrolar"), fb.where("donem", "==", ay)));
    kayitlar = snap.docs.map(d => ({ ...d.data(), id: d.id }));
  } catch {
    if (ekranda()) kap.innerHTML = '<p class="pb-bos" role="alert">Bordrolar yüklenemedi. Dönemi yeniden açın.</p>';
    return;
  }
  if (!ekranda()) return;
  const gruplar = new Map();
  kayitlar.forEach(b => {
    const email = anahtar(b.personelEmail);
    if (!email) return;
    if (!gruplar.has(email)) gruplar.set(email, []);
    gruplar.get(email).push(b);
  });
  const kisiler = new Map(personeller.filter(p => p.email).map(p => [anahtar(p.email), p]));
  for (const email of gruplar.keys()) {
    if (!kisiler.has(email)) kisiler.set(email, { email });
  }
  const satirlar = [...kisiler].map(([email, p]) => {
    const l = gruplar.get(email) || [];
    const b = l.length === 1 ? l[0] : null;
    return { p, email, b, adet: l.length, durum: bordroDurum(b, l.length) };
  });
  const toplamaGiren = satirlar.filter(s => bordroNet(s.b) !== null);
  const odendiToplam = toplamaGiren.filter(s => s.durum[1] === "odendi").reduce((t, s) => t + bordroNet(s.b), 0);
  const bekleyenToplam = toplamaGiren.filter(s => s.durum[1] !== "odendi").reduce((t, s) => t + bordroNet(s.b), 0);
  const incele = satirlar.filter(s => s.durum[1] === "uyari").length;
  const kartlar = [["Kayıtlı net", bordroPara(odendiToplam + bekleyenToplam)], ["Ödendi", bordroPara(odendiToplam)],
    ["Ödeme bekliyor", bordroPara(bekleyenToplam)], ["Kontrol gereken", incele]];
  kap.innerHTML = `<section class="pb-rapor">
    <header class="pb-bas"><div><h2>Bordro ve ödeme dökümü</h2><p>${esc(donemBicimi.format(new Date(ay + "-01T12:00:00Z")))} · ${satirlar.length} personel</p></div></header>
    <div class="pb-kartlar">${kartlar.map(([etiket, deger]) => `<div><span>${etiket}</span><strong>${deger}</strong></div>`).join("")}</div>
    ${incele ? "<p class='pb-uyari-metni'>Çift kayıtlar ve net tutarı eksik bordrolar dönem toplamına alınmadı.</p>" : ""}
    <div class="pb-yerlesim">
      <div class="pb-liste"><label>Personel ara <input type="search" placeholder="Ad veya görev" autocomplete="off"></label>
        <div data-pb-list></div></div><div data-pb-detail></div>
    </div>
  </section>`;
  const liste = kap.querySelector("[data-pb-list]");
  const detay = kap.querySelector("[data-pb-detail]");
  let secim = satirlar.find(s => s.b)?.email ?? satirlar[0]?.email;
  const ciz = (ara = "") => {
    const filtre = satirlar.filter(({ p }) => `${ad(p)} ${p.unvan || p.rol || ""}`.toLocaleLowerCase("tr").includes(ara));
    if (!filtre.some(s => s.email === secim)) secim = filtre[0]?.email;
    liste.innerHTML = filtre.map(s => `<button class="pb-kisi" type="button" data-pb-kisi="${esc(s.email)}" aria-pressed="${s.email === secim}"><strong>${esc(ad(s.p))}</strong><span class="pb-etiket pb-${s.durum[1]}">${s.durum[0]}</span></button>`).join("") ||
      '<p class="pb-bos">Personel bulunamadı.</p>';
    const s = filtre.find(s => s.email === secim);
    detay.innerHTML = s ? detayHtml(s, ay, typeof odendi === "function") : "";
    detay.querySelector("[data-pb-odendi]")?.addEventListener("click", () => odendi(s.email, ay));
    detay.querySelector("form")?.addEventListener("submit", e => e.preventDefault());
    detay.querySelector("form")?.addEventListener("input", e => {
      const f = e.currentTarget;
      const sonuc = f.querySelector("output");
      const deger = k => Math.round((f.elements[k].valueAsNumber || 0) * 100);
      if (!f.checkValidity() || !f.elements.referans.value) {
        sonuc.textContent = "—";
        return;
      }
      const toplam = deger("referans") + deger("mesai") + deger("ek") - deger("avans") - deger("kesinti");
      sonuc.textContent = toplam < 0 ? "Kesinti, ödemeyi aşıyor" : bordroPara(toplam / 100);
    });
  };
  const arama = kap.querySelector('input[type="search"]');
  const ara = () => arama.value.trim().toLocaleLowerCase("tr");
  arama.addEventListener("input", () => ciz(ara()));
  liste.addEventListener("click", e => {
    const b = e.target.closest("[data-pb-kisi]");
    if (!b) return;
    secim = b.dataset.pbKisi;
    ciz(ara());
    [...liste.querySelectorAll("[data-pb-kisi]")].find(el => el.dataset.pbKisi === secim)?.focus();
  });
  ciz();
}

function stilEkle() {
  if (document.getElementById("personelBordroStil")) return;
  const s = document.createElement("style");
  s.id = "personelBordroStil";
  s.textContent = `
  .pb-rapor{color:#203a31;max-width:1440px;margin:auto}.pb-rapor *,.pb-donem *{box-sizing:border-box}
  .pb-bas{padding:18px 0}.pb-bas h2{font-size:24px;margin:0}.pb-bas p,.pb-panel p{margin:5px 0;color:#4e6559;font-size:13px;line-height:1.5}
  .pb-kartlar{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:16px}
  .pb-kartlar>div,.pb-liste,.pb-panel{padding:15px;border-radius:14px;border:1px solid #d9e6de;background:#fff;min-width:0}
  .pb-kartlar>div{background:#f1f7f3}.pb-kartlar span,.pb-net span{display:block;font-size:12px;color:#4e6559}
  .pb-kartlar strong,.pb-net strong{display:block;margin-top:5px;font-size:clamp(16px,2.1vw,24px);font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
  .pb-yerlesim{display:grid;grid-template-columns:minmax(200px,1fr) minmax(0,1.65fr);gap:14px;align-items:start}
  .pb-liste label,.pb-form label,.pb-donem{display:grid;gap:5px;font-size:12px;font-weight:700}
  .pb-donem{display:flex;align-items:center;gap:8px}
  .pb-rapor input,.pb-donem input{min-height:40px;min-width:0;width:100%;padding:8px 10px;border:1px solid #c4d7cb;border-radius:8px;background:white;color:#243b31;font:inherit}
  .pb-kisi{display:flex;gap:8px;flex-wrap:wrap;justify-content:space-between;text-align:left;align-items:center;width:100%;border:0;border-radius:8px;padding:10px 7px;margin-top:4px;background:white;color:inherit;font:inherit;font-size:13px;cursor:pointer}
  .pb-kisi:hover,.pb-kisi[aria-pressed="true"]{background:#eaf4ed}.pb-etiket{display:inline-block;border-radius:50px;padding:4px 8px;background:#edf1f4;color:#455963;font-size:11px;font-weight:700}
  .pb-uyari,.pb-bekliyor{background:#fff1d7;color:#754b13}.pb-odendi{background:#def3e5;color:#225c3b}
  .pb-uyari-metni{padding:10px 12px;border-radius:8px;background:#fff1d7;color:#754b13;font-size:13px}
  .pb-panel header{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}.pb-panel h3{margin:0;font-size:16px}
  .pb-net{margin:12px 0;padding:11px 13px;background:#173d32;color:#fff;border-radius:10px}.pb-net span,.pb-net small{color:#e6f2e9}
  .pb-kalemler{margin:10px 0}.pb-kalemler>div{display:flex;justify-content:space-between;gap:10px;padding:7px 0;border-bottom:1px solid #edf2ee;font-size:13px}.pb-kalemler dd{margin:0;font-weight:700;text-align:right}
  .pb-senaryo{margin-top:13px;padding-top:12px;border-top:1px solid #d9e6de}.pb-senaryo summary{cursor:pointer;font-size:13px;font-weight:750}
  .pb-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,135px),1fr));gap:10px;margin-top:10px}
  .pb-sonuc{display:grid;align-content:center;padding:8px 10px;background:#edf5f0;border-radius:8px;font-size:12px}.pb-sonuc output{font-size:16px;font-weight:800}
  .pb-bos{padding:20px;color:#4e6559}.pb-odeme{border:0;border-radius:8px;padding:9px 12px;background:#2d5e3e;color:white;font:inherit;font-size:12px;cursor:pointer}
  .pb-rapor :focus-visible{outline:2px solid #447d60;outline-offset:2px}
  @media(max-width:740px){.pb-yerlesim{grid-template-columns:minmax(0,1fr)}.pb-kartlar{grid-template-columns:repeat(2,minmax(0,1fr))}.pb-liste [data-pb-list]{max-height:280px;overflow:auto}}
  `;
  document.head.append(s);
}

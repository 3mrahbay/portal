// ═══════════════════════════════════════════════════════════════════
// OKUL MAĞAZASI · ORTAK ÇEKİRDEK — magaza-sitesi/cekirdek.mjs   (Aralık 2026)
//
// store.bircicekkoleji.com (veli) ve portal moduller/magaza.js (okul) aynı
// kuralları buradan kullanır: ürün türleri, bedenler, stok özeti, beden önerisi,
// paket durumu, talep belgesi ve stok düşümü. Firebase'e dokunmaz; saf işlevler.
//
// Firestore yapısı:
//   magazaUrunleri/{id}  — ürün (tur, alt, ad, fiyat, stok, bedenler, aktif, sira …)
//   magazaAyar/genel     — { reyon:{kiyafet,materyal,kitap}, talep, nakis, nakisUcret, paket, duyuru, telefon }
//   magazaTalepleri/{no} — velinin talebi (durum: talep → onaylandi → hazir → teslim | iptal | red)
// Bu sitede SATIŞ YOK: ödeme ve teslim okulda yapılır (ETBİS dışı kalmak için, 21 Eki 2026 kararı).
// ═══════════════════════════════════════════════════════════════════

export const BEDEN = ["98", "104", "110", "116", "122"];
export const BEDEN_YAS = { "98": "2–3 yaş", "104": "3–4 yaş", "110": "4–5 yaş", "116": "5–6 yaş", "122": "6–7 yaş" };
export const TURLER = ["kiyafet", "materyal", "kitap"];
export const TUR = {
  kiyafet: { ad: "Okul kıyafeti", ikon: "shirt", ill: "tshirt", alt: [["gunluk", "Günlük kıyafet"], ["dis", "Dış giyim"], ["aksesuar", "Aksesuar"]],
    intro: "Okul logolu kıyafetler. Hangi bedenin okulda olduğunu görün, çocuğunuzun adına talep gönderin.", kart: "Bedene göre" },
  materyal: { ad: "Montessori materyalleri", ikon: "blocks", ill: "tower", alt: [["Pratik yaşam", "Pratik yaşam"], ["Duyu", "Duyu"], ["Matematik", "Matematik"], ["Dil", "Dil"], ["Kültür", "Kültür"]],
    intro: "Sınıfta kullanılan materyallerden evde tekrar edilmeye uygun olanlar. Her birinde ne işe yaradığı ve evde nasıl sunulacağı yazar.", kart: "Alana ve yaşa göre" },
  kitap: { ad: "Kitaplar", ikon: "book-open", ill: "bookstack", alt: [["cocuk", "Çocuklar için"], ["veli", "Veliler için"]],
    intro: "Çocuk kitaplarını gerçek hayatı anlatıp anlatmadığına bakarak, veli kitaplarını öğretmenlerimizin önerisiyle seçiyoruz.", kart: "Çocuklar ve veliler için" }
};
export const DURUM = {
  talep: { ad: "Okul onayı bekleniyor", kisa: "Yeni talep", cls: "warn", ikon: "hourglass" },
  onaylandi: { ad: "Onaylandı", kisa: "Hazırlanacak", cls: "info", ikon: "clipboard-check" },
  hazir: { ad: "Teslime hazır", kisa: "Teslim edilecek", cls: "brand", ikon: "package" },
  teslim: { ad: "Teslim edildi", kisa: "Teslim edildi", cls: "ok", ikon: "circle-check" },
  iptal: { ad: "Geri çekildi", kisa: "Geri çekildi", cls: "danger", ikon: "undo-2" },
  red: { ad: "Karşılanamadı", kisa: "Karşılanamadı", cls: "danger", ikon: "circle-x" }
};
export const ADIM = [["alindi", "Talep gönderildi"], ["onaylandi", "Okul onayladı"], ["hazir", "Teslime hazır"], ["teslim", "Teslim edildi"]];
export const RED_NEDEN = ["Bu beden okulda kalmadı ve tedarik edilemiyor", "Talep dönemi kapandı", "Veliyle görüşüldü, vazgeçildi"];
export const VARSAYILAN_AYAR = Object.freeze({
  reyon: { kiyafet: true, materyal: false, kitap: false },
  talep: true, nakis: false, nakisUcret: 90, paket: null, duyuru: "", telefon: "0216 393 54 57"
});
// Kural dosyasıyla birebir sınırlar
export const SINIR = { satir: 40, adet: 9, cocuk: 4, not: 500 };
export const TESLIM = ["danisma", "canta"];

export function isK(u) { return !!u && u.tur === "kiyafet"; }
export function bedenler(u) { return (u && Array.isArray(u.bedenler) && u.bedenler.length) ? u.bedenler : BEDEN; }
export function bedenEtiket(u, b) { return (u && u.bedenEtiket && u.bedenEtiket[b]) || BEDEN_YAS[b] || ""; }
export function stokSay(u, b) {
  if (!u) return 0;
  if (isK(u)) return Math.max(0, Number((u.stok || {})[b]) || 0);
  return Math.max(0, Number(u.stok) || 0);
}
export function ayarBirlestir(a) {
  const v = a || {};
  return {
    reyon: Object.assign({}, VARSAYILAN_AYAR.reyon, v.reyon || {}),
    talep: v.talep !== false,
    nakis: v.nakis === true,
    nakisUcret: Number(v.nakisUcret) > 0 ? Number(v.nakisUcret) : VARSAYILAN_AYAR.nakisUcret,
    paket: v.paket && Array.isArray(v.paket.parcalar) && v.paket.parcalar.length ? v.paket : null,
    duyuru: typeof v.duyuru === "string" ? v.duyuru : "",
    telefon: v.telefon || VARSAYILAN_AYAR.telefon
  };
}
// Veliye görünen ürünler: aktif, açık bölümde, sıraya göre
export function gorunenUrunler(urunler, ayar) {
  return (urunler || []).filter(u => u && u.aktif !== false && TURLER.includes(u.tur) && ayar.reyon[u.tur])
    .sort((a, b) => (Number(a.sira) || 0) - (Number(b.sira) || 0) || String(a.ad).localeCompare(String(b.ad), "tr"));
}

// Stok özeti: { seviye: ok|warn|danger, metin }
export function stokOzet(u) {
  if (!isK(u)) {
    const n = stokSay(u);
    if (n > 2) return { seviye: "ok", metin: "Okulda var" };
    if (n > 0) return { seviye: "warn", metin: "Son " + n };
    return u.onSiparis ? { seviye: "warn", metin: "Tedarik edilecek" } : { seviye: "danger", metin: "Okulda yok" };
  }
  const bs = bedenler(u);
  const sifir = bs.filter(b => !stokSay(u, b)).length;
  const az = bs.filter(b => stokSay(u, b) > 0 && stokSay(u, b) <= 2).length;
  if (sifir === bs.length) return u.onSiparis ? { seviye: "warn", metin: "Tedarik edilecek" } : { seviye: "danger", metin: "Okulda yok" };
  if (sifir) return u.onSiparis ? { seviye: "warn", metin: "Bazı bedenler tedarik edilecek" } : { seviye: "warn", metin: "Bazı bedenler okulda yok" };
  if (az) return { seviye: "warn", metin: "Bazı bedenlerde son ürünler" };
  return { seviye: "ok", metin: "Tüm bedenler okulda" };
}

// Yaş (tam yıl). dogumTarihi "YYYY-AA-GG" ya da Date.
export function yasHesapla(dogumTarihi, simdi = new Date()) {
  if (!dogumTarihi) return null;
  const d = new Date(dogumTarihi);
  if (isNaN(d.getTime())) return null;
  let yil = simdi.getFullYear() - d.getFullYear();
  if (simdi.getMonth() < d.getMonth() || (simdi.getMonth() === d.getMonth() && simdi.getDate() < d.getDate())) yil--;
  return yil >= 0 && yil < 12 ? yil : null;
}
// Yaşa göre beden: 2→98, 3→104, 4→110, 5→116, 6+→122
export function yasBedeni(yas) {
  if (yas == null) return null;
  return BEDEN[Math.max(0, Math.min(BEDEN.length - 1, yas - 2))];
}
// Beden önerisi: önceki talep varsa bir üst beden payı, yoksa yaşa göre
export function oneriBeden(u, cocuk) {
  const bs = bedenler(u);
  if (bs.length === 1) return bs[0];
  if (u && Array.isArray(u.bedenler) && u.bedenler.length) {
    // Harfli bedenler (S/M): 4 yaş altı ilk, üstü sonraki
    if (cocuk && cocuk.yas != null) return cocuk.yas < 4 ? bs[0] : bs[Math.min(1, bs.length - 1)];
    return null;
  }
  if (cocuk && cocuk.sonBeden && BEDEN.includes(cocuk.sonBeden)) {
    const y = yasBedeni(cocuk.yas);
    return y && BEDEN.indexOf(y) > BEDEN.indexOf(cocuk.sonBeden) ? y : cocuk.sonBeden;
  }
  return cocuk ? yasBedeni(cocuk.yas) : null;
}

// Paket. parcalar: [{ id, adet, ad? }] — ad: okulun pakette gösterdiği ad (boşsa ürün adı)
export function parcaAd(pp, urunBul) { const u = urunBul(pp.id); return String((pp && pp.ad) || (u && u.ad) || "Parça"); }
export function paketListeFiyat(paket, urunBul) {
  if (!paket) return 0;
  return paket.parcalar.reduce((t, p) => { const u = urunBul(p.id); return t + (u ? (Number(u.fiyat) || 0) * p.adet : 0); }, 0);
}
export function paketNakisSayi(paket, urunBul) {
  if (!paket) return 0;
  return paket.parcalar.reduce((t, p) => { const u = urunBul(p.id); return t + (u && u.nakis ? p.adet : 0); }, 0);
}
// { eksik: [ürün adları tedarik edilecek], kapali: true → bu bedende paket verilemez }
export function paketDurum(paket, urunBul, beden) {
  const eksik = []; let kapali = false;
  (paket ? paket.parcalar : []).forEach(p => {
    const u = urunBul(p.id);
    if (!u || u.aktif === false) { kapali = true; return; }
    if (!bedenler(u).includes(beden) && bedenler(u).length > 1) { kapali = true; return; }
    const b = bedenler(u).length === 1 ? bedenler(u)[0] : beden;
    if (stokSay(u, b) < p.adet) { if (u.onSiparis) eksik.push(parcaAd(p, urunBul).toLocaleLowerCase("tr-TR")); else kapali = true; }
  });
  return { eksik, kapali };
}

// Talep numarası: T-251218-K7QM (gün + 4 karakter). Belge kimliği de budur.
const HARF = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function talepNo(simdi = new Date(), rastgele = Math.random) {
  const p = n => String(n).padStart(2, "0");
  let ek = "";
  for (let i = 0; i < 4; i++) ek += HARF[Math.floor(rastgele() * HARF.length) % HARF.length];
  return "T-" + String(simdi.getFullYear()).slice(2) + p(simdi.getMonth() + 1) + p(simdi.getDate()) + "-" + ek;
}
export function toplamT(o) { return (o && o.satirlar || []).reduce((t, l) => t + (Number(l.birim) || 0) * (Number(l.adet) || 0), 0); }
// "110 beden (4–5 yaş)". Yaş etiketi verilmezse standart tablodan alınır; veli ve okul aynı bilgiyi görür.
export function bedenYaz(b, yas) {
  if (!b) return "";
  if (b === "Tek") return "Tek beden";
  const y = yas === undefined ? (BEDEN_YAS[b] || "") : (yas || "");
  return b + " beden" + (y ? " (" + y + ")" : "");
}
// Talep satırındaki bedenin yaş karşılığı (satıra kayıtlı etiket, yoksa standart tablo)
// Paket satırının içeriği: "2 × Okul tişörtü, Eşofman üstü" (talep anındaki hâli)
export function paketIcerikYaz(l) { return (l && Array.isArray(l.icerik) ? l.icerik : []).map(x => (x.adet > 1 ? x.adet + " × " : "") + x.ad).join(", "); }
export function satirBedenYaz(l) { return bedenYaz(l && l.beden, l && l.bedenYas !== undefined ? l.bedenYas : undefined); }
export function ust(s) { return String(s || "").toLocaleUpperCase("tr-TR"); }

// Talep listesindeki satırlardan Firestore belgesi üretir. Fiyatlar her zaman
// güncel ürün kaydından alınır (veli tarafındaki eski fiyat kullanılmaz).
// liste: [{ tip:'urun'|'paket', id, cocuk, beden, adet, nakisAd }]
// Dönüş: { hata } ya da { belge }
export function talepBelgesi({ no, veli, cocuklar, liste, urunBul, ayar, teslim, hedefCocuk, not }) {
  if (!liste || !liste.length) return { hata: "Talep listeniz boş." };
  if (liste.length > SINIR.satir) return { hata: "Bir talepte en fazla " + SINIR.satir + " satır olabilir." };
  if (!TESLIM.includes(teslim)) return { hata: "Teslim tercihini seçin." };
  if (!cocuklar || !cocuklar.length) return { hata: "Bu hesaba bağlı öğrenci bulunamadı." };
  const cocukBul = id => cocuklar.find(c => c.id === id);
  const hedef = cocukBul(hedefCocuk) || cocuklar[0];
  const nakisUcret = ayar.nakisUcret;
  const satirlar = [];
  for (const l of liste) {
    const k = l.cocuk ? cocukBul(l.cocuk) : hedef;
    if (!k) return { hata: "Talepteki çocuk bu hesaba bağlı değil." };
    const adet = Math.max(1, Math.min(SINIR.adet, Math.floor(Number(l.adet) || 1)));
    const nakisAd = ayar.nakis && l.nakisAd ? ust(String(l.nakisAd).trim()).slice(0, 12) : null;
    if (l.tip === "paket") {
      const p = ayar.paket;
      if (!p) return { hata: "Paket artık sunulmuyor; listeden çıkarın." };
      const nSay = paketNakisSayi(p, urunBul);
      satirlar.push({ tur: "kiyafet", tip: "paket", id: "paket", ad: String(p.ad || "Paket"), ogrenciId: k.id, cocukAd: k.ad, sinif: k.sinif || "",
        beden: String(l.beden || ""), bedenYas: BEDEN_YAS[l.beden] || "", adet: 1,
        icerik: p.parcalar.map(pp => ({ ad: parcaAd(pp, urunBul), adet: Number(pp.adet) || 1 })), nakisAd, birim: (Number(p.fiyat) || 0) + (nakisAd ? nakisUcret * nSay : 0) });
      continue;
    }
    const u = urunBul(l.id);
    if (!u || u.aktif === false || !ayar.reyon[u.tur]) return { hata: (u ? u.ad : "Bir ürün") + " artık listelenmiyor; listeden çıkarın." };
    let beden = null;
    if (isK(u)) {
      beden = bedenler(u).length === 1 ? bedenler(u)[0] : String(l.beden || "");
      if (!bedenler(u).includes(beden)) return { hata: u.ad + " için beden seçin." };
      if (stokSay(u, beden) < 1 && !u.onSiparis) return { hata: u.ad + " " + bedenYaz(beden) + " okulda kalmadı." };
    } else if (stokSay(u) < 1 && !u.onSiparis) return { hata: u.ad + " okulda kalmadı." };
    const nk = isK(u) && u.nakis ? nakisAd : null;
    satirlar.push({ tur: u.tur, tip: "urun", id: u.id, ad: String(u.ad), ogrenciId: k.id, cocukAd: k.ad, sinif: k.sinif || "",
      beden, bedenYas: beden ? bedenEtiket(u, beden) : null, adet, nakisAd: nk, birim: (Number(u.fiyat) || 0) + (nk ? nakisUcret : 0) });
  }
  const ogrenciIds = [...new Set(satirlar.map(s => s.ogrenciId))];
  if (ogrenciIds.length > SINIR.cocuk) return { hata: "Bir talepte en fazla " + SINIR.cocuk + " çocuk olabilir." };
  const belge = {
    no, veliEmail: String(veli.email || "").toLowerCase(), veliAd: String(veli.ad || "").slice(0, 120),
    ogrenciIds, satirlar, teslim, not: String(not || "").trim().slice(0, SINIR.not),
    durum: "talep", toplam: 0, kaynak: "store"
  };
  belge.toplam = toplamT(belge);
  return { belge };
}

// Stok değişimi: bir talebin satırları için { urunId: { beden|'_': delta } }.
// yon = -1 stoktan düş (hazır), +1 geri koy (hazırdan sonra karşılanamadı).
export function stokDegisimi(talep, urunBul, ayar, yon) {
  const d = {};
  const ekle = (id, b, n) => { d[id] = d[id] || {}; d[id][b] = (d[id][b] || 0) + n; };
  (talep.satirlar || []).forEach(l => {
    if (l.tip === "paket") {
      const p = ayar && ayar.paket;
      (p ? p.parcalar : []).forEach(pp => {
        const u = urunBul(pp.id); if (!u) return;
        const b = bedenler(u).length === 1 ? bedenler(u)[0] : l.beden;
        ekle(pp.id, b, yon * pp.adet * (l.adet || 1));
      });
      return;
    }
    const u = urunBul(l.id); if (!u) return;
    ekle(l.id, isK(u) ? l.beden : "_", yon * (l.adet || 1));
  });
  return d;
}
// Değişimi ürüne uygular; sonuç 0'ın altına inmez. Yeni stok alanını döndürür.
export function stokUygula(u, degisim) {
  if (isK(u)) {
    const s = Object.assign({}, u.stok || {});
    Object.keys(degisim).forEach(b => { s[b] = Math.max(0, (Number(s[b]) || 0) + degisim[b]); });
    return s;
  }
  return Math.max(0, (Number(u.stok) || 0) + (degisim._ || 0));
}

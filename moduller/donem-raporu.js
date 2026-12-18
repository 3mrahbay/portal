// ═══════════════════════════════════════════════════════════════════
// DÖNEM SONU GELİŞİM RAPORU — moduller/donem-raporu.js (1. aşama)
// Eğitim modülünde "Dönem Sonu Raporları" sekmesi. Hesaplar js/donem-raporu.mjs
// (ZEKY ile ortak çekirdek). Özellik bayrağı: config/ozellikBayraklari.donemRaporu
// (kapalıyken yalnız kurucu müdür / admin görür).
//
// Kim: sınıf öğretmeni (yalnız kendi sınıfı) hazırlar ve koordinatöre gönderir;
//      eğitim koordinatörü / müdür / kurucu müdür düzenler, onaylar, "görüşmede verildi" işaretler;
//      müdür yardımcısı yalnız okur. Veli bu aşamada hiçbir şey görmez.
// Okuma: ogrenciler (portal belleği), mufredatlar/{program}, ogrenciGelisim/{id},
//        fotoIzinleri/{id}, ayarlar/donemRaporu, donemRaporlari/{ogrenciId}__{donem}__{yariyil}
// Yazma: yalnız donemRaporlari (kural: security/donem-raporlari.rules.snippet)
//
// Kullanım: m.panelKur("donemRaporuKok")
// ═══════════════════════════════════════════════════════════════════
import {
  RAPOR_ROLLERI, ONAY_ROLLERI, OGRETMEN_ROLLERI, DURUMLAR, ASAMA, DIGER_PROGRAMLAR, RAPOR_CSS,
  esc, iyelik, basHarfler, ayarBirlestir, yariyilSiniri, programKayitlari, bolumler, varsayilanRapor,
  tekTiklaDoldur, raporId, hazirCumle, cumle, sayac, raporSayfalariHtml, raporBelgesiHtml,
  galeriFotolari, fotolariBagla, secimOku, secimYaz, kartFotosu
} from '../js/donem-raporu.mjs?v=2';
import {
  PROGRAM_RAPORLARI, PROGRAM_IDLERI, PROGRAM_CSS, AY_AD, KADEME_AD, DEGER_AD, KELIME_AD, ING_BECERILER, DUZEY,
  donemAylari, programRaporId, ormanVerisi, degerlerVerisi, ingilizceVerisi, varsayilanProgramRaporu,
  programTekTikla, programOtomatikOzet, programOzeti, programRaporuHtml
} from '../js/donem-raporu-program.mjs?v=1';
import { htmlYazdir } from '../js/cikti/sozlesme-yazdir.js';

const P = () => window.PortalAPI;
const PROGRAMLAR = ['montessori', ...DIGER_PROGRAMLAR.map(p => p.id)];

// Program öğretmeni: yalnız kendi programının raporu (orman_ogretmeni → orman …)
export function programRolu(state = {}) {
  return PROGRAM_IDLERI.find(p => PROGRAM_RAPORLARI[p].rol === String(state.rol || '')) || '';
}
export function yetkiliMi(state = P()?.state || {}) {
  return !!state.isAdmin || RAPOR_ROLLERI.includes(String(state.rol || '')) || !!programRolu(state);
}
// Ana raporu kim görür: program öğretmeni dışındaki yetkililer
export function anaRaporGorur(state) { return !!state.isAdmin || RAPOR_ROLLERI.includes(String(state.rol || '')); }
// Program raporunu kim düzenler: yönetim/koordinatör, sınıf öğretmeni, o programın öğretmeni (müdür yrd. yalnız okur)
export function programDuzenler(state, program) {
  if (state.isAdmin || ONAY_ROLLERI.includes(String(state.rol || '')) || OGRETMEN_ROLLERI.includes(String(state.rol || ''))) return true;
  return programRolu(state) === program;
}
export function gorunurProgramlar(state) { const r = programRolu(state); return r ? [r] : [...PROGRAM_IDLERI]; }
export function duzenleyebilirMi(state, durum) {
  if (state.isAdmin || ONAY_ROLLERI.includes(String(state.rol || ''))) return true;
  return OGRETMEN_ROLLERI.includes(String(state.rol || '')) && ['taslak', 'onayda'].includes(durum || 'taslak');
}
export function yonetimMi(state) { return !!state.isAdmin || ['kurucu_mudur', 'mudur'].includes(String(state.rol || '')); }
export function onaylayabilirMi(state) { return !!state.isAdmin || ONAY_ROLLERI.includes(String(state.rol || '')); }

// Öğretmen kendi sınıfını, diğer roller tüm sınıfları görür. Yalnız aktif dönem + aktif öğrenci.
export function raporOgrencileri(state, durumFn) {
  const ayar = state.ayarListesi || {};
  const global = !!state.isAdmin || !(OGRETMEN_ROLLERI.includes(String(state.rol || '')) || programRolu(state));
  const p = state.personel || {};
  const siniflar = (Array.isArray(state.siniflar) && state.siniflar.length) ? state.siniflar
    : Array.isArray(p.sinifAtamalari) ? p.sinifAtamalari : (Array.isArray(p.siniflar) ? p.siniflar : []);
  return (state.ogrenciList || []).filter(o => {
    const a = ayar[o.id];
    if (!a || typeof durumFn !== 'function' || durumFn(o, a) !== 'aktif') return false;
    if (global) return true;
    return siniflar.includes(o.sinif) || siniflar.includes(a?.kayit?.sinif);
  }).map(o => ({
    id: o.id,
    ad: String(o.ogrenciAdSoyad || o.adSoyad || [o.ad, o.soyad].filter(Boolean).join(' ') || o.id).trim(),
    sinif: String(ayar[o.id]?.kayit?.sinif || o.sinif || '').trim(),
    dogumTarihi: o.dogumTarihi || ''
  })).sort((a, b) => a.sinif.localeCompare(b.sinif, 'tr') || a.ad.localeCompare(b.ad, 'tr'));
}
export function yasMetni(dogum, bugun = new Date()) {
  if (!dogum) return '';
  const d = new Date(dogum); if (isNaN(d)) return '';
  let ay = (bugun.getFullYear() - d.getFullYear()) * 12 + bugun.getMonth() - d.getMonth();
  if (bugun.getDate() < d.getDate()) ay--;
  if (ay < 0) return '';
  return `${Math.floor(ay / 12)} yaş ${ay % 12} ay`;
}

// ── Veri kaynağı (testte yerine sahte kaynak verilebilir)
export function varsayilanKaynak(api = P()) {
  const { db, fb } = api;
  const oku = async (yol, id) => { const s = await fb.getDoc(fb.doc(db, yol, id)); return s.exists() ? s.data() : null; };
  return {
    ogrenciler: () => api.state.ogrenciVerileriHazirMi ? raporOgrencileri(api.state, api.ogrenciDurum) : null,
    async mufredat(program) {
      const v = await oku('mufredatlar', program) || {};
      return { alanlar: Array.isArray(v.alanlar) ? v.alanlar : [], aciklamalar: { alan: v.alanAciklamalari || {}, kazanim: v.kazanimAciklamalari || {} } };
    },
    gelisim: id => oku('ogrenciGelisim', id).then(v => v || {}),
    // Çocuğa özel onaylı galeri kayıtları. İki alan adı da kullanılıyor; iki eşitlik süzgeci birleşik indeks istemez.
    async galeri(id) {
      const al = async alan => {
        try {
          const q = fb.query(fb.collection(db, 'galeri'), fb.where(alan, '==', id), fb.where('durum', '==', 'onaylandi'));
          const snap = await fb.getDocs(q); const l = []; snap.forEach(d => l.push({ id: d.id, ...d.data() })); return l;
        } catch (e) { console.warn('dönem raporu galeri', alan, e?.code || e); return []; }
      };
      const [a, b] = await Promise.all([al('ogrenciId'), al('hedefOgrenciId')]);
      const gor = new Set(); return [...a, ...b].filter(x => !gor.has(x.id) && gor.add(x.id));
    },
    async fotoIzniKapali(id) { try { const v = await oku('fotoIzinleri', String(id)); return !!v && v.izin === false; } catch { return false; } },
    ayar: () => oku('ayarlar', 'donemRaporu').catch(() => null),
    rapor: id => oku('donemRaporlari', id),
    ayarOku: ad => oku('ayarlar', ad).catch(() => null),
    ormanAy: ayKod => oku('ormanMufredat', ayKod).catch(() => null),
    degerGozlem: ayKod => oku('degerlerGozlem', ayKod).then(v => v?.kayitlar || {}).catch(() => ({})),
    ayarYaz: veri => fb.setDoc(fb.doc(db, 'ayarlar', 'donemRaporu'), { ...veri, guncellendi: fb.serverTimestamp() }, { merge: true }),
    // Yeni belge setDoc; var olan updateDoc: üst düzey alanlar (secimler, cumleler…) bütün olarak
    // değişir, böylece kaldırılan bir seçim veritabanında da kalkar (merge iç içe birleştirirdi).
    async raporYaz(id, veri, yeni) {
      const ek = { guncellendi: fb.serverTimestamp(), guncelleyen: String(api.state.currentUser?.email || '').toLowerCase() };
      const ref = fb.doc(db, 'donemRaporlari', id);
      if (yeni) await fb.setDoc(ref, { ...veri, ...ek, olusturuldu: fb.serverTimestamp(), olusturan: ek.guncelleyen });
      else await fb.updateDoc(ref, { ...veri, ...ek });
    }
  };
}

// ── Durum
const D = {
  kaynak: null, gorunum: 'liste', ogrenciler: [], raporlar: {}, mufredat: {}, ayar: null,
  sinif: 'tum', ara: '', yariyil: '1', secili: null, rapor: null, veri: null, bolumler: [], fotoKapali: false,
  yeni: false, kirli: false, kayitZamani: null, kayitHata: '', zaman: null, yukleniyor: false,
  sekme: 'ana', gelisim: {}, prog: {}, progYeni: {}, progVeri: {}, progAyar: null, progKayitHata: ''
};
const durumAd = id => (DURUMLAR.find(d => d.id === id) || DURUMLAR[0]).ad;
const DURUM_RENK = { taslak: '#9AA6A0', onayda: '#C98A00', onaylandi: '#2E7D4F', verildi: '#2D5E3E', tamam: '#2E7D4F' };

const STIL = `
.dr-hero{background:linear-gradient(135deg,#2D5E3E 0%,#4A7C59 100%);border-radius:20px;padding:22px 26px;margin-bottom:16px;color:#fff;display:flex;justify-content:space-between;gap:18px;flex-wrap:wrap}
.dr-hero h2{font-family:var(--font-display);font-weight:650;font-size:24px;margin:4px 0;letter-spacing:-.02em}
.dr-hero p{margin:0;opacity:.92;font-size:13.5px;max-width:640px;line-height:1.55}
.dr-etk{font-size:11px;font-weight:700;letter-spacing:1.4px;opacity:.85}
.dr-sayilar{display:flex;gap:8px;flex-wrap:wrap;align-self:center}
.dr-sayi{background:rgba(255,255,255,.14);border-radius:14px;padding:10px 14px;min-width:96px;text-align:center}
.dr-sayi b{display:block;font-family:var(--font-display);font-size:24px;line-height:1.1}
.dr-sayi span{font-size:11px;opacity:.9}
.dr-arac{background:#fff;border:1px solid #EDEEF3;border-radius:16px;padding:12px 14px;margin-bottom:14px;display:flex;gap:8px;flex-wrap:wrap;align-items:center;box-shadow:var(--shadow-sm)}
.dr-cip{border:1px solid #DDE1EC;background:#fff;border-radius:999px;padding:7px 13px;font:inherit;font-size:12.5px;font-weight:600;color:var(--ink-soft);cursor:pointer;min-height:36px}
.dr-cip.aktif{background:var(--green-primary);border-color:var(--green-primary);color:#fff}
.dr-arac input[type=search],.dr-arac select{height:38px;border:1px solid #DDE1EC;border-radius:10px;padding:0 10px;font:inherit;font-size:14px;background:#fff}
.dr-arac input[type=search]{flex:1;min-width:180px}
.dr-liste{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px}
.dr-ogr{background:#fff;border:1px solid #EDEEF3;border-radius:14px;padding:12px 14px;display:grid;gap:8px;text-align:left;font:inherit;cursor:pointer;box-shadow:var(--shadow-sm)}
.dr-ogr:hover{border-color:var(--green-primary)}
.dr-ogr b{font-size:15px;color:var(--ink)}
.dr-ogr small{color:var(--gray-500);font-size:12px}
.dr-pill{display:inline-block;border-radius:999px;padding:2px 10px;font-size:11.5px;font-weight:700;color:#fff;justify-self:start}
.dr-bos2{background:#fff;border:1px dashed #DDE1EC;border-radius:14px;padding:22px;text-align:center;color:var(--gray-500)}
.dr-duzen{display:grid;grid-template-columns:minmax(320px,410px) minmax(0,1fr);gap:16px;align-items:start}
.dr-panel{display:grid;gap:12px;position:sticky;top:10px;max-height:calc(100vh - 20px);overflow:auto;padding-right:4px}
.dr-kutu{background:#fff;border:1px solid #EDEEF3;border-radius:14px;padding:14px;box-shadow:var(--shadow-sm)}
.dr-kutu h4{margin:0 0 4px;font-family:var(--font-display);font-size:15.5px;color:var(--ink);display:flex;gap:8px;align-items:center}
.dr-kutu h4 i.no{font-style:normal;display:inline-grid;place-items:center;width:22px;height:22px;border-radius:50%;background:#E6F0E7;color:var(--green-primary);font-size:12px}
.dr-ip{font-size:12.5px;color:var(--gray-500);margin:0 0 10px;line-height:1.45}
.dr-kutu label.e{display:block;font-size:12.5px;font-weight:700;margin:8px 0 4px;color:var(--ink-soft)}
.dr-kutu input[type=text],.dr-kutu textarea,.dr-kutu select{width:100%;box-sizing:border-box;border:1px solid #DDE1EC;border-radius:10px;padding:8px 10px;font:inherit;font-size:14px;background:#fff}
.dr-kutu textarea{min-height:70px;resize:vertical;line-height:1.5}
.dr-btn{border:0;background:var(--green-primary);color:#fff;border-radius:10px;padding:10px 14px;font:inherit;font-size:13.5px;font-weight:700;cursor:pointer;min-height:40px}
.dr-btn.ikincil{background:#fff;color:var(--green-primary);border:1px solid #DDE1EC}
.dr-btn.uyari{background:#C98A00}
/* Durum düğmeleri: her adımın kendi rengi (portal temasından bağımsız, yazı her zaman okunur) */
.dr-eylem{display:flex;flex-wrap:wrap;gap:8px}
.dr-eylem .dr-btn{color:#fff;border:0}
.dr-eylem .dr-btn.ikincil{background:#fff;color:#2F3B35;border:1px solid #CBD2DD}
.dr-btn.turuncu{background:#E08A2E;color:#fff}.dr-btn.turuncu:hover{background:#C9741C}
.dr-btn.yesil{background:#2E7D4F;color:#fff}.dr-btn.yesil:hover{background:#246640}
.dr-btn.koyu{background:#1F4D33;color:#fff}.dr-btn.koyu:hover{background:#173B27}
.dr-btn[disabled]{opacity:.45;cursor:not-allowed}
.dr-btn.tam{width:100%}
.dr-mini{border:1px solid #DDE1EC;background:#fff;border-radius:8px;padding:5px 9px;font:inherit;font-size:12px;cursor:pointer;color:var(--ink-soft)}
.dr-bol{border-top:1px solid #F0F2F6;padding:10px 0;display:grid;gap:6px}
.dr-bol:first-of-type{border-top:0}
.dr-bol .bas{display:flex;gap:7px;align-items:center;font-weight:700;font-size:13.5px}
.dr-bol .bas i{width:9px;height:9px;border-radius:50%}
.dr-bol .bas small{margin-left:auto;font-weight:500;color:var(--gray-500)}
.dr-foto{display:flex;gap:6px;overflow-x:auto;padding-bottom:4px}
.dr-foto button{flex:none;width:84px;border:2px solid #E3E7EF;border-radius:9px;background:#fff;padding:0;cursor:pointer;overflow:hidden;text-align:left;font:inherit}
.dr-foto button[aria-pressed=true]{border-color:var(--green-primary);box-shadow:0 0 0 2px var(--green-primary)}
.dr-foto img{width:100%;height:58px;object-fit:cover;display:block;background:#F2F5F3}
.dr-foto em{display:block;font-style:normal;font-size:10.5px;line-height:1.25;padding:3px 5px 5px;color:var(--ink-soft)}
.dr-rsekme{display:flex;gap:6px;flex-wrap:wrap;margin:-4px 0 12px}
.dr-rsekme button{display:inline-flex;align-items:center;gap:7px;border:1px solid #DDE1EC;background:#fff;border-radius:999px;padding:8px 14px;font:inherit;font-size:13px;font-weight:700;color:var(--ink-soft);cursor:pointer;min-height:38px}
.dr-rsekme button i{width:9px;height:9px;border-radius:50%}
.dr-rsekme button[aria-selected=true]{background:var(--ink,#1F2A24);border-color:var(--ink,#1F2A24);color:#fff}
.dr-pkr{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
.dr-pkr span{display:grid;gap:2px}.dr-pkr img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:7px;background:#F2F5F3}
.dr-pkr em{font-style:normal;font-size:11px;color:var(--ink-soft);line-height:1.2}
.dr-fb{position:relative}
.dr-no{position:absolute;top:6px;left:6px;width:24px;height:24px;border-radius:50%;background:var(--green-primary);color:#fff;font-style:normal;font-weight:700;font-size:12px;display:grid;place-items:center}
.dr-kel.k1{background:#EEF4FA;border-color:#9DB8D6}.dr-kel.k2{background:#2E5C8A;border-color:#2E5C8A;color:#fff}
.dr-secili{display:grid;grid-template-columns:96px 1fr;gap:10px;align-items:center}
.dr-th{width:96px;height:68px;border-radius:9px;overflow:hidden;background:#F2F5F3;display:grid;place-items:center}
.dr-th img{width:100%;height:100%;object-fit:cover;display:block}
.dr-th i{font-style:normal;font-size:11px;color:var(--gray-500)}
.dr-sb{display:grid;gap:3px;justify-items:start}
.dr-sb b{font-size:13.5px}.dr-sb small{font-size:12px;color:var(--gray-500)}
.dr-btn.dr-kucuk{min-height:32px;padding:6px 10px;font-size:12.5px}
.dr-dlg{border:0;border-radius:18px;padding:0;width:min(760px,96vw);max-height:90vh;box-shadow:0 20px 60px rgba(0,0,0,.25);margin:auto;inset:0}
.dr-dlg::backdrop{background:rgba(20,35,25,.45)}
.dr-dlg-ic{display:grid;grid-template-rows:auto 1fr auto;max-height:90vh;margin:0}
.dr-dlg header,.dr-dlg footer{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:14px 18px;border-bottom:1px solid #EDEEF3}
.dr-dlg footer{border-bottom:0;border-top:1px solid #EDEEF3}
.dr-dlg h3{margin:2px 0 0;font-family:var(--font-display);font-size:18px}
.dr-dlg header small{font-weight:700;font-size:12px}
.dr-x{border:0;background:#F2F5F3;border-radius:50%;width:36px;height:36px;font-size:15px;cursor:pointer}
.dr-dlg-govde{overflow:auto;padding:6px 18px 16px}
.dr-dlg h4{margin:14px 0 2px;font-size:14px}
.dr-calisma{border-top:1px solid #F0F2F6;padding:8px 0;display:grid;gap:6px}
.dr-cb small{display:block;color:var(--gray-500);font-size:12px}
.dr-fg{display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:8px}
.dr-fb{border:2px solid #E3E7EF;border-radius:11px;background:#fff;padding:0;overflow:hidden;cursor:pointer;text-align:left;font:inherit;display:grid}
.dr-fb img{width:100%;aspect-ratio:4/3;object-fit:cover;display:block;background:#F2F5F3}
.dr-fb span{padding:5px 7px 7px;display:grid;gap:1px}.dr-fb b{font-size:12px;line-height:1.25}.dr-fb small{font-size:11px;color:var(--gray-500)}
.dr-fb[aria-pressed=true]{border-color:var(--green-primary);box-shadow:0 0 0 2px var(--green-primary)}
.dr-uyari{background:#FFF6E0;border-radius:8px;padding:7px 9px;margin-top:10px}
.dr-yeni{margin-top:14px;background:#F2F7F3;border-radius:11px;padding:10px 12px;display:grid;gap:5px;justify-items:start;font-size:13px}
.dr-kzb{font-size:12px;background:#F2F7F3;border-radius:8px;padding:6px 8px;line-height:1.45}
.dr-seg{display:flex;gap:4px;flex-wrap:wrap}
.dr-seg button{border:1px solid #DDE1EC;background:#fff;border-radius:8px;padding:5px 9px;font:inherit;font-size:12px;cursor:pointer;min-height:32px}
.dr-seg button[aria-pressed=true]{background:var(--green-primary);border-color:var(--green-primary);color:#fff}
.dr-sat{display:grid;gap:4px;padding:6px 0;border-top:1px solid #F3F4F8}
.dr-sat:first-of-type{border-top:0}
.dr-sat>span{font-size:13px;font-weight:600}
.dr-ciplr{display:flex;flex-wrap:wrap;gap:5px}
.dr-ciplr button{border:1px solid #DDE1EC;background:#fff;border-radius:999px;padding:6px 11px;font:inherit;font-size:12.5px;cursor:pointer;text-align:left}
.dr-ciplr button[aria-pressed=true]{background:#E6F0E7;border-color:var(--green-primary);font-weight:700}
.dr-adim{display:grid;gap:5px;margin:4px 0 10px;padding:0;list-style:none;font-size:13px}
.dr-adim li{display:flex;gap:8px;align-items:center;color:var(--gray-500)}
.dr-adim li i{width:18px;height:18px;border-radius:50%;border:2px solid #DDE1EC;font-style:normal;font-size:10px;display:grid;place-items:center}
.dr-adim li.ok{color:var(--ink)}.dr-adim li.ok i{background:var(--green-primary);border-color:var(--green-primary);color:#fff}
.dr-adim li.su{color:var(--ink);font-weight:700}.dr-adim li.su i{border-color:#D9893A}
.dr-kayit{font-size:12px;color:var(--gray-500);margin-top:6px}
.dr-kayit.hata{color:#B42318}
.dr-onizle{display:grid;gap:14px}
.dr-onizle .dr-pg{border-radius:6px;box-shadow:0 2px 0 #D2DCD4,0 10px 26px rgba(30,60,40,.1);max-width:820px;width:100%;margin:0 auto}
.dr-ustbar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px}
.dr-ustbar h3{margin:0;font-family:var(--font-display);font-size:19px;flex:1;min-width:200px}
.dr-sekme{display:none}
@media (max-width:980px){
  .dr-duzen{grid-template-columns:minmax(0,1fr)}
  .dr-panel{position:static;max-height:none;overflow:visible}
  .dr-sekme{display:flex;gap:6px;margin-bottom:10px}
  .dr-sekme button{flex:1;min-height:42px;border-radius:10px;border:1px solid #DDE1EC;background:#fff;font:inherit;font-weight:700;cursor:pointer}
  .dr-sekme button[aria-selected=true]{background:var(--green-primary);border-color:var(--green-primary);color:#fff}
  .dr-duzen.onz .dr-panel{display:none}
  .dr-duzen:not(.onz) .dr-onizle{display:none}
}
`;
function stilEkle() {
  if (document.getElementById('drStil')) return;
  const s = document.createElement('style'); s.id = 'drStil'; s.textContent = STIL + RAPOR_CSS + PROGRAM_CSS; document.head.append(s);
}
let KOK = null;
const $ = id => document.getElementById(id);

// ── Liste görünümü
// Listede ana raporun durumu; program öğretmeni ana raporu okuyamaz, kendi program raporunun durumunu görür.
function listeId(ogrenciId) {
  const st = P().state, donem = st.aktifDonem || '', pr = programRolu(st);
  return pr && !anaRaporGorur(st) ? programRaporId(ogrenciId, donem, D.yariyil, pr) : raporId(ogrenciId, donem, D.yariyil);
}
async function listeYukle(yenile = false) {
  const ogr = D.kaynak.ogrenciler();
  if (!ogr) { KOK.innerHTML = '<div class="dr-bos2">Öğrenci listesi yükleniyor…</div>'; setTimeout(() => listeYukle(yenile), 700); return; }
  D.ogrenciler = ogr;
  const donem = P()?.state?.aktifDonem || '';
  if (!D.ayar) D.ayar = ayarBirlestir(await D.kaynak.ayar());
  const eksik = ogr.filter(o => yenile || !(listeId(o.id) in D.raporlar));
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(6, eksik.length) }, async () => {
    while (i < eksik.length) {
      const o = eksik[i++]; const id = listeId(o.id);
      try { D.raporlar[id] = await D.kaynak.rapor(id); } catch (e) { D.raporlar[id] = { _hata: e?.code || 'okunamadı' }; }
    }
  }));
  listeCiz();
}
function listeCiz() {
  const st = P().state, donem = st.aktifDonem || '';
  const siniflar = [...new Set(D.ogrenciler.map(o => o.sinif).filter(Boolean))];
  const liste = D.ogrenciler.filter(o => (D.sinif === 'tum' || o.sinif === D.sinif) && (!D.ara || o.ad.toLocaleLowerCase('tr').includes(D.ara.toLocaleLowerCase('tr'))));
  const durumu = o => { const r = D.raporlar[listeId(o.id)]; return r?._hata ? 'hata' : (r?.durum || 'yok'); };
  const say = k => D.ogrenciler.filter(o => durumu(o) === k).length;
  const ogretmen = (OGRETMEN_ROLLERI.includes(String(st.rol || '')) || !!programRolu(st)) && !st.isAdmin;
  KOK.innerHTML = `
  <div class="dr-hero"><div><div class="dr-etk">EĞİTİM · DÖNEM SONU</div><h2>Dönem Sonu Gelişim Raporları</h2>
  <p>${programRolu(st) && !anaRaporGorur(st) ? `Sınıflarınızdaki her çocuk için ${esc(PROGRAM_RAPORLARI[programRolu(st)].baslik)} hazırlayın; özeti ana rapora da gider.` : ogretmen ? 'Sınıfınızdaki her çocuk için raporu hazırlayın: eğitim kayıtlarından tek tıkla doldurun, fotoğrafları ve cümleleri düzenleyin, koordinatöre gönderin.' : 'Öğretmenlerin hazırladığı raporları inceleyin, düzenleyin, onaylayın ve görüşmede verildi olarak işaretleyin.'} Veliler bu aşamada raporu göremez.</p></div>
  <div class="dr-sayilar"><div class="dr-sayi"><b>${D.ogrenciler.length}</b><span>çocuk</span></div><div class="dr-sayi"><b>${say('taslak')}</b><span>taslak</span></div><div class="dr-sayi"><b>${say('onayda')}</b><span>onayda</span></div><div class="dr-sayi"><b>${say('onaylandi') + say('verildi')}</b><span>hazır</span></div></div></div>
  <div class="dr-arac">
    <select id="drYariyil" aria-label="Dönem"><option value="1"${D.yariyil === '1' ? ' selected' : ''}>${esc(donem)} · 1. Dönem</option><option value="2"${D.yariyil === '2' ? ' selected' : ''}>${esc(donem)} · 2. Dönem</option></select>
    ${siniflar.length > 1 ? `<button class="dr-cip${D.sinif === 'tum' ? ' aktif' : ''}" data-sinif="tum">Tüm sınıflar</button>${siniflar.map(s => `<button class="dr-cip${D.sinif === s ? ' aktif' : ''}" data-sinif="${esc(s)}">${esc(s)}</button>`).join('')}` : ''}
    <input type="search" id="drAra" placeholder="Öğrenci ara" value="${esc(D.ara)}">
    <button class="dr-cip" id="drYenile">Yenile</button>
  </div>
  ${liste.length ? `<div class="dr-liste">${liste.map(o => { const d = durumu(o); const r = D.raporlar[listeId(o.id)];
    return `<button class="dr-ogr" data-ogr="${esc(o.id)}"><b>${esc(o.ad)}</b><small>${esc(o.sinif)}${r?.guncellendi?.toDate ? ' · son değişiklik ' + esc(r.guncellendi.toDate().toLocaleDateString('tr-TR')) : ''}</small>
      <span class="dr-pill" style="background:${d === 'yok' ? '#C9D1CB' : d === 'hata' ? '#B42318' : DURUM_RENK[d] || '#9AA6A0'}">${d === 'yok' ? 'Başlanmadı' : d === 'hata' ? 'Okunamadı' : d === 'tamam' ? 'Tamamlandı' : esc(durumAd(d))}</span></button>`; }).join('')}</div>`
    : `<div class="dr-bos2">${ogretmen ? 'Size atanmış sınıfta aktif öğrenci bulunamadı.' : 'Bu filtrede öğrenci yok.'}</div>`}`;
  KOK.querySelectorAll('[data-sinif]').forEach(b => b.onclick = () => { D.sinif = b.dataset.sinif; listeCiz(); });
  KOK.querySelectorAll('[data-ogr]').forEach(b => b.onclick = () => raporAc(b.dataset.ogr));
  $('drAra').oninput = e => { clearTimeout(D.zaman); D.zaman = setTimeout(() => { D.ara = e.target.value; listeCiz(); $('drAra')?.focus(); }, 200); };
  $('drYariyil').onchange = e => { D.yariyil = e.target.value; listeYukle(); };
  $('drYenile').onclick = () => listeYukle(true);
}

// Gelişim kayıtları + galerideki onaylı eğitim fotoğrafları → bölümler. Fotoğraf izni kapalıysa hiç fotoğraf yok.
async function veriYukle(ogrenciId) {
  const donem = P().state.aktifDonem || '';
  const [gelisim, fotoKapali, galeri] = await Promise.all([D.kaynak.gelisim(ogrenciId), D.kaynak.fotoIzniKapali(ogrenciId),
    D.kaynak.galeri ? D.kaynak.galeri(ogrenciId).catch(() => []) : Promise.resolve([])]);
  const sinir = yariyilSiniri(donem, D.yariyil);
  const veri = {};
  PROGRAMLAR.forEach(p => { veri[p] = programKayitlari(gelisim[p], D.mufredat[p].alanlar, D.mufredat[p].aciklamalar, { sinir }); });
  const b = bolumler(veri);
  fotolariBagla(b, fotoKapali ? [] : galeriFotolari(galeri, { ogrenciId, sinir }));
  if (fotoKapali) b.forEach(x => { x.ekFotolar = []; x.kayitlar.forEach(k => { k.fotoUrl = ''; k.fotolar = []; }); });
  D.bolumler = b; D.gelisim = gelisim || {};
  await programVerisiHazirla(ogrenciId);
  return fotoKapali;
}
// ── Rapor aç
async function raporAc(ogrenciId) {
  const o = D.ogrenciler.find(x => x.id === ogrenciId); if (!o) return;
  const st = P().state, donem = st.aktifDonem || '';
  KOK.innerHTML = '<div class="dr-bos2">Eğitim kayıtları okunuyor…</div>';
  try {
    for (const p of PROGRAMLAR) if (!D.mufredat[p]) D.mufredat[p] = await D.kaynak.mufredat(p);
    D.secili = o;
    const fotoKapali = await veriYukle(ogrenciId);
    const ad = o.ad;
    const ogretmenAd = String(st.personel?.adSoyad || [st.personel?.ad, st.personel?.soyad].filter(Boolean).join(' ') || '').trim();
    if (anaRaporGorur(st)) {
      const id = raporId(ogrenciId, donem, D.yariyil);
      const mevcut = await D.kaynak.rapor(id);
      D.raporlar[id] = mevcut;
      D.yeni = !mevcut;
      D.rapor = mevcut ? temizle(mevcut) : varsayilanRapor({ ogrenciId, ogrenciAd: ad, sinif: o.sinif, donem, yariyil: D.yariyil, ogretmenler: OGRETMEN_ROLLERI.includes(st.rol) ? ogretmenAd : '' }, D.bolumler);
      D.sekme = PROGRAM_IDLERI.includes(D.sekme) ? D.sekme : 'ana';
    } else { D.rapor = null; D.sekme = programRolu(st); }
    D.prog = {}; D.progYeni = {};
    await Promise.all(gorunurProgramlar(st).map(async p => {
      const pid = programRaporId(ogrenciId, donem, D.yariyil, p);
      let m = null; try { m = await D.kaynak.rapor(pid); } catch (e) { console.warn('program raporu', p, e?.code || e); }
      D.progYeni[p] = !m;
      D.prog[p] = m ? progTemizle(m) : varsayilanProgramRaporu({ ogrenciId, ogrenciAd: ad, sinif: o.sinif, donem, yariyil: D.yariyil, program: p,
        hazirlayan: programRolu(st) === p ? ogretmenAd : '' });
    }));
    D.fotoKapali = fotoKapali; D.kirli = false; D.kayitHata = ''; D.progKayitHata = ''; D.kayitZamani = null; D.gorunum = 'duzen'; D.onz = false;
    duzenCiz(true);
    KOK.scrollIntoView({ block: 'start' });
  } catch (e) {
    console.error('dönem raporu açılamadı', e);
    KOK.innerHTML = `<div class="dr-bos2">Rapor açılamadı (${esc(e?.code || e?.message || 'bilinmeyen hata')}). Yetki ya da bağlantı sorunu olabilir.<br><br><button class="dr-btn ikincil" id="drGeri">Listeye dön</button></div>`;
    $('drGeri').onclick = () => { D.gorunum = 'liste'; listeCiz(); };
  }
}
const ALANLAR = ['ogrenciId', 'ogrenciAd', 'sinif', 'donem', 'yariyil', 'tur', 'durum', 'secimler', 'cumleler', 'profil', 'ilgi', 'ozelIlgi', 'mektup', 'guclu', 'destek', 'ev', 'ogretmenler', 'surum'];
function temizle(r) { const o = {}; ALANLAR.forEach(k => { if (k in r) o[k] = r[k]; }); o.secimler ||= {}; o.cumleler ||= {}; o.profil ||= {}; o.ilgi ||= {}; o.guclu ||= []; o.destek ||= []; o.ev ||= []; o.mektup ||= ''; o.ozelIlgi ||= ''; return o; }

// ── Düzenleme görünümü
// Yeniden çizimde kaydırma yerini ve odaktaki alanı koru (öğretmen aşağıda bir düğmeye basınca sayfa zıplamasın)
function duzenCiz(ilk = false) {
  const pnl = $('drPanel'), panelY = pnl && !ilk ? pnl.scrollTop : 0, sayfaY = window.scrollY;
  const odak = document.activeElement?.id || '';
  if (D.sekme === 'ana') _duzenCiz(); else _programCiz(D.sekme);
  const yeni = $('drPanel'); if (yeni) yeni.scrollTop = panelY;
  window.scrollTo(0, sayfaY);
  if (odak && $(odak) && typeof $(odak).focus === 'function') $(odak).focus({ preventScroll: true });
}
function _duzenCiz() {
  const st = P().state, R = D.rapor, A = D.ayar, ad = D.secili.ad.split(' ')[0];
  const duz = duzenleyebilirMi(st, R.durum);
  const dis = duz ? '' : ' disabled';
  const bolHtml = b => {
    const fotoSay = b.kayitlar.reduce((t, x) => t + (x.fotolar || []).length, 0) + (b.ekFotolar || []).length;
    const sec = secimOku(R, b.id);
    const k = sec.anahtar ? b.kayitlar.find(x => x.anahtar === sec.anahtar) : null;
    const url = k ? kartFotosu(b, k, sec) : '';
    return `<div class="dr-bol"><div class="bas"><i style="background:${esc(b.renk)}"></i>${esc(b.ad)}<small>${b.kayitlar.length} çalışma · ${fotoSay} fotoğraf</small></div>
      ${k ? `<div class="dr-secili"><span class="dr-th">${url ? `<img src="${esc(url)}" alt="" loading="lazy">` : '<i>Fotoğraf yok</i>'}</span>
        <span class="dr-sb"><b>${esc(k.ders)}</b><small>${ASAMA[k.durum].ad}${k.tarih ? ' · ' + esc(k.tarih.split('-').reverse().join('.')) : ''}</small>
        ${duz ? `<button type="button" class="dr-btn ikincil dr-kucuk" data-degis="${esc(b.id)}">Resmi / çalışmayı değiştir</button>` : ''}</span></div>`
        : b.kayitlar.length ? (duz ? `<button type="button" class="dr-btn ikincil tam" data-degis="${esc(b.id)}">+ Bu alandan çalışma seç</button>` : '<div class="dr-ip" style="margin:0">Seçilmedi.</div>')
        : '<div class="dr-ip" style="margin:0">Bu alanda bu dönem gözlem kaydı yok.</div>'}
      ${k ? `<div class="dr-kzb"><b>Kazanım</b> ${esc(k.grup)}${k.aciklama ? ': ' + esc(k.aciklama) : ''}</div>
        <textarea data-cum="${esc(b.id)}" aria-label="${esc(b.ad)} cümlesi"${dis}>${esc(cumle(R, b.id, ad, k))}</textarea>
        ${duz ? `<div class="dr-ciplr"><button type="button" class="dr-mini" data-notdon="${esc(b.id)}">Gözlem notuna dön</button><button type="button" class="dr-mini" data-hazir="${esc(b.id)}">Hazır cümle</button><button type="button" class="dr-mini" data-kaldir="${esc(b.id)}">Bu alanı koyma</button></div>` : ''}` : ''}
    </div>`;
  };
  const durumIdx = DURUMLAR.findIndex(d => d.id === R.durum);
  const ogretmen = OGRETMEN_ROLLERI.includes(String(st.rol || '')) && !st.isAdmin;
  const eylem = [];
  if (duz) eylem.push(`<button class="dr-btn ikincil" data-eylem="kaydet">Şimdi kaydet</button>`);
  // Onaylayan rollerin "koordinatöre gönder" adımına ihtiyacı yok: doğrudan onaylarlar.
  if (R.durum === 'taslak' && duz && !onaylayabilirMi(st)) eylem.push(`<button class="dr-btn turuncu" data-eylem="onayda">Koordinatöre gönder</button>`);
  if (onaylayabilirMi(st)) {
    if (['taslak', 'onayda'].includes(R.durum)) eylem.push(`<button class="dr-btn yesil" data-eylem="onaylandi">Onayla</button>`);
    if (R.durum === 'onaylandi') eylem.push(`<button class="dr-btn koyu" data-eylem="verildi">Görüşmede verildi</button>`);
    if (R.durum !== 'taslak') eylem.push(`<button class="dr-btn ikincil" data-eylem="taslak">Taslağa geri al</button>`);
  } else if (R.durum === 'onayda' && duz) eylem.push(`<button class="dr-btn ikincil" data-eylem="taslak">Geri çek</button>`);

  KOK.innerHTML = `
  ${ustBar(R.durum, durumAd(R.durum))}
  <div class="dr-duzen${D.onz ? ' onz' : ''}">
  <aside class="dr-panel" id="drPanel">
    ${duz ? '' : `<div class="dr-kutu"><p class="dr-ip" style="margin:0">Bu rapor "${esc(durumAd(R.durum))}" aşamasında; ${ogretmen ? 'düzenlemek için koordinatörün taslağa geri alması gerekir.' : 'yalnızca okuyabilirsiniz.'}</p></div>`}
    <div class="dr-kutu"><h4><i class="no">1</i>Bilgiler</h4>
      <label class="e" for="drOgretmenler">Sınıf öğretmenleri (raporda ve imzada görünür)</label>
      <input type="text" id="drOgretmenler" value="${esc(R.ogretmenler || '')}" placeholder="ör. Zeynep Kaya, Elif Şahin"${dis}>
      ${D.fotoKapali ? '<p class="dr-ip" style="margin:8px 0 0">Bu çocuğun fotoğraf izni kapalı; raporda fotoğraf gösterilmez.</p>' : ''}
      ${yonetimMi(st) ? `<label class="e" for="drMudurAd">Kurucu müdür adı (tüm raporların imzasında)</label><div style="display:flex;gap:6px"><input type="text" id="drMudurAd" value="${esc(A.kurucuMudurAd)}" placeholder="Ad Soyad"><button type="button" class="dr-btn ikincil" id="drMudurKaydet">Kaydet</button></div>` : ''}</div>
    <div class="dr-kutu"><h4><i class="no">2</i>Çalışmalar</h4>
      <p class="dr-ip">Her alandan bir çalışma seçin. Tek tıkla doldurmada en ileri aşamadaki en yeni onaylı fotoğraflı kayıt, kazanımı ve gözlem notuyla gelir.</p>
      ${duz ? '<button class="dr-btn tam" id="drDoldur" style="margin-bottom:6px">Eğitim kayıtlarından tek tıkla doldur</button>' : ''}
      ${D.bolumler.map(bolHtml).join('')}
      <p class="dr-ip" style="margin:6px 0 0">Yalnızca galeride onaylanmış eğitim fotoğrafları listelenir. Yeni çalışma ya da fotoğraf eklemek için soldaki menüden <b>Eğitim</b> ekranında çocuğa fotoğraflı gözlem girin; fotoğraf onaylanınca "Değiştir" penceresinde çıkar.</p></div>
    <div class="dr-kutu"><h4><i class="no">3</i>Nasıl öğreniyor?</h4><p class="dr-ip">Gözlemlerinize göre her başlık için bir düzey seçin.</p>
      ${A.profil.map(([k, t]) => `<div class="dr-sat"><span>${esc(t)}</span><div class="dr-seg">${A.duzeyler.map((dz, i) => `<button type="button" data-pf="${esc(k)}" data-v="${i + 1}" aria-pressed="${Number(R.profil[k]) === i + 1}"${dis}>${esc(dz)}</button>`).join('')}</div></div>`).join('')}</div>
    <div class="dr-kutu"><h4><i class="no">4</i>İlgi alanları</h4><p class="dr-ip">Çocuğun kendiliğinden en çok yöneldiği alanlar.</p>
      ${D.bolumler.map(b => `<div class="dr-sat"><span><i style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${esc(b.renk)};margin-right:6px"></i>${esc(b.ad)}</span><div class="dr-seg">${['Az', 'Orta', 'Yüksek', 'Çok yüksek'].map((t, i) => `<button type="button" data-il="${esc(b.id)}" data-v="${i + 1}" aria-pressed="${Number(R.ilgi[b.id]) === i + 1}"${dis}>${t}</button>`).join('')}</div></div>`).join('')}
      <label class="e" for="drOzel">Özel ilgileri</label><input type="text" id="drOzel" value="${esc(R.ozelIlgi)}" placeholder="ör. dinozorlar, harita yapbozları" maxlength="300"${dis}></div>
    <div class="dr-kutu"><h4><i class="no">5</i>Mektup ve öneriler</h4>
      <label class="e" for="drMektup">Öğretmenlerin mektubu</label>
      <textarea id="drMektup" rows="7" maxlength="6000" placeholder="Sevgili ${esc(iyelik(ad))} ailesi,"${dis}>${esc(R.mektup)}</textarea>
      <label class="e">Güçlü yönleri</label><div class="dr-ciplr">${A.guclu.map(t => `<button type="button" data-liste="guclu" data-t="${esc(t)}" aria-pressed="${R.guclu.includes(t)}"${dis}>${esc(t)}</button>`).join('')}</div>
      <label class="e">Birlikte destekleyeceğimiz alanlar</label><div class="dr-ciplr">${A.destek.map(t => `<button type="button" data-liste="destek" data-t="${esc(t)}" aria-pressed="${R.destek.includes(t)}"${dis}>${esc(t)}</button>`).join('')}</div>
      <label class="e">Evde birlikte yapabilecekleriniz</label><div class="dr-ciplr">${A.evOnerileri.map(t => `<button type="button" data-liste="ev" data-t="${esc(t)}" aria-pressed="${R.ev.includes(t)}"${dis}>${esc(t)}</button>`).join('')}</div></div>
    <div class="dr-kutu"><h4><i class="no">6</i>Durum</h4>
      <ol class="dr-adim">${DURUMLAR.map((d, i) => `<li class="${i < durumIdx ? 'ok' : i === durumIdx ? 'su' : ''}"><i>${i < durumIdx ? '✓' : i + 1}</i>${esc(d.ad)}</li>`).join('')}</ol>
      <div class="dr-eylem">${eylem.join('')}</div>
      <div class="dr-kayit${D.kayitHata ? ' hata' : ''}" id="drKayitDurum">${kayitMetni()}</div></div>
  </aside>
  <section class="dr-onizle" id="drOnizle" aria-label="Rapor önizlemesi"></section></div>`;
  onizleCiz();
  baglaDuzen();
  P()?.lucide?.();
}
function kayitMetni() {
  if (D.kayitHata) return 'Kaydedilemedi: ' + esc(D.kayitHata);
  if (D.kirli) return 'Kaydedilmemiş değişiklik var…';
  if (D.kayitZamani) return 'Kaydedildi · ' + D.kayitZamani.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  return D.yeni ? 'Henüz kaydedilmedi.' : '';
}
function ogrenciBilgi() { return { ad: D.secili.ad, sinif: D.secili.sinif, yas: yasMetni(D.secili.dogumTarihi) }; }
function onizleCiz() {
  const el = $('drOnizle'); if (!el) return;
  const duz = duzenleyebilirMi(P().state, D.rapor.durum);
  el.innerHTML = raporSayfalariHtml({ rapor: D.rapor, bolumListesi: D.bolumler, ayar: D.ayar, ogrenci: ogrenciBilgi(), duzenle: duz, programOzetleri: programOzetleri() });
  const k = $('drKayitDurum'); if (k) { k.innerHTML = kayitMetni(); k.classList.toggle('hata', !!D.kayitHata); }
}
function degisti(yeniden = false) {
  D.kirli = true; D.kayitHata = '';
  if (yeniden) duzenCiz(); else onizleCiz();
  clearTimeout(D.otoZaman);
  D.otoZaman = setTimeout(() => kaydet(), 1500);
}
let _kayitZinciri = Promise.resolve();
function kaydet(yeniDurum) {
  if (D.sekme !== 'ana' && !yeniDurum) return progKaydet(D.sekme);
  clearTimeout(D.otoZaman);
  _kayitZinciri = _kayitZinciri.then(() => _kaydet(yeniDurum));
  return _kayitZinciri;
}
async function _kaydet(yeniDurum) {
  const st = P().state;
  const hedef = yeniDurum || D.rapor.durum;
  if (!duzenleyebilirMi(st, D.rapor.durum) && !(yeniDurum && onaylayabilirMi(st))) return;
  const veri = { ...temizle(D.rapor), durum: hedef };
  if (yeniDurum === 'onaylandi') { veri.onaylayan = String(st.currentUser?.email || '').toLowerCase(); }
  try {
    const id = raporId(D.rapor.ogrenciId, D.rapor.donem, D.rapor.yariyil);
    await D.kaynak.raporYaz(id, yeniDurum === 'onaylandi' ? { ...veri, onayTarihi: new Date().toISOString() } : yeniDurum === 'verildi' ? { ...veri, verildiTarihi: new Date().toISOString() } : veri, D.yeni);
    D.yeni = false; D.kirli = false; D.kayitZamani = new Date(); D.rapor.durum = hedef;
    D.raporlar[id] = { ...veri, guncellendi: { toDate: () => new Date() } };
    if (yeniDurum) { P()?.toast?.({ onayda: 'Rapor koordinatöre gönderildi.', onaylandi: 'Rapor onaylandı.', verildi: 'Görüşmede verildi olarak işaretlendi.', taslak: 'Rapor taslağa alındı.' }[yeniDurum] || 'Kaydedildi', 'success'); duzenCiz(); }
    else onizleCiz();
  } catch (e) {
    console.error('dönem raporu kaydedilemedi', e);
    D.kayitHata = e?.code === 'permission-denied' ? 'yetki yok (güvenlik kuralı henüz yayınlanmamış olabilir)' : (e?.code || e?.message || 'hata');
    onizleCiz();
  }
}
// Yazdır: bu sekmedeki rapor ya da tümü (ana rapor + içinde bilgi olan program raporları)
function anaGovde() { return raporSayfalariHtml({ rapor: D.rapor, bolumListesi: D.bolumler, ayar: D.ayar, ogrenci: ogrenciBilgi(), programOzetleri: programOzetleri() }); }
function progGovde(p) { return programRaporuHtml({ program: p, veri: D.progVeri[p], P: D.prog[p], bolum: progBolum(p), ogrenci: ogrenciBilgi(), rapor: D.rapor || D.prog[p], ayar: D.ayar }); }
function yazdir(tumu = false) {
  if (D.kirli) kaydet();
  const parcalar = [];
  if (tumu) {
    if (D.rapor) parcalar.push(anaGovde());
    gorunurProgramlar(P().state).filter(programDolu).forEach(p => parcalar.push(progGovde(p)));
  } else parcalar.push(D.sekme === 'ana' ? anaGovde() : progGovde(D.sekme));
  const baslik = tumu ? 'Dönem Sonu Raporları' : D.sekme === 'ana' ? 'Dönem Sonu Gelişim Raporu' : PROGRAM_RAPORLARI[D.sekme].baslik;
  htmlYazdir(raporBelgesiHtml(`${D.secili.ad} · ${baslik}`, parcalar.join(''), PROGRAM_CSS));
}
function baglaDuzen() {
  const R = D.rapor, ad = D.secili.ad.split(' ')[0];
  ortakBagla();
  const mk = $('drMudurKaydet');
  if (mk) mk.onclick = async () => { const v = $('drMudurAd').value.trim().slice(0, 80); try { await D.kaynak.ayarYaz({ kurucuMudurAd: v }); D.ayar.kurucuMudurAd = v; onizleCiz(); P()?.toast?.('Kurucu müdür adı kaydedildi.', 'success'); } catch (e) { P()?.toast?.('Kaydedilemedi: ' + (e?.code || e?.message), 'error'); } };
  const doldur = $('drDoldur');
  if (doldur) doldur.onclick = () => { const s = tekTiklaDoldur(R, D.bolumler); D.rapor = s.rapor; P()?.toast?.(`${s.dolanAlan} alan eğitim kayıtlarından dolduruldu.`, 'success'); degisti(true); };
  $('drOnizle').addEventListener('click', e => { const b = e.target.closest('[data-degis]'); if (b) secimPenceresi(b.dataset.degis); });
  const panel = $('drPanel');
  panel.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
    const tog = (arr, v) => arr.includes(v) ? arr.filter(x => x !== v) : [...arr, v];
    if (d.degis) { secimPenceresi(d.degis); return; }
    else if (d.notdon) { delete R.cumleler[d.notdon]; }
    else if (d.hazir) { const b2 = D.bolumler.find(x => x.id === d.hazir); R.cumleler[d.hazir] = hazirCumle(ad, b2?.kayitlar.find(k => k.anahtar === secimOku(R, d.hazir).anahtar)); }
    else if (d.kaldir) { delete R.secimler[d.kaldir]; delete R.cumleler[d.kaldir]; }
    else if (d.pf) { R.profil[d.pf] = Number(R.profil[d.pf]) === +d.v ? 0 : +d.v; }
    else if (d.il) { R.ilgi[d.il] = Number(R.ilgi[d.il]) === +d.v ? 0 : +d.v; }
    else if (d.liste) { R[d.liste] = tog(R[d.liste] || [], d.t); }
    else if (d.eylem) { if (d.eylem === 'kaydet') kaydet(); else kaydet(d.eylem); return; }
    else return;
    degisti(true);
  });
  panel.addEventListener('change', e => {
    const t = e.target;
    void t;
  });
  panel.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.cum) R.cumleler[t.dataset.cum] = t.value;
    else if (t.id === 'drOgretmenler') R.ogretmenler = t.value;
    else if (t.id === 'drOzel') R.ozelIlgi = t.value;
    else if (t.id === 'drMektup') R.mektup = t.value;
    else return;
    degisti(false);
  });
}

// ═══ ORTAK ÜST ÇUBUK VE SEKMELER ═══
function ustBar(durum, durumMetni) {
  const st = P().state;
  const sekmeler = [...(anaRaporGorur(st) ? [['ana', 'Ana rapor', DURUM_RENK[D.rapor?.durum] || '#9AA6A0']] : []),
    ...gorunurProgramlar(st).map(p => [p, PROGRAM_RAPORLARI[p].ad, D.prog[p]?.durum === 'tamam' ? DURUM_RENK.tamam : '#C9D1CB'])];
  return `<div class="dr-ustbar"><button class="dr-btn ikincil" id="drListe">← Liste</button><h3>${esc(D.secili.ad)} · ${esc(D.secili.sinif)}</h3>
    <span class="dr-pill" style="background:${DURUM_RENK[durum] || '#9AA6A0'}">${esc(durumMetni)}</span>
    <button class="dr-btn ikincil" id="drYazdir">Bu raporu yazdır</button>${sekmeler.length > 1 ? '<button class="dr-btn ikincil" id="drYazdirTum">Tümünü yazdır</button>' : ''}</div>
  ${sekmeler.length > 1 ? `<div class="dr-rsekme" role="tablist">${sekmeler.map(([id, ad, renk]) => `<button type="button" role="tab" data-rsekme="${id}" aria-selected="${D.sekme === id}"><i style="background:${renk}"></i>${esc(ad)}</button>`).join('')}</div>` : ''}
  <div class="dr-sekme" role="tablist"><button type="button" id="drSekD" aria-selected="${!D.onz}">Düzenle</button><button type="button" id="drSekO" aria-selected="${!!D.onz}">Önizle</button></div>`;
}
function ortakBagla() {
  $('drListe').onclick = async () => { if (D.kirli) await kaydet(); D.gorunum = 'liste'; listeCiz(); };
  $('drYazdir').onclick = () => yazdir(false);
  const t = $('drYazdirTum'); if (t) t.onclick = () => yazdir(true);
  $('drSekD').onclick = () => { D.onz = false; duzenCiz(); };
  $('drSekO').onclick = () => { D.onz = true; duzenCiz(); window.scrollTo(0, 0); };
  KOK.querySelectorAll('[data-rsekme]').forEach(b => b.onclick = async () => { if (D.kirli) await kaydet(); D.sekme = b.dataset.rsekme; duzenCiz(true); });
}

// ═══ PROGRAM RAPORLARI (Orman · Değerler · İngilizce) ═══
const PROG_ALANLAR = ['ogrenciId', 'ogrenciAd', 'sinif', 'donem', 'yariyil', 'tur', 'durum', 'hazirlayan', 'not', 'ozet', 'kareler', 'notSec', 'davranislar', 'kelimeler', 'kaliplar', 'beceriler', 'surum'];
function progTemizle(r) {
  const o = {}; PROG_ALANLAR.forEach(k => { if (k in r) o[k] = r[k]; });
  o.kareler ||= []; o.notSec ||= []; o.davranislar ||= {}; o.kelimeler ||= {}; o.kaliplar ||= []; o.beceriler ||= {}; o.not ||= ''; o.ozet ||= ''; o.hazirlayan ||= '';
  return o;
}
const progBolum = p => D.bolumler.find(b => b.id === 'p_' + p);
// Bir program raporunda gösterilecek bilgi var mı (yazdır "tümü" ve ana rapor özeti için)
function programDolu(p) {
  const v = D.progVeri[p], P0 = D.prog[p]; if (!v || !P0) return false;
  if (!D.progYeni[p]) return true;
  if (v.s.n) return true;
  if (p === 'orman') return v.beceriler.some(b => b.kademe) || v.notlar.length > 0;
  if (p === 'degerler') return v.aylar.some(a => a.durum);
  return false;
}
function programOzetleri() {
  const o = {}, ad = D.secili.ad.split(' ')[0];
  PROGRAM_IDLERI.forEach(p => { if (D.prog[p] && !D.progYeni[p]) o[p] = programOzeti(p, ad, D.progVeri[p], D.prog[p]); });
  return o;
}
// Program ayarları bir kez; ay içerikleri ve değer gözlemleri dönem ayları için
async function programVerisiHazirla(ogrenciId) {
  const donem = P().state.aktifDonem || '', aylar = donemAylari(donem, D.yariyil);
  const anahtar = donem + '|' + D.yariyil;
  if (!D.progAyar || D.progAyar.anahtar !== anahtar) {
    const oku = ad => D.kaynak.ayarOku ? D.kaynak.ayarOku(ad) : Promise.resolve(null);
    const [beceri, deger, ing, ayIc] = await Promise.all([oku('ormanBecerileri'), oku('degerlerProgram'), oku('ingilizceProgram'),
      Promise.all(aylar.map(a => D.kaynak.ormanAy ? D.kaynak.ormanAy(a.ayKod) : null))]);
    const ayIcerik = {}; aylar.forEach((a, i) => { if (ayIc[i]) ayIcerik[a.ayKod] = ayIc[i]; });
    D.progAyar = { anahtar, beceri: beceri?.beceriler || null, deger: deger || {}, ing: ing || {}, ayIcerik };
  }
  const gozlemListe = await Promise.all(aylar.map(a => D.kaynak.degerGozlem ? D.kaynak.degerGozlem(a.ayKod) : {}));
  const gozlemler = {}; aylar.forEach((a, i) => { gozlemler[a.ayKod] = gozlemListe[i] || {}; });
  const A = D.progAyar, g = D.gelisim || {};
  D.progVeri = {
    orman: ormanVerisi({ gelisim: g, beceriTanim: A.beceri, ayIcerik: A.ayIcerik, bolum: progBolum('orman'), aylar }),
    degerler: degerlerVerisi({ gelisim: g, program: A.deger, gozlemler, ogrenciId, bolum: progBolum('degerler'), alanlar: D.mufredat.degerler?.alanlar, aylar }),
    ingilizce: ingilizceVerisi({ program: A.ing, bolum: progBolum('ingilizce'), alanlar: D.mufredat.ingilizce?.alanlar, aylar })
  };
}

function _programCiz(p) {
  const st = P().state, pr = PROGRAM_RAPORLARI[p], Pr = D.prog[p], v = D.progVeri[p], b = progBolum(p);
  const ad = D.secili.ad.split(' ')[0];
  const duz = programDuzenler(st, p), dis = duz ? '' : ' disabled';
  let no = 0; const N = () => ++no;
  const kareler = (Pr.kareler || []).map(sec => { const k = b?.kayitlar.find(x => x.anahtar === sec.anahtar); const url = k ? kartFotosu(b, k, sec) : ''; return k && url ? { k, url } : null; }).filter(Boolean);
  let ozel = '';
  if (p === 'orman') {
    ozel = `<div class="dr-kutu"><h4><i class="no">${N()}</i>Beceri rozetleri</h4><p class="dr-ip">ZEKY'deki orman beceri kayıtlarından gelir; değiştirmek için ZEKY › Orman becerileri.</p>
      ${v.beceriler.map(x => `<div class="dr-sat" style="grid-template-columns:1fr auto;display:grid;align-items:center"><span>${esc(x.ad)} <small style="font-weight:400;color:var(--gray-500)">${esc(x.aciklama)}</small></span><span class="dr-pill" style="background:${x.kademe === 3 ? '#2D5E3E' : x.kademe ? '#5C8B5A' : '#C9D1CB'}">${esc(KADEME_AD[x.kademe])}</span></div>`).join('')}</div>
      <div class="dr-kutu"><h4><i class="no">${N()}</i>Oturum notlarından seçin</h4><p class="dr-ip">Haftalık orman oturumlarında yazılan notlardan en fazla 3 tanesini rapora alın.</p>
      ${v.notlar.length ? `<div class="dr-ciplr">${v.notlar.map(n => `<button type="button" data-pnot="${esc(n.id)}" aria-pressed="${Pr.notSec.includes(n.id)}"${dis}><b>${esc(n.etiket)}:</b> ${esc(n.kanit || n.soz)}</button>`).join('')}</div>` : '<p class="dr-ip" style="margin:0">Bu dönem oturum notu yazılmamış.</p>'}</div>`;
  } else if (p === 'degerler') {
    const renk = { S: '#8A9691', T: '#B8860B', U: '#2D7A2D' };
    ozel = `<div class="dr-kutu"><h4><i class="no">${N()}</i>Ayın değerleri</h4><p class="dr-ip">Aylık değer gözlemleri portal ve ZEKY kayıtlarından gelir. Bu ay gözlediğiniz davranışları işaretleyin.</p>
      ${v.aylar.length ? v.aylar.map(a => `<div class="dr-sat"><span><i style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${esc(a.deger.renk)};margin-right:6px"></i>${esc(a.ad)} · ${esc(a.deger.ad)}
        <span class="dr-pill" style="background:${a.durum ? renk[a.durum] : '#C9D1CB'};margin-left:6px">${a.durum ? DEGER_AD[a.durum] : 'Gözlem yok'}</span></span>
        ${a.deger.davranislar.length ? `<div class="dr-ciplr">${a.deger.davranislar.map((t, i) => `<button type="button" data-pdav="${a.ay}" data-i="${i}" aria-pressed="${(Pr.davranislar[String(a.ay)] || []).includes(i)}"${dis}>${esc(t)}</button>`).join('')}</div>` : ''}</div>`).join('')
        : '<p class="dr-ip" style="margin:0">Bu dönem için değerler programında ay tanımlı değil.</p>'}</div>`;
  } else {
    ozel = `<div class="dr-kutu"><h4><i class="no">${N()}</i>Sözcük çantası</h4><p class="dr-ip">Her sözcüğe dokunarak değiştirin: henüz değil → anlıyor → söylüyor. Sözcükler İngilizce programındaki bu dönemin ünitelerinden gelir.</p>
      ${v.uniteler.length ? v.uniteler.map(u => `<div class="dr-sat"><span>${esc(u.ad)} <small style="font-weight:400;color:var(--gray-500)">${esc(u.aylar.map(x => AY_AD[x]).join(', '))}</small></span>
        <div class="dr-ciplr">${u.kelimeler.map(k => { const d = Number(Pr.kelimeler[k.en]) || 0; return `<button type="button" class="dr-kel k${d}" data-pkel="${esc(k.en)}" title="${esc(k.tr)}"${dis}>${esc(k.en)} · ${KELIME_AD[d]}</button>`; }).join('')}</div></div>`).join('')
        : '<p class="dr-ip" style="margin:0">Bu dönem için İngilizce programında ünite tanımlı değil (ZEKY › İngilizce programı).</p>'}</div>
      <div class="dr-kutu"><h4><i class="no">${N()}</i>Kullandığı kalıplar</h4>${v.uniteler.flatMap(u => u.yapilar).length ? `<div class="dr-ciplr">${[...new Set(v.uniteler.flatMap(u => u.yapilar))].map(y => `<button type="button" data-pkal="${esc(y)}" aria-pressed="${Pr.kaliplar.includes(y)}"${dis}>${esc(y)}</button>`).join('')}</div>` : '<p class="dr-ip" style="margin:0">Ünitelerde kalıp tanımlı değil.</p>'}</div>
      <div class="dr-kutu"><h4><i class="no">${N()}</i>Dil becerileri</h4>${ING_BECERILER.map(([k, t]) => `<div class="dr-sat"><span>${t}</span><div class="dr-seg">${DUZEY.map((dz, i) => `<button type="button" data-pbec="${k}" data-v="${i + 1}" aria-pressed="${Number(Pr.beceriler[k]) === i + 1}"${dis}>${dz}</button>`).join('')}</div></div>`).join('')}</div>`;
  }
  const oto = programOtomatikOzet(p, ad, v, Pr);
  KOK.innerHTML = `${ustBar(Pr.durum === 'tamam' ? 'tamam' : 'taslak', Pr.durum === 'tamam' ? 'Tamamlandı' : 'Hazırlanıyor')}
  <div class="dr-duzen${D.onz ? ' onz' : ''}">
  <aside class="dr-panel" id="drPanel">
    ${duz ? '' : '<div class="dr-kutu"><p class="dr-ip" style="margin:0">Bu raporu yalnızca okuyabilirsiniz.</p></div>'}
    <div class="dr-kutu"><h4><i class="no">${N()}</i>${esc(pr.baslik)}</h4>
      <p class="dr-ip">${esc(pr.unvan)}, sınıf öğretmenleri ya da koordinatör hazırlar. Özeti ana raporun "Doğada, değerlerde ve yeni bir dilde" sayfasına da gider.</p>
      <label class="e" for="drPHaz">Hazırlayan (raporda ve imzada görünür)</label><input type="text" id="drPHaz" maxlength="120" value="${esc(Pr.hazirlayan)}"${dis}></div>
    <div class="dr-kutu"><h4><i class="no">${N()}</i>Fotoğraflar</h4><p class="dr-ip">En fazla 3 fotoğraf. İlki kapakta görünür.</p>
      ${duz ? '<button class="dr-btn tam" id="drPDoldur" style="margin-bottom:8px">Eğitim kayıtlarından tek tıkla doldur</button>' : ''}
      ${kareler.length ? `<div class="dr-pkr">${kareler.map(({ k, url }, i) => `<span><img src="${esc(url)}" alt=""><em>${i + 1}. ${esc(k.ders)}</em></span>`).join('')}</div>` : '<p class="dr-ip" style="margin:0">Fotoğraf seçilmedi.</p>'}
      ${duz ? `<button type="button" class="dr-btn ikincil tam" data-pkare="${p}" style="margin-top:8px">Fotoğrafları seç / değiştir</button>` : ''}</div>
    ${ozel}
    <div class="dr-kutu"><h4><i class="no">${N()}</i>Kazanımlar</h4><p class="dr-ip" style="margin:0">Gözlem kayıtlarından otomatik gelir: ${v.s.n} kazanım · ${v.s.U} bağımsız · ${v.s.T} pekiştiriyor · ${v.s.S} tanıştı.</p></div>
    <div class="dr-kutu"><h4><i class="no">${N()}</i>Yazılar</h4>
      <label class="e" for="drPNot">${esc(pr.unvan)}nin notu</label><textarea id="drPNot" rows="5" maxlength="4000"${dis}>${esc(Pr.not)}</textarea>
      <label class="e" for="drPOzet">Ana rapora giden özet</label><textarea id="drPOzet" rows="3" maxlength="600" placeholder="${esc(oto)}"${dis}>${esc(Pr.ozet)}</textarea>
      <p class="dr-ip" style="margin:4px 0 0">Boş bırakırsanız gri yazan otomatik özet kullanılır.</p></div>
    <div class="dr-kutu"><h4><i class="no">${N()}</i>Durum</h4>
      <p class="dr-ip">${Pr.durum === 'tamam' ? 'Tamamlandı. Özeti ana raporda görünüyor.' : 'Hazırlanıyor. Kaydedilen her değişiklikle özeti ana raporda güncellenir.'}</p>
      ${duz ? `<div class="dr-eylem"><button class="dr-btn ikincil" data-pkaydet="1">Şimdi kaydet</button><button class="dr-btn ${Pr.durum === 'tamam' ? 'turuncu' : 'yesil'}" data-pdurum="${Pr.durum === 'tamam' ? 'taslak' : 'tamam'}">${Pr.durum === 'tamam' ? 'Düzenlemeye geri aç' : 'Raporu tamamla'}</button></div>` : ''}
      <div class="dr-kayit${D.progKayitHata ? ' hata' : ''}" id="drKayitDurum">${progKayitMetni(p)}</div></div>
  </aside>
  <section class="dr-onizle" id="drOnizle" aria-label="Rapor önizlemesi"></section></div>`;
  progOnizle(p);
  ortakBagla();
  const panel = $('drPanel');
  const doldur = $('drPDoldur');
  if (doldur) doldur.onclick = () => { D.prog[p] = programTekTikla(Pr, b, v, p); P()?.toast?.('Fotoğraflar ve notlar eğitim kayıtlarından dolduruldu.', 'success'); progDegisti(p, true); };
  $('drOnizle').addEventListener('click', e => { const t = e.target.closest('[data-pkare]'); if (t) kareSecimPenceresi(t.dataset.pkare); });
  panel.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t || t.disabled) return; const d = t.dataset, X = D.prog[p];
    const tog = (arr, val) => arr.includes(val) ? arr.filter(x => x !== val) : [...arr, val];
    if (d.pkare) { kareSecimPenceresi(p); return; }
    if (d.pnot) { if (!X.notSec.includes(d.pnot) && X.notSec.length >= 3) { P()?.toast?.('En fazla 3 not seçebilirsiniz.', 'warning'); return; } X.notSec = tog(X.notSec, d.pnot); }
    else if (d.pdav) { const k = String(d.pdav); X.davranislar = { ...X.davranislar, [k]: tog(X.davranislar[k] || [], Number(d.i)) }; }
    else if (d.pkel) { X.kelimeler = { ...X.kelimeler, [d.pkel]: ((Number(X.kelimeler[d.pkel]) || 0) + 1) % 3 }; }
    else if (d.pkal) { X.kaliplar = tog(X.kaliplar, d.pkal); }
    else if (d.pbec) { X.beceriler = { ...X.beceriler, [d.pbec]: Number(X.beceriler[d.pbec]) === +d.v ? 0 : +d.v }; }
    else if (d.pkaydet) { progKaydet(p); return; }
    else if (d.pdurum) { X.durum = d.pdurum; progKaydet(p, true); return; }
    else return;
    progDegisti(p, true);
  });
  panel.addEventListener('input', e => {
    const t = e.target, X = D.prog[p];
    if (t.id === 'drPHaz') X.hazirlayan = t.value; else if (t.id === 'drPNot') X.not = t.value; else if (t.id === 'drPOzet') X.ozet = t.value; else return;
    progDegisti(p, false);
  });
}
function progKayitMetni(p) {
  if (D.progKayitHata) return 'Kaydedilemedi: ' + esc(D.progKayitHata);
  if (D.kirli) return 'Kaydedilmemiş değişiklik var…';
  if (D.kayitZamani) return 'Kaydedildi · ' + D.kayitZamani.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  return D.progYeni[p] ? 'Henüz kaydedilmedi.' : '';
}
function progOnizle(p) {
  const el = $('drOnizle'); if (!el) return;
  el.innerHTML = programRaporuHtml({ program: p, veri: D.progVeri[p], P: D.prog[p], bolum: progBolum(p), ogrenci: ogrenciBilgi(), rapor: D.rapor || D.prog[p], ayar: D.ayar, duzenle: programDuzenler(P().state, p) });
  const k = $('drKayitDurum'); if (k) { k.innerHTML = progKayitMetni(p); k.classList.toggle('hata', !!D.progKayitHata); }
}
function progDegisti(p, yeniden) {
  D.kirli = true; D.progKayitHata = '';
  if (yeniden) duzenCiz(); else progOnizle(p);
  clearTimeout(D.otoZaman);
  D.otoZaman = setTimeout(() => kaydet(), 1500);
}
function progKaydet(p, durumDegisti = false) {
  clearTimeout(D.otoZaman);
  _kayitZinciri = _kayitZinciri.then(() => _progKaydet(p, durumDegisti));
  return _kayitZinciri;
}
async function _progKaydet(p, durumDegisti) {
  if (!programDuzenler(P().state, p)) return;
  const X = D.prog[p], id = programRaporId(X.ogrenciId, X.donem, X.yariyil, p);
  const veri = progTemizle({ ...X, tur: p, durum: X.durum === 'tamam' ? 'tamam' : 'taslak' });
  try {
    await D.kaynak.raporYaz(id, veri, D.progYeni[p]);
    D.progYeni[p] = false; D.kirli = false; D.kayitZamani = new Date();
    D.raporlar[id] = { ...veri, guncellendi: { toDate: () => new Date() } };
    if (durumDegisti) { P()?.toast?.(veri.durum === 'tamam' ? `${PROGRAM_RAPORLARI[p].baslik} tamamlandı.` : 'Rapor yeniden düzenlemeye açıldı.', 'success'); duzenCiz(); }
    else if (D.sekme === p) progOnizle(p);
  } catch (e) {
    console.error('program raporu kaydedilemedi', e);
    D.progKayitHata = e?.code === 'permission-denied' ? 'yetki yok (güvenlik kuralı henüz yayınlanmamış olabilir)' : (e?.code || e?.message || 'hata');
    if (D.sekme === p) progOnizle(p);
  }
}
// Program raporu fotoğrafları: en fazla 3, sırayla numaralanır
function kareSecimPenceresi(p) {
  const b = progBolum(p), X = D.prog[p]; if (!b || !programDuzenler(P().state, p)) return;
  $('drSecim')?.remove();
  const dlg = document.createElement('dialog'); dlg.id = 'drSecim'; dlg.className = 'dr-dlg';
  const tarih = t => t ? t.split('-').reverse().join('.') : '';
  const ciz = () => {
    const fotolu = b.kayitlar.filter(k => (k.fotolar || []).length);
    const sira = f => X.kareler.findIndex(s => s.foto === f.id);
    dlg.innerHTML = `<form method="dialog" class="dr-dlg-ic">
      <header><div><small style="color:${PROGRAM_RAPORLARI[p].renk}">${esc(PROGRAM_RAPORLARI[p].baslik)}</small><h3>Fotoğrafları seç (en fazla 3)</h3></div><button value="kapat" class="dr-x" aria-label="Kapat">✕</button></header>
      <div class="dr-dlg-govde">
        ${fotolu.length ? fotolu.map(k => `<div class="dr-calisma"><div class="dr-cb"><b>${esc(k.ders)}</b><small>${ASAMA[k.durum].ad} · ${k.fotolar.length} fotoğraf</small></div><div class="dr-fg">${k.fotolar.map(f => { const i = sira(f);
          return `<button type="button" class="dr-fb" data-an="${esc(k.anahtar)}" data-foto="${esc(f.id)}" aria-pressed="${i > -1}"><img src="${esc(f.url)}" alt="" loading="lazy">${i > -1 ? `<i class="dr-no">${i + 1}</i>` : ''}<span><b>${esc(k.ders)}</b><small>${[f.asama && ASAMA[f.asama] ? ASAMA[f.asama].ad : '', tarih(f.tarih)].filter(Boolean).join(' · ')}</small></span></button>`; }).join('')}</div></div>`).join('')
          : '<p class="dr-ip">Bu programda bu dönem onaylı fotoğraflı gözlem yok.</p>'}
        ${b.bekleyenFoto ? `<p class="dr-ip dr-uyari">${b.bekleyenFoto} fotoğraf galeri onayı bekliyor; onaylanınca burada görünür.</p>` : ''}
        <div class="dr-yeni"><b>Yeni fotoğraf mı eklemek istiyorsunuz?</b><span>Soldaki menüden <b>Eğitim</b> ekranında ${esc(PROGRAM_RAPORLARI[p].ad)} için fotoğraflı gözlem girin; onaylanınca "Listeyi yenile"ye basın.</span>
          <button type="button" class="dr-btn ikincil dr-kucuk" data-yenile="1">Listeyi yenile</button></div>
      </div>
      <footer><button type="button" class="dr-btn ikincil" data-temizle="1">Seçimi temizle</button><button value="kapat" class="dr-btn">Tamam</button></footer></form>`;
  };
  ciz();
  dlg.addEventListener('click', async e => {
    if (e.target === dlg) { dlg.close(); return; }
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.yenile) {
      t.disabled = true; t.textContent = 'Yenileniyor…';
      try { await veriYukle(D.secili.id); Object.assign(b, progBolum(p) || {}); ciz(); duzenCiz(); }
      catch (er) { P()?.toast?.('Yenilenemedi: ' + (er?.code || er?.message), 'error'); t.disabled = false; t.textContent = 'Listeyi yenile'; }
      return;
    }
    if (t.dataset.temizle) { X.kareler = []; ciz(); progDegisti(p, true); return; }
    if (!t.dataset.foto) return;
    const i = X.kareler.findIndex(s => s.foto === t.dataset.foto);
    if (i > -1) X.kareler = X.kareler.filter((_, j) => j !== i);
    else if (X.kareler.length >= 3) { P()?.toast?.('En fazla 3 fotoğraf seçebilirsiniz; önce birini kaldırın.', 'warning'); return; }
    else X.kareler = [...X.kareler, { anahtar: t.dataset.an, foto: t.dataset.foto }];
    ciz(); progDegisti(p, true);
  });
  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
}

// ── Resim / çalışma seçme penceresi
// Fotoğraflı çalışmalar (her fotoğraf ayrı), kazanımsız eğitim fotoğrafları (yalnız resmi değiştirir),
// fotoğrafsız çalışmalar. Seçim: secimler[bolumId] = {anahtar, foto}.
function secimPenceresi(bolumId) {
  const b = D.bolumler.find(x => x.id === bolumId); if (!b) return;
  const R = D.rapor; if (!duzenleyebilirMi(P().state, R.durum)) return;
  $('drSecim')?.remove();
  const dlg = document.createElement('dialog'); dlg.id = 'drSecim'; dlg.className = 'dr-dlg';
  const ciz = () => {
    const sec = secimOku(R, b.id);
    const seciliUrl = sec.anahtar ? kartFotosu(b, b.kayitlar.find(k => k.anahtar === sec.anahtar), sec) : '';
    const fotolu = b.kayitlar.filter(k => (k.fotolar || []).length);
    const fotosuz = b.kayitlar.filter(k => !(k.fotolar || []).length);
    const tarih = t => t ? t.split('-').reverse().join('.') : '';
    const fotoBtn = (k, f) => `<button type="button" class="dr-fb" data-an="${esc(k ? k.anahtar : '')}" data-foto="${esc(f.id)}" aria-pressed="${sec.anahtar === (k ? k.anahtar : sec.anahtar) && f.url === seciliUrl}">
      <img src="${esc(f.url)}" alt="" loading="lazy"><span><b>${esc(k ? k.ders : (f.ders || 'Eğitim fotoğrafı'))}</b><small>${[f.asama && ASAMA[f.asama] ? ASAMA[f.asama].ad : '', tarih(f.tarih)].filter(Boolean).join(' · ')}</small></span></button>`;
    dlg.innerHTML = `<form method="dialog" class="dr-dlg-ic">
      <header><div><small style="color:${esc(b.renk)}">${esc(b.ad)}</small><h3>Resim ve çalışma seç</h3></div><button value="kapat" class="dr-x" aria-label="Kapat">✕</button></header>
      <div class="dr-dlg-govde">
        ${fotolu.length ? `<h4>Fotoğraflı çalışmalar</h4><p class="dr-ip">Bir fotoğrafa dokunun: hem çalışma hem resim değişir.</p>
          ${fotolu.map(k => `<div class="dr-calisma"><div class="dr-cb"><b>${esc(k.ders)}</b><small>${ASAMA[k.durum].ad} · ${k.fotolar.length} fotoğraf</small></div><div class="dr-fg">${k.fotolar.map(f => fotoBtn(k, f)).join('')}</div></div>`).join('')}` : ''}
        ${(b.ekFotolar || []).length ? `<h4>Diğer eğitim fotoğrafları</h4><p class="dr-ip">Belirli bir çalışmaya bağlı değil; seçerseniz çalışma aynı kalır, yalnız resim değişir.</p>
          <div class="dr-fg">${b.ekFotolar.map(f => fotoBtn(null, f)).join('')}</div>` : ''}
        ${fotosuz.length ? `<h4>Fotoğrafsız çalışmalar</h4><div class="dr-ciplr">${fotosuz.map(k => `<button type="button" data-an="${esc(k.anahtar)}" data-foto="" aria-pressed="${sec.anahtar === k.anahtar}">${esc(k.ders)} · ${ASAMA[k.durum].ad}</button>`).join('')}</div>` : ''}
        ${b.bekleyenFoto ? `<p class="dr-ip dr-uyari">${b.bekleyenFoto} fotoğraf galeri onayı bekliyor; onaylanınca burada görünür.</p>` : ''}
        ${!b.kayitlar.length ? '<p class="dr-ip">Bu alanda bu dönem gözlem kaydı yok.</p>' : ''}
        <div class="dr-yeni"><b>Yeni çalışma ya da fotoğraf mı eklemek istiyorsunuz?</b>
          <span>Soldaki menüden <b>Eğitim</b> ekranını açın, ${esc(D.secili.ad.split(' ')[0])} için bu alanda fotoğraflı gözlem girin. Fotoğraf onaylandıktan sonra "Listeyi yenile"ye basın.</span>
          <button type="button" class="dr-btn ikincil dr-kucuk" data-yenile="1">Listeyi yenile</button></div>
      </div>
      <footer>${sec.anahtar ? '<button type="button" class="dr-btn ikincil" data-koyma="1">Bu alanı rapora koyma</button>' : '<span></span>'}<button value="kapat" class="dr-btn">Tamam</button></footer></form>`;
  };
  ciz();
  dlg.addEventListener('click', async e => {
    if (e.target === dlg) { dlg.close(); return; }
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.yenile) {
      t.disabled = true; t.textContent = 'Yenileniyor…';
      try { await veriYukle(D.rapor.ogrenciId); const yeni = D.bolumler.find(x => x.id === bolumId); if (yeni) Object.assign(b, yeni); ciz(); onizleCiz(); duzenCiz(); }
      catch (er) { P()?.toast?.('Yenilenemedi: ' + (er?.code || er?.message), 'error'); t.disabled = false; t.textContent = 'Listeyi yenile'; }
      return;
    }
    if (t.dataset.koyma) { R.secimler = secimYaz(R, b.id, ''); delete R.cumleler[b.id]; dlg.close(); degisti(true); return; }
    if (!('an' in t.dataset)) return;
    const oncekiAnahtar = secimOku(R, b.id).anahtar;
    const anahtar = t.dataset.an || oncekiAnahtar;
    if (!anahtar) { P()?.toast?.('Önce bu alandan bir çalışma seçin; sonra resmi değiştirebilirsiniz.', 'warning'); return; }
    R.secimler = secimYaz(R, b.id, anahtar, t.dataset.foto || '');
    if (anahtar !== oncekiAnahtar) delete R.cumleler[b.id];
    ciz(); degisti(true);
  });
  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
}

export function panelKur(kokId = 'donemRaporuKok', secenek = {}) {
  KOK = document.getElementById(kokId);
  if (!KOK) return null;
  const st = secenek.state || P()?.state || {};
  if (!yetkiliMi(st)) { KOK.innerHTML = '<div class="dr-bos2">Bu bölüme erişim yetkiniz yok.</div>'; return null; }
  stilEkle();
  D.kaynak = secenek.kaynak || D.kaynak || varsayilanKaynak();
  if (D.gorunum === 'duzen' && D.rapor) duzenCiz(); else listeYukle();
  return { listeYukle };
}
export const _test = { D, sayac, basHarfler };

// ═══════════════════════════════════════════════════════════════════
// EKSİK DERS GÖRÜNÜMÜ — moduller/eksik-dersler.js
// Eğitim modülünün yönetim sekmesi. ZEKY yonetim-eksik-dersler.html ile aynı
// veri ve aynı hesap (js/eksik-dersler.mjs, ZEKY'de birebir kopya).
//
// Yalnız kurucu, müdür, müdür yardımcısı ve eğitim koordinatörü görür;
// veliye ve öğretmene gösterilmez (4 Ara 2026 kararı). Salt okunurdur.
// Bireysel takip aracıdır (5 Ara 2026): çocuklar karşılaştırılmaz, performansa göre
// sıralanmaz; çocuklar sınıf + ada, dersler müfredat sırasına göre listelenir.
// Okuma: ogrenciler (portal belleği), mufredatlar/{program}, ogrenciGelisim/{id},
// ayarlar/degerlerPlusKatilim. Öğrenci sayısı kadar okuma yapar; sonuç
// oturum boyunca bellekte tutulur, "Yenile" ile tazelenir.
//
// Kullanım: m.panelKur("eksikDersKok")
// ═══════════════════════════════════════════════════════════════════
import { eksikDersAnalizi, notrSira, EKSIK_DERS_ROLLERI, AYLIK_PROGRAMLAR,
  alanDagilimi, sinifAlanDagilimi, alanOzetMetni, radarSvg, OZET_SIRALARI, ozetSirala } from '../js/eksik-dersler.mjs?v=3';

const P = () => window.PortalAPI;

export const PROGRAMLAR = [
  { id: 'montessori', ad: 'Montessori', renk: '#4A7C59' },
  { id: 'orman', ad: 'Orman Okulu', renk: '#5C8B5A' },
  { id: 'degerler', ad: 'Değerler', renk: '#7B5EA7' },
  { id: 'ingilizce', ad: 'İngilizce', renk: '#2E5C8A' },
  { id: 'degerlerPlus', ad: 'Değerler+', renk: '#B8860B' }
];

export function esc(d) {
  return String(d ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function yetkiliMi(state = P()?.state || {}) {
  return !!state.isAdmin || EKSIK_DERS_ROLLERI.includes(String(state.rol || ''));
}

const STIL = `
.ed-hero{background:linear-gradient(135deg,#4C1D95 0%,#6D28D9 100%);border-radius:20px;padding:24px 28px;margin-bottom:16px;color:#fff;display:flex;justify-content:space-between;gap:20px;flex-wrap:wrap;position:relative;overflow:hidden}
.ed-hero:before{content:"";position:absolute;top:-40%;right:-8%;width:320px;height:320px;background:radial-gradient(circle,rgba(255,255,255,.1) 0%,transparent 70%);pointer-events:none}
.ed-hero>*{position:relative}
.ed-etiket{font-size:11px;font-weight:700;letter-spacing:1.6px;opacity:.85;display:flex;align-items:center;gap:6px}
.ed-hero h2{font-family:var(--font-display);font-weight:650;font-size:26px;margin:6px 0;letter-spacing:-.02em}
.ed-hero p{margin:0;opacity:.92;font-size:13.5px;max-width:620px;line-height:1.55}
.ed-sayilar{display:flex;gap:10px;flex-wrap:wrap;align-self:center}
.ed-sayi{background:rgba(255,255,255,.13);border-radius:14px;padding:12px 16px;min-width:112px;text-align:center}
.ed-sayi b{display:block;font-family:var(--font-display);font-size:26px;line-height:1.1}
.ed-sayi span{font-size:11px;opacity:.88;line-height:1.3;display:block;margin-top:3px}
.ed-sayi.vurgu{background:#fff;color:#4C1D95}
.ed-arac{background:#fff;border:1px solid #EDEEF3;border-radius:16px;padding:14px 16px;margin-bottom:14px;display:flex;flex-direction:column;gap:12px;box-shadow:var(--shadow-sm)}
.ed-satir{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.ed-satir .lbl{font-size:11px;font-weight:700;letter-spacing:.06em;color:var(--gray-500);min-width:64px;text-transform:uppercase}
.ed-cip{border:1px solid #DDE1EC;background:#fff;border-radius:999px;padding:7px 13px;font:inherit;font-size:12.5px;font-weight:600;color:var(--ink-soft);cursor:pointer;display:inline-flex;align-items:center;gap:6px}
.ed-cip i.n{width:8px;height:8px;border-radius:50%;display:inline-block}
.ed-cip.aktif{background:var(--green-primary);border-color:var(--green-primary);color:#fff}
.ed-arac select,.ed-arac input[type=search]{height:36px;border:1px solid #DDE1EC;border-radius:10px;padding:0 10px;font:inherit;font-size:13px;color:var(--ink);background:#fff}
.ed-arac input[type=search]{flex:1;min-width:200px}
.ed-btn{border:1px solid #DDE1EC;background:#fff;border-radius:10px;padding:8px 13px;font:inherit;font-size:13px;font-weight:700;color:var(--green-primary);cursor:pointer;display:inline-flex;align-items:center;gap:6px}
.ed-kutu{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;color:var(--ink-soft);font-weight:600;cursor:pointer}
.ed-sekme{display:inline-flex;background:#ECEEF6;border-radius:12px;padding:3px;margin-bottom:14px;flex-wrap:wrap}
.ed-sekme button{border:0;background:none;border-radius:9px;padding:8px 15px;font:inherit;font-size:13px;font-weight:700;color:var(--gray-500);cursor:pointer}
.ed-sekme button.aktif{background:#fff;color:var(--green-primary);box-shadow:0 1px 3px rgba(30,41,90,.1)}
.ed-kart{background:#fff;border:1px solid #EDEEF3;border-radius:16px;box-shadow:var(--shadow-sm)}
.ed-matris{overflow:auto;max-height:calc(100vh - 260px);border-radius:16px}
.ed-matris table{border-collapse:separate;border-spacing:0;font-size:12px}
.ed-matris thead th{position:sticky;top:0;background:#fff;z-index:2;border-bottom:1px solid #EDEEF3;padding:8px 2px;vertical-align:bottom}
.ed-matris thead th.ders{left:0;z-index:3;text-align:left;padding-left:14px;min-width:280px;font-size:11px;color:var(--gray-500);letter-spacing:.06em}
.ed-matris thead th .ad{writing-mode:vertical-rl;transform:rotate(180deg);font-weight:600;color:var(--ink-soft);font-size:11.5px;max-height:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin:0 auto}
.ed-matris thead th.toplam{min-width:74px;font-size:10.5px;color:var(--gray-500)}
.ed-matris td{padding:2px;text-align:center;border-bottom:1px solid #F3F4F8}
.ed-matris td.ders{position:sticky;left:0;background:#fff;z-index:1;text-align:left;padding:6px 10px 6px 14px;min-width:280px;max-width:340px;border-right:1px solid #EDEEF3}
.ed-matris td.ders b{font-weight:600;color:var(--ink);display:block;line-height:1.35}
.ed-matris td.ders small{color:var(--gray-500);font-size:11px}
.ed-matris tr.alan td{background:#F7F8FC;font-weight:700;color:var(--ink);text-align:left;padding:8px 14px;font-size:12.5px;position:sticky;left:0}
.ed-matris tr.alan td i.n{width:9px;height:9px;border-radius:3px;display:inline-block;margin-right:7px;vertical-align:0}
.ed-h{width:30px;height:26px;border-radius:7px;display:inline-flex;align-items:center;justify-content:center;font-weight:700;font-size:11px;position:relative}
.ed-h.U{background:#2F855A;color:#fff}.ed-h.T{background:#DCE4FA;color:#2B3674}.ed-h.S{background:#FCEFC7;color:#8A6200}
.ed-h.yok{background:#F1F2F7;color:#B5BBCB}
.ed-matris td.toplam{font-weight:700;color:var(--ink-soft);font-size:12px}
.ed-lejant{display:flex;gap:14px;flex-wrap:wrap;align-items:center;font-size:11.5px;color:var(--gray-500);padding:12px 16px;border-top:1px solid #EDEEF3}
.ed-lejant span{display:inline-flex;align-items:center;gap:6px}
.ed-lejant .ed-h{width:22px;height:18px;font-size:10px}
.ed-izgara{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:12px}
.ed-dk{padding:14px 16px;display:flex;flex-direction:column;gap:8px;border-left:4px solid var(--c,#5A6ACF)}
.ed-dk h4{font-family:var(--font-display);font-size:14.5px;font-weight:650;color:var(--ink);margin:0;line-height:1.35}
.ed-dk .alt{font-size:11.5px;color:var(--gray-500);margin-top:-4px}
.ed-rz{display:flex;flex-wrap:wrap;gap:5px}
.ed-rz span{font-size:11px;font-weight:700;border-radius:999px;padding:3px 9px;background:#F1F2F7;color:var(--ink-soft)}
.ed-rz .yok{background:#F1F2F7;color:var(--ink-soft)}.ed-rz .tarih{background:#EEF1FB;color:#2B3674}
.ed-adlar{display:flex;flex-wrap:wrap;gap:5px}
.ed-adlar span{font-size:12px;font-weight:600;border-radius:8px;padding:3px 8px;background:#F4F5F9;color:var(--ink-soft)}
.ed-grup{font-size:11px;font-weight:700;letter-spacing:.04em;color:var(--gray-500);text-transform:uppercase;margin-top:2px}
.ed-liste{font-size:12.5px;max-height:220px;overflow:auto;border-top:1px dashed #E3E6EF;padding-top:6px}
.ed-liste div{display:flex;justify-content:space-between;gap:10px;padding:4px 0;border-bottom:1px dashed #F0F1F6}
.ed-liste div span:last-child{color:var(--gray-500);font-size:11.5px;flex-shrink:0}
.ed-isi{overflow:auto;padding:14px 16px}
.ed-isi table{border-collapse:separate;border-spacing:4px}
.ed-isi th{font-size:11px;color:var(--gray-500);font-weight:700;padding:4px 6px;text-align:center;max-width:120px}
.ed-isi td.ad{font-size:12.5px;font-weight:600;color:var(--ink);white-space:nowrap;padding-right:10px}
.ed-isi td.ad small{display:block;font-weight:500;color:var(--gray-500);font-size:11px}
.ed-isi td.h{border-radius:9px;text-align:center;font-weight:700;font-size:12.5px;padding:9px 6px;min-width:70px;background:#F4F5F9;color:var(--ink-soft)}
.ed-not{font-size:12px;color:var(--ink-soft);line-height:1.6;background:#fff;border:1px solid #EDEEF3;border-radius:14px;padding:12px 16px;margin-top:14px}
.ed-uyari{display:flex;gap:12px;align-items:flex-start;background:#FFF7E6;border:1px solid #F5D48A;color:#7A4E00;border-radius:14px;padding:12px 16px;margin-bottom:14px;font-size:13px;line-height:1.55}
.ed-uyari>div{flex:1}
.ed-uyari .ed-adlar span{background:#fff;color:#7A4E00}
.ed-sayi sup{font-size:13px;opacity:.85}
.ed-radar-izgara{display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:12px}
.ed-radar{padding:16px 18px;display:flex;flex-direction:column;gap:10px}
.ed-radar h4{font-family:var(--font-display);font-size:15px;font-weight:650;color:var(--ink);margin:0}
.ed-radar .alt{font-size:12px;color:var(--gray-500);margin-top:-6px}
.ed-radar .grafik{display:flex;justify-content:center}
.ed-radar .ozet{font-size:13px;line-height:1.6;color:var(--ink-soft);background:#F7F9F7;border-radius:12px;padding:10px 12px}
.ed-radar table{width:100%;border-collapse:collapse;font-size:12px}
.ed-radar th{font-size:10.5px;color:var(--gray-500);font-weight:700;text-align:right;padding:4px 6px;border-bottom:1px solid #EDEEF3}
.ed-radar th:first-child,.ed-radar td:first-child{text-align:left}
.ed-radar td{padding:5px 6px;text-align:right;border-bottom:1px dashed #F0F1F6;color:var(--ink-soft)}
.ed-radar select{height:36px;border:1px solid #DDE1EC;border-radius:10px;padding:0 10px;font:inherit;font-size:13px;background:#fff;max-width:100%}
.ed-ozet{overflow:auto}
.ed-ozet table{width:100%;border-collapse:collapse;font-size:12.5px}
.ed-ozet th{font-size:10.5px;color:var(--gray-500);font-weight:700;letter-spacing:.04em;text-transform:uppercase;text-align:right;padding:10px 10px;border-bottom:1px solid #EDEEF3;white-space:nowrap}
.ed-ozet th.sol,.ed-ozet td.sol{text-align:left}
.ed-ozet td{padding:8px 10px;text-align:right;border-bottom:1px solid #F3F4F8;color:var(--ink-soft);white-space:nowrap}
.ed-ozet td.ad{font-weight:600;color:var(--ink)}
.ed-ozet tr.sinif td{background:#F7F8FC;font-weight:700;color:var(--ink);text-align:left}
.ed-ozet .oran{display:inline-flex;align-items:center;gap:8px;justify-content:flex-end;min-width:150px}
.ed-ozet .oran i{display:inline-block;width:90px;height:7px;border-radius:4px;background:#ECEEF6;overflow:hidden}
.ed-ozet .oran i b{display:block;height:100%;background:#5A6ACF;border-radius:4px}
.ed-ozet-ust select{height:34px;border:1px solid #DDE1EC;border-radius:10px;padding:0 8px;font:inherit;font-size:12.5px;color:var(--ink);background:#fff}
.ed-ozet-ust{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:12px 14px;border-bottom:1px solid #EDEEF3;font-size:12.5px;color:var(--ink-soft)}
.ed-bos{padding:40px 20px;text-align:center;color:var(--gray-500);font-size:13.5px}
.ed-gizli{display:inline-flex;align-items:center;gap:6px;background:rgba(255,255,255,.16);border-radius:999px;padding:4px 10px;font-size:11.5px;font-weight:600;margin-top:10px}
@media(max-width:700px){.ed-hero{padding:18px}.ed-hero h2{font-size:21px}.ed-sayi{min-width:0;flex:1}.ed-matris{max-height:none}.ed-matris td.ders,.ed-matris thead th.ders{min-width:180px}}
`;

function stilEkle() {
  if (document.getElementById('eksikDersStil')) return;
  const st = document.createElement('style');
  st.id = 'eksikDersStil';
  st.textContent = STIL;
  document.head.appendChild(st);
}

// 'YYYY-MM-DD' -> '12.11.2026 · 23 gün önce' (yalnız bilgi; hüküm değildir)
export function tarihYaz(tb) {
  if (!tb || !tb.tarih) return '';
  const [y, a, g] = tb.tarih.split('-');
  const once = tb.gun === 0 ? 'bugün' : `${tb.gun} gün önce`;
  return `${g}.${a}.${y} · ${once}`;
}

function dagilimTablosu(d) {
  return `<table><thead><tr><th>Alan</th><th>Ders</th><th>Sunum kaydı</th><th>Tekrar / Ustalaştı</th><th>Ustalaştı</th></tr></thead><tbody>` +
    d.alanlar.filter(a => a.ders > 0).map(a => `<tr><td>${esc(a.ad)}</td><td>${a.ders}</td><td>%${a.kapsama}</td><td>%${a.pekisme}</td><td>%${a.ustalik}</td></tr>`).join('') +
    '</tbody></table>';
}

// Alan dağılımı: sınıf grafiği ve seçilen çocuğun kendi grafiği. Çocuk grafiğine
// sınıf çizgisi eklenmez; iki grafik ayrı kartlardadır.
export function alanDagilimiHtml({ program, sinif, alanlar, ogr, gelisimler, okunamayan = [], secCocuk = '', bugun = new Date() }) {
  if (AYLIK_PROGRAMLAR.includes(program)) {
    return '<div class="ed-kart"><div class="ed-bos">Aylık programlarda alanlar ay temalarıdır. Alan dağılımı grafiği Montessori ve Değerler+ gibi alanlara ayrılmış yıllık programlar için gösterilir.</div></div>';
  }
  const sd = sinifAlanDagilimi({ disiplin: program, alanlar, ogrenciler: ogr, gelisimler, bugun, okunamayan });
  const sinifSvg = radarSvg(sd, { baslik: 'Sınıf alan dağılımı' });
  const okunan = ogr.filter(o => !okunamayan.includes(o.id)).slice().sort(notrSira);
  const secili = okunan.find(o => o.id === secCocuk);
  const kart = (baslik, alt, d, svg, ad) => `<div class="ed-kart ed-radar"><h4>${baslik}</h4><div class="alt">${alt}</div>
    ${svg ? `<div class="grafik">${svg}</div>` : '<div class="ed-bos" style="padding:16px">Grafik için en az üç alan gerekir.</div>'}
    <div class="ozet">${esc(alanOzetMetni(d, { ad }))}</div>${dagilimTablosu(d)}</div>`;
  const sinifKart = kart(`${esc(sinif || 'Tüm sınıflar')} · alan dağılımı`,
    `${sd.ogrenci} öğrencinin toplamı · her eksen, o alandaki derslerin yüzde kaçında kayıt olduğunu gösterir`, sd, sinifSvg, '');
  const secim = `<label class="ed-kutu">Öğrenci <select id="edCocukSec"><option value="">Öğrenci seçin</option>${okunan.map(o =>
    `<option value="${esc(o.id)}"${o.id === secCocuk ? ' selected' : ''}>${esc(o.ad)} · ${esc(o.sinif)}</option>`).join('')}</select></label>`;
  let cocukKart = `<div class="ed-kart ed-radar"><h4>Öğrenci alan dağılımı</h4>${secim}<div class="ed-bos" style="padding:20px">Çocuğun kendi grafiğini görmek için öğrenci seçin.</div></div>`;
  if (secili) {
    const cd = alanDagilimi({ disiplin: program, alanlar, gelisim: gelisimler[secili.id] || {}, bugun });
    cocukKart = kart(esc(secili.ad), `${esc(secili.sinif)} · yalnız çocuğun kendi kayıtları`, cd, radarSvg(cd, { baslik: secili.ad + ' alan dağılımı' }), secili.ad)
      .replace('<div class="alt">', `${secim}<div class="alt">`);
  }
  return `<div class="ed-radar-izgara">${sinifKart}${cocukKart}</div>`;
}

// ── Sunum özeti: her çocuğun sunum kaydı oranı (yalnız yönetim + eğitim koordinatörü) ──
// Amaç kıyas değil, her çocuğa ulaşmak: düşük oranın nedenini (planlama, devam, çocuğun
// ihtiyacı, işaretleme eksikliği) istişare etmek için başlangıç noktasıdır.
// Sıra nötrdür (sınıf + ad); renk eşiği yoktur.
const OZET_ACIKLAMA = 'Oran, çocuğa ait listelenen derslerin yüzde kaçında sunum kaydı (S, T veya U) olduğunu gösterir ve yalnız çocuğun kendi kaydına bağlıdır. ' +
  'Amaç çocukları kıyaslamak değil, her çocuğa ulaşmaktır: düşük oran; planlama, devamsızlık, çocuğun ihtiyacı ya da işaretleme eksikliği gibi nedenleri birlikte konuşmak için bir başlangıç noktasıdır. ' +
  'Yıllık havuzda dersler bütün yaşları kapsadığından küçük yaş grubunda oranın düşük olması doğaldır; yaş sütununu birlikte okuyun. ' +
  'Sıralama her sınıfın içinde yapılır ve ulaşılması gereken çocuğu bulmak içindir; "En uzun süredir kayıt yok" sırasında önce hiç kaydı olmayanlar, sonra tarihi bilinmeyen eski kayıtlar, sonra en eski tarihli kayıtlar gelir.';

function sinifToplami(liste) {
  const kayitli = liste.reduce((t, c) => t + c.kayitli, 0), ders = liste.reduce((t, c) => t + c.dersSayisi, 0);
  return { kayitli, ders, oran: ders ? Math.round(kayitli / ders * 100) : null };
}

// Sınıf grupları korunur; sıralama her sınıfın içinde yapılır.
export function sunumOzetiSatirlari(a, olcut = 'ad') {
  const gruplar = new Map();
  a.cocuklar.forEach(c => { const s = c.sinif || 'Sınıfsız'; if (!gruplar.has(s)) gruplar.set(s, []); gruplar.get(s).push(c); });
  return [...gruplar.entries()].map(([sinif, liste]) => ({ sinif, liste: ozetSirala(liste, olcut), toplam: sinifToplami(liste) }));
}

function yasYaz(ay) { return ay == null ? '—' : `${Math.floor(ay / 12)} y ${ay % 12} ay`; }

function ozetTablo(a, olcut = 'ad') {
  const satir = c => `<tr><td class="sol ad">${esc(c.ad)}</td><td>${yasYaz(c.yasAy)}</td><td>${c.kayitli} / ${c.dersSayisi}</td>
    <td><span class="oran"><i><b style="width:${c.oran ?? 0}%"></b></i>%${c.oran ?? 0}</span></td>
    <td>${c.S}</td><td>${c.T}</td><td>${c.U}</td><td>${c.kayitYoklar.length}</td><td>${c.sonKayit ? esc(tarihYaz(c.sonKayit)) : '—'}</td></tr>`;
  return `<table><thead><tr><th class="sol">Öğrenci</th><th>Yaş</th><th>Sunum kaydı</th><th>Oran</th><th>S</th><th>T</th><th>U</th><th>Henüz kayıt yok</th><th>Son kayıt</th></tr></thead><tbody>` +
    sunumOzetiSatirlari(a, olcut).map(g => `<tr class="sinif"><td colspan="9">${esc(g.sinif)} · ${g.liste.length} öğrenci · sınıf toplamı ${g.toplam.kayitli} / ${g.toplam.ders} (%${g.toplam.oran ?? 0})</td></tr>` +
      g.liste.map(satir).join('')).join('') + '</tbody></table>';
}

export function sunumOzetiHtml(a, programAd = '', olcut = 'ad') {
  const liste = a.cocuklar.filter(c => aramaUyar(c.ad) || aramaUyar(c.sinif));
  if (!liste.length) return '<div class="ed-kart"><div class="ed-bos">Seçime uyan öğrenci yok.</div></div>';
  const kapsam = a.yillikHavuz ? `yıllık havuzdaki ${a.dersSayisi} ders` : `zamanı gelen ${a.zamaniGelenDers} ders`;
  return `<div class="ed-kart ed-ozet"><div class="ed-ozet-ust"><span><b>${esc(programAd)}</b> · her çocuk için ${kapsam} üzerinden sunum kaydı</span>
    <span class="ed-satir"><label class="ed-kutu">Sırala <select id="edOzetSira">${OZET_SIRALARI.map(o =>
      `<option value="${o.id}"${o.id === olcut ? ' selected' : ''}>${esc(o.ad)}</option>`).join('')}</select></label>
    <button type="button" class="ed-btn" data-ed-yazdir>Yazdır / PDF</button></span></div>${ozetTablo({ ...a, cocuklar: liste }, olcut)}
    <div class="ed-lejant">${esc(OZET_ACIKLAMA)}</div></div>`;
}

// Toplantı/öğretmen görüşmesi için yazdırılabilir sayfa (yeni pencere).
export function sunumOzetiYazdirHtml(a, { programAd = '', sinif = '', tarih = new Date(), olcut = 'ad' } = {}) {
  const t = new Date(tarih).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
  return `<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8"><title>Sunum özeti · ${esc(programAd)}</title><style>
    body{font-family:system-ui,-apple-system,'Segoe UI',sans-serif;color:#1F2433;margin:28px}h1{font-size:18px;margin:0 0 4px}
    .alt{font-size:12px;color:#5C6478;margin-bottom:14px}table{width:100%;border-collapse:collapse;font-size:11.5px}
    th{font-size:10px;text-transform:uppercase;color:#5C6478;text-align:right;padding:6px;border-bottom:1px solid #CCD}
    td{padding:5px 6px;text-align:right;border-bottom:1px solid #E6E8EE}.sol{text-align:left}td.ad{font-weight:600}
    tr.sinif td{background:#F2F3F7;font-weight:700;text-align:left}.oran{display:inline-flex;gap:6px;align-items:center}
    .oran i{display:inline-block;width:70px;height:6px;background:#E6E8EE;border-radius:3px;overflow:hidden}.oran i b{display:block;height:100%;background:#5A6ACF}
    p{font-size:11px;color:#5C6478;line-height:1.5;margin-top:14px}@media print{body{margin:12mm}}</style></head><body>
    <h1>Sunum özeti · ${esc(programAd)}</h1><div class="alt">${esc(sinif || 'Tüm sınıflar')} · ${esc(t)} · Sıra: ${esc((OZET_SIRALARI.find(o => o.id === olcut) || OZET_SIRALARI[0]).ad)} · Okul içi çalışma belgesidir; veliyle paylaşılmaz.</div>
    ${ozetTablo(a, olcut)}<p>${esc(OZET_ACIKLAMA)}</p><script>window.onload=()=>window.print()<\/script></body></html>`;
}

const DURUM_AD = { S: 'Sunuldu', T: 'Tekrar ediyor', U: 'Ustalaştı', yok: 'Henüz sunum kaydı yok' };

function sinifAdi(o) { return String(o?.sinif || o?.sinifi || '').trim(); }
function ogrenciAdi(o) {
  return String(o?.ogrenciAdSoyad || o?.adSoyad || [o?.ad, o?.soyad].filter(Boolean).join(' ') || o?.id || '').trim();
}

export function aktifDonemOgrencileri(state, durumFn) {
  const ayarlar = state.ayarListesi || {};
  return (state.ogrenciList || []).filter(o => {
    const a = ayarlar[o.id];
    return !!a && typeof durumFn === 'function' && durumFn(o, a) === 'aktif';
  }).map(o => ({ id: o.id, ad: ogrenciAdi(o), sinif: String(ayarlar[o.id]?.kayit?.sinif || sinifAdi(o) || '').trim(),
    dogum: o.dogumTarihi || ayarlar[o.id]?.ogrenci?.dogumTarihi || '' }));
}

// ── Veri: portal belleğindeki aktif öğrenciler + müfredat + gelişim kayıtları
export function varsayilanKaynak(api = P()) {
  const { db, fb } = api;
  return {
    // Portal standardı: aktif dönemde kaydı olan VE durumu "aktif" olan öğrenciler.
    // Dönem kaydı olmayan (eski) öğrenci hiçbir koşulda listeye girmez.
    // Öğrenci/dönem bilgisi henüz yüklenmediyse null döner (ekran bekler).
    ogrenciler() {
      const s = api.state;
      if (!s.ogrenciVerileriHazirMi) return null;
      return aktifDonemOgrencileri(s, api.ogrenciDurum);
    },
    donemOkumaHatasi() {
      const d = api.state.ogrenciDisAktarDurumu;
      return d && d.donem === api.state.aktifDonem ? Number(d.hataSayisi || 0) : 0;
    },
    // Hata yutulmaz: okunamazsa fırlatır, ekran ayrı hata gösterir.
    async alanlar(program) {
      const snap = await fb.getDoc(fb.doc(db, 'mufredatlar', program));
      return snap.exists() && Array.isArray(snap.data().alanlar) ? snap.data().alanlar : [];
    },
    // ok:false = okuma hatası (izin/ağ). Asla {} ("kayıt yok") gibi işlenmez.
    async gelisim(id) {
      try { const snap = await fb.getDoc(fb.doc(db, 'ogrenciGelisim', id)); return { ok: true, veri: snap.exists() ? snap.data() : {} }; }
      catch (e) { console.warn('eksik ders: gelişim okunamadı', id, e); return { ok: false, hata: e?.code || e?.message || 'bilinmeyen' }; }
    },
    async degerlerPlusKatilim() {
      try { const snap = await fb.getDoc(fb.doc(db, 'ayarlar', 'degerlerPlusKatilim'));
        return snap.exists() && Array.isArray(snap.data().ogrenciIds) ? snap.data().ogrenciIds : []; }
      catch (e) { return []; }
    }
  };
}

const D = {
  program: 'montessori', sinif: '', sekme: 'ozet', ozetSira: 'ad', ara: '', sadeceEksik: true, secCocuk: '',
  kaynak: null, ogrenciler: null, gelisim: {}, okunamayan: new Set(), alanlar: {}, alanHata: {},
  dpKatilim: null, yukleniyor: false
};

async function gelisimleriOku(idler) {
  const sonuclar = await Promise.all(idler.map(id =>
    Promise.resolve().then(() => D.kaynak.gelisim(id)).catch(e => ({ ok: false, hata: e?.message }))));
  idler.forEach((id, i) => {
    const r = sonuclar[i];
    if (r && r.ok) { D.gelisim[id] = r.veri || {}; D.okunamayan.delete(id); }
    else { delete D.gelisim[id]; D.okunamayan.add(id); }
  });
}

async function veriHazirla(zorla = false) {
  const k = D.kaynak;
  if (zorla) { D.ogrenciler = null; D.gelisim = {}; D.okunamayan = new Set(); D.alanlar = {}; D.alanHata = {}; D.dpKatilim = null; }
  if (!D.ogrenciler) {
    const liste = k.ogrenciler();
    if (!liste) throw Object.assign(new Error('Öğrenci bilgileri yükleniyor'), { hazirDegil: true });
    D.ogrenciler = liste;
    await gelisimleriOku(D.ogrenciler.map(o => o.id));
  }
  if (!D.alanlar[D.program]) {
    try { D.alanlar[D.program] = await k.alanlar(D.program); delete D.alanHata[D.program]; }
    catch (e) { console.warn('eksik ders: müfredat okunamadı', D.program, e); D.alanHata[D.program] = e?.code || e?.message || 'hata'; }
  }
  if (D.program === 'degerlerPlus' && !D.dpKatilim) D.dpKatilim = new Set(await k.degerlerPlusKatilim());
}

export function analizHazirla(durum = D, bugun = new Date()) {
  let ogr = (durum.ogrenciler || []).filter(o => !durum.sinif || o.sinif === durum.sinif);
  if (durum.program === 'degerlerPlus') ogr = ogr.filter(o => durum.dpKatilim?.has(o.id));
  const alanlar = durum.alanlar[durum.program] || [];
  const okunamayan = ogr.filter(o => durum.okunamayan?.has(o.id)).map(o => o.id);
  return {
    ogr: ogr.filter(o => !durum.okunamayan?.has(o.id)), tumu: ogr, okunamayan, alanlar,
    a: eksikDersAnalizi({ disiplin: durum.program, alanlar, ogrenciler: ogr, gelisimler: durum.gelisim,
      bugun, okunamayan })
  };
}

function aramaUyar(metin) {
  const q = D.ara.trim().toLocaleLowerCase('tr');
  return !q || String(metin || '').toLocaleLowerCase('tr').includes(q);
}

// ── Görünümler ────────────────────────────────────────────────────
// Çocuk sütunları/satırları sınıf + ad sırasında; dersler müfredat sırasında.
export function tabloHtml(a, ogr) {
  const durum = {};
  a.dersler.forEach(d => {
    const m = {};
    d.ustalasti.forEach(id => { m[id] = 'U'; });
    d.tekrar.forEach(id => { m[id] = 'T'; });
    d.sunuldu.forEach(id => { m[id] = 'S'; });
    d.kayitYok.forEach(id => { m[id] = 'yok'; });
    durum[d.anahtar] = m;
  });
  const okunanIdler = new Set(a.cocuklar.map(c => c.id));
  const cocuklar = ogr.filter(o => okunanIdler.has(o.id)).sort(notrSira);
  const satirlar = a.dersler.slice()
    .sort((x, y) => x.sira[0] - y.sira[0] || x.sira[1] - y.sira[1] || x.sira[2] - y.sira[2])
    .filter(d => (!D.sadeceEksik || d.kayitYok.length) &&
      (aramaUyar(d.ders) || aramaUyar(d.alanAd) || aramaUyar(d.grupAd)));
  if (!satirlar.length) return '<div class="ed-kart"><div class="ed-bos">Seçime uyan ders yok. Listelenen her derste bütün çocukların sunum kaydı olabilir.</div></div>';
  let html = '<div class="ed-kart"><div class="ed-matris"><table><thead><tr><th class="ders">DERS</th>' +
    cocuklar.map(c => `<th title="${esc(c.ad)} · ${esc(c.sinif)}"><div class="ad">${esc(c.ad)}</div></th>`).join('') +
    '<th class="toplam">Sunum kaydı</th></tr></thead><tbody>';
  let sonAlan = null;
  for (const d of satirlar) {
    if (d.alanId !== sonAlan) {
      sonAlan = d.alanId;
      html += `<tr class="alan"><td colspan="${cocuklar.length + 2}"><i class="n" style="background:${esc(d.renk || '#5A6ACF')}"></i>${esc(d.alanAd)}</td></tr>`;
    }
    const m = durum[d.anahtar];
    html += `<tr><td class="ders"><b>${esc(d.ders)}</b>${d.grupAd ? `<small>${esc(d.grupAd)}</small>` : ''}</td>` +
      cocuklar.map(c => {
        const k = m[c.id] || 'yok';
        const etiket = { U: 'U', T: 'T', S: 'S', yok: '—' }[k];
        const t = d.tarihler[c.id];
        const son = t ? ` · Son kayıt: ${tarihYaz(t)}` : '';
        return `<td><span class="ed-h ${k}" title="${esc(c.ad)} · ${DURUM_AD[k]}${esc(son)}">${etiket}</span></td>`;
      }).join('') +
      `<td class="toplam">${d.kayitli}/${cocuklar.length}</td></tr>`;
  }
  html += `</tbody></table></div><div class="ed-lejant">
    <span><i class="ed-h yok">—</i>Henüz sunum kaydı yok</span>
    <span><i class="ed-h S">S</i>Sunuldu</span>
    <span><i class="ed-h T">T</i>Tekrar ediyor</span>
    <span><i class="ed-h U">U</i>Ustalaştı</span>
    <span>Son kayıt tarihi hücrenin üzerine gelince görünür.</span></div></div>`;
  return html;
}

function adListesi(idler, adlar, d) {
  return idler.map(id => {
    const t = d?.tarihler?.[id];
    return `<span title="${t ? esc('Son kayıt: ' + tarihYaz(t)) : ''}">${esc(adlar[id]?.ad || id)}</span>`;
  }).join('');
}

export function dersKartlariHtml(a, adlar) {
  const n = a.cocuklar.length;
  const liste = a.dersler.filter(d => (!D.sadeceEksik || d.kayitYok.length) &&
    (aramaUyar(d.ders) || aramaUyar(d.alanAd)));
  if (!liste.length) return '<div class="ed-kart"><div class="ed-bos">Seçime uyan ders yok. Listelenen her derste bütün çocukların sunum kaydı olabilir.</div></div>';
  return '<div class="ed-izgara">' + liste.map(d => `<div class="ed-kart ed-dk" style="--c:${esc(d.renk || '#5A6ACF')}">
      <h4>${esc(d.ders)}</h4><div class="alt">${esc(d.alanAd)}${d.grupAd ? ' · ' + esc(d.grupAd) : ''}</div>
      <div class="ed-rz">
        <span>Sunum kaydı: ${d.kayitli} / ${n} çocuk</span>
        ${d.kayitYok.length ? `<span class="yok">${d.kayitYok.length} çocukta henüz kayıt yok</span>` : ''}
      </div>
      ${d.kayitYok.length ? `<div class="ed-grup">Henüz sunum kaydı yok</div><div class="ed-adlar">${adListesi(d.kayitYok, adlar)}</div>` : ''}
      ${d.sunuldu.length ? `<div class="ed-grup">Sunuldu</div><div class="ed-adlar">${adListesi(d.sunuldu, adlar, d)}</div>` : ''}
      ${d.tekrar.length ? `<div class="ed-grup">Tekrar ediyor</div><div class="ed-adlar">${adListesi(d.tekrar, adlar, d)}</div>` : ''}
      ${d.ustalasti.length ? `<div class="ed-grup">Ustalaştı</div><div class="ed-adlar">${adListesi(d.ustalasti, adlar, d)}</div>` : ''}
    </div>`).join('') + '</div>';
}

export function cocukKartlariHtml(a) {
  const dersAd = Object.fromEntries(a.dersler.map(d => [d.anahtar, d]));
  const liste = a.cocuklar.filter(c => aramaUyar(c.ad) || aramaUyar(c.sinif));
  if (!liste.length) return '<div class="ed-kart"><div class="ed-bos">Seçime uyan öğrenci yok.</div></div>';
  return '<div class="ed-izgara">' + liste.map(c => `<div class="ed-kart ed-dk" style="--c:#5A6ACF">
      <h4>${esc(c.ad)}</h4><div class="alt">${esc(c.sinif || 'Sınıfsız')} · Sunum kaydı: ${c.kayitli} / ${c.dersSayisi} ders</div>
      <div class="ed-rz">
        <span>S ${c.S}</span><span>T ${c.T}</span><span>U ${c.U}</span>
        ${c.sonKayit ? `<span class="tarih">Son kayıt: ${esc(tarihYaz(c.sonKayit))}</span>` : '<span>Tarihli kayıt yok</span>'}
      </div>
      ${c.kayitYoklar.length || c.surenler.length ? `<div class="ed-liste">
        ${c.surenler.length ? `<div class="ed-grup" style="border:0">Süren çalışmalar (S/T)</div>` : ''}
        ${c.surenler.map(s => `<div><span>${esc(dersAd[s.anahtar]?.ders)}</span><span>${DURUM_AD[s.durum]}${s.tarih ? ' · ' + esc(tarihYaz(s)) : ''}</span></div>`).join('')}
        ${c.kayitYoklar.length ? `<div class="ed-grup" style="border:0">Henüz sunum kaydı yok (${c.kayitYoklar.length})</div>` : ''}
        ${c.kayitYoklar.map(k => `<div><span>${esc(dersAd[k]?.ders)}</span><span>${esc(dersAd[k]?.alanAd)}</span></div>`).join('')}
      </div>` : ''}
    </div>`).join('') + '</div>';
}

// Alan özeti: her hücre "sunum kaydı olan ders / alandaki ders". Renk eşiği yok.
export function isiHaritasiHtml(a) {
  const liste = a.cocuklar.filter(c => aramaUyar(c.ad) || aramaUyar(c.sinif));
  if (!liste.length || !a.alanlar.length) return '<div class="ed-kart"><div class="ed-bos">Gösterilecek veri yok.</div></div>';
  return `<div class="ed-kart ed-isi"><table><thead><tr><th></th>${a.alanlar.map(al => `<th>${esc(al.ad)}</th>`).join('')}</tr></thead><tbody>` +
    liste.map(c => {
      const m = Object.fromEntries(c.alanlar.map(al => [al.alanId, al]));
      return `<tr><td class="ad">${esc(c.ad)}<small>${esc(c.sinif)}</small></td>${a.alanlar.map(al => {
        const v = m[al.id]; return `<td class="h">${v ? `${v.kayitli}/${v.toplam}` : '—'}</td>`;
      }).join('')}</tr>`;
    }).join('') + `</tbody></table><div class="ed-lejant" style="border:0;padding:10px 0 0">Her hücre: o alanda sunum kaydı olan ders / alanda listelenen ders.</div></div>`;
}

function iskelet(kok) {
  kok.innerHTML = `
    <div class="ed-hero">
      <div>
        <div class="ed-etiket"><i data-lucide="list-x" style="width:14px;height:14px"></i> EĞİTİM TAKİP · YÖNETİM</div>
        <h2>Eksik Ders Görünümü</h2>
        <p>Hangi çalışmanın hangi çocuk için sunum kaydı olduğunu, her çocuğun kendi S/T/U durumunu ve son kayıt tarihini görün. Amaç kıyas değil, her çocuğa ulaşmak.</p>
        <div class="ed-gizli"><i data-lucide="lock" style="width:13px;height:13px"></i> Yalnız yönetim ve eğitim koordinatörü görür; veliye gösterilmez.</div>
      </div>
      <div class="ed-sayilar" id="edSayilar"></div>
    </div>
    <div class="ed-arac">
      <div class="ed-satir"><span class="lbl">Program</span><span id="edProgramlar" class="ed-satir"></span></div>
      <div class="ed-satir"><span class="lbl">Sınıf</span><span id="edSiniflar" class="ed-satir"></span></div>
      <div class="ed-satir">
        <input type="search" id="edAra" placeholder="Ders veya öğrenci ara" aria-label="Ders veya öğrenci ara">
        <label class="ed-kutu"><input type="checkbox" id="edSadece" checked> Yalnız kaydı eksik dersler</label>
        <button type="button" class="ed-btn" id="edYenile"><i data-lucide="refresh-cw" style="width:14px;height:14px"></i> Yenile</button>
      </div>
    </div>
    <div class="ed-sekme" id="edSekme">
      <button type="button" data-s="ozet">Sunum özeti</button>
      <button type="button" data-s="tablo">Ders × Çocuk tablosu</button>
      <button type="button" data-s="ders">Derslere göre</button>
      <button type="button" data-s="cocuk">Çocuklara göre</button>
      <button type="button" data-s="harita">Alan özeti</button>
      <button type="button" data-s="alan">Alan dağılımı</button>
    </div>
    <div id="edIcerik"><div class="ed-bos">Yükleniyor…</div></div>
    <div class="ed-not" id="edNot"></div>`;
}

function filtreleriCiz() {
  const kok = document.getElementById('edProgramlar');
  if (kok) kok.innerHTML = PROGRAMLAR.map(p =>
    `<button type="button" class="ed-cip${p.id === D.program ? ' aktif' : ''}" data-p="${p.id}"><i class="n" style="background:${p.renk}"></i>${esc(p.ad)}</button>`).join('');
  const sk = document.getElementById('edSiniflar');
  if (sk) {
    const siniflar = [...new Set((D.ogrenciler || []).map(o => o.sinif).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr'));
    sk.innerHTML = [['', 'Tüm sınıflar'], ...siniflar.map(s => [s, s])].map(([v, ad]) =>
      `<button type="button" class="ed-cip${v === D.sinif ? ' aktif' : ''}" data-sinif="${esc(v)}">${esc(ad)}</button>`).join('');
  }
  document.querySelectorAll('#edSekme button').forEach(b => b.classList.toggle('aktif', b.dataset.s === D.sekme));
  document.querySelectorAll('#edProgramlar .ed-cip').forEach(b => b.onclick = () => { D.program = b.dataset.p; ciz(); });
  document.querySelectorAll('#edSiniflar .ed-cip').forEach(b => b.onclick = () => { D.sinif = b.dataset.sinif; ciz(); });
}

async function ciz(zorla = false) {
  const ic = document.getElementById('edIcerik');
  if (!ic) return;
  if (D.yukleniyor) return;
  D.yukleniyor = true;
  ic.innerHTML = '<div class="ed-kart"><div class="ed-bos">Gelişim kayıtları okunuyor…</div></div>';
  try { await veriHazirla(zorla); }
  catch (e) {
    D.yukleniyor = false;
    if (e?.hazirDegil) {
      ic.innerHTML = '<div class="ed-kart"><div class="ed-bos">Bu dönemin öğrenci bilgileri yükleniyor…</div></div>';
      clearTimeout(D.bekleZaman); D.bekleZaman = setTimeout(() => ciz(), 800);
      return;
    }
    console.error('Eksik ders görünümü', e);
    ic.innerHTML = `<div class="ed-kart"><div class="ed-bos">Veriler yüklenemedi: ${esc(e.message || e)}</div></div>`;
    return;
  }
  D.yukleniyor = false;
  filtreleriCiz();
  const program = PROGRAMLAR.find(p => p.id === D.program) || PROGRAMLAR[0];
  const { ogr, tumu, okunamayan, alanlar, a } = analizHazirla();
  const hepsiOkunamadi = tumu.length > 0 && okunamayan.length === tumu.length;
  const yildiz = a.ozet.eksikVeri ? '<sup>*</sup>' : '';
  const sayilar = document.getElementById('edSayilar');
  if (sayilar) sayilar.innerHTML = (hepsiOkunamadi || D.alanHata[D.program]) ? '' : `
    <div class="ed-sayi vurgu"><b>${a.ozet.kayitli}${yildiz}</b><span>Sunum kaydı<br>(çocuk × ders)</span></div>
    <div class="ed-sayi"><b>${a.ozet.kayitYok}${yildiz}</b><span>Henüz kayıt yok<br>(çocuk × ders)</span></div>
    <div class="ed-sayi"><b>${a.ozet.kimsedeKaydiYokDers}${yildiz}</b><span>Hiçbir çocukta<br>kaydı olmayan ders</span></div>`;
  const not = document.getElementById('edNot');
  if (not) not.innerHTML = (AYLIK_PROGRAMLAR.includes(D.program)
    ? `<b>${esc(program.ad)}</b> aylık programdır: yalnız zamanı gelmiş haftalar listelenir (${a.zamaniGelenDers}/${a.dersSayisi} ders). İçinde bulunulan ayın ileriki haftaları ve ay sonu şenliği henüz listelenmez. `
    : `<b>${esc(program.ad)}</b> yıllık ders havuzudur (${a.dersSayisi} ders). Hangi çalışmanın hangi çocuğa ne zaman sunulacağı tanımlı olmadığından tüm dersler listelenir; kaydı olmayan ders gecikmiş sayılmaz. `) +
    `<b>Henüz sunum kaydı yok</b>: okunan kayıtta bu ders için S, T veya U işareti bulunmuyor. Bu, "sunulmadı" ya da "çocuk zorlanıyor" anlamına gelmez; işaretleme eksik de olabilir. <b>S / T / U</b> öğretmenin işaretidir (Sunuldu / Tekrar ediyor / Ustalaştı). <b>Son kayıt</b> tarihi yalnız bilgi içindir. Çocuklar sınıf ve ada göre listelenir; birbiriyle karşılaştırılmaz. Bu ekran kayıtları yalnız okur; işaretleme Eğitim sekmesinden yapılır.`;

  const tekrar = '<br><button type="button" class="ed-btn" data-ed-tekrar style="margin-top:12px"><i data-lucide="refresh-cw" style="width:14px;height:14px"></i> Tekrar dene</button>';
  const tekrarBagla = () => { ic.querySelectorAll('[data-ed-tekrar]').forEach(b => b.onclick = tekrarDene); P()?.lucide?.(); };
  if (D.alanHata[D.program]) {
    ic.innerHTML = `<div class="ed-kart"><div class="ed-bos">${esc(program.ad)} müfredatı okunamadı. Bağlantınızı kontrol edip tekrar deneyin.${tekrar}</div></div>`;
    tekrarBagla(); return;
  }
  if (!alanlar.length) { ic.innerHTML = `<div class="ed-kart"><div class="ed-bos">${esc(program.ad)} müfredatı henüz yüklenmemiş.</div></div>`; return; }
  if (!tumu.length) { ic.innerHTML = '<div class="ed-kart"><div class="ed-bos">Bu seçimde öğrenci yok.</div></div>'; return; }
  if (hepsiOkunamadi) {
    ic.innerHTML = `<div class="ed-kart"><div class="ed-bos"><b>Gelişim kayıtları okunamadı.</b><br>Bu hesabın kayıtları okuma izni olmayabilir ya da bağlantı kesilmiş olabilir. Yanlış sonuç göstermemek için hiçbir ders "kayıt yok" olarak listelenmedi.${tekrar}</div></div>`;
    tekrarBagla(); return;
  }
  const adlar = Object.fromEntries(ogr.map(o => [o.id, o]));
  const donemHata = D.kaynak.donemOkumaHatasi ? D.kaynak.donemOkumaHatasi() : 0;
  const donemUyari = donemHata ? `<div class="ed-uyari"><i data-lucide="alert-triangle" style="width:18px;height:18px;flex-shrink:0"></i>
    <div><b>${donemHata} öğrencinin bu dönem kaydı okunamadı.</b> Bu öğrenciler listede olmayabilir; sayfayı yenileyip tekrar deneyin.</div></div>` : '';
  const uyari = a.ozet.eksikVeri ? `<div class="ed-uyari"><i data-lucide="alert-triangle" style="width:18px;height:18px;flex-shrink:0"></i>
    <div><b>${a.ozet.okunamayan} öğrencinin gelişim kaydı okunamadı.</b> Bu öğrenciler tabloda ve sayılarda yok, "kayıt yok" olarak da sayılmadı; yıldızlı (*) sayılar eksik veriyle hesaplandı.
    <div class="ed-adlar" style="margin-top:8px">${a.okunamayanlar.map(o => `<span>${esc(o.ad)} · ${esc(o.sinif)}</span>`).join('')}</div></div>
    <button type="button" class="ed-btn" data-ed-tekrar><i data-lucide="refresh-cw" style="width:14px;height:14px"></i> Okunamayanları tekrar dene</button></div>` : '';
  ic.innerHTML = donemUyari + uyari + (D.sekme === 'ozet' ? sunumOzetiHtml(a, program.ad, D.ozetSira)
    : D.sekme === 'tablo' ? tabloHtml(a, ogr)
    : D.sekme === 'ders' ? dersKartlariHtml(a, adlar)
    : D.sekme === 'cocuk' ? cocukKartlariHtml(a)
    : D.sekme === 'alan' ? alanDagilimiHtml({ program: D.program, sinif: D.sinif, alanlar, ogr: tumu, gelisimler: D.gelisim, okunamayan, secCocuk: D.secCocuk })
    : isiHaritasiHtml(a));
  const yb = ic.querySelector('[data-ed-yazdir]');
  if (yb) yb.onclick = () => {
    const w = window.open('', '_blank');
    if (!w) { P()?.toast?.('Yazdırma penceresi açılamadı; açılır pencere iznini kontrol edin.', 'error'); return; }
    w.document.write(sunumOzetiYazdirHtml(a, { programAd: program.ad, sinif: D.sinif, olcut: D.ozetSira }));
    w.document.close();
  };
  const os = document.getElementById('edOzetSira');
  if (os) os.onchange = e => { D.ozetSira = e.target.value; ciz(); };
  const cs = document.getElementById('edCocukSec');
  if (cs) cs.onchange = e => { D.secCocuk = e.target.value; ciz(); };
  tekrarBagla();
}

async function tekrarDene() {
  await gelisimleriOku([...D.okunamayan]);
  D.alanHata = {};
  ciz();
}

export function panelKur(kokId = 'eksikDersKok', secenek = {}) {
  const kok = document.getElementById(kokId);
  if (!kok) return null;
  if (!yetkiliMi(secenek.state)) {
    kok.innerHTML = '<div class="ed-bos">Bu bölüme erişim yetkiniz yok.</div>';
    return null;
  }
  stilEkle();
  D.kaynak = secenek.kaynak || D.kaynak || varsayilanKaynak();
  if (kok.dataset.kuruldu !== '1') {
    iskelet(kok);
    kok.dataset.kuruldu = '1';
    document.getElementById('edSadece').onchange = e => { D.sadeceEksik = e.target.checked; ciz(); };
    document.getElementById('edYenile').onclick = () => ciz(true);
    let zaman = null;
    document.getElementById('edAra').oninput = e => { clearTimeout(zaman); zaman = setTimeout(() => { D.ara = e.target.value; ciz(); }, 180); };
    document.querySelectorAll('#edSekme button').forEach(b => b.onclick = () => { D.sekme = b.dataset.s; ciz(); });
  }
  ciz();
  return { ciz };
}

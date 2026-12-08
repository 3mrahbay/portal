// ═══════════════════════════════════════════════════════════════
// ÖZET SAYFASI › "Gelir & Tahsilat Özeti" kartı: tahsilat ve gider aynı
// grafikte, ay ay, aralarındaki fark (net) her ayın altında. Kaydırmalı;
// açılışta son aya kayar. Hesap Muhasebe özetiyle aynı (hesap.js).
// ═══════════════════════════════════════════════════════════════
import {odemePlani,esc,para,bugun,kurus} from '../core.js';
import {aylikGelirGider,donemAylari} from './hesap.js?v=1';

const kisa = v => { const n = Number(v) || 0, m = Math.abs(n); return (n < 0 ? '−' : '') + (m >= 1e6 ? (m / 1e6).toLocaleString('tr-TR', {maximumFractionDigits: 1}) + 'M' : m >= 1000 ? Math.round(m / 1000) + 'K' : Math.round(m)); };

// ogrenciler: [{id, veri}] (dönem belgesi). Tahsilat hareketleri; hareketsiz eski kayıt ödeme tarihine ya da kalemin ayına yazılır.
export function gelirHareketleri(ogrenciler = []) {
  return ogrenciler.flatMap(o => (o.veri ? odemePlani(o.veri).satirlar : []).flatMap(r => {
    const h = r.record?.hareketler?.length ? r.record.hareketler : kurus(r.odenen) > 0 ? [{tutar: r.odenen, tarih: r.record?.odemeTarihi || ''}] : [];
    return h.map(x => ({tutar: Number(x.tutar) || 0, tarih: x.tarih || '', kalemId: r.id}));
  }));
}

export function anaGrafikHtml(seri) {
  if (!seri.length) return '<p class="ogg-bos">Henüz veri yok — ödemeler ve giderler girildikçe grafik oluşur.</p>';
  const max = Math.max(1, ...seri.flatMap(a => [a.gelir, a.gider]));
  const top = k => seri.reduce((s, a) => s + kurus(a[k]), 0) / 100;
  return `<div class="ogg-kaydir" tabindex="0" aria-label="Aylık tahsilat ve gider, kaydırılabilir"><div class="ogg-izgara">${seri.map(a => `<div class="ogg-ay" title="${esc(a.etiket)} · Tahsilat ${esc(para(a.gelir))} · Gider ${esc(para(a.gider))} · Fark ${esc(para(a.net))}">
      <div class="ogg-cubuklar"><div class="ogg-cubuk" data-tur="gelir" style="height:${Math.max(a.gelir ? 4 : 0, Math.round(a.gelir / max * 100))}%"><small>${kisa(a.gelir)}</small></div><div class="ogg-cubuk" data-tur="gider" style="height:${Math.max(a.gider ? 4 : 0, Math.round(a.gider / max * 100))}%"><small>${kisa(a.gider)}</small></div></div>
      <span class="ogg-net" data-arti="${a.net >= 0}">${a.net >= 0 ? '+' : ''}${kisa(a.net)}</span>
      <span class="ogg-etiket">${esc(a.etiket)}</span></div>`).join('')}</div></div>
    <div class="ogg-toplam"><span>Dönem: <b data-tur="gelir">${esc(para(top('gelir')))}</b> tahsilat</span><span><b data-tur="gider">${esc(para(top('gider')))}</b> gider</span><span>Fark <b data-arti="${top('net') >= 0}">${esc(para(top('net')))}</b></span></div>`;
}

function css() {
  if (document.getElementById('oggCss')) return;
  const st = document.createElement('style'); st.id = 'oggCss';
  st.textContent = `.ogg-lejant{display:flex;gap:14px;flex-wrap:wrap;font-size:12px;color:#4a5169;margin:4px 0 10px}.ogg-lejant span{display:inline-flex;align-items:center;gap:6px}.ogg-lejant i{width:11px;height:11px;border-radius:3px;display:inline-block}
.ogg-kaydir{overflow-x:auto;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch;padding-bottom:6px;scrollbar-width:thin}
.ogg-izgara{display:flex;gap:8px;min-width:100%;height:196px;align-items:stretch}
.ogg-ay{flex:1 0 64px;display:flex;flex-direction:column;align-items:center;gap:5px;min-width:64px}
.ogg-cubuklar{flex:1;width:100%;padding-top:16px;display:flex;align-items:flex-end;justify-content:center;gap:4px;border-bottom:1px solid #e6e8f0}
.ogg-cubuk{position:relative;width:42%;max-width:22px;border-radius:6px 6px 2px 2px;min-height:0}
.ogg-cubuk[data-tur=gelir]{background:#12a36b}.ogg-cubuk[data-tur=gider]{background:#e0614f}
.ogg-cubuk small{position:absolute;bottom:100%;left:50%;transform:translateX(-50%);font-size:9.5px;font-weight:700;color:#5b6170;white-space:nowrap;margin-bottom:2px}
.ogg-net{font-size:10.5px;font-weight:800;padding:1px 6px;border-radius:6px}.ogg-net[data-arti=true]{background:#e8f7ef;color:#0d7c51}.ogg-net[data-arti=false]{background:#fdecee;color:#b4232c}
.ogg-etiket{font-size:11px;color:#4a5169;font-weight:650;white-space:nowrap}
.ogg-toplam{display:flex;gap:14px;flex-wrap:wrap;font-size:12px;color:#5b6170;margin-top:8px}.ogg-toplam b[data-tur=gelir]{color:#0d7c51}.ogg-toplam b[data-tur=gider]{color:#b8402f}.ogg-toplam b[data-arti=true]{color:#2f3192}.ogg-toplam b[data-arti=false]{color:#b4232c}
.ogg-bos{font-size:13px;color:#8a90a2;text-align:center;padding:30px 0}`;
  document.head.append(st);
}

export async function anaGelirGider(el, {ogrenciler = [], fb, db, donem, now = new Date()} = {}) {
  if (!el) return;
  css();
  let giderler = [];
  try { const s = await fb.getDocs(fb.collection(db, 'giderler')); giderler = s.docs.map(d => d.data()); } catch (_) { giderler = []; }
  const buAy = bugun(now).slice(0, 7), aylar = donemAylari(donem).filter(a => a <= buAy);
  const seri = aylikGelirGider(gelirHareketleri(ogrenciler), giderler, aylar);
  el.innerHTML = `<div class="ogg-lejant"><span><i style="background:#12a36b"></i>Tahsilat</span><span><i style="background:#e0614f"></i>Gider</span><span><i style="background:#e8f7ef;border:1px solid #9fd8bb"></i>Fark (tahsilat − gider)</span></div>${anaGrafikHtml(seri)}`;
  const k = el.querySelector('.ogg-kaydir'); if (k) k.scrollLeft = k.scrollWidth;
}

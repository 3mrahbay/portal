// ══════════════════════════════════════════════════════════════
// PORTAL · YÖNETİM: HAFTALIK DEĞERLENDİRME (19 Aralık 2026)
// --------------------------------------------------------------
// "ZEKY ile haftayı değerlendirelim" yanıtlarının analizi. Yalnız kurucu müdür ve müdür
// (SEKME_YETKILERI.haftalikDegerlendirme). Kayıtlar memnuniyet/{veliEmail__YYYY-Www};
// Rules okumayı yönetime açar. Hesap js/haftalik-degerlendirme-core.mjs analiz() (ZEKY ile aynı dosya).
//
// Amaç öğretmeni puanlamak değil: sınıfta aksayan bir şeyi velinin gözünden erken görmek ve okulun
// gelişimine yön vermek. Tek haftalık düşüş dalgalanma olabilir; trend ve katılım birlikte okunur.
// Kullanım: m.panelKur("haftalikDegerlendirmeKok")
// ══════════════════════════════════════════════════════════════

import { analiz, sablonCoz, haftaKodu, haftaAraligi, haftaKisa, istanbul, metinDoldur, AD } from '../js/haftalik-degerlendirme-core.mjs?v=1';
import { yuzSvg } from '../js/haftalik-degerlendirme-ui.mjs?v=1';

const P = () => window.PortalAPI;
const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ikon = (ad, b = 16) => `<i data-lucide="${ad}" style="width:${b}px;height:${b}px"></i>`;
const ikonCiz = () => { try { window.lucideYenile?.(); } catch (_) {} };
const HAFTA_SAYISI = 12;

// "2026-W51" → n hafta önceki kod
function haftaGeri(kod, n) {
  const m = /^(\d{4})-W(\d{2})$/.exec(kod); if (!m) return kod;
  const d4 = new Date(Date.UTC(Number(m[1]), 0, 4));
  const pzt = new Date(d4); pzt.setUTCDate(d4.getUTCDate() - ((d4.getUTCDay() || 7) - 1) + (Number(m[2]) - 1) * 7 - n * 7 + 3);
  return haftaKodu(pzt.toISOString().slice(0, 10));
}

const D = { kapId: '', kayitlar: [], sablon: null, ogrenciler: [], hafta: '', yukleniyor: false, hata: '' };

async function yukle() {
  const { fb, db, state } = P();
  const buHafta = haftaKodu(istanbul().gun);
  const enEski = haftaGeri(buHafta, HAFTA_SAYISI + 2);
  const [sablonSnap, snap] = await Promise.all([
    fb.getDoc(fb.doc(db, 'ayarlar', 'memnuniyetAnketi')).catch(() => null),
    fb.getDocs(fb.query(fb.collection(db, 'memnuniyet'), fb.where('hafta', '>=', enEski)))
  ]);
  D.sablon = sablonCoz(sablonSnap && sablonSnap.exists() ? sablonSnap.data() : null);
  D.kayitlar = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  const ayar = state.ayarListesi || {};
  D.ogrenciler = (state.ogrenciList || []).filter(o => String(P().ogrenciDurum(o, ayar[o.id]) || 'aktif').toLocaleLowerCase('tr') === 'aktif')
    .map(o => ({ sinif: ayar[o.id]?.kayit?.sinif || o.sinif || '' }));
  const haftalar = [...new Set(D.kayitlar.map(k => k.hafta).filter(Boolean))].sort();
  if (!D.hafta) D.hafta = haftalar.at(-1) || buHafta;
}

export async function panelKur(kapId = 'haftalikDegerlendirmeKok') {
  const kap = document.getElementById(kapId);
  if (!kap) return;
  D.kapId = kapId;
  stilEkle();
  kap.innerHTML = `<div class="hdy-yukleniyor">Yükleniyor…</div>`;
  try { await yukle(); D.hata = ''; }
  catch (e) { console.warn('haftalık değerlendirme:', e); D.hata = e?.code === 'permission-denied' ? 'Bu ekranı görme izniniz yok.' : 'Yanıtlar yüklenemedi. Sayfayı yenileyip tekrar deneyin.'; }
  ciz();
}

function ciz() {
  const kap = document.getElementById(D.kapId);
  if (!kap) return;
  if (D.hata) { kap.innerHTML = `${basHtml()}<div class="hdy-bos">${esc(D.hata)}</div>`; ikonCiz(); return; }
  const a = analiz(D.kayitlar, D.sablon, { hafta: D.hafta, ogrenciler: D.ogrenciler, haftaSayisi: 8 });
  const haftalar = [...new Set([...a.haftalar, haftaKodu(istanbul().gun)])].sort();
  const i = haftalar.indexOf(D.hafta);
  kap.innerHTML = `${basHtml()}
    <div class="hdy-gezinme">
      <button type="button" class="hdy-ok" data-hdy-hafta="${esc(haftalar[i - 1] || '')}" ${i > 0 ? '' : 'disabled'} aria-label="Önceki hafta">${ikon('chevron-left', 18)}</button>
      <div class="hdy-hafta"><b>${esc(haftaAraligi(D.hafta))}</b><span>${esc(D.hafta)}</span></div>
      <button type="button" class="hdy-ok" data-hdy-hafta="${esc(haftalar[i + 1] || '')}" ${i >= 0 && i < haftalar.length - 1 ? '' : 'disabled'} aria-label="Sonraki hafta">${ikon('chevron-right', 18)}</button>
      <button type="button" class="hdy-ikincil" data-hdy-csv>${ikon('download', 16)}CSV indir</button>
    </div>
    ${a.yanit ? icerikHtml(a) : `<div class="hdy-bos">${ikon('inbox', 22)}<span>Bu hafta henüz yanıt yok. Form ${esc(D.sablon?.gonderGunu === 5 ? 'Cuma' : 'gönderim günü')} ${esc(D.sablon?.gonderSaati || '19:00')}'da açılır.</span></div>`}
    <p class="hdy-not">${ikon('info', 15)}<span>Amaç öğretmeni puanlamak değil; sınıfta aksayan bir şeyi velinin gözünden erken görmek. Tek haftalık düşüş dalgalanma olabilir, iki hafta üst üste düşüş ve düşük katılım birlikte konuşulmalı. Soruları ve gönderimi ZEKY'de <b>Soru Düzenleme</b> ve <b>Değerlendirme Ayarları</b> ekranlarından değiştirirsiniz.</span></p>`;
  kap.querySelectorAll('[data-hdy-hafta]').forEach(b => b.addEventListener('click', () => { if (b.dataset.hdyHafta) { D.hafta = b.dataset.hdyHafta; ciz(); } }));
  kap.querySelector('[data-hdy-csv]')?.addEventListener('click', () => csvIndir(a));
  ikonCiz();
}

function basHtml() {
  return `<div class="hdy-bas">
    <img src="img/giris/zeky-degerlendirme.webp" alt="" class="hdy-bas-zeky">
    <div><div class="hdy-ust">${ikon('smile-plus', 15)} VELİ GÖZÜYLE HAFTA</div>
      <h2>Haftalık Değerlendirme</h2>
      <p>"${esc(AD)}" yanıtlarının özeti: katılım, sınıfların haftası, soru soru dağılım ve velilerin yazdıkları.</p></div></div>`;
}

const fmt = (x) => x == null ? '—' : Number(x).toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const endeksRenk = (x) => x == null ? '#A3AEA6' : x >= 8 ? '#2F7A4A' : x >= 6.5 ? '#C99A0E' : '#C2413B';

function icerikHtml(a) {
  const yorumSayisi = a.sorular.filter(s => s.tip === 'metin').reduce((t, s) => t + (s.metinler || []).length, 0);
  return `
    <div class="hdy-kpi">
      <div><span>Katılım</span><b>${a.katilim == null ? '—' : '%' + a.katilim}</b><small>${a.yanit} / ${a.toplamVeli || '—'} veli</small></div>
      <div><span>Genel endeks</span><b style="color:${endeksRenk(a.endeks)}">${fmt(a.endeks)}<em>/10</em></b>
        <small>${a.degisim == null ? 'Önceki hafta yok' : a.degisim === 0 ? 'Önceki haftayla aynı' : `${a.degisim > 0 ? '▲' : '▼'} ${fmt(Math.abs(a.degisim))} önceki haftaya göre`}</small></div>
      <div><span>Velilerin yazdıkları</span><b>${yorumSayisi}</b><small>yazılı paylaşım</small></div>
      <div class="${a.isaretler.length ? 'hdy-uyari' : ''}"><span>Dikkat</span><b>${a.isaretler.length}</b><small>${a.isaretler.length ? 'konuşulacak işaret' : 'işaret yok'}</small></div>
    </div>
    <div class="hdy-iki">
      <section class="hdy-kart"><h3>Son haftalar</h3>${trendSvg(a)}</section>
      <section class="hdy-kart"><h3>Dikkat edilecekler</h3>${a.isaretler.length
        ? `<ul class="hdy-isaretler">${a.isaretler.map(x => `<li data-tur="${esc(x.tur)}">${ikon(x.tur === 'katilim' ? 'users-round' : x.tur === 'dusus' ? 'trending-down' : 'circle-alert', 16)}<span><b>${esc(x.sinif)}</b> · ${esc(x.metin)}</span></li>`).join('')}</ul>`
        : `<p class="hdy-sakin">${ikon('sparkles', 16)}Bu hafta dikkat gerektiren bir işaret yok.</p>`}</section>
    </div>
    <section class="hdy-kart"><h3>Sınıflar</h3>
      <table class="hdy-tablo"><thead><tr><th>Sınıf</th><th>Katılım</th><th>Endeks</th><th>Son 8 hafta</th></tr></thead><tbody>
      ${a.siniflar.map(s => `<tr><th scope="row">${esc(s.sinif)}</th>
        <td><div class="hdy-cubuk"><i style="width:${s.katilim || 0}%"></i></div><small>${s.katilim == null ? '—' : '%' + s.katilim} · ${s.yanit}/${s.toplam || '—'}</small></td>
        <td><b style="color:${endeksRenk(s.endeks)}">${fmt(s.endeks)}</b></td>
        <td>${kivilcim(s.trend)}</td></tr>`).join('')}
      </tbody></table></section>
    <h3 class="hdy-baslik">Soru soru</h3>
    <div class="hdy-sorular">${a.sorular.map(soruHtml).join('')}</div>`;
}

function soruHtml(s) {
  const metin = esc(metinDoldur(s.metin, 'çocuğunuz'));
  if (s.tip === 'metin') {
    return `<section class="hdy-kart hdy-genis"><h4>${metin}</h4>${(s.metinler || []).length
      ? `<ul class="hdy-yorumlar">${s.metinler.map(m => `<li><p>${esc(m.metin)}</p><small>${esc((m.ogrenciAd || '').split(' ')[0] || 'Veli')} · ${esc(m.sinif || '')}${m.tarih ? ' · ' + esc(new Date(m.tarih).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })) : ''}</small></li>`).join('')}</ul>`
      : '<p class="hdy-sakin">Bu hafta yazılı paylaşım yok.</p>'}</section>`;
  }
  const enCok = Math.max(1, ...(s.secenekler || []).map(o => o.adet));
  const satirlar = (s.tip === 'coklu' ? [...(s.secenekler || [])].sort((x, y) => y.adet - x.adet) : (s.secenekler || []));
  return `<section class="hdy-kart"><h4>${metin}</h4>
    <div class="hdy-soru-alt">${s.adet} yanıt${s.ortalama != null ? ` · ortalama <b style="color:${endeksRenk(s.ortalama)}">${fmt(s.ortalama)}/10</b>` : ''}${s.tip === 'coklu' ? ' · birden çok seçilebilir' : ''}</div>
    <ul class="hdy-dagilim">${satirlar.map((o, i) => `<li>
      ${s.tip === 'emoji' && (s.secenekler || []).length === 5 ? `<span class="hdy-yuz">${yuzSvg(i + 1, 22)}</span>` : ''}
      <span class="hdy-et">${esc(o.etiket)}</span>
      <span class="hdy-bar"><i style="width:${Math.round(o.adet / enCok * 100)}%;${s.tip === 'emoji' ? `background:${['#E5484D', '#F08C3A', '#E9B949', '#6DB37D', '#2F7A4A'][Math.min(4, i)]}` : ''}"></i></span>
      <span class="hdy-sayi">${o.adet} <small>%${o.oran}</small></span></li>`).join('')}</ul></section>`;
}

function kivilcim(dizi) {
  const v = dizi.map(x => x == null ? null : Number(x));
  if (!v.some(x => x != null)) return '<span class="hdy-sakin">—</span>';
  const w = 120, h = 30, n = Math.max(1, v.length - 1);
  const nokta = v.map((x, i) => x == null ? null : [i / n * w, h - (x / 10) * (h - 4) - 2]);
  const yol = nokta.filter(Boolean).map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
  const son = nokta.filter(Boolean).at(-1);
  return `<svg class="hdy-kivilcim" viewBox="-3 -3 ${w + 6} ${h + 6}" width="${w}" height="${h}" aria-hidden="true"><path d="${yol}" fill="none" stroke="#2F6B45" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>${son ? `<circle cx="${son[0]}" cy="${son[1]}" r="3" fill="#2F6B45"/>` : ''}</svg>`;
}

// Endeks çizgisi + katılım sütunları (son 8 hafta)
function trendSvg(a) {
  const h = a.sonHaftalar, n = h.length;
  if (!n) return '<p class="hdy-sakin">Henüz veri yok.</p>';
  const W = 560, H = 190, sol = 34, alt = 28, ust = 12, gen = W - sol - 10, yuk = H - alt - ust;
  const kenar = 24, x = (i) => sol + (n === 1 ? gen / 2 : kenar + i / (n - 1) * (gen - 2 * kenar));
  const maxK = Math.max(1, ...a.katilimTrend);
  const sutun = Math.min(34, gen / n * 0.5);
  const cizgi = a.genelTrend.map((v, i) => v == null ? null : [x(i), ust + yuk - (v / 10) * yuk]).filter(Boolean);
  return `<svg viewBox="0 0 ${W} ${H}" class="hdy-trend" role="img" aria-label="Son haftaların endeksi ve yanıt sayısı">
    ${[0, 5, 10].map(t => `<line x1="${sol}" x2="${W - 10}" y1="${ust + yuk - t / 10 * yuk}" y2="${ust + yuk - t / 10 * yuk}" stroke="#E3E9DF"/><text x="${sol - 8}" y="${ust + yuk - t / 10 * yuk + 4}" text-anchor="end">${t}</text>`).join('')}
    ${a.katilimTrend.map((k, i) => `<rect x="${x(i) - sutun / 2}" y="${ust + yuk - k / maxK * yuk * 0.55}" width="${sutun}" height="${k / maxK * yuk * 0.55}" rx="5" fill="${h[i] === a.hafta ? '#F4C430' : '#F6E6A6'}"><title>${k} yanıt</title></rect>`).join('')}
    ${cizgi.length > 1 ? `<path d="${cizgi.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ')}" fill="none" stroke="#1E4A33" stroke-width="2.5" stroke-linejoin="round"/>` : ''}
    ${a.genelTrend.map((v, i) => v == null ? '' : `<circle cx="${x(i)}" cy="${ust + yuk - v / 10 * yuk}" r="${h[i] === a.hafta ? 5 : 3.5}" fill="#1E4A33"><title>${fmt(v)} / 10</title></circle>`).join('')}
    ${h.map((k, i) => `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" class="${k === a.hafta ? 'hdy-secili' : ''}">${esc(haftaKisa(k))}</text>`).join('')}
  </svg>
  <div class="hdy-lejant"><span><i style="background:#1E4A33"></i>Endeks (0–10)</span><span><i style="background:#F6E6A6"></i>Yanıt sayısı</span></div>`;
}

function csvIndir(a) {
  const sablon = D.sablon;
  const sorular = (sablon.sorular || []);
  const satirlar = D.kayitlar.filter(k => k.hafta === D.hafta).map(k => {
    const y = k.yanitlar || {};
    return [k.hafta, k.sinif || '', (k.ogrenciAd || ''), fmt(Number(k.puan) || null), ...sorular.map(s => {
      const v = y[s.id];
      if (v == null || v === '') return '';
      const etiket = (d) => (s.secenekler || []).find(o => String(o.deger) === String(d))?.etiket || String(d);
      return Array.isArray(v) ? v.map(etiket).join('; ') : s.tip === 'metin' ? String(v) : etiket(v);
    })];
  });
  const bas = ['Hafta', 'Sınıf', 'Öğrenci', 'Endeks', ...sorular.map(s => metinDoldur(s.metin, 'çocuğunuz'))];
  const csv = [bas, ...satirlar].map(r => r.map(h => `"${String(h).replace(/"/g, '""')}"`).join(';')).join('\r\n');
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
  const u = URL.createObjectURL(blob);
  const l = document.createElement('a');
  l.href = u; l.download = `haftalik-degerlendirme-${D.hafta}.csv`;
  document.body.appendChild(l); l.click(); l.remove();
  setTimeout(() => URL.revokeObjectURL(u), 2000);
}

function stilEkle() {
  if (document.getElementById('hdyStil')) return;
  const st = document.createElement('style');
  st.id = 'hdyStil';
  st.textContent = `
#tab-haftalikDegerlendirme { --hdy-yesil:#1E4A33; --hdy-murekkep:#17261D; --hdy-soluk:#66756B; --hdy-cizgi:#E1E8DD; }
.hdy-bas { display:flex; align-items:center; gap:18px; padding:20px 24px; margin-bottom:16px; border-radius:22px; color:#fff; overflow:hidden;
  background:linear-gradient(135deg,#2D5E3E 0%,#1E4A33 60%,#15361F 100%); }
.hdy-bas-zeky { width:86px; height:auto; flex-shrink:0; margin:-6px 0 -30px; filter:drop-shadow(0 8px 12px rgba(0,0,0,.2)); }
.hdy-ust { display:flex; align-items:center; gap:7px; font-size:11px; font-weight:700; letter-spacing:1.6px; opacity:.85; }
.hdy-bas h2 { margin:6px 0 4px; font-family:var(--font-display,'Quicksand',sans-serif); font-size:25px; font-weight:700; }
.hdy-bas p { margin:0; font-size:14px; opacity:.92; max-width:640px; }
.hdy-gezinme { display:flex; align-items:center; gap:10px; margin-bottom:14px; flex-wrap:wrap; }
.hdy-hafta { display:flex; flex-direction:column; min-width:190px; text-align:center; }
.hdy-hafta b { font-family:var(--font-display,'Quicksand',sans-serif); font-size:17px; color:var(--hdy-murekkep); }
.hdy-hafta span { font-size:12px; color:var(--hdy-soluk); }
.hdy-ok, .hdy-ikincil { height:40px; border:1.5px solid var(--hdy-cizgi); background:#fff; border-radius:12px; color:var(--hdy-murekkep); cursor:pointer; font:inherit; }
.hdy-ok { width:40px; display:grid; place-items:center; }
.hdy-ok:disabled { opacity:.35; cursor:default; }
.hdy-ikincil { display:inline-flex; align-items:center; gap:7px; padding:0 14px; margin-left:auto; font-size:13.5px; font-weight:700; color:var(--hdy-yesil); }
.hdy-kpi { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:12px; margin-bottom:14px; }
.hdy-kpi > div { padding:14px 16px; background:#fff; border:1px solid var(--hdy-cizgi); border-radius:18px; display:flex; flex-direction:column; gap:3px; }
.hdy-kpi span { font-size:12.5px; font-weight:700; color:var(--hdy-soluk); }
.hdy-kpi b { font-family:var(--font-display,'Quicksand',sans-serif); font-size:28px; color:var(--hdy-murekkep); line-height:1.1; }
.hdy-kpi b em { font-style:normal; font-size:14px; color:var(--hdy-soluk); margin-left:2px; }
.hdy-kpi small { font-size:12px; color:var(--hdy-soluk); }
.hdy-kpi .hdy-uyari { background:#FFF6EC; border-color:#F6DFC6; }
.hdy-kpi .hdy-uyari b { color:#C2410C; }
.hdy-iki { display:grid; grid-template-columns:minmax(0,1.5fr) minmax(0,1fr); gap:12px; margin-bottom:12px; }
.hdy-kart { background:#fff; border:1px solid var(--hdy-cizgi); border-radius:18px; padding:16px 18px; margin-bottom:12px; }
.hdy-iki .hdy-kart { margin-bottom:0; }
.hdy-kart h3, .hdy-baslik { margin:0 0 10px; font-family:var(--font-display,'Quicksand',sans-serif); font-size:16px; font-weight:700; color:var(--hdy-murekkep); }
.hdy-baslik { margin:20px 2px 10px; }
.hdy-kart h4 { margin:0 0 4px; font-size:14.5px; font-weight:700; color:var(--hdy-murekkep); line-height:1.4; }
.hdy-trend { width:100%; height:auto; }
.hdy-trend text { font-size:11px; fill:#8A968E; font-family:'DM Sans',sans-serif; }
.hdy-trend text.hdy-secili { fill:var(--hdy-murekkep); font-weight:700; }
.hdy-lejant { display:flex; gap:14px; font-size:12px; color:var(--hdy-soluk); margin-top:4px; }
.hdy-lejant span { display:inline-flex; align-items:center; gap:6px; } .hdy-lejant i { width:10px; height:10px; border-radius:3px; }
.hdy-isaretler { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; gap:8px; }
.hdy-isaretler li { display:flex; gap:9px; align-items:flex-start; padding:10px 12px; border-radius:12px; background:#FFF6EC; color:#7A3A0E; font-size:13.5px; line-height:1.45; }
.hdy-isaretler li[data-tur="katilim"] { background:#EEF3F8; color:#2E4A66; }
.hdy-isaretler svg { flex-shrink:0; margin-top:1px; }
.hdy-sakin { display:flex; gap:8px; align-items:center; margin:0; color:var(--hdy-soluk); font-size:13.5px; }
.hdy-tablo { width:100%; border-collapse:collapse; font-size:13.5px; }
.hdy-tablo th, .hdy-tablo td { text-align:left; padding:9px 8px; border-top:1px solid #EEF2EC; vertical-align:middle; }
.hdy-tablo thead th { border-top:0; font-size:12px; color:var(--hdy-soluk); font-weight:700; }
.hdy-tablo tbody th { font-weight:700; color:var(--hdy-murekkep); }
.hdy-tablo b { font-family:var(--font-display,'Quicksand',sans-serif); font-size:17px; }
.hdy-cubuk { width:120px; height:8px; border-radius:6px; background:#EEF2EC; overflow:hidden; margin-bottom:3px; }
.hdy-cubuk i { display:block; height:100%; background:#2F7A4A; border-radius:inherit; }
.hdy-tablo small { color:var(--hdy-soluk); font-size:12px; }
.hdy-sorular { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px; }
.hdy-sorular .hdy-kart { margin:0; } .hdy-sorular .hdy-genis { grid-column:1 / -1; }
.hdy-soru-alt { font-size:12.5px; color:var(--hdy-soluk); margin-bottom:10px; }
.hdy-dagilim { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; gap:7px; }
.hdy-dagilim li { display:grid; grid-template-columns:auto minmax(90px,150px) minmax(0,1fr) 64px; align-items:center; gap:8px; font-size:13px; }
.hdy-dagilim li:not(:has(.hdy-yuz)) { grid-template-columns:minmax(110px,190px) minmax(0,1fr) 64px; }
.hdy-yuz { display:grid; place-items:center; }
.hdy-et { color:var(--hdy-murekkep); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.hdy-bar { height:12px; border-radius:7px; background:#EEF2EC; overflow:hidden; }
.hdy-bar i { display:block; height:100%; min-width:3px; border-radius:inherit; background:#4A7C59; }
.hdy-sayi { text-align:right; font-weight:700; color:var(--hdy-murekkep); } .hdy-sayi small { font-weight:500; color:var(--hdy-soluk); }
.hdy-yorumlar { list-style:none; margin:8px 0 0; padding:0; display:grid; grid-template-columns:repeat(auto-fill,minmax(260px,1fr)); gap:10px; }
.hdy-yorumlar li { padding:12px 14px; border-radius:14px; background:#F4F7F1; border-left:4px solid #9DBFA8; }
.hdy-yorumlar p { margin:0 0 6px; font-size:14px; line-height:1.55; color:var(--hdy-murekkep); white-space:pre-wrap; }
.hdy-yorumlar small { font-size:12px; color:var(--hdy-soluk); }
.hdy-bos { display:flex; align-items:center; gap:10px; padding:22px; border-radius:18px; background:#fff; border:1px dashed #CFDACB; color:var(--hdy-soluk); font-size:14px; }
.hdy-yukleniyor { padding:40px; text-align:center; color:var(--hdy-soluk); }
.hdy-not { display:flex; gap:8px; align-items:flex-start; margin:16px 2px 0; font-size:12.5px; line-height:1.6; color:var(--hdy-soluk); }
.hdy-not svg { flex-shrink:0; margin-top:2px; }
@media (max-width:900px) { .hdy-kpi { grid-template-columns:repeat(2,minmax(0,1fr)); } .hdy-iki, .hdy-sorular { grid-template-columns:minmax(0,1fr); } }
@media (max-width:560px) { .hdy-bas { padding:16px; } .hdy-bas-zeky { width:64px; } .hdy-ikincil { margin-left:0; } .hdy-cubuk { width:80px; }
  .hdy-tablo th:nth-child(4), .hdy-tablo td:nth-child(4) { display:none; } }
`;
  document.head.appendChild(st);
}

if (typeof window !== 'undefined') window.haftalikDegerlendirmeYonetim = { panelKur };

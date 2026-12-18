// ══════════════════════════════════════════════════════════════
// PORTAL · YÖNETİM: HAFTALIK DEĞERLENDİRME (19 Aralık 2026)
// --------------------------------------------------------------
// "ZEKY ile haftayı değerlendirelim" yanıtlarının analizi. Yalnız kurucu müdür ve müdür
// (SEKME_YETKILERI.haftalikDegerlendirme). Kayıtlar memnuniyet/{veliEmail__YYYY-Www};
// Rules okumayı yönetime açar. Hesaplar js/haftalik-degerlendirme-core.mjs (ZEKY ile aynı dosya):
//   analiz()          → katılım, memnuniyet, son haftalar, soru soru dağılım, dikkat işaretleri
//   karsilastir()     → sınıflar arası karşılaştırma (konu sütunları + "fark nereden geliyor")
//   ogretmenBolumu()  → ayın son haftasındaki öğretmen bölümü (yalnız yönetim görür)
// Sınıf öğretmenleri personeller.sinifAtamalari + sinifAtamalari koleksiyonundan okunur (okunamazsa gösterilmez).
// Kullanım: m.panelKur("haftalikDegerlendirmeKok")
// ══════════════════════════════════════════════════════════════

import { analiz, karsilastir, ogretmenBolumu, soruOzeti, sablonCoz, haftaKodu, haftaOnce, haftaAraligi, haftaKisa,
  istanbul, metinDoldur, sinifCoz, ayinSonHaftasi, gonderimTarihi, GUN_ADLARI, KONULAR, AD } from '../js/haftalik-degerlendirme-core.mjs?v=1';
import { yuzSvg } from '../js/haftalik-degerlendirme-ui.mjs?v=1';

const P = () => window.PortalAPI;
const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ikon = (ad, b = 16) => `<i data-lucide="${ad}" style="width:${b}px;height:${b}px"></i>`;
const ikonCiz = () => { try { window.lucideYenile?.(); } catch (_) {} };
const HAFTA_SAYISI = 12;

const D = { kapId: '', kayitlar: [], sablon: null, ogrenciler: [], ogretmenler: {}, hafta: '', donem: 1, sinif: '', hata: '' };

async function yukle() {
  const { fb, db, state } = P();
  const buHafta = haftaKodu(istanbul().gun);
  const enEski = haftaOnce(buHafta, HAFTA_SAYISI + 2);
  const [sablonSnap, snap] = await Promise.all([
    fb.getDoc(fb.doc(db, 'ayarlar', 'memnuniyetAnketi')).catch(() => null),
    fb.getDocs(fb.query(fb.collection(db, 'memnuniyet'), fb.where('hafta', '>=', enEski)))
  ]);
  D.sablon = sablonCoz(sablonSnap && sablonSnap.exists() ? sablonSnap.data() : null);
  D.kayitlar = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  const ayar = state.ayarListesi || {};
  D.ogrenciler = (state.ogrenciList || []).filter(o => String(P().ogrenciDurum(o, ayar[o.id]) || 'aktif').toLocaleLowerCase('tr') === 'aktif')
    .map(o => ({ sinif: ayar[o.id]?.kayit?.sinif || o.sinif || '' }));
  D.ogretmenler = await ogretmenleriYukle().catch(() => ({}));
  const haftalar = [...new Set(D.kayitlar.map(k => k.hafta).filter(Boolean))].sort();
  if (!D.hafta) D.hafta = haftalar.at(-1) || buHafta;
}

// { "Lavanta Çiçekleri": ["Ayşe Yılmaz", …] } — personel kaydındaki ve sinifAtamalari koleksiyonundaki atamalar
async function ogretmenleriYukle() {
  const { fb, db } = P();
  const [pSnap, aSnap] = await Promise.all([
    fb.getDocs(fb.collection(db, 'personeller')),
    fb.getDocs(fb.collection(db, 'sinifAtamalari')).catch(() => ({ docs: [] }))
  ]);
  const atama = {};
  for (const d of aSnap.docs) { const v = d.data() || {}; const e = String(v.email || '').toLowerCase(); if (e && v.sinif) (atama[e] = atama[e] || []).push(v.sinif); }
  const sonuc = {};
  for (const d of pSnap.docs) {
    const v = d.data() || {};
    if (v.durum === 'arsiv' || v.durum === 'pasif') continue;
    const e = String(v.email || d.id || '').toLowerCase();
    const ad = String(v.adSoyad || v.ad || '').trim();
    if (!ad) continue;
    const siniflar = new Set([...(Array.isArray(v.sinifAtamalari) ? v.sinifAtamalari : []), ...(atama[e] || [])].map(sinifCoz));
    for (const s of siniflar) if (s !== 'Sınıfı belirsiz') (sonuc[s] = sonuc[s] || []).push(ad);
  }
  for (const s of Object.keys(sonuc)) sonuc[s] = [...new Set(sonuc[s])].sort((a, b) => a.localeCompare(b, 'tr'));
  return sonuc;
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
      <div class="hdy-hafta"><b>${esc(haftaAraligi(D.hafta))}</b><span>${esc(D.hafta)}${ayinSonHaftasi(D.hafta, D.sablon?.gonderGunu ?? 5) ? ' · öğretmen bölümü haftası' : ''}</span></div>
      <button type="button" class="hdy-ok" data-hdy-hafta="${esc(haftalar[i + 1] || '')}" ${i >= 0 && i < haftalar.length - 1 ? '' : 'disabled'} aria-label="Sonraki hafta">${ikon('chevron-right', 18)}</button>
      <button type="button" class="hdy-ikincil" data-hdy-csv>${ikon('download', 16)}CSV indir</button>
    </div>
    ${a.yanit || D.donem > 1 ? icerikHtml(a) : `<div class="hdy-bos">${ikon('inbox', 22)}<span>Bu hafta henüz yanıt yok. Form ${esc(GUN_ADLARI[D.sablon?.gonderGunu ?? 5] || 'Cuma')} ${esc(D.sablon?.gonderSaati || '19:00')}'da açılır.</span></div>${ogretmenBolumuHtml()}`}
    <p class="hdy-not">${ikon('info', 15)}<span>Memnuniyet, velinin haftalık sorulara verdiği yanıtların puan ortalamasıdır (%). Öğretmen sonuçlarını yalnız kurucu müdür ve müdür görür. Bir sınıfta yanıt azsa yüzde çok oynar; <b>Son 4 hafta</b> görünümüyle birlikte okuyun. Tek haftalık düşüş dalgalanma olabilir; iki hafta üst üste düşüş ve düşük katılım birlikte konuşulmalı. Soruları ve gönderimi ZEKY'de <b>Soru Düzenleme</b> ve <b>Değerlendirme Ayarları</b> ekranlarından değiştirirsiniz.</span></p>`;
  kap.querySelectorAll('[data-hdy-hafta]').forEach(b => b.addEventListener('click', () => { if (b.dataset.hdyHafta) { D.hafta = b.dataset.hdyHafta; ciz(); } }));
  kap.querySelectorAll('[data-hdy-donem]').forEach(b => b.addEventListener('click', () => { D.donem = Number(b.dataset.hdyDonem) || 1; ciz(); }));
  kap.querySelectorAll('[data-hdy-sinif]').forEach(b => b.addEventListener('click', () => {
    D.sinif = b.dataset.hdySinif || '';
    ciz();
    if (b.dataset.hdyKaydir) document.getElementById('hdySoruSoru')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));
  kap.querySelector('[data-hdy-csv]')?.addEventListener('click', () => csvIndir());
  ikonCiz();
}

function basHtml() {
  return `<div class="hdy-bas">
    <img src="img/giris/zeky-degerlendirme.webp" alt="" class="hdy-bas-zeky">
    <div><div class="hdy-ust">${ikon('smile-plus', 15)} VELİ GÖZÜYLE HAFTA</div>
      <h2>Haftalık Değerlendirme</h2>
      <p>"${esc(AD)}" yanıtlarının özeti: katılım, sınıflar arası karşılaştırma, ayın öğretmen bölümü, soru soru dağılım ve velilerin yazdıkları.</p></div></div>`;
}

const fmt = (x) => x == null ? '—' : Number(x).toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const yuzdeYaz = (x) => x == null ? '—' : '%' + Math.round(x);
const endeksRenk = (x) => x == null ? '#A3AEA6' : x >= 8 ? '#2F7A4A' : x >= 6.5 ? '#C99A0E' : '#C2413B';
const yuzdeRenk = (x) => endeksRenk(x == null ? null : x / 10);
// Okul ortalamasına göre hücre tonu
function farkSinifi(v, o) {
  if (v == null || o == null) return 'hdy-h-bos';
  const d = v - o;
  return d <= -10 ? 'hdy-h-cok' : d <= -5 ? 'hdy-h-az' : d >= 5 ? 'hdy-h-iyi' : 'hdy-h-ort';
}
const farkYaz = (d) => d == null || d === 0 ? '' : `${d > 0 ? '+' : '−'}${Math.abs(d)}`;

function icerikHtml(a) {
  const yorumSayisi = a.sorular.filter(s => s.tip === 'metin').reduce((t, s) => t + (s.metinler || []).length, 0);
  const mem = a.endeks == null ? null : Math.round(a.endeks * 10);
  const degisim = a.degisim == null ? null : Math.round(a.degisim * 10);
  return `
    <div class="hdy-kpi">
      <div><span>Katılım</span><b>${a.katilim == null ? '—' : '%' + a.katilim}</b><small>${a.yanit} / ${a.toplamVeli || '—'} veli</small></div>
      <div><span>Memnuniyet</span><b style="color:${yuzdeRenk(mem)}">${yuzdeYaz(mem)}</b>
        <small>${degisim == null ? 'Önceki hafta yok' : degisim === 0 ? 'Önceki haftayla aynı' : `${degisim > 0 ? '▲' : '▼'} ${Math.abs(degisim)} puan önceki haftaya göre`}</small></div>
      <div><span>Velilerin yazdıkları</span><b>${yorumSayisi}</b><small>yazılı paylaşım</small></div>
      <div class="${a.isaretler.length ? 'hdy-uyari' : ''}"><span>Dikkat</span><b>${a.isaretler.length}</b><small>${a.isaretler.length ? 'konuşulacak işaret' : 'işaret yok'}</small></div>
    </div>
    <div class="hdy-iki">
      <section class="hdy-kart"><h3>Son haftalar</h3>${trendSvg(a)}</section>
      <section class="hdy-kart"><h3>Dikkat edilecekler</h3>${a.isaretler.length
        ? `<ul class="hdy-isaretler">${a.isaretler.map(x => `<li data-tur="${esc(x.tur)}">${ikon(x.tur === 'katilim' ? 'users-round' : x.tur === 'dusus' ? 'trending-down' : 'circle-alert', 16)}<span><b>${esc(x.sinif)}</b> · ${esc(x.metin)}</span></li>`).join('')}</ul>`
        : `<p class="hdy-sakin">${ikon('sparkles', 16)}Bu hafta dikkat gerektiren bir işaret yok.</p>`}</section>
    </div>
    ${karsilastirmaHtml(a)}
    ${ogretmenBolumuHtml()}
    ${soruSoruHtml()}`;
}

// ── Sınıflar arası karşılaştırma ──
function karsilastirmaHtml(a) {
  const haftalar = Array.from({ length: D.donem }, (_, i) => haftaOnce(D.hafta, D.donem - 1 - i));
  const c = karsilastir(D.kayitlar, D.sablon, { haftalar, ogrenciler: D.ogrenciler });
  const trend = Object.fromEntries(a.siniflar.map(s => [s.sinif, s.trend]));
  const konular = c.konular;
  const hucre = (v, o, et) => `<td class="hdy-h ${farkSinifi(v, o)}" data-et="${esc(et)}"><b>${yuzdeYaz(v)}</b>${v != null && o != null && v !== o ? `<small>${farkYaz(v - o)}</small>` : ''}</td>`;
  const satirlar = c.siniflar.filter(s => s.yanit || s.toplam).map(s => {
    const ogr = D.ogretmenler[s.sinif] || [];
    return `<tr class="hdy-sinif-satir" data-hdy-sinif="${esc(s.sinif)}" data-hdy-kaydir="1" tabindex="0" title="Bu sınıfın soru soru dağılımını göster">
        <th scope="row"><span class="hdy-sinif-ad">${esc(s.sinif)}</span>${ogr.length ? `<small>${esc(ogr.join(', '))}</small>` : ''}</th>
        <td class="hdy-mem" data-et="Memnuniyet"><b style="color:${yuzdeRenk(s.memnuniyet)}">${yuzdeYaz(s.memnuniyet)}</b>${s.fark ? `<span class="hdy-fark ${s.fark < 0 ? 'hdy-eksi' : 'hdy-arti'}">${farkYaz(s.fark)}</span>` : ''}
          <div class="hdy-cubuk"><i style="width:${s.memnuniyet || 0}%;background:${yuzdeRenk(s.memnuniyet)}"></i></div></td>
        ${konular.map(k => hucre(s.konular[k]?.ort, c.okul.konular[k]?.ort, KONULAR[k]?.kisa || k)).join('')}
        <td class="hdy-kat" data-et="Katılım"><span class="hdy-katilim">${s.katilim == null ? '—' : '%' + s.katilim}</span><small>${s.yanit} yanıt${s.azYanit ? ' · <em class="hdy-az">az yanıt</em>' : ''}</small></td>
        <td class="hdy-kivilcim-hucre">${kivilcim(trend[s.sinif] || [])}</td>
      </tr>
      <tr class="hdy-neden-satir"><td colspan="${konular.length + 4}">${s.yanit
        ? `${ikon(s.fark != null && s.fark <= -3 ? 'search' : 'info', 14)}<span><b>Fark nereden geliyor?</b> ${esc(s.neden)}</span>`
        : `${ikon('inbox', 14)}<span>Bu dönemde yanıt yok.</span>`}</td></tr>`;
  }).join('');
  return `<section class="hdy-kart">
    <div class="hdy-kart-bas"><h3>Sınıflar arası karşılaştırma</h3>
      <div class="hdy-donem" role="group" aria-label="Dönem">
        <button type="button" data-hdy-donem="1" class="${D.donem === 1 ? 'hdy-acik' : ''}" aria-pressed="${D.donem === 1}">Bu hafta</button>
        <button type="button" data-hdy-donem="4" class="${D.donem === 4 ? 'hdy-acik' : ''}" aria-pressed="${D.donem === 4}">Son 4 hafta</button>
      </div></div>
    <p class="hdy-alt-yazi">${esc(D.donem === 1 ? haftaAraligi(D.hafta) : donemYazi(haftalar[0], D.hafta))} · Kutular okul ortalamasına göre renklenir; satıra tıklayınca o sınıfın soru soru dağılımı açılır.</p>
    <div class="hdy-kaydir"><table class="hdy-tablo hdy-karsi">
      <thead><tr><th>Sınıf</th><th>Memnuniyet</th>${konular.map(k => `<th>${esc(KONULAR[k]?.kisa || k)}</th>`).join('')}<th>Katılım</th><th>Son 8 hafta</th></tr></thead>
      <tbody>
        <tr class="hdy-okul"><th scope="row"><span class="hdy-sinif-ad">Okul ortalaması</span><small>${c.okul.yanit} yanıt</small></th>
          <td class="hdy-mem" data-et="Memnuniyet"><b>${yuzdeYaz(c.okul.memnuniyet)}</b></td>
          ${konular.map(k => `<td class="hdy-h hdy-h-okul" data-et="${esc(KONULAR[k]?.kisa || k)}"><b>${yuzdeYaz(c.okul.konular[k]?.ort)}</b></td>`).join('')}
          <td></td><td class="hdy-kivilcim-hucre">${kivilcim(a.genelTrend)}</td></tr>
        ${satirlar}
      </tbody></table></div>
    <div class="hdy-lejant hdy-isi"><span><i class="hdy-h-cok"></i>10+ puan altında</span><span><i class="hdy-h-az"></i>5–9 puan altında</span><span><i class="hdy-h-ort"></i>ortalamaya yakın</span><span><i class="hdy-h-iyi"></i>5+ puan üstünde</span></div>
  </section>`;
}

// "23 Kasım – 20 Aralık 2026" (ilk haftanın Pazartesi'si – son haftanın Pazar'ı)
function donemYazi(ilk, son) {
  const g = (t, yil) => new Date(t + 'T12:00:00Z').toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', ...(yil ? { year: 'numeric' } : {}), timeZone: 'UTC' });
  const a = gonderimTarihi(ilk, 1), b = gonderimTarihi(son, 0);
  return a && b ? `${g(a, a.slice(0, 4) !== b.slice(0, 4))} – ${g(b, true)}` : haftaAraligi(son);
}

// ── Ayın öğretmen bölümü ──
function ogretmenBolumuHtml() {
  const b = ogretmenBolumu(D.kayitlar, D.sablon, { hafta: D.hafta, ogrenciler: D.ogrenciler });
  if (!b) return '';
  const puanli = (D.sablon.sorular || []).filter(q => q.siklik === 'aylik' && q.tip !== 'metin' && q.tip !== 'coklu');
  if (!b.hafta) {
    let h = D.hafta, n = 0;
    while (!ayinSonHaftasi(h, D.sablon?.gonderGunu ?? 5) && n++ < 6) h = haftaOnce(h, -1);
    const t = gonderimTarihi(h, D.sablon?.gonderGunu ?? 5);
    const yaz = t ? new Date(t + 'T12:00:00Z').toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long', timeZone: 'UTC' }) : '';
    return `<section class="hdy-kart hdy-ogretmen"><div class="hdy-kart-bas"><h3>${ikon('heart-handshake', 17)} Ayın öğretmen bölümü</h3></div>
      <p class="hdy-sakin">${ikon('calendar-clock', 16)}Henüz yanıt yok. Bölüm her ayın son gönderim gününde forma eklenir${yaz ? `; sıradaki: <b>${esc(yaz)}</b>` : ''}.</p></section>`;
  }
  const kisa = ['Çocuğu tanıma', 'Gelişim bilgisi', 'Dinlenme', 'Çocuğun güveni'];
  const metinSoru = b.sorular.find(q => q.tip === 'metin');
  const satir = (s, okulMu) => `<tr class="${okulMu ? 'hdy-okul' : 'hdy-ay-satir'}"><th scope="row"><span class="hdy-sinif-ad">${esc(okulMu ? 'Okul ortalaması' : s.sinif)}</span>${!okulMu && (D.ogretmenler[s.sinif] || []).length ? `<small>${esc(D.ogretmenler[s.sinif].join(', '))}</small>` : ''}</th>
      <td class="hdy-mem" data-et="Ortalama"><b style="color:${yuzdeRenk(s.ort)}">${yuzdeYaz(s.ort)}</b></td>
      ${puanli.map((q, i) => `<td class="hdy-h ${okulMu ? 'hdy-h-okul' : farkSinifi(s.sorular[q.id], b.okul.sorular[q.id])}" data-et="${esc(kisa[i] || ('Soru ' + (i + 1)))}"><b>${yuzdeYaz(s.sorular[q.id])}</b></td>`).join('')}
      <td class="hdy-kat" data-et="Yanıt"><small>${s.yanit} yanıt</small></td></tr>`;
  return `<section class="hdy-kart hdy-ogretmen">
    <div class="hdy-kart-bas"><h3>${ikon('heart-handshake', 17)} Ayın öğretmen bölümü · ${esc(b.ay)}</h3><span class="hdy-gizli">${ikon('lock', 13)}Yalnız yönetim görür</span></div>
    <p class="hdy-alt-yazi">${esc(haftaAraligi(b.hafta))} formunda soruldu · ${b.yanit} veli yanıtladı. Sorular: ${puanli.map((q, i) => `<span title="${esc(metinDoldur(q.metin, 'çocuğunuz'))}">${esc(kisa[i] || ('Soru ' + (i + 1)))}</span>`).join(', ')}.</p>
    <div class="hdy-kaydir"><table class="hdy-tablo hdy-karsi hdy-karsi-ay">
      <thead><tr><th>Sınıf</th><th>Ortalama</th>${puanli.map((q, i) => `<th title="${esc(metinDoldur(q.metin, 'çocuğunuz'))}">${esc(kisa[i] || ('Soru ' + (i + 1)))}</th>`).join('')}<th>Yanıt</th></tr></thead>
      <tbody>${satir(b.okul, true)}${b.siniflar.filter(s => s.yanit).map(s => satir(s, false)).join('')}</tbody></table></div>
    ${metinSoru ? `<h4 class="hdy-alt-baslik">${esc(metinDoldur(metinSoru.metin, 'çocuğunuz'))}</h4>${(metinSoru.metinler || []).length
      ? yorumlarHtml(metinSoru.metinler) : '<p class="hdy-sakin">Bu ay yazılı teşekkür ya da öneri yok.</p>'}` : ''}
  </section>`;
}

// ── Soru soru (tüm okul ya da seçili sınıf) ──
function soruSoruHtml() {
  const siniflar = [...new Set([...D.ogrenciler.map(o => sinifCoz(o.sinif)), ...D.kayitlar.filter(k => k.hafta === D.hafta).map(k => sinifCoz(k.sinif))])]
    .filter(s => s !== 'Sınıfı belirsiz').sort((a, b) => a.localeCompare(b, 'tr'));
  if (D.sinif && !siniflar.includes(D.sinif)) D.sinif = '';
  const liste = D.kayitlar.filter(k => k.hafta === D.hafta && (!D.sinif || sinifCoz(k.sinif) === D.sinif));
  const sorular = (D.sablon.sorular || []).filter(q => q.siklik !== 'aylik').map(q => soruOzeti(q, liste));
  return `<div class="hdy-soru-bas" id="hdySoruSoru"><h3 class="hdy-baslik">Soru soru${D.sinif ? ` · ${esc(D.sinif)}` : ''}</h3>
      <div class="hdy-cipler" role="group" aria-label="Sınıf seçimi">
        <button type="button" data-hdy-sinif="" class="${!D.sinif ? 'hdy-acik' : ''}">Tüm okul</button>
        ${siniflar.map(s => `<button type="button" data-hdy-sinif="${esc(s)}" class="${D.sinif === s ? 'hdy-acik' : ''}">${esc(s)}</button>`).join('')}
      </div></div>
    ${D.sinif && (D.ogretmenler[D.sinif] || []).length ? `<p class="hdy-alt-yazi">${ikon('users-round', 14)} Sınıf öğretmenleri: ${esc(D.ogretmenler[D.sinif].join(', '))} · ${liste.length} yanıt</p>` : ''}
    ${liste.length ? `<div class="hdy-sorular">${sorular.map(soruHtml).join('')}</div>` : `<div class="hdy-bos">${ikon('inbox', 20)}<span>${D.sinif ? 'Bu sınıftan bu hafta yanıt yok.' : 'Bu hafta yanıt yok.'}</span></div>`}`;
}

function yorumlarHtml(metinler) {
  return `<ul class="hdy-yorumlar">${metinler.map(m => `<li><p>${esc(m.metin)}</p><small>${esc((m.ogrenciAd || '').split(' ')[0] || 'Veli')} · ${esc(m.sinif || '')}${m.tarih ? ' · ' + esc(new Date(m.tarih).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })) : ''}</small></li>`).join('')}</ul>`;
}

function soruHtml(s) {
  const metin = esc(metinDoldur(s.metin, 'çocuğunuz'));
  if (s.tip === 'metin') {
    return `<section class="hdy-kart hdy-genis"><h4>${metin}</h4>${(s.metinler || []).length
      ? yorumlarHtml(s.metinler) : '<p class="hdy-sakin">Bu hafta yazılı paylaşım yok.</p>'}</section>`;
  }
  const enCok = Math.max(1, ...(s.secenekler || []).map(o => o.adet));
  const satirlar = (s.tip === 'coklu' ? [...(s.secenekler || [])].sort((x, y) => y.adet - x.adet) : (s.secenekler || []));
  return `<section class="hdy-kart"><h4>${metin}</h4>
    <div class="hdy-soru-alt">${s.konu && KONULAR[s.konu] ? `<span class="hdy-konu">${esc(KONULAR[s.konu].kisa)}</span> · ` : ''}${s.adet} yanıt${s.ortalama != null ? ` · ortalama <b style="color:${endeksRenk(s.ortalama)}">%${Math.round(s.ortalama * 10)}</b>` : ''}${s.tip === 'coklu' ? ' · birden çok seçilebilir' : ''}</div>
    <ul class="hdy-dagilim">${satirlar.map((o, i) => `<li>
      ${s.tip === 'emoji' && (s.secenekler || []).length === 5 ? `<span class="hdy-yuz">${yuzSvg(i + 1, 22)}</span>` : ''}
      <span class="hdy-et">${esc(o.etiket)}</span>
      <span class="hdy-bar"><i style="width:${Math.round(o.adet / enCok * 100)}%;${s.tip === 'emoji' ? `background:${['#E5484D', '#F08C3A', '#E9B949', '#6DB37D', '#2F7A4A'][Math.min(4, i)]}` : ''}"></i></span>
      <span class="hdy-sayi">${o.adet} <small>%${o.oran}</small></span></li>`).join('')}</ul></section>`;
}

function kivilcim(dizi) {
  const v = dizi.map(x => x == null ? null : Number(x));
  if (!v.some(x => x != null)) return '<span class="hdy-sakin">—</span>';
  const w = 110, h = 28, n = Math.max(1, v.length - 1);
  const nokta = v.map((x, i) => x == null ? null : [i / n * w, h - (x / 10) * (h - 4) - 2]);
  const dolu = nokta.filter(Boolean);
  const yol = dolu.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
  const son = dolu.at(-1);
  return `<svg class="hdy-kivilcim" viewBox="-3 -3 ${w + 6} ${h + 6}" width="${w}" height="${h}" aria-hidden="true">${dolu.length > 1 ? `<path d="${yol}" fill="none" stroke="#2F6B45" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` : ''}${son ? `<circle cx="${son[0]}" cy="${son[1]}" r="3" fill="#2F6B45"/>` : ''}</svg>`;
}

// Memnuniyet çizgisi (%) + yanıt sayısı sütunları (son 8 hafta)
function trendSvg(a) {
  const h = a.sonHaftalar, n = h.length;
  if (!n) return '<p class="hdy-sakin">Henüz veri yok.</p>';
  const W = 560, H = 190, sol = 38, alt = 28, ust = 12, gen = W - sol - 10, yuk = H - alt - ust;
  const kenar = 24, x = (i) => sol + (n === 1 ? gen / 2 : kenar + i / (n - 1) * (gen - 2 * kenar));
  const maxK = Math.max(1, ...a.katilimTrend);
  const sutun = Math.min(34, gen / n * 0.5);
  const cizgi = a.genelTrend.map((v, i) => v == null ? null : [x(i), ust + yuk - (v / 10) * yuk]).filter(Boolean);
  return `<svg viewBox="0 0 ${W} ${H}" class="hdy-trend" role="img" aria-label="Son haftaların memnuniyeti ve yanıt sayısı">
    ${[0, 50, 100].map(t => `<line x1="${sol}" x2="${W - 10}" y1="${ust + yuk - t / 100 * yuk}" y2="${ust + yuk - t / 100 * yuk}" stroke="#E3E9DF"/><text x="${sol - 8}" y="${ust + yuk - t / 100 * yuk + 4}" text-anchor="end">%${t}</text>`).join('')}
    ${a.katilimTrend.map((k, i) => `<rect x="${x(i) - sutun / 2}" y="${ust + yuk - k / maxK * yuk * 0.55}" width="${sutun}" height="${k / maxK * yuk * 0.55}" rx="5" fill="${h[i] === a.hafta ? '#F4C430' : '#F6E6A6'}"><title>${k} yanıt</title></rect>`).join('')}
    ${cizgi.length > 1 ? `<path d="${cizgi.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ')}" fill="none" stroke="#1E4A33" stroke-width="2.5" stroke-linejoin="round"/>` : ''}
    ${a.genelTrend.map((v, i) => v == null ? '' : `<circle cx="${x(i)}" cy="${ust + yuk - v / 10 * yuk}" r="${h[i] === a.hafta ? 5 : 3.5}" fill="#1E4A33"><title>%${Math.round(v * 10)}</title></circle>`).join('')}
    ${h.map((k, i) => `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" class="${k === a.hafta ? 'hdy-secili' : ''}">${esc(haftaKisa(k))}</text>`).join('')}
  </svg>
  <div class="hdy-lejant"><span><i style="background:#1E4A33"></i>Memnuniyet (%)</span><span><i style="background:#F6E6A6"></i>Yanıt sayısı</span></div>`;
}

function csvIndir() {
  const sorular = (D.sablon.sorular || []);
  const satirlar = D.kayitlar.filter(k => k.hafta === D.hafta).map(k => {
    const y = k.yanitlar || {};
    return [k.hafta, sinifCoz(k.sinif), (k.ogrenciAd || ''), ...sorular.map(s => {
      const v = y[s.id];
      if (v == null || v === '') return '';
      const etiket = (d) => (s.secenekler || []).find(o => String(o.deger) === String(d))?.etiket || String(d);
      return Array.isArray(v) ? v.map(etiket).join('; ') : s.tip === 'metin' ? String(v) : etiket(v);
    })];
  });
  const bas = ['Hafta', 'Sınıf', 'Öğrenci', ...sorular.map(s => (s.siklik === 'aylik' ? '[Aylık] ' : '') + metinDoldur(s.metin, 'çocuğunuz'))];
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
@media (max-width:560px) { .hdy-bas { padding:16px; } .hdy-bas-zeky { width:64px; } .hdy-ikincil { margin-left:0; } .hdy-cubuk { width:80px; } }
.hdy-kart-bas { display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; margin-bottom:4px; }
.hdy-kart-bas h3 { margin:0; display:inline-flex; align-items:center; gap:8px; }
.hdy-alt-yazi { margin:2px 0 12px; font-size:12.5px; color:var(--hdy-soluk); line-height:1.55; }
.hdy-alt-yazi svg { vertical-align:-2px; margin-right:3px; }
.hdy-donem, .hdy-cipler { display:inline-flex; gap:4px; padding:3px; border-radius:12px; background:#EEF2EC; flex-wrap:wrap; }
.hdy-donem button, .hdy-cipler button { border:0; background:transparent; padding:7px 12px; border-radius:9px; font:inherit; font-size:13px; font-weight:700; color:var(--hdy-soluk); cursor:pointer; }
.hdy-donem button.hdy-acik, .hdy-cipler button.hdy-acik { background:#fff; color:var(--hdy-yesil); box-shadow:0 1px 3px rgba(23,38,29,.12); }
.hdy-donem button:focus-visible, .hdy-cipler button:focus-visible, .hdy-sinif-satir:focus-visible { outline:2px solid var(--hdy-yesil); outline-offset:2px; }
.hdy-kaydir { overflow-x:auto; margin:0 -4px; padding:0 4px; }
.hdy-karsi { min-width:720px; }
.hdy-karsi th small, .hdy-karsi td small { display:block; margin-top:2px; font-size:11.5px; font-weight:500; color:var(--hdy-soluk); }
.hdy-karsi thead th { white-space:nowrap; }
.hdy-sinif-ad { font-weight:700; color:var(--hdy-murekkep); }
.hdy-sinif-satir { cursor:pointer; } .hdy-sinif-satir:hover th, .hdy-sinif-satir:hover td { background:#FAFCF8; }
.hdy-mem { white-space:nowrap; } .hdy-mem .hdy-cubuk { width:96px; margin-top:4px; }
.hdy-fark { display:inline-block; margin-left:6px; padding:1px 6px; border-radius:6px; font-size:11.5px; font-weight:700; vertical-align:3px; }
.hdy-fark.hdy-eksi { background:#FDE7E4; color:#B4231B; } .hdy-fark.hdy-arti { background:#E3F3E6; color:#1E6B3A; }
.hdy-h { text-align:center !important; border-radius:0; }
.hdy-h b { font-size:15px !important; }
.hdy-h small { display:inline !important; margin-left:3px; font-weight:700 !important; }
.hdy-h-cok { background:#FDE7E4; color:#B4231B; } .hdy-h-cok b, .hdy-h-cok small { color:#B4231B !important; }
.hdy-h-az { background:#FFF1D6; } .hdy-h-az b, .hdy-h-az small { color:#8A5A00 !important; }
.hdy-h-iyi { background:#E3F3E6; } .hdy-h-iyi b, .hdy-h-iyi small { color:#1E6B3A !important; }
.hdy-h-ort { background:#F6F8F4; } .hdy-h-okul { background:#fff; } .hdy-h-bos { color:#A3AEA6; }
.hdy-okul th, .hdy-okul td { background:#F4F7F1; border-top:0 !important; }
.hdy-katilim { font-weight:700; color:var(--hdy-murekkep); }
.hdy-az { font-style:normal; color:#B45309; font-weight:700; }
.hdy-neden-satir td { border-top:0 !important; padding:0 8px 12px !important; font-size:12.5px; line-height:1.55; color:#3D4A42; }
.hdy-neden-satir td { display:table-cell; }
.hdy-neden-satir svg { vertical-align:-2px; margin-right:6px; color:var(--hdy-soluk); }
.hdy-neden-satir b { color:var(--hdy-murekkep); font-family:inherit; font-size:12.5px; }
.hdy-isi { flex-wrap:wrap; row-gap:6px; } .hdy-isi span { white-space:nowrap; }
.hdy-isi i { border:1px solid #E1E8DD; }
.hdy-isi .hdy-h-cok { background:#FDE7E4; } .hdy-isi .hdy-h-az { background:#FFF1D6; } .hdy-isi .hdy-h-ort { background:#F6F8F4; } .hdy-isi .hdy-h-iyi { background:#E3F3E6; }
.hdy-ogretmen { border-color:#F1DC94; background:linear-gradient(180deg,#FFFBEA 0,#fff 120px); }
.hdy-gizli { display:inline-flex; align-items:center; gap:5px; padding:4px 10px; border-radius:999px; background:#FFF1C9; color:#7A5300; font-size:12px; font-weight:700; }
.hdy-alt-baslik { margin:16px 0 0 !important; }
.hdy-soru-bas { display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; margin:20px 2px 10px; scroll-margin-top:80px; }
.hdy-soru-bas .hdy-baslik { margin:0; }
.hdy-konu { display:inline-block; padding:1px 7px; border-radius:6px; background:#EEF2EC; color:var(--hdy-yesil); font-weight:700; font-size:11.5px; }
@media (max-width:560px) { .hdy-donem button, .hdy-cipler button { padding:6px 9px; font-size:12.5px; } }
/* Telefonda karşılaştırma tabloları kart olur: sınıf adı ve memnuniyet tam satır, konular yan yana */
@media (max-width:700px) {
  .hdy-karsi { min-width:0; }
  .hdy-karsi thead { display:none; }
  .hdy-karsi tbody, .hdy-karsi tr { display:block; }
  .hdy-karsi tr.hdy-sinif-satir, .hdy-karsi tr.hdy-okul, .hdy-karsi tr.hdy-ay-satir { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:6px; padding:10px 0 6px; border-top:1px solid #EEF2EC; }
  .hdy-karsi-ay tr.hdy-okul, .hdy-karsi-ay tr.hdy-ay-satir { grid-template-columns:repeat(2,minmax(0,1fr)); }
  .hdy-karsi tr > th, .hdy-karsi tr > td { border-top:0 !important; padding:6px 8px !important; border-radius:10px; }
  .hdy-karsi tr > th, .hdy-karsi tr > .hdy-mem, .hdy-karsi tr > .hdy-kat { grid-column:1 / -1; }
  .hdy-karsi tr.hdy-okul { background:#F4F7F1; border-radius:14px; padding:6px; border-top:0; }
  .hdy-karsi td:empty, .hdy-karsi .hdy-kivilcim-hucre { display:none; }
  .hdy-karsi td[data-et]::before { content:attr(data-et); display:block; margin-bottom:2px; font-size:11px; font-weight:700; color:var(--hdy-soluk); }
  .hdy-karsi .hdy-h { text-align:left !important; }
  .hdy-karsi .hdy-kat span, .hdy-karsi .hdy-kat small { display:inline !important; margin-right:6px; }
  .hdy-neden-satir td { display:block; padding:0 2px 12px !important; }
}
`;
  document.head.appendChild(st);
}

if (typeof window !== 'undefined') window.haftalikDegerlendirmeYonetim = { panelKur };

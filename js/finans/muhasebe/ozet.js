// ═══════════════════════════════════════════════════════════════
// MUHASEBE › ÖZET
// Sayaçlı kartlar, bekleyen işler kuyruğu, kontrol sayaçları, her biri
// başka bir soruyu cevaplayan grafikler ve canlı listeler.
// Anlık: giderler, fiş ve kredi kartı talepleri dinlenir ve hemen işlenir;
// tahsilat, veli bildirimi ve fatura değişince veri sessizce yeniden okunur.
// Renkler her yerde aynı anlamdadır: yeşil gelir, mercan gider, lacivert net,
// amber bekleyen, kırmızı gecikmiş, mor fatura.
// ═══════════════════════════════════════════════════════════════
import {esc,para,bugun} from '../core.js?v=290';
import {okulVerisi} from '../data.js?v=257';
import {faturaKayitlariOku} from '../odemeler/sayfa.js?v=11';
import {muhasebeOzeti,degisim,ayKisa,GIDER_GRUPLARI} from './hesap.js?v=3';

export const RENK = {gelir: '#12a36b', gider: '#e0614f', net: '#3b3fb6', bekleyen: '#f0a020', gecikmis: '#d62f3a', fatura: '#7c5cdb', notr: '#cfd5e3'};
const GIDER_RENK = {personel: '#3b3fb6', sabit: '#7c5cdb', isletme: '#f0a020', diger: '#9aa3b8'};
const PLAN_RENK = {pesin: '#12a36b', kismi_pesin: '#2f7de1', onodemeli: '#f0a020', esit: '#9aa3b8', ucretsiz: '#a47ae8', mahsup: '#2fb3a0'};
const YAS_RENK = ['#f6c453', '#f09a3c', '#e8663a', '#d62f3a'];
const kisa = v => { const n = Number(v) || 0, m = Math.abs(n); return (n < 0 ? '−' : '') + (m >= 1e6 ? (m / 1e6).toLocaleString('tr-TR', {maximumFractionDigits: 2}) + ' mn ₺' : m >= 1000 ? (m / 1000).toLocaleString('tr-TR', {maximumFractionDigits: 1}) + ' bin ₺' : para(m)); };
const trTarih = s => /^\d{4}-\d{2}-\d{2}/.test(s || '') ? new Date(s.slice(0, 10) + 'T12:00:00Z').toLocaleDateString('tr-TR', {day: 'numeric', month: 'short', timeZone: 'UTC'}) : '—';
const gunYazi = g => g < 0 ? `${-g} gün geçti` : g === 0 ? 'bugün' : `${g} gün`;
const lucide = el => { try { window.lucideYenile ? window.lucideYenile(el) : window.lucide?.createIcons?.(); } catch (_) {} };

function degisimHtml(simdi, once, iyiYon = 1) {
  const d = degisim(simdi, once);
  if (d === null) return '<small class="mo-soluk">geçen ay veri yok</small>';
  const iyi = d * iyiYon >= 0;
  return `<small class="mo-degisim" data-iyi="${iyi}">${d >= 0 ? '▲' : '▼'} %${Math.abs(d)} <span>geçen aya göre</span></small>`;
}

export function ozetHtml(z, {faturaGorunur = true, guncel = ''} = {}) {
  const k = z.kpi, ayAdi = new Date(z.buAy + '-15T12:00:00Z').toLocaleDateString('tr-TR', {month: 'long', timeZone: 'UTC'});
  const netPoz = k.buAyNet >= 0;
  const kuyruk = z.kuyruk.filter(q => faturaGorunur || q.kod !== 'fatura');
  return `<header class="mo-hero"><div><span class="mo-ust">MUHASEBE</span><h1>Muhasebe özeti</h1><p>Tahsilat, gider, fatura ve bekleyen işler tek bakışta. Kartlara ve sayaçlara tıklayınca ilgili ekran açılır.</p></div><span class="mo-canli" title="Gider, talep ve tahsilat değişince kendiliğinden güncellenir"><i></i>Canlı · ${esc(guncel)}</span></header>
  <div class="mo-kpi">
    <article data-ton="gelir"><span>${esc(ayAdi[0].toLocaleUpperCase('tr') + ayAdi.slice(1))} tahsilatı</span><strong>${esc(kisa(k.buAyGelir))}</strong>${degisimHtml(k.buAyGelir, k.oncekiAyGelir)}</article>
    <article data-ton="gider"><span>${esc(ayAdi[0].toLocaleUpperCase('tr') + ayAdi.slice(1))} gideri</span><strong>${esc(kisa(k.buAyGider))}</strong>${degisimHtml(k.buAyGider, k.oncekiAyGider, -1)}</article>
    <article data-ton="${netPoz ? 'net' : 'gecikmis'}"><span>Bu ay net (gelir − gider)</span><strong>${esc(kisa(k.buAyNet))}</strong><small class="mo-soluk">Dönem: ${esc(kisa(k.donemNet))}</small></article>
    <article data-ton="plan"><span>Dönem tahsilat oranı</span><strong>%${k.oran}</strong><div class="mo-bar"><i style="width:${Math.min(100, k.oran)}%"></i></div><small class="mo-soluk">${esc(kisa(k.tahsil))} / ${esc(kisa(k.plan))}</small></article>
    <button type="button" data-ton="gecikmis" data-git="odemeler:gecikti"><span>Gecikmiş alacak</span><strong>${esc(kisa(k.gecikmis))}</strong><small class="mo-soluk">${k.gecikenCocuk} çocuk · ayrıntı →</small></button>
  </div>
  <section class="mo-blok"><h2>Bekleyen işler</h2><div class="mo-kuyruk">${kuyruk.map(q => `<button type="button" data-git="${q.hedef}" data-ton="${q.ton}" data-bos="${!q.sayi}"><b>${q.sayi}</b><div><strong>${esc(q.ad)}</strong><small>${q.sayi ? (q.tutar ? esc(kisa(q.tutar)) : esc(q.alt || '')) : 'Bekleyen yok'}</small></div><i data-lucide="chevron-right" aria-hidden="true"></i></button>`).join('')}</div></section>
  <section class="mo-grafikler">
    <article class="mo-kart mo-genis"><header><h2>Aylık gelir, gider ve net</h2><div class="mo-lejant"><span style="--r:${RENK.gelir}">Tahsilat (gelir)</span><span style="--r:${RENK.gider}">Gider</span><span style="--r:${RENK.net}" data-cizgi>Net fark</span></div></header><p class="mo-aciklama">Paranın girdiği ve çıktığı aya göre. Çizgi iki çubuk arasındaki farkı gösterir; sıfırın altı o ay giderin tahsilatı aştığı anlamına gelir.</p><div class="mo-tuval" style="height:280px"><canvas id="moGelirGider" role="img" aria-label="Aylık gelir, gider ve net fark grafiği"></canvas></div></article>
    <article class="mo-kart"><header><h2>Aidat tahsilatı ay ay</h2><div class="mo-lejant"><span style="--r:${RENK.gelir}">Tahsil edildi</span><span style="--r:${RENK.bekleyen}">Bekliyor</span><span style="--r:${RENK.gecikmis}">Gecikti</span></div></header><p class="mo-aciklama">Her ayın aidat planı: ne kadarı geldi, ne kadarı bekliyor, ne kadarı gecikti.</p><div class="mo-tuval"><canvas id="moTahsilat" role="img" aria-label="Aylara göre aidat tahsilat durumu"></canvas></div></article>
    <article class="mo-kart"><header><h2>Giderler nereye gidiyor?</h2></header><p class="mo-aciklama">Dönem giderlerinin gruplara dağılımı.</p><div class="mo-tuval mo-halka"><canvas id="moGider" role="img" aria-label="Gider dağılımı"></canvas><div class="mo-merkez"><small>Dönem gideri</small><b>${esc(kisa(k.donemGider))}</b></div></div>${z.giderDagilim.length ? `<ul class="mo-liste-lejant">${z.giderDagilim.map(g => `<li><i style="background:${GIDER_RENK[g.kod]}"></i>${esc(g.ad)}<b>${esc(kisa(g.tutar))}</b></li>`).join('')}</ul>` : '<p class="mo-bos">Bu dönem gider kaydı yok.</p>'}</article>
    <article class="mo-kart"><header><h2>Gecikmiş alacak kaç gündür bekliyor?</h2></header><p class="mo-aciklama">Vadesi geçmiş tutarların yaşı. Aşağı indikçe tahsil etmek zorlaşır.</p><div class="mo-tuval" style="height:190px"><canvas id="moYas" role="img" aria-label="Alacak yaşlandırma"></canvas></div></article>
    <article class="mo-kart"><header><h2>Ödeme planları</h2></header><p class="mo-aciklama">Öğrencilerin ödeme planı türüne göre dağılımı.</p><div class="mo-tuval mo-halka"><canvas id="moPlan" role="img" aria-label="Ödeme planı dağılımı"></canvas><div class="mo-merkez"><small>Öğrenci</small><b>${k.ogrenci}</b></div></div><ul class="mo-liste-lejant">${z.planDagilim.map(p => `<li><i style="background:${PLAN_RENK[p.kod]}"></i>${esc(p.ad)}<b>${p.sayi}</b></li>`).join('')}</ul>${k.ucretsizCocuk ? `<p class="mo-not">🎁 ${k.ucretsizCocuk} öğrenci ücretsiz / mahsup · bu dönem okulun vazgeçtiği <b>${esc(kisa(k.vazgecilen))}</b></p>` : ''}</article>
    <article class="mo-kart mo-genis"><header><h2>Sınıflara göre tahsilat</h2></header><p class="mo-aciklama">Vadesi gelmiş ödemelerin yüzde kaçı tahsil edildi.</p><div class="mo-siniflar">${z.sinifOran.map(s => `<div><span>${esc(s.sinif)}</span><div class="mo-bar" data-ton="${s.oran >= 90 ? 'iyi' : s.oran >= 70 ? 'orta' : 'dusuk'}"><i style="width:${s.oran}%"></i></div><b>%${s.oran}</b><small>${esc(kisa(s.tahsil))} / ${esc(kisa(s.plan))}</small></div>`).join('') || '<p class="mo-bos">Henüz vadesi gelen ödeme yok.</p>'}</div></article>
  </section>
  <section class="mo-blok"><h2>Kontrol edilmesi gerekenler</h2><div class="mo-kontrol">${z.kontroller.filter(c => faturaGorunur || c.kod !== 'mukerrer').map(c => `<button type="button" data-git="${c.hedef}" data-sifir="${!c.sayi}" title="${esc(c.aciklama)}"><b>${c.sayi || '✓'}</b><strong>${esc(c.ad)}</strong><small>${esc(c.sayi ? c.aciklama : 'Sorun yok')}</small></button>`).join('')}</div></section>
  <section class="mo-listeler">
    <article class="mo-kart"><header><h2>Son tahsilatlar</h2><button type="button" data-git="odemeler">Tümü →</button></header>${tablo(['Tarih', 'Çocuk', 'Kalem', 'Tutar'], z.sonTahsilatlar.map(r => [trTarih(r.tarih), r.ogrenci, r.kalem, para(r.tutar)]), 'Henüz tarihli tahsilat yok.', 'gelir')}</article>
    <article class="mo-kart"><header><h2>Son giderler</h2><button type="button" data-git="gelirgider:giderler">Giderler →</button></header>${tablo(['Tarih', 'Açıklama', 'Grup', 'Tutar'], z.sonGiderler.map(g => [trTarih(g.tarih), g.aciklama || '—', GIDER_GRUPLARI[g.grup], para(g.tutar)]), 'Bu dönem gider kaydı yok.', 'gider')}</article>
    ${faturaGorunur ? `<article class="mo-kart"><header><h2>Son kesilen faturalar</h2><button type="button" data-git="faturalar">Tümü →</button></header>${tablo(['Tarih', 'Çocuk', 'No', 'Tutar'], z.sonFaturalar.map(f => [trTarih(f.faturaTarihi || f.tarih), f.ogrenci || '—', f.no, para(f.tutar)]), 'Henüz eşleşmiş fatura yok.', 'fatura')}</article>
    <article class="mo-kart"><header><h2>Fatura son günleri</h2><button type="button" data-git="faturalar">Faturalar →</button></header>${tablo(['Son gün', 'Çocuk', 'Tutar', ''], z.yaklasanFaturalar.map(f => [trTarih(f.sonGun), f.ogrenci || '—', para(f.tutar), `<span class="mo-etiket" data-ton="${f.kalanGun < 0 ? 'gecikmis' : f.kalanGun <= 2 ? 'bekleyen' : 'notr'}">${esc(gunYazi(f.kalanGun))}</span>`]), 'Kesilmeyi bekleyen fatura yok. 🎉', 'fatura', true)}</article>` : ''}
    <article class="mo-kart mo-genis"><header><h2>Önümüzdeki 14 günün ödemeleri</h2><button type="button" data-git="odemeler">Ödemeler →</button></header>${tablo(['Vade', 'Çocuk', 'Kalem', 'Tutar'], z.yaklasanVadeler.map(r => [`${trTarih(r.vade)} <small>${esc(gunYazi(r.kalanGun))}</small>`, r.ogrenci, r.kalem, para(r.tutar)]), '14 gün içinde vadesi gelen ödeme yok.', 'bekleyen', true)}</article>
  </section>`;
}
// html: son sütun HTML ise true (yalnız kendi ürettiğimiz etiketler)
function tablo(baslik, satirlar, bos, ton, sonHtml = false) {
  if (!satirlar.length) return `<p class="mo-bos">${esc(bos)}</p>`;
  return `<table class="mo-tablo" data-ton="${ton}"><thead><tr>${baslik.map(b => `<th>${esc(b)}</th>`).join('')}</tr></thead><tbody>${satirlar.map(r => `<tr>${r.map((c, i) => `<td>${(sonHtml && i === r.length - 1) || (i === 0 && String(c).includes('<small>')) ? c : esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

// ── Grafikler (Chart.js) ───────────────────────────────────────
function grafikleriCiz(root, z) {
  const C = window.Chart; if (!C) return;
  (root._grafikler || []).forEach(g => { try { g.destroy(); } catch (_) {} });
  root._grafikler = [];
  const yeni = (id, cfg) => { const el = root.querySelector('#' + id); if (el) root._grafikler.push(new C(el, cfg)); };
  const tl = v => kisa(v), ortak = {responsive: true, maintainAspectRatio: false, animation: {duration: 350}};
  const tooltipTl = {callbacks: {label: c => `${c.dataset.label}: ${para(c.parsed.y ?? c.parsed.x ?? c.parsed)}`}};
  yeni('moGelirGider', {type: 'bar', data: {labels: z.aylik.map(a => a.etiket), datasets: [
    {type: 'line', label: 'Net fark', data: z.aylik.map(a => a.net), borderColor: RENK.net, backgroundColor: RENK.net, borderWidth: 2.5, pointRadius: 4, tension: .3, order: 0},
    {label: 'Tahsilat', data: z.aylik.map(a => a.gelir), backgroundColor: RENK.gelir, borderRadius: 6, maxBarThickness: 34, order: 1},
    {label: 'Gider', data: z.aylik.map(a => a.gider), backgroundColor: RENK.gider, borderRadius: 6, maxBarThickness: 34, order: 1}
  ]}, options: {...ortak, plugins: {legend: {display: false}, tooltip: tooltipTl}, scales: {y: {ticks: {callback: tl}, grid: {color: '#eef0f6'}}, x: {grid: {display: false}}}}});
  yeni('moTahsilat', {type: 'bar', data: {labels: z.tahsilatAylari.map(a => a.etiket), datasets: [
    {label: 'Tahsil edildi', data: z.tahsilatAylari.map(a => a.tahsil), backgroundColor: RENK.gelir, stack: 's', borderRadius: 4},
    {label: 'Bekliyor', data: z.tahsilatAylari.map(a => a.bekleyen), backgroundColor: RENK.bekleyen, stack: 's', borderRadius: 4},
    {label: 'Gecikti', data: z.tahsilatAylari.map(a => a.gecikmis), backgroundColor: RENK.gecikmis, stack: 's', borderRadius: 4}
  ]}, options: {...ortak, plugins: {legend: {display: false}, tooltip: {callbacks: {label: c => `${c.dataset.label}: ${para(c.parsed.y)}`, footer: it => { const a = z.tahsilatAylari[it[0].dataIndex]; return `Plan ${para(a.plan)} · %${a.oran} tahsil`; }}}}, scales: {y: {stacked: true, ticks: {callback: tl}, grid: {color: '#eef0f6'}}, x: {stacked: true, grid: {display: false}}}}});
  const halka = (id, etiket, veri, renk) => yeni(id, {type: 'doughnut', data: {labels: etiket, datasets: [{data: veri, backgroundColor: renk, borderWidth: 2, borderColor: '#fff'}]}, options: {...ortak, cutout: '68%', plugins: {legend: {display: false}}}});
  if (z.giderDagilim.length) halka('moGider', z.giderDagilim.map(g => g.ad), z.giderDagilim.map(g => g.tutar), z.giderDagilim.map(g => GIDER_RENK[g.kod]));
  halka('moPlan', z.planDagilim.map(p => p.ad), z.planDagilim.map(p => p.sayi), z.planDagilim.map(p => PLAN_RENK[p.kod]));
  yeni('moYas', {type: 'bar', data: {labels: z.yaslandirma.map(y => y.ad), datasets: [{label: 'Gecikmiş', data: z.yaslandirma.map(y => y.tutar), backgroundColor: YAS_RENK, borderRadius: 6, maxBarThickness: 26}]}, options: {...ortak, indexAxis: 'y', plugins: {legend: {display: false}, tooltip: {callbacks: {label: c => para(c.parsed.x)}}}, scales: {x: {ticks: {callback: tl}, grid: {color: '#eef0f6'}}, y: {grid: {display: false}}}}});
}

// ── Sayfa ──────────────────────────────────────────────────────
export async function muhasebeOzetSayfasi(root, ctx) {
  root.classList.add('mo-sayfa');
  const fb = ctx.fb, db = ctx.db;
  let data = null, fatura = {kayitlar: []}, fis = [], kk = [], zamanlayici = null, okunuyor = false, sonraTekrar = false;
  const faturaGorunur = ['kurucu_mudur', 'mudur', 'muhasebe'].includes(ctx.rol) || !!ctx.isAdmin;
  const okuKoleksiyon = async ad => { try { const s = await fb.getDocs(fb.collection(db, ad)); return s.docs.map(d => ({id: d.id, ...d.data()})); } catch (_) { return []; } };

  async function yukle(sessiz = false) {
    if (okunuyor) { sonraTekrar = true; return; }
    okunuyor = true;
    if (!sessiz) root.innerHTML = '<p class="mo-yukleniyor" role="status">Muhasebe özeti hazırlanıyor…</p>';
    try {
      try { await window.portalAracYukle?.('chart'); } catch (_) {}
      data = await okulVerisi(ctx);
      [fatura, fis, kk] = await Promise.all([faturaGorunur ? faturaKayitlariOku(ctx, data) : {kayitlar: []}, okuKoleksiyon('fisTalepleri'), okuKoleksiyon('krediKartiTalepleri')]);
      ciz();
      dinle();
    } catch (e) {
      if (!sessiz) root.innerHTML = `<p role="alert">Muhasebe özeti okunamadı: ${esc(e.message)}</p><button type="button" class="mo-dugme" data-tekrar>Yeniden dene</button>`;
      root.querySelector('[data-tekrar]')?.addEventListener('click', () => yukle());
    } finally {
      okunuyor = false;
      if (sonraTekrar) { sonraTekrar = false; yukle(true); }
    }
  }
  function ciz() {
    if (!data) return;
    const z = muhasebeOzeti(data, {faturaKayitlari: fatura.kayitlar, fisTalepleri: fis, kkTalepleri: kk});
    const guncel = new Date().toLocaleTimeString('tr-TR', {hour: '2-digit', minute: '2-digit'});
    const kayma = window.scrollY;
    root.innerHTML = ozetHtml(z, {faturaGorunur, guncel});
    lucide(root);
    grafikleriCiz(root, z);
    root.querySelectorAll('[data-git]').forEach(b => b.onclick = () => ctx.git?.(b.dataset.git));
    window.scrollTo(0, kayma);
    const kq = Object.fromEntries(z.kuyruk.map(q => [q.kod, q.sayi]));
    ctx.rozetler?.({talepler: kq.bildirim + kq.fis + kq.kk, faturalar: faturaGorunur ? z.kpi.faturaGecikmis : 0, odemeler: z.kpi.gecikenCocuk});
  }
  // Anlık güncelleme: küçük koleksiyonlar doğrudan, tahsilat/fatura değişince sessiz yeniden okuma
  function dinle() {
    if (root._dinleyiciler || !fb.onSnapshot) return;
    const ilk = new Set(), kapat = [];
    const izle = (ad, isle) => { try { kapat.push(fb.onSnapshot(fb.collection(db, ad), s => { if (!root.isConnected) return temizle(); if (!ilk.has(ad)) { ilk.add(ad); return; } isle(s.docs.map(d => ({id: d.id, ...d.data()}))); }, () => {})); } catch (_) {} };
    const yenidenOku = () => { clearTimeout(zamanlayici); zamanlayici = setTimeout(() => yukle(true), 1500); };
    izle('giderler', d => { if (data) { data.giderler = d; ciz(); } });
    izle('fisTalepleri', d => { fis = d; ciz(); });
    izle('krediKartiTalepleri', d => { kk = d; ciz(); });
    izle('odemeBildirimleri', yenidenOku);
    izle('odemeler', yenidenOku);
    if (faturaGorunur) izle('faturaHazirlik', yenidenOku);
    function temizle() { kapat.forEach(f => { try { f(); } catch (_) {} }); root._dinleyiciler = null; }
    root._dinleyiciler = kapat;
  }
  root._yenile = () => yukle(true);
  await yukle();
}

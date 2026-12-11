// ═══════════════════════════════════════════════════════════════
// FATURALAR — Muhasebe › Faturalar sekmesi ve aidat kutucuğundaki "Faturasını kes"
// Çocuk × ay eşleştirmesi: her tahsilatın fatura durumu (kesildi / taslak /
// eksik / gecikti / düzeltme / istisna). Gerçek fatura kesme kapalıdır;
// pencere taslağı hazırlar, İşbaşı'nda kesilen fatura numarasıyla eşleştirir.
// ═══════════════════════════════════════════════════════════════
import {esc,para} from '../core.js?v=290';
import {okulVerisi,ogrenciVerisi} from '../data.js?v=257';
import {theme} from './ui.js?v=260';
import {readDrafts,draftRows} from './drafts.js?v=258';
import {zenginlestir,taslakPenceresi,invoiceWorkspace} from './workspace.js?v=262';
import {trTarih,mevcutFatura} from './sure.js?v=258';

export const FATURA_ROLLERI = ['kurucu_mudur', 'mudur', 'muhasebe'];
export const yetkili = ctx => !!ctx.isAdmin || FATURA_ROLLERI.includes(ctx.rol);

// Tek tahsilatın fatura durumu
export function faturaDurumu(d) {
  const p = d.decision || {};
  if (d.unavailable) return 'kaynak';
  if (p.correction) return 'duzeltme';
  if (d.mevcut || mevcutFatura(p)) return 'kesildi';
  if (p.requirement === 'excluded') return 'istisna';
  if (p.requirement === 'required') return p.reviewed && d.status !== 'source_changed' ? 'hazir' : 'taslak';
  return d.sure?.durum === 'doldu' ? 'gecikti' : 'eksik';
}
export const DURUMLAR = {
  gecikti: {ad: 'Gecikti', kisa: 'Gecikti', oncelik: 7},
  kaynak: {ad: 'Kaynak değişti', kisa: 'Kontrol', oncelik: 6},
  duzeltme: {ad: 'Düzeltme (iptal/iade)', kisa: 'Düzeltme', oncelik: 5},
  eksik: {ad: 'Fatura bekliyor', kisa: 'Eksik', oncelik: 4},
  taslak: {ad: 'Taslak', kisa: 'Taslak', oncelik: 3},
  hazir: {ad: 'Kesime hazır', kisa: 'Hazır', oncelik: 2},
  kesildi: {ad: "İşbaşı'nda kesildi", kisa: '✓', oncelik: 1},
  istisna: {ad: 'Fatura kesilmeyecek', kisa: 'Yok', oncelik: 0}
};
const AY = /^\d{4}-(0[1-9]|1[0-2])$/;
const ayEtiketi = k => new Date(Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, 15)).toLocaleDateString('tr-TR', {month: 'short', timeZone: 'UTC'}) + ' ' + k.slice(2, 4);

// Çocuk × ay matrisi. Ay dışı kalemler (peşinat, diğer ücretler) "Diğer" sütununda toplanır.
const ACIK = ['eksik', 'gecikti', 'duzeltme', 'kaynak'];
const BEKLEYEN = ['eksik', 'gecikti', 'taslak', 'hazir', 'duzeltme', 'kaynak'];
export function ogrenciAyMatrisi(rows, data) {
  const aylar = [...new Set((data.satirlar || []).map(r => r.id).filter(k => AY.test(k)))].sort();
  const ogrenciler = (data.ogrenciler || []).map(o => {
    const kendi = rows.filter(d => d.source?.ogrenciId === o.id);
    const hucre = anahtar => {
      const liste = kendi.filter(d => anahtar === 'diger' ? !AY.test(d.source.kalemId) : d.source.kalemId === anahtar);
      if (!liste.length) {
        const plan = (data.satirlar || []).filter(r => r.ogrenciId === o.id && (anahtar === 'diger' ? !AY.test(r.id) : r.id === anahtar));
        return {durum: plan.some(r => Number(r.beklenen) > 0) ? 'odeme_yok' : 'bos', satirlar: []};
      }
      const durumlar = liste.map(faturaDurumu);
      const durum = [...durumlar].sort((a, b) => DURUMLAR[b].oncelik - DURUMLAR[a].oncelik)[0];
      const no = liste.map(d => d.mevcut?.no).filter(Boolean);
      return {durum, satirlar: liste, uyari: liste.some(d => d.uyari), tutar: liste.reduce((s, d) => s + d.amountMinor, 0), no};
    };
    const hucreler = Object.fromEntries([...aylar, 'diger'].map(k => [k, hucre(k)]));
    const sayac = {};
    let bekleyenTutar = 0, gecikenTutar = 0;
    for (const d of kendi) {
      const x = faturaDurumu(d); sayac[x] = (sayac[x] || 0) + 1;
      if (BEKLEYEN.includes(x)) bekleyenTutar += d.amountMinor;
      if (x === 'gecikti') gecikenTutar += d.amountMinor;
    }
    return {id: o.id, ad: o.ad, sinif: o.sinif || '', veli: o.veli || '', hucreler, sayac, acik: ACIK.reduce((t, x) => t + (sayac[x] || 0), 0),
      kesildi: sayac.kesildi || 0, taslak: (sayac.taslak || 0) + (sayac.hazir || 0), uyari: kendi.some(d => d.uyari), bekleyenTutar, gecikenTutar};
  }).sort((a, b) => String(a.ad).localeCompare(String(b.ad), 'tr'));
  const tum = rows.filter(d => !d.unavailable);
  const say = x => tum.filter(d => faturaDurumu(d) === x).length;
  const topla = f => tum.filter(d => f(faturaDurumu(d))).reduce((t, d) => t + d.amountMinor, 0) / 100;
  return {aylar, ogrenciler, ozet: {
    ogrenci: ogrenciler.length, tahsilat: tum.length, tutar: tum.reduce((t, d) => t + d.amountMinor, 0) / 100,
    kesildi: say('kesildi'), eksik: say('eksik'), gecikti: say('gecikti'), istisna: say('istisna'),
    hazir: say('hazir') + say('taslak'), duzeltme: say('duzeltme') + say('kaynak'), mukerrer: tum.filter(d => d.uyari).length,
    bekleyenTutar: topla(x => BEKLEYEN.includes(x)), gecikenTutar: topla(x => x === 'gecikti'), kesilenTutar: topla(x => x === 'kesildi')
  }};
}

// Aylara göre: her ayın tahsilatı kaç faturaya dönüştü
export function aySatirlari(m) {
  return [...m.aylar, 'diger'].map(k => {
    const liste = m.ogrenciler.flatMap(o => o.hucreler[k]?.satirlar || []);
    const say = x => liste.filter(d => faturaDurumu(d) === x).length;
    const kesildi = say('kesildi'), istisna = say('istisna'), gecikti = say('gecikti'), eksik = say('eksik');
    const gerekli = liste.length - istisna;
    return {kalem: k, ad: k === 'diger' ? 'Diğer ödemeler' : ayEtiketi(k), tahsilat: liste.length, tutar: liste.reduce((t, d) => t + d.amountMinor, 0) / 100,
      kesildi, taslak: say('taslak') + say('hazir'), eksik, gecikti, kontrol: say('duzeltme') + say('kaynak'), istisna,
      oran: gerekli > 0 ? Math.round(kesildi / gerekli * 100) : null, sonGun: AY.test(k) ? new Date(Date.UTC(+k.slice(0, 4), +k.slice(5, 7), 7)).toISOString().slice(0, 10) : ''};
  }).filter(a => a.tahsilat > 0);
}

export const FATURA_SUZGECLERI = {
  '': 'Tüm çocuklar', acik: 'Faturası eksik / gecikmiş', gecikti: 'Süresi geçenler', eksik: 'Süresi içinde bekleyenler',
  taslak: 'Taslağı / hazırı olanlar', kesildi: 'Tamamı kesilmiş olanlar', kontrol: 'Mükerrer / düzeltme'
};
const SUZ = {
  '': () => true, acik: o => o.acik > 0, gecikti: o => (o.sayac.gecikti || 0) > 0, eksik: o => (o.sayac.eksik || 0) > 0,
  taslak: o => o.taslak > 0, kesildi: o => o.kesildi > 0 && o.acik === 0 && o.taslak === 0, kontrol: o => o.uyari || (o.sayac.duzeltme || 0) + (o.sayac.kaynak || 0) > 0
};
const kisaTl = minor => { const n = (Number(minor) || 0) / 100; return n >= 1e6 ? (n / 1e6).toLocaleString('tr-TR', {maximumFractionDigits: 2}) + ' mn' : n >= 1000 ? (n / 1000).toLocaleString('tr-TR', {maximumFractionDigits: 1}) + ' bin' : Math.round(n).toLocaleString('tr-TR'); };

function hucreHtml(o, k, h, odak) {
  const ozel = odak && odak === k ? ' data-odak' : '';
  if (h.durum === 'bos') return `<td class="fm-bos"${ozel}></td>`;
  if (h.durum === 'odeme_yok') return `<td class="fm-bos"${ozel} title="${esc(o.ad)} · ödeme kaydı yok"><span class="fm-hucre" data-durum="odeme_yok" aria-hidden="true">·</span></td>`;
  const t = DURUMLAR[h.durum];
  const baslik = `${o.ad} · ${k === 'diger' ? 'Diğer ödemeler' : ayEtiketi(k)} · ${t.ad} · ${h.satirlar.length} tahsilat · ${para(h.tutar / 100)}${h.no?.length ? ' · No ' + h.no.join(', ') : ''}${h.uyari ? ' · mükerrer uyarısı' : ''}`;
  const alt = h.durum === 'kesildi' && h.no?.length ? '…' + String(h.no[0]).slice(-4) : kisaTl(h.tutar);
  return `<td${ozel}><button type="button" class="fm-hucre" data-durum="${h.durum}" data-ogr="${esc(o.id)}" data-kalem="${esc(k)}" title="${esc(baslik)}" aria-label="${esc(baslik)}"><span>${esc(t.kisa)}</span><small>${esc(alt)}</small>${h.uyari ? '<i aria-hidden="true">!</i>' : ''}${h.satirlar.length > 1 ? `<sub>${h.satirlar.length}</sub>` : ''}</button></td>`;
}

export function matrisHtml(m, {ara = '', sinif = '', yalnizAcik = false, suzgec = '', odak = ''} = {}) {
  const q = ara.toLocaleLowerCase('tr'), suz = SUZ[yalnizAcik ? 'acik' : suzgec] || SUZ[''];
  const liste = m.ogrenciler.filter(o => (!q || `${o.ad} ${o.veli}`.toLocaleLowerCase('tr').includes(q)) && (!sinif || o.sinif === sinif) && suz(o)
    && (!odak || ['eksik', 'gecikti', 'taslak', 'hazir', 'duzeltme', 'kaynak'].includes(o.hucreler[odak]?.durum)));
  const kolonlar = [...m.aylar, 'diger'];
  const top = f => liste.reduce((t, o) => t + f(o), 0);
  return `<div class="fm-tablo-kap"><table class="fm-tablo fm-tablo-yeni"><thead><tr><th scope="col">Çocuk</th>${kolonlar.map(k => `<th scope="col"${k === odak ? ' data-odak' : ''}${k === 'diger' ? ' data-tur="ek"' : ''}>${k === 'diger' ? 'Diğer' : esc(ayEtiketi(k))}</th>`).join('')}<th scope="col" class="od-sag">Kesilen</th><th scope="col" class="od-sag">Kesilecek tutar</th><th scope="col">Açık</th></tr></thead><tbody>${
    liste.map(o => `<tr><th scope="row"><b>${esc(o.ad)}</b><small>${esc(o.sinif || 'Sınıf yok')}</small></th>${kolonlar.map(k => hucreHtml(o, k, o.hucreler[k], odak)).join('')}<td class="od-sag fm-kesilen">${o.kesildi ? o.kesildi : '<span class="od-soluk">—</span>'}</td><td class="od-sag">${o.bekleyenTutar ? `<b${o.gecikenTutar ? ' class="od-geciken"' : ''}>${esc(para(o.bekleyenTutar / 100))}</b>` : '<span class="od-soluk">—</span>'}</td><td class="fm-acik" data-sifir="${o.acik ? 'hayir' : 'evet'}">${o.acik || '✓'}</td></tr>`).join('')
    || `<tr><td colspan="${kolonlar.length + 4}" class="fm-yok">Eşleşen çocuk yok.</td></tr>`}</tbody>${liste.length ? `<tfoot><tr><th scope="row">${liste.length} çocuk</th><td colspan="${kolonlar.length}"></td><td class="od-sag">${top(o => o.kesildi)}</td><td class="od-sag">${esc(para(top(o => o.bekleyenTutar) / 100))}</td><td>${top(o => o.acik) || '✓'}</td></tr></tfoot>` : ''}</table></div>`;
}

function ayTablosuHtml(satirlar) {
  return `<div class="fm-tablo-kap"><table class="fm-tablo od-ay-tablo"><thead><tr><th scope="col">Hizmet ayı</th><th scope="col" class="od-sag">Tahsilat</th><th scope="col">Kesildi</th><th scope="col">Taslak / hazır</th><th scope="col">Bekliyor</th><th scope="col">Gecikti</th><th scope="col">Faturalanma</th><th scope="col">Son gün</th><th scope="col"></th></tr></thead><tbody>${
    satirlar.map(a => { const acik = a.eksik + a.gecikti + a.taslak + a.kontrol; return `<tr><th scope="row"><b>${esc(a.ad)}</b><small>${a.tahsilat} tahsilat</small></th><td class="od-sag">${esc(para(a.tutar))}</td><td>${a.kesildi ? `<span class="od-etiket" data-ton="ok">${a.kesildi}</span>` : '<span class="od-soluk">0</span>'}</td><td>${a.taslak ? `<span class="od-etiket" data-ton="info">${a.taslak}</span>` : '<span class="od-soluk">0</span>'}</td><td>${a.eksik ? `<span class="od-etiket" data-ton="warn">${a.eksik}</span>` : '<span class="od-soluk">0</span>'}</td><td>${a.gecikti ? `<span class="od-etiket" data-ton="danger">${a.gecikti}</span>` : '<span class="od-soluk">0</span>'}</td><td>${a.oran === null ? '<span class="od-soluk">Fatura gerekmiyor</span>' : `<span class="od-oran fm-oran"><i style="width:${a.oran}%"></i></span>%${a.oran}`}</td><td>${a.sonGun ? esc(trTarih(a.sonGun)) : '<span class="od-soluk">Tahsilattan 7 gün</span>'}</td><td>${acik ? `<button type="button" class="fm-ay-git" data-ay="${esc(a.kalem)}">${acik} çocuk →</button>` : '<span class="od-tamam">✓ Tamam</span>'}</td></tr>`; }).join('')
    || '<tr><td colspan="9" class="fm-yok">Henüz faturalanacak tahsilat yok.</td></tr>'}</tbody></table></div>`;
}

function css() {
  if (!document.getElementById('faturaSayfaCss')) { const l = document.createElement('link'); l.id = 'faturaSayfaCss'; l.rel = 'stylesheet'; l.href = new URL('./sayfa.css?v=258', import.meta.url).href; document.head.append(l); }
  if (!document.getElementById('odemelerSayfaCss')) { const l = document.createElement('link'); l.id = 'odemelerSayfaCss'; l.rel = 'stylesheet'; l.href = new URL('../odemeler/sayfa.css?v=6', import.meta.url).href; document.head.append(l); }
}

// Birden fazla tahsilat varsa önce hangisi seçilsin
function secimPenceresi(kok, ctx, liste, onSaved, kesilecek = false) {
  if (liste.length === 1) return taslakPenceresi(kok, ctx, liste[0], {onSaved, kesilecek});
  const d = document.createElement('dialog'); d.className = 'invoice-dialog fm-secim';
  d.innerHTML = `<div class="invoice-dialog-heading"><h2>Hangi tahsilat?</h2><button type="button" data-close aria-label="Kapat">×</button></div><p>Bu ay için ${liste.length} tahsilat var. Aylık ödeme için tek fatura kesilir; kısmi ödemelerde tutarı taslakta düzenleyebilirsiniz.</p>${
    liste.map((x, i) => `<button type="button" class="fm-secenek" data-i="${i}"><b>${esc(para(x.amountMinor / 100))}</b><span>${esc(trTarih(x.date) || 'tarih yok')} · ${esc(x.item)}</span><em data-durum="${faturaDurumu(x)}">${esc(DURUMLAR[faturaDurumu(x)].ad)}</em></button>`).join('')}`;
  kok.append(d); d.showModal(); d.onclose = () => d.remove();
  d.querySelector('[data-close]').onclick = () => d.close();
  d.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { d.close(); taslakPenceresi(kok, ctx, liste[+b.dataset.i], {onSaved, kesilecek}); });
}

async function satirlariHazirla(ctx, data, ogrenciId = null) {
  let kayitli = await readDrafts(ctx);
  if (ogrenciId) kayitli = kayitli.filter(x => x.source?.ogrenciId === ogrenciId);
  return zenginlestir(await draftRows(data, kayitli));
}

// Muhasebe › Faturalar (Ödemeler ekranıyla aynı tasarım dili)
export async function faturalarSayfasi(root, ctx, hazirVeri = null) {
  theme(root); css(); root.classList.add('fm-sayfa', 'od-sayfa', 'fm-mor');
  if (!yetkili(ctx)) { root.textContent = 'Faturalar için muhasebe veya yönetim yetkisi gerekir.'; return; }
  const acilis = ctx.acilis?.alt || '';
  let gorunum = 'cocuk', ara = '', sinif = '', suzgec = FATURA_SUZGECLERI[acilis] !== undefined ? acilis : '', odak = '', data, rows, m, yuklenme = '';
  let tamSayfa = false, sayfaKonumu = 0;
  async function yukle(sessiz = false) {
    const kap = root.querySelector('#fmMatris .fm-tablo-kap'), konum = {y: window.scrollY, kl: kap?.scrollLeft || 0, kt: kap?.scrollTop || 0};
    if (sessiz !== true) root.innerHTML = '<p role="status" class="fm-yukleniyor">Faturalar ve tahsilatlar yükleniyor…</p>';
    try {
      data = hazirVeri || await okulVerisi(ctx); hazirVeri = null;
      rows = await satirlariHazirla(ctx, data); m = ogrenciAyMatrisi(rows, data);
      yuklenme = new Date().toLocaleTimeString('tr-TR', {hour: '2-digit', minute: '2-digit'});
      ciz();
      if (sessiz === true) { if (!tamSayfa) window.scrollTo(0, konum.y); const y = root.querySelector('#fmMatris .fm-tablo-kap'); if (y) { y.scrollLeft = konum.kl; y.scrollTop = konum.kt; } }
    } catch (e) { root.innerHTML = `<p role="alert">Fatura bilgileri okunamadı: ${esc(e.message)}</p><button type="button" id="fmTekrar">Yeniden dene</button>`; root.querySelector('#fmTekrar').onclick = () => yukle(); }
  }
  const kisa = v => { const n = Number(v) || 0; return n >= 1e6 ? (n / 1e6).toLocaleString('tr-TR', {maximumFractionDigits: 2}) + ' mn ₺' : n >= 1000 ? (n / 1000).toLocaleString('tr-TR', {maximumFractionDigits: 1}) + ' bin ₺' : para(n); };
  function ciz() {
    const z = m.ozet, siniflar = [...new Set(m.ogrenciler.map(o => o.sinif).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr'));
    const gerekli = z.tahsilat - z.istisna, oran = gerekli > 0 ? Math.round(z.kesildi / gerekli * 100) : 0;
    root.innerHTML = (ctx.basliksiz ? '' : `<header class="invoice-hero fm-hero"><div><span class="invoice-eyebrow">MUHASEBE / FATURALAR</span><h1>Faturalar</h1><p>Her çocuğun her ayki tahsilatı ve faturası tek tabloda. Eksik, geciken ve İşbaşı'nda kesilen faturalar çocuklarla eşleşir.</p></div><span class="invoice-mode">Gerçek kesim kapalı · taslak</span></header>`) + `
    <div class="invoice-summary od-ozet">
      <div data-tone="plain"><span>Faturalanacak tahsilat</span><strong>${z.tahsilat}</strong><small>${esc(kisa(z.tutar))} · ${z.ogrenci} çocuk</small></div>
      <button type="button" data-tone="ok" data-suz="kesildi"><span>İşbaşı'nda kesildi</span><strong>${z.kesildi}</strong><small>%${oran} · ${esc(kisa(z.kesilenTutar))}</small></button>
      <button type="button" data-tone="warn" data-suz="eksik"><span>Fatura bekliyor</span><strong>${z.eksik}</strong><small>Süresi içinde</small></button>
      <button type="button" data-tone="danger" data-suz="gecikti"><span>Süresi geçti</span><strong>${z.gecikti}</strong><small>${z.gecikti ? esc(kisa(z.gecikenTutar)) + ' · hemen kesilmeli' : 'Sorun yok'}</small></button>
      <button type="button" data-tone="info" data-suz="taslak"><span>Taslak / kesime hazır</span><strong>${z.hazir}</strong><small>İşbaşı'nda kesilmeyi bekliyor</small></button>
      <button type="button" data-tone="${z.mukerrer || z.duzeltme ? 'danger' : 'plain'}" data-suz="kontrol"><span>Mükerrer / düzeltme</span><strong>${z.mukerrer} / ${z.duzeltme}</strong><small>${z.mukerrer || z.duzeltme ? 'Kontrol edin' : 'Sorun yok'}</small></button>
    </div>
    <div class="od-sekme-satir"><nav class="fm-sekmeler" aria-label="Fatura görünümü"><button type="button" data-g="cocuk" aria-pressed="${gorunum === 'cocuk'}">Çocuklara göre</button><button type="button" data-g="ay" aria-pressed="${gorunum === 'ay'}">Aylara göre</button><button type="button" data-g="liste" aria-pressed="${gorunum === 'liste'}">Tüm kayıtlar (liste)</button></nav>
    <span class="fm-saat">Gerçek kesim kapalı · taslak · ${esc(yuklenme)}</span>
    <button type="button" class="od-tam-btn" data-toplu hidden>🧾 Toplu fatura</button>
    <button type="button" class="od-tam-btn" data-tam aria-pressed="${tamSayfa}">${tamSayfa ? '↙ Normal Görünüme Dön' : '⛶ Tam Sayfa Yap'}</button></div>
    <section class="fm-cocuk" ${gorunum === 'cocuk' ? '' : 'hidden'}>
      <div class="invoice-toolbar fm-arac"><label>Çocuk / veli ara<input id="fmAra" value="${esc(ara)}" placeholder="Ad yazın"></label><label>Sınıf<select id="fmSinif"><option value="">Tüm sınıflar</option>${siniflar.map(s => `<option ${s === sinif ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></label><label>Göster<select id="fmSuz">${Object.entries(FATURA_SUZGECLERI).map(([k, v]) => `<option value="${k}" ${k === suzgec ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>${odak ? `<span class="fm-odak">${esc(odak === 'diger' ? 'Diğer ödemeler' : ayEtiketi(odak))} · faturası bekleyenler <button type="button" data-odak-kapat aria-label="Ay süzgecini kaldır">×</button></span>` : ''}<button type="button" data-yenile>Yenile</button></div>
      <details class="od-lejant-kap"><summary>Renklerin anlamı</summary><div class="fm-lejant">${['kesildi', 'hazir', 'taslak', 'eksik', 'gecikti', 'duzeltme', 'istisna'].map(x => `<span><b class="fm-hucre" data-durum="${x}"><span>${esc(DURUMLAR[x].kisa)}</span></b>${esc(DURUMLAR[x].ad)}</span>`).join('')}<span><b class="fm-hucre" data-durum="eksik"><span>!</span><i></i></b>Mükerrer uyarısı</span><span><b class="fm-hucre" data-durum="odeme_yok">·</b>Ödeme henüz yok</span></div></details>
      <div id="fmMatris">${matrisHtml(m, {ara, sinif, suzgec, odak})}</div>
      <p class="fm-not">Hücreye tıklayınca o ayın fatura taslağı açılır. Hücrenin altında tahsilat tutarı, kesilmiş faturada İşbaşı numarasının son 4 hanesi yazar. Elle kestiğiniz faturayı “İşbaşı'nda zaten kesildi” ile numarasıyla eşleştirin.</p>
    </section>
    <section class="fm-cocuk" ${gorunum === 'ay' ? '' : 'hidden'}>
      ${ayTablosuHtml(aySatirlari(m))}
      <p class="fm-not">Aylık aidatın faturası hizmet ayını izleyen ayın 7'sine kadar kesilir; ay dışı kalemlerde (peşinat, kıyafet, kırtasiye) tahsilattan itibaren 7 gün. “Faturalanma” yalnız fatura kesilmesi gereken tahsilatları sayar.</p>
    </section>
    <section class="fm-liste" ${gorunum === 'liste' ? '' : 'hidden'}></section>`;
    root.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { gorunum = b.dataset.g; ciz(); });
    root.querySelectorAll('[data-suz]').forEach(b => { b.setAttribute('aria-pressed', String(b.dataset.suz === suzgec)); b.onclick = () => { suzgec = suzgec === b.dataset.suz ? '' : b.dataset.suz; gorunum = 'cocuk'; ciz(); }; });
    root.querySelectorAll('[data-yenile]').forEach(b => b.onclick = () => yukle());
    root.querySelector('[data-tam]').onclick = () => tamSayfaDegistir();
    // İşbaşı toplu kesim: yalnız özellik bayrağı açık ve yetkili kullanıcıya görünür
    const topluBtn = root.querySelector('[data-toplu]');
    import('./kesim.js?v=2').then(k => k.kesimAcikMi(ctx)).then(acik => {
      if (!acik || !topluBtn.isConnected) return;
      topluBtn.hidden = false;
      topluBtn.onclick = () => import('./toplu.js?v=1').then(t => t.topluPencere(root, ctx, rows, () => yukle(true))).catch(e => alert('Toplu fatura açılamadı: ' + e.message));
    }).catch(() => {});
    root.querySelectorAll('[data-ay]').forEach(b => b.onclick = () => { odak = b.dataset.ay; suzgec = ''; gorunum = 'cocuk'; ciz(); });
    root.querySelector('[data-odak-kapat]')?.addEventListener('click', () => { odak = ''; ciz(); });
    if (gorunum === 'liste') invoiceWorkspace(root.querySelector('.fm-liste'), {...ctx, reload: () => yukle()}, data);
    const matris = () => { root.querySelector('#fmMatris').innerHTML = matrisHtml(m, {ara, sinif, suzgec, odak}); bagla(); };
    let zaman; root.querySelector('#fmAra').oninput = e => { clearTimeout(zaman); zaman = setTimeout(() => { ara = e.target.value; matris(); }, 200); };
    root.querySelector('#fmSinif').onchange = e => { sinif = e.target.value; matris(); };
    root.querySelector('#fmSuz').onchange = e => { suzgec = e.target.value; matris(); };
    bagla();
  }
  function bagla() {
    root.querySelectorAll('#fmMatris [data-ogr]').forEach(b => b.onclick = () => {
      const o = m.ogrenciler.find(x => x.id === b.dataset.ogr), h = o?.hucreler[b.dataset.kalem];
      if (h?.satirlar?.length) secimPenceresi(root, ctx, h.satirlar, async () => { await yukle(true); });
    });
  }
  // Ödemeler ve eğitim matrisindeki gibi: sayfa tüm ekranı kaplar, Esc ile çıkılır
  function tamSayfaDegistir(ac) {
    const yeni = typeof ac === 'boolean' ? ac : !tamSayfa;
    if (yeni === tamSayfa) return;
    if (yeni) sayfaKonumu = window.scrollY;
    tamSayfa = yeni;
    root.classList.toggle('od-tam-sayfa', yeni);
    const b = root.querySelector('[data-tam]');
    if (b) { b.textContent = yeni ? '↙ Normal Görünüme Dön' : '⛶ Tam Sayfa Yap'; b.setAttribute('aria-pressed', String(yeni)); }
    if (!yeni) window.scrollTo(0, sayfaKonumu);
  }
  const escDinle = e => {
    if (!root.isConnected) { document.removeEventListener('keydown', escDinle); return; }
    if (e.key === 'Escape' && tamSayfa && !document.querySelector('dialog[open]')) tamSayfaDegistir(false);
  };
  document.addEventListener('keydown', escDinle);
  await yukle();
}

// Aidat kutucuğu › "Faturasını kes": tek öğrenci, tek ay
export async function faturaKes(ctx, {ogrenciId, kalemId, onSaved}) {
  let kok = document.getElementById('faturaKesKok');
  if (!kok) { kok = document.createElement('div'); kok.id = 'faturaKesKok'; document.body.append(kok); }
  theme(kok); css();
  const bilgi = (baslik, metin) => {
    const d = document.createElement('dialog'); d.className = 'invoice-dialog fm-secim';
    d.innerHTML = `<div class="invoice-dialog-heading"><h2>${esc(baslik)}</h2><button type="button" data-close aria-label="Kapat">×</button></div><p>${esc(metin)}</p>`;
    kok.append(d); d.showModal(); d.onclose = () => d.remove(); d.querySelector('[data-close]').onclick = () => d.close();
  };
  if (!yetkili(ctx)) return bilgi('Yetki yok', 'Fatura için muhasebe veya yönetim yetkisi gerekir.');
  const data = await ogrenciVerisi({...ctx, ogrenciId});
  if (!data.ogrenciler.length) return bilgi('Öğrenci bulunamadı', 'Bu öğrencinin aktif dönem kaydı okunamadı.');
  const rows = (await satirlariHazirla(ctx, data, ogrenciId)).filter(d => !d.unavailable && d.source?.kalemId === kalemId);
  if (!rows.length) return bilgi('Kayıtlı tahsilat yok', 'Bu ay için kaydedilmiş bir tahsilat bulunamadı. Ödenen tutarı yeni girdiyseniz önce öğrenci kaydını kaydedip yeniden deneyin.');
  secimPenceresi(kok, ctx, rows, async mesaj => { onSaved?.(mesaj); }, true);
}

// Aidat kutucuklarında ay başına fatura durumu (rozet)
export async function aidatFaturaDurumlari(ctx, ogrenciId) {
  if (!yetkili(ctx)) return {};
  const data = await ogrenciVerisi({...ctx, ogrenciId});
  const rows = (await satirlariHazirla(ctx, data, ogrenciId)).filter(d => !d.unavailable);
  const sonuc = {};
  for (const d of rows) {
    const k = d.source.kalemId, x = faturaDurumu(d), eski = sonuc[k];
    if (!eski || DURUMLAR[x].oncelik > DURUMLAR[eski.durum].oncelik) sonuc[k] = {durum: x, ad: DURUMLAR[x].ad, no: d.mevcut?.no || ''};
  }
  return sonuc;
}

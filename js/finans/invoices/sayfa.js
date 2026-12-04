// ═══════════════════════════════════════════════════════════════
// FATURALAR — sol menüdeki ayrı sayfa ve aidat kutucuğundaki "Faturasını kes"
// Çocuk × ay eşleştirmesi: her tahsilatın fatura durumu (kesildi / taslak /
// eksik / gecikti / düzeltme / istisna). Gerçek fatura kesme kapalıdır;
// pencere taslağı hazırlar, İşbaşı'nda kesilen fatura numarasıyla eşleştirir.
// ═══════════════════════════════════════════════════════════════
import {esc,para} from '../core.js';
import {okulVerisi,ogrenciVerisi} from '../data.js?v=256';
import {theme} from './ui.js?v=256';
import {readDrafts,draftRows} from './drafts.js?v=256';
import {zenginlestir,taslakPenceresi,invoiceWorkspace} from './workspace.js?v=257';
import {trTarih,mevcutFatura} from './sure.js?v=257';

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
      const durum = durumlar.sort((a, b) => DURUMLAR[b].oncelik - DURUMLAR[a].oncelik)[0];
      return {durum, satirlar: liste, uyari: liste.some(d => d.uyari), tutar: liste.reduce((s, d) => s + d.amountMinor, 0)};
    };
    const hucreler = Object.fromEntries([...aylar, 'diger'].map(k => [k, hucre(k)]));
    const sayac = {};
    for (const d of kendi) { const x = faturaDurumu(d); sayac[x] = (sayac[x] || 0) + 1; }
    return {id: o.id, ad: o.ad, sinif: o.sinif || '', hucreler, sayac, acik: (sayac.eksik || 0) + (sayac.gecikti || 0) + (sayac.duzeltme || 0) + (sayac.kaynak || 0)};
  }).sort((a, b) => String(a.ad).localeCompare(String(b.ad), 'tr'));
  const tum = rows.filter(d => !d.unavailable);
  const say = x => tum.filter(d => faturaDurumu(d) === x).length;
  return {aylar, ogrenciler, ozet: {
    ogrenci: ogrenciler.length, tahsilat: tum.length, kesildi: say('kesildi'), eksik: say('eksik'), gecikti: say('gecikti'),
    hazir: say('hazir') + say('taslak'), duzeltme: say('duzeltme'), mukerrer: tum.filter(d => d.uyari).length
  }};
}

function hucreHtml(o, k, h) {
  if (h.durum === 'bos') return '<td class="fm-bos"></td>';
  if (h.durum === 'odeme_yok') return `<td class="fm-bos" title="${esc(o.ad)} · ödeme kaydı yok"><span class="fm-nokta">·</span></td>`;
  const t = DURUMLAR[h.durum];
  const baslik = `${o.ad} · ${k === 'diger' ? 'Diğer ödemeler' : ayEtiketi(k)} · ${t.ad} · ${h.satirlar.length} tahsilat · ${para(h.tutar / 100)}${h.uyari ? ' · mükerrer uyarısı' : ''}`;
  return `<td><button type="button" class="fm-hucre" data-durum="${h.durum}" data-ogr="${esc(o.id)}" data-kalem="${esc(k)}" title="${esc(baslik)}" aria-label="${esc(baslik)}">${esc(t.kisa)}${h.uyari ? '<i aria-hidden="true">!</i>' : ''}${h.satirlar.length > 1 ? `<sub>${h.satirlar.length}</sub>` : ''}</button></td>`;
}

export function matrisHtml(m, {ara = '', sinif = '', yalnizAcik = false} = {}) {
  const q = ara.toLocaleLowerCase('tr');
  const liste = m.ogrenciler.filter(o => (!q || o.ad.toLocaleLowerCase('tr').includes(q)) && (!sinif || o.sinif === sinif) && (!yalnizAcik || o.acik > 0));
  const kolonlar = [...m.aylar, 'diger'];
  return `<div class="fm-tablo-kap"><table class="fm-tablo"><thead><tr><th scope="col">Çocuk</th>${kolonlar.map(k => `<th scope="col">${k === 'diger' ? 'Diğer' : esc(ayEtiketi(k))}</th>`).join('')}<th scope="col">Açık</th></tr></thead><tbody>${
    liste.map(o => `<tr><th scope="row"><b>${esc(o.ad)}</b><small>${esc(o.sinif || 'Sınıf yok')}</small></th>${kolonlar.map(k => hucreHtml(o, k, o.hucreler[k])).join('')}<td class="fm-acik" data-sifir="${o.acik ? 'hayir' : 'evet'}">${o.acik || '✓'}</td></tr>`).join('')
    || `<tr><td colspan="${kolonlar.length + 2}" class="fm-yok">Eşleşen çocuk yok.</td></tr>`}</tbody></table></div>`;
}

function css() {
  if (document.getElementById('faturaSayfaCss')) return;
  const l = document.createElement('link'); l.id = 'faturaSayfaCss'; l.rel = 'stylesheet'; l.href = new URL('./sayfa.css?v=256', import.meta.url).href; document.head.append(l);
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

// Sol menü › Faturalar
export async function faturalarSayfasi(root, ctx, hazirVeri = null) {
  theme(root); css(); root.classList.add('fm-sayfa');
  if (!yetkili(ctx)) { root.textContent = 'Faturalar için muhasebe veya yönetim yetkisi gerekir.'; return; }
  let gorunum = 'cocuk', ara = '', sinif = '', yalnizAcik = false, data, rows, m;
  async function yukle() {
    root.innerHTML = '<p role="status" class="fm-yukleniyor">Faturalar ve tahsilatlar yükleniyor…</p>';
    try { data = hazirVeri || await okulVerisi(ctx); hazirVeri = null; rows = await satirlariHazirla(ctx, data); m = ogrenciAyMatrisi(rows, data); ciz(); }
    catch (e) { root.innerHTML = `<p role="alert">Fatura bilgileri okunamadı: ${esc(e.message)}</p><button type="button" id="fmTekrar">Yeniden dene</button>`; root.querySelector('#fmTekrar').onclick = yukle; }
  }
  function ciz() {
    const z = m.ozet, siniflar = [...new Set(m.ogrenciler.map(o => o.sinif).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr'));
    root.innerHTML = `<header class="invoice-hero fm-hero"><div><span class="invoice-eyebrow">MUHASEBE / FATURALAR</span><h1>Faturalar</h1><p>Her çocuğun her ayki tahsilatı ve faturası tek tabloda. Eksik, geciken ve İşbaşı'nda kesilen faturalar çocuklarla eşleşir.</p></div><span class="invoice-mode">Gerçek kesim kapalı · taslak</span></header>
    <div class="invoice-summary invoice-summary-5 fm-ozet">
      <div data-tone="plain"><span>Tahsilat</span><strong>${z.tahsilat}</strong><small>${z.ogrenci} çocuk</small></div>
      <div data-tone="ok"><span>İşbaşı'nda kesildi</span><strong>${z.kesildi}</strong><small>${z.hazir ? z.hazir + ' taslak/hazır' : ''}</small></div>
      <div data-tone="warn"><span>Fatura bekliyor</span><strong>${z.eksik}</strong><small>Süresi içinde</small></div>
      <div data-tone="danger"><span>Gecikmiş</span><strong>${z.gecikti}</strong><small>Sonraki ayın 7'si geçti</small></div>
      <div data-tone="${z.mukerrer || z.duzeltme ? 'danger' : 'plain'}"><span>Mükerrer / düzeltme</span><strong>${z.mukerrer} / ${z.duzeltme}</strong><small>Kontrol edin</small></div>
    </div>
    <nav class="fm-sekmeler" aria-label="Fatura görünümü"><button type="button" data-g="cocuk" aria-pressed="${gorunum === 'cocuk'}">Çocuklara göre</button><button type="button" data-g="liste" aria-pressed="${gorunum === 'liste'}">Tüm kayıtlar (liste)</button></nav>
    <section class="fm-cocuk" ${gorunum === 'cocuk' ? '' : 'hidden'}>
      <div class="invoice-toolbar fm-arac"><label>Çocuk ara<input id="fmAra" value="${esc(ara)}" placeholder="Çocuğun adı"></label><label>Sınıf<select id="fmSinif"><option value="">Tüm sınıflar</option>${siniflar.map(s => `<option ${s === sinif ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></label><label class="fm-kutu"><input type="checkbox" id="fmAcik" ${yalnizAcik ? 'checked' : ''}> Yalnız eksik/gecikmiş olanlar</label><button type="button" id="fmYenile">Yenile</button></div>
      <div class="fm-lejant">${['kesildi', 'hazir', 'taslak', 'eksik', 'gecikti', 'duzeltme', 'istisna'].map(x => `<span><b class="fm-hucre" data-durum="${x}">${esc(DURUMLAR[x].kisa)}</b>${esc(DURUMLAR[x].ad)}</span>`).join('')}<span><b class="fm-hucre" data-durum="eksik">!<i></i></b>Mükerrer uyarısı</span></div>
      <div id="fmMatris">${matrisHtml(m, {ara, sinif, yalnizAcik})}</div>
      <p class="fm-not">Hücreye tıklayınca o ayın fatura taslağı açılır. Elle kestiğiniz faturayı “İşbaşı'nda zaten kesildi” ile numarasıyla eşleştirin; İşbaşı bağlantısı açıldığında 1 Ocak 2025'ten bu yana kesilen faturalar otomatik eşleştirilecek.</p>
    </section>
    <section class="fm-liste" ${gorunum === 'liste' ? '' : 'hidden'}></section>`;
    root.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { gorunum = b.dataset.g; ciz(); });
    if (gorunum === 'liste') invoiceWorkspace(root.querySelector('.fm-liste'), {...ctx, reload: yukle}, data);
    const matris = () => { root.querySelector('#fmMatris').innerHTML = matrisHtml(m, {ara, sinif, yalnizAcik}); bagla(); };
    let zaman; root.querySelector('#fmAra').oninput = e => { clearTimeout(zaman); zaman = setTimeout(() => { ara = e.target.value; matris(); }, 200); };
    root.querySelector('#fmSinif').onchange = e => { sinif = e.target.value; matris(); };
    root.querySelector('#fmAcik').onchange = e => { yalnizAcik = e.target.checked; matris(); };
    root.querySelector('#fmYenile').onclick = yukle;
    bagla();
  }
  function bagla() {
    root.querySelectorAll('#fmMatris [data-ogr]').forEach(b => b.onclick = () => {
      const o = m.ogrenciler.find(x => x.id === b.dataset.ogr), h = o?.hucreler[b.dataset.kalem];
      if (h?.satirlar?.length) secimPenceresi(root, ctx, h.satirlar, async () => { await yukle(); });
    });
  }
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

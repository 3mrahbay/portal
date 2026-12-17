// ══════════════════════════════════════════════════════════════
// ÖĞRENCİLER LİSTESİ · yeni görünüm (tasarım: "0 · Öğrenciler listesi")
// --------------------------------------------------------------
// index.html renderTable() süzdüğü listeyi buraya verir. Filtreler ve
// durum sekmeleri ESKİ araç çubuğunda yaşamaya devam eder (gizli); bu
// modül onların düğmelerine tıklayarak çalışır. Böylece filtre mantığı
// tek yerde kalır, eski görünüme dönmek de kayıpsızdır.
// Yazma yok: yalnız gösterim ve tarayıcıda Excel üretimi.
// ══════════════════════════════════════════════════════════════
import {
  satirModeli, telefonGorebilir, telefonYaz, telefonLinki, tl, sinifRengi, sinifKisaAd, excelSayfalari
} from './ogrenci-liste-yeni-core.js?v=2';
import { okulTakvimTarihi } from './ogrenci-liste-core.js?v=170';
import { xlsxKitap } from './ogrenci-liste-kitap.js?v=1';
import { rgDugme, gizliMi } from './finans/gizlilik.js?v=1';

const TERCIH = 'bcka.yeniOgrenciListesi';
export const tercihOku = () => { try { return localStorage.getItem(TERCIH) || ''; } catch { return ''; } };
export const tercihYaz = v => { try { localStorage.setItem(TERCIH, v); } catch { /* özel pencere */ } };

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const $ = (s, k = document) => k.querySelector(s);
let son = { modeller: [], ctx: null };
let mesgul = false;

function stil() {
  if ($('#ogrYeniCss')) return;
  const s = document.createElement('style');
  s.id = 'ogrYeniCss';
  s.textContent = `
#tab-ogrenciler.ogr-yeni>.durum-sekmeleri,#tab-ogrenciler.ogr-yeni>.toolbar-yeni,#tab-ogrenciler.ogr-yeni>[data-ogr-hero]{display:none!important}
#tab-ogrenciler.ogr-yeni #ogrenciTableWrap{background:none;box-shadow:none;border:0;border-radius:0;overflow:visible}
#tab-ogrenciler.ogr-yeni .oy-tablo th{text-transform:none;letter-spacing:.02em}
.oy-arac{display:flex;flex-direction:column;gap:12px;margin-bottom:14px}
.oy-ust{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;background:#2B3674;color:#fff;border-radius:16px;padding:16px 20px}
.oy-ust h2{margin:0;font-size:22px;font-weight:700;color:#fff}.oy-ust p{margin:2px 0 0;font-size:13px;color:#C9D1F0}
.oy-sag{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.oy-sag select{height:40px;border-radius:10px;border:0;padding:0 10px;font:600 14px var(--font-body,Inter),sans-serif;color:#1F2544;background:#fff}
.oy-dg{height:40px;padding:0 14px;border-radius:10px;border:1px solid #D8DCE9;background:#fff;color:#2B3674;font:600 14px var(--font-body,Inter),sans-serif;display:inline-flex;align-items:center;gap:6px;cursor:pointer;white-space:nowrap}
.oy-dg.oy-ana{background:#2B3674;border-color:#2B3674;color:#fff}.oy-ust .oy-dg{border-color:#fff}
.oy-dg:focus-visible,.oy-cip:focus-visible,.oy-seg button:focus-visible{outline:2px solid #5A6ACF;outline-offset:2px}
.oy-satir{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.oy-satir input[type=search]{flex:1;min-width:200px;max-width:380px;height:40px;border:1px solid #D8DCE9;border-radius:10px;padding:0 14px;font:400 14px var(--font-body,Inter),sans-serif;background:#fff;color:#1F2544}
.oy-seg{display:flex;gap:4px;background:#E9EBF4;padding:3px;border-radius:10px}
.oy-seg button{height:34px;padding:0 12px;border:0;border-radius:8px;background:transparent;font:600 13px var(--font-body,Inter),sans-serif;color:#4A5169;cursor:pointer}
.oy-seg button[aria-pressed=true]{background:#fff;color:#2B3674;box-shadow:0 1px 3px rgba(30,41,90,.14)}
.oy-bosluk{flex:1}
.oy-cip{height:34px;padding:0 12px;border-radius:17px;border:1px solid transparent;font:600 13px var(--font-body,Inter),sans-serif;display:inline-flex;align-items:center;gap:6px;cursor:pointer}
.oy-cip i{font-style:normal;font-size:12px;opacity:.75}.oy-cip[aria-pressed=true]{border-color:currentColor;box-shadow:inset 0 0 0 1px currentColor}
.oy-ayrac{width:1px;height:24px;background:#D8DCE9;margin:0 4px}
.oy-cipler select{height:34px;border-radius:17px;border:1px solid #D8DCE9;padding:0 12px;font:600 13px var(--font-body,Inter),sans-serif;color:#4A5169;background:#fff}
.oy-menu-kap{position:relative}
.oy-menu{position:absolute;top:46px;right:0;min-width:290px;background:#fff;border:1px solid #D8DCE9;border-radius:14px;box-shadow:0 18px 40px rgba(30,41,90,.14);padding:8px;display:flex;flex-direction:column;z-index:40}
.oy-menu[hidden]{display:none}
.oy-menu button{min-height:42px;border:0;background:transparent;border-radius:10px;text-align:left;padding:0 12px;font:500 14px var(--font-body,Inter),sans-serif;color:#1F2544;display:flex;justify-content:space-between;align-items:center;gap:12px;cursor:pointer}
.oy-menu button:hover{background:#F4F5F9}.oy-menu button small{font-size:12.5px;color:#6B7390}
.oy-menu label{display:flex;gap:10px;align-items:center;padding:10px 12px 6px;border-top:1px solid #F1F2F7;margin-top:4px;font-size:13px;color:#4A5169}
.oy-menu .oy-ust-cizgi{border-top:1px solid #F1F2F7;margin-top:4px;padding-top:4px}
.oy-deneme{font-size:13px;color:#4A5169;background:#F7F8FC;border:1px solid #E9EBF4;border-radius:10px;padding:8px 12px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.oy-deneme button{border:0;background:none;color:#2B3674;font:600 13px var(--font-body,Inter),sans-serif;text-decoration:underline;cursor:pointer;padding:0}
.oy-tablo{background:#fff;border:1px solid #E9EBF4;border-radius:16px}
.oy-tablo thead th:first-child{border-top-left-radius:16px}.oy-tablo thead th:last-child{border-top-right-radius:16px}
@media(max-width:960px){.oy-tablo{overflow-x:auto}}
.oy-tablo table{width:100%;border-collapse:collapse;min-width:880px}
.oy-tablo th{font-size:12px;font-weight:700;color:#6B7390;text-align:left;padding:12px 14px;letter-spacing:.02em;background:#F7F8FC;border-bottom:1px solid #E9EBF4;white-space:nowrap}
.oy-tablo td{padding:12px 14px;border-bottom:1px solid #F1F2F7;font-size:14px;vertical-align:middle;color:#1F2544}
.oy-tablo tbody tr{cursor:pointer}.oy-tablo tbody tr:hover td{background:#FAFBFD}
.oy-ad{display:flex;gap:12px;align-items:center}
.oy-avatar{width:38px;height:38px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:700;flex:none}
.oy-ad b{font-size:14.5px;display:block}.oy-k{font-size:12.5px;color:#6B7390}
.oy-ad .oy-ad-y{min-width:0;display:flex;flex-direction:column}.oy-ad .oy-ad-y b{line-height:15px}.oy-ad .oy-ad-y .oy-k+.oy-k{margin-top:-1px}.oy-ad .oy-ad-y .oy-k{font-size:12px;line-height:13px}.oy-ad .oy-tc{font-variant-numeric:tabular-nums;letter-spacing:.02em}
.oy-etiket{font-size:11.5px;font-weight:600;padding:2px 8px;border-radius:999px;white-space:nowrap}
.oy-sinif{font-size:12.5px;font-weight:600;padding:3px 10px;border-radius:999px;display:inline-block;margin-bottom:4px}
.oy-tel{font-size:13px;color:#2B3674;text-decoration:none;font-weight:500}.oy-tel:hover{text-decoration:underline}
.oy-bar{height:6px;border-radius:3px;background:#E9EBF4;overflow:hidden;margin:5px 0}.oy-bar i{display:block;height:6px}
html.rakam-gizli .oy-bar i{visibility:hidden}
.oy-not{margin:10px 2px 0;font-size:12.5px;color:#6B7390}
@media(max-width:720px){.oy-ust{padding:14px}.oy-satir input[type=search]{max-width:none}}
`;
  document.head.append(s);
}

// Eski araç çubuğundaki durumları oku
function eskiDurum() {
  const filtre = $('.toolbar-yeni .filter-chip.active')?.dataset.filter || 'tumu';
  const durum = $('.durum-sekme.active')?.dataset.durum || 'aktif';
  const siniflar = [...document.querySelectorAll('#sinifFiltreCipler [data-filter^="sinif::"]')].map((b, i) => {
    const ad = b.dataset.filter.slice(7);
    const sayi = b.querySelector('.chip-sayi')?.textContent?.trim() || '';
    return { filtre: b.dataset.filter, ad, kisa: sinifKisaAd(ad), sayi, renk: sinifRengi(ad, i) };
  });
  const sayac = id => $(id)?.textContent?.trim() || '0';
  return { filtre, durum, siniflar, sayac: { aktif: sayac('#sayacAktif'), yenileme: sayac('#sayacYenileme'), arsiv: sayac('#sayacArsiv') } };
}
const eskiFiltre = f => document.querySelector(`.toolbar-yeni .filter-chip[data-filter="${CSS.escape(f)}"]`)?.click();

function heroIsaretle() {
  const hero = $('#ogrenciHeroBaslik');
  const tab = $('#tab-ogrenciler');
  let el = hero;
  while (el && el.parentElement !== tab) el = el.parentElement;
  if (el) el.setAttribute('data-ogr-hero', '');
}

function aracKur(wrap, ctx) {
  let arac = $('#ogrYeniArac');
  if (arac) return arac;
  arac = document.createElement('div');
  arac.id = 'ogrYeniArac';
  arac.className = 'oy-arac';
  arac.innerHTML = `
    <div class="oy-ust">
      <div><h2>Öğrenciler</h2><p id="oyAlt"></p></div>
      <div class="oy-sag">
        <select id="oyDonem" aria-label="Dönem"></select>
        <div class="oy-menu-kap">
          <button type="button" class="oy-dg" data-oy-ac="toplu" aria-haspopup="menu" aria-expanded="false">Toplu işlemler ▾</button>
          <div class="oy-menu" data-oy-menu="toplu" role="menu" hidden>
            <button type="button" role="menuitem" data-oy-islem="csv">CSV'den öğrenci yükle</button>
            <button type="button" role="menuitem" data-oy-islem="yenile" id="oyTopluYenile">Gelecek döneme toplu yenile</button>
            <button type="button" role="menuitem" data-oy-islem="giris">Velilere toplu giriş bilgisi gönder</button>
          </div>
        </div>
        <button type="button" class="oy-dg" data-oy-islem="ekle">+ Öğrenci ekle</button>
      </div>
    </div>
    <div class="oy-satir">
      <input type="search" id="oyAra" placeholder="Öğrenci ya da veli adı ara…" aria-label="Öğrenci ya da veli ara">
      <div class="oy-seg" role="group" aria-label="Kayıt durumu">
        <button type="button" data-oy-durum="aktif"></button>
        <button type="button" data-oy-durum="yenileme"></button>
        <button type="button" data-oy-durum="arsiv"></button>
      </div>
      <span class="oy-bosluk"></span>
      <span id="oyRg"></span>
      <div class="oy-menu-kap">
        <button type="button" class="oy-dg oy-ana" data-oy-ac="excel" aria-haspopup="menu" aria-expanded="false">Excel indir ▾</button>
        <div class="oy-menu" data-oy-menu="excel" role="menu" hidden>
          <button type="button" role="menuitem" data-oy-excel="gorunen">Görünen liste <small id="oyExGorunen"></small></button>
          <button type="button" role="menuitem" data-oy-excel="tumu">Tüm aktif öğrenciler <small id="oyExTumu"></small></button>
          <button type="button" role="menuitem" data-oy-excel="sinif">Sınıf sınıf <small>her sınıf ayrı sayfa</small></button>
          <label><input type="checkbox" id="oyExUcret" style="width:18px;height:18px"> Ücret ve ödeme sütunları dahil</label>
          <div class="oy-ust-cizgi"><button type="button" role="menuitem" data-oy-excel="meb">MEB listesi <small>T.C. kimlik numaralı</small></button></div>
        </div>
      </div>
    </div>
    <div class="oy-satir oy-cipler" id="oyCipler"></div>
    <div class="oy-deneme" id="oyDeneme" hidden>Yeni öğrenci listesi deneme aşamasında; şu an yalnız sizin hesabınızda açık. <button type="button" data-oy-islem="eski">Eski görünüme dön</button></div>`;
  wrap.parentElement.insertBefore(arac, wrap);
  $('#oyRg', arac).outerHTML = rgDugme();

  const menuKapat = (haric) => arac.querySelectorAll('[data-oy-menu]').forEach(m => {
    if (m === haric) return;
    m.hidden = true;
    arac.querySelector(`[data-oy-ac="${m.dataset.oyMenu}"]`)?.setAttribute('aria-expanded', 'false');
  });
  document.addEventListener('click', e => { if (!e.target.closest?.('.oy-menu-kap')) menuKapat(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') menuKapat(); });

  arac.addEventListener('click', e => {
    const ac = e.target.closest('[data-oy-ac]');
    if (ac) {
      const m = arac.querySelector(`[data-oy-menu="${ac.dataset.oyAc}"]`);
      menuKapat(m);
      m.hidden = !m.hidden;
      ac.setAttribute('aria-expanded', String(!m.hidden));
      if (!m.hidden && ac.dataset.oyAc === 'excel') $('#oyExUcret').checked = !gizliMi();
      return;
    }
    const islem = e.target.closest('[data-oy-islem]')?.dataset.oyIslem;
    if (islem) {
      menuKapat();
      if (islem === 'csv') window.openCsvYukleModal?.();
      else if (islem === 'yenile') window.topluYenileAc?.();
      else if (islem === 'giris') window.topluGirisBilgisiGonder?.();
      else if (islem === 'ekle') window.yeniOgrenciAc?.();
      else if (islem === 'eski') { tercihYaz('0'); son.ctx?.yenidenCiz(); }
      return;
    }
    const durum = e.target.closest('[data-oy-durum]')?.dataset.oyDurum;
    if (durum) { document.querySelector(`.durum-sekme[data-durum="${durum}"]`)?.click(); return; }
    const filtre = e.target.closest('[data-oy-filtre]')?.dataset.oyFiltre;
    if (filtre) {
      const simdiki = eskiDurum().filtre;
      eskiFiltre(simdiki === filtre && filtre !== 'tumu' ? 'tumu' : filtre);
      return;
    }
    const excel = e.target.closest('[data-oy-excel]')?.dataset.oyExcel;
    if (excel) { menuKapat(); excelIndir(excel, $('#oyExUcret').checked); }
  });
  arac.addEventListener('change', e => {
    if (e.target.id === 'oyDonem') {
      const eski = $('#donemSelector');
      if (eski && eski.value !== e.target.value) { eski.value = e.target.value; eski.dispatchEvent(new Event('change', { bubbles: true })); }
    } else if (e.target.id === 'oyProgram') eskiFiltre(e.target.value);
  });
  arac.addEventListener('input', e => {
    if (e.target.id !== 'oyAra') return;
    const eski = $('#searchInput');
    if (eski) { eski.value = e.target.value; eski.dispatchEvent(new Event('input', { bubbles: true })); }
  });
  return arac;
}

function aracGuncelle(arac, ctx, gorunen) {
  const d = eskiDurum();
  const st = ctx.state;
  $('#oyAlt', arac).textContent = `${st.aktifDonem || ''} dönemi · ${gorunen} öğrenci gösteriliyor`;
  const eskiDonem = $('#donemSelector'), donem = $('#oyDonem', arac);
  if (eskiDonem && donem.dataset.imza !== eskiDonem.innerHTML) {
    donem.innerHTML = eskiDonem.innerHTML;
    donem.dataset.imza = eskiDonem.innerHTML;
  }
  if (eskiDonem) donem.value = eskiDonem.value;
  const ara = $('#oyAra', arac), eskiAra = $('#searchInput');
  if (eskiAra && document.activeElement !== ara && ara.value !== eskiAra.value) ara.value = eskiAra.value;
  for (const [k, ad] of [['aktif', 'Aktif'], ['yenileme', 'Yenileme bekleyen'], ['arsiv', 'Arşiv']]) {
    const b = arac.querySelector(`[data-oy-durum="${k}"]`);
    b.textContent = `${ad} ${d.sayac[k]}`;
    b.setAttribute('aria-pressed', String(d.durum === k));
  }
  const yenileVar = $('#btnTopluYenile') && $('#btnTopluYenile').style.display !== 'none';
  $('#oyTopluYenile', arac).hidden = !yenileVar;
  const toplam = d.siniflar.reduce((s, x) => s + (Number(x.sayi) || 0), 0);
  const tumAktif = d.filtre === 'tumu';
  $('#oyCipler', arac).innerHTML = [
    `<button type="button" class="oy-cip" data-oy-filtre="tumu" aria-pressed="${tumAktif}" style="${tumAktif ? 'background:#2B3674;color:#fff' : 'background:#fff;color:#4A5169;border-color:#D8DCE9'}">Tüm sınıflar <i>${toplam || ''}</i></button>`,
    ...d.siniflar.map(s => `<button type="button" class="oy-cip" data-oy-filtre="${esc(s.filtre)}" aria-pressed="${d.filtre === s.filtre}" style="background:${s.renk.zemin};color:${s.renk.yazi}">${esc(s.kisa)} <i>${esc(s.sayi)}</i></button>`),
    '<span class="oy-ayrac" aria-hidden="true"></span>',
    `<button type="button" class="oy-cip" data-oy-filtre="gecikmis" aria-pressed="${d.filtre === 'gecikmis'}" style="background:#FDECEC;color:#C2373C">Ödemesi gecikmiş</button>`,
    `<button type="button" class="oy-cip" data-oy-filtre="eksik" aria-pressed="${d.filtre === 'eksik'}" style="background:#FCEFC7;color:#8A5A00">Ayarı eksik</button>`,
    `<select id="oyProgram" aria-label="Program"><option value="tumu">Tüm programlar</option><option value="tamgun"${d.filtre === 'tamgun' ? ' selected' : ''}>Tam gün</option><option value="yarimgun"${d.filtre === 'yarimgun' ? ' selected' : ''}>Yarım gün</option></select>`
  ].join('');
  $('#oyExGorunen', arac).textContent = `${gorunen} öğrenci`;
  const deneme = $('#oyDeneme', arac);
  deneme.hidden = false;
  deneme.firstChild.textContent = ctx.denemeModu ? 'Yeni öğrenci listesi deneme aşamasında; şu an yalnız sizin hesabınızda açık. '
    : `Yeni öğrenci listesi. Sorun yaşarsanız eski görünüm ${ctx.eskiSon || ''} kullanılabilir. `;
}

function satirHtml(m, ctx, telefon) {
  const r = sinifRengi(m.sinif, 0), u = m.ucret;
  const etiket = u.gecikmis ? ['Gecikmiş', '#FDECEC', '#C2373C'] : u.ayarEksik ? ['Ayarı eksik', '#FCEFC7', '#8A5A00'] : u.ucretsiz ? [u.ucretsiz, '#F1F2F7', '#4A5169'] : null;
  const veli = v => {
    const tel = telefon && v.tel ? telefonLinki(v.tel) : '';
    return `<div>${esc(v.ad || '—')}</div>${telefon && v.tel ? (tel ? `<a class="oy-tel" href="${esc(tel)}" data-oy-tel>${esc(telefonYaz(v.tel))}</a>` : `<span class="oy-k">${esc(v.tel)}</span>`) : ''}`;
  };
  const barRenk = u.gecikmis ? '#C2373C' : u.yuzde >= 100 ? '#15803D' : '#F0B429';
  const ucret = u.ucretsiz
    ? `<b>${esc(u.ucretsiz)}</b><div class="oy-k">Aylık ödeme alınmıyor</div>`
    : u.aylik || u.toplam
      ? `<b class="rg">${esc(tl(u.aylik))}</b><div class="oy-bar" aria-hidden="true"><i style="width:${u.yuzde}%;background:${barRenk}"></i></div><span class="oy-k rg">%${u.yuzde} · ${esc(tl(u.odenen))} / ${esc(tl(u.toplam))}</span>`
      : '<span class="oy-k">Ücret ayarlanmadı</span>';
  return `<tr data-oy-id="${esc(m.id)}">
    <td><div class="oy-ad"><span class="oy-avatar" style="background:${r.zemin};color:${r.yazi}">${esc((m.ad || '?').charAt(0).toLocaleUpperCase('tr'))}</span>
      <span class="oy-ad-y"><b>${esc(m.ad)}</b>${telefon ? `<span class="oy-k oy-tc">${m.tc ? 'T.C. ' + esc(m.tc) : 'T.C. kimlik no yok'}</span>` : ''}<span class="oy-k">${esc([m.yas, m.ayMetni].filter(Boolean).join(' · ') || 'Doğum tarihi yok')}</span></span>
      ${etiket ? `<span class="oy-etiket" style="background:${etiket[1]};color:${etiket[2]}">${esc(etiket[0])}</span>` : ''}</div></td>
    <td><span class="oy-sinif" style="background:${r.zemin};color:${r.yazi}">${esc(sinifKisaAd(m.sinif) || '—')}</span><div class="oy-k">${esc(m.program || '')}</div></td>
    <td>${veli(m.anne)}</td>
    <td>${veli(m.baba)}</td>
    <td>${ucret}</td>
    <td style="width:48px;text-align:right" data-oy-menu-hucre>${ctx.durumMenuHtml(m.id)}</td>
  </tr>`;
}

function modelleriKur(liste, ctx) {
  const bugunIso = okulTakvimTarihi();
  const now = new Date();
  return liste.map(o => satirModeli(o, ctx.ayarListesi[o.id] || {}, { bugunIso, now, sinif: ctx.sinifAl(o), program: ctx.programAl(o) }));
}

// renderTable() buraya gelir. liste: filtrelenmiş öğrenciler (ham kayıtlar)
export function yeniListeCiz(wrap, liste, ctx) {
  stil();
  heroIsaretle();
  $('#tab-ogrenciler')?.classList.add('ogr-yeni');
  const arac = aracKur(wrap, ctx);
  arac.hidden = false;
  const telefon = telefonGorebilir(ctx.state);
  const modeller = modelleriKur(liste, ctx);
  son = { modeller, ctx };
  aracGuncelle(arac, ctx, modeller.length);
  if (!modeller.length) {
    wrap.innerHTML = '<div class="empty"><h3>Sonuç bulunamadı</h3><p>Arama veya filtreleri değiştirmeyi deneyin.</p></div>';
    return;
  }
  const sutunNotu = telefon
    ? 'Telefonlar yalnız kurucu müdür ve müdürde, ücret sütunu ayrıca muhasebede görünür.'
    : 'Ücret sütunu kurucu müdür, müdür ve muhasebede görünür; veli telefonları yalnız kurucu müdür ve müdürde.';
  wrap.innerHTML = `<div class="oy-tablo"><table>
    <thead><tr><th scope="col">Öğrenci</th><th scope="col">Sınıf</th><th scope="col">Anne</th><th scope="col">Baba</th><th scope="col">Aylık ücret · ödenen</th><th scope="col"><span class="sr-only" style="position:absolute;left:-9999px">İşlemler</span></th></tr></thead>
    <tbody>${modeller.map(m => satirHtml(m, ctx, telefon)).join('')}</tbody></table></div>
    <p class="oy-not">${sutunNotu} Satıra tıklayınca öğrenci kartı açılır.</p>`;
  if (!wrap.dataset.oyBagli) {
    wrap.dataset.oyBagli = '1';
    wrap.addEventListener('click', e => {
      if (!$('#tab-ogrenciler')?.classList.contains('ogr-yeni')) return;
      if (e.target.closest('[data-oy-tel], [data-oy-menu-hucre]')) return;
      const id = e.target.closest('tr[data-oy-id]')?.dataset.oyId;
      if (id) window.openAyarModal?.(id);
    });
  }
}

// Eski görünüme geçerken (ya da öğretmen/danışma görünümünde) gizle
export function yeniListeKapat() {
  $('#tab-ogrenciler')?.classList.remove('ogr-yeni');
  const arac = $('#ogrYeniArac');
  if (arac) arac.hidden = true;
}

function indir(bytes, ad) {
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const a = document.createElement('a');
  a.href = url; a.download = ad; a.style.display = 'none';
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

async function excelIndir(kapsam, ucret) {
  const ctx = son.ctx;
  if (!ctx || mesgul) return;
  const api = window.PortalAPI;
  if (kapsam === 'meb') {
    const m = await import('./ogrenci-liste-disa-aktar.js?v=171');
    return m.ogrenciListeIndir('xlsx', 'aktif');
  }
  mesgul = true;
  try {
    await new Promise(r => setTimeout(r, 0));
    const modeller = kapsam === 'gorunen' ? son.modeller : modelleriKur(ctx.tumAktif(), ctx);
    if (!modeller.length) throw new Error('Listede öğrenci yok.');
    const telefon = telefonGorebilir(ctx.state);
    const sayfalar = excelSayfalari(modeller, { kapsam, telefon, ucret });
    const tarih = okulTakvimTarihi();
    const donem = ctx.state.aktifDonem || '';
    const kapsamAdi = kapsam === 'gorunen' ? 'Görünen liste' : kapsam === 'sinif' ? 'Sınıf sınıf' : 'Tüm aktif öğrenciler';
    const bytes = xlsxKitap({ baslik: 'Öğrenci Listesi', ozet: `${donem} · ${kapsamAdi} · Çıktı: ${tarih.split('-').reverse().join('.')}`, sayfalar });
    const dosyaKapsam = { gorunen: 'gorunen', tumu: 'tum-aktif', sinif: 'sinif-sinif' }[kapsam];
    indir(bytes, `Ogrenciler_${donem}_${dosyaKapsam}_${modeller.length}-ogrenci_${tarih}.xlsx`);
    api?.toast(`${modeller.length} öğrencinin Excel listesi hazır.`, 'success');
  } catch (e) {
    api?.toast(e?.message === 'Listede öğrenci yok.' ? 'Listede öğrenci yok.' : 'Excel dosyası oluşturulamadı. Sayfayı yenileyip tekrar deneyin.', 'error');
  } finally {
    mesgul = false;
  }
}

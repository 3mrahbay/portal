// ══════════════════════════════════════════════════════════════
// YENİ ÖĞRENCİ KARTI (bayrak: yeniOgrenciKarti)
// Tasarım: Öğrenci · Veli · Kayıt · Aidat · Sözleşme ve çıktı.
// Mevcut form alanları (aynı id'ler) yeni kartlara TAŞINIR; kaydetme,
// yükleme ve yetki kodu aynı kalır. Çıktı sekmesi Sözleşme ile birleşir.
// Kurulum sayfa başına bir kez; her açılışta yalnız yenile().
// ══════════════════════════════════════════════════════════════
import {kartTamamlanma, tamamlanmaKalemleri, alerjiMetni, imzalayanVelileri, sozlesmeEksikleri, sozlesmeAdimlari, SERVIS_SECENEKLERI, servisKullaniyor} from './ogrenci-kart-yeni-core.js?v=1';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
let kurulu = false, ctx = null, zamanlayici = 0;

const CSS = `
.ok-yeni{--ok-lac:#2B3674;--ok-tur:#0E6F7E;--ok-tur-acik:#E3F2F3;--ok-tur-cok:#F2F9FA;--ok-veli:#B4532A;--ok-sinir:#E9EBF4;--ok-yazi:#1F2544;--ok-ikinci:#4A5169;--ok-soluk:#6B7390;--ok-zemin:#F7F8FC}
.ok-yeni.modal-large{max-width:1040px}
.ok-yeni .modal-tab[data-modal-tab="cikti"],.ok-yeni .modal-tab[data-modal-tab="gelisim"]{display:none!important}
.ok-yeni .modal-tab.active{color:var(--ok-lac);border-bottom-color:var(--ok-lac)}
.ok-yeni .modal-tab[data-modal-tab="sozlesme"].active{color:var(--ok-tur);border-bottom-color:var(--ok-tur)}
.ok-yeni .modal-tab[data-modal-tab="veli"].active{color:var(--ok-veli);border-bottom-color:var(--ok-veli)}
.ok-yeni [hidden]{display:none!important}
.ok-yeni .section-collapsible{border:1px solid var(--ok-sinir);border-radius:16px;background:#fff;margin-bottom:14px;overflow:visible}
.ok-yeni .section-collapsible:hover{border-color:var(--ok-sinir)}
.ok-yeni .section-collapsible-header{background:transparent;cursor:default;padding:14px 16px 4px}
.ok-yeni .section-collapsible-header:hover{background:transparent}
.ok-yeni .section-header-arrow{display:none}
.ok-yeni .section-header-title{font-size:15px;font-weight:700;color:var(--ok-yazi)}
.ok-yeni .section-collapsible-body{display:block;border-top:0;padding:10px 16px 16px;animation:none}
.ok-yeni .section-collapsible.ok-kapali>.section-collapsible-body{display:none}
.ok-yeni .section-sozlesme-toggle{border:1px solid var(--ok-sinir);border-radius:999px;padding:4px 10px;font-size:12px;color:var(--ok-ikinci);background:#fff}
.ok-kart{border:1px solid var(--ok-sinir);border-radius:16px;background:#fff;padding:14px 16px 16px;margin-bottom:14px}
.ok-kart>h3,.ok-kart-bas h3{margin:0;font-size:15px;font-weight:700;color:var(--ok-yazi)}
.ok-kart-bas{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px}
.ok-etiket{font-size:11.5px;font-weight:600;border-radius:999px;padding:3px 9px;background:var(--ok-zemin);color:var(--ok-ikinci)}
.ok-iki{display:grid;grid-template-columns:minmax(0,1fr) 280px;gap:16px;align-items:start}
.ok-yan{display:flex;flex-direction:column;gap:12px;position:sticky;top:0}
.ok-yan .ok-kart,.ok-yan .section-collapsible{margin-bottom:0}
@media(max-width:860px){.ok-iki{grid-template-columns:1fr}.ok-yan{position:static}}
.ok-yuzde{display:flex;align-items:baseline;gap:8px}.ok-yuzde b{font-size:26px;color:var(--ok-lac)}.ok-yuzde span{font-size:13px;color:var(--ok-ikinci)}
.ok-bar{height:8px;border-radius:4px;background:var(--ok-sinir);overflow:hidden;margin:8px 0 10px}.ok-bar i{display:block;height:8px;background:var(--ok-lac);border-radius:4px}
.ok-liste{display:flex;flex-direction:column;gap:6px;margin:0;padding:0;list-style:none}
.ok-liste li{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--ok-yazi)}
.ok-liste .ok-isaret{width:20px;height:20px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;flex-shrink:0}
.ok-isaret.tamam{background:#DCFCE7;color:#15803D}.ok-isaret.eksik{background:#FEF3C7;color:#B45309}
.ok-liste button{margin-left:auto;border:0;background:none;color:var(--ok-lac);font:inherit;font-size:12.5px;font-weight:600;cursor:pointer;padding:2px 4px}
.ok-alerji-bant{display:flex;gap:10px;align-items:center;background:#FEF2F2;border:1px solid #FECACA;color:#991B1B;border-radius:12px;padding:9px 14px;margin:0 0 14px;font-size:13.5px}
.ok-alerji-bant b{font-weight:700}
.ok-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 14px}
@media(max-width:640px){.ok-grid{grid-template-columns:1fr}}
.ok-ek{margin-top:6px;border-top:1px dashed var(--ok-sinir);padding-top:8px}
.ok-ek>summary{cursor:pointer;font-size:13px;font-weight:600;color:var(--ok-ikinci);padding:4px 0;list-style:revert}
.ok-ek[open]>summary{margin-bottom:8px}
.ok-imza-rozet{font-size:11.5px;font-weight:700;border-radius:999px;padding:3px 10px;background:#FBEFE8;color:var(--ok-veli)}
.ok-imza-yap{font:inherit;font-size:12px;font-weight:600;border:1px solid var(--ok-sinir);border-radius:999px;padding:3px 10px;background:#fff;color:var(--ok-ikinci);cursor:pointer}
.ok-vasi-ekle{width:100%;border:1.5px dashed var(--ok-sinir);background:#fff;border-radius:14px;padding:12px;font:inherit;font-size:14px;font-weight:600;color:var(--ok-veli);cursor:pointer;margin-bottom:14px}
.ok-vasi-not{font-size:12.5px;color:var(--ok-soluk);margin:-8px 0 14px 4px}
.ok-segment{display:inline-flex;gap:4px;background:var(--ok-zemin);border:1px solid var(--ok-sinir);padding:4px;border-radius:12px;flex-wrap:wrap}
.ok-segment button{height:34px;padding:0 14px;border:0;border-radius:9px;background:transparent;font:inherit;font-size:13.5px;font-weight:600;color:var(--ok-ikinci);cursor:pointer}
.ok-segment button[aria-pressed=true]{background:#fff;color:var(--ok-lac);box-shadow:0 1px 3px rgba(30,41,90,.14)}
.ok-ipucu{font-size:12.5px;color:var(--ok-soluk);margin:8px 0 0}
.ok-yeni .izin-card{border-radius:14px;border-color:var(--ok-sinir)}
.ok-adimlar{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:10px}
@media(max-width:640px){.ok-adimlar{grid-template-columns:1fr}}
.ok-adim{display:flex;gap:10px;align-items:center;border:1px solid var(--ok-sinir);border-radius:14px;padding:10px 12px;background:#fff}
.ok-adim .no{width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px;flex-shrink:0;background:var(--ok-zemin);color:var(--ok-soluk)}
.ok-adim.tamam .no{background:var(--ok-tur);color:#fff}.ok-adim.uyari .no{background:#FEF3C7;color:#B45309}
.ok-adim b{display:block;font-size:13.5px}.ok-adim small{font-size:12px;color:var(--ok-soluk)}
.ok-not{margin:10px 0 0;font-size:13px;color:#92400E;background:#FFFBEB;border:1px solid #FDE68A;border-radius:12px;padding:9px 12px}
.ok-not button{border:0;background:none;font:inherit;font-weight:700;color:var(--ok-tur);cursor:pointer;padding:0 0 0 6px}
.ok-soz .ok-kart{border-color:#D4E7EA}
.ok-soz .ok-kart.ok-tur{background:var(--ok-tur-cok)}
.ok-soz .cikti-buton-grup{margin:0}
.ok-soz .sozlesme-section{border:0;padding:0;margin:0;background:none;box-shadow:none}
.ok-soz details.ok-sablon>summary{cursor:pointer;font-size:15px;font-weight:700;color:var(--ok-yazi);list-style:revert}
.ok-soz details.ok-sablon[open]>summary{margin-bottom:10px}
.ok-soz #veliKopyaKart{margin:0 0 14px}
/* ── Tasarıma uyum (18 Ara): lacivert başlık bandı, gri zemin, sade etiketler, sık ızgaralar ── */
.ok-yeni.modal{padding:0;background:#F4F5F9;font-family:Inter,var(--font-body,system-ui),sans-serif}
.ok-yeni>.modal-header{position:sticky;top:0;z-index:20;background:#2B3674;color:#fff;padding:22px 32px 0;margin:0;border:0;border-radius:0;display:flex;flex-direction:column;align-items:stretch}
.ok-yeni>.modal-header .modal-header-row{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;width:100%}
.ok-yeni>.modal-header h2{color:#fff;font-size:24px;font-weight:700;margin:0}
.ok-yeni>.modal-header p{color:#C9D1F0;font-size:14px;margin:4px 0 0}
.ok-yeni>.modal-header .ogr-durum-rozet,.ok-yeni>.modal-header .ogr-kaynak-rozet{background:rgba(255,255,255,.14);color:#fff;border:0}
.ok-yeni>.modal-header .btn-close{background:rgba(255,255,255,.14);color:#fff}
.ok-yeni>.modal-header .modal-tabs{margin:16px 0 0;border:0;gap:4px;overflow-x:auto}
.ok-yeni>.modal-header .modal-tab{color:#C9D1F0;font-size:14px;font-weight:600;padding:10px 16px;border:0;border-radius:10px 10px 0 0;margin:0}
.ok-yeni>.modal-header .modal-tab:hover{color:#fff}
.ok-yeni>.modal-header .modal-tab.active,.ok-yeni>.modal-header .modal-tab[data-modal-tab].active{background:#F4F5F9;color:#2B3674;border:0}
.ok-yeni>.modal-header .modal-tab-icon{display:none}
.ok-yeni #modalContent{padding:20px 32px 24px}
.ok-yeni>.modal-footer{position:sticky;bottom:0;z-index:20;background:#fff;border-top:1px solid #E9EBF4;padding:14px 32px;margin:0}
.ok-yeni>.modal-footer button{height:44px;border-radius:12px;font-weight:600;font-size:14px}
.ok-yeni .form-group{margin:0}
.ok-yeni .form-group label,.ok-yeni .ok-g label{text-transform:none;letter-spacing:0;font-size:13px;font-weight:500;color:#4A5169;margin-bottom:6px}
.ok-yeni .form-group input:not([type=checkbox]):not([type=radio]),.ok-yeni .form-group select,.ok-yeni .form-group textarea{min-height:40px;border:1px solid #D8DCE9;border-radius:10px;padding:0 12px;font-size:14px;color:#1F2544;background:#fff;box-shadow:none}
.ok-yeni .form-group textarea{padding:10px 12px;min-height:72px}
.ok-yeni .form-group .ok-bos{border-color:#F5C2C3 !important;background:#FDECEC !important}
.ok-yeni .form-group .ok-alerji-dolu{border-color:#F5C2C3 !important;background:#FDECEC !important;color:#8a2a1c !important;font-weight:600}
.ok-yeni .section-badge{display:none}
.ok-yeni .section-collapsible,.ok-yeni .ok-kart{padding:0;border-radius:16px}
.ok-yeni .ok-kart{padding:18px 20px}
.ok-yeni .section-collapsible-header{padding:18px 20px 6px}
.ok-yeni .section-collapsible-body{padding:8px 20px 18px}
.ok-yeni .field-hint{font-size:12px;color:#6B7390}
#okKimlikKart .field-hint{display:none}
.ok-g{display:grid;gap:12px}
.ok-g4{grid-template-columns:repeat(4,minmax(0,1fr))}.ok-g2{grid-template-columns:repeat(2,minmax(0,1fr))}
.ok-g3a{grid-template-columns:2fr 1fr 1.4fr}
.ok-s2{grid-column:span 2}.ok-s3{grid-column:span 3}.ok-tam{grid-column:1/-1}
@media(max-width:760px){.ok-g4,.ok-g2,.ok-g3a{grid-template-columns:1fr}.ok-s2,.ok-s3{grid-column:auto}}
.ok-detay{margin-top:12px;font-size:13px}.ok-detay>summary{cursor:pointer;font-weight:600;color:#2B3674}.ok-detay[open]>summary{margin-bottom:12px}
.ok-foto{display:flex;align-items:center;gap:12px}
.ok-foto #ogrFotoOnizleme{width:52px !important;height:52px !important;font-size:20px !important}
.ok-foto>div{background:none !important;padding:0 !important;margin:0 !important}
.ok-veli-ikili{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;align-items:start;margin-bottom:14px}
.ok-veli-ikili .section-collapsible{margin:0}
@media(max-width:860px){.ok-veli-ikili{grid-template-columns:1fr}}
.ok-yeni .ok-imza-rozet{background:#DCFCE7;color:#15803D}
.ok-yeni .ok-imza-yap{color:#2B3674;border-color:#D8DCE9}
.ok-vasi-kart{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;background:#fff;border:1px dashed #C9D1F0;border-radius:16px;padding:16px 20px;margin-bottom:14px}
.ok-vasi-kart b{font-size:15px;color:#1F2544}.ok-vasi-kart span{display:block;font-size:13px;color:#6B7390}
.ok-vasi-kart button{height:40px;padding:0 16px;border-radius:12px;border:1px solid #D8DCE9;background:#fff;font:inherit;font-weight:600;font-size:14px;color:#2B3674;cursor:pointer}
.ok-erisim{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 14px;border-radius:12px;background:#F7F8FC;margin-top:8px}
.ok-erisim b{display:block;font-size:14px;color:#1F2544}.ok-erisim span{font-size:12.5px;color:#6B7390}
.ok-erisim .ok-var{padding:4px 10px;border-radius:999px;background:#DCFCE7;color:#15803D;font-size:12px;font-weight:600}
.ok-erisim button{height:36px;padding:0 14px;border-radius:10px;border:0;background:#2B3674;color:#fff;font:inherit;font-weight:600;font-size:13px;cursor:pointer}
.ok-erisim .ok-ikincil{background:#fff;color:#4A5169;border:1px solid #D8DCE9}
.ok-erisim-alt{display:flex;gap:14px;flex-wrap:wrap;margin-top:10px;font-size:13px}
.ok-erisim-alt button{border:0;background:none;padding:0;color:#2B3674;font:inherit;font-weight:600;cursor:pointer;text-decoration:underline}
.ok-tamam-bar{height:10px;border-radius:999px;background:#E9EBF4;overflow:hidden}.ok-tamam-bar i{display:block;height:100%;background:#15803D}
`;

function kurCss() {
  if ($('okYeniCss')) return;
  const s = document.createElement('style');
  s.id = 'okYeniCss';
  s.textContent = CSS;
  document.head.append(s);
}
function el(tag, attrs = {}, html = '') {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else e.setAttribute(k, v);
  }
  if (html) e.innerHTML = html;
  return e;
}
const grup = id => $(id)?.closest('.form-group') || null;
function bosSatirlariSil(kok) {
  kok.querySelectorAll('.form-row-1,.form-row-2,.form-row-3').forEach(r => { if (!r.querySelector('.form-group')) r.remove(); });
}
// Form gruplarını (aynı kimlikler) tasarımdaki ızgaraya taşır. alanlar: [[id, sınıf]]
function izgara(sinif, alanlar) {
  const g = el('div', {class: 'ok-g ' + sinif});
  alanlar.forEach(([id, ek]) => { const fg = grup(id); if (fg) { if (ek) fg.classList.add(ek); g.append(fg); } });
  return g;
}
function baslikYaz(secId, metin) {
  const t = $(secId)?.querySelector('.section-header-title');
  if (t) t.textContent = metin;
}
function kart(baslik, etiket = '') {
  const k = el('div', {class: 'ok-kart'});
  const b = el('div', {class: 'ok-kart-bas'});
  b.append(el('h3', {text: baslik}));
  if (etiket) b.append(el('span', {class: 'ok-etiket', text: etiket}));
  k.append(b);
  return k;
}
function etiketEkle(secId, metin) {
  const sol = $(secId)?.querySelector('.section-header-left');
  if (sol && !sol.querySelector('.ok-etiket')) sol.append(el('span', {class: 'ok-etiket', text: metin}));
}

// ---------- KURULUM ----------
function kurSekmeler(modal) {
  const soz = modal.querySelector('.modal-tab[data-modal-tab="sozlesme"]');
  if (soz) {
    const ikon = soz.querySelector('.modal-tab-icon');
    soz.textContent = '';
    if (ikon) soz.append(ikon);
    soz.append('Sözleşme ve çıktı');
  }
}

function kurOgrenci() {
  const panel = $('panel-ogrenci');
  if (!panel) return;
  const ana = el('div', {class: 'ok-ana'}), yan = el('aside', {class: 'ok-yan', 'aria-label': 'Kart özeti'});
  const iki = el('div', {class: 'ok-iki'});
  const foto = $('ogrFotoOnizleme')?.parentElement;
  // Kimlik: ilk bölüme kadar olan alanlar + ek kişisel bilgiler
  const kimlik = kart('Kimlik');
  const ilkBolum = panel.querySelector(':scope > .section-collapsible');
  [...panel.children].forEach(c => { if (c === ilkBolum || (ilkBolum && (c.compareDocumentPosition(ilkBolum) & Node.DOCUMENT_POSITION_PRECEDING))) return; kimlik.append(c); });
  const ek = $('sec-ekkisisel');
  if (ek) {
    const t = ek.querySelector('.section-sozlesme-toggle');
    if (t) { const sp = t.querySelector('span'); if (sp) sp.textContent = 'Doğum yeri ve uyruk sözleşmede'; kimlik.querySelector('.ok-kart-bas').append(t); }
    const govde = ek.querySelector('.section-collapsible-body');
    if (govde) while (govde.firstChild) kimlik.append(govde.firstChild);
    ek.hidden = true;
  }
  etiketEkle('sec-saglik', 'Öğretmenler görür');
  etiketEkle('sec-ogrnot', 'Yönetici notu gizli');
  kimlik.id = 'okKimlikKart';
  ana.append(kimlik);
  [...panel.children].forEach(c => { if (c.id !== 'sec-kardes') ana.append(c); });
  if (ek) ana.append(ek);
  yan.append(el('div', {class: 'ok-kart', id: 'okTamamKart'}));
  if (foto) { const fk = el('div', {class: 'ok-kart ok-foto'}); fk.append(foto); yan.append(fk); }
  yan.append(el('div', {class: 'ok-kart', id: 'okAlerjiKart', style: 'background:#FEF2F2;border-color:#FECACA', hidden: ''}));
  const kardes = $('sec-kardes');
  if (kardes) yan.append(kardes);
  const don = el('button', {type: 'button', id: 'okEskiyeDon', style: 'border:0;background:none;font:inherit;font-size:12.5px;color:#6B7390;text-decoration:underline;cursor:pointer;align-self:flex-start;padding:0', text: 'Eski görünüme dön'});
  don.addEventListener('click', () => ctx?.eskiyeDon?.());
  yan.append(don);
  iki.append(ana, yan);
  panel.append(iki);
  // Izgaralar (alanlar artık belgede; kimlikleriyle bulunur)
  // Fotoğraf yan sütuna (küçük); kimlik alanları 4 sütunlu ızgarada
  const kg = izgara('ok-g4', [['ogrAyarTC'], ['ogrAyarAdSoyad', 'ok-s2'], ['ogrAyarCinsiyet'], ['ogrAyarDogumTarihi'], ['ogrAyarDogumYeri'], ['ogrAyarUyruk'], ['ogrAyarKanGrubu'], ['ogrAyarEvAdresi', 'ok-s3'], ['ogrAyarAileDurumu']]);
  kimlik.querySelectorAll('.field-hint').forEach(h => { if (!kg.contains(h)) h.remove(); });
  kimlik.append(kg);
  const adresEtiket = grup('ogrAyarEvAdresi')?.querySelector('label');
  if (adresEtiket && !adresEtiket.querySelector('.ok-fatura')) adresEtiket.append(el('small', {class: 'ok-fatura', style: 'font-weight:400;color:#6B7390;margin-left:6px', text: '(fatura bu adrese kesilir)'}));
  bosSatirlariSil(kimlik);
  const saglikGovde = $('sec-saglik')?.querySelector('.section-collapsible-body');
  if (saglikGovde) {
    const det = el('details', {class: 'ok-detay'}, '<summary>Boy, kilo, aile doktoru ve sağlık notları</summary>');
    det.append(izgara('ok-g2', [['ogrAyarBoy'], ['ogrAyarKilo'], ['ogrAyarDoktor'], ['ogrAyarDoktorTel'], ['ogrAyarSaglikNot', 'ok-tam']]));
    const ana2 = izgara('ok-g2', [['ogrAyarGidaAlerji'], ['ogrAyarIlacAlerji'], ['ogrAyarKronikHastalik'], ['ogrAyarOzelBeslenme']]);
    bosSatirlariSil(saglikGovde);
    saglikGovde.prepend(ana2);
    saglikGovde.append(det);
  }
  const acilGovde = $('sec-acildurum')?.querySelector('.section-collapsible-body');
  if (acilGovde) {
    const g = izgara('ok-g3a', [['ogrAyarYakin1Ad'], ['ogrAyarYakin1Yakinlik'], ['ogrAyarYakin1Tel'], ['ogrAyarYakin2Ad'], ['ogrAyarYakin2Yakinlik'], ['ogrAyarYakin2Tel']]);
    bosSatirlariSil(acilGovde);
    acilGovde.append(g);
  }
  const notGovde = $('sec-ogrnot')?.querySelector('.section-collapsible-body');
  if (notGovde) { const g = izgara('ok-g2', [['ogrAyarGenelNot'], ['ogrAyarAdminNot']]); bosSatirlariSil(notGovde); notGovde.append(g); }
  baslikYaz('sec-saglik', 'Sağlık');
  baslikYaz('sec-acildurum', 'Acil durumda veliye ulaşılamazsa');
  baslikYaz('sec-ogrnot', 'Notlar');
  baslikYaz('sec-kardes', 'Kardeşler');
}
// Tasarımda başlıklarda emoji yok: tüm kart başlıklarının başındaki simgeyi kaldır
function baslikSimgeleriniSil(kok) {
  kok?.querySelectorAll('.section-header-title, .ok-kart-bas h3, .ok-kart-bas strong').forEach(t => {
    const yeni = t.textContent.replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u, '');
    if (yeni && yeni !== t.textContent && t.children.length === 0) t.textContent = yeni;
  });
}

function kurVeli() {
  for (const v of ['anne', 'baba']) {
    const sec = $(`sec-${v}`);
    const govde = sec?.querySelector('.section-collapsible-body');
    if (!govde) continue;
    const ana = izgara('ok-g2', ['AdSoyad', 'TC', 'CepTel', 'Eposta', 'Meslek', 'Ogrenim'].map(a => [`${v}Ayar${a}`]));
    const det = el('details', {class: 'ok-ek'}, '<summary>İş bilgileri, adresler ve iletişim izinleri</summary>');
    const dg = izgara('ok-g2', ['Kurum', 'IsTel', 'EvAdresi', 'IsAdresi', 'SMSIzin', 'AramaIzin'].map(a => [`${v}Ayar${a}`]));
    det.append(dg);
    bosSatirlariSil(govde);
    govde.prepend(ana);
    govde.append(det);
    const sag = sec.querySelector('.section-collapsible-header');
    if (sag && !sag.querySelector('.ok-imza')) {
      const k = el('span', {class: 'ok-imza', 'data-veli': v, style: 'display:flex;gap:8px;align-items:center;margin-left:auto;margin-right:8px'});
      sag.insertBefore(k, sag.querySelector('.section-sozlesme-toggle'));
    }
    baslikYaz(`sec-${v}`, v === 'anne' ? 'Anne' : 'Baba');
  }
  // Anne ve baba yan yana
  const anneSec = $('sec-anne'), babaSec = $('sec-baba');
  if (anneSec && babaSec) { const ikili = el('div', {class: 'ok-veli-ikili'}); anneSec.before(ikili); ikili.append(anneSec, babaSec); }
  baslikYaz('sec-vasi', 'Vasi');
  const vasi = $('sec-vasi');
  if (vasi) {
    const sag = vasi.querySelector('.section-collapsible-header');
    if (sag && !sag.querySelector('.ok-imza')) sag.insertBefore(el('span', {class: 'ok-imza', 'data-veli': 'vasi', style: 'display:flex;gap:8px;align-items:center;margin-left:auto;margin-right:8px'}), sag.querySelector('.section-sozlesme-toggle'));
    const ekle = el('div', {class: 'ok-vasi-kart', id: 'okVasiEkle'}, '<div><b>Vasi</b><span>Yalnız velayet anne veya babada değilse doldurulur.</span></div><button type="button">+ Vasi ekle</button>');
    const not = el('span', {id: 'okVasiNot', hidden: ''});
    ekle.querySelector('button').addEventListener('click', () => { vasi.dataset.okAcildi = '1'; vasi.classList.remove('ok-kapali'); vasi.hidden = false; ekle.hidden = true; $('vasiAyarAdSoyad')?.focus(); });
    vasi.before(ekle, not);
  }
  // Portal erişimi → kart
  const panel = $('panel-veli'), durum = $('veliDavetDurum');
  const bolucu = durum ? [...panel.querySelectorAll('.section-divider')].find(d => d.compareDocumentPosition(durum) & Node.DOCUMENT_POSITION_FOLLOWING) : null;
  if (bolucu && durum) {
    // Tasarım: "Portal ve ZEKY erişimi" — her veli için durum satırı; eski düğmeler gizli kalır (işlevleri kullanılır)
    const k = el('div', {class: 'ok-kart', id: 'okErisimKart'}, '<div class="ok-kart-bas"><h3>Portal ve ZEKY erişimi</h3></div><div data-ok-erisim></div><div class="ok-erisim-alt"><button type="button" data-ok-link>Portal bağlantısını kopyala</button></div>');
    bolucu.before(k);
    const eski = el('div', {hidden: ''});
    k.after(eski);
    let n = bolucu;
    while (n) {
      const sonraki = n.nextElementSibling, son = n === durum || n.contains(durum);
      if (n !== durum) eski.append(n);
      if (son) break;
      n = sonraki;
    }
    k.append(durum);
    k.querySelector('[data-ok-link]').addEventListener('click', () => window.veliDavetLinkKopyala?.());
  }
}

let erisimSurum = 0;
async function erisimCiz() {
  const kok = document.querySelector('#okErisimKart [data-ok-erisim]');
  if (!kok || !ctx?.veliErisimi) return;
  const benim = ++erisimSurum;
  const satirlar = [];
  for (const v of ['anne', 'baba']) {
    const ad = $(`${v}AyarAdSoyad`)?.value?.trim() || (v === 'anne' ? 'Anne' : 'Baba');
    const eposta = ($(`${v}AyarEposta`)?.value || '').trim().toLowerCase();
    if (!eposta && !$(`${v}AyarAdSoyad`)?.value?.trim()) continue;
    let d = {onayli: false, sonGiris: ''};
    if (eposta) { try { d = await ctx.veliErisimi(eposta); } catch { /* okunamadı */ } }
    satirlar.push({v, ad, eposta, ...d});
  }
  if (benim !== erisimSurum) return;
  kok.innerHTML = satirlar.length ? satirlar.map(r => `<div class="ok-erisim"><div><b>${esc(r.ad)}</b><span>${r.eposta ? esc(r.eposta) + ' · ' + (r.onayli ? (r.sonGiris ? 'son giriş ' + esc(r.sonGiris) : 'henüz giriş yapmadı') : 'erişimi yok') : 'e-posta yok · önce e-postayı girin'}</span></div>
      ${r.onayli ? `<span style="display:flex;gap:8px;align-items:center"><span class="ok-var">Erişimi var</span><button type="button" class="ok-ikincil" data-ok-kaldir="${r.v}">Kaldır</button></span>` : r.eposta ? `<button type="button" data-ok-ver="${r.v}">Erişim ver</button>` : ''}</div>`).join('')
    : '<p class="ok-ipucu">Önce anne ya da baba bilgilerini girin.</p>';
  kok.querySelectorAll('[data-ok-ver]').forEach(b => b.onclick = async () => { b.disabled = true; await window.veliOnayla?.(b.dataset.okVer); erisimCiz(); });
  kok.querySelectorAll('[data-ok-kaldir]').forEach(b => b.onclick = async () => { b.disabled = true; await window.veliKaldir?.(b.dataset.okKaldir); erisimCiz(); });
}

function kurKayit() {
  const panel = $('panel-kayit');
  if (!panel) return;
  const ilkBolum = panel.querySelector(':scope > .section-collapsible');
  const sinif = kart('Sınıf ve program');
  [...panel.children].forEach(c => { if (ilkBolum && (c.compareDocumentPosition(ilkBolum) & Node.DOCUMENT_POSITION_FOLLOWING)) sinif.append(c); });
  panel.prepend(sinif);
  // Servis: seçim düğmeleri ↔ select
  const sec = $('kayitAyarServisKullanim'), sg = grup('kayitAyarServisKullanim');
  if (sec && sg) {
    const seg = el('div', {class: 'ok-segment', role: 'group', 'aria-label': 'Servis kullanımı', id: 'okServisSeg'});
    SERVIS_SECENEKLERI.forEach(s => {
      const b = el('button', {type: 'button', 'data-deger': s.deger, 'aria-pressed': 'false', text: s.ad});
      b.addEventListener('click', () => { sec.value = s.deger; sec.dispatchEvent(new Event('change', {bubbles: true})); yenile(); });
      seg.append(b);
    });
    const govde = $('sec-servis')?.querySelector('.section-collapsible-body');
    const detay = el('div', {id: 'okServisDetay', class: 'ok-grid', style: 'margin-top:10px'});
    ['kayitAyarServisGuzergah', 'kayitAyarServisDurakAdres', 'kayitAyarServisNot'].forEach(id => { const g = grup(id); if (g) detay.append(g); });
    sg.hidden = true;
    govde.prepend(seg, el('p', {class: 'ok-ipucu', id: 'okServisIpucu', text: 'Servis seçilince güzergah, durak adresi ve şoför notu alanları açılır.'}), detay);
    bosSatirlariSil(govde);
  }
  const t = $('sec-referans')?.querySelector('.section-header-title');
  if (t) t.textContent = 'Bizi nereden duydu?';
  // İzinler → kart
  const izin = panel.querySelector('.izin-grid');
  const bolucu = izin ? [...panel.querySelectorAll('.section-divider')].find(d => d.compareDocumentPosition(izin) & Node.DOCUMENT_POSITION_FOLLOWING) : null;
  if (izin) {
    const k = kart('İzinler ve taahhütler', 'Sözleşmeye işlenir');
    (bolucu || izin).before(k);
    if (bolucu) { let n = bolucu; while (n) { const s = n.nextElementSibling; if (n !== izin) n.hidden = true; if (n === izin) break; n = s; } }
    k.append(izin);
  }
}

function kurSozlesme() {
  const panel = $('panel-sozlesme'), cikti = $('panel-cikti');
  if (!panel) return;
  const kap = el('div', {class: 'ok-soz'});
  // 1. Başlık + adımlar
  const bas = kart('MEB kayıt sözleşmesi');
  bas.classList.add('ok-tur');
  const surum = $('sozlesmeVersiyonBilgi');
  if (surum) bas.querySelector('.ok-kart-bas').append(surum);
  bas.append(el('div', {class: 'ok-adimlar', id: 'okAdimlar'}), el('div', {id: 'okEksikNot'}));
  const bos = $('sozlesmeEmpty');
  if (bos) bas.append(bos);
  // 2. Yazdır
  const yaz = kart('Yazdır');
  const dugmeler = cikti?.querySelector('.cikti-buton-grup');
  if (dugmeler) yaz.append(dugmeler);
  yaz.append(el('p', {class: 'ok-ipucu', text: 'Kaydedilmemiş değişiklik varsa önce kaydetmeniz istenir; çıktı her zaman kayıtlı bilgiyle alınır.'}));
  const ozet = el('details', {class: 'ok-ek'}, '<summary>Sözleşmeye girecek bilgilerin özeti</summary>');
  [$('ciktiEksikUyari'), $('ciktiOzet')?.closest('.cikti-onizleme-karti'), cikti?.querySelector('.cikti-bilgi-karti')].forEach(n => { if (n) ozet.append(n); });
  yaz.append(ozet);
  // 3. İmza
  const imzaBolum = $('sozlesmeImzaTarihi')?.closest('.sozlesme-section');
  const imza = kart('İmza');
  if (imzaBolum) { imzaBolum.querySelector('.sozlesme-section-header')?.setAttribute('hidden', ''); imza.append(imzaBolum); }
  // 4. Veli ne görür
  const veliKart = $('veliKopyaKart');
  // 5. Özel maddeler
  const ozelBolum = $('ozelMaddelerList')?.closest('.sozlesme-section');
  const ozel = kart('Bu öğrenciye özel maddeler');
  if (ozelBolum) { ozelBolum.querySelector('.sozlesme-section-header h3')?.setAttribute('hidden', ''); ozel.append(ozelBolum); }
  // 6. MEB ücretleri
  const ucret = kart("MEB'e bildirilen ücretler", 'Sözleşmede yazar');
  const ucretSatir = grup('sozlesmeTamDonemUcret')?.closest('.form-row-2');
  if (ucretSatir) ucret.append(ucretSatir);
  ucret.append(el('p', {class: 'ok-ipucu', text: 'Okulun genel ücreti. Bu öğrencinin anlaşması Aidat sekmesinde.'}));
  ucret.id = 'okUcretKart';
  // 7. Şablon (tüm okul)
  const sab = el('div', {class: 'ok-kart'});
  const det = el('details', {class: 'ok-sablon'}, '<summary>Sözleşme şablonu</summary>');
  det.append(el('p', {class: 'ok-ipucu', style: 'margin:0 0 10px', text: 'Genel hususlar (MEB), özel hususlar (okul) ve genel ihtiyaç listesi tüm öğrenciler için ortaktır.'}));
  const giris = panel.querySelector('.sozlesme-intro');
  if (giris) det.append(giris);
  const icerik = $('sozlesmeContent');
  if (icerik) det.append(icerik);
  sab.append(det);
  kap.append(bas, yaz, imza);
  if (veliKart) kap.append(veliKart);
  kap.append(ozel, ucret, sab);
  // Aidat ekranının taşıdığı MEB ilan ücretleri vb. kalanlar sona
  [...panel.children].forEach(c => { if (c !== kap) kap.append(c); });
  panel.append(kap);
  ilanKartinaAl();
}
// Yeni aidat ekranı MEB ilan ücretlerini Sözleşme sekmesine taşır (bizden önce ya da sonra): karta al
function ilanKartinaAl() {
  const ilan = document.querySelector('#panel-sozlesme .ay-ilan-tasinan');
  if (!ilan || ilan.closest('#okIlanKart')) return;
  const k = kart('MEB ilan ücretleri', 'Sözleşmede yazar');
  k.id = 'okIlanKart';
  ilan.style.marginTop = '0';
  k.append(ilan);
  const ucret = $('okUcretKart');
  if (ucret) ucret.after(k); else document.querySelector('#panel-sozlesme .ok-soz')?.append(k);
}

function kur() {
  const modal = $('ayarModal')?.querySelector('.modal');
  if (!modal) throw new Error('Öğrenci kartı bulunamadı');
  kurCss();
  modal.classList.add('ok-yeni');
  kurSekmeler(modal);
  const sekmeler = modal.querySelector('.modal-tabs'), bas = modal.querySelector('.modal-header');
  if (sekmeler && bas) bas.append(sekmeler);
  const bant = el('div', {class: 'ok-alerji-bant', id: 'okAlerjiBant', role: 'status', hidden: ''});
  $('panel-ogrenci')?.before(bant);
  kurOgrenci();
  kurVeli();
  kurKayit();
  kurSozlesme();
  baslikSimgeleriniSil(modal);
  const kok = $('ayarModal');
  const tetik = () => { clearTimeout(zamanlayici); zamanlayici = setTimeout(yenile, 150); };
  kok.addEventListener('input', tetik);
  kok.addEventListener('change', tetik);
  ['anneAyarEposta', 'babaAyarEposta', 'anneAyarAdSoyad', 'babaAyarAdSoyad'].forEach(id => $(id)?.addEventListener('change', () => erisimCiz()));
}

// ---------- YENİLE ----------
function degerler(imzalayan) {
  const ids = new Set(['ogrAyarGidaAlerji', 'ogrAyarIlacAlerji']);
  tamamlanmaKalemleri(imzalayan).forEach(k => k.alanlar.forEach(a => ids.add(a)));
  // Tüm veli alanları (imzalayan değişebilir)
  ['anne', 'baba', 'vasi'].forEach(v => ['AdSoyad', 'TC', 'CepTel'].forEach(a => ids.add(`${v}Ayar${a}`)));
  const d = {};
  ids.forEach(id => { d[id] = $(id)?.value ?? ''; });
  return d;
}
function git(sekme, alan) {
  window.switchModalTab?.(sekme);
  setTimeout(() => { const a = $(alan); if (a) { a.scrollIntoView({block: 'center', behavior: 'smooth'}); a.focus({preventScroll: true}); } }, 60);
}

function yenile() {
  if (!kurulu || !ctx) return;
  const imzalayan = $('sozlesmeImzalayan')?.value || 'Anne';
  const d = degerler(imzalayan);
  const erisim = t => { try { return ctx.sekmeErisimi(t); } catch { return false; } };
  const don = $('okEskiyeDon');
  if (don) { don.hidden = false; don.textContent = ctx.denemeModu || !ctx.eskiSon ? 'Eski görünüme dön' : `Eski görünüme dön · ${ctx.eskiSon}`; }

  // Alerji: her sekmede üstte
  const alerji = alerjiMetni(d);
  ['ogrAyarGidaAlerji', 'ogrAyarIlacAlerji'].forEach(id => $(id)?.classList.toggle('ok-alerji-dolu', !!String(d[id] || '').trim()));
  const bant = $('okAlerjiBant'), ak = $('okAlerjiKart');
  if (bant) { bant.hidden = !alerji; bant.innerHTML = alerji ? `<b>Alerji</b><span>${esc(alerji)}</span>` : ''; }
  if (ak) { ak.hidden = !alerji; ak.innerHTML = alerji ? `<div class="ok-kart-bas"><h3 style="color:#991B1B">Alerji uyarısı</h3></div><p style="margin:0;font-size:13.5px;color:#7F1D1D">${esc(alerji)}</p>` : ''; }

  // Tamamlanma (sözleşme görebilenlere)
  const tk = $('okTamamKart');
  if (tk) {
    tk.hidden = !erisim('sozlesme');
    if (!tk.hidden) {
      const t = kartTamamlanma(d, imzalayan);
      tk.innerHTML = `<div class="ok-kart-bas"><h3>Kart tamamlanma</h3></div>
        <div class="ok-tamam-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${t.yuzde}" aria-label="Kart tamamlanma"><i style="width:${t.yuzde}%"></i></div>
        <p class="ok-ipucu" style="margin:8px 0 10px;color:#4A5169">Sözleşme için gerekenlerin %${t.yuzde}'i dolu</p>
        <ul class="ok-liste">${t.kalemler.map(k => `<li><span class="ok-isaret ${k.tamam ? 'tamam' : 'eksik'}" aria-hidden="true">${k.tamam ? '✓' : '!'}</span>${esc(k.ad)}${!k.tamam && erisim(k.sekme) ? `<button type="button" data-sekme="${k.sekme}" data-alan="${k.eksikAlan}">${k.id === 'acil2' ? 'ekle' : 'doldur'}</button>` : ''}</li>`).join('')}</ul>`;
      // Eksik zorunlu alanlar kırmızımsı (tasarımdaki gibi)
      const eksikler = new Set(t.kalemler.filter(k => !k.tamam).flatMap(k => k.alanlar.filter(a => !String(d[a] ?? '').trim())));
      t.kalemler.forEach(k => k.alanlar.forEach(a => $(a)?.classList.toggle('ok-bos', eksikler.has(a))));
      tk.querySelectorAll('button[data-sekme]').forEach(b => b.addEventListener('click', () => git(b.dataset.sekme, b.dataset.alan)));
    }
  }

  // Sözleşmede veli rozetleri
  const imzaVeli = imzalayanVelileri(imzalayan);
  document.querySelectorAll('#panel-veli .ok-imza').forEach(k => {
    const v = k.dataset.veli;
    if (imzaVeli.includes(v)) { k.innerHTML = '<span class="ok-imza-rozet">Sözleşmede veli</span>'; return; }
    k.innerHTML = '<button type="button" class="ok-imza-yap">Sözleşmede veli yap</button>';
    k.querySelector('button').addEventListener('click', e => {
      e.stopPropagation();
      const s = $('sozlesmeImzalayan');
      if (!s) return;
      s.value = v === 'anne' ? 'Anne' : v === 'baba' ? 'Baba' : 'Vasi';
      s.dispatchEvent(new Event('change', {bubbles: true}));
      yenile();
    });
  });
  // Vasi: boşsa kapalı
  const vasi = $('sec-vasi'), vasiDolu = ['vasiAyarAdSoyad', 'vasiAyarTC', 'vasiAyarCepTel'].some(id => String($(id)?.value || '').trim()) || imzalayan === 'Vasi';
  const vasiAcik = vasiDolu || vasi?.dataset.okAcildi === '1';
  if (vasi) {
    vasi.hidden = !vasiAcik; vasi.classList.toggle('ok-kapali', !vasiAcik);
    if (vasiAcik) vasi.dataset.okAcildi = '1';
    $('okVasiEkle')?.toggleAttribute('hidden', !!vasiAcik);
    $('okVasiNot')?.toggleAttribute('hidden', !!vasiAcik);
  }

  // Servis
  const sv = $('kayitAyarServisKullanim')?.value || 'Kullanmıyor';
  document.querySelectorAll('#okServisSeg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.deger === sv)));
  const kul = servisKullaniyor(sv);
  $('okServisDetay')?.toggleAttribute('hidden', !kul);
  $('okServisIpucu')?.toggleAttribute('hidden', kul);

  ilanKartinaAl();
  // Sözleşme adımları
  if (erisim('sozlesme')) {
    let veri = null;
    try { veri = ctx.sozlesmeVerisi(); } catch {}
    const eksikler = sozlesmeEksikleri(veri);
    const kayit = ctx.veri() || {};
    const adimlar = sozlesmeAdimlari({eksikler, cikti: kayit.sozlesmeCikti || null, imzali: !!$('sozlesmeImzalandiFlag')?.checked});
    const ad = $('okAdimlar');
    if (ad) ad.innerHTML = adimlar.map(a => `<div class="ok-adim ${a.durum}"><span class="no">${a.durum === 'tamam' ? '✓' : a.no}</span><div><b>${esc(a.ad)}</b><small>${esc(a.alt)}</small></div></div>`).join('');
    const not = $('okEksikNot');
    if (not) {
      not.innerHTML = eksikler.length ? `<p class="ok-not">Eksik: ${esc(eksikler.join(', '))}. Çıktıda boş kalır.<button type="button">Öğrenci sekmesinde doldur</button></p>` : '';
      not.querySelector('button')?.addEventListener('click', () => git('ogrenci', 'ogrAyarTC'));
    }
  }
}

export function ogrenciKartYeniAc(c) {
  ctx = c;
  if (!kurulu) { kur(); kurulu = true; }
  const vasi = $('sec-vasi');
  if (vasi) delete vasi.dataset.okAcildi;
  yenile();
  erisimCiz();
}
export function ogrenciKartYeniYenile() { yenile(); }
export const ogrenciKartYeniKurulu = () => kurulu;

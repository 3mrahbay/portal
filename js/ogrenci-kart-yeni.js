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
  const adresEtiket = grup('ogrAyarEvAdresi')?.querySelector('label');
  if (adresEtiket && !adresEtiket.querySelector('.ok-fatura')) adresEtiket.append(el('small', {class: 'ok-fatura', style: 'font-weight:400;color:#6B7390;margin-left:6px', text: '(fatura bu adrese kesilir)'}));
  etiketEkle('sec-saglik', 'Öğretmenler görür');
  etiketEkle('sec-ogrnot', 'Yönetici notu gizli');
  ana.append(kimlik);
  [...panel.children].forEach(c => { if (c.id !== 'sec-kardes') ana.append(c); });
  if (ek) ana.append(ek);
  yan.append(el('div', {class: 'ok-kart', id: 'okTamamKart'}));
  yan.append(el('div', {class: 'ok-kart', id: 'okAlerjiKart', style: 'background:#FEF2F2;border-color:#FECACA', hidden: ''}));
  const kardes = $('sec-kardes');
  if (kardes) yan.append(kardes);
  const don = el('button', {type: 'button', id: 'okEskiyeDon', style: 'border:0;background:none;font:inherit;font-size:12.5px;color:#6B7390;text-decoration:underline;cursor:pointer;align-self:flex-start;padding:0', text: 'Eski görünüme dön'});
  don.addEventListener('click', () => ctx?.eskiyeDon?.());
  yan.append(don);
  iki.append(ana, yan);
  panel.append(iki);
}

function kurVeli() {
  for (const v of ['anne', 'baba']) {
    const sec = $(`sec-${v}`);
    const govde = sec?.querySelector('.section-collapsible-body');
    if (!govde) continue;
    const ana = el('div', {class: 'ok-grid'});
    ['AdSoyad', 'TC', 'CepTel', 'Eposta', 'Meslek', 'Ogrenim'].forEach(a => { const g = grup(`${v}Ayar${a}`); if (g) ana.append(g); });
    const det = el('details', {class: 'ok-ek'}, '<summary>İş bilgileri, adresler ve iletişim izinleri</summary>');
    const dg = el('div', {class: 'ok-grid'});
    ['Kurum', 'IsTel', 'EvAdresi', 'IsAdresi', 'SMSIzin', 'AramaIzin'].forEach(a => { const g = grup(`${v}Ayar${a}`); if (g) dg.append(g); });
    det.append(dg);
    bosSatirlariSil(govde);
    govde.prepend(ana);
    govde.append(det);
    const sag = sec.querySelector('.section-collapsible-header');
    if (sag && !sag.querySelector('.ok-imza')) {
      const k = el('span', {class: 'ok-imza', 'data-veli': v, style: 'display:flex;gap:8px;align-items:center;margin-left:auto;margin-right:8px'});
      sag.insertBefore(k, sag.querySelector('.section-sozlesme-toggle'));
    }
  }
  const vasi = $('sec-vasi');
  if (vasi) {
    const sag = vasi.querySelector('.section-collapsible-header');
    if (sag && !sag.querySelector('.ok-imza')) sag.insertBefore(el('span', {class: 'ok-imza', 'data-veli': 'vasi', style: 'display:flex;gap:8px;align-items:center;margin-left:auto;margin-right:8px'}), sag.querySelector('.section-sozlesme-toggle'));
    const ekle = el('button', {type: 'button', class: 'ok-vasi-ekle', id: 'okVasiEkle', text: '+ Vasi ekle'});
    const not = el('p', {class: 'ok-vasi-not', id: 'okVasiNot', text: 'Yalnız velayet anne veya babada değilse doldurulur.'});
    ekle.addEventListener('click', () => { vasi.dataset.okAcildi = '1'; vasi.classList.remove('ok-kapali'); vasi.hidden = false; ekle.hidden = true; not.hidden = true; $('vasiAyarAdSoyad')?.focus(); });
    vasi.before(ekle, not);
  }
  // Portal erişimi → kart
  const panel = $('panel-veli'), durum = $('veliDavetDurum');
  const bolucu = durum ? [...panel.querySelectorAll('.section-divider')].find(d => d.compareDocumentPosition(durum) & Node.DOCUMENT_POSITION_FOLLOWING) : null;
  if (bolucu && durum) {
    const k = el('div', {class: 'ok-kart'});
    bolucu.before(k);
    let n = bolucu;
    while (n) { const s = n.nextElementSibling; k.append(n); if (n === durum || n.contains(durum)) break; n = s; }
  }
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
  const bant = el('div', {class: 'ok-alerji-bant', id: 'okAlerjiBant', role: 'status', hidden: ''});
  $('panel-ogrenci')?.before(bant);
  kurOgrenci();
  kurVeli();
  kurKayit();
  kurSozlesme();
  const kok = $('ayarModal');
  const tetik = () => { clearTimeout(zamanlayici); zamanlayici = setTimeout(yenile, 150); };
  kok.addEventListener('input', tetik);
  kok.addEventListener('change', tetik);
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
        <div class="ok-yuzde"><b>%${t.yuzde}</b><span>Sözleşme için gerekenler dolu</span></div>
        <div class="ok-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${t.yuzde}" aria-label="Kart tamamlanma"><i style="width:${t.yuzde}%"></i></div>
        <ul class="ok-liste">${t.kalemler.map(k => `<li><span class="ok-isaret ${k.tamam ? 'tamam' : 'eksik'}" aria-hidden="true">${k.tamam ? '✓' : '!'}</span>${esc(k.ad)}${!k.tamam && erisim(k.sekme) ? `<button type="button" data-sekme="${k.sekme}" data-alan="${k.eksikAlan}">doldur</button>` : ''}</li>`).join('')}</ul>`;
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
}
export function ogrenciKartYeniYenile() { yenile(); }
export const ogrenciKartYeniKurulu = () => kurulu;

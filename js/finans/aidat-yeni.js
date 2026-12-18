// ══════════════════════════════════════════════════════════════
// AİDAT (yeni ekran) — öğrenci kartı › Aidat
// Tasarım: "1 · Aidat › Ücret ve Plan", "2 · Ödemeler", "3 · Tahsilat gir".
// "Ücret ve Plan": mevcut form alanları (aynı kimlikler, aynı saveAyarlar)
//   dört numaralı karta taşınır; sağda anlaşmanın özeti canlı hesaplanır.
//   MEB'e bildirilen ücretler Sözleşme sekmesine taşınır. Eski "Aylık Ödeme
//   Takibi" (hareketsiz elle ödeme) gizlenir: ödeme artık tahsilat olarak girilir.
// "Ödemeler": kayıtlı plandan özet, ay barı, eğitim ve diğer tabloları,
//   hareketler ve fatura durumu. "Tahsilat gir" tek işlemde, paylara bölerek yazar.
// index.html sağlar: ctx = {ogrenciId, donem, ogrenciAdi, veri(), formAyari(),
//   yenile(), denemeModu, eskiyeDon()}
// ══════════════════════════════════════════════════════════════
import {anlasmaOzeti, odemeGorunumu, tl, sayi, trTarih} from './aidat-yeni-core.js?v=1';
import {tahsilatDagit, dagilimOzeti, topluTahsilatKaydet, acikSatirlar, digerKalemiMi, egitimKalemiMi} from './odemeler/toplu-tahsilat.js?v=1';
import {TAHSILAT_YONTEMLERI} from './odemeler/tahsilat.js?v=3';
import {planSatiriImzasi} from './payment-actions.js';
import {kurus, bugun, odemePlani, tlCoz, esc} from './core.js?v=291';

const $ = (s, k = document) => k.querySelector(s);
let ctx = null, kurulu = false, faturalar = {}, faturaYukleniyor = false, acikSatirlarSet = new Set(), kirli = false;

function stil() {
  if ($('#aidatYeniCss')) return;
  const s = document.createElement('style');
  s.id = 'aidatYeniCss';
  s.textContent = `
#panel-aidat.ay-yeni-acik>:not(.ay-yeni){display:none!important}
.ay-yeni [hidden],.ay-dlg [hidden]{display:none!important}
.ay-yeni,.ay-dlg{--ay-ana:#4B32C3;--ay-acik:#ECE8FF;--ay-cok:#F7F5FF;--ay-sinir:#E9EBF4;--ay-yazi:#1F2544;--ay-ikinci:#4A5169;--ay-soluk:#6B7390}
.ay-yeni{display:flex;flex-direction:column;gap:14px;color:var(--ay-yazi)}
.ay-sekmeler{display:flex;gap:4px;background:var(--ay-acik);padding:4px;border-radius:12px;align-self:flex-start}
.ay-sekmeler button{height:38px;padding:0 18px;border:0;border-radius:9px;background:transparent;font-weight:600;font-size:14px;font-family:inherit;color:var(--ay-ikinci);cursor:pointer}
.ay-sekmeler button[aria-selected=true]{background:#fff;color:var(--ay-ana);box-shadow:0 1px 3px rgba(30,41,90,.14)}
.ay-deneme{font-size:12.5px;color:var(--ay-ikinci);background:var(--ay-cok);border:1px solid var(--ay-sinir);border-radius:10px;padding:8px 12px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.ay-deneme button{border:0;background:none;color:var(--ay-ana);font-weight:600;font-size:12.5px;font-family:inherit;text-decoration:underline;cursor:pointer;padding:0}
.ay-plan{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(260px,1fr);gap:16px;align-items:start}
@media(max-width:900px){.ay-plan{grid-template-columns:1fr}}
.ay-kart{background:#fff;border:1px solid var(--ay-sinir);border-radius:16px;padding:16px 18px;display:flex;flex-direction:column;gap:10px}
.ay-kart>h3{margin:0;font-size:15px;font-weight:700;color:var(--ay-yazi)}.ay-kart>h3 small{font-weight:500;color:var(--ay-soluk);font-size:12.5px;margin-left:6px}
.ay-kart .form-grid{margin:0}.ay-kart .form-group{margin-bottom:0}
.ay-izgara{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,180px),1fr));gap:12px}
.ay-izgara .form-group{margin:0}
.ay-seg{display:flex;gap:4px;background:#F1F2F7;padding:4px;border-radius:12px;flex-wrap:wrap}
.ay-seg button{flex:1;min-width:110px;height:40px;border:0;border-radius:9px;background:transparent;font-weight:600;font-size:13.5px;font-family:inherit;color:var(--ay-ikinci);cursor:pointer}
.ay-seg button[aria-pressed=true]{background:#fff;color:var(--ay-ana);box-shadow:0 1px 3px rgba(30,41,90,.14)}
.ay-yardim{font-size:12.5px;color:var(--ay-soluk);margin:0;line-height:1.5}
.ay-dugme{height:40px;padding:0 16px;border-radius:10px;border:1px solid #D8DCE9;background:#fff;color:var(--ay-ana);font-weight:600;font-size:14px;font-family:inherit;cursor:pointer;display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
.ay-dugme.ana{background:var(--ay-ana);border-color:var(--ay-ana);color:#fff}.ay-dugme:disabled{opacity:.55;cursor:not-allowed}
.ay-dugme.kucuk{height:32px;padding:0 10px;font-size:12.5px;border-radius:8px}
.ay-ozet{position:sticky;top:8px;background:var(--ay-cok);border:1px solid #DDD6FF;border-radius:16px;padding:16px 18px;display:flex;flex-direction:column;gap:8px}
.ay-ozet h3{margin:0 0 4px;font-size:15px}
.ay-ozet-satir{display:flex;justify-content:space-between;gap:12px;font-size:14px;padding:4px 0}
.ay-ozet-satir span small{display:block;color:var(--ay-soluk);font-size:12px}.ay-ozet-satir.vurgu{font-weight:700}
.ay-ozet-toplam{border-top:1px solid #DDD6FF;margin-top:6px;padding-top:10px;display:flex;justify-content:space-between;font-size:16px;font-weight:700}
.ay-ozet-not{font-size:13px;color:var(--ay-ikinci);background:#fff;border-radius:10px;padding:10px 12px;line-height:1.5;margin:0}
.ay-tasindi{font-size:12.5px;color:var(--ay-soluk);margin:0}
.ay-kpi{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px}
@media(max-width:760px){.ay-kpi{grid-template-columns:repeat(2,minmax(0,1fr))}}
.ay-kpi div{background:#fff;border:1px solid var(--ay-sinir);border-radius:12px;padding:10px 12px}
.ay-kpi small{display:block;font-size:11.5px;font-weight:700;color:var(--ay-soluk);letter-spacing:.03em}.ay-kpi b{font-size:18px}
.ay-bar{background:#fff;border:1px solid var(--ay-sinir);border-radius:16px;padding:14px 16px;display:flex;flex-direction:column;gap:10px}
.ay-bar-ust{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;font-size:13.5px}.ay-bar-ust b{font-size:14px}
.ay-bar-serit{display:flex;gap:3px;height:44px}
.ay-bar-serit>div{flex:1;border-radius:8px;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:11.5px;font-weight:600;position:relative;overflow:hidden;background:#F1F2F7;color:var(--ay-ikinci);min-width:0}
.ay-bar-serit>div i{position:absolute;left:0;top:0;bottom:0;background:#F0B429;opacity:.85}
.ay-bar-serit>div span{position:relative}
.ay-bar-serit .tam{background:#15803D;color:#fff}.ay-bar-serit .gecik{box-shadow:inset 0 0 0 2px #C2373C}
.ay-bar-serit .diger{background:#5A6ACF;color:#fff}
.ay-lejant{display:flex;gap:14px;flex-wrap:wrap;font-size:12px;color:var(--ay-ikinci)}.ay-lejant span::before{content:"";display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px;vertical-align:-1px;background:var(--r)}
.ay-tablo{background:#fff;border:1px solid var(--ay-sinir);border-radius:16px;overflow:hidden}
.ay-tablo-ust{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:12px 16px;border-bottom:1px solid var(--ay-sinir)}
.ay-tablo-ust h3{margin:0;font-size:15px}
.ay-tablo-kap{overflow-x:auto}
.ay-tablo table{width:100%;border-collapse:collapse;min-width:640px}
.ay-tablo th{font-size:12px;font-weight:700;color:var(--ay-soluk);text-align:left;padding:10px 14px;background:#F7F8FC;border-bottom:1px solid var(--ay-sinir);white-space:nowrap}
.ay-tablo td{padding:10px 14px;border-bottom:1px solid #F1F2F7;font-size:14px;vertical-align:middle}
.ay-tablo td.say,.ay-tablo th.say{text-align:right;font-variant-numeric:tabular-nums}
.ay-tablo tfoot td{font-weight:700;background:#F7F8FC}
.ay-ton{font-size:12px;font-weight:600;padding:3px 9px;border-radius:999px;white-space:nowrap;display:inline-block}
.ay-ton.iyi{background:#DCFCE7;color:#15803D}.ay-ton.dikkat{background:#FCEFC7;color:#8A5A00}.ay-ton.kotu{background:#FDECEC;color:#C2373C}.ay-ton.notr{background:#F1F2F7;color:#4A5169}
.ay-ac{border:0;background:none;color:var(--ay-ana);font-weight:600;font-size:13px;font-family:inherit;cursor:pointer;padding:0}
.ay-hareket td{background:#FAFBFD;font-size:13px;color:var(--ay-ikinci)}
.ay-uyari{font-size:13px;background:#FEF8E6;border:1px solid #F0D78A;color:#6b4a10;border-radius:12px;padding:10px 12px;margin:0}
.ay-dlg{border:0;border-radius:18px;padding:0;width:min(560px,94vw);box-shadow:0 24px 60px rgba(30,41,90,.3);color:var(--ay-yazi,#1F2544)}
.ay-dlg::backdrop{background:rgba(31,37,68,.45)}
.ay-dlg form{display:flex;flex-direction:column;gap:14px;padding:20px}
.ay-dlg h2{margin:0;font-size:19px}.ay-dlg .alt{font-size:13px;color:#6B7390;margin:2px 0 0}
.ay-dlg label.f{display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:600;color:#4A5169}
.ay-dlg input,.ay-dlg select,.ay-dlg textarea{height:42px;border:1px solid #D8DCE9;border-radius:10px;padding:0 12px;font-weight:400;font-size:14px;font-family:inherit;color:#1F2544;background:#fff}
.ay-dlg textarea{height:64px;padding:10px 12px;resize:vertical}
.ay-dlg .iki{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.ay-dlg .kalemler{display:flex;flex-direction:column;gap:6px;max-height:180px;overflow:auto}
.ay-dlg .kalemler label{display:flex;justify-content:space-between;gap:10px;align-items:center;font-size:14px;padding:8px 10px;border:1px solid #E9EBF4;border-radius:10px;cursor:pointer}
.ay-dlg .kalemler input{height:18px;width:18px}
.ay-dlg .onizleme{background:#F7F5FF;border-radius:12px;padding:12px;font-size:13.5px;line-height:1.5;color:#4A5169}
.ay-dlg .onizleme ul{margin:6px 0 0;padding-left:18px}
.ay-dlg .hata{color:#C2373C;font-size:13px;margin:0}
.ay-dlg .alt-dugmeler{display:flex;justify-content:flex-end;gap:10px}
`;
  document.head.append(s);
}

// ── Kurulum: mevcut alanları yeni kartlara taşı (bir kez) ─────
function grupOf(id) { return document.getElementById(id)?.closest('.form-group'); }
function tasi(hedef, ...el) { el.filter(Boolean).forEach(e => hedef.append(e)); }

function kur() {
  const panel = $('#panel-aidat');
  if (!panel || kurulu) return;
  stil();
  const kok = document.createElement('div');
  kok.className = 'ay-yeni';
  kok.innerHTML = `
    <div class="ay-sekmeler" role="tablist" aria-label="Aidat">
      <button type="button" role="tab" data-ay-sekme="plan" aria-selected="true">Ücret ve Plan</button>
      <button type="button" role="tab" data-ay-sekme="odemeler" aria-selected="false">Ödemeler</button>
    </div>
    <div class="ay-deneme" data-ay-deneme hidden>Yeni aidat ekranı deneme aşamasında; şu an yalnız sizin hesabınızda açık. <button type="button" data-ay-eski>Eski görünüme dön</button></div>
    <section data-ay-panel="plan" class="ay-plan">
      <div style="display:flex;flex-direction:column;gap:14px;min-width:0">
        <div class="ay-kart" data-ay-kart="1"><h3>1 · Program ve aylık ücret</h3><div class="ay-izgara" data-ay-izgara="1"></div></div>
        <div class="ay-kart" data-ay-kart="2"><h3>2 · Ödeme şekli</h3>
          <div class="ay-seg" role="group" aria-label="Ödeme şekli">
            <button type="button" data-ay-sekil="esit">Eşit taksit</button>
            <button type="button" data-ay-sekil="onodemeli">Önödemeli</button>
            <button type="button" data-ay-sekil="pesin">Peşin</button>
            <button type="button" data-ay-sekil="kismi">Kısmi peşin</button>
          </div>
          <div data-ay-sekil-alan="onodemeli" class="ay-izgara"></div>
          <div data-ay-sekil-alan="onodemeli-dugme" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><button type="button" class="ay-dugme" data-ay-otomatik>Dönem taksitlerini hesapla</button><p class="ay-yardim">Peşinat ve I./II. dönem aylıkları aylık ücrete göre hesaplanır.</p></div>
          <div data-ay-sekil-alan="pesin"></div>
          <div data-ay-sekil-alan="taksit" class="ay-izgara"></div>
        </div>
        <div class="ay-kart" data-ay-kart="3"><h3>3 · Ücret durumu</h3></div>
        <div class="ay-kart" data-ay-kart="4"><h3>4 · Diğer ücretler <small>eğitim ücretine dahil değil</small></h3></div>
        <p class="ay-tasindi">MEB'e bildirilen yıllık ücretler (öğrenim, yemek, kırtasiye…) <b>Sözleşme</b> sekmesine taşındı.</p>
        <div data-ay-kaydet></div>
      </div>
      <aside class="ay-ozet" data-ay-ozet aria-live="polite"></aside>
    </section>
    <section data-ay-panel="odemeler" hidden></section>
    <div class="ay-eski" hidden></div>`;
  const eski = $('.ay-eski', kok);
  // Kart 1: program ve aylık ücret
  const iz1 = $('[data-ay-izgara="1"]', kok);
  tasi(iz1, grupOf('ayarDonem'), grupOf('ayarProgram'), grupOf('ayarBaslangic'), grupOf('ayarTaksit'), grupOf('ayarAidat'), grupOf('ayarIndirim'));
  const nedenGrup = grupOf('ayarIndirimNedeni');
  if (nedenGrup) { nedenGrup.style.gridColumn = '1 / -1'; iz1.append(nedenGrup); }
  const akordeon = $('.indirim-neden-accordion', panel);
  if (akordeon) $('[data-ay-kart="1"]', kok).append(akordeon);
  // Kart 2: ödeme şekli
  tasi($('[data-ay-sekil-alan="onodemeli"]', kok), grupOf('ayarOnOdeme'));
  const pesinDetay = $('#pesinDetay');
  if (pesinDetay) {
    $('[data-ay-sekil-alan="pesin"]', kok).append(pesinDetay);
    // Tam / kısmi seçimi üstteki düğmelerden yapılır
    pesinDetay.querySelectorAll('input[name="ayarPesinTuru"]').forEach(r => { const l = r.closest('label'); if (l) l.style.display = 'none'; });
  }
  tasi($('[data-ay-sekil-alan="taksit"]', kok), grupOf('ayarTaksitBaslangicTarihi'));
  // Kart 3: ücret durumu + burs + yaz okulu
  tasi($('[data-ay-kart="3"]', kok), $('#ucretsizCard'), $('#bursCard'), $('#bursYuzdeRow'), $('#yazOkuluCard'));
  // Kart 4: diğer ücretler
  const digerIzgara = $('#ayarDigerEgitimMateryali')?.closest('.diger-ucret-grid');
  const digerToplam = $('#digerUcretToplam')?.closest('.diger-ucret-toplam');
  const k4 = $('[data-ay-kart="4"]', kok);
  tasi(k4, digerIzgara, digerToplam);
  const varsayilan = document.createElement('button');
  varsayilan.type = 'button'; varsayilan.className = 'ay-dugme kucuk'; varsayilan.textContent = 'Okulun standart diğer ücretlerini yükle';
  varsayilan.onclick = () => { kirli = true; window.digerOdemeleriOlusturVarsayilan?.(); ozetGuncelle(); };
  varsayilan.style.alignSelf = 'flex-start';
  k4.append(varsayilan);
  // Notlar + kaydet
  tasi($('[data-ay-kaydet]', kok), $('#ayarNotlar')?.closest('.form-grid'));
  // MEB ilan ücretleri → Sözleşme sekmesi
  const ilanGrid = $('#ilanOgrenim')?.closest('.ilan-ucret-grid');
  const sozPanel = $('#panel-sozlesme');
  if (ilanGrid && sozPanel) {
    const kap = document.createElement('div');
    kap.className = 'ay-ilan-tasinan';
    kap.style.marginTop = '18px';
    let el = ilanGrid.previousElementSibling, once = [];
    while (el && (el.classList.contains('ilan-ucretler-row') || el.classList.contains('section-divider'))) { once.unshift(el); if (el.classList.contains('section-divider')) break; el = el.previousElementSibling; }
    const sonra = $('#ilanUcretToplam')?.closest('.diger-ucret-toplam');
    tasi(kap, ...once, ilanGrid, sonra);
    sozPanel.append(kap);
  }
  // Geri kalan eski parçalar gizli kapta (kimlikleri ve işlevleri yerinde kalır)
  [...panel.children].forEach(c => eski.append(c));
  panel.append(kok);
  panel.classList.add('ay-yeni-acik');
  kok.addEventListener('click', tikla);
  // Ücret ve Plan'da kullanıcı bir şey değiştirdiyse kaydedilene kadar tahsilat girilmez
  const planDegisti = e => { if (e.target.closest('[data-ay-panel="plan"]')) { kirli = true; ozetGuncelleGecikmeli(); } };
  kok.addEventListener('input', planDegisti);
  kok.addEventListener('change', planDegisti);
  kurulu = true;
}

let ozetZaman = 0;
function ozetGuncelleGecikmeli() { clearTimeout(ozetZaman); ozetZaman = setTimeout(() => { ozetGuncelle(); sekilGoster(); }, 120); }

// ── Ödeme şekli ──────────────────────────────────────────────
function aktifSekil() {
  const p = window.pesinAyarOku?.() || {tur: ''};
  if (p.tur === 'tam') return 'pesin';
  if (p.tur === 'kismi') return 'kismi';
  return document.querySelector('input[name="ayarHesapTuru"]:checked')?.value === 'cift_donem' ? 'onodemeli' : 'esit';
}
function sekilSec(sekil) {
  const pesin = $('#ayarPesin');
  if (!pesin) return;
  pesin.checked = sekil === 'pesin' || sekil === 'kismi';
  if (pesin.checked) { const r = document.querySelector(`input[name="ayarPesinTuru"][value="${sekil === 'kismi' ? 'kismi' : 'tam'}"]`); if (r) r.checked = true; }
  const ht = document.querySelector(`input[name="ayarHesapTuru"][value="${sekil === 'onodemeli' ? 'cift_donem' : 'esit'}"]`);
  if (ht) ht.checked = true;
  if (sekil !== 'onodemeli') { const oo = $('#ayarOnOdeme'); if (oo && Number(oo.value) > 0) oo.value = 0; }
  window.hesapTuruSecenekVurgu?.();
  window.pesinAyarDegisti?.();
  sekilGoster();
  ozetGuncelle();
}
function sekilGoster() {
  const k = $('.ay-yeni');
  if (!k) return;
  const s = aktifSekil();
  k.querySelectorAll('[data-ay-sekil]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.aySekil === s)));
  k.querySelector('[data-ay-sekil-alan="onodemeli"]').hidden = s !== 'onodemeli';
  k.querySelector('[data-ay-sekil-alan="onodemeli-dugme"]').hidden = s !== 'onodemeli';
  k.querySelector('[data-ay-sekil-alan="pesin"]').hidden = !(s === 'pesin' || s === 'kismi');
  k.querySelector('[data-ay-sekil-alan="taksit"]').hidden = s === 'pesin';
}

// ── Özet paneli ──────────────────────────────────────────────
function ozetGuncelle() {
  const kutu = $('[data-ay-ozet]');
  if (!kutu || !ctx) return;
  let o;
  try { o = anlasmaOzeti(ctx.formAyari()); } catch { return; }
  kutu.innerHTML = `<h3>Anlaşmanın özeti</h3>
    <div style="font-size:12.5px;color:#6B7390;margin-top:-4px">${esc(o.turAdi || '')}</div>
    ${o.satirlar.map(s => `<div class="ay-ozet-satir${s.vurgu ? ' vurgu' : ''}"><span>${esc(s.etiket)}${s.alt ? `<small>${esc(s.alt)}</small>` : ''}</span><b>${esc(s.deger)}</b></div>`).join('')}
    ${o.hazir ? `<div class="ay-ozet-toplam"><span>Genel toplam</span><span>${tl(o.genelToplam)}</span></div>` : ''}
    ${o.notlar.map(n => `<p class="ay-ozet-not">${esc(n)}</p>`).join('')}
    <p class="ay-yardim" style="margin-top:4px">Bu bilgilerden ödemeler tablosu, sözleşme ve ödeme planı çıktısı ile fatura taslakları üretilir. Değişiklikler <b>Kaydet</b> deyince geçerli olur.</p>`;
}

// ── Ödemeler ─────────────────────────────────────────────────
async function faturalariYukle() {
  if (faturaYukleniyor || !ctx) return;
  faturaYukleniyor = true;
  const id = ctx.ogrenciId;
  try {
    const m = await import('./portal-entry.js?v=274');
    const d = await m.portalAidatFaturaDurumlari(id);
    if (ctx?.ogrenciId === id) { faturalar = d || {}; odemelerCiz(); }
  } catch (e) { console.warn('Fatura durumları okunamadı:', e?.message); }
  finally { faturaYukleniyor = false; }
}

function odemelerCiz() {
  const kok = $('[data-ay-panel="odemeler"]');
  if (!kok || !ctx) return;
  const veri = ctx.veri();
  if (!veri?.aidatAyarlari) {
    kok.innerHTML = '<p class="ay-uyari">Bu öğrencinin bu döneme ait ödeme planı yok. Önce <b>Ücret ve Plan</b>\'ı doldurup kaydedin.</p>';
    return;
  }
  const g = odemeGorunumu(veri, {faturalar});
  const kpi = (ad, v, renk = '') => `<div><small>${ad}</small><b${renk ? ` style="color:${renk}"` : ''}>${v}</b></div>`;
  const bar = g.bar;
  const toplamAgirlik = bar.aylar.reduce((s, a) => s + (a.hedef || 1), 0) + (bar.diger || 0);
  const barHtml = bar.bos ? '' : `<div class="ay-bar">
    <div class="ay-bar-ust"><b>${esc(bar.baslik)}</b><span style="color:#6B7390">Yalnız yönetim ekranında görünür</span></div>
    <div class="ay-bar-serit" role="img" aria-label="${esc(bar.aciklama)}">
      ${bar.diger > 0 ? `<div class="diger" style="flex:${bar.diger / toplamAgirlik * 100}"><span>Diğer</span><span>${sayi(bar.diger)}</span></div>` : ''}
      ${bar.aylar.map(a => `<div class="${a.durum === 'tam' ? 'tam' : ''}${a.gecikmis ? ' gecik' : ''}" style="flex:${(a.hedef || 1) / toplamAgirlik * 100}" title="${esc(a.kisa)}: ${sayi(a.odenen)} / ${sayi(a.hedef)}">${a.durum === 'kismi' ? `<i style="width:${Math.round(a.oran * 100)}%"></i>` : ''}<span>${esc(a.kisa)}${a.durum === 'tam' ? ' ✓' : ''}</span>${a.durum === 'kismi' ? `<span>${sayi(a.odenen)}</span>` : ''}</div>`).join('')}
    </div>
    <div class="ay-lejant">${bar.diger > 0 ? '<span style="--r:#5A6ACF">Diğer ücretlerden karşılanan</span>' : ''}<span style="--r:#15803D">Tamamen kapanan ay</span><span style="--r:#F0B429">Kısmen kapanan ay</span><span style="--r:#F1F2F7">Kalan ay</span></div>
    <p style="margin:0;font-size:13.5px;color:#4A5169">${esc(bar.aciklama)}</p>
  </div>`;
  const durumHucre = r => `<span class="ay-ton ${r.ton}">${esc(r.durumAd)}</span>`;
  const faturaHucre = r => {
    if (r.grup) return '—';
    if (r.fatura?.durum === 'kesildi') return `<span class="ay-ton iyi">✓ ${esc(r.fatura.no || 'Kesildi')}</span>`;
    if (r.fatura?.durum === 'istisna') return '<span class="ay-ton notr">Kesilmeyecek</span>';
    if (r.faturaKesilebilir) return `<button type="button" class="ay-ac" data-ay-fatura="${esc(r.id)}">${esc(r.fatura?.ad || 'Fatura bekliyor')} · Kes</button>`;
    return '—';
  };
  const satirHtml = (r, digerMi) => {
    const acik = acikSatirlarSet.has(r.id);
    const hareketVar = r.hareketler?.length > 0;
    const ana = `<tr>
      <td>${esc(r.ad)}${hareketVar ? ` <button type="button" class="ay-ac" data-ay-ac="${esc(r.id)}" aria-expanded="${acik}">${acik ? '▴' : '▾'} ${r.hareketler.length} hareket</button>` : ''}</td>
      <td class="say">${sayi(r.beklenen)}</td><td class="say">${sayi(r.odenen)}</td><td class="say">${sayi(r.kalan)}</td>
      <td>${durumHucre(r)}</td>
      ${digerMi ? '' : `<td>${faturaHucre(r)}</td>`}
      <td style="text-align:right">${r.kalan > 0 && !r.grup ? `<button type="button" class="ay-dugme kucuk" data-ay-tahsil="${esc(r.id)}"${kirli ? ' disabled' : ''}>Tahsil et</button>` : ''}</td>
    </tr>`;
    const alt = acik && hareketVar ? r.hareketler.map(h => `<tr class="ay-hareket"><td colspan="${digerMi ? 6 : 7}">${esc(trTarih(h.tarih))} · <b>${h.tutar < 0 ? '−' : ''}${sayi(Math.abs(h.tutar))} TL</b> · ${esc(TAHSILAT_YONTEMLERI[h.yontem] || h.yontem || '')}${h.ters ? ' · geri alma' : ''}${h.grup ? ' · toplu ödemenin parçası' : ''}${h.not ? ` · ${esc(h.not)}` : ''}</td></tr>`).join('') : '';
    return ana + alt;
  };
  kok.innerHTML = `
    ${kirli ? '<p class="ay-uyari"><b>Ücret ve Plan\'da kaydedilmemiş değişiklik var.</b> Ödemeler kayıtlı plana göre gösteriliyor; tahsilat girmeden önce planı kaydedin.</p>' : ''}
    ${g.uyarilar.length ? `<p class="ay-uyari">${g.uyarilar.map(esc).join('<br>')}</p>` : ''}
    <div class="ay-kpi">
      ${kpi('TOPLAM', tl(g.kpi.toplam))}${kpi('ÖDENEN', tl(g.kpi.odenen), '#15803D')}${kpi('KALAN', tl(g.kpi.kalan))}
      ${kpi('GECİKEN', `${g.kpi.gecikenAy} kalem`, g.kpi.gecikenAy ? '#C2373C' : '')}${`<div><small>FATURA BEKLEYEN</small><b>${faturaYukleniyor && !Object.keys(faturalar).length ? '…' : g.kpi.faturaBekleyen}</b></div>`}
    </div>
    ${barHtml}
    <div class="ay-tablo">
      <div class="ay-tablo-ust"><h3>Eğitim ücreti</h3><button type="button" class="ay-dugme ana" data-ay-tahsil=""${kirli ? ' disabled' : ''}>+ Tahsilat gir</button></div>
      <div class="ay-tablo-kap"><table>
        <thead><tr><th>Kalem</th><th class="say">Beklenen</th><th class="say">Ödenen</th><th class="say">Kalan</th><th>Durum</th><th>Fatura</th><th><span style="position:absolute;left:-9999px">İşlem</span></th></tr></thead>
        <tbody>${g.egitim.map(r => satirHtml(r, false)).join('')}</tbody>
        <tfoot><tr><td>Toplam</td><td class="say">${sayi(g.egitimToplam.beklenen)}</td><td class="say">${sayi(g.egitimToplam.odenen)}</td><td class="say">${sayi(g.egitimToplam.kalan)}</td><td colspan="3"></td></tr></tfoot>
      </table></div>
    </div>
    ${g.diger.length ? `<div class="ay-tablo">
      <div class="ay-tablo-ust"><h3>Diğer ödemeler</h3></div>
      <div class="ay-tablo-kap"><table>
        <thead><tr><th>Kalem</th><th class="say">Beklenen</th><th class="say">Ödenen</th><th class="say">Kalan</th><th>Durum</th><th><span style="position:absolute;left:-9999px">İşlem</span></th></tr></thead>
        <tbody>${g.diger.map(r => satirHtml(r, true)).join('')}</tbody>
      </table></div>
    </div>` : ''}
    <p class="ay-yardim">Diğer ödemelerin faturaları yönetimce ayrıca kesilir. Bir tahsilatı geri almak için Muhasebe › Ödemeler ekranını kullanın.</p>`;
}

// ── Tahsilat gir penceresi ───────────────────────────────────
function tahsilatPenceresi(kalemId = '') {
  if (!ctx) return;
  if (kirli) { window.showToast?.('Önce Ücret ve Plan\'daki değişiklikleri kaydedin.', 'error'); return; }
  const veri = ctx.veri(), plan = odemePlani(veri);
  const acik = acikSatirlar(plan);
  if (!acik.length) { window.showToast?.('Bu öğrencinin ödenecek kalemi kalmamış.', 'info'); return; }
  const digerAcik = acik.filter(r => digerKalemiMi(r.id));
  const mod0 = kalemId ? 'tek' : 'toplu';
  const d = document.createElement('dialog');
  d.className = 'ay-dlg';
  d.setAttribute('aria-labelledby', 'ayDlgBaslik');
  d.innerHTML = `<form method="dialog" novalidate>
    <div><h2 id="ayDlgBaslik">Tahsilat gir</h2><p class="alt">${esc(ctx.ogrenciAdi)} · ${esc(ctx.donem)}</p></div>
    <div class="ay-seg" role="group" aria-label="Ödeme türü">
      <button type="button" data-mod="tek" aria-pressed="${mod0 === 'tek'}">Tek kalem</button>
      <button type="button" data-mod="toplu" aria-pressed="${mod0 === 'toplu'}">Peşin / toplu ödeme</button>
    </div>
    <label class="f" data-alan="tek">Kalem<select name="kalem">${acik.map(r => `<option value="${esc(r.id)}"${r.id === kalemId ? ' selected' : ''}>${esc(r.ad)} · kalan ${sayi(r.kalan)} TL</option>`).join('')}</select></label>
    ${digerAcik.length ? `<div data-alan="toplu" style="display:flex;flex-direction:column;gap:6px"><span style="font-size:13px;font-weight:600;color:#4A5169">Bu ödemeden karşılanan diğer ücretler</span><div class="kalemler">${digerAcik.map(r => `<label><span><input type="checkbox" name="diger" value="${esc(r.id)}"> ${esc(r.ad)}</span><b>${sayi(r.kalan)} TL</b></label>`).join('')}</div></div>` : ''}
    <div class="iki">
      <label class="f">Tutar (TL)<input name="tutar" inputmode="decimal" autocomplete="off" required></label>
      <label class="f">Tarih<input name="tarih" type="date" max="${bugun()}" value="${bugun()}" required></label>
    </div>
    <div class="iki">
      <label class="f">Yöntem<select name="yontem">${Object.entries(TAHSILAT_YONTEMLERI).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select></label>
      <label class="f">Not (isteğe bağlı)<input name="not" maxlength="500" placeholder="Ör. dekont no"></label>
    </div>
    <div class="onizleme" aria-live="polite" data-onizleme></div>
    <p class="hata" data-hata role="alert"></p>
    <div class="alt-dugmeler"><button type="button" class="ay-dugme" data-kapat>Vazgeç</button><button type="submit" class="ay-dugme ana" data-kaydet>Tahsilatı kaydet</button></div>
  </form>`;
  document.body.append(d);
  const f = $('form', d);
  let mod = mod0, dagilim = [];
  const tutarEl = f.elements.tutar, kalemEl = f.elements.kalem;
  const kalemSatiri = () => acik.find(r => r.id === kalemEl.value);
  if (mod === 'tek') tutarEl.value = sayi(kalemSatiri()?.kalan || 0);
  const guncelle = () => {
    d.querySelectorAll('[data-mod]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mod === mod)));
    d.querySelectorAll('[data-alan="tek"]').forEach(e => { e.hidden = mod !== 'tek'; });
    d.querySelectorAll('[data-alan="toplu"]').forEach(e => { e.hidden = mod !== 'toplu'; });
    const on = $('[data-onizleme]', d), hata = $('[data-hata]', d);
    hata.textContent = '';
    const t = tlCoz(tutarEl.value);
    if (!(t > 0)) { on.innerHTML = 'Tutarı girin; ödemenin hangi kalemlere düşeceği burada görünür.'; dagilim = []; return; }
    try {
      dagilim = tahsilatDagit(plan, {mod, tutarKurus: kurus(t), kalemId: kalemEl.value, digerSecili: [...f.querySelectorAll('input[name="diger"]:checked')].map(c => c.value)});
      const oz = dagilimOzeti(plan, dagilim);
      const parcalar = dagilim.length > 1 ? `<ul>${dagilim.map(x => `<li>${esc(x.ad)}: <b>${sayi(x.tutarKurus / 100)} TL</b></li>`).join('')}</ul>` : '';
      let metin = `<b>${sayi(t)} TL</b>`;
      if (oz.diger > 0) metin += ` → ${sayi(oz.diger)} diğer ücretler + ${sayi(oz.egitim)} eğitim.`;
      else metin += ` → ${dagilim.length === 1 ? esc(dagilim[0].ad) : 'eğitim'}.`;
      if (oz.tam.length) metin += ` Tamamen kapanan: ${esc(oz.tam.join(', '))}.`;
      if (oz.kismi.length) metin += ` Kısmen: ${esc(oz.kismi.map(k => `${k.ad} (${sayi(k.kalan)} kalır)`).join(', '))}.`;
      if (dagilim.length > 1) metin += ` Kaydedince ${dagilim.length} ayrı tahsilat kaydı oluşur; eğitim faturası yalnız eğitim payından kesilir.`;
      on.innerHTML = metin + parcalar;
    } catch (e) { dagilim = []; on.textContent = ''; hata.textContent = e.message; }
  };
  d.addEventListener('click', e => {
    const m = e.target.closest('[data-mod]')?.dataset.mod;
    if (m) { mod = m; if (m === 'tek' && !tutarEl.value) tutarEl.value = sayi(kalemSatiri()?.kalan || 0); guncelle(); }
    if (e.target.closest('[data-kapat]')) d.close();
  });
  kalemEl.addEventListener('change', () => { tutarEl.value = sayi(kalemSatiri()?.kalan || 0); guncelle(); });
  f.addEventListener('input', guncelle);
  f.addEventListener('submit', async e => {
    e.preventDefault();
    guncelle();
    const hata = $('[data-hata]', d), dugme = $('[data-kaydet]', d);
    if (!dagilim.length) { if (!hata.textContent) hata.textContent = 'Tutarı kontrol edin.'; return; }
    const tarih = f.elements.tarih.value;
    if (!tarih || tarih > bugun()) { hata.textContent = 'Tarih bugünden ileri olamaz.'; return; }
    const imzalar = Object.fromEntries(dagilim.map(x => [x.kalemId, planSatiriImzasi(plan.satirlar.find(r => r.id === x.kalemId))]));
    dugme.disabled = true; dugme.textContent = 'Kaydediliyor…';
    try {
      const p = window.PortalAPI;
      await topluTahsilatKaydet({fb: p.fb, db: p.db, email: p.state?.currentUser?.email || ''}, {
        ogrenciId: ctx.ogrenciId, donem: ctx.donem, dagilim, tarih, yontem: f.elements.yontem.value, not: f.elements.not.value, imzalar
      });
      d.close();
      window.showToast?.(dagilim.length > 1 ? `Tahsilat kaydedildi: ${dagilim.length} kalem.` : 'Tahsilat kaydedildi.', 'success');
      await ctx.yenile();
      faturalar = {}; odemelerCiz(); faturalariYukle();
    } catch (err) {
      hata.textContent = err?.code === 'permission-denied' ? 'Bu işlem için yetkiniz yok.' : (err?.message || 'Tahsilat kaydedilemedi.');
      dugme.disabled = false; dugme.textContent = 'Tahsilatı kaydet';
    }
  });
  d.addEventListener('close', () => d.remove());
  guncelle();
  d.showModal();
  (mod === 'tek' ? tutarEl : (f.querySelector('input[name="diger"]') || tutarEl)).focus();
}

function tikla(e) {
  const sekme = e.target.closest('[data-ay-sekme]')?.dataset.aySekme;
  if (sekme) { sekmeAc(sekme); return; }
  const sekil = e.target.closest('[data-ay-sekil]')?.dataset.aySekil;
  if (sekil) { kirli = true; sekilSec(sekil); return; }
  if (e.target.closest('[data-ay-otomatik]')) { kirli = true; window.aidatOtomatikDoldur?.(); ozetGuncelle(); return; }
  if (e.target.closest('[data-ay-eski]')) { ctx?.eskiyeDon(); return; }
  const acDugme = e.target.closest('[data-ay-ac]');
  if (acDugme) { const ac = acDugme.dataset.ayAc; acikSatirlarSet.has(ac) ? acikSatirlarSet.delete(ac) : acikSatirlarSet.add(ac); odemelerCiz(); return; }
  const tahsil = e.target.closest('[data-ay-tahsil]');
  if (tahsil && !tahsil.disabled) { tahsilatPenceresi(tahsil.dataset.ayTahsil || ''); return; }
  const fat = e.target.closest('[data-ay-fatura]')?.dataset.ayFatura;
  if (fat) {
    import('./portal-entry.js?v=274').then(m => m.portalFaturaKes({ogrenciId: ctx.ogrenciId, kalemId: fat, onSaved: mesaj => { window.showToast?.(mesaj, 'success'); faturalariYukle(); }}))
      .catch(err => window.showToast?.('Fatura penceresi açılamadı: ' + err.message, 'error'));
  }
}

function sekmeAc(ad) {
  const k = $('.ay-yeni');
  if (!k) return;
  k.querySelectorAll('[data-ay-sekme]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.aySekme === ad)));
  k.querySelectorAll('[data-ay-panel]').forEach(p => { p.hidden = p.dataset.ayPanel !== ad; });
  if (ad === 'odemeler') { odemelerCiz(); if (!Object.keys(faturalar).length) faturalariYukle(); }
}

// index.html: modal her açıldığında (aidat verisi forma yüklendikten sonra)
export function aidatYeniAc(yeniCtx) {
  const degisti = ctx?.ogrenciId !== yeniCtx.ogrenciId;
  ctx = yeniCtx;
  kur();
  if (!kurulu) return;
  if (degisti) { faturalar = {}; acikSatirlarSet = new Set(); }
  kirli = false;
  const deneme = $('[data-ay-deneme]');
  deneme.hidden = false;
  deneme.firstChild.textContent = ctx.denemeModu ? 'Yeni aidat ekranı deneme aşamasında; şu an yalnız sizin hesabınızda açık. '
    : `Yeni aidat ekranı. Sorun yaşarsanız eski görünüm ${ctx.eskiSon || ''} kullanılabilir. `;
  sekmeAc('plan');
  sekilGoster();
  ozetGuncelle();
}
// Kayıt/tahsilat sonrası (index.html aidatKaydiYenilendi çağırır)
export function aidatYeniYenile() {
  if (!kurulu || !ctx) return;
  ozetGuncelle();
  if (!$('[data-ay-panel="odemeler"]').hidden) odemelerCiz();
}

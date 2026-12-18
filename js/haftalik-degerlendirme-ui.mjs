// ══════════════════════════════════════════════════════════════
// "ZEKY ile haftayı değerlendirelim" — ORTAK GÖRÜNÜM (ZEKY + Portal)
// Portal kopyası: ZEKY'deki www/js/haftalik-degerlendirme-ui.mjs ile aynı (yalnız içe aktarma sürüm ekiyle).
// --------------------------------------------------------------
// Giriş → soru soru akış (ZEKY soruyor, veli dokunarak yanıtlıyor) → teşekkür.
// Kaydı çağıran taraf yapar (ayar.kaydet). Portal'da js/haftalik-degerlendirme-ui.mjs
// olarak AYNI dosya durur; değişiklik iki depoda birlikte yapılır.
// ══════════════════════════════════════════════════════════════

import { AD, metinDoldur, cokluDegistir, yanitVarMi, eksikZorunlu, haftaSorulari, sureYazi, AYLIK_BOLUM } from './haftalik-degerlendirme-core.mjs?v=1';

const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ikon = (ad, b = 20) => `<i data-lucide="${ad}" style="width:${b}px;height:${b}px"></i>`;
const ikonCiz = () => { try { (window.lucideYenile || (() => window.lucide?.createIcons?.()))(); } catch (_) {} };
const azHareket = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (_) { return false; } };

// 5 kademeli yüzler (emoji yerine: her cihazda aynı görünür)
const YUZ_RENK = ['#E5484D', '#F08C3A', '#E9B949', '#6DB37D', '#2F7A4A'];
const YUZ_AGIZ = ['M15 31c3-4 15-4 18 0', 'M16 30c3-2 13-2 16 0', 'M16 29h16', 'M16 27c3 3 13 3 16 0', 'M14 26c3 7 17 7 20 0'];
export function yuzSvg(seviye, boyut = 44) {
  const i = Math.max(0, Math.min(4, Number(seviye) - 1));
  const r = YUZ_RENK[i];
  const dolu = i === 4 ? `<path d="M14 26c3 7 17 7 20 0z" fill="#fff" stroke="none"/>` : '';
  return `<svg viewBox="0 0 48 48" width="${boyut}" height="${boyut}" aria-hidden="true">
    <circle cx="24" cy="24" r="21" fill="${r}" opacity=".16"/><circle cx="24" cy="24" r="21" fill="none" stroke="${r}" stroke-width="2.5"/>
    <circle cx="17.5" cy="19.5" r="2.6" fill="${r}"/><circle cx="30.5" cy="19.5" r="2.6" fill="${r}"/>
    ${dolu}<path d="${YUZ_AGIZ[i]}" fill="none" stroke="${r}" stroke-width="2.8" stroke-linecap="round"/></svg>`;
}

const YAPRAK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19C5 10 11 4 20 4c0 9-6 15-15 15z" fill="currentColor"/><path d="M5 19l9-9" stroke="#fff" stroke-width="1.4" stroke-linecap="round" fill="none" opacity=".6"/></svg>';

function stilEkle() {
  if (document.getElementById('hdStil')) return;
  const st = document.createElement('style');
  st.id = 'hdStil';
  st.textContent = `
.hd { --hd-yesil:#1E4A33; --hd-yesil2:#2F6B45; --hd-acik:#E8F1EA; --hd-zemin:#F4F7F1; --hd-murekkep:#17261D; --hd-soluk:#66756B; --hd-cizgi:#DDE5D8; --hd-mimoza:#F4C430;
  position:relative; display:flex; flex-direction:column; min-height:100%; color:var(--hd-murekkep); font-family:'DM Sans',system-ui,sans-serif; }
.hd *, .hd *::before, .hd *::after { box-sizing:border-box; }
.hd h1, .hd h2, .hd .hd-baslik-font { font-family:'Quicksand','DM Sans',sans-serif; }
.hd-govde { flex:1; display:flex; flex-direction:column; padding:8px 22px 18px; }
.hd-alt { position:sticky; bottom:0; display:flex; gap:10px; padding:12px 22px calc(14px + env(safe-area-inset-bottom)); background:linear-gradient(to top, var(--hd-zemin) 70%, transparent); }
.hd-dugme { flex:1; min-height:54px; display:inline-flex; align-items:center; justify-content:center; gap:9px; border:0; border-radius:17px; background:var(--hd-yesil); color:#fff;
  font:700 16px/1.1 'Quicksand','DM Sans',sans-serif; cursor:pointer; box-shadow:0 6px 0 #15361F; transition:transform .12s, box-shadow .12s, opacity .2s; }
.hd-dugme:active { transform:translateY(3px); box-shadow:0 3px 0 #15361F; }
.hd-dugme:disabled { opacity:.4; cursor:not-allowed; transform:none; box-shadow:0 6px 0 #15361F; }
.hd-dugme.hd-ikincil { flex:0 0 auto; min-width:54px; padding:0 16px; background:#fff; color:var(--hd-yesil); box-shadow:0 0 0 1.5px var(--hd-cizgi) inset; }
.hd-dugme:focus-visible, .hd-secenek:focus-visible, .hd-yuz:focus-visible, .hd-kapat:focus-visible { outline:3px solid var(--hd-mimoza); outline-offset:2px; }
.hd-kapat { position:absolute; top:12px; right:12px; z-index:3; width:42px; height:42px; border-radius:50%; border:0; background:rgba(255,255,255,.9); color:var(--hd-murekkep); display:grid; place-items:center; cursor:pointer; box-shadow:0 4px 12px rgba(23,38,29,.12); }

/* Giriş ve bilgi ekranları */
.hd-sahne { position:relative; display:flex; flex-direction:column; align-items:center; text-align:center; padding-top:6px; }
.hd-sahne::before { content:""; position:absolute; top:20px; left:50%; width:230px; height:230px; transform:translateX(-50%); border-radius:50%;
  background:radial-gradient(circle, #FFF3C4 0 45%, rgba(255,243,196,0) 70%); z-index:0; }
.hd-sahne > * { position:relative; z-index:1; }
.hd-zeky { position:relative; z-index:1; height:230px; width:auto; animation:hd-suzul 3.6s ease-in-out infinite; filter:drop-shadow(0 10px 14px rgba(23,38,29,.15)); }
.hd-zeky-kucuk { height:170px; }
@keyframes hd-suzul { 0%,100% { transform:translateY(0) rotate(-1deg); } 50% { transform:translateY(-8px) rotate(1deg); } }
.hd-cocuk { display:inline-flex; align-items:center; gap:8px; margin:14px 0 6px; padding:5px 12px 5px 5px; border-radius:999px; background:#fff; box-shadow:0 0 0 1px var(--hd-cizgi) inset; font-size:13.5px; font-weight:700; }
.hd-cocuk b { width:26px; height:26px; border-radius:50%; display:grid; place-items:center; background:var(--hd-yesil); color:#fff; font-size:12px; }
.hd-sahne h1 { margin:6px 0 0; font-size:26px; line-height:1.2; font-weight:700; color:var(--hd-yesil); letter-spacing:-.01em; }
.hd-sahne h1 span { color:var(--hd-murekkep); }
.hd-sahne p.hd-aciklama { margin:10px auto 0; max-width:380px; font-size:15px; line-height:1.55; color:#3E4B42; }
.hd-meta { display:flex; justify-content:center; flex-wrap:wrap; gap:8px; margin-top:16px; }
.hd-meta span { display:inline-flex; align-items:center; gap:6px; padding:7px 12px; border-radius:999px; background:var(--hd-acik); color:var(--hd-yesil2); font-size:13px; font-weight:700; }
.hd-gizlilik { display:flex; gap:8px; align-items:flex-start; margin:18px auto 0; max-width:400px; font-size:12.5px; line-height:1.5; color:var(--hd-soluk); text-align:left; }
.hd-gizlilik svg { flex-shrink:0; margin-top:1px; }

/* Soru ekranı */
.hd-ilerleme { display:flex; gap:5px; padding:16px 64px 0 22px; }
.hd-ilerleme i { flex:1; height:6px; border-radius:6px; background:var(--hd-cizgi); overflow:hidden; position:relative; }
.hd-ilerleme i::after { content:""; position:absolute; inset:0; width:0; background:var(--hd-yesil2); border-radius:inherit; transition:width .35s ease; }
.hd-ilerleme i.hd-tamam::after { width:100%; }
.hd-ilerleme i.hd-simdi::after { width:50%; background:var(--hd-mimoza); }
.hd-sayac { margin:12px 0 0; font-size:12.5px; font-weight:700; color:var(--hd-soluk); }
.hd-bolum { display:inline-flex; align-self:flex-start; width:fit-content; align-items:center; gap:6px; margin:10px 0 -2px; padding:5px 11px; border-radius:999px; background:#FFF1C9; color:#7A5300; font-size:12.5px; font-weight:700; }
.hd-meta .hd-meta-bolum { background:#FFF1C9; color:#7A5300; }
.hd-soru-bas { display:flex; align-items:flex-end; gap:10px; margin:8px 0 18px; }
.hd-zeky-yuz { width:58px; height:58px; flex-shrink:0; border-radius:50%; overflow:hidden; background:#FFF3C4; box-shadow:0 0 0 3px #fff, 0 4px 10px rgba(23,38,29,.12); }
.hd-zeky-yuz img { width:100%; height:auto; transform:scale(1.55) translateY(14%); }
.hd-balon:focus { outline:none; }
.hd-balon { position:relative; flex:1; padding:14px 16px; border-radius:20px 20px 20px 6px; background:#fff; box-shadow:0 2px 0 var(--hd-cizgi), 0 8px 20px rgba(23,38,29,.06);
  font:700 19px/1.35 'Quicksand','DM Sans',sans-serif; color:var(--hd-murekkep); animation:hd-balon .35s cubic-bezier(.2,.9,.3,1.2) both; }
.hd-ipucu { display:block; margin-top:6px; font:500 13px/1.4 'DM Sans',sans-serif; color:var(--hd-soluk); }
@keyframes hd-balon { from { opacity:0; transform:translateY(8px) scale(.97); } to { opacity:1; transform:none; } }
.hd-cevap { animation:hd-gir .4s .08s ease both; }
@keyframes hd-gir { from { opacity:0; transform:translateX(16px); } to { opacity:1; transform:none; } }
.hd-geri-anim .hd-cevap { animation-name:hd-gir-geri; }
@keyframes hd-gir-geri { from { opacity:0; transform:translateX(-16px); } to { opacity:1; transform:none; } }

.hd-yuzler { display:grid; grid-template-columns:repeat(5, minmax(0,1fr)); gap:8px; }
.hd-yuz { display:flex; flex-direction:column; align-items:center; gap:7px; padding:12px 2px 10px; border:2px solid transparent; border-radius:18px; background:#fff;
  font:inherit; cursor:pointer; box-shadow:0 1px 0 var(--hd-cizgi); transition:transform .15s, border-color .15s, background .15s; }
.hd-yuz svg { transition:transform .25s cubic-bezier(.2,.9,.3,1.4); }
.hd-yuz span { font-size:12px; font-weight:700; color:var(--hd-soluk); line-height:1.2; }
.hd-yuz:hover svg { transform:scale(1.08); }
.hd-yuz.hd-secili { border-color:var(--hd-renk); background:color-mix(in srgb, var(--hd-renk) 10%, #fff); }
.hd-yuz.hd-secili svg { transform:scale(1.18) rotate(-6deg); }
.hd-yuz.hd-secili span { color:var(--hd-murekkep); }
.hd-yuz .hd-emoji { font-size:30px; line-height:1; }

.hd-secenekler { display:flex; flex-direction:column; gap:9px; }
.hd-basamak { display:grid; grid-template-columns:repeat(var(--n,5), minmax(0,1fr)); gap:6px; }
.hd-secenek { position:relative; display:flex; align-items:center; gap:12px; width:100%; min-height:56px; padding:12px 14px; border:2px solid transparent; border-radius:16px;
  background:#fff; font:600 15px/1.3 'DM Sans',sans-serif; color:var(--hd-murekkep); text-align:left; cursor:pointer; box-shadow:0 1px 0 var(--hd-cizgi);
  transition:transform .12s, border-color .15s, background .15s; }
.hd-secenek:active, .hd-yuz:active { transform:scale(.97); }
.hd-secenek .hd-sik { width:38px; height:38px; flex-shrink:0; display:grid; place-items:center; border-radius:12px; background:var(--hd-acik); color:var(--hd-yesil2); }
.hd-secenek .hd-isaret { margin-left:auto; width:24px; height:24px; flex-shrink:0; border-radius:8px; border:2px solid var(--hd-cizgi); display:grid; place-items:center; color:transparent; transition:all .2s; }
.hd-secenek.hd-secili { border-color:var(--hd-yesil2); background:#F1F8F2; }
.hd-secenek.hd-secili .hd-isaret { background:var(--hd-yesil2); border-color:var(--hd-yesil2); color:#fff; animation:hd-pop .3s ease; }
.hd-secenek.hd-secili .hd-sik { background:var(--hd-yesil2); color:#fff; }
.hd-basamak .hd-secenek { flex-direction:column; justify-content:flex-end; gap:7px; min-height:84px; padding:10px 2px; text-align:center; font-size:12px; font-weight:700; white-space:nowrap; letter-spacing:-.1px; }
.hd-basamak .hd-secenek .hd-cubuk { display:block; width:100%; max-width:34px; height:calc(8px + var(--i) * 6px); border-radius:6px; background:var(--hd-cizgi); transition:background .2s; }
.hd-basamak .hd-secenek.hd-secili .hd-cubuk { background:var(--hd-yesil2); }
@keyframes hd-pop { 0% { transform:scale(.6); } 60% { transform:scale(1.15); } 100% { transform:scale(1); } }
.hd-cevap textarea { width:100%; min-height:130px; padding:14px 15px; border:2px solid var(--hd-cizgi); border-radius:18px; background:#fff; color:var(--hd-murekkep);
  font:16px/1.55 'DM Sans',sans-serif; resize:vertical; }
.hd-cevap textarea:focus { outline:none; border-color:var(--hd-yesil2); }
.hd-sinir { margin-top:6px; text-align:right; font-size:12px; color:var(--hd-soluk); }
.hd-olcek-deger { text-align:center; font:700 40px/1 'Quicksand',sans-serif; color:var(--hd-yesil2); margin-bottom:12px; }
.hd-cevap input[type=range] { width:100%; accent-color:var(--hd-yesil2); }
.hd-olcek-etiket { display:flex; justify-content:space-between; font-size:12.5px; color:var(--hd-soluk); }

/* Teşekkür */
.hd-yapraklar { position:absolute; inset:0; overflow:hidden; pointer-events:none; z-index:2; }
.hd-yapraklar span { position:absolute; top:-30px; left:var(--x); width:var(--b,18px); color:var(--r); animation:hd-dus var(--s,2.8s) var(--g,0s) ease-in forwards; opacity:0; }
@keyframes hd-dus { 0% { opacity:0; transform:translateY(0) rotate(0); } 10% { opacity:1; } 100% { opacity:0; transform:translateY(520px) rotate(var(--d,260deg)); } }
.hd-rozet { display:inline-flex; align-items:center; gap:7px; margin-top:16px; padding:9px 14px; border-radius:14px; background:#FFF6D6; color:#7A5A06; font-size:13.5px; font-weight:700; }
.hd-hata { margin:10px 0 0; padding:11px 13px; border-radius:14px; background:#FDECEA; color:#8F2D26; font-size:13.5px; }
.hd-onizleme-bant { margin:10px 22px 0; padding:8px 12px; border-radius:12px; background:#EEF3F8; color:#2E4A66; font-size:12.5px; font-weight:600; text-align:center; }
.hd-donen { width:18px; height:18px; border:2.5px solid rgba(255,255,255,.5); border-top-color:#fff; border-radius:50%; animation:hd-don .8s linear infinite; }
@keyframes hd-don { to { transform:rotate(360deg); } }
@media (max-width:380px) { .hd-balon { font-size:17px; } .hd-yuz span { font-size:11px; } .hd-zeky { height:200px; } .hd-govde { padding:8px 16px 16px; } .hd-alt { padding-left:16px; padding-right:16px; } }
@media (prefers-reduced-motion: reduce) { .hd *, .hd *::before, .hd *::after { animation:none !important; transition:none !important; } }
`;
  document.head.appendChild(st);
}

// ayar: { sablon, cocuk, durum: 'acik'|'kapali'|'yanitlandi'|'pasif'|'cocuksuz', acilisYazi,
//         zeky (görsel adresi), kaydet: async (yanitlar) => {}, bitti: () => {}, bittiYazi,
//         kapat: () => {} (varsa sağ üstte X), onizleme: true → gönderilmez }
export function formuCiz(kap, ayar) {
  stilEkle();
  const S = { adim: -1, yanitlar: {}, mesgul: false, hata: '', geri: false };
  const sablon = ayar.sablon || { sorular: [] };
  // ayar.hafta: o haftanın sorusu; ayın son haftasında aylık bölüm eklenir (önizlemede hepsi görünür)
  const sorular = haftaSorulari(sablon, ayar.hafta, { tumu: !!ayar.onizleme }).filter(s => s && s.id && SORU_TIPLERI_DESTEK.has(s.tip));
  const aylikVar = sorular.some(s => s.siklik === 'aylik');
  const cocukAd = ayar.cocuk ? (ayar.cocuk.ogrenciAdSoyad || ayar.cocuk.adSoyad || '') : '';
  let ileriZamani = 0;

  kap.classList.add('hd');
  kap.setAttribute('aria-live', 'polite');

  const kapatHtml = () => ayar.kapat ? `<button type="button" class="hd-kapat" data-hd-kapat aria-label="Kapat">${ikon('x', 20)}</button>` : '';
  const zekyImg = (sinif = '') => `<img class="hd-zeky ${sinif}" src="${esc(ayar.zeky)}" alt="" decoding="async">`;

  function bilgiEkrani({ baslik, metin, rozet, yapraklar }) {
    kap.innerHTML = `${kapatHtml()}${yapraklar ? yaprakHtml() : ''}
      <div class="hd-govde"><div class="hd-sahne">${zekyImg('hd-zeky-kucuk')}
        <h1>${baslik}</h1><p class="hd-aciklama">${metin}</p>${rozet ? `<span class="hd-rozet">${ikon('calendar-clock', 17)}${rozet}</span>` : ''}</div></div>
      <div class="hd-alt"><button type="button" class="hd-dugme" data-hd-bitti>${esc(ayar.bittiYazi || 'Tamam')}</button></div>`;
    bagla();
  }

  function yaprakHtml() {
    const renk = ['#2F7A4A', '#7CB97C', '#F4C430', '#E08A1E', '#4A7C59', '#9DBFA8'];
    return `<div class="hd-yapraklar" aria-hidden="true">${Array.from({ length: 14 }, (_, i) =>
      `<span style="--x:${(i * 7.3 + 4) % 96}%;--r:${renk[i % renk.length]};--g:${(i % 7) * 0.18}s;--s:${2.4 + (i % 4) * 0.35}s;--b:${14 + (i % 3) * 6}px;--d:${(i % 2 ? -1 : 1) * (180 + i * 15)}deg">${YAPRAK}</span>`).join('')}</div>`;
  }

  function giris() {
    const ad = cocukAd.trim();
    kap.innerHTML = `${kapatHtml()}
      ${ayar.onizleme ? `<div class="hd-onizleme-bant">Önizleme · yanıtlar gönderilmez</div>` : ''}
      <div class="hd-govde"><div class="hd-sahne">${zekyImg()}
        ${ad ? `<span class="hd-cocuk"><b>${esc((ad[0] || '?').toLocaleUpperCase('tr'))}</b>${esc(ad.split(/\s+/)[0])}${ayar.cocuk?.sinif ? ` · ${esc(ayar.cocuk.sinif)}` : ''}</span>` : ''}
        <h1>${esc(sablon.baslik || AD)}</h1>
        <p class="hd-aciklama">${esc(sablon.aciklama || '')}</p>
        <div class="hd-meta"><span>${ikon('list-checks', 16)}${sorular.length} soru</span><span>${ikon('timer', 16)}${sureYazi(sorular.length)}</span>${aylikVar ? `<span class="hd-meta-bolum">${ikon('heart-handshake', 16)}Bu hafta öğretmen bölümü de var</span>` : ''}</div>
        ${sablon.gizlilikNotu ? `<p class="hd-gizlilik">${ikon('lock', 15)}<span>${esc(sablon.gizlilikNotu)}</span></p>` : ''}
      </div></div>
      <div class="hd-alt"><button type="button" class="hd-dugme" data-hd-basla>Başlayalım ${ikon('arrow-right', 19)}</button></div>`;
    bagla();
    kap.querySelector('[data-hd-basla]')?.focus({ preventScroll: true });
  }

  function cevapHtml(s) {
    const y = S.yanitlar[s.id];
    if (s.tip === 'emoji') {
      const yuzler = (s.secenekler || []).length === 5;
      return `<div class="hd-yuzler" role="radiogroup" aria-label="${esc(metinDoldur(s.metin, cocukAd))}">${(s.secenekler || []).map((o, i) => {
        const secili = String(y) === String(o.deger);
        return `<button type="button" role="radio" aria-checked="${secili}" class="hd-yuz${secili ? ' hd-secili' : ''}" data-hd-tek="${esc(o.deger)}" style="--hd-renk:${YUZ_RENK[Math.min(4, i)]}">
          ${yuzler ? yuzSvg(i + 1) : `<span class="hd-emoji">${esc(o.emoji || '')}</span>`}<span>${esc(o.etiket || '')}</span></button>`; }).join('')}</div>`;
    }
    if (s.tip === 'secim') {
      const kisa = (s.secenekler || []).length <= 5 && (s.secenekler || []).every(o => String(o.etiket || '').length <= 8 && !o.ikon);
      return `<div class="${kisa ? 'hd-basamak' : 'hd-secenekler'}" role="radiogroup" style="--n:${(s.secenekler || []).length}">${(s.secenekler || []).map((o, i) => {
        const secili = String(y) === String(o.deger);
        return kisa
          ? `<button type="button" role="radio" aria-checked="${secili}" class="hd-secenek${secili ? ' hd-secili' : ''}" data-hd-tek="${esc(o.deger)}"><span class="hd-cubuk" style="--i:${i}"></span>${esc(o.etiket || '')}</button>`
          : `<button type="button" role="radio" aria-checked="${secili}" class="hd-secenek${secili ? ' hd-secili' : ''}" data-hd-tek="${esc(o.deger)}">${o.ikon ? `<span class="hd-sik">${ikon(o.ikon, 19)}</span>` : ''}<span>${esc(o.etiket || '')}</span><span class="hd-isaret">${ikon('check', 15)}</span></button>`;
      }).join('')}</div>`;
    }
    if (s.tip === 'coklu') {
      const l = Array.isArray(y) ? y : [];
      return `<div class="hd-secenekler" role="group">${(s.secenekler || []).map(o => {
        const secili = l.includes(String(o.deger));
        return `<button type="button" role="checkbox" aria-checked="${secili}" class="hd-secenek${secili ? ' hd-secili' : ''}" data-hd-coklu="${esc(o.deger)}">${o.ikon ? `<span class="hd-sik">${ikon(o.ikon, 19)}</span>` : ''}<span>${esc(o.etiket || '')}</span><span class="hd-isaret">${ikon('check', 15)}</span></button>`;
      }).join('')}</div>`;
    }
    if (s.tip === 'olcek') {
      const min = Number(s.min) || 0, max = Number(s.max) || 10;
      const d = y != null ? y : (s.varsayilan != null ? s.varsayilan : Math.round((min + max) / 2));
      return `<div class="hd-olcek-deger" data-hd-olcek-deger>${y == null ? '—' : esc(d)}</div>
        <input type="range" min="${min}" max="${max}" value="${esc(d)}" data-hd-olcek aria-label="${esc(metinDoldur(s.metin, cocukAd))}">
        <div class="hd-olcek-etiket"><span>${esc(s.minEtiket || min)}</span><span>${esc(s.maxEtiket || max)}</span></div>`;
    }
    return `<textarea data-hd-metin maxlength="1500" placeholder="${esc(s.ornek || '')}" aria-label="${esc(metinDoldur(s.metin, cocukAd))}">${esc(y || '')}</textarea>
      <div class="hd-sinir"><span data-hd-sayac>${String(y || '').length}</span> / 1500</div>`;
  }

  function soruEkrani() {
    const s = sorular[S.adim];
    const son = S.adim === sorular.length - 1;
    const y = S.yanitlar[s.id];
    const otomatik = s.tip === 'emoji' || s.tip === 'secim';
    const yanitli = yanitVarMi(y);
    let ileri;
    if (son) ileri = `<button type="button" class="hd-dugme" data-hd-gonder ${S.mesgul ? 'disabled' : ''}>${S.mesgul ? '<span class="hd-donen"></span>Gönderiliyor' : `${ikon('send', 18)}Gönder`}</button>`;
    else if (!s.zorunlu && !yanitli) ileri = `<button type="button" class="hd-dugme" data-hd-ileri>Atla ${ikon('arrow-right', 19)}</button>`;
    else ileri = `<button type="button" class="hd-dugme" data-hd-ileri ${yanitli ? '' : 'disabled'}>${otomatik && !yanitli ? 'Bir seçenek seçin' : `İleri ${ikon('arrow-right', 19)}`}</button>`;
    kap.innerHTML = `${kapatHtml()}
      <div class="hd-ilerleme" aria-hidden="true">${sorular.map((_, i) => `<i class="${i < S.adim ? 'hd-tamam' : i === S.adim ? 'hd-simdi' : ''}"></i>`).join('')}</div>
      ${ayar.onizleme ? `<div class="hd-onizleme-bant">Önizleme · yanıtlar gönderilmez</div>` : ''}
      <div class="hd-govde${S.geri ? ' hd-geri-anim' : ''}">
        <p class="hd-sayac">Soru ${S.adim + 1} / ${sorular.length}${s.zorunlu ? '' : ' · isteğe bağlı'}</p>
        ${s.siklik === 'aylik' ? `<span class="hd-bolum">${ikon('heart-handshake', 14)}${esc(s.bolum || AYLIK_BOLUM)}</span>` : ''}
        <div class="hd-soru-bas"><span class="hd-zeky-yuz" aria-hidden="true"><img src="${esc(ayar.zeky)}" alt=""></span>
          <div class="hd-balon" id="hdSoru" tabindex="-1">${esc(metinDoldur(s.metin, cocukAd))}${s.ipucu ? `<span class="hd-ipucu">${esc(s.ipucu)}</span>` : ''}</div></div>
        <div class="hd-cevap" aria-labelledby="hdSoru">${cevapHtml(s)}</div>
        ${S.hata ? `<p class="hd-hata" role="alert">${esc(S.hata)}</p>` : ''}
      </div>
      <div class="hd-alt"><button type="button" class="hd-dugme hd-ikincil" data-hd-geri aria-label="Önceki">${ikon('arrow-left', 19)}</button>${ileri}</div>`;
    bagla();
  }

  function ciz() {
    if (S.adim < 0) return giris();
    if (S.adim >= sorular.length) return tesekkur();
    return soruEkrani();
  }

  function git(adim, geri = false) {
    S.adim = Math.max(-1, Math.min(sorular.length, adim));
    S.geri = geri; S.hata = '';
    ciz();
    kap.scrollTop = 0;
    // Odak soruya gider (ekran okuyucu soruyu okur); seçenek seçili gibi görünmesin
    (kap.querySelector('#hdSoru') || kap.querySelector('.hd-dugme'))?.focus({ preventScroll: true });
  }

  async function gonder() {
    if (S.mesgul) return;
    const eksik = eksikZorunlu({ sorular }, S.yanitlar);
    if (eksik >= 0) { git(eksik, true); S.hata = 'Bu soruyu yanıtlamanız gerekiyor.'; soruEkrani(); return; }
    S.mesgul = true; S.hata = ''; soruEkrani();
    try {
      if (!ayar.onizleme) await ayar.kaydet(JSON.parse(JSON.stringify(S.yanitlar)));
      S.mesgul = false;
      git(sorular.length);
    } catch (e) {
      S.mesgul = false;
      S.hata = 'Gönderilemedi. İnternet bağlantınızı kontrol edip yeniden deneyin.' + (e?.code ? ` (${e.code})` : '');
      soruEkrani();
    }
  }

  function tesekkur() {
    kap.innerHTML = `${kapatHtml()}${azHareket() ? '' : yaprakHtml()}
      <div class="hd-govde"><div class="hd-sahne">${zekyImg('hd-zeky-kucuk')}
        <h1>Teşekkür ederiz!</h1>
        <p class="hd-aciklama">${ayar.onizleme ? 'Önizleme tamamlandı; yanıtlar gönderilmedi.' : 'Dönüşünüz bize ulaştı. Haftayı sizin gözünüzden görmek okulumuzun gelişimi için çok değerli.'}</p>
        ${ayar.acilisYazi ? `<span class="hd-rozet">${ikon('calendar-clock', 17)}Yeni değerlendirme ${esc(ayar.acilisYazi)}'da açılacak</span>` : ''}
      </div></div>
      <div class="hd-alt"><button type="button" class="hd-dugme" data-hd-bitti>${esc(ayar.bittiYazi || 'Tamam')}</button></div>`;
    bagla();
    kap.querySelector('[data-hd-bitti]')?.focus({ preventScroll: true });
  }

  function sec(deger) {
    const s = sorular[S.adim];
    S.yanitlar[s.id] = s.tip === 'emoji' && Number.isFinite(Number(deger)) ? Number(deger) : String(deger);
    S.hata = '';
    soruEkrani();
    // Tek seçimde kısa bir an sonra kendiliğinden sonraki soruya geçilir
    const zaman = ++ileriZamani;
    if (S.adim < sorular.length - 1) setTimeout(() => { if (zaman === ileriZamani && sorular[S.adim] === s) git(S.adim + 1); }, azHareket() ? 0 : 420);
  }

  function bagla() {
    kap.querySelector('[data-hd-kapat]')?.addEventListener('click', () => ayar.kapat?.());
    kap.querySelector('[data-hd-bitti]')?.addEventListener('click', () => (ayar.bitti || ayar.kapat || (() => {}))());
    kap.querySelector('[data-hd-basla]')?.addEventListener('click', () => git(0));
    kap.querySelector('[data-hd-geri]')?.addEventListener('click', () => { ileriZamani++; git(S.adim - 1, true); });
    kap.querySelector('[data-hd-ileri]')?.addEventListener('click', () => { ileriZamani++; git(S.adim + 1); });
    kap.querySelector('[data-hd-gonder]')?.addEventListener('click', gonder);
    kap.querySelectorAll('[data-hd-tek]').forEach(b => b.addEventListener('click', () => sec(b.dataset.hdTek)));
    kap.querySelectorAll('[data-hd-coklu]').forEach(b => b.addEventListener('click', () => {
      const s = sorular[S.adim];
      S.yanitlar[s.id] = cokluDegistir(s, S.yanitlar[s.id], b.dataset.hdCoklu);
      soruEkrani();
      kap.querySelector(`[data-hd-coklu="${CSS.escape(b.dataset.hdCoklu)}"]`)?.focus({ preventScroll: true });
    }));
    const t = kap.querySelector('[data-hd-metin]');
    if (t) t.addEventListener('input', () => {
      const s = sorular[S.adim];
      S.yanitlar[s.id] = t.value;
      const sayac = kap.querySelector('[data-hd-sayac]'); if (sayac) sayac.textContent = t.value.length;
      const ileri = kap.querySelector('[data-hd-ileri]');
      if (ileri && !s.zorunlu) ileri.innerHTML = `${t.value.trim() ? 'İleri' : 'Atla'} ${ikon('arrow-right', 19)}`, ikonCiz();
      if (ileri && s.zorunlu) ileri.disabled = !t.value.trim();
    });
    const r = kap.querySelector('[data-hd-olcek]');
    if (r) r.addEventListener('input', () => {
      const s = sorular[S.adim];
      S.yanitlar[s.id] = Number(r.value);
      const d = kap.querySelector('[data-hd-olcek-deger]'); if (d) d.textContent = r.value;
      const ileri = kap.querySelector('[data-hd-ileri]'); if (ileri) { ileri.disabled = false; ileri.innerHTML = `İleri ${ikon('arrow-right', 19)}`; ikonCiz(); }
    });
    ikonCiz();
  }

  // Durum ekranları
  const durum = ayar.durum || 'acik';
  if (durum === 'yanitlandi') {
    bilgiEkrani({ baslik: 'Bu haftayı değerlendirdiniz', metin: 'Dönüşünüz bize ulaştı, teşekkür ederiz.', rozet: ayar.acilisYazi ? `Yeni değerlendirme ${esc(ayar.acilisYazi)}'da açılacak` : '' });
  } else if (durum === 'kapali') {
    bilgiEkrani({ baslik: `${esc(AD)}`, metin: 'Her hafta sonunda, haftayı sizin gözünüzden birlikte değerlendiriyoruz. Bu haftanın formu henüz açılmadı.',
      rozet: ayar.acilisYazi ? `${esc(ayar.acilisYazi)}'da açılacak` : '' });
  } else if (durum === 'pasif') {
    bilgiEkrani({ baslik: 'Değerlendirme şu anda kapalı', metin: 'Okul yönetimi formu yeniden açtığında burada görünecek.' });
  } else if (durum === 'cocuksuz') {
    bilgiEkrani({ baslik: 'Kayıtlı çocuğunuz görünmüyor', metin: 'Değerlendirme, okula kayıtlı çocuğu olan veliler içindir. Bir sorun olduğunu düşünüyorsanız okulla iletişime geçebilirsiniz.' });
  } else if (!sorular.length) {
    bilgiEkrani({ baslik: 'Henüz soru eklenmemiş', metin: 'Okul yönetimi soruları hazırladığında form burada açılacak.' });
  } else {
    giris();
  }
  return { kapat: () => { ileriZamani++; kap.innerHTML = ''; } };
}

const SORU_TIPLERI_DESTEK = new Set(['emoji', 'secim', 'coklu', 'olcek', 'metin']);

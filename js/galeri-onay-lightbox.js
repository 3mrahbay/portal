// ══════════════════════════════════════════════════════════════
// PORTAL · GALERİ ÖNİZLEME / ONAY PENCERESİ (3 Aralık 2026)
// --------------------------------------------------------------
// Yönetim galeride bir fotoğraf/videoya tıkladığında açılan pencere:
//  • Üst çubuk: Önceki / Sonraki + "3 / 12" sayacı, sağ üstte X (Kapat)
//  • Orta: medya + (eğitim kaydıysa) kazanım detayları — kendi içinde kayar
//  • Alt çubuk: Reddet / Onayla (yalnız bekleyen içerik + yönetim),
//    altında Düzenle / İndir. Artık hiçbir düğme diğerinin üstüne binmez.
//  • Onay/Red sonrası pencere kapanmaz; sıradaki bekleyen içerik açılır.
//  • Reddet: neden yazılır (hazır seçenekler var), kayda yazılır ve
//    gönderen personele uygulama içi bildirim + push gider.
//  • Düzenle: art arda 3 "prompt" yerine tek form.
//  • Klavye: ← → gezinme, Esc kapatma · Mobil: sağa/sola kaydırma.
//
// index.html bu dosyayı modül olarak yükler; işlevler window üzerinden
// verilir (index.html'deki galeriReddet / galeriGonderiDuzenle çağırır).
// ══════════════════════════════════════════════════════════════

import { genelPushGonder } from './zeky-operasyon-push.js';

export const SURUM = 'GALERI-ONAY-LIGHTBOX-1';

export const RED_HAZIR_NEDENLER = Object.freeze([
  'Fotoğraf bulanık / net değil',
  'Çocukların yüzü veya duruşu uygun değil',
  'Fotoğraf izni olmayan bir çocuk görünüyor',
  'Yanlış öğrenci veya sınıf seçilmiş',
  'Aynı içerik daha önce gönderilmiş',
  'Açıklama eksik veya hatalı'
]);

const esc = v => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const bekliyorMu = m => m?.durum === 'beklemede' || m?.durum === 'onayBekliyor';
const P = () => (typeof window !== 'undefined' ? window.PortalAPI : null) || {};
const yonetimMi = () => { const s = P().state || {}; return !!s.isAdmin || ['kurucu_mudur', 'mudur'].includes(String(s.rol || '')); };
const veri = () => (typeof window !== 'undefined' && window.galeriListesiVerisi) || [];
const bul = id => veri().find(x => x?.id === id) || null;
const toast = (m, t) => { try { P().toast?.(m, t); } catch (_) {} };

let aktifId = '';
let islemde = false;

// ── Saf yardımcılar (testlenebilir) ─────────────────────────────

/** Kart öğesinden medya kimliğini çıkarır (klasör ve ızgara görünümü). */
export function kartKimligi(k) {
  if (k?.dataset?.galleryMediaId) return k.dataset.galleryMediaId;
  const x = String(k?.getAttribute?.('onclick') || '').match(/acGaleriLightbox\('([^']+)'\)/);
  return x?.[1] || '';
}

/** Ekranda görünen sırayı verir; kimlikler tekrar etmez, veride olmayan atlanır. */
export function siraKimlikleri(kartlar, kayitlar) {
  const var_ = new Set((kayitlar || []).map(x => x?.id).filter(Boolean));
  const sira = [];
  for (const k of kartlar || []) {
    const id = typeof k === 'string' ? k : kartKimligi(k);
    if (id && var_.has(id) && !sira.includes(id)) sira.push(id);
  }
  return sira;
}

/** Karar sonrası açılacak içerik: önce sonraki, yoksa önceki bekleyen. */
export function sonrakiBekleyen(sira, id, kayitlar) {
  const harita = new Map((kayitlar || []).map(x => [x?.id, x]));
  const i = sira.indexOf(id);
  const adaylar = i < 0 ? sira : [...sira.slice(i + 1), ...sira.slice(0, i).reverse()];
  return adaylar.find(x => x !== id && bekliyorMu(harita.get(x))) || '';
}

/** Gönderen personelin e-postası (portal ve ZEKY yüklemeleri). */
export function gonderenEpostasi(m) {
  for (const v of [m?.yukleyenEmail, m?.gonderenEmail, m?.olusturanEmail, m?.yukleyen, m?.ekleyenEmail]) {
    const e = String(v || '').trim().toLowerCase();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return e;
  }
  return '';
}

/** Red nedeni metnini temizler; boşsa '' döner. */
export function redNedeniTemizle(v) {
  return String(v ?? '').normalize('NFC').replace(/\s+/g, ' ').trim().slice(0, 500);
}

// ── Stil ────────────────────────────────────────────────────────

function stil() {
  if (document.getElementById('galeri-onay-lightbox-stil')) return;
  const s = document.createElement('style');
  s.id = 'galeri-onay-lightbox-stil';
  s.textContent = `
#galeriLightbox.glb-overlay{padding:0!important;background:rgba(8,14,11,.9);backdrop-filter:blur(6px)}
#galeriLightbox .glb-kutu{position:fixed;inset:0;display:flex;flex-direction:column;min-height:0}
#galeriLightbox .glb-ust{flex:0 0 auto;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:calc(env(safe-area-inset-top,0px) + 10px) 12px 10px}
#galeriLightbox .glb-gezinme{display:flex;align-items:center;gap:8px}
#galeriLightbox .glb-gezinme[hidden]{display:none}
#galeriLightbox .glb-ikon{width:44px;height:44px;flex:0 0 44px;border-radius:50%;border:1px solid rgba(255,255,255,.28);background:rgba(255,255,255,.14);color:#fff;display:grid;place-items:center;cursor:pointer;padding:0;font:400 30px/1 system-ui,sans-serif;-webkit-tap-highlight-color:transparent}
#galeriLightbox .glb-ikon:hover{background:rgba(255,255,255,.26)}
#galeriLightbox .glb-ikon:disabled{opacity:.35;cursor:default}
#galeriLightbox .glb-ikon:focus-visible,#galeriLightbox .glb-alt button:focus-visible{outline:3px solid #fde68a;outline-offset:2px}
#galeriLightbox .glb-ikon svg{width:22px;height:22px}
#galeriLightbox .glb-kapat{margin-left:auto;background:#fff;color:#1f2937;border-color:#fff;box-shadow:0 4px 14px rgba(0,0,0,.3)}
#galeriLightbox .glb-kapat:hover{background:#f3f4f6}
#galeriLightbox .glb-sayac{min-width:58px;text-align:center;color:#fff;font:700 13px/1.2 system-ui,sans-serif;letter-spacing:.3px}
#galeriLightbox .glb-govde{flex:1 1 auto;min-height:0;display:flex;align-items:center;justify-content:center;padding:0 12px;overflow:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}
#galeriLightbox #galeriLightboxIcerik{max-height:100%!important;max-width:100%!important;margin:auto;box-sizing:border-box}
#galeriLightbox #galeriLightboxIcerik.zgo-grid{max-height:100%!important}
#galeriLightbox #galeriLightboxIcerik:not(.zgo-grid) img,#galeriLightbox #galeriLightboxIcerik:not(.zgo-grid) video{max-height:calc(100dvh - 210px)!important;max-width:100%!important}
#galeriLightbox #galeriLightboxIcerik:not(.zgo-grid) iframe{max-width:100%!important;max-height:calc(100dvh - 210px)!important}
#galeriLightbox .zgo-actions{display:none!important}
#galeriLightbox .glb-alt{flex:0 0 auto;display:flex;flex-direction:column;align-items:center;gap:8px;padding:10px 12px calc(env(safe-area-inset-bottom,0px) + 12px)}
#galeriLightbox .glb-alt:empty{display:none}
#galeriLightbox .glb-karar{display:flex;gap:10px;width:min(560px,100%)}
#galeriLightbox .glb-karar[hidden]{display:none}
#galeriLightbox .glb-karar button{flex:1;min-height:48px;border:0;border-radius:12px;color:#fff;font:800 15px/1.1 system-ui,sans-serif;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:8px;box-shadow:0 6px 16px rgba(0,0,0,.25)}
#galeriLightbox .glb-karar button:disabled{opacity:.6;cursor:wait}
#galeriLightbox .glb-red{background:#DC2626}
#galeriLightbox .glb-onay{background:#168447}
#galeriLightbox .glb-ikincil{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;width:min(560px,100%)}
#galeriLightbox .glb-ikincil button{position:static!important;margin:0!important;min-height:42px;padding:9px 16px!important;display:inline-flex;align-items:center;justify-content:center;gap:6px;border-radius:10px!important;font-size:13px!important}
#galeriLightbox .glb-ikincil button[hidden],#galeriLightbox .glb-ikincil button[style*="display:none"],#galeriLightbox .glb-ikincil button[style*="display: none"]{display:none!important}
#galeriLightbox .glb-red-bilgi{width:min(560px,100%);box-sizing:border-box;background:#FEF2F2;color:#991B1B;border:1px solid #FECACA;border-radius:12px;padding:9px 12px;font:600 12.5px/1.45 system-ui,sans-serif}
#galeriLightbox .glb-red-bilgi[hidden]{display:none}
@media(max-width:760px){
 #galeriLightbox .glb-govde{padding:0 8px}
 #galeriLightbox #galeriLightboxIcerik.zgo-grid{width:100%}
 #galeriLightbox .glb-ikincil button{flex:1 1 130px}
}
@media(max-height:520px) and (orientation:landscape){
 #galeriLightbox .glb-ust{padding-top:6px;padding-bottom:6px}
 #galeriLightbox .glb-alt{flex-direction:row;justify-content:center;padding-top:6px}
 #galeriLightbox .glb-karar{width:auto;flex:1}
 #galeriLightbox .glb-ikincil{width:auto}
}
.glb-dialog{position:fixed;inset:0;z-index:10050;background:rgba(15,23,42,.6);display:grid;place-items:end center;padding:0}
.glb-dialog section{width:min(520px,100%);max-height:92dvh;overflow:auto;box-sizing:border-box;background:#fff;color:#1f2937;border-radius:20px 20px 0 0;padding:20px 18px calc(env(safe-area-inset-bottom,0px) + 18px);box-shadow:0 -10px 40px rgba(0,0,0,.25);font-family:system-ui,sans-serif}
@media(min-width:761px){.glb-dialog{place-items:center;padding:16px}.glb-dialog section{border-radius:20px}}
.glb-dialog h3{margin:0 0 4px;font-size:18px}
.glb-dialog p.glb-alt-yazi{margin:0 0 14px;font-size:12.5px;color:#6b7280;line-height:1.5}
.glb-dialog label{display:block;font-size:12px;font-weight:700;color:#374151;margin:12px 0 6px}
.glb-dialog textarea,.glb-dialog input,.glb-dialog select{width:100%;box-sizing:border-box;border:1px solid #d1d5db;border-radius:12px;padding:11px 12px;font:15px/1.45 system-ui,sans-serif;color:#111827;background:#fff}
.glb-dialog textarea{min-height:96px;resize:vertical}
.glb-dialog textarea:focus,.glb-dialog input:focus,.glb-dialog select:focus{outline:2px solid #86efac;border-color:#16a34a}
.glb-cipler{display:flex;flex-wrap:wrap;gap:6px}
.glb-cipler button{border:1px solid #fecaca;background:#fff5f5;color:#991b1b;border-radius:999px;padding:7px 11px;font:600 12px/1.2 system-ui,sans-serif;cursor:pointer}
.glb-cipler button[aria-pressed="true"]{background:#dc2626;color:#fff;border-color:#dc2626}
.glb-dialog .glb-hata{color:#b91c1c;font-size:12px;font-weight:600;min-height:16px;margin-top:6px}
.glb-dialog .glb-dugmeler{display:flex;gap:10px;margin-top:16px}
.glb-dialog .glb-dugmeler button{flex:1;min-height:46px;border-radius:12px;font:800 14px/1 system-ui,sans-serif;cursor:pointer}
.glb-dialog .glb-vazgec{background:#fff;border:1px solid #d1d5db;color:#374151}
.glb-dialog .glb-tamam{border:0;color:#fff;background:#dc2626}
.glb-dialog .glb-tamam.yesil{background:#168447}
.glb-dialog .glb-salt{font-size:13px;background:#f3f4f6;border-radius:12px;padding:10px 12px;color:#4b5563}
`;
  document.head.appendChild(s);
}

// ── Sıra / gezinme ──────────────────────────────────────────────

function ekrandakiSira() {
  const liste = document.getElementById('galeriListesi');
  const kartlar = liste ? Array.from(liste.querySelectorAll("[data-gallery-media-id],[onclick*='acGaleriLightbox(']")) : [];
  let sira = siraKimlikleri(kartlar, veri());
  // Bildirimden açılan ve ekranda kartı olmayan içerik: bekleyenler sırası.
  if (aktifId && !sira.includes(aktifId)) {
    const aktif = bul(aktifId);
    sira = veri().filter(x => x?.id && (bekliyorMu(aktif) ? bekliyorMu(x) : true)).map(x => x.id);
  }
  return sira;
}

function lightboxAcikMi() { return document.getElementById('galeriLightbox')?.classList.contains('active'); }

function gez(adim) {
  if (!aktifId || islemde || !lightboxAcikMi()) return;
  const sira = ekrandakiSira(), i = sira.indexOf(aktifId);
  if (i < 0 || sira.length < 2) return;
  const hedef = sira[(i + adim + sira.length) % sira.length];
  if (hedef && hedef !== aktifId) window.acGaleriLightbox?.(hedef);
}

// ── Pencere durumunu güncelle (index.html acGaleriLightbox çağırır) ──

export function durumGuncelle(oge) {
  aktifId = oge?.id || '';
  const kutu = document.getElementById('galeriLightbox');
  if (!kutu) return;
  kutu.classList.add('glb-overlay');
  const m = aktifId ? (bul(aktifId) || oge) : null;

  const sira = aktifId ? ekrandakiSira() : [];
  const i = sira.indexOf(aktifId);
  const gezinme = document.getElementById('galeriLightboxGezinme');
  if (gezinme) gezinme.hidden = !(i >= 0 && sira.length > 1);
  const sayac = document.getElementById('galeriLightboxSayac');
  if (sayac) sayac.textContent = i >= 0 ? `${i + 1} / ${sira.length}` : '';

  const karar = document.getElementById('galeriLightboxKarar');
  if (karar) karar.hidden = !(m && bekliyorMu(m) && yonetimMi());
  for (const id of ['galeriLightboxReddetBtn', 'galeriLightboxOnaylaBtn']) {
    const b = document.getElementById(id); if (b) b.disabled = islemde;
  }

  const redBilgi = document.getElementById('galeriLightboxRedBilgi');
  if (redBilgi) {
    const neden = m?.durum === 'reddedildi' ? redNedeniTemizle(m.redNedeni) : '';
    redBilgi.hidden = !neden;
    redBilgi.textContent = neden ? `Reddedildi · Neden: ${neden}` : '';
  }
}

// ── Onay / Red (alt çubuk) ──────────────────────────────────────

async function karar(tur) {
  if (islemde || !aktifId) return;
  const id = aktifId, m = bul(id);
  if (!m || !bekliyorMu(m) || !yonetimMi()) return;
  const sira = ekrandakiSira();
  islemde = true; durumGuncelle(m);
  let sonuc = false;
  try {
    sonuc = tur === 'onay' ? await window.galeriOnayla?.(id) : await window.galeriReddet?.(id);
  } finally {
    islemde = false;
  }
  if (aktifId !== id || !lightboxAcikMi()) return; // kullanıcı bu arada başka yere geçti
  if (sonuc !== true) { durumGuncelle(bul(id) || m); return; }
  const kayitlar = veri().map(x => x.id === id ? { ...x, durum: tur === 'onay' ? 'onaylandi' : 'reddedildi' } : x);
  const sonraki = sonrakiBekleyen(sira, id, kayitlar);
  if (sonraki && bul(sonraki)) { window.acGaleriLightbox?.(sonraki); return; }
  window.closeGaleriLightbox?.();
  toast('Onay bekleyen başka içerik kalmadı', 'success');
}

// ── Diyaloglar ──────────────────────────────────────────────────

function diyalog(html, odak) {
  const d = document.createElement('div');
  d.className = 'glb-dialog';
  d.innerHTML = `<section role="dialog" aria-modal="true">${html}</section>`;
  document.body.appendChild(d);
  const onceki = document.activeElement;
  setTimeout(() => d.querySelector(odak)?.focus(), 30);
  const kapat = () => { d.remove(); try { onceki?.focus?.(); } catch (_) {} };
  return { d, kapat };
}

/** Red nedeni sorar. Vazgeçilirse null, aksi hâlde temiz metin döner. */
export function redNedeniSor(oge) {
  stil();
  const tur = oge?.dosyaTipi === 'video' ? 'video' : 'fotoğraf';
  const kim = esc(oge?.yukleyenAd || oge?.yukleyenAdSoyad || oge?.gonderenAd || 'gönderen personel');
  return new Promise(coz => {
    const { d, kapat } = diyalog(`
      <h3>Bu ${tur} reddedilsin mi?</h3>
      <p class="glb-alt-yazi">Veliler bu içeriği görmeyecek. Yazdığınız neden <b>${kim}</b> kişisine bildirim olarak gider.</p>
      <label>Hazır nedenler</label>
      <div class="glb-cipler">${RED_HAZIR_NEDENLER.map((n, i) => `<button type="button" data-cip="${i}" aria-pressed="false">${esc(n)}</button>`).join('')}</div>
      <label for="glbRedNeden">Red nedeni</label>
      <textarea id="glbRedNeden" maxlength="500" placeholder="Örn: Fotoğraf bulanık, lütfen yeniden çekip gönderin."></textarea>
      <div class="glb-hata" aria-live="polite"></div>
      <div class="glb-dugmeler"><button type="button" class="glb-vazgec">Vazgeç</button><button type="button" class="glb-tamam">Reddet</button></div>`, '#glbRedNeden');
    const alan = d.querySelector('#glbRedNeden'), hata = d.querySelector('.glb-hata');
    const bitir = v => { document.removeEventListener('keydown', tus, true); kapat(); coz(v); };
    const tus = e => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); bitir(null); } };
    document.addEventListener('keydown', tus, true);
    d.querySelectorAll('[data-cip]').forEach(b => b.addEventListener('click', () => {
      const metin = RED_HAZIR_NEDENLER[Number(b.dataset.cip)];
      const secili = b.getAttribute('aria-pressed') === 'true';
      d.querySelectorAll('[data-cip]').forEach(x => x.setAttribute('aria-pressed', 'false'));
      if (!secili) { b.setAttribute('aria-pressed', 'true'); alan.value = metin; } else if (alan.value === metin) alan.value = '';
      hata.textContent = ''; alan.focus();
    }));
    d.querySelector('.glb-vazgec').addEventListener('click', () => bitir(null));
    d.addEventListener('click', e => { if (e.target === d) bitir(null); });
    d.querySelector('.glb-tamam').addEventListener('click', () => {
      const v = redNedeniTemizle(alan.value);
      if (v.length < 3) { hata.textContent = 'Lütfen gönderen personelin anlayacağı kısa bir neden yazın.'; alan.focus(); return; }
      bitir(v);
    });
  });
}

/**
 * Düzenleme formu. Eğitim (kazanım) kaydında yalnız gözlem notu düzenlenir;
 * genel gönderide başlık, açıklama ve program. Vazgeçilirse null döner.
 */
export function duzenleFormuAc({ oge, egitimKaydi = false, mevcutProgram = '', programlar = {} } = {}) {
  stil();
  return new Promise(coz => {
    const programSecenek = ['<option value="">Genel (programsız)</option>',
      ...Object.entries(programlar).map(([k, ad]) => `<option value="${esc(k)}"${k === mevcutProgram ? ' selected' : ''}>${esc(ad)}</option>`)].join('');
    const baslikAlani = egitimKaydi
      ? `<label>Kazanım</label><div class="glb-salt">${esc(oge?.kazanimAdi || oge?.baslik || oge?.etkinlikBaslik || 'Eğitim kazanımı')} · ${esc(programlar[mevcutProgram] || 'Eğitim')}</div>`
      : `<label for="glbDzBaslik">Gönderi / etkinlik adı</label><input id="glbDzBaslik" maxlength="120" value="${esc(oge?.etkinlikBaslik || oge?.baslik || '')}">
         <label for="glbDzProgram">Program</label><select id="glbDzProgram">${programSecenek}</select>`;
    const { d, kapat } = diyalog(`
      <h3>Gönderiyi düzenle</h3>
      <p class="glb-alt-yazi">${egitimKaydi ? 'Eğitim kaydında kazanım bilgisi müfredattan gelir; burada gözlem notunu düzenleyebilirsiniz.' : 'Değişiklikler velilerin gördüğü galeride de güncellenir.'}</p>
      ${baslikAlani}
      <label for="glbDzAciklama">${egitimKaydi ? 'Gözlem notu' : 'Açıklama'}</label>
      <textarea id="glbDzAciklama" maxlength="1500">${esc(oge?.aciklama || '')}</textarea>
      <div class="glb-dugmeler"><button type="button" class="glb-vazgec">Vazgeç</button><button type="button" class="glb-tamam yesil">Kaydet</button></div>`, egitimKaydi ? '#glbDzAciklama' : '#glbDzBaslik');
    const bitir = v => { document.removeEventListener('keydown', tus, true); kapat(); coz(v); };
    const tus = e => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); bitir(null); } };
    document.addEventListener('keydown', tus, true);
    d.querySelector('.glb-vazgec').addEventListener('click', () => bitir(null));
    d.addEventListener('click', e => { if (e.target === d) bitir(null); });
    d.querySelector('.glb-tamam').addEventListener('click', () => bitir({
      baslik: egitimKaydi ? null : String(d.querySelector('#glbDzBaslik')?.value || ''),
      program: egitimKaydi ? mevcutProgram : String(d.querySelector('#glbDzProgram')?.value || ''),
      aciklama: String(d.querySelector('#glbDzAciklama')?.value || '')
    }));
  });
}

// ── Red sonrası: nedeni kayda yaz + gönderene bildir ────────────

export async function redSonrasi(oge, neden, api = P(), { pushGonder = genelPushGonder } = {}) {
  const sonuc = { kaydedildi: false, bildirildi: false, alici: '' };
  const temiz = redNedeniTemizle(neden);
  const { fb, db, state } = api || {};
  if (!oge?.id || !fb || !db) return sonuc;
  const benim = String(state?.currentUser?.email || '').toLowerCase();
  const simdi = new Date().toISOString();
  if (temiz) {
    try {
      await fb.updateDoc(fb.doc(db, 'galeri', oge.id), { redNedeni: temiz, redEdenEmail: benim, redTarihi: simdi });
      sonuc.kaydedildi = true;
      const yerel = bul(oge.id); if (yerel) Object.assign(yerel, { redNedeni: temiz, redEdenEmail: benim, redTarihi: simdi });
    } catch (e) { console.warn('Red nedeni galeri kaydına yazılamadı', e?.code || e?.message || e); }
  }
  const alici = gonderenEpostasi(oge);
  sonuc.alici = alici;
  if (!alici || alici === benim) return sonuc;
  const tur = oge.dosyaTipi === 'video' ? 'videonuz' : 'fotoğrafınız';
  const ad = String(oge.etkinlikBaslik || oge.baslik || oge.kazanimAdi || 'Galeri').slice(0, 80);
  const baslik = `Galeri ${tur} onaylanmadı`;
  const metin = temiz ? `${ad} · Neden: ${temiz}` : `${ad} · Yönetim bu içeriği yayınlamadı.`;
  try {
    await fb.addDoc(fb.collection(db, 'bildirimler'), {
      aliciEmail: alici, tip: 'galeri_red', baslik, metin, redNedeni: temiz,
      hedefSayfa: 'galeri', kaynakId: String(oge.id), okundu: false, olusturuldu: simdi
    });
    sonuc.bildirildi = true;
  } catch (e) { console.warn('Red bildirimi oluşturulamadı', e?.code || e?.message || e); }
  try { await pushGonder([alici], { baslik, metin, hedefSayfa: 'galeri.html', tip: 'galeri_red' }); }
  catch (e) { console.warn('Red push gönderilemedi', e?.message || e); }
  return sonuc;
}

// ── Kurulum ─────────────────────────────────────────────────────

function dokunmaKaydirma() {
  const govde = document.getElementById('galeriLightboxGovde');
  if (!govde || govde.__glbKaydirma) return;
  govde.__glbKaydirma = true;
  let x0 = 0, y0 = 0, t0 = 0;
  govde.addEventListener('touchstart', e => { const t = e.touches?.[0]; if (!t || e.touches.length > 1) return; x0 = t.clientX; y0 = t.clientY; t0 = Date.now(); }, { passive: true });
  govde.addEventListener('touchend', e => {
    const t = e.changedTouches?.[0]; if (!t || !t0) return;
    const dx = t.clientX - x0, dy = t.clientY - y0; t0 = 0;
    if (Math.abs(dx) > 60 && Math.abs(dy) < 45) gez(dx < 0 ? 1 : -1);
  }, { passive: true });
}

function klavye(e) {
  if (!lightboxAcikMi() || document.querySelector('.glb-dialog,#pgInteractionPanel')) return;
  const etiket = String(e.target?.tagName || '');
  if (/INPUT|TEXTAREA|SELECT/.test(etiket) || e.target?.isContentEditable) return;
  if (e.key === 'ArrowRight') { e.preventDefault(); gez(1); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); gez(-1); }
  else if (e.key === 'Escape') { e.preventDefault(); window.closeGaleriLightbox?.(); }
}

export function kur(win = window) {
  if (!win || win.__galeriOnayLightbox) return false;
  win.__galeriOnayLightbox = true;
  stil();
  win.galeriLightboxDurumGuncelle = durumGuncelle;
  win.galeriLightboxGez = gez;
  win.galeriLightboxKarar = karar;
  win.galeriRedNedeniSor = redNedeniSor;
  win.galeriRedSonrasi = (oge, neden) => redSonrasi(oge, neden);
  win.galeriDuzenleFormuAc = duzenleFormuAc;
  document.getElementById('galeriLightbox')?.classList.add('glb-overlay');
  dokunmaKaydirma();
  document.addEventListener('keydown', klavye);
  return true;
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => kur());
  else kur();
}

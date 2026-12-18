// ══════════════════════════════════════════════════════════════
// PORTAL · VELİ: "ZEKY ile haftayı değerlendirelim" (19 Aralık 2026)
// --------------------------------------------------------------
// ZEKY'deki veli-memnuniyet.html ile AYNI form ve AYNI kayıt:
//   şablon  ayarlar/memnuniyetAnketi  (js/haftalik-degerlendirme-core.mjs sablonCoz)
//   yanıt   memnuniyet/{veliEmail__YYYY-Www}
// • Ana sayfa kartı (#caHomeHaftalik): form açık (varsayılan Cuma 19:00 – Pazar), aktif ve bu hafta
//   yanıtlanmamışsa görünür.
// • Pencere: kartla, ?haftalik=1 bağlantısıyla (Cuma e-postası) ya da "memnuniyet-anket" bildirimiyle açılır.
// Görünüm js/haftalik-degerlendirme-ui.mjs (ZEKY ile aynı dosya); renkler stil/veli-tema.css (.hd-kart).
// ══════════════════════════════════════════════════════════════

import { pencere, sablonCoz, kayitVerisi, AD } from '../js/haftalik-degerlendirme-core.mjs?v=1';
import { formuCiz } from '../js/haftalik-degerlendirme-ui.mjs?v=1';

const P = () => window.PortalAPI;
const ZEKY = 'img/giris/zeky-degerlendirme.webp';
const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function email() { return String(P()?.state?.currentUser?.email || '').toLowerCase(); }
function cocuk() { const s = P()?.state || {}; return s.veliAktifOgrenci || (s.veliOgrenciler || [])[0] || null; }

async function sablonOku() {
  const { fb, db } = P();
  try { const s = await fb.getDoc(fb.doc(db, 'ayarlar', 'memnuniyetAnketi')); return sablonCoz(s.exists() ? s.data() : null); }
  catch (e) { console.warn('haftalık değerlendirme şablonu:', e?.code || e?.message); return sablonCoz(null); }
}
// Kural veliye yalnız kendi kaydını okutur; kayıt yoksa okuma reddedilir → yanıtlanmamış sayılır.
async function yanitVar(hafta) {
  const { fb, db } = P();
  const e = email(); if (!e) return false;
  try { const s = await fb.getDoc(fb.doc(db, 'memnuniyet', `${e}__${hafta}`)); return s.exists(); }
  catch (_) { return false; }
}

export async function durumBul() {
  const sablon = await sablonOku();
  const p = pencere(new Date(), sablon);
  const c = cocuk();
  const yanitlandi = await yanitVar(p.hafta);
  const durum = sablon.aktif === false ? 'pasif' : yanitlandi ? 'yanitlandi' : !p.acik ? 'kapali' : !c ? 'cocuksuz' : 'acik';
  return { sablon, p, cocuk: c, durum };
}

let ilkBaglanti = true;
// Ana sayfa her çizildiğinde çağrılır (veliRenderYeniApp → home)
export async function kartCiz(kapId = 'caHomeHaftalik') {
  // E-postadaki bağlantı: ?haftalik=1 → giriş yapılmış veli ana sayfasında pencere açılır
  if (ilkBaglanti) {
    ilkBaglanti = false;
    const u = new URL(location.href);
    if (u.searchParams.get('haftalik') === '1') {
      u.searchParams.delete('haftalik');
      try { history.replaceState(history.state, '', u.pathname + (u.search || '') + u.hash); } catch (_) {}
      ac();
    }
  }
  const kap = document.getElementById(kapId);
  if (!kap) return;
  let d;
  try { d = await durumBul(); } catch (e) { console.warn('haftalık değerlendirme kartı:', e); return; }
  if (!kap.isConnected || d.durum !== 'acik') { kap.hidden = true; return; }
  kap.className = 'hd-kart';
  kap.innerHTML = `<img class="hd-kart-zeky" src="${ZEKY}" alt="">
    <span class="hd-kart-metin"><b>${esc(AD)}</b><span>Birkaç dakikanızı ayırır mısınız? Dönüşleriniz okulumuzun gelişimi için çok değerli.</span></span>
    <button type="button" class="hd-kart-dugme">Başla<i data-lucide="arrow-right" style="width:17px;height:17px"></i></button>`;
  kap.hidden = false;
  kap.onclick = () => ac();
  try { window.lucideYenile?.(); } catch (_) {}
}

function stilEkle() {
  if (document.getElementById('hdPortalStil')) return;
  const st = document.createElement('style');
  st.id = 'hdPortalStil';
  st.textContent = `
.hd-arka { position:fixed; inset:0; z-index:9600; display:flex; align-items:center; justify-content:center; padding:18px; background:rgba(15,32,22,.55); animation:hdArka .18s ease-out; }
.hd-arka.hd-kapaniyor { animation:hdArkaKapa .18s ease-in forwards; }
@keyframes hdArka { from { opacity:0; } to { opacity:1; } }
@keyframes hdArkaKapa { to { opacity:0; } }
.hd-pencere { position:relative; width:100%; max-width:520px; height:min(700px, 100%); overflow-y:auto; overscroll-behavior:contain; background:#F4F7F1; border-radius:28px;
  box-shadow:0 30px 70px rgba(9,30,18,.35); animation:hdPencere .28s cubic-bezier(.2,.8,.2,1); }
.hd-pencere > div { min-height:100%; }
@keyframes hdPencere { from { transform:translateY(24px) scale(.98); opacity:.6; } to { transform:none; opacity:1; } }
.hd-yukleniyor { display:grid; place-items:center; min-height:300px; color:#66756B; font:14px 'DM Sans',system-ui,sans-serif; }
@media (max-width:560px) { .hd-arka { padding:0; } .hd-pencere { height:100%; max-width:none; border-radius:0; } }
@media (prefers-reduced-motion: reduce) { .hd-arka, .hd-pencere { animation:none; } }
`;
  document.head.appendChild(st);
}

let acik = null;
export async function ac() {
  if (acik) return;
  stilEkle();
  const arka = document.createElement('div');
  arka.className = 'hd-arka';
  arka.innerHTML = `<div class="hd-pencere" role="dialog" aria-modal="true" aria-label="${esc(AD)}"><div class="hd-yukleniyor">Yükleniyor…</div></div>`;
  document.body.appendChild(arka);
  document.body.classList.add('vkp-kilit');
  const kapat = () => {
    if (!acik) return;
    acik = null;
    arka.classList.add('hd-kapaniyor');
    setTimeout(() => arka.remove(), 180);
    document.body.classList.remove('vkp-kilit');
    document.removeEventListener('keydown', tus, true);
  };
  const tus = (e) => { if (e.key === 'Escape') { e.preventDefault(); kapat(); } };
  acik = { kapat };
  document.addEventListener('keydown', tus, true);
  arka.addEventListener('click', (e) => { if (e.target === arka) kapat(); });

  let d;
  try { d = await durumBul(); } catch (e) { d = { sablon: sablonCoz(null), p: pencere(new Date()), cocuk: cocuk(), durum: 'pasif' }; }
  if (!acik) return;
  const pencereEl = arka.querySelector('.hd-pencere');
  pencereEl.innerHTML = '';
  const kok = document.createElement('div');
  pencereEl.appendChild(kok);
  formuCiz(kok, {
    sablon: d.sablon, hafta: d.p.hafta, cocuk: d.cocuk, durum: d.durum, acilisYazi: d.p.acilisYazi, zeky: ZEKY,
    bittiYazi: 'Kapat', bitti: kapat, kapat,
    kaydet: async (yanitlar) => {
      const { fb, db } = P();
      const e = email();
      if (!e) throw new Error('Oturum bulunamadı');
      const veri = kayitVerisi({ email: e, cocuk: d.cocuk, sablon: d.sablon, yanitlar, hafta: d.p.hafta, kaynak: 'portal' });
      await fb.setDoc(fb.doc(db, 'memnuniyet', `${e}__${d.p.hafta}`),
        { ...veri, tarih: new Date().toISOString(), olusturuldu: fb.serverTimestamp() }, { merge: true });
      const kart = document.getElementById('caHomeHaftalik');
      if (kart) kart.hidden = true;
    }
  });
}

if (typeof window !== 'undefined') window.veliHaftalik = { ac, kartCiz };

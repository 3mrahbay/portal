// ══════════════════════════════════════════════════════════════
// YÖNETİM › VELİ KATILIMI › DESTEK GEREKEBİLİR (yalnız kurucu müdür)
// Sözleşme/ödemeler bölümünü ayda 3+ kez açan veli ve 7+ gündür hiç
// girmeyen aile. Mesaj yazınca ya da arayınca satır 30 gün listeden
// çıkar (veliDestekIsaretleri). Veliye otomatik bir şey gönderilmez.
// ══════════════════════════════════════════════════════════════
import {aileler, ayinEkranSayilari, destekListesi, ayBaslangici, DESTEK_KURALLARI} from '../js/veli-destek-core.js?v=1';
import {odemePlani} from '../js/finans/core.js?v=291';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const telLinki = t => { const d = String(t || '').replace(/\D/g, ''); return d.length >= 10 ? 'tel:+90' + d.slice(-10) : ''; };
const RENK = {sozlesme: ['#E3F2F3', '#0E6F7E'], odeme: ['#F1EEFF', '#4B32C3'], giris: ['#FDECEC', '#C2373C']};
let surum = 0;

const CSS = `
.vd{background:#fff;border:1px solid #ECE6EA;border-radius:18px;padding:16px 18px;margin-bottom:18px;color:#1F2544}
.vd-bas{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}
.vd-bas h3{margin:0;font-size:17px}.vd-bas h3 span{font-size:13px;font-weight:700;background:#FBEAF1;color:#A23B62;border-radius:999px;padding:3px 10px;margin-left:6px}
.vd-rozet{font-size:12px;color:#6B7390}
.vd-satir{display:flex;gap:12px;align-items:center;justify-content:space-between;padding:11px 0;border-top:1px solid #F3EEF1;flex-wrap:wrap}
.vd-satir:first-of-type{border-top:0}
.vd-sol{display:flex;gap:10px;align-items:center;min-width:0;flex:1}
.vd-etiket{font-size:11.5px;font-weight:700;border-radius:999px;padding:3px 9px;white-space:nowrap}
.vd-satir strong{display:block;font-size:14px}.vd-satir small{display:block;font-size:12.5px;color:#6B7390}
.vd-dugmeler{display:flex;gap:6px;flex-wrap:wrap}
.vd-dugme{height:34px;padding:0 12px;border-radius:10px;border:1px solid #D8DCE9;background:#fff;color:#1F2544;font-family:inherit;font-weight:600;font-size:13px;cursor:pointer;display:inline-flex;align-items:center;text-decoration:none}
.vd-dugme.ana{background:#A23B62;border-color:#A23B62;color:#fff}
.vd-not{font-size:12.5px;color:#6B7390;margin:10px 0 0;line-height:1.5}
.vd details{margin-top:8px;font-size:13px;color:#4A5169}.vd summary{cursor:pointer;font-weight:700;color:#A23B62}
.vd-kural{display:flex;justify-content:space-between;gap:10px;padding:6px 0;border-top:1px solid #F3EEF1}
.vd-bos{font-size:13px;color:#6B7390;margin:8px 0 0}
.vd-liste{margin-top:8px}
`;
function stil() {
  if (document.getElementById('vdCss')) return;
  const s = document.createElement('style');
  s.id = 'vdCss';
  s.textContent = CSS;
  document.head.append(s);
}
function yetkili(api) {
  const s = api?.state;
  return !!s?.currentUser && (s.isAdmin || s.rol === 'kurucu_mudur');
}

async function veriYukle(api) {
  const {fb, db} = api;
  const s = api.state;
  const ayBasi = ayBaslangici();
  const [ozetSnap, akisSnap, isaretSnap] = await Promise.all([
    fb.getDocs(fb.collection(db, 'veliKatilim')),
    fb.getDocs(fb.query(fb.collection(db, 'veliKatilimAkisi'), fb.where('zaman', '>=', ayBasi))),
    fb.getDocs(fb.collection(db, 'veliDestekIsaretleri')).catch(() => ({docs: []}))
  ]);
  const ozetler = Object.fromEntries(ozetSnap.docs.map(d => [d.id, d.data() || {}]));
  const isaretler = Object.fromEntries(isaretSnap.docs.map(d => [d.id, d.data() || {}]));
  const aileListesi = aileler(s.ogrenciList || [], s.ayarListesi || {}, {
    aktifMi: (o, a) => (api.ogrenciDurum?.(o, a) || 'aktif') === 'aktif',
    gecikmisMi: (o, a) => { try { return a?.aidatAyarlari ? odemePlani(a).satirlar.some(r => r.gecikmis) : false; } catch { return false; } }
  });
  return destekListesi({aileListesi, ozetler, sayilar: ayinEkranSayilari(akisSnap.docs.map(d => d.data()), ayBasi), isaretler});
}

async function isaretle(api, satir, nasil) {
  const {fb, db} = api;
  try {
    await fb.setDoc(fb.doc(db, 'veliDestekIsaretleri', satir.anahtar), {
      tur: satir.tur, nasil, ogrenciId: satir.aile.ogrenciId, kim: String(api.state.currentUser?.email || '').toLowerCase(), zaman: fb.serverTimestamp()
    });
    return true;
  } catch (e) {
    console.warn('Destek işareti kaydedilemedi:', e?.code || e?.message);
    return false;
  }
}

export function panelDurdur() { surum++; }

export async function panelRender(kapId, api = window.PortalAPI) {
  const kap = document.getElementById(kapId);
  if (!kap) return;
  if (!yetkili(api)) { kap.innerHTML = ''; return; }
  stil();
  const benim = ++surum;
  kap.innerHTML = '<div class="vd"><p class="vd-bos">Destek gerekebilir listesi hazırlanıyor…</p></div>';
  let liste;
  try { liste = await veriYukle(api); } catch (e) {
    if (benim === surum) kap.innerHTML = `<div class="vd"><p class="vd-bos">Liste hazırlanamadı (${esc(e?.code || e?.message || '')}). Sayfayı yenileyip tekrar deneyin.</p></div>`;
    return;
  }
  if (benim !== surum || !kap.isConnected) return;
  const K = DESTEK_KURALLARI;
  kap.innerHTML = `<section class="vd" aria-label="Destek gerekebilir">
    <div class="vd-bas"><h3>Destek gerekebilir<span>${liste.length}</span></h3><span class="vd-rozet">Yalnız kurucu müdür görür · bu ay</span></div>
    <div class="vd-liste">${liste.length ? liste.map((s, i) => {
      const [z, y] = RENK[s.tur];
      const tel = telLinki(s.veli?.tel);
      return `<div class="vd-satir"><div class="vd-sol"><span class="vd-etiket" style="background:${z};color:${y}">${esc(s.etiket)}</span>
        <div><strong>${esc(s.kim)}</strong><small>${esc(s.metin)}</small></div></div>
        <div class="vd-dugmeler"><button type="button" class="vd-dugme" data-vd-kart="${i}">Öğrenci kartı</button>
        ${s.veli?.eposta ? `<button type="button" class="vd-dugme ana" data-vd-mesaj="${i}">Mesaj yaz</button>` : ''}
        ${tel ? `<a class="vd-dugme" href="${esc(tel)}" data-vd-ara="${i}">Ara</a>` : ''}</div></div>`;
    }).join('') : '<p class="vd-bos">Şu an listede kimse yok.</p>'}</div>
    <p class="vd-not">Bir sorun olduğu anlamına gelmez; kısa bir mesaj ya da telefon iyi gelebilir. Veliye otomatik bir şey gönderilmez. Mesaj yazınca ya da arayınca satır ${K.gizleGun} gün listeden çıkar.</p>
    <details><summary>Ne zaman listeye girer?</summary>
      <div class="vd-kural"><span>Sözleşme ve belgeler bölümü</span><b>Ayda ${K.sozlesmeAylik}+ açma</b></div>
      <div class="vd-kural"><span>Ödemeler sayfası</span><b>Ayda ${K.odemelerAylik}+ açma</b></div>
      <div class="vd-kural"><span>Hiç giriş yok (daha önce girmiş aile)</span><b>${K.girisYokGun} gün</b></div>
    </details>
  </section>`;
  const kaldir = el => { el.closest('.vd-satir')?.remove(); const say = kap.querySelector('.vd-bas h3 span'); if (say) say.textContent = String(kap.querySelectorAll('.vd-satir').length); };
  kap.querySelectorAll('[data-vd-kart]').forEach(b => b.onclick = () => window.openAyarModal?.(liste[Number(b.dataset.vdKart)].aile.ogrenciId));
  kap.querySelectorAll('[data-vd-mesaj]').forEach(b => b.onclick = async () => {
    const s = liste[Number(b.dataset.vdMesaj)];
    if (await isaretle(api, s, 'mesaj')) kaldir(b);
    window.veliyeMesajAc?.(s.veli.eposta);
  });
  kap.querySelectorAll('[data-vd-ara]').forEach(a => a.addEventListener('click', async () => {
    const s = liste[Number(a.dataset.vdAra)];
    if (await isaretle(api, s, 'arama')) kaldir(a);
  }));
}

// GİRİŞ SAYFASI · portal.bircicekkoleji.com açılış ekranı (#landing.gs)
// ─────────────────────────────────────────────────────────────────────
// 1) Hava şeridi: okulun konumu için sıradaki okul gününün havası ve kıyafet
//    önerisi (js/zeky-hava.js, Open-Meteo; istekte yalnız okulun koordinatı gider).
//    Yağmur, kar ya da soğukta yanındaki ZEKY yağmurluklu (orman) halini giyer.
//    Veri alınamazsa şerit hiç görünmez.
// 2) Telefonda kapı kartı ekrandan çıkınca altta "Portala giriş yap" çubuğu belirir.
// Firebase'e dokunmaz; giriş butonları index.html'deki showLoginModal()'ı çağırır.
// ─────────────────────────────────────────────────────────────────────

import { havaHazirla, havaDurumuMetni, havaIkonu, havaRengi } from './zeky-hava.js?v=1';

const kac = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Islak ya da soğuk günde ZEKY yağmurluğunu giyer.
export function zekyKiyafeti(ozet) {
  if (!ozet) return 'ogretmen';
  const islak = ozet.yagisOlasiligi >= 50 || ozet.yagisMm >= 1 || /Yağmur|Çisenti|Kar|Gök/.test(havaDurumuMetni(ozet.kod));
  return (islak || ozet.hisDusuk < 8) ? 'orman' : 'ogretmen';
}

export function havaSeridiHtml(bilgi) {
  const o = bilgi.ozet;
  const renk = havaRengi(o.kod);
  const oneriler = (bilgi.oneriler || []).slice(0, 3).join(', ');
  const kiyafet = zekyKiyafeti(o);
  return `
    <div class="gs-hava-simge" style="background:${renk.acik};color:${renk.renk}"><i data-lucide="${havaIkonu(o.kod)}"></i></div>
    <div>
      <b>${kac(bilgi.gun.etiket)} · ${o.enDusuk}°–${o.enYuksek}° ${kac(havaDurumuMetni(o.kod).toLocaleLowerCase('tr'))}</b>
      <span>${oneriler ? 'ZEKY öneriyor: ' + kac(oneriler) : kac(bilgi.yerAdi)}</span>
    </div>
    <img class="gs-hava-zeky" src="img/giris/zeky-${kiyafet}.webp" alt="" width="44" height="70">`;
}

async function havaSeridiKur() {
  const kap = document.getElementById('gsHava');
  if (!kap) return;
  try {
    const bilgi = await havaHazirla({});
    if (!bilgi) return;
    kap.innerHTML = havaSeridiHtml(bilgi);
    kap.hidden = false;
    if (window.lucide?.createIcons) window.lucide.createIcons();
  } catch (e) {
    console.warn('giriş sayfası: hava alınamadı', e);
  }
}

function yapiskanKur() {
  const kapi = document.getElementById('gsKapi');
  const cubuk = document.getElementById('gsYapiskan');
  if (!kapi || !cubuk || typeof IntersectionObserver !== 'function') return;
  const buton = cubuk.querySelector('button');
  new IntersectionObserver(([g]) => {
    const goster = !g.isIntersecting && g.boundingClientRect.top < 0;
    cubuk.classList.toggle('gorunur', goster);
    cubuk.setAttribute('aria-hidden', goster ? 'false' : 'true');
    if (buton) buton.tabIndex = goster ? 0 : -1;
  }).observe(kapi);
}

function baslat() {
  if (!document.getElementById('landing')?.classList.contains('gs')) return;
  if (window.lucide?.createIcons) window.lucide.createIcons();
  yapiskanKur();
  havaSeridiKur();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', baslat);
  else baslat();
}

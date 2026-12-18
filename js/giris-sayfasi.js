// GİRİŞ SAYFASI · portal.bircicekkoleji.com açılış ekranı (#landing.gs)
// ─────────────────────────────────────────────────────────────────────
// 1) Hava şeridi: okulun konumu için sıradaki okul gününün havası ve kıyafet
//    önerisi (js/zeky-hava.js, Open-Meteo; istekte yalnız okulun koordinatı gider).
//    ZEKY havaya göre giyinir: yağışta şemsiyeli, soğukta yağmurluklu, güzel havada öğretmen hali.
//    Veri alınamazsa şerit hiç görünmez.
// 2) Telefonda kapı kartı ekrandan çıkınca altta "Portala giriş yap" çubuğu belirir.
// 3) "Portalda neler var" yolu: durak noktalarından üç parçalı bir yol çizilir
//    (Okul yolu → Okulda bir gün → Veliler için), yazı yol boyunca akar.
//    ZEKY'nin arabası kaydırdıkça okul yolunda ilerler; okula varınca "puf" diye kaybolur ve
//    ZEKY yolun kalanını yürüyerek (kaydırırken adım atarak) gider, portalın kapısında durur;
//    "hareketi azalt" açıkken "Yolda" durağında park halinde bekler.
// Firebase'e dokunmaz; giriş butonları index.html'deki showLoginModal()'ı çağırır.
// ─────────────────────────────────────────────────────────────────────

import { havaHazirla, havaDurumuMetni, havaIkonu, havaRengi } from './zeky-hava.js?v=1';

const kac = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ZEKY havaya göre giyinir: yağışta şemsiye, soğukta yağmurluk, güzel havada öğretmen hali.
export function zekyKiyafeti(ozet) {
  if (!ozet) return 'semsiye';
  const islak = ozet.yagisOlasiligi >= 50 || ozet.yagisMm >= 1 || /Yağmur|Çisenti|Kar|Gök/.test(havaDurumuMetni(ozet.kod));
  if (islak) return 'semsiye';
  return ozet.hisDusuk < 8 ? 'orman' : 'ogretmen';
}

export function havaSeridiHtml(bilgi) {
  const o = bilgi.ozet;
  const renk = havaRengi(o.kod);
  const oneriler = (bilgi.oneriler || []).slice(0, 3).join(', ');
  return `
    <div class="gs-hava-simge" style="background:${renk.acik};color:${renk.renk}"><i data-lucide="${havaIkonu(o.kod)}"></i></div>
    <div>
      <b>${kac(bilgi.gun.etiket)} · ${o.enDusuk}°–${o.enYuksek}° ${kac(havaDurumuMetni(o.kod).toLocaleLowerCase('tr'))}</b>
      <span>${oneriler ? 'ZEKY öneriyor: ' + kac(oneriler) : kac(bilgi.yerAdi)}</span>
    </div>`;
}

async function havaSeridiKur() {
  const kap = document.getElementById('gsHava');
  if (!kap) return;
  try {
    const bilgi = await havaHazirla({});
    if (!bilgi) return;
    kap.innerHTML = havaSeridiHtml(bilgi);
    kap.hidden = false;
    const zeky = document.getElementById('gsHavaZeky');
    const kiyafet = zekyKiyafeti(bilgi.ozet);
    if (zeky && !zeky.src.includes('zeky-' + kiyafet + '.')) {
      zeky.src = 'img/giris/zeky-' + kiyafet + '.webp';
      zeky.alt = { semsiye: 'ZEKY sarı şemsiyesiyle', orman: 'ZEKY yağmurluğuyla', ogretmen: 'ZEKY önlüğüyle' }[kiyafet];
    }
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


// ─── Yol çizimi ─────────────────────────────────────────────────────
const YOL_ADLARI = { okul: 'Okul yolu', gun: 'Okulda bir gün', veli: 'Veliler için' };
const SVG_NS = 'http://www.w3.org/2000/svg';

// Noktalardan geçen yumuşak eğri (Catmull-Rom → kübik Bezier).
export function egriYolu(noktalar) {
  if (!noktalar.length) return '';
  const p = noktalar, n = p.length;
  let d = `M${p[0].x.toFixed(1)},${p[0].y.toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const p0 = p[i - 1] || p[i], p1 = p[i], p2 = p[i + 1], p3 = p[i + 2] || p2;
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += ` C${c1.x.toFixed(1)},${c1.y.toFixed(1)} ${c2.x.toFixed(1)},${c2.y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }
  return d;
}

// Duraklar arasına sağa-sola kıvrılan ara noktalar ekler (yol dümdüz inmesin).
export function kivrimEkle(noktalar, genlik, baslangicYon = 1) {
  const sonuc = [];
  let yon = baslangicYon;
  noktalar.forEach((n, i) => {
    sonuc.push(n);
    const s = noktalar[i + 1];
    if (!s) return;
    sonuc.push({ x: (n.x + s.x) / 2 + genlik * yon, y: (n.y + s.y) / 2 });
    yon = -yon;
  });
  return sonuc;
}

function yolKur() {
  const sahne = document.getElementById('gsYolSahne');
  const svg = document.getElementById('gsYolSvg');
  const araba = document.getElementById('gsAraba');
  const yuruyen = document.getElementById('gsYuruyen');
  const puf = document.getElementById('gsPuf');
  if (!sahne || !svg) return;
  let okuldaMi = null, adimSayaci = 0;
  const duraklar = [...sahne.querySelectorAll('.gs-durak')];
  const dar = () => window.matchMedia('(max-width: 900px)').matches;
  const azHareket = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let ornekler = [], cizim = 0;

  const merkez = (el) => {
    const s = sahne.getBoundingClientRect(), r = el.getBoundingClientRect();
    // Okul çiziminde yol binanın ortasına değil, bahçe kapısına (rampanın önü) varır.
    const oran = el.classList.contains('gs-nokta--okul') ? 0.86 : 0.5;
    return { x: r.left - s.left + r.width / 2, y: r.top - s.top + r.height * oran };
  };

  function ciz() {
    const genlik = dar() ? 12 : 58;
    const stil = getComputedStyle(sahne);
    svg.setAttribute('viewBox', `0 0 ${sahne.clientWidth} ${sahne.clientHeight}`);
    svg.textContent = '';
    ornekler = [];
    let yon = 1;
    for (const ad of ['okul', 'gun', 'veli']) {
      const parca = duraklar.filter(d => d.dataset.bas === ad || d.dataset.yol === ad && d.dataset.bas !== ad);
      const sirali = [...new Set(parca)].sort((a, b) => duraklar.indexOf(a) - duraklar.indexOf(b));
      const noktalar = sirali.map(d => merkez(d.querySelector('.gs-nokta')));
      if (noktalar.length < 2) continue;
      const d = egriYolu(kivrimEkle(noktalar, genlik, yon));
      if ((noktalar.length - 1) % 2) yon = -yon;
      const kimlik = 'gsYol-' + ad;
      const kenar = document.createElementNS(SVG_NS, 'path');
      kenar.setAttribute('d', d); kenar.setAttribute('class', 'yol-kenar');
      const zemin = document.createElementNS(SVG_NS, 'path');
      zemin.setAttribute('d', d); zemin.setAttribute('class', 'yol-zemin'); zemin.setAttribute('id', kimlik);
      zemin.style.stroke = stil.getPropertyValue('--yol-' + ad).trim();
      svg.append(kenar, zemin);
      const uzunluk = zemin.getTotalLength();
      const etiket = YOL_ADLARI[ad] + '   ·   ';
      const yazi = document.createElementNS(SVG_NS, 'text');
      yazi.setAttribute('class', 'yol-yazi');
      yazi.style.fill = stil.getPropertyValue('--yol-' + ad + '-yazi').trim();
      const tp = document.createElementNS(SVG_NS, 'textPath');
      tp.setAttribute('href', '#' + kimlik);
      tp.setAttribute('startOffset', '40');
      tp.textContent = etiket.repeat(Math.max(1, Math.ceil(uzunluk / (etiket.length * 7.2))));
      yazi.append(tp);
      svg.append(yazi);
      // Arabanın izleyeceği noktalar: üç parçanın tamamı, evden portalın kapısına kadar.
      const adim = Math.max(60, Math.round(uzunluk / 12));
      for (let i = 0; i <= adim; i++) {
        const pt = zemin.getPointAtLength(uzunluk * i / adim);
        ornekler.push({ x: pt.x, y: pt.y, yol: ad });
      }
    }
    arabaYerlestir();
  }

  function arabaYerlestir() {
    if (!araba || !ornekler.length) return;
    let hedef, egim = 0;
    if (azHareket()) {
      // Hareket istemeyenlerde araba "Yolda" durağında park halinde bekler.
      hedef = merkez(sahne.querySelector('.gs-durak-icerik--araba')?.closest('.gs-durak')?.querySelector('.gs-nokta') || sahne);
    } else {
      const s = sahne.getBoundingClientRect();
      const cizgi = window.innerHeight * (dar() ? 0.6 : 0.5) - s.top;   // ekrandaki izleme çizgisi, sahne koordinatında
      const i = ornekler.findIndex(o => o.y >= cizgi);
      const j = i < 0 ? ornekler.length - 1 : Math.max(0, i);
      hedef = cizgi < ornekler[0].y ? ornekler[0] : ornekler[j];
      // Yolun kıvrımına göre araba hafifçe yana yatar.
      const once = ornekler[Math.max(0, j - 2)], sonra = ornekler[Math.min(ornekler.length - 1, j + 2)];
      const dy = sonra.y - once.y;
      if (dy > 0) egim = Math.max(-12, Math.min(12, -Math.atan2(sonra.x - once.x, dy) * 180 / Math.PI * 0.5));
    }
    const yarim = araba.offsetWidth / 2;
    araba.style.left = Math.max(hedef.x, yarim + 2) + 'px';   // telefonda ekrandan taşmasın
    araba.style.top = hedef.y + 'px';
    araba.style.setProperty('--egim', egim.toFixed(1) + 'deg');
    araba.classList.add('hazir');

    // Okula varınca araba "puf" diye kaybolur, ZEKY yürüyerek devam eder (geri çıkınca tersine).
    const okulda = !azHareket() && !!hedef.yol && hedef.yol !== 'okul';
    if (yuruyen) {
      yuruyen.style.left = Math.max(hedef.x, yuruyen.offsetWidth / 2 + 2) + 'px';
      yuruyen.style.top = hedef.y + 'px';
      yuruyen.classList.toggle('gorunur', okulda);
    }
    araba.classList.toggle('gizli', okulda);
    if (okuldaMi !== null && okuldaMi !== okulda && puf) {
      const kapi = [...ornekler].reverse().find(o => o.yol === 'okul') || hedef;
      puf.style.left = kapi.x + 'px';
      puf.style.top = kapi.y + 'px';
      puf.classList.remove('pat');
      void puf.offsetWidth;   // animasyonu baştan oynatmak için
      puf.classList.add('pat');
    }
    okuldaMi = okulda;
  }

  const yenidenCiz = () => { cancelAnimationFrame(cizim); cizim = requestAnimationFrame(ciz); };
  yenidenCiz();
  window.addEventListener('resize', yenidenCiz);
  if (typeof ResizeObserver === 'function') new ResizeObserver(yenidenCiz).observe(sahne);
  sahne.querySelectorAll('img').forEach(img => { if (!img.complete) img.addEventListener('load', yenidenCiz, { once: true }); });
  document.fonts?.ready?.then(yenidenCiz);
  let bekleyen = false;
  window.addEventListener('scroll', () => {
    if (bekleyen) return; bekleyen = true;
    requestAnimationFrame(() => { bekleyen = false; arabaYerlestir(); });
    if (yuruyen && okuldaMi) {
      yuruyen.classList.add('yuruyor');
      clearTimeout(adimSayaci);
      adimSayaci = setTimeout(() => yuruyen.classList.remove('yuruyor'), 260);
    }
  }, { passive: true });
}

function baslat() {
  if (!document.getElementById('landing')?.classList.contains('gs')) return;
  if (window.lucide?.createIcons) window.lucide.createIcons();
  yapiskanKur();
  yolKur();
  havaSeridiKur();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', baslat);
  else baslat();
}

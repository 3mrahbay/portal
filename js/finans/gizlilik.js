// ═══════════════════════════════════════════════════════════════
// RAKAM GİZLİLİĞİ — Özet (ana sayfa) ve Muhasebe ekranlarında para
// tutarları varsayılan olarak bulanık gelir; göz düğmesiyle açılır.
// Sayfa yenilenince yeniden gizlenir. Açık pencereler (dialog) etkilenmez:
// bir kaydı kullanıcı kendisi açtıysa tutarı görür.
// Yalnızca görünüm: hiçbir veri değiştirilmez.
// ═══════════════════════════════════════════════════════════════
const KAPSAM = '#tab-finans, .ozet-v2, [data-rg-kapsam]';
// Para metni: ₺ / TL ve en az bir rakam ("₺37.000,00", "45,3 bin ₺", "1.200 TL")
export const paraMetniMi = t => /\d/.test(t || '') && /₺|\bTL\b/.test(t || '');

const GOZ = '<svg class="rg-ikon rg-goz" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
const KAPALI = '<svg class="rg-ikon rg-kapali" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 5.1A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7a10 10 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';

// Göz düğmesi. kucuk: yalnız ikon
export function rgDugme({kucuk = false} = {}) {
  return `<button type="button" class="rg-dugme${kucuk ? ' rg-kucuk' : ''}" data-rg aria-label="Tutarları göster ya da gizle" title="Tutarları göster / gizle">${KAPALI}${GOZ}${kucuk ? '' : '<span class="rg-yazi-goster">Tutarları göster</span><span class="rg-yazi-gizle">Tutarları gizle</span>'}</button>`;
}

export function gizliMi() { return document.documentElement.classList.contains('rakam-gizli'); }
export function rgDegistir(gizle = !gizliMi()) {
  document.documentElement.classList.toggle('rakam-gizli', gizle);
  document.querySelectorAll('[data-rg]').forEach(b => b.setAttribute('aria-pressed', String(!gizle)));
}

// Kapsamdaki metinlerden para içerenleri işaretle (bulanıklık CSS ile)
export function isaretle(kok) {
  if (!kok || kok.nodeType !== 1) return;
  const w = document.createTreeWalker(kok, NodeFilter.SHOW_TEXT), sarilacak = [];
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const el = n.parentElement;
    if (!el || el.classList.contains('rg') || el.closest('.rg') || !paraMetniMi(n.nodeValue)) continue;
    if (el.closest('dialog, .rg-dugme, input, textarea, select, option, script, style')) continue;
    if (el.tagName === 'TD' || el.tagName === 'TH') sarilacak.push(n); // tablo hücresinde filter çalışmaz → metni sar
    else el.classList.add('rg');
  }
  for (const n of sarilacak) { const sp = document.createElement('span'); sp.className = 'rg'; n.replaceWith(sp); sp.append(n); }
}

function css() {
  if (document.getElementById('rgCss')) return;
  const st = document.createElement('style'); st.id = 'rgCss';
  st.textContent = `html.rakam-gizli .rg,html.rakam-gizli :is(#tab-finans,.ozet-v2,[data-rg-kapsam]) :is(.ogg-bar small,.ogg-net,.ogg-mini b,.od-hucre small,.fm-hucre small,.mo-tuval canvas,#finansAltPanelWrap canvas):not(dialog *){filter:blur(7px);user-select:none;-webkit-user-select:none;transition:filter .2s}
html.rakam-gizli :is(#tab-finans,.ozet-v2,[data-rg-kapsam]) canvas:not(dialog *){filter:blur(9px)}
.rg-dugme{display:inline-flex;align-items:center;gap:7px;font:inherit;font-size:12.5px;font-weight:700;color:#3d4250;background:#fff;border:1px solid #dfe2ec;border-radius:999px;padding:6px 12px 6px 10px;cursor:pointer;white-space:nowrap;line-height:1}
.rg-dugme:hover{background:#f4f5fa}.rg-dugme:focus-visible{outline:2px solid #3b3fb6;outline-offset:2px}
.rg-dugme.rg-kucuk{padding:6px;width:32px;height:32px;justify-content:center}
.rg-ikon{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex:none}
.rg-goz,.rg-yazi-goster{display:none}.rg-kapali,.rg-yazi-gizle{display:inline}
html.rakam-gizli .rg-goz,html.rakam-gizli .rg-yazi-goster{display:inline}html.rakam-gizli .rg-kapali,html.rakam-gizli .rg-yazi-gizle{display:none}

.kpi-head .rg-dugme{margin-left:auto}
@media(max-width:560px){.ozet-panel-head .rg-dugme span{display:none!important}.ozet-panel-head .rg-dugme{padding:6px;width:32px;height:32px;justify-content:center}}
html.rakam-gizli .rg-dugme{color:#fff;background:#1f2559;border-color:#1f2559}html.rakam-gizli .rg-dugme:hover{background:#2b3270}`;
  document.head.append(st);
}

// Bir kez kurulur: varsayılan gizli, düğmeler, sonradan çizilen içerikler
export function rgKur() {
  css();
  if (window.__rgKurulu) return;
  window.__rgKurulu = true;
  if (!window.__rgAcildi) document.documentElement.classList.add('rakam-gizli');
  document.addEventListener('click', e => { if (e.target.closest?.('[data-rg]')) { e.preventDefault(); rgDegistir(); window.__rgAcildi = !gizliMi(); } });
  document.querySelectorAll(KAPSAM).forEach(isaretle);
  let bekleyen = new Set(), zaman = 0;
  const isle = () => { zaman = 0; const liste = [...bekleyen]; bekleyen = new Set(); for (const el of liste) if (el.isConnected) isaretle(el); };
  new MutationObserver(kayitlar => {
    for (const k of kayitlar) {
      const hedef = k.target.nodeType === 1 ? k.target : k.target.parentElement;
      if (!hedef) continue;
      const kap = hedef.closest(KAPSAM) ? hedef : null;
      if (kap) bekleyen.add(kap);
      else for (const n of k.addedNodes) if (n.nodeType === 1 && (n.matches(KAPSAM) || n.querySelector(KAPSAM))) bekleyen.add(n.matches(KAPSAM) ? n : n.querySelector(KAPSAM));
    }
    if (bekleyen.size && !zaman) zaman = requestAnimationFrame(isle);
  }).observe(document.body, {childList: true, subtree: true, characterData: true});
}

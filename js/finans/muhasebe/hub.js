// ═══════════════════════════════════════════════════════════════
// MUHASEBE — tek çatı (sol menü › Muhasebe)
// Özet · Ödemeler · Faturalar · Gelir & Gider · Talepler · Raporlar
// Ödemeler ve Faturalar burada açılır; sol menüdeki kısayolları da buraya gelir.
// Gelir & Gider, Talepler ve Raporlar şimdilik eski ekranları gösterir
// (index.html › #finansAltPanelWrap); yenileri geldikçe buradan değişir.
// ═══════════════════════════════════════════════════════════════
import {esc} from '../core.js?v=290';
import {rgDugme,rgKur} from '../gizlilik.js?v=1';
import {odemeYetkili} from '../odemeler/cekirdek.js?v=5';
import {yetkili as faturaYetkili} from '../invoices/sayfa.js?v=264';

export const SEKMELER = [
  {kod: 'ozet', ad: 'Özet', ikon: 'layout-dashboard', renk: 'indigo'},
  {kod: 'odemeler', ad: 'Ödemeler', ikon: 'banknote', renk: 'teal', yetki: 'odeme'},
  {kod: 'faturalar', ad: 'Faturalar', ikon: 'receipt', renk: 'mor', yetki: 'fatura'},
  {kod: 'gelirgider', ad: 'Gelir & Gider', ikon: 'scale', renk: 'mercan', alt: [['giderler', 'Giderler'], ['gelirler', 'Gelirler'], ['ozet', 'Cari hesaplar & banka']]},
  {kod: 'talepler', ad: 'Talepler', ikon: 'inbox', renk: 'amber', alt: [['bekleyen', 'Veli ödeme bildirimleri'], ['giderTalep', 'Gider talepleri & fişler'], ['talepler', 'Kredi kartı talepleri']]},
  {kod: 'raporlar', ad: 'Raporlar', ikon: 'file-spreadsheet', renk: 'gri', alt: [['raporlarAlt', 'Raporlar']]}
];
// Talepler alt sekmesi kısa adları (özetteki kuyruk kartlarından gelir)
const ALT_KISA = {bildirim: 'bekleyen', fis: 'giderTalep', kk: 'talepler'};

function css() {
  if (document.getElementById('muhasebeCss')) return;
  const l = document.createElement('link'); l.id = 'muhasebeCss'; l.rel = 'stylesheet';
  l.href = new URL('./muhasebe.css?v=3', import.meta.url).href; document.head.append(l);
}
const lucide = el => { try { window.lucideYenile ? window.lucideYenile(el) : window.lucide?.createIcons?.(); } catch (_) {} };

export async function muhasebeHub(root, ctx) {
  root.setAttribute('data-rg-kapsam', ''); rgKur();
  css();
  if (root._hub) { root._hub.ac(window._muhasebeHedef || root._hub.aktif); window._muhasebeHedef = null; return root._hub; }
  const izin = {odeme: odemeYetkili(ctx), fatura: faturaYetkili(ctx)};
  const sekmeler = SEKMELER.filter(s => !s.yetki || izin[s.yetki]);
  const sayfa = root.closest('.tab-panel') || document;
  const eski = {wrap: document.getElementById('finansAltPanelWrap'), donem: document.getElementById('finansEskiDonem')};
  root.classList.add('mh-kok');
  root.innerHTML = `<nav class="mh-nav" aria-label="Muhasebe bölümleri">${sekmeler.map(s => `<button type="button" data-mh="${s.kod}" data-renk="${s.renk}" aria-pressed="false"><i data-lucide="${s.ikon}" aria-hidden="true"></i><span>${esc(s.ad)}</span><b class="mh-rozet" data-rozet="${s.kod}" hidden></b></button>`).join('')}<span class="mh-rg">${rgDugme()}</span></nav>
    <div class="mh-altnav" hidden></div>
    ${sekmeler.filter(s => !s.alt).map(s => `<section class="mh-panel" data-panel="${s.kod}" hidden></section>`).join('')}`;
  sayfa.classList?.add('mh-aktif');
  lucide(root);
  const yuklu = new Set();
  const hub = {
    aktif: 'ozet', ctx,
    // hedef: "odemeler", "talepler:fis", "odemeler:elle" …
    async ac(hedef = 'ozet') {
      let [kod, alt] = String(hedef || 'ozet').split(':');
      const s = sekmeler.find(x => x.kod === kod) || sekmeler[0];
      kod = s.kod; hub.aktif = kod;
      root.querySelectorAll('[data-mh]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mh === kod)));
      root.dataset.renk = s.renk;
      root.querySelectorAll('.mh-panel').forEach(p => { p.hidden = p.dataset.panel !== kod; });
      const altnav = root.querySelector('.mh-altnav');
      const eskiGoster = !!s.alt;
      if (eski.wrap) eski.wrap.hidden = !eskiGoster;
      if (eski.donem) eski.donem.hidden = !eskiGoster || kod === 'talepler';
      if (eskiGoster) {
        const secili = s.alt.find(([k]) => k === (ALT_KISA[alt] || alt))?.[0] || hub.altSecim?.[kod] || s.alt[0][0];
        hub.altSecim = {...hub.altSecim, [kod]: secili};
        altnav.hidden = s.alt.length < 2;
        altnav.innerHTML = s.alt.map(([k, ad]) => `<button type="button" data-alt="${k}" aria-pressed="${k === secili}">${esc(ad)}</button>`).join('') + '<span class="mh-eski-not">Bu bölüm yeni tasarıma taşınıyor</span>';
        altnav.querySelectorAll('[data-alt]').forEach(b => b.onclick = () => hub.ac(kod + ':' + b.dataset.alt));
        try { await window.finansEskiAc?.(secili); } catch (e) { console.warn('Eski muhasebe paneli:', e); }
        return;
      }
      altnav.hidden = true;
      const panel = root.querySelector(`[data-panel="${kod}"]`);
      const pctx = {...ctx, basliksiz: true, git: h => hub.ac(h), acilis: alt ? {alt} : null};
      if (!yuklu.has(kod) || (kod !== 'ozet' && alt)) {
        yuklu.add(kod);
        try {
          if (kod === 'ozet') { const m = await import('./ozet.js?v=8'); await m.muhasebeOzetSayfasi(panel, {...pctx, rozetler: r => hub.rozetler(r)}); }
          else if (kod === 'odemeler') { const m = await import('../odemeler/sayfa.js?v=11'); await m.odemelerSayfasi(panel, pctx); }
          else if (kod === 'faturalar') { const m = await import('../invoices/sayfa.js?v=264'); await m.faturalarSayfasi(panel, pctx); }
        } catch (e) { yuklu.delete(kod); panel.textContent = 'Bölüm yüklenemedi: ' + e.message; }
      } else if (kod === 'ozet') panel._yenile?.();
    },
    // Özetten gelen sayılar menü rozetlerine yazılır
    rozetler(r = {}) {
      for (const [k, n] of Object.entries(r)) { const b = root.querySelector(`[data-rozet="${k}"]`); if (b) { b.hidden = !n; b.textContent = n > 99 ? '99+' : String(n); } }
    }
  };
  root.querySelectorAll('[data-mh]').forEach(b => b.onclick = () => hub.ac(b.dataset.mh));
  root._hub = hub;
  await hub.ac(window._muhasebeHedef || 'ozet');
  window._muhasebeHedef = null;
  return hub;
}

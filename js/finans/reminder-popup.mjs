export const MUHASEBE_ZEKY_GORSELI = "https://portal.bircicekkoleji.com/img/giris/zeky-hesap.webp?v=2";

export function odemeHatirlatmaHedefi(deger, taban = 'https://portal.bircicekkoleji.com/') {
  try {
    if (!/^veli-odeme\.html\?[^#]+$/.test(deger || '')) return null;
    const url = new URL(deger, taban), q = url.searchParams;
    const ogrenciId = q.get('ogrenci'), donem = q.get('donem'), kalem = q.get('kalem');
    if (!/^[\w-]{1,100}$/.test(ogrenciId || '') || !/^\d{4}-\d{4}$/.test(donem || '')
        || !/^[\w-]{1,100}$/.test(kalem || '') || ['ogrenci','donem','kalem'].some(k => q.getAll(k).length !== 1)) return null;
    return { ogrenciId, donem, kalem, href: url.href, test: q.get('test') === '1' };
  } catch (_) { return null; }
}

export function odemeHatirlatmaPenceresi({ account, isActive = () => true, onOpen, doc = globalThis.document }) {
  const seen = new Set();
  let current = null;
  return function goster(records) {
    if (!doc?.body || current || !isActive() || doc.visibilityState === 'hidden') return;
    const items = records.filter(r => r.tip === 'odeme_hatirlatma' && r.aliciEmail === account
      && r.okundu !== true && !r._pendingWrites && r.id && !seen.has(r.id));
    const next = items.map(item => ({item, hedef:odemeHatirlatmaHedefi(item.hedefSayfa)})).find(({item, hedef}) => {
      if (!hedef) return false;
      try { return !localStorage.getItem('odeme-popup:' + account + ':' + item.id); }
      catch (_) { return true; }
    });
    if (!next) return;
    const {item, hedef} = next;
    const dialog = doc.createElement('dialog');
    dialog.setAttribute('aria-label','Muhasebe · Ödeme hatırlatması');
    dialog.style.cssText = 'max-width:min(90vw,440px);border:1px solid #d1ddd5;border-radius:16px;padding:24px;color:#20382a';
    const mascot = doc.createElement('img');
    mascot.src = MUHASEBE_ZEKY_GORSELI;
    mascot.alt = 'Hesap makinesi tutan ZEKY';
    mascot.style.cssText = 'display:block;width:64px;height:auto;max-height:104px;object-fit:contain;margin:0 auto 12px';
    mascot.addEventListener('error', () => mascot.remove(), { once:true });
    const title = doc.createElement('h2'), body = doc.createElement('p'), close = doc.createElement('button'), open = doc.createElement('button');
    title.textContent = hedef.test ? 'Muhasebe · Ödeme hatırlatması testi' : 'Muhasebe · Ödeme hatırlatması';
    body.textContent = String(item.metin || '');
    body.style.whiteSpace = 'pre-line';
    close.type = open.type = 'button';
    close.textContent = 'Kapat';
    open.textContent = 'Ödeme Bildir';
    open.style.marginInlineStart = '12px';
    close.onclick = () => dialog.close();
    open.onclick = () => { if (!isActive()) return; dialog.close(); onOpen(hedef); };
    dialog.addEventListener('close', () => { dialog.remove(); current = null; }, { once:true });
    dialog.append(mascot, title, body, close, open);
    doc.body.append(dialog);
    current = dialog;
    dialog.showModal();
    seen.add(item.id);
    try { localStorage.setItem('odeme-popup:' + account + ':' + item.id, '1'); } catch (_) {}
  };
}

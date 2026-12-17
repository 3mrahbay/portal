// ══════════════════════════════════════════════════════════════
// YÖNETİM › PERSONEL TAKİBİ (Özlük › Takip sekmesi)
// Yalnız kurucu müdür ve müdür. Onay bekleyenler, bu hafta dikkat ve kurallar.
// Giriş düzeltmesi burada onaylanır: puantaja giriş hareketi + düzeltme izi +
// personelGunlukYanit kararı aynı işlemde yazılır. İzin ve evrak, kendi
// ekranlarında (Özlük › İzinler, özlük dosyası) karara bağlanır.
// ══════════════════════════════════════════════════════════════
import {takipOzeti, haftaninGunleri, haftaBasligi, girisDuzeltmeKaydi, KURALLAR} from '../js/personel-takip-core.js?v=1';
import {okulGunu} from '../js/personel-puantaj-core.js?v=1';
import {evrakListesi, belgeDeposu, arsivAcik} from '../js/personel-ozluk-belge-veri.mjs?v=3';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const ETIKET = {giris: ['Giriş düzeltme', '#EEF2FF', '#3730A3'], izin: ['İzin', '#ECFDF3', '#166534'], evrak: ['Evrak', '#FFF7E6', '#9A5B00']};
let surum = 0;

const CSS = `
.pt{--pt-ana:#A23B62;--pt-acik:#FBEAF1;--pt-sinir:#ECE6EA;--pt-yazi:#1F2544;--pt-soluk:#6B7390;display:flex;flex-direction:column;gap:14px;color:var(--pt-yazi)}
.pt-ust{display:flex;justify-content:space-between;align-items:flex-end;gap:10px;flex-wrap:wrap}
.pt-ust h3{margin:0;font-size:20px}.pt-ust p{margin:3px 0 0;font-size:13px;color:var(--pt-soluk)}
.pt-rozet{font-size:12px;font-weight:600;background:var(--pt-acik);color:var(--pt-ana);border-radius:999px;padding:4px 10px}
.pt-kpi{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
@media(max-width:760px){.pt-kpi{grid-template-columns:repeat(2,minmax(0,1fr))}}
.pt-kpi div{background:#fff;border:1px solid var(--pt-sinir);border-radius:14px;padding:12px 14px}
.pt-kpi b{display:block;font-size:26px;color:var(--pt-ana)}.pt-kpi span{font-size:12.5px;color:var(--pt-soluk)}
.pt-iki{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:14px;align-items:start}
@media(max-width:900px){.pt-iki{grid-template-columns:1fr}}
.pt-kart{background:#fff;border:1px solid var(--pt-sinir);border-radius:16px;padding:14px 16px}
.pt-kart h4{margin:0 0 8px;font-size:15px}
.pt-satir{display:flex;gap:10px;align-items:center;justify-content:space-between;padding:10px 0;border-top:1px solid #F3EEF1;flex-wrap:wrap}
.pt-satir:first-of-type{border-top:0}
.pt-satir .pt-sol{display:flex;gap:10px;align-items:center;min-width:0;flex:1}
.pt-etiket{font-size:11.5px;font-weight:700;border-radius:999px;padding:3px 9px;white-space:nowrap}
.pt-satir strong{display:block;font-size:14px}.pt-satir small{display:block;font-size:12.5px;color:var(--pt-soluk)}
.pt-dugmeler{display:flex;gap:6px;flex-wrap:wrap}
.pt-dugme{height:34px;padding:0 12px;border-radius:10px;border:1px solid #D8DCE9;background:#fff;color:var(--pt-yazi);font:600 13px inherit;font-family:inherit;cursor:pointer}
.pt-dugme.ana{background:var(--pt-ana);border-color:var(--pt-ana);color:#fff}
.pt-dugme:disabled{opacity:.6;cursor:wait}
.pt-bos{font-size:13px;color:var(--pt-soluk);margin:4px 0}
.pt-kural{display:flex;justify-content:space-between;gap:10px;padding:7px 0;border-top:1px solid #F3EEF1;font-size:13px}
.pt-kural:first-of-type{border-top:0}.pt-kural b{white-space:nowrap}
.pt-not{font-size:12.5px;color:var(--pt-soluk);margin:6px 0 0}
.pt-hata{color:#B42318;font-size:13px}
`;
function stil() {
  if (document.getElementById('ptCss')) return;
  const s = document.createElement('style');
  s.id = 'ptCss';
  s.textContent = CSS;
  document.head.append(s);
}

async function veriYukle(api, personeller) {
  const {fb, db} = api;
  const bugun = okulGunu(new Date());
  const gunler = haftaninGunleri(bugun);
  const aktif = personeller.filter(p => p.durum !== 'arsiv' && p.durum !== 'pasif' && p.aktif !== false);
  const puantajGun = t => fb.getDocs(fb.query(fb.collection(db, 'puantaj'), fb.where('tarih', '==', t))).then(s => s.docs.map(d => d.data())).catch(() => []);
  const [yanitlar, izinler, puantajlar, ayar, arsiv] = await Promise.all([
    fb.getDocs(fb.query(fb.collection(db, 'personelGunlukYanit'), fb.where('giris.duzeltme', '==', 'bekliyor'))).then(s => s.docs.map(d => ({id: d.id, ...d.data()}))).catch(() => []),
    fb.getDocs(fb.collection(db, 'izinTalepleri')).then(s => s.docs.map(d => ({id: d.id, ...d.data()}))).catch(() => []),
    Promise.all(gunler.map(puantajGun)),
    fb.getDoc(fb.doc(db, 'ayarlar', 'personelGerekliEvrak')).then(s => s.exists() ? s.data() : null).catch(() => null),
    arsivAcik(api).catch(() => false)
  ]);
  const belgeler = {};
  if (arsiv) {
    await Promise.all(aktif.map(p => belgeDeposu(api, p.email, true).listele().then(l => { belgeler[p.email] = l; }).catch(() => {})));
  }
  const puantaj = Object.fromEntries(gunler.map((g, i) => [g, puantajlar[i]]));
  return {bugun, gunler, aktif, arsiv, ozet: takipOzeti({personeller: aktif, yanitlar, izinler, puantaj, belgeler, evrakListesi: evrakListesi(ayar), bugun}), yanitlar};
}

async function girisKarar(api, kayit, karar, personeller) {
  const {fb, db} = api;
  const actor = String(api.state.currentUser?.email || '').toLowerCase();
  const yanitRef = fb.doc(db, 'personelGunlukYanit', kayit.id);
  const p = personeller.find(x => x.email === kayit.email);
  const ad = p?.adSoyad || kayit.ad;
  await fb.runTransaction(db, async tx => {
    const y = await tx.get(yanitRef);
    if (!y.exists() || y.data()?.giris?.duzeltme !== 'bekliyor') throw new Error('Bu istek zaten karara bağlanmış. Listeyi yenileyin.');
    const giris = y.data().giris;
    if (karar === 'onaylandi') {
      const k = girisDuzeltmeKaydi({email: kayit.email, ad, tarih: kayit.tarih, saat: giris.gelisSaati, actor});
      const hRef = fb.doc(db, 'puantaj', k.id), izRef = fb.doc(db, 'puantajDuzeltmeleri', k.id);
      const mevcut = await tx.get(hRef);
      if (!mevcut.exists()) {
        tx.set(hRef, k.hareket);
        tx.set(izRef, {...k.iz, olusturuldu: fb.serverTimestamp()});
      }
    }
    tx.update(yanitRef, {'giris.duzeltme': karar, 'giris.karar': {kim: actor, zaman: new Date().toISOString()}, guncelleme: new Date().toISOString()});
  });
}

export function panelDurdur() { surum++; }

export async function panelRender(kok, api, personeller, {izinlereGit, dosyaAc} = {}) {
  if (!kok) return;
  stil();
  const benim = ++surum;
  kok.innerHTML = '<p class="pt-bos">Personel takibi yükleniyor…</p>';
  let v;
  try { v = await veriYukle(api, personeller); } catch (e) {
    if (benim === surum) kok.innerHTML = `<p class="pt-hata">Veriler yüklenemedi: ${esc(e?.message || '')}</p>`;
    return;
  }
  if (benim !== surum || !kok.isConnected) return;
  const o = v.ozet;
  const onayHtml = o.onay.length ? o.onay.map((s, i) => {
    const [et, z, y] = ETIKET[s.tur];
    const dugme = s.tur === 'giris'
      ? `<button type="button" class="pt-dugme" data-pt-red="${i}">Reddet</button><button type="button" class="pt-dugme ana" data-pt-onay="${i}">Onayla</button>`
      : s.tur === 'izin' ? `<button type="button" class="pt-dugme" data-pt-izin>İzinlerde aç</button>`
        : `<button type="button" class="pt-dugme ana" data-pt-dosya="${esc(s.email)}">Gör ve onayla</button>`;
    return `<div class="pt-satir"><div class="pt-sol"><span class="pt-etiket" style="background:${z};color:${y}">${et}</span><div><strong>${esc(s.ad)}</strong><small>${esc(s.metin)}</small></div></div><div class="pt-dugmeler">${dugme}</div></div>`;
  }).join('') : '<p class="pt-bos">Onayınızı bekleyen bir şey yok.</p>';
  const dikkatHtml = o.dikkat.length ? o.dikkat.map(d => `<div class="pt-satir"><div class="pt-sol"><div><strong>${esc(d.ad)}</strong><small>${esc(d.metin)}</small></div></div>
      ${d.tur.startsWith('evrak') ? `<div class="pt-dugmeler"><button type="button" class="pt-dugme" data-pt-dosya="${esc(d.email)}">Özlük dosyası</button></div>` : ''}</div>`).join('')
    : '<p class="pt-bos">Bu hafta dikkat gerektiren bir durum yok.</p>';
  kok.innerHTML = `<div class="pt">
    <div class="pt-ust"><div><h3>Personel takibi</h3><p>${esc(haftaBasligi(v.gunler))} haftası · ${o.kisiSayisi} personel</p></div><span class="pt-rozet">Yalnız kurucu müdür ve müdür görür</span></div>
    <div class="pt-kpi">
      <div><b>${o.kpi.onay}</b><span>Onayınızı bekliyor</span></div>
      <div><b>${o.kpi.sureDolacak}</b><span>Süresi dolan ya da dolacak belge</span></div>
      <div><b>${o.kpi.eksikEvrak}</b><span>Eksik evrakı olan personel</span></div>
      <div><b>${o.kpi.molasiz}</b><span>Bu hafta ${KURALLAR.haftalikMolasizGun}+ gün mola kaydı yok</span></div>
    </div>
    <p class="pt-hata" role="alert" data-pt-mesaj></p>
    <div class="pt-iki">
      <div class="pt-kart"><h4>Onayınızı bekliyor</h4>${onayHtml}</div>
      <div style="display:flex;flex-direction:column;gap:14px">
        <div class="pt-kart"><h4>Bu hafta dikkat</h4>${dikkatHtml}</div>
        <div class="pt-kart"><h4>Kurallar</h4>
          <div class="pt-kural"><span>Giriş yoksa sor</span><b>${KURALLAR.girisSaati}</b></div>
          <div class="pt-kural"><span>Mola yoksa hatırlat</span><b>${KURALLAR.molaSaati}</b></div>
          <div class="pt-kural"><span>Haftada mola kaydı olmayan gün</span><b>${KURALLAR.haftalikMolasizGun} gün → çalışan + yönetim</b></div>
          <div class="pt-kural"><span>Adli sicil kaydı</span><b>6 ayda bir · 15 gün önce</b></div>
          <div class="pt-kural"><span>Sağlık raporu</span><b>Yılda bir · 30 gün önce</b></div>
          ${v.arsiv ? '' : '<p class="pt-not">Belge arşivi etkin olmadığı için evrak bilgisi gösterilemiyor.</p>'}
        </div>
      </div>
    </div></div>`;
  const mesaj = m => { const el = kok.querySelector('[data-pt-mesaj]'); if (el) el.textContent = m; };
  kok.querySelectorAll('[data-pt-izin]').forEach(b => b.onclick = () => izinlereGit?.());
  kok.querySelectorAll('[data-pt-dosya]').forEach(b => b.onclick = () => dosyaAc?.(b.dataset.ptDosya, b));
  kok.querySelectorAll('[data-pt-onay],[data-pt-red]').forEach(b => b.onclick = async () => {
    const kayit = o.onay[Number(b.dataset.ptOnay ?? b.dataset.ptRed)];
    const karar = b.dataset.ptOnay != null ? 'onaylandi' : 'reddedildi';
    b.closest('.pt-dugmeler').querySelectorAll('button').forEach(x => x.disabled = true);
    try {
      await girisKarar(api, kayit, karar, personeller);
      api.toast?.(karar === 'onaylandi' ? `✓ ${kayit.ad} · giriş ${kayit.saat} puantaja yazıldı` : `${kayit.ad} · düzeltme isteği reddedildi`);
      panelRender(kok, api, personeller, {izinlereGit, dosyaAc});
    } catch (e) {
      mesaj(e?.code === 'permission-denied' ? 'Bu işlem için yetkiniz yok. Puantaja giriş yazmayı kurucu müdür yapabilir.' : (e?.message || 'Kaydedilemedi.'));
      b.closest('.pt-dugmeler').querySelectorAll('button').forEach(x => x.disabled = false);
    }
  });
}

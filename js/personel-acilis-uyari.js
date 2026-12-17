// ══════════════════════════════════════════════════════════════
// PERSONEL AÇILIŞ UYARILARI (bayrak: personelAcilisUyarilari)
// Portal açıkken ve her açılışta: giriş yoksa sor, mola yoksa hatırlat.
// Pencere sayfanın ortasında açılır; hangi bölümde olunursa olsun görünür.
// Yanıtlar personelGunlukYanit/{email}_{tarih} belgesine yazılır
// (gösterildi, seçim, geliş saati, hatırlatma saati) → Personel takibi.
// Giriş QR ile, mola mevcut sunucu komutuyla, izin mevcut izin formuyla.
// ══════════════════════════════════════════════════════════════
import {VARSAYILAN_AYAR, istanbulZamani, gunBasligi, girisSorusuGerekli, molaHatirlatmasiGerekli, hatirlatSecenekleri,
  haftaGunleri, molasizGunler, ilkGirisSaati, gelisSaatiGecerli, KAYIT_ONEMI} from './personel-acilis-uyari-core.js?v=1';

const KOLEKSIYON = 'personelGunlukYanit';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
let api = null, email = '', ad = '', ayar = VARSAYILAN_AYAR, onizleme = false;
let veri = {tarih: '', hareketler: [], izinler: [], yanit: null, molasiz: [], okundu: 0};
let zamanlayici = 0, kuruldu = false, aciktaki = '';
const oturumdaKapandi = {giris: false, mola: false}; // × ya da yanıt: bu açılışta bir daha sorma

const CSS = `
#pauKatman{position:fixed;inset:0;z-index:99990;background:rgba(20,30,25,.55);display:flex;align-items:center;justify-content:center;padding:16px}
#pauKatman .pau{width:min(420px,100%);max-height:calc(100vh - 32px);overflow:auto;background:#fff;border-radius:22px;box-shadow:0 24px 70px rgba(0,0,0,.28);color:#1F2A22;font-family:inherit}
#pauKatman .pau-ust{padding:18px 20px 12px;display:flex;align-items:flex-start;gap:10px}
#pauKatman .pau-ust h2{margin:0;font-size:19px;font-weight:800}#pauKatman .pau-ust p{margin:3px 0 0;font-size:13px;color:#5F6F64}
#pauKatman .pau-kapat{margin-left:auto;border:0;background:#F1F4F2;border-radius:10px;width:36px;height:36px;font-size:20px;cursor:pointer;color:#4B5A50;flex-shrink:0}
#pauKatman .pau-govde{padding:4px 20px 18px;display:flex;flex-direction:column;gap:12px}
#pauKatman .pau-kutu{background:#F3F8F4;border:1px solid #D9E8DD;border-radius:16px;padding:14px}
#pauKatman .pau-kutu.uyari{background:#FFF8EB;border-color:#F6DDB0}
#pauKatman .pau-kutu h3{margin:0 0 4px;font-size:16px;font-weight:800}#pauKatman .pau-kutu p{margin:0;font-size:13.5px;color:#4B5A50;line-height:1.5}
#pauKatman .pau-dugmeler{display:flex;flex-direction:column;gap:8px}
#pauKatman .pau-dugmeler.yan{flex-direction:row;flex-wrap:wrap}
#pauKatman .pau-dugme{min-height:46px;border-radius:13px;border:1.5px solid #3F7350;background:#fff;color:#3F7350;font:inherit;font-size:15px;font-weight:700;cursor:pointer;padding:0 16px;flex:1}
#pauKatman .pau-dugme.ana{background:#3F7350;color:#fff}
#pauKatman .pau-dugme:disabled{opacity:.6;cursor:wait}
#pauKatman .pau-not{margin:0;font-size:12px;color:#6F7E74;line-height:1.5}
#pauKatman details{font-size:12.5px;color:#4B5A50}#pauKatman summary{cursor:pointer;font-weight:700;color:#3F7350}
#pauKatman details p{margin:6px 0 0;line-height:1.5}
#pauKatman label.pau-alan{display:flex;flex-direction:column;gap:6px;font-size:12px;font-weight:700;color:#4B5A50}
#pauKatman input[type=time]{height:46px;border:1.5px solid #CFDCD3;border-radius:12px;padding:0 12px;font:inherit;font-size:16px}
#pauKatman .pau-hata{color:#B42318;font-size:12.5px;min-height:0}
#pauKatman .pau-geri{border:0;background:none;font:inherit;font-size:13px;color:#5F6F64;text-decoration:underline;cursor:pointer;align-self:flex-start;padding:0}
`;

function stil() {
  if (document.getElementById('pauCss')) return;
  const s = document.createElement('style');
  s.id = 'pauCss';
  s.textContent = CSS;
  document.head.append(s);
}
const ilkAd = () => String(ad || '').trim().split(/\s+/)[0] || '';
const belgeId = tarih => `${email}_${tarih}`;

async function yanitYaz(alan, deger) {
  if (onizleme) return true;
  const {fb, db} = api;
  const tarih = veri.tarih;
  const yama = {personelEmail: email, tarih, [alan]: {...(veri.yanit?.[alan] || {}), ...deger, zaman: new Date().toISOString()}, guncelleme: new Date().toISOString()};
  try {
    await fb.setDoc(fb.doc(db, KOLEKSIYON, belgeId(tarih)), yama, {merge: true});
    veri.yanit = {...(veri.yanit || {}), ...yama};
    return true;
  } catch (e) {
    console.warn('Açılış uyarısı yanıtı kaydedilemedi:', e?.code || e?.message);
    return false;
  }
}

async function veriYukle() {
  const {fb, db} = api;
  const z = istanbulZamani();
  const tarih = z.tarih;
  const pq = gun => fb.getDocs(fb.query(fb.collection(db, 'puantaj'), fb.where('personelEmail', '==', email), fb.where('tarih', '==', gun)))
    .then(s => s.docs.map(d => d.data())).catch(() => null);
  const [hareketler, izinler, yanit] = await Promise.all([
    pq(tarih),
    fb.getDocs(fb.query(fb.collection(db, 'izinTalepleri'), fb.where('personelEmail', '==', email))).then(s => s.docs.map(d => d.data())).catch(() => []),
    fb.getDoc(fb.doc(db, KOLEKSIYON, belgeId(tarih))).then(s => s.exists() ? s.data() : null).catch(() => null)
  ]);
  if (hareketler === null) throw new Error('Devam kayıtları okunamadı');
  let molasiz = veri.tarih === tarih ? veri.molasiz : null;
  if (molasiz === null) {
    const gunler = haftaGunleri();
    const sonuc = await Promise.all(gunler.map(pq));
    molasiz = molasizGunler(Object.fromEntries(gunler.map((g, i) => [g, sonuc[i] || []])));
  }
  veri = {tarih, hareketler, izinler, yanit, molasiz, okundu: Date.now()};
}

function kaldir() {
  document.getElementById('pauKatman')?.remove();
  aciktaki = '';
}
function kapat() {
  if (aciktaki) oturumdaKapandi[aciktaki] = true;
  kaldir();
}
function pencere(html) {
  stil();
  const tur = aciktaki;
  kaldir();
  aciktaki = tur;
  const k = document.createElement('div');
  k.id = 'pauKatman';
  k.setAttribute('role', 'dialog');
  k.setAttribute('aria-modal', 'true');
  k.innerHTML = `<div class="pau">${html}</div>`;
  document.body.append(k);
  k.querySelector('.pau-kapat')?.addEventListener('click', kapat);
  k.addEventListener('keydown', e => { if (e.key === 'Escape') kapat(); });
  setTimeout(() => k.querySelector('.pau-dugme.ana')?.focus(), 30);
  return k;
}
const onemi = `<details><summary>Kayıtlarım neden önemli?</summary><p>${esc(KAYIT_ONEMI)}</p></details>`;

function girisPenceresi() {
  aciktaki = 'giris';
  const z = istanbulZamani();
  const k = pencere(`
    <div class="pau-ust"><div><h2>Günaydın${ilkAd() ? ' ' + esc(ilkAd()) : ''}</h2><p>${esc(gunBasligi(z))}</p></div><button type="button" class="pau-kapat" aria-label="Kapat">×</button></div>
    <div class="pau-govde">
      <div class="pau-kutu uyari"><h3>Bugün girişiniz görünmüyor</h3><p>Okuldaysanız şimdi QR ile giriş yapın. Girişi unuttuysanız saatini yazın; izinliyseniz bildirin.</p></div>
      <div class="pau-dugmeler">
        <button type="button" class="pau-dugme ana" data-pau="qr">QR ile giriş yap</button>
        <button type="button" class="pau-dugme" data-pau="unuttum">Girişi unuttum</button>
        <button type="button" class="pau-dugme" data-pau="izinli">İzinliyim</button>
      </div>
      <p class="pau-not">Yanıtlayana kadar her açılışta tekrar sorulur.</p>
      ${onemi}
    </div>`);
  k.querySelector('[data-pau=qr]').addEventListener('click', () => {
    kapat();
    veri.okundu = 0;
    if (typeof window.personelQrDevamAc === 'function') window.personelQrDevamAc();
    else api.toast('QR okuyucu hazırlanıyor, birazdan tekrar deneyin.', 'error');
  });
  k.querySelector('[data-pau=unuttum]').addEventListener('click', unuttumPenceresi);
  k.querySelector('[data-pau=izinli]').addEventListener('click', async e => {
    e.currentTarget.disabled = true;
    await yanitYaz('giris', {secim: 'izinli'});
    kapat();
    if (!onizleme && typeof window.izinTalepAc === 'function') window.izinTalepAc();
    else api.toast(onizleme ? 'Önizleme: izin formu açılırdı.' : 'İzin talebini Profilim › İzin talep et bölümünden gönderin.');
  });
}

function unuttumPenceresi() {
  aciktaki = 'giris';
  const k = pencere(`
    <div class="pau-ust"><div><h2>Kaçta geldiniz?</h2><p>Girişi unuttuğunuz için düzeltme isteği</p></div><button type="button" class="pau-kapat" aria-label="Kapat">×</button></div>
    <div class="pau-govde">
      <label class="pau-alan">GELİŞ SAATİ<input type="time" id="pauGelis" value="08:30" min="06:00" step="300"></label>
      <div class="pau-hata" id="pauHata" role="alert"></div>
      <div class="pau-dugmeler"><button type="button" class="pau-dugme ana" data-pau="iste">Düzeltme iste</button></div>
      <p class="pau-not">Saat, yönetim onaylayınca puantaja yazılır. Yarın QR ile girişi unutmayın.</p>
      <button type="button" class="pau-geri" data-pau="geri">Geri dön</button>
    </div>`);
  k.querySelector('[data-pau=geri]').addEventListener('click', girisPenceresi);
  k.querySelector('[data-pau=iste]').addEventListener('click', async e => {
    const saat = k.querySelector('#pauGelis').value;
    if (!gelisSaatiGecerli(saat)) { k.querySelector('#pauHata').textContent = '06:00 ile şu an arasında bir saat girin.'; return; }
    e.currentTarget.disabled = true;
    const ok = await yanitYaz('giris', {secim: 'unuttum', gelisSaati: saat, duzeltme: 'bekliyor'});
    if (!ok) { e.currentTarget.disabled = false; k.querySelector('#pauHata').textContent = 'Kaydedilemedi. Bağlantınızı kontrol edip tekrar deneyin.'; return; }
    kapat();
    api.toast(onizleme ? 'Önizleme: düzeltme isteği gönderilirdi.' : `✓ Düzeltme isteğiniz yönetime iletildi (${saat})`);
  });
}

function molaPenceresi() {
  aciktaki = 'mola';
  const giris = ilkGirisSaati(veri.hareketler) || '08:02';
  const secenek = onizleme ? ['14:00', '14:30'] : hatirlatSecenekleri(new Date(), ayar).slice(0, 2);
  const haftalik = veri.molasiz.length >= ayar.haftalikMolasizGun
    ? `<div class="pau-kutu uyari"><h3>Bu hafta ${veri.molasiz.length} gün mola kaydınız yok</h3><p>Molanızı alıp kaydetmeniz hem dinlenme hakkınızı hem de puantajınızın doğru hesaplanmasını korur.</p></div>` : '';
  const k = pencere(`
    <div class="pau-ust"><div><h2>Bugün mola kullanmadınız</h2><p>İçeridesiniz · ${esc(giris)}'den beri</p></div><button type="button" class="pau-kapat" aria-label="Kapat">×</button></div>
    <div class="pau-govde">
      <div class="pau-kutu"><h3>${ayar.molaDakika} dakika dinlenme hakkınız var.</h3><p>Molaya çıkarken başlatın, dönünce bitirin.</p></div>
      ${haftalik}
      <div class="pau-dugmeler"><button type="button" class="pau-dugme ana" data-pau="basla">Molayı şimdi başlat</button></div>
      ${secenek.length ? `<div class="pau-dugmeler yan">${secenek.map(s => `<button type="button" class="pau-dugme" data-saat="${s}">${s}'te hatırlat</button>`).join('')}</div>
      <p class="pau-not">Hatırlatma saatinde ekranda yeniden açılır.</p>` : ''}
      ${onemi}
    </div>`);
  k.querySelector('[data-pau=basla]').addEventListener('click', async e => {
    e.currentTarget.disabled = true;
    kapat();
    if (onizleme) { api.toast('Önizleme: mola başlatılırdı.'); return; }
    if (typeof window.devamKaydet === 'function') await window.devamKaydet('mola-basla');
    yanitYaz('mola', {secim: 'basla'});
    setTimeout(() => yenile(true), 1500);
  });
  k.querySelectorAll('[data-saat]').forEach(b => b.addEventListener('click', async () => {
    b.disabled = true;
    await yanitYaz('mola', {secim: 'hatirlat', hatirlat: b.dataset.saat});
    kaldir(); // hatırlatma saatinde yeniden açılabilsin
    api.toast(`${b.dataset.saat}'te tekrar hatırlatacağım.`);
  }));
}

async function gosterildiKaydet(alan) {
  if (veri.yanit?.[alan]?.gosterildi) return;
  await yanitYaz(alan, {gosterildi: new Date().toISOString()});
}

function kontrol() {
  if (aciktaki || document.getElementById('personelQrModal') || document.getElementById('personelIzinModal')) return;
  const tarih = istanbulZamani().tarih;
  if (veri.tarih !== tarih) return;
  const giris = !oturumdaKapandi.giris && girisSorusuGerekli({hareketler: veri.hareketler, izinler: veri.izinler, yanit: veri.yanit, ayar});
  if (giris) { girisPenceresi(); gosterildiKaydet('giris'); return; }
  if (!oturumdaKapandi.mola && molaHatirlatmasiGerekli({hareketler: veri.hareketler, yanit: veri.yanit, ayar})) { molaPenceresi(); gosterildiKaydet('mola'); }
}

async function yenile(zorla = false) {
  if (!zorla && Date.now() - veri.okundu < 5 * 60000 && veri.tarih === istanbulZamani().tarih) { kontrol(); return; }
  try { await veriYukle(); kontrol(); } catch (e) { console.warn('Açılış uyarıları:', e?.message); }
}

export async function acilisUyarilariBaslat({portalApi = window.PortalAPI, onizle = false} = {}) {
  api = portalApi;
  const st = api?.state;
  email = String(st?.currentUser?.email || '').toLowerCase();
  ad = st?.personel?.adSoyad || st?.currentUser?.displayName || '';
  if (!email) return;
  if (onizle) {
    onizleme = true;
    veri = {tarih: istanbulZamani().tarih, hareketler: [], izinler: [], yanit: null, molasiz: ['a', 'b', 'c'], okundu: Date.now()};
    girisPenceresi();
    const k = document.getElementById('pauKatman');
    const ust = document.createElement('p');
    ust.className = 'pau-not';
    ust.style.cssText = 'margin:0 20px;padding:8px 12px;background:#EEF2FF;border-radius:10px;color:#3730A3';
    ust.textContent = 'Önizleme: hiçbir şey kaydedilmez. Kapatınca mola uyarısını gösteririm.';
    k?.querySelector('.pau')?.prepend(ust);
    const bekle = setInterval(() => { if (!document.getElementById('pauKatman')) { clearInterval(bekle); molaPenceresi(); } }, 400);
    return;
  }
  if (kuruldu) { yenile(true); return; }
  kuruldu = true;
  await yenile(true);
  zamanlayici = setInterval(() => yenile(false), 60000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') yenile(false); });
}
export function acilisUyarilariDurdur() { clearInterval(zamanlayici); kuruldu = false; kapat(); }

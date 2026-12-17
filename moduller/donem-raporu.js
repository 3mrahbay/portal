// ═══════════════════════════════════════════════════════════════════
// DÖNEM SONU GELİŞİM RAPORU — moduller/donem-raporu.js (1. aşama)
// Eğitim modülünde "Dönem Sonu Raporları" sekmesi. Hesaplar js/donem-raporu.mjs
// (ZEKY ile ortak çekirdek). Özellik bayrağı: config/ozellikBayraklari.donemRaporu
// (kapalıyken yalnız kurucu müdür / admin görür).
//
// Kim: sınıf öğretmeni (yalnız kendi sınıfı) hazırlar ve koordinatöre gönderir;
//      eğitim koordinatörü / müdür / kurucu müdür düzenler, onaylar, "görüşmede verildi" işaretler;
//      müdür yardımcısı yalnız okur. Veli bu aşamada hiçbir şey görmez.
// Okuma: ogrenciler (portal belleği), mufredatlar/{program}, ogrenciGelisim/{id},
//        fotoIzinleri/{id}, ayarlar/donemRaporu, donemRaporlari/{ogrenciId}__{donem}__{yariyil}
// Yazma: yalnız donemRaporlari (kural: security/donem-raporlari.rules.snippet)
//
// Kullanım: m.panelKur("donemRaporuKok")
// ═══════════════════════════════════════════════════════════════════
import {
  RAPOR_ROLLERI, ONAY_ROLLERI, OGRETMEN_ROLLERI, DURUMLAR, ASAMA, DIGER_PROGRAMLAR, RAPOR_CSS,
  esc, iyelik, basHarfler, ayarBirlestir, yariyilSiniri, programKayitlari, bolumler, varsayilanRapor,
  tekTiklaDoldur, raporId, hazirCumle, cumle, sayac, raporSayfalariHtml, raporBelgesiHtml
} from '../js/donem-raporu.mjs?v=1';
import { htmlYazdir } from '../js/cikti/sozlesme-yazdir.js';

const P = () => window.PortalAPI;
const PROGRAMLAR = ['montessori', ...DIGER_PROGRAMLAR.map(p => p.id)];

export function yetkiliMi(state = P()?.state || {}) {
  return !!state.isAdmin || RAPOR_ROLLERI.includes(String(state.rol || ''));
}
export function duzenleyebilirMi(state, durum) {
  if (state.isAdmin || ONAY_ROLLERI.includes(String(state.rol || ''))) return true;
  return OGRETMEN_ROLLERI.includes(String(state.rol || '')) && ['taslak', 'onayda'].includes(durum || 'taslak');
}
export function yonetimMi(state) { return !!state.isAdmin || ['kurucu_mudur', 'mudur'].includes(String(state.rol || '')); }
export function onaylayabilirMi(state) { return !!state.isAdmin || ONAY_ROLLERI.includes(String(state.rol || '')); }

// Öğretmen kendi sınıfını, diğer roller tüm sınıfları görür. Yalnız aktif dönem + aktif öğrenci.
export function raporOgrencileri(state, durumFn) {
  const ayar = state.ayarListesi || {};
  const global = !!state.isAdmin || !OGRETMEN_ROLLERI.includes(String(state.rol || ''));
  const p = state.personel || {};
  const siniflar = (Array.isArray(state.siniflar) && state.siniflar.length) ? state.siniflar
    : Array.isArray(p.sinifAtamalari) ? p.sinifAtamalari : (Array.isArray(p.siniflar) ? p.siniflar : []);
  return (state.ogrenciList || []).filter(o => {
    const a = ayar[o.id];
    if (!a || typeof durumFn !== 'function' || durumFn(o, a) !== 'aktif') return false;
    if (global) return true;
    return siniflar.includes(o.sinif) || siniflar.includes(a?.kayit?.sinif);
  }).map(o => ({
    id: o.id,
    ad: String(o.ogrenciAdSoyad || o.adSoyad || [o.ad, o.soyad].filter(Boolean).join(' ') || o.id).trim(),
    sinif: String(ayar[o.id]?.kayit?.sinif || o.sinif || '').trim(),
    dogumTarihi: o.dogumTarihi || ''
  })).sort((a, b) => a.sinif.localeCompare(b.sinif, 'tr') || a.ad.localeCompare(b.ad, 'tr'));
}
export function yasMetni(dogum, bugun = new Date()) {
  if (!dogum) return '';
  const d = new Date(dogum); if (isNaN(d)) return '';
  let ay = (bugun.getFullYear() - d.getFullYear()) * 12 + bugun.getMonth() - d.getMonth();
  if (bugun.getDate() < d.getDate()) ay--;
  if (ay < 0) return '';
  return `${Math.floor(ay / 12)} yaş ${ay % 12} ay`;
}

// ── Veri kaynağı (testte yerine sahte kaynak verilebilir)
export function varsayilanKaynak(api = P()) {
  const { db, fb } = api;
  const oku = async (yol, id) => { const s = await fb.getDoc(fb.doc(db, yol, id)); return s.exists() ? s.data() : null; };
  return {
    ogrenciler: () => api.state.ogrenciVerileriHazirMi ? raporOgrencileri(api.state, api.ogrenciDurum) : null,
    async mufredat(program) {
      const v = await oku('mufredatlar', program) || {};
      return { alanlar: Array.isArray(v.alanlar) ? v.alanlar : [], aciklamalar: { alan: v.alanAciklamalari || {}, kazanim: v.kazanimAciklamalari || {} } };
    },
    gelisim: id => oku('ogrenciGelisim', id).then(v => v || {}),
    async fotoIzniKapali(id) { try { const v = await oku('fotoIzinleri', String(id)); return !!v && v.izin === false; } catch { return false; } },
    ayar: () => oku('ayarlar', 'donemRaporu').catch(() => null),
    rapor: id => oku('donemRaporlari', id),
    ayarYaz: veri => fb.setDoc(fb.doc(db, 'ayarlar', 'donemRaporu'), { ...veri, guncellendi: fb.serverTimestamp() }, { merge: true }),
    // Yeni belge setDoc; var olan updateDoc: üst düzey alanlar (secimler, cumleler…) bütün olarak
    // değişir, böylece kaldırılan bir seçim veritabanında da kalkar (merge iç içe birleştirirdi).
    async raporYaz(id, veri, yeni) {
      const ek = { guncellendi: fb.serverTimestamp(), guncelleyen: String(api.state.currentUser?.email || '').toLowerCase() };
      const ref = fb.doc(db, 'donemRaporlari', id);
      if (yeni) await fb.setDoc(ref, { ...veri, ...ek, olusturuldu: fb.serverTimestamp(), olusturan: ek.guncelleyen });
      else await fb.updateDoc(ref, { ...veri, ...ek });
    }
  };
}

// ── Durum
const D = {
  kaynak: null, gorunum: 'liste', ogrenciler: [], raporlar: {}, mufredat: {}, ayar: null,
  sinif: 'tum', ara: '', yariyil: '1', secili: null, rapor: null, veri: null, bolumler: [], fotoKapali: false,
  yeni: false, kirli: false, kayitZamani: null, kayitHata: '', zaman: null, yukleniyor: false
};
const durumAd = id => (DURUMLAR.find(d => d.id === id) || DURUMLAR[0]).ad;
const DURUM_RENK = { taslak: '#9AA6A0', onayda: '#C98A00', onaylandi: '#2E7D4F', verildi: '#2D5E3E' };

const STIL = `
.dr-hero{background:linear-gradient(135deg,#2D5E3E 0%,#4A7C59 100%);border-radius:20px;padding:22px 26px;margin-bottom:16px;color:#fff;display:flex;justify-content:space-between;gap:18px;flex-wrap:wrap}
.dr-hero h2{font-family:var(--font-display);font-weight:650;font-size:24px;margin:4px 0;letter-spacing:-.02em}
.dr-hero p{margin:0;opacity:.92;font-size:13.5px;max-width:640px;line-height:1.55}
.dr-etk{font-size:11px;font-weight:700;letter-spacing:1.4px;opacity:.85}
.dr-sayilar{display:flex;gap:8px;flex-wrap:wrap;align-self:center}
.dr-sayi{background:rgba(255,255,255,.14);border-radius:14px;padding:10px 14px;min-width:96px;text-align:center}
.dr-sayi b{display:block;font-family:var(--font-display);font-size:24px;line-height:1.1}
.dr-sayi span{font-size:11px;opacity:.9}
.dr-arac{background:#fff;border:1px solid #EDEEF3;border-radius:16px;padding:12px 14px;margin-bottom:14px;display:flex;gap:8px;flex-wrap:wrap;align-items:center;box-shadow:var(--shadow-sm)}
.dr-cip{border:1px solid #DDE1EC;background:#fff;border-radius:999px;padding:7px 13px;font:inherit;font-size:12.5px;font-weight:600;color:var(--ink-soft);cursor:pointer;min-height:36px}
.dr-cip.aktif{background:var(--green-primary);border-color:var(--green-primary);color:#fff}
.dr-arac input[type=search],.dr-arac select{height:38px;border:1px solid #DDE1EC;border-radius:10px;padding:0 10px;font:inherit;font-size:14px;background:#fff}
.dr-arac input[type=search]{flex:1;min-width:180px}
.dr-liste{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px}
.dr-ogr{background:#fff;border:1px solid #EDEEF3;border-radius:14px;padding:12px 14px;display:grid;gap:8px;text-align:left;font:inherit;cursor:pointer;box-shadow:var(--shadow-sm)}
.dr-ogr:hover{border-color:var(--green-primary)}
.dr-ogr b{font-size:15px;color:var(--ink)}
.dr-ogr small{color:var(--gray-500);font-size:12px}
.dr-pill{display:inline-block;border-radius:999px;padding:2px 10px;font-size:11.5px;font-weight:700;color:#fff;justify-self:start}
.dr-bos2{background:#fff;border:1px dashed #DDE1EC;border-radius:14px;padding:22px;text-align:center;color:var(--gray-500)}
.dr-duzen{display:grid;grid-template-columns:minmax(320px,410px) minmax(0,1fr);gap:16px;align-items:start}
.dr-panel{display:grid;gap:12px;position:sticky;top:10px;max-height:calc(100vh - 20px);overflow:auto;padding-right:4px}
.dr-kutu{background:#fff;border:1px solid #EDEEF3;border-radius:14px;padding:14px;box-shadow:var(--shadow-sm)}
.dr-kutu h4{margin:0 0 4px;font-family:var(--font-display);font-size:15.5px;color:var(--ink);display:flex;gap:8px;align-items:center}
.dr-kutu h4 i.no{font-style:normal;display:inline-grid;place-items:center;width:22px;height:22px;border-radius:50%;background:#E6F0E7;color:var(--green-primary);font-size:12px}
.dr-ip{font-size:12.5px;color:var(--gray-500);margin:0 0 10px;line-height:1.45}
.dr-kutu label.e{display:block;font-size:12.5px;font-weight:700;margin:8px 0 4px;color:var(--ink-soft)}
.dr-kutu input[type=text],.dr-kutu textarea,.dr-kutu select{width:100%;box-sizing:border-box;border:1px solid #DDE1EC;border-radius:10px;padding:8px 10px;font:inherit;font-size:14px;background:#fff}
.dr-kutu textarea{min-height:70px;resize:vertical;line-height:1.5}
.dr-btn{border:0;background:var(--green-primary);color:#fff;border-radius:10px;padding:10px 14px;font:inherit;font-size:13.5px;font-weight:700;cursor:pointer;min-height:40px}
.dr-btn.ikincil{background:#fff;color:var(--green-primary);border:1px solid #DDE1EC}
.dr-btn.uyari{background:#C98A00}
.dr-btn[disabled]{opacity:.45;cursor:not-allowed}
.dr-btn.tam{width:100%}
.dr-mini{border:1px solid #DDE1EC;background:#fff;border-radius:8px;padding:5px 9px;font:inherit;font-size:12px;cursor:pointer;color:var(--ink-soft)}
.dr-bol{border-top:1px solid #F0F2F6;padding:10px 0;display:grid;gap:6px}
.dr-bol:first-of-type{border-top:0}
.dr-bol .bas{display:flex;gap:7px;align-items:center;font-weight:700;font-size:13.5px}
.dr-bol .bas i{width:9px;height:9px;border-radius:50%}
.dr-bol .bas small{margin-left:auto;font-weight:500;color:var(--gray-500)}
.dr-foto{display:flex;gap:6px;overflow-x:auto;padding-bottom:4px}
.dr-foto button{flex:none;width:84px;border:2px solid #E3E7EF;border-radius:9px;background:#fff;padding:0;cursor:pointer;overflow:hidden;text-align:left;font:inherit}
.dr-foto button[aria-pressed=true]{border-color:var(--green-primary);box-shadow:0 0 0 2px var(--green-primary)}
.dr-foto img{width:100%;height:58px;object-fit:cover;display:block;background:#F2F5F3}
.dr-foto em{display:block;font-style:normal;font-size:10.5px;line-height:1.25;padding:3px 5px 5px;color:var(--ink-soft)}
.dr-kzb{font-size:12px;background:#F2F7F3;border-radius:8px;padding:6px 8px;line-height:1.45}
.dr-seg{display:flex;gap:4px;flex-wrap:wrap}
.dr-seg button{border:1px solid #DDE1EC;background:#fff;border-radius:8px;padding:5px 9px;font:inherit;font-size:12px;cursor:pointer;min-height:32px}
.dr-seg button[aria-pressed=true]{background:var(--green-primary);border-color:var(--green-primary);color:#fff}
.dr-sat{display:grid;gap:4px;padding:6px 0;border-top:1px solid #F3F4F8}
.dr-sat:first-of-type{border-top:0}
.dr-sat>span{font-size:13px;font-weight:600}
.dr-ciplr{display:flex;flex-wrap:wrap;gap:5px}
.dr-ciplr button{border:1px solid #DDE1EC;background:#fff;border-radius:999px;padding:6px 11px;font:inherit;font-size:12.5px;cursor:pointer;text-align:left}
.dr-ciplr button[aria-pressed=true]{background:#E6F0E7;border-color:var(--green-primary);font-weight:700}
.dr-adim{display:grid;gap:5px;margin:4px 0 10px;padding:0;list-style:none;font-size:13px}
.dr-adim li{display:flex;gap:8px;align-items:center;color:var(--gray-500)}
.dr-adim li i{width:18px;height:18px;border-radius:50%;border:2px solid #DDE1EC;font-style:normal;font-size:10px;display:grid;place-items:center}
.dr-adim li.ok{color:var(--ink)}.dr-adim li.ok i{background:var(--green-primary);border-color:var(--green-primary);color:#fff}
.dr-adim li.su{color:var(--ink);font-weight:700}.dr-adim li.su i{border-color:#D9893A}
.dr-kayit{font-size:12px;color:var(--gray-500);margin-top:6px}
.dr-kayit.hata{color:#B42318}
.dr-onizle{display:grid;gap:14px}
.dr-onizle .dr-pg{border-radius:6px;box-shadow:0 2px 0 #D2DCD4,0 10px 26px rgba(30,60,40,.1);max-width:820px;width:100%;margin:0 auto}
.dr-ustbar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px}
.dr-ustbar h3{margin:0;font-family:var(--font-display);font-size:19px;flex:1;min-width:200px}
.dr-sekme{display:none}
@media (max-width:980px){
  .dr-duzen{grid-template-columns:minmax(0,1fr)}
  .dr-panel{position:static;max-height:none;overflow:visible}
  .dr-sekme{display:flex;gap:6px;margin-bottom:10px}
  .dr-sekme button{flex:1;min-height:42px;border-radius:10px;border:1px solid #DDE1EC;background:#fff;font:inherit;font-weight:700;cursor:pointer}
  .dr-sekme button[aria-selected=true]{background:var(--green-primary);border-color:var(--green-primary);color:#fff}
  .dr-duzen.onz .dr-panel{display:none}
  .dr-duzen:not(.onz) .dr-onizle{display:none}
}
`;
function stilEkle() {
  if (document.getElementById('drStil')) return;
  const s = document.createElement('style'); s.id = 'drStil'; s.textContent = STIL + RAPOR_CSS; document.head.append(s);
}
let KOK = null;
const $ = id => document.getElementById(id);

// ── Liste görünümü
async function listeYukle(yenile = false) {
  const ogr = D.kaynak.ogrenciler();
  if (!ogr) { KOK.innerHTML = '<div class="dr-bos2">Öğrenci listesi yükleniyor…</div>'; setTimeout(() => listeYukle(yenile), 700); return; }
  D.ogrenciler = ogr;
  const donem = P()?.state?.aktifDonem || '';
  if (!D.ayar) D.ayar = ayarBirlestir(await D.kaynak.ayar());
  const eksik = ogr.filter(o => yenile || !(raporId(o.id, donem, D.yariyil) in D.raporlar));
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(6, eksik.length) }, async () => {
    while (i < eksik.length) {
      const o = eksik[i++]; const id = raporId(o.id, donem, D.yariyil);
      try { D.raporlar[id] = await D.kaynak.rapor(id); } catch (e) { D.raporlar[id] = { _hata: e?.code || 'okunamadı' }; }
    }
  }));
  listeCiz();
}
function listeCiz() {
  const st = P().state, donem = st.aktifDonem || '';
  const siniflar = [...new Set(D.ogrenciler.map(o => o.sinif).filter(Boolean))];
  const liste = D.ogrenciler.filter(o => (D.sinif === 'tum' || o.sinif === D.sinif) && (!D.ara || o.ad.toLocaleLowerCase('tr').includes(D.ara.toLocaleLowerCase('tr'))));
  const durumu = o => { const r = D.raporlar[raporId(o.id, donem, D.yariyil)]; return r?._hata ? 'hata' : (r?.durum || 'yok'); };
  const say = k => D.ogrenciler.filter(o => durumu(o) === k).length;
  const ogretmen = OGRETMEN_ROLLERI.includes(String(st.rol || '')) && !st.isAdmin;
  KOK.innerHTML = `
  <div class="dr-hero"><div><div class="dr-etk">EĞİTİM · DÖNEM SONU</div><h2>Dönem Sonu Gelişim Raporları</h2>
  <p>${ogretmen ? 'Sınıfınızdaki her çocuk için raporu hazırlayın: eğitim kayıtlarından tek tıkla doldurun, fotoğrafları ve cümleleri düzenleyin, koordinatöre gönderin.' : 'Öğretmenlerin hazırladığı raporları inceleyin, düzenleyin, onaylayın ve görüşmede verildi olarak işaretleyin.'} Veliler bu aşamada raporu göremez.</p></div>
  <div class="dr-sayilar"><div class="dr-sayi"><b>${D.ogrenciler.length}</b><span>çocuk</span></div><div class="dr-sayi"><b>${say('taslak')}</b><span>taslak</span></div><div class="dr-sayi"><b>${say('onayda')}</b><span>onayda</span></div><div class="dr-sayi"><b>${say('onaylandi') + say('verildi')}</b><span>hazır</span></div></div></div>
  <div class="dr-arac">
    <select id="drYariyil" aria-label="Dönem"><option value="1"${D.yariyil === '1' ? ' selected' : ''}>${esc(donem)} · 1. Dönem</option><option value="2"${D.yariyil === '2' ? ' selected' : ''}>${esc(donem)} · 2. Dönem</option></select>
    ${siniflar.length > 1 ? `<button class="dr-cip${D.sinif === 'tum' ? ' aktif' : ''}" data-sinif="tum">Tüm sınıflar</button>${siniflar.map(s => `<button class="dr-cip${D.sinif === s ? ' aktif' : ''}" data-sinif="${esc(s)}">${esc(s)}</button>`).join('')}` : ''}
    <input type="search" id="drAra" placeholder="Öğrenci ara" value="${esc(D.ara)}">
    <button class="dr-cip" id="drYenile">Yenile</button>
  </div>
  ${liste.length ? `<div class="dr-liste">${liste.map(o => { const d = durumu(o); const r = D.raporlar[raporId(o.id, donem, D.yariyil)];
    return `<button class="dr-ogr" data-ogr="${esc(o.id)}"><b>${esc(o.ad)}</b><small>${esc(o.sinif)}${r?.guncellendi?.toDate ? ' · son değişiklik ' + esc(r.guncellendi.toDate().toLocaleDateString('tr-TR')) : ''}</small>
      <span class="dr-pill" style="background:${d === 'yok' ? '#C9D1CB' : d === 'hata' ? '#B42318' : DURUM_RENK[d]}">${d === 'yok' ? 'Başlanmadı' : d === 'hata' ? 'Okunamadı' : esc(durumAd(d))}</span></button>`; }).join('')}</div>`
    : `<div class="dr-bos2">${ogretmen ? 'Size atanmış sınıfta aktif öğrenci bulunamadı.' : 'Bu filtrede öğrenci yok.'}</div>`}`;
  KOK.querySelectorAll('[data-sinif]').forEach(b => b.onclick = () => { D.sinif = b.dataset.sinif; listeCiz(); });
  KOK.querySelectorAll('[data-ogr]').forEach(b => b.onclick = () => raporAc(b.dataset.ogr));
  $('drAra').oninput = e => { clearTimeout(D.zaman); D.zaman = setTimeout(() => { D.ara = e.target.value; listeCiz(); $('drAra')?.focus(); }, 200); };
  $('drYariyil').onchange = e => { D.yariyil = e.target.value; listeYukle(); };
  $('drYenile').onclick = () => listeYukle(true);
}

// ── Rapor aç
async function raporAc(ogrenciId) {
  const o = D.ogrenciler.find(x => x.id === ogrenciId); if (!o) return;
  const st = P().state, donem = st.aktifDonem || '';
  KOK.innerHTML = '<div class="dr-bos2">Eğitim kayıtları okunuyor…</div>';
  try {
    for (const p of PROGRAMLAR) if (!D.mufredat[p]) D.mufredat[p] = await D.kaynak.mufredat(p);
    const [gelisim, fotoKapali] = await Promise.all([D.kaynak.gelisim(ogrenciId), D.kaynak.fotoIzniKapali(ogrenciId)]);
    const sinir = yariyilSiniri(donem, D.yariyil);
    const veri = {};
    PROGRAMLAR.forEach(p => { veri[p] = programKayitlari(gelisim[p], D.mufredat[p].alanlar, D.mufredat[p].aciklamalar, { sinir }); });
    if (fotoKapali) Object.values(veri).forEach(l => l.forEach(x => x.kayitlar.forEach(k => { k.fotoUrl = ''; })));
    D.bolumler = bolumler(veri);
    const id = raporId(ogrenciId, donem, D.yariyil);
    const mevcut = await D.kaynak.rapor(id);
    D.raporlar[id] = mevcut;
    D.yeni = !mevcut;
    const ad = o.ad;
    const ogretmenAd = String(st.personel?.adSoyad || [st.personel?.ad, st.personel?.soyad].filter(Boolean).join(' ') || '').trim();
    D.rapor = mevcut ? temizle(mevcut) : varsayilanRapor({ ogrenciId, ogrenciAd: ad, sinif: o.sinif, donem, yariyil: D.yariyil, ogretmenler: OGRETMEN_ROLLERI.includes(st.rol) ? ogretmenAd : '' }, D.bolumler);
    D.secili = o; D.fotoKapali = fotoKapali; D.kirli = false; D.kayitHata = ''; D.kayitZamani = null; D.gorunum = 'duzen'; D.onz = false;
    _duzenCiz();
    KOK.scrollIntoView({ block: 'start' });
  } catch (e) {
    console.error('dönem raporu açılamadı', e);
    KOK.innerHTML = `<div class="dr-bos2">Rapor açılamadı (${esc(e?.code || e?.message || 'bilinmeyen hata')}). Yetki ya da bağlantı sorunu olabilir.<br><br><button class="dr-btn ikincil" id="drGeri">Listeye dön</button></div>`;
    $('drGeri').onclick = () => { D.gorunum = 'liste'; listeCiz(); };
  }
}
const ALANLAR = ['ogrenciId', 'ogrenciAd', 'sinif', 'donem', 'yariyil', 'tur', 'durum', 'secimler', 'cumleler', 'profil', 'ilgi', 'ozelIlgi', 'mektup', 'guclu', 'destek', 'ev', 'ogretmenler', 'surum'];
function temizle(r) { const o = {}; ALANLAR.forEach(k => { if (k in r) o[k] = r[k]; }); o.secimler ||= {}; o.cumleler ||= {}; o.profil ||= {}; o.ilgi ||= {}; o.guclu ||= []; o.destek ||= []; o.ev ||= []; o.mektup ||= ''; o.ozelIlgi ||= ''; return o; }

// ── Düzenleme görünümü
// Yeniden çizimde kaydırma yerini ve odaktaki alanı koru (öğretmen aşağıda bir düğmeye basınca sayfa zıplamasın)
function duzenCiz() {
  const pnl = $('drPanel'), panelY = pnl ? pnl.scrollTop : 0, sayfaY = window.scrollY;
  const odak = document.activeElement?.id || '';
  _duzenCiz();
  const yeni = $('drPanel'); if (yeni) yeni.scrollTop = panelY;
  window.scrollTo(0, sayfaY);
  if (odak && $(odak) && typeof $(odak).focus === 'function') $(odak).focus({ preventScroll: true });
}
function _duzenCiz() {
  const st = P().state, R = D.rapor, A = D.ayar, ad = D.secili.ad.split(' ')[0];
  const duz = duzenleyebilirMi(st, R.durum);
  const dis = duz ? '' : ' disabled';
  const bolHtml = b => {
    const fotolu = b.kayitlar.filter(k => k.fotoUrl), fotosuz = b.kayitlar.filter(k => !k.fotoUrl);
    const k = b.kayitlar.find(x => x.anahtar === R.secimler[b.id]);
    return `<div class="dr-bol"><div class="bas"><i style="background:${esc(b.renk)}"></i>${esc(b.ad)}<small>${b.kayitlar.length} kayıt · ${fotolu.length} fotoğraflı</small></div>
      ${fotolu.length ? `<div class="dr-foto">${fotolu.map(x => `<button type="button" data-sec="${esc(b.id)}" data-an="${esc(x.anahtar)}" aria-pressed="${x.anahtar === R.secimler[b.id]}"${dis}><img src="${esc(x.fotoUrl)}" alt="" loading="lazy"><em>${esc(x.ders)}<br>${ASAMA[x.durum].ad}</em></button>`).join('')}</div>` : ''}
      ${fotosuz.length ? `<select data-secf="${esc(b.id)}" aria-label="${esc(b.ad)} fotoğrafsız çalışma"${dis}><option value="">${fotolu.length ? 'ya da fotoğrafsız bir çalışma seçin…' : 'Fotoğrafsız bir çalışma seçin…'}</option>${fotosuz.map(x => `<option value="${esc(x.anahtar)}"${x.anahtar === R.secimler[b.id] ? ' selected' : ''}>${esc(x.ders)} · ${ASAMA[x.durum].ad}</option>`).join('')}</select>` : ''}
      ${!b.kayitlar.length ? '<div class="dr-ip" style="margin:0">Bu alanda bu dönem gözlem kaydı yok.</div>' : ''}
      ${k ? `<div class="dr-kzb"><b>Kazanım</b> ${esc(k.grup)}${k.aciklama ? ': ' + esc(k.aciklama) : ''}</div>
        <textarea data-cum="${esc(b.id)}" aria-label="${esc(b.ad)} cümlesi"${dis}>${esc(cumle(R, b.id, ad, k))}</textarea>
        ${duz ? `<div class="dr-ciplr"><button type="button" class="dr-mini" data-notdon="${esc(b.id)}">Gözlem notuna dön</button><button type="button" class="dr-mini" data-hazir="${esc(b.id)}">Hazır cümle</button><button type="button" class="dr-mini" data-kaldir="${esc(b.id)}">Bu alanı koyma</button></div>` : ''}` : ''}
    </div>`;
  };
  const durumIdx = DURUMLAR.findIndex(d => d.id === R.durum);
  const ogretmen = OGRETMEN_ROLLERI.includes(String(st.rol || '')) && !st.isAdmin;
  const eylem = [];
  if (duz) eylem.push(`<button class="dr-btn ikincil" data-eylem="kaydet">Şimdi kaydet</button>`);
  if (R.durum === 'taslak' && duz) eylem.push(`<button class="dr-btn" data-eylem="onayda">Koordinatöre gönder</button>`);
  if (onaylayabilirMi(st)) {
    if (['taslak', 'onayda'].includes(R.durum)) eylem.push(`<button class="dr-btn" data-eylem="onaylandi">Onayla</button>`);
    if (R.durum === 'onaylandi') eylem.push(`<button class="dr-btn" data-eylem="verildi">Görüşmede verildi</button>`);
    if (R.durum !== 'taslak') eylem.push(`<button class="dr-btn ikincil" data-eylem="taslak">Taslağa geri al</button>`);
  } else if (R.durum === 'onayda' && duz) eylem.push(`<button class="dr-btn ikincil" data-eylem="taslak">Geri çek</button>`);

  KOK.innerHTML = `
  <div class="dr-ustbar"><button class="dr-btn ikincil" id="drListe">← Liste</button><h3>${esc(D.secili.ad)} · ${esc(D.secili.sinif)}</h3>
    <span class="dr-pill" style="background:${DURUM_RENK[R.durum]}">${esc(durumAd(R.durum))}</span>
    <button class="dr-btn ikincil" id="drYazdir">PDF / Yazdır</button></div>
  <div class="dr-sekme" role="tablist"><button type="button" id="drSekD" aria-selected="${!D.onz}">Düzenle</button><button type="button" id="drSekO" aria-selected="${!!D.onz}">Önizle</button></div>
  <div class="dr-duzen${D.onz ? ' onz' : ''}">
  <aside class="dr-panel" id="drPanel">
    ${duz ? '' : `<div class="dr-kutu"><p class="dr-ip" style="margin:0">Bu rapor "${esc(durumAd(R.durum))}" aşamasında; ${ogretmen ? 'düzenlemek için koordinatörün taslağa geri alması gerekir.' : 'yalnızca okuyabilirsiniz.'}</p></div>`}
    <div class="dr-kutu"><h4><i class="no">1</i>Bilgiler</h4>
      <label class="e" for="drOgretmenler">Sınıf öğretmenleri (raporda ve imzada görünür)</label>
      <input type="text" id="drOgretmenler" value="${esc(R.ogretmenler || '')}" placeholder="ör. Zeynep Kaya, Elif Şahin"${dis}>
      ${D.fotoKapali ? '<p class="dr-ip" style="margin:8px 0 0">Bu çocuğun fotoğraf izni kapalı; raporda fotoğraf gösterilmez.</p>' : ''}
      ${yonetimMi(st) ? `<label class="e" for="drMudurAd">Kurucu müdür adı (tüm raporların imzasında)</label><div style="display:flex;gap:6px"><input type="text" id="drMudurAd" value="${esc(A.kurucuMudurAd)}" placeholder="Ad Soyad"><button type="button" class="dr-btn ikincil" id="drMudurKaydet">Kaydet</button></div>` : ''}</div>
    <div class="dr-kutu"><h4><i class="no">2</i>Çalışmalar</h4>
      <p class="dr-ip">Her alandan bir çalışma seçin. Tek tıkla doldurmada en ileri aşamadaki en yeni onaylı fotoğraflı kayıt, kazanımı ve gözlem notuyla gelir.</p>
      ${duz ? '<button class="dr-btn tam" id="drDoldur" style="margin-bottom:6px">Eğitim kayıtlarından tek tıkla doldur</button>' : ''}
      ${D.bolumler.map(bolHtml).join('')}
      <p class="dr-ip" style="margin:6px 0 0">Yalnızca galeride onaylanmış fotoğraflar listelenir. Yeni fotoğraf, gözlem kaydı girilerek eklenir ve önce onaydan geçer.</p></div>
    <div class="dr-kutu"><h4><i class="no">3</i>Nasıl öğreniyor?</h4><p class="dr-ip">Gözlemlerinize göre her başlık için bir düzey seçin.</p>
      ${A.profil.map(([k, t]) => `<div class="dr-sat"><span>${esc(t)}</span><div class="dr-seg">${A.duzeyler.map((dz, i) => `<button type="button" data-pf="${esc(k)}" data-v="${i + 1}" aria-pressed="${Number(R.profil[k]) === i + 1}"${dis}>${esc(dz)}</button>`).join('')}</div></div>`).join('')}</div>
    <div class="dr-kutu"><h4><i class="no">4</i>İlgi alanları</h4><p class="dr-ip">Çocuğun kendiliğinden en çok yöneldiği alanlar.</p>
      ${D.bolumler.map(b => `<div class="dr-sat"><span><i style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${esc(b.renk)};margin-right:6px"></i>${esc(b.ad)}</span><div class="dr-seg">${['Az', 'Orta', 'Yüksek', 'Çok yüksek'].map((t, i) => `<button type="button" data-il="${esc(b.id)}" data-v="${i + 1}" aria-pressed="${Number(R.ilgi[b.id]) === i + 1}"${dis}>${t}</button>`).join('')}</div></div>`).join('')}
      <label class="e" for="drOzel">Özel ilgileri</label><input type="text" id="drOzel" value="${esc(R.ozelIlgi)}" placeholder="ör. dinozorlar, harita yapbozları" maxlength="300"${dis}></div>
    <div class="dr-kutu"><h4><i class="no">5</i>Mektup ve öneriler</h4>
      <label class="e" for="drMektup">Öğretmenlerin mektubu</label>
      <textarea id="drMektup" rows="7" maxlength="6000" placeholder="Sevgili ${esc(iyelik(ad))} ailesi,"${dis}>${esc(R.mektup)}</textarea>
      <label class="e">Güçlü yönleri</label><div class="dr-ciplr">${A.guclu.map(t => `<button type="button" data-liste="guclu" data-t="${esc(t)}" aria-pressed="${R.guclu.includes(t)}"${dis}>${esc(t)}</button>`).join('')}</div>
      <label class="e">Birlikte destekleyeceğimiz alanlar</label><div class="dr-ciplr">${A.destek.map(t => `<button type="button" data-liste="destek" data-t="${esc(t)}" aria-pressed="${R.destek.includes(t)}"${dis}>${esc(t)}</button>`).join('')}</div>
      <label class="e">Evde birlikte yapabilecekleriniz</label><div class="dr-ciplr">${A.evOnerileri.map(t => `<button type="button" data-liste="ev" data-t="${esc(t)}" aria-pressed="${R.ev.includes(t)}"${dis}>${esc(t)}</button>`).join('')}</div></div>
    <div class="dr-kutu"><h4><i class="no">6</i>Durum</h4>
      <ol class="dr-adim">${DURUMLAR.map((d, i) => `<li class="${i < durumIdx ? 'ok' : i === durumIdx ? 'su' : ''}"><i>${i < durumIdx ? '✓' : i + 1}</i>${esc(d.ad)}</li>`).join('')}</ol>
      <div class="dr-ciplr">${eylem.join('')}</div>
      <div class="dr-kayit${D.kayitHata ? ' hata' : ''}" id="drKayitDurum">${kayitMetni()}</div></div>
  </aside>
  <section class="dr-onizle" id="drOnizle" aria-label="Rapor önizlemesi"></section></div>`;
  onizleCiz();
  baglaDuzen();
  P()?.lucide?.();
}
function kayitMetni() {
  if (D.kayitHata) return 'Kaydedilemedi: ' + esc(D.kayitHata);
  if (D.kirli) return 'Kaydedilmemiş değişiklik var…';
  if (D.kayitZamani) return 'Kaydedildi · ' + D.kayitZamani.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  return D.yeni ? 'Henüz kaydedilmedi.' : '';
}
function ogrenciBilgi() { return { ad: D.secili.ad, sinif: D.secili.sinif, yas: yasMetni(D.secili.dogumTarihi) }; }
function onizleCiz() {
  const el = $('drOnizle'); if (!el) return;
  el.innerHTML = raporSayfalariHtml({ rapor: D.rapor, bolumListesi: D.bolumler, ayar: D.ayar, ogrenci: ogrenciBilgi() });
  const k = $('drKayitDurum'); if (k) { k.innerHTML = kayitMetni(); k.classList.toggle('hata', !!D.kayitHata); }
}
function degisti(yeniden = false) {
  D.kirli = true; D.kayitHata = '';
  if (yeniden) duzenCiz(); else onizleCiz();
  clearTimeout(D.otoZaman);
  D.otoZaman = setTimeout(() => kaydet(), 1500);
}
let _kayitZinciri = Promise.resolve();
function kaydet(yeniDurum) {
  clearTimeout(D.otoZaman);
  _kayitZinciri = _kayitZinciri.then(() => _kaydet(yeniDurum));
  return _kayitZinciri;
}
async function _kaydet(yeniDurum) {
  const st = P().state;
  const hedef = yeniDurum || D.rapor.durum;
  if (!duzenleyebilirMi(st, D.rapor.durum) && !(yeniDurum && onaylayabilirMi(st))) return;
  const veri = { ...temizle(D.rapor), durum: hedef };
  if (yeniDurum === 'onaylandi') { veri.onaylayan = String(st.currentUser?.email || '').toLowerCase(); }
  try {
    const id = raporId(D.rapor.ogrenciId, D.rapor.donem, D.rapor.yariyil);
    await D.kaynak.raporYaz(id, yeniDurum === 'onaylandi' ? { ...veri, onayTarihi: new Date().toISOString() } : yeniDurum === 'verildi' ? { ...veri, verildiTarihi: new Date().toISOString() } : veri, D.yeni);
    D.yeni = false; D.kirli = false; D.kayitZamani = new Date(); D.rapor.durum = hedef;
    D.raporlar[id] = { ...veri, guncellendi: { toDate: () => new Date() } };
    if (yeniDurum) { P()?.toast?.({ onayda: 'Rapor koordinatöre gönderildi.', onaylandi: 'Rapor onaylandı.', verildi: 'Görüşmede verildi olarak işaretlendi.', taslak: 'Rapor taslağa alındı.' }[yeniDurum] || 'Kaydedildi', 'success'); duzenCiz(); }
    else onizleCiz();
  } catch (e) {
    console.error('dönem raporu kaydedilemedi', e);
    D.kayitHata = e?.code === 'permission-denied' ? 'yetki yok (güvenlik kuralı henüz yayınlanmamış olabilir)' : (e?.code || e?.message || 'hata');
    onizleCiz();
  }
}
function yazdir() {
  const govde = raporSayfalariHtml({ rapor: D.rapor, bolumListesi: D.bolumler, ayar: D.ayar, ogrenci: ogrenciBilgi() });
  htmlYazdir(raporBelgesiHtml(`${D.secili.ad} · Dönem Sonu Gelişim Raporu`, govde));
}
function baglaDuzen() {
  const R = D.rapor, ad = D.secili.ad.split(' ')[0];
  $('drListe').onclick = async () => { if (D.kirli) await kaydet(); D.gorunum = 'liste'; listeCiz(); };
  $('drYazdir').onclick = () => yazdir();
  $('drSekD').onclick = () => { D.onz = false; duzenCiz(); };
  $('drSekO').onclick = () => { D.onz = true; duzenCiz(); window.scrollTo(0, 0); };
  const mk = $('drMudurKaydet');
  if (mk) mk.onclick = async () => { const v = $('drMudurAd').value.trim().slice(0, 80); try { await D.kaynak.ayarYaz({ kurucuMudurAd: v }); D.ayar.kurucuMudurAd = v; onizleCiz(); P()?.toast?.('Kurucu müdür adı kaydedildi.', 'success'); } catch (e) { P()?.toast?.('Kaydedilemedi: ' + (e?.code || e?.message), 'error'); } };
  const doldur = $('drDoldur');
  if (doldur) doldur.onclick = () => { const s = tekTiklaDoldur(R, D.bolumler); D.rapor = s.rapor; P()?.toast?.(`${s.dolanAlan} alan eğitim kayıtlarından dolduruldu.`, 'success'); degisti(true); };
  const panel = $('drPanel');
  panel.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
    const tog = (arr, v) => arr.includes(v) ? arr.filter(x => x !== v) : [...arr, v];
    if (d.sec) { R.secimler[d.sec] = d.an; delete R.cumleler[d.sec]; }
    else if (d.notdon) { delete R.cumleler[d.notdon]; }
    else if (d.hazir) { const b2 = D.bolumler.find(x => x.id === d.hazir); R.cumleler[d.hazir] = hazirCumle(ad, b2?.kayitlar.find(k => k.anahtar === R.secimler[d.hazir])); }
    else if (d.kaldir) { delete R.secimler[d.kaldir]; delete R.cumleler[d.kaldir]; }
    else if (d.pf) { R.profil[d.pf] = Number(R.profil[d.pf]) === +d.v ? 0 : +d.v; }
    else if (d.il) { R.ilgi[d.il] = Number(R.ilgi[d.il]) === +d.v ? 0 : +d.v; }
    else if (d.liste) { R[d.liste] = tog(R[d.liste] || [], d.t); }
    else if (d.eylem) { if (d.eylem === 'kaydet') kaydet(); else kaydet(d.eylem); return; }
    else return;
    degisti(true);
  });
  panel.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.secf) { if (t.value) { R.secimler[t.dataset.secf] = t.value; delete R.cumleler[t.dataset.secf]; } degisti(true); }
  });
  panel.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.cum) R.cumleler[t.dataset.cum] = t.value;
    else if (t.id === 'drOgretmenler') R.ogretmenler = t.value;
    else if (t.id === 'drOzel') R.ozelIlgi = t.value;
    else if (t.id === 'drMektup') R.mektup = t.value;
    else return;
    degisti(false);
  });
}

export function panelKur(kokId = 'donemRaporuKok', secenek = {}) {
  KOK = document.getElementById(kokId);
  if (!KOK) return null;
  const st = secenek.state || P()?.state || {};
  if (!yetkiliMi(st)) { KOK.innerHTML = '<div class="dr-bos2">Bu bölüme erişim yetkiniz yok.</div>'; return null; }
  stilEkle();
  D.kaynak = secenek.kaynak || D.kaynak || varsayilanKaynak();
  if (D.gorunum === 'duzen' && D.rapor) duzenCiz(); else listeYukle();
  return { listeYukle };
}
export const _test = { D, sayac, basHarfler };

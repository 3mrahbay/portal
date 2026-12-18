// ══════════════════════════════════════════════════════════════
// PORTAL · VELİ ANA SAYFASINDA AYLIK TAKVİM (19 Aralık 2026)
// --------------------------------------------------------------
// Ana sayfada, "Günlük işlemler"in hemen üstünde ay görünümü:
//  • Okul takvimi (etkinlik, toplantı, gezi, resmi tatil…) — yalnız bu veliye uygun olanlar
//  • Velinin kendi randevuları (yeni randevu servisi) ve izin bildirimleri
// Bir güne dokunulunca açılan pencerede o günün planı ve hızlı işlemler:
//  • Randevu iste → randevu penceresi o gün seçili açılır (açık saat yoksa en yakın günler)
//  • İzin bildir → gelmeyecek / erken alacağım / geç getireceğim… (veliIzinleri, ZEKY ile ortak)
// Veri yazan tek iş izin bildirimi; o da moduller/veli-izinleri.js'in mevcut kaydını kullanır.
// Görünüm: stil/veli-tema.css (.vat-*). Pencere görünümü moduller/veli-kompakt.js ile ortak.
// ══════════════════════════════════════════════════════════════

const P = () => window.PortalAPI;
const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ikon = (ad, b = 18) => `<i data-lucide="${ad}" style="width:${b}px;height:${b}px;"></i>`;
const ikonCiz = () => { try { window.lucideYenile?.(); } catch (_) {} };

export const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const AYLAR_KISA = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const GUNLER = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const GUN_BASLIK = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

// Takvimdeki kayıt türleri: renk + lejant adı
export const TURLER = Object.freeze({
  etkinlik: { ad: 'Etkinlik',  renk: '#D9791A', acik: '#FFF1DC' },
  toplanti: { ad: 'Toplantı',  renk: '#2E6A9E', acik: '#E9F3FC' },
  tatil:    { ad: 'Tatil',     renk: '#C2413B', acik: '#FDECEA' },
  randevu:  { ad: 'Randevunuz', renk: '#0F766E', acik: '#D5F5EF' },
  izin:     { ad: 'İzin bildiriminiz', renk: '#7C3AED', acik: '#EDE9FE' }
});
// Okul takvimindeki tip → takvim türü
export function okulTuru(tip) {
  if (tip === 'tatil') return 'tatil';
  if (tip === 'toplanti' || tip === 'randevu' || tip === 'duyuru') return 'toplanti';
  return 'etkinlik';
}

const RANDEVU_AKTIF = ['talep', 'dolu', 'alternatif_teklif'];
const RANDEVU_DURUM = { talep: 'Onay bekliyor', dolu: 'Onaylandı', alternatif_teklif: 'Yeni saat önerildi' };
const IZIN_DURUM = { bekliyor: 'Onay bekliyor', onayli: 'Onaylandı' };
const IZIN_SEBEP_IKON = { hastalik: 'thermometer', doktor: 'stethoscope', aile: 'luggage', erken: 'clock-3', gec: 'clock-9', diger: 'notebook-pen' };

// ── Tarih yardımcıları (cihazın yerel günü; okul takvimi de böyle çiziliyor) ──
export function gunAnahtari(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function anahtardanTarih(a) {
  const [y, m, g] = String(a).split('-').map(Number);
  return new Date(y, (m || 1) - 1, g || 1, 12);
}
const istanbulGun = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' });
const istanbulSaat = new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

// Pazartesiyle başlayan ay ızgarası (5 ya da 6 hafta)
export function ayHucreleri(yil, ay) {
  const ilk = new Date(yil, ay, 1, 12);
  const ofset = (ilk.getDay() + 6) % 7;
  const gunSayisi = new Date(yil, ay + 1, 0).getDate();
  const toplam = Math.ceil((ofset + gunSayisi) / 7) * 7;
  const hucreler = [];
  for (let i = 0; i < toplam; i++) {
    const t = new Date(yil, ay, i - ofset + 1, 12);
    hucreler.push({ tarih: gunAnahtari(t), gun: t.getDate(), disAy: t.getMonth() !== ay, haftaSonu: t.getDay() === 0 || t.getDay() === 6 });
  }
  return hucreler;
}

// Bütün kaynakları gün → kayıtlar eşlemesine çevirir
export function gunleriTopla({ etkinlikler = [], randevular = [], izinler = [] } = {}) {
  const harita = new Map();
  const ekle = (gun, k) => { if (!harita.has(gun)) harita.set(gun, []); harita.get(gun).push(k); };
  for (const e of etkinlikler) {
    if (!e || !/^\d{4}-\d{2}-\d{2}$/.test(String(e.tarih || ''))) continue;
    ekle(e.tarih, { tur: okulTuru(e.tip), baslik: String(e.baslik || 'Etkinlik'), saat: e.tumGun ? 'Tüm gün' : (e.baslangicSaat || ''),
      sirala: e.tumGun ? '00:00' : (e.baslangicSaat || '00:01'), konum: e.konum || '', tip: e.tip || 'etkinlik', kaynak: e });
  }
  for (const r of randevular) {
    const ms = Number(r?.ms ?? r?.baslangicMillis);
    if (!Number.isSafeInteger(ms) || !RANDEVU_AKTIF.includes(r.durum)) continue;
    const saat = istanbulSaat.format(new Date(ms));
    ekle(istanbulGun.format(new Date(ms)), { tur: 'randevu', baslik: r.hedefAd ? `${r.hedefAd} ile görüşme` : 'Randevu', saat, sirala: saat,
      durum: RANDEVU_DURUM[r.durum] || '', kaynak: r });
  }
  for (const i of izinler) {
    if (!i || i.durum === 'ret' || !/^\d{4}-\d{2}-\d{2}$/.test(String(i.baslangic || ''))) continue;
    const bas = anahtardanTarih(i.baslangic);
    const bit = anahtardanTarih(/^\d{4}-\d{2}-\d{2}$/.test(String(i.bitis || '')) ? i.bitis : i.baslangic);
    for (let d = new Date(bas), n = 0; d <= bit && n < 62; d.setDate(d.getDate() + 1), n++) {
      ekle(gunAnahtari(d), { tur: 'izin', baslik: i.sebepAd || 'İzin bildirimi', saat: '', sirala: '00:02', aciklama: i.aciklama || '',
        sebep: i.sebep || 'diger', durum: IZIN_DURUM[i.durum] || IZIN_DURUM.bekliyor, kaynak: i });
    }
  }
  for (const liste of harita.values()) liste.sort((a, b) => String(a.sirala).localeCompare(String(b.sirala)));
  return harita;
}

// Gün hakkında: geçmiş mi, okul günü mü, plan yapılabilir mi
export function gunDurumu(tarih, bugun, kayitlar = []) {
  const d = anahtardanTarih(tarih);
  const haftaSonu = d.getDay() === 0 || d.getDay() === 6;
  const tatil = kayitlar.some(k => k.tur === 'tatil');
  const gecmis = tarih < bugun;
  return { gecmis, bugun: tarih === bugun, haftaSonu, tatil, planlanabilir: !gecmis && !haftaSonu && !tatil };
}

export function goreliGun(tarih, bugun) {
  const fark = Math.round((anahtardanTarih(tarih) - anahtardanTarih(bugun)) / 86400000);
  if (fark === 0) return 'Bugün';
  if (fark === 1) return 'Yarın';
  if (fark === -1) return 'Dün';
  if (fark > 1 && fark < 7) return `${fark} gün sonra`;
  if (fark < 0) return 'Geçmiş gün';
  return '';
}
export function gunBasligi(tarih) {
  const d = anahtardanTarih(tarih);
  return `${d.getDate()} ${AYLAR[d.getMonth()]} ${GUNLER[d.getDay()]}`;
}

// ═════════════════════════ DURUM ═════════════════════════
const D = {
  ay: null,               // gösterilen ayın ilk günü
  kapId: '',
  ogrenciId: '',
  kaynak: { etkinlikler: [], randevular: [], izinler: [] },
  yuklenen: 0,            // son yükleme zamanı
  yukleniyor: null,
  harita: new Map()
};
const TAZE_MS = 2 * 60 * 1000;

const bugunAnahtari = () => gunAnahtari(new Date());

async function randevuApi() {
  for (let i = 0; i < 20 && !window.zekyRandevuApi; i++) await new Promise(r => setTimeout(r, 150));
  return window.zekyRandevuApi || null;
}
const randevuAcik = () => { try { return !!window.zekyRandevuApi?.acikMi?.() && typeof window.caRandevuTalepAc === 'function'; } catch (_) { return false; } };

async function veriYukle(zorla = false) {
  const state = P()?.state || {};
  const ogrenciId = String(state.veliAktifOgrenci?.id || '');
  if (!zorla && D.ogrenciId === ogrenciId && Date.now() - D.yuklenen < TAZE_MS) return;
  if (D.yukleniyor && !zorla) return D.yukleniyor;
  D.yukleniyor = (async () => {
    const [etk, rnd, izn] = await Promise.allSettled([
      (async () => { const t = P()?.takvim; if (!t) return []; await t.yukle(zorla); return t.veliEtkinlikleri(); })(),
      (async () => {
        if (!ogrenciId) return [];
        const api = await randevuApi();
        if (!api?.acikMi?.()) return [];
        return api.randevularim(ogrenciId);
      })(),
      (async () => { const m = await window.modulYukle?.('veli-izinleri'); return m?.izinlerim ? m.izinlerim() : []; })()
    ]);
    D.kaynak = {
      etkinlikler: etk.status === 'fulfilled' ? etk.value || [] : D.kaynak.etkinlikler,
      randevular: rnd.status === 'fulfilled' ? rnd.value || [] : [],
      izinler: izn.status === 'fulfilled' ? izn.value || [] : []
    };
    if (etk.status === 'rejected') console.warn('ana takvim · etkinlikler:', etk.reason?.message);
    D.harita = gunleriTopla(D.kaynak);
    D.ogrenciId = ogrenciId;
    D.yuklenen = Date.now();
  })();
  try { await D.yukleniyor; } finally { D.yukleniyor = null; }
}

// ═════════════════════════ AY GÖRÜNÜMÜ ═════════════════════════
export async function ciz(kapId = 'caHomeAyTakvim') {
  const kap = document.getElementById(kapId);
  if (!kap) return;
  D.kapId = kapId;
  if (!D.ay) { const b = new Date(); D.ay = new Date(b.getFullYear(), b.getMonth(), 1, 12); }
  const ogrenciId = String(P()?.state?.veliAktifOgrenci?.id || '');
  if (ogrenciId !== D.ogrenciId) D.harita = new Map();
  ayCiz();
  try { await veriYukle(); } catch (e) { console.warn('ana takvim:', e?.message); }
  ayCiz();
}

function ayCiz() {
  const kap = document.getElementById(D.kapId);
  if (!kap) return;
  const yil = D.ay.getFullYear(), ay = D.ay.getMonth();
  const bugun = bugunAnahtari();
  const buAy = gunAnahtari(D.ay).slice(0, 7) === bugun.slice(0, 7);
  const hucreler = ayHucreleri(yil, ay);
  kap.classList.add('vat');
  kap.setAttribute('aria-label', 'Aylık takvim');
  kap.innerHTML = `
    <div class="vat-bas">
      <div class="vat-baslik">
        <h3><span class="vat-ay">${AYLAR[ay]}</span> ${yil}</h3>
        <p class="vat-ipucu">${ikon('pointer', 15)}<span>Bir güne dokunun; o günün planını görün, randevu isteyin ya da izin bildirin.</span></p>
      </div>
      <div class="vat-gezinme">
        ${buAy ? '' : `<button type="button" class="vat-bugun-dugme" data-vat-git="bugun">Bugün</button>`}
        <button type="button" class="vat-ok" data-vat-git="-1" aria-label="Önceki ay">${ikon('chevron-left', 18)}</button>
        <button type="button" class="vat-ok" data-vat-git="1" aria-label="Sonraki ay">${ikon('chevron-right', 18)}</button>
      </div>
    </div>
    <div class="vat-govde">
      <div class="vat-izgara">
        ${GUN_BASLIK.map((g, i) => `<span class="vat-gb${i > 4 ? ' vat-gb-hs' : ''}" aria-hidden="true">${g}</span>`).join('')}
        ${hucreler.map(h => hucreHtml(h, bugun)).join('')}
      </div>
      <aside class="vat-yan">${yaklasanHtml(bugun)}</aside>
    </div>
    <div class="vat-lejant" aria-hidden="true">${Object.entries(TURLER).map(([k, t]) => `<span><i style="--r:${t.renk}"></i>${esc(k === 'izin' ? 'İzin' : t.ad)}</span>`).join('')}</div>`;
  kap.querySelectorAll('[data-vat-gun]').forEach(b => b.addEventListener('click', () => gunAc(b.dataset.vatGun)));
  kap.querySelectorAll('[data-vat-git]').forEach(b => b.addEventListener('click', () => {
    const g = b.dataset.vatGit;
    if (g === 'bugun') { const t = new Date(); D.ay = new Date(t.getFullYear(), t.getMonth(), 1, 12); }
    else D.ay = new Date(D.ay.getFullYear(), D.ay.getMonth() + Number(g), 1, 12);
    ayCiz();
  }));
  ikonCiz();
}

function hucreHtml(h, bugun) {
  const kayitlar = D.harita.get(h.tarih) || [];
  const dr = gunDurumu(h.tarih, bugun, kayitlar);
  const turler = [...new Set(kayitlar.map(k => k.tur))];
  const sinif = ['vat-gun', h.disAy && 'vat-dis', dr.haftaSonu && 'vat-hs', dr.gecmis && 'vat-gecmis', dr.bugun && 'vat-bugun', dr.tatil && 'vat-tatil', kayitlar.length && 'vat-dolu'].filter(Boolean).join(' ');
  const etiket = [gunBasligi(h.tarih), dr.bugun ? 'bugün' : '', kayitlar.length ? `${kayitlar.length} kayıt` : '', dr.tatil ? 'tatil' : ''].filter(Boolean).join(', ');
  const ilk = kayitlar[0];
  return `<button type="button" class="${sinif}" data-vat-gun="${h.tarih}" aria-label="${esc(etiket)}"${dr.bugun ? ' aria-current="date"' : ''}>
    <span class="vat-no">${h.gun}</span>
    ${ilk ? `<span class="vat-etiket" style="--r:${TURLER[ilk.tur].renk};--a:${TURLER[ilk.tur].acik}">${esc(ilk.baslik)}</span>` : ''}
    ${turler.length ? `<span class="vat-noktalar">${turler.slice(0, 4).map(t => `<i style="--r:${TURLER[t].renk}"></i>`).join('')}</span>` : ''}
  </button>`;
}

function yaklasanHtml(bugun) {
  const gunler = [...D.harita.keys()].filter(g => g >= bugun).sort().slice(0, 12);
  const liste = [];
  for (const g of gunler) for (const k of D.harita.get(g)) { if (liste.length < 4) liste.push({ g, k }); }
  return `<h4>Yaklaşanlar</h4>
    ${liste.length ? `<ul class="vat-yakin">${liste.map(({ g, k }) => {
      const d = anahtardanTarih(g), t = TURLER[k.tur];
      return `<li><button type="button" data-vat-gun="${g}" style="--r:${t.renk};--a:${t.acik}">
        <span class="vat-yakin-tarih"><b>${d.getDate()}</b><small>${AYLAR_KISA[d.getMonth()]}</small></span>
        <span class="vat-yakin-metin"><strong>${esc(k.baslik)}</strong><small>${esc([goreliGun(g, bugun) || GUNLER[d.getDay()], k.saat].filter(Boolean).join(' · '))}</small></span>
      </button></li>`; }).join('')}</ul>`
      : `<p class="vat-yakin-bos">Önümüzdeki günlerde planlanmış bir şey görünmüyor.</p>`}
    <button type="button" class="vat-tum" onclick="window.caGo && window.caGo('takvim')">${ikon('calendar-days', 16)}Tüm takvim</button>`;
}

// ═════════════════════════ GÜN PENCERESİ ═════════════════════════
let acikPencere = null;

function gunAc(tarih) {
  pencereKapat(true);
  const bugun = bugunAnahtari();
  const kayitlar = D.harita.get(tarih) || [];
  const dr = gunDurumu(tarih, bugun, kayitlar);
  const d = anahtardanTarih(tarih);
  const alt = [goreliGun(tarih, bugun), dr.tatil ? 'Tatil' : dr.haftaSonu ? 'Hafta sonu · okul kapalı' : 'Okul günü'].filter(Boolean).join(' · ');
  const kok = document.createElement('div');
  kok.className = 'vkp-arka cicek-app vat-arka';
  kok.innerHTML = `<div class="vkp-sayfa vat-sayfa" role="dialog" aria-modal="true" aria-labelledby="vatGunBaslik" aria-label="Takvim günü" data-vz-zeky="takvim" style="--vkp-renk:#2E6A9E;--vkp-acik:#E9F3FC">
    <div class="vkp-tutamak" aria-hidden="true"></div>
    <header class="vkp-sayfa-bas"><span class="vkp-ikon vat-tarih-rozet" aria-hidden="true"><b>${d.getDate()}</b><small>${AYLAR_KISA[d.getMonth()]}</small></span>
      <div><h3 id="vatGunBaslik">${esc(gunBasligi(tarih))}</h3><p>${esc(alt)}</p></div>
      <button type="button" class="vkp-x" aria-label="Kapat">${ikon('x', 18)}</button></header>
    <div class="vkp-govde">
      <section class="vat-gun-liste" aria-label="O günün planı">${gunListesiHtml(kayitlar)}</section>
      ${planlaHtml(tarih, dr)}
    </div>
    <div class="vkp-alt vkp-alt-iki"><button type="button" class="vkp-ikincil" data-vat-tum>${ikon('calendar-days', 17)}Tüm takvim</button>
      <button type="button" class="vkp-tamam" data-vat-kapat>${ikon('check', 17)}Tamam</button></div>
  </div>`;
  document.body.appendChild(kok);
  document.body.classList.add('vkp-kilit');
  acikPencere = kok;
  const kapat = () => pencereKapat();
  kok.querySelector('.vkp-x').addEventListener('click', kapat);
  kok.querySelector('[data-vat-kapat]').addEventListener('click', kapat);
  kok.querySelector('[data-vat-tum]').addEventListener('click', () => { pencereKapat(); window.caGo?.('takvim'); });
  kok.addEventListener('click', e => { if (e.target === kok) kapat(); });
  document.addEventListener('keydown', tus, true);
  kok.querySelectorAll('[data-vat-etkinlik]').forEach(b => b.addEventListener('click', () => {
    const k = kayitlar[Number(b.dataset.vatEtkinlik)];
    if (!k?.kaynak) return;
    pencereKapat();
    window.takvimEtkinlikDetayAc?.(k.kaynak);
  }));
  kok.querySelectorAll('[data-vat-randevular]').forEach(b => b.addEventListener('click', () => { pencereKapat(); window.caGo?.('randevular'); }));
  kok.querySelector('[data-vat-randevu]')?.addEventListener('click', () => { pencereKapat(); window.caRandevuTalepAc?.({ gun: tarih }); });
  kok.querySelector('[data-vat-izin]')?.addEventListener('click', () => izinFormuAc(kok, tarih));
  ikonCiz();
  kok.querySelector('.vkp-tamam').focus({ preventScroll: true });
}

function tus(e) {
  if (e.key !== 'Escape' || !acikPencere) return;
  e.preventDefault(); e.stopPropagation();
  pencereKapat();
}

function pencereKapat(hemen = false) {
  if (!acikPencere) return;
  const kok = acikPencere;
  acikPencere = null;
  document.removeEventListener('keydown', tus, true);
  document.body.classList.remove('vkp-kilit');
  if (hemen) { kok.remove(); return; }
  kok.classList.add('vkp-kapaniyor');
  setTimeout(() => kok.remove(), 160);
}

function gunListesiHtml(kayitlar) {
  if (!kayitlar.length) return `<div class="vat-bos">${ikon('sparkles', 18)}<span>Bu gün için planlanmış bir şey yok.</span></div>`;
  return `<ul class="vat-kayitlar">${kayitlar.map((k, i) => {
    const t = TURLER[k.tur];
    const alt = [P()?.takvim && k.tur !== 'randevu' && k.tur !== 'izin' ? P().takvim.tipEtiket(k.tip) : t.ad, k.saat, k.konum, k.durum].filter(Boolean).join(' · ');
    const ik = k.tur === 'randevu' ? 'calendar-clock' : k.tur === 'izin' ? (IZIN_SEBEP_IKON[k.sebep] || 'notebook-pen') : k.tur === 'tatil' ? 'palmtree' : k.tur === 'toplanti' ? 'users-round' : 'party-popper';
    const tiklanir = k.tur === 'randevu' ? 'data-vat-randevular' : (k.tur !== 'izin' && k.kaynak?.id) ? `data-vat-etkinlik="${i}"` : '';
    const ic = `<span class="vat-kayit-ikon">${ikon(ik, 18)}</span><span class="vat-kayit-metin"><strong>${esc(k.baslik)}</strong><small>${esc(alt)}</small>${k.aciklama ? `<small>${esc(k.aciklama)}</small>` : ''}</span>`;
    return `<li style="--r:${t.renk};--a:${t.acik}">${tiklanir ? `<button type="button" class="vat-kayit" ${tiklanir}>${ic}${ikon('chevron-right', 16)}</button>` : `<div class="vat-kayit">${ic}</div>`}</li>`;
  }).join('')}</ul>`;
}

function planlaHtml(tarih, dr) {
  if (dr.gecmis) return '';
  if (!dr.planlanabilir) {
    return `<p class="vat-not">${ikon('info', 15)}<span>${dr.tatil ? 'Bu gün okul tatil.' : 'Hafta sonu okul kapalı.'} Randevu ve izin bildirimi okul günleri için yapılır.</span></p>`;
  }
  const randevu = randevuAcik();
  return `<section class="vat-planla" aria-label="Bu gün için planla">
    <h4>Bu gün için</h4>
    <div class="vat-eylemler">
      ${randevu ? `<button type="button" class="vat-eylem" data-vat-randevu style="--r:#0F766E;--a:#D5F5EF">
        <span class="vat-eylem-ikon">${ikon('calendar-plus', 20)}</span><span><strong>Randevu iste</strong><small>Öğretmen, rehberlik ya da müdürle</small></span></button>` : ''}
      <button type="button" class="vat-eylem" data-vat-izin style="--r:#7C3AED;--a:#EDE9FE">
        <span class="vat-eylem-ikon">${ikon('calendar-x-2', 20)}</span><span><strong>İzin bildir</strong><small>Gelmeyecek, erken alacağım, geç getireceğim</small></span></button>
    </div>
    <div class="vat-izin-form" hidden></div>
  </section>`;
}

async function izinFormuAc(kok, tarih) {
  const yer = kok.querySelector('.vat-izin-form');
  if (!yer) return;
  if (!yer.hidden) { yer.hidden = true; return; }
  const m = await window.modulYukle?.('veli-izinleri');
  const sebepler = typeof m?.izinSebepleri === 'function' ? m.izinSebepleri() : [];
  if (!m?.izinBildir || !sebepler.length) { P()?.toast?.('İzin bildirimi şu anda açılamadı', 'error'); return; }
  const ad = String(P()?.state?.veliAktifOgrenci?.ogrenciAdSoyad || 'Çocuğunuz').split(' ')[0];
  yer.hidden = false;
  yer.innerHTML = `
    <fieldset class="vat-sebepler"><legend>${esc(ad)} için ne bildirmek istiyorsunuz?</legend>
      ${sebepler.map((s, i) => `<label class="vat-sebep"><input type="radio" name="vatSebep" value="${esc(s.k)}"${i === 0 ? ' checked' : ''}>${ikon(IZIN_SEBEP_IKON[s.k] || 'notebook-pen', 16)}<span>${esc(s.ad)}</span></label>`).join('')}
    </fieldset>
    <div class="vat-form-satir">
      <label><span>Başlangıç</span><input type="date" value="${tarih}" disabled></label>
      <label><span>Bitiş</span><input type="date" id="vatIzinBitis" value="${tarih}" min="${tarih}"></label>
    </div>
    <label class="vat-form-not"><span>Açıklama <em>isteğe bağlı</em></span><input type="text" id="vatIzinNot" maxlength="300" placeholder="Örn. saat 14:00'te alacağım"></label>
    <div class="vat-form-dugmeler"><button type="button" class="vkp-ikincil" data-vat-vazgec>Vazgeç</button><button type="button" class="vkp-tamam" data-vat-gonder>${ikon('send', 16)}Bildir</button></div>`;
  ikonCiz();
  yer.querySelector('[data-vat-vazgec]').addEventListener('click', () => { yer.hidden = true; });
  yer.querySelector('[data-vat-gonder]').addEventListener('click', async (e) => {
    const dugme = e.currentTarget;
    if (dugme.disabled) return;
    dugme.disabled = true;
    const tamam = await m.izinBildir({
      sebep: yer.querySelector('input[name="vatSebep"]:checked')?.value || 'diger',
      baslangic: tarih,
      bitis: yer.querySelector('#vatIzinBitis')?.value || tarih,
      aciklama: yer.querySelector('#vatIzinNot')?.value || ''
    });
    dugme.disabled = false;
    if (!tamam) return;
    await veriYukle(true).catch(() => {});
    ayCiz();
    if (acikPencere === kok) gunAc(tarih);
  });
  yer.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

if (typeof window !== 'undefined') window.veliAnaTakvim = { ciz };

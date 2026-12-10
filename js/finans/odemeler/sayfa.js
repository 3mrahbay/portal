// ═══════════════════════════════════════════════════════════════
// ÖDEMELER — sol menüdeki ayrı sayfa (Muhasebe › Ödemeler)
// Çocuk × kalem tablosu: kim hangi ayı / kalemi ödemiş, eksik mi fazla mı,
// geciken var mı; her ödenmiş hücrede o tahsilatın fatura durumu.
// Aylara göre: tahsilat oranı + tahsilat → fatura akışı ve sıradaki işler.
// Hatırlatmalar: vadesi geçenlere önizlemeli, onaylı e-posta (tekli / toplu).
// Bu sayfa ödeme tutarı yazmaz; ödemeler öğrenci hesabından ve veli
// bildirimi onayından girilir, burada aynı kayıttan anında hesaplanır.
// ═══════════════════════════════════════════════════════════════
import {esc,para,bugun,kurus,tlCoz,tlGirdi} from '../core.js?v=290';
import {okulVerisi,sinirliMap} from '../data.js?v=257';
import {theme} from '../invoices/ui.js?v=259';
import {readDrafts,draftRows} from '../invoices/drafts.js?v=257';
import {zenginlestir} from '../invoices/workspace.js?v=260';
import {faturaDurumu,DURUMLAR,yetkili as faturaYetkili,faturaKes} from '../invoices/sayfa.js?v=262';
import {hesapAc,hatirlatmaAc} from '../payment-workspace.js';
import {hesapOku,hatirlatmaTaslagi,hatirlatmaGonder,planSatiriImzasi} from '../payment-actions.js';
import {TAHSILAT_YONTEMLERI,muhasebeTahsilatiKaydet,muhasebeTahsilatiGeriAl} from './tahsilat.js?v=2';
import {ucretsizPenceresi} from './ucretsiz.js?v=3';
import {kismiPenceresi, kismiNeden, ayAdi} from './kismi.js?v=2';
import {
  odemeYetkili,odemeMatrisi,ODEME_DURUMLARI,FATURA_GRUP_ADI,SUZGECLER,PLAN_SUZGECLERI,suzgecUygun,aySatirlari,faturaIsKuyrugu,
  sonHatirlatmaHaritasi,hatirlatmaAdaylari,kalemUzunAdi,VARSAYILAN_HATIRLATMA_ARALIGI
} from './cekirdek.js?v=5';

function css() {
  if (!document.getElementById('faturaSayfaCss')) { const l = document.createElement('link'); l.id = 'faturaSayfaCss'; l.rel = 'stylesheet'; l.href = new URL('../invoices/sayfa.css?v=258', import.meta.url).href; document.head.append(l); }
  if (!document.getElementById('odemelerSayfaCss')) { const l = document.createElement('link'); l.id = 'odemelerSayfaCss'; l.rel = 'stylesheet'; l.href = new URL('./sayfa.css?v=6', import.meta.url).href; document.head.append(l); }
}
const trTarih = s => /^\d{4}-\d{2}-\d{2}/.test(s || '') ? new Date(s.slice(0, 10) + 'T12:00:00Z').toLocaleDateString('tr-TR', {day: 'numeric', month: 'short', timeZone: 'UTC'}) : '';
const kisaPara = v => { const n = Number(v) || 0; return n >= 1e6 ? (n / 1e6).toLocaleString('tr-TR', {maximumFractionDigits: 2}) + ' mn ₺' : n >= 1000 ? (n / 1000).toLocaleString('tr-TR', {maximumFractionDigits: 1}) + ' bin ₺' : para(n); };
// Pencereler gövdeye eklenen ortak köke açılır: finans/fatura pencere stilleri
// (.finans-app / .invoice-workspace) uygulanır, tablo yeniden çizilince kapanmaz.
function diyalogKok() {
  let k = document.getElementById('odemelerDiyalogKok');
  if (!k) { k = document.createElement('div'); k.id = 'odemelerDiyalogKok'; k.className = 'finans-app invoice-workspace od-diyalog-kok'; document.body.append(k); }
  return k;
}
// Portal'da sol menü modülü, ZEKY'de sayfa: ctx.git verilirse o kullanılır.
const modulAc = (ctx, m) => { try { if (ctx.git) ctx.git(m); else window.modulSec?.(m); } catch (_) {} };
// Dar ekranda (telefon, ZEKY) tablo yerine çocuk kartları
const kartGorunumu = () => !!globalThis.matchMedia?.('(max-width: 700px)').matches;

// Faturalar sayfasıyla aynı satırlar (taslak + İşbaşı eşleştirmesi) → hücre göstergesi
// Muhasebe özeti de kullanır (js/finans/muhasebe/ozet.js)
export async function faturaKayitlariOku(ctx, data) {
  if (!faturaYetkili(ctx)) return {kayitlar: [], hata: ''};
  try {
    const rows = zenginlestir(await draftRows(data, await readDrafts(ctx))).filter(d => !d.unavailable);
    return {kayitlar: rows.map(d => {
      const durum = faturaDurumu(d);
      return {ogrenciId: d.source.ogrenciId, kalemId: d.source.kalemId, hareketId: d.source.hareketId, durum, oncelik: DURUMLAR[durum]?.oncelik || 0, no: d.mevcut?.no || '', faturaTarihi: d.mevcut?.tarih || '', ogrenci: d.name || '', uyari: !!d.uyari, sonGun: d.sure?.sonGun || '', tutar: d.amountMinor / 100, tarih: d.date};
    }), hata: ''};
  } catch (e) { return {kayitlar: [], hata: e.message}; }
}
async function sonHatirlatmalariOku({fb, db, donem}) {
  try { const s = await fb.getDocs(fb.query(fb.collection(db, 'mailLoglari'), fb.where('donem', '==', donem))); return sonHatirlatmaHaritasi(s.docs.map(d => d.data()), donem); }
  catch (_) { return {}; }
}
async function ayarOku({fb, db}) {
  try { const s = await fb.getDoc(fb.doc(db, 'ayarlar', 'odemeTakibi')); const g = Number(s.exists() && s.data().hatirlatmaAraligiGun); return {aralikGun: g > 0 && g <= 60 ? g : VARSAYILAN_HATIRLATMA_ARALIGI}; }
  catch (_) { return {aralikGun: VARSAYILAN_HATIRLATMA_ARALIGI}; }
}

// ── Hücre ──────────────────────────────────────────────────────
function hucreBasligi(o, k, h) {
  const p = [o.ad, kalemUzunAdi(k.id, h.ad), ODEME_DURUMLARI[h.durum]?.ad || ''];
  p.push(`Plan ${para(h.beklenen)} · Ödenen ${para(h.odenen)}${h.kalan > 0 ? ' · Kalan ' + para(h.kalan) : ''}${h.fazla > 0 ? ' · Fazla ' + para(h.fazla) : ''}`);
  if (h.vade) p.push('Son ödeme ' + trTarih(h.vade));
  if (h.fatura) p.push(h.fatura.ad + (h.fatura.no.length ? ' · No ' + h.fatura.no.join(', ') : ''));
  if (h.bildirim) p.push('Veli ödeme bildirimi onay bekliyor');
  if (h.elle) p.push('Tutar elle girilmiş, tahsilat hareketi yok');
  if (h.kalanOdeme) p.push(kismiNeden(h, o.kismiPesin));
  if (h.normalTutar !== undefined && !h.mahsup) p.push(`Normal tutar ${para(h.normalTutar)} · veliden istenmez`);
  if (h.mahsup) p.push(`Mahsup ${para(h.mahsup)} düşüldü (normal ${para(h.normalTutar)})`);
  return p.join(' · ');
}
// Kısmi peşin: kalan ödemenin ne zaman / nasıl kapanacağı
function kismiRozet(o) {
  const k = o.kismiPesin; if (!k || !(k.kalan > 0)) return '';
  const ay = k.ay ? ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'][Number(k.ay.slice(5)) - 1] + ' ' + k.ay.slice(2, 4) : '';
  return `<span class="od-plan" data-plan="kismi_kalan" title="${esc(`Peşin ${para(k.pesin)} ilk ${k.pesinAySayisi} ayı kapatır · kalan ${para(k.kalan)} ${k.sekli === 'tek' ? ay + ' tek seferde' : 'kalan aylara aylık'}`)}">kalan ${esc(kisaPara(k.kalan))}${k.sekli === 'tek' ? ' · ' + esc(ay) : ' · aylık'}</span>`;
}
// Peşin hücresinin penceresindeki açıklama (kısmi peşin)
function kismiPesinMetni(o) {
  const k = o.kismiPesin, oran = `%${esc(String(o.pesinOrani))}`;
  if (!k) return `Yıllık aidatın bir kısmı peşin ödeniyor; indirim (${oran}) tüm yıllık tutara uygulanır.`;
  const kalan = !(k.kalan > 0) ? 'Kalan yok; peşin bütün ayları kapatır.'
    : k.sekli === 'tek' ? `Kalan <b>${esc(para(k.kalan))}</b>, <b>${esc(ayAdi(k.ay))}</b> ayında tek seferde ödenir.`
    : `Kalan <b>${esc(para(k.kalan))}</b>, peşinin kapatmadığı ${Object.values(k.aylar || {}).filter(x => x.beklenen > 0).length} aya aylık ücretle bölünür.`;
  return `Kısmi peşin (${oran} indirim tüm yıllık tutara). Peşin <b>${esc(para(k.pesin))}</b>, ilk ayından başlayarak aylık ${esc(para(k.aylik))} ile <b>${k.pesinAySayisi} ayı</b> kapatır. ${kalan} Diğer ödemeler bu hesaba karışmaz. Değiştirmek için aşağıdaki “Kalan ödeme ayarı…”.`;
}
// Çocuk satırındaki ücretsiz / mahsup rozeti
function ucretsizRozet(o) {
  if (!o.ucretsiz) return o.digerUcretsiz?.length ? `<span class="od-plan" data-plan="ucretsiz" title="Diğer ödemelerde ücretsiz istisna">🎁 ${o.digerUcretsiz.length} kalem ücretsiz</span>` : '';
  const ad = o.ucretsiz === 'mahsup' ? (o.ucretsizKapsam === 'kismi' ? `🤝 Mahsup −${kisaPara(o.mahsupAylik)}/ay` : '🤝 Mahsup') : o.mebOncelikli ? '🏛️ MEB ücretsiz' : '🎁 Ücretsiz';
  return `<span class="od-plan" data-plan="${o.ucretsiz}" title="${esc((o.ucretsizNot ? o.ucretsizNot + ' · ' : '') + 'Bu dönem vazgeçilen: ' + para(o.vazgecilen))}">${esc(ad)}</span>`;
}
function hucreHtml(o, k, h) {
  if (!h || h.durum === 'bos') return '<td class="fm-bos"></td>';
  if (h.durum === 'yok') return `<td><span class="od-hucre" data-durum="yok" title="${esc(h.neden)}" aria-label="${esc(h.neden)}"><span>Yok</span></span></td>`;
  if (h.durum === 'pesinKapsar' || h.durum === 'kalanKapsar') {
    const neden = h.neden || kismiNeden(h, o.kismiPesin), hedef = h.durum === 'kalanKapsar' && o.kismiPesin?.ay ? o.kismiPesin.ay : '__pesin';
    return `<td><button type="button" class="od-hucre" data-durum="${h.durum}" data-ogr="${esc(o.id)}" data-kalem="${esc(hedef)}" title="${esc(o.ad + ' · ' + neden)}" aria-label="${esc(o.ad + ' · ' + k.etiket + ' · ' + neden)}"><span>${h.durum === 'kalanKapsar' ? 'Kalan' : h.pesindenOdenen > 0 && h.pesindenOdenen >= h.anlasilan - 0.01 ? '✓ Peşin' : 'Peşin'}</span></button></td>`;
  }
  const t = ODEME_DURUMLARI[h.durum], baslik = hucreBasligi(o, k, h);
  const alt = h.durum === 'kismi' || (h.durum === 'gecikti' && kurus(h.odenen) > 0) ? `<small>−${esc(kisaPara(h.kalan))}</small>` : h.durum === 'fazla' ? `<small>+${esc(kisaPara(h.fazla))}</small>` : '';
  return `<td><button type="button" class="od-hucre" data-durum="${h.durum}"${h.elle ? ' data-elle="1"' : ''}${h.mahsup && h.durum !== 'mahsup' ? ' data-mahsup="1"' : ''}${h.kalanOdeme ? ' data-kalan="1"' : ''} data-ogr="${esc(o.id)}" data-kalem="${esc(k.id)}" title="${esc(baslik)}" aria-label="${esc(baslik)}"><span>${esc(t.kisa)}</span>${alt}${h.bildirim ? '<i class="od-bildirim" aria-hidden="true"></i>' : ''}${h.fatura ? `<b class="od-fatura" data-f="${h.fatura.grup}" aria-hidden="true">F</b>` : ''}</button></td>`;
}
export function matrisHtml(m, {ara = '', sinif = '', suzgec = '', sutun = 'tum', kart = false, planSec = ''} = {}) {
  const q = ara.toLocaleLowerCase('tr');
  const liste = m.ogrenciler.filter(o => (!q || [o.ad, o.veli].join(' ').toLocaleLowerCase('tr').includes(q)) && (!sinif || o.sinif === sinif) && (!planSec || o.plan === planSec) && suzgecUygun(o, suzgec));
  const kolonlar = m.kolonlar.filter(k => sutun === 'tum' || (sutun === 'ay' ? k.tur === 'ay' : k.tur !== 'ay'));
  if (kart) return kartlarHtml(liste, kolonlar);
  const top = k => liste.reduce((s, o) => s + kurus(o[k]), 0) / 100;
  return `<div class="fm-tablo-kap"><table class="fm-tablo od-tablo"><thead><tr><th scope="col">Çocuk</th>${kolonlar.map(k => `<th scope="col" data-tur="${k.tur}">${esc(k.etiket)}</th>`).join('')}<th scope="col" class="od-sag" title="Bu aya kadar ödenmesi gereken; gelecek aylar hariç">Açık borç</th><th scope="col" class="od-sag">Gecikmiş</th><th scope="col">Son hatırlatma</th></tr></thead><tbody>${
    liste.map(o => `<tr><th scope="row"><button type="button" class="od-cocuk" data-hesap="${esc(o.id)}" title="Öğrenci hesabını aç"><b>${esc(o.ad)}</b><small>${esc(o.sinif || 'Sınıf yok')}${o.bildirim ? ' · <em>bildirim var</em>' : ''}</small><span class="od-plan" data-plan="${o.plan}">${esc(o.planAdi)}${o.plan === 'pesin' || o.plan === 'kismi_pesin' ? ' %' + esc(String(o.pesinOrani)) : ''}</span>${kismiRozet(o)}${ucretsizRozet(o)}</button></th>${kolonlar.map(k => hucreHtml(o, k, o.hucreler[k.id])).join('')}<td class="od-sag od-kalan" data-sifir="${o.acik ? 'hayir' : 'evet'}" title="Dönem kalanı (gelecek aylar dahil): ${esc(para(o.kalan))}">${o.plansiz ? '<span class="od-soluk">Plan yok</span>' : o.acik ? esc(para(o.acik)) : '✓'}</td><td class="od-sag od-geciken">${o.geciken ? esc(para(o.geciken)) : '<span class="od-soluk">—</span>'}</td><td class="od-hatirlatma">${o.sonHatirlatma ? esc(trTarih(o.sonHatirlatma)) : '<span class="od-soluk">—</span>'}</td></tr>`).join('')
    || `<tr><td colspan="${kolonlar.length + 4}" class="fm-yok">Eşleşen çocuk yok.</td></tr>`}</tbody>${liste.length ? `<tfoot><tr><th scope="row">${liste.length} çocuk</th><td colspan="${kolonlar.length}"></td><td class="od-sag" title="Dönem kalanı: ${esc(para(top('kalan')))}">${esc(para(top('acik')))}</td><td class="od-sag">${esc(para(top('geciken')))}</td><td></td></tr></tfoot>` : ''}</table></div>`;
}

// Telefon görünümü: her çocuk bir kart, kalemler küçük hücreler halinde alt alta
function kartlarHtml(liste, kolonlar) {
  if (!liste.length) return '<p class="fm-yok">Eşleşen çocuk yok.</p>';
  return `<div class="od-kartlar">${liste.map(o => `<article class="od-kart"><header><button type="button" class="od-cocuk" data-hesap="${esc(o.id)}"><b>${esc(o.ad)}</b><small>${esc(o.sinif || 'Sınıf yok')}${o.bildirim ? ' · <em>bildirim var</em>' : ''}</small><span class="od-plan" data-plan="${o.plan}">${esc(o.planAdi)}${o.plan === 'pesin' || o.plan === 'kismi_pesin' ? ' %' + esc(String(o.pesinOrani)) : ''}</span>${kismiRozet(o)}${ucretsizRozet(o)}</button><div class="od-kart-tutar">${o.plansiz ? '<span class="od-soluk">Plan yok</span>' : o.acik ? `<b>${esc(para(o.acik))}</b><small>açık borç</small>` : '<b class="od-tamam">✓ Borç yok</b>'}${o.geciken ? `<small class="od-geciken">${esc(para(o.geciken))} gecikmiş</small>` : ''}</div></header>
    <div class="od-kart-hucreler">${kolonlar.map(k => { const h = o.hucreler[k.id]; if (!h || ['bos', 'yok', 'pesinKapsar', 'kalanKapsar', 'ucretsiz', 'mahsup'].includes(h.durum)) return ''; return `<div class="od-mini"><small>${esc(k.etiket)}</small>${hucreHtml(o, k, h).replace(/^<td>|<\/td>$/g, '')}</div>`; }).join('')}</div>
    ${o.sonHatirlatma ? `<footer>Son hatırlatma: ${esc(trTarih(o.sonHatirlatma))}</footer>` : ''}</article>`).join('')}</div>`;
}

// ── Aylara göre (tahsilat → fatura akışı) ──────────────────────
function ayTablosuHtml(satirlar, faturaGorunur) {
  return `<div class="fm-tablo-kap"><table class="fm-tablo od-ay-tablo"><thead><tr><th scope="col">Ay / kalem</th><th scope="col" class="od-sag">Beklenen</th><th scope="col" class="od-sag">Tahsil edilen</th><th scope="col">Oran</th><th scope="col">Ödeyen</th><th scope="col">Eksik / gecikmiş</th>${faturaGorunur ? '<th scope="col">Fatura kesildi</th><th scope="col">Taslak / hazır</th><th scope="col">Fatura bekliyor</th><th scope="col">Fatura son günü</th>' : ''}</tr></thead><tbody>${
    satirlar.map(s => `<tr${s.gelecek ? ' class="od-gelecek"' : ''}><th scope="row"><b>${esc(s.etiket)}</b>${s.gelecek ? '<small>Vadesi gelmedi</small>' : ''}</th><td class="od-sag">${esc(para(s.beklenen))}</td><td class="od-sag">${esc(para(s.odenen))}</td><td><div class="od-oran" role="img" aria-label="Yüzde ${s.oran}"><i style="width:${s.oran}%"></i></div><small>%${s.oran}</small></td><td>${s.odeyen} / ${s.cocuk}</td><td>${s.kismi || s.gecikti ? `${s.kismi ? `<span class="od-etiket" data-ton="warn">${s.kismi} kısmi</span>` : ''} ${s.gecikti ? `<span class="od-etiket" data-ton="danger">${s.gecikti} gecikti</span>` : ''}` : '<span class="od-soluk">—</span>'}</td>${faturaGorunur ? `<td><span class="od-etiket" data-ton="ok">${s.kesildi}</span></td><td>${s.hazirlaniyor ? `<span class="od-etiket" data-ton="info">${s.hazirlaniyor}</span>` : '<span class="od-soluk">0</span>'}</td><td>${s.faturaBekliyor || s.faturaGecikti || s.kontrol ? `${s.faturaBekliyor ? `<span class="od-etiket" data-ton="warn">${s.faturaBekliyor} bekliyor</span>` : ''} ${s.faturaGecikti ? `<span class="od-etiket" data-ton="danger">${s.faturaGecikti} gecikti</span>` : ''} ${s.kontrol ? `<span class="od-etiket" data-ton="danger">${s.kontrol} kontrol</span>` : ''}` : '<span class="od-soluk">—</span>'}</td><td>${s.sonGun ? `${esc(trTarih(s.sonGun))}${(s.faturaBekliyor || s.faturaGecikti) && s.kalanGun !== null ? `<small class="od-kalangun" data-gecti="${s.kalanGun < 0}">${s.kalanGun < 0 ? -s.kalanGun + ' gün geçti' : s.kalanGun === 0 ? 'bugün' : s.kalanGun + ' gün kaldı'}</small>` : ''}` : '<small>Tahsilattan 7 gün</small>'}</td>` : ''}</tr>`).join('')
    || '<tr><td colspan="10" class="fm-yok">Ödeme planı tanımlı öğrenci yok.</td></tr>'}</tbody></table></div>`;
}
function akisHtml(m, kuyruk, faturaKayitlari, faturaGorunur) {
  const z = m.ozet, tahsilat = faturaKayitlari.length;
  const kesildi = faturaKayitlari.filter(f => f.durum === 'kesildi').length, hazir = faturaKayitlari.filter(f => ['hazir', 'taslak'].includes(f.durum)).length;
  const adimlar = [
    {ad: 'Ödeme planı', deger: para(z.beklenen), alt: `${z.ogrenci} çocuk`},
    {ad: 'Tahsil edildi', deger: para(z.odenen), alt: faturaGorunur ? `${tahsilat} tahsilat kaydı` : `%${z.oran}`},
    ...(faturaGorunur ? [
      {ad: 'Fatura taslağı / hazır', deger: String(hazir), alt: 'İnceleniyor'},
      {ad: "İşbaşı'nda kesildi", deger: String(kesildi), alt: tahsilat ? `%${Math.round(kesildi / tahsilat * 100)} faturalandı` : ''}
    ] : [])
  ];
  return `<ol class="od-akis">${adimlar.map((a, i) => `<li><span class="od-akis-no">${i + 1}</span><div><small>${esc(a.ad)}</small><b>${esc(a.deger)}</b><em>${esc(a.alt)}</em></div></li>`).join('')}</ol>
  ${faturaGorunur ? `<section class="od-kuyruk"><h3>Sıradaki işler</h3>${kuyruk.isler.length ? `<ul>${kuyruk.isler.map(i => `<li data-ton="${i.ton}"><b>${i.sayi}</b><div><strong>${esc(i.ad)}</strong><small>${esc(i.aciklama)}</small></div></li>`).join('')}</ul><button type="button" class="od-birincil" data-git="faturalar">Faturalar sayfasında aç →</button>` : '<p class="od-tamam">Faturalandırmada bekleyen iş yok. 🎉</p>'}</section>` : ''}`;
}

// ── Detay penceresi (hücreye tıklayınca) ───────────────────────
function pencere(kok, baslik, sinif = '') {
  const d = document.createElement('dialog'); d.className = 'invoice-dialog od-pencere ' + sinif;
  d.innerHTML = `<div class="invoice-dialog-heading"><h2>${esc(baslik)}</h2><button type="button" data-close aria-label="Kapat">×</button></div><div class="od-pencere-govde"></div>`;
  kok.append(d); d.showModal(); d.onclose = () => d.remove(); d.querySelector('[data-close]').onclick = () => d.close();
  return d;
}
function detayPenceresi(kok, ctx, {o, h, faturaKayitlari, faturaGorunur, yenile}) {
  kok = diyalogKok(); const d = pencere(kok, `${o.ad} · ${kalemUzunAdi(h.kalemId, h.ad)}`), govde = d.querySelector('.od-pencere-govde');
  const veri = (ctx._veri?.ogrenciler || []).find(x => x.id === o.id);
  const satir = veri?.plan?.satirlar.find(r => r.id === h.kalemId);
  const hareketler = satir?.record?.hareketler || [];
  const fMap = new Map(faturaKayitlari.filter(f => f.ogrenciId === o.id && f.kalemId === h.kalemId).map(f => [f.hareketId, f]));
  const fListe = [...fMap.values()];
  const faturaHucre = id => { const f = fMap.get(id) || (fListe.length === 1 && !hareketler.length ? fListe[0] : null); return f ? `<span class="fm-hucre" data-durum="${esc(f.durum)}">${esc(DURUMLAR[f.durum]?.kisa || f.durum)}</span>${f.no ? `<small>No ${esc(f.no)}</small>` : ''}` : '<span class="od-soluk">—</span>'; };
  govde.innerHTML = `<dl class="od-detay">
    <div><dt>Durum</dt><dd><span class="od-hucre" data-durum="${h.durum}"><span>${esc(ODEME_DURUMLARI[h.durum].ad)}</span></span></dd></div>
    <div><dt>Plandaki tutar</dt><dd>${esc(para(h.beklenen))}</dd></div><div><dt>Ödenen</dt><dd>${esc(para(h.odenen))}</dd></div>
    <div><dt>${h.fazla > 0 ? 'Fazla ödeme' : 'Kalan'}</dt><dd data-ton="${h.fazla > 0 ? 'fazla' : h.kalan > 0 ? 'eksik' : 'tamam'}">${esc(para(h.fazla > 0 ? h.fazla : h.kalan))}</dd></div>
    <div><dt>Son ödeme tarihi</dt><dd>${esc(trTarih(h.vade) || 'Belirtilmemiş')}</dd></div>
    ${faturaGorunur && h.fatura ? `<div><dt>Fatura</dt><dd>${esc(h.fatura.ad)}${h.fatura.no.length ? ' · No ' + esc(h.fatura.no.join(', ')) : ''}</dd></div>` : ''}
  </dl>
  ${h.bildirim ? `<p class="od-uyari" data-ton="info">Velinin bu kalem için ${h.bildirim} ödeme bildirimi onay bekliyor. Öğrenci hesabından kontrol edip onaylayın; onaylanınca tutar buraya kendiliğinden işlenir.</p>` : ''}
  ${h.kalemId === '__pesin' ? `<p class="od-uyari" data-ton="info">${o.plan === 'pesin' ? `Yıllık aidat tek seferde peşin ödeniyor (%${esc(String(o.pesinOrani))} peşin indirimi dahil). Aylar ayrıca ödenmez.` : kismiPesinMetni(o)}</p>` : ''}
  ${h.kalemId === '__pesin' && !(kurus(h.odenen) > 0) ? '<p class="od-uyari" data-ton="warn">Aidat ekranındaki “peşin” işareti tek başına ödeme sayılmaz. Veli peşin ödediyse tutarı ve ödeme tarihini aşağıdan girin; faturası da bu tahsilata bağlanır.</p>' : ''}
  ${h.durum === 'ucretsiz' || h.durum === 'mahsup' ? `<p class="od-uyari" data-ton="info">${h.durum === 'mahsup' ? 'Bu kalem mahsupla karşılanıyor' : 'Bu kalem bu dönem ücretsiz'}: normal tutar ${esc(para(h.normalTutar || 0))}. Veliden istenmez; borç, tahsilat ve toplamlara girmez.${o.ucretsizNot ? ' · ' + esc(o.ucretsizNot) : ''}</p>` : ''}
  ${h.mahsup && h.durum !== 'mahsup' ? `<p class="od-uyari" data-ton="info">Kısmi mahsup: normal ${esc(para(h.normalTutar))} tutardan ${esc(para(h.mahsup))} düşüldü; veli ${esc(para(h.beklenen))} öder.</p>` : ''}
  ${h.elle ? '<p class="od-uyari" data-ton="warn">Bu tutar aidat kutucuğuna elle girilmiş; tek tek tahsilat hareketi ve banka eşleşmesi yok. Fatura taslağı hazırlanabilir, ancak otomatik kesime alınmaz (yanlış/mükerrer fatura güvencesi).</p>' : ''}
  ${h.fazla > 0 ? '<p class="od-uyari" data-ton="fazla">Plandan fazla ödeme var. İade mi edilecek, sonraki aya mı sayılacak? Öğrenci hesabında karar verip kaydedin; fatura yalnız tahsil edilen tutar için kesilir.</p>' : ''}
  ${tahsilatFormu(h, satir)}
  <div data-geri-form></div>
  <h3 class="od-alt-baslik">Tahsilat hareketleri</h3>
  ${hareketler.length ? `<div class="od-hareket-kap"><table class="od-hareket"><thead><tr><th>Tarih</th><th class="od-sag">Tutar</th><th>Yöntem</th>${faturaGorunur ? '<th>Fatura</th>' : ''}<th></th></tr></thead><tbody>${hareketler.map(x => `<tr${Number(x.tutar) < 0 ? ' class="od-ters"' : ''}><td>${esc(trTarih(x.tarih) || '—')}</td><td class="od-sag">${esc(para(x.tutar))}</td><td>${esc(x.tur === 'iade' ? 'İade' : x.tur === 'duzeltme' ? 'Düzeltme' + (x.neden ? ' · ' + x.neden : '') : x.eskiKayit ? 'Devreden' : (TAHSILAT_YONTEMLERI[x.yontem] || x.yontem || '—'))}${x.kaynak === 'muhasebe' && Number(x.tutar) > 0 ? `<small>Ödemeler ekranından · ${esc(x.giren || '')}${x.not ? ' · ' + esc(x.not) : ''}</small>` : ''}</td>${faturaGorunur ? `<td>${Number(x.tutar) > 0 ? faturaHucre(x.id || '') : ''}</td>` : ''}<td>${x.kaynak === 'muhasebe' && Number(x.tutar) > 0 && !hareketler.some(y => y.tersKayitId === x.id) ? `<button type="button" class="od-kucuk" data-geri="${esc(x.id)}">Geri al</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : `<p class="od-soluk">${kurus(h.odenen) > 0 ? 'Hareket kaydı yok (toplam tutar elle girilmiş).' : 'Henüz ödeme yok.'}</p>`}
  <div class="od-pencere-alt">
    <button type="button" data-hesap>Öğrenci hesabını aç</button>
    ${o.kismiPesin ? '<button type="button" data-kismi>💎 Kalan ödeme ayarı…</button>' : ''}
    <button type="button" data-ucretsiz>${h.kalemId.startsWith('diger-') ? (h.durum === 'ucretsiz' ? '🎁 Ücretliye çevir…' : '🎁 Bu kalemi ücretsiz yap…') : (o.ucretsiz ? '🎁 Ücretsiz / mahsup ayarı…' : '🎁 Ücretsiz / mahsup yap…')}</button>
    ${h.kalan > 0 ? '<button type="button" data-hatirlat>Bu kalem için hatırlat</button>' : ''}
    ${faturaGorunur && kurus(h.odenen) > 0 ? '<button type="button" class="od-birincil" data-fatura>🧾 Faturasını kes</button>' : ''}
  </div>`;
  govde.querySelector('[data-hesap]').onclick = () => { d.close(); hesapAc(kok, ctx, {ogrenciId: o.id, donem: ctx.donem, onDirtyClose: yenile}); };
  govde.querySelector('[data-kismi]')?.addEventListener('click', () => { d.close(); kismiPenceresi(kok, ctx, {o, veri: veri?.veri, yenile}); });
  govde.querySelector('[data-ucretsiz]').onclick = () => { d.close(); ucretsizPenceresi(kok, ctx, {o, veri: veri?.veri, kalemId: h.kalemId, yenile}); };
  govde.querySelector('[data-hatirlat]')?.addEventListener('click', () => { d.close(); hatirlatmaAc(kok, ctx, {ogrenciId: o.id, donem: ctx.donem, kalem: h.kalemId}); });
  govde.querySelector('[data-fatura]')?.addEventListener('click', () => { d.close(); faturaKes(ctx, {ogrenciId: o.id, kalemId: h.kalemId, onSaved: () => yenile()}); });
  tahsilatBagla(d, govde, ctx, {o, h, satir, faturaGorunur, yenile});
  govde.querySelectorAll('[data-geri]').forEach(b => b.onclick = () => geriAlFormu(d, govde.querySelector('[data-geri-form]'), ctx, {o, h, hareket: hareketler.find(x => x.id === b.dataset.geri), yenile}));
}

// ── Ödemeler penceresinden tahsilat ────────────────────────────
// Ödenmemiş kalemde "Ödendi olarak kaydet", kısmi ödemede "Kalanı tamamla".
// Tutar varsayılan olarak kalan borçtur; azaltılabilir (yine kısmi kalır), aşılamaz.
// TL girişi ortak: core.js › tlCoz / tlGirdi
export {tlCoz};
function tahsilatFormu(h, satir) {
  if (!(h.kalan > 0) || !satir) return '';
  // Velinin bekleyen bildirimi varken ayrıca tahsilat girmek çift kayıt doğurur.
  if (h.bildirim) return '<p class="od-uyari" data-ton="warn">Bu kalem için tahsilat girmeden önce velinin bekleyen bildirimini öğrenci hesabından onaylayın ya da reddedin (çift kayıt olmasın).</p>';
  const kismi = kurus(h.odenen) > 0, baslik = kismi ? 'Kalanı tamamla' : 'Ödendi olarak kaydet';
  return `<form class="od-tahsilat" data-tahsilat novalidate>
    <h3 class="od-alt-baslik">${baslik}</h3>
    <p class="od-tahsilat-not">${kismi ? `Bu kalemde ${esc(para(h.odenen))} ödenmiş, kalan ${esc(para(h.kalan))}. Alınan tutarı girin.` : `Plandaki tutar ${esc(para(h.beklenen))}. Velinin ödediği tutarı girin; eksikse kısmi olarak kaydedilir.`}</p>
    <div class="od-tahsilat-alanlar">
      <label>Tutar (₺)<input name="tutar" inputmode="decimal" autocomplete="off" value="${esc(tlGirdi(h.kalan))}" aria-describedby="odTahsilatIpucu"><small id="odTahsilatIpucu">En fazla ${esc(para(h.kalan))}</small></label>
      <label>Ödeme tarihi<input name="tarih" type="date" value="${bugun()}" max="${bugun()}"></label>
      <label>Yöntem<select name="yontem">${Object.entries(TAHSILAT_YONTEMLERI).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select></label>
      <label class="od-tahsilat-genis">Not (isteğe bağlı)<input name="not" maxlength="500" placeholder="Ör. dekont no, banka"></label>
    </div>
    <p class="od-tahsilat-hata" data-hata role="alert" hidden></p>
    <div class="od-tahsilat-onay" data-onay hidden></div>
    <div class="od-pencere-alt od-tahsilat-alt"><button type="submit" class="od-birincil" data-kaydet>${kismi ? 'Kalanı tamamla' : '✓ Ödendi olarak kaydet'}</button></div>
  </form>`;
}
function tahsilatBagla(d, govde, ctx, {o, h, satir, yenile}) {
  const f = govde.querySelector('[data-tahsilat]'); if (!f) return;
  const hata = f.querySelector('[data-hata]'), onay = f.querySelector('[data-onay]'), kaydet = f.querySelector('[data-kaydet]');
  const goster = m => { hata.hidden = !m; hata.textContent = m || ''; };
  const imza = planSatiriImzasi(satir);
  let bekleyen = null, mesgul = false;
  f.querySelectorAll('input,select').forEach(i => i.addEventListener('input', () => { bekleyen = null; onay.hidden = true; kaydet.hidden = false; goster(''); }));
  f.onsubmit = e => {
    e.preventDefault(); if (mesgul) return;
    const tutar = tlCoz(f.tutar.value), tarih = f.tarih.value, yontem = f.yontem.value, not = f.not.value.trim();
    if (!(tutar > 0)) return goster('Geçerli bir tutar girin.');
    if (kurus(tutar) > kurus(h.kalan)) return goster(`Tutar kalan borcu (${para(h.kalan)}) aşamaz. Fazla ödeme varsa öğrenci hesabından işleyin.`);
    if (!tarih || tarih > bugun()) return goster('Ödeme tarihi bugünden ileri olamaz.');
    goster('');
    bekleyen = {tutar, tarih, yontem, not};
    const tam = kurus(tutar) === kurus(h.kalan);
    onay.innerHTML = `<p><b>${esc(o.ad)}</b> · ${esc(kalemUzunAdi(h.kalemId, h.ad))}<br>${esc(para(tutar))} · ${esc(TAHSILAT_YONTEMLERI[yontem])} · ${esc(trTarih(tarih))}<br>${tam ? 'Kalem <b>ödendi</b> olarak kapanacak.' : `Kısmi ödeme: ${esc(para((kurus(h.kalan) - kurus(tutar)) / 100))} kalan olacak.`}</p><div><button type="button" data-vazgec>Vazgeç</button><button type="button" class="od-birincil" data-evet>Evet, kaydet</button></div>`;
    onay.hidden = false; kaydet.hidden = true;
    onay.querySelector('[data-vazgec]').onclick = () => { bekleyen = null; onay.hidden = true; kaydet.hidden = false; };
    onay.querySelector('[data-evet]').onclick = async () => {
      if (!bekleyen || mesgul) return; mesgul = true;
      onay.querySelectorAll('button').forEach(b => { b.disabled = true; }); onay.querySelector('[data-evet]').textContent = 'Kaydediliyor…';
      try {
        await muhasebeTahsilatiKaydet(ctx, {ogrenciId: o.id, donem: ctx.donem, kalemId: h.kalemId, ...bekleyen, planImza: imza});
        d.close();
        await yenile({mesaj: `${o.ad} · ${kalemUzunAdi(h.kalemId, h.ad)}: ${para(bekleyen.tutar)} tahsilat kaydedildi${tam ? ', kalem ödendi.' : ', kalan ' + para((kurus(h.kalan) - kurus(bekleyen.tutar)) / 100) + '.'}`, fatura: {ogrenciId: o.id, kalemId: h.kalemId}});
      } catch (err) {
        mesgul = false; onay.hidden = true; kaydet.hidden = false;
        goster('Kaydedilemedi: ' + (/permission|insufficient/i.test(err.message) ? 'Bu işlem için yetkiniz yok (Firestore kuralı).' : err.message));
      }
    };
  };
}
function geriAlFormu(d, kap, ctx, {o, h, hareket, yenile}) {
  if (!hareket) return;
  kap.innerHTML = `<form class="od-tahsilat od-geri" novalidate><h3 class="od-alt-baslik">Tahsilatı geri al</h3><p class="od-tahsilat-not">${esc(trTarih(hareket.tarih))} tarihli ${esc(para(hareket.tutar))} tahsilat ters kayıtla geri alınır; hareket silinmez, geçmişte görünür. Faturası kesildiyse ayrıca iptal/iade faturası gerekir.</p>
    <label class="od-tahsilat-genis">Neden (en az 5 karakter)<input name="neden" maxlength="500" placeholder="Ör. yanlış öğrenciye girildi"></label>
    <p class="od-tahsilat-hata" data-hata role="alert" hidden></p>
    <div class="od-pencere-alt od-tahsilat-alt"><button type="button" data-vazgec>Vazgeç</button><button type="submit" class="od-tehlike">Geri al</button></div></form>`;
  const f = kap.querySelector('form'), hata = f.querySelector('[data-hata]');
  f.neden.focus();
  f.querySelector('[data-vazgec]').onclick = () => { kap.innerHTML = ''; };
  let mesgul = false;
  f.onsubmit = async e => {
    e.preventDefault(); if (mesgul) return;
    const neden = f.neden.value.trim();
    if (neden.length < 5) { hata.hidden = false; hata.textContent = 'En az 5 karakterlik neden yazın.'; return; }
    mesgul = true; f.querySelectorAll('button').forEach(b => { b.disabled = true; });
    try {
      await muhasebeTahsilatiGeriAl(ctx, {ogrenciId: o.id, donem: ctx.donem, kalemId: h.kalemId, hareketId: hareket.id, neden, tarih: bugun()});
      d.close(); await yenile({mesaj: `${o.ad} · ${kalemUzunAdi(h.kalemId, h.ad)}: ${para(hareket.tutar)} tahsilat geri alındı.`});
    } catch (err) { mesgul = false; f.querySelectorAll('button').forEach(b => { b.disabled = false; }); hata.hidden = false; hata.textContent = 'Geri alınamadı: ' + err.message; }
  };
}

// ── Toplu hatırlatma ───────────────────────────────────────────
// Her çocuk için güncel hesap okunur, mevcut hatırlatma taslağı (vadesi gelmiş
// kalemler) hazırlanır; tek onayla sırayla gönderilir. Otomatik yeniden deneme yok.
async function topluHatirlatma(kok, ctx, adaylar, {bitti}) {
  kok = diyalogKok(); const d = pencere(kok, `Toplu ödeme hatırlatması · ${adaylar.length} çocuk`, 'od-toplu'), govde = d.querySelector('.od-pencere-govde');
  govde.innerHTML = '<p role="status">Güncel bakiyeler ve veli e-postaları kontrol ediliyor…</p>';
  const hazirlik = await sinirliMap(adaylar, async a => {
    try { const h = await hesapOku(ctx, a.id, ctx.donem); return {a, t: hatirlatmaTaslagi(h, '')}; }
    catch (e) { return {a, hata: e.message}; }
  });
  if (!d.open) return;
  const gonderilecek = hazirlik.filter(x => x.t), atlanan = hazirlik.filter(x => x.hata);
  govde.innerHTML = `<p>${gonderilecek.length} veliye vadesi geçmiş ödemeleri için e-posta gidecek${atlanan.length ? `, ${atlanan.length} çocuk atlanacak` : ''}.</p>
    <div class="od-hareket-kap"><table class="od-hareket"><thead><tr><th>Çocuk</th><th>Alıcı</th><th>Kalemler</th><th class="od-sag">Tutar</th><th>Sonuç</th></tr></thead><tbody>${
      hazirlik.map((x, i) => x.t ? `<tr><td>${esc(x.t.ogrenciAd)}</td><td>${x.t.alicilar.map(al => esc(al.email)).join('<br>')}</td><td>${x.t.rows.map(r => esc(r.ad)).join(', ')}</td><td class="od-sag">${esc(para(x.t.toplam))}</td><td data-sonuc="${i}"><span class="od-soluk">Hazır</span></td></tr>` : `<tr class="od-atlandi"><td>${esc(x.a.ad)}</td><td colspan="3">${esc(x.hata)}</td><td>Atlanacak</td></tr>`).join('')}</tbody></table></div>
    ${gonderilecek[0] ? `<details class="od-onizleme"><summary>E-posta örneğini göster (${esc(gonderilecek[0].t.ogrenciAd)})</summary><div>${gonderilecek[0].t.htmlContent}</div></details>` : ''}
    <label class="od-onay"><input type="checkbox" data-onay ${gonderilecek.length ? '' : 'disabled'}> Alıcıları ve tutarları kontrol ettim; ${gonderilecek.length} hatırlatmanın gönderilmesini onaylıyorum.</label>
    <p data-durum role="status"></p>
    <div class="od-pencere-alt"><button type="button" class="od-birincil" data-gonder disabled>Hatırlatmaları gönder</button></div>`;
  const onay = govde.querySelector('[data-onay]'), gonder = govde.querySelector('[data-gonder]');
  onay.onchange = () => { gonder.disabled = !onay.checked; };
  let denendi = false;
  gonder.onclick = async () => {
    if (denendi || !onay.checked) return; denendi = true; gonder.disabled = true; onay.disabled = true;
    const kapat = d.querySelector('[data-close]'); kapat.disabled = true;
    let basarili = 0, hatali = 0;
    for (const [i, x] of hazirlik.entries()) {
      if (!x.t) continue;
      const hucre = govde.querySelector(`[data-sonuc="${i}"]`); hucre.textContent = 'Gönderiliyor…';
      try { const r = await hatirlatmaGonder(ctx, x.t, true); basarili++; hucre.innerHTML = `<span class="od-etiket" data-ton="ok">Gönderildi</span>${r.logKaydedildi ? '' : '<small>Günlük yazılamadı</small>'}`; }
      catch (e) { hatali++; hucre.innerHTML = `<span class="od-etiket" data-ton="danger">Gönderilmedi</span><small>${esc(e.message)}</small>`; }
    }
    kapat.disabled = false;
    govde.querySelector('[data-durum]').textContent = `${basarili} hatırlatma gönderildi${hatali ? `, ${hatali} gönderilemedi. Gönderilemeyenleri tekrar denemeden önce gönderim kayıtlarını kontrol edin` : ''}.`;
    bitti?.();
  };
}

// ── Sayfa ──────────────────────────────────────────────────────
export async function odemelerSayfasi(root, ctx) {
  theme(root); css(); root.classList.add('fm-sayfa', 'od-sayfa');
  if (!odemeYetkili(ctx)) { root.textContent = 'Ödemeler için muhasebe veya yönetim yetkisi gerekir.'; return; }
  const faturaGorunur = faturaYetkili(ctx);
  // Muhasebe özetinden açılış: ctx.acilis.alt = "hatirlatma" | bir süzgeç | "pesin"
  const acilis = ctx.acilis?.alt || '';
  let gorunum = acilis === 'hatirlatma' ? 'hatirlatma' : 'cocuk', ara = '', sinif = '', suzgec = SUZGECLER[acilis] !== undefined && acilis ? acilis : '', sutun = 'tum', planSec = acilis === 'pesin' ? 'pesin' : '', data, m, fatura = {kayitlar: [], hata: ''}, ayar = {aralikGun: VARSAYILAN_HATIRLATMA_ARALIGI}, adaylar = [], yuklenme = '', dinleyici = null, ilkBildirim = null;
  let basari = null, tamSayfa = false, sayfaKonumu = 0;
  // sessiz: tahsilat sonrası yenileme — tablo yerinde kalır, kaydırma konumu korunur
  async function yukle(sessiz = false) {
    const kap = root.querySelector('#odMatris .fm-tablo-kap'), konum = {y: window.scrollY, rt: root.scrollTop, kl: kap?.scrollLeft || 0, kt: kap?.scrollTop || 0};
    if (sessiz !== true) root.innerHTML = '<p role="status" class="fm-yukleniyor">Ödemeler, tahsilatlar ve faturalar yükleniyor…</p>';
    try {
      data = await okulVerisi(ctx);
      const [f, son, a] = await Promise.all([faturaKayitlariOku(ctx, data), sonHatirlatmalariOku(ctx), ayarOku(ctx)]);
      fatura = f; ayar = a; ctx._veri = data;
      m = odemeMatrisi(data, {faturaKayitlari: fatura.kayitlar, sonHatirlatmalar: son});
      adaylar = hatirlatmaAdaylari(m, {aralikGun: ayar.aralikGun});
      yuklenme = new Date().toLocaleTimeString('tr-TR', {hour: '2-digit', minute: '2-digit'});
      ciz(); dinle();
      if (sessiz === true) { if (!tamSayfa) window.scrollTo(0, konum.y); root.scrollTop = konum.rt; const y = root.querySelector('#odMatris .fm-tablo-kap'); if (y) { y.scrollLeft = konum.kl; y.scrollTop = konum.kt; } }
    } catch (e) {
      root.innerHTML = `<p role="alert">Ödeme bilgileri okunamadı: ${esc(e.message)}</p><button type="button" id="odTekrar">Yeniden dene</button>`;
      root.querySelector('#odTekrar').onclick = () => yukle();
    }
  }
  // Yeni veli ödeme bildirimi gelince sayfa uyarır (bakiye değişmeden önce onay gerekir).
  function dinle() {
    if (dinleyici || !ctx.fb.onSnapshot) return;
    try {
      dinleyici = ctx.fb.onSnapshot(ctx.fb.query(ctx.fb.collection(ctx.db, 'odemeBildirimleri'), ctx.fb.where('donem', '==', ctx.donem)), s => {
        if (!root.isConnected) { dinleyici?.(); dinleyici = null; return; }
        const n = s.docs.filter(x => ['bekliyor', 'beklemede'].includes(x.data().durum)).length;
        if (ilkBildirim === null) { ilkBildirim = n; return; }
        if (n !== ilkBildirim) { const b = root.querySelector('#odYeni'); if (b) b.hidden = false; }
      }, () => {});
    } catch (_) {}
  }
  function ciz() {
    const z = m.ozet, siniflar = [...new Set(m.ogrenciler.map(o => o.sinif).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr'));
    const ayAdi = new Date(z.buAy + '-15T12:00:00Z').toLocaleDateString('tr-TR', {month: 'long', timeZone: 'UTC'});
    const kuyruk = faturaIsKuyrugu(fatura.kayitlar);
    const secili = adaylar.filter(a => a.secili).length;
    root.innerHTML = (ctx.basliksiz ? '' : `<header class="invoice-hero fm-hero od-hero"><div><span class="invoice-eyebrow">MUHASEBE / ÖDEMELER</span><h1>Ödemeler</h1><p>Her çocuğun her ay ve her kalemdeki ödemesi tek tabloda: ödenen, eksik, fazla ve geciken. Tahsilattan faturaya kadar süreç buradan izlenir.</p></div><span class="invoice-mode">${esc(ctx.donem)} dönemi · ${esc(yuklenme)}</span></header>`) + `
    ${basari ? `<p class="od-basari" role="status"><span>✓ ${esc(basari.mesaj)}</span>${basari.fatura && faturaGorunur ? '<button type="button" data-basari-fatura>🧾 Faturasını kes</button>' : ''}<button type="button" data-basari-kapat aria-label="Bildirimi kapat">×</button></p>` : ''}
    <p class="od-yeni" id="odYeni" hidden role="status">Yeni veli ödeme bildirimi geldi. <button type="button" data-yenile>Yenile</button></p>
    <div class="invoice-summary od-ozet">
      <div data-tone="plain"><span>Tahsil edilen</span><strong>${esc(kisaPara(z.odenen))}</strong><small>%${z.oran} · plan ${esc(kisaPara(z.beklenen))}</small></div>
      <div data-tone="ok"><span>${esc(ayAdi[0].toLocaleUpperCase('tr') + ayAdi.slice(1))} ayı</span><strong>${z.buAyVar ? `${z.buAyOdeyen} / ${z.buAyCocuk}` : '—'}</strong><small>${z.buAyVar ? `çocuk ödedi · ${esc(kisaPara(z.buAyOdenen))}` : 'Bu ay planda yok'}</small></div>
      <button type="button" data-tone="danger" data-suz="gecikti"><span>Gecikmiş</span><strong>${esc(kisaPara(z.geciken))}</strong><small>${z.gecikenCocuk} çocuk</small></button>
      <button type="button" data-tone="warn" data-suz="kismi"><span>Eksik / fazla ödeme</span><strong>${z.kismiHucre} / ${z.fazlaHucre}</strong><small>Kalem</small></button>
      <button type="button" data-tone="${z.bildirim ? 'info' : 'plain'}" data-suz="bildirim"><span>Veli bildirimi</span><strong>${z.bildirim}</strong><small>Onay bekliyor</small></button>
      ${z.ucretsizCocuk + z.mahsupCocuk > 0 || m.ogrenciler.some(o => o.digerUcretsiz?.length) ? `<button type="button" data-tone="mor" data-suz="ucretsiz"><span>Ücretsiz / mahsup</span><strong>${z.ucretsizCocuk + z.mahsupCocuk}</strong><small>${z.vazgecilen > 0 ? 'Vazgeçilen ' + esc(kisaPara(z.vazgecilen)) : 'Kalem istisnası'}</small></button>` : ''}
      ${faturaGorunur ? `<button type="button" data-tone="${z.faturaGeciken ? 'danger' : z.faturaBekleyen ? 'warn' : 'ok'}" data-suz="fatura"><span>Faturası bekleyen</span><strong>${z.faturaBekleyen}</strong><small>${z.faturaGeciken ? z.faturaGeciken + ' gecikmiş' : 'Süresi içinde'}</small></button>` : ''}
    </div>
    ${fatura.hata ? `<p class="od-uyari" data-ton="warn">Fatura durumları okunamadı (${esc(fatura.hata)}). Ödeme tablosu doğru; F göstergeleri eksik olabilir.</p>` : ''}
    <div class="od-sekme-satir"><nav class="fm-sekmeler" aria-label="Ödeme görünümü"><button type="button" data-g="cocuk" aria-pressed="${gorunum === 'cocuk'}">Çocuklara göre</button><button type="button" data-g="ay" aria-pressed="${gorunum === 'ay'}">Aylara göre · fatura akışı</button><button type="button" data-g="hatirlatma" aria-pressed="${gorunum === 'hatirlatma'}">Hatırlatmalar${adaylar.length ? ` <span class="od-rozet">${adaylar.length}</span>` : ''}</button></nav>
    <button type="button" class="od-tam-btn" data-tam aria-pressed="${tamSayfa}">${tamSayfa ? '↙ Normal Görünüme Dön' : '⛶ Tam Sayfa Yap'}</button></div>
    <section class="fm-cocuk od-bolum" ${gorunum === 'cocuk' ? '' : 'hidden'}>
      <div class="invoice-toolbar fm-arac"><label>Çocuk / veli ara<input id="odAra" value="${esc(ara)}" placeholder="Ad yazın"></label><label>Sınıf<select id="odSinif"><option value="">Tüm sınıflar</option>${siniflar.map(s => `<option ${s === sinif ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></label><label>Göster<select id="odSuz">${Object.entries(SUZGECLER).map(([k, v]) => `<option value="${k}" ${k === suzgec ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label><label>Ödeme planı<select id="odPlan">${Object.entries(PLAN_SUZGECLERI).map(([k, v]) => `<option value="${k}" ${k === planSec ? 'selected' : ''}>${esc(v)}${k ? ' (' + m.ogrenciler.filter(o => o.plan === k).length + ')' : ''}</option>`).join('')}</select></label><label>Sütunlar<select id="odSutun"><option value="tum" ${sutun === 'tum' ? 'selected' : ''}>Aylar + ek kalemler</option><option value="ay" ${sutun === 'ay' ? 'selected' : ''}>Yalnız aylar</option><option value="ek" ${sutun === 'ek' ? 'selected' : ''}>Peşin, peşinat ve ek kalemler</option></select></label><button type="button" data-yenile>Yenile</button></div>
      <details class="od-lejant-kap"${kartGorunumu() ? '' : ' open'}><summary>Renklerin anlamı</summary><div class="fm-lejant od-lejant">${['odendi', 'kismi', 'fazla', 'bekliyor', 'gecikti', 'gelecek'].map(x => `<span><b class="od-hucre" data-durum="${x}"><span>${esc(ODEME_DURUMLARI[x].kisa)}</span></b>${esc(ODEME_DURUMLARI[x].ad)}</span>`).join('')}<span><b class="od-hucre" data-durum="odendi" data-elle="1"><span>✓</span></b>Hareket kaydı yok</span><span><b class="od-hucre" data-durum="pesinKapsar"><span>Peşin</span></b>Ay, peşin ödemeye dahil</span><span><b class="od-hucre" data-durum="kalanKapsar"><span>Kalan</span></b>Kısmi peşin: kalan ödemeye dahil</span><span><b class="od-hucre" data-durum="bekliyor" data-kalan="1"><span>Bekliyor</span></b>Kalan ödeme ayı</span><span><b class="od-hucre" data-durum="yok"><span>Yok</span></b>Bu planda peşinat yok</span><span><b class="od-hucre" data-durum="bekliyor"><span>Bekliyor</span><i class="od-bildirim"></i></b>Veli bildirimi var</span>${faturaGorunur ? `<span class="od-lejant-f">${['kesildi', 'hazirlaniyor', 'bekliyor', 'gecikti'].map(g => `<b class="od-fatura" data-f="${g}">F</b>${esc(FATURA_GRUP_ADI[g])}`).join(' ')}</span>` : ''}</div></details>
      <div id="odMatris">${matrisHtml(m, {ara, sinif, suzgec, sutun, planSec, kart: kartGorunumu()})}</div>
      <p class="fm-not">Hücreye tıklayınca o kalemin ödeme hareketleri, fatura durumu ve işlemler açılır (hesabı aç, hatırlat, faturasını kes). Çocuğun adına tıklayınca öğrenci hesabı açılır. Ödeme girildikçe ya da veli bildirimi onaylandıkça tablo aynı kayıttan güncellenir.</p>
    </section>
    <section class="fm-cocuk od-bolum" ${gorunum === 'ay' ? '' : 'hidden'}>
      ${akisHtml(m, kuyruk, fatura.kayitlar, faturaGorunur)}
      ${ayTablosuHtml(aySatirlari(m, fatura.kayitlar), faturaGorunur)}
      <p class="fm-not">Aylık aidatın faturası hizmet ayını izleyen ayın 7'sine kadar kesilir; ek kalemlerde tahsilattan itibaren 7 gün. Fatura tarihi en fazla 7 gün geriye atılabilir. Gerçek kesim İşbaşı API'si açılıp sizin onayınızla devreye girecek.</p>
    </section>
    <section class="fm-cocuk od-bolum" ${gorunum === 'hatirlatma' ? '' : 'hidden'}>
      <div class="od-hatirlatma-ust"><p>Vadesi geçmiş borcu olan <b>${adaylar.length}</b> çocuk. Veli bildirimi bekleyenler ve son ${ayar.aralikGun} gün içinde hatırlatılanlar baştan seçili gelmez. Her gönderim önizlenir ve onayınızla yapılır.</p><button type="button" class="od-birincil" data-toplu ${secili ? '' : 'disabled'}>Seçilenlere hatırlat (${secili})</button></div>
      <div class="fm-tablo-kap"><table class="fm-tablo od-ay-tablo"><thead><tr><th scope="col"><input type="checkbox" data-hepsi aria-label="Tümünü seç" ${secili && secili === adaylar.length ? 'checked' : ''}></th><th scope="col">Çocuk</th><th scope="col">Geciken kalemler</th><th scope="col" class="od-sag">Gecikmiş tutar</th><th scope="col">Son hatırlatma</th><th scope="col">Not</th><th scope="col"></th></tr></thead><tbody>${
        adaylar.map((a, i) => `<tr><td><input type="checkbox" data-aday="${i}" ${a.secili ? 'checked' : ''} aria-label="${esc(a.ad)} seç"></td><th scope="row"><b>${esc(a.ad)}</b><small>${esc(a.sinif)}${a.veli ? ' · ' + esc(a.veli) : ''}</small></th><td>${esc(a.kalemler.join(', '))}</td><td class="od-sag">${esc(para(a.geciken))}</td><td>${a.sonHatirlatma ? esc(trTarih(a.sonHatirlatma)) : '<span class="od-soluk">Hiç</span>'}</td><td>${a.neden ? `<span class="od-etiket" data-ton="${a.neden.startsWith('Veli') ? 'info' : 'warn'}">${esc(a.neden)}</span>` : ''}</td><td><button type="button" data-tek="${esc(a.id)}">Önizle</button></td></tr>`).join('')
        || '<tr><td colspan="7" class="fm-yok">Vadesi geçmiş ödeme yok. 🎉</td></tr>'}</tbody></table></div>
      <p class="fm-not">E-posta okulun mevcut gönderim hizmetiyle (eposta@bircicekkoleji.com) gider ve gönderim günlüğüne yazılır. Veli ödeme yaptıysa Portal veya ZEKY'den ödeme bildirimi iletebilir; bildirim onaylanınca bu listeden düşer.</p>
    </section>`;
    root.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { gorunum = b.dataset.g; ciz(); });
    root.querySelectorAll('[data-yenile]').forEach(b => b.onclick = () => yukle());
    root.querySelector('[data-tam]').onclick = () => tamSayfaDegistir();
    root.querySelector('[data-basari-kapat]')?.addEventListener('click', () => { basari = null; root.querySelector('.od-basari')?.remove(); });
    root.querySelector('[data-basari-fatura]')?.addEventListener('click', () => { const f = basari.fatura; faturaKes(ctx, {ogrenciId: f.ogrenciId, kalemId: f.kalemId, onSaved: () => sessizYenile()}); });
    root.querySelectorAll('[data-suz]').forEach(b => b.onclick = () => { suzgec = suzgec === b.dataset.suz ? '' : b.dataset.suz; gorunum = 'cocuk'; ciz(); });
    root.querySelectorAll('[data-git]').forEach(b => b.onclick = () => modulAc(ctx, b.dataset.git));
    const matris = () => { root.querySelector('#odMatris').innerHTML = matrisHtml(m, {ara, sinif, suzgec, sutun, planSec, kart: kartGorunumu()}); bagla(); };
    let zaman; root.querySelector('#odAra').oninput = e => { clearTimeout(zaman); zaman = setTimeout(() => { ara = e.target.value; matris(); }, 200); };
    root.querySelector('#odSinif').onchange = e => { sinif = e.target.value; matris(); };
    root.querySelector('#odSuz').onchange = e => { suzgec = e.target.value; matris(); };
    root.querySelector('#odSutun').onchange = e => { sutun = e.target.value; matris(); };
    root.querySelector('#odPlan').onchange = e => { planSec = e.target.value; matris(); };
    // Hatırlatmalar
    const sayac = () => { const n = adaylar.filter(a => a.secili).length, b = root.querySelector('[data-toplu]'); if (b) { b.disabled = !n; b.textContent = `Seçilenlere hatırlat (${n})`; } };
    root.querySelectorAll('[data-aday]').forEach(c => c.onchange = () => { adaylar[+c.dataset.aday].secili = c.checked; sayac(); });
    root.querySelector('[data-hepsi]')?.addEventListener('change', e => { adaylar.forEach(a => { a.secili = e.target.checked; }); root.querySelectorAll('[data-aday]').forEach(c => { c.checked = e.target.checked; }); sayac(); });
    root.querySelector('[data-toplu]')?.addEventListener('click', () => topluHatirlatma(diyalogKok(), ctx, adaylar.filter(a => a.secili), {bitti: () => { const b = root.querySelector('[data-toplu]'); if (b) { b.textContent = 'Gönderildi · listeyi yenileyin'; b.disabled = true; } }}));
    root.querySelectorAll('[data-tek]').forEach(b => b.onclick = () => hatirlatmaAc(diyalogKok(), ctx, {ogrenciId: b.dataset.tek, donem: ctx.donem}));
    bagla();
  }
  function bagla() {
    root.querySelectorAll('#odMatris [data-ogr]').forEach(b => b.onclick = () => {
      const o = m.ogrenciler.find(x => x.id === b.dataset.ogr), h = o?.hucreler[b.dataset.kalem];
      if (o && h) detayPenceresi(diyalogKok(), ctx, {o, h, faturaKayitlari: fatura.kayitlar, faturaGorunur, yenile: sessizYenile});
    });
    root.querySelectorAll('#odMatris [data-hesap]').forEach(b => b.onclick = () => hesapAc(diyalogKok(), ctx, {ogrenciId: b.dataset.hesap, donem: ctx.donem, onDirtyClose: () => sessizYenile()}));
  }
  function sessizYenile(b) { if (b) basari = b; return yukle(true); }
  // Eğitim matrisindeki gibi: sayfa tüm ekranı kaplar, Esc ile çıkılır
  function tamSayfaDegistir(ac) {
    const yeni = typeof ac === 'boolean' ? ac : !tamSayfa;
    if (yeni === tamSayfa) return;
    if (yeni) sayfaKonumu = window.scrollY;
    tamSayfa = yeni;
    root.classList.toggle('od-tam-sayfa', yeni);
    const b = root.querySelector('[data-tam]');
    if (b) { b.textContent = yeni ? '↙ Normal Görünüme Dön' : '⛶ Tam Sayfa Yap'; b.setAttribute('aria-pressed', String(yeni)); }
    if (!yeni) window.scrollTo(0, sayfaKonumu);
  }
  const escDinle = e => {
    if (!root.isConnected) { document.removeEventListener('keydown', escDinle); return; }
    if (e.key === 'Escape' && tamSayfa && !document.querySelector('dialog[open]')) tamSayfaDegistir(false);
  };
  document.addEventListener('keydown', escDinle);
  // Telefon döndürülünce / pencere daralınca tablo ↔ kart
  try { const mq = globalThis.matchMedia?.('(max-width: 700px)'); mq?.addEventListener?.('change', () => { if (root.isConnected && m && root.querySelector('#odMatris')) { root.querySelector('#odMatris').innerHTML = matrisHtml(m, {ara, sinif, suzgec, sutun, planSec, kart: mq.matches}); bagla(); } }); } catch (_) {}
  await yukle();
}

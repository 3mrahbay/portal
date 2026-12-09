// ═══════════════════════════════════════════════════════════════
// ÖZET SAYFASI › "Gelir, Gider & Tahsilat" kutusu: sağa-sola kaydırılan
// grafik slaytları. Her slayt farklı bir alanı gösterir:
//   1 Gelir & Gider   2 Aidat tahsilatı   3 Giderler   4 Faturalar   5 Sınıflar
// Hesap Muhasebe özetiyle aynı (hesap.js › muhasebeOzeti); yalnızca okur.
// ═══════════════════════════════════════════════════════════════
import {esc,para,kurus} from '../core.js?v=290';
import {ogrenciKaydi,planSatirlari} from '../data.js?v=257';
import {muhasebeOzeti,GIDER_GRUPLARI} from './hesap.js?v=3';

const RENK = {gelir: '#12a36b', gider: '#e0614f', net: '#3b3fb6', bekleyen: '#f0a020', gecikmis: '#d62f3a', fatura: '#7c5cdb'};
const GIDER_RENK = {personel: '#3b3fb6', sabit: '#7c5cdb', isletme: '#f0a020', diger: '#9aa3b8'};
const kisa = v => { const n = Number(v) || 0, m = Math.abs(n); return (n < 0 ? '−' : '') + (m >= 1e6 ? (m / 1e6).toLocaleString('tr-TR', {maximumFractionDigits: 2}) + ' mn' : m >= 1000 ? Math.round(m / 1000).toLocaleString('tr-TR') + ' bin' : Math.round(m).toLocaleString('tr-TR')) + ' ₺'; };

// kayitlar: [{id, o: öğrenci belgesi, v: dönem belgesi}] → muhasebeOzeti girdisi
export function anaVeri(kayitlar = [], {donem, giderler = []} = {}) {
  const ogrenciler = kayitlar.map(k => ogrenciKaydi(k.id, k.o || {}, k.v || {})).filter(Boolean);
  return {ogrenciler, ...planSatirlari(ogrenciler, donem), giderler, bildirimler: [], mutabakatlar: [], donem};
}

export const SLAYTLAR = [
  {kod: 'gelirgider', ad: 'Gelir & Gider', renk: RENK.gelir, hedef: 'ozet'},
  {kod: 'tahsilat', ad: 'Aidat tahsilatı', renk: RENK.bekleyen, hedef: 'odemeler'},
  {kod: 'giderler', ad: 'Giderler', renk: RENK.gider, hedef: 'gelirgider:giderler'},
  {kod: 'faturalar', ad: 'Faturalar', renk: RENK.fatura, hedef: 'faturalar', fatura: true},
  {kod: 'siniflar', ad: 'Sınıflar', renk: RENK.net, hedef: 'odemeler'}
];

const stat = (ad, deger, renk, alt = '') => `<div class="ogg-stat" style="--r:${renk}"><small>${esc(ad)}</small><b>${esc(deger)}</b>${alt ? `<em>${alt}</em>` : ''}</div>`;
const izgara = () => `<div class="ogg-cizgiler" aria-hidden="true">${[1, .75, .5, .25].map(o => `<span style="bottom:${o * 100}%"></span>`).join('')}</div>`;
const yuvarla = v => { const n = Math.max(1, v), b = 10 ** Math.floor(Math.log10(n)); return Math.ceil(n / b * 2) / 2 * b; };

function gelirGiderSlayt(z) {
  const k = z.kpi, seri = z.aylik.slice(-6);
  const max = yuvarla(Math.max(1, ...seri.flatMap(a => [a.gelir, a.gider])));
  const h = v => v > 0 ? Math.max(3, Math.round(v / max * 100)) : 0;
  return `<div class="ogg-statlar">${stat('Bu ay tahsilat', kisa(k.buAyGelir), RENK.gelir)}${stat('Bu ay gider', kisa(k.buAyGider), RENK.gider)}${stat('Bu ay fark', (k.buAyNet > 0 ? '+' : '') + kisa(k.buAyNet), k.buAyNet >= 0 ? RENK.net : RENK.gecikmis, `Dönem: ${esc((k.donemNet > 0 ? '+' : '') + kisa(k.donemNet))}`)}</div>
    ${seri.length ? `<div class="ogg-grafik">${izgara()}<div class="ogg-kolonlar">${seri.map(a => `<div class="ogg-kolon" title="${esc(a.etiket)} · Tahsilat ${esc(para(a.gelir))} · Gider ${esc(para(a.gider))} · Fark ${esc(para(a.net))}">
      <div class="ogg-cift"><div class="ogg-bar" data-tur="gelir" style="height:${h(a.gelir)}%"><small>${esc(kisa(a.gelir).replace(' ₺', ''))}</small></div><div class="ogg-bar" data-tur="gider" style="height:${h(a.gider)}%"><small>${esc(kisa(a.gider).replace(' ₺', ''))}</small></div></div>
      <span class="ogg-ay">${esc(a.etiket)}</span><span class="ogg-net" data-arti="${a.net >= 0}">${a.net > 0 ? '+' : ''}${esc(kisa(a.net).replace(' ₺', ''))}</span></div>`).join('')}</div></div>
    <div class="ogg-lejant"><span style="--r:${RENK.gelir}">Tahsilat</span><span style="--r:${RENK.gider}">Gider</span><span data-net>Alttaki etiket: o ayın farkı</span></div>` : '<p class="ogg-bos">Henüz veri yok — ödemeler ve giderler girildikçe grafik oluşur.</p>'}`;
}

function tahsilatSlayt(z) {
  const k = z.kpi, seri = z.tahsilatAylari.slice(-6);
  const max = yuvarla(Math.max(1, ...seri.map(a => a.plan)));
  const h = v => v > 0 ? Math.max(2, v / max * 100) : 0;
  return `<div class="ogg-statlar">${stat('Dönem tahsilat oranı', '%' + k.oran, k.oran >= 90 ? RENK.gelir : k.oran >= 70 ? RENK.bekleyen : RENK.gecikmis, `${esc(kisa(k.tahsil))} / ${esc(kisa(k.plan))}`)}${stat('Gecikmiş alacak', kisa(k.gecikmis), RENK.gecikmis, `${k.gecikenCocuk} çocuk`)}${stat('Öğrenci', String(k.ogrenci), RENK.net)}</div>
    ${seri.length ? `<div class="ogg-grafik">${izgara()}<div class="ogg-kolonlar">${seri.map(a => `<div class="ogg-kolon" title="${esc(a.etiket)} · Plan ${esc(para(a.plan))} · Tahsil ${esc(para(a.tahsil))} · Bekliyor ${esc(para(a.bekleyen))} · Gecikti ${esc(para(a.gecikmis))}">
      <div class="ogg-cift"><div class="ogg-yigin" style="height:${h(a.plan)}%"><small>%${a.oran}</small><i data-tur="gecikmis" style="flex:${a.gecikmis}"></i><i data-tur="bekleyen" style="flex:${a.bekleyen}"></i><i data-tur="gelir" style="flex:${a.tahsil}"></i></div></div>
      <span class="ogg-ay">${esc(a.etiket)}</span><span class="ogg-net" data-ton="${a.gecikmis > 0 ? 'kirmizi' : a.bekleyen > 0 ? 'sari' : 'yesil'}">${a.gecikmis > 0 ? esc(kisa(a.gecikmis).replace(' ₺', '')) + '<em> gecikti</em>' : a.bekleyen > 0 ? esc(kisa(a.bekleyen).replace(' ₺', '')) + '<em> bekliyor</em>' : 'tamam'}</span></div>`).join('')}</div></div>
    <div class="ogg-lejant"><span style="--r:${RENK.gelir}">Tahsil edildi</span><span style="--r:${RENK.bekleyen}">Bekliyor</span><span style="--r:${RENK.gecikmis}">Gecikti</span></div>` : '<p class="ogg-bos">Henüz aidat planı yok.</p>'}`;
}

function giderSlayt(z) {
  const k = z.kpi, top = Math.max(1, z.giderDagilim.reduce((s, g) => s + kurus(g.tutar), 0) / 100);
  return `<div class="ogg-statlar">${stat('Dönem gideri', kisa(k.donemGider), RENK.gider)}${stat('Bu ay gider', kisa(k.buAyGider), RENK.gider, k.oncekiAyGider ? `Geçen ay ${esc(kisa(k.oncekiAyGider))}` : '')}${stat('Gider / tahsilat', k.donemGelir ? '%' + Math.round(k.donemGider / k.donemGelir * 100) : '—', k.donemGider > k.donemGelir ? RENK.gecikmis : RENK.net, 'Dönem toplamında')}</div>
    ${z.giderDagilim.length ? `<div class="ogg-yatay">${[...z.giderDagilim].sort((a, b) => b.tutar - a.tutar).map(g => `<div class="ogg-satir"><span>${esc(g.ad)}</span><div class="ogg-iz"><i style="width:${Math.max(2, g.tutar / top * 100)}%;background:${GIDER_RENK[g.kod]}"></i></div><b>${esc(kisa(g.tutar))} <small>%${Math.round(g.tutar / top * 100)}</small></b></div>`).join('')}</div>
    ${z.sonGiderler.length ? `<ul class="ogg-mini">${z.sonGiderler.slice(0, 2).map(g => `<li><span>${esc(g.aciklama || GIDER_GRUPLARI[g.grup])}</span><small>${esc(g.tarih.split('-').reverse().slice(0, 2).join('.'))}</small><b>${esc(para(g.tutar))}</b></li>`).join('')}</ul>` : ''}` : '<p class="ogg-bos">Bu dönem gider kaydı yok.</p>'}`;
}

function faturaSlayt(z, faturaDurum) {
  if (faturaDurum === 'yukleniyor') return '<p class="ogg-bos">Fatura durumları yükleniyor…</p>';
  const k = z.kpi, kesilecek = k.faturaBekleyen + k.faturaGecikmis, top = Math.max(1, k.faturaKesildi + kesilecek);
  return `<div class="ogg-statlar">${stat('Kesildi', String(k.faturaKesildi), RENK.fatura)}${stat('Kesilecek', String(k.faturaBekleyen), RENK.bekleyen, '7 gün içinde')}${stat('Süresi geçti', String(k.faturaGecikmis), RENK.gecikmis, k.faturaGecikmis ? 'Hemen kesilmeli' : 'Sorun yok')}</div>
    <div class="ogg-ilerleme" title="Kesilen / toplam"><i style="flex:${k.faturaKesildi};background:${RENK.fatura}"></i><i style="flex:${k.faturaBekleyen};background:${RENK.bekleyen}"></i><i style="flex:${k.faturaGecikmis};background:${RENK.gecikmis}"></i></div>
    <p class="ogg-ilerleme-yazi"><b>%${Math.round(k.faturaKesildi / top * 100)}</b> tahsilatın faturası kesildi</p>
    ${z.yaklasanFaturalar.length ? `<ul class="ogg-mini">${z.yaklasanFaturalar.slice(0, 3).map(f => `<li><span>${esc(f.ogrenci || '—')}</span><small data-gec="${f.kalanGun < 0}">${f.kalanGun < 0 ? -f.kalanGun + ' gün geçti' : f.kalanGun === 0 ? 'bugün' : f.kalanGun + ' gün kaldı'}</small><b>${esc(para(f.tutar))}</b></li>`).join('')}</ul>` : '<p class="ogg-bos">Kesilmeyi bekleyen fatura yok.</p>'}`;
}

function sinifSlayt(z) {
  const s = [...z.sinifOran].sort((a, b) => b.oran - a.oran), ton = o => o >= 90 ? RENK.gelir : o >= 70 ? RENK.bekleyen : RENK.gecikmis;
  const plan = z.sinifOran.reduce((t, x) => t + x.plan, 0), tahsil = z.sinifOran.reduce((t, x) => t + x.tahsil, 0), genel = plan ? Math.round(tahsil / plan * 100) : 0;
  return z.sinifOran.length ? `<div class="ogg-statlar">${stat('Okul geneli', '%' + genel, ton(genel), 'Vadesi gelenler')}${stat('En yüksek', '%' + s[0].oran, ton(s[0].oran), esc(s[0].sinif))}${stat('En düşük', '%' + s.at(-1).oran, ton(s.at(-1).oran), esc(s.at(-1).sinif))}</div><p class="ogg-alt-baslik">Vadesi gelen aidatların yüzde kaçı tahsil edildi</p><div class="ogg-yatay" data-sinif>${z.sinifOran.map(s => `<div class="ogg-satir"><span>${esc(s.sinif)}</span><div class="ogg-iz"><i style="width:${s.oran}%;background:${s.oran >= 90 ? RENK.gelir : s.oran >= 70 ? RENK.bekleyen : RENK.gecikmis}"></i></div><b>%${s.oran}</b><small>${esc(kisa(s.tahsil))} / ${esc(kisa(s.plan))}</small></div>`).join('')}</div>` : '<p class="ogg-bos">Henüz vadesi gelen ödeme yok.</p>';
}

const GOVDE = {gelirgider: gelirGiderSlayt, tahsilat: tahsilatSlayt, giderler: giderSlayt, faturalar: faturaSlayt, siniflar: sinifSlayt};
export function slaytGovde(kod, z, faturaDurum) { return GOVDE[kod](z, faturaDurum); }

export function anaSlaytlarHtml(z, {faturaGorunur = false, faturaDurum = 'hazir', aktif = 0} = {}) {
  const liste = SLAYTLAR.filter(s => !s.fatura || faturaGorunur);
  return `<div class="ogg" data-aktif="${aktif}">
    <div class="ogg-ust"><div class="ogg-sekmeler" role="tablist" aria-label="Grafikler">${liste.map((s, i) => `<button type="button" role="tab" data-i="${i}" aria-selected="${i === aktif}" style="--r:${s.renk}">${esc(s.ad)}</button>`).join('')}</div>
      <div class="ogg-oklar"><button type="button" data-yon="-1" aria-label="Önceki grafik">‹</button><button type="button" data-yon="1" aria-label="Sonraki grafik">›</button></div></div>
    <div class="ogg-serit" tabindex="0" aria-label="Grafikler, sağa-sola kaydırılabilir">${liste.map(s => `<section class="ogg-slayt" data-kod="${s.kod}" aria-label="${esc(s.ad)}"><div class="ogg-govde">${slaytGovde(s.kod, z, faturaDurum)}</div><button type="button" class="ogg-git" data-hedef="${s.hedef}">${esc(s.ad)} ayrıntısı →</button></section>`).join('')}</div>
    <div class="ogg-noktalar" aria-hidden="true">${liste.map((_, i) => `<i data-i="${i}"${i === aktif ? ' data-on' : ''}></i>`).join('')}</div>
  </div>`;
}

function css() {
  if (document.getElementById('oggCss2')) return;
  const st = document.createElement('style'); st.id = 'oggCss2';
  st.textContent = `.ogg{display:flex;flex-direction:column;gap:10px;min-width:0}
.ogg-ust{display:flex;align-items:center;gap:10px;justify-content:space-between}
.ogg-sekmeler{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;min-width:0}.ogg-sekmeler::-webkit-scrollbar{display:none}
.ogg-sekmeler button{flex:none;border:1px solid #e6e8f0;background:#fff;color:#4a5169;font:inherit;font-size:12.5px;font-weight:650;padding:6px 12px 6px 10px;border-radius:999px;cursor:pointer;display:inline-flex;align-items:center;gap:7px;white-space:nowrap}
.ogg-sekmeler button::before{content:"";width:8px;height:8px;border-radius:50%;background:var(--r)}
.ogg-sekmeler button[aria-selected=true]{background:#1f2559;border-color:#1f2559;color:#fff}
.ogg-oklar{display:flex;gap:6px;flex:none}.ogg-oklar button{width:32px;height:32px;border-radius:10px;border:1px solid #e6e8f0;background:#fff;font-size:18px;line-height:1;color:#1f2559;cursor:pointer}.ogg-oklar button:hover{background:#f3f4fa}.ogg-oklar button:disabled{opacity:.35;cursor:default}
.ogg-serit{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scroll-behavior:smooth;overscroll-behavior-x:contain;scrollbar-width:none;-webkit-overflow-scrolling:touch;border-radius:14px}.ogg-serit::-webkit-scrollbar{display:none}.ogg-serit:focus-visible{outline:2px solid #3b3fb6;outline-offset:2px}
.ogg-slayt{flex:0 0 100%;scroll-snap-align:start;min-width:0;display:flex;flex-direction:column;gap:10px;min-height:372px}
.ogg-govde{flex:1;display:flex;flex-direction:column;gap:12px}
.ogg-statlar{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.ogg-stat{border-radius:12px;background:#f7f8fc;padding:9px 12px;border-left:4px solid var(--r);min-width:0}
.ogg-stat small{display:block;font-size:11px;color:#6b7186;font-weight:600}.ogg-stat b{display:block;font-size:18px;color:var(--r);font-weight:800;letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ogg-stat em{display:block;font-style:normal;font-size:10.5px;color:#7a8095;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ogg-grafik{position:relative;height:250px;margin-top:4px}
.ogg-cizgiler{position:absolute;inset:18px 0 41px 0;pointer-events:none}.ogg-cizgiler span{position:absolute;left:0;right:0;border-top:1px dashed #e8eaf2}
.ogg-kolonlar{position:absolute;inset:0;display:flex;gap:6px}
.ogg-kolon{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center}
.ogg-cift{flex:1;width:100%;padding-top:18px;border-bottom:1.5px solid #cfd4e2;display:flex;align-items:flex-end;justify-content:center;gap:5px}
.ogg-bar{position:relative;width:min(40%,38px);border-radius:8px 8px 2px 2px;transition:filter .15s}
.ogg-bar[data-tur=gelir]{background:repeating-linear-gradient(45deg,#12a36b 0 7px,#3cc18d 7px 9px)}
.ogg-bar[data-tur=gider]{background:repeating-linear-gradient(45deg,#e0614f 0 7px,#ef8a7b 7px 9px)}
.ogg-kolon:hover .ogg-bar,.ogg-kolon:hover .ogg-yigin{filter:brightness(1.06) saturate(1.1)}
.ogg-bar small,.ogg-yigin small{position:absolute;bottom:100%;left:50%;transform:translateX(-50%);font-size:10.5px;font-weight:750;color:#4a5169;white-space:nowrap;margin-bottom:3px}
.ogg-yigin{position:relative;width:min(62%,64px);display:flex;flex-direction:column;border-radius:8px 8px 2px 2px;overflow:visible}
.ogg-yigin i{display:block;min-height:0}.ogg-yigin i:first-of-type{border-radius:8px 8px 0 0}.ogg-yigin i:last-of-type{border-radius:0 0 2px 2px}
.ogg-yigin i[data-tur=gelir]{background:#12a36b}.ogg-yigin i[data-tur=bekleyen]{background:#f0a020}.ogg-yigin i[data-tur=gecikmis]{background:#d62f3a}
.ogg-ay{font-size:11.5px;font-weight:700;color:#2b3150;margin-top:6px;white-space:nowrap}
.ogg-net em{font-style:normal}.ogg-net{font-size:10.5px;font-weight:800;padding:1px 7px;border-radius:6px;margin-top:3px;white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis}
.ogg-net[data-arti=true],.ogg-net[data-ton=yesil]{background:#e8f7ef;color:#0d7c51}.ogg-net[data-arti=false],.ogg-net[data-ton=kirmizi]{background:#fdecee;color:#b4232c}.ogg-net[data-ton=sari]{background:#fff4e0;color:#9a5b00}
.ogg-lejant{display:flex;gap:14px;flex-wrap:wrap;font-size:11.5px;color:#5b6170}.ogg-lejant span{display:inline-flex;align-items:center;gap:6px}.ogg-lejant span::before{content:"";width:10px;height:10px;border-radius:3px;background:var(--r)}.ogg-lejant span[data-net]::before{background:#e8f7ef;border:1px solid #9fd8bb}
.ogg-yatay{display:flex;flex-direction:column;gap:12px;margin-top:4px}
.ogg-satir{display:grid;grid-template-columns:minmax(70px,120px) 1fr minmax(92px,auto);grid-template-areas:"ad iz tutar" ". alt alt";align-items:center;column-gap:12px;row-gap:2px}.ogg-satir>b small{font-weight:600;color:#7a8095;font-size:11px;margin-left:4px}.ogg-yatay[data-sinif]{gap:10px}
.ogg-satir>span{grid-area:ad;font-size:13px;font-weight:650;color:#2b3150;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ogg-satir>b{grid-area:tutar;font-size:13px;color:#1f2559;text-align:right;white-space:nowrap}.ogg-satir>small{grid-area:alt;font-size:11px;color:#7a8095}
.ogg-iz{grid-area:iz;height:14px;border-radius:999px;background:#eef0f6;overflow:hidden}.ogg-iz i{display:block;height:100%;border-radius:999px}
.ogg-alt-baslik{margin:0;font-size:12px;color:#6b7186}
.ogg-ilerleme{display:flex;height:16px;border-radius:999px;overflow:hidden;background:#eef0f6;margin-top:6px}.ogg-ilerleme i{display:block}
.ogg-ilerleme-yazi{margin:0;font-size:12.5px;color:#4a5169}.ogg-ilerleme-yazi b{color:#7c5cdb}
.ogg-mini{list-style:none;margin:2px 0 0;padding:0;display:flex;flex-direction:column;border-top:1px solid #eef0f6}
.ogg-mini li{display:grid;grid-template-columns:1fr auto auto;gap:10px;align-items:center;padding:7px 2px;border-bottom:1px solid #eef0f6;font-size:12.5px}
.ogg-mini span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#2b3150;font-weight:600}.ogg-mini small{color:#7a8095;font-size:11px}.ogg-mini small[data-gec=true]{color:#b4232c;font-weight:700}.ogg-mini b{color:#1f2559;font-size:12.5px}
.ogg-git{align-self:flex-end;border:0;background:#eef0fb;color:#2f3192;font:inherit;font-size:12px;font-weight:700;padding:6px 12px;border-radius:999px;cursor:pointer}.ogg-git:hover{background:#e2e5f8}
.ogg-noktalar{display:flex;justify-content:center;gap:6px}.ogg-noktalar i{width:6px;height:6px;border-radius:999px;background:#d5d9e6;transition:all .2s}.ogg-noktalar i[data-on]{width:18px;background:#1f2559}
.ogg-bos{font-size:13px;color:#8a90a2;text-align:center;padding:30px 0;margin:auto 0}
@media (max-width:560px){.ogg-statlar{grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.ogg-stat{padding:7px 8px}.ogg-stat b{font-size:14px}.ogg-stat em{font-size:9.5px}.ogg-net em{display:none}.ogg-oklar{display:none}.ogg-grafik{height:220px}.ogg-bar small{font-size:9px}.ogg-net{font-size:9.5px;padding:1px 4px}.ogg-ay{font-size:10.5px}.ogg-satir{grid-template-columns:76px 1fr auto}}`;
  document.head.append(st);
}

function baglan(el, git) {
  const kok = el.querySelector('.ogg'), serit = kok.querySelector('.ogg-serit'), n = serit.children.length;
  const sekmeler = [...kok.querySelectorAll('.ogg-sekmeler button')], noktalar = [...kok.querySelectorAll('.ogg-noktalar i')], [geri, ileri] = kok.querySelectorAll('.ogg-oklar button');
  const isaretle = i => {
    kok.dataset.aktif = i;
    sekmeler.forEach((b, j) => b.setAttribute('aria-selected', String(j === i)));
    noktalar.forEach((d, j) => d.toggleAttribute('data-on', j === i));
    if (geri) geri.disabled = i === 0; if (ileri) ileri.disabled = i === n - 1;
    sekmeler[i]?.scrollIntoView({block: 'nearest', inline: 'nearest'});
    try { localStorage.setItem('oggSlayt', String(i)); } catch (_) {}
  };
  const git_ = i => { i = Math.max(0, Math.min(n - 1, i)); serit.scrollTo({left: i * serit.clientWidth}); isaretle(i); };
  sekmeler.forEach((b, i) => b.addEventListener('click', () => git_(i)));
  kok.querySelectorAll('.ogg-oklar button').forEach(b => b.addEventListener('click', () => git_(Number(kok.dataset.aktif) + Number(b.dataset.yon))));
  let t; serit.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(() => isaretle(Math.round(serit.scrollLeft / Math.max(1, serit.clientWidth))), 60); }, {passive: true});
  serit.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); git_(Number(kok.dataset.aktif) + (e.key === 'ArrowRight' ? 1 : -1)); } });
  kok.querySelectorAll('.ogg-git').forEach(b => b.addEventListener('click', () => git(b.dataset.hedef)));
  const ilk = Number(kok.dataset.aktif) || 0;
  serit.style.scrollBehavior = 'auto'; serit.scrollLeft = ilk * serit.clientWidth; serit.style.scrollBehavior = ''; isaretle(ilk);
}

// Hazır okul verisiyle çiz (okulVerisi çıktısı: ogrenciler, satirlar, gelirler, giderler…)
// faturaOku(data) verilirse Faturalar slaytı da gelir. git(hedef): "ayrıntı →" düğmeleri
export async function anaGrafikCiz(el, {data, now = new Date(), faturaOku = null, git = h => window.muhasebeAc?.(h)} = {}) {
  if (!el || !data) return;
  css();
  let aktif = 0; try { aktif = Number(localStorage.getItem('oggSlayt')) || 0; } catch (_) {}
  let z = muhasebeOzeti(data, {now});
  const faturaGorunur = typeof faturaOku === 'function';
  const liste = SLAYTLAR.filter(s => !s.fatura || faturaGorunur);
  aktif = Math.min(aktif, liste.length - 1);
  el.innerHTML = anaSlaytlarHtml(z, {faturaGorunur, faturaDurum: 'yukleniyor', aktif});
  baglan(el, git);
  if (!faturaGorunur) return;
  const s = () => el.querySelector('.ogg-slayt[data-kod="faturalar"] .ogg-govde');
  try {
    const {kayitlar: faturaKayitlari = []} = await faturaOku(data) || {};
    z = muhasebeOzeti(data, {faturaKayitlari, now});
    if (s()) s().innerHTML = slaytGovde('faturalar', z, 'hazir');
  } catch (e) { if (s()) s().innerHTML = '<p class="ogg-bos">Fatura durumları okunamadı.</p>'; }
}

// ctx: faturaCtx() · kayitlar: [{id, o, v}] (ana sayfanın bellekteki aktif öğrencileri)
export async function anaGelirGider(el, {kayitlar = [], ctx = {}, now = new Date(), faturaOku, git = h => window.muhasebeAc?.(h)} = {}) {
  if (!el) return;
  const {fb, db, donem} = ctx;
  let giderler = [];
  try { const s = await fb.getDocs(fb.collection(db, 'giderler')); giderler = s.docs.map(d => ({id: d.id, ...d.data()})); } catch (_) {}
  return anaGrafikCiz(el, {data: anaVeri(kayitlar, {donem, giderler}), now, faturaOku, git});
}

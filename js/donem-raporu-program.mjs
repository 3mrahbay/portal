// ═══════════════════════════════════════════════════════════════════
// DÖNEM SONU — PROGRAM RAPORLARI (Orman Okulu · Değerler · İngilizce) — saf çekirdek
// Portal (moduller/donem-raporu.js) ve ZEKY aynı dosyayı kullanır. DOM'a dokunmaz.
//
// Veri kaynakları (yalnız okunur):
//   Orman    ayarlar/ormanBecerileri.beceriler, ogrenciGelisim.orman.{beceriler, oturumNotlari},
//            ormanMufredat/{YYYY-MM}.month.name, mufredatlar/orman (alan = ay, grup = hafta)
//   Değerler ayarlar/degerlerProgram.degerler[{ay, ad, slogan, renk, davranislar, evdeOneriler}],
//            ogrenciGelisim.degerlerAylik[ay].durum (S/T/U, ZEKY) ve
//            degerlerGozlem/{YYYY-MM}.kayitlar[ogrenciId].durum (portal: gozlendi/gelisiyor/destek;
//            ZEKY eski: T/P/I) → hepsi S/T/U'ya çevrilir
//   İngilizce ayarlar/ingilizceProgram.donemler[].uniteler[{ad, tema, aylar, kelimeler[{en,tr}], yapilar}]
// Öğretmen girdisi: donemRaporlari/{ogrenciId}__{donem}__{yariyil}__{program}
// ═══════════════════════════════════════════════════════════════════
import { ASAMA, esc, basHarfler, sayac, kartFotosu } from './donem-raporu.mjs?v=2';

export const PROGRAM_RAPORLARI = {
  orman: { id: 'orman', ad: 'Orman Okulu', baslik: 'Orman Okulu Gelişim Raporu', unvan: 'Orman Okulu Eğitmeni', rol: 'orman_ogretmeni', renk: '#4A7C59' },
  degerler: { id: 'degerler', ad: 'Değerler', baslik: 'Değerler Eğitimi Gelişim Raporu', unvan: 'Değerler Eğitimi Öğretmeni', rol: 'degerler_ogretmeni', renk: '#B5508A' },
  ingilizce: { id: 'ingilizce', ad: 'İngilizce', baslik: 'İngilizce Gelişim Raporu', unvan: 'İngilizce Öğretmeni', rol: 'ingilizce_ogretmeni', renk: '#2E5C8A' }
};
export const PROGRAM_IDLERI = Object.keys(PROGRAM_RAPORLARI);
export const AY_AD = ['', 'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export const VARSAYILAN_BECERILER = [
  { id: 'ip', ad: 'İp Ustası', aciklama: 'Düğüm atma, ip oyunları' },
  { id: 'alet', ad: 'Alet Dostu', aciklama: 'Testere, çekiç, oymalı bıçak' },
  { id: 'ates', ad: 'Ateş Bekçisi', aciklama: 'Ateş güvenliği, çakmak taşı' },
  { id: 'siginak', ad: 'Sığınak Mimarı', aciklama: 'Dal sığınak yapımı' },
  { id: 'iz', ad: 'İz Sürücü', aciklama: 'Hayvan izi, yön bulma' },
  { id: 'bitki', ad: 'Bitki Bilgini', aciklama: 'Yenilebilir/zararlı bitki ayrımı' },
  { id: 'su', ad: 'Su Dostu', aciklama: 'Dere, çamur, su güvenliği' },
  { id: 'sessiz', ad: 'Sessiz Gözlemci', aciklama: 'Sit spot, doğa gözlemi' },
  { id: 'tirmanma', ad: 'Tırmanıcı', aciklama: 'Ağaç, kaya, denge' }
];
export const KADEME_AD = ['Henüz değil', 'Sunuldu', 'Tekrar ediyor', 'Ustalaştı'];
export const DEGER_AD = { S: 'Tanışıyor', T: 'Pratik yapıyor', U: 'İçselleştirdi' };
export const KELIME_AD = ['Henüz değil', 'Anlıyor', 'Söylüyor'];
export const ING_BECERILER = [['dinle', 'Dinleyip anlama'], ['konus', 'Konuşmaya katılma'], ['sarki', 'Şarkı ve tekerlemeler'], ['katil', 'Derse katılım']];
export const DUZEY = ['Başlıyor', 'Gelişiyor', 'Yerleşiyor', 'Güçlü'];
const EV = {
  orman: 'Hafta sonu bir parkta birlikte yaprak, taş ya da iz arayın; bulduklarını ona anlattırın.',
  ingilizce: 'Bu dönemki şarkıları evde birlikte söyleyin; sofrada renkleri ve sayıları İngilizce sorun.'
};
const IKON = {
  ip: '<path d="M3 14c3-7 6 7 9 0s6 7 9 0"/><circle cx="12" cy="10" r="2.5"/>', alet: '<path d="M14 4l6 6-3 3-6-6z"/><path d="M11 7L4 20"/>',
  ates: '<path d="M12 21c-4 0-6-3-6-6 0-4 4-6 4-10 3 2 3 5 3 6 1-1 2-2 2-4 2 2 3 5 3 8 0 3-2 6-6 6z"/>', siginak: '<path d="M3 20L12 4l9 16z"/><path d="M12 4v16"/>',
  iz: '<ellipse cx="8" cy="15" rx="2.5" ry="4"/><ellipse cx="16" cy="9" rx="2.5" ry="4"/>', bitki: '<path d="M5 19C5 9 11 5 20 4c0 9-5 15-15 15z"/><path d="M5 19L14 10"/>',
  su: '<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/>', sessiz: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  tirmanma: '<path d="M3 20l6-11 4 6 3-4 5 9z"/>', _: '<circle cx="12" cy="12" r="7"/><path d="M12 8v8M8 12h8"/>'
};
const veBag = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' ve ' + l[l.length - 1];

// 1. dönem Eylül–Ocak, 2. dönem Şubat–Haziran. ayKod: YYYY-MM.
export function donemAylari(donem, yariyil) {
  const [y1, y2] = String(donem || '').split('-').map(Number);
  const aylar = String(yariyil) === '2' ? [2, 3, 4, 5, 6] : [9, 10, 11, 12, 1];
  return aylar.map(ay => { const yil = ay >= 8 ? y1 : y2; return { ay, yil, ayKod: `${yil}-${String(ay).padStart(2, '0')}`, ad: AY_AD[ay] }; });
}
export function programRaporId(ogrenciId, donem, yariyil, program) { return `${ogrenciId}__${donem}__${yariyil}__${program}`; }

// Değer gözlemi ölçeklerini S/T/U'ya çevir
export function degerDurumu(aylik, gozlem) {
  const a = aylik?.durum;
  if (['S', 'T', 'U'].includes(a)) return a;
  const g = gozlem?.durum;
  return { gozlendi: 'U', gelisiyor: 'T', destek: 'S', I: 'U', P: 'T', T: 'S' }[g] || '';
}

// Bölümdeki kayıtları müfredat alanına göre say (Değerler: CASEL alanları, İngilizce: dil alanları)
function alanSayaci(bolum, alanlar) {
  return (alanlar || []).map(a => {
    const l = (bolum?.kayitlar || []).filter(k => String(k.anahtar).startsWith(a.id + '__'));
    return { id: a.id, ad: a.ad || a.id, s: sayac(l) };
  }).filter(x => x.s.n);
}

export function ormanVerisi({ gelisim = {}, beceriTanim, ayIcerik = {}, bolum, aylar }) {
  const o = gelisim.orman || {};
  const tanim = Array.isArray(beceriTanim) && beceriTanim.length ? beceriTanim : VARSAYILAN_BECERILER;
  const kodlar = new Set(aylar.map(a => a.ayKod));
  const notlar = Object.entries(o.oturumNotlari || {}).map(([id, v]) => {
    const [ayKod, h] = id.split('__H');
    const ay = aylar.find(a => a.ayKod === ayKod);
    return { id, ayKod, hafta: Number(h) || 0, etiket: ay ? `${ay.ad} ${Number(h) || ''}. hafta` : id, kanit: String(v?.kanit || ''), soz: String(v?.soz || ''), adim: String(v?.adim || '') };
  }).filter(n => kodlar.has(n.ayKod) && (n.kanit || n.soz)).sort((a, b) => a.id.localeCompare(b.id));
  return {
    beceriler: tanim.map(b => ({ id: String(b.id), ad: String(b.ad || b.id), aciklama: String(b.aciklama || ''), kademe: Math.max(0, Math.min(3, Number(o.beceriler?.[b.id]) || 0)) })),
    aylar: aylar.map(a => {
      const l = (bolum?.kayitlar || []).filter(k => String(k.anahtar).startsWith(a.ayKod + '__'));
      return { ...a, tema: String(ayIcerik[a.ayKod]?.month?.name || ayIcerik[a.ayKod]?.ad || ''), s: sayac(l) };
    }),
    notlar, s: sayac(bolum?.kayitlar)
  };
}
export function degerlerVerisi({ gelisim = {}, program = {}, gozlemler = {}, ogrenciId, bolum, alanlar, aylar }) {
  const tanim = Array.isArray(program.degerler) ? program.degerler : [];
  return {
    aylar: aylar.map(a => {
      const d = tanim.find(x => Number(x.ay) === a.ay); if (!d) return null;
      return { ...a, deger: { ad: String(d.ad || ''), slogan: String(d.slogan || ''), renk: String(d.renk || '#B5508A'),
        davranislar: (d.davranislar || []).map(String), evdeOneriler: (d.evdeOneriler || []).map(String) },
        durum: degerDurumu(gelisim.degerlerAylik?.[String(a.ay)], gozlemler[a.ayKod]?.[ogrenciId]) };
    }).filter(Boolean),
    sel: alanSayaci(bolum, alanlar), s: sayac(bolum?.kayitlar)
  };
}
export function ingilizceVerisi({ program = {}, bolum, alanlar, aylar }) {
  const aySet = new Set(aylar.map(a => a.ay));
  const uniteler = (program.donemler || []).flatMap(d => d.uniteler || [])
    .filter(u => Array.isArray(u.aylar) && u.aylar.some(x => aySet.has(Number(x))))
    .map(u => ({ ad: String(u.ad || ''), tema: String(u.tema || ''), aylar: u.aylar.map(Number).filter(x => aySet.has(x)),
      kelimeler: (u.kelimeler || []).filter(k => k && k.en).map(k => ({ en: String(k.en), tr: String(k.tr || '') })), yapilar: (u.yapilar || []).map(String).filter(Boolean) }));
  return { seviye: String(program.seviye || 'Cambridge Pre-A1 Starters'), uniteler, beceriler: alanSayaci(bolum, alanlar), s: sayac(bolum?.kayitlar) };
}

export function varsayilanProgramRaporu({ ogrenciId, ogrenciAd, sinif, donem, yariyil, program, hazirlayan = '' }) {
  return { ogrenciId, ogrenciAd, sinif, donem, yariyil: String(yariyil), tur: program, durum: 'taslak', hazirlayan, not: '', ozet: '',
    kareler: [], notSec: [], davranislar: {}, kelimeler: {}, kaliplar: [], beceriler: {}, surum: 1 };
}
// Kareler: en ileri aşamadaki, en yeni, fotoğraflı üç çalışma (her biri kendi en iyi fotoğrafıyla)
export function programTekTikla(P, bolum, veri, program) {
  const sira = { S: 1, T: 2, U: 3 };
  const l = (bolum?.kayitlar || []).filter(k => (k.fotolar || []).length)
    .sort((a, b) => (sira[b.durum] - sira[a.durum]) || String(b.tarih).localeCompare(String(a.tarih))).slice(0, 3);
  const yeni = { ...P, kareler: l.map(k => ({ anahtar: k.anahtar, foto: k.fotolar[0].id })) };
  if (program === 'orman') yeni.notSec = veri.notlar.slice(-3).map(n => n.id);
  if (program === 'degerler') { yeni.davranislar = { ...(P.davranislar || {}) }; }
  return yeni;
}

export function programOtomatikOzet(program, ad, veri, P = {}) {
  if (program === 'orman') {
    const ust = veri.beceriler.filter(b => b.kademe === 3).map(b => b.ad);
    const ilerleyen = veri.beceriler.filter(b => b.kademe > 0).length;
    const enCok = [...veri.aylar].sort((a, b) => b.s.n - a.s.n)[0];
    return `${ad} bu dönem orman günlerinde ${veri.s.n} kazanım üzerinde çalıştı ve ${ilerleyen} beceri rozetinde ilerledi`
      + (ust.length ? `; ${veBag(ust)} rozet${ust.length > 1 ? 'lerinde' : 'inde'} ustalaştı` : '') + '.'
      + (enCok && enCok.s.n ? ` En çok ${enCok.ad}${enCok.tema ? ' (' + enCok.tema + ')' : ''} oturumlarında ilerledi.` : '');
  }
  if (program === 'degerler') {
    const ic = veri.aylar.filter(a => a.durum === 'U').map(a => a.deger.ad), pr = veri.aylar.filter(a => a.durum === 'T').map(a => a.deger.ad);
    const tn = veri.aylar.filter(a => a.durum === 'S').map(a => a.deger.ad);
    if (!ic.length && !pr.length && !tn.length) return `${ad} bu dönem ${veBag(veri.aylar.map(a => a.deger.ad))} değerleriyle tanıştı.`;
    return `${ad}` + (ic.length ? ` ${veBag(ic)} değer${ic.length > 1 ? 'lerini' : 'ini'} kendiliğinden gösteriyor` : '')
      + (pr.length ? `${ic.length ? ';' : ''} ${veBag(pr)} üzerinde pratik yapıyor` : '')
      + (tn.length ? `${ic.length || pr.length ? ';' : ''} ${veBag(tn)} ile yeni tanıştı` : '') + '.';
  }
  const kel = P.kelimeler || {};
  const say = v => Object.values(kel).filter(x => Number(x) === v).length;
  const top = veri.uniteler.reduce((t, u) => t + u.kelimeler.length, 0);
  return `${ad} bu dönem ${veri.uniteler.length} ünitede ${top} İngilizce sözcükle tanıştı`
    + (say(2) || say(1) ? `; ${say(2)} sözcüğü kendisi söylüyor, ${say(1)} sözcüğü duyduğunda anlıyor` : '') + '.';
}
export function programOzeti(program, ad, veri, P) { return (P && P.ozet && P.ozet.trim()) ? P.ozet.trim() : programOtomatikOzet(program, ad, veri, P); }

export const PROGRAM_CSS = `
.dr-pnums{grid-template-columns:repeat(3,1fr)}
.dr-rzg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px 6px}
.dr-rz{display:grid;justify-items:center;text-align:center;gap:1px}
.dr-rz svg{width:58px;height:58px}
.dr-rz b{font-size:12px;font-family:Quicksand,sans-serif}
.dr-rz span{font-size:10.5px;color:#5E6F63}
.dr-rz.off b{color:#8A9A8E}
.dr-alnt{display:grid;gap:6px}
.dr-alnt blockquote{margin:0;padding:7px 11px;border-left:4px solid #5C8B5A;background:#F3F7F2;border-radius:0 8px 8px 0;font-size:12.5px}
.dr-alnt cite{display:block;font-style:normal;font-size:10.5px;color:#7A8B80;margin-top:2px}
.dr-dyol{display:grid;grid-template-columns:repeat(auto-fit,minmax(24mm,1fr));gap:6px}
.dr-dyol>div{display:grid;justify-items:start;gap:1px}
.dr-dc{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;color:#fff;font:700 15px Quicksand,sans-serif}
.dr-dyol small{font-size:10.5px;color:#7A8B80}.dr-dyol b{font-family:Quicksand,sans-serif;font-size:13px}
.dr-dyol em{font-size:10.5px;color:#5E6F63;font-style:normal;line-height:1.3}
.dr-dp{display:inline-block;font-size:10px;font-weight:700;color:#fff;border-radius:999px;padding:1px 7px;white-space:nowrap}
.dr-dk{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
.dr-dk>div{border-left:4px solid;border-radius:0 8px 8px 0;background:#FBF8FA;padding:6px 9px;break-inside:avoid}
.dr-dkh{display:flex;justify-content:space-between;gap:6px;align-items:center;flex-wrap:wrap;font-size:12.5px}
.dr-dk ul{margin:3px 0;padding-left:16px;font-size:12px;display:grid;gap:1px}
.dr-evd{font-size:11px;color:#4F6255;margin:2px 0 0}
.dr-kc{display:grid;gap:6px}.dr-kc small{font-size:10.5px;font-weight:700;color:#2E5C8A}
.dr-kc>div>div{display:flex;flex-wrap:wrap;gap:4px;margin-top:2px}
.dr-w{border-radius:7px;padding:2px 7px;font-size:12px;font-weight:700;display:grid;line-height:1.15}
.dr-w i{font-style:normal;font-weight:400;font-size:9.5px}
.dr-w2{background:#2E5C8A;color:#fff}.dr-w1{background:#fff;color:#2E5C8A;border:1.5px solid #9DB8D6}.dr-w0{background:#F2F4F3;color:#9AA6A0}
.dr-ck{list-style:none;margin:4px 0 0;padding:0;display:grid;gap:3px;font-size:12.5px}
.dr-ck li::before{content:"✓";color:#2E5C8A;font-weight:700;margin-right:6px}
.dr-strip{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}
.dr-strip.n1,.dr-strip.n2{grid-template-columns:repeat(2,minmax(0,1fr))}
.dr-strip figure{margin:0;border-radius:9px;overflow:hidden;border:1px solid #E1E9E3;display:grid;break-inside:avoid}
.dr-strip .dr-im{aspect-ratio:16/10}
.dr-strip figcaption{padding:5px 8px;font-size:11px}.dr-strip figcaption b{display:block;font-size:12px}
.dr-kt .r{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center;font-size:12px;padding:4px 0;border-bottom:1px solid #EEF2EF}
.dr-kt .r b{font-size:10px;border-radius:999px;padding:1px 8px;color:#fff;white-space:nowrap}
.dr-kt small{color:#7A8B80}
.dr-pevr{display:flex;gap:8px;align-items:flex-start;background:#F2F7F3;border-radius:10px;padding:8px 11px;font-size:12.5px}
.dr-poz{font-size:12px;color:#4F6255;margin:2px 0 0}
@media (max-width:640px){.dr-dk,.dr-strip{grid-template-columns:minmax(0,1fr)}.dr-rzg{grid-template-columns:repeat(2,minmax(0,1fr))}}
`;

function rozetSvg(id, ad, k) {
  const C = 2 * Math.PI * 30, seg = C / 3 - 7;
  return `<div class="dr-rz${k ? '' : ' off'}"><svg viewBox="0 0 76 76" aria-hidden="true"><circle cx="38" cy="38" r="24" fill="${k ? '#E4EFE3' : '#F1F3F1'}"/>`
    + [0, 1, 2].map(i => `<circle cx="38" cy="38" r="30" fill="none" stroke="${i < k ? (k === 3 ? '#2D5E3E' : '#5C8B5A') : '#E1E7E2'}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${seg} ${C - seg}" transform="rotate(${-86 + i * 120} 38 38)"/>`).join('')
    + `<g transform="translate(26 26)" fill="none" stroke="${k ? '#2D5E3E' : '#A7B3AA'}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${IKON[id] || IKON._}</g></svg><b>${esc(ad)}</b><span>${esc(KADEME_AD[k])}</span></div>`;
}
const bar = (s, en) => `<div class="dr-bar">${['S', 'T', 'U'].map(t => `<i style="width:${s[t] / Math.max(1, en) * 100}%;background:${ASAMA[t].renk}"></i>`).join('')}</div>`;
const lejant = () => `<div class="dr-lg">${['S', 'T', 'U'].map(t => `<span><i style="background:${ASAMA[t].renk}"></i>${ASAMA[t].ad}</span>`).join('')}</div>`;
const trh = t => t ? String(t).slice(0, 10).split('-').reverse().join('.') : '';

// Seçili kareler: [{k, url}] (onayı kalkmış ya da kaydı dönem dışına düşmüş olanlar atlanır)
export function programKareleri(P, bolum) {
  return (P?.kareler || []).map(sec => {
    const k = (bolum?.kayitlar || []).find(x => x.anahtar === sec.anahtar);
    const url = k ? kartFotosu(bolum, k, sec) : '';
    return k && url ? { k, url } : null;
  }).filter(Boolean);
}

// İki A4 sayfası. duzenle: önizlemede "fotoğrafları değiştir" düğmesi (çıktıda yok).
export function programRaporuHtml({ program, veri, P, bolum, ogrenci = {}, rapor = {}, ayar = {}, fotoGoster = true, duzenle = false }) {
  const pr = PROGRAM_RAPORLARI[program];
  const ad = String(ogrenci.ad || P.ogrenciAd || '').split(' ')[0] || 'Çocuğumuz';
  const tamAd = ogrenci.ad || P.ogrenciAd || '';
  const donemAd = `${P.donem || rapor.donem || ''} · ${P.yariyil || rapor.yariyil || ''}. Dönem`;
  const kareler = fotoGoster ? programKareleri(P, bolum) : [];
  const s = veri.s;
  const hd = n => `<div class="dr-hd"><b>${esc(ayar.okulAd || 'Bir Çiçek Koleji Anaokulu')} · ${esc(pr.baslik)}</b><span>${esc(tamAd)} · ${esc(donemAd)} · ${n}/2</span></div>`;
  let nums, bolum1 = '', bolum2 = '';
  if (program === 'orman') {
    const ust = veri.beceriler.filter(b => b.kademe === 3).length, ilerl = veri.beceriler.filter(b => b.kademe > 0).length;
    nums = [[ilerl, 'beceri rozetinde ilerledi'], [ust, 'rozette ustalaştı'], [s.n, 'kazanım üzerinde çalıştı']];
    const en = Math.max(1, ...veri.aylar.map(a => a.s.n));
    bolum1 = `<div><h3>Beceri rozetleri</h3><p class="dr-s">Her rozetin üç halkası var: sunuldu, tekrar ediyor, ustalaştı.</p><div class="dr-rzg">${veri.beceriler.map(b => rozetSvg(b.id, b.ad, b.kademe)).join('')}</div></div>`
      + `<div><h3>Aylara göre orman yolculuğu</h3><div class="dr-yol" style="margin-top:4px">${veri.aylar.map(a => `<div class="r" style="grid-template-columns:9em minmax(0,1fr) 2.4em"><span><b>${esc(a.ad)}</b>${a.tema ? `<br><small style="color:#7A8B80">${esc(a.tema)}</small>` : ''}</span>${bar(a.s, en)}<span class="n">${a.s.n}</span></div>`).join('')}</div>${lejant()}</div>`;
    const nt = veri.notlar.filter(n => (P.notSec || []).includes(n.id));
    bolum2 = nt.length ? `<div><h3>Oturum notlarından</h3><div class="dr-alnt">${nt.map(n => `<blockquote>${esc(n.kanit || n.soz)}${n.kanit && n.soz ? `<br><i>“${esc(n.soz)}”</i>` : ''}<cite>${esc(n.etiket)}</cite></blockquote>`).join('')}</div></div>` : '';
  } else if (program === 'degerler') {
    const ic = veri.aylar.filter(a => a.durum === 'U').length, prt = veri.aylar.filter(a => a.durum === 'T').length;
    nums = [[ic, 'değeri kendiliğinden gösteriyor'], [prt, 'değerde pratik yapıyor'], [s.n, 'kazanım üzerinde çalıştı']];
    const en = Math.max(1, ...veri.sel.map(x => x.s.n));
    const renk = { S: '#8A9691', T: '#B8860B', U: '#2D7A2D' };
    bolum1 = `<div><h3>Değerler yolculuğu</h3><p class="dr-s">Her ay bir değer; çocuk önce değerle tanışır, destekle pratik yapar, sonra kendiliğinden gösterir.</p><div class="dr-dyol">${veri.aylar.map(a => `<div><span class="dr-dc" style="background:${esc(a.deger.renk)}">${esc(a.deger.ad.charAt(0))}</span><small>${esc(a.ad)}</small><b>${esc(a.deger.ad)}</b><em>${esc(a.deger.slogan)}</em><span class="dr-dp" style="background:${a.durum ? renk[a.durum] : '#C9D1CB'}">${a.durum ? DEGER_AD[a.durum] : 'Gözlem yok'}</span></div>`).join('')}</div></div>`
      + (veri.sel.length ? `<div><h3>Sosyal-duygusal yetkinlikler</h3><p class="dr-s">Değerler kazanımları beş sosyal-duygusal yetkinliğe göre gruplanır.</p><div class="dr-yol">${veri.sel.map(x => `<div class="r" style="grid-template-columns:11em minmax(0,1fr) 2.4em"><span>${esc(x.ad)}</span>${bar(x.s, en)}<span class="n">${x.s.n}</span></div>`).join('')}</div>${lejant()}</div>` : '');
    bolum2 = `<div><h3>Her ay, her değer</h3><div class="dr-dk">${veri.aylar.map(a => { const dv = (P.davranislar?.[String(a.ay)] || []).map(i => a.deger.davranislar[i]).filter(Boolean);
      return `<div style="border-color:${esc(a.deger.renk)}"><div class="dr-dkh"><b style="color:${esc(a.deger.renk)}">${esc(a.ad)} · ${esc(a.deger.ad)}</b>${a.durum ? `<span class="dr-dp" style="background:${renk[a.durum]}">${DEGER_AD[a.durum]}</span>` : ''}</div>${dv.length ? `<ul>${dv.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '<p class="dr-evd">Bu değerle tanıştı.</p>'}${a.deger.evdeOneriler[0] ? `<p class="dr-evd"><b>Evde:</b> ${esc(a.deger.evdeOneriler[0])}</p>` : ''}</div>`; }).join('')}</div></div>`;
  } else {
    const kel = P.kelimeler || {}, say = v => Object.values(kel).filter(x => Number(x) === v).length;
    const top = veri.uniteler.reduce((t, u) => t + u.kelimeler.length, 0);
    nums = [[say(2), 'sözcüğü kendisi söylüyor'], [say(1), 'sözcüğü duyunca anlıyor'], [veri.uniteler.length, 'ünite · ' + veri.seviye]];
    bolum1 = `<div><h3>Ünite yolculuğu</h3><div class="dr-yol" style="margin-top:4px">${veri.uniteler.map(u => { const t = u.kelimeler.length || 1, sy = u.kelimeler.filter(k => Number(kel[k.en]) === 2).length, an = u.kelimeler.filter(k => Number(kel[k.en]) === 1).length;
      return `<div class="r" style="grid-template-columns:9em minmax(0,1fr) 3em"><span><b>${esc(u.ad)}</b><br><small style="color:#7A8B80">${esc(u.aylar.map(x => AY_AD[x]).join(', '))}</small></span><div class="dr-bar"><i style="width:${sy / t * 100}%;background:#2E5C8A"></i><i style="width:${an / t * 100}%;background:#9DB8D6"></i></div><span class="n">${sy}/${u.kelimeler.length}</span></div>`; }).join('') || '<p class="dr-s">Bu dönem için İngilizce programında ünite tanımlı değil.</p>'}</div>
      <div class="dr-lg"><span><i style="background:#2E5C8A"></i>Söylüyor</span><span><i style="background:#9DB8D6"></i>Anlıyor</span></div></div>`
      + (top ? `<div><h3>Sözcük çantası</h3><p class="dr-s">Koyu sözcükleri kendisi söylüyor, açık olanları duyduğunda anlıyor.</p><div class="dr-kc">${veri.uniteler.filter(u => u.kelimeler.length).map(u => `<div><small>${esc(u.ad)}</small><div>${u.kelimeler.map(k => `<span class="dr-w dr-w${Number(kel[k.en]) || 0}">${esc(k.en)}<i>${esc(k.tr)}</i></span>`).join('')}</div></div>`).join('')}</div></div>` : '');
    const kal = (P.kaliplar || []);
    bolum2 = `<div class="dr-two"><div><h3>Kullandığı kalıplar</h3>${kal.length ? `<ul class="dr-ck">${kal.map(y => `<li>${esc(y)}</li>`).join('')}</ul>` : '<p class="dr-s">Seçilmedi.</p>'}</div>`
      + `<div><h3>Dil becerileri</h3><div class="dr-pf" style="margin-top:4px">${ING_BECERILER.map(([k, t]) => { const v = Number(P.beceriler?.[k]) || 0;
        return `<div class="r"><span>${t}</span><span class="dr-dots">${[1, 2, 3, 4].map(i => `<i class="${i <= v ? 'on' : ''}" style="${i <= v ? 'background:#2E5C8A;border-color:#2E5C8A' : 'border-color:#9DB8D6'}"></i>`).join('')}<em>${v ? DUZEY[v - 1] : '—'}</em></span></div>`; }).join('')}</div></div></div>`;
  }
  const degisDugme = duzenle ? `<button type="button" class="dr-degis dr-ekle-b" data-pkare="${esc(program)}" style="--r:${pr.renk}">Fotoğrafları seç / değiştir</button>` : '';
  const kareHtml = kareler.length
    ? `<div><h3>Bu dönemden kareler</h3><div class="dr-strip n${Math.min(3, kareler.length)}">${kareler.map(({ k, url }) => `<figure><div class="dr-im"><img src="${esc(url)}" alt="${esc(k.ders)}" loading="eager"></div><figcaption><b>${esc(basHarfler(k.ders))}</b>${ASAMA[k.durum].ad}${k.tarih ? ' · ' + trh(k.tarih) : ''}</figcaption></figure>`).join('')}</div>${degisDugme}</div>`
    : (duzenle ? `<div class="dr-bos">Fotoğraf seçilmedi. ${degisDugme}</div>` : '');
  const kazanimlar = (bolum?.kayitlar || []);
  const evMetin = EV[program];
  const ozetMetin = programOzeti(program, ad, veri, P);
  const p1 = `<section class="dr-pg">
    <div class="dr-cover" style="background:${pr.renk}"><div><h2>${esc(pr.baslik)}</h2><div class="k">${esc(tamAd)} · ${esc(donemAd)}</div>
    <div class="dr-meta"><span>Sınıf</span>${esc(P.sinif || rapor.sinif || '')}<span>${esc(pr.unvan)}</span>${esc(P.hazirlayan || '')}${program === 'ingilizce' ? `<span>Düzey</span>${esc(veri.seviye)}` : ''}</div></div>
    <div class="dr-fo" style="background:rgba(255,255,255,.16)">${kareler[0] ? `<img src="${esc(kareler[0].url)}" alt="">` : ''}</div></div>
    <div class="dr-nums dr-pnums">${nums.map(([b, t]) => `<div><b style="color:${pr.renk}">${esc(b)}</b><span>${esc(t)}</span></div>`).join('')}</div>
    <p class="dr-ozet" style="border-color:${pr.renk}">${esc(ozetMetin)}</p>${bolum1}</section>`;
  const p2 = `<section class="dr-pg">${hd(2)}${program === 'degerler' ? bolum2 + kareHtml : kareHtml + bolum2}
    ${kazanimlar.length ? `<div><h3>Kazanımlar ve aşamaları</h3><div class="dr-kt">${kazanimlar.map(k => `<div class="r"><span>${esc(basHarfler(k.ders))}${k.grup ? ` <small>· ${esc(k.grup)}</small>` : ''}</span><b style="background:${ASAMA[k.durum].renk}">${ASAMA[k.durum].ad}</b></div>`).join('')}</div></div>` : ''}
    ${P.not ? `<div><h3>${esc(pr.unvan)}nin notu</h3><div class="dr-mek" style="margin-top:4px">${esc(P.not)}</div></div>` : ''}
    ${evMetin ? `<div class="dr-pevr"><b style="color:${pr.renk}">Evde:</b><span>${esc(evMetin)}</span></div>` : ''}
    <div class="dr-imza" style="grid-template-columns:repeat(2,1fr)"><div>${esc(pr.unvan)}<br>${esc(P.hazirlayan || '')}</div><div>Veliler</div></div></section>`;
  return `<div class="dr-r">${p1}${p2}</div>`;
}

// ══════════════════════════════════════════════════════════════
// VELİ › Ödemelerim · "Ödemeniz hangi ayları karşılıyor?" kartı
// Tasarım: "7 · Veli ekranı › Ödemelerim". Ay karoları + genel bar +
// açıklama + sıradaki ödemeler + diğer ücretler. Saf hesap + HTML;
// okuma/yazma yok. Tutarlar ortak plandan (core.odemePlani), yönetimdeki
// Aidat › Ödemeler ile aynı (aidat-yeni-core.odemeGorunumu).
// Portal ve ZEKY'de parent.js bu kartı ctx.ayKarti(veri) ile çizer.
// ══════════════════════════════════════════════════════════════
import {odemeGorunumu, ayAraligi, ayAdi, sayi, tl} from './aidat-yeni-core.js?v=1';
import {kurus, esc, odemePlani} from './core.js?v=291';

const AY_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const gunAy = s => /^\d{4}-\d{2}-\d{2}/.test(s || '') ? `${Number(s.slice(8, 10))} ${AYLAR[Number(s.slice(5, 7)) - 1]}` : '';

export function veliAyOzeti(veri, now = new Date()) {
  if (!veri?.aidatAyarlari) return null;
  const g = odemeGorunumu(veri, {now});
  const plan = odemePlani(veri, now);
  const aylar = g.bar.aylar;
  if (!aylar.length) return null;
  const ucretsiz = aylar.every(a => a.ucretsiz);
  const egitimToplam = g.egitimToplam.beklenen, egitimOdenen = g.egitimToplam.odenen;
  const yuzde = egitimToplam > 0 ? Math.min(100, Math.round(egitimOdenen / egitimToplam * 100)) : 0;
  const karolar = aylar.map(a => ({
    id: a.id, ad: ayAdi(a.id), durum: a.ucretsiz ? 'ucretsiz' : a.durum, gecikmis: a.gecikmis, oran: a.oran,
    alt: a.ucretsiz ? 'Ücretsiz' : a.durum === 'tam' ? 'Ödendi' : a.durum === 'kismi' ? `${sayi(a.hedef - a.odenen)} kaldı` : sayi(a.hedef)
  }));

  // Açıklama: peşin/toplu ödeme varsa nasıl bölündüğü, sonra kapanan aylar
  const pesin = plan.satirlar.find(r => r.id === '__pesin');
  const pesinH = (pesin?.record?.hareketler || []).find(h => Number(h.tutar) > 0 && h.id !== 'devir');
  const parcalar = [];
  if (pesinH && g.bar.diger > 0) {
    const digerAdlar = plan.satirlar.filter(r => String(r.id).startsWith('diger-') && (r.record?.hareketler || []).some(h => h.grup && h.grup === pesinH.grup))
      .map(r => r.ad.toLocaleLowerCase('tr'));
    const toplam = Number(pesinH.grupToplam) || (Number(pesin.odenen) + g.bar.diger);
    parcalar.push(`${gunAy(pesinH.tarih) ? gunAy(pesinH.tarih) + "'deki " : ''}${tl(toplam)} ödemenizin ${tl(g.bar.diger)}'si ${digerAdlar.length ? digerAdlar.join(', ') + ' ücretine' : 'diğer ücretlere'}, ${tl(toplam - g.bar.diger)}'si eğitim ücretine ayrıldı.`);
  } else if (pesinH) {
    parcalar.push(`${gunAy(pesinH.tarih) ? gunAy(pesinH.tarih) + "'deki " : ''}${tl(pesinH.tutar)} peşin ödemeniz eğitim ücretine ayrıldı.`);
  }
  const tam = aylar.filter(a => a.durum === 'tam' && !a.ucretsiz), kismi = aylar.find(a => a.durum === 'kismi');
  if (tam.length || kismi) {
    let m = tam.length ? `${ayAraligi(tam.map(a => a.id))} tamamen ödendi` : '';
    if (kismi) m += `${m ? '; ' : ''}${ayAdi(kismi.id)} ayından ${tl(kismi.hedef - kismi.odenen)} kaldı`;
    parcalar.push(m + '.');
  }

  // Sıradaki ödemeler: kalanı olan kalemler, vade sırasıyla; aynı tutarlı ileri aylar tek satır
  const acik = plan.satirlar.filter(r => kurus(r.kalan) > 0)
    .map(r => ({...r, sira: r.vade || '9999', egitim: AY_RE.test(r.id) || r.id === '__pesin' || r.id === '__onOdeme'}))
    .sort((a, b) => a.sira.localeCompare(b.sira));
  const siradaki = [];
  let tekAy = false; // sıradaki ilk normal ay tek başına, sonrakiler gruplanır
  for (let i = 0; i < acik.length && siradaki.length < 4; i++) {
    const r = acik[i];
    const kismen = kurus(r.odenen) > 0 || kurus(r.pesindenOdenen) > 0;
    if (AY_RE.test(r.id) && !kismen && !r.gecikmis && tekAy) {
      let j = i;
      while (j + 1 < acik.length && AY_RE.test(acik[j + 1].id) && kurus(acik[j + 1].kalan) === kurus(r.kalan) && !acik[j + 1].gecikmis && kurus(acik[j + 1].odenen) === 0) j++;
      if (j > i) {
        siradaki.push({ad: `${ayAdi(r.id)} – ${ayAdi(acik[j].id)}`, alt: `Her ay ${tl(r.kalan)}`, tutar: tl(acik.slice(i, j + 1).reduce((s, x) => s + kurus(x.kalan), 0) / 100), gecikmis: false});
        i = j;
        continue;
      }
    }
    if (AY_RE.test(r.id) && !kismen && !r.gecikmis) tekAy = true;
    const ad = AY_RE.test(r.id) ? (kismen ? `${ayAdi(r.id)} kalanı` : ayAdi(r.id)) : r.ad;
    const alt = r.gecikmis ? `Gecikti · son ödeme ${gunAy(r.vade)}` : r.vade && (AY_RE.test(r.id) || r.id.startsWith('__')) ? `Son ödeme ${gunAy(r.vade)}` : String(r.id).startsWith('diger-') ? 'Diğer ücret' : '';
    siradaki.push({ad, alt, tutar: tl(r.kalan), gecikmis: !!r.gecikmis});
  }
  const digerler = plan.satirlar.filter(r => String(r.id).startsWith('diger-') && (kurus(r.beklenen) > 0 || kurus(r.odenen) > 0 || r.ucretsiz))
    .map(r => ({ad: r.ad, metin: r.ucretsiz ? 'ücretsiz' : kurus(r.kalan) === 0 ? `${tl(r.beklenen)} · ödendi` : kurus(r.odenen) > 0 ? `${tl(r.odenen)} / ${tl(r.beklenen)}` : `${tl(r.beklenen)} · bekliyor`, odendi: kurus(r.kalan) === 0}));
  return {ucretsiz, yuzde, egitimOdenen, egitimToplam, karolar, aciklama: parcalar.join(' '), siradaki, digerler};
}

const CSS = `
.vak{background:#fff;border:1px solid #E9EBF4;border-radius:18px;padding:16px;display:flex;flex-direction:column;gap:12px;margin:12px 0;color:#1F2544}
.vak h2{margin:0;font-size:16px;font-weight:700}
.vak-ust{display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap;font-size:14px}.vak-ust b{font-size:20px}
.vak-bar{height:10px;border-radius:5px;background:#E9EBF4;overflow:hidden}.vak-bar i{display:block;height:10px;background:#15803D;border-radius:5px}
.vak-karolar{display:grid;grid-template-columns:repeat(auto-fill,minmax(88px,1fr));gap:6px}
.vak-karo{border-radius:12px;padding:8px 6px;background:#F1F2F7;text-align:center;font-size:12px;color:#4A5169;display:flex;flex-direction:column;gap:2px;position:relative;overflow:hidden}
.vak-karo b{font-size:13px;color:#1F2544;position:relative}.vak-karo span{position:relative}
.vak-karo.tam{background:#DCFCE7;color:#15803D}.vak-karo.tam b{color:#15803D}
.vak-karo.kismi{background:#FEF8E6;color:#8A5A00}.vak-karo.kismi i{position:absolute;left:0;bottom:0;height:4px;background:#F0B429}
.vak-karo.gecik{box-shadow:inset 0 0 0 2px #C2373C}.vak-karo.ucretsiz{background:#F7F8FC}
.vak-not{margin:0;font-size:13.5px;line-height:1.5;color:#4A5169;background:#F7F8FC;border-radius:12px;padding:10px 12px}
.vak h3{margin:4px 0 0;font-size:14px}
.vak-liste{display:flex;flex-direction:column}
.vak-satir{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid #F1F2F7;font-size:14px}
.vak-satir:last-child{border-bottom:0}.vak-satir small{display:block;font-size:12px;color:#6B7390}.vak-satir.gecik small{color:#C2373C;font-weight:600}
.vak-satir .ok{color:#15803D}
`;

export function veliAyKartiHtml(veri, now = new Date()) {
  let o;
  try { o = veliAyOzeti(veri, now); } catch { return ''; }
  if (!o) return '';
  const stil = typeof document !== 'undefined' && !document.getElementById('veliAyKartiCss') ? `<style id="veliAyKartiCss">${CSS}</style>` : '';
  return `${stil}<section class="vak" aria-label="Ödemeniz hangi ayları karşılıyor">
    <h2>Ödemeniz hangi ayları karşılıyor?</h2>
    ${o.ucretsiz ? '<p class="vak-not">Bu dönem eğitim ücreti alınmıyor.</p>' : `
    <div class="vak-ust"><span>Eğitim ücretinin <b>%${o.yuzde}</b>'i ödendi</span><span style="color:#6B7390">${sayi(o.egitimOdenen)} / ${sayi(o.egitimToplam)} TL</span></div>
    <div class="vak-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${o.yuzde}" aria-label="Eğitim ücreti ödeme oranı"><i style="width:${o.yuzde}%"></i></div>`}
    <div class="vak-karolar">${o.karolar.map(k => `<div class="vak-karo ${k.durum}${k.gecikmis ? ' gecik' : ''}">${k.durum === 'kismi' ? `<i style="width:${Math.round(k.oran * 100)}%"></i>` : ''}<b>${esc(k.ad)}</b><span>${esc(k.alt)}</span></div>`).join('')}</div>
    ${o.aciklama ? `<p class="vak-not">${esc(o.aciklama)}</p>` : ''}
    ${o.siradaki.length ? `<h3>Sıradaki ödemeleriniz</h3><div class="vak-liste">${o.siradaki.map(s => `<div class="vak-satir${s.gecikmis ? ' gecik' : ''}"><span>${esc(s.ad)}${s.alt ? `<small>${esc(s.alt)}</small>` : ''}</span><b>${esc(s.tutar)}</b></div>`).join('')}</div>` : ''}
    ${o.digerler.length ? `<h3>Diğer ücretler</h3><div class="vak-liste">${o.digerler.map(d => `<div class="vak-satir"><span>${esc(d.ad)}</span><span class="${d.odendi ? 'ok' : ''}">${esc(d.metin)}</span></div>`).join('')}</div>` : ''}
  </section>`;
}

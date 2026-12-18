// ══════════════════════════════════════════════════════════════
// VELİ ANA SAYFASI › Ödeme kartındaki aylık şerit
// "Ödemeniz hangi ayları karşılıyor?" kartının (veli-ay-karti.js) kısa hali:
// her ay bir kutucuk — ödendi (yeşil), kısmen (sarı, doluluk kadar), gecikti
// (kırmızı), bekliyor (gri), ücretsiz (çizgili). Bu ay çerçeveli.
// Tutar göstermez; yalnız ay sayıları yazar. Saf hesap + HTML, okuma/yazma yok.
// Stil: stil/veli-tema.css (.vz-aylar). Çizen: js/zeky-randevu-modal-koprusu.js
// ══════════════════════════════════════════════════════════════
import { veliAyOzeti } from './veli-ay-karti.js?v=1';

const KISA = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const AY_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

function istanbulAyi(now) {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit' });
  const p = Object.fromEntries(f.formatToParts(now).map(x => [x.type, x.value]));
  return `${p.year}-${p.month}`;
}

export function aySeridiVerisi(veri, now = new Date()) {
  let o;
  try { o = veliAyOzeti(veri, now); } catch { return null; }
  if (!o || !o.karolar?.length) return null;
  const buAy = istanbulAyi(now);
  const aylar = o.karolar.filter(k => AY_RE.test(k.id)).map(k => ({
    id: k.id,
    kisa: KISA[Number(k.id.slice(5, 7)) - 1],
    durum: k.durum === 'ucretsiz' ? 'ucretsiz' : k.gecikmis ? 'gecik' : (k.durum === 'tam' || k.durum === 'kismi' ? k.durum : 'bos'),
    oran: Math.max(0, Math.min(1, Number(k.oran) || 0)),
    bu: k.id === buAy
  }));
  if (!aylar.length) return null;
  const say = d => aylar.filter(a => a.durum === d).length;
  return { aylar, odendi: say('tam'), kismi: say('kismi'), gecikti: say('gecik'), bekliyor: say('bos'), ucretsiz: !!o.ucretsiz };
}

const ETIKET = { tam: 'ödendi', kismi: 'kısmen ödendi', gecik: 'gecikti', bos: 'bekliyor', ucretsiz: 'ücretsiz' };

export function aySeridiHtml(v) {
  if (!v) return '';
  const aria = v.ucretsiz ? 'Bu dönem eğitim ücreti alınmıyor'
    : `Eğitim ücreti: ${v.odendi} ay ödendi${v.kismi ? `, ${v.kismi} ay kısmen ödendi` : ''}${v.gecikti ? `, ${v.gecikti} ay gecikti` : ''}, ${v.bekliyor} ay bekliyor`;
  const kutular = v.aylar.map(a =>
    `<div class="vz-ay ${a.durum}${a.bu ? ' bu' : ''}" title="${a.kisa}: ${ETIKET[a.durum]}"><i${a.durum === 'kismi' ? ` style="--oran:${Math.round(a.oran * 100)}%"` : ''}></i><span>${a.kisa}</span></div>`).join('');
  const ozet = v.ucretsiz ? '<span>Bu dönem eğitim ücreti alınmıyor</span>' : [
    `<em style="--r:#2F7A4A"><b>${v.odendi}</b> ay ödendi</em>`,
    v.kismi ? `<em style="--r:#E0AE14"><b>${v.kismi}</b> ay kısmen</em>` : '',
    v.gecikti ? `<em style="--r:#D64545"><b>${v.gecikti}</b> ay gecikti</em>` : '',
    `<em style="--r:#C9D2C4"><b>${v.bekliyor}</b> ay bekliyor</em>`
  ].join('');
  return `<div class="vz-aylar" role="img" aria-label="${aria}" style="--ay-sayisi:${v.aylar.length}">${kutular}</div><div class="vz-ay-ozet">${ozet}</div>`;
}

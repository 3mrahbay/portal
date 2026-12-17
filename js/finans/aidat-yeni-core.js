// ══════════════════════════════════════════════════════════════
// AİDAT (yeni ekran) · saf hesaplar
// "Ücret ve Plan" özet paneli ve "Ödemeler" görünümü (özet kartları, ay
// barı, eğitim/diğer tabloları). Okuma/yazma yok. Tüm tutarlar ortak ödeme
// planından gelir (core.odemePlani · kismiPlani · yillikAidatNet); bu dosya
// yeni bir para kuralı KOYMAZ, yalnız gösterir.
// ══════════════════════════════════════════════════════════════
import {
  odemePlani, kurus, yillikAidatNet, pesinBilgisi, pesinNetTutar, kismiPlani, ucretsizBilgisi, planTuru, PLAN_TURLERI, bugun
} from './core.js?v=291';

const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const AY_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
export const ayAdi = k => AY_RE.test(k) ? AYLAR[Number(k.slice(5)) - 1] : '';
export const ayKisa = k => ayAdi(k).slice(0, 3);
export const tl = n => `${Math.round(Number(n) || 0).toLocaleString('tr-TR')} TL`;
export const sayi = n => Math.round(Number(n) || 0).toLocaleString('tr-TR');
export const trTarih = s => /^\d{4}-\d{2}-\d{2}/.test(s || '') ? `${s.slice(8, 10)}.${s.slice(5, 7)}.${s.slice(0, 4)}` : '';
const egitimKalemi = id => id === '__pesin' || id === '__onOdeme' || AY_RE.test(id);
const DIGER_ADLARI = {egitimMateryali: 'Eğitim materyali / kırtasiye', okulKiyafeti: 'Okul kıyafeti', ormanKiyafeti: 'Orman kıyafeti', servis1: 'Servis I. dönem', servis2: 'Servis II. dönem'};
export const digerAdi = k => DIGER_ADLARI[k] || k;

// Ardışık ay adlarını kısaltır: [Ekim, Kasım, Aralık] → "Ekim–Aralık"; [Ekim] → "Ekim"; [Ekim, Kasım] → "Ekim ve Kasım"
export function ayAraligi(kodlar) {
  const a = kodlar.filter(k => AY_RE.test(k));
  if (!a.length) return '';
  if (a.length === 1) return ayAdi(a[0]);
  if (a.length === 2) return `${ayAdi(a[0])} ve ${ayAdi(a[1])}`;
  return `${ayAdi(a[0])}–${ayAdi(a[a.length - 1])}`;
}

// ── Ücret ve Plan · Anlaşmanın özeti ──────────────────────────
// ayar: formdan kurulan aidatAyarlari benzeri nesne (kaydedilmemiş olabilir)
export function anlasmaOzeti(ayar = {}, now = new Date()) {
  const a = ayar, n = Number(a.gercekAySayisi || a.taksitSayisi) || 0, aylik = Number(a.aylikAidat) || 0;
  const brut = aylik * n, ind = Math.min(100, Math.max(0, Number(a.indirimOrani) || 0));
  const ps = pesinBilgisi(a), ub = ucretsizBilgisi(a), tur = planTuru(a);
  const net = yillikAidatNet(a);
  const digerler = Object.entries(a.digerUcretler || {}).filter(([, v]) => Number(v) > 0)
    .map(([k, v]) => ({k, ad: digerAdi(k), tutar: Number(v), ucretsiz: ub.diger.includes(k)}));
  const digerToplam = digerler.filter(d => !d.ucretsiz).reduce((s, d) => s + d.tutar, 0);
  const egitimVeliden = ub.kapsam === 'tam' ? 0 : ub.kapsam === 'kismi' ? Math.max(0, net - ub.aylikMahsup * n) : net;
  const satirlar = [];
  const notlar = [];
  if (!(aylik > 0) || !n) {
    return {hazir: false, tur, turAdi: PLAN_TURLERI[tur], satirlar, notlar: ['Aylık ücret, başlangıç ayı ve ay sayısı girildiğinde özet burada oluşur.'], digerler, digerToplam, genelToplam: digerToplam, egitimVeliden: 0};
  }
  satirlar.push({etiket: 'Yıllık eğitim ücreti', deger: tl(brut), alt: `${n} ay × ${sayi(aylik)}`});
  if (ind > 0) satirlar.push({etiket: `İndirim %${ind}`, deger: '− ' + tl(brut * ind / 100), alt: a.indirimNedeni || ''});
  if (ps.tur && ps.oran > 0) satirlar.push({etiket: `Peşin indirimi %${ps.oran}`, deger: '− ' + tl(brut * (1 - ind / 100) * ps.oran / 100), alt: ''});
  if (ind > 0 || (ps.tur && ps.oran > 0)) satirlar.push({etiket: 'Net eğitim ücreti', deger: tl(net), alt: '', vurgu: true});
  if (tur === 'pesin') {
    satirlar.push({etiket: 'Peşin (tek seferde)', deger: tl(pesinNetTutar(a)), alt: a.pesinOdemeTarihi ? trTarih(a.pesinOdemeTarihi) : ''});
  } else if (tur === 'kismi_pesin') {
    const kp = kismiPlani(a, ps);
    satirlar.push({etiket: 'Kısmi peşin (eğitim)', deger: tl(ps.kismiTutar), alt: ''});
    if (kp) {
      satirlar.push({etiket: 'Kalan eğitim', deger: tl(kp.kalan), alt: '', vurgu: true});
      const kodlar = Object.keys(kp.aylar), kapali = kodlar.filter(k => kp.aylar[k].kapsar === 'pesin');
      const acik = kodlar.filter(k => kp.aylar[k].beklenen > 0);
      const kismiAy = kodlar.find(k => kp.aylar[k].pesinPay > 0);
      let metin = kapali.length ? `Peşin ${ayAraligi(kapali)} ${kapali.length > 1 ? 'aylarını' : 'ayını'} kapatır` : 'Peşin tutarı tam bir ayı kapatmıyor';
      metin += kp.sekli === 'aylik' && kismiAy ? `, ${ayAdi(kismiAy)} ayının ${tl(kp.aylar[kismiAy].pesinPay)}'sini karşılar. ` : '. ';
      if (kp.kalan > 0) {
        if (kp.sekli === 'tek') metin += `Kalan ${tl(kp.kalan)} ${ayAdi(kp.ay)} ayında tek seferde ödenir.`;
        else if (kismiAy) {
          const sonraki = acik.filter(k => k !== kismiAy);
          metin += `Kalan ${tl(kp.kalan)}: ${ayAdi(kismiAy)}'da ${tl(kp.aylar[kismiAy].beklenen)}${sonraki.length ? `, sonra ${ayAraligi(sonraki)} her ay ${tl(kp.aylik)}` : ''}.`;
        } else metin += `Kalan ${tl(kp.kalan)}: ${ayAraligi(acik)} her ay ${tl(kp.aylik)}.`;
      }
      notlar.push(metin);
    }
  } else if (tur === 'onodemeli') {
    satirlar.push({etiket: 'Peşinat', deger: tl(a.onOdeme), alt: ''});
    if (Number(a.iDonemAylik) > 0) satirlar.push({etiket: 'I. dönem aylık', deger: tl(a.iDonemAylik), alt: ''});
    if (Number(a.iiDonemAylik) > 0) satirlar.push({etiket: 'II. dönem aylık', deger: tl(a.iiDonemAylik), alt: ''});
  } else {
    satirlar.push({etiket: 'Aylık taksit', deger: tl(n ? net / n : 0), alt: `${n} ay`});
  }
  if (ub.tur) {
    notlar.push(ub.kapsam === 'tam'
      ? `${ub.tur === 'mahsup' ? 'Mahsup' : ub.meb ? 'MEB öncelikli ücretsiz' : 'Ücretsiz'}: eğitim ücreti veliden istenmez.`
      : `Kısmi mahsup: her aydan ${tl(ub.aylikMahsup)} düşülür, kalanı veli öder.`);
  }
  if (digerToplam > 0) satirlar.push({etiket: 'Diğer ücretler', deger: tl(digerToplam), alt: `${digerler.filter(d => !d.ucretsiz).length} kalem`});
  return {hazir: true, tur, turAdi: PLAN_TURLERI[tur], satirlar, notlar, digerler, digerToplam, egitimVeliden, genelToplam: egitimVeliden + digerToplam};
}

// ── Ödemeler görünümü ─────────────────────────────────────────
const DURUM = {
  odendi: ['Ödendi', 'iyi'], kismi: ['Kısmi', 'dikkat'], gecikmis: ['Gecikti', 'kotu'], bekliyor: ['Bekliyor', 'notr'],
  tanimsiz: ['—', 'notr'], pesinKapsar: ['Peşine dahil', 'iyi'], kalanKapsar: ['Kalan ödemeye dahil', 'notr'], ucretsiz: ['Ücretsiz', 'notr'], mahsup: ['Mahsup', 'notr']
};
function durumEtiketi(r) {
  if (r.ucretsiz) return [r.ucretsiz === 'mahsup' ? 'Mahsup' : 'Ücretsiz', 'notr'];
  if (r.durum === 'pesinKapsar' && kurus(r.pesindenOdenen) >= kurus(r.anlasilan) && kurus(r.anlasilan) > 0) return ['Ödendi · peşinden', 'iyi'];
  if (r.durum === 'pesinKapsar' && kurus(r.pesindenOdenen) > 0) return [`Kısmi · peşinden ${sayi(r.pesindenOdenen)}`, 'dikkat'];
  if (!r.kapsar && kurus(r.pesindenOdenen) > 0 && kurus(r.kalan) > 0) return [`Kısmi · ${sayi(r.pesindenOdenen)} peşinden${r.vade ? ' · son ' + trTarih(r.vade).slice(0, 5) : ''}`, r.gecikmis ? 'kotu' : 'dikkat'];
  if (!r.kapsar && kurus(r.pesindenOdenen) > 0 && kurus(r.kalan) === 0) return ['Ödendi · peşin + kalan', 'iyi'];
  const [ad, ton] = DURUM[r.durum] || [r.durum, 'notr'];
  if ((r.durum === 'gecikmis' || r.durum === 'bekliyor' || r.durum === 'kismi') && r.vade) return [`${ad} · son ${trTarih(r.vade).slice(0, 5)}`, ton];
  return [ad, ton];
}
const gecerliHareketler = r => (r.record?.hareketler || []).filter(h => h && h.id && h.id !== 'devir' && Number(h.tutar) !== 0);

// faturalar: {kalemId: {durum, ad, no}} (aidatFaturaDurumlari)
export function odemeGorunumu(veri, {faturalar = {}, now = new Date()} = {}) {
  const plan = odemePlani(veri || null, now);
  const bugunIso = bugun(now);
  const satir = r => {
    const [durumAd, ton] = durumEtiketi(r);
    const f = faturalar[r.id];
    return {
      id: r.id, ad: r.ad, beklenen: r.beklenen, odenen: r.odenen, kalan: r.kalan, vade: r.vade, durumAd, ton,
      gecikmis: !!r.gecikmis, kapsar: r.kapsar || '', anlasilan: r.anlasilan, pesindenOdenen: r.pesindenOdenen || 0,
      hareketler: gecerliHareketler(r).map(h => ({id: h.id, tarih: h.tarih || '', tutar: Number(h.tutar), yontem: h.yontem || '', grup: h.grup || '', ters: !!h.tersKayitId, not: h.not || ''})),
      fatura: kurus(r.odenen) > 0 && f ? f : null,
      faturaKesilebilir: kurus(r.odenen) > 0 && (!f || ['eksik', 'gecikti', 'taslak', 'hazir'].includes(f.durum))
    };
  };
  const egitimHam = plan.satirlar.filter(r => egitimKalemi(r.id));
  const digerHam = plan.satirlar.filter(r => String(r.id).startsWith('diger-'));
  const egitim = egitimHam.map(satir), diger = digerHam.map(satir);

  // Henüz dokunulmamış ileri aylar tek satırda toplanır (ilk bekleyen ay ayrı kalır)
  const gruplu = [];
  const ilkBekleyen = egitim.findIndex(r => AY_RE.test(r.id) && r.kalan > 0 && r.odenen === 0 && !r.gecikmis && !r.kapsar);
  for (let i = 0; i < egitim.length; i++) {
    const r = egitim[i];
    if (ilkBekleyen >= 0 && i > ilkBekleyen && AY_RE.test(r.id) && r.odenen === 0 && !r.gecikmis && !r.kapsar && r.kalan > 0) {
      let j = i;
      while (j + 1 < egitim.length && AY_RE.test(egitim[j + 1].id) && egitim[j + 1].odenen === 0 && !egitim[j + 1].gecikmis && !egitim[j + 1].kapsar && egitim[j + 1].kalan > 0 && egitim[j + 1].beklenen === r.beklenen) j++;
      if (j > i) {
        const parca = egitim.slice(i, j + 1);
        gruplu.push({grup: true, id: `${r.id}..${egitim[j].id}`, ad: `${ayAdi(r.id)} – ${egitim[j].ad}`, ay: parca.length,
          beklenen: parca.reduce((s, x) => s + x.beklenen, 0), odenen: 0, kalan: parca.reduce((s, x) => s + x.kalan, 0),
          durumAd: `Bekliyor · ${parca.length} ay`, ton: 'notr', hareketler: [], fatura: null, faturaKesilebilir: false, alt: parca});
        i = j;
        continue;
      }
    }
    gruplu.push(r);
  }

  // Ay barı: aylar (peşinin kapsadığı aylar anlaşılan ücretle), önünde peşin ödemesindeki diğer ücret payı
  const pesinSatiri = egitimHam.find(r => r.id === '__pesin');
  const pesinGruplari = new Set(gecerliHareketler(pesinSatiri || {}).map(h => h.grup).filter(Boolean));
  const pesinHareketi = gecerliHareketler(pesinSatiri || {}).find(h => Number(h.tutar) > 0);
  const digerPesinPayi = digerHam.reduce((s, r) => s + gecerliHareketler(r).filter(h => pesinGruplari.has(h.grup)).reduce((t, h) => t + kurus(h.tutar), 0), 0) / 100;
  const aylar = egitimHam.filter(r => AY_RE.test(r.id)).map(r => {
    const pesinPayli = !r.kapsar && Number(r.pesindenOdenen) > 0;
    const hedef = r.kapsar || pesinPayli ? (Number(r.anlasilan) || r.beklenen) : r.beklenen;
    const odenen = r.kapsar === 'pesin' ? (r.pesindenOdenen || 0) + r.odenen : r.kapsar === 'kalan' ? 0 : pesinPayli ? Number(r.pesindenOdenen) + Math.min(r.odenen, r.beklenen) : r.odenen;
    const oran = hedef > 0 ? Math.min(1, odenen / hedef) : r.ucretsiz ? 1 : 0;
    return {id: r.id, kisa: ayKisa(r.id), hedef, odenen, oran, durum: oran >= 1 ? 'tam' : oran > 0 ? 'kismi' : 'bos', gecikmis: !!r.gecikmis, ucretsiz: !!r.ucretsiz};
  });
  const tam = aylar.filter(a => a.durum === 'tam'), kismi = aylar.find(a => a.durum === 'kismi');
  const egitimToplam = egitimHam.reduce((s, r) => s + kurus(r.beklenen), 0) / 100;
  const egitimOdenen = egitimHam.reduce((s, r) => s + kurus(Math.min(r.odenen, r.beklenen)), 0) / 100;
  const pesinTutari = pesinHareketi ? (Number(pesinHareketi.grupToplam) || 0) || (Number(pesinSatiri.odenen) + digerPesinPayi) : 0;
  let aciklama = '';
  if (pesinTutari > 0 && digerPesinPayi > 0) aciklama += `${sayi(pesinTutari)} TL → ${sayi(digerPesinPayi)} diğer ücretler + ${sayi(pesinTutari - digerPesinPayi)} eğitim. `;
  if (tam.length) aciklama += `${ayAraligi(tam.map(a => a.id))} kapalı`;
  if (kismi) aciklama += `${tam.length ? ', ' : ''}${ayAdi(kismi.id)} ayının ${sayi(kismi.odenen)} TL'si ödendi (${sayi(kismi.hedef - kismi.odenen)} kaldı)`;
  if (tam.length || kismi) aciklama += '. ';
  aciklama += `Kalan eğitim: ${tl(Math.max(0, egitimToplam - egitimOdenen))}.`;

  const durumlar = Object.values(faturalar);
  return {
    plan,
    kpi: {
      toplam: plan.toplam, odenen: plan.odenen, kalan: plan.kalan,
      gecikenAy: egitimHam.filter(r => r.gecikmis).length + digerHam.filter(r => r.gecikmis).length,
      gecikenTutar: plan.geciken,
      faturaBekleyen: durumlar.filter(f => ['eksik', 'gecikti', 'taslak', 'hazir'].includes(f.durum)).length
    },
    bar: {
      baslik: pesinSatiri ? `${pesinSatiri.ad}${pesinHareketi?.tarih ? ' · ' + trTarih(pesinHareketi.tarih) : ''}${pesinTutari ? ' · ' + tl(pesinTutari) : ''}` : 'Eğitim ücreti · ay ay',
      diger: digerPesinPayi, aylar, aciklama, bos: !aylar.length
    },
    egitim: gruplu,
    egitimToplam: {beklenen: egitimToplam, odenen: egitimOdenen, kalan: Math.max(0, egitimToplam - egitimOdenen)},
    diger,
    uyarilar: plan.uyarilar,
    bugun: bugunIso
  };
}

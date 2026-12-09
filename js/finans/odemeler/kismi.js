// ═══════════════════════════════════════════════════════════════
// ÖDEMELER — kısmi peşinde kalan ödemenin şekli ve ayı
// aidatAyarlari.kismiKalanSekli: 'tek' (varsayılan, belirlenen ayda tek seferde)
//                                | 'aylik' (peşinin kapatmadığı aylara aylık ücretle)
// aidatAyarlari.kismiKalanAyi:   'YYYY-MM' (tek seferde ödeme ayı)
// Hesap core.kismiPlani'dedir; bu dosya yalnız seçimi doğrular ve kaydeder.
// Portal ve ZEKY bu dosyayı birebir paylaşır.
// ═══════════════════════════════════════════════════════════════
import {esc, para, kismiPlani, pesinBilgisi, KISMI_KALAN_SEKILLERI} from '../core.js?v=290';
import {gecerliDonem} from '../payment-actions.js';

const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export const ayAdi = k => /^\d{4}-\d{2}$/.test(k || '') ? `${AYLAR[Number(k.slice(5)) - 1]} ${k.slice(0, 4)}` : '';

// Saf: seçimi doğrular, aidatAyarlari'na yazılacak alanları döndürür
export function kismiAlanlari(a = {}, secim = {}, {email = '', zaman = new Date().toISOString()} = {}) {
  if (pesinBilgisi(a).tur !== 'kismi') throw Error('Bu öğrencinin ödeme planı kısmi peşin değil.');
  const sekli = secim.sekli === 'aylik' ? 'aylik' : 'tek';
  const plan = kismiPlani({...a, kismiKalanSekli: sekli});
  if (!plan) throw Error('Ödeme planı eksik: başlangıç ayı ya da ay sayısı tanımlı değil.');
  let ay = '';
  if (sekli === 'tek') {
    ay = String(secim.ay || '');
    if (!Object.keys(plan.aylar).includes(ay)) throw Error('Kalan ödeme ayı, ödeme planındaki aylardan biri olmalı.');
  }
  const gecmis = [...(Array.isArray(a.kismiGecmis) ? a.kismiGecmis : []),
    {zaman, kim: email, yeni: sekli === 'tek' ? `${ayAdi(ay)} ayında tek seferde` : 'Kalan aylara aylık'}].slice(-20);
  return {kismiKalanSekli: sekli, kismiKalanAyi: ay, kismiGecmis: gecmis};
}

export async function kismiKaydet({fb, db, email}, {ogrenciId, donem, secim}) {
  if (typeof ogrenciId !== 'string' || !ogrenciId || ogrenciId.includes('/')) throw Error('Öğrenci kimliği geçersiz.');
  if (!gecerliDonem(donem)) throw Error('Dönem geçersiz.');
  return fb.runTransaction(db, async tx => {
    const dr = fb.doc(db, 'ogrenciler', ogrenciId, 'donemler', donem), ds = await tx.get(dr);
    if (!ds.exists()) throw Error('Öğrencinin bu döneme ait kaydı bulunamadı.');
    const alanlar = kismiAlanlari(ds.data().aidatAyarlari || {}, secim, {email});
    tx.update(dr, Object.fromEntries(Object.entries(alanlar).map(([k, v]) => ['aidatAyarlari.' + k, v])));
    return alanlar;
  });
}

// Pencere: Ödemeler'de kısmi peşinli öğrencinin hücre penceresinden açılır
export function kismiPenceresi(kok, ctx, {o, veri, yenile}) {
  const a = veri?.aidatAyarlari || {}, simdi = kismiPlani(a);
  if (!simdi) return null;
  const aylar = Object.keys(simdi.aylar);
  const d = document.createElement('dialog'); d.className = 'invoice-dialog od-pencere od-ucretsiz-pencere';
  d.innerHTML = `<div class="invoice-dialog-heading"><h2>${esc(o.ad)} · kısmi peşin, kalan ödeme</h2><button type="button" data-close aria-label="Kapat">×</button></div>
  <form class="od-ucretsiz" novalidate>
    <p class="od-tahsilat-not">Yıllık net <b>${esc(para(simdi.net))}</b> · peşin <b>${esc(para(simdi.pesin))}</b> → peşin, ${esc(ayAdi(aylar[0]))} ayından başlayarak aylık ${esc(para(simdi.aylik))} ile <b>${simdi.pesinAySayisi} ayı</b> kapatır. Kalan <b>${esc(para(simdi.kalan))}</b>. Diğer ödemeler (kırtasiye, kıyafet, servis) bu hesaba karışmaz.</p>
    <fieldset class="od-ucretsiz-tur od-kismi-tur"><legend>Kalan ödeme</legend>
      ${Object.entries(KISMI_KALAN_SEKILLERI).map(([v, ad]) => `<label><input type="radio" name="sekli" value="${v}" ${simdi.sekli === v ? 'checked' : ''}><span><b>${esc(ad)}</b><small>${v === 'tek' ? 'Varsayılan · peşin almanın mantığı' : 'Kalan, peşinin kapatmadığı aylara bölünür'}</small></span></label>`).join('')}
    </fieldset>
    <label class="od-ucretsiz-not" data-ay>Kalan ödeme ayı<select name="ay">${aylar.map(k => `<option value="${k}" ${k === (simdi.ay || aylar[Math.min(simdi.pesinAySayisi, aylar.length - 1)]) ? 'selected' : ''}>${esc(ayAdi(k))}${k === aylar[simdi.pesinAySayisi] ? ' · peşinin kapatmadığı ilk ay' : ''}</option>`).join('')}</select></label>
    <p class="od-uyari" data-ton="info" data-ozet></p>
    <p class="od-tahsilat-hata" data-hata role="alert" hidden></p>
    <div class="od-pencere-alt"><button type="button" data-vazgec>Vazgeç</button><button type="submit" class="od-birincil">Kaydet</button></div>
  </form>`;
  kok.append(d); d.showModal(); d.onclose = () => d.remove();
  d.querySelector('[data-close]').onclick = () => d.close(); d.querySelector('[data-vazgec]').onclick = () => d.close();
  const f = d.querySelector('form'), hata = f.querySelector('[data-hata]');
  const secim = () => ({sekli: f.sekli.value, ay: f.ay.value});
  const guncelle = () => {
    const s = secim(); f.querySelector('[data-ay]').hidden = s.sekli !== 'tek';
    const p = kismiPlani({...a, kismiKalanSekli: s.sekli, kismiKalanAyi: s.ay});
    const odenecek = Object.entries(p.aylar).filter(([, x]) => x.beklenen > 0);
    f.querySelector('[data-ozet]').textContent = s.sekli === 'tek'
      ? `${ayAdi(p.ay)} ayında ${para(p.kalan)} tek seferde; diğer aylar peşine / kalana dahil görünür.`
      : `${odenecek.length} ay × yaklaşık ${para(odenecek[0]?.[1].beklenen || 0)} (${odenecek.map(([k]) => ayAdi(k).split(' ')[0]).join(', ')}).`;
  };
  f.onchange = guncelle; guncelle();
  let mesgul = false;
  f.onsubmit = async e => {
    e.preventDefault(); if (mesgul) return;
    hata.hidden = true; mesgul = true; f.querySelectorAll('button').forEach(b => { b.disabled = true; });
    try {
      const alanlar = await kismiKaydet(ctx, {ogrenciId: o.id, donem: ctx.donem, secim: secim()});
      d.close();
      await yenile?.({mesaj: `${o.ad}: kalan ödeme ${alanlar.kismiKalanSekli === 'tek' ? ayAdi(alanlar.kismiKalanAyi) + ' ayında tek seferde' : 'kalan aylara aylık'} olarak kaydedildi.`});
    } catch (err) { mesgul = false; f.querySelectorAll('button').forEach(b => { b.disabled = false; }); hata.hidden = false; hata.textContent = 'Kaydedilemedi: ' + err.message; }
  };
  return d;
}

// Tablo ipucu metinleri
export function kismiNeden(h, kismi) {
  if (!kismi) return '';
  if (h.durum === 'pesinKapsar') return `Kısmi peşine dahil (peşin ${para(kismi.pesin)} ilk ${kismi.pesinAySayisi} ayı kapatır)${h.pesindenOdenen > 0 ? ` · peşinden ödendi ${para(h.pesindenOdenen)}${h.pesindenOdenen < h.anlasilan - 0.01 ? ' / ' + para(h.anlasilan) : ''}` : ' · peşin henüz ödenmedi'}`;
  if (h.durum === 'kalanKapsar') return `Kalan ödemeye dahil: ${ayAdi(kismi.ay)} ayında ${para(kismi.kalan)} tek seferde`;
  if (h.kalanOdeme) return `Kalan ödeme: ${para(kismi.kalan)} · peşinin kapatmadığı ayları kapatır`;
  return '';
}

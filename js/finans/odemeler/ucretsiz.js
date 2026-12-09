// ═══════════════════════════════════════════════════════════════
// ÖDEMELER — ücretsiz / mahsup öğrenci ve diğer ödeme kalemi istisnası
// Yalnız o dönem geçerlidir (ogrenciler/{id}/donemler/{donem}.aidatAyarlari):
//   ucretsizTuru: '' | 'ucretsiz' | 'mahsup'
//   mahsupKapsam: 'tam' | 'kismi'   ·   mahsupAylikTutar: kısmi mahsupta her aydan düşülen
//   ucretsizNot: kısa açıklama (ör. "Personel çocuğu", "Bahçe bakımı karşılığı")
//   digerUcretsiz: {kalem: true} — kırtasiye/kıyafet/servis tek tek ücretsiz
//   ucretsizGecmis: son 20 değişiklik (kim, ne zaman, ne)
// Ücretsiz/mahsup kalemler borç, tahsilat ve beklenen toplamlarına girmez (core.odemePlani).
// Portal ve ZEKY bu dosyayı birebir paylaşır.
// ═══════════════════════════════════════════════════════════════
import {esc, para, kurus, KALEM, UCRETSIZ_TURLERI, ucretsizBilgisi, odemePlani, servisKalemi, tlCoz, tlGirdi} from '../core.js?v=290';
import {gecerliDonem} from '../payment-actions.js';

const NOT_MAX = 200;
export const UCRETSIZ_SECENEKLERI = [
  ['', 'Ücretli', 'Normal ödeme planı'],
  ['ucretsiz', '🎁 Ücretsiz (okul bursu)', 'Burs / personel çocuğu vb. · diğer ödemeler normal'],
  ['meb', '🏛️ MEB öncelikli ücretsiz', 'Kanun md. 13 · kırtasiye, kıyafet dahil ücretsiz; servis sözleşmeye göre'],
  ['mahsup', '🤝 Mahsup', 'Veli bir iş yapar, aidattan düşülür']
];

// Saf: formdan gelen seçimi doğrular, aidatAyarlari'na yazılacak alanları döndürür.
// secim: {tur: ''|'ucretsiz'|'meb'|'mahsup', kapsam: 'tam'|'kismi', aylik, not, diger: {kalem: bool}}
// tur 'meb' = MEB öncelikli ücretsiz: ucretsizTuru 'ucretsiz' + mebOncelikli true. aylik sayı ya da TL metni olabilir.
export function ucretsizAlanlari(a = {}, secim = {}, {email = '', zaman = new Date().toISOString()} = {}) {
  const meb = secim.tur === 'meb';
  const tur = meb ? 'ucretsiz' : UCRETSIZ_TURLERI[secim.tur] ? secim.tur : '';
  const kismi = tur === 'mahsup' && secim.kapsam === 'kismi';
  const aylik = kismi ? (typeof secim.aylik === 'number' ? secim.aylik : tlCoz(secim.aylik)) : 0;
  if (kismi && !(aylik > 0)) throw Error('Kısmi mahsupta her aydan düşülecek tutarı yazın.');
  if (kismi && Number(a.aylikAidat) > 0 && aylik > Number(a.aylikAidat) * 2) throw Error('Aylık mahsup tutarı aylık aidattan çok büyük; kontrol edin.');
  const not = String(secim.not || '').trim();
  if (not.length > NOT_MAX) throw Error(`Açıklama en fazla ${NOT_MAX} karakter olabilir.`);
  const diger = {};
  // MEB öncelikli öğrencide servis dışı kalemler zaten ücretsizdir; yalnız servis istisnası ayrıca saklanır.
  for (const [k, v] of Object.entries(secim.diger || {})) if (v === true && /^[A-Za-z0-9_]{1,40}$/.test(k) && !(meb && !servisKalemi(k))) diger[k] = true;
  const once = ucretsizBilgisi(a);
  const ad = (t, m, k) => t ? (m ? 'Ücretsiz (MEB öncelikli)' : UCRETSIZ_TURLERI[t]) + (k ? ' (kısmi)' : '') : 'Ücretli';
  const ozet = tur ? `${ad(tur, meb)}${tur === 'mahsup' ? (kismi ? ` (kısmi, aylık ${para(aylik)})` : ' (tamamı)') : ''}` : 'Ücretli';
  const gecmis = [...(Array.isArray(a.ucretsizGecmis) ? a.ucretsizGecmis : []),
    {zaman, kim: email, onceki: ad(once.tur, once.meb, once.kapsam === 'kismi'), yeni: ozet, diger: Object.keys(diger), ...(not ? {not} : {})}].slice(-20);
  return {
    ucretsizTuru: tur, mebOncelikli: meb, mahsupKapsam: tur === 'mahsup' ? (kismi ? 'kismi' : 'tam') : '', mahsupAylikTutar: kismi ? Math.round(aylik * 100) / 100 : 0,
    ucretsizNot: tur || Object.keys(diger).length ? not : '', digerUcretsiz: diger, ucretsizGecmis: gecmis, ucretsizGuncelleyen: email, ucretsizGuncellendi: zaman
  };
}

function belgeYolu(ogrenciId, donem) {
  if (typeof ogrenciId !== 'string' || !ogrenciId || ogrenciId.includes('/')) throw Error('Öğrenci kimliği geçersiz.');
  if (!gecerliDonem(donem)) throw Error('Dönem geçersiz.');
  return ['ogrenciler', ogrenciId, 'donemler', donem];
}

// Firestore: dönem belgesinde yalnız aidatAyarlari'nın ücretsiz alanları güncellenir.
export async function ucretsizKaydet({fb, db, email}, {ogrenciId, donem, secim}) {
  const yol = belgeYolu(ogrenciId, donem);
  return fb.runTransaction(db, async tx => {
    const dr = fb.doc(db, ...yol), ds = await tx.get(dr);
    if (!ds.exists()) throw Error('Öğrencinin bu döneme ait kaydı bulunamadı.');
    const a = ds.data().aidatAyarlari || {};
    const alanlar = ucretsizAlanlari(a, secim, {email});
    tx.update(dr, Object.fromEntries(Object.entries(alanlar).map(([k, v]) => ['aidatAyarlari.' + k, v])));
    return {alanlar, plan: odemePlani({...ds.data(), aidatAyarlari: {...a, ...alanlar}})};
  });
}

// Pencere: Ödemeler'de hücre penceresinden açılır. kalemId diğer ödeme ise o kalem öne çıkar.
export function ucretsizPenceresi(kok, ctx, {o, veri, kalemId = '', yenile}) {
  const a = veri?.aidatAyarlari || {}, ub = ucretsizBilgisi(a);
  const ucretler = a.digerUcretler || {}, digerAnahtarlar = [...new Set([...Object.keys(ucretler), ...Object.keys(veri?.digerOdemeler || {})])];
  const d = document.createElement('dialog'); d.className = 'invoice-dialog od-pencere od-ucretsiz-pencere';
  const plan = veri ? odemePlani(veri) : null, normalAy = Number(a.aylikAidat) || 0, secenek = ub.meb ? 'meb' : ub.tur;
  d.innerHTML = `<div class="invoice-dialog-heading"><h2>${esc(o.ad)} · ücretsiz / mahsup</h2><button type="button" data-close aria-label="Kapat">×</button></div>
  <form class="od-ucretsiz" novalidate>
    <p class="od-tahsilat-not">Yalnız <b>${esc(ctx.donem)}</b> dönemi için geçerlidir. Ücretsiz ya da mahsupta eğitim ve yemek ücreti (aylık ödemeler, peşinat) veliden istenmez; borç, tahsilat ve toplam tutarlara karışmaz. Diğer ödemeler normal kalır, aşağıdan tek tek ücretsiz yapılabilir.</p>
    <fieldset class="od-ucretsiz-tur"><legend>Aylık ödemeler (eğitim + yemek)</legend>
      ${UCRETSIZ_SECENEKLERI.map(([v, ad, alt]) => `<label><input type="radio" name="tur" value="${v}" ${secenek === v ? 'checked' : ''}><span><b>${ad}</b><small>${alt}</small></span></label>`).join('')}
    </fieldset>
    <div class="od-ucretsiz-mahsup" data-mahsup>
      <label class="od-ucretsiz-satir"><input type="radio" name="kapsam" value="tam" ${ub.kapsam !== 'kismi' ? 'checked' : ''}> Tamamı mahsup (veli aylık ödemez)</label>
      <label class="od-ucretsiz-satir"><input type="radio" name="kapsam" value="kismi" ${ub.kapsam === 'kismi' ? 'checked' : ''}> Kısmi: her aydan düşülecek tutar
        <input name="aylik" inputmode="decimal" value="${ub.aylikMahsup ? esc(tlGirdi(ub.aylikMahsup)) : ''}" placeholder="Ör. 20000 ya da 2.000,50" aria-label="Aylık mahsup tutarı"></label>
      <small data-kalan class="od-soluk"></small>
    </div>
    <label class="od-ucretsiz-not" data-not>Açıklama (isteğe bağlı)<input name="not" maxlength="${NOT_MAX}" value="${esc(ub.not)}" placeholder="Ör. Personel çocuğu · Bahçe bakımı karşılığı"></label>
    ${digerAnahtarlar.length ? `<fieldset class="od-ucretsiz-diger"><legend>Diğer ödemeler · istisna</legend>${digerAnahtarlar.map(k => { const normal = Number(ucretler[k] ?? veri?.digerOdemeler?.[k]?.beklenenTutar ?? veri?.digerOdemeler?.[k]?.tutar) || 0; return `<label${kalemId === 'diger-' + k ? ' data-odak' : ''}><input type="checkbox" name="diger" value="${esc(k)}" data-servis="${servisKalemi(k) ? 1 : 0}" data-elle="${ub.digerElle.includes(k) ? 1 : 0}" ${ub.diger.includes(k) ? 'checked' : ''}><span>${esc(KALEM[k] || k)}</span><small>${normal ? esc(para(normal)) : 'tutar girilmemiş'} · ücretsiz</small></label>`; }).join('')}<small data-meb-not class="od-soluk" hidden>MEB öncelikli öğrencide servis dışındaki kalemler kendiliğinden ücretsizdir. Servis ücreti veli ile yapılan sözleşmeye göredir.</small></fieldset>` : ''}
    ${plan ? `<p class="od-uyari" data-ton="info" data-ozet></p>` : ''}
    <p class="od-tahsilat-hata" data-hata role="alert" hidden></p>
    <div class="od-pencere-alt"><button type="button" data-vazgec>Vazgeç</button><button type="submit" class="od-birincil">Kaydet</button></div>
  </form>`;
  kok.append(d); d.showModal(); d.onclose = () => d.remove();
  d.querySelector('[data-close]').onclick = () => d.close(); d.querySelector('[data-vazgec]').onclick = () => d.close();
  const f = d.querySelector('form'), hata = f.querySelector('[data-hata]');
  const secim = () => ({tur: f.tur.value, kapsam: f.kapsam.value, aylik: f.aylik.value, not: f.not.value,
    diger: Object.fromEntries([...f.querySelectorAll('[name=diger]')].map(c => [c.value, c.checked]))});
  const guncelle = () => {
    const s = secim();
    f.querySelector('[data-mahsup]').hidden = s.tur !== 'mahsup';
    f.aylik.disabled = s.kapsam !== 'kismi';
    // MEB öncelikli: servis dışı kalemler işaretli ve kilitli; çıkınca elle verilmiş istisnalara döner
    for (const c of f.querySelectorAll('[name=diger][data-servis="0"]')) {
      if (s.tur === 'meb') { if (!c.disabled) c.dataset.elle = c.checked ? 1 : 0; c.checked = true; c.disabled = true; }
      else if (c.disabled) { c.disabled = false; c.checked = c.dataset.elle === '1'; }
    }
    const mn = f.querySelector('[data-meb-not]'); if (mn) mn.hidden = s.tur !== 'meb';
    const kalan = f.querySelector('[data-kalan]'); const m = tlCoz(s.aylik);
    kalan.textContent = s.tur === 'mahsup' && s.kapsam === 'kismi' && normalAy > 0 && m > 0 ? `Aylık ${para(normalAy)} → veli ${para(Math.max(0, normalAy - m))} öder` : '';
    const oz = f.querySelector('[data-ozet]');
    if (oz && veri) {
      try {
        const p = odemePlani({...veri, aidatAyarlari: {...a, ...ucretsizAlanlari(a, s)}});
        oz.textContent = `Bu dönem veliden beklenen: ${para(p.toplam)}${p.vazgecilen > 0 ? ` · okulun vazgeçtiği: ${para(p.vazgecilen)}` : ''}${plan && kurus(plan.toplam) !== kurus(p.toplam) ? ` (şu an ${para(plan.toplam)})` : ''}`;
      } catch (e) { oz.textContent = e.message; }
    }
  };
  f.oninput = guncelle; f.onchange = guncelle; guncelle();
  let mesgul = false;
  f.onsubmit = async e => {
    e.preventDefault(); if (mesgul) return;
    hata.hidden = true; mesgul = true; f.querySelectorAll('button').forEach(b => { b.disabled = true; });
    try {
      const s = secim(); ucretsizAlanlari(a, s);
      const {alanlar} = await ucretsizKaydet(ctx, {ogrenciId: o.id, donem: ctx.donem, secim: s});
      d.close();
      const ad = alanlar.ucretsizTuru ? (alanlar.mebOncelikli ? 'MEB öncelikli ücretsiz' : UCRETSIZ_TURLERI[alanlar.ucretsizTuru]) + (alanlar.mahsupKapsam === 'kismi' ? ' (kısmi)' : '') : 'ücretli';
      await yenile?.({mesaj: `${o.ad}: aylık ödemeler ${ad} olarak kaydedildi${Object.keys(alanlar.digerUcretsiz).length ? ` · ${Object.keys(alanlar.digerUcretsiz).length} diğer kalem ücretsiz` : ''}.`});
    } catch (err) { mesgul = false; f.querySelectorAll('button').forEach(b => { b.disabled = false; }); hata.hidden = false; hata.textContent = 'Kaydedilemedi: ' + err.message; }
  };
  return d;
}

// ═══════════════════════════════════════════════════════════════
// TOPLU FATURA — Faturalar › "Toplu fatura"
// Seçilen "kesime hazır" tahsilatlar sırayla, tek tek işlenir:
//   1) İşbaşı'nda taslak oluştur (islem: kes) · 2) GİB'e gönder (islem: gonder)
// GİB gönderiminde "kuyrukta" (İşbaşı aldı, imza sırasında) başarılı gönderim sayılır;
// iletim her satırda “Durumu sorgula” ile doğrulanır.
// Her istek tek kesimle aynı sunucu kontrolünden geçer (taslak, 7 gün, mükerrer kilidi).
// Bağlantı/servis hatasında veya belirsiz sonuçta toplu işlem hemen durur; ret ise
// diğerlerini durdurmaz. Yeniden başlatmak güvenlidir: işlenmişleri sunucu atlar.
// ═══════════════════════════════════════════════════════════════
import {esc, para} from '../core.js?v=290';
import {faturaTarihAraligi, trTarih} from './sure.js?v=258';
import {cagir, eylemler, kesimAcikMi, kesimDurumu, kesimEngeli, hataMetni, stilEkle, KESIM_ORTAMI, TOPLU_ARALIK_MS} from './kesim.js?v=6';

export const TOPLU_EN_FAZLA = 200;
// Bu hatalar tüm işlemi durdurur (sorun tek faturaya değil bağlantıya / yetkiye ait)
const DURDURAN_HATALAR = ['ISBASI_SERVISI', 'GIRIS_HATASI', 'IC_HATA', 'ISBASI_ORTAM_KAPALI', 'PRODUCTION_CONFIG_MISMATCH', 'OTURUM', 'YETKI'];

export const topluAdaylar = rows => (rows || []).filter(d => d?.id && kesimEngeli(d) === '');

// Seçilebilir mi? Toplu gönderimde belirsizler tek tek ele alınır.
export function uygunMu(mod, y, ctx) {
  const e = eylemler(y || {durum: 'yok'}, ctx);
  if (mod === 'kes') return e.kes;
  if (mod === 'gonder') return e.gonder && y?.gibDurumu !== 'belirsiz';
  return false;
}

export function durdurmaliMi({yanit, hata, mod}) {
  if (hata) return DURDURAN_HATALAR.includes(hata?.details?.kod) || !hata?.details?.kod;
  if (mod === 'kes') return ['belirsiz', 'gonderiliyor'].includes(yanit?.durum);
  return ['belirsiz', 'gonderiliyor'].includes(yanit?.gibDurumu);
}

// Sırayla çalıştırır. bildir(id, {yanit|hata}) her adımda çağrılır.
export const gonderimAlindi = y => ['gonderildi', 'kuyrukta'].includes(y?.gibDurumu);

export async function sirayla({secilenler, mod, tarih, cagri = cagir, bekle = ms => new Promise(r => setTimeout(r, ms)), durduruldu = () => false, bildir = () => {}, basladi = () => {}}) {
  const sonuc = {basarili: 0, reddedilen: 0, durdu: false, islenen: 0};
  for (let i = 0; i < secilenler.length; i += 1) {
    if (durduruldu()) { sonuc.durdu = true; break; }
    const d = secilenler[i];
    const veri = mod === 'kes' ? {islem: 'kes', taslakId: d.id, surum: d.version, faturaTarihi: tarih} : {islem: 'gonder', taslakId: d.id};
    let yanit = null, hata = null;
    basladi(d.id, i);
    try { yanit = await cagri(veri); } catch (e) { hata = e; }
    sonuc.islenen += 1;
    bildir(d.id, {yanit, hata});
    const iyi = !hata && (mod === 'kes' ? yanit?.durum === 'olusturuldu' : gonderimAlindi(yanit));
    if (iyi) sonuc.basarili += 1; else sonuc.reddedilen += 1;
    if (durdurmaliMi({yanit, hata, mod})) { sonuc.durdu = true; break; }
    if (i < secilenler.length - 1) await bekle(TOPLU_ARALIK_MS);
  }
  return sonuc;
}

const ad = d => d.name || d.recipient?.name || 'Öğrenci';

export async function topluPencere(kok, ctx, rows, onBitti = () => {}) {
  if (!(await kesimAcikMi(ctx))) return;
  stilEkle();
  const adaylar = topluAdaylar(rows).slice(0, TOPLU_EN_FAZLA);
  const durumlar = {};
  const {enErken, enGec} = faturaTarihAraligi();
  let mod = 'kes', calisiyor = false, dur = false, degisti = false;
  const dlg = document.createElement('dialog');
  dlg.className = 'invoice-dialog fk-toplu';
  dlg.innerHTML = `<div class="invoice-dialog-heading"><h2>Toplu fatura</h2><button type="button" data-close aria-label="Kapat">×</button></div>
   ${KESIM_ORTAMI === 'test' ? '<p class="fk-not dikkat"><b>İşbaşı TEST ortamı.</b> Gerçek fatura oluşmaz; alıcı yerine test alıcısı gider.</p>' : ''}
   <p class="fk-not bilgi">Yalnız “kesime hazır” tahsilatlar listelenir. Faturalar sırayla tek tek işlenir; bağlantı sorunu veya belirsiz sonuçta işlem kendiliğinden durur.</p>
   <div class="fk-mod" role="radiogroup" aria-label="Adım"><label><input type="radio" name="fkMod" value="kes" checked> 1 · İşbaşı'nda taslak oluştur</label><label><input type="radio" name="fkMod" value="gonder"> 2 · GİB'e gönder</label></div>
   <label data-tarih>Fatura tarihi<input type="date" name="fkTarih" min="${esc(enErken)}" max="${esc(enGec)}" value="${esc(enGec)}"><small>Hepsi için aynı · en erken ${esc(trTarih(enErken))}, en geç bugün</small></label>
   <div class="fk-tablo-kap"><table class="invoice-table"><thead><tr><th><input type="checkbox" data-hepsi aria-label="Uygun olanların hepsini seç"></th><th>Çocuk</th><th>Hizmet</th><th class="od-sag">Tutar</th><th>İşbaşı</th></tr></thead><tbody data-satirlar><tr><td colspan="5">Durumlar okunuyor…</td></tr></tbody></table></div>
   <div data-ilerleme hidden><div class="ft-yukleme"><span></span></div><p class="fk-not bilgi" data-ilerleme-metin role="status" aria-live="polite"></p></div>
   <p data-ozet class="fk-not bilgi"></p>
   <label class="ft-onay"><input type="checkbox" name="fkOnay"><span data-onay-metni></span></label>
   <div class="ft-dugmeler"><button type="button" class="invoice-primary" data-basla>Başlat</button><button type="button" class="ft-ikincil" data-dur hidden>Durdur</button></div>
   <p role="alert" class="ft-hata" data-hata></p>`;
  kok.append(dlg); dlg.showModal();
  dlg.onclose = () => { dlg.remove(); if (degisti) onBitti(); };
  const $ = s => dlg.querySelector(s);
  $('[data-close]').onclick = () => { if (calisiyor) { dur = true; return; } dlg.close(); };

  const secilenler = () => [...dlg.querySelectorAll('[data-sec]:checked')].map(c => adaylar.find(d => d.id === c.dataset.sec)).filter(Boolean);
  const ozetCiz = () => {
    const s = secilenler(), toplam = s.reduce((a, d) => a + (d.amountMinor || 0), 0);
    $('[data-ozet]').textContent = s.length ? `${s.length} fatura seçildi · toplam ${para(toplam / 100)}` : 'Henüz seçim yok.';
    $('[data-onay-metni]').textContent = mod === 'kes'
      ? `Seçilen ${s.length} tahsilatı kontrol ettim; İşbaşı'nda taslakları oluşturulsun.`
      : `Seçilen ${s.length} taslağı İşbaşı'nda kontrol ettim; GİB'e gönderilsin (geri alınamaz, yalnız iptal edilebilir).`;
    $('[data-tarih]').hidden = mod !== 'kes';
  };
  const satirlariCiz = () => {
    $('[data-satirlar]').innerHTML = adaylar.length ? adaylar.map(d => {
      const y = durumlar[d.id], s = kesimDurumu(y), uygun = uygunMu(mod, y, ctx);
      return `<tr><td><input type="checkbox" data-sec="${esc(d.id)}" ${uygun ? '' : 'disabled'} aria-label="${esc(ad(d))} seç"></td><td>${esc(ad(d))}</td><td>${esc(d.decision?.servicePeriod || d.item || '')}</td><td class="od-sag">${esc(para((d.amountMinor || 0) / 100))}</td><td data-durum-hucre="${esc(d.id)}"><span class="od-etiket" data-ton="${s.ton === 'ok' ? 'ok' : s.ton === 'tehlike' ? 'danger' : s.ton === 'dikkat' ? 'warn' : 'info'}" title="${esc([s.baslik, s.ayrinti].filter(Boolean).join(' · '))}">${esc(s.kisa)}</span></td></tr>`;
    }).join('') : '<tr><td colspan="5">Kesime hazır tahsilat yok. Önce taslakları “Fatura kesilecek” + “kontrol edildi” olarak kaydedin.</td></tr>';
    dlg.querySelectorAll('[data-sec]').forEach(c => { c.onchange = ozetCiz; });
    $('[data-hepsi]').checked = false;
    ozetCiz();
  };
  $('[data-hepsi]').onchange = e => { dlg.querySelectorAll('[data-sec]:not(:disabled)').forEach(c => { c.checked = e.target.checked; }); ozetCiz(); };
  dlg.querySelectorAll('[name=fkMod]').forEach(r => { r.onchange = () => { mod = r.value; satirlariCiz(); }; });

  try {
    for (let i = 0; i < adaylar.length; i += TOPLU_EN_FAZLA) {
      const r = await cagir({islem: 'durumlar', taslakIdler: adaylar.slice(i, i + TOPLU_EN_FAZLA).map(d => d.id)});
      Object.entries(r?.durumlar || {}).forEach(([id, y]) => { durumlar[id] = {...y, ortam: r.ortam}; });
    }
  } catch (e) { $('[data-hata]').textContent = hataMetni(e); }
  satirlariCiz();

  $('[data-dur]').onclick = () => { dur = true; $('[data-dur]').disabled = true; };
  $('[data-basla]').onclick = async () => {
    const hata = $('[data-hata]'); hata.textContent = '';
    const s = secilenler();
    if (!s.length) { hata.textContent = 'En az bir satır seçin.'; return; }
    if (!$('[name=fkOnay]').checked) { hata.textContent = 'Başlatmadan önce kontrol ettiğinizi işaretleyin.'; return; }
    const tarih = $('[name=fkTarih]').value;
    if (mod === 'kes' && (!tarih || tarih < enErken || tarih > enGec)) { hata.textContent = `Fatura tarihi ${trTarih(enErken)} ile bugün arasında olmalı.`; return; }
    calisiyor = true; dur = false; degisti = true;
    dlg.querySelectorAll('input,[data-basla]').forEach(x => { x.disabled = true; });
    $('[data-dur]').hidden = false; $('[data-dur]').disabled = false;
    const basla = $('[data-basla]'), eskiEtiket = basla.innerHTML;
    basla.innerHTML = '<i class="ft-don"></i>Çalışıyor…'; basla.setAttribute('aria-busy', 'true');
    $('[data-ilerleme]').hidden = false;
    const fiil = mod === 'kes' ? "İşbaşı'nda taslak oluşturuluyor" : "GİB'e gönderiliyor";
    const sonuc = await sirayla({secilenler: s, mod, tarih, durduruldu: () => dur,
      basladi: (id, i) => {
        $('[data-ilerleme-metin]').textContent = `${i + 1} / ${s.length} · ${fiil}: ${ad(s[i])}. Pencereyi kapatmayın.`;
        const hucre = dlg.querySelector(`[data-durum-hucre="${CSS.escape(id)}"]`);
        if (hucre) hucre.innerHTML = '<span class="od-etiket" data-ton="info"><i class="ft-don"></i>İşleniyor…</span>';
      },
      bildir: (id, {yanit, hata: h}) => {
      if (yanit) durumlar[id] = {...durumlar[id], ...yanit};
      const hucre = dlg.querySelector(`[data-durum-hucre="${CSS.escape(id)}"]`);
      if (!hucre) return;
      if (h) hucre.innerHTML = `<span class="od-etiket" data-ton="danger" title="${esc(hataMetni(h))}">Hata</span> <small>${esc(hataMetni(h))}</small>`;
      else { const k = kesimDurumu(yanit); hucre.innerHTML = `<span class="od-etiket" data-ton="${k.ton === 'ok' ? 'ok' : k.ton === 'tehlike' ? 'danger' : k.ton === 'dikkat' ? 'warn' : 'info'}" title="${esc(k.ayrinti)}">${esc(k.kisa)}</span>`; }
    }});
    calisiyor = false; $('[data-dur]').hidden = true; $('[data-ilerleme]').hidden = true;
    basla.innerHTML = eskiEtiket; basla.removeAttribute('aria-busy');
    $('[data-ozet]').className = `fk-not ${sonuc.durdu ? 'dikkat' : sonuc.reddedilen ? 'dikkat' : 'ok'}`;
    $('[data-ozet]').textContent = `${sonuc.islenen} işlendi · ${sonuc.basarili} ${mod === 'kes' ? 'taslak oluştu' : "GİB'e gönderildi (imza sırası dahil)"} · ${sonuc.reddedilen} sorunlu${sonuc.durdu ? ' · işlem durdu (bağlantı sorunu, belirsiz sonuç veya “Durdur”). Sorunlu satırları tek tek açıp durumunu sorgulayın.' : ''}`;
    dlg.querySelectorAll('[name=fkMod],[name=fkTarih],[name=fkOnay],[data-hepsi],[data-basla]').forEach(x => { x.disabled = false; });
    $('[name=fkOnay]').checked = false;
    satirlariCiz();
  };
}

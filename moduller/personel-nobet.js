import { okulGunu, tarihOku } from '../js/personel-puantaj-core.js?v=2';
import {
  DEVIR_NEDENLERI, NOBET_SAATLERI, haftaSonu, nobetDuzenlenebilir, nobetEmail,
  nobetGerceklesen, nobetGunEkle, nobetHaftaBasi, nobetIzinCakisiyor, nobetSaat,
  nobetSorumlu, nobetTarihYaz, sabahKorunur,
} from '../js/personel-nobet-core.mjs?v=1';
import {
  nobetGecmisi, nobetHareketDinle, nobetIzinDinle, nobetKaydet, nobetPersoneller,
  nobetPlanDinle, nobetYonetebilir, oncekiHaftadanNobetAdaylari,
} from '../js/personel-nobet-veri.mjs?v=2';

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const aralik = bolum => NOBET_SAATLERI[bolum].bas + '–' + NOBET_SAATLERI[bolum].son;
const ikon = ad => '<i data-lucide="' + ad + '" aria-hidden="true"></i>';
const haftaninGunleri = bas => Array.from({ length: 7 }, (_, i) => nobetGunEkle(bas, i));

function bosGun(tarih, plan) {
  return plan?.kapali ? 'Okul kapalı' : haftaSonu(tarih) ? 'Hafta sonu' : 'Nöbetçi atanmadı';
}

function saatKarti(plan, bolum, hareketler, goster, isimGoster) {
  const kisi = nobetSorumlu(plan, bolum);
  const sonuc = goster && hareketler ? nobetGerceklesen(plan, bolum, hareketler) : null;
  const aciklama = !kisi ? '<span class="nobet-durum uyari">Atanmadı</span>'
    : sonuc ? '<span class="nobet-durum ' + sonuc.sinif + '">' + (sonuc.saat ? sonuc.saat + ' · ' : '') + sonuc.ad + '</span>'
    : '';
  return '<div class="nobet-saat"><span>' + NOBET_SAATLERI[bolum].ad + '</span><strong>' + aralik(bolum)
    + '</strong>' + (isimGoster && kisi ? '<span>' + esc(kisi.ad) + '</span>' : '') + aciklama + '</div>';
}

let anaTemizle;
export function anaSayfaDurdur() {
  anaTemizle?.();
  anaTemizle = null;
}

export function anaSayfa(kok, api, planaGit) {
  anaSayfaDurdur();
  if (!kok?.isConnected) return;
  const abone = [];
  const oturum = api.state.currentUser;
  const yonetici = nobetYonetebilir(api.state);
  const email = nobetEmail(api.state.personel?.email || oturum?.email);
  const bugun = okulGunu();
  let planlar, hareketler, planHata = false, hareketHata = false;
  let hareketSorgusu = '', hareketDurdur;
  const guncel = () => kok.isConnected && api.state.currentUser === oturum;
  const ciz = () => {
    if (!guncel()) return;
    const plan = planlar?.get(bugun);
    const benim = bolum => nobetSorumlu(plan, bolum)?.email === email;
    const banaAit = benim('sabah') || benim('aksam');
    const siradaki = planlar && [...planlar.values()].sort((a, b) => a.tarih.localeCompare(b.tarih))
      .find(p => p.tarih > bugun && p.gorevli?.email === email);
    const devir = plan?.gorevli && plan.sabah?.email !== plan.gorevli.email;
    const baslik = '<div class="nobet-bas"><div class="nobet-baslik">' + ikon('calendar-clock')
      + '<h3>Bugünün nöbetçisi</h3></div>' + (yonetici ? '<button type="button" class="nobet-buton" data-plan>Nöbet planı</button>' : '') + '</div>';
    let govde = '<p role="status">Nöbet planı yükleniyor…</p>';
    if (planHata) govde = '<p role="alert">Nöbet planı yüklenemedi. <button type="button" class="nobet-buton" data-yenile>Yeniden dene</button></p>';
    else if (planlar) {
      govde = plan?.gorevli
        ? '<p class="nobet-kisi">' + esc(plan.gorevli.ad) + (banaAit ? '<span class="nobet-durum uygun">Nöbetin var</span>' : '') + '</p>'
          + '<div class="nobet-saatler">' + ['sabah', 'aksam'].map(b => saatKarti(plan, b, hareketler, yonetici || benim(b), devir)).join('') + '</div>'
        : '<p class="nobet-kisi">' + bosGun(bugun, plan) + '</p>';
      if (!yonetici && siradaki) govde += '<p class="nobet-not">Sıradaki nöbetin <strong>' + nobetTarihYaz(siradaki.tarih) + '</strong></p>';
      if (hareketHata) govde += '<p class="nobet-not" role="alert">Puantaj hareketleri yüklenemedi.</p>';
    }
    kok.innerHTML = baslik + govde;
    kok.querySelector('[data-plan]')?.addEventListener('click', () => planaGit?.(bugun));
    kok.querySelector('[data-yenile]')?.addEventListener('click', () => anaSayfa(kok, api, planaGit));
    api.lucide?.();
  };
  abone.push(nobetPlanDinle(api, bugun, nobetGunEkle(bugun, yonetici ? 0 : 42), (sonuc, sunucu) => {
    if (!guncel() || !sunucu) return;
    planlar = sonuc;
    const plan = sonuc.get(bugun);
    const izlenecek = plan?.gorevli && (yonetici || ['sabah', 'aksam'].some(b => nobetSorumlu(plan, b)?.email === email));
    const sorgu = izlenecek ? (yonetici ? 'tum' : email) : '';
    if (sorgu !== hareketSorgusu) {
      hareketDurdur?.();
      hareketDurdur = null;
      hareketler = undefined;
      hareketHata = false;
      hareketSorgusu = sorgu;
      if (sorgu) hareketDurdur = nobetHareketDinle(api, bugun, bugun, yonetici ? '' : email,
        (kayitlar, hazir) => { if (hazir) { hareketler = kayitlar; ciz(); } },
        () => { hareketHata = true; hareketler = undefined; ciz(); });
    }
    ciz();
  }, () => { planHata = true; ciz(); }));
  const zamanlayici = setInterval(() => {
    if (!guncel()) return;
    if (okulGunu() !== bugun) anaSayfa(kok, api, planaGit);
    else ciz();
  }, 60000);
  anaTemizle = () => {
    clearInterval(zamanlayici);
    hareketDurdur?.();
    abone.forEach(durdur => durdur());
  };
  ciz();
}

let panelTemizle;
export function panelDurdur() {
  panelTemizle?.();
  panelTemizle = null;
}

export function panelRender(kok, api, { tarih, puantajaGit } = {}) {
  panelDurdur();
  if (!kok || !nobetYonetebilir(api.state)) return;
  const oturum = api.state.currentUser;
  const gecerli = () => kok.isConnected && api.state.currentUser === oturum;
  let abone = [], bas = nobetHaftaBasi(tarih || okulGunu());
  let planlar, hareketler, izinler, gecenHafta, hatalar = new Set();
  let nesil = 0, kapandi = false, kopyalaniyor = false;
  let dialog;
  kok.innerHTML = '<section class="nobet-panel" aria-label="Haftalık nöbet planı">'
    + '<header class="nobet-ust"><div><div class="nobet-baslik">' + ikon('calendar-clock') + '<h2>Nöbet planı</h2></div>'
    + '<p>Okulun sabah açılışı ve akşam kapanışı için günlük görevli.</p></div>' + (puantajaGit ? '<button type="button" class="nobet-buton" data-puantaj>Aylık puantaj</button>' : '') + '</header>'
    + '<div class="nobet-arac"><div class="nobet-hafta"><button type="button" class="nobet-buton" aria-label="Önceki hafta" data-kaydir="-7">‹</button>'
    + '<button type="button" class="nobet-buton" aria-label="Sonraki hafta" data-kaydir="7">›</button><strong data-aralik></strong><button type="button" class="nobet-buton" data-bugun>Bu hafta</button></div>'
    + '<button type="button" class="nobet-buton" data-kopyala disabled>Önceki haftadan doldur</button></div>'
    + '<p class="nobet-bildirim" role="status" data-mesaj></p><div data-hafta></div></section>';
  const ara = k => kok.querySelector(k);
  const haftaKoku = ara('[data-hafta]');
  const mesaj = m => { ara('[data-mesaj]').textContent = m; };
  const temizle = () => { abone.forEach(durdur => durdur()); abone = []; };
  const yaz = () => {
    if (!gecerli() || kapandi) return;
    const bugun = okulGunu();
    const gunler = haftaninGunleri(bas);
    ara('[data-aralik]').textContent = nobetTarihYaz(bas) + ' – ' + nobetTarihYaz(gunler[6]);
    const adaylar = planlar && gecenHafta ? oncekiHaftadanNobetAdaylari(bas, gecenHafta, planlar, bugun).filter(a => nobetDuzenlenebilir(a.tarih)) : [];
    ara('[data-kopyala]').disabled = kopyalaniyor || !adaylar.length;
    if (!planlar) {
      haftaKoku.innerHTML = hatalar.has('plan')
        ? '<p role="alert">Nöbet planı yüklenemedi. <button class="nobet-buton" type="button" data-tekrar>Yeniden dene</button></p>'
        : '<p role="status">Haftalık plan yükleniyor…</p>';
      return;
    }
    const gereken = gunler.filter(gun => planlar.get(gun)?.gorevli || (!haftaSonu(gun) && !planlar.get(gun)?.kapali)).length;
    const atanan = [...planlar.values()].filter(p => p.gorevli).length;
    const uyari = [...hatalar].filter(h => h !== 'plan').map(h => ({
      hareket: 'Puantaj hareketleri yüklenemedi.', izin: 'İzin durumu yüklenemedi.',
      onceki: 'Önceki hafta yüklenemedi.',
    })[h]).join(' ');
    haftaKoku.innerHTML = '<p class="nobet-hafta-durum">' + atanan + ' / ' + gereken + ' nöbet günü planlandı'
      + (uyari ? ' <span role="alert">' + uyari + '</span>' : '') + '</p><div class="nobet-gunler">'
      + gunler.map(gun => {
        const plan = planlar.get(gun);
        const tekKisi = plan?.sabah?.email === plan?.gorevli?.email;
        const cakisiyor = izinler && ['sabah', 'aksam'].some(bolum => {
          const kisi = nobetSorumlu(plan, bolum);
          return kisi && izinler.some(izin => nobetEmail(izin.personelEmail) === kisi.email && nobetIzinCakisiyor(izin, gun, [bolum]));
        });
        return '<article class="nobet-gun' + (gun === bugun ? ' bugun' : '') + '"><div class="nobet-gun-kim"><strong>'
          + nobetTarihYaz(gun) + '</strong><span>' + (plan?.gorevli ? esc(plan.gorevli.ad) : bosGun(gun, plan)) + '</span>'
          + (cakisiyor ? '<span class="nobet-durum uyari">Onaylı izin çakışıyor</span>' : '') + '</div>'
          + '<div class="nobet-saatler">' + ['sabah', 'aksam'].map(b => plan?.gorevli
            ? saatKarti(plan, b, hareketler, gun <= bugun, !tekKisi)
            : '<div class="nobet-saat"><span>' + NOBET_SAATLERI[b].ad + '</span><strong>' + aralik(b) + '</strong></div>').join('') + '</div>'
          + '<div class="nobet-gun-islem">' + (nobetDuzenlenebilir(gun)
            ? '<button type="button" class="nobet-buton' + (plan?.gorevli ? '' : ' birincil') + '" data-duzenle="' + gun + '">'
              + (plan?.gorevli ? 'Nöbeti devret' : 'Nöbet ata') + '</button>' : '')
          + (plan ? '<button type="button" class="nobet-buton sade" data-gecmis="' + gun + '">Geçmiş</button>' : '') + '</div></article>';
      }).join('') + '</div>';
  };
  function haftayiAc(gun) {
    temizle();
    const token = ++nesil;
    const guncel = () => !kapandi && token === nesil && gecerli();
    bas = nobetHaftaBasi(gun);
    planlar = hareketler = izinler = gecenHafta = undefined;
    hatalar = new Set();
    const son = nobetGunEkle(bas, 6);
    const al = fn => (sonuc, sunucu) => { if (guncel() && sunucu) { fn(sonuc); yaz(); } };
    const hata = alan => () => { if (guncel()) { hatalar.add(alan); yaz(); } };
    abone.push(nobetPlanDinle(api, bas, son, al(v => { planlar = v; }), hata('plan')));
    abone.push(nobetPlanDinle(api, nobetGunEkle(bas, -7), nobetGunEkle(bas, -1), al(v => { gecenHafta = v; }), hata('onceki')));
    if (bas <= okulGunu()) abone.push(nobetHareketDinle(api, bas, son, '', al(v => { hareketler = v; }), hata('hareket')));
    abone.push(nobetIzinDinle(api, al(v => { izinler = v; }), hata('izin')));
    yaz();
  }
  function modal(baslik, icerik, tetikleyici) {
    dialog?.close();
    const d = document.createElement('dialog');
    d.className = 'nobet-dialog';
    d.setAttribute('aria-label', baslik);
    d.innerHTML = '<header><h3>' + esc(baslik) + '</h3><button class="nobet-buton sade" type="button" data-kapat aria-label="Kapat">×</button></header>' + icerik;
    d.querySelector('[data-kapat]').onclick = () => d.close();
    d.addEventListener('close', () => {
      d.remove();
      if (!gecerli() || kapandi) return;
      const { duzenle, gecmis } = tetikleyici.dataset;
      const guncel = duzenle ? ara('[data-duzenle="' + duzenle + '"]')
        : gecmis ? ara('[data-gecmis="' + gecmis + '"]') : ara('[data-kopyala]');
      guncel?.focus();
    }, { once: true });
    document.body.appendChild(d);
    dialog = d;
    d.showModal();
    return d;
  }
  async function duzenle(tarih, tetikleyici) {
    const mevcut = planlar.get(tarih);
    const bilgi = mevcut?.gorevli ? 'Mevcut nöbetçi ' + mevcut.gorevli.ad + '.' : '';
    const sabahKapandi = sabahKorunur(tarih);
    const d = modal(mevcut?.gorevli ? 'Nöbeti devret' : 'Nöbet ata',
      '<p><strong>' + nobetTarihYaz(tarih) + '</strong></p><p>' + esc(bilgi) + '</p>'
      + (sabahKapandi ? '<p>Sabah planı kayıtta kalır. Seçilen personel akşam çıkışını üstlenir.</p>' : '')
      + '<form><label>Görevli personel<select name="kisi" required disabled><option value="">Personel yükleniyor…</option></select></label>'
      + (mevcut?.gorevli ? '<label data-neden>Devir nedeni<select name="neden" required><option value="">Neden seçin</option>'
        + Object.entries(DEVIR_NEDENLERI).map(([k, v]) => '<option value="' + k + '">' + v + '</option>').join('') + '</select></label>' : '')
      + '<p role="alert" data-hata></p><footer><button class="nobet-buton" type="button" data-vazgec>Vazgeç</button>'
      + '<button type="submit" class="nobet-buton birincil" disabled>Kaydet</button></footer></form>', tetikleyici);
    const form = d.querySelector('form'), kisi = form.elements.kisi, kaydet = form.querySelector('[type=submit]');
    const hataAlani = form.querySelector('[data-hata]');
    d.querySelector('[data-vazgec]').onclick = () => d.close();
    try {
      const personeller = await nobetPersoneller(api);
      if (!d.open || !gecerli()) return;
      kisi.innerHTML = '<option value="">Personel seçin</option>' + personeller.filter(p => p.email !== mevcut?.gorevli?.email)
        .map(p => '<option value="' + esc(p.email) + '">' + esc(p.ad) + '</option>').join('')
        + (!sabahKapandi && !mevcut?.kapali ? '<option value="_kapali">Okul kapalı</option>' : '');
      kisi.disabled = kaydet.disabled = false;
      kisi.focus();
    } catch {
      if (d.open) hataAlani.textContent = 'Personel listesi yüklenemedi. İşlemi yeniden açın.';
    }
    kisi.onchange = () => {
      if (!form.elements.neden) return;
      form.elements.neden.required = kisi.value !== '_kapali';
      form.elements.neden.closest('label').hidden = kisi.value === '_kapali';
    };
    form.onsubmit = async e => {
      e.preventDefault();
      if (kaydet.disabled) return;
      kaydet.disabled = true;
      hataAlani.textContent = '';
      try {
        await nobetKaydet(api, {
          tarih, surum: mevcut?.surum ?? 0, email: kisi.value,
          kapali: kisi.value === '_kapali', neden: form.elements.neden?.value,
        });
        d.close();
        if (gecerli() && !kapandi) mesaj(mevcut?.gorevli && kisi.value !== '_kapali' ? 'Nöbet devredildi.' : 'Nöbet planı güncellendi.');
      } catch (hata) {
        if (d.open) hataAlani.textContent = hata.code ? 'Plan kaydedilemedi. Bağlantıyı ve yönetim erişimini kontrol edin.' : hata.message;
      } finally { kaydet.disabled = false; }
    };
  }
  async function gecmis(tarih, tetikleyici) {
    const d = modal('Nöbet geçmişi', '<p>' + nobetTarihYaz(tarih) + '</p><div role="status" data-iz>Yükleniyor…</div>', tetikleyici);
    const el = d.querySelector('[data-iz]');
    try {
      const liste = await nobetGecmisi(api, tarih);
      if (!d.open || !gecerli()) return;
      const zamanYaz = ts => {
        const tarih = tarihOku(ts);
        return tarih ? nobetTarihYaz(okulGunu(tarih)) + ' ' + nobetSaat(tarih) : '';
      };
      el.innerHTML = liste.length ? '<ol class="nobet-gecmis">' + liste.map(iz => '<li><strong>'
        + (iz.tur === 'devir' ? esc(iz.onceki?.ad) + ' → ' + esc(iz.yeni?.ad)
          : iz.tur === 'kapatma' ? 'Okul kapalı işaretlendi' : esc(iz.yeni?.ad) + ' atandı') + '</strong><span>'
        + [DEVIR_NEDENLERI[iz.neden], zamanYaz(iz.zaman), iz.yapan].filter(Boolean).map(esc).join(' · ') + '</span></li>').join('') + '</ol>'
        : '<p>Bu gün için işlem geçmişi bulunamadı.</p>';
    } catch { if (d.open) el.textContent = 'İşlem geçmişi yüklenemedi.'; }
  }
  function kopyala(tetikleyici) {
    const adaylar = oncekiHaftadanNobetAdaylari(bas, gecenHafta, planlar).filter(a => nobetDuzenlenebilir(a.tarih));
    if (!adaylar.length || kopyalaniyor) return;
    const d = modal('Haftalık nöbeti doldur', '<p>Önceki haftadan <strong>' + adaylar.length
      + ' boş güne</strong> nöbetçi aktarılacak.</p><footer><button type="button" class="nobet-buton birincil" data-onay>Boş günleri doldur</button></footer>', tetikleyici);
    d.querySelector('[data-onay]').onclick = async () => {
      d.close();
      kopyalaniyor = true;
      mesaj('Boş günler dolduruluyor…');
      yaz();
      const sonuclar = await Promise.allSettled(adaylar.map(a => nobetKaydet(api, { ...a, surum: 0 })));
      kopyalaniyor = false;
      if (!gecerli() || kapandi) return;
      const hatali = sonuclar.flatMap((sonuc, i) => sonuc.status === 'rejected'
        ? [nobetTarihYaz(adaylar[i].tarih) + ' (' + (sonuc.reason.code ? 'kayıt doğrulanamadı' : sonuc.reason.message) + ')'] : []);
      mesaj((adaylar.length - hatali.length) + ' gün dolduruldu.' + (hatali.length ? ' İşlenemeyen günler: ' + hatali.join(', ') : ''));
      yaz();
    };
  }
  const tikla = e => {
    const b = e.target.closest('button');
    if (!b || !kok.contains(b)) return;
    if (b.dataset.kaydir) { mesaj(''); haftayiAc(nobetGunEkle(bas, Number(b.dataset.kaydir))); }
    else if ('bugun' in b.dataset) { mesaj(''); haftayiAc(okulGunu()); }
    else if ('tekrar' in b.dataset) haftayiAc(bas);
    else if (b.dataset.duzenle) duzenle(b.dataset.duzenle, b);
    else if (b.dataset.gecmis) gecmis(b.dataset.gecmis, b);
    else if ('kopyala' in b.dataset) kopyala(b);
    else if ('puantaj' in b.dataset) puantajaGit?.(nobetGunEkle(bas, 3).slice(0, 7));
  };
  kok.addEventListener('click', tikla);
  const zamanlayici = setInterval(yaz, 60000);
  panelTemizle = () => {
    kapandi = true;
    temizle();
    dialog?.close();
    clearInterval(zamanlayici);
    kok.removeEventListener('click', tikla);
  };
  haftayiAc(bas);
  api.lucide?.();
}

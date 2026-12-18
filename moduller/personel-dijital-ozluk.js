import {
  KLASORLER, DOSYA_UZANTILARI, arsivAcik, belgeDeposu, bitisDurumu, bordroEslesmeGecerli,
  bordroSayfalari, dosyaMetasi, dosyaTuru, hazirlaDosya, yonetebilir,
  evrakListesi, gerekliEvrakDurumu, onerilenBitis, gunKodu
} from '../js/personel-ozluk-belge-veri.mjs?v=3';

export { yonetebilir };

const esc = str => String(str ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const ik = ad => '<i data-lucide="' + ad + '" aria-hidden="true"></i>';
const secenek = (deger, ad, secili) => '<option value="' + esc(deger) + '"' + (deger === secili ? ' selected' : '') + '>' + esc(ad) + '</option>';
const aktifMi = p => p.aktif !== false && !['arsiv', 'pasif', 'ayrildi'].includes(p.durum);
const kisiAnahtari = p => p.id || p.email;
const kisiAdi = p => p.adSoyad || [p.ad, p.soyad].filter(Boolean).join(' ') || p.email;
const klasorSecenekleri = secili => Object.entries(KLASORLER).map(([k, ad]) => secenek(k, ad, secili)).join('');
const boyutYaz = n => n < 1048576 ? new Intl.NumberFormat('tr', { maximumFractionDigits: 1 }).format(n / 1024) + ' KB'
  : new Intl.NumberFormat('tr', { maximumFractionDigits: 1 }).format(n / 1048576) + ' MB';
const tarihYaz = str => str ? str.split('-').reverse().join('.') : '';
const guncelYaz = t => t?.toDate ? t.toDate().toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul' }) : '';
const KLASOR_IKON = { ise_alim: 'folder-open', sozlesme: 'file-signature', egitim: 'graduation-cap',
  gorevlendirme: 'clipboard-list', bordro: 'wallet', imzali_bordro: 'stamp', saglik: 'heart-pulse', diger: 'folder' };

function stiller() {
  if (document.getElementById('ozluk-belge-stili')) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.id = 'ozluk-belge-stili';
  link.href = new URL('../stil/personel-dijital-ozluk.css?v=3', import.meta.url);
  document.head.appendChild(link);
}

function dosyaSun({ dosya, ad }, indirme, sekme) {
  const url = URL.createObjectURL(dosya);
  if (sekme && !sekme.closed) {
    sekme.location.replace(url);
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return;
  }
  const a = document.createElement('a');
  a.href = url;
  a.rel = 'noopener noreferrer';
  if (indirme) a.download = ad;
  else a.target = '_blank';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

let evrakTanimlari = evrakListesi(null);
const evrakAdi = id => evrakTanimlari.find(e => e.id === id)?.ad || '';
function alanlar(meta = {}) {
  return `
    <div class="dob-form-grid">
      <label>Klasör<select name="klasor">${klasorSecenekleri(meta.klasor)}</select></label>
      <label>Gerekli evrak<select name="evrak">${secenek('', '— Değil —', meta.evrak || '')}${evrakTanimlari.map(e => secenek(e.id, e.ad, meta.evrak || '')).join('')}</select></label>
      <label data-dob-donem>Bordro dönemi<input type="month" name="donem" value="${esc(meta.donem)}"></label>
      <label>Geçerlilik bitişi<input type="date" name="bitis" value="${esc(meta.bitis)}"></label>
      <label class="dob-check"><input type="checkbox" name="personeleAcik" ${meta.personeleAcik ? 'checked' : ''} ${meta.arsiv ? 'disabled' : ''}> Personel kendi hesabında görebilir</label>
    </div>`;
}

function ayarOku(form) {
  const veri = new FormData(form);
  return { klasor: veri.get('klasor'), donem: veri.get('donem'), bitis: veri.get('bitis'),
    personeleAcik: veri.has('personeleAcik'), ad: veri.get('ad'), evrak: veri.get('evrak') || '' };
}

function alanBagla(form) {
  const donem = form.elements.donem;
  const yenile = () => {
    donem.required = ['bordro', 'imzali_bordro'].includes(form.elements.klasor.value);
    donem.disabled = !donem.required;
    form.querySelector('[data-dob-donem]').hidden = !donem.required;
  };
  form.elements.klasor.addEventListener('change', yenile);
  yenile();
}

function gecerlilikRozeti(kayit) {
  const durum = bitisDurumu(kayit.bitis);
  if (durum === 'gecmis') return '<span class="dob-tag dob-danger">Süresi doldu</span>';
  if (durum === 'yaklasan') return '<span class="dob-tag dob-warn">Süresi yaklaşıyor</span>';
  return '';
}

function satirHtml(kayit, yonetim) {
  const tur = dosyaTuru(kayit.uzanti);
  const bilgiler = [KLASORLER[kayit.klasor], tur, boyutYaz(kayit.boyut), guncelYaz(kayit.guncelleme),
    kayit.donem ? 'Dönem ' + kayit.donem.split('-').reverse().join('/') : '',
    kayit.bitis ? 'Bitiş ' + tarihYaz(kayit.bitis) : ''].filter(Boolean);
  return `<article class="dob-file">
    <span class="dob-file-icon">${ik(tur === 'Görsel' ? 'image' : 'file-text')}</span>
    <div class="dob-file-info">
      <strong>${esc(kayit.ad)}</strong><div class="dob-meta">${bilgiler.map(esc).join(' · ')}</div>
      <div class="dob-tags">${kayit.evrak ? '<span class="dob-tag">' + esc(evrakAdi(kayit.evrak) || 'Gerekli evrak') + '</span>' : ''}${kayit.onay === 'bekliyor'
        ? '<span class="dob-tag dob-warn">' + (yonetim ? 'Onayınızı bekliyor' : 'Okul kontrol ediyor') + '</span>'
        : kayit.onay === 'reddedildi' ? '<span class="dob-tag dob-danger">Kabul edilmedi</span>' : ''}${gecerlilikRozeti(kayit)}${yonetim
        ? '<span class="dob-tag">' + (kayit.arsiv ? 'Arşivde' : kayit.personeleAcik ? 'Personelle paylaşıldı' : 'Yönetim') + '</span>' : ''}</div>
    </div>
    <div class="dob-actions">
      ${['PDF', 'Görsel'].includes(tur) ? '<button type="button" data-dob-action="bak">Önizle</button>' : ''}
      <button type="button" data-dob-action="indir">İndir</button>
      ${yonetim && kayit.onay === 'bekliyor' ? '<button type="button" class="dob-primary" data-dob-action="onayla">Onayla</button><button type="button" data-dob-action="reddet">Kabul etme</button>' : ''}
      ${yonetim ? '<button type="button" data-dob-action="duzenle">Düzenle</button>' : ''}
    </div>
    <div class="dob-inline" data-dob-editor hidden></div>
  </article>`;
}

function hataMetni(hata) {
  if (hata?.code === 'permission-denied') return 'Bu belgeye erişim yetkiniz bulunmuyor.';
  if (hata?.code) return 'İşlem tamamlanamadı. Bağlantıyı kontrol edip tekrar deneyin.';
  return hata?.message || 'İşlem tamamlanamadı.';
}

export async function panelRender(hedef, api, { email, personeller = [], yonetim = false, canli = () => true, baslik = '', aktif = true, evrakYukleme = false } = {}) {
  if (!hedef) return;
  stiller();
  const uid = api.auth.currentUser?.uid;
  const bagli = () => hedef.isConnected && canli() && !!uid && api.auth.currentUser?.uid === uid;
  if (!bagli() || (yonetim && !yonetebilir(api))) return;
  hedef.classList.add('dob');
  hedef.innerHTML = '<p class="dob-state" role="status">Belge arşivi yükleniyor…</p>';
  try {
    if (!await arsivAcik(api)) {
      if (bagli()) hedef.querySelector('.dob-state').textContent = 'Belge arşivi henüz etkinleştirilmedi.';
      return;
    }
  } catch (hata) {
    if (bagli()) hedef.querySelector('.dob-state').textContent = hata?.code === 'permission-denied'
      ? 'Belge arşivi bu hesap için açık değil.' : hataMetni(hata);
    return;
  }
  if (!bagli()) return;
  try {
    const ayar = await api.fb.getDoc(api.fb.doc(api.db, 'ayarlar', 'personelGerekliEvrak'));
    evrakTanimlari = evrakListesi(ayar.exists() ? ayar.data() : null);
  } catch { evrakTanimlari = evrakListesi(null); }
  if (!bagli()) return;
  const evrakGoster = yonetim || evrakYukleme;
  const depo = belgeDeposu(api, email, yonetim);
  let belgeler = [];
  let klasor = '';
  let gorunum = 'liste';
  let listeSurumu = 0;

  hedef.innerHTML = `
    <div class="dob-head">
      <div><h3>${esc(baslik || (yonetim ? 'Özlük Dosyaları' : 'Belgelerim'))}</h3><p data-dob-ozet></p></div>
      ${yonetim ? '<div class="dob-actions"><button type="button" class="dob-primary" data-dob-yukle>' + ik('upload') +
        ' Belge ekle</button>' + (personeller.length ? '<button type="button" data-dob-toplu>Toplu bordro</button>' : '') + '</div>' : ''}
    </div>
    <p class="dob-status" role="status" data-dob-mesaj></p>
    <div class="dob-inline" data-dob-form hidden></div>
    ${evrakGoster ? '<section class="dob-evrak" data-dob-evrak aria-label="Gerekli evraklar"></section>' : ''}
    ${evrakGoster && !yonetim ? '<h4 class="dob-alt-baslik">Okulun eklediği ve paylaştığı belgeler</h4>' : ''}
    <div class="dob-folders" aria-label="Belge klasörleri" data-dob-klasorler></div>
    <div class="dob-tools">
      <label>Belge ara<input type="search" placeholder="Dosya adı veya dönem" data-dob-ara></label>
      <label>Dosya türü<select data-dob-tur><option value="">Tümü</option><option>PDF</option><option>Word</option><option>Excel</option><option>Görsel</option></select></label>
      ${yonetim ? '<label>Durum<select data-dob-durum><option value="aktif">Aktif belgeler</option><option value="bitis">Geçerlilik kontrolü</option><option value="arsiv">Arşiv</option></select></label>' : ''}
      <button type="button" data-dob-gorunum aria-pressed="false">Kart görünümü</button>
      <button type="button" data-dob-yenile>${ik('refresh-cw')} Yenile</button>
    </div>
    <div data-dob-liste class="dob-files"></div>`;
  const q = s => hedef.querySelector(s);
  const liste = q('[data-dob-liste]');
  const formKutusu = q('[data-dob-form]');
  const mesaj = (metin, hata = false) => {
    if (!bagli()) return;
    const el = q('[data-dob-mesaj]');
    el.textContent = metin;
    el.classList.toggle('dob-error', hata);
  };

  function evrakCiz() {
    const kok = q('[data-dob-evrak]');
    if (!kok) return;
    const d = gerekliEvrakDurumu(evrakTanimlari, belgeler);
    const DURUM = { eksik: ['Eksik', 'dob-danger'], bekliyor: [yonetim ? 'Personel yükledi · onayınızı bekliyor' : 'Yüklendi · okul kontrol ediyor', 'dob-warn'], reddedildi: ['Kabul edilmedi · yenisini yükleyin', 'dob-danger'],
      onaylandi: ['Onaylandı', 'dob-ok'], yaklasan: ['Süresi doluyor', 'dob-warn'], gecmis: ['Süresi doldu', 'dob-danger'] };
    const uyarilar = d.uyarilar.map(u => `<div class="dob-uyari">
        <strong>${esc(u.ad)} ${u.durum === 'gecmis' ? 'süresi doldu' : 'süresi doluyor'}</strong>
        <span>${u.durum === 'gecmis' ? 'Bitiş tarihi geçti: ' : 'Bitiş: '}${esc(tarihYaz(u.belge.bitis))}${u.yenilemeAy ? ' · ' + (u.yenilemeAy === 12 ? 'yılda bir' : u.yenilemeAy + ' ayda bir') + ' yenilenir' : ''}</span>
        ${!yonetim ? `<div class="dob-actions"><button type="button" class="dob-primary" data-dob-evrak-yukle="${u.id}">Yenisini yükle</button></div>` : ''}
        ${u.nasil && !yonetim ? `<details><summary>e-Devlet'ten nasıl alınır?</summary><p>${esc(u.nasil)}</p></details>` : ''}
      </div>`).join('');
    kok.innerHTML = `${uyarilar}
      <div class="dob-evrak-bas"><h4>Gerekli evraklar</h4><span>${d.tamam} / ${d.toplam} tamam</span></div>
      <div class="dob-evrak-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${d.toplam}" aria-valuenow="${d.tamam}" aria-label="Gerekli evraklar"><i style="width:${d.toplam ? Math.round(d.tamam / d.toplam * 100) : 0}%"></i></div>
      <ul class="dob-evrak-liste">${d.satirlar.map(e => {
        const [metin, sinif] = !e.zorunlu && e.durum === 'eksik' ? ['Yüklenmedi', ''] : DURUM[e.durum];
        const alt = e.durum === 'onaylandi' && e.belge?.bitis ? metin + ' · bitiş ' + tarihYaz(e.belge.bitis) : metin;
        const yukle = !yonetim && ['eksik', 'reddedildi', 'gecmis', 'yaklasan'].includes(e.durum) && !e.bekleyen;
        return `<li><div><strong>${esc(e.ad)}${e.zorunlu ? '' : ' <small>(varsa)</small>'}</strong><span class="dob-tag ${sinif}">${esc(alt)}</span></div>
          <div class="dob-actions">${yukle ? `<button type="button" data-dob-evrak-yukle="${e.id}">${e.durum === 'eksik' ? 'Yükle' : 'Yenisini yükle'}</button>` : ''}${e.belge ? `<button type="button" data-dob-evrak-gor="${esc(e.belge.id)}">Gör</button>` : ''}${yonetim && e.bekleyen ? `<button type="button" class="dob-primary" data-dob-evrak-onay="${esc(e.bekleyen.id)}">Onayla</button><button type="button" data-dob-evrak-red="${esc(e.bekleyen.id)}">Kabul etme</button>` : ''}</div>
          ${yonetim && e.bekleyen ? '<div class="dob-inline" data-dob-editor hidden style="flex-basis:100%"></div>' : ''}</li>`;
      }).join('')}</ul>
      ${!yonetim ? '<p class="dob-help">Yüklediğiniz belge okul onaylayınca özlük dosyanıza işlenir. PDF, JPG veya PNG · en fazla 4 MB.</p>' : ''}
      <input type="file" accept=".pdf,.jpg,.jpeg,.png" hidden data-dob-evrak-dosya>`;
    kok.querySelectorAll('[data-dob-evrak-gor]').forEach(b => b.onclick = () => {
      const kayit = belgeler.find(x => x.id === b.dataset.dobEvrakGor);
      if (!kayit) return;
      b.dataset.dobAction = ['PDF', 'Görsel'].includes(dosyaTuru(kayit.uzanti)) ? 'bak' : 'indir';
      belgeIslemi(b, null, kayit);
    });
    kok.querySelectorAll('[data-dob-evrak-onay],[data-dob-evrak-red]').forEach(b => b.onclick = () => {
      const kayit = belgeler.find(x => x.id === (b.dataset.dobEvrakOnay || b.dataset.dobEvrakRed));
      if (!kayit) return;
      b.dataset.dobAction = b.dataset.dobEvrakOnay ? 'onayla' : 'reddet';
      belgeIslemi(b, b.closest('li'), kayit);
    });
    const girdi = kok.querySelector('[data-dob-evrak-dosya]');
    kok.querySelectorAll('[data-dob-evrak-yukle]').forEach(b => b.onclick = () => { girdi.dataset.evrak = b.dataset.dobEvrakYukle; girdi.value = ''; girdi.click(); });
    girdi.onchange = async () => {
      const dosya = girdi.files[0];
      const evrak = evrakTanimlari.find(e => e.id === girdi.dataset.evrak);
      if (!dosya || !evrak) return;
      kok.querySelectorAll('button').forEach(x => x.disabled = true);
      mesaj(evrak.ad + ' yükleniyor…');
      try {
        const hazir = await hazirlaDosya(dosya, { ad: evrak.ad + ' · ' + dosya.name, klasor: evrak.klasor, evrak: evrak.id,
          onay: 'bekliyor', yukleyen: 'personel', personeleAcik: true });
        if (!bagli()) return;
        const yeni = await depo.ekle(hazir);
        await yenile({ basariliMesaj: yeni ? evrak.ad + ' okula iletildi; onaylanınca özlük dosyanıza işlenir.' : 'Bu dosya zaten yüklenmiş.' });
      } catch (hata) {
        mesaj(hataMetni(hata), true);
        kok.querySelectorAll('button').forEach(x => x.disabled = false);
      }
    };
  }

  function goster() {
    if (!bagli()) return;
    evrakCiz();
    const durum = q('[data-dob-durum]')?.value;
    const adaylar = belgeler.filter(k => durum === 'arsiv' ? k.arsiv : !k.arsiv && (durum !== 'bitis' || bitisDurumu(k.bitis)));
    const arama = q('[data-dob-ara]').value.trim().toLocaleLowerCase('tr');
    const tur = q('[data-dob-tur]').value;
    const gorunen = adaylar.filter(k => (!klasor || k.klasor === klasor) &&
      (!tur || dosyaTuru(k.uzanti) === tur) &&
      (!arama || [k.ad, KLASORLER[k.klasor], k.donem].join(' ').toLocaleLowerCase('tr').includes(arama)));
    const gecerlilik = belgeler.filter(k => !k.arsiv && bitisDurumu(k.bitis)).length;
    q('[data-dob-ozet]').textContent = [
      `${adaylar.length} belge`,
      yonetim && !aktif ? 'Ayrılmış veya pasif personel' : '',
      yonetim && gecerlilik ? `${gecerlilik} belge geçerlilik kontrolü bekliyor` : ''
    ].filter(Boolean).join(' · ');
    const klasorler = Object.entries(KLASORLER).filter(([k]) => yonetim || adaylar.some(b => b.klasor === k));
    q('[data-dob-klasorler]').innerHTML = adaylar.length || yonetim ? [['', 'Tüm belgeler'], ...klasorler].map(([k, ad]) => {
      const sayi = k ? adaylar.filter(b => b.klasor === k).length : adaylar.length;
      return `<button type="button" data-dob-klasor="${k}" aria-pressed="${klasor === k}">
        ${ik(KLASOR_IKON[k] || 'folders')}<span>${ad}</span><small>${sayi}</small></button>`;
    }).join('') : '';
    q('[data-dob-klasorler]').querySelectorAll('button').forEach(b => b.onclick = () => {
      klasor = b.dataset.dobKlasor;
      goster();
      q('[data-dob-klasor="' + klasor + '"]')?.focus();
    });
    liste.classList.toggle('dob-grid', gorunum === 'kart');
    liste.innerHTML = gorunen.length ? gorunen.map(k => satirHtml(k, yonetim)).join('') :
      '<p class="dob-state">' + (adaylar.length ? 'Filtrelere uyan belge bulunamadı.' :
        yonetim ? 'Bu görünümde belge bulunmuyor.' : 'Sizinle paylaşılan belge bulunmuyor.') + '</p>';
    [...liste.children].forEach((satir, i) => {
      if (!gorunen[i]) return;
      satir.querySelectorAll('[data-dob-action]').forEach(b => b.onclick = () => belgeIslemi(b, satir, gorunen[i]));
    });
    api.lucide?.();
  }

  async function yenile({ basariliMesaj = '' } = {}) {
    const surum = ++listeSurumu;
    mesaj('Belgeler yükleniyor…');
    try {
      const kayitlar = await depo.listele();
      if (!bagli() || surum !== listeSurumu) return;
      belgeler = kayitlar;
      goster();
      mesaj(basariliMesaj);
    } catch (hata) {
      if (!bagli() || surum !== listeSurumu) return;
      belgeler = [];
      liste.replaceChildren();
      q('[data-dob-klasorler]').replaceChildren();
      q('[data-dob-ozet]').textContent = '';
      mesaj(hataMetni(hata), true);
    }
  }

  async function belgeIslemi(b, satir, kayit) {
    const islem = b.dataset.dobAction;
    if (islem === 'duzenle') return duzenle(satir.querySelector('[data-dob-editor]'), kayit);
    if (islem === 'onayla') return onayFormu(satir.querySelector('[data-dob-editor]'), kayit);
    if (islem === 'reddet') {
      b.disabled = true;
      try { await depo.guncelle(kayit, { onay: 'reddedildi' }, 'duzenle'); await yenile({ basariliMesaj: 'Belge kabul edilmedi; personel yenisini yükleyebilir.' }); }
      catch (hata) { mesaj(hataMetni(hata), true); b.disabled = false; }
      return;
    }
    b.disabled = true;
    const sekme = islem === 'bak' ? window.open('', '_blank') : null;
    if (sekme) sekme.opener = null;
    try {
      const sonuc = await depo.icerik(kayit);
      if (!bagli()) { sekme?.close(); return; }
      if (islem === 'bak' && !sonuc.onizlenebilir) throw new Error('Bu dosya önizleme için uygun değil.');
      if (islem === 'bak' && (!sekme || sekme.closed)) throw new Error('Önizleme penceresi açılamadı. Belgeyi İndir düğmesiyle açabilirsiniz.');
      dosyaSun(sonuc, islem === 'indir', sekme);
    } catch (hata) {
      sekme?.close();
      mesaj(hataMetni(hata), true);
    } finally {
      b.disabled = false;
    }
  }

  function onayFormu(kutu, kayit) {
    const evrak = evrakTanimlari.find(e => e.id === kayit.evrak);
    kutu.hidden = false;
    kutu.innerHTML = `<form><div class="dob-form-grid">
        <label>Geçerlilik bitişi${evrak?.yenilemeAy ? ' (' + (evrak.yenilemeAy === 12 ? 'yılda bir' : evrak.yenilemeAy + ' ayda bir') + ' yenilenir)' : ''}<input type="date" name="bitis" value="${esc(onerilenBitis(evrak, gunKodu()))}" ${evrak?.yenilemeAy ? 'required' : ''}></label></div>
      <div class="dob-actions"><button class="dob-primary">Onayla ve özlüğe işle</button><button type="button" data-dob-vazgec>Vazgeç</button></div>
      <p role="status" data-dob-form-mesaj></p></form>`;
    const form = kutu.querySelector('form');
    form.querySelector('[data-dob-vazgec]').onclick = () => { kutu.hidden = true; kutu.replaceChildren(); };
    form.onsubmit = async e => {
      e.preventDefault();
      const bitis = form.elements.bitis.value;
      form.querySelectorAll('button').forEach(x => x.disabled = true);
      try {
        await depo.guncelle(kayit, { onay: 'onaylandi', bitis }, 'duzenle');
        await yenile({ basariliMesaj: 'Belge onaylandı ve özlük dosyasına işlendi.' });
      } catch (hata) {
        if (bagli()) form.querySelector('[data-dob-form-mesaj]').textContent = hataMetni(hata);
        form.querySelectorAll('button').forEach(x => x.disabled = false);
      }
    };
  }

  function duzenle(kutu, kayit) {
    kutu.hidden = false;
    kutu.innerHTML = `<form><label>Belge adı<input name="ad" value="${esc(kayit.ad)}" maxlength="150" required></label>
      ${alanlar(kayit)}
      <div class="dob-actions"><button class="dob-primary">Kaydet</button>
        <button type="button" data-dob-arsiv>${kayit.arsiv ? 'Arşivden çıkar' : 'Arşive al'}</button>
        <button type="button" data-dob-vazgec>Vazgeç</button></div>
      <p role="status" data-dob-form-mesaj></p></form>`;
    const form = kutu.querySelector('form');
    alanBagla(form);
    if (!aktif) {
      form.elements.personeleAcik.checked = false;
      form.elements.personeleAcik.disabled = true;
    }
    form.querySelector('[data-dob-vazgec]').onclick = () => { kutu.hidden = true; kutu.replaceChildren(); };
    const kaydet = async (degisiklik, tur) => {
      form.querySelectorAll('button').forEach(b => b.disabled = true);
      try {
        await depo.guncelle(kayit, degisiklik(), tur);
        await yenile({ basariliMesaj: 'Belge güncellendi.' });
      } catch (hata) {
        if (bagli()) form.querySelector('[data-dob-form-mesaj]').textContent = hataMetni(hata);
      } finally {
        form.querySelectorAll('button').forEach(b => b.disabled = false);
      }
    };
    form.onsubmit = e => { e.preventDefault(); kaydet(() => dosyaMetasi(ayarOku(form)), 'duzenle'); };
    form.querySelector('[data-dob-arsiv]').onclick = () => kaydet(() => ({ arsiv: !kayit.arsiv, personeleAcik: false }), kayit.arsiv ? 'geriAl' : 'arsivle');
    form.elements.ad.focus();
  }

  function dosyaEkle() {
    formKutusu.hidden = false;
    formKutusu.innerHTML = `<form>
      <label>Dosyalar<input name="dosyalar" type="file" accept="${DOSYA_UZANTILARI}" multiple required></label>
      <p class="dob-help">PDF, Word, Excel, JPG veya PNG · Dosya başına 4 MB</p>
      ${alanlar({ klasor: klasor || 'ise_alim' })}
      <div class="dob-actions"><button class="dob-primary">Yükle</button><button type="button" data-dob-vazgec>Vazgeç</button></div>
      <p data-dob-form-mesaj role="status"></p>
    </form>`;
    const form = formKutusu.querySelector('form');
    alanBagla(form);
    if (!aktif) form.elements.personeleAcik.disabled = true;
    form.querySelector('[data-dob-vazgec]').onclick = () => { formKutusu.hidden = true; formKutusu.replaceChildren(); };
    form.onsubmit = async e => {
      e.preventDefault();
      const ayarlar = ayarOku(form);
      const dosyalar = [...form.elements.dosyalar.files];
      const sonuc = form.querySelector('[data-dob-form-mesaj]');
      if (dosyalar.length > 15) { sonuc.textContent = 'Bir seferde en fazla 15 dosya seçin.'; return; }
      const alanlar = [...form.elements].filter(el => !el.disabled);
      alanlar.forEach(el => el.disabled = true);
      let tamam = 0;
      let ayni = 0;
      const hatalar = [];
      try {
        for (const dosya of dosyalar) {
          if (!bagli()) return;
          try {
            const hazir = await hazirlaDosya(dosya, ayarlar.evrak ? { ...ayarlar, onay: 'onaylandi', yukleyen: 'okul' } : ayarlar);
            if (!bagli()) return;
            if (await depo.ekle(hazir)) tamam++;
            else ayni++;
          } catch (hata) {
            hatalar.push(dosya.name + ' · ' + hataMetni(hata));
          }
        }
        await yenile();
        if (!bagli()) return;
        sonuc.textContent = [tamam + ' eklendi', ayni + ' önceki kayıt korundu', ...hatalar].join(' · ');
        if (hatalar.length === 0) form.elements.dosyalar.value = '';
      } finally {
        alanlar.forEach(el => el.disabled = false);
      }
    };
    form.elements.dosyalar.focus();
  }

  q('[data-dob-yukle]')?.addEventListener('click', dosyaEkle);
  q('[data-dob-toplu]')?.addEventListener('click', () => topluForm(formKutusu, { api, personeller, bagli, yenile }));
  q('[data-dob-ara]').addEventListener('input', goster);
  q('[data-dob-tur]').addEventListener('change', goster);
  q('[data-dob-durum]')?.addEventListener('change', () => { klasor = ''; goster(); });
  q('[data-dob-yenile]').addEventListener('click', () => yenile());
  q('[data-dob-gorunum]').addEventListener('click', e => {
    gorunum = gorunum === 'liste' ? 'kart' : 'liste';
    e.currentTarget.setAttribute('aria-pressed', String(gorunum === 'kart'));
    e.currentTarget.textContent = gorunum === 'kart' ? 'Liste görünümü' : 'Kart görünümü';
    goster();
  });
  await yenile();
}

function topluForm(kutu, { api, personeller, bagli, yenile, donem = '', kapat }) {
  const aktifler = personeller.filter(p => kisiAnahtari(p) && aktifMi(p))
    .sort((a, b) => kisiAdi(a).localeCompare(kisiAdi(b), 'tr'))
    .map(p => ({ ...p, email: kisiAnahtari(p) }));
  const secenekler = secenek('', 'Personel seçin') + aktifler.map(p => secenek(p.email, kisiAdi(p) + ' · ' + p.email)).join('');
  const adresler = new Set(aktifler.map(p => p.email));
  kutu.hidden = false;
  kutu.innerHTML = `<form>
    <label>Toplu bordro PDF’i<input type="file" name="pdf" accept=".pdf,application/pdf" required></label>
    <p class="dob-help">Her sayfada bir kişiye ait tek bordro olmalı. En fazla 40 sayfa ve 20 MB. Elektronik imzası korunacak PDF’leri tek tek yükleyin.</p>
    <div class="dob-form-grid">
      <label>Dönem<input name="donem" type="month" value="${esc(donem)}" required></label>
      <label>Klasör<select name="klasor">${secenek('bordro', KLASORLER.bordro)}${secenek('imzali_bordro', KLASORLER.imzali_bordro)}</select></label>
      <label class="dob-check"><input type="checkbox" name="paylas"> Onaylanan belgeleri personelin kendi hesabında göster</label>
    </div>
    <div class="dob-actions">
      <button type="submit">Sayfaları ayır</button><button type="button" data-dob-vazgec>Vazgeç</button>
    </div>
    <p data-dob-toplu-mesaj role="status"></p>
    <div data-dob-sayfalar></div>
    <button type="button" class="dob-primary" data-dob-dagit hidden>Eşleştirmeleri kaydet</button>
  </form>`;
  const form = kutu.querySelector('form');
  const dagit = form.querySelector('[data-dob-dagit]');
  const sayfaKutusu = form.querySelector('[data-dob-sayfalar]');
  const mesaj = form.querySelector('[data-dob-toplu-mesaj]');
  let sayfalar = [];
  let islemde = false;
  let ayarlarKayitli = false;
  const devam = () => bagli() && form.isConnected;
  const bol = form.querySelector('[type="submit"]');
  function kilitle(deger) {
    islemde = deger;
    [...form.elements].forEach(el => {
      const satir = el.closest('[data-dob-sayfa]');
      const alici = satir?.querySelector('[data-dob-alici]');
      el.disabled = deger || (ayarlarKayitli && ['pdf', 'donem', 'klasor', 'paylas'].includes(el.name))
        || (ayarlarKayitli && el === bol)
        || (satir?.dataset.kayitli === 'true' && !el.hasAttribute('data-dob-sayfa-bak'))
        || (el.hasAttribute('data-dob-onay') && (!el.dataset.goruldu || !alici?.value));
    });
  }
  function geriAl() {
    sayfalar = [];
    dagit.hidden = true;
    sayfaKutusu.replaceChildren();
    mesaj.textContent = '';
  }
  form.querySelector('[data-dob-vazgec]').onclick = () => {
    if (kapat) kapat();
    else { kutu.hidden = true; kutu.replaceChildren(); }
  };
  form.elements.pdf.addEventListener('change', geriAl);
  form.onsubmit = async e => {
    e.preventDefault();
    if (islemde || ayarlarKayitli) return;
    geriAl();
    const pdfDosyasi = form.elements.pdf.files[0];
    kilitle(true);
    mesaj.textContent = 'PDF sayfaları hazırlanıyor…';
    try {
      const { PDFDocument } = await import('../js/vendor/ogrenci-liste-pdf/pdf-lib-1.17.1.esm.js');
      sayfalar = await bordroSayfalari(pdfDosyasi, PDFDocument);
      if (!devam()) return;
      sayfaKutusu.innerHTML = sayfalar.map((_, i) => `<fieldset class="dob-page" data-dob-sayfa>
        <legend>Sayfa ${i + 1}</legend>
        <button type="button" data-dob-sayfa-bak>Önizle</button>
        <label>Personel<select data-dob-alici>${secenekler}</select></label>
        <label class="dob-check"><input type="checkbox" data-dob-onay disabled> Sayfanın bu personele ait olduğunu kontrol ettim</label>
        <p data-dob-sonuc role="status"></p>
      </fieldset>`).join('');
      [...sayfaKutusu.children].forEach((satir, i) => {
        const alici = satir.querySelector('[data-dob-alici]');
        const onay = satir.querySelector('[data-dob-onay]');
        satir.querySelector('[data-dob-sayfa-bak]').onclick = () => {
          const sekme = window.open('', '_blank');
          if (!sekme) { mesaj.textContent = 'Tarayıcı önizleme penceresini açamadı.'; return; }
          sekme.opener = null;
          dosyaSun({ dosya: sayfalar[i], ad: sayfalar[i].name }, false, sekme);
          onay.dataset.goruldu = 'true';
          onay.disabled = !alici.value;
        };
        alici.onchange = () => { onay.checked = false; onay.disabled = !alici.value || !onay.dataset.goruldu; };
      });
      dagit.hidden = false;
      mesaj.textContent = `${sayfalar.length} sayfa hazır. Her sayfayı açıp alıcıyı doğrulayın.`;
    } catch {
      if (devam()) mesaj.textContent = 'PDF açılamadı veya sınırı aşıyor. Şifresiz ve en fazla 40 sayfalık bir PDF seçin.';
    } finally {
      kilitle(false);
    }
  };
  dagit.onclick = async () => {
    if (islemde || !form.reportValidity()) return;
    const satirlar = [...sayfaKutusu.children].map(satir => ({
      email: satir.querySelector('[data-dob-alici]').value,
      onay: satir.querySelector('[data-dob-onay]').checked,
      satir,
      kayitli: satir.dataset.kayitli === 'true',
      sonuc: satir.querySelector('[data-dob-sonuc]')
    }));
    if (!bordroEslesmeGecerli(satirlar, adresler)) {
      mesaj.textContent = 'Her sayfayı farklı bir personele bağlayın ve eşleştirmelerin tümünü doğrulayın.';
      return;
    }
    const { donem, klasor, paylas } = form.elements;
    const ayarlar = { donem: donem.value, klasor: klasor.value, personeleAcik: paylas.checked };
    ayarlarKayitli = true;
    kilitle(true);
    let yeni = 0;
    let mevcut = 0;
    let hatali = 0;
    try {
      for (const [i, satir] of satirlar.entries()) {
        if (!devam()) return;
        if (satir.kayitli) continue;
        mesaj.textContent = `${i + 1} / ${sayfalar.length} işleniyor…`;
        try {
          const ad = KLASORLER[ayarlar.klasor] + ' ' + ayarlar.donem + '.pdf';
          const belge = await hazirlaDosya(sayfalar[i], { ...ayarlar, ad });
          if (!devam()) return;
          if (await belgeDeposu(api, satir.email, true).ekle(belge)) {
            yeni++;
            satir.satir.dataset.kayitli = 'true';
            satir.sonuc.textContent = 'Kaydedildi.';
          } else {
            mevcut++;
            satir.satir.dataset.kayitli = 'true';
            satir.sonuc.textContent = 'Bu dosya zaten arşivde. Mevcut kayıt korundu.';
          }
        } catch (hata) {
          hatali++;
          satir.sonuc.textContent = hataMetni(hata);
        }
      }
      await yenile();
      if (!devam()) return;
      const tamam = satirlar.length - hatali;
      mesaj.textContent = `${tamam} / ${satirlar.length} sayfa tamamlandı · Bu denemede ${yeni} eklendi · ${mevcut} zaten vardı · ${hatali} hata.`;
      dagit.textContent = 'Hatalı sayfaları yeniden dene';
      dagit.hidden = !hatali;
    } finally {
      kilitle(false);
    }
  };
  bol.focus();
}

export function yonetimPaneli(hedef, api, personeller, canli) {
  if (!hedef || !yonetebilir(api)) return;
  stiller();
  hedef.classList.add('dob');
  const kisiler = personeller.filter(kisiAnahtari).sort((a, b) => kisiAdi(a).localeCompare(kisiAdi(b), 'tr'));
  hedef.innerHTML = `<div class="dob-panel">
    <aside class="dob-people">
      <h3>Personel dosyaları</h3>
      <label>Personel ara<input type="search" data-dob-kisi-ara placeholder="Ad veya görev" autocomplete="off"></label>
      <label>Personel durumu<select data-dob-kisi-durum><option value="aktif">Aktif personel</option><option value="arsiv">Ayrılmış ve pasif</option><option value="">Tümü</option></select></label>
      <div class="dob-people-list" data-dob-people></div>
    </aside>
    <div data-dob-personel-dosyalari><p class="dob-empty">Dosyalarını incelemek için bir personel seçin.</p></div>
  </div>`;
  const alan = hedef.querySelector('[data-dob-personel-dosyalari]');
  const liste = hedef.querySelector('[data-dob-people]');
  const arama = hedef.querySelector('[data-dob-kisi-ara]');
  const durum = hedef.querySelector('[data-dob-kisi-durum]');
  let secili = '';
  const ciz = () => {
    const ifade = arama.value.trim().toLocaleLowerCase('tr');
    const bulunan = kisiler.filter(k => (!durum.value || aktifMi(k) === (durum.value === 'aktif'))
      && `${kisiAdi(k)} ${k.unvan || k.rol || ''}`.toLocaleLowerCase('tr').includes(ifade));
    liste.innerHTML = bulunan.length ? bulunan.map(k => `<button type="button" data-dob-personel="${esc(kisiAnahtari(k))}"
      aria-pressed="${kisiAnahtari(k) === secili}">${esc(kisiAdi(k))}</button>`).join('')
      : '<p class="dob-state">Personel bulunamadı.</p>';
  };
  liste.addEventListener('click', event => {
    const buton = event.target.closest('[data-dob-personel]');
    const kisi = kisiler.find(k => kisiAnahtari(k) === buton?.dataset.dobPersonel);
    if (!kisi || secili === kisiAnahtari(kisi)) return;
    secili = kisiAnahtari(kisi);
    liste.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
    buton.setAttribute('aria-pressed', 'true');
    const ic = document.createElement('div');
    alan.replaceChildren(ic);
    panelRender(ic, api, { email: secili, personeller: kisiler, yonetim: true, canli, baslik: kisiAdi(kisi), aktif: aktifMi(kisi) });
  });
  arama.addEventListener('input', ciz);
  durum.addEventListener('change', ciz);
  ciz();
}

export function pencereAc(api, { tetik, email, personeller = [], donem, toplu = false, kendi = false, evrakYukleme = false }) {
  const uid = api.auth.currentUser?.uid;
  if (!uid || (!kendi && !yonetebilir(api))) return;
  stiller();
  const kisi = personeller.find(p => kisiAnahtari(p) === email);
  const pencere = document.createElement('dialog');
  pencere.className = 'dob dob-dialog';
  pencere.setAttribute('aria-label', toplu ? 'Toplu bordro PDF yükleme' : kendi ? 'Belgelerim' : 'Özlük Dosyaları');
  pencere.innerHTML = `<header class="dob-dialog-head">
    <strong>${toplu ? 'Toplu bordro PDF yükleme' : kendi ? 'Profilim' : 'Özlük Dosyaları'}</strong>
    <button type="button" data-dob-kapat autofocus>Kapat</button>
  </header><div class="dob-dialog-main" data-dob-main></div>`;
  const alan = pencere.querySelector('[data-dob-main]');
  const canli = () => pencere.open && api.auth.currentUser?.uid === uid;
  const abonelik = api.auth.onAuthStateChanged(user => {
    if (user?.uid !== uid && pencere.open) pencere.close();
  });
  pencere.addEventListener('close', () => {
    abonelik();
    pencere.remove();
    if (tetik?.isConnected) tetik.focus();
  }, { once: true });
  pencere.querySelector('[data-dob-kapat]').addEventListener('click', () => pencere.close());
  document.body.appendChild(pencere);
  pencere.showModal();
  if (!toplu) {
    panelRender(alan, api, { email, personeller, yonetim: !kendi, canli, evrakYukleme: kendi && evrakYukleme,
      baslik: kisi ? kisiAdi(kisi) : '', aktif: kisi ? aktifMi(kisi) : true });
    return;
  }
  alan.innerHTML = '<p class="dob-state" role="status">Belge arşivi denetleniyor…</p>';
  arsivAcik(api).then(acik => {
    if (!canli()) return;
    if (!acik) { alan.textContent = 'Belge arşivi henüz etkinleştirilmedi.'; return; }
    alan.classList.add('dob-inline');
    topluForm(alan, { api, personeller, bagli: canli, donem, yenile: () => {}, kapat: () => pencere.close() });
  }).catch(hata => { if (canli()) alan.textContent = hataMetni(hata); });
}

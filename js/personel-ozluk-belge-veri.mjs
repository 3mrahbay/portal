export const KLASORLER = Object.freeze({
  ise_alim: 'İşe Alım Evrakları',
  sozlesme: 'Sözleşmeler',
  egitim: 'Diploma ve Sertifikalar',
  gorevlendirme: 'Görevlendirme Belgeleri',
  meb: 'MEB ve Çalışma İzinleri',
  bordro: 'Maaş Bordroları',
  imzali_bordro: 'İmzalı Bordrolar',
  saglik: 'Sağlık Raporları',
  diger: 'Diğer Belgeler'
});

const TIPLER = Object.freeze({
  pdf: ['PDF', 'application/pdf'],
  doc: ['Word', 'application/msword'],
  docx: ['Word', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  xls: ['Excel', 'application/vnd.ms-excel'],
  xlsx: ['Excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  jpg: ['Görsel', 'image/jpeg'],
  jpeg: ['Görsel', 'image/jpeg'],
  png: ['Görsel', 'image/png']
});
export const DOSYA_UZANTILARI = Object.keys(TIPLER).map(tur => '.' + tur).join(',');
export const DOSYA_LIMITI = 4 * 1024 * 1024;
const PARCA_BOYUTU = 640 * 1024;

export function yonetebilir(api) {
  const state = api?.state;
  return state?.currentUser?.emailVerified === true && (state.isAdmin ||
    ['kurucu_mudur', 'mudur'].includes(state.rol));
}

export function dosyaTuru(uzanti) {
  return Object.hasOwn(TIPLER, uzanti) ? TIPLER[uzanti][0] : '';
}

function dosyaAdi(ad) {
  return String(ad ?? '').normalize('NFC').replace(/[\u0000-\u001f\u007f/\\]/g, ' ').trim().slice(0, 150);
}

function baslangicUyumlu(uzanti, bytes) {
  const basla = (...imza) => imza.every((b, i) => bytes[i] === b);
  if (uzanti === 'pdf') return basla(37, 80, 68, 70, 45);
  if (uzanti === 'jpg' || uzanti === 'jpeg') return basla(255, 216, 255);
  if (uzanti === 'png') return basla(137, 80, 78, 71, 13, 10, 26, 10);
  if (uzanti === 'docx' || uzanti === 'xlsx') return basla(80, 75, 3, 4);
  return basla(208, 207, 17, 224, 161, 177, 26, 225);
}

async function ozet(bytes) {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return Array.from(hash, b => b.toString(16).padStart(2, '0')).join('');
}

export function gunKodu(tarih = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Istanbul' }).format(tarih);
}

export function bitisDurumu(bitis, bugun = gunKodu()) {
  if (!bitis) return '';
  if (bitis < bugun) return 'gecmis';
  const fark = (Date.parse(bitis) - Date.parse(bugun)) / 86400000;
  return fark <= 30 ? 'yaklasan' : '';
}

// İşe giriş için gerekli evraklar (varsayılan). Okul ayarlar/personelGerekliEvrak belgesinden değiştirebilir.
// yenilemeAy: süreli belge (onaylanınca bitiş bu kadar ay sonrası önerilir); hatirlatGun: bitişten kaç gün önce uyarılır.
export const GEREKLI_EVRAK = Object.freeze([
  { id: 'kimlik', ad: 'Nüfus cüzdanı fotokopisi', klasor: 'ise_alim' },
  { id: 'vesikalik', ad: 'Vesikalık fotoğraf', klasor: 'ise_alim' },
  { id: 'ikametgah', ad: 'İkametgâh belgesi', klasor: 'ise_alim', nasil: "e-Devlet'te Yerleşim Yeri (İkametgâh) ve Diğer Adres Belgesi Sorgulama'dan PDF olarak alınır." },
  { id: 'adli_sicil', ad: 'Adli sicil kaydı', klasor: 'ise_alim', yenilemeAy: 6, hatirlatGun: 15, nasil: "e-Devlet'te Adli Sicil Kaydı (Sabıka Kaydı) Sorgulama'dan, kurum olarak “resmi kurum”u seçerek PDF alınır." },
  { id: 'saglik_raporu', ad: 'Sağlık raporu', klasor: 'saglik', yenilemeAy: 12, hatirlatGun: 30 },
  { id: 'diploma', ad: 'Diploma', klasor: 'egitim', nasil: "e-Devlet'te Mezun Belgesi Sorgulama'dan alınabilir ya da diplomanızın taraması yüklenir." },
  { id: 'sgk_dokumu', ad: 'SGK hizmet dökümü', klasor: 'ise_alim', nasil: "e-Devlet'te SGK Tescil ve Hizmet Dökümü'nden PDF olarak alınır." },
  { id: 'askerlik', ad: 'Askerlik durum belgesi', klasor: 'ise_alim', zorunlu: false },
  { id: 'sertifika', ad: 'Sertifikalar (formasyon, kurs)', klasor: 'egitim', zorunlu: false }
]);
const EVRAK_KLASORLERI = ['ise_alim', 'egitim', 'saglik', 'meb', 'diger'];
const ONAYLAR = ['bekliyor', 'onaylandi', 'reddedildi'];

export function evrakListesi(ayar) {
  const kaynak = Array.isArray(ayar?.liste) && ayar.liste.length ? ayar.liste : GEREKLI_EVRAK;
  return kaynak.filter(e => e && /^[a-z_]{1,40}$/.test(e.id) && e.ad && EVRAK_KLASORLERI.includes(e.klasor))
    .map(e => ({ id: e.id, ad: String(e.ad).slice(0, 80), klasor: e.klasor, zorunlu: e.zorunlu !== false,
      yenilemeAy: Number(e.yenilemeAy) > 0 ? Number(e.yenilemeAy) : 0,
      hatirlatGun: Number(e.hatirlatGun) > 0 ? Number(e.hatirlatGun) : 30, nasil: e.nasil ? String(e.nasil).slice(0, 300) : '' }));
}

export function ayEkle(gun, ay) {
  const [y, a, g] = gun.split('-').map(Number);
  const hedef = new Date(Date.UTC(y, a - 1 + ay, 1));
  const sonGun = new Date(Date.UTC(hedef.getUTCFullYear(), hedef.getUTCMonth() + 1, 0)).getUTCDate();
  hedef.setUTCDate(Math.min(g, sonGun));
  return hedef.toISOString().slice(0, 10);
}
const gunFarki = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / 86400000);

// Her gerekli evrak için durum: eksik · bekliyor · reddedildi · onaylandi · yaklasan · gecmis
export function gerekliEvrakDurumu(liste, belgeler = [], bugun = gunKodu()) {
  const satirlar = liste.map(e => {
    const ilgili = belgeler.filter(b => b.evrak === e.id && !b.arsiv)
      .sort((x, y) => (y.olusturma?.seconds ?? 0) - (x.olusturma?.seconds ?? 0));
    const onayli = ilgili.find(b => (b.onay || 'onaylandi') === 'onaylandi');
    const son = ilgili[0] || null;
    let durum = 'eksik', belge = null;
    if (son && son.onay === 'bekliyor') { durum = 'bekliyor'; belge = son; }
    else if (onayli) {
      belge = onayli;
      durum = onayli.bitis && onayli.bitis < bugun ? 'gecmis'
        : onayli.bitis && gunFarki(onayli.bitis, bugun) <= e.hatirlatGun ? 'yaklasan' : 'onaylandi';
    } else if (son && son.onay === 'reddedildi') { durum = 'reddedildi'; belge = son; }
    return { ...e, durum, belge, bekleyen: ilgili.find(b => b.onay === 'bekliyor') || null };
  });
  const zorunlu = satirlar.filter(s => s.zorunlu);
  return {
    satirlar,
    tamam: zorunlu.filter(s => ['onaylandi', 'yaklasan'].includes(s.durum)).length,
    toplam: zorunlu.length,
    uyarilar: satirlar.filter(s => ['yaklasan', 'gecmis'].includes(s.durum) && !s.bekleyen)
  };
}
export function onerilenBitis(evrak, bugun = gunKodu()) {
  return evrak?.yenilemeAy ? ayEkle(bugun, evrak.yenilemeAy) : '';
}

export function dosyaMetasi({ ad, klasor, bitis = '', donem = '', personeleAcik = false, evrak = '', onay = '', yukleyen = '' }) {
  const temizAd = dosyaAdi(ad);
  if (!temizAd || !Object.hasOwn(KLASORLER, klasor)) throw new Error('Belge adı ve klasör gerekli.');
  if (bitis && (!/^\d{4}-\d{2}-\d{2}$/.test(bitis) || !Number.isFinite(Date.parse(bitis)) ||
      new Date(bitis).toISOString().slice(0, 10) !== bitis)) throw new Error('Geçerli bir bitiş tarihi girin.');
  const bordro = ['bordro', 'imzali_bordro'].includes(klasor);
  if (bordro && !/^\d{4}-(0[1-9]|1[0-2])$/.test(donem)) throw new Error('Bordro dönemini seçin.');
  const meta = { ad: temizAd, klasor, bitis, donem: bordro ? donem : '', personeleAcik: personeleAcik === true };
  if (evrak) {
    if (!/^[a-z_]{1,40}$/.test(evrak) || bordro) throw new Error('Geçersiz evrak türü.');
    meta.evrak = evrak;
  }
  if (onay) { if (!ONAYLAR.includes(onay)) throw new Error('Geçersiz onay durumu.'); meta.onay = onay; }
  if (yukleyen) { if (!['okul', 'personel'].includes(yukleyen)) throw new Error('Geçersiz yükleyen.'); meta.yukleyen = yukleyen; }
  if (yukleyen === 'personel' && (!evrak || onay !== 'bekliyor' || !meta.personeleAcik || bitis || !EVRAK_KLASORLERI.includes(klasor))) {
    throw new Error('Personel yüklemesi yalnız gerekli evrak olarak, onaya gönderilir.');
  }
  return meta;
}

export async function hazirlaDosya(dosya, ayarlar) {
  const uzanti = String(dosya.name).split('.').at(-1).toLowerCase();
  if (!dosyaTuru(uzanti)) throw new Error('PDF, Word, Excel, JPG veya PNG seçin.');
  if (!(dosya.size > 0 && dosya.size <= DOSYA_LIMITI)) throw new Error('Her dosya en fazla 4 MB olabilir.');
  const bytes = new Uint8Array(await dosya.arrayBuffer());
  if (!baslangicUyumlu(uzanti, bytes)) throw new Error('Dosya içeriği uzantısıyla uyuşmuyor.');
  const meta = dosyaMetasi({ ...ayarlar, ad: ayarlar.ad || dosya.name });
  const hash = await ozet(bytes);
  return { meta: { ...meta, uzanti, hash, boyut: bytes.length, parcaSayisi: Math.ceil(bytes.length / PARCA_BOYUTU) }, bytes };
}

function bas64(bytes) {
  let sonuc = '';
  for (let i = 0; i < bytes.length; i += 8192) sonuc += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(sonuc);
}

export async function arsivAcik({ db, fb }) {
  const ayar = await fb.getDocFromServer(fb.doc(db, 'personelBelgeArsivi', '_ayar'));
  return ayar.data()?.etkin === true;
}

export function belgeDeposu({ db, fb, auth }, email, yonetim) {
  const belgeler = fb.collection(db, 'personelBelgeArsivi', email, 'belgeler');
  const uid = auth.currentUser?.uid;
  const oturumuKontrolEt = () => {
    if (!uid || auth.currentUser?.uid !== uid) throw new Error('Oturum değişti. Ekranı yeniden açın.');
  };
  const belge = id => fb.doc(belgeler, id);
  const parca = (ref, i) => fb.doc(ref, 'icerik', String(i));
  async function listele() {
    const sorgu = yonetim ? belgeler : fb.query(belgeler,
      fb.where('personeleAcik', '==', true), fb.where('arsiv', '==', false));
    const sonuc = await fb.getDocsFromServer(sorgu);
    return sonuc.docs.map(snap => ({ ...snap.data(), id: snap.id }))
      .sort((a, b) => (b.guncelleme?.seconds ?? 0) - (a.guncelleme?.seconds ?? 0) || a.ad.localeCompare(b.ad, 'tr'));
  }
  async function ekle({ meta, bytes }) {
    const id = meta.hash;
    const ref = belge(id);
    return fb.runTransaction(db, async tx => {
      oturumuKontrolEt();
      const onceki = await tx.get(ref);
      oturumuKontrolEt();
      if (onceki.exists()) {
        const kayit = onceki.data();
        if (kayit.arsiv || kayit.klasor !== meta.klasor || kayit.donem !== meta.donem) {
          throw new Error('Aynı dosya farklı bir klasör, dönem veya arşivde kayıtlı. Mevcut belgeyi inceleyin.');
        }
        return false;
      }
      const simdi = fb.serverTimestamp();
      tx.set(ref, { ...meta, arsiv: false, olusturma: simdi, guncelleme: simdi, surum: 1 });
      for (let i = 0; i < meta.parcaSayisi; i++) {
        tx.set(parca(ref, i), { veri: bas64(bytes.subarray(i * PARCA_BOYUTU, (i + 1) * PARCA_BOYUTU)) });
      }
      tx.set(fb.doc(ref, 'islemler', '1'), { tur: 'ekle', zaman: simdi, surum: 1, aktorUid: uid });
      return true;
    });
  }
  async function guncelle(kayit, degisiklik, tur) {
    const ref = belge(kayit.id);
    return fb.runTransaction(db, async tx => {
      oturumuKontrolEt();
      const snap = await tx.get(ref);
      oturumuKontrolEt();
      if (!snap.exists() || snap.data().surum !== kayit.surum) {
        throw new Error('Belge başka bir oturumda güncellendi. Listeyi yenileyip tekrar deneyin.');
      }
      const surum = kayit.surum + 1;
      const zaman = fb.serverTimestamp();
      tx.update(ref, { ...degisiklik, surum, guncelleme: zaman });
      tx.set(fb.doc(ref, 'islemler', String(surum)), { tur, zaman, surum, aktorUid: uid });
    });
  }
  async function icerik(kayit) {
    const ref = belge(kayit.id);
    const snap = await fb.getDocFromServer(ref);
    if (!snap.exists()) throw new Error('Belgeye artık erişilemiyor.');
    const meta = snap.data();
    if (!(meta.boyut > 0 && meta.boyut <= DOSYA_LIMITI && meta.parcaSayisi === Math.ceil(meta.boyut / PARCA_BOYUTU))) {
      throw new Error('Dosya kaydı doğrulanamadı.');
    }
    const bytes = new Uint8Array(meta.boyut);
    const parcalar = await Promise.all(Array.from({ length: meta.parcaSayisi }, (_, i) => fb.getDocFromServer(parca(ref, i))));
    parcalar.forEach((p, i) => {
      const veri = atob(p.data()?.veri ?? '');
      const boyut = Math.min(PARCA_BOYUTU, meta.boyut - i * PARCA_BOYUTU);
      if (veri.length !== boyut) throw new Error('Dosya içeriği eksik.');
      bytes.set(Uint8Array.from(veri, c => c.charCodeAt(0)), i * PARCA_BOYUTU);
    });
    if (await ozet(bytes) !== kayit.id || !dosyaTuru(meta.uzanti) || !baslangicUyumlu(meta.uzanti, bytes)) {
      throw new Error('Dosya içeriği doğrulanamadı.');
    }
    const [tur, mime] = TIPLER[meta.uzanti];
    const ad = dosyaAdi(meta.ad);
    return {
      dosya: new Blob([bytes], { type: mime }),
      ad: ad.toLowerCase().endsWith('.' + meta.uzanti) ? ad : ad + '.' + meta.uzanti,
      onizlenebilir: tur === 'PDF' || tur === 'Görsel'
    };
  }
  return { listele, ekle, guncelle, icerik };
}

export async function bordroSayfalari(dosya, PDFDocument) {
  if (dosya.size < 5 || dosya.size > 20 * 1024 * 1024) throw new Error('Toplu bordro PDF’i en fazla 20 MB olabilir.');
  const bytes = new Uint8Array(await dosya.arrayBuffer());
  if (!baslangicUyumlu('pdf', bytes)) throw new Error('Geçerli bir PDF seçin.');
  const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
  if (pdf.getPageCount() > 40) throw new Error('Bir yüklemede en fazla 40 bordro sayfası olabilir.');
  const sayfalar = [];
  for (const i of pdf.getPageIndices()) {
    const ayri = await PDFDocument.create({ updateMetadata: false });
    ayri.setCreationDate(new Date(0));
    ayri.setModificationDate(new Date(0));
    const [sayfa] = await ayri.copyPages(pdf, [i]);
    ayri.addPage(sayfa);
    const veri = await ayri.save();
    sayfalar.push(new File([veri], 'Sayfa ' + (i + 1) + '.pdf', { type: 'application/pdf' }));
  }
  return sayfalar;
}

export function bordroEslesmeGecerli(satirlar, personeller) {
  const secimler = satirlar.map(s => s.email);
  return satirlar.length > 0 && new Set(secimler).size === satirlar.length &&
    satirlar.every(s => s.onay && personeller.has(s.email));
}

// ORTAK ÇEKİRDEK — Dönem sonu gelişim raporu (portal moduller/donem-raporu.js kullanır; ZEKY'ye birebir kopyalanabilir)
// Saf fonksiyonlar: Firestore'a dokunmaz. Veri:
//   mufredatlar/{program}.alanlar = [{id, ad, renk, gruplar:[{ad, dersler:[...]}]}]
//   mufredatlar/{program}.kazanimAciklamalari[anahtar], .alanAciklamalari[alanId]
//   ogrenciGelisim/{id}.{program}.{kayitlar, tarihler, detay[anahtar].asamalar[S|T|U]{fotoUrl, fotoDurum, not, tarih}}
// Rapor belgesi: donemRaporlari/{ogrenciId}__{donem}__{yariyil}

export const RAPOR_ROLLERI = ['kurucu_mudur', 'mudur', 'mudur_yardimcisi', 'egitim_koordinator', 'egitim_koordinatoru', 'ogretmen', 'yardimci_ogretmen'];
export const ONAY_ROLLERI = ['kurucu_mudur', 'mudur', 'egitim_koordinator', 'egitim_koordinatoru'];
export const OGRETMEN_ROLLERI = ['ogretmen', 'yardimci_ogretmen'];

// Durum akışı. Öğretmen yalnız taslak ↔ onayda; onay ve "görüşmede verildi" yönetim/koordinatörün.
// "yayinda" (veliye açık) 2. aşamada eklenecek.
export const DURUMLAR = [
  { id: 'taslak', ad: 'Taslak' },
  { id: 'onayda', ad: 'Koordinatör onayında' },
  { id: 'onaylandi', ad: 'Onaylandı' },
  { id: 'verildi', ad: 'Görüşmede verildi' }
];
export const ASAMA = {
  S: { ad: 'Tanıştı', renk: '#8FBF9B', sira: 1 },
  T: { ad: 'Pekiştiriyor', renk: '#4A7C59', sira: 2 },
  U: { ad: 'Bağımsız yapıyor', renk: '#2D5E3E', sira: 3 }
};
export const DIGER_PROGRAMLAR = [
  { id: 'orman', ad: 'Orman Okulu', renk: '#5C8B5A' },
  { id: 'degerler', ad: 'Değerler', renk: '#B5508A' },
  { id: 'ingilizce', ad: 'İngilizce', renk: '#2E5C8A' }
];
const YEDEK_RENK = ['#D9893A', '#D9667B', '#4C7BD9', '#8E6BC7', '#2F9C8F', '#B8860B', '#7CB97C'];

// Okulun düzenleyebileceği listeler ayarlar/donemRaporu belgesinden gelir; belge yoksa bunlar kullanılır.
export const VARSAYILAN_AYAR = {
  profil: [['bag', 'Bağımsızlık'], ['odak', 'Odaklanma ve süreklilik'], ['duzen', 'Düzen ve özen'], ['ilet', 'İletişim ve dil'],
    ['sos', 'Arkadaşlık ve iş birliği'], ['duygu', 'Duygularını tanıma'], ['merak', 'Merak ve keşif'], ['motor', 'İnce ve kaba motor']],
  duzeyler: ['Başlıyor', 'Gelişiyor', 'Yerleşiyor', 'Güçlü'],
  guclu: ['Çalışmasını sonuna kadar götürüyor', 'Materyale özen gösteriyor', 'Arkadaşlarına yardım ediyor', 'Yeni çalışmalara cesaretle başlıyor',
    'Sırasını sabırla bekliyor', 'Düşüncelerini sözcüklerle anlatıyor', 'Doğada merakla gözlem yapıyor', 'Çalışmasını yerine kaldırıp düzeni koruyor'],
  destek: ['Grup içinde söz alma', 'Duygularını sözcüklerle anlatma', 'Kalem tutuşu ve ince motor', 'Etkinlik geçişlerinde uyum',
    'Ortak materyali paylaşma', 'Seslerin farkına varma', 'Denge ve tırmanma', 'Yeni yiyecekleri deneme'],
  evOnerileri: [
    'Kahvaltıda kendi suyunu küçük bir sürahiden doldurmasına fırsat verin.',
    'Evdeki nesneleri büyükten küçüğe dizme oyunu oynayın.',
    'Alışverişte meyveleri birlikte sayın ve "kaç tane daha?" diye sorun.',
    'Akşam okumalarında sesleri oyunlaştırın: "Hangi kelime /m/ sesiyle başlıyor?"',
    'Yürüyüşte gördüklerinizi canlı ve cansız diye birlikte ayırın.',
    'Hafta sonu parkta yaprak toplayıp şekillerine göre gruplayın.',
    'Gün sonunda "Bugün kime yardım ettin?" sorusunu sohbete çevirin.',
    'Okulda öğrendiği şarkıyı evde birlikte söyleyin, renkleri İngilizce sorun.'],
  kurucuMudurAd: '',
  okulAd: 'Bir Çiçek Koleji Anaokulu'
};
export function ayarBirlestir(veri) {
  const v = veri || {};
  const liste = (x, y) => Array.isArray(x) && x.length ? x : y;
  return {
    profil: liste(v.profil, VARSAYILAN_AYAR.profil).map(p => Array.isArray(p) ? p : [p.id, p.ad]),
    duzeyler: liste(v.duzeyler, VARSAYILAN_AYAR.duzeyler),
    guclu: liste(v.guclu, VARSAYILAN_AYAR.guclu),
    destek: liste(v.destek, VARSAYILAN_AYAR.destek),
    evOnerileri: liste(v.evOnerileri, VARSAYILAN_AYAR.evOnerileri),
    kurucuMudurAd: String(v.kurucuMudurAd || ''),
    okulAd: String(v.okulAd || VARSAYILAN_AYAR.okulAd)
  };
}

export const esc = d => String(d ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SESLI = /[aeıioöuüâîû]/i;
// Türkçe iyelik eki: Defne'nin, Kerem'in, Umut'un
export function iyelik(ad) {
  const n = String(ad || '').trim();
  if (!n) return '';
  const harfler = n.toLocaleLowerCase('tr').match(/[aeıioöuüâîû]/g) || ['e'];
  const son = harfler[harfler.length - 1];
  const ek = { a: 'ın', ı: 'ın', â: 'ın', e: 'in', i: 'in', î: 'in', o: 'un', u: 'un', û: 'un', ö: 'ün', ü: 'ün' }[son] || 'in';
  return n + "'" + (SESLI.test(n.slice(-1)) ? 'n' : '') + ek;
}
export function basHarfler(metin) {
  return String(metin || '').split(' ').map(w => ['ve', 'ile'].includes(w) ? w : w.charAt(0).toLocaleUpperCase('tr') + w.slice(1)).join(' ');
}
export function galeriDurumuOnayli(durum) { return !durum || durum === 'onaylandi' || durum === 'onayli'; }

// Dönem: "2026-2027"; yarıyıl 1 → 1 Şubat (ikinci yıl) öncesi kayıtlar. Tarihsiz kayıt dışarıda bırakılmaz.
export function yariyilSiniri(donem, yariyil) {
  if (String(yariyil) !== '1') return null;
  const ikinci = Number(String(donem || '').split('-')[1]);
  return ikinci ? `${ikinci}-02-01` : null;
}

// Bir programın kayıtlarını alan alan çıkarır.
// Dönüş: [{alan:{id,ad,renk}, kayitlar:[{anahtar, ders, grup, durum, tarih, not, fotoUrl, aciklama}]}]
export function programKayitlari(gelisimProgram, alanlar, aciklamalar = {}, { sinir = null } = {}) {
  const g = gelisimProgram || {};
  const kayit = g.kayitlar || {}, tarih = g.tarihler || {}, detay = g.detay || {};
  const kazAc = aciklamalar.kazanim || {}, alanAc = aciklamalar.alan || {};
  return (alanlar || []).map((alan, ai) => {
    const liste = [];
    (alan.gruplar || []).forEach(grup => (grup.dersler || []).forEach(ders => {
      const dersAd = typeof ders === 'string' ? ders : (ders?.ad || '');
      const anahtar = `${alan.id}__${grup.ad}__${dersAd}`;
      const durum = kayit[anahtar];
      if (!ASAMA[durum]) return;
      const d = detay[anahtar] || {};
      const t = String(tarih[anahtar] || d.tarih || '').slice(0, 10);
      if (sinir && t && t >= sinir) return;
      const { fotolar, bekleyen } = kayitFotolari(d, anahtar);
      liste.push({
        anahtar, ders: dersAd, grup: grup.ad || '', durum, tarih: t,
        not: String(d.not || (d.asamalar?.[durum]?.not) || ''),
        fotoUrl: enIyiFoto(d, durum),
        fotolar, bekleyenFoto: bekleyen,
        aciklama: String(kazAc[anahtar] || alanAc[alan.id] || '')
      });
    }));
    return { alan: { id: alan.id, ad: alan.ad || alan.id, renk: alan.renk || YEDEK_RENK[ai % YEDEK_RENK.length] }, kayitlar: liste };
  });
}
// Bir kaydın gelişim belgesindeki tüm onaylı fotoğrafları (her aşamanın ayrı fotoğrafı olabilir).
// Fotoğraf: {id, url, anahtar, asama, tarih}. id = galeri belge kimliği, yoksa adres.
function fotoEkle(liste, f) {
  if (!f || !f.url) return false;
  if (liste.some(x => (f.id && x.id === f.id) || x.url === f.url)) return false;
  liste.push(f); return true;
}
const ASAMA_SIRA = { S: 1, T: 2, U: 3 };
function fotoSirala(l) {
  return l.sort((a, b) => (ASAMA_SIRA[b.asama] || 0) - (ASAMA_SIRA[a.asama] || 0) || String(b.tarih).localeCompare(String(a.tarih)));
}
export function kayitFotolari(detay, anahtar) {
  const fotolar = []; let bekleyen = 0;
  Object.entries(detay?.asamalar || {}).forEach(([asama, a]) => {
    if (!a) return;
    if (a.fotoUrl && galeriDurumuOnayli(a.fotoDurum)) fotoEkle(fotolar, { id: String(a.galeriId || a.fotoUrl), url: String(a.fotoUrl), anahtar, asama, tarih: String(a.tarih || '').slice(0, 10) });
    else if (a.galeriId && a.fotoDurum && !galeriDurumuOnayli(a.fotoDurum) && a.fotoDurum !== 'reddedildi') bekleyen++;
  });
  if (detay?.fotoUrl && galeriDurumuOnayli(detay.fotoDurum)) fotoEkle(fotolar, { id: String(detay.galeriId || detay.fotoUrl), url: String(detay.fotoUrl), anahtar, asama: detay.durum || '', tarih: String(detay.tarih || '').slice(0, 10) });
  return { fotolar: fotoSirala(fotolar), bekleyen };
}
// Galerideki onaylı eğitim fotoğrafları (yalnız bu çocuğa özel olanlar; sınıf fotoğrafları başka çocukları da gösterir).
export function galeriFotolari(belgeler, { ogrenciId, sinir = null } = {}) {
  const sonuc = [];
  (belgeler || []).forEach(v => {
    if (!v) return;
    const hedef = v.ogrenciId || v.hedefOgrenciId || (v.hedefTur === 'ogrenci' ? v.hedefDeger : '');
    if (ogrenciId && hedef !== ogrenciId) return;
    if (v.durum !== 'onaylandi') return;
    const video = v.dosyaTipi === 'video' || v.tip === 'video' || /^video\//.test(String(v.mimeType || ''));
    const url = String(v.bunnyUrl || v.url || '');
    if (video || !url) return;
    const program = String(v.program || '');
    if (!program || !(v.egitimKaydi === true || v.albumTuru === 'egitim' || v.kazanimAnahtari)) return;
    const tarih = String(v.etkinlikTarih || v.tarih || v.yuklemeZamani || '').slice(0, 10);
    if (sinir && tarih && tarih >= sinir) return;
    sonuc.push({ id: String(v.id || url), url, program, anahtar: String(v.kazanimAnahtari || ''), alanId: String(v.alanId || ''),
      asama: ASAMA[v.gozlemDurum] ? v.gozlemDurum : '', tarih, ders: String(v.kazanimAdi || v.baslik || v.etkinlikBaslik || '') });
  });
  return sonuc;
}
// Galeri fotoğraflarını bölümlere bağlar: kazanımı olan fotoğraf o çalışmaya, kazanımsız eğitim
// fotoğrafı aynı programın (Montessori'de aynı alanın, alan yoksa tüm alanların) "diğer fotoğraflar"ına.
export function fotolariBagla(bolumListesi, fotolar) {
  bolumListesi.forEach(b => { b.ekFotolar = b.ekFotolar || []; b.bekleyenFoto = b.kayitlar.reduce((t, k) => t + (k.bekleyenFoto || 0), 0); });
  (fotolar || []).forEach(f => {
    const adaylar = bolumListesi.filter(b => b.program === f.program);
    if (f.anahtar) {
      for (const b of adaylar) {
        const k = b.kayitlar.find(x => x.anahtar === f.anahtar);
        if (k) { k.fotolar = k.fotolar || []; fotoEkle(k.fotolar, { id: f.id, url: f.url, anahtar: f.anahtar, asama: f.asama, tarih: f.tarih }); return; }
      }
      return; // bu dönemde kaydı olmayan çalışmanın fotoğrafı rapora girmez
    }
    const alanda = f.program === 'montessori' && f.alanId ? adaylar.filter(b => b.id === 'm_' + f.alanId) : adaylar;
    alanda.forEach(b => fotoEkle(b.ekFotolar, { id: f.id, url: f.url, anahtar: '', asama: f.asama, tarih: f.tarih, ders: f.ders }));
  });
  bolumListesi.forEach(b => b.kayitlar.forEach(k => {
    k.fotolar = fotoSirala(k.fotolar || []);
    if (!k.fotoUrl && k.fotolar[0]) k.fotoUrl = k.fotolar[0].url;
  }));
  return bolumListesi;
}
// Seçim eski kayıtlarda yalnız çalışma anahtarı (metin), yeni kayıtlarda {anahtar, foto}.
export function secimOku(rapor, bolumId) {
  const v = rapor?.secimler?.[bolumId];
  if (typeof v === 'string') return { anahtar: v, foto: '' };
  if (v && typeof v === 'object') return { anahtar: String(v.anahtar || ''), foto: String(v.foto || '') };
  return { anahtar: '', foto: '' };
}
export function secimYaz(rapor, bolumId, anahtar, foto = '') {
  const secimler = { ...(rapor.secimler || {}) };
  if (!anahtar) delete secimler[bolumId];
  else secimler[bolumId] = foto ? { anahtar, foto } : anahtar;
  return secimler;
}
// Kartta görünecek fotoğraf: öğretmenin seçtiği (hâlâ onaylıysa), yoksa çalışmanın en iyi fotoğrafı.
export function kartFotosu(b, k, secim) {
  if (!k) return '';
  if (secim?.foto) {
    const f = (k.fotolar || []).find(x => x.id === secim.foto || x.url === secim.foto)
      || (b?.ekFotolar || []).find(x => x.id === secim.foto || x.url === secim.foto);
    if (f) return f.url;
  }
  return k.fotoUrl || '';
}
// Önce çocuğun şu anki aşamasının fotoğrafı, yoksa ileriden geriye diğer aşamalar. Yalnız onaylı fotoğraf.
export function enIyiFoto(detay, durum) {
  const as = detay?.asamalar || {};
  const sira = [durum, 'U', 'T', 'S'].filter((x, i, a) => x && a.indexOf(x) === i);
  for (const k of sira) {
    const a = as[k];
    if (a && a.fotoUrl && galeriDurumuOnayli(a.fotoDurum)) return String(a.fotoUrl);
  }
  if (detay?.fotoUrl && galeriDurumuOnayli(detay.fotoDurum) && (!detay.durum || detay.durum === durum)) return String(detay.fotoUrl);
  return '';
}
export function sayac(kayitlar) {
  const s = { S: 0, T: 0, U: 0, n: 0 };
  (kayitlar || []).forEach(k => { if (s[k.durum] != null) { s[k.durum]++; s.n++; } });
  return s;
}
// Tek tıkla doldurma: fotoğraflı kayıtlar içinden en ileri aşama, eşitse en yeni.
// Önce onaylı fotoğraflı kayıtlar; hiç yoksa yazılı kayıt (kazanım cümlesi gelir, fotoğraf yeri boş kalır).
// Her grupta: en ileri aşama, sonra en yeni tarih.
export function otomatikSec(kayitlar) {
  const sirala = l => l.sort((a, b) => (ASAMA[b.durum].sira - ASAMA[a.durum].sira) || String(b.tarih).localeCompare(String(a.tarih)));
  const tum = (kayitlar || []).filter(k => ASAMA[k.durum]);
  const l = sirala(tum.filter(k => k.fotoUrl));
  if (l[0]) return l[0].anahtar;
  return sirala([...tum])[0]?.anahtar || '';
}
export function hazirCumle(ad, k) {
  if (!k) return '';
  const c = basHarfler(k.ders);
  if (k.durum === 'U') return `${ad}, ${c} çalışmasını artık bağımsız ve özenle yapıyor; materyali kendi seçip sonuna kadar tamamlıyor.`;
  if (k.durum === 'T') return `${ad} ${c} çalışmasına sık sık dönüyor ve her tekrarda biraz daha ustalaşıyor.`;
  return `${ad} bu dönem ${c} ile tanıştı; ilk sunumda gösterdiği ilgiyle bir sonraki adıma hazır.`;
}
// Seçili kaydın cümlesi: öğretmen yazdıysa o, yoksa gözlem notu, yoksa hazır cümle.
export function cumle(rapor, bolumId, ad, k) {
  const c = rapor?.cumleler?.[bolumId];
  if (typeof c === 'string') return c;
  return (k && k.not) || hazirCumle(ad, k);
}

// Bölüm listesi: Montessori alanları + diğer programlar (her biri tek bölüm)
export function bolumler(veri) {
  const b = [];
  (veri.montessori || []).forEach(x => b.push({ id: 'm_' + x.alan.id, program: 'montessori', ad: x.alan.ad, renk: x.alan.renk, kayitlar: x.kayitlar }));
  DIGER_PROGRAMLAR.forEach(p => {
    const kayitlar = (veri[p.id] || []).flatMap(x => x.kayitlar);
    b.push({ id: 'p_' + p.id, program: p.id, ad: p.ad, renk: p.renk, kayitlar });
  });
  return b;
}
export function varsayilanRapor({ ogrenciId, ogrenciAd, sinif, donem, yariyil, ogretmenler = '' }, bolumListesi) {
  const ilgi = {};
  bolumListesi.forEach(b => { const s = sayac(b.kayitlar); ilgi[b.id] = Math.min(4, s.T + s.U); });
  return {
    ogrenciId, ogrenciAd, sinif, donem, yariyil: String(yariyil), tur: 'ana', durum: 'taslak',
    secimler: {}, cumleler: {}, profil: {}, ilgi, ozelIlgi: '', mektup: '', guclu: [], destek: [], ev: [],
    ogretmenler, surum: 1
  };
}
export function tekTiklaDoldur(rapor, bolumListesi) {
  const secimler = { ...(rapor.secimler || {}) };
  let n = 0;
  bolumListesi.forEach(b => { const a = otomatikSec(b.kayitlar); if (a) { secimler[b.id] = a; n++; } });
  const cumleler = { ...(rapor.cumleler || {}) };
  bolumListesi.forEach(b => { delete cumleler[b.id]; });
  return { rapor: { ...rapor, secimler, cumleler }, dolanAlan: n };
}
export function raporId(ogrenciId, donem, yariyil) { return `${ogrenciId}__${donem}__${yariyil}`; }

export function otomatikOzet(ad, bolumListesi) {
  const t = bolumListesi.map(b => ({ b, s: sayac(b.kayitlar) }));
  const top = t.reduce((a, x) => ({ n: a.n + x.s.n, U: a.U + x.s.U }), { n: 0, U: 0 });
  if (!top.n) return `${ad} için bu dönem henüz gözlem kaydı bulunmuyor.`;
  const sirali = t.filter(x => x.s.n).sort((a, b) => (b.s.T + 2 * b.s.U) - (a.s.T + 2 * a.s.U));
  const guclu = sirali.slice(0, 2).map(x => x.b.ad);
  const enAz = t.filter(x => x.b.program === 'montessori').sort((a, b) => a.s.n - b.s.n)[0];
  let m = `${ad} bu dönem ${t.filter(x => x.s.n).length} alanda ${top.n} çalışmayla deneyim kazandı; bunlardan ${top.U} tanesini artık bağımsız yapıyor.`;
  if (guclu.length) m += ` En güçlü ilerlemesini ${guclu.join(' ve ')} ${guclu.length > 1 ? 'alanlarında' : 'alanında'} gösterdi.`;
  if (enAz && enAz.b.ad && !guclu.includes(enAz.b.ad)) m += ` ${enAz.b.ad} alanında ikinci dönem yeni sunumlarla daha çok deneyim planlıyoruz.`;
  return m;
}

// ── Grafikler (SVG metin) ──
export function radarSvg(bolumListesi) {
  const n = bolumListesi.length; if (n < 3) return '';
  const W = 420, H = 330, cx = 210, cy = 165, R = 108;
  const pt = (i, r) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; };
  const sayi = bolumListesi.map(b => sayac(b.kayitlar).n), en = Math.max(1, ...sayi);
  let s = '';
  [.25, .5, .75, 1].forEach(f => { s += `<polygon points="${bolumListesi.map((_, i) => pt(i, R * f).join(',')).join(' ')}" fill="none" stroke="#DCE6DE"/>`; });
  bolumListesi.forEach((_, i) => { const [x, y] = pt(i, R); s += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="#DCE6DE"/>`; });
  const v = sayi.map(x => x / en);
  s += `<polygon points="${v.map((f, i) => pt(i, R * Math.max(.04, f)).join(',')).join(' ')}" fill="#4A7C59" fill-opacity=".28" stroke="#2D5E3E" stroke-width="2.5" stroke-linejoin="round"/>`;
  v.forEach((f, i) => { const [x, y] = pt(i, R * Math.max(.04, f)); s += `<circle cx="${x}" cy="${y}" r="4.5" fill="${esc(bolumListesi[i].renk)}" stroke="#fff" stroke-width="1.5"/>`; });
  bolumListesi.forEach((b, i) => {
    const [x, y] = pt(i, R + 20); const c = Math.cos(-Math.PI / 2 + i * 2 * Math.PI / n);
    s += `<text x="${x}" y="${y + 4}" text-anchor="${Math.abs(c) < .2 ? 'middle' : c > 0 ? 'start' : 'end'}">${esc(b.ad)}</text>`;
  });
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Alanlara göre bu dönem çalışılan kazanımlar">${s}</svg>`;
}
export function cicekSvg(bolumListesi, ilgi) {
  const cx = 150, cy = 150, n = bolumListesi.length || 1; let s = '';
  bolumListesi.forEach((b, i) => {
    const lv = Number(ilgi?.[b.id] || 0), len = 26 + lv * 24;
    s += `<ellipse cx="${cx}" cy="${cy - 16 - len / 2}" rx="${12 + lv * 2.5}" ry="${len / 2}" fill="${esc(b.renk)}" fill-opacity="${lv ? .88 : .18}" transform="rotate(${i * 360 / n} ${cx} ${cy})"/>`;
  });
  s += `<circle cx="${cx}" cy="${cy}" r="22" fill="#F2B33D" stroke="#fff" stroke-width="3"/>`;
  return `<svg viewBox="0 0 300 300" role="img" aria-label="İlgi çiçeği">${s}</svg>`;
}

// ── Rapor sayfaları (önizleme ve yazdırma aynı HTML) ──
export const RAPOR_CSS = `
.dr-r{--yesil:#2D5E3E;--yesil2:#4A7C59;color:#1F2D24;font:14px/1.5 "DM Sans",system-ui,sans-serif}
.dr-r h2,.dr-r h3{font-family:Quicksand,"DM Sans",sans-serif;margin:0;letter-spacing:-.01em}
.dr-r p{margin:0}
.dr-pg{background:#fff;padding:14mm 13mm;display:grid;gap:5mm;align-content:start;box-sizing:border-box}
.dr-hd{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:11px;color:#5E6F63;border-bottom:1px solid #E1E9E3;padding-bottom:6px}
.dr-hd b{color:var(--yesil);font-family:Quicksand,sans-serif}
.dr-pg h2{font-size:22px;color:var(--yesil);line-height:1.15}
.dr-pg h3{font-size:15px;color:var(--yesil)}
.dr-s{font-size:11.5px;color:#5E6F63;margin:2px 0 6px}
.dr-cover{display:grid;grid-template-columns:1.2fr 1fr;gap:6mm;align-items:center;background:var(--yesil);color:#fff;border-radius:12px;padding:7mm}
.dr-cover h2{color:#fff;font-size:30px;line-height:1.05}
.dr-cover .k{color:#CFE3D3;margin-top:6px;font-size:13px}
.dr-meta{display:grid;grid-template-columns:auto 1fr;gap:3px 12px;font-size:12.5px;margin-top:12px}
.dr-meta span{color:#A9C9B1}
.dr-fo{position:relative;aspect-ratio:4/3;border-radius:10px;overflow:hidden;background:#3E7550;display:grid;place-items:center}
.dr-fo img,.dr-im img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
.dr-nums{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.dr-nums div{background:#F2F7F3;border-radius:10px;padding:9px}
.dr-nums b{display:block;font:700 24px/1 Quicksand,sans-serif;color:var(--yesil)}
.dr-nums span{font-size:11.5px;color:#4F6255}
.dr-ozet{font-size:13.5px;line-height:1.6;background:#FBF6EC;border-left:4px solid #D9893A;padding:9px 12px;border-radius:0 8px 8px 0}
.dr-two{display:grid;grid-template-columns:1fr 1fr;gap:7mm;align-items:start}
.dr-rad svg{width:100%;max-width:360px;display:block;margin:0 auto}
.dr-rad text{font:600 12px "DM Sans",sans-serif;fill:#2D3B34;paint-order:stroke;stroke:#fff;stroke-width:4px}
.dr-yol{display:grid;gap:6px}
.dr-yol .r{display:grid;grid-template-columns:8em 1fr 2.4em;gap:8px;align-items:center;font-size:12.5px}
.dr-bar{display:flex;height:13px;border-radius:4px;overflow:hidden;background:#EEF2EF}
.dr-bar i{display:block;height:100%}
.dr-yol .n{text-align:right;color:#4F6255}
.dr-lg{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:11.5px;color:#4F6255;margin-top:6px}
.dr-lg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:4px;vertical-align:-1px}
.dr-cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4mm}
.dr-card{min-width:0;border:1px solid #E1E9E3;border-radius:10px;overflow:hidden;break-inside:avoid;page-break-inside:avoid;display:grid;grid-template-rows:auto 1fr}
.dr-im{aspect-ratio:16/10;position:relative;background:#F2F7F3;display:grid;place-items:center;color:#9AB0A0;font-size:12px}
.dr-tag,.dr-st{position:absolute;top:7px;border-radius:999px;padding:2px 9px;font-size:10.5px;font-weight:700}
.dr-tag{left:7px;background:#fff}.dr-st{right:7px;color:#fff}
.dr-tx{padding:8px 10px;display:grid;gap:4px;align-content:start}
.dr-tx b{font-family:Quicksand,sans-serif;font-size:14px}
.dr-kz{font-size:11.5px;color:#4F6255;background:#F4F7F4;border-radius:6px;padding:4px 7px}
.dr-tx p{font-size:12.5px}
.dr-tx small{font-size:10.5px;color:#7A8B80}
.dr-card.genis{grid-column:1/-1;grid-template-columns:1fr 1.25fr;grid-template-rows:auto}
.dr-card.genis .dr-im{aspect-ratio:auto;min-height:32mm}
.dr-card.genis .dr-tx{gap:3px;padding:7px 10px}
.dr-card.genis .dr-tx p{font-size:12px;line-height:1.4}
.dr-card.genis .dr-kz{font-size:10.5px;line-height:1.35;padding:3px 6px}
.dr-pf{display:grid;gap:5px}
.dr-pf .r{display:grid;grid-template-columns:1fr auto;gap:8px;align-items:center;font-size:12.5px;border-bottom:1px dashed #E1E9E3;padding-bottom:4px}
.dr-dots{display:flex;gap:4px;align-items:center}
.dr-dots i{width:12px;height:12px;border-radius:50%;border:2px solid #9DC3A6}
.dr-dots i.on{background:#4A7C59;border-color:#4A7C59}
.dr-dots em{font-style:normal;font-size:11px;color:#4F6255;width:6em;text-align:right}
.dr-cic svg{width:100%;max-width:220px;display:block;margin:0 auto}
.dr-il{display:grid;gap:2px;font-size:12px}
.dr-il div{display:flex;justify-content:space-between;gap:8px}
.dr-il i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:5px}
.dr-mek{font-size:13.5px;line-height:1.65;white-space:pre-line;background:#F7FAF7;border-radius:10px;padding:10px 13px}
.dr-lst ul{margin:4px 0 0;padding-left:18px;display:grid;gap:2px;font-size:13px}
.dr-ev{display:grid;gap:5px;font-size:13px}
.dr-ev div{display:grid;grid-template-columns:16px 1fr;gap:7px}
.dr-ev div:before{content:"✓";color:var(--yesil2);font-weight:700}
.dr-imza{display:grid;grid-template-columns:repeat(3,1fr);gap:10mm;font-size:11.5px;color:#4F6255;text-align:center;margin-top:8mm}
.dr-imza div{border-top:1.2px solid #9DB0A2;padding-top:5px}
.dr-bos{border:1.5px dashed #C9D8CD;border-radius:10px;padding:14px;text-align:center;color:#5E6F63}
.dr-ft{font-size:10.5px;color:#8A9A8E;text-align:right}
.dr-degis{position:absolute;right:7px;bottom:7px;border:0;border-radius:999px;background:rgba(255,255,255,.94);color:#24452F;font:inherit;font-size:11.5px;font-weight:700;padding:6px 11px;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.18)}
.dr-degis:hover{background:#fff;color:#2D5E3E}
.dr-ekle{display:flex;flex-wrap:wrap;gap:6px;margin-top:4mm}
.dr-degis.dr-ekle-b{position:static;box-shadow:none;border:1.5px dashed var(--r,#9DB0A2);color:var(--r,#2D5E3E);background:#fff}
@media print{.dr-degis{display:none!important}}
@media (max-width:640px){.dr-cover,.dr-two,.dr-cards,.dr-card.genis{grid-template-columns:1fr}.dr-nums{grid-template-columns:repeat(2,1fr)}.dr-imza{grid-template-columns:1fr}.dr-pg{padding:16px}}
`;

export function raporSayfalariHtml({ rapor, bolumListesi, ayar, ogrenci = {}, fotoGoster = true, duzenle = false, programOzetleri = {} }) {
  const ad = String(ogrenci.ad || rapor.ogrenciAd || '').split(' ')[0] || 'Çocuğumuz';
  const tamAd = ogrenci.ad || rapor.ogrenciAd || '';
  const donemAd = `${rapor.donem} · ${rapor.yariyil}. Dönem`;
  const tum = bolumListesi.map(b => ({ b, s: sayac(b.kayitlar) }));
  const top = tum.reduce((a, x) => ({ S: a.S + x.s.S, T: a.T + x.s.T, U: a.U + x.s.U, n: a.n + x.s.n }), { S: 0, T: 0, U: 0, n: 0 });
  const fotoSay = bolumListesi.reduce((t, b) => t + b.kayitlar.filter(k => k.fotoUrl).length, 0);
  const secili = b => { const a = secimOku(rapor, b.id).anahtar; return a ? b.kayitlar.find(k => k.anahtar === a) : undefined; };
  const fotoAdr = (b, k) => kartFotosu(b, k, secimOku(rapor, b.id));
  const degis = b => duzenle ? `<button type="button" class="dr-degis" data-degis="${esc(b.id)}">Resmi / çalışmayı değiştir</button>` : '';
  const resim = (k, b) => { const u = fotoGoster ? fotoAdr(b, k) : ''; return (u ? `<img src="${esc(u)}" alt="${esc(k.ders)}" loading="eager">` : `<span>${esc(b.ad)}</span>`) + degis(b); };
  const hd = n => `<div class="dr-hd"><b>${esc(ayar.okulAd || 'Bir Çiçek Koleji Anaokulu')}</b><span>${esc(tamAd)} · ${esc(donemAd)} · ${n}/4</span></div>`;
  const kart = (b, genis, ust = '') => {
    const k = secili(b); if (!k) return '';
    const st = ASAMA[k.durum];
    return `<article class="dr-card${genis ? ' genis' : ''}"><div class="dr-im">${resim(k, b)}<span class="dr-tag" style="color:${esc(b.renk)}">${esc(b.ad)}</span><span class="dr-st" style="background:${st.renk}">${st.ad}</span></div>`
      + `<div class="dr-tx">${ust}<b>${esc(basHarfler(k.ders))}</b>${k.aciklama ? `<p class="dr-kz"><b style="font-size:11.5px">Kazanım:</b> ${esc(k.aciklama)}</p>` : ''}<p>${esc(cumle(rapor, b.id, ad, k))}</p><small>${esc([k.tarih ? 'Gözlem: ' + k.tarih.split('-').reverse().join('.') : '', k.grup].filter(Boolean).join(' · '))}</small></div></article>`;
  };
  const mont = bolumListesi.filter(b => b.program === 'montessori' && secili(b));
  const montBos = duzenle ? bolumListesi.filter(b => b.program === 'montessori' && !secili(b) && b.kayitlar.length) : [];
  const diger = bolumListesi.filter(b => b.program !== 'montessori');
  const kapakB = mont.find(b => fotoAdr(b, secili(b)));
  const kapakUrl = kapakB ? fotoAdr(kapakB, secili(kapakB)) : '';
  const ilgiSira = [...bolumListesi].sort((a, b) => (rapor.ilgi?.[b.id] || 0) - (rapor.ilgi?.[a.id] || 0));
  const ilgiAd = ['—', 'Az', 'Orta', 'Yüksek', 'Çok yüksek'];
  const duz = ayar.duzeyler;

  const p1 = `<section class="dr-pg">
    <div class="dr-cover"><div><h2>${esc(iyelik(ad))} gelişim yolculuğu</h2><div class="k">Dönem sonu gelişim raporu · ${esc(donemAd)}</div>
    <div class="dr-meta"><span>Sınıf</span>${esc(rapor.sinif || ogrenci.sinif || '')}${ogrenci.yas ? `<span>Yaş</span>${esc(ogrenci.yas)}` : ''}<span>Öğretmenler</span>${esc(rapor.ogretmenler || '')}</div></div>
    <div class="dr-fo">${kapakUrl && fotoGoster ? `<img src="${esc(kapakUrl)}" alt="">` : ''}</div></div>
    <div class="dr-nums"><div><b>${top.n}</b><span>çalışmayla deneyim</span></div><div><b>${top.T}</b><span>pekiştirdiği çalışma</span></div><div><b>${top.U}</b><span>bağımsız yaptığı çalışma</span></div><div><b>${fotoSay}</b><span>fotoğraflı gözlem</span></div></div>
    <p class="dr-ozet">${esc(otomatikOzet(ad, bolumListesi))}</p>
    <div class="dr-two"><div class="dr-rad"><h3>Bu dönem en çok nerede çalıştı?</h3><p class="dr-s">Her eksen, ${esc(iyelik(ad))} o alanda çalıştığı kazanım sayısını kendi en yoğun alanına göre gösterir; başka çocuklarla karşılaştırma değildir.</p>${radarSvg(bolumListesi)}</div>
    <div><h3>Çalışmaların aşamaları</h3><p class="dr-s">Çocuk bir çalışmayla önce tanışır, tekrar ederek pekiştirir, sonra bağımsız yapar.</p><div class="dr-yol">${(() => { const en = Math.max(1, ...tum.map(x => x.s.n)); return tum.map(({ b, s }) => `<div class="r"><span>${esc(b.ad)}</span><div class="dr-bar">${['S', 'T', 'U'].map(t => `<i style="width:${s[t] / en * 100}%;background:${ASAMA[t].renk}"></i>`).join('')}</div><span class="n">${s.n}</span></div>`).join(''); })()}</div>
    <div class="dr-lg">${['S', 'T', 'U'].map(t => `<span><i style="background:${ASAMA[t].renk}"></i>${ASAMA[t].ad}</span>`).join('')}</div></div></div>
    <div class="dr-ft">Çalışma sayıları portal ve ZEKY gözlem kayıtlarından otomatik gelir.</div></section>`;
  const p2 = `<section class="dr-pg">${hd(2)}<h2>Montessori sınıfında neler yaptı?</h2><p style="color:#4F6255">Her alandan öğretmenlerinin seçtiği, ${esc(iyelik(ad))} bu dönemki yolculuğunu en iyi anlatan çalışma.</p>
    ${mont.length ? `<div class="dr-cards">${mont.map((b, i) => kart(b, mont.length % 2 === 1 && i === mont.length - 1)).join('')}</div>` : '<div class="dr-bos">Henüz çalışma seçilmedi.</div>'}
    ${montBos.length ? `<div class="dr-ekle">${montBos.map(b => `<button type="button" class="dr-degis dr-ekle-b" data-degis="${esc(b.id)}" style="--r:${esc(b.renk)}">+ ${esc(b.ad)} alanından çalışma ekle</button>`).join('')}</div>` : ''}</section>`;
  const p3 = `<section class="dr-pg">${hd(3)}<h2>Doğada, değerlerde ve yeni bir dilde</h2><p style="color:#4F6255">Orman Okulu, Değerler ve İngilizce programlarından öne çıkanlar.</p>
    <div class="dr-cards">${diger.map(b => secili(b) ? kart(b, true, `<span style="font-size:11px;font-weight:700;color:${esc(b.renk)}">${esc(b.ad)} · ${sayac(b.kayitlar).n} kazanım, ${sayac(b.kayitlar).U} bağımsız</span>${programOzetleri[b.program] ? `<span class="dr-kz" style="display:block">${esc(programOzetleri[b.program])}</span>` : ''}`) : `<div class="dr-bos" style="grid-column:1/-1">${esc(b.ad)}: bu dönem seçilmiş çalışma yok.${programOzetleri[b.program] ? `<br>${esc(programOzetleri[b.program])}` : ''}${duzenle && b.kayitlar.length ? ` <button type="button" class="dr-degis dr-ekle-b" data-degis="${esc(b.id)}" style="--r:${esc(b.renk)}">+ Çalışma seç</button>` : ''}</div>`).join('')}</div>
    <div class="dr-two"><div><h3>Nasıl öğreniyor?</h3><p class="dr-s">Öğretmen gözlemlerine göre; bir sınav ya da sıralama değildir.</p><div class="dr-pf">${ayar.profil.map(([k, t]) => { const v = Number(rapor.profil?.[k] || 0); return `<div class="r"><span>${esc(t)}</span><span class="dr-dots">${[1, 2, 3, 4].map(i => `<i class="${i <= v ? 'on' : ''}"></i>`).join('')}<em>${v ? esc(duz[v - 1] || '') : '—'}</em></span></div>`; }).join('')}</div></div>
    <div class="dr-cic"><h3>İlgi çiçeği</h3><p class="dr-s">Yaprak ne kadar uzunsa, ${esc(ad)} o alana kendiliğinden o kadar çok yöneliyor.</p>${cicekSvg(bolumListesi, rapor.ilgi)}<div class="dr-il">${ilgiSira.slice(0, 4).map(b => `<div><span><i style="background:${esc(b.renk)}"></i>${esc(b.ad)}</span><span>${ilgiAd[rapor.ilgi?.[b.id] || 0]}</span></div>`).join('')}${rapor.ozelIlgi ? `<div><span>Özel ilgileri</span><span style="text-align:right">${esc(rapor.ozelIlgi)}</span></div>` : ''}</div></div></div></section>`;
  const p4 = `<section class="dr-pg">${hd(4)}<h2>Öğretmenlerinden</h2><div class="dr-mek">${esc(rapor.mektup || '')}${rapor.ogretmenler ? '\n\n' + esc(rapor.ogretmenler) : ''}</div>
    <div class="dr-two dr-lst"><div><h3>Güçlü yönleri</h3><ul>${(rapor.guclu || []).map(t => `<li>${esc(t)}</li>`).join('')}</ul></div><div><h3>Birlikte destekleyeceğimiz alanlar</h3><ul>${(rapor.destek || []).map(t => `<li>${esc(t)}</li>`).join('')}</ul></div></div>
    ${(rapor.ev || []).length ? `<div><h3>Evde birlikte yapabilecekleriniz</h3><div class="dr-ev" style="margin-top:4px">${rapor.ev.map(t => `<div><span>${esc(t)}</span></div>`).join('')}</div></div>` : ''}
    <div class="dr-imza"><div>Sınıf Öğretmenleri<br>${esc(rapor.ogretmenler || '')}</div><div>Kurucu Müdür<br>${esc(ayar.kurucuMudurAd || '')}</div><div>Veliler</div></div></section>`;
  return `<div class="dr-r">${p1}${p2}${p3}${p4}</div>`;
}

// Yazdırma belgesi (A4). Sayfalar ayrı kâğıda düşer.
export function raporBelgesiHtml(baslik, govde, ekCss = '') {
  return `<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8"><title>${esc(baslik)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Quicksand:wght@600;700&family=DM+Sans:wght@400;500;700&display=swap" rel="stylesheet">
<style>@page{size:A4;margin:0}html,body{margin:0;background:#fff}${RAPOR_CSS}${ekCss}
.dr-pg{width:210mm;min-height:297mm;page-break-after:always;break-after:page}.dr-pg:last-child{page-break-after:auto}
*{-webkit-print-color-adjust:exact;print-color-adjust:exact}</style></head><body>${govde}</body></html>`;
}

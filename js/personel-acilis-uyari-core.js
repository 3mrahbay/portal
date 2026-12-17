// ══════════════════════════════════════════════════════════════
// PERSONEL AÇILIŞ UYARILARI — saf kararlar (portal + ZEKY ortak)
// Tasarım "13 · Personel açılış uyarıları":
//  • 08:45'ten sonra o gün giriş yoksa: QR ile giriş / Girişi unuttum / İzinliyim
//  • 13:30'dan sonra içerideyse ve o gün mola yoksa: Molayı başlat / hatırlat
// Saatler İstanbul saatine göre. DOM ve Firestore yok; testlenir.
// ══════════════════════════════════════════════════════════════

export const VARSAYILAN_AYAR = Object.freeze({girisSaati: '08:45', molaSaati: '13:30', molaDakika: 30, haftalikMolasizGun: 3, sonHatirlatma: '16:30'});

const GUNLER = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

// İstanbul saatiyle tarih, saat, haftanın günü
export function istanbulZamani(simdi = new Date()) {
  const p = new Intl.DateTimeFormat('en-GB', {timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short', hour12: false}).formatToParts(simdi);
  const g = t => p.find(x => x.type === t)?.value || '';
  const tarih = `${g('year')}-${g('month')}-${g('day')}`;
  const saat = `${g('hour') === '24' ? '00' : g('hour')}:${g('minute')}`;
  const haftaGunu = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(g('weekday'));
  return {tarih, saat, haftaGunu, okulGunu: haftaGunu >= 1 && haftaGunu <= 5};
}
export function gunBasligi(z) {
  const [y, a, g] = z.tarih.split('-').map(Number);
  return `${GUNLER[z.haftaGunu]} ${g} ${AYLAR[a - 1]}`;
}
const dk = s => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : NaN; };
const saatYaz = n => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;

export function hareketSirala(hareketler = []) {
  return [...hareketler].filter(h => h && h.tip).sort((a, b) => new Date(a.zaman) - new Date(b.zaman));
}
export function devamDurumu(hareketler = []) {
  return hareketSirala(hareketler).reduce((d, h) => h.tip === 'giris' || h.tip === 'mola-bitir' ? 'iceride' : h.tip === 'cikis' ? 'disarida' : h.tip === 'mola-basla' ? 'molada' : d, 'disarida');
}
export function ilkGirisSaati(hareketler = []) {
  const g = hareketSirala(hareketler).find(h => h.tip === 'giris');
  return g ? istanbulZamani(new Date(g.zaman)).saat : '';
}

const izinDurum = d => {
  const s = String(d || '').toLocaleLowerCase('tr').replace(/\s+/g, '');
  if (['onaylandi', 'onaylandı', 'onayli', 'onaylı'].includes(s)) return 'onaylandi';
  if (['reddedildi', 'ret', 'iptal', 'iptal_edildi'].includes(s)) return 'kapali';
  return 'bekliyor';
};
// Bugünü kapsayan, reddedilmemiş izin (onaylı ya da bekleyen) var mı?
export function bugunIzinli(izinler = [], tarih) {
  return izinler.some(i => {
    if (izinDurum(i.durum) === 'kapali') return false;
    const bas = i.baslangic || i.gun || '', bit = i.bitis || bas;
    return bas && bas <= tarih && tarih <= bit;
  });
}

export function girisSorusuGerekli({simdi = new Date(), hareketler = [], izinler = [], yanit = null, ayar = VARSAYILAN_AYAR} = {}) {
  const z = istanbulZamani(simdi);
  if (!z.okulGunu || dk(z.saat) < dk(ayar.girisSaati)) return false;
  if (hareketler.some(h => h.tip === 'giris')) return false;
  if (bugunIzinli(izinler, z.tarih)) return false;
  return !yanit?.giris?.secim;
}

export function molaHatirlatmasiGerekli({simdi = new Date(), hareketler = [], yanit = null, ayar = VARSAYILAN_AYAR} = {}) {
  const z = istanbulZamani(simdi);
  if (!z.okulGunu || dk(z.saat) < dk(ayar.molaSaati) || dk(z.saat) > dk(ayar.sonHatirlatma)) return false;
  if (devamDurumu(hareketler) !== 'iceride') return false;
  if (hareketler.some(h => h.tip === 'mola-basla')) return false;
  const m = yanit?.mola;
  if (m?.secim === 'basla') return false;
  if (m?.secim === 'hatirlat' && dk(z.saat) < dk(m.hatirlat)) return false;
  return true;
}

// Şu andan sonraki yarım saatler (en çok 3, son hatırlatma saatine kadar)
export function hatirlatSecenekleri(simdi = new Date(), ayar = VARSAYILAN_AYAR) {
  const n = dk(istanbulZamani(simdi).saat);
  const out = [];
  for (let t = Math.floor(n / 30) * 30 + 30; t <= dk(ayar.sonHatirlatma) && out.length < 3; t += 30) {
    if (t - n >= 15) out.push(saatYaz(t));
  }
  return out;
}

// Haftanın okul günleri (Pazartesi … dün) — mola sayımı için
export function haftaGunleri(simdi = new Date()) {
  const z = istanbulZamani(simdi);
  const [y, a, g] = z.tarih.split('-').map(Number);
  const bugun = Date.UTC(y, a - 1, g);
  const out = [];
  for (let i = (z.haftaGunu + 6) % 7; i >= 1; i--) out.push(new Date(bugun - i * 86400000).toISOString().slice(0, 10));
  return out;
}
// Giriş yapılmış ama mola kaydı olmayan günler
export function molasizGunler(gunlukHareketler = {}) {
  return Object.entries(gunlukHareketler)
    .filter(([, h]) => h.some(x => x.tip === 'giris') && !h.some(x => x.tip === 'mola-basla'))
    .map(([t]) => t).sort();
}

export function gelisSaatiGecerli(saat, simdi = new Date()) {
  const n = dk(saat);
  return Number.isFinite(n) && n >= dk('06:00') && n <= dk(istanbulZamani(simdi).saat);
}

export const KAYIT_ONEMI = 'Giriş, çıkış, mola ve izin kayıtlarınız aylık puantajınızı ve hak edişinizi belirler. Eksik bir giriş o günü eksik gösterebilir; bildirilmeyen bir izin, izin hakkınızın yanlış hesaplanmasına yol açabilir.';

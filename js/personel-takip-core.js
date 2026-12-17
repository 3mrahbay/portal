// ══════════════════════════════════════════════════════════════
// PERSONEL TAKİBİ — saf hesaplar (tasarım "12 · Yönetim › Personel takibi")
// Onayınızı bekleyenler (giriş düzeltme, izin, evrak), bu hafta dikkat
// (mola kaydı olmayan günler, çıkışı eksik günler, süresi dolan / eksik
// evrak) ve özet sayılar. Okuma/yazma yok; testlenir.
// ══════════════════════════════════════════════════════════════
import {gunuHesapla} from './personel-puantaj-core.js?v=1';
import {gerekliEvrakDurumu} from './personel-ozluk-belge-veri.mjs?v=3';

export const KURALLAR = Object.freeze({girisSaati: '08:45', molaSaati: '13:30', haftalikMolasizGun: 3});
const GUNLER = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const AYLAR = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const gunAdi = t => GUNLER[new Date(t + 'T12:00:00Z').getUTCDay()];
export const kisaTarih = t => /^\d{4}-\d{2}-\d{2}$/.test(t || '') ? `${Number(t.slice(8))} ${AYLAR[Number(t.slice(5, 7)) - 1]}` : '';

// Haftanın okul günleri: Pazartesi … bugün (bugün dahil)
export function haftaninGunleri(bugun) {
  const d = new Date(bugun + 'T12:00:00Z');
  const fark = (d.getUTCDay() + 6) % 7;
  const out = [];
  for (let i = fark; i >= 0; i--) {
    const g = new Date(d.getTime() - i * 86400000);
    if (g.getUTCDay() >= 1 && g.getUTCDay() <= 5) out.push(g.toISOString().slice(0, 10));
  }
  return out;
}
export function haftaBasligi(gunler) {
  if (!gunler.length) return '';
  const a = gunler[0], b = gunler.at(-1);
  return a.slice(5, 7) === b.slice(5, 7) ? `${Number(a.slice(8))} – ${kisaTarih(b)}` : `${kisaTarih(a)} – ${kisaTarih(b)}`;
}

const kisiAdi = p => p?.adSoyad || [p?.ad, p?.soyad].filter(Boolean).join(' ') || p?.email || '';
const bekleyenIzin = d => ['bekliyor', 'beklemede', 'onaybekliyor', ''].includes(String(d || '').toLocaleLowerCase('tr'));

// personeller: [{email, adSoyad, rol}] · yanitlar: personelGunlukYanit kayıtları · izinler: izinTalepleri
// puantaj: {tarih: [hareket]} haftanın günleri için · belgeler: {email: [arşiv kaydı]} · evrakListesi
export function takipOzeti({personeller = [], yanitlar = [], izinler = [], puantaj = {}, belgeler = {}, evrakListesi = [], bugun, simdi = new Date(), kurallar = KURALLAR}) {
  const kisiler = personeller.filter(p => p.email && !['kurucu_mudur'].includes(p.rol));
  const ad = email => kisiAdi(personeller.find(p => p.email === email)) || email;
  const onay = [];
  for (const y of yanitlar) {
    if (y?.giris?.duzeltme !== 'bekliyor') continue;
    onay.push({tur: 'giris', email: y.personelEmail, ad: ad(y.personelEmail), tarih: y.tarih, saat: y.giris.gelisSaati || '', id: y.id,
      metin: `${y.tarih === bugun ? 'bugün' : kisaTarih(y.tarih)} ${y.giris.gelisSaati || ''} · "Girişi unuttum" dedi`});
  }
  for (const i of izinler) {
    if (!bekleyenIzin(i.durum) || !i.personelEmail) continue;
    const bas = i.baslangic || i.gun || '', bit = i.bitis || bas;
    onay.push({tur: 'izin', email: i.personelEmail, ad: ad(i.personelEmail), id: i.id,
      metin: [bas ? kisaTarih(bas) + (bit && bit !== bas ? ' – ' + kisaTarih(bit) : '') : '', i.turAd || i.tur || 'İzin'].filter(Boolean).join(' · ')});
  }
  let sureDolacak = 0;
  const eksikEvrak = [];
  const dikkat = [];
  for (const p of kisiler) {
    const liste = belgeler[p.email];
    if (!liste) continue;
    const d = gerekliEvrakDurumu(evrakListesi, liste, bugun);
    for (const s of d.satirlar) {
      if (s.bekleyen) onay.push({tur: 'evrak', email: p.email, ad: kisiAdi(p), id: s.bekleyen.id, metin: `${s.ad} · yükledi`});
    }
    sureDolacak += d.uyarilar.length;
    for (const u of d.uyarilar) {
      dikkat.push({tur: 'evrak-sure', email: p.email, ad: kisiAdi(p), metin: `${u.ad} · ${u.durum === 'gecmis' ? 'süresi doldu' : 'bitiş ' + kisaTarih(u.belge.bitis)}`});
    }
    const eksik = d.satirlar.filter(s => s.zorunlu && ['eksik', 'reddedildi'].includes(s.durum));
    if (eksik.length) {
      eksikEvrak.push(p.email);
      const adlar = eksik.map(s => s.ad.toLocaleLowerCase('tr'));
      dikkat.push({tur: 'evrak-eksik', email: p.email, ad: kisiAdi(p), metin: `${eksik.length} evrak eksik: ${adlar.length > 3 ? adlar.slice(0, 2).join(', ') + ` ve ${adlar.length - 2} evrak daha` : adlar.join(', ')}`});
    }
  }
  // Devam: bugün hariç haftanın günleri
  const gecmisGunler = Object.keys(puantaj).filter(t => t < bugun).sort();
  let molasizKisi = 0;
  for (const p of kisiler) {
    const molasiz = [], cikissiz = [];
    for (const t of gecmisGunler) {
      const h = (puantaj[t] || []).filter(x => String(x.personelEmail || '').toLowerCase() === p.email);
      if (!h.some(x => x.tip === 'giris')) continue;
      if (!h.some(x => x.tip === 'mola-basla')) molasiz.push(t);
      if (gunuHesapla(h, false, simdi).eksikCikis) cikissiz.push(t);
    }
    if (molasiz.length >= kurallar.haftalikMolasizGun) {
      molasizKisi++;
      dikkat.push({tur: 'mola', email: p.email, ad: kisiAdi(p), metin: `Bu hafta ${molasiz.length} gün mola kaydı yok`});
    }
    if (cikissiz.length) {
      dikkat.push({tur: 'cikis', email: p.email, ad: kisiAdi(p), metin: `${cikissiz.length} gün çıkış kaydı yok (${cikissiz.map(gunAdi).join(', ')})`});
    }
  }
  const SIRA = {giris: 0, izin: 1, evrak: 2};
  onay.sort((a, b) => SIRA[a.tur] - SIRA[b.tur] || a.ad.localeCompare(b.ad, 'tr'));
  const DS = {mola: 0, cikis: 1, 'evrak-sure': 2, 'evrak-eksik': 3};
  dikkat.sort((a, b) => DS[a.tur] - DS[b.tur] || a.ad.localeCompare(b.ad, 'tr'));
  return {kpi: {onay: onay.length, sureDolacak, eksikEvrak: eksikEvrak.length, molasiz: molasizKisi}, onay, dikkat, kisiSayisi: kisiler.length};
}

// Giriş düzeltmesinin puantaj kaydı (yönetim onaylayınca yazılır)
export function girisDuzeltmeKaydi({email, ad, tarih, saat, actor}) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tarih) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(saat)) throw new Error('Tarih ya da saat geçersiz.');
  const zaman = new Date(`${tarih}T${saat}:00+03:00`).toISOString();
  const id = `${email}_${tarih}_giris_duzeltme`;
  return {
    id,
    hareket: {personelEmail: email, personelAd: ad, tip: 'giris', zaman, tarih, yontem: 'duzeltme', duzelten: actor, onayli: true},
    iz: {personelEmail: email, personelAd: ad, tarih, tur: 'giris-eklendi', eklenenSaat: saat, aciklama: 'Personel açılış uyarısında "Girişi unuttum" bildirdi; yönetim onayladı.', duzelten: actor}
  };
}

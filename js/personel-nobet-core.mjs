import { gunuHesapla, okulGunu } from './personel-puantaj-core.js?v=2';
import { izinDurumKodu } from './personel-izin-core.js?v=2';

export const NOBET_SAATLERI = {
  sabah: { bas: '08:00', son: '08:30', ad: 'Sabah girişi' },
  aksam: { bas: '17:30', son: '18:00', ad: 'Akşam çıkışı' },
};
export const DEVIR_NEDENLERI = { hastalik: 'Hastalık', rapor: 'Rapor', izin: 'İzin', diger: 'Diğer' };
const saatBicimi = new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const gunBicimi = new Intl.DateTimeFormat('tr-TR', { timeZone: 'UTC', day: 'numeric', month: 'long', weekday: 'long' });
const tarihOku = gun => new Date(gun + 'T12:00:00Z');
export const nobetSaat = tarih => saatBicimi.format(tarih);
export const nobetTarihYaz = gun => gunBicimi.format(tarihOku(gun));
export const nobetEmail = value => String(value || '').trim().toLowerCase();

export function nobetGunEkle(gun, fark) {
  const tarih = tarihOku(gun);
  tarih.setUTCDate(tarih.getUTCDate() + fark);
  return tarih.toISOString().slice(0, 10);
}

export function nobetHaftaBasi(gun) {
  return nobetGunEkle(gun, -((tarihOku(gun).getUTCDay() + 6) % 7));
}

export function haftaSonu(gun) {
  return [0, 6].includes(tarihOku(gun).getUTCDay());
}

export function nobetDuzenlenebilir(gun, simdi = new Date()) {
  const bugun = okulGunu(simdi);
  return gun > bugun || (gun === bugun && nobetSaat(simdi) <= NOBET_SAATLERI.aksam.son);
}

export function sabahKorunur(tarih, simdi = new Date()) {
  return tarih === okulGunu(simdi) && nobetSaat(simdi) > NOBET_SAATLERI.sabah.son;
}

export function nobetIzinCakisiyor(izin, tarih, bolumler) {
  if (izinDurumKodu(izin.durum) !== 'onaylandi') return false;
  const bas = String(izin.baslangic || '').slice(0, 10);
  const son = String(izin.bitis || bas).slice(0, 10);
  if (!bas || tarih < bas || tarih > son) return false;
  if (!izin.baslangicSaat || !izin.bitisSaat) return true;
  return bolumler.some(bolum => {
    const saat = NOBET_SAATLERI[bolum];
    return izin.baslangicSaat <= saat.son && izin.bitisSaat > saat.bas;
  });
}

export function nobetKisiUygun(personel) {
  return Boolean(personel && personel.aktif !== false && !['arsiv', 'pasif'].includes(personel.durum));
}

export function nobetSorumlu(plan, bolum) {
  return bolum === 'sabah' ? plan?.sabah : plan?.gorevli;
}

export function nobetGerceklesen(plan, bolum, hareketler, simdi = new Date()) {
  const gorevli = nobetSorumlu(plan, bolum);
  if (!gorevli) return null;
  const bugun = okulGunu(simdi);
  const ayar = NOBET_SAATLERI[bolum];
  const bugunMu = plan.tarih === bugun;
  const gun = gunuHesapla(hareketler.filter(k => nobetEmail(k.personelEmail) === gorevli.email && k.tarih === plan.tarih), bugunMu, simdi);
  const kayit = bolum === 'sabah' ? gun.giris : (gun.durum === 'disarida' ? gun.cikis : null);
  const saat = kayit ? nobetSaat(kayit) : '';
  const gecti = plan.tarih < bugun || (bugunMu && nobetSaat(simdi) > ayar.son);
  if (!saat) return { saat, ad: gecti ? 'Kayıt eksik' : 'Bekleniyor', sinif: gecti ? 'uyari' : 'bekliyor' };
  if (saat < ayar.bas) return { saat, ad: bolum === 'sabah' ? 'Erken giriş' : 'Erken çıkış', sinif: 'uyari' };
  if (saat > ayar.son) return { saat, ad: bolum === 'sabah' ? 'Geç giriş' : 'Geç çıkış', sinif: 'uyari' };
  return { saat, ad: 'Zamanında', sinif: 'uygun' };
}

export function nobetPlanDegisikligi({ tarih, onceki, surum, kisi, kapali, neden, id, simdi = new Date() }) {
  if (!nobetDuzenlenebilir(tarih, simdi)) throw new Error('Bu nöbet günü düzenlemeye kapandı.');
  if ((onceki?.surum ?? 0) !== surum) throw new Error('Plan başka bir işlemle değişti. Güncel planı açıp tekrar deneyin.');
  const sabahKalir = sabahKorunur(tarih, simdi);
  if (kapali && sabahKalir) throw new Error('Sabah nöbet saati geçtikten sonra gün kapatılamaz.');
  if (kapali ? onceki?.kapali : onceki?.gorevli?.email === kisi?.email) throw new Error('Nöbet planı zaten bu durumda.');
  if (!kapali && !kisi?.email) throw new Error('Bir personel seçin.');
  const devredildi = Boolean(onceki?.gorevli && !kapali);
  if (devredildi && !Object.hasOwn(DEVIR_NEDENLERI, neden)) throw new Error('Devir nedenini seçin.');
  return {
    tarih, kapali, gorevli: kapali ? null : kisi,
    sabah: kapali ? null : sabahKalir ? onceki?.sabah ?? null : kisi,
    surum: surum + 1, sonIslemId: id,
  };
}

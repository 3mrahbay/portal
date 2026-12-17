// ══════════════════════════════════════════════════════════════
// VELİ KATILIMI › DESTEK GEREKEBİLİR — saf kararlar
// Tasarım "14 · Yönetim › Veli katılımı › Destek gerekebilir".
// Bir sorun olduğu anlamına gelmez; veliye otomatik bir şey gönderilmez.
// Kaynak: veliKatilim (özet) + veliKatilimAkisi (bu ayın ekran olayları).
// ══════════════════════════════════════════════════════════════

export const DESTEK_KURALLARI = Object.freeze({sozlesmeAylik: 3, odemelerAylik: 3, girisYokGun: 7, gizleGun: 30});
const kucuk = s => String(s || '').trim().toLowerCase();
const zamanMs = z => z == null ? 0 : typeof z.toMillis === 'function' ? z.toMillis() : typeof z.seconds === 'number' ? z.seconds * 1000 : Date.parse(z) || 0;

// Aktif öğrencilerden aile listesi: [{ogrenciId, ogrenciAd, sinif, veliler:[{eposta, ad, rol, tel}], gecikmis}]
export function aileler(ogrenciler = [], ayarlar = {}, {aktifMi = () => true, gecikmisMi = () => false} = {}) {
  return ogrenciler.filter(o => aktifMi(o, ayarlar[o.id])).map(o => {
    const a = ayarlar[o.id] || {};
    const veliler = [['anne', a.anne], ['baba', a.baba]].filter(([, v]) => v && (v.eposta || v.adSoyad))
      .map(([rol, v]) => ({rol, eposta: kucuk(v.eposta), ad: v.adSoyad || '', tel: v.cepTel || ''}));
    return {ogrenciId: o.id, ogrenciAd: a.ogrenci?.adSoyad || o.ogrenciAdSoyad || 'Öğrenci', sinif: a.kayit?.sinif || o.sinif || '', veliler, gecikmis: !!gecikmisMi(o, a)};
  });
}

// Bu ayın akışından veli başına ekran açma sayıları: {eposta: {sozlesme: n, odemeler: n}}
export function ayinEkranSayilari(akis = [], ayBasi) {
  const bas = zamanMs(ayBasi);
  const out = {};
  for (const e of akis) {
    if (e?.tur !== 'ekran' || zamanMs(e.zaman) < bas) continue;
    const k = kucuk(e.eposta);
    if (!k) continue;
    (out[k] ||= {})[e.ekran] = (out[k][e.ekran] || 0) + 1;
  }
  return out;
}

const VELI_EK = {anne: 'annesi', baba: 'babası'};
export function destekListesi({aileListesi = [], ozetler = {}, sayilar = {}, isaretler = {}, simdi = Date.now(), kurallar = DESTEK_KURALLARI} = {}) {
  const gizli = anahtar => {
    const z = zamanMs(isaretler[anahtar]?.zaman);
    return z && simdi - z < kurallar.gizleGun * 86400000;
  };
  const satirlar = [];
  for (const f of aileListesi) {
    for (const v of f.veliler) {
      if (!v.eposta) continue;
      const s = sayilar[v.eposta] || {};
      const kim = `${f.ogrenciAd} · ${VELI_EK[v.rol] || 'velisi'}`;
      if ((s.sozlesme || 0) >= kurallar.sozlesmeAylik) {
        satirlar.push({tur: 'sozlesme', etiket: 'Sözleşme', anahtar: `sozlesme__${v.eposta}`, kim, aile: f, veli: v,
          metin: `Sözleşme ve belgeler bölümünü bu ay ${s.sozlesme} kez açtı`});
      }
      if ((s.odemeler || 0) >= kurallar.odemelerAylik) {
        satirlar.push({tur: 'odeme', etiket: 'Ödemeler', anahtar: `odeme__${v.eposta}`, kim, aile: f, veli: v,
          metin: `Ödemeler sayfasını bu ay ${s.odemeler} kez açtı${f.gecikmis ? ' · bir ödemesi gecikmiş' : ''}`});
      }
    }
    // Ailede hesabı olan herkes 7+ gündür girmediyse (daha önce girmiş olmak şartıyla)
    const hesapli = f.veliler.filter(v => v.eposta);
    const sonlar = hesapli.map(v => zamanMs(ozetler[v.eposta]?.sonGorulme));
    if (hesapli.length && sonlar.some(Boolean)) {
      const enSon = Math.max(...sonlar);
      const gun = Math.floor((simdi - enSon) / 86400000);
      if (gun >= kurallar.girisYokGun) {
        const ana = hesapli[sonlar.indexOf(enSon)];
        satirlar.push({tur: 'giris', etiket: 'Giriş yok', anahtar: `giris__${f.ogrenciId}`, aile: f, veli: ana,
          kim: `${f.ogrenciAd} · ${hesapli.length > 1 ? 'iki veli de' : VELI_EK[hesapli[0].rol] || 'velisi'}`,
          metin: `${gun} gündür portala ve ZEKY'ye girmedi`});
      }
    }
  }
  const SIRA = {sozlesme: 0, odeme: 1, giris: 2};
  return satirlar.filter(s => !gizli(s.anahtar)).sort((a, b) => SIRA[a.tur] - SIRA[b.tur] || a.kim.localeCompare(b.kim, 'tr'));
}

export function ayBaslangici(simdi = new Date()) {
  const p = new Intl.DateTimeFormat('en-CA', {timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit'}).formatToParts(simdi);
  const y = p.find(x => x.type === 'year').value, m = p.find(x => x.type === 'month').value;
  return new Date(`${y}-${m}-01T00:00:00+03:00`);
}

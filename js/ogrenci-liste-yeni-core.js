// ══════════════════════════════════════════════════════════════
// ÖĞRENCİLER LİSTESİ (yeni görünüm) · saf hesaplar
// --------------------------------------------------------------
// Satır modeli (yaş/ay, anne-baba, ücret özeti), sınıf rengi ve Excel
// sayfaları. Okuma/yazma yok; yalnız bellekteki kayıtlardan hesaplar.
// Ücret özeti ortak ödeme planından (js/finans/core.js odemePlani) gelir:
// peşin, kısmi peşin, ücretsiz/mahsup ve tahsilat hareketleri dahil.
// Yalnız aidat kalemleri sayılır; "diğer" ücretler (kırtasiye, kıyafet,
// servis) bu listede yoktur.
// ══════════════════════════════════════════════════════════════
import { odemePlani } from './finans/core.js?v=291';
import { dogumTakvimi } from './ogrenci-liste-core.js?v=170';

const metin = v => typeof v === 'string' ? v.trim() : typeof v === 'number' && Number.isFinite(v) ? String(v) : '';
const nesne = v => v && typeof v === 'object' && !Array.isArray(v);

// Telefon ve ücret görünürlüğü (portalın mevcut yetki kurallarıyla aynı):
// veli iletişimi kurucu müdür + müdür, aidat ayrıca muhasebe.
export function telefonGorebilir(state) {
  return state?.isAdmin === true || ['kurucu_mudur', 'mudur'].includes(state?.rol);
}
export function ucretGorebilir(state) {
  return state?.isAdmin === true || ['kurucu_mudur', 'mudur', 'muhasebe'].includes(state?.rol);
}

// Yeni görünüm: bayrak açıksa herkese (yönetim + muhasebe), kapalıyken
// yalnız "dene" diyen kurucu müdüre. tercih: '1' (dene) | '0' (eski) | ''.
export function yeniListeDenenebilir(state) {
  return state?.isAdmin === true || state?.rol === 'kurucu_mudur';
}
export function yeniListeAcik(state, bayrakAcik, tercih) {
  if (!ucretGorebilir(state)) return false;
  if (tercih === '0') return false;
  if (bayrakAcik === true) return true;
  return tercih === '1' && yeniListeDenenebilir(state);
}

// "4 yaş 2 ay" ve toplam ay ("50 ay")
export function yasBilgisi(dogumDegeri, bugunIso) {
  const d = dogumTakvimi(dogumDegeri), b = dogumTakvimi(bugunIso);
  if (!d || !b || d.iso > b.iso) return { ay: null, yas: '', ayMetni: '', dogum: '' };
  const ay = (b.year - d.year) * 12 + b.month - d.month - (b.day < d.day ? 1 : 0);
  return {
    ay,
    yas: `${Math.floor(ay / 12)} yaş ${ay % 12} ay`,
    ayMetni: `${ay} ay`,
    dogum: `${String(d.day).padStart(2, '0')}.${String(d.month).padStart(2, '0')}.${d.year}`
  };
}

// Anne/baba: dönem kaydı önce, yoksa ana kayıttaki veli1/veli2 (öğrenci
// kartının Veli sekmesiyle aynı yedek sırası).
export function veliBilgisi(o = {}, donem = {}) {
  const anne = nesne(donem?.anne) ? donem.anne : {}, baba = nesne(donem?.baba) ? donem.baba : {};
  return {
    anne: { ad: metin(anne.adSoyad) || metin(o.veli1AdSoyad), tel: metin(anne.cepTel) || metin(o.veli1Telefon) },
    baba: { ad: metin(baba.adSoyad) || metin(o.veli2AdSoyad), tel: metin(baba.cepTel) || metin(o.veli2Telefon) }
  };
}

// Telefonu "0532 418 27 90" biçimine getirir; tanınmayanı olduğu gibi bırakır.
export function telefonYaz(tel) {
  const ham = metin(tel), r = ham.replace(/\D/g, '');
  const n = r.length === 12 && r.startsWith('90') ? '0' + r.slice(2) : r.length === 10 && r.startsWith('5') ? '0' + r : r;
  return n.length === 11 && n.startsWith('05') ? `${n.slice(0, 4)} ${n.slice(4, 7)} ${n.slice(7, 9)} ${n.slice(9)}` : ham;
}
export function telefonLinki(tel) {
  const r = metin(tel).replace(/[^\d+]/g, '');
  return r.length >= 10 ? `tel:${r}` : '';
}

// Aidat özeti: yalnız aidat kalemleri (diğer ücretler hariç)
export function ucretOzeti(donem, now = new Date()) {
  const a = donem?.aidatAyarlari || {};
  const p = odemePlani(donem || null, now);
  const aidat = p.satirlar.filter(r => !String(r.id).startsWith('diger-'));
  const toplam = Math.round(aidat.reduce((s, r) => s + (Number(r.beklenen) || 0) * 100, 0)) / 100;
  const odenen = Math.round(aidat.reduce((s, r) => s + Math.min(Number(r.odenen) || 0, Number(r.beklenen) || 0) * 100, 0)) / 100;
  const gecikmis = aidat.some(r => r.gecikmis);
  const ucretsiz = p.ucretsiz?.kapsam === 'tam' ? (p.ucretsiz.tur === 'mahsup' ? 'Mahsup' : 'Ücretsiz') : '';
  const aylik = Number(a.aylikAidat) || 0;
  const yuzde = toplam > 0 ? Math.min(100, Math.round(odenen / toplam * 100)) : (ucretsiz ? 100 : 0);
  return { aylik, toplam, odenen, yuzde, gecikmis, ucretsiz, ayarEksik: !ucretsiz && !(aylik > 0) && aidat.length === 0 };
}

export function tl(n) {
  return `${Math.round(Number(n) || 0).toLocaleString('tr-TR')} TL`;
}

// Sınıf rengi: çiçek adına göre sabit; tanınmayan sınıflar sırayla paletten.
const RENKLER = {
  yasemin: { zemin: '#FDE7EF', yazi: '#A23B62' },
  mimoza: { zemin: '#FCEFC7', yazi: '#8A5A00' },
  lavanta: { zemin: '#EDE8F8', yazi: '#5B3FA8' },
  ilk: { zemin: '#DCFCE7', yazi: '#15803D' }
};
const YEDEK = [
  { zemin: '#E0F3F5', yazi: '#0E6F7E' }, { zemin: '#FBE9E0', yazi: '#B4532A' },
  { zemin: '#E8ECFB', yazi: '#2B3674' }, { zemin: '#F1F2F7', yazi: '#4A5169' }
];
export function sinifRengi(ad = '', sira = 0) {
  const k = metin(ad).toLocaleLowerCase('tr');
  if (k.includes('yasemin')) return RENKLER.yasemin;
  if (k.includes('mimoza')) return RENKLER.mimoza;
  if (k.includes('lavanta')) return RENKLER.lavanta;
  if (k.includes('ilk adım') || k.includes('ilk adim')) return RENKLER.ilk;
  return YEDEK[Math.abs(sira) % YEDEK.length];
}
export function sinifKisaAd(ad = '') {
  return metin(ad).replace(/\s*Sınıfı\s*$/i, '').replace(/\s*Çiçekleri\s*$/i, '');
}

// Bir öğrencinin satır modeli
export function satirModeli(o, donem, { bugunIso, sinif = '', program = '', now = new Date() } = {}) {
  const kimlik = nesne(donem?.ogrenci) ? donem.ogrenci : {};
  const yas = yasBilgisi(metin(kimlik.dogumTarihi) || metin(o?.dogumTarihi), bugunIso);
  const v = veliBilgisi(o, donem);
  return {
    id: String(o?.id || ''),
    ad: metin(kimlik.adSoyad) || metin(o?.ogrenciAdSoyad) || '—',
    tc: metin(kimlik.tcKimlik) || metin(o?.tcKimlik),
    ...yas, sinif: metin(sinif), program: metin(program),
    anne: v.anne, baba: v.baba,
    ucret: ucretOzeti(donem, now)
  };
}

// Excel sayfaları. kapsam: 'gorunen' | 'tumu' | 'sinif' (her sınıf ayrı sayfa)
export function excelSayfalari(modeller, { kapsam = 'gorunen', telefon = false, ucret = false } = {}) {
  const basliklar = ['Sıra No', 'Ad Soyad', 'Doğum Tarihi', 'Yaş', 'Ay', 'Sınıf', 'Program', 'Anne'];
  const gen = [8, 28, 14, 14, 8, 22, 12, 26];
  if (telefon) { basliklar.push('Anne Tel'); gen.push(16); }
  basliklar.push('Baba'); gen.push(26);
  if (telefon) { basliklar.push('Baba Tel'); gen.push(16); }
  if (ucret) { basliklar.push('Aylık Ücret', 'Ödenen', 'Yıllık Eğitim', 'Ödeme %', 'Durum'); gen.push(14, 14, 14, 10, 14); }
  const satir = (m, i) => {
    const r = [i + 1, m.ad, m.dogum || '', m.yas || '', m.ay ?? '', m.sinif || '', m.program || '', m.anne.ad || ''];
    if (telefon) r.push(telefonYaz(m.anne.tel));
    r.push(m.baba.ad || '');
    if (telefon) r.push(telefonYaz(m.baba.tel));
    if (ucret) {
      const u = m.ucret;
      r.push(u.ucretsiz || (u.aylik ? tl(u.aylik) : ''), tl(u.odenen), u.ucretsiz ? '' : tl(u.toplam), u.toplam ? `%${u.yuzde}` : '',
        u.gecikmis ? 'Gecikmiş' : u.ayarEksik ? 'Ayarı eksik' : u.ucretsiz || '');
    }
    return r;
  };
  const sirali = [...modeller].sort((a, b) => a.sinif.localeCompare(b.sinif, 'tr') || a.ad.localeCompare(b.ad, 'tr'));
  if (kapsam !== 'sinif') return [{ ad: 'Öğrenci Listesi', basliklar, genislikler: gen, satirlar: sirali.map(satir) }];
  const gruplar = new Map();
  for (const m of sirali) {
    const k = m.sinif || 'Sınıfı yok';
    if (!gruplar.has(k)) gruplar.set(k, []);
    gruplar.get(k).push(m);
  }
  const kullanilan = new Set();
  return [...gruplar].map(([ad, liste]) => {
    let s = ad.replace(/[\[\]:*?/\\]/g, ' ').trim().slice(0, 31) || 'Sınıf';
    for (let n = 2; kullanilan.has(s.toLocaleLowerCase('tr')); n++) s = `${s.slice(0, 27)} (${n})`;
    kullanilan.add(s.toLocaleLowerCase('tr'));
    return { ad: s, basliklar, genislikler: gen, satirlar: liste.map(satir) };
  });
}

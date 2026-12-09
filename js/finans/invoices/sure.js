// ═══════════════════════════════════════════════════════════════
// FATURA SÜRESİ VE MÜKERRER KORUMASI — saf hesap, ağa/kayda dokunmaz
// VUK 231/5: fatura, hizmetin yapıldığı/teslimden itibaren en geç 7 gün içinde
// düzenlenir. Okul kuralı (4 Ara 2026): fatura tarihi bugünden en fazla 7 gün
// geriye seçilebilir, daha eskisine ve ileri tarihe izin verilmez.
// Günler Europe/Istanbul takvimine göre sayılır. Kesim adımı (API) bu
// kontrolü SUNUCU saatiyle yeniden yapmalıdır; tarayıcı saati esas değildir.
// ═══════════════════════════════════════════════════════════════
import {bugun} from '../core.js?v=290';

export const YASAL_GUN = 7;
const TARIH = /^\d{4}-\d{2}-\d{2}$/;
const gunNo = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 86400000;
const tarihYaz = n => new Date(n * 86400000).toISOString().slice(0, 10);
const gecerli = s => TARIH.test(s || '') && tarihYaz(gunNo(s)) === s;

export function faturaTarihAraligi(now = new Date()) {
  const b = bugun(now);
  return {enErken: tarihYaz(gunNo(b) - YASAL_GUN), enGec: b};
}

// Seçilen fatura tarihi kesilebilir mi? {ok, hata}
export function faturaTarihiKontrol(tarih, now = new Date()) {
  if (!gecerli(tarih)) return {ok: false, hata: 'Fatura tarihi geçersiz.'};
  const {enErken, enGec} = faturaTarihAraligi(now);
  if (tarih > enGec) return {ok: false, hata: 'İleri tarihli fatura kesilemez.'};
  if (tarih < enErken) return {ok: false, hata: `Fatura tarihi en fazla ${YASAL_GUN} gün geriye seçilebilir (en erken ${trTarih(enErken)}).`};
  return {ok: true, hata: ''};
}

// Kesim süresi (Emrah Bay / mali müşavir, 4 Ara 2026; düzeltme aynı gün):
// • Aylık kalem (kalemId "YYYY-AA"): HİZMET AYI esas alınır; o ayın faturası en geç
//   bir sonraki ayın 7'sine kadar kesilir (ekim → 7 kasım). Ödeme geç gelse de son gün
//   değişmez (4 Aralık'ta ödenen kasım aidatının son günü 7 Aralık'tır).
// • Ay dışı kalemler (peşinat, kıyafet, kırtasiye vb.): hizmet/teslim ayı bilinmediği için
//   en sıkı okuma kullanılır: tahsilat tarihinden itibaren 7 gün (VUK 231/5). Teslim
//   tarihi farklıysa mali müşavirle teyit edilir.
// Süre geçerse fatura yine kesilir; tarih yalnızca bugün ile 7 gün öncesi arasında seçilebilir.
const AY = /^\d{4}-(0[1-9]|1[0-2])$/;
function sonrakiAyinYedisi(ay) {
  const y = +ay.slice(0, 4), m = +ay.slice(5, 7);
  return `${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, '0')}-07`;
}
export function kesimSuresi(kaynakTarih, now = new Date(), kalemId = '') {
  const kalemAy = AY.test(kalemId || '') ? kalemId : '';
  let sonGun, esas, ay = '';
  if (kalemAy) { ay = kalemAy; sonGun = sonrakiAyinYedisi(kalemAy); esas = 'hizmet_ayi'; }
  else if (gecerli(kaynakTarih)) { sonGun = tarihYaz(gunNo(kaynakTarih) + YASAL_GUN); esas = 'tahsilat'; }
  else return {durum: 'tarih_yok', sonGun: '', kalan: null, ay: '', esas: ''};
  const kalan = gunNo(sonGun) - gunNo(bugun(now));
  return {durum: kalan < 0 ? 'doldu' : kalan <= 2 ? 'yaklasiyor' : 'acik', sonGun, kalan, ay, esas};
}
export function sureEsasMetni(s) {
  if (s?.esas === 'hizmet_ayi') return `Hizmet ayı ${kalemDonemi(s.ay)} → son gün ${trTarih(s.sonGun)}`;
  if (s?.esas === 'tahsilat') return `Ay dışı kalem: tahsilattan itibaren 7 gün → son gün ${trTarih(s.sonGun)} (teslim tarihi farklıysa mali müşavire danışın)`;
  return 'Tarih yok: son gün hesaplanamadı';
}

export function trTarih(s) {
  if (!gecerli(s)) return '';
  return new Date(s + 'T12:00:00Z').toLocaleDateString('tr-TR', {day: 'numeric', month: 'short', timeZone: 'UTC'});
}

export function sureMetni(s) {
  if (s.durum === 'tarih_yok') return 'Tahsilat tarihi yok';
  if (s.durum === 'doldu') return `Gecikti · son gün ${trTarih(s.sonGun)} idi`;
  if (s.kalan === 0) return 'Bugün son gün';
  return `Son gün ${trTarih(s.sonGun)} · ${s.kalan} gün kaldı`;
}

// ── "İşbaşı'nda zaten kesildi" kaydı: mevcut taslak kuralları değişmeden,
// gerekçeli istisna (requirement:'excluded') + okunur gerekçe metni olarak saklanır.
const ONEK = "İşbaşı'nda kesildi";
export function mevcutFaturaGerekcesi({no, tarih, not = ''}) {
  const n = String(no || '').trim(), t = String(tarih || '').trim(), x = String(not || '').trim();
  if (!n || n.length > 60) throw Error('İşbaşı fatura numarasını girin.');
  if (!gecerli(t)) throw Error('İşbaşı fatura tarihini girin.');
  return `${ONEK} · No: ${n} · Tarih: ${t}${x ? ' · ' + x : ''}`.slice(0, 500);
}
export function mevcutFatura(decision) {
  if (decision?.requirement !== 'excluded') return null;
  const m = String(decision.reason || '').match(/^İşbaşı'nda kesildi · No: (.+?) · Tarih: (\d{4}-\d{2}-\d{2})(?: · (.*))?$/s);
  return m ? {no: m[1], tarih: m[2], not: m[3] || ''} : null;
}

// ── Mükerrer uyarısı: aynı öğrenci + aynı ödeme kalemi (ay) için birden fazla
// "fatura kesilecek" ya da "İşbaşı'nda kesildi" kaydı. Taksitli ödemede bilinçli
// olabilir; bu yüzden taslakta uyarıdır, kesim adımında engel olacaktır.
export function mukerrerUyarilari(rows) {
  const gruplar = new Map();
  for (const d of rows) {
    const p = d.decision || {};
    const etkin = p.requirement === 'required' || !!mevcutFatura(p);
    if (!etkin || !d.source?.ogrenciId || !d.source?.kalemId) continue;
    const k = d.source.ogrenciId + '|' + d.source.donem + '|' + d.source.kalemId;
    if (!gruplar.has(k)) gruplar.set(k, []);
    gruplar.get(k).push(d);
  }
  const uyarilar = new Map();
  for (const tumu of gruplar.values()) {
    // Düzeltmeyle (iptal/iade) işaretlenen yanlış fatura mükerrer sayılmaz
    const duzeltilen = new Set(tumu.map(d => d.decision?.correction?.wrongNo).filter(Boolean));
    const liste = tumu.filter(d => !duzeltilen.has(mevcutFatura(d.decision)?.no));
    if (liste.length < 2) continue;
    const kesilmis = liste.filter(d => mevcutFatura(d.decision));
    for (const d of liste) {
      const digerKesilmis = kesilmis.filter(x => x.id !== d.id);
      uyarilar.set(d.id, digerKesilmis.length
        ? `Bu öğrenci ve ay için İşbaşı'nda kesilmiş fatura var (No: ${digerKesilmis.map(x => mevcutFatura(x.decision).no).join(', ')}). Mükerrer olabilir.`
        : `Aylık ödeme için tek fatura kesilir; bu öğrenci ve ay için ${liste.length} fatura kaydı var. Mükerrer olabilir.`);
    }
  }
  return uyarilar;
}

// "2026-11" ödeme kalemini "Kasım 2026" hizmet dönemine çevirir
export function kalemDonemi(kalemId) {
  const m = String(kalemId || '').match(/^(\d{4})-(0[1-9]|1[0-2])$/);
  if (!m) return '';
  const ay = new Date(Date.UTC(+m[1], +m[2] - 1, 15)).toLocaleDateString('tr-TR', {month: 'long', timeZone: 'UTC'});
  return ay.charAt(0).toLocaleUpperCase('tr') + ay.slice(1) + ' ' + m[1];
}

// ── Varsayılanlar (İşbaşı hesabındaki tanımlar, 4 Ara 2026)
export const VARSAYILAN_KDV = 10;
export const KDV_SECENEKLERI = [1, 8, 10, 18, 20];
// İşbaşı ürün/hizmet kodları: B00006 "Eğitim Bedeli" (%10), 40512467 "Kırtasiye Bedeli" (%10)
export function varsayilanUrunKodu(item) {
  const x = String(item || '').toLocaleLowerCase('tr');
  if (/kırtasiye/.test(x)) return '40512467';
  if (/eğitim|aidat|öğrenim/.test(x)) return 'B00006';
  return '';
}
export const URUN_ADLARI = {B00006: 'Eğitim Bedeli', '40512467': 'Kırtasiye Bedeli'};

// Eski faturalar: İşbaşı'ndaki faturalar Ocak 2025'ten itibaren eşleştirilir/aktarılır.
export const ESKI_FATURA_BASLANGIC = '2025-01-01';

// Yanlış kesilen fatura: iki düzeltme yolu da seçilebilir (Emrah Bay, 4 Ara 2026)
export const DUZELTME_YOLLARI = {cancel: 'İptal', return: 'İade faturası'};

// Taslakta düzenlenebilen tahsilat alanları (kısmi ödeme vb.). Kaynak kayıt değişmez;
// yalnız faturaya yansır ve kaynaktan farkı listede gösterilir.
export function tutarCoz(metin) {
  let x = String(metin ?? '').replace(/[\s₺TL]/gi, '');
  if (!x) return null;
  if (x.includes(',')) x = x.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(x)) x = x.replace(/\./g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(x)) return null;
  const minor = Math.round(Number(x) * 100);
  return Number.isSafeInteger(minor) && minor > 0 ? minor : null;
}
export function tahsilatTarihiHatasi(tarih, now = new Date()) {
  if (!gecerli(tarih)) return 'Tahsilat tarihi geçersiz.';
  if (tarih > bugun(now)) return 'Tahsilat tarihi ileri bir gün olamaz.';
  if (tarih < ESKI_FATURA_BASLANGIC) return 'Tahsilat tarihi Ocak 2025\'ten eski olamaz.';
  return '';
}

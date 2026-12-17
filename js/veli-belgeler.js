// ══════════════════════════════════════════════════════════════
// VELİ › Belgelerim (tasarım "8 · Veli ekranı › Belgelerim")
// Sözleşme: okulun "Veliye göster" ile yayımladığı imzasız kopya
// (sözleşme + ödeme planı). Kopya dönem belgesinde
// veliBelgeleri.sozlesme alanında durur; veli yalnız okur. İmzalı asıl
// nüsha okulda kalır. Logolar kopyaya gömülmez (belge boyutu), açarken
// geri konur. Faturalar ve formlar sonraki adımda.
// Saf fonksiyonlar; okuma/yazma çağıran tarafta.
// ══════════════════════════════════════════════════════════════

export const LOGO_OKUL_YER = '__BCKA_LOGO_OKUL__';
export const LOGO_MEB_YER = '__BCKA_LOGO_MEB__';
export const KOPYA_SINIRI = 600000; // karakter; dönem belgesi 1 MB sınırının altında kalsın

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export function trTarih(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
  return m ? `${Number(m[3])} ${AYLAR[Number(m[2]) - 1]} ${m[1]}` : '';
}

const tumunuDegistir = (s, a, b) => a ? String(s).split(a).join(b) : String(s);

// Yönetim: çıktı gövdesinden veliye gidecek kopyayı hazırlar
export function sozlesmeKopyasi(govde, {logoOkul = '', logoMeb = '', yayinlayan = '', kaynakGuncellendi = '', now = new Date()} = {}) {
  let g = tumunuDegistir(govde, logoOkul, LOGO_OKUL_YER);
  g = tumunuDegistir(g, logoMeb, LOGO_MEB_YER);
  if (!g.trim()) throw new Error('Sözleşme içeriği boş');
  if (g.length > KOPYA_SINIRI) throw new Error('Sözleşme kopyası çok büyük');
  return {govde: g, planDahil: g.includes('plan-sayfa'), tarih: now.toISOString(), yayinlayan, kaynakGuncellendi: kaynakGuncellendi || '', surum: 1};
}

// Veli: kopyadan açılacak gövde (logolar geri)
export function kopyaGovdesi(kopya, {logoOkul = '', logoMeb = ''} = {}) {
  if (!kopya?.govde) return '';
  return tumunuDegistir(tumunuDegistir(kopya.govde, LOGO_OKUL_YER, logoOkul), LOGO_MEB_YER, logoMeb);
}

// Yönetim kartı: veliye gösterilen kopyanın durumu
export function kopyaDurumu(kopya, kayitGuncellendi) {
  if (!kopya?.govde) return {durum: 'yok', metin: 'Veli bu sözleşmeyi henüz göremiyor.'};
  const tarih = trTarih(kopya.tarih);
  if (kayitGuncellendi && kopya.kaynakGuncellendi && String(kayitGuncellendi) > String(kopya.kaynakGuncellendi)) {
    return {durum: 'eski', metin: `Veli ${tarih} tarihli kopyayı görüyor. Kayıt sonradan değişti; kopyayı güncelleyin.`};
  }
  return {durum: 'guncel', metin: `Veli ${tarih} tarihli kopyayı görüyor.`};
}

const CSS = `
.vb{display:flex;flex-direction:column;gap:12px;color:#1F2544}
.vb-kart{background:#fff;border:1px solid #E9EBF4;border-radius:18px;padding:16px;display:flex;flex-direction:column;gap:10px}
.vb-bas{display:flex;gap:12px;align-items:flex-start}
.vb-ikon{width:42px;height:42px;border-radius:12px;display:flex;align-items:center;justify-content:center;flex-shrink:0;font-weight:800;font-size:13px}
.vb-bas h3{margin:0;font-size:15px}.vb-bas p{margin:3px 0 0;font-size:13px;color:#6B7390;line-height:1.45}
.vb-dugmeler{display:flex;gap:8px;flex-wrap:wrap}
.vb-dugme{flex:1;min-width:130px;border-radius:12px;padding:12px;font:inherit;font-size:14px;font-weight:600;cursor:pointer;border:1.5px solid #B4532A;background:#fff;color:#B4532A}
.vb-dugme.ana{background:#B4532A;color:#fff}
.vb-not{margin:0;font-size:12.5px;color:#6B7390;line-height:1.5}
.vb-yakinda{font-size:12px;font-weight:600;color:#6B7390;background:#F1F2F7;border-radius:999px;padding:3px 9px;align-self:flex-start}
`;

export function belgelerimHtml({kopya, ogrenciAd = '', donem = ''} = {}) {
  const stil = typeof document !== 'undefined' && !document.getElementById('veliBelgelerCss') ? `<style id="veliBelgelerCss">${CSS}</style>` : '';
  const sozlesme = kopya?.govde
    ? `<div class="vb-kart">
        <div class="vb-bas"><div class="vb-ikon" style="background:#FBEFE8;color:#B4532A">PDF</div>
          <div><h3>${esc(donem)} Kayıt Sözleşmesi</h3><p>${esc(ogrenciAd)}${kopya.planDahil ? ' · ödeme planıyla birlikte' : ''} · ${esc(trTarih(kopya.tarih))}</p></div></div>
        <div class="vb-dugmeler"><button type="button" class="vb-dugme ana" data-vb="ac">Sözleşmeyi aç</button><button type="button" class="vb-dugme" data-vb="yazdir">Yazdır / PDF</button></div>
        <p class="vb-not">Bu, sözleşmenin imzasız kopyasıdır. İmzalı asıl nüsha okulda saklanır. PDF için yazdırma penceresinde “PDF olarak kaydet”i seçin.</p>
      </div>`
    : `<div class="vb-kart"><div class="vb-bas"><div class="vb-ikon" style="background:#F1F2F7;color:#6B7390">PDF</div>
        <div><h3>${esc(donem)} Kayıt Sözleşmesi</h3><p>Sözleşmenizin kopyası okul tarafından paylaşıldığında burada görünecek.</p></div></div></div>`;
  return `${stil}<div class="vb">${sozlesme}
    <div class="vb-kart"><div class="vb-bas"><div class="vb-ikon" style="background:#EAF2EC;color:#3F7350">₺</div>
      <div><h3>Faturalarım</h3><p>Eğitim faturalarınız kesildikçe burada listelenecek.</p></div></div><span class="vb-yakinda">Yakında</span></div>
    <div class="vb-kart"><div class="vb-bas"><div class="vb-ikon" style="background:#ECEEF8;color:#2B3674">✓</div>
      <div><h3>Formlar</h3><p>Öğrenci tanıma, acil durum ve izin formlarını buradan dolduracaksınız.</p></div></div><span class="vb-yakinda">Yakında</span></div>
  </div>`;
}

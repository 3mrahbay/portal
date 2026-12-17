// ═══════════════════════════════════════════════════════════════
// SÖZLEŞME VE ÖDEME PLANI ÇIKTISI — tarayıcının yazdırma motoruyla
// PDF ve kâğıt çıktı aynı HTML'den alınır: Türkçe harfler (ş, ğ, ı, İ, ç, ö, ü)
// yazı tipinden bağımsız doğru basılır, tablolar sabit sütun genişliğiyle kaymaz.
// "PDF İndir" → yazdırma penceresi → "PDF olarak kaydet". Word ayrı (docx).
// Saf fonksiyonlar (sozlesmeHtml, odemePlaniHtml) DOM'a dokunmaz; testlenir.
// ═══════════════════════════════════════════════════════════════

export const escapeHtml = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
export const formatTL = n => (Math.round(Number(n) || 0)).toLocaleString('tr-TR') + ' TL';
export const formatTLKurus = n => (Number(n) || 0).toLocaleString('tr-TR', {minimumFractionDigits: 2, maximumFractionDigits: 2}) + ' TL';
export function formatTarih(v) {
  if (!v) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v));
  return m ? `${m[3]}.${m[2]}.${m[1]}` : String(v);
}

// A4, 12 mm kenar; sabit tablo düzeni (kayma yok); satır sayfa arasında bölünmez;
// tablo başlığı her sayfada tekrar eder. Yazı tipi: sistemdeki Arial / Liberation Sans.
export const BASKI_CSS = `
@page { size: A4; margin: 12mm 12mm 14mm; }
* { box-sizing: border-box; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { font-family: Arial, "Liberation Sans", "Helvetica Neue", "Segoe UI", sans-serif; color: #222; line-height: 1.45; margin: 0; background: #fff; }
.sayfa { max-width: 186mm; margin: 0 auto; }
@media screen { body { background: #eef0f3; padding: 16px 0; } .sayfa { background: #fff; padding: 12mm; box-shadow: 0 2px 12px rgba(0,0,0,.12); } }
.header-logolu { display: grid; grid-template-columns: 30mm 1fr 30mm; align-items: center; gap: 4mm; margin-bottom: 4mm; }
/* İki logo aynı yükseklikte: sol okul, sağ MEB */
.header-logolu img { height: 24mm; width: auto; max-width: 30mm; object-fit: contain; display: block; margin: 0 auto; }
.header-logolu .baslik-orta { text-align: center; font-weight: bold; }
.header-logolu .baslik-orta .tc { font-size: 13pt; }
.header-logolu .baslik-orta .meb { font-size: 12pt; }
.header-logolu .baslik-orta .kurum { font-size: 11pt; }
.header-logolu .baslik-orta .alt { font-size: 10pt; font-weight: normal; }
.okul-bilgi { padding: 2mm 0; margin-bottom: 4mm; font-size: 10.5pt; border-bottom: 1px solid #999; }
.tablo-baslik { text-align: center; font-weight: bold; background: #e5e5e5; padding: 1.5mm; font-size: 10.5pt; border: 1px solid #999; border-bottom: 0; margin-top: 3mm; break-after: avoid; page-break-after: avoid; }
table { width: 100%; border-collapse: collapse; table-layout: fixed; margin-bottom: 2.5mm; font-size: 9.5pt; }
tr, td, th { break-inside: avoid; page-break-inside: avoid; }
thead { display: table-header-group; }
td, th { border: 1px solid #999; padding: 1.2mm 2mm; vertical-align: top; overflow-wrap: anywhere; word-break: normal; hyphens: auto; }
td.label { width: 35%; font-weight: bold; background: #f8f8f8; }
.yanyana { display: grid; grid-template-columns: 1fr 1fr; gap: 3mm; break-inside: avoid; }
.yanyana > div { display: flex; flex-direction: column; min-width: 0; }
.yanyana table { font-size: 8.8pt; }
.yanyana td.label { width: 40%; }
.sayfa-break { break-before: page; page-break-before: always; }
@media screen { .sayfa-break { margin-top: 8mm; border-top: 2px dashed #ccc; padding-top: 6mm; } }
.odeme-tablo td.odeme-label { background: #f8f8f8; font-weight: bold; }
.odeme-tablo td.ilan, .odeme-tablo td.ogr { background: #fef9c3; text-align: right; font-weight: bold; white-space: nowrap; }
.odeme-tablo .header-row td { background: #e5e5e5; text-align: center; font-weight: bold; }
.odeme-tablo .col-header td { background: #fde68a; text-align: center; font-weight: bold; font-size: 8.8pt; }
.odeme-tablo .toplam-row td { background: #d1fae5; font-weight: bold; }
.veli-istek-tr td:first-child { padding-left: 6mm; }
.madde-baslik { text-align: center; font-weight: bold; font-size: 10.5pt; margin: 5mm 0 3mm; break-after: avoid; page-break-after: avoid; }
.madde, .paragraf { font-size: 9.5pt; margin: 0 0 1.6mm; text-align: justify; orphans: 3; widows: 3; }
.imza { margin-top: 8mm; display: grid; grid-template-columns: 1fr 1fr; gap: 12mm; font-size: 9.5pt; break-inside: avoid; }
.imza strong { display: block; margin-bottom: 1mm; }
.imza .alt { font-size: 8.8pt; color: #666; margin-bottom: 10mm; }
/* Ödeme planı her zaman tek sayfa: yeni sayfada başlar, bölünmez; taşarsa belge içi betik küçültür */
.plan-sayfa { break-before: page; page-break-before: always; break-inside: avoid; page-break-inside: avoid; }
.plan-sayfa table { font-size: 9pt; margin-bottom: 2mm; } .plan-sayfa td, .plan-sayfa th { padding: 0.9mm 1.8mm; }
.plan-sayfa .tablo-baslik { margin-top: 2mm; padding: 1mm; font-size: 10pt; }
.plan-sayfa .imza { margin-top: 5mm; } .plan-sayfa .imza .alt { margin-bottom: 7mm; }
.plan-baslik { text-align: center; margin-bottom: 3mm; }
.plan-baslik h1 { font-size: 13pt; margin: 0; } .plan-baslik h2 { font-size: 11.5pt; margin: 1mm 0 0; } .plan-baslik p { font-size: 9.5pt; color: #555; margin: 1mm 0 0; }
.plan-tablo th { background: #3a684a; color: #fff; text-align: left; }
.sag { text-align: right; white-space: nowrap; } .orta { text-align: center; }
.soluk { color: #777; } .kalin { font-weight: bold; }
.notlar { font-size: 9pt; margin: 3mm 0 0 4mm; padding: 0; } .notlar li { margin-bottom: 1mm; }
`;

// Sözleşme gövdesi. bolumler: olusturSozlesmeMetni(veri) çıktısı. Yardımcılar dışarıdan
// verilir (çekirdekle birebir aynı biçim).
export function sozlesmeGovdeHtml(veri, bolumler, {logoOkul = '', logoMeb = '', formatTL: fTL = formatTL, formatTarih: fTarih = formatTarih} = {}) {
  const formatTL = fTL, formatTarih = fTarih;
  let html = '';
  const headerHTML = `<div class="header-logolu">
      ${logoOkul ? `<img src="${logoOkul}" alt="Okul logosu"/>` : '<span></span>'}
      <div class="baslik-orta">
        <div class="tc">T.C.</div>
        <div class="meb">MİLLÎ EĞİTİM BAKANLIĞI</div>
        <div class="kurum">ÖZEL ÖĞRETİM KURUMLARI GENEL MÜDÜRLÜĞÜ</div>
        <div class="kurum">ÖĞRENCİ KAYIT SÖZLEŞMESİ</div>
        <div class="alt">(ÖZEL OKULLAR)</div>
      </div>
      ${logoMeb ? `<img src="${logoMeb}" alt="MEB logosu"/>` : '<span></span>'}
    </div>
    <div class="okul-bilgi"><strong>Özel Okul Adı:</strong> ${escapeHtml(veri.okul.adi)} &nbsp;|&nbsp; <strong>${escapeHtml(veri.okul.donem)} EĞİTİM VE ÖĞRETİM YILI</strong></div>`;
  const headerBasitHTML = `<div class="okul-bilgi" style="text-align:center;margin-bottom:3mm;"><strong>${escapeHtml(veri.okul.adi)}</strong> &nbsp;|&nbsp; <strong>${escapeHtml(veri.okul.donem)} EĞİTİM VE ÖĞRETİM YILI</strong></div>`;
    for (const b of bolumler) {
    if (b.tip === "header-logolu") {
      html += headerHTML;
    } else if (b.tip === "sayfa-baslat") {
      html += `<div class="sayfa-break">${headerBasitHTML}</div>`;
    } else if (b.tip === "tablo-tam") {
      html += `<div class="tablo-baslik">${escapeHtml(b.baslik)}</div>`;
      html += `<table>`;
      b.satirlar.forEach(r => {
        html += `<tr><td class="label">${escapeHtml(r[0] || "")}</td><td>${escapeHtml(r[1] || "")}</td></tr>`;
      });
      html += `</table>`;
    } else if (b.tip === "tablo-yanyana") {
      html += `<div class="yanyana"><div>`;
      html += `<div class="tablo-baslik">${escapeHtml(b.solBaslik)}</div>`;
      html += `<table>`;
      b.solSatirlar.forEach(r => {
        html += `<tr><td class="label">${escapeHtml(r[0] || "")}</td><td>${escapeHtml(r[1] || "")}</td></tr>`;
      });
      html += `</table></div><div>`;
      html += `<div class="tablo-baslik">${escapeHtml(b.sagBaslik)}</div>`;
      html += `<table>`;
      b.sagSatirlar.forEach(r => {
        html += `<tr><td class="label">${escapeHtml(r[0] || "")}</td><td>${escapeHtml(r[1] || "")}</td></tr>`;
      });
      html += `</table></div></div>`;
    } else if (b.tip === "odeme-tablosu") {
      const o = b.odeme;
      const ilan = o.ilanUcretleri;

      // Öğrenim ücretinin %60'ı eğitim, %40'ı yemek olarak ayrılır
      const egitimKismi = Math.round(o.yillikAidat * 0.60);
      const yemekKismi = Math.round(o.yillikAidat * 0.40);

      // MEB'de gösterilen kalemler için toplam (orman kıyafeti ve servisler MEB'e gösterilmiyor)
      const mebGenelToplam = o.yillikAidat + (o.digerUcretler.okulKiyafeti||0) + (o.digerUcretler.egitimMateryali||0);

      html += `<table class="odeme-tablo">`;
      html += `<tr class="header-row"><td colspan="3">ÖDEME BİLGİLERİ (${veri.okul.donem} Öğretim Yılı İçin)</td></tr>`;
      html += `<tr class="col-header"><td></td><td>Kurumun İlan Ettiği<br>Ücretler (KDV Dahil)</td><td>Öğrenci İçin<br>Belirlenen Ücretler (KDV Dahil)</td></tr>`;

      html += `<tr><td class="odeme-label">Öğrenim Ücreti</td><td class="ilan">${formatTL(ilan.ogrenim)}</td><td class="ogr">${formatTL(egitimKismi)}</td></tr>`;
      html += `<tr><td class="odeme-label">Okul-Aile Birliğinin Almış Olduğu Karar Doğrultusunda<br>Öğrenci Kıyafeti ve Kıyafet Ücreti</td><td class="ilan">${formatTL(ilan.kiyafet)}</td><td class="ogr">${formatTL(o.digerUcretler.okulKiyafeti||0)}</td></tr>`;
      html += `<tr class="veli-istek-tr"><td class="odeme-label">Yemek Ücreti</td><td class="ilan">${formatTL(ilan.yemek)}</td><td class="ogr">${formatTL(yemekKismi)}</td></tr>`;
      html += `<tr class="veli-istek-tr"><td class="odeme-label">Kahvaltı Ücreti</td><td class="ilan">${formatTL(ilan.kahvalti)}</td><td class="ogr"></td></tr>`;
      html += `<tr class="veli-istek-tr"><td class="odeme-label">Takviye Kursu Ücreti</td><td class="ilan">${formatTL(ilan.takviye)}</td><td class="ogr"></td></tr>`;
      html += `<tr class="veli-istek-tr"><td class="odeme-label">Yatakhane Ücreti</td><td class="ilan">${formatTL(ilan.yatakhane)}</td><td class="ogr"></td></tr>`;
      html += `<tr class="veli-istek-tr"><td class="odeme-label">Kitap Ücreti</td><td class="ilan"></td><td class="ogr"></td></tr>`;
      html += `<tr class="veli-istek-tr"><td class="odeme-label">Kırtasiye Ücreti</td><td class="ilan">${formatTL(ilan.kitapKirtasiye)}</td><td class="ogr">${formatTL(o.digerUcretler.egitimMateryali||0)}</td></tr>`;
      html += `<tr class="veli-istek-tr"><td class="odeme-label">Etüt Ücreti</td><td class="ilan">${formatTL(ilan.etut)}</td><td class="ogr"></td></tr>`;
      html += `<tr class="toplam-row"><td>ÜCRETLER TOPLAMI</td><td style="text-align:right;">${formatTL(o.ilanToplam)}</td><td style="text-align:right;">${formatTL(mebGenelToplam)}</td></tr>`;
      html += `</table>`;

      const pesinCheck = o.pesinOdeme ? "( x ) Peşin &nbsp;&nbsp; (&nbsp;&nbsp;) Taksit" : "(&nbsp;&nbsp;) Peşin &nbsp;&nbsp; ( x ) Taksit";
      const bursCheck = o.burs ? "( x ) Evet &nbsp;&nbsp; (&nbsp;&nbsp;) Hayır" : "(&nbsp;&nbsp;) Evet &nbsp;&nbsp; ( x ) Hayır";
      const indirimCheck = (o.indirimOrani > 0) ? "( x ) Evet &nbsp;&nbsp; (&nbsp;&nbsp;) Hayır" : "(&nbsp;&nbsp;) Evet &nbsp;&nbsp; ( x ) Hayır";

      html += `<table style="margin-top:4px;">`;
      html += `<tr><td class="label" style="width:46%;">Ödeme Şekli</td><td>${pesinCheck}</td></tr>`;
      const _esitTaksitH = (o.hesapTuru === "esit") || ((!o.onOdeme || o.onOdeme <= 0) && (Number(o.iDonemAylik) === Number(o.iiDonemAylik)));
      if (o.pesinOdeme) {
        html += `<tr><td class="label">Peşinat</td><td>${escapeHtml(formatTL(mebGenelToplam))}</td></tr>`;
        html += `<tr><td class="label">Taksit Sayısı ve Tutarı</td><td>—</td></tr>`;
      } else if (_esitTaksitH) {
        html += `<tr><td class="label">Taksit Başlangıç Tarihi</td><td>${escapeHtml(formatTarih(o.taksitBaslangicTarihi) || "")}</td></tr>`;
        html += `<tr><td class="label">Ön Ödeme / Peşinat</td><td>—</td></tr>`;
        html += `<tr><td class="label">Taksit Sayısı ve Tutarı</td><td>${o.taksit} taksit × ${escapeHtml(formatTL(o.aylikAidat))} (eşit)</td></tr>`;
      } else {
        html += `<tr><td class="label">Taksit Başlangıç Tarihi</td><td>${escapeHtml(formatTarih(o.taksitBaslangicTarihi) || "")}</td></tr>`;
        html += `<tr><td class="label">Ön Ödeme / Peşinat</td><td>${o.onOdeme > 0 ? escapeHtml(formatTL(o.onOdeme)) : "—"}</td></tr>`;
        html += `<tr><td class="label">I. Dönem Taksiti (Eylül-Ocak)</td><td>${escapeHtml(formatTL(o.iDonemAylik))} / ay</td></tr>`;
        html += `<tr><td class="label">II. Dönem Taksiti (Şubat-Haziran)</td><td>${escapeHtml(formatTL(o.iiDonemAylik))} / ay</td></tr>`;
      }
      html += `<tr><td class="label">Eğitim Bursu Alıyor Mu?</td><td>${bursCheck}</td></tr>`;
      html += `<tr><td class="label">Eğitim Bursu Alıyorsa Yüzdesi</td><td>${o.burs ? `% ${o.bursYuzde}` : "% ..."}</td></tr>`;
      html += `<tr><td class="label">İndirim Yapıldı Mı?</td><td>${indirimCheck}</td></tr>`;
      html += `</table>`;

      const nedenList = [
        ["%5 Kardeş İndirimi", "Öğretmen Çocuğu İndirimi"],
        ["Personel Çocuğu İndirimi", "Başarı İndirimi"],
        ["Kurumsal İndirim", "Kayıtlı Öğrenci İndirimi"],
        ["Şehit/Gazi Çocuğu İndirimi", "Korucu Çocuğu İndirimi"]
      ];
      const chk = (label) => {
        const secildi = (o.indirimNedeni || "").toLowerCase().includes(label.toLowerCase().substring(0, 5));
        return `${secildi ? "( x )" : "(&nbsp;&nbsp;)"} ${escapeHtml(label)}`;
      };

      html += `<table style="margin-top:4px;">`;
      html += `<tr><td colspan="2" style="background:#f0f0f0;font-weight:bold;">İndirim Yapılmışsa Nedeni?</td></tr>`;
      nedenList.forEach(pair => {
        html += `<tr><td>${chk(pair[0])}</td><td>${chk(pair[1])}</td></tr>`;
      });
      const digerSec = o.indirimNedeni && !nedenList.flat().some(l => (o.indirimNedeni||"").toLowerCase().includes(l.toLowerCase().substring(0,5)));
      html += `<tr><td colspan="2">${digerSec ? "( x )" : "(&nbsp;&nbsp;)"} Diğer İndirimler (${escapeHtml(o.indirimNedeni || "...........................")})</td></tr>`;
      html += `</table>`;
    } else if (b.tip === "izinler") {
      const iz = b.izinler;
      const onay = () => "(&nbsp;&nbsp;) Evet &nbsp;&nbsp; (&nbsp;&nbsp;) Hayır";

      html += `<div class="madde-baslik" style="margin-top:12px;">İZİNLER VE TAAHHÜTLER</div>`;
      html += `<table style="margin-top:4px;">`;
      html += `<tr><td class="label" style="width:65%;">Medya Kullanım İzni<br><small style="color:#666;">(Fotoğraf/video okul iletişiminde kullanılabilir)</small></td><td style="text-align:center;">${onay()}</td></tr>`;
      html += `<tr><td class="label">Gezi ve Etkinlik İzni<br><small style="color:#666;">(Okul gezileri, ziyaretler, etkinliklere katılım)</small></td><td style="text-align:center;">${onay()}</td></tr>`;
      html += `<tr><td class="label">Acil Müdahale İzni<br><small style="color:#666;">(Acil durumda hastaneye götürme ve müdahale)</small></td><td style="text-align:center;">${onay()}</td></tr>`;
      html += `<tr><td class="label">Sağlık Taraması İzni<br><small style="color:#666;">(Okulca organize sağlık taramalarına katılım)</small></td><td style="text-align:center;">${onay()}</td></tr>`;
      html += `</table>`;
      html += `<div style="font-style:italic;font-size:11px;color:#666;margin-top:4px;">Lütfen her bir izin için Evet veya Hayır kutusunu elle işaretleyiniz.</div>`;
    } else if (b.tip === "madde-baslik") {
      html += `<div class="madde-baslik">${escapeHtml(b.metin)}</div>`;
    } else if (b.tip === "madde") {
      html += `<div class="madde"><strong>${b.no}.</strong> ${escapeHtml(b.metin)}</div>`;
    } else if (b.tip === "paragraf") {
      html += `<div class="paragraf">${escapeHtml(b.metin)}</div>`;
    } else if (b.tip === "imza") {
      html += `<div class="madde" style="margin-top:20px;">İşbu sözleşme <strong>${escapeHtml(b.tarih || "..../..../........")}</strong> tarihinde iki nüsha olarak düzenlenmiş ve imza altına alınmıştır.</div>`;
      html += `<div class="imza">
        <div><strong>Öğrenci velisi/vasisinin</strong><div class="alt">(${escapeHtml(b.imzalayan)})</div>Adı Soyadı ve İmzası:<br>_______________________</div>
        <div><strong>Kurumun</strong><div class="alt">(Kaşe, Mühür ve Yetkilinin İmzası)</div><br>_______________________</div>
      </div>`;
    }
  }

  return html;
}

// Tam belge (yazdırma / önizleme)
// Ödeme planı sayfası, A4'ün yazılabilir yüksekliğini (297 − 12 − 14 mm) aşarsa orantılı küçültülür.
export const PLAN_SAYFA_MM = 266;
export const SIGDIR_BETIK = `<script>(function(){var H=${PLAN_SAYFA_MM}*96/25.4;function sigdir(){var l=document.querySelectorAll('.plan-sayfa');for(var i=0;i<l.length;i++){var s=l[i];s.style.zoom='';var h=s.scrollHeight;if(h>H)s.style.zoom=(Math.floor(H/h*1000)/1000).toString();}}window.__planSigdir=sigdir;window.addEventListener('beforeprint',sigdir);if(document.readyState==='complete')sigdir();else window.addEventListener('load',sigdir);})();<\/script>`;
export function belgeHtml(baslik, govde) {
  return `<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8"><title>${escapeHtml(baslik)}</title><style>${BASKI_CSS}</style></head><body><div class="sayfa">${govde}</div>${SIGDIR_BETIK}</body></html>`;
}

const DURUM_AD = {odendi: 'Ödendi', kismi: 'Kısmi ödendi', gecikmis: 'Gecikmiş', bekliyor: 'Bekliyor', tanimsiz: '—', pesinKapsar: 'Peşine dahil', kalanKapsar: 'Kalan ödemeye dahil'};

// Ödeme planı: sistemin hesapladığı plandan (finans/core.js odemePlani) — peşin, kısmi peşin,
// önödemeli, eşit taksit, ücretsiz/mahsup aynı kuralla. plan: odemePlani(donemVerisi).
export function odemePlaniGovdeHtml({okulAdi, donem, ogrenciAd, sinif, program, veliAd, planAd, plan, logoOkul = '', tarih = new Date(), durumGoster = true}) {
  const aidat = plan.satirlar.filter(r => !r.id.startsWith('diger-'));
  const diger = plan.satirlar.filter(r => r.id.startsWith('diger-'));
  const toplam = aidat.reduce((s, r) => s + (Number(r.beklenen) || 0), 0);
  const satirHtml = (r, i) => {
    const pesine = r.kapsar && !(Number(r.beklenen) > 0);
    const tutar = pesine ? `<span class="soluk">${r.kapsar === 'pesin' ? 'Peşin ödemeye dahil' : 'Kalan ödemeye dahil'}</span>` : formatTLKurus(r.beklenen);
    const durum = DURUM_AD[r.durum] || r.durum || '';
    return `<tr><td class="orta soluk">${i + 1}</td><td>${escapeHtml(r.ad)}</td><td class="orta">${escapeHtml(formatTarih(r.vade) || '—')}</td><td class="sag kalin">${tutar}</td>${durumGoster ? `<td class="orta soluk">${escapeHtml(durum)}</td>` : ''}</tr>`;
  };
  const kolon = durumGoster ? '<colgroup><col style="width:8%"><col style="width:38%"><col style="width:18%"><col style="width:20%"><col style="width:16%"></colgroup>'
    : '<colgroup><col style="width:9%"><col style="width:45%"><col style="width:21%"><col style="width:25%"></colgroup>';
  const bas = `<thead><tr><th class="orta">#</th><th>Kalem</th><th class="orta">Son ödeme</th><th class="sag">Tutar</th>${durumGoster ? '<th class="orta">Durum</th>' : ''}</tr></thead>`;
  let h = `<section class="plan-sayfa"><div class="plan-baslik">${logoOkul ? `<img src="${logoOkul}" alt="" style="height:18mm;display:block;margin:0 auto 2mm;">` : ''}<h1>${escapeHtml(okulAdi)}</h1><h2>ÖDEME PLANI</h2><p>${escapeHtml(donem)} Eğitim ve Öğretim Yılı</p></div>`;
  h += `<table><colgroup><col style="width:28%"><col style="width:72%"></colgroup>
    <tr><td class="label">Öğrenci</td><td>${escapeHtml(ogrenciAd)}</td></tr>
    <tr><td class="label">Sınıf / Program</td><td>${escapeHtml([sinif, program].filter(Boolean).join(' / '))}</td></tr>
    <tr><td class="label">Veli</td><td>${escapeHtml(veliAd || '—')}</td></tr>
    <tr><td class="label">Ödeme planı</td><td>${escapeHtml(planAd || '')}</td></tr></table>`;
  h += `<div class="tablo-baslik">EĞİTİM ÜCRETİ</div><table class="plan-tablo">${kolon}${bas}<tbody>${aidat.map(satirHtml).join('')}
    <tr><td colspan="3" class="kalin">Toplam</td><td class="sag kalin">${formatTLKurus(toplam)}</td>${durumGoster ? '<td></td>' : ''}</tr></tbody></table>`;
  if (diger.length) {
    const dt = diger.reduce((s, r) => s + (Number(r.beklenen) || 0), 0);
    h += `<div class="tablo-baslik">DİĞER ÜCRETLER (eğitim ücretine dahil değildir)</div><table class="plan-tablo">${kolon}${bas}<tbody>${diger.map(satirHtml).join('')}
      <tr><td colspan="3" class="kalin">Toplam</td><td class="sag kalin">${formatTLKurus(dt)}</td>${durumGoster ? '<td></td>' : ''}</tr></tbody></table>`;
  }
  h += `<ul class="notlar"><li>Tutarlar ${escapeHtml(donem)} eğitim ve öğretim yılı içindir ve kayıt sözleşmesindeki anlaşmaya göre sistemce hesaplanmıştır.</li>
    <li>Bu belge bilgilendirme amaçlıdır; resmî hükümler imzalanan kayıt sözleşmesinde yer alır.</li></ul>`;
  h += `<p style="font-size:9pt;margin-top:6mm;">Düzenleme tarihi: ${escapeHtml(tarih.toLocaleDateString('tr-TR'))}</p>
    <div class="imza"><div><strong>Okul yetkilisi</strong><div class="alt">Ad Soyad / İmza</div>_______________________</div><div><strong>Veli</strong><div class="alt">Ad Soyad / İmza</div>_______________________</div></div></section>`;
  return h;
}

// Gizli çerçevede yazdırma penceresini açar (açılır pencere engeline takılmaz).
export function htmlYazdir(html) {
  const ifr = document.createElement('iframe');
  ifr.setAttribute('aria-hidden', 'true');
  ifr.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
  document.body.append(ifr);
  const d = ifr.contentDocument; d.open(); d.write(html); d.close();
  const yazdir = () => { try { ifr.contentWindow.__planSigdir?.(); ifr.contentWindow.focus(); ifr.contentWindow.print(); } finally { setTimeout(() => ifr.remove(), 60000); } };
  const resimler = [...d.images].filter(i => !i.complete);
  if (!resimler.length) setTimeout(yazdir, 50);
  else Promise.all(resimler.map(i => new Promise(r => { i.onload = i.onerror = r; }))).then(() => setTimeout(yazdir, 50));
}

// Önizleme: yeni sekmede, üstte "Yazdır / PDF" düğmesiyle
export function htmlOnizle(html) {
  const w = window.open('', '_blank');
  if (!w) return false;
  w.document.open();
  w.document.write(html.replace('<body>', '<body><div style="position:sticky;top:0;z-index:9;text-align:right;padding:0 12px 8px" class="yazdirma-gizle"><button onclick="window.print()" style="padding:10px 18px;background:#2d6a4f;color:#fff;border:0;border-radius:8px;font-size:14px;cursor:pointer">Yazdır / PDF olarak kaydet</button></div><style>@media print{.yazdirma-gizle{display:none}}</style>'));
  w.document.close();
  return true;
}

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sozlesmeGovdeHtml, odemePlaniGovdeHtml, belgeHtml, BASKI_CSS, escapeHtml, formatTarih, PLAN_SAYFA_MM} from '../js/cikti/sozlesme-yazdir.js';
import {odemePlani} from '../js/finans/core.js';

const index = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const TR = 'ğüşıöçĞÜŞİÖÇ';

test('sözleşme HTML: Türkçe harfler olduğu gibi, kullanıcı verisi kaçışlı', () => {
  const veri = {okul: {adi: 'ÖZEL BİR ÇİÇEK KOLEJİ ANAOKULU', donem: '2026-2027'}};
  const html = sozlesmeGovdeHtml(veri, [
    {tip: 'header-logolu'},
    {tip: 'tablo-tam', baslik: 'ÖĞRENCİNİN BİLGİLERİ', satirlar: [['Adı ve Soyadı', `Çağrı ${TR} <script>`]]},
    {tip: 'madde', no: 1, metin: `Veli ${TR} taahhüt eder.`},
    {tip: 'imza', tarih: '17.12.2026', imzalayan: 'Şükrü Öztürk'}
  ]);
  assert.ok(html.includes(`Çağrı ${TR} &lt;script&gt;`));
  assert.ok(html.includes('MİLLÎ EĞİTİM BAKANLIĞI'));
  assert.ok(html.includes('Şükrü Öztürk'));
  assert.doesNotMatch(html, /<script>/);
  const belge = belgeHtml('Sözleşme', html);
  assert.match(belge, /<meta charset="UTF-8">/);
  assert.match(belge, /<html lang="tr">/);
});

test('baskı düzeni: A4, sabit tablo düzeni, satır bölünmez, başlık tekrarlanır', () => {
  assert.match(BASKI_CSS, /@page \{ size: A4;/);
  assert.match(BASKI_CSS, /table \{[^}]*table-layout: fixed/);
  assert.match(BASKI_CSS, /tr, td, th \{ break-inside: avoid; page-break-inside: avoid; \}/);
  assert.match(BASKI_CSS, /thead \{ display: table-header-group; \}/);
  assert.equal(escapeHtml(`"a'<>&`), '&quot;a&#39;&lt;&gt;&amp;');
  assert.equal(formatTarih('2026-09-28'), '28.09.2026');
});

test('ödeme planı sistemin planından: kısmi peşinde peşine dahil aylar, diğer ücretler ayrı', () => {
  const now = new Date('2026-12-17T12:00:00+03:00');
  const veri = {aidatAyarlari: {baslangicAyi: '2026-09', taksitSayisi: 10, aylikAidat: 35000, pesinTuru: 'kismi', kismiPesinTutar: 105000, pesinIndirimOrani: 0, digerUcretler: {egitimMateryali: 36000}}, aylikOdemeler: {}, digerOdemeler: {}};
  const plan = odemePlani(veri, now);
  const html = odemePlaniGovdeHtml({okulAdi: 'ÖZEL BİR ÇİÇEK KOLEJİ ANAOKULU', donem: '2026-2027', ogrenciAd: 'Işıl Öztürk', sinif: 'Yasemin Çiçekleri', program: 'Tam Gün', veliAd: 'Gülşen Öztürk', planAd: 'Kısmi peşin', plan, tarih: now});
  assert.ok(html.includes('Kısmi peşin ödeme'));
  assert.ok(html.includes('Peşin ödemeye dahil'));
  assert.ok(html.includes('DİĞER ÜCRETLER'));
  assert.ok(html.includes('Işıl Öztürk') && html.includes('Gülşen Öztürk'));
  assert.match(html, /<colgroup>/);
  assert.doesNotMatch(html, /Ogrenci|Odeme Plani|Egitim/, 'Türkçe harfler sadeleştirilmez');
});

test('portal: PDF ve ödeme planı yazdırma motoruyla; harf sadeleştirme yok; Word sabit ızgarada', () => {
  const plan = index.slice(index.indexOf('window.odemePlaniPDFCiktisi = async function'), index.indexOf('window.sozlesmeCiktiPDF = async function'));
  assert.match(plan, /y\.htmlYazdir\(/);
  assert.doesNotMatch(plan, /replace\(\/ı\/g,"i"\)/);
  const pdf = index.slice(index.indexOf('window.sozlesmeCiktiPDF = async function'), index.indexOf('// Word (docx): sabit sütun genişliği'));
  assert.match(pdf, /sozlesmeBelgesi\(\{planEkle: true\}\)/);
  assert.match(pdf, /y\.htmlYazdir\(html\)/);
  assert.doesNotMatch(pdf, /jsPDF/);
  const word = index.slice(index.indexOf('// Word (docx): sabit sütun genişliği'), index.indexOf('window.sozlesmeCiktiOnizleme = async function'));
  assert.doesNotMatch(word, /WidthType\.PERCENTAGE/);
  assert.match(word, /layout: docx\.TableLayoutType\.FIXED/);
  assert.match(word, /columnWidths:/);
  assert.match(word, /font: "Arial"/);
  assert.match(word, /wordDosyaAdi\(/);
  assert.match(index, /import\('\.\/js\/cikti\/sozlesme-yazdir\.js\?v=1'\)/);
  // Kaydedilmemiş aidat değişikliğinde plan kayıttan basılmaz
  assert.match(index, /function ciktiKaydedilmemisDegisiklik\(\)/);
});

test('öğrenci kartında Gelişim sekmesi kimseye gösterilmez; kısayollar Eğitim bölümüne gider', () => {
  assert.match(index, /gelisim:  \[\],/);
  assert.match(index, /if \(sekmeAdi === "gelisim"\) return false;/);
  assert.match(index, /\/\/ Gelişim takibi Eğitim bölümünde \(öğrenci kartında Gelişim sekmesi yok\)\n    git\("egitim"\);/);
});

test('ödeme planı her zaman tek sayfa; logolar aynı yükseklikte, MEB logosu sağ üstte', async () => {
  const plan = {satirlar: Array.from({length: 13}, (_, i) => ({id: `2026-${String(i + 1).padStart(2, '0')}`, ad: `Ay ${i + 1}`, beklenen: 35000, vade: '2026-09-15', durum: 'bekliyor'}))};
  const html = odemePlaniGovdeHtml({okulAdi: 'ÖZEL BİR ÇİÇEK KOLEJİ ANAOKULU', donem: '2026-2027', ogrenciAd: 'Ali', plan});
  assert.match(html, /^<section class="plan-sayfa">[\s\S]*<\/section>$/);
  assert.match(BASKI_CSS, /\.plan-sayfa \{ break-before: page; page-break-before: always; break-inside: avoid;/);
  const belge = belgeHtml('Plan', html);
  assert.match(belge, /window\.__planSigdir=sigdir/);
  assert.match(belge, /addEventListener\('beforeprint',sigdir\)/);
  assert.equal(PLAN_SAYFA_MM, 266);
  assert.match(BASKI_CSS, /\.header-logolu img \{ height: 24mm; width: auto;/);
  const ilk = sozlesmeGovdeHtml({okul: {adi: 'X', donem: '2026-2027'}}, [{tip: 'header-logolu'}], {logoOkul: 'data:okul', logoMeb: 'data:meb'});
  assert.ok(ilk.indexOf('data:okul') < ilk.indexOf('MİLLÎ EĞİTİM') && ilk.indexOf('MİLLÎ EĞİTİM') < ilk.indexOf('data:meb'), 'okul solda, MEB sağda');
  // Sözleşmeye eklenen plan kendi sayfa sonunu getirir (boş sayfa olmasın)
  assert.match(index, /if \(planEkle\) govde \+= await odemePlaniGovdesi\(y, f, logolar\.logoOkul\);/);
  // MEB logosu boşluğu kırpılmış kare (okul logosuyla aynı yükseklik)
  const m = /const LOGO_MEB_BASE64 = "data:image\/png;base64,([^"]+)"/.exec(index);
  const b = Buffer.from(m[1], 'base64');
  assert.equal(b.readUInt32BE(16), b.readUInt32BE(20), 'kare');
  assert.ok(b.length < 40000);
});

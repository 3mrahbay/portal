// Çok sayfalı, bağımlılıksız OOXML (.xlsx) çalışma kitabı: Öğrenciler
// listesinin Excel çıktısı (görünen liste / tüm öğrenciler / sınıf sınıf).
// Her şey tarayıcıda kalır; formül yorumlanmaz (tüm hücreler metin, sıra no sayı).
const encoder = new TextEncoder();
const xml = v => String(v ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const DEC = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const harf = i => i < 26 ? String.fromCharCode(65 + i) : String.fromCharCode(64 + Math.floor(i / 26)) + String.fromCharCode(65 + (i % 26));

function hucre(v, c, r, s) {
  const ref = `${harf(c)}${r}`;
  if (String(v ?? '').length > 32767) throw new Error('Bir hücre Excel metin sınırını aşıyor.');
  if (r >= 4 && typeof v === "number" && Number.isFinite(v)) return `<c r="${ref}" s="${s}" t="n"><v>${v}</v></c>`;
  return `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`;
}

const crcTablo = new Uint32Array(256);
for (let i = 0; i < 256; i++) { let n = i; for (let b = 0; b < 8; b++) n = (n & 1) ? (0xedb88320 ^ (n >>> 1)) : n >>> 1; crcTablo[i] = n >>> 0; }
function crc32(bytes) { let c = 0xffffffff; for (const x of bytes) c = crcTablo[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function bas(len) { const b = new Uint8Array(len), v = new DataView(b.buffer); return { b, u16: (p, n) => v.setUint16(p, n, true), u32: (p, n) => v.setUint32(p, n, true) }; }
function zip(dosyalar) {
  const e = dosyalar.map(([ad, kaynak]) => ({ ad: encoder.encode(ad), veri: encoder.encode(DEC + kaynak) }));
  const yerel = e.reduce((s, x) => s + 30 + x.ad.length + x.veri.length, 0);
  const merkez = e.reduce((s, x) => s + 46 + x.ad.length, 0);
  const out = new Uint8Array(yerel + merkez + 22);
  let o = 0, m = yerel;
  for (const { ad, veri } of e) {
    const crc = crc32(veri), l = bas(30), c = bas(46);
    l.u32(0, 0x04034b50); l.u16(4, 20); l.u16(6, 0x800); l.u16(12, 33); l.u32(14, crc); l.u32(18, veri.length); l.u32(22, veri.length); l.u16(26, ad.length);
    c.u32(0, 0x02014b50); c.u16(4, 20); c.u16(6, 20); c.u16(8, 0x800); c.u16(14, 33); c.u32(16, crc); c.u32(20, veri.length); c.u32(24, veri.length); c.u16(28, ad.length); c.u32(42, o);
    out.set(l.b, o); out.set(ad, o + 30); out.set(veri, o + 30 + ad.length);
    out.set(c.b, m); out.set(ad, m + 46);
    o += 30 + ad.length + veri.length; m += 46 + ad.length;
  }
  const s = bas(22); s.u32(0, 0x06054b50); s.u16(8, e.length); s.u16(10, e.length); s.u32(12, merkez); s.u32(16, yerel); out.set(s.b, m);
  return out;
}

const STIL = `<styleSheet xmlns="${NS}"><fonts count="4"><font><sz val="11"/><color rgb="FF1F2544"/><name val="Calibri"/></font><font><b/><sz val="17"/><color rgb="FF2B3674"/><name val="Calibri"/></font><font><sz val="10"/><color rgb="FF4A5169"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF2B3674"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF4F5F9"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6"><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="49" fontId="1" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center"/></xf><xf numFmtId="49" fontId="2" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="49" fontId="3" fillId="2" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="49" fontId="0" fillId="3" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

function sayfaXml(sayfa, baslik, ozet) {
  const n = sayfa.basliklar.length, son = harf(n - 1), alt = Math.max(3, sayfa.satirlar.length + 3);
  const satirlar = [
    `<row r="1" ht="28" customHeight="1">${hucre(baslik, 0, 1, 1)}</row>`,
    `<row r="2" ht="22" customHeight="1">${hucre(ozet, 0, 2, 2)}</row>`,
    `<row r="3" ht="30" customHeight="1">${sayfa.basliklar.map((v, c) => hucre(v, c, 3, 3)).join('')}</row>`,
    ...sayfa.satirlar.map((r, i) => `<row r="${i + 4}" ht="22" customHeight="1">${r.map((v, c) => hucre(v, c, i + 4, i % 2 ? 5 : 4)).join('')}</row>`)
  ].join('');
  return `<worksheet xmlns="${NS}" xmlns:r="${REL}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:${son}${alt}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="3" topLeftCell="A4" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="22"/><cols>${sayfa.genislikler.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${satirlar}</sheetData><autoFilter ref="A3:${son}${alt}"/><mergeCells count="2"><mergeCell ref="A1:${son}1"/><mergeCell ref="A2:${son}2"/></mergeCells><pageMargins left="0.25" right="0.25" top="0.4" bottom="0.4" header="0.15" footer="0.15"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`;
}

// kitap: { baslik, ozet, sayfalar: [{ ad, basliklar, genislikler, satirlar }] }
export function xlsxKitap({ baslik = 'Öğrenci Listesi', ozet = '', sayfalar = [] }) {
  if (!sayfalar.length) throw new Error('Listede öğrenci yok.');
  const d = [
    ['[Content_Types].xml', `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sayfalar.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`],
    ['_rels/.rels', '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ['xl/workbook.xml', `<workbook xmlns="${NS}" xmlns:r="${REL}"><bookViews><workbookView/></bookViews><sheets>${sayfalar.map((s, i) => `<sheet name="${xml(s.ad)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><definedNames>${sayfalar.map((s, i) => `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${xml(s.ad.replace(/'/g, "''"))}'!$A$3:$${harf(s.basliklar.length - 1)}$${Math.max(3, s.satirlar.length + 3)}</definedName>`).join('')}</definedNames><calcPr calcId="191029"/></workbook>`],
    ['xl/_rels/workbook.xml.rels', `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sayfalar.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sayfalar.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ...sayfalar.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sayfaXml(s, sayfalar.length > 1 ? `${baslik} · ${s.ad}` : baslik, `${ozet} · ${s.satirlar.length} öğrenci`)]),
    ['xl/styles.xml', STIL]
  ];
  return zip(d);
}
